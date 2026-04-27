# dataEval

dataEval 是一个数据集质量评估平台，目标是围绕《高质量数据集 质量评测规范》的 3 大类、17 项指标，构建可执行的检测算子、评分引擎和网页端管理系统。

当前项目重点：

- 数据集评估引擎：读取数据集清单，执行数据画像和检测算子。
- 规范化评分体系：按照“3 大类 -> 17 项指标 -> 检测算子”的层级计算分数。
- 网页端平台：包含数据集管理、数据集质量自动化评估、评估结果展示、算子管理与展示。
- 交通领域扩展：后续面向浙江交通数据集补充场景化增强指标。

## 快速开始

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

预览网页端平台：

```bash
python3 -m http.server 8000
```

然后打开：

```text
http://localhost:8000/frontend/
```

## 当前 MVP

当前版本已经具备：

- 基于 manifest 的数据集登记方式；
- CSV 数据画像；
- 3 大类、17 项指标的报告层级；
- 10 个初始检测算子，覆盖 10 个指标；
- 未覆盖指标在报告和网页端中显示为“待实现”；
- JSON 评估报告生成；
- 横屏工作台布局，读取 `reports/latest-report.json`。

## 关键文档

- `数据集质量评估工作调研.md`：项目调研资料。
- `docs/roadmap.md`：项目路线图。
- `docs/architecture.md`：系统架构。
- `docs/metrics.md`：指标与算子映射。
- `AGENTS.md`：Codex 协作约定。
