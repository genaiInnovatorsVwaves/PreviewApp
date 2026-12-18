import type { Brand } from "../../lib/brands";

/** A small square mark for a well-known product: its initials on its brand colour. */
export function BrandMark({ brand, size = 24 }: { brand: Brand; size?: number }) {
  const len = brand.mark.length;
  return (
    <span
      aria-hidden
      title={brand.name}
      style={{
        display: "inline-grid",
        placeItems: "center",
        flex: "none",
        width: size,
        height: size,
        borderRadius: Math.round(size / 4),
        background: brand.bg,
        color: brand.fg,
        fontSize: Math.round(size * (len >= 3 ? 0.34 : len === 2 ? 0.42 : 0.5)),
        fontWeight: 700,
        letterSpacing: len >= 3 ? "-0.02em" : 0,
        lineHeight: 1,
      }}
    >
      {brand.mark}
    </span>
  );
}
