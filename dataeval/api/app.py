from __future__ import annotations

from contextlib import contextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from dataeval.services.evaluation_service import evaluate_and_store, platform_payload, sync_operator_registry
from dataeval.storage import repository
from dataeval.storage.database import DEFAULT_DB_PATH, connect, initialize


class EvaluationRequest(BaseModel):
    manifest_path: str


def create_app(db_path: str | Path = DEFAULT_DB_PATH) -> FastAPI:
    app = FastAPI(title="dataEval 数据集质量评估平台", version="0.1.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @contextmanager
    def get_conn():
        conn = connect(db_path)
        try:
            initialize(conn)
            yield conn
        finally:
            conn.close()

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    @app.get("/api/platform")
    def platform():
        with get_conn() as conn:
            sync_operator_registry(conn)
            payload = platform_payload(conn)
        return payload

    @app.get("/api/datasets")
    def datasets():
        with get_conn() as conn:
            return {"items": repository.list_datasets(conn)}

    @app.get("/api/reports")
    def reports():
        with get_conn() as conn:
            return {"items": repository.list_reports(conn)}

    @app.get("/api/reports/latest")
    def latest_report():
        with get_conn() as conn:
            report = repository.latest_report(conn)
        if report is None:
            raise HTTPException(status_code=404, detail="暂无评估报告")
        return report

    @app.get("/api/reports/{report_id}")
    def report_detail(report_id: int):
        with get_conn() as conn:
            report = repository.get_report(conn, report_id)
        if report is None:
            raise HTTPException(status_code=404, detail="评估报告不存在")
        return report

    @app.get("/api/tasks")
    def tasks():
        with get_conn() as conn:
            return {"items": repository.list_tasks(conn)}

    @app.get("/api/operators")
    def operators():
        with get_conn() as conn:
            sync_operator_registry(conn)
            return {"items": repository.list_operators(conn)}

    @app.post("/api/evaluations")
    def run_evaluation(request: EvaluationRequest):
        manifest_path = Path(request.manifest_path)
        if not manifest_path.exists():
            raise HTTPException(status_code=400, detail="manifest_path 不存在")
        with get_conn() as conn:
            report = evaluate_and_store(conn, manifest_path)
        return report

    return app


app = create_app()
