import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { reputationSummary } from "@p2p-swap/db/schema";
import { eq } from "drizzle-orm";

/**
 * GET /api/reputation/:userId
 * Public reputation summary — shown on order listings so counterparties can
 * decide whether to trade with a given maker/taker before locking funds.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: { userId: string } }
) {
  const [row] = await db
    .select()
    .from(reputationSummary)
    .where(eq(reputationSummary.userId, params.userId))
    .limit(1);

  return NextResponse.json({
    reputation:
      row ?? {
        userId: params.userId,
        completedTrades: 0,
        disputesAgainst: 0,
        disputesWon: 0,
        avgRating: null,
        trustScore: 0,
      },
  });
}
