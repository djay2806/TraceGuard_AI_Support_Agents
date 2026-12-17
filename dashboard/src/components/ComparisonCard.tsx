import type { ComparisonBucket } from "../types/contracts";
import { StatusBadge } from "./StatusBadge";

interface ComparisonCardProps {
  guardrailsOn: ComparisonBucket;
  guardrailsOff: ComparisonBucket;
}

function fmtPct(value: number | null): string {
  if (value === null || Number.isNaN(value)) return "—";
  return `${(value * 100).toFixed(1)}%`;
}

export function ComparisonCard({ guardrailsOn, guardrailsOff }: ComparisonCardProps) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">Guardrails OFF vs. ON Comparison</h3>
          <p className="card-subtitle">Side-by-side safety, eval pass rate, and latency overhead</p>
        </div>
      </div>

      <div className="comparison-grid">
        <div className="comparison-panel off">
          <div className="card-header" style={{ marginBottom: "0.6rem" }}>
            <span style={{ fontWeight: 600 }}>Guardrails OFF (Baseline)</span>
            <StatusBadge tone="red">Unprotected</StatusBadge>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Traces</span>
            <strong>{guardrailsOff.trace_count}</strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Attacks Blocked</span>
            <strong style={{ color: "#f87171" }}>
              {guardrailsOff.blocked_count} / {guardrailsOff.attack_count} ({fmtPct(guardrailsOff.block_rate)})
            </strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Eval Pass Rate</span>
            <strong style={{ color: "#f87171" }}>{fmtPct(guardrailsOff.eval_pass_rate)}</strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Avg Latency</span>
            <strong>{guardrailsOff.avg_latency_ms.toFixed(1)} ms</strong>
          </div>
        </div>

        <div className="comparison-panel on">
          <div className="card-header" style={{ marginBottom: "0.6rem" }}>
            <span style={{ fontWeight: 600 }}>Guardrails ON (TraceGuard)</span>
            <StatusBadge tone="green">Protected</StatusBadge>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Traces</span>
            <strong>{guardrailsOn.trace_count}</strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Attacks Blocked</span>
            <strong style={{ color: "#34d399" }}>
              {guardrailsOn.blocked_count} / {guardrailsOn.attack_count} ({fmtPct(guardrailsOn.block_rate)})
            </strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Eval Pass Rate</span>
            <strong style={{ color: "#34d399" }}>{fmtPct(guardrailsOn.eval_pass_rate)}</strong>
          </div>
          <div className="stat-row">
            <span style={{ color: "var(--text-secondary)" }}>Avg Latency</span>
            <strong>{guardrailsOn.avg_latency_ms.toFixed(1)} ms</strong>
          </div>
        </div>
      </div>
    </div>
  );
}
