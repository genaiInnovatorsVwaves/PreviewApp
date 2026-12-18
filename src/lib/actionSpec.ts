import type { AppData, PreviewField, PreviewRecordType } from "../data/types";
import { ruleDetailFor } from "./studioDetail";
import { autoBpmn } from "../data/blueprints/bpmn";
import type { Cta } from "./studioData";

/**
 * The written specification behind one action on the Actions tab: where it starts, who may use it, what it asks for,
 * the rules it runs, what the system does, the API call, what happens afterwards and how it is accepted. Worked out
 * from the application's own records, roles, rules, workflows and sample data, so it agrees with every other tab.
 */
export interface ActionSpec {
  id: string;
  purpose: string;
  startsFrom: string;
  who: { role: string; can: string }[];
  before: string[];
  inputsTitle: string;
  inputs: { name: string; type: string; required: boolean; check: string }[];
  rules: { id: string; name: string; severity: string; effect: string }[];
  steps: string[];
  api: { method: string; path: string; headers: string[]; body?: string; responses: { code: string; when: string }[] };
  after: string[];
  criteria: { given: string; when: string; then: string }[];
  quality: [string, string][];
}

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const snake = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const camel = (s: string) => s.replace(/[^A-Za-z0-9]+(.)?/g, (_, c: string | undefined) => (c ? c.toUpperCase() : "")).replace(/^./, (c) => c.toLowerCase());
const an = (w: string) => `${/^[aeiou]/i.test(w) ? "an" : "a"} ${w}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const REF = /^[A-Z]{2,5}-\d{3,}$/;

/** Lowercases the first letter, unless the text starts with a role's name ("Head of Service Delivery signs off"). */
export function lcText(d: AppData, s: string): string {
  const roles = [...(d.preview?.roles.map((r) => r.name) ?? []), ...d.createData.accessRoles.map((r) => r.name)];
  return roles.some((r) => s.toLowerCase().startsWith(r.toLowerCase())) ? cap(s) : lc(s);
}
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const KIND_TEXT: Record<PreviewField["kind"], string> = {
  text: "Text, up to 200 characters",
  long: "Text, up to 4,000 characters",
  number: "Whole number, 0 or more",
  money: "Amount in USD, two decimal places",
  percent: "Percentage, 0 to 100",
  date: "Date",
  choice: "Choice",
  link: "Link",
  yesno: "Yes or no",
};

function typeOf(d: AppData, entity?: string): PreviewRecordType | undefined {
  if (!entity) return undefined;
  const e = entity.toLowerCase();
  return d.preview?.types.find((t) => t.name.toLowerCase() === e || t.plural.toLowerCase() === e);
}

/** The value a field would be sent as in an API body, taken from the first sample record. */
function jsonValue(f: PreviewField, v: string | undefined): unknown {
  const raw = (v ?? "").trim();
  if (f.kind === "money" || f.kind === "number" || f.kind === "percent") {
    const n = Number(raw.replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) && raw ? n : 0;
  }
  if (f.kind === "yesno") return /^y|true/i.test(raw);
  if (f.kind === "date") {
    const t = Date.parse(raw);
    return Number.isNaN(t) ? "2026-12-18" : new Date(t + 12 * 3600_000).toISOString().slice(0, 10);
  }
  return raw || (f.options?.[0] ?? "");
}

function rolesFor(d: AppData, entity: string | undefined, need: "create" | "read" | "update" | "approve"): string[] {
  const e = (entity ?? "").toLowerCase();
  // Administrators and read-only roles hold broad permissions for support, not to do the business work, so changes list only the people who do it.
  const level = (name: string) => d.preview?.roles.find((r) => r.name === name)?.level;
  const works = (name: string) => need === "read" || !/administrator|steward|auditor/i.test(name) && level(name) !== "admin" && level(name) !== "viewer";
  return d.createData.accessRoles
    .filter((r) => works(r.name))
    .filter((r) => r.permissions.some((p) => {
      const res = p.resource.toLowerCase();
      return (res === e || res === `${e}s` || res.startsWith(e)) && p[need];
    }))
    .map((r) => r.name)
    .concat([]);
}

/** Platform records no business role touches are looked after by the administrators (and read by auditors). */
function whoFor(d: AppData, entity: string | undefined, need: "create" | "read" | "update" | "approve", can: string): { role: string; can: string }[] {
  const named = rolesFor(d, entity, need);
  if (named.length) return named.map((role) => ({ role, can }));
  const admins = d.createData.accessRoles.filter((r) => /administrator/i.test(r.name)).map((r) => r.name);
  const readers = need === "read" ? d.createData.accessRoles.filter((r) => /auditor|compliance|risk/i.test(r.name)).map((r) => r.name) : [];
  return [...admins.map((role) => ({ role, can: need === "read" ? "View, for support and investigation" : "Maintain this platform record" })), ...readers.map((role) => ({ role, can: "View, read-only, for audit" }))];
}

export function actionSpecFor(d: AppData, c: Cta, i: number): ActionSpec {
  const t = typeOf(d, c.entity);
  const ent = d.entities.find((e) => e.name === c.entity);
  const noun = lc(c.entity ?? c.module);
  const plural = lc(t?.plural ?? c.module);
  const sample = t?.rows[0];
  const refOf = (row?: { ref: string; values: Record<string, string> }) => {
    const v = row && t ? row.values[t.fields[0]?.label] : undefined;
    return v && REF.test(v) ? v : row?.ref;
  };
  const linkId = (f: PreviewField, v?: string) => {
    const lt = typeOf(d, f.linksTo);
    const hit = lt?.rows.find((r) => r.values[lt.fields[0]?.label] === v);
    if (!hit) return v;
    const name = hit.values[lt!.fields[0].label];
    if (REF.test(name)) return name;
    // Two record types can share a reference prefix (service order and service offering are both SO); use a readable key then.
    const own = refOf(sample)?.split("-")[0];
    return hit.ref.split("-")[0] === own ? snake(name).replace(/_/g, "-") : hit.ref;
  };
  const cond = (x: string) => lcText(d, x.replace(/\.$/, ""));
  const [method, path] = [c.api.split(" ")[0], c.api.slice(c.api.indexOf(" ") + 1)];
  const eventBase = snake(c.entity ?? c.module);
  const id = `ACT-${String(i + 1).padStart(3, "0")}`;
  const allRules = d.createData.businessRules.map((r, k) => ({ r, k }));
  const ownRules = allRules.filter(({ r }) => c.entity && r.entity.toLowerCase().startsWith(c.entity.toLowerCase()));
  const rulesUsed = (pick: (r: (typeof allRules)[number]["r"]) => boolean, n = 4) =>
    ownRules.filter(({ r }) => pick(r)).slice(0, n).map(({ r, k }) => ({ id: ruleDetailFor(d, r, k).id, name: cap(r.name.replace(/\.$/, "")), severity: r.severity, effect: r.enforcement }));
  const notes = d.createData.workflows.flatMap((w) => w.notifications).filter((n) => c.entity && n.event.toLowerCase().includes(c.entity.toLowerCase().split(" ")[0]));
  const required = (f: PreviewField) => {
    const name = camel(f.label) + (f.kind === "link" ? "Id" : "");
    const hit = ent?.fields.find((x) => x.name === name || x.name === camel(f.label));
    // Links and choices are always required on a new record: the record cannot be routed or reported on without them.
    return f.kind === "link" || f.kind === "choice" || t?.fields[0] === f || !!hit?.modifiers.includes("Required");
  };
  const checkFor = (f: PreviewField): string => {
    if (f.kind === "choice") return `One of ${list(f.options ?? [])}`;
    if (f.kind === "link") return `Must be an existing ${lc(f.linksTo ?? "record")} the user is allowed to see`;
    if (f.kind === "money") return "Cannot be negative; rounded to the cent";
    if (f.kind === "percent") return "Between 0 and 100, up to two decimals";
    if (f.kind === "date") return /due|commit|end|expir|target|deadline/i.test(f.label) ? "Today or later" : "A valid calendar date";
    if (f.kind === "number") return "0 or more";
    if (t?.fields[0] === f) return "Required; trimmed; shown as the record's name";
    return "Trimmed; no markup";
  };
  const quality: [string, string][] = [
    ["Response time", method === "GET" ? "First page in under 1 second for up to 100,000 records (95th percentile)" : "Under 800 ms at the 95th percentile, measured at the API gateway"],
    ["Audit", "Who, when, from where and every changed value is written to the audit trail and kept for 7 years"],
    ["Accessibility", "Usable by keyboard alone and with a screen reader (WCAG 2.1 AA); errors are announced next to the field"],
  ];

  if (c.kind === "Create") {
    const fields = t?.fields ?? [];
    const first = t?.states[0] ?? "Draft";
    const body: Record<string, unknown> = {};
    for (const f of fields) body[camel(f.label) + (f.kind === "link" ? "Id" : "")] = f.kind === "link" ? linkId(f, sample?.values[f.label]) : jsonValue(f, sample?.values[f.label]);
    const req = fields.filter(required);
    return {
      id,
      purpose: `Records a new ${noun} so it can be worked, tracked and reported on from the moment it is raised, instead of being kept in email or spreadsheets.`,
      startsFrom: `The "New ${lc(c.entity ?? "")}" button at the top of the ${plural} list, and the + button on the dashboard.`,
      who: whoFor(d, c.entity, "create", "Create, within their area of authority"),
      before: [`The user is signed in and holds create permission on ${plural}.`, ...(fields.some((f) => f.kind === "link") ? [`Linked records (${list(fields.filter((f) => f.kind === "link").map((f) => lc(f.linksTo ?? f.label)))}) already exist.`] : [])],
      inputsTitle: `Fields on the form (${fields.length}, ${req.length} required)`,
      inputs: fields.map((f) => ({ name: cap(f.label), type: f.kind === "choice" ? "Choice" : f.kind === "link" ? `Link to ${lc(f.linksTo ?? "record")}` : KIND_TEXT[f.kind], required: required(f), check: checkFor(f) })),
      rules: rulesUsed((r) => /creat|save|submit|raise|new/i.test(`${r.trigger}`), 4).length ? rulesUsed((r) => /creat|save|submit|raise|new/i.test(`${r.trigger}`)) : rulesUsed(() => true, 3),
      steps: [
        "Checks the user's permission and area of authority on the server, not only in the screen.",
        "Validates every field and returns all problems at once, each against its field.",
        "Runs the business rules listed below; a blocking rule stops the save and says why.",
        `Issues the next reference number and saves the ${noun} as ${first}, owned by the person who created it.`,
        `Publishes ${eventBase}.created so linked systems and workflows can start.`,
        "Opens the new record and confirms the save.",
      ],
      api: {
        method,
        path,
        headers: ["Authorization: Bearer <token>", "Idempotency-Key: <uuid>", "Content-Type: application/json"],
        body: JSON.stringify(body, null, 2),
        responses: [
          { code: "201 Created", when: `The ${noun} was saved; the body holds it with its reference, status ${first} and version 1` },
          { code: "400 Bad Request", when: "One or more fields are invalid; each error names its field" },
          { code: "403 Forbidden", when: "The user may not create here, or a linked record is outside their area of authority" },
          { code: "409 Conflict", when: "The same Idempotency-Key was used with different content" },
          { code: "422 Unprocessable", when: "A business rule blocked the save; the body names the rule" },
        ],
      },
      after: [`The ${noun} is ${first} and appears on the ${plural} list and dashboard straight away.`, `Event ${eventBase}.created is published.`, ...(notes.length ? notes.slice(0, 2).map((n) => `${n.recipient} is told by ${lc(n.channel)}: ${lc(n.event)}.`) : [`The owner sees it in their work queue.`])],
      criteria: [
        { given: `a user with create permission and every required field filled in`, when: "they save", then: `the ${noun} is saved as ${first} with a new reference number and shown on the list` },
        { given: `${lc(req[0]?.label ?? "a required field")} is left empty`, when: "they save", then: `nothing is saved and the field shows "${cap(req[0]?.label ?? "This field")} is required"` },
        { given: "a user without create permission", when: "they open the list", then: "the New button is not shown, and a direct API call returns 403" },
        { given: "the request is sent twice with the same Idempotency-Key", when: "the second one arrives", then: "only one record exists and the first response is returned again" },
      ],
      quality: [...quality, ["Repeat protection", "Idempotency-Key is kept for 24 hours, so a double click or retry never makes two records"]],
    };
  }

  if (c.kind === "Board") {
    const fields = t?.fields ?? [];
    const dateField = fields.find((f) => f.kind === "date");
    const moneyField = fields.find((f) => f.kind === "money");
    const choice = fields.find((f) => f.kind === "choice");
    const states = t ? [...t.states, ...t.exits] : [];
    const q = [`status=${encodeURIComponent(t?.states[1] ?? "Open")}`, ...(choice ? [`${camel(choice.label)}=${encodeURIComponent(choice.options?.[0] ?? "")}`] : []), "owner=me", `sort=-${dateField ? camel(dateField.label) : "updatedAt"}`, "page=1", "pageSize=50"];
    return {
      id,
      purpose: `Gives everyone who works ${plural} one place to find, sort and act on them, with the views they use every day saved.`,
      startsFrom: `"${t?.plural ?? c.module}" in the left menu. Opens on the user's default saved view.`,
      who: whoFor(d, c.entity, "read", "View the records inside their area of authority"),
      before: [`The user holds read permission on ${plural}.`, "Rows outside the user's area of authority are removed on the server before anything is returned."],
      inputsTitle: "Filters, sorting and views",
      inputs: [
        { name: "Search", type: "Text", required: false, check: `Matches the reference and ${lc(fields[0]?.label ?? "name")}; starts after 2 characters` },
        ...(states.length ? [{ name: "Status", type: "Several choices", required: false, check: `Any of ${list(states)}` }] : []),
        ...(choice ? [{ name: cap(choice.label), type: "Several choices", required: false, check: `Any of ${list(choice.options ?? [])}` }] : []),
        { name: "Owner", type: "Person", required: false, check: "Me, my team, or anyone I may see" },
        ...(dateField ? [{ name: cap(dateField.label), type: "Date range", required: false, check: "From and to; to on or after from" }] : []),
        ...(moneyField ? [{ name: cap(moneyField.label), type: "Amount range", required: false, check: "Minimum and maximum, in USD" }] : []),
        { name: "Saved views", type: "Named view", required: false, check: "Personal or shared with the team; one can be the default" },
        { name: "Export", type: "CSV or Excel", required: false, check: "Exports exactly the rows and columns shown, up to 10,000 rows" },
      ],
      rules: [],
      steps: [
        "Applies the user's area of authority as a row filter on the server.",
        "Applies the chosen filters, search and sort, and returns one page of 50.",
        "Shows totals for the filtered set, not only the page.",
        "Flags rows that are late, at risk or waiting for this user, worst first.",
        "Remembers the last filters per user and restores them on return.",
      ],
      api: {
        method,
        path: `${path}?${q.join("&")}`,
        headers: ["Authorization: Bearer <token>", "Accept: application/json"],
        responses: [
          { code: "200 OK", when: "One page of rows, the total count and a link to the next page" },
          { code: "400 Bad Request", when: "A filter value is not allowed; the body names the filter" },
          { code: "403 Forbidden", when: `The user may not see ${plural} at all` },
        ],
      },
      after: ["Nothing is changed: this action only reads.", `Each export is recorded in the audit trail with its filters and row count.`],
      criteria: [
        { given: `a user whose area of authority covers some ${plural}`, when: "they open the list", then: "only those rows and their totals are shown" },
        { given: "a saved view with filters", when: "the user opens it on another device", then: "the same filters, columns and sort are applied" },
        { given: "a filtered list", when: "the user exports it", then: "the file holds exactly the rows and columns on screen" },
        { given: "more than 50 matching rows", when: "the user scrolls to the end", then: "the next page loads without losing the filters" },
      ],
      quality,
    };
  }

  if (c.kind === "Action" && c.move) {
    const { from, to, condition } = c.move;
    const needsApproval = !!t?.approvalStates.includes(to);
    const exit = !!t?.exits.includes(to);
    const who = rolesFor(d, c.entity, needsApproval ? "approve" : "update");
    return {
      id,
      purpose: `Moves ${an(noun)} from ${from} to ${to} once ${cond(condition)}, so everyone sees the same status and the history shows who moved it and why.`,
      startsFrom: `The "${to}" button on the ${noun} page, shown only while it is ${from}. Also available as a bulk action on the list for up to 50 records.`,
      who: who.map((role) => ({ role, can: needsApproval ? "Approve the move, but not on a record they raised" : "Make the move within their area of authority" })),
      before: [`The ${noun} is ${from}.`, `${condition.replace(/\.$/, "")}.`, ...(needsApproval ? ["The approver is not the person who raised or last changed the record."] : []), "Nobody else has saved the record since the user opened it."],
      inputsTitle: "What the user gives",
      inputs: [
        { name: "Comment", type: KIND_TEXT.long, required: needsApproval || exit, check: needsApproval || exit ? "Required: at least 10 characters, saved in the history" : "Optional, saved in the history" },
        ...(exit ? [{ name: "Reason", type: "Choice", required: true, check: "From the reason list the business owns, so reports can group them" }] : []),
        { name: "Version", type: "Hidden", required: true, check: "The version the user saw; stops two people overwriting each other" },
      ],
      rules: rulesUsed((r) => new RegExp(`${to}|${from}|status|approv|move|transition`, "i").test(`${r.trigger} ${r.condition}`)).length ? rulesUsed((r) => new RegExp(`${to}|${from}|status|approv|move|transition`, "i").test(`${r.trigger} ${r.condition}`)) : rulesUsed(() => true, 2),
      steps: [
        `Confirms the ${noun} is still ${from} and the version matches; otherwise asks the user to reload.`,
        `Checks that ${cond(condition)}.`,
        "Runs the business rules listed below.",
        `Sets the status to ${to}, adds a history entry with the comment, and increases the version by one.`,
        `Publishes ${eventBase}.status_changed with the old and new status.`,
        ...(needsApproval ? ["Closes the approval task and records the approver's decision."] : []),
      ],
      api: {
        method,
        path: path.replace("{id}", refOf(sample) ?? "{id}"),
        headers: ["Authorization: Bearer <token>", `If-Match: "7"`, "Content-Type: application/json"],
        body: JSON.stringify({ status: to, comment: needsApproval ? "Checked against the contract and the budget; approved." : `Moved to ${to}.`, ...(exit ? { reason: "Customer request" } : {}) }, null, 2),
        responses: [
          { code: "200 OK", when: `The ${noun} is now ${to}; the body holds it with version 8` },
          { code: "403 Forbidden", when: needsApproval ? "The user may not approve, or raised the record themselves" : "The record is outside the user's area of authority" },
          { code: "409 Conflict", when: `The ${noun} is no longer ${from}` },
          { code: "412 Precondition Failed", when: "Someone saved it since the user opened it" },
          { code: "422 Unprocessable", when: "A business rule blocked the move; the body names the rule" },
        ],
      },
      after: [`The ${noun} shows ${to}; the move, comment and person are in its history.`, `Event ${eventBase}.status_changed is published.`, ...(notes.length ? notes.slice(0, 2).map((n) => `${n.recipient} is told by ${lc(n.channel)}: ${lc(n.event)}.`) : [`The owner is told in the app.`])],
      criteria: [
        { given: `${an(noun)} that is ${from} and ${cond(condition)}`, when: `an allowed user chooses ${to}`, then: `it becomes ${to} and the history records who, when and the comment` },
        { given: `${an(noun)} that is not ${from}`, when: "the move is requested", then: "nothing changes and the API returns 409" },
        { given: "someone else saved the record a moment earlier", when: "the user confirms", then: "nothing changes and they are asked to reload" },
        ...(needsApproval ? [{ given: "the approver raised the record themselves", when: "they try to approve it", then: "the button is not shown and the API returns 403" }] : [{ given: "a user without update permission", when: "they open the record", then: "the button is not shown and the API returns 403" }]),
      ],
      quality: [...quality, ["Concurrency", "Optimistic locking on the version number; the second of two simultaneous saves is refused, never merged"]],
    };
  }

  // A step done by a person inside a process.
  const w = d.createData.workflows.find((x) => x.title === c.workflow);
  const stepLabel = c.title.slice(c.title.indexOf(": ") + 2);
  const k = w?.steps.findIndex((s) => s.label === stepLabel) ?? -1;
  // The next step is read from the drawn process, so a correction step points back to the step it corrects.
  const flow = w ? w.bpmn ?? autoBpmn(w) : undefined;
  const node = flow?.nodes.find((n) => n.label === stepLabel);
  const follow = (id: string, seen = new Set<string>()): { label: string; actor?: string } | undefined => {
    if (seen.has(id)) return undefined;
    seen.add(id);
    const n = flow?.nodes.find((x) => x.id === id);
    if (!n) return undefined;
    if (n.type === "task" || n.type === "service") return { label: n.label, actor: n.type === "service" ? "System" : n.lane };
    if (n.type === "end") return undefined;
    const out = flow!.edges.find((e) => e.from === id);
    return out ? follow(out.to, seen) : undefined;
  };
  const firstOut = node ? flow!.edges.find((e) => e.from === node.id) : undefined;
  const next = firstOut ? follow(firstOut.to) : w && k >= 0 ? w.steps.slice(k + 1).find((s) => s.type !== "decision" && s.type !== "parallel") : undefined;
  const actor = c.actor ?? "The assigned person";
  return {
    id,
    purpose: `${actor} completes "${stepLabel}" in ${w?.title ?? c.module}, so the process can move on without anyone chasing it.`,
    startsFrom: `A task in ${actor}'s work queue, opened from the notification or the dashboard's "Waiting for you" list.`,
    who: [{ role: actor, can: "Complete, reassign within the team, or send back with a reason" }],
    before: [`${w?.title ?? "The process"} has reached "${stepLabel}".`, `The task is assigned to ${an(actor)} or their team.`],
    inputsTitle: "What the person gives",
    inputs: [
      { name: "Outcome", type: "Choice", required: true, check: "Done, Send back or Cannot do" },
      { name: "Comment", type: KIND_TEXT.long, required: true, check: "Required when sending back or when it cannot be done" },
      { name: "Attachments", type: "Files", required: false, check: "PDF, image or spreadsheet; up to 25 MB each; virus-scanned" },
    ],
    rules: (w?.rules ?? []).slice(0, 4).map((name) => {
      const hit = allRules.find(({ r }) => r.name === name);
      return { id: hit ? ruleDetailFor(d, hit.r, hit.k).id : "", name: cap(name.replace(/\.$/, "")), severity: hit?.r.severity ?? "Medium", effect: hit?.r.enforcement ?? "Checked before the step completes" };
    }),
    steps: [
      "Confirms the task is open and assigned to this person or their team.",
      "Validates the outcome and comment, and scans any attachments.",
      "Runs the process rules listed below.",
      next ? `Records the outcome and moves the process on to "${next.label}"${next.actor === "System" ? ", done automatically" : next.actor && next.actor !== actor ? `, done by ${next.actor}` : ""}.` : "Records the outcome and closes the process.",
      "Publishes workflow.task_completed with the outcome.",
    ],
    api: {
      method,
      path: path.replace("{taskId}", `TSK-${2041 + i * 7}`),
      headers: ["Authorization: Bearer <token>", "Content-Type: application/json"],
      body: JSON.stringify({ outcome: "Done", comment: "Checked and complete.", attachments: [] }, null, 2),
      responses: [
        { code: "200 OK", when: next ? `The task is closed and the next step "${next.label}" is opened` : "The task is closed and the process has finished" },
        { code: "403 Forbidden", when: "The task is assigned to someone else" },
        { code: "409 Conflict", when: "The task was already completed or reassigned" },
        { code: "422 Unprocessable", when: "A process rule blocked completion; the body names the rule" },
      ],
    },
    after: [next ? `"${next.label}" ${next.actor === "System" ? "runs automatically" : `is opened${next.actor ? ` for ${next.actor}` : ""}`}.` : "The process is closed.", ...(w?.notifications ?? []).slice(0, 2).map((n) => `${n.recipient} is told by ${lc(n.channel)}: ${lc(n.event)}.`), ...(w?.sla ? [`The step counts towards the process target: ${lc(w.sla)}.`] : [])],
    criteria: [
      { given: `an open "${stepLabel}" task assigned to ${an(actor)}`, when: "they complete it as Done", then: next ? `the process moves on to "${next.label}"` : "the process closes" },
      { given: "the person sends it back without a comment", when: "they submit", then: "nothing changes and the comment field asks for a reason" },
      { given: "the task belongs to someone else", when: "this person opens it", then: "they can view it but cannot complete it" },
    ],
    quality: [...quality, ["Reminders", "A reminder at 50% of the step's target time and an escalation to the team lead when it is missed"]],
  };
}
