import QRCode from "qrcode";
import type { MarketingCampaign, Product } from "@/lib/grozi-data";

export type WhatsAppRecipient = {
  id: string;
  name: string;
  phone: string;
  note?: string | undefined;
  lastSentCampaignId?: string | undefined;
};

export type WhatsAppDispatchResult = {
  mode: "manual_click_to_chat" | "meta_cloud_api";
  deliveredAutomatically: boolean;
  shareUrl?: string | undefined;
  detail: string;
};

export interface WhatsAppDispatchAdapter {
  readonly mode: "manual_click_to_chat" | "meta_cloud_api";
  prepareSend(message: string, recipientPhone?: string): WhatsAppDispatchResult;
}

/** Strips non-digits and normalizes phone numbers for wa.me links (defaults to +91 for 10-digit numbers). */
export function normalizeWhatsAppPhone(
  rawPhone: string,
  defaultCountryCode = "91",
): { valid: boolean; digits: string; e164: string } {
  const cleaned = rawPhone.replace(/[^\d]/g, "").replace(/^0+/, "");
  if (!cleaned) return { valid: false, digits: "", e164: "" };
  const digits = cleaned.length === 10 ? `${defaultCountryCode}${cleaned}` : cleaned;
  const valid = digits.length >= 10 && digits.length <= 15;
  return { valid, digits, e164: valid ? `+${digits}` : "" };
}

/**
 * Builds a 100% free WhatsApp Click-to-Chat URL (`https://wa.me/...`).
 * - With `recipientPhone`: opens a prefilled chat with that customer.
 * - Without `recipientPhone`: opens WhatsApp share picker so the merchant can forward to Neighborhood Groups or Broadcast Lists.
 */
export function buildWhatsAppClickToChatUrl(message: string, recipientPhone?: string): string {
  const encoded = encodeURIComponent(message.trim());
  if (recipientPhone) {
    const { valid, digits } = normalizeWhatsAppPhone(recipientPhone);
    if (valid) return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

/** Builds the customer scan-to-claim link embedded in printable In-Store Display QR codes. */
export function buildStoreClaimQrUrl(
  storePhone: string | undefined,
  businessName: string,
  campaignTitle: string,
): string {
  const claimText = `Hi ${businessName}! I saw your "${campaignTitle}" in-store offer and would like to claim/reserve it.`;
  return buildWhatsAppClickToChatUrl(claimText, storePhone);
}

export const manualClickToChatAdapter: WhatsAppDispatchAdapter = {
  mode: "manual_click_to_chat",
  prepareSend(message, recipientPhone) {
    const shareUrl = buildWhatsAppClickToChatUrl(message, recipientPhone);
    return {
      mode: "manual_click_to_chat",
      deliveredAutomatically: false,
      shareUrl,
      detail: recipientPhone
        ? "Opened prefilled WhatsApp chat for manual confirmation & send."
        : "Opened WhatsApp share picker for neighborhood group or broadcast list.",
    };
  },
};

/** Parses quick customer lists pasted as `Name, Phone` lines or CSV for 1-click neighborhood sends. */
export function parseWhatsAppRecipients(raw: string): {
  recipients: WhatsAppRecipient[];
  errors: string[];
} {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const recipients: WhatsAppRecipient[] = [];
  const errors: string[] = [];

  lines.forEach((line, idx) => {
    const parts = line.split(/[,\t;]+/).map((p) => p.trim());
    const name = parts.length >= 2 ? parts[0]! : `Customer ${idx + 1}`;
    const phoneRaw = parts.length >= 2 ? parts[1]! : parts[0]!;
    const norm = normalizeWhatsAppPhone(phoneRaw);
    if (!norm.valid) {
      errors.push(`Line ${idx + 1}: "${phoneRaw}" is not a valid 10–15 digit phone number.`);
    } else {
      recipients.push({
        id: `wa-${norm.digits}`,
        name,
        phone: norm.e164,
      });
    }
  });

  return { recipients, errors };
}

export function buildGroundedWhatsAppOfferText(
  businessName: string,
  products: Product[],
  discountPercent: number,
  durationDays: number,
  currencySymbol = "₹",
): string {
  const lines = products.slice(0, 5).map((p) => {
    const offerPrice = (p.price * (1 - discountPercent / 100)).toFixed(2);
    return `• ${p.icon} ${p.name}: ${currencySymbol}${offerPrice}/${p.unit} (was ${currencySymbol}${p.price.toFixed(2)} · ${p.stock} left)`;
  });
  return [
    `${businessName} — Fresh Neighborhood Offer (${discountPercent}% OFF)`,
    "",
    ...lines,
    "",
    `Valid for ${durationDays} day(s) while in-date stock lasts.`,
    "Reply here to reserve your basket or drop by the store!",
  ].join("\n");
}

/** Generates a crisp offline SVG QR code for printable in-store displays (zero external APIs). */
export async function generateWhatsAppQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 1,
    width: 180,
    color: { dark: "#271c47", light: "#ffffff" },
  });
}

/** Generates a QR data URL suitable for embedding inside <canvas> PNG poster exports. */
export async function generateWhatsAppQrDataUrl(url: string): Promise<string> {
  return QRCode.toDataURL(url, {
    margin: 1,
    width: 240,
    color: { dark: "#271c47", light: "#ffffff" },
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let lineCount = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i]!;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines) return curY;
      line = words[i]!;
    } else {
      line = testLine;
    }
  }
  if (line && lineCount < maxLines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

/**
 * Renders a downloadable high-resolution PNG card entirely on the client via HTML5 Canvas (₹0 cost):
 * - `status`: 1080x1920 WhatsApp Status vertical story card
 * - `square`: 1080x1080 WhatsApp Group / Social square promo card
 * - `poster`: 1200x1600 Printable In-Store Shelf Display with scannable WhatsApp QR code
 */
export async function renderCampaignPngBlob(
  campaign: MarketingCampaign,
  businessName: string,
  products: Product[],
  format: "status" | "square" | "poster",
  qrUrl?: string,
  currencySymbol = "₹",
): Promise<Blob> {
  const width = format === "poster" ? 1200 : 1080;
  const height = format === "status" ? 1920 : format === "square" ? 1080 : 1600;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  // Lavender-to-deep-violet GROZI brand gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#8064d9");
  grad.addColorStop(1, "#553ca6");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Soft decorative circles
  ctx.fillStyle = "rgba(255,255,255,0.07)";
  ctx.beginPath();
  ctx.arc(width - 120, 180, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(140, height - 140, 220, 0, Math.PI * 2);
  ctx.fill();

  const pad = 76;

  // Top Store Pill & Discount Pill
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.roundRect(
    pad,
    pad,
    Math.min(540, ctx.measureText(businessName.toUpperCase()).width + 260),
    64,
    32,
  );
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 26px sans-serif";
  ctx.fillText(businessName.toUpperCase().slice(0, 28), pad + 28, pad + 42);

  const badgeText = `${campaign.discountPercentage}% OFF`;
  const badgeW = 210;
  ctx.fillStyle = "#e5f8ed";
  ctx.beginPath();
  ctx.roundRect(width - pad - badgeW, pad, badgeW, 64, 32);
  ctx.fill();
  ctx.fillStyle = "#216e43";
  ctx.font = "800 28px sans-serif";
  ctx.fillText(badgeText, width - pad - badgeW + 38, pad + 43);

  // Headline & Description
  ctx.fillStyle = "rgba(255,255,255,0.78)";
  ctx.font = "700 26px sans-serif";
  ctx.fillText(campaign.objective.toUpperCase(), pad, pad + 145);

  ctx.fillStyle = "#ffffff";
  ctx.font = format === "square" ? "800 58px sans-serif" : "800 68px sans-serif";
  const nextY = wrapCanvasText(
    ctx,
    campaign.headline || campaign.posterHeadline || campaign.title,
    pad,
    pad + 230,
    width - pad * 2,
    format === "square" ? 72 : 82,
    3,
  );

  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "400 30px sans-serif";
  const afterDescY = wrapCanvasText(
    ctx,
    campaign.description,
    pad,
    nextY + 20,
    width - pad * 2,
    42,
    3,
  );

  // Product Offer Card
  const cardTop = Math.max(afterDescY + 34, format === "square" ? 490 : 610);
  const featured = products.filter((p) => campaign.productIds.includes(p.id)).slice(0, 4);
  const shown = featured.length > 0 ? featured : products.slice(0, 3);
  const cardHeight = Math.max(240, shown.length * 76 + 86);

  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.roundRect(pad, cardTop, width - pad * 2, cardHeight, 28);
  ctx.fill();

  ctx.fillStyle = "#e5f8ed";
  ctx.font = "700 22px sans-serif";
  ctx.fillText("TODAY'S FEATURED IN-DATE PICKS", pad + 32, cardTop + 48);

  shown.forEach((p, idx) => {
    const rowY = cardTop + 104 + idx * 72;
    const offer = (p.price * (1 - campaign.discountPercentage / 100)).toFixed(2);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 30px sans-serif";
    ctx.fillText(`${p.icon} ${p.name}`, pad + 32, rowY);

    const priceLabel = `${currencySymbol}${offer}/${p.unit}  (was ${currencySymbol}${p.price.toFixed(2)})`;
    ctx.fillStyle = "#e5f8ed";
    ctx.font = "700 28px sans-serif";
    ctx.fillText(priceLabel, width - pad - 32 - ctx.measureText(priceLabel).width, rowY);
  });

  // QR Code block on In-Store Poster & Status Card
  if (qrUrl) {
    try {
      const qrData = await generateWhatsAppQrDataUrl(qrUrl);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("QR load failed"));
        img.src = qrData;
      });
      const qrBoxY = height - pad - 245;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(pad, qrBoxY, width - pad * 2, 200, 24);
      ctx.fill();
      ctx.drawImage(img, pad + 24, qrBoxY + 20, 160, 160);
      ctx.fillStyle = "#271c47";
      ctx.font = "800 30px sans-serif";
      ctx.fillText("Scan to order on WhatsApp", pad + 210, qrBoxY + 80);
      ctx.fillStyle = "#5c5575";
      ctx.font = "500 24px sans-serif";
      ctx.fillText(
        `Reserve fresh stock · Valid ${campaign.durationDays} day(s)`,
        pad + 210,
        qrBoxY + 128,
      );
    } catch {
      // Non-fatal if QR image fails in headless canvas
    }
  }

  // Footer
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = "600 22px sans-serif";
  ctx.fillText("GROZI · Smart Inventory. Smarter Commerce.", pad, height - 34);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode PNG image."));
    }, "image/png");
  });
}
