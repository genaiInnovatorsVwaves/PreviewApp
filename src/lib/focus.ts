import type { AppData } from "../data/types";
import { areasFor, ctasFor, opaPoliciesFor, plural, schedulersFor, slasFor } from "./studioData";
import { calculationsFor } from "./studioDetail";

/**
 * The Create stage's focus: one process, one role or one record type. Choosing one narrows
 * every section to what belongs to it, using only links the project's data really holds:
 * who acts in a process, who is told, which records a process names, and what each role may do.
 */
export type Focus = { kind: "process"; index: number } | { kind: "role"; name: string } | { kind: "record"; name: string };

export interface Scope {
  focus: Focus;
  /** "Monthly billing run", "Billing Analyst", "Invoice". */
  label: string;
  /** "Process", "Role", "Record". */
  kind: string;
  /** Indexes into createData.workflows. */
  processes: Set<number>;
  /** Role names. */
  roles: Set<string>;
  /** Record type names, singular, as in data.entities. */
  records: Set<string>;
  /** The same record types as lower-case plurals, the form sections and tables use. */
  tables: Set<string>;
  /** The record and role the running application should open on. */
  primaryRecord?: string;
  primaryRole?: string;
}

const lower = (s: string) => s.toLowerCase();
const prefix = (title: string) => title.split(":")[0];
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether a piece of text names a record type, singular or plural, as whole words. */
function names(text: string, record: string) {
  const one = esc(lower(record));
  const many = esc(lower(plural(record)));
  return new RegExp(`\\b(${one}|${many})\\b`).test(text);
}

function processText(d: AppData, i: number) {
  const w = d.createData.workflows[i];
  return lower(`${w.title} ${w.description} ${w.trigger} ${w.steps.map((s) => s.label).join(" ")}`);
}

function rolesIn(d: AppData, i: number) {
  const w = d.createData.workflows[i];
  const known = new Set(d.createData.accessRoles.map((r) => r.name));
  return [...w.steps.map((s) => s.actor), ...(w.bpmn?.lanes ?? []), ...w.notifications.map((n) => n.recipient)].filter((a) => known.has(a));
}

/** Record types a role works on: those it can change or approve, or failing that, those it can see. */
function recordsOf(d: AppData, role: string) {
  const r = d.createData.accessRoles.find((x) => x.name === role);
  if (!r) return [];
  const works = r.permissions.filter((p) => p.create || p.update || p.approve || p.delete);
  const set = new Set((works.length ? works : r.permissions.filter((p) => p.read)).map((p) => lower(p.resource)));
  return d.entities.filter((e) => set.has(lower(plural(e.name)))).map((e) => e.name);
}

export function scopeFor(d: AppData, focus: Focus | null): Scope | null {
  if (!focus) return null;
  const wfs = d.createData.workflows;
  const roleNames = d.createData.accessRoles.map((r) => r.name);
  const make = (label: string, kind: string, processes: number[], roles: string[], records: string[], primaryRecord?: string, primaryRole?: string): Scope => ({
    focus,
    label,
    kind,
    processes: new Set(processes),
    roles: new Set(roles),
    records: new Set(records),
    tables: new Set(records.map((r) => lower(plural(r)))),
    primaryRecord: primaryRecord ?? records[0],
    primaryRole: primaryRole ?? roles[0],
  });

  if (focus.kind === "process") {
    const w = wfs[focus.index];
    if (!w) return null;
    const text = processText(d, focus.index);
    const records = d.entities.filter((e) => names(text, e.name)).map((e) => e.name);
    const inTitle = d.entities.find((e) => names(lower(w.title), e.name))?.name;
    return make(w.title, "Process", [focus.index], [...new Set(rolesIn(d, focus.index))], records, inTitle);
  }
  if (focus.kind === "role") {
    if (!roleNames.includes(focus.name)) return null;
    const processes = wfs.map((_, i) => i).filter((i) => rolesIn(d, i).includes(focus.name));
    // A role's records are the ones its processes name and it may see. A role outside every
    // process (a viewer, say) falls back to whatever its permissions cover.
    const r = d.createData.accessRoles.find((x) => x.name === focus.name)!;
    const sees = new Set(r.permissions.filter((p) => p.read || p.create || p.update || p.approve).map((p) => lower(p.resource)));
    const text = processes.map((i) => processText(d, i)).join(" ");
    const named = d.entities.filter((e) => sees.has(lower(plural(e.name))) && names(text, e.name)).map((e) => e.name);
    return make(focus.name, "Role", processes, [focus.name], named.length ? named : recordsOf(d, focus.name));
  }
  const e = d.entities.find((x) => x.name === focus.name);
  if (!e) return null;
  const processes = wfs.map((_, i) => i).filter((i) => names(processText(d, i), e.name));
  const roles = roleNames.filter((r) => recordsOf(d, r).includes(e.name));
  return make(e.name, "Record", processes, roles, [e.name]);
}

/** Per-section tests for "does this item belong to the focus". Index is the item's place in its full list. */
export function matchers(d: AppData, s: Scope) {
  const wfs = d.createData.workflows;
  const prefixes = new Set([...s.processes].map((i) => lower(prefix(wfs[i].title))));
  const records = [...s.records];
  const group = (label: string) => lower(label.split(":")[0]);
  return {
    workflow: (_: unknown, i: number) => s.processes.has(i),
    cta: (c: { module: string }) => s.tables.has(lower(c.module)) || prefixes.has(lower(c.module)),
    agent: (a: { trigger: string }) => records.some((r) => names(lower(a.trigger), r)),
    area: (a: { profiles: string[] }) => a.profiles.some((p) => s.roles.has(p)),
    rule: (r: { entity: string }) => s.tables.has(lower(r.entity)) || s.records.has(r.entity),
    scheduler: (j: { name: string }, i: number) => (i < wfs.length ? s.processes.has(i) : s.tables.has(group(j.name))),
    formula: (f: { variables: string[] }) => f.variables.some((v) => s.tables.has(group(v)) || records.some((r) => lower(r) === group(v))),
    notification: (n: { process: number; recipient: string }) => s.processes.has(n.process) && (s.focus.kind !== "role" || n.recipient === s.focus.name),
    sla: (_: unknown, i: number) => s.processes.has(i),
    policy: (_: unknown, i: number) => s.roles.has(d.createData.accessRoles[i]?.name),
    table: (t: { name: string }) => s.tables.has(lower(t.name)),
  };
}

/** Every notification, with the process it belongs to. */
export function notificationsFor(d: AppData) {
  return d.createData.workflows.flatMap((w, process) => w.notifications.map((n) => ({ ...n, workflow: w.title, process })));
}

/** How many items each section holds for the focus. Sections that cannot be narrowed are left out. */
export function countsFor(d: AppData, s: Scope): Record<string, number> {
  const m = matchers(d, s);
  const n = <T,>(items: T[], test: (t: T, i: number) => boolean) => items.filter(test).length;
  return {
    "data-model": n(d.createData.dataModel.tables, m.table),
    workflows: s.processes.size,
    ctas: n(ctasFor(d), m.cta),
    "ai-agent": n(d.createData.aiAgents, m.agent),
    aoa: n(areasFor(d), m.area),
    rules: n(d.createData.businessRules, m.rule),
    schedulers: n(schedulersFor(d), m.scheduler),
    formula: n(calculationsFor(d), m.formula),
    notifications: n(notificationsFor(d), m.notification),
    sla: n(slasFor(d), m.sla),
    opa: n(opaPoliciesFor(d), m.policy),
  };
}

export interface FocusChoice {
  focus: Focus;
  label: string;
  /** A few words under the name: how much it involves. */
  note: string;
}

export function choicesFor(d: AppData): { processes: FocusChoice[]; roles: FocusChoice[]; records: FocusChoice[] } {
  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  return {
    processes: d.createData.workflows.map((w, index) => ({ focus: { kind: "process", index }, label: w.title, note: `${count(w.steps.length, "step")}, ${count(new Set(rolesIn(d, index)).size, "role")}` })),
    roles: d.createData.accessRoles.map((r) => {
      const n = d.createData.workflows.filter((_, i) => rolesIn(d, i).includes(r.name)).length;
      return { focus: { kind: "role", name: r.name }, label: r.name, note: n ? `Takes part in ${count(n, "process", "processes")}` : "Views records only" };
    }),
    records: d.entities.map((e) => {
      const n = d.createData.workflows.filter((_, i) => names(processText(d, i), e.name)).length;
      return { focus: { kind: "record", name: e.name }, label: e.name, note: n ? `Used in ${count(n, "process", "processes")}` : "Reference data" };
    }),
  };
}

export interface TrailStop {
  label: string;
  note?: string;
  /** Set when choosing the stop should move the focus there. */
  focus?: Focus;
}

/**
 * The line drawn beside the focus: the processes a role takes part in, or the states a record
 * moves through.
 */
export function trailFor(d: AppData, s: Scope): { title: string; linked: boolean; stops: TrailStop[] } {
  const wfs = d.createData.workflows;
  // A process has no trail: the line beside it stays a plain sentence.
  if (s.focus.kind === "process") return { title: "", linked: false, stops: [] };
  const processStops = () => [...s.processes].map((i): TrailStop => ({ label: prefix(wfs[i].title), focus: { kind: "process", index: i } }));
  if (s.focus.kind === "role") return { title: "Takes part in", linked: false, stops: processStops() };
  const e = d.entities.find((x) => x.name === s.label);
  const states: string[] = [];
  for (const t of e?.lifecycle ?? []) for (const st of [t.from, t.to]) if (!states.includes(st)) states.push(st);
  if (states.length > 1) return { title: "Lifecycle", linked: true, stops: states.map((label) => ({ label })) };
  return { title: "Used in", linked: false, stops: processStops() };
}
