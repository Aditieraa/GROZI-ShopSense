import QRCode from "qrcode";

/**
 * Browser-only UPI helpers. A UPI intent asks the operating system to open an
 * installed, registered UPI app; it does not expose or store payment details.
 */
const UPI_ID_PATTERN = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/;

export function normalizeUpiId(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidUpiId(value: string): boolean {
  return UPI_ID_PATTERN.test(normalizeUpiId(value));
}

export function getUpiStorageKey(businessId: string): string {
  return `grozi-upi-vpa:${businessId}`;
}

export function getSavedMerchantUpiId(businessId: string): string {
  if (typeof window === "undefined") return "";
  return normalizeUpiId(window.localStorage.getItem(getUpiStorageKey(businessId)) ?? "");
}

export function saveMerchantUpiId(businessId: string, upiId: string): string {
  const normalized = normalizeUpiId(upiId);
  if (!isValidUpiId(normalized)) throw new Error("Enter a valid merchant UPI ID.");
  if (typeof window !== "undefined") {
    window.localStorage.setItem(getUpiStorageKey(businessId), normalized);
  }
  return normalized;
}

export function removeSavedMerchantUpiId(businessId: string): void {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(getUpiStorageKey(businessId));
  }
}

export type UpiIntentInput = {
  payeeAddress: string;
  payeeName: string;
  amount: number;
  note?: string;
};

/** Builds the interoperable UPI deep-link used by installed payment apps. */
export function buildUpiIntent({ payeeAddress, payeeName, amount, note }: UpiIntentInput): string {
  const vpa = normalizeUpiId(payeeAddress);
  if (!isValidUpiId(vpa)) throw new Error("Enter a valid merchant UPI ID.");
  if (!Number.isFinite(amount) || amount <= 0)
    throw new Error("UPI amount must be greater than zero.");

  const params = new URLSearchParams({
    pa: vpa,
    pn: payeeName.trim().slice(0, 80) || "GROZI merchant",
    am: amount.toFixed(2),
    cu: "INR",
  });
  if (note?.trim()) params.set("tn", note.trim().slice(0, 80));
  return `upi://pay?${params.toString()}`;
}

/** Generates a scannable fallback for devices where a UPI app cannot be opened. */
export async function generateUpiQrDataUrl(intent: string): Promise<string> {
  return QRCode.toDataURL(intent, {
    margin: 1,
    width: 240,
    errorCorrectionLevel: "M",
    color: { dark: "#201b33", light: "#ffffff" },
  });
}
