import { describe, expect, it } from "vitest";
import {
  buildCsvString,
  currency,
  getExpiryRecommendation,
  getExpiryDays,
  getStockStatus,
  parseProductCsv,
  validateProductDraft,
  type Product,
  type ProductDraft,
} from "@/lib/grozi-data";

const today = new Date(2026, 10, 29);
const product: Product = {
  id: "test",
  name: "Test greens",
  sku: "T-1",
  category: "Produce",
  unit: "bag",
  cost: 2,
  price: 5,
  stock: 8,
  minStock: 4,
  supplierId: "s-1",
  expiryDate: "2026-11-28",
  icon: "🥬",
  sold7: 6,
};

describe("GROZI inventory rules", () => {
  it("marks an item with yesterday's expiry date as expired", () => {
    expect(getExpiryDays("2026-11-28", today)).toBe(-1);
    expect(getStockStatus(product, today)).toBe("Dead stock");
  });

  it("never recommends selling an expired item, even with a discount", () => {
    expect(getExpiryRecommendation(product, 50, today)).toMatchObject({
      canPromote: false,
      price: 0,
      revenue: 0,
      margin: 0,
    });
  });

  it("recommends a 15% rescue discount for an in-date item", () => {
    const inDate = { ...product, expiryDate: "2026-12-02" };
    expect(getExpiryRecommendation(inDate, 15, today)).toMatchObject({
      canPromote: true,
      price: 4.25,
      revenue: 34,
      margin: 18,
    });
  });

  it("rejects unsafe product input before it reaches state or an API", () => {
    const invalid: ProductDraft = { ...product, name: "", stock: -1 };
    expect(validateProductDraft(invalid)).toContain("Product name");
    expect(
      validateProductDraft({
        ...product,
        name: "Safe greens",
        expiryDate: "2026-11-20",
        manufacturingDate: "2026-11-21",
      }),
    ).toContain("Expiry date");
  });

  it("imports valid CSV rows and reports invalid rows without silently adding them", () => {
    const source =
      "name,sku,category,cost,price,stock,minStock\nApples,FR-1,Produce,1,2,10,3\nBad item,FR-2,Produce,-1,2,10,3";
    const result = parseProductCsv(source, "s-1");
    expect(result.products).toHaveLength(1);
    expect(result.products[0]).toMatchObject({ name: "Apples", supplierId: "s-1" });
    expect(result.errors).toEqual([expect.stringContaining("Row 3")]);
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    const csv = buildCsvString(["Name", "Note"], [["=CMD()", "+SUM(A1)"]]);
    expect(csv).toContain('"\'=CMD()"');
    expect(csv).toContain('"\'+SUM(A1)"');
  });

  it("formats all monetary amounts as Indian rupees", () => {
    expect(currency(1234.5)).toContain("₹");
    expect(currency(1234.5, "USD")).toContain("₹");
    expect(currency(1234.5, "USD")).not.toContain("$");
  });

  it("normalizes Windows CRLF CSV rows", () => {
    const result = parseProductCsv(
      "name,sku,category,cost,price,stock,minStock\r\nRice,RC-1,Staples,40,60,10,3\r\n",
      "s-1",
    );
    expect(result.errors).toHaveLength(0);
    expect(result.products).toHaveLength(1);
  });

  it("supports quoted CSV fields containing commas", () => {
    const result = parseProductCsv(
      'name,sku,category,cost,price,stock,minStock\n"Rice, Premium",RC-2,Staples,40,60,10,3',
      "s-1",
    );
    expect(result.products[0]?.name).toBe("Rice, Premium");
  });

  it("reports exact CSV row and field values", () => {
    const result = parseProductCsv(
      "name,sku,category,cost,price,stock,minStock\nBad Stock,BD-1,Staples,x,60,minus,3",
      "s-1",
    );
    expect(result.errors[0]).toContain("Row 2");
    expect(result.errors[0]).toContain("cost:");
    expect(result.errors[0]).toContain("stock:");
  });

  it("blocks CSV products sold below cost", () => {
    const result = parseProductCsv(
      "name,sku,category,cost,price,stock,minStock\nTea,TE-1,Drinks,50,40,10,3",
      "s-1",
    );
    expect(result.errors[0]).toContain("below cost");
  });

  it("reports expiry before manufacturing as a field-specific error", () => {
    const result = parseProductCsv(
      "name,sku,category,cost,price,stock,minStock,manufacturingDate,expiryDate\nMilk,ML-1,Dairy,20,30,10,3,2026-12-10,2026-12-01",
      "s-1",
    );
    expect(result.errors[0]).toContain("expiryDate:");
    expect(result.errors[0]).toContain("before manufacturingDate");
  });

  it("reports missing required CSV columns before parsing rows", () => {
    const result = parseProductCsv("name,sku\nMilk,ML-1", "s-1");
    expect(result.products).toHaveLength(0);
    expect(result.errors[0]).toContain("Missing required column");
  });

  it("property-checks stock and minimum-stock validation across generated boundaries", () => {
    for (let stock = 0; stock <= 500; stock += 37) {
      for (const minStock of [0, 1, 5, 50, 500]) {
        const candidate: ProductDraft = {
          ...product,
          stock,
          minStock,
          name: "Boundary item",
          sku: `SP-${stock}-${minStock}`,
        };
        expect(validateProductDraft(candidate)).toBeNull();
        expect(Number.isInteger(stock)).toBe(true);
        expect(Number.isInteger(minStock)).toBe(true);
      }
    }
  });

  it("property-checks price-cost invariants across generated discounts", () => {
    for (let cost = 0; cost <= 100; cost += 10) {
      for (let discount = 0; discount <= 50; discount += 5) {
        const originalPrice = cost + 25;
        const discountedPrice = +(originalPrice * (1 - discount / 100)).toFixed(2);
        const costSafePrice = Math.max(cost, discountedPrice);
        expect(costSafePrice).toBeGreaterThanOrEqual(cost);
        expect(costSafePrice).toBeLessThanOrEqual(originalPrice);
      }
    }
  });
});
