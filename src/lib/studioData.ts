import type { AppData, Entity } from "../data/types";

/**
 * Derives the live Create-stage artefacts that the demo data has no direct field for (CTAs,
 * access board, area of authority, schedulers, formulas, SLA templates, OPA policies,
 * connectors) from each app's own entities, workflows, roles and endpoints — deterministic,
 * so every visit shows the same, internally consistent configuration.
 */

const pascal = (s: string) => s.replace(/(^|[^a-zA-Z0-9])([a-zA-Z0-9])/g, (_, __, c: string) => c.toUpperCase()).replace(/[^a-zA-Z0-9]/g, "");
const snake = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const plural = (s: string) => (/s$/i.test(s) ? s : /y$/i.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`);

export interface Cta {
  title: string;
  description: string;
  module: string;
  kind: "Create" | "Board" | "Detail" | "Action" | "Wizard";
  approved: boolean;
  screens: string[];
  api: string;
  /** The record type it works on, for record actions. */
  entity?: string;
  /** For a status change: the move it makes and when it is allowed. */
  move?: { from: string; to: string; condition: string };
  /** For a step done inside a process: the workflow and who does it. */
  workflow?: string;
  actor?: string;
}

/** Lowercases the first letter unless the text starts with a role's name. */
function lcText(d: AppData, s: string): string {
  const roles = [...(d.preview?.roles.map((r) => r.name) ?? []), ...d.createData.accessRoles.map((r) => r.name)];
  return roles.some((r) => s.toLowerCase().startsWith(r.toLowerCase())) ? s.charAt(0).toUpperCase() + s.slice(1) : lc(s);
}

export function ctasFor(d: AppData): Cta[] {
  const out: Cta[] = [];
  const base = new URL(d.createData.apiBaseUrl).pathname;
  for (const e of d.entities) {
    const mod = plural(e.name);
    const path = `${base}/${snake(plural(e.name)).replace(/_/g, "-")}`;
    // Audit, log and delivery records are written by the system alone, so nobody is offered "Add new" on them.
    if (!/audit|log entr|deliver|status change|history/i.test(e.name)) out.push({
      title: `${mod}: Add new`,
      description: `Lets authorised users add a new ${lc(e.name)}, with field-level feedback when a required value is missing or a rule is not met.`,
      module: mod,
      kind: "Create",
      approved: true,
      screens: [`${mod} list`, `New ${e.name} form`],
      api: `POST ${path}`,
      entity: e.name,
    });
    out.push({
      title: `${mod}: Board with filters and saved views`,
      description: `Gives users one view of every ${lc(e.name)} they can see, with search, status filters, saved views and export.`,
      module: mod,
      kind: "Board",
      approved: true,
      screens: [`${mod} board`],
      api: `GET ${path}`,
      entity: e.name,
    });
    if (e.lifecycle?.length) {
      for (const t of e.lifecycle.slice(0, 3)) {
        out.push({
          title: `${mod}: Move from ${t.from} to ${t.to}`,
          description: `Moves ${/^[aeiou]/i.test(e.name) ? "an" : "a"} ${lc(e.name)} to ${t.to} when ${lcText(d, t.condition.replace(/\.$/, ""))}; the change is audited.`,
          module: mod,
          kind: "Action",
          approved: out.length % 4 !== 0,
          screens: [`${e.name} detail`],
          api: `PATCH ${path}/{id}/status`,
          entity: e.name,
          move: { from: t.from, to: t.to, condition: t.condition },
        });
      }
    }
  }
  for (const w of d.createData.workflows) {
    const human = w.steps.filter((s) => s.type === "process" && s.actor !== "System");
    for (const s of human.slice(0, 2)) {
      out.push({
        title: `${w.title.split(":")[0]}: ${s.label}`,
        description: `${s.actor} completes “${s.label}” as part of ${w.title}. ${w.description}`,
        module: w.title.split(":")[0],
        kind: "Wizard",
        approved: true,
        screens: [`${w.title} task`],
        api: `POST ${base}/workflows/${snake(w.title).replace(/_/g, "-")}/tasks/{taskId}/complete`,
        workflow: w.title,
        actor: s.actor,
      });
    }
  }
  return out;
}

export interface AccessBoard {
  users: { name: string; login: string }[];
  profiles: { name: string; code: string }[];
  groups: string[];
  uiPermissions: { module: string; action: string }[];
  apis: { method: string; path: string }[];
  totals: { users: number; profiles: number; groups: number; ui: number; apis: number };
}

const PEOPLE = ["Ananya Rao", "Daniel Okafor", "Mei Tanaka", "Lucas Ferreira", "Priya Nair", "Tomás Herrera", "Sara Lindqvist", "Omar Haddad", "Grace Mbeki", "Viktor Novák", "Leila Farouk", "James Whitfield", "Hannah Schmidt", "Rahul Verma", "Chloé Martin", "Kwame Asante", "Elena Rossi", "Arjun Mehta", "Ingrid Dahl", "Marcus Bell", "Yuki Sato", "Fatima Zahra", "Diego Alvarez", "Nora Byrne"];
/** Where an application's list of people starts, so each application has its own team. */
const peopleFrom = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 5) % PEOPLE.length;

export function accessFor(d: AppData): AccessBoard {
  const roles = d.createData.accessRoles;
  const users = roles.flatMap((r, i) => [0, 1].map((k) => ({ name: PEOPLE[(peopleFrom(d.id) + i * 2 + k) % PEOPLE.length], login: r.name })));
  const resources = [...new Set(roles.flatMap((r) => r.permissions.map((p) => p.resource)))];
  // Only rights some profile actually holds: a record with no approval step has no "approve" group.
  const held = (r: string, k: "view" | "work" | "approve") =>
    roles.some((x) => x.permissions.some((p) => p.resource === r && (k === "view" ? p.read : k === "work" ? p.create || p.update || p.delete : p.approve)));
  const LEVELS = [["view", "view", "View"], ["work", "work on", "Create and edit"], ["approve", "approve", "Other actions"]] as const;
  const groups = [...resources.flatMap((r) => LEVELS.filter(([k]) => held(r, k)).map(([, g]) => `${r}: ${g}`)), "Full administration", "Read only"];
  const ui = resources.flatMap((r) => LEVELS.filter(([k]) => held(r, k)).map(([, , a]) => ({ module: r, action: a })));
  const apis = d.createData.endpoints.map((e) => ({ method: e.summary, path: e.tag }));
  return {
    users,
    profiles: roles.map((r) => ({ name: r.name, code: r.scope })),
    groups,
    uiPermissions: ui,
    apis,
    totals: { users: users.length * 4 + 2, profiles: roles.length, groups: groups.length, ui: ui.length, apis: apis.length },
  };
}

export interface AuthorityArea {
  name: string;
  description: string;
  active: boolean;
  /** Plain-language data restriction, or null when the role sees everything. */
  rule: string | null;
  profiles: string[];
  users: number;
  modules: string[];
}

export function areasFor(d: AppData): AuthorityArea[] {
  return d.createData.accessRoles.map((r, i) => {
    const modules = r.permissions.filter((p) => p.read).map((p) => p.resource);
    const scoped = /region|own|assigned|team|site|department|program|portfolio/i.exec(r.scope);
    return {
      name: `${r.name} authority`,
      description: r.scope,
      active: true,
      rule: scoped ? `Only records in the user's own ${scoped[0].toLowerCase() === "own" || scoped[0].toLowerCase() === "assigned" ? "assignments" : scoped[0].toLowerCase()}` : i === 0 ? null : "Only records the user owns",
      profiles: [r.name],
      users: 2 + ((i * 3) % 7),
      modules,
    };
  });
}

export interface Scheduler {
  name: string;
  /** What the job does, in a sentence. */
  does: string;
  /** "Every 15 minutes", "Every night at 02:00". */
  frequency: string;
  timeZone: string;
  lastRun: string;
  notify: { channel: string; condition: string; recipients: string[] } | null;
}

export function schedulersFor(d: AppData): Scheduler[] {
  const lists = d.createData.endpoints.filter((e) => e.method === "GET" && !e.path.includes("{"));
  const out: Scheduler[] = d.createData.workflows.map((w, i) => ({
    name: `${w.title.split(":")[0]}: overdue check`,
    does: `Looks for items in this process that have waited longer than ${w.sla && w.sla !== "TBD" ? w.sla : "the target time"} and raises them.`,
    frequency: "Every 15 minutes",
    timeZone: "UTC",
    lastRun: `${3 + ((i * 4) % 11)} minutes ago, no issues`,
    notify: { channel: w.notifications[0]?.channel ?? "Email", condition: "When overdue items are found", recipients: [w.notifications[0]?.recipient ?? d.createData.accessRoles[0]?.name ?? "Owner", w.notifications[1]?.recipient ?? "Operations lead"] },
  }));
  lists.slice(0, 3).forEach((g, i) =>
    out.push({
      name: `${g.tag}: ${["nightly snapshot", "daily summary", "weekly report"][i]}`,
      does: `Saves a dated copy of ${g.tag.toLowerCase()} for trend reporting and audit.`,
      frequency: ["Every night at 02:00", "Every day at 01:30", "Every Monday at 06:00"][i],
      timeZone: "UTC",
      lastRun: ["Last night, completed", "Today, completed", "Monday, completed"][i],
      notify: null,
    }),
  );
  return out;
}

export interface Formula {
  name: string;
  category: "Aggregation" | "Calculation" | "Date" | "Condition";
  description: string;
  expression: string;
  variables: string[];
}

function numericFields(e: Entity) {
  return e.fields.filter((f) => /decimal|money|amount|currency|integer|int|number|percent|cost|price|count/i.test(`${f.type} ${f.name}`) && !f.modifiers.some((m) => /pk|fk/i.test(m)) && !/id$/i.test(f.name));
}

export function formulasFor(d: AppData): Formula[] {
  const out: Formula[] = [];
  for (const e of d.entities) {
    for (const f of numericFields(e).slice(0, 2)) {
      out.push({
        name: `Total ${f.name.toLowerCase()} by ${e.name.toLowerCase()} status`,
        category: "Aggregation",
        description: `Adds up ${f.name.toLowerCase()} across ${plural(e.name).toLowerCase()}, grouped by status, for dashboards and reports.`,
        expression: `Sum of ${f.name}, for each Status`,
        variables: [`${e.name}: ${f.name}`, `${e.name}: Status`],
      });
    }
    out.push({
      name: `${e.name} age in days`,
      category: "Date",
      description: `Days since the ${lc(e.name)} was created. Drives the ageing badges and overdue colouring.`,
      expression: `Today minus Created date, in whole days`,
      variables: [`${e.name}: Created date`],
    });
  }
  for (const r of d.createData.businessRules.slice(0, 3)) {
    out.push({
      name: `${r.name}: flag`,
      category: "Condition",
      description: `Shown on the record so users can see when this rule applies.`,
      expression: `Yes when ${lc(r.condition.replace(/\.$/, ""))}; otherwise No`,
      variables: [`${r.entity}: Status`],
    });
  }
  return out;
}

export interface SlaTemplate {
  name: string;
  entity: string;
  measure: string;
  status: "Active" | "Inactive";
  severity: "Critical" | "High" | "Medium" | "Low";
  start: string;
  stop: string;
  levels: { after: string; channel: "Email" | "Service desk ticket"; when: string; to: string[] }[];
}

/** The record a process works on: named in its title ("Bid lifecycle"), its first step, or its description. */
export function entityOfWorkflow(d: AppData, w: AppData["createData"]["workflows"][number]): string {
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The record named in the head of the title: "Invoice dispute to resolution" is about the dispute,
  // so the record named last in the head wins; "Overdue account" finds "Customer account" by its last word.
  const head = w.title.split(":")[0].split(/ to | from | and | with /i)[0];
  const at = (t: string, name: string) => t.search(new RegExp(`\\b${esc(name)}s?\\b`, "i"));
  // History and approval tables are never what a process is about.
  const records = d.entities.filter((e) => !/ (status change|approval|attachment|comment|change record)$/i.test(e.name));
  const exact = (t: string) =>
    records
      .map((e) => ({ e, i: at(t, e.name) }))
      .filter((x) => x.i >= 0)
      .sort((x, y) => y.i + y.e.name.length - (x.i + x.e.name.length) || y.e.name.length - x.e.name.length)[0]?.e.name;
  const GENERIC = /^(check|record|item|run|line|step|task|type|rule|result)$/i;
  const byWord = (t: string, pos: 0 | -1) =>
    records.find((e) => { const w = e.name.split(" ").slice(pos)[0]; return w.length > 3 && !GENERIC.test(w) && at(t, w) >= 0; })?.name;
  return exact(head) ?? byWord(head, -1) ?? exact(w.title) ?? byWord(head, 0) ?? exact(w.trigger ?? "") ?? exact(w.steps[0]?.label ?? "") ?? exact(w.description) ?? d.entities[0]?.name ?? "Record";
}

export function slasFor(d: AppData): SlaTemplate[] {
  const sevMap = ["High", "Medium", "Critical", "Low"] as const;
  return d.createData.workflows.map((w, i) => {
    const owner = w.notifications[0]?.recipient ?? "Owner";
    const mgr = w.notifications[1]?.recipient ?? d.createData.accessRoles[1]?.name ?? "Manager";
    const first = w.steps[0]?.label ?? "Started";
    const end = [...w.steps].reverse().find((s) => s.type === "end")?.label ?? "Completed";
    return {
      name: `${w.title.split(":")[0]}: service target`,
      entity: entityOfWorkflow(d, w),
      measure: w.sla && w.sla !== "TBD" ? w.sla : "48 business hours",
      status: "Active",
      severity: sevMap[i % sevMap.length],
      start: first,
      stop: end,
      levels: [
        { after: "75% of target", channel: "Email", when: "Not completed at 75% of the target time", to: [owner] },
        { after: "100% of target", channel: "Email", when: "Target time missed", to: [owner, mgr] },
        { after: "24 hours over target", channel: "Service desk ticket", when: "Still open 24 hours after the target was missed", to: ["Service desk"] },
      ],
    };
  });
}

export interface AccessPolicy {
  name: string;
  description: string;
  /** One sentence per record type: what the role may do with it. */
  statements: { resource: string; allowed: string[]; denied: string[] }[];
}

const ACTION_WORD = { create: "create", read: "view", update: "edit", delete: "delete", approve: "approve" } as const;

export function opaPoliciesFor(d: AppData): AccessPolicy[] {
  return d.createData.accessRoles.map((r) => ({
    name: `${r.name}: access policy`,
    description: `${r.description}. Applies to: ${r.scope.charAt(0).toLowerCase()}${r.scope.slice(1)}.`,
    statements: r.permissions.map((p) => {
      const keys = ["read", "create", "update", "delete", "approve"] as const;
      return { resource: p.resource, allowed: keys.filter((k) => p[k]).map((k) => ACTION_WORD[k]), denied: keys.filter((k) => !p[k]).map((k) => ACTION_WORD[k]) };
    }),
  }));
}

export function connectorsFor(d: AppData) {
  const fromArch = d.architecture.sections.flatMap((s) => s.integrations ?? []);
  const all = [...fromArch, ...d.operateData.integrations];
  const seen = new Set<string>();
  return all.filter((c) => (seen.has(c.name) ? false : (seen.add(c.name), true)));
}
