import { Link, createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BellRing,
  BrainCircuit,
  Check,
  CircleDollarSign,
  Clock3,
  Leaf,
  PackageCheck,
  Sparkles,
  Store,
  TrendingUp,
  WandSparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/grozi/brand-logo";
import { LanguageSelector } from "@/components/grozi/language-selector";
import { useLanguage } from "@/lib/language";
import produceBasket from "@/assets/grozi-produce.webp";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/")({
  head: () =>
    pageMeta(
      "Smart Inventory. Smarter Commerce.",
      "Predict demand, prevent expiry losses, and turn surplus stock into neighborhood sales with GROZI.",
    ),
  component: LandingPage,
});

const features = [
  {
    icon: PackageCheck,
    title: "Stock, without the guesswork",
    text: "See what is moving, what is waiting, and what needs a little attention.",
  },
  {
    icon: BrainCircuit,
    title: "A clearer view of what's next",
    text: "Forecast demand from recent sales and prepare for the week ahead.",
  },
  {
    icon: Clock3,
    title: "Give good food more time",
    text: "Spot approaching dates early, then choose a safe rescue discount.",
  },
  {
    icon: WandSparkles,
    title: "Local offers, made simple",
    text: "Turn a few selected products into a polished neighborhood offer.",
  },
  {
    icon: BarChart3,
    title: "Your business at a glance",
    text: "Follow sales, margins and stock health from one calm workspace.",
  },
  {
    icon: TrendingUp,
    title: "Reorder with confidence",
    text: "Use stock levels and supplier lead times to plan a smarter top-up.",
  },
];

const steps = [
  {
    n: "01",
    title: "Bring your shelves together",
    text: "Add products in a few minutes or import your existing list.",
  },
  {
    n: "02",
    title: "See the full picture",
    text: "GROZI organizes stock, sales movement, expiry windows and supplier details.",
  },
  {
    n: "03",
    title: "Choose your next move",
    text: "Act on clear signals: replenish, rescue, or share a neighborhood offer.",
  },
];

function LandingPage() {
  const { t } = useLanguage();
  return (
    <main id="main-content" className="min-h-screen overflow-hidden bg-background text-foreground">
      <a
        href="#hero-section"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground focus:shadow-soft"
      >
        Skip to content
      </a>
      <header className="relative z-20 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1800px] items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="GROZI home">
            <BrandLogo />
          </Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-7 md:flex">
            <a
              href="#features"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("Features")}
            </a>
            <a
              href="#how-it-works"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("How it works")}
            </a>
            <a
              href="#intelligence"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("AI intelligence")}
            </a>
            <a
              href="#about"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {t("About")}
            </a>
          </nav>
          <LanguageSelector className="hidden lg:inline-flex" />
          <div className="flex items-center gap-2 sm:gap-3">
            <Button asChild variant="ghost" className="hidden sm:inline-flex">
              <Link to="/workspace/overview">{t("Open workspace")}</Link>
            </Button>
            <Button asChild size="sm" className="rounded-full px-5">
              <Link to="/workspace/overview">
                {t("Explore workspace")} <ArrowRight size={16} />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <section
        id="hero-section"
        className="relative isolate mx-auto grid min-h-[min(680px,100svh)] max-w-[1800px] items-center gap-8 overflow-clip px-4 py-10 sm:px-6 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-6 xl:grid-cols-[minmax(0,1.06fr)_minmax(190px,.38fr)_minmax(0,.86fr)] xl:gap-6"
      >
        <div className="relative z-10 max-w-2xl py-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/15 bg-brand-soft px-3.5 py-2 text-xs font-semibold text-brand-deep"
          >
            <Sparkles size={14} /> Built for ShopSense · Neighborhood Inventory &amp; Promo AI
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08 }}
            className="display-font max-w-[780px] text-[clamp(2.5rem,8vw,4.5rem)] font-extrabold leading-[1.05] tracking-normal text-brand-ink sm:text-[clamp(3.6rem,6vw,5.1rem)] lg:text-[clamp(4.1rem,4.2vw,5.6rem)]"
          >
            Your store. Your stock. <span className="text-primary">Your intelligence.</span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.16 }}
            className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8"
          >
            GROZI helps independent neighbourhood businesses prevent stock losses, predict demand
            and turn excess inventory into timely local promotions using AI.
          </motion.p>
          <ul
            aria-label="Core workflows"
            className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-brand-ink"
          >
            {[
              "Inventory & batch tracking",
              "Demand & reorder forecast",
              "Expiry discount rescue",
              "WhatsApp & QR promos",
              "Margin analytics",
            ].map((item) => (
              <li
                key={item}
                className="rounded-full border border-border/80 bg-card/85 px-3 py-1 shadow-card"
              >
                {item}
              </li>
            ))}
          </ul>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.23 }}
            className="mt-8 flex flex-wrap items-center gap-3"
          >
            <Button asChild size="lg" className="rounded-full px-7 shadow-soft">
              <Link to="/workspace/overview">
                {t("Explore GROZI")} <ArrowRight size={17} />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="rounded-full border-primary/20 bg-card px-7"
            >
              <Link to="/workspace/overview">
                {t("Get started")} <ArrowUpRight size={16} />
              </Link>
            </Button>
          </motion.div>
          <div className="mt-8 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex -space-x-2" aria-hidden="true">
              <span className="grid size-8 place-items-center rounded-full border-2 border-background bg-brand-mint">
                🥬
              </span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-background bg-brand-soft">
                🍋
              </span>
              <span className="grid size-8 place-items-center rounded-full border-2 border-background bg-orange-100">
                🍊
              </span>
            </span>
            <span>Made for the people behind your neighborhood shops</span>
          </div>
        </div>

        <motion.aside
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="relative z-10 hidden h-fit rounded-3xl border border-primary/15 bg-card/80 p-4 shadow-soft backdrop-blur-sm xl:block"
          aria-label="GROZI inventory intelligence overview"
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-primary">
            <span className="grid size-7 place-items-center rounded-lg bg-brand-soft">
              <BrainCircuit size={15} />
            </span>
            Shelf pulse
          </div>
          <p className="display-font mt-4 text-lg font-bold leading-snug text-brand-ink">
            See the next move before it becomes urgent.
          </p>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            GROZI brings demand, freshness and replenishment signals into one calm view.
          </p>
          <ul className="mt-4 space-y-2.5 text-xs font-semibold text-brand-ink">
            <li className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-brand-mint text-brand-green">
                <TrendingUp size={14} />
              </span>
              Demand forecast
            </li>
            <li className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-brand-soft text-primary">
                <Clock3 size={14} />
              </span>
              Freshness watch
            </li>
            <li className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-orange-100 text-orange-600">
                <PackageCheck size={14} />
              </span>
              Smarter restocks
            </li>
          </ul>
          <Link
            to="/workspace/action-centre"
            className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-primary transition-colors hover:text-brand-deep"
          >
            Explore the Action Centre <ArrowRight size={14} />
          </Link>
        </motion.aside>

        <div className="relative mx-auto flex aspect-square w-full max-w-[540px] items-center justify-center overflow-hidden p-8 sm:p-10 lg:max-h-[min(62svh,570px)]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[12%] rounded-full bg-brand-soft/80 blur-[1px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[6%] top-[6%] hidden size-12 place-items-center rounded-2xl surface-glass shadow-soft hero-orbit text-xl sm:grid"
          >
            🍋
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-[4%] top-[16%] hidden size-11 place-items-center rounded-2xl surface-glass shadow-soft hero-orbit-delayed text-lg sm:grid"
          >
            🍓
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[6%] right-[6%] hidden size-11 place-items-center rounded-2xl surface-glass shadow-soft hero-orbit text-lg sm:grid"
          >
            🥑
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-[4%] left-[4%] z-[2] hidden rounded-2xl surface-glass p-2.5 shadow-soft hero-orbit-delayed sm:block"
          >
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-brand-mint text-brand-green">
                <TrendingUp size={16} />
              </span>
              <span>
                <span className="block text-[11px] text-muted-foreground">Stock health</span>
                <span className="text-xs font-bold text-brand-ink">Looking fresh</span>
              </span>
            </div>
          </div>
          <motion.img
            src={produceBasket}
            alt="A colorful grocery basket filled with fresh produce"
            width={1024}
            height={1024}
            loading="eager"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="relative z-[1] h-full w-full max-h-[380px] max-w-[74%] object-contain drop-shadow-[0_28px_28px_oklch(0.47_0.12_294_/_18%)]"
          />
          <div className="pointer-events-none absolute right-[4%] top-[20%] z-[2] hidden items-center gap-2 rounded-full border border-border/70 bg-card/95 px-3 py-1.5 text-xs font-semibold text-brand-ink shadow-card sm:flex">
            <Check size={14} className="text-brand-green" /> Ready for the week
          </div>
        </div>
        <a
          href="#features"
          aria-label="Scroll to GROZI features"
          className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-2 text-xs font-semibold text-muted-foreground md:flex"
        >
          Scroll to explore <ArrowDown size={14} />
        </a>
      </section>

      <section id="features" className="border-y border-border/70 bg-card/65 py-20 scroll-mt-20">
        <div className="mx-auto max-w-[1800px] px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-11 max-w-2xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-primary">
              A better day, shelf by shelf
            </p>
            <h2 className="display-font mt-3 text-3xl font-bold leading-tight text-brand-ink sm:text-4xl">
              One thoughtful place to run your shop.
            </h2>
            <p className="mt-4 text-muted-foreground">
              Less time chasing numbers. More confidence in what to order, what to save, and what to
              share.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(({ icon: Icon, title, text }, index) => (
              <motion.article
                key={title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: index * 0.045 }}
                className="lift-on-hover rounded-xl border border-border/70 bg-card p-6 shadow-card"
              >
                <span
                  className={`mb-5 grid size-11 place-items-center rounded-xl ${index % 2 === 0 ? "bg-brand-soft text-primary" : "bg-brand-mint text-brand-green"}`}
                >
                  <Icon size={20} />
                </span>
                <h3 className="display-font text-lg font-bold text-brand-ink">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
              </motion.article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20 scroll-mt-20">
        <div className="mx-auto grid max-w-[1800px] gap-12 px-4 sm:px-6 lg:grid-cols-[.8fr_1.2fr] lg:px-8">
          <div className="max-w-lg">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-primary">
              The GROZI rhythm
            </p>
            <h2 className="display-font mt-3 text-3xl font-bold leading-tight text-brand-ink sm:text-4xl">
              From shelf to smarter move.
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              A simple flow that gives independent retailers a little more room to think ahead.
            </p>
            <Button asChild variant="link" className="mt-5 h-auto px-0 text-primary">
              <Link to="/workspace/overview">
                Take a look inside <ArrowRight size={16} />
              </Link>
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {steps.map((step) => (
              <article
                key={step.n}
                className="relative rounded-xl border border-border/70 bg-card p-5 shadow-card"
              >
                <span className="display-font text-sm font-bold text-primary">{step.n}</span>
                <h3 className="display-font mt-8 text-lg font-bold text-brand-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="intelligence" className="py-8 scroll-mt-20">
        <div className="mx-auto max-w-[1800px] px-4 sm:px-6 lg:px-8">
          <div className="grid overflow-hidden rounded-2xl brand-gradient text-primary-foreground shadow-soft md:grid-cols-[1fr_.7fr]">
            <div className="p-8 sm:p-12">
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-xs font-semibold">
                <Sparkles size={14} /> Grozi AI · sample experience
              </span>
              <h2 className="display-font mt-5 max-w-lg text-3xl font-bold leading-tight sm:text-4xl">
                A second set of eyes for your shelves.
              </h2>
              <p className="mt-4 max-w-xl leading-7 text-primary-foreground/80">
                Spot likely stockouts, notice slower movers, and find a good next step—with your
                store's day-to-day context in view.
              </p>
              <Button asChild variant="secondary" className="mt-7 rounded-full">
                <Link to="/workspace/assistant">
                  Meet your AI copilot <ArrowRight size={16} />
                </Link>
              </Button>
            </div>
            <div className="relative hidden min-h-64 items-center justify-center p-8 md:flex">
              <div className="absolute inset-8 rounded-full bg-primary-foreground/10 blur-2xl" />
              <div className="relative w-full max-w-sm rounded-2xl bg-primary-foreground/12 p-5 backdrop-blur-xl">
                <div className="flex items-center gap-2">
                  <span className="grid size-9 place-items-center rounded-xl bg-primary-foreground/15">
                    <BrainCircuit size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Today's store pulse</p>
                    <p className="text-xs text-primary-foreground/70">A current insight</p>
                  </div>
                </div>
                <p className="mt-5 text-sm leading-6 text-primary-foreground/90">
                  “Spinach is moving quickly. A small restock today could cover the weekend rush.”
                </p>
                <div className="mt-5 flex items-center gap-2 text-xs text-primary-foreground/75">
                  <CircleDollarSign size={15} /> 2 items may need a top-up
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="about" className="mx-auto max-w-[1800px] px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 md:grid-cols-[.8fr_1.2fr]">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-2xl bg-brand-mint text-brand-green">
              <Store size={24} />
            </span>
            <div>
              <p className="display-font text-xl font-bold text-brand-ink">
                Built for neighborhood business
              </p>
              <p className="text-sm text-muted-foreground">
                Grocery · bakery · pharmacy · boutique
              </p>
            </div>
          </div>
          <div className="max-w-2xl">
            <p className="text-sm font-bold uppercase tracking-[0.12em] text-primary">
              A little more GROZI in your day
            </p>
            <h2 className="display-font mt-3 text-3xl font-bold text-brand-ink">
              Make every product count.
            </h2>
            <p className="mt-4 leading-7 text-muted-foreground">
              GROZI brings practical inventory routines and useful business signals to the
              independent shops that make a neighborhood feel like home.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/70 bg-card/70">
        <div className="mx-auto flex max-w-[1800px] flex-col gap-5 px-4 py-7 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <Link to="/" aria-label="GROZI home">
            <BrandLogo compact />
          </Link>
          <p>Smart Inventory. Smarter Commerce.</p>
          <Button asChild variant="ghost" size="sm">
            <Link to="/workspace/overview">
              {t("Get started")} <ArrowRight size={15} />
            </Link>
          </Button>
        </div>
      </footer>
    </main>
  );
}
