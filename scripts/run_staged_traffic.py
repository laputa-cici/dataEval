"""按清单独立运行已完成未接入的交通算子。"""

import argparse
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from dataeval.core.manifest import load_manifest
from dataeval.core.profiler import profile_dataset
from dataeval.operators.traffic_staged import (
    STAGED_TRAFFIC_OPERATORS, STAGED_TRAFFIC_STATUS, evaluate_staged_traffic,
)


def build_report(manifest_path):
    manifest, base_dir = load_manifest(manifest_path)
    settings = manifest.expectations.get("traffic_staged")
    if not isinstance(settings, dict) or not settings:
        raise ValueError("请在清单的 expectations.traffic_staged 中配置至少一个离线算子")
    known_keys = {item[0] for item in STAGED_TRAFFIC_OPERATORS.values()}
    if unknown := set(settings) - known_keys:
        raise ValueError(f"未识别的离线算子：{', '.join(sorted(unknown))}")
    distance = settings.get("road_match_distance")
    if isinstance(distance, dict) and "road_network_file" in distance:
        if "road_network" in distance:
            raise ValueError("road_network 和 road_network_file 只需配置其一")
        path = distance["road_network_file"]
        if not isinstance(path, str) or not path.strip():
            raise ValueError("road_network_file 须为数据集目录内的相对路径")
        candidate = (base_dir / path).resolve()
        if Path(path).is_absolute() or not candidate.is_relative_to(base_dir):
            raise ValueError("road_network_file 须为数据集目录内的相对路径")
        network = json.loads(candidate.read_text(encoding="utf-8-sig"))
        settings = {**settings, "road_match_distance": {**distance, "road_network": network}}
    profile = profile_dataset(manifest, base_dir, include_traffic_records=True)
    report = evaluate_staged_traffic(settings, profile)
    return {"dataset_id": manifest.dataset_id, "dataset_name": manifest.name,
            "stage": STAGED_TRAFFIC_STATUS, "traffic": report}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path, help="数据集清单路径")
    parser.add_argument("-o", "--output", type=Path, help="离线报告路径，默认输出到终端")
    args = parser.parse_args()
    try:
        report = json.dumps(build_report(args.manifest), ensure_ascii=False, indent=2, allow_nan=False)
        if args.output:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(report + "\n", encoding="utf-8")
            print(f"离线报告已写入：{args.output}")
        else:
            print(report)
    except (ValueError, OSError) as exc:
        parser.exit(1, f"离线评估失败：{exc}\n")


if __name__ == "__main__":
    main()
