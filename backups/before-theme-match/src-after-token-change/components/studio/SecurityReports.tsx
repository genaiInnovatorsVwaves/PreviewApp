import { useMemo, useState } from "react";
import { ShieldCheck, ShieldAlert, Download, X, Check, ChevronRight } from "lucide-react";
import type { AppData } from "../../data/types";
import { securityReportsFor, reportAsText, type SecurityReport, type Severity } from "../../lib/securityReports";
import { downloadText, fileSlug } from "../../lib/plain";

/** The list of security reports; selecting one opens it to read in full. */

const SEV_BADGE: Record<Severity, string> = { Critical: "is-red", High: "is-red", Medium: "is-amber", Low: "" };
const STATUS_BADGE = { Fixed: "is-green", "Fix proposed": "is-blue", Accepted: "", Open: "is-red" } as const;
const SEVS: Severity[] = ["Critical", "High", "Medium", "Low"];

export function SecurityReports({ data }: { data: AppData }) {
  const reports = useMemo(() => securityReportsFor(data), [data]);
  const [open, setOpen] = useState<SecurityReport | null>(null);
  return (
    <div className="cx flex-1 overflow-y-auto" style={{ padding: "1rem 1.25rem", background: "var(--bgColor10)" }}>
      <div className="cx-card" style={{ overflow: "hidden" }}>
        <table className="cx-table">
          <thead>
            <tr>
              <th>Report</th>
              <th>What was scanned</th>
              <th>Findings</th>
              <th>Result</th>
              <th style={{ width: "3rem" }} />
            </tr>
          </thead>
          <tbody>
            {reports.map((r) => (
              <tr key={r.key} onClick={() => setOpen(r)} title={`Open the ${r.name.toLowerCase()}`}>
                <td>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <span className={`cx-icon-tile ${r.result === "Passed" ? "is-green" : "is-amber"}`}>{r.result === "Passed" ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}</span>
                    <div>
                      <div style={{ fontWeight: 600, color: "var(--cx-text)" }}>{r.name}</div>
                      <div style={{ fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>{r.about}</div>
                    </div>
                  </div>
                </td>
                <td>{r.scanned}</td>
                <td>
                  <div style={{ display: "flex", gap: "0.25rem", flexWrap: "wrap" }}>
                    {SEVS.filter((s) => r.counts[s] > 0).map((s) => (
                      <span key={s} className={`cx-badge is-plain ${SEV_BADGE[s]}`}>
                        {r.counts[s]} {s.toLowerCase()}
                      </span>
                    ))}
                    {SEVS.every((s) => r.counts[s] === 0) && <span className="cx-badge is-plain is-green">None</span>}
                  </div>
                </td>
                <td>
                  <span className={`cx-badge ${r.result === "Passed" ? "is-green" : "is-amber"}`}>{r.result === "Passed" ? "Passed" : "Needs review"}</span>
                </td>
                <td>
                  <ChevronRight className="size-4" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-[70] vw-flex vw-items-center vw-justify-center" style={{ background: "rgba(11,16,32,0.45)", padding: "2rem" }} onClick={() => setOpen(null)}>
          <div className="cx-card vw-flex vw-flex-col" style={{ width: "min(60rem, 100%)", maxHeight: "90vh", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "1rem 1.25rem", borderBottom: "1px solid var(--cx-line)" }}>
              <span className={`cx-icon-tile ${open.result === "Passed" ? "is-green" : "is-amber"}`}>{open.result === "Passed" ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}</span>
              <div style={{ marginRight: "auto" }}>
                <h2 className="cx-h2">{open.name}</h2>
                <p className="cx-sub">{data.title} · run {open.ranOn} · took {open.duration}</p>
              </div>
              <span className={`cx-badge ${open.result === "Passed" ? "is-green" : "is-amber"}`}>{open.result === "Passed" ? "Passed" : "Needs review"}</span>
              <button type="button" className="cx-btn is-sm" onClick={() => downloadText(`${fileSlug(data.title)}-${open.key}-report.txt`, reportAsText(open, data.title))}>
                <Download className="size-3.5" />
                Download
              </button>
              <button type="button" title="Close" className="cx-btn is-ghost is-icon is-sm" onClick={() => setOpen(null)}>
                <X className="size-4" />
              </button>
            </div>

            <div className="overflow-y-auto vw-flex vw-flex-col" style={{ padding: "1.25rem", gap: "1.25rem" }}>
              <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.6, color: "var(--cx-text-2)" }}>
                {open.about} Scanned: {open.scanned.charAt(0).toLowerCase()}
                {open.scanned.slice(1)}.
              </p>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "0.75rem" }}>
                {SEVS.map((s) => (
                  <div key={s} style={{ padding: "0.75rem 1rem", borderRadius: 10, border: "1px solid var(--cx-line)" }}>
                    <div className="cx-kpi-label">{s}</div>
                    <div className="cx-num" style={{ fontSize: "1.5rem", fontWeight: 650, color: open.counts[s] > 0 && s !== "Low" ? (s === "Medium" ? "var(--cx-amber)" : "var(--cx-red)") : "var(--cx-text)" }}>{open.counts[s]}</div>
                  </div>
                ))}
              </div>

              <section>
                <h2 className="cx-h2" style={{ marginBottom: "0.625rem" }}>Findings</h2>
                {open.findings.length === 0 ? (
                  <div style={{ padding: "1rem", borderRadius: 10, background: "var(--cx-green-soft)", color: "var(--cx-green)", fontSize: "0.875rem", fontWeight: 550 }}>Nothing was found.</div>
                ) : (
                  <div className="vw-flex vw-flex-col" style={{ gap: "0.625rem" }}>
                    {open.findings.map((f) => (
                      <div key={f.id} style={{ padding: "0.875rem 1rem", borderRadius: 10, border: "1px solid var(--cx-line)" }}>
                        <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", flexWrap: "wrap" }}>
                          <span className={`cx-badge is-plain ${SEV_BADGE[f.severity]}`}>{f.severity}</span>
                          <span style={{ fontWeight: 600, color: "var(--cx-text)", fontSize: "0.875rem" }}>{f.title}</span>
                          <span className="cx-num" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{f.id}</span>
                          <span className={`cx-badge ${STATUS_BADGE[f.status]}`} style={{ marginLeft: "auto" }}>{f.status}</span>
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "7rem 1fr", gap: "0.25rem 0.75rem", marginTop: "0.625rem", fontSize: "0.8125rem", lineHeight: 1.55 }}>
                          <span style={{ color: "var(--cx-text-3)" }}>Where</span>
                          <span style={{ color: "var(--cx-text)" }}>{f.where}</span>
                          <span style={{ color: "var(--cx-text-3)" }}>What it means</span>
                          <span style={{ color: "var(--cx-text)" }}>{f.detail}</span>
                          <span style={{ color: "var(--cx-text-3)" }}>What was done</span>
                          <span style={{ color: "var(--cx-text)" }}>{f.action}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h2 className="cx-h2" style={{ marginBottom: "0.625rem" }}>Checks that passed</h2>
                <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: "0.375rem", fontSize: "0.8125rem", color: "var(--cx-text)" }}>
                  {open.passed.map((p) => (
                    <li key={p} className="vw-flex" style={{ gap: "0.5rem" }}>
                      <Check className="size-4 shrink-0" style={{ color: "var(--cx-green)" }} />
                      {p}
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
