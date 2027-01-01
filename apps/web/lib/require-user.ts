import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db, users } from "@p2p-swap/db";

/** Resolves the signed-in user's id from a real session, or returns a 401
 *  response to send straight back. Every API route that touches a wallet,
 *  trade, or KYC row must call this first — there is no shared/global
 *  fallback user anymore. */
export async function requireUserId(): Promise<{ userId: string } | { error: NextResponse }> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return { error: NextResponse.json({ error: "Sign in required" }, { status: 401 }) };
  }
  return { userId };
}

/** Resolves the signed-in user's id, but only if their `users.is_admin` row
 *  is true — re-checked against the database on every call, never trusted
 *  from the session/JWT alone, so revoking admin access takes effect
 *  immediately rather than waiting for tokens to expire. */
export async function requireAdminId(): Promise<{ userId: string } | { error: NextResponse }> {
  const check = await requireUserId();
  if ("error" in check) return check;

  const [row] = await db.select({ isAdmin: users.isAdmin }).from(users).where(eq(users.id, check.userId)).limit(1);
  if (!row?.isAdmin) {
    return { error: NextResponse.json({ error: "Admin access required" }, { status: 403 }) };
  }
  return { userId: check.userId };
}
