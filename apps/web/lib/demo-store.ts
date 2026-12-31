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
  status: "open" | "matched";
  createdAt: string;
};

export type DemoKycState = {
  status: "none" | "pending" | "verified";
};

const g = globalThis as unknown as {
  __demoOrders?: DemoOrder[];
  __demoKyc?: DemoKycState;
};

if (!g.__demoOrders) {
  g.__demoOrders = [
    {
      id: "demo-1",
      side: "sell",
      tokenSymbol: "USDC",
      tokenAmount: "500.00",
      fiatCurrency: "INR",
      fiatAmount: "41750.00",
      pricePerToken: "83.50",
      paymentMethods: ["UPI", "IMPS"],
      makerName: "merchant_arjun",
      makerTrustScore: 92,
      status: "open",
      createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    },
    {
      id: "demo-2",
      side: "sell",
      tokenSymbol: "USDC",
      tokenAmount: "120.00",
      fiatCurrency: "INR",
      fiatAmount: "10044.00",
      pricePerToken: "83.70",
      paymentMethods: ["UPI"],
      makerName: "priya_fx",
      makerTrustScore: 78,
      status: "open",
      createdAt: new Date(Date.now() - 1000 * 60 * 55).toISOString(),
    },
    {
      id: "demo-3",
      side: "buy",
      tokenSymbol: "USDC",
      tokenAmount: "1000.00",
      fiatCurrency: "INR",
      fiatAmount: "83300.00",
      pricePerToken: "83.30",
      paymentMethods: ["IMPS", "Bank Transfer"],
      makerName: "rahul_trades",
      makerTrustScore: 65,
      status: "open",
      createdAt: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    },
  ];
}

if (!g.__demoKyc) {
  g.__demoKyc = { status: "none" };
}

export const demoOrders = g.__demoOrders;
export const demoKyc = g.__demoKyc;
