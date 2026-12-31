import {
  mysqlTable,
  varchar,
  int,
  bigint,
  decimal,
  timestamp,
  mysqlEnum,
  boolean,
  json,
  primaryKey,
  index,
} from "drizzle-orm/mysql-core";
import { relations } from "drizzle-orm";

/**
 * This file only adds the TABLES NEEDED FOR THE P2P ESCROW FEATURE.
 * It assumes you already have a `users` table from your NextAuth v5 / Drizzle
 * adapter setup (the standard `users`, `accounts`, `sessions`, `verificationTokens`
 * tables from @auth/drizzle-adapter). Import/reference that table's `id` column
 * wherever `userId` appears below — adjust the import path to match your project.
 *
 * import { users } from "./auth-schema"; // <- your existing NextAuth tables
 */

// ---------------------------------------------------------------------------
// KYC status — one row per user, tracks ZK-KYC credential state
// ---------------------------------------------------------------------------
export const kycStatus = mysqlTable(
  "kyc_status",
  {
    id: varchar("id", { length: 36 }).primaryKey(), // uuid
    userId: varchar("user_id", { length: 36 }).notNull().unique(),

    // Verification level: none -> pending -> verified -> rejected
    status: mysqlEnum("status", ["none", "pending", "verified", "rejected"])
      .notNull()
      .default("none"),

    // Which ZK-KYC provider issued the credential (e.g. "zkme")
    provider: varchar("provider", { length: 64 }),

    // Opaque reference to the credential/session on the provider's side.
    // NEVER store raw PII here — only the provider's reference ID and the
    // zero-knowledge proof/claims payload (e.g. { kycPassed: true, jurisdiction: "IN" }).
    providerReferenceId: varchar("provider_reference_id", { length: 128 }),
    verifiedClaims: json("verified_claims").$type<{
      kycPassed?: boolean;
      jurisdiction?: string;
      minAge?: boolean;
      sanctionsClear?: boolean;
      expiresAt?: string; // ISO date
    }>(),

    // On-chain attestation, if the provider anchors a proof/credential hash
    onchainProofTxHash: varchar("onchain_proof_tx_hash", { length: 66 }),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    userIdx: index("kyc_user_idx").on(table.userId),
  })
);

// ---------------------------------------------------------------------------
// Orders — buy/sell listings posted by users or liquidity providers
// ---------------------------------------------------------------------------
export const orders = mysqlTable(
  "orders",
  {
    id: varchar("id", { length: 36 }).primaryKey(), // uuid
    userId: varchar("user_id", { length: 36 }).notNull(), // the maker

    side: mysqlEnum("side", ["buy", "sell"]).notNull(), // buy = wants crypto, sell = offering crypto

    // Crypto leg
    chain: varchar("chain", { length: 32 }).notNull().default("base"),
    tokenSymbol: varchar("token_symbol", { length: 16 }).notNull().default("USDC"),
    tokenAmount: decimal("token_amount", { precision: 36, scale: 18 }).notNull(),

    // Fiat leg
    fiatCurrency: varchar("fiat_currency", { length: 8 }).notNull(), // e.g. "INR"
    fiatAmount: decimal("fiat_amount", { precision: 18, scale: 2 }).notNull(),
    pricePerToken: decimal("price_per_token", { precision: 18, scale: 2 }).notNull(),

    paymentMethods: json("payment_methods").$type<string[]>(), // e.g. ["UPI", "IMPS"]

    status: mysqlEnum("status", [
      "open",
      "matched",
      "escrowed",
      "fiat_sent",
      "completed",
      "disputed",
      "cancelled",
      "expired",
    ])
      .notNull()
      .default("open"),

    minKycLevel: mysqlEnum("min_kyc_level", ["none", "verified"])
      .notNull()
      .default("verified"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
    expiresAt: timestamp("expires_at"),
  },
  (table) => ({
    userIdx: index("orders_user_idx").on(table.userId),
    statusIdx: index("orders_status_idx").on(table.status),
  })
);

// ---------------------------------------------------------------------------
// Escrow transactions — links a matched pair of orders to the on-chain escrow
// ---------------------------------------------------------------------------
export const escrowTransactions = mysqlTable(
  "escrow_transactions",
  {
    id: varchar("id", { length: 36 }).primaryKey(), // uuid

    makerOrderId: varchar("maker_order_id", { length: 36 }).notNull(),
    takerOrderId: varchar("taker_order_id", { length: 36 }),
    takerUserId: varchar("taker_user_id", { length: 36 }),

    chain: varchar("chain", { length: 32 }).notNull().default("base"),
    contractAddress: varchar("contract_address", { length: 42 }),
    escrowOnchainId: bigint("escrow_onchain_id", { mode: "bigint" }), // id inside the contract, if it tracks its own counter

    lockTxHash: varchar("lock_tx_hash", { length: 66 }),
    releaseTxHash: varchar("release_tx_hash", { length: 66 }),
    refundTxHash: varchar("refund_tx_hash", { length: 66 }),

    status: mysqlEnum("status", [
      "pending_lock",
      "locked",
      "fiat_marked_paid",
      "released",
      "refunded",
      "disputed",
      "arbitrated",
    ])
      .notNull()
      .default("pending_lock"),

    disputeReason: varchar("dispute_reason", { length: 512 }),
    disputeRaisedBy: varchar("dispute_raised_by", { length: 36 }),
    arbiterDecision: mysqlEnum("arbiter_decision", ["release", "refund", "split"]),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
    lockedAt: timestamp("locked_at"),
    completedAt: timestamp("completed_at"),
  },
  (table) => ({
    makerOrderIdx: index("escrow_maker_order_idx").on(table.makerOrderId),
    statusIdx: index("escrow_status_idx").on(table.status),
  })
);

// ---------------------------------------------------------------------------
// Reputation — aggregated per-user trust score + raw trade history ratings
// ---------------------------------------------------------------------------
export const reputationEvents = mysqlTable(
  "reputation_events",
  {
    id: varchar("id", { length: 36 }).primaryKey(), // uuid
    userId: varchar("user_id", { length: 36 }).notNull(), // whose reputation this affects
    escrowTransactionId: varchar("escrow_transaction_id", { length: 36 }).notNull(),
    ratedByUserId: varchar("rated_by_user_id", { length: 36 }).notNull(),

    outcome: mysqlEnum("outcome", ["completed_on_time", "completed_late", "disputed_against", "disputed_for", "cancelled_by_user"])
      .notNull(),

    rating: int("rating"), // 1-5 stars, optional
    comment: varchar("comment", { length: 512 }),

    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    userIdx: index("reputation_user_idx").on(table.userId),
  })
);

export const reputationSummary = mysqlTable("reputation_summary", {
  userId: varchar("user_id", { length: 36 }).primaryKey(),
  completedTrades: int("completed_trades").notNull().default(0),
  disputesAgainst: int("disputes_against").notNull().default(0),
  disputesWon: int("disputes_won").notNull().default(0),
  avgRating: decimal("avg_rating", { precision: 3, scale: 2 }),
  trustScore: int("trust_score").notNull().default(0), // computed composite score, 0-100
  updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
});

// ---------------------------------------------------------------------------
// Relations (optional, for query convenience with Drizzle's relational API)
// ---------------------------------------------------------------------------
export const ordersRelations = relations(orders, ({ many }) => ({
  escrowAsMaker: many(escrowTransactions),
}));

export const escrowTransactionsRelations = relations(escrowTransactions, ({ one, many }) => ({
  makerOrder: one(orders, {
    fields: [escrowTransactions.makerOrderId],
    references: [orders.id],
  }),
  reputationEvents: many(reputationEvents),
}));
