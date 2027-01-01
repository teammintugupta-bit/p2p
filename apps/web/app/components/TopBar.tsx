"use client";

import { signOut } from "next-auth/react";

export default function TopBar({
  signedIn,
  userEmail,
  kycStatus,
  onKycClick,
  walletBalance,
  onWalletClick,
}: {
  signedIn: boolean;
  userEmail: string | null;
  kycStatus: "none" | "verified";
  onKycClick: () => void;
  walletBalance: number;
  onWalletClick: () => void;
}) {
  const label = kycStatus === "none" ? "Unverified" : "Verified";
  const icon = kycStatus === "none" ? "⚠" : "✓";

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
        </div>
        <div className="nav-links">
          <span className="nav-link active">Markets</span>
          <span className="nav-link">Trades</span>
          <span className="nav-link">Disputes</span>
        </div>
        <span className="preview-pill" title="Early preview build">Preview</span>
      </div>
      <div className="topbar-right">
        {signedIn ? (
          <>
            <button className={`kyc-pill-btn ${kycStatus}`} onClick={onKycClick}>
              {icon} <span className="kyc-pill-label">{label}</span>
            </button>
            <button className="btn-primary wallet-btn" onClick={onWalletClick}>
              <span className="wallet-full">{walletBalance.toFixed(2)} USDC</span>
              <span className="wallet-short">{walletBalance.toFixed(0)} USDC</span>
            </button>
            <span style={{ fontSize: 11, color: "var(--muted)", marginLeft: 4 }}>{userEmail}</span>
            <button
              className="nav-link"
              style={{ background: "none", border: "none", cursor: "pointer" }}
              onClick={() => signOut({ callbackUrl: "/" })}
            >
              Sign out
            </button>
          </>
        ) : (
          <>
            <a className="nav-link" href="/login">Sign in</a>
            <a className="btn-primary wallet-btn" href="/signup" style={{ display: "inline-flex", alignItems: "center" }}>
              Create account
            </a>
          </>
        )}
      </div>
    </div>
  );
}
