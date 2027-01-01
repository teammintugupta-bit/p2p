"use client";

import { useMemo, useState } from "react";

const PAYMENT_METHODS = ["UPI", "IMPS", "Bank Transfer", "NEFT"];
const PERCENTS = [25, 50, 75, 100];

export default function OrderForm({
  verified,
  onCreated,
  onRequireKyc,
}: {
  verified: boolean;
  onCreated: () => void;
  onRequireKyc: () => void;
}) {
  const [side, setSide] = useState<"sell" | "buy">("sell");
  const [amount, setAmount] = useState("100");
  const [price, setPrice] = useState("83.50");
  const [methods, setMethods] = useState<string[]>(["UPI"]);
  const [submitting, setSubmitting] = useState(false);

  const total = useMemo(() => {
    const a = Number(amount) || 0;
    const p = Number(price) || 0;
    return (a * p).toFixed(2);
  }, [amount, price]);

  const toggleMethod = (m: string) => {
    setMethods((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const submit = async () => {
    if (!verified) {
      onRequireKyc();
      return;
    }
    setSubmitting(true);
    await fetch("/api/demo/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ side, tokenAmount: amount, pricePerToken: price, paymentMethods: methods }),
    });
    setSubmitting(false);
    onCreated();
  };

  return (
    <div className="panel">
      <div className="panel-title">
        <span>Post an order</span>
      </div>

      <div className="side-toggle">
        <button className={`sell ${side === "sell" ? "active" : ""}`} onClick={() => setSide("sell")}>
          Sell USDC
        </button>
        <button className={`buy ${side === "buy" ? "active" : ""}`} onClick={() => setSide("buy")}>
          Buy USDC
        </button>
      </div>

      <div className="form-field">
        <label><span>Amount</span><span>USDC</span></label>
        <div className="input-wrap">
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          <span className="input-suffix">USDC</span>
        </div>
      </div>

      <div className="percent-row">
        {PERCENTS.map((p) => (
          <button key={p} onClick={() => setAmount(String(Math.round((1000 * p) / 100)))}>
            {p}%
          </button>
        ))}
      </div>

      <div className="form-field">
        <label><span>Price per USDC</span><span>INR</span></label>
        <div className="input-wrap">
          <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" />
          <span className="input-suffix">₹</span>
        </div>
      </div>

      <div className="form-field">
        <label><span>Accepted payment methods</span></label>
        <div className="payment-chips">
          {PAYMENT_METHODS.map((m) => (
            <button key={m} className={methods.includes(m) ? "active" : ""} onClick={() => toggleMethod(m)}>
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="total-row">
        <span>Total value</span>
        <span className="amt">₹{Number(total).toLocaleString("en-IN")}</span>
      </div>

      <button
        className={`submit-btn ${side}`}
        disabled={submitting || methods.length === 0}
        onClick={submit}
      >
        {!verified
          ? "Verify identity to post orders"
          : submitting
          ? "Posting…"
          : side === "sell"
          ? "Post sell order"
          : "Post buy order"}
      </button>
    </div>
  );
}
