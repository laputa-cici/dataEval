from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

from dataeval.core.models import DatasetManifest, OperatorResult
from dataeval.core.scoring import clamp_score, rate_to_score, risk_level
from dataeval.operators.base import QualityOperator


class DocumentationCompletenessOperator(QualityOperator):
    metric_id = "DOC-001"
    metric_name = "Documentation completeness checklist"
    dimension = "documentation"

    CHECKS = {
        "basic_info": ["sample_count", "dataset_size", "format", "file_structure", "access_channel", "support_contact"],
        "content_features": ["modality", "distribution", "label_statistics", "examples", "limitations"],
        "construction_process": ["source", "collection_method", "processing_flow", "annotation_rules", "version_control"],
        "application_instruction": ["license", "target_scenario", "evaluation_method", "benchmark_result", "application_case"],
    }

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        docs = manifest.documentation
        total = 0
        present = 0
        missing: list[str] = []
        for section, keys in self.CHECKS.items():
            section_data = docs.get(section, {})
            for key in keys:
                total += 1
                if section_data.get(key):
                    present += 1
                else:
                    missing.append(f"{section}.{key}")

        score = rate_to_score(present / total if total else 0)
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"present": present, "total": total, "missing": missing},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"{present}/{total} documentation checklist items are present."],
            sample_issues=[{"missing_item": item} for item in missing[:20]],
            confidence=0.85,
            recommendations=["Complete missing dataset documentation fields."] if missing else [],
        )


class FormatComplianceOperator(QualityOperator):
    metric_id = "DQ-005"
    metric_name = "Format compliance"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        files = profile["files"]
        readable = sum(1 for item in files if item.get("readable"))
        schema_fields = set(profile["expected_fields"])
        field_matches = 0
        for item in files:
            if schema_fields and schema_fields.issubset(set(item.get("fields", []))):
                field_matches += 1
        file_score = readable / len(files) if files else 0
        schema_score = field_matches / len(files) if files and schema_fields else file_score
        score = rate_to_score((file_score + schema_score) / 2)
        issues = [
            {"path": item["path"], "error": item.get("error", "Schema fields do not match.")}
            for item in files
            if not item.get("readable") or (schema_fields and not schema_fields.issubset(set(item.get("fields", []))))
        ]
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"readable_files": readable, "total_files": len(files), "schema_matched_files": field_matches},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"{readable}/{len(files)} files are readable.", f"{field_matches}/{len(files)} files match schema."],
            sample_issues=issues[:20],
            confidence=0.95,
            recommendations=["Fix unreadable files or align file fields with manifest schema."] if issues else [],
        )


class StructuralCompletenessOperator(QualityOperator):
    metric_id = "DQ-008"
    metric_name = "Structural completeness"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        sample_count = profile["sample_count"]
        required_fields = profile["required_fields"]
        total_required_cells = sample_count * len(required_fields)
        missing_required = sum(profile["missing_by_field"].get(field, 0) for field in required_fields)
        missing_rate = missing_required / total_required_cells if total_required_cells else 0
        score = rate_to_score(missing_rate, inverse=True)
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"missing_required": missing_required, "total_required_cells": total_required_cells, "missing_rate": missing_rate},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"Required-field missing rate is {missing_rate:.2%}."],
            sample_issues=profile["invalid_rows"],
            confidence=0.95,
            recommendations=["Fill required fields or adjust required-field rules."] if missing_required else [],
        )


class CleanlinessOperator(QualityOperator):
    metric_id = "DQ-012"
    metric_name = "Content cleanliness"
    dimension = "data_quality"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        duplicate_rate = profile["duplicate_rate"]
        score = rate_to_score(duplicate_rate, inverse=True)
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"duplicate_rows": profile["duplicate_rows"], "duplicate_rate": duplicate_rate},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"Duplicate row rate is {duplicate_rate:.2%}."],
            sample_issues=[],
            confidence=0.9,
            recommendations=["Deduplicate repeated samples."] if duplicate_rate > 0.02 else [],
        )


class DiversityOperator(QualityOperator):
    metric_id = "MA-013"
    metric_name = "Content diversity"
    dimension = "model_application"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        expected_labels = manifest.labels.get("classes", [])
        counts = profile["label_counts"]
        observed = len(counts)
        coverage = observed / len(expected_labels) if expected_labels else 0
        entropy_score = _normalized_entropy(list(counts.values()))
        score = rate_to_score((coverage + entropy_score) / 2 if expected_labels else entropy_score)
        missing = sorted(set(expected_labels) - set(counts))
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"label_counts": counts, "coverage": coverage, "entropy": entropy_score, "missing_classes": missing},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"Observed {observed}/{len(expected_labels)} expected classes.", f"Normalized label entropy is {entropy_score:.2%}."],
            sample_issues=[{"missing_class": item} for item in missing],
            confidence=0.85 if expected_labels else 0.55,
            recommendations=["Add samples for missing or underrepresented classes."] if missing else [],
        )


class ScaleCompletenessOperator(QualityOperator):
    metric_id = "MA-014"
    metric_name = "Scale completeness"
    dimension = "model_application"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        minimum = manifest.expectations.get("minimum_samples", 0)
        sample_count = profile["sample_count"]
        score = rate_to_score(min(sample_count / minimum, 1.0) if minimum else 1.0)
        issue = [] if sample_count >= minimum else [{"required": minimum, "actual": sample_count}]
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"sample_count": sample_count, "minimum_samples": minimum},
            score=score,
            risk_level=risk_level(score),
            evidence=[f"Dataset has {sample_count} samples; configured minimum is {minimum}."],
            sample_issues=issue,
            confidence=0.9,
            recommendations=["Increase dataset sample size for the target scenario."] if issue else [],
        )


class TimelinessOperator(QualityOperator):
    metric_id = "MA-015"
    metric_name = "Content timeliness"
    dimension = "model_application"

    def evaluate(self, manifest: DatasetManifest, profile: dict[str, Any]) -> OperatorResult:
        timestamp_max = profile.get("timestamp_max")
        max_age_days = manifest.expectations.get("max_age_days")
        if not timestamp_max or not max_age_days:
            score = 60.0
            evidence = ["Timestamp field or max_age_days is not fully configured."]
            issues = [{"issue": "missing_timeliness_configuration"}]
            confidence = 0.5
        else:
            latest = datetime.fromisoformat(timestamp_max)
            age_days = (datetime.now(timezone.utc).replace(tzinfo=None) - latest).days
            score = rate_to_score(max(0.0, 1.0 - age_days / max_age_days))
            evidence = [f"Latest timestamp is {timestamp_max}; age is {age_days} days."]
            issues = [] if age_days <= max_age_days else [{"max_age_days": max_age_days, "actual_age_days": age_days}]
            confidence = 0.85
        return OperatorResult(
            metric_id=self.metric_id,
            metric_name=self.metric_name,
            status="completed",
            raw_values={"timestamp_min": profile.get("timestamp_min"), "timestamp_max": timestamp_max, "max_age_days": max_age_days},
            score=clamp_score(score),
            risk_level=risk_level(score),
            evidence=evidence,
            sample_issues=issues,
            confidence=confidence,
            recommendations=["Update stale data or provide timestamp metadata."] if issues else [],
        )


def default_operators() -> list[QualityOperator]:
    return [
        DocumentationCompletenessOperator(),
        FormatComplianceOperator(),
        StructuralCompletenessOperator(),
        CleanlinessOperator(),
        DiversityOperator(),
        ScaleCompletenessOperator(),
        TimelinessOperator(),
    ]


def _normalized_entropy(values: list[int]) -> float:
    total = sum(values)
    if total <= 0 or len(values) <= 1:
        return 0.0
    entropy = 0.0
    for value in values:
        p = value / total
        entropy -= p * math.log(p)
    return entropy / math.log(len(values))
