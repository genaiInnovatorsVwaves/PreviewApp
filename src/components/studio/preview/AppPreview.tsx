import { useMemo, useState } from "react";
import { Plus, Search, X, ArrowRight, Check, Ban, History, ChevronDown } from "lucide-react";
import type { AppData, PreviewRecordType } from "../../../data/types";

/**
 * The running application, inside the project, with its own left-hand menu. It works on the
 * application's own records: a dashboard counted from them, a list per record type with search and status filter, a record
 * page with its lifecycle, a form to add a record, and status changes that follow the lifecycle
 * and the signed-in role's rights. Changes last for the session.
 */

type Row = PreviewRecordType["rows"][number] & { history: string[] };
type Store = Record<string, Row[]>;

const TONE = ["", "is-blue", "is-amber", "is-violet", "is-brand"];
function statusTone(t: PreviewRecordType, status: string): string {
  if (t.exits.includes(status)) return "is-red";
  const i = t.states.indexOf(status);
  if (i === t.states.length - 1 && i >= 0) return "is-green";
  return TONE[Math.max(i, 0) % TONE.length];
}

const TODAY = "17 Dec 2026";

/** A value as shown on screen: large whole numbers get thousands separators. */
const asShown = (kind: string, v: string | undefined) => (!v ? "—" : kind === "number" && /^\d{5,}$/.test(v) ? Number(v).toLocaleString("en-US") : v);

const DAY = 86_400_000;
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const stamp = (t: number) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, "0")} ${MON[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const seed = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/**
 * The history a record already has when the application opens: one entry for each step of its lifecycle it has
 * passed, by the role that does that step, spread between its earliest date and today. Newest first.
 */
function historyOf(t: PreviewRecordType, r: PreviewRecordType["rows"][number], roles: { name: string; level: string }[]): string[] {
  const at = t.states.indexOf(r.status);
  const path = at >= 0 ? t.states.slice(0, at + 1) : t.exits.includes(r.status) ? [...t.states.slice(0, Math.min(2, t.states.length)), r.status] : [r.status];
  const now = Date.parse(`${TODAY} 17:00`);
  const dates = t.fields.filter((f) => f.kind === "date").map((f) => Date.parse(r.values[f.label] ?? "")).filter((x) => !Number.isNaN(x) && x <= now);
  const h = seed(r.ref);
  const start = dates.length ? Math.min(...dates) : now - (3 + (h % 20)) * DAY;
  const span = Math.max(DAY / 2, now - start - DAY / 4);
  const who = (state: string) =>
    (/approv|authori|sign|accept|releas|post|clos|resolv|reject|declin|cancel/i.test(state) ? roles.find((x) => x.level === "approver") : roles.find((x) => x.level === "operator"))?.name ?? roles[0].name;
  return path
    .map((state, i) => {
      // Created at the record's own first date and time; later steps fall in working hours between then and today.
      const timed = /\d:\d/.test(t.fields.map((f) => r.values[f.label] ?? "").find((v) => Date.parse(v) === start) ?? "");
      const when = i === 0 ? start + (timed ? 0 : 9 * 3_600_000) : (() => {
              const d = new Date(start + (span * i) / Math.max(1, path.length - (at >= 0 ? 0 : 1)));
              d.setHours(9 + ((h >> i) % 8), (h >> (i + 3)) % 60);
              return d.getTime();
            })();
      const time = stamp(Math.min(when, now - (path.length - i) * 1_800_000));
      return i === 0 ? `Created as ${state} by ${who("")}, ${time}` : `${state} by ${who(state)}, ${time}`;
    })
    .reverse();
}

export function AppPreview({ data, startPage, startRole }: { data: AppData; startPage?: string; startRole?: string }) {
  const model = data.preview!;
  const [store, setStore] = useState<Store>(() => Object.fromEntries(model.types.map((t) => [t.name, t.rows.map((r) => ({ ...r, history: historyOf(t, r, model.roles) }))])));
  // The workspace can ask for the application to open on one record type and as one role.
  const [page, setPage] = useState<string>(() => (startPage && model.types.some((t) => t.name === startPage) ? startPage : "home"));
  const [role, setRole] = useState(() => (startRole && model.roles.some((r) => r.name === startRole) ? startRole : model.roles[0].name));
  const [openRef, setOpenRef] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [moreOpen, setMoreOpen] = useState(false);

  const level = model.roles.find((r) => r.name === role)!.level;
  const canCreate = level === "operator" || level === "admin";
  const canApprove = level === "approver" || level === "admin";
  const type = model.types.find((t) => t.name === page);
  const rows = type ? store[type.name] : [];
  const main = model.types[0];

  function go(p: string) {
    setPage(p);
    setOpenRef(null);
    setAdding(false);
    setQuery("");
    setStatusFilter("All");
  }

  function setStatus(t: PreviewRecordType, ref: string, to: string) {
    setStore((s) => ({ ...s, [t.name]: s[t.name].map((r) => (r.ref === ref ? { ...r, status: to, history: [`${to} by ${role}, ${TODAY}`, ...r.history] } : r)) }));
  }

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => (statusFilter === "All" || r.status === statusFilter) && (!q || `${r.ref} ${Object.values(r.values).join(" ")}`.toLowerCase().includes(q)));
  }, [rows, query, statusFilter]);

  const open = type && openRef ? rows.find((r) => r.ref === openRef) : undefined;

  // ----- Dashboard figures, all counted from the records above -----
  const isOpen = (t: PreviewRecordType, r: Row) => (t.states.length ? r.status !== t.states[t.states.length - 1] && !t.exits.includes(r.status) : true);
  const DAY = 86_400_000;
  const now = Date.parse(TODAY);
  const money = (v: string) => Number((v ?? "").replace(/[^0-9.-]/g, "")) || 0;
  const usd = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M` : n >= 1000 ? `$${Math.round(n / 1000).toLocaleString("en-US")}k` : `$${n.toLocaleString("en-US")}`);
  const shortDate = (v: string) => new Date(Date.parse(v)).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  // A date the work is due by, not when something happened.
  const dueField = (t: PreviewRecordType) => t.fields.find((f) => f.kind === "date" && /due|commit|deadline|target|expir|renew|promis|deliver|by\b|end/i.test(f.label));
  // States and choices that mean something is wrong, whatever the application.
  const PROBLEM = /hold|fail|block|reject|escalat|breach|error|suspend|disput|overdue|jeopard/i;
  const RISK = /at risk|missed|breach|critical|sev(erity)?\s?1|urgent|high/i;
  const refLike = (v: string) => /^([A-Z]{2,}[-\s]?\d|\d[\d-]{2,}$)/.test(v ?? "");
  const PERSON = /\bby$|owner|prepar|review|approv|assign|analyst|manager|engineer|contact|lead$|request|raised|person|accountant/i;
  // A record is named by what it is: a descriptive field, then its description, then what it links to; never a person or a number.
  const titleOf = (t: PreviewRecordType, r: Row) => {
    const has = (f: PreviewRecordType["fields"][number]) => !!r.values[f.label] && !refLike(r.values[f.label]) && !PERSON.test(f.label);
    // A record that starts with its own number is known by what comes next: the customer, the account.
    const next = t.fields[1];
    if (refLike(r.values[t.fields[0].label] ?? "") && next && (next.kind === "text" || next.kind === "link") && has(next)) return r.values[next.label];
    const text = t.fields.find((f) => f.kind === "text" && has(f));
    if (text) return r.values[text.label].replace(/\.$/, "");
    const long = t.fields.find((f) => f.kind === "long" && has(f));
    if (long) return r.values[long.label].split(/(?<=\.)\s/)[0].replace(/\.$/, "");
    const links = t.fields.filter((f) => f.kind === "link" && r.values[f.label]).slice(0, 2);
    // A run or batch known only by its number is named by what it covers: "Reconciliation run: All estates".
    const choice = t.fields.find((f) => f.kind === "choice" && r.values[f.label]);
    if (!links.length && choice) return `${t.name}: ${r.values[choice.label]}`;
    return links.length ? links.map((f) => r.values[f.label]).join(" · ") : r.values[t.fields[0].label] || r.ref;
  };
  // A record's own number, never a count that happens to look like one ("148" alerts grouped).
  const codeOf = (t: PreviewRecordType, r: Row) => r.values[t.fields.find((f) => f.kind !== "link" && f.kind !== "number" && f.kind !== "money" && f.kind !== "percent" && refLike(r.values[f.label] ?? ""))?.label ?? ""] || r.ref;

  const mainRows = store[main.name];
  const openMain = mainRows.filter((r) => isOpen(main, r));
  const moneyField = main.fields.find((f) => f.kind === "money");
  // A grouping says something only when the records differ on it: one currency is not a chart.
  const choiceField = main.fields.find((f) => f.kind === "choice" && new Set(mainRows.map((r) => r.values[f.label]).filter(Boolean)).size >= 2);
  const mainDue = dueField(main);
  const openValue = moneyField ? openMain.reduce((n, r) => n + money(r.values[moneyField.label]), 0) : 0;
  const dueSoon = mainDue ? openMain.filter((r) => { const d = Date.parse(r.values[mainDue.label]); return d >= now && d - now <= 14 * DAY; }).sort((x, y) => Date.parse(x.values[mainDue.label]) - Date.parse(y.values[mainDue.label])) : [];

  // What needs a person today, across the records worked on daily: one reason per record, worst first.
  type Attention = { t: PreviewRecordType; r: Row; why: string; tone: "is-red" | "is-amber" | "is-blue"; rank: number };
  const attention: Attention[] = model.types.slice(0, 5).flatMap((t) => {
    const due = dueField(t);
    const risk = t.fields.filter((f) => f.kind === "choice");
    return store[t.name].flatMap((r): Attention[] => {
      const open = isOpen(t, r);
      if (PROBLEM.test(r.status)) return [{ t, r, why: r.status, tone: "is-red", rank: 0 }];
      if (!open) return [];
      const d = due ? Date.parse(r.values[due.label]) : NaN;
      if (d < now) return [{ t, r, why: `Late since ${shortDate(r.values[due!.label])}`, tone: "is-red", rank: 1 }];
      const flagged = risk.map((f) => r.values[f.label]).find((v) => v && RISK.test(v));
      if (flagged) return [{ t, r, why: flagged, tone: "is-amber", rank: 2 }];
      if (d - now <= 7 * DAY) return [{ t, r, why: `Due ${shortDate(r.values[due!.label])}`, tone: "is-amber", rank: 3 }];
      if (t.approvalStates.includes(t.states[t.states.indexOf(r.status) + 1])) return [{ t, r, why: "Needs approval", tone: "is-blue", rank: 4 }];
      return [];
    });
  }).sort((x, y) => x.rank - y.rank || (moneyField ? money(y.r.values[moneyField.label] ?? "") - money(x.r.values[moneyField.label] ?? "") : 0));
  const urgent = attention.filter((x) => x.tone === "is-red").length;
  const atRiskValue = moneyField ? attention.filter((x) => x.t === main && isOpen(main, x.r)).reduce((n, x) => n + money(x.r.values[moneyField.label]), 0) : 0;
  // The third figure says something: what falls due soon, else what waits for a decision, else what is late or held.
  const approvals = attention.filter((x) => x.rank === 4);
  const dueName = mainDue ? mainDue.label.replace(/^./, (c) => c.toUpperCase()).replace(/\s*(date|on|by)$/i, "") : "";
  const third = [
    mainDue && { label: `${dueName} in the next 14 days`, n: dueSoon.length, note: dueSoon[0] ? `Next: ${titleOf(main, dueSoon[0])}, ${shortDate(dueSoon[0].values[mainDue.label])}` : "" },
    { label: "Approvals waiting", n: approvals.length, note: approvals[0] ? `Oldest: ${titleOf(approvals[0].t, approvals[0].r)}` : "" },
    { label: `${main.plural} held or out of the flow`, n: mainRows.filter((r) => main.exits.includes(r.status)).length, note: main.exits.map((st) => [mainRows.filter((r) => r.status === st).length, st] as const).filter(([n]) => n > 0).map(([n, st]) => `${n} ${st.toLowerCase()}`).join(" · ") },
  ].filter(Boolean).find((x) => x && x.n > 0) || { label: "Kinds of record", n: model.types.length, note: "Managed in this application" };

  // The main record's flow: how many sit at each stage and what they are worth.
  const flow = main.states.map((st) => {
    const at = mainRows.filter((r) => r.status === st);
    return { st, n: at.length, value: moneyField ? at.reduce((n, r) => n + money(r.values[moneyField.label]), 0) : 0, stuck: at.filter((r) => attention.some((x) => x.r === r && x.tone !== "is-blue")).length };
  });
  const maxFlow = Math.max(1, ...flow.map((f) => f.n));
  const left = main.exits.map((st) => ({ st, n: mainRows.filter((r) => r.status === st).length }));
  const byChoice = choiceField
    ? (choiceField.options ?? []).map((o) => {
        const at = mainRows.filter((r) => r.values[choiceField.label] === o);
        return { label: o, n: at.length, value: moneyField ? at.reduce((n, r) => n + money(r.values[moneyField.label]), 0) : 0 };
      }).filter((x) => x.n > 0).sort((x, y) => y.value - x.value || y.n - x.n)
    : [];
  const maxChoice = Math.max(1, ...byChoice.map((x) => (moneyField ? x.value : x.n)));

  // Every other record worked on daily, in one line each.
  const glance = model.types.slice(1, 5).map((t) => {
    const all = store[t.name];
    const pct = t.fields.find((f) => f.kind === "percent");
    const avg = pct ? all.reduce((n, r) => n + money(r.values[pct.label]), 0) / Math.max(1, all.length) : undefined;
    return { t, all, open: all.filter((r) => isOpen(t, r)).length, flagged: attention.filter((x) => x.t === t && x.tone !== "is-blue").length, waits: attention.filter((x) => x.t === t && x.tone === "is-blue").length, avg: avg !== undefined ? `${avg.toFixed(1)}% average ${pct!.label.toLowerCase()}` : undefined };
  });

  // The menu leads with the records people work on daily; the rest sit under one heading.
  const CORE = 5;
  const coreTypes = model.types.slice(0, CORE);
  const moreTypes = model.types.slice(CORE);
  const showMore = moreOpen || moreTypes.some((t) => t.name === page);
  // ----- Charts -----
  // Categorical order, fixed (design-system 600 steps; validated for colour-blind separation on white).
  const CAT = ["var(--vw-color-blue-600)", "var(--vw-color-teal-600)", "var(--vw-color-purple-600)", "var(--vw-color-orange-600)", "var(--vw-color-fuchsia-600)"];
  // 1. When open work falls due, week by week.
  const timeField = mainDue;
  const weeks = timeField
    ? (() => {
        const b = [{ label: "Late", n: 0, value: 0, late: true }, ...Array.from({ length: 8 }, (_, k) => ({ label: shortDate(new Date(now + k * 7 * DAY).toISOString()), n: 0, value: 0, late: false })), { label: "Later", n: 0, value: 0, late: false }];
        for (const r of openMain) {
          const d = Date.parse(r.values[timeField.label]);
          if (Number.isNaN(d)) continue;
          const k = d < now ? 0 : Math.min(9, 1 + Math.floor((d - now) / (7 * DAY)));
          b[k].n += 1;
          b[k].value += moneyField ? money(r.values[moneyField.label]) : 1;
        }
        return b.filter((x, i) => i !== 0 || x.n > 0);
      })()
    : [];
  // Without a due date: how much of each kind of record is open, finished or out of the flow.
  const mix = model.types.slice(0, 5).filter((t) => t.states.length).map((t) => {
    const all = store[t.name];
    const done = all.filter((r) => r.status === t.states[t.states.length - 1]).length;
    const out = all.filter((r) => t.exits.includes(r.status)).length;
    return { t, total: all.length, open: all.length - done - out, done, out };
  });
  const maxWeek = Math.max(1, ...weeks.map((w) => w.value));
  // 2. The main record split by a second way of grouping it.
  // Never the grouping already shown beside it: another field of the main record, else one from the next record type.
  const splitPick = [main, ...model.types.slice(1, 5)].flatMap((t) => t.fields.filter((f) => f.kind === "choice" && f !== choiceField).map((f) => ({ t, f }))).find(({ t, f }) => new Set(store[t.name].map((r) => r.values[f.label]).filter(Boolean)).size >= 2);
  const splitType = splitPick?.t ?? main;
  const splitField = splitPick?.f;
  const split = splitField
    ? (() => {
        const all = (splitField.options ?? []).map((o) => ({ label: o, n: store[splitType.name].filter((r) => r.values[splitField.label] === o).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
        // A sixth group never gets a new colour: the smallest fold into Other.
        return all.length > 5 ? [...all.slice(0, 4), { label: "Other", n: all.slice(4).reduce((n, x) => n + x.n, 0) }] : all;
      })()
    : [];
  const splitTotal = split.reduce((n, x) => n + x.n, 0);
  // 3. A measured list ranked, with its average: the record type that carries a rate or a number.
  const ranked = (() => {
    for (const kind of ["percent", "number", "money"] as const) {
      for (const t of model.types.slice(1, 5)) {
        const f = t.fields.find((x) => x.kind === kind && !/id|count of|year/i.test(x.label));
        if (!f) continue;
        const rows = store[t.name].map((r) => ({ label: titleOf(t, r), v: money(r.values[f.label]), r })).filter((x) => x.v > 0);
        if (rows.length < 3) continue;
        return { t, f, rows: rows.sort((a, b) => (kind === "percent" ? a.v - b.v : b.v - a.v)).slice(0, 7), avg: rows.reduce((n, x) => n + x.v, 0) / rows.length, pct: kind === "percent", cash: kind === "money" };
      }
    }
    return undefined;
  })();
  const rankMin = 0;
  // Without money on the main record, the headline figure is the rate the business is measured on.
  const measured = (() => {
    for (const t of model.types.slice(1, 5)) {
      const f = t.fields.find((x) => x.kind === "percent");
      const rows = f ? store[t.name].filter((r) => money(r.values[f.label]) > 0) : [];
      if (f && rows.length >= 3) return { t, f, n: rows.length, avg: rows.reduce((n, r) => n + money(r.values[f.label]), 0) / rows.length };
    }
    return undefined;
  })();
  const rankMax = ranked ? (ranked.pct ? 100 : Math.max(...ranked.rows.map((x) => x.v))) : 1;
  const rankPos = (v: number) => `${((v - rankMin) / Math.max(1e-9, rankMax - rankMin)) * 100}%`;
  // Percentages keep the precision that matters: 99.99% is not 100.0%.
  const fmt = (v: number, pct?: boolean, cash?: boolean) => cash ? usd(v) : (pct ? `${v >= 99 && v < 100 ? String(Math.round(v * 100) / 100) : v.toFixed(1)}%` : v >= 1000 ? Math.round(v).toLocaleString("en-US") : String(Math.round(v * 10) / 10));

  // One hue, deepening as work moves through its stages.
  const stageColour = (i: number) => `color-mix(in srgb, var(--cx-brand) ${30 + Math.round((i / Math.max(1, main.states.length - 1)) * 70)}%, #fff)`;
  const navItem = (key: string, text: string, count?: number) => (
    <button
      key={key}
      type="button"
      onClick={() => go(key)}
      className="vw-flex vw-items-baseline w-full text-left"
      style={{ gap: "0.5rem", padding: "0.375rem 0.625rem", borderRadius: 6, fontSize: "0.8125rem", lineHeight: 1.35, fontWeight: page === key ? 600 : 450, background: page === key ? "rgba(255,255,255,0.08)" : "transparent", color: page === key ? "#fff" : "#b3bccf" }}
    >
      <span style={{ flex: 1 }}>{text}</span>
      {count !== undefined && <span className="cx-num" style={{ fontSize: "0.75rem", color: "#6b7690" }}>{count}</span>}
    </button>
  );
  const navHead = { padding: "0.875rem 0.625rem 0.25rem", fontSize: "0.6875rem", fontWeight: 500, color: "#6b7690" } as const;

  return (
    <div className="cx vw-flex flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      {/* The application's own menu */}
      <aside className="vw-flex vw-flex-col shrink-0" style={{ width: "13rem", padding: "0.875rem 0.5rem", gap: "1px", background: "#0b1020", color: "#b3bccf", overflowY: "auto" }}>
        <div style={{ padding: "0.125rem 0.625rem 0.75rem", color: "#fff", fontWeight: 500, fontSize: "0.9375rem", lineHeight: 1.3 }}>{data.title}</div>
        {navItem("home", "Dashboard")}
        <div style={navHead}>Daily work</div>
        {coreTypes.map((t) => navItem(t.name, t.plural, store[t.name].length))}
        {moreTypes.length > 0 && (
          <>
            <button type="button" onClick={() => setMoreOpen(!showMore)} className="vw-flex vw-items-center w-full text-left" style={{ ...navHead, gap: "0.25rem" }}>
              <span style={{ flex: 1 }}>Supporting records</span>
              <span className="cx-num">{moreTypes.length}</span>
              <ChevronDown className="size-3.5" style={{ transform: showMore ? "rotate(180deg)" : undefined }} />
            </button>
            {showMore && moreTypes.map((t) => navItem(t.name, t.plural, store[t.name].length))}
          </>
        )}
        <label style={{ marginTop: "auto", paddingTop: "0.75rem", borderTop: "1px solid rgba(255,255,255,0.08)", fontSize: "0.75rem" }}>
          <div style={{ padding: "0 0.25rem 0.375rem" }}>Signed in as</div>
          <select value={role} onChange={(e) => setRole(e.target.value)} style={{ width: "100%", height: "2rem", padding: "0 0.5rem", borderRadius: 6, border: "1px solid rgba(255,255,255,0.2)", background: "#141a2e", color: "#fff", fontSize: "0.8125rem" }}>
            {model.roles.map((r) => (
              <option key={r.name}>{r.name}</option>
            ))}
          </select>
        </label>
      </aside>

      <div className="flex-1 vw-flex vw-flex-col" style={{ padding: "0.75rem 1rem", minWidth: 0, minHeight: 0, overflowY: "auto" }}>
        {page === "home" && (
          <div className="vw-flex vw-flex-col" style={{ gap: "0.625rem", flex: 1, minHeight: 0 }}>
            <div className="vw-flex vw-items-end vw-justify-between" style={{ flex: "none" }}>
              <div>
                <h1 className="cx-h1" style={{ fontSize: "1.125rem" }}>Dashboard</h1>
                <p className="cx-sub">Signed in as {role}</p>
              </div>
              {canCreate && (
                <button type="button" className="cx-btn is-primary" onClick={() => { go(main.name); setAdding(true); }}>
                  <Plus className="size-4" />
                  New {main.name.toLowerCase()}
                </button>
              )}
            </div>

            {/* The four figures a manager asks for first */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "0.625rem", flex: "none" }}>
              <button type="button" onClick={() => go(main.name)} className="cx-card is-link cx-kpi is-compact">
                <div className="cx-kpi-label">Open {main.plural.toLowerCase()}</div>
                <div className="cx-kpi-value">{openMain.length}</div>
                <div className="cx-kpi-note">{mainRows.length - openMain.length} closed · {mainRows.length} in total</div>
              </button>
              <div className="cx-card cx-kpi is-compact">
                <div className="cx-kpi-label">Needs attention</div>
                <div className="cx-kpi-value" style={urgent ? { color: "var(--cx-red)" } : attention.length ? { color: "var(--cx-amber)" } : undefined}>{attention.length}</div>
                <div className="cx-kpi-note">{[urgent && `${urgent} failed, held or late`, attention.length - urgent && `${attention.length - urgent} at risk or waiting`].filter(Boolean).join(" · ") || "Nothing is held, late or waiting"}</div>
              </div>
              <div className="cx-card cx-kpi is-compact">
                <div className="cx-kpi-label">{third.label}</div>
                <div className="cx-kpi-value" style={third.label !== "Kinds of record" ? { color: "var(--cx-amber)" } : undefined}>{third.n}</div>
                <div className="cx-kpi-note" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{third.note}</div>
              </div>
              <div className="cx-card cx-kpi is-compact">
                <div className="cx-kpi-label">{moneyField ? `Open ${moneyField.label.toLowerCase()}` : measured ? `${measured.t.plural}: ${measured.f.label.toLowerCase()}` : "Kinds of record"}</div>
                <div className="cx-kpi-value">{moneyField ? `$${openValue.toLocaleString("en-US")}` : measured ? fmt(measured.avg, true) : model.types.length}</div>
                <div className="cx-kpi-note">{moneyField ? (atRiskValue ? `${usd(atRiskValue)} of it on records needing attention` : `Across ${openMain.length} open ${main.plural.toLowerCase()}${mainRows.length > openMain.length ? `; ${usd(mainRows.reduce((n, r) => n + money(r.values[moneyField.label]), 0))} with closed` : ""}`) : measured ? `Average across ${measured.n} ${measured.t.plural.toLowerCase()}` : "Managed in this application"}</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 3fr) minmax(0, 2fr)", gridTemplateRows: "auto auto", gap: "0.625rem", flex: "none" }}>
              {/* The flow of the main record, stage by stage */}
              <div className="cx-card" style={{ padding: "0.75rem 1rem 0.875rem", minWidth: 0 }}>
                <div className="vw-flex vw-items-baseline vw-justify-between" style={{ gap: "0.75rem" }}>
                  <h2 className="cx-h2">{main.name} flow</h2>
                  <span className="cx-sub" style={{ whiteSpace: "nowrap" }}>
                    {left.filter((x) => x.n > 0).map((x) => `${x.n} ${x.st.toLowerCase()}`).join(" · ") || "None left the flow"}
                  </span>
                </div>
                {main.states.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: `repeat(${flow.length}, minmax(0, 1fr))`, gap: "0.375rem", marginTop: "0.75rem" }}>
                    {flow.map((f, i) => (
                      <button key={f.st} type="button" title={`Show ${f.st.toLowerCase()}`} onClick={() => { go(main.name); setStatusFilter(f.st); }} className="vw-flex vw-flex-col text-left ov-hit" style={{ gap: "0.25rem", padding: "0.5rem 0.5rem 0.4375rem", borderRadius: 6, border: "1px solid var(--cx-line)", minWidth: 0 }}>
                        <span style={{ fontSize: "0.75rem", color: "var(--cx-text-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.st}</span>
                        <span className="vw-flex vw-items-baseline" style={{ gap: "0.375rem" }}>
                          <span className="cx-num" style={{ fontSize: "1.25rem", fontWeight: 600, color: f.n ? "var(--cx-text)" : "var(--cx-text-3)" }}>{f.n}</span>
                          {f.stuck > 0 && <span className="cx-num" style={{ fontSize: "0.6875rem", fontWeight: 500, color: "var(--cx-red)" }}>{f.stuck} flagged</span>}
                        </span>
                        <span style={{ height: 4, borderRadius: 999, background: "var(--grayColor100)" }}>
                          <span style={{ display: "block", height: "100%", width: `${f.n ? Math.max(8, (f.n / maxFlow) * 100) : 0}%`, borderRadius: 999, background: stageColour(i) }} />
                        </span>
                        <span className="cx-num" style={{ fontSize: "0.6875rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{moneyField ? (f.n ? usd(f.value) : "—") : `${Math.round((f.n / Math.max(1, mainRows.length)) * 100)}% of ${main.plural.toLowerCase()}`}</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="cx-sub" style={{ marginTop: "0.5rem" }}>{mainRows.length} records held.</p>
                )}
              </div>

              {/* Today's work list: as tall as the panels beside it, scrolling inside, so it never stretches them */}
              <div style={{ gridRow: "span 2", position: "relative", minHeight: "16rem" }}>
              <div className="cx-card cx-scroll" style={{ position: "absolute", inset: 0, padding: "0.75rem 1rem" }}>
                <div className="vw-flex vw-items-baseline vw-justify-between">
                  <h2 className="cx-h2">Needs attention</h2>
                  <span className="cx-sub">{attention.length ? "Worst first" : ""}</span>
                </div>
                <div className="vw-flex vw-flex-col" style={{ marginTop: "0.5rem" }}>
                  {attention.map(({ t, r, why, tone }) => (
                    <button key={t.name + r.ref} type="button" onClick={() => { go(t.name); setOpenRef(r.ref); }} className="vw-flex vw-items-start text-left ov-hit" style={{ gap: "0.625rem", padding: "0.5rem 0", borderTop: "1px solid var(--grayColor100)", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", color: "var(--cx-text)", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{titleOf(t, r)}</span>
                        <span className="cx-num" style={{ display: "block", fontSize: "0.75rem", color: "var(--cx-text-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {t.name} {codeOf(t, r)}
                          {moneyField && t === main && r.values[moneyField.label] ? ` · ${r.values[moneyField.label]}` : ""}
                        </span>
                      </span>
                      <span className={`cx-badge ${tone} shrink-0`}>{why}</span>
                    </button>
                  ))}
                  {attention.length === 0 && <div style={{ padding: "1rem 0", fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>Nothing is held, late or waiting for a decision.</div>}
                </div>
              </div>
              </div>

              {/* Everything else worked on daily, and the main record by kind */}
              <div style={{ display: "grid", gridTemplateColumns: byChoice.length ? "minmax(0, 3fr) minmax(0, 2fr)" : "minmax(0, 1fr)", gap: "0.625rem", minHeight: 0 }}>
                <div className="cx-card cx-scroll" style={{ minHeight: 0 }}>
                  <div style={{ padding: "0.75rem 1rem 0.375rem" }}>
                    <h2 className="cx-h2">Across the operation</h2>
                  </div>
                  <table className="cx-table">
                    <tbody>
                      {glance.map(({ t, all, open, flagged, waits, avg }) => (
                        <tr key={t.name} onClick={() => go(t.name)}>
                          <td style={{ padding: "0.4375rem 0.5rem 0.4375rem 1rem", lineHeight: 1.35, width: "100%" }}>
                            <span style={{ display: "block", color: "var(--cx-text)", fontWeight: 500 }}>{t.plural}</span>
                            <span className="cx-num" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{t.states.length ? `${open} open of ${all.length}` : avg ?? `${all.length} held`}</span>
                            {t.states.length > 0 && (
                              <span className="vw-flex" style={{ width: "100%", maxWidth: "12rem", marginTop: "0.3125rem", gap: 1, height: 5, borderRadius: 999, overflow: "hidden", background: "var(--grayColor100)" }} title={[...t.states, ...t.exits].map((st) => `${st}: ${all.filter((r) => r.status === st).length}`).join(" · ")}>
                                {t.states.map((st, i) => {
                                  const n = all.filter((r) => r.status === st).length;
                                  return n ? <span key={st} style={{ flex: n, background: `color-mix(in srgb, var(--cx-brand) ${30 + Math.round((i / Math.max(1, t.states.length - 1)) * 70)}%, #fff)` }} /> : null;
                                })}
                                {t.exits.map((st) => {
                                  const n = all.filter((r) => r.status === st).length;
                                  return n ? <span key={st} style={{ flex: n, background: PROBLEM.test(st) ? "var(--cx-red)" : "var(--grayColor300)" }} /> : null;
                                })}
                              </span>
                            )}
                          </td>
                          <td style={{ padding: "0.4375rem 1rem 0.4375rem 0.5rem", whiteSpace: "nowrap", textAlign: "right" }}>
                            {flagged ? <span className="cx-badge is-amber">{flagged} flagged</span> : waits ? <span className="cx-badge is-blue">{waits} to approve</span> : <span className="cx-badge is-green">On track</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {byChoice.length > 0 && (
                  <div className="cx-card vw-flex vw-flex-col" style={{ padding: "0.75rem 1rem", minHeight: 0, gap: "0.625rem" }}>
                    <h2 className="cx-h2">{main.plural} by {choiceField!.label.toLowerCase()}</h2>
                    <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem", fontSize: "0.8125rem" }}>
                      {byChoice.slice(0, 5).map((x) => (
                        <div key={x.label}>
                          <div className="vw-flex vw-items-baseline" style={{ gap: "0.5rem" }}>
                            <span style={{ flex: 1, color: "var(--cx-text-2)" }}>{x.label}</span>
                            <span className="cx-num" style={{ color: "var(--cx-text-3)", fontSize: "0.75rem" }}>{x.n}</span>
                            {moneyField && <span className="cx-num" style={{ fontWeight: 500, color: "var(--cx-text)", minWidth: "3.5rem", textAlign: "right" }}>{usd(x.value)}</span>}
                          </div>
                          <span style={{ display: "block", height: 4, marginTop: 3, borderRadius: 999, background: "var(--grayColor100)" }}>
                            <span style={{ display: "block", height: "100%", width: `${Math.max(3, ((moneyField ? x.value : x.n) / maxChoice) * 100)}%`, borderRadius: 999, background: "var(--cx-brand)" }} />
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="vw-flex vw-justify-between" style={{ marginTop: "auto", paddingTop: "0.5rem", borderTop: "1px solid var(--grayColor100)", fontSize: "0.75rem", color: "var(--cx-text-3)", gap: "0.5rem" }}>
                      <span>{byChoice.length > 5 ? `Top 5 of ${byChoice.length} groups · ${mainRows.length} ${main.plural.toLowerCase()}` : `${mainRows.length} ${main.plural.toLowerCase()} in ${byChoice.length} ${byChoice.length === 1 ? "group" : "groups"}`}</span>
                      {moneyField && <span className="cx-num" style={{ color: "var(--cx-text)", fontWeight: 500 }}>{usd(byChoice.reduce((n, x) => n + x.value, 0))} in total</span>}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Three ways to read the same records: when work falls due, what it is made of, and how the parts perform */}
            {(weeks.length > 0 || mix.length > 0 || split.length > 0 || ranked) && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "0.625rem", flex: "none" }}>
                {weeks.length === 0 && mix.length > 0 && (
                  <div className="cx-card vw-flex vw-flex-col" style={{ padding: "0.75rem 1rem", minWidth: 0 }}>
                    <h2 className="cx-h2">Open and finished by kind of record</h2>
                    <div className="vw-flex" style={{ gap: "0.875rem", marginTop: "0.375rem", fontSize: "0.6875rem", color: "var(--cx-text-3)" }}>
                      {([["Open", "var(--vw-color-blue-600)"], ["Finished", "var(--vw-color-teal-600)"], ["Left the flow", "var(--grayColor300)"]] as const).map(([l, c]) => (
                        <span key={l} className="vw-flex vw-items-center" style={{ gap: "0.3125rem" }}>
                          <span style={{ width: 8, height: 8, borderRadius: 2, background: c }} />
                          {l}
                        </span>
                      ))}
                    </div>
                    <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem", margin: "0.625rem 0" }}>
                      {mix.map((m) => (
                        <button key={m.t.name} type="button" onClick={() => go(m.t.name)} title={`${m.t.plural}: ${m.open} open, ${m.done} finished, ${m.out} left the flow`} className="vw-flex vw-items-center text-left" style={{ gap: "0.5rem", fontSize: "0.75rem" }}>
                          <span style={{ width: "7.5rem", flex: "none", color: "var(--cx-text-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{m.t.plural}</span>
                          <span className="vw-flex" style={{ flex: 1, height: 10, gap: 2, borderRadius: 999, overflow: "hidden" }}>
                            {m.open > 0 && <span style={{ flex: m.open, background: "var(--vw-color-blue-600)" }} />}
                            {m.done > 0 && <span style={{ flex: m.done, background: "var(--vw-color-teal-600)" }} />}
                            {m.out > 0 && <span style={{ flex: m.out, background: "var(--grayColor300)" }} />}
                          </span>
                          <span className="cx-num" style={{ width: "3.25rem", textAlign: "right", color: "var(--cx-text)", fontWeight: 500 }}>{m.open}<span style={{ color: "var(--cx-text-3)", fontWeight: 400 }}> / {m.total}</span></span>
                        </button>
                      ))}
                    </div>
                    <div className="vw-flex vw-justify-between" style={{ ...{ marginTop: "auto", paddingTop: "0.5rem", borderTop: "1px solid var(--grayColor100)", fontSize: "0.75rem", color: "var(--cx-text-3)", gap: "0.5rem" }, marginTop: "auto" }}>
                      <span>{mix.reduce((n, m) => n + m.open, 0)} open across {mix.length} kinds of record</span>
                      <span className="cx-num" style={{ color: "var(--cx-text)", fontWeight: 500 }}>{Math.round((mix.reduce((n, m) => n + m.done, 0) / Math.max(1, mix.reduce((n, m) => n + m.total, 0))) * 100)}% finished</span>
                    </div>
                  </div>
                )}

                {weeks.length > 0 && (
                  <div className="cx-card" style={{ padding: "0.75rem 1rem 0.625rem", minWidth: 0 }}>
                    <div className="vw-flex vw-items-baseline vw-justify-between" style={{ gap: "0.5rem" }}>
                      <h2 className="cx-h2">Open {main.plural.toLowerCase()} by {timeField!.label.toLowerCase().replace(/\s*date$/, "")} week</h2>
                      <span className="cx-sub" style={{ whiteSpace: "nowrap" }}>{moneyField ? "Value" : "Count"}</span>
                    </div>
                    <div className="vw-flex" style={{ alignItems: "flex-end", gap: "0.25rem", height: "7.5rem", marginTop: "0.75rem", borderBottom: "1px solid var(--grayColor200)" }}>
                      {weeks.map((w) => (
                        <div key={w.label} title={`${w.late ? "Already late" : w.label === "Later" ? "After eight weeks" : `Week of ${w.label}`}: ${w.n} ${w.n === 1 ? main.name.toLowerCase() : main.plural.toLowerCase()}${moneyField ? `, ${usd(w.value)}` : ""}`} className="vw-flex vw-flex-col vw-items-center" style={{ flex: 1, height: "100%", justifyContent: "flex-end", gap: 3, minWidth: 0 }}>
                          {w.n > 0 && <span className="cx-num" style={{ fontSize: "0.6875rem", color: "var(--cx-text-2)" }}>{w.n}</span>}
                          <span style={{ width: "70%", maxWidth: 22, height: w.n ? `${Math.max(4, (w.value / maxWeek) * 78)}%` : 2, borderRadius: "4px 4px 0 0", background: w.late ? "var(--cx-red)" : w.n ? "var(--vw-color-blue-600)" : "var(--grayColor200)" }} />
                        </div>
                      ))}
                    </div>
                    <div className="vw-flex" style={{ gap: "0.25rem", marginTop: "0.3125rem" }}>
                      {weeks.map((w, i) => (
                        <span key={w.label} className="cx-num" style={{ flex: 1, textAlign: "center", fontSize: "0.625rem", color: w.late ? "var(--cx-red)" : "var(--cx-text-3)", whiteSpace: "nowrap", overflow: "hidden" }}>{w.late || w.label === "Later" || i % 2 === (weeks[0].late ? 1 : 0) ? w.label : ""}</span>
                      ))}
                    </div>
                  </div>
                )}

                {split.length > 0 && (
                  <div className="cx-card vw-flex vw-flex-col" style={{ padding: "0.75rem 1rem", minWidth: 0 }}>
                    <h2 className="cx-h2">{splitType.plural} by {splitField!.label.toLowerCase()}</h2>
                    <div className="vw-flex vw-items-center" style={{ gap: "1rem", margin: "0.625rem 0" }}>
                      <svg viewBox="0 0 120 120" width="112" height="112" role="img" aria-label={split.map((x) => `${x.label} ${x.n}`).join(", ")} style={{ flex: "none" }}>
                        {(() => {
                          const R = 48;
                          const C = 2 * Math.PI * R;
                          let at = 0;
                          return split.map((x, i) => {
                            const len = (x.n / splitTotal) * C;
                            const seg = (
                              <circle key={x.label} cx="60" cy="60" r={R} fill="none" stroke={x.label === "Other" ? "var(--grayColor300)" : CAT[i]} strokeWidth="14" strokeDasharray={`${Math.max(0, len - (split.length > 1 ? 2 : 0))} ${C}`} strokeDashoffset={-at} transform="rotate(-90 60 60)">
                                <title>{`${x.label}: ${x.n} (${Math.round((x.n / splitTotal) * 100)}%)`}</title>
                              </circle>
                            );
                            at += len;
                            return seg;
                          });
                        })()}
                        <text x="60" y="58" textAnchor="middle" style={{ fontSize: 22, fontWeight: 600, fill: "var(--cx-text)" }}>{splitTotal}</text>
                        <text x="60" y="76" textAnchor="middle" style={{ fontSize: 10, fill: "var(--cx-text-3)" }}>{splitType.plural.length <= 12 ? splitType.plural.toLowerCase() : "records"}</text>
                      </svg>
                      <div className="vw-flex vw-flex-col" style={{ gap: "0.375rem", flex: 1, minWidth: 0, fontSize: "0.8125rem" }}>
                        {split.map((x, i) => (
                          <div key={x.label} className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
                            <span style={{ width: 8, height: 8, borderRadius: 2, flex: "none", background: x.label === "Other" ? "var(--grayColor300)" : CAT[i] }} />
                            <span style={{ flex: 1, minWidth: 0, color: "var(--cx-text-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.label}</span>
                            <span className="cx-num" style={{ fontWeight: 500, color: "var(--cx-text)" }}>{x.n}</span>
                            <span className="cx-num" style={{ width: "2.5rem", textAlign: "right", color: "var(--cx-text-3)", fontSize: "0.75rem" }}>{Math.round((x.n / splitTotal) * 100)}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="vw-flex vw-justify-between" style={{ marginTop: "auto", paddingTop: "0.5rem", borderTop: "1px solid var(--grayColor100)", fontSize: "0.75rem", color: "var(--cx-text-3)", gap: "0.5rem" }}>
                      <span>Largest: {split[0].label}</span>
                      <span className="cx-num" style={{ color: "var(--cx-text)", fontWeight: 500 }}>{Math.round((split[0].n / splitTotal) * 100)}% of {splitType.plural.toLowerCase()}</span>
                    </div>
                  </div>
                )}

                {ranked && (
                  <button type="button" onClick={() => go(ranked.t.name)} className="cx-card is-link vw-flex vw-flex-col" style={{ padding: "0.75rem 1rem", minWidth: 0, textAlign: "left", justifyContent: "flex-start" }}>
                    <div className="vw-flex vw-items-baseline vw-justify-between" style={{ gap: "0.5rem" }}>
                      <h2 className="cx-h2">{ranked.t.plural} by {ranked.f.label.toLowerCase()}</h2>
                      <span className="cx-sub" style={{ whiteSpace: "nowrap" }}>{ranked.pct ? "Lowest first" : "Highest first"}</span>
                    </div>
                    <div style={{ position: "relative", marginTop: "0.625rem", width: "100%" }}>
                      {/* The average, as one reference line across every bar */}
                      <span title={`Average ${fmt(ranked.avg, ranked.pct, ranked.cash)}`} style={{ position: "absolute", top: 0, bottom: 0, left: `calc(7.5rem + (100% - 7.5rem - 3.25rem) * ${(ranked.avg - rankMin) / Math.max(1e-9, rankMax - rankMin)})`, borderLeft: "1px dashed var(--grayColor400)", zIndex: 1 }} />
                      <div className="vw-flex vw-flex-col" style={{ gap: "0.3125rem" }}>
                        {ranked.rows.map((x) => (
                          <div key={x.r.ref} title={`${x.label}: ${fmt(x.v, ranked.pct, ranked.cash)}`} className="vw-flex vw-items-center" style={{ gap: "0.5rem", fontSize: "0.75rem" }}>
                            <span style={{ width: "7rem", flex: "none", color: "var(--cx-text-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.label}</span>
                            <span style={{ flex: 1, height: 8, borderRadius: 999, background: "var(--grayColor100)" }}>
                              <span style={{ display: "block", height: "100%", width: rankPos(x.v), borderRadius: 999, background: ranked.pct && x.v < ranked.avg ? "var(--vw-color-orange-600)" : "var(--vw-color-teal-600)" }} />
                            </span>
                            <span className="cx-num" style={{ width: "2.75rem", textAlign: "right", fontWeight: 500, color: "var(--cx-text)" }}>{fmt(x.v, ranked.pct, ranked.cash)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="cx-sub" style={{ marginTop: "0.5rem", fontSize: "0.6875rem" }}>
                      Dashed line: average {fmt(ranked.avg, ranked.pct, ranked.cash)}{ranked.pct ? " · below average in orange" : ""}
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {type && !open && (
          <div className="cx-card" style={{ overflow: "hidden" }}>
            <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "0.875rem 1rem", borderBottom: "1px solid var(--cx-line)", flexWrap: "wrap" }}>
              <div style={{ marginRight: "auto" }}>
                <h2 className="cx-h2">{type.plural}</h2>
                <p className="cx-sub">{type.about}</p>
              </div>
              <label className="cx-search" style={{ width: "14rem" }}>
                <Search className="size-4" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${type.plural.toLowerCase()}`} />
              </label>
              {type.states.length > 0 && (
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="cx-btn" style={{ paddingRight: "0.5rem" }}>
                  {["All", ...type.states, ...type.exits].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              )}
              {canCreate ? (
                <button type="button" className="cx-btn is-primary" onClick={() => setAdding(true)}>
                  <Plus className="size-4" />
                  New {type.name.toLowerCase()}
                </button>
              ) : (
                <span className="cx-sub">{role} cannot add {type.plural.toLowerCase()}</span>
              )}
            </div>
            <table className="cx-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  {type.fields.filter((f) => f.kind !== "long").slice(0, 5).map((f) => (
                    <th key={f.label}>{f.label}</th>
                  ))}
                  {type.states.length > 0 && <th>Status</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.ref} onClick={() => setOpenRef(r.ref)}>
                    <td className="cx-num" style={{ color: "var(--cx-text-3)" }}>{r.ref}</td>
                    {type.fields.filter((f) => f.kind !== "long").slice(0, 5).map((f, i) => (
                      <td key={f.label} style={i === 0 ? { color: "var(--cx-text)", fontWeight: 500 } : undefined}>{asShown(f.kind, r.values[f.label])}</td>
                    ))}
                    {type.states.length > 0 && (
                      <td>
                        <span className={`cx-badge ${statusTone(type, r.status)}`}>{r.status}</span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {shown.length === 0 && <div style={{ padding: "2.5rem", textAlign: "center", color: "var(--cx-text-3)", fontSize: "0.875rem" }}>Nothing matches. Clear the search or the status filter.</div>}
          </div>
        )}

        {type && open && <RecordPage type={type} row={open} role={role} canApprove={canApprove} canWork={canCreate || canApprove} onBack={() => setOpenRef(null)} onStatus={(to) => setStatus(type, open.ref, to)} />}
      </div>

      {type && adding && (
        <NewRecord
          type={type}
          store={store}
          onClose={() => setAdding(false)}
          onSave={(values) => {
            const ref = `${type.rows[0]?.ref.split("-")[0] ?? "REC"}-${3000 + store[type.name].length}`;
            setStore((s) => ({ ...s, [type.name]: [{ ref, status: type.states[0] ?? "Active", values, history: [`Created by ${role}, ${TODAY}`] }, ...s[type.name]] }));
            setAdding(false);
            setOpenRef(ref);
          }}
        />
      )}
    </div>
  );
}

function RecordPage({ type, row, role, canApprove, canWork, onBack, onStatus }: { type: PreviewRecordType; row: Row; role: string; canApprove: boolean; canWork: boolean; onBack: () => void; onStatus: (to: string) => void }) {
  const i = type.states.indexOf(row.status);
  const next = i >= 0 && i < type.states.length - 1 ? type.states[i + 1] : undefined;
  const needsApproval = next ? type.approvalStates.includes(next) : false;
  const allowed = next ? (needsApproval ? canApprove : canWork) : false;
  const closed = type.exits.includes(row.status) || (i === type.states.length - 1 && i >= 0);
  return (
    <div className="vw-flex vw-flex-col" style={{ gap: "0.75rem" }}>
      <button type="button" onClick={onBack} className="cx-btn is-ghost is-sm" style={{ alignSelf: "flex-start" }}>
        Back to {type.plural.toLowerCase()}
      </button>
      <div className="cx-card is-pad">
        <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", flexWrap: "wrap" }}>
          <div style={{ marginRight: "auto" }}>
            <div className="cx-eyebrow cx-num">{type.name} {row.ref}</div>
            <h1 className="cx-h1" style={{ fontSize: "1.375rem", marginTop: "0.125rem" }}>{row.values[type.fields[0].label]}</h1>
          </div>
          {type.states.length > 0 && <span className={`cx-badge ${statusTone(type, row.status)}`}>{row.status}</span>}
          {next && (
            <button type="button" className="cx-btn is-primary" disabled={!allowed} style={!allowed ? { opacity: 0.45, cursor: "not-allowed" } : undefined} onClick={() => onStatus(next)}>
              {needsApproval ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
              {needsApproval ? `Approve: move to ${next}` : `Move to ${next}`}
            </button>
          )}
          {!closed && type.exits[0] && canApprove && (
            <button type="button" className="cx-btn" onClick={() => onStatus(type.exits[0])}>
              <Ban className="size-4" />
              Mark {type.exits[0].toLowerCase()}
            </button>
          )}
        </div>
        {next && !allowed && <p className="cx-sub" style={{ marginTop: "0.5rem" }}>{needsApproval ? `Moving to ${next} needs an approver. You are signed in as ${role}.` : `${role} can view this record but not change it.`}</p>}
        {type.states.length > 0 && (
          <div className="vw-flex" style={{ gap: "0.25rem", marginTop: "1rem" }}>
            {type.states.map((s, k) => (
              <div key={s} style={{ flex: 1 }}>
                <div style={{ height: 6, borderRadius: 999, background: i >= 0 && k <= i ? "var(--cx-brand)" : "var(--grayColor200)" }} />
                <div style={{ marginTop: "0.375rem", fontSize: "0.75rem", fontWeight: k === i ? 600 : 400, color: k === i ? "var(--cx-text)" : "var(--cx-text-3)" }}>{s}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "0.75rem" }}>
        <div className="cx-card is-pad" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.875rem 1.5rem" }}>
          {type.fields.map((f) => (
            <div key={f.label} style={f.kind === "long" ? { gridColumn: "1 / -1" } : undefined}>
              <div className="cx-eyebrow">{f.label}</div>
              <div style={{ marginTop: "0.125rem", fontSize: "0.875rem", color: "var(--cx-text)" }}>{asShown(f.kind, row.values[f.label])}</div>
            </div>
          ))}
        </div>
        <div className="cx-card is-pad">
          <h2 className="cx-h2 vw-flex vw-items-center" style={{ gap: "0.375rem" }}>
            <History className="size-4" />
            History
          </h2>
          <ul style={{ margin: "0.75rem 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "0.5rem", fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>
            {row.history.map((h, k) => (
              <li key={k}>{h}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function NewRecord({ type, store, onClose, onSave }: { type: PreviewRecordType; store: Store; onClose: () => void; onSave: (v: Record<string, string>) => void }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const first = type.fields[0].label;
  const set = (k: string, v: string) => setValues((x) => ({ ...x, [k]: v }));
  const input = { width: "100%", height: "2.25rem", padding: "0 0.625rem", borderRadius: 8, border: "1px solid var(--cx-line-strong)", fontSize: "0.875rem", background: "#fff" } as const;
  return (
    <div className="fixed inset-0 z-50 vw-flex vw-items-center vw-justify-center" style={{ background: "rgba(11,16,32,0.45)", padding: "2rem" }} onClick={onClose}>
      <div className="cx-card vw-flex vw-flex-col" style={{ width: "min(40rem, 100%)", maxHeight: "88vh", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
        <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "0.875rem 1.25rem", borderBottom: "1px solid var(--cx-line)" }}>
          <h2 className="cx-h2">New {type.name.toLowerCase()}</h2>
          <button type="button" title="Close" onClick={onClose} className="cx-btn is-ghost is-icon is-sm">
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto" style={{ padding: "1.25rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.875rem 1rem" }}>
          {type.fields.map((f) => (
            <label key={f.label} style={f.kind === "long" ? { gridColumn: "1 / -1" } : undefined}>
              <div style={{ marginBottom: "0.25rem", fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text-2)" }}>
                {f.label}
                {f.label === first && " (required)"}
              </div>
              {f.kind === "choice" || f.kind === "yesno" || f.kind === "link" ? (
                <select style={input} value={values[f.label] ?? ""} onChange={(e) => set(f.label, e.target.value)}>
                  <option value="">Select</option>
                  {(f.kind === "yesno" ? ["Yes", "No"] : f.kind === "link" ? (store[f.linksTo ?? ""] ?? []).map((r) => Object.values(r.values)[0]) : f.options ?? []).map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : f.kind === "long" ? (
                <textarea rows={3} style={{ ...input, height: "auto", padding: "0.5rem 0.625rem" }} value={values[f.label] ?? ""} onChange={(e) => set(f.label, e.target.value)} />
              ) : (
                <input type={f.kind === "date" ? "date" : f.kind === "number" || f.kind === "money" || f.kind === "percent" ? "number" : "text"} style={input} value={values[f.label] ?? ""} onChange={(e) => set(f.label, e.target.value)} />
              )}
              {tried && f.label === first && !values[first]?.trim() && <div style={{ marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--cx-red)" }}>Enter {first.toLowerCase()} to continue.</div>}
            </label>
          ))}
        </div>
        <div className="vw-flex vw-justify-end" style={{ gap: "0.5rem", padding: "0.75rem 1.25rem", borderTop: "1px solid var(--cx-line)" }}>
          <button type="button" className="cx-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="cx-btn is-primary"
            onClick={() => {
              if (!values[first]?.trim()) return setTried(true);
              onSave(Object.fromEntries(type.fields.map((f) => [f.label, f.kind === "money" && values[f.label] ? `$${Number(values[f.label]).toLocaleString("en-US")}` : values[f.label] ?? ""])));
            }}
          >
            Save {type.name.toLowerCase()}
          </button>
        </div>
      </div>
    </div>
  );
}
