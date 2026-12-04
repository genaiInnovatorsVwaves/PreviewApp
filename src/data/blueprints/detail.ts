import type { BusinessRule, UseCase, WorkflowItem } from "../types";
import type { Blueprint, BpEntity, BpField, BpRole } from "./blueprint";

/**
 * The detail a specification needs beyond the shape of the data: what each field means and what
 * it must satisfy, and a feature for every process, record, approval, assistant, integration and
 * platform capability, each with its flow, the exceptions to it and the criteria it is tested on.
 */

const low = (s: string) => s.toLowerCase();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const an = (s: string) => `${/^[aeiou]/i.test(s) ? "an" : "a"} ${s.toLowerCase()}`;
const An = (s: string) => `${/^[aeiou]/i.test(s) ? "An" : "A"} ${s.toLowerCase()}`;
const list = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const stop = (s: string) => s.trim().replace(/[.;]+$/, "");
const APPROVAL = /approv|review|sign|accept|verif|authori|validat|certif|audit|qualif/i;

const PERSON = /(^|\s)(by|owner|lead|assessor|reviewer|requester|recipient|assignee|head|user|technician|engineer|analyst|officer|manager|author|approver|inspector|dispatcher|for)$/i;
const IDENT = /(number|code|reference|serial|ref)$/i;
const HEADLINE = /(name|title|summary|subject|what is needed|^obligation$|^description$)/i;
const DUE = /due|needed by|deadline|fix by|target|respond by/i;
const END = /expir|ends on|end date|until|valid to|closes on/i;
const START = /starts on|start date|effective|valid from|opens on/i;

/** What a field holds, in a sentence a business reader can check. */
export function fieldNote(f: BpField, e: BpEntity): string {
  const l = low(f.label);
  const n = low(e.name);
  const L = cap(f.label);
  switch (f.type) {
    case "ref": {
      const r = low(f.ref!);
      return l === r ? `The ${r} this ${n} is for. Picked from the existing ${r} records, so it cannot be mistyped.` : `${L}: the ${r} linked to this ${n}. Picked from the existing ${r} records.`;
    }
    case "enum":
      return `${L}. Chosen from a fixed list: ${f.options!.join(", ")}.`;
    case "money":
      return /limit|ceiling|cap$/.test(l) ? `${L}: the highest amount allowed. Held in the reporting currency to two decimal places.` : `${L}, in the reporting currency to two decimal places. Never negative.`;
    case "pct":
      return `${L}, as a percentage from 0 to 100.${/score/.test(l) ? " Higher is better." : ""}`;
    case "num":
      return `${L}: a whole number, zero or more.`;
    case "date":
      if (DUE.test(l)) return `${L}: the date this ${n} must be done by. Reminders and escalation are counted from it.`;
      if (END.test(l)) return `${L}: the last day the ${n} applies. Cannot be earlier than its start date.`;
      if (START.test(l)) return `${L}: the first day the ${n} applies.`;
      if (/ on$/.test(l)) return `${L}: the day this happened. Cannot be in the future.`;
      return `${L}, as a calendar date.`;
    case "datetime":
      return `${L}: date and time to the second, stored in UTC and shown in each user's time zone.`;
    case "bool":
      return `Yes or no: ${l}.`;
    case "long":
      return /reason|justification|why/.test(l) ? `${L}, in the user's own words. Shown to approvers and kept for audit. Up to 4,000 characters.` : `${L}: free text, up to 4,000 characters.`;
    default:
      if (PERSON.test(l)) return `${L}: a person, picked from the user directory.`;
      if (IDENT.test(l)) return `${L} as issued. Must be unique among ${low(e.plural)}.`;
      if (HEADLINE.test(l)) return `${L}: the wording people see in lists and search results. Up to 255 characters.`;
      if (/country/.test(l)) return `${L}, chosen from the standard list of countries.`;
      if (/period|year|quarter|month/.test(l)) return `${L} the ${n} covers.`;
      if (/assigned to|raised to|payee|controller/.test(l)) return `${L}: a person or party, picked from the existing records.`;
      if (/reason/.test(l)) return `${L}, in a few words. Shown to approvers and kept for audit.`;
      if (/(starts|ends|opens|closes) at|hours/.test(l)) return `${L}, as times of day in the site's own time zone.`;
      if (/phone/.test(l)) return `${L}, with its country code.`;
      if (/address|city|postcode|region/.test(l)) return `${L}, as written on official correspondence.`;
      if (/^what |(to|at|by|for|in|on)$/.test(l)) return `${L}. Up to 255 characters.`;
      return `${L} of the ${n}. Up to 255 characters.`;
  }
}

/** What a field must satisfy, in the data dictionary's shorthand. `i` is its place in the record. */
export function fieldCheck(f: BpField, i: number): string {
  const l = low(f.label);
  switch (f.type) {
    case "ref":
      return "required, must be an existing record the user may see";
    case "enum":
      return `required, one of: ${f.options!.join(", ")}`;
    case "money":
      return `${i < 5 ? "required, " : ""}min: 0, scale: 2`;
    case "pct":
      return "range: 0-100";
    case "num":
      return "whole number, min: 0";
    case "date":
      if (DUE.test(l)) return "required, cannot be before the day the record is created";
      if (END.test(l)) return "cannot be before the start date";
      if (START.test(l)) return "a valid calendar date";
      if (/ on$/.test(l)) return "cannot be in the future";
      return "a valid calendar date";
    case "datetime":
      return "cannot be in the future";
    case "bool":
      return "default: false";
    case "long":
      return "maxLength: 4000";
    default:
      if (PERSON.test(l)) return "required, must be an active user";
      if (IDENT.test(l)) return "required, unique, maxLength: 64";
      return `${i === 0 ? "required, " : ""}maxLength: 255`;
  }
}

export interface FeatureContext {
  /** The application's own records, roles, assistants and integrations. */
  core: Blueprint;
  workflows: WorkflowItem[];
  rules: BusinessRule[];
  operator: BpRole;
  approver: BpRole;
  viewer: BpRole;
  sponsor?: string;
  code: (e: BpEntity) => string;
}

/** The role whose description names a record, among those at the given levels. */
export function roleFor(e: BpEntity, roles: BpRole[], levels: BpRole["level"][], fallback: BpRole): BpRole {
  const words = [low(e.plural), low(e.name)];
  return roles.find((r) => levels.includes(r.level) && words.some((w) => low(r.does).includes(w))) ?? fallback;
}

export function buildFeatures(x: FeatureContext): UseCase[] {
  const { core, operator, approver, viewer, sponsor } = x;
  const ents = core.entities;
  const main = ents[0];
  const out: UseCase[] = [];
  const rulesOf = (e: BpEntity) => x.rules.filter((r) => low(r.entity) === low(e.plural) || low(r.entity) === low(e.name));
  const operators = core.roles.filter((r) => r.level === "operator");
  /** Who keeps a record when no role's description names it: the specialist, the head of the function, or the Data Steward for reference data. */
  const second = operators[1] ?? operator;
  const chief = core.roles.find((r) => r.level === "admin") ?? approver;
  const steward: BpRole = { name: "Data Steward", level: "operator", does: "Owns reference data and data quality" };
  const asCriterion = (r: BusinessRule) => ({ given: `that ${lc(stop(r.condition))}`, when: lc(stop(r.trigger)), then: `the system ${lc(stop(r.enforcement))}` });

  // ---- One feature per end-to-end process
  for (const w of x.workflows) {
    const people = [...new Set(w.steps.map((s) => s.actor).filter((a) => a !== "System"))];
    const touched = ents.filter((e) => new RegExp(`\\b${low(e.name)}`).test(low(`${w.title} ${w.description}`)));
    const related = touched.flatMap(rulesOf).slice(0, 4);
    const decisions = w.steps.filter((s) => s.type === "decision");
    out.push({
      title: w.title,
      actor: people[0] ?? operator.name,
      description: w.description,
      priority: "High",
      trigger: w.trigger,
      preconditions: [`${list(people)} hold their roles in the application`, "The records the process starts from exist and are complete", "The reference data the rules read (limits, lists and calendars) is in force"],
      mainFlow: w.steps.map((s) => (s.type === "start" ? `Start: ${lc(s.label)}` : s.type === "end" ? `End: ${lc(s.label)}` : s.type === "decision" ? `${s.actor} checks: ${lc(s.label)}` : `${s.actor}: ${lc(s.label)}`)),
      alternateFlows: [
        ...decisions.slice(0, 3).map((s) => `At "${stop(s.label)}" the process takes one of two paths. Both are recorded with who decided and why`),
        `If the target time (${lc(w.sla)}) is at risk, the owner's manager is told before it is missed`,
        "If a step fails for a technical reason, the record stays where it was and the step can be repeated without creating a duplicate",
      ],
      rules: w.rules,
      postconditions: [`The process ends at "${stop(w.steps[w.steps.length - 1].label)}"`, ...w.notifications.slice(0, 3).map((n) => `${n.recipient} is told by ${low(n.channel)}: ${lc(n.event)}`), "Every step is in the record's history with the person and the time"],
      acceptanceCriteria: [
        ...related.map(asCriterion),
        ...w.notifications.slice(0, 2).map((n) => ({ given: `the event "${lc(n.event)}"`, when: "it happens", then: `${n.recipient} is told by ${low(n.channel)} within one minute` })),
        { given: "a case that started on time", when: "it reaches its last step", then: `the elapsed time is within the target (${lc(w.sla)}) or the breach is recorded and escalated` },
      ],
    });
  }

  // ---- Each record: keeping it, and approving it where its lifecycle has a sign-off
  for (const e of ents) {
    const n = low(e.name);
    const who = roleFor(e, core.roles, ["operator"], e === main ? operator : !e.states.length ? steward : second);
    const first = e.states[0];
    const last = e.states[e.states.length - 1];
    const refs = e.fields.filter((f) => f.type === "ref");
    const money = e.fields.find((f) => f.type === "money");
    const end = e.fields.find((f) => f.type === "date" && END.test(f.label));
    const needed = e.fields.filter((f, i) => fieldCheck(f, i).startsWith("required"));
    const optional = e.fields.filter((f) => !needed.includes(f));
    const own = rulesOf(e);
    out.push({
      title: `Record and track ${low(e.plural)}`,
      actor: who.name,
      description: `${who.name} records ${an(e.name)}, keeps it up to date and follows it${last ? ` through to ${low(last)}` : ""}. ${stop(e.about)}.`,
      priority: e === main ? "High" : "Medium",
      trigger: `${An(e.name)} needs to be recorded or changed.`,
      preconditions: [`${who.name} is signed in`, ...refs.slice(0, 3).map((f) => `The ${low(f.ref!)} it refers to already exists`)],
      mainFlow: [
        `${who.name} opens ${e.plural} and chooses New`,
        `Enters ${list(needed.slice(0, 6).map((f) => low(f.label)))}${optional.length ? `, and where known ${list(optional.slice(0, 4).map((f) => low(f.label)))}` : ""}`,
        ...(refs.length ? [`Picks the ${list(refs.slice(0, 3).map((f) => low(f.ref!)))} from the existing records. The form shows the current status of each`] : []),
        `The system checks every field, gives the record the next ${x.code(e)} reference and saves it${first ? ` as ${first}` : ""}`,
        ...(e.states.length > 1 ? [`The ${n} appears under ${first} on the board and in its owner's work list`, `It is followed through ${list(e.states.slice(1))}. Each move is checked against the lifecycle rules`] : [`The ${n} is available to every record that refers to it`]),
        "Every later change is saved with who made it, when, and the value before and after",
      ],
      alternateFlows: [
        "A required field is empty or invalid: the save is stopped and each field in error is marked with the reason",
        ...(refs.length ? [`The chosen ${low(refs[0].ref!)} has been withdrawn or closed since the form was opened: the link is refused and another must be chosen`] : []),
        "Someone else changed the record in the meantime: the user sees both versions and chooses which to keep",
        ...(e.exits.length ? [`The ${n} is no longer needed: it is moved to ${e.exits.join(" or ")} with a reason, and stays on record`] : []),
      ],
      rules: own.slice(0, 5).map((r) => `${cap(stop(r.name))}.`),
      postconditions: [`The ${n} exists with a unique ${x.code(e)} reference`, "Its history holds the creation and every change", ...(e.states.length ? ["Its owner and anyone following it have been told of each change of status"] : [])],
      acceptanceCriteria: [
        { given: `a signed-in ${low(who.name)}`, when: `they save ${an(e.name)} with every required field`, then: `it is stored with a unique ${x.code(e)} reference${first ? ` and status ${first}` : ""}` },
        { given: `${an(e.name)} with ${low(e.fields[0].label)} left blank`, when: "they try to save", then: "the save is blocked and the field is marked with the reason" },
        ...(money ? [{ given: `${an(e.name)} with a negative ${low(money.label)}`, when: "they try to save", then: "the value is refused: an amount cannot be negative" }] : []),
        ...(end ? [{ given: `${an(e.name)} whose ${low(end.label)} is before its start`, when: "they try to save", then: "the dates are refused and both fields are marked" }] : []),
        ...(refs.length ? [{ given: `${an(e.name)} that refers to ${an(refs[0].ref!)} the user may not see`, when: "they try to save", then: "the save is refused and nothing about the hidden record is shown" }] : []),
        { given: `a user with the ${viewer.name} role`, when: `they open ${e.plural}`, then: "they can read the records they are entitled to and are offered no create, edit or delete action" },
        { given: `a saved ${n}`, when: "any field is changed", then: "its history shows the user, the time and the old and new value" },
      ],
    });

    const gate = e.states.find((s, i) => i > 0 && APPROVAL.test(s));
    if (gate) {
      const before = e.states[e.states.indexOf(gate) - 1];
      const boss = roleFor(e, core.roles, ["approver", "admin"], money ? approver : chief);
      out.push({
        title: `Approve ${low(e.plural)}`,
        actor: boss.name,
        description: `${boss.name} reviews each ${n} waiting at ${before} and either moves it to ${gate} or sends it back with a reason. Nobody can approve their own ${n}.`,
        priority: "High",
        trigger: `${An(e.name)} reaches ${before}.`,
        preconditions: [`${boss.name} holds approval rights for ${low(e.plural)}`, `The ${n} is in ${before}`, `The approver did not create the ${n}`],
        mainFlow: [
          `${boss.name} opens their approval queue, oldest first`,
          `Opens the ${n} and reads its details, attachments and history`,
          ...(money ? [`The system shows the ${low(money.label)} against the approver's limit`] : []),
          "Approves, or sends it back with a reason",
          `The system moves it to ${gate}, records who decided and when, and tells the owner`,
        ],
        alternateFlows: [
          `Sent back: the ${n} returns to ${e.states[Math.max(0, e.states.indexOf(before) - 1)]} with the reason, and its owner is told`,
          "The approver is away: approvals go to the colleague named in their delegation for that period",
          "No decision within the target time: the request is raised to the approver's manager and the delay is recorded",
          ...(money ? [`The ${low(money.label)} is above the approver's limit: the request goes to the next level without waiting for a decision here`] : []),
        ],
        rules: own.slice(0, 4).map((r) => `${cap(stop(r.name))}.`),
        postconditions: [`The ${n} is in ${gate}, or back with its owner with a reason`, "The decision is in the audit trail and cannot be edited"],
        acceptanceCriteria: [
          { given: `${an(e.name)} in ${before}`, when: `${low(boss.name)} approves it`, then: `its status becomes ${gate} and the decision is in the audit trail` },
          { given: `${an(e.name)} in ${before}`, when: "it is sent back without a reason", then: "the action is refused until a reason is given" },
          { given: `the person who created the ${n}`, when: "they open it for approval", then: "the approve action is not offered" },
          { given: "a user without approval rights", when: "they open the same record", then: "the approve action is not offered" },
          { given: "an approver with an active delegation", when: `${an(e.name)} reaches ${before}`, then: "it appears in the delegate's queue and the record shows on whose behalf they act" },
        ],
      });
    }
  }

  // ---- Assistants
  for (const a of core.agents) {
    const e = ents.find((t) => t.name === a.on) ?? main;
    const who = roleFor(e, core.roles, ["operator"], operator);
    out.push({
      title: `${a.name}`,
      actor: who.name,
      description: `${stop(a.does)}. It advises; a person decides.`,
      priority: "Medium",
      trigger: `${An(e.name)} is created or changes status.`,
      preconditions: [`The ${low(e.name)} has the fields the assistant reads`, `${who.name} may see the ${low(e.name)}`],
      mainFlow: [
        `The assistant reads the ${low(e.name)} and the records linked to it`,
        "It writes its recommendation with the reasons and the records it relied on",
        `${who.name} sees the recommendation on the record, beside the facts it is based on`,
        `${who.name} accepts it, changes it or sets it aside`,
        "The choice is recorded with the recommendation it answered",
      ],
      alternateFlows: ["The assistant is less than 70% sure: it says so and asks a person instead of recommending", "The data it needs is missing: it lists what is missing and makes no recommendation", "The assistant is switched off: the record is handled entirely by hand, with nothing lost"],
      rules: ["An assistant never changes a record on its own.", "It reads only what the user in front of it may see.", "Every recommendation and the answer to it are kept for audit."],
      postconditions: ["The recommendation, its reasons and the person's choice are in the record's history"],
      acceptanceCriteria: [
        { given: `${an(e.name)} the assistant can assess`, when: "it is created", then: "a recommendation with reasons appears on the record within 10 seconds" },
        { given: "a recommendation below 70% confidence", when: "it is produced", then: "it is shown as a question for a person, not as a recommendation" },
        { given: "a user who may not see a linked record", when: "they read the recommendation", then: "nothing from the hidden record appears in it" },
        { given: "a recommendation the user set aside", when: "the record is audited", then: "both the recommendation and the user's reason are shown" },
      ],
    });
  }

  // ---- Integrations
  for (const i of core.integrations) {
    const dir = i.direction === "Inbound" ? "receives from" : i.direction === "Outbound" ? "sends to" : "exchanges with";
    out.push({
      title: `Exchange data with ${i.name}`,
      actor: "System",
      description: `The application ${dir} ${i.name}: ${lc(stop(i.what))}.`,
      priority: "High",
      trigger: i.direction === "Outbound" ? "A record reaches the status that must be passed on." : `${i.name} has new or changed data.`,
      preconditions: [`The connection to ${i.name} is configured and its credentials are valid`, "The fields exchanged are mapped and the mapping is approved"],
      mainFlow: [
        i.direction === "Outbound" ? `The application prepares the message for ${i.name}` : `${i.name} delivers its data, or the application asks for it on schedule`,
        "Each item is checked against the agreed format before anything is saved",
        "Valid items are applied, each marked with where it came from and when",
        "Items that fail are set aside with the reason; the rest go through",
        "The run is logged with counts of items read, applied and set aside",
      ],
      alternateFlows: [`${i.name} does not answer: the call is retried three times at growing intervals, then raised to the System Administrator`, "The same item arrives twice: it is applied once", "An item fails the format check: it waits in the exceptions queue for the Data Steward and nothing else is held up"],
      rules: ["Nothing from outside is saved without passing the format check.", "A failed exchange never leaves a record half updated.", "Credentials are held in the secrets store, never in the application's settings."],
      postconditions: ["Both systems hold the same value for every item exchanged", "The run and any exceptions are in the integration log"],
      acceptanceCriteria: [
        { given: `a valid item for ${i.name}`, when: "the exchange runs", then: "it is applied once and shows its source and time" },
        { given: "an item that fails the format check", when: "the exchange runs", then: "it is set aside with the reason and the other items are applied" },
        { given: `${i.name} unavailable`, when: "three retries have failed", then: "the System Administrator is told and the items wait to be sent again" },
        { given: "the same item sent twice", when: "the second copy arrives", then: "no duplicate record is created" },
      ],
    });
  }

  // ---- What every part of the application shares
  const M = low(main.plural);
  const boss = sponsor ?? viewer.name;
  out.push(
    {
      title: `Monitor ${core.domain} performance`,
      actor: boss,
      description: `${boss} sees volumes, ageing and exceptions for ${M} on one dashboard, and can open the records behind any figure without asking for a report.`,
      priority: "Medium",
      trigger: "A review meeting, or a threshold being crossed.",
      preconditions: [`${boss} has dashboard access`, "The records behind the figures are ones they may see"],
      mainFlow: ["Opens the dashboard", `Filters ${M} by status, owner, period or organisation unit`, "Opens a figure to see the records behind it", "Saves the view, or schedules it to arrive by email", "Exports the view for the review"],
      alternateFlows: ["A figure includes records the viewer may not see: those are left out and the figure says so", "An export is larger than the limit: it is produced in the background and the user is told when it is ready"],
      rules: ["A figure on the dashboard always equals the count of the records behind it.", "A scheduled report is sent only to people still entitled to the data."],
      postconditions: ["Any export is logged with who took it and how many rows"],
      acceptanceCriteria: [
        { given: "records changed in the last minute", when: "the dashboard is opened", then: "every figure reflects those changes" },
        { given: "a figure on the dashboard", when: "it is opened", then: "the list shows exactly that many records" },
        { given: "a scheduled report whose recipient lost access", when: "it is next sent", then: "that recipient is left off and the report's owner is told" },
      ],
    },
    {
      title: "Search, filter and saved views",
      actor: operator.name,
      description: `Every list can be searched by any field, filtered, sorted and saved as a view, so each person opens the application on the ${M} that matter to them.`,
      priority: "Medium",
      trigger: "A user needs to find a record or a set of records.",
      preconditions: ["The user is signed in"],
      mainFlow: ["Types a few words or a reference into search", "Narrows the list with filters on status, owner, date or any other field", "Chooses the columns and the order", "Saves the result as a view, for themselves or their team", "Opens on that view next time"],
      alternateFlows: ["Nothing matches: the list says so and offers to clear the filters", "A shared view refers to a field the user may not see: the column is left out for them"],
      rules: ["Search returns only records the user may see.", "A shared view never widens anyone's access."],
      postconditions: ["The view is stored against its owner"],
      acceptanceCriteria: [
        { given: "100,000 records in a list", when: "a filter is applied", then: "the first page is shown within 2 seconds" },
        { given: "a record the user may not see", when: "they search for its reference", then: "it is not returned" },
        { given: "a view shared with a team", when: "a team member opens it", then: "they see the same filters applied to the records they are entitled to" },
      ],
    },
    {
      title: "Notifications, reminders and escalation",
      actor: "System",
      description: "People are told when something needs them, reminded before a target time is missed, and their manager is told when it is.",
      priority: "High",
      trigger: "A record changes status, is assigned, or nears its target time.",
      preconditions: ["The event has a notification template", "The recipient has not switched that event off"],
      mainFlow: ["The system works out who needs to know from the record and its process", "Sends the message in the app, by email or by chat, as each person prefers", "Sends a reminder when three quarters of the target time has passed", "Raises the record to the manager when the target time is missed", "Records the missed target against the record"],
      alternateFlows: ["The recipient is away: the message goes to their delegate as well", "A person chose a daily digest: their messages are held and sent together", "An email is returned undelivered: the in-app message remains and the System Administrator is told"],
      rules: ["A message never contains more than the recipient may see in the application.", "Escalations cannot be switched off by the person being escalated."],
      postconditions: ["Each message is logged with when it was sent and when it was read"],
      acceptanceCriteria: [
        { given: "a record assigned to a user", when: "the assignment is saved", then: "they are told within one minute" },
        { given: "a record past its target time", when: "the hourly check runs", then: "it is raised to the owner's manager and listed under missed service targets" },
        { given: "a user who chose a daily digest", when: "several events happen in a day", then: "they receive one message listing all of them" },
      ],
    },
    {
      title: "Access, roles and delegation",
      actor: "System Administrator",
      description: "Access is asked for, approved and reviewed in the application. Each role sees and does only what it is meant to, and approval rights can be handed over for a set period.",
      priority: "High",
      trigger: "A person joins, moves, leaves, or will be away.",
      preconditions: ["The person exists in the corporate directory", "The role asked for exists and can be granted"],
      mainFlow: ["The person, or their manager, asks for a role and says why", "The manager approves, then the owner of the role", "The system grants the role and records who approved it", "Each quarter the manager confirms that each person still needs their access", "When someone leaves, their access is removed the same day and their open work is reassigned"],
      alternateFlows: ["The role conflicts with one the person already holds (raising and approving the same thing): the request is refused", "An approver will be away: they name a delegate for the period, and the delegation ends by itself", "A quarterly review is not completed in time: the access in question is suspended until it is"],
      rules: ["Nobody approves their own access.", "No one holds two roles that together let them raise and approve the same record.", "A delegation has an end date and cannot be passed on again."],
      postconditions: ["Every grant, change and removal of access is in the audit trail with its approver"],
      acceptanceCriteria: [
        { given: "a request for a role", when: "the requester is also its approver", then: "the approval is refused and passed to the next approver" },
        { given: "a user marked as a leaver in the directory", when: "the nightly check runs", then: "their access is removed and their open records are reassigned" },
        { given: "a delegation that has reached its end date", when: "the delegate opens the approval queue", then: "the delegated approvals are no longer offered" },
        { given: "each role", when: "it calls each service", then: "it is allowed exactly what the permissions table says and refused everything else" },
      ],
    },
    {
      title: "Audit trail and evidence",
      actor: "Internal Auditor",
      description: "Every change to every record is kept with who made it, when, and the value before and after. An auditor can read all of it and change none of it.",
      priority: "High",
      trigger: "A record is created, changed, approved, viewed or removed.",
      preconditions: ["The auditor holds the Internal Auditor role"],
      mainFlow: ["The system writes an audit entry as part of the same save as the change", "The auditor searches entries by record, person, period or kind of action", "Opens a record to see its full history in order", "Asks for an evidence pack for a period", "Receives a read-only pack that lists exactly what it contains"],
      alternateFlows: ["A record is under dispute or legal hold: it is locked against change until the hold is released", "An entry would exceed the retention period: it is archived, not deleted, and can still be searched"],
      rules: ["An audit entry cannot be changed or deleted by anyone.", "A change that cannot be audited is not saved.", "An evidence pack cannot be edited."],
      postconditions: ["The evidence pack and the request for it are themselves in the audit trail"],
      acceptanceCriteria: [
        { given: "a change to any field", when: "it is saved", then: "an audit entry holds the user, the time, the old value and the new value" },
        { given: "a System Administrator", when: "they try to edit or delete an audit entry", then: "the action is refused and the attempt is recorded" },
        { given: "a locked record", when: "anyone tries to change it", then: "the change is refused with the reason for the lock" },
      ],
    },
    {
      title: "Import, bulk change and export",
      actor: "Data Steward",
      description: `Records can be loaded from a file, changed in bulk and exported, each with checks: an import reports what it rejected, a bulk change is approved first, and a large export is controlled.`,
      priority: "Medium",
      trigger: "Records need to be loaded, corrected in number, or taken out for analysis.",
      preconditions: ["The file matches the published template", "The user may create or change the kind of record concerned"],
      mainFlow: ["The Data Steward uploads the file and maps its columns", "The system checks every row against the same rules as the entry form", "Shows how many rows would be accepted and why each of the others would not", "On confirmation, accepted rows are saved and rejected rows are returned in a file with the reason", "The run is logged with its counts"],
      alternateFlows: ["More than one row in ten is rejected: nothing is saved until the file is corrected", "A bulk change touches more than 500 records: it waits for a second person to approve it", "An export contains personal data: it needs a recorded purpose and is watermarked with the user's name"],
      rules: ["A row that fails a rule is never saved in part.", "A bulk change can be undone as one action for 30 days.", "Every export is logged with the user, the filters and the number of rows."],
      postconditions: ["The import, bulk change or export is in the log with its result"],
      acceptanceCriteria: [
        { given: "a file with valid and invalid rows", when: "it is imported", then: "the valid rows are saved and the others are returned with a reason for each" },
        { given: "a bulk change to 600 records", when: "it is submitted", then: "nothing changes until a second person approves it" },
        { given: "an export of more than 10,000 rows", when: "it is requested", then: "it is produced in the background and logged with the user's name" },
      ],
    },
    {
      title: "Retention, archiving and personal data requests",
      actor: "Compliance Officer",
      description: "Each kind of record is kept for as long as its retention policy says, then archived or anonymised. A person's request to see, correct or remove their data is handled within the legal time limit.",
      priority: "Medium",
      trigger: "A record passes its retention period, or a person makes a request about their data.",
      preconditions: ["A retention policy is approved for the kind of record", "The requester's identity has been confirmed"],
      mainFlow: ["The nightly job finds records past their retention period", "Records under a lock or an open dispute are skipped and listed", "The rest are archived or anonymised as the policy says", "For a personal data request, the system gathers everything held about the person", "The Compliance Officer reviews it, answers the request and records the outcome"],
      alternateFlows: ["Erasure is asked for but the law requires the record to be kept: the request is refused in part, with the legal basis recorded", "A request is close to its legal deadline: it is raised to the Compliance Officer's manager"],
      rules: ["No record is removed while it is locked or in dispute.", "Anonymising a record keeps its figures for reporting and removes what identifies the person.", "A personal data request is answered within 30 days."],
      postconditions: ["The archive run and each personal data request are logged with their outcome"],
      acceptanceCriteria: [
        { given: "a record past its retention period and not locked", when: "the nightly job runs", then: "it is archived or anonymised as its policy says" },
        { given: "a record past its retention period but locked", when: "the nightly job runs", then: "it is left unchanged and listed as skipped" },
        { given: "a personal data request received 25 days ago and still open", when: "the daily check runs", then: "it is escalated" },
      ],
    },
  );
  return out;
}
