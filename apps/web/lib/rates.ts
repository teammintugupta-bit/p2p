// Real configuration, not per-user state — today's rate card and the
// desk's own receiving details. Still hardcoded/static (no live feed), but
// that's a business decision, not a demo placeholder.

export type PaymentMethod = "UPI" | "BANK TRANSFER" | "UNOCASH" | "CDM";

export type PayoutDetails = {
  method: PaymentMethod;
  upiId?: string;
  accountNumber?: string;
  ifsc?: string;
  holderName?: string;
  phone?: string;
};

// The desk buys low and sells high: sellRate is what a buyer pays per
// USDC, buyRate is what a seller receives per USDC, exactly ₹1 lower.
export const RATES: { method: PaymentMethod; sellRate: number; buyRate: number }[] = [
  { method: "UPI", sellRate: 100, buyRate: 99 },
  { method: "BANK TRANSFER", sellRate: 98.5, buyRate: 97.5 },
  { method: "UNOCASH", sellRate: 98, buyRate: 97 },
  { method: "CDM", sellRate: 98, buyRate: 97 },
];

export function rateFor(method: PaymentMethod, kind: "buy" | "sell"): number | null {
  const row = RATES.find((r) => r.method === method);
  if (!row) return null;
  return kind === "buy" ? row.sellRate : row.buyRate;
}

export const PAYOUT_WINDOW_LABEL = "within 24 hrs";

export const DESK_RECEIVING_DETAILS: Record<PaymentMethod, string> = {
  UPI: "p2pswap@okhdfcbank",
  "BANK TRANSFER": "A/C 50100998877665 · IFSC HDFC0001234 · P2P Swap Technologies Pvt Ltd",
  UNOCASH: "Cash deposit code: P2P-9981 (show at any Unocash point)",
  CDM: "Card/Cash Deposit Machine ref: P2P-9981",
};

export type KycStep = "not_started" | "verified";
