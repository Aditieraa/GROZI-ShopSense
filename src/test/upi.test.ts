import { describe, expect, it } from "vitest";
import {
  buildUpiIntent,
  getSavedMerchantUpiId,
  getUpiStorageKey,
  isValidUpiId,
  normalizeUpiId,
  removeSavedMerchantUpiId,
  saveMerchantUpiId,
} from "@/lib/upi";

describe("UPI intent helpers", () => {
  it("normalizes and validates a merchant VPA", () => {
    expect(normalizeUpiId("  Shop.Owner@OKHDFC ")).toBe("shop.owner@okhdfc");
    expect(isValidUpiId("shop.owner@okhdfc")).toBe(true);
    expect(isValidUpiId("not a VPA")).toBe(false);
  });

  it("creates an INR intent with encoded merchant details", () => {
    const intent = buildUpiIntent({
      payeeAddress: "shop.owner@okhdfc",
      payeeName: "Annapurna Kirana & Fresh Mart",
      amount: 125.5,
      note: "GROZI POS sale",
    });

    const query = new URL(intent).searchParams;
    expect(query.get("pa")).toBe("shop.owner@okhdfc");
    expect(query.get("am")).toBe("125.50");
    expect(query.get("cu")).toBe("INR");
    expect(query.get("pn")).toBe("Annapurna Kirana & Fresh Mart");
  });

  it("rejects a malformed VPA and a non-positive amount", () => {
    expect(() => buildUpiIntent({ payeeAddress: "bad", payeeName: "Shop", amount: 12 })).toThrow();
    expect(() =>
      buildUpiIntent({ payeeAddress: "shop@upi", payeeName: "Shop", amount: 0 }),
    ).toThrow();
  });

  it("stores UPI setup locally for one business only", () => {
    localStorage.clear();
    expect(saveMerchantUpiId("store-a", "  Shop.Owner@OKHDFC  ")).toBe("shop.owner@okhdfc");
    expect(getSavedMerchantUpiId("store-a")).toBe("shop.owner@okhdfc");
    expect(getSavedMerchantUpiId("store-b")).toBe("");
    expect(getUpiStorageKey("store-a")).toBe("grozi-upi-vpa:store-a");
    expect(() => saveMerchantUpiId("store-a", "invalid")).toThrow();
    removeSavedMerchantUpiId("store-a");
    expect(getSavedMerchantUpiId("store-a")).toBe("");
  });
});
