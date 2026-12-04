import { useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Plus, GitBranch, Search, LayoutList, LayoutGrid, ChevronRight, ArrowRight, AppWindow, FileCode2, Play, Check } from "lucide-react";
import { catalog, PLATFORM_ORDER, PLATFORM_TOTAL, TOTAL_APPS } from "../data/catalog";
import type { CatalogCard, PlatformKey } from "../data/types";
import { authorFullName, timeAgo } from "../lib/utils";
import { CreateAppDialog } from "../components/landing/CreateAppDialog";
import { GitImportDialog } from "../components/landing/GitImportDialog";
import { ConsoleShell } from "../components/console/ConsoleShell";
import { projectProgress, type ProjectProgress, type ProjectStatusKey } from "../lib/projectStatus";
import { STAGE_GUIDE, SHOW_OPERATE, type GuideStage } from "../lib/studioGuide";

/**
 * Home: what the product does (one sentence and the four stages), where the work
 * stands (headline numbers), then every project with its status and progress.
 */

const CURRENT_USER = "Mohak";

const AREA: Record<string, string> = { ns: "Network", os: "Operations", es: "Enterprise" };

const STATUS: Record<ProjectStatusKey, { label: string; tone: string; explain: string }> = {
  live: { label: "Live", tone: "is-green", explain: "Running in production" },
  building: { label: "In build", tone: "is-blue", explain: "Application is being generated" },
  generating: { label: "Generating", tone: "is-violet", explain: "Code Singularity is writing the design now" },
  designing: { label: "In design", tone: "is-amber", explain: "Requirements signed off, design under way" },
  planning: { label: "Planning", tone: "", explain: "Requirements being gathered" },
};

type StatusFilter = "all" | "live" | "progress" | "planning";
const FILTERS: { key: StatusFilter; label: string; match: (s: ProjectStatusKey) => boolean }[] = [
  { key: "all", label: "All", match: () => true },
  { key: "live", label: "Live", match: (s) => s === "live" },
  { key: "progress", label: "In progress", match: (s) => s === "building" || s === "designing" || s === "generating" },
  { key: "planning", label: "Planning", match: (s) => s === "planning" },
];

/**
 * A description shortened to its opening clause, so a card never ends in "…": the text up to
 * the first comma, dash or full stop after a sensible length. If that is still too long, it is
 * cut at a word and any dangling joining word is dropped.
 */
function summary(description: string, max = 118): string {
  const text = description.replace(/\*\*/g, "").trim();
  const sentence = text.match(/^.*?[.!?](?=\s|$)/)?.[0];
  if (sentence && sentence.length <= max) return sentence;
  const breakAt = text.slice(40).search(/, | — |\. |\.$/);
  let clause = breakAt >= 0 ? text.slice(0, 40 + breakAt) : text.replace(/\.$/, "");
  if (clause.length > max) {
    clause = clause.slice(0, max);
    clause = clause.slice(0, clause.lastIndexOf(" ")).replace(/(\s+(and|or|to|for|with|from|the|a|an|of|in|on|by|that|which))+$/i, "");
  }
  return `${clause.replace(/[,;:\s]+$/, "")}.`;
}

const STAGES: GuideStage[] = SHOW_OPERATE ? ["think", "create", "deploy", "operate"] : ["think", "create", "deploy"];

function nextStep(p: ProjectProgress): string {
  const cur = p.stages.find((s) => s.state === "current" || s.state === "generating");
  return p.status === "live" ? SHOW_OPERATE ? "Running; changes go through Operate" : "Running" : cur ? `Now in ${cur.label}` : "";
}

function Track({ p }: { p: ProjectProgress }) {
  return (
    <div className="cx-track" title={p.stages.map((s) => `${s.label}: ${s.state === "done" ? "done" : s.state === "upcoming" ? "not started" : "in progress"}`).join(" · ")}>
      {p.stages.map((s) => (
        <span key={s.label} className={s.state === "done" ? "is-done" : s.state === "upcoming" ? "" : "is-current"} />
      ))}
    </div>
  );
}

export default function Landing({ platform, createMode = "agent" }: { platform?: PlatformKey; createMode?: "agent" | "git" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [mineOnly, setMineOnly] = useState(false);
  // Cards are the default; the list is the denser alternative.
  const [view, setView] = useState<"list" | "grid">("grid");
  const [dialog, setDialog] = useState<"agent" | "git" | null>(null);

  const modernize = createMode === "git";
  const area = platform ? AREA[platform.slice(0, 2)] : undefined;
  const total = platform ? PLATFORM_TOTAL[platform] : TOTAL_APPS;

  const scoped = useMemo(() => {
    const list: CatalogCard[] = platform
      ? (() => {
          const byId = new Map(catalog.map((c) => [c.id, c]));
          return PLATFORM_ORDER[platform].map((id) => byId.get(id)).filter((c): c is CatalogCard => Boolean(c));
        })()
      : catalog;
    return list.map((card) => ({ card, progress: projectProgress(card) }));
  }, [platform]);

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, scoped.filter((r) => f.match(r.progress.status)).length])) as Record<StatusFilter, number>, [scoped]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const f = FILTERS.find((x) => x.key === status)!;
    return scoped.filter(
      ({ card, progress }) =>
        f.match(progress.status) &&
        (!q || card.title.toLowerCase().includes(q) || card.description.toLowerCase().includes(q)) &&
        (!mineOnly || card.author.toLowerCase() === CURRENT_USER.toLowerCase()),
    );
  }, [scoped, query, status, mineOnly]);

  // Headline numbers are the loaded sample's shares applied to the product total.
  const share = (n: number) => Math.round((n / Math.max(scoped.length, 1)) * total);
  const pct = (n: number) => `${Math.round((n / Math.max(scoped.length, 1)) * 100)}% of all applications`;

  const open = (card: CatalogCard) => navigate(`/app/${card.id}`, { state: { from: location.pathname } });
  const isModern = (card: CatalogCard) => modernize || (!!card.platforms?.length && card.platforms.every((p) => p.endsWith("m")));

  return (
    <ConsoleShell>
      <div className="cx-page is-fit">
        <div className="cx-page-inner">
          {/* What this is, how it works, and where the work stands */}
          <section className="cx-card" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr)", flex: "none", overflow: "hidden", background: "linear-gradient(100deg, color-mix(in srgb, var(--cx-brand) 8%, #fff) 0%, #fff 46%)" }}>
            {/* What it is */}
            <div className="vw-flex vw-flex-col vw-justify-center" style={{ padding: "0.875rem 1.25rem", minWidth: 0 }}>
              <h1 className="cx-h1" style={{ fontSize: "1.25rem", lineHeight: 1.3 }}>
                {modernize ? "Application modernization" : "Application development"}
              </h1>
              <p style={{ margin: "0.25rem 0 0", fontSize: "0.8125rem", lineHeight: 1.45, color: "var(--cx-text-2)" }}>
                {modernize ? "Existing systems are analysed from their source code, documented and rebuilt." : "New applications are specified, built and released to production."}
              </p>
            </div>

            {/* How it works: the stages every project moves through */}
            <ol className="vw-flex vw-items-start" style={{ margin: 0, padding: "0.875rem 1rem", listStyle: "none", borderLeft: "1px solid var(--cx-line)", alignSelf: "stretch", alignItems: "center" }}>
              {STAGES.map((k, i) => {
                const g = STAGE_GUIDE[k];
                return (
                  <li key={k} title={g.question} className="vw-flex vw-flex-col vw-items-center" style={{ flex: 1, minWidth: 0, gap: "0.3125rem", position: "relative" }}>
                    {i > 0 && <span style={{ position: "absolute", top: "0.9375rem", right: "50%", width: "100%", height: 2, background: "var(--cx-brand-line)" }} />}
                    <span style={{ position: "relative", zIndex: 1, display: "grid", placeItems: "center", width: "1.875rem", height: "1.875rem", borderRadius: 999, background: "#fff", border: "1.5px solid var(--cx-brand)", color: "var(--cx-brand)" }}>
                      <g.Icon className="size-4" />
                    </span>
                    <span style={{ fontSize: "0.75rem", lineHeight: 1.3, fontWeight: 500, color: "var(--cx-text)", textAlign: "center" }}>{g.label}</span>
                    <span style={{ fontSize: "0.6875rem", color: "var(--cx-text-3)", textAlign: "center" }}>{g.plain}</span>
                  </li>
                );
              })}
            </ol>

            {/* Where the work stands; each figure filters the list below */}
            <div className="vw-flex vw-flex-col vw-justify-center" style={{ padding: "0.75rem 1.25rem", borderLeft: "1px solid var(--cx-line)", minWidth: 0 }}>
              {(() => {
                const parts: [string, StatusFilter, number, string][] = [
                  ["Live", "live", counts.live, "var(--cx-green)"],
                  ["Being built", "progress", counts.progress, "var(--cx-brand)"],
                  ["Planning", "planning", counts.planning, "var(--grayColor400)"],
                ];
                return (
                  <>
                    <div className="vw-flex" style={{ gap: "0.25rem" }}>
                      <button type="button" onClick={() => setStatus("all")} title="Show all projects" className="text-left ov-hit" style={{ flex: "none", padding: "0.125rem 0.875rem 0.125rem 0", borderRadius: 6, whiteSpace: "nowrap" }}>
                        <span className="cx-num" style={{ display: "block", fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.15, color: "var(--cx-text)" }}>{total.toLocaleString()}</span>
                        <span style={{ display: "block", fontSize: "0.75rem", lineHeight: 1.3, color: "var(--cx-text-2)" }}>Total applications</span>
                      </button>
                      {parts.map(([l, key, n, colour]) => (
                        <button key={l} type="button" onClick={() => setStatus(key)} title={`Show ${l.toLowerCase()} projects`} className="text-left ov-hit" style={{ flex: 1, padding: "0.125rem 0.5rem", borderRadius: 6, borderLeft: "1px solid var(--grayColor100)" }}>
                          <span className="cx-num" style={{ display: "block", fontSize: "1.25rem", fontWeight: 600, letterSpacing: "-0.02em", lineHeight: 1.38, color: "var(--cx-text)" }}>{share(n).toLocaleString()}</span>
                          <span className="vw-flex vw-items-center" style={{ gap: "0.3125rem", fontSize: "0.75rem", color: "var(--cx-text-2)", whiteSpace: "nowrap" }}>
                            <span style={{ width: 7, height: 7, borderRadius: 999, background: colour }} />
                            {l}
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="vw-flex" style={{ gap: 2, height: "0.375rem", marginTop: "0.5rem", borderRadius: 999, overflow: "hidden" }}>
                      {parts.map(([l, , n, colour]) => (
                        <span key={l} title={`${l}: ${pct(n)}`} style={{ flex: Math.max(n, 0.01), background: colour }} />
                      ))}
                    </div>
                  </>
                );
              })()}
            </div>
          </section>

          {/* Projects */}
          <section className="cx-card" style={{ overflow: "hidden", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flex: "none", padding: "0.625rem 1rem", borderBottom: "1px solid var(--cx-line)", flexWrap: "wrap" }}>
              <div style={{ marginRight: "0.5rem" }}>
                <h2 className="cx-h2">Projects</h2>
                <p className="cx-sub cx-num">
                  Showing {rows.length} of {total.toLocaleString()}
                </p>
              </div>
              <div className="cx-seg">
                {FILTERS.map((f) => (
                  <button key={f.key} type="button" className={status === f.key ? "is-on" : ""} onClick={() => setStatus(f.key)}>
                    {f.label}
                    <span className="cx-seg-count">{counts[f.key]}</span>
                  </button>
                ))}
              </div>
              <div className="cx-seg">
                <button type="button" className={!mineOnly ? "is-on" : ""} onClick={() => setMineOnly(false)}>
                  Everyone
                </button>
                <button type="button" className={mineOnly ? "is-on" : ""} onClick={() => setMineOnly(true)}>
                  Mine
                </button>
              </div>
              <label className="cx-search" style={{ marginLeft: "auto", width: "18rem" }}>
                <Search className="size-4" />
                <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name or what it does" />
              </label>
              <div className="cx-seg">
                <button type="button" title="Card view" className={view === "grid" ? "is-on" : ""} onClick={() => setView("grid")}>
                  <LayoutGrid className="size-4" />
                </button>
                <button type="button" title="List view" className={view === "list" ? "is-on" : ""} onClick={() => setView("list")}>
                  <LayoutList className="size-4" />
                </button>
              </div>
              <button
                type="button"
                className="cx-btn is-primary"
                style={{ padding: "0 0.625rem" }}
                title={modernize ? "Modernize a repository" : "New application"}
                aria-label={modernize ? "Modernize a repository" : "New application"}
                onClick={() => setDialog(modernize ? "git" : "agent")}
              >
                {modernize ? <GitBranch className="size-4" /> : <Plus className="size-4" />}
              </button>
            </div>

            {rows.length === 0 ? (
              <div style={{ padding: "3rem 1rem", textAlign: "center", color: "var(--cx-text-3)", fontSize: "0.875rem" }}>No projects match. Clear the search or pick another status.</div>
            ) : view === "list" ? (
              <div className="cx-scroll" style={{ flex: 1 }}>
              <table className="cx-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th style={{ width: "8.5rem" }}>Status</th>
                    <th style={{ width: "16rem" }}>Progress</th>
                    <th style={{ width: "11rem" }}>Owner</th>
                    <th style={{ width: "8.5rem" }}>Last change</th>
                    <th style={{ width: "5.5rem" }} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ card, progress }) => {
                    const st = STATUS[progress.status];
                    const m = isModern(card);
                    return (
                      <tr key={card.id} onClick={() => open(card)}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
                            <span className={`cx-icon-tile${m ? " is-violet" : ""}`} title={m ? "Modernization of an existing system" : "New application"}>
                              {m ? <FileCode2 className="size-4" /> : <AppWindow className="size-4" />}
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div className="truncate" style={{ color: "var(--cx-text)", fontWeight: 500 }}>{card.title}</div>
                              <div className="line-clamp-1" style={{ fontSize: "0.8125rem", color: "var(--cx-text-3)", }}>{card.description.replace(/\*\*/g, "")}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`cx-badge ${st.tone}`} title={st.explain}>{st.label}</span>
                        </td>
                        <td>
                          <Track p={progress} />
                          <div className="cx-num" style={{ marginTop: "0.375rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
                            {progress.completed} of {progress.stages.length} stages · {nextStep(progress)}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                            <span className="cx-avatar is-light">{authorFullName(card.author).split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}</span>
                            <span className="truncate">{authorFullName(card.author)}</span>
                          </div>
                        </td>
                        <td className="cx-num" style={{ fontSize: "0.8125rem" }}>{timeAgo(card.minutesAgo)}</td>
                        <td>
                          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.25rem" }}>
                            <button
                              type="button"
                              title="Open the running application"
                              className="cx-btn is-ghost is-icon is-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/preview/${card.id}`, { state: { from: location.pathname } });
                              }}
                            >
                              <Play className="size-4" />
                            </button>
                            <span className="cx-btn is-ghost is-icon is-sm" title="Open project">
                              <ChevronRight className="size-4" />
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            ) : (
              <div className="cx-scroll" style={{ flex: 1, alignContent: "start", display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gridAutoRows: "max-content", gap: "0.75rem", padding: "0.75rem", background: "var(--cx-sunken)" }}>
                {rows.map(({ card, progress }) => {
                  const st = STATUS[progress.status];
                  const m = isModern(card);
                  const owner = authorFullName(card.author);
                  return (
                    <div
                      key={card.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => open(card)}
                      onKeyDown={(e) => e.key === "Enter" && open(card)}
                      className="cx-card is-link"
                      style={{ display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}
                    >
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.375rem", padding: "0.875rem 1rem 0.75rem", flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "flex-start", gap: "0.5rem" }}>
                          <div style={{ flex: 1, fontSize: "0.9375rem", lineHeight: 1.3, fontWeight: 500, color: "var(--cx-text)" }}>{card.title}</div>
                          <span className={`cx-badge ${st.tone}`} title={st.explain}>{st.label}</span>
                        </div>
                        <div title={card.description.replace(/\*\*/g, "")} style={{ fontSize: "0.8125rem", lineHeight: 1.5, height: "4.5em", color: "var(--cx-text-2)", display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflow: "hidden" }}>{card.description.replace(/\*\*/g, "")}</div>
                      </div>

                      {/* Where it stands */}
                      <div style={{ padding: "0 1rem 0.625rem" }}>
                        {/* One bar per stage, each named, so it is clear which are done and which one is under way */}
                        <div style={{ display: "grid", gridTemplateColumns: `repeat(${progress.stages.length}, minmax(0, 1fr))`, gap: 6 }}>
                          {progress.stages.map((sg) => {
                            const state = sg.state === "done" ? "done" : sg.state === "upcoming" ? "upcoming" : "current";
                            return (
                              <div key={sg.label} title={`${sg.label}: ${state === "done" ? "complete" : state === "upcoming" ? "not started" : "in progress"}`} style={{ minWidth: 0 }}>
                                <span style={{ display: "block", height: 4, borderRadius: 999, background: state === "done" ? "var(--cx-brand)" : state === "upcoming" ? "var(--grayColor200)" : "var(--cx-brand-line)" }} />
                                <span className="vw-flex vw-items-center" style={{ gap: "0.25rem", marginTop: "0.3125rem", fontSize: "0.75rem", lineHeight: 1.3, whiteSpace: "nowrap", color: state === "upcoming" ? "var(--cx-text-3)" : state === "current" ? "var(--cx-brand-text)" : "var(--cx-text-2)", fontWeight: state === "current" ? 600 : 400 }}>
                                  {state === "done" && <Check className="size-3 shrink-0" strokeWidth={3} style={{ color: "var(--cx-brand)" }} />}
                                  {state === "current" && <span className="shrink-0" style={{ width: 7, height: 7, borderRadius: 999, border: "2px solid var(--cx-brand)" }} />}
                                  {sg.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Who and when */}
                      <div style={{ display: "flex", alignItems: "center", gap: "0.375rem", padding: "0.375rem 0.5rem 0.375rem 1rem", borderTop: "1px solid var(--grayColor100)", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
                        <span style={{ color: "var(--cx-text-2)" }}>{owner.split(" ")[0]}</span>
                        <span className="cx-num" style={{ whiteSpace: "nowrap" }}>· {timeAgo(card.minutesAgo).replace(/ minutes? ago/, " min ago").replace(/ hours? ago/, " hr ago")}</span>
                        <button
                          type="button"
                          title="Open the running application"
                          className="cx-btn is-ghost is-sm"
                          style={{ marginLeft: "auto" }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/preview/${card.id}`, { state: { from: location.pathname } });
                          }}
                        >
                          <Play className="size-3.5" />
                          Run
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      <GitImportDialog open={dialog === "git"} onClose={() => setDialog(null)} />
      <CreateAppDialog open={dialog === "agent"} onClose={() => setDialog(null)} />
    </ConsoleShell>
  );
}
