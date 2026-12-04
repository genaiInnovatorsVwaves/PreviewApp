import { useEffect, useMemo, useState } from "react";
import { Check, Clock, Search, RotateCcw, ArrowRight, Loader } from "lucide-react";
import type { AppData, DocumentGalleryData } from "../../../data/types";

/**
 * How the documents were produced: the five analysis steps with their durations and findings,
 * and the event log underneath. "Replay" plays the run again step by step, so a viewer can watch
 * the documentation being written before opening it.
 */

const DEFAULT_DURATIONS = ["8m 54s", "22m 26s", "28m 31s", "3h 4m 58s", "5h 7m 37s"];
const STAMP = "28 Oct 2026, 07:";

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
  const events = useMemo(() => [...gallery.events, ...gallery.documents.map((d, i) => `Wrote ${d.title} (${i + 1} of ${gallery.documents.length})`)], [gallery]);

  // `done` counts finished steps; a replay walks it from 0 back up to the full run.
  const [done, setDone] = useState(steps.length);
  const [selected, setSelected] = useState(steps.length - 1);
  const [query, setQuery] = useState("");
  const playing = done < steps.length;

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => {
      setSelected(Math.min(done, steps.length - 1));
      setDone((d) => d + 1);
    }, 1100);
    return () => window.clearTimeout(t);
  }, [done, playing, steps.length]);

  const visibleEvents = events.slice(0, Math.ceil((events.length * done) / steps.length)).filter((e) => e.toLowerCase().includes(query.trim().toLowerCase()));
  const written = done >= steps.length ? gallery.documents.length : 0;

  return (
    <div className="cx-page is-fit">
      <div className="cx-page-inner">
        <div className="vw-flex vw-items-center" style={{ gap: "0.75rem" }}>
          <div style={{ marginRight: "auto" }}>
            <h2 className="cx-h2">How the documents were produced</h2>
            <p className="cx-sub">Code Singularity read {gallery.repoUrl.replace(/^https?:\/\//, "")} in five steps. Select a step to see what it found.</p>
          </div>
          <button type="button" className="cx-btn" disabled={playing} onClick={() => { setDone(0); setSelected(0); }}>
            <RotateCcw className="size-4" />
            {playing ? "Replaying" : "Replay the run"}
          </button>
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
                {i > 0 && <span style={{ position: "absolute", top: "1.0625rem", right: "50%", width: "100%", height: 2, background: i <= done ? "var(--cx-green)" : "var(--grayColor200)" }} />}
                <span
                  style={{ position: "relative", display: "grid", placeItems: "center", width: "2.25rem", height: "2.25rem", borderRadius: 999, background: state === "done" ? "var(--cx-green)" : "#fff", border: state === "done" ? "none" : `2px solid ${state === "running" ? "var(--cx-brand)" : "var(--grayColor300)"}`, color: state === "done" ? "#fff" : "var(--cx-brand)", boxShadow: selected === i ? "0 0 0 4px var(--cx-brand-soft)" : undefined }}
                >
                  {state === "done" ? <Check className="size-4" strokeWidth={3} /> : state === "running" ? <Loader className="size-4 animate-spin" /> : <span style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{i + 1}</span>}
                </span>
                <span style={{ fontSize: "0.875rem", fontWeight: 600, color: selected === i ? "var(--cx-brand-text)" : "var(--cx-text)" }}>{s.label}</span>
                <span style={{ fontSize: "0.75rem", lineHeight: 1.4, color: "var(--cx-text-3)" }}>{s.description}</span>
                <span style={{ fontSize: "0.75rem", fontWeight: 600, color: state === "done" ? "var(--cx-green)" : state === "running" ? "var(--cx-brand-text)" : "var(--cx-text-3)" }}>{state === "done" ? "Completed" : state === "running" ? "In progress" : "Waiting"}</span>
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
                  <div className="cx-num" style={{ fontSize: "1.25rem", fontWeight: 650, color: "var(--cx-text)" }}>{selected < done ? f.value : "—"}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="cx-card" style={{ overflow: "hidden", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "0.625rem 1rem", flex: "none" }}>
            <h2 className="cx-h2" style={{ marginRight: "auto" }}>Activity log</h2>
            <label className="cx-search" style={{ width: "16rem" }}>
              <Search className="size-4" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search the log" />
            </label>
          </div>
          <div style={{ padding: "0 1rem 0.75rem" }}>
            <div className="vw-flex vw-justify-between cx-num" style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--cx-text-2)" }}>
              <span>Documents written</span>
              <span>
                {written} of {gallery.documents.length}
              </span>
            </div>
            <div style={{ height: 6, marginTop: "0.375rem", borderRadius: 999, background: "var(--grayColor200)" }}>
              <div style={{ width: `${(done / steps.length) * 100}%`, height: "100%", borderRadius: 999, background: "var(--cx-brand)", transition: "width 0.6s" }} />
            </div>
          </div>
          <ul className="cx-scroll" style={{ flex: 1, margin: 0, padding: "0 1rem 0.75rem", listStyle: "none", display: "flex", flexDirection: "column", gap: "0.375rem" }}>
            {[...visibleEvents].reverse().map((e, i) => (
              <li key={e} className="vw-flex vw-items-center" style={{ gap: "0.75rem", padding: "0.5rem 0.75rem", borderRadius: 8, background: "var(--cx-sunken)", border: "1px solid var(--grayColor100)", fontSize: "0.8125rem" }}>
                <span className="cx-num" style={{ color: "var(--cx-text-3)", whiteSpace: "nowrap" }}>{STAMP}{String(13 + (i % 40)).padStart(2, "0")} PM</span>
                <span style={{ display: "grid", placeItems: "center", width: "1.125rem", height: "1.125rem", borderRadius: 999, background: "var(--cx-green)", color: "#fff", flex: "none" }}>
                  <Check className="size-3" strokeWidth={3} />
                </span>
                <span style={{ color: "var(--cx-text)" }}>{e}</span>
              </li>
            ))}
            {visibleEvents.length === 0 && <li style={{ padding: "1rem", textAlign: "center", color: "var(--cx-text-3)", fontSize: "0.8125rem" }}>{playing ? "Starting the run" : "No log entries match."}</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
