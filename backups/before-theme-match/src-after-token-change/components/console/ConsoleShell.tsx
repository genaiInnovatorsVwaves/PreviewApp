import type { ReactNode } from "react";

/**
 * Console frame. The product is embedded inside a host application that supplies its own
 * navigation, so this adds no menu of its own: it only applies the console theme and gives the
 * page a full-height column to lay out in.
 */
export function ConsoleShell({ children }: { children: ReactNode }) {
  return (
    <div className="cx cx-shell">
      <div className="cx-main">{children}</div>
    </div>
  );
}

/** Product label for breadcrumbs: "Innovate (Code Singularity)" or "Modernize (Code Singularity)". */
export function ProductLabel({ modernize, strong = true }: { modernize: boolean; strong?: boolean }) {
  const name = modernize ? "Modernize" : "Innovate";
  return (
    <span style={{ whiteSpace: "nowrap" }}>
      {strong ? <b>{name}</b> : name} <span className="cx-product-suffix" style={{ fontWeight: 400 }}>(Code Singularity)</span>
    </span>
  );
}
