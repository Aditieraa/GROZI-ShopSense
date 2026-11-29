import { Languages } from "lucide-react";
import { supportedLanguages, useLanguage, type LanguageCode } from "@/lib/language";

type LanguageSelectorProps = {
  className?: string;
  compact?: boolean;
};

/** Persists the merchant's preferred UI, speech and AI language locally per browser. */
export function LanguageSelector({ className = "", compact = false }: LanguageSelectorProps) {
  const { language, setLanguageCode } = useLanguage();

  return (
    <label
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground ${className}`}
    >
      <Languages size={compact ? 15 : 16} aria-hidden="true" />
      {!compact && <span className="sr-only">Language</span>}
      <select
        value={language.code}
        onChange={(event) => setLanguageCode(event.target.value as LanguageCode)}
        aria-label="Preferred language"
        className="h-8 max-w-28 rounded-lg border border-border/70 bg-card px-2 text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/40"
      >
        {supportedLanguages.map((option) => (
          <option key={option.code} value={option.code}>
            {compact ? option.code.toUpperCase() : option.nativeLabel}
          </option>
        ))}
      </select>
    </label>
  );
}
