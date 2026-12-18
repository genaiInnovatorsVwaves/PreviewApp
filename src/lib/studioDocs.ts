import { workflowGroups } from "./workflowGroups";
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

/** "the service order orchestration function, sponsored by the Chief Operating Officer" → who owns the project and for whom. */
function ownerLine(title: string, organization: string): string {
  const org = organization.replace(new RegExp(`^${title}\\s+is\\s+`), "").replace(/\.$/, "");
  const m = org.match(/^(.*?),?\s*sponsored by (.+)$/i);
  return m ? `The project is sponsored by ${m[2]} and delivered for ${m[1]}.` : `The project is delivered for ${org}.`;
}

export function buildBrd(d: AppData): StudioDocument {
  const o = d.overview;
  const br = o.goals.map((g, i) => ({ id: `BR-${pad(i + 1)}`, text: g }));
  const arch = d.architecture.sections;
  const gaps = d.gaps ?? [];
  const measures = gaps.flatMap((g) => (g.measure ? [[g.measure.label, g.measure.before, g.measure.target, g.measure.basis]] : []));
  const wf = d.createData.workflows;
  const coreCount = d.preview?.types.length ?? Math.min(d.entities.length, 12);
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
          { kind: "p", text: ownerLine(d.title, o.organization) },
          { kind: "p", text: o.whyNeeded },
          { kind: "p", text: "The business challenges this initiative addresses:" },
          { kind: "ul", items: o.challenges },
        ],
      },
      {
        title: "Application Purpose",
        blocks: [
          ...(workflowGroups(d).core.length
            ? [
                { kind: "p" as const, text: `${sentence(clean(d.tagline))} It does that through ${workflowGroups(d).core.length} business processes:` },
                { kind: "ul" as const, items: workflowGroups(d).core.map((w) => `${w.title}: ${sentence(clean(w.description))}`) },
              ]
            : [{ kind: "p" as const, text: sentence(clean(d.tagline)) }]),
          { kind: "p", text: o.improvements },
        ],
      },
      {
        title: "Business Objectives and Measures",
        blocks: measures.length
          ? [
              { kind: "p", text: "Each objective has one measure, its value today and the value the application is expected to reach. The basis column says how the figure is taken, so it can be checked after go-live." },
              { kind: "table", head: ["Measure", "Today", "Target", "How it is measured"], rows: measures },
            ]
          : [],
      },
      {
        title: "Findings Behind the Requirements",
        blocks: gaps.length
          ? [
              { kind: "p", text: "The requirements answer specific findings in the way the work is done today. Each finding is stated with its evidence, what the application does about it and the parts of the application that do it." },
              { kind: "table", head: ["Finding", "Evidence", "What the application does", "Delivered by"], rows: gaps.map((g) => [g.gap, g.evidence, g.closedBy, g.via.map((v) => `${v.kind}: ${v.name}`).join("; ")]) },
            ]
          : [],
      },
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
        title: "Business Processes and Service Levels",
        blocks: [
          { kind: "p", text: `The application runs ${wf.length} business processes. The table gives the event that starts each one, how much of it is automated and the time within which it must finish.` },
          { kind: "table", head: ["Process", "Starts when", "Automation", "Target time"], rows: wf.map((w) => [w.title, w.trigger, w.level, w.sla]) },
        ],
      },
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
      {
        title: "Integration Requirements",
        blocks: d.operateData.integrations.length
          ? [{ kind: "table", head: ["System", "Direction", "What is exchanged", "If it is unavailable"], rows: d.operateData.integrations.map((i) => [i.name, i.direction === "Inbound" ? "Into the application" : i.direction === "Outbound" ? "Out of the application" : "Both ways", i.description, "Three retries, then held in a queue and raised to the System Administrator. No record is left half updated."]) }]
          : [],
      },
      {
        title: "Control and Compliance Requirements",
        blocks: [
          {
            kind: "table",
            head: ["Control", "Requirement"],
            rows: [
              ["Segregation of duties", "Nobody approves a record they raised, and no one holds two roles that together allow it."],
              ["Approval authority", "Every approval is checked against the approver's limit. Anything above it is routed to the next level."],
              ["Audit trail", "Every change is kept with the user, the time and the value before and after. Entries cannot be changed or deleted."],
              ["Access review", "Each manager confirms every quarter that their people still need their access. Access not confirmed is suspended."],
              ["Retention", "Each kind of record has a retention period. After it, records are archived or anonymised, never silently deleted."],
              ["Personal data", "A person's request to see, correct or remove their data is answered within 30 days."],
              ["Legal hold", "A record under dispute or audit can be locked against change until the hold is released."],
              ["Evidence", "An auditor can obtain a read-only pack of records, approvals and history for any period."],
            ],
          },
        ],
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
      {
        title: "Glossary",
        blocks: [{ kind: "table", head: ["Term", "Meaning"], rows: d.entities.slice(0, coreCount).map((e) => [e.name, e.description]) }],
      },
    ]),
  };
}

export function buildPrd(d: AppData): StudioDocument {
  const o = d.overview;
  const metrics = d.personas.flatMap((p) => p.successMetrics.map((m) => [p.role, m]));
  const c = d.createData;
  const coreNames = new Set((d.preview?.types ?? []).map((t) => t.name));
  const coreTypes = d.preview?.types ?? [];
  const core = coreTypes.length ? coreTypes.map((t) => ({ name: t.name, plural: t.plural, states: t.states })) : d.entities.slice(0, 10).map((e) => ({ name: e.name, plural: `${e.name}s`, states: e.lifecycle?.map((x) => x.from) ?? [] }));
  void coreNames;
  const seen = new Set<string>();
  const notices = c.workflows.flatMap((w) => w.notifications.map((n) => [n.event, n.recipient, n.channel, w.title])).filter((r) => !seen.has(r[0] + r[1]) && (seen.add(r[0] + r[1]), true)).slice(0, 60);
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
          { kind: "ul", items: u.acceptanceCriteria.map((a) => `Given ${lc(a.given)}, when ${lc(a.when)}, then ${lc(a.then)}`) } as DocBlock,
        ]),
      },
      {
        title: "Screens",
        blocks: [
          { kind: "p", text: "Every kind of record has the same three screens, so a person who has learned one has learned them all. The remaining screens are shared by the whole application." },
          {
            kind: "table",
            head: ["Screen", "What it shows", "Main actions"],
            rows: [
              ["Home", "The user's own work: what is assigned to them, what waits for their approval and what is overdue", "Open a record, approve, reassign"],
              ...core.flatMap((e) => [
                [`${e.plural}: list`, `Every ${e.name.toLowerCase()} the user may see, as a table or as a board by status`, "Search, filter, save a view, export, create"],
                [`${e.name}: record`, "The details, linked records, files, comments and full history", e.states.length ? "Edit, move to the next status, approve or send back" : "Edit"],
              ]),
              ["Approvals", "Everything waiting for the user's decision, oldest first, with the amount against their limit", "Approve, send back, delegate"],
              ["Dashboard", "Volumes, ageing and exceptions, each figure opening the records behind it", "Filter, drill down, schedule, export"],
              ["Reports", "Saved and scheduled reports", "Build, share, schedule"],
              ["Administration", "Users, roles, reference lists, templates, integrations and settings", "Grant access, change a list, review the logs"],
            ],
          },
        ],
      },
      {
        title: "Roles and Permissions",
        blocks: [
          { kind: "p", text: "C create, R read, U update, D delete, A approve. A dash means the role cannot do it; the action is not offered on screen and is refused by the service." },
          { kind: "table", head: ["Role", ...core.slice(0, 8).map((e) => e.plural)], rows: c.accessRoles.map((r) => [r.name, ...core.slice(0, 8).map((e) => { const p = r.permissions.find((x) => x.resource === e.plural); return p ? `${p.create ? "C" : "-"}${p.read ? "R" : "-"}${p.update ? "U" : "-"}${p.delete ? "D" : "-"}${p.approve ? "A" : "-"}` : "-----"; })]) },
          { kind: "table", head: ["Role", "What it is for", "Reach"], rows: c.accessRoles.map((r) => [r.name, r.description, r.scope]) },
        ],
      },
      {
        title: "Notifications",
        blocks: notices.length ? [{ kind: "table", head: ["Event", "Who is told", "How", "Process"], rows: notices }] : [],
      },
      {
        title: "Assistants",
        blocks: c.aiAgents.length
          ? [
              { kind: "p", text: "Assistants advise and people decide. An assistant never changes a record on its own, reads only what the user in front of it may see, and asks a person when it is less than 70% sure." },
              { kind: "table", head: ["Assistant", "Runs when", "What it does"], rows: c.aiAgents.map((a) => [a.name, a.trigger, a.description]) },
            ]
          : [],
      },
      {
        title: "Integrations",
        blocks: d.operateData.integrations.length ? [{ kind: "table", head: ["System", "Direction", "What is exchanged"], rows: d.operateData.integrations.map((i) => [i.name, i.direction, i.description]) }] : [],
      },
      {
        title: "Non-Functional Requirements",
        blocks: [
          {
            kind: "table",
            head: ["Area", "Requirement", "How it is verified"],
            rows: [
              ["Response time", "A list or record opens within 2 seconds for 95 in 100 requests, with 500 people using the application at once", "Load test before each release"],
              ["Throughput", `${c.endpoints.length} API endpoints, sized for 200 requests a second at peak`, "Load test at twice the expected peak"],
              ["Availability", "99.9% in each calendar month, outside agreed maintenance windows", "Monitoring from two regions"],
              ["Recovery", "No more than 15 minutes of data lost and service restored within 4 hours after the loss of a data centre", "Recovery exercise twice a year"],
              ["Sign-in", "Corporate single sign-on with a second factor. Sessions end after 30 minutes without activity", "Access test"],
              ["Encryption", "All data encrypted in transit (TLS 1.2 or later) and at rest (AES-256)", "Configuration scan on every release"],
              ["Audit", "Every change kept for 7 years with user, time and old and new value", "Audit test on every kind of record"],
              ["Accessibility", "WCAG 2.1 level AA: usable by keyboard and screen reader, with sufficient contrast", "Automated scan and manual review"],
              ["Browsers", "The two latest versions of Chrome, Edge, Safari and Firefox, on desktop and tablet", "Cross-browser run"],
              ["Capacity", `${c.dataModel.tables.length} tables, sized for 5 years of records without archiving`, "Volume test with generated data"],
              ["Localisation", "Dates, numbers and currency shown in each user's regional format; text ready for translation", "Review in two locales"],
            ],
          },
        ],
      },
      { title: "In Scope", blocks: [{ kind: "ul", items: o.scope }] },
      { title: "Out of Scope", blocks: [{ kind: "ul", items: o.outOfScope }] },
      { title: "Release Priorities", blocks: [{ kind: "ol", items: o.priorities }] },
      {
        title: "Release Plan",
        blocks: [
          {
            kind: "table",
            head: ["Step", "What happens", "Who signs off"],
            rows: [
              ["Requirements", "These documents are reviewed and signed off", d.overview.users[d.overview.users.length - 1]?.role ?? "Business owner"],
              ["Build", "Data model, screens, processes, rules, services and assistants are generated and tested", "Engineering lead"],
              ["Data load", "Existing records are cleansed, loaded and reconciled against their source", "Data Steward"],
              ["User acceptance", "Each role walks through its own journeys with real examples", "Business owners"],
              ["Security review", "Scans and an access test with every role against every service", "Security Administrator"],
              ["Go-live", "Released to production; the old tools become read-only", d.overview.users[d.overview.users.length - 1]?.role ?? "Business owner"],
              ["Early support", "Two weeks of daily review of exceptions, missed targets and feedback", "Support Analyst"],
            ],
          },
        ],
      },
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
          { kind: "p", text: `This specification describes the behaviour of every ${d.title} feature: who triggers it, what must be true first, the main flow, what happens when the main flow cannot be followed, the business rules applied, and the acceptance criteria the build is verified against.` },
          { kind: "p", text: `It covers ${d.useCases.length} features with ${d.useCases.reduce((n, u) => n + u.acceptanceCriteria.length, 0)} acceptance criteria, and the specification of all ${d.entities.length} kinds of record.` },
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
          ...(u.alternateFlows?.length ? [{ kind: "h3", text: "Exceptions and alternate flows" } as DocBlock, { kind: "ul", items: u.alternateFlows } as DocBlock] : []),
          ...(u.rules?.length ? [{ kind: "h3", text: "Business rules applied" } as DocBlock, { kind: "ul", items: u.rules } as DocBlock] : []),
          ...(u.postconditions?.length ? [{ kind: "h3", text: "Result" } as DocBlock, { kind: "ul", items: u.postconditions } as DocBlock] : []),
          { kind: "h3", text: "Acceptance criteria" } as DocBlock,
          { kind: "table", head: ["ID", "Given", "When", "Then"], rows: u.acceptanceCriteria.map((a, k) => [`AC-${pad(i + 1)}.${k + 1}`, a.given, a.when, a.then]) } as DocBlock,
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
  const moves = d.entities.flatMap((e) => (e.lifecycle ?? []).map((t) => [`TC-${pad(++n, 3)}`, e.name, `${t.from} to ${t.to}`, t.condition, "The status changes and the move is in the history. Any other target is refused."]));
  const access = d.createData.accessRoles.map((r) => {
    const no = (k: "create" | "update" | "delete" | "approve") => r.permissions.filter((p) => !p[k]).length;
    const all = r.permissions.length;
    const part = (k: "create" | "update" | "delete" | "approve", word: string) => (no(k) === all ? `${word} anything` : no(k) ? `${word} ${no(k)} of ${all} kinds of record` : "");
    const refused = [part("create", "create"), part("update", "change"), part("delete", "delete"), part("approve", "approve")].filter(Boolean).join("; ");
    return [`TC-${pad(++n, 3)}`, r.name, refused || "Nothing: this role may do everything", "Each refused action is not offered on screen and the service answers that it is not allowed"];
  });
  const links = d.operateData.integrations.flatMap((i) => [
    [`TC-${pad(++n, 3)}`, i.name, "A valid item is exchanged", "Applied once, marked with its source and time"],
    [`TC-${pad(++n, 3)}`, i.name, "An item fails the format check", "Set aside with the reason; the other items are applied"],
    [`TC-${pad(++n, 3)}`, i.name, "The system does not answer", "Three retries, then the System Administrator is told and the items wait"],
    [`TC-${pad(++n, 3)}`, i.name, "The same item arrives twice", "No duplicate record is created"],
  ]);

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
              ["Lifecycle", "Every allowed change of status succeeds and every other is refused", "QA"],
              ["Business rules", "Each rule is tried with a case that must pass and a case that must be stopped", "QA"],
              ["Access", "Role permissions: create, read, update, delete and approve per resource", "QA"],
              ["Integration", "Each connected system: a good exchange, a bad item, no answer and a duplicate", "Engineering"],
              ["Non-functional", "Load, recovery, security, accessibility and browsers", "Engineering and Security"],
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
        title: "Lifecycle Test Cases",
        blocks: moves.length
          ? [
              { kind: "p", text: "Every allowed change of status is tried and must succeed. Every other change is tried and must be refused." },
              { kind: "table", head: ["ID", "Record", "Change of status", "Allowed when", "Expected result"], rows: moves },
            ]
          : [],
      },
      {
        title: "Access Test Cases",
        blocks: [
          { kind: "p", text: `Each of the ${d.createData.accessRoles.length} roles is tried against every service. The table lists what each role must be refused; everything else must be allowed.` },
          { kind: "table", head: ["ID", "Role", "Must be refused", "Expected result"], rows: access },
        ],
      },
      {
        title: "Integration Test Cases",
        blocks: links.length ? [{ kind: "table", head: ["ID", "System", "Scenario", "Expected result"], rows: links }] : [],
      },
      {
        title: "Non-Functional Tests",
        blocks: [
          {
            kind: "table",
            head: ["Test", "Method", "Pass when"],
            rows: [
              ["Load", "500 simulated users for one hour on a production-sized data set", "95 in 100 requests answer within 2 seconds; no errors"],
              ["Stress", "Load raised to twice the expected peak", "The application slows but does not fail, and recovers by itself"],
              ["Volume", "5 years of generated records loaded", "List, search and report times stay within target"],
              ["Recovery", "The primary data centre is switched off", "Service restored within 4 hours with no more than 15 minutes of data lost"],
              ["Security scans", "Code, dependencies, secrets, containers and the running application are scanned", "No Critical or High finding open"],
              ["Penetration test", "An independent tester attacks the application with each role's credentials", "No way found to read or change another role's data"],
              ["Accessibility", "Automated scan and a manual run by keyboard and screen reader", "WCAG 2.1 level AA met on every screen"],
              ["Browsers", "The main journeys run on each supported browser", "No difference in behaviour"],
            ],
          },
        ],
      },
      {
        title: "Environments and Test Data",
        blocks: [
          {
            kind: "table",
            head: ["Environment", "Used for", "Data"],
            rows: [
              ["Development", "Unit and service tests on every change", "Small generated set"],
              ["Test", "Functional, lifecycle, rule and access tests", "Generated set covering every status of every record"],
              ["Pre-production", "Load, recovery, security and user acceptance", "A masked copy of production volumes"],
              ["Production", "Checks after release only", "Live data; no test records are created"],
            ],
          },
          { kind: "ul", items: ["Personal data is masked before it leaves production.", "Each test user holds exactly one role, so an access failure points to one cause.", "Test data is rebuilt before each run, so results can be repeated."] },
        ],
      },
      {
        title: "Defect Management",
        blocks: [
          {
            kind: "table",
            head: ["Severity", "Meaning", "Fixed within", "Blocks release"],
            rows: [
              ["Critical", "Data lost or exposed, or a main process cannot be completed", "1 working day", "Yes"],
              ["High", "A feature fails with no acceptable way round it", "3 working days", "Yes"],
              ["Medium", "A feature fails but there is a way round it", "Next release", "No"],
              ["Low", "Wording or appearance", "As capacity allows", "No"],
            ],
          },
        ],
      },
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
