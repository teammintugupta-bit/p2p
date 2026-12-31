import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { escrowTransactions } from "@p2p-swap/db/schema";
import { eq } from "drizzle-orm";

/**
 * POST /api/escrow/webhook
 *
 * Receives on-chain event notifications for the P2PEscrow contract.
 * In production this is called by a chain-indexing service (e.g. Alchemy
 * Notify, QuickNode Streams, or a self-hosted listener using viem's
 * `watchContractEvent`) that watches for TradeLocked / TradeReleased /
 * TradeRefunded / DisputeRaised / DisputeResolved events on Base.
 *
 * DO NOT trust this endpoint's payload blindly in production — verify the
 * webhook signature your indexing provider sends, or (safer) run your own
 * listener process instead of accepting inbound webhooks for anything that
 * moves money. This stub shows the shape of what needs to happen.
 */

type EscrowEventPayload = {
  eventName:
    | "TradeLocked"
    | "FiatMarkedPaid"
    | "TradeReleased"
    | "TradeRefunded"
    | "DisputeRaised"
    | "DisputeResolved";
  tradeId: string; // on-chain trade id, as string (bigint-safe)
  txHash: string;
  blockNumber: number;
  args: Record<string, unknown>;
};

export async function POST(req: NextRequest) {
  // TODO: verify webhook signature from your indexing provider here before
  // trusting `payload` at all.
  const payload = (await req.json()) as EscrowEventPayload;

  const escrowRow = await db.query.escrowTransactions.findFirst({
    where: (t, { eq }) => eq(t.escrowOnchainId, BigInt(payload.tradeId)),
  });

  if (!escrowRow) {
    // Could be an event for a trade not yet linked in our DB (race with the
    // lock tx confirming before our own PATCH call landed) — log and 202.
    return NextResponse.json({ received: true, linked: false }, { status: 202 });
  }

  switch (payload.eventName) {
    case "TradeLocked":
      await db
        .update(escrowTransactions)
        .set({ status: "locked", lockTxHash: payload.txHash, lockedAt: new Date() })
        .where(eq(escrowTransactions.id, escrowRow.id));
      break;
    case "FiatMarkedPaid":
      await db
        .update(escrowTransactions)
        .set({ status: "fiat_marked_paid" })
        .where(eq(escrowTransactions.id, escrowRow.id));
      break;
    case "TradeReleased":
      await db
        .update(escrowTransactions)
        .set({ status: "released", releaseTxHash: payload.txHash, completedAt: new Date() })
        .where(eq(escrowTransactions.id, escrowRow.id));
      break;
    case "TradeRefunded":
      await db
        .update(escrowTransactions)
        .set({ status: "refunded", refundTxHash: payload.txHash, completedAt: new Date() })
        .where(eq(escrowTransactions.id, escrowRow.id));
      break;
    case "DisputeRaised":
      await db
        .update(escrowTransactions)
        .set({ status: "disputed" })
        .where(eq(escrowTransactions.id, escrowRow.id));
      break;
    case "DisputeResolved":
      await db
        .update(escrowTransactions)
        .set({ status: "arbitrated" })
        .where(eq(escrowTransactions.id, escrowRow.id));
      break;
  }

  return NextResponse.json({ received: true, linked: true });
}
