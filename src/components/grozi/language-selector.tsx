import { Languages } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supportedLanguages, useLanguage, type LanguageCode } from "@/lib/language";

type LanguageSelectorProps = {
  className?: string;
  compact?: boolean;
};

/** Persists the merchant's preferred UI, speech and AI language locally per browser. */
export function LanguageSelector({ className = "", compact = false }: LanguageSelectorProps) {
  const { language, setLanguageCode } = useLanguage();

  return (
    <div className={`inline-flex items-center ${className}`}>
      <Select
        value={language.code}
        onValueChange={(value) => setLanguageCode(value as LanguageCode)}
      >
        <SelectTrigger
          aria-label="Preferred language"
          className={`gap-2 rounded-full border border-primary/20 bg-card/95 font-semibold text-brand-ink shadow-card transition-all hover:border-primary/40 hover:bg-brand-soft/45 focus:ring-2 focus:ring-primary/25 ${
            compact
              ? "h-8 w-auto min-w-[76px] px-2.5 text-xs"
              : "h-9 w-auto min-w-[148px] px-3 text-xs"
          }`}
        >
          <Languages
            size={compact ? 14 : 15}
            className="shrink-0 text-primary"
            aria-hidden="true"
          />
          <SelectValue>
            <span className="truncate">
              {compact ? language.code.toUpperCase() : language.nativeLabel}
            </span>
          </SelectValue>
        </SelectTrigger>
        <SelectContent
          align="end"
          className="min-w-[215px] rounded-2xl border border-primary/15 bg-card/98 p-1.5 shadow-soft backdrop-blur-xl"
        >
          {supportedLanguages.map((option) => {
            const isSelected = option.code === language.code;
            return (
              <SelectItem
                key={option.code}
                value={option.code}
                className={`cursor-pointer rounded-xl py-2 pl-8 pr-2.5 text-xs transition-colors focus:bg-brand-soft/75 focus:text-brand-ink ${
                  isSelected ? "bg-brand-soft/60 font-semibold text-brand-deep" : "text-foreground"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-3">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-brand-ink">{option.nativeLabel}</span>
                    {option.nativeLabel !== option.label && (
                      <span className="text-[11px] text-muted-foreground">{option.label}</span>
                    )}
                  </span>
                  <span className="rounded-md bg-muted/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    {option.code}
                  </span>
                </div>
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
