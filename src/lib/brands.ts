/**
 * Well-known products an enterprise application connects to, with a small mark for each:
 * the product's initials on its own brand colour. No logo files are copied; the mark only helps
 * a reader spot the product they already use.
 */

export interface Brand {
  name: string;
  /** Up to three letters shown on the mark. */
  mark: string;
  /** The product's brand colour, and the text colour that reads on it. */
  bg: string;
  fg: string;
  /** What kind of connector it is. */
  kind: string;
}

const B = (name: string, mark: string, bg: string, kind: string, fg = "#ffffff"): Brand => ({ name, mark, bg, fg, kind });

export const BRANDS: Record<string, Brand> = {
  servicenow: B("ServiceNow", "now", "#293E40", "IT service management"),
  salesforce: B("Salesforce", "SF", "#00A1E0", "Customer relationship management"),
  sap: B("SAP S/4HANA", "SAP", "#0FAAFF", "ERP and finance"),
  oracle: B("Oracle Fusion Cloud", "ORA", "#C74634", "ERP and finance"),
  workday: B("Workday", "WD", "#F38B00", "People and payroll"),
  coupa: B("Coupa", "CP", "#0075BE", "Procure to pay"),
  docusign: B("DocuSign", "DS", "#FFCC22", "E-signature", "#1A1A1A"),
  dnb: B("Dun & Bradstreet", "D&B", "#005EB8", "Supplier risk"),
  entra: B("Microsoft Entra ID", "ID", "#0078D4", "Sign-in and directory"),
  okta: B("Okta", "OK", "#007DC1", "Sign-in and directory"),
  teams: B("Microsoft Teams", "T", "#6264A7", "Team chat"),
  slack: B("Slack", "S", "#4A154B", "Team chat"),
  jira: B("Jira", "J", "#0052CC", "Work tracking"),
  datadog: B("Datadog", "DD", "#632CA6", "Monitoring"),
  splunk: B("Splunk", "SPL", "#1A1A1A", "Logs and security"),
  pagerduty: B("PagerDuty", "PD", "#06AC38", "On-call paging"),
  statuspage: B("Atlassian Statuspage", "SP", "#0052CC", "Status page"),
  ansible: B("Red Hat Ansible", "A", "#EE0000", "Automation"),
  twilio: B("Twilio", "TW", "#F22F46", "SMS and messaging"),
  sendgrid: B("Twilio SendGrid", "SG", "#1A82E2", "Email delivery"),
  m365: B("Microsoft 365", "365", "#D83B01", "Email and documents"),
  aws: B("Amazon Web Services", "AWS", "#232F3E", "Cloud accounts"),
  azure: B("Microsoft Azure", "AZ", "#0078D4", "Cloud accounts"),
  intune: B("Microsoft Intune", "IN", "#0078D4", "Device management"),
  tenable: B("Tenable", "TN", "#00A3E0", "Vulnerability scanning"),
  lansweeper: B("Lansweeper", "LS", "#1E6B52", "Network discovery"),
  stripe: B("Stripe", "S", "#635BFF", "Payments"),
  swift: B("SWIFT", "SW", "#00A0DF", "Bank payments and statements"),
  experian: B("Experian", "EX", "#1D4F91", "Credit bureau"),
  onfido: B("Onfido", "ON", "#3C4BF7", "Identity verification"),
  controlm: B("BMC Control-M", "CM", "#FE5000", "Job scheduling"),
  camunda: B("Camunda", "CA", "#FC5D0D", "Workflow engine"),
  sterling: B("IBM Sterling File Gateway", "IBM", "#0F62FE", "File transfer"),
  snowflake: B("Snowflake", "SN", "#29B5E8", "Data warehouse"),
  kafka: B("Apache Kafka", "K", "#231F20", "Event streaming"),
  zendesk: B("Zendesk", "Z", "#03363D", "Customer service"),
  sapewm: B("SAP Extended Warehouse Management", "SAP", "#0FAAFF", "Warehouse"),
  fieldservice: B("Salesforce Field Service", "SF", "#00A1E0", "Field workforce"),
  hyperion: B("Oracle Financial Consolidation", "ORA", "#C74634", "Consolidation and reporting"),
  github: B("GitHub", "GH", "#24292F", "Source code"),
};

/** The product behind a generic integration, by what the integration does. */
const BY_NAME: [RegExp, keyof typeof BRANDS][] = [
  [/configuration database|cmdb/i, "servicenow"],
  [/it service management|service desk/i, "servicenow"],
  [/monitoring/i, "datadog"],
  [/on-call|paging/i, "pagerduty"],
  [/team chat/i, "teams"],
  [/automation platform/i, "ansible"],
  [/status page/i, "statuspage"],
  [/erp/i, "sap"],
  [/fixed.asset/i, "sap"],
  [/e-signature/i, "docusign"],
  [/vendor risk/i, "dnb"],
  [/accounts payable/i, "coupa"],
  [/^procurement$/i, "coupa"],
  [/directory/i, "entra"],
  [/customer (management|relationship)/i, "salesforce"],
  [/field workforce/i, "fieldservice"],
  [/workforce roster|payroll/i, "workday"],
  [/customer messaging/i, "twilio"],
  [/invoice delivery|statement printing/i, "sendgrid"],
  [/remittance email/i, "m365"],
  [/network discovery/i, "lansweeper"],
  [/cloud accounts/i, "aws"],
  [/endpoint/i, "intune"],
  [/vulnerability/i, "tenable"],
  [/payment gateway/i, "stripe"],
  [/bank statement|payments network/i, "swift"],
  [/credit (bureau|reference)/i, "experian"],
  [/identity verification/i, "onfido"],
  [/mainframe scheduler/i, "controlm"],
  [/workflow engine/i, "camunda"],
  [/file transfer/i, "sterling"],
  [/warehouse$/i, "sapewm"],
  [/consolidation/i, "hyperion"],
  [/^general ledger$/i, "sap"],
  [/data warehouse/i, "snowflake"],
];

export function brandFor(integration: string): Brand | undefined {
  const hit = BY_NAME.find(([re]) => re.test(integration));
  return hit ? BRANDS[hit[1]] : undefined;
}

/** Connectors that come ready-made with every application, shown beside the ones in use. */
export const READY_MADE: (keyof typeof BRANDS)[] = ["servicenow", "salesforce", "sap", "oracle", "workday", "teams", "slack", "jira", "entra", "okta", "datadog", "splunk", "pagerduty", "docusign", "snowflake", "kafka", "twilio", "zendesk"];
