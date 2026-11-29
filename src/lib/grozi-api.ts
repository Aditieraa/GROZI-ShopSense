import {
  defaultBusinessSettings,
  demoBusinesses,
  initialActivities,
  initialBatches,
  initialCampaigns,
  initialDemoSales,
  initialProducts,
  initialPurchaseOrders,
  initialStockMovements,
  initialSuppliers,
  sahyadriActivities,
  sahyadriBatches,
  sahyadriCampaigns,
  sahyadriDemoSales,
  sahyadriProducts,
  sahyadriPurchaseOrders,
  sahyadriStockMovements,
  bakeryProducts,
  bakeryBatches,
  bakerySuppliers,
  pharmacyProducts,
  pharmacyBatches,
  pharmacySuppliers,
  boutiqueProducts,
  boutiqueBatches,
  boutiqueSuppliers,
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
import { getReadableError, getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export type SignUpPayload = {
  email: string;
  password: string;
  businessName: string;
  ownerName: string;
  category: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  description: string;
  seedDemoData?: boolean;
};

export type BusinessPayload = {
  name: string;
  ownerName: string;
  category: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  description: string;
};

const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function mapBusinessRow(row: Record<string, unknown>): Business {
  return {
    id: String(row["id"]),
    name: String(row["name"] ?? ""),
    ownerName: String(row["owner_name"] ?? ""),
    category: String(row["category"] ?? "Grocery"),
    email: String(row["email"] ?? ""),
    phone: String(row["phone"] ?? ""),
    address: String(row["address"] ?? ""),
    city: String(row["city"] ?? ""),
    pinCode: String(row["pin_code"] ?? ""),
    description: String(row["description"] ?? ""),
    isDemo: Boolean(row["is_demo"]),
    createdAt: String(row["created_at"] ?? new Date().toISOString()),
  };
}

function mapProductRow(
  row: Record<string, unknown>,
  nearestExpiryByProduct?: Map<string, string>,
  sold7ByProduct?: Map<string, number>,
  sold30ByProduct?: Map<string, number>,
  lastSoldByProduct?: Map<string, string>,
): Product {
  const id = String(row["id"]);
  return {
    id,
    businessId: String(row["business_id"] ?? ""),
    name: String(row["name"] ?? ""),
    sku: String(row["sku"] ?? ""),
    category: String(row["category_name"] ?? "Produce"),
    unit: String(row["unit"] ?? "each"),
    cost: Number(row["purchase_price"] ?? 0),
    price: Number(row["selling_price"] ?? 0),
    stock: Number(row["stock_quantity"] ?? 0),
    minStock: Number(row["min_stock_threshold"] ?? 5),
    maxStock:
      row["max_stock_threshold"] !== null && row["max_stock_threshold"] !== undefined
        ? Number(row["max_stock_threshold"])
        : undefined,
    supplierId: String(row["supplier_id"] ?? ""),
    barcode: row["barcode"] ? String(row["barcode"]) : undefined,
    description: row["description"] ? String(row["description"]) : "",
    imageUrl: row["image_url"] ? String(row["image_url"]) : undefined,
    expiryDate: nearestExpiryByProduct?.get(id),
    icon: String(row["icon"] ?? "📦"),
    sold7: sold7ByProduct?.get(id) ?? 0,
    sold30: sold30ByProduct?.get(id) ?? 0,
    lastSoldAt: lastSoldByProduct?.get(id),
    isDemo: Boolean(row["is_demo"]),
  };
}

function mapBatchRow(row: Record<string, unknown>): InventoryBatch {
  return {
    id: String(row["id"]),
    productId: String(row["product_id"]),
    batchNumber: String(row["batch_number"]),
    quantity: Number(row["quantity"] ?? 0),
    initialQuantity: Number(row["initial_quantity"] ?? 0),
    purchasePrice: Number(row["purchase_price"] ?? 0),
    manufacturingDate: row["manufacturing_date"] ? String(row["manufacturing_date"]) : undefined,
    expiryDate: row["expiry_date"] ? String(row["expiry_date"]) : undefined,
    supplierId: row["supplier_id"] ? String(row["supplier_id"]) : undefined,
    purchaseOrderId: row["purchase_order_id"] ? String(row["purchase_order_id"]) : undefined,
    status: (row["status"] as InventoryBatch["status"]) ?? "active",
    receivedAt: String(row["received_at"] ?? new Date().toISOString()),
  };
}

function mapSupplierRow(row: Record<string, unknown>, products: Product[]): Supplier {
  const id = String(row["id"]);
  return {
    id,
    businessId: String(row["business_id"] ?? ""),
    name: String(row["name"] ?? ""),
    contact: String(row["contact_person"] ?? ""),
    phone: String(row["phone"] ?? ""),
    email: String(row["email"] ?? ""),
    address: String(row["address"] ?? ""),
    leadDays: Number(row["lead_days"] ?? 2),
    products: products.filter((p) => p.supplierId === id).map((p) => p.name),
  };
}

function buildCategorySales(
  businessId: string,
  storeName: string,
  products: Product[],
): { sales: Sale[]; movements: StockMovement[] } {
  const sales: Sale[] = Array.from({ length: 14 }, (_, index) => {
    const product = products[(index * 3) % products.length]!;
    const quantity = 1 + (index % 3);
    const unitPrice = product.price;
    const discountPercent = index % 5 === 0 ? 10 : 0;
    const subtotal = +(unitPrice * quantity).toFixed(2);
    const discountAmount = +(subtotal * (discountPercent / 100)).toFixed(2);
    const totalAmount = +(subtotal - discountAmount).toFixed(2);
    const totalCogs = +(product.cost * quantity).toFixed(2);
    const soldAt = new Date();
    soldAt.setDate(soldAt.getDate() - (13 - index));
    soldAt.setHours(10 + (index % 8), (index * 7) % 60, 0, 0);
    return {
      id: `${businessId}-sale-${index + 1}`,
      saleNumber: `${storeName.slice(0, 3).toUpperCase()}-${2100 + index}`,
      customerName: index % 3 === 0 ? "Walk-in customer" : `Customer ${index + 1}`,
      paymentMethod:
        index % 4 === 0 ? "cash" : index % 4 === 1 ? "upi" : index % 4 === 2 ? "card" : "upi",
      subtotal,
      discountAmount,
      totalAmount,
      totalCogs,
      grossProfit: +(totalAmount - totalCogs).toFixed(2),
      soldAt: soldAt.toISOString(),
      isDemo: true,
      items: [
        {
          id: `${businessId}-sale-${index + 1}-item`,
          productId: product.id,
          productName: product.name,
          quantity,
          unitPrice,
          unitCost: product.cost,
          discountPercent,
          lineTotal: totalAmount,
          lineCogs: totalCogs,
        },
      ],
    };
  });
  const movements: StockMovement[] = sales.slice(0, 8).map((sale, index) => {
    const item = sale.items[0]!;
    const product = products.find((p) => p.id === item.productId)!;
    return {
      id: `${businessId}-movement-${index + 1}`,
      productId: item.productId,
      productName: item.productName,
      movementType: "sale",
      quantityDelta: -item.quantity,
      quantityBefore: product.stock + item.quantity,
      quantityAfter: product.stock,
      unitCost: item.unitCost,
      reason: `Recorded demo sale (${sale.paymentMethod})`,
      createdAt: sale.soldAt,
    };
  });
  return { sales, movements };
}

export const groziApi = {
  isConfigured: isSupabaseConfigured,

  async getAuthContext(): Promise<{ user: UserProfile | null; businesses: Business[] }> {
    const sb = getSupabaseClient();
    if (!sb) return { user: null, businesses: [] };

    const { data: sessionData, error: sessionErr } = await sb.auth.getSession();
    if (sessionErr || !sessionData.session?.user) {
      return { user: null, businesses: [] };
    }

    const authUser = sessionData.session.user;
    const [{ data: profile }, { data: businesses, error: bizErr }] = await Promise.all([
      sb.from("profiles").select("*").eq("id", authUser.id).maybeSingle(),
      sb.from("businesses").select("*").order("created_at", { ascending: true }),
    ]);

    if (bizErr) {
      throw new Error(getReadableError(bizErr, "Failed to load authorized businesses."));
    }

    const user: UserProfile = {
      id: authUser.id,
      fullName: String(
        profile?.["full_name"] ??
          authUser.user_metadata?.["full_name"] ??
          authUser.email?.split("@")[0] ??
          "Merchant",
      ),
      email: String(profile?.["email"] ?? authUser.email ?? ""),
      phone: String(profile?.["phone"] ?? ""),
      avatarUrl: profile?.["avatar_url"] ? String(profile["avatar_url"]) : undefined,
      defaultBusinessId: profile?.["default_business_id"]
        ? String(profile["default_business_id"])
        : undefined,
    };

    return {
      user,
      businesses: (businesses ?? []).map((b) => mapBusinessRow(b as Record<string, unknown>)),
    };
  },

  async signIn(email: string, password: string) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured. Check environment variables.");
    const { data, error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);
    return data;
  },

  async signInWithGoogle() {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured. Check environment variables.");
    const redirectTo =
      typeof window === "undefined" ? undefined : `${window.location.origin}/workspace/overview`;
    const { error } = await sb.auth.signInWithOAuth(
      typeof redirectTo === "string"
        ? { provider: "google", options: { redirectTo } }
        : { provider: "google" },
    );
    if (error) throw new Error(error.message);
  },

  async signUpWithBusiness(payload: SignUpPayload) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured. Check environment variables.");

    const { data, error } = await sb.auth.signUp({
      email: payload.email.trim(),
      password: payload.password,
      options: {
        data: {
          full_name: payload.ownerName.trim(),
          phone: payload.phone.trim(),
        },
      },
    });
    if (error) throw new Error(error.message);
    if (!data.session) {
      return { requiresEmailConfirmation: true, business: null };
    }

    const { data: biz, error: bizErr } = await sb.rpc("create_business_with_owner", {
      p_name: payload.businessName,
      p_owner_name: payload.ownerName,
      p_category: payload.category,
      p_email: payload.email,
      p_phone: payload.phone,
      p_address: payload.address,
      p_city: payload.city,
      p_pin_code: payload.pinCode,
      p_description: payload.description,
      p_is_demo: Boolean(payload.seedDemoData),
    });
    if (bizErr) throw new Error(bizErr.message);

    if (payload.seedDemoData && biz?.id) {
      await sb.rpc("seed_demo_grocery_store", { p_business_id: biz.id });
    }

    return {
      requiresEmailConfirmation: false,
      business: biz ? mapBusinessRow(biz as Record<string, unknown>) : null,
    };
  },

  async signOut() {
    const sb = getSupabaseClient();
    if (!sb) return;
    const { error } = await sb.auth.signOut();
    if (error) throw new Error(error.message);
  },

  async requestPasswordReset(email: string) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured.");
    const options =
      typeof window !== "undefined"
        ? { redirectTo: `${window.location.origin}/reset-password` }
        : undefined;
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), options);
    if (error) throw new Error(error.message);
  },

  async updatePassword(newPassword: string) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured.");
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw new Error(error.message);
  },

  async updateProfile(userId: string, patch: Partial<UserProfile>) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured.");
    const { error } = await sb
      .from("profiles")
      .update({
        full_name: patch.fullName,
        phone: patch.phone,
        default_business_id: patch.defaultBusinessId,
      })
      .eq("id", userId);
    if (error) throw new Error(error.message);
  },

  async createBusiness(payload: BusinessPayload, seedDemo = false): Promise<Business> {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured.");
    const { data, error } = await sb.rpc("create_business_with_owner", {
      p_name: payload.name,
      p_owner_name: payload.ownerName,
      p_category: payload.category,
      p_email: payload.email,
      p_phone: payload.phone,
      p_address: payload.address,
      p_city: payload.city,
      p_pin_code: payload.pinCode,
      p_description: payload.description,
      p_is_demo: seedDemo,
    });
    if (error) throw new Error(error.message);
    if (seedDemo && data?.id) {
      await sb.rpc("seed_demo_grocery_store", { p_business_id: data.id });
    }
    return mapBusinessRow(data as Record<string, unknown>);
  },

  async updateBusiness(businessId: string, payload: Partial<BusinessPayload>): Promise<Business> {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase is not configured.");
    const { data, error } = await sb
      .from("businesses")
      .update({
        name: payload.name,
        owner_name: payload.ownerName,
        category: payload.category,
        email: payload.email,
        phone: payload.phone,
        address: payload.address,
        city: payload.city,
        pin_code: payload.pinCode,
        description: payload.description,
      })
      .eq("id", businessId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapBusinessRow(data as Record<string, unknown>);
  },

  async loadBusinessWorkspace(businessId: string) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");

    const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const since7 = new Date(Date.now() - 7 * 86_400_000).toISOString();

    const [
      prodRes,
      batchRes,
      supRes,
      salesRes,
      movRes,
      poRes,
      campRes,
      notifRes,
      settingsRes,
      chatRes,
    ] = await Promise.all([
      sb
        .from("products")
        .select("*")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("created_at", { ascending: false }),
      sb
        .from("inventory_batches")
        .select("*")
        .eq("business_id", businessId)
        .order("expiry_date", { ascending: true }),
      sb
        .from("suppliers")
        .select("*")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("name"),
      sb
        .from("sales")
        .select("*, sale_items(*)")
        .eq("business_id", businessId)
        .order("sold_at", { ascending: false })
        .limit(120),
      sb
        .from("stock_movements")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(80),
      sb
        .from("purchase_orders")
        .select("*, purchase_order_items(*)")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(40),
      sb
        .from("marketing_campaigns")
        .select("*, campaign_products(product_id)")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(30),
      sb
        .from("notifications")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false })
        .limit(30),
      sb.from("business_settings").select("*").eq("business_id", businessId).maybeSingle(),
      sb
        .from("ai_chat_history")
        .select("*")
        .eq("business_id", businessId)
        .order("created_at", { ascending: true })
        .limit(40),
    ]);

    for (const r of [
      prodRes,
      batchRes,
      supRes,
      salesRes,
      movRes,
      poRes,
      campRes,
      notifRes,
      settingsRes,
    ]) {
      if (r.error) throw new Error(r.error.message);
    }

    const batches = (batchRes.data ?? []).map((b) => mapBatchRow(b as Record<string, unknown>));
    const nearestExpiryByProduct = new Map<string, string>();
    for (const b of batches) {
      if (
        b.quantity > 0 &&
        b.status !== "discarded" &&
        b.expiryDate &&
        !nearestExpiryByProduct.has(b.productId)
      ) {
        nearestExpiryByProduct.set(b.productId, b.expiryDate);
      }
    }

    const sales: Sale[] = (salesRes.data ?? []).map((s) => {
      const row = s as Record<string, unknown>;
      const rawItems = (row["sale_items"] as Array<Record<string, unknown>> | undefined) ?? [];
      return {
        id: String(row["id"]),
        saleNumber: String(row["sale_number"]),
        customerName: String(row["customer_name"] ?? "Walk-in customer"),
        customerPhone: row["customer_phone"] ? String(row["customer_phone"]) : undefined,
        paymentMethod: (row["payment_method"] as Sale["paymentMethod"]) ?? "cash",
        subtotal: Number(row["subtotal"] ?? 0),
        discountAmount: Number(row["discount_amount"] ?? 0),
        totalAmount: Number(row["total_amount"] ?? 0),
        totalCogs: Number(row["total_cogs"] ?? 0),
        grossProfit: Number(row["gross_profit"] ?? 0),
        soldAt: String(row["sold_at"]),
        isDemo: Boolean(row["is_demo"]),
        items: rawItems.map((si) => ({
          id: String(si["id"]),
          productId: String(si["product_id"]),
          productName: String(si["product_name"]),
          quantity: Number(si["quantity"]),
          unitPrice: Number(si["unit_price"]),
          unitCost: Number(si["unit_cost"]),
          discountPercent: Number(si["discount_percent"] ?? 0),
          lineTotal: Number(si["line_total"]),
          lineCogs: Number(si["line_cogs"]),
        })),
      };
    });

    const sold7Map = new Map<string, number>();
    const sold30Map = new Map<string, number>();
    const lastSoldMap = new Map<string, string>();
    for (const sale of sales) {
      for (const item of sale.items) {
        if (sale.soldAt >= since30) {
          sold30Map.set(item.productId, (sold30Map.get(item.productId) ?? 0) + item.quantity);
        }
        if (sale.soldAt >= since7) {
          sold7Map.set(item.productId, (sold7Map.get(item.productId) ?? 0) + item.quantity);
        }
        const prev = lastSoldMap.get(item.productId);
        if (!prev || sale.soldAt > prev) lastSoldMap.set(item.productId, sale.soldAt);
      }
    }

    const products = (prodRes.data ?? []).map((p) =>
      mapProductRow(
        p as Record<string, unknown>,
        nearestExpiryByProduct,
        sold7Map,
        sold30Map,
        lastSoldMap,
      ),
    );
    const productNameMap = new Map(products.map((p) => [p.id, p.name]));
    const suppliers = (supRes.data ?? []).map((s) =>
      mapSupplierRow(s as Record<string, unknown>, products),
    );
    const supplierNameMap = new Map(suppliers.map((s) => [s.id, s.name]));

    const movements: StockMovement[] = (movRes.data ?? []).map((m) => {
      const row = m as Record<string, unknown>;
      const pid = String(row["product_id"]);
      return {
        id: String(row["id"]),
        productId: pid,
        productName: productNameMap.get(pid) ?? "Product",
        batchId: row["batch_id"] ? String(row["batch_id"]) : undefined,
        movementType: row["movement_type"] as StockMovement["movementType"],
        quantityDelta: Number(row["quantity_delta"]),
        quantityBefore: Number(row["quantity_before"]),
        quantityAfter: Number(row["quantity_after"]),
        unitCost: Number(row["unit_cost"] ?? 0),
        reason: String(row["reason"] ?? ""),
        createdAt: String(row["created_at"]),
      };
    });

    const purchaseOrders: PurchaseOrder[] = (poRes.data ?? []).map((po) => {
      const row = po as Record<string, unknown>;
      const sid = String(row["supplier_id"] ?? "");
      const rawItems =
        (row["purchase_order_items"] as Array<Record<string, unknown>> | undefined) ?? [];
      return {
        id: String(row["id"]),
        poNumber: String(row["po_number"]),
        supplierId: sid,
        supplierName: supplierNameMap.get(sid) ?? "Supplier",
        status: row["status"] as PurchaseOrder["status"],
        expectedDeliveryDate: row["expected_delivery_date"]
          ? String(row["expected_delivery_date"])
          : undefined,
        orderedAt: row["ordered_at"] ? String(row["ordered_at"]) : undefined,
        receivedAt: row["received_at"] ? String(row["received_at"]) : undefined,
        subtotal: Number(row["subtotal"] ?? 0),
        notes: row["notes"] ? String(row["notes"]) : undefined,
        createdAt: String(row["created_at"]),
        items: rawItems.map((item) => {
          const pid = String(item["product_id"]);
          return {
            id: String(item["id"]),
            productId: pid,
            productName: productNameMap.get(pid) ?? "Product",
            quantityOrdered: Number(item["quantity_ordered"]),
            quantityReceived: Number(item["quantity_received"] ?? 0),
            unitCost: Number(item["unit_cost"] ?? 0),
            lineTotal: Number(item["line_total"] ?? 0),
            expiryDate: item["expiry_date"] ? String(item["expiry_date"]) : undefined,
            batchNumber: item["batch_number"] ? String(item["batch_number"]) : undefined,
          };
        }),
      };
    });

    const campaigns: MarketingCampaign[] = (campRes.data ?? []).map((c) => {
      const row = c as Record<string, unknown>;
      const cp = (row["campaign_products"] as Array<{ product_id: string }> | undefined) ?? [];
      return {
        id: String(row["id"]),
        title: String(row["title"]),
        headline: String(row["headline"] ?? ""),
        description: String(row["description"] ?? ""),
        objective: String(row["objective"] ?? ""),
        discountPercentage: Number(row["discount_percentage"] ?? 15),
        durationDays: Number(row["duration_days"] ?? 2),
        targetAudience: String(row["target_audience"] ?? ""),
        language: String(row["language"] ?? "English"),
        channel: String(row["channel"] ?? "WhatsApp"),
        whatsappMessage: String(row["whatsapp_message"] ?? ""),
        whatsappShareUrl: String(row["whatsapp_share_url"] ?? ""),
        socialCaption: String(row["social_caption"] ?? ""),
        instoreDisplayText: String(row["instore_display_text"] ?? ""),
        posterHeadline: String(row["poster_headline"] ?? ""),
        posterSubtext: String(row["poster_subtext"] ?? ""),
        status: (row["status"] as MarketingCampaign["status"]) ?? "ready",
        projectedSellThroughPct: Number(row["projected_sell_through_pct"] ?? 65),
        estimatedRescueValue: Number(row["estimated_rescue_value"] ?? 0),
        productIds: cp.map((x) => x.product_id),
        createdAt: String(row["created_at"]),
      };
    });

    const notifications: NotificationItem[] = (notifRes.data ?? []).map((n) => {
      const row = n as Record<string, unknown>;
      return {
        id: String(row["id"]),
        type: row["notification_type"] as NotificationItem["type"],
        title: String(row["title"]),
        message: String(row["message"]),
        actionRoute: String(row["action_route"] ?? "/workspace/overview"),
        severity: (row["severity"] as NotificationItem["severity"]) ?? "info",
        isRead: Boolean(row["is_read"]),
        createdAt: String(row["created_at"]),
      };
    });

    const sRow = settingsRes.data as Record<string, unknown> | null;
    const settings: BusinessSettings = sRow
      ? {
          allowNegativeStock: Boolean(sRow["allow_negative_stock"]),
          deadStockDays: Number(sRow["dead_stock_days"] ?? 21),
          expiryWarningDays: Number(sRow["expiry_warning_days"] ?? 7),
          targetMarginPct: Number(sRow["target_margin_pct"] ?? 25),
          currencyCode: "INR",
          timezone: String(sRow["timezone"] ?? "Asia/Kolkata"),
          notifyDailyPulse: Boolean(sRow["notify_daily_pulse"]),
          notifyExpiryAlerts: Boolean(sRow["notify_expiry_alerts"]),
          notifyLowStock: Boolean(sRow["notify_low_stock"]),
          notifyPoUpdates: Boolean(sRow["notify_po_updates"]),
        }
      : defaultBusinessSettings;

    const chatHistory: ChatMessage[] = (chatRes.data ?? []).map((c) => {
      const row = c as Record<string, unknown>;
      return {
        id: String(row["id"]),
        who: row["role"] === "user" ? "you" : "ai",
        text: String(row["content"]),
        intent: row["intent"] ? String(row["intent"]) : undefined,
        createdAt: String(row["created_at"]),
      };
    });

    return {
      products,
      batches,
      suppliers,
      sales,
      movements,
      purchaseOrders,
      campaigns,
      notifications,
      settings,
      chatHistory,
    };
  },

  // Backward-compatible demo loaders
  async listProducts(): Promise<Product[]> {
    return structuredClone(initialProducts);
  },
  async listSuppliers(): Promise<Supplier[]> {
    return structuredClone(initialSuppliers);
  },
  async listActivities(): Promise<Activity[]> {
    return structuredClone(initialActivities);
  },

  getDemoWorkspaceSeed() {
    return {
      businesses: structuredClone(demoBusinesses),
      products: structuredClone([
        ...initialProducts,
        ...sahyadriProducts,
        ...bakeryProducts,
        ...pharmacyProducts,
        ...boutiqueProducts,
      ]),
      batches: structuredClone([
        ...initialBatches,
        ...sahyadriBatches,
        ...bakeryBatches,
        ...pharmacyBatches,
        ...boutiqueBatches,
      ]),
      suppliers: structuredClone([
        ...initialSuppliers,
        ...bakerySuppliers,
        ...pharmacySuppliers,
        ...boutiqueSuppliers,
      ]),
      sales: structuredClone(initialDemoSales),
      movements: structuredClone(initialStockMovements),
      purchaseOrders: structuredClone(initialPurchaseOrders),
      campaigns: structuredClone(initialCampaigns),
      activities: structuredClone(initialActivities),
      settings: structuredClone(defaultBusinessSettings),
    };
  },

  /** Returns demo products for a specific business in demo/offline mode. */
  getDemoProductsForBusiness(businessId: string): Product[] {
    if (businessId === "demo-biz-2") return structuredClone(sahyadriProducts);
    if (businessId === "demo-biz-3") return structuredClone(bakeryProducts);
    if (businessId === "demo-biz-4") return structuredClone(pharmacyProducts);
    if (businessId === "demo-biz-5") return structuredClone(boutiqueProducts);
    return structuredClone(initialProducts);
  },

  /** Returns the complete isolated demo dataset for a given store. */
  getDemoStoreDataForBusiness(businessId: string, businessName?: string, seedDemo = true) {
    const nameHint = (businessName ?? "").toLowerCase();
    if (nameHint.includes("bakery") || nameHint.includes("bake")) {
      const storeName = businessName ?? "Bakery";
      const categoryData = buildCategorySales("demo-biz-3", storeName, bakeryProducts);
      return {
        products: structuredClone(bakeryProducts),
        batches: structuredClone(bakeryBatches),
        suppliers: structuredClone(bakerySuppliers),
        sales: categoryData.sales,
        movements: categoryData.movements,
        purchaseOrders: [] as PurchaseOrder[],
        campaigns: [] as MarketingCampaign[],
        notifications: [] as NotificationItem[],
        settings: structuredClone(defaultBusinessSettings),
        activities: [
          {
            id: "bakery-current-sale",
            title: "Bakery sale recorded",
            detail: `${storeName} · fresh counter sale`,
            time: "18 min ago",
            icon: "₹",
          },
          {
            id: "bakery-current-stock",
            title: "Near-expiry batch",
            detail: "Eggless Cheesecake Slice · 2 days left",
            time: "Today",
            icon: "!",
          },
          {
            id: "bakery-current-supplier",
            title: "Supplier catalog synced",
            detail: "FreshCrust Flour Mills · ready for reorder",
            time: "Yesterday",
            icon: "↓",
          },
        ] as Activity[],
        chatHistory: [
          {
            who: "ai" as const,
            text: `Namaste — I'm Grozi AI, connected to ${storeName}. Ask me about bakery demand, expiry rescue, low stock, or fresh-batch reorders.`,
          },
        ] as ChatMessage[],
      };
    }
    if (
      nameHint.includes("pharmacy") ||
      nameHint.includes("wellness") ||
      nameHint.includes("medical")
    ) {
      const storeName = businessName ?? "Pharmacy";
      const categoryData = buildCategorySales("demo-biz-4", storeName, pharmacyProducts);
      return {
        products: structuredClone(pharmacyProducts),
        batches: structuredClone(pharmacyBatches),
        suppliers: structuredClone(pharmacySuppliers),
        sales: categoryData.sales,
        movements: categoryData.movements,
        purchaseOrders: [] as PurchaseOrder[],
        campaigns: [] as MarketingCampaign[],
        notifications: [] as NotificationItem[],
        settings: structuredClone(defaultBusinessSettings),
        activities: [
          {
            id: "pharmacy-current-sale",
            title: "Pharmacy sale recorded",
            detail: `${storeName} · counter sale`,
            time: "18 min ago",
            icon: "₹",
          },
          {
            id: "pharmacy-current-stock",
            title: "Low stock alert",
            detail: "Vitamin C 500mg · reorder soon",
            time: "Today",
            icon: "!",
          },
          {
            id: "pharmacy-current-supplier",
            title: "Supplier catalog synced",
            detail: "AsterGen Pharma Distribution · ready for reorder",
            time: "Yesterday",
            icon: "↓",
          },
        ] as Activity[],
        chatHistory: [
          {
            who: "ai" as const,
            text: `Namaste — I'm Grozi AI, connected to ${storeName}. Ask me about pharmacy demand, expiry dates, low stock, or supplier reorders.`,
          },
        ] as ChatMessage[],
      };
    }
    if (
      nameHint.includes("boutique") ||
      nameHint.includes("fashion") ||
      nameHint.includes("rangrez")
    ) {
      const storeName = businessName ?? "Boutique";
      const categoryData = buildCategorySales("demo-biz-5", storeName, boutiqueProducts);
      return {
        products: structuredClone(boutiqueProducts),
        batches: structuredClone(boutiqueBatches),
        suppliers: structuredClone(boutiqueSuppliers),
        sales: categoryData.sales,
        movements: categoryData.movements,
        purchaseOrders: [] as PurchaseOrder[],
        campaigns: [] as MarketingCampaign[],
        notifications: [] as NotificationItem[],
        settings: structuredClone(defaultBusinessSettings),
        activities: [
          {
            id: "boutique-current-sale",
            title: "Boutique sale recorded",
            detail: `${storeName} · counter sale`,
            time: "18 min ago",
            icon: "₹",
          },
          {
            id: "boutique-current-stock",
            title: "Low stock alert",
            detail: "Festive Mirror Work Jacket · reorder soon",
            time: "Today",
            icon: "!",
          },
          {
            id: "boutique-current-supplier",
            title: "Supplier catalog synced",
            detail: "Rangrez Textile Collective · ready for reorder",
            time: "Yesterday",
            icon: "↓",
          },
        ] as Activity[],
        chatHistory: [
          {
            who: "ai" as const,
            text: `Namaste — I'm Grozi AI, connected to ${storeName}. Ask me about apparel demand, slow-moving stock, collections, or supplier reorders.`,
          },
        ] as ChatMessage[],
      };
    }
    if (businessId === "demo-biz-2") {
      return {
        products: structuredClone(sahyadriProducts),
        batches: structuredClone(sahyadriBatches),
        suppliers: structuredClone(initialSuppliers),
        sales: structuredClone(sahyadriDemoSales),
        movements: structuredClone(sahyadriStockMovements),
        purchaseOrders: structuredClone(sahyadriPurchaseOrders),
        campaigns: structuredClone(sahyadriCampaigns),
        notifications: [] as NotificationItem[],
        settings: structuredClone(defaultBusinessSettings),
        activities: structuredClone(sahyadriActivities),
        chatHistory: [
          {
            who: "ai" as const,
            text: "Namaste Aditi — I'm Grozi AI, connected to Sahyadri Daily Basket (Pune regional catalog). Ask me about Alphonso mango stock, Solkadhi expiry rescue, or Pune store analytics.",
          },
        ] as ChatMessage[],
      };
    }

    const categoryStores: Record<
      string,
      {
        name: string;
        products: Product[];
        batches: InventoryBatch[];
        suppliers: Supplier[];
        lowStockName: string;
      }
    > = {
      "demo-biz-3": {
        name: "Mithila Artisan Bakery",
        products: bakeryProducts,
        batches: bakeryBatches,
        suppliers: bakerySuppliers,
        lowStockName: "Eggless Cheesecake Slice",
      },
      "demo-biz-4": {
        name: "Seva Wellness Pharmacy",
        products: pharmacyProducts,
        batches: pharmacyBatches,
        suppliers: pharmacySuppliers,
        lowStockName: "Vitamin C 500mg",
      },
      "demo-biz-5": {
        name: "Rangrez Fashion Boutique",
        products: boutiqueProducts,
        batches: boutiqueBatches,
        suppliers: boutiqueSuppliers,
        lowStockName: "Festive Mirror Work Jacket",
      },
    };
    const categoryStore = categoryStores[businessId];
    if (categoryStore) {
      const storeName = businessName ?? categoryStore.name;
      const categoryData = buildCategorySales(businessId, storeName, categoryStore.products);
      return {
        products: structuredClone(categoryStore.products),
        batches: structuredClone(categoryStore.batches),
        suppliers: structuredClone(categoryStore.suppliers),
        sales: categoryData.sales,
        movements: categoryData.movements,
        purchaseOrders: [] as PurchaseOrder[],
        campaigns: [] as MarketingCampaign[],
        notifications: [] as NotificationItem[],
        settings: structuredClone(defaultBusinessSettings),
        activities: [
          {
            id: `${businessId}-activity-sale`,
            title: "Recent sale recorded",
            detail: `${storeName} · UPI and card payments`,
            time: "18 min ago",
            icon: "₹",
          },
          {
            id: `${businessId}-activity-stock`,
            title: "Low stock alert",
            detail: `${categoryStore.lowStockName} needs restocking`,
            time: "Today",
            icon: "!",
          },
          {
            id: `${businessId}-activity-supplier`,
            title: "Supplier catalog synced",
            detail: `${categoryStore.suppliers[0]?.name ?? "Supplier"} · ready for reorder`,
            time: "Yesterday",
            icon: "↓",
          },
        ] as Activity[],
        chatHistory: [
          {
            who: "ai" as const,
            text: `Namaste — I'm Grozi AI, connected to ${storeName}. Ask me about category demand, low stock, expiry rescue, reorders, or sales performance.`,
          },
        ] as ChatMessage[],
      };
    }

    if (businessId === "demo-biz-1" || seedDemo) {
      const storeLabel = businessName ?? "Annapurna Kirana & Fresh Mart";
      return {
        products: structuredClone(initialProducts).map((p) => ({ ...p, businessId })),
        batches: structuredClone(initialBatches),
        suppliers: structuredClone(initialSuppliers),
        sales: structuredClone(initialDemoSales),
        movements: structuredClone(initialStockMovements),
        purchaseOrders: structuredClone(initialPurchaseOrders),
        campaigns: structuredClone(initialCampaigns),
        notifications: [] as NotificationItem[],
        settings: structuredClone(defaultBusinessSettings),
        activities: structuredClone(initialActivities),
        chatHistory: [
          {
            who: "ai" as const,
            text: `Namaste — I'm Grozi AI, connected to ${storeLabel}. Ask me about reorders, expiry rescue, slow-moving stock, or store performance.`,
          },
        ] as ChatMessage[],
      };
    }

    // Newly registered/created empty store in demo mode
    const storeLabel = businessName ?? "your new store";
    return {
      products: [] as Product[],
      batches: [] as InventoryBatch[],
      suppliers: structuredClone(initialSuppliers),
      sales: [] as Sale[],
      movements: [] as StockMovement[],
      purchaseOrders: [] as PurchaseOrder[],
      campaigns: [] as MarketingCampaign[],
      notifications: [] as NotificationItem[],
      settings: structuredClone(defaultBusinessSettings),
      activities: [
        {
          id: `act-${crypto.randomUUID()}`,
          title: "Store created",
          detail: `${storeLabel} is ready. Add products in Inventory or scan barcodes in Vision.`,
          time: "Just now",
          icon: "🏪",
        },
      ] as Activity[],
      chatHistory: [
        {
          who: "ai" as const,
          text: `Welcome to ${storeLabel}! Your store workspace is live and isolated. Add products in Inventory or ask me how to set up your first stock & UPI promos.`,
        },
      ] as ChatMessage[],
    };
  },

  async createProduct(
    draft: ProductDraft,
    businessId?: string,
  ): Promise<{ product: Product; batch?: InventoryBatch | undefined }> {
    const sb = getSupabaseClient();
    if (!sb || !businessId) {
      return { product: { ...draft, id: `p-${crypto.randomUUID()}` } };
    }

    const { data: prod, error } = await sb
      .from("products")
      .insert({
        business_id: businessId,
        name: draft.name,
        sku: draft.sku,
        barcode: draft.barcode || null,
        category_name: draft.category || "Produce",
        description: draft.description ?? "",
        unit: draft.unit || "each",
        purchase_price: draft.cost,
        selling_price: draft.price,
        stock_quantity: draft.stock,
        min_stock_threshold: draft.minStock,
        supplier_id: draft.supplierId || null,
        image_url: draft.imageUrl || null,
        icon: draft.icon || "📦",
      })
      .select("*")
      .single();

    if (error) throw new Error(error.message);

    let batch: InventoryBatch | undefined;
    if (draft.stock > 0 || draft.expiryDate) {
      const { data: batchRow, error: batchErr } = await sb
        .from("inventory_batches")
        .insert({
          business_id: businessId,
          product_id: prod.id,
          batch_number: `${draft.sku}-INIT`,
          quantity: draft.stock,
          initial_quantity: draft.stock,
          purchase_price: draft.cost,
          manufacturing_date: draft.manufacturingDate || null,
          expiry_date: draft.expiryDate || null,
          supplier_id: draft.supplierId || null,
          status: draft.stock === 0 ? "exhausted" : "active",
        })
        .select("*")
        .single();
      if (!batchErr && batchRow) batch = mapBatchRow(batchRow as Record<string, unknown>);
    }

    await sb.from("stock_movements").insert({
      business_id: businessId,
      product_id: prod.id,
      batch_id: batch?.id ?? null,
      movement_type: "initial_stock",
      quantity_delta: draft.stock,
      quantity_before: 0,
      quantity_after: draft.stock,
      unit_cost: draft.cost,
      reason: "Product created",
    });

    const expiryMap = new Map<string, string>();
    if (draft.expiryDate) expiryMap.set(prod.id, draft.expiryDate);
    return { product: mapProductRow(prod as Record<string, unknown>, expiryMap), batch };
  },

  async updateProduct(id: string, changes: ProductDraft, businessId?: string): Promise<Product> {
    const sb = getSupabaseClient();
    if (!sb || !businessId) {
      return { ...changes, id };
    }
    const { data, error } = await sb
      .from("products")
      .update({
        name: changes.name,
        sku: changes.sku,
        barcode: changes.barcode || null,
        category_name: changes.category,
        description: changes.description ?? "",
        unit: changes.unit,
        purchase_price: changes.cost,
        selling_price: changes.price,
        stock_quantity: changes.stock,
        min_stock_threshold: changes.minStock,
        supplier_id: changes.supplierId || null,
        image_url: changes.imageUrl || null,
        icon: changes.icon || "📦",
      })
      .eq("id", id)
      .eq("business_id", businessId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const expiryMap = new Map<string, string>();
    if (changes.expiryDate) expiryMap.set(id, changes.expiryDate);
    return mapProductRow(data as Record<string, unknown>, expiryMap);
  },

  async deleteProduct(id: string, businessId?: string) {
    const sb = getSupabaseClient();
    if (!sb || !businessId) return;
    // Soft-delete preserves historical sales & audit trail integrity
    const { error } = await sb
      .from("products")
      .update({ is_active: false })
      .eq("id", id)
      .eq("business_id", businessId);
    if (error) throw new Error(error.message);
  },

  async adjustStock(
    businessId: string,
    productId: string,
    delta: number,
    reason: string,
    batchId?: string,
  ): Promise<Product> {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const { data, error } = await sb.rpc("adjust_inventory_stock", {
      p_business_id: businessId,
      p_product_id: productId,
      p_delta: delta,
      p_reason: reason,
      p_batch_id: batchId ?? null,
    });
    if (error) throw new Error(error.message);
    return mapProductRow(data as Record<string, unknown>);
  },

  async createBatch(businessId: string, draft: BatchDraft): Promise<InventoryBatch> {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const { data, error } = await sb
      .from("inventory_batches")
      .insert({
        business_id: businessId,
        product_id: draft.productId,
        batch_number: draft.batchNumber,
        quantity: draft.quantity,
        initial_quantity: draft.quantity,
        purchase_price: draft.purchasePrice,
        manufacturing_date: draft.manufacturingDate || null,
        expiry_date: draft.expiryDate || null,
        supplier_id: draft.supplierId || null,
        status: draft.quantity === 0 ? "exhausted" : "active",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (draft.quantity > 0) {
      await sb.rpc("adjust_inventory_stock", {
        p_business_id: businessId,
        p_product_id: draft.productId,
        p_delta: draft.quantity,
        p_reason: `Batch ${draft.batchNumber} added`,
        p_batch_id: data.id,
      });
    }
    return mapBatchRow(data as Record<string, unknown>);
  },

  async uploadProductImage(businessId: string, file: File): Promise<string> {
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      throw new Error("Only PNG, JPEG, or WebP images are allowed.");
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new Error("Image must be 5 MB or smaller.");
    }
    const sb = getSupabaseClient();
    if (!sb) {
      return URL.createObjectURL(file);
    }
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${businessId}/products/${crypto.randomUUID()}.${ext}`;
    const { error } = await sb.storage.from("grozi-assets").upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) throw new Error(error.message);
    const { data } = sb.storage.from("grozi-assets").getPublicUrl(path);
    return data.publicUrl;
  },

  async recordSale(businessId: string, draft: SaleDraft) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const { data, error } = await sb.rpc("record_sale_transaction", {
      p_business_id: businessId,
      p_items: draft.items.map((i) => ({
        product_id: i.productId,
        quantity: i.quantity,
        unit_price: i.unitPrice,
        discount_percent: i.discountPercent ?? 0,
      })),
      p_customer_name: draft.customerName,
      p_customer_phone: draft.customerPhone ?? "",
      p_payment_method: draft.paymentMethod,
      p_notes: draft.notes ?? "",
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async createSupplier(businessId: string, draft: Omit<Supplier, "id">): Promise<Supplier> {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const { data, error } = await sb
      .from("suppliers")
      .insert({
        business_id: businessId,
        name: draft.name,
        contact_person: draft.contact,
        phone: draft.phone,
        email: draft.email,
        address: draft.address ?? "",
        lead_days: draft.leadDays,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return mapSupplierRow(data as Record<string, unknown>, []);
  },

  async createPurchaseOrder(businessId: string, draft: PurchaseOrderDraft): Promise<PurchaseOrder> {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const subtotal = +draft.items
      .reduce((s, i) => s + i.quantityOrdered * i.unitCost, 0)
      .toFixed(2);
    const poNumber = `PO-${Math.floor(1000 + Math.random() * 9000)}`;
    const status = draft.status ?? "ordered";
    const { data: po, error } = await sb
      .from("purchase_orders")
      .insert({
        business_id: businessId,
        supplier_id: draft.supplierId,
        po_number: poNumber,
        status,
        expected_delivery_date: draft.expectedDeliveryDate || null,
        ordered_at: status === "ordered" ? new Date().toISOString() : null,
        subtotal,
        notes: draft.notes ?? "",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    const { error: itemsErr } = await sb.from("purchase_order_items").insert(
      draft.items.map((item) => ({
        business_id: businessId,
        purchase_order_id: po.id,
        product_id: item.productId,
        quantity_ordered: item.quantityOrdered,
        unit_cost: item.unitCost,
        expiry_date: item.expiryDate || null,
        batch_number: item.batchNumber || null,
      })),
    );
    if (itemsErr) throw new Error(itemsErr.message);

    return {
      id: po.id,
      poNumber: po.po_number,
      supplierId: po.supplier_id,
      status: po.status,
      expectedDeliveryDate: po.expected_delivery_date ?? undefined,
      orderedAt: po.ordered_at ?? undefined,
      subtotal: Number(po.subtotal),
      notes: po.notes ?? undefined,
      createdAt: po.created_at,
      items: draft.items.map((item) => ({
        id: crypto.randomUUID(),
        productId: item.productId,
        quantityOrdered: item.quantityOrdered,
        quantityReceived: 0,
        unitCost: item.unitCost,
        lineTotal: +(item.quantityOrdered * item.unitCost).toFixed(2),
        expiryDate: item.expiryDate,
        batchNumber: item.batchNumber,
      })),
    };
  },

  async receivePurchaseOrder(businessId: string, purchaseOrderId: string) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const { data, error } = await sb.rpc("receive_purchase_order", {
      p_business_id: businessId,
      p_purchase_order_id: purchaseOrderId,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async updateBusinessSettings(businessId: string, settings: BusinessSettings) {
    const sb = getSupabaseClient();
    if (!sb) throw new Error("Supabase not configured.");
    const { error } = await sb.from("business_settings").upsert(
      {
        business_id: businessId,
        allow_negative_stock: settings.allowNegativeStock,
        dead_stock_days: settings.deadStockDays,
        expiry_warning_days: settings.expiryWarningDays,
        target_margin_pct: settings.targetMarginPct,
        currency_code: settings.currencyCode,
        timezone: settings.timezone,
        notify_daily_pulse: settings.notifyDailyPulse,
        notify_expiry_alerts: settings.notifyExpiryAlerts,
        notify_low_stock: settings.notifyLowStock,
        notify_po_updates: settings.notifyPoUpdates,
      },
      { onConflict: "business_id" },
    );
    if (error) throw new Error(error.message);
  },

  async markNotificationRead(businessId: string, notificationId: string) {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb
      .from("notifications")
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("business_id", businessId);
  },

  async saveCampaignToDb(
    businessId: string,
    campaign: Omit<MarketingCampaign, "id" | "createdAt">,
  ): Promise<MarketingCampaign> {
    const sb = getSupabaseClient();
    if (!sb) {
      return {
        ...campaign,
        id: `camp-${crypto.randomUUID()}`,
        createdAt: new Date().toISOString(),
      };
    }
    const { data, error } = await sb
      .from("marketing_campaigns")
      .insert({
        business_id: businessId,
        title: campaign.title,
        headline: campaign.headline,
        description: campaign.description,
        objective: campaign.objective,
        discount_percentage: campaign.discountPercentage,
        duration_days: campaign.durationDays,
        target_audience: campaign.targetAudience,
        language: campaign.language,
        channel: campaign.channel,
        whatsapp_message: campaign.whatsappMessage,
        whatsapp_share_url: campaign.whatsappShareUrl,
        social_caption: campaign.socialCaption,
        instore_display_text: campaign.instoreDisplayText,
        poster_headline: campaign.posterHeadline,
        poster_subtext: campaign.posterSubtext,
        status: campaign.status,
        projected_sell_through_pct: campaign.projectedSellThroughPct,
        estimated_rescue_value: campaign.estimatedRescueValue,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { ...campaign, id: data.id, createdAt: data.created_at };
  },

  async updateCampaignStatus(
    businessId: string,
    campaignId: string,
    status: MarketingCampaign["status"],
  ) {
    const sb = getSupabaseClient();
    if (!sb) return;
    const { error } = await sb
      .from("marketing_campaigns")
      .update({ status })
      .eq("id", campaignId)
      .eq("business_id", businessId);
    if (error) throw new Error(error.message);
  },

  async saveChatTurn(
    businessId: string,
    userId: string,
    userText: string,
    aiText: string,
    intent: string,
  ) {
    const sb = getSupabaseClient();
    if (!sb) return;
    await sb.from("ai_chat_history").insert([
      { business_id: businessId, user_id: userId, role: "user", content: userText, intent },
      { business_id: businessId, user_id: userId, role: "assistant", content: aiText, intent },
    ]);
  },

  async askCopilotServer(
    payload: Record<string, unknown>,
  ): Promise<{ answer: string; intent: string; model: string; usedFallback: boolean }> {
    const response = await fetch("/api/ai/copilot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Copilot request failed");
    return data;
  },

  async generatePromotionServer(payload: Record<string, unknown>): Promise<{
    title: string;
    headline: string;
    description: string;
    whatsappMessage: string;
    whatsappShareUrl: string;
    socialCaption: string;
    instoreDisplayText: string;
    posterHeadline: string;
    posterSubtext: string;
    model: string;
    usedFallback: boolean;
  }> {
    const response = await fetch("/api/ai/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Promotion generation failed");
    return data;
  },

  async fetchStoreWeather(city: string): Promise<{
    city: string;
    avgMaxTemp: number | null;
    totalRainMm: number | null;
    source: string;
    seasonLabel: string;
    seasonTip: string;
    weatherSignal: string;
  }> {
    const response = await fetch(`/api/intelligence/weather?city=${encodeURIComponent(city)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Could not fetch store weather");
    return data;
  },

  async parseInvoiceServer(invoiceText: string): Promise<{
    supplierName: string;
    model: string;
    items: Array<{
      name: string;
      sku: string;
      category: string;
      unit: string;
      stock: number;
      cost: number;
      price: number;
      expiryDate?: string;
    }>;
  }> {
    const response = await fetch("/api/ai/parse-invoice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invoiceText }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Invoice parsing failed");
    return data;
  },

  async transcribeVoiceAudio(audioBlob: Blob, languageCode: string): Promise<string> {
    const formData = new FormData();
    formData.append("audio", audioBlob, "voice-query.webm");
    formData.append("language", languageCode);
    const response = await fetch("/api/ai/voice-transcribe", {
      method: "POST",
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Voice transcription failed");
    return String(data.text ?? "");
  },

  async askVoiceAdvisorServer(payload: Record<string, unknown>): Promise<{
    speechText: string;
    model: string;
    usedFallback: boolean;
  }> {
    const response = await fetch("/api/ai/voice-advisor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error ?? "Voice advisor request failed");
    return data;
  },

  async synthesizeVoiceTts(text: string, lang: string): Promise<Blob> {
    const response = await fetch("/api/ai/voice-tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, lang }),
    });
    if (!response.ok) throw new Error("Server speech synthesis failed");
    return response.blob();
  },
};
