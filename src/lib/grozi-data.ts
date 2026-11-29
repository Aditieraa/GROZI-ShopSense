export type StockStatus =
  "Healthy" | "Low stock" | "Out of stock" | "Overstocked" | "Near expiry" | "Dead stock";

export type Product = {
  id: string;
  businessId?: string | undefined;
  name: string;
  sku: string;
  brand?: string | undefined;
  category: string;
  subCategory?: string | undefined;
  unit: string;
  cost: number;
  price: number;
  marketPrice?: number | undefined;
  rating?: number | undefined;
  stock: number;
  minStock: number;
  maxStock?: number | undefined;
  supplierId: string;
  barcode?: string | undefined;
  description?: string | undefined;
  imageUrl?: string | undefined;
  manufacturingDate?: string | undefined;
  expiryDate?: string | undefined;
  icon: string;
  sold7: number;
  sold30?: number | undefined;
  lastSoldAt?: string | undefined;
  isDemo?: boolean | undefined;
};

export type InventoryBatch = {
  id: string;
  productId: string;
  batchNumber: string;
  quantity: number;
  initialQuantity: number;
  purchasePrice: number;
  manufacturingDate?: string | undefined;
  expiryDate?: string | undefined;
  supplierId?: string | undefined;
  purchaseOrderId?: string | undefined;
  status: "active" | "exhausted" | "expired" | "discarded";
  receivedAt: string;
};

export type BatchDraft = {
  productId: string;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  manufacturingDate?: string | undefined;
  expiryDate?: string | undefined;
  supplierId?: string | undefined;
};

export type Supplier = {
  id: string;
  businessId?: string | undefined;
  name: string;
  contact: string;
  phone: string;
  email: string;
  address?: string | undefined;
  leadDays: number;
  products: string[];
};

export type SaleItem = {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  discountPercent: number;
  lineTotal: number;
  lineCogs: number;
};

export type Sale = {
  id: string;
  saleNumber: string;
  customerName: string;
  customerPhone?: string | undefined;
  paymentMethod: "cash" | "upi" | "card" | "credit";
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  totalCogs: number;
  grossProfit: number;
  soldAt: string;
  isDemo?: boolean | undefined;
  items: SaleItem[];
};

export type SaleDraft = {
  customerName: string;
  customerPhone?: string | undefined;
  paymentMethod: "cash" | "upi" | "card" | "credit";
  notes?: string | undefined;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice?: number | undefined;
    discountPercent?: number | undefined;
  }>;
};

export type StockMovement = {
  id: string;
  productId: string;
  productName?: string | undefined;
  batchId?: string | undefined;
  movementType:
    | "purchase_receipt"
    | "sale"
    | "adjustment_in"
    | "adjustment_out"
    | "expiry_writeoff"
    | "return"
    | "initial_stock";
  quantityDelta: number;
  quantityBefore: number;
  quantityAfter: number;
  unitCost: number;
  reason: string;
  createdAt: string;
};

export type PurchaseOrderItem = {
  id: string;
  productId: string;
  productName?: string | undefined;
  quantityOrdered: number;
  quantityReceived: number;
  unitCost: number;
  lineTotal: number;
  expiryDate?: string | undefined;
  batchNumber?: string | undefined;
};

export type PurchaseOrder = {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName?: string | undefined;
  status: "draft" | "ordered" | "partially_received" | "received" | "cancelled";
  expectedDeliveryDate?: string | undefined;
  orderedAt?: string | undefined;
  receivedAt?: string | undefined;
  subtotal: number;
  notes?: string | undefined;
  createdAt: string;
  items: PurchaseOrderItem[];
};

export type PurchaseOrderDraft = {
  supplierId: string;
  expectedDeliveryDate?: string | undefined;
  notes?: string | undefined;
  status?: "draft" | "ordered" | undefined;
  items: Array<{
    productId: string;
    quantityOrdered: number;
    unitCost: number;
    expiryDate?: string | undefined;
    batchNumber?: string | undefined;
  }>;
};

export type MarketingCampaign = {
  id: string;
  title: string;
  headline: string;
  description: string;
  objective: string;
  discountPercentage: number;
  durationDays: number;
  targetAudience: string;
  language: string;
  channel: string;
  whatsappMessage: string;
  whatsappShareUrl: string;
  socialCaption: string;
  instoreDisplayText: string;
  posterHeadline: string;
  posterSubtext: string;
  status: "draft" | "ready" | "active" | "completed" | "archived";
  projectedSellThroughPct: number;
  estimatedRescueValue: number;
  productIds: string[];
  createdAt: string;
};

export type NotificationItem = {
  id: string;
  type:
    | "low_stock"
    | "out_of_stock"
    | "upcoming_expiry"
    | "expired_batch"
    | "predicted_stockout"
    | "dead_stock"
    | "ai_recommendation"
    | "purchase_order";
  title: string;
  message: string;
  actionRoute: string;
  severity: "info" | "warning" | "critical";
  isRead: boolean;
  createdAt: string;
};

export type Business = {
  id: string;
  name: string;
  ownerName: string;
  category: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  description: string;
  isDemo: boolean;
  createdAt: string;
};

export type BusinessSettings = {
  allowNegativeStock: boolean;
  deadStockDays: number;
  expiryWarningDays: number;
  targetMarginPct: number;
  currencyCode: string;
  timezone: string;
  notifyDailyPulse: boolean;
  notifyExpiryAlerts: boolean;
  notifyLowStock: boolean;
  notifyPoUpdates: boolean;
};

export type UserProfile = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  avatarUrl?: string | undefined;
  defaultBusinessId?: string | undefined;
};

export type ChatMessage = {
  id?: string | undefined;
  who: "ai" | "you";
  text: string;
  intent?: string | undefined;
  createdAt?: string | undefined;
};

export type Activity = { id: string; title: string; detail: string; time: string; icon: string };
export type ProductDraft = Omit<Product, "id">;

export const KAGGLE_DATASET_ATTRIBUTION = {
  name: "BigBasket Entire Product List (~28K Indian Grocery SKUs)",
  kaggleSlug: "surajjha25/bigbasket-entire-product-list-28k-rows",
  curatedSkuCount: 20,
  currency: "INR",
};

export const validateProductDraft = (product: ProductDraft) => {
  if (!product.name.trim() || !product.sku.trim()) return "Product name and SKU are required.";
  if (
    !Number.isFinite(product.cost) ||
    product.cost < 0 ||
    !Number.isFinite(product.price) ||
    product.price < 0
  )
    return "Prices must be valid positive amounts.";
  if (
    !Number.isInteger(product.stock) ||
    product.stock < 0 ||
    !Number.isInteger(product.minStock) ||
    product.minStock < 0
  )
    return "Stock quantities must be whole, non-negative numbers.";
  if (
    product.expiryDate &&
    product.manufacturingDate &&
    product.expiryDate < product.manufacturingDate
  )
    return "Expiry date cannot be before manufacturing date.";
  return null;
};

/** Parses a conservative CSV schema for bulk inventory import. Invalid rows are reported, never silently added. */
export const parseProductCsv = (
  csv: string,
  defaultSupplierId: string,
): { products: ProductDraft[]; errors: string[] } => {
  const normalized = csv.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows = normalized
    .split("\n")
    .filter((row) => row.trim().length > 0)
    .map(
      (row) =>
        row
          .match(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)
          ?.map((cell) =>
            cell.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim(),
          ) ?? [],
    );
  if (rows.length < 2)
    return { products: [], errors: ["CSV needs a header row and at least one product row."] };
  const headers = rows[0]!.map((header) => header.trim().toLowerCase());
  const required = ["name", "sku", "category", "cost", "price", "stock", "minstock"];
  const absent = required.filter((field) => !headers.includes(field));
  if (absent.length)
    return { products: [], errors: [`Missing required column(s): ${absent.join(", ")}.`] };
  const products: ProductDraft[] = [];
  const errors: string[] = [];
  rows.slice(1).forEach((row, index) => {
    const values = row;
    const field = (name: string) => values[headers.indexOf(name)] ?? "";
    const draft: ProductDraft = {
      name: field("name"),
      sku: field("sku"),
      category: field("category"),
      unit: field("unit") || "each",
      cost: Number(field("cost")),
      price: Number(field("price")),
      stock: Number(field("stock")),
      minStock: Number(field("minstock")),
      supplierId: field("supplierid") || defaultSupplierId,
      barcode: field("barcode"),
      manufacturingDate: field("manufacturingdate"),
      expiryDate: field("expirydate"),
      icon: field("icon") || "📦",
      sold7: Number(field("sold7") || 0),
    };
    const fieldErrors: string[] = [];
    if (!draft.name.trim()) fieldErrors.push("name: required, but value is empty");
    if (!draft.sku.trim()) fieldErrors.push("sku: required, but value is empty");
    if (!draft.category.trim()) fieldErrors.push("category: required, but value is empty");
    if (!Number.isFinite(draft.cost) || draft.cost < 0)
      fieldErrors.push(`cost: expected a non-negative number, received "${field("cost")}"`);
    if (!Number.isFinite(draft.price) || draft.price < 0)
      fieldErrors.push(`price: expected a non-negative number, received "${field("price")}"`);
    if (!Number.isInteger(draft.stock) || draft.stock < 0)
      fieldErrors.push(`stock: expected a whole non-negative number, received "${field("stock")}"`);
    if (!Number.isInteger(draft.minStock) || draft.minStock < 0)
      fieldErrors.push(
        `minStock: expected a whole non-negative number, received "${field("minstock")}"`,
      );
    if (draft.price < draft.cost)
      fieldErrors.push(
        `price: ₹${draft.price} is below cost ₹${draft.cost}; selling price must not be lower than cost`,
      );
    if (draft.expiryDate && draft.manufacturingDate && draft.expiryDate < draft.manufacturingDate)
      fieldErrors.push(
        `expiryDate: "${draft.expiryDate}" is before manufacturingDate "${draft.manufacturingDate}"`,
      );
    if (fieldErrors.length) errors.push(`Row ${index + 2}: ${fieldErrors.join("; ")}`);
    else products.push(draft);
  });
  return { products, errors };
};

/** Neutralizes CSV formula-injection characters before writing cells. */
export const escapeCsvCell = (value: unknown): string => {
  const raw = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const buildCsvString = (headers: string[], rows: Array<Array<unknown>>): string => {
  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return lines.join("\n");
};

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

export const defaultBusinessSettings: BusinessSettings = {
  allowNegativeStock: false,
  deadStockDays: 21,
  expiryWarningDays: 7,
  targetMarginPct: 22,
  currencyCode: "INR",
  timezone: "Asia/Kolkata",
  notifyDailyPulse: true,
  notifyExpiryAlerts: true,
  notifyLowStock: true,
  notifyPoUpdates: true,
};

export const demoBusinesses: Business[] = [
  {
    id: "demo-biz-1",
    name: "Annapurna Kirana & Fresh Mart",
    ownerName: "Aarav Kulkarni",
    category: "Grocery",
    email: "aarav@annapurnakirana.in",
    phone: "+91 98450 23190",
    address: "100 Feet Road, Indiranagar",
    city: "Bengaluru, Karnataka",
    pinCode: "560038",
    description:
      "Neighborhood kirana & fresh produce mart powered by curated Indian retail SKUs (Kaggle BigBasket dataset).",
    isDemo: true,
    createdAt: inDays(-120),
  },
  {
    id: "demo-biz-2",
    name: "Sahyadri Daily Basket",
    ownerName: "Aditi Kulkarni",
    category: "Specialty Grocery",
    email: "pune@annapurnakirana.in",
    phone: "+91 98220 44112",
    address: "Paud Road, Kothrud",
    city: "Pune, Maharashtra",
    pinCode: "411038",
    description: "Quick neighborhood grocery store serving Pune residential lanes.",
    isDemo: true,
    createdAt: inDays(-60),
  },
  {
    id: "demo-biz-3",
    name: "Mithila Artisan Bakery",
    ownerName: "Meera Kapoor",
    category: "Bakery",
    email: "hello@mithilabakery.in",
    phone: "+91 98765 41020",
    address: "Model Town Main Road",
    city: "Chandigarh, Punjab",
    pinCode: "160017",
    description:
      "Fresh-bread, pastry, cake and café bakery with morning batches and expiry rescue.",
    isDemo: true,
    createdAt: inDays(-45),
  },
  {
    id: "demo-biz-4",
    name: "Seva Wellness Pharmacy",
    ownerName: "Dr. Neha Sharma",
    category: "Pharmacy",
    email: "care@sevawellness.in",
    phone: "+91 98150 22018",
    address: "Civil Lines Market",
    city: "Jaipur, Rajasthan",
    pinCode: "302006",
    description:
      "Community pharmacy for OTC medicines, wellness products and expiry-controlled inventory.",
    isDemo: true,
    createdAt: inDays(-38),
  },
  {
    id: "demo-biz-5",
    name: "Rangrez Fashion Boutique",
    ownerName: "Ishita Rao",
    category: "Boutique",
    email: "studio@rangrezboutique.in",
    phone: "+91 99582 70144",
    address: "Commercial Street",
    city: "Hyderabad, Telangana",
    pinCode: "500001",
    description:
      "Modern ethnic fashion boutique for apparel, accessories and handcrafted collections.",
    isDemo: true,
    createdAt: inDays(-32),
  },
];

export const initialSuppliers: Supplier[] = [
  {
    id: "s-1",
    name: "Sahyadri Agri & Fresh Farms",
    contact: "Ramesh Deshpande",
    phone: "+91 98230 11842",
    email: "orders@sahyadrifresh.in",
    address: "APMC Market Yard, Nashik",
    leadDays: 2,
    products: [
      "Fresho Sapota - Organically Grown",
      "Fresho Cabbage - Red",
      "Fresho Lemon - Organically Grown",
      "Fresho Banana Stem - Diced",
    ],
  },
  {
    id: "s-2",
    name: "Anand Dairy & Bakery Distributors",
    contact: "Kavita Joshi",
    phone: "+91 98451 67210",
    email: "supply@ananddairy.in",
    address: "Yeshwanthpur Industrial Suburb, Bengaluru",
    leadDays: 1,
    products: [
      "Gowardhan Topp Up Milk - Elaichi",
      "English Oven Bread - Fruit",
      "Amul Kool - Badam",
      "Britannia Cheese Spread - Asli Pepper",
    ],
  },
  {
    id: "s-3",
    name: "Deccan Kirana Wholesale Hub",
    contact: "Suresh Iyer",
    phone: "+91 99001 54321",
    email: "dispatch@deccankirana.in",
    address: "KR Market Wholesale Block, Bengaluru",
    leadDays: 3,
    products: [
      "Aashirvaad Turmeric Powder/Arisina Pudi",
      "Tata Sampann Masala - Punjabi Chhole",
      "Fortune Rice Bran Oil",
      "Wagh Bakri Spiced Tea",
      "Tata Tea Quick Chai Masala",
    ],
  },
  {
    id: "s-4",
    name: "Pune Agri Cooperative",
    contact: "Mangesh Pawar",
    phone: "+91 97300 88412",
    email: "supply@puneagricopp.in",
    address: "Market Yard, Gultekdi, Pune",
    leadDays: 1,
    products: [
      "Alphonso Mango",
      "Kokum Sherbet",
      "Poha - Thick",
      "Jaggery - Kolhapuri Dark",
      "Nachani Ragi Flour",
      "Groundnut Oil",
      "Solkadhi Coconut Milk",
    ],
  },
];

/**
 * 20 authentic Indian retail SKUs curated directly from Kaggle's BigBasket Entire Product List
 * (`surajjha25/bigbasket-entire-product-list-28k-rows`), preserving verbatim names, brands,
 * categories, ratings, descriptions, and INR (`sale_price` / `market_price`).
 */
export const initialProducts: Product[] = [
  {
    id: "p-1",
    name: "Sapota - Organically Grown",
    brand: "Fresho",
    sku: "BB-116",
    category: "Fruits & Vegetables",
    subCategory: "Fresh Fruits",
    unit: "500g pack",
    cost: 26,
    price: 35,
    marketPrice: 43.75,
    rating: 4.2,
    stock: 16,
    minStock: 20,
    supplierId: "s-1",
    barcode: "890101000116",
    description:
      "Brown skinned sapotas are smooth to grainy textured, musky-scented and deliciously sweet in taste.",
    expiryDate: inDays(3),
    icon: "🥝",
    sold7: 44,
    sold30: 152,
    isDemo: true,
  },
  {
    id: "p-2",
    name: "Cabbage - Red",
    brand: "Fresho",
    sku: "BB-123",
    category: "Fruits & Vegetables",
    subCategory: "Fresh Vegetables",
    unit: "head",
    cost: 17,
    price: 23,
    marketPrice: 28.75,
    rating: 4.2,
    stock: 9,
    minStock: 12,
    supplierId: "s-1",
    barcode: "890101000123",
    description: "Wrapped in purplish red leaf layers; peppery and bold compared to green cabbage.",
    expiryDate: inDays(2),
    icon: "🥬",
    sold7: 28,
    sold30: 98,
    isDemo: true,
  },
  {
    id: "p-3",
    name: "Lemon - Organically Grown",
    brand: "Fresho",
    sku: "BB-226",
    category: "Fruits & Vegetables",
    subCategory: "Organic Fruits & Vegetables",
    unit: "250g pack",
    cost: 24,
    price: 33.6,
    marketPrice: 42,
    rating: 4.2,
    stock: 5,
    minStock: 14,
    supplierId: "s-1",
    barcode: "890101000226",
    description: "Organically grown and handpicked from farm.",
    expiryDate: inDays(6),
    icon: "🍋",
    sold7: 49,
    sold30: 138,
    isDemo: true,
  },
  {
    id: "p-4",
    name: "Banana Stem - Diced",
    brand: "Fresho",
    sku: "BB-233",
    category: "Fruits & Vegetables",
    subCategory: "Cuts & Sprouts",
    unit: "pack",
    cost: 23,
    price: 32,
    marketPrice: 40,
    rating: 4.2,
    stock: 14,
    minStock: 8,
    supplierId: "s-1",
    barcode: "890101000233",
    description: "Neatly cleaned and diced Fresho banana stems for quick healthy Indian meals.",
    expiryDate: inDays(-1),
    icon: "🥒",
    sold7: 14,
    sold30: 54,
    isDemo: true,
  },
  {
    id: "p-5",
    name: "Bread - Fruit",
    brand: "English Oven",
    sku: "BB-146",
    category: "Bakery, Cakes & Dairy",
    subCategory: "Breads & Buns",
    unit: "pack",
    cost: 15,
    price: 20,
    marketPrice: 20,
    rating: 4.2,
    stock: 6,
    minStock: 10,
    supplierId: "s-2",
    barcode: "890101000146",
    description: "English Oven Fruit Bread filled with tutti fruity.",
    expiryDate: inDays(1),
    icon: "🍞",
    sold7: 42,
    sold30: 136,
    isDemo: true,
  },
  {
    id: "p-6",
    name: "Topp Up Milk - Elaichi",
    brand: "Gowardhan",
    sku: "BB-093",
    category: "Bakery, Cakes & Dairy",
    subCategory: "Dairy",
    unit: "pack",
    cost: 62,
    price: 80.01,
    marketPrice: 90,
    rating: 5.0,
    stock: 22,
    minStock: 10,
    supplierId: "s-2",
    barcode: "890101000093",
    description: "Gowardhan Topp-Up Milk made from 100% cow milk with rich cardamom flavour.",
    expiryDate: inDays(14),
    icon: "🥛",
    sold7: 26,
    sold30: 94,
    isDemo: true,
  },
  {
    id: "p-7",
    name: "Kool - Badam",
    brand: "Amul",
    sku: "BB-372",
    category: "Bakery, Cakes & Dairy",
    subCategory: "Dairy",
    unit: "bottle",
    cost: 15,
    price: 20,
    marketPrice: 20,
    rating: 4.2,
    stock: 36,
    minStock: 15,
    supplierId: "s-2",
    barcode: "890101000372",
    description: "Amul Kool refreshing badam flavoured milk beverage.",
    expiryDate: inDays(21),
    icon: "🧋",
    sold7: 35,
    sold30: 130,
    isDemo: true,
  },
  {
    id: "p-8",
    name: "Cheese Spread - Asli Pepper",
    brand: "Britannia",
    sku: "BB-944",
    category: "Bakery, Cakes & Dairy",
    subCategory: "Dairy",
    unit: "tub",
    cost: 78,
    price: 101.25,
    marketPrice: 135,
    rating: 4.0,
    stock: 11,
    minStock: 8,
    supplierId: "s-2",
    barcode: "890101000944",
    description: "Britannia Cheese Spread Asli Pepper — smooth creamy cow milk spread.",
    expiryDate: inDays(5),
    icon: "🧀",
    sold7: 21,
    sold30: 76,
    isDemo: true,
  },
  {
    id: "p-9",
    name: "Turmeric Powder/Arisina Pudi",
    brand: "Aashirvaad",
    sku: "BB-145",
    category: "Foodgrains, Oil & Masala",
    subCategory: "Masalas & Spices",
    unit: "pack",
    cost: 22,
    price: 32,
    marketPrice: 64,
    rating: 4.2,
    stock: 28,
    minStock: 12,
    supplierId: "s-3",
    barcode: "890101000145",
    description: "Aashirvaad Turmeric Powder used extensively across Indian home cooking.",
    expiryDate: inDays(120),
    icon: "🫙",
    sold7: 18,
    sold30: 72,
    isDemo: true,
  },
  {
    id: "p-10",
    name: "Masala - Punjabi Chhole",
    brand: "Tata Sampann",
    sku: "BB-313",
    category: "Foodgrains, Oil & Masala",
    subCategory: "Masalas & Spices",
    unit: "pack",
    cost: 21,
    price: 28.05,
    marketPrice: 33,
    rating: 4.3,
    stock: 30,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890101000313",
    description: "Tata Sampann Punjabi Chhole masala crafted with natural spices.",
    expiryDate: inDays(95),
    icon: "🌶️",
    sold7: 22,
    sold30: 84,
    isDemo: true,
  },
  {
    id: "p-11",
    name: "Rice Bran Oil",
    brand: "Fortune",
    sku: "BB-492",
    category: "Foodgrains, Oil & Masala",
    subCategory: "Edible Oils & Ghee",
    unit: "1L pouch",
    cost: 142,
    price: 173,
    marketPrice: 215,
    rating: 4.1,
    stock: 19,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890101000492",
    description: "Fortune Rice Bran Health Oil enriched with Gamma Oryzanol and Vitamin E.",
    expiryDate: inDays(140),
    icon: "🫗",
    sold7: 20,
    sold30: 78,
    isDemo: true,
  },
  {
    id: "p-12",
    name: "Dhania - Dal",
    brand: "bb Royal",
    sku: "BB-036",
    category: "Foodgrains, Oil & Masala",
    subCategory: "Masalas & Spices",
    unit: "pack",
    cost: 74,
    price: 98,
    marketPrice: 120,
    rating: 4.1,
    stock: 38,
    minStock: 8,
    supplierId: "s-3",
    barcode: "890101000036",
    description: "Roasted & mildly salted split coriander seeds (bb Royal).",
    expiryDate: inDays(110),
    icon: "🌾",
    sold7: 3,
    sold30: 5,
    lastSoldAt: inDays(-25),
    isDemo: true,
  },
  {
    id: "p-13",
    name: "Good Day Cashew Cookies",
    brand: "Britannia",
    sku: "BB-1088",
    category: "Snacks & Branded Foods",
    subCategory: "Biscuits & Cookies",
    unit: "pack",
    cost: 42,
    price: 53.64,
    marketPrice: 60,
    rating: 4.2,
    stock: 29,
    minStock: 12,
    supplierId: "s-2",
    barcode: "890101001088",
    description: "Britannia Good Day Rich Cashew crispy vegetarian cookies.",
    expiryDate: inDays(65),
    icon: "🍪",
    sold7: 34,
    sold30: 124,
    isDemo: true,
  },
  {
    id: "p-14",
    name: "Ready To Eat - Khatta Meetha Poha",
    brand: "MTR",
    sku: "BB-336",
    category: "Snacks & Branded Foods",
    subCategory: "Ready To Cook & Eat",
    unit: "cup",
    cost: 46,
    price: 60,
    marketPrice: 60,
    rating: 4.1,
    stock: 17,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890101000336",
    description: "MTR instant breakfast in a cup — Khatta Meetha Poha.",
    expiryDate: inDays(45),
    icon: "🥣",
    sold7: 15,
    sold30: 56,
    isDemo: true,
  },
  {
    id: "p-15",
    name: "Masala Oats - Veggie Twist",
    brand: "Saffola",
    sku: "BB-340",
    category: "Snacks & Branded Foods",
    subCategory: "Snacks & Namkeen",
    unit: "pack",
    cost: 145,
    price: 180,
    marketPrice: 195,
    rating: 4.2,
    stock: 24,
    minStock: 8,
    supplierId: "s-3",
    barcode: "890101000340",
    description: "Saffola Masala Oats made from 100% natural wholegrain oats and vegetables.",
    expiryDate: inDays(75),
    icon: "🍲",
    sold7: 4,
    sold30: 6,
    lastSoldAt: inDays(-23),
    isDemo: true,
  },
  {
    id: "p-16",
    name: "Quick Chai Masala",
    brand: "Tata Tea",
    sku: "BB-579",
    category: "Beverages",
    subCategory: "Tea",
    unit: "pack",
    cost: 84,
    price: 109.2,
    marketPrice: 140,
    rating: 3.5,
    stock: 21,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890101000579",
    description: "Tata Tea Quick Chai premix with authentic Indian masala flavour.",
    expiryDate: inDays(90),
    icon: "☕",
    sold7: 31,
    sold30: 118,
    isDemo: true,
  },
  {
    id: "p-17",
    name: "Spiced Tea - Blend Of 7 Spices",
    brand: "Wagh Bakri",
    sku: "BB-117",
    category: "Beverages",
    subCategory: "Tea",
    unit: "pack",
    cost: 118,
    price: 150,
    marketPrice: 150,
    rating: 4.3,
    stock: 34,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890101000117",
    description: "Wagh Bakri spiced tea blended with seven authentic Indian spices.",
    expiryDate: inDays(130),
    icon: "🫖",
    sold7: 4,
    sold30: 8,
    lastSoldAt: inDays(-22),
    isDemo: true,
  },
  {
    id: "p-18",
    name: "Fruit Power - Masala Sugarcane",
    brand: "Real",
    sku: "BB-031",
    category: "Beverages",
    subCategory: "Fruit Juices & Drinks",
    unit: "200ml pack",
    cost: 14,
    price: 19,
    marketPrice: 20,
    rating: 2.9,
    stock: 0,
    minStock: 12,
    supplierId: "s-2",
    barcode: "890101000031",
    description: "Real Fruit Power Masala Sugarcane refreshing Indian street-style drink.",
    expiryDate: inDays(18),
    icon: "🥤",
    sold7: 25,
    sold30: 92,
    isDemo: true,
  },
  {
    id: "p-19",
    name: "Haldi Doodh Mix With Cardamom",
    brand: "Tata Sampann",
    sku: "BB-3793",
    category: "Beverages",
    subCategory: "Health Drink",
    unit: "box",
    cost: 66,
    price: 85,
    marketPrice: 85,
    rating: 5.0,
    stock: 15,
    minStock: 8,
    supplierId: "s-3",
    barcode: "890101003793",
    description: "Tata Sampann Haldi Milk Mix with Cardamom & Black Pepper.",
    expiryDate: inDays(4),
    icon: "🥛",
    sold7: 11,
    sold30: 38,
    isDemo: true,
  },
  {
    id: "p-20",
    name: "Sunrise Instant Coffee",
    brand: "Nescafe",
    sku: "BB-4512",
    category: "Beverages",
    subCategory: "Coffee",
    unit: "jar",
    cost: 54,
    price: 70.54,
    marketPrice: 75,
    rating: 4.2,
    stock: 18,
    minStock: 8,
    supplierId: "s-3",
    barcode: "890101004512",
    description: "Nescafe Sunrise 70% coffee and 30% chicory slow-roasted blend.",
    expiryDate: inDays(150),
    icon: "☕",
    sold7: 16,
    sold30: 60,
    isDemo: true,
  },
];

// ── Sahyadri Daily Basket (demo-biz-2) ── distinct Pune-regional catalog ──
export const sahyadriProducts: Product[] = [
  {
    id: "s2-p-1",
    businessId: "demo-biz-2",
    name: "Alphonso Mango - Premium",
    brand: "Ratnagiri",
    sku: "SDB-001",
    category: "Fruits & Vegetables",
    subCategory: "Fresh Fruits",
    unit: "dozen",
    cost: 320,
    price: 450,
    marketPrice: 500,
    rating: 4.8,
    stock: 8,
    minStock: 10,
    supplierId: "s-1",
    barcode: "890200000011",
    description: "Premium Ratnagiri Alphonso mangoes – fragrant, rich saffron-orange flesh.",
    expiryDate: inDays(5),
    icon: "🥭",
    sold7: 24,
    sold30: 86,
    isDemo: true,
  },
  {
    id: "s2-p-2",
    businessId: "demo-biz-2",
    name: "Kolhapuri Misal Mix",
    brand: "Chitale",
    sku: "SDB-002",
    category: "Snacks & Namkeen",
    subCategory: "Ready Mixes",
    unit: "200g pack",
    cost: 38,
    price: 55,
    marketPrice: 60,
    rating: 4.6,
    stock: 32,
    minStock: 15,
    supplierId: "s-3",
    barcode: "890200000022",
    description: "Authentic Kolhapuri spice mix for spicy sprouts curry.",
    expiryDate: inDays(90),
    icon: "🍲",
    sold7: 18,
    sold30: 64,
    isDemo: true,
  },
  {
    id: "s2-p-3",
    businessId: "demo-biz-2",
    name: "Puranpoli Ghee",
    brand: "Warana",
    sku: "SDB-003",
    category: "Dairy & Eggs",
    subCategory: "Ghee & Butter",
    unit: "500ml jar",
    cost: 230,
    price: 310,
    marketPrice: 340,
    rating: 4.7,
    stock: 14,
    minStock: 8,
    supplierId: "s-2",
    barcode: "890200000033",
    description: "Pure cow ghee from Warana cooperative — ideal for Puranpoli and sweets.",
    expiryDate: inDays(180),
    icon: "🫙",
    sold7: 9,
    sold30: 33,
    isDemo: true,
  },
  {
    id: "s2-p-4",
    businessId: "demo-biz-2",
    name: "Solkadhi Coconut Milk",
    brand: "Fresh",
    sku: "SDB-004",
    category: "Beverages",
    subCategory: "Traditional Drinks",
    unit: "200ml tetra",
    cost: 18,
    price: 25,
    marketPrice: 30,
    rating: 4.3,
    stock: 3,
    minStock: 20,
    supplierId: "s-4",
    barcode: "890200000044",
    description: "Ready-to-drink Konkan solkadhi with coconut milk and kokum.",
    expiryDate: inDays(2),
    icon: "🥛",
    sold7: 42,
    sold30: 160,
    isDemo: true,
  },
  {
    id: "s2-p-5",
    businessId: "demo-biz-2",
    name: "Thecha - Green Chilli",
    brand: "Homemade Fresh",
    sku: "SDB-005",
    category: "Condiments & Spices",
    subCategory: "Fresh Chutneys",
    unit: "100g",
    cost: 15,
    price: 25,
    marketPrice: 30,
    rating: 4.5,
    stock: 0,
    minStock: 10,
    supplierId: "s-1",
    barcode: "890200000055",
    description: "Pounded green chilli garlic thecha — a staple accompaniment for bhakri.",
    expiryDate: inDays(1),
    icon: "🌶️",
    sold7: 30,
    sold30: 110,
    isDemo: true,
  },
  {
    id: "s2-p-6",
    businessId: "demo-biz-2",
    name: "Jaggery - Kolhapuri Dark",
    brand: "Kolha Pure",
    sku: "SDB-006",
    category: "Sugar & Sweeteners",
    subCategory: "Natural Sweeteners",
    unit: "500g block",
    cost: 32,
    price: 48,
    marketPrice: 55,
    rating: 4.4,
    stock: 25,
    minStock: 12,
    supplierId: "s-4",
    barcode: "890200000066",
    description: "Dark, mineral-rich Kolhapuri jaggery — unrefined sugarcane.",
    expiryDate: inDays(365),
    icon: "🍯",
    sold7: 12,
    sold30: 44,
    isDemo: true,
  },
  {
    id: "s2-p-7",
    businessId: "demo-biz-2",
    name: "Poha - Thick",
    brand: "Laxmi",
    sku: "SDB-007",
    category: "Staples & Grains",
    subCategory: "Flattened Rice",
    unit: "1kg pack",
    cost: 42,
    price: 60,
    marketPrice: 65,
    rating: 4.3,
    stock: 40,
    minStock: 20,
    supplierId: "s-4",
    barcode: "890200000077",
    description: "Premium thick poha for Pune-style kande pohe breakfast.",
    expiryDate: inDays(240),
    icon: "🍚",
    sold7: 22,
    sold30: 78,
    isDemo: true,
  },
  {
    id: "s2-p-8",
    businessId: "demo-biz-2",
    name: "Kokum Sherbet",
    brand: "Sol Kadhi",
    sku: "SDB-008",
    category: "Beverages",
    subCategory: "Traditional Drinks",
    unit: "250ml bottle",
    cost: 22,
    price: 35,
    marketPrice: 40,
    rating: 4.6,
    stock: 2,
    minStock: 15,
    supplierId: "s-1",
    barcode: "890200000088",
    description: "Sun-dried kokum extract with sea salt — Konkan summer essential.",
    expiryDate: inDays(45),
    icon: "🫐",
    sold7: 28,
    sold30: 94,
    isDemo: true,
  },
  {
    id: "s2-p-9",
    businessId: "demo-biz-2",
    name: "Bhakarwadi",
    brand: "Chitale Bandhu",
    sku: "SDB-009",
    category: "Snacks & Namkeen",
    subCategory: "Maharashtrian Snacks",
    unit: "400g tin",
    cost: 85,
    price: 120,
    marketPrice: 130,
    rating: 4.9,
    stock: 20,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890200000099",
    description: "Chitale Bandhu's iconic spiced bhakarwadi — Pune's most loved snack.",
    expiryDate: inDays(120),
    icon: "🥨",
    sold7: 35,
    sold30: 128,
    isDemo: true,
  },
  {
    id: "s2-p-10",
    businessId: "demo-biz-2",
    name: "Nachani (Ragi) Flour",
    brand: "Organic India",
    sku: "SDB-010",
    category: "Staples & Grains",
    subCategory: "Millet Flour",
    unit: "1kg pack",
    cost: 55,
    price: 80,
    marketPrice: 90,
    rating: 4.5,
    stock: 18,
    minStock: 10,
    supplierId: "s-4",
    barcode: "890200000100",
    description: "Stone-ground ragi flour rich in calcium — for bhakri and ladoo.",
    expiryDate: inDays(180),
    icon: "🌾",
    sold7: 15,
    sold30: 52,
    isDemo: true,
  },
  {
    id: "s2-p-11",
    businessId: "demo-biz-2",
    name: "Modak Mix - Instant",
    brand: "MTR",
    sku: "SDB-011",
    category: "Festive & Puja Items",
    subCategory: "Festival Foods",
    unit: "250g pack",
    cost: 28,
    price: 42,
    marketPrice: 48,
    rating: 4.4,
    stock: 60,
    minStock: 10,
    supplierId: "s-3",
    barcode: "890200000111",
    description: "Ready modak dough mix — perfect for Ganesh Chaturthi season.",
    expiryDate: inDays(300),
    icon: "🍡",
    sold7: 6,
    sold30: 20,
    isDemo: true,
  },
  {
    id: "s2-p-12",
    businessId: "demo-biz-2",
    name: "Groundnut Oil",
    brand: "Tirupati",
    sku: "SDB-012",
    category: "Oils & Ghee",
    subCategory: "Cold Pressed Oils",
    unit: "1L bottle",
    cost: 155,
    price: 210,
    marketPrice: 230,
    rating: 4.3,
    stock: 11,
    minStock: 8,
    supplierId: "s-4",
    barcode: "890200000122",
    description: "Cold-pressed groundnut (peanut) oil — Maharashtrian kitchen staple.",
    expiryDate: inDays(270),
    icon: "🫒",
    sold7: 10,
    sold30: 36,
    isDemo: true,
  },
];

export const initialBatches: InventoryBatch[] = [
  {
    id: "b-1",
    productId: "p-1",
    batchNumber: "SAP-IND-01",
    quantity: 10,
    initialQuantity: 24,
    purchasePrice: 26,
    manufacturingDate: inDays(-3),
    expiryDate: inDays(3),
    supplierId: "s-1",
    status: "active",
    receivedAt: inDays(-3),
  },
  {
    id: "b-2",
    productId: "p-1",
    batchNumber: "SAP-IND-02",
    quantity: 6,
    initialQuantity: 12,
    purchasePrice: 26,
    manufacturingDate: inDays(-1),
    expiryDate: inDays(7),
    supplierId: "s-1",
    status: "active",
    receivedAt: inDays(-1),
  },
  {
    id: "b-3",
    productId: "p-2",
    batchNumber: "CAB-RED-01",
    quantity: 9,
    initialQuantity: 20,
    purchasePrice: 17,
    manufacturingDate: inDays(-3),
    expiryDate: inDays(2),
    supplierId: "s-1",
    status: "active",
    receivedAt: inDays(-3),
  },
  {
    id: "b-4",
    productId: "p-3",
    batchNumber: "LEM-ORG-01",
    quantity: 5,
    initialQuantity: 25,
    purchasePrice: 24,
    manufacturingDate: inDays(-2),
    expiryDate: inDays(6),
    supplierId: "s-1",
    status: "active",
    receivedAt: inDays(-2),
  },
  {
    id: "b-5",
    productId: "p-4",
    batchNumber: "BST-EXP-01",
    quantity: 14,
    initialQuantity: 14,
    purchasePrice: 23,
    manufacturingDate: inDays(-6),
    expiryDate: inDays(-1),
    supplierId: "s-1",
    status: "expired",
    receivedAt: inDays(-6),
  },
  {
    id: "b-6",
    productId: "p-5",
    batchNumber: "BRD-FRT-01",
    quantity: 6,
    initialQuantity: 20,
    purchasePrice: 15,
    manufacturingDate: inDays(-1),
    expiryDate: inDays(1),
    supplierId: "s-2",
    status: "active",
    receivedAt: inDays(-1),
  },
  {
    id: "b-7",
    productId: "p-6",
    batchNumber: "GOW-MLK-01",
    quantity: 22,
    initialQuantity: 30,
    purchasePrice: 62,
    manufacturingDate: inDays(-5),
    expiryDate: inDays(14),
    supplierId: "s-2",
    status: "active",
    receivedAt: inDays(-5),
  },
  {
    id: "b-8",
    productId: "p-7",
    batchNumber: "AML-BDM-01",
    quantity: 36,
    initialQuantity: 48,
    purchasePrice: 15,
    manufacturingDate: inDays(-6),
    expiryDate: inDays(21),
    supplierId: "s-2",
    status: "active",
    receivedAt: inDays(-6),
  },
  {
    id: "b-9",
    productId: "p-8",
    batchNumber: "BRT-CHS-01",
    quantity: 11,
    initialQuantity: 18,
    purchasePrice: 78,
    manufacturingDate: inDays(-12),
    expiryDate: inDays(5),
    supplierId: "s-2",
    status: "active",
    receivedAt: inDays(-12),
  },
  {
    id: "b-10",
    productId: "p-9",
    batchNumber: "ASH-TUR-01",
    quantity: 28,
    initialQuantity: 40,
    purchasePrice: 22,
    manufacturingDate: inDays(-20),
    expiryDate: inDays(120),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-20),
  },
  {
    id: "b-11",
    productId: "p-10",
    batchNumber: "TAT-CHL-01",
    quantity: 30,
    initialQuantity: 40,
    purchasePrice: 21,
    manufacturingDate: inDays(-15),
    expiryDate: inDays(95),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-15),
  },
  {
    id: "b-12",
    productId: "p-11",
    batchNumber: "FOR-RBO-01",
    quantity: 19,
    initialQuantity: 28,
    purchasePrice: 142,
    manufacturingDate: inDays(-18),
    expiryDate: inDays(140),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-18),
  },
  {
    id: "b-13",
    productId: "p-12",
    batchNumber: "BBR-DHN-01",
    quantity: 38,
    initialQuantity: 40,
    purchasePrice: 74,
    manufacturingDate: inDays(-30),
    expiryDate: inDays(110),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-30),
  },
  {
    id: "b-14",
    productId: "p-13",
    batchNumber: "BRT-GDY-01",
    quantity: 29,
    initialQuantity: 45,
    purchasePrice: 42,
    manufacturingDate: inDays(-12),
    expiryDate: inDays(65),
    supplierId: "s-2",
    status: "active",
    receivedAt: inDays(-12),
  },
  {
    id: "b-15",
    productId: "p-14",
    batchNumber: "MTR-PHA-01",
    quantity: 17,
    initialQuantity: 24,
    purchasePrice: 46,
    manufacturingDate: inDays(-14),
    expiryDate: inDays(45),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-14),
  },
  {
    id: "b-16",
    productId: "p-15",
    batchNumber: "SAF-OAT-01",
    quantity: 24,
    initialQuantity: 26,
    purchasePrice: 145,
    manufacturingDate: inDays(-28),
    expiryDate: inDays(75),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-28),
  },
  {
    id: "b-17",
    productId: "p-16",
    batchNumber: "TAT-CHA-01",
    quantity: 21,
    initialQuantity: 36,
    purchasePrice: 84,
    manufacturingDate: inDays(-10),
    expiryDate: inDays(90),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-10),
  },
  {
    id: "b-18",
    productId: "p-17",
    batchNumber: "WGB-TEA-01",
    quantity: 34,
    initialQuantity: 36,
    purchasePrice: 118,
    manufacturingDate: inDays(-28),
    expiryDate: inDays(130),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-28),
  },
  {
    id: "b-19",
    productId: "p-19",
    batchNumber: "TAT-HLD-01",
    quantity: 15,
    initialQuantity: 20,
    purchasePrice: 66,
    manufacturingDate: inDays(-20),
    expiryDate: inDays(4),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-20),
  },
  {
    id: "b-20",
    productId: "p-20",
    batchNumber: "NES-SUN-01",
    quantity: 18,
    initialQuantity: 24,
    purchasePrice: 54,
    manufacturingDate: inDays(-15),
    expiryDate: inDays(150),
    supplierId: "s-3",
    status: "active",
    receivedAt: inDays(-15),
  },
];

const indianCustomers = [
  "Priya Nair",
  "Rohan Deshmukh",
  "Ananya Iyer",
  "Vikram Patil",
  "Sneha Joshi",
  "Karthik Reddy",
  "Meera Kulkarni",
];

/** 28 days of realistic Indian neighborhood kirana sales with multi-product baskets & recent demand spikes. */
export const initialDemoSales: Sale[] = Array.from({ length: 28 }, (_, idx) => {
  const daysAgo = 27 - idx;
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const dow = date.getDay();
  const weekendBoost = dow === 0 || dow === 5 || dow === 6 ? 1.35 : 1;
  const recentSurge = daysAgo < 7 ? 1.55 : 1;

  const sapotaQty = Math.round((4 + (idx % 3)) * weekendBoost);
  const lemonQty = Math.round((3 + (idx % 2)) * weekendBoost * recentSurge);
  const breadQty = Math.round((3 + (idx % 3)) * weekendBoost * (daysAgo < 7 ? 1.35 : 1));
  const chaiQty = Math.round((3 + (idx % 2)) * weekendBoost);
  const cookieQty = Math.round((3 + (idx % 3)) * weekendBoost);
  const cheeseQty = idx % 2 === 0 ? 2 : 1;
  const masalaQty = idx % 3 === 0 ? 2 : 1;
  const oilQty = idx % 3 === 0 ? 1 : 0;

  const items: SaleItem[] = [
    {
      id: `dsi-${idx}-1`,
      productId: "p-1",
      productName: "Sapota - Organically Grown",
      quantity: sapotaQty,
      unitPrice: 35,
      unitCost: 26,
      discountPercent: 0,
      lineTotal: +(sapotaQty * 35).toFixed(2),
      lineCogs: +(sapotaQty * 26).toFixed(2),
    },
    {
      id: `dsi-${idx}-2`,
      productId: "p-3",
      productName: "Lemon - Organically Grown",
      quantity: lemonQty,
      unitPrice: 33.6,
      unitCost: 24,
      discountPercent: 0,
      lineTotal: +(lemonQty * 33.6).toFixed(2),
      lineCogs: +(lemonQty * 24).toFixed(2),
    },
    {
      id: `dsi-${idx}-3`,
      productId: "p-5",
      productName: "Bread - Fruit",
      quantity: breadQty,
      unitPrice: 20,
      unitCost: 15,
      discountPercent: 0,
      lineTotal: +(breadQty * 20).toFixed(2),
      lineCogs: +(breadQty * 15).toFixed(2),
    },
    {
      id: `dsi-${idx}-4`,
      productId: "p-16",
      productName: "Quick Chai Masala",
      quantity: chaiQty,
      unitPrice: 109.2,
      unitCost: 84,
      discountPercent: 0,
      lineTotal: +(chaiQty * 109.2).toFixed(2),
      lineCogs: +(chaiQty * 84).toFixed(2),
    },
    {
      id: `dsi-${idx}-5`,
      productId: "p-13",
      productName: "Good Day Cashew Cookies",
      quantity: cookieQty,
      unitPrice: 53.64,
      unitCost: 42,
      discountPercent: 0,
      lineTotal: +(cookieQty * 53.64).toFixed(2),
      lineCogs: +(cookieQty * 42).toFixed(2),
    },
  ];

  if (cheeseQty > 0) {
    items.push({
      id: `dsi-${idx}-6`,
      productId: "p-8",
      productName: "Cheese Spread - Asli Pepper",
      quantity: cheeseQty,
      unitPrice: 101.25,
      unitCost: 78,
      discountPercent: 0,
      lineTotal: +(cheeseQty * 101.25).toFixed(2),
      lineCogs: +(cheeseQty * 78).toFixed(2),
    });
  }
  if (oilQty > 0) {
    items.push({
      id: `dsi-${idx}-7`,
      productId: "p-10",
      productName: "Masala - Punjabi Chhole",
      quantity: masalaQty,
      unitPrice: 28.05,
      unitCost: 21,
      discountPercent: 0,
      lineTotal: +(masalaQty * 28.05).toFixed(2),
      lineCogs: +(masalaQty * 21).toFixed(2),
    });
    items.push({
      id: `dsi-${idx}-8`,
      productId: "p-11",
      productName: "Rice Bran Oil",
      quantity: oilQty,
      unitPrice: 173,
      unitCost: 142,
      discountPercent: 0,
      lineTotal: 173,
      lineCogs: 142,
    });
  }

  const subtotal = +items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2);
  const totalCogs = +items.reduce((s, i) => s + i.lineCogs, 0).toFixed(2);
  return {
    id: `ds-${idx + 1}`,
    saleNumber: `INV-${String(1001 + idx)}`,
    customerName: indianCustomers[idx % indianCustomers.length]!,
    paymentMethod: idx % 3 === 0 ? "cash" : idx % 4 === 0 ? "card" : "upi",
    subtotal,
    discountAmount: 0,
    totalAmount: subtotal,
    totalCogs,
    grossProfit: +(subtotal - totalCogs).toFixed(2),
    soldAt: date.toISOString(),
    isDemo: true,
    items,
  };
});

export const initialStockMovements: StockMovement[] = [
  {
    id: "m-1",
    productId: "p-3",
    productName: "Lemon - Organically Grown",
    batchId: "b-4",
    movementType: "sale",
    quantityDelta: -6,
    quantityBefore: 11,
    quantityAfter: 5,
    unitCost: 24,
    reason: "Morning UPI checkout (INV-1028)",
    createdAt: inDays(0),
  },
  {
    id: "m-2",
    productId: "p-5",
    productName: "Bread - Fruit",
    batchId: "b-6",
    movementType: "sale",
    quantityDelta: -5,
    quantityBefore: 11,
    quantityAfter: 6,
    unitCost: 15,
    reason: "Breakfast walk-in orders",
    createdAt: inDays(0),
  },
  {
    id: "m-3",
    productId: "p-7",
    productName: "Kool - Badam",
    batchId: "b-8",
    movementType: "purchase_receipt",
    quantityDelta: 24,
    quantityBefore: 12,
    quantityAfter: 36,
    unitCost: 15,
    reason: "Received PO-1048 from Anand Dairy",
    createdAt: inDays(-1),
  },
  {
    id: "m-4",
    productId: "p-2",
    productName: "Cabbage - Red",
    batchId: "b-3",
    movementType: "adjustment_out",
    quantityDelta: -2,
    quantityBefore: 11,
    quantityAfter: 9,
    unitCost: 17,
    reason: "Trimmed damaged outer leaves",
    createdAt: inDays(-1),
  },
  {
    id: "m-5",
    productId: "p-18",
    productName: "Fruit Power - Masala Sugarcane",
    movementType: "sale",
    quantityDelta: -12,
    quantityBefore: 12,
    quantityAfter: 0,
    unitCost: 14,
    reason: "Sold out afternoon rush",
    createdAt: inDays(-2),
  },
];

export const initialPurchaseOrders: PurchaseOrder[] = [
  {
    id: "po-1",
    poNumber: "PO-1049",
    supplierId: "s-1",
    supplierName: "Sahyadri Agri & Fresh Farms",
    status: "ordered",
    expectedDeliveryDate: inDays(2),
    orderedAt: inDays(-1),
    subtotal: 764,
    notes: "Urgent fresh produce replenishment (Lemona & Sapota)",
    createdAt: inDays(-1),
    items: [
      {
        id: "poi-1",
        productId: "p-1",
        productName: "Sapota - Organically Grown",
        quantityOrdered: 20,
        quantityReceived: 0,
        unitCost: 26,
        lineTotal: 520,
        expiryDate: inDays(8),
        batchNumber: "SAP-IND-03",
      },
      {
        id: "poi-2",
        productId: "p-3",
        productName: "Lemon - Organically Grown",
        quantityOrdered: 10,
        quantityReceived: 0,
        unitCost: 24,
        lineTotal: 240,
        expiryDate: inDays(10),
        batchNumber: "LEM-ORG-02",
      },
    ],
  },
  {
    id: "po-2",
    poNumber: "PO-1048",
    supplierId: "s-2",
    supplierName: "Anand Dairy & Bakery Distributors",
    status: "received",
    expectedDeliveryDate: inDays(-1),
    orderedAt: inDays(-2),
    receivedAt: inDays(-1),
    subtotal: 360,
    notes: "Amul Kool Badam restock",
    createdAt: inDays(-2),
    items: [
      {
        id: "poi-3",
        productId: "p-7",
        productName: "Kool - Badam",
        quantityOrdered: 24,
        quantityReceived: 24,
        unitCost: 15,
        lineTotal: 360,
        expiryDate: inDays(21),
        batchNumber: "AML-BDM-01",
      },
    ],
  },
];

export const initialCampaigns: MarketingCampaign[] = [
  {
    id: "camp-1",
    title: "Evening Chai & Bakery Rescue · 20% off",
    headline: "Fresh evening deals from Annapurna Kirana!",
    description:
      "Save 20% today on English Oven Fruit Bread (₹16) & Fresho Organic Sapota (₹28) while fresh stock lasts.",
    objective: "Move near-expiry stock",
    discountPercentage: 20,
    durationDays: 2,
    targetAudience: "Indiranagar neighborhood families",
    language: "English",
    channel: "WhatsApp",
    whatsappMessage:
      "Annapurna Kirana & Fresh Mart — Fresh Rescue Offer (20% OFF)\n\n• 🍞 Bread - Fruit (English Oven): ₹16/pack (was ₹20 · 6 left)\n• 🥝 Sapota - Organically Grown (Fresho): ₹28/pack (was ₹35 · 16 left)\n• 🥬 Cabbage - Red (Fresho): ₹18.40/head (was ₹23 · 9 left)\n\nValid today & tomorrow while in-date stock lasts.\nReply here to reserve!",
    whatsappShareUrl:
      "https://wa.me/?text=Annapurna%20Kirana%20Fresh%20Rescue%20Offer%20-%2020%25%20OFF%20Fruit%20Bread%20%26%20Fresh%20Sapota!",
    socialCaption:
      "Indiranagar Fresh Deals — 20% off English Oven Fruit Bread & Fresho Sapota today!",
    instoreDisplayText: "FRESH RESCUE: 20% OFF Fruit Bread (₹16) & Fresho Sapota (₹28)",
    posterHeadline: "Fresh evening deals from Annapurna Kirana!",
    posterSubtext: "20% OFF selected in-date produce & bakery",
    status: "ready",
    projectedSellThroughPct: 76,
    estimatedRescueValue: 590,
    productIds: ["p-1", "p-2", "p-5"],
    createdAt: inDays(-1),
  },
];

export const initialDemoWhatsAppContacts = [
  { id: "wa-919845011223", name: "Priya Nair (100ft Rd)", phone: "+919845011223" },
  { id: "wa-919900244556", name: "Rohan Deshmukh (12th Main)", phone: "+919900244556" },
  { id: "wa-919880377889", name: "Ananya Iyer (HAL 2nd Stage)", phone: "+919880377889" },
];

export const initialActivities: Activity[] = [
  {
    id: "a-1",
    title: "UPI Sale recorded",
    detail: "INV-1028 · Lemon & Quick Chai Masala",
    time: "12 min ago",
    icon: "₹",
  },
  {
    id: "a-2",
    title: "Purchase order received",
    detail: "Anand Dairy · PO-1048 (24 bottles)",
    time: "Yesterday",
    icon: "↓",
  },
  {
    id: "a-3",
    title: "WhatsApp rescue created",
    detail: "Evening Chai & Bakery · 20% off",
    time: "Yesterday",
    icon: "✦",
  },
  {
    id: "a-4",
    title: "Expired batch blocked",
    detail: "Fresho Banana Stem (BST-EXP-01) · Do not sell",
    time: "2 days ago",
    icon: "!",
  },
];

export const sahyadriBatches: InventoryBatch[] = sahyadriProducts
  .filter((p) => p.stock > 0)
  .map((p, idx) => ({
    id: `s2-b-${idx + 1}`,
    productId: p.id,
    batchNumber: `${p.sku}-01`,
    quantity: p.stock,
    initialQuantity: p.stock + Math.max(4, Math.round(p.sold7 / 2)),
    purchasePrice: p.cost,
    manufacturingDate: inDays(-5),
    expiryDate: p.expiryDate,
    supplierId: p.supplierId,
    status: "active" as const,
    receivedAt: inDays(-4),
  }));

export const sahyadriDemoSales: Sale[] = Array.from({ length: 21 }, (_, idx) => {
  const daysAgo = 20 - idx;
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const dow = date.getDay();
  const weekendBoost = dow === 0 || dow === 6 ? 1.4 : 1;

  const mangoQty = Math.round((2 + (idx % 2)) * weekendBoost);
  const solkadhiQty = Math.round((5 + (idx % 3)) * weekendBoost);
  const bhakarwadiQty = Math.round((3 + (idx % 3)) * weekendBoost);
  const pohaQty = idx % 2 === 0 ? 3 : 2;

  const items: SaleItem[] = [
    {
      id: `s2-dsi-${idx}-1`,
      productId: "s2-p-1",
      productName: "Alphonso Mango - Premium",
      quantity: mangoQty,
      unitPrice: 450,
      unitCost: 320,
      discountPercent: 0,
      lineTotal: +(mangoQty * 450).toFixed(2),
      lineCogs: +(mangoQty * 320).toFixed(2),
    },
    {
      id: `s2-dsi-${idx}-2`,
      productId: "s2-p-4",
      productName: "Solkadhi Coconut Milk",
      quantity: solkadhiQty,
      unitPrice: 25,
      unitCost: 18,
      discountPercent: 0,
      lineTotal: +(solkadhiQty * 25).toFixed(2),
      lineCogs: +(solkadhiQty * 18).toFixed(2),
    },
    {
      id: `s2-dsi-${idx}-3`,
      productId: "s2-p-9",
      productName: "Bhakarwadi",
      quantity: bhakarwadiQty,
      unitPrice: 120,
      unitCost: 85,
      discountPercent: 0,
      lineTotal: +(bhakarwadiQty * 120).toFixed(2),
      lineCogs: +(bhakarwadiQty * 85).toFixed(2),
    },
    {
      id: `s2-dsi-${idx}-4`,
      productId: "s2-p-7",
      productName: "Poha - Thick",
      quantity: pohaQty,
      unitPrice: 60,
      unitCost: 42,
      discountPercent: 0,
      lineTotal: +(pohaQty * 60).toFixed(2),
      lineCogs: +(pohaQty * 42).toFixed(2),
    },
  ];

  const totalAmount = +items.reduce((sum, i) => sum + i.lineTotal, 0).toFixed(2);
  const totalCogs = +items.reduce((sum, i) => sum + i.lineCogs, 0).toFixed(2);
  return {
    id: `s2-sale-${idx + 1}`,
    saleNumber: `SDB-${2001 + idx}`,
    customerName: indianCustomers[idx % indianCustomers.length]!,
    paymentMethod: idx % 2 === 0 ? "upi" : "cash",
    subtotal: totalAmount,
    discountAmount: 0,
    totalAmount,
    totalCogs,
    grossProfit: +(totalAmount - totalCogs).toFixed(2),
    soldAt: date.toISOString(),
    isDemo: true,
    items,
  };
});

export const sahyadriStockMovements: StockMovement[] = [
  {
    id: "s2-m-1",
    productId: "s2-p-1",
    productName: "Alphonso Mango - Premium",
    batchId: "s2-b-1",
    movementType: "sale",
    quantityDelta: -2,
    quantityBefore: 10,
    quantityAfter: 8,
    unitCost: 320,
    reason: "POS Sale SDB-2021 (UPI)",
    createdAt: inDays(-1),
  },
  {
    id: "s2-m-2",
    productId: "s2-p-4",
    productName: "Solkadhi Coconut Milk",
    batchId: "s2-b-4",
    movementType: "sale",
    quantityDelta: -6,
    quantityBefore: 9,
    quantityAfter: 3,
    unitCost: 18,
    reason: "POS Sale SDB-2020 (Cash)",
    createdAt: inDays(-1),
  },
];

export const sahyadriPurchaseOrders: PurchaseOrder[] = [
  {
    id: "s2-po-1",
    poNumber: "PO-SDB-201",
    supplierId: "s-4",
    supplierName: "Pune Agri Cooperative",
    status: "ordered",
    expectedDeliveryDate: inDays(1),
    orderedAt: inDays(-1),
    subtotal: 2100,
    notes: "Restock Solkadhi & Ratnagiri Alphonso crates",
    createdAt: inDays(-1),
    items: [
      {
        id: "s2-poi-1",
        productId: "s2-p-4",
        productName: "Solkadhi Coconut Milk",
        quantityOrdered: 30,
        quantityReceived: 0,
        unitCost: 18,
        lineTotal: 540,
      },
      {
        id: "s2-poi-2",
        productId: "s2-p-8",
        productName: "Kokum Sherbet",
        quantityOrdered: 20,
        quantityReceived: 0,
        unitCost: 22,
        lineTotal: 440,
      },
    ],
  },
];

export const sahyadriCampaigns: MarketingCampaign[] = [
  {
    id: "s2-camp-1",
    title: "Kothrud Mango & Solkadhi Rescue · 15% off",
    headline: "Fresh Konkan & Pune specials at Sahyadri Daily Basket!",
    description:
      "Save 15% today on chilled Solkadhi Coconut Milk (₹21) & Ratnagiri Alphonso Mangoes (₹382/doz).",
    objective: "Move near-expiry stock",
    discountPercentage: 15,
    durationDays: 2,
    targetAudience: "Paud Road & Kothrud households",
    language: "English",
    channel: "WhatsApp",
    whatsappMessage:
      "Sahyadri Daily Basket (Kothrud) — Fresh Rescue Offer (15% OFF)\n\n• 🥭 Alphonso Mango - Premium: ₹382/dozen (was ₹450 · 8 left)\n• 🥛 Solkadhi Coconut Milk: ₹21/pack (was ₹25 · 3 left)\n\nReply to reserve for evening pickup!",
    whatsappShareUrl:
      "https://wa.me/?text=Sahyadri%20Daily%20Basket%20Fresh%20Rescue%20-%2015%25%20OFF!",
    socialCaption: "Kothrud Fresh Deals — 15% off Ratnagiri Alphonso & Solkadhi today!",
    instoreDisplayText: "FRESH RESCUE: 15% OFF Alphonso Mango (₹382) & Solkadhi (₹21)",
    posterHeadline: "Fresh Konkan & Pune specials at Sahyadri Daily Basket!",
    posterSubtext: "15% OFF selected in-date produce & drinks",
    status: "ready",
    projectedSellThroughPct: 78,
    estimatedRescueValue: 820,
    productIds: ["s2-p-1", "s2-p-4"],
    createdAt: inDays(-1),
  },
];

export const sahyadriActivities: Activity[] = [
  {
    id: "s2-a-1",
    title: "UPI Sale recorded",
    detail: "SDB-2021 · Alphonso Mango & Bhakarwadi",
    time: "18 min ago",
    icon: "₹",
  },
  {
    id: "s2-a-2",
    title: "Purchase order sent",
    detail: "Pune Agri Cooperative · PO-SDB-201",
    time: "Yesterday",
    icon: "↓",
  },
  {
    id: "s2-a-3",
    title: "Low stock alert",
    detail: "Solkadhi Coconut Milk · 3 packs left",
    time: "Today",
    icon: "!",
  },
];

export const bakerySuppliers: Supplier[] = [
  {
    id: "bakery-s-1",
    businessId: "demo-biz-3",
    name: "FreshCrust Flour Mills",
    contact: "Harpreet Singh",
    phone: "+91 98720 33110",
    email: "orders@freshcrust.in",
    address: "Phase 1, Industrial Area, Chandigarh",
    leadDays: 2,
    products: ["Whole Wheat Sourdough", "Cake Flour", "Artisan Croissant"],
  },
  {
    id: "bakery-s-2",
    businessId: "demo-biz-3",
    name: "Meadow Dairy Ingredients",
    contact: "Simran Gill",
    phone: "+91 98550 88441",
    email: "supply@meadowdairy.in",
    address: "Dairy Complex, Mohali",
    leadDays: 1,
    products: ["Chocolate Truffle Cake", "Butter Croissant", "Cheesecake Slice"],
  },
];

export const bakeryProducts: Product[] = [
  ["bakery-p-1", "Whole Wheat Sourdough", "Bread", "800g loaf", 55, 95, 18, 10, "🥖", 38],
  ["bakery-p-2", "Butter Croissant", "Pastries", "piece", 32, 60, 24, 12, "🥐", 45],
  ["bakery-p-3", "Chocolate Truffle Cake", "Cakes", "500g box", 310, 520, 8, 4, "🎂", 16],
  ["bakery-p-4", "Blueberry Muffin", "Muffins", "piece", 42, 75, 20, 8, "🧁", 28],
  ["bakery-p-5", "Multigrain Cookies", "Cookies", "200g pack", 75, 140, 32, 10, "🍪", 22],
  ["bakery-p-6", "Chocolate Brownie", "Desserts", "piece", 48, 90, 14, 6, "🍫", 19],
  ["bakery-p-7", "Eggless Cheesecake Slice", "Cakes", "slice", 115, 210, 7, 5, "🍰", 12],
  ["bakery-p-8", "Garlic Herb Focaccia", "Bread", "400g loaf", 68, 125, 11, 8, "🥖", 17],
].map((row, index) => {
  const [id, name, category, unit, cost, price, stock, minStock, icon, sold7] = row as [
    string,
    string,
    string,
    string,
    number,
    number,
    number,
    number,
    string,
    number,
  ];
  return {
    id,
    businessId: "demo-biz-3",
    name,
    sku: `MBK-${String(index + 1).padStart(3, "0")}`,
    category,
    unit,
    cost,
    price,
    stock,
    minStock,
    supplierId: index % 2 === 0 ? "bakery-s-1" : "bakery-s-2",
    barcode: `8903000000${String(index + 1).padStart(2, "0")}`,
    description: `Freshly prepared ${name.toLowerCase()} with bakery-level quality control.`,
    expiryDate: inDays(index < 4 ? 4 + index : 30 + index),
    icon,
    sold7,
    sold30: sold7 * 4,
    isDemo: true,
  };
});

export const bakeryBatches: InventoryBatch[] = bakeryProducts.map((p, index) => ({
  id: `bakery-b-${index + 1}`,
  productId: p.id,
  batchNumber: `${p.sku}-01`,
  quantity: p.stock,
  initialQuantity: p.stock + p.sold7,
  purchasePrice: p.cost,
  manufacturingDate: inDays(-1),
  expiryDate: p.expiryDate,
  supplierId: p.supplierId,
  status: "active",
  receivedAt: inDays(-1),
}));

export const pharmacySuppliers: Supplier[] = [
  {
    id: "pharmacy-s-1",
    businessId: "demo-biz-4",
    name: "AsterGen Pharma Distribution",
    contact: "Anil Verma",
    phone: "+91 141 401 2200",
    email: "dispatch@astergen.in",
    address: "VKIA, Jaipur",
    leadDays: 2,
    products: ["Paracetamol 650", "Cetirizine 10mg", "ORS Sachet"],
  },
  {
    id: "pharmacy-s-2",
    businessId: "demo-biz-4",
    name: "HealthFirst Wellness Supply",
    contact: "Pooja Mehta",
    phone: "+91 141 502 1188",
    email: "supply@healthfirst.in",
    address: "Mansarovar, Jaipur",
    leadDays: 3,
    products: ["Vitamin C 500mg", "Digital Thermometer", "N95 Mask"],
  },
];

export const pharmacyProducts: Product[] = [
  ["pharmacy-p-1", "Paracetamol 650mg", "OTC Medicines", "10 tablets", 18, 32, 48, 20, "💊", 55],
  ["pharmacy-p-2", "Cetirizine 10mg", "OTC Medicines", "10 tablets", 22, 38, 36, 15, "💊", 34],
  ["pharmacy-p-3", "ORS Sachet", "First Aid", "21g sachet", 10, 18, 52, 20, "🧃", 42],
  ["pharmacy-p-4", "Vitamin C 500mg", "Vitamins", "15 tablets", 95, 180, 22, 10, "🍊", 18],
  ["pharmacy-p-5", "Digital Thermometer", "Medical Devices", "piece", 120, 225, 14, 6, "🌡️", 11],
  ["pharmacy-p-6", "Antiseptic Liquid", "First Aid", "100ml bottle", 58, 105, 26, 10, "🧴", 20],
  ["pharmacy-p-7", "N95 Respirator Mask", "Personal Care", "piece", 25, 55, 40, 15, "😷", 25],
  ["pharmacy-p-8", "Electrolyte Drink", "Nutrition", "200ml bottle", 28, 55, 30, 12, "🥤", 23],
].map((row, index) => {
  const [id, name, category, unit, cost, price, stock, minStock, icon, sold7] = row as [
    string,
    string,
    string,
    string,
    number,
    number,
    number,
    number,
    string,
    number,
  ];
  return {
    id,
    businessId: "demo-biz-4",
    name,
    sku: `SWP-${String(index + 1).padStart(3, "0")}`,
    category,
    unit,
    cost,
    price,
    stock,
    minStock,
    supplierId: index % 2 === 0 ? "pharmacy-s-1" : "pharmacy-s-2",
    barcode: `8904000000${String(index + 1).padStart(2, "0")}`,
    description: `Community pharmacy stock for ${name.toLowerCase()}, stocked with expiry tracking.`,
    expiryDate: inDays(120 + index * 30),
    manufacturingDate: inDays(-30),
    icon,
    sold7,
    sold30: sold7 * 4,
    isDemo: true,
  };
});

export const pharmacyBatches: InventoryBatch[] = pharmacyProducts.map((p, index) => ({
  id: `pharmacy-b-${index + 1}`,
  productId: p.id,
  batchNumber: `${p.sku}-01`,
  quantity: p.stock,
  initialQuantity: p.stock + p.sold7,
  purchasePrice: p.cost,
  manufacturingDate: p.manufacturingDate,
  expiryDate: p.expiryDate,
  supplierId: p.supplierId,
  status: "active",
  receivedAt: inDays(-3),
}));

export const boutiqueSuppliers: Supplier[] = [
  {
    id: "boutique-s-1",
    businessId: "demo-biz-5",
    name: "Rangrez Textile Collective",
    contact: "Aditi Menon",
    phone: "+91 40 2321 7710",
    email: "orders@rangreztextiles.in",
    address: "Charminar, Hyderabad",
    leadDays: 4,
    products: ["Handblock Kurta Set", "Chanderi Dupatta", "Silk Saree"],
  },
  {
    id: "boutique-s-2",
    businessId: "demo-biz-5",
    name: "Studio Accent Accessories",
    contact: "Kabir Khan",
    phone: "+91 40 2980 5542",
    email: "studio@accentaccessories.in",
    address: "Banjara Hills, Hyderabad",
    leadDays: 3,
    products: ["Oxidised Jhumkas", "Embroidered Potli", "Handcrafted Scarf"],
  },
];

export const boutiqueProducts: Product[] = [
  ["boutique-p-1", "Handblock Cotton Kurta Set", "Apparel", "set", 850, 1499, 12, 5, "👗", 9],
  ["boutique-p-2", "Chanderi Silk Dupatta", "Dupattas", "piece", 620, 1199, 18, 6, "🧣", 13],
  ["boutique-p-3", "Oxidised Silver Jhumkas", "Jewellery", "pair", 180, 399, 25, 8, "💍", 21],
  ["boutique-p-4", "Embroidered Potli Bag", "Accessories", "piece", 260, 549, 16, 5, "👜", 14],
  ["boutique-p-5", "Kalamkari Cotton Saree", "Sarees", "piece", 980, 1799, 9, 4, "🥻", 7],
  ["boutique-p-6", "Printed Linen Shirt", "Apparel", "piece", 520, 999, 20, 8, "👔", 16],
  ["boutique-p-7", "Handcrafted Cotton Scarf", "Accessories", "piece", 240, 499, 22, 8, "🧣", 18],
  ["boutique-p-8", "Festive Mirror Work Jacket", "Apparel", "piece", 1100, 2199, 6, 3, "🧥", 5],
].map((row, index) => {
  const [id, name, category, unit, cost, price, stock, minStock, icon, sold7] = row as [
    string,
    string,
    string,
    string,
    number,
    number,
    number,
    number,
    string,
    number,
  ];
  return {
    id,
    businessId: "demo-biz-5",
    name,
    sku: `RBQ-${String(index + 1).padStart(3, "0")}`,
    category,
    unit,
    cost,
    price,
    stock,
    minStock,
    supplierId: index % 2 === 0 ? "boutique-s-1" : "boutique-s-2",
    barcode: `8905000000${String(index + 1).padStart(2, "0")}`,
    description: `Curated ${name.toLowerCase()} selected for the Rangrez boutique collection.`,
    icon,
    sold7,
    sold30: sold7 * 4,
    isDemo: true,
  };
});

export const boutiqueBatches: InventoryBatch[] = boutiqueProducts.map((p, index) => ({
  id: `boutique-b-${index + 1}`,
  productId: p.id,
  batchNumber: `${p.sku}-01`,
  quantity: p.stock,
  initialQuantity: p.stock + p.sold7,
  purchasePrice: p.cost,
  manufacturingDate: inDays(-20),
  supplierId: p.supplierId,
  status: "active",
  receivedAt: inDays(-12),
}));

export const salesByDay = [
  { day: "Mon", actual: 2420, forecast: 2510 },
  { day: "Tue", actual: 2680, forecast: 2600 },
  { day: "Wed", actual: 2540, forecast: 2720 },
  { day: "Thu", actual: 3120, forecast: 2980 },
  { day: "Fri", actual: 3480, forecast: 3390 },
  { day: "Sat", actual: 4120, forecast: 3980 },
  { day: "Sun", actual: 3890, forecast: 3850 },
];

export const categoryMix = [
  { name: "Fruits & Veg", value: 24, fill: "var(--chart-violet)" },
  { name: "Bakery & Dairy", value: 22, fill: "var(--chart-mint)" },
  { name: "Foodgrains & Oil", value: 28, fill: "var(--chart-coral)" },
  { name: "Beverages", value: 26, fill: "var(--chart-4)" },
];

export const getExpiryDays = (expiryDate?: string, now = new Date()) => {
  if (!expiryDate) return null;
  const expiry = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((expiry.getTime() - today.getTime()) / 86_400_000);
};

export const getStockStatus = (product: Product, now = new Date()): StockStatus => {
  const days = getExpiryDays(product.expiryDate, now);
  if (days !== null && days < 0) return "Dead stock";
  if (days !== null && days <= 7) return "Near expiry";
  if (product.stock === 0) return "Out of stock";
  if (product.stock <= product.minStock) return "Low stock";
  if (product.stock > product.minStock * 3 && product.sold7 < product.stock * 0.2)
    return "Overstocked";
  return "Healthy";
};

export const getExpiryRecommendation = (
  product: Product,
  discountPercent: number,
  now = new Date(),
) => {
  const days = getExpiryDays(product.expiryDate, now);
  if (days !== null && days < 0) {
    return {
      canPromote: false,
      price: 0,
      revenue: 0,
      margin: 0,
      reason: "Expired items cannot be promoted or sold.",
    };
  }
  const price = Math.max(0, product.price * (1 - discountPercent / 100));
  return {
    canPromote: true,
    price,
    revenue: price * product.stock,
    margin: (price - product.cost) * product.stock,
    reason:
      days !== null && days <= 3
        ? "Prioritise a same-day rescue offer."
        : "This item is still within its safe selling window.",
  };
};

/** GROZI is an India-first product: all monetary values are intentionally displayed in rupees. */
export const currency = (amount: number, _currencyCode = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount < 100 && amount % 1 !== 0 ? 2 : 0,
  }).format(amount);

export const shortCurrency = (amount: number, _currencyCode = "INR") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);

export const readableDate = (date: string) =>
  new Intl.DateTimeFormat("en-IN", { month: "short", day: "numeric" }).format(
    new Date(`${date.slice(0, 10)}T00:00:00`),
  );
