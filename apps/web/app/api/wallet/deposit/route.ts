import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { eq, sql } from "drizzle-orm";
import { db, wallets, deposits } from "@p2p-swap/db";
import { requireUserId } from "@/lib/require-user";
import { verifyStablecoinDeposit, type DepositAsset } from "@/lib/onchain";

export const runtime = "nodejs";

const SUPPORTED_ASSETS: DepositAsset[] = ["base-usdc", "bsc-usdt"];

// A user who already holds USDC (Base) or USDT (BEP-20/BSC) sends it to
// the desk's real wallet from their own external wallet, then submits the
// transaction hash here. Nothing is credited on the strength of that
// submission alone — this route re-reads the transaction from the
// relevant chain's public RPC and only credits wallets.balanceUsdc if the
// chain itself shows a matching-token transfer of that amount to the
// desk's address. The same tx hash can never be credited twice (DB
// unique constraint).

export async function POST(req: NextRequest) {
  const check = await requireUserId();
  if ("error" in check) return check.error;
  const { userId } = check;

  const deskAddress = process.env.DESK_WALLET_ADDRESS;
  if (!deskAddress) {
    return NextResponse.json(
      { error: "Deposits aren't open yet — the desk hasn't configured a receiving wallet." },
      { status: 503 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const txHash = String(body.txHash ?? "").trim();
  const asset = body.asset as DepositAsset;

  if (!SUPPORTED_ASSETS.includes(asset)) {
    return NextResponse.json({ error: "Unsupported deposit asset/network" }, { status: 400 });
  }
  if (!txHash) {
    return NextResponse.json({ error: "Paste the transaction hash you sent it with" }, { status: 400 });
  }

  // Reserve this tx hash first — the unique index means a second
  // submission (by anyone) of the same hash fails here, before any
  // verification or crediting happens.
  const depositId = randomUUID();
  try {
    await db.insert(deposits).values({ id: depositId, userId, asset, txHash, status: "pending" });
  } catch {
    return NextResponse.json({ error: "That transaction has already been submitted" }, { status: 409 });
  }

  const result = await verifyStablecoinDeposit(asset, txHash, deskAddress);

  if (!result.verified) {
    await db
      .update(deposits)
      .set({ status: "failed", failureReason: result.reason })
      .where(eq(deposits.id, depositId));
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }

  await db
    .update(deposits)
    .set({
      status: "verified",
      amount: result.amount,
      fromAddress: result.fromAddress,
      verifiedAt: new Date(),
    })
    .where(eq(deposits.id, depositId));

  // 1:1 credit into the shared internal USDC-denominated ledger balance.
  await db
    .update(wallets)
    .set({ balanceUsdc: sql`${wallets.balanceUsdc} + ${result.amount}`, updatedAt: new Date() })
    .where(eq(wallets.userId, userId));

  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, userId)).limit(1);
  return NextResponse.json({ deposit: { id: depositId, ...result }, wallet });
}
