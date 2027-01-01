import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, kycStatus } from "@p2p-swap/db";
import { requireUserId } from "@/lib/require-user";

// Reads this user's identity-verification state. The only way status
// becomes "verified" is a real, server-checked ZKPassport proof — see
// app/api/zkpassport/verify/route.ts. There is no client-settable path.

export async function GET() {
  const check = await requireUserId();
  if ("error" in check) return check.error;

  const [row] = await db.select().from(kycStatus).where(eq(kycStatus.userId, check.userId)).limit(1);
  return NextResponse.json({ kyc: row ?? { status: "none" } });
}
