# 交通专项评估

独立版以 `laputa-cici/dataEval` 的 `b085588` 为提交起点，吸收 `taiLaboratory/TrafficDataForge` 的 `fc1b91d` 中评估模块的扫描摘要、数据集详情、数据库定位和交通扩展目录。原独立版的调研资料与历史报告继续保留。此次为交通专项接入 9 个可运行规则并新增独立工作台。

## 清单配置

在项目根目录初始化案例库并启动服务，进入「交通专项评估」可运行案例，也可在「自动化评估」填写自有清单路径。自有数据沿用 Manifest JSON + CSV 入口。在 Manifest 的 `expectations.traffic` 下为适用规则填写字段和阈值，未配置的规则不执行。

| 配置键 | 作用 | 必填配置 |
| --- | --- | --- |
| `coverage` | 查目标路段无观测记录 | `field`、`targets` 字符串数组 |
| `speed` | 查负值、非有限数值与速度越限 | `field`、`max`（km/h） |
| `flow` | 查流量负值、非有限数值与容量越限 | `field`、`max`、`unit`，如“辆/15 分钟” |
| `continuity` | 按路段或设备查相邻观测断档 | `group`、`timestamp`、`max_gap_minutes` |
| `coordinate` | 查非法经纬度与业务范围外坐标 | `longitude`、`latitude`，可选 `bbox`（西、南、东、北） |
| `trip` | 根据里程和时长反推行程速度 | `distance_km`、`duration_minutes`、`max_speed_kmh` |
| `event_types` | 按业务字典核对事件类型 | `field`、`allowed` 字符串数组 |
| `event_fields` | 查来源、时间、位置等关键字段缺项 | `required` 字符串数组 |
| `split` | 查相邻训练、验证、测试集合的时间交叉 | `field`、`timestamp`、`order` 字符串数组 |

采样断档按分组去重后比较有效相邻记录，只在间隔大于阈值时命中。它既不推断首尾缺测，也不自动区分采集故障和计划停采。切分检查按清单顺序比较各集合有效时间范围，不检查对象或轨迹重复。时间列使用 ISO 日期或日期时间，有偏移量的值统一转成 UTC；没有偏移量的值按原时间轴比较。输入文件应统一时间口径。速度和流量阈值是项目配置，汇报案例的阈值只用于演示。

## 证据与口径

- `traffic.records` 是可读 CSV 记录数。每条规则提供自己的判定单位和分母，例如目标路段、相邻时间点或集合对。问题命中数按规则累计，同一记录可命中多条规则。
- 每条规则报告完整问题数，保留前 20 条证据。`file + record` 定位到 CSV 文件名和从 1 开始的逻辑数据记录号（表头不计入）。带换行的 CSV 单元格仍算同一条记录。
- 规则有配置错误或缺少有效输入时，单独标注“配置有误”或“数据不足”。不可读文件、未纳入时间检查的记录和未知规则单独列出。通用 30 个算子的原总分计算口径不变。
- 当前专项入口面向结构化 CSV。路网匹配、视觉标注专项以及更细的训练泄漏检查仍然需要输入和实现。

## 演示走法

在平台打开「交通专项评估」，选择「高速运行监测 / 问题样例」。4 条规则对 6 条记录产生 5 次命中，可展开查看缺测路段、168 km/h 超配置上限、流量负值和超过容量、45 分钟采样断档。选择「整改复评」，同样 4 条规则对补齐后的 10 条记录产生 0 次命中。两个案例是独立的合成样例，用于展示整改复核流程。

「交通事件台账」体现词表映射和台账追溯，「行程与训练切分」体现异常行程、坐标问题和时间交叉。原始样例和清单位于 [`examples/traffic_cases`](../examples/traffic_cases)。

## 公开数据试跑

从[发布方仓库](https://github.com/sysuits/urban-traffic-speed-dataset-Guangzhou)下载 `speeddata_Aug.csv` 至本地，在项目根目录运行：

```bash
python scripts/prepare_guangzhou_traffic_pilot.py /path/to/speeddata_Aug.csv runtime/guangzhou-pilot
python -m dataeval runtime/guangzhou-pilot/guangzhou-2016-08-01.json -o runtime/guangzhou-pilot/report.json
```

试跑只选 2016 年 8 月 1 日，共 30,096 条观测。214 个目标路段中 209 个有记录，缺测编号为 48、55、123、146、147。按 0–130 km/h 的试跑阈值未命中速度越界。在有记录的路段内，共检查 29,887 个相邻时间间隔，没有超过配置的 10 分钟。这个结果只覆盖该日切片和所配置的三个规则。
