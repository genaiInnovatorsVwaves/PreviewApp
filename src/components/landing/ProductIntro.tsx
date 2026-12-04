import { ArrowRight, MessageSquareText, GitBranch } from "lucide-react";
import { STAGE_GUIDE, SHOW_OPERATE, type GuideStage } from "../../lib/studioGuide";

/**
 * Landing explainer: one sentence on what the product does, the four stages every project goes
 * through in plain words, and a single call to start. Wording changes with the path
 * (new application vs. modernizing an existing system).
 */

const STAGES: GuideStage[] = SHOW_OPERATE ? ["think", "create", "deploy", "operate"] : ["think", "create", "deploy"];

export function ProductIntro({ mode, total, onStart }: { mode: "agent" | "git"; total: number; onStart: () => void }) {
  const modernize = mode === "git";
  return (
    <section className="vw-card-section shrink-0 vw-flex" style={{ gap: "2rem", padding: "1.5rem 1.75rem", marginBottom: "var(--vw-space-md)", alignItems: "stretch" }}>
      <div className="vw-flex vw-flex-col" style={{ flex: "0 0 26rem", gap: "0.625rem", justifyContent: "center" }}>
        <span className={`vw-chip vw-chip--${modernize ? "purple" : "info"}`} style={{ alignSelf: "flex-start" }}>
          {modernize ? "Modernize" : "Innovate"}
        </span>
        <h1 style={{ margin: 0, fontSize: "1.625rem", fontWeight: 600, lineHeight: 1.25, letterSpacing: "-0.01em", color: "var(--grayColor900)" }}>
          {modernize ? "Point it at old code. Get a documented, modern system." : "Describe the application. Code Singularity builds and runs it."}
        </h1>
        <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.6, color: "var(--grayColor700)" }}>
          {modernize
            ? "Code Singularity reads an existing codebase, writes the requirements and designs it never had, then rebuilds it as a production application."
            : "Code Singularity turns a plain-language conversation into a production application: requirements, user interface, data, workflows and deployment."}{" "}
          {total.toLocaleString()} projects so far.
        </p>
        <button type="button" onClick={onStart} className="nst-btn nst-btn--filled vw-flex vw-items-center" style={{ gap: "0.5rem", alignSelf: "flex-start", marginTop: "0.25rem" }}>
          {modernize ? <GitBranch className="size-4" /> : <MessageSquareText className="size-4" />}
          {modernize ? "Import a repository" : "Start a new application"}
        </button>
      </div>

      <div className="vw-flex vw-items-center" style={{ flex: 1, gap: "0.5rem", minWidth: 0 }}>
        {STAGES.map((k, i) => {
          const g = STAGE_GUIDE[k];
          return (
            <div key={k} className="vw-flex vw-items-center" style={{ flex: 1, gap: "0.5rem", minWidth: 0 }}>
              <div className="vw-card-child-shaded vw-flex vw-flex-col" style={{ flex: 1, gap: "0.5rem", padding: "0.875rem 1rem", minWidth: 0, minHeight: "8.25rem" }}>
                <div className="vw-flex vw-items-center vw-gap-sm">
                  <span className={`vw-card-icon-md vw-chip vw-chip--${g.tone} shrink-0`}>
                    <g.Icon className="size-4" />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "0.6875rem", fontWeight: 500, letterSpacing: "0.06em", color: "var(--grayColor600)" }}>{i + 1} · {g.label.toUpperCase()}</div>
                    <div className="vw-card-title">{g.plain}</div>
                  </div>
                </div>
                <div className="vw-card-description">{g.question}</div>
              </div>
              {i < STAGES.length - 1 && <ArrowRight className="size-4 shrink-0" style={{ color: "var(--grayColor500)" }} />}
            </div>
          );
        })}
      </div>
    </section>
  );
}
