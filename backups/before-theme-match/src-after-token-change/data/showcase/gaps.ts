import type { GapItem } from "../types";

/**
 * The gaps recorded for each showcase application: what was measured before the build and where
 * the figure comes from, the specific part of the application that closes it, and how it is
 * tracked. `target` values are targets from the requirements, not results.
 */

export const procurementGaps: GapItem[] = [
  {
    gap: "A purchase request takes 11 working days to become a purchase order.",
    evidence: "Median of 312 requests, July to September 2026. Each one passed through four inboxes, with no shared status.",
    closedBy: "A request goes directly to the one person whose spend limit covers it, and the requester sees where it is at every step.",
    via: [{ kind: "Workflow", name: "Purchase request to purchase order" }, { kind: "Rule", name: "Spend above the approver's limit goes up a level" }],
    measure: { label: "Request to order", before: "11 days", target: "2 days", basis: "Median, shown on the dashboard from go-live." },
  },
  {
    gap: "One approval in six was given by someone without the authority.",
    evidence: "Internal audit 2025: 52 of 310 sampled approvals were above the approver's limit. Limits are held in a policy document, not in any system.",
    closedBy: "Limits are rules. A person cannot approve above their limit; the request is passed up, and requests split across the same vendor are added together first.",
    via: [{ kind: "Rule", name: "Spend above the approver's limit goes up a level" }, { kind: "Rule", name: "Split orders are caught" }, { kind: "Access", name: "Budget Owner" }],
    measure: { label: "Approvals outside limit", before: "17%", target: "0%", basis: "Blocked by rule; proven by a test in the test plan." },
  },
  {
    gap: "Three contracts worth $410,000 renewed in 2025 without anyone deciding to renew.",
    evidence: "2025 renewals. Notice dates were kept in personal calendars and passed unnoticed.",
    closedBy: "Each contract holds its notice date. Its owner is asked to decide 90 days ahead and is reminded weekly until a decision is recorded.",
    via: [{ kind: "Rule", name: "Renewal notice 90 days ahead" }, { kind: "Assistant", name: "Contract Reader" }, { kind: "Data", name: "Contracts" }],
    measure: { label: "Renewals with no decision", before: "3 a year", target: "0", basis: "Open renewal decisions are listed on the dashboard." },
  },
  {
    gap: "The reasoning behind a contract award cannot be reconstructed.",
    evidence: "Each evaluator scored bids in a personal spreadsheet. Two 2025 awards could not be evidenced when challenged.",
    closedBy: "Scoring weights are fixed before the event is published, every bid is scored against them, and the scores and reasons are stored with the award.",
    via: [{ kind: "Workflow", name: "Sourcing event to signed contract" }, { kind: "Assistant", name: "Bid Comparison Assistant" }],
    measure: { label: "Awards with a full score record", before: "Not kept", target: "100%", basis: "An award cannot be approved without scores." },
  },
];

export const fieldServiceGaps: GapItem[] = [
  {
    gap: "32% of jobs need a second visit.",
    evidence: "4,180 work orders, April to September 2026. Causes logged by dispatch: parts missing 41%, site closed 33%, technician not certified 26%.",
    closedBy: "A job is not dispatched until its parts are reserved, the site is open for the visit, and the technician's certification covers the work.",
    via: [{ kind: "Rule", name: "No dispatch without parts and access" }, { kind: "Rule", name: "Only a certified technician can be dispatched" }, { kind: "Assistant", name: "Readiness Checker" }],
    measure: { label: "Fixed on the first visit", before: "68%", target: "87%", basis: "Reported weekly, by region." },
  },
  {
    gap: "The nearest qualified technician is sent to fewer than half of jobs.",
    evidence: "Sample of 200 dispatches, September 2026: 44% went to the nearest qualified technician. Assignment is made by phone from a spreadsheet.",
    closedBy: "For each job, technicians are ranked by certification, distance and time left in their shift. The dispatcher confirms the choice.",
    via: [{ kind: "Assistant", name: "Dispatch Assistant" }, { kind: "Workflow", name: "Work order from request to verified" }],
    measure: { label: "Average travel per job", before: "47 min", target: "30 min", basis: "From dispatch and arrival times." },
  },
  {
    gap: "Managers learn that a job has slipped when the customer calls.",
    evidence: "No shared view of job status. 61 complaints about missed appointments, July to September 2026.",
    closedBy: "Every status change is recorded as it happens and shown on a board by region. A critical job with no technician after 30 minutes is escalated.",
    via: [{ kind: "Rule", name: "Critical jobs are assigned within 30 minutes" }, { kind: "Data", name: "Work orders" }],
    measure: { label: "Missed-appointment complaints", before: "61 a quarter", target: "Under 15", basis: "Counted from customer care cases." },
  },
  {
    gap: "A safety finding takes about three days to reach an owner.",
    evidence: "Paper checklists are typed up at the depot. Median of 3.2 days from inspection to assignment, across 118 findings in 2026.",
    closedBy: "Inspections are completed on site. Each finding is raised at once with an owner and a date, and a critical finding stops further work at that site.",
    via: [{ kind: "Workflow", name: "Safety inspection and findings" }, { kind: "Rule", name: "A critical finding stops work at the site" }, { kind: "Assistant", name: "Inspection Summariser" }],
    measure: { label: "Inspection to owner", before: "3.2 days", target: "Same day", basis: "Time from submission to assignment." },
  },
];

export const billingGaps: GapItem[] = [
  {
    gap: "A new rate plan takes 11 weeks to launch.",
    evidence: "Read from the code: prices are written into 14 places across 6 modules, so every change needs development, a full regression test and a quarterly release.",
    closedBy: "A rate plan is a record with an approval step. A new price applies from its effective date, with no code change.",
    via: [{ kind: "Data", name: "Rate plans" }, { kind: "Rule", name: "The rate in force on the day of use applies" }],
    measure: { label: "Lead time for a new plan", before: "11 weeks", target: "1 day", basis: "From approval to effective date." },
  },
  {
    gap: "1.8% of invoices are corrected after they have been issued.",
    evidence: "Dispute records, 2026: about 1,690 of 94,000 invoices a month. The code has no step between rating an invoice and issuing it.",
    closedBy: "Before issue, each invoice is compared with the account's last six. One more than 25% above the average is held for an analyst.",
    via: [{ kind: "Workflow", name: "Monthly billing run" }, { kind: "Rule", name: "An invoice more than 25% above the account's average is held" }, { kind: "Assistant", name: "Invoice Checker" }],
    measure: { label: "Invoices corrected after issue", before: "1.8%", target: "0.2%", basis: "Upheld disputes as a share of invoices issued." },
  },
  {
    gap: "47 business rules existed only in the code.",
    evidence: "Found by reading the source. Nine of them, including the 60-day suspension rule and its public-sector exception, were unknown to the current team.",
    closedBy: "Each rule is written down with a link to the code it was read from, and rebuilt as a named rule that can be reviewed and changed with approval.",
    via: [{ kind: "Rule", name: "Accounts 60 days overdue are suspended" }, { kind: "Rule", name: "Credits above $1,000 need the manager" }],
    measure: { label: "Rules documented", before: "0 of 47", target: "47 of 47", basis: "Counted in the business requirements." },
  },
  {
    gap: "The platform has been out of vendor support since 2019.",
    evidence: "Read from the build files: Java 6 and an application server that no longer receives security fixes.",
    closedBy: "Rebuilt on Java 21 and a supported runtime. Every release is scanned, and an unsupported or vulnerable library blocks it.",
    via: [{ kind: "Security", name: "Third-party library scan" }],
    measure: { label: "Components in support", before: "None", target: "All", basis: "Checked by the library scan on each release." },
  },
];

export const bankingGaps: GapItem[] = [
  {
    gap: "Four engineers can change the system, and two retire within 18 months.",
    evidence: "1.9 million lines of COBOL. 63 of its 131 business rules are written only in programs, and no design documentation existed.",
    closedBy: "Every rule is documented with a link to the COBOL paragraph it came from, and the system is rebuilt in a language the bank's own developers maintain.",
    via: [{ kind: "Rule", name: "Repayments may not exceed 40% of income" }, { kind: "Rule", name: "Loans above $50,000 need the Credit Manager" }],
    measure: { label: "Rules written down", before: "0 of 131", target: "131 of 131", basis: "Counted in the business requirements." },
  },
  {
    gap: "A loan application takes 38 minutes at the branch.",
    evidence: "Timed over 60 applications: 11 screens and 64 fields, 23 of which are codes typed from a printed sheet.",
    closedBy: "One guided page with choices in words. Identity, credit score and affordability are checked automatically.",
    via: [{ kind: "Workflow", name: "Loan application to payout" }, { kind: "Assistant", name: "Loan Assessment Assistant" }],
    measure: { label: "Time per application", before: "38 min", target: "9 min", basis: "Timed on the same 60 cases in the rebuilt application." },
  },
  {
    gap: "Balances, interest and arrears are a day behind.",
    evidence: "Read from the job schedule: 41 linked batch jobs update them once a night.",
    closedBy: "Each payment, interest accrual and missed repayment is processed when it happens.",
    via: [{ kind: "Workflow", name: "Missed repayment to resolution" }, { kind: "Rule", name: "Thirty days late moves a loan into arrears" }, { kind: "Rule", name: "Interest is worked out daily on the closing balance" }],
    measure: { label: "Delay before a payment shows", before: "Next morning", target: "At once", basis: "Time from the event to the posted balance." },
  },
  {
    gap: "A lending limit can only be changed by a programmer.",
    evidence: "27 policy values, including the 40% affordability limit and the $50,000 approval limit, are fixed numbers inside programs.",
    closedBy: "Limits are rules the Credit Manager changes with approval. Every change is kept in a history.",
    via: [{ kind: "Rule", name: "Loans above $50,000 need the Credit Manager" }, { kind: "Access", name: "Credit Manager" }],
    measure: { label: "Lead time for a policy change", before: "6 to 8 weeks", target: "Same day", basis: "From approval to taking effect." },
  },
];
