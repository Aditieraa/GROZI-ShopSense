import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { groziApi, type BusinessPayload } from "@/lib/grozi-api";
import { useLanguage } from "@/lib/language";
import {
  defaultBusinessSettings,
  getExpiryDays,
  type Activity,
  type BatchDraft,
  type Business,
  type BusinessSettings,
  type ChatMessage,
  type InventoryBatch,
  type MarketingCampaign,
  type NotificationItem,
  type Product,
  type ProductDraft,
  type PurchaseOrder,
  type PurchaseOrderDraft,
  type Sale,
  type SaleDraft,
  type StockMovement,
  type Supplier,
  type UserProfile,
} from "@/lib/grozi-data";
import {
  runStoreIntelligence,
  type DemandForecastResult,
  type DeadStockItem,
  type ExpiryRiskItem,
  type GeneratedInsight,
} from "@/lib/ml-engine";
import { getSupabaseClient } from "@/lib/supabase";
import {
  enqueueOfflineOperation,
  flushOfflineOperations,
  listOfflineOperations,
  type OfflineOperation,
} from "@/lib/offline-queue";

type WorkspaceState = {
  // Auth & Business
  user: UserProfile | null;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  businesses: Business[];
  activeBusiness: Business;
  switchBusiness: (businessId: string) => void;
  createBusiness: (payload: BusinessPayload, seedDemo?: boolean) => Promise<Business>;
  updateBusiness: (payload: Partial<BusinessPayload>) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  signOut: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  seedDemoStore: () => Promise<void>;

  // Core Data
  products: Product[];
  batches: InventoryBatch[];
  suppliers: Supplier[];
  sales: Sale[];
  movements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  campaigns: MarketingCampaign[];
  notifications: NotificationItem[];
  settings: BusinessSettings;
  activities: Activity[];
  chatHistory: ChatMessage[];
  ready: boolean;
  error: string | null;
  offlineStatus: { online: boolean; pending: number; needsReview: number };
  syncOfflineOperations: () => Promise<{ synced: number; needsReview: number }>;

  // ML Intelligence
  horizonDays: 7 | 14 | 30;
  setHorizonDays: (h: 7 | 14 | 30) => void;
  forecasts: DemandForecastResult[];
  expiryRisks: ExpiryRiskItem[];
  deadStock: DeadStockItem[];
  insights: GeneratedInsight[];

  // Actions
  saveProduct: (draft: ProductDraft, id?: string) => Promise<void>;
  bulkImportProducts: (drafts: ProductDraft[]) => Promise<number>;
  deleteProduct: (id: string) => Promise<void>;
  adjustStock: (id: string, delta: number, reason?: string, batchId?: string) => Promise<void>;
  addBatch: (draft: BatchDraft) => Promise<void>;
  uploadProductImage: (file: File) => Promise<string>;
  recordSale: (draft: SaleDraft) => Promise<void>;
  addSupplier: (supplier: Omit<Supplier, "id">) => Promise<void>;
  createPurchaseOrder: (draft: PurchaseOrderDraft) => Promise<PurchaseOrder>;
  receivePurchaseOrder: (poId: string) => Promise<void>;
  saveCampaign: (
    campaign: Omit<MarketingCampaign, "id" | "createdAt">,
  ) => Promise<MarketingCampaign>;
  updateCampaignStatus: (campaignId: string, status: MarketingCampaign["status"]) => Promise<void>;
  updateSettings: (next: BusinessSettings) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  askCopilot: (query: string) => Promise<ChatMessage>;
};

const WorkspaceContext = createContext<WorkspaceState | null>(null);
const OPEN_WORKSPACE_STORAGE_KEY = "grozi-open-workspace-v1";

type DemoStoreSlice = {
  products: Product[];
  batches: InventoryBatch[];
  suppliers: Supplier[];
  sales: Sale[];
  movements: StockMovement[];
  purchaseOrders: PurchaseOrder[];
  campaigns: MarketingCampaign[];
  notifications: NotificationItem[];
  settings: BusinessSettings;
  activities: Activity[];
  chatHistory: ChatMessage[];
};

type OpenWorkspaceSnapshot = DemoStoreSlice & {
  activeBusinessId: string;
  businesses: Business[];
};

function readOpenWorkspaceSnapshot(): OpenWorkspaceSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(OPEN_WORKSPACE_STORAGE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<OpenWorkspaceSnapshot>;
    if (
      !Array.isArray(parsed.businesses) ||
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.batches) ||
      !Array.isArray(parsed.sales) ||
      !parsed.activeBusinessId ||
      !parsed.settings
    ) {
      return null;
    }
    return parsed as OpenWorkspaceSnapshot;
  } catch {
    return null;
  }
}

function deriveNotifications(
  products: Product[],
  expiryRisks: ExpiryRiskItem[],
  deadStock: DeadStockItem[],
  persisted: NotificationItem[],
): NotificationItem[] {
  const existingIds = new Set(persisted.map((n) => n.id));
  const auto: NotificationItem[] = [];

  for (const exp of expiryRisks.slice(0, 4)) {
    if (exp.severity === "expired") {
      auto.push({
        id: `auto-exp-${exp.batchId}`,
        type: "expired_batch",
        title: `Expired batch: ${exp.productName}`,
        message: `${exp.quantityAtRisk} ${exp.unit} (${exp.batchNumber}) expired. Remove from shelves.`,
        actionRoute: "/workspace/expiry",
        severity: "critical",
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    } else if (exp.daysRemaining <= 3) {
      auto.push({
        id: `auto-soon-${exp.batchId}`,
        type: "upcoming_expiry",
        title: `Expiring in ${exp.daysRemaining}d: ${exp.productName}`,
        message: `Consider a ${exp.recommendedDiscountPct}% rescue offer.`,
        actionRoute: "/workspace/expiry",
        severity: "warning",
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  for (const p of products) {
    if (p.stock === 0) {
      auto.push({
        id: `auto-oos-${p.id}`,
        type: "out_of_stock",
        title: `${p.name} is out of stock`,
        message: "Create a purchase order to replenish.",
        actionRoute: "/workspace/forecast",
        severity: "critical",
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    } else if (p.stock <= p.minStock) {
      auto.push({
        id: `auto-low-${p.id}`,
        type: "low_stock",
        title: `Low stock: ${p.name}`,
        message: `${p.stock} ${p.unit} remaining (min ${p.minStock}).`,
        actionRoute: "/workspace/inventory",
        severity: "warning",
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
  }

  if (deadStock.length > 0) {
    auto.push({
      id: `auto-dead-${deadStock[0]!.productId}`,
      type: "dead_stock",
      title: `Slow mover: ${deadStock[0]!.productName}`,
      message: `${deadStock[0]!.quantityRemaining} units unsold for ${deadStock[0]!.unsoldDays}+ days.`,
      actionRoute: "/workspace/insights",
      severity: "info",
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }

  return [...persisted, ...auto.filter((a) => !existingIds.has(a.id))].slice(0, 20);
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  const demoSeed = useMemo(() => groziApi.getDemoWorkspaceSeed(), []);
  const initialSlice = useMemo(
    () =>
      groziApi.getDemoStoreDataForBusiness(
        demoSeed.businesses[0]!.id,
        demoSeed.businesses[0]!.name,
        true,
      ),
    [demoSeed.businesses],
  );

  const [user, setUser] = useState<UserProfile | null>(null);
  const [businesses, setBusinesses] = useState<Business[]>(demoSeed.businesses);
  const [activeBusinessId, setActiveBusinessId] = useState<string>(demoSeed.businesses[0]!.id);
  const [products, setProducts] = useState<Product[]>(initialSlice.products);
  const [batches, setBatches] = useState<InventoryBatch[]>(initialSlice.batches);
  const [suppliers, setSuppliers] = useState<Supplier[]>(initialSlice.suppliers);
  const [sales, setSales] = useState<Sale[]>(initialSlice.sales);
  const [movements, setMovements] = useState<StockMovement[]>(initialSlice.movements);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(
    initialSlice.purchaseOrders,
  );
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>(initialSlice.campaigns);
  const [persistedNotifications, setPersistedNotifications] = useState<NotificationItem[]>(
    initialSlice.notifications,
  );
  const [settings, setSettings] = useState<BusinessSettings>(initialSlice.settings);
  const [activities, setActivities] = useState<Activity[]>(initialSlice.activities);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(initialSlice.chatHistory);
  const [horizonDays, setHorizonDays] = useState<7 | 14 | 30>(30);
  const [ready, setReady] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [offlineOperations, setOfflineOperations] = useState<OfflineOperation[]>([]);
  const demoStoresRef = useRef<Record<string, DemoStoreSlice>>({});
  const saleSubmissionRef = useRef<{ key: string; promise: Promise<void> } | null>(null);

  const applyStoreSlice = useCallback((slice: DemoStoreSlice) => {
    setProducts(slice.products);
    setBatches(slice.batches);
    setSuppliers(slice.suppliers);
    setSales(slice.sales);
    setMovements(slice.movements);
    setPurchaseOrders(slice.purchaseOrders);
    setCampaigns(slice.campaigns);
    setPersistedNotifications(slice.notifications);
    setSettings(slice.settings);
    setActivities(slice.activities);
    setChatHistory(slice.chatHistory);
  }, []);

  const isAuthenticated = Boolean(user);
  const isDemoMode = !isAuthenticated;

  const activeBusiness = useMemo(
    () =>
      businesses.find((b) => b.id === activeBusinessId) ?? businesses[0] ?? demoSeed.businesses[0]!,
    [businesses, activeBusinessId, demoSeed.businesses],
  );

  const loadDemoData = useCallback(() => {
    const saved = readOpenWorkspaceSnapshot();
    const seed = groziApi.getDemoWorkspaceSeed();
    const initialBizId = saved?.activeBusinessId ?? seed.businesses[0]!.id;
    const initialBiz =
      (saved?.businesses ?? seed.businesses).find((b) => b.id === initialBizId) ??
      seed.businesses[0]!;
    const fallbackSlice = groziApi.getDemoStoreDataForBusiness(
      initialBiz.id,
      `${initialBiz.category} ${initialBiz.name}`,
      true,
    );
    const hasStaleSahyadriProducts =
      saved &&
      saved.activeBusinessId === "demo-biz-2" &&
      !saved.products.some((p) => p.businessId === "demo-biz-2");
    const activeSavedBusiness =
      saved?.businesses.find((b) => b.id === saved.activeBusinessId) ?? initialBiz;
    const activeName = `${activeSavedBusiness.category} ${activeSavedBusiness.name}`.toLowerCase();
    const hasWrongCategoryProducts =
      saved &&
      ((activeName.includes("bakery") &&
        !saved.products.some((p) => p.businessId === "demo-biz-3")) ||
        (activeName.includes("pharmacy") &&
          !saved.products.some((p) => p.businessId === "demo-biz-4")) ||
        ((activeName.includes("boutique") || activeName.includes("fashion")) &&
          !saved.products.some((p) => p.businessId === "demo-biz-5")));

    const slice: DemoStoreSlice =
      saved && !hasStaleSahyadriProducts && !hasWrongCategoryProducts
        ? {
            products: saved.products.filter(
              (p) => !p.businessId || p.businessId === saved.activeBusinessId,
            ),
            batches: saved.batches,
            suppliers: saved.suppliers,
            sales: saved.sales,
            movements: saved.movements,
            purchaseOrders: saved.purchaseOrders,
            campaigns: saved.campaigns,
            notifications: saved.notifications,
            settings: saved.settings,
            activities: saved.activities,
            chatHistory: saved.chatHistory,
          }
        : fallbackSlice;

    const savedBusinesses = saved?.businesses ?? [];
    const loadedBusinesses = [
      ...seed.businesses,
      ...savedBusinesses.filter(
        (savedBusiness) =>
          !seed.businesses.some((seedBusiness) => seedBusiness.id === savedBusiness.id),
      ),
    ];
    demoStoresRef.current[initialBiz.id] = slice;
    setBusinesses(loadedBusinesses);
    setActiveBusinessId(initialBiz.id);
    applyStoreSlice(slice);
    setError(null);
    setReady(true);
  }, [applyStoreSlice]);

  const loadAuthenticatedBusiness = useCallback(async (bizId: string, activeUser: UserProfile) => {
    try {
      setError(null);
      const data = await groziApi.loadBusinessWorkspace(bizId);
      setProducts(data.products);
      setBatches(data.batches);
      setSuppliers(data.suppliers);
      setSales(data.sales);
      setMovements(data.movements);
      setPurchaseOrders(data.purchaseOrders);
      setCampaigns(data.campaigns);
      setPersistedNotifications(data.notifications);
      setSettings(data.settings);
      setActivities(
        data.movements.slice(0, 8).map((m) => ({
          id: m.id,
          title: m.movementType.replaceAll("_", " "),
          detail: `${m.productName ?? "Item"} · ${m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta} (${m.reason})`,
          time: new Date(m.createdAt).toLocaleDateString(),
          icon: m.quantityDelta >= 0 ? "↑" : "↓",
        })),
      );
      setChatHistory(
        data.chatHistory.length > 0
          ? data.chatHistory
          : [
              {
                who: "ai",
                text: `Hi ${activeUser.fullName.split(" ")[0] || "there"} — I’m Grozi AI, connected to your store database. Ask about reorders, expiry risks, discounts, or weekly sales.`,
              },
            ],
      );
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load store workspace.");
      setReady(true);
    }
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      const { user: authUser, businesses: authBusinesses } = await groziApi.getAuthContext();
      if (!authUser) {
        setUser(null);
        loadDemoData();
        return;
      }
      setUser(authUser);
      if (authBusinesses.length > 0) {
        setBusinesses(authBusinesses);
        const targetId =
          (authBusinesses.some((b) => b.id === activeBusinessId) ? activeBusinessId : null) ??
          authUser.defaultBusinessId ??
          authBusinesses[0]!.id;
        setActiveBusinessId(targetId);
        await loadAuthenticatedBusiness(targetId, authUser);
      } else {
        setBusinesses([]);
        setProducts([]);
        setReady(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to Supabase.");
      loadDemoData();
    }
  }, [activeBusinessId, loadAuthenticatedBusiness, loadDemoData]);

  useEffect(() => {
    void refreshWorkspace();
    const sb = getSupabaseClient();
    if (!sb) return;
    const { data: sub } = sb.auth.onAuthStateChange(() => {
      void refreshWorkspace();
    });
    return () => sub.subscription.unsubscribe();
  }, [refreshWorkspace]);

  useEffect(() => {
    if (isAuthenticated || !ready || typeof window === "undefined") return;
    const snapshot: OpenWorkspaceSnapshot = {
      activeBusinessId,
      businesses,
      products,
      batches,
      suppliers,
      sales,
      movements,
      purchaseOrders,
      campaigns,
      notifications: persistedNotifications,
      settings,
      activities,
      chatHistory,
    };
    try {
      window.localStorage.setItem(OPEN_WORKSPACE_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // The workspace remains usable if a browser blocks local storage.
    }
  }, [
    activeBusinessId,
    activities,
    batches,
    businesses,
    campaigns,
    chatHistory,
    isAuthenticated,
    movements,
    persistedNotifications,
    products,
    purchaseOrders,
    ready,
    sales,
    settings,
    suppliers,
  ]);

  useEffect(() => {
    const refreshConnectivity = () => {
      setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
      setOfflineOperations(listOfflineOperations(activeBusiness.id));
    };
    refreshConnectivity();
    window.addEventListener("online", refreshConnectivity);
    window.addEventListener("offline", refreshConnectivity);
    return () => {
      window.removeEventListener("online", refreshConnectivity);
      window.removeEventListener("offline", refreshConnectivity);
    };
  }, [activeBusiness.id]);

  const switchBusiness = useCallback(
    (businessId: string) => {
      if (businessId === activeBusinessId) return;
      if (user) {
        setActiveBusinessId(businessId);
        void loadAuthenticatedBusiness(businessId, user);
        return;
      }
      // Save current demo store's state before switching
      demoStoresRef.current[activeBusinessId] = {
        products,
        batches,
        suppliers,
        sales,
        movements,
        purchaseOrders,
        campaigns,
        notifications: persistedNotifications,
        settings,
        activities,
        chatHistory,
      };
      const targetBiz = businesses.find((b) => b.id === businessId);
      const nextSlice =
        demoStoresRef.current[businessId] ??
        groziApi.getDemoStoreDataForBusiness(
          businessId,
          targetBiz ? `${targetBiz.category} ${targetBiz.name}` : undefined,
          Boolean(targetBiz?.isDemo),
        );
      demoStoresRef.current[businessId] = nextSlice;
      setActiveBusinessId(businessId);
      applyStoreSlice(nextSlice);
    },
    [
      activeBusinessId,
      activities,
      applyStoreSlice,
      batches,
      businesses,
      campaigns,
      chatHistory,
      loadAuthenticatedBusiness,
      movements,
      persistedNotifications,
      products,
      purchaseOrders,
      sales,
      settings,
      suppliers,
      user,
    ],
  );

  const intelligence = useMemo(
    () => runStoreIntelligence(products, batches, sales, suppliers, settings, horizonDays),
    [products, batches, sales, suppliers, settings, horizonDays],
  );

  const notifications = useMemo(
    () =>
      deriveNotifications(
        products,
        intelligence.expiryRisks,
        intelligence.deadStock,
        persistedNotifications,
      ),
    [products, intelligence.expiryRisks, intelligence.deadStock, persistedNotifications],
  );

  const pushActivity = useCallback((title: string, detail: string, icon: string) => {
    setActivities((current) => [
      { id: crypto.randomUUID(), title, detail, time: "Just now", icon },
      ...current,
    ]);
  }, []);

  const syncOfflineOperations = useCallback(async () => {
    if (!isAuthenticated || !online) {
      return { synced: 0, needsReview: listOfflineOperations(activeBusiness.id).length };
    }
    const result = await flushOfflineOperations(activeBusiness.id, async (operation) => {
      if (operation.kind === "stock_adjustment") {
        await groziApi.adjustStock(
          activeBusiness.id,
          operation.payload.productId,
          operation.payload.delta,
          operation.payload.reason,
          operation.payload.batchId,
        );
      } else {
        await groziApi.recordSale(activeBusiness.id, operation.payload);
      }
    });
    setOfflineOperations(listOfflineOperations(activeBusiness.id));
    if (result.synced > 0 && user) await loadAuthenticatedBusiness(activeBusiness.id, user);
    return result;
  }, [activeBusiness.id, isAuthenticated, loadAuthenticatedBusiness, online, user]);

  useEffect(() => {
    if (online) void syncOfflineOperations();
  }, [online, syncOfflineOperations]);

  const value = useMemo<WorkspaceState>(
    () => ({
      user,
      isAuthenticated,
      isDemoMode,
      businesses,
      activeBusiness,
      switchBusiness,
      createBusiness: async (payload, seedDemo = false) => {
        if (!isAuthenticated) {
          demoStoresRef.current[activeBusinessId] = {
            products,
            batches,
            suppliers,
            sales,
            movements,
            purchaseOrders,
            campaigns,
            notifications: persistedNotifications,
            settings,
            activities,
            chatHistory,
          };
          const created: Business = {
            ...payload,
            id: `demo-${crypto.randomUUID()}`,
            isDemo: seedDemo,
            createdAt: new Date().toISOString(),
          };
          const nextSlice = groziApi.getDemoStoreDataForBusiness(
            created.id,
            `${created.category} ${created.name}`,
            seedDemo,
          );
          demoStoresRef.current[created.id] = nextSlice;
          setBusinesses((prev) => [...prev, created]);
          setActiveBusinessId(created.id);
          applyStoreSlice(nextSlice);
          return created;
        }
        const created = await groziApi.createBusiness(payload, seedDemo);
        setBusinesses((prev) => [...prev, created]);
        setActiveBusinessId(created.id);
        if (user) await loadAuthenticatedBusiness(created.id, user);
        return created;
      },
      updateBusiness: async (payload) => {
        if (!isAuthenticated) {
          setBusinesses((prev) =>
            prev.map((b) => (b.id === activeBusiness.id ? { ...b, ...payload } : b)),
          );
          return;
        }
        const updated = await groziApi.updateBusiness(activeBusiness.id, payload);
        setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
      },
      updateProfile: async (patch) => {
        if (!user) return;
        await groziApi.updateProfile(user.id, patch);
        setUser({ ...user, ...patch });
      },
      signOut: async () => {
        await groziApi.signOut();
        setUser(null);
        loadDemoData();
      },
      refreshWorkspace,
      seedDemoStore: async () => {
        const sb = getSupabaseClient();
        if (!sb || !isAuthenticated) {
          const seeded = groziApi.getDemoStoreDataForBusiness(
            activeBusiness.id,
            activeBusiness.name,
            true,
          );
          demoStoresRef.current[activeBusiness.id] = seeded;
          applyStoreSlice(seeded);
          return;
        }
        const { error: seedErr } = await sb.rpc("seed_demo_grocery_store", {
          p_business_id: activeBusiness.id,
        });
        if (seedErr) throw new Error(seedErr.message);
        if (user) await loadAuthenticatedBusiness(activeBusiness.id, user);
      },

      products,
      batches,
      suppliers,
      sales,
      movements,
      purchaseOrders,
      campaigns,
      notifications,
      settings,
      activities,
      chatHistory,
      ready,
      error,
      offlineStatus: {
        online,
        pending: offlineOperations.filter((operation) => operation.status === "pending").length,
        needsReview: offlineOperations.filter((operation) => operation.status === "needs_review")
          .length,
      },
      syncOfflineOperations,

      horizonDays,
      setHorizonDays,
      forecasts: intelligence.forecasts,
      expiryRisks: intelligence.expiryRisks,
      deadStock: intelligence.deadStock,
      insights: intelligence.insights,

      saveProduct: async (draft, id) => {
        if (!isAuthenticated) {
          if (id) {
            setProducts((current) => current.map((p) => (p.id === id ? { ...draft, id } : p)));
            pushActivity("Product updated", `${draft.name} · details saved`, "↻");
          } else {
            const created = { ...draft, id: `p-${crypto.randomUUID()}` };
            setProducts((current) => [created, ...current]);
            if (draft.expiryDate || draft.stock > 0) {
              setBatches((prev) => [
                {
                  id: `b-${crypto.randomUUID()}`,
                  productId: created.id,
                  batchNumber: `${draft.sku}-INIT`,
                  quantity: draft.stock,
                  initialQuantity: draft.stock,
                  purchasePrice: draft.cost,
                  manufacturingDate: draft.manufacturingDate,
                  expiryDate: draft.expiryDate,
                  supplierId: draft.supplierId,
                  status: draft.stock === 0 ? "exhausted" : "active",
                  receivedAt: new Date().toISOString(),
                },
                ...prev,
              ]);
            }
            pushActivity("Product added", `${draft.name} · added to inventory`, "+");
          }
          return;
        }

        if (id) {
          const updated = await groziApi.updateProduct(id, draft, activeBusiness.id);
          setProducts((current) => current.map((p) => (p.id === id ? { ...p, ...updated } : p)));
          pushActivity("Product updated", `${draft.name} · saved to database`, "↻");
        } else {
          const { product, batch } = await groziApi.createProduct(draft, activeBusiness.id);
          setProducts((current) => [product, ...current]);
          if (batch) setBatches((prev) => [batch, ...prev]);
          pushActivity("Product added", `${draft.name} · saved to database`, "+");
        }
      },

      bulkImportProducts: async (drafts) => {
        let added = 0;
        for (const draft of drafts) {
          if (!isAuthenticated) {
            const created = { ...draft, id: `p-${crypto.randomUUID()}` };
            setProducts((current) => [created, ...current]);
            added += 1;
          } else {
            const { product, batch } = await groziApi.createProduct(draft, activeBusiness.id);
            setProducts((current) => [product, ...current]);
            if (batch) setBatches((prev) => [batch, ...prev]);
            added += 1;
          }
        }
        pushActivity("CSV imported", `${added} product(s) added`, "↑");
        return added;
      },

      deleteProduct: async (id) => {
        if (isAuthenticated) {
          await groziApi.deleteProduct(id, activeBusiness.id);
        }
        setProducts((current) => current.filter((p) => p.id !== id));
        pushActivity("Product removed", "Inventory record archived", "−");
      },

      adjustStock: async (id, delta, reason = "Manual stock adjustment", batchId) => {
        const target = products.find((p) => p.id === id);
        if (!target) return;

        const queueForOfflineSync = isAuthenticated && !online;
        if (!isAuthenticated || queueForOfflineSync) {
          const nextStock = target.stock + delta;
          if (nextStock < 0 && !settings.allowNegativeStock) {
            throw new Error(`Insufficient stock for ${target.name} (available: ${target.stock}).`);
          }
          const clamped = Math.max(0, nextStock);
          setProducts((current) =>
            current.map((p) => (p.id === id ? { ...p, stock: clamped } : p)),
          );
          setMovements((prev) => [
            {
              id: crypto.randomUUID(),
              productId: id,
              productName: target.name,
              batchId,
              movementType: delta >= 0 ? "adjustment_in" : "adjustment_out",
              quantityDelta: delta,
              quantityBefore: target.stock,
              quantityAfter: clamped,
              unitCost: target.cost,
              reason,
              createdAt: new Date().toISOString(),
            },
            ...prev,
          ]);
          pushActivity(
            queueForOfflineSync ? "Stock change queued offline" : "Stock updated",
            `${target.name} · ${target.stock} → ${clamped} ${target.unit}`,
            "↕",
          );
          if (queueForOfflineSync) {
            enqueueOfflineOperation({
              businessId: activeBusiness.id,
              kind: "stock_adjustment",
              payload: batchId
                ? { productId: id, delta, reason, batchId }
                : { productId: id, delta, reason },
            });
            setOfflineOperations(listOfflineOperations(activeBusiness.id));
          }
          return;
        }

        const updated = await groziApi.adjustStock(activeBusiness.id, id, delta, reason, batchId);
        setProducts((current) =>
          current.map((p) => (p.id === id ? { ...p, stock: updated.stock } : p)),
        );
        if (user) await loadAuthenticatedBusiness(activeBusiness.id, user);
      },

      addBatch: async (draft) => {
        if (!isAuthenticated) {
          const newBatch: InventoryBatch = {
            id: `b-${crypto.randomUUID()}`,
            productId: draft.productId,
            batchNumber: draft.batchNumber,
            quantity: draft.quantity,
            initialQuantity: draft.quantity,
            purchasePrice: draft.purchasePrice,
            manufacturingDate: draft.manufacturingDate,
            expiryDate: draft.expiryDate,
            supplierId: draft.supplierId,
            status: draft.quantity === 0 ? "exhausted" : "active",
            receivedAt: new Date().toISOString(),
          };
          setBatches((prev) => [newBatch, ...prev]);
          setProducts((prev) =>
            prev.map((p) =>
              p.id === draft.productId
                ? {
                    ...p,
                    stock: p.stock + draft.quantity,
                    expiryDate:
                      draft.expiryDate && (!p.expiryDate || draft.expiryDate < p.expiryDate)
                        ? draft.expiryDate
                        : p.expiryDate,
                  }
                : p,
            ),
          );
          pushActivity("Batch added", `${draft.batchNumber} · +${draft.quantity} units`, "+");
          return;
        }
        await groziApi.createBatch(activeBusiness.id, draft);
        if (user) await loadAuthenticatedBusiness(activeBusiness.id, user);
      },

      uploadProductImage: async (file) => groziApi.uploadProductImage(activeBusiness.id, file),

      recordSale: async (draft) => {
        const submissionKey = `${activeBusiness.id}:${JSON.stringify(draft)}`;
        if (saleSubmissionRef.current?.key === submissionKey) {
          throw new Error("This sale is already being submitted.");
        }
        saleSubmissionRef.current = { key: submissionKey, promise: Promise.resolve() };
        if (typeof window !== "undefined") {
          window.setTimeout(() => {
            if (saleSubmissionRef.current?.key === submissionKey) saleSubmissionRef.current = null;
          }, 5_000);
        }
        const queueForOfflineSync = isAuthenticated && !online;
        if (!isAuthenticated || queueForOfflineSync) {
          // Validate stock & FEFO deduction in demo state
          const updatedProducts = [...products];
          const updatedBatches = [...batches];
          const saleMovements: StockMovement[] = [];
          const saleItems: Sale["items"] = [];
          let subtotal = 0;
          let discountTotal = 0;
          let totalCogs = 0;

          for (const item of draft.items) {
            const pIdx = updatedProducts.findIndex((p) => p.id === item.productId);
            if (pIdx === -1) throw new Error("Product not found.");
            const prod = updatedProducts[pIdx]!;
            if (prod.stock < item.quantity && !settings.allowNegativeStock) {
              throw new Error(`Insufficient stock for ${prod.name} (available: ${prod.stock}).`);
            }
            const unitPrice = item.unitPrice ?? prod.price;
            const discountPct = item.discountPercent ?? 0;
            const lineTotal = +(item.quantity * unitPrice * (1 - discountPct / 100)).toFixed(2);
            const lineCogs = +(item.quantity * prod.cost).toFixed(2);
            subtotal += +(item.quantity * unitPrice).toFixed(2);
            discountTotal += +(item.quantity * unitPrice * (discountPct / 100)).toFixed(2);
            totalCogs += lineCogs;

            // Deduct from earliest non-expired batch
            let rem = item.quantity;
            for (let bIdx = 0; bIdx < updatedBatches.length && rem > 0; bIdx++) {
              const b = updatedBatches[bIdx]!;
              if (b.productId !== prod.id || b.quantity <= 0 || b.status !== "active") continue;
              const expDays = getExpiryDays(b.expiryDate);
              if (expDays !== null && expDays < 0) continue;
              const take = Math.min(rem, b.quantity);
              rem -= take;
              updatedBatches[bIdx] = {
                ...b,
                quantity: b.quantity - take,
                status: b.quantity - take === 0 ? "exhausted" : "active",
              };
            }

            const nextStock = settings.allowNegativeStock
              ? prod.stock - item.quantity
              : Math.max(0, prod.stock - item.quantity);

            updatedProducts[pIdx] = {
              ...prod,
              stock: nextStock,
              sold7: prod.sold7 + item.quantity,
              sold30: (prod.sold30 ?? prod.sold7) + item.quantity,
              lastSoldAt: new Date().toISOString(),
            };

            saleMovements.push({
              id: crypto.randomUUID(),
              productId: prod.id,
              productName: prod.name,
              movementType: "sale",
              quantityDelta: -item.quantity,
              quantityBefore: prod.stock,
              quantityAfter: nextStock,
              unitCost: prod.cost,
              reason: `Recorded sale (${draft.paymentMethod})`,
              createdAt: new Date().toISOString(),
            });

            saleItems.push({
              id: crypto.randomUUID(),
              productId: prod.id,
              productName: prod.name,
              quantity: item.quantity,
              unitPrice,
              unitCost: prod.cost,
              discountPercent: discountPct,
              lineTotal,
              lineCogs,
            });
          }

          const totalAmount = +(subtotal - discountTotal).toFixed(2);
          const newSale: Sale = {
            id: crypto.randomUUID(),
            saleNumber: `SL-${Math.floor(1000 + Math.random() * 9000)}`,
            customerName: draft.customerName || "Walk-in customer",
            customerPhone: draft.customerPhone,
            paymentMethod: draft.paymentMethod,
            subtotal: +subtotal.toFixed(2),
            discountAmount: +discountTotal.toFixed(2),
            totalAmount,
            totalCogs: +totalCogs.toFixed(2),
            grossProfit: +(totalAmount - totalCogs).toFixed(2),
            soldAt: new Date().toISOString(),
            isDemo: !isAuthenticated,
            items: saleItems,
          };

          setProducts(updatedProducts);
          setBatches(updatedBatches);
          setMovements((prev) => [...saleMovements, ...prev]);
          setSales((prev) => [newSale, ...prev]);
          pushActivity(
            queueForOfflineSync ? "Sale queued offline" : "Sale recorded",
            `${newSale.saleNumber} · ₹${totalAmount.toFixed(2)}`,
            "₹",
          );
          if (queueForOfflineSync) {
            enqueueOfflineOperation({
              businessId: activeBusiness.id,
              kind: "sale",
              payload: draft,
            });
            setOfflineOperations(listOfflineOperations(activeBusiness.id));
          }
          saleSubmissionRef.current = null;
          return;
        }

        try {
          await groziApi.recordSale(activeBusiness.id, draft);
          if (user) await loadAuthenticatedBusiness(activeBusiness.id, user);
        } finally {
          saleSubmissionRef.current = null;
        }
      },

      addSupplier: async (draft) => {
        if (!isAuthenticated) {
          setSuppliers((current) => [{ ...draft, id: `s-${crypto.randomUUID()}` }, ...current]);
          pushActivity("Supplier added", draft.name, "+");
          return;
        }
        const created = await groziApi.createSupplier(activeBusiness.id, draft);
        setSuppliers((current) => [created, ...current]);
        pushActivity("Supplier added", created.name, "+");
      },

      createPurchaseOrder: async (draft) => {
        if (!isAuthenticated) {
          const supplierName = suppliers.find((s) => s.id === draft.supplierId)?.name ?? "Supplier";
          const po: PurchaseOrder = {
            id: `po-${crypto.randomUUID()}`,
            poNumber: `PO-${Math.floor(1000 + Math.random() * 9000)}`,
            supplierId: draft.supplierId,
            supplierName,
            status: draft.status ?? "ordered",
            expectedDeliveryDate: draft.expectedDeliveryDate,
            orderedAt: new Date().toISOString(),
            subtotal: +draft.items
              .reduce((s, i) => s + i.quantityOrdered * i.unitCost, 0)
              .toFixed(2),
            notes: draft.notes,
            createdAt: new Date().toISOString(),
            items: draft.items.map((item) => ({
              id: crypto.randomUUID(),
              productId: item.productId,
              productName: products.find((p) => p.id === item.productId)?.name ?? "Product",
              quantityOrdered: item.quantityOrdered,
              quantityReceived: 0,
              unitCost: item.unitCost,
              lineTotal: +(item.quantityOrdered * item.unitCost).toFixed(2),
              expiryDate: item.expiryDate,
              batchNumber: item.batchNumber,
            })),
          };
          setPurchaseOrders((prev) => [po, ...prev]);
          pushActivity("Purchase order created", `${po.poNumber} · ${supplierName}`, "↓");
          return po;
        }

        const po = await groziApi.createPurchaseOrder(activeBusiness.id, draft);
        if (user) await loadAuthenticatedBusiness(activeBusiness.id, user);
        return po;
      },

      receivePurchaseOrder: async (poId) => {
        if (!isAuthenticated) {
          const po = purchaseOrders.find((p) => p.id === poId);
          if (!po || po.status === "received") return;
          const nextBatches: InventoryBatch[] = [];
          const qtyByProd = new Map<string, number>();
          for (const item of po.items) {
            qtyByProd.set(
              item.productId,
              (qtyByProd.get(item.productId) ?? 0) + item.quantityOrdered,
            );
            nextBatches.push({
              id: `b-${crypto.randomUUID()}`,
              productId: item.productId,
              batchNumber: item.batchNumber || `${po.poNumber}-${item.productId.slice(0, 4)}`,
              quantity: item.quantityOrdered,
              initialQuantity: item.quantityOrdered,
              purchasePrice: item.unitCost,
              expiryDate: item.expiryDate,
              supplierId: po.supplierId,
              purchaseOrderId: po.id,
              status: "active",
              receivedAt: new Date().toISOString(),
            });
          }
          setBatches((prev) => [...nextBatches, ...prev]);
          setProducts((prev) =>
            prev.map((p) =>
              qtyByProd.has(p.id) ? { ...p, stock: p.stock + qtyByProd.get(p.id)! } : p,
            ),
          );
          setPurchaseOrders((prev) =>
            prev.map((p) =>
              p.id === poId
                ? {
                    ...p,
                    status: "received",
                    receivedAt: new Date().toISOString(),
                    items: p.items.map((i) => ({ ...i, quantityReceived: i.quantityOrdered })),
                  }
                : p,
            ),
          );
          pushActivity("Purchase order received", `${po.poNumber} · stock updated`, "✓");
          return;
        }

        await groziApi.receivePurchaseOrder(activeBusiness.id, poId);
        if (user) await loadAuthenticatedBusiness(activeBusiness.id, user);
      },

      saveCampaign: async (campaign) => {
        if (!isAuthenticated) {
          const created: MarketingCampaign = {
            ...campaign,
            id: `camp-${crypto.randomUUID()}`,
            createdAt: new Date().toISOString(),
          };
          setCampaigns((prev) => [created, ...prev]);
          pushActivity("Promotion created", created.title, "✦");
          return created;
        }
        const saved = await groziApi.saveCampaignToDb(activeBusiness.id, campaign);
        setCampaigns((prev) => [saved, ...prev]);
        pushActivity("Promotion saved", saved.title, "✦");
        return saved;
      },

      updateCampaignStatus: async (campaignId, status) => {
        if (isAuthenticated) {
          await groziApi.updateCampaignStatus(activeBusiness.id, campaignId, status);
        }
        setCampaigns((prev) => prev.map((c) => (c.id === campaignId ? { ...c, status } : c)));
      },

      updateSettings: async (next) => {
        if (isAuthenticated) {
          await groziApi.updateBusinessSettings(activeBusiness.id, next);
        }
        setSettings(next);
      },

      markNotificationRead: async (id) => {
        if (isAuthenticated && !id.startsWith("auto-")) {
          await groziApi.markNotificationRead(activeBusiness.id, id);
        }
        setPersistedNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        );
      },

      askCopilot: async (query) => {
        const userMsg: ChatMessage = {
          id: crypto.randomUUID(),
          who: "you",
          text: query,
          createdAt: new Date().toISOString(),
        };
        setChatHistory((prev) => [...prev, userMsg]);

        const totalStockValue = +products.reduce((s, p) => s + p.stock * p.cost, 0).toFixed(2);
        const lowStockItems = products.filter((p) => p.stock <= p.minStock);
        const expiredBatchCount = intelligence.expiryRisks.filter(
          (e) => e.severity === "expired",
        ).length;
        const nearExpiry7dCount = intelligence.expiryRisks.filter(
          (e) => e.canSellOrPromote && e.daysRemaining <= 7,
        ).length;
        const expiryValueAtRisk = +intelligence.expiryRisks
          .reduce((s, e) => s + e.purchaseValueAtRisk, 0)
          .toFixed(2);
        const revenueLast30Days = +sales.reduce((s, x) => s + x.totalAmount, 0).toFixed(2);
        const grossProfitLast30Days = +sales.reduce((s, x) => s + x.grossProfit, 0).toFixed(2);

        const salesByProd = new Map<string, { name: string; qty: number; revenue: number }>();
        for (const s of sales) {
          for (const item of s.items) {
            const cur = salesByProd.get(item.productName) ?? {
              name: item.productName,
              qty: 0,
              revenue: 0,
            };
            cur.qty += item.quantity;
            cur.revenue += item.lineTotal;
            salesByProd.set(item.productName, cur);
          }
        }
        const topSellers = [...salesByProd.values()]
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 5);

        const res = await groziApi.askCopilotServer({
          query,
          businessName: activeBusiness.name,
          language: language.label,
          metrics: {
            totalProducts: products.length,
            totalStockValue,
            lowStockCount: lowStockItems.length,
            expiredBatchCount,
            nearExpiry7dCount,
            expiryValueAtRisk,
            revenueLast30Days,
            grossProfitLast30Days,
          },
          lowStockItems: lowStockItems.map((p) => ({
            name: p.name,
            stock: p.stock,
            minStock: p.minStock,
            unit: p.unit,
          })),
          expiryItems: intelligence.expiryRisks.slice(0, 8).map((e) => ({
            productName: e.productName,
            batchNumber: e.batchNumber,
            daysRemaining: e.daysRemaining,
            quantityAtRisk: e.quantityAtRisk,
            purchaseValueAtRisk: e.purchaseValueAtRisk,
            recommendedDiscountPct: e.recommendedDiscountPct,
          })),
          deadStockItems: intelligence.deadStock.slice(0, 6).map((d) => ({
            productName: d.productName,
            unsoldDays: d.unsoldDays,
            capitalTiedUp: d.capitalTiedUp,
            quantityRemaining: d.quantityRemaining,
          })),
          topReorders: intelligence.forecasts
            .filter((f) => f.recommendedReorderQty > 0)
            .slice(0, 6)
            .map((f) => ({
              productName: f.productName,
              currentStock: f.currentStock,
              recommendedReorderQty: f.recommendedReorderQty,
              daysUntilStockout: f.daysUntilStockout,
            })),
          topSellers,
        });

        const aiMsg: ChatMessage = {
          id: crypto.randomUUID(),
          who: "ai",
          text: res.answer,
          intent: res.intent,
          createdAt: new Date().toISOString(),
        };
        setChatHistory((prev) => [...prev, aiMsg]);

        if (isAuthenticated && user) {
          void groziApi.saveChatTurn(activeBusiness.id, user.id, query, res.answer, res.intent);
        }

        return aiMsg;
      },
    }),
    [
      user,
      isAuthenticated,
      isDemoMode,
      businesses,
      activeBusiness,
      activeBusinessId,
      applyStoreSlice,
      switchBusiness,
      refreshWorkspace,
      loadDemoData,
      loadAuthenticatedBusiness,
      products,
      batches,
      suppliers,
      sales,
      movements,
      purchaseOrders,
      campaigns,
      notifications,
      persistedNotifications,
      settings,
      activities,
      chatHistory,
      ready,
      error,
      online,
      offlineOperations,
      syncOfflineOperations,
      horizonDays,
      intelligence,
      language.label,
      pushActivity,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("Workspace hooks must be used inside WorkspaceProvider.");
  return value;
}
