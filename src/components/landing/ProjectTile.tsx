import { useState } from "react";
import { Clock, EllipsisVertical, Puzzle, ExternalLink, Eye } from "lucide-react";
import type { CatalogCard } from "../../data/types";
import { cn, timeAgo } from "../../lib/utils";
import {
  PROJECT_STATUS_META,
  PROJECT_TYPE_META,
  projectProgress,
  type ProjectType,
  type StageState,
} from "../../lib/projectStatus";

/**
 * Mirrors the real app-builder project card (code-singularity application-tile-view):
 * type-tinted avatar + type line, 2-line description, grey progress panel with status
 * pill and stage track, footer with owner initial, solution chip and last update.
 * Expects an ancestor with data-theme="black" so --accentColor* matches the live app.
 */

const BAR_BG: Record<StageState, string> = {
  done: "var(--accentColor500)",
  current: "linear-gradient(90deg, var(--accentColor500) 50%, var(--grayColor200) 50%)",
  generating: "linear-gradient(90deg, var(--accentColor500) 50%, var(--accentColor200) 50%)",
  upcoming: "var(--grayColor200)",
};

export function ProjectTile({
  card,
  type,
  solution,
  onOpen,
  onPreview,
}: {
  card: CatalogCard;
  type: ProjectType;
  solution: string;
  onOpen: () => void;
  onPreview: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const typeMeta = PROJECT_TYPE_META[type];
  const progress = projectProgress(card);
  const status = PROJECT_STATUS_META[progress.status];
  const owner = card.author.charAt(0).toUpperCase() + card.author.slice(1);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
      className="vw-flex vw-flex-col text-left transition-colors hover:[border-color:var(--accentColor400)]"
      style={{
        gap: "0.625rem",
        padding: "0.875rem 1rem 0.75rem",
        borderRadius: "0.75rem",
        border: "1px solid var(--vw-color-slate-200)",
        background: "var(--bgColor10)",
        cursor: "pointer",
        minWidth: 0,
      }}
    >
      {/* Header */}
      <div className="vw-flex vw-items-center" style={{ gap: "0.625rem", minWidth: 0 }}>
        <span
          className={`vw-chip vw-chip--${typeMeta.tone} shrink-0`}
          style={{ width: "2.25rem", height: "2.25rem", padding: 0, borderRadius: "0.625rem", justifyContent: "center" }}
        >
          <typeMeta.Icon className="size-[18px]" />
        </span>
        <div className="vw-flex vw-flex-col" style={{ flex: "1 1 auto", minWidth: 0, gap: "0.125rem" }}>
          <span className="truncate" title={card.title} style={{ color: "var(--grayColor900)", fontSize: "0.9375rem", fontWeight: 500, lineHeight: 1.35 }}>
            {card.title}
          </span>
          <span className="vw-flex vw-items-center truncate" style={{ gap: "0.375rem", color: "var(--grayColor600)", fontSize: "0.75rem" }}>
            <span className={`vw-chip vw-chip--${typeMeta.tone} shrink-0`} style={{ width: "0.5rem", height: "0.5rem", padding: 0, background: "currentColor" }} />
            {typeMeta.label}
          </span>
        </div>
        <div className="relative shrink-0 self-start">
          <button
            type="button"
            title="Actions"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((o) => !o);
            }}
            className="nst-btn nst-btn--ghost nst-btn--icon nst-btn--sm"
          >
            <EllipsisVertical className="size-4" />
          </button>
          {menuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(false);
                }}
              />
              <div className="nst-action-menu z-50" style={{ right: 0, top: "100%" }} onClick={(e) => e.stopPropagation()}>
                <div className="nst-action-menu-item" onClick={onOpen}>
                  <span className="nst-action-menu-icon"><ExternalLink className="size-4" /></span>
                  Open
                </div>
                <div className="nst-action-menu-item" onClick={onPreview}>
                  <span className="nst-action-menu-icon"><Eye className="size-4" /></span>
                  Preview app
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Description — fixed two lines so cards in a row line up */}
      <p
        className="line-clamp-2"
        title={card.description.replace(/\*\*/g, "")}
        style={{ margin: 0, height: "3em", color: "var(--grayColor600)", fontSize: "0.8125rem", lineHeight: 1.5 }}
      >
        {card.description.replace(/\*\*/g, "")}
      </p>

      {/* Status + stage progress */}
      <div
        className="vw-flex vw-flex-col"
        style={{ gap: "0.5rem", minHeight: "3.75rem", justifyContent: "center", padding: "0.5rem 0.625rem", borderRadius: "0.5rem", background: "var(--grayColor50)" }}
      >
        <div className="vw-flex vw-items-center vw-justify-between vw-gap-sm">
          <span
            className={`vw-chip vw-chip--${status.tone} is-strong`}
            style={{
              gap: "0.25rem",
              padding: "0.125rem 0.5rem",
              fontSize: "0.6875rem",
              fontWeight: 500,
              lineHeight: 1.4,
              ...(status.tone === "neutral" ? { background: "var(--bgColor10)", color: "var(--grayColor700)" } : {}),
            }}
          >
            <status.Icon className={cn("size-3.5", progress.status === "generating" && "animate-spin")} />
            {status.label}
          </span>
          <span style={{ color: "var(--grayColor600)", fontSize: "0.75rem", whiteSpace: "nowrap" }}>
            <b style={{ color: "var(--grayColor900)", fontWeight: 500 }}>{progress.completed}</b>/{progress.stages.length} stages
          </span>
        </div>
        <ol className="grid" style={{ gridAutoColumns: "minmax(0, 1fr)", gridAutoFlow: "column", gap: "0.375rem", margin: 0, padding: 0, listStyle: "none" }}>
          {progress.stages.map((s) => {
            const active = s.state === "current" || s.state === "generating";
            return (
              <li key={s.label} className="vw-flex vw-flex-col" style={{ gap: "0.25rem", minWidth: 0 }}>
                <span style={{ height: "0.3125rem", borderRadius: "var(--vw-radius-full)", background: BAR_BG[s.state] }} />
                <span
                  className="truncate"
                  style={{
                    fontSize: "0.6875rem",
                    lineHeight: 1.3,
                    color: active ? "var(--grayColor900)" : s.state === "done" ? "var(--grayColor700)" : "var(--grayColor500)",
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {s.label}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Footer */}
      <div
        className="vw-flex vw-items-center"
        style={{
          gap: "0.625rem",
          marginTop: "auto",
          paddingTop: "0.625rem",
          borderTop: "1px solid var(--grayColor100)",
          color: "var(--grayColor600)",
          fontSize: "0.75rem",
          minWidth: 0,
        }}
      >
        <span className="vw-flex vw-items-center shrink-0" style={{ gap: "0.4375rem", maxWidth: "45%" }} title={owner}>
          <span
            className="vw-flex vw-items-center vw-justify-center shrink-0"
            style={{ width: "1.375rem", height: "1.375rem", borderRadius: "50%", background: "var(--grayColor100)", color: "var(--grayColor700)", fontSize: "0.625rem", fontWeight: 600 }}
          >
            {owner.charAt(0)}
          </span>
          <span className="truncate" style={{ color: "var(--grayColor800)", fontWeight: 500 }}>{owner}</span>
        </span>
        <span
          className="vw-flex vw-items-center truncate"
          style={{ minWidth: 0, gap: "0.25rem", padding: "0.125rem 0.5rem", borderRadius: "var(--vw-radius-full)", background: "var(--grayColor100)", color: "var(--grayColor700)" }}
        >
          <Puzzle className="size-3.5 shrink-0" />
          <span className="truncate">{solution}</span>
        </span>
        <span className="vw-flex vw-items-center shrink-0" style={{ gap: "0.25rem", marginLeft: "auto", whiteSpace: "nowrap" }}>
          <Clock className="size-3.5" />
          {timeAgo(card.minutesAgo)}
        </span>
      </div>
    </div>
  );
}
