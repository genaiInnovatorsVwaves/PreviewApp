import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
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
import { DiagramCanvas } from "../builder/ERDiagram";
import { DataDictionary } from "../builder/DataDictionary";
import { BpmnDiagram, BpmnLegend } from "./create/BpmnDiagram";
import { autoBpmn } from "../../data/blueprints/bpmn";
import {
  accessFor,
  areasFor,
  connectorsFor,
  ctasFor,
  formulasFor,
  opaPoliciesFor,
  schedulersFor,
  slasFor,
} from "../../lib/studioData";
import { Segmented, ToolIcon, ListToolbar, ListWell, EmptyState, StatusChip, AccordionCard, SplitList, ChildPanel, MetaGrid, fullscreenStyle } from "./primitives";
import { downloadText, fileSlug } from "../../lib/plain";
import { UiUxTab } from "./create/UiUxTab";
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
            <button type="button" onClick={() => setHighlight((h) => !h)} className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
              Highlight links
              <span style={{ width: "1.875rem", height: "1.0625rem", borderRadius: "999px", padding: "2px", background: highlight ? "var(--accentColor500)" : "var(--grayColor300)", transition: "background 150ms" }}>
                <span style={{ display: "block", width: "0.8125rem", height: "0.8125rem", borderRadius: "50%", background: "var(--bgColor10)", transform: highlight ? "translateX(0.8125rem)" : "none", transition: "transform 150ms" }} />
              </span>
            </button>
            <span style={{ margin: "0 0.25rem", color: "var(--grayColor600)" }}>({zoom}%)</span>
            <ToolIcon Icon={Minus} title="Zoom out" onClick={() => setZoom((z) => Math.max(40, z - 10))} />
            <ToolIcon Icon={Plus} title="Zoom in" onClick={() => setZoom((z) => Math.min(160, z + 10))} />
            <ToolIcon Icon={Maximize} title="Reset zoom" onClick={() => setZoom(88)} />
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
              <span style={{ width: "1.75rem", borderTop: "1.5px solid var(--grayColor500)" }} />
              Many records link to one
            </span>
            <span className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
              <span style={{ width: "1.75rem", borderTop: "1.5px dashed var(--grayColor500)" }} />
              One record links to one
            </span>
          </div>
          <DiagramCanvas data={data} zoom={zoom / 100} light highlight={highlight} />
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
              <button type="button" title="Open the diagram full size" onClick={() => setDiagram(i)} className="cx-btn is-sm">
                Diagram
              </button>
            }
          >
            <MetaGrid items={[["Automation", w.level], ["Roles involved", String(w.personas)], ["Target time", w.sla], ["Steps", String(w.steps.length)]]} />
            <div className="grid" style={{ gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <ChildPanel title="What starts it" Icon={Zap} tone="warning">
                <div>{w.trigger}</div>
              </ChildPanel>
              <ChildPanel title="Target time" Icon={Timer} tone="info">
                {w.sla}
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
          <div className="vw-flex vw-flex-col" style={{ width: "100%", height: "100%", borderRadius: "0.75rem", background: "var(--bgColor10)", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div className="vw-flex vw-items-center" style={{ gap: "1rem", padding: "0.875rem 1.25rem", borderBottom: "1px solid var(--grayColor200)" }}>
              <div style={{ marginRight: "auto" }}>
                <div style={{ fontSize: "1rem", fontWeight: 500 }}>{wfs[diagram].title}</div>
                <div style={{ fontSize: "0.8125rem", color: "var(--grayColor600)" }}>{wfs[diagram].description}</div>
              </div>
              <button type="button" className="nst-btn" onClick={() => setDiagram(null)}>
                Close
              </button>
            </div>
            <div className="flex-1 overflow-auto" style={{ padding: "1.25rem" }}>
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
      render={(c) => (
        <AccordionCard
          key={c.title}
          Icon={Zap}
          title={c.title}
          description={c.description}
          right={
            <>
              {c.approved ? <StatusChip tone="success">Approved</StatusChip> : <StatusChip tone="warning">Draft</StatusChip>}
            </>
          }
        >
          <MetaGrid items={[["Area", c.module], ["Type", c.kind]]} />
          <ChildPanel title="Screens">{chipRow(c.screens.map((s) => <StatusChip key={s} tone="info">{s}</StatusChip>))}</ChildPanel>
        </AccordionCard>
      )}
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
  { key: "apis", label: "Services", Icon: Webhook, color: "var(--vw-color-slate-600)", bg: "var(--vw-color-slate-50)" },
] as const;

function AccessTab({ data }: { data: AppData }) {
  const a = useMemo(() => accessFor(data), [data]);
  const cols: Record<(typeof ACCESS_COLS)[number]["key"], { title: string; sub?: string }[]> = {
    users: a.users.map((u) => ({ title: u.name, sub: u.login })),
    profiles: a.profiles.map((p) => ({ title: p.name, sub: p.code })),
    groups: a.groups.map((g) => ({ title: g })),
    ui: a.uiPermissions.map((u) => ({ title: u.module, sub: u.action })),
    apis: a.apis.map((x) => ({ title: x.method, sub: x.path })),
  };
  const totals = { users: a.totals.users, profiles: a.totals.profiles, groups: a.totals.groups, ui: a.totals.ui, apis: a.totals.apis };
  return (
    <div className="flex-1 overflow-y-auto" style={{ padding: "1rem 1.25rem" }}>
      <div className="grid" style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: "0.625rem" }}>
        {ACCESS_COLS.map((c) => (
          <div key={c.key} style={{ padding: "0.625rem 0.75rem", borderRadius: "0.625rem", border: "1px solid var(--grayColor200)", background: c.bg }}>
            <div style={{ fontSize: "1.375rem", fontWeight: 600, color: c.color, lineHeight: 1.2 }}>{totals[c.key]}</div>
            <div className="vw-flex vw-items-center" style={{ gap: "0.375rem", fontSize: "0.8125rem", color: "var(--grayColor700)" }}>
              <c.Icon className="size-3.5" style={{ color: c.color }} />
              {c.label}
            </div>
          </div>
        ))}
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))", gap: "0.625rem", marginTop: "0.625rem", padding: "0.625rem", borderRadius: "0.75rem", border: "1px solid var(--grayColor200)" }}>
        {ACCESS_COLS.map((c) => (
          <div key={c.key} className="vw-flex vw-flex-col" style={{ gap: "0.5rem", minWidth: 0 }}>
            {cols[c.key].map((it, i) => (
              <div key={i} style={{ padding: "0.5rem 0.75rem", borderRadius: "0.5rem", border: "1px solid var(--grayColor200)", borderLeft: `3px solid ${c.color}`, background: "var(--bgColor10)", minWidth: 0 }}>
                <div className="truncate" style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--grayColor900)" }}>{it.title}</div>
                {it.sub && <div className="truncate" style={{ fontSize: "0.75rem", color: "var(--grayColor500)" }}>{it.sub}</div>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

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
    [acc.totals.ui, "Screen permissions"],
    [acc.totals.apis, "Services"],
  ];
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
        rows={rows.map(({ ar, i }) => ({
          id: i,
          node: (
          <AccordionCard
            Icon={ShieldCheck}
            title={ar.name}
            description={ar.description}
            right={
              <>
                {ar.rule ? (
                  <span className="vw-flex vw-items-center" style={{ gap: "0.25rem", padding: "0.125rem 0.5rem", borderRadius: "var(--vw-radius-full)", background: "var(--grayColor100)", fontSize: "0.75rem", color: "var(--grayColor800)" }}>
                    <FunnelIcon className="size-3" />
                    {ar.rule}
                  </span>
                ) : (
                  <StatusChip tone="neutral">Sees all records</StatusChip>
                )}
                <StatusChip tone="success">Active</StatusChip>
              </>
            }
          >
            <MetaGrid items={[["Roles", ar.profiles.join(", ")], ["People", String(ar.users)], ["Areas covered", String(ar.modules.length)]]} />
            <ChildPanel title={`Areas covered (${ar.modules.length})`}>{chipRow(ar.modules.map((m) => <StatusChip key={m} tone="info">{m}</StatusChip>))}</ChildPanel>
          </AccordionCard>
          ),
        }))}
      />}
    </div>
  );
}

const SEV_TONE = { Critical: "error", High: "error", Medium: "warning", Low: "neutral" } as const;

function RulesTab({ data }: { data: AppData }) {
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.rule}
      items={data.createData.businessRules}
      text={(r) => `${r.name} ${r.trigger}`}
      placeholder="Search rules"
      empty="No rules found"
      render={(r) => (
        <AccordionCard key={r.name} Icon={Settings2} title={r.name} description={r.trigger} right={<StatusChip tone={SEV_TONE[r.severity]}>{r.severity}</StatusChip>}>
          <MetaGrid items={[["Applies to", r.entity], ["Checked when", r.trigger]]} />
          <ChildPanel title="The rule">
            <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
              <div className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                <StatusChip tone="info">IF</StatusChip>
                <span>{r.condition}</span>
              </div>
              <div className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                <StatusChip tone="success">THEN</StatusChip>
                <span>{r.enforcement}</span>
              </div>
            </div>
          </ChildPanel>
        </AccordionCard>
      )}
    />
  );
}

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
      render={(s) => (
        <AccordionCard key={s.name} Icon={Activity} title={s.name} description={s.does} right={<StatusChip tone="info">{s.frequency}</StatusChip>}>
          <MetaGrid items={[["Runs", s.frequency], ["Time zone", s.timeZone], ["Last run", s.lastRun], ["Status", <StatusChip key="s" tone="success">Active</StatusChip>]]} />
          {s.notify && (
            <ChildPanel title="Who is told">
              <MetaGrid items={[["When", s.notify.condition], ["How", s.notify.channel], ["Who", chipRow([...new Set(s.notify.recipients)].map((r) => <StatusChip key={r} tone="info">{r}</StatusChip>))]]} />
            </ChildPanel>
          )}
        </AccordionCard>
      )}
    />
  );
}

function FormulaTab({ data }: { data: AppData }) {
  const items = useMemo(() => formulasFor(data), [data]);
  const focus = useFocus(data);
  return (
    <SearchList
      match={focus?.is.formula}
      items={items}
      text={(f) => `${f.name} ${f.description}`}
      placeholder="Search calculations"
      empty="No calculations found"
      render={(f) => (
        <AccordionCard key={f.name} Icon={Sigma} title={f.name} description={f.description} right={<StatusChip tone="purple">{f.category}</StatusChip>}>
          <ChildPanel title="How it is worked out" Icon={Code2}>
            <span>{f.expression}</span>
          </ChildPanel>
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
            <MetaGrid items={[["Subject", `${n.event}: [record reference]`], ["From", "no-reply@visionwaves.com"], ["To", n.recipient]]} />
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
          description={`Each ${s.entity.toLowerCase()} should be completed within ${s.measure}.`}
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
  return (
    <SearchList
      match={focus?.is.policy}
      items={items}
      text={(p) => `${p.name} ${p.description}`}
      placeholder="Search security policies"
      empty="No policies found"
      render={(p) => (
        <AccordionCard key={p.name} Icon={KeyRound} title={p.name} description={p.description} right={<StatusChip tone="success">Enforced</StatusChip>}>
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
        </AccordionCard>
      )}
    />
  );
}

function ConnectorsTab({ data }: { data: AppData }) {
  const items = useMemo(() => connectorsFor(data), [data]);
  return (
    <SearchList
      items={items}
      text={(c) => `${c.name} ${c.description}`}
      placeholder="Search"
      empty="No integrations found"
      render={(c) => (
        <AccordionCard key={c.name} Icon={Plug} title={c.name} description={c.description} right={<StatusChip tone="info">{c.direction}</StatusChip>}>
          <MetaGrid items={[["Data flows", c.direction], ["Sign-in", "Secure service account"], ["If it fails", "Retries 3 times, then alerts the owner"], ["Status", <StatusChip key="s" tone="success">Connected</StatusChip>]]} />
        </AccordionCard>
      )}
    />
  );
}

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
