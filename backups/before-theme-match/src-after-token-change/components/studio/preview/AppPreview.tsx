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

const TODAY = "01 Dec 2026";

export function AppPreview({ data, startPage, startRole }: { data: AppData; startPage?: string; startRole?: string }) {
  const model = data.preview!;
  const [store, setStore] = useState<Store>(() => Object.fromEntries(model.types.map((t) => [t.name, t.rows.map((r) => ({ ...r, history: [`Created as ${r.status}`] }))])));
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
  const mainRows = store[main.name];
  const openMain = mainRows.filter((r) => isOpen(main, r));
  const waiting = model.types.flatMap((t) => store[t.name].filter((r) => t.approvalStates.includes(t.states[t.states.indexOf(r.status) + 1])).map((r) => ({ t, r })));
  const dateField = main.fields.find((f) => f.kind === "date");
  const moneyField = main.fields.find((f) => f.kind === "money");
  const choiceField = main.fields.find((f) => f.kind === "choice");
  const overdue = dateField ? openMain.filter((r) => r.values[dateField.label] && Date.parse(r.values[dateField.label]) < Date.parse(TODAY)) : [];
  const money = (v: string) => Number((v ?? "").replace(/[^0-9.-]/g, "")) || 0;
  const openValue = moneyField ? openMain.reduce((n, r) => n + money(r.values[moneyField.label]), 0) : 0;
  const statuses = [...main.states, ...main.exits];
  const byStatus = statuses.map((st) => ({ label: st, n: mainRows.filter((r) => r.status === st).length }));
  const byChoice = choiceField ? (choiceField.options ?? []).map((o) => ({ label: o, n: mainRows.filter((r) => r.values[choiceField.label] === o).length })).filter((x) => x.n > 0) : [];
  // The menu leads with the records people work on daily; the rest sit under one heading.
  const CORE = 5;
  const coreTypes = model.types.slice(0, CORE);
  const moreTypes = model.types.slice(CORE);
  const showMore = moreOpen || moreTypes.some((t) => t.name === page);
  // One hue, deepening as work moves through its stages; anything that left the flow is grey.
  const stageColour = (label: string) => {
    if (main.exits.includes(label)) return "var(--grayColor300)";
    const i = main.states.indexOf(label);
    return `color-mix(in srgb, var(--cx-brand) ${35 + Math.round((i / Math.max(1, main.states.length - 1)) * 65)}%, #fff)`;
  };
  const byChoiceValue = byChoice.map((x) => ({ ...x, value: moneyField ? mainRows.filter((r) => r.values[choiceField!.label] === x.label).reduce((n, r) => n + money(r.values[moneyField.label]), 0) : x.n })).sort((a, b) => b.value - a.value);
  const maxChoice = Math.max(1, ...byChoiceValue.map((x) => x.value));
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
  const navHead = { padding: "0.875rem 0.625rem 0.25rem", fontSize: "0.6875rem", fontWeight: 600, color: "#6b7690" } as const;
  const today = new Date(Date.parse(TODAY)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="cx vw-flex flex-1" style={{ minHeight: 0, background: "var(--cx-canvas)" }}>
      {/* The application's own menu */}
      <aside className="vw-flex vw-flex-col shrink-0" style={{ width: "13rem", padding: "0.875rem 0.5rem", gap: "1px", background: "#0b1020", color: "#b3bccf", overflowY: "auto" }}>
        <div style={{ padding: "0.125rem 0.625rem 0.75rem", color: "#fff", fontWeight: 600, fontSize: "0.9375rem", lineHeight: 1.3 }}>{data.title}</div>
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
                <p className="cx-sub">{today} · signed in as {role}</p>
              </div>
              {canCreate && (
                <button type="button" className="cx-btn is-primary" onClick={() => { go(main.name); setAdding(true); }}>
                  <Plus className="size-4" />
                  New {main.name.toLowerCase()}
                </button>
              )}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "0.625rem", flex: "none" }}>
              <button type="button" onClick={() => go(main.name)} className="cx-card is-link cx-kpi is-compact">
                <div className="cx-kpi-label">Open {main.plural.toLowerCase()}</div>
                <div className="cx-kpi-value">{openMain.length}</div>
                <div className="cx-kpi-note">{mainRows.length} in total, {mainRows.length - openMain.length} closed</div>
              </button>
              <div className="cx-card cx-kpi is-compact">
                <div className="cx-kpi-label">Waiting for a decision</div>
                <div className="cx-kpi-value" style={waiting.length ? { color: "var(--cx-amber)" } : undefined}>{waiting.length}</div>
                <div className="cx-kpi-note">Across {model.types.filter((t) => t.approvalStates.length).length} kinds of record</div>
              </div>
              <div className="cx-card cx-kpi is-compact">
                <div className="cx-kpi-label">Overdue</div>
                <div className="cx-kpi-value" style={overdue.length ? { color: "var(--cx-red)" } : undefined}>{overdue.length}</div>
                <div className="cx-kpi-note">{overdue.length ? "Still open after the date passed" : dateField ? `None past the ${dateField.label.toLowerCase()} date` : "Nothing is late"}</div>
              </div>
              <div className="cx-card cx-kpi is-compact">
                <div className="cx-kpi-label">{moneyField ? `Open ${moneyField.label.toLowerCase()}` : `Kinds of record`}</div>
                <div className="cx-kpi-value">{moneyField ? `$${openValue.toLocaleString("en-US")}` : model.types.length}</div>
                <div className="cx-kpi-note">{moneyField ? `Total across open ${main.plural.toLowerCase()}` : "Managed in this application"}</div>
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "3fr 2fr", gap: "0.625rem", flex: "none" }}>
              <div className="cx-card" style={{ padding: "0.75rem 1rem", minWidth: 0 }}>
                <h2 className="cx-h2">Where {main.plural.toLowerCase()} are</h2>
                <div className="vw-flex" style={{ gap: 2, height: "0.625rem", marginTop: "0.75rem", borderRadius: 999, overflow: "hidden" }}>
                  {byStatus.filter((x) => x.n > 0).map((x) => (
                    <span key={x.label} title={`${x.label}: ${x.n}`} style={{ flex: x.n, background: stageColour(x.label) }} />
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(6.75rem, 1fr))", gap: "0.25rem 0.75rem", marginTop: "0.625rem" }}>
                  {byStatus.map((x) => (
                    <button key={x.label} type="button" title={`Show ${x.label.toLowerCase()}`} onClick={() => { go(main.name); setStatusFilter(x.label); }} className="vw-flex vw-items-baseline text-left" style={{ gap: "0.375rem", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                      <span style={{ width: 8, height: 8, borderRadius: 2, background: stageColour(x.label), flex: "none", alignSelf: "center" }} />
                      <span style={{ flex: 1, color: "var(--cx-text-2)" }}>{x.label}</span>
                      <span className="cx-num" style={{ fontWeight: 600, color: "var(--cx-text)" }}>{x.n}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="cx-card" style={{ padding: "0.75rem 1rem", minWidth: 0 }}>
                <h2 className="cx-h2">{choiceField ? `${moneyField ? moneyField.label.replace(/^./, (ch) => ch.toUpperCase()) : main.plural} by ${choiceField.label.toLowerCase()}` : "Records held"}</h2>
                {byChoiceValue.length > 0 ? (
                  <div style={{ display: "grid", gridTemplateColumns: "max-content minmax(2rem, 1fr) max-content", alignItems: "center", gap: "0.4375rem 0.625rem", marginTop: "0.75rem", fontSize: "0.8125rem" }}>
                    {byChoiceValue.slice(0, 5).map((x) => (
                      <div key={x.label} style={{ display: "contents" }}>
                        <span style={{ color: "var(--cx-text-2)" }}>{x.label}</span>
                        <span style={{ height: 6, borderRadius: 999, background: "var(--grayColor100)" }}>
                          <span style={{ display: "block", height: "100%", width: `${Math.max(3, (x.value / maxChoice) * 100)}%`, borderRadius: 999, background: "var(--cx-brand)" }} />
                        </span>
                        <span className="cx-num" style={{ textAlign: "right", fontWeight: 600, color: "var(--cx-text)" }}>{moneyField ? `$${Math.round(x.value / 1000).toLocaleString("en-US")}k` : x.value}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <ul style={{ margin: "0.75rem 0 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "0.375rem", fontSize: "0.8125rem" }}>
                    {model.types.slice(0, 5).map((t) => (
                      <li key={t.name} className="vw-flex vw-justify-between">
                        <span style={{ color: "var(--cx-text-2)" }}>{t.plural}</span>
                        <span className="cx-num" style={{ fontWeight: 600 }}>{store[t.name].length}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 3fr", gap: "0.625rem", flex: 1, minHeight: "9.5rem" }}>
              <div className="cx-card cx-scroll" style={{ padding: "0.75rem 1rem" }}>
                <h2 className="cx-h2">Needs attention</h2>
                                <div className="vw-flex vw-flex-col" style={{ marginTop: "0.5rem" }}>
                  {[...waiting.map((w) => ({ ...w, why: "Needs approval" })), ...overdue.map((r) => ({ t: main, r, why: "Late" }))].slice(0, 6).map(({ t, r, why }) => (
                    <button key={t.name + r.ref + why} type="button" onClick={() => { go(t.name); setOpenRef(r.ref); }} className="vw-flex vw-items-start text-left ov-hit" style={{ gap: "0.625rem", padding: "0.4375rem 0", borderTop: "1px solid var(--grayColor100)", fontSize: "0.8125rem", lineHeight: 1.35 }}>
                      <span style={{ width: 7, height: 7, marginTop: "0.3125rem", borderRadius: 999, background: why === "Late" ? "var(--cx-red)" : "var(--cx-amber)", flex: "none" }} />
                      <span style={{ flex: 1 }}>
                        <span style={{ display: "block", color: "var(--cx-text)", fontWeight: 500 }}>{r.values[t.fields[0].label]}</span>
                        <span style={{ color: "var(--cx-text-3)" }}>{why === "Late" ? "Late" : "Waiting for approval"} · {t.name} {r.ref}</span>
                      </span>
                    </button>
                  ))}
                  {waiting.length + overdue.length === 0 && <div style={{ padding: "1rem 0", fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>Nothing needs attention right now.</div>}
                </div>
              </div>
              <div className="cx-card cx-scroll">
                <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "0.625rem 1rem 0.5rem" }}>
                  <h2 className="cx-h2">Latest {main.plural.toLowerCase()}</h2>
                  <button type="button" className="cx-btn is-sm" onClick={() => go(main.name)}>
                    See all
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
                <table className="cx-table">
                  <tbody>
                    {mainRows.slice(0, 5).map((r) => (
                      <tr key={r.ref} onClick={() => { go(main.name); setOpenRef(r.ref); }}>
                        <td style={{ padding: "0.4375rem 0.5rem 0.4375rem 1rem", lineHeight: 1.35, width: "100%" }}>
                          <span style={{ display: "block", color: "var(--cx-text)", fontWeight: 600 }}>{r.values[main.fields[0].label]}</span>
                          <span className="cx-num" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{r.ref}</span>
                        </td>
                        {moneyField && <td className="cx-num" style={{ padding: "0.4375rem 0.5rem", textAlign: "right", whiteSpace: "nowrap" }}>{r.values[moneyField.label]}</td>}
                        <td style={{ padding: "0.4375rem 1rem 0.4375rem 0.5rem", whiteSpace: "nowrap" }}>
                          <span className={`cx-badge ${statusTone(main, r.status)}`}>{r.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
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
                      <td key={f.label} style={i === 0 ? { color: "var(--cx-text)", fontWeight: 600 } : undefined}>{r.values[f.label] || "—"}</td>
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
              <div style={{ marginTop: "0.125rem", fontSize: "0.875rem", color: "var(--cx-text)" }}>{row.values[f.label] || "—"}</div>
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
              <div style={{ marginBottom: "0.25rem", fontSize: "0.8125rem", fontWeight: 550, color: "var(--cx-text-2)" }}>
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
