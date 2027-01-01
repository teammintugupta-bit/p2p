"use client";

import { useEffect, useState } from "react";
import type { KycStep } from "@/lib/demo-store";
import ZKPassportVerifyButton from "./ZKPassportVerifyButton";

type KycState = {
  status: "none" | "pending" | "verified";
  step: KycStep;
  documentType?: string;
  documentFileName?: string;
  livenessPassed?: boolean;
  provider?: "zkpassport" | "simulated";
  uniqueIdentifier?: string;
};

const STEP_ORDER: KycStep[] = [
  "document_select",
  "document_upload",
  "liveness_check",
  "review",
  "processing",
  "verified",
];

const DOC_OPTIONS = [
  { id: "passport", icon: "🛂", name: "Passport", desc: "Most countries accepted" },
  { id: "aadhaar", icon: "🪪", name: "Aadhaar Card", desc: "India — instant match" },
  { id: "drivers_license", icon: "🚗", name: "Driver's License", desc: "Government-issued photo ID" },
];

export default function KycWizard({
  kyc,
  onClose,
  onUpdate,
}: {
  kyc: KycState;
  onClose: () => void;
  onUpdate: (next: KycState) => void;
}) {
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const act = async (action: string, extra?: Record<string, unknown>) => {
    const res = await fetch("/api/demo/kyc", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    const d = await res.json();
    onUpdate(d.kyc);
  };

  useEffect(() => {
    if (kyc.step === "not_started") act("begin").catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stepIndex = Math.max(0, STEP_ORDER.indexOf(kyc.step));

  const runLiveness = () => {
    setScanning(true);
    setTimeout(() => {
      setScanning(false);
      act("liveness_check");
    }, 1800);
  };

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

        {(kyc.step === "document_select" || kyc.step === "not_started") && (
          <>
            <div className="zkp-real-block">
              <div className="zkp-real-label">
                Scan your passport with the ZKPassport app <span className="real-tag">REAL</span>
              </div>
              <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 12 }}>
                Generates an actual zero-knowledge proof on your phone and verifies it
                cryptographically on our server — nothing here is simulated.
              </div>
              <ZKPassportVerifyButton
                onVerified={() => {
                  fetch("/api/demo/kyc")
                    .then((r) => r.json())
                    .then((d) => onUpdate(d.kyc));
                }}
              />
            </div>

            <div className="zkp-divider">or verify manually below</div>
          </>
        )}

        {kyc.step !== "verified" && kyc.step !== "processing" && (
          <div className="step-progress">
            {STEP_ORDER.slice(0, 4).map((s, i) => (
              <div key={s} className={`seg ${i <= stepIndex ? "done" : ""}`} />
            ))}
          </div>
        )}

        {(kyc.step === "document_select" || kyc.step === "not_started") && (
          <>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
              Choose a document type <span className="sim-tag">MANUAL</span>
            </div>
            {DOC_OPTIONS.map((d) => (
              <div key={d.id} className="doc-option" onClick={() => act("select_document", { documentType: d.id })}>
                <span className="icon">{d.icon}</span>
                <div>
                  <div className="name">{d.name}</div>
                  <div className="desc">{d.desc}</div>
                </div>
              </div>
            ))}
          </>
        )}

        {kyc.step === "document_upload" && (
          <>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
              Upload a clear photo of your {kyc.documentType?.replace("_", " ")}
            </div>
            <label className={`upload-zone ${localFileName ? "uploaded" : ""}`}>
              <span className="big-icon">{localFileName ? "✓" : "📄"}</span>
              {localFileName ?? "Click to choose a file, or drag it here"}
              <input
                type="file"
                accept="image/*,.pdf"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setLocalFileName(f.name);
                }}
              />
            </label>
            <button
              className="btn-primary"
              style={{ width: "100%", padding: 11 }}
              disabled={!localFileName}
              onClick={() => act("upload_document", { fileName: localFileName })}
            >
              Continue
            </button>
          </>
        )}

        {kyc.step === "liveness_check" && (
          <>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4, textAlign: "center" }}>
              Liveness check — look directly at the camera
            </div>
            <div className={`liveness-frame ${scanning ? "scanning" : ""}`}>
              {scanning ? "🔄" : "🙂"}
            </div>
            <button className="btn-primary" style={{ width: "100%", padding: 11 }} disabled={scanning} onClick={runLiveness}>
              {scanning ? "Scanning…" : "Start face scan"}
            </button>
          </>
        )}

        {kyc.step === "review" && (
          <>
            <div className="review-row">
              <span className="k">Document type</span>
              <span className="v">{kyc.documentType?.replace("_", " ")}</span>
            </div>
            <div className="review-row">
              <span className="k">Document file</span>
              <span className="v">{kyc.documentFileName}</span>
            </div>
            <div className="review-row">
              <span className="k">Liveness check</span>
              <span className="v" style={{ color: "var(--green)" }}>✓ Passed</span>
            </div>
            <div className="review-row" style={{ border: "none" }}>
              <span className="k">Jurisdiction</span>
              <span className="v">India (auto-detected)</span>
            </div>
            <button
              className="btn-primary"
              style={{ width: "100%", padding: 12, marginTop: 14 }}
              onClick={() => act("submit")}
            >
              Submit for verification
            </button>
          </>
        )}

        {kyc.step === "processing" && (
          <div className="processing-wrap">
            <div className="spinner" />
            <div style={{ fontWeight: 600, marginBottom: 4 }}>Verifying your identity…</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Generating zero-knowledge proof — this takes a few seconds
            </div>
          </div>
        )}

        {kyc.step === "verified" && (
          <div className="verified-wrap">
            <div className="verified-check">✓</div>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>You're verified</div>
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 6 }}>
              {kyc.provider === "zkpassport"
                ? "Verified with a real zero-knowledge proof (ZKPassport)."
                : "Verified via manual entry — not independently checked yet."}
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
