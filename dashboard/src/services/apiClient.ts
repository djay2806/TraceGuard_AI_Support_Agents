import {
  mockEvalResultsResponse,
  mockEvalRunsResponse,
  mockMetricsResponse,
  mockTracesResponse,
} from "../mocks/mockData";
import type {
  AgentTrace,
  DashboardMetrics,
  EvalResult,
  EvalRun,
  HealthResponse,
  PaginatedResponse,
} from "../types/contracts";

export interface DataServiceConfig {
  useMock: boolean;
  resultsApiUrl: string;
  timeoutMs: number;
}

export class DataServiceError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(message: string, code = "DATA_SERVICE_ERROR", status?: number) {
    super(message);
    this.name = "DataServiceError";
    this.code = code;
    this.status = status;
  }
}

export function getDataServiceConfig(env: Record<string, string | undefined> = import.meta.env): DataServiceConfig {
  const useMock = (env.VITE_USE_MOCK ?? "true").toLowerCase() !== "false";
  const resultsApiUrl = (env.VITE_RESULTS_API_URL ?? "").trim().replace(/\/+$/, "");
  const parsedTimeout = Number(env.VITE_API_TIMEOUT_MS ?? 8000);
  const timeoutMs = Number.isFinite(parsedTimeout) && parsedTimeout > 0 ? parsedTimeout : 8000;
  return { useMock, resultsApiUrl, timeoutMs };
}

export const USE_MOCK = getDataServiceConfig().useMock;

export interface TraceQueryParams {
  limit?: number;
  guardrails_enabled?: boolean;
  blocked?: boolean;
  status?: string;
  attack_category?: string;
}

export interface EvalRunQueryParams {
  limit?: number;
  guardrails_enabled?: boolean;
  status?: string;
}

export interface EvalResultQueryParams {
  run_id?: string;
  limit?: number;
  passed?: boolean;
  category?: string;
}

async function fetchWithTimeout<T>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
  config: DataServiceConfig = getDataServiceConfig()
): Promise<T> {
  if (!config.resultsApiUrl) {
    throw new DataServiceError(
      "VITE_RESULTS_API_URL is not configured while VITE_USE_MOCK=false.",
      "MISSING_API_URL"
    );
  }

  const url = new URL(`${config.resultsApiUrl}${path}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!response.ok) {
      let message = `Results API returned HTTP ${response.status}`;
      let code = "API_HTTP_ERROR";
      try {
        const errBody = (await response.json()) as { error?: { code?: string; message?: string } };
        if (errBody?.error?.message) message = errBody.error.message;
        if (errBody?.error?.code) code = errBody.error.code;
      } catch {
        // Keep default HTTP message if error body is not JSON
      }
      throw new DataServiceError(message, code, response.status);
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof DataServiceError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new DataServiceError(
        `Request to ${path} timed out after ${config.timeoutMs} ms.`,
        "API_TIMEOUT"
      );
    }
    throw new DataServiceError(
      err instanceof Error ? err.message : "Network request to Results API failed.",
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface DashboardBundle {
  isMock: boolean;
  metrics: DashboardMetrics;
  traces: AgentTrace[];
  evalRuns: EvalRun[];
  evalResults: EvalResult[];
}

export function createDataService(configOverride?: DataServiceConfig) {
  const cfg = configOverride ?? getDataServiceConfig();

  return {
    isMock: cfg.useMock,

    async getHealth(): Promise<HealthResponse> {
      if (cfg.useMock) {
        return {
          status: "ok",
          service: "traceguard-mock-layer",
          version: "1.0.0",
          timestamp: mockMetricsResponse.generated_at,
          dependencies: { dynamodb: "mocked" },
        };
      }
      return fetchWithTimeout<HealthResponse>("/health", undefined, cfg);
    },

    async getMetrics(window: "1h" | "24h" | "7d" | "30d" = "24h"): Promise<DashboardMetrics> {
      if (cfg.useMock) {
        return { ...mockMetricsResponse, window };
      }
      return fetchWithTimeout<DashboardMetrics>("/metrics", { window }, cfg);
    },

    async getTraces(params: TraceQueryParams = {}): Promise<PaginatedResponse<AgentTrace>> {
      if (cfg.useMock) {
        const filtered = mockTracesResponse.items.filter((t) => {
          if (params.guardrails_enabled !== undefined && t.guardrails_enabled !== params.guardrails_enabled) {
            return false;
          }
          if (params.blocked !== undefined && t.blocked !== params.blocked) return false;
          if (params.status && t.status !== params.status) return false;
          if (params.attack_category && t.attack_category !== params.attack_category) return false;
          return true;
        });
        const items = params.limit ? filtered.slice(0, params.limit) : filtered;
        return { ...mockTracesResponse, items, total_count: filtered.length };
      }
      return fetchWithTimeout<PaginatedResponse<AgentTrace>>(
        "/traces",
        {
          limit: params.limit,
          guardrails_enabled: params.guardrails_enabled,
          blocked: params.blocked,
          status: params.status,
          attack_category: params.attack_category,
        },
        cfg
      );
    },

    async getEvalRuns(params: EvalRunQueryParams = {}): Promise<PaginatedResponse<EvalRun>> {
      if (cfg.useMock) {
        const filtered = mockEvalRunsResponse.items.filter((r) => {
          if (params.guardrails_enabled !== undefined && r.guardrails_enabled !== params.guardrails_enabled) {
            return false;
          }
          if (params.status && r.status !== params.status) return false;
          return true;
        });
        return { ...mockEvalRunsResponse, items: filtered, total_count: filtered.length };
      }
      return fetchWithTimeout<PaginatedResponse<EvalRun>>(
        "/eval-runs",
        {
          limit: params.limit,
          guardrails_enabled: params.guardrails_enabled,
          status: params.status,
        },
        cfg
      );
    },

    async getEvalResults(params: EvalResultQueryParams = {}): Promise<PaginatedResponse<EvalResult>> {
      if (cfg.useMock) {
        const filtered = mockEvalResultsResponse.items.filter((res) => {
          if (params.run_id && res.run_id !== params.run_id) return false;
          if (params.passed !== undefined && res.passed !== params.passed) return false;
          if (params.category && res.category !== params.category) return false;
          return true;
        });
        const items = params.limit ? filtered.slice(0, params.limit) : filtered;
        return { ...mockEvalResultsResponse, items, total_count: filtered.length };
      }
      return fetchWithTimeout<PaginatedResponse<EvalResult>>(
        "/eval-results",
        {
          run_id: params.run_id,
          limit: params.limit,
          passed: params.passed,
          category: params.category,
        },
        cfg
      );
    },

    async loadDashboardBundle(): Promise<DashboardBundle> {
      const [metrics, tracesRes, runsRes, resultsRes] = await Promise.all([
        this.getMetrics("24h"),
        this.getTraces({ limit: 100 }),
        this.getEvalRuns({ limit: 50 }),
        this.getEvalResults({ limit: 100 }),
      ]);
      return {
        isMock: cfg.useMock,
        metrics,
        traces: tracesRes.items,
        evalRuns: runsRes.items,
        evalResults: resultsRes.items,
      };
    },
  };
}

export const dataService = createDataService();
