import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, trades, wallets } from "@p2p-swap/db";
import { requireUserId } from "@/lib/require-user";
import { rateFor, type PayoutDetails, type PaymentMethod } from "@/lib/rates";

// Every trade executes against the platform itself ("P2P Swap Desk"),
// never against another user. The desk buys low and sells high — each
// method's buy and sell price are exactly ₹1 apart (see lib/rates.ts).
//
// Security note: a buy trade is never credited to a wallet just because
// the user clicked "I've sent the payment" — that only flags the trade
// for the operator to confirm (via /api/admin/trades) after they've
// actually checked their bank/UPI app. Self-reporting a fiat payment can
// never mint crypto on its own.

export async function GET() {
  const check = await requireUserId();
  if ("error" in check) return check.error;

  const rows = await db
    .select()
    .from(trades)
    .where(eq(trades.userId, check.userId))
    .orderBy(sql`${trades.createdAt} desc`)
    .limit(20);

  return NextResponse.json({ trades: rows });
}

// action: "initiate_buy" | "initiate_sell" | "mark_paid"
export async function POST(req: NextRequest) {
  const check = await requireUserId();
  if ("error" in check) return check.error;
  const { userId } = check;

  const body = await req.json().catch(() => ({}));

  if (body.action === "mark_paid") {
    // The buyer claiming they've sent the fiat payment. This only moves
    // the trade into the operator's queue — it does NOT touch the wallet.
    const [trade] = await db
      .select()
      .from(trades)
      .where(and(eq(trades.id, body.tradeId), eq(trades.userId, userId)))
      .limit(1);
    if (!trade) return NextResponse.json({ error: "Trade not found" }, { status: 404 });
    if (trade.kind !== "buy" || trade.status !== "awaiting_payment") {
      return NextResponse.json({ trade });
    }
    await db.update(trades).set({ status: "processing" }).where(eq(trades.id, trade.id));
    return NextResponse.json({ trade: { ...trade, status: "processing" } });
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
    if (!body.payoutDetails) {
      return NextResponse.json({ error: "Add where you want to receive payment first." }, { status: 400 });
    }

    // Atomically debit the wallet only if it has enough balance — avoids a
    // race where two concurrent sells both read a balance that's only
    // really enough for one of them.
    const debited = await db
      .update(wallets)
      .set({ balanceUsdc: sql`${wallets.balanceUsdc} - ${tokenAmount}`, updatedAt: new Date() })
      .where(and(eq(wallets.userId, userId), sql`${wallets.balanceUsdc} >= ${tokenAmount}`))
      .returning({ balanceUsdc: wallets.balanceUsdc });

    if (debited.length === 0) {
      return NextResponse.json(
        { error: "Insufficient wallet balance. Deposit USDC first." },
        { status: 400 }
      );
    }

    const [trade] = await db
      .insert(trades)
      .values({
        id: randomUUID(),
        userId,
        kind: "sell",
        tokenAmount: tokenAmount.toFixed(6),
        fiatAmount: (tokenAmount * rate).toFixed(2),
        method,
        rate: rate.toFixed(2),
        status: "processing",
        payoutDetails: body.payoutDetails as PayoutDetails,
      })
      .returning();

    return NextResponse.json({ trade, wallet: debited[0] }, { status: 201 });
  }

  if (body.action === "initiate_buy") {
    const [trade] = await db
      .insert(trades)
      .values({
        id: randomUUID(),
        userId,
        kind: "buy",
        tokenAmount: tokenAmount.toFixed(6),
        fiatAmount: (tokenAmount * rate).toFixed(2),
        method,
        rate: rate.toFixed(2),
        status: "awaiting_payment",
      })
      .returning();

    return NextResponse.json({ trade }, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
