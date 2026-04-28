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


class TextNoiseOperator(QualityOperator):
    operator_id = "DQ-012-OP-002"
    operator_name = "空白文本与异常短文本检查算子"
    metric_id = "DQ-012"
    metric_name = "内容干净性"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        text_fields = manifest.expectations.get("text_fields") or _infer_text_fields(profile.get("expected_fields", []))
        min_length = manifest.expectations.get("min_text_length", 2)
        rows = profile.get("rows_for_analysis", [])
        checked = 0
        issues = []
        for row_index, row in enumerate(rows, start=1):
            for field in text_fields:
                value = str(row.get(field, "")).strip()
                if not value:
                    continue
                checked += 1
                if len(value) < min_length:
                    issues.append({"row": row_index, "field": field, "value": value, "问题": "文本长度低于阈值"})
        noise_rate = len(issues) / checked if checked else 0
        score = rate_to_score(noise_rate, inverse=True)
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={"文本字段": text_fields, "检查文本数": checked, "异常短文本数": len(issues), "异常短文本率": noise_rate},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"异常短文本率为 {noise_rate:.2%}。"],
            sample_issues=issues[:20],
            confidence=0.75 if text_fields else 0.45,
            recommendations=["清理空白、乱码或过短文本样本，并按任务需要配置 min_text_length。"] if issues else [],
        )


def _infer_text_fields(fields: list[str]) -> list[str]:
    candidates = []
    for field in fields:
        lowered = field.lower()
        if any(token in lowered for token in ["description", "text", "content", "title"]) or any(
            token in field for token in ["描述", "内容", "文本", "标题"]
        ):
            candidates.append(field)
    return candidates
