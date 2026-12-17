import { useCallback, useEffect, useState } from "react";
import { FlaskConical, LayoutDashboard, ListTree, RefreshCw, Shield } from "lucide-react";
import { MockBanner } from "./components/MockBanner";
import { EvalRunsPage } from "./pages/EvalRunsPage";
import { OverviewPage } from "./pages/OverviewPage";
import { TracesPage } from "./pages/TracesPage";
import { dataService, DataServiceError } from "./services/apiClient";
import type { AgentTrace, DashboardMetrics, EvalResult, EvalRun } from "./types/contracts";

type TabKey = "overview" | "traces" | "evals";

export function App() {
  const [tab, setTab] = useState<TabKey>("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [traces, setTraces] = useState<AgentTrace[]>([]);
  const [evalRuns, setEvalRuns] = useState<EvalRun[]>([]);
  const [evalResults, setEvalResults] = useState<EvalResult[]>([]);

  const fetchAll = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);
      const bundle = await dataService.loadDashboardBundle();
      setMetrics(bundle.metrics);
      setTraces(bundle.traces);
      setEvalRuns(bundle.evalRuns);
      setEvalResults(bundle.evalResults);
      setLastUpdated(new Date().toISOString().slice(11, 19) + " UTC");
    } catch (err) {
      if (err instanceof DataServiceError) {
        setError(`[${err.code}] ${err.message}`);
      } else {
        setError(err instanceof Error ? err.message : "Failed to load TraceGuard dashboard data.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchAll(false);
  }, [fetchAll]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon">
            <Shield size={20} />
          </div>
          <div>
            <div className="brand-title">TraceGuard</div>
            <div className="brand-subtitle">AI Support Agent Safety &amp; Observability</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="Dashboard sections">
          <button
            type="button"
            className={`nav-tab ${tab === "overview" ? "active" : ""}`}
            onClick={() => setTab("overview")}
          >
            <LayoutDashboard size={16} /> Overview
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === "traces" ? "active" : ""}`}
            onClick={() => setTab("traces")}
          >
            <ListTree size={16} /> Traces
          </button>
          <button
            type="button"
            className={`nav-tab ${tab === "evals" ? "active" : ""}`}
            onClick={() => setTab("evals")}
          >
            <FlaskConical size={16} /> Eval Runs
          </button>
        </nav>

        <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
          <button
            type="button"
            className="nav-tab"
            style={{ border: "1px solid var(--border-subtle)" }}
            onClick={() => void fetchAll(true)}
            disabled={loading || refreshing}
            title="Refresh telemetry"
          >
            <RefreshCw size={14} className={refreshing ? "spin" : ""} />
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>

          <div className={`mode-pill ${dataService.isMock ? "mock" : "live"}`}>
            <span>{dataService.isMock ? "MOCK DATA" : "LIVE RESULTS API"}</span>
          </div>
        </div>
      </header>

      <main className="main-content">
        {dataService.isMock && <MockBanner notice={metrics?.mock_notice} />}

        {error && (
          <div className="error-banner" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
            <span>{error}</span>
            <button type="button" className="nav-tab active" onClick={() => void fetchAll(true)}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="card empty-state">Loading TraceGuard telemetry...</div>
        ) : (
          <>
            {lastUpdated && (
              <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", textAlign: "right" }}>
                Last synced: {lastUpdated}
              </div>
            )}
            {tab === "overview" &&
              (metrics ? (
                <OverviewPage
                  metrics={metrics}
                  traces={traces}
                  evalRuns={evalRuns}
                  onNavigateTraces={() => setTab("traces")}
                />
              ) : (
                <div className="card empty-state">No metrics available yet.</div>
              ))}
            {tab === "traces" && <TracesPage traces={traces} />}
            {tab === "evals" && <EvalRunsPage evalRuns={evalRuns} evalResults={evalResults} />}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
