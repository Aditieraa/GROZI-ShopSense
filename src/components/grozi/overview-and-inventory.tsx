import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Area, AreaChart, Cell, Line, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import {
  Download,
  ImagePlus,
  Layers,
  PackagePlus,
  Plus,
  ReceiptText,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { ResponsiveChart } from "@/components/ui/responsive-chart";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  buildUpiIntent,
  generateUpiQrDataUrl,
  getSavedMerchantUpiId,
  getUpiStorageKey,
  isValidUpiId,
  normalizeUpiId,
  saveMerchantUpiId,
} from "@/lib/upi";
import {
  buildCsvString,
  currency,
  getExpiryDays,
  getStockStatus,
  parseProductCsv,
  readableDate,
  shortCurrency,
  validateProductDraft,
  type Product,
  type ProductDraft,
} from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";
import {
  Card,
  Empty,
  Field,
  PageHead,
  Status,
  chartTooltip,
  downloadTextFile,
} from "@/components/grozi/shared-ui";

const CATEGORY_COLORS = [
  "var(--chart-violet)",
  "var(--chart-mint)",
  "var(--chart-coral)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function OverviewPage() {
  const {
    user,
    activeBusiness,
    products,
    sales,
    deadStock,
    forecasts,
    expiryRisks,
    insights,
    activities,
    settings,
    ready,
  } = useWorkspace();
  const [saleOpen, setSaleOpen] = useState(false);
  const [quickListOpen, setQuickListOpen] = useState(false);
  const [quickSelections, setQuickSelections] = useState<Record<string, number>>({});

  const inventoryValue = products.reduce((sum, item) => sum + item.cost * item.stock, 0);
  const nearExpiry = expiryRisks.filter((item) => item.canSellOrPromote && item.daysRemaining <= 7);
  const low = products.filter((item) => item.stock <= item.minStock).length;
  const expiredCount = expiryRisks.filter((item) => item.severity === "expired").length;
  const expiringSoonCount = nearExpiry.length;
  const stockoutRiskCount = products.filter(
    (item) => item.stock === 0 || item.stock <= item.minStock,
  ).length;
  const deadStockCount = deadStock.length;
  const healthyCount = Math.max(
    0,
    products.length - expiredCount - expiringSoonCount - stockoutRiskCount - deadStockCount,
  );
  const expiryMoneyAtRisk = expiryRisks.reduce((sum, item) => sum + item.purchaseValueAtRisk, 0);
  const deadMoneyAtRisk = deadStock.reduce((sum, item) => sum + item.capitalTiedUp, 0);
  const totalMoneyAtRisk = +(expiryMoneyAtRisk + deadMoneyAtRisk).toFixed(2);

  const salesChartData = useMemo(() => {
    const byDay = new Map<string, { day: string; actual: number; forecast: number }>();
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", { weekday: "short" });
      byDay.set(key, { day: label, actual: 0, forecast: 0 });
    }
    for (const s of sales) {
      const key = s.soldAt.slice(0, 10);
      const bucket = byDay.get(key);
      if (bucket) bucket.actual = +(bucket.actual + s.totalAmount).toFixed(2);
    }
    const forecastDailyRev = forecasts.reduce(
      (sum, f) => sum + f.dailyRate * (products.find((p) => p.id === f.productId)?.price ?? 0),
      0,
    );
    const list = [...byDay.values()];
    return list.map((item, idx) => ({
      ...item,
      forecast: +(forecastDailyRev * (idx >= 4 ? 1.15 : 0.95) || item.actual * 1.05).toFixed(0),
    }));
  }, [sales, forecasts, products]);

  const categoryMix = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + Math.max(1, p.stock));
    }
    const total = Math.max(
      1,
      [...counts.values()].reduce((s, v) => s + v, 0),
    );
    return [...counts.entries()].map(([name, val], idx) => ({
      name,
      value: Math.round((val / total) * 100),
      fill: CATEGORY_COLORS[idx % CATEGORY_COLORS.length]!,
    }));
  }, [products]);

  const firstName = (user?.fullName || activeBusiness.ownerName || "Maya").split(" ")[0];
  const topInsight = insights[0];
  const kpis = [
    ["Total products", String(products.length), `${categoryMix.length} active categories`, "✦"],
    [
      "Inventory value",
      shortCurrency(inventoryValue, settings.currencyCode),
      "At current purchase cost",
      "◈",
    ],
    ["Low stock", String(low), `${low} below min threshold`, "↓"],
    ["Near expiry", String(nearExpiry.length), "In-date rescue opportunities", "◷"],
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <PageHead eyebrow={`${activeBusiness.name} · store pulse`} title={`Good day, ${firstName}.`}>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-xl" onClick={() => setSaleOpen(true)}>
            <ReceiptText size={16} /> Record sale
          </Button>
          <Button asChild className="rounded-xl">
            <Link to="/workspace/inventory">
              <PackagePlus size={16} /> Add product
            </Link>
          </Button>
        </div>
      </PageHead>
      {!ready ? (
        <Empty text="Loading your store pulse…" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map(([label, value, detail, icon]) => (
              <Card key={label} className="lift-on-hover p-4">
                <div className="flex items-start justify-between">
                  <span className="text-sm font-medium text-muted-foreground">{label}</span>
                  <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-primary">
                    {icon}
                  </span>
                </div>
                <p className="display-font mt-4 text-2xl font-extrabold text-brand-ink">{value}</p>
                <p className="mt-1 text-xs text-brand-green">↗ {detail}</p>
              </Card>
            ))}
          </div>

          <section aria-labelledby="stock-triage-heading" className="mt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h2 id="stock-triage-heading" className="font-bold text-brand-ink">
                  Instant stock triage
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Plain-status priority for every shelf item
                </p>
              </div>
              <p className="text-right text-xs text-muted-foreground">
                Money at risk
                <b className="block text-lg text-destructive">
                  {currency(totalMoneyAtRisk, settings.currencyCode)}
                </b>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {[
                ["Expired", expiredCount, "Remove & write off", "bg-red-50 text-red-700"],
                [
                  "Expiring soon",
                  expiringSoonCount,
                  "Launch rescue offer",
                  "bg-orange-50 text-orange-700",
                ],
                ["Stockout risk", stockoutRiskCount, "Reorder now", "bg-amber-50 text-amber-800"],
                ["Dead stock", deadStockCount, "Clear slow movers", "bg-violet-50 text-violet-700"],
                ["Healthy", healthyCount, "No urgent action", "bg-emerald-50 text-emerald-700"],
              ].map(([label, count, detail, tone]) => (
                <Card key={String(label)} className="p-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${tone}`}
                  >
                    {label}
                  </span>
                  <p className="mt-3 text-2xl font-extrabold text-brand-ink">{count}</p>
                  <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{detail}</p>
                </Card>
              ))}
            </div>
          </section>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.65fr_.9fr]">
            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-brand-ink">Sales performance</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Actual recorded sales vs. ML daily revenue baseline · Last 7 days
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/workspace/analytics">Full analytics</Link>
                </Button>
              </div>
              <div className="mt-5 h-64 w-full min-w-0">
                <ResponsiveChart>
                  <AreaChart data={salesChartData}>
                    <defs>
                      <linearGradient id="sales" x1="0" x2="0" y1="0" y2="1">
                        <stop stopColor="#8064d9" stopOpacity=".25" />
                        <stop offset="1" stopColor="#8064d9" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: "#88869a" }}
                    />
                    <YAxis hide />
                    <Tooltip {...chartTooltip} />
                    <Area
                      type="monotone"
                      dataKey="actual"
                      stroke="#8064d9"
                      strokeWidth={3}
                      fill="url(#sales)"
                    />
                    <Line
                      type="monotone"
                      dataKey="forecast"
                      stroke="#49b978"
                      strokeDasharray="5 5"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveChart>
              </div>
            </Card>

            <Card>
              <h2 className="font-bold text-brand-ink">Stock mix</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Share of active stock units across categories.
              </p>
              <div className="mt-5 flex h-44 w-full min-w-0 items-center">
                <ResponsiveChart>
                  <PieChart>
                    <Pie
                      data={categoryMix}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={69}
                      paddingAngle={4}
                    >
                      {categoryMix.map((item) => (
                        <Cell key={item.name} fill={item.fill} />
                      ))}
                    </Pie>
                    <Tooltip {...chartTooltip} />
                  </PieChart>
                </ResponsiveChart>
                <div className="space-y-2">
                  {categoryMix.slice(0, 4).map((item) => (
                    <p key={item.name} className="text-xs text-muted-foreground">
                      <span
                        className="mr-2 inline-block size-2 rounded-full"
                        style={{ background: item.fill }}
                      />
                      {item.name} <b className="text-brand-ink">{item.value}%</b>
                    </p>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="mt-5 grid gap-5 xl:grid-cols-[1.25fr_.75fr]">
            <Card>
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-brand-ink">GROZI AI recommends</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Live store intelligence ({products.length} SKUs analysed)
                  </p>
                </div>
                <Sparkles className="text-primary" size={20} />
              </div>
              <div className="mt-4 rounded-xl bg-brand-soft/65 p-4">
                <p className="text-sm font-semibold leading-6 text-brand-ink">
                  {topInsight
                    ? `${topInsight.title}. ${topInsight.summary}`
                    : "Your inventory looks balanced. Add sales or batches to surface live demand & expiry insights."}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" className="rounded-lg">
                    <Link to="/workspace/expiry">Review expiry items</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="rounded-lg">
                    <Link to="/workspace/forecast">See forecast</Link>
                  </Button>
                </div>
              </div>
            </Card>

            <Card>
              <h2 className="font-bold text-brand-ink">Recent activity</h2>
              <div className="mt-3 space-y-3">
                {activities.slice(0, 4).map((activity) => (
                  <div className="flex gap-3" key={activity.id}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-mint text-xs text-brand-green">
                      {activity.icon}
                    </span>
                    <p className="min-w-0 text-xs">
                      <b className="block text-brand-ink">{activity.title}</b>
                      <span className="block truncate text-muted-foreground">
                        {activity.detail} · {activity.time}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}
      <RecordSaleDialog open={saleOpen} onOpenChange={setSaleOpen} />
    </motion.div>
  );
}

const emptyDraft: ProductDraft = {
  name: "",
  sku: "",
  category: "Produce",
  unit: "each",
  cost: 0,
  price: 0,
  stock: 0,
  minStock: 5,
  supplierId: "",
  description: "",
  icon: "📦",
  sold7: 0,
};

export function InventoryPage() {
  const {
    activeBusiness,
    products,
    batches,
    suppliers,
    settings,
    saveProduct,
    bulkImportProducts,
    deleteProduct,
    adjustStock,
    addBatch,
    uploadProductImage,
  } = useWorkspace();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [statusFilter, setStatusFilter] = useState("All");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [showAllRows, setShowAllRows] = useState(false);
  const pageSize = 12;
  const [editing, setEditing] = useState<Product | null>(null);
  const [open, setOpen] = useState(false);
  const [batchProduct, setBatchProduct] = useState<Product | null>(null);
  const [saleOpen, setSaleOpen] = useState(false);
  const [quickListOpen, setQuickListOpen] = useState(false);
  const [quickSelections, setQuickSelections] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === "string") setQuery(detail);
    };
    document.addEventListener("grozi-search", handler);
    return () => document.removeEventListener("grozi-search", handler);
  }, []);

  const categories = useMemo(
    () => ["All", ...new Set(products.map((p) => p.category))],
    [products],
  );

  const shown = useMemo(
    () =>
      products.filter((p) => {
        const matchesStatus = statusFilter === "All" || getStockStatus(p) === statusFilter;
        const matchesCat = categoryFilter === "All" || p.category === categoryFilter;
        const q = deferredQuery.trim().toLowerCase();
        const matchesQ =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.barcode ?? "").toLowerCase().includes(q);
        return matchesStatus && matchesCat && matchesQ;
      }),
    [products, deferredQuery, statusFilter, categoryFilter],
  );

  useEffect(() => {
    setPage(1);
  }, [deferredQuery, statusFilter, categoryFilter]);

  const totalPages = Math.max(1, Math.ceil(shown.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(
    () => (showAllRows ? shown : shown.slice((safePage - 1) * pageSize, safePage * pageSize)),
    [shown, showAllRows, safePage],
  );

  const exportCsv = () => {
    const csv = buildCsvString(
      [
        "name",
        "sku",
        "barcode",
        "category",
        "unit",
        "cost",
        "price",
        "stock",
        "minStock",
        "status",
        "expiryDate",
      ],
      shown.map((p) => [
        p.name,
        p.sku,
        p.barcode ?? "",
        p.category,
        p.unit,
        p.cost,
        p.price,
        p.stock,
        p.minStock,
        getStockStatus(p),
        p.expiryDate ?? "",
      ]),
    );
    downloadTextFile(csv, "grozi-inventory.csv");
    toast.success("Inventory exported to CSV");
  };

  const importCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 1_000_000) {
      toast.error("CSV files must be 1 MB or smaller.");
      return;
    }
    const { products: imported, errors } = parseProductCsv(
      await file.text(),
      suppliers[0]?.id ?? "",
    );
    if (imported.length) {
      try {
        const count = await bulkImportProducts(imported);
        toast.success(`${count} product(s) imported from CSV.`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "CSV import failed.");
      }
    }
    if (errors.length) {
      toast.error(`${errors.length} CSV row(s) skipped: ${errors[0]}`);
    }
  };

  return (
    <div>
      <PageHead title="Inventory">
        <div className="flex flex-wrap gap-2">
          <input
            ref={importRef}
            id="inventory-csv-upload"
            name="inventoryCsvUpload"
            aria-label="Import inventory CSV"
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={importCsv}
          />
          <Button variant="outline" className="rounded-xl" onClick={() => setSaleOpen(true)}>
            <ReceiptText size={16} /> Record sale
          </Button>
          <Button variant="outline" className="rounded-xl" onClick={exportCsv}>
            <Download size={16} /> Export CSV
          </Button>
          <Button
            variant="outline"
            className="rounded-xl"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={16} /> Import CSV
          </Button>
          <Button
            className="rounded-xl"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus size={16} /> Add product
          </Button>
          <Button variant="secondary" className="rounded-xl" onClick={() => setQuickListOpen(true)}>
            <Plus size={16} /> Quick stock list
          </Button>
        </div>
      </PageHead>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-col gap-3 border-b border-border/70 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="rounded-xl pl-9"
                placeholder="Find by name, SKU or barcode"
                aria-label="Search products"
              />
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="cat-filter" className="sr-only">
                Category
              </Label>
              <select
                id="cat-filter"
                name="categoryFilter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-lg border border-input bg-background px-3 text-xs font-medium"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c === "All" ? "All categories" : c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              "All",
              "Healthy",
              "Low stock",
              "Out of stock",
              "Near expiry",
              "Overstocked",
              "Dead stock",
            ].map((option) => (
              <Button
                key={option}
                size="sm"
                variant={statusFilter === option ? "secondary" : "ghost"}
                onClick={() => setStatusFilter(option)}
                className="rounded-lg text-xs"
              >
                {option}
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left">
            <thead className="bg-muted/45 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th scope="col" className="px-5 py-3">
                  Product
                </th>
                <th scope="col">Category</th>
                <th scope="col">Stock</th>
                <th scope="col">Batches</th>
                <th scope="col">Status</th>
                <th scope="col">Value</th>
                <th scope="col" className="px-5">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {pagedRows.map((item) => {
                const productBatches = batches.filter(
                  (b) => b.productId === item.id && b.quantity > 0,
                );
                return (
                  <tr key={item.id} className="border-t border-border/60 text-sm">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="size-9 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="text-xl">{item.icon}</span>
                        )}
                        <div>
                          <b className="text-brand-ink">{item.name}</b>
                          <span className="ml-2 text-xs text-muted-foreground">{item.sku}</span>
                          {item.expiryDate && (
                            <span className="block text-[11px] text-muted-foreground">
                              Nearest exp: {readableDate(item.expiryDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-muted-foreground">{item.category}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          aria-label={`Reduce ${item.name} stock`}
                          onClick={() =>
                            void adjustStock(item.id, -1, "Quick shelf decrement").catch((err) =>
                              toast.error(err instanceof Error ? err.message : "Adjustment failed"),
                            )
                          }
                          className="grid size-6 place-items-center rounded bg-muted"
                        >
                          −
                        </button>
                        <b>{item.stock}</b>
                        <button
                          aria-label={`Increase ${item.name} stock`}
                          onClick={() =>
                            void adjustStock(item.id, 1, "Quick shelf increment").catch((err) =>
                              toast.error(err instanceof Error ? err.message : "Adjustment failed"),
                            )
                          }
                          className="grid size-6 place-items-center rounded bg-brand-soft text-primary"
                        >
                          +
                        </button>
                      </div>
                    </td>
                    <td>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 gap-1 px-2 text-xs"
                        onClick={() => setBatchProduct(item)}
                      >
                        <Layers size={13} /> {productBatches.length || 1}
                      </Button>
                    </td>
                    <td>
                      <Status product={item} />
                    </td>
                    <td className="font-medium text-brand-ink">
                      {currency(item.stock * item.cost, settings.currencyCode)}
                    </td>
                    <td className="px-5">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditing(item);
                          setOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() =>
                          void deleteProduct(item.id)
                            .then(() => toast.success("Product archived"))
                            .catch((err) =>
                              toast.error(err instanceof Error ? err.message : "Delete failed"),
                            )
                        }
                      >
                        Delete
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length === 0 && <Empty text="No products match these filters." />}
          {shown.length > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-5 py-3 text-xs text-muted-foreground">
              <span>
                {showAllRows
                  ? `Showing all ${shown.length} products`
                  : `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, shown.length)} of ${shown.length} products`}
              </span>
              <div className="flex items-center gap-1.5">
                {!showAllRows && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <span className="px-2 font-medium text-brand-ink">
                      {safePage} / {totalPages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </>
                )}
                <Button size="sm" variant="ghost" onClick={() => setShowAllRows((v) => !v)}>
                  {showAllRows ? "Paginate" : "Show all"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      <ProductDialog
        open={open}
        setOpen={setOpen}
        product={editing}
        suppliers={suppliers}
        saving={saving}
        uploadImage={uploadProductImage}
        onSave={async (draft, id) => {
          setSaving(true);
          try {
            await saveProduct(draft, id);
            toast.success(id ? "Product updated" : "Product added");
            setOpen(false);
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Could not save product.");
          } finally {
            setSaving(false);
          }
        }}
      />

      <BatchManagerDialog
        product={batchProduct}
        batches={batches.filter((b) => b.productId === batchProduct?.id)}
        suppliers={suppliers}
        onClose={() => setBatchProduct(null)}
        onAddBatch={addBatch}
      />

      <Dialog open={quickListOpen} onOpenChange={setQuickListOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Build stock list by tapping items</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Choose preset items for {activeBusiness.category.toLowerCase()} stores, set quantities,
            then add them to inventory in one step.
          </p>
          <div className="mt-4 grid max-h-72 gap-2 overflow-y-auto">
            {(activeBusiness.category.toLowerCase().includes("bakery")
              ? ["Bread", "Croissant", "Cake", "Muffin", "Cookies", "Brownie"]
              : activeBusiness.category.toLowerCase().includes("pharmacy")
                ? ["Paracetamol", "ORS", "Antiseptic", "Thermometer", "Vitamin C", "Mask"]
                : activeBusiness.category.toLowerCase().includes("boutique")
                  ? ["Kurta", "Dupatta", "Saree", "Jhumkas", "Potli bag", "Scarf"]
                  : ["Milk", "Bread", "Rice", "Vegetables", "Cooking Oil", "Tea"]
            ).map((name) => (
              <div
                key={name}
                className="flex items-center justify-between rounded-xl border border-border/70 px-3 py-2"
              >
                <span className="text-sm font-semibold">{name}</span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Remove ${name}`}
                    onClick={() =>
                      setQuickSelections((current) => ({
                        ...current,
                        [name]: Math.max(0, (current[name] ?? 0) - 1),
                      }))
                    }
                  >
                    −
                  </Button>
                  <span className="w-6 text-center text-sm">{quickSelections[name] ?? 0}</span>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label={`Add ${name}`}
                    onClick={() =>
                      setQuickSelections((current) => ({
                        ...current,
                        [name]: (current[name] ?? 0) + 1,
                      }))
                    }
                  >
                    +
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <Button
            className="mt-2 w-full"
            disabled={!Object.values(quickSelections).some((quantity) => quantity > 0)}
            onClick={() => {
              const drafts = Object.entries(quickSelections)
                .filter(([, quantity]) => quantity > 0)
                .map(([name, quantity]) => ({
                  name,
                  sku: `QUICK-${name
                    .toUpperCase()
                    .replace(/[^A-Z0-9]+/g, "-")
                    .slice(0, 18)}`,
                  category: activeBusiness.category,
                  unit: "each",
                  cost: 10,
                  price: 15,
                  stock: quantity,
                  minStock: 5,
                  supplierId: suppliers[0]?.id ?? "",
                  icon: "📦",
                  sold7: 0,
                }));
              void bulkImportProducts(drafts).then((count) => {
                toast.success(`${count} quick stock item(s) added`);
                setQuickSelections({});
                setQuickListOpen(false);
              });
            }}
          >
            Add selected quantities
          </Button>
        </DialogContent>
      </Dialog>

      <RecordSaleDialog open={saleOpen} onOpenChange={setSaleOpen} />
    </div>
  );
}

function ProductDialog({
  open,
  setOpen,
  product,
  suppliers,
  saving,
  uploadImage,
  onSave,
}: {
  open: boolean;
  setOpen: (open: boolean) => void;
  product: Product | null;
  suppliers: Array<{ id: string; name: string }>;
  saving: boolean;
  uploadImage: (file: File) => Promise<string>;
  onSave: (draft: ProductDraft, id?: string) => Promise<void>;
}) {
  const value = product ?? { ...emptyDraft, supplierId: suppliers[0]?.id ?? "" };
  const [imageUrl, setImageUrl] = useState<string>(value.imageUrl ?? "");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setImageUrl(product?.imageUrl ?? "");
  }, [product, open]);

  const handleImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImageUrl(url);
      toast.success("Product image uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const draft: ProductDraft = {
      ...value,
      name: String(data.get("name")).trim(),
      sku: String(data.get("sku")).trim(),
      category: String(data.get("category")).trim(),
      unit: String(data.get("unit") || "each").trim(),
      description: String(data.get("description") || "").trim(),
      stock: Number(data.get("stock")),
      minStock: Number(data.get("minStock")),
      price: Number(data.get("price")),
      cost: Number(data.get("cost")),
      supplierId: String(data.get("supplierId") || ""),
      barcode: String(data.get("barcode") || "").trim(),
      manufacturingDate: String(data.get("manufacturingDate") || ""),
      expiryDate: String(data.get("expiryDate") || ""),
      imageUrl: imageUrl || undefined,
    };
    const error = validateProductDraft(draft);
    if (error) {
      toast.error(error);
      return;
    }
    void onSave(draft, product?.id);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{product ? "Edit product" : "Add a product"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <Field name="name" label="Product name" value={value.name} />
          <Field name="sku" label="SKU" value={value.sku} />
          <Field
            name="barcode"
            label="Barcode (optional)"
            value={value.barcode ?? ""}
            required={false}
          />
          <Field name="category" label="Category" value={value.category} />
          <Field name="unit" label="Unit (each, bag, kg)" value={value.unit} />
          <Field name="stock" label="Current stock" value={value.stock} type="number" />
          <Field name="cost" label="Purchase price" value={value.cost} type="number" />
          <Field name="price" label="Selling price" value={value.price} type="number" />
          <Field name="minStock" label="Minimum stock" value={value.minStock} type="number" />
          <div>
            <Label htmlFor="supplierId">Supplier</Label>
            <select
              id="supplierId"
              name="supplierId"
              defaultValue={value.supplierId}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              <option value="">Unassigned</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <Field
            name="manufacturingDate"
            label="Manufacturing date"
            value={value.manufacturingDate ?? ""}
            type="date"
            required={false}
          />
          <Field
            name="expiryDate"
            label="Expiry date"
            value={value.expiryDate ?? ""}
            type="date"
            required={false}
          />
          <div className="sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={value.description ?? ""}
              rows={2}
              className="mt-1"
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="product-image">Product image (PNG, JPG, WebP · max 5 MB)</Label>
            <div className="mt-1.5 flex items-center gap-3">
              {imageUrl && (
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="size-12 rounded-lg border object-cover"
                />
              )}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-input px-3 py-2 text-xs font-medium hover:bg-muted">
                <ImagePlus size={15} /> {uploading ? "Uploading…" : "Upload image"}
                <input
                  id="product-image"
                  name="productImage"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={handleImage}
                />
              </label>
            </div>
          </div>
          <Button disabled={saving || uploading} className="sm:col-span-2">
            {saving ? "Saving…" : product ? "Save changes" : "Add to inventory"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function BatchManagerDialog({
  product,
  batches,
  suppliers,
  onClose,
  onAddBatch,
}: {
  product: Product | null;
  batches: Array<{
    id: string;
    batchNumber: string;
    quantity: number;
    purchasePrice: number;
    expiryDate?: string | undefined;
    status: string;
  }>;
  suppliers: Array<{ id: string; name: string }>;
  onClose: () => void;
  onAddBatch: (draft: {
    productId: string;
    batchNumber: string;
    quantity: number;
    purchasePrice: number;
    expiryDate?: string | undefined;
    supplierId?: string | undefined;
  }) => Promise<void>;
}) {
  const [submitting, setSubmitting] = useState(false);

  const submitBatch = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!product) return;
    const d = new FormData(e.currentTarget);
    setSubmitting(true);
    try {
      await onAddBatch({
        productId: product.id,
        batchNumber: String(d.get("batchNumber")).trim(),
        quantity: Number(d.get("quantity")),
        purchasePrice: Number(d.get("purchasePrice")),
        expiryDate: String(d.get("expiryDate") || "") || undefined,
        supplierId: product.supplierId || suppliers[0]?.id,
      });
      toast.success("Batch added to inventory");
      e.currentTarget.reset();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create batch.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={!!product} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Batches · {product?.name}</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          {batches.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No batch rows recorded yet. Add a batch below.
            </p>
          ) : (
            batches.map((b) => {
              const days = getExpiryDays(b.expiryDate);
              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-xs"
                >
                  <div>
                    <b className="text-brand-ink">{b.batchNumber}</b>
                    <span className="ml-2 text-muted-foreground">
                      {b.quantity} units · ${b.purchasePrice.toFixed(2)} cost
                    </span>
                  </div>
                  <span
                    className={
                      days !== null && days < 0
                        ? "font-bold text-red-600"
                        : "font-semibold text-primary"
                    }
                  >
                    {b.expiryDate ? `${readableDate(b.expiryDate)} (${days}d)` : "No expiry"}
                  </span>
                </div>
              );
            })
          )}
        </div>
        <form
          onSubmit={submitBatch}
          className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2"
        >
          <Field
            name="batchNumber"
            label="Batch number"
            value={`${product?.sku ?? "BAT"}-${batches.length + 1}`}
          />
          <Field name="quantity" label="Quantity" value={10} type="number" />
          <Field name="purchasePrice" label="Unit cost" value={product?.cost ?? 1} type="number" />
          <Field name="expiryDate" label="Expiry date" value="" type="date" required={false} />
          <Button disabled={submitting} className="sm:col-span-2">
            {submitting ? "Adding batch…" : "Add batch"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RecordSaleDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const { activeBusiness, products, recordSale, settings } = useWorkspace();
  const sellable = products.filter((p) => {
    const days = getExpiryDays(p.expiryDate);
    return p.stock > 0 && (days === null || days >= 0);
  });

  const [lines, setLines] = useState<
    Array<{ productId: string; quantity: number; discountPercent: number }>
  >([]);
  const [customerName, setCustomerName] = useState("Walk-in customer");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card" | "credit">("upi");
  const [submitting, setSubmitting] = useState(false);
  const [merchantUpiId, setMerchantUpiId] = useState("");
  const [upiQr, setUpiQr] = useState("");
  const [upiMessage, setUpiMessage] = useState("");
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);

  const upiStorageKey = getUpiStorageKey(activeBusiness.id);
  const validMerchantUpi = isValidUpiId(merchantUpiId);

  useEffect(() => {
    if (open && lines.length === 0 && sellable[0]) {
      setLines([{ productId: sellable[0].id, quantity: 1, discountPercent: 0 }]);
    }
  }, [open, lines.length, sellable]);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    setMerchantUpiId(getSavedMerchantUpiId(activeBusiness.id));
    setPaymentConfirmed(false);
    setUpiMessage("");
  }, [activeBusiness.id, open, upiStorageKey]);

  const total = lines.reduce((sum, l) => {
    const p = products.find((x) => x.id === l.productId);
    if (!p) return sum;
    return sum + p.price * l.quantity * (1 - l.discountPercent / 100);
  }, 0);

  const upiIntent = useMemo(() => {
    if (!validMerchantUpi || total <= 0) return "";
    return buildUpiIntent({
      payeeAddress: merchantUpiId,
      payeeName: activeBusiness.name,
      amount: total,
      note: "GROZI POS sale",
    });
  }, [activeBusiness.name, merchantUpiId, total, validMerchantUpi]);

  useEffect(() => {
    let active = true;
    if (!upiIntent) {
      setUpiQr("");
      return undefined;
    }
    void generateUpiQrDataUrl(upiIntent)
      .then((value) => active && setUpiQr(value))
      .catch(() => active && setUpiQr(""));
    return () => {
      active = false;
    };
  }, [upiIntent]);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (lines.length === 0) {
      toast.error("Add at least one in-date item.");
      return;
    }
    if (paymentMethod === "upi") {
      if (!validMerchantUpi) {
        toast.error("Enter a valid merchant UPI ID before recording this UPI sale.");
        return;
      }
      if (!paymentConfirmed) {
        toast.error("Confirm the completed payment in your UPI app before recording the sale.");
        return;
      }
      setMerchantUpiId(saveMerchantUpiId(activeBusiness.id, merchantUpiId));
    }
    setSubmitting(true);
    try {
      await recordSale({
        customerName,
        paymentMethod,
        items: lines,
      });
      toast.success("Sale recorded and inventory updated");
      setLines([]);
      setPaymentConfirmed(false);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not record sale.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Record POS sale</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="sale-customer">Customer</Label>
              <Input
                id="sale-customer"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="sale-method">Payment</Label>
              <select
                id="sale-method"
                name="paymentMethod"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as "cash" | "upi" | "card" | "credit")
                }
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="credit">Credit</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            {lines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-[1.5fr_.6fr_.6fr_auto] items-center gap-2">
                <select
                  aria-label="Product"
                  name={`saleProduct${idx}`}
                  value={line.productId}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, productId: e.target.value } : x)),
                    )
                  }
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  {sellable.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.stock} {p.unit} · {currency(p.price, settings.currencyCode)})
                    </option>
                  ))}
                </select>
                <Input
                  type="number"
                  min={1}
                  aria-label="Quantity"
                  value={line.quantity}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, quantity: Number(e.target.value) || 1 } : x,
                      ),
                    )
                  }
                  className="h-9 text-xs"
                />
                <Input
                  type="number"
                  min={0}
                  max={80}
                  aria-label="Discount %"
                  value={line.discountPercent}
                  onChange={(e) =>
                    setLines((prev) =>
                      prev.map((x, i) =>
                        i === idx ? { ...x, discountPercent: Number(e.target.value) || 0 } : x,
                      ),
                    )
                  }
                  placeholder="% off"
                  className="h-9 text-xs"
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Remove item"
                  onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() =>
                sellable[0] &&
                setLines((prev) => [
                  ...prev,
                  { productId: sellable[0]!.id, quantity: 1, discountPercent: 0 },
                ])
              }
            >
              <Plus size={14} /> Add item
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-brand-soft/60 px-4 py-3 text-sm">
            <span>Total amount</span>
            <b className="text-lg text-brand-ink">{currency(total, settings.currencyCode)}</b>
          </div>

          {paymentMethod === "upi" && (
            <section
              aria-labelledby="upi-payment-heading"
              className="space-y-3 rounded-xl border border-brand/20 bg-brand-soft/30 p-3"
            >
              <div>
                <h3 id="upi-payment-heading" className="font-semibold text-brand-ink">
                  UPI payment
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Open an installed UPI app or scan the code. GROZI never receives UPI credentials
                  and cannot verify a payment automatically.
                </p>
              </div>
              <div>
                <Label htmlFor="merchant-upi-id">Merchant UPI ID</Label>
                <Input
                  id="merchant-upi-id"
                  inputMode="email"
                  autoComplete="off"
                  value={merchantUpiId}
                  onChange={(event) => {
                    setMerchantUpiId(event.target.value);
                    setPaymentConfirmed(false);
                    setUpiMessage("");
                  }}
                  onBlur={() => {
                    if (isValidUpiId(merchantUpiId) && typeof window !== "undefined") {
                      setMerchantUpiId(saveMerchantUpiId(activeBusiness.id, merchantUpiId));
                      setUpiMessage("Saved securely on this device for this store.");
                    }
                  }}
                  placeholder="merchant@bank"
                  aria-describedby="merchant-upi-help"
                  className="mt-1"
                />
                <p id="merchant-upi-help" className="mt-1 text-xs text-muted-foreground">
                  Used only to create the UPI request. It is saved locally on this device, not sent
                  to GROZI.
                </p>
                {merchantUpiId && !validMerchantUpi && (
                  <p role="alert" className="mt-1 text-xs text-destructive">
                    Enter a valid UPI ID, for example merchant@bank.
                  </p>
                )}
              </div>
              {validMerchantUpi && upiIntent && (
                <div className="grid items-center gap-3 rounded-lg bg-background p-3 sm:grid-cols-[1fr_auto]">
                  <div className="space-y-2">
                    <p className="text-sm font-medium">
                      Request {currency(total, settings.currencyCode)} via UPI
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        window.location.assign(upiIntent);
                        setUpiMessage(
                          "UPI request opened. Complete it in your selected app, then confirm below.",
                        );
                      }}
                    >
                      Open UPI app
                    </Button>
                    <p aria-live="polite" className="text-xs text-muted-foreground">
                      {upiMessage}
                    </p>
                  </div>
                  {upiQr && (
                    <img
                      src={upiQr}
                      width={112}
                      height={112}
                      alt={`UPI QR code for ${currency(total, settings.currencyCode)}`}
                      className="mx-auto rounded-md border bg-white p-1"
                    />
                  )}
                </div>
              )}
              <label className="flex cursor-pointer items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={paymentConfirmed}
                  onChange={(event) => setPaymentConfirmed(event.target.checked)}
                  className="mt-1 size-4 accent-primary"
                />
                <span>I have confirmed this payment was completed in the customer’s UPI app.</span>
              </label>
            </section>
          )}

          <Button
            disabled={
              submitting ||
              sellable.length === 0 ||
              (paymentMethod === "upi" && (!validMerchantUpi || !paymentConfirmed))
            }
            className="w-full"
          >
            {submitting ? "Recording sale…" : "Complete sale & deduct FEFO stock"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
