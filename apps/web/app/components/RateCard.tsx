"use client";

// Reference rate card — today's INR/USDC rate by payout method.
// DEMO: static numbers, not live-fed. Update here when rates change.
const RATES: { method: string; rate: number }[] = [
  { method: "UPI", rate: 100 },
  { method: "BANK TRANSFER", rate: 98.5 },
  { method: "UNOCASH", rate: 98 },
  { method: "CDM", rate: 98 },
];

export default function RateCard() {
  return (
    <div className="rate-card">
      <div className="rate-card-head">
        <span>Today's rates</span>
        <span className="rate-card-window">Payout within 24 hrs</span>
      </div>
      <div className="rate-card-rows">
        {RATES.map((r) => (
          <div className="rate-card-row" key={r.method}>
            <span className="rate-card-method">{r.method}</span>
            <span className="rate-card-value">₹{r.rate.toFixed(2)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
