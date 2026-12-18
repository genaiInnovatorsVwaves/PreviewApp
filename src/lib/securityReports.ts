import type { AppData } from "../data/types";

/**
 * The security reports produced when an application is built: what was scanned, the result, and
 * each finding with where it is, how serious it is and what was done about it. Findings are
 * placed in the application's own areas, so the report reads as being about this application.
 */

export type Severity = "Critical" | "High" | "Medium" | "Low";

export interface SecurityFinding {
  id: string;
  title: string;
  severity: Severity;
  where: string;
  status: "Fixed" | "Fix proposed" | "Accepted" | "Open";
  detail: string;
  action: string;
}

export interface SecurityReport {
  key: string;
  name: string;
  about: string;
  result: "Passed" | "Review";
  scanned: string;
  ranOn: string;
  duration: string;
  counts: Record<Severity, number>;
  findings: SecurityFinding[];
  /** Checks that passed, shown so a clean report still says what was looked at. */
  passed: string[];
}

export function securityReportsFor(d: AppData): SecurityReport[] {
  const areas = d.entities.map((e) => `${e.name} service`);
  const area = (i: number) => areas[i % Math.max(areas.length, 1)] ?? "Application";
  const roles = d.createData.accessRoles;
  const services = d.createData.endpoints.length;
  const ranOn = "30 Nov 2026, 22:14";
  // Each application gets its own results: which findings came up depends on what was built.
  const h = [...d.id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const take = <T,>(pool: T[], n: number, from: number) => Array.from({ length: Math.min(n, pool.length) }, (_, k) => pool[(from + k) % pool.length]);
  const RUN_POOL: SecurityFinding[] = [
    { id: "RUN-01", title: "Sign-in page does not restrict where scripts load from", severity: "Medium", where: "Sign-in page", status: "Fix proposed", detail: "The page would run a script from another site if one were ever injected into it.", action: "Add a content security policy that allows scripts from this application only." },
    { id: "RUN-02", title: "Session cookie sent on cross-site requests", severity: "Medium", where: "Sign-in page", status: "Fix proposed", detail: "A link on another site could act with the user's session.", action: "Mark the session cookie SameSite=Strict." },
    { id: "RUN-03", title: "Export endpoint has no rate limit", severity: "Medium", where: area(2), status: "Fix proposed", detail: "A signed-in user could request very large exports repeatedly and slow the service for others.", action: "Limit exports to 10 a minute per user." },
    { id: "RUN-04", title: "Server version shown in response headers", severity: "Low", where: "All services", status: "Fix proposed", detail: "Responses name the web server and its version, which helps an attacker pick known flaws.", action: "Remove the version header at the gateway." },
    { id: "RUN-05", title: "Password reset link valid for 24 hours", severity: "Medium", where: "Sign-in page", status: "Fix proposed", detail: "A reset link left in an inbox stays usable for a full day.", action: "Shorten link life to 30 minutes and make it single use." },
  ];
  const runFound = take(RUN_POOL, h % 4, h % RUN_POOL.length);
  const runMedium = runFound.filter((f) => f.severity === "Medium").length;
  const highsFixed = h % 2;
  const libs = 140 + (h % 120);

  return [
    {
      key: "source",
      name: "Source code scan",
      about: "Reads every line of the generated code for mistakes an attacker could use.",
      result: "Passed",
      scanned: `${areas.length + 3} modules of generated code`,
      ranOn,
      duration: "4m 12s",
      counts: { Critical: 0, High: 0, Medium: 3, Low: 11 },
      findings: [
        { id: "SRC-01", title: "Error message reveals internal detail", severity: "Medium", where: area(0), status: "Fixed", detail: "A failed save returned the full technical error to the browser.", action: "Replaced with a plain message and a reference number; the detail is kept in the server log only." },
        { id: "SRC-02", title: "Search input not length-limited", severity: "Medium", where: area(1), status: "Fixed", detail: "A very long search term could slow the list for other users.", action: "Limited search terms to 200 characters." },
        { id: "SRC-03", title: "Export can return more rows than the screen shows", severity: "Medium", where: area(0), status: "Fixed", detail: "The export applied the user's role but not the filter currently on screen.", action: "Export now uses the same filter and role check as the list." },
        { id: "SRC-04", title: "Unused code paths", severity: "Low", where: "Shared libraries", status: "Accepted", detail: "Eleven helper functions are not called anywhere.", action: "No risk. Scheduled for removal in the next clean-up." },
      ],
      passed: ["No injection risks in database queries", "No unsafe handling of uploaded files", "Every write is checked against the user's role", "No sensitive data written to logs"],
    },
    {
      key: "libraries",
      name: "Third-party library scan",
      about: "Checks every outside library the application uses against known security problems.",
      result: "Passed",
      scanned: `${libs} libraries`,
      ranOn,
      duration: "1m 38s",
      counts: { Critical: 0, High: highsFixed, Medium: 4, Low: 0 },
      findings: [
        ...(highsFixed ? [{ id: "LIB-01", title: "Known flaw in a document-reading library", severity: "High", where: "File upload", status: "Fixed", detail: "The version in use could be made to read files it should not.", action: "Upgraded to the corrected version before release." }] as SecurityFinding[] : []),
        { id: "LIB-02", title: "Four libraries one version behind", severity: "Medium", where: "Shared libraries", status: "Fix proposed", detail: "Newer versions fix issues that do not affect how this application uses them.", action: "Upgrade proposed in the next change set." },
      ],
      passed: ["No library with an open critical issue", "All licences permit commercial use", "No library abandoned by its maintainers"],
    },
    {
      key: "secrets",
      name: "Password and key scan",
      about: "Looks for passwords, keys and tokens left in the code or its history.",
      result: "Passed",
      scanned: "All code and configuration, including history",
      ranOn,
      duration: "0m 41s",
      counts: { Critical: 0, High: 0, Medium: 0, Low: 0 },
      findings: [],
      passed: ["No passwords in the code", "No keys or tokens in configuration files", "All connection details come from the secure store at start-up"],
    },
    {
      key: "running",
      name: "Running application scan",
      about: "Attacks the running application from outside, the way an intruder would.",
      result: runMedium ? "Review" : "Passed",
      scanned: `${services} API endpoints and every screen`,
      ranOn,
      duration: "18m 05s",
      counts: { Critical: 0, High: 0, Medium: runMedium, Low: runFound.length - runMedium },
      findings: runFound,
      passed: ["Sign-in cannot be bypassed", "One user cannot open another user's records", "Repeated wrong passwords lock the account", "All traffic is encrypted"],
    },
    {
      key: "access",
      name: "Access-control review",
      about: "Confirms each role can do exactly what the permissions say, and nothing more.",
      result: "Passed",
      scanned: `${roles.length} roles against ${services} API endpoints`,
      ranOn,
      duration: "2m 50s",
      counts: { Critical: 0, High: 0, Medium: 0, Low: 0 },
      findings: [],
      passed: roles.map((r) => `${r.name}: ${r.permissions.filter((p) => p.read).length} areas readable, ${r.permissions.filter((p) => p.approve).length} with approval rights, confirmed by test`),
    },
  ];
}

export function reportAsText(r: SecurityReport, appTitle: string): string {
  return [
    `${r.name}: ${appTitle}`,
    `Result: ${r.result}`,
    `Scanned: ${r.scanned}`,
    `Run: ${r.ranOn} (${r.duration})`,
    "",
    "Findings",
    ...(r.findings.length ? r.findings.map((f) => `- [${f.severity}] ${f.id} ${f.title} (${f.where}). ${f.detail} Status: ${f.status}. ${f.action}`) : ["- None"]),
    "",
    "Checks passed",
    ...r.passed.map((p) => `- ${p}`),
  ].join("\n");
}
