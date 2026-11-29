import { useState, type FormEvent } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  BrainCircuit,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Camera,
  LayoutDashboard,
  Leaf,
  LogIn,
  LogOut,
  Menu,
  MessageCircle,
  Mic,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WorkspaceProvider, useWorkspace } from "@/lib/grozi-state";
import { BrandLogo } from "@/components/grozi/brand-logo";
import { LanguageSelector } from "@/components/grozi/language-selector";
import { useLanguage } from "@/lib/language";

const baseNavItems = [
  { to: "/workspace/overview", label: "Overview", icon: LayoutDashboard, group: "Workspace" },
  { to: "/workspace/inventory", label: "Inventory", icon: Package, group: "Workspace" },
  {
    to: "/workspace/action-centre",
    label: "AI Action Centre",
    icon: BrainCircuit,
    group: "Intelligence",
  },
  {
    to: "/workspace/retail-intelligence",
    label: "Autonomous manager",
    icon: Bot,
    group: "Intelligence",
  },
  { to: "/workspace/insights", label: "AI insights", icon: Sparkles, group: "Intelligence" },
  { to: "/workspace/voice-advisor", label: "Voice advisor", icon: Mic, group: "Intelligence" },
  { to: "/workspace/forecast", label: "Demand forecast", icon: Activity, group: "Intelligence" },
  { to: "/workspace/expiry", label: "Expiry rescue", icon: Leaf, group: "Intelligence" },
  { to: "/workspace/promotions", label: "Promotions", icon: ShoppingBag, group: "Commerce" },
  { to: "/workspace/analytics", label: "Sales analytics", icon: BarChart3, group: "Commerce" },
  { to: "/workspace/suppliers", label: "Suppliers & orders", icon: Truck, group: "Operations" },
  { to: "/workspace/vision", label: "Grozi Vision", icon: Camera, group: "Operations" },
  { to: "/workspace/reports", label: "Reports", icon: ClipboardList, group: "Operations" },
  { to: "/workspace/settings", label: "Settings", icon: Settings, group: "Operations" },
] as const;

export function WorkspaceLayout() {
  return (
    <WorkspaceProvider>
      <WorkspaceFrame />
    </WorkspaceProvider>
  );
}

function WorkspaceFrame() {
  const { t } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const {
    user,
    isAuthenticated,
    isDemoMode,
    businesses,
    activeBusiness,
    switchBusiness,
    signOut,
    products,
    expiryRisks,
    notifications,
    markNotificationRead,
    error,
  } = useWorkspace();

  const lowCount = products.filter((p) => p.stock <= p.minStock).length;
  const expiryCount = expiryRisks.length;
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const navItems = baseNavItems.map((item) => ({
    ...item,
    label: t(item.label),
    count:
      item.to === "/workspace/inventory" && lowCount > 0
        ? String(lowCount)
        : item.to === "/workspace/expiry" && expiryCount > 0
          ? String(expiryCount)
          : undefined,
  }));

  const groups = [...new Set(navItems.map((item) => item.group))];

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void navigate({ to: "/workspace/inventory" });
    setTimeout(() => {
      document.dispatchEvent(new CustomEvent("grozi-search", { detail: search }));
    }, 50);
  };

  const displayName = user?.fullName || activeBusiness.ownerName || "Aarav Kulkarni";
  const initials = displayName
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sidebar = (
    <aside
      className={`flex h-full flex-col border-r border-border/70 bg-sidebar transition-[width] duration-300 ${collapsed ? "w-[76px]" : "w-[258px]"}`}
    >
      <div className="flex h-[76px] items-center justify-between px-4">
        <Link to="/workspace/overview" aria-label="GROZI workspace">
          <BrandLogo compact={collapsed} />
        </Link>
        {!collapsed && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Collapse sidebar"
            className="size-8 text-muted-foreground"
            onClick={() => setCollapsed(true)}
          >
            <ChevronLeft size={17} />
          </Button>
        )}
        {collapsed && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Expand sidebar"
            className="size-8 text-muted-foreground"
            onClick={() => setCollapsed(false)}
          >
            <ChevronRight size={17} />
          </Button>
        )}
      </div>

      <div className={`relative px-3 pb-3 ${collapsed ? "px-2" : ""}`}>
        <button
          onClick={() => setStoreMenuOpen((open) => !open)}
          className={`flex w-full items-center gap-2.5 rounded-xl border border-border/70 bg-card px-2.5 py-2 text-left transition hover:border-primary/25 ${collapsed ? "justify-center px-1" : ""}`}
          aria-label="Switch store"
          aria-expanded={storeMenuOpen}
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-primary">
            <Building2 size={16} />
          </span>
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold text-brand-ink">
                  {activeBusiness.name}
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {activeBusiness.city || activeBusiness.category}
                </span>
              </span>
              <ChevronDown size={14} className="shrink-0 text-muted-foreground" />
            </>
          )}
        </button>

        {storeMenuOpen && !collapsed && (
          <div className="absolute left-3 right-3 top-14 z-40 rounded-xl border border-border bg-card p-1.5 shadow-soft">
            {businesses.map((biz) => (
              <button
                key={biz.id}
                onClick={() => {
                  switchBusiness(biz.id);
                  setStoreMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                  biz.id === activeBusiness.id
                    ? "bg-brand-soft font-semibold text-brand-deep"
                    : "text-foreground hover:bg-muted"
                }`}
              >
                <span className="truncate">{biz.name}</span>
                {biz.isDemo && (
                  <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[9px]">DEMO</span>
                )}
              </button>
            ))}
            <Link
              to="/workspace/settings"
              onClick={() => setStoreMenuOpen(false)}
              className="mt-1 block rounded-lg border-t border-border/70 px-2.5 py-2 text-xs font-semibold text-primary hover:bg-muted"
            >
              + Manage or add store
            </Link>
          </div>
        )}
      </div>

      <nav
        aria-label="Workspace navigation"
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3"
      >
        {groups.map((group) => (
          <div key={group}>
            <p
              className={`mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/80 ${collapsed ? "sr-only" : ""}`}
            >
              {group}
            </p>
            <div className="space-y-0.5">
              {navItems
                .filter((item) => item.group === group)
                .map(({ to, label, icon: Icon, count }) => {
                  const active = pathname === to;
                  return (
                    <Link
                      key={to}
                      to={to}
                      onClick={() => setMobileOpen(false)}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? label : undefined}
                      className={`group flex h-10 items-center gap-3 rounded-lg px-2.5 text-[13px] font-medium transition-colors ${collapsed ? "justify-center px-0" : ""} ${active ? "bg-brand-soft text-brand-deep" : "text-muted-foreground hover:bg-muted/80 hover:text-foreground"}`}
                    >
                      <Icon
                        size={17}
                        className={`shrink-0 ${active ? "text-primary" : "text-muted-foreground group-hover:text-foreground"}`}
                      />
                      {!collapsed && (
                        <>
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                          {count && (
                            <span className="grid min-w-5 place-items-center rounded-full bg-brand-mint px-1.5 text-[10px] font-bold text-brand-green">
                              {count}
                            </span>
                          )}
                        </>
                      )}
                    </Link>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      {!collapsed && (
        <div className="m-3 rounded-xl soft-lilac p-3.5">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-card text-primary shadow-card">
              <Sparkles size={16} />
            </span>
            <span className="text-xs font-bold text-brand-ink">Grozi AI</span>
            <span className="ml-auto size-1.5 rounded-full bg-brand-green" />
          </div>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            Your daily shelf check is ready.
          </p>
          <Link
            to="/workspace/assistant"
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-brand-deep"
          >
            Ask a question <ChevronRight size={13} />
          </Link>
        </div>
      )}

      <div className={`border-t border-border/70 p-3 ${collapsed ? "flex justify-center" : ""}`}>
        <Link
          to="/"
          className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          title="Return to GROZI home"
        >
          <CircleHelp size={16} />
          {!collapsed && <span>Help &amp; home</span>}
        </Link>
      </div>
    </aside>
  );

  const topbarProps = {
    search,
    setSearch,
    submitSearch,
    notificationsOpen,
    setNotificationsOpen,
    notifications,
    unreadCount,
    markNotificationRead,
    productsCount: products.length,
    displayName,
    initials,
    isAuthenticated,
    isDemoMode,
    onSignOut: async () => {
      await signOut();
      toast.success("Signed out — the open demo workspace remains available.");
      void navigate({ to: "/workspace/overview" });
    },
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-soft"
      >
        Skip to workspace content
      </a>
      <div className="hidden min-h-screen md:flex">
        <div className="fixed inset-y-0 left-0 z-30">{sidebar}</div>
        <div
          className={`min-w-0 flex-1 transition-[margin] duration-300 ${collapsed ? "ml-[76px]" : "ml-[258px]"}`}
        >
          <WorkspaceTopbar {...topbarProps} />
          <main id="workspace-main" className="mx-auto max-w-[1510px] px-7 py-7 lg:px-9">
            {error && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {error}
              </div>
            )}
            <Outlet />
          </main>
        </div>
      </div>

      <div className="flex min-h-screen flex-col md:hidden">
        <WorkspaceTopbar {...topbarProps} mobile onMenu={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-[1510px] flex-1 px-4 py-5 sm:px-6">
          <Outlet />
        </main>
        <Link
          to="/workspace/assistant"
          aria-label="Open Grozi AI assistant"
          className="fixed bottom-5 right-5 z-20 grid size-14 place-items-center rounded-full brand-gradient text-primary-foreground shadow-soft"
        >
          <MessageCircle size={22} />
          <span className="absolute right-0 top-0 size-3 rounded-full border-2 border-background bg-brand-green" />
        </Link>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-brand-ink/35 md:hidden"
          >
            <motion.div
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ duration: 0.22 }}
              className="h-full w-[min(84vw,300px)]"
            >
              {sidebar}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="absolute left-[min(84vw,300px)] top-3 size-10 rounded-full bg-card shadow-card"
              >
                <X size={18} />
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WorkspaceTopbar({
  search,
  setSearch,
  submitSearch,
  notificationsOpen,
  setNotificationsOpen,
  notifications,
  unreadCount,
  markNotificationRead,
  productsCount,
  displayName,
  initials,
  isAuthenticated,
  isDemoMode,
  onSignOut,
  mobile = false,
  onMenu,
}: {
  search: string;
  setSearch: (value: string) => void;
  submitSearch: (event: FormEvent<HTMLFormElement>) => void;
  notificationsOpen: boolean;
  setNotificationsOpen: (open: boolean) => void;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    actionRoute: string;
    severity: string;
    isRead: boolean;
  }>;
  unreadCount: number;
  markNotificationRead: (id: string) => Promise<void>;
  productsCount: number;
  displayName: string;
  initials: string;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  onSignOut: () => Promise<void>;
  mobile?: boolean;
  onMenu?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-xl sm:px-6 lg:px-9">
      <div className="flex min-w-0 items-center gap-3">
        {mobile && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open navigation"
            onClick={onMenu}
            className="shrink-0"
          >
            <Menu size={19} />
          </Button>
        )}
        {mobile && (
          <Link to="/workspace/overview" aria-label="GROZI workspace">
            <BrandLogo compact />
          </Link>
        )}
        <form onSubmit={submitSearch} className="relative hidden w-full max-w-[390px] sm:block">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("Search inventory...")}
            aria-label="Search inventory"
            className="h-10 rounded-xl border-border/70 bg-card pl-9 pr-14 text-sm"
          />
          <kbd className="absolute right-3 top-1/2 -translate-y-1/2 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
            ↵
          </kbd>
        </form>
        {isDemoMode && (
          <span className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-primary/20 bg-brand-soft px-3 py-1 text-[11px] font-semibold text-brand-deep lg:inline-flex">
            Demo store · open access
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <LanguageSelector compact className="hidden sm:inline-flex" />
        <Link
          to="/workspace/assistant"
          aria-label="Open Grozi AI"
          title="Open Grozi AI"
          className="grid size-9 place-items-center rounded-lg text-primary transition hover:bg-brand-soft"
        >
          <BrainCircuit size={18} />
        </Link>
        <div className="relative">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            onClick={() => setNotificationsOpen(!notificationsOpen)}
            className="relative size-9"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute right-1.5 top-1.5 grid min-w-3.5 place-items-center rounded-full bg-brand-green px-1 text-[8px] font-bold text-primary-foreground">
                {unreadCount}
              </span>
            )}
          </Button>
          <AnimatePresence>
            {notificationsOpen && (
              <motion.div
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                className="absolute right-0 top-12 max-h-[420px] w-[min(88vw,340px)] overflow-y-auto rounded-xl border border-border bg-card p-4 shadow-soft"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-brand-ink">Today’s alerts</h3>
                  <span className="rounded-full bg-brand-soft px-2 py-1 text-[10px] font-bold text-brand-deep">
                    {productsCount} products
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      All caught up — no active alerts.
                    </p>
                  ) : (
                    notifications.slice(0, 6).map((note) => (
                      <Link
                        key={note.id}
                        to={note.actionRoute as "/workspace/expiry"}
                        onClick={() => {
                          void markNotificationRead(note.id);
                          setNotificationsOpen(false);
                        }}
                        className={`block rounded-lg p-3 transition ${
                          note.severity === "critical"
                            ? "bg-red-50/80 hover:bg-red-50"
                            : "bg-brand-soft/65 hover:bg-brand-soft"
                        } ${note.isRead ? "opacity-60" : ""}`}
                      >
                        <p className="text-xs font-semibold text-brand-ink">{note.title}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">{note.message}</p>
                      </Link>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <Link
          to="/workspace/settings"
          className="flex items-center gap-2 rounded-xl px-1.5 py-1 transition hover:bg-muted/70 sm:px-2"
        >
          <span className="grid size-8 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-deep">
            {initials || "MC"}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-xs font-bold text-brand-ink">{displayName}</span>
            <span className="block text-[10px] text-muted-foreground">
              {isAuthenticated ? "Owner" : "Demo Owner"}
            </span>
          </span>
          <ChevronDown size={14} className="hidden text-muted-foreground sm:block" />
        </Link>
        {isAuthenticated ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void onSignOut()}
            className="size-8 text-muted-foreground"
          >
            <LogOut size={16} />
          </Button>
        ) : (
          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label="Open demo workspace"
            title="Open demo workspace"
            className="size-8 text-primary"
          >
            <Link to="/workspace/overview">
              <LogIn size={16} />
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
