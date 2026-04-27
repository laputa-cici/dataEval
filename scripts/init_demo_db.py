from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from dataeval.services.evaluation_service import evaluate_and_store
from dataeval.storage.database import connect, initialize


def main() -> None:
    conn = connect()
    try:
        initialize(conn)
        report = evaluate_and_store(conn, "examples/sample_traffic_dataset/manifest.json")
    finally:
        conn.close()
    print(f"示例数据库已初始化，最近报告：{report['dataset']['名称']} / {report['summary']['总评分']} 分")


if __name__ == "__main__":
    main()
