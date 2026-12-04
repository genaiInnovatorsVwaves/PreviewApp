import { Lightbulb, Hammer, Rocket, Activity, type LucideIcon } from "lucide-react";
import type { AppData } from "../data/types";

/**
 * Plain-language guide to the product. Every screen takes its wording from here, so a first-time
 * viewer (technical or executive) can read what each stage and tab is for without knowing the jargon.
 */

export type GuideStage = "think" | "create" | "deploy" | "operate";

/** Operate is hidden for now. Set to true to bring the stage back everywhere it is mentioned. */
export const SHOW_OPERATE = false;

export const STAGE_GUIDE: Record<GuideStage, { label: string; plain: string; Icon: LucideIcon; tone: string; question: string; summary: string; modernize?: string }> = {
  think: {
    label: "Think",
    plain: "Requirements",
    Icon: Lightbulb,
    tone: "info",
    question: "What are we building, and why?",
    summary: "Code Singularity turns a conversation into signed-off requirements: the business case, product scope, feature-by-feature behaviour and the test plan.",
    modernize: "Code Singularity reads the existing code and writes the documentation it never had: business and product requirements, designs, API reference and test plan, each statement linked to the code it came from.",
  },
  create: {
    label: "Create",
    plain: "Design and build",
    Icon: Hammer,
    tone: "purple",
    question: "What exactly was built?",
    summary: "Everything generated from the requirements: the user interface, data model, workflows, permissions, rules and automations. Each tab is one building block of the application.",
  },
  deploy: {
    label: "Deploy",
    plain: "Release",
    Icon: Rocket,
    tone: "warning",
    question: "How does it go live?",
    summary: "The generated code is built, security-scanned and deployed by an automated pipeline. Every step, report and artifact is recorded here.",
  },
  operate: {
    label: "Operate",
    plain: "Run & improve",
    Icon: Activity,
    tone: "success",
    question: "How does it keep getting better?",
    summary: "The application is live. Ask for a change in plain language; Code Singularity makes it on a separate branch that you review and merge.",
  },
};

/** Create/Operate tabs: the product's term, a plain-language name and one sentence on what it holds. */
export const TAB_GUIDE: Record<string, { plain: string; about: string }> = {
  uiux: { plain: "UI/UX", about: "The working application: use it in the preview, or read the generated code." },
  security: { plain: "Security reports", about: "The security scans run on the application. Open a report to read each finding and what was done about it." },
  "data-model": { plain: "Data model", about: "The information the application stores, and how each record relates to the others." },
  workflows: { plain: "Workflows", about: "Each business workflow as a BPMN diagram: who does what, in which order, with every decision and hand-off." },
  ctas: { plain: "Actions", about: "Every button a user can press, and what happens when they do." },
  "ai-agent": { plain: "Code Singularity assistants", about: "The Code Singularity agents built into the application, and the tasks each one handles." },
  access: { plain: "Who can do what", about: "Each role in the organization and what it can see, create, change or approve." },
  aoa: { plain: "Area of authority", about: "What each role is allowed to decide or approve, and up to what limit, before it moves up the chain." },
  rules: { plain: "Business rules", about: "The policies the application enforces automatically, written as if-this-then-that." },
  schedulers: { plain: "Scheduled jobs", about: "Work that runs on a timer with nobody pressing a button, such as nightly checks and reminders." },
  formula: { plain: "Calculations", about: "The numbers the application works out for itself, such as totals, scores and KPIs." },
  notifications: { plain: "Notifications", about: "The messages the application sends: who is told, through which channel, and when." },
  sla: { plain: "Service targets", about: "How quickly each kind of work must be done, and who is alerted when it runs late." },
  opa: { plain: "Security policies", about: "The access checks every request must pass before the application answers it." },
  connectors: { plain: "Integrations", about: "The other systems this application exchanges data with." },
};

export interface BuildFact {
  key: string;
  value: number;
  label: string;
  hint: string;
  tab?: string;
}

/** What Code Singularity produced for this project, counted from its own data. */
export function buildFacts(d: AppData): BuildFact[] {
  const c = d.createData;
  return [
    { key: "features", value: d.useCases.length, label: "Features", hint: "things users can do", tab: undefined },
    { key: "data", value: c.dataModel.tables.length, label: "Data tables", hint: "kinds of record stored", tab: "data-model" },
    { key: "workflows", value: c.workflows.length, label: "Workflows", hint: "with BPMN diagrams", tab: "workflows" },
    { key: "apis", value: c.endpoints.length, label: "API endpoints", hint: "for other systems to call", tab: "connectors" },
    { key: "roles", value: c.accessRoles.length, label: "User roles", hint: "with their own permissions", tab: "access" },
    { key: "rules", value: c.businessRules.length, label: "Business rules", hint: "enforced automatically", tab: "rules" },
    { key: "agents", value: c.aiAgents.length, label: "Code Singularity assistants", hint: "working inside the app", tab: "ai-agent" },
  ].filter((f) => f.value > 0);
}

/** First sentence of a longer text, for one-line summaries. */
export function firstSentence(s: string): string {
  const clean = s.replace(/\*\*/g, "").trim();
  const m = clean.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : clean).trim();
}
