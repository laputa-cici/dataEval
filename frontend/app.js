const platformApiPath = "http://127.0.0.1:8010/api/platform";
const reportPath = "../reports/latest-report.json";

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
    subtitle: "管理已接入的数据集，并查看每个数据集当前可见的详细信息。"
  },
  evaluation: {
    title: "自动化评估",
    subtitle: "选择数据集与算子组合，查看当前网页端可用的评估配置能力。"
  },
  results: {
    title: "评估结果",
    subtitle: "查看所有已完成数据集评估的统计信息和结果列表。"
  },
  operators: {
    title: "算子管理",
    subtitle: "按 3 大类、17 项指标和对应算子结构化展示当前算子体系。"
  }
};

const state = {
  platform: null,
  currentPage: "overview",
  selectedDatasetId: null,
  selectedResultId: null,
  datasetQuery: "",
  resultQuery: "",
  operatorQuery: ""
};

bindNavigation();
bindFilters();
loadPlatform();

function bindNavigation() {
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.addEventListener("click", () => {
      switchPage(button.dataset.page);
    });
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

function loadPlatform() {
  fetchPlatformData()
    .then((platform) => {
      state.platform = platform;
      state.selectedDatasetId = state.platform.datasets[0]?.id ?? null;
      state.selectedResultId = state.platform.results[0]?.id ?? null;
      renderPlatform();
    })
    .catch((error) => {
      document.querySelector("#run-status").textContent = `平台数据加载失败：${error.message}`;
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
    .then((payload) => buildPlatformData(payload.latest_report, payload))
    .catch(() => {
      return fetch(reportPath)
        .then((response) => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          return response.json();
        })
        .then((report) => buildPlatformData(report));
    });
}

function buildPlatformData(report, apiPayload = null) {
  if (!report) {
    return buildEmptyPlatformData(apiPayload);
  }

  const dataset = {
    id: report.dataset["数据集ID"],
    name: report.dataset["名称"],
    domain: report.dataset["领域"],
    type: report.dataset["类型"],
    sampleCount: report.summary["样本数"],
    finalScore: report.summary["总评分"],
    riskLevel: report.summary["风险等级"],
    highQualityCandidate: report.summary["高质量候选"],
    evaluatedAt: report.generated_at,
    detail: {
      "数据集ID": report.dataset["数据集ID"],
      "名称": report.dataset["名称"],
      "领域": report.dataset["领域"],
      "类型": report.dataset["类型"],
      "样本数": report.summary["样本数"],
      "总评分": report.summary["总评分"].toFixed(1),
      "风险等级": report.summary["风险等级"],
      "高质量候选": report.summary["高质量候选"] ? "是" : "否",
      "最近评估时间": formatDate(report.generated_at)
    },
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
    stats: {
      datasetCount: apiDatasets?.length ?? 1,
      resultCount: apiResults?.length ?? results.length,
      implementedOperatorCount: apiOperators?.length ?? operators.filter((item) => item.operatorName).length,
      totalIndicatorCount: report.summary["指标总数"],
      coveredIndicatorCount: report.summary["已覆盖指标数"],
      dimensionCount: Object.keys(report.dimensions).length
    }
  };
}

function buildEmptyPlatformData(apiPayload = null) {
  const apiOperators = apiPayload?.operators?.length ? apiPayload.operators.map(normalizeApiOperator) : [];
  return {
    report: null,
    datasets: (apiPayload?.datasets ?? []).map((item) => normalizeApiDataset(item)),
    results: (apiPayload?.reports ?? []).map((item) => normalizeApiResult(item)),
    operators: apiOperators,
    stats: {
      datasetCount: apiPayload?.datasets?.length ?? 0,
      resultCount: apiPayload?.reports?.length ?? 0,
      implementedOperatorCount: apiOperators.length,
      totalIndicatorCount: 0,
      coveredIndicatorCount: 0,
      dimensionCount: 0
    }
  };
}

function normalizeApiDataset(item, report = null) {
  const isLatestDataset = report ? item.id === report.dataset["数据集ID"] : false;
  return {
    id: item.id,
    name: item.name,
    domain: item.domain,
    type: item.dataset_type,
    sampleCount: isLatestDataset ? report.summary["样本数"] : "",
    finalScore: item.latest_score ?? null,
    riskLevel: item.latest_risk_level ?? "暂无评估",
    highQualityCandidate: Boolean(item.high_quality_candidate),
    evaluatedAt: item.latest_generated_at,
    detail: {
      "数据集ID": item.id,
      "名称": item.name,
      "领域": item.domain,
      "类型": item.dataset_type,
      "样本数": isLatestDataset ? report.summary["样本数"] : "暂无",
      "最近评分": item.latest_score == null ? "暂无" : Number(item.latest_score).toFixed(1),
      "风险等级": item.latest_risk_level ?? "暂无评估",
      "高质量候选": item.high_quality_candidate ? "是" : "否",
      "Manifest 路径": item.manifest_path,
      "最近评估时间": item.latest_generated_at ? formatDate(item.latest_generated_at) : "暂无"
    },
    dimensions: isLatestDataset
      ? Object.values(report.dimensions).map((dimension) => ({
          name: dimension.name,
          score: dimension.score,
          covered: `${dimension.covered_indicator_count}/${dimension.indicator_count}`
        }))
      : []
  };
}

function normalizeApiResult(item, report = null) {
  const isLatestReport =
    report && item.dataset_id === report.dataset["数据集ID"] && item.generated_at === report.generated_at;
  return {
    id: String(item.id),
    datasetId: item.dataset_id,
    datasetName: item.dataset_name,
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
  const { platform } = state;
  document.querySelector("#run-status").textContent = platform.report
    ? `最近更新：${formatDate(platform.report.generated_at)}`
    : "暂无评估记录";
  renderOverview();
  renderDatasetPage();
  renderEvaluationPage();
  renderResultsPage();
  renderOperatorStats();
  renderOperatorTree();
  switchPage(state.currentPage);
}

function switchPage(page) {
  state.currentPage = page;
  document.querySelectorAll(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === page);
  });
  document.querySelectorAll(".page").forEach((section) => {
    section.classList.toggle("active", section.id === `page-${page}`);
  });
  document.querySelector("#page-title").textContent = pageMeta[page].title;
  document.querySelector("#page-subtitle").textContent = pageMeta[page].subtitle;
}

function renderOverview() {
  const { stats, datasets, report } = state.platform;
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

function renderDatasetPage() {
  renderDatasetList();
  renderDatasetDetail();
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
          <span>${dataset.name}</span>
          <span>${dataset.domain}</span>
          <span>${dataset.type}</span>
          <span>${dataset.sampleCount}</span>
          <span>${dataset.highQualityCandidate ? "高质量候选" : "已评估"}</span>
        </button>
      `;
    })
    .join("");

  root.querySelectorAll("[data-dataset-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedDatasetId = button.dataset.datasetId;
      renderDatasetList();
      renderDatasetDetail();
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
    <div class="detail-grid">
      ${Object.entries(dataset.detail)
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

function renderEvaluationPage() {
  const select = document.querySelector("#evaluation-dataset");
  select.innerHTML = state.platform.datasets
    .map((dataset) => `<option value="${dataset.id}">${dataset.name}</option>`)
    .join("");
  select.value = state.selectedDatasetId ?? state.platform.datasets[0]?.id ?? "";

  document.querySelector("#evaluation-operator-picker").innerHTML = state.platform.report
    ? Object.values(state.platform.report.dimensions)
        .map((dimension) => renderEvaluationDimension(dimension))
        .join("")
    : renderEmptyBlock("暂无评估指标", "当前还没有可用于展示的最近评估报告。");

  const evaluationSummary = [
    ["可选数据集数量", String(state.platform.datasets.length)],
    ["已实现算子数量", String(state.platform.stats.implementedOperatorCount)],
    ["待实现指标数量", String(state.platform.stats.totalIndicatorCount - state.platform.stats.coveredIndicatorCount)],
    ["最近评估时间", state.platform.report ? formatDate(state.platform.report.generated_at) : "暂无"]
  ];

  document.querySelector("#evaluation-status").innerHTML = evaluationSummary
    .map(
      ([label, value]) => `
        <div class="summary-row">
          <span>${label}</span>
          <strong>${value}</strong>
        </div>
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
                <label class="checkbox-row">
                  <input type="checkbox" checked disabled />
                  <span>${operator.operator_name}</span>
                </label>
              `
            )
            .join("")
        : `<div class="empty-inline">当前指标尚无可选算子</div>`;

      return `
        <details class="picker-group">
          <summary>${indicator.code}. ${indicator.name}</summary>
          <div class="picker-content">${operators}</div>
        </details>
      `;
    })
    .join("");

  return `
    <section class="picker-section">
      <div class="picker-head">
        <strong>${dimension.name}</strong>
        <span>${dimension.covered_indicator_count}/${dimension.indicator_count} 项已覆盖</span>
      </div>
      ${indicatorItems}
    </section>
  `;
}

function renderResultsPage() {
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
  renderResultDetail();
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
          <span>${result.datasetName}</span>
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
    <div class="detail-grid">
      <div class="detail-item"><span>数据集</span><strong>${result.datasetName}</strong></div>
      <div class="detail-item"><span>总评分</span><strong>${result.finalScore.toFixed(1)}</strong></div>
      <div class="detail-item"><span>风险等级</span><strong>${result.riskLevel}</strong></div>
      <div class="detail-item"><span>高质量候选</span><strong>${result.highQualityCandidate ? "是" : "否"}</strong></div>
      <div class="detail-item"><span>最近评估时间</span><strong>${formatDate(result.evaluatedAt)}</strong></div>
      <div class="detail-item"><span>领域</span><strong>${result.domain}</strong></div>
    </div>
    <div class="subpanel">
      <div class="subpanel-head">
        <h3>三大类评估结果</h3>
      </div>
      <div class="result-dimension-list">
        ${Object.values(result.dimensions)
          .map(
            (dimension) => `
              <details class="result-dimension">
                <summary>
                  <span>${dimension.name}</span>
                  <strong>${dimension.score.toFixed(1)} 分</strong>
                </summary>
                <div class="result-indicator-list">${renderResultIndicators(dimension)}</div>
              </details>
            `
          )
          .join("")}
      </div>
    </div>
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
    <div class="operator-dimension-board">
      ${dimensions.map(renderOperatorDimensionSection).join("")}
    </div>
  `;
}

function renderOperatorStats() {
  const { stats } = state.platform;
  const pendingIndicatorCount = stats.totalIndicatorCount - stats.coveredIndicatorCount;
  const coverageRate = stats.totalIndicatorCount
    ? `${Math.round((stats.coveredIndicatorCount / stats.totalIndicatorCount) * 100)}%`
    : "0%";
  const statItems = [
    ["评估维度", `${stats.dimensionCount} 个`],
    ["评估指标", `${stats.totalIndicatorCount} 项`],
    ["已接入算子", `${stats.implementedOperatorCount} 个`],
    ["指标覆盖率", coverageRate],
    ["待建设指标", `${pendingIndicatorCount} 项`]
  ];

  document.querySelector("#operator-stats").innerHTML = statItems
    .map(
      ([label, value]) => `
        <article class="stat-card compact-stat">
          <span>${label}</span>
          <strong>${value}</strong>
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

function renderOperatorDimensionSection(dimension) {
  const coverage = dimension.indicator_count
    ? Math.round((dimension.covered_indicator_count / dimension.indicator_count) * 100)
    : 0;

  return `
    <section class="operator-dimension-section" data-dimension="${dimension.id}">
      <div class="operator-dimension-header">
        <div>
          <span class="dimension-index">${dimension.id}</span>
          <h3>${dimension.name}</h3>
          <p>${dimension.description}</p>
        </div>
        <div class="dimension-build-status">
          <strong>${dimension.covered_indicator_count}/${dimension.indicator_count}</strong>
          <span>指标已覆盖</span>
          <div class="dimension-progress">
            <span style="width: ${coverage}%"></span>
          </div>
        </div>
      </div>
      <table class="operator-management-table">
        <thead>
          <tr>
            <th>指标</th>
            <th>算子</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>${renderOperatorIndicatorRows(dimension)}</tbody>
      </table>
    </section>
  `;
}

function renderOperatorIndicatorRows(dimension) {
  return dimension.indicators
    .map((indicator) => {
      let indicatorCellRendered = false;
      const rows = operatorRowsForIndicator(indicator);

      return rows
        .map((row, index) => {
          const indicatorCell = indicatorCellRendered
            ? ""
            : `
              <td class="merged-cell indicator-cell" rowspan="${rows.length}">
                <strong>${indicator.code}. ${indicator.name}</strong>
                <p>${indicator.definition}</p>
              </td>
            `;
          indicatorCellRendered = true;

          return `
            <tr class="${row.type === "add" ? "operator-add-row" : ""} ${index === 0 ? "indicator-start-row" : ""}">
              ${indicatorCell}
              ${renderOperatorCell(row)}
              <td class="operator-action-cell">${renderOperatorActions(row)}</td>
            </tr>
          `;
        })
        .join("");
    })
    .join("");
}

function operatorRowsForIndicator(indicator) {
  const rows = indicator.operators.length
    ? indicator.operators.map((operator) => ({
        type: "operator",
        name: operator.operator_name,
        meta: `${operator.operator_id} · ${operator.status} · 置信度 ${Math.round(operator.confidence * 100)}%`,
        score: operator.score
      }))
    : [
        {
          type: "empty",
          name: "暂无算子",
          meta: "该指标尚未接入检测算子"
        }
      ];

  rows.push({
    type: "add",
    name: "可扩展算子位",
    meta: "后续可为该指标接入规则、模型、LLM 辅助或人工复核算子"
  });

  return rows;
}

function operatorRowCount(indicator) {
  return operatorRowsForIndicator(indicator).length;
}

function renderOperatorCell(row) {
  const score = row.score === undefined ? "" : `<span class="operator-score">${row.score.toFixed(1)} 分</span>`;
  return `
    <td class="operator-cell ${row.type === "empty" ? "empty-operator-cell" : ""}">
      <div>
        <strong>${row.name}</strong>
        <p>${row.meta}</p>
      </div>
      ${score}
    </td>
  `;
}

function renderOperatorActions(row) {
  if (row.type === "add") {
    return `<button class="table-action add-action" type="button" disabled>新增算子</button>`;
  }

  return `
    <button class="icon-action" type="button" title="查看算子" disabled>查看</button>
    <button class="icon-action" type="button" title="编辑算子" disabled>编辑</button>
    <button class="icon-action danger" type="button" title="删除算子" disabled>删除</button>
  `;
}

function matchesDataset(dataset, query) {
  if (!query) {
    return true;
  }
  const normalized = query.toLowerCase();
  return [dataset.name, dataset.domain, dataset.type].some((value) => value.toLowerCase().includes(normalized));
}

function matchesResult(result, query) {
  if (!query) {
    return true;
  }
  const normalized = query.toLowerCase();
  return [result.datasetName, result.domain].some((value) => value.toLowerCase().includes(normalized));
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

function formatDate(value) {
  return new Date(value).toLocaleString();
}
