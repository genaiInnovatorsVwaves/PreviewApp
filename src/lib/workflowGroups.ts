import type { AppData } from "../data/types";

type Flow = AppData["createData"]["workflows"][number];

const GOVERNANCE = /^(User access request|Quarterly access review|Leaver access removal|Approval delegation|Data import and validation|Bulk update approval|Data export control|Scheduled report distribution|Integration failure handling|Reference data change|Record archival and retention|Personal data request|Service target breach escalation|Record lock for dispute or audit|Notification template change|Security incident response|Application setting change|Audit evidence pack)$/;

/** An application's workflows told apart: business processes, approvals and corrections, shared governance, record lifecycles. */
export function workflowGroups(d: AppData): { core: Flow[]; support: Flow[]; gov: Flow[]; life: Flow[] } {
  const all = d.createData.workflows;
  const life = all.filter((w) => /lifecycle$/i.test(w.title));
  const support = all.filter((w) => /(approval and escalation|correction)$/i.test(w.title));
  const gov = all.filter((w) => GOVERNANCE.test(w.title));
  const core = all.filter((w) => !life.includes(w) && !support.includes(w) && !gov.includes(w));
  return { core, support, gov, life };
}
