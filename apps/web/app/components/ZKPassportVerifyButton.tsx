"use client";

import { useEffect, useState } from "react";
import { VerifyWithZKPassport } from "@zkpassport/ui/react-button";
import { ZKPASSPORT_DOMAIN, ZKPASSPORT_SCOPE } from "@/lib/zkpassport";

// REAL ZKPassport integration — this renders the actual verification
// button from @zkpassport/ui and talks to the real @zkpassport/sdk on the
// server (see app/api/zkpassport/verify/route.ts). Scanning your passport
// with the ZKPassport mobile app produces a genuine zero-knowledge proof;
// nothing here is simulated. It does need that phone app to complete —
// there's no way to fake a real proof from this page.

export default function ZKPassportVerifyButton({ onVerified }: { onVerified: () => void }) {
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/zkpassport/session")
      .then((r) => r.json())
      .then((d) => setSessionId(d.sessionId))
      .catch(() => setSessionId(null));
  }, []);

  if (!sessionId) {
    return (
      <div style={{ fontSize: 12, color: "var(--muted)", padding: "12px 0" }}>
        Starting a secure verification session…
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
      bind={{ data: sessionId }}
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
