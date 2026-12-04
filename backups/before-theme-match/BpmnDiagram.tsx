import type { BpmnFlow, BpmnNode } from "../../../data/types";

/**
 * A workflow drawn in BPMN notation: one swimlane per role, circles for start and end events,
 * rounded boxes for tasks (a person icon for manual work, a gear for automatic), diamonds for
 * decisions (X) and parallel splits (+), and arrows with their condition written on them.
 */

const GUTTER = 132;
const COL = 168;
const LANE = 132;
const TASK_W = 132;
const TASK_H = 60;
const PAD = 28;

type Box = { cx: number; cy: number; w: number; h: number };

function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && (line + " " + word).length > max) {
      out.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) out.push(line);
  return out.slice(0, 4);
}

export function BpmnDiagram({ flow, zoom = 1 }: { flow: BpmnFlow; zoom?: number }) {
  const maxCol = Math.max(...flow.nodes.map((n) => n.col));
  const width = GUTTER + (maxCol + 1) * COL + PAD;
  const height = flow.lanes.length * LANE;

  const box = (n: BpmnNode): Box => {
    const cx = GUTTER + n.col * COL + COL / 2;
    const cy = flow.lanes.indexOf(n.lane) * LANE + LANE / 2;
    if (n.type === "task" || n.type === "service") return { cx, cy, w: TASK_W, h: TASK_H };
    if (n.type === "gateway" || n.type === "parallel") return { cx, cy, w: 48, h: 48 };
    return { cx, cy, w: 36, h: 36 };
  };
  const byId = new Map(flow.nodes.map((n) => [n.id, n]));

  function edgePath(a: BpmnNode, b: BpmnNode): { d: string; lx: number; ly: number } {
    const s = box(a);
    const t = box(b);
    if (b.col > a.col) {
      if (s.cy === t.cy) {
        const x1 = s.cx + s.w / 2;
        const x2 = t.cx - t.w / 2;
        return { d: `M ${x1} ${s.cy} H ${x2}`, lx: x1 + 6, ly: s.cy - 6 };
      }
      // Leave a decision from its top or bottom corner, so its branches do not overlap.
      const fromCorner = a.type === "gateway" || a.type === "parallel";
      if (fromCorner) {
        const y1 = s.cy + (t.cy > s.cy ? s.h / 2 : -s.h / 2);
        const x2 = t.cx - t.w / 2;
        // The label sits on the branch's own row, so two branches from one corner stay readable.
        return { d: `M ${s.cx} ${y1} V ${t.cy} H ${x2}`, lx: s.cx + 8, ly: t.cy - 7 };
      }
      const x1 = s.cx + s.w / 2;
      const mid = x1 + (COL - s.w) / 2;
      return { d: `M ${x1} ${s.cy} H ${mid} V ${t.cy} H ${t.cx - t.w / 2}`, lx: x1 + 6, ly: s.cy - 6 };
    }
    if (b.col === a.col) {
      const down = t.cy > s.cy;
      const y1 = s.cy + (down ? s.h / 2 : -s.h / 2);
      const y2 = t.cy + (down ? -t.h / 2 : t.h / 2);
      return { d: `M ${s.cx} ${y1} V ${y2}`, lx: s.cx + 6, ly: (y1 + y2) / 2 };
    }
    // A loop back to an earlier step runs along the bottom of the lower of the two lanes.
    const y = Math.max(s.cy, t.cy) + LANE / 2 - 12;
    return { d: `M ${s.cx} ${s.cy + s.h / 2} V ${y} H ${t.cx} V ${t.cy + t.h / 2}`, lx: s.cx - 4, ly: y - 5 };
  }

  return (
    <svg width={width * zoom} height={height * zoom} viewBox={`0 0 ${width} ${height}`} style={{ display: "block", fontFamily: "inherit" }} role="img" aria-label="Workflow diagram">
      <defs>
        <marker id="bpmn-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#475467" />
        </marker>
      </defs>

      {flow.lanes.map((lane, i) => (
        <g key={lane}>
          <rect x={0.5} y={i * LANE + 0.5} width={width - 1} height={LANE} fill={i % 2 ? "#f9fafb" : "#ffffff"} stroke="#d0d5dd" />
          <rect x={0.5} y={i * LANE + 0.5} width={GUTTER - 16} height={LANE} fill="#f2f4f7" stroke="#d0d5dd" />
          {wrap(lane, 14).map((l, k, arr) => (
            <text key={k} x={(GUTTER - 16) / 2} y={i * LANE + LANE / 2 + (k - (arr.length - 1) / 2) * 15 + 4} textAnchor="middle" fontSize="12" fontWeight="600" fill="#344054">
              {l}
            </text>
          ))}
        </g>
      ))}

      {flow.edges.map((e, i) => {
        const a = byId.get(e.from);
        const b = byId.get(e.to);
        if (!a || !b) return null;
        const p = edgePath(a, b);
        const back = b.col < a.col;
        return (
          <g key={i}>
            <path d={p.d} fill="none" stroke="#475467" strokeWidth="1.4" strokeDasharray={back ? "5 4" : undefined} markerEnd="url(#bpmn-arrow)" />
            {e.label && (
              <text x={p.lx} y={p.ly} fontSize="11" fontWeight="600" fill={/^no|reject|fail|not|missing|late/i.test(e.label) ? "#b42318" : "#067647"} textAnchor={back ? "end" : "start"} paintOrder="stroke" stroke="#ffffff" strokeWidth="3">
                {e.label}
              </text>
            )}
          </g>
        );
      })}

      {flow.nodes.map((n) => {
        const b = box(n);
        if (n.type === "task" || n.type === "service") {
          const lines = wrap(n.label, 19);
          return (
            <g key={n.id}>
              <rect x={b.cx - b.w / 2} y={b.cy - b.h / 2} width={b.w} height={b.h} rx="9" fill={n.type === "service" ? "#eef2ff" : "#ffffff"} stroke={n.type === "service" ? "#3b5bdb" : "#344054"} strokeWidth="1.4" />
              {n.type === "service" ? (
                <g transform={`translate(${b.cx - b.w / 2 + 7} ${b.cy - b.h / 2 + 6})`} stroke="#3b5bdb" fill="none" strokeWidth="1.3">
                  <circle cx="5" cy="5" r="2" />
                  <path d="M5 0v2M5 8v2M0 5h2M8 5h2M1.5 1.5l1.4 1.4M7.1 7.1l1.4 1.4M1.5 8.5l1.4-1.4M7.1 2.9l1.4-1.4" />
                </g>
              ) : (
                <g transform={`translate(${b.cx - b.w / 2 + 7} ${b.cy - b.h / 2 + 6})`} stroke="#344054" fill="none" strokeWidth="1.3">
                  <circle cx="5" cy="3" r="2.4" />
                  <path d="M0.5 10.5c0-2.6 2-4.2 4.5-4.2s4.5 1.6 4.5 4.2" />
                </g>
              )}
              {lines.map((l, k) => (
                <text key={k} x={b.cx} y={b.cy + (k - (lines.length - 1) / 2) * 13 + 6} textAnchor="middle" fontSize="11" fill="#101828">
                  {l}
                </text>
              ))}
            </g>
          );
        }
        if (n.type === "gateway" || n.type === "parallel") {
          const r = 24;
          const lines = wrap(n.label, 20);
          return (
            <g key={n.id}>
              <path d={`M ${b.cx} ${b.cy - r} L ${b.cx + r} ${b.cy} L ${b.cx} ${b.cy + r} L ${b.cx - r} ${b.cy} Z`} fill="#fffaeb" stroke="#b54708" strokeWidth="1.4" />
              {n.type === "parallel" ? <path d={`M ${b.cx - 9} ${b.cy} H ${b.cx + 9} M ${b.cx} ${b.cy - 9} V ${b.cy + 9}`} stroke="#b54708" strokeWidth="2.4" /> : <path d={`M ${b.cx - 7} ${b.cy - 7} L ${b.cx + 7} ${b.cy + 7} M ${b.cx + 7} ${b.cy - 7} L ${b.cx - 7} ${b.cy + 7}`} stroke="#b54708" strokeWidth="2.2" />}
              {lines.map((l, k) => (
                <text key={k} x={b.cx} y={b.cy - r - 6 - (lines.length - 1 - k) * 12} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#7a2e0e" paintOrder="stroke" stroke="#ffffff" strokeWidth="3">
                  {l}
                </text>
              ))}
            </g>
          );
        }
        const lines = wrap(n.label, 18);
        return (
          <g key={n.id}>
            <circle cx={b.cx} cy={b.cy} r="17" fill={n.type === "end" ? "#fef3f2" : n.type === "timer" ? "#ffffff" : "#ecfdf3"} stroke={n.type === "end" ? "#b42318" : n.type === "timer" ? "#344054" : "#067647"} strokeWidth={n.type === "end" ? 3.2 : 1.6} />
            {n.type === "timer" && <path d={`M ${b.cx} ${b.cy - 8} V ${b.cy} L ${b.cx + 6} ${b.cy + 4}`} stroke="#344054" strokeWidth="1.6" fill="none" />}
            {lines.map((l, k) => (
              <text key={k} x={b.cx} y={b.cy + 31 + k * 12} textAnchor="middle" fontSize="10.5" fill="#344054" paintOrder="stroke" stroke="#ffffff" strokeWidth="3">
                {l}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/** What each shape means, for readers new to the notation. */
export function BpmnLegend() {
  const item = { display: "flex", alignItems: "center", gap: "0.375rem" } as const;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem 1rem", fontSize: "0.75rem", color: "var(--grayColor600)" }}>
      <span style={item}><span style={{ width: 12, height: 12, borderRadius: 999, border: "1.5px solid #067647", background: "#ecfdf3" }} />Start</span>
      <span style={item}><span style={{ width: 16, height: 11, borderRadius: 3, border: "1.5px solid #344054" }} />Done by a person</span>
      <span style={item}><span style={{ width: 16, height: 11, borderRadius: 3, border: "1.5px solid #3b5bdb", background: "#eef2ff" }} />Done automatically</span>
      <span style={item}><span style={{ width: 10, height: 10, transform: "rotate(45deg)", border: "1.5px solid #b54708", background: "#fffaeb", margin: "0 2px" }} />Decision (X) or in parallel (+)</span>
      <span style={item}><span style={{ width: 12, height: 12, borderRadius: 999, border: "3px solid #b42318", background: "#fef3f2" }} />End</span>
      <span style={item}><span style={{ width: 18, borderTop: "1.5px dashed #475467" }} />Goes back a step</span>
    </div>
  );
}
