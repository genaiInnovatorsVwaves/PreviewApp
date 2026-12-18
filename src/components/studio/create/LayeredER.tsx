import { useMemo, useState } from "react";
import type { DataDictionaryEntity, DataDictionaryField, DataModel } from "../../../data/types";
import { mysqlTypeShort } from "../../../lib/mysqlType";

/**
 * The data model drawn as a layered entity-relationship diagram.
 *
 * Business record types are placed in columns: a record that others point to sits to the left of the records that
 * point to it. Every link is drawn at right angles from the exact link field on the child to the ID of the parent,
 * running only through the gaps between columns and the free space between boxes, so no line crosses a box.
 * History, attachment and comment tables are listed on their parent's box, and platform records (users, roles,
 * settings and so on) are shown below the diagram: their links are still marked on the fields as "Link".
 */

const W = 264;
const GAP = 150;
const VGAP = 44;
const HEAD = 32;
const ROW = 20;
const PADV = 5;
const PAD = 40;
const LANE = 8;
const MAX_PER_COL = 5;

const STANDARD = /^(Tenant ID|Created time|Modified time|Creator|Last modifier|Row version|Archived)$/;
const CHILD = /( status changes| approvals| attachments| comments| change records)$/i;
const MOD = { PK: "Key", FK: "Link", UK: "Unique" } as const;

interface Box {
  t: DataDictionaryEntity;
  rows: DataDictionaryDisplayRow[];
  extras: string[];
  col: number;
  x: number;
  y: number;
  h: number;
}
type DataDictionaryDisplayRow = DataDictionaryEntity["fields"][number] | { standard: number };

interface Edge {
  key: string;
  from: string;
  to: string;
  label: string;
  points: [number, number][];
}

function split(model: DataModel, all: boolean) {
  if (all) return { core: model.tables, children: new Map<string, string[]>(), platform: [] as DataDictionaryEntity[] };
  const firstChild = model.tables.findIndex((t) => CHILD.test(t.name));
  const core: DataDictionaryEntity[] = [];
  const children = new Map<string, string[]>();
  const platform: DataDictionaryEntity[] = [];
  model.tables.forEach((t, i) => {
    if (CHILD.test(t.name)) {
      const parent = model.relationships.find((r) => r.from === t.name && !/user|creator|modifier/i.test(r.label))?.to;
      const key = parent ?? model.tables.find((p) => t.name.toLowerCase().startsWith(p.name.toLowerCase().replace(/s$/, "")))?.name;
      if (key) children.set(key, [...(children.get(key) ?? []), t.name.slice(t.name.search(CHILD) + 1)]);
      else platform.push(t);
    } else if (firstChild < 0 || i < firstChild) core.push(t);
    else platform.push(t);
  });
  return { core, children, platform };
}

function layout(model: DataModel, all: boolean) {
  const { core, children, platform } = split(model, all);
  const perCol = all ? 8 : MAX_PER_COL;
  const names = new Set(core.map((t) => t.name));
  const rels = model.relationships.filter((r) => r.from !== r.to && names.has(r.from) && names.has(r.to));

  // Depth: a record with no parents is 0; otherwise one more than its deepest parent.
  const parents = (n: string) => rels.filter((r) => r.from === n).map((r) => r.to);
  const depth = new Map<string, number>();
  const visit = (n: string, path: Set<string>): number => {
    if (depth.has(n)) return depth.get(n)!;
    if (path.has(n)) return 0;
    path.add(n);
    const d = Math.max(-1, ...parents(n).map((p) => visit(p, path))) + 1;
    path.delete(n);
    depth.set(n, d);
    return d;
  };
  core.forEach((t) => visit(t.name, new Set()));

  // Columns by depth, a tall layer split into side-by-side columns.
  // Tables that link to nothing and that nothing links to go after the connected ones, so the business records lead.
  const linked = new Set(rels.flatMap((r) => [r.from, r.to]));
  const layers: string[][] = [];
  core.filter((t) => linked.has(t.name)).forEach((t) => (layers[depth.get(t.name)!] ??= []).push(t.name));
  const cols: string[][] = [];
  for (const layer of layers.filter(Boolean)) for (let k = 0; k < layer.length; k += perCol) cols.push(layer.slice(k, k + perCol));
  const alone = core.filter((t) => !linked.has(t.name)).map((t) => t.name);
  for (let k = 0; k < alone.length; k += perCol) cols.push(alone.slice(k, k + perCol));

  // Order each column by where its parents sit, two sweeps, to keep lines short and uncrossed.
  const colOf = new Map<string, number>();
  cols.forEach((c, i) => c.forEach((n) => colOf.set(n, i)));
  for (let sweep = 0; sweep < 2; sweep++) {
    const rank = new Map<string, number>();
    cols.forEach((c) => c.forEach((n, i) => rank.set(n, i)));
    cols.forEach((c, ci) => {
      if (ci === 0) return;
      const bary = (n: string) => {
        const ps = parents(n).filter((p) => colOf.get(p)! < ci);
        return ps.length ? ps.reduce((a, p) => a + rank.get(p)!, 0) / ps.length : rank.get(n)!;
      };
      c.sort((a, b) => bary(a) - bary(b));
    });
  }

  const rowsOf = (t: DataDictionaryEntity): DataDictionaryDisplayRow[] => {
    const std = t.fields.filter((f) => STANDARD.test(f.name)).length;
    return [...t.fields.filter((f) => !STANDARD.test(f.name)), ...(std ? [{ standard: std }] : [])];
  };
  const longEdges = rels.filter((r) => Math.abs(colOf.get(r.from)! - colOf.get(r.to)!) > 1).length;
  const top = PAD + Math.min(longEdges, 12) * LANE + 16;
  const boxes = new Map<string, Box>();
  cols.forEach((c, ci) => {
    let y = top;
    for (const n of c) {
      const t = core.find((x) => x.name === n)!;
      const rows = rowsOf(t);
      const extras = children.get(n) ?? [];
      const h = HEAD + PADV * 2 + rows.length * ROW + (extras.length ? ROW + 6 : 0);
      boxes.set(n, { t, rows, extras, col: ci, x: PAD + ci * (W + GAP), y, h });
      y += h + VGAP;
    }
  });

  // Free horizontal corridors in a column: above the first box, between boxes, below the last.
  const free = (ci: number): [number, number][] => {
    const bs = cols[ci].map((n) => boxes.get(n)!);
    const out: [number, number][] = [[PAD - 20, top - 8]];
    bs.forEach((b, k) => out.push([b.y + b.h + 8, k + 1 < bs.length ? bs[k + 1].y - 8 : 1e6]));
    return out;
  };
  const rowY = (b: Box, label: string) => {
    const k = b.rows.findIndex((f) => "name" in f && f.name === label);
    return b.y + HEAD + PADV + (k < 0 ? 0 : k) * ROW + ROW / 2;
  };
  const idY = (b: Box) => b.y + HEAD + PADV + ROW / 2;

  // Vertical lanes: each gap between columns hands out its own x to each edge that runs through it.
  const gapUse = new Map<number, number>();
  const laneX = (gap: number) => {
    const k = gapUse.get(gap) ?? 0;
    gapUse.set(gap, k + 1);
    const centre = PAD + gap * (W + GAP) - GAP / 2;
    return centre + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * LANE;
  };
  let corridor = 0;
  const edges: Edge[] = [];
  // Shorter links first, so they take the lanes nearest the middle of each gap.
  const ordered = [...rels].sort((a, b) => Math.abs(colOf.get(a.from)! - colOf.get(a.to)!) - Math.abs(colOf.get(b.from)! - colOf.get(b.to)!));
  ordered.forEach((r, i) => {
    const c = boxes.get(r.from)!;
    const p = boxes.get(r.to)!;
    const sy = rowY(c, r.label);
    const ty = idY(p);
    let pts: [number, number][];
    if (p.col < c.col) {
      const sx = c.x;
      const tx = p.x + W;
      const xl = laneX(c.col);
      if (p.col === c.col - 1) pts = [[sx, sy], [xl, sy], [xl, ty], [tx, ty]];
      else {
        // Find a height that is free in every column the link has to cross; the band above all boxes always is.
        const mid = (sy + ty) / 2;
        let best: number | null = null;
        for (const [a, b] of free(p.col + 1)) {
          const y = Math.min(Math.max(mid, a + 4), b - 4);
          const ok = cols.slice(p.col + 1, c.col).every((_, k) => free(p.col + 1 + k).some(([fa, fb]) => y > fa && y < fb));
          if (ok && (best === null || Math.abs(y - mid) < Math.abs(best - mid))) best = y;
        }
        const yc = best ?? top - 16 - (corridor++ % 12) * LANE;
        const xr = laneX(p.col + 1);
        pts = [[sx, sy], [xl, sy], [xl, yc], [xr, yc], [xr, ty], [tx, ty]];
      }
    } else {
      // Same column or a link pointing right: leave from the right side and come round.
      const sx = c.x + W;
      const xr = laneX(c.col + 1);
      if (p.col === c.col) pts = [[sx, sy], [xr, sy], [xr, ty], [p.x + W, ty]];
      else {
        const yc = top - 16 - (corridor++ % 12) * LANE;
        const xl = laneX(p.col);
        pts = [[sx, sy], [xr, sy], [xr, yc], [xl, yc], [xl, ty], [p.x, ty]];
      }
    }
    edges.push({ key: `${r.from}-${r.to}-${i}`, from: r.from, to: r.to, label: r.label, points: pts });
  });

  const width = PAD * 2 + cols.length * W + cols.length * GAP;
  const height = Math.max(...[...boxes.values()].map((b) => b.y + b.h), top) + PAD;
  return { boxes: [...boxes.values()], edges, width, height, platform, hidden: model.relationships.length - rels.length };
}

export function LayeredER({ model, zoom, highlight, all = false }: { model: DataModel; zoom: number; highlight: boolean; all?: boolean }) {
  const g = useMemo(() => layout(model, all), [model, all]);
  const [hover, setHover] = useState<string | null>(null);
  const on = (e: Edge) => !hover || e.from === hover || e.to === hover;
  const ink = (e: Edge) => (hover && on(e)) || highlight ? "var(--vw-color-blue-500)" : "var(--grayColor500)";

  return (
    <div style={{ padding: "0 0 1.5rem" }}>
      <div style={{ width: g.width * zoom, height: g.height * zoom }}>
        <div style={{ position: "relative", width: g.width, height: g.height, transform: `scale(${zoom})`, transformOrigin: "top left" }}>
          <svg width={g.width} height={g.height} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            {g.edges.map((e) => {
              const [sx, sy] = e.points[0];
              const [ex, ey] = e.points[e.points.length - 1];
              const [px] = e.points[e.points.length - 2];
              const dirS = e.points[1][0] < sx ? -1 : 1;
              const dirE = px < ex ? -1 : 1;
              const c = ink(e);
              const o = on(e) ? 0.9 : 0.15;
              return (
                <g key={e.key} stroke={c} strokeOpacity={o} fill="none" strokeWidth={hover && on(e) ? 1.75 : 1.25}>
                  <title>{`${e.from} → ${e.to} (${e.label})`}</title>
                  <polyline points={e.points.map((p) => p.join(",")).join(" ")} strokeLinejoin="round" />
                  {/* Many: a crow's foot at the record holding the link. */}
                  <path d={`M${sx + dirS * 10},${sy} L${sx},${sy - 5} M${sx + dirS * 10},${sy} L${sx},${sy + 5} M${sx + dirS * 10},${sy} L${sx},${sy}`} />
                  {/* One: a bar at the record it points to. */}
                  <path d={`M${ex + dirE * 7},${ey - 5} L${ex + dirE * 7},${ey + 5}`} />
                </g>
              );
            })}
          </svg>
          {g.boxes.map((b) => (
            <div
              key={b.t.name}
              onMouseEnter={() => setHover(b.t.name)}
              onMouseLeave={() => setHover(null)}
              style={{
                position: "absolute",
                left: b.x,
                top: b.y,
                width: W,
                height: b.h,
                overflow: "hidden",
                borderRadius: 6,
                border: `1px solid ${hover === b.t.name ? "var(--vw-color-blue-500)" : "var(--grayColor300)"}`,
                background: "var(--bgColor10)",
                boxShadow: "0 2px 6px rgba(0,0,0,0.06)",
              }}
            >
              <div className="flex items-center justify-between" style={{ height: HEAD, padding: "0 10px", borderBottom: "1px solid var(--grayColor200)", background: "var(--grayColor50)" }}>
                <span className="truncate" style={{ fontSize: "11.5px", fontWeight: 600, color: "var(--grayColor900)" }}>{b.t.name}</span>
                <span style={{ fontSize: "9.5px", color: "var(--grayColor500)" }}>{b.t.fields.length} fields</span>
              </div>
              <div style={{ padding: `${PADV}px 0` }}>
                {b.rows.map((f, i) =>
                  "standard" in f ? (
                    <div key={i} title="Tenant ID, Created time, Modified time, Creator, Last modifier, Row version, Archived" className="truncate" style={{ height: ROW, lineHeight: `${ROW}px`, padding: "0 10px", fontSize: "9.5px", color: "var(--grayColor500)" }}>
                      + {f.standard} standard fields (tenant, audit, version)
                    </div>
                  ) : (
                    <div key={i} className="flex items-center justify-between gap-2" style={{ height: ROW, padding: "0 10px", fontSize: "10px" }}>
                      <span className="flex items-center gap-1 truncate" style={{ color: "var(--grayColor800)" }}>
                        {f.modifier && (
                          <span style={{ padding: "0 3px", borderRadius: 3, fontSize: "8px", fontWeight: 600, background: f.modifier === "PK" ? "var(--vw-color-amber-100)" : "var(--vw-color-blue-100)", color: f.modifier === "PK" ? "var(--vw-color-amber-700)" : "var(--vw-color-blue-700)" }}>{MOD[f.modifier]}</span>
                        )}
                        {f.name}
                      </span>
                      <span className="shrink-0" style={{ fontSize: "9px", color: "var(--grayColor500)" }}>{mysqlTypeShort(f as DataDictionaryField)}</span>
                    </div>
                  ),
                )}
              </div>
              {b.extras.length > 0 && (
                <div className="truncate" title={`Also kept for each ${b.t.name.toLowerCase().replace(/s$/, "")}: ${b.extras.join(", ")}`} style={{ height: ROW + 6, padding: "0 10px", display: "flex", alignItems: "center", borderTop: "1px dashed var(--grayColor200)", fontSize: "9.5px", color: "var(--grayColor600)" }}>
                  Also kept: {b.extras.join(" · ")}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      {g.platform.length > 0 && (
        <div style={{ margin: "0.5rem 2.5rem 0", maxWidth: Math.max(g.width * zoom - 80, 600) }}>
          <div style={{ fontSize: "0.8125rem", fontWeight: 500, color: "var(--grayColor900)" }}>Platform records ({g.platform.length})</div>
          <div style={{ fontSize: "0.75rem", color: "var(--grayColor600)", margin: "0.125rem 0 0.625rem" }}>
            Users, access, notifications, audit, reporting and settings. Every business record links to them through its Link fields; those links are not drawn, to keep the diagram readable.
          </div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(12.5rem, 1fr))", gap: "0.5rem" }}>
            {g.platform.map((t) => (
              <div key={t.name} title={t.description} className="flex items-center justify-between" style={{ padding: "0.4375rem 0.625rem", borderRadius: 6, border: "1px solid var(--grayColor200)", background: "var(--bgColor10)", fontSize: "0.75rem" }}>
                <span className="truncate" style={{ color: "var(--grayColor800)" }}>{t.name}</span>
                <span style={{ fontSize: "0.6875rem", color: "var(--grayColor500)" }}>{t.fields.length}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
