import type { AppData, BusinessRule, PreviewRecordType } from "../data/types";
import { areasFor, type AuthorityArea, type Scheduler } from "./studioData";

/**
 * The detail behind five Create-stage tabs: area of authority, business rules, scheduled jobs,
 * calculations and security policies. Everything is worked out from the application's own roles,
 * permissions, records, endpoints and workflows, so each tab agrees with the others: the approval
 * limit shown on an area is the one written into its Rego policy, a scheduled job calls the
 * application's real endpoints, and a calculation's example is computed from the sample records.
 */

const snake = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const kebab = (s: string) => snake(s).replace(/_/g, "-");
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const money = (v: string) => Number((v ?? "").replace(/[^0-9.-]/g, "")) || 0;
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

type Role = AppData["createData"]["accessRoles"][number];
const levelOf = (d: AppData, r: Role) => d.preview?.roles.find((x) => x.name === r.name)?.level ?? (r.permissions.some((p) => p.approve) ? "approver" : "operator");
const mainType = (d: AppData): PreviewRecordType | undefined => d.preview?.types[0];
const typeFor = (d: AppData, name: string) => d.preview?.types.find((t) => t.name.toLowerCase() === name.toLowerCase() || t.plural.toLowerCase() === name.toLowerCase());

// ---------------------------------------------------------------- Area of authority

export interface AreaDetail {
  role: string;
  level: string;
  /** One row per record type: what the area allows. */
  matrix: { resource: string; view: boolean; create: boolean; edit: boolean; remove: boolean; approve: boolean }[];
  /** The row filter, in words and as the expression the service applies. */
  filter: { words: string; expression: string };
  approvalLimit?: { amount: number; field: string; record: string; above: string };
  masked: string[];
  delegation: string;
  session: string;
  review: string;
  people: string[];
}

const PEOPLE = ["Ananya Rao", "Daniel Okafor", "Mei Tanaka", "Lucas Ferreira", "Priya Nair", "Tomás Herrera", "Sara Lindqvist", "Omar Haddad", "Grace Mbeki", "Viktor Novák", "Leila Farouk", "James Whitfield", "Hannah Schmidt", "Rahul Verma", "Chloé Martin", "Kwame Asante", "Elena Rossi", "Arjun Mehta", "Ingrid Dahl", "Marcus Bell", "Yuki Sato", "Fatima Zahra", "Diego Alvarez", "Nora Byrne"];
/** Where an application's list of people starts, so each application has its own team. */
const peopleFrom = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 5) % PEOPLE.length;
const LIMITS = [50_000, 250_000, 1_000_000];
const an = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;

/** The most a role may approve on the main record, when it approves and the record carries an amount. */
export function approvalLimitFor(d: AppData, i: number): AreaDetail["approvalLimit"] {
  const roles = d.createData.accessRoles;
  const r = roles[i];
  const main = mainType(d);
  const amount = main?.fields.find((f) => f.kind === "money");
  if (!r || !main || !amount || levelOf(d, r) !== "approver") return undefined;
  // The first approver listed is the senior one: the highest limit, with a second approval above it.
  // Every other approver has a lower limit and hands larger amounts to the senior approver.
  const approvers = roles.filter((x) => levelOf(d, x) === "approver");
  const rank = approvers.findIndex((x) => x.name === r.name);
  const sponsor = roles.find((x) => levelOf(d, x) === "viewer")?.name;
  return rank === 0
    ? { amount: LIMITS[2], field: amount.label, record: main.name, above: sponsor ? `a second approval by the ${sponsor}` : "a second approval by the executive sponsor" }
    : { amount: LIMITS[1], field: amount.label, record: main.name, above: `the ${approvers[0].name}` };
}

function filterFor(scope: string, rule: string | null): AreaDetail["filter"] {
  if (!rule) return { words: "Sees every record. No row filter applies.", expression: "true" };
  const s = scope.toLowerCase();
  if (/region/.test(s)) return { words: "Only records in the regions the user is assigned to.", expression: "record.region IN user.regions" };
  if (/team/.test(s)) return { words: "Only records owned by the user's teams.", expression: "record.team_id IN user.team_ids" };
  if (/site/.test(s)) return { words: "Only records at the user's sites.", expression: "record.site_id IN user.site_ids" };
  if (/department/.test(s)) return { words: "Only records in the user's department.", expression: "record.department = user.department" };
  if (/area|portfolio|program/.test(s)) return { words: "Only records in the user's area, plus anything sent to them for approval.", expression: "record.area_id IN user.area_ids OR record.pending_approver = user.id" };
  return { words: "Only records the user owns or is assigned to.", expression: "record.owner_id = user.id OR record.assignee_id = user.id" };
}

export function areaDetailFor(d: AppData, area: AuthorityArea, i: number): AreaDetail {
  const r = d.createData.accessRoles[i];
  const level = levelOf(d, r);
  const sensitive = (d.preview?.types ?? []).flatMap((t) => t.fields.filter((f) => /email|phone|contact|bank|salary|address|tax|national|date of birth|card/i.test(f.label)).map((f) => `${t.name}: ${f.label}`));
  const moneyFields = (d.preview?.types ?? []).slice(0, 3).flatMap((t) => t.fields.filter((f) => f.kind === "money").map((f) => `${t.name}: ${f.label}`));
  return {
    role: r.name,
    level,
    matrix: r.permissions.map((p) => ({ resource: p.resource, view: p.read, create: p.create, edit: p.update, remove: p.delete, approve: p.approve })),
    filter: filterFor(r.scope, area.rule),
    approvalLimit: approvalLimitFor(d, i),
    masked: level === "admin" ? [] : level === "viewer" ? [...sensitive, ...moneyFields].slice(0, 6) : sensitive.slice(0, 4),
    delegation:
      level === "approver"
        ? "May delegate approvals to another approver for up to 14 days. Both names are recorded on every decision made under the delegation."
        : level === "admin"
          ? "Cannot delegate. Administrative changes need a second administrator to confirm."
          : "Cannot delegate. Work is handed over by reassigning the record.",
    session: level === "admin" ? "Single sign-on with a second factor. Signs in again before every administrative change; session ends after 15 minutes idle." : "Single sign-on with a second factor. Session ends after 30 minutes idle.",
    review: level === "admin" || level === "approver" ? "Reviewed every 90 days by the application owner. Access not confirmed is removed." : "Reviewed every 180 days by the user's manager. Removed automatically when the person leaves.",
    people: [0, 1, 2].slice(0, Math.min(3, area.users)).map((k) => PEOPLE[(peopleFrom(d.id) + i * 2 + k) % PEOPLE.length]),
  };
}

// ---------------------------------------------------------------- Business rules

export interface RuleDetail {
  id: string;
  category: "Validation" | "Approval" | "Compliance" | "Calculation" | "Escalation";
  /** What the rule does when its condition holds: stop the change, send it for approval, set a value, tell someone, or warn. */
  effect: "block" | "route" | "apply" | "notify" | "warn";
  /** The heading for the outcome line: "On fail" only for rules that stop something. */
  resultLabel: string;
  events: string[];
  stage: string;
  outcome: string;
  message: string;
  override: string;
  priority: number;
  fields: string[];
  workflows: string[];
  owner: string;
  version: string;
  tests: { name: string; given: string; expect: string; pass: boolean }[];
  dsl: string;
}

export function ruleDetailFor(d: AppData, r: BusinessRule, i: number): RuleDetail {
  const text = `${r.name} ${r.condition} ${r.enforcement} ${r.description}`;
  const enf = r.enforcement;
  const effect: RuleDetail["effect"] = /\b(blocks?|refuses?|rejects?|prevents?|cannot|not allowed|denied|returns? the|stops? (the|translation|posting))\b/i.test(enf)
    ? "block"
    : /\brout|approval task|second approver|sent for approval|\bapprov/i.test(enf) || (/\bholds?\b|keeps? .* (open|at)/i.test(enf) && /approv|limit|manager|credit|needs|evidence/i.test(`${r.name} ${enf}`))
      ? "route"
      : /^warns?\b/i.test(enf)
        ? "warn"
        : /^(notif|alerts?|tells?|raises?|reminds?|emails?|pages?|escalates?|sends?|informs?|requests?)\b/i.test(enf)
          ? "notify"
          : "apply";
  const baseCategory: RuleDetail["category"] = /approv|sign.?off|authoris/i.test(text)
    ? "Approval"
    : /notify|alert|escalat|raise|tell|told/i.test(text)
      ? "Escalation"
      : /calculat|total|sum|rate|interest|amount is|price/i.test(text)
        ? "Calculation"
        : /audit|retain|retention|freeze|frozen|record(ed)? (who|why)|segregat|regulat|policy/i.test(text)
          ? "Compliance"
          : "Validation";
  const category: RuleDetail["category"] =
    effect === "route"
      ? "Approval"
      : effect === "block"
        ? baseCategory === "Calculation" || (baseCategory === "Approval" && !/approv|sign.?off/i.test(r.name))
          ? "Validation"
          : baseCategory
        : effect === "apply" && (baseCategory === "Validation" || (baseCategory === "Approval" && !/approv/i.test(enf)))
          ? "Calculation"
          : baseCategory;
  const scheduled = /every|daily|hourly|nightly|weekly|minute|at \d/i.test(r.trigger);
  const events = scheduled
    ? [`Scheduled: ${lc(r.trigger)}`]
    : [/status|move|stage|approv|submit|close|releas|post/i.test(`${r.trigger} ${r.condition}`) ? "On status change" : "On create", /edit|chang|updat/i.test(r.trigger) || !/creat|new/i.test(r.trigger) ? "On update" : "On create"].filter((x, k, a) => a.indexOf(x) === k);
  const t = typeFor(d, r.entity) ?? mainType(d);
  const fields = t ? t.fields.filter((f) => new RegExp(`\\b${f.label.split(" ")[0]}`, "i").test(`${r.condition} ${r.enforcement}`)).map((f) => f.label).slice(0, 4) : [];
  const approver = d.createData.accessRoles.find((x) => levelOf(d, x) === "approver")?.name ?? "Approver";
  const owner = d.createData.accessRoles.find((x) => levelOf(d, x) === "admin")?.name ?? approver;
  const subjectName = lc(t?.name ?? r.entity);
  const outcome =
    effect === "block"
      ? { Critical: "Blocks the change and alerts the owner", High: "Blocks the change", Medium: "Blocks the change until it is corrected", Low: "Blocks the change" }[r.severity]
      : effect === "route"
        ? `The ${subjectName} waits for the decision; the person who submitted it sees who it is with and since when`
        : effect === "apply"
          ? `Applied automatically and shown on the ${subjectName}, with the rule that set it`
          : effect === "notify"
            ? "The people named are told once; nothing is held up"
            : "The change is saved with a warning, recorded on the record";
  const resultLabel = effect === "block" ? "ON FAIL" : effect === "warn" ? "ON WARN" : "RESULT";
  const override =
    effect === "block"
      ? { Critical: "No override. The data must be corrected.", High: `${approver}, with a written reason. The override is recorded and reported weekly.`, Medium: "The person making the change, with a reason.", Low: "The person making the change, with a reason." }[r.severity]
      : effect === "route"
        ? "Cannot be bypassed. An absent approver's work goes to their named delegate."
        : effect === "apply"
          ? `${owner} can change the result with a written reason; the change and reason are recorded.`
          : effect === "notify"
            ? "Not needed."
            : "The person making the change, with a reason.";
  const id = `BR-${String(i + 1).padStart(3, "0")}`;
  const priority = ({ Critical: 10, High: 20, Medium: 30, Low: 40 }[r.severity]) + (i % 10);
  const sentence = (x: string) => x.replace(/\.$/, "");
  const message =
    effect === "block"
      ? `${sentence(r.description.split(/(?<=\.)\s/)[0] || r.name)}. Correct it and try again.`
      : effect === "route"
        ? `Sent for approval. You can see who has it, and since when, on the ${subjectName}.`
        : effect === "warn"
          ? `${sentence(r.name)}. You can still save; the warning is recorded.`
          : "";
  const subject = t?.plural ?? r.entity;
  const workflows = d.createData.workflows.filter((w) => t && w.title.toLowerCase().includes(t.name.toLowerCase())).map((w) => w.title).slice(0, 2);
  const cond = lc(sentence(r.condition));
  const does = lc(sentence(r.enforcement));
  const tests =
    effect === "block"
      ? [
          { name: "Allowed case", given: `${an(subjectName)} where the condition does not hold`, expect: "Saved; no message", pass: true },
          { name: "Stopped case", given: `${an(subjectName)} where ${cond}`, expect: "Not saved; the person sees the rule's message", pass: true },
          ...(r.severity === "High" ? [{ name: "Override", given: `${approver} overrides with a reason`, expect: "Saved; the override and reason are recorded", pass: true }] : []),
        ]
      : effect === "route"
        ? [
            { name: "Within authority", given: `${an(subjectName)} where the condition does not hold`, expect: "Continues without an extra approval", pass: true },
            { name: "Sent for approval", given: `${an(subjectName)} where ${cond}`, expect: `${does}`, pass: true },
            { name: "Cannot self-approve", given: "the approver is the person who submitted it", expect: "Goes to the next approver instead", pass: true },
          ]
        : effect === "apply"
          ? [
              { name: "Rule applies", given: `${an(subjectName)} where ${cond}`, expect: `${does}; the rule is shown as the reason`, pass: true },
              { name: "Rule does not apply", given: `${an(subjectName)} where the condition does not hold`, expect: "The standard value is used; nothing else changes", pass: true },
            ]
          : effect === "notify"
            ? [
                { name: "Condition met", given: `${an(subjectName)} where ${cond}`, expect: `${does}, once`, pass: true },
                { name: "No repeat", given: "the same condition is still true on the next check", expect: "No second notice", pass: true },
              ]
            : [
                { name: "Warning shown", given: `${an(subjectName)} where ${cond}`, expect: "Saved with a warning, recorded on the record", pass: true },
                { name: "No warning", given: `${an(subjectName)} where the condition does not hold`, expect: "Saved; no message", pass: true },
              ];
  const pad = (k: string) => k.padEnd(11);
  const dsl = [
    `rule ${id} "${r.name}"`,
    `  ${pad("category")}${category.toLowerCase()}`,
    `  ${pad("applies to")}${subject}`,
    `  ${pad("evaluated")}${events.join(", ").toLowerCase()}${scheduled ? "" : ", before save"}`,
    `  ${pad("when")}${r.condition.replace(/\.$/, "")}`,
    `  ${pad("then")}${r.enforcement.replace(/\.$/, "")}`,
    `  ${pad(effect === "block" ? "on fail" : "result")}${outcome.toLowerCase()}${message ? `\n  ${pad("message")}"${message}"` : ""}`,
    `  ${pad("override")}${override.replace(/\.$/, "").toLowerCase()}`,
    `  ${pad("severity")}${r.severity.toLowerCase()}   priority ${priority}`,
    `  ${pad("audit")}every evaluation, outcome and override is logged`,
    `end`,
  ].join("\n");
  return { id, category, effect, resultLabel, events, stage: scheduled ? "On schedule" : "Before save, in the service", outcome, message, override, priority, fields, workflows, owner, version: `1.${(i % 4) + 1}`, tests, dsl };
}

// ---------------------------------------------------------------- Scheduled jobs

export interface JobDetail {
  cron: string;
  calls: { step: string; method: string; url: string; body?: string }[];
  auth: string;
  retry: string;
  timeout: string;
  concurrency: string;
  idempotency: string;
  onFailure: string;
  runs: { at: string; took: string; processed: number; result: "Succeeded" | "Retried" }[];
}

const CRON: [RegExp, string][] = [
  [/every 15 minutes/i, "*/15 * * * *"],
  [/every night at 02:00/i, "0 2 * * *"],
  [/every day at 01:30/i, "30 1 * * *"],
  [/every monday at 06:00/i, "0 6 * * 1"],
];

export function jobDetailFor(d: AppData, j: Scheduler, i: number): JobDetail {
  const base = d.createData.apiBaseUrl.replace(/\/$/, "");
  const lists = d.createData.endpoints.filter((e) => e.method === "GET" && !e.path.includes("{"));
  const subject = j.name.split(":")[0].toLowerCase();
  const list = lists.find((e) => subject.includes(e.tag.toLowerCase().replace(/s$/, "")) || e.tag.toLowerCase().includes(subject.split(" ")[0])) ?? lists[i % Math.max(1, lists.length)];
  const path = list?.path ?? "/records";
  const overdue = /overdue/i.test(j.name);
  const calls: JobDetail["calls"] = overdue
    ? [
        { step: "Find what has waited too long", method: "GET", url: `${base}${path}?status=open&waiting_longer_than=target&page_size=200` },
        {
          step: "Raise each one",
          method: "POST",
          url: `${base}/escalations`,
          body: JSON.stringify({ source: `job:${kebab(j.name)}`, records: "{{ previous.items[*].id }}", reason: "Target time passed", notify: [...new Set(j.notify?.recipients ?? [])] }, null, 2),
        },
      ]
    : [
        { step: "Read the records", method: "GET", url: `${base}${path}?updated_since={{ last_successful_run }}&page_size=500` },
        { step: "Save the dated copy", method: "POST", url: `${base}/reports/snapshots`, body: JSON.stringify({ dataset: kebab(list?.tag ?? "records"), as_of: "{{ run.started_at }}", rows: "{{ previous.items }}", retain_days: 400 }, null, 2) },
      ];
  const h = hash(j.name);
  const runs = Array.from({ length: 5 }, (_, k) => ({
    at: overdue ? `Today ${String(9 - Math.floor(k / 4)).padStart(2, "0")}:${String((45 - k * 15 + 60) % 60).padStart(2, "0")}` : ["Today 02:00", "Yesterday 02:00", "29 Nov 02:00", "28 Nov 02:00", "27 Nov 02:00"][k],
    took: `${1 + ((h >> k) % 7)}.${(h >> (k + 2)) % 10} s`,
    processed: overdue ? (h >> k) % 6 : 180 + ((h >> k) % 300),
    result: (k === 3 && h % 3 === 0 ? "Retried" : "Succeeded") as "Succeeded" | "Retried",
  }));
  return {
    cron: CRON.find(([re]) => re.test(j.frequency))?.[1] ?? "0 * * * *",
    calls,
    auth: "Service account svc-scheduler, OAuth 2.0 client credentials, scope jobs:run. It holds no user rights; every call is checked by the same policies as a person.",
    retry: "Up to 3 attempts, waiting 30 seconds, 2 minutes and 8 minutes. A 4xx response is not retried.",
    timeout: overdue ? "2 minutes per run" : "15 minutes per run",
    concurrency: "One run at a time. If the previous run is still going, this one is skipped and logged.",
    idempotency: `Each run sends Idempotency-Key: ${kebab(j.name)}-{{ run.scheduled_for }}, so a retried call never acts twice.`,
    onFailure: `After the last attempt fails, a ticket is raised for ${d.createData.accessRoles.find((x) => levelOf(d, x) === "admin")?.name ?? "the platform team"} and the job is marked failed on the operations dashboard.`,
    runs,
  };
}

// ---------------------------------------------------------------- Calculations

export interface Calc {
  name: string;
  category: "Aggregation" | "Calculation" | "Date" | "Condition";
  description: string;
  /** The rule in words. */
  expression: string;
  /** The formula as the application evaluates it. */
  formula: string;
  returns: string;
  refresh: string;
  example?: string;
  variables: string[];
}

const col = (label: string) => snake(label);
const tbl = (t: PreviewRecordType) => snake(t.plural);

/** Calculations worked out from the records: totals, ratios, ages and countdowns, each with a result from the sample data. */
export function calculationsFor(d: AppData): Calc[] {
  const out: Calc[] = [];
  const today = Date.parse("01 Dec 2026");
  for (const t of (d.preview?.types ?? []).slice(0, 6)) {
    const rows = t.rows;
    const amounts = t.fields.filter((f) => f.kind === "money");
    const amount = amounts[0];
    if (amount && t.states.length) {
      const by = [...t.states, ...t.exits].map((s) => ({ s, v: rows.filter((r) => r.status === s).reduce((n, r) => n + money(r.values[amount.label]), 0) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
      out.push({
        name: `Total ${amount.label} by ${t.name.toLowerCase()} status`,
        category: "Aggregation",
        description: `Adds up ${amount.label} across ${t.plural.toLowerCase()}, grouped by status, for the dashboard and reports.`,
        expression: `Sum of ${amount.label}, for each status`,
        formula: `SUM(${tbl(t)}.${col(amount.label)})\n  GROUP BY ${tbl(t)}.status\n  WHERE ${tbl(t)}.deleted_at IS NULL`,
        returns: "Money (USD), one value per status",
        refresh: `Recalculated whenever a ${t.name.toLowerCase()} is saved`,
        example: by.slice(0, 3).map((x) => `${x.s}: ${usd(x.v)}`).join(" · "),
        variables: [`${t.name}: ${amount.label}`, `${t.name}: Status`],
      });
    }
    if (amounts.length >= 2) {
      const [a, b] = [amounts[1], amounts[0]];
      const pairs = rows.map((r) => [money(r.values[a.label]), money(r.values[b.label])]).filter(([, y]) => y > 0);
      const avg = pairs.length ? (pairs.reduce((n, [x, y]) => n + x / y, 0) / pairs.length) * 100 : undefined;
      out.push({
        name: `${a.label.replace(/^./, (c) => c.toUpperCase())} as a share of ${b.label}`,
        category: "Calculation",
        description: `Shows ${a.label} against ${b.label} on each ${t.name.toLowerCase()}, as a percentage.`,
        expression: `${a.label} divided by ${b.label}, times 100, to one decimal place`,
        formula: `ROUND(\n  ${col(a.label)} / NULLIF(${col(b.label)}, 0) * 100,\n  1\n)`,
        returns: "Percentage, one decimal place; empty when the divisor is zero",
        refresh: `Recalculated when either amount changes`,
        example: avg !== undefined ? `Average across ${pairs.length} ${t.plural.toLowerCase()}: ${avg.toFixed(1)}%` : undefined,
        variables: [`${t.name}: ${a.label}`, `${t.name}: ${b.label}`],
      });
    }
    const due = t.fields.find((f) => f.kind === "date" && /due|commit|deadline|target|expir|renew|deliver|by\b|end/i.test(f.label));
    if (due) {
      const open = rows.filter((r) => r.status !== t.states[t.states.length - 1] && !t.exits.includes(r.status) && r.values[due.label]);
      const days = open.map((r) => Math.round((Date.parse(r.values[due.label]) - today) / 86_400_000)).filter((n) => !Number.isNaN(n));
      out.push({
        name: `Days until ${due.label}`,
        category: "Date",
        description: `Counts down to the ${due.label} on each open ${t.name.toLowerCase()}. Below zero means late; drives the late and due-soon colouring.`,
        expression: `${due.label} minus today, in whole days; empty once the ${t.name.toLowerCase()} is closed`,
        formula: `CASE\n  WHEN status IN (${[t.states[t.states.length - 1], ...t.exits].map((s) => `'${s}'`).join(", ")}) THEN NULL\n  ELSE DATE_DIFF('day', CURRENT_DATE, ${col(due.label)})\nEND`,
        returns: "Whole number of days; negative when late",
        refresh: "Recalculated every night at 00:05 and on every save",
        example: days.length ? `Soonest: ${Math.min(...days)} days · ${days.filter((n) => n < 0).length} late · ${days.filter((n) => n >= 0 && n <= 7).length} due within a week` : undefined,
        variables: [`${t.name}: ${due.label}`, `${t.name}: Status`],
      });
    }
    if (t.states.length) {
      out.push({
        name: `${t.name} age in days`,
        category: "Date",
        description: `Days since the ${t.name.toLowerCase()} was created. Drives the ageing badges and the overdue checks.`,
        expression: "Today minus the created date, in whole days",
        formula: `DATE_DIFF('day', ${tbl(t)}.created_at, CURRENT_DATE)`,
        returns: "Whole number of days",
        refresh: "Recalculated every night at 00:05",
        variables: [`${t.name}: Created date`],
      });
    }
    const pct = t.fields.find((f) => f.kind === "percent");
    if (pct && rows.length) {
      const vals = rows.map((r) => money(r.values[pct.label])).filter((v) => v > 0);
      if (vals.length) {
        const avg = vals.reduce((n, v) => n + v, 0) / vals.length;
        out.push({
          name: `Average ${pct.label} across ${t.plural.toLowerCase()}`,
          category: "Aggregation",
          description: `The mean ${pct.label} across every ${t.name.toLowerCase()}, with the ones below it listed for follow-up.`,
          expression: `Average of ${pct.label}; flag each one below the average`,
          formula: `AVG(${tbl(t)}.${col(pct.label)})\n-- flag per row:\n${col(pct.label)} < AVG(${col(pct.label)}) OVER ()`,
          returns: "Percentage, one decimal place",
          refresh: `Recalculated whenever a ${t.name.toLowerCase()} is saved`,
          example: `${avg.toFixed(1)}% · ${vals.filter((v) => v < avg).length} of ${vals.length} below average`,
          variables: [`${t.name}: ${pct.label}`],
        });
      }
    }
  }
  for (const r of d.createData.businessRules.slice(0, 3)) {
    const t = typeFor(d, r.entity);
    out.push({
      name: `${r.name}: flag`,
      category: "Condition",
      description: "Shown on the record so people can see when this rule applies, before they try to save.",
      expression: `Yes when ${lc(r.condition.replace(/\.$/, ""))}; otherwise No`,
      formula: `IF(\n  rule('${r.name}').applies(${t ? tbl(t) : snake(r.entity)}),\n  'Yes',\n  'No'\n)`,
      returns: "Yes or No",
      refresh: "Evaluated on every change to the fields the rule reads",
      variables: [`${r.entity}: Status`],
    });
  }
  return out;
}

// ---------------------------------------------------------------- Security policies as Rego

const ACTIONS = [
  ["read", "read"],
  ["create", "create"],
  ["update", "update"],
  ["delete", "delete"],
  ["approve", "approve"],
] as const;

export function regoFor(d: AppData, i: number): string {
  const r = d.createData.accessRoles[i];
  const area = filterFor(r.scope, areasFor(d)[i]?.rule ?? null);
  const limit = approvalLimitFor(d, i);
  const pkg = `codesingularity.${snake(d.title.split(/\s*[&(]/)[0])}.${snake(r.name)}`;
  const perms = r.permissions
    .map((p) => {
      const acts = ACTIONS.filter(([k]) => p[k]).map(([, a]) => `"${a}"`);
      return acts.length ? `\t"${snake(p.resource)}": {${acts.join(", ")}},` : null;
    })
    .filter(Boolean)
    .join("\n");
  const scopeRules =
    area.expression === "true"
      ? "in_scope := true"
      : area.expression
          .split(" OR ")
          .map((part) => {
            const m = part.match(/record\.(\w+)\s*(=|IN)\s*user\.(\w+)/);
            if (!m) return "in_scope := true";
            return m[2] === "IN" ? `in_scope if input.resource.${m[1]} in input.subject.${m[3]}` : `in_scope if input.resource.${m[1]} == input.subject.${m[3]}`;
          })
          .join("\n");
  const main = mainType(d);
  return `package ${pkg}

# ${r.name}: ${r.description}
# Scope: ${r.scope}
# Generated by Code Singularity from the access model. Evaluated by OPA at the
# API gateway and again inside each service before any record is read or changed.

import rego.v1

default allow := false

role := "${snake(r.name)}"

# What the role may do, per record type.
permissions := {
${perms}
}

allow if {
\trole in input.subject.roles
\tinput.action in permissions[input.resource.type]
\tin_scope
${limit ? "\tnot over_limit\n" : ""}}

# Row-level scope: ${area.words}
${scopeRules}
${
  limit
    ? `
# Approval limit on ${main?.plural.toLowerCase()}: up to ${usd(limit.amount)}; above that it goes to ${limit.above}.
approval_limit := ${limit.amount}

over_limit if {
\tinput.action == "approve"
\tinput.resource.type == "${snake(main!.plural)}"
\tinput.resource.${snake(limit.field)} > approval_limit
}
`
    : ""
}
# A reason for every refusal, returned to the caller and written to the audit log.
deny contains msg if {
\trole in input.subject.roles
\tnot input.action in permissions[input.resource.type]
\tmsg := sprintf("%s may not %s %s", [input.subject.name, input.action, input.resource.type])
}

deny contains msg if {
\trole in input.subject.roles
\tinput.action in permissions[input.resource.type]
\tnot in_scope
\tmsg := sprintf("%s is outside %s's scope", [input.resource.id, input.subject.name])
}
${
  limit
    ? `
deny contains msg if {
\tover_limit
\tmsg := sprintf("Approval of %v is above the %v limit; route to ${limit.above}", [input.resource.${snake(limit.field)}, approval_limit])
}
`
    : ""
}`;
}

/** A request the policy would see, and what it decides, for the role's first permitted record type. */
export function regoExampleFor(d: AppData, i: number): { input: string; decision: string } {
  const r = d.createData.accessRoles[i];
  const p = r.permissions.find((x) => x.update || x.approve) ?? r.permissions.find((x) => x.read) ?? r.permissions[0];
  const action = p?.approve ? "approve" : p?.update ? "update" : "read";
  const limit = approvalLimitFor(d, i);
  const main = mainType(d);
  const people = PEOPLE[(peopleFrom(d.id) + i * 2) % PEOPLE.length];
  const resource: Record<string, unknown> = { type: snake(p?.resource ?? "records"), id: `${(main?.rows[0]?.ref ?? "REC-2041").split("-")[0]}-2048`, owner_id: "u-1042", assignee_id: "u-1042", region: "north", team_id: "t-17", area_id: "a-3" };
  if (limit && action === "approve" && snake(p!.resource) === snake(main!.plural)) resource[snake(limit.field)] = Math.round(limit.amount * 0.6);
  const input = { subject: { id: "u-1042", name: people, roles: [snake(r.name)], regions: ["north"], team_ids: ["t-17"], area_ids: ["a-3"] }, action, resource };
  return { input: JSON.stringify({ input }, null, 2), decision: JSON.stringify({ allow: true, deny: [] }, null, 2) };
}

// ---------------------------------------------------------------- Integrations

export interface IntegrationDetail {
  protocol: string;
  endpoint: string;
  auth: string;
  sync: string;
  record: string;
  mapping: { ours: string; theirs: string; transform: string }[];
  sample: string;
  retries: string;
  deadLetter: string;
  limits: string;
  testing: string;
  health: { lastSync: string; messages: string; errors: string; latency: string };
}

const camel = (s: string) => snake(s).replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

export function integrationDetailFor(d: AppData, c: { name: string; description: string; direction: string }, i: number): IntegrationDetail {
  const text = `${c.name} ${c.description}`;
  const kind = /file|nightly|batch|csv|flat/i.test(text) ? "file" : /event|stream|alarm|alert|metric|telemetry|log|monitor/i.test(text) ? "event" : "rest";
  const slug = kebab(c.name);
  const types = d.preview?.types ?? [];
  // The record type the connection carries: named in the system's name first, then in what it carries.
  const GENERIC = /^(service|services|customer|customers|record|records|account|accounts|order|orders|item|items|status|level|lines?)$/i;
  const stem = (w: string) => w.toLowerCase().replace(/(ies|es|s)$/, "");
  const said = (where: string) => new Set(where.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3).map(stem));
  const inName = said(c.name);
  const inText = said(c.description);
  const score = (x: PreviewRecordType, k: number) => {
    const words = x.plural.split(/\s+/).filter((w) => w.length > 3).map((w) => ({ w: stem(w), generic: GENERIC.test(w) }));
    const all = words.length > 0 && words.every(({ w }) => inName.has(w) || inText.has(w));
    return words.reduce((n, { w, generic }) => n + (inName.has(w) ? (generic ? 1 : 4) : 0) + (inText.has(w) ? (generic ? 0.5 : 2) : 0), 0) + (all ? 3 : 0) + (k < 5 ? 0.5 : 0);
  };
  const best = types.map((x, k) => ({ x, v: score(x, k) })).sort((a, b) => b.v - a.v)[0];
  const t = best && best.v >= 2 ? best.x : types[0];
  const fields = (t?.fields ?? []).filter((f) => f.kind !== "long").slice(0, 6);
  const transform = (k: string) => ({ money: "Decimal, 2 places, with currency", date: "ISO 8601 date", choice: "Mapped through a code table", link: "Looked up by the other system's ID", number: "Integer", percent: "Decimal fraction (0–1)", yesno: "Boolean", text: "Trimmed text", long: "Text" })[k] ?? "As is";
  const row = t?.rows[0];
  const payload: Record<string, unknown> = { eventType: kind === "event" ? `${camel(t?.name ?? "record")}.changed` : undefined, id: row?.ref, status: row?.status };
  // Values as the other system receives them, after the conversions in the mapping.
  const convert = (k: string, v: string | undefined): unknown => {
    if (!v) return null;
    if (k === "money") return { amount: money(v), currency: "USD" };
    if (k === "percent") return Math.round(money(v) * 10) / 1000;
    if (k === "number") return money(v);
    if (k === "yesno") return /^y/i.test(v);
    if (k === "date") { const t2 = Date.parse(v); return Number.isNaN(t2) ? v : new Date(t2 - new Date(t2).getTimezoneOffset() * 60_000).toISOString().slice(0, 10); }
    return v;
  };
  for (const f of fields) payload[camel(f.label)] = convert(f.kind, row?.values[f.label]);
  if (kind !== "event") delete payload.eventType;
  const h = hash(c.name);
  const app = snake(d.title.split(/\s*[&(]/)[0]);
  return {
    protocol: { rest: "REST API, JSON over HTTPS", event: "Event stream (Kafka), JSON messages", file: "File transfer (SFTP), CSV" }[kind],
    endpoint: { rest: `https://${slug}.corp.internal/api/v2/${kebab(t?.plural ?? "records")}`, event: `topic ${app}.${slug}.${kebab(t?.name ?? "record")}.v1`, file: `sftp://files.corp.internal/${slug}/${c.direction === "Inbound" ? "inbound" : "outbound"}/${kebab(t?.plural ?? "records")}_YYYYMMDD.csv` }[kind],
    auth: { rest: "OAuth 2.0 client credentials. The secret is held in the vault and rotated every 90 days.", event: "Mutual TLS client certificate; the topic only accepts this application's certificate.", file: "SSH key per environment; files are PGP-encrypted and checksummed." }[kind],
    sync:
      kind === "file"
        ? "Nightly at 01:00, with a confirmation file back"
        : kind === "event"
          ? "Real time, as each change happens"
          : c.direction === "Inbound"
            ? "Every 5 minutes, changes since the last call"
            : "Real time, on every change; a full reconcile runs nightly",
    record: t?.plural ?? "Records",
    mapping: fields.map((f) => ({ ours: f.label.replace(/^./, (x) => x.toUpperCase()), theirs: camel(f.label), transform: transform(f.kind) })),
    sample: JSON.stringify(payload, null, 2),
    retries: kind === "file" ? "A failed transfer is retried 3 times, 10 minutes apart. Rejected rows go to a file the owner reviews." : "Up to 5 attempts with back-off (5 s, 30 s, 2 min, 10 min, 15 min). Each message carries an ID, so a retry is never applied twice.",
    deadLetter: `Messages that still fail go to the queue dlq.${slug}. Three in an hour alert ${d.createData.accessRoles.find((x) => levelOf(d, x) === "admin")?.name ?? "the integration owner"}.`,
    limits: kind === "rest" ? "Up to 50 calls a second, 10-second timeout per call" : kind === "event" ? "Up to 2,000 messages a second, ordered per record" : "Up to 500,000 rows a file",
    testing: "Contract tests run nightly against the other system's test instance. A breaking change fails the build before release.",
    health: {
      lastSync: kind === "file" ? "Today 01:04" : `${2 + (h % 4)} minutes ago`,
      messages: kind === "file" ? `${((12 + (h % 40)) * 100).toLocaleString("en-US")} rows last night` : `${((2 + (h % 9)) * 1000 + (h % 997)).toLocaleString("en-US")} messages in the last 24 hours`,
      errors: `${((h % 7) / 100).toFixed(2)}%`,
      latency: kind === "file" ? `${3 + (h % 6)} min transfer` : `${80 + (h % 300)} ms at the 95th percentile`,
    },
  };
}

// ---------------------------------------------------------------- Where it came from, for modernized systems

export interface LegacyOrigin {
  source: string;
  was: string;
  now: string;
}

const upper = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
const pascal = (s: string) => camel(s.split(/\s+/).filter((w) => w.length > 2 && !/^(the|and|for|with|than|more|when|that|this|only|from)$/i.test(w)).slice(0, 4).join(" ")).replace(/^./, (c) => c.toUpperCase());

/** For a modernized system: where an item was found in the old code, and what changed. Undefined for new applications. */
export function legacyOriginFor(d: AppData, kind: "rule" | "job" | "calc" | "integration" | "access", name: string, i: number): LegacyOrigin | undefined {
  const mod = d.modernization;
  if (!mod) return undefined;
  const java = /\bjava\b/i.test(mod.legacySummary);
  const prefix = ((d.preview?.types[0]?.rows[0]?.ref ?? "XX").split("-")[0].replace(/[^A-Z]/g, "") + "XX").slice(0, 2);
  const words = upper(name).split("-").filter((w) => w.length > 2).slice(0, 3).join("-");
  const h = hash(name);
  const from = 120 + (h % 2400);
  const to = from + 12 + (h % 40);
  const nn = String((i % 90) + 10).padStart(2, "0");
  if (java) {
    return {
      rule: { source: `Java class com.billing.rules.${pascal(name)}Validator, validate(), lines ${from}–${to}`, was: "Written into the Java code. A change waited for the quarterly release.", now: "A configured rule with its own version, tests and owner, changed without a release." },
      job: { source: `Quartz job ${pascal(name.split(":")[0])}Job in billing-batch.jar; schedule in quartz.properties`, was: "Ran inside the application server; a restart lost the run.", now: "Runs on its own schedule through the API, with retries and a run history." },
      calc: { source: `Java class com.billing.rating.${pascal(name)}Calculator, lines ${from}–${to}`, was: "Calculated in code with rounding that differed between screens and invoices.", now: "One formula, used everywhere, recalculated on every save." },
      integration: { source: `SOAP client ${pascal(name)}Client and a nightly CSV export`, was: "A SOAP call with no retry, plus a nightly file for anything it missed.", now: "The connection described above, with retries, a dead-letter queue and monitoring." },
      access: { source: `Spring Security role ROLE_${snake(name).toUpperCase().slice(0, 28)} in security-context.xml`, was: "A role that opened whole screens, with no row filter or approval limit.", now: "A profile with a row filter, an approval limit and regular review." },
    }[kind];
  }
  return {
    rule: { source: `COBOL program ${prefix}VAL${nn}0, paragraph ${2000 + (i % 40) * 100}-${words}, lines ${from}–${to}`, was: "Hard-coded in COBOL. A change needed a program change, a compile and the monthly release window.", now: "A configured rule with its own version, tests and owner, changed without a release." },
    job: { source: `JCL member ${prefix}J${String(100 + (h % 800))}, step STEP0${(i % 8) + 1}0, run by the mainframe job scheduler`, was: "A fixed slot in the overnight batch window. A failure stopped every job after it until an operator restarted the chain.", now: "Runs on its own schedule through the API, retried on its own; nothing else waits on it." },
    calc: { source: `COBOL program ${prefix}CAL${nn}0, COMPUTE in paragraph ${3000 + (i % 30) * 100}-${words || "CALC"}`, was: "Worked out overnight in batch, so figures on screen were a day old.", now: "Recalculated on every save and shown straight away." },
    integration: { source: `Nightly fixed-width file ${prefix}.INTF.${upper(name).replace(/-/g, "").slice(0, 8)}.DAILY, sent by managed file transfer`, was: "One file a night. Rejected records were fixed by hand the next morning.", now: "The connection described above, with retries, a dead-letter queue and monitoring." },
    access: { source: `RACF group ${prefix}${upper(name).replace(/-/g, "").slice(0, 5)} with CICS transactions ${prefix}${10 + (i % 80)} and ${prefix}${20 + (i % 70)}`, was: "A RACF group that opened whole CICS transactions, reviewed once a year.", now: "A profile with a row filter, an approval limit and quarterly review." },
  }[kind];
}
