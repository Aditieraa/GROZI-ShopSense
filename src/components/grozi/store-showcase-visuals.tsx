import { AnimatePresence, motion } from "framer-motion";
import { Check, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import produceBasket from "@/assets/grozi-produce.webp";

export type StoreCategoryId = "grocery" | "pharmacy" | "bakery" | "boutique";

type StoreShowcaseItem = {
  id: StoreCategoryId;
  label: string;
  badgeText: string;
  healthLabel: string;
  healthValue: string;
  orbitEmojis: [string, string, string];
  accentBg: string;
};

const STORE_ITEMS: StoreShowcaseItem[] = [
  {
    id: "grocery",
    label: "Grocery",
    badgeText: "Ready for the week",
    healthLabel: "Stock health",
    healthValue: "Looking fresh",
    orbitEmojis: ["🍋", "🍓", "🥑"],
    accentBg: "bg-brand-mint text-brand-green",
  },
  {
    id: "pharmacy",
    label: "Pharmacy",
    badgeText: "Batch & expiry safe",
    healthLabel: "Expiry watch",
    healthValue: "Zero lapsed stock",
    orbitEmojis: ["💊", "🩺", "🩹"],
    accentBg: "bg-brand-soft text-primary",
  },
  {
    id: "bakery",
    label: "Bakery",
    badgeText: "Evening rescue ready",
    healthLabel: "Daily bake",
    healthValue: "94% sell-through",
    orbitEmojis: ["🥐", "🥖", "🧁"],
    accentBg: "bg-amber-100 text-amber-800",
  },
  {
    id: "boutique",
    label: "Boutique",
    badgeText: "Dead-stock rescue",
    healthLabel: "Margin lift",
    healthValue: "+18% local promos",
    orbitEmojis: ["👗", "👜", "✨"],
    accentBg: "bg-rose-100 text-rose-700",
  },
];

function PharmacyIllustration({ className = "h-full w-full" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Pharmacy bottles, capsules, and batch-tracked wellness kit"
    >
      <defs>
        <linearGradient id="ph-bg" x1="40" y1="30" x2="280" y2="290" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EDE9FE" />
          <stop offset="1" stopColor="#D1FAE5" />
        </linearGradient>
        <linearGradient
          id="ph-bottle"
          x1="100"
          y1="80"
          x2="200"
          y2="250"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
        <linearGradient
          id="ph-cap"
          x1="110"
          y1="60"
          x2="190"
          y2="95"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E2E8F0" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="164" r="118" fill="url(#ph-bg)" />
      {/* Pharmacy kit box */}
      <rect
        x="64"
        y="138"
        width="128"
        height="106"
        rx="20"
        fill="#FFFFFF"
        stroke="#DDD6FE"
        strokeWidth="4"
      />
      <rect x="114" y="164" width="28" height="54" rx="8" fill="#10B981" />
      <rect x="101" y="177" width="54" height="28" rx="8" fill="#10B981" />
      {/* Medicine bottle */}
      <rect x="150" y="92" width="90" height="148" rx="22" fill="url(#ph-bottle)" />
      <rect
        x="162"
        y="64"
        width="66"
        height="32"
        rx="10"
        fill="url(#ph-cap)"
        stroke="#CBD5E1"
        strokeWidth="2"
      />
      <rect x="164" y="128" width="62" height="72" rx="12" fill="#FFFFFF" fillOpacity="0.95" />
      <rect x="176" y="146" width="38" height="8" rx="4" fill="#7C3AED" />
      <rect x="176" y="162" width="28" height="6" rx="3" fill="#A78BFA" />
      <rect x="176" y="176" width="34" height="6" rx="3" fill="#10B981" />
      {/* Floating capsule */}
      <g transform="rotate(-24 236 108)">
        <rect x="210" y="96" width="52" height="24" rx="12" fill="#34D399" />
        <path
          d="M236 96H250C256.627 96 262 101.373 262 108C262 114.627 256.627 120 250 120H236V96Z"
          fill="#FFFFFF"
        />
      </g>
      {/* Blister pack */}
      <rect
        x="62"
        y="88"
        width="64"
        height="44"
        rx="12"
        fill="#F8FAFC"
        stroke="#CBD5E1"
        strokeWidth="3"
      />
      <circle cx="80" cy="102" r="6" fill="#A78BFA" />
      <circle cx="106" cy="102" r="6" fill="#A78BFA" />
      <circle cx="80" cy="118" r="6" fill="#34D399" />
      <circle cx="106" cy="118" r="6" fill="#34D399" />
    </svg>
  );
}

function BakeryIllustration({ className = "h-full w-full" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Bakery basket with fresh croissants, sourdough loaf, and frosted pastry"
    >
      <defs>
        <linearGradient id="bk-bg" x1="40" y1="30" x2="280" y2="290" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FEF3C7" />
          <stop offset="1" stopColor="#EDE9FE" />
        </linearGradient>
        <linearGradient
          id="bk-bread"
          x1="90"
          y1="90"
          x2="220"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#F59E0B" />
          <stop offset="1" stopColor="#B45309" />
        </linearGradient>
        <linearGradient
          id="bk-tray"
          x1="60"
          y1="180"
          x2="260"
          y2="250"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="164" r="118" fill="url(#bk-bg)" />
      {/* Sourdough loaf */}
      <ellipse cx="145" cy="156" rx="76" ry="52" fill="url(#bk-bread)" />
      <path
        d="M105 138C118 126 135 124 148 134"
        stroke="#FDE68A"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M148 132C162 122 178 122 190 134"
        stroke="#FDE68A"
        strokeWidth="6"
        strokeLinecap="round"
      />
      {/* Croissant */}
      <ellipse
        cx="215"
        cy="168"
        rx="44"
        ry="26"
        transform="rotate(-12 215 168)"
        fill="#FBBF24"
        stroke="#D97706"
        strokeWidth="3"
      />
      <path
        d="M196 154L204 182M216 148L222 184M236 152L238 176"
        stroke="#B45309"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Cupcake */}
      <path d="M84 166H126L119 202H91L84 166Z" fill="#A78BFA" />
      <path
        d="M78 164C78 148 92 138 105 138C118 138 132 148 132 164C132 169 127 172 122 172H88C83 172 78 169 78 164Z"
        fill="#FFFBEB"
        stroke="#FCD34D"
        strokeWidth="3"
      />
      <circle cx="105" cy="134" r="7" fill="#F43F5E" />
      {/* Woven lavender bakery tray */}
      <path
        d="M58 184H262L244 242C241 251 232 258 222 258H98C88 258 79 251 76 242L58 184Z"
        fill="url(#bk-tray)"
      />
      <rect x="50" y="176" width="220" height="18" rx="9" fill="#A78BFA" />
      <path
        d="M90 212H230M96 234H224"
        stroke="#DDD6FE"
        strokeWidth="4"
        strokeLinecap="round"
        strokeOpacity="0.6"
      />
    </svg>
  );
}

function BoutiqueIllustration({ className = "h-full w-full" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 320"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Boutique shopping tote, curated garment, and price tag"
    >
      <defs>
        <linearGradient id="bt-bg" x1="40" y1="30" x2="280" y2="290" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FCE7F3" />
          <stop offset="1" stopColor="#EDE9FE" />
        </linearGradient>
        <linearGradient
          id="bt-bag"
          x1="80"
          y1="110"
          x2="230"
          y2="260"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <circle cx="160" cy="164" r="118" fill="url(#bt-bg)" />
      {/* Hanger + dress silhouette behind */}
      <path
        d="M160 66C160 60 165 56 170 56C175 56 179 60 179 65C179 70 172 73 170 76L216 104H124L170 76"
        stroke="#7C3AED"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M132 104H208L222 178H118L132 104Z" fill="#F9A8D4" stroke="#F472B6" strokeWidth="3" />
      {/* Boutique tote bag */}
      <path
        d="M126 130C126 106 141 92 160 92C179 92 194 106 194 130"
        stroke="#4C1D95"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <rect x="86" y="128" width="148" height="128" rx="22" fill="url(#bt-bag)" />
      <rect x="110" y="160" width="100" height="44" rx="12" fill="#FFFFFF" fillOpacity="0.92" />
      <text
        x="160"
        y="188"
        textAnchor="middle"
        fill="#6D28D9"
        fontSize="18"
        fontWeight="800"
        fontFamily="sans-serif"
      >
        BOUTIQUE
      </text>
      {/* Promo tag */}
      <g transform="rotate(14 238 148)">
        <rect x="212" y="126" width="54" height="32" rx="10" fill="#10B981" />
        <circle cx="224" cy="142" r="4" fill="#FFFFFF" />
        <text
          x="244"
          y="147"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="12"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          -20%
        </text>
      </g>
    </svg>
  );
}

function ThumbnailVisual({ id }: { id: StoreCategoryId }) {
  if (id === "grocery") {
    return (
      <img
        src={produceBasket}
        alt="Grocery"
        width={48}
        height={48}
        className="size-10 object-contain"
      />
    );
  }
  if (id === "pharmacy") return <PharmacyIllustration className="size-10" />;
  if (id === "bakery") return <BakeryIllustration className="size-10" />;
  return <BoutiqueIllustration className="size-10" />;
}

export function StoreShowcaseVisual() {
  const [activeId, setActiveId] = useState<StoreCategoryId>("grocery");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => {
      setActiveId((current) => {
        const idx = STORE_ITEMS.findIndex((item) => item.id === current);
        return STORE_ITEMS[(idx + 1) % STORE_ITEMS.length]!.id;
      });
    }, 4500);
    return () => window.clearInterval(timer);
  }, [paused]);

  const active = STORE_ITEMS.find((item) => item.id === activeId) ?? STORE_ITEMS[0]!;

  return (
    <div
      className="relative mx-auto flex w-full max-w-[560px] flex-col items-center"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative flex aspect-square w-full max-w-[520px] items-center justify-center overflow-hidden p-8 sm:p-10 lg:max-h-[min(60svh,520px)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[12%] rounded-full bg-brand-soft/80 blur-[1px]"
        />

        {/* Orbiting category emojis matching active store */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[6%] top-[6%] hidden size-12 place-items-center rounded-2xl surface-glass shadow-soft hero-orbit text-xl sm:grid"
        >
          {active.orbitEmojis[0]}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[4%] top-[16%] hidden size-11 place-items-center rounded-2xl surface-glass shadow-soft hero-orbit-delayed text-lg sm:grid"
        >
          {active.orbitEmojis[1]}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[6%] right-[6%] hidden size-11 place-items-center rounded-2xl surface-glass shadow-soft hero-orbit text-lg sm:grid"
        >
          {active.orbitEmojis[2]}
        </div>

        {/* Floating bottom-left health badge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[4%] left-[4%] z-[2] hidden rounded-2xl surface-glass p-2.5 shadow-soft hero-orbit-delayed sm:block"
        >
          <div className="flex items-center gap-2">
            <span className={`grid size-8 place-items-center rounded-xl ${active.accentBg}`}>
              <TrendingUp size={16} />
            </span>
            <span>
              <span className="block text-[11px] text-muted-foreground">{active.healthLabel}</span>
              <span className="text-xs font-bold text-brand-ink">{active.healthValue}</span>
            </span>
          </div>
        </div>

        {/* Main animated centerpiece */}
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: -12 }}
            transition={{ duration: 0.55, ease: "easeOut" }}
            className="relative z-[1] flex h-full w-full max-h-[360px] max-w-[74%] items-center justify-center"
          >
            {active.id === "grocery" ? (
              <img
                src={produceBasket}
                alt="A colorful grocery basket filled with fresh produce"
                width={1024}
                height={1024}
                loading="eager"
                className="h-full w-full object-contain drop-shadow-[0_28px_28px_oklch(0.47_0.12_294_/_18%)]"
              />
            ) : active.id === "pharmacy" ? (
              <PharmacyIllustration className="h-full w-full drop-shadow-[0_28px_28px_oklch(0.47_0.12_294_/_18%)]" />
            ) : active.id === "bakery" ? (
              <BakeryIllustration className="h-full w-full drop-shadow-[0_28px_28px_oklch(0.47_0.12_294_/_18%)]" />
            ) : (
              <BoutiqueIllustration className="h-full w-full drop-shadow-[0_28px_28px_oklch(0.47_0.12_294_/_18%)]" />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Top-right floating status pill */}
        <div className="pointer-events-none absolute right-[4%] top-[20%] z-[2] hidden items-center gap-2 rounded-full border border-border/70 bg-card/95 px-3 py-1.5 text-xs font-semibold text-brand-ink shadow-card sm:flex">
          <Check size={14} className="text-brand-green" /> {active.badgeText}
        </div>
      </div>

      {/* All 4 store visuals side-by-side (Grocery, Pharmacy, Bakery, Boutique) with shared animation */}
      <div
        role="tablist"
        aria-label="Supported local store types"
        className="relative z-10 -mt-2 grid w-full grid-cols-2 gap-2.5 sm:grid-cols-4"
      >
        {STORE_ITEMS.map((item, idx) => {
          const isSelected = item.id === activeId;
          return (
            <motion.button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setPaused(true);
                setActiveId(item.id);
              }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.12 + idx * 0.06, ease: "easeOut" }}
              whileHover={{ y: -3, scale: 1.02 }}
              className={`group flex items-center gap-2.5 rounded-2xl border p-2 text-left transition-all ${
                idx % 2 === 0 ? "hero-orbit" : "hero-orbit-delayed"
              } ${
                isSelected
                  ? "border-primary/45 bg-card shadow-soft ring-2 ring-primary/15"
                  : "border-border/75 bg-card/85 shadow-card hover:border-primary/30"
              }`}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft/65 p-1">
                <ThumbnailVisual id={item.id} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-brand-ink">
                  {item.label}
                </span>
                <span className="block truncate text-[10px] text-muted-foreground">
                  {isSelected ? "Viewing" : "Tap to view"}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
