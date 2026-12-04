/**
 * A blueprint is the compact, domain-level description of an application: what it stores, how each
 * record moves through its lifecycle, who uses it, what was wrong before and what it delivers.
 * `expandBlueprint` turns one into the full AppData the studio renders.
 */

export type BpFieldType = "text" | "long" | "num" | "money" | "pct" | "date" | "datetime" | "bool" | "enum" | "ref";

export interface BpField {
  label: string;
  type: BpFieldType;
  options?: string[];
  /** Entity name, for type "ref". */
  ref?: string;
}

export interface BpEntity {
  name: string;
  plural: string;
  about: string;
  fields: BpField[];
  /** Main lifecycle in order. */
  states: string[];
  /** Terminal states reachable from any point (Cancelled, Rejected …). */
  exits: string[];
  /** Realistic names for sample records. */
  samples: string[];
  /** Hand-written records: one array per record, values in field order, then the status. */
  rows?: string[][];
}

export type RoleLevel = "operator" | "approver" | "viewer" | "admin";

export interface BpRole {
  name: string;
  does: string;
  level: RoleLevel;
}

export interface Blueprint {
  /** Short noun phrase: "field service", "billing and revenue". */
  domain: string;
  entities: BpEntity[];
  roles: BpRole[];
  problems: { title: string; detail: string }[];
  outcomes: string[];
  integrations: { name: string; what: string; direction: "Bidirectional" | "Inbound" | "Outbound" }[];
  agents: { name: string; does: string; on: string }[];
  /** Tools the team used before. */
  tools: string[];
  metric: { name: string; unit: string };
  /** Hand-written conversation; generated when absent. */
  chat?: { role: "user" | "ai"; text: string }[];
  /** Hand-written business rules, placed ahead of the generated ones. */
  rules?: { name: string; entity: string; description: string; trigger: string; condition: string; enforcement: string; severity: "Critical" | "High" | "Medium" | "Low" }[];
  /** One-line purpose shown under the title; defaults to the first sentence of the description. */
  tagline?: string;
  /** Hand-written gaps with their evidence and measures. */
  gaps?: import("../types").GapItem[];
  /** Hand-written workflows with their BPMN diagrams; generated from the lifecycles when absent. */
  workflows?: import("../types").WorkflowItem[];
}

/** Attaches hand-written records to an entity. */
export function withRows(e: BpEntity, rows: string[][]): BpEntity {
  return { ...e, rows };
}

export function pluralize(name: string): string {
  if (/(s|x|ch|sh)$/i.test(name)) return `${name}es`;
  if (/[^aeiou]y$/i.test(name)) return `${name.slice(0, -1)}ies`;
  return `${name}s`;
}

const TYPE_WORDS: Record<string, BpFieldType> = { num: "num", money: "money", pct: "pct", date: "date", datetime: "datetime", bool: "bool", long: "long", text: "text" };

/**
 * Entity shorthand.
 *   E("Work order", "A job assigned to a technician",
 *     "title, priority:Low/Medium/High, due:date, site>Site, cost:money",
 *     "Draft>Scheduled>In progress>Completed|Cancelled", "Fibre repair at Elm St; …")
 * A name may carry its plural as "Query/Queries".
 */
export function E(nameSpec: string, about: string, fieldSpec: string, stateSpec = "", sampleSpec = ""): BpEntity {
  const [name, pluralGiven] = nameSpec.split("/");
  const fields = fieldSpec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s): BpField => {
      if (s.includes(">")) {
        const [label, ref] = s.split(">");
        return { label: label.trim(), type: "ref", ref: ref.trim() };
      }
      const [label, t] = s.split(":");
      if (!t) return { label: label.trim(), type: "text" };
      if (TYPE_WORDS[t.trim()]) return { label: label.trim(), type: TYPE_WORDS[t.trim()] };
      return { label: label.trim(), type: "enum", options: t.split("/").map((o) => o.trim()) };
    });
  const [main, exitPart] = stateSpec.split("|");
  return {
    name,
    plural: pluralGiven ?? pluralize(name),
    about,
    fields,
    states: main ? main.split(">").map((s) => s.trim()) : [],
    exits: exitPart ? exitPart.split("/").map((s) => s.trim()) : [],
    samples: sampleSpec ? sampleSpec.split(";").map((s) => s.trim()) : [],
  };
}

export const R = (name: string, level: RoleLevel, does: string): BpRole => ({ name, level, does });
export const P = (title: string, detail: string) => ({ title, detail });
export const I = (name: string, what: string, direction: "Bidirectional" | "Inbound" | "Outbound" = "Bidirectional") => ({ name, what, direction });
export const A = (name: string, on: string, does: string) => ({ name, on, does });
