import type { BpmnFlow, BpmnNode, WorkflowItem, WorkflowStep } from "../types";

/**
 * Shorthand for writing a BPMN workflow by hand.
 *   nodes: "id | type | lane | column | label"
 *   edges: "from > to" or "from > to : label"
 */
export function flow(lanes: string[], nodes: string[], edges: string[]): BpmnFlow {
  return {
    lanes,
    nodes: nodes.map((n) => {
      const [id, type, lane, col, label] = n.split("|").map((x) => x.trim());
      return { id, type: type as BpmnNode["type"], lane, col: Number(col), label };
    }),
    edges: edges.map((e) => {
      const [path, label] = e.split(":").map((x) => x.trim());
      const [from, to] = path.split(">").map((x) => x.trim());
      return { from, to, label };
    }),
  };
}

const STEP_TYPE: Record<BpmnNode["type"], WorkflowStep["type"]> = { start: "start", end: "end", task: "process", service: "process", gateway: "decision", parallel: "parallel", timer: "process" };

/** A complete workflow from its description and diagram; the step list is read off the diagram. */
export function workflow(w: Omit<WorkflowItem, "steps" | "personas" | "bpmn"> & { bpmn: BpmnFlow }): WorkflowItem {
  const ordered = [...w.bpmn.nodes].sort((a, b) => a.col - b.col);
  return {
    ...w,
    personas: w.bpmn.lanes.filter((l) => l !== "System").length,
    steps: ordered.map((n) => ({ label: n.label, type: STEP_TYPE[n.type], actor: n.lane })),
  };
}

/**
 * A diagram for a workflow that only has a step list: one lane per actor, steps left to right,
 * and each decision given a "No" path back to the step before it.
 */
export function autoBpmn(w: WorkflowItem): BpmnFlow {
  const lanes = [...new Set(w.steps.map((s) => s.actor))];
  const TYPE: Record<WorkflowStep["type"], BpmnNode["type"]> = { start: "start", end: "end", process: "task", decision: "gateway", parallel: "parallel" };
  const nodes: BpmnNode[] = w.steps.map((s, i) => ({ id: `n${i}`, type: s.actor === "System" && s.type === "process" ? "service" : TYPE[s.type], label: s.label, lane: s.actor, col: i }));
  const edges = nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id, label: n.type === "gateway" ? "Yes" : undefined }));
  nodes.forEach((n, i) => {
    if (n.type === "gateway" && i > 0) edges.push({ from: n.id, to: nodes[i - 1].id, label: "No" });
  });
  return { lanes, nodes, edges };
}
