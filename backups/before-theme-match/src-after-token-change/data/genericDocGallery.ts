import type { AppData, CatalogCard, DocSection, DocumentGalleryData, GeneratedDocument } from "./types";
import { generateGenericAppData } from "./generic";

function sec(id: string, title: string, level: 1 | 2, paragraphs: string[]): DocSection {
  return { id, title, level, paragraphs };
}

const low = (x: string) => x.toLowerCase();
const kebab = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pascal = (x: string) => x.replace(/[^A-Za-z0-9]+/g, " ").trim().split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join("");

/**
 * The fourteen documents written from an imported codebase. Every section is derived from the
 * application's own records, lifecycles, roles, rules and endpoints, so the documents describe the
 * same system the Create, Deploy and Operate stages show.
 */
function buildDocuments(d: AppData): GeneratedDocument[] {
  const name = d.title;
  const o = d.overview;
  const c = d.createData;
  const pkg = `com.enterprise.${kebab(name).replace(/-/g, "")}`;
  const svc = (e: { name: string }) => `${kebab(e.name)}-service`;
  const tables = c.dataModel.tables;
  const loc = 18000 + d.entities.length * 6400 + c.endpoints.length * 310;
  const doc = (key: GeneratedDocument["key"] & GeneratedDocument["icon"], title: string, description: string, sections: DocSection[]): GeneratedDocument => ({
    key,
    icon: key,
    title,
    description,
    readMinutes: Math.max(4, Math.round(sections.reduce((n, x) => n + x.paragraphs.join(" ").split(" ").length, 0) / 180)),
    sections,
  });

  return [
    doc("hld", "High level design", "Architecture overview, major modules, and system boundaries.", [
      sec("1", "Executive Summary", 1, [
        `${name} was reverse-engineered from its source repository. ${d.tagline}`,
        d.modernization
          ? `The existing system: ${d.modernization.run.slice(0, 3).flatMap((r) => r.facts.map((f) => `${f.value} ${f.label.toLowerCase()}`)).join(", ")}. ${d.modernization.legacySummary}`
          : `The codebase is about ${loc.toLocaleString("en-US")} lines across ${d.entities.length + 3} modules.`,
        `The rebuilt design has one service per business record (${d.entities.map((e) => svc(e)).join(", ")}), plus shared libraries for security, audit and persistence. It exposes ${c.endpoints.length} services and stores its data in ${tables.length} tables.`,
        `It serves ${c.accessRoles.length} roles: ${c.accessRoles.map((r) => r.name).join(", ")}.`,
      ]),
      sec("2", "Architecture Overview", 1, [`The system is layered: REST controllers, application services that hold the business rules, and a repository layer over a relational database. Modules call each other through service interfaces, never through each other's tables.`]),
      ...d.entities.map((e, i) => sec(`2.${i + 1}`, svc(e), 2, [`Package ${pkg}.${kebab(e.name).replace(/-/g, "")}. Owns ${low(e.name)} records: ${low(e.description)}. ${e.lifecycle?.length ? `Enforces the lifecycle ${[e.lifecycle[0].from, ...e.lifecycle.filter((t, j, arr) => j === 0 || t.from === arr[j - 1].to).map((t) => t.to)].join(" → ")}.` : "Reference data with no lifecycle."} Exposes /api/v1/${kebab(e.name)}s.`])),
      sec("3", "Integrations", 1, d.operateData.integrations.map((i) => `${i.name} (${low(i.direction)}): ${i.description}.`)),
      sec("4", "Key Design Decisions", 1, [`Status changes go through a single transition endpoint per record, so lifecycle rules are enforced in one place.`, `Every write is audited with user and time; tenant isolation is by CUSTOMER_ID on every table.`]),
    ]),
    doc("lld", "Low level design", "Detailed components, interfaces, and implementation structure.", [
      sec("1", "Module Breakdown", 1, [`Each module has a controller, a service, a repository and a set of DTOs. The classes below carry the business logic.`]),
      ...d.entities.map((e, i) => sec(`1.${i + 1}`, `${pascal(e.name)}Service`, 2, [`Methods: create, update, findById, search${e.lifecycle?.length ? ", transition" : ""}. Validates: ${e.validationRules.join("; ")}.`, `Fields: ${e.fields.map((f) => `${f.name} (${f.type})`).join(", ")}.`])),
      sec("2", "Data Access Layer & Schema", 1, [`${tables.length} tables: ${tables.map((t) => t.name).join(", ")}.`, ...c.dataModel.relationships.slice(0, 8).map((r) => `${r.from} references ${r.to} through ${r.label}.`)]),
      sec("3", "Error Handling", 1, [`Validation failures return 400 with field-level messages; a transition not allowed from the current status returns 409; a caller without the right role receives 403. Unexpected errors are logged with a correlation id and returned as 500 without internal detail.`]),
    ]),
    doc("brd", "Business requirements", "Business goals, stakeholders, and functional requirements.", [
      sec("1", "Business Goals", 1, o.goals),
      sec("2", "Stakeholders", 1, o.users.map((u) => `${u.role}: ${low(u.goals)}.`)),
      sec("3", "Current State Problems", 1, o.painPoints.map((p) => `${p.title}. ${p.detail}`)),
      sec("4", "Scope", 1, [`In scope: ${o.scope.join("; ")}.`, `Out of scope: ${o.outOfScope.join("; ")}.`]),
      sec("5", "Success Metrics", 1, [o.improvements]),
    ]),
    doc("prd", "Product requirements", "Product scope, user stories, and acceptance criteria.", [
      sec("1", "Scope", 1, [`The product covers ${d.entities.map((e) => low(e.name) + "s").join(", ")} for ${c.accessRoles.length} roles.`]),
      sec("2", "User Stories & Acceptance Criteria", 1, [`Each story below was recovered from a controller, its service and the tests around it.`]),
      ...d.useCases.slice(0, 8).map((u, i) => sec(`2.${i + 1}`, `Story: ${u.title}`, 2, [`As a ${low(u.actor)}, ${low(u.description)}`, ...u.acceptanceCriteria.map((a) => `Given ${a.given}, when ${a.when}, then ${a.then}.`)])),
      sec("3", "Out of Scope", 1, o.outOfScope),
    ]),
    doc("feature", "Feature specification", "Feature behavior, inputs, outputs, and edge cases.", [
      sec("1", "Introduction", 1, [`${d.useCases.length} features were identified. For each: who triggers it, what must be true first, the main flow and the rules applied.`]),
      ...d.useCases.slice(0, 8).map((u, i) => sec(`${i + 2}`, `F-${String(i + 1).padStart(2, "0")} ${u.title}`, 1, [`Actor: ${u.actor}. Trigger: ${u.trigger}`, `Preconditions: ${u.preconditions.join("; ")}.`, `Main flow: ${u.mainFlow.join(". ")}.`])),
    ]),
    doc("api", "API reference", "Endpoints, payloads, authentication, and error contracts.", [
      sec("1", "Conventions", 1, [`Base URL ${c.apiBaseUrl}. All endpoints require a bearer token; the caller's role decides which records are returned. Lists are paginated with page and limit.`]),
      ...[...new Set(c.endpoints.map((e) => e.tag))].map((tag, i) =>
        sec(`${i + 2}`, tag, 1, c.endpoints.filter((e) => e.tag === tag).map((e) => `${e.method} /api/v1${e.path}. ${e.description} Parameters: ${e.parameters.map((p) => `${p.name} (${p.location}${p.required ? ", required" : ""})`).join(", ") || "none"}. Responses: ${e.responses.map((r) => `${r.status} ${low(r.description)}`).join("; ")}.`)),
      ),
    ]),
    doc("dataflow", "Data flow", "Data movement across services, stores, and integrations.", [
      sec("1", "Inbound", 1, d.operateData.integrations.filter((i) => i.direction !== "Outbound").map((i) => `${i.name} sends ${low(i.description)}.`)),
      sec("2", "Processing", 1, c.workflows.map((w) => `${w.title}. ${w.description}`)),
      sec("3", "Outbound", 1, d.operateData.integrations.filter((i) => i.direction !== "Inbound").map((i) => `${i.name} receives ${low(i.description)}.`)),
    ]),
    doc("testplan", "Test plan", "Test scenarios, coverage targets, and validation steps.", [
      sec("1", "Approach", 1, [`Unit tests per service, API tests per endpoint, and end-to-end tests per lifecycle. Target: 85% line coverage on services, every transition and every permission rule exercised.`]),
      sec("2", "Lifecycle Tests", 1, d.entities.filter((e) => e.lifecycle?.length).flatMap((e) => e.lifecycle!.slice(0, 4).map((t) => `${e.name}: ${t.from} to ${t.to} succeeds when ${low(t.condition)}; any other target is refused with 409.`))),
      sec("3", "Permission Tests", 1, c.accessRoles.map((r) => `${r.name}: ${low(r.scope)}. ${r.permissions.filter((p) => !p.create).length ? `Cannot create ${r.permissions.filter((p) => !p.create).slice(0, 3).map((p) => low(p.resource)).join(", ")}.` : "May create every record type."}`)),
      sec("4", "Rule Tests", 1, c.businessRules.map((r) => `${r.name}: when ${low(r.condition)}, the system ${low(r.enforcement)}.`)),
    ]),
    doc("testcases", "Test cases", "Step-by-step cases with expected results.", [
      sec("1", "Functional Cases", 1, d.useCases.flatMap((u, i) => u.acceptanceCriteria.map((a, j) => `TC-${String(i + 1).padStart(2, "0")}-${j + 1} (${u.title}). Given ${a.given}, when ${a.when}, then ${a.then}.`))),
    ]),
    doc("traceability", "Traceability matrix", "Mapping from requirements to design, code, and tests.", [
      sec("1", "Requirement to Code to Test", 1, d.useCases.slice(0, 10).map((u, i) => `BR-${String(i + 1).padStart(2, "0")} ${u.title} → F-${String(i + 1).padStart(2, "0")} → ${pascal(d.entities[i % d.entities.length].name)}Service → TC-${String(i + 1).padStart(2, "0")}-1.`)),
    ]),
    doc("coverage", "Coverage", "Documentation and code coverage across the codebase.", [
      sec("1", "Documentation Coverage", 1, [`${d.entities.length + 3} of ${d.entities.length + 3} modules documented; ${c.endpoints.length} of ${c.endpoints.length} endpoints in the API reference; ${tables.length} of ${tables.length} tables in the data dictionary.`]),
      sec("2", "Gaps", 1, [`${c.businessRules.length} business rules were recovered from code. Rules enforced only in the user interface could not be confirmed from the server code and are listed as questions in Clarify.`]),
    ]),
    doc("summary", "Generation summary", "Summarizes what is covered across all related documents in a single consolidated view.", [
      sec("1", "What Was Analysed", 1, [`Repository ${kebab(name)}: about ${loc.toLocaleString("en-US")} lines, ${d.entities.length + 3} modules, ${c.endpoints.length} endpoints, ${tables.length} tables.`]),
      sec("2", "What Was Produced", 1, [`Fourteen documents: business and product requirements, feature specification, high and low level design, API reference, data flow, test plan and cases, traceability, coverage, provenance and a tutorial.`]),
    ]),
    doc("provenance", "Provenance", "Track the origin of data and outputs from start to finish, with complete visibility into how each document was generated.", [
      sec("1", "Evidence Labels", 1, [`Each statement is labelled seen (read directly in code at a cited location), inferred (concluded from what was read) or unknown (a question for the business).`]),
      sec("2", "Sources", 1, d.entities.map((e) => `${svc(e)}: controller, service, repository and tests under ${pkg}.${kebab(e.name).replace(/-/g, "")}.`)),
    ]),
    doc("tutorial", "Tutorial", "A guided walk through the system for a new team member.", [
      sec("1", "Start Here", 1, [`${name} in one sentence: ${d.tagline}`, `Begin with ${svc(d.entities[0])}; every other module refers to ${low(d.entities[0].name)} records.`]),
      sec("2", "Follow One Record", 1, c.workflows.slice(0, 1).flatMap((w) => w.steps.map((st, i) => `Step ${i + 1}: ${st.label} (${st.actor}).`))),
    ]),
  ];
}

export function generateDocGalleryAppData(card: CatalogCard, from?: AppData): AppData {
  const base = from ?? generateGenericAppData(card);
  const clean = card.description.replace(/\*\*/g, "");
  const repoSlug = card.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const repoUrl = `https://github.com/codesingularity/${repoSlug}`;

  const gallery: DocumentGalleryData = {
    repoUrl,
    repoName: card.title.toUpperCase().replace(/[^A-Z0-9]/g, ""),
    processSteps: [
      { label: "Cloning repository", description: "Fetching source code from remote" },
      { label: "Parsing codebase", description: "Reading and analyzing file structure" },
      { label: "Building dependency graph", description: "Mapping relationships and dependencies" },
      { label: "Extracting architecture", description: "Identifying patterns and system design" },
      { label: "Generating documentation", description: "Writing structured docs from analysis" },
    ],
    events: [
      "Cloned repository and analyzed the source tree",
      "Parsed project structure and build configuration",
      "Built module dependency graph",
      "Extracted layered architecture and API surface",
      "Generated Business Requirements",
      "Generated Product Requirements",
      "Generated High-Level Design",
      "Generated Data Flow Diagram",
      "Generated Low-Level Design across core modules",
      "Generated API Reference, Test Plan, and Test Cases",
      "Generated Traceability Matrix and Coverage report",
      "Generated Tutorial and Provenance record",
    ],
    documents: buildDocuments(base),
  };

  return {
    ...base,
    chat: [
      { role: "user", text: `Import ${repoUrl} and tell me what the system does.` },
      { role: "ai", text: `I've copied the repository, read the code, mapped what depends on what, worked out the design and written ${gallery.documents.length} documents from it. You can watch that run under "How it was analysed".` },
      ...base.chat.slice(4),
    ],
    documentGallery: gallery,
  };
}
