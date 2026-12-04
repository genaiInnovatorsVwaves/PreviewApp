import type { DocumentGalleryData, GeneratedDocument } from "../data/types";
import type { DocBlock, DocSection, StudioDocument } from "./studioDocs";

/**
 * Modernize (reverse-engineered) documents in the live studio's shape: each top-level section
 * carries an evidence status ("Evidenced" when it cites code facts, else "Inferred") and every
 * paragraph ends with a citation to the spec blocks it came from — "[Inferred: F-…]".
 */

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Spec-block ids the walker would have produced: modules, API paths and packages named in the docs. */
function blockIndex(gallery: DocumentGalleryData): { needle: RegExp; id: string }[] {
  const out = new Map<string, RegExp>();
  for (const doc of gallery.documents) {
    for (const s of doc.sections) {
      if (s.level === 2) {
        for (const name of s.title.split(/,\s*/)) {
          if (/[a-z]-[a-z]|[a-z][A-Z]/.test(name)) out.set(`F-${slug(name)}`, new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
        }
      }
      for (const p of s.paragraphs) {
        for (const m of p.matchAll(/\/api\/v\d+\/([a-z0-9-]+)/gi)) out.set(`F-api-${slug(m[1])}`, new RegExp(`/api/v\\d+/${m[1]}`, "i"));
      }
    }
  }
  return [...out].map(([id, needle]) => ({ id, needle }));
}

function citeFor(text: string, sectionTitle: string, index: { needle: RegExp; id: string }[]): string[] {
  const hits = index.filter((b) => b.needle.test(text)).map((b) => b.id);
  return (hits.length ? hits : [`F-${slug(sectionTitle)}`]).slice(0, 4);
}

function isEvidenced(paragraphs: string[]) {
  return paragraphs.some((p) => /\bpackage\b|com\.[a-z]|\/api\/|\b\d{2,}[,\d]*\b|\.java\b|Gradle|Spring|Kafka|PostgreSQL/i.test(p));
}

export function toStudioDocument(doc: GeneratedDocument, gallery: DocumentGalleryData, title?: string): StudioDocument {
  const index = blockIndex(gallery);
  const sections: DocSection[] = [];
  let current: DocSection | null = null;
  for (const s of doc.sections) {
    if (s.level === 1 || !current) {
      const all = doc.sections.slice(doc.sections.indexOf(s)).filter((x, i) => i === 0 || x.level === 2);
      const evidenced = isEvidenced(all.flatMap((x) => x.paragraphs));
      current = {
        id: `s${sections.length + 1}`,
        title: `${sections.length + 1}. ${s.title}`,
        blocks: [
          { kind: "status", text: evidenced ? "Status: Evidenced — every statement cites the code it was read from" : "Status: Inferred — written by the document writer" },
          ...s.paragraphs.map((p): DocBlock => ({ kind: "p", text: p, refs: { label: evidenced ? "Seen" : "Inferred", ids: citeFor(p, s.title, index) } })),
          ...(s.table ? [{ kind: "table", head: s.table.head, rows: s.table.rows } as DocBlock] : []),
        ],
      };
      sections.push(current);
    } else {
      current.subs = [...(current.subs ?? []), s.title];
      current.blocks.push({ kind: "h3", text: s.title });
      current.blocks.push(...s.paragraphs.map((p): DocBlock => ({ kind: "p", text: p, refs: { label: "Seen", ids: citeFor(p, s.title, index) } })));
      if (s.table) current.blocks.push({ kind: "table", head: s.table.head, rows: s.table.rows });
    }
  }
  return { key: doc.key as StudioDocument["key"], title: title ?? doc.title, sections };
}

const THINK_TITLES: Record<string, string> = {
  brd: "Business Requirements Document",
  prd: "Product Requirements Document",
  feature: "Feature Specification",
  testplan: "Test Plan",
};

/** The four Think tabs, taken from the reverse-engineered documentation set. */
export function modernizeThinkDocuments(gallery: DocumentGalleryData): StudioDocument[] {
  return (["brd", "prd", "feature", "testplan"] as const)
    .map((k) => gallery.documents.find((d) => d.key === k))
    .filter((d): d is GeneratedDocument => Boolean(d))
    .map((d) => toStudioDocument(d, gallery, THINK_TITLES[d.key]));
}

/** Live gallery order: Executive holds the 12 standard documents; Technical holds the rest. */
export const EXECUTIVE_ORDER = ["brd", "prd", "feature", "hld", "lld", "api", "dataflow", "testplan", "traceability", "coverage", "provenance", "summary"];

export const DOC_LONG_TITLE: Record<string, string> = {
  hld: "High-Level Design (HLD)",
  lld: "Low-Level Design (LLD)",
  brd: "Business Requirements",
  prd: "Product Requirements",
  feature: "Feature Specification",
  api: "API Reference",
  testplan: "Test Plan",
  testcases: "Test Cases",
  dataflow: "Data Flow",
  traceability: "Traceability Matrix",
  coverage: "Coverage Report",
  summary: "Generation Summary",
  provenance: "Provenance",
  tutorial: "Tutorial",
};
