import { useMemo, useState } from "react";
import { ArrowRight, Check, X } from "lucide-react";
import type { AppData } from "../../../data/types";

/**
 * Modernize Create chat card: the decisions the business made before the build, each with the
 * question, the options, the answer chosen, who chose it and where in the old system it came from.
 * The stage is signed off, so every decision here is answered.
 */

interface Decision {
  topic: string;
  question: string;
  options: string[];
  answer: string;
  by: string;
  on: string;
  source: string;
}

function decisionsFor(d: AppData): Decision[] {
  const mainframe = /cobol|mainframe|jcl|cics/i.test(d.modernization?.legacySummary ?? "");
  const ents = d.entities.map((e) => e.name);
  const roles = d.createData.accessRoles;
  const approver = roles.find((r) => /approv|head|controller|manager|director/i.test(r.name))?.name ?? roles[0]?.name ?? "Business owner";
  const admin = roles.find((r) => /admin|security/i.test(r.name))?.name ?? "Platform Administrator";
  const rule = d.createData.businessRules[0];
  const first = ents[0] ?? "Record";
  const second = ents[1] ?? first;
  const ruleQ = rule
    ? `"${rule.name}" is written into the old code in two places that disagree on edge cases. Which behaviour becomes the rule?`
    : "Two programs apply the same rule differently on edge cases. Which behaviour becomes the rule?";
  return mainframe
    ? [
        { topic: "Data migration", question: `The old system keeps ${first.toLowerCase()} history back to the 1990s in archived files. How much moves to the new system?`, options: ["Last 7 years, older kept in a read-only archive", "Everything", "Open records only"], answer: "Last 7 years, older kept in a read-only archive", by: approver, on: "05 Nov 2026", source: `${first} files and their archive copies` },
        { topic: "Business rule", question: ruleQ, options: ["The online program's behaviour", "The overnight batch behaviour", "A new rule, agreed with the business"], answer: "The online program's behaviour", by: approver, on: "06 Nov 2026", source: "Rules found in more than one program" },
        { topic: "Cutover", question: "How long do the old and new systems run side by side, with results compared, before the old one is switched off?", options: ["One full month-end cycle", "Two weeks", "No parallel run"], answer: "One full month-end cycle", by: approver, on: "06 Nov 2026", source: "Overnight batch schedule" },
        { topic: "Sign-on", question: "Users sign on today through mainframe security groups. Map each group to a role in the new system?", options: ["Map each group to the closest role, reviewed by owners", "Start everyone with view-only access"], answer: "Map each group to the closest role, reviewed by owners", by: admin, on: "07 Nov 2026", source: "Mainframe security groups" },
        { topic: "Reports", question: `${second} reports are printed overnight and filed. Keep the printed reports?`, options: ["Replace with on-screen reports, PDF on request", "Keep printing for one quarter", "Keep printing"], answer: "Keep printing for one quarter", by: approver, on: "07 Nov 2026", source: "Overnight print jobs" },
      ]
    : [
        { topic: "Data migration", question: `The old ${first.toLowerCase()} table keeps soft-deleted rows (about 8% of it). Do they move to the new system?`, options: ["Move as archived", "Leave behind", "Keep in a read-only archive"], answer: "Move as archived", by: approver, on: "05 Nov 2026", source: `${first} table` },
        { topic: "Permissions", question: `Import and export of ${second.toLowerCase()} records is open to every signed-in user today. Which roles keep it?`, options: [`${roles[0]?.name ?? "Administrators"} only`, "Approvers and administrators", "Everyone, as today"], answer: "Approvers and administrators", by: admin, on: "06 Nov 2026", source: "Import and export service" },
        { topic: "Business rule", question: ruleQ, options: ["The screen's behaviour", "The invoice run's behaviour", "A new rule, agreed with the business"], answer: "The invoice run's behaviour", by: approver, on: "06 Nov 2026", source: "Rules found in more than one class" },
        { topic: "Security", question: "A password is stored in the old system's configuration file. Rotate it before the new system goes live?", options: ["Rotate it and move it to the secret store", "Move it to the secret store only"], answer: "Rotate it and move it to the secret store", by: admin, on: "07 Nov 2026", source: "Application server configuration" },
        { topic: "Sign-on", question: "The old system has its own sign-on page and password reset. Move users to company single sign-on?", options: ["Single sign-on only", "Single sign-on plus service accounts", "Keep local sign-on"], answer: "Single sign-on plus service accounts", by: admin, on: "07 Nov 2026", source: "Sign-on and user settings" },
      ];
}

export function DecisionsPendingCard({ data }: { data: AppData }) {
  const decisions = useMemo(() => decisionsFor(data), [data]);
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", marginBottom: "0.5rem", padding: "0.375rem 0.375rem 0.375rem 0.75rem", borderRadius: "0.5rem", border: "1px solid var(--grayColor200)", fontSize: "0.8125rem", color: "var(--grayColor900)" }}>
        <Check className="size-3.5" style={{ color: "var(--vw-color-green-600, #16a34a)", flex: "none" }} />
        <span style={{ flex: 1 }}>
          <b style={{ fontWeight: 500 }}>{decisions.length}</b> decisions answered before the build
        </span>
        <button type="button" onClick={() => setOpen(true)} className="nst-btn nst-btn--sm vw-flex vw-items-center" style={{ gap: "0.25rem" }}>
          Review
          <ArrowRight className="size-3.5" />
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 vw-flex vw-items-center vw-justify-center" style={{ background: "rgba(0,0,0,0.35)", padding: "2rem" }} onClick={() => setOpen(false)}>
          <div className="vw-flex vw-flex-col w-full" style={{ maxWidth: "44rem", maxHeight: "85vh", background: "var(--bgColor10)", borderRadius: "0.875rem", boxShadow: "0 12px 32px rgba(0,0,0,0.18)", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--grayColor100)" }}>
              <div>
                <div style={{ fontSize: "1rem", fontWeight: 500, color: "var(--grayColor900)" }}>Decisions made before the build</div>
                <div style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>All {decisions.length} were answered by the business and are part of the signed-off documents</div>
              </div>
              <button type="button" title="Close" onClick={() => setOpen(false)} className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto vw-flex vw-flex-col" style={{ padding: "1rem 1.25rem", gap: "0.875rem" }}>
              {decisions.map((q) => (
                <div key={q.topic} className="vw-card" style={{ padding: "0.875rem 1rem" }}>
                  <div className="vw-flex vw-items-center vw-justify-between" style={{ marginBottom: "0.375rem" }}>
                    <span style={{ fontSize: "0.6875rem", fontWeight: 500, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--grayColor600)" }}>{q.topic}</span>
                    <span className="vw-chip vw-chip--success">Answered</span>
                  </div>
                  <p style={{ margin: "0 0 0.625rem", fontSize: "0.875rem", lineHeight: 1.55, color: "var(--grayColor900)" }}>{q.question}</p>
                  <div className="vw-flex" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
                    {q.options.map((o) => (
                      <span key={o} className={`nst-btn nst-btn--sm${o === q.answer ? " nst-btn--filled" : ""}`} style={{ cursor: "default", opacity: o === q.answer ? 1 : 0.6 }}>
                        {o === q.answer && <Check className="size-3.5" />}
                        {o}
                      </span>
                    ))}
                  </div>
                  <div style={{ marginTop: "0.5rem", fontSize: "0.6875rem", color: "var(--grayColor600)" }}>
                    Answered by <span style={{ color: "var(--cx-text)" }}>{q.by}</span> on {q.on} · raised from <span style={{ color: "var(--cx-text)" }}>{q.source}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="vw-flex vw-justify-end shrink-0" style={{ padding: "0.75rem 1.25rem", borderTop: "1px solid var(--grayColor100)" }}>
              <button type="button" className="nst-btn" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
