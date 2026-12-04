import { Fragment, useState, type ReactNode } from "react";
import { Sparkles, User, Copy, Check, SendHorizontal, MessageSquareText } from "lucide-react";
import { copyText } from "../../lib/plain";
import type { ChatMessage } from "../../data/types";
import { SHOW_OPERATE } from "../../lib/studioGuide";

/**
 * Live studio chat panel: user turns are black bubbles with a user tile on the right and a
 * "View request details · time" line; assistant turns are light grey bubbles behind a sparkle tile.
 * The composer is read-only once a stage is signed off.
 */

function stamp(i: number): string {
  // Stable, plausible afternoon timestamps two minutes apart.
  const mins = 9 * 60 + 12 + i * 2;
  const h = Math.floor(mins / 60);
  return `${String(h > 12 ? h - 12 : h).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")} PM`;
}

/** Minimal markdown: paragraphs, "- " bullets and **bold**. */
function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="vw-flex vw-flex-col" style={{ gap: "0.5rem" }}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return (
            <ul key={i} style={{ margin: 0, paddingLeft: "1.1rem", listStyle: "disc" }}>
              {lines.map((l, j) => (
                <li key={j}>{bold(l.replace(/^\s*[-•]\s+/, ""))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i} style={{ margin: 0 }}>{bold(b)}</p>;
      })}
    </div>
  );
}

function bold(s: string): ReactNode {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <b key={i} style={{ fontWeight: 600 }}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>,
  );
}

const meta = { fontSize: "0.75rem", color: "var(--grayColor600)" } as const;

export function StudioChat({
  chat: history,
  readOnly = true,
  banner,
  composerTop,
  composerLeft,
  readOnlyNote = SHOW_OPERATE ? "This stage is complete. To change the application, describe the change in Operate." : "This stage is complete and signed off.",
  reply,
}: {
  chat: ChatMessage[];
  readOnly?: boolean;
  /** Card shown above the composer (e.g. "Decisions pending"). */
  banner?: ReactNode;
  /** Strip inside the composer, above the input. */
  composerTop?: ReactNode;
  /** Controls at the bottom-left of the composer (e.g. Discuss / Edit mode). */
  composerLeft?: ReactNode;
  readOnlyNote?: string;
  /** Builds the assistant's answer to a message typed here. */
  reply?: (text: string) => string;
}) {
  const [sent, setSent] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const chat = [...history, ...sent];

  function send() {
    const text = draft.trim();
    if (!text) return;
    setSent((m) => [...m, { role: "user", text }, { role: "ai", text: reply ? reply(text) : "Noted." }]);
    setDraft("");
  }

  return (
    <aside className="vw-flex vw-flex-col shrink-0" style={{ width: "24rem", borderRight: "1px solid var(--grayColor200)", background: "var(--bgColor10)" }}>
      <div className="flex-1 overflow-y-auto" style={{ padding: "1.25rem 1rem 1rem 1.25rem" }}>
        {chat.length === 0 ? (
          <div className="vw-flex vw-flex-col vw-items-center vw-justify-center h-full text-center" style={{ gap: "0.375rem" }}>
            <MessageSquareText className="size-7" style={{ color: "var(--grayColor500)" }} />
            <span style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--grayColor800)" }}>No conversation yet</span>
            <span style={{ ...meta, maxWidth: "15rem" }}>Messages for this stage will appear here.</span>
          </div>
        ) : (
          <div className="vw-flex vw-flex-col" style={{ gap: "1.125rem" }}>
            {chat.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="vw-flex vw-flex-col" style={{ alignItems: "flex-end", gap: "0.375rem" }}>
                  <div className="vw-flex" style={{ gap: "0.625rem", alignItems: "flex-start" }}>
                    <div
                      style={{
                        maxWidth: "23rem",
                        padding: "0.5rem 0.75rem",
                        borderRadius: "0.625rem",
                        background: "var(--accentColor500)",
                        color: "var(--bgColor10)",
                        fontSize: "0.8125rem",
                        lineHeight: 1.55,
                      }}
                    >
                      <RichText text={m.text} />
                    </div>
                    <span className="vw-flex vw-items-center vw-justify-center shrink-0" style={{ width: "1.75rem", height: "1.75rem", borderRadius: "0.375rem", border: "1px solid var(--grayColor200)", color: "var(--grayColor700)" }}>
                      <User className="size-3.5" />
                    </span>
                  </div>
                  <span style={{ ...meta, marginRight: "2.4rem" }}>{stamp(i)}</span>
                </div>
              ) : (
                <div key={i} className="vw-flex" style={{ gap: "0.625rem", alignItems: "flex-start" }}>
                  <span className="vw-flex vw-items-center vw-justify-center shrink-0" style={{ width: "1.75rem", height: "1.75rem", borderRadius: "0.375rem", background: "var(--grayColor100)", color: "var(--grayColor800)" }}>
                    <Sparkles className="size-3.5" />
                  </span>
                  <div className="vw-flex vw-flex-col" style={{ gap: "0.375rem", minWidth: 0 }}>
                    <div
                      style={{
                        padding: "0.625rem 0.75rem",
                        borderRadius: "0.625rem",
                        border: "1px solid var(--grayColor100)",
                        background: "var(--grayColor50)",
                        color: "var(--grayColor900)",
                        fontSize: "0.8125rem",
                        lineHeight: 1.6,
                      }}
                    >
                      <RichText text={m.text} />
                    </div>
                    <span className="vw-flex vw-items-center" style={{ ...meta, gap: "0.25rem" }}>
                      {stamp(i)}
                      <button
                        type="button"
                        title="Copy this answer"
                        onClick={() => {
                          copyText(m.text);
                          setCopied(i);
                          window.setTimeout(() => setCopied(null), 1500);
                        }}
                      >
                        {copied === i ? <Check className="size-3" /> : <Copy className="size-3" />}
                      </button>
                    </span>
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </div>

      <div style={{ padding: "0.75rem 1rem 0.75rem 1.25rem", borderTop: "1px solid var(--grayColor100)" }}>
        {banner}
        {readOnly ? (
          <div style={{ fontSize: "0.75rem", lineHeight: 1.45, color: "var(--grayColor600)" }}>{readOnlyNote}</div>
        ) : (
          <div style={{ borderRadius: "0.75rem", border: "1px solid var(--grayColor300)", background: "var(--bgColor10)", padding: "0.625rem 0.625rem 0.5rem 0.75rem" }}>
            {composerTop && (
              <div className="vw-flex vw-items-center" style={{ gap: "0.375rem", margin: "-0.625rem -0.625rem 0.5rem -0.75rem", padding: "0.4375rem 0.75rem", borderBottom: "1px solid var(--grayColor200)", fontSize: "0.75rem", color: "var(--grayColor700)" }}>
                {composerTop}
              </div>
            )}
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={2}
              placeholder="Describe what you need in plain language"
              style={{ width: "100%", resize: "none", border: 0, outline: 0, background: "transparent", fontSize: "0.8125rem", lineHeight: 1.5, color: "var(--grayColor900)" }}
            />
            <div className="vw-flex vw-items-center vw-justify-end" style={{ gap: "0.5rem" }}>
              {composerLeft && <div className="vw-flex vw-items-center" style={{ gap: "0.25rem", marginRight: "auto" }}>{composerLeft}</div>}
              <button type="button" title="Send" onClick={send} disabled={!draft.trim()} className="vw-flex vw-items-center vw-justify-center" style={{ width: "2rem", height: "2rem", borderRadius: "0.5rem", background: draft.trim() ? "var(--accentColor500)" : "var(--grayColor300)", color: "var(--bgColor10)" }}>
                <SendHorizontal className="size-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
