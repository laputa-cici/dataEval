from __future__ import annotations

from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


class StructuralCompletenessOperator(QualityOperator):
    operator_id = "DQ-008-OP-001"
    operator_name = "必填字段缺失率检查算子"
    metric_id = "DQ-008"
    metric_name = "结构完整性"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        sample_count = profile["sample_count"]
        required_fields = profile["required_fields"]
        total_required_cells = sample_count * len(required_fields)
        missing_required = sum(profile["missing_by_field"].get(field, 0) for field in required_fields)
        missing_rate = missing_required / total_required_cells if total_required_cells else 0
        score = rate_to_score(missing_rate, inverse=True)
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={"必填缺失单元格数": missing_required, "必填单元格总数": total_required_cells, "缺失率": missing_rate},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"必填字段缺失率为 {missing_rate:.2%}。"],
            sample_issues=profile["invalid_rows"],
            confidence=0.95,
            recommendations=["补齐必填字段，或调整清单中的必填字段规则。"] if missing_required else [],
        )
