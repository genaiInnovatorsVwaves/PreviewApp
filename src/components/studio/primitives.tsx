import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Search, FolderOpen, Braces, ChevronDown, type LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

/**
 * Shared chrome for the Code Singularity studio (project builder) — mirrors the live app:
 * black pill tab bar, white segmented toggles, "Showing X of Y" list toolbar, grid empty state.
 * Assumes an ancestor with data-theme="black".
 */

export interface TabDef<K extends string = string> {
  key: K;
  label: string;
}

/** Horizontal tab bar: active tab is a black pill, others plain grey text (live Create/Operate/Deploy tabs). */
export function PillTabs<K extends string>({ tabs, active, onChange }: { tabs: TabDef<K>[]; active: K; onChange: (k: K) => void }) {
  return (
    <div
      className="no-scrollbar vw-flex vw-items-center shrink-0 overflow-x-auto"
      style={{ gap: "0.25rem", padding: "0.375rem 1rem", borderBottom: "1px solid var(--grayColor100)" }}
    >
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            className="shrink-0 whitespace-nowrap transition-colors"
            style={{
              padding: "0.4375rem 0.75rem",
              borderRadius: "0.5rem",
              fontSize: "0.875rem",
              fontWeight: on ? 600 : 500,
              background: on ? "var(--cx-brand-soft)" : "transparent",
              color: on ? "var(--cx-brand-text)" : "var(--grayColor600)",
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

export interface SegmentDef<K extends string = string> {
  key: K;
  label: string;
  Icon?: LucideIcon;
}

/** Bordered segmented toggle (Preview | Code | Security reports, ER Diagram | Data Dictionary …). */
export function Segmented<K extends string>({
  items,
  active,
  onChange,
  variant = "light",
}: {
  items: SegmentDef<K>[];
  active: K;
  onChange: (k: K) => void;
  /** "dark" = active item is a black pill (Think document tabs). */
  variant?: "light" | "dark";
}) {
  return (
    <div
      className="vw-inline-flex vw-items-center"
      style={{ gap: "0.125rem", padding: "0.1875rem", border: "1px solid var(--grayColor200)", borderRadius: "0.5rem", background: "var(--bgColor10)" }}
    >
      {items.map(({ key, label, Icon }) => {
        const on = key === active;
        const dark = on && variant === "dark";
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            className="vw-flex vw-items-center whitespace-nowrap transition-colors"
            style={{
              gap: "0.375rem",
              padding: variant === "dark" ? "0.3rem 0.75rem" : "0.3125rem 0.625rem",
              borderRadius: variant === "dark" ? "1.25rem" : "0.375rem",
              fontSize: "0.875rem",
              fontWeight: on ? 500 : 400,
              color: dark ? "var(--bgColor10)" : on ? "var(--grayColor900)" : "var(--grayColor700)",
              background: dark ? "var(--accentColor500)" : on ? "var(--bgColor10)" : "transparent",
              boxShadow: on && !dark ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
              border: on && !dark ? "1px solid var(--grayColor200)" : "1px solid transparent",
            }}
          >
            {Icon && <Icon className="size-4" />}
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Square outlined icon button used across the studio toolbars. */
export function ToolIcon({ Icon, title, onClick, active, filled }: { Icon: LucideIcon; title: string; onClick?: () => void; active?: boolean; filled?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={cn("nst-icon-btn shrink-0", active && "is-active")}
      style={filled ? { background: "var(--accentColor500)", color: "var(--bgColor10)", borderColor: "var(--accentColor500)" } : undefined}
    >
      <Icon className="size-4" />
    </button>
  );
}

/** "Showing X of Y" + search + right-hand icon actions — the live list toolbar. */
export function ListToolbar({
  shown,
  total,
  query,
  onQuery,
  placeholder = "Search",
  actions,
}: {
  shown: number;
  total: number;
  query: string;
  onQuery: (q: string) => void;
  placeholder?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="vw-flex vw-items-center vw-justify-between vw-gap-md shrink-0" style={{ padding: "0.625rem 1.25rem" }}>
      <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", minWidth: 0 }}>
        <div className="nst-input-shell" style={{ width: "16rem" }}>
          <i className="nst-input-icon" style={{ order: -1 }}>
            <Search className="size-4" />
          </i>
          <input type="text" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder} />
        </div>
        <span className="cx-num" style={{ fontSize: "0.8125rem", color: "var(--grayColor600)", whiteSpace: "nowrap" }}>
          {shown === total ? `${total.toLocaleString()} in total` : `${shown} of ${total.toLocaleString()}`}
        </span>
      </div>
      {actions && <div className="vw-flex vw-items-center vw-gap-sm">{actions}</div>}
    </div>
  );
}

/** Scrollable bordered list well that holds rows (CTAs, workflows, rules …). */
export function ListWell({ children }: { children: ReactNode }) {
  return (
    <div className="flex-1 overflow-y-auto" style={{ margin: "0 1.25rem 1rem", borderTop: "1px solid var(--grayColor200)" }}>
      {children}
    </div>
  );
}

/** Grid-paper empty state ("No workflows found"). */
export function EmptyState({ title, hint = "Clear the search to see everything." }: { title: string; hint?: string }) {
  return (
    <div className="flex-1" style={{ margin: "0 1.25rem", padding: "2rem 0", borderTop: "1px solid var(--grayColor200)", fontSize: "0.875rem", color: "var(--grayColor600)" }}>
      {title}. {hint}
    </div>
  );
}

/** Small status chip in the live style (Approved / Draft / Active …). */
export function StatusChip({ tone, children }: { tone: "success" | "warning" | "info" | "neutral" | "error" | "purple"; children: ReactNode }) {
  return (
    <span className={`vw-chip vw-chip--${tone}`} style={{ padding: "0.125rem 0.5rem", fontSize: "0.75rem", fontWeight: 500, gap: "0.25rem" }}>
      {children}
    </span>
  );
}

/**
 * Live list-tab card (CTAs, workflows, Code Singularity agents, rules, schedulers …): accent icon tile, title,
 * two-line description, right-hand chips and a chevron; expands to child panels.
 */
const SlotCtx = createContext<{ open: boolean; toggle: () => void; pane: HTMLElement | null } | null>(null);

/**
 * A list on the left and the chosen item's details on the right. Each row is an
 * AccordionCard: inside this layout it draws itself as a short row, and the selected
 * one places its details in the right-hand pane.
 */
export function SplitList({ rows, selected, onSelect }: { rows: { id: number; node: ReactNode }[]; selected: number | null; onSelect: (id: number) => void }) {
  const [pane, setPane] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (pane) pane.scrollTop = 0;
  }, [pane, selected]);
  return (
    <div className="vw-flex flex-1" style={{ minHeight: 0, margin: "0 1.25rem 1rem", border: "1px solid var(--cx-line)", borderRadius: "0.5rem", overflow: "hidden" }}>
      <div className="overflow-y-auto shrink-0" style={{ width: "clamp(14rem, 32%, 21rem)", borderRight: "1px solid var(--cx-line)", background: "var(--cx-sunken)" }}>
        {rows.map((r) => (
          <SlotCtx.Provider key={r.id} value={{ open: selected === r.id, toggle: () => onSelect(r.id), pane }}>
            {r.node}
          </SlotCtx.Provider>
        ))}
      </div>
      <div ref={setPane} className="flex-1 overflow-y-auto" style={{ minWidth: 0, background: "var(--cx-surface)" }} />
    </div>
  );
}

export function AccordionCard({
  Icon,
  title,
  description,
  right,
  children,
  defaultOpen = false,
  mark,
}: {
  Icon: LucideIcon;
  /** A small product mark shown before the title. */
  mark?: ReactNode;
  title: string;
  description?: string;
  right?: ReactNode;
  children?: ReactNode;
  defaultOpen?: boolean;
}) {
  const slot = useContext(SlotCtx);
  const [own, setOwn] = useState(defaultOpen);
  const open = slot ? slot.open : own;
  const toggle = slot ? slot.toggle : () => setOwn((o) => !o);
  void Icon;
  if (slot) {
    return (
      <>
        <button type="button" className="cx-pick" data-picked={open} aria-current={open || undefined} onClick={toggle}>
          <span className="cx-pick-title" style={mark ? { display: "flex", alignItems: "center", gap: "0.5rem" } : undefined}>
            {mark}
            {title}
          </span>
          {description && <span className="cx-pick-text">{description}</span>}
        </button>
        {open &&
          slot.pane &&
          createPortal(
            <div className="vw-flex vw-flex-col" style={{ gap: "0.875rem", padding: "1rem 1.25rem 1.25rem" }}>
              <div className="vw-flex vw-items-start" style={{ gap: "1rem" }}>
                {mark}
                <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                  <div style={{ fontSize: "1rem", fontWeight: 500, color: "var(--grayColor900)", lineHeight: 1.4 }}>{title}</div>
                  {description && <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", lineHeight: 1.5, color: "var(--grayColor600)" }}>{description}</div>}
                </div>
                {right && (
                  <div className="vw-flex vw-items-center flex-wrap shrink-0" style={{ gap: "0.5rem", justifyContent: "flex-end", maxWidth: "50%" }}>
                    {right}
                  </div>
                )}
              </div>
              {children}
            </div>,
            slot.pane,
          )}
      </>
    );
  }
  return (
    <div style={{ borderBottom: "1px solid var(--grayColor200)", background: open ? "var(--grayColor50)" : undefined }}>
      <div onClick={() => children && toggle()} className={cn("vw-flex vw-items-start", !!children && "cursor-pointer")} style={{ gap: "1rem", padding: "0.625rem 0.5rem" }}>
        <div style={{ flex: "1 1 auto", minWidth: 0 }}>
          <div style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--grayColor900)", lineHeight: 1.4 }}>{title}</div>
          {description && <div style={{ marginTop: "0.0625rem", fontSize: "0.8125rem", lineHeight: 1.5, color: "var(--grayColor600)", maxWidth: "56rem" }}>{description}</div>}
        </div>
        <div className="vw-flex vw-items-center shrink-0" style={{ gap: "0.5rem" }} onClick={(e) => e.stopPropagation()}>
          {right}
          {children && (
            <button type="button" title={open ? "Hide details" : "Show details"} onClick={toggle} className="vw-flex vw-items-center vw-justify-center" style={{ width: "1.5rem", height: "1.5rem", color: "var(--grayColor500)" }}>
              <ChevronDown className="size-4 transition-transform" style={{ transform: open ? "rotate(180deg)" : undefined }} />
            </button>
          )}
        </div>
      </div>
      {open && children && (
        <div className="vw-flex vw-flex-col" style={{ gap: "0.75rem", padding: "0.25rem 0.5rem 1rem" }}>
          {children}
        </div>
      )}
    </div>
  );
}

/** Tinted child panel inside an expanded AccordionCard. */
export function ChildPanel({ title, Icon, tone, children }: { title: string; Icon?: LucideIcon; tone?: "warning" | "info" | "purple"; children: ReactNode }) {
  void Icon;
  void tone;
  return (
    <div style={{ padding: "0.625rem 0.875rem", borderRadius: "0.5rem", border: "1px solid var(--grayColor200)", background: "var(--bgColor10)" }}>
      <div style={{ marginBottom: "0.25rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--grayColor600)" }}>{title}</div>
      <div style={{ fontSize: "0.8125rem", lineHeight: 1.6, color: "var(--grayColor900)" }}>{children}</div>
    </div>
  );
}

/** Label/value pair grid used inside child panels. */
export function MetaGrid({ items }: { items: [string, ReactNode][] }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(11rem, 1fr))", gap: "0.625rem 1.25rem" }}>
      {items.map(([k, v], i) => (
        <div key={i} style={{ minWidth: 0 }}>
          <div style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>{k}</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--grayColor900)", marginTop: "0.125rem" }}>{v}</div>
        </div>
      ))}
    </div>
  );
}

/** White row card used inside ListWell. */
export function RowCard({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={cn("transition-colors", onClick && "cursor-pointer hover:[background:var(--grayColor50)]")} style={{ padding: "0.625rem 0.5rem", borderBottom: "1px solid var(--grayColor200)" }}>
      {children}
    </div>
  );
}

/** Style for a panel that can be expanded to fill the window. */
export function fullscreenStyle(full: boolean): React.CSSProperties | undefined {
  return full ? { position: "fixed", inset: 0, zIndex: 60, background: "var(--bgColor10)" } : undefined;
}
