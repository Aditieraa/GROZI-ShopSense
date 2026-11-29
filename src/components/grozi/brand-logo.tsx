type BrandLogoProps = {
  compact?: boolean;
  className?: string;
  inverted?: boolean;
};

/** Uses the supplied GROZI icon alongside a crisp accessible wordmark. */
export function BrandLogo({ compact = false, className = "", inverted = false }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <img
        src="/grozi-icon.png"
        width={40}
        height={40}
        alt="GROZI grocery basket"
        className="size-9 rounded-xl object-cover shadow-card"
      />
      {!compact && (
        <span
          className={`display-font text-xl font-extrabold tracking-normal ${inverted ? "text-white" : "text-brand-ink"}`}
        >
          grozi<span className={inverted ? "text-white/90" : "text-primary"}>.</span>
        </span>
      )}
    </span>
  );
}
