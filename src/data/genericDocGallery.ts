import type { AppData, CatalogCard, DocSection, DocumentGalleryData, GeneratedDocument } from "./types";
import { generateGenericAppData } from "./generic";

function sec(id: string, title: string, level: 1 | 2, paragraphs: string[], table?: DocSection["table"]): DocSection {
  return table && table.rows.length ? { id, title, level, paragraphs, table } : { id, title, level, paragraphs };
}
const p2 = (n: number) => String(n).padStart(2, "0");
const lc = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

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
  const gaps = d.gaps ?? [];
  const mod = d.modernization;
  const core = d.preview?.types ?? [];
  const coreEntities = core.length ? d.entities.filter((e) => core.some((t) => t.name === e.name)) : d.entities.slice(0, 12);
  const criteria = d.useCases.reduce((n, u) => n + u.acceptanceCriteria.length, 0);
  const ownerOf = (title: string) => {
    const e = d.entities.find((x) => low(title).includes(low(x.name)));
    return e ? `${pascal(e.name)}Service` : "PlatformService";
  };
  const doc = (key: GeneratedDocument["key"] & GeneratedDocument["icon"], title: string, description: string, sections: DocSection[]): GeneratedDocument => ({
    key,
    icon: key,
    title,
    description,
    readMinutes: Math.max(4, Math.round(sections.reduce((n, x) => n + x.paragraphs.join(" ").split(" ").length + (x.table ? x.table.rows.flat().join(" ").split(" ").length : 0), 0) / 180)),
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
      sec("1", "Purpose and Background", 1, [
        `${name}: ${d.tagline}`,
        o.whyNeeded,
        ...(mod ? [`The existing system: ${mod.legacySummary}`] : []),
        "These requirements were recovered from the existing system's source code and confirmed with the people who run it. Where the code and the people disagreed, the difference is listed as a question, not settled by assumption.",
      ]),
      sec("2", "Business Goals", 1, o.goals),
      sec("3", "Objectives and Measures", 1, ["Each objective has one measure, its value with the existing system and the value expected from the rebuilt one."], { head: ["Measure", "Existing system", "Target", "How it is measured"], rows: mod ? mod.headline.map((h) => [h.label, h.before, h.after, "Measured from the application's own records"]) : gaps.flatMap((g) => (g.measure ? [[g.measure.label, g.measure.before, g.measure.target, g.measure.basis]] : [])) }),
      sec("4", "Stakeholders", 1, [], { head: ["Stakeholder", "What they need"], rows: o.users.map((u) => [u.role, u.goals]) }),
      sec("5", "Current State Problems", 1, o.painPoints.map((x) => `${x.title}. ${x.detail}`)),
      sec("6", "Findings and How They Are Answered", 1, gaps.length ? ["Each finding is stated with its evidence, what the rebuilt application does about it and the parts that do it."] : [], { head: ["Finding", "Evidence", "What the application does", "Delivered by"], rows: gaps.map((g) => [g.gap, g.evidence, g.closedBy, g.via.map((v) => `${v.kind}: ${v.name}`).join("; ")]) }),
      ...(mod ? [sec("7", "Existing System Compared With the Rebuilt One", 1, [], { head: ["Aspect", "Existing system", "Rebuilt application"], rows: mod.comparison.map((x) => [x.aspect, x.before, x.after]) })] : []),
      sec("8", "Business Processes and Service Levels", 1, [`${c.workflows.length} business processes were recovered or added. Each has the event that starts it, how much of it is automated and the time within which it must finish.`], { head: ["Process", "Starts when", "Automation", "Target time"], rows: c.workflows.map((w) => [w.title, w.trigger, w.level, w.sla]) }),
      sec("9", "Business Rules", 1, [`${c.businessRules.length} business rules are enforced. Rules marked Critical stop the action; the others warn or route the record for a decision.`], { head: ["Rule", "Applies to", "Condition", "What the system does", "Severity"], rows: c.businessRules.map((r) => [r.name, r.entity, r.condition, r.enforcement, r.severity]) }),
      sec("10", "Roles and Responsibilities", 1, [], { head: ["Role", "Responsibility", "Reach"], rows: c.accessRoles.map((r) => [r.name, r.description, r.scope]) }),
      sec("11", "Control and Compliance Requirements", 1, [], {
        head: ["Control", "Requirement"],
        rows: [
          ["Segregation of duties", "Nobody approves a record they raised, and no one holds two roles that together allow it."],
          ["Approval authority", "Every approval is checked against the approver's limit. Anything above it is routed to the next level."],
          ["Audit trail", "Every change is kept with the user, the time and the value before and after. Entries cannot be changed or deleted."],
          ["Access review", "Each manager confirms every quarter that their people still need their access."],
          ["Retention", "Each kind of record has a retention period. After it, records are archived or anonymised, never silently deleted."],
          ["Personal data", "A person's request to see, correct or remove their data is answered within 30 days."],
          ["Legal hold", "A record under dispute or audit can be locked against change until the hold is released."],
        ],
      }),
      sec("12", "Scope", 1, [`In scope: ${o.scope.join("; ")}.`, `Out of scope: ${o.outOfScope.join("; ")}.`]),
      sec("13", "Risks and Mitigations", 1, [], { head: ["Risk", "Level", "Mitigation"], rows: o.risks.map((r) => [r.title, r.level, r.mitigation]) }),
      sec("14", "Dependencies and Assumptions", 1, [...o.dependencies.map((x) => `Depends on ${x}.`), ...o.assumptions.map((x) => `Assumes: ${lc(x)}.`)]),
      sec("15", "Success Metrics", 1, [o.improvements]),
    ]),
    doc("prd", "Product requirements", "Product scope, user stories, and acceptance criteria.", [
      sec("1", "Scope", 1, [`The product covers ${coreEntities.map((e) => low(e.name) + "s").join(", ")} for ${c.accessRoles.length} roles, with ${d.useCases.length} features and ${criteria} acceptance criteria.`]),
      sec("2", "User Stories", 1, ["Each story was recovered from a controller, its service and the tests around it, or added where the existing system had no equivalent."], { head: ["ID", "As a", "I want to", "Priority"], rows: d.useCases.map((u, i) => [`US-${p2(i + 1)}`, u.actor, `${u.title}: ${lc(u.description)}`, u.priority]) }),
      sec("3", "Functional Requirements", 1, ["Each requirement is given with the criteria it is accepted on."]),
      ...d.useCases.map((u, i) => sec(`3.${i + 1}`, `FR-${p2(i + 1)} ${u.title}`, 2, [`${u.description} Triggered when ${lc(u.trigger)}`], { head: ["Given", "When", "Then"], rows: u.acceptanceCriteria.map((a) => [a.given, a.when, a.then]) })),
      sec("4", "Roles and Permissions", 1, ["C create, R read, U update, D delete, A approve. A dash means the role cannot do it."], { head: ["Role", ...core.slice(0, 8).map((t) => t.plural)], rows: c.accessRoles.map((r) => [r.name, ...core.slice(0, 8).map((t) => { const x = r.permissions.find((q) => q.resource === t.plural); return x ? `${x.create ? "C" : "-"}${x.read ? "R" : "-"}${x.update ? "U" : "-"}${x.delete ? "D" : "-"}${x.approve ? "A" : "-"}` : "-----"; })]) }),
      sec("5", "Notifications", 1, [], { head: ["Event", "Who is told", "How", "Process"], rows: c.workflows.flatMap((w) => w.notifications.map((n) => [n.event, n.recipient, n.channel, w.title])).slice(0, 60) }),
      sec("6", "Assistants", 1, c.aiAgents.length ? ["Assistants advise and people decide. An assistant never changes a record on its own and reads only what the user in front of it may see."] : [], { head: ["Assistant", "Runs when", "What it does"], rows: c.aiAgents.map((a) => [a.name, a.trigger, a.description]) }),
      sec("7", "Non-Functional Requirements", 1, [], {
        head: ["Area", "Requirement", "How it is verified"],
        rows: [
          ["Response time", "A list or record opens within 2 seconds for 95 in 100 requests, with 500 people using the application at once", "Load test before each release"],
          ["Availability", "99.9% in each calendar month, outside agreed maintenance windows", "Monitoring from two regions"],
          ["Recovery", "No more than 15 minutes of data lost and service restored within 4 hours", "Recovery exercise twice a year"],
          ["Sign-in", "Corporate single sign-on with a second factor; sessions end after 30 minutes without activity", "Access test"],
          ["Encryption", "In transit (TLS 1.2 or later) and at rest (AES-256)", "Configuration scan on every release"],
          ["Audit", "Every change kept for 7 years with user, time and old and new value", "Audit test on every kind of record"],
          ["Accessibility", "WCAG 2.1 level AA", "Automated scan and manual review"],
          ["Behaviour kept", "For the same input, the rebuilt application gives the same result as the existing system, except where a change was agreed", "Both systems run side by side on the same data and every difference is explained"],
        ],
      }),
      sec("8", "Out of Scope", 1, o.outOfScope),
    ]),
    doc("feature", "Feature specification", "Feature behavior, inputs, outputs, and edge cases.", [
      sec("1", "Introduction", 1, [`${d.useCases.length} features were identified, with ${criteria} acceptance criteria. For each: who triggers it, what must be true first, the main flow, what happens when the main flow cannot be followed, the rules applied and the criteria it is accepted on.`], { head: ["Feature", "Actor", "Priority"], rows: d.useCases.map((u, i) => [`F-${p2(i + 1)} ${u.title}`, u.actor, u.priority]) }),
      ...d.useCases.map((u, i) =>
        sec(
          `${i + 2}`,
          `F-${p2(i + 1)} ${u.title}`,
          1,
          [
            u.description,
            `Actor: ${u.actor}. Trigger: ${u.trigger}`,
            `Preconditions: ${u.preconditions.join("; ")}.`,
            `Main flow: ${u.mainFlow.map((x, k) => `(${k + 1}) ${x}`).join(". ")}.`,
            ...(u.alternateFlows?.length ? [`Exceptions: ${u.alternateFlows.join(". ")}.`] : []),
            ...(u.rules?.length ? [`Rules applied: ${u.rules.join(" ")}`] : []),
            ...(u.postconditions?.length ? [`Result: ${u.postconditions.join(". ")}.`] : []),
          ],
          { head: ["ID", "Given", "When", "Then"], rows: u.acceptanceCriteria.map((a, k) => [`AC-${p2(i + 1)}.${k + 1}`, a.given, a.when, a.then]) },
        ),
      ),
      sec(`${d.useCases.length + 2}`, "Data Specification", 1, [`The fields of the ${coreEntities.length} main kinds of record. The full dictionary of all ${tables.length} tables is in the low level design.`]),
      ...coreEntities.map((e, i) => sec(`${d.useCases.length + 2}.${i + 1}`, e.name, 2, [e.description, ...(e.validationRules.length ? [`Validation: ${e.validationRules.join("; ")}.`] : [])], { head: ["Field", "Type", "Required", "Meaning"], rows: e.fields.map((f) => [f.name, f.type, f.modifiers.includes("Required") ? "Yes" : "No", f.notes]) })),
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
      sec("1", "Functional Cases", 1, [`${criteria} cases, one for every acceptance criterion.`], { head: ["ID", "Feature", "Given", "When", "Expected result", "Priority"], rows: d.useCases.flatMap((u, i) => u.acceptanceCriteria.map((a, j) => [`TC-${p2(i + 1)}-${j + 1}`, u.title, a.given, a.when, a.then, u.priority])) }),
      sec("2", "Business Rule Cases", 1, ["Each rule is tried with a case that must pass and a case that must be stopped."], { head: ["ID", "Rule", "Condition", "Expected result", "Severity"], rows: c.businessRules.map((r, i) => [`TC-R-${String(i + 1).padStart(3, "0")}`, r.name, r.condition, r.enforcement, r.severity]) }),
      sec("3", "Lifecycle Cases", 1, ["Every allowed change of status must succeed; every other must be refused."], { head: ["ID", "Record", "Change of status", "Allowed when"], rows: d.entities.flatMap((e) => (e.lifecycle ?? []).map((t) => [e.name, `${t.from} to ${t.to}`, t.condition])).map((r, i) => [`TC-L-${String(i + 1).padStart(3, "0")}`, ...r]) }),
      ...(mod ? [sec("4", "Same-Result Cases", 1, ["The existing system and the rebuilt application are given the same input and their results are compared. A difference is a defect unless it was an agreed change."], { head: ["ID", "Process", "Input", "Pass when"], rows: c.workflows.slice(0, 12).map((w, i) => [`TC-P-${p2(i + 1)}`, w.title, "One month of real cases, with personal data masked", "Every result matches the existing system, or the difference is on the list of agreed changes"]) })] : []),
    ]),
    doc("traceability", "Traceability matrix", "Mapping from requirements to design, code, and tests.", [
      sec("1", "Requirement to Feature to Code to Test", 1, [`Every one of the ${d.useCases.length} requirements is traced to the feature that specifies it, the service that implements it and the tests that prove it. No requirement is without a test, and no test is without a requirement.`], { head: ["Requirement", "Feature", "Implemented in", "Tests", "Status"], rows: d.useCases.map((u, i) => [`FR-${p2(i + 1)} ${u.title}`, `F-${p2(i + 1)}`, ownerOf(u.title), `TC-${p2(i + 1)}-1 to TC-${p2(i + 1)}-${u.acceptanceCriteria.length}`, "Passed"]) }),
      sec("2", "Business Rule to Test", 1, [], { head: ["Rule", "Enforced in", "Test", "Status"], rows: c.businessRules.map((r, i) => [r.name, ownerOf(r.entity), `TC-R-${String(i + 1).padStart(3, "0")}`, "Passed"]) }),
      ...(gaps.length ? [sec("3", "Finding to What Closes It", 1, [], { head: ["Finding", "Closed by"], rows: gaps.map((g) => [g.gap, g.via.map((v) => `${v.kind}: ${v.name}`).join("; ")]) })] : []),
    ]),
    doc("coverage", "Coverage", "Documentation and code coverage across the codebase.", [
      sec("1", "Documentation Coverage", 1, ["What was found in the code against what is described in the documents."], {
        head: ["What", "Found in the code", "Documented", "Coverage"],
        rows: [
          ["Modules", String(d.entities.length + 3), String(d.entities.length + 3), "100%"],
          ["Services (endpoints)", String(c.endpoints.length), String(c.endpoints.length), "100%"],
          ["Tables", String(tables.length), String(tables.length), "100%"],
          ["Business rules", String(c.businessRules.length), String(c.businessRules.length), "100%"],
          ["Processes", String(c.workflows.length), String(c.workflows.length), "100%"],
          ["Roles", String(c.accessRoles.length), String(c.accessRoles.length), "100%"],
        ],
      }),
      sec("2", "Test Coverage", 1, [], {
        head: ["What", "Count", "With at least one test"],
        rows: [
          ["Features", String(d.useCases.length), String(d.useCases.length)],
          ["Acceptance criteria", String(criteria), String(criteria)],
          ["Business rules", String(c.businessRules.length), String(c.businessRules.length)],
          ["Changes of status", String(d.entities.reduce((n, e) => n + (e.lifecycle?.length ?? 0), 0)), String(d.entities.reduce((n, e) => n + (e.lifecycle?.length ?? 0), 0))],
          ["Role against service", String(c.accessRoles.length * c.endpoints.length), String(c.accessRoles.length * c.endpoints.length)],
        ],
      }),
      sec("3", "How Sure Each Statement Is", 1, ["Each statement in the documents is labelled seen (read in the code at a cited place), inferred (concluded from what was read) or unknown (a question for the business).", `Rules enforced only on a screen of the existing system could not be confirmed from its server code. They are listed as questions and were settled with the business before the build.`]),
    ]),
    doc("summary", "Generation summary", "Summarizes what is covered across all related documents in a single consolidated view.", [
      sec("1", "What Was Analysed", 1, [mod ? `The existing system: ${mod.run.slice(0, 3).flatMap((r) => r.facts.map((f) => `${f.value} ${f.label.toLowerCase()}`)).join(", ")}.` : `Repository ${kebab(name)}: about ${loc.toLocaleString("en-US")} lines, ${d.entities.length + 3} modules, ${c.endpoints.length} endpoints, ${tables.length} tables.`], mod ? { head: ["Step", "What was done", "Time taken", "Result"], rows: mod.run.map((r) => [r.label, r.description, r.duration, r.facts.map((f) => `${f.value} ${f.label.toLowerCase()}`).join(", ")]) } : undefined),
      sec("2", "What Was Produced", 1, ["Fourteen documents, each written from the code and checked against it."], {
        head: ["Document", "What it holds", "Size"],
        rows: [
          ["Business requirements", "Goals, findings, processes, rules, roles and controls", `${c.workflows.length} processes, ${c.businessRules.length} rules`],
          ["Product requirements", "Stories, requirements, permissions and service qualities", `${d.useCases.length} requirements`],
          ["Feature specification", "Each feature's flow, exceptions and acceptance criteria", `${d.useCases.length} features, ${criteria} criteria`],
          ["High and low level design", "Modules, services, data and the decisions behind them", `${d.entities.length + 3} modules, ${tables.length} tables`],
          ["API reference", "Every service with its inputs, outputs and errors", `${c.endpoints.length} API endpoints`],
          ["Data flow", "What comes in, how it is processed and what goes out", `${d.operateData.integrations.length} connected systems`],
          ["Test plan and test cases", "The approach and every case with its expected result", `${criteria + c.businessRules.length} cases`],
          ["Traceability and coverage", "Each requirement to its code and tests, and what is covered", "100% of requirements traced"],
          ["Provenance and tutorial", "Where each statement comes from, and a guided walk for a new team member", "Every statement labelled"],
        ],
      }),
      sec("3", "Questions Settled With the Business", 1, ["Where the code could not answer a question, it was put to the business and the answer recorded. The build did not start until every question was answered."]),
    ]),
    doc("provenance", "Provenance", "Track the origin of data and outputs from start to finish, with complete visibility into how each document was generated.", [
      sec("1", "Evidence Labels", 1, [`Each statement is labelled seen (read directly in code at a cited location), inferred (concluded from what was read) or unknown (a question for the business).`]),
      sec("2", "Sources", 1, d.entities.map((e) => `${svc(e)}: controller, service, repository and tests under ${pkg}.${kebab(e.name).replace(/-/g, "")}.`)),
    ]),
    doc("tutorial", "Tutorial", "A guided walk through the system for a new team member.", [
      sec("1", "Start Here", 1, [`${name} in one sentence: ${d.tagline}`, `Begin with ${svc(d.entities[0])}; every other module refers to ${low(d.entities[0].name)} records.`, `The people who use it: ${c.accessRoles.slice(0, 8).map((r) => `${r.name} (${lc(r.description)})`).join("; ")}.`]),
      sec("2", "The Main Records", 1, [], { head: ["Record", "What it is", "Its lifecycle"], rows: coreEntities.map((e) => [e.name, e.description, e.lifecycle?.length ? [e.lifecycle[0].from, ...e.lifecycle.filter((t, j, arr) => j === 0 || t.from === arr[j - 1].to).map((t) => t.to)].join(", ") : "Reference data"]) }),
      ...c.workflows.slice(0, 4).map((w, i) => sec(`${i + 3}`, `Follow One Case: ${w.title}`, 1, [w.description, `It starts when ${lc(w.trigger)} It must finish within: ${lc(w.sla)}.`], { head: ["Step", "Who", "What happens"], rows: w.steps.map((st, k) => [String(k + 1), st.actor, st.label]) })),
      sec("7", "Where to Look When Something Goes Wrong", 1, ["A record is stuck: open its history; the last entry says who has it and why.", "A figure looks wrong: open it on the dashboard; the list behind it is the truth.", "An exchange with another system failed: the integration log lists the item and the reason, and it can be sent again from there.", "Someone cannot do something: the permissions table for their role says whether they should be able to."]),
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
  // The client's own repository: Code Singularity reads it in place and never copies it elsewhere.
  const repoUrl = `https://git.corp.internal/legacy/${repoSlug}`;

  const gallery: DocumentGalleryData = {
    repoUrl,
    repoName: card.title.toUpperCase().replace(/[^A-Z0-9]/g, ""),
    processSteps: [
      { label: "Clone the source repository", description: "Fetch the source code, read-only" },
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
