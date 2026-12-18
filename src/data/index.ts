import type { AppData, DocumentGalleryData } from "./types";
import { catalog, TOTAL_APPS } from "./catalog";
import { productLifecycle } from "./productLifecycle";
import { ran } from "./ran";
import { telecomRollout } from "./telecomRollout";
import { talentAssistant } from "./talentAssistant";
import { devSecOps } from "./devsecops";
import { managedServiceOps } from "./managedServiceOps";
import { finOps } from "./finops";
import { constructOs } from "./constructOs";
import { oilGas } from "./oilGas";
import { ecommerceBackendApp } from "./ecommerceBackendApp";
import { generateGenericAppData, generateAppDataFromCrud } from "./generic";
import { getCrudApp } from "./crudApps";
import { plainDeep, humanize } from "../lib/plain";
import { expandBlueprint } from "./blueprints/expand";
import { procurementCard, procurement, fieldServiceCard, fieldService } from "./showcase/innovate";
import { billingCard, billing, billingModernization, bankingCard, banking, bankingModernization } from "./showcase/modernize";
import type { CatalogCard, ModernizationInfo } from "./types";
import type { Blueprint } from "./blueprints/blueprint";
import { extend, procurementExtra, fieldServiceExtra, billingExtra, bankingExtra } from "./showcase/extended";
import { ledgerCard, ledger, ledgerExtra, ledgerModernization, batchCard, batch, batchExtra, batchModernization, receivablesCard, receivables, receivablesExtra, receivablesModernization } from "./showcase/modernizeMainframe";
import { orderOrchestrationCard, orderOrchestration, orderOrchestrationExtra, assuranceCard, assurance, assuranceExtra, assetHubCard, assetHub, assetHubExtra } from "./showcase/innovateOps";

/** A modernized system: its rebuilt application, the documents written from the old code, and the before/after. */
function modernized(card: CatalogCard, bp: Blueprint, modernization: ModernizationInfo): AppData {
  const app = { ...expandBlueprint(card, bp), modernization };
  return { ...generateDocGalleryAppData(card, app), chat: app.chat };
}

import { withSampleRows } from "./showcase/rows/apply";
import { rows as ProcurementRows } from "./showcase/rows/procurement";
import { rows as FieldServiceRows } from "./showcase/rows/field-service";
import { rows as OrderOrchestrationRows } from "./showcase/rows/order-orchestration";
import { rows as AssuranceRows } from "./showcase/rows/assurance";
import { rows as AssetHubRows } from "./showcase/rows/asset-hub";
import { rows as BillingRows } from "./showcase/rows/billing";
import { rows as BankingRows } from "./showcase/rows/banking";
import { rows as LedgerRows } from "./showcase/rows/ledger";
import { rows as BatchRows } from "./showcase/rows/batch";
import { rows as ReceivablesRows } from "./showcase/rows/receivables";

// Hand-written showcase applications, with hand-written records for every record type.
const showcase: Record<string, () => AppData> = {
  [procurementCard.id]: () => expandBlueprint(procurementCard, withSampleRows(extend(procurement, procurementExtra), ProcurementRows)),
  [fieldServiceCard.id]: () => expandBlueprint(fieldServiceCard, withSampleRows(extend(fieldService, fieldServiceExtra), FieldServiceRows)),
  [orderOrchestrationCard.id]: () => expandBlueprint(orderOrchestrationCard, withSampleRows(extend(orderOrchestration, orderOrchestrationExtra), OrderOrchestrationRows)),
  [assuranceCard.id]: () => expandBlueprint(assuranceCard, withSampleRows(extend(assurance, assuranceExtra), AssuranceRows)),
  [assetHubCard.id]: () => expandBlueprint(assetHubCard, withSampleRows(extend(assetHub, assetHubExtra), AssetHubRows)),
  [billingCard.id]: () => modernized(billingCard, withSampleRows(extend(billing, billingExtra), BillingRows), billingModernization),
  [bankingCard.id]: () => modernized(bankingCard, withSampleRows(extend(banking, bankingExtra), BankingRows), bankingModernization),
  [ledgerCard.id]: () => modernized(ledgerCard, withSampleRows(extend(ledger, ledgerExtra), LedgerRows), ledgerModernization),
  [batchCard.id]: () => modernized(batchCard, withSampleRows(extend(batch, batchExtra), BatchRows), batchModernization),
  [receivablesCard.id]: () => modernized(receivablesCard, withSampleRows(extend(receivables, receivablesExtra), ReceivablesRows), receivablesModernization),
};
import { generateDocGalleryAppData } from "./genericDocGallery";
import { billingRatingEngineDocs } from "./docGalleries/billingRatingEngine";
import { ossInventoryServiceDocs } from "./docGalleries/ossInventoryService";
import { terraformModuleLibraryDocs } from "./docGalleries/terraformModuleLibrary";
import { internalCliToolkitDocs } from "./docGalleries/internalCliToolkit";
import { facilitiesSchedulerDocs } from "./docGalleries/facilitiesScheduler";
import { vendorContractTrackerDocs } from "./docGalleries/vendorContractTracker";
import { contractLifecycleManagerDocs } from "./docGalleries/contractLifecycleManager";

export { catalog, TOTAL_APPS };
export type { AppData };

const flagship: Record<string, AppData> = {
  "product-lifecycle-management": productLifecycle,
  ran,
  "telecom-rollout": telecomRollout,
  "talent-assistant": talentAssistant,
  devsecops: devSecOps,
  "managed-service-ops": managedServiceOps,
  finops: finOps,
  "construct-os": constructOs,
  "oil-gas": oilGas,
  "ecommerce-backend-app": ecommerceBackendApp,
};

// Top-2-per-platform /*sm apps get bespoke, enterprise-grade documentation instead of the generic
// templated version — grounded in each app's real CRUD entity model for internal consistency.
const bespokeDocGalleries: Record<string, DocumentGalleryData> = {
  "billing-rating-engine": billingRatingEngineDocs,
  "oss-inventory-service": ossInventoryServiceDocs,
  "terraform-module-library": terraformModuleLibraryDocs,
  "internal-cli-toolkit": internalCliToolkitDocs,
  "facilities-scheduler": facilitiesSchedulerDocs,
  "vendor-contract-tracker": vendorContractTrackerDocs,
  "contract-lifecycle-manager": contractLifecycleManagerDocs,
};

// Apps with a real external deployment — "Preview" opens this URL instead of the internal simulated page.
const bespokeExternalPreviewUrls: Record<string, string> = {
  "contract-lifecycle-manager": "https://apps.visionwaves.com/enterprisesingularity/pb-router/router?data=eyJkYXRhIjoicGItYWdyLWRhcyJ9",
};

// Code-style names (WORK_ORDERS, created_at) are rewritten as plain words before any screen sees
// the data. Addresses and identifiers that must stay exact are left alone.
const KEEP_EXACT = new Set(["id", "apiBaseUrl", "externalPreviewUrl", "repoUrl", "email", "domain", "path", "preview", "modernization"]);
const cache = new Map<string, AppData | undefined>();

export function getAppData(id: string): AppData | undefined {
  if (!cache.has(id)) {
    const raw = buildAppData(id);
    cache.set(id, raw ? polish(plainDeep(raw, KEEP_EXACT)) : undefined);
  }
  return cache.get(id);
}

/** "required, maxLength: 255" → "Required, up to 255 characters". */
function plainRule(v: string): string {
  const out = v
    .replace(/maxLength:\s*(\d+)/gi, "up to $1 characters")
    .replace(/minLength:\s*(\d+)/gi, "at least $1 characters")
    .replace(/\bmin:\s*(-?[\d.]+)/gi, "$1 or more")
    .replace(/\bmax:\s*(-?[\d.]+)/gi, "$1 or less")
    .replace(/scale:\s*(\d+)/gi, "$1 decimal places")
    .replace(/range:\s*(\d+)-(\d+)/gi, "between $1 and $2")
    .replace(/default:\s*false/gi, "off by default")
    .replace(/default:\s*true/gi, "on by default")
    .replace(/default:\s*/gi, "defaults to ")
    .replace(/FK\s*→\s*/g, "links to ")
    .replace(/ON DELETE SET NULL/gi, "cleared if the linked record is removed")
    .replace(/ON DELETE CASCADE/gi, "removed with the linked record")
    .replace(/^none$/i, "No restriction");
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/** Names of tables, fields and agent inputs become words; rules become sentences. */
function polish(d: AppData): AppData {
  const dm = d.createData.dataModel;
  return {
    ...d,
    entities: d.entities.map((e) => ({ ...e, fields: e.fields.map((f) => ({ ...f, name: humanize(f.name) })) })),
    createData: {
      ...d.createData,
      dataModel: {
        tables: dm.tables.map((t) => ({ ...t, name: humanize(t.name), fields: t.fields.map((f) => ({ ...f, name: humanize(f.name), validation: plainRule(f.validation), analytics: f.analytics ? humanize(f.analytics) : f.analytics })) })),
        positions: Object.fromEntries(Object.entries(dm.positions).map(([k, v]) => [humanize(k), v])),
        relationships: dm.relationships.map((r) => ({ from: humanize(r.from), to: humanize(r.to), label: humanize(r.label) })),
      },
      aiAgents: d.createData.aiAgents.map((a) => ({ ...a, inputs: a.inputs.map((x) => ({ ...x, name: humanize(x.name) })), outputs: a.outputs.map((x) => ({ ...x, name: humanize(x.name) })) })),
    },
  };
}

function buildAppData(id: string): AppData | undefined {
  if (showcase[id]) return showcase[id]();
  if (flagship[id]) return flagship[id];
  const card = catalog.find((c) => c.id === id);
  if (!card) return undefined;
  // Apps that only ever appear on a /*m (Git-import) platform must show the document-gallery Think stage.
  const isDocGalleryOnly = !!card.platforms?.length && card.platforms.every((p) => p.endsWith("m"));
  if (!isDocGalleryOnly) return generateGenericAppData(card);

  // Where the existing system's own records are known, build every stage from them.
  const crud = getCrudApp(id);
  const data = generateDocGalleryAppData(card, crud ? generateAppDataFromCrud(card, crud) : undefined);
  const bespoke = bespokeDocGalleries[id];
  const externalPreviewUrl = bespokeExternalPreviewUrls[id];
  if (!bespoke) return externalPreviewUrl ? { ...data, externalPreviewUrl } : data;

  return {
    ...data,
    documentGallery: bespoke,
    externalPreviewUrl: externalPreviewUrl ?? data.externalPreviewUrl,
  };
}

export function getCard(id: string) {
  return catalog.find((c) => c.id === id);
}
