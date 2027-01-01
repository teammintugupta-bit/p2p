"use client";

import { useState } from "react";

type Wallet = { balanceUSDC: number; depositAddress: string };

export default function WalletModal({
  wallet,
  onClose,
  onUpdate,
}: {
  wallet: Wallet;
  onClose: () => void;
  onUpdate: (w: Wallet) => void;
}) {
  const [amount, setAmount] = useState("500");
  const [depositing, setDepositing] = useState(false);
  const [done, setDone] = useState(false);

  const deposit = async () => {
    setDepositing(true);
    // Simulate an on-chain confirmation delay.
    await new Promise((r) => setTimeout(r, 1600));
    const res = await fetch("/api/demo/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: Number(amount) }),
    });
    const d = await res.json();
    onUpdate(d.wallet);
    setDepositing(false);
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="kyc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="kyc-modal-header">
          <h2>
            Your wallet <span className="sim-tag">SIMULATED</span>
          </h2>
          <button onClick={onClose}>✕</button>
        </div>
        <p className="kyc-modal-sub">
          In-memory demo balance only — no real blockchain wallet or funds.
        </p>

        <div className="review-row" style={{ border: "none", padding: "2px 0 16px" }}>
          <span className="k">Available balance</span>
          <span className="v" style={{ fontFamily: "var(--mono)", fontSize: 16 }}>
            {wallet.balanceUSDC.toFixed(2)} USDC
          </span>
        </div>

        <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6 }}>
          Demo deposit address (Base)
        </div>
        <div
          style={{
            fontFamily: "var(--mono)",
            fontSize: 12,
            background: "var(--panel)",
            border: "1px solid var(--panel-border-light)",
            borderRadius: 6,
            padding: "9px 11px",
            marginBottom: 16,
            wordBreak: "break-all",
          }}
        >
          {wallet.depositAddress}
        </div>

        <div className="form-field">
          <label><span>Deposit amount</span><span>USDC</span></label>
          <div className="input-wrap">
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
            <span className="input-suffix">USDC</span>
          </div>
        </div>

        {done ? (
          <div className="verified-wrap">
            <div className="verified-check">✓</div>
            <div style={{ fontWeight: 700 }}>Deposit confirmed</div>
          </div>
        ) : (
          <button className="btn-primary" style={{ width: "100%", padding: 12 }} disabled={depositing} onClick={deposit}>
            {depositing ? "Confirming on-chain…" : "Simulate deposit"}
          </button>
        )}
      </div>
    </div>
  );
}
