"""已完成的离线交通算子，由显式入口单独运行。"""

from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from math import asin, atan2, cos, log, radians, sin, sqrt
import re

from dataeval.core.profiler import parse_timestamp
from dataeval.operators.traffic import (
    Findings, evaluate_traffic_rules, field, limit, number, options, require_columns, value,
)


STAGED_TRAFFIC_STATUS = "已开发未接入"


def region_balance(config, columns, records):
    column = field(config, "field")
    require_columns(columns, column)
    targets = options(config, "targets")
    minimum_ratio = limit(config, "min_relative_coverage")
    if minimum_ratio > 1:
        raise ValueError("min_relative_coverage 不得大于 1")
    counts = Counter(value(record, column) for record in records)
    total = sum(counts[target] for target in targets)
    average = total / len(targets)
    findings = Findings("目标区域")
    for target in targets:
        count = counts[target]
        reason = "目标区域无记录" if count == 0 else "区域采样量低于均衡阈值" if count < average * minimum_ratio else None
        findings.add(reason=reason, 区域=target, 观测数=count, 区域平均数=round(average, 2))
    shares = [counts[target] / total for target in targets if counts[target] and total]
    entropy = -sum(share * log(share) for share in shares)
    normalized_entropy = entropy / log(len(targets)) if len(targets) > 1 and total else float(bool(total))
    findings.details = {"各区域观测数": {target: counts[target] for target in targets},
                        "归一化分布熵": round(normalized_entropy, 4), "最低相对覆盖比例": minimum_ratio,
                        "每区域最低观测数阈值": round(average * minimum_ratio, 2),
                        "区域缺失记录": counts[""], "非目标区域记录": len(records) - total - counts[""]}
    return findings


def _clock_minutes(raw):
    if not isinstance(raw, str) or not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", raw):
        raise ValueError("时段边界须使用 HH:MM 格式")
    hour, minute = raw.split(":")
    return int(hour) * 60 + int(minute)


def _time_with_clock(raw):
    if not re.search(r"\d{2}:\d{2}", raw):
        return None
    try:
        return parse_timestamp(raw)
    except OverflowError:
        return None


def _local_timestamp(raw, zone):
    if not re.search(r"\d{2}:\d{2}", raw):
        return None
    try:
        parsed = datetime.fromisoformat(raw)
        return parsed.astimezone(zone) if parsed.tzinfo else parsed
    except ValueError:
        return _time_with_clock(raw)
    except OverflowError:
        return None


def peak_coverage(config, columns, records):
    time_col = field(config, "timestamp")
    group_col = field(config, "group") if "group" in config else None
    require_columns(columns, time_col, *([group_col] if group_col else []))
    if "targets" in config and not group_col:
        raise ValueError("配置 targets 时须填写分组字段 group")
    targets = options(config, "targets") if "targets" in config else []
    offset = config.get("utc_offset", "+08:00")
    if not isinstance(offset, str) or not re.fullmatch(r"[+-](?:0\d|1[0-4]):[0-5]\d", offset):
        raise ValueError("utc_offset 须使用 +08:00 等格式")
    offset_minutes = _clock_minutes(offset[1:])
    if offset_minutes > 14 * 60:
        raise ValueError("utc_offset 超出 ±14 小时范围")
    zone = timezone(timedelta(minutes=offset_minutes if offset.startswith("+") else -offset_minutes))
    periods = config.get("periods")
    if not isinstance(periods, dict) or not periods:
        raise ValueError("periods 须提供至少一个命名时段")
    lookup = {}
    minimum = {}
    for label, window in periods.items():
        if not isinstance(label, str) or not label.strip() or not isinstance(window, dict):
            raise ValueError("每个时段须提供非空名称及起止设置")
        start, end = _clock_minutes(window.get("start")), _clock_minutes(window.get("end"))
        count = window.get("min_records", 1)
        if start == end or isinstance(count, bool) or not isinstance(count, int) or count < 1:
            raise ValueError("时段起止不能相同，min_records 须为正整数")
        minutes = [(start + index) % 1440 for index in range((end - start) % 1440)]
        if any(minute in lookup for minute in minutes):
            raise ValueError("时段不能重叠，起点计入、终点不计入")
        lookup.update(dict.fromkeys(minutes, label))
        minimum[label] = count

    by_group = defaultdict(Counter)
    for group in targets:
        by_group[group] = Counter()
    skipped = outside = outside_groups = valid = 0
    for record in records:
        group = value(record, group_col) if group_col else "全量"
        date = _local_timestamp(value(record, time_col), zone)
        if not group or date is None:
            skipped += 1
            continue
        if targets and group not in by_group:
            outside_groups += 1
            continue
        valid += 1
        totals = by_group[group]
        period = lookup.get(date.hour * 60 + date.minute)
        if period is None:
            outside += 1
        else:
            totals[period] += 1
    findings = Findings("分组与时段组合")
    for group, counts in by_group.items():
        for period, threshold in minimum.items():
            count = counts[period]
            reason = "时段无记录" if count == 0 else "时段观测数低于阈值" if count < threshold else None
            findings.add(reason=reason, 分组=group, 时段=period, 观测数=count, 最低观测数=threshold)
    coverage = 1 - findings.issue_count / findings.checked if findings.checked else None
    findings.details = {"业务时区": offset, "时段定义": periods,
                        "时段覆盖率": round(coverage, 4) if coverage is not None else None,
                        "有效记录": valid, "无法纳入的记录": skipped, "配置时段之外的记录": outside,
                        "非目标分组记录": outside_groups,
                        "分组时段观测数": {group: {key: counts[key] for key in minimum} for group, counts in by_group.items()}}
    return findings


def trajectory_rollback(config, columns, records):
    group_col, time_col = field(config, "group"), field(config, "timestamp")
    require_columns(columns, group_col, time_col)
    findings = Findings("同文件同轨迹的相邻有效点")
    previous = {}
    affected = set()
    rollback = duplicates = skipped = 0
    for record in records:
        group, date = value(record, group_col), _time_with_clock(value(record, time_col))
        if not group or date is None:
            skipped += 1
            continue
        key = (record[0], group)
        earlier = previous.get(key)
        previous[key] = (date, record[1])
        if earlier is None:
            continue
        last_time, last_number = earlier
        reason = None
        if date <= last_time:
            affected.add(key)
            rollback += date < last_time
            duplicates += date == last_time
            reason = "轨迹时间回跳" if date < last_time else "相邻轨迹点时间重复"
        findings.add(record, reason, 轨迹=group, 前一条=f"{record[0]} #{last_number}",
                     前一时间=last_time.isoformat(), 当前时间=date.isoformat(),
                     时间差秒=(date - last_time).total_seconds())
    findings.details = {"回跳次数": rollback, "时间重复次数": duplicates,
                        "异常文件与轨迹组合数": len(affected), "无法纳入的记录": skipped}
    return findings


def _coordinate_radians(longitude, latitude):
    lon, lat = number(longitude), number(latitude)
    if lon is None or lat is None or not (-180 <= lon <= 180 and -90 <= lat <= 90):
        return None
    return radians(lon), radians(lat)


def _angular_distance(first, second):
    lon1, lat1 = first
    lon2, lat2 = second
    square = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 2 * asin(sqrt(min(1, max(0, square))))


def _bearing(first, second):
    lon1, lat1 = first
    lon2, lat2 = second
    delta = lon2 - lon1
    return atan2(sin(delta) * cos(lat2), cos(lat1) * sin(lat2) - sin(lat1) * cos(lat2) * cos(delta))


def _segment_distance(point, start, end, length, bearing):
    start_distance = _angular_distance(start, point)
    endpoint_distance = min(start_distance, _angular_distance(end, point))
    difference = _bearing(start, point) - bearing
    along = atan2(sin(start_distance) * cos(difference), cos(start_distance))
    if 0 < along < length:
        cross = abs(asin(max(-1, min(1, sin(start_distance) * sin(difference)))))
        return min(endpoint_distance, cross)
    return endpoint_distance


def _road_segments(network):
    if not isinstance(network, dict) or network.get("type") != "FeatureCollection" or not isinstance(network.get("features"), list):
        raise ValueError("road_network 须为 WGS84 GeoJSON FeatureCollection")
    segments = []
    for index, feature in enumerate(network["features"], 1):
        if not isinstance(feature, dict) or feature.get("type") != "Feature" or not isinstance(feature.get("geometry"), dict):
            raise ValueError(f"第 {index} 个路网要素缺少有效 geometry")
        geometry = feature["geometry"]
        coords = geometry.get("coordinates")
        lines = [coords] if geometry.get("type") == "LineString" else coords if geometry.get("type") == "MultiLineString" else None
        if not isinstance(lines, list) or not lines:
            raise ValueError(f"第 {index} 个路网要素须为非空 LineString 或 MultiLineString")
        props = feature.get("properties")
        if props is None:
            props = {}
        if not isinstance(props, dict):
            raise ValueError(f"第 {index} 个路网要素的 properties 须为对象")
        road_id = str(props.get("road_id", feature.get("id", index)))
        for line in lines:
            if not isinstance(line, list) or len(line) < 2:
                raise ValueError(f"第 {index} 个路网要素的折线至少需要两个点")
            points = []
            for point in line:
                point = _coordinate_radians(*point[:2]) if isinstance(point, list) and len(point) >= 2 else None
                if point is None:
                    raise ValueError(f"第 {index} 个路网要素存在无效经纬度")
                points.append(point)
            for start, end in zip(points, points[1:]):
                length = _angular_distance(start, end)
                if length >= radians(179):
                    raise ValueError(f"第 {index} 个路网要素含过长线段，请核对路网坐标")
                if length:
                    segments.append((road_id, start, end, length, _bearing(start, end)))
    if not segments:
        raise ValueError("路网没有可用线段")
    return segments


def road_match_distance(config, columns, records):
    lon, lat = field(config, "longitude"), field(config, "latitude")
    require_columns(columns, lon, lat)
    maximum = limit(config, "max_distance_meters")
    segments = _road_segments(config.get("road_network"))
    findings = Findings("有效坐标点")
    skipped = 0
    longest = 0.0
    for record in records:
        point = _coordinate_radians(value(record, lon), value(record, lat))
        if point is None:
            skipped += 1
            continue
        angular, nearest_road = min((_segment_distance(point, *segment[1:]), segment[0]) for segment in segments)
        meters = angular * 6_371_008.8
        longest = max(longest, meters)
        findings.add(record, "轨迹点与最近路段距离超限" if meters > maximum else None,
                     经度=value(record, lon), 纬度=value(record, lat), 最近路段=nearest_road,
                     匹配距离米=round(meters, 2), 距离阈值米=maximum)
    findings.details = {"距离阈值（米）": maximum, "最大匹配距离（米）": round(longest, 2) if findings.checked else None,
                        "参与匹配的路网线段数": len(segments), "无法纳入的坐标记录": skipped}
    return findings


def _severity_rules(config):
    raw = config.get("rules")
    if not isinstance(raw, dict) or not raw:
        raise ValueError("rules 须提供按事件类型组织的等级规则")
    rules = {}
    for category, entries in raw.items():
        if not isinstance(category, str) or not category.strip() or not isinstance(entries, list) or not entries:
            raise ValueError("每个事件类型须提供非空的规则列表")
        rows = []
        for entry in entries:
            if not isinstance(entry, dict) or set(entry) - {"allowed", "min_duration_minutes", "max_duration_minutes", "min_impact", "max_impact"}:
                raise ValueError(f"{category} 存在无效等级规则或未识别的阈值")
            allowed = options(entry, "allowed")
            ranges = {}
            for measure in ("duration_minutes", "impact"):
                low, high = f"min_{measure}", f"max_{measure}"
                if low in entry or high in entry:
                    minimum = limit(entry, low) if low in entry else 0
                    maximum = limit(entry, high) if high in entry else float("inf")
                    if minimum >= maximum:
                        raise ValueError(f"{category} 的 {measure} 下限须小于上限")
                    ranges[measure] = (minimum, maximum)
            rows.append((allowed, ranges))
        rules[category.strip()] = rows
    return rules


def event_severity(config, columns, records):
    event_col, severity_col = field(config, "event_type"), field(config, "severity")
    rules = _severity_rules(config)
    used = {measure for rows in rules.values() for _, ranges in rows for measure in ranges}
    measures = {measure: field(config, measure) for measure in sorted(used)}
    require_columns(columns, event_col, severity_col, *measures.values())
    findings = Findings("可套用规则的事件记录")
    skipped = invalid = 0
    for record in records:
        category, severity = value(record, event_col), value(record, severity_col)
        for index, (allowed, ranges) in enumerate(rules.get(category, ()), 1):
            scores = {name: number(value(record, measures[name])) for name in ranges}
            if any(score is not None and score >= 0 and not (ranges[name][0] <= score < ranges[name][1])
                   for name, score in scores.items()):
                continue
            if any(score is None or score < 0 for score in scores.values()):
                invalid += 1
                findings.add(record, "等级判定所需数值无效", 事件类型=category, 当前等级=severity,
                             规则序号=index, 输入值={name: value(record, measures[name]) for name in ranges})
                break
            findings.add(record, "事件等级与业务规则不一致" if severity not in allowed else None,
                         事件类型=category, 当前等级=severity, 允许等级=allowed, 规则序号=index, 条件实测=scores)
            break
        else:
            skipped += 1
    findings.details = {"无适用规则的记录": skipped, "判定数值无效的记录": invalid, "已配置事件类型": sorted(rules)}
    return findings


def event_duration(config, columns, records):
    start_col, end_col = field(config, "start"), field(config, "end")
    duration_col = field(config, "duration_minutes") if "duration_minutes" in config else None
    status_col = field(config, "status") if "status" in config else None
    open_status = set(options(config, "open_statuses")) if status_col else set()
    require_columns(columns, start_col, end_col, *(column for column in (duration_col, status_col) if column))
    tolerance = limit(config, "tolerance_minutes") if "tolerance_minutes" in config else 0
    findings = Findings("应核对起止的事件记录")
    ongoing = 0
    for record in records:
        raw_start, raw_end = value(record, start_col), value(record, end_col)
        start, end = _time_with_clock(raw_start), _time_with_clock(raw_end)
        reported = value(record, duration_col) if duration_col else None
        actual = (end - start).total_seconds() / 60 if start is not None and end is not None else None
        if not raw_end and start is not None and status_col and value(record, status_col) in open_status:
            ongoing += 1
            continue
        reason = None
        if actual is None:
            reason = "事件开始或结束时间缺失或无效"
        elif actual < 0:
            reason = "事件结束时间早于开始时间"
        elif duration_col:
            parsed = number(reported)
            if parsed is None or parsed < 0:
                reason = "填报持续时长缺失或无效"
            elif abs(actual - parsed) > tolerance:
                reason = "填报时长与起止时间不一致"
        findings.add(record, reason, 开始=raw_start, 结束=raw_end, 填报时长分钟=reported,
                     计算时长分钟=round(actual, 2) if actual is not None else None)
    findings.details = {"时长容差（分钟）": tolerance, "进行中且无结束时间的事件": ongoing}
    return findings


def prediction_label_window(config, columns, records):
    label, anchor, start, target = (field(config, name) for name in ("label", "anchor", "history_start", "target"))
    history_end = field(config, "history_end") if "history_end" in config else None
    require_columns(columns, label, anchor, start, target, *([history_end] if history_end else []))
    history_min = limit(config, "history_minutes", 0.001)
    horizon = limit(config, "horizon_minutes", 0.001)
    tolerance = limit(config, "tolerance_minutes") if "tolerance_minutes" in config else 0
    findings = Findings("预测样本")
    missing_labels = 0
    for record in records:
        pivot, first, future = (_time_with_clock(value(record, key)) for key in (anchor, start, target))
        endpoint = _time_with_clock(value(record, history_end)) if history_end else pivot
        hist = (endpoint - first).total_seconds() / 60 if first is not None and endpoint is not None else None
        lead = (future - pivot).total_seconds() / 60 if pivot is not None and future is not None else None
        issues = []
        if not value(record, label):
            missing_labels += 1
            issues.append("预测标签缺失")
        if hist is None or lead is None:
            issues.append("历史起止、基准或目标时间缺失或无效")
        if (hist is not None and hist < history_min) or (endpoint and pivot and endpoint > pivot):
            issues.append("历史窗口不足或历史数据晚于预测基准")
        if lead is not None and (lead <= 0 or abs(lead - horizon) > tolerance):
            issues.append("预测目标时间与配置窗口不符")
        findings.add(record, "预测标签或时间窗口不完整" if issues else None,
                     明细=issues, 标签字段=label, 历史时长分钟=hist, 实际预测提前量分钟=lead,
                     基准时间=value(record, anchor), 目标时间=value(record, target))
    findings.details = {"最低历史时长（分钟）": history_min, "配置预测提前量（分钟）": horizon,
                        "预测时间容差（分钟）": tolerance, "标签缺失记录": missing_labels,
                        "标签非空率": 1 - missing_labels / findings.checked if findings.checked else None}
    return findings


def cross_split_objects(config, columns, records):
    id_col, split_col = field(config, "object_id"), field(config, "split")
    require_columns(columns, id_col, split_col)
    allowed = options(config, "splits")
    if len(allowed) < 2:
        raise ValueError("splits 至少需要两个不同集合")
    grouped = defaultdict(dict)
    skipped = 0
    for record in records:
        object_id, split_name = value(record, id_col), value(record, split_col)
        if not object_id or split_name not in allowed:
            skipped += 1
            continue
        grouped[object_id].setdefault(split_name, record)
    present = {split for groups in grouped.values() for split in groups}
    findings = Findings("有效对象标识")
    findings.details = {"有记录的集合": [split for split in allowed if split in present],
                        "无有效记录的集合": [split for split in allowed if split not in present], "无法纳入的记录": skipped}
    if len(present) < 2:
        return findings
    for object_id, groups in grouped.items():
        matches = [split for split in allowed if split in groups]
        if len(matches) > 1:
            findings.add(groups[matches[-1]], "同一对象出现在多个数据集合", 对象=object_id, 集合=matches,
                         位置={name: f"{groups[name][0]} #{groups[name][1]}" for name in matches})
        else:
            findings.add()
    return findings


STAGED_TRAFFIC_OPERATORS = {
    "TR-001-OP-002": ("region_balance", region_balance, "核对低覆盖区域及采集计划，按业务需求补采。"),
    "TR-003-OP-002": ("peak_coverage", peak_coverage, "复核缺测分组和时段，确认采集频率与补采窗口。"),
    "TR-004-OP-001": ("trajectory_rollback", trajectory_rollback, "核对设备时钟、轨迹编号及原始记录顺序。"),
    "TR-005-OP-002": ("road_match_distance", road_match_distance, "回查坐标系、定位质量以及路网版本。"),
    "TR-007-OP-002": ("event_severity", event_severity, "按业务分级规则复核事件类型、实测条件和填报等级。"),
    "TR-008-OP-002": ("event_duration", event_duration, "对照事件处置记录核实起止时间和持续时长。"),
    "TR-009-OP-001": ("prediction_label_window", prediction_label_window, "按预测任务口径补齐标签并重新生成时间窗。"),
    "TR-010-OP-002": ("cross_split_objects", cross_split_objects, "按对象分组重切训练、验证和测试集。"),
}


def evaluate_staged_traffic(config, profile):
    return evaluate_traffic_rules(config, profile, STAGED_TRAFFIC_OPERATORS)
