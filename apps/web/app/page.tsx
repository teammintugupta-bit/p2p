"use client";

import { useEffect, useState } from "react";

type Order = {
  id: string;
  side: "buy" | "sell";
  tokenSymbol: string;
  tokenAmount: string;
  fiatCurrency: string;
  fiatAmount: string;
  pricePerToken: string;
  paymentMethods: string[];
  makerName: string;
  makerTrustScore: number;
  status: string;
  createdAt: string;
};

type KycState = { status: "none" | "pending" | "verified" };

export default function HomePage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [kyc, setKyc] = useState<KycState>({ status: "none" });
  const [form, setForm] = useState({ side: "sell", tokenAmount: "100", pricePerToken: "83.50" });

  const loadOrders = () =>
    fetch("/api/demo/orders").then((r) => r.json()).then((d) => setOrders(d.orders));

  const loadKyc = () =>
    fetch("/api/demo/kyc").then((r) => r.json()).then((d) => setKyc(d.kyc));

  useEffect(() => {
    loadOrders();
    loadKyc();
    const interval = setInterval(loadKyc, 1500);
    return () => clearInterval(interval);
  }, []);

  const startKyc = async () => {
    await fetch("/api/demo/kyc", { method: "POST" });
    loadKyc();
  };

  const createOrder = async () => {
    await fetch("/api/demo/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    loadOrders();
  };

  return (
    <div className="page">
      <div className="banner">
        ⚠️ <strong>Demo preview — not the real app.</strong> This UI runs on
        in-memory sample data so you can see the flow (order book, KYC gate,
        order creation). No wallet, escrow contract, real database, or ZK-KYC
        provider is connected yet. Data resets on redeploy.
      </div>

      <h1>P2P Swap</h1>
      <p className="subtitle">Non-custodial fiat ↔ USDC P2P escrow — architecture preview</p>

      <div className="kyc-box">
        <div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 4 }}>
            Your KYC status
          </div>
          <span className={`pill ${kyc.status}`}>{kyc.status}</span>
        </div>
        {kyc.status === "none" && (
          <button onClick={startKyc}>Start ZK-KYC verification (simulated)</button>
        )}
        {kyc.status === "pending" && <span style={{ color: "var(--muted)", fontSize: 13 }}>Verifying… (auto-completes in ~4s for demo)</span>}
        {kyc.status === "verified" && <span style={{ color: "var(--green)", fontSize: 13 }}>✓ Verified — you can now create orders</span>}
      </div>

      <div className="section-title">Create an order</div>
      <div className="form-box">
        <div className="field">
          <label>Side</label>
          <select value={form.side} onChange={(e) => setForm({ ...form, side: e.target.value })}>
            <option value="sell">Sell USDC</option>
            <option value="buy">Buy USDC</option>
          </select>
        </div>
        <div className="field">
          <label>Amount (USDC)</label>
          <input value={form.tokenAmount} onChange={(e) => setForm({ ...form, tokenAmount: e.target.value })} />
        </div>
        <div className="field">
          <label>Price (₹/USDC)</label>
          <input value={form.pricePerToken} onChange={(e) => setForm({ ...form, pricePerToken: e.target.value })} />
        </div>
        <button onClick={createOrder} disabled={kyc.status !== "verified"}>
          {kyc.status !== "verified" ? "Complete KYC first" : "Post order"}
        </button>
      </div>

      <div className="section-title">Open order book</div>
      {orders.map((o) => (
        <div className="order-card" key={o.id}>
          <div className="order-main">
            <span className={`order-side ${o.side}`}>{o.side.toUpperCase()}</span>
          </div>
          <div className="order-main">
            <span className="order-amount">{o.tokenAmount} {o.tokenSymbol}</span>
            <span className="order-maker">{o.makerName} · trust {o.makerTrustScore}</span>
          </div>
          <div className="order-price">
            <div className="rate">₹{o.pricePerToken} / {o.tokenSymbol}</div>
            <div className="methods">{o.paymentMethods.join(", ")}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
