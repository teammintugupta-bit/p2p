import { NextRequest, NextResponse } from "next/server";
import { eq, and, ne } from "drizzle-orm";
import { ZKPassport } from "@zkpassport/sdk";
import { db, kycStatus } from "@p2p-swap/db";
import { requireUserId } from "@/lib/require-user";
import { ZKPASSPORT_DOMAIN, ZKPASSPORT_SCOPE } from "@/lib/zkpassport";

// REAL zero-knowledge verification — not a simulation. Uses the actual
// @zkpassport/sdk to cryptographically verify the proofs a user generated
// with the ZKPassport mobile app against a passport or ID card.
//
// The query is rebuilt from scratch here, server-side, and never trusted
// from the request body — a tampered client could otherwise ask to verify
// against a weaker query (e.g. no age check) than the one actually shown
// to the user on their phone. The proof is bound to this user's real,
// signed-in session id (not a client-settable value), so a proof can't be
// replayed against a different account.
//
// Sybil guard: the proof's nullifier is a stable, non-PII fingerprint of
// the underlying document. If it's already attached to a *different*
// verified account, this request is rejected — one verified identity
// cannot KYC multiple accounts on this desk.

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const check = await requireUserId();
  if ("error" in check) return check.error;
  const { userId } = check;

  const body = await req.json().catch(() => null);
  if (!body?.proofs || !body?.result) {
    return NextResponse.json({ verified: false, error: "Missing proofs or result" }, { status: 400 });
  }

  try {
    const zkPassport = new ZKPassport(ZKPASSPORT_DOMAIN);

    // Must mirror exactly the query the client requested, or verification
    // fails — proves: adult, face matches the ID (strict liveness), not on
    // a sanctions list, bound to this signed-in user's id.
    const { query: originalQuery } = zkPassport
      .createQuery()
      .gte("age", 18)
      .facematch("strict")
      .sanctions()
      .bind("custom_data", userId)
      .done();

    const verification = await zkPassport.verify({
      proofs: body.proofs,
      queryResult: body.result,
      originalQuery,
      scope: ZKPASSPORT_SCOPE,
      writingDirectory: "/tmp",
    });

    if (!verification.verified) {
      return NextResponse.json({ verified: false, errors: verification.queryResultErrors }, { status: 400 });
    }

    const nullifier = verification.uniqueIdentifier;
    if (!nullifier) {
      return NextResponse.json({ verified: false, error: "Verification succeeded but returned no identifier" }, { status: 500 });
    }
    const [clash] = await db
      .select({ userId: kycStatus.userId })
      .from(kycStatus)
      .where(and(eq(kycStatus.uniqueIdentifier, nullifier), ne(kycStatus.userId, userId)))
      .limit(1);
    if (clash) {
      return NextResponse.json(
        { verified: false, error: "This identity is already verified on a different account" },
        { status: 409 }
      );
    }

    await db
      .insert(kycStatus)
      .values({ userId, status: "verified", provider: "zkpassport", uniqueIdentifier: nullifier, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: kycStatus.userId,
        set: { status: "verified", provider: "zkpassport", uniqueIdentifier: nullifier, updatedAt: new Date() },
      });

    return NextResponse.json({ verified: true, uniqueIdentifier: nullifier });
  } catch (err) {
    console.error("zkpassport verify failed", err);
    return NextResponse.json({ verified: false, error: "Verification failed" }, { status: 500 });
  }
}
