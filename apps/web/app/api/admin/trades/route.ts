import { NextRequest, NextResponse } from "next/server";
import { demoTrades, demoWallet } from "@/lib/demo-store";

// Internal order-queue view for whoever is operating the desk.
// Gated by a shared passcode (ADMIN_PASSCODE env var) sent as a header —
// this is NOT real user auth, just a way to keep the order list from being
// wide open. Reminder: demoTrades/demoWallet are the same in-memory, single-
// process store used everywhere else in this preview — no database, no
// per-customer accounts, and it resets on every cold start/redeploy.

function authorized(req: NextRequest) {
  const expected = process.env.ADMIN_PASSCODE;
  if (!expected) return false; // no passcode configured → admin API stays closed
  const given = req.headers.get("x-admin-passcode");
  return given === expected;
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ trades: demoTrades, wallet: demoWallet });
}

// action: "complete" | "cancel"
export async function POST(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const trade = demoTrades.find((t) => t.id === body.tradeId);
  if (!trade) return NextResponse.json({ error: "Trade not found" }, { status: 404 });

  if (body.action === "complete") {
    if (trade.status === "completed" || trade.status === "cancelled") {
      return NextResponse.json({ trade });
    }
    if (trade.kind === "buy") {
      demoWallet.balanceUSDC += Number(trade.tokenAmount);
    }
    // For a sell, this marks that the operator has sent the off-platform
    // payout; the USDC was already moved into escrow at initiate-time.
    trade.status = "completed";
    return NextResponse.json({ trade, wallet: demoWallet });
  }

  if (body.action === "cancel") {
    if (trade.status === "completed" || trade.status === "cancelled") {
      return NextResponse.json({ trade });
    }
    if (trade.kind === "sell") {
      // Return the escrowed USDC back to the wallet it came from.
      demoWallet.balanceUSDC += Number(trade.tokenAmount);
    }
    trade.status = "cancelled";
    return NextResponse.json({ trade, wallet: demoWallet });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
