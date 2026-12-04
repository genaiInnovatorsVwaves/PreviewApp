import type { ModernizationInfo } from "../../../data/types";

/** A screen of the old system, drawn as the fixed-width terminal it was. */
export function LegacyScreen({ screen }: { screen: ModernizationInfo["legacyScreen"] }) {
  return (
    <div className="flex-1 overflow-auto vw-flex vw-flex-col vw-items-center" style={{ padding: "1.5rem", background: "#0b0f0c" }}>
      <div style={{ marginBottom: "0.75rem", fontSize: "0.8125rem", color: "#8fa39a" }}>{screen.title}</div>
      <pre style={{ margin: 0, padding: "1.25rem 1.5rem", borderRadius: 6, border: "1px solid #1f3a2b", background: "#050806", color: "#3ddc84", fontSize: "0.8125rem", lineHeight: 1.5 }}>{screen.lines.join("\n")}</pre>
    </div>
  );
}
