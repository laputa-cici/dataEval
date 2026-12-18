import csv
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from dataeval.api.app import create_app
from dataeval.core.evaluator import evaluate_manifest
from dataeval.core.manifest import load_manifest
from dataeval.core.models import DatasetManifest
from dataeval.services.traffic_cases import CASE_DIR


class TrafficTest(unittest.TestCase):
    def run_case(self, name):
        manifest, base_dir = load_manifest(CASE_DIR / f"{name}.json")
        return evaluate_manifest(manifest, base_dir)

    def test_operation_and_corrected_case_use_the_same_rules(self):
        raw = self.run_case("operation")
        fixed = self.run_case("operation-fixed")
        self.assertEqual(raw.summary["已运行算子数"], 30)
        self.assertEqual(len(raw.indicators), 17)
        self.assertEqual([item["issue_count"] for item in raw.traffic["results"]], [1, 1, 2, 1])
        self.assertEqual(raw.traffic["results"][1]["samples"][0]["record"], 2)
        self.assertEqual(raw.traffic["results"][3]["samples"][0]["间隔分钟"], 45)
        self.assertEqual(fixed.traffic["executed"], 4)
        self.assertEqual(fixed.traffic["issue_count"], 0)

    def test_event_and_trip_cases_return_locatable_evidence(self):
        events = self.run_case("events").traffic["results"]
        self.assertEqual([item["issue_count"] for item in events], [1, 3])
        self.assertEqual(events[1]["details"]["缺失字段计数"], {"source": 1, "road_id": 1, "occurred_at": 1})
        trips = self.run_case("trips").traffic["results"]
        self.assertEqual([item["issue_count"] for item in trips], [2, 2, 1])
        self.assertEqual(trips[1]["samples"][0]["反推速度"], 270)
        self.assertEqual(trips[2]["samples"][0]["前序最晚"], "2025-05-20T09:00:00")

    def test_full_scan_keeps_file_and_record_and_separates_insufficient_data(self):
        manifest = DatasetManifest("test", "test", "CSV", "traffic", [{"path": "a.csv"}, {"path": "b.csv"}],
                                   expectations={"traffic": {"speed": {"field": "speed", "max": 130},
                                                              "continuity": {"group": "road", "timestamp": "date", "max_gap_minutes": 15}}})
        with tempfile.TemporaryDirectory() as tmp:
            directory = Path(tmp)
            for name, speeds in (("a.csv", [70] * 1001), ("b.csv", ["NaN", "inf", 120])):
                with (directory / name).open("w", newline="") as handle:
                    writer = csv.writer(handle)
                    writer.writerow(["speed", "road", "date"])
                    writer.writerows((speed, "x", "2025-01-01") for speed in speeds)
            report = evaluate_manifest(manifest, directory).traffic
        speed, continuity = report["results"]
        self.assertEqual(speed["checked"], 1004)
        self.assertEqual(speed["issue_count"], 2)
        self.assertEqual([(item["file"], item["record"]) for item in speed["samples"]], [("b.csv", 1), ("b.csv", 2)])
        self.assertEqual(continuity["status"], "数据不足")
        self.assertIsNone(continuity["issue_rate"])

    def test_case_endpoint_persists_report_with_traffic_evidence(self):
        with tempfile.TemporaryDirectory() as tmp, TestClient(create_app(Path(tmp) / "eval.db")) as client:
            self.assertEqual(client.post("/api/traffic-cases/unknown/evaluate").status_code, 404)
            response = client.post("/api/traffic-cases/operation/evaluate")
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["traffic"]["issue_count"], 5)
            cases = client.get("/api/traffic-cases").json()["items"]
            item = next(case for case in cases if case["id"] == "operation")
            report = client.get(f"/api/reports/{item['report_id']}").json()
            self.assertEqual(report["traffic"], response.json()["traffic"])
            profile = client.get("/api/datasets/traffic-operation-demo/scan-profile").json()["profile"]
            self.assertNotIn("traffic_records", profile)


if __name__ == "__main__":
    unittest.main()
