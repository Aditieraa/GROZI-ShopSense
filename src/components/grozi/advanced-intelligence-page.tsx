import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CloudSun,
  Copy,
  FileSpreadsheet,
  Leaf,
  Mic,
  PackageSearch,
  ScanLine,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Card, Empty, PageHead } from "@/components/grozi/shared-ui";
import { groziApi } from "@/lib/grozi-api";
import {
  calculateGreenImpact,
  detectDemandAnomalies,
  mineProductAffinities,
  simulateDigitalTwin,
} from "@/lib/ml-engine";
import { currency, validateProductDraft, type ProductDraft } from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";

type ParsedInvoiceItem = {
  name: string;
  sku: string;
  category: string;
  unit: string;
  stock: number;
  cost: number;
  price: number;
  expiryDate?: string;
};

export function ActionCentrePage() {
  const {
    activeBusiness,
    products,
    suppliers,
    sales,
    forecasts,
    expiryRisks,
    deadStock,
    campaigns,
    settings,
    bulkImportProducts,
  } = useWorkspace();

  const [productId, setProductId] = useState(products[0]?.id ?? "");
  const [discount, setDiscount] = useState(15);
  const [reorder, setReorder] = useState(0);
  const [demand, setDemand] = useState(1);
  const [days, setDays] = useState(7);

  const [weather, setWeather] = useState<{
    city: string;
    avgMaxTemp: number | null;
    totalRainMm: number | null;
    source: string;
    seasonLabel: string;
    seasonTip: string;
    weatherSignal: string;
  } | null>(null);

  const [invoiceText, setInvoiceText] = useState(
    "Sahyadri Agri & Fresh Farms | Invoice #SI-409\n1. Fresho Sapota Organic | SKU: BB-116 | Qty: 20 | Cost: ₹26 | MRP: ₹35 | Exp: 2026-12-06\n2. Mother Dairy Paneer 200g | SKU: MD-204 | Qty: 15 | Cost: ₹68 | Price: ₹88 | Exp: 2026-12-04",
  );
  const [parsingInvoice, setParsingInvoice] = useState(false);
  const [parsedInvoice, setParsedInvoice] = useState<{
    supplierName: string;
    model: string;
    items: ParsedInvoiceItem[];
  } | null>(null);
  const [importingInvoice, setImportingInvoice] = useState(false);

  useEffect(() => {
    void groziApi
      .fetchStoreWeather(activeBusiness.city || "Bengaluru")
      .then(setWeather)
      .catch(() => {
        // Non-blocking weather fetch
      });
  }, [activeBusiness.city]);

  const product = products.find((item) => item.id === productId) ?? products[0];
  const scenario = product
    ? simulateDigitalTwin({
        product,
        discountPercent: discount,
        reorderQuantity: reorder,
        demandMultiplier: demand,
        promotionDays: days,
      })
    : null;
  const anomalies = useMemo(() => detectDemandAnomalies(products, sales), [products, sales]);
  const affinities = useMemo(() => mineProductAffinities(sales), [sales]);
  const green = useMemo(
    () =>
      calculateGreenImpact(
        expiryRisks,
        campaigns.reduce((sum, campaign) => sum + campaign.estimatedRescueValue, 0),
      ),
    [expiryRisks, campaigns],
  );
  const buyList = forecasts
    .filter((forecast) => forecast.recommendedReorderQty > 0)
    .sort((a, b) => (a.daysUntilStockout ?? 99) - (b.daysUntilStockout ?? 99))
    .slice(0, 5);

  const copyQrUrl = async () => {
    if (!product) return;
    await navigator.clipboard?.writeText(
      `${window.location.origin}/workspace/inventory?sku=${encodeURIComponent(product.sku)}`,
    );
    toast.success(`Authorised inventory link copied for ${product.name}`);
  };

  const handleExtractInvoice = async () => {
    if (!invoiceText.trim()) return;
    setParsingInvoice(true);
    try {
      const res = await groziApi.parseInvoiceServer(invoiceText);
      setParsedInvoice(res);
      toast.success(`Extracted ${res.items.length} item(s) using ${res.model}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not extract invoice.");
    } finally {
      setParsingInvoice(false);
    }
  };

  const handleImportParsed = async () => {
    if (!parsedInvoice || parsedInvoice.items.length === 0) return;
    setImportingInvoice(true);
    try {
      const validDrafts: ProductDraft[] = [];
      for (const item of parsedInvoice.items) {
        const draft: ProductDraft = {
          name: item.name,
          sku: item.sku || `INV-${Math.floor(100 + Math.random() * 899)}`,
          category: item.category || "Grocery",
          unit: item.unit || "pack",
          cost: Math.max(0, Number(item.cost) || 0),
          price: Math.max(0, Number(item.price) || Number(item.cost) * 1.25),
          stock: Math.max(0, Math.round(Number(item.stock) || 1)),
          minStock: 8,
          supplierId: suppliers[0]?.id ?? "",
          expiryDate: item.expiryDate || undefined,
          icon: "📦",
          sold7: 0,
        };
        if (!validateProductDraft(draft)) validDrafts.push(draft);
      }
      const added = await bulkImportProducts(validDrafts);
      toast.success(`Imported ${added} item(s) from ${parsedInvoice.supplierName} into Inventory`);
      setParsedInvoice(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImportingInvoice(false);
    }
  };

  return (
    <div>
      <PageHead eyebrow="Decision workspace" title="AI Action Centre">
        <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-deep">
          Live ML + Groq LLM + Open-Meteo
        </span>
      </PageHead>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Store digital twin
              </p>
              <h2 className="mt-1 font-bold text-brand-ink">Test a decision before you make it.</h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Simulated outcomes are never written to live inventory.
              </p>
            </div>
            <Sparkles className="text-primary" />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="twin-product">Product</Label>
              <select
                id="twin-product"
                name="twinProduct"
                value={product?.id ?? ""}
                onChange={(event) => setProductId(event.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {products.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.icon} {item.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="twin-days">Promotion window (days)</Label>
              <Input
                id="twin-days"
                type="number"
                min={1}
                max={30}
                value={days}
                onChange={(event) =>
                  setDays(Math.max(1, Math.min(30, Number(event.target.value) || 1)))
                }
                className="mt-1"
              />
            </div>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["Discount", discount, setDiscount, 0, 60, "%"],
              ["Reorder qty.", reorder, setReorder, 0, 200, " units"],
              ["Demand factor", demand, setDemand, 0.5, 2.5, "×"],
            ].map(([label, value, update, min, max, suffix]) => (
              <div key={String(label)}>
                <div className="flex justify-between text-xs">
                  <Label>{String(label)}</Label>
                  <b className="text-primary">
                    {Number(value).toFixed(label === "Demand factor" ? 1 : 0)}
                    {String(suffix)}
                  </b>
                </div>
                <Slider
                  className="mt-3"
                  value={[Number(value)]}
                  min={Number(min)}
                  max={Number(max)}
                  step={label === "Demand factor" ? 0.1 : 5}
                  onValueChange={([next]) =>
                    (update as (value: number) => void)(next ?? Number(value))
                  }
                />
              </div>
            ))}
          </div>
          {scenario && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ["Projected revenue", currency(scenario.projectedRevenue, settings.currencyCode)],
                ["Gross profit", currency(scenario.projectedGrossProfit, settings.currencyCode)],
                ["End stock", scenario.projectedEndStock],
                ["Stock health", scenario.stockHealth],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-xl bg-muted/60 p-3">
                  <p className="text-[10px] text-muted-foreground">{label}</p>
                  <b className="mt-1 block text-sm capitalize text-brand-ink">{value}</b>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">{scenario?.disclaimer}</p>
        </Card>

        <Card className="bg-brand-mint/50">
          <TrendingUp className="text-brand-green" />
          <h2 className="mt-4 font-bold text-brand-ink">Smart Buy Predictor</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Tomorrow’s buying list considers sales history, current stock, supplier lead time, and
            safety cover.
          </p>
          <div className="mt-4 space-y-3">
            {buyList.length ? (
              buyList.slice(0, 3).map((item) => (
                <div key={item.productId} className="rounded-lg bg-card p-3">
                  <b className="text-sm text-brand-ink">
                    {item.icon} {item.productName}
                  </b>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Buy {item.recommendedReorderQty} · {item.daysUntilStockout ?? "—"}d cover ·{" "}
                    {item.confidenceScore}% confidence
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-brand-green">No replenishment needed.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-brand-ink">Weekly shop coach</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Plain-language priorities calculated from stock, expiry, forecasts and sales
              </p>
            </div>
            <span className="rounded-full bg-brand-mint px-3 py-1.5 text-xs font-bold text-brand-green">
              Rescue impact: {currency(green.estimatedValueSaved, settings.currencyCode)}
            </span>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-red-50 p-3">
              <p className="text-xs text-red-700">Push today</p>
              <b className="mt-1 block text-sm text-brand-ink">
                {expiryRisks
                  .filter((item) => item.canSellOrPromote)
                  .slice(0, 3)
                  .map((item) => item.productName)
                  .join(", ") || "No rescue items"}
              </b>
            </div>
            <div className="rounded-xl bg-brand-soft p-3">
              <p className="text-xs text-primary">Reorder next</p>
              <b className="mt-1 block text-sm text-brand-ink">
                {buyList
                  .slice(0, 3)
                  .map((item) => item.productName)
                  .join(", ") || "No urgent reorder"}
              </b>
            </div>
            <div className="rounded-xl bg-brand-mint/70 p-3">
              <p className="text-xs text-brand-green">Stop buying</p>
              <b className="mt-1 block text-sm text-brand-ink">
                {deadStock
                  .slice(0, 3)
                  .map((item) => item.productName)
                  .join(", ") || "No dead stock"}
              </b>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-center gap-2">
            <AlertTriangle className="text-primary" size={19} />
            <div>
              <h2 className="font-bold text-brand-ink">Demand Anomaly Radar</h2>
              <p className="text-xs text-muted-foreground">
                Latest 7 days vs. preceding 21-day sales baseline.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {anomalies.length ? (
              anomalies.map((item) => (
                <div key={item.productId} className="rounded-xl bg-muted/50 p-3">
                  <div className="flex justify-between">
                    <b className="text-sm text-brand-ink">
                      {item.icon} {item.productName}
                    </b>
                    <span
                      className={
                        item.risk === "high"
                          ? "text-xs font-bold text-red-600"
                          : "text-xs font-bold text-primary"
                      }
                    >
                      {item.deviationPercent > 0 ? "+" : ""}
                      {item.deviationPercent}%
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Baseline {item.baseline}/day → actual {item.actual}/day. {item.suggestedAction}
                  </p>
                </div>
              ))
            ) : (
              <Empty text="No anomalies >= 25% detected across current sales history." />
            )}
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <PackageSearch className="text-primary" size={19} />
            <div>
              <h2 className="font-bold text-brand-ink">Product Affinity Intelligence</h2>
              <p className="text-xs text-muted-foreground">
                Market-basket analysis from recorded transactions.
              </p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {affinities.length ? (
              affinities.map((item) => (
                <div
                  key={`${item.productA}-${item.productB}`}
                  className="rounded-xl bg-muted/50 p-3"
                >
                  <b className="text-sm text-brand-ink">
                    {item.productA} + {item.productB}
                  </b>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Support {item.support}% · confidence {item.confidence}% · lift {item.lift}×
                  </p>
                  <p className="mt-1 text-xs font-medium text-primary">{item.suggestedBundle}</p>
                </div>
              ))
            ) : (
              <Empty text="Need at least three multi-product transactions to calculate affinity." />
            )}
          </div>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Card>
          <Leaf className="text-brand-green" />
          <h2 className="mt-3 font-bold text-brand-ink">Green Impact Tracker</h2>
          <p className="mt-2 text-sm text-brand-ink">
            {green.estimatedRescuedUnits} in-date units at rescue risk
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Estimated value saved: {currency(green.estimatedValueSaved, settings.currencyCode)}
          </p>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">{green.basis}</p>
        </Card>

        <Card>
          <Mic className="text-primary" />
          <h2 className="mt-3 font-bold text-brand-ink">Voice AI Copilot</h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Speak directly to Grozi AI using browser speech recognition to ask about reorders,
            expiry rescue, or daily sales.
          </p>
          <Button asChild size="sm" variant="outline" className="mt-4">
            <Link to="/workspace/assistant">Open Grozi Voice Copilot</Link>
          </Button>
        </Card>

        <Card>
          <ScanLine className="text-primary" />
          <h2 className="mt-3 font-bold text-brand-ink">Smart shelf link</h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Copy an authorised inventory link for {product?.name ?? "your selected product"}, or
            generate scannable WhatsApp QR shelf displays in Promotion Studio.
          </p>
          <Button size="sm" variant="outline" className="mt-4" onClick={() => void copyQrUrl()}>
            <Copy size={14} /> Copy product link
          </Button>
        </Card>
      </div>

      {/* Live Weather & Seasonal Demand + Groq AI Invoice Parser */}
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CloudSun className="text-primary" size={20} />
              <h2 className="font-bold text-brand-ink">
                Live Weather &amp; Seasonal Signal · {weather?.city ?? activeBusiness.city}
              </h2>
            </div>
            {weather?.avgMaxTemp !== null && weather?.avgMaxTemp !== undefined && (
              <span className="rounded-full bg-brand-mint px-2.5 py-1 text-xs font-bold text-brand-green">
                {weather.avgMaxTemp}°C avg · {weather.totalRainMm ?? 0}mm rain
              </span>
            )}
          </div>
          <p className="mt-3 text-sm leading-6 text-brand-ink">
            {weather?.weatherSignal ?? "Loading 7-day meteorological forecast…"}
          </p>
          <div className="mt-3 rounded-xl bg-brand-soft/60 p-3 text-xs">
            <b className="text-brand-deep">{weather?.seasonLabel ?? "Indian retail cycle"}:</b>{" "}
            <span className="text-muted-foreground">
              {weather?.seasonTip ?? "Preparing weekend fresh produce and dairy replenishment."}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Source: {weather?.source ?? "Open-Meteo"}
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="text-primary" size={20} />
            <div>
              <h2 className="font-bold text-brand-ink">AI Supplier Bill / Invoice Extractor</h2>
              <p className="text-xs text-muted-foreground">
                Paste supplier bill text to extract SKUs with Groq AI and import directly into
                Inventory.
              </p>
            </div>
          </div>
          <Textarea
            rows={3}
            value={invoiceText}
            onChange={(e) => setInvoiceText(e.target.value)}
            aria-label="Supplier invoice text"
            className="mt-3 text-xs"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" disabled={parsingInvoice} onClick={() => void handleExtractInvoice()}>
              <Sparkles size={14} /> {parsingInvoice ? "Extracting…" : "Extract with Groq AI"}
            </Button>
            {parsedInvoice && parsedInvoice.items.length > 0 && (
              <Button
                size="sm"
                variant="secondary"
                disabled={importingInvoice}
                onClick={() => void handleImportParsed()}
              >
                {importingInvoice
                  ? "Importing…"
                  : `Import ${parsedInvoice.items.length} item(s) to Inventory`}
              </Button>
            )}
          </div>
          {parsedInvoice && parsedInvoice.items.length > 0 && (
            <div className="mt-3 space-y-1.5 rounded-xl border border-border/70 p-2.5 text-xs">
              <p className="font-semibold text-brand-ink">
                Parsed from {parsedInvoice.supplierName} ({parsedInvoice.model}):
              </p>
              {parsedInvoice.items.map((item, i) => (
                <div key={i} className="flex justify-between text-muted-foreground">
                  <span>
                    {item.name} ({item.sku}) × {item.stock}
                  </span>
                  <span>
                    Cost ₹{item.cost} · Sell ₹{item.price}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
