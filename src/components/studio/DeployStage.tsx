import { securityReportsFor } from "../../lib/securityReports";
import { useState } from "react";
import { CircleCheck, Check, Rocket, ArrowDownUp, LayoutGrid, FileText, ShieldCheck, Package, Download } from "lucide-react";
import type { AppData } from "../../data/types";
import { PillTabs, Segmented, StatusChip, RowCard, ListWell } from "./primitives";
import { downloadText, fileSlug } from "../../lib/plain";
import { SecurityReports } from "./SecurityReports";

/**
 * Live Deploy stage: "Generation" shows the Application card — three phase pills
 * (Configuration generation → Code generation → Deployment) and the pipeline run, with
 * "then" separators and a "Runs in parallel" group; "Reports & Artifacts" lists the outputs.
 */

interface Pipeline {
  name: string;
  steps: string[];
  minutes: number;
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function pipelinesFor(d: AppData): { first: Pipeline; parallel: Pipeline[]; last: Pipeline } {
  const svc = slug(d.title).slice(0, 28);
  const entities = d.entities.map((e) => e.name);
  return {
    first: {
      name: "Prepare the solution",
      minutes: 4,
      steps: ["Resolve solution manifest", "Validate module dependencies", "Reserve namespace", ...entities.slice(0, 6).map((e) => `Register ${e} schema`), "Create solution record", "Bind identity realm", "Attach observability stack", "Publish solution version", "Notify platform registry"],
    },
    parallel: [
      {
        name: "Set up the application",
        minutes: 17,
        steps: [
          "Create database",
          ...entities.map((e) => `Migrate ${e} table`),
          "Apply indexes and constraints",
          "Seed reference data",
          `Build ${svc}-api image`,
          "Scan image for vulnerabilities",
          "Push image to registry",
          "Create Kubernetes deployment",
          "Configure service and ingress",
          "Provision secrets",
          "Run readiness probe",
          "Register APIs in gateway",
          `Apply ${d.createData.accessRoles.length} role policies`,
          "Enable audit logging",
        ],
      },
      {
        name: "Export the configuration",
        minutes: 6,
        steps: ["Export menu structure", "Export screen definitions", `Export ${d.createData.workflows.length} workflows`, `Export ${d.createData.businessRules.length} business rules`, `Export ${d.createData.aiAgents.length} Code Singularity agents`, "Export notification templates", "Export SLA templates", "Export schedulers", "Package configuration bundle", "Sign bundle", "Upload to config store"],
      },
    ],
    last: {
      name: "Publish the user interface",
      minutes: 9,
      steps: ["Install dependencies", "Build React bundle", "Run unit tests", "Upload static assets", "Invalidate CDN cache", "Register micro-frontend route", "Smoke test landing page"],
    },
  };
}

const JOB_H = 66;
const JOB_GAP = 10;
const LANE_H = JOB_H * 2 + JOB_GAP;
const WIRE_W = 40;

/** The lines between two stages: every job on the left feeds every job on the right. */
function Wires({ from, to }: { from: number; to: number }) {
  const ys = (n: number) => Array.from({ length: n }, (_, i) => LANE_H / 2 + (i - (n - 1) / 2) * (JOB_H + JOB_GAP));
  const mid = WIRE_W / 2;
  return (
    <svg width={WIRE_W} height={LANE_H} className="shrink-0" style={{ marginTop: "1.5rem" }} aria-hidden>
      {ys(from).flatMap((a) =>
        ys(to).map((b) => (
          <path key={`${a}-${b}`} d={a === b ? `M0 ${a} H${WIRE_W}` : `M0 ${a} H${mid - 6} Q${mid} ${a} ${mid} ${a + (b > a ? 6 : -6)} V${b + (b > a ? -6 : 6)} Q${mid} ${b} ${mid + 6} ${b} H${WIRE_W}`} fill="none" stroke="var(--cx-green)" strokeWidth="1.5" />
        )),
      )}
    </svg>
  );
}

/**
 * How long each step of a job took, in seconds, adding up exactly to the job's minutes. Builds, scans, tests and
 * migrations take longest; registering and notifying are quick.
 */
function stepSeconds(job: Pipeline): number[] {
  const weight = (st: string, k: number) =>
    (/build|scan|test|migrate|seed|create database|run readiness|install dependencies|smoke/i.test(st) ? 6 : /push|upload|deploy|provision|export|apply|index/i.test(st) ? 3 : 1) + ((k * 7) % 5) / 4;
  const w = job.steps.map(weight);
  const sum = w.reduce((a, b) => a + b, 0);
  const total = job.minutes * 60;
  const out = w.map((x) => Math.max(1, Math.floor((x / sum) * total)));
  out[out.indexOf(Math.max(...out))] += total - out.reduce((a, b) => a + b, 0);
  return out;
}
const clock = (sec: number) => (sec < 60 ? `${sec}s` : `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, "0")}s`);

function Generation({ data, released }: { data: AppData; released: boolean }) {
  const p = pipelinesFor(data);
  const access: Pipeline = { name: "Apply access rules", minutes: 8, steps: data.createData.accessRoles.map((r) => `Apply the ${r.name} policy`) };
  const stages: { name: string; jobs: Pipeline[] }[] = [
    { name: "Prepare", jobs: [p.first] },
    { name: "Build", jobs: p.parallel },
    { name: "Publish", jobs: [p.last] },
    { name: "Secure", jobs: [access] },
    { name: "Live", jobs: [] },
  ];
  const all = stages.flatMap((st) => st.jobs);
  const [sel, setSel] = useState(all[0].name);
  const job = all.find((j) => j.name === sel) ?? all[0];
  const steps = all.reduce((n, x) => n + x.steps.length, 0);
  // The pipeline runs Prepare, then the Build jobs side by side, then Publish and Secure: the slowest Build job sets the pace.
  const phases = [
    { label: "Configuration generated", seconds: p.first.minutes * 60 },
    { label: "Code built and tested", seconds: Math.max(...p.parallel.map((j) => j.minutes)) * 60 },
    { label: "Deployed and secured", seconds: (p.last.minutes + access.minutes) * 60 },
  ];
  const total = phases.reduce((n, x) => n + x.seconds, 0);
  const time = (sec: number) => (sec < 60 ? `${sec} sec` : `${Math.round(sec / 60)} min`);
  const fact = (value: string, text: string) => (
    <div>
      <div className="cx-num" style={{ fontSize: "1.25rem", fontWeight: 600, letterSpacing: "-0.02em", color: "var(--cx-text)" }}>{value}</div>
      <div style={{ fontSize: "0.75rem", color: "var(--cx-text-2)" }}>{text}</div>
    </div>
  );
  return (
    <div className="cx flex-1 overflow-y-auto" style={{ padding: "1rem 1.25rem 1.5rem", background: "var(--cx-surface)" }}>
      {/* The outcome */}
      <div className="vw-flex vw-items-center" style={{ gap: "2rem", flexWrap: "wrap", paddingBottom: "0.875rem" }}>
        <div style={{ marginRight: "auto", flex: "1 1 0", minWidth: "20rem" }}>
          <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", fontSize: "1.0625rem", fontWeight: 600, color: "var(--cx-text)" }}>
            <CircleCheck className="size-5" style={{ color: "var(--cx-green)" }} />
            {released ? "Version 1.0 is live" : "Version 1.0 is ready to release"}
          </div>
          <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>{released ? `Once the requirements and release were approved, the automated build and deploy took ${time(total)}.` : "Every step passed in the test environment. It goes live once the release is approved."}</div>
          {released && (() => {
            // The evidence a reviewer asks for: where it runs, which pipeline run and commit, who approved it, how to roll back.
            const h = [...data.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
            const sponsor = data.createData.accessRoles.find((r) => /chief|head of|director/i.test(r.name))?.name ?? "business sponsor";
            return (
              <div className="cx-num" style={{ marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
                Production, EU West · pipeline run #{1400 + (h % 600)} · commit {(h >>> 4).toString(16).padStart(7, "0").slice(0, 7)} · release approved by the change board and the {sponsor} · one-step rollback to the previous version
              </div>
            );
          })()}
        </div>
        {fact(time(total), "build and deploy pipeline")}
        {fact(String(steps), "steps run")}
        {fact("0", "steps failed")}
      </div>

      {/* Where the time went: one bar, split by phase */}
      <div className="vw-flex" style={{ gap: 3, height: "0.5rem", borderRadius: 999, overflow: "hidden" }}>
        {phases.map((ph, k) => (
          <span key={ph.label} title={`${ph.label}: ${time(ph.seconds)}`} style={{ flex: Math.max(ph.seconds, 30), background: `color-mix(in srgb, var(--cx-brand) ${[45, 100, 70][k]}%, #fff)` }} />
        ))}
      </div>
      <div className="vw-flex" style={{ gap: "1.5rem", flexWrap: "wrap", margin: "0.5rem 0 1.25rem", fontSize: "0.8125rem", color: "var(--cx-text-2)" }}>
        {phases.map((ph, k) => (
          <span key={ph.label} className="vw-flex vw-items-center" style={{ gap: "0.375rem" }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: `color-mix(in srgb, var(--cx-brand) ${[45, 100, 70][k]}%, #fff)` }} />
            {ph.label}
            <b className="cx-num" style={{ fontWeight: 500, color: "var(--cx-text)" }}>{time(ph.seconds)}</b>
          </span>
        ))}
      </div>

      {/* The pipeline: stages left to right, jobs that ran side by side stacked in one stage */}
      <div style={{ overflowX: "auto", border: "1px solid var(--cx-line)", borderRadius: "var(--cx-r-lg)", background: "var(--cx-sunken)", padding: "0.75rem 1rem 1rem" }}>
        <div className="vw-flex" style={{ minWidth: "46rem" }}>
          {stages.map((st, i) => (
            <div key={st.name} className="vw-flex" style={{ flex: st.jobs.length ? 1 : "none", minWidth: 0 }}>
              {i > 0 && <Wires from={stages[i - 1].jobs.length || 1} to={st.jobs.length || 1} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ height: "1.5rem", fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-text-2)", whiteSpace: "nowrap", textAlign: st.jobs.length ? "left" : "center" }}>{st.name}</div>
                <div className="vw-flex vw-flex-col vw-justify-center" style={{ height: LANE_H, gap: JOB_GAP }}>
                  {st.jobs.length === 0 ? (
                    <div className="vw-flex vw-flex-col vw-items-center" style={{ gap: "0.25rem", width: "4.5rem" }}>
                      <span style={{ display: "grid", placeItems: "center", width: "2.25rem", height: "2.25rem", borderRadius: 999, background: "var(--cx-green)", color: "#fff", boxShadow: "0 0 0 4px var(--cx-green-soft)" }}>
                        <Rocket className="size-4" />
                      </span>
                      <span style={{ fontSize: "0.75rem", fontWeight: 500, color: "var(--cx-green)" }}>Version 1.0</span>
                    </div>
                  ) : (
                    st.jobs.map((j) => {
                      const on = j.name === job.name;
                      return (
                        <button key={j.name} type="button" onClick={() => setSel(j.name)} title="Show the steps of this job" className="vw-flex text-left" style={{ height: JOB_H, gap: "0.5rem", padding: "0.5rem 0.625rem", borderRadius: "var(--cx-r)", background: "var(--cx-surface)", border: `1px solid ${on ? "var(--cx-brand)" : "var(--cx-line-strong)"}`, boxShadow: on ? "0 0 0 3px var(--cx-brand-soft)" : "var(--cx-shadow-xs)" }}>
                          <CircleCheck className="size-4 shrink-0" style={{ marginTop: 1, color: "var(--cx-green)" }} />
                          <span style={{ minWidth: 0 }}>
                            <span style={{ display: "block", fontSize: "0.8125rem", fontWeight: 500, lineHeight: 1.25, color: "var(--cx-text)" }}>{j.name}</span>
                            <span className="cx-num" style={{ display: "block", marginTop: "0.125rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
                              {j.steps.length} steps · {j.minutes} min
                            </span>
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* The selected job, step by step */}
      <div className="vw-flex vw-items-baseline" style={{ gap: "0.625rem", margin: "1rem 0 0.5rem" }}>
        <h2 className="cx-h2">{job.name}</h2>
        <span className="cx-num" style={{ fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>
          {job.steps.length} steps, all passed, in {job.minutes} min
        </span>
      </div>
      <ol className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(17rem, 1fr))", gap: "0 2rem", margin: 0, padding: 0, listStyle: "none" }}>
        {job.steps.map((st, k) => (
          <li key={st} className="vw-flex vw-items-center" style={{ gap: "0.5rem", padding: "0.3125rem 0", borderBottom: "1px solid var(--cx-line)", fontSize: "0.8125rem", color: "var(--cx-text)" }}>
            <span className="cx-num shrink-0" style={{ width: "1.25rem", fontSize: "0.6875rem", color: "var(--cx-text-3)" }}>{String(k + 1).padStart(2, "0")}</span>
            <Check className="size-3.5 shrink-0" style={{ color: "var(--cx-green)" }} />
            <span style={{ flex: 1 }}>{st}</span>
            <span className="cx-num shrink-0" style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{clock(stepSeconds(job)[k])}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

type ReportKind = "documents" | "security" | "artifacts";

function Reports({ data }: { data: AppData }) {
  const [kind, setKind] = useState<ReportKind>("documents");
  const svc = slug(data.title);
  const items: Record<ReportKind, { name: string; detail: string; chip: [string, "success" | "warning" | "info" | "neutral"] }[]> = {
    documents: [
      { name: "Business Requirements Document", detail: "PDF · written in Think", chip: ["Approved", "success"] },
      { name: "Product Requirements Document", detail: "PDF · written in Think", chip: ["Approved", "success"] },
      { name: "Feature Specification", detail: `${data.useCases.length} features · PDF`, chip: ["Approved", "success"] },
      { name: "Test Plan", detail: "Functional, validation and business-rule cases · PDF", chip: ["Approved", "success"] },
      { name: "Service interface specification", detail: `${data.createData.endpoints.length} API endpoints`, chip: ["Generated", "info"] },
      { name: "Release notes", detail: "v1.0.0 · Markdown", chip: ["Generated", "info"] },
    ],
    security: [
      ...securityReportsFor(data).map((r): { name: string; detail: string; chip: [string, "success" | "warning"] } => ({
        name: r.name,
        detail: (["Critical", "High", "Medium", "Low"] as const).map((k) => `${r.counts[k]} ${k.toLowerCase()}`).join(" · ") + (r.result === "Review" ? ` · ${r.findings.filter((f) => f.status !== "Fixed").length} fix proposed` : ""),
        chip: r.result === "Passed" ? ["Passed", "success"] : ["Review", "warning"],
      })),
    ],
    artifacts: [
      { name: `${svc}-api:1.0.0`, detail: "Container image · 214 MB", chip: ["Published", "success"] },
      { name: `${svc}-ui-1.0.0.tgz`, detail: "React bundle · 3.8 MB", chip: ["Published", "success"] },
      { name: `${svc}-config-1.0.0.zip`, detail: "Configuration bundle · 412 KB", chip: ["Published", "success"] },
      { name: `${svc}-db-migrations-1.0.0.sql`, detail: `${data.entities.length} tables · 46 KB`, chip: ["Published", "success"] },
    ],
  };
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <div style={{ padding: "0.75rem 1.25rem" }}>
        <Segmented<ReportKind>
          items={[
            { key: "documents", label: "Documents", Icon: FileText },
            { key: "security", label: "Security reports", Icon: ShieldCheck },
            { key: "artifacts", label: "Outputs", Icon: Package },
          ]}
          active={kind}
          onChange={setKind}
        />
      </div>
      {kind === "security" && <SecurityReports data={data} />}
      {kind !== "security" && <ListWell>
        {items[kind].map((it) => (
          <RowCard key={it.name}>
            <div className="vw-flex vw-items-center vw-gap-md">
              <span className="vw-flex vw-items-center vw-justify-center shrink-0" style={{ width: "2rem", height: "2rem", borderRadius: "0.5rem", background: "var(--grayColor100)" }}>
                {kind === "documents" ? <FileText className="size-4" /> : <Package className="size-4" />}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--grayColor900)" }}>{it.name}</div>
                <div style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>{it.detail}</div>
              </div>
              <span style={{ marginLeft: "auto" }}>
                <StatusChip tone={it.chip[1]}>{it.chip[0]}</StatusChip>
              </span>
              <button type="button" title="Download summary" className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm" onClick={() => downloadText(`${fileSlug(it.name)}.txt`, `${it.name}\n${data.title}\n\n${it.detail}\nStatus: ${it.chip[0]}\n`)}>
                <Download className="size-4" />
              </button>
            </div>
          </RowCard>
        ))}
      </ListWell>}
    </div>
  );
}

export function DeployStage({ data, released = true }: { data: AppData; released?: boolean }) {
  const [tab, setTab] = useState<"generation" | "reports">("generation");
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <PillTabs
        tabs={[
          { key: "generation", label: "Build and release" },
          { key: "reports", label: "Reports and outputs" },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === "generation" ? <Generation data={data} released={released} /> : <Reports data={data} />}
    </div>
  );
}
