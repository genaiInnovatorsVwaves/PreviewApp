/**
 * Which records each business role works on in the showcase applications. A role creates and edits only the
 * records it owns; it reads the rest. An approver decides (approves and moves the status of) only the records
 * it is responsible for. This keeps segregation of duties: a requester raises requests but cannot touch
 * budgets, approval limits or invoices, and nobody approves what they raised.
 *
 * Roles not listed here fall back to the records their description names.
 */
export const OWNS: Record<string, string[]> = {
  // Service order orchestration
  "Order Manager": ["Service order", "Order line", "Customer message", "Site survey"],
  "Fallout Analyst": ["Fallout case", "Rollback action", "Order task"],
  "Service Designer": ["Service offering", "Task template"],
  "Partner Manager": ["Service order", "Order line"],
  // Field service (also its Field Technician)
  Dispatcher: ["Work order", "Appointment", "Shift"],
  "Stores Controller": ["Part", "Parts reservation", "Stock location"],
  // Shared by several apps
  "Field Technician": ["Inspection", "Finding", "Time entry", "Site survey"],
  "Customer Care Agent": ["Appointment", "Customer feedback", "Dispute", "Customer"],

  // Asset inventory
  "IT Asset Manager": ["Asset", "Discrepancy", "Reconciliation run", "Matching rule", "Asset movement"],
  "Asset Owner": ["Owner attestation"],
  "Security Analyst": ["Vulnerability finding", "Discovered device"],
  "Facilities Coordinator": ["Location", "Asset movement"],
  "Licence Manager": ["Software licence", "Support contract"],

  // Service assurance
  "Operations Engineer": ["Incident", "Alert"],
  "Problem Manager": ["Problem", "Action item"],
  "Communications Lead": ["Status update"],

  // Procurement
  Requester: ["Purchase request", "Goods receipt"],
  "Procurement Specialist": ["Sourcing event", "Bid", "Purchase order", "Vendor", "Contract"],
  "Accounts Payable Clerk": ["Supplier invoice"],

  // General ledger
  "General Ledger Accountant": ["Journal entry", "Reconciliation", "Accrual schedule", "Close task"],
  "Group Reporting Manager": ["Intercompany agreement", "Exchange rate"],
  "Intercompany Accountant": ["Journal entry", "Intercompany agreement"],
  "Financial Systems Analyst": ["Allocation rule", "Allocation driver", "Account", "Interface file"],

  // Batch operations
  "Batch Operator": ["Job run", "Batch failure", "Call-out"],
  "Application Support Engineer": ["Batch failure", "Recovery procedure"],
  "Scheduling Analyst": ["Job", "Job step", "Dependency", "Calendar", "Schedule change"],

  // Order to cash
  "Order Entry Clerk": ["Sales order", "Order line"],
  "Cash Application Clerk": ["Cash receipt"],
  "Credit Controller": ["Deduction", "Reminder", "Promise to pay"],
  "Account Manager": ["Customer account", "Promise to pay"],
  "Pricing Analyst": ["Product", "Customer contract", "Promotion"],

  // Billing
  "Billing Analyst": ["Billing run", "Rating exception", "Usage batch", "Charge"],
  "Collections Agent": ["Payment", "Payment plan", "Dunning notice"],
  "Product Manager": ["Rate plan", "Discount"],

  // Customer accounts and loans
  "Branch Officer": ["Customer", "Account", "Loan application", "Identity check", "Complaint"],
  "Credit Analyst": ["Credit assessment", "Collateral"],
  "Collections Officer": ["Arrears case", "Repayment plan"],
  "Operations Clerk": ["Statement", "Standing order", "Fee"],

  // Data steward: reference data and imports, never business transactions
  "Data Steward": ["Reference list", "Reference value", "Business calendar", "Calendar exception", "Currency", "Exchange rate", "Import run", "Import error", "Bulk update", "Cost centre", "Location", "Branch"],
};

/** What each approver decides: it approves and moves the status of these, and reads everything else. */
export const DECIDES: Record<string, string[]> = {
  "Head of Service Delivery": ["Service order", "Fallout case", "Change freeze", "Service offering"],
  "Capacity Planner": ["Resource reservation"],
  "Field Operations Manager": ["Work order", "Time entry", "Certification"],
  "Safety Officer": ["Inspection", "Finding", "Site permit"],
  "Fixed Asset Accountant": ["Fixed-asset record", "Disposal"],
  "Incident Commander": ["Incident"],
  "Service Owner": ["Runbook", "Business service", "Change record"],
  "Change Manager": ["Change record", "Maintenance window"],
  "Budget Owner": ["Purchase request", "Budget"],
  "Department Head": ["Purchase request"],
  "Legal Counsel": ["Contract"],
  "Chief Procurement Officer": ["Purchase request", "Sourcing event", "Vendor", "Contract", "Approval limit", "Budget"],
  "Financial Controller": ["Journal entry", "Reconciliation", "Accounting period", "Allocation rule"],
  "Head of IT Operations": ["Schedule change", "Job", "Business deadline"],
  "Migration Lead": ["Migration wave", "Parallel run result"],
  "Application Owner": ["Dependency", "Job"],
  "Credit Manager": ["Sales order", "Credit limit review", "Write-off", "Loan", "Loan application"],
  "Revenue Assurance Manager": ["Rate plan", "Credit note", "Adjustment", "Billing run"],
  "Billing Operations Manager": ["Billing run"],
  "Branch Manager": ["Fee", "Account"],
};

/** Records every user keeps for themselves. */
export const PERSONAL = /^(Saved views|Notification preferences|Access requests|Export jobs|Dashboard widgets|Data requests)$/i;
/** Comments and attachments: anyone who works on the parent record may add them. */
export const NOTES = / (comments|attachments)$/i;
/** History and approval records the system writes. */
export const SYSTEM_WRITTEN = / (status changes|approvals|change records)$/i;
