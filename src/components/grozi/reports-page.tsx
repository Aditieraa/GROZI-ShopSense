import { useState } from "react";
import { ArrowDownToLine, FileText, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buildCsvString, getStockStatus } from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";
import { downloadFormattedReportPdf } from "@/lib/pdf-reports";
import { Card, PageHead, downloadTextFile } from "@/components/grozi/shared-ui";

/** Renders live CSV, formatted PDF, and printable store reports grounded in active business records. */
export function ReportsPage() {
  const {
    activeBusiness,
    products,
    expiryRisks,
    sales,
    movements,
    forecasts,
    deadStock,
    campaigns,
    settings,
  } = useWorkspace();
  const [previewTitle, setPreviewTitle] = useState<string | null>(null);
  const [previewRows, setPreviewRows] = useState<{
    headers: string[];
    rows: Array<Array<unknown>>;
  } | null>(null);

  const buildReportData = (key: string): { headers: string[]; rows: Array<Array<unknown>> } => {
    switch (key) {
      case "Inventory report":
        return {
          headers: [
            "Name",
            "SKU",
            "Category",
            "Stock",
            "Min Stock",
            "Cost",
            "Price",
            "Stock Value",
            "Status",
          ],
          rows: products.map((p) => [
            p.name,
            p.sku,
            p.category,
            p.stock,
            p.minStock,
            p.cost,
            p.price,
            (p.stock * p.cost).toFixed(2),
            getStockStatus(p),
          ]),
        };
      case "Expiry report":
        return {
          headers: [
            "Product",
            "Batch",
            "Expiry Date",
            "Days Left",
            "Qty At Risk",
            "Cost At Risk",
            "Recommended Action",
          ],
          rows: expiryRisks.map((e) => [
            e.productName,
            e.batchNumber,
            e.expiryDate,
            e.daysRemaining,
            e.quantityAtRisk,
            e.purchaseValueAtRisk,
            e.recommendedAction,
          ]),
        };
      case "Sales report":
        return {
          headers: [
            "Sale #",
            "Date",
            "Customer",
            "Payment",
            "Subtotal",
            "Discount",
            "Total",
            "COGS",
            "Gross Profit",
          ],
          rows: sales.map((s) => [
            s.saleNumber,
            s.soldAt.slice(0, 10),
            s.customerName,
            s.paymentMethod,
            s.subtotal,
            s.discountAmount,
            s.totalAmount,
            s.totalCogs,
            s.grossProfit,
          ]),
        };
      case "Stock movement":
        return {
          headers: ["Date", "Product", "Type", "Delta", "Before", "After", "Reason"],
          rows: movements.map((m) => [
            m.createdAt.slice(0, 16),
            m.productName ?? m.productId,
            m.movementType,
            m.quantityDelta,
            m.quantityBefore,
            m.quantityAfter,
            m.reason,
          ]),
        };
      case "AI forecast report":
        return {
          headers: [
            "Product",
            "Stock",
            "Horizon (d)",
            "Predicted Demand",
            "Daily Rate",
            "Reorder Qty",
            "Stockout Date",
            "Confidence %",
            "Model",
          ],
          rows: forecasts.map((f) => [
            f.productName,
            f.currentStock,
            f.horizonDays,
            f.predictedDemand,
            f.dailyRate,
            f.recommendedReorderQty,
            f.estimatedStockoutDate ?? "",
            f.confidenceScore,
            f.modelUsed,
          ]),
        };
      case "Waste reduction":
        return {
          headers: [
            "Category",
            "Item / Batch",
            "Quantity",
            "Value At Risk / Capital Tied",
            "Action",
          ],
          rows: [
            ...expiryRisks.map((e) => [
              "Expiry Risk",
              `${e.productName} (${e.batchNumber})`,
              e.quantityAtRisk,
              e.purchaseValueAtRisk,
              e.recommendedAction,
            ]),
            ...deadStock.map((d) => [
              "Dead Stock",
              d.productName,
              d.quantityRemaining,
              d.capitalTiedUp,
              d.recommendedAction,
            ]),
          ],
        };
      default:
        return {
          headers: ["Campaign", "Channel", "Language", "Discount %", "Status", "Est. Rescue Value"],
          rows: campaigns.map((c) => [
            c.title,
            c.channel,
            c.language,
            c.discountPercentage,
            c.status,
            c.estimatedRescueValue,
          ]),
        };
    }
  };

  const exportReport = (title: string) => {
    const { headers, rows } = buildReportData(title);
    const csv = buildCsvString(headers, rows);
    downloadTextFile(
      csv,
      `${activeBusiness.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${title.toLowerCase().replaceAll(" ", "-")}.csv`,
    );
    toast.success(`${title} CSV exported (${rows.length} rows)`);
  };

  const exportPdfReport = (title: string, description = "") => {
    const { headers, rows } = buildReportData(title);
    const slug = `${activeBusiness.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${title.toLowerCase().replaceAll(" ", "-")}.pdf`;
    downloadFormattedReportPdf(
      {
        title,
        subtitle: description || `${title} generated from live store data`,
        businessName: activeBusiness.name,
        city: activeBusiness.city,
        currencyCode: settings.currencyCode,
        headers,
        rows,
        summaryMetrics: [
          { label: "Store", value: activeBusiness.name },
          { label: "Records", value: String(rows.length) },
          { label: "Currency", value: settings.currencyCode },
          { label: "Report Date", value: new Date().toLocaleDateString("en-IN") },
        ],
      },
      slug,
    );
    toast.success(`${title} PDF downloaded (${rows.length} rows)`);
  };

  const reportCards: Array<[string, string]> = [
    ["Inventory report", "Stock levels, cost valuations, and stock health classification"],
    ["Expiry report", "Batch-level expiry risks, at-risk values, and rescue actions"],
    ["Sales report", "Recorded transactions, revenue, COGS, and gross profit"],
    ["Stock movement", "Auditable receipt, sale, write-off, and adjustment ledger"],
    ["AI forecast report", "Predicted demand, stockout dates, and reorder quantities"],
    ["Waste reduction", "Expiry exposure and dead-stock capital tied up"],
    ["Marketing campaign report", "Saved promotions, channels, languages, and rescue projections"],
  ];

  return (
    <div>
      <PageHead title="Reports">
        <span className="text-xs text-muted-foreground">
          Live exports from {activeBusiness.name} ({settings.currencyCode})
        </span>
      </PageHead>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reportCards.map(([title, description]) => (
          <Card key={title}>
            <ArrowDownToLine className="text-primary" size={20} />
            <h2 className="mt-5 font-bold text-brand-ink">{title}</h2>
            <p className="mt-2 min-h-10 text-xs leading-5 text-muted-foreground">{description}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                className="rounded-lg"
                onClick={() => exportReport(title)}
              >
                Export CSV
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="rounded-lg"
                onClick={() => exportPdfReport(title, description)}
              >
                <FileText size={14} /> Download PDF
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="rounded-lg"
                onClick={() => {
                  setPreviewTitle(title);
                  setPreviewRows(buildReportData(title));
                }}
              >
                <Printer size={14} /> Preview
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <Dialog open={!!previewTitle} onOpenChange={(v) => !v && setPreviewTitle(null)}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {previewTitle} · {activeBusiness.name}
            </DialogTitle>
          </DialogHeader>
          {previewRows && (
            <div>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted">
                    <tr>
                      {previewRows.headers.map((h) => (
                        <th scope="col" key={h} className="px-3 py-2 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.rows.slice(0, 25).map((r, i) => (
                      <tr key={i} className="border-t border-border/60">
                        {r.map((cell, j) => (
                          <td key={j} className="px-3 py-2">
                            {String(cell ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => previewTitle && exportReport(previewTitle)}
                >
                  Download CSV
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => previewTitle && exportPdfReport(previewTitle)}
                >
                  <FileText size={14} /> Download PDF
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer size={14} /> Print report
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
