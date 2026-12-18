import type { AccessRole, AIAgentItem, BusinessRule, ChatMessage, WorkflowItem } from "../types";
import type { Blueprint, BpEntity } from "./blueprint";

/**
 * The two long conversations behind a project, written from the application's own content so
 * every message is about something real in it, and phrased the way a person and an assistant
 * actually talk: reacting to what was just said, in everyday words, without repeating a formula.
 *   Think:  discovery. Problems, people, records, rules, integrations, then sign-off.
 *   Create: the build. Each part reported as it is built, questioned, adjusted and tested.
 * For a modernized system the same ground is covered as questions about what the old code does.
 */

export interface ConversationContext {
  title: string;
  bp: Blueprint;
  modernize: boolean;
  sponsor: string;
  operator: string;
  approver: string;
  workflows: WorkflowItem[];
  rules: BusinessRule[];
  roles: AccessRole[];
  agents: AIAgentItem[];
  features: number;
  services: number;
  /** Every kind of record the application holds: the core ones plus supporting and platform records. */
  records: number;
  /** Tables in the data model. */
  tables: number;
  /** Hand-written opening and closing exchanges, when the project has them. */
  opening: ChatMessage[];
  closing: ChatMessage[];
}

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const noDot = (s: string) => s.replace(/[.\s]+$/, "");
const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const an = (s: string) => `${/^[aeiou]/i.test(s) ? "an" : "a"} ${s.toLowerCase()}`;
const pick = <T,>(xs: T[], i: number) => xs[i % xs.length];
const APPROVAL = /approv|review|sign|accept|verif|authori|validat|certif|audit|qualif/i;

function fieldsOf(e: BpEntity, n = 6) {
  return list(e.fields.slice(0, n).map((f) => f.label.toLowerCase()));
}
function linksOf(e: BpEntity) {
  const refs = e.fields.filter((f) => f.type === "ref").map((f) => an(f.ref!));
  return refs.length ? ` Each one ties back to ${list(refs)}.` : "";
}
function allowed(r: AccessRole): { can: string; cannot: string } {
  // Named by the records the role works on, so the chat agrees with the permissions table.
  const lowRes = (p: AccessRole["permissions"][number]) => p.resource.toLowerCase();
  const business = r.permissions.filter((p) => !/ (comments|attachments|status changes|approvals|change records)$|saved views|notification preferences|access requests|export jobs|dashboard widgets|data requests/i.test(p.resource));
  const works = business.filter((p) => p.create || p.update).map(lowRes);
  const approves = business.filter((p) => p.approve).map(lowRes);
  const short = (xs: string[]) => (xs.length > 4 ? `${xs.slice(0, 3).join(", ")} and ${xs.length - 3} more` : list(xs));
  const parts = [
    "view every record",
    ...(works.length ? [`create and edit ${short(works)}`] : []),
    ...(approves.length ? [`approve ${short(approves)}`] : []),
  ];
  if (parts.length === 1) return { can: "view only", cannot: "" };
  return { can: list(parts), cannot: "change anything else" };
}
/** "by email", "in the app", "by text message". */
const via = (channel: string) => (/in-app/i.test(channel) ? "in the app" : `by ${channel.toLowerCase()}`);
const flowWord = (d: string) => (d === "Bidirectional" ? "reading and writing" : d === "Inbound" ? "read-only" : "send-only");

export function thinkConversation(c: ConversationContext): ChatMessage[] {
  const { bp, modernize: m } = c;
  const out: ChatMessage[] = [];
  const u = (text: string) => out.push({ role: "user", text });
  const a = (text: string) => out.push({ role: "ai", text });

  // The request, then what it will affect, the go-ahead, and how the work will be done.
  const [request, ...restOfOpening] = c.opening;
  if (request) out.push(request);
  const ins = bp.integrations.filter((x) => x.direction !== "Outbound").map((x) => x.name);
  const outs = bp.integrations.filter((x) => x.direction !== "Inbound").map((x) => x.name);
  if (m) {
    a(
      [
        "Happy to. Before I open anything, let me be clear about what this analysis will and won't touch, so there are no surprises:",
        [
          "- **The running system:** I won't touch it. I work on a copy of the source code, so nothing gets changed, deployed or restarted.",
          `- **What I'll read:** all of the source code, ${/cobol|mainframe|jcl|cics/i.test(`${c.title} ${bp.domain} ${bp.tagline ?? ""}`) ? "the job and screen definitions" : "its configuration and page templates"}, and the database structure for ${c.title}.`,
          "- **Customer data:** I look at how the data is structured, not at the records themselves.",
          "- **What you'll get back:** 14 documents covering requirements, design, interfaces and tests. Every statement links to the code it came from.",
          `- **Who I'll need:** ${list(c.roles.slice(0, 3).map((r) => r.name))}, to confirm the rules I find are still what the business wants.`,
          "- **How long:** up to a day for a system this size. It runs unattended, and you can watch each step as it goes.",
          "- **Risk:** low. Where the code doesn't fully explain a rule, I'll list it as a question for you. I won't guess.",
        ].join("\n"),
        "Are you comfortable with me going ahead on that basis?",
      ].join("\n\n"),
    );
    u("Yes, go ahead. Keep it read-only, and I want every rule traceable back to the code.");
    a(
      [
        "Will do, on both counts. Here's how I'll go about it:",
        [
          "- **First, copy the repository,** with its full history.",
          "- **Then read the code,** to work out what every module, job and screen actually does.",
          "- **Map the dependencies:** what calls what, and which outside systems are involved.",
          "- **Work out the design:** this is where the business rules come out, and how data moves.",
          "- **Finally, write the documents** from everything I've learned.",
        ].join("\n"),
        `You can watch it happen under "How it was analysed". When it's finished I'll give you the headlines here and we can go through the documents together. Nothing gets rebuilt until you've approved them.`,
      ].join("\n\n"),
    );
  } else {
    a(
      [
        "Thanks, that's a clear picture. Before we get into the detail, let me play back what I think this touches, so we agree on the size of it:",
        [
          `- **People:** ${c.roles.length} roles will work differently, from ${c.roles[0].name} to ${c.roles[c.roles.length - 1].name}.`,
          `- **What it replaces:** ${list(bp.tools.map((t) => t.toLowerCase()))}.`,
          `- **What it will hold:** ${list(bp.entities.slice(0, 5).map((e) => e.plural.toLowerCase()))}${bp.entities.length > 5 ? `, plus ${bp.entities.length - 5} supporting kinds of record` : ""}.`,
          ins.length ? `- **Systems it reads from:** ${list(ins)}.` : "",
          outs.length ? `- **Systems it writes to:** ${list(outs)}.` : "",
          `- **Decisions that move into the system:** approvals by the ${c.approver}, which happen by email today.`,
          `- **The main risk I can see:** your existing ${bp.entities[0].plural.toLowerCase()} are probably held inconsistently, so they'll need checking before we load them.`,
          "- **What stays as it is:** your other systems remain the source of truth for their own data.",
        ]
          .filter(Boolean)
          .join("\n"),
        "Does that sound like the right scope? If so, I'll start asking questions.",
      ].join("\n\n"),
    );
    u(`Yes, that's the scope. The ${c.sponsor} is sponsoring this and will sign off the requirements.`);
    a(
      [
        "Good to know. Here's how I'd like to run it:",
        [
          "- **We talk it through.** I'll ask about what's going wrong, who's involved, what you need to keep track of, the rules, and what it connects to.",
          "- **I write it up as we go.** Business requirements, product requirements, a feature specification and a test plan, all on the right of this screen.",
          `- **You approve.** I don't build anything until the ${c.sponsor} is happy with those documents.`,
          "- **Then I build and test,** one part at a time, and you can change your mind along the way.",
          "- **Release comes last,** with security checks, and later changes are each reviewed before they go live.",
        ].join("\n"),
        "Shall we start with what's not working today?",
      ].join("\n\n"),
    );
  }
  restOfOpening.forEach((msg, i) => out.push(i === 0 && msg.role === "ai" ? { ...msg, text: cap(msg.text.replace(/^(Understood|Got it)\.\s+/, "")) } : msg));

  // Problems
  a(m ? "While that runs, tell me what frustrates you most about the system today. I'll check each thing against what the code shows." : "So, what's going wrong today? Take them one at a time and I'll make sure each has an answer in the design.");
  bp.problems.forEach((p, i) => {
    u(pick([`The big one: ${low(p.title)}. ${p.detail}`, `Then there's this. ${p.detail}`, `Another thing: ${low(p.title)}. ${p.detail}`, `And honestly, ${low(p.title)}. ${p.detail}`], i));
    const goal = noDot(bp.outcomes[i % bp.outcomes.length]);
    a(
      m
        ? pick(
            [
              `Yes, I can see that in the code, and it explains a lot. I've written it up as a current problem. Here's what the rebuild aims for: ${low(goal)}.`,
              `That matches what I found. The new design tackles it head on: ${low(goal)}.`,
              `I thought that might come up. It's in the documents now, and this is what changes: ${low(goal)}.`,
              `Understood, and the code backs you up on that one. The fix in the rebuild: ${low(goal)}.`,
            ],
            i,
          )
        : pick(
            [
              `That's a painful one, and very fixable. Here's what I'd aim for: ${low(goal)}. I'll write it in as a requirement so we can test for it.`,
              `Right, I hear that a lot. I'll design for this: ${low(goal)}.`,
              `Got it. The way I'd close that gap: ${low(goal)}.`,
              `OK, that one's worth getting right. The goal: ${low(goal)}. I'll add a test so we know it's actually true once it's built.`,
            ],
            i,
          ),
    );
  });

  // People
  a(m ? "That's helpful, thanks. Now, who actually uses the system? I'd like to match the people to the permissions I'm finding in the code." : "That's helpful, thanks. Who's going to use this day to day? Tell me about each role and I'll work out what they should be able to do.");
  c.roles.forEach((r, i) => {
    const does = low(noDot(bp.roles[i]?.does ?? r.description));
    u(pick([`Start with the ${r.name}, who ${does}.`, `Then the ${r.name}. They're the one who ${does}.`, `There's also the ${r.name}: ${does}.`, `The ${r.name} ${does}.`, `And don't forget the ${r.name}, who ${does}.`], i));
    const al = allowed(r);
    a(
      pick(
        [
          `OK. I'd let the ${r.name} ${al.can}${al.cannot ? `, but not ${al.cannot}` : ""}. They'd see ${low(noDot(r.scope))}. Tell me if that's too generous.`,
          `Makes sense. So the ${r.name} can ${al.can}, limited to ${low(noDot(r.scope))}.`,
          `Got it. For the ${r.name} I'm thinking ${al.can}${al.cannot ? `, and I'd keep the ability to ${al.cannot} away from them` : ""}.`,
          `Right. The ${r.name} gets to ${al.can}${al.cannot ? ` and that's it: no ability to ${al.cannot}` : ""}.`,
          al.can === "view only" ? `And the ${r.name} gets read-only access to everything, with no ability to change anything.` : `And the ${r.name} can ${al.can}, covering ${low(noDot(r.scope))}.`,
        ],
        i,
      ),
    );
  });

  // Records
  a(
    m
      ? `The code keeps ${bp.entities.length} main kinds of record: ${list(bp.entities.map((e) => e.plural.toLowerCase()))}. Ask me about any of them and I'll tell you what the system really does with it.`
      : `Good, that gives me the people. Now what does it need to keep track of? From what you've said I think it's ${list(bp.entities.map((e) => e.plural.toLowerCase()))}. Let's go through them.`,
  );
  const talked = bp.entities.slice(0, 6);
  const restOfRecords = bp.entities.slice(6);
  talked.forEach((e, i) => {
    const more = e.fields.length > 6 ? `, plus ${e.fields.length - 6} more` : "";
    if (m) {
      u(pick([`What does it do with ${e.plural.toLowerCase()}?`, `Tell me about ${e.plural.toLowerCase()}.`, `And ${e.plural.toLowerCase()}?`, `How are ${e.plural.toLowerCase()} handled today?`, `What about ${e.plural.toLowerCase()}?`], i));
      a(
        pick(
          [
            `In the code, ${an(e.name)} is ${low(noDot(e.about))}. It holds ${e.fields.length} pieces of information, things like ${fieldsOf(e, 5)}.${linksOf(e)}`,
            `${cap(e.plural)} are central to it. Each one is ${low(noDot(e.about))}, and the system stores ${fieldsOf(e, 5)} among other things.${linksOf(e)}`,
            `That part of the code is quite tidy, actually. ${cap(an(e.name))} is ${low(noDot(e.about))}, with ${fieldsOf(e, 5)}.${linksOf(e)}`,
            `From what I've read, ${an(e.name)} is ${low(noDot(e.about))}. The main things kept on it are ${fieldsOf(e, 5)}.${linksOf(e)}`,
          ],
          i,
        ),
      );
      if (e.states.length) {
        u(pick(["What statuses can it be in?", "And how does one move from start to finish?", "What's its lifecycle?", "Which stages does it go through?"], i));
        a(
          pick(
            [
              `It goes ${e.states.join(", then ")}${e.exits.length ? `, and it can also end up as ${list(e.exits).replace(" and ", " or ")}` : ""}. In the old code these are single-letter codes; I've used the words in the documents.`,
              `${e.states.join(" to ")}${e.exits.length ? `, with ${list(e.exits)} as the other ways it can end` : ""}. Each move between them is in the feature specification, with the place in the code I read it from.`,
              `There are ${e.states.length + e.exits.length} statuses: ${list([...e.states, ...e.exits])}. I've documented what has to be true for each change.`,
            ],
            i,
          ),
        );
      } else {
        u("Does it have statuses?");
        a(pick(["No, it's reference information that other records point to. I've noted where it's read and where it gets changed.", "It doesn't. It's lookup data, so I've documented who can change it and what depends on it."], i));
      }
    } else {
      u(`${pick(["First,", "OK,", "Next up,", "Then", "Last one:"], i)} ${e.plural.toLowerCase()}. For us ${an(e.name)} is ${low(noDot(e.about))}.`);
      a(
        pick(
          [
            `Got it. For each one I'd capture ${fieldsOf(e)}${more}.${linksOf(e)} Anything you'd add?`,
            `OK. I'm thinking ${fieldsOf(e)}${more} for each ${e.name.toLowerCase()}.${linksOf(e)} Does that cover what people actually look at?`,
            `Makes sense. I'll hold ${fieldsOf(e)}${more}.${linksOf(e)}`,
            `Right, so ${fieldsOf(e)}${more}.${linksOf(e)} Tell me if I've missed something you report on.`,
            `Understood. I'd record ${fieldsOf(e)}${more}.${linksOf(e)}`,
          ],
          i,
        ),
      );
      if (e.states.length) {
        const gate = e.states.find((s, k) => k > 0 && APPROVAL.test(s));
        const path = `${e.states.join(", then ")}${e.exits.length ? `. It can also end up ${list(e.exits).toLowerCase()}` : ""}`;
        u(pick([`That's it. Status-wise it goes ${path}.`, `Looks right. It moves through ${path}.`, `Yes, that covers it. The steps are ${path}.`, `Good. It should go ${path}.`, `Nothing to add. It goes ${path}.`], i));
        a(
          gate
            ? pick(
                [
                  `Perfect. I'll make "${gate}" something only the ${c.approver} can do, and keep a history of every status change.`,
                  `Noted. Nobody but the ${c.approver} will be able to move it to ${gate}.`,
                  `OK, and I'll put the ${c.approver} in charge of the ${gate.toLowerCase()} step, so it can't be skipped.`,
                ],
                i,
              )
            : pick(
                [
                  `Noted. There's no sign-off on that path, so the ${c.operator} can move it along. I'll still log every change.`,
                  `OK. The ${c.operator} moves it through those steps, and each change is recorded with who and when.`,
                  `Fine. No approval needed there, but nothing can skip a step.`,
                ],
                i,
              ),
        );
      } else {
        u(pick(["No statuses on that one. It's reference information, it just has to be right.", "That one doesn't really have a status. It's just a list we need to keep accurate."], i));
        a(pick([`Fine, I'll keep it simple: no lifecycle, but every change is logged with who made it.`, `OK, reference data then. I'll still record who changes what.`], i));
      }
    }
  });

  if (restOfRecords.length) {
    u(m ? "And the rest? There must be more than that in there." : "That's the core. There's supporting information too, isn't there?");
    a(
      m
        ? `There is. Another ${restOfRecords.length} kinds of record sit around those: ${list(restOfRecords.map((e) => e.plural.toLowerCase()))}. I've documented each one the same way, with its fields, statuses and where it's used.`
        : `Yes, and I've picked those up from what you've described. ${restOfRecords.length} more: ${list(restOfRecords.map((e) => e.plural.toLowerCase()))}. Each one gets the same treatment: its fields, its statuses and who can change it. Have a look in the feature specification and tell me if any are wrong.`,
    );
    u(m ? "Good, that's the full picture." : "That's all of them. Carry on.");
  }

  // Rules
  a(m ? "Now the part I'd most like you to check: the business rules I've found written into the code. Tell me if any of these are news to you." : "Now the part I care most about getting right: the rules. What must this never get wrong?");
  c.rules.slice(0, 6).forEach((r, i) => {
    if (m) {
      u(pick([`Is it true that ${low(noDot(r.name))}?`, `Someone told me ${low(noDot(r.name))}. Is that actually in the code?`, `What about this one: ${low(noDot(r.name))}?`, `Does it really enforce that ${low(noDot(r.name))}?`, `And ${low(noDot(r.name))}?`, `One more. ${noDot(r.name)}?`], i));
      a(
        pick(
          [
            `It is. ${noDot(r.description)}. I've kept it exactly as it behaves today.`,
            `Yes, I found it. ${noDot(r.description)}.`,
            `That's real. ${noDot(r.description)}. In the rebuild, if ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}.`,
            `It does. ${noDot(r.description)}. I've marked it as read directly from the code.`,
            `Yes. ${noDot(r.description)}. Worth confirming with the business that it's still wanted.`,
            `Correct. ${noDot(r.description)}.`,
          ],
          i,
        ),
      );
    } else {
      u(pick([noDot(r.description) + ".", `Here's one we've been burned by. ${noDot(r.description)}.`, `Also: ${low(noDot(r.description))}.`, `This one matters to audit. ${noDot(r.description)}.`, `And ${low(noDot(r.description))}.`, `One more. ${noDot(r.description)}.`], i));
      a(
        pick(
          [
            `Agreed, that belongs in the system and not in people's heads. I'll build it so that if ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}.`,
            `Good one. When ${low(noDot(r.condition))}, the application ${low(noDot(r.enforcement))}.`,
            `OK. So whenever ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}. I'm treating that as ${r.severity.toLowerCase()}, so it can't be switched off quietly.`,
            `Understood. Here's how it'll behave: when ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}.`,
            `That's sensible. In practice, if ${low(noDot(r.condition))}, the application ${low(noDot(r.enforcement))}.`,
            `Yes, I'll enforce that. When ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}.`,
          ],
          i,
        ),
      );
    }
  });

  // Integrations
  a(m ? "The code talks to a few other systems. Can you tell me if these are all still in use?" : "What else does this need to talk to?");
  bp.integrations.slice(0, 5).forEach((it, i) => {
    u(m ? pick([`Is it still connected to ${low(it.name)}?`, `What does it exchange with ${low(it.name)}?`, `And ${low(it.name)}?`, `I assume ${low(it.name)} is in there somewhere?`, `Does it still use ${low(it.name)}?`], i) : pick([`${cap(it.name)}, definitely.`, `It'll need ${low(it.name)}.`, `We also rely on ${low(it.name)}.`, `And ${low(it.name)}.`, `Oh, and ${low(it.name)}.`], i));
    a(
      pick(
        [
          `Got it: ${low(it.name)}, for ${low(noDot(it.what))}. That's a ${flowWord(it.direction)} connection.`,
          `Sure. I'll connect to it for ${low(noDot(it.what))}, ${flowWord(it.direction)}.`,
          `Right, that's ${low(noDot(it.what))}. I'll also write down what happens if it's unavailable, so nothing gets lost.`,
          `Added. ${cap(noDot(it.what))}, ${flowWord(it.direction)}.`,
          `Yes, for ${low(noDot(it.what))}. I've listed it as something the project depends on.`,
        ],
        i,
      ),
    );
  });

  // Code Singularity assistants
  c.agents.slice(0, 4).forEach((ag, i) => {
    const does = low(noDot(ag.description));
    a(pick([`Can I suggest something? A Code Singularity assistant that ${does}. I'd call it the ${ag.name}.`, `There's a good place for Code Singularity help here too: something that ${does}.`, `One more idea, a "${ag.name}" that ${does}.`, `I'd also add an assistant that ${does}.`], i));
    u(pick(["I like that, as long as a person confirms before anything is saved.", "Good idea. Just keep a human making the final call.", "Yes, but it needs to explain its reasoning, not just hand over an answer.", "Agreed. And if it isn't sure, it should say so."], i));
  });

  // Workflows
  c.workflows.slice(0, 4).forEach((w, i) => {
    a(pick([`I've sketched the "${w.title}" workflow while we were talking. It's ${w.steps.length} steps across ${w.personas} roles, and I've set the target at ${low(w.sla)}.`, `I've also drawn "${w.title}": ${w.steps.length} steps, ${w.personas} roles involved. Target is ${low(w.sla)}.`, `One more workflow drafted, "${w.title}", with ${w.steps.length} steps.`], i));
    u(pick([`Just make sure of this: ${low(noDot(w.rules[0] ?? "every step is recorded"))}.`, "Great, I'll look at the diagram once it's built.", "Who gets told when it finishes?"], i));
    if (i % 3 === 0) a("It's in there, as a decision in the diagram, so it can't be bypassed.");
    if (i % 3 === 2) a(`The ${w.notifications[w.notifications.length - 1]?.recipient ?? c.sponsor}, ${via(w.notifications[w.notifications.length - 1]?.channel ?? "Email")}.`);
  });

  if (c.workflows.length > 4) a(`The other ${c.workflows.length - 4} workflows cover each record's lifecycle, its approvals and corrections, and the shared processes every system needs: access requests, imports, exports, retention and audit. I've drawn those from the statuses and roles we agreed.`);

  // Sign-off
  a(`I think that's everything I need. So we have ${bp.entities.length} main kinds of record (${c.records} with their supporting and platform records), ${c.roles.length} roles, ${c.rules.length} rules, ${c.workflows.length} workflows and ${c.agents.length} Code Singularity assistants.`);
  u(m ? "Good. Where do I read all of this?" : "Great. Can you write it all up so I can review it?");
  a(
    m
      ? `It's all on the right: business requirements, product requirements, the feature specification and the test plan, covering ${c.features} features. Each statement says whether I read it in the code or worked it out from it. The rest are under "All documents".`
      : `Already done, it's on the right: business requirements, product requirements, a feature specification and a test plan. ${c.features} features, each with its own tests. Ask me about anything in there, or tell me what to change.`,
  );
  u(m ? "I've been through them. They match how the business actually works." : "I've read them. That's exactly what we need.");
  return out;
}

export function createConversation(c: ConversationContext): ChatMessage[] {
  const { bp, modernize: m } = c;
  const out: ChatMessage[] = [];
  const u = (text: string) => out.push({ role: "user", text });
  const a = (text: string) => out.push({ role: "ai", text });

  const critical = c.rules.filter((r) => r.severity === "Critical").length;
  const writes = bp.integrations.filter((x) => x.direction !== "Inbound").map((x) => x.name);
  const reads = bp.integrations.filter((x) => x.direction !== "Outbound").map((x) => x.name);
  u(m ? "The documents are signed off. Before you rebuild anything, can you walk me through what it's going to touch?" : "The requirements are signed off. Before you start building, can you walk me through what this is going to touch?");
  a(
    [
      "Of course. Here's the full picture of what the build creates or touches:",
      [
        `- **Data:** ${c.tables} tables. ${bp.entities.length} main kinds of record, led by ${list(bp.entities.slice(0, 5).map((e) => e.plural.toLowerCase()))}, each with its status history, approvals, files and comments, plus the platform tables for access, notifications, reporting and audit.${m ? " I'll copy the existing records across and check them. The old system's data isn't altered." : " Nothing that exists today gets altered."}`,
        `- **Workflows:** ${c.workflows.length} of them. The main ones are ${list(c.workflows.slice(0, 4).map((w) => w.title.charAt(0).toLowerCase() + w.title.slice(1)))}${c.workflows.length > 4 ? "; the rest cover each record's lifecycle, approvals and corrections, and the shared processes for access, data and audit" : ""}.`,
        `- **People:** ${c.roles.length} roles get access, each limited to what we agreed.`,
        `- **Business rules:** ${c.rules.length} enforced, ${critical} of them critical.`,
        reads.length ? `- **Systems I read from:** ${list(reads)}. Read-only.` : "",
        writes.length ? `- **Systems I write to:** ${list(writes)}. Test connections only, until you approve the release.` : "",
        `- **Screens and API:** a dashboard, plus a list, a record page and a form for each main kind of record and the administration screens, backed by ${c.services} API endpoints.`,
        `- **Code Singularity assistants:** ${c.agents.length}. Each one advises a person and never acts on its own.`,
        m ? "- **The old system:** carries on running, untouched. Nothing is switched over at this stage." : "- **What I leave alone:** the connected systems' own data and settings.",
        `- **Risk:** ${writes.length > 1 ? "medium" : "low"}. The thing most likely to bite is ${m ? "a rule behaving slightly differently from the old system, so I run the same inputs through both and compare" : `the connection to ${low(writes[0] ?? reads[0] ?? "the other systems")}, so I try it against a test instance first`}.`,
        "- **Can it be undone?** Yes. It's all built in a separate environment and can be thrown away.",
      ]
        .filter(Boolean)
        .join("\n"),
      "Are you happy for me to go ahead on that basis?",
    ].join("\n\n"),
  );
  u(`Yes, go ahead. ${writes.length ? `Just one thing: don't write anything to ${low(writes[0])} for real until I've seen it working.` : "I'd like to see each part before you start the next."}`);
  a(
    [
      `Understood${writes.length ? `, ${low(writes[0])} stays on test connections until you say otherwise` : ""}. Here's how I'll work:`,
      [
        "- **In order:** data first, then workflows, permissions, business rules, Code Singularity assistants, and screens last.",
        "- **One part at a time.** I build it, test it, and tell you here before I start the next.",
        "- **Change your mind whenever you like.** I'll apply it, update the documents and tests to match, and tell you what else it affected.",
        "- **Testing:** every feature against its acceptance tests, every rule with a case that should pass and one that shouldn't, and every permission for every role.",
        m ? "- **Proving it behaves the same:** the same inputs go through the old system and the new one, and I compare the results." : "- **Security:** five scans before release. Anything critical or high stops it.",
        "- **Nothing goes live from here.** Release is a separate step, and it needs your approval.",
      ].join("\n"),
      "Starting with the data now.",
    ].join("\n\n"),
  );

  // Data
  bp.entities.slice(0, 7).forEach((e, i) => {
    const links = e.fields.filter((f) => f.type === "ref").map((f) => f.ref!.toLowerCase());
    const shape = `${e.fields.length + 6} fields${links.length ? `, linked to ${list(links)}` : ""}${e.states.length ? `, ${e.states.length + e.exits.length} statuses` : ""}`;
    const carried = m ? pick([" I copied the existing records across and they match the old system.", " The old records came over cleanly.", " I checked the copied records against the old system and found no differences."], i) : "";
    a(pick([`${e.plural} are in: ${shape}.${carried}`, `Next up, ${e.plural.toLowerCase()}. Done: ${shape}.${carried}`, `I've finished ${e.plural.toLowerCase()} (${shape}).${carried}`, `${e.plural} are built too, with ${shape}.${carried}`, `And ${e.plural.toLowerCase()} are done: ${shape}.${carried}`], i));
    const f = e.fields[(i + 1) % e.fields.length];
    const choice = e.fields.find((x) => x.type === "enum");
    if (i % 3 === 0) {
      u(`Can you make ${f.label.toLowerCase()} mandatory on those?`);
      a(pick(["Done. You can't save one without it now, and I've added a test for that.", "Sure, it's required now. The form flags it and the service refuses anything without it."], i));
    } else if (i % 3 === 1 && choice) {
      u(`Could we add an "Other" option to ${choice.label.toLowerCase()}?`);
      a(`Sure, added. It'll show up in any report that groups by ${choice.label.toLowerCase()} too.`);
    } else {
      u(pick(["Looks good.", "Nice, keep going.", "That's what we agreed."], i));
    }
  });

  if (bp.entities.length > 7) {
    a(`The other ${bp.entities.length - 7} main kinds of record are built the same way: ${list(bp.entities.slice(7).map((e) => e.plural.toLowerCase()))}. Around each sit its status changes, approvals, attachments and comments, and the platform adds its own tables for access, notifications, reporting, integrations and audit. ${c.tables} tables in all.`);
    u("Good. Any surprises in there?");
    a("None. Every link between records resolved, and each one has its audit fields.");
  }

  // Workflows
  c.workflows.slice(0, 4).forEach((w, i) => {
    a(pick([`The "${w.title}" workflow is working end to end. Have a look at the diagram in the Workflows tab when you get a moment.`, `"${w.title}" is running now too: ${w.steps.length} steps, ${w.steps.filter((s) => s.type === "decision").length} decision points.`, `I've got "${w.title}" working as well.`], i));
    const lane = w.bpmn?.lanes.find((l) => l !== "System" && l !== c.operator) ?? c.approver;
    const theirStep = w.steps.find((s) => s.actor === lane && s.type === "process");
    u(pick([`Where does the ${lane} come into it?`, `What does the ${lane} actually have to do?`, `Show me the ${lane}'s part.`], i));
    a(pick([`At "${theirStep?.label ?? "the approval step"}". ${w.rules[i % Math.max(w.rules.length, 1)] ?? ""}`, `They step in at "${theirStep?.label ?? "the approval step"}", and it can't move on without them.`, `Their step is "${theirStep?.label ?? "the approval step"}". I've set the target at ${low(w.sla)}.`], i).trim());
    const n = w.notifications[i % Math.max(w.notifications.length, 1)];
    if (n) a(pick([`I've also set it up so the ${n.recipient} is told ${via(n.channel)} when this happens: ${low(n.event)}.`, `One addition: the ${n.recipient} is now notified ${via(n.channel)} for "${low(n.event)}".`], i));
  });

  if (c.workflows.length > 4) a(`The remaining ${c.workflows.length - 4} workflows are running too: each record's lifecycle, approvals and corrections, and the shared processes for access, data and audit. They're all in the Workflows tab with their diagrams.`);

  // Permissions
  a(`On to permissions. All ${c.roles.length} roles are set up, and I've tested each one against every API endpoint.`);
  c.roles.forEach((r, i) => {
    const al = allowed(r);
    a(pick([`The ${r.name} can ${al.can}${al.cannot ? ` but can't ${al.cannot}` : ""}.`, `For the ${r.name} it's ${al.can}${al.cannot ? `, nothing more` : ""}.`, `${r.name}: ${al.can}. They see ${low(noDot(r.scope))}.`, `The ${r.name} gets to ${al.can}${al.cannot ? `, with no way to ${al.cannot}` : ""}.`, `And the ${r.name} ${al.can === "view only" ? "is read-only" : `can ${al.can}`}.`], i));
    if (i === 1) {
      u(`Can the ${r.name} see records from other teams?`);
      a(`No, only ${low(noDot(r.scope))}. I signed in as one and tried to open another team's record, and it was refused.`);
    } else u(pick(["That's right.", "Yes, correct.", "Agreed.", "Good."], i));
  });

  // Rules
  a("Now the rules. For each one I try a case that should go through and one that should be stopped.");
  c.rules.slice(0, 6).forEach((r, i) => {
    const name = low(noDot(r.name));
    a(pick([`First rule's in: ${name}. Both cases behaved.`, `Next one done: ${name}.`, `${cap(name)}: working. The bad case was stopped and the good one went through.`, `I've added the rule that ${name}.`, `That's "${name}" in place too.`, `And the last for now, "${name}", is done.`], i));
    if (i % 2 === 0) {
      u(pick(["What does someone actually see when it stops them?", "What happens if somebody tries to get round it?", "How does it show up for the user?"], i));
      a(pick([`If ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}. It's written to the audit trail as well.`, `They can't. When ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}, and the attempt is logged.`, `When ${low(noDot(r.condition))}, it ${low(noDot(r.enforcement))}. The message is in plain words, not an error code.`], i));
    } else u(pick(["Good.", "That's what we want.", "Fine by me."], i));
  });

  // Code Singularity assistants
  c.agents.forEach((ag, i) => {
    a(pick([`The ${ag.name} is ready. It ${low(noDot(ag.description))}.`, `I've switched on the ${ag.name} as well.`, `The ${ag.name} is working now.`, `Last assistant, the ${ag.name}, is in.`], i));
    u(pick(["How sure does it have to be before it acts?", "Can someone overrule it?", "What does the user actually see from it?", "Does it ever act on its own?"], i));
    a(
      pick(
        [
          "It never acts by itself. It shows its suggestion and why, and a person accepts or changes it. If it's less than about 70% sure, it says so and asks.",
          "Always. Its suggestion is only a draft. What the person decides is what gets saved, and both are kept on record.",
          "The suggestion, the facts it used and how confident it is. Nothing is saved until someone confirms.",
          "No. It can recommend, but a person always makes the decision.",
        ],
        i,
      ),
    );
  });

  // Screens, tests, security
  a(`The screens are ready: a dashboard, for each of the ${bp.entities.length} main kinds of record a list, a record page and a form, and the administration screens for access, reference data and reports.`);
  u("Can I try it?");
  a(`Yes, it's running in the preview in the UI/UX tab. Sign in as the ${c.operator} to add something, or as the ${c.approver} to approve it.`);
  u(`I signed in as the ${c.approver} and approved one. The history showed my name and the time. That's what I wanted.`);
  a(`Glad it works for you. On testing: I ran every feature's acceptance tests, every rule and every permission. ${c.features * 6 + c.rules.length * 2 + c.services} tests, all passing.${m ? " I also put the same inputs through the old system and the new one, and the results match." : ""}`);
  a("Security's done too. Five scans, nothing critical or high. There are two medium findings on the sign-in page, and I've got a fix ready for both.");
  u("What are the two medium ones?");
  a("The sign-in page doesn't restrict where scripts can load from, and the session cookie gets sent on requests coming from other sites. Neither can be exploited today, and a fix is proposed for each. The full write-up is in the Security reports tab.");
  if (m) {
    a("One more thing. There are five places where the old code was ambiguous or contradicted itself, and I need you to decide. They're in the Decisions pending card below. I've gone with the safest option for now.");
    u("OK, I'll go through them today.");
  }
  u("Is there anything left before it can go live?");
  out.push(...(c.closing.length ? c.closing : [{ role: "ai" as const, text: `No, that's everything. ${c.title} is built, tested and released. It is ready to use.` }]));
  return out;
}
