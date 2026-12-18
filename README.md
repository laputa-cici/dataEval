# dataEval 交通数据集质量评估平台

dataEval 将数据集清单、CSV 画像、通用评估与交通专项检查集中在一个独立工作台。通用评估覆盖 3 大类、17 项指标和 30 个算子。交通专项有 9 个可执行算子，可定位问题文件和记录，并给出复核建议。

当前项目重点：

- 数据集评估引擎：读取数据集清单，执行数据画像和检测算子。
- 规范化评分体系：按照“3 大类 -> 17 项指标 -> 检测算子”的层级计算分数。
- 网页端平台：包含数据集管理、数据集质量自动化评估、评估结果展示、算子管理与展示。
- 交通专项：检查目标路段覆盖、速度范围、流量容量和采样断档，核对经纬度、行程速度、事件类型与关键字段，并检查训练评测时间切分。

## 快速开始

安装本项目和接口依赖：

```bash
python3 -m pip install -e .
```

运行样例数据集评估：

```bash
python3 -m dataeval examples/sample_traffic_dataset/manifest.json -o reports/latest-report.json
```

或执行脚本：

```bash
./scripts/run_demo.sh
```

运行测试：

```bash
python3 -m unittest discover -s tests
```

启动后端 API 和示例数据库：

```bash
python3 scripts/init_demo_db.py
uvicorn dataeval.api.app:app --host 127.0.0.1 --port 8010
```

浏览器打开 `http://127.0.0.1:8010/`。FastAPI 同时提供网页与接口。进入「交通专项评估」可运行四个合成案例，其中高速运行监测的问题样例和整改样例使用同一组规则。

## 当前 MVP

当前版本已经具备：

- 基于 manifest 的数据集登记方式；
- CSV 数据画像；
- 3 大类、17 项指标的报告层级；
- 30 个可执行检测算子，覆盖全部 17 个规范指标；
- 后续新增高阶算子时，继续挂载到对应大类和指标下；
- JSON 评估报告生成；
- SQLite 保存数据集、评估任务、历史报告和算子注册信息；
- FastAPI 提供平台数据、数据集、报告、任务和算子接口；
- 横屏工作台布局，优先读取后台 API 数据，本地报告作为兜底。
- 前端本地回退优先展示真实数据集 FT-AED 的评估报告，后备再读取 `reports/latest-report.json`。
- 算子默认阈值、关键词和字段识别规则集中配置在 `dataeval/spec/operator_defaults.json`，同时支持 `manifest.expectations` 按数据集覆盖。
- 网页端已支持直接填写 manifest 路径并发起自动化评估，完成后自动刷新任务和结果展示。
- 交通规则在数据集清单的 `expectations.traffic` 中配置，按 CSV 全量记录运行，专项结果独立记录在 `traffic` 报告字段。规则阈值随数据集调整。

## 关键文档

- `数据集质量评估工作调研.md`：项目调研资料。
- `docs/roadmap.md`：项目路线图。
- `docs/current_status.md`：迁移/交接用的项目当前状态说明。
- `docs/architecture.md`：系统架构。
- `docs/metrics.md`：指标与算子映射。
- [`docs/traffic_assessment.md`](docs/traffic_assessment.md)：交通专项配置、证据口径、演示步骤及版本说明。
- `docs/real_dataset_ft_aed.md`：真实开源交通数据集 FT-AED 的接入与评估说明。
- `AGENTS.md`：Codex 协作约定。
