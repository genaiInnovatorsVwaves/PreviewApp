import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Grid2x2Plus, X, Upload, FileText, CircleCheck, ArrowRight } from "lucide-react";
import { cn } from "../../lib/utils";

const NAME_MAX = 60;
const DESCRIPTION_MIN = 40;
const DESCRIPTION_MAX = 600;
const FILE_TYPES = [".pdf", ".docx", ".xlsx", ".pptx", ".txt", ".zip"];
const FILE_MAX_MB = 25;
const FILES_MAX = 8;

const AREAS = ["Network", "Operations", "Enterprise"] as const;
const AREA_BY_ROUTE: Record<string, (typeof AREAS)[number]> = { ns: "Network", os: "Operations", es: "Enterprise" };
const sizeText = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

type Doc = { name: string; size: number };

export function CreateAppDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const routeArea = AREA_BY_ROUTE[location.pathname.slice(1, 3)] ?? "Enterprise";

  const [name, setName] = useState("");
  const [area, setArea] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [docError, setDocError] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [tried, setTried] = useState(false);
  const [created, setCreated] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const chosenArea = area ?? routeArea;

  // What is wrong with each field, in words; empty when the form can be submitted.
  const errors: Record<string, string> = {};
  if (!name.trim()) errors.name = "Give the application a name.";
  else if (name.trim().length < 3) errors.name = "Use at least 3 characters.";
  if (!description.trim()) errors.description = "Describe what the application should do.";
  else if (description.trim().length < DESCRIPTION_MIN) errors.description = `Add a little more detail: at least ${DESCRIPTION_MIN} characters.`;
  const valid = Object.keys(errors).length === 0;
  const show = (k: string) => (touched[k] || tried ? errors[k] : undefined);
  const touch = (k: string) => setTouched((t) => ({ ...t, [k]: true }));

  function reset() {
    setName("");
    setArea(null);
    setDescription("");
    setDocs([]);
    setDocError("");
    setTouched({});
    setTried(false);
    setCreated(false);
  }

  function handleClose() {
    reset();
    onClose();
  }

  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const next = [...docs];
    const refused: string[] = [];
    for (const f of Array.from(files)) {
      const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
      if (!FILE_TYPES.includes(ext)) refused.push(`${f.name}: this file type is not accepted`);
      else if (f.size > FILE_MAX_MB * 1048576) refused.push(`${f.name}: larger than ${FILE_MAX_MB} MB`);
      else if (next.some((d) => d.name === f.name)) refused.push(`${f.name}: already added`);
      else if (next.length >= FILES_MAX) refused.push(`${f.name}: only ${FILES_MAX} documents can be added`);
      else next.push({ name: f.name, size: f.size });
    }
    setDocs(next);
    setDocError(refused.join(". "));
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function create() {
    setTried(true);
    if (valid) setCreated(true);
  }

  // One labelled field: label, control, then the error if there is one, otherwise the hint.
  const field = (key: string, label: string, required: boolean | null, style: CSSProperties, control: ReactNode, hint?: ReactNode) => (
    <div style={{ minWidth: 0, ...style }}>
      <label htmlFor={`ca-${key}`} className="nst-input-label" style={{ display: "block", marginBottom: "6px" }}>
        {label}
        {required ? <span style={{ color: "var(--vw-color-red-500)" }}> *</span> : required === false && <span style={{ fontWeight: 400, color: "var(--vw-color-gray-400)" }}> (optional)</span>}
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
  const select = (key: string, value: string, set: (v: string) => void, options: readonly string[]) => (
    <select id={`ca-${key}`} value={value} onChange={(e) => set(e.target.value)} className="nst-input">
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" onClick={handleClose}>
      <div
        className="no-scrollbar max-h-[90vh] w-full max-w-2xl overflow-y-auto"
        style={{ borderRadius: "var(--vw-radius-xl)", background: "var(--vw-color-white)", boxShadow: "0 8px 24px rgba(0,0,0,0.10), 0 2px 6px rgba(0,0,0,0.06)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "20px 24px 0" }}>
          <div className="vw-flex vw-items-center vw-gap-sm">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--vw-color-gray-900)" }}>
              <Grid2x2Plus className="size-5" style={{ color: "var(--vw-color-white)" }} />
            </div>
            <div>
              <h2 className="vw-card-title-lg" style={{ lineHeight: 1.25 }}>New application</h2>
              <p style={{ margin: 0, fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-gray-500)" }}>Name it and say what it should do. The requirements conversation starts from this.</p>
            </div>
          </div>
          <button type="button" onClick={handleClose} className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>

        {!created ? (
          <form
            noValidate
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              create();
            }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "10px 16px", padding: "14px 24px 14px" }}>
              {field(
                "name",
                "Application name",
                true,
                { gridColumn: "span 2" },
                <input
                  id="ca-name"
                  type="text"
                  value={name}
                  maxLength={NAME_MAX}
                  onChange={(e) => setName(e.target.value)}
                  onBlur={() => touch("name")}
                  placeholder="Vendor contract hub"
                  className={cn("nst-input", show("name") && "nst-input--error")}
                  autoFocus
                />,
                "Shown in the project list.",
              )}
              {field("area", "Business area", null, {}, select("area", chosenArea, setArea, AREAS))}

              {field(
                "description",
                "What should it do?",
                true,
                { gridColumn: "1 / -1" },
                <textarea
                  id="ca-description"
                  value={description}
                  maxLength={DESCRIPTION_MAX}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={() => touch("description")}
                  placeholder="The problem it solves, what people record in it, and who has to approve what."
                  rows={4}
                  className={cn("nst-input", show("description") && "nst-input--error")}
                  style={{ resize: "none", height: "auto", minHeight: "7rem", padding: "8px 12px", lineHeight: 1.5 }}
                />,
                <span className="vw-flex vw-justify-between">
                  <span>Two or three sentences are enough to start.</span>
                  <span>
                    {description.length} / {DESCRIPTION_MAX}
                  </span>
                </span>,
              )}

              <div style={{ gridColumn: "1 / -1", minWidth: 0 }}>
                <span className="nst-input-label" style={{ display: "block", marginBottom: "6px" }}>
                  Supporting documents <span style={{ fontWeight: 400, color: "var(--vw-color-gray-400)" }}> (optional)</span>
                </span>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    addFiles(e.dataTransfer.files);
                  }}
                  className="vw-flex vw-items-center flex-wrap"
                  style={{ gap: "6px", minHeight: "40px", padding: "5px 6px", borderRadius: "var(--vw-radius-md)", border: `1px dashed ${dragOver ? "var(--vw-color-accent-500)" : "var(--vw-color-gray-300)"}`, background: dragOver ? "var(--vw-color-accent-50, #eef2ff)" : "var(--vw-color-white)" }}
                >
                  <button type="button" onClick={() => fileInputRef.current?.click()} className="nst-btn nst-btn--sm vw-flex vw-items-center" style={{ gap: "6px" }}>
                    <Upload className="size-3.5" />
                    Add files
                  </button>
                  {docs.length === 0 && <span style={{ fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-gray-500)" }}>or drop them here. PDF, Office, text or zip, up to {FILE_MAX_MB} MB each.</span>}
                  {docs.map((d) => (
                    <span key={d.name} className="vw-flex vw-items-center" style={{ gap: "6px", maxWidth: "14rem", padding: "3px 4px 3px 8px", borderRadius: "var(--vw-radius-sm)", background: "var(--vw-color-gray-100)", fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-gray-800)" }}>
                      <FileText className="size-3.5 shrink-0" style={{ color: "var(--vw-color-gray-500)" }} />
                      <span title={d.name} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.name}</span>
                      <span style={{ color: "var(--vw-color-gray-500)", whiteSpace: "nowrap" }}>{sizeText(d.size)}</span>
                      <button type="button" onClick={() => setDocs((all) => all.filter((x) => x.name !== d.name))} title={`Remove ${d.name}`} aria-label={`Remove ${d.name}`} className="vw-flex vw-items-center vw-justify-center" style={{ width: "18px", height: "18px", borderRadius: "4px", color: "var(--vw-color-gray-500)" }}>
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <input ref={fileInputRef} type="file" multiple accept={FILE_TYPES.join(",")} className="hidden" onChange={(e) => addFiles(e.target.files)} />
                {docError && (
                  <p className="nst-input-hint nst-input-hint--error" role="alert" style={{ margin: "4px 0 0" }}>
                    {docError}.
                  </p>
                )}
              </div>
            </div>

            <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "14px 24px", borderTop: "1px solid var(--vw-color-gray-100)" }}>
              <button type="button" onClick={handleClose} className="nst-btn">
                Cancel
              </button>
              <button type="submit" className="nst-btn nst-btn--filled">
                Create application
              </button>
            </div>
          </form>
        ) : (
          <>
            <div style={{ padding: "16px 24px 20px" }}>
              <div className="vw-card-section vw-card--success vw-flex vw-items-center" style={{ gap: "12px", padding: "12px 16px" }}>
                <CircleCheck className="size-5 shrink-0" style={{ color: "var(--vw-color-emerald-500)" }} />
                <div>
                  <div style={{ fontSize: "var(--vw-font-label-md)", fontWeight: 500, color: "var(--vw-color-emerald-700)" }}>{name.trim()} is set up</div>
                  <div style={{ fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-emerald-600)" }}>It starts in Think, where the requirements are written.</div>
                </div>
              </div>
              <dl style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px 16px", margin: "16px 0 0" }}>
                {(
                  [
                    ["Business area", chosenArea],
                    ["Supporting documents", docs.length ? `${docs.length} added` : "None added"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} style={{ minWidth: 0 }}>
                    <dt style={{ fontSize: "var(--vw-font-label-sm)", color: "var(--vw-color-gray-500)" }}>{k}</dt>
                    <dd style={{ margin: "2px 0 0", fontSize: "var(--vw-font-label-md)", color: "var(--vw-color-gray-900)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</dd>
                  </div>
                ))}
              </dl>
              <p style={{ margin: "16px 0 0", fontSize: "var(--vw-font-label-sm)", lineHeight: 1.5, color: "var(--vw-color-gray-500)" }}>
                This demonstration does not build new applications. To see what the stages look like for a finished one, open the sample application.
              </p>
            </div>
            <div className="vw-flex vw-items-center vw-justify-between" style={{ padding: "14px 24px", borderTop: "1px solid var(--vw-color-gray-100)" }}>
              <button type="button" onClick={handleClose} className="nst-btn">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  navigate("/app/procurement-vendor-management", { state: { from: location.pathname } });
                }}
                className="nst-btn nst-btn--filled flex items-center gap-2"
              >
                Open the sample application
                <ArrowRight className="size-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
