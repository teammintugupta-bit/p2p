import { NextRequest, NextResponse } from "next/server";
import { eq, sql, desc } from "drizzle-orm";
import { db, trades, wallets, users, kycStatus, deposits } from "@p2p-swap/db";
import { requireAdminId } from "@/lib/require-user";

// Internal order-queue + customer view for whoever is operating the desk.
// Gated by a real signed-in account with users.is_admin = true (re-checked
// against the database on every request) — not a shared passcode. Only an
// operator with the database console can grant that flag; no API route
// ever sets it.

export async function GET() {
  const check = await requireAdminId();
  if ("error" in check) return check.error;

  const allTrades = await db
    .select({
      trade: trades,
      userEmail: users.email,
    })
    .from(trades)
    .innerJoin(users, eq(trades.userId, users.id))
    .orderBy(desc(trades.createdAt))
    .limit(200);

  const allUsers = await db
    .select({
      id: users.id,
      email: users.email,
      createdAt: users.createdAt,
      walletBalance: wallets.balanceUsdc,
      kycStatus: kycStatus.status,
      kycProvider: kycStatus.provider,
    })
    .from(users)
    .leftJoin(wallets, eq(wallets.userId, users.id))
    .leftJoin(kycStatus, eq(kycStatus.userId, users.id))
    .orderBy(desc(users.createdAt))
    .limit(500);

  const allDeposits = await db
    .select({ deposit: deposits, userEmail: users.email })
    .from(deposits)
    .innerJoin(users, eq(deposits.userId, users.id))
    .orderBy(desc(deposits.createdAt))
    .limit(200);

  return NextResponse.json({ trades: allTrades, users: allUsers, deposits: allDeposits });
}

// action: "complete" | "cancel"
export async function POST(req: NextRequest) {
  const check = await requireAdminId();
  if ("error" in check) return check.error;

  const body = await req.json().catch(() => ({}));
  const [trade] = await db.select().from(trades).where(eq(trades.id, body.tradeId)).limit(1);
  if (!trade) return NextResponse.json({ error: "Trade not found" }, { status: 404 });

  if (body.action === "complete") {
    if (trade.status === "completed" || trade.status === "cancelled") {
      return NextResponse.json({ trade });
    }
    if (trade.kind === "buy") {
      // Operator has independently confirmed the fiat payment landed
      // (checked their bank/UPI app) — only now does crypto get credited.
      await db
        .update(wallets)
        .set({ balanceUsdc: sql`${wallets.balanceUsdc} + ${trade.tokenAmount}`, updatedAt: new Date() })
        .where(eq(wallets.userId, trade.userId));
    }
    // For a sell, the payoutReference (UTR/bank ref) documents that the
    // operator actually sent the off-platform payout.
    const [updated] = await db
      .update(trades)
      .set({
        status: "completed",
        payoutReference: body.payoutReference ? String(body.payoutReference) : trade.payoutReference,
      })
      .where(eq(trades.id, trade.id))
      .returning();
    return NextResponse.json({ trade: updated });
  }

  if (body.action === "cancel") {
    if (trade.status === "completed" || trade.status === "cancelled") {
      return NextResponse.json({ trade });
    }
    if (trade.kind === "sell") {
      // Refund the escrowed USDC back to the seller's wallet.
      await db
        .update(wallets)
        .set({ balanceUsdc: sql`${wallets.balanceUsdc} + ${trade.tokenAmount}`, updatedAt: new Date() })
        .where(eq(wallets.userId, trade.userId));
    }
    const [updated] = await db
      .update(trades)
      .set({ status: "cancelled" })
      .where(eq(trades.id, trade.id))
      .returning();
    return NextResponse.json({ trade: updated });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
