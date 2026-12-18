import type { AppData, DocumentGalleryData } from "../data/types";

/**
 * The activity log of a code analysis, step by step: what was done in each of the five steps,
 * stamped where it fell in that step's time. Built from the application's own figures, records,
 * rules, connected systems and documents, so every entry agrees with what the other tabs show.
 */

export interface LogEntry {
  step: number;
  at: number;
  text: string;
  /** A finding someone may want to act on, not just progress. */
  note?: boolean;
}

export interface RunStep {
  label: string;
  description: string;
  duration: string;
  facts: { label: string; value: string }[];
}

const seconds = (d: string) => [...d.matchAll(/(\d+)\s*([hms])/g)].reduce((n, [, v, u]) => n + Number(v) * (u === "h" ? 3600 : u === "m" ? 60 : 1), 0);
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const plural = (s: string) => (/(s|x|ch|sh)$/i.test(s) ? `${s}es` : /[^aeiou]y$/i.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`);
const hash = (s: string) => [...s].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

/** "Lines of COBOL: 1.2 million" reads as "1.2 million lines of COBOL". */
function factLine(f: { label: string; value: string }): string {
  const l = f.label.replace(/^Of those, /i, "");
  if (/^years in service$/i.test(l)) return `code in service for ${f.value} years`;
  if (/^(lines|programs|screens|batch|jobs|classes|modules|copybooks|tables|program-to|business rules|rules|fixed|documents|statements|questions|services|files|calls)/i.test(l)) return `${f.value} ${low(l)}`;
  return `${l}: ${f.value}`;
}

export function analysisLogFor(data: AppData, gallery: DocumentGalleryData, steps: RunStep[], start: number): LogEntry[] {
  const out: LogEntry[] = [];
  const legacy = `${data.modernization?.legacySummary ?? ""} ${steps.map((s) => s.description).join(" ")}`;
  const mainframe = /cobol|mainframe|jcl|cics|copybook/i.test(legacy);
  const unit = mainframe ? "program" : "module";
  const repo = gallery.repoUrl.replace(/^https?:\/\//, "");
  const h = hash(data.id);
  const commit = h.toString(16).padStart(8, "0").slice(0, 7);
  const ents = data.entities.filter((e) => !/ (status change|approval|attachment|comment|change record)$/i.test(e.name));
  const core = ents.slice(0, 8);
  const rules = data.createData.businessRules;
  const integrations = data.architecture.sections.flatMap((s) => s.integrations ?? []);
  const docs = gallery.documents;
  const facts = (i: number) => steps[i]?.facts ?? [];

  const lines: { text: string; note?: boolean }[][] = [
    // 1. Clone the source repository
    [
      { text: `Connected to ${repo} with a read-only access key` },
      { text: `Cloned the main branch at commit ${commit}` },
      { text: mainframe ? "Unloaded the program library, copybooks, job control and screen maps from the source partitioned datasets" : "Fetched the source, build files, page templates and configuration" },
      ...facts(0).map((f) => ({ text: `Counted ${factLine(f)}` })),
      { text: "Left out compiled output, generated files and test data" },
      { text: "Recorded a checksum for every file, so the analysis can be repeated on exactly this copy" },
      { text: "Confirmed the running system was not touched: the work continues on the copy only" },
    ],
    // 2. Read the code
    [
      { text: mainframe ? "Parsed every COBOL program, copybook and JCL member" : "Parsed every source file and build definition" },
      ...facts(1).map((f) => ({ text: `Catalogued ${factLine(f)}` })),
      ...core.slice(0, 6).map((e) => ({ text: `Found where ${low(plural(e.name))} are stored, created and changed (${e.fields.length} fields)` })),
      { text: `Matched each screen to the ${unit}s behind it` },
      { text: `Flagged ${3 + (h % 9)} ${unit}s whose source could not be matched to what runs in production`, note: true },
    ],
    // 3. Map what depends on what
    [
      { text: `Traced calls between ${unit}s and the data each one reads and writes` },
      ...facts(2).map((f) => ({ text: `Mapped ${factLine(f)}`, note: /never run|unused|no consumer/i.test(f.label) })),
      ...integrations.slice(0, 4).map((x) => ({ text: `Traced the ${x.direction === "Inbound" ? "feed from" : x.direction === "Outbound" ? "feed to" : "two-way link with"} ${x.name}` })),
      ...core.slice(0, 4).flatMap((e) => (e.relationships[0] ? [{ text: `Linked ${low(e.name)} records: ${low(e.relationships[0].description.replace(/\.$/, ""))}` }] : [])),
      { text: "Ordered the batch chain by what must finish before what" },
    ],
    // 4. Work out the design
    [
      { text: "Grouped the logic by business record and by process" },
      ...facts(3).map((f) => ({ text: `Recovered ${factLine(f)}`, note: /only in code|policy/i.test(f.label) })),
      ...rules.slice(0, 6).map((r) => ({ text: `Rule written down: ${r.name.replace(/\.$/, "")}` })),
      { text: `Sent ${steps.flatMap((s) => s.facts).find((f) => /questions/i.test(f.label))?.value ?? 6 + (h % 7)} questions about unclear rules to the business owners`, note: true },
      { text: `Designed ${core.length} services, one for each main business record, with their data and interfaces` },
    ],
    // 5. Write the documents
    [
      ...docs.map((d, i) => ({ text: `Wrote ${d.title} (${i + 1} of ${docs.length})` })),
      ...facts(4).filter((f) => !/documents written/i.test(f.label)).map((f) => ({ text: /questions/i.test(f.label) ? `Included the business's answers to all ${f.value} questions` : `Checked ${factLine(f)}` })),
      { text: "Every statement checked against the code it came from" },
    ],
  ];

  let t = start;
  steps.forEach((s, i) => {
    const span = seconds(s.duration) * 1000;
    const body = lines[Math.min(i, lines.length - 1)] ?? [];
    const all = [{ text: `Started: ${low(s.label)}` }, ...body, { text: `Finished: ${low(s.label)} in ${s.duration}` }];
    all.forEach((e, k) => out.push({ step: i, at: t + (span * k) / Math.max(1, all.length - 1), text: e.text, note: "note" in e ? e.note : undefined }));
    t += span;
  });
  return out;
}
