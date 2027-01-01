import { NextRequest, NextResponse } from "next/server";
import { demoOrders } from "@/lib/demo-store";
import { randomUUID } from "crypto";

// DEMO ONLY — in-memory, no auth/KYC enforcement, resets on cold start.
// Real version (KYC-gated, persisted to TiDB) lives in
// apps/web/app/_reference-api/orders/route.ts

export async function GET() {
  return NextResponse.json({ orders: demoOrders });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  const order = {
    id: randomUUID(),
    side: (body.side === "buy" ? "buy" : "sell") as "buy" | "sell",
    tokenSymbol: "USDC",
    tokenAmount: Number(body.tokenAmount || 0).toFixed(2),
    fiatCurrency: "INR",
    fiatAmount: (Number(body.tokenAmount || 0) * Number(body.pricePerToken || 0)).toFixed(2),
    pricePerToken: Number(body.pricePerToken || 0).toFixed(2),
    paymentMethods: body.paymentMethods?.length ? body.paymentMethods : ["UPI"],
    makerName: "you (demo)",
    makerTrustScore: 50,
    completedTrades: 0,
    status: "open" as const,
    createdAt: new Date().toISOString(),
  };

  demoOrders.unshift(order);
  return NextResponse.json({ order }, { status: 201 });
}
