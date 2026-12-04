import type { AppData } from "../data/types";

/**
 * Builds the four Think-stage documents of the live studio (BRD, PRD, Feature specification,
 * Test plan) from a demo app's data, so every app reads like a real generated specification.
 */

export type DocBlock =
  /** `refs` renders a trailing "[Inferred: F-a, F-b]" source citation (Modernize documents). */
  | { kind: "p"; text: string; refs?: { label: string; ids: string[] } }
  /** Grey "Status: … — …" line under a Modernize section heading. */
  | { kind: "status"; text: string }
  | { kind: "ul"; items: string[] }
  | { kind: "ol"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] }
  | { kind: "callout"; text: string }
  | { kind: "h3"; text: string };

export interface DocSection {
  /** Anchor id. */
  id: string;
  title: string;
  /** Sub-entries listed under this section in the "On this page" column (e.g. BR-01 …). */
  subs?: string[];
  blocks: DocBlock[];
}

export interface StudioDocument {
  key: "brd" | "prd" | "feature" | "testplan";
  title: string;
  sections: DocSection[];
}

const pad = (n: number, w = 2) => String(n).padStart(w, "0");
const clean = (s: string) => s.replace(/\*\*/g, "");
const sentence = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function numbered(sections: Omit<DocSection, "id">[]): DocSection[] {
  return sections
    .filter((s) => s.blocks.length > 0)
    .map((s, i) => ({ ...s, id: `s${i + 1}`, title: `${i + 1}. ${s.title}` }));
}

export function buildBrd(d: AppData): StudioDocument {
  const o = d.overview;
  const br = o.goals.map((g, i) => ({ id: `BR-${pad(i + 1)}`, text: g }));
  const arch = d.architecture.sections;
  const nfr = arch.flatMap((s) => [
    ...(s.pillGroups ?? []).map((p) => [s.title, p.label, p.selected]),
    ...(s.toggles ?? []).filter((t) => t.on).map((t) => [s.title, t.label, t.description]),
  ]);

  return {
    key: "brd",
    title: "Business Requirements Document",
    sections: numbered([
      {
        title: "Project Overview",
        blocks: [
          { kind: "p", text: `${d.title} is being delivered for ${/^(A|An|The) /.test(o.organization) ? lc(o.organization) : o.organization.replace(new RegExp(`^${d.title}\\s+is\\s+`), "")}`.replace(/\.*$/, ".") + ` ${sentence(clean(d.tagline))}` },
          { kind: "p", text: o.whyNeeded },
          { kind: "p", text: "The business challenges this initiative addresses:" },
          { kind: "ul", items: o.challenges },
        ],
      },
      { title: "Application Purpose", blocks: [{ kind: "p", text: o.improvements }] },
      {
        title: "Target Users",
        blocks: [{ kind: "table", head: ["User group", "What they need from the application"], rows: o.users.map((u) => [u.role, u.goals]) }],
      },
      {
        title: "User Roles and Responsibilities",
        blocks: [
          {
            kind: "table",
            head: ["Role", "Experience", "Access level", "Primary responsibilities"],
            rows: d.personas.map((p) => [p.role, p.experienceLevel, p.accessLevel, p.typicalWorkflow.slice(0, 3).join("; ")]),
          },
        ],
      },
      {
        title: "Business Domain Entities",
        blocks: [
          { kind: "p", text: `The application manages ${d.entities.length} core business entities. Each is owned by the application and versioned with its full change history.` },
          { kind: "table", head: ["Entity", "Business meaning", "Key relationships"], rows: d.entities.map((e) => [e.name, e.description, e.relationships.map((r) => r.name).join(", ") || "—"]) },
        ],
      },
      { title: "Core Business Capabilities", blocks: [{ kind: "ul", items: o.scope }] },
      {
        title: "Business Requirements",
        subs: br.map((b) => `${b.id} — ${b.text.length > 48 ? `${b.text.slice(0, 46).trim()}…` : b.text}`),
        blocks: br.flatMap((b) => [
          { kind: "h3", text: `${b.id} — ${b.text}` } as DocBlock,
          { kind: "p", text: `The business requires the application to ${lc(sentence(b.text))} This requirement is traced to the Product Requirements and verified by the Test Plan.` } as DocBlock,
        ]),
      },
      {
        title: "Current Process (As-Is) and Pain Points",
        blocks: [{ kind: "table", head: ["Pain point", "Business impact today"], rows: o.painPoints.map((p) => [p.title, p.detail]) }],
      },
      {
        title: "Non-Functional Business Requirements",
        blocks: nfr.length ? [{ kind: "table", head: ["Area", "Requirement", "Decision"], rows: nfr }] : [],
      },
      {
        title: "Business Rules",
        blocks: d.createData.businessRules.length
          ? [{ kind: "table", head: ["Rule", "Applies to", "Condition", "Severity"], rows: d.createData.businessRules.map((r) => [r.name, r.entity, r.condition, r.severity]) }]
          : [],
      },
      { title: "Business Priorities", blocks: [{ kind: "ol", items: o.priorities }] },
      { title: "Out of Scope", blocks: [{ kind: "ul", items: o.outOfScope }] },
      {
        title: "Risks and Mitigations",
        blocks: [{ kind: "table", head: ["Risk", "Level", "Mitigation"], rows: o.risks.map((r) => [r.title, r.level, r.mitigation]) }],
      },
      {
        title: "Dependencies and Assumptions",
        blocks: [{ kind: "h3", text: "Dependencies" }, { kind: "ul", items: o.dependencies }, { kind: "h3", text: "Assumptions" }, { kind: "ul", items: o.assumptions }],
      },
    ]),
  };
}

export function buildPrd(d: AppData): StudioDocument {
  const o = d.overview;
  const metrics = d.personas.flatMap((p) => p.successMetrics.map((m) => [p.role, m]));
  return {
    key: "prd",
    title: "Product Requirements Document",
    sections: numbered([
      {
        title: "Product Vision",
        blocks: [{ kind: "callout", text: clean(d.tagline) }, { kind: "p", text: o.improvements }],
      },
      { title: "Goals", blocks: [{ kind: "ol", items: o.goals }] },
      { title: "Success Metrics", blocks: metrics.length ? [{ kind: "table", head: ["Persona", "Measure of success"], rows: metrics }] : [] },
      {
        title: "Personas",
        subs: d.personas.map((p) => `${p.name} — ${p.role}`),
        blocks: d.personas.flatMap((p) => [
          { kind: "h3", text: `${p.name} — ${p.role}` } as DocBlock,
          { kind: "p", text: p.summary } as DocBlock,
          { kind: "callout", text: `“${p.quote}”` } as DocBlock,
          { kind: "table", head: ["Goals", "Pain points"], rows: zip(p.goals, p.painPoints) } as DocBlock,
        ]),
      },
      {
        title: "User Stories",
        blocks: [
          {
            kind: "table",
            head: ["ID", "As a …", "I want to …", "Priority"],
            rows: d.useCases.map((u, i) => [`US-${pad(i + 1)}`, u.actor, `${u.title} — ${u.description}`, u.priority]),
          },
        ],
      },
      {
        title: "Functional Requirements",
        subs: d.useCases.map((u, i) => `FR-${pad(i + 1)} — ${u.title}`),
        blocks: d.useCases.flatMap((u, i) => [
          { kind: "h3", text: `FR-${pad(i + 1)} — ${u.title}` } as DocBlock,
          { kind: "p", text: `${u.description} Triggered when ${lc(u.trigger)}` } as DocBlock,
          { kind: "ul", items: u.acceptanceCriteria.map((a) => `When ${lc(a.when)}, then ${lc(a.then)}`) } as DocBlock,
        ]),
      },
      { title: "In Scope", blocks: [{ kind: "ul", items: o.scope }] },
      { title: "Out of Scope", blocks: [{ kind: "ul", items: o.outOfScope }] },
      { title: "Release Priorities", blocks: [{ kind: "ol", items: o.priorities }] },
    ]),
  };
}

export function buildFeatureSpec(d: AppData): StudioDocument {
  return {
    key: "feature",
    title: "Feature Specification",
    sections: numbered([
      {
        title: "Introduction",
        blocks: [
          { kind: "p", text: `This specification describes the behaviour of every ${d.title} feature: who triggers it, what must be true first, the main flow, and the acceptance criteria the build is verified against.` },
          { kind: "table", head: ["Feature", "Actor", "Priority"], rows: d.useCases.map((u, i) => [`F-${pad(i + 1)} ${u.title}`, u.actor, u.priority]) },
        ],
      },
      ...d.useCases.map((u, i) => ({
        title: `F-${pad(i + 1)} ${u.title}`,
        blocks: [
          { kind: "p", text: u.description } as DocBlock,
          { kind: "table", head: ["Actor", "Trigger", "Priority"], rows: [[u.actor, u.trigger, u.priority]] } as DocBlock,
          { kind: "h3", text: "Preconditions" } as DocBlock,
          { kind: "ul", items: u.preconditions } as DocBlock,
          { kind: "h3", text: "Main flow" } as DocBlock,
          { kind: "ol", items: u.mainFlow } as DocBlock,
          { kind: "h3", text: "Acceptance criteria" } as DocBlock,
          { kind: "table", head: ["Given", "When", "Then"], rows: u.acceptanceCriteria.map((a) => [a.given, a.when, a.then]) } as DocBlock,
        ],
      })),
      {
        title: "Data Specification",
        subs: d.entities.map((e) => e.name),
        blocks: d.entities.flatMap((e) => [
          { kind: "h3", text: e.name } as DocBlock,
          { kind: "p", text: e.description } as DocBlock,
          { kind: "table", head: ["Field", "Type", "Modifiers", "Notes"], rows: e.fields.map((f) => [f.name, f.type, f.modifiers.join(", ") || "—", f.notes]) } as DocBlock,
          ...(e.validationRules.length ? [{ kind: "ul", items: e.validationRules } as DocBlock] : []),
          ...(e.lifecycle?.length
            ? [{ kind: "table", head: ["From", "To", "Condition"], rows: e.lifecycle.map((t) => [t.from, t.to, t.condition]) } as DocBlock]
            : []),
        ]),
      },
    ]),
  };
}

export function buildTestPlan(d: AppData): StudioDocument {
  let n = 0;
  const cases = d.useCases.flatMap((u, i) =>
    u.acceptanceCriteria.map((a) => [`TC-${pad(++n, 3)}`, `F-${pad(i + 1)}`, `Given ${lc(a.given)}, when ${lc(a.when)}`, a.then, u.priority]),
  );
  const validations = d.entities.flatMap((e) => e.validationRules.map((r) => [`TC-${pad(++n, 3)}`, e.name, r, "Rejected with a field-level message; record is not saved"]));
  const rules = d.createData.businessRules.map((r) => [`TC-${pad(++n, 3)}`, r.name, r.condition, r.enforcement, r.severity]);

  return {
    key: "testplan",
    title: "Test Plan",
    sections: numbered([
      {
        title: "Objectives and Scope",
        blocks: [
          { kind: "p", text: `This plan verifies that ${d.title} meets every acceptance criterion in the Feature Specification, every validation rule in the data model and every business rule, before release to ${d.overview.organization}.` },
          { kind: "ul", items: d.overview.scope },
        ],
      },
      {
        title: "Test Strategy",
        blocks: [
          {
            kind: "table",
            head: ["Level", "What is verified", "Owner"],
            rows: [
              ["Unit", "Service logic, validators and state transitions for every entity", "Engineering"],
              ["API", "Every endpoint's contract, status codes and authorisation", "Engineering"],
              ["Functional", "Each feature's main flow and acceptance criteria end to end", "QA"],
              ["Access", "Role permissions: create, read, update, delete and approve per resource", "QA"],
              ["User acceptance", "Persona journeys with business users", "Business owners"],
            ],
          },
        ],
      },
      {
        title: "Functional Test Cases",
        blocks: [{ kind: "table", head: ["ID", "Feature", "Scenario", "Expected result", "Priority"], rows: cases }],
      },
      { title: "Data Validation Test Cases", blocks: validations.length ? [{ kind: "table", head: ["ID", "Entity", "Rule", "Expected result"], rows: validations }] : [] },
      { title: "Business Rule Test Cases", blocks: rules.length ? [{ kind: "table", head: ["ID", "Rule", "Condition", "Expected enforcement", "Severity"], rows: rules }] : [] },
      {
        title: "Entry and Exit Criteria",
        blocks: [
          { kind: "h3", text: "Entry" },
          { kind: "ul", items: ["Build deployed to the QA environment from the release branch", "Seed data loaded for every entity", "All test users provisioned with their roles"] },
          { kind: "h3", text: "Exit" },
          { kind: "ul", items: ["100% of High priority cases pass", "No open Critical or High defects", "Security scan shows no High or Critical findings", "Business owners sign off the user acceptance run"] },
        ],
      },
      { title: "Risks", blocks: [{ kind: "table", head: ["Risk", "Level", "Mitigation"], rows: d.overview.risks.map((r) => [r.title, r.level, r.mitigation]) }] },
    ]),
  };
}

function zip(a: string[], b: string[]): string[][] {
  return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i] ?? "", b[i] ?? ""]);
}

export function buildThinkDocuments(d: AppData): StudioDocument[] {
  return [buildBrd(d), buildPrd(d), buildFeatureSpec(d), buildTestPlan(d)];
}
