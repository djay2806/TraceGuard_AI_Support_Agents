import type { ReactNode } from "react";

interface KpiCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon: ReactNode;
  accentColor?: string;
}

export function KpiCard({ label, value, sublabel, icon, accentColor = "#3b82f6" }: KpiCardProps) {
  return (
    <div className="card kpi-card">
      <div className="kpi-top">
        <span>{label}</span>
        <span style={{ color: accentColor }}>{icon}</span>
      </div>
      <div className="kpi-value" style={{ color: accentColor }}>
        {value}
      </div>
      {sublabel && <div className="kpi-sub">{sublabel}</div>}
    </div>
  );
}
