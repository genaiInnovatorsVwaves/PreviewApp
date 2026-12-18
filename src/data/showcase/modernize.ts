import type { CatalogCard, ModernizationInfo } from "../types";
import { A, E, I, P, R, withRows, type Blueprint } from "../blueprints/blueprint";
import { billingWorkflows, bankingWorkflows } from "./workflows";
import { billingGaps, bankingGaps } from "./gaps";

/** Hand-written Modernize showcase applications: rebuilt from an existing codebase. */

// ---------------------------------------------------------------- Billing & Invoicing (legacy Java)
export const billingCard: CatalogCard = {
  id: "billing-invoicing-modernization",
  title: "Billing & Invoicing System",
  category: "Reverse-engineered documentation",
  description:
    "A 15-year-old Java billing system that rates usage and issues 94,000 invoices a month, read from its source code, documented for the first time and rebuilt as a modern application. Gives the Chief Financial Officer a billing platform the team can change in days, not quarters.",
  author: "Mohak",
  minutesAgo: 8,
  platforms: ["nsm", "osm", "esm"],
};

export const billing: Blueprint = {
  domain: "billing and invoicing",
  tagline: "A 15-year-old billing system, documented from its own code and rebuilt so that a price change takes a day, not a release.",
  entities: [
    withRows(
      E("Invoice", "A bill issued to a customer account for a billing period", "invoice number, account>Customer account, rate plan>Rate plan, billing period, issued on:date, due on:date, amount due:money, tax:money, currency:USD/EUR/GBP", "Draft>Rated>Reviewed>Issued>Paid|Disputed/Written off"),
      [
        ["INV-2026-118402", "Northwind Logistics", "Business Unlimited 50", "November 2026", "01 Dec 2026", "31 Dec 2026", "$18,460", "$1,477", "USD", "Issued"],
        ["INV-2026-118377", "Helix Manufacturing", "Enterprise Fleet 500", "November 2026", "01 Dec 2026", "15 Dec 2026", "$42,910", "$3,433", "USD", "Issued"],
        ["INV-2026-118203", "Aurora Travel Group", "Roam Europe Daily", "November 2026", "01 Dec 2026", "15 Dec 2026", "$9,280", "$742", "USD", "Disputed"],
        ["INV-2026-117955", "City of Marlow", "Public Sector Voice and Data", "November 2026", "01 Dec 2026", "30 Jan 2027", "$27,640", "$0", "USD", "Reviewed"],
        ["INV-2026-112810", "Northwind Logistics", "Business Unlimited 50", "October 2026", "01 Nov 2026", "01 Dec 2026", "$17,930", "$1,434", "USD", "Paid"],
        ["INV-2026-112644", "Kestrel Couriers", "IoT Pay per MB", "October 2026", "01 Nov 2026", "01 Dec 2026", "$3,115", "$249", "USD", "Paid"],
        ["INV-2026-118466", "Kestrel Couriers", "IoT Pay per MB", "November 2026", "", "", "$3,402", "$272", "USD", "Rated"],
        ["INV-2026-106120", "Brightwater Cafés", "Small Business 10", "August 2026", "01 Sep 2026", "01 Oct 2026", "$1,240", "$99", "USD", "Written off"],
        ["INV-2026-118471", "Brightwater Cafés", "Small Business 10", "November 2026", "", "", "$1,310", "$105", "USD", "Draft"],
      ],
    ),
    withRows(
      E("Customer account", "The party that is billed", "account name, segment:Consumer/Small business/Enterprise/Public sector, credit limit:money, billing cycle:Monthly/Quarterly, payment terms:Net 15/Net 30/Net 60, balance overdue:money", "Prospect>Active>Suspended>Closed"),
      [
        ["Northwind Logistics", "Enterprise", "$60,000", "Monthly", "Net 30", "$0", "Active"],
        ["Helix Manufacturing", "Enterprise", "$150,000", "Monthly", "Net 30", "$0", "Active"],
        ["Aurora Travel Group", "Enterprise", "$40,000", "Monthly", "Net 15", "$9,280", "Active"],
        ["City of Marlow", "Public sector", "$90,000", "Monthly", "Net 60", "$0", "Active"],
        ["Kestrel Couriers", "Small business", "$10,000", "Monthly", "Net 30", "$0", "Active"],
        ["Brightwater Cafés", "Small business", "$5,000", "Monthly", "Net 30", "$1,240", "Suspended"],
      ],
    ),
    withRows(
      E("Rate plan", "The prices and allowances applied when usage is rated", "plan name, plan type:Postpaid/Prepaid/Enterprise/IoT/Roaming, monthly fee:money, rate per unit:money, included allowance, effective from:date", "Draft>Approved>Active>Retired"),
      [
        ["Business Unlimited 50", "Postpaid", "$45", "$0.00", "Unlimited calls and texts, 50 GB", "01 Mar 2024", "Active"],
        ["Enterprise Fleet 500", "Enterprise", "$32", "$0.01", "500 pooled lines, 2 TB shared", "01 Jan 2025", "Active"],
        ["Roam Europe Daily", "Roaming", "$0", "$6.00", "Charged per day used abroad", "15 May 2025", "Active"],
        ["IoT Pay per MB", "IoT", "$0.40", "$0.02", "None", "01 Sep 2023", "Active"],
        ["Public Sector Voice and Data", "Enterprise", "$28", "$0.00", "Unlimited calls, 20 GB", "01 Apr 2025", "Active"],
        ["Business Unlimited 100", "Postpaid", "$55", "$0.00", "Unlimited calls and texts, 100 GB", "01 Jan 2027", "Approved"],
        ["Small Business 10", "Postpaid", "$22", "$0.05", "10 GB", "01 Jun 2019", "Retired"],
      ],
    ),
    E("Payment", "Money received against an invoice", "payment reference, invoice>Invoice, method:Card/Bank transfer/Direct debit, received on:date, amount:money", "Pending>Cleared>Reconciled|Failed/Refunded"),
    withRows(
      E("Dispute", "A customer's challenge to an invoice or a charge on it", "reason, invoice>Invoice, disputed amount:money, raised on:date, raised by, resolution:long", "Raised>Investigating>Approved>Credited|Rejected"),
      [
        ["Charged roaming days while staff were in the home country", "INV-2026-118203", "$2,160", "03 Dec 2026", "Aurora Travel Group", "", "Investigating"],
        ["Fleet discount missing after renewal", "INV-2026-118377", "$1,840", "02 Dec 2026", "Helix Manufacturing", "", "Raised"],
        ["Billed for 12 lines cancelled in September", "INV-2026-112810", "$540", "06 Nov 2026", "Northwind Logistics", "Lines confirmed cancelled on 14 September; credit of $540 applied to the November invoice.", "Credited"],
      ],
    ),
  ],
  roles: [
    R("Billing Analyst", "operator", "Runs the billing cycle and clears rating exceptions"),
    R("Collections Agent", "operator", "Chases overdue invoices and records payments"),
    R("Revenue Assurance Manager", "approver", "Approves rate plans, invoice runs, credits and write-offs"),
    R("Chief Financial Officer", "viewer", "Sees billed, collected and disputed revenue"),
  ],
  problems: [
    P("Nobody fully understands the system", "The engineers who wrote it left years ago. The only documentation is a 2013 design note that no longer matches the code."),
    P("A price change takes a quarter", "Rates are written into the code in 14 places. A new plan needs a developer, a full regression test and a release window."),
    P("Billing errors are found by customers", "There is no check between rating and issue, so mistakes surface as disputes weeks later."),
    P("The technology is out of support", "It runs on Java 6 and an application server whose vendor support ended in 2019."),
  ],
  outcomes: [
    "Every billing rule documented, each one linked to the code it was read from",
    "A new rate plan goes live the day it is approved, with no code change",
    "Each invoice run is reviewed against the account's history before it is issued",
    "The platform runs on supported, current technology",
    "Credits and write-offs are approved within a limit and fully audited",
  ],
  integrations: [
    I("Usage mediation", "Rated usage events from the network", "Inbound"),
    I("General ledger", "Billed and collected revenue", "Outbound"),
    I("Payment gateway", "Card and direct-debit collection"),
    I("Customer relationship system", "Accounts, contacts and contracts", "Inbound"),
    I("Invoice delivery", "Email and print of issued invoices", "Outbound"),
  ],
  agents: [
    A("Invoice Checker", "Invoice", "Compares each rated invoice with the account's last six and flags charges that look wrong before it is issued"),
    A("Dispute Investigator", "Dispute", "Finds the charge, the usage and the rate plan behind a dispute and proposes a resolution"),
    A("Collections Prioritiser", "Payment", "Ranks overdue accounts by amount and likelihood to pay, and drafts the reminder"),
  ],
  tools: ["The legacy billing screens", "Spreadsheets", "Email approvals"],
  metric: { name: "Invoices issued", unit: "per invoice" },
  workflows: billingWorkflows,
  gaps: billingGaps,
  rules: [
    { name: "The rate in force on the day of use applies", entity: "Invoices", description: "Usage is rated with the plan version that was effective on the day it happened, not the version current when the invoice is produced. Recovered from the rating engine.", trigger: "Usage is rated", condition: "The account changed plan, or the plan's price changed, during the billing period", enforcement: "Splits the period and rates each part at its own price", severity: "Critical" },
    { name: "An invoice more than 25% above the account's average is held", entity: "Invoices", description: "A rated invoice that is more than 25% above the average of the last six is held for review. New in the modernized system; the old one had no check.", trigger: "An invoice moves to Rated", condition: "Amount due exceeds the six-invoice average by more than 25%", enforcement: "Holds the invoice at Rated and assigns it to a billing analyst", severity: "High" },
    { name: "Credits above $1,000 need the manager", entity: "Disputes", description: "A billing analyst can approve a credit up to $1,000. Above that, the Revenue Assurance Manager approves. Recovered from the old system, where the limit was written into the code.", trigger: "A dispute moves to Approved", condition: "The disputed amount is above $1,000 and the approver is not a manager", enforcement: "Routes the dispute to the Revenue Assurance Manager", severity: "Critical" },
    { name: "Accounts 60 days overdue are suspended", entity: "Customer accounts", description: "An account with a balance more than 60 days overdue is suspended, unless it is public sector, which is never suspended automatically. Recovered from a nightly job.", trigger: "Nightly at 01:00", condition: "Balance is more than 60 days overdue and the segment is not public sector", enforcement: "Suspends the account and notifies the collections agent and the customer", severity: "High" },
    { name: "A retired plan cannot be given to a new account", entity: "Rate plans", description: "Retired plans stay on accounts that already have them, so old invoices can be reproduced, but cannot be newly assigned.", trigger: "A rate plan is assigned to an account", condition: "The plan's status is Retired", enforcement: "Blocks the assignment and lists the active plans of the same type", severity: "Medium" },
  ],
  chat: [
    { role: "user", text: "Import the billing system repository and tell me what it actually does. Nobody here has understood it end to end for years." },
    { role: "ai", text: "I've read the repository: 412,000 lines of Java across 38 modules, 214 database tables and 61 scheduled jobs. I ran the analysis in five steps and wrote 14 documents from what I found. You can watch that run, then open the documents." },
    { role: "ai", text: "The headline findings:\n\n- **Rates are written into the code in 14 places.** That is why a price change needs a release.\n- **There is no check between rating and issuing an invoice.** Errors go straight to customers.\n- **Nine business rules exist only in the code,** including the 60-day suspension rule and its public-sector exception.\n- **Three modules are never called.** About 31,000 lines can be retired." },
    { role: "user", text: "The public sector exception: is that deliberate or a bug? Finance has asked about it." },
    { role: "ai", text: "It is deliberate. The nightly suspension job skips accounts whose segment is public sector, and a 2014 code comment cites a contract clause. I've documented it as a recovered rule in the business requirements, with a link to the job, and listed the contract reference as a question for you to confirm." },
    { role: "user", text: "Good. Rebuild it, but rate plans must be changeable without a developer, and I want invoices checked before they go out." },
    { role: "ai", text: "Done. In the rebuilt application, rate plans are records with an approval step, and every invoice run is compared with the account's history before it is issued. Five decisions are waiting for you in Create, where the old code was ambiguous. The before-and-after comparison is on the Overview." },
  ],
};

export const billingModernization: ModernizationInfo = {
  legacySummary: "A Java billing system first released in 2010, running on an application server that has been out of vendor support since 2019.",
  legacyShort: { security: "No scanning", access: "Shared sign-ons", assistants: "None", audit: "90-day batch logs", testing: "9% covered" },
  shifts: [
    { aspect: "Technology", before: "Java 6, unsupported", after: "Java 25, supported" },
    { aspect: "Price changes", before: "Code change", after: "Approved record" },
    { aspect: "Invoice checks", before: "None", after: "Every invoice" },
    { aspect: "Releases", before: "Quarterly", after: "Any working day" },
    { aspect: "Documentation", before: "One 2013 note", after: "14 documents" },
    { aspect: "Unused code", before: "31,000 lines", after: "Retired" },
  ],
  legacyState: {
    security: "Java 6 on an unsupported server. No security scanning; no fixes since 2019.",
    access: "Three shared sign-ons. Credit limits written into the code.",
    assistants: "None. Every invoice check and dispute is worked by hand.",
    audit: "Batch logs kept for 90 days. Approvals held in email.",
    testing: "9% automated coverage. A manual regression test each quarter.",
  },
  headline: [
    { label: "Time to launch a new rate plan", before: "11 weeks", after: "1 day" },
    { label: "Business rules documented", before: "0 of 47", after: "47 of 47" },
    { label: "Automated test coverage", before: "9%", after: "86%" },
    { label: "Billing errors reaching customers", before: "1.8%", after: "0.2%" },
  ],
  comparison: [
    { aspect: "Technology", before: "Java 6, a discontinued application server, server-rendered pages", after: "Java 25 services with a web application, all on supported versions" },
    { aspect: "How prices change", before: "Edited in code in 14 places, then a full release", after: "A rate plan record, approved by the Revenue Assurance Manager" },
    { aspect: "Invoice checking", before: "None between rating and issue", after: "Every invoice compared with the account's history before issue" },
    { aspect: "Documentation", before: "One design note from 2013", after: "14 documents, each statement linked to the code" },
    { aspect: "Approvals", before: "By email, limits written into the code", after: "In the application, with limits by role and an audit trail" },
    { aspect: "Releases", before: "Quarterly, overnight, with a manual rollback plan", after: "Any working day, automated, with automatic rollback" },
    { aspect: "Running cost", before: "Four dedicated servers and an extended-support contract", after: "Scales with billing-cycle load; no extended-support fee" },
    { aspect: "Unused code", before: "About 31,000 lines in three modules never called", after: "Retired" },
  ],
  legacyScreen: {
    title: "The old invoice enquiry screen",
    lines: [
      "+----------------------------------------------------------------------+",
      "| BILLSYS v4.2.11                INVOICE ENQUIRY               BIL0340 |",
      "+----------------------------------------------------------------------+",
      "| ACCT NO  : 0004417702          CUST : NORTHWIND LOGISTICS            |",
      "| INV NO   : 118402              PERIOD : 2026/11      STS : I         |",
      "| PLAN CD  : BU50                CYCLE : M             CCY : USD       |",
      "|----------------------------------------------------------------------|",
      "| LN  CHG CD   DESCRIPTION                 QTY        AMOUNT           |",
      "| 01  RC0050   MTHLY RECURRING             372      16740.00           |",
      "| 02  US0211   DATA OVERAGE GB              86       1290.00           |",
      "| 03  OT0004   SIM REPLACEMENT              43        430.00           |",
      "|                                                                      |",
      "| SUBTOT   18460.00    TAX   1476.80    TOTAL DUE   19936.80           |",
      "|----------------------------------------------------------------------|",
      "| PF1=HELP  PF3=EXIT  PF5=REFRESH  PF7=PREV  PF8=NEXT  PF10=ADJUST     |",
      "+----------------------------------------------------------------------+",
    ],
  },
  run: [
    { label: "Copy the repository", description: "Fetch the source code and its history", duration: "8m 54s", facts: [{ label: "Lines of code", value: "412,000" }, { label: "Files", value: "6,318" }, { label: "Years of history", value: "15" }] },
    { label: "Read the code", description: "Work out the structure of every module", duration: "22m 26s", facts: [{ label: "Modules", value: "38" }, { label: "Database tables", value: "214" }, { label: "Scheduled jobs", value: "61" }] },
    { label: "Map what depends on what", description: "Trace calls between modules and to other systems", duration: "2h 02m 29s", facts: [{ label: "Internal links traced", value: "9,740" }, { label: "Outside systems", value: "5" }, { label: "Modules never called", value: "3" }] },
    { label: "Work out the design", description: "Recover the architecture and the business rules", duration: "5h 25m 57s", facts: [{ label: "Business rules found", value: "47" }, { label: "Rules found only in code", value: "9" }, { label: "Places prices are written in", value: "14" }] },
    { label: "Write the documents", description: "Produce the documentation from the analysis", duration: "1h 12m 40s", facts: [{ label: "Documents written", value: "14" }, { label: "Statements linked to code", value: "2,186" }, { label: "Questions answered by the business", value: "23" }] },
  ],
};

// ---------------------------------------------------------------- Customer Accounts & Loans (mainframe)
export const bankingCard: CatalogCard = {
  id: "customer-accounts-loans-mainframe",
  title: "Customer Accounts & Loans",
  category: "Reverse-engineered documentation",
  description:
    "A mainframe system written in COBOL in the 1990s that holds customer accounts and services loans, read from its source, documented for the first time and rebuilt as a modern application. Gives the Chief Information Officer a way off the mainframe without losing thirty years of business rules.",
  author: "Sudarshan",
  minutesAgo: 14,
  platforms: ["nsm", "osm", "esm"],
};

export const banking: Blueprint = {
  domain: "customer accounts and lending",
  tagline: "Thirty years of mainframe business rules, read from the COBOL, documented and rebuilt as an application staff can use in a browser.",
  entities: [
    withRows(
      E("Loan", "Money lent to a customer, from application to the final repayment", "loan purpose, customer>Customer, product:Personal loan/Vehicle finance/Home improvement/Business term loan, amount:money, interest rate:pct, term months:num, monthly repayment:money, applied on:date, outstanding balance:money", "Applied>Assessed>Approved>Disbursed>Repaying>Closed|Declined/In arrears"),
      [
        ["Delivery van purchase", "Kestrel Couriers Ltd", "Vehicle finance", "$48,000", "7.4%", "48", "$1,158", "24 Nov 2026", "$48,000", "Assessed"],
        ["Kitchen and bathroom renovation", "Amara Okonkwo", "Home improvement", "$32,500", "6.9%", "60", "$642", "18 Nov 2026", "$32,500", "Approved"],
        ["Working capital for a second site", "Brightwater Cafés Ltd", "Business term loan", "$120,000", "8.6%", "36", "$3,794", "02 Dec 2026", "$120,000", "Applied"],
        ["Debt consolidation", "Tomás Herrera", "Personal loan", "$14,000", "9.8%", "36", "$451", "06 Mar 2025", "$6,210", "Repaying"],
        ["Family car", "Sara Lindqvist", "Vehicle finance", "$26,400", "7.1%", "60", "$524", "11 Jun 2024", "$13,870", "Repaying"],
        ["Shop refit", "Oakline Interiors Ltd", "Business term loan", "$75,000", "8.9%", "48", "$1,863", "20 Jan 2024", "$41,220", "In arrears"],
        ["Loft conversion", "James Whitfield", "Home improvement", "$41,000", "6.7%", "72", "$693", "09 Sep 2020", "$0", "Closed"],
        ["Wedding costs", "Grace Mbeki", "Personal loan", "$9,500", "11.2%", "24", "$444", "14 Nov 2026", "$9,500", "Declined"],
        ["Refrigerated trailer", "Kestrel Couriers Ltd", "Vehicle finance", "$36,000", "7.2%", "60", "$716", "21 Nov 2026", "$36,000", "Disbursed"],
      ],
    ),
    withRows(
      E("Customer", "A person or business the bank serves", "full name, customer type:Personal/Business, identity verified:bool, risk grade:A/B/C/D, relationship manager, customer since:date, city", "Onboarding>Active>Under review>Closed"),
      [
        ["Amara Okonkwo", "Personal", "Yes", "A", "Priya Nair", "12 Apr 2011", "Marlow", "Active"],
        ["Kestrel Couriers Ltd", "Business", "Yes", "B", "Daniel Okafor", "03 Feb 2017", "Northfield", "Active"],
        ["Brightwater Cafés Ltd", "Business", "Yes", "B", "Daniel Okafor", "21 Aug 2019", "Harbour", "Active"],
        ["Tomás Herrera", "Personal", "Yes", "B", "Priya Nair", "30 Sep 2014", "Marlow", "Active"],
        ["Sara Lindqvist", "Personal", "Yes", "A", "Priya Nair", "17 Jan 2008", "Riverside", "Active"],
        ["Oakline Interiors Ltd", "Business", "Yes", "D", "Daniel Okafor", "05 May 2015", "Harbour", "Under review"],
        ["Grace Mbeki", "Personal", "No", "C", "Priya Nair", "02 Nov 2026", "Northfield", "Onboarding"],
        ["James Whitfield", "Personal", "Yes", "A", "Priya Nair", "14 Mar 2006", "Riverside", "Active"],
      ],
    ),
    withRows(
      E("Account", "A deposit or current account held by a customer", "account number, customer>Customer, account type:Current/Savings/Business current/Fixed deposit, balance:money, overdraft limit:money, opened on:date, last statement:date", "Pending>Open>Dormant>Frozen>Closed"),
      [
        ["20-41-07 4417702", "Amara Okonkwo", "Current", "$4,812", "$1,000", "12 Apr 2011", "30 Nov 2026", "Open"],
        ["20-41-07 4417719", "Amara Okonkwo", "Savings", "$38,250", "$0", "02 Jun 2013", "30 Nov 2026", "Open"],
        ["20-41-12 8830451", "Kestrel Couriers Ltd", "Business current", "$61,904", "$25,000", "03 Feb 2017", "30 Nov 2026", "Open"],
        ["20-41-12 8830998", "Brightwater Cafés Ltd", "Business current", "$17,320", "$10,000", "21 Aug 2019", "30 Nov 2026", "Open"],
        ["20-41-07 5521003", "Tomás Herrera", "Current", "$912", "$500", "30 Sep 2014", "30 Nov 2026", "Open"],
        ["20-41-12 7719340", "Oakline Interiors Ltd", "Business current", "-$8,460", "$5,000", "05 May 2015", "30 Nov 2026", "Frozen"],
        ["20-41-07 3308812", "James Whitfield", "Savings", "$1,104", "$0", "19 Mar 2002", "30 Nov 2024", "Dormant"],
      ],
    ),
    withRows(
      E("Repayment", "One scheduled instalment on a loan", "instalment, loan>Loan, due on:date, amount due:money, amount paid:money, paid on:date, days late:num", "Scheduled>Due>Paid|Missed/Waived"),
      [
        ["Instalment 21 of 36", "Debt consolidation", "06 Dec 2026", "$451", "$0", "", "0", "Due"],
        ["Instalment 30 of 60", "Family car", "11 Dec 2026", "$524", "$0", "", "0", "Scheduled"],
        ["Instalment 34 of 48", "Shop refit", "20 Nov 2026", "$1,863", "$0", "", "11", "Missed"],
        ["Instalment 33 of 48", "Shop refit", "20 Oct 2026", "$1,863", "$0", "", "42", "Missed"],
        ["Instalment 20 of 36", "Debt consolidation", "06 Nov 2026", "$451", "$451", "06 Nov 2026", "0", "Paid"],
        ["Instalment 29 of 60", "Family car", "11 Nov 2026", "$524", "$524", "10 Nov 2026", "0", "Paid"],
      ],
    ),
    E("Statement", "The periodic record of activity sent to a customer", "statement period, account>Account, opening balance:money, closing balance:money, transactions:num, delivery:Post/Email/Online only", "Generated>Checked>Sent|Returned"),
  ],
  roles: [
    R("Branch Officer", "operator", "Opens accounts, takes loan applications and serves customers"),
    R("Credit Analyst", "operator", "Assesses loan applications against lending policy"),
    R("Credit Manager", "approver", "Approves loans, waivers and changes above the analyst's limit"),
    R("Collections Officer", "operator", "Works loans in arrears and agrees repayment plans"),
    R("Chief Risk Officer", "viewer", "Sees lending exposure, arrears and policy exceptions"),
  ],
  problems: [
    P("The people who know it are retiring", "Four engineers can still change the COBOL. Two retire within eighteen months, and there is no written record of the rules they carry."),
    P("Staff work on green screens", "A loan application means eleven screens and codes memorised from a printed sheet. Training a new branch officer takes ten weeks."),
    P("Everything happens overnight", "Balances, interest and arrears are updated by a nightly batch. A payment made at noon shows the next morning."),
    P("The mainframe costs more every year", "Capacity charges rose 22% in three years, for a system whose workload has barely changed."),
  ],
  outcomes: [
    "Every lending and account rule written down, each linked to the COBOL paragraph it came from",
    "A browser application: a loan application on one guided page, with no codes to memorise",
    "Balances, interest and arrears updated as they happen",
    "Off the mainframe, with the nightly batch replaced by events",
    "Lending policy held as rules the Credit Manager can change with approval, not in a program",
  ],
  integrations: [
    I("Payments network", "Incoming and outgoing payments"),
    I("Credit reference agency", "Credit scores and repayment history", "Inbound"),
    I("Identity verification service", "Checks identity documents for new customers", "Inbound"),
    I("General ledger", "Interest, fees and loan balances", "Outbound"),
    I("Statement printing and email", "Customer statements and notices", "Outbound"),
  ],
  agents: [
    A("Loan Assessment Assistant", "Loan", "Checks an application against lending policy, works out affordability and drafts the assessment for the analyst to confirm"),
    A("Arrears Early Warning", "Repayment", "Spots customers likely to miss a repayment from their account activity and suggests contacting them first"),
    A("Customer Summary Writer", "Customer", "Gives staff a plain summary of a customer's accounts, loans and recent contact before a conversation"),
  ],
  tools: ["Mainframe green screens", "Printed code sheets", "Overnight batch reports"],
  metric: { name: "Accounts serviced", unit: "per account per month" },
  workflows: bankingWorkflows,
  gaps: bankingGaps,
  rules: [
    { name: "Repayments may not exceed 40% of income", entity: "Loans", description: "Total monthly repayments across all the customer's loans, including the new one, may not exceed 40% of verified monthly income. Recovered from the assessment program.", trigger: "A loan moves to Assessed", condition: "Total monthly repayments are above 40% of verified income", enforcement: "Marks the application as outside policy; only the Credit Manager can approve it, with a recorded reason", severity: "Critical" },
    { name: "Loans above $50,000 need the Credit Manager", entity: "Loans", description: "A credit analyst can approve up to $50,000. Recovered from the mainframe, where the figure was a constant in the approval program.", trigger: "A loan moves to Approved", condition: "The amount is above $50,000 and the approver is not the Credit Manager", enforcement: "Routes the loan to the Credit Manager", severity: "Critical" },
    { name: "Thirty days late moves a loan into arrears", entity: "Loans", description: "A loan with any repayment more than 30 days late is marked In arrears and passed to collections. In the old system this happened overnight; now it happens on the day.", trigger: "A repayment passes its due date", condition: "A repayment is more than 30 days late", enforcement: "Marks the loan In arrears, assigns a collections officer and writes to the customer", severity: "High" },
    { name: "No money out before identity is verified", entity: "Customers", description: "A loan cannot be paid out, and an account cannot be opened, for a customer whose identity is not verified.", trigger: "A loan moves to Disbursed, or an account moves to Open", condition: "The customer's identity is not verified", enforcement: "Blocks the step and shows what is outstanding", severity: "Critical" },
    { name: "An account unused for 24 months becomes dormant", entity: "Accounts", description: "An account with no customer activity for 24 months is marked Dormant, and needs an identity check to reactivate. Recovered from a monthly batch job.", trigger: "Monthly on the 1st", condition: "No customer-initiated transaction in 24 months", enforcement: "Marks the account Dormant and writes to the customer", severity: "Medium" },
    { name: "Interest is worked out daily on the closing balance", entity: "Accounts", description: "Interest accrues each day on the day's closing balance and is paid monthly. Recovered from the interest program, including its rounding: half a cent rounds down.", trigger: "End of each day", condition: "The account earns or owes interest", enforcement: "Accrues the day's interest; posts the total on the last day of the month", severity: "High" },
  ],
  chat: [
    { role: "user", text: "Import the accounts and loans system from the mainframe source library. I need to know what rules are in there before the people who wrote them retire." },
    { role: "ai", text: "I've read the source library: 1.9 million lines of COBOL in 1,240 programs, 386 batch jobs and 212 screens. I ran the analysis in five steps and wrote 14 documents. You can watch that run first, then open the documents." },
    { role: "ai", text: "The headline findings:\n\n- **63 business rules are written only in the programs,** including the 40% affordability limit and the $50,000 approval limit, both as fixed numbers.\n- **The nightly batch is why nothing is current.** Balances, interest and arrears are all updated in one overnight run of 41 linked jobs.\n- **Interest rounding is unusual.** Half a cent rounds down, not up. I've kept it, because changing it would change every customer's interest.\n- **118 programs are never run.** About 140,000 lines can be retired." },
    { role: "user", text: "Keep the rounding exactly as it is. What about the screens? Our staff use eleven of them to take one loan application." },
    { role: "ai", text: "The rounding is kept and recorded as a rule, with a test that compares the new calculation with the mainframe's on 10,000 real accounts. For the screens: the eleven collect 64 fields, of which 23 are codes staff type from memory. In the rebuilt application that becomes one guided page with choices in words, and the old screen is shown beside it in the UI/UX tab so you can compare." },
    { role: "user", text: "Good. Rebuild it. Lending limits must be something the Credit Manager can change, with approval, not a program change." },
    { role: "ai", text: "Done. Lending policy is now a set of rules with an approval step. Balances, interest and arrears update as events happen, so the nightly batch is gone. Five decisions are waiting for you in Create, where the old programs disagree with each other. The before-and-after comparison is on the Overview." },
  ],
};

export const bankingModernization: ModernizationInfo = {
  legacySummary: "A COBOL system running on a mainframe since 1994, used through fixed-format green screens and updated by a nightly batch.",
  legacyShort: { security: "No scanning", access: "Shared codes", assistants: "None", audit: "Printed reports", testing: "No automated tests" },
  shifts: [
    { aspect: "Technology", before: "COBOL, mainframe", after: "Java 25, web" },
    { aspect: "Staff screens", before: "212 green screens", after: "Browser pages" },
    { aspect: "Data updates", before: "Nightly batch", after: "As it happens" },
    { aspect: "Lending limits", before: "Fixed in programs", after: "Editable rules" },
    { aspect: "Documentation", before: "None", after: "14 documents" },
    { aspect: "Who can change it", before: "4 engineers", after: "Any developer" },
  ],
  legacyState: {
    security: "No security scanning. Access decided by terminal, not by person.",
    access: "Operator codes shared within a branch. Approval limits fixed inside programs.",
    assistants: "None. Affordability and arrears are worked out by hand.",
    audit: "Overnight batch reports, printed. No record of who approved what.",
    testing: "No automated tests. Changes are checked by the four engineers who wrote them.",
  },
  headline: [
    { label: "Time to take a loan application", before: "38 minutes", after: "9 minutes" },
    { label: "Business rules written down", before: "0 of 131", after: "131 of 131" },
    { label: "When a payment shows on the account", before: "Next morning", after: "At once" },
    { label: "Training a new branch officer", before: "10 weeks", after: "2 weeks" },
  ],
  comparison: [
    { aspect: "Technology", before: "COBOL on a mainframe, with a hierarchical database", after: "Java 25 services and a web application on a relational database" },
    { aspect: "How staff use it", before: "212 green screens, navigated with function keys and typed codes", after: "A browser application with guided pages and choices in words" },
    { aspect: "When data is current", before: "After the nightly batch of 41 linked jobs", after: "As each event happens" },
    { aspect: "Lending policy", before: "Fixed numbers inside programs", after: "Rules the Credit Manager can change, with approval and history" },
    { aspect: "Documentation", before: "Program comments and the memory of four engineers", after: "14 documents, each statement linked to the COBOL paragraph" },
    { aspect: "Who can change it", before: "Four COBOL engineers, two retiring within 18 months", after: "Any of the bank's application developers" },
    { aspect: "Proof it behaves the same", before: "Not applicable", after: "Interest and repayment results matched against the mainframe on 10,000 accounts" },
    { aspect: "Unused code", before: "118 programs, about 140,000 lines, never run", after: "Retired" },
  ],
  legacyScreen: {
    title: "The old loan enquiry screen",
    lines: [
      " LNS0420                LOAN ACCOUNT ENQUIRY                01/12/26  14:07 ",
      " ---------------------------------------------------------------------------",
      "  CUST NO  0088142207     NAME  OAKLINE INTERIORS LTD        BR  2041       ",
      "  LOAN NO  5500713390     PROD  BTL04     STS  AR     RISK  D               ",
      "                                                                            ",
      "  PRIN AMT     75000.00   RATE   8.900    TERM  048    INST AMT   1863.00   ",
      "  OPEN DT      20/01/24   NEXT DUE  20/12/26   INST PAID  032  REM  016     ",
      "  OS BAL       41220.00   ARR AMT    3726.00   DAYS LATE  042               ",
      "                                                                            ",
      "  LAST 3 TXN                                                                ",
      "   20/09/26  RPY   1863.00 CR      20/10/26  MIS      0.00                  ",
      "   20/11/26  MIS      0.00                                                  ",
      "                                                                            ",
      "  ACTION CD  __   (01 WAIVE  02 RESCHED  03 REFER COLL  09 NOTES)           ",
      " ---------------------------------------------------------------------------",
      "  PF1=HELP PF3=RETURN PF4=CUST PF6=SCHED PF9=PRINT PF12=CANCEL              ",
    ],
  },
  run: [
    { label: "Clone the source repository", description: "Fetch the programs, job definitions and screen maps", duration: "14m 12s", facts: [{ label: "Lines of COBOL", value: "1.9 million" }, { label: "Programs", value: "1,240" }, { label: "Years in service", value: "32" }] },
    { label: "Read the code", description: "Work out what every program, job and screen does", duration: "1h 6m 40s", facts: [{ label: "Batch jobs", value: "386" }, { label: "Screens", value: "212" }, { label: "Data files and tables", value: "174" }] },
    { label: "Map what depends on what", description: "Trace calls between programs and the order of batch jobs", duration: "4h 32m 07s", facts: [{ label: "Program-to-program calls", value: "18,300" }, { label: "Jobs in the nightly chain", value: "41" }, { label: "Programs never run", value: "118" }] },
    { label: "Work out the design", description: "Recover the business rules and how data moves", duration: "11h 19m 56s", facts: [{ label: "Business rules found", value: "131" }, { label: "Rules found only in code", value: "63" }, { label: "Fixed numbers that are policy", value: "27" }] },
    { label: "Write the documents", description: "Produce the documentation from the analysis", duration: "1h 48m 15s", facts: [{ label: "Documents written", value: "14" }, { label: "Statements linked to code", value: "5,912" }, { label: "Questions answered by the business", value: "41" }] },
  ],
};
