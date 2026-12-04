import { useMemo, useState } from "react";
import {
  Briefcase,
  Package,
  ListChecks,
  Network,
  Layers,
  Webhook,
  Workflow,
  ClipboardCheck,
  TestTubes,
  GitCompareArrows,
  Gauge,
  Fingerprint,
  FileStack,
  GraduationCap,
  Download,
  Maximize2,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AppData, DocumentGalleryData, GeneratedDocument } from "../../../data/types";
import { downloadText, fileSlug } from "../../../lib/plain";
import { DOC_LONG_TITLE, toStudioDocument } from "../../../lib/modernizeDocs";
import { Block } from "../ThinkDocuments";

/**
 * Every document written from the imported code, grouped by what it is for: requirements, design,
 * testing and the analysis itself. Each row says how large the document is; selecting it opens
 * the viewer, and each can be downloaded on its own or all together.
 */

const DOC_ICON: Record<GeneratedDocument["icon"], LucideIcon> = {
  brd: Briefcase,
  prd: Package,
  feature: ListChecks,
  hld: Network,
  lld: Layers,
  api: Webhook,
  dataflow: Workflow,
  testplan: ClipboardCheck,
  testcases: TestTubes,
  traceability: GitCompareArrows,
  coverage: Gauge,
  provenance: Fingerprint,
  summary: FileStack,
  tutorial: GraduationCap,
};

/** The documents by what they are for, in the order someone new to the system would read them. */
const GROUPS: { title: string; about: string; keys: string[] }[] = [
  { title: "Requirements", about: "What the system does and why", keys: ["brd", "prd", "feature"] },
  { title: "Design", about: "How it is built", keys: ["hld", "lld", "api", "dataflow"] },
  { title: "Testing", about: "How it is proved", keys: ["testplan", "testcases", "traceability", "coverage"] },
  { title: "About the analysis", about: "Where each statement comes from", keys: ["summary", "provenance", "tutorial"] },
];

/** One short line per document, written to fit a narrow column. */
const ABOUT: Record<string, string> = {
  brd: "Goals, findings, processes, rules and controls",
  prd: "Stories, requirements and permissions",
  feature: "Each feature's flow, exceptions and criteria",
  hld: "Modules, boundaries and key decisions",
  lld: "Services, data and error handling",
  api: "Every service with inputs, outputs and errors",
  dataflow: "What comes in, how it moves, what goes out",
  testplan: "The approach and what must pass",
  testcases: "Every case with its expected result",
  traceability: "Each requirement to its code and tests",
  coverage: "What was found against what is documented",
  summary: "What was analysed and what was produced",
  provenance: "Where each statement comes from",
  tutorial: "A guided walk for a new team member",
};

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const reading = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ""}`.trim() : `${min} min`);

export function DocumentationGallery({ data, gallery }: { data: AppData; gallery: DocumentGalleryData }) {
  const [open, setOpen] = useState<GeneratedDocument | null>(null);

  const groups = useMemo(() => {
    const placed = new Set(GROUPS.flatMap((g) => g.keys));
    const rest = gallery.documents.filter((d) => !placed.has(d.key));
    return GROUPS.map((g, n) => ({ ...g, docs: [...g.keys.map((k) => gallery.documents.find((d) => d.key === k)).filter((d): d is GeneratedDocument => Boolean(d)), ...(n === GROUPS.length - 1 ? rest : [])] })).filter((g) => g.docs.length);
  }, [gallery]);
  const total = gallery.documents.reduce((n, d) => n + d.readMinutes, 0);
  const save = (d: GeneratedDocument) => downloadText(`${fileSlug(d.title)}.md`, toMarkdown(d, data.title), "text/markdown");

  return (
    <div className="cx vw-flex vw-flex-col flex-1" style={{ minHeight: 0, background: "var(--cx-surface)" }}>
      <div className="vw-flex vw-items-center shrink-0" style={{ gap: "0.75rem", padding: "0.75rem 1.25rem 0.625rem" }}>
        <div style={{ marginRight: "auto", minWidth: 0 }}>
          <div style={{ fontSize: "1rem", fontWeight: 500, color: "var(--cx-text)" }}>All documents</div>
          <div style={{ fontSize: "0.8125rem", color: "var(--cx-text-3)" }}>
            {count(gallery.documents.length, "document")} written from the code of {gallery.repoUrl.replace(/^https?:\/\//, "")} · about {reading(total)} of reading in all
          </div>
        </div>
        <button type="button" className="cx-btn is-sm shrink-0" onClick={() => downloadText(`${fileSlug(data.title)}-documents.md`, gallery.documents.map((d) => toMarkdown(d, data.title)).join("\n\n---\n\n"), "text/markdown")}>
          <Download className="size-3.5" />
          Download all
        </button>
      </div>

      <div className="flex-1" style={{ minHeight: 0, display: "grid", gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))`, gap: "0.75rem", padding: "0 1.25rem 1rem" }}>
        {groups.map((g) => (
          <section key={g.title} className="vw-flex vw-flex-col" style={{ minHeight: 0, border: "1px solid var(--cx-line)", borderRadius: "var(--cx-r-lg)", overflow: "hidden" }}>
            <header className="shrink-0" style={{ padding: "0.5rem 0.875rem 0.5625rem", background: "var(--cx-sunken)", borderBottom: "1px solid var(--cx-line)" }}>
              <div className="vw-flex vw-items-baseline" style={{ gap: "0.5rem" }}>
                <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--cx-text)" }}>{g.title}</span>
                <span className="cx-num" style={{ marginLeft: "auto", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{g.docs.length}</span>
              </div>
              <div style={{ fontSize: "0.75rem", color: "var(--cx-text-3)" }}>{g.about}</div>
            </header>
            <div className="overflow-y-auto" style={{ flex: 1, minHeight: 0 }}>
              {g.docs.map((d, n) => {
                const Icon = DOC_ICON[d.icon] ?? FileStack;
                const chapters = d.sections.filter((x) => x.level === 1).length;
                return (
                  <div key={d.key} role="button" tabIndex={0} title={`Open ${DOC_LONG_TITLE[d.key] ?? d.title}`} onClick={() => setOpen(d)} onKeyDown={(e) => e.key === "Enter" && setOpen(d)} className="cx-doc vw-flex" style={{ gap: "0.625rem", padding: "0.5625rem 0.5rem 0.5625rem 0.875rem", borderTop: n ? "1px solid var(--cx-line)" : undefined, cursor: "pointer" }}>
                    <Icon className="size-4 shrink-0" style={{ marginTop: "0.125rem", color: "var(--cx-text-2)" }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: "0.875rem", fontWeight: 500, lineHeight: 1.3, color: "var(--cx-text)" }}>{d.title}</div>
                      <div style={{ marginTop: "0.125rem", fontSize: "0.8125rem", lineHeight: 1.4, color: "var(--cx-text-2)" }}>{ABOUT[d.key] ?? d.description}</div>
                      <div className="cx-num" style={{ marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--cx-text-3)" }}>
                        {count(chapters, "section")} · {reading(d.readMinutes)}
                      </div>
                    </div>
                    <button
                      type="button"
                      title={`Download ${d.title}`}
                      aria-label={`Download ${d.title}`}
                      className="cx-btn is-ghost is-icon is-sm shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        save(d);
                      }}
                    >
                      <Download className="size-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {open && <DocumentDialog doc={open} gallery={gallery} appTitle={data.title} onClose={() => setOpen(null)} />}
    </div>
  );
}

function toMarkdown(doc: GeneratedDocument, appTitle: string) {
  return [
    `# ${DOC_LONG_TITLE[doc.key] ?? doc.title} — ${appTitle}`,
    "",
    ...doc.sections.flatMap((s) => [`${s.level === 1 ? "##" : "###"} ${s.id}. ${s.title}`, "", ...s.paragraphs.flatMap((p) => [p, ""]), ...(s.table ? [`| ${s.table.head.join(" | ")} |`, `| ${s.table.head.map(() => "---").join(" | ")} |`, ...s.table.rows.map((r) => `| ${r.join(" | ")} |`), ""] : [])]),
  ].join("\n");
}

function DocumentDialog({ doc, gallery, appTitle, onClose }: { doc: GeneratedDocument; gallery: DocumentGalleryData; appTitle: string; onClose: () => void }) {
  const [raw, setRaw] = useState(false);
  const [full, setFull] = useState(false);
  const studio = useMemo(() => toStudioDocument(doc, gallery), [doc, gallery]);
  const Icon = DOC_ICON[doc.icon] ?? FileStack;

  return (
    <div className="fixed inset-0 z-50 vw-flex vw-items-center vw-justify-center" style={{ background: "rgba(0,0,0,0.35)", padding: full ? 0 : "2rem 4.5rem" }} onClick={onClose}>
      <div
        className="vw-flex vw-flex-col w-full h-full"
        style={{ background: "var(--bgColor10)", borderRadius: full ? 0 : "0.875rem", boxShadow: "0 12px 32px rgba(0,0,0,0.18)", overflow: "hidden" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ padding: "0.875rem 1.25rem", borderBottom: "1px solid var(--grayColor100)" }}>
          <div className="vw-flex vw-items-center" style={{ gap: "0.75rem" }}>
            <span className="vw-flex vw-items-center vw-justify-center" style={{ width: "2.25rem", height: "2.25rem", borderRadius: "999px", background: "var(--grayColor50)", color: "var(--grayColor800)" }}>
              <Icon className="size-4" />
            </span>
            <span style={{ fontSize: "1rem", fontWeight: 500, color: "var(--grayColor900)" }}>{doc.title}</span>
          </div>
          <div className="vw-flex vw-items-center" style={{ gap: "0.75rem" }}>
            <label className="vw-flex vw-items-center cursor-pointer" style={{ gap: "0.5rem", fontSize: "0.875rem", color: "var(--grayColor700)" }}>
              Plain text
              <span
                onClick={() => setRaw((r) => !r)}
                style={{ width: "2.25rem", height: "1.25rem", borderRadius: "999px", background: raw ? "var(--accentColor500)" : "var(--grayColor200)", position: "relative", transition: "background .15s" }}
              >
                <span style={{ position: "absolute", top: "0.125rem", left: raw ? "1.125rem" : "0.125rem", width: "1rem", height: "1rem", borderRadius: "999px", background: "var(--bgColor10)", transition: "left .15s", boxShadow: "0 1px 2px rgba(0,0,0,.2)" }} />
              </span>
            </label>
            <button type="button" className="nst-btn nst-btn--sm vw-flex vw-items-center" style={{ gap: "0.375rem" }} onClick={() => downloadText(`${fileSlug(doc.title)}.md`, toMarkdown(doc, appTitle), "text/markdown")}>
              <Download className="size-4" />
              Download
            </button>
            <button type="button" title={full ? "Restore" : "Expand"} onClick={() => setFull((f) => !f)} className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm">
              <Maximize2 className="size-4" />
            </button>
            <button type="button" title="Close" onClick={onClose} className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm">
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto" style={{ padding: "2rem 2.5rem 3rem" }}>
          {raw ? (
            <pre style={{ margin: 0, whiteSpace: "pre-wrap", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "0.8125rem", lineHeight: 1.65, color: "var(--grayColor900)" }}>
              {toMarkdown(doc, appTitle)}
            </pre>
          ) : (
            <div>
              <h1 style={{ margin: "0 0 1rem", fontSize: "1.875rem", fontWeight: 600, color: "var(--grayColor900)" }}>
                {DOC_LONG_TITLE[doc.key] ?? doc.title} — {appTitle}
              </h1>
              <p style={{ margin: "0 0 1.5rem", fontSize: "0.9375rem", lineHeight: 1.7, color: "var(--grayColor900)" }}>
                Assembled from the checked specs of {gallery.repoUrl.replace(/^https?:\/\//, "")}. Every statement keeps its label (<code>seen</code> read in the code at the cited line, <code>inferred</code> a conclusion from what was read,{" "}
                <code>unknown</code> a question for the client) and links to the spec block its evidence comes from. Section status: <b>Evidenced</b> (from the blocks), <b>Inferred</b> (summarised from cited blocks), <b>Needs client input</b> (not in the source).
              </p>
              <div className="vw-flex vw-flex-col" style={{ gap: "1rem" }}>
                {studio.sections.map((s) => (
                  <section key={s.id} className="vw-flex vw-flex-col" style={{ gap: "0.875rem" }}>
                    <h2 style={{ margin: "0.75rem 0 0", fontSize: "1.375rem", fontWeight: 600, color: "var(--grayColor900)" }}>{s.title}</h2>
                    {s.blocks.map((b, j) => (
                      <Block key={j} b={b} />
                    ))}
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
