from __future__ import annotations

from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


DEFAULT_LABEL_KEYWORDS = {
    "拥堵": ["拥堵", "排队", "缓行", "拥挤"],
    "事故": ["事故", "追尾", "碰撞", "占用", "风险"],
    "施工": ["施工", "养护", "封闭", "限速"],
    "天气": ["天气", "能见度", "预警", "结冰", "雾", "雨", "雪"],
    "设备故障": ["设备", "故障", "信号", "传感器", "中断", "异常"],
}


class ContentConsistencyOperator(QualityOperator):
    operator_id = "DQ-010-OP-001"
    operator_name = "标签与文本描述一致性规则检查算子"
    metric_id = "DQ-010"
    metric_name = "内容一致性"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        label_field = manifest.labels.get("field")
        text_fields = manifest.expectations.get("text_fields") or _infer_text_fields(profile.get("expected_fields", []), label_field)
        keywords = manifest.expectations.get("label_keywords", DEFAULT_LABEL_KEYWORDS)
        checked = 0
        matched = 0
        issues = []

        for row_index, row in enumerate(profile.get("rows_for_analysis", []), start=1):
            label = str(row.get(label_field, "")).strip() if label_field else ""
            label_keywords = keywords.get(label, [label] if label else [])
            if not label or not label_keywords:
                continue
            checked += 1
            text = " ".join(str(row.get(field, "")) for field in text_fields)
            if any(keyword and keyword in text for keyword in label_keywords):
                matched += 1
            else:
                issues.append({"row": row_index, "标签": label, "检查字段": text_fields, "问题": "描述文本未命中该标签的关键词"})

        consistency_rate = matched / checked if checked else 0
        score = rate_to_score(consistency_rate)
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={"检查样本数": checked, "一致样本数": matched, "一致率": consistency_rate, "文本字段": text_fields},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"标签与文本描述规则一致率为 {consistency_rate:.2%}。"],
            sample_issues=issues[:20],
            confidence=0.65,
            recommendations=["补充 label_keywords 配置，或修正标签与描述不一致样本。"] if issues else [],
        )


def _infer_text_fields(fields: list[str], label_field: str | None) -> list[str]:
    candidates = []
    for field in fields:
        lowered = field.lower()
        if field == label_field:
            continue
        if any(token in lowered for token in ["description", "text", "content", "title"]) or any(
            token in field for token in ["描述", "内容", "文本", "标题"]
        ):
            candidates.append(field)
    return candidates
