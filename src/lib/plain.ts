/**
 * Plain-language helpers: turn code-style names into words a business reader expects, and a few
 * real browser actions (download a file, copy text) so buttons do what they say.
 */

const KEEP_UPPER = new Set(["id", "api", "sla", "url", "ui", "kpi", "sim", "ip", "vat", "po", "rfp", "sow", "cdr", "iot", "sso", "mfa", "utc", "pdf", "csv"]);

function words(token: string): string[] {
  return token
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** "WORK_ORDERS" / "workOrder.partsCost" / "created_at" → "Work orders" / "Work order parts cost" / "Created at". */
export function humanize(token: string): string {
  const w = words(token).map((x) => (KEEP_UPPER.has(x.toLowerCase()) ? x.toUpperCase() : x.toLowerCase()));
  if (!w.length) return token;
  const s = w.join(" ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Replaces every snake_case token inside running text, keeping the sentence's own casing style. */
export function plainText(text: string): string {
  return text.replace(/\b[A-Za-z][A-Za-z0-9]*(?:_[A-Za-z0-9]+)+\b/g, (t) => {
    const h = humanize(t);
    return t === t.toUpperCase() ? h : h.charAt(0).toLowerCase() + h.slice(1);
  });
}

/** Applies `plainText` to every string in a data structure, including object keys that are names. */
export function plainDeep<T>(value: T, skipKeys: ReadonlySet<string>): T {
  if (typeof value === "string") return plainText(value) as unknown as T;
  if (Array.isArray(value)) return value.map((v) => plainDeep(v, skipKeys)) as unknown as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[/_/.test(k) ? plainText(k) : k] = skipKeys.has(k) ? v : plainDeep(v, skipKeys);
    }
    return out as T;
  }
  return value;
}

export function downloadText(filename: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function copyText(text: string) {
  void navigator.clipboard?.writeText(text);
}

export const fileSlug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
