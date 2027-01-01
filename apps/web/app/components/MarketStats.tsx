"use client";

export default function MarketStats({ mid }: { mid: number | null }) {
  return (
    <div className="stats-bar">
      <div className="pair-title">
        <span className="pair">USDC/INR</span>
        <span className="pair-sub">Desk avg. rate</span>
      </div>
      <div className="stat">
        <span className="label">Avg rate</span>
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
        <span className="label">Counterparty</span>
        <span className="value">P2P Swap Desk</span>
      </div>
      <div className="stat">
        <span className="label">Payout window</span>
        <span className="value">within 24 hrs</span>
      </div>
    </div>
  );
}
