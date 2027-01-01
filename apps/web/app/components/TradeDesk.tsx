"use client";

import { useMemo, useState } from "react";
import PayoutDetailsForm, { type PayoutDetailsValue } from "./PayoutDetailsForm";

type PaymentMethod = "UPI" | "BANK TRANSFER" | "UNOCASH" | "CDM";

// The desk buys low, sells high — ₹1 apart per method. sellRate is what a
// buyer pays per USDC (side="buy" here, since the desk is selling to them);
// buyRate is what a seller receives per USDC (side="sell").
const RATES: { method: PaymentMethod; sellRate: number; buyRate: number }[] = [
  { method: "UPI", sellRate: 100, buyRate: 99 },
  { method: "BANK TRANSFER", sellRate: 98.5, buyRate: 97.5 },
  { method: "UNOCASH", sellRate: 98, buyRate: 97 },
  { method: "CDM", sellRate: 98, buyRate: 97 },
];

const DESK_RECEIVING_DETAILS: Record<PaymentMethod, string> = {
  UPI: "p2pswap@okhdfcbank",
  "BANK TRANSFER": "A/C 50100998877665 · IFSC HDFC0001234 · P2P Swap Technologies Pvt Ltd",
  UNOCASH: "Cash deposit code: P2P-9981 (show at any Unocash point)",
  CDM: "Card/Cash Deposit Machine ref: P2P-9981",
};

type Trade = {
  id: string;
  kind: "buy" | "sell";
  tokenAmount: string;
  fiatAmount: string;
  method: PaymentMethod;
  rate: string;
  status: "awaiting_payment" | "processing" | "completed" | "cancelled";
  payoutDetails?: PayoutDetailsValue;
};

export default function TradeDesk({
  signedIn,
  verified,
  walletBalance,
  onRequireKyc,
  onWalletUpdate,
}: {
  signedIn: boolean;
  verified: boolean;
  walletBalance: number;
  onRequireKyc: () => void;
  onWalletUpdate: () => void;
}) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [amount, setAmount] = useState("100");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [payout, setPayout] = useState<PayoutDetailsValue>({ method: "UPI" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trade, setTrade] = useState<Trade | null>(null);

  const rateRow = RATES.find((r) => r.method === method)!;
  const rate = side === "buy" ? rateRow.sellRate : rateRow.buyRate;
  const total = useMemo(() => (Number(amount || 0) * rate).toFixed(2), [amount, rate]);

  const reset = () => {
    setTrade(null);
    setError(null);
  };

  const startBuy = async () => {
    if (!signedIn) return void (window.location.href = "/login");
    if (!verified) return onRequireKyc();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "initiate_buy", tokenAmount: amount, method }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setError(d.error ?? "Something went wrong");
    setTrade(d.trade);
  };

  const startSell = async () => {
    if (!signedIn) return void (window.location.href = "/login");
    if (!verified) return onRequireKyc();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "initiate_sell", tokenAmount: amount, method, payoutDetails: payout }),
    });
    const d = await res.json();
    setBusy(false);
    if (!res.ok) return setError(d.error ?? "Something went wrong");
    setTrade(d.trade);
    onWalletUpdate();
  };

  // Marks that the buyer says they've sent the fiat payment. This only
  // queues the trade for the desk operator to confirm after actually
  // checking their bank/UPI app — it does not credit anything by itself.
  const markPaid = async () => {
    if (!trade) return;
    setBusy(true);
    const res = await fetch("/api/trade", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_paid", tradeId: trade.id }),
    });
    const d = await res.json();
    setBusy(false);
    setTrade(d.trade);
  };

  return (
    <div className="panel">
      <div className="panel-title">
        <span>Trade with P2P Swap Desk</span>
        <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>
          Payout {side === "sell" ? "to you" : "to desk"}
        </span>
      </div>

      {!trade && (
        <>
          <div className="side-toggle">
            <button className={`sell ${side === "sell" ? "active" : ""}`} onClick={() => { setSide("sell"); reset(); }}>
              Sell USDC
            </button>
            <button className={`buy ${side === "buy" ? "active" : ""}`} onClick={() => { setSide("buy"); reset(); }}>
              Buy USDC
            </button>
          </div>

          {side === "sell" && (
            <div className="total-row" style={{ marginBottom: 14 }}>
              <span>Wallet balance</span>
              <span className="amt">{walletBalance.toFixed(2)} USDC</span>
            </div>
          )}

          <div className="form-field">
            <label><span>Amount</span><span>USDC</span></label>
            <div className="input-wrap">
              <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
              <span className="input-suffix">USDC</span>
            </div>
          </div>

          <div className="form-field">
            <label>
              <span>Payment method</span>
              <span>{side === "buy" ? "you pay" : "you receive"} today</span>
            </label>
            <div className="payment-chips">
              {RATES.map((r) => (
                <button
                  key={r.method}
                  className={method === r.method ? "active" : ""}
                  onClick={() => { setMethod(r.method); setPayout({ method: r.method }); }}
                >
                  {r.method} · ₹{(side === "buy" ? r.sellRate : r.buyRate).toFixed(2)}
                </button>
              ))}
            </div>
          </div>

          {side === "sell" && (
            <PayoutDetailsForm allowedMethods={[method]} value={payout} onChange={setPayout} />
          )}

          <div className="total-row">
            <span>Total value</span>
            <span className="amt">₹{Number(total).toLocaleString("en-IN")}</span>
          </div>

          {side === "sell" && (
            <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 12 }}>
              Payout arrives {" "}
              <strong style={{ color: "var(--text)" }}>within 24 hrs</strong> via {method}.
            </div>
          )}

          {error && <div style={{ color: "var(--red)", fontSize: 12, marginBottom: 10 }}>{error}</div>}

          <button
            className={`submit-btn ${side}`}
            disabled={busy}
            onClick={side === "buy" ? startBuy : startSell}
          >
            {!signedIn
              ? "Sign in to trade"
              : !verified
              ? "Verify identity to trade"
              : busy
              ? "Processing…"
              : side === "sell"
              ? "Sell USDC to desk"
              : "Buy USDC from desk"}
          </button>
        </>
      )}

      {trade && trade.kind === "buy" && trade.status === "awaiting_payment" && (
        <>
          <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 10 }}>
            Send ₹{Number(trade.fiatAmount).toLocaleString("en-IN")} via {trade.method} to:
          </div>
          <div className="payout-box">{DESK_RECEIVING_DETAILS[trade.method]}</div>
          <button className="btn-primary" style={{ width: "100%", padding: 12 }} disabled={busy} onClick={markPaid}>
            {busy ? "Notifying desk…" : "I've sent the payment"}
          </button>
          <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 10, textAlign: "center" }}>
            This queues the trade for the desk to confirm once they've checked their {trade.method}{" "}
            account — USDC is credited only after that, never automatically.
          </div>
        </>
      )}

      {trade && trade.kind === "buy" && trade.status === "processing" && (
        <div className="verified-wrap">
          <div className="spinner" style={{ margin: "0 auto 14px" }} />
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>Waiting for the desk</div>
          <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 18 }}>
            We'll credit {trade.tokenAmount} USDC to your wallet once the desk confirms your{" "}
            {trade.method} payment arrived.
          </div>
          <button className="btn-primary" style={{ width: "100%", padding: 11 }} onClick={reset}>
            Back to trading
          </button>
        </div>
      )}

      {trade && trade.kind === "buy" && trade.status === "completed" && (
        <div className="verified-wrap">
          <div className="verified-check">✓</div>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>Trade complete</div>
          <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 18 }}>
            {trade.tokenAmount} USDC credited to your wallet.
          </div>
          <button className="btn-primary" style={{ width: "100%", padding: 11 }} onClick={reset}>
            New trade
          </button>
        </div>
      )}

      {trade && trade.kind === "sell" && trade.status !== "completed" && (
        <div className="verified-wrap">
          <div className="verified-check">✓</div>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>
            {trade.tokenAmount} USDC locked in escrow
          </div>
          <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 18 }}>
            ₹{Number(trade.fiatAmount).toLocaleString("en-IN")} will be sent to your {trade.method}{" "}
            details within 24 hrs. You can track this order's status from your account.
          </div>
          <button className="btn-primary" style={{ width: "100%", padding: 11 }} onClick={reset}>
            New trade
          </button>
        </div>
      )}

      {trade && trade.kind === "sell" && trade.status === "completed" && (
        <div className="verified-wrap">
          <div className="verified-check">✓</div>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>Payout sent</div>
          <div style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 18 }}>
            ₹{Number(trade.fiatAmount).toLocaleString("en-IN")} was sent to your {trade.method} details.
          </div>
          <button className="btn-primary" style={{ width: "100%", padding: 11 }} onClick={reset}>
            New trade
          </button>
        </div>
      )}
    </div>
  );
}
