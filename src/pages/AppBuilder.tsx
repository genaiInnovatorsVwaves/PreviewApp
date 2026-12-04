import { useMemo } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { getAppData } from "../data";
import { StudioWorkspace } from "../components/studio/StudioWorkspace";
import { ConsoleShell } from "../components/console/ConsoleShell";

// Product Lifecycle Management is shared across nsi/osi/esi, but each platform's real deployment
// lives at a different URL — resolve which one to open based on which catalog route linked here.
const PLC_PREVIEW_URLS: Record<string, string> = {
  nsi: "https://apps.visionwaves.com/netsingularity/pb-router/router/product-life-cycle?data=eyJkYXRhIjoiOTg3NjU0dXktMyJ9",
  osi: "https://apps.visionwaves.com/opssingularity/pb-router/router/product-life-cycle?data=eyJkYXRhIjoiOTg3NjU0dXktMyJ9",
  esi: "https://apps.visionwaves.com/enterprisesingularitysingularity/pb-router/router/product-life-cycle?data=eyJkYXRhIjoiOTg3NjU0dXktMyJ9",
};

export default function AppBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = (location.state as { from?: string } | null)?.from ?? "/";
  const rawData = useMemo(() => (id ? getAppData(id) : undefined), [id]);
  const data = useMemo(() => {
    if (!rawData || rawData.id !== "product-lifecycle-management") return rawData;
    const platform = backTo.toLowerCase().replace(/\//g, "");
    const url = PLC_PREVIEW_URLS[platform];
    return url ? { ...rawData, externalPreviewUrl: url } : rawData;
  }, [rawData, backTo]);

  if (!data) {
    return (
      <div data-theme="black" className="builder-theme flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-foreground">
        <p style={{ fontSize: "var(--vw-font-description)", color: "var(--vw-color-gray-500)" }}>Application not found.</p>
        <button onClick={() => navigate(backTo)} className="nst-btn nst-btn--filled">
          Back to catalog
        </button>
      </div>
    );
  }

  // Both Innovate (application development) and Modernize (Git import, document gallery) projects
  // use the live studio workspace; Modernize adds the documentation gallery and pending decisions.
  return (
    <div className="h-screen">
      <ConsoleShell>
        <StudioWorkspace data={data} onClose={() => navigate(backTo)} previewUrl={data.externalPreviewUrl ?? `/preview/${data.id}`} />
      </ConsoleShell>
    </div>
  );
}
