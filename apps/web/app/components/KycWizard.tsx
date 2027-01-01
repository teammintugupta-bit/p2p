"use client";

import type { KycStep } from "@/lib/demo-store";
import ZKPassportVerifyButton from "./ZKPassportVerifyButton";

type KycState = {
  status: "none" | "verified";
  step: KycStep;
  provider?: "zkpassport";
  uniqueIdentifier?: string;
};

export default function KycWizard({
  kyc,
  onClose,
  onUpdate,
}: {
  kyc: KycState;
  onClose: () => void;
  onUpdate: (next: KycState) => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="kyc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="kyc-modal-header">
          <h2>Identity verification</h2>
          <button onClick={onClose}>✕</button>
        </div>
        <p className="kyc-modal-sub">
          Zero-knowledge KYC — prove you&apos;re a verified adult without
          revealing who you are.
        </p>

        {kyc.step !== "verified" && (
          <div className="zkp-real-block">
            <div className="zkp-real-label">
              Scan your passport with the ZKPassport app <span className="real-tag">REAL</span>
            </div>
            <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 12 }}>
              Generates an actual zero-knowledge proof on your phone and verifies it
              cryptographically on our server — this is the only way to verify here.
            </div>
            <ZKPassportVerifyButton
              onVerified={() => {
                fetch("/api/demo/kyc")
                  .then((r) => r.json())
                  .then((d) => onUpdate(d.kyc));
              }}
            />
          </div>
        )}

        {kyc.step === "verified" && (
          <div className="verified-wrap">
            <div className="verified-check">✓</div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>You're verified</div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6 }}>
              Verified with a real zero-knowledge proof (ZKPassport).
            </div>
            {kyc.uniqueIdentifier && (
              <div
                style={{
                  fontFamily: "var(--mono)",
                  fontSize: 10.5,
                  color: "var(--muted)",
                  marginBottom: 14,
                  wordBreak: "break-all",
                }}
              >
                nullifier: {kyc.uniqueIdentifier}
              </div>
            )}
            <div style={{ marginBottom: 18 }} />
            <button className="btn-primary" style={{ width: "100%", padding: 11 }} onClick={onClose}>
              Start trading
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
