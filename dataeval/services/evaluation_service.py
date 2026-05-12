from __future__ import annotations

from pathlib import Path
from typing import Any

from dataeval.core.evaluator import evaluate_manifest, report_to_dict
from dataeval.core.manifest import load_manifest
from dataeval.operators.registry import default_operators
from dataeval.spec.quality_spec import DIMENSIONS, get_indicator
from dataeval.storage import repository


def evaluate_and_store(conn, manifest_path: str | Path, operator_ids: list[str] | None = None) -> dict[str, Any]:
    manifest, base_dir = load_manifest(manifest_path)
    repository.upsert_dataset(
        conn,
        dataset_id=manifest.dataset_id,
        name=manifest.name,
        dataset_type=manifest.dataset_type,
        domain=manifest.domain,
        manifest_path=str(Path(manifest_path)),
    )
    selected_count = len(operator_ids) if operator_ids else len(default_operators())
    task_id = repository.create_task(conn, manifest.dataset_id, message=f"计划执行 {selected_count} 个算子")
    try:
        report = evaluate_manifest(manifest, base_dir, operator_ids=operator_ids)
        report_dict = report_to_dict(report)
        report_id = repository.save_report(conn, dataset_id=manifest.dataset_id, report=report_dict)
        repository.finish_task(
            conn,
            task_id=task_id,
            status="已完成",
            report_id=report_id,
            message=f"已完成，实际运行 {report_dict['summary']['已运行算子数']} 个算子",
        )
        sync_operator_registry(conn)
        return report_dict
    except Exception as exc:
        repository.finish_task(conn, task_id=task_id, status="失败", message=str(exc))
        raise


def sync_operator_registry(conn) -> None:
    operators = []
    for operator in default_operators():
        indicator = get_indicator(operator.metric_id)
        dimension = DIMENSIONS[indicator.dimension_id]
        operators.append(
            {
                "id": operator.operator_id,
                "name": operator.operator_name,
                "dimension_id": dimension.id,
                "dimension_name": dimension.name,
                "indicator_id": indicator.id,
                "indicator_name": indicator.name,
                "status": "已接入",
                "source": "code",
            }
        )
    repository.replace_operators(conn, operators)


def platform_payload(conn) -> dict[str, Any]:
    latest = repository.latest_report(conn)
    datasets = repository.list_datasets(conn)
    reports = repository.list_reports(conn)
    tasks = repository.list_tasks(conn)
    operators = repository.list_operators(conn)
    return {
        "latest_report": latest,
        "datasets": datasets,
        "reports": reports,
        "tasks": tasks,
        "operators": operators,
    }
