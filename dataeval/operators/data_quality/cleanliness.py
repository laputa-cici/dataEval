from __future__ import annotations

from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


class CleanlinessOperator(QualityOperator):
    operator_id = "DQ-012-OP-001"
    operator_name = "完全重复样本率检查算子"
    metric_id = "DQ-012"
    metric_name = "内容干净性"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        duplicate_rate = profile["duplicate_rate"]
        score = rate_to_score(duplicate_rate, inverse=True)
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={"重复样本数": profile["duplicate_rows"], "重复率": duplicate_rate},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"完全重复样本率为 {duplicate_rate:.2%}。"],
            sample_issues=[],
            confidence=0.9,
            recommendations=["对重复样本进行去重处理。"] if duplicate_rate > 0.02 else [],
        )
