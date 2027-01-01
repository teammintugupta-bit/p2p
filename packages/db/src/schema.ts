import {
  pgTable,
  text,
  timestamp,
  integer,
  numeric,
  jsonb,
  boolean,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type { AdapterAccountType } from "next-auth/adapters";

// ---------------------------------------------------------------------------
// Auth.js (NextAuth v5) tables — standard Drizzle Postgres adapter shape.
// Real accounts: email + password (hashed with bcrypt), one row per user.
// ---------------------------------------------------------------------------

export const users = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name"),
  email: text("email").unique().notNull(),
  emailVerified: timestamp("emailVerified", { mode: "date" }),
  image: text("image"),
  // Only set for the credentials (email+password) provider; bcrypt hash only.
  passwordHash: text("password_hash"),
  // Grants access to /admin. Never settable through any API route — only
  // ever flipped directly in the database by whoever runs the business.
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const accounts = pgTable(
  "account",
  {
    userId: text("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").$type<AdapterAccountType>().notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("providerAccountId").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (account) => ({
    compoundKey: primaryKey({ columns: [account.provider, account.providerAccountId] }),
  })
);

export const sessions = pgTable("session", {
  sessionToken: text("sessionToken").primaryKey(),
  userId: text("userId")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { mode: "date" }).notNull(),
});

export const verificationTokens = pgTable(
  "verificationToken",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { mode: "date" }).notNull(),
  },
  (vt) => ({
    compoundKey: primaryKey({ columns: [vt.identifier, vt.token] }),
  })
);

// ---------------------------------------------------------------------------
// App tables — one row per real user, replacing the old in-memory demo store.
// ---------------------------------------------------------------------------

export const kycStatus = pgTable(
  "kyc_status",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    status: text("status").$type<"none" | "verified">().notNull().default("none"),
    // Always "zkpassport" once verified — see app/api/zkpassport/verify.
    provider: text("provider").$type<"zkpassport">(),
    // The proof's nullifier — never PII. Indexed (not a hard unique
    // constraint) so the app-level sybil check in the verify route is
    // fast; see that route for the one-identity-per-account guard.
    uniqueIdentifier: text("unique_identifier"),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => ({
    nullifierIdx: index("kyc_nullifier_idx").on(table.uniqueIdentifier),
  })
);

export const wallets = pgTable("wallets", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  // Credited only after a deposit's on-chain transaction is independently
  // verified — see app/api/wallet/deposit/route.ts. Never incremented by a
  // client-supplied number alone.
  balanceUsdc: numeric("balance_usdc", { precision: 20, scale: 6 }).notNull().default("0"),
  // Where this user should send USDC on Base. Until a real receiving
  // wallet/escrow contract is deployed (see packages/contracts), this
  // stays null and deposits are not accepted — no placeholder address is
  // ever shown as if it were real.
  depositAddress: text("deposit_address"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const trades = pgTable(
  "trades",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").$type<"buy" | "sell">().notNull(),
    tokenSymbol: text("token_symbol").notNull().default("USDC"),
    tokenAmount: numeric("token_amount", { precision: 20, scale: 6 }).notNull(),
    fiatAmount: numeric("fiat_amount", { precision: 14, scale: 2 }).notNull(),
    method: text("method").$type<"UPI" | "BANK TRANSFER" | "UNOCASH" | "CDM">().notNull(),
    rate: numeric("rate", { precision: 10, scale: 2 }).notNull(),
    status: text("status")
      .$type<"awaiting_payment" | "processing" | "completed" | "cancelled">()
      .notNull()
      .default("awaiting_payment"),
    payoutDetails: jsonb("payout_details").$type<{
      upiId?: string;
      accountNumber?: string;
      ifsc?: string;
      holderName?: string;
      phone?: string;
    }>(),

    // --- Payout record (sell side: desk pays the user's bank/UPI) ---
    // The operator's own reference once they've sent the payout — a UTR /
    // bank reference number, filled in from the admin panel. This is a
    // manual log entry, not itself a verification (fiat payout rails
    // aren't wired up yet — see the payout-integration track).
    payoutReference: text("payout_reference"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index("trades_user_idx").on(table.userId),
    statusIdx: index("trades_status_idx").on(table.status),
  })
);

// ---------------------------------------------------------------------------
// On-chain stablecoin deposits — the one place real blockchain
// verification actually applies. A user who already holds USDC (Base) or
// USDT (BEP-20/BSC) sends it from their own wallet to the desk's real
// receiving address, then submits the transaction hash here; the backend
// independently re-reads that transaction from a public RPC (never trusts
// the client's claimed amount) before crediting wallets.balanceUsdc.
// Business policy: USDT and USDC deposits are credited 1:1 into the same
// internal USDC-denominated ledger balance. See
// app/api/wallet/deposit/route.ts and lib/onchain.ts.
// ---------------------------------------------------------------------------
export const deposits = pgTable(
  "deposits",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    asset: text("asset").$type<"base-usdc" | "bsc-usdt">().notNull().default("base-usdc"),
    txHash: text("tx_hash").notNull(),
    // What the chain actually showed, filled in at verification time —
    // never the amount the user typed in the deposit form.
    amount: numeric("amount", { precision: 20, scale: 6 }),
    fromAddress: text("from_address"),
    status: text("status").$type<"pending" | "verified" | "failed">().notNull().default("pending"),
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    verifiedAt: timestamp("verified_at"),
  },
  (table) => ({
    userIdx: index("deposits_user_idx").on(table.userId),
    // The same on-chain transaction can never be credited twice, to the
    // same user or a different one — the core double-spend guard.
    txHashUnique: uniqueIndex("deposits_tx_hash_unique").on(table.txHash),
  })
);
