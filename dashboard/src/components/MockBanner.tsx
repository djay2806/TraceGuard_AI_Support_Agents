import { AlertTriangle } from "lucide-react";

interface MockBannerProps {
  notice?: string;
}

export function MockBanner({ notice }: MockBannerProps) {
  return (
    <div className="mock-banner" role="status">
      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
        <AlertTriangle size={16} color="#c4b5fd" />
        <span>
          <strong>Mock Data Mode (`VITE_USE_MOCK=true`):</strong>{" "}
          {notice ?? "Displaying synthetic mock fixtures for local/demo use — not real production measurements."}
        </span>
      </div>
      <span className="mono" style={{ fontSize: "0.74rem", color: "#c4b5fd" }}>
        Set VITE_USE_MOCK=false for live API
      </span>
    </div>
  );
}
