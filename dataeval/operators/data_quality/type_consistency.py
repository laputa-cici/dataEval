from __future__ import annotations

from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import rate_to_score, risk_level
from dataeval.operators.base import QualityOperator
from dataeval.operators.helpers import build_result


DEFAULT_DOMAIN_KEYWORDS = {
    "交通": ["交通", "高速", "路段", "车道", "收费站", "拥堵", "事故", "施工", "天气", "设备"],
    "浙江交通": ["浙江", "高速", "路段", "车道", "收费站", "拥堵", "事故", "施工", "天气", "设备"],
}


class TypeConsistencyOperator(QualityOperator):
    operator_id = "DQ-011-OP-001"
    operator_name = "领域关键词与数据集类型一致性检查算子"
    metric_id = "DQ-011"
    metric_name = "类型一致性"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        keywords = manifest.expectations.get("domain_keywords") or _keywords_for_domain(manifest.domain)
        rows = profile.get("rows_for_analysis", [])
        matched_rows = []
        issues = []
        for row_index, row in enumerate(rows, start=1):
            text = " ".join(str(value) for value in row.values() if value is not None)
            if any(keyword and keyword in text for keyword in keywords):
                matched_rows.append(row_index)
            else:
                issues.append({"row": row_index, "问题": "样本内容未命中领域关键词"})

        row_match_rate = len(matched_rows) / len(rows) if rows else 0
        type_has_domain = 1.0 if any(token in manifest.dataset_type for token in ["行业", "交通", "结构化", "专识"]) else 0.8
        score = rate_to_score((row_match_rate + type_has_domain) / 2)
        return build_result(
            operator_id=self.operator_id,
            operator_name=self.operator_name,
            metric_id=self.metric_id,
            status="已完成",
            raw_values={
                "数据集类型": manifest.dataset_type,
                "领域": manifest.domain,
                "领域关键词": keywords,
                "样本领域命中率": row_match_rate,
            },
            score=score,
            risk_level=risk_level(score),
            evidence=[f"样本领域关键词命中率为 {row_match_rate:.2%}。"],
            sample_issues=issues[:20],
            confidence=0.65 if keywords else 0.45,
            recommendations=["补充 domain_keywords 配置，或核查与领域不一致的样本。"] if issues else [],
        )


def _keywords_for_domain(domain: str) -> list[str]:
    if domain in DEFAULT_DOMAIN_KEYWORDS:
        return DEFAULT_DOMAIN_KEYWORDS[domain]
    for name, keywords in DEFAULT_DOMAIN_KEYWORDS.items():
        if name in domain or domain in name:
            return keywords
    return [part for part in domain.replace("/", " ").replace("-", " ").split() if part]
