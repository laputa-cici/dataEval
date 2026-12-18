"""Prepare the first day of the published Guangzhou August speed CSV for dataEval."""
from __future__ import annotations

import argparse
import csv
import json
from datetime import datetime, timedelta
from pathlib import Path


def prepare(source: Path, out: Path) -> Path:
    out.mkdir(parents=True, exist_ok=True)
    result_path = out / "guangzhou-2016-08-01.csv"
    start = datetime(2016, 8, 1)
    with source.open(encoding="utf-8-sig", newline="") as raw, result_path.open("w", encoding="utf-8", newline="") as prepared:
        rows = csv.DictReader(raw)
        writer = csv.writer(prepared)
        writer.writerow(("road_id", "timestamp", "speed_kmh"))
        for row in rows:
            if row["day_id"] == "1":
                timestamp = start + timedelta(minutes=(int(row["time_id"]) - 1) * 10)
                writer.writerow((row["road_id"], timestamp.isoformat(), row["speed"]))
    manifest = {
        "dataset_id": "guangzhou-2016-08-01-traffic-pilot",
        "name": "广州道路速度公开数据｜8 月 1 日切片",
        "dataset_type": "结构化交通速度 CSV",
        "domain": "公开交通数据试跑",
        "files": [{"path": result_path.name, "format": "csv"}],
        "schema": {"fields": {key: {"type": kind, "required": True} for key, kind in (
            ("road_id", "string"), ("timestamp", "timestamp"), ("speed_kmh", "number"))}},
        "documentation": {"construction_process": {"source": "https://doi.org/10.5281/zenodo.1205229",
                                                   "processing_flow": "仅筛选 day_id=1，按原始时间桶索引换算时间戳"}},
        "expectations": {"timestamp_field": "timestamp", "traffic": {
            "coverage": {"field": "road_id", "targets": [str(index) for index in range(1, 215)]},
            "speed": {"field": "speed_kmh", "max": 130},
            "continuity": {"group": "road_id", "timestamp": "timestamp", "max_gap_minutes": 10},
        }},
    }
    path = out / "guangzhou-2016-08-01.json"
    path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="发布方 speeddata_Aug.csv 文件")
    parser.add_argument("out", type=Path, help="本地切片和 Manifest 写入目录")
    args = parser.parse_args()
    print(prepare(args.source, args.out))


if __name__ == "__main__":
    main()
