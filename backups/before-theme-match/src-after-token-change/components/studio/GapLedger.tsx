import { ArrowUpRight } from "lucide-react";
import type { AppData, GapItem } from "../../data/types";
import type { CreateTabKey } from "./CreateStage";
import { firstSentence } from "../../lib/studioGuide";

/**
 * The gap ledger: for each gap, the fact and where it comes from, what the application does about
 * it and which of its parts do that (each one opens), and how the gap is measured.
 * `stacked` lays a gap out top to bottom for a narrow column.
 */

const TAB: Record<GapItem["via"][number]["kind"], CreateTabKey> = { Workflow: "workflows", Rule: "rules", Assistant: "ai-agent", Data: "data-model", Access: "access", Integration: "connectors", Security: "security" };

/** Gaps for a project that has none written by hand: its stated problems, tied to the parts built to answer them. */
export function gapsFor(d: AppData): GapItem[] {
  if (d.gaps?.length) return d.gaps;
  const c = d.createData;
  const problems = d.overview.painPoints.length ? d.overview.painPoints : d.overview.challenges.map((t) => ({ title: t, detail: "" }));
  return problems.slice(0, 4).map((p, i) => ({
    gap: p.detail ? firstSentence(p.detail) : p.title,
    evidence: "Stated by the team during requirements gathering; not yet measured.",
    closedBy: d.overview.goals[i % Math.max(d.overview.goals.length, 1)] ?? "",
    via: [
      ...(c.workflows[i % Math.max(c.workflows.length, 1)] ? [{ kind: "Workflow" as const, name: c.workflows[i % c.workflows.length].title }] : []),
      ...(c.businessRules[i % Math.max(c.businessRules.length, 1)] ? [{ kind: "Rule" as const, name: c.businessRules[i % c.businessRules.length].name }] : []),
    ],
  }));
}

const fs = "var(--ov-fs)";
const small = "calc(var(--ov-fs) - 1.5px)";

function Via({ g, onOpenTab }: { g: GapItem; onOpenTab: (t: CreateTabKey) => void }) {
  return (
    <span className="vw-flex" style={{ flexWrap: "wrap", gap: "0.25rem", marginTop: "0.25rem" }}>
      {g.via.map((v, k) => (
        <button key={v.kind + v.name} type="button" title={`${v.kind}: ${v.name}`} onClick={() => onOpenTab(TAB[v.kind])} className={`vw-flex vw-items-center ${k === 0 ? "ov-hide-short" : k === 1 ? "ov-hide-mid" : "ov-hide-980"}`} style={{ gap: "0.3125rem", maxWidth: "100%", padding: "0.0625rem 0.4375rem", borderRadius: 6, border: "1px solid var(--cx-brand-line)", background: "var(--cx-brand-soft)", fontSize: small, lineHeight: 1.6, color: "var(--cx-brand-text)" }}>
          <span style={{ fontWeight: 600 }}>{v.kind}</span>
          <span className="truncate">{v.name}</span>
          <ArrowUpRight className="size-3 shrink-0" />
        </button>
      ))}
    </span>
  );
}

function Measure({ g, inline }: { g: GapItem; inline?: boolean }) {
  const m = g.measure;
  if (!m) return inline ? null : <span style={{ fontSize: small, color: "var(--cx-text-3)" }}>Not yet measured</span>;
  return (
    <span title={m.basis} style={inline ? { display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "0.375rem", marginTop: "0.3125rem", fontSize: small } : { display: "block", fontSize: small }}>
      <span style={{ display: inline ? "inline" : "block", color: "var(--cx-text-3)" }}>{m.label}</span>
      <span className="cx-num" style={{ color: "var(--cx-text-2)" }}>
        Was <b style={{ fontWeight: 600, color: "var(--cx-text)" }}>{m.before}</b>
      </span>
      <span className="cx-num" style={{ display: inline ? "inline" : "block", color: "var(--cx-text-2)" }}>
        Target <b style={{ fontWeight: 600, color: "var(--cx-green)" }}>{m.target}</b>
      </span>
      {!inline && <span className="ov-clamp2 ov-hide-980" style={{ marginTop: "0.125rem", color: "var(--cx-text-3)" }}>{m.basis}</span>}
    </span>
  );
}

export function GapLedger({ gaps, stacked = false, onOpenTab }: { gaps: GapItem[]; stacked?: boolean; onOpenTab: (t: CreateTabKey) => void }) {
  const cols = "minmax(0, 1fr) minmax(0, 1.2fr) 8.75rem";
  const row = { flex: "1 0 auto", padding: "clamp(0.25rem, 0.7vh, 0.625rem) 1rem", borderTop: "1px solid var(--grayColor100)" } as const;
  return (
    <>
      {!stacked && (
        <div className="cx-eyebrow ov-hide-short" style={{ display: "grid", gridTemplateColumns: cols, gap: "0.875rem", padding: "0.375rem 1rem", background: "var(--cx-sunken)", flex: "none" }}>
          <span>Gap found</span>
          <span>How the application closes it</span>
          <span>Measure</span>
        </div>
      )}
      {gaps.map((g, k) =>
        stacked ? (
          <div key={g.gap} className={k >= 3 ? "ov-hide-short" : undefined} style={{ ...row, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <span style={{ fontSize: fs, lineHeight: 1.4, fontWeight: 600, color: "var(--cx-text)" }}>{g.gap}</span>
            <span className="ov-ev ov-hide-mid" title={g.evidence} style={{ fontSize: small, lineHeight: 1.45, color: "var(--cx-text-3)" }}>{g.evidence}</span>
            <span className="ov-clamp" title={g.closedBy} style={{ marginTop: "0.25rem", fontSize: fs, lineHeight: 1.4, color: "var(--cx-text-2)" }}>{g.closedBy}</span>
            <Via g={g} onOpenTab={onOpenTab} />
            <Measure g={g} inline />
          </div>
        ) : (
          <div key={g.gap} style={{ ...row, display: "grid", gridTemplateColumns: cols, gap: "0.875rem", alignContent: "center", alignItems: "start" }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: fs, lineHeight: 1.4, fontWeight: 600, color: "var(--cx-text)" }}>{g.gap}</span>
              <span className="ov-ev" title={g.evidence} style={{ marginTop: "0.125rem", fontSize: small, lineHeight: 1.45, color: "var(--cx-text-3)" }}>{g.evidence}</span>
            </span>
            <span style={{ minWidth: 0 }}>
              <span className="ov-cb" title={g.closedBy} style={{ fontSize: fs, lineHeight: 1.4, color: "var(--cx-text)" }}>{g.closedBy}</span>
              <Via g={g} onOpenTab={onOpenTab} />
            </span>
            <Measure g={g} />
          </div>
        ),
      )}
    </>
  );
}
