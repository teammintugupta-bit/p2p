"use client";

type Order = {
  id: string;
  side: "buy" | "sell";
  tokenSymbol: string;
  tokenAmount: string;
  fiatAmount: string;
  pricePerToken: string;
  paymentMethods: string[];
  makerName: string;
  makerTrustScore: number;
  completedTrades: number;
};

function trustTier(score: number) {
  if (score >= 90) return "high";
  if (score >= 70) return "mid";
  return "low";
}

function Row({ order, maxAmount }: { order: Order; maxAmount: number }) {
  const pct = Math.min(100, (Number(order.tokenAmount) / maxAmount) * 100);
  const isAsk = order.side === "sell";
  return (
    <div className={`book-row ${isAsk ? "ask" : "bid"}`}>
      <div className="depth-bar" style={{ width: `${pct}%` }} />
      <span className={`price ${isAsk ? "ask" : "bid"}`}>{order.pricePerToken}</span>
      <span className="amount">{order.tokenAmount}</span>
      <span className="total">₹{Number(order.fiatAmount).toLocaleString("en-IN", { maximumFractionDigits: 0 })}</span>
      <span className="maker-cell">
        <span className="maker-name">{order.makerName}</span>
        <span className={`trust-badge ${trustTier(order.makerTrustScore)}`}>
          {order.makerTrustScore}% · {order.completedTrades.toLocaleString("en-IN")} trades
        </span>
      </span>
    </div>
  );
}

export default function OrderBookPanel({ orders }: { orders: Order[] }) {
  const asks = orders
    .filter((o) => o.side === "sell")
    .sort((a, b) => Number(a.pricePerToken) - Number(b.pricePerToken))
    .slice(0, 7)
    .reverse(); // so lowest ask sits just above the spread

  const bids = orders
    .filter((o) => o.side === "buy")
    .sort((a, b) => Number(b.pricePerToken) - Number(a.pricePerToken))
    .slice(0, 7);

  const maxAmount = Math.max(
    1,
    ...orders.map((o) => Number(o.tokenAmount))
  );

  const bestAsk = asks[asks.length - 1];
  const bestBid = bids[0];
  const mid = bestAsk && bestBid ? (Number(bestAsk.pricePerToken) + Number(bestBid.pricePerToken)) / 2 : null;
  const spread = bestAsk && bestBid ? Number(bestAsk.pricePerToken) - Number(bestBid.pricePerToken) : null;

  return (
    <div className="panel">
      <div className="panel-title">
        <span>Order Book · USDC/INR</span>
        <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>P2P merchants</span>
      </div>

      <div className="book-header">
        <span>Price (₹)</span>
        <span style={{ textAlign: "right" }}>Amount</span>
        <span style={{ textAlign: "right" }}>Total</span>
        <span style={{ textAlign: "right" }}>Merchant</span>
      </div>

      {asks.map((o) => (
        <Row key={o.id} order={o} maxAmount={maxAmount} />
      ))}

      {mid !== null && (
        <div className="spread-row">
          <span className="mid-price">₹{mid.toFixed(2)}</span>
          <span className="spread-label">spread ₹{spread?.toFixed(2)}</span>
        </div>
      )}

      {bids.map((o) => (
        <Row key={o.id} order={o} maxAmount={maxAmount} />
      ))}
    </div>
  );
}
