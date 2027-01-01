/**
 * IN-MEMORY DEMO DATA ONLY.
 *
 * This is NOT the real data layer — it exists purely so the preview
 * deployment has something to show without a live TiDB connection or
 * real ZK-KYC provider wired up. Resets on every cold start/redeploy.
 *
 * The real schema lives in packages/db/src/schema.ts and the real API
 * routes (written against that schema + NextAuth) are preserved in
 * apps/web/app/_reference-api/ until a real DB connection and auth
 * config exist to move them back into app/api/.
 */

export type DemoOrder = {
  id: string;
  side: "buy" | "sell";
  tokenSymbol: string;
  tokenAmount: string;
  fiatCurrency: string;
  fiatAmount: string;
  pricePerToken: string;
  paymentMethods: string[];
  makerName: string;
  makerTrustScore: number;
  completedTrades: number;
  status: "open" | "matched";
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
};

const g = globalThis as unknown as {
  __demoOrders?: DemoOrder[];
  __demoKyc?: DemoKycState;
};

const merchants = [
  { name: "merchant_arjun", trust: 97, trades: 1842 },
  { name: "priya_fx", trust: 89, trades: 612 },
  { name: "rahul_trades", trust: 71, trades: 204 },
  { name: "cryptokiran", trust: 95, trades: 3021 },
  { name: "neha_p2p", trust: 82, trades: 455 },
  { name: "vikram_usdc", trust: 99, trades: 5120 },
  { name: "anita_swaps", trust: 64, trades: 58 },
  { name: "deepak_fiat", trust: 91, trades: 980 },
];

function buildBook(): DemoOrder[] {
  const now = Date.now();
  const orders: DemoOrder[] = [];

  // Sell side (asks) — lowest price first, the side a buyer would tap
  const askBase = 83.12;
  for (let i = 0; i < 7; i++) {
    const m = merchants[i % merchants.length];
    orders.push({
      id: `ask-${i}`,
      side: "sell",
      tokenSymbol: "USDC",
      tokenAmount: (50 + i * 37 + (i % 3) * 21).toFixed(2),
      fiatCurrency: "INR",
      fiatAmount: "0",
      pricePerToken: (askBase + i * 0.09 + (i % 2) * 0.03).toFixed(2),
      paymentMethods: i % 2 === 0 ? ["UPI", "IMPS"] : ["UPI"],
      makerName: m.name,
      makerTrustScore: m.trust,
      completedTrades: m.trades,
      status: "open",
      createdAt: new Date(now - (i + 1) * 1000 * 60 * 7).toISOString(),
    });
  }

  // Buy side (bids) — highest price first, the side a seller would tap
  const bidBase = 82.94;
  for (let i = 0; i < 7; i++) {
    const m = merchants[(i + 3) % merchants.length];
    orders.push({
      id: `bid-${i}`,
      side: "buy",
      tokenSymbol: "USDC",
      tokenAmount: (80 + i * 44 + (i % 4) * 12).toFixed(2),
      fiatCurrency: "INR",
      fiatAmount: "0",
      pricePerToken: (bidBase - i * 0.07 - (i % 2) * 0.02).toFixed(2),
      paymentMethods: i % 3 === 0 ? ["IMPS", "Bank Transfer"] : ["UPI", "IMPS"],
      makerName: m.name,
      makerTrustScore: m.trust,
      completedTrades: m.trades,
      status: "open",
      createdAt: new Date(now - (i + 1) * 1000 * 60 * 11).toISOString(),
    });
  }

  for (const o of orders) {
    o.fiatAmount = (Number(o.tokenAmount) * Number(o.pricePerToken)).toFixed(2);
  }

  return orders;
}

if (!g.__demoOrders) {
  g.__demoOrders = buildBook();
}

if (!g.__demoKyc) {
  g.__demoKyc = { status: "none", step: "not_started" };
}

export const demoOrders = g.__demoOrders;
export const demoKyc = g.__demoKyc;
