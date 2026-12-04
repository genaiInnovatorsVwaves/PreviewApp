import { useState } from "react";
import { GitBranch, History, CircleCheck, GitMerge } from "lucide-react";
import type { AppData } from "../../data/types";
import { CreateTabs, CreateTabContent, type CreateTabKey } from "./CreateStage";

/**
 * Live Operate stage (improve): branch bar — branch name, status chip, Revert / Commit /
 * Raise merge request / more — above the same tab set as Create, applied to the branch.
 */
type ChangeState = "editing" | "saved" | "review";

const STATE: Record<ChangeState, { label: string; tone: string; note: string }> = {
  editing: { label: "Being edited", tone: "warning", note: "Describe a change in the conversation on the left. Nothing reaches the live application until it is approved." },
  saved: { label: "Saved, not yet live", tone: "info", note: "The change is saved. Request approval to put it live." },
  review: { label: "Waiting for approval", tone: "purple", note: "Sent to the application owner. It goes live as soon as it is approved." },
};

export function OperateStage({ data, previewUrl }: { data: AppData; previewUrl: string }) {
  const [tab, setTab] = useState<CreateTabKey>("uiux");
  const [state, setState] = useState<ChangeState>("editing");
  const changeName = "Change set 2";
  const st = STATE[state];
  return (
    <div className="vw-flex vw-flex-col flex-1" style={{ minHeight: 0 }}>
      <div className="vw-flex vw-items-center vw-justify-between shrink-0" style={{ gap: "1rem", minHeight: "3.5rem", padding: "0.625rem 1.5rem", borderBottom: "1px solid var(--grayColor100)" }}>
        <div className="vw-flex vw-items-center" style={{ gap: "0.625rem", minWidth: 0 }}>
          <GitBranch className="size-4 shrink-0" style={{ color: "var(--accentColor500)" }} />
          <div style={{ minWidth: 0 }}>
            <div className="vw-flex vw-items-center" style={{ gap: "0.5rem" }}>
              <span className="truncate" style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--grayColor900)" }}>{changeName}</span>
              <span className={`vw-chip vw-chip--${st.tone}`} style={{ padding: "0.15rem 0.55rem", fontSize: "0.72rem", fontWeight: 500 }}>{st.label}</span>
            </div>
            <div style={{ fontSize: "0.75rem", color: "var(--grayColor600)" }}>{st.note}</div>
          </div>
        </div>
        <div className="vw-flex vw-items-center vw-gap-sm shrink-0">
          <button type="button" className="nst-btn vw-flex vw-items-center" style={{ gap: "0.375rem" }} disabled={state === "editing"} onClick={() => setState("editing")}>
            <History className="size-4" />
            {state === "review" ? "Withdraw request" : "Undo save"}
          </button>
          <button type="button" className="nst-btn vw-flex vw-items-center" style={{ gap: "0.375rem" }} disabled={state !== "editing"} onClick={() => setState("saved")}>
            <CircleCheck className="size-4" />
            Save changes
          </button>
          <button type="button" className="nst-btn nst-btn--filled vw-flex vw-items-center" style={{ gap: "0.375rem" }} disabled={state !== "saved"} onClick={() => setState("review")}>
            <GitMerge className="size-4" />
            Request approval to go live
          </button>
        </div>
      </div>
      <CreateTabs active={tab} onChange={setTab} />
      <CreateTabContent key={tab} tab={tab} data={data} previewUrl={previewUrl} />
    </div>
  );
}
