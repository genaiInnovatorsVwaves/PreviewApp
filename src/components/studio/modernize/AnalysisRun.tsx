import { useMemo, useState } from "react";
import { Check, Clock, Search, ArrowRight, Loader, Info } from "lucide-react";
import type { AppData, DocumentGalleryData } from "../../../data/types";
import { analysisLogFor } from "../../../lib/analysisLog";

/**
 * How the documents were produced: the five analysis steps with their durations and findings,
 * and the event log underneath. The run is shown as finished: these projects are already deployed,
 * so it cannot be played again.
 */

const DEFAULT_DURATIONS = ["8m 54s", "22m 26s", "2h 03m 18s", "5h 05m 03s", "1h 12m 40s"];
/** The run started on 28 Oct 2026 at 18:40 and each event is stamped where it fell in the step durations. */
const START = Date.parse("28 Oct 2026 18:40");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const stampOf = (t: number) => {
  const d = new Date(t);
  const h = d.getHours();
  return `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${String(((h + 11) % 12) + 1).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export function AnalysisRun({ data, gallery, onContinue }: { data: AppData; gallery: DocumentGalleryData; onContinue: () => void }) {
  const steps = useMemo(
    () =>
      data.modernization?.run ??
      gallery.processSteps.map((s, i) => ({
        label: s.label,
        description: s.description,
        duration: DEFAULT_DURATIONS[i % DEFAULT_DURATIONS.length],
        facts: i === gallery.processSteps.length - 1 ? [{ label: "Documents written", value: String(gallery.documents.length) }] : [],
      })),
    [data, gallery],
  );
  const log = useMemo(() => analysisLogFor(data, gallery, steps, START), [data, gallery, steps]);

  // Every step is finished.
  const done = steps.length;
  const [selected, setSelected] = useState(steps.length - 1);
  const [query, setQuery] = useState("");
  const playing = false;

  // The log of the selected step; a search looks across every step.
  const q = query.trim().toLowerCase();
  const visibleEvents = log.filter((e) => (q ? e.text.toLowerCase().includes(q) : e.step === selected));
  const stepEntries = log.filter((e) => e.step === selected);
  const notes = stepEntries.filter((e) => e.note).length;

  return (
    <div className="cx-page is-fit">
      <div className="cx-page-inner">
        <div className="vw-flex vw-items-center" style={{ gap: "0.75rem" }}>
          <div style={{ marginRight: "auto" }}>
            <h2 className="cx-h2">How the documents were produced</h2>
            <p className="cx-sub">Code Singularity read {gallery.repoUrl.replace(/^https?:\/\//, "")} in five steps. Select a step to see what it found.</p>
          </div>
          <button type="button" className="cx-btn is-primary" onClick={onContinue}>
            Open the documents
            <ArrowRight className="size-4" />
          </button>
        </div>

        <div className="cx-card" style={{ padding: "0.875rem 1rem", flex: "none", display: "grid", gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
          {steps.map((s, i) => {
            const state = i < done ? "done" : i === done ? "running" : "waiting";
            return (
              <button key={s.label} type="button" onClick={() => setSelected(i)} className="vw-flex vw-flex-col vw-items-center text-center" style={{ gap: "0.375rem", padding: "0 0.5rem", position: "relative" }}>
                {i > 0 && <span style={{ position: "absolute", zIndex: 0, top: "1.0625rem", right: "50%", width: "100%", height: 2, background: i <= done ? "var(--cx-green)" : "var(--grayColor200)" }} />}
                <span
                  style={{ position: "relative", zIndex: 1, display: "grid", placeItems: "center", width: "2.25rem", height: "2.25rem", borderRadius: 999, background: state === "done" ? "var(--cx-green)" : "#fff", border: state === "done" ? "none" : `2px solid ${state === "running" ? "var(--cx-brand)" : "var(--grayColor300)"}`, color: state === "done" ? "#fff" : "var(--cx-brand)", boxShadow: selected === i ? "0 0 0 4px var(--cx-brand-soft)" : undefined }}
                >
                  {state === "done" ? <Check className="size-4" strokeWidth={3} /> : state === "running" ? <Loader className="size-4 animate-spin" /> : <span style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{i + 1}</span>}
                </span>
                <span style={{ fontSize: "0.875rem", fontWeight: 500, color: selected === i ? "var(--cx-brand-text)" : "var(--cx-text)" }}>{s.label}</span>
                <span style={{ fontSize: "0.75rem", lineHeight: 1.4, color: "var(--cx-text-3)" }}>{s.description}</span>
                <span style={{ fontSize: "0.75rem", fontWeight: 500, color: state === "done" ? "var(--cx-green)" : state === "running" ? "var(--cx-brand-text)" : "var(--cx-text-3)" }}>{state === "done" ? "Completed" : state === "running" ? "In progress" : "Waiting"}</span>
                <span className="vw-flex vw-items-center cx-num" style={{ gap: "0.25rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
                  <Clock className="size-3" />
                  {state === "done" ? s.duration : "—"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="cx-card" style={{ padding: "0.75rem 1rem", flex: "none" }}>
          <h2 className="cx-h2">{steps[selected].label}</h2>
          <p className="cx-sub">{steps[selected].description}</p>
          {steps[selected].facts.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(12rem, 1fr))", gap: "0.625rem", marginTop: "0.5rem" }}>
              {steps[selected].facts.map((f) => (
                <div key={f.label} style={{ padding: "0.375rem 0.75rem", borderRadius: 10, border: "1px solid var(--cx-line)" }}>
                  <div className="cx-kpi-label">{f.label}</div>
                  <div className="cx-num" style={{ fontSize: "1.25rem", fontWeight: 600, color: "var(--cx-text)" }}>{selected < done ? f.value : "—"}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="cx-card" style={{ overflow: "hidden", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "0.625rem 1rem", flex: "none" }}>
            <h2 className="cx-h2" style={{ marginRight: "auto" }}>
              Activity log <span style={{ color: "var(--cx-text-3)", fontWeight: 400 }}>· {q ? "all steps" : `${selected + 1}. ${steps[selected].label}`}</span>
            </h2>
            <label className="cx-search" style={{ width: "16rem" }}>
              <Search className="size-4" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the log" />
            </label>
          </div>
          <div style={{ padding: "0 1rem 0.75rem" }}>
            <div className="vw-flex vw-justify-between cx-num" style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--cx-text-2)" }}>
              <span>
                {stepEntries.length} entries{notes ? ` · ${notes} to review` : ""}
              </span>
              <span>
                {stampOf(stepEntries[0]?.at ?? START)} to {stampOf(stepEntries[stepEntries.length - 1]?.at ?? START)}
              </span>
            </div>
            <div style={{ height: 6, marginTop: "0.375rem", borderRadius: 999, background: "var(--grayColor200)" }}>
              <div style={{ width: `${((selected + 1) / steps.length) * 100}%`, height: "100%", borderRadius: 999, background: "var(--cx-brand)", transition: "width 0.6s" }} />
            </div>
          </div>
          <ul className="cx-scroll" style={{ flex: 1, margin: 0, padding: "0 1rem 0.75rem", listStyle: "none", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            {[...visibleEvents].reverse().map((e) => (
              <li key={`${e.step}-${e.at}-${e.text}`} className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "0.5rem 0.75rem", borderRadius: 8, background: "var(--cx-sunken)", border: "1px solid var(--grayColor100)", fontSize: "0.8125rem" }}>
                <span className="cx-num" style={{ color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{stampOf(e.at)}</span>
                <span style={{ display: "grid", placeItems: "center", width: "1.125rem", height: "1.125rem", borderRadius: 999, background: e.note ? "var(--cx-amber)" : "var(--cx-green)", color: "#fff", flex: "none" }}>
                  {e.note ? <Info className="size-3" strokeWidth={3} /> : <Check className="size-3" strokeWidth={3} />}
                </span>
                <span style={{ color: "var(--cx-text)" }}>{e.text}</span>
                {q && <span style={{ marginLeft: "auto", fontSize: "0.75rem", color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{steps[e.step].label}</span>}
              </li>
            ))}
            {visibleEvents.length === 0 && <li style={{ padding: "1rem", textAlign: "center", color: "var(--cx-text-3)", fontSize: "0.8125rem" }}>{playing ? "Starting the run" : "No log entries match."}</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
