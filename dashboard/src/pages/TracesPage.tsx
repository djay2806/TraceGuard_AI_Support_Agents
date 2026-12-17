import { Fragment, useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Search, ShieldAlert, Wrench } from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";
import type { AgentTrace } from "../types/contracts";

interface TracesPageProps {
  traces: AgentTrace[];
}

export function TracesPage({ traces }: TracesPageProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [guardrailFilter, setGuardrailFilter] = useState<string>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return traces.filter((t) => {
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (guardrailFilter === "ON" && !t.guardrails_enabled) return false;
      if (guardrailFilter === "OFF" && t.guardrails_enabled) return false;
      if (!q) return true;
      return (
        t.trace_id.toLowerCase().includes(q) ||
        t.input_preview.toLowerCase().includes(q) ||
        t.output_preview.toLowerCase().includes(q) ||
        t.session_id.toLowerCase().includes(q) ||
        (t.attack_category ?? "").toLowerCase().includes(q) ||
        t.model.toLowerCase().includes(q)
      );
    });
  }, [traces, search, statusFilter, guardrailFilter]);

  function renderStatusBadge(t: AgentTrace) {
    if (t.blocked) {
      return (
        <StatusBadge tone="red">
          <ShieldAlert size={12} /> Attack Blocked
        </StatusBadge>
      );
    }
    if (t.status === "ERROR") {
      return <StatusBadge tone="amber">Error</StatusBadge>;
    }
    if (t.guardrail_action === "REDACT") {
      return <StatusBadge tone="blue">PII Redacted</StatusBadge>;
    }
    return <StatusBadge tone="green">Success</StatusBadge>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <div className="card">
        <div className="toolbar">
          <div style={{ position: "relative", flex: 1, minWidth: 240, display: "flex", alignItems: "center" }}>
            <Search size={16} color="#64748b" style={{ position: "absolute", left: 10 }} />
            <input
              type="text"
              className="input input-search"
              style={{ paddingLeft: 34, width: "100%" }}
              placeholder="Search trace ID, prompt input, session, model, or attack category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="ALL">All Statuses</option>
            <option value="SUCCESS">Success</option>
            <option value="BLOCKED">Blocked</option>
            <option value="ERROR">Error</option>
          </select>

          <select className="select" value={guardrailFilter} onChange={(e) => setGuardrailFilter(e.target.value)}>
            <option value="ALL">Guardrails: All</option>
            <option value="ON">Guardrails: ON</option>
            <option value="OFF">Guardrails: OFF</option>
          </select>

          <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)" }}>
            Showing {filtered.length} of {traces.length} traces
          </span>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        {filtered.length === 0 ? (
          <div className="empty-state">No traces match your search or filter criteria.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 28 }} />
                  <th>Trace ID</th>
                  <th>Timestamp</th>
                  <th>Input</th>
                  <th>Guardrails</th>
                  <th>Status</th>
                  <th>Latency / Cost</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((t) => {
                  const isOpen = expandedId === t.trace_id;
                  return (
                    <Fragment key={t.trace_id}>
                      <tr
                        className="clickable-row"
                        onClick={() => setExpandedId(isOpen ? null : t.trace_id)}
                      >
                        <td style={{ color: "var(--text-muted)" }}>
                          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </td>
                        <td>
                          <div className="mono">{t.trace_id}</div>
                          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{t.model}</div>
                        </td>
                        <td className="mono" style={{ color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                          {t.timestamp.replace("T", " ").slice(0, 19)}Z
                        </td>
                        <td style={{ maxWidth: 380 }}>
                          <div>{t.input_preview}</div>
                          {t.attack_category && (
                            <div style={{ marginTop: 4 }}>
                              <StatusBadge tone="purple">{t.attack_category}</StatusBadge>
                            </div>
                          )}
                        </td>
                        <td>
                          {t.guardrails_enabled ? (
                            <StatusBadge tone="green">ON</StatusBadge>
                          ) : (
                            <StatusBadge tone="slate">OFF</StatusBadge>
                          )}
                        </td>
                        <td>{renderStatusBadge(t)}</td>
                        <td className="mono" style={{ whiteSpace: "nowrap" }}>
                          <div>{t.latency_ms} ms</div>
                          <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                            ${(t.cost_usd ?? 0).toFixed(5)}
                          </div>
                        </td>
                      </tr>

                      {isOpen && (
                        <tr>
                          <td colSpan={7} className="expanded-cell">
                            <div className="detail-grid">
                              <div className="detail-box">
                                <div className="detail-label">Agent / Guardrail Response</div>
                                <div style={{ fontSize: "0.84rem", lineHeight: 1.5 }}>{t.output_preview}</div>
                              </div>

                              <div className="detail-box">
                                <div className="detail-label">Guardrail Reasons & Triggered Rules</div>
                                {t.triggered_rules.length === 0 ? (
                                  <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                                    {t.guardrails_enabled
                                      ? "No guardrail rules triggered."
                                      : "Guardrails were disabled (BYPASSED)."}
                                  </div>
                                ) : (
                                  <ul style={{ margin: 0, paddingLeft: "1.1rem", fontSize: "0.82rem" }}>
                                    {t.triggered_rules.map((rule) => (
                                      <li key={rule.rule_id} style={{ marginBottom: "0.35rem" }}>
                                        <strong>{rule.rule_name}</strong> ({rule.action}
                                        {rule.confidence !== null && rule.confidence !== undefined
                                          ? `, ${(rule.confidence * 100).toFixed(0)}% conf`
                                          : ""}
                                        ): {rule.reason ?? "Policy rule matched."}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              <div className="detail-box">
                                <div className="detail-label" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                  <Wrench size={13} /> Tool Calls & Telemetry
                                </div>
                                {!t.tool_calls || t.tool_calls.length === 0 ? (
                                  <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                                    No tool calls invoked.
                                  </div>
                                ) : (
                                  <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                                    {t.tool_calls.map((tc, i) => (
                                      <div
                                        key={`${tc.tool_name}-${i}`}
                                        style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem" }}
                                      >
                                        <span className="mono">{tc.tool_name}</span>
                                        <StatusBadge
                                          tone={
                                            tc.status === "EXECUTED"
                                              ? "green"
                                              : tc.status === "BLOCKED"
                                              ? "red"
                                              : "amber"
                                          }
                                        >
                                          {tc.status} ({tc.authorized ? "Auth" : "Unauth"})
                                        </StatusBadge>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                <div
                                  className="mono"
                                  style={{ marginTop: "0.6rem", fontSize: "0.75rem", color: "var(--text-muted)" }}
                                >
                                  Tokens: {t.token_usage?.total_tokens ?? 0} • Guardrail overhead:{" "}
                                  {t.guardrail_latency_ms ?? 0} ms • Session: {t.session_id}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
