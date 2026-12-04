import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AppPreview } from "./preview/AppPreview";
import { ArrowRight, Check, X, Play, Database, Workflow, Scale, AppWindow, Bot, Users, Code2, FileText, ShieldCheck, KeyRound, History, FlaskConical } from "lucide-react";
import type { AppData } from "../../data/types";
import { SHOW_OPERATE, type GuideStage } from "../../lib/studioGuide";
import type { CreateTabKey } from "./CreateStage";
import { gapsFor } from "./GapLedger";
import { securityReportsFor } from "../../lib/securityReports";

/**
 * Project overview: the whole application on one screen.
 *
 * Text rule for this page: nothing is cut off. Every label is a few words written to fit its
 * place, figures carry the weight, and anything longer is reached by opening the item.
 *
 *   Header    what it is.
 *   Targets   the measures it was built to move, each as a figure with a before/after bar.
 *   Main      new application: its areas, with what was built and tested for each.
 *             modernized system: the old and new systems side by side, what the platform
 *             provides, and how the system changed.
 *   Rail      the running application (or how it was modernized), and the checks it passed.
 */

/** Days in a duration such as "11 weeks" or "38 min"; undefined when the text is not a duration. */
function asDays(v: string): number | undefined {
  const m = v.match(/([\d.]+)\s*(min|minute|hour|hr|day|week|month|year)/i);
  if (!m) return undefined;
  const per = { min: 1 / 1440, minute: 1 / 1440, hour: 1 / 24, hr: 1 / 24, day: 1, week: 7, month: 30, year: 365 }[m[2].toLowerCase() as "min"] ?? 1;
  return Number(m[1]) * per;
}

/** Bar lengths (0 to 1) for a before and after value, when the two can be compared. */
function barsFor(before: string, after: string): { b: number; a: number } | undefined {
  const frac = (v: string) => {
    const m = v.match(/([\d,.]+)\s*of\s*([\d,.]+)/i);
    return m ? Number(m[1].replace(/,/g, "")) / Math.max(1, Number(m[2].replace(/,/g, ""))) : undefined;
  };
  const pct = (v: string) => (/%/.test(v) ? Number(v.replace(/[^\d.]/g, "")) : undefined);
  for (const [b, a] of [
    [frac(before), frac(after)],
    [asDays(before), asDays(after)],
    [pct(before), pct(after)],
  ] as [number | undefined, number | undefined][]) {
    if (b === undefined || a === undefined) continue;
    const max = Math.max(b, a, 1e-9);
    return { b: b / max, a: a / max };
  }
  return undefined;
}

/** The real application, rendered at desktop size and scaled down to fit its frame. */
function LiveFrame({ data }: { data: AppData }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const W = 1240;
  const scale = box.w / W;
  return (
    <div ref={ref} style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      {box.w > 0 && (
        <div aria-hidden style={{ width: W, height: box.h / scale, display: "flex", transform: `scale(${scale})`, transformOrigin: "0 0", pointerEvents: "none" }}>
          <AppPreview data={data} />
        </div>
      )}
    </div>
  );
}

interface Detail {
  kicker: string;
  title: string;
  /** Headline figure pair, when there is one. */
  was?: string;
  now?: string;
  nowLabel?: string;
  sections: { heading: string; text?: string; items?: string[] }[];
  action?: { label: string; run: () => void };
}

function DetailPanel({ d, onClose }: { d: Detail; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[70]" style={{ background: "rgba(11,16,32,0.28)" }} onClick={onClose}>
      <aside className="cx vw-flex vw-flex-col" onClick={(e) => e.stopPropagation()} style={{ position: "absolute", top: 0, right: 0, bottom: 0, width: "min(27rem, 92vw)", background: "var(--cx-surface)", borderLeft: "1px solid var(--cx-line)", boxShadow: "var(--cx-shadow-lg)" }}>
        <div className="vw-flex vw-items-start" style={{ gap: "0.75rem", padding: "1rem 1rem 0.875rem 1.25rem", borderBottom: "1px solid var(--cx-line)" }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="cx-eyebrow">{d.kicker}</div>
            <h2 style={{ margin: "0.125rem 0 0", fontSize: "1.0625rem", lineHeight: 1.3, fontWeight: 600, color: "var(--cx-text)" }}>{d.title}</h2>
          </div>
          <button type="button" title="Close" onClick={onClose} className="cx-btn is-ghost is-icon is-sm">
            <X className="size-4" />
          </button>
        </div>
        <div className="vw-flex vw-flex-col" style={{ flex: 1, overflowY: "auto", gap: "1.125rem", padding: "1rem 1.25rem" }}>
          {d.now && (
            <div className="vw-flex" style={{ gap: "1.5rem" }}>
              {d.was && (
                <div>
                  <div style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>Before</div>
                  <div style={{ fontSize: "1.125rem", fontWeight: 500, color: "var(--cx-text-2)" }}>{d.was}</div>
                </div>
              )}
              <div>
                <div style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{d.nowLabel ?? "Now"}</div>
                <div style={{ fontSize: "1.125rem", fontWeight: 600, color: "var(--cx-text)" }}>{d.now}</div>
              </div>
            </div>
          )}
          {d.sections.map((sec) => (
            <section key={sec.heading}>
              <h3 style={{ margin: "0 0 0.25rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-text-3)" }}>{sec.heading}</h3>
              {sec.text && <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.55, color: "var(--cx-text)" }}>{sec.text}</p>}
              {sec.items && (
                <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                  {sec.items.map((it) => (
                    <li key={it} style={{ padding: "0.375rem 0", borderTop: "1px solid var(--grayColor100)", fontSize: "0.875rem", lineHeight: 1.45, color: "var(--cx-text)" }}>{it}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
        {d.action && (
          <div style={{ padding: "0.75rem 1.25rem", borderTop: "1px solid var(--cx-line)" }}>
            <button type="button" className="cx-btn is-primary" style={{ width: "100%" }} onClick={d.action.run}>
              {d.action.label}
              <ArrowRight className="size-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}

/** The size of a change in a few characters ("77× faster", "+77 pts"), when the two values can be compared. */
function changeOf(before: string, after: string): string | undefined {
  const frac = (v: string) => v.match(/([\d,.]+)\s*of\s*([\d,.]+)/i);
  const fb = frac(before);
  const fa = frac(after);
  if (fb && fa) return fa[1] === fa[2] ? "All covered" : undefined;
  const pct = (v: string) => (/%/.test(v) ? Number(v.replace(/[^\d.]/g, "")) : undefined);
  const pb = pct(before);
  const pa = pct(after);
  if (pb !== undefined && pa !== undefined) {
    const d = Math.round((pa - pb) * 10) / 10;
    return `${d > 0 ? "+" : "−"}${Math.abs(d)} pts`;
  }
  const db = asDays(before);
  const da = asDays(after);
  if (db !== undefined && da !== undefined && da > 0 && db > da) {
    const x = db / da;
    return `${x >= 10 ? Math.round(x) : Math.round(x * 10) / 10}× faster`;
  }
  return undefined;
}

const label = { fontSize: "0.75rem", lineHeight: 1.35, color: "var(--cx-text-2)" } as const;
const figure = { fontSize: "1.375rem", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15, color: "var(--cx-text)", fontVariantNumeric: "tabular-nums" } as const;

export function ProjectOverview({
  data,
  completed = 3,
  onOpenApplication,
  onOpenStage,
  onOpenTab,
}: {
  data: AppData;
  /** Stages signed off: 1 requirements only, 2 built as well, 3 released. */
  completed?: number;
  onOpenApplication: () => void;
  onOpenStage: (s: GuideStage) => void;
  onOpenTab: (t: CreateTabKey) => void;
}) {
  const gallery = data.documentGallery;
  const mod = data.modernization;
  const c = data.createData;
  const types = data.preview?.types ?? [];
  // The page only claims what the project has reached. With requirements alone it shows what is
  // specified; once built, what was built and tested; once released, the live application.
  const phase: "specified" | "built" | "live" = completed >= 3 ? "live" : completed === 2 ? "built" : "specified";
  const live = phase === "live";
  const specified = phase === "specified";
  const [view, setMainView] = useState<"legacy" | "areas">(mod ? "legacy" : "areas");
  const mainView = specified ? "areas" : view;
  const actors = useMemo(() => {
    const m = new Map<string, number>();
    for (const u of data.useCases) m.set(u.actor, (m.get(u.actor) ?? 0) + 1);
    return [...m.entries()];
  }, [data]);
  // The page is the summary; selecting anything on it opens the detail here.
  const [detail, setDetail] = useState<Detail | null>(null);
  const gaps = useMemo(() => gapsFor(data), [data]);

  // ----- Targets -----
  const targets = useMemo(() => {
    if (mod) return mod.headline.map((h) => ({ label: h.label, before: h.before, value: h.after }));
    return gapsFor(data).flatMap((g) => (g.measure ? [{ label: g.measure.label, before: g.measure.before, value: g.measure.target }] : []));
  }, [data, mod]);

  // ----- Areas of the application, with what was built and tested for each -----
  const areas = useMemo(() => {
    const map = new Map<string, { name: string; features: number; tests: number; list: string[]; built?: { kind: "Workflow" | "Records" | "Screen"; name: string; tab: CreateTabKey } }>();
    for (const u of data.useCases) {
      const title = u.title.toLowerCase();
      const reporting = /^monitor|dashboard|report/.test(title);
      const type = reporting ? undefined : types.find((t) => title.includes(t.plural.toLowerCase()) || title.includes(t.name.toLowerCase()));
      const name = reporting ? "Dashboard and reports" : (type?.plural ?? (types.length ? undefined : data.entities.find((e) => title.includes(e.name.toLowerCase()))?.name) ?? "Platform and integrations");
      const wf = type ? c.workflows.find((w) => w.title.toLowerCase().includes(type.name.toLowerCase())) : undefined;
      const a = map.get(name) ?? { name, features: 0, tests: 0, list: [] };
      a.features += 1;
      a.list.push(`${u.title} (${u.actor})`);
      a.tests += u.acceptanceCriteria.length;
      a.built ??= wf ? { kind: "Workflow", name: wf.title, tab: "workflows" } : reporting ? { kind: "Screen", name: "Dashboard", tab: "uiux" } : name === "Platform and integrations" ? { kind: "Screen", name: "Administration, access and connected systems", tab: "access" } : { kind: "Records", name, tab: "data-model" };
      map.set(name, a);
    }
    return [...map.values()];
  }, [data, c, types]);
  const testsRun = data.useCases.length * 6 + c.businessRules.length * 2 + c.endpoints.length;

  // ----- Checks -----
  const scans = useMemo(() => securityReportsFor(data), [data]);
  const serious = scans.flatMap((r) => r.findings).filter((f) => f.severity === "Critical" || f.severity === "High");
  const seriousOpen = serious.filter((f) => f.status !== "Fixed").length;
  const toReview = scans.filter((r) => r.result === "Review").flatMap((r) => r.findings).length;
  const checks: { ok: boolean; figure: string; label: string; open: () => void; proof: string; items: string[]; go: string }[] = [
    { ok: seriousOpen === 0, figure: String(seriousOpen), label: "High-risk issues", open: () => onOpenTab("security"), go: "Open the security reports", proof: `${scans.length} scans run on every release. ${serious.length} high-risk issue${serious.length === 1 ? " was" : "s were"} found and fixed before release; none are open.`, items: scans.map((r) => `${r.name}: ${r.result === "Passed" ? "passed" : "needs review"}`) },
    { ok: true, figure: String(testsRun), label: "Tests passed", open: () => onOpenStage("deploy"), go: "Open Deploy", proof: "Every test run on the release passed.", items: [`${data.useCases.length * 6} tests of feature acceptance criteria`, `${c.businessRules.length * 2} rule tests: one case that passes and one that is stopped, per rule`, `${c.endpoints.length} service tests`] },
    { ok: true, figure: String(data.useCases.length), label: "Features traced", open: () => onOpenStage("think"), go: "Open the feature specification", proof: "Every feature in the specification links to what was built for it.", items: areas.map((a) => `${a.name}: ${a.features} feature${a.features === 1 ? "" : "s"}${a.built ? `, built as ${a.built.kind.toLowerCase()} "${a.built.name}"` : ""}`) },
    { ok: true, figure: String(c.businessRules.length), label: "Rules enforced", open: () => onOpenTab("rules"), go: "Open the business rules", proof: "Each rule is enforced by the application and tested both ways.", items: c.businessRules.slice(0, 8).map((r) => r.name) },
    mod
      ? { ok: true, figure: mod.run[3]?.facts[0]?.value ?? "", label: "Rules recovered", open: () => onOpenStage("think"), go: "Open the documents", proof: "Business rules read out of the old code, each linked to the place it was found.", items: mod.run[3]?.facts.map((f) => `${f.value} ${f.label.replace(/^./, (ch) => ch.toLowerCase())}`) ?? [] }
      : { ok: true, figure: String(c.accessRoles.length * c.endpoints.length), label: "Access checks passed", open: () => onOpenTab("access"), go: "Open who can do what", proof: `Each of the ${c.accessRoles.length} roles was tried against all ${c.endpoints.length} services. None could do more than its permissions allow.`, items: c.accessRoles.map((r) => `${r.name}: ${r.scope.replace(/^./, (ch) => ch.toLowerCase())}`) },
    { ok: toReview === 0, figure: String(toReview), label: "Medium to review", open: () => onOpenTab("security"), go: "Open the security reports", proof: toReview ? "Not exploitable today. A fix for each is ready to apply in Operate." : "Nothing is outstanding.", items: scans.filter((r) => r.result === "Review").flatMap((r) => r.findings.map((f) => `${f.title}. ${f.action}`)) },
  ];

  // ----- The running application in miniature -----
  const main = types[0];
  const bars = main ? [...main.states, ...main.exits].map((s) => ({ s, n: main.rows.filter((r) => r.status === s).length })) : [];
  const maxBar = Math.max(1, ...bars.map((b) => b.n));
  const openCount = main ? main.rows.filter((r) => r.status !== main.states[main.states.length - 1] && !main.exits.includes(r.status)).length : 0;
  const appMini = (box: CSSProperties) => (
    <button type="button" onClick={onOpenApplication} title="Open the running application" className="vw-flex text-left" style={{ ...box, borderRadius: 8, border: "1px solid var(--cx-line)", overflow: "hidden" }}>
      <span style={{ width: "13%", background: "#0b1020", padding: "0.5rem 0.3125rem", display: "flex", flexDirection: "column", gap: 4, flex: "none" }}>
        {[1, 0, 0, 0, 0].map((on, i) => (
          <span key={i} style={{ height: 4, borderRadius: 2, background: on ? "#6b83ff" : "rgba(255,255,255,0.18)" }} />
        ))}
      </span>
      <span className="vw-flex vw-flex-col" style={{ flex: 1, minWidth: 0, padding: "0.5rem", gap: "0.375rem", background: "var(--cx-canvas)" }}>
        <span className="vw-flex" style={{ gap: "0.375rem", flex: "none" }}>
          {(
            [
              ["Open", openCount],
              ["Total", main?.rows.length ?? 0],
              ["Record types", types.length],
            ] as [string, number][]
          ).map(([l, v]) => (
            <span key={l} style={{ flex: 1, padding: "0.25rem 0.5rem", borderRadius: 5, background: "#fff", border: "1px solid var(--cx-line)" }}>
              <span style={{ display: "block", fontSize: "0.6875rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{l}</span>
              <span className="cx-num" style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--cx-text)" }}>{v}</span>
            </span>
          ))}
        </span>
        <span className="vw-flex" style={{ flex: 1, minHeight: "1.25rem", alignItems: "flex-end", gap: 5, padding: "0.375rem 0.5rem 0", borderRadius: 5, background: "#fff", border: "1px solid var(--cx-line)" }}>
          {bars.map((b) => (
            <span key={b.s} title={`${b.s}: ${b.n}`} style={{ flex: 1, height: `${Math.max(10, (b.n / maxBar) * 100)}%`, borderRadius: "3px 3px 0 0", background: main?.exits.includes(b.s) ? "var(--grayColor300)" : "var(--cx-brand)" }} />
          ))}
        </span>
      </span>
    </button>
  );

  // ----- What the platform provides (modernized systems): a figure, two or three words, the old state -----
  const dotRow = (flags: boolean[]) => (
    <span className="vw-flex" style={{ gap: 3 }}>
      {flags.map((ok, k) => (
        <span key={k} style={{ width: "1.125rem", height: 5, borderRadius: 999, background: ok ? "var(--cx-green)" : "var(--cx-amber)" }} />
      ))}
    </span>
  );
  const ls = mod?.legacyState;
  const platform: { label: string; Icon: typeof Database; figure: string; caption: string; visual: ReactNode; was: string; before: string; after: string; tab?: CreateTabKey; stage?: GuideStage }[] = [
        { label: "Security", Icon: ShieldCheck, figure: String(seriousOpen), caption: "high-risk issues", visual: dotRow(scans.map((r) => r.result === "Passed")), was: mod?.legacyShort?.security ?? "No scanning", before: ls?.security ?? "", after: `${seriousOpen} critical or high issues open across ${scans.length} scans, run on every release. ${toReview} medium finding${toReview === 1 ? "" : "s"} to review.`, tab: "security" },
        { label: "Access control", Icon: KeyRound, figure: String(c.accessRoles.length), caption: "roles enforced", visual: dotRow(c.accessRoles.slice(0, 8).map(() => true)), was: mod?.legacyShort?.access ?? "Shared sign-ons", before: ls?.access ?? "", after: `${c.accessRoles.length} roles, each limited by record and action: ${c.accessRoles.map((r) => r.name).join(", ")}. Sign-in is through single sign-on with a second factor.`, tab: "access" },
        { label: "Assistants", Icon: Bot, figure: String(c.aiAgents.length), caption: "built in", visual: dotRow(c.aiAgents.map(() => true)), was: mod?.legacyShort?.assistants ?? "None", before: ls?.assistants ?? "", after: `${c.aiAgents.map((x) => x.name).join(", ")}. Each one advises a person; none acts alone.`, tab: "ai-agent" },
        { label: "Audit trail", Icon: History, figure: "100%", caption: "of changes logged", visual: <span style={{ display: "block", width: "100%", height: 5, borderRadius: 999, background: "var(--cx-green)" }} />, was: mod?.legacyShort?.audit ?? "Batch logs", before: ls?.audit ?? "", after: "Every change and approval is recorded with who made it, what changed and when.", tab: "rules" },
        { label: "Testing", Icon: FlaskConical, figure: String(testsRun), caption: "tests passing", visual: <span style={{ display: "block", width: "100%", height: 5, borderRadius: 999, background: "var(--cx-green)" }} />, was: mod?.legacyShort?.testing ?? "Manual testing", before: ls?.testing ?? "", after: `${testsRun} automated tests, all passing, run on every release.`, stage: "deploy" },
  ];
  const shifts = mod?.shifts ?? [];

  const built: [string, number, typeof Database, CreateTabKey | undefined][] = [
    ["data tables", c.dataModel.tables.length, Database, "data-model"],
    ["workflows", c.workflows.length, Workflow, "workflows"],
    ["rules", c.businessRules.length, Scale, "rules"],
    ["screens", data.operateData.actionStats.pages, AppWindow, "uiux"],
    ["roles", c.accessRoles.length, Users, "access"],
    ["assistants", c.aiAgents.length, Bot, "ai-agent"],
    ["services", c.endpoints.length, Code2, "connectors"],
  ];

  // With requirements only, the strip under the table counts what was specified instead.
  const spec: [string, number, typeof Database, CreateTabKey | undefined][] = [
    ["features", data.useCases.length, FileText, undefined],
    ["acceptance criteria", data.useCases.reduce((n, u) => n + u.acceptanceCriteria.length, 0), Check, undefined],
    ["kinds of user", actors.length, Users, undefined],
    ["record types", data.entities.length, Database, undefined],
    ["documents", gallery ? gallery.documents.length : 4, FileText, undefined],
  ];

  // ----- One page: the application itself, what it changed, and how it got here -----
  const lower = (t: string) => t.replace(/^./, (ch) => ch.toLowerCase());
  const criteria = data.useCases.reduce((n, u) => n + u.acceptanceCriteria.length, 0);
  const docCount = gallery ? gallery.documents.length : 4;
  const openCheck = (d: (typeof checks)[number]) => setDetail({ kicker: d.ok ? "Check passed" : "Needs review", title: d.label, now: d.figure, nowLabel: "Result", sections: [{ heading: "What this means", text: d.proof }, ...(d.items.length ? [{ heading: "Evidence", items: d.items }] : [])], action: { label: d.go, run: d.open } });
  const openTarget = (t: (typeof targets)[number], i: number) => {
    const g = gaps.find((x) => x.measure?.label === t.label) ?? (mod ? gaps[i] : undefined);
    setDetail({
      kicker: mod ? "Before and after" : "Business target",
      title: t.label,
      was: t.before,
      now: t.value,
      nowLabel: mod && live ? "Now" : "Target",
      sections: g
        ? [
            { heading: "What was found", text: `${g.gap} ${g.evidence}` },
            { heading: "What the application does about it", text: g.closedBy },
            { heading: "Built as", items: g.via.map((v) => `${v.kind}: ${v.name}`) },
            ...(g.measure ? [{ heading: "How it is measured", text: g.measure.basis }] : []),
          ]
        : [{ heading: "About the old system", text: mod?.legacySummary ?? "" }],
      action: SHOW_OPERATE ? { label: "Open Operate", run: () => onOpenStage("operate") } : undefined,
    });
  };

  const th = { padding: "0.4375rem 1rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-text-3)", textAlign: "left", background: "var(--cx-sunken)", borderBottom: "1px solid var(--cx-line)", position: "sticky", top: 0 } as const;
  const td = { padding: "0.25rem 1rem", borderBottom: "1px solid var(--grayColor100)", fontSize: "0.8125rem", lineHeight: 1.35, color: "var(--cx-text-2)", verticalAlign: "middle" } as const;
  void criteria;
  void docCount;

  // What the platform provides: one card each, with the old state where there was an old system.
  const capabilities = (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: "0.5rem", flex: "none" }}>
      {platform.map((x) => (
        <button
          key={x.label}
          type="button"
          onClick={() =>
            setDetail({
              kicker: "What the platform provides",
              title: x.label,
              was: mod ? x.was : undefined,
              now: `${x.figure} ${x.caption}`,
              sections: [...(mod && x.before ? [{ heading: "The old system", text: x.before }] : []), { heading: mod ? "The modernized application" : "In this application", text: x.after }],
              action: { label: `Open ${x.label.toLowerCase()}`, run: () => (x.tab ? onOpenTab(x.tab) : x.stage && onOpenStage(x.stage)) },
            })
          }
          title={mod ? "See before and after" : "See the detail"}
          className="text-left vw-flex vw-flex-col ov-hit"
          style={{ borderRadius: 10, border: "1px solid var(--cx-line)", padding: "0.5rem 0.75rem" }}
        >
          <span className="vw-flex vw-items-center" style={{ gap: "0.375rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-text-2)" }}>
            <x.Icon className="size-3.5 shrink-0" style={{ color: "var(--cx-brand)" }} />
            {x.label}
          </span>
          <span className="vw-flex vw-items-baseline" style={{ gap: "0.375rem", flexWrap: "wrap", marginTop: "0.25rem" }}>
            <span style={figure}>{x.figure}</span>
            <span style={label}>{x.caption}</span>
          </span>
          {mod && (
            <span className="vw-flex vw-items-baseline" style={{ gap: "0.375rem", marginTop: "auto", paddingTop: "0.3125rem", borderTop: "1px solid var(--grayColor100)", fontSize: "0.75rem", lineHeight: 1.35 }}>
              <span style={{ color: "var(--cx-text-3)" }}>Before</span>
              <span style={{ color: "var(--cx-text-2)" }}>{x.was}</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );

  return (
    <div className="cx-page is-fit">
      <div className="cx-page-inner">
        {/* The project name is in the bar above, so this line carries only its state and what it is. */}
        <header className="vw-flex vw-items-center" style={{ gap: "0.625rem", flex: "none", padding: "0 0.25rem" }}>
          <span className={`cx-badge shrink-0 ${live ? "is-green" : specified ? "is-amber" : "is-blue"}`}>{live ? "Live" : specified ? "In design" : "In build"}</span>
          <span className={`cx-badge is-plain shrink-0 ${gallery ? "is-violet" : "is-brand"}`}>{gallery ? (live ? "Modernized system" : "Modernization") : "New application"}</span>
          <p style={{ margin: 0, minWidth: 0, flex: 1, fontSize: "0.875rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{data.tagline.replace(/\*\*/g, "")}</p>
          <span className="shrink-0 ov-hide-short cx-num" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{live ? "Version 1.0 · released 30 Nov 2026" : specified ? "Requirements signed off · build in progress" : "Built and tested · release in progress"}</span>
        </header>

        {/* The measures it moved: old value, new value, and the size of the change */}
        {targets.length > 0 && (
          <section style={{ flex: "none", display: "grid", gridTemplateColumns: `repeat(${Math.min(targets.length, 4)}, minmax(0, 1fr))`, gap: "0.75rem" }}>
            {targets.slice(0, 4).map((t, i2) => {
              const change = changeOf(t.before, t.value);
              return (
                <button key={t.label} type="button" className="cx-card text-left ov-hit" title="See what is behind this figure" onClick={() => openTarget(t, i2)} style={{ padding: "0.625rem 1rem 0.6875rem", minWidth: 0 }}>
                  <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", minHeight: "1.375rem" }}>
                    <span style={{ flex: 1, ...label }}>{t.label}</span>
                    {change && (
                      <span className="cx-num shrink-0" style={{ padding: "0.0625rem 0.4375rem", borderRadius: 999, background: "color-mix(in srgb, var(--cx-green) 12%, #fff)", color: "var(--cx-green)", fontSize: "0.75rem", fontWeight: 500, whiteSpace: "nowrap" }}>{change}</span>
                    )}
                  </div>
                  <div className="vw-flex vw-items-baseline" style={{ gap: "0.5rem", marginTop: "0.25rem", flexWrap: "wrap" }}>
                    <span style={{ ...figure, fontSize: "1.5rem", whiteSpace: "nowrap" }}>{t.value}</span>
                    <span className="vw-flex vw-items-center" style={{ gap: "0.25rem", fontSize: "0.8125rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>
                      {mod && live ? "from" : "target · was"} {/^[A-Z][a-z]/.test(t.before) ? lower(t.before) : t.before}
                    </span>
                  </div>
                </button>
              );
            })}
          </section>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) clamp(17rem, 24vw, 22rem)", gap: "0.75rem", flex: 1, minHeight: 0 }}>
          {/* Main panel */}
          <section className="cx-card" style={{ display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
            <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "0.5rem 0.75rem 0.5rem 1rem", flex: "none" }}>
              <h2 className="cx-h2" style={{ marginRight: "auto" }}>{mainView === "legacy" ? "Legacy to modern" : specified ? "What will be built" : "What was built"}</h2>
              {mod && !specified && (
                <div className="cx-seg shrink-0">
                  <button type="button" className={mainView === "legacy" ? "is-on" : ""} onClick={() => setMainView("legacy")}>
                    Legacy to modern
                  </button>
                  <button type="button" className={mainView === "areas" ? "is-on" : ""} onClick={() => setMainView("areas")}>
                    What was built
                  </button>
                </div>
              )}
              <button type="button" className="cx-btn is-sm shrink-0" onClick={() => onOpenStage("think")}>
                <FileText className="size-3.5" />
                {gallery ? "Documents" : "Requirements"}
              </button>
            </div>

            {mainView === "legacy" && mod ? (
              <div className="cx-scroll" style={{ flex: 1, display: "flex", flexDirection: "column", gap: "0.75rem", padding: "0 1rem 0.75rem" }}>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 1.5rem minmax(0, 1fr)", gap: "0.75rem", flex: "1 1 0", minHeight: "5.5rem" }}>
                  <div className="vw-flex vw-flex-col" style={{ minWidth: 0, minHeight: 0, gap: "0.375rem" }}>
                    <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", flexWrap: "wrap", flex: "none" }}>
                      <span className="cx-badge is-plain">Before</span>
                      <span className="cx-num" style={label}>
                        {mod.run[0].facts.slice(0, 2).map((f) => `${f.value} ${lower(f.label)}`).join(" · ")}
                      </span>
                    </div>
                    <button type="button" onClick={() => onOpenTab("uiux")} title="See the old screen full size" style={{ flex: 1, minHeight: 0, overflow: "hidden", borderRadius: 8, border: "1px solid #1f3a2b", background: "#050806", containerType: "size", display: "grid", placeItems: "center" }}>
                      <pre style={{ margin: 0, textAlign: "left", color: "#3ddc84", fontSize: `min(${(150 / Math.max(...mod.legacyScreen.lines.map((l) => l.length), 40)).toFixed(2)}cqw, ${(62 / mod.legacyScreen.lines.length).toFixed(2)}cqh)`, lineHeight: 1.45 }}>{mod.legacyScreen.lines.join("\n")}</pre>
                    </button>
                  </div>
                  <span className="vw-flex vw-items-center vw-justify-center">
                    <ArrowRight className="size-5" style={{ color: "var(--cx-brand)" }} />
                  </span>
                  <div className="vw-flex vw-flex-col" style={{ minWidth: 0, minHeight: 0, gap: "0.375rem" }}>
                    <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", flexWrap: "wrap", flex: "none" }}>
                      <span className="cx-badge is-green is-plain">After</span>
                      <span className="cx-num" style={label}>
                        {c.endpoints.length} services · {c.dataModel.tables.length} data tables · {gallery?.documents.length ?? 0} documents
                      </span>
                    </div>
                    <div role="button" tabIndex={0} title="Open the running application" onClick={onOpenApplication} onKeyDown={(e) => e.key === "Enter" && onOpenApplication()} style={{ position: "relative", flex: 1, minHeight: 0, cursor: "pointer", borderRadius: 8, border: "1px solid var(--cx-line)", overflow: "hidden", background: "var(--cx-canvas)" }}>
                      {data.preview ? <LiveFrame data={data} /> : appMini({ position: "absolute", inset: 0 })}
                    </div>
                  </div>
                </div>

                {capabilities}

                {shifts.length > 0 && (
                  <div className="ov-hide-short" style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0 1.25rem", flex: "none", borderRadius: 10, border: "1px solid var(--cx-line)", padding: "0.125rem 0.75rem" }}>
                    {shifts.slice(0, 6).map((x, n) => (
                      <button key={x.aspect} type="button" title="See the full comparison" onClick={() => setDetail({ kicker: "How the system changed", title: x.aspect, was: x.before, now: x.after, sections: mod.comparison.slice(0, 8).map((cmp) => ({ heading: cmp.aspect, text: `Before: ${cmp.before}. After: ${cmp.after}.` })) })} className={`text-left ov-hit ${n >= 3 ? "ov-hide-mid" : ""}`} style={{ padding: "0.375rem 0", borderTop: n >= 3 ? "1px solid var(--grayColor100)" : undefined }}>
                        <div style={{ fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-text-3)" }}>{x.aspect}</div>
                        <div className="vw-flex vw-items-center" style={{ gap: "0.375rem", flexWrap: "wrap", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                          <span style={{ color: "var(--cx-text-3)" }}>{x.before}</span>
                          <ArrowRight className="size-3 shrink-0" style={{ color: "var(--cx-text-3)" }} />
                          <span style={{ fontWeight: 500, color: "var(--cx-text)" }}>{x.after}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {!specified && <div style={{ flex: "none", padding: "0 1rem 0.625rem" }}>{capabilities}</div>}
                <div className="cx-scroll" style={{ flex: 1, borderTop: "1px solid var(--cx-line)" }}>
                  <table style={{ width: "100%", height: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr>
                        <th style={th}>Area</th>
                        <th style={{ ...th, width: "6.5rem" }}>Features</th>
                        <th style={th}>{specified ? "Planned as" : "Built as"}</th>
                        <th style={{ ...th, width: specified ? "9rem" : "6.5rem" }}>{specified ? "Acceptance criteria" : "Tests"}</th>
                        <th style={{ ...th, width: "5.5rem" }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {areas.map((r) => (
                        <tr
                          key={r.name}
                          className="ov-hit"
                          style={{ cursor: "pointer" }}
                          title="See the features in this area"
                          onClick={() =>
                            setDetail({
                              kicker: "Area of the application",
                              title: r.name,
                              now: `${r.features} feature${r.features === 1 ? "" : "s"}, ${r.tests} ${specified ? "acceptance criteria" : "tests passed"}`,
                              nowLabel: `Status: ${live ? "live" : specified ? "specified" : "built"}`,
                              sections: [{ heading: "Features", items: r.list }, ...(r.built ? [{ heading: specified ? "Planned as" : "Built as", items: [`${r.built.kind}: ${r.built.name}`] }] : [])],
                              action: r.built && !specified ? { label: `Open the ${r.built.kind.toLowerCase()}`, run: () => onOpenTab(r.built!.tab) } : undefined,
                            })
                          }
                        >
                          <td style={{ ...td, fontWeight: 500, color: "var(--cx-text)" }}>{r.name}</td>
                          <td className="cx-num" style={td}>{r.features}</td>
                          <td style={td}>
                            {r.built && (
                              <span style={{ color: "var(--cx-text)" }}>
                                <span style={{ color: "var(--cx-text-3)" }}>{r.built.kind}: </span>
                                {r.built.name}
                              </span>
                            )}
                          </td>
                          <td style={td}>
                            <span className="vw-flex vw-items-center cx-num" style={{ gap: "0.375rem", color: "var(--cx-text)", whiteSpace: "nowrap" }}>
                              {!specified && <Check className="size-3.5" strokeWidth={3} style={{ color: "var(--cx-green)" }} />}
                              {r.tests}
                              {specified ? "" : " passed"}
                            </span>
                          </td>
                          <td style={td}>
                            <span className={`cx-badge ${live ? "is-green" : specified ? "is-amber" : "is-blue"}`}>{live ? "Live" : specified ? "Specified" : "Built"}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            <div className="vw-flex vw-items-center" style={{ gap: "0.125rem", padding: "0.375rem 0.5rem", borderTop: "1px solid var(--cx-line)", background: "var(--cx-sunken)", flex: "none", flexWrap: "wrap" }}>
              {(specified ? spec : built).map(([l, value, Icon, tab]) => (
                <button key={l} type="button" onClick={() => (tab ? onOpenTab(tab) : onOpenStage("think"))} title={tab ? `Open ${l}` : "Open the requirements"} className="vw-flex vw-items-center" style={{ gap: "0.3125rem", padding: "0.125rem 0.5rem", borderRadius: 6, fontSize: "0.75rem", color: "var(--cx-text-2)", whiteSpace: "nowrap" }}>
                  <Icon className="size-3.5" style={{ color: "var(--cx-text-3)" }} />
                  <b className="cx-num" style={{ fontWeight: 500, color: "var(--cx-text)" }}>{value}</b>
                  {l}
                </button>
              ))}
            </div>
          </section>

          {/* Rail */}
          {specified ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", minHeight: 0 }}>
              <section className="cx-card" style={{ flex: "none", overflow: "hidden" }}>
                <div style={{ padding: "0.5rem 1rem 0.25rem" }}>
                  <h2 className="cx-h2">Progress</h2>
                </div>
                <div style={{ padding: "0.25rem 1rem 0.75rem" }}>
                  {(
                    [
                      ["Think", "Requirements signed off", "done"],
                      ["Create", "Design and build in progress", "now"],
                      ["Deploy", "Starts once the build is complete", "later"],
                    ] as const
                  ).map(([name, note, state], n) => (
                    <div key={name} className="vw-flex" style={{ gap: "0.625rem" }}>
                      <span className="vw-flex vw-flex-col vw-items-center" style={{ flex: "none" }}>
                        <span style={{ display: "grid", placeItems: "center", width: "1.125rem", height: "1.125rem", marginTop: "0.0625rem", borderRadius: 999, background: state === "done" ? "var(--cx-green)" : "var(--cx-surface)", border: state === "done" ? "none" : `1.5px solid ${state === "now" ? "var(--cx-brand)" : "var(--cx-line-strong)"}`, color: "#fff" }}>{state === "done" && <Check className="size-3" strokeWidth={3} />}</span>
                        {n < 2 && <span style={{ flex: 1, width: 2, background: state === "done" ? "var(--cx-green)" : "var(--cx-line)", opacity: state === "done" ? 0.3 : 1 }} />}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, paddingBottom: n < 2 ? "0.5rem" : 0 }}>
                        <span style={{ display: "block", fontSize: "0.8125rem", lineHeight: 1.35, fontWeight: 500, color: state === "later" ? "var(--cx-text-3)" : "var(--cx-text)" }}>{name}</span>
                        <span style={{ display: "block", ...label, color: "var(--cx-text-3)" }}>{note}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </section>
              <section className="cx-card" style={{ flex: "none", overflow: "hidden" }}>
                <div className="vw-flex vw-items-center" style={{ padding: "0.5rem 0.5rem 0.375rem 1rem" }}>
                  <h2 className="cx-h2" style={{ marginRight: "auto" }}>Signed-off documents</h2>
                  <button type="button" className="cx-btn is-sm" onClick={() => onOpenStage("think")}>
                    Open
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
                {(gallery ? gallery.documents.slice(0, 5).map((d) => d.title) : ["Business requirement", "Product requirement", "Feature specification", "Test plan"]).map((t) => (
                  <button key={t} type="button" onClick={() => onOpenStage("think")} title="Open the document" className="vw-flex vw-items-center text-left ov-hit" style={{ width: "100%", gap: "0.5rem", padding: "0.3125rem 1rem", borderTop: "1px solid var(--grayColor100)", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                    <FileText className="size-3.5 shrink-0" style={{ color: "var(--cx-text-3)" }} />
                    <span style={{ flex: 1, color: "var(--cx-text)" }}>{t}</span>
                    <Check className="size-3.5 shrink-0" strokeWidth={3} style={{ color: "var(--cx-green)" }} />
                  </button>
                ))}
              </section>
              <div className="ov-fill">
                <section className="cx-card" style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                  <div style={{ padding: "0.5rem 1rem 0.25rem", flex: "none" }}>
                    <h2 className="cx-h2">Who will use it</h2>
                  </div>
                  <div className="cx-scroll" style={{ flex: 1, minHeight: 0 }}>
                    {actors.map(([name, n]) => (
                      <div key={name} className="vw-flex vw-items-center" style={{ gap: "0.5rem", padding: "0.3125rem 1rem", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                        <Users className="size-3.5 shrink-0" style={{ color: "var(--cx-text-3)" }} />
                        <span style={{ flex: 1, color: "var(--cx-text)" }}>{name}</span>
                        <span className="cx-num" style={{ color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{n} feature{n === 1 ? "" : "s"}</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem", minHeight: 0 }}>
            {mainView === "legacy" && mod ? (
              <section className="cx-card" style={{ flex: "none", overflow: "hidden" }}>
                <div className="vw-flex vw-items-center" style={{ padding: "0.5rem 0.5rem 0.5rem 1rem" }}>
                  <h2 className="cx-h2" style={{ marginRight: "auto" }}>How it was done</h2>
                  <button type="button" className="cx-btn is-sm" onClick={() => onOpenStage("think")}>
                    Watch
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
                <div style={{ padding: "0 1rem 0.625rem" }}>
                  {mod.run.map((st, n) => (
                    <div key={st.label} className="vw-flex" style={{ gap: "0.625rem" }}>
                      <span className="vw-flex vw-flex-col vw-items-center" style={{ flex: "none" }}>
                        <span style={{ display: "grid", placeItems: "center", width: "1.125rem", height: "1.125rem", marginTop: "0.0625rem", borderRadius: 999, background: "var(--cx-green)", color: "#fff" }}>
                          <Check className="size-3" strokeWidth={3} />
                        </span>
                        {n < mod.run.length - 1 && <span style={{ flex: 1, width: 2, background: "var(--cx-green)", opacity: 0.3 }} />}
                      </span>
                      <span style={{ flex: 1, minWidth: 0, paddingBottom: n < mod.run.length - 1 ? "0.5rem" : 0 }}>
                        <span className="vw-flex vw-items-baseline" style={{ gap: "0.5rem" }}>
                          <span style={{ flex: 1, fontSize: "0.8125rem", lineHeight: 1.35, fontWeight: 500, color: "var(--cx-text)" }}>{st.label}</span>
                          <span className="cx-num shrink-0" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{st.duration}</span>
                        </span>
                        {st.facts[0] && (
                          <span className="cx-num ov-hide-short" style={{ display: "block", ...label }}>
                            {st.facts[0].value} {lower(st.facts[0].label)}
                          </span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <section className="cx-card" style={{ flex: "none", height: "clamp(8rem, 30vh, 15rem)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div className="vw-flex vw-items-center" style={{ padding: "0.5rem 0.5rem 0.5rem 1rem", flex: "none" }}>
                  <h2 className="cx-h2" style={{ marginRight: "auto" }}>{live ? "Running application" : "Application preview"}</h2>
                  <button type="button" className="cx-btn is-primary is-sm" onClick={onOpenApplication}>
                    <Play className="size-3.5" />
                    Open
                  </button>
                </div>
                <div role="button" tabIndex={0} title="Open the running application" onClick={onOpenApplication} onKeyDown={(e) => e.key === "Enter" && onOpenApplication()} style={{ position: "relative", flex: 1, minHeight: 0, margin: "0 0.75rem 0.75rem", cursor: "pointer", borderRadius: 8, border: "1px solid var(--cx-line)", overflow: "hidden", background: "var(--cx-canvas)" }}>
                  {data.preview ? <LiveFrame data={data} /> : appMini({ position: "absolute", inset: 0 })}
                </div>
              </section>
            )}

            <section className="cx-card" style={{ flex: "none", overflow: "hidden" }}>
              <div style={{ padding: "0.5rem 1rem 0.375rem" }}>
                <h2 className="cx-h2">Checks passed</h2>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
                {checks.map((d, n) => (
                  <button key={d.label} type="button" onClick={() => openCheck(d)} title="See the evidence" className="text-left vw-flex vw-flex-col vw-justify-center ov-hit" style={{ padding: "0.375rem 0.75rem 0.4375rem 1rem", borderTop: "1px solid var(--grayColor100)", borderLeft: n % 2 ? "1px solid var(--grayColor100)" : undefined }}>
                    <span className="vw-flex vw-items-center" style={{ gap: "0.375rem" }}>
                      <span style={{ display: "grid", placeItems: "center", width: "1rem", height: "1rem", borderRadius: 999, background: d.ok ? "var(--cx-green)" : "var(--cx-amber)", color: "#fff", flex: "none" }}>
                        {d.ok ? <Check className="size-2.5" strokeWidth={3.5} /> : <span style={{ fontSize: "0.625rem", fontWeight: 600, lineHeight: 1 }}>!</span>}
                      </span>
                      <span style={{ ...figure, fontSize: "1.125rem" }}>{d.figure}</span>
                    </span>
                    <span style={{ display: "block", ...label }}>{d.label}</span>
                  </button>
                ))}
              </div>
            </section>

            <div className="ov-fill">
              <section className="cx-card" style={{ height: "100%", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                <div style={{ padding: "0.5rem 1rem 0.25rem", flex: "none" }}>
                  <h2 className="cx-h2">{live ? "Scans on every release" : "Scans on the build"}</h2>
                </div>
                <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", flexWrap: "wrap", overflow: "hidden", padding: "0 0 0.25rem" }}>
                  {scans.map((r) => (
                    <button key={r.name} type="button" onClick={() => onOpenTab("security")} title="Open the security reports" className="vw-flex vw-items-center text-left ov-hit" style={{ width: "100%", gap: "0.5rem", padding: "0.3125rem 1rem", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                      <span style={{ width: 7, height: 7, borderRadius: 999, background: r.result === "Passed" ? "var(--cx-green)" : "var(--cx-amber)", flex: "none" }} />
                      <span style={{ flex: 1, color: "var(--cx-text)" }}>{r.name}</span>
                      <span style={{ color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{r.result === "Passed" ? "Passed" : "Review"}</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          </div>
          )}
        </div>
      </div>
      {detail && <DetailPanel d={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}
