import { createDataService, DataServiceError, getDataServiceConfig } from "./apiClient";

/**
 * Unit tests for both VITE_USE_MOCK=true and VITE_USE_MOCK=false configurations.
 * Run with Vitest or Node test runner once Node.js is installed.
 */
export async function runDataServiceVerification(): Promise<void> {
  // 1. Verify VITE_USE_MOCK=true loads deterministic local mock JSON
  const mockCfg = getDataServiceConfig({ VITE_USE_MOCK: "true" });
  const mockSvc = createDataService(mockCfg);
  const mockBundle = await mockSvc.loadDashboardBundle();
  if (!mockBundle.isMock || mockBundle.traces.length < 20 || mockBundle.evalRuns.length < 2) {
    throw new Error("Mock configuration failed to load expected fixtures.");
  }

  // 2. Verify VITE_USE_MOCK=false requires VITE_RESULTS_API_URL
  const missingUrlCfg = getDataServiceConfig({ VITE_USE_MOCK: "false", VITE_RESULTS_API_URL: "" });
  const missingUrlSvc = createDataService(missingUrlCfg);
  let threwMissingUrl = false;
  try {
    await missingUrlSvc.getHealth();
  } catch (err) {
    threwMissingUrl = err instanceof DataServiceError && err.code === "MISSING_API_URL";
  }
  if (!threwMissingUrl) {
    throw new Error("Expected MISSING_API_URL error when VITE_RESULTS_API_URL is unset.");
  }

  // 3. Verify VITE_USE_MOCK=false fetches from VITE_RESULTS_API_URL and handles timeouts
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (!url.startsWith("https://api.traceguard.test/prod/health")) {
        throw new Error(`Unexpected URL: ${url}`);
      }
      return new Response(
        JSON.stringify({
          status: "ok",
          service: "traceguard-results-api",
          version: "1.0.0",
          timestamp: "2026-12-17T10:00:00.000Z",
          dependencies: { dynamodb: "ok" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const liveCfg = getDataServiceConfig({
      VITE_USE_MOCK: "false",
      VITE_RESULTS_API_URL: "https://api.traceguard.test/prod/",
      VITE_API_TIMEOUT_MS: "250",
    });
    const liveSvc = createDataService(liveCfg);
    const health = await liveSvc.getHealth();
    if (health.status !== "ok") {
      throw new Error("Live health check did not return ok.");
    }

    // Timeout test
    globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("Aborted", "AbortError"));
        });
      });
    }) as typeof fetch;

    let threwTimeout = false;
    try {
      await liveSvc.getMetrics("24h");
    } catch (err) {
      threwTimeout = err instanceof DataServiceError && err.code === "API_TIMEOUT";
    }
    if (!threwTimeout) {
      throw new Error("Expected API_TIMEOUT error when request exceeds timeoutMs.");
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
}
