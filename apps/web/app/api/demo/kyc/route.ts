import { NextResponse } from "next/server";
import { demoKyc } from "@/lib/demo-store";

// DEMO ONLY — simulates the ZK-KYC pending -> verified transition with a
// timer instead of a real provider round-trip. Real version lives in
// apps/web/app/_reference-api/kyc/{route,start/route,webhook/route}.ts

export async function GET() {
  return NextResponse.json({ kyc: demoKyc });
}

export async function POST() {
  demoKyc.status = "pending";
  // Simulate provider verification completing shortly after.
  setTimeout(() => {
    demoKyc.status = "verified";
  }, 4000);
  return NextResponse.json({ kyc: demoKyc });
}
