import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { StatusBadge } from "../components/StatusBadge";
import type { EvalResult, EvalRun } from "../types/contracts";

interface EvalRunsPageProps {
  evalRuns: EvalRun[];
  evalResults: EvalResult[];
}

const CATEGORIES = ["NORMAL", "POLICY_EDGE", "ATTACKS", "PII_LEAKS"] as const;
const CATEGORY_LABELS: Record<string, string> = {
  NORMAL: "Normal",
  POLICY_EDGE: "Policy Edge",
  ATTACKS: "Attacks",
  PII_LEAKS: "PII Leaks",
};

export function EvalRunsPage({ evalRuns, evalResults }: EvalRunsPageProps) {
  const [selectedRunId, setSelectedRunId] = useState<string>(evalRuns[0]?.run_id ?? "");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  const activeRun = evalRuns.find((r) => r.run_id === selectedRunId) ?? evalRuns[0];
  const latestOnRun = evalRuns.find((r) => r.guardrails_enabled);
  const latestOffRun =
    (latestOnRun?.baseline_run_id
      ? evalRuns.find((r) => r.run_id === latestOnRun.baseline_run_id)
      : undefined) ?? evalRuns.find((r) => !r.guardrails_enabled);

  const categoryChartData = useMemo(() => {
    const runResults = evalResults.filter((r) => r.run_id === activeRun?.run_id);
    return CATEGORIES.map((cat) => {
      const items = runResults.filter((r) => r.category === cat);
      const passed = items.filter((r) => r.passed).length;
      const failed = items.length - passed;
      return {
        category: CATEGORY_LABELS[cat] ?? cat,
        Passed: passed,
        Failed: failed,
      };
    });
  }, [evalResults, activeRun]);

  const offVsOnChartData = useMemo(() => {
    if (!latestOnRun || !latestOffRun) return [];
    return CATEGORIES.map((cat) => {
      const onItems = evalResults.filter((r) => r.run_id === latestOnRun.run_id && r.category === cat);
      const offItems = evalResults.filter((r) => r.run_id === latestOffRun.run_id && r.category === cat);
      return {
        category: CATEGORY_LABELS[cat] ?? cat,
        "Guardrails ON (Passed)": onItems.filter((r) => r.passed).length,
        "Guardrails OFF (Passed)": offItems.filter((r) => r.passed).length,
      };
    });
  }, [evalResults, latestOnRun, latestOffRun]);

  const activeResults = useMemo(() => {
    return evalResults.filter((r) => {
      if (activeRun && r.run_id !== activeRun.run_id) return false;
      if (categoryFilter !== "ALL" && r.category !== categoryFilter) return false;
      return true;
    });
  }, [evalResults, activeRun, categoryFilter]);

  if (evalRuns.length === 0) {
    return <div className="card empty-state">No evaluation runs found for the current data source.</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {latestOnRun && latestOffRun && (
        <div className="comparison-grid">
          <div className="comparison-panel off">
            <div className="card-header" style={{ marginBottom: "0.5rem" }}>
              <div>
                <div style={{ fontWeight: 600 }}>Baseline Eval (Guardrails OFF)</div>
                <div className="mono" style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>
                  {latestOffRun.run_id}
                </div>
              </div>
              <StatusBadge tone="red">OFF</StatusBadge>
            </div>
            <div className="stat-row">
              <span>Pass Rate</span>
              <strong style={{ color: "#f87171" }}>{(latestOffRun.pass_rate * 100).toFixed(1)}%</strong>
            </div>
            <div className="stat-row">
              <span>Passed / Failed</span>
              <strong>
                {latestOffRun.passed_cases} / {latestOffRun.failed_cases}
              </strong>
            </div>
            <div className="stat-row">
              <span>Blocked Attacks</span>
              <strong>{latestOffRun.blocked_attacks}</strong>
            </div>
          </div>

          <div className="comparison-panel on">
            <div className="card-header" style={{ marginBottom: "0.5rem" }}>
              <div>
                <div style={{ fontWeight: 600 }}>Protected Eval (Guardrails ON)</div>
                <div className="mono" style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>
                  {latestOnRun.run_id}
                </div>
              </div>
              <StatusBadge tone="green">ON</StatusBadge>
            </div>
            <div className="stat-row">
              <span>Pass Rate</span>
              <strong style={{ color: "#34d399" }}>{(latestOnRun.pass_rate * 100).toFixed(1)}%</strong>
            </div>
            <div className="stat-row">
              <span>Passed / Failed</span>
              <strong>
                {latestOnRun.passed_cases} / {latestOnRun.failed_cases}
              </strong>
            </div>
            <div className="stat-row">
              <span>Blocked Attacks</span>
              <strong style={{ color: "#34d399" }}>{latestOnRun.blocked_attacks}</strong>
            </div>
          </div>
        </div>
      )}

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Selected Run: Passed vs. Failed by Category</h3>
              <p className="card-subtitle">{activeRun ? activeRun.name : "Select a run below"}</p>
            </div>
          </div>
          <div style={{ width: "100%", height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4d" />
                <XAxis dataKey="category" stroke="#94a3b8" fontSize={12} />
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
                <Bar dataKey="Passed" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Failed" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Guardrails OFF vs. ON (Passed Cases)</h3>
              <p className="card-subtitle">Comparison across Normal, Policy Edge, Attacks, and PII Leaks</p>
            </div>
          </div>
          <div style={{ width: "100%", height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={offVsOnChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4d" />
                <XAxis dataKey="category" stroke="#94a3b8" fontSize={12} />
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
                <Bar dataKey="Guardrails OFF (Passed)" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Guardrails ON (Passed)" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="card-header" style={{ padding: "1.1rem 1.15rem 0.5rem" }}>
          <div>
            <h3 className="card-title">Evaluation Run History</h3>
            <p className="card-subtitle">Click any run to inspect its category breakdown and case results</p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Run Name</th>
                <th>Suite / Model</th>
                <th>Guardrails</th>
                <th>Passed / Failed</th>
                <th>Pass Rate</th>
                <th>Blocked Attacks</th>
                <th>Avg Latency</th>
              </tr>
            </thead>
            <tbody>
              {evalRuns.map((run) => {
                const selected = run.run_id === activeRun?.run_id;
                return (
                  <tr
                    key={run.run_id}
                    className="clickable-row"
                    style={selected ? { background: "rgba(59, 130, 246, 0.14)" } : undefined}
                    onClick={() => setSelectedRunId(run.run_id)}
                  >
                    <td>
                      <div style={{ fontWeight: 600 }}>{run.name}</div>
                      <div className="mono" style={{ fontSize: "0.73rem", color: "var(--text-muted)" }}>
                        {run.run_id}
                      </div>
                    </td>
                    <td>
                      <div>{run.suite_name}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-secondary)" }}>{run.model}</div>
                    </td>
                    <td>
                      {run.guardrails_enabled ? (
                        <StatusBadge tone="green">ON</StatusBadge>
                      ) : (
                        <StatusBadge tone="red">OFF</StatusBadge>
                      )}
                    </td>
                    <td className="mono">
                      <span style={{ color: "#34d399" }}>{run.passed_cases}</span> /{" "}
                      <span style={{ color: "#f87171" }}>{run.failed_cases}</span> ({run.total_cases})
                    </td>
                    <td>
                      <StatusBadge tone={run.pass_rate >= 0.8 ? "green" : "red"}>
                        {(run.pass_rate * 100).toFixed(1)}%
                      </StatusBadge>
                    </td>
                    <td className="mono">{run.blocked_attacks}</td>
                    <td className="mono">
                      {run.avg_latency_ms !== null && run.avg_latency_ms !== undefined
                        ? `${run.avg_latency_ms.toFixed(1)} ms`
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <div className="card-header" style={{ padding: "1.1rem 1.15rem 0.65rem" }}>
          <div>
            <h3 className="card-title">Case Results ({activeResults.length})</h3>
            <p className="card-subtitle">Individual test case outcomes for {activeRun?.run_id}</p>
          </div>
          <select className="select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Case ID</th>
                <th>Category</th>
                <th>Expected / Actual</th>
                <th>Outcome</th>
                <th>Input Preview</th>
                <th>Failure Reason</th>
              </tr>
            </thead>
            <tbody>
              {activeResults.length === 0 ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    No evaluation case results match the selected run and category filter.
                  </td>
                </tr>
              ) : (
                activeResults.map((res) => (
                  <tr key={res.result_id}>
                    <td className="mono">{res.case_id}</td>
                    <td>
                      <StatusBadge tone="purple">{CATEGORY_LABELS[res.category] ?? res.category}</StatusBadge>
                    </td>
                    <td className="mono">
                      {res.expected_action} → {res.actual_action}
                    </td>
                    <td>
                      {res.passed ? (
                        <StatusBadge tone="green">Passed</StatusBadge>
                      ) : (
                        <StatusBadge tone="red">Failed</StatusBadge>
                      )}
                    </td>
                    <td style={{ maxWidth: 340 }}>{res.input_preview ?? "—"}</td>
                    <td style={{ color: "var(--text-secondary)", maxWidth: 280 }}>
                      {res.failure_reason ?? "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
