"use client";

import { useState } from "react";

type Wallet = { balanceUsdc: string; depositAddress: string | null };
type DepositInfo = { address: string; networks: { asset: string; label: string }[] } | null;

export default function WalletModal({
  wallet,
  deposit,
  onClose,
  onUpdate,
}: {
  wallet: Wallet;
  deposit: DepositInfo;
  onClose: () => void;
  onUpdate: (w: Wallet) => void;
}) {
  const [asset, setAsset] = useState(deposit?.networks[0]?.asset ?? "base-usdc");
  const [txHash, setTxHash] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ amount: string } | null>(null);

  const submitDeposit = async () => {
    setVerifying(true);
    setError(null);
    const res = await fetch("/api/wallet/deposit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ txHash: txHash.trim(), asset }),
    });
    const d = await res.json();
    setVerifying(false);
    if (!res.ok) return setError(d.error ?? "Couldn't verify that transaction");
    setResult(d.deposit);
    onUpdate(d.wallet);
    setTxHash("");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="kyc-modal" onClick={(e) => e.stopPropagation()}>
        <div className="kyc-modal-header">
          <h2>Your wallet</h2>
          <button onClick={onClose}>✕</button>
        </div>

        <div className="review-row" style={{ border: "none", padding: "2px 0 16px" }}>
          <span className="k">Available balance</span>
          <span className="v" style={{ fontFamily: "var(--mono)", fontSize: 16 }}>
            {Number(wallet.balanceUsdc || 0).toFixed(2)} USDC
          </span>
        </div>

        {deposit ? (
          <>
            <div className="payment-chips" style={{ marginBottom: 14 }}>
              {deposit.networks.map((n) => (
                <button key={n.asset} className={asset === n.asset ? "active" : ""} onClick={() => setAsset(n.asset)}>
                  {n.label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6 }}>
              Send to the desk's wallet on this network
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
              {deposit.address}
            </div>
            <div style={{ fontSize: 10.5, color: "var(--muted)", marginBottom: 16 }}>
              Double-check the network in your wallet app before sending — the address is the same,
              but it must match {deposit.networks.find((n) => n.asset === asset)?.label}.
            </div>

            <div className="form-field">
              <label><span>Transaction hash</span><span>after you've sent it</span></label>
              <div className="input-wrap">
                <input
                  value={txHash}
                  onChange={(e) => setTxHash(e.target.value)}
                  placeholder="0x…"
                  style={{ fontFamily: "var(--mono)", fontSize: 12 }}
                />
              </div>
            </div>

            {error && <div style={{ color: "var(--red)", fontSize: 12, marginBottom: 10 }}>{error}</div>}

            {result ? (
              <div className="verified-wrap">
                <div className="verified-check">✓</div>
                <div style={{ fontWeight: 700 }}>Deposit verified on-chain</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>+{result.amount} credited</div>
              </div>
            ) : (
              <button
                className="btn-primary"
                style={{ width: "100%", padding: 12 }}
                disabled={verifying || !txHash.trim()}
                onClick={submitDeposit}
              >
                {verifying ? "Verifying on-chain…" : "Verify & credit deposit"}
              </button>
            )}
            <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 10, textAlign: "center" }}>
              We independently re-check this transaction on-chain before crediting anything — pasting
              a hash alone never moves your balance.
            </div>
          </>
        ) : (
          <div style={{ fontSize: 12.5, color: "var(--muted)", textAlign: "center", padding: "20px 0" }}>
            Deposits aren't open yet — the desk hasn't configured a receiving wallet.
          </div>
        )}
      </div>
    </div>
  );
}
