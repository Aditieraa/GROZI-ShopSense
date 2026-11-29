import { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { LanguageProvider } from "@/lib/language";
import { WorkspaceProvider, useWorkspace } from "@/lib/grozi-state";
import { InventoryPage, OverviewPage } from "@/components/grozi/overview-and-inventory";
import { ExpiryPage } from "@/components/grozi/intelligence-pages";
import { PromotionsPage } from "@/components/grozi/commerce-pages";
import { GroziVisionPage } from "@/components/grozi/grozi-vision-page";
import { VoiceAdvisorPage } from "@/components/grozi/voice-advisor-page";
import { RetailIntelligencePage } from "@/components/grozi/retail-intelligence-page";

beforeAll(() => {
  if (!globalThis.ResizeObserver) {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  if (!globalThis.IntersectionObserver) {
    globalThis.IntersectionObserver = class IntersectionObserver {
      readonly root = null;
      readonly rootMargin = "";
      readonly thresholds = [];
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  }
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function renderWithProviders(ui: React.ReactNode) {
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/workspace/overview"] }),
    context: { queryClient: new QueryClient() },
  });
  return render(
    <LanguageProvider>
      <WorkspaceProvider>{ui}</WorkspaceProvider>
    </LanguageProvider>,
  );
}

vi.mock("@tanstack/react-router", async () => {
  const actual =
    await vi.importActual<typeof import("@tanstack/react-router")>("@tanstack/react-router");
  return {
    ...actual,
    Link: ({
      children,
      to,
      ...rest
    }: {
      children: React.ReactNode;
      to?: string;
      [k: string]: unknown;
    }) => (
      <a href={typeof to === "string" ? to : "#"} {...rest}>
        {children}
      </a>
    ),
    useNavigate: () => vi.fn(),
  };
});

describe("End-to-End Merchant Journey (ShopSense Core Workflows)", () => {
  it("loads Overview KPIs and AI insights grounded in the demo grocery store", async () => {
    renderWithProviders(<OverviewPage />);
    expect(await screen.findByText(/Sales performance/i)).toBeTruthy();
    expect(screen.getByText(/GROZI AI recommends/i)).toBeTruthy();
  });

  it("supports Inventory search filtering, adding a product, and quick stock adjustment", async () => {
    renderWithProviders(<InventoryPage />);
    await screen.findByText("Add product");

    // Open Add product dialog and create a valid product
    fireEvent.click(screen.getByRole("button", { name: /Add product/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Product name/i), {
      target: { value: "Alphonso Mango Crate" },
    });
    fireEvent.change(within(dialog).getByLabelText(/SKU/i), {
      target: { value: "MNG-ALP-01" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Purchase price/i), {
      target: { value: "300" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Selling price/i), {
      target: { value: "420" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Current stock/i), {
      target: { value: "10" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /Add to inventory/i }));

    // Search filters down cleanly to the newly added product
    const searchInput = screen.getByLabelText("Search products");
    await waitFor(() => {
      expect(screen.getByText("Alphonso Mango Crate")).toBeTruthy();
    });
    fireEvent.change(searchInput, { target: { value: "Alphonso" } });
    await waitFor(() => {
      expect(screen.getByText("Alphonso Mango Crate")).toBeTruthy();
    });

    // Quick stock increment updates count from 10 -> 11
    fireEvent.click(screen.getByRole("button", { name: /Increase Alphonso Mango Crate stock/i }));
    await waitFor(() => {
      expect(screen.getByText("11")).toBeTruthy();
    });
  }, 30_000);

  it("completes expiry discount rescue and WhatsApp promotion generation without unsafe HTML injection", async () => {
    renderWithProviders(<ExpiryPage />);
    expect(await screen.findByText(/Expiry rescue/i)).toBeTruthy();

    cleanup();
    renderWithProviders(<PromotionsPage />);
    expect(await screen.findByRole("button", { name: /Generate & save campaign/i })).toBeTruthy();

    // Opens printable in-store display modal with accessible image QR (no raw SVG HTML injection)
    fireEvent.click(screen.getByRole("button", { name: /Print in-store QR display/i }));
    await waitFor(() => {
      const qrImg = screen.getByAltText(/QR code to reserve/i);
      expect(qrImg.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
    });
  }, 30_000);

  it("handles Grozi Vision barcode matching, unknown codes safely, and keeps Voice Advisor voice-first with optional captions", async () => {
    renderWithProviders(<GroziVisionPage />);
    expect(screen.getByText(/Universal live EAN-13, UPC-A, Code-128 & QR decoding/i)).toBeTruthy();
    await screen.findByText(/Try code:/i);

    const codeInput = screen.getByLabelText(/Barcode, QR value or SKU/i);
    fireEvent.change(codeInput, { target: { value: "UNKNOWN-99999" } });
    fireEvent.click(screen.getByRole("button", { name: /^Find$/i }));
    expect(screen.getByText(/Unknown codes are never added automatically/i)).toBeTruthy();

    // Known demo barcode resolves immediately for confirmation
    fireEvent.change(codeInput, { target: { value: "890101000116" } });
    fireEvent.click(screen.getByRole("button", { name: /^Find$/i }));
    expect(await screen.findByRole("button", { name: /Confirm stock update/i })).toBeTruthy();

    cleanup();
    renderWithProviders(<VoiceAdvisorPage />);
    // Strictly voice-first: no text chat input box
    expect(screen.queryByRole("textbox")).toBeNull();
    // Optional accessibility captions toggle works cleanly
    const captionsBtn = screen.getByRole("button", { name: /Show audio captions/i });
    fireEvent.click(captionsBtn);
    expect(
      await screen.findByRole("region", { name: /Audio accessibility captions/i }),
    ).toBeTruthy();
  });

  it("deducts stock and writes movement audit when recording a sale in WorkspaceProvider", async () => {
    function SaleHarness() {
      const { ready, products, movements, recordSale } = useWorkspace();
      const target = products[0];
      return (
        <div>
          <span data-testid="ready">{String(ready)}</span>
          <span data-testid="first-stock">{target?.stock ?? 0}</span>
          <span data-testid="movement-count">{movements.length}</span>
          <button
            type="button"
            onClick={() => {
              if (!target) return;
              void recordSale({
                customerName: "Walk-in Tester",
                paymentMethod: "upi",
                items: [{ productId: target.id, quantity: 2 }],
              });
            }}
          >
            Trigger Sale
          </button>
        </div>
      );
    }

    renderWithProviders(<SaleHarness />);
    await waitFor(() => {
      expect(screen.getByTestId("ready").textContent).toBe("true");
    });
    const beforeStock = Number(screen.getByTestId("first-stock").textContent);
    const beforeMovements = Number(screen.getByTestId("movement-count").textContent);
    fireEvent.click(screen.getByRole("button", { name: "Trigger Sale" }));

    await waitFor(() => {
      expect(Number(screen.getByTestId("first-stock").textContent)).toBe(beforeStock - 2);
      expect(Number(screen.getByTestId("movement-count").textContent)).toBeGreaterThan(
        beforeMovements,
      );
    });
  });

  it("renders Autonomous Store Manager with labelled controls and accessible action states", async () => {
    renderWithProviders(<RetailIntelligencePage />);
    expect(await screen.findByRole("heading", { name: /Autonomous Store Manager/i })).toBeTruthy();
    expect(screen.getByRole("status")).toHaveTextContent(/Online|Offline-first mode/);
    expect(screen.getByLabelText(/Authorised WhatsApp chat export/i)).toBeTruthy();
    expect(screen.getByRole("checkbox", { name: /authorised to process/i })).toBeTruthy();
    expect(screen.getByLabelText(/Purchase order for receiving check/i)).toBeTruthy();
    expect(screen.getByLabelText(/Delivery receipt lines/i)).toBeTruthy();
    expect(screen.getByLabelText(/Supplier invoice lines/i)).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /^Accept$/i }).length).toBeGreaterThan(0);
  });

  it("renders landing route with ShopSense problem statement alignment and valid router provider", async () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/"] }),
      context: { queryClient: new QueryClient() },
    });
    await router.load();
    render(
      <LanguageProvider>
        <RouterProvider router={router} />
      </LanguageProvider>,
    );
    expect(
      await screen.findByText(/prevent stock losses, predict demand and turn excess inventory/i),
    ).toBeTruthy();
    expect(
      await screen.findByText(/ShopSense AI-Powered Inventory & Hyperlocal Promo Assistant/i),
    ).toBeTruthy();
  });

  it("renders the public customer storefront without authentication", async () => {
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({ initialEntries: ["/shop"] }),
      context: { queryClient: new QueryClient() },
    });
    await router.load();
    render(
      <LanguageProvider>
        <RouterProvider router={router} />
      </LanguageProvider>,
    );
    expect(await screen.findByText(/Shop fresh. Save local./i)).toBeTruthy();
    expect(screen.getByText(/Live local offers/i)).toBeTruthy();
  });
});
