"""Local unit tests for TraceGuard Results API using mock DynamoDB responses."""

from __future__ import annotations

import json
import sys
import unittest
from decimal import Decimal
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

import handler  # noqa: E402


class MockDynamoClient:
    def __init__(self, missing_tables: set[str] | None = None) -> None:
        self.missing_tables = missing_tables or set()

    def describe_table(self, TableName: str) -> dict[str, Any]:
        if TableName in self.missing_tables:
            raise handler.ClientError(
                {"Error": {"Code": "ResourceNotFoundException", "Message": f"Table {TableName} not found"}},
                "DescribeTable",
            )
        return {"Table": {"TableName": TableName, "TableStatus": "ACTIVE"}}


class MockDynamoMeta:
    def __init__(self, client: MockDynamoClient) -> None:
        self.client = client


class MockTable:
    def __init__(self, name: str, items: list[dict[str, Any]], missing_tables: set[str] | None = None) -> None:
        self.name = name
        self.items = items
        self.missing_tables = missing_tables or set()

    def scan(self, **kwargs: Any) -> dict[str, Any]:
        if self.name in self.missing_tables:
            raise handler.ClientError(
                {"Error": {"Code": "ResourceNotFoundException", "Message": f"Table {self.name} not found"}},
                "Scan",
            )
        limit = kwargs.get("Limit")
        start_key = kwargs.get("ExclusiveStartKey")
        start_idx = int(start_key["idx"]) if start_key else 0

        if limit is not None:
            page = self.items[start_idx : start_idx + limit]
            next_idx = start_idx + limit
            resp: dict[str, Any] = {"Items": page}
            if next_idx < len(self.items):
                resp["LastEvaluatedKey"] = {"idx": next_idx}
            return resp

        return {"Items": list(self.items)}


class MockDynamoResource:
    def __init__(self, tables_data: dict[str, list[dict[str, Any]]], missing_tables: set[str] | None = None) -> None:
        self.tables_data = tables_data
        self.missing_tables = missing_tables or set()
        self.meta = MockDynamoMeta(MockDynamoClient(self.missing_tables))

    def Table(self, name: str) -> MockTable:
        return MockTable(name, self.tables_data.get(name, []), self.missing_tables)


def load_fixture_items(filename: str) -> list[dict[str, Any]]:
    data_path = Path(__file__).resolve().parents[2] / "mocks" / "data" / filename
    return json.loads(data_path.read_text(encoding="utf-8"))["items"]


class ResultsApiTestCase(unittest.TestCase):
    def setUp(self) -> None:
        traces = load_fixture_items("traces.json")
        # Simulate DynamoDB Decimal type for numeric fields
        for t in traces:
            t["latency_ms"] = Decimal(str(t["latency_ms"]))
            if t.get("cost_usd") is not None:
                t["cost_usd"] = Decimal(str(t["cost_usd"]))

        self.ddb = MockDynamoResource(
            {
                "TraceGuardTraces": traces,
                "TraceGuardEvalRuns": load_fixture_items("eval_runs.json"),
                "TraceGuardEvalResults": load_fixture_items("eval_results.json"),
            }
        )

    def test_health_ok(self) -> None:
        resp = handler.lambda_handler({"rawPath": "/health", "requestContext": {"http": {"method": "GET"}}}, ddb=self.ddb)
        self.assertEqual(resp["statusCode"], 200)
        body = json.loads(resp["body"])
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["dependencies"]["dynamodb"], "ok")

    def test_health_missing_table_returns_503(self) -> None:
        broken_ddb = MockDynamoResource({}, missing_tables={"TraceGuardTraces"})
        resp = handler.lambda_handler(
            {"rawPath": "/health", "requestContext": {"http": {"method": "GET"}}},
            ddb=broken_ddb,
        )
        self.assertEqual(resp["statusCode"], 503)
        body = json.loads(resp["body"])
        self.assertEqual(body["error"]["code"], "DEPENDENCY_UNAVAILABLE")

    def test_traces_pagination_and_filter(self) -> None:
        page1 = handler.lambda_handler(
            {
                "rawPath": "/prod/traces",
                "queryStringParameters": {"limit": "10"},
                "requestContext": {"http": {"method": "GET"}},
            },
            ddb=self.ddb,
        )
        self.assertEqual(page1["statusCode"], 200)
        body1 = json.loads(page1["body"])
        self.assertEqual(len(body1["items"]), 10)
        self.assertIsNotNone(body1["next_cursor"])

        page2 = handler.lambda_handler(
            {
                "rawPath": "/traces",
                "queryStringParameters": {"limit": "10", "cursor": body1["next_cursor"]},
                "requestContext": {"http": {"method": "GET"}},
            },
            ddb=self.ddb,
        )
        body2 = json.loads(page2["body"])
        self.assertEqual(len(body2["items"]), 10)

        blocked_resp = handler.lambda_handler(
            {
                "rawPath": "/traces",
                "queryStringParameters": {"limit": "100", "blocked": "true"},
                "requestContext": {"http": {"method": "GET"}},
            },
            ddb=self.ddb,
        )
        blocked_body = json.loads(blocked_resp["body"])
        self.assertTrue(all(item["blocked"] is True for item in blocked_body["items"]))

    def test_eval_runs_and_results(self) -> None:
        runs_resp = handler.lambda_handler({"rawPath": "/eval-runs"}, ddb=self.ddb)
        self.assertEqual(runs_resp["statusCode"], 200)
        runs_body = json.loads(runs_resp["body"])
        self.assertEqual(len(runs_body["items"]), 4)

        run_id = runs_body["items"][0]["run_id"]
        res_resp = handler.lambda_handler(
            {"rawPath": "/eval-results", "queryStringParameters": {"run_id": run_id, "limit": "50"}},
            ddb=self.ddb,
        )
        self.assertEqual(res_resp["statusCode"], 200)
        res_body = json.loads(res_resp["body"])
        self.assertTrue(len(res_body["items"]) > 0)
        self.assertTrue(all(r["run_id"] == run_id for r in res_body["items"]))

    def test_metrics_aggregation(self) -> None:
        resp = handler.lambda_handler(
            {"rawPath": "/metrics", "queryStringParameters": {"window": "30d"}},
            ddb=self.ddb,
        )
        self.assertEqual(resp["statusCode"], 200)
        body = json.loads(resp["body"])
        self.assertEqual(body["window"], "30d")
        self.assertIn("guardrails_comparison", body)
        self.assertIn("guardrails_on", body["guardrails_comparison"])
        self.assertIn("guardrails_off", body["guardrails_comparison"])

    def test_invalid_query_params_return_400(self) -> None:
        resp = handler.lambda_handler(
            {"rawPath": "/traces", "queryStringParameters": {"limit": "999"}},
            ddb=self.ddb,
        )
        self.assertEqual(resp["statusCode"], 400)
        body = json.loads(resp["body"])
        self.assertEqual(body["error"]["code"], "INVALID_PARAMETER")

    def test_metrics_handles_naive_iso_timestamps(self) -> None:
        naive_ddb = MockDynamoResource(
            {
                "TraceGuardTraces": [
                    {
                        "trace_id": "trc_naive",
                        "timestamp": "2026-12-17T10:00:00",
                        "guardrails_enabled": True,
                        "blocked": False,
                        "status": "SUCCESS",
                        "latency_ms": Decimal("120"),
                    }
                ],
                "TraceGuardEvalRuns": [],
                "TraceGuardEvalResults": [],
            }
        )
        resp = handler.lambda_handler(
            {"rawPath": "/metrics", "queryStringParameters": {"window": "24h"}},
            ddb=naive_ddb,
        )
        self.assertEqual(resp["statusCode"], 200)


if __name__ == "__main__":
    unittest.main()
