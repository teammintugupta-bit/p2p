"use client";

const BADGES = [
  { icon: "🔒", label: "Non-custodial escrow" },
  { icon: "🪪", label: "ZK-KYC identity" },
  { icon: "⛓", label: "On-chain settlement (Base)" },
  { icon: "⏱", label: "Payout within 24 hrs" },
  { icon: "🛡", label: "Dispute arbitration" },
];

export default function TrustStrip() {
  return (
    <div className="trust-strip">
      {BADGES.map((b) => (
        <div className="trust-badge-item" key={b.label}>
          <span className="trust-badge-icon">{b.icon}</span>
          <span>{b.label}</span>
        </div>
      ))}
    </div>
  );
}
