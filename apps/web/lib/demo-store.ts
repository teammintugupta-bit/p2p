/**
 * IN-MEMORY DEMO DATA ONLY.
 *
 * This is NOT the real data layer — it exists purely so the preview
 * deployment has something to show without a live TiDB connection or
 * real ZK-KYC provider wired up. Resets on every cold start/redeploy.
 *
 * Business model for this demo: there is no peer-to-peer order book of
 * outside merchants. You trade directly against the platform itself
 * ("P2P Swap Desk") at the day's posted rate per payment method. Buying
 * credits your demo wallet; selling debits it and queues a payout to the
 * bank/UPI details you provide.
 *
 * "Payout details" (UPI ID / bank account) entered anywhere in this demo
 * are held in an in-memory array only, for the lifetime of this process.
 * Nothing is persisted, encrypted, or sent anywhere. This is a UI/UX mock
 * of the flow — never enter real bank details here.
 *
 * The real schema lives in packages/db/src/schema.ts and the real API
 * routes (written against that schema + NextAuth) are preserved in
 * apps/web/app/_reference-api/ until a real DB connection and auth
 * config exist to move them back into app/api/.
 */

export type PaymentMethod = "UPI" | "BANK TRANSFER" | "UNOCASH" | "CDM";

export type PayoutDetails = {
  method: PaymentMethod;
  upiId?: string;
  accountNumber?: string;
  ifsc?: string;
  holderName?: string;
  phone?: string;
};

// Today's rate card — INR per USDC, by payment method. The desk buys low
// and sells high: sellRate is what a buyer pays per USDC, buyRate is what
// a seller receives per USDC, exactly ₹1 lower. Update here when rates
// change; there's no live feed behind this in the demo.
export const RATES: { method: PaymentMethod; sellRate: number; buyRate: number }[] = [
  { method: "UPI", sellRate: 100, buyRate: 99 },
  { method: "BANK TRANSFER", sellRate: 98.5, buyRate: 97.5 },
  { method: "UNOCASH", sellRate: 98, buyRate: 97 },
  { method: "CDM", sellRate: 98, buyRate: 97 },
];

/** The rate that applies to a given trade direction, from the user's POV.
 *  kind "buy" = user buys USDC from the desk → desk's sell price (higher).
 *  kind "sell" = user sells USDC to the desk → desk's buy price (lower). */
export function rateFor(method: PaymentMethod, kind: "buy" | "sell"): number | null {
  const row = RATES.find((r) => r.method === method);
  if (!row) return null;
  return kind === "buy" ? row.sellRate : row.buyRate;
}

export const PAYOUT_WINDOW_LABEL = "within 24 hrs";

// Where a buyer sends fiat to pay the platform (demo/static).
export const DESK_RECEIVING_DETAILS: Record<PaymentMethod, string> = {
  UPI: "p2pswap@okhdfcbank",
  "BANK TRANSFER": "A/C 50100998877665 · IFSC HDFC0001234 · P2P Swap Technologies Pvt Ltd",
  UNOCASH: "Cash deposit code: P2P-9981 (show at any Unocash point)",
  CDM: "Card/Cash Deposit Machine ref: P2P-9981",
};

export type DemoTrade = {
  id: string;
  kind: "buy" | "sell";
  tokenSymbol: string;
  tokenAmount: string;
  fiatAmount: string;
  method: PaymentMethod;
  rate: string;
  status: "awaiting_payment" | "processing" | "completed";
  payoutDetails?: PayoutDetails;
  createdAt: string;
};

export type KycStep =
  | "not_started"
  | "document_select"
  | "document_upload"
  | "liveness_check"
  | "review"
  | "processing"
  | "verified"
  | "rejected";

export type DemoKycState = {
  status: "none" | "pending" | "verified";
  step: KycStep;
  documentType?: string;
  documentFileName?: string;
  livenessPassed?: boolean;
  /** "zkpassport" = a real cryptographic ZK proof was verified server-side.
   *  "simulated" = the demo's fake document-upload/liveness flow was used. */
  provider?: "zkpassport" | "simulated";
  /** The proof's nullifier when provider is "zkpassport" — never PII. */
  uniqueIdentifier?: string;
};

export type DemoWallet = {
  balanceUSDC: number;
  depositAddress: string;
};

const g = globalThis as unknown as {
  __demoTrades?: DemoTrade[];
  __demoKyc?: DemoKycState;
  __demoWallet?: DemoWallet;
};

if (!g.__demoTrades) {
  g.__demoTrades = [];
}

if (!g.__demoKyc) {
  g.__demoKyc = { status: "none", step: "not_started" };
}

if (!g.__demoWallet) {
  g.__demoWallet = {
    balanceUSDC: 0,
    depositAddress: "0xDEM0b4d9c2A1f6E3d8C5b7A2F1e9D6c4B8a3F5E2",
  };
}

export const demoTrades = g.__demoTrades;
export const demoKyc = g.__demoKyc;
export const demoWallet = g.__demoWallet;
