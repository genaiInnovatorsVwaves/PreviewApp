import { useMemo, useRef, useState, type ReactNode } from "react";
import { Briefcase, Package, ListChecks, PencilLine, Maximize2, Minimize2 } from "lucide-react";
import type { AppData } from "../../data/types";
import { buildThinkDocuments, type DocBlock, type StudioDocument } from "../../lib/studioDocs";
import { Segmented, fullscreenStyle } from "./primitives";

/**
 * Live Think stage: four specification tabs, an "On this page" rail (app name in accent blue,
 * numbered sections with nested items) and the document rendered as numbered section cards.
 */

const DOC_TABS = [
  { key: "brd", label: "Business requirement", Icon: Briefcase },
  { key: "prd", label: "Product requirement", Icon: Package },
  { key: "feature", label: "Feature specification", Icon: ListChecks },
  { key: "testplan", label: "Test plan", Icon: PencilLine },
] as const;

type DocKey = (typeof DOC_TABS)[number]["key"];

export function ThinkDocuments({
  data,
  toolbarExtra,
  appCode,
  documents,
}: {
  data: AppData;
  toolbarExtra?: ReactNode;
  appCode: string;
  /** Pre-built documents (Modernize: taken from the reverse-engineered set). Defaults to the Innovate builder. */
  documents?: StudioDocument[];
}) {
  const docs = useMemo(() => documents ?? buildThinkDocuments(data), [data, documents]);
  const [active, setActive] = useState<DocKey>("brd");
  const [activeSection, setActiveSection] = useState("s1");
  const scrollRef = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  const doc = (docs.find((d) => d.key === active) ?? docs[0]) as StudioDocument;

  function jump(id: string) {
    setActiveSection(id);
    const el = scrollRef.current?.querySelector(`#${active}-${id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0, ...fullscreenStyle(full) }}>
      <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ padding: "0.625rem 1.25rem", borderBottom: "1px solid var(--grayColor100)" }}>
        <Segmented
          items={DOC_TABS.map((t) => ({ ...t }))}
          active={active}
          variant="dark"
          onChange={(k) => {
            setActive(k);
            setActiveSection("s1");
            scrollRef.current?.scrollTo({ top: 0 });
          }}
        />
        <div className="vw-flex vw-items-center vw-gap-sm">
          {toolbarExtra}
        </div>
      </div>

      <div className="vw-flex flex-1" style={{ minHeight: 0 }}>
        {/* On this page */}
        <nav className="shrink-0 overflow-y-auto" style={{ width: "14.5rem", padding: "1rem 0.625rem 1rem 1rem", background: "var(--vw-color-slate-50)", borderRight: "1px solid var(--grayColor100)" }}>
          <div style={{ fontSize: "1.0625rem", fontWeight: 700, color: "var(--vw-color-blue-600)", marginBottom: "1.25rem", lineHeight: 1.3 }}>{data.title}</div>
          <div style={{ fontSize: "0.6875rem", fontWeight: 600, letterSpacing: "0.06em", color: "var(--grayColor600)", marginBottom: "0.625rem" }}>ON THIS PAGE</div>
          <ul className="vw-flex vw-flex-col" style={{ gap: "0.125rem", margin: 0, padding: 0, listStyle: "none" }}>
            {doc.sections.map((s) => {
              const on = s.id === activeSection;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => jump(s.id)}
                    className="w-full text-left"
                    style={{
                      padding: "0.3125rem 0.5rem",
                      borderRadius: "0.375rem",
                      fontSize: "0.8125rem",
                      lineHeight: 1.45,
                      color: on ? "var(--vw-color-blue-700)" : "var(--grayColor700)",
                      background: on ? "var(--vw-color-blue-100)" : "transparent",
                      borderLeft: on ? "2px solid var(--vw-color-blue-600)" : "2px solid transparent",
                    }}
                  >
                    {s.title}
                  </button>
                  {s.subs && (
                    <ul style={{ margin: "0.125rem 0 0.25rem", padding: 0, listStyle: "none" }}>
                      {s.subs.map((sub) => (
                        <li key={sub} style={{ padding: "0.25rem 0.5rem 0.25rem 1.25rem", fontSize: "0.78rem", lineHeight: 1.45, color: "var(--grayColor700)" }}>
                          {sub}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Document */}
        <div ref={scrollRef} className="relative flex-1 overflow-y-auto" style={{ padding: "1rem 1.25rem 1.5rem", background: "var(--bgColor10)" }}>
          <button type="button" title={full ? "Exit full screen" : "Read full screen"} onClick={() => setFull((f) => !f)} className="absolute vw-flex vw-items-center vw-justify-center" style={{ right: "1rem", top: "0.75rem", width: "2rem", height: "2rem", borderRadius: "0.375rem", background: "var(--accentColor500)", color: "var(--bgColor10)" }}>
            {full ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
          <h1 style={{ margin: "0 0 0.875rem", fontSize: "1.375rem", fontWeight: 700, color: "var(--grayColor900)", letterSpacing: "-0.01em" }}>{doc.title}</h1>
          <div className="vw-flex vw-flex-col" style={{ gap: "0.75rem" }}>
            {doc.sections.map((s, i) => (
              <section
                key={s.id}
                id={`${active}-${s.id}`}
                style={{ scrollMarginTop: "1rem", padding: "1.375rem 1.625rem 1.5rem", borderRadius: "0.75rem", border: "1px solid var(--grayColor200)", background: "var(--bgColor10)" }}
              >
                <div className="vw-flex vw-items-center" style={{ gap: "0.75rem", marginBottom: "1rem" }}>
                  <span className="vw-flex vw-items-center vw-justify-center shrink-0" style={{ width: "1.5rem", height: "1.5rem", borderRadius: "0.3125rem", background: "var(--vw-color-blue-100)", color: "var(--vw-color-blue-700)", fontSize: "0.75rem", fontWeight: 600 }}>
                    {i + 1}
                  </span>
                  <h2 style={{ margin: 0, fontSize: "1.1875rem", fontWeight: 700, color: "var(--grayColor900)" }}>{s.title.replace(/^\d+\.\s*/, "")}</h2>
                </div>
                <div className="vw-flex vw-flex-col" style={{ gap: "0.875rem" }}>
                  {s.blocks.map((b, j) => (
                    <Block key={j} b={b} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

const bodyText = { margin: 0, fontSize: "0.9375rem", lineHeight: 1.7, color: "var(--grayColor900)" } as const;

export function Block({ b }: { b: DocBlock }) {
  switch (b.kind) {
    case "p":
      return (
        <p style={bodyText}>
          {b.text}
          {b.refs && (
            <span>
              {" "}[{b.refs.label}:{" "}
              {b.refs.ids.map((id, i) => (
                <span key={id}>
                  {i > 0 && ", "}
                  <a href={`#${id}`} onClick={(e) => e.preventDefault()} style={{ color: "var(--vw-color-blue-600)" }}>
                    {id}
                  </a>
                </span>
              ))}
              ]
            </span>
          )}
        </p>
      );
    case "status":
      return (
        <div style={{ padding: "0.25rem 1rem", borderLeft: "3px solid var(--grayColor300)", fontSize: "0.875rem", color: "var(--grayColor600)" }}>
          {b.text}
        </div>
      );
    case "h3":
      return <h3 style={{ margin: "0.375rem 0 0", fontSize: "1rem", fontWeight: 600, color: "var(--grayColor900)" }}>{b.text}</h3>;
    case "ul":
    case "ol": {
      const Tag = b.kind;
      return (
        <Tag style={{ ...bodyText, paddingLeft: "1.375rem", listStyle: b.kind === "ul" ? "disc" : "decimal" }}>
          {b.items.map((it, i) => (
            <li key={i} style={{ marginBottom: "0.25rem" }}>{it}</li>
          ))}
        </Tag>
      );
    }
    case "callout":
      return (
        <div style={{ padding: "0.875rem 1.125rem", borderLeft: "3px solid var(--vw-color-blue-600)", background: "var(--vw-color-blue-50)", borderRadius: "0 0.375rem 0.375rem 0", fontSize: "0.9375rem", color: "var(--grayColor800)" }}>
          {b.text}
        </div>
      );
    case "table":
      return (
        <div className="overflow-x-auto" style={{ border: "1px solid var(--grayColor200)", borderRadius: "0.375rem" }}>
          <table className="w-full" style={{ borderCollapse: "collapse", fontSize: "0.875rem", lineHeight: 1.55 }}>
            <thead>
              <tr style={{ background: "var(--vw-color-slate-50)" }}>
                {b.head.map((h) => (
                  <th key={h} style={{ textAlign: "left", padding: "0.625rem 0.875rem", fontWeight: 600, color: "var(--grayColor900)", borderBottom: "1px solid var(--grayColor200)", whiteSpace: "nowrap" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i} style={{ borderTop: i ? "1px solid var(--grayColor100)" : undefined }}>
                  {r.map((c, j) => (
                    <td key={j} style={{ padding: "0.625rem 0.875rem", verticalAlign: "top", color: "var(--grayColor900)" }}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}
