import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { ZKPassport } from "@zkpassport/sdk";
import { demoKyc } from "@/lib/demo-store";
import { ZKPASSPORT_DOMAIN, ZKPASSPORT_SCOPE, ZKPASSPORT_SESSION_COOKIE } from "@/lib/zkpassport";

// REAL zero-knowledge verification — not a simulation. Uses the actual
// @zkpassport/sdk to cryptographically verify the proofs a user generated
// with the ZKPassport mobile app against a passport or ID card.
//
// The query is rebuilt from scratch here, server-side, and never trusted
// from the request body — a tampered client could otherwise ask to verify
// against a weaker query (e.g. no age check) than the one actually shown
// to the user on their phone. The proof is bound to this browser's session
// id (an httpOnly cookie the client never reads or controls the value of)
// so a proof can't be replayed against a different session.
//
// This demo still has no real user accounts (NextAuth isn't wired in), so
// on success we flip the single in-memory demo KYC record to verified and
// keep only the proof's nullifier — never any PII, since none was
// disclosed or requested. Wire this to a real user record once accounts
// exist, the same way the comment in session/route.ts describes.

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  if (!body?.proofs || !body?.result) {
    return NextResponse.json({ verified: false, error: "Missing proofs or result" }, { status: 400 });
  }

  const store = await cookies();
  const sessionId = store.get(ZKPASSPORT_SESSION_COOKIE)?.value;
  if (!sessionId) {
    return NextResponse.json(
      { verified: false, error: "No verification session — request a new session and try again" },
      { status: 400 }
    );
  }

  try {
    const zkPassport = new ZKPassport(ZKPASSPORT_DOMAIN);

    // Must mirror exactly the query the client requested, or verification
    // fails — proves: adult, face matches the ID (strict liveness), not on
    // a sanctions list, bound to this session.
    const { query: originalQuery } = zkPassport
      .createQuery()
      .gte("age", 18)
      .facematch("strict")
      .sanctions()
      .bind("custom_data", sessionId)
      .done();

    const verification = await zkPassport.verify({
      proofs: body.proofs,
      queryResult: body.result,
      originalQuery,
      scope: ZKPASSPORT_SCOPE,
      writingDirectory: "/tmp",
    });

    if (!verification.verified) {
      return NextResponse.json(
        { verified: false, errors: verification.queryResultErrors },
        { status: 400 }
      );
    }

    demoKyc.status = "verified";
    demoKyc.step = "verified";
    demoKyc.provider = "zkpassport";
    demoKyc.uniqueIdentifier = verification.uniqueIdentifier;

    return NextResponse.json({ verified: true, uniqueIdentifier: verification.uniqueIdentifier });
  } catch (err) {
    console.error("zkpassport verify failed", err);
    return NextResponse.json({ verified: false, error: "Verification failed" }, { status: 500 });
  }
}
