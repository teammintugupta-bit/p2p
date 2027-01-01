"use client";

// Reference rate card — today's INR/USDC rate by payout method.
// The desk buys low and sells high: each method's buy and sell price are
// exactly ₹1 apart. DEMO: static numbers, not live-fed. Update here when
// rates change.
const RATES: { method: string; sellRate: number; buyRate: number }[] = [
  { method: "UPI", sellRate: 100, buyRate: 99 },
  { method: "BANK TRANSFER", sellRate: 98.5, buyRate: 97.5 },
  { method: "UNOCASH", sellRate: 98, buyRate: 97 },
  { method: "CDM", sellRate: 98, buyRate: 97 },
];

export default function RateCard() {
  return (
    <div className="rate-card">
      <div className="rate-card-head">
        <span>Today's rates</span>
        <span className="rate-card-window">Payout within 24 hrs</span>
      </div>
      <div className="rate-card-rows" style={{ fontSize: 10.5, color: "var(--muted)", padding: "0 2px 4px" }}>
        <span />
        <span style={{ display: "flex", gap: 14 }}>
          <span style={{ width: 54, textAlign: "right" }}>You buy</span>
          <span style={{ width: 54, textAlign: "right" }}>You sell</span>
        </span>
      </div>
      <div className="rate-card-rows">
        {RATES.map((r) => (
          <div className="rate-card-row" key={r.method}>
            <span className="rate-card-method">{r.method}</span>
            <span style={{ display: "flex", gap: 14 }}>
              <span className="rate-card-value" style={{ width: 54, textAlign: "right" }}>
                ₹{r.sellRate.toFixed(2)}
              </span>
              <span className="rate-card-value" style={{ width: 54, textAlign: "right" }}>
                ₹{r.buyRate.toFixed(2)}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
