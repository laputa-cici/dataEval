from pathlib import Path


CASE_DIR = Path(__file__).resolve().parents[2] / "examples" / "traffic_cases"
TRAFFIC_CASES = {
    "operation": {"dataset_id": "traffic-operation-demo", "title": "高速运行监测", "stage": "问题样例",
                  "description": "核查路段缺测、速度和流量越界，以及相邻采样间的断档。"},
    "operation-fixed": {"dataset_id": "traffic-operation-fixed-demo", "title": "高速运行监测", "stage": "整改复评",
                        "description": "对补齐路段、修复数值和补采时间点后的样例，用同一套规则复评。"},
    "events": {"dataset_id": "traffic-incident-demo", "title": "交通事件台账", "stage": "行业场景",
               "description": "定位字典之外的类型，以及来源、路段和发生时间的缺失记录。"},
    "trips": {"dataset_id": "traffic-trip-demo", "title": "行程与训练切分", "stage": "行业场景",
              "description": "识别坐标越界、距离和时长矛盾，以及训练与验证时段交叉。"},
}
