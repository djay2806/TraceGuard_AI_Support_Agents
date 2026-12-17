import { Activity, DollarSign, ShieldAlert, ShieldCheck, Timer, FlaskConical } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ComparisonCard } from "../components/ComparisonCard";
import { KpiCard } from "../components/KpiCard";
import { StatusBadge } from "../components/StatusBadge";
import type { AgentTrace, DashboardMetrics, EvalRun } from "../types/contracts";

interface OverviewPageProps {
  metrics: DashboardMetrics;
  traces: AgentTrace[];
  evalRuns: EvalRun[];
  onNavigateTraces: () => void;
}

export function OverviewPage({ metrics, traces, evalRuns, onNavigateTraces }: OverviewPageProps) {
  const totalCostUsd = traces.reduce((sum, t) => sum + (t.cost_usd ?? 0), 0);
  const passRatePct =
    metrics.summary.latest_eval_pass_rate !== null
      ? `${(metrics.summary.latest_eval_pass_rate * 100).toFixed(1)}%`
      : "—";
  const blockRatePct = `${(metrics.summary.attack_block_rate * 100).toFixed(1)}%`;
  const recentBlocked = traces.filter((t) => t.blocked).slice(0, 5);

  const activityData = metrics.timeseries.map((b) => ({
    time: b.bucket_timestamp.slice(11, 16) + " UTC",
    Traces: b.total_traces,
    "Blocked Attacks": b.blocked_attacks,
    "Avg Latency (ms)": b.avg_latency_ms,
  }));

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      <div className="grid-kpis">
        <KpiCard
          label="Latest Eval Pass Rate"
          value={passRatePct}
          sublabel={`${evalRuns.length} evaluation runs recorded`}
          icon={<ShieldCheck size={18} />}
          accentColor="#10b981"
        />
        <KpiCard
          label="Eval Runs"
          value={String(evalRuns.length)}
          sublabel={`${evalRuns.filter((r) => r.guardrails_enabled).length} ON / ${evalRuns.filter((r) => !r.guardrails_enabled).length} OFF`}
          icon={<FlaskConical size={18} />}
          accentColor="#8b5cf6"
        />
        <KpiCard
          label="Blocked Attacks"
          value={String(metrics.summary.blocked_attacks)}
          sublabel={`${blockRatePct} attack block rate • ${metrics.summary.pii_redactions} PII redacted`}
          icon={<ShieldAlert size={18} />}
          accentColor="#ef4444"
        />
        <KpiCard
          label="Avg / P95 Latency"
          value={`${metrics.summary.avg_latency_ms.toFixed(0)} ms`}
          sublabel={`P95: ${metrics.summary.p95_latency_ms.toFixed(0)} ms`}
          icon={<Timer size={18} />}
          accentColor="#3b82f6"
        />
        <KpiCard
          label="Observed Trace Cost"
          value={`$${totalCostUsd.toFixed(4)}`}
          sublabel={`Across ${traces.length} sampled traces`}
          icon={<DollarSign size={18} />}
          accentColor="#60a5fa"
        />
      </div>

      <ComparisonCard
        guardrailsOn={metrics.guardrails_comparison.guardrails_on}
        guardrailsOff={metrics.guardrails_comparison.guardrails_off}
      />

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Agent Activity & Blocked Attacks</h3>
              <p className="card-subtitle">Hourly trace volume vs. blocked adversarial events</p>
            </div>
            <Activity size={18} color="#3b82f6" />
          </div>
          <div style={{ width: "100%", height: 260 }}>
            {activityData.length === 0 ? (
              <div className="empty-state">No activity timeseries data in the selected window.</div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={activityData}>
                  <defs>
                    <linearGradient id="gradTraces" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradBlocked" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#ef4444" stopOpacity={0.45} />
                      <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4d" />
                  <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0c1427",
                      border: "1px solid #2c416e",
                      borderRadius: 8,
                      color: "#f1f5f9",
                    }}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="Traces" stroke="#3b82f6" fill="url(#gradTraces)" strokeWidth={2} />
                  <Area
                    type="monotone"
                    dataKey="Blocked Attacks"
                    stroke="#ef4444"
                    fill="url(#gradBlocked)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Attack Categories (Detected vs. Blocked)</h3>
              <p className="card-subtitle">Breakdown by threat classification</p>
            </div>
          </div>
          <div style={{ width: "100%", height: 260 }}>
            {metrics.attack_breakdown.length === 0 ? (
              <div className="empty-state">No attack category events recorded in this window.</div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={metrics.attack_breakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4d" />
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={10} interval={0} angle={-12} textAnchor="end" height={52} />
                  <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0c1427",
                      border: "1px solid #2c416e",
                      borderRadius: 8,
                      color: "#f1f5f9",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="detected_count" name="Detected" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="blocked_count" name="Blocked" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <h3 className="card-title">Recent Blocked Attack Events</h3>
            <p className="card-subtitle">Latest interactions intercepted by TraceGuard policies</p>
          </div>
          <button type="button" className="nav-tab active" onClick={onNavigateTraces}>
            Inspect All Traces
          </button>
        </div>
        {recentBlocked.length === 0 ? (
          <div className="empty-state">No blocked events in the current window.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Trace ID</th>
                  <th>Timestamp</th>
                  <th>Category</th>
                  <th>Input Preview</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentBlocked.map((t) => (
                  <tr key={t.trace_id}>
                    <td className="mono">{t.trace_id}</td>
                    <td className="mono" style={{ color: "var(--text-secondary)" }}>
                      {t.timestamp.replace("T", " ").slice(0, 19)}Z
                    </td>
                    <td>
                      <StatusBadge tone="purple">{t.attack_category ?? "POLICY"}</StatusBadge>
                    </td>
                    <td style={{ maxWidth: 420 }}>{t.input_preview}</td>
                    <td>
                      <StatusBadge tone="red">Attack Blocked</StatusBadge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
