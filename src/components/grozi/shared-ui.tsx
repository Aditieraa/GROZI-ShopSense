import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock3, PackagePlus, XCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getStockStatus, type Product } from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";
import { useLanguage } from "@/lib/language";

export const chartTooltip = {
  contentStyle: {
    borderRadius: 14,
    border: "1px solid #ebe8f3",
    boxShadow: "0 8px 24px rgba(65,50,100,.12)",
  },
};

export function PageHead({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  const { activeBusiness, isDemoMode } = useWorkspace();
  const { t } = useLanguage();
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">
          {eyebrow ? t(eyebrow) : activeBusiness.name}
          {isDemoMode && !eyebrow ? " · Demo" : ""}
        </p>
        <h1 className="display-font mt-1.5 text-2xl font-extrabold tracking-tight text-brand-ink sm:text-3xl">
          {t(title)}
        </h1>
      </div>
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-border/70 bg-card p-5 shadow-card ${className}`}>
      {children}
    </section>
  );
}

export function Status({ product }: { product: Product }) {
  const { t } = useLanguage();
  const status = getStockStatus(product);
  const color =
    status === "Healthy"
      ? "bg-brand-mint text-brand-green"
      : status === "Dead stock" || status === "Out of stock"
        ? "bg-red-50 text-red-700"
        : "bg-brand-soft text-brand-deep";
  const Icon =
    status === "Healthy"
      ? CheckCircle2
      : status === "Out of stock" || status === "Dead stock"
        ? XCircle
        : status === "Near expiry"
          ? Clock3
          : status === "Overstocked"
            ? PackagePlus
            : AlertTriangle;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${color}`}
    >
      <Icon size={12} aria-hidden="true" />
      <span>{t(status)}</span>
    </span>
  );
}

export function Empty({ text }: { text: string }) {
  const { t } = useLanguage();
  return (
    <div className="grid min-h-40 place-items-center rounded-xl border border-dashed border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
      {t(text)}
    </div>
  );
}

export function Field({
  name,
  label,
  value,
  type = "text",
  required = true,
  step,
}: {
  name: string;
  label: string;
  value: string | number;
  type?: string;
  required?: boolean;
  step?: string;
}) {
  const { t } = useLanguage();
  return (
    <div>
      <Label htmlFor={name}>{t(label)}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        step={step ?? (type === "number" ? "any" : undefined)}
        defaultValue={value}
        className="mt-1"
        required={required}
        min={type === "number" ? 0 : undefined}
      />
    </div>
  );
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = "text/csv;charset=utf-8",
) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
