"use client";

export default function MarketStats({ mid }: { mid: number | null }) {
  return (
    <div className="stats-bar">
      <div className="pair-title">
        <span className="pair">USDC/INR</span>
        <span className="pair-sub">P2P merchant rate</span>
      </div>
      <div className="stat">
        <span className="label">Mid price</span>
        <span className="value up">₹{mid ? mid.toFixed(2) : "—"}</span>
      </div>
      <div className="stat">
        <span className="label">24h change</span>
        <span className="value up">+0.34%</span>
      </div>
      <div className="stat">
        <span className="label">24h volume</span>
        <span className="value">₹2.14Cr</span>
      </div>
      <div className="stat">
        <span className="label">Active merchants</span>
        <span className="value">142</span>
      </div>
      <div className="stat">
        <span className="label">Avg release time</span>
        <span className="value">4m 12s</span>
      </div>
    </div>
  );
}
