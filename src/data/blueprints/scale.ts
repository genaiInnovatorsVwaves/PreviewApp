import type { BusinessRule, WorkflowItem, WorkflowStep } from "../types";
import { A, E, R, type Blueprint, type BpEntity, type BpRole } from "./blueprint";

/**
 * A blueprint names an application's core records. A system that runs in production holds far
 * more than those: every record that moves through statuses keeps its status changes, approvals,
 * files and comments; reference data keeps its change records; and the platform brings its own
 * tables for people, access, notifications, reporting, integrations and audit. This adds all of
 * that around the core, with the processes, rules, roles and assistants that go with it.
 */

const low = (s: string) => s.toLowerCase();
const an = (s: string) => `${/^[aeiou]/i.test(s) ? "an" : "a"} ${s.toLowerCase()}`;
const An = (s: string) => `${/^[aeiou]/i.test(s) ? "An" : "A"} ${s.toLowerCase()}`;
const APPROVAL = /approv|review|sign|accept|verif|authori|validat|certif|audit|qualif/i;

type Step = [label: string, type: WorkflowStep["type"], actor: string];
type Note = [event: string, channel: string, recipient: string];

function wf(title: string, description: string, trigger: string, sla: string, level: string, steps: Step[], rules: string[], notes: Note[]): WorkflowItem {
  return {
    title,
    description,
    trigger,
    sla,
    level,
    personas: new Set(steps.map((s) => s[2]).filter((a) => a !== "System")).size,
    rules,
    notifications: notes.map(([event, channel, recipient]) => ({ event, channel, recipient })),
    steps: steps.map(([label, type, actor]) => ({ label, type, actor })),
  };
}

const rule = (name: string, entity: string, trigger: string, condition: string, enforcement: string, severity: BusinessRule["severity"], description: string): BusinessRule => ({ name, entity, description, trigger, condition, enforcement, severity });

// ------------------------------------------------------------------ Roles every production system has
const PLATFORM_ROLES: BpRole[] = [
  R("System Administrator", "admin", "Manages users, roles, settings and integrations"),
  R("Security Administrator", "admin", "Reviews access, sign-in activity and security policy"),
  R("Data Steward", "operator", "Owns reference data and data quality; runs imports and corrections"),
  R("Internal Auditor", "viewer", "Reads every record and its full history; changes nothing"),
  R("Compliance Officer", "viewer", "Checks that approvals, retention and privacy rules are followed"),
  R("Reporting Analyst", "viewer", "Builds and schedules reports and dashboards"),
  R("Support Analyst", "viewer", "Investigates problems users report, without changing business records"),
];

// ------------------------------------------------------------------ Tables the platform brings
const PLATFORM_ENTITIES: BpEntity[] = [
  // People and access
  E("Role", "A named set of permissions granted to users", "role name, description:long, level:Operator/Approver/Viewer/Administrator, assignable:bool"),
  E("Permission", "One thing a role may do to one kind of record", "role>Role, record type, action:View/Create/Edit/Delete/Approve, granted by, granted on:date"),
  E("Team", "A group of users who share a queue of work", "team name, lead, organisation unit>Organisation unit, members:num, active:bool"),
  E("Team member", "A user's place in a team", "team>Team, user, joined on:date, backup for"),
  E("Organisation unit", "A department, region or business unit that records belong to", "unit name, unit code, parent unit, head, cost code"),
  E("Delegation", "Approval rights handed to a colleague for a period", "from user, to user, starts on:date, ends on:date, covers:All approvals/Selected record types, reason:long"),
  E("Access request", "A request for a role, with who approved it", "requested for, role>Role, justification:long, requested on:date, decision:Pending/Approved/Rejected, decided by"),
  E("Access review", "A periodic check that each user still needs their access", "review period, reviewer, users reviewed:num, access removed:num, completed on:date"),
  E("User session", "One signed-in session, for security review", "user, signed in at:datetime, signed out at:datetime, device, network address, ended by:User/Timeout/Administrator"),
  E("Sign-in attempt", "Each attempt to sign in, successful or not", "user, attempted at:datetime, result:Success/Wrong credentials/Locked/Blocked location, network address"),
  E("API client", "A system allowed to call this application's services", "client name, owner, scope:Read only/Read and write, issued on:date, expires on:date, active:bool"),
  // Notifications
  E("Notification", "A message sent to a person about a record", "recipient, subject, channel:In-app/Email/Chat, sent at:datetime, read at:datetime, about record"),
  E("Notification template", "The wording of a notification, with its placeholders", "template name, channel:In-app/Email/Chat, subject, body:long, language:English/French/German/Spanish, active:bool"),
  E("Notification preference", "How each user wants to be told about each kind of event", "user, event type, channel:In-app/Email/Chat/None, digest:Immediately/Daily/Weekly"),
  E("Escalation", "A record raised to a manager because it waited too long", "about record, raised to, raised at:datetime, level:num, reason:Target time missed/Approver absent/Repeated rejection, resolved at:datetime"),
  E("Missed service target", "A record that was not completed within its target time", "about record, service target, target time, actual time, missed by, owner at the time"),
  // Audit and data governance
  E("Audit entry", "One change to one record: who, when, and the value before and after", "record type, record reference, action:Created/Changed/Deleted/Approved/Viewed, field, old value, new value, changed by, changed at:datetime"),
  E("Retention policy", "How long each kind of record is kept before it is archived or removed", "record type, keep for months:num, then:Archive/Anonymise/Delete, legal basis:long, approved by"),
  E("Archive run", "One run of the job that archives records past their retention period", "started at:datetime, record type, records archived:num, records skipped:num, result:Completed/Completed with warnings/Failed"),
  E("Data request", "A person's request to see, correct or remove the data held about them", "requester, request type:Access/Correction/Erasure, received on:date, due on:date, handled by, outcome:Open/Fulfilled/Refused"),
  E("Record lock", "A hold that stops a record changing, for a dispute, audit or legal reason", "record type, record reference, locked by, locked at:datetime, reason:long, released at:datetime"),
  // Reporting
  E("Saved view", "A user's saved filter, columns and sort order for a list", "view name, record type, owner, shared with:Only me/My team/Everyone, default view:bool"),
  E("Report definition", "A report: its data, filters, grouping and layout", "report name, record type, owner, grouping, filters:long, visibility:Private/Team/Everyone"),
  E("Report schedule", "When a report is produced and who receives it", "report>Report definition, frequency:Daily/Weekly/Monthly/Quarterly, recipients:long, format:PDF/Spreadsheet, next run:datetime"),
  E("Dashboard widget", "One chart or figure on a dashboard", "widget title, dashboard, chart type:Figure/Bar/Line/Table, source report>Report definition, position:num"),
  E("Export job", "A download of records, with who asked for it and how many rows", "requested by, record type, rows:num, format:Spreadsheet/CSV/PDF, requested at:datetime, result:Completed/Failed/Blocked"),
  // Data in and out
  E("Import run", "One file of records loaded into the application", "file name, record type, loaded by, started at:datetime, rows read:num, rows accepted:num, rows rejected:num, result:Completed/Completed with errors/Failed"),
  E("Import error", "A row an import rejected, and why", "import run>Import run, row number:num, field, value, reason:long"),
  E("Bulk update", "One change applied to many records at once, with its approval", "record type, requested by, records affected:num, change:long, approved by, applied at:datetime"),
  E("Integration endpoint", "A connection to another system", "system name, direction:Inbound/Outbound/Both ways, address, sign-in method:Service account/Certificate/Token, owner, active:bool"),
  E("Integration message", "One message exchanged with another system", "endpoint>Integration endpoint, direction:Inbound/Outbound, sent at:datetime, about record, result:Delivered/Retrying/Failed, attempts:num"),
  E("Webhook delivery", "One notification pushed to a subscribing system", "subscriber, event, sent at:datetime, response:Accepted/Rejected/Timed out, attempts:num"),
  E("Job run", "One run of a scheduled job", "job name, started at:datetime, finished at:datetime, records processed:num, result:Completed/Completed with warnings/Failed, message:long"),
  // Reference and configuration
  E("Reference list", "A list of allowed values used by a field", "list name, used by, owner, values:num, last changed:date"),
  E("Reference value", "One allowed value in a reference list", "list>Reference list, value, label, sort order:num, active:bool, effective from:date"),
  E("Business calendar", "Working days and hours used to calculate target times", "calendar name, region, working days, opens at, closes at, time zone"),
  E("Calendar exception", "A public holiday or shutdown day in a business calendar", "calendar>Business calendar, date:date, description, working:bool"),
  E("Currency", "A currency amounts can be recorded in", "currency code, name, symbol, decimal places:num, active:bool"),
  E("Exchange rate", "The rate used to convert between two currencies on a date", "from currency>Currency, to currency>Currency, rate:num, effective on:date, source"),
  E("Document template", "The layout of a letter, form or printout the application produces", "template name, used for, language:English/French/German/Spanish, version:num, approved by, active:bool"),
  E("Generated document", "A document produced from a template for one record", "template>Document template, about record, generated at:datetime, generated by, sent to, file name"),
  E("Application setting", "A configurable value that changes how the application behaves", "setting name, value, applies to, changed by, changed at:datetime, previous value"),
  E("Error log entry", "An unexpected failure, kept for support", "occurred at:datetime, screen or service, user, message:long, severity:Low/Medium/High, resolved:bool"),
];

/** The records kept alongside each core record. */
function supportingFor(e: BpEntity): BpEntity[] {
  const ref = `${low(e.name)}>${e.name}`;
  if (e.states.length < 3) return [E(`${e.name} change record`, `Each change to ${an(e.name)}, with the value before and after and who approved it`, `${ref}, field changed, old value, new value, changed by, changed at:datetime, approved by`)];
  const gated = e.states.some((s, i) => i > 0 && APPROVAL.test(s));
  return [
    E(`${e.name} status change`, `Each move of ${an(e.name)} from one status to the next, with who made it and why`, `${ref}, from status, to status, changed by, changed at:datetime, reason:long, time in previous status`),
    ...(gated ? [E(`${e.name} approval`, `Each approval decision on ${an(e.name)}, including who it was delegated from`, `${ref}, step:num, approver, decision:Approved/Rejected/Returned, decided at:datetime, comment:long, delegated from`)] : []),
    E(`${e.name} attachment`, `Files attached to ${an(e.name)}`, `${ref}, file name, file type:PDF/Image/Spreadsheet/Document/Other, size in KB:num, uploaded by, uploaded at:datetime, scan result:Clean/Quarantined/Pending`),
    E(`${e.name} comment`, `Notes and discussion on ${an(e.name)}`, `${ref}, author, posted at:datetime, comment:long, visible to:Everyone/Internal only, mentions`),
  ];
}

export interface Scaled {
  bp: Blueprint;
  /** Processes beyond the hand-written ones and the record lifecycles. */
  workflows: WorkflowItem[];
  /** Rules beyond the hand-written ones. */
  rules: BusinessRule[];
}

export function scaleBlueprint(core: Blueprint): Scaled {
  const operator = (core.roles.find((r) => r.level === "operator") ?? core.roles[0]).name;
  const approver = (core.roles.find((r) => r.level === "approver") ?? core.roles[core.roles.length - 1]).name;
  const main = core.entities[0];
  const taken = new Set(core.entities.map((e) => low(e.name)));
  const supporting = core.entities.flatMap(supportingFor).filter((e) => !taken.has(low(e.name)));
  supporting.forEach((e) => taken.add(low(e.name)));
  const platform = PLATFORM_ENTITIES.filter((e) => !taken.has(low(e.name)));
  const roleNames = new Set(core.roles.map((r) => low(r.name)));
  const roles = [...core.roles, ...PLATFORM_ROLES.filter((r) => !roleNames.has(low(r.name)))];
  const stateful = core.entities.filter((e) => e.states.length >= 3);
  const second = core.entities[1] ?? main;

  const agentNames = new Set(core.agents.map((a) => low(a.name)));
  const agents = [
    ...core.agents,
    ...[
      A("Duplicate Finder", main.name, `Compares a new ${low(main.name)} with existing ones and warns when it looks like a repeat`),
      A("Workload Balancer", main.name, `Suggests who should own a new ${low(main.name)}, from current workload and who handled similar ones before`),
      A("History Summariser", main.name, `Writes a short account of a ${low(main.name)}'s history for whoever picks it up next`),
      A("Data Quality Monitor", second.name, "Checks new and changed records for missing, inconsistent or out-of-range values and lists what to fix"),
      A("Document Reader", `${main.name} attachment`, "Reads an uploaded file and fills in the matching fields for a person to confirm"),
      A("Integration Fault Explainer", "Integration message", "Reads a failed integration message and says in plain words what went wrong and what to do"),
    ]
      .filter((a) => !agentNames.has(low(a.name)))
      // Only the general assistants this application has a use for: each application gets a different set.
      .filter((a, k, list) => {
        const h = [...main.name].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 11);
        const keep = Math.min(list.length, 2 + (h % 4));
        const order = list.map((_, x) => x).sort((x, y) => ((x * 7 + h) % 13) - ((y * 7 + h) % 13));
        return order.slice(0, keep).includes(k);
      }),
  ];

  // ---------------------------------------------------------------- Processes
  const perRecord: WorkflowItem[] = stateful.flatMap((e) => {
    const last = e.states[e.states.length - 1];
    const gate = e.states.find((s, i) => i > 0 && APPROVAL.test(s));
    const out: WorkflowItem[] = [];
    if (gate)
      out.push(
        wf(
          `${e.name} approval and escalation`,
          `Routes ${an(e.name)} to the right approver, covers absences through delegation, and escalates when a decision is late.`,
          `${An(e.name)} is submitted for ${low(gate)}.`,
          "Decision within 2 business days",
          "Automated with human approval",
          [
            [`${e.name} submitted`, "start", operator],
            ["Find the approver from limits and delegations", "process", "System"],
            ["Approver available?", "decision", "System"],
            ["Review the record and its history", "process", approver],
            ["Approve?", "decision", approver],
            ["Return with a reason", "process", approver],
            ["Escalate when the target time passes", "process", "System"],
            ["Record the decision and notify", "parallel", "System"],
            [`${e.name} ${low(gate)}`, "end", "System"],
          ],
          [`The person who created ${an(e.name)} cannot approve it.`, "An absent approver's work goes to their delegate.", "A decision later than the target time is escalated one level."],
          [
            [`${e.name} waiting for your decision`, "In-app", approver],
            [`${e.name} returned with a reason`, "In-app", operator],
            [`${e.name} approval overdue`, "Email", approver],
          ],
        ),
      );
    out.push(
      wf(
        `${e.name} correction`,
        `Corrects ${an(e.name)} after it is ${low(last)}: the original is kept, the change is approved, and everyone who relied on it is told.`,
        `A mistake is found in ${an(e.name)} that is already ${low(last)}.`,
        "3 business days",
        "Automated with human approval",
        [
          ["Correction requested", "start", operator],
          ["Record what is wrong and the evidence", "process", operator],
          ["Lock the original", "process", "System"],
          ["Approve the correction?", "decision", approver],
          ["Apply as a new version", "process", "System"],
          ["Notify everyone who received the original", "parallel", "System"],
          ["Correction complete", "end", "System"],
        ],
        [`${An(e.name)} that is ${low(last)} is never edited in place.`, "A correction needs a reason and an approver.", "The original stays available to auditors."],
        [
          [`${e.name} correction waiting for approval`, "In-app", approver],
          [`${e.name} corrected`, "Email", operator],
        ],
      ),
    );
    return out;
  });

  const shared: WorkflowItem[] = [
    wf("User access request", "Grants a person a role after their manager and the system administrator agree.", "A user asks for a role, or a manager asks for one on their behalf.", "1 business day", "Automated with human approval",
      [["Access requested", "start", operator], ["Check for conflicting roles", "process", "System"], ["Manager approves?", "decision", approver], ["Administrator approves?", "decision", "System Administrator"], ["Grant the role", "process", "System"], ["Tell the requester", "parallel", "System"], ["Access granted", "end", "System"]],
      ["A role that conflicts with one the user already holds needs the security administrator.", "Nobody approves their own access."],
      [["Access request waiting", "In-app", approver], ["Access granted", "Email", operator], ["Conflicting roles requested", "Email", "Security Administrator"]]),
    wf("Quarterly access review", "Every quarter each manager confirms that their people still need the access they hold; anything not confirmed is removed.", "The first working day of each quarter.", "10 business days", "Automated with human approval",
      [["Review opens", "start", "System"], ["List each user's roles for their manager", "process", "System"], ["Confirm or remove each role", "process", approver], ["All confirmed?", "decision", "System"], ["Remove unconfirmed access", "process", "System"], ["Sign off the review", "process", "Security Administrator"], ["Review closed", "end", "System"]],
      ["Access not confirmed by the deadline is removed.", "The review record is kept for audit."],
      [["Access review opened", "Email", approver], ["Access review overdue", "Email", "Security Administrator"], ["Access removed", "Email", operator]]),
    wf("Leaver access removal", "Removes a person's access the day they leave and reassigns the records they own.", "The identity provider reports that a user has left.", "Same day", "Fully automated",
      [["Leaver reported", "start", "System"], ["End sessions and disable sign-in", "process", "System"], ["List the records they own", "process", "System"], ["Reassign open records", "process", approver], ["Confirm removal", "process", "System Administrator"], ["Access removed", "end", "System"]],
      ["Sign-in is disabled before anything else.", "Every open record gets a new owner."],
      [["Records need a new owner", "In-app", approver], ["Leaver access removed", "Email", "Security Administrator"]]),
    wf("Approval delegation", "Hands a person's approvals to a colleague while they are away, and hands them back afterwards.", "An approver records planned absence.", "Immediate", "Fully automated",
      [["Delegation set", "start", approver], ["Check the delegate may approve these records", "process", "System"], ["Delegate allowed?", "decision", "System"], ["Route new approvals to the delegate", "process", "System"], ["End on the return date", "process", "System"], ["Delegation ended", "end", "System"]],
      ["A delegate must hold at least the same approval rights.", "Delegated decisions record both names."],
      [["You are covering approvals", "In-app", approver], ["Delegation ended", "In-app", approver]]),
    wf("Data import and validation", "Loads a file of records, rejects the rows that break a rule, and asks a person to approve the rest.", "A file is uploaded for import.", "4 hours", "Automated with human approval",
      [["File uploaded", "start", "Data Steward"], ["Check the layout and every row", "process", "System"], ["Any rows rejected?", "decision", "System"], ["Fix or drop rejected rows", "process", "Data Steward"], ["Approve the load?", "decision", approver], ["Load the accepted rows", "process", "System"], ["Import complete", "end", "System"]],
      ["Nothing is loaded until every row has been checked.", "Each rejected row states its reason.", "An import can be undone as one unit for 7 days."],
      [["Import has rejected rows", "In-app", "Data Steward"], ["Import waiting for approval", "In-app", approver], ["Import complete", "Email", "Data Steward"]]),
    wf("Bulk update approval", "Applies one change to many records only after a second person has seen exactly which records it will touch.", "A user asks to change more than 50 records at once.", "1 business day", "Automated with human approval",
      [["Bulk change requested", "start", operator], ["Show the affected records", "process", "System"], ["Approve the change?", "decision", approver], ["Apply to every record", "process", "System"], ["Write an audit entry for each", "parallel", "System"], ["Bulk update complete", "end", "System"]],
      ["Changes to more than 50 records need a second person.", "Each record gets its own audit entry."],
      [["Bulk update waiting for approval", "In-app", approver], ["Bulk update applied", "In-app", operator]]),
    wf("Data export control", "Lets users download records, and holds large or sensitive exports for approval.", "A user asks to export records.", "2 hours", "Automated with human approval",
      [["Export requested", "start", operator], ["Count rows and check for personal data", "process", "System"], ["Above the limit?", "decision", "System"], ["Approve the export?", "decision", approver], ["Produce the file", "process", "System"], ["Log who downloaded what", "parallel", "System"], ["Export ready", "end", "System"]],
      ["Exports above 5,000 rows need approval.", "Every export is logged with the user and row count.", "Fields the user cannot see are left out."],
      [["Export waiting for approval", "In-app", approver], ["Export ready", "In-app", operator], ["Large export approved", "Email", "Compliance Officer"]]),
    wf("Scheduled report distribution", "Produces each scheduled report and sends it to the people entitled to see it.", "A report's scheduled time arrives.", "30 minutes", "Fully automated",
      [["Schedule due", "start", "System"], ["Run the report", "process", "System"], ["Remove recipients who lost access", "process", "System"], ["Report produced?", "decision", "System"], ["Send to recipients", "parallel", "System"], ["Report sent", "end", "System"]],
      ["A recipient who can no longer see the data is dropped from the list.", "A report that fails is retried once, then raised."],
      [["Scheduled report failed", "Email", "Reporting Analyst"], ["Recipient removed from a report", "In-app", "Reporting Analyst"]]),
    wf("Integration failure handling", "Retries a message another system did not accept, and raises it to a person when retries run out.", "A message to or from another system fails.", "1 hour", "Fully automated",
      [["Message failed", "start", "System"], ["Retry with increasing delay", "process", "System"], ["Delivered?", "decision", "System"], ["Explain the fault in plain words", "process", "System"], ["Fix and resend", "process", "Support Analyst"], ["Message delivered", "end", "System"]],
      ["A message is retried 5 times over 30 minutes.", "No message is dropped; a failed one waits for a person."],
      [["Integration message failed", "Email", "Support Analyst"], ["Integration down for 15 minutes", "Email", "System Administrator"]]),
    wf("Reference data change", "Changes a list of allowed values only after its owner approves, and applies it from an agreed date.", "A change to a reference list is proposed.", "2 business days", "Automated with human approval",
      [["Change proposed", "start", "Data Steward"], ["Show which records use the value", "process", "System"], ["Owner approves?", "decision", approver], ["Apply from the effective date", "process", "System"], ["Tell the teams affected", "parallel", "System"], ["Change live", "end", "System"]],
      ["A value in use is retired, never deleted.", "Every change has an effective date."],
      [["Reference change waiting for approval", "In-app", approver], ["Reference list changed", "Email", operator]]),
    wf("Record archival and retention", "Archives records that have passed their retention period, and skips any that are locked.", "The nightly retention job runs.", "Overnight", "Fully automated",
      [["Retention job starts", "start", "System"], ["Find records past their retention period", "process", "System"], ["Locked for dispute or audit?", "decision", "System"], ["Archive or anonymise", "process", "System"], ["Report what was archived", "process", "System"], ["Review the run", "process", "Compliance Officer"], ["Run complete", "end", "System"]],
      ["A locked record is never archived.", "Each kind of record has its own retention period."],
      [["Retention run complete", "Email", "Compliance Officer"], ["Retention run failed", "Email", "System Administrator"]]),
    wf("Personal data request", "Handles a person's request to see, correct or remove the data held about them, within the legal deadline.", "A data request is received.", "30 calendar days", "Automated with human approval",
      [["Request received", "start", "Compliance Officer"], ["Confirm the requester's identity", "process", "Compliance Officer"], ["Find every record about them", "process", "System"], ["Any legal reason to refuse?", "decision", "Compliance Officer"], ["Fulfil the request", "process", "System"], ["Send the response", "process", "Compliance Officer"], ["Request closed", "end", "System"]],
      ["Identity is confirmed before any data is released.", "The deadline is tracked from the day the request arrives."],
      [["Data request due in 5 days", "Email", "Compliance Officer"], ["Data request fulfilled", "Email", "Compliance Officer"]]),
    wf("Service target breach escalation", "Raises any record that misses its target time, one management level at a time, until someone acts.", "A record passes its target time.", "Immediate", "Fully automated",
      [["Target time missed", "start", "System"], ["Record the breach", "process", "System"], ["Tell the owner and their manager", "parallel", "System"], ["Acted on within 24 hours?", "decision", "System"], ["Escalate one level", "process", "System"], ["Record the resolution", "process", approver], ["Breach closed", "end", "System"]],
      ["Each breach is recorded once, with the owner at the time.", "An unanswered escalation goes up one level every 24 hours."],
      [["Target time missed", "In-app", operator], ["Breach escalated to you", "Email", approver]]),
    wf("Record lock for dispute or audit", "Freezes a record while it is disputed or under audit, and releases it with a recorded reason.", "A lock is requested on a record.", "Same day", "Automated with human approval",
      [["Lock requested", "start", "Internal Auditor"], ["Approve the lock?", "decision", "Compliance Officer"], ["Freeze the record and its files", "process", "System"], ["Tell the owner", "parallel", "System"], ["Release with a reason", "process", "Compliance Officer"], ["Lock released", "end", "System"]],
      ["A locked record cannot be changed, archived or deleted.", "Only the compliance officer releases a lock."],
      [["Record locked", "In-app", operator], ["Record lock released", "In-app", operator]]),
    wf("Notification template change", "Changes the wording of a message only after review, so nothing misleading reaches users or customers.", "A notification template is edited.", "1 business day", "Automated with human approval",
      [["Template edited", "start", "System Administrator"], ["Check placeholders still resolve", "process", "System"], ["Preview with a real record", "process", "System Administrator"], ["Approve the wording?", "decision", approver], ["Publish the new version", "process", "System"], ["Template live", "end", "System"]],
      ["A template with a broken placeholder cannot be published.", "The previous version is kept and can be restored."],
      [["Template waiting for approval", "In-app", approver], ["Template published", "In-app", "System Administrator"]]),
    wf("Security incident response", "Contains suspicious sign-in activity, tells the security administrator, and records what was done.", "Repeated failed sign-ins, or a sign-in from a blocked location.", "15 minutes", "Automated with human approval",
      [["Suspicious activity detected", "start", "System"], ["Lock the account and end sessions", "process", "System"], ["Review the activity", "process", "Security Administrator"], ["Real incident?", "decision", "Security Administrator"], ["Reset credentials and restore access", "process", "System Administrator"], ["Record the incident", "process", "Security Administrator"], ["Incident closed", "end", "System"]],
      ["Five failed sign-ins lock the account.", "Every incident is recorded, including false alarms."],
      [["Account locked", "Email", "Security Administrator"], ["Your account was locked", "Email", operator]]),
    wf("Application setting change", "Changes a setting that affects behaviour only with a second approval, and records the value before and after.", "A system administrator changes a setting.", "1 business day", "Automated with human approval",
      [["Setting change proposed", "start", "System Administrator"], ["Show what the change affects", "process", "System"], ["Second administrator approves?", "decision", "Security Administrator"], ["Apply the setting", "process", "System"], ["Record old and new value", "process", "System"], ["Setting changed", "end", "System"]],
      ["No administrator approves their own setting change.", "The previous value can be restored in one step."],
      [["Setting change waiting for approval", "In-app", "Security Administrator"], ["Setting changed", "Email", "System Administrator"]]),
    wf("Audit evidence pack", "Gathers the records, approvals and change history an auditor asks for into one read-only pack.", "An auditor requests evidence for a period.", "2 business days", "Automated with human approval",
      [["Evidence requested", "start", "Internal Auditor"], ["Collect records and their history", "process", "System"], ["Check nothing is missing", "process", "Compliance Officer"], ["Release to the auditor?", "decision", "Compliance Officer"], ["Produce the read-only pack", "process", "System"], ["Pack delivered", "end", "System"]],
      ["An evidence pack cannot be edited.", "Every pack lists exactly what it contains."],
      [["Evidence pack ready", "Email", "Internal Auditor"], ["Evidence request waiting", "In-app", "Compliance Officer"]]),
  ];

  // ---------------------------------------------------------------- Rules
  const perRecordRules: BusinessRule[] = core.entities.flatMap((e) => {
    const one = low(e.name);
    if (e.states.length < 3)
      return [
        rule(`${e.name} in use cannot be deleted`, e.plural, `A delete of ${an(e.name)} is requested`, "Another record still refers to it", "Blocks the delete and offers to retire it instead", "High", `${An(e.name)} that other records refer to is retired, not deleted, so history stays intact.`),
        rule(`Changes to ${one} data are recorded`, e.plural, `${An(e.name)} is saved`, "Any field changed", "Writes a change record with the value before and after", "Medium", `Every change to ${an(e.name)} is kept with who made it and what it was before.`),
      ];
    const last = e.states[e.states.length - 1];
    const gate = e.states.find((s, i) => i > 0 && APPROVAL.test(s));
    const link = e.fields.find((f) => f.type === "ref");
    const dates = e.fields.filter((f) => f.type === "date");
    return [
      rule(`${e.name} is read-only once ${low(last)}`, e.plural, `An edit to ${an(e.name)} is attempted`, `Its status is ${last}`, "Blocks the edit and offers a correction instead", "High", `${An(e.name)} that is ${low(last)} cannot be edited; a mistake is fixed through a correction that keeps the original.`),
      ...(gate ? [rule(`The creator of ${an(e.name)} cannot approve it`, e.plural, `${An(e.name)} is approved`, "The approver is the person who created it", "Blocks the approval and routes it to another approver", "Critical", `Creating and approving ${an(e.name)} are always done by two different people.`)] : []),
      ...(e.exits.length ? [rule(`${e.name} needs a reason to become ${low(e.exits[0])}`, e.plural, `${An(e.name)} moves to ${e.exits.join(" or ")}`, "No reason has been entered", "Blocks the move until a reason is recorded", "Medium", `Moving ${an(e.name)} to ${e.exits.join(" or ")} always carries a recorded reason.`)] : []),
      rule(`A likely duplicate ${one} is flagged`, e.plural, `${An(e.name)} is created`, "Another one matches on its key fields", "Warns the user and shows the match before saving", "Medium", `A new ${one} that closely matches an existing one is shown to the user before it is saved.`),
      rule(`${e.name} always has an active owner`, e.plural, "A user is deactivated, or an owner is changed", `The owner of an open ${one} is no longer active`, "Reassigns to the owner's manager and notifies them", "High", `An open ${one} is never left with an owner who can no longer sign in.`),
      rule(`${e.name} waiting past its target is escalated`, e.plural, "Checked every 15 minutes", "It has stayed in one status longer than the target time", "Records a missed target and notifies the owner's manager", "High", `${An(e.name)} that waits too long in one status is raised to the next level.`),
      ...(link ? [rule(`${e.name} cannot link to an inactive ${low(link.ref!)}`, e.plural, `${An(e.name)} is saved`, `The ${low(link.ref!)} it refers to is closed or inactive`, "Blocks the save and names the problem", "Medium", `${An(e.name)} can only refer to ${an(link.ref!)} that is still in use.`)] : []),
      ...(dates.length >= 2 ? [rule(`${dates[1].label} cannot be before ${low(dates[0].label)} on ${an(e.name)}`, e.plural, `${An(e.name)} is saved`, `${dates[1].label} is earlier than ${low(dates[0].label)}`, "Blocks the save and highlights both dates", "Low", `The dates on ${an(e.name)} must be in a possible order.`)] : []),
    ];
  });

  const sharedRules: BusinessRule[] = [
    rule("Five failed sign-ins lock the account", "Sign-in attempts", "A sign-in fails", "It is the fifth failure in 15 minutes", "Locks the account and tells the security administrator", "Critical", "Repeated failed sign-ins lock the account until an administrator reviews it."),
    rule("A session ends after 30 minutes without activity", "User sessions", "Checked every minute", "No activity for 30 minutes", "Ends the session; unsaved work is kept as a draft", "High", "Idle sessions are closed so an unattended screen cannot be used."),
    rule("Conflicting roles cannot be held together", "Access requests", "A role is requested", "The user holds a role that conflicts with it", "Routes the request to the security administrator", "Critical", "Roles that together would let one person create and approve the same record are not granted without review."),
    rule("Nobody approves their own access", "Access requests", "An access request is approved", "The approver is the person it is for", "Blocks the approval", "Critical", "Access is always approved by someone other than the person receiving it."),
    rule("Unconfirmed access is removed after a review", "Access reviews", "An access review closes", "A role was not confirmed by the manager", "Removes the role and tells the user", "High", "Access that a manager does not confirm in the quarterly review is taken away."),
    rule("A delegate must hold the same approval rights", "Delegations", "A delegation is saved", "The delegate cannot approve one of the record types covered", "Blocks the delegation and lists what is missing", "High", "Approvals can only be handed to someone already entitled to make them."),
    rule("Exports above 5,000 rows need approval", "Export jobs", "An export is requested", "It would contain more than 5,000 rows", "Holds the export for approval", "High", "Large downloads are approved by a second person and logged."),
    rule("Personal data is masked for roles without a need", "Export jobs", "A record is shown or exported", "The user's role has no need to see personal data", "Shows the field masked", "Critical", "Personal data is visible only to roles that need it for their work."),
    rule("An import loads nothing until every row is checked", "Import runs", "An import is started", "Any row has not been validated", "Holds the load", "High", "A file is validated completely before any of it is saved."),
    rule("Bulk changes above 50 records need a second person", "Bulk updates", "A bulk update is requested", "It affects more than 50 records", "Holds it for approval and shows the records affected", "High", "One person cannot change many records at once without another seeing the list."),
    rule("A failed message is retried, never dropped", "Integration messages", "A message fails", "Fewer than 5 attempts have been made", "Retries with increasing delay, then raises it to support", "High", "Messages to and from other systems are retried and then handed to a person."),
    rule("A reference value in use is retired, not deleted", "Reference values", "A delete is requested", "At least one record uses the value", "Marks the value inactive from a date", "Medium", "Allowed values are retired so existing records keep their meaning."),
    rule("Locked records cannot be changed or archived", "Record locks", "A change, archive or delete is attempted", "The record has an open lock", "Blocks the action and names who placed the lock", "Critical", "A record under dispute or audit stays exactly as it was."),
    rule("Records are archived when their retention period ends", "Retention policies", "The nightly retention job", "A record is older than its retention period and not locked", "Archives or anonymises it", "High", "Each kind of record is kept only as long as its policy says."),
    rule("A personal data request is answered within 30 days", "Data requests", "Checked daily", "A request is 25 days old and still open", "Alerts the compliance officer", "Critical", "Requests from people about their own data are tracked against the legal deadline."),
    rule("Every change writes an audit entry", "Audit entries", "Any record is created, changed, approved or deleted", "Always", "Writes who, when, and the value before and after", "Critical", "Nothing changes without a permanent record of who changed it."),
    rule("Audit entries cannot be changed", "Audit entries", "An edit or delete of an audit entry is attempted", "Always", "Blocks it for every role, administrators included", "Critical", "The audit trail is append-only."),
    rule("Uploaded files are scanned before they can be opened", main.states.length >= 3 ? `${main.name} attachments` : "Generated documents", "A file is uploaded", "The scan has not finished or found a problem", "Keeps the file quarantined", "High", "A file cannot be opened until it has passed a virus scan."),
    rule("A template with a broken placeholder cannot be published", "Notification templates", "A template is published", "A placeholder does not match any field", "Blocks publishing and names the placeholder", "Medium", "Messages never go out with unfilled placeholders."),
    rule("Setting changes need a second administrator", "Application settings", "A setting is changed", "The same administrator proposed and approved it", "Blocks the change", "High", "No single administrator can change how the application behaves."),
    rule("Target times count working hours only", "Business calendars", "A target time is calculated", "The period includes a non-working day", "Leaves that time out of the count", "Medium", "Target times follow the business calendar, including public holidays."),
    rule("Amounts are converted at the rate for the day", "Exchange rates", "An amount in another currency is saved", "A rate exists for that date", "Stores both the original amount and the converted one", "Medium", "Currency amounts are converted at the rate in force on the record's date."),
    rule("An API client is disabled when its credentials expire", "API clients", "Checked hourly", "The expiry date has passed", "Rejects its calls and tells the owner", "High", "Systems calling this application must renew their credentials."),
    rule("A scheduled report drops recipients who lost access", "Report schedules", "A scheduled report is sent", "A recipient can no longer see the data", "Removes them and tells the report's owner", "High", "Reports are only ever sent to people still entitled to the data."),
  ];

  return {
    bp: { ...core, entities: [...core.entities, ...supporting, ...platform], roles, agents },
    workflows: [...perRecord, ...shared],
    rules: [...perRecordRules, ...sharedRules],
  };
}
