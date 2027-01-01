import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import {
  demoTrades,
  demoWallet,
  rateFor,
  type PayoutDetails,
  type PaymentMethod,
} from "@/lib/demo-store";

// DEMO ONLY — every trade executes against the platform itself
// ("P2P Swap Desk"), never against another user. No real money or
// crypto moves; this simulates the UX of an instant OTC-style fill.
// The desk buys low and sells high — each method's buy and sell price
// are exactly ₹1 apart (see RATES / rateFor in lib/demo-store.ts).

export async function GET() {
  return NextResponse.json({ trades: demoTrades.slice(0, 20) });
}

// action: "initiate_buy" | "initiate_sell" | "confirm"
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));

  if (body.action === "confirm") {
    const trade = demoTrades.find((t) => t.id === body.tradeId);
    if (!trade) return NextResponse.json({ error: "Trade not found" }, { status: 404 });
    if (trade.status === "completed") return NextResponse.json({ trade });

    if (trade.kind === "buy") {
      demoWallet.balanceUSDC += Number(trade.tokenAmount);
    }
    // For a sell, the wallet was already debited at initiate-time (escrow
    // lock); the payout itself happens off-platform within the window.
    trade.status = "completed";
    return NextResponse.json({ trade, wallet: demoWallet });
  }

  const method = body.method as PaymentMethod;
  const tradeKind: "buy" | "sell" = body.action === "initiate_sell" ? "sell" : "buy";
  const rate = rateFor(method, tradeKind);
  const tokenAmount = Number(body.tokenAmount || 0);

  if (!rate) {
    return NextResponse.json({ error: "Unknown payment method" }, { status: 400 });
  }
  if (!tokenAmount || tokenAmount <= 0) {
    return NextResponse.json({ error: "Enter a valid USDC amount" }, { status: 400 });
  }

  if (body.action === "initiate_sell") {
    if (tokenAmount > demoWallet.balanceUSDC) {
      return NextResponse.json(
        { error: "Insufficient wallet balance. Deposit USDC first." },
        { status: 400 }
      );
    }
    if (!body.payoutDetails) {
      return NextResponse.json(
        { error: "Add where you want to receive payment first." },
        { status: 400 }
      );
    }
    demoWallet.balanceUSDC -= tokenAmount; // lock crypto into escrow immediately

    const trade = {
      id: randomUUID(),
      kind: "sell" as const,
      tokenSymbol: "USDC",
      tokenAmount: tokenAmount.toFixed(2),
      fiatAmount: (tokenAmount * rate).toFixed(2),
      method,
      rate: rate.toFixed(2),
      status: "processing" as const,
      payoutDetails: body.payoutDetails as PayoutDetails,
      createdAt: new Date().toISOString(),
    };
    demoTrades.unshift(trade);
    return NextResponse.json({ trade, wallet: demoWallet }, { status: 201 });
  }

  if (body.action === "initiate_buy") {
    const trade = {
      id: randomUUID(),
      kind: "buy" as const,
      tokenSymbol: "USDC",
      tokenAmount: tokenAmount.toFixed(2),
      fiatAmount: (tokenAmount * rate).toFixed(2),
      method,
      rate: rate.toFixed(2),
      status: "awaiting_payment" as const,
      createdAt: new Date().toISOString(),
    };
    demoTrades.unshift(trade);
    return NextResponse.json({ trade }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
