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
  BriefcaseBusiness,
  Code2,
  Maximize2,
  X,
  type LucideIcon,
} from "lucide-react";
import type { AppData, DocumentGalleryData, GeneratedDocument } from "../../../data/types";
import { downloadText, fileSlug } from "../../../lib/plain";
import { DOC_LONG_TITLE, EXECUTIVE_ORDER, toStudioDocument } from "../../../lib/modernizeDocs";
import { Block } from "../ThinkDocuments";
import { Segmented, StatusChip, ToolIcon } from "../primitives";

/**
 * Live Modernize "Documentation gallery": Executive / Technical toggle, a card per generated
 * document (Ready chip + download), header refresh / process steps / download all, and a document
 * viewer dialog with Raw and Export.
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

type View = "executive" | "technical";

export function DocumentationGallery({ data, gallery }: { data: AppData; gallery: DocumentGalleryData }) {
  const [view, setView] = useState<View>("executive");
  const [open, setOpen] = useState<GeneratedDocument | null>(null);

  const docs = useMemo(() => {
    const exec = EXECUTIVE_ORDER.map((k) => gallery.documents.find((d) => d.key === k)).filter((d): d is GeneratedDocument => Boolean(d));
    return view === "executive" ? exec : gallery.documents.filter((d) => !EXECUTIVE_ORDER.includes(d.key));
  }, [gallery, view]);

  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ padding: "0.75rem 1.25rem" }}>
        <div className="vw-flex vw-items-center" style={{ gap: "0.75rem" }}>
          <span style={{ fontSize: "1.0625rem", fontWeight: 500, color: "var(--grayColor900)" }}>Documentation gallery</span>
          <Segmented
            items={[
              { key: "executive", label: "Executive", Icon: BriefcaseBusiness },
              { key: "technical", label: "Technical", Icon: Code2 },
            ]}
            active={view}
            onChange={setView}
          />
        </div>
        <div className="vw-flex vw-items-center vw-gap-sm">
          
          <ToolIcon Icon={Download} title="Download all documents" onClick={() => downloadText(`${fileSlug(data.title)}-documents.md`, gallery.documents.map((d) => toMarkdown(d, data.title)).join("\n\n---\n\n"), "text/markdown")} />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto" style={{ padding: "0.25rem 1.25rem 1.5rem" }}>
        {docs.length === 0 ? (
          <div className="text-center" style={{ paddingTop: "2.5rem", fontSize: "0.875rem", color: "var(--grayColor600)" }}>
            No technical documents for this analysis.
          </div>
        ) : (
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(17.5rem, 1fr))", gap: "1rem" }}>
            {docs.map((d) => {
              const Icon = DOC_ICON[d.icon] ?? FileStack;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setOpen(d)}
                  className="vw-card text-left vw-flex vw-flex-col"
                  style={{ gap: "0.625rem", padding: "1rem 1.125rem", minHeight: "8.5rem" }}
                >
                  <div className="vw-flex vw-items-center vw-justify-between w-full">
                    <span className="vw-flex vw-items-center vw-justify-center" style={{ width: "2.25rem", height: "2.25rem", borderRadius: "0.5rem", background: "var(--grayColor50)", border: "1px solid var(--grayColor100)", color: "var(--grayColor800)" }}>
                      <Icon className="size-4" />
                    </span>
                    <span
                      role="button"
                      title="Download this document"
                      onClick={(e) => {
                        e.stopPropagation();
                        downloadText(`${fileSlug(d.title)}.md`, toMarkdown(d, data.title), "text/markdown");
                      }}
                      style={{ color: "var(--grayColor700)" }}
                    >
                      <Download className="size-4" />
                    </span>
                  </div>
                  <div style={{ fontSize: "0.9375rem", fontWeight: 500, color: "var(--grayColor900)" }}>{d.title}</div>
                  <div style={{ fontSize: "0.8125rem", lineHeight: 1.5, color: "var(--grayColor600)", flex: 1 }}>{d.description}</div>
                  <div className="vw-flex vw-items-center vw-justify-between w-full" style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>
                    <StatusChip tone="success">Ready</StatusChip>
                    <span>{d.readMinutes} min read</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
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
