import { NextRequest, NextResponse } from "next/server";
import { demoKyc } from "@/lib/demo-store";

// DEMO ONLY — simulates a multi-step ZK-KYC flow (document select -> upload
// -> liveness -> review -> processing -> verified) with an in-memory state
// machine and a timer instead of a real provider round-trip. Real version
// lives in apps/web/app/_reference-api/kyc/{route,start/route,webhook/route}.ts
// and would integrate an actual ZK-KYC provider (e.g. zkMe).

export async function GET() {
  return NextResponse.json({ kyc: demoKyc });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = body.action as string;

  switch (action) {
    case "select_document":
      demoKyc.step = "document_upload";
      demoKyc.documentType = body.documentType ?? "passport";
      break;

    case "upload_document":
      demoKyc.step = "liveness_check";
      demoKyc.documentFileName = body.fileName ?? "document.jpg";
      break;

    case "liveness_check":
      demoKyc.step = "review";
      demoKyc.livenessPassed = true;
      break;

    case "submit":
      demoKyc.step = "processing";
      demoKyc.status = "pending";
      // Simulate the provider's verification round-trip.
      setTimeout(() => {
        demoKyc.step = "verified";
        demoKyc.status = "verified";
        demoKyc.provider = "simulated";
      }, 3500);
      break;

    case "reset":
      demoKyc.status = "none";
      demoKyc.step = "not_started";
      demoKyc.documentType = undefined;
      demoKyc.documentFileName = undefined;
      demoKyc.livenessPassed = undefined;
      demoKyc.provider = undefined;
      demoKyc.uniqueIdentifier = undefined;
      break;

    default:
      demoKyc.step = "document_select";
      break;
  }

  return NextResponse.json({ kyc: demoKyc });
}
