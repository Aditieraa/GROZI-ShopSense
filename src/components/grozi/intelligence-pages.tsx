import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, ChevronRight, Leaf, Sparkles, Truck } from "lucide-react";
import { Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { ResponsiveChart } from "@/components/ui/responsive-chart";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { currency, readableDate } from "@/lib/grozi-data";
import { simulateDiscountScenario, type ExpiryRiskItem } from "@/lib/ml-engine";
import { useWorkspace } from "@/lib/grozi-state";
import { Card, Empty, PageHead, chartTooltip } from "@/components/grozi/shared-ui";

export function InsightsPage() {
  const { products, forecasts, expiryRisks, deadStock, insights, settings, refreshWorkspace } =
    useWorkspace();
  const [running, setRunning] = useState(false);

  const urgentReorder = forecasts
    .filter((f) => f.recommendedReorderQty > 0)
    .sort((a, b) => (a.daysUntilStockout ?? 99) - (b.daysUntilStockout ?? 99))[0];
  const topRescue = expiryRisks.find((e) => e.canSellOrPromote);
  const topDead = deadStock[0];

  const categoryConfidence = useMemo(() => {
    const byCat = new Map<string, number[]>();
    for (const f of forecasts) {
      const cat = products.find((p) => p.id === f.productId)?.category ?? "Other";
      const arr = byCat.get(cat) ?? [];
      arr.push(f.confidenceScore);
      byCat.set(cat, arr);
    }
    return [...byCat.entries()]
      .slice(0, 3)
      .map(([label, scores]) => [
        label,
        Math.round(scores.reduce((s, v) => s + v, 0) / Math.max(1, scores.length)),
      ]);
  }, [forecasts, products]);

  const runAnalysis = async () => {
    setRunning(true);
    try {
      await refreshWorkspace();
      toast.success("AI demand & expiry intelligence updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div>
      <PageHead eyebrow="ML & AI intelligence" title="Insights that make the next move clearer.">
        <Button className="rounded-xl" disabled={running} onClick={() => void runAnalysis()}>
          <Sparkles size={16} /> {running ? "Analysing…" : "Refresh AI analysis"}
        </Button>
      </PageHead>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Demand signal</p>
          <h2 className="display-font mt-2 text-xl font-bold text-brand-ink">
            {insights[0]?.title ?? "Store demand signals are live."}
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            {insights[0]?.summary ??
              "Forecasts combine day-of-week patterns, exponential smoothing, and recent sales velocity across your catalog."}
          </p>
          <Button asChild variant="outline" className="mt-5 rounded-xl">
            <Link to="/workspace/forecast">
              See reorder plan <ArrowUpRight size={15} />
            </Link>
          </Button>
        </Card>

        <Card className="bg-brand-mint/60">
          <Leaf className="text-brand-green" />
          <p className="mt-4 text-sm font-bold text-brand-ink">Zero-waste rescue rule</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {expiryRisks.filter((e) => e.canSellOrPromote).length} in-date batch(es) can be saved
            with targeted discounts. Expired batches are strictly blocked from sale.
          </p>
          <Link
            to="/workspace/expiry"
            className="mt-4 inline-flex text-xs font-bold text-brand-green"
          >
            Open rescue engine <ChevronRight size={14} />
          </Link>
        </Card>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {[
          [
            "Reorder now",
            urgentReorder?.productName ?? "All stocked",
            urgentReorder
              ? `${urgentReorder.recommendedReorderQty} units (~${urgentReorder.daysUntilStockout ?? 0}d left)`
              : "No urgent stockouts",
          ],
          [
            "Promote this week",
            topRescue?.productName ?? "No urgent expiry",
            topRescue
              ? `${topRescue.recommendedDiscountPct}% rescue offer (${topRescue.daysRemaining}d left)`
              : "All batches healthy",
          ],
          [
            "Watch closely (Dead stock)",
            topDead?.productName ?? "Healthy turnover",
            topDead
              ? `${topDead.quantityRemaining} units · ${currency(topDead.capitalTiedUp, settings.currencyCode)} tied up`
              : "No slow movers flagged",
          ],
        ].map(([title, item, value]) => (
          <Card key={title}>
            <p className="text-xs font-semibold text-muted-foreground">{title}</p>
            <p className="mt-3 text-lg font-bold text-brand-ink">{item}</p>
            <p className="mt-1 text-sm text-primary">{value}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-5">
        <h2 className="font-bold text-brand-ink">Prediction confidence by category</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Calculated from historical holdout accuracy (MAE/MAPE) and active sales depth.
        </p>
        <div className="mt-4 grid gap-5 sm:grid-cols-3">
          {categoryConfidence.map(([label, value]) => (
            <div key={String(label)}>
              <div className="mb-2 flex justify-between text-xs">
                <span>{label}</span>
                <b>{value}%</b>
              </div>
              <Progress value={Number(value)} />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function ForecastPage() {
  const { products, suppliers, forecasts, horizonDays, setHorizonDays, createPurchaseOrder } =
    useWorkspace();
  const [selectedId, setSelectedId] = useState<string>("");
  const [orderingId, setOrderingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const sortedForecasts = useMemo(
    () =>
      [...forecasts].sort((a, b) => (a.daysUntilStockout ?? 999) - (b.daysUntilStockout ?? 999)),
    [forecasts],
  );

  const activeForecast = useMemo(
    () => sortedForecasts.find((f) => f.productId === selectedId) ?? sortedForecasts[0],
    [sortedForecasts, selectedId],
  );

  const chartSeries = useMemo(() => {
    if (!activeForecast) return [];
    return activeForecast.series.map((pt) => ({
      name: pt.label,
      actual: pt.actual,
      forecast: pt.forecast,
    }));
  }, [activeForecast]);

  const handleOrder = async (productId: string, qty: number) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const supplierId = product.supplierId || suppliers[0]?.id;
    if (!supplierId) {
      toast.error("Please add a supplier first.");
      return;
    }
    setOrderingId(productId);
    try {
      const po = await createPurchaseOrder({
        supplierId,
        status: "ordered",
        expectedDeliveryDate: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        notes: `AI forecast replenishment (${horizonDays}d horizon)`,
        items: [
          { productId: product.id, quantityOrdered: Math.max(1, qty), unitCost: product.cost },
        ],
      });
      toast.success(`Created ${po.poNumber} for ${qty} ${product.unit} of ${product.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create purchase order.");
    } finally {
      setOrderingId(null);
    }
  };

  return (
    <div>
      <PageHead title="Demand forecast">
        <div className="flex flex-wrap items-center gap-2">
          {([7, 14, 30] as const).map((h) => (
            <Button
              key={h}
              size="sm"
              variant={horizonDays === h ? "secondary" : "outline"}
              className="rounded-xl"
              onClick={() => setHorizonDays(h)}
            >
              {h} days
            </Button>
          ))}
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => void navigate({ to: "/workspace/suppliers" })}
          >
            <Truck size={16} /> Purchase orders
          </Button>
        </div>
      </PageHead>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-bold text-brand-ink">
              Actual sales vs. predicted demand{" "}
              {activeForecast ? `· ${activeForecast.productName}` : ""}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {activeForecast
                ? `Model: ${activeForecast.modelUsed.replaceAll("_", " ")}${activeForecast.isBaselineOnly ? " (statistical baseline — needs more history)" : ` · MAE ${activeForecast.mae ?? "n/a"}`}`
                : "Select a product below to inspect its forecast."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              id="forecast-product"
              name="forecastProduct"
              aria-label="Select product for forecast chart"
              value={activeForecast?.productId ?? ""}
              onChange={(e) => setSelectedId(e.target.value)}
              className="h-8 rounded-full border border-border bg-brand-soft px-3 text-xs font-bold text-brand-deep"
            >
              {sortedForecasts.map((f) => (
                <option key={f.productId} value={f.productId}>
                  {f.productName}
                </option>
              ))}
            </select>
            <span className="rounded-full bg-brand-mint px-3 py-1 text-xs font-bold text-brand-green">
              Next {horizonDays} days
            </span>
          </div>
        </div>
        <div className="mt-5 h-64">
          {chartSeries.length === 0 ? (
            <Empty text="No forecast data available yet." />
          ) : (
            <ResponsiveChart>
              <LineChart data={chartSeries}>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                <YAxis hide />
                <Tooltip {...chartTooltip} />
                <Line
                  type="monotone"
                  dataKey="actual"
                  name="Actual sales"
                  stroke="#8064d9"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Predicted demand"
                  stroke="#49b978"
                  strokeWidth={3}
                  strokeDasharray="6 5"
                  dot={false}
                  connectNulls
                />
              </LineChart>
            </ResponsiveChart>
          )}
        </div>
      </Card>

      <Card className="mt-5 overflow-hidden p-0">
        <div className="border-b border-border p-5">
          <h2 className="font-bold text-brand-ink">
            Recommended reorders ({horizonDays}-day horizon)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-sm">
            <thead className="bg-muted/45 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="p-4 text-left">
                  Product
                </th>
                <th scope="col">Current qty.</th>
                <th scope="col">Predicted demand</th>
                <th scope="col">Stockout</th>
                <th scope="col">Priority</th>
                <th scope="col">Reorder qty</th>
                <th scope="col">Confidence</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedForecasts.map((item) => (
                <tr key={item.productId} className="border-t border-border/60">
                  <td className="p-4 font-bold text-brand-ink">
                    {item.icon} {item.productName}
                  </td>
                  <td className="text-center">{item.currentStock}</td>
                  <td className="text-center">{item.predictedDemand} units</td>
                  <td className="text-center">
                    {item.daysUntilStockout !== null ? `${item.daysUntilStockout} days` : "—"}
                  </td>
                  <td className="text-center">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ${
                        item.reorderPriority === "critical"
                          ? "bg-red-50 text-red-600"
                          : item.reorderPriority === "high"
                            ? "bg-brand-soft text-brand-deep"
                            : "bg-brand-mint text-brand-green"
                      }`}
                    >
                      {item.reorderPriority}
                    </span>
                  </td>
                  <td className="text-center font-semibold text-brand-ink">
                    {item.recommendedReorderQty}
                  </td>
                  <td className="text-center">
                    <span className="rounded-full bg-brand-mint px-2 py-1 text-xs font-bold text-brand-green">
                      {item.confidenceScore}%
                    </span>
                  </td>
                  <td className="text-center">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={item.recommendedReorderQty === 0 || orderingId === item.productId}
                      onClick={() => void handleOrder(item.productId, item.recommendedReorderQty)}
                    >
                      {orderingId === item.productId
                        ? "Creating…"
                        : item.recommendedReorderQty > 0
                          ? "Create PO"
                          : "Stocked"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export function ExpiryPage() {
  const { products, expiryRisks, settings, adjustStock } = useWorkspace();
  const [selected, setSelected] = useState<ExpiryRiskItem | null>(null);
  const navigate = useNavigate();

  const expired = expiryRisks.filter((r) => r.severity === "expired");
  const within3 = expiryRisks.filter((r) => r.daysRemaining >= 0 && r.daysRemaining <= 3);
  const within7 = expiryRisks.filter((r) => r.daysRemaining >= 0 && r.daysRemaining <= 7);
  const atRiskValue = expiryRisks.reduce((s, r) => s + r.purchaseValueAtRisk, 0);
  const potentialSavings = expiryRisks
    .filter((r) => r.canSellOrPromote)
    .reduce((s, r) => s + r.purchaseValueAtRisk * 0.75, 0);

  return (
    <div>
      <PageHead title="Expiry rescue">
        <span className="rounded-xl bg-brand-mint px-3 py-2 text-xs font-bold text-brand-green">
          Estimated rescue value: {currency(potentialSavings, settings.currencyCode)}
        </span>
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-4">
        {[
          ["Expired batches", expired.length, "red"],
          ["Within 3 days", within3.length, "purple"],
          ["Within 7 days", within7.length, "purple"],
          ["At-risk cost value", currency(atRiskValue, settings.currencyCode), "green"],
        ].map(([label, value, tone]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p
              className={`mt-2 text-2xl font-extrabold ${
                tone === "red"
                  ? "text-red-600"
                  : tone === "green"
                    ? "text-brand-green"
                    : "text-primary"
              }`}
            >
              {value}
            </p>
          </Card>
        ))}
      </div>

      {expiryRisks.length === 0 ? (
        <div className="mt-5">
          <Empty text="No batches expiring within the next 15 days." />
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          {expiryRisks.map((risk) => {
            const expiredItem = !risk.canSellOrPromote;
            return (
              <Card key={risk.batchId} className={expiredItem ? "border-red-200 bg-red-50/40" : ""}>
                <div className="flex gap-4">
                  <span className="grid size-12 place-items-center rounded-xl bg-brand-soft text-2xl">
                    {risk.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2">
                      <div>
                        <h2 className="font-bold text-brand-ink">
                          {risk.productName}{" "}
                          <span className="text-xs font-normal text-muted-foreground">
                            ({risk.batchNumber})
                          </span>
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          {risk.quantityAtRisk} {risk.unit} · expires{" "}
                          {readableDate(risk.expiryDate)}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-bold ${expiredItem ? "text-red-600" : "text-primary"}`}
                      >
                        {expiredItem ? "Expired" : `${risk.daysRemaining} days left`}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Cost at risk:{" "}
                      <b className="text-brand-ink">
                        {currency(risk.purchaseValueAtRisk, settings.currencyCode)}
                      </b>{" "}
                      · {risk.recommendedAction}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={expiredItem}
                        onClick={() => setSelected(risk)}
                        className="rounded-lg"
                      >
                        {expiredItem
                          ? "Do not sell"
                          : `Simulate ${risk.recommendedDiscountPct}% rescue`}
                      </Button>
                      {expiredItem && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="rounded-lg border-red-200 text-red-700"
                          onClick={() =>
                            void adjustStock(
                              risk.productId,
                              -risk.quantityAtRisk,
                              `Expired batch write-off (${risk.batchNumber})`,
                              risk.batchId.startsWith("prod-") ? undefined : risk.batchId,
                            )
                              .then(() => toast.success(`Logged write-off for ${risk.productName}`))
                              .catch((err) =>
                                toast.error(
                                  err instanceof Error ? err.message : "Write-off failed",
                                ),
                              )
                          }
                        >
                          Write off expired stock
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <DiscountDialog
        risk={selected}
        product={products.find((p) => p.id === selected?.productId) ?? null}
        currencyCode={settings.currencyCode}
        targetMarginPct={settings.targetMarginPct}
        onClose={() => setSelected(null)}
        onLaunchPromo={(productId, discount) => {
          setSelected(null);
          void navigate({ to: "/workspace/promotions", search: { productId, discount } as never });
        }}
      />
    </div>
  );
}

function DiscountDialog({
  risk,
  product,
  currencyCode,
  targetMarginPct,
  onClose,
  onLaunchPromo,
}: {
  risk: ExpiryRiskItem | null;
  product: {
    id: string;
    name: string;
    icon: string;
    price: number;
    cost: number;
    stock: number;
    minStock: number;
    unit: string;
    sku: string;
    category: string;
    supplierId: string;
    sold7: number;
    expiryDate?: string | undefined;
  } | null;
  currencyCode: string;
  targetMarginPct: number;
  onClose: () => void;
  onLaunchPromo: (productId: string, discount: number) => void;
}) {
  const [discount, setDiscount] = useState(15);

  useEffect(() => {
    if (risk) setDiscount(Math.max(5, risk.recommendedDiscountPct));
  }, [risk]);

  const sim =
    product && risk
      ? simulateDiscountScenario(
          { ...product, expiryDate: risk.expiryDate, stock: risk.quantityAtRisk },
          discount,
          targetMarginPct,
        )
      : null;

  return (
    <Dialog open={!!risk} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rescue discount what-if simulator</DialogTitle>
        </DialogHeader>
        {product && risk && sim && (
          <div>
            <div className="rounded-xl bg-brand-soft/60 p-4">
              <p className="font-bold text-brand-ink">
                {product.icon} {product.name} · {risk.batchNumber}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{sim.reason}</p>
            </div>
            <div className="mt-5">
              <div className="mb-3 flex justify-between text-sm">
                <span>
                  Discount{" "}
                  <span className="text-xs text-muted-foreground">
                    (AI optimal: {sim.recommendedDiscountPct}%)
                  </span>
                </span>
                <b className="text-primary">{discount}%</b>
              </div>
              <Slider
                value={[discount]}
                onValueChange={([value]) => setDiscount(value ?? 15)}
                min={5}
                max={50}
                step={5}
              />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-[10px] text-muted-foreground">Promo price</p>
                <b>{currency(sim.discountedPrice, currencyCode)}</b>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-[10px] text-muted-foreground">Est. revenue</p>
                <b>{currency(sim.expectedRevenue, currencyCode)}</b>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-[10px] text-muted-foreground">Est. profit</p>
                <b>{currency(sim.estimatedGrossProfit, currencyCode)}</b>
              </div>
              <div className="rounded-lg bg-muted/60 p-3">
                <p className="text-[10px] text-muted-foreground">Margin impact</p>
                <b>{sim.marginImpactPct}%</b>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-muted-foreground">{sim.disclaimer}</p>
            <Button
              className="mt-4 w-full"
              onClick={() => {
                toast.success("Opening Promotion Studio with WhatsApp & QR rescue pricing");
                onLaunchPromo(product.id, discount);
              }}
            >
              Create WhatsApp &amp; in-store offer
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
