import { LayoutGrid, BookOpen, Rocket, Lightbulb, Settings, Clock, LoaderCircle, type LucideIcon } from "lucide-react";
import type { CatalogCard } from "../data/types";
import { catalog } from "../data/catalog";
import { SHOW_OPERATE } from "./studioGuide";

/**
 * Mock of the real app-builder project card model (application-tile-view):
 * app type → tinted avatar, and stage contexts → status pill + stage track.
 * The demo catalog has no stage data, so a stable profile is picked per card id.
 */

export type ProjectType = "app" | "modernization";

export const PROJECT_TYPE_META: Record<ProjectType, { label: string; tone: "info" | "purple"; Icon: LucideIcon }> = {
  app: { label: "Application development", tone: "info", Icon: LayoutGrid },
  modernization: { label: "Modernization project", tone: "purple", Icon: BookOpen },
};

export type StageState = "done" | "current" | "generating" | "upcoming";

export interface StageTrackItem {
  label: string;
  state: StageState;
}

export type ProjectStatusKey = "live" | "building" | "designing" | "planning" | "generating";

export const PROJECT_STATUS_META: Record<
  ProjectStatusKey,
  { label: string; tone: "success" | "info" | "neutral"; Icon: LucideIcon }
> = {
  live: { label: "Live", tone: "success", Icon: Rocket },
  building: { label: "In build", tone: "info", Icon: Settings },
  designing: { label: "In design", tone: "info", Icon: Lightbulb },
  planning: { label: "Planning", tone: "neutral", Icon: Clock },
  generating: { label: "Generating", tone: "info", Icon: LoaderCircle },
};

export interface ProjectProgress {
  status: ProjectStatusKey;
  stages: StageTrackItem[];
  completed: number;
}

const BASE = ["Think", "Create", "Deploy"];
const LIVE = SHOW_OPERATE ? [...BASE, "Operate"] : BASE;

// Same shapes the live list shows: 0/3 Planning, 1/3 In design, 2/3 In build, 3/4 Live (Operate unlocked).
const PROFILES: ProjectProgress[] = [
  { status: "live", completed: 3, stages: track(LIVE, 3) },
  { status: "live", completed: 3, stages: track(LIVE, 3) },
  { status: "designing", completed: 1, stages: track(BASE, 1) },
  { status: "building", completed: 2, stages: track(BASE, 2) },
  { status: "planning", completed: 0, stages: track(BASE, 0) },
  { status: "generating", completed: 1, stages: track(BASE, 1, true) },
  { status: "live", completed: 3, stages: track(LIVE, 3) },
];

function track(labels: string[], done: number, generating = false): StageTrackItem[] {
  return labels.map((label, i) => ({
    label,
    state: i < done ? "done" : i === done ? (generating ? "generating" : "current") : "upcoming",
  }));
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Projects that are fully built and released, so the list agrees with what opening them shows. */
const RELEASED = new Set(["procurement-vendor-management", "field-service-management", "billing-invoicing-modernization", "customer-accounts-loans-mainframe", "service-order-orchestration", "service-assurance-aiops", "asset-inventory-reconciliation", "general-ledger-mainframe", "batch-operations-mainframe", "order-to-cash-mainframe"]);

export function projectProgress(card: CatalogCard): ProjectProgress {
  if (RELEASED.has(card.id)) return PROFILES[0];
  return PROFILES[hash(card.id) % PROFILES.length];
}

/** Progress for a project by id. A project outside the list (a fresh import) counts as released. */
export function progressFor(id: string): ProjectProgress {
  const card = catalog.find((c) => c.id === id);
  return card ? projectProgress(card) : PROFILES[0];
}
