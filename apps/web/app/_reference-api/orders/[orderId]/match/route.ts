import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { orders, escrowTransactions, kycStatus } from "@p2p-swap/db/schema";
import { eq } from "drizzle-orm";
import { randomUUID } from "crypto";

/**
 * POST /api/orders/:orderId/match
 * Taker accepts an open maker order. This does NOT touch the blockchain —
 * it just records the match and flips the order to "matched", so the seller's
 * client can then call the escrow contract's `lock()` function with their wallet.
 * The actual on-chain lock tx hash gets recorded via PATCH on the escrow route
 * (see /api/escrow/[escrowId]/route.ts) once the seller's wallet confirms it.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: { orderId: string } }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [kyc] = await db
    .select()
    .from(kycStatus)
    .where(eq(kycStatus.userId, session.user.id))
    .limit(1);

  if (!kyc || kyc.status !== "verified") {
    return NextResponse.json(
      { error: "KYC verification required before matching an order" },
      { status: 403 }
    );
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, params.orderId))
    .limit(1);

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (order.status !== "open") {
    return NextResponse.json({ error: "Order is no longer open" }, { status: 409 });
  }
  if (order.userId === session.user.id) {
    return NextResponse.json({ error: "Cannot match your own order" }, { status: 400 });
  }

  const escrowId = randomUUID();

  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({ status: "matched" })
      .where(eq(orders.id, order.id));

    await tx.insert(escrowTransactions).values({
      id: escrowId,
      makerOrderId: order.id,
      takerUserId: session.user.id,
      chain: order.chain,
      status: "pending_lock",
    });
  });

  return NextResponse.json({ escrowTransactionId: escrowId }, { status: 201 });
}
