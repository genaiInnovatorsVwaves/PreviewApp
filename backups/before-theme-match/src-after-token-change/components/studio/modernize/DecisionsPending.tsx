import { useMemo, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import type { AppData } from "../../../data/types";

/**
 * Live Modernize Create chat card: "Decisions pending · N Pending — the build agent is waiting on
 * these questions" with a Review button that opens the clarification questions.
 */

interface Decision {
  topic: string;
  question: string;
  options: string[];
  source: string;
}

function decisionsFor(d: AppData): Decision[] {
  const ents = d.entities.map((e) => e.name);
  const roles = d.createData.accessRoles.map((r) => r.name);
  const rule = d.createData.businessRules[0];
  const first = ents[0] ?? "Record";
  const second = ents[1] ?? ents[0] ?? "Record";
  const out: Decision[] = [
    {
      topic: "Data migration",
      question: `The legacy ${first} table keeps soft-deleted rows (about 8% of the table). Should they migrate to the new model?`,
      options: ["Migrate as archived", "Drop during migration", "Keep in a read-only archive table"],
      source: `F-${first.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-schema`,
    },
    {
      topic: "Permissions",
      question: `Import/export of ${second} is open to every signed-in user in the source. Which roles keep it?`,
      options: [`${roles[0] ?? "Administrator"} only`, `${roles.slice(0, 2).join(" and ") || "Administrators and managers"}`, "Keep as-is (all users)"],
      source: "F-api-import-export",
    },
    {
      topic: "Business rule",
      question: rule
        ? `"${rule.name}" is enforced only in the UI today (${rule.condition}). Enforce it server-side as well?`
        : "Validation is enforced only in the UI today. Enforce it server-side as well?",
      options: ["Enforce on the server and the UI", "Server only", "Keep UI-only"],
      source: "F-validation-rules",
    },
    {
      topic: "Security",
      question: "A credential-shaped value is committed in the source configuration. Rotate it before the new build goes live?",
      options: ["Rotate and move to the secret store", "Move to the secret store only"],
      source: "F-config-secrets",
    },
    {
      topic: "Sign-on",
      question: "The legacy app has its own sign-on page and password reset. Move users to the platform identity provider?",
      options: ["Platform SSO only", "SSO plus local accounts for service users", "Keep local sign-on"],
      source: "F-sign-on-and-personal-settings",
    },
  ];
  return out;
}

export function DecisionsPendingCard({ data }: { data: AppData }) {
  const decisions = useMemo(() => decisionsFor(data), [data]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [open, setOpen] = useState(false);
  const pending = decisions.length - Object.keys(answers).length;
  if (pending === 0 && !open) return null;

  return (
    <>
      <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", marginBottom: "0.5rem", padding: "0.375rem 0.375rem 0.375rem 0.75rem", borderRadius: "0.5rem", border: "1px solid var(--grayColor200)", fontSize: "0.8125rem", color: "var(--grayColor900)" }}>
        <span style={{ width: "0.4375rem", height: "0.4375rem", borderRadius: "999px", background: "var(--vw-color-amber-500)", flex: "none" }} />
        <span style={{ flex: 1 }}>
          <b style={{ fontWeight: 600 }}>{pending}</b> decision{pending === 1 ? "" : "s"} waiting for an answer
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
                <div style={{ fontSize: "1rem", fontWeight: 600, color: "var(--grayColor900)" }}>Decisions waiting for an answer</div>
                <div style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>{pending} of {decisions.length} decisions still need an answer before the build continues</div>
              </div>
              <button type="button" title="Close" onClick={() => setOpen(false)} className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto vw-flex vw-flex-col" style={{ padding: "1rem 1.25rem", gap: "0.875rem" }}>
              {decisions.map((q, i) => (
                <div key={i} className="vw-card" style={{ padding: "0.875rem 1rem" }}>
                  <div className="vw-flex vw-items-center vw-justify-between" style={{ marginBottom: "0.375rem" }}>
                    <span style={{ fontSize: "0.6875rem", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", color: "var(--grayColor600)" }}>{q.topic}</span>
                    {answers[i] ? <span className="vw-chip vw-chip--success">Answered</span> : <span className="vw-chip vw-chip--warning">Pending</span>}
                  </div>
                  <p style={{ margin: "0 0 0.625rem", fontSize: "0.875rem", lineHeight: 1.55, color: "var(--grayColor900)" }}>{q.question}</p>
                  <div className="vw-flex" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
                    {q.options.map((o) => {
                      const on = answers[i] === o;
                      return (
                        <button
                          key={o}
                          type="button"
                          onClick={() => setAnswers((a) => ({ ...a, [i]: o }))}
                          className={`nst-btn nst-btn--sm${on ? " nst-btn--filled" : ""}`}
                        >
                          {o}
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ marginTop: "0.5rem", fontSize: "0.6875rem", color: "var(--grayColor600)" }}>
                    Raised from <span style={{ color: "var(--vw-color-blue-600)" }}>{q.source}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="vw-flex vw-justify-end shrink-0" style={{ padding: "0.75rem 1.25rem", borderTop: "1px solid var(--grayColor100)", gap: "0.5rem" }}>
              <button type="button" className="nst-btn" onClick={() => setOpen(false)}>
                Close
              </button>
              <button type="button" className="nst-btn nst-btn--filled" disabled={pending > 0} onClick={() => setOpen(false)}>
                Send answers
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
