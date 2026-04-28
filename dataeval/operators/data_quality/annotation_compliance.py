from __future__ import annotations

from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


class AnnotationComplianceOperator(QualityOperator):
    operator_id = "DQ-007-OP-001"
    operator_name = "标签覆盖率与枚举值规范检查算子"
    metric_id = "DQ-007"
    metric_name = "标注规范性"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        label_field = profile.get("label_field")
        sample_count = profile.get("sample_count", 0)
        label_counts = profile.get("label_counts", {})
        invalid_labels = profile.get("invalid_labels", [])
        labeled_count = sum(label_counts.values())
        coverage = labeled_count / sample_count if sample_count else 0
        valid_rate = 1.0 - (len(invalid_labels) / labeled_count if labeled_count else 0)
        score = rate_to_score((coverage + valid_rate) / 2 if label_field else 0)
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={
                "标签字段": label_field,
                "已标注样本数": labeled_count,
                "样本总数": sample_count,
                "标注覆盖率": coverage,
                "非法标签数": len(invalid_labels),
                "标签规范率": valid_rate,
            },
            score=score,
            risk_level=risk_level(score),
            evidence=[f"标签覆盖率为 {coverage:.2%}；标签枚举值规范率为 {valid_rate:.2%}。"],
            sample_issues=invalid_labels[:20],
            confidence=0.85 if label_field else 0.45,
            recommendations=["补齐缺失标签，并让标签值与 manifest.labels.classes 保持一致。"]
            if coverage < 0.98 or invalid_labels
            else [],
        )
