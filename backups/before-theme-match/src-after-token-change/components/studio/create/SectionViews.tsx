import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, ArrowLeft, ArrowLeftRight, Bell, Bot, Check, Eye, Filter, Globe, Mail, MessageSquare, Pencil, Plus, Trash2, Ticket, Zap, LayoutList, UserCheck, Search, Maximize2, Minimize2, Clock } from "lucide-react";
import type { AppData } from "../../../data/types";
import { autoBpmn } from "../../../data/blueprints/bpmn";
import { BpmnDiagram, BpmnLegend } from "./BpmnDiagram";
import { accessFor, areasFor, connectorsFor, ctasFor, formulasFor, schedulersFor, slasFor } from "../../../lib/studioData";

/**
 * The Create sections, each drawn in the form that suits what it holds: a process as its diagram,
 * access as a grid of who may do what, timed things on a time line, connections as a map. The
 * words that used to sit in expandable lists are still here, attached to the picture they explain.
 */

const cap: CSSProperties = { fontSize: "0.6875rem", fontWeight: 500, color: "var(--cx-text-3)" };
const SEV_COLOR = { Critical: "var(--cx-red)", High: "var(--cx-amber)", Medium: "var(--cx-blue)", Low: "var(--cx-text-3)" } as const;

function initials(name: string) {
  return name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
}

function Avatar({ name, tone = "brand" }: { name: string; tone?: "brand" | "plain" }) {
  return (
    <span title={name} className="shrink-0" style={{ display: "grid", placeItems: "center", width: "1.5rem", height: "1.5rem", borderRadius: 999, fontSize: "0.625rem", fontWeight: 600, background: tone === "brand" ? "var(--cx-brand-soft)" : "var(--cx-canvas)", color: tone === "brand" ? "var(--cx-brand-text)" : "var(--cx-text-2)", border: "1px solid var(--cx-surface)" }}>
      {initials(name)}
    </span>
  );
}

/** A list of things on the left, the selected one drawn on the right. */
function Split({ list, children, width = "16.5rem" }: { list: ReactNode; children: ReactNode; width?: string }) {
  return (
    <div className="vw-flex flex-1" style={{ minHeight: 0 }}>
      <div className="sv-list shrink-0" style={{ width }}>{list}</div>
      <div className="vw-flex vw-flex-col flex-1" style={{ minWidth: 0, minHeight: 0, background: "var(--cx-canvas)" }}>{children}</div>
    </div>
  );
}

function Row({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`sv-row${on ? " is-on" : ""}`}>
      {children}
    </button>
  );
}

function ListHead({ children }: { children: ReactNode }) {
  return <div style={{ ...cap, padding: "0.5rem 0.75rem 0.25rem" }}>{children}</div>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={cap}>{label}</div>
      <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", fontWeight: 500, lineHeight: 1.35, color: "var(--cx-text)" }}>{children}</div>
    </div>
  );
}

function Seg<K extends string>({ items, active, onChange }: { items: { key: K; label: string; count?: number }[]; active: K; onChange: (k: K) => void }) {
  return (
    <div className="cx-seg">
      {items.map((it) => (
        <button key={it.key} type="button" className={it.key === active ? "is-on" : ""} onClick={() => onChange(it.key)}>
          {it.label}
          {it.count !== undefined && <span className="cx-seg-count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

function Bar({ children }: { children: ReactNode }) {
  return (
    <div className="vw-flex vw-items-center shrink-0" style={{ gap: "0.75rem", padding: "0.5rem 1rem", borderBottom: "1px solid var(--cx-line)", background: "var(--cx-surface)", minHeight: "2.75rem" }}>
      {children}
    </div>
  );
}

function Find({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="cx-search" style={{ marginLeft: "auto", width: "14rem" }}>
      <Search className="size-4" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

// ---------------------------------------------------------------- Workflows

export function WorkflowsView({ data }: { data: AppData }) {
  const wfs = data.createData.workflows;
  const [sel, setSel] = useState(0);
  const [view, setView] = useState<"diagram" | "steps" | "rules">("diagram");
  const [full, setFull] = useState(false);
  const w = wfs[Math.min(sel, wfs.length - 1)];
  const flow = useMemo(() => w.bpmn ?? autoBpmn(w), [w]);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full]);
  const auto = w.steps.filter((s) => s.actor === "System").length;
  const actors = [...new Set(w.steps.map((s) => s.actor).filter((a) => a !== "System"))];

  return (
    <Split
      width="14.5rem"
      list={
        <>
          <ListHead>{wfs.length} workflows</ListHead>
          {wfs.map((x, i) => (
            <Row key={x.title} on={i === sel} onClick={() => setSel(i)}>
              <span className="sv-row-title">{x.title}</span>
              <span className="vw-flex vw-items-center" style={{ gap: "0.5rem", marginTop: "0.3125rem" }}>
                <span className="vw-flex" style={{ gap: 2 }} title={`${x.steps.length} steps: filled ones run automatically`}>
                  {x.steps.slice(0, 12).map((s, k) => (
                    <span key={k} style={{ width: 7, height: 7, borderRadius: s.type === "decision" ? 0 : 2, transform: s.type === "decision" ? "rotate(45deg) scale(0.8)" : undefined, background: s.actor === "System" ? "var(--cx-brand)" : "transparent", border: `1.5px solid ${s.type === "decision" ? "var(--cx-amber)" : s.actor === "System" ? "var(--cx-brand)" : "var(--cx-line-strong)"}` }} />
                  ))}
                </span>
                <span className="cx-num" style={{ marginLeft: "auto", fontSize: "0.6875rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{x.steps.length} steps</span>
              </span>
            </Row>
          ))}
        </>
      }
    >
      <div className="shrink-0" style={{ padding: "0.75rem 1rem 0.625rem", background: "var(--cx-surface)", borderBottom: "1px solid var(--cx-line)" }}>
        <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--cx-text)" }}>{w.title}</div>
        <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{w.description}</div>
        <div className="grid ov-hide-short" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1.4fr) minmax(0,1fr) minmax(0,1.1fr)", gap: "1.25rem", marginTop: "0.625rem" }}>
          <Fact label="Starts when">{w.trigger}</Fact>
          <Fact label="Target time">{w.sla}</Fact>
          <Fact label="People involved">
            <span className="vw-flex vw-items-center" style={{ gap: "0.375rem" }}>
              <span className="vw-flex">{actors.slice(0, 5).map((a, i) => <span key={a} style={{ marginLeft: i ? -6 : 0 }}><Avatar name={a} /></span>)}</span>
              {actors.length} {actors.length === 1 ? "role" : "roles"}
            </span>
          </Fact>
          <Fact label="Done automatically">
            <span className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
              <span style={{ flex: 1, maxWidth: "5rem", height: 5, borderRadius: 999, background: "var(--cx-line)", overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${(auto / Math.max(w.steps.length, 1)) * 100}%`, background: "var(--cx-brand)" }} />
              </span>
              <span className="cx-num">{auto} of {w.steps.length} steps</span>
            </span>
          </Fact>
        </div>
      </div>
      <div className="vw-flex vw-items-center shrink-0" style={{ gap: "0.75rem", padding: "0.5rem 1rem" }}>
        <Seg items={[{ key: "diagram", label: "Diagram" }, { key: "steps", label: "Steps", count: w.steps.length }, { key: "rules", label: "Rules", count: w.rules.length }]} active={view} onChange={setView} />
        {view === "diagram" && (
          <button type="button" className="cx-btn is-sm" style={{ marginLeft: "auto" }} onClick={() => setFull(true)}>
            <Maximize2 className="size-3.5" />
            Full size
          </button>
        )}
      </div>
      {view === "diagram" && (
        <>
          <div className="flex-1 overflow-auto" style={{ minHeight: 0, margin: "0 1rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
            <div style={{ width: "max-content", padding: "0.75rem" }}>
              <BpmnDiagram flow={flow} zoom={0.72} />
            </div>
          </div>
          {full && (
            <div className="vw-flex vw-flex-col" style={{ position: "fixed", inset: 0, zIndex: 60, background: "var(--cx-surface)" }}>
              <div className="vw-flex vw-items-center shrink-0" style={{ gap: "1rem", padding: "0.625rem 1rem", borderBottom: "1px solid var(--cx-line)" }}>
                <span style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{w.title}</span>
                <span style={{ flex: 1 }}><BpmnLegend /></span>
                <button type="button" className="cx-btn is-sm" onClick={() => setFull(false)} title="Return to the workspace (Esc)">
                  <Minimize2 className="size-3.5" />
                  Exit full size
                </button>
              </div>
              <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
                <BpmnDiagram flow={flow} zoom={1} />
              </div>
            </div>
          )}
          <div className="shrink-0" style={{ padding: "0.5rem 1rem 0.625rem" }}>
            <BpmnLegend />
          </div>
        </>
      )}
      {view === "steps" && (
        <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "0 1rem 1rem" }}>
          <div style={{ position: "relative", paddingLeft: "0.25rem" }}>
            {w.steps.map((s, i) => {
              const sys = s.actor === "System";
              return (
                <div key={i} className="vw-flex" style={{ gap: "0.75rem", alignItems: "stretch" }}>
                  <div className="vw-flex vw-flex-col vw-items-center shrink-0" style={{ width: "1.5rem" }}>
                    <span className="cx-num" style={{ display: "grid", placeItems: "center", width: "1.5rem", height: "1.5rem", borderRadius: s.type === "decision" ? 4 : 999, fontSize: "0.6875rem", fontWeight: 600, background: sys ? "var(--cx-brand)" : "var(--cx-surface)", color: sys ? "#fff" : "var(--cx-text-2)", border: `1.5px solid ${s.type === "decision" ? "var(--cx-amber)" : sys ? "var(--cx-brand)" : "var(--cx-line-strong)"}` }}>{i + 1}</span>
                    {i < w.steps.length - 1 && <span style={{ flex: 1, width: 1.5, background: "var(--cx-line-strong)" }} />}
                  </div>
                  <div className="vw-flex vw-items-center" style={{ flex: 1, gap: "0.75rem", marginBottom: "0.375rem", padding: "0.4375rem 0.75rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
                    <span style={{ flex: 1, fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text)" }}>{s.label}</span>
                    {s.type === "decision" && <span style={{ fontSize: "0.75rem", color: "var(--cx-amber)", fontWeight: 500 }}>Decision</span>}
                    <span className="vw-flex vw-items-center" style={{ gap: "0.375rem", fontSize: "0.75rem", color: "var(--cx-text-2)", whiteSpace: "nowrap" }}>
                      {sys ? <Zap className="size-3.5" style={{ color: "var(--cx-brand)" }} /> : <Avatar name={s.actor} tone="plain" />}
                      {sys ? "Automatic" : s.actor}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {view === "rules" && (
        <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "0 1rem 1rem" }}>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(18rem, 1fr))", gap: "0.5rem" }}>
            {w.rules.map((r, i) => (
              <div key={r} className="vw-flex" style={{ gap: "0.625rem", padding: "0.625rem 0.75rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
                <span className="cx-num shrink-0" style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--cx-brand)" }}>{String(i + 1).padStart(2, "0")}</span>
                <span style={{ fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text)" }}>{r}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Split>
  );
}

// ---------------------------------------------------------------- Actions

export function ActionsView({ data }: { data: AppData }) {
  const ctas = useMemo(() => ctasFor(data), [data]);
  const areas = useMemo(() => {
    const m = new Map<string, typeof ctas>();
    for (const c of ctas) m.set(c.module, [...(m.get(c.module) ?? []), c]);
    return [...m.entries()].map(([name, items]) => ({ name, items, process: items.every((c) => c.kind === "Wizard") }));
  }, [ctas]);
  const [kind, setKind] = useState<"records" | "processes">("records");
  const [q, setQ] = useState("");
  const short = (t: string) => t.slice(t.indexOf(": ") + 2);
  const records = areas.filter((x) => !x.process);
  const processes = areas.filter((x) => x.process);
  const shown = (kind === "records" ? records : processes).filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase()));
  const drafts = ctas.filter((c) => !c.approved).length;

  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <Bar>
        <Seg items={[{ key: "records", label: "On records", count: records.reduce((n, x) => n + x.items.length, 0) }, { key: "processes", label: "In processes", count: processes.reduce((n, x) => n + x.items.length, 0) }]} active={kind} onChange={setKind} />
        <span className="vw-flex vw-items-center ov-hide-short" style={{ gap: "0.875rem", fontSize: "0.75rem", color: "var(--cx-text-2)" }}>
          <span className="vw-flex vw-items-center" style={{ gap: "0.3125rem" }}><span style={{ width: 14, borderTop: "1.5px solid var(--cx-brand)" }} />Approved</span>
          <span className="vw-flex vw-items-center" style={{ gap: "0.3125rem" }}><span style={{ width: 14, borderTop: "1.5px dashed var(--cx-amber)" }} />Draft ({drafts})</span>
        </span>
        <Find value={q} onChange={setQ} placeholder={kind === "records" ? "Search records" : "Search processes"} />
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        {shown.length === 0 && <div style={{ padding: "2rem", textAlign: "center", fontSize: "0.875rem", color: "var(--cx-text-3)" }}>Nothing matches.</div>}
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(23rem, 1fr))", gap: "0.75rem" }}>
          {shown.map((a) => {
            const adds = a.items.filter((c) => c.kind === "Create");
            const boards = a.items.filter((c) => c.kind === "Board");
            const moves = a.items.filter((c) => c.kind === "Action").map((c) => ({ c, m: /Move from (.+) to (.+)$/.exec(short(c.title)) }));
            const tasks = a.items.filter((c) => c.kind === "Wizard");
            return (
              <div key={a.name} style={{ borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", overflow: "hidden" }}>
                <div className="vw-flex vw-items-center" style={{ gap: "0.375rem", padding: "0.4375rem 0.75rem", borderBottom: "1px solid var(--cx-line)", background: "var(--cx-sunken)" }}>
                  {[0, 1, 2].map((d) => <span key={d} style={{ width: 6, height: 6, borderRadius: 999, background: "var(--cx-line-strong)" }} />)}
                  <span style={{ flex: 1, marginLeft: "0.375rem", fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text)" }}>{a.name}</span>
                  <span className="cx-num" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{a.items.length} actions</span>
                </div>
                <div className="vw-flex vw-flex-col" style={{ gap: "0.625rem", padding: "0.75rem" }}>
                  {(adds.length > 0 || boards.length > 0) && (
                    <div className="vw-flex flex-wrap" style={{ gap: "0.5rem" }}>
                      {adds.map((c) => (
                        <span key={c.title} className="cx-btn is-primary is-sm" style={{ pointerEvents: "auto", cursor: "default" }} title={c.description}>
                          <Plus className="size-3.5" />
                          {short(c.title)}
                        </span>
                      ))}
                      {boards.map((c) => (
                        <span key={c.title} className="cx-btn is-sm" style={{ cursor: "default" }} title={c.description}>
                          <LayoutList className="size-3.5" />
                          {short(c.title)}
                        </span>
                      ))}
                    </div>
                  )}
                  {moves.length > 0 && (
                    <div>
                      <div style={cap}>Status changes</div>
                      <div className="vw-flex vw-items-center flex-wrap" style={{ gap: "0.25rem 0", marginTop: "0.3125rem" }}>
                        {moves.map(({ c, m }, i) => (
                          <span key={c.title} className="vw-flex vw-items-center" title={`${c.description} ${c.approved ? "Approved." : "Still a draft."}`}>
                            {(i === 0 || moves[i - 1].m?.[2] !== m?.[1]) && <span className="sv-state" style={{ marginLeft: i ? "0.5rem" : 0 }}>{m?.[1]}</span>}
                            <span className="vw-flex vw-items-center" style={{ color: c.approved ? "var(--cx-brand)" : "var(--cx-amber)" }}>
                              <span style={{ width: "1rem", borderTop: `1.5px ${c.approved ? "solid" : "dashed"} currentColor` }} />
                              <ArrowRight className="size-3.5" style={{ marginLeft: -5 }} />
                            </span>
                            <span className="sv-state is-to">{m?.[2]}</span>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {tasks.map((c) => (
                    <div key={c.title} className="vw-flex vw-items-center" style={{ gap: "0.625rem" }} title={c.description}>
                      <span className="cx-btn is-primary is-sm" style={{ cursor: "default" }}>
                        <UserCheck className="size-3.5" />
                        {short(c.title)}
                      </span>
                      <span style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>done by {c.description.split(" completes ")[0]}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Assistants

export function AssistantsView({ data }: { data: AppData }) {
  const list = data.createData.aiAgents;
  const [sel, setSel] = useState(0);
  const a = list[Math.min(sel, list.length - 1)];
  if (!a) return <div style={{ padding: "2rem", color: "var(--cx-text-3)", fontSize: "0.875rem" }}>No assistants in this application.</div>;
  const io = (items: { name: string; description: string }[]) => (
    <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem", flex: 1, minWidth: 0 }}>
      {items.map((x) => (
        <div key={x.name} style={{ padding: "0.5rem 0.75rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
          <div style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text)" }}>{x.name}</div>
          <div style={{ fontSize: "0.75rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{x.description}</div>
        </div>
      ))}
    </div>
  );
  const link = <span className="shrink-0 vw-flex vw-items-center" style={{ alignSelf: "center", color: "var(--cx-line-strong)" }}><span style={{ width: "1.25rem", borderTop: "1.5px solid currentColor" }} /><ArrowRight className="size-4" style={{ marginLeft: -4, color: "var(--cx-text-3)" }} /></span>;
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <div className="vw-flex flex-wrap shrink-0" style={{ gap: "0.375rem", padding: "0.5rem 1rem", background: "var(--cx-surface)", borderBottom: "1px solid var(--cx-line)" }}>
        {list.map((x, i) => (
          <button key={x.name} type="button" onClick={() => setSel(i)} className="vw-flex vw-items-center" style={{ gap: "0.375rem", padding: "0.3125rem 0.75rem", borderRadius: 999, fontSize: "0.8125rem", fontWeight: i === sel ? 600 : 500, border: `1px solid ${i === sel ? "var(--cx-brand-line)" : "var(--cx-line)"}`, background: i === sel ? "var(--cx-brand-soft)" : "var(--cx-surface)", color: i === sel ? "var(--cx-brand-text)" : "var(--cx-text-2)" }}>
            <Bot className="size-3.5" />
            {x.name}
          </button>
        ))}
      </div>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        <div style={{ fontSize: "0.875rem", lineHeight: 1.45, color: "var(--cx-text)", marginBottom: "0.625rem" }}>{a.description}.</div>
        <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", marginBottom: "0.875rem", padding: "0.4375rem 0.75rem", width: "fit-content", maxWidth: "100%", borderRadius: 999, background: "var(--cx-amber-soft)", color: "var(--cx-amber)", fontSize: "0.8125rem" }}>
          <Zap className="size-3.5 shrink-0" />
          <span><b style={{ fontWeight: 600 }}>Runs when</b> {a.trigger.replace(/^runs when\s+/i, "").replace(/^\w/, (ch) => ch.toLowerCase())}</span>
        </div>
        <div className="vw-flex" style={{ gap: "0.5rem", alignItems: "stretch" }}>
          <div className="vw-flex vw-flex-col" style={{ flex: 1, minWidth: 0, gap: "0.375rem" }}>
            <div style={cap}>Reads</div>
            {io(a.inputs)}
          </div>
          {link}
          <div className="vw-flex vw-flex-col vw-items-center vw-justify-center shrink-0" style={{ alignSelf: "center", width: "8.5rem", padding: "0.875rem 0.5rem", borderRadius: "var(--cx-r-lg)", background: "var(--cx-brand)", color: "#fff", textAlign: "center", gap: "0.375rem" }}>
            <Bot className="size-5" />
            <span style={{ fontSize: "0.75rem", fontWeight: 600, lineHeight: 1.3 }}>{a.name}</span>
          </div>
          {link}
          <div className="vw-flex vw-flex-col" style={{ flex: 1, minWidth: 0, gap: "0.375rem" }}>
            <div style={cap}>Produces</div>
            {io(a.outputs)}
          </div>
          {link}
          <div className="vw-flex vw-flex-col vw-items-center vw-justify-center shrink-0" style={{ alignSelf: "center", width: "7rem", padding: "0.75rem 0.5rem", borderRadius: "var(--cx-r-lg)", border: "1.5px dashed var(--cx-green)", background: "var(--cx-green-soft)", color: "var(--cx-green)", textAlign: "center", gap: "0.375rem" }}>
            <UserCheck className="size-5" />
            <span style={{ fontSize: "0.75rem", fontWeight: 600, lineHeight: 1.3 }}>A person confirms before it is saved</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Access

const PERMS = [
  { key: "read", label: "View", Icon: Eye },
  { key: "create", label: "Create", Icon: Plus },
  { key: "update", label: "Edit", Icon: Pencil },
  { key: "delete", label: "Delete", Icon: Trash2 },
  { key: "approve", label: "Approve", Icon: Check },
] as const;

function PermLegend() {
  return (
    <span className="vw-flex vw-items-center" style={{ gap: "0.875rem", fontSize: "0.75rem", color: "var(--cx-text-2)" }}>
      {PERMS.map((p) => (
        <span key={p.key} className="vw-flex vw-items-center" style={{ gap: "0.25rem" }}>
          <p.Icon className="size-3.5" style={{ color: "var(--cx-brand)" }} />
          {p.label}
        </span>
      ))}
    </span>
  );
}

export function AccessView({ data }: { data: AppData }) {
  const roles = data.createData.accessRoles;
  const board = useMemo(() => accessFor(data), [data]);
  const [sel, setSel] = useState(0);
  const r = roles[Math.min(sel, roles.length - 1)];
  const people = board.users.filter((u) => u.login === r.name);
  const granted = r.permissions.reduce((n, p) => n + PERMS.filter((k) => p[k.key]).length, 0);
  return (
    <Split
      list={
        <>
          <ListHead>{roles.length} roles</ListHead>
          {roles.map((x, i) => {
            const mine = board.users.filter((u) => u.login === x.name);
            return (
              <Row key={x.name} on={i === sel} onClick={() => setSel(i)}>
                <span className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
                  <span className="sv-row-title" style={{ flex: 1 }}>{x.name}</span>
                  <span className="vw-flex">{mine.map((u, k) => <span key={u.name} style={{ marginLeft: k ? -6 : 0 }}><Avatar name={u.name} tone={i === sel ? "brand" : "plain"} /></span>)}</span>
                </span>
              </Row>
            );
          })}
        </>
      }
    >
      <div className="shrink-0" style={{ padding: "0.75rem 1rem", background: "var(--cx-surface)", borderBottom: "1px solid var(--cx-line)" }}>
        <div className="vw-flex vw-items-start" style={{ gap: "1.5rem" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{r.name}</div>
            <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{r.description}</div>
          </div>
          <div className="vw-flex shrink-0" style={{ gap: "0.375rem" }}>
            {people.map((u) => (
              <span key={u.name} className="vw-flex vw-items-center" style={{ gap: "0.375rem", padding: "0.1875rem 0.625rem 0.1875rem 0.1875rem", borderRadius: 999, border: "1px solid var(--cx-line)", fontSize: "0.75rem", color: "var(--cx-text-2)", whiteSpace: "nowrap" }}>
                <Avatar name={u.name} />
                {u.name}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="vw-flex vw-items-center shrink-0" style={{ gap: "1rem", padding: "0.5rem 1rem" }}>
        <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>
          <b className="cx-num" style={{ color: "var(--cx-text)", fontWeight: 600 }}>{granted}</b> of {r.permissions.length * PERMS.length} permissions granted
        </span>
        <span style={{ marginLeft: "auto" }}><PermLegend /></span>
      </div>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "0 1rem 1rem" }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(11.5rem, 1fr))", gap: "0.5rem" }}>
          {r.permissions.map((p) => {
            const n = PERMS.filter((k) => p[k.key]).length;
            return (
              <div key={p.resource} style={{ padding: "0.5rem 0.625rem 0.5625rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", opacity: n ? 1 : 0.6 }}>
                <div style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text)" }}>{p.resource}</div>
                <div className="vw-flex" style={{ gap: "0.25rem", marginTop: "0.375rem" }}>
                  {PERMS.map((k) => (
                    <span key={k.key} title={`${p[k.key] ? "Can" : "Cannot"} ${k.label.toLowerCase()}`} style={{ display: "grid", placeItems: "center", width: "1.5rem", height: "1.5rem", borderRadius: 5, background: p[k.key] ? "var(--cx-brand-soft)" : "transparent", border: `1px solid ${p[k.key] ? "var(--cx-brand-line)" : "var(--cx-line)"}`, color: p[k.key] ? "var(--cx-brand)" : "var(--cx-line-strong)" }}>
                      <k.Icon className="size-3.5" />
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Split>
  );
}

// ---------------------------------------------------------------- Security policies (the whole grid)

export function PoliciesView({ data }: { data: AppData }) {
  const roles = data.createData.accessRoles;
  const resources = useMemo(() => [...new Set(roles.flatMap((r) => r.permissions.map((p) => p.resource)))], [roles]);
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <Bar>
        <span className="vw-flex vw-items-center" style={{ gap: "0.375rem", fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-green)" }}>
          <Check className="size-4" />
          {roles.length} policies enforced on every request
        </span>
        <span style={{ marginLeft: "auto", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>Each cell, left to right:</span>
        <PermLegend />
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0 }}>
        <table className="sv-matrix">
          <thead>
            <tr>
              <th style={{ textAlign: "left" }}>Record</th>
              {roles.map((r) => <th key={r.name}>{r.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {resources.map((res) => (
              <tr key={res}>
                <td style={{ fontWeight: 500, color: "var(--cx-text)", whiteSpace: "nowrap" }}>{res}</td>
                {roles.map((r) => {
                  const p = r.permissions.find((x) => x.resource === res);
                  const can = PERMS.filter((k) => p?.[k.key]).map((k) => k.label.toLowerCase());
                  return (
                    <td key={r.name} title={can.length ? `${r.name} can ${can.join(", ")} ${res.toLowerCase()}` : `${r.name} has no access to ${res.toLowerCase()}`}>
                      <span className="vw-flex vw-justify-center" style={{ gap: 3 }}>
                        {PERMS.map((k) => (
                          <span key={k.key} style={{ width: 9, height: 9, borderRadius: 2, background: p?.[k.key] ? (k.key === "delete" || k.key === "approve" ? "var(--cx-brand)" : "color-mix(in srgb, var(--cx-brand) 55%, #fff)") : "transparent", border: p?.[k.key] ? "0" : "1px solid var(--cx-line-strong)" }} />
                        ))}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Area of authority

export function AuthorityView({ data }: { data: AppData }) {
  const areas = useMemo(() => areasFor(data), [data]);
  const all = useMemo(() => [...new Set(data.createData.accessRoles.flatMap((r) => r.permissions.map((p) => p.resource)))], [data]);
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <Bar>
        <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>How far each role can see. A filled square is a kind of record the role can open.</span>
        <span className="vw-flex vw-items-center" style={{ marginLeft: "auto", gap: "1rem", fontSize: "0.75rem", color: "var(--cx-text-2)" }}>
          <span className="vw-flex vw-items-center" style={{ gap: "0.3125rem" }}><Globe className="size-3.5" style={{ color: "var(--cx-green)" }} />Every record</span>
          <span className="vw-flex vw-items-center" style={{ gap: "0.3125rem" }}><Filter className="size-3.5" style={{ color: "var(--cx-amber)" }} />Limited to their own</span>
        </span>
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(17rem, 1fr))", gap: "0.75rem" }}>
          {areas.map((ar) => (
            <div key={ar.name} className="vw-flex vw-flex-col" style={{ padding: "0.75rem 0.875rem", borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", gap: "0.625rem" }}>
              <div className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
                <span style={{ display: "grid", placeItems: "center", width: "1.75rem", height: "1.75rem", borderRadius: 999, background: ar.rule ? "var(--cx-amber-soft)" : "var(--cx-green-soft)", color: ar.rule ? "var(--cx-amber)" : "var(--cx-green)" }}>
                  {ar.rule ? <Filter className="size-3.5" /> : <Globe className="size-3.5" />}
                </span>
                <span style={{ flex: 1, fontSize: "0.875rem", fontWeight: 600, color: "var(--cx-text)" }}>{ar.profiles[0]}</span>
                <span className="cx-num" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{ar.users} people</span>
              </div>
              <div style={{ fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{ar.rule ?? "Sees every record, with no limit"}</div>
              <div style={{ marginTop: "auto" }}>
                <div className="vw-flex flex-wrap" style={{ gap: 3 }}>
                  {all.map((m) => {
                    const on = ar.modules.includes(m);
                    return <span key={m} title={`${m}: ${on ? "can open" : "cannot open"}`} style={{ width: 13, height: 13, borderRadius: 3, background: on ? "var(--cx-brand)" : "transparent", border: on ? 0 : "1px solid var(--cx-line-strong)" }} />;
                  })}
                </div>
                <div className="cx-num" style={{ ...cap, marginTop: "0.3125rem" }}>{ar.modules.length} of {all.length} kinds of record</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Business rules

export function RulesView({ data }: { data: AppData }) {
  const rules = data.createData.businessRules;
  const [sev, setSev] = useState<"all" | "Critical" | "High" | "Medium" | "Low">("all");
  const [q, setQ] = useState("");
  const counts = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const r of rules) counts[r.severity]++;
  const shown = rules.filter((r) => (sev === "all" || r.severity === sev) && `${r.name} ${r.condition} ${r.enforcement} ${r.entity}`.toLowerCase().includes(q.trim().toLowerCase()));
  const sevs = (["Critical", "High", "Medium", "Low"] as const).filter((s) => counts[s]);
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <Bar>
        <Seg items={[{ key: "all", label: "All", count: rules.length }, ...sevs.map((s) => ({ key: s, label: s, count: counts[s] }))]} active={sev} onChange={setSev} />
        <span className="vw-flex ov-hide-short" style={{ width: "9rem", height: 6, borderRadius: 999, overflow: "hidden", gap: 2 }} title="Share of rules by how serious a breach is">
          {sevs.map((s) => <span key={s} style={{ flex: counts[s], background: SEV_COLOR[s] }} />)}
        </span>
        <Find value={q} onChange={setQ} placeholder="Search rules" />
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        {shown.length === 0 && <div style={{ padding: "2rem", textAlign: "center", fontSize: "0.875rem", color: "var(--cx-text-3)" }}>No rules match.</div>}
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(24rem, 1fr))", gap: "0.75rem" }}>
          {shown.map((r) => (
            <div key={r.name} style={{ borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", overflow: "hidden" }}>
              <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", padding: "0.5625rem 0.75rem" }}>
                <span title={`${r.severity} if broken`} className="shrink-0" style={{ width: 8, height: 8, borderRadius: 999, background: SEV_COLOR[r.severity] }} />
                <span style={{ flex: 1, fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text)" }}>{r.name}</span>
                <span className="shrink-0" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{r.entity}</span>
              </div>
              <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)", alignItems: "stretch", borderTop: "1px solid var(--cx-line)" }}>
                <div style={{ padding: "0.5rem 0.75rem", background: "var(--cx-sunken)" }}>
                  <div style={cap}>When</div>
                  <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text)" }}>{r.condition}</div>
                </div>
                <span className="vw-flex vw-items-center" style={{ padding: "0 0.25rem", background: "linear-gradient(90deg, var(--cx-sunken) 50%, var(--cx-brand-soft) 50%)" }}>
                  <span style={{ display: "grid", placeItems: "center", width: "1.25rem", height: "1.25rem", borderRadius: 999, background: "var(--cx-surface)", border: "1px solid var(--cx-line)", color: "var(--cx-brand)" }}><ArrowRight className="size-3" /></span>
                </span>
                <div style={{ padding: "0.5rem 0.75rem", background: "var(--cx-brand-soft)" }}>
                  <div style={{ ...cap, color: "var(--cx-brand-text)" }}>The application</div>
                  <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text)" }}>{r.enforcement}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Calculations

const CALC_LABEL = { Aggregation: "Totals", Calculation: "Sums", Date: "Dates", Condition: "Flags" } as const;

export function CalculationsView({ data }: { data: AppData }) {
  const items = useMemo(() => formulasFor(data), [data]);
  const cats = useMemo(() => [...new Set(items.map((f) => f.category))], [items]);
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState("");
  const shown = items.filter((f) => (cat === "all" || f.category === cat) && `${f.name} ${f.expression}`.toLowerCase().includes(q.trim().toLowerCase()));
  /** The working, with the field names it uses picked out. */
  const worked = (expr: string, vars: string[]) => {
    const names = [...new Set(vars.map((v) => v.split(": ")[1]).filter(Boolean)), "Today"].sort((a, b) => b.length - a.length);
    const parts = expr.split(new RegExp(`(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`));
    return parts.map((p, i) => (names.includes(p) ? <span key={i} className="sv-token">{p}</span> : <span key={i}>{p}</span>));
  };
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <Bar>
        <Seg items={[{ key: "all", label: "All", count: items.length }, ...cats.map((c) => ({ key: c as string, label: CALC_LABEL[c], count: items.filter((f) => f.category === c).length }))]} active={cat} onChange={setCat} />
        <Find value={q} onChange={setQ} placeholder="Search calculations" />
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        {shown.length === 0 && <div style={{ padding: "2rem", textAlign: "center", fontSize: "0.875rem", color: "var(--cx-text-3)" }}>No calculations match.</div>}
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(19rem, 1fr))", gap: "0.75rem" }}>
          {shown.map((f) => (
            <div key={f.name} title={f.description} style={{ borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", overflow: "hidden" }}>
              <div className="vw-flex vw-items-baseline" style={{ gap: "0.5rem", padding: "0.5625rem 0.75rem 0.4375rem" }}>
                <span style={{ flex: 1, fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text)" }}>{f.name}</span>
                <span className="shrink-0" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{CALC_LABEL[f.category]}</span>
              </div>
              <div style={{ margin: "0 0.5rem 0.5rem", padding: "0.5rem 0.625rem", borderRadius: "var(--cx-r)", background: "var(--cx-sunken)", border: "1px solid var(--cx-line)", fontSize: "0.8125rem", lineHeight: 1.9, color: "var(--cx-text-2)" }}>
                <span style={{ marginRight: "0.375rem", fontWeight: 600, color: "var(--cx-brand)" }}>=</span>
                {worked(f.expression, f.variables)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Scheduled jobs

export function SchedulesView({ data }: { data: AppData }) {
  const jobs = useMemo(() => schedulersFor(data), [data]);
  const every = (f: string) => /Every (\d+) minutes/.exec(f)?.[1];
  const groups = useMemo(() => {
    const m = new Map<string, typeof jobs>();
    for (const j of jobs) if (every(j.frequency)) m.set(j.frequency, [...(m.get(j.frequency) ?? []), j]);
    return [...m.entries()];
  }, [jobs]);
  const timed = jobs.filter((j) => !every(j.frequency));
  const hours = ["00:00", "06:00", "12:00", "18:00", "24:00"];
  const track: CSSProperties = { position: "relative", height: "1.5rem", borderRadius: 4, background: "repeating-linear-gradient(90deg, var(--cx-line) 0 1px, transparent 1px 25%), var(--cx-sunken)", borderRight: "1px solid var(--cx-line)" };
  const ruler = (
    <span className="vw-flex vw-justify-between cx-num" style={{ ...cap, marginBottom: "0.25rem" }}>
      {hours.map((h) => <span key={h}>{h}</span>)}
    </span>
  );
  const last = (t: string) => {
    const ok = /no issues|completed/i.test(t);
    return (
      <span className="vw-flex vw-items-center" style={{ gap: "0.3125rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
        <span className="shrink-0" style={{ width: 6, height: 6, borderRadius: 999, background: ok ? "var(--cx-green)" : "var(--cx-amber)" }} />
        {t.split(",")[0]}
      </span>
    );
  };
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <Bar>
        <Clock className="size-4" style={{ color: "var(--cx-text-3)" }} />
        <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>
          <b className="cx-num" style={{ fontWeight: 600, color: "var(--cx-text)" }}>{jobs.length}</b> jobs run on their own, shown across one day. All times are UTC.
        </span>
        <span className="vw-flex vw-items-center" style={{ marginLeft: "auto", gap: "0.3125rem", fontSize: "0.75rem", color: "var(--cx-green)" }}>
          <Check className="size-3.5" />
          Every job ran clean last time
        </span>
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        {groups.map(([freq, list]) => (
          <div key={freq} style={{ marginBottom: "0.75rem", padding: "0.75rem 0.875rem 0.875rem", borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
            <div className="vw-flex vw-items-baseline" style={{ gap: "0.5rem", marginBottom: "0.5rem" }}>
              <span style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--cx-text)" }}>{freq}, around the clock</span>
              <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>{list.length} overdue checks, one for each process</span>
            </div>
            {ruler}
            <div style={track}>
              <span style={{ position: "absolute", inset: "6px 0", background: `repeating-linear-gradient(90deg, var(--cx-brand) 0 2px, transparent 2px ${(Number(every(freq)) / 1440) * 100}%)`, opacity: 0.8 }} />
            </div>
            <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(13.5rem, 1fr))", gap: "0.375rem", marginTop: "0.75rem" }}>
              {list.map((j) => (
                <div key={j.name} title={j.does} style={{ padding: "0.375rem 0.625rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)" }}>
                  <div style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text)" }}>{j.name.split(":")[0]}</div>
                  {last(j.lastRun)}
                </div>
              ))}
            </div>
          </div>
        ))}
        {timed.length > 0 && (
          <div style={{ padding: "0.75rem 0.875rem 0.5rem", borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
            <div className="grid" style={{ gridTemplateColumns: "minmax(0, 15rem) minmax(0, 1fr) 7rem", gap: "1rem", alignItems: "end" }}>
              <span style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--cx-text)", marginBottom: "0.25rem" }}>At a set time</span>
              {ruler}
              <span />
            </div>
            {timed.map((j) => {
              const t = /at (\d\d):(\d\d)/.exec(j.frequency);
              const at = t ? (Number(t[1]) + Number(t[2]) / 60) / 24 : 0;
              const day = /Every (Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)/.exec(j.frequency)?.[1];
              return (
                <div key={j.name} className="grid" title={j.does} style={{ gridTemplateColumns: "minmax(0, 15rem) minmax(0, 1fr) 7rem", gap: "1rem", alignItems: "center", padding: "0.4375rem 0", borderTop: "1px solid var(--cx-line)" }}>
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text)" }}>{j.name}</span>
                    <span style={{ display: "block", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{j.frequency}</span>
                  </span>
                  <span style={track}>
                    <span className="vw-flex vw-items-center" style={{ position: "absolute", left: `${at * 100}%`, top: 3, bottom: 3, gap: "0.375rem" }}>
                      <span style={{ width: 4, height: "100%", borderRadius: 2, background: "var(--cx-brand)" }} />
                      <span className="cx-num" style={{ fontSize: "0.6875rem", fontWeight: 600, color: "var(--cx-brand-text)", whiteSpace: "nowrap" }}>{t ? `${t[1]}:${t[2]}` : ""}{day ? `, ${day}s` : ""}</span>
                    </span>
                  </span>
                  {last(j.lastRun)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Notifications

const channelIcon = (c: string) => (/email/i.test(c) ? Mail : /sms|chat|teams|slack|message/i.test(c) ? MessageSquare : Bell);

export function NotificationsView({ data }: { data: AppData }) {
  const groups = useMemo(() => data.createData.workflows.filter((w) => w.notifications.length).map((w) => ({ workflow: w.title, items: w.notifications })), [data]);
  const flat = useMemo(() => groups.flatMap((g) => g.items.map((n) => ({ ...n, workflow: g.workflow }))), [groups]);
  const [sel, setSel] = useState(0);
  const n = flat[Math.min(sel, flat.length - 1)];
  if (!n) return <div style={{ padding: "2rem", color: "var(--cx-text-3)", fontSize: "0.875rem" }}>This application sends no notifications.</div>;
  const Icon = channelIcon(n.channel);
  const email = /email/i.test(n.channel);
  const node = (label: string, value: string, I: typeof Bell, tone: string, grow = 1) => (
    <div className="vw-flex vw-items-center" style={{ flex: grow, minWidth: 0, gap: "0.5rem", padding: "0.5rem 0.75rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
      <I className="size-4 shrink-0" style={{ color: tone }} />
      <span style={{ minWidth: 0 }}>
        <span style={{ display: "block", ...cap }}>{label}</span>
        <span style={{ display: "block", fontSize: "0.8125rem", fontWeight: 500, lineHeight: 1.3, color: "var(--cx-text)" }}>{value}</span>
      </span>
    </div>
  );
  const arrow = <ArrowRight className="size-4 shrink-0" style={{ alignSelf: "center", color: "var(--cx-text-3)" }} />;
  let idx = -1;
  return (
    <Split
      width="18rem"
      list={groups.map((g) => (
        <div key={g.workflow}>
          <ListHead>{g.workflow}</ListHead>
          {g.items.map((x) => {
            idx++;
            const me = idx;
            const I = channelIcon(x.channel);
            return (
              <Row key={me} on={me === sel} onClick={() => setSel(me)}>
                <span className="vw-flex vw-items-start" style={{ gap: "0.5rem" }}>
                  <I className="size-4 shrink-0" style={{ marginTop: 1, color: me === sel ? "var(--cx-brand)" : "var(--cx-text-3)" }} />
                  <span style={{ minWidth: 0 }}>
                    <span className="sv-row-title">{x.event}</span>
                    <span style={{ display: "block", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>to {x.recipient}</span>
                  </span>
                </span>
              </Row>
            );
          })}
        </div>
      ))}
    >
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        <div className="vw-flex" style={{ gap: "0.5rem" }}>
          {node("When this happens", n.event, Zap, "var(--cx-amber)", 2.2)}
          {arrow}
          {node("Sent by", n.channel, Icon, "var(--cx-brand)")}
          {arrow}
          {node("Goes to", n.recipient, UserCheck, "var(--cx-green)")}
        </div>
        <div style={{ ...cap, margin: "1rem 0 0.375rem" }}>What the person receives</div>
        {email ? (
          <div style={{ maxWidth: "38rem", borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", boxShadow: "var(--cx-shadow-sm)", overflow: "hidden" }}>
            <div style={{ padding: "0.75rem 1rem", borderBottom: "1px solid var(--cx-line)" }}>
              <div style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--cx-text)" }}>{n.event}</div>
              <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", marginTop: "0.5rem" }}>
                <Avatar name={data.title} />
                <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>
                  <b style={{ fontWeight: 600, color: "var(--cx-text)" }}>{data.title}</b> to {n.recipient}
                </span>
              </div>
            </div>
            <div style={{ padding: "0.875rem 1rem 1rem", fontSize: "0.8125rem", lineHeight: 1.6, color: "var(--cx-text)" }}>
              <p style={{ margin: 0 }}>Hello,</p>
              <p style={{ margin: "0.5rem 0" }}>{n.event} during {n.workflow.charAt(0).toLowerCase() + n.workflow.slice(1)}. It is waiting for you.</p>
              <span className="cx-btn is-primary is-sm" style={{ pointerEvents: "none" }}>Open the record</span>
            </div>
          </div>
        ) : (
          <div className="vw-flex" style={{ maxWidth: "26rem", gap: "0.75rem", padding: "0.75rem 0.875rem", borderRadius: "var(--cx-r-lg)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)", boxShadow: "var(--cx-shadow-lg)" }}>
            <span className="shrink-0" style={{ display: "grid", placeItems: "center", width: "2rem", height: "2rem", borderRadius: 8, background: "var(--cx-brand-soft)", color: "var(--cx-brand)" }}><Icon className="size-4" /></span>
            <span>
              <span style={{ display: "block", fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text)" }}>{n.event}</span>
              <span style={{ display: "block", fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>A record is waiting for you in {data.title}.</span>
              <span style={{ display: "block", marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>Just now</span>
            </span>
          </div>
        )}
      </div>
    </Split>
  );
}

// ---------------------------------------------------------------- Service targets

export function TargetsView({ data }: { data: AppData }) {
  const items = useMemo(() => slasFor(data), [data]);
  const stages = [
    { color: "var(--cx-green)", label: "Clock starts" },
    { color: "var(--cx-amber)", label: "At 75% of target" },
    { color: "var(--cx-red)", label: "Target missed" },
    { color: "var(--cx-red)", label: "24 hours over" },
  ];
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <Bar>
        <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>How long each process may take, and who is told as the time runs out.</span>
        <span className="vw-flex vw-items-center" style={{ marginLeft: "auto", gap: "1rem", fontSize: "0.75rem", color: "var(--cx-text-2)" }}>
          {[["var(--cx-green)", "On time"], ["var(--cx-amber)", "At risk"], ["var(--cx-red)", "Missed"]].map(([c, l]) => (
            <span key={l} className="vw-flex vw-items-center" style={{ gap: "0.3125rem" }}><span style={{ width: 14, height: 5, borderRadius: 999, background: c }} />{l}</span>
          ))}
        </span>
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0 }}>
        {items.map((s) => (
          <div key={s.name} className="grid" style={{ gridTemplateColumns: "minmax(0, 12.5rem) minmax(0, 1fr)", gap: "1.25rem", alignItems: "start", padding: "0.625rem 1rem 0.75rem", borderBottom: "1px solid var(--cx-line)" }}>
            <div style={{ minWidth: 0 }}>
              <div className="vw-flex vw-items-center" style={{ gap: "0.375rem" }}>
                <span title={`${s.severity} priority`} className="shrink-0" style={{ width: 7, height: 7, borderRadius: 999, background: SEV_COLOR[s.severity] }} />
                <span style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text)" }}>{s.name.split(":")[0]}</span>
              </div>
              <div className="cx-num" style={{ marginTop: "0.125rem", fontSize: "0.9375rem", fontWeight: 600, lineHeight: 1.3, color: "var(--cx-text)" }}>{s.measure}</div>
            </div>
            <div className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 3 }}>
              {stages.map((st, i) => {
                const lvl = s.levels[i - 1];
                const LI = lvl ? (lvl.channel === "Email" ? Mail : Ticket) : Zap;
                return (
                  <div key={st.label} style={{ minWidth: 0 }}>
                    <div style={{ height: 5, background: st.color, opacity: i === 3 ? 0.55 : 1, borderRadius: i === 0 ? "999px 0 0 999px" : i === 3 ? "0 999px 999px 0" : 0 }} />
                    <div style={{ marginTop: "0.3125rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-text)" }}>{st.label}</div>
                    <div className="vw-flex" style={{ gap: "0.3125rem", fontSize: "0.75rem", lineHeight: 1.35, color: "var(--cx-text-3)" }}>
                      <LI className="size-3 shrink-0" style={{ marginTop: 2 }} />
                      <span>{lvl ? [...new Set(lvl.to)].join(" and ") : s.start}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Integrations

export function IntegrationsView({ data }: { data: AppData }) {
  const items = useMemo(() => connectorsFor(data), [data]);
  const both = items.filter((c) => c.direction === "Bidirectional");
  const left = [...items.filter((c) => c.direction === "Inbound"), ...both.filter((_, i) => i % 2 === 0)];
  const right = [...items.filter((c) => c.direction === "Outbound"), ...both.filter((_, i) => i % 2 === 1)];
  const card = (c: (typeof items)[number], side: "l" | "r") => {
    const A = c.direction === "Bidirectional" ? ArrowLeftRight : (c.direction === "Inbound") === (side === "l") ? ArrowRight : ArrowLeft;
    const line = (
      <span className="vw-flex vw-items-center shrink-0" style={{ width: "3.5rem", color: "var(--cx-text-3)" }}>
        <span style={{ flex: 1, borderTop: "1.5px solid var(--cx-line-strong)" }} />
        <A className="size-4" style={{ margin: "0 2px", color: c.direction === "Bidirectional" ? "var(--cx-violet)" : "var(--cx-brand)" }} />
        <span style={{ flex: 1, borderTop: "1.5px solid var(--cx-line-strong)" }} />
      </span>
    );
    const body = (
      <div style={{ flex: 1, minWidth: 0, padding: "0.5rem 0.75rem", borderRadius: "var(--cx-r)", border: "1px solid var(--cx-line)", background: "var(--cx-surface)" }}>
        <div className="vw-flex vw-items-center" style={{ gap: "0.375rem" }}>
          <span className="shrink-0" title="Connected" style={{ width: 6, height: 6, borderRadius: 999, background: "var(--cx-green)" }} />
          <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text)" }}>{c.name}</span>
        </div>
        <div style={{ marginTop: "0.125rem", fontSize: "0.75rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{c.description}</div>
      </div>
    );
    return (
      <div key={c.name} className="vw-flex vw-items-center">
        {side === "l" ? <>{body}{line}</> : <>{line}{body}</>}
      </div>
    );
  };
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      <Bar>
        <span className="vw-flex vw-items-center" style={{ gap: "0.375rem", fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-green)" }}>
          <Check className="size-4" />
          {items.length} systems connected
        </span>
        <span style={{ fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>Each signs in with a secure service account. A failed call is retried 3 times, then the owner is alerted.</span>
      </Bar>
      <div className="flex-1 overflow-auto" style={{ minHeight: 0, padding: "1rem" }}>
        <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) 9rem minmax(0,1fr)", alignItems: "stretch" }}>
          <div className="vw-flex vw-flex-col vw-justify-center" style={{ gap: "0.5rem" }}>
            <div style={cap}>Sends data in</div>
            {left.map((c) => card(c, "l"))}
          </div>
          <div className="vw-flex vw-flex-col vw-items-center vw-justify-center" style={{ borderRadius: "var(--cx-r-lg)", background: "var(--cx-brand)", color: "#fff", padding: "1rem 0.625rem", textAlign: "center", gap: "0.5rem", marginTop: "1.25rem" }}>
            <Globe className="size-5" />
            <span style={{ fontSize: "0.8125rem", fontWeight: 600, lineHeight: 1.3 }}>{data.title}</span>
          </div>
          <div className="vw-flex vw-flex-col vw-justify-center" style={{ gap: "0.5rem" }}>
            <div style={{ ...cap, paddingLeft: "3.5rem" }}>Receives data</div>
            {right.map((c) => card(c, "r"))}
          </div>
        </div>
      </div>
    </div>
  );
}
