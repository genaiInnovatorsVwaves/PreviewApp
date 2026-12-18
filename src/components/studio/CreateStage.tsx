import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import {
  Share2,
  BookOpen,
  Minus,
  Plus,
  Maximize,
  Maximize2,
  Network,
  Eye,
  Bot,
  Zap,
  ArrowDownLeft,
  ArrowUpRight,
  Settings2,
  Activity,
  Sigma,
  Code2,
  Tag,
  Bell,
  Timer,
  ShieldCheck,
  Filter as FunnelIcon,
  User,
  IdCard,
  Users,
  KeyRound,
  Webhook,
  FileCheck2,
  BoxSelect,
  FileText,
  RefreshCw,
  Filter,
  Plug,
} from "lucide-react";
import type { AppData } from "../../data/types";
import { LayeredER } from "./create/LayeredER";
import { DataDictionary } from "../builder/DataDictionary";
import { BpmnDiagram, BpmnLegend } from "./create/BpmnDiagram";
import { autoBpmn } from "../../data/blueprints/bpmn";
import {
  accessFor,
  areasFor,
  connectorsFor,
  ctasFor,
  opaPoliciesFor,
  schedulersFor,
  slasFor,
} from "../../lib/studioData";
import { Segmented, ToolIcon, ListToolbar, ListWell, EmptyState, StatusChip, AccordionCard, SplitList, ChildPanel, MetaGrid, fullscreenStyle } from "./primitives";
import { downloadText, fileSlug } from "../../lib/plain";
import { areaDetailFor, calculationsFor, integrationDetailFor, jobDetailFor, legacyOriginFor, regoExampleFor, regoFor, ruleDetailFor, type LegacyOrigin } from "../../lib/studioDetail";
import { UiUxTab } from "./create/UiUxTab";
import { actionSpecFor } from "../../lib/actionSpec";
import { brandFor, type Brand } from "../../lib/brands";
import { BrandMark } from "./BrandMark";
import { SecurityReports } from "./SecurityReports";
import { TAB_GUIDE } from "../../lib/studioGuide";
import { countsFor, matchers, notificationsFor, scopeFor, type Focus, type Scope } from "../../lib/focus";
import { FocusBar } from "./create/FocusBar";

/** What the stage is narrowed to, if anything. Sections read it to show only what belongs. */
const ScopeCtx = createContext<Scope | null>(null);

/** The focus and the tests for it, or null when the whole application is shown. */
function useFocus(data: AppData) {
  const scope = useContext(ScopeCtx);
  return useMemo(() => (scope ? { scope, is: matchers(data, scope) } : null), [data, scope]);
}

/**
 * Live Create stage (and the tab set Operate reuses): UI/UX, Data model, Workflows, CTAs,
 * Code Singularity agent, Access, Area of authority, Business rules, Schedulers, Formula, Notifications,
 * SLA templates, OPA policies, Connectors — each a searchable "Showing X of Y" card list.
 */

/** Tab order follows the live builder; `label` is the plain-language name, `term` the product's own. */
export const CREATE_TABS = [
  { key: "uiux", label: "UI/UX", term: "UI/UX" },
  { key: "data-model", label: "Data model", term: "Data model" },
  { key: "workflows", label: "Workflows", term: "Workflows" },
  { key: "ctas", label: "Actions", term: "CTAs" },
  { key: "ai-agent", label: "AI agents", term: "Code Singularity agent" },
  { key: "access", label: "Who can do what", term: "Access" },
  { key: "aoa", label: "Area of authority", term: "Area of authority" },
  { key: "rules", label: "Business rules", term: "Business rules" },
  { key: "schedulers", label: "Scheduled jobs", term: "Schedulers" },
  { key: "formula", label: "Calculations", term: "Formula" },
  { key: "notifications", label: "Notifications", term: "Notifications" },
  { key: "sla", label: "Service targets", term: "SLA templates" },
  { key: "opa", label: "Security policies", term: "OPA policies" },
  { key: "connectors", label: "Integrations", term: "Connectors" },
  { key: "security", label: "Security reports", term: "Security reports" },
] as const;

export type CreateTabKey = (typeof CREATE_TABS)[number]["key"];

/**
 * Every section as its own tab on one line. When the line is wider than the window, arrows at
 * either end move along it, and the selected tab is always brought into view.
 */
export function CreateTabs({ active, onChange, counts }: { active: CreateTabKey; onChange: (k: CreateTabKey) => void; counts?: Record<string, number> | null }) {
  const strip = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const measure = () => {
    const el = strip.current;
    if (el) setEdge({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  };
  // Bring the selected tab into view only when the selection changes. Doing it whenever the
  // strip moves would pull it straight back and the far tabs could never be reached.
  useEffect(() => {
    strip.current?.querySelector<HTMLElement>("[data-on=true]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active]);
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [counts]);
  const move = (dir: number) => strip.current?.scrollBy({ left: dir * strip.current.clientWidth * 0.7, behavior: "smooth" });
  // Both arrows stay in place whenever the tabs do not all fit, so the strip never changes width
  // while it moves; the one with nowhere to go is switched off.
  const arrow = (dir: number) => (
    <button type="button" title={dir < 0 ? "Earlier tabs" : "More tabs"} onClick={() => move(dir)} disabled={dir < 0 ? !edge.left : !edge.right} className="vw-flex vw-items-center vw-justify-center shrink-0" style={{ width: "1.75rem", alignSelf: "stretch", color: "var(--cx-text-2)", opacity: (dir < 0 ? edge.left : edge.right) ? 1 : 0.3, cursor: (dir < 0 ? edge.left : edge.right) ? "pointer" : "default", borderLeft: dir > 0 ? "1px solid var(--grayColor200)" : undefined, borderRight: dir < 0 ? "1px solid var(--grayColor200)" : undefined }}>
      {dir < 0 ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
    </button>
  );
  return (
    <div className="vw-flex shrink-0" style={{ borderBottom: "1px solid var(--grayColor200)" }}>
      {(edge.left || edge.right) && arrow(-1)}
      <div ref={strip} onScroll={measure} className="no-scrollbar vw-flex" style={{ flex: 1, minWidth: 0, overflowX: "auto", gap: "1.125rem", padding: "0 1rem", scrollPadding: "0 1rem" }}>
        {CREATE_TABS.map((t) => {
          const on = t.key === active;
          const n = counts?.[t.key];
          return (
            <button key={t.key} type="button" data-on={on} onClick={() => onChange(t.key)} title={TAB_GUIDE[t.key]?.about} className="whitespace-nowrap shrink-0" style={{ padding: "0.5625rem 0 0.5rem", marginBottom: -1, borderBottom: `2px solid ${on ? "var(--cx-brand)" : "transparent"}`, fontSize: "0.8125rem", fontWeight: on ? 600 : 500, color: on ? "var(--cx-text)" : "var(--cx-text-2)" }}>
              {t.label}
              {n !== undefined && (
                <span className="cx-tab-n cx-num" data-none={n === 0}>
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {(edge.left || edge.right) && arrow(1)}
    </div>
  );
}

function SearchList<T>({
  items,
  text,
  placeholder,
  actions,
  empty,
  render,
  match,
}: {
  /** Says whether an item belongs to the current focus. Left out for lists a focus cannot narrow. */
  match?: (t: T, i: number) => boolean;
  items: T[];
  text: (t: T) => string;
  placeholder: string;
  actions?: ReactNode;
  empty: string;
  render: (t: T, i: number) => ReactNode;
}) {
  const [q, setQ] = useState("");
  const scope = useContext(ScopeCtx);
  const narrowed = !!scope && !!match;
  // The list sits on the left and the chosen item's details on the right. Rows are tracked
  // by their place in the full list; if a search hides the chosen one, the first match shows.
  const [openRow, setOpenRow] = useState(0);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = items.map((it, i) => ({ it, i })).filter(({ it, i }) => !narrowed || match!(it, i));
    return s ? all.filter(({ it }) => text(it).toLowerCase().includes(s)) : all;
  }, [items, q, text, narrowed, match]);
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <ListToolbar shown={shown.length} total={items.length} query={q} onQuery={setQ} placeholder={placeholder} actions={actions} />
      {shown.length ? (
        <SplitList rows={shown.map(({ it, i }) => ({ id: i, node: render(it, i) }))} selected={shown.some((r) => r.i === openRow) ? openRow : shown[0].i} onSelect={setOpenRow} />
      ) : (
        <EmptyState title={narrowed && !q.trim() ? `Nothing here belongs to ${scope!.label}` : empty} hint={narrowed && !q.trim() ? "Choose another section, or change the focus above." : undefined} />
      )}
    </div>
  );
}

const chipRow = (items: ReactNode[]) => (
  <div className="vw-flex flex-wrap" style={{ gap: "0.375rem" }}>
    {items}
  </div>
);

function DataModelTab({ data: whole }: { data: AppData }) {
  const focus = useFocus(whole);
  // With a focus on, only its record types are drawn, laid out afresh so they sit together.
  const data = useMemo(() => {
    if (!focus) return whole;
    const tables = whole.createData.dataModel.tables.filter(focus.is.table);
    const kept = new Set(tables.map((t) => t.name));
    const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(tables.length))));
    return {
      ...whole,
      createData: {
        ...whole.createData,
        dataModel: {
          tables,
          relationships: whole.createData.dataModel.relationships.filter((r) => kept.has(r.from) && kept.has(r.to)),
          positions: Object.fromEntries(tables.map((t, i) => [t.name, { col: i % cols, row: Math.floor(i / cols) }])),
        },
      },
    };
  }, [whole, focus]);
  const [view, setView] = useState<"er" | "dict">("er");
  // Every table and every link, or the main business records with supporting tables folded in.
  const [scopeAll, setScopeAll] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const [zoom, setZoom] = useState(88);
  const [full, setFull] = useState(false);
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, ...fullscreenStyle(full) }}>
      <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ padding: "0.625rem 0.75rem 0.625rem 0.5rem", borderBottom: "1px solid var(--grayColor100)" }}>
        <Segmented
          items={[
            { key: "er", label: "Diagram", Icon: Share2 },
            { key: "dict", label: "Field list", Icon: BookOpen },
          ]}
          active={view}
          onChange={setView}
        />
        {view === "er" && (
          <div className="vw-flex vw-items-center vw-gap-sm" style={{ fontSize: "0.8125rem", color: "var(--grayColor700)" }}>
            <Segmented
              items={[
                { key: "main", label: "Main records" },
                { key: "all", label: "All" },
              ]}
              active={scopeAll ? "all" : "main"}
              onChange={(k) => {
                setScopeAll(k === "all");
                setZoom(k === "all" ? 60 : 88);
              }}
            />
            <button type="button" onClick={() => setHighlight((h) => !h)} className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
              Highlight links
              <span style={{ width: "1.875rem", height: "1.0625rem", borderRadius: "999px", padding: "2px", background: highlight ? "var(--accentColor500)" : "var(--grayColor300)", transition: "background 150ms" }}>
                <span style={{ display: "block", width: "0.8125rem", height: "0.8125rem", borderRadius: "50%", background: "var(--bgColor10)", transform: highlight ? "translateX(0.8125rem)" : "none", transition: "transform 150ms" }} />
              </span>
            </button>
            <span style={{ margin: "0 0.25rem", color: "var(--grayColor600)" }}>({zoom}%)</span>
            <ToolIcon Icon={Minus} title="Zoom out" onClick={() => setZoom((z) => Math.max(40, z - 10))} />
            <ToolIcon Icon={Plus} title="Zoom in" onClick={() => setZoom((z) => Math.min(160, z + 10))} />
            <ToolIcon Icon={Maximize} title="Reset zoom" onClick={() => setZoom(scopeAll ? 60 : 88)} />
            <ToolIcon Icon={Maximize2} title={full ? "Exit full screen" : "Full screen"} active={full} onClick={() => setFull((f) => !f)} />
          </div>
        )}
      </div>
      {view === "er" ? (
        <div
          className="relative flex-1 overflow-auto"
          style={{
            background:
              "linear-gradient(var(--grayColor100) 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, var(--grayColor100) 1px, transparent 1px) 0 0 / 24px 24px, var(--grayColor50)",
          }}
        >
          <div className="vw-flex vw-flex-col" style={{ marginLeft: "auto", width: "max-content", padding: "0.75rem 1rem 0", gap: "0.25rem", fontSize: "0.6875rem", color: "var(--grayColor600)" }}>
            <span className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
              <svg width="34" height="12" style={{ overflow: "visible" }}>
                <g stroke="var(--grayColor500)" strokeWidth="1.25" fill="none">
                  <path d="M10,6 L0,1 M10,6 L0,11 M10,6 L0,6" />
                  <path d="M0,6 L34,6" />
                  <path d="M27,1 L27,11" />
                </g>
              </svg>
              Many records (left) link to one (right). Point at a record to see only its links.
            </span>
          </div>
          <LayeredER model={data.createData.dataModel} zoom={zoom / 100} highlight={highlight} all={scopeAll} />
        </div>
      ) : (
        <div className="flex-1 overflow-auto" style={{ padding: "1rem 1.25rem" }}>
          <DataDictionary data={data} />
        </div>
      )}
    </div>
  );
}

const STEP_TONE: Record<string, "purple" | "info" | "success" | "warning" | "neutral"> = {
  start: "info",
  process: "purple",
  decision: "warning",
  parallel: "info",
  end: "success",
};
const STEP_LABEL: Record<string, string> = { start: "Start", process: "Step", decision: "Decision", parallel: "In parallel", end: "End" };

function WorkflowsTab({ data }: { data: AppData }) {
  const focus = useFocus(data);
  const [diagram, setDiagram] = useState<number | null>(null);
  const wfs = data.createData.workflows;
  return (
    <>
      <SearchList
        items={wfs}
        text={(w) => `${w.title} ${w.description} ${w.trigger}`}
        match={focus?.is.workflow}
        placeholder="Search workflows"
        empty="No workflows found"
        render={(w, i) => (
          <AccordionCard
            key={w.title}
            Icon={Network}
            title={w.title}
            description={w.description}
            right={
              <button type="button" title="Open the workflow full size" onClick={() => setDiagram(i)} className="cx-btn is-sm">
                Workflow
              </button>
            }
          >
            <MetaGrid items={[["Automation", w.level], ["Roles involved", String(w.personas)], ["Target time", w.sla], ["Steps", String(w.steps.length)]]} />
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <ChildPanel title="What starts it" Icon={Zap} tone="warning">
                <div>{w.trigger}</div>
              </ChildPanel>
              <ChildPanel title="Who takes part" Icon={Users} tone="info">
                {(w.bpmn ?? autoBpmn(w)).lanes.join(", ")}
              </ChildPanel>
            </div>
            <ChildPanel title="Workflow diagram" Icon={Network}>
              <div className="overflow-x-auto" style={{ margin: "0.25rem 0 0.625rem", borderRadius: "0.5rem", background: "var(--bgColor10)" }}>
                <BpmnDiagram flow={w.bpmn ?? autoBpmn(w)} zoom={0.82} />
              </div>
              <BpmnLegend />
            </ChildPanel>
            <ChildPanel title="Steps in order" Icon={Activity}>
              <ol className="vw-flex vw-flex-col" style={{ gap: "0.5rem", margin: 0, padding: 0, listStyle: "none" }}>
                {w.steps.map((s, j) => (
                  <li key={j} className="vw-flex vw-items-center flex-wrap" style={{ gap: "0.5rem" }}>
                    <span style={{ width: "1.25rem", color: "var(--grayColor500)", fontSize: "0.75rem" }}>{j + 1}</span>
                    <span style={{ fontWeight: 500 }}>{s.label}</span>
                    <StatusChip tone={STEP_TONE[s.type]}>{STEP_LABEL[s.type]}</StatusChip>
                    <StatusChip tone="neutral">{s.actor === "System" ? "Automated" : "Manual"}</StatusChip>
                    <span className="vw-flex vw-items-center" style={{ gap: "0.25rem", fontSize: "0.75rem", color: "var(--grayColor600)" }}>
                      <User className="size-3" />
                      {s.actor}
                    </span>
                  </li>
                ))}
              </ol>
            </ChildPanel>
            {w.rules.length > 0 && (
              <ChildPanel title="Rules applied" tone="purple">
                <ul style={{ margin: 0, paddingLeft: "1.1rem", listStyle: "disc" }}>
                  {w.rules.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </ChildPanel>
            )}
          </AccordionCard>
        )}
      />
      {diagram !== null && (
        <div className="fixed inset-0 z-50 vw-flex vw-items-center vw-justify-center" style={{ background: "rgba(0,0,0,0.45)", padding: "2rem" }} onClick={() => setDiagram(null)}>
          <div className="vw-flex vw-flex-col" style={{ width: "100%", maxHeight: "100%", borderRadius: "0.75rem", background: "var(--bgColor10)", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div className="vw-flex vw-items-center" style={{ gap: "1rem", padding: "0.875rem 1.25rem", borderBottom: "1px solid var(--grayColor200)" }}>
              <div style={{ marginRight: "auto" }}>
                <div style={{ fontSize: "1rem", fontWeight: 500 }}>{wfs[diagram].title}</div>
                <div style={{ fontSize: "0.8125rem", color: "var(--grayColor600)" }}>{wfs[diagram].description}</div>
              </div>
              <button type="button" className="nst-btn" onClick={() => setDiagram(null)}>
                Close
              </button>
            </div>
            <div className="overflow-auto" style={{ flex: "0 1 auto", minHeight: 0, padding: "1.25rem" }}>
              <BpmnDiagram flow={wfs[diagram].bpmn ?? autoBpmn(wfs[diagram])} />
            </div>
            <div style={{ padding: "0.75rem 1.25rem", borderTop: "1px solid var(--grayColor200)" }}>
              <BpmnLegend />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function CtasTab({ data }: { data: AppData }) {
  const ctas = useMemo(() => ctasFor(data), [data]);
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.cta}
      items={ctas}
      text={(c) => `${c.title} ${c.description}`}
      placeholder="Search"
      empty="No actions found"
      actions={
        <ToolIcon
          Icon={FileText}
          title="Download this list"
          onClick={() => downloadText(`${fileSlug(data.title)}-actions.csv`, ["Action,Area,Type,Status,Screens", ...ctas.map((c) => `"${c.title}","${c.module}",${c.kind},${c.approved ? "Approved" : "Draft"},"${c.screens.join("; ")}"`)].join("\n"), "text/csv")}
        />
      }
      render={(c) => {
        const x = actionSpecFor(data, c, ctas.indexOf(c));
        const th = { padding: "0.375rem 0.75rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--grayColor600)", textAlign: "left", background: "var(--grayColor50)", borderBottom: "1px solid var(--grayColor200)" } as const;
        const td = { padding: "0.375rem 0.75rem", fontSize: "0.8125rem", borderBottom: "1px solid var(--grayColor100)", verticalAlign: "top" } as const;
        const bullets = (xs: string[]) => (
          <ul style={{ margin: 0, paddingLeft: "1.125rem", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
            {xs.map((t) => <li key={t}>{t}</li>)}
          </ul>
        );
        return (
          <AccordionCard
            key={c.title}
            Icon={Zap}
            title={`${x.id} · ${c.title}`}
            description={c.description}
            right={c.approved ? <StatusChip tone="success">Approved</StatusChip> : <StatusChip tone="warning">Draft</StatusChip>}
          >
            <MetaGrid items={[["Area", c.module], ["Type", c.kind === "Wizard" ? "Process step" : c.kind === "Action" ? "Status change" : c.kind === "Board" ? "List and search" : "Create"], ["Starts from", x.startsFrom], ["Screens", c.screens.join(", ")]]} />
            <ChildPanel title="Why it exists">{x.purpose}</ChildPanel>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(18rem, 1fr))", gap: "0.75rem", alignItems: "start" }}>
              <ChildPanel title="Who can do it">
                {x.who.length ? (
                  <div className="vw-flex vw-flex-col" style={{ gap: "0.375rem" }}>
                    {x.who.map((w) => (
                      <div key={w.role} className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                        <StatusChip tone="info">{w.role}</StatusChip>
                        <span style={{ color: "var(--grayColor600)" }}>{w.can}</span>
                      </div>
                    ))}
                  </div>
                ) : "Administrators only"}
              </ChildPanel>
              <ChildPanel title="Before it can run">{bullets(x.before)}</ChildPanel>
            </div>
            <ChildPanel title={x.inputsTitle}>
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>{["Field", "Type", "Required", "Check"].map((h) => <th key={h} style={th}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {x.inputs.map((f) => (
                      <tr key={f.name}>
                        <td style={{ ...td, fontWeight: 500, color: "var(--grayColor900)", whiteSpace: "nowrap" }}>{f.name}</td>
                        <td style={td}>{f.type}</td>
                        <td style={td}>{f.required ? <StatusChip tone="warning">Required</StatusChip> : <span style={{ color: "var(--grayColor600)" }}>Optional</span>}</td>
                        <td style={{ ...td, color: "var(--grayColor600)" }}>{f.check}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChildPanel>
            {x.rules.length > 0 && (
              <ChildPanel title={`Business rules it runs (${x.rules.length})`}>
                <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                  {x.rules.map((r) => (
                    <div key={r.name} className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                      <StatusChip tone={SEV_TONE[r.severity as keyof typeof SEV_TONE] ?? "neutral"}>{r.severity}</StatusChip>
                      <span><strong style={{ fontWeight: 500 }}>{r.id && `${r.id} · `}{r.name}.</strong> <span style={{ color: "var(--grayColor600)" }}>{r.effect}</span></span>
                    </div>
                  ))}
                </div>
              </ChildPanel>
            )}
            <ChildPanel title="What the system does, in order">
              <ol style={{ margin: 0, paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                {x.steps.map((t) => <li key={t}>{t}</li>)}
              </ol>
            </ChildPanel>
            <ChildPanel title="API">
              <div className="vw-flex vw-flex-col" style={{ gap: "0.625rem" }}>
                <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", minWidth: 0 }}>
                  <StatusChip tone={METHOD_TONE[x.api.method as keyof typeof METHOD_TONE] ?? "neutral"}>{x.api.method}</StatusChip>
                  <code className="truncate" style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: "0.75rem", color: "var(--grayColor800)" }}>{x.api.path}</code>
                </div>
                <CodeBlock label="Headers">{x.api.headers.join("\n")}</CodeBlock>
                {x.api.body && <CodeBlock label="Request body">{x.api.body}</CodeBlock>}
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>{["Response", "When"].map((h) => <th key={h} style={th}>{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {x.api.responses.map((r) => (
                      <tr key={r.code}>
                        <td style={{ ...td, whiteSpace: "nowrap" }}><StatusChip tone={r.code.startsWith("2") ? "success" : r.code.startsWith("4") ? "warning" : "error"}>{r.code}</StatusChip></td>
                        <td style={{ ...td, color: "var(--grayColor600)" }}>{r.when}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChildPanel>
            <ChildPanel title="What happens afterwards">{bullets(x.after)}</ChildPanel>
            <ChildPanel title={`Acceptance criteria (${x.criteria.length}, all passing)`}>
              <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                {x.criteria.map((k, n) => (
                  <div key={n} className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                    <StatusChip tone="success">Passed</StatusChip>
                    <span><b style={{ fontWeight: 500 }}>Given</b> {k.given}, <b style={{ fontWeight: 500 }}>when</b> {k.when}, <b style={{ fontWeight: 500 }}>then</b> {k.then}.</span>
                  </div>
                ))}
              </div>
            </ChildPanel>
            <ChildPanel title="Quality requirements">
              <MetaGrid items={x.quality} />
            </ChildPanel>
          </AccordionCard>
        );
      }}
    />
  );
}

function AiAgentTab({ data }: { data: AppData }) {
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.agent}
      items={data.createData.aiAgents}
      text={(a) => `${a.name} ${a.description}`}
      placeholder="Search AI agents"
      empty="No AI agents found"
      render={(a) => (
        <AccordionCard key={a.name} Icon={Bot} title={a.name} description={a.description}>
          <div className="vw-flex vw-items-start" style={{ gap: "0.5rem", fontSize: "0.8125rem" }}>
            <Zap className="size-4 shrink-0" style={{ color: "var(--vw-color-purple-500)" }} />
            <span>
              <b style={{ fontWeight: 500 }}>When it runs:</b> {a.trigger}
            </span>
          </div>
          <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
            <ChildPanel title="What it reads" Icon={ArrowDownLeft}>
              {a.inputs.map((x) => (
                <div key={x.name} style={{ marginBottom: "0.375rem" }}>
                  <span style={{ fontWeight: 500 }}>{x.name}</span>
                  <div style={{ color: "var(--grayColor600)" }}>{x.description}</div>
                </div>
              ))}
            </ChildPanel>
            <ChildPanel title="What it produces" Icon={ArrowUpRight}>
              {a.outputs.map((x) => (
                <div key={x.name} style={{ marginBottom: "0.375rem" }}>
                  <span style={{ fontWeight: 500 }}>{x.name}</span>
                  <div style={{ color: "var(--grayColor600)" }}>{x.description}</div>
                </div>
              ))}
            </ChildPanel>
          </div>
          <ChildPanel title="How it works">{`Reads ${a.inputs.map((x) => x.name.toLowerCase()).join(", ")} and produces ${a.outputs.map((x) => x.name.toLowerCase()).join(" and ")}. A person confirms every suggestion before it is saved.`}</ChildPanel>
        </AccordionCard>
      )}
    />
  );
}

const ACCESS_COLS = [
  { key: "users", label: "Users", Icon: User, color: "var(--vw-color-blue-500)", bg: "var(--vw-color-blue-50)" },
  { key: "profiles", label: "Profiles", Icon: IdCard, color: "var(--vw-color-purple-500)", bg: "var(--vw-color-purple-50)" },
  { key: "groups", label: "Groups", Icon: Users, color: "var(--vw-color-teal-500)", bg: "var(--vw-color-teal-50)" },
  { key: "ui", label: "Screen permissions", Icon: ShieldCheck, color: "var(--vw-color-amber-500)", bg: "var(--vw-color-amber-50)" },
  { key: "apis", label: "API endpoints", Icon: Webhook, color: "var(--vw-color-slate-600)", bg: "var(--vw-color-slate-50)" },
] as const;

type AccessKey = (typeof ACCESS_COLS)[number]["key"];
type AccessItem = { title: string; sub?: string; roles: Set<string>; caps: Set<string>; byRole?: boolean };

function AccessTab({ data }: { data: AppData }) {
  const a = useMemo(() => accessFor(data), [data]);
  // Every card knows which profiles hold it and which rights it stands for ("Service orders|view"),
  // so selecting any card can light up everything it is connected to in the other columns.
  const cols = useMemo(() => {
    const roles = data.createData.accessRoles;
    const capsOf = new Map(
      roles.map((r) => [
        r.name,
        new Set(r.permissions.flatMap((p) => [p.read && `${p.resource}|view`, (p.create || p.update || p.delete) && `${p.resource}|work`, p.approve && `${p.resource}|approve`].filter(Boolean) as string[])),
      ]),
    );
    const all = (keys: string[]) => new Set(keys);
    const holders = (cap: string) => all(roles.filter((r) => capsOf.get(r.name)!.has(cap)).map((r) => r.name));
    const full = roles.filter((r) => r.permissions.every((p) => p.create && p.read && p.update && p.delete && p.approve)).map((r) => r.name);
    const readOnly = roles.filter((r) => r.permissions.every((p) => !p.create && !p.update && !p.delete && !p.approve)).map((r) => r.name);
    const LEVEL: Record<string, string> = { view: "view", "work on": "work", approve: "approve", View: "view", "Create and edit": "work", "Other actions": "approve" };
    const out: Record<AccessKey, AccessItem[]> = {
      users: a.users.map((u) => ({ title: u.name, sub: u.login, roles: all([u.login]), caps: capsOf.get(u.login) ?? new Set() })),
      profiles: a.profiles.map((p) => ({ title: p.name, sub: p.code, roles: all([p.name]), caps: capsOf.get(p.name) ?? new Set() })),
      groups: a.groups.map((g) => {
        if (g === "Full administration") return { title: g, roles: all(full), caps: new Set<string>(), byRole: true };
        if (g === "Read only") return { title: g, roles: all(readOnly), caps: new Set<string>(), byRole: true };
        const [res, lvl] = g.split(": ");
        const cap = `${res}|${LEVEL[lvl] ?? lvl}`;
        return { title: g, roles: holders(cap), caps: all([cap]) };
      }),
      ui: a.uiPermissions.map((u) => {
        const cap = `${u.module}|${LEVEL[u.action]}`;
        return { title: u.module, sub: u.action, roles: holders(cap), caps: all([cap]) };
      }),
      apis: data.createData.endpoints.map((e) => {
        // Moving a record to its next stage is how an approval is recorded, so it serves both rights.
        const caps = e.method === "GET" ? [`${e.tag}|view`] : /next st|approv|transition|status/i.test(`${e.summary} ${e.path}`) ? [`${e.tag}|work`, `${e.tag}|approve`] : [`${e.tag}|work`];
        return { title: e.summary, sub: e.tag, roles: all(caps.flatMap((c) => [...holders(c)])), caps: all(caps) };
      }),
    };
    return out;
  }, [a, data]);
  const totals = { users: a.totals.users, profiles: a.totals.profiles, groups: a.totals.groups, ui: a.totals.ui, apis: a.totals.apis };

  const [picked, setPicked] = useState<{ col: AccessKey; i: number } | null>(null);
  const sel = picked ? cols[picked.col][picked.i] : undefined;
  const meets = (x: Set<string>, y: Set<string>) => [...x].some((v) => y.has(v));
  // A person or profile lights up by profile; rights light up when they share one with the selection.
  const lit = (col: AccessKey, it: AccessItem, i: number) => {
    if (!sel || !picked) return false;
    if (picked.col === col && picked.i === i) return true;
    if (col === "users" || col === "profiles" || it.byRole) return meets(it.roles, sel.roles);
    if (picked.col === "users" || picked.col === "profiles" || sel.byRole) return meets(it.caps, new Set([...sel.roles].flatMap((r) => [...(cols.profiles.find((p) => p.title === r)?.caps ?? [])])));
    return meets(it.caps, sel.caps);
  };
  const counts = Object.fromEntries(ACCESS_COLS.map((c) => [c.key, sel ? cols[c.key].filter((it, i) => lit(c.key, it, i)).length : 0])) as Record<AccessKey, number>;
  const selCaps = sel ? new Set(picked!.col === "users" || picked!.col === "profiles" || sel.byRole ? [...sel.roles].flatMap((r) => [...(cols.profiles.find((p) => p.title === r)?.caps ?? [])]) : [...sel.caps]) : new Set<string>();
  const capsBy = (lvl: string) => [...selCaps].filter((c) => c.endsWith(`|${lvl}`)).map((c) => c.split("|")[0]);
  // "service orders, order tasks and 104 more"
  const few = (xs: string[]) => (xs.length <= 3 ? xs.join(", ") : `${xs.slice(0, 2).join(", ")} and ${xs.length - 2} more`).toLowerCase();
  const scroller = useRef<HTMLDivElement>(null);
  const pick = (v: { col: AccessKey; i: number } | null) => {
    setPicked(v);
    scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div ref={scroller} className="flex-1 overflow-y-auto" style={{ padding: "1rem 1.25rem" }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: "0.625rem" }}>
        {ACCESS_COLS.map((c) => (
          <div key={c.key} style={{ padding: "0.625rem 0.75rem", borderRadius: "0.625rem", border: "1px solid var(--grayColor200)", background: c.bg }}>
            <div className="vw-flex vw-items-baseline" style={{ gap: "0.375rem" }}>
              <span style={{ fontSize: "1.375rem", fontWeight: 600, color: c.color, lineHeight: 1.2 }}>{sel ? counts[c.key] : totals[c.key]}</span>
              {sel && <span style={{ fontSize: "0.75rem", color: "var(--grayColor500)" }}>of {cols[c.key].length} shown</span>}
            </div>
            <div className="vw-flex vw-items-center" style={{ gap: "0.375rem", fontSize: "0.8125rem", color: "var(--grayColor700)" }}>
              <c.Icon className="size-3.5" style={{ color: c.color }} />
              {c.label}
            </div>
          </div>
        ))}
      </div>

      {/* What the selection can do, in words */}
      <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", marginTop: "0.625rem", padding: "0.5rem 0.75rem", borderRadius: "0.625rem", border: "1px solid var(--grayColor200)", background: sel ? "var(--vw-color-blue-50)" : "var(--bgColor10)", fontSize: "0.8125rem", minHeight: "2.5rem" }}>
        {sel ? (
          <>
            <span style={{ flex: 1, minWidth: 0, color: "var(--grayColor800)", lineHeight: 1.45 }}>
              <strong style={{ fontWeight: 600 }}>{sel.title}</strong>
              {picked!.col === "users" ? ` (${sel.sub})` : ""}
              {picked!.col === "users" || picked!.col === "profiles" ? " " : ` is held by ${[...sel.roles].join(", ") || "no profile"}. `}
              {selCaps.size > 0 && (
                <>
                  {picked!.col === "users" || picked!.col === "profiles" ? "can " : "It lets them "}
                  {[
                    capsBy("view").length && `view ${few(capsBy("view"))}`,
                    capsBy("work").length && `create and edit ${few(capsBy("work"))}`,
                    capsBy("approve").length ? `approve ${few(capsBy("approve"))}` : "approve nothing",
                  ].filter(Boolean).join("; ")}
                  .
                </>
              )}
            </span>
            <button type="button" className="nst-btn nst-btn--sm" onClick={() => pick(null)}>Clear</button>
          </>
        ) : (
          <span style={{ color: "var(--grayColor600)" }}>Select a user, profile, group, screen permission or service to see everything it is connected to.</span>
        )}
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: "0.625rem", marginTop: "0.625rem", padding: "0.625rem", borderRadius: "0.75rem", border: "1px solid var(--grayColor200)" }}>
        {ACCESS_COLS.map((c) => {
          // When something is selected, what it connects to comes first in each column.
          const list = cols[c.key].map((it, i) => ({ it, i, on: lit(c.key, it, i) }));
          const shown = sel ? [...list.filter((x) => x.on), ...list.filter((x) => !x.on)] : list;
          return (
            <div key={c.key} className="vw-flex vw-flex-col" style={{ gap: "0.5rem", minWidth: 0 }}>
              {shown.map(({ it, i, on }) => {
                const self = picked?.col === c.key && picked.i === i;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={self}
                    title={self ? "Clear the selection" : `See what ${it.title} is connected to`}
                    onClick={() => pick(self ? null : { col: c.key, i })}
                    className="text-left"
                    style={{
                      padding: "0.5rem 0.75rem",
                      borderRadius: "0.5rem",
                      border: `1px solid ${on ? c.color : "var(--grayColor200)"}`,
                      borderLeft: `3px solid ${c.color}`,
                      background: on ? c.bg : "var(--bgColor10)",
                      boxShadow: self ? `0 0 0 2px ${c.color}` : undefined,
                      opacity: sel && !on ? 0.4 : 1,
                      minWidth: 0,
                      cursor: "pointer",
                      transition: "opacity 0.12s, background 0.12s",
                    }}
                  >
                    <div className="truncate" style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--grayColor900)" }}>{it.title}</div>
                    {it.sub && <div className="truncate" style={{ fontSize: "0.75rem", color: "var(--grayColor500)" }}>{it.sub}</div>}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}


/** Code, config or a formula, set apart from the prose around it. */
function CodeBlock({ children, label }: { children: string; label?: string }) {
  return (
    <div style={{ borderRadius: "0.5rem", border: "1px solid var(--grayColor200)", overflow: "hidden", minWidth: 0 }}>
      {label && <div style={{ padding: "0.3125rem 0.75rem", fontSize: "0.6875rem", fontWeight: 500, color: "var(--grayColor600)", background: "var(--grayColor50)", borderBottom: "1px solid var(--grayColor200)" }}>{label}</div>}
      <pre style={{ margin: 0, padding: "0.625rem 0.75rem", overflowX: "auto", whiteSpace: "pre", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.75rem", lineHeight: 1.6, color: "var(--grayColor900)", background: "var(--bgColor10)" }}>{children}</pre>
    </div>
  );
}

const Tick = ({ on }: { on: boolean }) => (on ? <StatusChip tone="success">Yes</StatusChip> : <span style={{ color: "var(--grayColor400)" }}>—</span>);
/** For a modernized system: where this was found in the old code, and what changed. */
function LegacyPanel({ origin }: { origin?: LegacyOrigin }) {
  if (!origin) return null;
  return (
    <ChildPanel title="Recovered from the old system">
      <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
        <code style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: "0.75rem", color: "var(--grayColor800)" }}>{origin.source}</code>
        <MetaGrid items={[["Before", origin.was], ["Now", origin.now]]} />
      </div>
    </ChildPanel>
  );
}

const METHOD_TONE = { GET: "info", POST: "success", PUT: "warning", PATCH: "warning", DELETE: "error" } as const;
function AoaTab({ data }: { data: AppData }) {
  const areas = useMemo(() => areasFor(data), [data]);
  const acc = useMemo(() => accessFor(data), [data]);
  const [openRow, setOpenRow] = useState(0);
  const focus = useFocus(data);
  const rows = areas.map((ar, i) => ({ ar, i })).filter(({ ar }) => !focus || focus.is.area(ar));
  const summary: [number, string][] = [
    [areas.length, "Areas"],
    [acc.totals.profiles, "Profiles"],
    [acc.totals.users, "Users"],
    [areas.filter((a) => a.rule).length, "With a row filter"],
    [areas.filter((_, i) => areaDetailFor(data, areas[i], i).approvalLimit).length, "With an approval limit"],
  ];
  const th = { padding: "0.375rem 0.75rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--grayColor600)", textAlign: "left", background: "var(--grayColor50)", borderBottom: "1px solid var(--grayColor200)" } as const;
  const td = { padding: "0.375rem 0.75rem", fontSize: "0.8125rem", borderBottom: "1px solid var(--grayColor100)" } as const;
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <div className="vw-flex shrink-0" style={{ gap: "2rem", padding: "0.875rem 1.25rem" }}>
        {summary.map(([n, l]) => (
          <div key={l} className="vw-flex vw-items-baseline" style={{ gap: "0.375rem" }}>
            <span style={{ fontSize: "1.125rem", fontWeight: 600, color: "var(--grayColor900)" }}>{n}</span>
            <span style={{ fontSize: "0.8125rem", color: "var(--grayColor600)" }}>{l}</span>
          </div>
        ))}
      </div>
      {!rows.length && <EmptyState title={`Nothing here belongs to ${focus?.scope.label}`} hint="Choose another section, or change the focus above." />}
      {rows.length > 0 && <SplitList
        selected={rows.some((r) => r.i === openRow) ? openRow : rows[0].i}
        onSelect={setOpenRow}
        rows={rows.map(({ ar, i }) => {
          const x = areaDetailFor(data, ar, i);
          return {
          id: i,
          node: (
          <AccordionCard
            Icon={ShieldCheck}
            title={ar.name}
            description={ar.description}
            right={
              <>
                <StatusChip tone="purple">{x.level.replace(/^./, (c) => c.toUpperCase())}</StatusChip>
                {ar.rule ? <StatusChip tone="info"><FunnelIcon className="size-3" />Row filter</StatusChip> : <StatusChip tone="neutral">Sees all records</StatusChip>}
                <StatusChip tone="success">Active</StatusChip>
              </>
            }
          >
            <MetaGrid items={[["Profile", x.role], ["People", `${ar.users} (${x.people.join(", ")}${ar.users > x.people.length ? "…" : ""})`], ["Record types", String(x.matrix.length)], ["Approval limit", x.approvalLimit ? `Up to $${x.approvalLimit.amount.toLocaleString("en-US")}` : "Does not approve"]]} />
            <ChildPanel title="Which records">
              <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                <span>{x.filter.words}</span>
                <CodeBlock label="Row filter, applied by every service">{x.filter.expression}</CodeBlock>
              </div>
            </ChildPanel>
            <ChildPanel title={`What it can do (${x.matrix.length} record types)`}>
              <div style={{ border: "1px solid var(--grayColor200)", borderRadius: "0.5rem", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      {["Record type", "View", "Create", "Edit", "Delete", "Approve"].map((h) => (
                        <th key={h} style={th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {x.matrix.slice(0, 12).map((m) => (
                      <tr key={m.resource}>
                        <td style={{ ...td, fontWeight: 500, color: "var(--grayColor900)" }}>{m.resource}</td>
                        {[m.view, m.create, m.edit, m.remove, m.approve].map((v, k) => (
                          <td key={k} style={td}><Tick on={v} /></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {x.matrix.length > 12 && <div style={{ ...td, borderBottom: 0, color: "var(--grayColor600)" }}>And {x.matrix.length - 12} supporting record types: view {x.matrix.slice(12).filter((m) => m.view).length}, edit {x.matrix.slice(12).filter((m) => m.edit).length}.</div>}
              </div>
            </ChildPanel>
            {x.approvalLimit && (
              <ChildPanel title="Approval limit">
                Approves {x.approvalLimit.record.toLowerCase()}s up to <strong>${x.approvalLimit.amount.toLocaleString("en-US")}</strong> of {x.approvalLimit.field}. Anything above goes to {x.approvalLimit.above}. The same limit is enforced in the security policy.
              </ChildPanel>
            )}
            <ChildPanel title="Controls">
              <MetaGrid
                items={[
                  ["Hidden fields", x.masked.length ? x.masked.join(", ") : "None"],
                  ["Delegation", x.delegation],
                  ["Sign-in", x.session],
                  ["Access review", x.review],
                ]}
              />
            </ChildPanel>
            <LegacyPanel origin={legacyOriginFor(data, "access", x.role, i)} />
          </AccordionCard>
          ),
        };
        })}
      />}
    </div>
  );
}

const SEV_TONE = { Critical: "error", High: "error", Medium: "warning", Low: "neutral" } as const;

function RulesTab({ data }: { data: AppData }) {
  const focus = useFocus(data);
  const CAT_TONE = { Validation: "info", Approval: "purple", Compliance: "warning", Calculation: "neutral", Escalation: "error" } as const;
  return (
    <SearchList
      match={focus?.is.rule}
      items={data.createData.businessRules}
      text={(r) => `${r.name} ${r.trigger} ${r.entity}`}
      placeholder="Search rules"
      empty="No rules found"
      render={(r, i) => {
        const x = ruleDetailFor(data, r, i);
        return (
          <AccordionCard key={r.name} Icon={Settings2} title={`${x.id} · ${r.name}`} description={r.description || r.trigger} right={<><StatusChip tone={CAT_TONE[x.category]}>{x.category}</StatusChip><StatusChip tone={SEV_TONE[r.severity]}>{r.severity}</StatusChip><StatusChip tone="success">Active</StatusChip></>}>
            <MetaGrid items={[["Applies to", r.entity], ["Evaluated", `${x.events.join(", ")} · ${x.stage.toLowerCase()}`], ["Priority", `${x.priority} (lower runs first)`], ["Owner", x.owner], ["Version", x.version], ["Fields read", x.fields.length ? x.fields.join(", ") : "Status and dates"]]} />
            <ChildPanel title="The rule">
              <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                <div className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                  <StatusChip tone="neutral">WHEN</StatusChip>
                  <span>{r.trigger}</span>
                </div>
                <div className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                  <StatusChip tone="info">IF</StatusChip>
                  <span>{r.condition}</span>
                </div>
                <div className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                  <StatusChip tone="success">THEN</StatusChip>
                  <span>{r.enforcement}</span>
                </div>
                <div className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                  <StatusChip tone={x.effect === "block" ? "warning" : "purple"}>{x.resultLabel}</StatusChip>
                  <span>{x.outcome}.{x.message && <> The person sees: <em>“{x.message}”</em></>}</span>
                </div>
              </div>
            </ChildPanel>
            <ChildPanel title="Exceptions and audit">
              <MetaGrid items={[["Who can override", x.override], ["Recorded", "Every evaluation: the record, the outcome, who made the change and any override reason. Kept for 7 years."], ["Linked workflows", x.workflows.length ? x.workflows.join(", ") : "Applies wherever the record is saved"]]} />
            </ChildPanel>
            <ChildPanel title={`Tests (${x.tests.length}, all passing)`}>
              <div className="vw-flex vw-flex-col" style={{ gap: "0.375rem" }}>
                {x.tests.map((t) => (
                  <div key={t.name} className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                    <StatusChip tone="success">Passed</StatusChip>
                    <span><strong style={{ fontWeight: 500 }}>{t.name}.</strong> Given {lcFirst(t.given)}: {lcFirst(t.expect)}.</span>
                  </div>
                ))}
              </div>
            </ChildPanel>
            <LegacyPanel origin={legacyOriginFor(data, "rule", r.name, i)} />
            <ChildPanel title="As configured">
              <CodeBlock label={`${x.id}.rule`}>{x.dsl}</CodeBlock>
            </ChildPanel>
          </AccordionCard>
        );
      }}
    />
  );
}

const lcFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function SchedulersTab({ data }: { data: AppData }) {
  const items = useMemo(() => schedulersFor(data), [data]);
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.scheduler}
      items={items}
      text={(s) => `${s.name} ${s.does}`}
      placeholder="Search scheduled jobs"
      empty="No scheduled jobs found"
      render={(s, i) => {
        const x = jobDetailFor(data, s, i);
        return (
          <AccordionCard key={s.name} Icon={Activity} title={s.name} description={s.does} right={<><StatusChip tone="info">{s.frequency}</StatusChip><StatusChip tone="success">Active</StatusChip></>}>
            <MetaGrid items={[["Schedule", <code key="c" style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>{x.cron}</code>], ["Runs", s.frequency], ["Time zone", s.timeZone], ["Time limit", x.timeout]]} />
            <ChildPanel title={`Action: ${x.calls.length} API calls, in order`}>
              <div className="vw-flex vw-flex-col" style={{ gap: "0.625rem" }}>
                {x.calls.map((c, k) => (
                  <div key={k} className="vw-flex vw-flex-col" style={{ gap: "0.375rem" }}>
                    <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", minWidth: 0 }}>
                      <span style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>{k + 1}.</span>
                      <span style={{ fontWeight: 500 }}>{c.step}</span>
                    </div>
                    <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", minWidth: 0 }}>
                      <StatusChip tone={METHOD_TONE[c.method as keyof typeof METHOD_TONE] ?? "neutral"}>{c.method}</StatusChip>
                      <code className="truncate" style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: "0.75rem", color: "var(--grayColor800)" }}>{c.url}</code>
                    </div>
                    {c.body && <CodeBlock label="Request body">{c.body}</CodeBlock>}
                  </div>
                ))}
              </div>
            </ChildPanel>
            <ChildPanel title="How it runs safely">
              <MetaGrid items={[["Runs as", x.auth], ["Retries", x.retry], ["Overlap", x.concurrency], ["Repeat protection", x.idempotency], ["If it fails", x.onFailure]]} />
            </ChildPanel>
            {s.notify && (
              <ChildPanel title="Who is told">
                <MetaGrid items={[["When", s.notify.condition], ["How", s.notify.channel], ["Who", chipRow([...new Set(s.notify.recipients)].map((r) => <StatusChip key={r} tone="info">{r}</StatusChip>))]]} />
              </ChildPanel>
            )}
            <LegacyPanel origin={legacyOriginFor(data, "job", s.name, i)} />
          </AccordionCard>
        );
      }}
    />
  );
}

function FormulaTab({ data }: { data: AppData }) {
  const items = useMemo(() => calculationsFor(data), [data]);
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.formula}
      items={items}
      text={(f) => `${f.name} ${f.description} ${f.formula}`}
      placeholder="Search calculations"
      empty="No calculations found"
      render={(f, i) => (
        <AccordionCard key={f.name} Icon={Sigma} title={f.name} description={f.description} right={<StatusChip tone="purple">{f.category}</StatusChip>}>
          <MetaGrid items={[["Returns", f.returns], ["Recalculated", f.refresh]]} />
          <ChildPanel title="Formula" Icon={Code2}>
            <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
              <span>{f.expression}.</span>
              <CodeBlock label="As the application evaluates it">{f.formula}</CodeBlock>
            </div>
          </ChildPanel>
          {f.example && (
            <ChildPanel title="Result on today's records">
              <span style={{ fontWeight: 500 }}>{f.example}</span>
            </ChildPanel>
          )}
          <ChildPanel title="Uses">
            {chipRow(
              f.variables.map((v) => (
                <StatusChip key={v} tone="info">
                  <Tag className="size-3" />
                  {v}
                </StatusChip>
              )),
            )}
          </ChildPanel>
          <LegacyPanel origin={legacyOriginFor(data, "calc", f.name, i)} />
        </AccordionCard>
      )}
    />
  );
}

function NotificationsTab({ data }: { data: AppData }) {
  const items = useMemo(() => notificationsFor(data), [data]);
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.notification}
      items={items}
      text={(n) => `${n.event} ${n.workflow} ${n.recipient}`}
      placeholder="Search"
      empty="No notifications found"
      render={(n, i) => (
        <AccordionCard key={i} Icon={Bell} title={n.event} description={`Sent to ${n.recipient} during ${n.workflow}.`} right={<StatusChip tone="info">{n.channel}</StatusChip>}>
          <MetaGrid items={[["Process", n.workflow], ["Sent when", n.event], ["Sent to", n.recipient]]} />
          <ChildPanel title={`${n.channel} message`}>
            <MetaGrid items={[["Subject", `${n.event}: [record reference]`], ["From", `no-reply@${data.id.split("-").slice(0, 2).join("-")}.corp.internal`], ["To", n.recipient]]} />
            <pre style={{ margin: "0.625rem 0 0", padding: "0.625rem", borderRadius: "0.375rem", background: "var(--bgColor10)", border: "1px solid var(--grayColor200)", whiteSpace: "pre-wrap", fontSize: "0.78rem" }}>
              {`Hello [first name],\n\n${n.event} for [record reference] in ${n.workflow}.\nOpen the record: [link]\n\n${data.title}`}
            </pre>
          </ChildPanel>
        </AccordionCard>
      )}
    />
  );
}

const SLA_SEV = { Critical: "error", High: "error", Medium: "warning", Low: "neutral" } as const;

function SlaTab({ data }: { data: AppData }) {
  const items = useMemo(() => slasFor(data), [data]);
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.sla}
      items={items}
      text={(s) => `${s.name} ${s.entity}`}
      placeholder="Search"
      empty="No service targets found"
      render={(s) => (
        <AccordionCard
          key={s.name}
          Icon={Timer}
          title={s.name}
          description={/^\d/.test(s.measure) ? `Each ${s.entity.toLowerCase()} should be completed within ${s.measure}.` : `${s.measure.replace(/\.$/, "")}.`}
          right={
            <>
              <StatusChip tone="success">{s.status}</StatusChip>
              <StatusChip tone={SLA_SEV[s.severity]}>{s.severity}</StatusChip>
            </>
          }
        >
          <ChildPanel title="When the clock runs">
            <div className="vw-flex vw-flex-col" style={{ gap: "0.375rem" }}>
              <div className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
                <StatusChip tone="info">Starts</StatusChip>
                {s.start}
              </div>
              <div className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
                <StatusChip tone="success">Stops</StatusChip>
                {s.stop}
              </div>
            </div>
          </ChildPanel>
          {s.levels.map((l, i) => (
            <ChildPanel key={i} title={`Escalation level ${i + 1}`}>
              <MetaGrid
                items={[
                  ["After", <StatusChip key="a" tone="warning">{l.after}</StatusChip>],
                  ["How", <StatusChip key="c" tone={l.channel === "Email" ? "info" : "purple"}>{l.channel}</StatusChip>],
                  ["When", l.when],
                  ["Recipients", chipRow([...new Set(l.to)].map((t) => <StatusChip key={t} tone="info">{t}</StatusChip>))],
                ]}
              />
            </ChildPanel>
          ))}
        </AccordionCard>
      )}
    />
  );
}

function OpaTab({ data }: { data: AppData }) {
  const items = useMemo(() => opaPoliciesFor(data), [data]);
  const focus = useFocus(data);
  const [view, setView] = useState<"readable" | "rego">("readable");
  return (
    <SearchList
      match={focus?.is.policy}
      items={items}
      text={(p) => `${p.name} ${p.description}`}
      placeholder="Search security policies"
      empty="No policies found"
      actions={
        <Segmented
          items={[
            { key: "readable", label: "Readable" },
            { key: "rego", label: "Rego (OPA)", Icon: Code2 },
          ]}
          active={view}
          onChange={setView}
        />
      }
      render={(p, i) => (
        <AccordionCard key={p.name} Icon={KeyRound} title={p.name} description={p.description} right={<><StatusChip tone="info">OPA</StatusChip><StatusChip tone="success">Enforced</StatusChip></>}>
          {view === "readable" ? (
            <ChildPanel title="What this role may do">
              <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                {p.statements.map((st) => (
                  <div key={st.resource} className="vw-flex vw-items-center flex-wrap" style={{ gap: "0.375rem" }}>
                    <span style={{ width: "11rem", fontWeight: 500 }}>{st.resource}</span>
                    {st.allowed.map((a) => (
                      <StatusChip key={a} tone="success">Can {a}</StatusChip>
                    ))}
                    {st.denied.map((a) => (
                      <StatusChip key={a} tone="neutral">Cannot {a}</StatusChip>
                    ))}
                  </div>
                ))}
              </div>
            </ChildPanel>
          ) : (
            <>
              <MetaGrid items={[["Engine", "Open Policy Agent, Rego v1"], ["Evaluated at", "API gateway, then inside each service"], ["Decision", "allow, plus a reason for every refusal"], ["Default", "Deny"]]} />
              <ChildPanel title="Policy">
                <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                  <div className="vw-flex" style={{ justifyContent: "flex-end" }}>
                    <button type="button" className="nst-btn nst-btn--sm" onClick={() => downloadText(`${fileSlug(p.name)}.rego`, regoFor(data, i))}>
                      Download .rego
                    </button>
                  </div>
                  <CodeBlock label={`${fileSlug(p.name)}.rego`}>{regoFor(data, i)}</CodeBlock>
                </div>
              </ChildPanel>
              <ChildPanel title="Example decision">
                <div className="grid" style={{ gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", gap: "0.625rem" }}>
                  <CodeBlock label="Input">{regoExampleFor(data, i).input}</CodeBlock>
                  <CodeBlock label="Result">{regoExampleFor(data, i).decision}</CodeBlock>
                </div>
              </ChildPanel>
            </>
          )}
        </AccordionCard>
      )}
    />
  );
}

function ConnectorsTab({ data }: { data: AppData }) {
  const items = useMemo(() => connectorsFor(data), [data]);
  // The well-known products this application is connected to.
  const inUse = useMemo(() => [...new Map(items.map((c) => brandFor(c.name)).filter((b): b is Brand => !!b).map((b) => [b.name, b])).values()], [items]);
  const th = { padding: "0.375rem 0.75rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--grayColor600)", textAlign: "left", background: "var(--grayColor50)", borderBottom: "1px solid var(--grayColor200)" } as const;
  const td = { padding: "0.375rem 0.75rem", fontSize: "0.8125rem", borderBottom: "1px solid var(--grayColor100)" } as const;
  const DIR = { Bidirectional: "Two-way", Inbound: "Into this application", Outbound: "Out to the other system" } as Record<string, string>;
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      {inUse.length > 0 && <div className="shrink-0" style={{ padding: "0.75rem 0.75rem 0.625rem", borderBottom: "1px solid var(--grayColor100)" }}>
        <div className="vw-flex vw-items-baseline" style={{ gap: "0.5rem", marginBottom: "0.5rem" }}>
          <span style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--grayColor900)" }}>Systems this application connects to</span>
          <span style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>{inUse.length} {inUse.length === 1 ? "system" : "systems"}, each tested before release</span>
        </div>
        <div className="vw-flex flex-wrap" style={{ gap: "0.375rem" }}>
          {inUse.map((b) => ({ b, on: true })).map(({ b, on }) => (
            <span
              key={b.name}
              title={`${b.name}: ${b.kind}${on ? ", connected" : ", available"}`}
              className="vw-flex vw-items-center"
              style={{ gap: "0.375rem", padding: "0.1875rem 0.5rem 0.1875rem 0.25rem", borderRadius: 999, border: `1px solid ${on ? "var(--grayColor300)" : "var(--grayColor200)"}`, background: on ? "var(--bgColor10)" : "var(--grayColor50)", fontSize: "0.75rem", color: on ? "var(--grayColor900)" : "var(--grayColor600)", opacity: on ? 1 : 0.85 }}
            >
              <BrandMark brand={b} size={18} />
              {b.name}
              {on && <Check className="size-3" style={{ color: "var(--cx-green)" }} />}
            </span>
          ))}
        </div>
      </div>}
    <SearchList
      items={items}
      text={(c) => `${c.name} ${brandFor(c.name)?.name ?? ""} ${c.description}`}
      placeholder="Search integrations"
      empty="No integrations found"
      render={(c, i) => {
        const x = integrationDetailFor(data, c, i);
        return (
          <AccordionCard key={c.name} Icon={Plug} mark={brand(c.name)} title={brandFor(c.name) ? `${c.name} · ${brandFor(c.name)!.name}` : c.name} description={c.description} right={<><StatusChip tone="info">{c.direction}</StatusChip><StatusChip tone="success">Connected</StatusChip></>}>
            <MetaGrid items={[["Data flows", DIR[c.direction] ?? c.direction], ["Connection", x.protocol], ["How often", x.sync], ["Records", x.record]]} />
            <ChildPanel title="Connection">
              <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
                <CodeBlock label="Endpoint">{x.endpoint}</CodeBlock>
                <MetaGrid items={[["Sign-in", x.auth], ["Limits", x.limits]]} />
              </div>
            </ChildPanel>
            <ChildPanel title={`Field mapping (${x.mapping.length} fields)`}>
              <div style={{ border: "1px solid var(--grayColor200)", borderRadius: "0.5rem", overflow: "hidden" }}>
                <table style={{ width: "100%", borderCollapse: "collapse" }}>
                  <thead>
                    <tr>
                      {["In this application", "In " + c.name, "Conversion"].map((h) => (
                        <th key={h} style={th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {x.mapping.map((m) => (
                      <tr key={m.ours}>
                        <td style={{ ...td, fontWeight: 500, color: "var(--grayColor900)" }}>{m.ours}</td>
                        <td style={td}><code style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: "0.75rem" }}>{m.theirs}</code></td>
                        <td style={{ ...td, color: "var(--grayColor600)" }}>{m.transform}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </ChildPanel>
            <ChildPanel title="Sample message">
              <CodeBlock label={x.protocol.startsWith("File") ? "One row, shown as JSON" : "JSON"}>{x.sample}</CodeBlock>
            </ChildPanel>
            <ChildPanel title="When something goes wrong">
              <MetaGrid items={[["Retries", x.retries], ["Failed messages", x.deadLetter], ["Testing", x.testing]]} />
            </ChildPanel>
            <ChildPanel title="Health">
              <MetaGrid items={[["Last sync", x.health.lastSync], ["Volume", x.health.messages], ["Error rate", x.health.errors], ["Speed", x.health.latency]]} />
            </ChildPanel>
            <LegacyPanel origin={legacyOriginFor(data, "integration", c.name, i)} />
          </AccordionCard>
        );
      }}
    />
    </div>
  );
}

const brand = (name: string) => {
  const b = brandFor(name);
  return b ? <BrandMark brand={b} size={22} /> : undefined;
};

export function CreateTabContent({ tab, data, previewUrl, autoStart }: { tab: CreateTabKey; data: AppData; previewUrl: string; autoStart?: boolean }) {
  switch (tab) {
    case "uiux":
      return <UiUxTabInFocus data={data} previewUrl={previewUrl} autoStart={autoStart} />;
    case "data-model":
      return <DataModelTab data={data} />;
    case "workflows":
      return <WorkflowsTab data={data} />;
    case "ctas":
      return <CtasTab data={data} />;
    case "ai-agent":
      return <AiAgentTab data={data} />;
    case "access":
      return <AccessTab data={data} />;
    case "aoa":
      return <AoaTab data={data} />;
    case "rules":
      return <RulesTab data={data} />;
    case "schedulers":
      return <SchedulersTab data={data} />;
    case "formula":
      return <FormulaTab data={data} />;
    case "notifications":
      return <NotificationsTab data={data} />;
    case "sla":
      return <SlaTab data={data} />;
    case "opa":
      return <OpaTab data={data} />;
    case "connectors":
      return <ConnectorsTab data={data} />;
    case "security":
      return <SecurityReports data={data} />;
  }
}

/** The running application, opened on the focus's record and role when one is chosen. */
function UiUxTabInFocus({ data, previewUrl, autoStart }: { data: AppData; previewUrl: string; autoStart?: boolean }) {
  const scope = useContext(ScopeCtx);
  return <UiUxTab key={scope ? `${scope.kind}:${scope.label}` : "all"} data={data} previewUrl={previewUrl} autoStart={autoStart} startPage={scope?.primaryRecord} startRole={scope?.primaryRole} />;
}

/** One line under the tab bar saying, in plain words, what the selected tab holds. */
export function TabGuide({ tab }: { tab: CreateTabKey }) {
  const g = TAB_GUIDE[tab];
  const def = CREATE_TABS.find((t) => t.key === tab);
  if (!g || !def) return null;
  return (
    <div className="vw-flex vw-items-center shrink-0" style={{ gap: "0.5rem", padding: "0.3125rem 1rem", background: "var(--grayColor50)", borderBottom: "1px solid var(--grayColor100)", fontSize: "0.8125rem", color: "var(--grayColor700)" }}>
      <span style={{ fontWeight: 500, color: "var(--grayColor900)" }}>{g.plain}</span>
      <span>{g.about}</span>
      {def.term !== def.label && (
        <span className="vw-chip vw-chip--neutral" style={{ marginLeft: "auto", padding: "0.0625rem 0.5rem", fontSize: "0.6875rem", whiteSpace: "nowrap" }} title="The name this section has in the builder">
          {def.term}
        </span>
      )}
    </div>
  );
}

/** Sections a focus cannot narrow: they describe the application as a whole. */
const WHOLE_ONLY: Partial<Record<CreateTabKey, string>> = {
  access: "Who can do what is shown for the whole application.",
  connectors: "Integrations are shared by the whole application.",
  security: "Security reports cover the whole application.",
};

export function CreateStage({ data, previewUrl, initialTab = "uiux", autoStart }: { data: AppData; previewUrl: string; initialTab?: CreateTabKey; autoStart?: boolean }) {
  const [tab, setTab] = useState<CreateTabKey>(initialTab);
  const [focus, setFocus] = useState<Focus | null>(null);
  const scope = useMemo(() => scopeFor(data, focus), [data, focus]);
  const counts = useMemo(() => (scope ? countsFor(data, scope) : null), [data, scope]);
  return (
    <ScopeCtx.Provider value={scope}>
      <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
        <FocusBar data={data} scope={scope} onFocus={setFocus} />
        <CreateTabs active={tab} onChange={setTab} counts={counts} />
        {scope && WHOLE_ONLY[tab] && (
          <div className="shrink-0" style={{ padding: "0.375rem 1.25rem", borderBottom: "1px solid var(--cx-line)", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
            {WHOLE_ONLY[tab]} The focus on {scope.label} does not narrow it.
          </div>
        )}
        <CreateTabContent key={`${tab}:${scope ? `${scope.kind}:${scope.label}` : ""}`} tab={tab} data={data} previewUrl={previewUrl} autoStart={autoStart} />
      </div>
    </ScopeCtx.Provider>
  );
}
