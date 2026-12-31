import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { kycStatus } from "@p2p-swap/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

/**
 * GET /api/kyc
 * Returns the current user's KYC status (never the raw credential/PII —
 * that lives with the ZK-KYC provider, not in our DB).
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [row] = await db
    .select({
      status: kycStatus.status,
      provider: kycStatus.provider,
      verifiedClaims: kycStatus.verifiedClaims,
    })
    .from(kycStatus)
    .where(eq(kycStatus.userId, session.user.id))
    .limit(1);

  return NextResponse.json({ kyc: row ?? { status: "none" } });
}

/**
 * POST /api/kyc/start
 * (see ./start/route.ts) kicks off the provider's verification session.
 * This file only handles reading status; starting + the provider webhook
 * are split out for clarity.
 */
