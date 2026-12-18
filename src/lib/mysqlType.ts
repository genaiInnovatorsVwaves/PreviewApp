import type { DataDictionaryField } from "../data/types";

/**
 * The MySQL column type a field is stored as. The data model names each field by meaning
 * (Money, Reference, Journal); the database holds it in one of MySQL's own types.
 */
export function mysqlType(f: Pick<DataDictionaryField, "name" | "type" | "validation" | "modifier" | "analytics">): string {
  const name = f.name.toUpperCase();
  const v = f.validation ?? "";
  const max = Number(/max ?length:? ?(\d+)/i.exec(v)?.[1] ?? /max(?:imum)?:? (\d+) characters/i.exec(v)?.[1] ?? 0);
  switch (f.type) {
    case "Reference":
      return "BIGINT UNSIGNED";
    case "Integer":
      return f.modifier === "PK" || /(^|_)ID$/.test(name) ? "BIGINT UNSIGNED" : "INT";
    case "Money":
      return "DECIMAL(19,4)";
    case "Decimal":
      return f.analytics === "AVG" || /range: 0-100|percent|rate|_PCT$/i.test(`${v} ${name}`) ? "DECIMAL(5,2)" : "DECIMAL(12,4)";
    case "Boolean":
      return "TINYINT(1)";
    case "Journal":
      return max && max <= 16383 && max > 4000 ? "MEDIUMTEXT" : "TEXT";
    case "DateTime":
      // A moment something happened is a DATETIME; a day on the calendar is a DATE.
      return /(_AT|_TIME|_TIMESTAMP)$/.test(name) || /^(CREATED|MODIFIED|UPDATED)/.test(name) || !/date|_ON$|_FROM$|_UNTIL$|_DUE|DAY/i.test(`${name} ${v}`) ? "DATETIME(3)" : "DATE";
    case "Enum": {
      const values = /one of:? (.+)$/i.exec(v)?.[1]?.split(/,\s*/).filter(Boolean) ?? [];
      return values.length ? `ENUM(${values.map((x) => `'${x.replace(/'/g, "''")}'`).join(", ")})` : "VARCHAR(32)";
    }
    case "String":
    default: {
      if (max) return max > 16383 ? "TEXT" : `VARCHAR(${max})`;
      if (/EMAIL/.test(name)) return "VARCHAR(254)";
      if (/(^|_)(CODE|REF|REFERENCE|NUMBER|NO)$/.test(name)) return "VARCHAR(32)";
      if (/PHONE/.test(name)) return "VARCHAR(20)";
      if (/CURRENCY/.test(name)) return "CHAR(3)";
      if (/COUNTRY/.test(name)) return "CHAR(2)";
      return "VARCHAR(255)";
    }
  }
}

/** The short form for tight spaces such as the diagram: ENUM without its values. */
export const mysqlTypeShort = (f: Parameters<typeof mysqlType>[0]) => mysqlType(f).replace(/^ENUM\(.*\)$/, "ENUM").replace(" UNSIGNED", "");
