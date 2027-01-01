"use client";

export default function TopBar({
  kycStatus,
  onKycClick,
}: {
  kycStatus: "none" | "pending" | "verified";
  onKycClick: () => void;
}) {
  const label = kycStatus === "none" ? "Unverified" : kycStatus === "pending" ? "Verifying…" : "Verified";
  const icon = kycStatus === "none" ? "⚠" : kycStatus === "pending" ? "⏳" : "✓";

  return (
    <div className="topbar">
      <div className="topbar-left">
        <div className="logo">
          <span className="logo-mark">P2P</span>
          <span>P2P Swap</span>
        </div>
        <div className="nav-links">
          <span className="nav-link active">Markets</span>
          <span className="nav-link">Orders</span>
          <span className="nav-link">Wallet</span>
          <span className="nav-link">Disputes</span>
        </div>
      </div>
      <div className="topbar-right">
        <button className={`kyc-pill-btn ${kycStatus}`} onClick={onKycClick}>
          {icon} {label}
        </button>
        <button className="btn-primary">Connect Wallet</button>
      </div>
    </div>
  );
}
