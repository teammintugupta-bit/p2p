import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { cookies } from "next/headers";
import { ZKPASSPORT_SESSION_COOKIE } from "@/lib/zkpassport";

// Issues (or reuses) a random, unguessable session id, set as an httpOnly
// cookie. The ZKPassport proof is bound to this id (via `bind: { data }`
// on the client, and `.bind("custom_data", id)` when the server rebuilds
// the query to verify against) so a proof generated for one browser
// session can't be replayed to verify a different one.
//
// This demo has no real user accounts yet (NextAuth isn't wired in), so
// this is an anonymous per-browser session rather than a signed-in user
// id. Once real accounts exist, bind to the signed-in user's id/email
// instead — never to something the client could forge.

export const runtime = "nodejs";

export async function GET() {
  const store = await cookies();
  const existing = store.get(ZKPASSPORT_SESSION_COOKIE)?.value;
  const sessionId = existing ?? randomUUID();

  const res = NextResponse.json({ sessionId });

  if (!existing) {
    res.cookies.set(ZKPASSPORT_SESSION_COOKIE, sessionId, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 60 * 60, // 1 hour — long enough to complete a verification
    });
  }

  return res;
}
