import { describe, expect, it } from "vitest";
import { initialProducts } from "@/lib/grozi-data";
import {
  buildGroundedWhatsAppOfferText,
  buildStoreClaimQrUrl,
  buildWhatsAppClickToChatUrl,
  generateWhatsAppQrSvg,
  manualClickToChatAdapter,
  normalizeWhatsAppPhone,
  parseWhatsAppRecipients,
} from "@/lib/whatsapp";

describe("GROZI Free WhatsApp & In-Store QR integration", () => {
  it("normalizes 10-digit local and international phone numbers safely", () => {
    expect(normalizeWhatsAppPhone("98200 12345")).toEqual({
      valid: true,
      digits: "919820012345",
      e164: "+919820012345",
    });
    expect(normalizeWhatsAppPhone("+1 (415) 555-0104")).toEqual({
      valid: true,
      digits: "14155550104",
      e164: "+14155550104",
    });
    expect(normalizeWhatsAppPhone("123")).toEqual({ valid: false, digits: "123", e164: "" });
  });

  it("builds click-to-chat URLs for both group broadcast and direct customer sends", () => {
    const groupUrl = buildWhatsAppClickToChatUrl("Fresh 20% off today!");
    expect(groupUrl).toBe("https://wa.me/?text=Fresh%2020%25%20off%20today!");

    const directUrl = buildWhatsAppClickToChatUrl("Fresh 20% off today!", "9820012345");
    expect(directUrl).toBe("https://wa.me/919820012345?text=Fresh%2020%25%20off%20today!");

    const result = manualClickToChatAdapter.prepareSend("Offer", "9820012345");
    expect(result.deliveredAutomatically).toBe(false);
    expect(result.mode).toBe("manual_click_to_chat");
  });

  it("parses neighborhood customer lists and reports malformed lines", () => {
    const parsed = parseWhatsAppRecipients(
      "Asha, 9820012345\nBad User, 123\nRohan, +1 415 555 0199",
    );
    expect(parsed.recipients).toHaveLength(2);
    expect(parsed.recipients[0]?.phone).toBe("+919820012345");
    expect(parsed.errors).toHaveLength(1);
  });

  it("generates grounded WhatsApp rescue copy and offline scannable QR SVG", async () => {
    const cabbage = initialProducts[1]!; // Cabbage - Red (₹23)
    const text = buildGroundedWhatsAppOfferText(
      "Annapurna Kirana & Fresh Mart",
      [cabbage],
      20,
      2,
      "₹",
    );
    expect(text).toContain("Annapurna Kirana & Fresh Mart");
    expect(text).toContain("Cabbage - Red");
    expect(text).toContain("₹18.40");
    expect(text).not.toContain("*");

    const claimUrl = buildStoreClaimQrUrl(
      "9845023190",
      "Annapurna Kirana & Fresh Mart",
      "Fresh Rescue",
    );
    expect(claimUrl).toContain("https://wa.me/919845023190?text=");

    const svg = await generateWhatsAppQrSvg(claimUrl);
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
  });
});
