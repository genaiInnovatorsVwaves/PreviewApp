import { A, E, I, P, R, type Blueprint } from "./blueprint";

/**
 * Domain library. Each entry describes one kind of enterprise application: the records it keeps,
 * how they move, who works on them, what was broken before and what improves. `matchDomain` picks
 * the entry for a catalog card from its title; the first match wins, so specific domains come first.
 */

interface Domain {
  test: RegExp;
  /** Restrict to a business area: "ns" network, "os" operations, "es" enterprise. */
  only?: string;
  bp: Blueprint;
}

const fieldOps: Blueprint = {
  domain: "field operations",
  entities: [
    E("Work order", "A job to be done on site by a field crew", "summary, job type:Install/Repair/Inspection/Preventive, priority:Low/Medium/High/Critical, site>Site, technician>Technician, scheduled for:date, estimated hours:num, parts cost:money, notes:long", "Requested>Scheduled>Dispatched>On site>Completed>Verified|Cancelled", "Fibre splice repair at Elm Street cabinet; Rooftop antenna realignment; Quarterly generator inspection; New enterprise circuit install; Battery bank replacement"),
    E("Site", "A physical location where work is carried out", "site name, region:North/South/East/West/Central, site type:Tower/Rooftop/Exchange/Customer premises, address, access window, hazard notes:long", "", "Elm Street Cabinet 14; Harbour Rooftop B; Northfield Exchange; Riverside Tower 7"),
    E("Technician", "A field engineer or contractor crew member", "full name, skill level:Trainee/Qualified/Senior/Lead, home region:North/South/East/West/Central, certification expiry:date, on shift:bool"),
    E("Inspection", "A structured safety or quality check carried out on site", "checklist name, work order>Work order, site>Site, inspector>Technician, inspected on:date, score:pct", "Planned>In progress>Submitted>Reviewed|Failed"),
    E("Finding", "A defect or hazard raised during an inspection", "description, severity:Minor/Major/Critical, inspection>Inspection, due by:date, corrective action:long", "Open>Assigned>Fixed>Verified"),
  ],
  roles: [R("Dispatcher", "operator", "Schedules crews and keeps every job moving"), R("Field Technician", "operator", "Carries out the work and records it on site"), R("Field Operations Manager", "approver", "Approves completed work and owns service levels"), R("Safety Officer", "viewer", "Reviews inspections and tracks open hazards")],
  problems: [P("Jobs assigned by phone and spreadsheet", "Dispatchers match crews to jobs from memory, so the nearest qualified technician is often not the one sent."), P("No live view of the field", "Managers learn that a job slipped only when the customer calls."), P("Paper inspections", "Safety findings sit in notebooks for days before anyone can act on them."), P("Repeat visits", "A third of jobs need a second visit because parts or site access were not checked first.")],
  outcomes: ["Every job goes to the nearest qualified technician automatically", "Managers see each crew and job status as it happens", "Safety findings reach the right owner the same day", "First-time fix rate rises because parts and access are confirmed before dispatch"],
  integrations: [I("Workforce management", "Shift rosters and technician certifications", "Inbound"), I("Asset inventory", "Site and equipment records"), I("Customer notifications", "Appointment and arrival messages", "Outbound")],
  agents: [A("Dispatch Assistant", "Work order", "Recommends the best technician for each job from skill, distance and remaining shift time"), A("Inspection Summariser", "Inspection", "Reads inspection notes and photos and drafts the findings with a suggested severity")],
  tools: ["Spreadsheets", "Phone calls", "Paper checklists"],
  metric: { name: "Work orders completed", unit: "per work order" },
};

const billing: Blueprint = {
  domain: "billing and revenue",
  entities: [
    E("Invoice", "A bill issued to a customer account for a billing period", "invoice number, account>Customer account, rate plan>Rate plan, period start:date, due date:date, amount due:money, tax:money, currency:USD/EUR/GBP/INR", "Draft>Rated>Issued>Paid|Disputed/Written off", "March cycle, Northwind Logistics; Enterprise fleet plan, Q1; Roaming usage, Aurora Travel; Family plan, account 20418"),
    E("Customer account", "The party that is billed", "account name, segment:Consumer/Business/Enterprise/Wholesale, credit limit:money, billing cycle:Monthly/Quarterly, payment terms:Net 15/Net 30/Net 45", "Prospect>Active>Suspended>Closed", "Northwind Logistics; Aurora Travel Group; Helix Manufacturing; City of Marlow"),
    E("Rate plan", "The prices and allowances applied when usage is rated", "plan name, plan type:Postpaid/Prepaid/Enterprise/IoT/Roaming, base fee:money, per-unit rate:money, effective from:date", "Draft>Approved>Active>Retired", "Business Unlimited 50; IoT Pay-per-MB; Roam Europe Daily"),
    E("Charge", "One rated line on an invoice", "description, invoice>Invoice, charge type:Recurring/Usage/One-off/Adjustment, quantity:num, amount:money"),
    E("Payment", "Money received against an invoice", "reference, invoice>Invoice, method:Card/Bank transfer/Direct debit/Wallet, received on:date, amount:money", "Pending>Cleared>Reconciled|Failed/Refunded"),
    E("Dispute", "A customer's challenge to an invoice or charge", "reason, invoice>Invoice, disputed amount:money, raised on:date, resolution:long", "Raised>Investigating>Approved>Credited|Rejected"),
  ],
  roles: [R("Billing Analyst", "operator", "Runs billing cycles and fixes rating exceptions"), R("Collections Agent", "operator", "Chases overdue invoices and records payments"), R("Revenue Assurance Manager", "approver", "Approves rate plans, credits and write-offs"), R("Finance Controller", "viewer", "Monitors billed, collected and disputed revenue")],
  problems: [P("Billing errors found by customers", "Rating mistakes surface as disputes weeks after the invoice went out."), P("Plan changes take a release", "A new price needs a code change and a deployment window."), P("Collections worked from exports", "Agents chase overdue invoices from a spreadsheet that is a day old."), P("Credits without control", "Adjustments are approved by email, with no limit by role.")],
  outcomes: ["Rating exceptions are caught before an invoice is issued", "New rate plans go live the day they are approved", "Overdue invoices are chased automatically at 7, 14 and 30 days", "Every credit and write-off is approved within a set limit and audited"],
  integrations: [I("General ledger", "Posts billed and collected revenue", "Outbound"), I("Payment gateway", "Card and direct-debit collection"), I("CRM", "Customer accounts and contracts", "Inbound"), I("Usage mediation", "Rated usage events", "Inbound")],
  agents: [A("Invoice Checker", "Invoice", "Compares each draft invoice with the account's history and flags charges that look wrong"), A("Dispute Triage Agent", "Dispute", "Reads the dispute, finds the charge and rate plan behind it, and proposes a resolution"), A("Collections Prioritiser", "Payment", "Ranks overdue accounts by amount and likelihood to pay")],
  tools: ["Legacy billing system", "Spreadsheets", "Email approvals"],
  metric: { name: "Invoices issued", unit: "per invoice" },
};

const usage: Blueprint = {
  domain: "usage and settlement",
  entities: [
    E("Usage batch", "A file of usage records received from a network element or partner", "batch name, source>Record source, received at:datetime, records:num, rejected:num, value:money", "Received>Validated>Normalised>Rated>Settled|Quarantined", "MSC-North voice, hourly; Roaming TAP-in, Vodanet; SMSC bulk, campaign 2291; Data session records, PGW-2"),
    E("Record source", "A switch, gateway or partner that produces usage", "source name, source type:Voice/SMS/Data/Roaming/Interconnect, format:ASN.1/CSV/TAP3/JSON, expected interval:Hourly/Daily, active:bool"),
    E("Partner", "Another operator the business exchanges traffic with", "partner name, country, agreement type:Roaming/Interconnect/Wholesale, settlement currency:USD/EUR/SDR, agreement end:date", "Onboarding>Testing>Live>Suspended"),
    E("Exception", "A record that failed validation or rating", "reason, batch>Usage batch, exception type:Duplicate/Missing field/Unknown subscriber/Rate not found, records affected:num", "Open>Investigating>Reprocessed|Discarded"),
    E("Settlement", "The amount owed to or by a partner for a period", "period, partner>Partner, direction:Payable/Receivable, amount:money, due date:date", "Calculated>Reviewed>Approved>Invoiced>Paid|Disputed"),
  ],
  roles: [R("Mediation Engineer", "operator", "Keeps usage flowing and clears exceptions"), R("Settlement Analyst", "operator", "Prepares and reconciles partner settlements"), R("Wholesale Manager", "approver", "Approves settlements and partner go-lives"), R("Revenue Assurance Lead", "viewer", "Watches for leakage across every source")],
  problems: [P("Lost usage goes unnoticed", "A source that stops sending files is found at month end, after the revenue is gone."), P("Exceptions reprocessed by hand", "Engineers fix and reload rejected records one file at a time."), P("Partner disputes drag on", "Each side holds different totals and nobody can show the records behind theirs."), P("Settlement by spreadsheet", "Amounts are recalculated manually every cycle.")],
  outcomes: ["A missing or short file raises an alert within the hour", "Most exceptions are corrected and reprocessed automatically", "Every settlement figure drills down to its records", "Settlements are calculated, approved and invoiced in one flow"],
  integrations: [I("Network elements", "Raw usage files", "Inbound"), I("Billing system", "Rated usage", "Outbound"), I("Clearing house", "Partner record exchange"), I("General ledger", "Payables and receivables", "Outbound")],
  agents: [A("Leakage Watcher", "Usage batch", "Compares each source's volume with its normal pattern and flags gaps"), A("Exception Fixer", "Exception", "Proposes a correction for each failed record and reprocesses when confident")],
  tools: ["Mediation scripts", "Spreadsheets", "Partner emails"],
  metric: { name: "Usage records processed", unit: "per million records" },
};

const provisioning: Blueprint = {
  domain: "service provisioning",
  entities: [
    E("Service order", "A request to activate, change or cease a service", "order reference, subscriber>Subscriber, order type:Activate/Change/Suspend/Port in/Port out/Cease, service:Mobile/Fixed/IoT/Enterprise APN, requested date:date, channel:Retail/Online/Partner/API", "Submitted>Validated>Provisioning>Activated>Confirmed|Failed/Cancelled", "Port-in from Telnova, 4 lines; Enterprise APN for Helix; IoT batch activation, 500 SIMs; Fixed line move, Marlow Road"),
    E("Subscriber", "A person or organisation holding one or more services", "name, identifier, segment:Consumer/Business/Enterprise, identity verified:bool, joined on:date", "Pending>Active>Suspended>Terminated", "Helix Manufacturing; R. Menon; Aurora Travel Group; City of Marlow"),
    E("Resource", "A number, SIM or device assigned to a service", "identifier, resource type:MSISDN/SIM/eSIM profile/IP address/CPE device, subscriber>Subscriber, range or batch", "Available>Reserved>Assigned>Quarantined>Released"),
    E("Provisioning task", "One step carried out on a network system for an order", "step name, order>Service order, target system:HLR/HSS/PCRF/IMS/OSS, attempts:num, last error:long", "Queued>Running>Succeeded|Failed/Rolled back"),
    E("Port request", "A number moving to or from another operator", "number, order>Service order, other operator, direction:Port in/Port out, port date:date", "Requested>Validated>Scheduled>Completed|Rejected"),
  ],
  roles: [R("Provisioning Engineer", "operator", "Resolves failed orders and network errors"), R("Order Desk Agent", "operator", "Raises and tracks customer orders"), R("Service Activation Manager", "approver", "Approves bulk and high-risk changes"), R("Customer Operations Lead", "viewer", "Tracks activation time and fallout")],
  problems: [P("Orders stall between systems", "An order that fails on one network element sits unnoticed until the customer complains."), P("Manual re-keying", "Agents type the same order into three systems."), P("Number and SIM stock out of sync", "Resources show as free in one place and assigned in another."), P("Port deadlines missed", "Regulated porting windows are tracked on a shared calendar.")],
  outcomes: ["Every order is tracked step by step across the network", "A failed step retries, then rolls back cleanly and alerts an engineer", "One inventory of numbers, SIMs and devices", "Porting deadlines are enforced by the system"],
  integrations: [I("HLR / HSS", "Subscriber profiles on the network"), I("Number portability clearinghouse", "Port requests between operators"), I("CRM", "Customer orders", "Inbound"), I("Billing system", "Service start and stop", "Outbound")],
  agents: [A("Fallout Resolver", "Provisioning task", "Reads the network error, finds the cause and proposes or applies the fix"), A("Order Validator", "Service order", "Checks an order for missing or conflicting details before it reaches the network")],
  tools: ["Legacy provisioning portal", "Network element consoles", "Spreadsheets"],
  metric: { name: "Orders activated", unit: "per order" },
};

const assurance: Blueprint = {
  domain: "network assurance",
  entities: [
    E("Incident", "A service-affecting network problem being worked", "title, severity:Minor/Major/Critical, network element>Network element, customers affected:num, started at:datetime, cause:long", "Detected>Acknowledged>Diagnosing>Mitigated>Resolved>Reviewed", "Fibre cut, North ring; Core router CPU exhaustion; Cell cluster outage, Harbour district; DNS resolution failures"),
    E("Alarm", "A raw event raised by a network element", "alarm text, network element>Network element, incident>Incident, alarm type:Equipment/Link/Performance/Security, raised at:datetime", "Raised>Correlated>Cleared|Suppressed"),
    E("Network element", "A device or link in the network", "element name, element type:Router/Switch/Cell site/Fibre span/Core node, vendor:Ericsson/Nokia/Cisco/Juniper/Huawei, region:North/South/East/West/Central, software version", "Planned>In service>Maintenance>Retired", "RTR-NOR-014; CELL-HBR-221; SPAN-N-RING-3; CORE-PGW-2"),
    E("Maintenance window", "A planned period of work on the network", "change summary, network element>Network element, starts at:datetime, risk:Low/Medium/High, rollback plan:long", "Requested>Approved>In progress>Completed|Cancelled"),
    E("Customer notice", "A message to customers about an incident or planned work", "headline, incident>Incident, audience:Enterprise/Consumer/Wholesale/Internal, channel:Email/SMS/Status page", "Draft>Approved>Sent"),
  ],
  roles: [R("NOC Engineer", "operator", "Triage alarms and restores service"), R("Incident Manager", "approver", "Runs major incidents and approves customer notices"), R("Change Manager", "approver", "Approves maintenance windows"), R("Head of Network Operations", "viewer", "Tracks availability and time to restore")],
  problems: [P("Alarm floods", "One fault raises thousands of alarms and the cause is buried."), P("Slow diagnosis", "Engineers jump between vendor consoles to piece the picture together."), P("Customers told late", "Notices are written by hand after the incident is already known publicly."), P("Clashing maintenance", "Planned work on two paths of the same service gets approved for the same night.")],
  outcomes: ["Related alarms collapse into one incident with a probable cause", "Engineers see the affected services and customers on one screen", "Customer notices are drafted from the incident and sent in minutes", "Conflicting maintenance windows are blocked before approval"],
  integrations: [I("Element managers", "Alarms and performance counters", "Inbound"), I("Network inventory", "Topology and service mapping", "Inbound"), I("Ticketing", "Field dispatch and vendor cases"), I("Status page", "Customer communications", "Outbound")],
  agents: [A("Alarm Correlator", "Alarm", "Groups alarms by topology and time and names the most likely root element"), A("Incident Scribe", "Incident", "Keeps the timeline and drafts the customer notice and review"), A("Fault Predictor", "Network element", "Flags elements whose counters match the pattern seen before past failures")],
  tools: ["Vendor element managers", "Email bridges", "Spreadsheets"],
  metric: { name: "Incidents handled", unit: "per incident" },
};

const networkPlanning: Blueprint = {
  domain: "network planning and assets",
  entities: [
    E("Site", "A physical network location", "site name, site type:Macro tower/Rooftop/Small cell/Exchange/Data hall, region:North/South/East/West/Central, landlord, power source:Grid/Hybrid/Solar/Diesel, lease end:date", "Candidate>Acquired>Built>On air>Decommissioned", "Harbour Rooftop B; Riverside Tower 7; Northfield Exchange; Mill Lane Small Cell 3"),
    E("Network asset", "Equipment installed at a site", "asset tag, site>Site, asset type:Antenna/Radio/Baseband/Router/Battery/Rectifier, vendor:Ericsson/Nokia/Cisco/Huawei/Vertiv, installed on:date, warranty end:date", "Ordered>In store>Installed>In service>Retired"),
    E("Capacity plan", "A forecast and the upgrade it justifies", "plan name, site>Site, technology:4G/5G/Fibre/Microwave, current utilisation:pct, forecast utilisation:pct, proposed spend:money, needed by:date", "Draft>Modelled>Reviewed>Approved>Delivered|Deferred", "Harbour district 5G densification; North ring backhaul upgrade; Stadium event capacity; Rural coverage phase 2"),
    E("Licence", "A spectrum licence or regulatory permit", "licence name, band, region:North/South/East/West/Central, expires on:date, annual fee:money", "Applied>Granted>Active>Renewal due>Expired"),
    E("Change request", "A proposed change to network configuration", "summary, site>Site, change type:Parameter/Software/Hardware/Topology, risk:Low/Medium/High, planned for:date", "Raised>Assessed>Approved>Implemented>Verified|Rejected"),
  ],
  roles: [R("Network Planner", "operator", "Models demand and proposes upgrades"), R("Site Engineer", "operator", "Keeps site and asset records accurate"), R("Head of Network Engineering", "approver", "Approves plans, changes and spend"), R("Finance Partner", "viewer", "Tracks planned against committed capital")],
  problems: [P("Plans built on stale data", "Utilisation figures are exported monthly, so upgrades arrive after congestion."), P("Asset records do not match the field", "Equipment on site differs from the register in one case in five."), P("Licences and leases tracked in calendars", "Renewal dates are missed and fees paid late."), P("Spend approved without the model", "Capital requests reach finance without the forecast behind them.")],
  outcomes: ["Capacity plans update from live utilisation", "One register of sites and assets, reconciled against the network", "Licence and lease renewals are raised 90 days ahead", "Every capital request carries its forecast and expected return"],
  integrations: [I("Performance management", "Utilisation and traffic counters", "Inbound"), I("Asset register", "Equipment and warranty records"), I("ERP", "Capital budgets and purchase orders"), I("GIS", "Site locations and coverage maps", "Inbound")],
  agents: [A("Capacity Forecaster", "Capacity plan", "Projects utilisation per site and proposes the cheapest upgrade that meets it"), A("Register Reconciler", "Network asset", "Compares discovered equipment with the register and lists the differences")],
  tools: ["Planning spreadsheets", "Vendor tools", "Shared calendars"],
  metric: { name: "Sites managed", unit: "per site per month" },
};

const delivery: Blueprint = {
  domain: "software delivery",
  entities: [
    E("Release", "A version of a service moving towards production", "release name, service>Service, version, strategy:Rolling/Canary/Blue-green, risk:Low/Medium/High, planned for:datetime, change summary:long", "Built>Tested>Approved>Rolling out>Live>Verified|Rolled back", "payments-api 4.12.0; checkout-web 2026.48; identity-service 3.7.1; search-indexer 1.19.0"),
    E("Service", "A deployable application owned by a team", "service name, owning team, tier:Tier 1/Tier 2/Tier 3, language:Java/Go/Python/TypeScript, repository", "Proposed>Active>Deprecated>Retired", "payments-api; checkout-web; identity-service; search-indexer"),
    E("Deployment", "One rollout of a release to an environment", "release>Release, environment:Dev/Staging/Canary/Production, traffic share:pct, started at:datetime, error rate:pct", "Queued>Deploying>Observing>Promoted|Aborted"),
    E("Approval gate", "A check a release must pass before it proceeds", "gate name, release>Release, gate type:Tests/Security scan/Change approval/Freeze window, evidence:long", "Pending>Passed|Failed/Waived"),
    E("Freeze window", "A period in which production changes are restricted", "window name, starts at:datetime, ends at:datetime, scope:All services/Tier 1 only/Region, reason", "Proposed>Approved>Active>Ended"),
  ],
  roles: [R("Software Engineer", "operator", "Ships releases for their team's services"), R("Release Manager", "approver", "Approves risky releases and freeze exceptions"), R("Site Reliability Engineer", "operator", "Watches rollouts and triggers rollbacks"), R("VP of Engineering", "viewer", "Tracks release frequency and failure rate")],
  problems: [P("Every team deploys differently", "Each service has its own scripts, so nobody can say what is in production."), P("Bad releases reach everyone", "Changes go to all users at once and are rolled back by hand."), P("Approvals in chat", "Sign-off for a risky change is a thumbs-up in a channel."), P("Freezes ignored", "Changes slip into production during a declared freeze.")],
  outcomes: ["One pipeline and one record of what is running where", "Releases reach 5% of traffic first and roll back automatically on errors", "Every approval is recorded against the release", "Freeze windows are enforced by the pipeline"],
  integrations: [I("Source control", "Commits and pull requests", "Inbound"), I("Kubernetes clusters", "Deploys and traffic shifting", "Outbound"), I("Observability platform", "Error rate and latency during rollout", "Inbound"), I("Chat", "Approvals and rollout updates", "Outbound")],
  agents: [A("Rollout Guardian", "Deployment", "Watches error rate and latency during a rollout and halts or rolls back when they degrade"), A("Change Risk Scorer", "Release", "Scores each release from its size, history and blast radius"), A("Release Notes Writer", "Release", "Summarises merged changes into notes for users and support")],
  tools: ["Team-specific scripts", "CI servers", "Chat approvals"],
  metric: { name: "Deployments", unit: "per deployment" },
};

const platform: Blueprint = {
  domain: "platform engineering",
  entities: [
    E("Environment", "A place where teams run their services", "environment name, purpose:Development/Preview/Staging/Production, cluster>Cluster, owning team, monthly cost:money, expires on:date", "Requested>Provisioning>Ready>Idle>Destroyed", "checkout-preview-2291; payments-staging; data-sandbox-ml; identity-prod-eu"),
    E("Cluster", "A Kubernetes cluster in the fleet", "cluster name, region:us-east/us-west/eu-west/ap-south, version, node count:num, provider:AWS/Azure/GCP/On-premises", "Planned>Active>Upgrading>Draining>Retired", "prod-eu-west-1; prod-us-east-2; staging-shared; gpu-ap-south-1"),
    E("Provisioning request", "A team's request for infrastructure", "summary, environment>Environment, template:Web service/Worker/Database/Data pipeline, requested by, estimated cost:money", "Submitted>Policy check>Approved>Applied|Rejected"),
    E("Config change", "A change to infrastructure configuration", "summary, cluster>Cluster, module, change type:Create/Update/Destroy, resources affected:num", "Planned>Reviewed>Approved>Applied>Verified|Reverted"),
    E("Drift finding", "A difference between declared and actual infrastructure", "resource, cluster>Cluster, drift type:Manual change/Missing/Unmanaged, severity:Low/Medium/High, detected at:datetime", "Detected>Triaged>Reconciled|Accepted"),
  ],
  roles: [R("Application Developer", "operator", "Requests environments and infrastructure for their team"), R("Platform Engineer", "operator", "Runs the fleet and reviews changes"), R("Platform Lead", "approver", "Approves production changes and policy exceptions"), R("Head of Engineering", "viewer", "Tracks adoption, cost and reliability")],
  problems: [P("Days to get an environment", "Developers raise a ticket and wait for someone to run scripts."), P("Forgotten environments", "Preview and test environments run for months after the work ended."), P("Manual changes in production", "Console edits drift from the declared configuration until an upgrade breaks."), P("Upgrades avoided", "Clusters fall versions behind because each upgrade is a manual project.")],
  outcomes: ["A standard environment is ready in minutes from a template", "Idle environments are reclaimed automatically", "Drift is detected daily and reconciled or explicitly accepted", "Cluster upgrades run as a planned, repeatable process"],
  integrations: [I("Cloud providers", "Compute, network and storage"), I("Source control", "Infrastructure definitions", "Inbound"), I("Identity provider", "Team membership and access", "Inbound"), I("Cost management", "Spend by team and environment", "Outbound")],
  agents: [A("Policy Checker", "Provisioning request", "Checks each request against security and cost policy and explains any failure"), A("Drift Explainer", "Drift finding", "Finds who changed a resource and proposes the fix"), A("Upgrade Planner", "Cluster", "Sequences cluster upgrades around workloads and freeze windows")],
  tools: ["Tickets", "Hand-run scripts", "Cloud consoles"],
  metric: { name: "Environments provisioned", unit: "per environment" },
};

const reliability: Blueprint = {
  domain: "reliability and operations",
  entities: [
    E("Incident", "An unplanned disruption to a service", "title, service>Service, severity:SEV1/SEV2/SEV3/SEV4, detected at:datetime, customer impact:long, commander", "Declared>Investigating>Mitigated>Resolved>Reviewed", "Checkout latency above 4s; Login failures in EU region; Search index lag; Payment webhook backlog"),
    E("Service", "A system with an owner and reliability targets", "service name, owning team, tier:Tier 1/Tier 2/Tier 3, availability target:pct, error budget left:pct", "Onboarding>Monitored>Deprecated", "checkout-web; identity-service; search-indexer; payments-api"),
    E("Alert rule", "A condition that pages someone when it is met", "rule name, service>Service, signal:Error rate/Latency/Saturation/Availability, threshold, routes to", "Draft>Reviewed>Active>Muted"),
    E("On-call shift", "A period when a person is responsible for a service", "engineer, service>Service, starts at:datetime, ends at:datetime, escalation level:Primary/Secondary/Manager", "Scheduled>Active>Handed over"),
    E("Follow-up action", "Work agreed in a post-incident review", "summary, incident>Incident, action type:Prevent/Detect/Mitigate/Process, owner, due by:date", "Open>In progress>Done>Verified"),
    E("Runbook", "The documented steps for a known problem", "runbook name, service>Service, automated:bool, last used:date", "Draft>Reviewed>Published>Retired"),
  ],
  roles: [R("On-call Engineer", "operator", "Responds to pages and restores service"), R("Incident Commander", "approver", "Leads major incidents and signs off reviews"), R("Service Owner", "approver", "Owns targets, alerts and follow-up actions"), R("Head of Reliability", "viewer", "Tracks availability and error budgets")],
  problems: [P("Too many pages", "Most alerts need no action, so the real ones are missed."), P("Context scattered", "Responders search chat, dashboards and wikis while the incident runs."), P("Reviews without follow-through", "Actions agreed after an incident are never tracked to done."), P("Reliability by opinion", "Teams argue about whether a service is healthy enough to ship.")],
  outcomes: ["Alerts that never lead to action are identified and removed", "Every incident has one timeline with its alerts, changes and decisions", "Follow-up actions have owners and due dates, and are reported until closed", "Error budgets decide when a team ships and when it stabilises"],
  integrations: [I("Monitoring platform", "Metrics, logs and alerts", "Inbound"), I("Paging service", "Notifies the on-call engineer", "Outbound"), I("Chat", "Incident channels and updates"), I("Deployment pipeline", "Recent changes per service", "Inbound")],
  agents: [A("Alert Triage Agent", "Alert rule", "Groups duplicate alerts and suppresses those that have never needed action"), A("Incident Summariser", "Incident", "Builds the timeline and drafts the review"), A("Runbook Runner", "Runbook", "Carries out safe runbook steps and reports the result")],
  tools: ["Chat channels", "Dashboards", "Wiki pages"],
  metric: { name: "Incidents managed", unit: "per incident" },
};

const security: Blueprint = {
  domain: "security operations",
  entities: [
    E("Finding", "A vulnerability, misconfiguration or suspicious event", "title, asset>Asset, severity:Low/Medium/High/Critical, source:Scanner/Penetration test/Detection rule/Audit, detected on:date, fix by:date", "New>Triaged>Assigned>Remediated>Verified|Accepted risk/False positive", "OpenSSL CVE on payment hosts; Public storage bucket; Unsigned image in production; Dormant admin account"),
    E("Asset", "A system, application or data store that must be protected", "asset name, asset type:Server/Container image/Application/Database/Cloud account, owner, data classification:Public/Internal/Confidential/Restricted, internet facing:bool", "Discovered>Classified>Monitored>Decommissioned", "payments-db-prod; identity-service image; analytics cloud account; hr-portal"),
    E("Access request", "A request for time-limited or elevated access", "justification, asset>Asset, requester, access level:Read/Write/Admin, duration hours:num", "Requested>Approved>Granted>Expired|Denied/Revoked"),
    E("Secret", "A credential or key with a rotation policy", "secret name, asset>Asset, secret type:API key/Database password/Certificate/Token, rotates every days:num, expires on:date", "Issued>Active>Rotation due>Rotated|Revoked"),
    E("Exception", "An approved, time-limited deviation from policy", "reason, finding>Finding, compensating control:long, expires on:date", "Requested>Reviewed>Approved>Expired|Rejected"),
  ],
  roles: [R("Security Analyst", "operator", "Triage findings and investigates events"), R("System Owner", "operator", "Fixes findings on the assets they own"), R("Security Manager", "approver", "Approves access, exceptions and risk acceptance"), R("CISO", "viewer", "Tracks exposure and time to remediate")],
  problems: [P("Findings in five tools", "Each scanner has its own list and nobody sees total exposure."), P("No owner, no fix", "Findings stay open because the asset has no named owner."), P("Standing admin access", "Privileged access granted for one task is never removed."), P("Secrets that never rotate", "Keys and passwords are years old and shared in documents.")],
  outcomes: ["One prioritised list of findings across every tool", "Every finding has an owner and a due date set by severity", "Elevated access is granted for hours, then removed automatically", "Secrets rotate on schedule with no manual step"],
  integrations: [I("Vulnerability scanners", "Findings per asset", "Inbound"), I("Identity provider", "Grants and revokes access"), I("Cloud accounts", "Asset discovery and configuration", "Inbound"), I("Ticketing", "Remediation work for system owners", "Outbound")],
  agents: [A("Finding Prioritiser", "Finding", "Ranks findings by exploitability, exposure and the value of the asset"), A("Access Reviewer", "Access request", "Checks a request against the requester's role and past use"), A("Remediation Guide", "Finding", "Writes the fix steps for the asset's platform")],
  tools: ["Scanner consoles", "Spreadsheets", "Email approvals"],
  metric: { name: "Findings remediated", unit: "per finding" },
};

const grc: Blueprint = {
  domain: "risk and compliance",
  entities: [
    E("Control", "A safeguard the organisation must operate and evidence", "control name, framework:ISO 27001/SOC 2/GDPR/SOX/Internal policy, owner, frequency:Continuous/Monthly/Quarterly/Annual, last tested:date", "Designed>Implemented>Tested>Effective|Deficient", "Quarterly access recertification; Change approval before production; Data subject request within 30 days; Vendor due diligence"),
    E("Risk", "Something that could harm the business", "title, category:Operational/Financial/Regulatory/Cyber/Third party, likelihood:Rare/Possible/Likely, impact:Minor/Moderate/Major/Severe, owner, exposure:money", "Identified>Assessed>Treated>Monitored>Closed|Accepted", "Loss of key supplier; Regulatory fine for late filing; Customer data exposure; Project overrun on core migration"),
    E("Evidence item", "Proof that a control operated", "title, control>Control, period, collected on:date, collected by:Automation/Owner/Auditor", "Requested>Submitted>Reviewed>Accepted|Rejected"),
    E("Audit", "An internal or external examination", "audit name, scope, auditor, audit type:Internal/External/Regulatory, starts on:date", "Planned>Fieldwork>Draft report>Final report>Closed"),
    E("Remediation action", "Work to fix a deficiency or reduce a risk", "summary, risk>Risk, control>Control, owner, due by:date, cost:money", "Open>In progress>Completed>Verified|Overdue"),
    E("Regulatory filing", "A submission owed to a regulator", "filing name, regulator, jurisdiction, due on:date", "Scheduled>Drafting>Reviewed>Filed>Acknowledged"),
  ],
  roles: [R("Compliance Analyst", "operator", "Collects evidence and tracks obligations"), R("Control Owner", "operator", "Operates controls and completes actions"), R("Chief Risk Officer", "approver", "Approves risk acceptance and treatment"), R("Internal Auditor", "viewer", "Tests controls and reports to the board")],
  problems: [P("Evidence gathered by email", "Every audit starts with weeks of chasing screenshots."), P("Risk registers nobody updates", "Each unit keeps its own spreadsheet with its own scoring."), P("Deadlines found late", "Filing and review dates surface days before they are due."), P("Actions that never close", "Audit findings are reopened year after year.")],
  outcomes: ["Evidence is collected automatically where a system can supply it", "One risk register with one scoring method across the business", "Obligations are raised to their owner 60, 30 and 7 days ahead", "Every finding has an owner, a date and visible progress"],
  integrations: [I("Identity provider", "Access evidence", "Inbound"), I("Ticketing", "Change and incident evidence", "Inbound"), I("Document management", "Policies and reports"), I("Board reporting", "Risk and compliance position", "Outbound")],
  agents: [A("Evidence Collector", "Evidence item", "Pulls evidence from source systems and checks it covers the period"), A("Risk Scoring Assistant", "Risk", "Suggests likelihood and impact from similar past risks"), A("Regulation Watcher", "Regulatory filing", "Reads regulatory updates and lists the obligations that change")],
  tools: ["Spreadsheets", "Shared drives", "Email"],
  metric: { name: "Controls tested", unit: "per control test" },
};

const finance: Blueprint = {
  domain: "financial planning and control",
  entities: [
    E("Budget", "The approved spend for a cost centre and period", "budget name, cost centre>Cost centre, fiscal year, category:Opex/Capex/Headcount/Cloud, approved amount:money, committed:money", "Draft>Submitted>Reviewed>Approved>Closed|Revised", "FY26 Network capex, North; Cloud platform opex; Field operations headcount; Marketing Q2"),
    E("Cost centre", "A team or programme that owns spend", "name, owner, business unit:Technology/Operations/Commercial/Corporate, region:North/South/East/West/Central"),
    E("Cost line", "An actual cost booked against a budget", "description, budget>Budget, source:Invoice/Payroll/Cloud bill/Journal, booked on:date, amount:money", "Booked>Allocated>Reconciled|Disputed"),
    E("Forecast", "The expected outcome for a period", "forecast name, budget>Budget, period, method:Driver based/Trend/Manual, forecast amount:money, confidence:pct", "Draft>Reviewed>Approved>Superseded"),
    E("Variance", "A gap between plan and actual that needs explaining", "summary, budget>Budget, variance amount:money, variance pct:pct, cause:Volume/Price/Timing/Scope, explanation:long", "Flagged>Explained>Accepted|Action required"),
    E("Spend request", "A request to commit money", "purpose, budget>Budget, requester, amount:money, needed by:date", "Submitted>Manager approved>Finance approved>Committed|Rejected"),
  ],
  roles: [R("Financial Analyst", "operator", "Builds forecasts and explains variances"), R("Budget Owner", "operator", "Owns a cost centre's plan and spend"), R("Finance Controller", "approver", "Approves budgets, forecasts and large spend"), R("CFO", "viewer", "Reviews plan against actual across the business")],
  problems: [P("Month-end surprises", "Overspend is found when the books close, weeks after it happened."), P("Forecasts rebuilt by hand", "Analysts spend the first two weeks of each month merging spreadsheets."), P("Unowned variances", "Nobody is asked to explain a gap until the review meeting."), P("Approvals outside the system", "Spend is committed on an email and reconciled later.")],
  outcomes: ["Actuals are compared with plan daily, not monthly", "Forecasts refresh from drivers in minutes", "Each variance above threshold goes to its owner for an explanation", "No spend is committed without an approved request"],
  integrations: [I("ERP general ledger", "Actuals and commitments", "Inbound"), I("Cloud billing", "Daily cloud costs", "Inbound"), I("HR system", "Headcount and payroll", "Inbound"), I("Board reporting", "Plan, actual and forecast", "Outbound")],
  agents: [A("Variance Explainer", "Variance", "Finds the cost lines behind a variance and drafts the explanation"), A("Forecast Builder", "Forecast", "Projects the period from drivers and recent trend"), A("Anomaly Detector", "Cost line", "Flags costs that are unusual for their budget")],
  tools: ["Spreadsheets", "ERP exports", "Email approvals"],
  metric: { name: "Budgets managed", unit: "per budget per month" },
};

const procurement: Blueprint = {
  domain: "procurement and contracts",
  entities: [
    E("Contract", "An agreement with a vendor or partner", "contract title, vendor>Vendor, contract type:Master services/Statement of work/Licence/Lease/NDA, total value:money, starts on:date, ends on:date, auto renews:bool", "Draft>Legal review>Negotiation>Signed>Active>Expired|Terminated", "Managed network services, Corvia; Tower lease, Riverside 7; Cloud licence renewal; Field crew framework"),
    E("Vendor", "A company that supplies goods or services", "vendor name, category:Equipment/Services/Software/Construction/Logistics, risk rating:Low/Medium/High, performance score:pct, country", "Proposed>Due diligence>Approved>Preferred|Suspended", "Corvia Networks; Halden Construction; Brightline Software; Meridian Logistics"),
    E("Purchase request", "A request to buy something", "what is needed, vendor>Vendor, requester, amount:money, needed by:date, cost centre", "Submitted>Budget check>Approved>Ordered>Received|Rejected"),
    E("Sourcing event", "A competitive request for proposals or quotes", "event name, category:Equipment/Services/Software/Construction, budget:money, responses due:date", "Drafting>Published>Evaluating>Awarded|Cancelled"),
    E("Bid", "A vendor's response to a sourcing event", "vendor>Vendor, sourcing event>Sourcing event, price:money, technical score:pct, commercial score:pct", "Received>Scored>Shortlisted>Awarded|Declined"),
    E("Obligation", "Something a contract requires one party to do", "obligation, contract>Contract, owed by:Us/Vendor, due on:date", "Upcoming>Due>Met|Missed"),
  ],
  roles: [R("Procurement Specialist", "operator", "Runs sourcing and raises orders"), R("Contract Manager", "operator", "Drafts contracts and tracks obligations"), R("Head of Procurement", "approver", "Approves awards and spend above limit"), R("Legal Counsel", "approver", "Approves contract terms")],
  problems: [P("Renewals nobody chose", "Contracts renew automatically because the notice date passed unseen."), P("Bids compared in spreadsheets", "Scoring differs by evaluator and cannot be defended later."), P("Contracts hard to find", "The signed version is on someone's laptop."), P("Vendor performance by anecdote", "There is no record of delivery against commitment.")],
  outcomes: ["Every renewal is raised to its owner 90 days before notice is due", "Bids are scored on one weighted model with a full audit trail", "One searchable repository of signed contracts and their key terms", "Vendors are scored each quarter on delivery, quality and cost"],
  integrations: [I("ERP", "Purchase orders and budgets"), I("E-signature", "Contract signing", "Outbound"), I("Vendor risk service", "Financial and compliance checks", "Inbound"), I("Accounts payable", "Invoices against orders", "Inbound")],
  agents: [A("Contract Reader", "Contract", "Extracts dates, value, renewal terms and obligations from the signed document"), A("Bid Evaluator", "Bid", "Scores each bid against the criteria and explains the differences"), A("Renewal Advisor", "Contract", "Recommends renew, renegotiate or exit from usage and vendor performance")],
  tools: ["Shared drives", "Spreadsheets", "Email"],
  metric: { name: "Contracts under management", unit: "per contract per month" },
};

const ppm: Blueprint = {
  domain: "project and programme delivery",
  entities: [
    E("Project", "A funded piece of work with a goal and an end date", "project name, programme, sponsor, health:Green/Amber/Red, budget:money, starts on:date, target finish:date", "Proposed>Chartered>Planning>Delivering>Closing>Closed|On hold/Cancelled", "Core billing migration; 5G densification, phase 2; Field mobility rollout; Data centre consolidation"),
    E("Milestone", "A dated commitment within a project", "milestone name, project>Project, due on:date, owner, payment linked:money", "Planned>At risk>Achieved>Accepted|Missed"),
    E("Deliverable", "Something the project must produce", "deliverable name, project>Project, deliverable type:Document/Software/Site/Training, owner, due on:date", "Not started>In progress>Submitted>Approved|Rework"),
    E("Risk", "Something that may affect delivery", "description, project>Project, likelihood:Low/Medium/High, impact:Low/Medium/High, owner, mitigation:long", "Raised>Assessed>Mitigating>Closed|Realised"),
    E("Change request", "A proposed change to scope, time or cost", "summary, project>Project, change type:Scope/Schedule/Cost, cost impact:money, days impact:num", "Raised>Impact assessed>Board review>Approved>Implemented|Rejected"),
    E("Gate review", "A formal decision to let a project proceed", "gate name, project>Project, review date:date, decision notes:long", "Scheduled>Evidence submitted>Reviewed>Passed|Conditional pass/Failed"),
  ],
  roles: [R("Project Manager", "operator", "Plans and reports on their projects"), R("PMO Analyst", "operator", "Keeps standards and consolidates reporting"), R("Programme Director", "approver", "Approves changes and gate decisions"), R("Executive Sponsor", "viewer", "Sees progress, risk and spend across the portfolio")],
  problems: [P("Status that is always green", "Reports are written by hand and problems show only when a milestone is missed."), P("Changes agreed in meetings", "Scope grows with no record of who approved the cost."), P("Risks listed, not managed", "Registers are filled in at kickoff and never opened again."), P("A week to build the pack", "The PMO assembles the monthly report from forty spreadsheets.")],
  outcomes: ["Project health is calculated from milestones, risks and spend", "Every change shows its cost and time impact before it is approved", "Risks without a recent update are escalated to the sponsor", "The portfolio report is always current"],
  integrations: [I("ERP", "Budgets and actual cost", "Inbound"), I("Work management tools", "Tasks and progress", "Inbound"), I("Document management", "Charters and deliverables"), I("HR system", "People and availability", "Inbound")],
  agents: [A("Status Writer", "Project", "Drafts the weekly status from milestones, risks and changes"), A("Slippage Predictor", "Milestone", "Flags milestones likely to slip from progress so far"), A("Change Impact Assessor", "Change request", "Estimates the knock-on effect on dependent milestones")],
  tools: ["Spreadsheets", "Slide decks", "Email"],
  metric: { name: "Projects tracked", unit: "per project per month" },
};

const workforce: Blueprint = {
  domain: "workforce and skills",
  entities: [
    E("Assignment", "A person's allocation to a piece of work", "role needed, person>Person, engagement>Engagement, allocation:pct, starts on:date, ends on:date", "Requested>Proposed>Confirmed>Active>Completed|Released", "Lead RF engineer, Harbour densification; Scrum master, billing migration; Site supervisor, North region; Data analyst, churn programme"),
    E("Person", "An employee or contractor", "full name, job title, employment type:Employee/Contractor/Partner, location, cost rate:money, available from:date", "Onboarding>Active>On leave>Offboarded"),
    E("Engagement", "A project or team that needs people", "engagement name, owner, priority:Low/Medium/High, starts on:date, ends on:date", "Planned>Staffing>Running>Closed"),
    E("Skill record", "A skill or certification a person holds", "skill, person>Person, level:Basic/Proficient/Expert, certified:bool, expires on:date", "Claimed>Verified>Expiring>Expired"),
    E("Training enrolment", "A person's place on a course", "course, person>Person, mandatory:bool, due by:date, score:pct", "Assigned>In progress>Completed|Overdue"),
    E("Timesheet", "Hours a person worked in a week", "week, person>Person, engagement>Engagement, hours:num, billable amount:money", "Draft>Submitted>Approved>Invoiced|Rejected"),
  ],
  roles: [R("Resource Manager", "operator", "Matches people to demand"), R("Team Member", "operator", "Keeps their skills and time up to date"), R("Delivery Lead", "approver", "Approves assignments and timesheets"), R("Chief People Officer", "viewer", "Tracks utilisation, skills gaps and compliance")],
  problems: [P("Staffing by who you know", "Managers ask around, so the same people are over-booked while others wait."), P("No picture of skills", "Nobody can say how many certified engineers the business has."), P("Certifications lapse", "Expiry is found when someone is turned away at a site."), P("Late timesheets", "Billing waits on hours chased by email.")],
  outcomes: ["Open roles are matched to available people with the right skills", "A verified, searchable skills inventory", "Expiring certifications are flagged 60 days ahead", "Time is approved weekly and flows straight to billing"],
  integrations: [I("HR system", "People, roles and leave", "Inbound"), I("Learning platform", "Courses and completions"), I("Project systems", "Demand for roles", "Inbound"), I("Billing", "Approved billable time", "Outbound")],
  agents: [A("Staffing Matcher", "Assignment", "Proposes the best available people for each open role"), A("Skills Gap Analyst", "Skill record", "Compares skills held with demand and lists the gaps"), A("Timesheet Checker", "Timesheet", "Flags entries that do not match the person's assignments")],
  tools: ["Spreadsheets", "Email", "HR exports"],
  metric: { name: "People managed", unit: "per person per month" },
};

const customer: Blueprint = {
  domain: "customer operations",
  entities: [
    E("Case", "A customer problem or request being handled", "subject, customer>Customer, category:Billing/Technical/Order/Complaint, priority:Low/Medium/High/Urgent, channel:Phone/Chat/Email/Store, opened at:datetime", "New>Assigned>In progress>Waiting on customer>Resolved>Closed|Escalated", "Bill higher than expected; No service after SIM swap; Port-in not completed; Request to add 20 lines"),
    E("Customer", "A person or organisation the business serves", "name, segment:Consumer/Small business/Enterprise, lifetime value:money, churn risk:Low/Medium/High, satisfaction:pct, since:date", "Prospect>Active>At risk>Lost", "Northwind Logistics; R. Menon; Aurora Travel Group; Helix Manufacturing"),
    E("Interaction", "One contact between the customer and the business", "summary, customer>Customer, case>Case, channel:Phone/Chat/Email/Store, sentiment:Positive/Neutral/Negative, at:datetime"),
    E("Offer", "A retention or upsell proposal made to a customer", "offer name, customer>Customer, offer type:Discount/Upgrade/Bundle/Loyalty reward, value:money, expires on:date", "Drafted>Approved>Presented>Accepted|Declined"),
    E("Campaign", "A coordinated outreach to a group of customers", "campaign name, audience, channel:Email/SMS/In-app/Call, budget:money, starts on:date", "Planned>Approved>Running>Completed|Paused"),
  ],
  roles: [R("Customer Service Agent", "operator", "Resolves cases and records every contact"), R("Retention Specialist", "operator", "Works at-risk customers with targeted offers"), R("Customer Operations Manager", "approver", "Approves escalations, credits and offers"), R("Chief Customer Officer", "viewer", "Tracks satisfaction, churn and cost to serve")],
  problems: [P("Customers repeat themselves", "Each agent starts from scratch because history sits in separate systems."), P("Churn seen too late", "The first sign is the cancellation request."), P("Escalations lost", "Urgent cases wait in a shared mailbox."), P("Offers by guesswork", "Discounts go to customers who were never going to leave.")],
  outcomes: ["Agents see the full customer history on one screen", "At-risk customers are identified weeks before they leave", "Escalations reach the right team within the service target", "Offers go to the customers they will actually keep"],
  integrations: [I("CRM", "Accounts and contacts"), I("Billing system", "Invoices and payments", "Inbound"), I("Contact centre", "Calls and chats", "Inbound"), I("Marketing platform", "Campaign delivery", "Outbound")],
  agents: [A("Case Assistant", "Case", "Summarises the history, suggests the resolution and drafts the reply"), A("Churn Predictor", "Customer", "Scores each customer's risk of leaving and names the reason"), A("Next Best Offer Agent", "Offer", "Picks the offer most likely to be accepted at the lowest cost")],
  tools: ["CRM", "Shared mailboxes", "Spreadsheets"],
  metric: { name: "Cases resolved", unit: "per case" },
};

const assets: Blueprint = {
  domain: "assets and logistics",
  entities: [
    E("Asset", "A physical item the business owns or leases", "asset name, asset type:Vehicle/Equipment/Tool/Building/IT hardware, location>Location, serial number, purchase value:money, warranty end:date, condition:New/Good/Fair/Poor", "Ordered>Received>In use>Under repair>Disposed", "Aerial platform truck 12; Fusion splicer FS-88; Generator set G-240; Warehouse forklift 3"),
    E("Location", "A site, warehouse or building", "location name, location type:Warehouse/Depot/Site/Office, region:North/South/East/West/Central, capacity:num, manager", "", "Northfield Depot; Central Warehouse; Harbour Site Office; East Yard"),
    E("Stock movement", "A transfer of items between locations", "reference, asset>Asset, from>Location, quantity:num, reason:Issue/Return/Transfer/Write-off, moved on:date", "Requested>Picked>In transit>Received|Discrepancy"),
    E("Maintenance job", "Planned or reactive work on an asset", "summary, asset>Asset, job type:Preventive/Corrective/Inspection, due on:date, cost:money", "Scheduled>In progress>Completed>Signed off|Deferred"),
    E("Warranty claim", "A claim made against a supplier for a defect", "defect, asset>Asset, supplier, claim value:money, raised on:date", "Raised>Submitted>Accepted>Settled|Rejected"),
    E("Permit", "An authorisation needed to build or operate", "permit name, location>Location, authority, expires on:date, fee:money", "Applied>Under review>Granted>Renewal due|Refused"),
  ],
  roles: [R("Asset Coordinator", "operator", "Keeps the register accurate and schedules maintenance"), R("Warehouse Supervisor", "operator", "Controls stock in and out"), R("Operations Manager", "approver", "Approves disposals, transfers and claims"), R("Finance Partner", "viewer", "Tracks asset value and maintenance spend")],
  problems: [P("The register is wrong", "Assets are where the spreadsheet says in barely three cases in four."), P("Maintenance when it breaks", "Preventive work is skipped because nobody is reminded."), P("Warranty money left unclaimed", "Defects are repaired at cost because the warranty date is unknown."), P("Stock that vanishes", "Transfers between depots are not confirmed on arrival.")],
  outcomes: ["One register, confirmed by scan at every movement", "Preventive maintenance is scheduled and tracked to completion", "Every defect inside warranty raises a claim", "Transfers are closed only when the receiver confirms"],
  integrations: [I("ERP fixed assets", "Asset values and depreciation"), I("Procurement", "Orders and suppliers", "Inbound"), I("Barcode and RFID scanners", "Movement confirmation", "Inbound"), I("Field operations", "Assets needed for jobs", "Outbound")],
  agents: [A("Maintenance Planner", "Maintenance job", "Schedules preventive work around asset use"), A("Warranty Checker", "Warranty claim", "Checks each defect against warranty terms and drafts the claim"), A("Stock Reconciler", "Stock movement", "Finds movements that were sent but never received")],
  tools: ["Spreadsheets", "Paper logs", "Email"],
  metric: { name: "Assets tracked", unit: "per asset per month" },
};

const documents: Blueprint = {
  domain: "document and knowledge management",
  entities: [
    E("Document", "A controlled document with an owner", "title, document type:Policy/Procedure/Contract/Drawing/Report/Minutes, owner, classification:Public/Internal/Confidential, review due:date", "Draft>In review>Approved>Published>Superseded|Withdrawn", "Site safety procedure v4; Master services agreement, Corvia; Steering committee minutes, March; Network design standard"),
    E("Version", "One revision of a document", "version number, document>Document, author, change summary:long, created on:date", "Working>Submitted>Approved|Rejected"),
    E("Review task", "A request for someone to review or approve", "reviewer, document>Document, review type:Technical/Legal/Compliance/Final approval, due by:date, comments:long", "Assigned>In progress>Completed|Overdue"),
    E("Knowledge article", "A reusable answer or lesson", "title, topic, source document>Document, helpful votes:num, last verified:date", "Drafted>Verified>Published>Archived"),
    E("Retention rule", "How long a type of record must be kept", "rule name, applies to:Policy/Contract/Financial record/Personal data, keep for years:num, legal basis"),
  ],
  roles: [R("Document Controller", "operator", "Manages numbering, versions and distribution"), R("Author", "operator", "Writes and revises documents"), R("Approver", "approver", "Reviews and approves before publication"), R("Compliance Officer", "viewer", "Checks retention and review obligations are met")],
  problems: [P("Which version is current", "Teams work from copies saved to their own drives."), P("Reviews by email", "Comments arrive in six threads and some are lost."), P("Knowledge leaves with people", "Lessons are written once and never found again."), P("Kept forever or deleted early", "Retention depends on who remembers the rule.")],
  outcomes: ["One current version of every document, with its full history", "Reviews run in order with every comment recorded", "Lessons and answers are searchable in plain language", "Retention is applied automatically by document type"],
  integrations: [I("Office suite", "Editing and co-authoring"), I("E-signature", "Approvals that need a signature", "Outbound"), I("Identity provider", "Who may see which classification", "Inbound"), I("Enterprise search", "Published documents and articles", "Outbound")],
  agents: [A("Document Summariser", "Document", "Summarises a document and what changed since the last version"), A("Knowledge Finder", "Knowledge article", "Answers a question from published documents and cites the source"), A("Review Chaser", "Review task", "Reminds reviewers and escalates overdue approvals")],
  tools: ["Shared drives", "Email", "Local folders"],
  metric: { name: "Documents controlled", unit: "per document per month" },
};

const apiPlatform: Blueprint = {
  domain: "API and integration management",
  entities: [
    E("API", "A published interface other systems call", "API name, owning team, version, visibility:Internal/Partner/Public, monthly calls:num, availability:pct", "Design>Review>Published>Deprecated>Retired", "Subscriber Profile API; Order Status API; Payments API; Coverage Lookup API"),
    E("Consumer", "An application or partner that calls APIs", "consumer name, consumer type:Internal app/Partner/Customer, contact, plan:Free/Standard/Premium", "Registered>Approved>Active>Suspended"),
    E("Subscription", "A consumer's permission to call one API", "API>API, consumer>Consumer, rate limit per minute:num, quota per month:num, monthly fee:money", "Requested>Approved>Active>Expired|Revoked"),
    E("Policy", "A rule applied to API traffic", "policy name, API>API, policy type:Rate limit/Authentication/Transformation/Routing, setting", "Draft>Tested>Approved>Enforced|Disabled"),
    E("Delivery failure", "A call or webhook that did not complete", "summary, subscription>Subscription, error:Timeout/Unauthorised/Rate limited/Server error, attempts:num, first failed at:datetime", "Detected>Retrying>Delivered|Abandoned"),
  ],
  roles: [R("API Developer", "operator", "Publishes and maintains APIs"), R("Integration Engineer", "operator", "Onboards consumers and resolves failures"), R("API Product Owner", "approver", "Approves publication, pricing and deprecation"), R("Head of Platform", "viewer", "Tracks usage, reliability and revenue")],
  problems: [P("Nobody knows who calls what", "An API change breaks consumers the owner had never heard of."), P("One noisy consumer takes everyone down", "There are no limits per consumer."), P("Deprecation by surprise", "Old versions are switched off with a week's notice."), P("Failed deliveries disappear", "Webhooks fail silently and partners find out from their customers.")],
  outcomes: ["A catalogue of every API with its consumers and usage", "Limits and quotas per consumer, changed without a release", "Deprecations follow a published timeline with consumers notified", "Failed deliveries are retried and visible to both sides"],
  integrations: [I("API gateway", "Traffic, limits and keys"), I("Identity provider", "Consumer authentication", "Inbound"), I("Billing", "Metered usage", "Outbound"), I("Observability platform", "Latency and errors", "Inbound")],
  agents: [A("Breaking Change Detector", "API", "Compares a new version with the last and lists what would break which consumer"), A("Failure Diagnoser", "Delivery failure", "Reads failed calls and names the cause"), A("Usage Analyst", "Subscription", "Finds consumers close to their limits or paying for unused quota")],
  tools: ["Gateway consoles", "Wiki pages", "Email"],
  metric: { name: "API calls", unit: "per million calls" },
};

const analytics: Blueprint = {
  domain: "performance analytics",
  entities: [
    E("Metric", "A measure the business tracks, with one agreed definition", "metric name, owner, unit:Count/Percent/Currency/Duration, target, refresh:Real time/Hourly/Daily, definition:long", "Proposed>Defined>Certified>Retired", "First-time fix rate; Monthly recurring revenue; Network availability; Customer churn"),
    E("Data source", "A system that feeds the metrics", "source name, system type:ERP/CRM/Network/Billing/HR, owner, last loaded:datetime, quality score:pct", "Connected>Validated>Trusted|Failing"),
    E("Dashboard", "A page of related metrics for an audience", "dashboard name, audience:Executive/Operations/Finance/Sales, owner, views this month:num", "Draft>Reviewed>Published>Archived", "Executive weekly review; Network operations; Revenue and collections; Field productivity"),
    E("Insight", "A notable change found in the data", "headline, metric>Metric, direction:Improving/Worsening/Unusual, magnitude:pct, explanation:long", "Detected>Reviewed>Shared>Actioned|Dismissed"),
    E("Scenario", "A what-if model of a decision", "scenario name, metric>Metric, assumption:long, projected impact:money", "Draft>Modelled>Reviewed>Adopted|Rejected"),
  ],
  roles: [R("Data Analyst", "operator", "Defines metrics and builds dashboards"), R("Data Steward", "approver", "Certifies definitions and data quality"), R("Business Lead", "operator", "Acts on insights for their area"), R("Chief Executive", "viewer", "Reviews performance against targets")],
  problems: [P("Three answers to one question", "Each team calculates the same number differently."), P("Reports a week old", "Decisions are made on last week's export."), P("Changes spotted late", "A falling metric is noticed at the monthly review."), P("Decisions without a model", "Options are argued on instinct.")],
  outcomes: ["One certified definition for every metric", "Figures refresh as the source systems change", "Significant changes are raised the day they happen, with a likely cause", "Options are compared with a model before a decision"],
  integrations: [I("Data warehouse", "Curated business data", "Inbound"), I("Operational systems", "Source records", "Inbound"), I("Collaboration tools", "Shared insights", "Outbound"), I("Planning tools", "Targets and budgets", "Inbound")],
  agents: [A("Insight Finder", "Insight", "Scans every metric for unusual movement and explains the driver"), A("Question Answerer", "Metric", "Answers plain-language questions with the certified figures"), A("Scenario Modeller", "Scenario", "Projects the effect of a proposed change")],
  tools: ["Spreadsheets", "Slide decks", "Ad-hoc queries"],
  metric: { name: "Dashboards served", unit: "per active user per month" },
};

const DOMAINS: Domain[] = [
  { test: /supply chain|warehouse/i, bp: assets },
  { test: /training|certification|timesheet|time & expense|professional services/i, bp: workforce },
  { test: /plan catalog/i, bp: billing },
  { test: /safety|inspection|punch list|commissioning|dispatch|technician|field (workforce|audit)|site (logistics|access)|badging/i, bp: fieldOps },
  { test: /api (gateway|deprecation|monetization)|rate limiter|webhook|traffic router/i, bp: apiPlatform },
  { test: /vendor|contract|procurement|rfp|purchase order|supplier|bid |statement of work|subcontractor|partner ecosystem/i, bp: procurement },
  { test: /cdr|call detail|mediation|roaming|volte|sms|ussd|voicemail|directory assistance|interconnect|wholesale/i, bp: usage },
  { test: /billing|rating|charging|invoice|dunning|collections|tariff|price plan|prepaid|voucher|top-up|commission|chargeback report/i, bp: billing },
  { test: /subscriber|\bsim\b|number (range|portab)|\bporting|(?<!sandbox )provisioning (api|adapter|portal)|fixed line|hlr|\bapn\b|device (management|connectivity|fleet)|e911|modem|lawful|\bims\b|session border/i, bp: provisioning },
  { test: /secret|access (review|workflow)|just-in-time|rbac|vulnerab|patch|image signer|registry guard|dependency (scanner|&)|license scanner|threat|fraud|admission|security|cyber/i, bp: security },
  { test: /alarm|fault|outage|network (performance|quality)|noc/i, bp: assurance },
  { test: /slic|spectrum|backhaul|cell site|tower|^ran$|energy|green network|network (inventory|capex|config|policy|equipment)|oss inventory|telecom rollout/i, bp: networkPlanning },
  { test: /capacity|data center/i, only: "ns", bp: networkPlanning },
  { test: /deploy|canary|blue-green|release|feature rollout|freeze|ci pipeline|build |artifact|feature flag|load test|chaos|cutover|change risk/i, bp: delivery },
  { test: /incident|on-call|postmortem|alert|slo|error budget|observability|monitor|log pipeline|metric aggregation|telemetry|status page|runbook|health check|queue|latency|backup|disaster|failover|database reliability|job queue|escalation|sla breach/i, bp: reliability },
  { test: /cluster|kubernetes|node pool|gpu|environment|sandbox|terraform|drift|dns|service mesh|fleet|autoscal|spot instance|golden path|developer (platform|portal)|cli toolkit|service catalog|capacity|cdn|edge|platform adoption/i, only: "os", bp: platform },
  { test: /capacity/i, only: "es", bp: workforce },
  { test: /compliance|audit|risk|regulatory|privacy|consent|esg|sustainab|environmental|governance|evidence|quality (management|audit)/i, bp: grc },
  { test: /cost|budget|finops|capex|capital|forecast|variance|earned value|expense|timesheet|fp&a|payment|grants|funding|retainage|holdback/i, bp: finance },
  { test: /customer|client|churn|loyalty|campaign|contact center|ticket|care|dealer|channel|experience radar|retail|account planner|marketing|revenue intelligence/i, bp: customer },
  { test: /resource|workforce|talent|training|certification|onboarding|utilization|employee|skills|knowledge transfer/i, bp: workforce },
  { test: /asset|warranty|inventory|warehouse|logistics|equipment|fleet|facilities|real estate|permit|supply chain|handover|lease|defect|construct|oil/i, bp: assets },
  { test: /document|knowledge|m&a|due diligence|minutes|repository|archive|version control|lessons learned|release notes/i, bp: documents },
  { test: /project|program|portfolio|milestone|gate|charter|roadmap|stakeholder|deliverable|okr|kickoff|dependency|change (order|management|enablement)|agile|innovation|design review|benefits|status report|event/i, bp: ppm },
  { test: /analytics|kpi|dashboard|workbench|scorecard|simulator|planner|index/i, bp: analytics },
  { test: /cluster|kubernetes|environment|sandbox|terraform|drift|dns|service mesh|developer|cli|service catalog|cdn|edge/i, bp: platform },
];

const FALLBACK: Record<string, Blueprint> = { ns: assurance, os: reliability, es: ppm };

export function matchDomain(title: string, area: string): Blueprint {
  const hit = DOMAINS.find((d) => (!d.only || d.only === area) && d.test.test(title));
  return hit?.bp ?? FALLBACK[area] ?? ppm;
}
