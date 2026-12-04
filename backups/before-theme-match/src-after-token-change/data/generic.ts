import type { AppData, CatalogCard } from "./types";
import type { Blueprint, BpEntity, BpField } from "./blueprints/blueprint";
import { pluralize } from "./blueprints/blueprint";
import { matchDomain } from "./blueprints/domains";
import { expandBlueprint } from "./blueprints/expand";
import type { CrudAppConfig } from "./crudTypes";

/** Business area of a card: "ns" network, "os" operations, "es" enterprise. */
function areaOf(card: CatalogCard): string {
  return (card.platforms?.[0] ?? card.id).slice(0, 2);
}

/**
 * Application data for a catalog card that has no hand-written data set: the card is matched to a
 * business domain by its title, and that domain's blueprint is expanded for this application.
 */
export function generateGenericAppData(card: CatalogCard): AppData {
  return expandBlueprint(card, matchDomain(card.title, areaOf(card)));
}

/** Records, fields and statuses taken from an application's own simulated-app configuration. */
function entitiesFromCrud(crud: CrudAppConfig): BpEntity[] {
  const names = new Set(crud.entities.map((e) => e.label));
  return crud.entities.map((e) => {
    const status = e.fields.find((f) => f.isStatus);
    const fields: BpField[] = e.fields
      .filter((f) => f !== status)
      .map((f): BpField => {
        if (f.type === "select") return { label: f.label, type: "enum", options: (f.options ?? []).map((o) => o.value) };
        if (names.has(f.label) && f.label !== e.label) return { label: f.label, type: "ref", ref: f.label };
        return { label: f.label, type: f.type === "currency" ? "money" : f.type === "number" ? "num" : f.type === "date" ? "date" : f.type === "textarea" ? "long" : "text" };
      });
    return {
      name: e.label,
      plural: e.labelPlural || pluralize(e.label),
      about: `${e.labelPlural} as held in the existing system`,
      fields,
      states: (status?.options ?? []).map((o) => o.value),
      exits: [],
      samples: e.seedRows.slice(0, 5).map((r) => String(r[e.primaryKey] ?? r.id)),
    };
  });
}

/** As above, but with the records the existing system really has, so every stage describes that system. */
export function generateAppDataFromCrud(card: CatalogCard, crud: CrudAppConfig): AppData {
  const base: Blueprint = matchDomain(card.title, areaOf(card));
  const entities = entitiesFromCrud(crud);
  return expandBlueprint(card, { ...base, entities: entities.length ? entities : base.entities });
}
