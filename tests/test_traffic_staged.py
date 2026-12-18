from pathlib import Path
import unittest

from dataeval.core.evaluator import evaluate_manifest
from dataeval.core.manifest import load_manifest
from dataeval.operators.traffic import TRAFFIC_OPERATORS
from dataeval.operators.traffic_staged import STAGED_TRAFFIC_OPERATORS, peak_coverage, prediction_label_window
from dataeval.spec.traffic_domain_spec import TRAFFIC_DOMAIN_SPEC
from scripts.run_staged_traffic import build_report


MANIFEST = Path(__file__).resolve().parents[1] / "examples" / "traffic_staged" / "manifest.json"


class StagedTrafficTest(unittest.TestCase):
    def test_offline_sample_runs_all_eight_and_locates_issues(self):
        report = build_report(MANIFEST)
        self.assertEqual(report["stage"], "已开发未接入")
        self.assertEqual(report["traffic"]["executed"], 8)
        results = {item["config_key"]: item for item in report["traffic"]["results"]}
        self.assertEqual(
            {key: (item["checked"], item["issue_count"]) for key, item in results.items()},
            {
                "region_balance": (3, 2), "peak_coverage": (6, 2), "trajectory_rollback": (4, 1),
                "road_match_distance": (6, 1), "event_severity": (6, 1), "event_duration": (5, 2),
                "prediction_label_window": (6, 2), "cross_split_objects": (5, 1),
            },
        )
        self.assertEqual(results["trajectory_rollback"]["samples"][0]["时间差秒"], -300)
        road = results["road_match_distance"]["samples"][0]
        self.assertEqual((road["file"], road["record"]), ("observations.csv", 3))
        self.assertAlmostEqual(road["匹配距离米"], 333.59, delta=0.1)
        self.assertEqual(results["event_duration"]["details"]["进行中且无结束时间的事件"], 1)
        self.assertEqual(results["cross_split_objects"]["samples"][0]["位置"],
                         {"train": "observations.csv #1", "test": "observations.csv #3"})

    def test_catalog_status_and_normal_evaluator_are_separate(self):
        manifest, directory = load_manifest(MANIFEST)
        manifest.expectations["traffic"] = {"speed": {"field": "longitude", "max": 130}}
        normal = evaluate_manifest(manifest, directory)
        self.assertEqual([item["config_key"] for item in normal.traffic["results"]], ["speed"])

        operators = {
            item["id"]: item["status"]
            for dimension in TRAFFIC_DOMAIN_SPEC["dimensions"]
            for indicator in dimension["indicators"]
            for item in indicator["operators"]
        }
        self.assertEqual({key for key, status in operators.items() if status == "已开发未接入"},
                         set(STAGED_TRAFFIC_OPERATORS))
        self.assertEqual({key for key, status in operators.items() if status == "已实现"},
                         set(TRAFFIC_OPERATORS))

    def test_peak_coverage_counts_local_time_and_completely_missing_group(self):
        config = {
            "timestamp": "time", "group": "road", "targets": ["A", "B"],
            "periods": {"夜间": {"start": "22:00", "end": "06:00"}},
        }
        records = [
            ("points.csv", 1, {"road": "A", "time": "2026-01-08T14:00:00Z"}),
            ("points.csv", 2, {"road": "A", "time": "2026-01-08T22:00:00Z"}),
            ("points.csv", 3, {"road": "C", "time": "2026-01-09T00:00:00+08:00"}),
        ]
        result = peak_coverage(config, {"time", "road"}, records)
        self.assertEqual(result.details["分组时段观测数"], {"A": {"夜间": 1}, "B": {"夜间": 0}})
        self.assertEqual(result.details["非目标分组记录"], 1)
        self.assertEqual(result.samples[0]["分组"], "B")

    def test_window_reports_future_mismatch_even_when_history_is_invalid(self):
        config = {"label": "label", "anchor": "anchor", "history_start": "start",
                  "target": "target", "history_minutes": 30, "horizon_minutes": 15}
        row = {"label": "0", "anchor": "2026-01-08T07:00:00",
               "start": "2026-01-08", "target": "2026-01-08T07:30:00"}
        result = prediction_label_window(config, set(row), [("points.csv", 1, row)])
        self.assertEqual(result.samples[0]["明细"],
                         ["历史起止、基准或目标时间缺失或无效", "预测目标时间与配置窗口不符"])
        self.assertEqual(result.details["标签非空率"], 1)
