import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { kycStatus } from "@p2p-swap/db/schema";
import { eq } from "drizzle-orm";

/**
 * POST /api/kyc/webhook
 *
 * Receives the verification RESULT from the ZK-KYC provider — never raw PII.
 * Expected payload (matches the general issuer-credential pattern used by
 * zkMe/Billions-style providers):
 *
 * {
 *   referenceId: string,
 *   passed: boolean,
 *   claims: { kycPassed, jurisdiction, minAge, sanctionsClear, expiresAt },
 *   onchainProofTxHash?: string  // if the provider anchors the proof on-chain
 * }
 *
 * IMPORTANT: verify the provider's webhook signature (HMAC header or similar
 * — check their docs) before trusting this payload. Left as TODO since it's
 * provider-specific.
 */
export async function POST(req: NextRequest) {
  // TODO: verify provider webhook signature before processing.
  const payload = await req.json();

  const [existing] = await db
    .select()
    .from(kycStatus)
    .where(eq(kycStatus.providerReferenceId, payload.referenceId))
    .limit(1);

  if (!existing) {
    return NextResponse.json({ received: true, linked: false }, { status: 202 });
  }

  await db
    .update(kycStatus)
    .set({
      status: payload.passed ? "verified" : "rejected",
      verifiedClaims: payload.claims,
      onchainProofTxHash: payload.onchainProofTxHash ?? null,
    })
    .where(eq(kycStatus.id, existing.id));

  return NextResponse.json({ received: true, linked: true });
}
