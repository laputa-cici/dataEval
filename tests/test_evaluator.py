import unittest

from dataeval.core.evaluator import evaluate_manifest
from dataeval.core.manifest import load_manifest


class EvaluatorTest(unittest.TestCase):
    def test_demo_evaluation_generates_scores(self):
        manifest, base_dir = load_manifest("examples/sample_traffic_dataset/manifest.json")
        report = evaluate_manifest(manifest, base_dir)

        self.assertEqual(report.summary["operator_count"], 7)
        self.assertEqual(report.summary["sample_count"], 12)
        self.assertGreaterEqual(report.summary["final_score"], 0)
        self.assertLessEqual(report.summary["final_score"], 100)
        self.assertEqual(set(report.dimensions), {"documentation", "data_quality", "model_application"})


if __name__ == "__main__":
    unittest.main()
