"use client";

export default function TopBar({
  kycStatus,
  onKycClick,
  walletBalance,
  onWalletClick,
}: {
  kycStatus: "none" | "pending" | "verified";
  onKycClick: () => void;
  walletBalance: number;
  onWalletClick: () => void;
}) {
  const label = kycStatus === "none" ? "Unverified" : kycStatus === "pending" ? "Verifying…" : "Verified";
  const icon = kycStatus === "none" ? "⚠" : kycStatus === "pending" ? "⏳" : "✓";

  return (
    <div className="topbar">
      <div className="topbar-left">
        <div className="logo">
          <svg className="logo-mark" viewBox="0 0 80 80" width="28" height="28" aria-hidden="true">
            <rect width="80" height="80" rx="18" fill="#f0b90b" />
            <path d="M 22 34 A 20 20 0 0 1 58 34" fill="none" stroke="#0b0e11" strokeWidth="6" strokeLinecap="round" />
            <polygon points="58,34 48,28 50,38" fill="#0b0e11" />
            <path d="M 58 46 A 20 20 0 0 1 22 46" fill="none" stroke="#0b0e11" strokeWidth="6" strokeLinecap="round" />
            <polygon points="22,46 32,52 30,42" fill="#0b0e11" />
          </svg>
          <span className="logo-text">P2P Swap</span>
          <a
            href="/logo.svg"
            download="p2p-swap-logo.svg"
            className="logo-download-icon"
            title="Download logo (SVG)"
            aria-label="Download logo (SVG)"
          >
            ⬇
          </a>
        </div>
        <div className="nav-links">
          <span className="nav-link active">Markets</span>
          <span className="nav-link">Trades</span>
          <span className="nav-link">Disputes</span>
        </div>
      </div>
      <div className="topbar-right">
        <button className={`kyc-pill-btn ${kycStatus}`} onClick={onKycClick}>
          {icon} <span className="kyc-pill-label">{label}</span>
        </button>
        <button className="btn-primary wallet-btn" onClick={onWalletClick}>
          <span className="wallet-full">{walletBalance.toFixed(2)} USDC</span>
          <span className="wallet-short">{walletBalance.toFixed(0)} USDC</span>
        </button>
      </div>
    </div>
  );
}
