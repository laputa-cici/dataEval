from __future__ import annotations

from collections import Counter, defaultdict
from math import isfinite

from dataeval.core.profiler import parse_timestamp


class Findings:
    def __init__(self, basis):
        self.basis = basis
        self.checked = 0
        self.issue_count = 0
        self.samples = []
        self.details = {}

    def add(self, record=None, reason=None, **evidence):
        self.checked += 1
        if reason:
            self.issue_count += 1
            if len(self.samples) < 20:
                sample = {"reason": reason, **evidence}
                if record:
                    sample.update(file=record[0], record=record[1])
                self.samples.append(sample)


def field(config, key):
    name = config.get(key)
    if not isinstance(name, str) or not name.strip():
        raise ValueError(f"请填写字段映射 {key}")
    return name.strip()


def value(record, column):
    return str(record[2].get(column) or "").strip()


def number(raw):
    try:
        parsed = float(raw)
        return parsed if isfinite(parsed) else None
    except (ValueError, TypeError, OverflowError):
        return None


def limit(config, key, minimum=0):
    amount = number(config.get(key))
    if amount is None or amount < minimum:
        raise ValueError(f"{key} 必须是大于或等于 {minimum} 的有限数值")
    return amount


def options(config, key):
    items = config.get(key)
    if not isinstance(items, list) or not items or any(not isinstance(item, str) or not item.strip() for item in items):
        raise ValueError(f"{key} 必须是非空字符串列表")
    return list(dict.fromkeys(item.strip() for item in items))


def require_columns(columns, *names):
    missing = set(names) - columns
    if missing:
        raise ValueError(f"CSV 缺少字段：{', '.join(sorted(missing))}")


def coverage(config, columns, records):
    column = field(config, "field")
    require_columns(columns, column)
    expected = options(config, "targets")
    observed = {value(record, column) for record in records} - {""}
    findings = Findings("目标路段")
    for target in expected:
        findings.add(reason=None if target in observed else "目标路段无记录", target=target)
    findings.details = {"覆盖路段数": len(set(expected) & observed), "目标路段数": len(expected)}
    return findings


def bounds(config, columns, records, measure, unit):
    column = field(config, "field")
    require_columns(columns, column)
    cap = limit(config, "max")
    findings = Findings("记录")
    for record in records:
        raw = value(record, column)
        parsed = number(raw)
        reason = "空值或非有限数值" if parsed is None else f"{measure}超出配置范围" if not 0 <= parsed <= cap else None
        findings.add(record, reason, **{column: raw, "允许范围": f"0–{cap:g} {unit}"})
    findings.details = {"字段": column, "下限": 0, "上限": cap, "单位": unit}
    return findings


def speed(config, columns, records):
    return bounds(config, columns, records, "速度", "km/h")


def flow(config, columns, records):
    unit = field(config, "unit")
    return bounds(config, columns, records, "流量", unit)


def continuity(config, columns, records):
    group_col, time_col = field(config, "group"), field(config, "timestamp")
    require_columns(columns, group_col, time_col)
    gap = limit(config, "max_gap_minutes", 0.001)
    groups = defaultdict(dict)
    findings = Findings("相邻有效时间点")
    ignored = 0
    for record in records:
        group, date = value(record, group_col), parse_timestamp(value(record, time_col))
        if group and date is not None:
            groups[group].setdefault(date, record)
        else:
            ignored += 1
    longest = 0.0
    for group, points in groups.items():
        ordered = sorted(points)
        for first, second in zip(ordered, ordered[1:]):
            minutes = (second - first).total_seconds() / 60
            longest = max(longest, minutes)
            start = points[first]
            findings.add(points[second], "疑似采样断档" if minutes > gap else None,
                         分组=group, 前一条=f"{start[0]} #{start[1]}",
                         开始=first.isoformat(), 结束=second.isoformat(), 间隔分钟=round(minutes, 2))
    findings.details = {"断档阈值（分钟）": gap, "最长间隔（分钟）": round(longest, 2), "无法纳入的记录": ignored}
    return findings


def coordinate(config, columns, records):
    lon, lat = field(config, "longitude"), field(config, "latitude")
    require_columns(columns, lon, lat)
    bbox = config.get("bbox", [-180, -90, 180, 90])
    if not isinstance(bbox, list) or len(bbox) != 4:
        raise ValueError("bbox 需按西、南、东、北提供四个坐标")
    west, south, east, north = map(number, bbox)
    if None in (west, south, east, north) or not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
        raise ValueError("bbox 坐标范围或顺序无效")
    findings = Findings("记录")
    for record in records:
        x, y = number(value(record, lon)), number(value(record, lat))
        if x is None or y is None or not (-180 <= x <= 180 and -90 <= y <= 90):
            reason = "经纬度缺失或超出合法范围"
        else:
            reason = "坐标超出配置的业务范围" if not (west <= x <= east and south <= y <= north) else None
        findings.add(record, reason, 经度=value(record, lon), 纬度=value(record, lat))
    findings.details = {"业务坐标范围": bbox}
    return findings


def trip(config, columns, records):
    distance, duration = field(config, "distance_km"), field(config, "duration_minutes")
    require_columns(columns, distance, duration)
    maximum = limit(config, "max_speed_kmh")
    findings = Findings("行程")
    for record in records:
        km, minutes = number(value(record, distance)), number(value(record, duration))
        calculated = km / minutes * 60 if km is not None and minutes is not None and km >= 0 and minutes > 0 else None
        speed_valid = calculated is not None and isfinite(calculated)
        reason = "距离或时长无效，无法反推速度" if not speed_valid else "反推速度超过配置上限" if calculated > maximum else None
        findings.add(record, reason, 距离公里=value(record, distance), 时长分钟=value(record, duration),
                     反推速度=round(calculated, 2) if speed_valid else None)
    findings.details = {"速度上限（km/h）": maximum}
    return findings


def event_types(config, columns, records):
    column = field(config, "field")
    require_columns(columns, column)
    allowed = set(options(config, "allowed"))
    findings = Findings("事件记录")
    for record in records:
        category = value(record, column)
        findings.add(record, None if category in allowed else "事件类型缺失或不在业务字典中", 类型=category)
    findings.details = {"业务字典": sorted(allowed)}
    return findings


def event_fields(config, columns, records):
    required = options(config, "required")
    findings = Findings("事件记录")
    missing_counts = Counter()
    for record in records:
        missing = [column for column in required if not value(record, column)]
        missing_counts.update(missing)
        findings.add(record, "事件关键字段缺失" if missing else None, 缺失字段=missing)
    findings.details = {"配置必填字段": required, "CSV 缺列": [name for name in required if name not in columns],
                        "缺失字段计数": dict(missing_counts)}
    return findings


def split(config, columns, records):
    split_col, time_col = field(config, "field"), field(config, "timestamp")
    require_columns(columns, split_col, time_col)
    order = options(config, "order")
    groups = defaultdict(list)
    findings = Findings("相邻有效集合对")
    ignored = 0
    for record in records:
        group, date = value(record, split_col), parse_timestamp(value(record, time_col))
        if group in order and date is not None:
            groups[group].append((date, record))
        else:
            ignored += 1
    present = [name for name in order if groups[name]]
    for before, after in zip(present, present[1:]):
        end, last_record = max(groups[before], key=lambda entry: entry[0])
        start, first_record = min(groups[after], key=lambda entry: entry[0])
        findings.add(first_record, "后序集合包含同一时刻或更早的记录" if start <= end else None,
                     前序集合=before, 后序集合=after, 前序最晚=end.isoformat(), 后序最早=start.isoformat(),
                     前序证据=f"{last_record[0]} #{last_record[1]}")
    findings.details = {"生效集合顺序": present, "无有效时间的集合": [name for name in order if name not in present],
                        "无法纳入的记录": ignored}
    return findings


TRAFFIC_OPERATORS = {
    "TR-001-OP-001": ("coverage", coverage, "核对目标路段清单，补采或标注未覆盖路段。"),
    "TR-002-OP-001": ("speed", speed, "核对速度单位、采集设备与道路类型阈值。"),
    "TR-002-OP-002": ("flow", flow, "核对统计窗口、计量单位和设备上报记录。"),
    "TR-003-OP-001": ("continuity", continuity, "按路段或设备核查断档时段，补采或标注缺测。"),
    "TR-005-OP-001": ("coordinate", coordinate, "核对经纬度顺序、坐标系和业务边界。"),
    "TR-006-OP-001": ("trip", trip, "回查原始里程和时长，确认两列的计量单位。"),
    "TR-007-OP-001": ("event_types", event_types, "与业务字典核对事件分类映射。"),
    "TR-008-OP-001": ("event_fields", event_fields, "补录可追溯字段，优先核对来源和位置。"),
    "TR-010-OP-001": ("split", split, "按时间重切训练和评测集，用独立时间窗口复核。"),
}


def evaluate_traffic(config, profile):
    return evaluate_traffic_rules(config, profile, TRAFFIC_OPERATORS)


def evaluate_traffic_rules(config, profile, operators):
    if not isinstance(config, dict) or not config:
        return None
    records = profile["traffic_records"]
    columns = {column for item in profile["files"] if item["readable"] for column in item["fields"]}
    results = []
    for operator_id, (key, check, action) in operators.items():
        if key not in config:
            continue
        result = {"operator_id": operator_id, "config_key": key, "recommendation": action, "checked": 0,
                  "issue_count": 0, "samples": [], "details": {}, "basis": "", "issue_rate": None}
        results.append(result)
        if not records:
            result.update(status="数据不足", message="没有可读的 CSV 记录")
            continue
        try:
            settings = config[key]
            if not isinstance(settings, dict):
                raise ValueError("算子配置必须是一个对象")
            evidence = check(settings, columns, records)
        except ValueError as exc:
            result.update(status="配置有误", message=str(exc))
            continue
        result.update(status="已执行" if evidence.checked else "数据不足",
                      message="" if evidence.checked else "未发现足够的有效输入，无法判定",
                      checked=evidence.checked, issue_count=evidence.issue_count, samples=evidence.samples,
                      details=evidence.details, basis=evidence.basis,
                      issue_rate=evidence.issue_count / evidence.checked if evidence.checked else None)
    return {"records": len(records), "unreadable_files": [item["path"] for item in profile["files"] if not item["readable"]],
            "executed": sum(item["status"] == "已执行" for item in results),
            "issue_count": sum(item["issue_count"] for item in results),
            "unknown_rules": sorted(set(config) - {item[0] for item in operators.values()}), "results": results}
