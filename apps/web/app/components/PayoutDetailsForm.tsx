"use client";

export type PayoutDetailsValue = {
  method: "UPI" | "BANK TRANSFER" | "UNOCASH" | "CDM";
  upiId?: string;
  accountNumber?: string;
  ifsc?: string;
  holderName?: string;
  phone?: string;
};

export default function PayoutDetailsForm({
  allowedMethods,
  value,
  onChange,
}: {
  allowedMethods: string[];
  value: PayoutDetailsValue;
  onChange: (v: PayoutDetailsValue) => void;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 6 }}>
        Where should payment be sent?
      </div>
      <div className="payment-chips" style={{ marginBottom: 12 }}>
        {allowedMethods.map((m) => (
          <button
            key={m}
            className={value.method === m ? "active" : ""}
            onClick={() => onChange({ method: m as PayoutDetailsValue["method"] })}
          >
            {m}
          </button>
        ))}
      </div>

      {value.method === "UPI" && (
        <div className="form-field">
          <label><span>UPI ID</span></label>
          <div className="input-wrap">
            <input
              placeholder="yourname@oksbi"
              value={value.upiId ?? ""}
              onChange={(e) => onChange({ ...value, upiId: e.target.value })}
            />
          </div>
        </div>
      )}

      {value.method === "BANK TRANSFER" && (
        <>
          <div className="form-field">
            <label><span>Account holder name</span></label>
            <div className="input-wrap">
              <input
                value={value.holderName ?? ""}
                onChange={(e) => onChange({ ...value, holderName: e.target.value })}
              />
            </div>
          </div>
          <div className="form-field">
            <label><span>Account number</span></label>
            <div className="input-wrap">
              <input
                value={value.accountNumber ?? ""}
                onChange={(e) => onChange({ ...value, accountNumber: e.target.value })}
              />
            </div>
          </div>
          <div className="form-field">
            <label><span>IFSC code</span></label>
            <div className="input-wrap">
              <input
                value={value.ifsc ?? ""}
                onChange={(e) => onChange({ ...value, ifsc: e.target.value.toUpperCase() })}
              />
            </div>
          </div>
        </>
      )}

      {(value.method === "UNOCASH" || value.method === "CDM") && (
        <>
          <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 8 }}>
            {value.method === "UNOCASH"
              ? "Cash payout collected at a partner Unocash point."
              : "Cash/card payout collected via a Cash Deposit Machine."}
          </div>
          <div className="form-field">
            <label><span>Name on pickup</span></label>
            <div className="input-wrap">
              <input
                value={value.holderName ?? ""}
                onChange={(e) => onChange({ ...value, holderName: e.target.value })}
              />
            </div>
          </div>
          <div className="form-field">
            <label><span>Phone number</span></label>
            <div className="input-wrap">
              <input
                placeholder="10-digit mobile number"
                value={value.phone ?? ""}
                onChange={(e) => onChange({ ...value, phone: e.target.value })}
              />
            </div>
          </div>
        </>
      )}

      <div style={{ fontSize: 10.5, color: "var(--muted)" }}>
        Preview build — these details aren&apos;t stored, sent, or paid out yet.
      </div>
    </div>
  );
}
