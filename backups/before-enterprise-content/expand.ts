import type {
  AccessRole,
  ApiEndpoint,
  AppData,
  BusinessRule,
  CatalogCard,
  DataDictionaryEntity,
  DataDictionaryField,
  Entity,
  ERRelationship,
  PersonaDetail,
  StructuredRow,
  PreviewModel,
  UseCase,
  WorkflowItem,
  WorkflowStep,
} from "../types";
import { scaleBlueprint } from "./scale";
import type { Blueprint, BpEntity, BpField, BpRole } from "./blueprint";
import { thinkConversation, createConversation, type ConversationContext } from "./conversation";

/**
 * Expands a domain blueprint into the full AppData for one catalog card. Everything is derived
 * from the same entities, lifecycles and roles, so the requirements, data model, processes, API,
 * permissions and rules of an application all describe the same system.
 */

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const low = (s: string) => s.toLowerCase();
/** "an inspection", "a work order". */
const an = (s: string) => `${/^[aeiou]/i.test(s) ? "an" : "a"} ${s.toLowerCase()}`;
const An = (s: string) => `${/^[aeiou]/i.test(s) ? "An" : "A"} ${s.toLowerCase()}`;
const DEADLINE = /due|expir|deadline|needed by|target|ends on|fix by|review/i;
const snake = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
const kebab = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const camel = (s: string) => kebab(s).replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());

function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
const pick = <T,>(arr: T[], seed: string): T => arr[hash(seed) % arr.length];
const APPROVAL = /approv|review|sign|accept|verif|authori|validat|certif|audit|qualif/i;

const PEOPLE = ["Ananya Rao", "Daniel Okafor", "Mei Tanaka", "Lucas Ferreira", "Priya Nair", "Tomás Herrera", "Sara Lindqvist", "Omar Haddad", "Grace Mbeki", "Viktor Novák", "Leila Farouk", "James Whitfield"];
const SLAS = ["4 hours", "8 business hours", "1 business day", "2 business days", "3 business days", "5 business days"];

/** "the VP of Network Operations" → "VP of Network Operations". */
function sponsorOf(desc: string): string | undefined {
  const m = desc.match(/\b((?:Chief [A-Z][\w&]*(?: [A-Z][\w&]*)* Officer)|(?:(?:SVP|VP|Head|Director) of [A-Z][\w&/-]*(?:(?: and| &)? [A-Z][\w&/-]*)*)|C[A-Z]{1,2}O|CISO|General Counsel|PMO)\b/);
  return m?.[1];
}

function ddField(f: BpField): DataDictionaryField {
  const NAME = snake(f.label);
  switch (f.type) {
    case "ref":
      return { name: `${NAME}_ID`, type: "Reference", modifier: "FK", validation: "required", description: `The ${low(f.ref!)} this record belongs to` };
    case "enum":
      return { name: NAME, type: "String", validation: `one of: ${f.options!.join(", ")}`, description: `${f.label} (${f.options!.length} allowed values)` };
    case "money":
      return { name: NAME, type: "Decimal", validation: "min: 0, scale: 2", analytics: "SUM", description: `${f.label}, in the tenant's currency` };
    case "pct":
      return { name: NAME, type: "Decimal", validation: "range: 0-100", analytics: "AVG", description: `${f.label}, as a percentage` };
    case "num":
      return { name: NAME, type: "Integer", validation: "min: 0", analytics: "SUM", description: f.label };
    case "date":
    case "datetime":
      return { name: NAME, type: "DateTime", validation: "none", description: f.label };
    case "bool":
      return { name: NAME, type: "Boolean", validation: "default: false", description: f.label };
    case "long":
      return { name: NAME, type: "Journal", validation: "maxLength: 4000", description: f.label };
    default:
      return { name: NAME, type: "String", validation: "required, maxLength: 255", description: f.label };
  }
}

const THINK_TYPE: Record<string, string> = { text: "String", long: "Text", num: "Integer", money: "Decimal", pct: "Decimal", date: "Date", datetime: "DateTime", bool: "Boolean", enum: "Enum", ref: "Reference" };

function sampleValue(f: BpField, e: BpEntity, i: number, seed: string): string {
  const h = hash(`${seed}${f.label}${i}`);
  switch (f.type) {
    case "enum":
      return f.options![h % f.options!.length];
    case "ref":
      return `${snake(f.ref!).split("_").map((w) => w[0]).join("")}-${String(100 + (h % 880))}`;
    case "money":
      return `$${(1200 + (h % 248) * 350).toLocaleString("en-US")}`;
    case "pct":
      return `${40 + (h % 58)}%`;
    case "num":
      return String(1 + (h % 240));
    case "date":
    case "datetime":
      return `${String(1 + (h % 27)).padStart(2, "0")} ${["Oct", "Nov", "Dec", "Jan"][h % 4]} 2026`;
    case "bool":
      return h % 3 ? "Yes" : "No";
    default:
      return e.samples[i % Math.max(e.samples.length, 1)] ?? `${e.name} ${i + 1}`;
  }
}

export function expandBlueprint(card: CatalogCard, core: Blueprint): AppData {
  // The blueprint names the core records. Around them go the supporting records, platform tables,
  // processes, rules, roles and assistants a production system has; the conversation and the
  // running-application preview stay on the core.
  const scaled = scaleBlueprint(core);
  const bp = scaled.bp;
  const clean = card.description.replace(/\*\*/g, "");
  const tagline = bp.tagline ?? (clean.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? clean).trim();
  const sponsor = sponsorOf(clean);
  const pg = (label: string, options: string[], selected: string) => ({ label, options, selected });
  const ents = bp.entities;
  const main = ents[0];
  const operator = core.roles.find((r) => r.level === "operator") ?? core.roles[0];
  const approver = core.roles.find((r) => r.level === "approver") ?? core.roles[core.roles.length - 1];
  const viewer = core.roles.find((r) => r.level === "viewer") ?? approver;
  const stateful = ents.filter((e) => e.states.length >= 3);
  const code = (e: BpEntity) => snake(e.name).split("_").map((w) => w[0]).join("").slice(0, 3).padEnd(2, "X");
  const seed = card.id;

  // ---------- Think: entities ----------
  const entities: Entity[] = ents.map((e) => ({
    name: e.name,
    description: e.about,
    fields: [
      { name: "id", type: "UUID", modifiers: ["Identifier", "Required"], notes: "Unique identifier", default: "auto-generated" },
      { name: "code", type: "String", modifiers: ["Unique", "Required"], notes: `Human-readable reference, e.g. ${code(e)}-2041` },
      ...e.fields.map((f, i) => ({
        name: camel(f.label) + (f.type === "ref" ? "Id" : ""),
        type: THINK_TYPE[f.type],
        modifiers: i === 0 || f.type === "ref" ? ["Required"] : [],
        notes: f.type === "enum" ? `One of ${f.options!.join(", ")}` : f.type === "ref" ? `Links to ${f.ref}` : f.type === "money" ? "Currency amount, never negative" : f.label,
      })),
      ...(e.states.length ? [{ name: "status", type: "Enum", modifiers: ["Required"], notes: `One of ${[...e.states, ...e.exits].join(", ")}`, default: e.states[0] }] : []),
      { name: "createdAt", type: "DateTime", modifiers: ["Required"], notes: "Set by the system", default: "current_timestamp" },
    ],
    relationships: [
      ...e.fields.filter((f) => f.type === "ref").map((f) => ({ name: f.ref!, description: `Each ${low(e.name)} belongs to one ${low(f.ref!)}` })),
      ...ents.filter((o) => o.fields.some((f) => f.ref === e.name)).map((o) => ({ name: o.plural, description: `One ${low(e.name)} has many ${low(o.plural)}` })),
    ],
    validationRules: [
      `${e.fields[0].label} is required`,
      ...e.fields.filter((f) => f.type === "money").map((f) => `${f.label} cannot be negative`),
      ...e.fields.filter((f) => f.type === "ref").slice(0, 2).map((f) => `${f.label} must reference an existing ${low(f.ref!)}`),
      ...(e.states.length ? [`Status can only move along the ${low(e.name)} lifecycle`] : []),
    ],
    lifecycle: e.states.length
      ? [
          ...e.states.slice(0, -1).map((s, i) => ({
            from: s,
            to: e.states[i + 1],
            condition: APPROVAL.test(e.states[i + 1]) ? `${approver.name} signs off` : i === 0 ? "All required fields are complete" : `${operator.name} confirms the ${low(s)} step is finished`,
          })),
          ...e.exits.map((x) => ({ from: e.states[Math.min(1, e.states.length - 1)], to: x, condition: `${approver.name} records a reason` })),
        ]
      : undefined,
    group: e === main ? "Core" : e.states.length ? "Operational" : "Reference",
  }));

  // ---------- Think: use cases ----------
  const useCases: UseCase[] = [];
  for (const e of ents.slice(0, 9)) {
    const first = e.states[0];
    const last = e.states[e.states.length - 1];
    useCases.push({
      title: `Create and track ${low(e.plural)}`,
      actor: operator.name,
      description: `${operator.name} records ${an(e.name)} and follows it${last ? ` through to ${low(last)}` : ""} without leaving the application.`,
      priority: e === main ? "High" : "Medium",
      trigger: `A new ${low(e.name)} needs to be recorded.`,
      preconditions: [`${operator.name} is signed in`, ...e.fields.filter((f) => f.type === "ref").slice(0, 2).map((f) => `The ${low(f.ref!)} already exists`)],
      mainFlow: [
        `${operator.name} opens ${e.plural} and selects New`,
        `Enters ${e.fields.slice(0, 4).map((f) => low(f.label)).join(", ")}`,
        `The system validates the entry and saves it${first ? ` as ${first}` : ""}`,
        ...(e.states.length > 1 ? [`The ${low(e.name)} appears on the board under ${e.states[0]} and its owner is notified`] : [`The ${low(e.name)} is available to every linked record`]),
      ],
      acceptanceCriteria: [
        { given: `a signed-in ${low(operator.name)}`, when: `they save ${an(e.name)} with every required field`, then: `it is stored with a unique ${code(e)} reference${first ? ` and status ${first}` : ""}` },
        { given: `${an(e.name)} with ${low(e.fields[0].label)} left blank`, when: "they try to save", then: "the save is blocked and the field is highlighted" },
      ],
    });
    const gate = e.states.find((s, i) => i > 0 && APPROVAL.test(s));
    if (gate) {
      const before = e.states[e.states.indexOf(gate) - 1];
      useCases.push({
        title: `Approve ${low(e.plural)}`,
        actor: approver.name,
        description: `${approver.name} reviews each ${low(e.name)} waiting at ${before} and either moves it to ${gate} or sends it back with a reason.`,
        priority: "High",
        trigger: `${An(e.name)} reaches ${before}.`,
        preconditions: [`${approver.name} holds approval rights for ${low(e.plural)}`, `The ${low(e.name)} is in ${before}`],
        mainFlow: [`${approver.name} opens their approval queue`, `Reviews the ${low(e.name)} and its history`, `Approves, or rejects with a reason`, `The system moves it to ${gate} and records who decided and when`],
        acceptanceCriteria: [
          { given: `${an(e.name)} in ${before}`, when: `${low(approver.name)} approves it`, then: `its status becomes ${gate} and the decision is in the audit trail` },
          { given: `a user without approval rights`, when: "they open the same record", then: "the approve action is not offered" },
        ],
      });
    }
  }
  useCases.push({
    title: `Monitor ${bp.domain} performance`,
    actor: sponsor ?? viewer.name,
    description: `${sponsor ?? viewer.name} sees volumes, ageing and exceptions for ${low(main.plural)} on one dashboard, without asking the team for a report.`,
    priority: "Medium",
    trigger: "A review meeting, or a threshold being crossed.",
    preconditions: ["Viewer has dashboard access"],
    mainFlow: ["Opens the dashboard", `Filters ${low(main.plural)} by status, owner or period`, "Drills from a number into the records behind it", "Exports the view for the review"],
    acceptanceCriteria: [{ given: "records changed in the last minute", when: "the dashboard is opened", then: "every figure reflects those changes" }],
  });

  // ---------- Create: data model ----------
  const audit: DataDictionaryField[] = [
    { name: "CUSTOMER_ID", type: "Integer", validation: "required", description: "Tenant scope; every query filters on it" },
    { name: "CREATED_TIME", type: "DateTime", validation: "none", analytics: "CURRENT_TIMESTAMP", description: "When the record was created" },
    { name: "MODIFIED_TIME", type: "DateTime", validation: "none", analytics: "CURRENT_TIMESTAMP", description: "When the record last changed" },
    { name: "CREATOR", type: "Reference", modifier: "FK", validation: "none", description: "User who created the record" },
  ];
  const tables: DataDictionaryEntity[] = [
    ...ents.map((e) => ({
      name: snake(e.plural),
      description: e.about,
      fields: [
        { name: "ID", type: "Integer" as const, modifier: "PK" as const, validation: "required, unique", description: "Unique internal identifier" },
        { name: "CODE", type: "String" as const, modifier: "UK" as const, validation: "required, unique, maxLength: 32", description: `Human-readable reference (${code(e)}-nnnn)` },
        ...e.fields.map(ddField),
        ...(e.states.length ? [{ name: "STATUS", type: "String" as const, validation: `one of: ${[...e.states, ...e.exits].join(", ")}`, description: `Where the ${low(e.name)} is in its lifecycle` }] : []),
        ...(e.states.length ? [{ name: "OWNER_ID", type: "Reference" as const, modifier: "FK" as const, validation: "required", description: "User currently responsible" }] : []),
        ...audit,
      ],
    })),
    {
      name: "USERS",
      description: "People who sign in, with the role that decides what they can do",
      fields: [
        { name: "ID", type: "Integer", modifier: "PK", validation: "required, unique", description: "Unique internal identifier" },
        { name: "FULL_NAME", type: "String", validation: "required, maxLength: 255", description: "Display name" },
        { name: "EMAIL", type: "String", modifier: "UK", validation: "required, email", description: "Sign-in address" },
        { name: "ROLE", type: "String", validation: `one of: ${bp.roles.map((r) => r.name).join(", ")}`, description: "Role granted in this application" },
        { name: "ACTIVE", type: "Boolean", validation: "default: true", description: "Whether the user can sign in" },
      ],
    },
  ];
  const perRow = tables.length > 40 ? 6 : 4;
  const positions = Object.fromEntries(tables.map((t, i) => [t.name, { col: i % perRow, row: Math.floor(i / perRow) }]));
  const relationships: ERRelationship[] = [
    ...ents.flatMap((e) => e.fields.filter((f) => f.type === "ref" && ents.some((o) => o.name === f.ref)).map((f) => ({ from: snake(e.plural), to: snake(ents.find((o) => o.name === f.ref)!.plural), label: `${snake(f.label).replace(/_/g, " ")} ID` }))),
    ...stateful.map((e) => ({ from: snake(e.plural), to: "USERS", label: "OWNER ID" })),
  ];

  // ---------- Create: workflows ----------
  // Hand-written workflows come first; every other record with a lifecycle gets one drawn from it.
  const written = bp.workflows ?? [];
  const covered = (e: BpEntity) => written.some((w) => w.title.toLowerCase().includes(e.name.toLowerCase()));
  const lifecycleFlows: WorkflowItem[] = stateful.filter((e) => !covered(e)).map((e, wi) => {
    const steps: WorkflowStep[] = [{ label: `${e.name} raised`, type: "start", actor: operator.name }];
    e.states.slice(1, -1).forEach((s) => {
      if (APPROVAL.test(s)) steps.push({ label: `${s}?`, type: "decision", actor: approver.name });
      else steps.push({ label: `Move to ${s}`, type: "process", actor: steps.length % 2 ? "System" : operator.name });
    });
    steps.push({ label: "Notify owner and stakeholders", type: "parallel", actor: "System" });
    steps.push({ label: `${e.name} ${low(e.states[e.states.length - 1])}`, type: "end", actor: "System" });
    return {
      title: `${e.name} lifecycle`,
      description: `${e.states.join(" → ")}.`,
      trigger: `${An(e.name)} is created, or its status changes.`,
      sla: pick(SLAS, seed + e.name),
      level: e.states.some((s) => APPROVAL.test(s)) ? "Automated with human approval" : "Fully automated",
      personas: Math.min(bp.roles.length, 2 + (wi % 2)),
      rules: [
        `${An(e.name)} cannot skip a lifecycle step.`,
        ...(e.exits.length ? [`Moving to ${e.exits.join(" or ")} requires a recorded reason.`] : []),
        `Every status change is written to the audit trail with user and time.`,
      ],
      notifications: [
        { event: `${e.name} assigned`, channel: "In-app", recipient: operator.name },
        { event: `${e.name} waiting more than ${pick(SLAS, seed + e.name)}`, channel: "Email", recipient: approver.name },
        { event: `${e.name} ${low(e.states[e.states.length - 1])}`, channel: "In-app", recipient: sponsor ?? viewer.name },
      ],
      steps,
    };
  });

  const core2 = [...written, ...lifecycleFlows];
  const titles = new Set(core2.map((w) => w.title.toLowerCase()));
  const workflows: WorkflowItem[] = [...core2, ...scaled.workflows.filter((w) => !titles.has(w.title.toLowerCase()))];

  // ---------- Create: API ----------
  const endpoints: ApiEndpoint[] = ents.flatMap((e) => {
    const path = `/${kebab(e.plural)}`;
    const base: ApiEndpoint[] = [
      {
        method: "GET", path, summary: `List ${low(e.plural)}`, tag: e.plural,
        description: `Returns ${low(e.plural)} the caller may see, newest first.`,
        parameters: [
          ...(e.states.length ? [{ name: "status", location: "query" as const, type: "string", required: false, description: `One of ${e.states.join(", ")}` }] : []),
          { name: "page", location: "query", type: "integer", required: false, description: "Page number, starting at 1" },
          { name: "limit", location: "query", type: "integer", required: false, description: "Page size; default 25, maximum 100" },
        ],
        responses: [{ status: 200, description: `Paginated list of ${low(e.plural)}` }, { status: 403, description: "Caller's role may not read this resource" }],
      },
      {
        method: "POST", path, summary: `Create ${an(e.name)}`, tag: e.plural,
        description: `Creates ${an(e.name)}${e.states.length ? ` in ${e.states[0]}` : ""}.`,
        parameters: e.fields.slice(0, 5).map((f, i) => ({ name: camel(f.label) + (f.type === "ref" ? "Id" : ""), location: "body" as const, type: f.type === "num" || f.type === "money" || f.type === "pct" ? "number" : f.type === "bool" ? "boolean" : "string", required: i === 0 || f.type === "ref", description: f.type === "enum" ? `One of ${f.options!.join(", ")}` : f.label })),
        responses: [{ status: 201, description: `${e.name} created` }, { status: 400, description: "A required field is missing or invalid" }],
      },
      {
        method: "GET", path: `${path}/{id}`, summary: `Get ${an(e.name)}`, tag: e.plural,
        description: `Returns one ${low(e.name)} with its linked records.`,
        parameters: [{ name: "id", location: "path", type: "integer", required: true, description: `${snake(e.plural)}.ID` }],
        responses: [{ status: 200, description: `${e.name} details` }, { status: 404, description: `No ${low(e.name)} with this id` }],
      },
    ];
    if (e.states.length >= 3)
      base.push({
        method: "POST", path: `${path}/{id}/transition`, summary: `Move ${an(e.name)} to its next status`, tag: e.plural,
        description: `Advances the ${low(e.name)} one step in its lifecycle after checking the caller's rights and the transition rule.`,
        parameters: [
          { name: "id", location: "path", type: "integer", required: true, description: `${snake(e.plural)}.ID` },
          { name: "to", location: "body", type: "string", required: true, description: `Target status: ${[...e.states.slice(1), ...e.exits].join(", ")}` },
          { name: "reason", location: "body", type: "string", required: false, description: "Required when rejecting or cancelling" },
        ],
        responses: [{ status: 200, description: "Status changed" }, { status: 409, description: "Transition not allowed from the current status" }],
      });
    return base;
  });

  // ---------- Create: access, rules, agents ----------
  const accessRoles: AccessRole[] = bp.roles.map((r: BpRole) => ({
    name: r.name,
    description: r.does,
    scope: r.level === "admin" ? "Everything in this application" : r.level === "viewer" ? "Read-only, all records" : r.level === "approver" ? "Records in their area, plus approvals" : "Records they own or are assigned",
    permissions: ents.map((e) => ({
      resource: e.plural,
      create: r.level === "operator" || r.level === "admin",
      read: true,
      update: r.level === "operator" || r.level === "admin" || (r.level === "approver" && e.states.length > 0),
      delete: r.level === "admin",
      approve: (r.level === "approver" || r.level === "admin") && e.states.some((s) => APPROVAL.test(s)),
    })),
  }));

  const coreRules: BusinessRule[] = [
    ...(bp.rules ?? []),
    ...stateful.slice(0, 8).map((e): BusinessRule => {
      const gate = e.states.find((s, i) => i > 0 && APPROVAL.test(s));
      return gate
        ? { name: `${e.name} cannot move past ${e.states[e.states.indexOf(gate) - 1]} without sign-off`, entity: e.plural, description: `No ${low(e.name)} can pass ${e.states[e.states.indexOf(gate) - 1]} without ${low(approver.name)} sign-off.`, trigger: `${An(e.name)} status change is requested`, condition: `Target status is beyond ${gate} and no approval is recorded`, enforcement: "Blocks the change and tells the user who must approve", severity: "Critical" }
        : { name: `${e.name} follows its lifecycle in order`, entity: e.plural, description: `${An(e.name)} moves ${e.states.join(" → ")} and cannot skip a step.`, trigger: `${An(e.name)} status change is requested`, condition: "Target status is not the next step", enforcement: "Blocks the change with the allowed next step", severity: "High" };
    }),
    ...ents.flatMap((e) => e.fields.filter((f) => f.type === "money").slice(0, 1).map((f): BusinessRule => ({ name: `${f.label} above limit needs a second approver`, entity: e.plural, description: `Any ${low(e.name)} whose ${low(f.label)} exceeds the role's authority limit is routed to ${low(approver.name)}.`, trigger: `${An(e.name)} is saved`, condition: `${f.label} is greater than the saver's authority limit`, enforcement: `Holds the record and opens an approval task for ${approver.name}`, severity: "High" }))).slice(0, 2),
    ...ents.filter((e) => e.states.length && e.fields.some((f) => f.type === "date" && DEADLINE.test(f.label))).slice(0, 2).map((e): BusinessRule => { const f = e.fields.find((x) => x.type === "date" && DEADLINE.test(x.label))!; return { name: `${e.name} past ${low(f.label)} is escalated`, entity: e.plural, description: `An open ${low(e.name)} that passes its ${low(f.label)} is flagged and its owner's manager is told.`, trigger: "Nightly check at 02:00", condition: `${f.label} is in the past and the ${low(e.name)} is still open`, enforcement: `Marks the record overdue and notifies ${approver.name}`, severity: "Medium" }; }),
    { name: "Only the owner or an administrator can delete", entity: main.plural, description: `${An(main.name)} can be removed only by its owner before approval, or by an administrator.`, trigger: "A delete is requested", condition: "Caller is neither the owner nor an administrator", enforcement: "Refuses the delete and records the attempt", severity: "Medium" },
  ];

  const ruleNames = new Set(coreRules.map((r) => r.name.toLowerCase()));
  const businessRules: BusinessRule[] = [...coreRules, ...scaled.rules.filter((r) => !ruleNames.has(r.name.toLowerCase()) && (ruleNames.add(r.name.toLowerCase()), true))];

  const aiAgents = bp.agents.map((a) => {
    const e = ents.find((x) => x.name === a.on) ?? main;
    return {
      name: a.name,
      description: a.does,
      trigger: `Runs when ${an(e.name)} is created or changes status.`,
      inputs: e.fields.slice(0, 3).map((f) => ({ name: `${camel(e.name)}.${camel(f.label)}`, description: f.label })),
      outputs: [
        { name: `${camel(e.name)}.recommendation`, description: "What the agent suggests, with its reasoning" },
        { name: `${camel(e.name)}.confidence`, description: "How sure the agent is, 0 to 1; below 0.7 it asks a person" },
      ],
    };
  });

  // ---------- Personas ----------
  const personas: PersonaDetail[] = [
    ...bp.roles.slice(0, 4).map((r, i): PersonaDetail => {
      const name = PEOPLE[(hash(seed) + i * 5) % PEOPLE.length];
      return {
        name,
        role: r.name,
        avatarInitials: name.split(" ").map((w) => w[0]).join(""),
        summary: `${r.does}.`,
        quote: `Before this I spent my mornings finding out what had changed. Now ${lc(bp.outcomes[i % bp.outcomes.length])}.`,
        experienceLevel: r.level === "operator" ? "Daily user" : r.level === "viewer" ? "Weekly reviewer" : "Decision maker",
        accessLevel: accessRoles[i].scope,
        goals: [bp.outcomes[i % bp.outcomes.length], bp.outcomes[(i + 1) % bp.outcomes.length]],
        painPoints: [bp.problems[i % bp.problems.length].title, bp.problems[(i + 1) % bp.problems.length].title],
        toolsToday: bp.tools,
        successMetrics: [`${main.plural} handled without rework`, `Time from ${low(main.states[0] ?? "start")} to ${low(main.states[main.states.length - 1] ?? "done")}`],
        typicalWorkflow: [`Opens the ${low(main.plural)} board`, r.level === "approver" ? "Clears the approval queue" : `Updates the ${low(main.plural)} they own`, "Checks what is overdue"],
      };
    }),
  ];

  // ---------- Operate preview ----------
  const cols = main.fields.filter((f) => f.type !== "long").slice(0, 4);
  const states = main.states.length ? main.states : ["Active"];
  const tones: StructuredRow["statusTone"][] = ["muted", "blue", "amber", "green"];
  const rows: StructuredRow[] = Array.from({ length: 8 }, (_, i) => {
    const si = hash(`${seed}row${i}`) % states.length;
    return {
      id: `${code(main)}-${2041 + i * 7}`,
      cells: Object.fromEntries(cols.map((f) => [camel(f.label), sampleValue(f, main, i, seed)])),
      status: states[si],
      statusTone: si === states.length - 1 ? "green" : tones[Math.min(si, 2)],
    };
  });
  const KIND = { text: "text", long: "long", num: "number", money: "money", pct: "percent", date: "date", datetime: "date", bool: "yesno", enum: "choice", ref: "link" } as const;
  const preview: PreviewModel = {
    roles: core.roles.map((r) => ({ name: r.name, level: r.level })),
    types: core.entities.map((e) => {
      const all = e.states.length ? e.states : ["Active"];
      const made = e.rows
        ? e.rows.map((r, i) => ({ ref: `${code(e)}-${2041 + i * 7}`, status: r[e.fields.length] ?? all[0], values: Object.fromEntries(e.fields.map((f, k) => [f.label, r[k] ?? ""])) }))
        : Array.from({ length: e.states.length ? 9 : 5 }, (_, i) => ({
            ref: `${code(e)}-${2041 + i * 7}`,
            status: all[hash(`${seed}${e.name}st${i}`) % all.length],
            values: Object.fromEntries(e.fields.map((f) => [f.label, sampleValue(f, e, i, seed + e.name)])),
          }));
      return {
        name: e.name,
        plural: e.plural,
        about: e.about,
        fields: e.fields.map((f) => ({ label: f.label, kind: KIND[f.type], options: f.options, linksTo: f.ref })),
        states: e.states,
        exits: e.exits,
        approvalStates: e.states.filter((x, i) => i > 0 && APPROVAL.test(x)),
        rows: made,
      };
    }),
  };
  const enumField = main.fields.find((f) => f.type === "enum");
  const n = (k: string, min: number, span: number) => min + (hash(seed + k) % span);
  const week = ["Mon", "Tue", "Wed", "Thu", "Fri"];

  const opener: AppData["chat"] = [
      { role: "user", text: `We need ${card.title}. ${clean}` },
      { role: "ai", text: `Understood. Before I scope it: today, where does ${an(main.name)} live, and who decides when it moves forward?` },
      { role: "user", text: `Mostly in ${bp.tools.slice(0, 2).join(" and ").toLowerCase()}. ${bp.problems[0].detail} ${approver.name} signs things off, usually by email.` },
      { role: "ai", text: `So the core records are ${ents.slice(0, 4).map((e) => low(e.plural)).join(", ")}. I'll give each ${low(main.name)} a lifecycle (${main.states.join(" → ") || "active"}) and make ${low(approver.name)} approval a step in the system, not an email.` },
      { role: "user", text: `Yes. And ${sponsor ?? viewer.name} needs to see the whole picture without asking for a report.` },
      { role: "ai", text: `Done. I've written the requirements for ${bp.roles.length} roles, ${ents.length} kinds of record and ${stateful.length} processes, with a dashboard for ${sponsor ?? viewer.name}. Review them in Think, then I'll build.` },
    ];
  const talk: ConversationContext = {
    title: card.title,
    bp: core,
    records: ents.length,
    tables: tables.length,
    modernize: /reverse-engineered/i.test(card.category),
    sponsor: sponsor ?? viewer.name,
    operator: operator.name,
    approver: approver.name,
    workflows,
    rules: businessRules,
    roles: accessRoles,
    agents: aiAgents,
    features: useCases.length,
    services: endpoints.length,
    opening: bp.chat ? bp.chat.slice(0, -2) : opener.slice(0, 4),
    closing: bp.chat ? bp.chat.slice(-1) : [],
  };

  return {
    id: card.id,
    title: card.title,
    tagline,
    gaps: bp.gaps,
    preview,
    kind: "structured",
    chat: thinkConversation(talk),
    createChat: createConversation(talk),
    overview: {
      organization: `the ${bp.domain} function${sponsor ? `, sponsored by the ${sponsor}` : ""}`,
      challenges: bp.problems.map((p) => p.title),
      whyNeeded: `${bp.problems[0].detail} ${clean}`,
      users: [...bp.roles.map((r) => ({ role: r.name, goals: r.does })), ...(sponsor && !bp.roles.some((r) => r.name === sponsor) ? [{ role: sponsor, goals: `See ${bp.domain} performance and exceptions at a glance` }] : [])],
      goals: bp.outcomes,
      improvements: `Success is measured on ${low(bp.metric.name)} and on the outcomes above, reviewed monthly with ${sponsor ?? approver.name}.`,
      scope: [...core.entities.map((e) => `${e.plural}: record, track and report`), "Status history, approvals, files and comments on every record", "Role-based access and a full audit trail", `Dashboard for ${sponsor ?? viewer.name}`],
      outOfScope: ["Replacing the systems of record this application integrates with", "Native mobile apps (the web application is responsive)"],
      painPoints: bp.problems,
      priorities: [`${main.plural} end to end`, ...stateful.slice(1, 3).map((e) => `${e.name} approvals`), "Management dashboard"],
      risks: [
        { title: `Existing ${low(main.plural)} are inconsistent across ${bp.tools[0]?.toLowerCase() ?? "current tools"}`, mitigation: "Cleansing pass with business owners before migration; rejected rows reported, not dropped", level: "Medium" },
        { title: `${bp.integrations[0]?.name ?? "Upstream system"} interface changes during the build`, mitigation: "Contract tests run nightly against the integration", level: "Medium" },
        { title: "Teams keep working in the old tools", mitigation: `${approver.name} approvals are only accepted in the application from go-live`, level: "Low" },
      ],
      dependencies: bp.integrations.map((i) => `${i.name}: ${lc(i.what)}`),
      assumptions: ["Users sign in with the corporate identity provider", `${approver.name} holds final approval authority for ${low(main.plural)}`],
    },
    architecture: {
      sections: [
        {
          title: "Infrastructure & Deployment",
          icon: "cloud",
          pillGroups: [pg("Deployment Mode", ["Cloud", "On-Premises", "Hybrid"], "Cloud"), pg("Cloud Provider", ["AWS", "Azure", "Google Cloud Platform", "Other"], pick(["AWS", "Azure", "Google Cloud Platform"], seed))],
          toggles: [
            { label: "High Availability", description: "Multi-zone deployment with automatic failover", on: true },
            { label: "Audit Logging", description: "Every change recorded with user and time", on: true },
          ],
        },
        { title: "Data & Storage", icon: "database", pillGroups: [pg("Primary Database", ["PostgreSQL", "MySQL", "SQL Server"], "PostgreSQL"), pg("Data Residency", ["Single region", "Multi-region"], "Single region")] },
        { title: "Security & Access", icon: "shield", pillGroups: [pg("Authentication", ["SSO", "Local", "Hybrid"], "SSO")], checkboxes: ["Role-based access control", "Encryption at rest and in transit", "Field-level audit trail"] },
        { title: "Integrations & External Connectivity", icon: "plug", integrations: bp.integrations.map((i) => ({ name: i.name, description: i.what, direction: i.direction })) },
      ],
    },
    useCases,
    entities,
    personas,
    createData: {
      uiux: {
        primaryColor: "#101828",
        secondaryColor: "#475467",
        accentColor: "#090909",
        headingFont: "Inter",
        bodyFont: "Inter",
        layoutType: pg("Layout Type", ["Fixed", "Fluid", "Hybrid"], "Fluid"),
        menuType: pg("Menu Type", ["Sidebar", "Topbar", "Hamburger"], "Sidebar"),
        menuBehavior: pg("Menu Behavior", ["Collapsible", "Fixed", "Overlay"], "Collapsible"),
        menuPosition: pg("Menu Position", ["Left", "Right", "Top"], "Left"),
        cornerRadius: pg("Corner Radius", ["None", "Small", "Medium", "Large"], "Medium"),
        shadowStyle: pg("Shadow Style", ["None", "Soft", "Hard"], "Soft"),
        darkModeEnabled: false,
      },
      dataModel: { tables, positions, relationships },
      workflows,
      apiBaseUrl: `https://api.codesingularity.dev/${card.id}/v1`,
      apiVersion: "1.0.0",
      endpoints,
      aiAgents,
      accessRoles,
      businessRules,
    },
    operateData: {
      integrations: bp.integrations.map((i) => ({ name: i.name, description: i.what, direction: i.direction })),
      meteringCategories: [
        { category: "Usage", metrics: [{ name: bp.metric.name, unit: bp.metric.unit, description: `Counted each time the application completes one.` }, { name: "Active users", unit: "per user per month", description: "Users who signed in during the month." }] },
        { category: "Code Singularity", metrics: [{ name: "Agent decisions", unit: "per decision", description: "Each recommendation a Code Singularity assistant produces." }] },
      ],
      moduleGroups: [
        { category: "Core", modules: ents.slice(0, 4).map((e) => ({ name: e.plural, description: e.about, enabled: true })) },
        { category: "Insight", modules: [{ name: "Dashboard", description: `Volumes, ageing and exceptions for ${low(main.plural)}`, enabled: true }, { name: "Audit trail", description: "Who changed what, and when", enabled: true }] },
      ],
      operationsConfig: [pg("Cloud Provider", ["AWS", "Azure", "GCP"], "AWS"), pg("Environment", ["Development", "Staging", "Production"], "Production")],
      security: {
        authModes: pg("Primary Authentication Mode", ["Local Authentication", "SSO Only", "Hybrid Mode"], "SSO Only"),
        ssoProtocols: ["SAML 2.0", "OpenID Connect"],
        identityProviders: [{ name: "Microsoft Entra ID", protocol: "OpenID Connect", domain: "login.company.com", status: "Active" }],
        mfaPolicy: pg("MFA Enforcement Policy", ["Disabled", "Optional", "Required"], "Required"),
      },
      previewBranding: {
        appName: card.title,
        tagline: `${bp.domain.charAt(0).toUpperCase()}${bp.domain.slice(1)}`,
        gradientFrom: "#0b1020",
        gradientTo: "#090909",
        email: `${card.author.toLowerCase()}@codesingularity.dev`,
        roles: bp.roles.slice(0, 3).map((r) => ({ name: r.name, tagline: r.does })),
      },
      actionStats: { entities: tables.length, endpoints: endpoints.length, pages: core.entities.length * 3 + (ents.length - core.entities.length) + 8, useCases: useCases.length, completion: 100 },
      actions: [
        { badge: "Quick Edit", title: "Change the application", description: "Describe a change in Operate; Code Singularity makes it on a branch for review" },
        { badge: "Popular", title: "Export the code", description: "Download the generated source, tests and deployment files" },
      ],
    },
    operatePreview: {
      kind: "structured",
      appName: card.title,
      navItems: ["Home", ...ents.slice(0, 4).map((e) => e.plural), "Reports"],
      stats: [
        { label: `Open ${low(main.plural)}`, value: String(n("open", 40, 400)), delta: `+${n("d1", 2, 9)}%`, tone: "up" },
        { label: `Waiting for ${low(approver.name)}`, value: String(n("wait", 3, 28)), delta: `-${n("d2", 2, 12)}%`, tone: "up" },
        { label: "Overdue", value: String(n("over", 1, 14)), delta: `-${n("d3", 1, 8)}%`, tone: "warn" },
        { label: `${states[states.length - 1]} this month`, value: String(n("done", 60, 500)), delta: `+${n("d4", 3, 15)}%`, tone: "up" },
      ],
      charts: {
        stageTitle: `${main.plural} by status`,
        stageBars: states.map((s) => ({ label: s, value: n(s, 6, 60), color: "" })),
        typeTitle: enumField ? `${main.plural} by ${low(enumField.label)}` : `${main.plural} by owner`,
        typeSlices: (enumField?.options ?? bp.roles.map((r) => r.name)).slice(0, 5).map((o) => ({ label: o, value: n(o, 5, 40), color: "" })),
        trendTitle: "Created and completed this week",
        trendLabelA: "Created",
        trendLabelB: "Completed",
        trendA: week.map((d) => ({ label: d, value: n(`a${d}`, 12, 20) })),
        trendB: week.map((d) => ({ label: d, value: n(`b${d}`, 9, 20) })),
        riskTitle: "Ageing of open items",
        riskBars: ["Under 2 days", "2 to 5 days", "Over 5 days"].map((l, i) => ({ label: l, value: n(l, 4, 40 - i * 12), color: "" })),
      },
      tableTitle: `Recent ${low(main.plural)}`,
      columns: [{ key: "id", label: "Reference" }, ...cols.map((f) => ({ key: camel(f.label), label: f.label }))],
      rows,
    },
  };
}
