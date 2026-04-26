const reportPath = "../reports/latest-report.json";

const riskText = {
  excellent: "优秀",
  good: "良好",
  warning: "预警",
  critical: "严重"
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
  document.querySelector("#final-score").textContent = report.summary.final_score.toFixed(2);
  setRisk("#risk-level", report.summary.risk_level);
  document.querySelector("#dataset-name").textContent = report.dataset.name;
  document.querySelector("#dataset-meta").textContent = `${report.dataset.domain} / ${report.dataset.dataset_type}`;
  document.querySelector("#sample-count").textContent = report.summary.sample_count;
  document.querySelector("#quality-candidate").textContent = report.summary.high_quality_candidate ? "是" : "否";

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
      <p class="label">${key}</p>
      <strong class="${item.risk_level}">${item.score.toFixed(2)}</strong>
      <p>${item.name} · ${item.indicator_count} indicators</p>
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
    node.className = "indicator";
    node.innerHTML = `
      <div class="metric-id">${item.metric_id}</div>
      <div>
        <h3>${item.metric_name}</h3>
        <p>${item.evidence.join(" ")}</p>
      </div>
      <div class="indicator-score ${item.risk_level}">${item.score.toFixed(2)}</div>
    `;
    root.appendChild(node);
  });
}

function renderIssues(indicators) {
  const root = document.querySelector("#issues");
  root.innerHTML = "";
  const issueItems = indicators.filter((item) => item.issue_count > 0 || item.recommendations.length > 0);
  if (issueItems.length === 0) {
    root.innerHTML = `<div class="issue"><strong>暂无明显问题</strong><p>当前报告没有返回待处理建议。</p></div>`;
    return;
  }
  issueItems.forEach((item) => {
    const node = document.createElement("div");
    node.className = "issue";
    node.innerHTML = `
      <strong>${item.metric_id} · ${item.metric_name}</strong>
      <p>问题数：${item.issue_count}</p>
      <p>${item.recommendations.join(" ") || "请查看指标证据。"}</p>
    `;
    root.appendChild(node);
  });
}

function setRisk(selector, risk) {
  const node = document.querySelector(selector);
  node.textContent = riskText[risk] || risk;
  node.className = `pill ${risk}`;
}
