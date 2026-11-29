import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, MessageCircle, Plus, Printer, RotateCcw, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { currency, readableDate, type PurchaseOrder } from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";
import { Card, Empty, Field, PageHead } from "@/components/grozi/shared-ui";

/** Manages store suppliers and printable/receivable purchase orders. */
export function SuppliersPage() {
  const {
    activeBusiness,
    suppliers,
    products,
    purchaseOrders,
    forecasts,
    settings,
    addSupplier,
    createPurchaseOrder,
    receivePurchaseOrder,
  } = useWorkspace();

  const [supplierOpen, setSupplierOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState<string | null>(null);
  const [poItems, setPoItems] = useState<
    Array<{
      productId: string;
      quantityOrdered: number;
      unitCost: number;
      expiryDate?: string | undefined;
    }>
  >([]);
  const [expectedDate, setExpectedDate] = useState("");
  const [receivingId, setReceivingId] = useState<string | null>(null);
  const [printPo, setPrintPo] = useState<PurchaseOrder | null>(null);
  const [supplierReturns, setSupplierReturns] = useState<
    Array<{ id: string; supplierName: string; quantity: number; reason: string; createdAt: string }>
  >([]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(`grozi-supplier-returns:${activeBusiness.id}`);
      setSupplierReturns(stored ? JSON.parse(stored) : []);
    } catch {
      setSupplierReturns([]);
    }
  }, [activeBusiness.id]);

  const openPoDialog = (supplierId: string) => {
    const supplier = suppliers.find((s) => s.id === supplierId);
    const mapped = products.filter((p) => p.supplierId === supplierId);
    const candidates = mapped.length > 0 ? mapped : products.slice(0, 2);
    const suggested = candidates.map((p) => {
      const f = forecasts.find((x) => x.productId === p.id);
      return {
        productId: p.id,
        quantityOrdered: Math.max(6, f?.recommendedReorderQty || p.minStock),
        unitCost: p.cost,
      };
    });
    const lead = supplier?.leadDays ?? 2;
    const d = new Date();
    d.setDate(d.getDate() + lead);
    setExpectedDate(d.toISOString().slice(0, 10));
    setPoItems(suggested.slice(0, 4));
    setPoSupplierId(supplierId);
  };

  const submitSupplier = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      await addSupplier({
        name: String(d.get("name")).trim(),
        contact: String(d.get("contact")).trim(),
        phone: String(d.get("phone")).trim(),
        email: String(d.get("email")).trim(),
        address: String(d.get("address") || "").trim(),
        leadDays: Number(d.get("leadDays")) || 2,
        products: [],
      });
      setSupplierOpen(false);
      toast.success("Supplier added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add supplier.");
    }
  };

  const submitPo = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!poSupplierId || poItems.length === 0) return;
    try {
      const po = await createPurchaseOrder({
        supplierId: poSupplierId,
        expectedDeliveryDate: expectedDate || undefined,
        status: "ordered",
        items: poItems,
      });
      setPoSupplierId(null);
      toast.success(`Purchase order ${po.poNumber} created`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create PO.");
    }
  };

  const sendReorderToSupplier = (supplier: (typeof suppliers)[number]) => {
    const mapped = products.filter((product) => product.supplierId === supplier.id);
    const candidates = mapped.length ? mapped : products.slice(0, 4);
    const lines = candidates
      .filter((product) => product.stock <= product.minStock)
      .map((product) => {
        const forecast = forecasts.find((item) => item.productId === product.id);
        const qty = forecast?.recommendedReorderQty ?? Math.max(product.minStock * 2, 6);
        return `• ${product.name}: ${qty} ${product.unit}`;
      });
    if (lines.length === 0) {
      lines.push(
        ...candidates.slice(0, 4).map((product) => `• ${product.name}: 6 ${product.unit}`),
      );
    }
    const text = `Hello ${supplier.contact || supplier.name},\\nPlease confirm this reorder:\\n${lines.join("\\n")}\\n\\nThank you.`;
    const phone = supplier.phone.replace(/[^0-9]/g, "");
    window.open(
      `https://wa.me/${phone}?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const logSupplierReturn = (supplier: (typeof suppliers)[number]) => {
    const reason = window.prompt(
      `Return reason for ${supplier.name}:`,
      "Expired / damaged / wrong item",
    );
    if (!reason?.trim()) return;
    const qtyText = window.prompt("Quantity to return:", "1");
    const quantity = Number(qtyText);
    if (!Number.isInteger(quantity) || quantity < 1) {
      toast.error("Enter a valid return quantity.");
      return;
    }
    setSupplierReturns((current) => {
      const next = [
        {
          id: crypto.randomUUID(),
          supplierName: supplier.name,
          quantity,
          reason: reason.trim(),
          createdAt: new Date().toISOString(),
        },
        ...current,
      ];
      localStorage.setItem(`grozi-supplier-returns:${activeBusiness.id}`, JSON.stringify(next));
      return next;
    });
    toast.success(`Supplier return recorded for ${supplier.name}`);
  };

  return (
    <div>
      <PageHead title="Suppliers & orders">
        <Button className="rounded-xl" onClick={() => setSupplierOpen(true)}>
          <Plus size={16} /> Add supplier
        </Button>
      </PageHead>

      <div className="grid gap-4 lg:grid-cols-2">
        {suppliers.map((supplier) => {
          const mappedCount = products.filter((p) => p.supplierId === supplier.id).length;
          return (
            <Card key={supplier.id}>
              <div className="flex justify-between">
                <div>
                  <h2 className="font-bold text-brand-ink">{supplier.name}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {supplier.contact} · {supplier.phone}
                  </p>
                  {supplier.email && (
                    <p className="text-[11px] text-muted-foreground">{supplier.email}</p>
                  )}
                </div>
                <span className="grid size-9 place-items-center rounded-xl bg-brand-mint text-brand-green">
                  <Truck size={17} />
                </span>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                {mappedCount || supplier.products.length} mapped products · {supplier.leadDays}-day
                delivery lead
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-4 rounded-lg"
                onClick={() => openPoDialog(supplier.id)}
              >
                Create purchase order
              </Button>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => sendReorderToSupplier(supplier)}>
                  <MessageCircle size={14} /> Send reorder on WhatsApp
                </Button>
                <Button size="sm" variant="ghost" onClick={() => logSupplierReturn(supplier)}>
                  <RotateCcw size={14} /> Log supplier return
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="mt-5">
        <h2 className="font-bold text-brand-ink">Purchase orders</h2>
        <div className="mt-4 space-y-3">
          {purchaseOrders.length === 0 ? (
            <Empty text="No purchase orders yet. Create one from a supplier card or Demand Forecast." />
          ) : (
            purchaseOrders.map((po) => (
              <div
                key={po.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/25 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <b className="text-sm text-brand-ink">{po.poNumber}</b>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        po.status === "received"
                          ? "bg-brand-mint text-brand-green"
                          : "bg-brand-soft text-brand-deep"
                      }`}
                    >
                      {po.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {po.supplierName || "Supplier"} · {po.items.length} line item(s) ·{" "}
                    {currency(po.subtotal, settings.currencyCode)}
                    {po.expectedDeliveryDate
                      ? ` · ETA ${readableDate(po.expectedDeliveryDate)}`
                      : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPrintPo(po)}>
                    <Printer size={14} /> Print
                  </Button>
                  <Button
                    size="sm"
                    disabled={po.status === "received" || receivingId === po.id}
                    onClick={() => {
                      setReceivingId(po.id);
                      void receivePurchaseOrder(po.id)
                        .then(() =>
                          toast.success(`${po.poNumber} received and stock batches updated`),
                        )
                        .catch((err) =>
                          toast.error(err instanceof Error ? err.message : "Receive failed"),
                        )
                        .finally(() => setReceivingId(null));
                    }}
                  >
                    <CheckCircle2 size={14} />{" "}
                    {po.status === "received"
                      ? "Received"
                      : receivingId === po.id
                        ? "Receiving…"
                        : "Receive stock"}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {supplierReturns.length > 0 && (
        <Card className="mt-5">
          <h2 className="font-bold text-brand-ink">Supplier returns</h2>
          <div className="mt-3 space-y-2">
            {supplierReturns.map((record) => (
              <div
                key={record.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 p-3 text-xs"
              >
                <b>{record.supplierName}</b>
                <span className="text-muted-foreground">
                  Qty {record.quantity} · {record.reason} ·{" "}
                  {new Date(record.createdAt).toLocaleDateString("en-IN")}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Dialog open={supplierOpen} onOpenChange={setSupplierOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add supplier</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitSupplier} className="grid gap-4">
            <Field name="name" label="Supplier name" value="" />
            <Field name="contact" label="Contact person" value="" />
            <Field name="phone" label="Phone" value="" />
            <Field name="email" label="Email" value="" />
            <Field name="address" label="Address" value="" required={false} />
            <Field name="leadDays" label="Lead time (days)" value={2} type="number" />
            <Button>Add supplier</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!poSupplierId} onOpenChange={(v) => !v && setPoSupplierId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create purchase order</DialogTitle>
          </DialogHeader>
          <form onSubmit={submitPo} className="space-y-4">
            <div>
              <Label htmlFor="po-eta">Expected delivery date</Label>
              <Input
                id="po-eta"
                type="date"
                value={expectedDate}
                onChange={(e) => setExpectedDate(e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="space-y-2">
              {poItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-[1.4fr_.6fr_.7fr] items-center gap-2">
                  <select
                    aria-label="PO Product"
                    name={`poProduct${idx}`}
                    value={item.productId}
                    onChange={(e) => {
                      const prod = products.find((p) => p.id === e.target.value);
                      setPoItems((prev) =>
                        prev.map((x, i) =>
                          i === idx
                            ? {
                                ...x,
                                productId: e.target.value,
                                unitCost: prod?.cost ?? x.unitCost,
                              }
                            : x,
                        ),
                      );
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    min={1}
                    aria-label="Order quantity"
                    value={item.quantityOrdered}
                    onChange={(e) =>
                      setPoItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, quantityOrdered: Number(e.target.value) || 1 } : x,
                        ),
                      )
                    }
                    className="h-9 text-xs"
                  />
                  <Input
                    type="date"
                    aria-label="Expected batch expiry"
                    value={item.expiryDate ?? ""}
                    onChange={(e) =>
                      setPoItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, expiryDate: e.target.value || undefined } : x,
                        ),
                      )
                    }
                    className="h-9 text-xs"
                  />
                </div>
              ))}
            </div>
            <Button className="w-full">Submit purchase order</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!printPo} onOpenChange={(v) => !v && setPrintPo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Purchase order · {printPo?.poNumber}</DialogTitle>
          </DialogHeader>
          {printPo && (
            <div className="space-y-3 text-sm">
              <p className="text-muted-foreground">
                Supplier: <b className="text-brand-ink">{printPo.supplierName}</b> · Status:{" "}
                <b>{printPo.status}</b>
              </p>
              <div className="rounded-xl border border-border p-3 text-xs">
                {printPo.items.map((item) => (
                  <div key={item.id} className="flex justify-between py-1">
                    <span>
                      {item.productName ?? item.productId} × {item.quantityOrdered}
                    </span>
                    <b>{currency(item.lineTotal, settings.currencyCode)}</b>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-border pt-2 font-bold">
                  <span>Total</span>
                  <span>{currency(printPo.subtotal, settings.currencyCode)}</span>
                </div>
              </div>
              <Button className="w-full" onClick={() => window.print()}>
                <Printer size={15} /> Print purchase order
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
