import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { kycStatus } from "@p2p-swap/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

/**
 * POST /api/kyc/start
 *
 * Kicks off a ZK-KYC verification session with the chosen provider (zkMe,
 * referenced here as the pattern to follow — swap in whichever provider you
 * settle on; Billions/zkKYC follows a very similar issuer-credential flow).
 *
 * Flow:
 *  1. We create a verification session with the provider's API, passing a
 *     reference ID we control (so we can correlate the webhook later).
 *  2. We return the provider's hosted verification URL (or widget config)
 *     to the client, which redirects/opens the provider's flow.
 *  3. User completes identity verification with the PROVIDER directly —
 *     their government ID / biometrics never touch our servers.
 *  4. Provider issues a ZK credential to the user's wallet/device and
 *     notifies us via webhook (see ./webhook/route.ts) with only the
 *     proof result (pass/fail + claims), never raw PII.
 *
 * NEVER store document images, selfies, or raw government ID numbers in our
 * own database — that defeats the entire point of using a ZK-KYC provider
 * and creates a liability. Our `kyc_status` table only ever holds the
 * provider's reference id, status, and the verified CLAIMS (e.g.
 * `{ kycPassed: true, jurisdiction: "IN" }`), not identity documents.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const referenceId = randomUUID();

  // --- Replace this block with the real provider SDK/API call ---
  // Example shape (pseudo-code, matches zkMe's documented session pattern):
  //
  // const session = await zkMeClient.createVerificationSession({
  //   externalUserId: session.user.id,
  //   referenceId,
  //   requiredClaims: ["kycPassed", "jurisdiction", "sanctionsClear"],
  //   webhookUrl: `${process.env.APP_URL}/api/kyc/webhook`,
  // });
  // const providerVerificationUrl = session.verificationUrl;
  const providerVerificationUrl = `https://provider.example/verify?ref=${referenceId}`;
  // ----------------------------------------------------------------

  await db
    .insert(kycStatus)
    .values({
      id: randomUUID(),
      userId: session.user.id,
      status: "pending",
      provider: "zkme", // or whichever provider you integrate
      providerReferenceId: referenceId,
    })
    .onDuplicateKeyUpdate({
      set: { status: "pending", providerReferenceId: referenceId },
    });

  return NextResponse.json({ verificationUrl: providerVerificationUrl });
}
