import { Check, LayoutDashboard } from "lucide-react";
import { SHOW_OPERATE } from "../../lib/studioGuide";

export type StudioStage = "think" | "create" | "deploy" | "operate";

/** `plain` is the everyday name shown under the stage label. */
export const STUDIO_STAGES: { key: StudioStage; label: string; plain: string }[] = [
  { key: "think", label: "Think", plain: "Requirements" },
  { key: "create", label: "Create", plain: "Design and build" },
  { key: "deploy", label: "Deploy", plain: "Release" },
  { key: "operate", label: "Operate", plain: "Run & improve" },
];

/**
 * Project navigation: Overview, then the four stages in order. A finished stage shows a green
 * check, the stage still in progress a ringed number; the selected item is underlined.
 */
export function StudioStepper({
  stage,
  completed,
  onChange,
}: {
  /** null while the project overview is showing. */
  stage: StudioStage | null;
  /** Stages already signed off. */
  completed: Set<StudioStage>;
  onChange: (s: StudioStage | null) => void;
}) {
  return (
    <nav className="cx-stages">
      <button type="button" onClick={() => onChange(null)} className={`cx-stage${stage === null ? " is-on" : ""}`}>
        <LayoutDashboard className="size-4" />
        <span className="cx-stage-name">Overview</span>
      </button>
      {STUDIO_STAGES.filter((s) => SHOW_OPERATE || s.key !== "operate").map((s, i) => {
        const done = completed.has(s.key);
        return (
          <button key={s.key} type="button" onClick={() => onChange(s.key)} className={`cx-stage${s.key === stage ? " is-on" : ""}`} title={done ? `${s.label}: done` : `${s.label}: in progress`}>
            <span className={`cx-stage-dot ${done ? "is-done" : "is-live"}`}>{done ? <Check className="size-3" strokeWidth={3} /> : i + 1}</span>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
              <span className="cx-stage-name">{s.label}</span>
              <span className="cx-stage-plain">{s.plain}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
