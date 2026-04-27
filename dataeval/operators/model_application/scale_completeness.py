from __future__ import annotations

from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


class ScaleCompletenessOperator(QualityOperator):
    operator_id = "MA-014-OP-001"
    operator_name = "样本规模门槛检查算子"
    metric_id = "MA-014"
    metric_name = "规模完整性"
    dimension = "model_application"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        minimum = manifest.expectations.get("minimum_samples", 0)
        sample_count = profile["sample_count"]
        score = rate_to_score(min(sample_count / minimum, 1.0) if minimum else 1.0)
        issue = [] if sample_count >= minimum else [{"要求样本数": minimum, "实际样本数": sample_count}]
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={"实际样本数": sample_count, "最低样本数要求": minimum},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"数据集包含 {sample_count} 条样本；配置的最低要求为 {minimum} 条。"],
            sample_issues=issue,
            confidence=0.9,
            recommendations=["根据目标应用场景补充样本规模。"] if issue else [],
        )
