"use client";

import { useSession } from "next-auth/react";
import { VerifyWithZKPassport } from "@zkpassport/ui/react-button";
import { ZKPASSPORT_DOMAIN, ZKPASSPORT_SCOPE } from "@/lib/zkpassport";

// REAL ZKPassport integration — this renders the actual verification
// button from @zkpassport/ui and talks to the real @zkpassport/sdk on the
// server (see app/api/zkpassport/verify/route.ts). Scanning your passport
// with the ZKPassport mobile app produces a genuine zero-knowledge proof;
// nothing here is simulated. It does need that phone app to complete —
// there's no way to fake a real proof from this page.
//
// The proof is bound to your real, signed-in account id (from the
// session), not a value this component makes up — the server re-derives
// the same binding independently and rejects anything else.

export default function ZKPassportVerifyButton({ onVerified }: { onVerified: () => void }) {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;

  if (status === "loading") {
    return <div style={{ fontSize: 12, color: "var(--muted)", padding: "12px 0" }}>Loading…</div>;
  }
  if (!userId) {
    return (
      <div style={{ fontSize: 12, color: "var(--muted)", padding: "12px 0" }}>
        <a href="/login" style={{ color: "var(--text)" }}>Sign in</a> first to verify your identity.
      </div>
    );
  }

  return (
    <VerifyWithZKPassport
      purpose="Prove you are an adult, your face matches your ID, and you're not on a sanctions list — without revealing who you are"
      service={{ domain: ZKPASSPORT_DOMAIN, scope: ZKPASSPORT_SCOPE }}
      query={{
        age: { min: 18 },
        facematch: { mode: "strict" },
        sanctions: true,
      }}
      bind={{ data: userId }}
      style={{ variant: "filled", label: "Verify with ZKPassport" }}
      onSuccess={async ({ proofs, result }) => {
        try {
          const res = await fetch("/api/zkpassport/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ proofs, result }),
          });
          const data = await res.json();
          if (data.verified) {
            onVerified();
            return true;
          }
          return false; // shows the button's own error state
        } catch {
          return false;
        }
      }}
    />
  );
}
