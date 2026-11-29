import { useMemo, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  BrainCircuit,
  Check,
  ChevronRight,
  ClipboardCheck,
  CloudOff,
  MessageCircle,
  PackageCheck,
  RefreshCw,
  ScanLine,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, Empty, PageHead } from "@/components/grozi/shared-ui";
import { currency, getExpiryDays } from "@/lib/grozi-data";
import { detectDemandAnomalies } from "@/lib/ml-engine";
import {
  aggregateDemandPulse,
  analyseProfitLeaks,
  buildAutonomousBriefing,
  buildMarkdownLadder,
  compareReceiving,
  extractWhatsAppOrderDraft,
  type AnonymousDemandSignal,
  type EvidenceRecommendation,
  type RecommendationAction,
  type ReceivingLine,
} from "@/lib/retail-intelligence";
import { useWorkspace } from "@/lib/grozi-state";

const demoPulseSignals: AnonymousDemandSignal[] = [
  {
    productLabel: "Fresh milk",
    category: "Dairy",
    period: "baseline",
    units: 84,
    participantToken: "p1",
  },
  {
    productLabel: "Fresh milk",
    category: "Dairy",
    period: "baseline",
    units: 66,
    participantToken: "p2",
  },
  {
    productLabel: "Fresh milk",
    category: "Dairy",
    period: "baseline",
    units: 73,
    participantToken: "p3",
  },
  {
    productLabel: "Fresh milk",
    category: "Dairy",
    period: "current",
    units: 111,
    participantToken: "p1",
  },
  {
    productLabel: "Fresh milk",
    category: "Dairy",
    period: "current",
    units: 88,
    participantToken: "p2",
  },
  {
    productLabel: "Fresh milk",
    category: "Dairy",
    period: "current",
    units: 94,
    participantToken: "p3",
  },
  {
    productLabel: "Breakfast bread",
    category: "Bakery",
    period: "baseline",
    units: 39,
    participantToken: "p1",
  },
  {
    productLabel: "Breakfast bread",
    category: "Bakery",
    period: "baseline",
    units: 46,
    participantToken: "p2",
  },
  {
    productLabel: "Breakfast bread",
    category: "Bakery",
    period: "baseline",
    units: 41,
    participantToken: "p3",
  },
  {
    productLabel: "Breakfast bread",
    category: "Bakery",
    period: "current",
    units: 30,
    participantToken: "p1",
  },
  {
    productLabel: "Breakfast bread",
    category: "Bakery",
    period: "current",
    units: 36,
    participantToken: "p2",
  },
  {
    productLabel: "Breakfast bread",
    category: "Bakery",
    period: "current",
    units: 34,
    participantToken: "p3",
  },
  // Intentionally suppressed: only two participants, so it must never appear in the pulse.
  {
    productLabel: "Private niche item",
    category: "Other",
    period: "baseline",
    units: 5,
    participantToken: "p1",
  },
  {
    productLabel: "Private niche item",
    category: "Other",
    period: "current",
    units: 9,
    participantToken: "p2",
  },
];

function priorityClass(priority: EvidenceRecommendation["priority"]) {
  return {
    critical: "bg-red-50 text-red-700",
    high: "bg-orange-50 text-orange-700",
    medium: "bg-brand-soft text-brand-deep",
    low: "bg-muted text-muted-foreground",
  }[priority];
}

function parseReceiptLines(
  text: string,
  products: Array<{ id: string; sku: string }>,
): ReceivingLine[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const [sku, qty, cost] = line.split(/[,|]/).map((part) => part.trim());
      const product = products.find(
        (item) => item.sku.toLocaleLowerCase() === sku?.toLocaleLowerCase(),
      );
      const quantity = Number(qty);
      const unitCost = Number(cost?.replace(/[^0-9.]/g, ""));
      return product &&
        Number.isFinite(quantity) &&
        quantity >= 0 &&
        Number.isFinite(unitCost) &&
        unitCost >= 0
        ? [{ productId: product.id, quantity, unitCost }]
        : [];
    });
}

export function RetailIntelligencePage() {
  const {
    products,
    sales,
    purchaseOrders,
    forecasts,
    expiryRisks,
    deadStock,
    settings,
    recordSale,
    receivePurchaseOrder,
    offlineStatus,
    syncOfflineOperations,
  } = useWorkspace();
  const [actions, setActions] = useState<Record<string, RecommendationAction>>({});
  const [authorisedExport, setAuthorisedExport] = useState(false);
  const [chatText, setChatText] = useState(
    "Customer: Priya\n2 Milk\n1 Bread\nPlease avoid plastic bags",
  );
  const [selectedPoId, setSelectedPoId] = useState(purchaseOrders[0]?.id ?? "");
  const [deliveryText, setDeliveryText] = useState("");
  const [invoiceText, setInvoiceText] = useState("");
  const [isSyncing, setIsSyncing] = useState(false);

  const pulses = useMemo(() => aggregateDemandPulse(demoPulseSignals), []);
  const anomalies = useMemo(() => detectDemandAnomalies(products, sales), [products, sales]);
  const orderDraft = useMemo(
    () =>
      extractWhatsAppOrderDraft(
        chatText,
        products,
        authorisedExport ? "authorised_export" : "manual",
      ),
    [authorisedExport, chatText, products],
  );
  const selectedPo = purchaseOrders.find((order) => order.id === selectedPoId) ?? purchaseOrders[0];
  const receivingIssues = useMemo(() => {
    if (!selectedPo) return [];
    return compareReceiving(
      selectedPo,
      parseReceiptLines(deliveryText, products),
      parseReceiptLines(invoiceText, products),
    );
  }, [deliveryText, invoiceText, products, selectedPo]);
  const profitLeaks = useMemo(
    () => analyseProfitLeaks(products, sales, expiryRisks, deadStock, receivingIssues),
    [deadStock, expiryRisks, products, receivingIssues, sales],
  );
  const briefing = useMemo(
    () =>
      buildAutonomousBriefing({
        expiryRisks,
        deadStock,
        forecasts,
        anomalies,
        profitLeaks,
        receivingIssues,
      }),
    [anomalies, deadStock, expiryRisks, forecasts, profitLeaks, receivingIssues],
  );
  const markdownProduct = expiryRisks[0]
    ? products.find((product) => product.id === expiryRisks[0]!.productId)
    : products[0];
  const markdownLadder = markdownProduct
    ? buildMarkdownLadder(
        markdownProduct,
        getExpiryDays(markdownProduct.expiryDate),
        settings.targetMarginPct,
      )
    : [];

  const decide = (recommendation: EvidenceRecommendation, action: RecommendationAction) => {
    setActions((current) => ({ ...current, [recommendation.id]: action }));
    toast.success(
      action === "accept"
        ? `${recommendation.title} marked for execution. No inventory was changed automatically.`
        : `${recommendation.title} marked ${action}.`,
    );
  };

  const createDraftOrder = async () => {
    if (!authorisedExport) {
      toast.error("Confirm that this chat export is authorised before processing it.");
      return;
    }
    const matched = orderDraft.lines.filter((line) => line.status === "matched" && line.productId);
    if (!matched.length) {
      toast.error("No in-stock product lines are ready for a draft order.");
      return;
    }
    try {
      await recordSale({
        customerName: orderDraft.customerName,
        paymentMethod: "upi",
        notes: `Draft from authorised WhatsApp export. Requests: ${orderDraft.requests || "none"}`,
        items: matched.map((line) => ({ productId: line.productId!, quantity: line.quantity })),
      });
      toast.success("Confirmed WhatsApp draft recorded as a sale.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not confirm the draft order.");
    }
  };

  const approveDeliveredLines = async () => {
    if (!selectedPo) return;
    const delivery = parseReceiptLines(deliveryText, products);
    if (!delivery.length) {
      toast.error("Add at least one valid delivery line before approving receipt.");
      return;
    }
    if (receivingIssues.length > 0) {
      toast.error(
        "Resolve the highlighted quantity, missing-item, unexpected-item, or price variance before receipt approval.",
      );
      return;
    }
    try {
      await receivePurchaseOrder(selectedPo.id);
      toast.success("Receipt approved. Purchase-order stock and receiving audit were updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not approve this receipt.");
    }
  };

  const runSync = async () => {
    setIsSyncing(true);
    try {
      const result = await syncOfflineOperations();
      toast.success(
        result.synced
          ? `${result.synced} offline operation(s) synchronised.`
          : "No pending offline operations were ready to synchronise.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Offline sync could not complete.");
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <div>
      <PageHead eyebrow="Retail operating system" title="Autonomous Store Manager">
        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            aria-live="polite"
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${offlineStatus.online ? "bg-brand-mint text-brand-green" : "bg-orange-50 text-orange-700"}`}
          >
            {offlineStatus.online ? "● Online" : "● Offline-first mode"}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={!offlineStatus.online || isSyncing}
            onClick={() => void runSync()}
          >
            <RefreshCw size={14} className={isSyncing ? "animate-spin" : ""} /> Sync{" "}
            {offlineStatus.pending || ""}
          </Button>
        </div>
      </PageHead>

      <Card className="border-primary/20 bg-[linear-gradient(135deg,rgba(128,100,217,.11),rgba(232,248,238,.72))]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <BrainCircuit className="text-primary" size={20} />
              <h2 className="font-bold text-brand-ink">Today’s decision briefing</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Cross-checks only recorded store data, approved receipt entries, and
              privacy-thresholded demand signals. Nothing changes until you approve it.
            </p>
          </div>
          <span className="rounded-full bg-card px-3 py-1 text-xs font-bold text-brand-deep">
            {briefing.length} actionable signals
          </span>
        </div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          {briefing.length ? (
            briefing
              .slice(0, 6)
              .map((recommendation) => (
                <RecommendationCard
                  key={recommendation.id}
                  recommendation={recommendation}
                  action={actions[recommendation.id]}
                  onAction={decide}
                />
              ))
          ) : (
            <Empty text="Add inventory, sales, and supplier receipts to generate a grounded daily briefing." />
          )}
        </div>
      </Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <SectionHeading
            icon={<TrendingUp size={18} />}
            title="Neighbourhood Demand Pulse"
            subtitle="Privacy-preserving aggregate only · sample signal shown"
          />
          <p className="mt-3 rounded-xl bg-muted/50 p-3 text-xs leading-5 text-muted-foreground">
            <ShieldCheck size={14} className="mr-1 inline text-brand-green" />
            Product trend appears only when at least three participating merchants contribute.
            Individual shop sales, identities, and volumes are never shown.
          </p>
          <div className="mt-4 space-y-2">
            {pulses.map((pulse) => (
              <div
                key={pulse.productLabel}
                className="flex items-center justify-between rounded-xl border border-border/70 p-3"
              >
                <div>
                  <b className="text-sm text-brand-ink">{pulse.productLabel}</b>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {pulse.category} · {pulse.participatingMerchants}+ merchants · confidence{" "}
                    {pulse.confidence}%
                  </p>
                </div>
                <span
                  className={`text-sm font-bold ${pulse.direction === "rising" ? "text-brand-green" : pulse.direction === "falling" ? "text-red-600" : "text-muted-foreground"}`}
                >
                  {pulse.changePercent > 0 ? "+" : ""}
                  {pulse.changePercent}%
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <SectionHeading
            icon={<ScanLine size={18} />}
            title="ShelfGuard AI"
            subtitle="Local photo inspection with merchant confirmation"
          />
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Grozi Vision now provides a conservative shelf-gap estimate from a captured image and
            barcode recognition where the browser supports it. It does not claim product recognition
            without a registered barcode or confidence signal.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/workspace/vision">
                <ScanLine size={15} /> Open ShelfGuard scan
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/workspace/inventory">
                Review expected stock <ChevronRight size={15} />
              </Link>
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Any stock adjustment remains a separate human confirmation step, with an audit reason.
          </p>
        </Card>

        <Card>
          <SectionHeading
            icon={<MessageCircle size={18} />}
            title="WhatsApp Order Intelligence"
            subtitle="Authorised exports or merchant-entered text only"
          />
          <Textarea
            value={chatText}
            onChange={(event) => setChatText(event.target.value)}
            rows={4}
            aria-label="Authorised WhatsApp chat export"
            className="mt-3 text-xs"
          />
          <div className="mt-3 flex items-center gap-2">
            <Checkbox
              id="authorised-chat"
              checked={authorisedExport}
              onCheckedChange={(checked) => setAuthorisedExport(checked === true)}
            />
            <Label htmlFor="authorised-chat" className="text-xs leading-5">
              I am authorised to process this customer chat export.
            </Label>
          </div>
          <div className="mt-3 space-y-2">
            {orderDraft.lines.length ? (
              orderDraft.lines.map((line, index) => (
                <div
                  key={`${line.requestedName}-${index}`}
                  className="rounded-xl bg-muted/50 p-3 text-xs"
                >
                  <div className="flex justify-between gap-3">
                    <b className="text-brand-ink">
                      {line.quantity} × {line.requestedName}
                    </b>
                    <span
                      className={
                        line.status === "matched"
                          ? "font-bold text-brand-green"
                          : "font-bold text-orange-700"
                      }
                    >
                      {line.status}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {line.productName ?? line.note ?? "Needs merchant review"}
                  </p>
                </div>
              ))
            ) : (
              <Empty text="Enter quantity-led order lines, for example ‘2 Milk’." />
            )}
          </div>
          <Button
            className="mt-3 w-full"
            disabled={
              !authorisedExport || !orderDraft.lines.some((line) => line.status === "matched")
            }
            onClick={() => void createDraftOrder()}
          >
            <ClipboardCheck size={15} /> Confirm matched draft order
          </Button>
          <p className="mt-2 text-[11px] text-muted-foreground">
            No live WhatsApp webhook is claimed. Live ingestion requires configured API credentials,
            webhook signature verification, and customer consent.
          </p>
        </Card>

        <Card>
          <SectionHeading
            icon={<PackageCheck size={18} />}
            title="ReceiveRight AI"
            subtitle="PO · delivery · invoice three-way check"
          />
          {selectedPo ? (
            <>
              <select
                id="receiving-purchase-order"
                name="purchaseOrder"
                value={selectedPo.id}
                onChange={(event) => setSelectedPoId(event.target.value)}
                aria-label="Purchase order for receiving check"
                className="mt-3 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {purchaseOrders.map((order) => (
                  <option key={order.id} value={order.id}>
                    {order.poNumber} · {order.supplierName ?? "Supplier"}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Enter lines as <code>SKU, quantity, unit cost</code>. Only registered SKUs are
                accepted.
              </p>
              <Textarea
                value={deliveryText}
                onChange={(event) => setDeliveryText(event.target.value)}
                placeholder="Delivery: SKU, quantity, unit cost"
                rows={2}
                aria-label="Delivery receipt lines"
                className="mt-2 text-xs"
              />
              <Textarea
                value={invoiceText}
                onChange={(event) => setInvoiceText(event.target.value)}
                placeholder="Invoice: SKU, quantity, unit cost"
                rows={2}
                aria-label="Supplier invoice lines"
                className="mt-2 text-xs"
              />
              <div className="mt-3 space-y-2">
                {receivingIssues.length ? (
                  receivingIssues.map((issue, index) => (
                    <div
                      key={`${issue.type}-${issue.productId}-${index}`}
                      className="rounded-xl border border-orange-200 bg-orange-50/60 p-3 text-xs"
                    >
                      <b className="text-orange-800">
                        {issue.type}: {issue.productName}
                      </b>
                      <p className="mt-1 text-orange-700">{issue.detail}</p>
                      <p className="mt-1 font-semibold text-orange-800">
                        Variance {currency(Math.abs(issue.financialImpact), settings.currencyCode)}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl bg-brand-mint/50 p-3 text-xs text-brand-green">
                    Add receipt lines to run a discrepancy check. No stock changes are made during
                    comparison.
                  </p>
                )}
              </div>
              <Button
                className="mt-3 w-full"
                disabled={!deliveryText.trim() || receivingIssues.length > 0}
                onClick={() => void approveDeliveredLines()}
              >
                <Check size={15} /> Approve matched receipt and update stock
              </Button>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Approval is enabled only when delivery and invoice exactly match the PO. Variances
                stay blocked for supplier resolution; GROZI never adds disputed stock.
              </p>
            </>
          ) : (
            <Empty text="Create a purchase order first to run a three-way receiving check." />
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Card>
          <SectionHeading
            icon={<TrendingDown size={18} />}
            title="ProfitLeak AI"
            subtitle="Calculations shown; no fabricated savings"
          />
          <div className="mt-3 space-y-2">
            {profitLeaks.length ? (
              profitLeaks
                .slice(0, 6)
                .map((recommendation) => (
                  <RecommendationCard
                    key={recommendation.id}
                    recommendation={recommendation}
                    action={actions[recommendation.id]}
                    onAction={decide}
                    compact
                  />
                ))
            ) : (
              <Empty text="No measurable profit leaks were found in the current recorded data." />
            )}
          </div>
        </Card>
        <Card>
          <SectionHeading
            icon={<AlertTriangle size={18} />}
            title="Smart Markdown Ladder"
            subtitle={`Minimum margin floor: ${settings.targetMarginPct}%`}
          />
          {markdownProduct ? (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                {markdownProduct.icon} {markdownProduct.name} · expiry{" "}
                {getExpiryDays(markdownProduct.expiryDate) ?? "not tracked"} day(s)
              </p>
              <div className="mt-3 space-y-2">
                {markdownLadder.map((stage) => (
                  <div key={stage.dayWindow} className="rounded-xl bg-muted/50 p-3">
                    <div className="flex items-center justify-between">
                      <b className="text-sm text-brand-ink">{stage.dayWindow}</b>
                      <b className="text-primary">{stage.discountPercent}% off</b>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Sell at {currency(stage.sellingPrice, settings.currencyCode)} · margin{" "}
                      {stage.marginPercent}% · {stage.reason}
                    </p>
                  </div>
                ))}
              </div>
              <Button asChild variant="outline" className="mt-3">
                <Link to="/workspace/promotions">
                  Review in Promotion Studio <ChevronRight size={15} />
                </Link>
              </Button>
            </>
          ) : (
            <Empty text="Add a product to calculate a staged markdown ladder." />
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <SectionHeading
              icon={<CloudOff size={18} />}
              title="Offline-first store mode"
              subtitle="Essential sales and stock adjustments persist locally"
            />
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              When offline, authenticated stock changes and sales are applied locally and queued
              with a unique operation ID. On reconnection, an item is removed only after the server
              confirms it. Failed requests move to review instead of being silently replayed.
            </p>
          </div>
          <Button
            variant="outline"
            disabled={!offlineStatus.online || isSyncing}
            onClick={() => void runSync()}
          >
            <RefreshCw size={15} className={isSyncing ? "animate-spin" : ""} /> Sync queue
          </Button>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Metric label="Connection" value={offlineStatus.online ? "Online" : "Offline"} />
          <Metric label="Pending sync" value={String(offlineStatus.pending)} />
          <Metric label="Needs merchant review" value={String(offlineStatus.needsReview)} />
        </div>
      </Card>
    </div>
  );
}

function SectionHeading({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-primary">{icon}</span>
      <div>
        <h2 className="font-bold text-brand-ink">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-muted/50 p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <b className="mt-1 block text-sm text-brand-ink">{value}</b>
    </div>
  );
}

function RecommendationCard({
  recommendation,
  action,
  onAction,
  compact = false,
}: {
  recommendation: EvidenceRecommendation;
  action?: RecommendationAction | undefined;
  onAction: (recommendation: EvidenceRecommendation, action: RecommendationAction) => void;
  compact?: boolean | undefined;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-sm text-brand-ink">{recommendation.title}</b>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${priorityClass(recommendation.priority)}`}
            >
              {recommendation.priority}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {recommendation.explanation}
          </p>
        </div>
        {recommendation.confidence !== null && (
          <span className="shrink-0 text-[11px] font-bold text-primary">
            {recommendation.confidence}%
          </span>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        {recommendation.supportingData.slice(0, compact ? 1 : 2).map((data) => (
          <span key={data}>• {data}</span>
        ))}
        {recommendation.estimatedImpact !== null && (
          <span className="font-semibold text-brand-ink">
            {recommendation.impactLabel}: ₹{Math.abs(recommendation.estimatedImpact).toFixed(2)}
          </span>
        )}
      </div>
      {!action && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            className="h-7 text-[11px]"
            onClick={() => onAction(recommendation, "accept")}
          >
            <Check size={12} /> Accept
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-[11px]"
            onClick={() => onAction(recommendation, "review")}
          >
            Review
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 text-[11px]"
            onClick={() => onAction(recommendation, "reject")}
          >
            <X size={12} /> Reject
          </Button>
        </div>
      )}
      {action && (
        <p className="mt-3 text-[11px] font-semibold capitalize text-primary">Marked: {action}</p>
      )}
    </div>
  );
}
