const reportPath = "../reports/latest-report.json";

const riskClass = {
  优秀: "excellent",
  良好: "good",
  预警: "warning",
  严重: "critical",
  待实现: "pending"
};

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    document.querySelector(`#${button.dataset.section}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

fetch(reportPath)
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  })
  .then(render)
  .catch((error) => {
    document.querySelector("#run-status").textContent = `报告加载失败：${error.message}`;
  });

function render(report) {
  const summary = report.summary;
  document.querySelector("#run-status").textContent = `最近评估：${new Date(report.generated_at).toLocaleString()}`;
  document.querySelector("#dataset-name").textContent = report.dataset["名称"];
  document.querySelector("#dataset-domain").textContent = report.dataset["领域"];
  document.querySelector("#dataset-type").textContent = report.dataset["类型"];
  document.querySelector("#sample-count").textContent = summary["样本数"];
  document.querySelector("#final-score").textContent = summary["总评分"].toFixed(1);
  document.querySelector("#quality-candidate").textContent = summary["高质量候选"] ? "高质量候选" : "暂未达标";
  document.querySelector("#operator-count").textContent = summary["已运行算子数"];
  document.querySelector("#coverage-count").textContent = `${summary["已覆盖指标数"]}/${summary["指标总数"]}`;
  document.querySelector("#indicator-progress").textContent = `${summary["已覆盖指标数"]}/${summary["指标总数"]} 项已覆盖`;
  setRisk("#risk-level", summary["风险等级"]);

  renderDimensions(report.dimensions);
  renderOperatorSummary(report.dimensions);
  renderIssues(report.indicators);
}

function renderDimensions(dimensions) {
  const root = document.querySelector("#dimensions");
  root.innerHTML = "";
  Object.values(dimensions).forEach((dimension) => {
    const section = document.createElement("section");
    section.className = "dimension-section";
    section.innerHTML = `
      <div class="dimension-head">
        <div>
          <h3>${dimension.name}</h3>
          <p>${dimension.description}</p>
        </div>
        <div class="dimension-score">
          <strong class="${riskClass[dimension.risk_level] || ""}">${dimension.score.toFixed(1)}</strong>
          <span>${dimension.covered_indicator_count}/${dimension.indicator_count} 项已覆盖</span>
        </div>
      </div>
      <div class="metric-table">
        <div class="metric-table-head">
          <span>指标</span>
          <span>状态</span>
          <span>算子</span>
          <span>得分</span>
        </div>
        ${dimension.indicators.map(renderIndicatorRow).join("")}
      </div>
    `;
    root.appendChild(section);
  });
}

function renderIndicatorRow(indicator) {
  const scoreText = indicator.status === "待实现" ? "待实现" : indicator.score.toFixed(1);
  const operatorDetails = indicator.operators.length
    ? indicator.operators.map(renderOperatorDetail).join("")
    : `<div class="operator-detail pending-line">该指标暂未接入检测算子，后续可配置规则算子、模型算子、LLM 辅助算子或人工复核流程。</div>`;

  return `
    <details class="metric-row" ${indicator.status !== "待实现" ? "open" : ""}>
      <summary>
        <span>
          <strong>${indicator.code}. ${indicator.name}</strong>
          <em>${indicator.definition}</em>
        </span>
        <span>${indicator.status}</span>
        <span>${indicator.operator_count} 个</span>
        <span class="${riskClass[indicator.risk_level] || ""}">${scoreText}</span>
      </summary>
      <div class="operator-detail-list">${operatorDetails}</div>
    </details>
  `;
}

function renderOperatorDetail(operator) {
  return `
    <div class="operator-detail">
      <div class="operator-detail-head">
        <strong>${operator.operator_name}</strong>
        <span class="${riskClass[operator.risk_level] || ""}">${operator.score.toFixed(1)} 分</span>
      </div>
      <dl class="operator-meta">
        <div><dt>算子ID</dt><dd>${operator.operator_id}</dd></div>
        <div><dt>置信度</dt><dd>${Math.round(operator.confidence * 100)}%</dd></div>
        <div><dt>状态</dt><dd>${operator.status}</dd></div>
      </dl>
      <p class="evidence">证据：${operator.evidence.join(" ")}</p>
      <details class="raw-detail">
        <summary>原始值与问题样本</summary>
        <pre>${escapeHtml(JSON.stringify({ 原始值: operator.raw_values, 问题样本: operator.sample_issues }, null, 2))}</pre>
      </details>
    </div>
  `;
}

function renderOperatorSummary(dimensions) {
  const root = document.querySelector("#operator-summary");
  root.innerHTML = "";
  Object.values(dimensions).forEach((dimension) => {
    const implemented = dimension.indicators.reduce((total, item) => total + item.operator_count, 0);
    const row = document.createElement("div");
    row.className = "operator-summary-row";
    row.innerHTML = `
      <span>${dimension.name}</span>
      <strong>${implemented} 个算子</strong>
      <em>${dimension.covered_indicator_count}/${dimension.indicator_count} 项指标</em>
    `;
    root.appendChild(row);
  });
}

function renderIssues(indicators) {
  const root = document.querySelector("#issues");
  root.innerHTML = "";
  const issueItems = indicators.filter(
    (item) => item.issue_count > 0 || item.recommendations.length > 0 || item.status === "待实现"
  );
  if (issueItems.length === 0) {
    root.innerHTML = `<div class="issue-item"><strong>暂无明显问题</strong><p>当前报告没有返回待处理建议。</p></div>`;
    return;
  }
  issueItems.slice(0, 10).forEach((item) => {
    const node = document.createElement("div");
    node.className = "issue-item";
    node.innerHTML = `
      <strong>${item.code}. ${item.name}</strong>
      <p>${item.dimension_name} · ${item.status} · 问题数 ${item.issue_count}</p>
      <p>${item.recommendations.join(" ") || (item.status === "待实现" ? "需要补充检测算子或人工复核流程。" : "请查看指标明细。")}</p>
    `;
    root.appendChild(node);
  });
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function setRisk(selector, risk) {
  const node = document.querySelector(selector);
  node.textContent = risk;
  node.className = `pill ${riskClass[risk] || ""}`;
}
