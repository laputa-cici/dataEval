const reportPath = "../reports/latest-report.json";

const riskClass = {
  优秀: "excellent",
  良好: "good",
  预警: "warning",
  严重: "critical",
  待实现: "pending"
};

fetch(reportPath)
  .then((response) => {
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
  })
  .then(render)
  .catch((error) => {
    document.querySelector("#run-status").textContent = `报告加载失败: ${error.message}`;
  });

function render(report) {
  document.querySelector("#run-status").textContent = `报告生成于 ${new Date(report.generated_at).toLocaleString()}`;
  document.querySelector("#final-score").textContent = report.summary["总评分"].toFixed(2);
  setRisk("#risk-level", report.summary["风险等级"]);
  document.querySelector("#dataset-name").textContent = report.dataset["名称"];
  document.querySelector("#dataset-meta").textContent = `${report.dataset["领域"]} / ${report.dataset["类型"]}`;
  document.querySelector("#sample-count").textContent = report.summary["样本数"];
  document.querySelector("#quality-candidate").textContent = report.summary["高质量候选"] ? "是" : "否";

  renderDimensions(report.dimensions);
  renderIndicators(report.indicators);
  renderIssues(report.indicators);
}

function renderDimensions(dimensions) {
  const root = document.querySelector("#dimensions");
  root.innerHTML = "";
  Object.entries(dimensions).forEach(([key, item]) => {
    const card = document.createElement("div");
    card.className = "dimension-card";
    card.innerHTML = `
      <p class="label">${item.covered_indicator_count}/${item.indicator_count} 项已覆盖</p>
      <strong class="${riskClass[item.risk_level] || ""}">${item.score.toFixed(2)}</strong>
      <p>${item.name}</p>
      <p>${item.description}</p>
      <div class="meter"><span style="width: ${Math.max(0, Math.min(100, item.score))}%"></span></div>
    `;
    root.appendChild(card);
  });
}

function renderIndicators(indicators) {
  const root = document.querySelector("#indicators");
  root.innerHTML = "";
  indicators.forEach((item) => {
    const node = document.createElement("div");
    node.className = `indicator ${item.status === "待实现" ? "muted-card" : ""}`;
    const operators = item.operators.length
      ? item.operators.map(renderOperator).join("")
      : `<div class="operator pending-box">该指标暂未接入自动检测算子，后续将补充规则、模型或人工审核流程。</div>`;
    node.innerHTML = `
      <div>
        <div class="metric-id">指标 ${item.code} · ${item.id}</div>
        <h3>${item.name}</h3>
        <p class="dimension-name">${item.dimension_name}</p>
        <p>${item.definition}</p>
        <div class="operator-list">${operators}</div>
      </div>
      <div class="indicator-score ${riskClass[item.risk_level] || ""}">${item.status === "待实现" ? "待实现" : item.score.toFixed(2)}</div>
    `;
    root.appendChild(node);
  });
}

function renderOperator(operator) {
  return `
    <div class="operator">
      <div class="operator-head">
        <strong>${operator.operator_name}</strong>
        <span class="${riskClass[operator.risk_level] || ""}">${operator.score.toFixed(2)} 分</span>
      </div>
      <p>算子ID：${operator.operator_id} · 置信度：${Math.round(operator.confidence * 100)}%</p>
      <p>证据：${operator.evidence.join(" ")}</p>
      <details>
        <summary>查看原始值与问题样本</summary>
        <pre>${escapeHtml(JSON.stringify({ 原始值: operator.raw_values, 问题样本: operator.sample_issues }, null, 2))}</pre>
      </details>
    </div>
  `;
}

function renderIssues(indicators) {
  const root = document.querySelector("#issues");
  root.innerHTML = "";
  const issueItems = indicators.filter((item) => item.issue_count > 0 || item.recommendations.length > 0 || item.status === "待实现");
  if (issueItems.length === 0) {
    root.innerHTML = `<div class="issue"><strong>暂无明显问题</strong><p>当前报告没有返回待处理建议。</p></div>`;
    return;
  }
  issueItems.forEach((item) => {
    const node = document.createElement("div");
    node.className = "issue";
    node.innerHTML = `
      <strong>指标 ${item.code} · ${item.name}</strong>
      <p>${item.dimension_name} · 状态：${item.status} · 问题数：${item.issue_count}</p>
      <p>${item.recommendations.join(" ") || (item.status === "待实现" ? "该指标需要补充自动算子、LLM辅助评估或人工审核流程。" : "请查看指标证据。")}</p>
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
