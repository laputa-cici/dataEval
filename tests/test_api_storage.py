import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from dataeval.api.app import create_app


class ApiStorageTest(unittest.TestCase):
    def test_evaluation_api_persists_platform_data(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            app = create_app(Path(tmpdir) / "dataeval-test.db")
            with TestClient(app) as client:
                response = client.post(
                    "/api/evaluations",
                    json={"manifest_path": "examples/sample_traffic_dataset/manifest.json"},
                )
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["dataset"]["名称"], "交通事件样例数据集")

                platform = client.get("/api/platform").json()
                self.assertEqual(len(platform["datasets"]), 1)
                self.assertEqual(len(platform["reports"]), 1)
                self.assertEqual(len(platform["tasks"]), 1)
                self.assertEqual(len(platform["operators"]), 30)
                self.assertEqual(platform["latest_report"]["summary"]["指标总数"], 17)
                self.assertIn("sample_preview", platform["datasets"][0])
                self.assertGreater(len(platform["datasets"][0]["sample_preview"]), 0)

    def test_evaluation_api_accepts_selected_operator_ids(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            app = create_app(Path(tmpdir) / "dataeval-test.db")
            with TestClient(app) as client:
                response = client.post(
                    "/api/evaluations",
                    json={
                        "manifest_path": "examples/sample_traffic_dataset/manifest.json",
                        "operator_ids": ["DOC-001-OP-001", "DQ-005-OP-001"],
                    },
                )
                self.assertEqual(response.status_code, 200)
                payload = response.json()
                self.assertEqual(payload["summary"]["已运行算子数"], 2)
                self.assertEqual(payload["summary"]["已选择算子数"], 2)

                platform = client.get("/api/platform").json()
                self.assertEqual(platform["tasks"][0]["message"], "已完成，实际运行 2 个算子")

    def test_latest_report_returns_404_before_evaluation(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            app = create_app(Path(tmpdir) / "empty.db")
            with TestClient(app) as client:
                platform = client.get("/api/platform").json()
                self.assertIsNone(platform["latest_report"])
                self.assertEqual(platform["datasets"], [])

                response = client.get("/api/reports/latest")
                self.assertEqual(response.status_code, 404)
                self.assertEqual(response.json()["detail"], "暂无评估报告")


if __name__ == "__main__":
    unittest.main()
