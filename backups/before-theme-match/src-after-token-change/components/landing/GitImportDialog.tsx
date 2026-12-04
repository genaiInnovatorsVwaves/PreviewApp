import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { GitBranch, X, Sparkles, CircleCheck, ArrowRight, Eye, EyeOff, Lock, Globe } from "lucide-react";
import { cn } from "../../lib/utils";

const DEFAULT_REPO = "https://github.com/merikbest2015/ecommerce-backend-app";

const PROCESS_STEPS = [
  { label: "Cloning repository", description: "Fetching source code from remote" },
  { label: "Parsing codebase", description: "Reading and analyzing file structure" },
  { label: "Building dependency graph", description: "Mapping relationships and dependencies" },
  { label: "Extracting architecture", description: "Identifying patterns and system design" },
  { label: "Generating documentation", description: "Writing structured docs from analysis" },
];

const EVENTS = [
  "Cloned repository — 214 files across 37 modules",
  "Parsed Spring Boot project structure and build config",
  "Built module dependency graph",
  "Extracted layered architecture and REST/GraphQL surface",
  "Generated Business Requirements",
  "Generated Product Requirements",
  "Generated High-Level Design",
  "Generated Data Flow Diagram",
  "Generated Low-Level Design — 37 modules",
  "Generated API Reference, Test Plan, and Test Cases",
];

type Phase = "input" | "analyzing" | "done";

const PROVIDERS = ["GitHub", "GitLab", "Bitbucket", "Azure DevOps", "Other Git server"] as const;
type Provider = (typeof PROVIDERS)[number];

/** The provider a repository address belongs to, when the address makes it clear. */
function providerOf(url: string): Provider | null {
  if (/github\./i.test(url)) return "GitHub";
  if (/gitlab\./i.test(url)) return "GitLab";
  if (/bitbucket\./i.test(url)) return "Bitbucket";
  if (/dev\.azure\.com|visualstudio\.com/i.test(url)) return "Azure DevOps";
  return null;
}

/** "https://github.com/acme/billing-core.git" → "Billing core". */
function nameFrom(url: string): string {
  const last = url.trim().replace(/\.git$/i, "").replace(/\/+$/, "").split(/[/:]/).pop() ?? "";
  const words = last.replace(/[-_.]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

const REPO_URL = /^(https:\/\/[^\s/]+\/[^\s]+\/[^\s]+|git@[^\s:]+:[^\s]+\/[^\s]+)$/i;
// Git's own rules for a branch name, near enough: no spaces or control characters, no "..", no leading or trailing slash.
const BRANCH = /^(?!\/)(?!.*\.\.)(?!.*\/$)[A-Za-z0-9._\/-]+$/;

const TOKEN_HELP: Record<Provider, string> = {
  GitHub: "A fine-grained personal access token with read-only access to this repository's contents.",
  GitLab: "A project access token with the read_repository scope.",
  Bitbucket: "A repository access token with repository read permission.",
  "Azure DevOps": "A personal access token with Code (Read) scope.",
  "Other Git server": "A token or app password that can read this repository.",
};

export function GitImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [repoUrl, setRepoUrl] = useState("");
  const [name, setName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [provider, setProvider] = useState<Provider>("GitHub");
  const [branch, setBranch] = useState("main");
  const [folder, setFolder] = useState("");
  const [isPrivate, setIsPrivate] = useState(true);
  const [username, setUsername] = useState("");
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [tried, setTried] = useState(false);
  const [phase, setPhase] = useState<Phase>("input");
  const [stepIndex, setStepIndex] = useState(-1);
  const [eventCount, setEventCount] = useState(0);

  useEffect(() => {
    if (phase !== "analyzing") return;
    if (stepIndex >= PROCESS_STEPS.length - 1) {
      const t = setTimeout(() => setPhase("done"), 500);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStepIndex((i) => i + 1), 700);
    return () => clearTimeout(t);
  }, [phase, stepIndex]);

  useEffect(() => {
    if (phase !== "analyzing") return;
    if (eventCount >= EVENTS.length) return;
    const t = setTimeout(() => setEventCount((c) => c + 1), 340);
    return () => clearTimeout(t);
  }, [phase, eventCount]);

  if (!open) return null;

  // What is wrong with each field, in words; empty when the form can be submitted.
  const errors: Record<string, string> = {};
  if (!repoUrl.trim()) errors.repo = "Enter the repository address.";
  else if (!REPO_URL.test(repoUrl.trim())) errors.repo = "Use the clone address, for example https://github.com/your-org/your-repository.";
  if (!name.trim()) errors.name = "Give the application a name.";
  if (!branch.trim()) errors.branch = "Enter the branch to read.";
  else if (!BRANCH.test(branch.trim())) errors.branch = "A branch name cannot contain spaces or “..”.";
  if (folder.trim() && /^\/|\.\.|\s/.test(folder.trim())) errors.folder = "Give the folder relative to the repository root, without spaces.";
  if (isPrivate && !token.trim()) errors.token = "A private repository needs an access token.";
  else if (isPrivate && token.trim().length < 20) errors.token = "This looks too short to be an access token.";
  const valid = Object.keys(errors).length === 0;
  const show = (k: string) => (touched[k] || tried ? errors[k] : undefined);
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));

  function onRepo(v: string) {
    setRepoUrl(v);
    const p = providerOf(v);
    if (p) setProvider(p);
    if (!nameEdited) setName(nameFrom(v));
  }

  function reset() {
    setName("");
    setNameEdited(false);
    setProvider("GitHub");
    setBranch("main");
    setFolder("");
    setIsPrivate(true);
    setUsername("");
    setToken("");
    setShowToken(false);
    setTouched({});
    setTried(false);
    setRepoUrl("");
    setPhase("input");
    setStepIndex(-1);
    setEventCount(0);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function startAnalysis() {
    setTried(true);
    if (!valid) return;
    // The token is only needed to read the repository; it is not kept once the read has started.
    setToken("");
    setShowToken(false);
    setPhase("analyzing");
    setStepIndex(0);
    setEventCount(0);
  }

  function viewDocs() {
    handleClose();
    navigate("/app/ecommerce-backend-app", { state: { from: location.pathname } });
  }

  // One labelled field: label, control, then the error if there is one, otherwise the hint.
  const field = (key: string, label: string, required: boolean, style: CSSProperties, control: ReactNode, hint?: string) => (
    <div style={{ minWidth: 0, ...style }}>
      <label htmlFor={`gi-${key}`} className="nst-input-label" style={{ display: "block", marginBottom: "6px" }}>
        {label}
        {required ? <span style={{ color: "var(--vw-color-red-500)" }}> *</span> : key !== "provider" && <span style={{ fontWeight: 400, color: "var(--vw-color-gray-400)" }}> (optional)</span>}
      </label>
      {control}
      {show(key) ? (
        <p className="nst-input-hint nst-input-hint--error" role="alert" style={{ margin: "4px 0 0" }}>
          {show(key)}
        </p>
      ) : hint ? (
        <p className="nst-input-hint" style={{ margin: "4px 0 0" }}>
          {hint}
        </p>
      ) : null}
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" onClick={handleClose}>
      <div
        className="no-scrollbar max-h-[90vh] w-full max-w-3xl overflow-y-auto"
        style={{ borderRadius: "var(--vw-radius-xl)", background: "var(--vw-color-white)", boxShadow: "0 8px 24px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.06)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "24px 24px 0" }}>
          <div className="vw-flex vw-items-center vw-gap-sm">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--vw-color-gray-900)" }}>
              <GitBranch className="size-5" style={{ color: "var(--vw-color-white)" }} />
            </div>
            <h2 className="vw-card-title-lg">Modernize an application</h2>
          </div>
          <button type="button" onClick={handleClose} className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm">
            <X className="size-4" />
          </button>
        </div>

        <div style={{ padding: "14px 24px 0" }}>
          <div
            className="vw-card-section vw-card--info vw-flex vw-items-center vw-gap-sm"
            style={{ fontSize: "var(--vw-font-label-md)", fontWeight: 500, color: "var(--vw-color-sky-700)" }}
          >
            <Sparkles className="size-4 shrink-0" />
            Connect the repository of the existing system. Code Singularity reads the code and writes its documentation.
          </div>
        </div>

        {phase === "input" && (
          <form
            noValidate
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              startAnalysis();
            }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px 16px", padding: "16px 24px 18px" }}>
              {field("repo", "Repository address", true, { gridColumn: "span 2" }, <input id="gi-repo" type="url" value={repoUrl} onChange={(e) => onRepo(e.target.value)} onBlur={() => touch("repo")} placeholder="https://github.com/your-org/your-repository" className={cn("nst-input", show("repo") && "nst-input--error")} autoFocus />, "The HTTPS or SSH clone address.")}

              {field(
                "provider",
                "Git provider",
                false,
                {},
                <select id="gi-provider" value={provider} onChange={(e) => setProvider(e.target.value as Provider)} className="nst-input">
                  {PROVIDERS.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>,
                providerOf(repoUrl) ? "Recognised from the address." : undefined,
              )}

              {field("name", "Application name", true, {}, <input id="gi-name" type="text" value={name} onChange={(e) => { setName(e.target.value); setNameEdited(true); }} onBlur={() => touch("name")} placeholder="Billing and invoicing" maxLength={80} className={cn("nst-input", show("name") && "nst-input--error")} />, "Shown in the project list.")}

              {field("branch", "Branch", true, {}, <input id="gi-branch" type="text" value={branch} onChange={(e) => setBranch(e.target.value)} onBlur={() => touch("branch")} placeholder="main" spellCheck={false} className={cn("nst-input", show("branch") && "nst-input--error")} />, "The branch running in production.")}

              {field("folder", "Folder", false, {}, <input id="gi-folder" type="text" value={folder} onChange={(e) => setFolder(e.target.value)} onBlur={() => touch("folder")} placeholder="services/billing" spellCheck={false} className={cn("nst-input", show("folder") && "nst-input--error")} />, "For one part of a larger repository.")}

              <div style={{ minWidth: 0 }}>
                <span className="nst-input-label" style={{ display: "block", marginBottom: "6px" }}>
                  Access
                </span>
                <div role="radiogroup" aria-label="Access" className="vw-flex" style={{ padding: 3, gap: 3, borderRadius: "var(--vw-radius-md)", background: "var(--vw-color-gray-100)" }}>
                  {(
                    [
                      [true, "Private", Lock],
                      [false, "Public", Globe],
                    ] as const
                  ).map(([value, title, Icon]) => {
                    const on = isPrivate === value;
                    return (
                      <button key={title} type="button" role="radio" aria-checked={on} onClick={() => setIsPrivate(value)} className="vw-flex vw-items-center vw-justify-center" style={{ flex: 1, gap: "6px", height: "34px", borderRadius: "calc(var(--vw-radius-md) - 2px)", fontSize: "var(--vw-font-label-md)", fontWeight: 500, color: on ? "var(--vw-color-gray-900)" : "var(--vw-color-gray-500)", background: on ? "var(--vw-color-white)" : "transparent", boxShadow: on ? "0 1px 2px rgba(0,0,0,0.08)" : "none" }}>
                        <Icon className="size-4" />
                        {title}
                      </button>
                    );
                  })}
                </div>
                <p className="nst-input-hint" style={{ margin: "4px 0 0" }}>
                  {isPrivate ? "Read with an access token." : "Anyone can read it; no token needed."}
                </p>
              </div>

              {isPrivate && (
                <>
                  {field("username", "Username", false, {}, <input id="gi-username" type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="If your server needs one" autoComplete="off" spellCheck={false} className="nst-input" />)}
                  {field(
                    "token",
                    "Access token",
                    true,
                    {},
                    <div className={cn("nst-input-shell", show("token") && "nst-input--error")}>
                      <input id="gi-token" type={showToken ? "text" : "password"} value={token} onChange={(e) => setToken(e.target.value)} onBlur={() => touch("token")} placeholder="Paste a read-only token" autoComplete="new-password" spellCheck={false} />
                      <button type="button" className="nst-input-icon" onClick={() => setShowToken((v) => !v)} title={showToken ? "Hide the token" : "Show the token"} aria-label={showToken ? "Hide the token" : "Show the token"} style={{ cursor: "pointer" }}>
                        {showToken ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>,
                  )}
                </>
              )}

              <p style={{ gridColumn: "1 / -1", margin: 0, fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-gray-500)" }}>
                {isPrivate ? `${TOKEN_HELP[provider]} It is used for this read and is not kept afterwards. ` : ""}The repository is only read: nothing is committed or pushed.
              </p>
            </div>
            <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "16px 24px", borderTop: "1px solid var(--vw-color-gray-100)" }}>
              <button type="button" onClick={handleClose} className="nst-btn">
                Cancel
              </button>
              <button type="submit" className="nst-btn nst-btn--filled">
                Read the repository
              </button>
            </div>
          </form>
        )}

        {(phase === "analyzing" || phase === "done") && (
          <div style={{ padding: "24px" }}>
            <div className="mb-1" style={{ fontSize: "var(--vw-font-label-md)", color: "var(--vw-color-gray-500)" }}>
              Analyzing{" "}
              <span className="font-mono" style={{ fontWeight: 500, color: "var(--vw-color-gray-700)" }}>
                {repoUrl.trim() || DEFAULT_REPO}
              </span>
              , branch{" "}
              <span className="font-mono" style={{ fontWeight: 500, color: "var(--vw-color-gray-700)" }}>
                {branch.trim() || "main"}
              </span>
              {folder.trim() ? `, folder ${folder.trim()}` : ""}
            </div>

            <div className="mt-6 flex items-start">
              {PROCESS_STEPS.map((step, i) => {
                const state = i < stepIndex || phase === "done" ? "done" : i === stepIndex ? "active" : "pending";
                const accent = "var(--color-primary, var(--vw-color-accent-500))";
                return (
                  <div key={i} className="flex flex-1 flex-col items-center text-center">
                    <div className="flex w-full items-center">
                      <span className="h-0.5 flex-1" style={{ background: i === 0 ? "transparent" : state !== "pending" ? accent : "var(--vw-color-gray-200)" }} />
                      <span
                        className="flex size-8 shrink-0 items-center justify-center rounded-full transition-colors"
                        style={{
                          background: state === "pending" ? "var(--vw-color-gray-100)" : accent,
                          color: state === "pending" ? "var(--vw-color-gray-400)" : "#fff",
                        }}
                      >
                        {state === "pending" ? (
                          <span className="size-1.5 rounded-full" style={{ background: "var(--vw-color-gray-400)" }} />
                        ) : (
                          <CircleCheck className="size-4" />
                        )}
                      </span>
                      <span
                        className="h-0.5 flex-1"
                        style={{ background: i === PROCESS_STEPS.length - 1 ? "transparent" : state === "done" ? accent : "var(--vw-color-gray-200)" }}
                      />
                    </div>
                    <div
                      className="mt-2 leading-snug"
                      style={{ fontSize: "var(--vw-font-label-xs)", fontWeight: 500, color: state === "pending" ? "var(--vw-color-gray-400)" : "var(--vw-color-gray-800)" }}
                    >
                      {step.label}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="mt-6 h-40 overflow-y-auto"
              style={{ borderRadius: "var(--vw-radius-md)", border: "1px solid var(--vw-color-slate-200)", background: "var(--vw-color-gray-50)", padding: "12px" }}
            >
              <div className="space-y-1.5">
                {EVENTS.slice(0, eventCount).map((e, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-2.5"
                    style={{
                      borderRadius: "var(--vw-radius-sm)",
                      background: "var(--vw-color-white)",
                      padding: "8px 12px",
                      fontSize: "var(--vw-font-label-sm)",
                      color: "var(--vw-color-gray-600)",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                    }}
                  >
                    <CircleCheck className="size-3.5 shrink-0" style={{ color: "var(--vw-color-accent-500)" }} />
                    {e}
                  </div>
                ))}
              </div>
            </div>

            {phase === "done" && (
              <div className="vw-card-section vw-card--success mt-5 flex items-center gap-3" style={{ padding: "14px 16px" }}>
                <CircleCheck className="size-5 shrink-0" style={{ color: "var(--vw-color-emerald-500)" }} />
                <div className="flex-1">
                  <div style={{ fontSize: "var(--vw-font-label-md)", fontWeight: 500, color: "var(--vw-color-emerald-700)" }}>
                    Documentation generated
                  </div>
                  <div style={{ fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-emerald-600)" }}>
                    14 documents ready — HLD, LLD, BRD, PRD, test plans, test cases, and a tutorial.
                  </div>
                </div>
              </div>
            )}

            <div className="vw-flex vw-items-center vw-justify-between mt-5">
              <button type="button" onClick={handleClose} className="nst-btn">
                {phase === "done" ? "Close" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={phase !== "done"}
                onClick={viewDocs}
                className={cn("nst-btn flex items-center gap-2", phase === "done" ? "nst-btn--filled" : "is-disabled")}
              >
                View Documentation Gallery
                <ArrowRight className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
