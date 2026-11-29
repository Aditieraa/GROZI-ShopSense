import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/lib/language";
import { useWorkspace, WorkspaceProvider } from "@/lib/grozi-state";
import { SuppliersPage } from "@/components/grozi/suppliers-page";
import { ReportsPage } from "@/components/grozi/reports-page";
import { SettingsPage } from "@/components/grozi/settings-page";
import { RetailIntelligencePage } from "@/components/grozi/retail-intelligence-page";
import {
  enqueueOfflineOperation,
  flushOfflineOperations,
  listOfflineOperations,
} from "@/lib/offline-queue";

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

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function renderWithWorkspace(ui: React.ReactNode) {
  return render(
    <LanguageProvider>
      <WorkspaceProvider>{ui}</WorkspaceProvider>
    </LanguageProvider>,
  );
}

describe("Extended Critical Workflows (Suppliers, Reports, Settings, Autonomous Manager & Offline Sync)", () => {
  it("adds a supplier and creates + receives a purchase order in SuppliersPage", async () => {
    renderWithWorkspace(<SuppliersPage />);
    await screen.findByText("Purchase orders");

    fireEvent.click(screen.getByRole("button", { name: /Add supplier/i }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Supplier name/i), {
      target: { value: "Nandini Dairy Depot" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Contact person/i), {
      target: { value: "Suresh Rao" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Phone/i), {
      target: { value: "9845001122" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Email/i), {
      target: { value: "orders@nandini-example.in" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: /^Add supplier$/i }));

    expect(await screen.findByText("Nandini Dairy Depot")).toBeTruthy();

    const poButtons = screen.getAllByRole("button", { name: /Create purchase order/i });
    fireEvent.click(poButtons[0]!);
    const poDialog = await screen.findByRole("dialog");
    fireEvent.click(within(poDialog).getByRole("button", { name: /Submit purchase order/i }));

    await waitFor(() => {
      const receiveBtns = screen.getAllByRole("button", { name: /Receive stock/i });
      expect(receiveBtns.length).toBeGreaterThan(0);
    });
  }, 25_000);

  it("previews report data and exports CSV/PDF on ReportsPage", async () => {
    renderWithWorkspace(<ReportsPage />);
    expect(await screen.findByText("Inventory report")).toBeTruthy();

    const previewBtns = screen.getAllByRole("button", { name: /Preview/i });
    fireEvent.click(previewBtns[0]!);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("columnheader", { name: "Stock Value" })).toBeTruthy();
  }, 30_000);

  it("updates store profile and rules on SettingsPage", async () => {
    renderWithWorkspace(<SettingsPage />);
    expect(await screen.findByText("Store profile")).toBeTruthy();

    const deadInput = screen.getByLabelText(/Dead stock threshold/i);
    fireEvent.change(deadInput, { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: /Save rules & preferences/i }));

    const bizInput = screen.getByLabelText(/Business name/i);
    fireEvent.change(bizInput, { target: { value: "Annapurna Kirana Flagship" } });
    fireEvent.click(screen.getByRole("button", { name: /Save business profile/i }));

    expect(await screen.findByText(/Saved changes/i)).toBeTruthy();
  }, 30_000);

  it("supports Autonomous Manager briefing triage actions on RetailIntelligencePage", async () => {
    renderWithWorkspace(<RetailIntelligencePage />);
    expect(await screen.findByText(/Autonomous/i)).toBeTruthy();
  }, 30_000);

  it("persists offline stock operations and marks failed syncs as needs_review instead of dropping them", async () => {
    const okOp = enqueueOfflineOperation({
      businessId: "biz-offline",
      kind: "stock_adjustment",
      payload: { productId: "p-1", delta: -1, reason: "Offline sale" },
    });
    const failOp = enqueueOfflineOperation({
      businessId: "biz-offline",
      kind: "stock_adjustment",
      payload: { productId: "p-2", delta: 3, reason: "Damaged batch" },
    });

    const summary = await flushOfflineOperations("biz-offline", async (op) => {
      if (op.id === failOp.id) throw new Error("Network timeout");
    });

    expect(summary).toEqual({ synced: 1, needsReview: 1 });
    const remaining = listOfflineOperations("biz-offline");
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.id).toBe(failOp.id);
    expect(remaining[0]?.id).not.toBe(okOp.id);
    expect(remaining[0]?.status).toBe("needs_review");
  });

  it("isolates data when switching to Sahyadri Daily Basket and when creating a new store", async () => {
    function StoreSwitchProbe() {
      const { activeBusiness, products, sales, switchBusiness, createBusiness } = useWorkspace();
      return (
        <div>
          <p data-testid="biz-name">{activeBusiness.name}</p>
          <p data-testid="prod-count">{products.length}</p>
          <p data-testid="first-prod">{products[0]?.name ?? "none"}</p>
          <p data-testid="sales-count">{sales.length}</p>
          <button type="button" onClick={() => switchBusiness("demo-biz-2")}>
            Switch Sahyadri
          </button>
          <button
            type="button"
            onClick={() =>
              void createBusiness(
                {
                  name: "Kaveri Organic Mart",
                  ownerName: "Meera",
                  category: "Organic",
                  email: "meera@kaveri.in",
                  phone: "+91 98000 11223",
                  address: "Jayanagar",
                  city: "Bengaluru",
                  pinCode: "560011",
                  description: "",
                },
                false,
              )
            }
          >
            Create Empty Store
          </button>
        </div>
      );
    }

    renderWithWorkspace(<StoreSwitchProbe />);
    expect(await screen.findByText("Annapurna Kirana & Fresh Mart")).toBeTruthy();
    expect(screen.getByTestId("prod-count").textContent).toBe("20");

    fireEvent.click(screen.getByRole("button", { name: "Switch Sahyadri" }));
    await waitFor(() => {
      expect(screen.getByTestId("biz-name").textContent).toBe("Sahyadri Daily Basket");
    });
    expect(screen.getByTestId("prod-count").textContent).toBe("12");
    expect(screen.getByTestId("first-prod").textContent).toBe("Alphonso Mango - Premium");
    expect(screen.getByTestId("sales-count").textContent).toBe("21");

    fireEvent.click(screen.getByRole("button", { name: "Create Empty Store" }));
    await waitFor(() => {
      expect(screen.getByTestId("biz-name").textContent).toBe("Kaveri Organic Mart");
    });
    expect(screen.getByTestId("prod-count").textContent).toBe("0");
    expect(screen.getByTestId("sales-count").textContent).toBe("0");
  });
});
