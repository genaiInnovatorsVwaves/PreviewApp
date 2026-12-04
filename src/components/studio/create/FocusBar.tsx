import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Crosshair, FileText, Network, Search, User, X, type LucideIcon } from "lucide-react";
import type { AppData } from "../../../data/types";
import { choicesFor, trailFor, type Focus, type FocusChoice, type Scope } from "../../../lib/focus";

const KIND_ICON: Record<Focus["kind"], LucideIcon> = { process: Network, role: User, record: FileText };

const same = (a: Focus | null, b: Focus) => !!a && a.kind === b.kind && (a.kind === "process" ? a.index === (b as typeof a).index : a.name === (b as typeof a).name);

/**
 * The line above the Create tabs. It says what the stage is narrowed to (one process, role or
 * record type), lets that be changed, and draws the trail for a role (its processes) or a record (its states).
 */
export function FocusBar({ data, scope, onFocus }: { data: AppData; scope: Scope | null; onFocus: (f: Focus | null) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const choices = useMemo(() => choicesFor(data), [data]);
  const trail = useMemo(() => (scope ? trailFor(data, scope) : null), [data, scope]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  const pick = (f: Focus | null) => {
    onFocus(f);
    setOpen(false);
    setQ("");
  };
  const Icon = scope ? KIND_ICON[scope.focus.kind] : Crosshair;
  const s = q.trim().toLowerCase();
  const column = (title: string, kind: Focus["kind"], items: FocusChoice[]) => {
    const shown = s ? items.filter((c) => c.label.toLowerCase().includes(s)) : items;
    const KIcon = KIND_ICON[kind];
    return (
      <div className="vw-flex vw-flex-col" style={{ flex: "1 1 0", minWidth: 0, minHeight: 0 }}>
        <div className="vw-flex vw-items-center" style={{ gap: "0.375rem", padding: "0.5rem 0.75rem 0.375rem", fontSize: "0.6875rem", fontWeight: 500, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--cx-text-3)" }}>
          <KIcon className="size-3.5" />
          {title}
          <span className="cx-num" style={{ fontWeight: 500 }}>{shown.length}</span>
        </div>
        <div className="overflow-y-auto" style={{ padding: "0 0.375rem 0.5rem" }}>
          {shown.map((c) => (
            <button key={c.label} type="button" className="cx-focus-opt" data-picked={same(scope?.focus ?? null, c.focus)} onClick={() => pick(c.focus)}>
              <span className="cx-focus-opt-name">{c.label}</span>
              <span className="cx-focus-opt-note">{c.note}</span>
            </button>
          ))}
          {!shown.length && <div style={{ padding: "0.375rem 0.5rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>No match</div>}
        </div>
      </div>
    );
  };

  return (
    <div ref={box} className="cx-focus vw-flex vw-items-center shrink-0">
      <button type="button" className="cx-focus-btn" data-focused={!!scope} aria-expanded={open} onClick={() => setOpen((o) => !o)} title="Narrow every section to one process, role or record">
        <Icon className="size-4 shrink-0" />
        <span className="cx-focus-kind">{scope ? scope.kind : "Focus"}</span>
        <span className="cx-focus-name">{scope ? scope.label : "Whole application"}</span>
        <ChevronDown className="size-4 shrink-0" style={{ color: "var(--cx-text-3)" }} />
      </button>
      {scope && (
        <button type="button" className="cx-focus-clear" onClick={() => pick(null)} title="Show the whole application">
          <X className="size-3.5" />
        </button>
      )}

      {trail && trail.stops.length > 0 ? (
        <div className="cx-trail no-scrollbar">
          <span className="cx-trail-title">{trail.title}</span>
          {trail.stops.map((st, i) => (
            <Fragment key={i}>
              {i > 0 && trail.linked && <ChevronRight className="size-3.5 shrink-0" style={{ color: "var(--cx-text-3)" }} />}
              {st.focus ? (
                <button type="button" className="cx-stop is-link" onClick={() => pick(st.focus!)} title={`Focus on ${st.label}`}>
                  {st.label}
                  {st.note && <span className="cx-stop-note">{st.note}</span>}
                </button>
              ) : (
                <span className="cx-stop">
                  {st.label}
                  {st.note && <span className="cx-stop-note">{st.note}</span>}
                </span>
              )}
            </Fragment>
          ))}
        </div>
      ) : (
        <span className="cx-focus-hint">{scope ? "Every section now shows only what belongs to this." : "Pick a process, a role or a record to see only what belongs to it."}</span>
      )}

      {open && (
        <div className="cx-focus-menu vw-flex vw-flex-col">
          <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", padding: "0.5rem 0.75rem", borderBottom: "1px solid var(--cx-line)" }}>
            <Search className="size-4 shrink-0" style={{ color: "var(--cx-text-3)" }} />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a process, role or record" className="cx-focus-search" />
            <button type="button" className="cx-btn is-sm" disabled={!scope} onClick={() => pick(null)}>
              Whole application
            </button>
          </div>
          <div className="vw-flex" style={{ minHeight: 0, flex: 1 }}>
            {column("Process", "process", choices.processes)}
            <div style={{ width: 1, background: "var(--cx-line)" }} />
            {column("Role", "role", choices.roles)}
            <div style={{ width: 1, background: "var(--cx-line)" }} />
            {column("Record", "record", choices.records)}
          </div>
        </div>
      )}
    </div>
  );
}
