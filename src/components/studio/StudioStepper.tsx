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
  reached,
  overview,
  onChange,
}: {
  /** How many stages can be opened: the finished ones and the one under way. */
  reached: number;
  /** False while the project has too little to summarise (Think not yet signed off). */
  overview: boolean;
  /** null while the project overview is showing. */
  stage: StudioStage | null;
  /** Stages already signed off. */
  completed: Set<StudioStage>;
  onChange: (s: StudioStage | null) => void;
}) {
  return (
    <nav className="cx-stages">
      <button type="button" onClick={() => onChange(null)} disabled={!overview} title={overview ? "Overview" : "The overview opens once the requirements are signed off"} className={`cx-stage${stage === null ? " is-on" : ""}`}>
        <span className={`cx-stage-dot${overview ? " is-done" : ""}`}>
          <LayoutDashboard className="size-3" strokeWidth={2.25} />
        </span>
        <span className="cx-stage-name">Overview</span>
      </button>
      <span className="cx-stage-rule" aria-hidden />
      {STUDIO_STAGES.filter((s) => SHOW_OPERATE || s.key !== "operate").map((s, i) => {
        const done = completed.has(s.key);
        const locked = i >= reached;
        const before = STUDIO_STAGES[i - 1]?.label;
        return (
          <button key={s.key} type="button" disabled={locked} onClick={() => onChange(s.key)} className={`cx-stage${s.key === stage ? " is-on" : ""}`} title={done ? `${s.label}: done` : locked ? `${s.label} opens once ${before} is complete` : `${s.label}: in progress`}>
            <span className={`cx-stage-dot ${done ? "is-done" : locked ? "" : "is-live"}`}>{done ? <Check className="size-3" strokeWidth={3} /> : i + 1}</span>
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
