const apiBasePath = `${window.location.origin}/api`;
const platformApiPath = `${apiBasePath}/platform`;
const evaluationApiPath = `${apiBasePath}/evaluations`;
const reportFallbackPaths = ["../reports/ft-aed-real-report.json", "../reports/latest-report.json"];

const riskClass = {
  优秀: "excellent",
  良好: "good",
  预警: "warning",
  严重: "critical",
  待实现: "pending"
};

const pageMeta = {
  overview: {
    title: "总览",
    subtitle: "展示系统概况、统计信息和当前可用数据状态。"
  },
  datasets: {
    title: "数据集管理",
    subtitle: "管理已接入的数据集，并从列表进入独立详情页查看完整信息。"
  },
  "dataset-detail": {
    title: "数据集详情",
    subtitle: "查看当前数据集的完整基础信息、接入状态和质量概况。"
  },
  evaluation: {
    title: "自动化评估",
    subtitle: "围绕真实数据集接入、算子覆盖与结果回写，快速完成一次完整的自动化评估。"
  },
  "evaluation-status": {
    title: "评估执行状态",
    subtitle: "集中查看最近任务、当前执行进度和本次评估结果回写情况。"
  },
  results: {
    title: "评估结果",
    subtitle: "查看所有已完成数据集评估的统计信息和结果列表。"
  },
  "result-detail": {
    title: "评估结果详情",
    subtitle: "查看当前结果的评分概览、风险状态和三大类评估明细。"
  },
  operators: {
    title: "算子管理",
    subtitle: "按 3 大类、17 项指标和对应算子结构化展示当前算子体系。"
  }
};

const operatorIntroductions = {
  "DOC-001-OP-001": {
    goal: "检查数据集基本信息说明是否完整。",
    logic: "按规范要求核对数据集规模、体量、格式、文件结构、访问渠道和技术支持方式等字段是否填写。",
    inputs: "manifest.documentation.basic_info",
    output: "已填写项、缺失项、已填写数量、总项数"
  },
  "DOC-002-OP-001": {
    goal: "检查数据集内容特征说明是否完整。",
    logic: "核对模态类型、数据分布、标签统计、样本示例和局限性说明等字段是否齐备。",
    inputs: "manifest.documentation.content_features",
    output: "已填写项、缺失项、已填写数量、总项数"
  },
  "DOC-003-OP-001": {
    goal: "检查数据集建设过程说明是否完整。",
    logic: "核对数据来源、采集方法、加工处理流程、标注规范和版本控制等建设过程字段。",
    inputs: "manifest.documentation.construction_process",
    output: "已填写项、缺失项、已填写数量、总项数"
  },
  "DOC-004-OP-001": {
    goal: "检查数据集应用说明是否完整。",
    logic: "核对使用许可、目标应用场景、评估方法、基准测试结果和典型应用案例等字段。",
    inputs: "manifest.documentation.application_instruction",
    output: "已填写项、缺失项、已填写数量、总项数"
  },
  "DQ-005-OP-001": {
    goal: "确认数据文件可读取，并检查文件字段是否覆盖 manifest.schema 中声明的字段。",
    logic: "遍历数据集文件，统计可读取文件数和 Schema 字段匹配文件数，将两项通过率平均后归一化为算子得分。",
    inputs: "manifest.files、manifest.schema.fields、CSV 表头",
    output: "可读取文件数、文件总数、Schema 匹配文件数、问题文件清单"
  },
  "DQ-005-OP-002": {
    goal: "检查非空字段值是否符合 Schema 声明的数据类型。",
    logic: "根据 string、date、integer、number、boolean 等基础类型规则扫描样本，统计类型违规单元格占比。",
    inputs: "manifest.schema.fields、CSV 样本值",
    output: "类型违规单元格数、检查单元格总数、类型违规率"
  },
  "DQ-006-OP-001": {
    goal: "识别敏感内容、违法违规风险词和常见隐私泄露模式。",
    logic: "对样本文本进行规则扫描，匹配风险词、手机号、身份证号等模式，按风险样本占比反向评分。",
    inputs: "样本文本、manifest.expectations.risk_terms",
    output: "命中风险样本数、抽检样本数、风险样本占比"
  },
  "DQ-006-OP-002": {
    goal: "识别 Schema 中可能暴露个人敏感属性的字段。",
    logic: "扫描字段名和 manifest.expectations.sensitive_fields，命中手机号、身份证、住址、性别等敏感属性时按字段占比反向评分。",
    inputs: "manifest.schema.fields、manifest.expectations.sensitive_fields",
    output: "敏感属性字段、字段总数、敏感字段比例"
  },
  "DQ-007-OP-001": {
    goal: "检查标注字段是否覆盖样本，以及标签值是否符合预设标签体系。",
    logic: "统计标签非空样本数和非法标签数，用标注覆盖率与标签规范率共同计算得分。",
    inputs: "manifest.labels.field、manifest.labels.classes、标签字段值",
    output: "已标注样本数、标注覆盖率、非法标签数、标签规范率"
  },
  "DQ-007-OP-002": {
    goal: "检查数据集是否提供足够的标注规范说明。",
    logic: "核对建设过程中的标注规则、处理流程，以及标签类别清单是否齐备，用文档完备度和类别配置完备度综合评分。",
    inputs: "manifest.documentation.construction_process、manifest.labels.classes",
    output: "标注规则说明状态、处理流程状态、标签类别配置状态"
  },
  "DQ-008-OP-001": {
    goal: "检查必填字段是否存在缺失。",
    logic: "按 manifest.schema.fields 中 required=true 的字段统计缺失单元格，缺失率越低得分越高。",
    inputs: "必填字段列表、CSV 样本值",
    output: "必填缺失单元格数、必填单元格总数、缺失率"
  },
  "DQ-008-OP-002": {
    goal: "检查全部 Schema 字段的整体填充完整性。",
    logic: "对 Schema 中所有字段统计缺失单元格，计算全字段缺失率并反向评分。",
    inputs: "manifest.schema.fields、CSV 样本值",
    output: "缺失单元格数、检查单元格总数、全字段缺失率"
  },
  "DQ-008-OP-003": {
    goal: "发现字段值长期不变化导致的结构性信息缺失。",
    logic: "统计每个字段的非空数量和唯一值数量，所有样本均非空但唯一值不超过 1 的字段视为常值字段，按常值字段比例反向评分。",
    inputs: "字段非空计数、字段唯一值计数、样本总数",
    output: "常值字段数、字段总数、常值字段比例"
  },
  "DQ-009-OP-001": {
    goal: "检查数据来源说明和样本标识是否支持追溯。",
    logic: "检查 construction_process 中的数据来源和采集方法，同时推断或读取样本 ID 字段并统计完整率、唯一率。",
    inputs: "manifest.documentation.construction_process、样本 ID 字段",
    output: "数据来源说明、采集方法说明、样本标识字段、标识完整率、标识唯一率"
  },
  "DQ-010-OP-001": {
    goal: "检查标签与文本描述是否基本一致。",
    logic: "根据标签关键词表扫描描述文本，统计标签对应关键词命中的样本比例。",
    inputs: "manifest.labels.field、description/text 字段、label_keywords",
    output: "检查样本数、一致样本数、一致率、文本字段"
  },
  "DQ-011-OP-001": {
    goal: "检查样本内容是否符合数据集领域和类型定位。",
    logic: "根据领域关键词扫描样本内容，结合数据集类型描述计算类型一致性代理得分。",
    inputs: "manifest.domain、manifest.dataset_type、domain_keywords、样本文本",
    output: "数据集类型、领域、领域关键词、样本领域命中率"
  },
  "DQ-012-OP-001": {
    goal: "检测完全重复样本。",
    logic: "对每行样本按字段值生成哈希指纹，统计重复行数和重复率，重复率越低得分越高。",
    inputs: "CSV 全量样本行",
    output: "重复样本数、重复率"
  },
  "DQ-012-OP-002": {
    goal: "识别空白文本和异常短文本等脏数据。",
    logic: "自动推断文本字段或读取配置字段，统计低于最小长度阈值的文本占比。",
    inputs: "description/text/content/title 字段、min_text_length",
    output: "文本字段、检查文本数、异常短文本数、异常短文本率"
  },
  "DQ-012-OP-003": {
    goal: "识别语义或表达高度相似的近似重复文本。",
    logic: "对文本字段进行轻量分词，逐行计算与历史样本的 Jaccard 相似度，超过 near_duplicate_threshold 的样本记为近似重复。",
    inputs: "文本字段、near_duplicate_threshold、样本文本Token集合",
    output: "检查文本数、近似重复数、近似重复率、相似样本对"
  },
  "DQ-012-OP-004": {
    goal: "评估文本内容的信息量和模板化风险。",
    logic: "统计文本 Token 总数和唯一 Token 数，用唯一 Token 占比衡量信息熵代理值，低多样性表示文本可能过度模板化。",
    inputs: "文本Token总数、唯一Token数",
    output: "文本Token总数、唯一Token数、词项多样性"
  },
  "MA-013-OP-001": {
    goal: "评估类别覆盖程度和类别分布均衡性。",
    logic: "统计已出现标签类别数量、缺失类别和归一化分布熵，将覆盖率与分布熵合成得分。",
    inputs: "manifest.labels.classes、标签字段分布",
    output: "类别样本分布、类别覆盖率、归一化分布熵、缺失类别"
  },
  "MA-013-OP-002": {
    goal: "评估文本语料表达和词汇覆盖的丰富程度。",
    logic: "用唯一 Token 数除以 Token 总数得到词汇多样性，并与 minimum_lexical_diversity 阈值比较。",
    inputs: "文本Token总数、唯一Token数、minimum_lexical_diversity",
    output: "词汇多样性、目标阈值"
  },
  "MA-014-OP-001": {
    goal: "检查样本量是否达到目标场景最低规模门槛。",
    logic: "将实际样本数与 manifest.expectations.minimum_samples 比较，按达标比例评分。",
    inputs: "样本总数、minimum_samples",
    output: "实际样本数、最低样本数要求"
  },
  "MA-014-OP-002": {
    goal: "检查文本 Token 规模是否满足训练或评测规模要求。",
    logic: "统计所有文本字段 Token 数，与 manifest.expectations.minimum_tokens 比较；未配置阈值时仅展示当前规模并降低置信度。",
    inputs: "文本Token总数、minimum_tokens",
    output: "文本Token总数、最低Token数要求"
  },
  "MA-014-OP-003": {
    goal: "检查类别样本是否存在明显长尾不足。",
    logic: "计算最小类别样本数与最大类别样本数的比例，低于 minimum_class_balance_ratio 的类别记为长尾风险。",
    inputs: "标签字段分布、minimum_class_balance_ratio",
    output: "类别样本分布、最小/最大类别样本比、长尾类别"
  },
  "MA-015-OP-001": {
    goal: "检查数据采集时间是否满足时效性要求。",
    logic: "读取时间字段最大值，计算距今天数，并按 max_age_days 时间窗口归一化评分。",
    inputs: "timestamp_field、max_age_days、时间字段值",
    output: "最早时间、最新时间、最大允许天数"
  },
  "MA-015-OP-002": {
    goal: "检查数据时间覆盖跨度是否满足应用场景需要。",
    logic: "根据时间字段最小值和最大值计算覆盖天数，并与 minimum_time_span_days 比较；未配置阈值时只做跨度展示。",
    inputs: "timestamp_field、minimum_time_span_days、时间字段值",
    output: "最早时间、最新时间、时间覆盖天数、最低覆盖天数要求"
  },
  "MA-016-OP-001": {
    goal: "用自动化代理指标评估标注准确性基础条件。",
    logic: "检查关键标注字段完整率和标签合法性，作为黄金集 Accuracy/F1 接入前的代理评估。",
    inputs: "annotation_key_fields、required 字段、标签字段",
    output: "关键标注字段、关键字段完整率、非法标签数、标注准确性代理得分"
  },
  "MA-017-OP-001": {
    goal: "评估数据是否具备基本训练可用性和任务适配条件。",
    logic: "综合文件可读率、必填字段完整率、样本规模达标率和标签可用性得到代理得分。",
    inputs: "文件画像、必填字段、minimum_samples、标签分布",
    output: "文件可读率、必填字段完整率、样本规模达标率、标签可用性、平均文本长度"
  },
  "MA-017-OP-002": {
    goal: "检查文本长度是否适配模型输入与任务形态。",
    logic: "统计平均文本 Token 数，与 min_average_text_tokens 和 max_average_text_tokens 构成的适配区间比较。",
    inputs: "平均文本Token数、min_average_text_tokens、max_average_text_tokens",
    output: "平均文本Token数、适配下限、适配上限"
  }
};

const operatorCalculations = {
  "DOC-001-OP-001": [
    "检查 basic_info 中 6 个必填说明项：样本数量、数据体量、格式规范、文件结构、访问渠道、技术支持方式。",
    "已填写数量 = 非空必填项数量；总项数 = 6。",
    "得分 = 已填写数量 / 总项数 × 100。"
  ],
  "DOC-002-OP-001": [
    "检查 content_features 中 5 个必填说明项：模态类型、数据分布、标签统计、样本示例、局限性说明。",
    "已填写数量 = 非空必填项数量；总项数 = 5。",
    "得分 = 已填写数量 / 总项数 × 100。"
  ],
  "DOC-003-OP-001": [
    "检查 construction_process 中 5 个必填说明项：数据来源、采集方法、加工处理流程、标注规范、版本控制。",
    "已填写数量 = 非空必填项数量；总项数 = 5。",
    "得分 = 已填写数量 / 总项数 × 100。"
  ],
  "DOC-004-OP-001": [
    "检查 application_instruction 中 5 个必填说明项：使用许可、目标应用场景、评估方法、基准测试结果、典型应用案例。",
    "已填写数量 = 非空必填项数量；总项数 = 5。",
    "得分 = 已填写数量 / 总项数 × 100。"
  ],
  "DQ-005-OP-001": [
    "文件可读率 = 可读取文件数 / 文件总数。",
    "Schema 匹配率 = Schema 字段完整覆盖的文件数 / 文件总数。",
    "得分 = (文件可读率 + Schema 匹配率) / 2 × 100。"
  ],
  "DQ-005-OP-002": [
    "检查单元格总数 = 样本数 × Schema 字段数。",
    "类型违规率 = 类型违规单元格数 / 检查单元格总数。",
    "得分 = (1 - 类型违规率) × 100。"
  ],
  "DQ-006-OP-001": [
    "对样本拼接文本命中风险词、手机号、身份证号等规则。",
    "风险样本占比 = 命中风险样本数 / 样本总数。",
    "得分 = (1 - 风险样本占比) × 100。"
  ],
  "DQ-006-OP-002": [
    "敏感字段数 = 字段名命中内置敏感属性关键词或 sensitive_fields 配置的字段数量。",
    "敏感字段比例 = 敏感字段数 / Schema 字段总数。",
    "得分 = (1 - 敏感字段比例) × 100。"
  ],
  "DQ-007-OP-001": [
    "标注覆盖率 = 已标注样本数 / 样本总数。",
    "标签规范率 = 1 - 非法标签数 / 已标注样本数。",
    "得分 = (标注覆盖率 + 标签规范率) / 2 × 100。"
  ],
  "DQ-007-OP-002": [
    "文档完备度 = 标注规则和处理流程均填写时为 1，否则按缺失情况扣减。",
    "类别配置完备度 = labels.classes 非空时为 1，否则为 0。",
    "得分 = (文档完备度 + 类别配置完备度) / 2 × 100。"
  ],
  "DQ-008-OP-001": [
    "必填单元格总数 = 样本数 × 必填字段数。",
    "缺失率 = 必填缺失单元格数 / 必填单元格总数。",
    "得分 = (1 - 缺失率) × 100。"
  ],
  "DQ-008-OP-002": [
    "检查单元格总数 = 样本数 × Schema 字段数。",
    "全字段缺失率 = 缺失单元格数 / 检查单元格总数。",
    "得分 = (1 - 全字段缺失率) × 100。"
  ],
  "DQ-008-OP-003": [
    "逐字段统计非空样本数和唯一值数量。",
    "常值字段 = 非空样本数等于样本总数，且唯一值数量不超过 1 的字段。",
    "得分 = (1 - 常值字段数 / 字段总数) × 100。"
  ],
  "DQ-009-OP-001": [
    "来源说明得分：数据来源和采集方法均填写则为 1，否则为 0。",
    "标识完整率 = 样本 ID 非空数量 / 样本总数；标识唯一率 = 唯一 ID 数量 / 非空 ID 数量。",
    "得分 = (来源说明得分 + 标识完整率 + 标识唯一率) / 3 × 100。"
  ],
  "DQ-010-OP-001": [
    "根据标签找到对应关键词集合，并在描述文本字段中做关键词命中检查。",
    "一致率 = 标签关键词命中的样本数 / 已检查样本数。",
    "得分 = 一致率 × 100。"
  ],
  "DQ-011-OP-001": [
    "样本领域命中率 = 命中领域关键词的样本数 / 检查样本数。",
    "类型描述得分：数据集类型描述包含行业、交通、结构化、专识等关键词时取 1，否则取 0.8。",
    "得分 = (样本领域命中率 + 类型描述得分) / 2 × 100。"
  ],
  "DQ-012-OP-001": [
    "对每行按字段值生成 SHA-256 指纹，完全相同指纹视为重复。",
    "重复率 = 重复样本数 / 样本总数。",
    "得分 = (1 - 重复率) × 100。"
  ],
  "DQ-012-OP-002": [
    "推断或读取文本字段，检查非空文本是否低于 min_text_length 阈值。",
    "异常短文本率 = 异常短文本数 / 检查文本数。",
    "得分 = (1 - 异常短文本率) × 100。"
  ],
  "DQ-012-OP-003": [
    "将每条文本转换为 Token 集合。",
    "若当前样本与任一历史样本的 Jaccard 相似度 >= near_duplicate_threshold，则计为近似重复。",
    "得分 = (1 - 近似重复数 / 检查文本数) × 100。"
  ],
  "DQ-012-OP-004": [
    "词项多样性 = 唯一Token数 / 文本Token总数。",
    "当前目标值为 35%，高于目标值按满分处理。",
    "得分 = min(词项多样性 / 35%, 1) × 100。"
  ],
  "MA-013-OP-001": [
    "类别覆盖率 = 已出现类别数 / 预期类别数。",
    "归一化分布熵 = -Σ(pᵢ × ln pᵢ) / ln(已出现类别数)。",
    "得分 = (类别覆盖率 + 归一化分布熵) / 2 × 100；未配置预期类别时仅使用分布熵。"
  ],
  "MA-013-OP-002": [
    "词汇多样性 = 唯一Token数 / 文本Token总数。",
    "达标率 = 词汇多样性 / minimum_lexical_diversity，上限截断为 1。",
    "得分 = 达标率 × 100。"
  ],
  "MA-014-OP-001": [
    "样本规模达标率 = 实际样本数 / minimum_samples，上限截断为 1。",
    "得分 = 样本规模达标率 × 100。",
    "未配置 minimum_samples 时默认认为规模门槛达标。"
  ],
  "MA-014-OP-002": [
    "Token 规模达标率 = 文本Token总数 / minimum_tokens，上限截断为 1。",
    "得分 = Token 规模达标率 × 100。",
    "未配置 minimum_tokens 时不强行扣分，只降低算子置信度并展示当前 Token 规模。"
  ],
  "MA-014-OP-003": [
    "最小/最大类别样本比 = 最少样本类别数 / 最多样本类别数。",
    "长尾达标率 = 最小/最大类别样本比 / minimum_class_balance_ratio，上限截断为 1。",
    "得分 = 长尾达标率 × 100。"
  ],
  "MA-015-OP-001": [
    "最新样本距今天数 = 当前日期 - 时间字段最大值。",
    "时效达标率 = 1 - 最新样本距今天数 / max_age_days，低于 0 时截断为 0。",
    "得分 = 时效达标率 × 100。缺少时间配置时给 60 分预警分。"
  ],
  "MA-015-OP-002": [
    "时间覆盖天数 = 时间字段最大值 - 时间字段最小值。",
    "跨度达标率 = 时间覆盖天数 / minimum_time_span_days，上限截断为 1。",
    "得分 = 跨度达标率 × 100；未配置最低跨度要求时只展示跨度并降低置信度。"
  ],
  "MA-016-OP-001": [
    "关键字段完整率 = 1 - 关键标注字段缺失单元格数 / 关键标注字段单元格总数。",
    "标签合法性代理 = 1 - 非法标签数 / 样本总数。",
    "得分 = (关键字段完整率 + 标签合法性代理) / 2 × 100。"
  ],
  "MA-017-OP-001": [
    "文件可读率 = 可读取文件数 / 文件总数。",
    "必填字段完整率 = 1 - 必填缺失单元格数 / 必填单元格总数。",
    "样本规模达标率 = 实际样本数 / minimum_samples，上限截断为 1；标签可用性有标签分布为 1，否则为 0。",
    "得分 = (文件可读率 + 必填字段完整率 + 样本规模达标率 + 标签可用性) / 4 × 100。"
  ],
  "MA-017-OP-002": [
    "读取画像中的平均文本Token数。",
    "若平均值低于 min_average_text_tokens，得分 = 平均值 / 下限 × 100。",
    "若平均值高于 max_average_text_tokens，得分 = 上限 / 平均值 × 100；落在区间内为 100 分。"
  ]
};

const pageStorageKey = "dataeval.currentPage";

const state = {
  platform: null,
  currentPage: readStoredPage(),
  selectedDatasetId: null,
  selectedResultId: null,
  datasetQuery: "",
  resultQuery: "",
  operatorQuery: "",
  evaluationManifestPath: "",
  selectedOperatorIds: [],
  evaluationRun: null
};

bindNavigation();
bindFilters();
bindEvaluationControls();
bindOperatorModal();
bindPageActions();
loadPlatform();

function bindNavigation() {
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.addEventListener("click", () => {
      switchPage(button.dataset.page);
    });
  });
}

function bindPageActions() {
  document.body.addEventListener("click", (event) => {
    const pageButton = event.target.closest("[data-page]");
    if (pageButton && !pageButton.classList.contains("nav-item")) {
      switchPage(pageButton.dataset.page);
    }
  });
}

function bindFilters() {
  document.querySelector("#dataset-search").addEventListener("input", (event) => {
    state.datasetQuery = event.target.value.trim();
    renderDatasetList();
  });

  document.querySelector("#result-search").addEventListener("input", (event) => {
    state.resultQuery = event.target.value.trim();
    renderResultList();
  });

  const operatorSearch = document.querySelector("#operator-search");
  if (operatorSearch) {
    operatorSearch.addEventListener("input", (event) => {
      state.operatorQuery = event.target.value.trim();
      renderOperatorTree();
    });
  }
}

function bindEvaluationControls() {
  document.querySelector("#evaluation-dataset").addEventListener("change", (event) => {
    state.selectedDatasetId = event.target.value || null;
    syncEvaluationManifestPath({ force: true });
    renderDatasetList();
    renderDatasetDetail();
    renderEvaluationPage();
  });

  document.querySelector("#evaluation-manifest-path").addEventListener("input", (event) => {
    state.evaluationManifestPath = event.target.value;
    renderEvaluationActionState();
  });

  document.querySelector("#evaluation-operator-picker").addEventListener("change", (event) => {
    const checkbox = event.target.closest("[data-evaluation-operator-id]");
    if (!checkbox) {
      return;
    }
    toggleEvaluationOperator(checkbox.dataset.evaluationOperatorId, checkbox.checked);
  });

  document.querySelector("#evaluation-submit").addEventListener("click", () => {
    runEvaluation();
  });

  document.querySelector("#evaluation-refresh-tasks").addEventListener("click", () => {
    loadPlatform({ preserveManifestPath: true });
  });
}

function bindOperatorModal() {
  document.body.addEventListener("click", (event) => {
    const openButton = event.target.closest("[data-operator-id]");
    if (openButton) {
      event.preventDefault();
      showOperatorDetail(openButton.dataset.operatorId);
      return;
    }

    const closeButton = event.target.closest("[data-close-operator-modal]");
    if (closeButton) {
      event.preventDefault();
      closeOperatorDetail();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeOperatorDetail();
    }
  });
}

function loadPlatform(options = {}) {
  const preferredDatasetId = options.preferredDatasetId ?? state.selectedDatasetId;
  const preferredResultId = options.preferredResultId ?? state.selectedResultId;
  const preferredGeneratedAt = options.preferredGeneratedAt ?? null;
  const preserveManifestPath = options.preserveManifestPath ?? true;

  return fetchPlatformData()
    .then((platform) => {
      state.platform = platform;
      state.selectedDatasetId = resolvePreferredDatasetId(state.platform.datasets, preferredDatasetId);
      state.selectedResultId = resolvePreferredResultId(
        state.platform.results,
        preferredResultId,
        state.selectedDatasetId,
        preferredGeneratedAt
      );
      syncEvaluationManifestPath({ preserveCurrent: preserveManifestPath });
      renderPlatform();
      return platform;
    })
    .catch((error) => {
      const statusRoot = document.querySelector("#run-status");
      if (statusRoot) {
        statusRoot.textContent = `平台数据加载失败：${error.message}`;
      }
      throw error;
    });
}

function fetchPlatformData() {
  return fetch(platformApiPath)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    })
    .then((payload) => buildPlatformData(payload.latest_report, payload, { apiAvailable: true, dataSource: "api" }))
    .catch(() => {
      return fetchFallbackReport()
        .then((report) => buildPlatformData(report, null, { apiAvailable: false, dataSource: "report" }));
    });
}

function fetchFallbackReport(index = 0) {
  const path = reportFallbackPaths[index];
  if (!path) {
    throw new Error("本地回退报告不存在");
  }
  return fetch(path)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    })
    .catch((error) => {
      if (index >= reportFallbackPaths.length - 1) {
        throw error;
      }
      return fetchFallbackReport(index + 1);
    });
}

function buildPlatformData(report, apiPayload = null, meta = {}) {
  const tasks = (apiPayload?.tasks ?? []).map(normalizeApiTask);
  if (!report) {
    return buildEmptyPlatformData(apiPayload, meta);
  }

  const dataset = {
    id: report.dataset["数据集ID"],
    name: report.dataset["名称"],
    displayName: buildDatasetDisplayName(report.dataset["名称"]),
    domain: report.dataset["领域"],
    type: report.dataset["类型"],
    sampleCount: report.summary["样本数"],
    finalScore: report.summary["总评分"],
    riskLevel: report.summary["风险等级"],
    highQualityCandidate: report.summary["高质量候选"],
    evaluatedAt: report.generated_at,
    manifestPath: "",
    detailSections: buildDatasetDetailSections({
      id: report.dataset["数据集ID"],
      name: report.dataset["名称"],
      domain: report.dataset["领域"],
      type: report.dataset["类型"],
      sampleCount: report.summary["样本数"],
      finalScore: report.summary["总评分"],
      riskLevel: report.summary["风险等级"],
      highQualityCandidate: report.summary["高质量候选"],
      manifestPath: "",
      evaluatedAt: report.generated_at
    }),
    dimensions: Object.values(report.dimensions).map((dimension) => ({
      name: dimension.name,
      score: dimension.score,
      covered: `${dimension.covered_indicator_count}/${dimension.indicator_count}`
    }))
  };

  const operators = [];
  Object.values(report.dimensions).forEach((dimension) => {
    dimension.indicators.forEach((indicator) => {
      if (indicator.operators.length === 0) {
        operators.push({
          id: `${indicator.id}-EMPTY`,
          dimensionName: dimension.name,
          indicatorCode: indicator.code,
          indicatorName: indicator.name,
          operatorName: "",
          status: "待实现",
          source: "report"
        });
        return;
      }
      indicator.operators.forEach((operator) => {
        operators.push({
          id: operator.operator_id,
          dimensionName: dimension.name,
          indicatorCode: indicator.code,
          indicatorName: indicator.name,
          operatorName: operator.operator_name,
          status: operator.status,
          source: "report"
        });
      });
    });
  });

  const results = [
    {
      id: `${dataset.id}#${report.generated_at}`,
      datasetId: dataset.id,
      datasetName: dataset.name,
      datasetDisplayName: dataset.displayName,
      domain: dataset.domain,
      finalScore: report.summary["总评分"],
      riskLevel: report.summary["风险等级"],
      highQualityCandidate: report.summary["高质量候选"],
      evaluatedAt: report.generated_at,
      dimensions: report.dimensions
    }
  ];

  const apiDatasets = apiPayload?.datasets?.length ? apiPayload.datasets.map((item) => normalizeApiDataset(item, report)) : null;
  const apiResults = apiPayload?.reports?.length ? apiPayload.reports.map((item) => normalizeApiResult(item, report)) : null;
  const apiOperators = apiPayload?.operators?.length ? apiPayload.operators.map(normalizeApiOperator) : null;

  return {
    report,
    datasets: apiDatasets ?? [dataset],
    results: apiResults ?? results,
    operators: apiOperators ?? operators,
    tasks,
    apiAvailable: Boolean(meta.apiAvailable),
    dataSource: meta.dataSource ?? "report",
    stats: {
      datasetCount: apiDatasets?.length ?? 1,
      resultCount: apiResults?.length ?? results.length,
      implementedOperatorCount: apiOperators?.length ?? operators.filter((item) => item.operatorName).length,
      totalOperatorCount: apiOperators?.length ?? operators.length,
      totalIndicatorCount: report.summary["指标总数"],
      coveredIndicatorCount: report.summary["已覆盖指标数"],
      dimensionCount: Object.keys(report.dimensions).length,
      taskCount: tasks.length
    }
  };
}

function buildEmptyPlatformData(apiPayload = null, meta = {}) {
  const apiOperators = apiPayload?.operators?.length ? apiPayload.operators.map(normalizeApiOperator) : [];
  const tasks = (apiPayload?.tasks ?? []).map(normalizeApiTask);
  return {
    report: null,
    datasets: (apiPayload?.datasets ?? []).map((item) => normalizeApiDataset(item)),
    results: (apiPayload?.reports ?? []).map((item) => normalizeApiResult(item)),
    operators: apiOperators,
    tasks,
    apiAvailable: Boolean(meta.apiAvailable),
    dataSource: meta.dataSource ?? "report",
    stats: {
      datasetCount: apiPayload?.datasets?.length ?? 0,
      resultCount: apiPayload?.reports?.length ?? 0,
      implementedOperatorCount: apiOperators.length,
      totalOperatorCount: apiOperators.length,
      totalIndicatorCount: 0,
      coveredIndicatorCount: 0,
      dimensionCount: 0,
      taskCount: tasks.length
    }
  };
}

function normalizeApiDataset(item, report = null) {
  const isLatestDataset = report ? item.id === report.dataset["数据集ID"] : false;
  return {
    id: item.id,
    name: item.name,
    displayName: buildDatasetDisplayName(item.name),
    domain: item.domain,
    type: item.dataset_type,
    sampleCount: isLatestDataset ? report.summary["样本数"] : "",
    finalScore: item.latest_score ?? null,
    riskLevel: item.latest_risk_level ?? "暂无评估",
    highQualityCandidate: Boolean(item.high_quality_candidate),
    evaluatedAt: item.latest_generated_at,
    manifestPath: item.manifest_path ?? "",
    samplePreview: item.sample_preview ?? [],
    samplePreviewColumns: item.sample_preview_columns ?? [],
    samplePreviewSource: item.sample_preview_source ?? "",
    detailSections: buildDatasetDetailSections({
      id: item.id,
      name: item.name,
      domain: item.domain,
      type: item.dataset_type,
      sampleCount: isLatestDataset ? report.summary["样本数"] : "暂无",
      finalScore: item.latest_score == null ? "暂无" : Number(item.latest_score).toFixed(1),
      riskLevel: item.latest_risk_level ?? "暂无评估",
      highQualityCandidate: Boolean(item.high_quality_candidate),
      manifestPath: item.manifest_path,
      samplePreview: item.sample_preview ?? [],
      samplePreviewColumns: item.sample_preview_columns ?? [],
      samplePreviewSource: item.sample_preview_source ?? "",
      evaluatedAt: item.latest_generated_at
    }),
    dimensions: isLatestDataset
      ? Object.values(report.dimensions).map((dimension) => ({
          name: dimension.name,
          score: dimension.score,
          covered: `${dimension.covered_indicator_count}/${dimension.indicator_count}`
        }))
      : []
  };
}

function normalizeApiTask(item) {
  return {
    id: String(item.id),
    datasetId: item.dataset_id,
    datasetName: item.dataset_name,
    datasetDisplayName: buildDatasetDisplayName(item.dataset_name),
    status: item.status,
    createdAt: item.created_at,
    finishedAt: item.finished_at,
    reportId: item.report_id,
    message: item.message
  };
}

function normalizeApiResult(item, report = null) {
  const isLatestReport =
    report && item.dataset_id === report.dataset["数据集ID"] && item.generated_at === report.generated_at;
  return {
    id: String(item.id),
    datasetId: item.dataset_id,
    datasetName: item.dataset_name,
    datasetDisplayName: buildDatasetDisplayName(item.dataset_name),
    domain: item.domain,
    finalScore: Number(item.final_score),
    riskLevel: item.risk_level,
    highQualityCandidate: Boolean(item.high_quality_candidate),
    evaluatedAt: item.generated_at,
    dimensions: isLatestReport ? report.dimensions : {}
  };
}

function normalizeApiOperator(item) {
  return {
    id: item.id,
    dimensionName: item.dimension_name,
    indicatorCode: item.indicator_id,
    indicatorName: item.indicator_name,
    operatorName: item.name,
    status: item.status,
    source: item.source
  };
}

function renderPlatform() {
  renderRunStatus();
  renderOverview();
  renderDatasetPage();
  renderDatasetDetail();
  renderEvaluationPage();
  renderEvaluationStatusPage();
  renderResultsPage();
  renderResultDetail();
  renderOperatorStats();
  renderOperatorTree();
  switchPage(state.currentPage);
}

function switchPage(page) {
  if (!pageMeta[page]) {
    page = "overview";
  }
  state.currentPage = page;
  writeStoredPage(page);
  const navPage = resolveNavPage(page);
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === navPage);
  });
  document.querySelectorAll(".page").forEach((section) => {
    section.classList.toggle("active", section.id === `page-${page}`);
  });
}

function resolveNavPage(page) {
  if (page === "dataset-detail") {
    return "datasets";
  }
  if (page === "evaluation-status") {
    return "evaluation";
  }
  if (page === "result-detail") {
    return "results";
  }
  return page;
}

function readStoredPage() {
  const stored = window.localStorage.getItem(pageStorageKey);
  return pageMeta[stored] ? stored : "overview";
}

function writeStoredPage(page) {
  window.localStorage.setItem(pageStorageKey, page);
}

function renderOverview() {
  const { stats, datasets, report } = state.platform;
  renderOverviewHero();
  const statItems = [
    ["数据集数量", String(stats.datasetCount)],
    ["评估结果数量", String(stats.resultCount)],
    ["已实现算子数量", String(stats.implementedOperatorCount)],
    ["指标覆盖情况", `${stats.coveredIndicatorCount}/${stats.totalIndicatorCount}`]
  ];

  document.querySelector("#overview-stats").innerHTML = statItems
    .map(
      ([label, value]) => `
        <article class="stat-card">
          <span>${label}</span>
          <strong>${value}</strong>
        </article>
      `
    )
    .join("");

  const summaryItems = [
    ["最近评估数据集", datasets[0]?.name ?? ""],
    ["最近评估时间", report ? formatDate(report.generated_at) : "暂无"],
    ["当前总评分", report ? report.summary["总评分"].toFixed(1) : "暂无"],
    ["当前风险等级", report ? report.summary["风险等级"] : "暂无"],
    ["三大类数量", String(stats.dimensionCount)],
    ["已覆盖指标", `${stats.coveredIndicatorCount} 项`]
  ];

  document.querySelector("#overview-summary").innerHTML = summaryItems
    .map(
      ([label, value]) => `
        <div class="summary-row">
          <span>${label}</span>
          <strong>${value || "空"}</strong>
        </div>
      `
    )
    .join("");
}

function renderOverviewHero() {
  const root = document.querySelector("#overview-hero");
  const { report, datasets, stats, tasks } = state.platform;
  const latestDataset = datasets[0];

  if (!report) {
    root.innerHTML = `
      <div class="hero-primary">
        <p class="eyebrow">质量态势总览</p>
        <h2>当前还没有可展示的评估结果</h2>
        <p>启动一次自动化评估后，这里会展示总评分、风险等级、维度得分和任务运行态势。</p>
      </div>
      <div class="hero-side-panel">
        <div class="hero-side-card">
          <span>当前状态</span>
          <strong>等待评估</strong>
          <p>可先前往“自动化评估”页面，用 manifest 路径发起首轮评估。</p>
        </div>
      </div>
    `;
    return;
  }

  const dimensionCards = Object.values(report.dimensions)
    .map(
      (dimension) => `
        <div class="dimension-score-card">
          <span>${dimension.name}</span>
          <strong>${dimension.score.toFixed(1)}</strong>
          <em>${dimension.covered_indicator_count}/${dimension.indicator_count} 项</em>
        </div>
      `
    )
    .join("");

  const recentTasks = tasks.slice(0, 2)
    .map(
      (task) => `
        <div class="hero-task-row">
          <div>
            <span>${task.datasetName}</span>
            <strong>${task.status}</strong>
          </div>
          <em>${formatDate(task.finishedAt || task.createdAt)}</em>
        </div>
      `
    )
    .join("");

  root.innerHTML = `
    <div class="hero-primary">
      <p class="eyebrow">质量态势总览</p>
      <h2>${latestDataset?.displayName ?? buildDatasetDisplayName(report.dataset["名称"])}</h2>
      <p>围绕《高质量数据集 质量评测规范》的三大类、十七项指标，持续跟踪当前数据集的质量成熟度、风险态势和算子覆盖情况。</p>
      <div class="hero-kpis">
        <div class="hero-kpi-card">
          <span>最近评估时间</span>
          <strong>${formatDate(report.generated_at)}</strong>
        </div>
        <div class="hero-kpi-card">
          <span>最近任务数</span>
          <strong>${stats.taskCount}</strong>
        </div>
        <div class="hero-kpi-card">
          <span>已接入算子</span>
          <strong>${stats.implementedOperatorCount}</strong>
        </div>
      </div>
      <div class="hero-dimension-strip">${dimensionCards}</div>
    </div>
    <div class="hero-side-panel">
      <div class="hero-score-panel">
        <span>当前总评分</span>
        <strong>${report.summary["总评分"].toFixed(1)}</strong>
        <em>${report.summary["风险等级"]}</em>
        <p>${report.summary["高质量候选"] ? "已满足高质量候选门槛，可作为优先展示对象。" : "尚未达到高质量候选门槛，建议继续优化低分指标。"}</p>
      </div>
      <div class="hero-side-card">
        <span>任务快照</span>
        <strong>${tasks.length ? "最近执行记录" : "暂无任务记录"}</strong>
        <div class="hero-task-list">
          ${recentTasks || `<p>当前还没有更多任务记录。</p>`}
        </div>
      </div>
    </div>
  `;
}

function renderDatasetPage() {
  renderDatasetList();
}

function renderDatasetList() {
  const root = document.querySelector("#dataset-list");
  const items = state.platform.datasets.filter((dataset) => matchesDataset(dataset, state.datasetQuery));
  if (items.length === 0) {
    root.innerHTML = renderEmptyRow("当前没有匹配的数据集。");
    return;
  }

  root.innerHTML = items
    .map((dataset) => {
      const selected = dataset.id === state.selectedDatasetId ? "selected" : "";
      return `
        <button class="list-row dataset-columns ${selected}" type="button" data-dataset-id="${dataset.id}">
          <span class="list-primary">
            <strong>${dataset.displayName}</strong>
            <em>${dataset.id}</em>
          </span>
          <span>${dataset.domain}</span>
          <span>${dataset.type}</span>
          <span>${dataset.sampleCount || "暂无"}</span>
          <span>${renderDatasetState(dataset)}</span>
        </button>
      `;
    })
    .join("");

  root.querySelectorAll("[data-dataset-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedDatasetId = button.dataset.datasetId;
      syncEvaluationManifestPath({ force: true });
      renderDatasetList();
      renderDatasetDetail();
      renderEvaluationPage();
      switchPage("dataset-detail");
    });
  });
}

function renderDatasetDetail() {
  const root = document.querySelector("#dataset-detail");
  const dataset = state.platform.datasets.find((item) => item.id === state.selectedDatasetId);
  if (!dataset) {
    root.innerHTML = renderEmptyBlock("暂无数据集详情", "当前没有可展示的数据集详情。");
    return;
  }

  root.innerHTML = `
    <section class="dataset-detail-overview">
      <div class="dataset-detail-header">
        <div>
          <p class="eyebrow">数据集详情</p>
          <h3>${dataset.displayName}</h3>
          ${dataset.displayName !== dataset.name ? `<p class="dataset-detail-fullname">${dataset.name}</p>` : ""}
          <p>${dataset.domain} · ${dataset.type}</p>
        </div>
        <div class="dataset-detail-kpis">
          <div class="dataset-kpi-card">
            <span>样本量</span>
            <strong>${dataset.sampleCount || "暂无"}</strong>
          </div>
          <div class="dataset-kpi-card">
            <span>最近评分</span>
            <strong>${dataset.finalScore == null ? "暂无" : Number(dataset.finalScore).toFixed(1)}</strong>
          </div>
        </div>
      </div>
      <div class="dataset-detail-sections">
        ${dataset.detailSections.map(renderDatasetDetailSection).join("")}
      </div>
      ${renderDatasetSamplePreview(dataset)}
    </section>
    <div class="subpanel">
      <div class="subpanel-head">
        <h3>大类得分概览</h3>
      </div>
      <div class="summary-list">
        ${dataset.dimensions
          .map(
            (dimension) => `
              <div class="summary-row">
                <span>${dimension.name}</span>
                <strong>${dimension.score.toFixed(1)} 分 · ${dimension.covered}</strong>
              </div>
            `
          )
          .join("")}
      </div>
    </div>
  `;
}

function buildDatasetDetailSections(dataset) {
  return [
    {
      title: "基础信息",
      items: [
        ["数据集 ID", dataset.id],
        ["数据集名称", dataset.name],
        ["所属领域", dataset.domain],
        ["数据类型", dataset.type]
      ]
    },
    {
      title: "接入与规模",
      items: [
        ["样本量", dataset.sampleCount || "暂无"],
        ["Manifest 路径", dataset.manifestPath || "暂无"],
        ["获取方式", dataset.manifestPath ? "本地 manifest 驱动接入" : "待补充"],
        ["数据格式", inferDatasetFormat(dataset.manifestPath)],
        ["样例来源", dataset.samplePreviewSource || "暂无"],
        ["样例条数", dataset.samplePreview?.length ? `${dataset.samplePreview.length} 条` : "暂无"]
      ]
    },
    {
      title: "评估状态",
      items: [
        ["最近评分", dataset.finalScore == null ? "暂无" : Number(dataset.finalScore).toFixed(1)],
        ["风险等级", dataset.riskLevel ?? "暂无评估"],
        ["高质量候选", dataset.highQualityCandidate ? "是" : "否"],
        ["最近评估时间", dataset.evaluatedAt ? formatDate(dataset.evaluatedAt) : "暂无"]
      ]
    }
  ];
}

function renderDatasetSamplePreview(dataset) {
  const rows = dataset.samplePreview ?? [];
  const columns = dataset.samplePreviewColumns?.length ? dataset.samplePreviewColumns : rows[0] ? Object.keys(rows[0]) : [];
  if (!rows.length || !columns.length) {
    return `
      <section class="dataset-info-section dataset-sample-section">
        <div class="dataset-info-section-head">
          <h4>样例展示</h4>
        </div>
        <div class="empty-block">
          <strong>暂无样例数据</strong>
          <p>当前数据集未返回可展示的样例行。</p>
        </div>
      </section>
    `;
  }

  return `
    <section class="dataset-info-section dataset-sample-section">
      <div class="dataset-info-section-head">
        <h4>样例展示</h4>
      </div>
      <div class="sample-table-wrap">
        <table class="sample-table">
          <thead>
            <tr>
              ${columns.map((column) => `<th>${escapeHtml(column)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (row) => `
                  <tr>
                    ${columns.map((column) => `<td>${escapeHtml(row[column] ?? "")}</td>`).join("")}
                  </tr>
                `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderDatasetDetailSection(section) {
  return `
    <section class="dataset-info-section">
      <div class="dataset-info-section-head">
        <h4>${section.title}</h4>
      </div>
      <div class="dataset-info-list">
        ${section.items
          .map(
            ([label, value]) => `
              <div class="dataset-info-row">
                <span>${label}</span>
                <strong>${value || "暂无"}</strong>
              </div>
            `
          )
          .join("")}
      </div>
    </section>
  `;
}

function inferDatasetFormat(manifestPath) {
  if (!manifestPath) {
    return "待补充";
  }
  if (manifestPath.endsWith(".json")) {
    return "Manifest JSON";
  }
  return "本地文件";
}

function renderEvaluationPage() {
  ensureEvaluationOperatorSelection();
  const select = document.querySelector("#evaluation-dataset");
  select.innerHTML = state.platform.datasets.length
    ? state.platform.datasets
        .map((dataset) => `<option value="${dataset.id}">${dataset.displayName}</option>`)
        .join("")
    : `<option value="">未登记数据集，可直接输入 manifest 路径</option>`;
  select.value = state.selectedDatasetId ?? state.platform.datasets[0]?.id ?? "";

  const manifestInput = document.querySelector("#evaluation-manifest-path");
  if (document.activeElement !== manifestInput) {
    manifestInput.value = state.evaluationManifestPath;
  }

  document.querySelector("#evaluation-operator-picker").innerHTML = state.platform.report
    ? Object.values(state.platform.report.dimensions)
        .map((dimension) => renderEvaluationDimension(dimension))
        .join("")
    : renderEmptyBlock("暂无评估指标", "当前还没有可用于展示的最近评估报告。");

  renderEvaluationQuickStats();

  renderEvaluationActionState();
}

function renderEvaluationQuickStats() {
  const root = document.querySelector("#evaluation-quick-stats");
  const report = state.platform.report;
  const latestTask = state.platform.tasks[0];
  const items = [
    ["当前总评分", report ? `${report.summary["总评分"].toFixed(2)} 分` : "暂无报告"],
    ["高风险焦点", report ? weakestDimensionLabel(report) : "等待评估"],
    ["最近任务", latestTask ? latestTask.status : "暂无任务"],
    ["算子覆盖", `${state.platform.stats.implementedOperatorCount} / ${state.platform.stats.totalOperatorCount}`]
  ];

  root.innerHTML = items
    .map(
      ([label, value]) => `
        <article class="evaluation-quick-card">
          <span>${label}</span>
          <strong>${value}</strong>
        </article>
      `
    )
    .join("");
}

function renderEvaluationDimension(dimension) {
  const indicatorItems = dimension.indicators
    .map((indicator) => {
      const operators = indicator.operators.length
        ? indicator.operators
            .map(
              (operator) => `
                <div class="operator-token">
                  <label class="operator-token-toggle">
                    <input
                      type="checkbox"
                      data-evaluation-operator-id="${operator.operator_id}"
                      ${state.selectedOperatorIds.includes(operator.operator_id) ? "checked" : ""}
                    />
                    <span class="operator-token-check"></span>
                    <div class="operator-token-body">
                      <span class="operator-token-id">${operator.operator_id}</span>
                      <strong>${operator.operator_name}</strong>
                    </div>
                  </label>
                </div>
              `
            )
            .join("")
        : `<div class="empty-inline">当前指标尚无可选算子</div>`;

      return `
        <article class="evaluation-indicator-card">
          <div class="evaluation-indicator-head">
            <div>
              <div class="evaluation-indicator-title">
                <span class="indicator-index">${indicator.code}</span>
                <strong>${indicator.name}</strong>
              </div>
              <p>${indicator.definition}</p>
            </div>
            <div class="evaluation-indicator-side">
              <span class="indicator-score-chip ${riskClass[indicator.risk_level] || "pending"}">${indicator.score.toFixed(1)} 分</span>
              <span class="indicator-meta-chip">${indicator.operator_count} 个算子</span>
            </div>
          </div>
          <div class="picker-content operator-token-list">${operators}</div>
        </article>
      `;
    })
    .join("");

  return `
    <section class="picker-section picker-dimension-card">
      <div class="picker-head">
        <div>
          <strong>${dimension.name}</strong>
          <p class="picker-head-note">${dimension.description}</p>
        </div>
        <div class="picker-head-metrics">
          <span class="indicator-score-chip ${riskClass[dimension.risk_level] || "pending"}">${dimension.score.toFixed(1)} 分</span>
          <span>${dimension.covered_indicator_count}/${dimension.indicator_count} 项已覆盖</span>
        </div>
      </div>
      <div class="evaluation-indicator-grid">${indicatorItems}</div>
    </section>
  `;
}

function renderResultsPage() {
  renderResultsHero();
  const stats = [
    ["已完成评估数据集", String(state.platform.stats.resultCount)],
    ["当前平均总评分", averageScore(state.platform.results).toFixed(1)],
    ["高质量候选数量", String(state.platform.results.filter((item) => item.highQualityCandidate).length)],
    ["已覆盖指标数", `${state.platform.stats.coveredIndicatorCount}/${state.platform.stats.totalIndicatorCount}`]
  ];

  document.querySelector("#result-stats").innerHTML = stats
    .map(
      ([label, value]) => `
        <article class="stat-card">
          <span>${label}</span>
          <strong>${value}</strong>
        </article>
      `
    )
    .join("");

  renderResultList();
}

function renderResultsHero() {
  const root = document.querySelector("#results-hero");
  const latestResult = state.platform.results[0];
  const report = state.platform.report;

  if (!latestResult || !report) {
    root.innerHTML = renderEmptyBlock("暂无结果总览", "当前尚未生成评估结果，完成一次评估后这里会展示分数快照和风险概况。");
    return;
  }

  const summaryItems = Object.values(report.dimensions)
    .map(
      (dimension) => `
        <div class="result-summary-pill">
          <span>${dimension.name}</span>
          <strong>${dimension.score.toFixed(1)}</strong>
        </div>
      `
    )
    .join("");

  root.innerHTML = `
    <div class="results-hero-main">
      <p class="eyebrow">评估结果快照</p>
      <h2>${latestResult.datasetDisplayName || buildDatasetDisplayName(latestResult.datasetName)}</h2>
      <p>最近一次评估结果已入库，可从总评分、风险等级、候选状态和三大类分项得分角度快速复盘当前数据集质量水平。</p>
      <div class="results-hero-pills">${summaryItems}</div>
    </div>
    <div class="results-hero-score">
      <span>总评分</span>
      <strong>${latestResult.finalScore.toFixed(1)}</strong>
      ${renderRiskPill(latestResult.riskLevel)}
      <em>${latestResult.highQualityCandidate ? "高质量候选已达成" : "仍需继续优化"}</em>
    </div>
  `;
}

function renderEvaluationTaskList() {
  const root = document.querySelector("#evaluation-task-list");
  const cards = [];

  if (state.evaluationRun) {
    cards.push(renderCurrentRunCard(state.evaluationRun));
    if (state.evaluationRun.status === "success" && state.evaluationRun.report) {
      cards.push(renderCurrentRunResultCard(state.evaluationRun.report));
    }
  }

  state.platform.tasks.slice(0, 6).forEach((task) => {
    cards.push(renderTaskCard(task));
  });

  if (!cards.length) {
    root.innerHTML = renderEmptyBlock("暂无任务记录", "发起一次评估后，最近任务和状态会显示在这里。");
    return;
  }

  root.innerHTML = cards.join("");
}

function renderResultList() {
  const root = document.querySelector("#result-list");
  const items = state.platform.results.filter((result) => matchesResult(result, state.resultQuery));
  if (items.length === 0) {
    root.innerHTML = renderEmptyRow("当前没有匹配的评估结果。");
    return;
  }

  root.innerHTML = items
    .map((result) => {
      const selected = result.id === state.selectedResultId ? "selected" : "";
      return `
        <button class="list-row result-columns ${selected}" type="button" data-result-id="${result.id}">
          <span class="list-primary">
            <strong>${result.datasetDisplayName || buildDatasetDisplayName(result.datasetName)}</strong>
            <em>${result.datasetId}</em>
          </span>
          <span>${result.finalScore.toFixed(1)}</span>
          <span>${result.riskLevel}</span>
          <span>${result.highQualityCandidate ? "是" : "否"}</span>
          <span>${formatDate(result.evaluatedAt)}</span>
        </button>
      `;
    })
    .join("");

  root.querySelectorAll("[data-result-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedResultId = button.dataset.resultId;
      renderResultList();
      renderResultDetail();
      switchPage("result-detail");
    });
  });
}

function renderResultDetail() {
  const root = document.querySelector("#result-detail");
  const result = state.platform.results.find((item) => item.id === state.selectedResultId);
  if (!result) {
    root.innerHTML = renderEmptyBlock("暂无结果详情", "当前没有可展示的评估结果详情。");
    return;
  }

  root.innerHTML = `
    <section class="detail-page-panel">
      <div class="dataset-detail-header">
        <div>
          <p class="eyebrow">评估结果详情</p>
          <h3>${result.datasetDisplayName || buildDatasetDisplayName(result.datasetName)}</h3>
          ${
            (result.datasetDisplayName || buildDatasetDisplayName(result.datasetName)) !== result.datasetName
              ? `<p class="dataset-detail-fullname">${result.datasetName}</p>`
              : ""
          }
          <p>${result.domain}</p>
        </div>
        <div class="dataset-detail-kpis">
          <div class="dataset-kpi-card">
            <span>总评分</span>
            <strong>${result.finalScore.toFixed(1)}</strong>
          </div>
          <div class="dataset-kpi-card">
            <span>风险等级</span>
            <strong>${result.riskLevel}</strong>
          </div>
        </div>
      </div>
      <div class="detail-grid">
        <div class="detail-item"><span>数据集</span><strong>${result.datasetName}</strong></div>
        <div class="detail-item"><span>高质量候选</span><strong>${result.highQualityCandidate ? "是" : "否"}</strong></div>
        <div class="detail-item"><span>最近评估时间</span><strong>${formatDate(result.evaluatedAt)}</strong></div>
        <div class="detail-item"><span>领域</span><strong>${result.domain}</strong></div>
      </div>
    </section>
    <div class="subpanel detail-page-panel">
      <div class="subpanel-head">
        <h3>三大类评估结果</h3>
      </div>
      <div class="result-dimension-list">
        ${Object.values(result.dimensions)
          .map((dimension) => renderResultDimensionCard(dimension))
          .join("")}
      </div>
    </div>
  `;
}

function renderEvaluationStatusPage() {
  const root = document.querySelector("#evaluation-status-page");
  const currentRun = state.evaluationRun;
  const evaluationSummary = [
    ["当前数据来源", state.platform.apiAvailable ? "后台 API" : "本地报告回退"],
    ["可选数据集数量", String(state.platform.datasets.length)],
    ["已选算子数量", String(state.selectedOperatorIds.length)],
    ["任务记录数量", String(state.platform.tasks.length)],
    ["可用算子数量", String(state.platform.stats.implementedOperatorCount)],
    ["待实现指标数量", String(Math.max(state.platform.stats.totalIndicatorCount - state.platform.stats.coveredIndicatorCount, 0))],
    ["最近评估时间", state.platform.report ? formatDate(state.platform.report.generated_at) : "暂无"]
  ];

  root.innerHTML = `
    <section class="detail-page-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">执行概览</p>
          <h2>任务与反馈</h2>
        </div>
      </div>
      <div class="detail-grid">
        ${evaluationSummary
          .map(
            ([label, value]) => `
              <div class="detail-item">
                <span>${label}</span>
                <strong>${value}</strong>
              </div>
            `
          )
          .join("")}
      </div>
    </section>
    <section class="detail-page-panel">
      <div class="panel-head">
        <div>
          <p class="eyebrow">执行记录</p>
          <h2>${currentRun ? "本次执行与最近任务" : "最近任务"}</h2>
        </div>
      </div>
      <div class="task-list" id="evaluation-task-list"></div>
    </section>
  `;

  renderEvaluationTaskList();
}

function renderResultDimensionCard(dimension) {
  return `
    <section class="result-dimension-card">
      <div class="result-dimension-card-head">
        <div>
          <span>${dimension.name}</span>
          <strong>${dimension.score.toFixed(1)} 分</strong>
        </div>
        <em>${dimension.covered_indicator_count}/${dimension.indicator_count} 项已覆盖</em>
      </div>
      <div class="result-indicator-list">${renderResultIndicators(dimension)}</div>
    </section>
  `;
}

function renderResultIndicators(dimension) {
  if (!dimension.indicators?.length) {
    return renderEmptyRow("历史报告详情暂未加载。");
  }

  return dimension.indicators
    .map(
      (indicator) => `
        <div class="result-indicator-row">
          <span>${indicator.code}. ${indicator.name}</span>
          <span>${indicator.operator_count} 个算子</span>
          <strong>${indicator.status === "待实现" ? "待实现" : `${indicator.score.toFixed(1)} 分`}</strong>
        </div>
      `
    )
    .join("");
}

function renderOperatorTree() {
  const root = document.querySelector("#operator-tree");
  const query = state.operatorQuery.toLowerCase();
  const dimensions = buildOperatorTableGroups(query);

  if (dimensions.length === 0) {
    root.innerHTML = renderEmptyBlock("暂无匹配项", "没有找到符合查询条件的大类、指标或算子。");
    return;
  }

  root.innerHTML = `
    <div class="operator-workbench">
      <aside class="operator-dimension-nav">
        <span>评估维度</span>
        ${dimensions.map(renderOperatorDimensionNavItem).join("")}
      </aside>
      <div class="operator-dimension-board">
        ${dimensions.map(renderOperatorDimensionSection).join("")}
      </div>
    </div>
  `;
}

function renderRunStatus() {
  const statusRoot = document.querySelector("#run-status");
  if (!statusRoot) {
    return;
  }
  const currentRun = state.evaluationRun;
  if (currentRun?.status === "running") {
    statusRoot.textContent = `正在评估：${currentRun.datasetDisplayName || currentRun.datasetName || "未命名数据集"}`;
    return;
  }
  if (currentRun?.status === "success") {
    statusRoot.textContent = `评估完成：${currentRun.datasetDisplayName || currentRun.datasetName || "未命名数据集"} · ${currentRun.scoreText}`;
    return;
  }
  if (currentRun?.status === "error") {
    statusRoot.textContent = `评估失败：${currentRun.message}`;
    return;
  }
  statusRoot.textContent = state.platform?.report
    ? `最近更新：${formatDate(state.platform.report.generated_at)}`
    : "暂无评估记录";
}

function renderOperatorStats() {
  const { stats } = state.platform;
  const pendingIndicatorCount = stats.totalIndicatorCount - stats.coveredIndicatorCount;
  const coverageRate = stats.totalIndicatorCount
    ? `${Math.round((stats.coveredIndicatorCount / stats.totalIndicatorCount) * 100)}%`
    : "0%";
  document.querySelector("#operator-last-updated").textContent = state.platform.report
    ? `最近更新：${formatDate(state.platform.report.generated_at)}`
    : "最近更新：暂无";
  const statItems = [
    ["评估维度", `${stats.dimensionCount} 个`, "覆盖说明文档、数据质量、模型应用三类维度", "D"],
    ["评估指标", `${stats.totalIndicatorCount} 项`, "对齐质量评测规范 17 项指标", "M"],
    ["已接入算子", `${stats.implementedOperatorCount} 个`, "当前代码库已注册并可运行的检测算子", "O"],
    ["指标覆盖率", coverageRate, "全部规范指标均已接入至少一个算子", "C"],
    ["待建设指标", `${pendingIndicatorCount} 项`, "后续重点转向高阶算子和阈值配置", "P"]
  ];

  document.querySelector("#operator-stats").innerHTML = statItems
    .map(
      ([label, value, desc, icon]) => `
        <article class="operator-stat-card">
          <span class="operator-stat-icon">${icon}</span>
          <div>
            <span>${label}</span>
            <strong>${value}</strong>
            <p>${desc}</p>
          </div>
        </article>
      `
    )
    .join("");
}

function buildOperatorTableGroups(query) {
  if (!state.platform.report) {
    return [];
  }

  return Object.values(state.platform.report.dimensions)
    .map((dimension) => {
      const dimensionMatched = query && dimension.name.toLowerCase().includes(query);
      const indicators = dimension.indicators.filter((indicator) => !query || dimensionMatched || matchesOperatorQuery(indicator, query));
      return { ...dimension, indicators };
    })
    .filter((dimension) => dimension.indicators.length > 0);
}

function renderOperatorDimensionNavItem(dimension) {
  return `
    <a href="#operator-dimension-${dimension.id}">
      <span>${dimension.name}</span>
      <strong>${dimension.indicators.length}</strong>
    </a>
  `;
}

function renderOperatorDimensionSection(dimension) {
  const coverage = dimension.indicator_count
    ? Math.round((dimension.covered_indicator_count / dimension.indicator_count) * 100)
    : 0;

  return `
    <section class="operator-dimension-section" id="operator-dimension-${dimension.id}" data-dimension="${dimension.id}">
      <div class="operator-dimension-header">
        <div>
          <div class="dimension-title-row">
            <h3>${dimension.name}</h3>
            <span class="dimension-index">${dimension.id}</span>
          </div>
          <p>${dimension.description}</p>
        </div>
        <div class="dimension-header-actions">
          <div class="dimension-build-status">
            <strong>${dimension.covered_indicator_count}/${dimension.indicator_count}</strong>
            <span>指标已覆盖</span>
            <div class="dimension-progress">
              <span style="width: ${coverage}%"></span>
            </div>
          </div>
          <button class="dimension-add-action" type="button" disabled>新增算子</button>
        </div>
      </div>
      <div class="operator-indicator-stack">${renderOperatorIndicatorRows(dimension)}</div>
    </section>
  `;
}

function renderOperatorIndicatorRows(dimension) {
  return dimension.indicators
    .map((indicator) => {
      const rows = operatorRowsForIndicator(indicator);

      return `
        <article class="operator-indicator-card">
          <div class="operator-indicator-summary">
            <div>
              <strong><span class="indicator-number">${indicator.code}.</span>${indicator.name}</strong>
              <p>${indicator.definition}</p>
            </div>
            <span class="indicator-coverage-tag">已接入 ${indicator.operators.length} 个算子</span>
          </div>
          <div class="operator-card-list">${rows.map(renderOperatorCard).join("")}</div>
        </article>
      `;
    })
    .join("");
}

function operatorRowsForIndicator(indicator) {
  return indicator.operators.length
    ? indicator.operators.map((operator) => ({
        type: "operator",
        operatorId: operator.operator_id,
        name: operator.operator_name,
        confidence: operator.confidence
      }))
    : [
        {
          type: "empty",
          name: "暂无算子",
          meta: "该指标尚未接入检测算子"
        }
      ];
}

function renderOperatorCard(row) {
  return `
    <div class="operator-card-row ${row.type === "empty" ? "empty-operator-cell" : ""}">
      ${
        row.type === "operator"
          ? `
            <div class="operator-summary-line">
              <div class="operator-title-group">
                <span class="operator-id-badge">${row.operatorId}</span>
                <strong>${row.name}</strong>
              </div>
              ${renderOperatorConfidence(row)}
            </div>
          `
          : `<div><strong>${row.name}</strong><p>${row.meta}</p></div>`
      }
      <div class="operator-action-cell">${renderOperatorActions(row)}</div>
    </div>
  `;
}

function renderOperatorConfidence(row) {
  if (row.confidence === undefined) {
    return `<span class="operator-confidence-pill muted-score">置信度 暂无</span>`;
  }
  return `<span class="operator-confidence-pill">置信度 ${Math.round(row.confidence * 100)}%</span>`;
}

function renderOperatorActions(row) {
  if (row.type === "empty") {
    return `
      <button class="icon-action" type="button" title="暂无算子" disabled>查看</button>
      <button class="icon-action" type="button" title="编辑算子" disabled>编辑</button>
      <button class="icon-action" type="button" title="更多操作" disabled>更多</button>
    `;
  }

  return `
    <button class="icon-action" type="button" title="查看算子" data-operator-id="${row.operatorId}">查看</button>
    <button class="icon-action" type="button" title="编辑算子" disabled>编辑</button>
    <button class="icon-action" type="button" title="更多操作" disabled>更多</button>
  `;
}

function showOperatorDetail(operatorId) {
  const detail = findOperatorDetail(operatorId);
  if (!detail) {
    return;
  }
  const modal = document.querySelector("#operator-modal");
  if (!modal) {
    return;
  }
  document.querySelector("#operator-modal-title").textContent = detail.operator.operator_name;
  document.querySelector("#operator-modal-body").innerHTML = renderOperatorDetail(detail);
  modal.classList.add("active");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
}

function closeOperatorDetail() {
  const modal = document.querySelector("#operator-modal");
  if (!modal) {
    document.body.classList.remove("modal-open");
    return;
  }
  modal.classList.remove("active");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

function findOperatorDetail(operatorId) {
  const report = state.platform?.report;
  if (!report) {
    return null;
  }
  for (const dimension of Object.values(report.dimensions)) {
    for (const indicator of dimension.indicators) {
      const operator = indicator.operators.find((item) => item.operator_id === operatorId);
      if (operator) {
        return { dimension, indicator, operator };
      }
    }
  }
  return null;
}

function renderOperatorDetail({ dimension, indicator, operator }) {
  const introduction = operatorIntroductions[operator.operator_id] ?? genericOperatorIntroduction(indicator);
  const calculation = operatorCalculations[operator.operator_id] ?? genericOperatorCalculation();
  const overview = [
    ["算子 ID", operator.operator_id],
    ["所属评估维度", dimension.name],
    ["所属指标", `${indicator.code}. ${indicator.name}`],
    ["运行状态", operator.status],
    ["本次得分", `${operator.score.toFixed(1)} 分`],
    ["风险等级", operator.risk_level],
    ["置信度", `${Math.round(operator.confidence * 100)}%`]
  ];

  return `
    <div class="operator-detail-grid">
      ${overview
        .map(
          ([label, value]) => `
            <div class="detail-item">
              <span>${label}</span>
              <strong>${value}</strong>
            </div>
          `
        )
        .join("")}
    </div>
    <section class="operator-doc-section">
      <h3>实现说明</h3>
      <div class="operator-doc-list">
        <div><span>算子目标</span><p>${introduction.goal}</p></div>
        <div><span>检测逻辑</span><p>${introduction.logic}</p></div>
        <div><span>输入数据</span><p>${introduction.inputs}</p></div>
        <div><span>输出结果</span><p>${introduction.output}</p></div>
      </div>
    </section>
    <section class="operator-doc-section">
      <h3>计算方法</h3>
      <div class="operator-calculation-block">
        ${renderTextList(calculation, "暂无计算方法说明。")}
      </div>
    </section>
    <section class="operator-doc-section">
      <h3>当前运行结果</h3>
      <div class="operator-runtime-grid">
        <div>
          <h4>评分证据</h4>
          ${renderTextList(operator.evidence, "暂无评分证据。")}
        </div>
        <div>
          <h4>改进建议</h4>
          ${renderTextList(operator.recommendations, "当前未生成改进建议。")}
        </div>
      </div>
    </section>
    <section class="operator-doc-section">
      <h3>原始检测值</h3>
      ${renderJsonBlock(operator.raw_values)}
    </section>
    <section class="operator-doc-section">
      <h3>问题样本</h3>
      ${operator.sample_issues.length ? renderJsonBlock(operator.sample_issues) : renderEmptyBlock("暂无问题样本", "本次评估未发现该算子的样本级问题。")}
    </section>
  `;
}

function genericOperatorIntroduction(indicator) {
  return {
    goal: `围绕“${indicator.name}”指标执行自动化质量检查。`,
    logic: "读取数据画像和 manifest 元数据，计算可量化检测值，并归一化为 0-100 分。",
    inputs: "数据集 manifest、数据画像结果、样本统计信息",
    output: "算子得分、风险等级、原始检测值、证据、问题样本和改进建议"
  };
}

function genericOperatorCalculation() {
  return [
    "读取算子所需的 manifest 元数据和数据画像结果。",
    "计算该指标对应的原始检测值，并将检测值归一化为 0-100 分。",
    "风险等级根据得分区间生成：90 分及以上为优秀，75-89 为良好，60-74 为预警，60 分以下为严重。"
  ];
}

function renderCurrentRunCard(currentRun) {
  const toneClass = currentRun.status === "success" ? "success" : currentRun.status === "error" ? "error" : "running";
  const title =
    currentRun.status === "running"
      ? "本次评估执行中"
      : currentRun.status === "success"
        ? "本次评估已完成"
        : "本次评估执行失败";
  const meta = [
    ["目标数据集", currentRun.datasetName || "手动输入路径"],
    ["Manifest 路径", currentRun.manifestPath],
    ["已选算子", `${currentRun.selectedOperatorCount} 个`],
    ["开始时间", formatDate(currentRun.startedAt)],
    currentRun.finishedAt ? ["完成时间", formatDate(currentRun.finishedAt)] : null
  ]
    .filter(Boolean)
    .map(
      ([label, value]) => `
        <div class="task-meta-item">
          <span>${label}</span>
          <strong>${value}</strong>
        </div>
      `
    )
    .join("");

  return `
    <article class="task-card current-run ${toneClass}">
      <div class="task-card-head">
        <div>
          <span class="task-eyebrow">${title}</span>
          <strong>${currentRun.datasetDisplayName || currentRun.datasetName || "手动输入路径评估"}</strong>
        </div>
        <span class="task-status-pill ${toneClass}">${formatEvaluationRunStatus(currentRun.status)}</span>
      </div>
      <p class="task-message">${currentRun.message}</p>
      <div class="task-meta-grid">${meta}</div>
    </article>
  `;
}

function renderCurrentRunResultCard(report) {
  const dimensionItems = Object.values(report.dimensions)
    .map(
      (dimension) => `
        <div class="task-meta-item">
          <span>${dimension.name}</span>
          <strong>${dimension.score.toFixed(1)} 分</strong>
        </div>
      `
    )
    .join("");

  return `
    <article class="task-card current-run success">
      <div class="task-card-head">
        <div>
          <span class="task-eyebrow">本次评估结果</span>
          <strong>${buildDatasetDisplayName(report.dataset["名称"])}</strong>
        </div>
        <span class="task-status-pill success">${report.summary["风险等级"]}</span>
      </div>
      <div class="task-meta-grid">
        <div class="task-meta-item">
          <span>总评分</span>
          <strong>${Number(report.summary["总评分"]).toFixed(1)} 分</strong>
        </div>
        <div class="task-meta-item">
          <span>运行算子</span>
          <strong>${report.summary["已运行算子数"]} 个</strong>
        </div>
        <div class="task-meta-item">
          <span>覆盖指标</span>
          <strong>${report.summary["已覆盖指标数"]}/${report.summary["指标总数"]}</strong>
        </div>
      </div>
      <div class="task-meta-grid">${dimensionItems}</div>
    </article>
  `;
}

function renderTaskCard(task) {
  return `
    <article class="task-card">
      <div class="task-card-head">
        <div>
          <span class="task-eyebrow">任务 #${task.id}</span>
          <strong>${task.datasetDisplayName || buildDatasetDisplayName(task.datasetName)}</strong>
        </div>
        <span class="task-status-pill ${taskStatusClass(task.status)}">${task.status}</span>
      </div>
      <div class="task-meta-grid">
        <div class="task-meta-item">
          <span>开始时间</span>
          <strong>${formatDate(task.createdAt)}</strong>
        </div>
        <div class="task-meta-item">
          <span>结束时间</span>
          <strong>${task.finishedAt ? formatDate(task.finishedAt) : "运行中"}</strong>
        </div>
        <div class="task-meta-item">
          <span>关联报告</span>
          <strong>${task.reportId ?? "暂无"}</strong>
        </div>
      </div>
      ${
        task.message
          ? `<p class="task-message">${task.message}</p>`
          : ""
      }
    </article>
  `;
}

function renderTextList(items, emptyText) {
  if (!items.length) {
    return `<p class="empty-inline">${emptyText}</p>`;
  }
  return `
    <ul class="operator-text-list">
      ${items.map((item) => `<li>${item}</li>`).join("")}
    </ul>
  `;
}

function renderJsonBlock(value) {
  return `<pre class="json-block">${JSON.stringify(value, null, 2)}</pre>`;
}

function renderDatasetState(dataset) {
  if (dataset.highQualityCandidate) {
    return `<span class="status-pill success">高质量候选</span>`;
  }
  if (dataset.finalScore == null) {
    return `<span class="status-pill pending">待评估</span>`;
  }
  return `<span class="status-pill running">已评估</span>`;
}

function renderRiskPill(level) {
  const toneClass = riskClass[level] ?? "pending";
  return `<span class="status-pill ${toneClass}">${level}</span>`;
}

function renderCandidatePill(flag) {
  return flag
    ? `<span class="status-pill success">候选</span>`
    : `<span class="status-pill pending">否</span>`;
}

function getSelectedDataset() {
  return state.platform?.datasets.find((item) => item.id === state.selectedDatasetId) ?? null;
}

function syncEvaluationManifestPath({ force = false, preserveCurrent = false } = {}) {
  const selectedDataset = getSelectedDataset();
  const suggestedPath = selectedDataset?.manifestPath ?? "";
  if (force || !preserveCurrent || !state.evaluationManifestPath.trim()) {
    state.evaluationManifestPath = suggestedPath;
  }
}

function resolvePreferredDatasetId(datasets, preferredDatasetId) {
  if (preferredDatasetId && datasets.some((item) => item.id === preferredDatasetId)) {
    return preferredDatasetId;
  }
  return datasets[0]?.id ?? null;
}

function resolvePreferredResultId(results, preferredResultId, preferredDatasetId, preferredGeneratedAt) {
  if (preferredResultId && results.some((item) => item.id === preferredResultId)) {
    return preferredResultId;
  }
  if (preferredDatasetId && preferredGeneratedAt) {
    const matched = results.find((item) => item.datasetId === preferredDatasetId && item.evaluatedAt === preferredGeneratedAt);
    if (matched) {
      return matched.id;
    }
  }
  if (preferredDatasetId) {
    const matched = results.find((item) => item.datasetId === preferredDatasetId);
    if (matched) {
      return matched.id;
    }
  }
  return results[0]?.id ?? null;
}

function canRunEvaluation() {
  return Boolean(
    state.platform?.apiAvailable &&
      state.evaluationManifestPath.trim() &&
      state.selectedOperatorIds.length > 0 &&
      state.evaluationRun?.status !== "running"
  );
}

function renderEvaluationActionState() {
  const submitButton = document.querySelector("#evaluation-submit");
  const refreshButton = document.querySelector("#evaluation-refresh-tasks");
  const datasetSelect = document.querySelector("#evaluation-dataset");
  const manifestInput = document.querySelector("#evaluation-manifest-path");
  const feedback = document.querySelector("#evaluation-feedback");
  const currentRun = state.evaluationRun;
  const isRunning = currentRun?.status === "running";

  submitButton.disabled = !canRunEvaluation();
  submitButton.textContent = isRunning ? "评估执行中..." : "开始自动化评估";
  refreshButton.disabled = !state.platform?.apiAvailable || isRunning;
  datasetSelect.disabled = !state.platform?.apiAvailable || isRunning;
  manifestInput.disabled = !state.platform?.apiAvailable || isRunning;

  if (!state.platform?.apiAvailable) {
    feedback.textContent = "当前页面正从本地报告回退读取数据；启动后端 API 后，网页端才能直接发起评估。";
    feedback.className = "inline-note";
    return;
  }
  if (isRunning) {
    feedback.textContent = `正在调用后台 API 执行评估：${currentRun.manifestPath}`;
    feedback.className = "inline-note info";
    return;
  }
  if (currentRun?.status === "success") {
    feedback.textContent = `评估已完成，结果已自动刷新：${currentRun.scoreText}`;
    feedback.className = "inline-note success";
    return;
  }
  if (currentRun?.status === "error") {
    feedback.textContent = `评估失败：${currentRun.message}`;
    feedback.className = "inline-note error";
    return;
  }
  if (!state.evaluationManifestPath.trim()) {
    feedback.textContent = "请输入 manifest.json 路径，或先选择一个已登记数据集自动带入路径。";
    feedback.className = "inline-note";
    return;
  }
  if (!state.selectedOperatorIds.length) {
    feedback.textContent = "至少选择 1 个算子后才能开始评估。";
    feedback.className = "inline-note error";
    return;
  }
  feedback.textContent = `将调用后台 API 执行评估，本次计划运行 ${state.selectedOperatorIds.length} 个算子。`;
  feedback.className = "inline-note";
}

async function runEvaluation() {
  if (!canRunEvaluation()) {
    renderEvaluationActionState();
    return;
  }

  const selectedDataset = getSelectedDataset();
  const manifestPath = state.evaluationManifestPath.trim();
  state.evaluationRun = {
    status: "running",
    datasetName: selectedDataset?.name ?? "手动输入路径",
    datasetDisplayName: selectedDataset?.displayName ?? "手动输入路径",
    manifestPath,
    selectedOperatorCount: state.selectedOperatorIds.length,
    startedAt: new Date().toISOString(),
    message: "后台正在执行数据画像、选中算子检测与报告入库。"
  };
  renderRunStatus();
  renderEvaluationPage();

  try {
    const report = await requestEvaluation(manifestPath, state.selectedOperatorIds);
    state.evaluationRun = {
      status: "success",
      datasetName: report.dataset["名称"],
      datasetDisplayName: buildDatasetDisplayName(report.dataset["名称"]),
      manifestPath,
      selectedOperatorCount: state.selectedOperatorIds.length,
      startedAt: state.evaluationRun.startedAt,
      finishedAt: new Date().toISOString(),
      scoreText: `${Number(report.summary["总评分"]).toFixed(1)} 分 · ${report.summary["风险等级"]}`,
      message: `评估完成，共运行 ${report.summary["已运行算子数"]} 个算子，已生成最新报告。`,
      report
    };
    await loadPlatform({
      preferredDatasetId: report.dataset["数据集ID"],
      preferredGeneratedAt: report.generated_at,
      preserveManifestPath: true
    });
  } catch (error) {
    state.evaluationRun = {
      status: "error",
      datasetName: selectedDataset?.name ?? "手动输入路径",
      datasetDisplayName: selectedDataset?.displayName ?? "手动输入路径",
      manifestPath,
      selectedOperatorCount: state.selectedOperatorIds.length,
      startedAt: state.evaluationRun.startedAt,
      finishedAt: new Date().toISOString(),
      message: error.message
    };
    renderRunStatus();
    renderEvaluationPage();
  }
}

function requestEvaluation(manifestPath, operatorIds) {
  return fetch(evaluationApiPath, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ manifest_path: manifestPath, operator_ids: operatorIds })
  }).then(async (response) => {
    const payload = await readJsonSafely(response);
    if (!response.ok) {
      throw new Error(payload?.detail || `HTTP ${response.status}`);
    }
    return payload;
  });
}

function ensureEvaluationOperatorSelection() {
  const availableIds = availableEvaluationOperatorIds();
  if (!availableIds.length) {
    state.selectedOperatorIds = [];
    return;
  }
  if (!state.selectedOperatorIds.length) {
    state.selectedOperatorIds = [...availableIds];
    return;
  }
  state.selectedOperatorIds = state.selectedOperatorIds.filter((id) => availableIds.includes(id));
  if (!state.selectedOperatorIds.length) {
    state.selectedOperatorIds = [...availableIds];
  }
}

function availableEvaluationOperatorIds() {
  const report = state.platform?.report;
  if (!report) {
    return [];
  }
  return report.operator_results.map((item) => item.operator_id);
}

function toggleEvaluationOperator(operatorId, checked) {
  if (checked) {
    if (!state.selectedOperatorIds.includes(operatorId)) {
      state.selectedOperatorIds = [...state.selectedOperatorIds, operatorId];
    }
  } else {
    state.selectedOperatorIds = state.selectedOperatorIds.filter((id) => id !== operatorId);
  }
  renderEvaluationPage();
}

async function readJsonSafely(response) {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return { detail: text };
  }
}

function taskStatusClass(status) {
  if (status === "已完成") {
    return "success";
  }
  if (status === "失败") {
    return "error";
  }
  return "running";
}

function formatEvaluationRunStatus(status) {
  if (status === "success") {
    return "已完成";
  }
  if (status === "error") {
    return "失败";
  }
  return "运行中";
}

function matchesDataset(dataset, query) {
  if (!query) {
    return true;
  }
  const normalized = query.toLowerCase();
  return [dataset.name, dataset.displayName, dataset.domain, dataset.type].some((value) =>
    value.toLowerCase().includes(normalized)
  );
}

function matchesResult(result, query) {
  if (!query) {
    return true;
  }
  const normalized = query.toLowerCase();
  return [result.datasetName, result.datasetDisplayName || "", result.domain].some((value) =>
    value.toLowerCase().includes(normalized)
  );
}

function matchesOperatorQuery(indicator, query) {
  return (
    indicator.name.toLowerCase().includes(query) ||
    indicator.id.toLowerCase().includes(query) ||
    indicator.operators.some(
      (operator) =>
        operator.operator_name.toLowerCase().includes(query) || operator.operator_id.toLowerCase().includes(query)
    )
  );
}

function averageScore(results) {
  if (!results.length) {
    return 0;
  }
  return results.reduce((sum, item) => sum + item.finalScore, 0) / results.length;
}

function weakestDimensionLabel(report) {
  const dimensions = Object.values(report.dimensions || {});
  if (!dimensions.length) {
    return "等待评估";
  }
  const weakest = dimensions.reduce((lowest, item) => (item.score < lowest.score ? item : lowest), dimensions[0]);
  return `${weakest.name} · ${weakest.score.toFixed(1)} 分`;
}

function renderEmptyBlock(title, text) {
  return `
    <div class="empty-block">
      <strong>${title}</strong>
      <p>${text}</p>
    </div>
  `;
}

function renderEmptyRow(text) {
  return `<div class="empty-row">${text}</div>`;
}

function buildDatasetDisplayName(name) {
  const value = String(name || "").trim();
  if (!value) {
    return "未命名数据集";
  }

  const compact = value
    .replace(/[（(][^（）()]*[）)]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const leadingCode = compact.match(/^([A-Za-z0-9]+(?:[-_/][A-Za-z0-9]+)*)(?=\s|[\u4e00-\u9fff]|$)/);
  if (leadingCode?.[1] && compact.length > leadingCode[1].length) {
    return leadingCode[1];
  }

  const simplified = compact
    .replace(/^(交通|道路|高速|城市)\s*/u, "")
    .replace(/(开源)?数据集$/u, "")
    .trim();

  if (simplified && simplified.length <= 14) {
    return simplified;
  }

  if (compact.length <= 16) {
    return compact;
  }

  return `${compact.slice(0, 16)}…`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDate(value) {
  if (!value) {
    return "暂无";
  }
  return new Date(value).toLocaleString();
}
