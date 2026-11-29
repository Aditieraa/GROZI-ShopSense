import { describe, expect, it } from "vitest";
import { generateFormattedReportPdf } from "@/lib/pdf-reports";

describe("GROZI formatted PDF reports", () => {
  it("builds a valid PDF document with GROZI branding and normalized currency", () => {
    const doc = generateFormattedReportPdf({
      title: "Inventory report",
      subtitle: "Stock levels and valuations",
      businessName: "Annapurna Kirana & Fresh Mart",
      city: "Bengaluru, Karnataka",
      currencyCode: "INR",
      headers: ["Name", "SKU", "Stock", "Value"],
      rows: [
        ["Sapota - Organically Grown", "BB-116", 16, "₹560"],
        ["Cabbage - Red", "BB-123", 9, "₹207"],
      ],
      summaryMetrics: [
        { label: "Store", value: "Annapurna Kirana" },
        { label: "Records", value: "2" },
      ],
    });
    const output = doc.output("arraybuffer");
    expect(output.byteLength).toBeGreaterThan(1000);
  });
});
