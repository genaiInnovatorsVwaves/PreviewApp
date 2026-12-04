import type { WorkflowItem } from "../types";
import { A, E, R, type Blueprint } from "../blueprints/blueprint";
import { flow, workflow } from "../blueprints/bpmn";

/**
 * The rest of each showcase application, beyond its core records: the supporting records, roles,
 * assistants, rules and workflows that a production system of this kind has. Each block is added
 * to the application's core blueprint.
 */

type Extra = Pick<Blueprint, "entities" | "roles" | "agents"> & { rules: NonNullable<Blueprint["rules"]>; workflows: WorkflowItem[] };

const rule = (name: string, entity: string, description: string, trigger: string, condition: string, enforcement: string, severity: "Critical" | "High" | "Medium" | "Low" = "High") => ({ name, entity, description, trigger, condition, enforcement, severity });

// ---------------------------------------------------------------- Procurement & Vendor Management
export const procurementExtra: Extra = {
  entities: [
    E("Purchase order", "The order placed with a vendor once a request is approved", "order number, purchase request>Purchase request, vendor>Vendor, order value:money, ordered on:date, expected delivery:date, delivery terms:Delivered/Collected/Staged", "Created>Sent>Acknowledged>Partly received>Received>Closed|Cancelled", "PO-48213 antenna kits; PO-48219 service desk licences; PO-48222 chillers"),
    E("Goods receipt", "A record that ordered goods or services arrived", "receipt number, purchase order>Purchase order, received on:date, quantity received:num, condition:Accepted/Damaged/Short delivery, received by", "Recorded>Inspected>Accepted|Rejected"),
    E("Supplier invoice", "A vendor's bill, matched to its order and receipt before payment", "invoice number, vendor>Vendor, purchase order>Purchase order, invoice amount:money, invoice date:date, due date:date, payment method:Bank transfer/Card", "Received>Matched>Approved>Paid|On hold/Disputed"),
    E("Budget", "The approved spend for a cost centre and year", "budget name, cost centre>Cost centre, fiscal year, approved amount:money, committed:money, spent:money", "Draft>Approved>Active>Closed"),
    E("Cost centre", "A team or programme that spend is charged to", "cost centre code, name, department:Network/IT/Facilities/Marketing/Finance/Operations, owner, region:North/South/East/West/Central"),
    E("Approval limit", "How much a role may approve", "role, applies to:Purchase request/Contract/Award/Invoice difference, limit amount:money, effective from:date", "Proposed>Approved>Active>Retired"),
    E("Contract obligation", "Something a contract requires one side to do, by a date", "obligation, contract>Contract, owed by:Us/Vendor, due on:date, evidence required:bool", "Upcoming>Due>Met|Missed"),
    E("Renewal decision", "The recorded choice to renew, renegotiate or exit a contract", "contract>Contract, decision:Renew/Renegotiate/Exit, notice date:date, decided by, reason:long", "Open>Decided>Actioned"),
    E("Vendor assessment", "A periodic score of a vendor's delivery, quality and cost", "assessment period, vendor>Vendor, delivery score:pct, quality score:pct, cost score:pct, assessor", "Scheduled>In progress>Reviewed>Published"),
    E("Vendor risk check", "An external check on a vendor's standing", "check type:Financial health/Sanctions/Insurance/Cyber security, vendor>Vendor, result:Clear/Watch/Fail, checked on:date, expires on:date", "Requested>Completed>Reviewed|Expired"),
    E("Catalogue item", "A pre-agreed item that can be ordered without a new quote", "item name, category:Network equipment/Software/Construction/Logistics/Professional services, vendor>Vendor, contract>Contract, unit price:money, unit", "Draft>Approved>Active>Withdrawn"),
    E("Savings record", "A saving achieved through sourcing, verified by finance", "description, sourcing event>Sourcing event, saving type:Negotiated/Cost avoided/Process, baseline:money, achieved:money", "Claimed>Verified>Reported"),
  ],
  roles: [
    R("Department Head", "approver", "Approves spend between $50,000 and $250,000 for their department"),
    R("Accounts Payable Clerk", "operator", "Matches supplier invoices to orders and receipts, and releases payment"),
    R("Legal Counsel", "approver", "Reviews and approves contract terms before signature"),
  ],
  agents: [
    A("Invoice Matcher", "Supplier invoice", "Reads a supplier invoice, finds its purchase order and goods receipt, and flags any difference in price or quantity"),
    A("Spend Analyst", "Budget", "Watches committed spend against each budget and warns the owner before it is exceeded"),
  ],
  rules: [
    rule("An invoice is paid only when it matches its order and receipt", "Supplier invoices", "Price and quantity on the invoice must match the purchase order and the goods receipt, within 2%.", "A supplier invoice is received", "The invoice differs from the order or receipt by more than 2%", "Holds the invoice and sends the difference to the accounts payable clerk", "Critical"),
    rule("No order without budget", "Purchase orders", "A purchase order cannot be created if it would take the cost centre's commitments above its approved budget.", "A purchase order is created", "Committed spend plus the order value exceeds the approved budget", "Blocks the order and tells the budget owner how much is missing", "Critical"),
    rule("A failed risk check suspends the vendor", "Vendor risk checks", "A vendor with a failed sanctions or insurance check cannot receive new orders until it is resolved.", "A vendor risk check is completed", "The result is Fail", "Suspends the vendor and notifies the Chief Procurement Officer", "Critical"),
    rule("A catalogue price cannot exceed its contract price", "Catalogue items", "The unit price of a catalogue item must not be higher than the price agreed in its contract.", "A catalogue item is saved", "The unit price is above the contract price", "Refuses the change and shows the contract price"),
    rule("Savings are reported only once verified", "Savings records", "A claimed saving appears in management reports only after finance has verified the baseline.", "A savings record is saved", "The record is not yet Verified", "Excludes it from reported totals", "Medium"),
  ],
  workflows: [
    workflow({
      title: "Supplier invoice to payment",
      description: "Matches each supplier invoice to its purchase order and goods receipt, sends any difference to a person, and pays on the due date.",
      trigger: "A supplier invoice arrives.",
      sla: "Matched within 1 business day; paid on the due date",
      level: "Automated with human approval",
      rules: ["An invoice is paid only when it matches its order and receipt within 2%.", "A difference outside tolerance is returned to the vendor.", "A difference within tolerance needs the budget owner."],
      notifications: [
        { event: "Invoice does not match its order", channel: "In-app", recipient: "Accounts Payable Clerk" },
        { event: "Invoice difference waiting for approval", channel: "Email", recipient: "Budget Owner" },
        { event: "Invoice disputed", channel: "Email", recipient: "Vendor" },
      ],
      bpmn: flow(
        ["Vendor", "System", "Accounts Payable Clerk", "Budget Owner"],
        [
          "s | start | Vendor | 0 | Invoice sent",
          "cap | service | System | 1 | Read the invoice and find its purchase order",
          "match | gateway | System | 2 | Matches order and receipt?",
          "rev | task | Accounts Payable Clerk | 3 | Review the difference",
          "tol | gateway | Accounts Payable Clerk | 4 | Within tolerance?",
          "disp | end | Vendor | 5 | Disputed, vendor asked to correct",
          "appr | task | Budget Owner | 5 | Approve the difference",
          "sched | service | System | 6 | Schedule payment for the due date",
          "pay | service | System | 7 | Pay and post to the ledger",
          "e | end | System | 8 | Invoice paid",
        ],
        ["s > cap", "cap > match", "match > sched : Yes", "match > rev : No", "rev > tol", "tol > appr : Yes", "tol > disp : No", "appr > sched", "sched > pay", "pay > e"],
      ),
    }),
    workflow({
      title: "Vendor onboarding and risk check",
      description: "Brings a new vendor from proposal through registration and external risk checks to approval, with failed checks reviewed by a person.",
      trigger: "A new vendor is proposed.",
      sla: "5 business days from registration to decision",
      level: "Automated with human approval",
      rules: ["A vendor cannot receive an order until it is approved.", "A failed sanctions or insurance check stops onboarding until it is resolved.", "The Chief Procurement Officer approves every new vendor."],
      notifications: [
        { event: "Vendor invited to register", channel: "Email", recipient: "Vendor" },
        { event: "Risk check failed", channel: "In-app", recipient: "Procurement Specialist" },
        { event: "Vendor waiting for approval", channel: "Email", recipient: "Chief Procurement Officer" },
      ],
      bpmn: flow(
        ["Procurement Specialist", "Vendor", "System", "Chief Procurement Officer"],
        [
          "s | start | Procurement Specialist | 0 | New vendor proposed",
          "inv | task | Procurement Specialist | 1 | Invite the vendor to register",
          "reg | task | Vendor | 2 | Complete profile and upload documents",
          "chk | service | System | 3 | Run financial, sanctions and insurance checks",
          "clear | gateway | System | 4 | All checks clear?",
          "rate | service | System | 5 | Set the risk rating",
          "rev | task | Procurement Specialist | 5 | Review the failed check",
          "fix | gateway | Procurement Specialist | 6 | Can it be resolved?",
          "rej | end | Procurement Specialist | 7 | Vendor declined",
          "apprv | task | Chief Procurement Officer | 6 | Approve the vendor",
          "act | service | System | 7 | Activate the vendor for orders",
          "e | end | System | 8 | Vendor approved",
        ],
        ["s > inv", "inv > reg", "reg > chk", "chk > clear", "clear > rate : Yes", "clear > rev : No", "rev > fix", "fix > rej : No", "fix > reg : Yes, resubmit", "rate > apprv", "apprv > act", "act > e"],
      ),
    }),
  ],
};

// ---------------------------------------------------------------- Field Service Management
export const fieldServiceExtra: Extra = {
  entities: [
    E("Customer", "A business or person that work is done for", "customer name, customer type:Enterprise/Small business/Residential/Internal, account manager, phone, preferred contact:Phone/Text message/Email", "Prospect>Active>On hold>Closed", "Northwind Logistics; Helix Manufacturing; Aurora Travel Group"),
    E("Service contract", "What a customer is entitled to, and how fast", "contract name, customer>Customer, cover:Business hours/Extended/24 by 7, response target hours:num, starts on:date, ends on:date", "Draft>Active>Renewal due>Expired"),
    E("Appointment", "A booked visit window agreed with the customer", "work order>Work order, customer>Customer, window start:datetime, window end:datetime, confirmed by customer:bool", "Offered>Confirmed>Rescheduled>Kept|Missed/Cancelled"),
    E("Part", "A stocked item used on jobs", "part name, part number, category:Fibre/Radio/Power/Cabling/Consumable, unit cost:money, reorder level:num, lead time days:num", "Active>Superseded>Withdrawn"),
    E("Parts reservation", "Parts set aside for a specific job", "work order>Work order, part>Part, stock location>Stock location, quantity:num, needed by:date", "Requested>Reserved>Picked>Used|Returned/Short"),
    E("Stock location", "A depot or van where parts are held", "location name, location type:Depot/Van/Site store, region:North/South/East/West/Central, controller"),
    E("Vehicle", "A van or specialist vehicle assigned to a crew", "registration, vehicle type:Van/Elevated platform/Pickup, assigned to>Technician, next service due:date, mileage:num", "Available>Assigned>In service>Retired"),
    E("Certification", "A qualification a technician holds, with its expiry", "certification name, technician>Technician, awarded on:date, expires on:date, issued by", "Awarded>Active>Renewal due>Expired"),
    E("Shift", "A technician's working period", "technician>Technician, shift date:date, starts at, ends at, shift type:Day/Evening/On call", "Planned>Started>Completed|Absent"),
    E("Time entry", "Time a technician spent on a job, for costing", "technician>Technician, work order>Work order, activity:Travel/On site/Waiting, hours:num, entry date:date", "Recorded>Submitted>Approved|Queried"),
    E("Site permit", "An authorisation needed to work at a site", "permit name, site>Site, issued by, valid from:date, valid until:date, permit type:Road works/Roof access/Landlord consent", "Applied>Granted>Active>Expired|Refused"),
    E("Customer feedback/Customer feedback", "What the customer said after the visit", "work order>Work order, customer>Customer, rating:1/2/3/4/5, comment:long, received on:date", "Requested>Received>Reviewed|Followed up"),
  ],
  roles: [
    R("Stores Controller", "operator", "Holds parts stock, picks for jobs and receives deliveries"),
    R("Customer Care Agent", "operator", "Books appointments and keeps the customer informed"),
  ],
  agents: [
    A("Parts Forecaster", "Part", "Predicts which parts each depot will need next week from booked jobs and past usage"),
    A("Appointment Optimiser", "Appointment", "Offers the customer visit windows that fit the technician's route and the site's access hours"),
  ],
  rules: [
    rule("A visit is booked only inside the service contract's cover", "Appointments", "An appointment window must fall within the hours the customer's contract covers, unless the job is critical.", "An appointment is offered", "The window is outside the contract's cover and the job is not critical", "Offers the nearest window inside cover"),
    rule("Parts below reorder level are replenished", "Parts", "When stock at a depot falls to the reorder level, a purchase request is raised.", "A parts reservation is picked", "Remaining stock is at or below the reorder level", "Raises a purchase request for the standard order quantity", "Medium"),
    rule("An expired permit stops the job", "Site permits", "Work cannot be dispatched to a site whose required permit has expired.", "A work order moves to Dispatched", "A permit the job needs is not Active on the scheduled day", "Holds the job and tells the dispatcher which permit is missing", "Critical"),
    rule("Technicians cannot exceed their shift", "Shifts", "A job is not assigned if it would run past the end of the technician's shift by more than 30 minutes.", "A work order is assigned", "Estimated finish is more than 30 minutes after the shift ends", "Blocks the assignment and suggests the next available technician"),
    rule("A rating of 2 or below is followed up", "Customer feedback", "Poor feedback goes to the Field Operations Manager the same day.", "Customer feedback is received", "The rating is 2 or below", "Opens a follow-up for the manager and links the work order", "Medium"),
  ],
  workflows: [
    workflow({
      title: "Parts reservation and replenishment",
      description: "Gets the parts a job needs to the technician: reserved from the depot, transferred from another depot, or ordered when there is none.",
      trigger: "A work order needs parts.",
      sla: "Parts confirmed at least 1 working day before the visit",
      level: "Fully automated",
      rules: ["A job is not dispatched until its parts are reserved.", "Stock at or below its reorder level raises a purchase request."],
      notifications: [
        { event: "Parts not in stock at the depot", channel: "In-app", recipient: "Stores Controller" },
        { event: "Parts ready for collection", channel: "In-app", recipient: "Field Technician" },
      ],
      bpmn: flow(
        ["Dispatcher", "System", "Stores Controller", "Procurement"],
        [
          "s | start | Dispatcher | 0 | Job needs parts",
          "req | task | Dispatcher | 1 | Add parts to the work order",
          "stock | gateway | System | 2 | In stock at the depot?",
          "chk | task | Stores Controller | 3 | Check the other depots",
          "avail | gateway | Stores Controller | 4 | Available elsewhere?",
          "move | task | Stores Controller | 5 | Transfer between depots",
          "order | task | Procurement | 5 | Raise a purchase request",
          "recv | task | Stores Controller | 6 | Receive and confirm stock",
          "res | service | System | 7 | Reserve the parts for the job",
          "pick | task | Stores Controller | 8 | Pick and hand to the technician",
          "e | end | System | 9 | Parts ready for the job",
        ],
        ["s > req", "req > stock", "stock > res : Yes", "stock > chk : No", "chk > avail", "avail > move : Yes", "avail > order : No", "move > recv", "order > recv", "recv > res", "res > pick", "pick > e"],
      ),
    }),
    workflow({
      title: "Certification renewal",
      description: "Renews a technician's certification before it expires, and restricts the jobs they can take if the renewal is failed.",
      trigger: "A certification is 60 days from expiry.",
      sla: "Renewed before the expiry date",
      level: "Automated with human approval",
      rules: ["Only a technician with an in-date certification can be dispatched to that kind of job.", "A failed renewal restricts the technician's job types until it is passed."],
      notifications: [
        { event: "Certification due to expire", channel: "Email", recipient: "Field Technician" },
        { event: "Renewal failed", channel: "In-app", recipient: "Field Operations Manager" },
      ],
      bpmn: flow(
        ["System", "Field Technician", "Field Operations Manager", "Training Provider"],
        [
          "s | timer | System | 0 | 60 days before expiry",
          "notify | service | System | 1 | Remind technician and manager",
          "book | task | Field Technician | 2 | Book the renewal course",
          "train | task | Training Provider | 3 | Run the course and assessment",
          "pass | gateway | Training Provider | 4 | Passed?",
          "up | service | System | 5 | Update the certification and expiry",
          "rest | task | Field Operations Manager | 5 | Restrict the technician's job types",
          "e | end | System | 6 | Certification renewed",
        ],
        ["s > notify", "notify > book", "book > train", "train > pass", "pass > up : Yes", "pass > rest : No", "rest > book : Rebook", "up > e"],
      ),
    }),
  ],
};

// ---------------------------------------------------------------- Billing & Invoicing System
export const billingExtra: Extra = {
  entities: [
    E("Subscription", "A service a customer account pays for on a plan", "subscription reference, account>Customer account, rate plan>Rate plan, lines:num, started on:date, minimum term months:num", "Pending>Active>Suspended>Ended"),
    E("Usage batch", "A file of usage received from the network for rating", "batch name, source:Voice/Text/Data/Roaming, received at:datetime, records:num, records rejected:num", "Received>Validated>Rated|Quarantined"),
    E("Charge", "One rated line on an invoice", "description, invoice>Invoice, charge type:Recurring/Usage/One-off/Adjustment, quantity:num, amount:money"),
    E("Billing run", "One monthly cycle of rating and invoicing", "run name, billing period, accounts:num, invoices produced:num, total billed:money, started at:datetime", "Scheduled>Rating>Checking>Approved>Issued>Closed"),
    E("Rating exception", "A usage record that could not be rated", "reason:Unknown subscriber/Rate not found/Duplicate/Missing field, usage batch>Usage batch, records affected:num, value at risk:money", "Open>Investigating>Re-rated|Discarded"),
    E("Credit note", "A credit issued to a customer after a dispute or error", "credit note number, invoice>Invoice, dispute>Dispute, amount:money, issued on:date, reason", "Draft>Approved>Issued>Applied"),
    E("Adjustment", "A manual correction to an account's balance", "reason, account>Customer account, amount:money, adjustment type:Goodwill/Correction/Write-off, requested by", "Requested>Approved>Posted|Rejected"),
    E("Payment plan", "An agreement to clear an overdue balance in instalments", "account>Customer account, total owed:money, instalments:num, instalment amount:money, first due:date", "Proposed>Agreed>Active>Completed|Broken"),
    E("Dunning notice", "A reminder sent about an overdue invoice", "invoice>Invoice, notice level:First reminder/Second reminder/Final notice, sent on:date, channel:Email/Post/Text message", "Scheduled>Sent>Acknowledged|No response"),
    E("Tax rule", "The tax applied by customer segment and place", "rule name, applies to:Consumer/Small business/Enterprise/Public sector, jurisdiction, rate:pct, effective from:date", "Draft>Approved>Active>Superseded"),
    E("Discount", "A price reduction agreed for an account or plan", "discount name, account>Customer account, rate plan>Rate plan, percentage:pct, valid until:date", "Proposed>Approved>Active>Expired"),
    E("Ledger posting", "Revenue and receipts sent to the general ledger", "posting reference, billing run>Billing run, ledger account, amount:money, posted on:date", "Prepared>Posted>Reconciled|Rejected"),
  ],
  roles: [
    R("Billing Operations Manager", "approver", "Owns the monthly billing run and signs off its totals"),
    R("Customer Care Agent", "operator", "Records disputes and answers customers' billing questions"),
    R("Product Manager", "operator", "Drafts rate plans and discounts for approval"),
  ],
  agents: [
    A("Rating Exception Fixer", "Rating exception", "Works out why a usage record could not be rated and proposes the correction"),
    A("Price Change Simulator", "Rate plan", "Re-rates last month's usage on a proposed plan to show the effect on revenue and on each customer"),
  ],
  rules: [
    rule("A run is not issued while exceptions are open", "Billing runs", "A billing run cannot move to Issued while it has rating exceptions worth more than 0.1% of the run.", "A billing run moves to Approved", "Open rating exceptions exceed 0.1% of total billed", "Holds the run and lists the exceptions", "Critical"),
    rule("A plan change is simulated before it is approved", "Rate plans", "A new or changed plan must be simulated against last month's usage before it can be approved.", "A rate plan is submitted for approval", "No simulation is attached, or it shows a revenue change beyond 5%", "Returns the plan to the product manager with the simulation result"),
    rule("A write-off needs two approvals", "Adjustments", "A write-off must be approved by the Revenue Assurance Manager and the Billing Operations Manager.", "An adjustment of type Write-off is approved", "Only one of the two approvals is recorded", "Keeps the adjustment at Requested and asks the second approver", "Critical"),
    rule("A broken payment plan restarts collections", "Payment plans", "Missing an instalment by more than 7 days breaks the plan and returns the account to collections.", "Daily at 02:00", "An instalment is more than 7 days late", "Marks the plan Broken and assigns a collections agent"),
    rule("Tax follows the customer's segment and place", "Tax rules", "The tax rate on an invoice is the active rule for the account's segment and jurisdiction on the invoice date.", "An invoice is rated", "More than one, or no, active tax rule applies", "Holds the invoice for a billing analyst"),
  ],
  workflows: [
    workflow({
      title: "Overdue account: reminders to suspension",
      description: "Follows an unpaid invoice from its due date through reminders and a call to either a payment plan or suspension. Public sector accounts are never suspended automatically.",
      trigger: "An invoice passes its due date unpaid.",
      sla: "First reminder on day 1; customer called by day 14",
      level: "Automated with human approval",
      rules: ["Accounts 60 days overdue are suspended.", "Public sector accounts are decided by a manager, not suspended automatically.", "A payment plan stops further reminders while it is kept."],
      notifications: [
        { event: "Invoice overdue", channel: "Email", recipient: "Customer" },
        { event: "Account 14 days overdue", channel: "In-app", recipient: "Collections Agent" },
        { event: "Account suspended", channel: "Email", recipient: "Customer" },
      ],
      bpmn: flow(
        ["System", "Collections Agent", "Customer", "Revenue Assurance Manager"],
        [
          "s | timer | System | 0 | Invoice passes its due date",
          "r1 | service | System | 1 | Send the first reminder",
          "w1 | timer | System | 2 | 14 days overdue",
          "paid | gateway | System | 3 | Paid?",
          "pd | end | Customer | 4 | Paid, account in good standing",
          "call | task | Collections Agent | 4 | Call the customer",
          "plan | gateway | Collections Agent | 5 | Payment plan agreed?",
          "pp | task | Collections Agent | 6 | Set up the payment plan",
          "ppe | end | Collections Agent | 7 | Plan in place",
          "w2 | timer | System | 6 | 60 days overdue",
          "pub | gateway | System | 8 | Public sector account?",
          "mgr | task | Revenue Assurance Manager | 9 | Decide what to do",
          "sus | service | System | 9 | Suspend the account and notify",
          "e2 | end | Revenue Assurance Manager | 10 | Handled by exception",
          "e | end | System | 10 | Account suspended",
        ],
        ["s > r1", "r1 > w1", "w1 > paid", "paid > pd : Yes", "paid > call : No", "call > plan", "plan > pp : Yes", "plan > w2 : No", "pp > ppe", "w2 > pub", "pub > mgr : Yes", "pub > sus : No", "mgr > e2", "sus > e"],
      ),
    }),
    workflow({
      title: "Rate plan change to go-live",
      description: "Takes a new price or plan from draft through simulation on real usage and approval to its effective date, with the first invoices checked.",
      trigger: "A new price or plan is needed.",
      sla: "1 working day from approval to the effective date",
      level: "Automated with human approval",
      rules: ["A plan is simulated on last month's usage before approval.", "The Revenue Assurance Manager approves every plan.", "A retired plan cannot be given to a new account."],
      notifications: [
        { event: "Simulation complete", channel: "In-app", recipient: "Product Manager" },
        { event: "Rate plan waiting for approval", channel: "Email", recipient: "Revenue Assurance Manager" },
        { event: "Rate plan live", channel: "In-app", recipient: "Billing Analyst" },
      ],
      bpmn: flow(
        ["Product Manager", "System", "Revenue Assurance Manager", "Billing Analyst"],
        [
          "s | start | Product Manager | 0 | New price or plan needed",
          "draft | task | Product Manager | 1 | Draft the rate plan",
          "sim | service | System | 2 | Simulate on last month's usage",
          "imp | gateway | System | 3 | Revenue change within 5%?",
          "adj | task | Product Manager | 4 | Adjust the plan",
          "rev | task | Revenue Assurance Manager | 4 | Review and decide",
          "ok | gateway | Revenue Assurance Manager | 5 | Approved?",
          "rejn | end | Revenue Assurance Manager | 6 | Plan rejected",
          "sched | service | System | 6 | Schedule for the effective date",
          "tst | task | Billing Analyst | 7 | Check the first rated invoices",
          "live | service | System | 8 | Mark the plan active",
          "e | end | System | 9 | Plan live",
        ],
        ["s > draft", "draft > sim", "sim > imp", "imp > rev : Yes", "imp > adj : No", "adj > sim : Simulate again", "rev > ok", "ok > sched : Yes", "ok > rejn : No", "sched > tst", "tst > live", "live > e"],
      ),
    }),
  ],
};

// ---------------------------------------------------------------- Customer Accounts & Loans
export const bankingExtra: Extra = {
  entities: [
    E("Loan application", "A customer's request for a loan, before any decision", "application reference, customer>Customer, product:Personal loan/Vehicle finance/Home improvement/Business term loan, amount requested:money, term months:num, stated income:money, applied on:date", "Started>Submitted>In assessment>Decided|Withdrawn"),
    E("Credit assessment", "The affordability and risk assessment behind a decision", "loan application>Loan application, credit score:num, verified income:money, existing repayments:money, repayment to income:pct, recommendation:Approve/Refer/Decline", "Requested>Scored>Reviewed>Final"),
    E("Collateral", "An asset pledged against a loan", "description, loan>Loan, collateral type:Vehicle/Property/Equipment/Deposit, valued at:money, valued on:date", "Offered>Valued>Registered>Released"),
    E("Transaction", "Money moving in or out of an account", "transaction reference, account>Account, transaction type:Deposit/Withdrawal/Transfer/Fee/Interest, amount:money, value date:date, channel:Branch/Online/Card/Standing order", "Pending>Posted|Reversed/Rejected"),
    E("Interest rate", "The rate applied to a product from a date", "product, rate type:Fixed/Variable, annual rate:pct, effective from:date, approved by", "Proposed>Approved>Active>Superseded"),
    E("Fee", "A charge applied to an account or loan", "fee name, account>Account, fee type:Late payment/Arrangement/Overdraft/Statement copy, amount:money, charged on:date", "Raised>Posted|Waived/Refunded"),
    E("Arrears case", "A loan behind on its repayments, being worked by collections", "loan>Loan, amount overdue:money, days overdue:num, assigned to, opened on:date, next action:Call/Letter/Visit/Review", "Open>Contacted>Arrangement made>Resolved|Referred for recovery"),
    E("Repayment plan", "An agreed new schedule for a loan in arrears", "loan>Loan, arrears case>Arrears case, new monthly amount:money, extra months:num, agreed on:date", "Proposed>Approved>Active>Completed|Broken"),
    E("Identity check", "Verification of who a customer is", "customer>Customer, check type:Document/Electronic/Watch list, result:Pass/Refer/Fail, checked on:date, valid until:date", "Requested>Completed>Reviewed|Expired"),
    E("Lending policy rule", "A lending limit the bank has set, with its history", "policy name, applies to:Personal loan/Vehicle finance/Home improvement/Business term loan/All, limit value, effective from:date, approved by", "Proposed>Approved>Active>Retired"),
    E("Standing order", "A regular payment a customer has set up", "payee, account>Account, amount:money, frequency:Weekly/Monthly/Quarterly, next payment:date", "Requested>Active>Paused|Cancelled"),
    E("Complaint", "A customer's complaint, tracked to a response", "summary, customer>Customer, category:Fees/Service/Lending decision/Error, received on:date, respond by:date, outcome:long", "Received>Investigating>Responded>Closed|Escalated"),
    E("Branch", "A branch of the bank", "branch name, sort code, region:North/South/East/West/Central, manager"),
  ],
  roles: [
    R("Compliance Officer", "approver", "Reviews identity and watch-list matches and signs off exceptions"),
    R("Operations Clerk", "operator", "Runs statements, standing orders and account maintenance"),
    R("Branch Manager", "approver", "Approves fee waivers and account exceptions for their branch"),
  ],
  agents: [
    A("Document Reader", "Identity check", "Reads identity and income documents and fills in the application, flagging anything that does not match"),
    A("Complaint Triage Assistant", "Complaint", "Classifies a complaint, finds the related account history and drafts the response for a person to send"),
  ],
  rules: [
    rule("A watch-list match stops onboarding", "Identity checks", "A customer whose identity check returns Refer or Fail cannot be opened without the Compliance Officer.", "An identity check is completed", "The result is Refer or Fail", "Stops the application and assigns it to the Compliance Officer", "Critical"),
    rule("A loan above $100,000 needs collateral", "Collateral", "Business term loans above $100,000 must have registered collateral valued within the last 12 months.", "A loan moves to Approved", "The amount is above $100,000 and no registered collateral is in date", "Blocks approval and shows what is missing", "Critical"),
    rule("A policy limit changes only with approval", "Lending policy rules", "A lending limit takes effect only after the Credit Manager and the Chief Risk Officer have approved it.", "A lending policy rule is saved", "Either approval is missing", "Keeps the rule at Proposed", "Critical"),
    rule("A late payment fee is applied once", "Fees", "A late payment fee is charged once per missed repayment, and not while a repayment plan is active.", "A repayment is missed", "A fee already exists for that repayment, or a repayment plan is active", "Does not raise the fee"),
    rule("A complaint is answered within 15 working days", "Complaints", "Every complaint gets a response within 15 working days, or is escalated.", "Daily at 07:00", "A complaint is 12 working days old with no response", "Alerts the Branch Manager; escalates at day 15"),
    rule("A reversed transaction needs a second person", "Transactions", "A posted transaction can only be reversed by someone other than the person who posted it.", "A transaction reversal is requested", "The requester posted the original transaction", "Refuses the reversal and asks for a second person", "High"),
  ],
  workflows: [
    workflow({
      title: "Customer onboarding and account opening",
      description: "Takes a new customer from application through identity verification and watch-list screening to an open account, with any match reviewed by compliance.",
      trigger: "A new customer applies at a branch or online.",
      sla: "Account open within 1 business day when checks are clear",
      level: "Automated with human approval",
      rules: ["No account is opened before identity is verified.", "A watch-list match is decided by the Compliance Officer.", "Every customer is given a risk grade."],
      notifications: [
        { event: "Identity check needs review", channel: "In-app", recipient: "Compliance Officer" },
        { event: "Account opened", channel: "Email", recipient: "Customer" },
      ],
      bpmn: flow(
        ["Branch Officer", "System", "Compliance Officer", "Customer"],
        [
          "s | start | Branch Officer | 0 | New customer applies",
          "cap | task | Branch Officer | 1 | Capture details and documents",
          "idv | service | System | 2 | Verify identity and screen watch lists",
          "clr | gateway | System | 3 | Clear?",
          "risk | service | System | 4 | Assign a risk grade",
          "co | task | Compliance Officer | 4 | Review the match",
          "cok | gateway | Compliance Officer | 5 | Cleared?",
          "dec | end | Compliance Officer | 6 | Application declined",
          "open | service | System | 6 | Open the account and issue details",
          "wel | task | Customer | 7 | Activate online access",
          "e | end | System | 8 | Account open",
        ],
        ["s > cap", "cap > idv", "idv > clr", "clr > risk : Yes", "clr > co : No", "co > cok", "cok > open : Yes", "cok > dec : No", "risk > open", "open > wel", "wel > e"],
      ),
    }),
    workflow({
      title: "Monthly statement run",
      description: "Posts the month's interest and fees, produces every statement, checks the totals against the ledger, and delivers by email or post.",
      trigger: "The last day of the month.",
      sla: "Statements delivered by the third working day",
      level: "Fully automated",
      rules: ["Interest is worked out daily on the closing balance and posted monthly.", "Statements are not released until totals agree with the ledger.", "A returned statement prompts a contact-details check."],
      notifications: [
        { event: "Statement totals do not agree", channel: "In-app", recipient: "Operations Clerk" },
        { event: "Statement ready", channel: "Email", recipient: "Customer" },
      ],
      bpmn: flow(
        ["System", "Operations Clerk", "Customer"],
        [
          "s | timer | System | 0 | Last day of the month",
          "int | service | System | 1 | Post the month's interest and fees",
          "gen | service | System | 2 | Generate a statement for every account",
          "chk | service | System | 3 | Check totals against the ledger",
          "bal | gateway | System | 4 | Totals agree?",
          "fix | task | Operations Clerk | 4 | Investigate and correct",
          "par | parallel | System | 5 | At the same time",
          "email | service | System | 6 | Send by email or online",
          "post | task | Operations Clerk | 6 | Release the postal batch",
          "rcv | task | Customer | 7 | Receive the statement",
          "ret | gateway | Customer | 8 | Returned undelivered?",
          "upd | task | Operations Clerk | 9 | Update contact details",
          "e | end | System | 9 | Statement run closed",
          "e2 | end | Operations Clerk | 10 | Followed up",
        ],
        ["s > int", "int > gen", "gen > chk", "chk > bal", "bal > par : Yes", "bal > fix : No", "fix > chk : Check again", "par > email", "par > post", "email > rcv", "post > rcv", "rcv > ret", "ret > upd : Yes", "ret > e : No", "upd > e2"],
      ),
    }),
  ],
};

/** A blueprint with its extra records, roles, assistants, rules and workflows added. */
export function extend(bp: Blueprint, x: Extra): Blueprint {
  return {
    ...bp,
    entities: [...bp.entities, ...x.entities],
    roles: [...bp.roles, ...x.roles],
    agents: [...bp.agents, ...x.agents],
    rules: [...(bp.rules ?? []), ...x.rules],
    workflows: [...(bp.workflows ?? []), ...x.workflows],
  };
}
