import { NextRequest, NextResponse } from "next/server";
import { demoKyc } from "@/lib/demo-store";

// Identity state for this preview instance. The only way to reach
// status "verified" is a real, server-checked ZKPassport proof — see
// app/api/zkpassport/verify/route.ts. This route just reads that state
// back and lets it be reset for testing.

export async function GET() {
  return NextResponse.json({ kyc: demoKyc });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  if (action === "reset") {
    demoKyc.status = "none";
    demoKyc.step = "not_started";
    demoKyc.provider = undefined;
    demoKyc.uniqueIdentifier = undefined;
  }

  return NextResponse.json({ kyc: demoKyc });
}
