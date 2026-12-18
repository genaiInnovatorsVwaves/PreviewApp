import type { CatalogCard } from "../types";
import { A, E, I, P, R, withRows, type Blueprint } from "../blueprints/blueprint";
import { procurementWorkflows, fieldServiceWorkflows } from "./workflows";
import { procurementGaps, fieldServiceGaps } from "./gaps";

/** Hand-written Innovate showcase applications: built from a conversation. */

// ---------------------------------------------------------------- Procurement & Vendor Management
export const procurementCard: CatalogCard = {
  id: "procurement-vendor-management",
  title: "Procurement & Vendor Management",
  category: "Application development",
  description:
    "One place to raise a purchase, compare vendor bids, approve spend within limits and hold every contract. Gives the Chief Procurement Officer live control of committed spend and vendor performance, and cuts the time from request to purchase order from 11 days to 2.",
  author: "Mohak",
  minutesAgo: 6,
  featured: "structured",
  platforms: ["nsi", "osi", "esi"],
};

export const procurement: Blueprint = {
  domain: "procurement",
  tagline: "From purchase request to signed contract in one place, with every approval inside its spend limit.",
  entities: [
    withRows(
      E(
        "Purchase request",
        "A request to buy goods or services, from the first ask to delivery",
        "what is needed, requested by, department:Network/IT/Facilities/Marketing/Finance/Operations, vendor>Vendor, amount:money, needed by:date, cost centre>Cost centre, business reason:long",
        "Draft>Submitted>Budget checked>Approved>Ordered>Received|Rejected",
      ),
      [
        ["40 rooftop antenna kits for the Harbour district build", "Daniel Okafor", "Network", "Corvia Networks", "$184,000", "19 Dec 2026", "NW-CAPEX-204", "Phase 2 densification cannot start without them; lead time is five weeks.", "Budget checked"],
        ["Renewal of the service desk licences, 450 seats", "Priya Nair", "IT", "Brightline Software", "$96,300", "31 Dec 2026", "IT-OPEX-118", "Current term ends 31 December. A 3-year term saves 12% over annual renewal.", "Submitted"],
        ["Replacement chillers for the Northfield data hall", "Lucas Ferreira", "Facilities", "Halden Construction", "$312,500", "15 Jan 2027", "FAC-CAPEX-031", "Two of four chillers are past service life; one failed twice in November.", "Approved"],
        ["Field tablets for 60 technicians", "Sara Lindqvist", "Operations", "Meridian Logistics", "$54,000", "10 Dec 2026", "OPS-OPEX-077", "Needed for the field service rollout in the North region.", "Ordered"],
        ["Brand campaign media, first quarter", "Grace Mbeki", "Marketing", "Northlight Media", "$128,000", "05 Jan 2027", "MKT-OPEX-012", "Launch of the business fibre plans.", "Draft"],
        ["Annual penetration test of customer portals", "Omar Haddad", "IT", "Sentra Security", "$42,800", "20 Dec 2026", "IT-OPEX-131", "Required by the security policy before the year-end audit.", "Received"],
        ["Fibre splicing crew, 12-week framework call-off", "Daniel Okafor", "Network", "Halden Construction", "$276,000", "08 Jan 2027", "NW-CAPEX-211", "North ring upgrade; internal crews are fully committed.", "Submitted"],
        ["Office furniture for the Marlow Road move", "Lucas Ferreira", "Facilities", "Oakline Interiors", "$18,400", "12 Dec 2026", "FAC-OPEX-044", "Quoted above the three-quote threshold without competing quotes.", "Rejected"],
      ],
    ),
    withRows(
      E(
        "Vendor",
        "A company approved, or being assessed, to supply the business",
        "vendor name, category:Network equipment/Software/Construction/Logistics/Professional services/Media, risk rating:Low/Medium/High, performance score:pct, country, payment terms:Net 30/Net 45/Net 60, spend this year:money",
        "Proposed>Due diligence>Approved>Preferred|Suspended",
      ),
      [
        ["Corvia Networks", "Network equipment", "Low", "94%", "Sweden", "Net 45", "$2,840,000", "Preferred"],
        ["Halden Construction", "Construction", "Medium", "81%", "United Kingdom", "Net 30", "$1,960,000", "Approved"],
        ["Brightline Software", "Software", "Low", "90%", "United States", "Net 30", "$412,000", "Preferred"],
        ["Meridian Logistics", "Logistics", "Low", "88%", "Netherlands", "Net 45", "$356,000", "Approved"],
        ["Sentra Security", "Professional services", "Low", "92%", "Germany", "Net 30", "$128,400", "Approved"],
        ["Northlight Media", "Media", "Medium", "76%", "United Kingdom", "Net 60", "$304,000", "Due diligence"],
        ["Oakline Interiors", "Construction", "High", "58%", "United Kingdom", "Net 30", "$61,000", "Suspended"],
      ],
    ),
    withRows(
      E("Sourcing event", "A competitive request for quotes or proposals", "event name, category:Network equipment/Software/Construction/Logistics/Professional services, estimated value:money, responses due:date, bids received:num, owner", "Drafting>Published>Evaluating>Awarded|Cancelled"),
      [
        ["Managed network services, 3-year term", "Professional services", "$4,200,000", "12 Dec 2026", "4", "Ananya Rao", "Evaluating"],
        ["North ring fibre construction", "Construction", "$1,850,000", "05 Dec 2026", "3", "Tomás Herrera", "Evaluating"],
        ["Field tablets and rugged cases", "Logistics", "$60,000", "14 Nov 2026", "5", "Ananya Rao", "Awarded"],
        ["Data hall cooling replacement", "Construction", "$320,000", "20 Nov 2026", "3", "Tomás Herrera", "Awarded"],
        ["Customer analytics platform", "Software", "$540,000", "19 Jan 2027", "0", "Ananya Rao", "Published"],
      ],
    ),
    E("Bid", "A vendor's priced response to a sourcing event", "vendor>Vendor, sourcing event>Sourcing event, price:money, technical score:pct, commercial score:pct, delivery weeks:num", "Received>Scored>Shortlisted>Awarded|Declined"),
    withRows(
      E("Contract", "A signed agreement with a vendor and the obligations in it", "contract title, vendor>Vendor, contract type:Master services/Statement of work/Licence/Lease, total value:money, starts on:date, ends on:date, notice period days:num, auto renews:bool", "Draft>Legal review>Negotiation>Signed>Active>Expired|Terminated"),
      [
        ["Network equipment supply framework", "Corvia Networks", "Master services", "$9,600,000", "01 Apr 2025", "31 Mar 2028", "180", "No", "Active"],
        ["Service desk platform licence", "Brightline Software", "Licence", "$288,900", "01 Jan 2024", "31 Dec 2026", "60", "Yes", "Active"],
        ["Field construction framework", "Halden Construction", "Master services", "$5,400,000", "01 Jul 2025", "30 Jun 2027", "90", "No", "Active"],
        ["Data hall cooling replacement", "Halden Construction", "Statement of work", "$312,500", "15 Dec 2026", "15 Mar 2027", "30", "No", "Legal review"],
        ["Device logistics and staging", "Meridian Logistics", "Master services", "$720,000", "01 Feb 2026", "31 Jan 2028", "90", "Yes", "Active"],
      ],
    ),
  ],
  roles: [
    R("Requester", "operator", "Raises purchase requests for their team and tracks them to delivery"),
    R("Procurement Specialist", "operator", "Runs sourcing events, compares bids and raises purchase orders"),
    R("Budget Owner", "approver", "Approves spend against their cost centre, up to their limit"),
    R("Chief Procurement Officer", "admin", "Approves awards and spend above limit, and owns vendor policy"),
    R("Finance Controller", "viewer", "Sees committed and forecast spend across every cost centre"),
  ],
  problems: [
    P("Eleven days from request to purchase order", "A request passes through four inboxes. Nobody can say where it is, so requesters chase by phone."),
    P("Approvals above the approver's limit", "Limits live in a policy document. In the last audit, one request in six had been approved by someone without the authority."),
    P("Contracts that renew unnoticed", "Three contracts worth $410,000 renewed automatically last year because the notice date passed without anyone seeing it."),
    P("Bids compared in personal spreadsheets", "Each evaluator scores differently, and the reasoning behind an award cannot be reconstructed afterwards."),
  ],
  outcomes: [
    "Request to purchase order in 2 days, with the status visible to the requester at every step",
    "No approval outside the approver's spend limit: the system routes anything above it upwards",
    "Every renewal raised to its owner 90 days before the notice date",
    "Bids scored on one weighted model, with the reasoning kept for audit",
    "Committed spend by cost centre, live, for finance",
  ],
  integrations: [
    I("ERP finance", "Budgets, cost centres and purchase orders"),
    I("E-signature service", "Sends contracts for signature and stores the signed copy", "Outbound"),
    I("Vendor risk service", "Financial health and sanctions checks on each vendor", "Inbound"),
    I("Accounts payable", "Matches invoices to orders and receipts", "Inbound"),
    I("Corporate directory", "Reporting lines and approval limits by person", "Inbound"),
  ],
  agents: [
    A("Bid Comparison Assistant", "Bid", "Reads every bid, scores it against the weighted criteria and explains in plain words why one ranks above another"),
    A("Contract Reader", "Contract", "Reads a signed contract and fills in its dates, value, notice period and obligations, flagging unusual clauses"),
    A("Request Checker", "Purchase request", "Checks a new request for a missing quote, a split order or an existing contract that already covers it"),
    A("Vendor Risk Monitor", "Vendor", "Watches delivery, quality and external risk signals and proposes a change to a vendor's rating"),
  ],
  tools: ["Email", "Spreadsheets", "Shared drives"],
  metric: { name: "Purchase requests processed", unit: "per request" },
  workflows: procurementWorkflows,
  gaps: procurementGaps,
  rules: [
    { name: "Spend above the approver's limit goes up a level", entity: "Purchase requests", description: "A budget owner can approve up to $50,000. Up to $250,000 needs the department head, and anything above needs the Chief Procurement Officer.", trigger: "A purchase request is submitted or its amount changes", condition: "The amount is greater than the next approver's limit", enforcement: "Routes the request to the first person whose limit covers it and tells the requester who that is", severity: "Critical" },
    { name: "Three quotes above $25,000", entity: "Purchase requests", description: "A request above $25,000 must carry three quotes or a sourcing event, unless a contract already covers it.", trigger: "A purchase request is submitted", condition: "The amount is above $25,000, fewer than three quotes are attached and no active contract covers the vendor and category", enforcement: "Returns the request to the requester with what is missing", severity: "High" },
    { name: "No order to a suspended vendor", entity: "Vendors", description: "A purchase order cannot be raised with a vendor whose status is Suspended or still in Due diligence.", trigger: "A purchase request moves to Ordered", condition: "The vendor is not Approved or Preferred", enforcement: "Blocks the order and shows the vendor's status and reason", severity: "Critical" },
    { name: "Split orders are caught", entity: "Purchase requests", description: "Two requests from the same requester to the same vendor within 30 days are added together when the limit is checked.", trigger: "A purchase request is submitted", condition: "The combined amount crosses an approval limit that neither request crosses alone", enforcement: "Applies the higher approval level and notes the linked request", severity: "High" },
    { name: "Renewal notice 90 days ahead", entity: "Contracts", description: "The contract owner is asked to decide renew, renegotiate or exit 90 days before the notice date.", trigger: "Daily check at 06:00", condition: "An active contract is 90 days from its notice date and no decision is recorded", enforcement: "Opens a renewal decision for the owner and escalates weekly until it is made", severity: "High" },
  ],
  chat: [
    { role: "user", text: "Our purchasing is a mess. It takes about eleven days to get a purchase order out, approvals happen in email, and last year three contracts renewed without anyone deciding to renew them. I want one system for requests, bids, approvals and contracts." },
    { role: "ai", text: "Understood. Two things decide the design, so let me ask them first. Who is allowed to approve what amount? And when is a competitive bid required, as opposed to a direct purchase?" },
    { role: "user", text: "Budget owners approve up to $50,000. Department heads up to $250,000. Above that it's the Chief Procurement Officer. Anything over $25,000 needs three quotes unless we already have a contract for it." },
    { role: "ai", text: "Clear. I'll make those limits rules the system applies, so a request above someone's limit goes to the next level automatically. I'll also add a check for split orders: two requests to the same vendor inside 30 days are added together before the limit is applied. Does the audit team expect that?" },
    { role: "user", text: "Yes, that was an audit finding. Also finance wants to see committed spend by cost centre without asking us for a report." },
    { role: "ai", text: "Added. Here is what I have written up:\n\n- **Five kinds of record:** purchase requests, vendors, sourcing events, bids and contracts\n- **Five roles:** requester, procurement specialist, budget owner, Chief Procurement Officer and finance controller\n- **Rules:** approval limits, three quotes above $25,000, no orders to suspended vendors, split-order detection, renewal notice 90 days ahead\n- **Code Singularity assistants:** bid comparison, contract reading, request checking and vendor risk monitoring\n\nThe requirements, feature specification and test plan are ready in Think. Review them and I'll build." },
    { role: "user", text: "Approved. Build it." },
    { role: "ai", text: "Built and released. The application is running with your vendors, open requests and contracts loaded. Open it from the UI/UX tab." },
  ],
};

// ---------------------------------------------------------------- Field Service Management
export const fieldServiceCard: CatalogCard = {
  id: "field-service-management",
  title: "Field Service Management",
  category: "Application development",
  description:
    "Schedules and dispatches field technicians to installs, repairs and inspections, and records the work on site. Gives the Head of Field Operations a live view of every crew, lifts the first-time fix rate from 68% to 87%, and gets safety findings to an owner the same day.",
  author: "Aditi",
  minutesAgo: 9,
  featured: "structured",
  platforms: ["nsi", "osi", "esi"],
};

export const fieldService: Blueprint = {
  domain: "field service",
  tagline: "The right technician, with the right parts, at the right site: scheduled, dispatched and recorded in one place.",
  entities: [
    withRows(
      E(
        "Work order",
        "A job to be done on site, from the request to verified completion",
        "summary, job type:Install/Repair/Inspection/Preventive maintenance, priority:Low/Medium/High/Critical, site>Site, technician>Technician, scheduled for:date, estimated hours:num, parts cost:money, customer>Customer, work notes:long",
        "Requested>Scheduled>Dispatched>On site>Completed>Verified|Cancelled",
      ),
      [
        ["Fibre cut repair at Elm Street cabinet", "Repair", "Critical", "Elm Street Cabinet 14", "Mei Tanaka", "01 Dec 2026", "4", "$620", "Northwind Logistics", "Reported by the network centre at 06:40; 212 business lines affected.", "On site"],
        ["Rooftop antenna realignment after storm", "Repair", "High", "Harbour Rooftop B", "Viktor Novák", "01 Dec 2026", "3", "$0", "Internal", "Alignment drifted 4 degrees; coverage complaints in the harbour district.", "Dispatched"],
        ["New enterprise circuit, 1 Gbps", "Install", "Medium", "Helix Manufacturing, Plant 2", "Leila Farouk", "02 Dec 2026", "6", "$1,480", "Helix Manufacturing", "Customer needs service live before their system cutover on 4 December.", "Scheduled"],
        ["Quarterly generator inspection", "Preventive maintenance", "Low", "Riverside Tower 7", "James Whitfield", "03 Dec 2026", "2", "$90", "Internal", "Routine. Fuel filter due for replacement.", "Scheduled"],
        ["Battery bank replacement", "Preventive maintenance", "Medium", "Northfield Exchange", "Mei Tanaka", "28 Nov 2026", "5", "$7,400", "Internal", "Batteries at 61% of rated capacity in the October test.", "Completed"],
        ["Small cell install, Mill Lane", "Install", "Medium", "Mill Lane Small Cell 3", "Viktor Novák", "27 Nov 2026", "4", "$2,150", "Internal", "Part of the Harbour district densification.", "Verified"],
        ["No service after equipment swap", "Repair", "High", "Aurora Travel, Head Office", "", "02 Dec 2026", "2", "$0", "Aurora Travel Group", "Customer reports no service since Friday's router swap.", "Requested"],
        ["Tower climb safety inspection", "Inspection", "High", "Riverside Tower 7", "James Whitfield", "30 Nov 2026", "3", "$0", "Internal", "Annual inspection required before the January antenna work.", "Completed"],
        ["Cabinet door and lock replacement", "Repair", "Low", "Elm Street Cabinet 14", "", "05 Dec 2026", "1", "$240", "Internal", "Door damaged; cabinet currently secured with a temporary lock.", "Requested"],
      ],
    ),
    withRows(
      E("Site", "A location where work is carried out", "site name, site type:Tower/Rooftop/Exchange/Street cabinet/Customer premises, region:North/South/East/West/Central, address, access hours, hazards:long", ""),
      [
        ["Elm Street Cabinet 14", "Street cabinet", "Central", "Elm Street, junction with Park Road", "Any time", "Roadside working; traffic management needed for more than one vehicle."],
        ["Harbour Rooftop B", "Rooftop", "East", "22 Quay Road, 9th floor roof", "07:00 to 19:00, book with building security", "Work at height. Harness and edge protection required."],
        ["Riverside Tower 7", "Tower", "North", "Riverside Industrial Estate, plot 7", "Any time, gate code from dispatch", "Climbing certification required above 3 metres."],
        ["Northfield Exchange", "Exchange", "North", "4 Northfield Way", "Any time, staffed", "Battery room: acid hazard, eye protection required."],
        ["Helix Manufacturing, Plant 2", "Customer premises", "West", "Helix Park, Building 2", "08:00 to 17:00 weekdays", "Site induction required on first visit (20 minutes)."],
        ["Mill Lane Small Cell 3", "Street cabinet", "East", "Mill Lane, lamp column 31", "09:30 to 15:30, road permit hours", "Permit needed for the elevated platform."],
        ["Aurora Travel, Head Office", "Customer premises", "Central", "80 King Street, 3rd floor", "08:00 to 18:00 weekdays", "None recorded."],
      ],
    ),
    withRows(
      E("Technician", "A field engineer, employed or contracted", "full name, skill level:Trainee/Qualified/Senior/Lead, home region:North/South/East/West/Central, certified for:Fibre/Radio/Power/Tower climbing/Customer install, certification expires:date, jobs this week:num, on shift:bool", ""),
      [
        ["Mei Tanaka", "Senior", "Central", "Fibre", "14 Aug 2027", "7", "Yes"],
        ["Viktor Novák", "Lead", "East", "Radio", "02 Mar 2027", "6", "Yes"],
        ["Leila Farouk", "Qualified", "West", "Customer install", "19 Jun 2027", "5", "Yes"],
        ["James Whitfield", "Senior", "North", "Tower climbing", "11 Jan 2027", "4", "Yes"],
        ["Hannah Schmidt", "Qualified", "North", "Power", "30 Sep 2027", "5", "No"],
        ["Rahul Verma", "Trainee", "Central", "Fibre", "05 Nov 2027", "3", "Yes"],
      ],
    ),
    withRows(
      E("Inspection", "A structured safety or quality check carried out on site", "checklist, work order>Work order, site>Site, inspector>Technician, inspected on:date, score:pct, items failed:num", "Planned>In progress>Submitted>Reviewed|Failed"),
      [
        ["Tower climb safety, annual", "Tower climb safety inspection", "Riverside Tower 7", "James Whitfield", "30 Nov 2026", "92%", "2", "Submitted"],
        ["Battery room safety", "Battery bank replacement", "Northfield Exchange", "Mei Tanaka", "28 Nov 2026", "100%", "0", "Reviewed"],
        ["Post-install quality check", "Small cell install, Mill Lane", "Mill Lane Small Cell 3", "Viktor Novák", "27 Nov 2026", "96%", "1", "Reviewed"],
        ["Rooftop edge protection", "Rooftop antenna realignment after storm", "Harbour Rooftop B", "Viktor Novák", "01 Dec 2026", "0%", "0", "Planned"],
      ],
    ),
    withRows(
      E("Finding", "A defect or hazard raised during an inspection, with the action to fix it", "what was found, severity:Minor/Major/Critical, inspection>Inspection, assigned to, fix by:date, corrective action:long", "Open>Assigned>Fixed>Verified"),
      [
        ["Corroded anchor bolt on the east leg, section 2", "Major", "Tower climb safety, annual", "Hannah Schmidt", "14 Dec 2026", "Replace the bolt and re-torque the section; no climbing above section 2 until done.", "Assigned"],
        ["Climbing harness inspection tag expired", "Minor", "Tower climb safety, annual", "James Whitfield", "05 Dec 2026", "Send the harness for inspection; issue a replacement meanwhile.", "Open"],
        ["Cable labels missing on two feeders", "Minor", "Post-install quality check", "Viktor Novák", "04 Dec 2026", "Label both feeders and photograph.", "Fixed"],
      ],
    ),
  ],
  roles: [
    R("Dispatcher", "operator", "Schedules crews, assigns jobs and keeps the day moving"),
    R("Field Technician", "operator", "Does the work and records it on site, including inspections"),
    R("Field Operations Manager", "approver", "Verifies completed work, reviews inspections and owns service targets"),
    R("Safety Officer", "approver", "Reviews safety inspections and signs off corrective actions"),
    R("Head of Field Operations", "viewer", "Sees every crew, job and service target across all regions"),
  ],
  problems: [
    P("Jobs assigned from memory", "Dispatchers match crews to jobs by phone and spreadsheet, so the nearest qualified technician is often not the one sent."),
    P("One job in three needs a second visit", "Parts, site access and certification are not checked before the technician leaves the depot."),
    P("Nobody sees the field as it happens", "Managers learn that a job slipped when the customer calls to complain."),
    P("Safety findings wait in notebooks", "Paper inspections are typed up days later; a hazard found on Monday reaches its owner on Thursday."),
  ],
  outcomes: [
    "Every job goes to the nearest technician who is certified for it and has time left in their shift",
    "First-time fix rate up from 68% to 87%, because parts, access and certification are checked before dispatch",
    "A live board of every crew and job, by region",
    "Safety findings reach a named owner the same day, with a date to fix by",
    "Technicians record work, photos and customer sign-off on site, not at the depot afterwards",
  ],
  integrations: [
    I("Workforce rosters", "Shifts, leave and certifications for each technician", "Inbound"),
    I("Network inventory", "Sites, equipment and access instructions", "Inbound"),
    I("Parts and stores", "Stock by depot, reserved against each job"),
    I("Customer messaging", "Appointment, on-the-way and completion messages", "Outbound"),
    I("Network operations centre", "Faults raised as work orders, and status sent back"),
  ],
  agents: [
    A("Dispatch Assistant", "Work order", "Recommends the best technician for each job from certification, distance and remaining shift time, and explains the choice"),
    A("Readiness Checker", "Work order", "Confirms parts, site access and permits before a job is dispatched, and holds it if something is missing"),
    A("Inspection Summariser", "Inspection", "Reads the inspection answers and photos, drafts each finding and proposes its severity"),
    A("Job Notes Writer", "Work order", "Turns a technician's spoken notes into a clear completion record for the customer"),
  ],
  tools: ["Spreadsheets", "Phone calls", "Paper checklists"],
  metric: { name: "Work orders completed", unit: "per work order" },
  workflows: fieldServiceWorkflows,
  gaps: fieldServiceGaps,
  rules: [
    { name: "Only a certified technician can be dispatched", entity: "Work orders", description: "The technician's certification must cover the job type and be in date on the scheduled day.", trigger: "A work order is assigned or its date changes", condition: "The technician's certification does not cover the job, or expires before the scheduled date", enforcement: "Blocks the assignment and lists technicians who do qualify", severity: "Critical" },
    { name: "No dispatch without parts and access", entity: "Work orders", description: "A job is dispatched only when its parts are reserved and the site's access window covers the visit.", trigger: "A work order moves to Dispatched", condition: "A part is not reserved, or the visit falls outside the site's access hours", enforcement: "Holds the job at Scheduled and tells the dispatcher what is missing", severity: "High" },
    { name: "Critical jobs are assigned within 30 minutes", entity: "Work orders", description: "A critical work order must have a technician within 30 minutes of being raised.", trigger: "Every 5 minutes", condition: "A critical work order has been in Requested for more than 30 minutes", enforcement: "Alerts the Field Operations Manager and proposes the nearest qualified technician", severity: "Critical" },
    { name: "A critical finding stops work at the site", entity: "Findings", description: "While a critical finding is open, no further work orders can be dispatched to that site.", trigger: "A finding is raised or a work order is dispatched", condition: "The site has a critical finding that is not Verified", enforcement: "Blocks dispatch to the site and notifies the Safety Officer", severity: "Critical" },
    { name: "Completed work is verified within 2 days", entity: "Work orders", description: "The manager verifies or rejects completed work within two working days.", trigger: "Daily check at 07:00", condition: "A work order has been Completed for more than 2 working days", enforcement: "Reminds the manager and shows the job on the overdue list", severity: "Medium" },
  ],
  chat: [
    { role: "user", text: "We run about 140 field technicians. Dispatch is done from a spreadsheet and phone calls. A third of our jobs need a second visit, and I only find out a job slipped when the customer rings. I need to see what's happening in the field." },
    { role: "ai", text: "Understood. Two questions before I scope it. When a job needs a second visit, what was usually missing the first time? And who decides which technician goes?" },
    { role: "user", text: "Usually parts, or the site wasn't open, or the technician wasn't certified for that work, tower climbing especially. The dispatcher decides, from memory." },
    { role: "ai", text: "Then the design should check those three things before anyone leaves the depot. I'll make certification, parts and site access hours conditions of dispatch, and have an assistant recommend the nearest technician who passes all three. Do you also want safety inspections in the same application?" },
    { role: "user", text: "Yes. Inspections are on paper today and findings take days to reach anyone. A critical finding should stop work at that site." },
    { role: "ai", text: "Added. Here is what I have written up:\n\n- **Five kinds of record:** work orders, sites, technicians, inspections and findings\n- **Five roles:** dispatcher, technician, operations manager, safety officer and Head of Field Operations\n- **Rules:** certified technicians only, no dispatch without parts and access, critical jobs assigned in 30 minutes, a critical finding stops work at the site\n- **Code Singularity assistants:** dispatch recommendation, readiness check, inspection summary and job notes\n\nThe requirements, feature specification and test plan are in Think for your review." },
    { role: "user", text: "Looks right. Go ahead and build." },
    { role: "ai", text: "Built and released. The application is running with today's work orders, your sites and technicians loaded. Open it from the UI/UX tab; sign in as the dispatcher to assign a job, or as the manager to verify one." },
  ],
};
