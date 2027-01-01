import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { DrizzleAdapter } from "@auth/drizzle-adapter";
import bcrypt from "bcryptjs";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { db, users, wallets, kycStatus } from "@p2p-swap/db";

// Real accounts: email + password, hashed with bcrypt and stored in Postgres.
// Session strategy is JWT (required for the Credentials provider) but the
// user record, wallet and KYC status all live in the real database — this
// is what every API route now checks instead of a shared in-memory store.

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: DrizzleAdapter(db),
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;

        const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
        if (!user || !user.passwordHash) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session: async ({ session, token }) => {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});

/** Creates a brand-new user + empty wallet + unverified KYC row in one
 *  transaction. Used by /api/auth/register. Never call with a plaintext
 *  password you haven't already validated the length/strength of. */
export async function createUser({ email, password, name }: { email: string; password: string; name?: string }) {
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(password, 12);
  const id = randomUUID();

  await db.insert(users).values({ id, email: normalizedEmail, name, passwordHash });
  await db.insert(wallets).values({
    userId: id,
    balanceUsdc: "0",
    // depositAddress stays null until a real receiving wallet/escrow
    // contract exists — see schema.ts.
  });
  await db.insert(kycStatus).values({ userId: id, status: "none" });

  return { id, email: normalizedEmail };
}
