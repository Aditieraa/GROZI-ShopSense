import { describe, expect, it } from "vitest";
import { findCatalogProduct, getBarcodeCheck } from "@/lib/barcode";
import { initialProducts } from "@/lib/grozi-data";

describe("barcode and QR catalog matching", () => {
  it("accepts valid retail checksums and rejects a malformed UPC-A value", () => {
    expect(getBarcodeCheck("036000291452")).toBe("valid");
    expect(getBarcodeCheck("139875032890")).toBe("invalid");
    expect(getBarcodeCheck("grozi://stock/SAP-01")).toBe("not_applicable");
  });

  it("matches catalog barcodes and SKUs without creating unknown products", () => {
    expect(findCatalogProduct(initialProducts, "890101000116")?.name).toContain("Sapota");
    expect(findCatalogProduct(initialProducts, initialProducts[0]!.sku)?.id).toBe(
      initialProducts[0]!.id,
    );
    expect(findCatalogProduct(initialProducts, "UNKNOWN-99999")).toBeUndefined();
  });
});
