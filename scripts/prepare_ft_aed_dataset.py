from __future__ import annotations

import csv
import json
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen


DATASET_ID = "ft-aed-nashville-2023-10-16"
RAW_DIR = Path("runtime/datasets/ft_aed/raw")
PROCESSED_DIR = Path("runtime/datasets/ft_aed/processed")
RAW_CSV_PATH = RAW_DIR / "nashville_freeway_anomaly.csv"
SLICE_CSV_PATH = PROCESSED_DIR / f"{DATASET_ID}.csv"
MANIFEST_PATH = PROCESSED_DIR / f"{DATASET_ID}.manifest.json"
SUMMARY_PATH = PROCESSED_DIR / f"{DATASET_ID}.summary.json"
TARGET_DAY = "2023-10-16"
LFS_BATCH_URL = "https://github.com/acoursey3/freeway-anomaly-data.git/info/lfs/objects/batch"
RAW_FILE_OID = "9bde51bd3e57ebffec6145b16f6b3ea724394a748f1d8483c9485e8a6ab42490"
RAW_FILE_SIZE = 123234268


def ensure_directories() -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)


def ensure_raw_csv() -> None:
    if RAW_CSV_PATH.exists() and RAW_CSV_PATH.stat().st_size == RAW_FILE_SIZE:
        return

    payload = json.dumps(
        {
            "operation": "download",
            "transfers": ["basic"],
            "objects": [{"oid": RAW_FILE_OID, "size": RAW_FILE_SIZE}],
        }
    ).encode("utf-8")
    request = Request(
        LFS_BATCH_URL,
        data=payload,
        headers={
            "Accept": "application/vnd.git-lfs+json",
            "Content-Type": "application/vnd.git-lfs+json",
        },
    )
    with urlopen(request, timeout=30) as response:
        href = json.loads(response.read().decode("utf-8"))["objects"][0]["actions"]["download"]["href"]

    with urlopen(href, timeout=60) as response, RAW_CSV_PATH.open("wb") as output:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            output.write(chunk)


def prepare_slice() -> dict[str, object]:
    label_counts: defaultdict[str, int] = defaultdict(int)
    rows = 0
    time_values: list[int] = []
    milemarkers: set[str] = set()

    with RAW_CSV_PATH.open("r", encoding="utf-8", newline="") as source, SLICE_CSV_PATH.open(
        "w", encoding="utf-8", newline=""
    ) as target:
        reader = csv.DictReader(source)
        fieldnames = reader.fieldnames or []
        writer = csv.DictWriter(target, fieldnames=fieldnames)
        writer.writeheader()

        for row in reader:
            current_day = datetime.fromtimestamp(int(float(row["unix_time"])), tz=timezone.utc).strftime("%Y-%m-%d")
            if current_day != TARGET_DAY:
                continue
            writer.writerow(row)
            rows += 1
            label = "crash" if row["crash_record"] == "1" else "human_anomaly" if row["human_label"] == "1" else "normal"
            label_counts[label] += 1
            time_values.append(int(float(row["unix_time"])))
            milemarkers.add(row["milemarker"])

    start_time = datetime.fromtimestamp(min(time_values), tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S") if time_values else ""
    end_time = datetime.fromtimestamp(max(time_values), tz=timezone.utc).strftime("%Y-%m-%d %H:%M:%S") if time_values else ""

    summary = {
        "dataset_id": DATASET_ID,
        "target_day": TARGET_DAY,
        "sample_count": rows,
        "milemarker_count": len(milemarkers),
        "label_counts": dict(label_counts),
        "start_time": start_time,
        "end_time": end_time,
    }
    SUMMARY_PATH.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    return summary


def write_manifest(summary: dict[str, object]) -> None:
    manifest = {
        "dataset_id": DATASET_ID,
        "name": "FT-AED 纳什维尔高速异常事件检测数据集（2023-10-16 工作日切片）",
        "dataset_type": "结构化高速交通异常检测数据集",
        "domain": "高速公路运营 / 异常事件检测",
        "files": [
            {
                "path": SLICE_CSV_PATH.name,
                "format": "csv",
                "encoding": "utf-8",
            }
        ],
        "schema": {
            "fields": {
                "day": {"type": "integer", "required": True},
                "unix_time": {"type": "integer", "required": True},
                "milemarker": {"type": "number", "required": True},
                "lane1_speed": {"type": "number", "required": True},
                "lane1_volume": {"type": "number", "required": True},
                "lane1_occ": {"type": "number", "required": True},
                "lane2_speed": {"type": "number", "required": True},
                "lane2_volume": {"type": "number", "required": True},
                "lane2_occ": {"type": "number", "required": True},
                "lane3_speed": {"type": "number", "required": True},
                "lane3_volume": {"type": "number", "required": True},
                "lane3_occ": {"type": "number", "required": True},
                "lane4_speed": {"type": "number", "required": True},
                "lane4_volume": {"type": "number", "required": True},
                "lane4_occ": {"type": "number", "required": True},
                "human_label": {"type": "integer", "required": True},
                "crash_record": {"type": "integer", "required": True},
            }
        },
        "labels": {
            "field": "crash_record",
            "classes": ["0", "1"],
        },
        "expectations": {
            "minimum_samples": 40000,
            "timestamp_field": "event_time",
            "minimum_time_span_days": 1,
            "max_age_days": 1200,
            "minimum_class_balance_ratio": 0.001,
            "annotation_key_fields": ["crash_record", "human_label", "milemarker", "unix_time"],
            "min_average_text_tokens": 1,
            "max_average_text_tokens": 24,
            "text_fields": ["event_time", "event_desc"],
            "domain_keywords": ["freeway", "highway", "interstate", "milemarker", "lane", "speed", "volume", "occupancy", "crash"],
            "label_keywords": {
                "0": ["normal", "no crash", "routine traffic"],
                "1": ["crash", "incident", "anomaly"],
            },
        },
        "documentation": {
            "basic_info": {
                "sample_count": f"{summary['sample_count']} 条 30 秒粒度记录（单工作日切片）",
                "dataset_size": "约 1 个工作日、47,040 条结构化记录",
                "format": "CSV",
                "file_structure": "单文件，按 milemarker 展开 4 个车道速度/流量/占有率字段",
                "access_channel": "原始数据来源于 GitHub 开源仓库，经脚本切片生成本地评估文件",
                "support_contact": "Vanderbilt University FT-AED 仓库维护者 / dataEval 项目维护者",
            },
            "content_features": {
                "modality": "结构化交通流与异常标签数据",
                "distribution": f"覆盖 {summary['milemarker_count']} 个 milemarker，标签分布为 {summary['label_counts']}",
                "label_statistics": "crash_record 为官方事故记录标签，human_label 为人工异常补充标签",
                "examples": "每行包含时间、milemarker 与 4 个车道的速度/流量/占有率指标",
                "limitations": "当前评估版本采用单工作日切片，未纳入作者提供的全年补充月份数据",
            },
            "construction_process": {
                "source": "Vanderbilt University 发布的 FT-AED 开源数据集",
                "collection_method": "基于 I-24 高速雷达检测系统采集，按 30 秒聚合",
                "processing_flow": "下载原始月度 CSV 后，按单工作日 UTC 日期切片生成评估子集",
                "annotation_rules": "保留原始 crash_record 与 human_label 字段，用于异常事件检测任务",
                "version_control": "下载脚本和 manifest 均纳入 dataEval 仓库管理",
            },
            "application_instruction": {
                "license": "BSD 3-Clause",
                "target_scenario": "高速公路异常事件检测、事故预警、交通运营分析",
                "evaluation_method": "dataEval MVP 自动化检测算子 + 结构化数据代理评估",
                "benchmark_result": "本次由 dataEval 生成基础质量评估报告",
                "application_case": "真实开源交通数据集接入验证与评估引擎演示",
            },
        },
    }

    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


def main() -> None:
    ensure_directories()
    ensure_raw_csv()
    summary = prepare_slice()
    write_manifest(summary)
    print(f"原始数据已准备：{RAW_CSV_PATH}")
    print(f"切片数据已生成：{SLICE_CSV_PATH}")
    print(f"manifest 已生成：{MANIFEST_PATH}")


if __name__ == "__main__":
    main()
