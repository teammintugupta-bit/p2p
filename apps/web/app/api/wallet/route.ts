import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, wallets } from "@p2p-swap/db";
import { requireUserId } from "@/lib/require-user";

export const runtime = "nodejs";

export async function GET() {
  const check = await requireUserId();
  if ("error" in check) return check.error;

  const [wallet] = await db.select().from(wallets).where(eq(wallets.userId, check.userId)).limit(1);
  const deskAddress = process.env.DESK_WALLET_ADDRESS ?? null;

  return NextResponse.json({
    wallet: wallet ?? { balanceUsdc: "0", depositAddress: null },
    // The same real wallet address receives both — an EOA works across
    // any EVM chain. No deployed escrow contract yet (see
    // packages/contracts), so every user deposits to this one address
    // and is credited by submitting their transaction hash for
    // independent on-chain verification.
    deposit: deskAddress
      ? {
          address: deskAddress,
          networks: [
            { asset: "base-usdc", label: "USDC on Base" },
            { asset: "bsc-usdt", label: "USDT (BEP-20) on BNB Smart Chain" },
          ],
        }
      : null,
  });
}
