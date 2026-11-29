import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Bar, BarChart, Tooltip, XAxis, YAxis } from "recharts";
import { ResponsiveChart } from "@/components/ui/responsive-chart";
import {
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Printer,
  QrCode,
  ReceiptText,
  Search,
  Sparkles,
  Users,
  WandSparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { groziApi } from "@/lib/grozi-api";
import {
  currency,
  getExpiryDays,
  getStockStatus,
  initialDemoWhatsAppContacts,
  type MarketingCampaign,
  type Product,
} from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";
import {
  buildGroundedWhatsAppOfferText,
  buildStoreClaimQrUrl,
  buildWhatsAppClickToChatUrl,
  generateWhatsAppQrDataUrl,
  manualClickToChatAdapter,
  parseWhatsAppRecipients,
  renderCampaignPngBlob,
  type WhatsAppRecipient,
} from "@/lib/whatsapp";
import { RecordSaleDialog } from "@/components/grozi/overview-and-inventory";
import {
  Card,
  Empty,
  PageHead,
  chartTooltip,
  downloadTextFile,
} from "@/components/grozi/shared-ui";

function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildPosterSvg(campaign: MarketingCampaign, businessName: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1120" viewBox="0 0 900 1120">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#8064d9"/>
      <stop offset="100%" stop-color="#5b43ad"/>
    </linearGradient>
  </defs>
  <rect width="900" height="1120" rx="44" fill="url(#bg)"/>
  <rect x="64" y="64" width="340" height="52" rx="26" fill="rgba(255,255,255,0.16)"/>
  <text x="90" y="98" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff">${escapeXml(businessName.toUpperCase())}</text>
  <rect x="650" y="64" width="186" height="52" rx="26" fill="#e5f8ed"/>
  <text x="692" y="99" font-family="sans-serif" font-size="24" font-weight="800" fill="#25734a">${campaign.discountPercentage}% OFF</text>
  <text x="64" y="250" font-family="sans-serif" font-size="24" font-weight="700" fill="rgba(255,255,255,0.78)">${escapeXml(campaign.objective.toUpperCase())}</text>
  <text x="64" y="340" font-family="sans-serif" font-size="60" font-weight="800" fill="#ffffff">${escapeXml(campaign.posterHeadline.slice(0, 38))}</text>
  <text x="64" y="425" font-family="sans-serif" font-size="28" fill="rgba(255,255,255,0.88)">${escapeXml(campaign.posterSubtext.slice(0, 62))}</text>
  <rect x="64" y="520" width="772" height="320" rx="28" fill="rgba(255,255,255,0.12)"/>
  <text x="96" y="595" font-family="sans-serif" font-size="26" font-weight="700" fill="#e5f8ed">IN-STORE &amp; WHATSAPP OFFER</text>
  <text x="96" y="665" font-family="sans-serif" font-size="30" font-weight="600" fill="#ffffff">${escapeXml(campaign.instoreDisplayText.slice(0, 48))}</text>
  <text x="96" y="750" font-family="sans-serif" font-size="22" fill="rgba(255,255,255,0.82)">${escapeXml(campaign.description.slice(0, 72))}</text>
  <text x="64" y="990" font-family="sans-serif" font-size="24" font-weight="700" fill="#ffffff">GROZI · Smart Inventory. Smarter Commerce.</text>
  <text x="64" y="1032" font-family="sans-serif" font-size="20" fill="rgba(255,255,255,0.75)">${escapeXml(campaign.language)} · Valid ${campaign.durationDays} day(s) while in-date stock lasts</text>
</svg>`;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function PromotionsPage() {
  const {
    activeBusiness,
    products,
    campaigns,
    deadStock,
    settings,
    saveCampaign,
    updateCampaignStatus,
  } = useWorkspace();

  const eligibleProducts = useMemo(
    () =>
      products.filter((p) => {
        const days = getExpiryDays(p.expiryDate);
        return p.stock > 0 && (days === null || days >= 0);
      }),
    [products],
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [hasConfiguredSelection, setHasConfiguredSelection] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [discount, setDiscount] = useState(20);
  const [objective, setObjective] = useState("Move near-expiry stock");
  const [durationDays, setDurationDays] = useState(2);
  const [targetAudience, setTargetAudience] = useState("Neighborhood shoppers");
  const [language, setLanguage] = useState("English");
  const [channel, setChannel] = useState("WhatsApp");
  const [generating, setGenerating] = useState(false);
  const [generationMode, setGenerationMode] = useState<"ai" | "template" | null>(null);
  const [activeCampaign, setActiveCampaign] = useState<MarketingCampaign | null>(null);
  const [editableWaText, setEditableWaText] = useState("");
  const [storeWaPhone, setStoreWaPhone] = useState(activeBusiness.phone || "");
  const [displayOpen, setDisplayOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [exportingPng, setExportingPng] = useState<string | null>(null);

  // Free local neighborhood WhatsApp customer list (stored per business in localStorage)
  const storageKey = `grozi-wa-customers:${activeBusiness.id}`;
  const [recipients, setRecipients] = useState<WhatsAppRecipient[]>([]);
  const [customerInput, setCustomerInput] = useState("");
  const [sentIds, setSentIds] = useState<string[]>([]);

  useEffect(() => {
    setStoreWaPhone(activeBusiness.phone || "");
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) setRecipients(JSON.parse(saved) as WhatsAppRecipient[]);
      else setRecipients(initialDemoWhatsAppContacts);
    } catch {
      setRecipients(initialDemoWhatsAppContacts);
    }
  }, [activeBusiness.id, activeBusiness.phone, storageKey]);

  // Pre-fill from Expiry Rescue simulator query parameters when present
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const pid = params.get("productId");
    const disc = Number(params.get("discount"));
    if (pid && eligibleProducts.some((p) => p.id === pid)) {
      setHasConfiguredSelection(true);
      setSelectedIds([pid]);
    }
    if (Number.isFinite(disc) && disc >= 5 && disc <= 50) {
      setDiscount(disc);
    }
  }, [eligibleProducts]);

  const effectiveSelectedIds = hasConfiguredSelection
    ? selectedIds
    : eligibleProducts.slice(0, 2).map((p) => p.id);
  const displayed = activeCampaign ?? campaigns[0];
  const currencySymbol = "₹";
  const filteredEligibleProducts = useMemo(() => {
    const query = productQuery.trim().toLocaleLowerCase();
    if (!query) return eligibleProducts;
    return eligibleProducts.filter((product) =>
      `${product.name} ${product.category}`.toLocaleLowerCase().includes(query),
    );
  }, [eligibleProducts, productQuery]);

  useEffect(() => {
    const cleanFormatting = (msg: string) =>
      msg
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/__([^_]+)__/g, "$1")
        .replace(/^\s*[-*+]\s+/gm, "• ")
        .replace(/\*/g, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

    if (displayed) {
      setEditableWaText(cleanFormatting(displayed.whatsappMessage));
    } else if (eligibleProducts.length > 0) {
      const chosen = eligibleProducts.filter((p) => effectiveSelectedIds.includes(p.id));
      setEditableWaText(
        buildGroundedWhatsAppOfferText(
          activeBusiness.name,
          chosen,
          discount,
          durationDays,
          currencySymbol,
        ),
      );
    }
  }, [
    displayed,
    activeBusiness.name,
    currencySymbol,
    discount,
    durationDays,
    eligibleProducts,
    effectiveSelectedIds,
  ]);

  const qrClaimUrl = useMemo(
    () =>
      buildStoreClaimQrUrl(
        storeWaPhone,
        activeBusiness.name,
        displayed?.title ?? `${discount}% off neighborhood offer`,
      ),
    [storeWaPhone, activeBusiness.name, displayed?.title, discount],
  );

  useEffect(() => {
    if (!displayOpen) return;
    void generateWhatsAppQrDataUrl(qrClaimUrl)
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [displayOpen, qrClaimUrl]);

  const toggleProduct = (id: string) => {
    const currentSelection = hasConfiguredSelection
      ? selectedIds
      : eligibleProducts.slice(0, 2).map((product) => product.id);
    setHasConfiguredSelection(true);
    setSelectedIds(
      currentSelection.includes(id)
        ? currentSelection.filter((selectedId) => selectedId !== id)
        : [...currentSelection, id],
    );
  };

  const selectNearExpiryPreset = () => {
    const near = eligibleProducts.filter((p) => {
      const days = getExpiryDays(p.expiryDate);
      return days !== null && days <= 7;
    });
    if (near.length === 0) {
      toast.info("No in-date items expiring within 7 days right now.");
      return;
    }
    setHasConfiguredSelection(true);
    setSelectedIds(near.slice(0, 4).map((p) => p.id));
    setDiscount(25);
    setObjective("Move near-expiry stock");
    toast.success(
      `Selected ${Math.min(4, near.length)} near-expiry item(s) at 25% rescue discount`,
    );
  };

  const selectExcessStockPreset = () => {
    const deadIds = new Set(deadStock.map((d) => d.productId));
    const excess = eligibleProducts.filter(
      (p) => deadIds.has(p.id) || getStockStatus(p) === "Overstocked",
    );
    if (excess.length === 0) {
      toast.info("No overstocked or slow-moving items flagged.");
      return;
    }
    setHasConfiguredSelection(true);
    setSelectedIds(excess.slice(0, 4).map((p) => p.id));
    setDiscount(15);
    setObjective("Clear slow-moving items");
    toast.success(`Selected ${Math.min(4, excess.length)} slow/excess item(s) at 15% off`);
  };

  const generate = async () => {
    const chosen = eligibleProducts.filter((p) => effectiveSelectedIds.includes(p.id));
    if (chosen.length === 0) {
      toast.error("Select at least one in-stock, non-expired product.");
      return;
    }
    setGenerating(true);
    try {
      const generated = await groziApi.generatePromotionServer({
        businessName: activeBusiness.name,
        city: activeBusiness.city,
        discountPercentage: discount,
        objective,
        durationDays,
        targetAudience,
        language,
        channel,
        products: chosen.map((p) => ({
          id: p.id,
          name: p.name,
          unit: p.unit,
          cost: p.cost,
          originalPrice: p.price,
          discountedPrice: +(p.price * (1 - discount / 100)).toFixed(2),
          stockAvailable: p.stock,
          daysToExpiry: getExpiryDays(p.expiryDate),
        })),
      });

      const estimatedRescueValue = +chosen
        .reduce((sum, p) => sum + p.price * (1 - discount / 100) * Math.min(p.stock, 12), 0)
        .toFixed(2);

      const saved = await saveCampaign({
        title: generated.title,
        headline: generated.headline,
        description: generated.description,
        objective,
        discountPercentage: discount,
        durationDays,
        targetAudience,
        language,
        channel,
        whatsappMessage: generated.whatsappMessage,
        whatsappShareUrl: generated.whatsappShareUrl,
        socialCaption: generated.socialCaption,
        instoreDisplayText: generated.instoreDisplayText,
        posterHeadline: generated.posterHeadline,
        posterSubtext: generated.posterSubtext,
        status: "ready",
        projectedSellThroughPct: Math.min(88, 52 + discount),
        estimatedRescueValue,
        productIds: chosen.map((p) => p.id),
      });

      setGenerationMode(generated.usedFallback ? "template" : "ai");
      setActiveCampaign(saved);
      setEditableWaText(saved.whatsappMessage);
      setSentIds([]);
      toast.success(
        generated.usedFallback
          ? "Campaign ready (local grounded template)"
          : `AI campaign generated (${generated.model})`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate campaign.");
    } finally {
      setGenerating(false);
    }
  };

  const copyMessage = async (text: string) => {
    if (!text.trim()) {
      toast.error("There is no message to copy yet.");
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable");
      }
      await navigator.clipboard.writeText(text);
      toast.success("WhatsApp message copied to clipboard");
    } catch {
      toast.error("Clipboard access was blocked. Select and copy the message manually.");
    }
  };

  const updateCampaignStatusSafely = async (
    campaignId: string,
    status: MarketingCampaign["status"],
  ) => {
    try {
      await updateCampaignStatus(campaignId, status);
      toast.success("Campaign status updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update campaign status.");
    }
  };

  const exportAsset = async (format: "status" | "square" | "poster" | "svg") => {
    if (!displayed) return;
    const slug = displayed.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (format === "svg") {
      downloadTextFile(
        buildPosterSvg(displayed, activeBusiness.name),
        `${slug}-poster.svg`,
        "image/svg+xml",
      );
      toast.success("SVG poster downloaded");
      return;
    }
    setExportingPng(format);
    try {
      const blob = await renderCampaignPngBlob(
        displayed,
        activeBusiness.name,
        eligibleProducts,
        format,
        format !== "square" ? qrClaimUrl : undefined,
        currencySymbol,
      );
      downloadBlob(blob, `${slug}-${format}.png`);
      toast.success(`Downloaded ${format} PNG card`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "PNG export failed.");
    } finally {
      setExportingPng(null);
    }
  };

  const addCustomers = () => {
    const { recipients: parsed, errors } = parseWhatsAppRecipients(customerInput);
    if (errors.length) toast.error(errors[0]!);
    if (parsed.length === 0) return;

    const merged = [...recipients];
    for (const r of parsed) {
      if (!merged.some((x) => x.id === r.id)) merged.push(r);
    }
    setRecipients(merged);
    setCustomerInput("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(merged));
    } catch {
      // Ignore storage quota errors
    }
    toast.success(`Added ${parsed.length} neighborhood contact(s)`);
  };

  const sendToRecipient = (recipient?: WhatsAppRecipient) => {
    const message = editableWaText.trim() || displayed?.whatsappMessage || "";
    if (!message) {
      toast.error("Generate or type a WhatsApp offer message first.");
      return;
    }
    const dispatch = manualClickToChatAdapter.prepareSend(message, recipient?.phone);
    if (dispatch.shareUrl) {
      window.open(dispatch.shareUrl, "_blank", "noopener,noreferrer");
    }
    if (recipient) {
      setSentIds((prev) => (prev.includes(recipient.id) ? prev : [...prev, recipient.id]));
      toast.success(`Opened WhatsApp chat for ${recipient.name}`);
    } else {
      toast.success("Opened WhatsApp share — pick your neighborhood group or broadcast list");
    }
  };

  const featuredCampaignProducts: Product[] = displayed
    ? eligibleProducts.filter((p) => displayed.productIds.includes(p.id))
    : [];

  return (
    <div>
      <PageHead title="Promotion studio">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="rounded-xl" onClick={selectNearExpiryPreset}>
            <Sparkles size={15} /> Rescue near-expiry
          </Button>
          <Button variant="outline" className="rounded-xl" onClick={selectExcessStockPreset}>
            Clear excess stock
          </Button>
          <Button className="rounded-xl" disabled={generating} onClick={() => void generate()}>
            <WandSparkles size={16} /> {generating ? "Generating…" : "Generate AI campaign"}
          </Button>
        </div>
      </PageHead>

      <div className="grid gap-5 lg:grid-cols-[.95fr_1.05fr]">
        <Card className="border-border/80 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-brand-ink">Build a hyperlocal offer</h2>
              <p className="mt-1 max-w-lg text-xs leading-5 text-muted-foreground">
                Choose live, in-date stock. GROZI keeps the copy, prices, and expiry context
                grounded in this selection.
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-brand-mint px-2.5 py-1 text-[10px] font-bold text-brand-green">
              No API fee
            </span>
          </div>

          <div className="mt-5 rounded-2xl border border-border/70 bg-muted/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <Label className="block text-sm">Offer products</Label>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {effectiveSelectedIds.length} selected · only in-date stock is shown
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-[11px]"
                onClick={() => {
                  setHasConfiguredSelection(false);
                  setSelectedIds([]);
                  setProductQuery("");
                }}
              >
                Reset
              </Button>
            </div>
            <div className="relative mt-3">
              <Search
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={productQuery}
                onChange={(event) => setProductQuery(event.target.value)}
                placeholder="Find a product to add"
                aria-label="Find an in-date product"
                className="h-9 bg-background pl-9 text-xs"
              />
            </div>
            <div className="mt-3 grid max-h-52 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredEligibleProducts.map((p) => {
                const selected = effectiveSelectedIds.includes(p.id);
                const expDays = getExpiryDays(p.expiryDate);
                return (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => toggleProduct(p.id)}
                    aria-pressed={selected}
                    className={`flex min-w-0 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-transparent bg-background text-muted-foreground hover:border-primary/25 hover:bg-brand-soft"
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      {p.icon} {p.name}
                    </span>
                    <span className="shrink-0 text-[10px] opacity-85">
                      {currency(p.price, settings.currencyCode)}
                      {expDays !== null && expDays <= 7 ? ` · ${expDays}d` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
            {filteredEligibleProducts.length === 0 && (
              <p className="py-5 text-center text-xs text-muted-foreground">
                No in-date products match that search.
              </p>
            )}
          </div>

          <div className="mt-5 rounded-2xl border border-border/70 p-3.5">
            <div className="flex justify-between text-sm">
              <div>
                <Label>Target discount</Label>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Use the presets above for a data-led starting point.
                </p>
              </div>
              <b className="rounded-full bg-brand-soft px-2.5 py-1 text-primary">{discount}%</b>
            </div>
            <Slider
              className="mt-5"
              value={[discount]}
              onValueChange={([value]) => setDiscount(value ?? 20)}
              min={5}
              max={50}
              step={5}
            />
          </div>

          <div className="mt-5">
            <div className="mb-3 flex items-baseline justify-between">
              <Label className="text-sm">Campaign details</Label>
              <span className="text-[11px] text-muted-foreground">
                Used in the generated copy and QR display
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="promo-obj">Objective</Label>
                <select
                  id="promo-obj"
                  name="objective"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option>Move near-expiry stock</option>
                  <option>Clear slow-moving items</option>
                  <option>Increase neighborhood footfall</option>
                  <option>Reward regular customers</option>
                </select>
              </div>
              <div>
                <Label htmlFor="promo-lang">Language</Label>
                <select
                  id="promo-lang"
                  name="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option>English</option>
                  <option>Hindi</option>
                  <option>Marathi</option>
                  <option>Tamil</option>
                  <option>Telugu</option>
                  <option>Bengali</option>
                  <option>Gujarati</option>
                </select>
              </div>
              <div>
                <Label htmlFor="promo-channel">Primary channel</Label>
                <select
                  id="promo-channel"
                  name="channel"
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option>WhatsApp</option>
                  <option>In-store display</option>
                  <option>Social media</option>
                </select>
              </div>
              <div>
                <Label htmlFor="promo-days">Duration (days)</Label>
                <Input
                  id="promo-days"
                  type="number"
                  min={1}
                  max={30}
                  value={durationDays}
                  onChange={(e) =>
                    setDurationDays(Math.min(30, Math.max(1, Number(e.target.value) || 2)))
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="promo-aud">Target audience</Label>
                <Input
                  id="promo-aud"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="store-wa">Store WhatsApp # (for QR poster)</Label>
                <Input
                  id="store-wa"
                  value={storeWaPhone}
                  onChange={(e) => setStoreWaPhone(e.target.value)}
                  placeholder="+91 98200 12345"
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          <Button className="mt-5 w-full" disabled={generating} onClick={() => void generate()}>
            <WandSparkles size={16} />{" "}
            {generating ? "Crafting localized copy…" : "Generate & save campaign"}
          </Button>
          {generationMode && (
            <p
              role="status"
              className="mt-2 text-center text-xs font-semibold text-muted-foreground"
            >
              {generationMode === "ai"
                ? "AI copy generated · numbers remain grounded in your inventory"
                : "Local template copy · AI unavailable or not configured"}
            </p>
          )}
        </Card>

        <motion.div animate={{ scale: generating ? 0.99 : 1 }} className="space-y-4">
          {displayed ? (
            <Card className="overflow-hidden border-0 bg-[linear-gradient(135deg,#8064d9,#6850bd)] p-0 text-white shadow-[0_18px_45px_rgba(104,80,189,.25)]">
              <div className="border-b border-white/10 bg-black/5 px-4 py-2.5 sm:px-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-bold uppercase tracking-[.16em] text-white/70">
                    Campaign preview
                  </span>
                  <span className="text-[11px] text-white/70">Saved copy stays editable below</span>
                </div>
              </div>
              <div className="p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="max-w-[65%] truncate rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase">
                    {activeBusiness.name}
                  </span>
                  <span className="rounded-full bg-[#e5f8ed] px-3 py-1 text-xs font-extrabold text-[#25734a]">
                    {displayed.discountPercentage}% OFF · {displayed.language}
                  </span>
                </div>
                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/75">
                    {displayed.title}
                  </p>
                  <h2 className="display-font mt-1.5 max-w-md text-3xl font-extrabold leading-tight">
                    {displayed.headline}
                  </h2>
                  <p className="mt-2.5 max-w-md text-sm leading-6 text-white/85">
                    {displayed.description}
                  </p>
                </div>

                <div className="mt-5 rounded-2xl border border-white/10 bg-white/10 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <b className="text-[#e5f8ed]">WhatsApp message</b>
                    <span className="text-white/65">Editable before sending</span>
                  </div>
                  <Textarea
                    aria-label="Editable WhatsApp offer text"
                    value={editableWaText}
                    onChange={(e) => setEditableWaText(e.target.value)}
                    rows={6}
                    className="themed-scroll-on-dark mt-2 resize-y border-white/20 bg-white/10 text-xs leading-5 text-white placeholder:text-white/60"
                  />
                  <p className="mt-2 text-white/85">
                    <b className="text-[#e5f8ed]">In-store shelf sign:</b>{" "}
                    {displayed.instoreDisplayText}
                  </p>
                </div>

                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <Button size="sm" variant="secondary" onClick={() => sendToRecipient()}>
                    <MessageCircle size={14} /> Share on WhatsApp
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void copyMessage(editableWaText)}
                  >
                    <Copy size={14} /> Copy text
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                    onClick={() => setDisplayOpen(true)}
                  >
                    <QrCode size={14} /> Print in-store QR display
                  </Button>
                </div>

                <div className="mt-5 border-t border-white/15 pt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[.12em] text-white/65">
                      Export ready-to-use artwork
                    </span>
                    <span className="text-[11px] text-white/55">PNG or SVG</span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={exportingPng !== null}
                      className="h-auto min-h-9 min-w-0 justify-start whitespace-normal break-words bg-white/10 px-3 py-2 text-left text-xs leading-tight text-white hover:bg-white/20 hover:text-white"
                      onClick={() => void exportAsset("status")}
                    >
                      <Download size={13} />{" "}
                      {exportingPng === "status" ? "Rendering…" : "WhatsApp Status PNG"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={exportingPng !== null}
                      className="h-auto min-h-9 min-w-0 justify-start whitespace-normal break-words bg-white/10 px-3 py-2 text-left text-xs leading-tight text-white hover:bg-white/20 hover:text-white"
                      onClick={() => void exportAsset("square")}
                    >
                      <Download size={13} />{" "}
                      {exportingPng === "square" ? "Rendering…" : "Square Post PNG"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={exportingPng !== null}
                      className="h-auto min-h-9 min-w-0 justify-start whitespace-normal break-words bg-white/10 px-3 py-2 text-left text-xs leading-tight text-white hover:bg-white/20 hover:text-white"
                      onClick={() => void exportAsset("poster")}
                    >
                      <Download size={13} />{" "}
                      {exportingPng === "poster" ? "Rendering…" : "In-Store Poster PNG"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-auto min-h-9 min-w-0 justify-start whitespace-normal break-words bg-white/10 px-3 py-2 text-left text-xs leading-tight text-white hover:bg-white/20 hover:text-white"
                      onClick={() => void exportAsset("svg")}
                    >
                      <Download size={13} /> SVG
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ) : (
            <Empty text="Generate a campaign to preview promotional copy and posters." />
          )}

          {/* Free Neighborhood Customer Quick-Send Directory */}
          <Card>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users size={17} className="text-primary" />
                <h2 className="font-bold text-brand-ink">
                  Neighborhood regulars (free 1-click WhatsApp)
                </h2>
              </div>
              <span className="text-[11px] text-muted-foreground">{recipients.length} saved</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Add opted-in local customers (<code className="text-[11px]">Name, Phone</code>) to
              open prefilled chats without any paid WhatsApp Business API fees.
            </p>
            <div className="mt-3 flex gap-2">
              <Textarea
                rows={2}
                value={customerInput}
                onChange={(e) => setCustomerInput(e.target.value)}
                placeholder={"Asha Sharma, 9820012345\nRohan Verma, 9811122334"}
                aria-label="Add neighborhood WhatsApp contacts"
                className="text-xs"
              />
              <Button type="button" variant="outline" className="shrink-0" onClick={addCustomers}>
                Add
              </Button>
            </div>
            {recipients.length > 0 && (
              <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto">
                {recipients.map((r) => {
                  const sent = sentIds.includes(r.id);
                  return (
                    <div
                      key={r.id}
                      className="flex items-center justify-between rounded-lg border border-border/70 px-3 py-1.5 text-xs"
                    >
                      <span>
                        <b className="text-brand-ink">{r.name}</b>{" "}
                        <span className="text-muted-foreground">{r.phone}</span>
                      </span>
                      <Button
                        size="sm"
                        variant={sent ? "secondary" : "outline"}
                        className="h-7 gap-1 px-2.5 text-[11px]"
                        onClick={() => sendToRecipient(r)}
                      >
                        {sent ? <Check size={12} /> : <ExternalLink size={12} />}
                        {sent ? "Opened" : "Send on WhatsApp"}
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </motion.div>
      </div>

      <Card className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-brand-ink">Campaign history</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Free Click-to-Chat mode (`wa.me`) opens WhatsApp for manual send; no automated
              background blast is claimed. Official WhatsApp Business Cloud API adapter can be
              enabled anytime.
            </p>
          </div>
          <Button asChild size="sm" variant="outline">
            <a href={buildWhatsAppClickToChatUrl(editableWaText)} target="_blank" rel="noreferrer">
              <ExternalLink size={14} /> Open WhatsApp share
            </a>
          </Button>
        </div>
        <div className="mt-3 space-y-2.5">
          {campaigns.length === 0 ? (
            <Empty text="No campaigns saved yet." />
          ) : (
            campaigns.map((camp) => (
              <div
                key={camp.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 p-4"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveCampaign(camp);
                    setEditableWaText(camp.whatsappMessage);
                  }}
                  className="text-left"
                >
                  <b className="block text-sm text-brand-ink">{camp.title}</b>
                  <span className="text-xs text-muted-foreground">
                    {camp.channel} · {camp.language} · Est. rescue{" "}
                    {currency(camp.estimatedRescueValue, settings.currencyCode)}
                  </span>
                </button>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Status for ${camp.title}`}
                    value={camp.status}
                    onChange={(e) =>
                      void updateCampaignStatusSafely(
                        camp.id,
                        e.target.value as MarketingCampaign["status"],
                      )
                    }
                    className="h-8 rounded-full bg-brand-mint px-3 text-xs font-bold text-brand-green"
                  >
                    <option value="draft">Draft</option>
                    <option value="ready">Ready</option>
                    <option value="active">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Printable In-Store Counter / Shelf Display with Scannable WhatsApp QR Code */}
      <Dialog open={displayOpen} onOpenChange={setDisplayOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Printable in-store shelf &amp; counter display</DialogTitle>
          </DialogHeader>
          {displayed && (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-primary/30 bg-white p-6 text-center text-brand-ink shadow-card">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
                  {activeBusiness.name}
                </p>
                <div className="mt-2 inline-block rounded-full bg-brand-mint px-4 py-1 text-sm font-extrabold text-brand-green">
                  {displayed.discountPercentage}% OFF TODAY
                </div>
                <h3 className="display-font mt-3 text-2xl font-extrabold">
                  {displayed.posterHeadline || displayed.headline}
                </h3>
                <p className="mt-1 text-xs text-muted-foreground">{displayed.instoreDisplayText}</p>

                {featuredCampaignProducts.length > 0 && (
                  <div className="mt-4 space-y-1.5 rounded-xl bg-brand-soft/50 p-3 text-left text-xs">
                    {featuredCampaignProducts.slice(0, 4).map((p) => (
                      <div key={p.id} className="flex justify-between">
                        <span className="font-semibold">
                          {p.icon} {p.name}
                        </span>
                        <span>
                          <s className="mr-1.5 text-muted-foreground">
                            {currency(p.price, settings.currencyCode)}
                          </s>
                          <b className="text-brand-green">
                            {currency(
                              p.price * (1 - displayed.discountPercentage / 100),
                              settings.currencyCode,
                            )}
                          </b>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex flex-col items-center justify-center gap-2 border-t border-border pt-4">
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt={`QR code to reserve ${displayed.title} on WhatsApp`}
                      width={180}
                      height={180}
                      className="rounded-xl border border-border p-2"
                    />
                  )}
                  <p className="text-xs font-bold text-brand-ink">
                    Scan to reserve or order on WhatsApp
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Valid for {displayed.durationDays} day(s) while fresh in-date stock lasts
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => void exportAsset("poster")}
                >
                  <Download size={15} /> Download PNG
                </Button>
                <Button className="flex-1" onClick={() => window.print()}>
                  <Printer size={15} /> Print shelf sign
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AnalyticsPage() {
  const { products, sales, expiryRisks, deadStock, campaigns, settings } = useWorkspace();
  const [rangeDays, setRangeDays] = useState<7 | 30 | 90>(30);
  const [saleOpen, setSaleOpen] = useState(false);

  const filteredSales = useMemo(() => {
    const cutoff = Date.now() - rangeDays * 86_400_000;
    return sales.filter((s) => new Date(s.soldAt).getTime() >= cutoff);
  }, [sales, rangeDays]);

  const totals = useMemo(() => {
    const revenue = filteredSales.reduce((s, x) => s + x.totalAmount, 0);
    const cogs = filteredSales.reduce((s, x) => s + x.totalCogs, 0);
    const grossProfit = revenue - cogs;
    const avgInventoryCost = Math.max(
      1,
      products.reduce((s, p) => s + p.stock * p.cost, 0),
    );
    const turnover = +(cogs / avgInventoryCost).toFixed(1);
    const wasteLoss = expiryRisks
      .filter((e) => !e.canSellOrPromote)
      .reduce((s, e) => s + e.purchaseValueAtRisk, 0);
    return { revenue, cogs, grossProfit, turnover, wasteLoss };
  }, [filteredSales, products, expiryRisks]);

  const dailySeries = useMemo(() => {
    const map = new Map<string, { day: string; revenue: number; profit: number }>();
    for (const s of [...filteredSales].reverse()) {
      const key = s.soldAt.slice(0, 10);
      const label = s.soldAt.slice(5, 10);
      const cur = map.get(key) ?? { day: label, revenue: 0, profit: 0 };
      cur.revenue = +(cur.revenue + s.totalAmount).toFixed(2);
      cur.profit = +(cur.profit + s.grossProfit).toFixed(2);
      map.set(key, cur);
    }
    return [...map.values()].slice(-14);
  }, [filteredSales]);

  const topSellers = useMemo(() => {
    const byProd = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const s of filteredSales) {
      for (const item of s.items) {
        const cur = byProd.get(item.productName) ?? { name: item.productName, qty: 0, revenue: 0 };
        cur.qty += item.quantity;
        cur.revenue = +(cur.revenue + item.lineTotal).toFixed(2);
        byProd.set(item.productName, cur);
      }
    }
    return [...byProd.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [filteredSales]);

  const latestCampaign = campaigns[0];

  return (
    <div>
      <PageHead title="Sales analytics">
        <div className="flex flex-wrap gap-2">
          {([7, 30, 90] as const).map((d) => (
            <Button
              key={d}
              size="sm"
              variant={rangeDays === d ? "secondary" : "outline"}
              className="rounded-xl"
              onClick={() => setRangeDays(d)}
            >
              <CalendarDays size={15} /> {d} days
            </Button>
          ))}
          <Button className="rounded-xl" onClick={() => setSaleOpen(true)}>
            <ReceiptText size={16} /> Record sale
          </Button>
        </div>
      </PageHead>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [
            "Revenue",
            currency(totals.revenue, settings.currencyCode),
            `${filteredSales.length} recorded transactions`,
          ],
          [
            "Gross profit",
            currency(totals.grossProfit, settings.currencyCode),
            `COGS ${currency(totals.cogs, settings.currencyCode)}`,
          ],
          ["Inventory turnover", `${totals.turnover}x`, `Over ${rangeDays}-day window`],
          [
            "Expired loss risk",
            currency(totals.wasteLoss, settings.currencyCode),
            `${deadStock.length} slow-moving SKU(s)`,
          ],
        ].map(([name, value, trend]) => (
          <Card key={name} className="p-4">
            <p className="text-xs text-muted-foreground">{name}</p>
            <p className="mt-2 text-2xl font-extrabold text-brand-ink">{value}</p>
            <p className="mt-1 text-xs text-brand-green">↗ {trend}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-5">
        <h2 className="font-bold text-brand-ink">Revenue &amp; gross profit trend</h2>
        <div className="mt-4 h-64">
          {dailySeries.length === 0 ? (
            <Empty text="Record a sale to populate revenue and profit trends." />
          ) : (
            <ResponsiveChart>
              <BarChart data={dailySeries}>
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                <YAxis hide />
                <Tooltip {...chartTooltip} />
                <Bar dataKey="revenue" name="Revenue" fill="#8064d9" radius={[7, 7, 0, 0]} />
                <Bar dataKey="profit" name="Gross profit" fill="#49b978" radius={[7, 7, 0, 0]} />
              </BarChart>
            </ResponsiveChart>
          )}
        </div>
      </Card>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Card>
          <h2 className="font-bold text-brand-ink">Top sellers</h2>
          {topSellers.length === 0 ? (
            <p className="mt-4 text-xs text-muted-foreground">No sales recorded in this period.</p>
          ) : (
            topSellers.map((item, index) => (
              <div key={item.name} className="mt-4 flex items-center gap-3">
                <span className="grid size-7 place-items-center rounded-full bg-brand-soft text-xs font-bold text-primary">
                  {index + 1}
                </span>
                <span className="flex-1 text-sm font-medium">
                  {item.name}{" "}
                  <span className="text-xs text-muted-foreground">({item.qty} sold)</span>
                </span>
                <b className="text-sm">{currency(item.revenue, settings.currencyCode)}</b>
              </div>
            ))
          )}
        </Card>

        <Card>
          <h2 className="font-bold text-brand-ink">Promotion &amp; rescue outlook</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {latestCampaign
              ? `“${latestCampaign.title}” is projected to recover an estimated ${currency(latestCampaign.estimatedRescueValue, settings.currencyCode)} across ${latestCampaign.productIds.length} product(s).`
              : "Create a campaign in Promotion Studio to track rescue projections."}
          </p>
          <Progress className="mt-5" value={latestCampaign?.projectedSellThroughPct ?? 0} />
          <p className="mt-2 text-xs text-muted-foreground">
            {latestCampaign?.projectedSellThroughPct ?? 0}% estimated sell-through (projection)
          </p>
        </Card>
      </div>

      <RecordSaleDialog open={saleOpen} onOpenChange={setSaleOpen} />
    </div>
  );
}
