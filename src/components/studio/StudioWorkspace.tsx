import { useMemo, useState } from "react";
import { ArrowLeft, Play, MessageSquareText, MessageCircle, PencilLine } from "lucide-react";
import { useLocation, useSearchParams } from "react-router-dom";
import type { AppData } from "../../data/types";
import { StudioStepper, type StudioStage } from "./StudioStepper";
import { StudioChat } from "./StudioChat";
import { ThinkDocuments } from "./ThinkDocuments";
import { CreateStage } from "./CreateStage";
import { DeployStage } from "./DeployStage";
import { OperateStage } from "./OperateStage";
import { ProjectOverview } from "./ProjectOverview";
import type { CreateTabKey } from "./CreateStage";
import { STAGE_GUIDE, SHOW_OPERATE } from "../../lib/studioGuide";
import { DocumentationGallery } from "./modernize/DocumentationGallery";
import { AnalysisRun } from "./modernize/AnalysisRun";
import { DecisionsPendingCard } from "./modernize/DecisionsPending";
import { modernizeThinkDocuments } from "../../lib/modernizeDocs";
import { progressFor } from "../../lib/projectStatus";

/**
 * Live project workspace (Code Singularity builder) for an application-development project:
 * title left, Think → Create → Deploy → Operate stepper centred, stage tools + close right,
 * chat on the left and the stage content on the right.
 */

const ORDER: StudioStage[] = ["think", "create", "deploy"];

/** "Product Lifecycle Management" → "PRODUCTLIFECYCLEMANAGEMENT"-style app code, capped for the rail. */
export function appCode(title: string) {
  return title.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 22);
}

type ThinkView = "run" | "docs" | "gallery";

export function StudioWorkspace({ data, onClose, previewUrl }: { data: AppData; onClose: () => void; previewUrl: string }) {
  // A project opens on its overview; a stage is null until the viewer steps into one.
  // The stage lives in the address, so the browser's Back button steps back through the stages
  // the viewer opened before it leaves the project.
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const asked = params.get("stage");
  // How far the project has got decides what can be opened: finished stages and the one under
  // way. A stage that has not started stays shut, and so does the overview until the
  // requirements are signed off, because before that there is nothing to summarise.
  const progress = useMemo(() => progressFor(data.id), [data.id]);
  const doneCount = Math.min(progress.completed, ORDER.length);
  const completed = useMemo(() => new Set<StudioStage>(ORDER.slice(0, doneCount)), [doneCount]);
  const reached = Math.min(doneCount + 1, ORDER.length);
  const hasOverview = doneCount >= 1;
  const canOpen = (s: string | null): s is StudioStage => (s === "operate" ? SHOW_OPERATE && doneCount >= ORDER.length : ORDER.indexOf(s as StudioStage) >= 0 && ORDER.indexOf(s as StudioStage) < reached);
  const stage: StudioStage | null = canOpen(asked) ? asked : hasOverview ? null : "think";
  const stageDone = stage !== null && completed.has(stage);
  const canRun = reached >= 2;
  const setStage = (s: StudioStage | null) => {
    if (s === stage) return;
    if (s === null ? !hasOverview : !canOpen(s)) return;
    setParams(s ? { stage: s } : {}, { state: location.state });
  };
  const [createTab, setCreateTab] = useState<CreateTabKey>("uiux");
  // Set when the viewer asks for the running application, so the UI/UX preview opens already started.
  const [runApp, setRunApp] = useState(0);
  // Modernize projects open Think on the analysis run, before the documents and the conversation.
  const gallery = data.documentGallery;
  const [thinkView, setThinkView] = useState<ThinkView>("run");
  const [chatMode, setChatMode] = useState<"discuss" | "edit">("discuss");
  const thinkDocs = useMemo(() => (gallery ? modernizeThinkDocuments(gallery) : undefined), [gallery]);

  function openApplication() {
    if (!canRun) return;
    setCreateTab("uiux");
    setRunApp((n) => n + 1);
    setStage("create");
  }

  const modeBtn = (key: "discuss" | "edit", Icon: typeof MessageCircle, title: string) => (
    <button
      type="button"
      title={title}
      onClick={() => setChatMode(key)}
      className="vw-flex vw-items-center vw-justify-center"
      style={{ width: "1.625rem", height: "1.625rem", borderRadius: "0.375rem", border: chatMode === key ? "1px solid var(--grayColor300)" : "1px solid transparent", background: chatMode === key ? "var(--grayColor100)" : "transparent", color: "var(--grayColor700)" }}
    >
      <Icon className="size-3.5" />
    </button>
  );

  // These projects are already deployed, so the Think and Create conversations are shown as a
  // record only: nothing can be typed. Set this to `stage === "think"` to allow questions in Think again.
  const thinkChat = false;
  const firstRecord = data.entities[0]?.name.toLowerCase() ?? "record";

  return (
    <div className="vw-flex vw-flex-col h-full" style={{ background: "var(--bgColor10)" }}>
      <header className="cx-topbar" style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) auto minmax(0,1fr)", padding: "0 1rem 0 0.625rem", gap: "1rem" }}>
        <div className="vw-flex vw-items-center" style={{ gap: "0.5rem", minWidth: 0 }}>
          <button type="button" onClick={onClose} title="Back to all projects" aria-label="Back to all projects" className="cx-btn is-ghost is-icon is-sm" style={{ flex: "none" }}>
            <ArrowLeft className="size-4" />
          </button>
          <b title={data.title} style={{ fontSize: "0.9375rem", fontWeight: 500, color: "var(--cx-text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{data.title}</b>
        </div>
        <StudioStepper stage={stage} completed={completed} reached={reached} overview={hasOverview} onChange={setStage} />
        <div className="vw-flex vw-items-center vw-justify-end">
          <button type="button" onClick={openApplication} disabled={!canRun} title={canRun ? "Open the application" : "The application can be opened once it is being built in Create"} className="cx-btn is-primary is-sm">
            <Play className="size-3.5" />
            Open application
          </button>
        </div>
      </header>

      {stage === null ? (
        <ProjectOverview
          data={data}
          completed={doneCount}
          onOpenApplication={openApplication}
          onOpenStage={setStage}
          onOpenTab={(t) => {
            setCreateTab(t);
            setStage("create");
          }}
        />
      ) : (
        <div className="vw-flex flex-1" style={{ minHeight: 0 }}>
          {(
            <StudioChat
              key={stage}
              chat={stage === "think" ? data.chat : data.createChat ?? data.chat}
              readOnly={stage !== "operate"}
              readOnlyNote={stageDone || SHOW_OPERATE ? undefined : "This stage is in progress."}
              reply={(text) => {
                const quoted = text.length > 90 ? `${text.slice(0, 90)}…` : text;
                if (stage === "operate") {
                  if (/^\s*(approve|approved|yes|go ahead|ok|okay|proceed|do it)\b/i.test(text))
                    return `Great, I've made the change. Here's what I did:\n\n- Updated the ${firstRecord} screens and the service behind them, on the open change set and away from the live application.\n- Re-checked the rules that touch that part, and updated the documents and tests to match.\n- Ran the full test suite again, plus new tests for this change. Everything passes.\n\nHave a look in the tabs on the right. When you're happy, choose Save changes, then "Request approval to go live". Nothing reaches users until the owner approves it.`;
                  return `Sure, I can do that. Before I touch anything, here's what "${quoted}" would affect:\n\n- **Screens:** the ${firstRecord} list, record page and form.\n- **Existing data:** nothing is altered. If this adds a field, older records will simply show it as empty.\n- **Rules and workflows:** I'll re-test any of the ${data.createData.businessRules.length} rules that touch this part.\n- **People:** all ${data.createData.accessRoles.length} roles keep the access they have now.\n- **Other systems:** no change to how it connects to them.\n\nIt's low risk and easy to undo until it goes live. Shall I go ahead?`;
                }
                if (chatMode === "edit")
                  return gallery
                    ? `Done, I've updated the documents to reflect that. One thing to be aware of: those sections are now marked as edited by you, so they no longer show as read from the code.`
                    : `Done, I've worked that into the requirements. The feature specification and test plan are updated to match, and I've marked the changed sections so you can review them before the next build.`;
                return gallery
                  ? `Good question. That's covered in the ${firstRecord} sections of the business requirements and the feature specification, and each statement there links back to the code I read it from. Which part would you like me to go into?`
                  : `Good question. That's covered in the ${firstRecord} sections of the business requirements, with the matching feature in the feature specification and its tests in the test plan. Want me to go into a particular part, or would you like to change it?`;
              }}
              banner={gallery && stage === "create" ? <DecisionsPendingCard data={data} /> : undefined}
              composerTop={
                thinkChat ? (
                  <>
                    <MessageSquareText className="size-3.5" />
                    {chatMode === "discuss" ? "Ask questions about the documents" : "Ask for a change to the documents"}
                  </>
                ) : undefined
              }
              composerLeft={
                thinkChat ? (
                  <>
                    {modeBtn("discuss", MessageCircle, "Ask about the documents")}
                    {modeBtn("edit", PencilLine, "Change the documents")}
                  </>
                ) : undefined
              }
            />
          )}
          <main className="vw-flex vw-flex-col flex-1" style={{ minWidth: 0 }}>
            {stage === "think" && gallery && (
              <div className="vw-flex vw-items-center shrink-0" style={{ padding: "0.625rem 1.25rem", borderBottom: "1px solid var(--cx-line)" }}>
                <div className="cx-seg">
                  {(
                    [
                      ["run", "1. How it was analysed"],
                      ["docs", "2. Requirements and test plan"],
                      ["gallery", "3. All documents"],
                    ] as [ThinkView, string][]
                  ).map(([k, label]) => (
                    <button key={k} type="button" className={thinkView === k ? "is-on" : ""} onClick={() => setThinkView(k)}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {stage === "think" && gallery && thinkView === "run" && <AnalysisRun data={data} gallery={gallery} onContinue={() => setThinkView("docs")} />}
            {stage === "think" && gallery && thinkView === "gallery" && <DocumentationGallery data={data} gallery={gallery} />}
            {stage === "think" && (!gallery || thinkView === "docs") && <ThinkDocuments data={data} appCode={gallery ? gallery.repoName.slice(0, 22) : appCode(data.title)} documents={thinkDocs} />}
            {stage === "create" && <CreateStage key={`${createTab}-${runApp}`} data={data} previewUrl={previewUrl} initialTab={createTab} autoStart={runApp > 0} />}
            {stage === "deploy" && <DeployStage data={data} released={stageDone} />}
            {stage === "operate" && <OperateStage data={data} previewUrl={previewUrl} />}
          </main>
        </div>
      )}
    </div>
  );
}
