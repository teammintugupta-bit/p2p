import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth"; // your NextAuth v5 config export
import { db } from "@/lib/db";
import { orders, kycStatus } from "@p2p-swap/db/schema";
import { eq, and } from "drizzle-orm";
import { randomUUID } from "crypto";
import { z } from "zod";

const createOrderSchema = z.object({
  side: z.enum(["buy", "sell"]),
  chain: z.string().default("base"),
  tokenSymbol: z.string().default("USDC"),
  tokenAmount: z.string(), // decimal as string to avoid float precision issues
  fiatCurrency: z.string(),
  fiatAmount: z.string(),
  pricePerToken: z.string(),
  paymentMethods: z.array(z.string()).min(1),
});

/**
 * GET /api/orders
 * Lists open orders (the public order book). Add pagination/filtering
 * (chain, fiatCurrency, side) once volume justifies it.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const side = searchParams.get("side"); // "buy" | "sell" | null

  const rows = await db
    .select()
    .from(orders)
    .where(
      side
        ? and(eq(orders.status, "open"), eq(orders.side, side as "buy" | "sell"))
        : eq(orders.status, "open")
    );

  return NextResponse.json({ orders: rows });
}

/**
 * POST /api/orders
 * Creates a new order. Requires the user to be authenticated AND have a
 * verified KYC status (ZK-KYC credential) before an order can be listed.
 */
export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Gate on KYC before allowing an order to be created.
  const [kyc] = await db
    .select()
    .from(kycStatus)
    .where(eq(kycStatus.userId, session.user.id))
    .limit(1);

  if (!kyc || kyc.status !== "verified") {
    return NextResponse.json(
      { error: "KYC verification required before creating an order" },
      { status: 403 }
    );
  }

  const id = randomUUID();
  await db.insert(orders).values({
    id,
    userId: session.user.id,
    side: parsed.data.side,
    chain: parsed.data.chain,
    tokenSymbol: parsed.data.tokenSymbol,
    tokenAmount: parsed.data.tokenAmount,
    fiatCurrency: parsed.data.fiatCurrency,
    fiatAmount: parsed.data.fiatAmount,
    pricePerToken: parsed.data.pricePerToken,
    paymentMethods: parsed.data.paymentMethods,
    status: "open",
  });

  return NextResponse.json({ id }, { status: 201 });
}
