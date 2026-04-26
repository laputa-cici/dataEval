from __future__ import annotations

from dataclasses import asdict
from datetime import datetime, timezone
from typing import Any

from dataeval.core.models import DatasetManifest, EvaluationReport, OperatorResult
from dataeval.core.profiler import profile_dataset
from dataeval.core.scoring import risk_level, weighted_average
from dataeval.operators.basic import default_operators


DIMENSION_NAMES = {
    "documentation": "Documentation",
    "data_quality": "Data Quality",
    "model_application": "Model Application",
}


def evaluate_manifest(manifest: DatasetManifest, base_dir) -> EvaluationReport:
    profile = profile_dataset(manifest, base_dir)
    results = [operator.evaluate(manifest, profile) for operator in default_operators()]
    dimensions = _aggregate_dimensions(results)
    final_score = weighted_average([(item["score"], 1.0) for item in dimensions.values()])

    summary = {
        "final_score": final_score,
        "risk_level": risk_level(final_score),
        "high_quality_candidate": all(item["score"] >= 90 for item in dimensions.values()),
        "sample_count": profile["sample_count"],
        "operator_count": len(results),
    }

    return EvaluationReport(
        dataset={
            "dataset_id": manifest.dataset_id,
            "name": manifest.name,
            "dataset_type": manifest.dataset_type,
            "domain": manifest.domain,
        },
        summary=summary,
        dimensions=dimensions,
        indicators=[_indicator_item(result) for result in results],
        operator_results=[asdict(result) for result in results],
        generated_at=datetime.now(timezone.utc).isoformat(),
    )


def report_to_dict(report: EvaluationReport) -> dict[str, Any]:
    return asdict(report)


def _aggregate_dimensions(results: list[OperatorResult]) -> dict[str, Any]:
    grouped: dict[str, list[OperatorResult]] = {}
    for result in results:
        dimension = _dimension_for_metric(result.metric_id)
        grouped.setdefault(dimension, []).append(result)

    dimensions = {}
    for dimension, items in grouped.items():
        score = weighted_average([(item.score, 1.0) for item in items])
        dimensions[dimension] = {
            "name": DIMENSION_NAMES.get(dimension, dimension),
            "score": score,
            "risk_level": risk_level(score),
            "indicator_count": len(items),
        }
    return dimensions


def _dimension_for_metric(metric_id: str) -> str:
    if metric_id.startswith("DOC"):
        return "documentation"
    if metric_id.startswith("DQ"):
        return "data_quality"
    return "model_application"


def _indicator_item(result: OperatorResult) -> dict[str, Any]:
    return {
        "metric_id": result.metric_id,
        "metric_name": result.metric_name,
        "score": result.score,
        "risk_level": result.risk_level,
        "status": result.status,
        "evidence": result.evidence,
        "issue_count": len(result.sample_issues),
        "recommendations": result.recommendations,
    }
