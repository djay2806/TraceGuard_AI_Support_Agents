import tracesJson from "../../../mocks/data/traces.json";
import evalRunsJson from "../../../mocks/data/eval_runs.json";
import evalResultsJson from "../../../mocks/data/eval_results.json";
import metricsJson from "../../../mocks/data/metrics.json";
import type {
  AgentTrace,
  DashboardMetrics,
  EvalResult,
  EvalRun,
  PaginatedResponse,
} from "../types/contracts";

export const mockTracesResponse = tracesJson as PaginatedResponse<AgentTrace>;
export const mockEvalRunsResponse = evalRunsJson as PaginatedResponse<EvalRun>;
export const mockEvalResultsResponse = evalResultsJson as PaginatedResponse<EvalResult>;
export const mockMetricsResponse = metricsJson as DashboardMetrics;
