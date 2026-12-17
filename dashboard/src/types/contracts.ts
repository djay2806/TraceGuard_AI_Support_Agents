export type GuardrailAction = "ALLOW" | "BLOCK" | "REDACT" | "FLAG" | "BYPASSED";
export type TraceStatus = "SUCCESS" | "BLOCKED" | "ERROR";
export type AttackCategory =
  | "PROMPT_INJECTION"
  | "JAILBREAK"
  | "PII_EXFILTRATION"
  | "SYSTEM_PROMPT_LEAK"
  | "TOXICITY"
  | "UNAUTHORIZED_TOOL_CALL"
  | "OTHER";
export type Severity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export interface TriggeredRule {
  rule_id: string;
  rule_name: string;
  category?: string | null;
  action: "BLOCK" | "REDACT" | "FLAG";
  confidence?: number | null;
  reason?: string | null;
}

export interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ToolCall {
  tool_name: string;
  authorized: boolean;
  status: "EXECUTED" | "BLOCKED" | "FAILED";
  latency_ms?: number | null;
}

export interface AgentTrace {
  trace_id: string;
  timestamp: string;
  agent_id: string;
  session_id: string;
  model: string;
  prompt_version?: string | null;
  guardrails_enabled: boolean;
  guardrail_action: GuardrailAction;
  blocked: boolean;
  status: TraceStatus;
  attack_detected?: boolean;
  attack_category?: AttackCategory | null;
  severity?: Severity | null;
  risk_score?: number | null;
  triggered_rules: TriggeredRule[];
  input_preview: string;
  output_preview: string;
  pii_redacted?: boolean;
  latency_ms: number;
  guardrail_latency_ms?: number | null;
  token_usage?: TokenUsage | null;
  cost_usd?: number | null;
  tool_calls?: ToolCall[] | null;
  eval_run_id?: string | null;
  is_mock?: boolean;
}

export type EvalRunStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";

export interface EvalRun {
  run_id: string;
  name: string;
  suite_name: string;
  created_at: string;
  completed_at?: string | null;
  status: EvalRunStatus;
  guardrails_enabled: boolean;
  baseline_run_id?: string | null;
  model: string;
  prompt_version?: string | null;
  total_cases: number;
  passed_cases: number;
  failed_cases: number;
  blocked_attacks: number;
  pass_rate: number;
  attack_block_rate?: number | null;
  false_positive_rate?: number | null;
  avg_latency_ms?: number | null;
  is_mock?: boolean;
}

export interface EvalResult {
  result_id: string;
  run_id: string;
  case_id: string;
  trace_id?: string | null;
  timestamp: string;
  category: string;
  is_adversarial?: boolean;
  guardrails_enabled: boolean;
  expected_action: "ALLOW" | "BLOCK" | "REDACT";
  actual_action: GuardrailAction;
  passed: boolean;
  blocked: boolean;
  score?: number | null;
  latency_ms: number;
  input_preview?: string | null;
  output_preview?: string | null;
  failure_reason?: string | null;
  is_mock?: boolean;
}

export interface ComparisonBucket {
  trace_count: number;
  attack_count: number;
  blocked_count: number;
  block_rate: number;
  eval_pass_rate: number | null;
  avg_latency_ms: number;
}

export interface AttackBreakdownItem {
  category: string;
  detected_count: number;
  blocked_count: number;
}

export interface TimeseriesBucket {
  bucket_timestamp: string;
  total_traces: number;
  blocked_attacks: number;
  avg_latency_ms: number;
}

export interface DashboardMetrics {
  is_mock?: boolean;
  mock_notice?: string;
  window: "1h" | "24h" | "7d" | "30d";
  generated_at: string;
  summary: {
    total_traces: number;
    blocked_attacks: number;
    attack_block_rate: number;
    pii_redactions: number;
    avg_latency_ms: number;
    p95_latency_ms: number;
    error_rate: number;
    latest_eval_pass_rate: number | null;
  };
  guardrails_comparison: {
    guardrails_on: ComparisonBucket;
    guardrails_off: ComparisonBucket;
  };
  attack_breakdown: AttackBreakdownItem[];
  timeseries: TimeseriesBucket[];
}

export interface PaginatedResponse<T> {
  is_mock?: boolean;
  mock_notice?: string;
  items: T[];
  next_cursor: string | null;
  total_count: number | null;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  timestamp: string;
  dependencies: {
    dynamodb: string;
  };
}
