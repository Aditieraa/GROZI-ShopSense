import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Heart, Minus, Plus, ShoppingCart, Store } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { WorkspaceProvider, useWorkspace } from "@/lib/grozi-state";
import { getExpiryDays } from "@/lib/grozi-data";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/grozi/brand-logo";

function CustomerStorefrontPage() {
  const { activeBusiness, products, recordSale, settings } = useWorkspace();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState(24 * 60 * 60);

  useEffect(() => {
    const timer = window.setInterval(
      () => setSecondsLeft((current) => (current > 0 ? current - 1 : 24 * 60 * 60)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, []);

  const offers = useMemo(
    () =>
      products
        .filter((product) => {
          const days = getExpiryDays(product.expiryDate);
          return product.stock > 0 && (days === null || days <= 7);
        })
        .slice(0, 8),
    [products],
  );

  const cartLines = Object.entries(cart).filter(([, quantity]) => quantity > 0);
  const cartTotal = cartLines.reduce((sum, [productId, quantity]) => {
    const product = products.find((item) => item.id === productId);
    return sum + (product?.price ?? 0) * quantity;
  }, 0);
  const countdown = `${String(Math.floor(secondsLeft / 3600)).padStart(2, "0")}:${String(
    Math.floor((secondsLeft % 3600) / 60),
  ).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const combo = offers.slice(0, 2);

  const placeOrder = async () => {
    if (!cartLines.length) {
      toast.error("Add at least one item to the cart.");
      return;
    }
    try {
      await recordSale({
        customerName: "Customer storefront",
        paymentMethod: "upi",
        items: cartLines.map(([productId, quantity]) => ({ productId, quantity })),
      });
      setCart({});
      toast.success("Customer order recorded. Payment can be confirmed at checkout.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not place the order.");
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-6 sm:px-6">
      <header className="mx-auto flex max-w-6xl items-center justify-between">
        <BrandLogo />
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-2 text-sm font-semibold text-brand-ink sm:flex">
            <Store size={16} className="text-primary" />
            {activeBusiness.name}
          </span>
          <Button asChild size="sm" variant="outline" className="rounded-full">
            <Link to="/" aria-label="Back to GROZI landing page">
              <ArrowLeft size={14} />
              Back to GROZI
            </Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto mt-8 max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
          Live local offers
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-brand-ink">Shop fresh. Save local.</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Live in-date rescue deals and everyday essentials from {activeBusiness.name}.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <span
            aria-live="polite"
            className="rounded-full bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
          >
            Rescue offer countdown: {countdown}
          </span>
          {combo.length === 2 && (
            <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-bold text-brand-deep">
              Combo: {combo[0]?.name} + {combo[1]?.name}
            </span>
          )}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {offers.map((product) => {
            const days = getExpiryDays(product.expiryDate);
            const quantity = cart[product.id] ?? 0;
            const favourite = favorites.has(product.id);
            return (
              <article
                key={product.id}
                className="rounded-2xl border border-border/70 bg-card p-4 shadow-card"
              >
                <div className="flex items-start justify-between">
                  <span className="text-3xl" aria-hidden="true">
                    {product.icon}
                  </span>
                  <button
                    type="button"
                    aria-label={`${favourite ? "Remove" : "Add"} ${product.name} ${favourite ? "from" : "to"} favourites`}
                    onClick={() =>
                      setFavorites((current) => {
                        const next = new Set(current);
                        if (next.has(product.id)) next.delete(product.id);
                        else next.add(product.id);
                        return next;
                      })
                    }
                  >
                    <Heart
                      size={18}
                      fill={favourite ? "currentColor" : "none"}
                      className={favourite ? "text-primary" : "text-muted-foreground"}
                    />
                  </button>
                </div>
                <h2 className="mt-4 font-bold text-brand-ink">{product.name}</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {days === null ? "In stock" : days <= 0 ? "Today rescue" : `${days} day(s) left`}
                </p>
                <p className="mt-3 text-lg font-extrabold text-brand-ink">
                  ₹{product.price.toFixed(2)}
                </p>
                <div className="mt-3 flex items-center justify-between">
                  {quantity === 0 ? (
                    <Button
                      size="sm"
                      onClick={() => setCart((current) => ({ ...current, [product.id]: 1 }))}
                    >
                      <ShoppingCart size={14} /> Add
                    </Button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="outline"
                        aria-label={`Decrease ${product.name}`}
                        onClick={() =>
                          setCart((current) => ({
                            ...current,
                            [product.id]: Math.max(0, quantity - 1),
                          }))
                        }
                      >
                        <Minus size={14} />
                      </Button>
                      <span className="w-6 text-center text-sm font-bold">{quantity}</span>
                      <Button
                        size="icon"
                        aria-label={`Increase ${product.name}`}
                        onClick={() =>
                          setCart((current) => ({ ...current, [product.id]: quantity + 1 }))
                        }
                      >
                        <Plus size={14} />
                      </Button>
                    </div>
                  )}
                  <span className="text-xs text-muted-foreground">{product.stock} left</span>
                </div>
              </article>
            );
          })}
        </div>

        {offers.length === 0 && (
          <p className="mt-6 rounded-xl border border-border/70 p-6 text-sm text-muted-foreground">
            No rescue offers are in stock right now. Everyday inventory remains available in the
            store workspace.
          </p>
        )}

        {cartLines.length > 0 && (
          <aside
            aria-label="Shopping cart"
            className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between rounded-2xl bg-brand-ink px-4 py-3 text-primary-foreground shadow-soft"
          >
            <div>
              <b>{cartLines.length} item(s)</b>
              <span className="ml-2 text-sm">₹{cartTotal.toFixed(2)}</span>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void placeOrder()}>
              Place order
            </Button>
          </aside>
        )}
      </section>
    </main>
  );
}

export function PublicCustomerStorefront() {
  return (
    <WorkspaceProvider>
      <CustomerStorefrontPage />
    </WorkspaceProvider>
  );
}
