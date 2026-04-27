# 系统架构

## 设计原则

dataEval 的核心结构必须与评测规范保持一致：

```text
3 大类
  17 项指标
    检测算子
      原始值
      算子得分
      证据
      问题样本
      改进建议
```

这样网页端平台、JSON 报告和代码组织都能从规范出发，而不是只展示一串平铺的技术指标。

## 当前代码分层

```text
dataeval/
  spec/
    quality_spec.py                 # 3 大类和 17 项指标元数据
  core/
    manifest.py                     # 数据集清单读取
    profiler.py                     # 数据画像
    evaluator.py                    # 评估编排和层级报告生成
    scoring.py                      # 分数归一化和风险等级
    models.py                       # 数据模型
  operators/
    documentation/                  # 说明文档指标算子
    data_quality/                   # 数据质量指标算子
    model_application/              # 模型应用指标算子
    registry.py                     # 默认算子注册表
  reporting/                        # 后续放 Markdown/PDF 报告生成逻辑
```

## 核心模块

### 数据集清单

通过 manifest 描述数据集基本信息、文件路径、Schema、标签体系、时效要求和说明文档字段。当前样例位于：

```text
examples/sample_traffic_dataset/manifest.json
```

### 数据画像

数据画像层负责计算各类算子共用的基础统计，包括：

- 文件可读性；
- 样本数量；
- 字段列表；
- 必填字段缺失率；
- 重复率；
- 标签分布；
- 时间范围；
- 样本预览。

### 算子运行层

每个算子必须挂载到一个具体指标，并输出：

- 算子 ID；
- 算子名称；
- 所属大类；
- 所属指标；
- 原始值；
- 0-100 分；
- 风险等级；
- 证据；
- 问题样本；
- 置信度；
- 改进建议。

### 评分引擎

评分引擎负责聚合：

- 算子得分；
- 指标得分；
- 三大类得分；
- 总评分；
- 是否满足“高质量数据集候选”规则。

当前规则：三大类得分均达到 90 分及以上，才标记为高质量候选。后续该规则会配置化。

### 报告服务

当前输出 JSON 报告：

```text
reports/latest-report.json
```

后续可扩展 Markdown、PDF 和接口化报告。

### 网页端平台

当前为静态 HTML/CSS/JavaScript，网页端读取 `reports/latest-report.json`，采用横屏系统布局，包含：

- 左侧模块导航；
- 数据集管理；
- 自动化评估任务状态；
- 评估结果展示；
- 按“3 大类 -> 17 项指标 -> 检测算子”展开的指标明细；
- 算子管理与覆盖情况；
- 问题诊断和改进建议。

## 后续技术演进

当前 MVP 刻意只使用 Python 标准库，保证换电脑后可以立即运行。

后续可逐步引入：

- FastAPI：提供评估任务和报告 API；
- SQLite/PostgreSQL：保存数据集、任务和历史报告；
- Pandas/NumPy：处理更大规模结构化数据；
- Great Expectations：增强结构化数据规则检查；
- Sentence-Transformers/向量库：实现语义多样性和一致性；
- LLM-as-Judge：实现说明文档、安全、真实性和标注质量辅助评估；
- React/Next.js：升级为可交互的平台系统。
