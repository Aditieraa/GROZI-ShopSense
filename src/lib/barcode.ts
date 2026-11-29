import type { Product } from "@/lib/grozi-data";

export type BarcodeCheck = "valid" | "invalid" | "not_applicable";

/**
 * Validates the checksum on numeric retail codes when a decoder returns one.
 * QR values, SKUs and Code-128 payloads intentionally remain unrestricted.
 */
export function getBarcodeCheck(value: string): BarcodeCheck {
  const code = value.trim();
  if (!/^\d{8}$|^\d{12}$|^\d{13}$/.test(code)) return "not_applicable";

  const checkDigit = Number(code.at(-1));
  const sum = code
    .slice(0, -1)
    .split("")
    .reduce((total, digit, index) => {
      const fromRight = code.length - 2 - index;
      return total + Number(digit) * (fromRight % 2 === 0 ? 3 : 1);
    }, 0);
  return (10 - (sum % 10)) % 10 === checkDigit ? "valid" : "invalid";
}

/** Matches a decoded barcode, QR payload, or SKU to the current store catalog. */
export function findCatalogProduct(products: Product[], rawCode: string): Product | undefined {
  const normalized = rawCode.trim().toLowerCase();
  if (!normalized) return undefined;
  return products.find(
    (product) =>
      (product.barcode ?? "").trim().toLowerCase() === normalized ||
      product.sku.trim().toLowerCase() === normalized,
  );
}
