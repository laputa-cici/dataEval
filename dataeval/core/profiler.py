from __future__ import annotations

import csv
import hashlib
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any

from dataeval.core.models import DatasetManifest


def profile_dataset(manifest: DatasetManifest, base_dir: Path) -> dict[str, Any]:
    rows: list[dict[str, str]] = []
    file_profiles: list[dict[str, Any]] = []

    for file_spec in manifest.files:
        rel_path = file_spec["path"]
        path = (base_dir / rel_path).resolve()
        fmt = file_spec.get("format", path.suffix.lstrip(".").lower())
        if fmt != "csv":
            file_profiles.append(
                {
                    "path": rel_path,
                    "format": fmt,
                    "readable": False,
                    "error": "Only CSV is supported in the MVP profiler.",
                }
            )
            continue

        try:
            with path.open("r", encoding=file_spec.get("encoding", "utf-8"), newline="") as f:
                reader = csv.DictReader(f)
                file_rows = [dict(row) for row in reader]
                rows.extend(file_rows)
                file_profiles.append(
                    {
                        "path": rel_path,
                        "format": fmt,
                        "readable": True,
                        "fields": reader.fieldnames or [],
                        "sample_count": len(file_rows),
                    }
                )
        except Exception as exc:  # pragma: no cover - defensive file diagnostics
            file_profiles.append(
                {
                    "path": rel_path,
                    "format": fmt,
                    "readable": False,
                    "error": str(exc),
                }
            )

    expected_fields = list(manifest.schema.get("fields", {}).keys())
    required_fields = [
        name for name, spec in manifest.schema.get("fields", {}).items() if spec.get("required", False)
    ]
    label_field = manifest.labels.get("field")
    timestamp_field = manifest.expectations.get("timestamp_field")

    missing_by_field: dict[str, int] = defaultdict(int)
    label_counts: Counter[str] = Counter()
    timestamp_values: list[str] = []
    duplicate_counter: Counter[str] = Counter()
    invalid_rows: list[dict[str, Any]] = []

    for idx, row in enumerate(rows, start=1):
        row_fingerprint = hashlib.sha256(
            "|".join(str(row.get(field, "")) for field in sorted(row)).encode("utf-8")
        ).hexdigest()
        duplicate_counter[row_fingerprint] += 1

        for field in expected_fields:
            value = row.get(field, "")
            if value is None or str(value).strip() == "":
                missing_by_field[field] += 1

        if label_field and row.get(label_field):
            label_counts[str(row[label_field]).strip()] += 1

        if timestamp_field and row.get(timestamp_field):
            timestamp_values.append(str(row[timestamp_field]).strip())

        if required_fields:
            missing_required = [
                field for field in required_fields if row.get(field) is None or str(row.get(field)).strip() == ""
            ]
            if missing_required:
                invalid_rows.append({"row": idx, "missing_required": missing_required})

    duplicate_rows = sum(count - 1 for count in duplicate_counter.values() if count > 1)
    parsed_timestamps = [_parse_date(value) for value in timestamp_values]
    parsed_timestamps = [value for value in parsed_timestamps if value is not None]

    return {
        "files": file_profiles,
        "sample_count": len(rows),
        "expected_fields": expected_fields,
        "required_fields": required_fields,
        "missing_by_field": dict(missing_by_field),
        "invalid_rows": invalid_rows[:50],
        "duplicate_rows": duplicate_rows,
        "duplicate_rate": duplicate_rows / len(rows) if rows else 0,
        "label_field": label_field,
        "label_counts": dict(label_counts),
        "timestamp_field": timestamp_field,
        "timestamp_count": len(timestamp_values),
        "timestamp_min": min(parsed_timestamps).isoformat() if parsed_timestamps else None,
        "timestamp_max": max(parsed_timestamps).isoformat() if parsed_timestamps else None,
        "rows_preview": rows[:20],
    }


def _parse_date(value: str) -> datetime | None:
    for fmt in ("%Y-%m-%d", "%Y-%m-%d %H:%M:%S", "%Y/%m/%d", "%Y/%m/%d %H:%M:%S"):
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    return None
