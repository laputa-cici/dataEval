from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import clamp_score, rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


class TimelinessOperator(QualityOperator):
    operator_id = "MA-015-OP-001"
    operator_name = "最新数据时间窗口检查算子"
    metric_id = "MA-015"
    metric_name = "内容时效性"
    dimension = "model_application"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        timestamp_max = profile.get("timestamp_max")
        max_age_days = manifest.expectations.get("max_age_days")
        if not timestamp_max or not max_age_days:
            score = 60.0
            evidence = ["未完整配置时间字段或最大允许数据年龄。"]
            issues = [{"问题": "缺少时效性配置"}]
            confidence = 0.5
        else:
            latest = datetime.fromisoformat(timestamp_max)
            age_days = (datetime.now(timezone.utc).replace(tzinfo=None) - latest).days
            score = rate_to_score(max(0.0, 1.0 - age_days / max_age_days))
            evidence = [f"最新样本时间为 {timestamp_max}；距今 {age_days} 天。"]
            issues = [] if age_days <= max_age_days else [{"最大允许天数": max_age_days, "实际距今天数": age_days}]
            confidence = 0.85
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={"最早时间": profile.get("timestamp_min"), "最新时间": timestamp_max, "最大允许天数": max_age_days},
            score=clamp_score(score),
            risk_level=risk_level(score),
            evidence=evidence,
            sample_issues=issues,
            confidence=confidence,
            recommendations=["更新过期数据，或补充时间字段元数据。"] if issues else [],
        )
