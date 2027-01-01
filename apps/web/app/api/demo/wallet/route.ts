import { NextRequest, NextResponse } from "next/server";
import { demoWallet } from "@/lib/demo-store";

// DEMO ONLY — in-memory balance, no real blockchain, no real wallet.
// "Deposit" just credits a number. Nothing is sent anywhere.

export async function GET() {
  return NextResponse.json({ wallet: demoWallet });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const amount = Number(body.amount);

  if (!amount || amount <= 0) {
    return NextResponse.json({ error: "Enter a valid deposit amount" }, { status: 400 });
  }

  demoWallet.balanceUSDC += amount;
  return NextResponse.json({ wallet: demoWallet });
}
