const trafficDesk = {cases: [], active: "operation", reports: new Map(), pending: false, error: "", status: ""};

async function trafficRequest(path, options) {
  const response = await fetch(`${apiBasePath}${path}`, options);
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(typeof payload.detail === "string" ? payload.detail : `请求失败（${response.status}）`);
  }
  return response.json();
}

function trafficOperatorIndex() {
  return new Map((state.platform?.trafficDomainSpec.dimensions ?? []).flatMap(({indicators}) =>
    indicators.flatMap(({operators}) => operators.map((operator) => [operator.id, operator]))));
}

async function openTrafficDesk() {
  if (trafficDesk.pending || trafficDesk.cases.length || trafficDesk.error) return;
  trafficDesk.pending = true;
  renderTrafficDesk();
  try {
    const {items} = await trafficRequest("/traffic-cases");
    trafficDesk.cases = items;
    await readTrafficCase(trafficDesk.active);
  } catch (error) {
    trafficDesk.error = error.message;
  } finally {
    trafficDesk.pending = false;
    renderTrafficDesk();
  }
}

async function readTrafficCase(id) {
  if (trafficDesk.reports.has(id)) return;
  const selected = trafficDesk.cases.find((item) => item.id === id);
  if (selected?.report_id) trafficDesk.reports.set(id, await trafficRequest(`/reports/${selected.report_id}`));
}

async function selectTrafficCase(id) {
  if (trafficDesk.pending || id === trafficDesk.active) return;
  trafficDesk.active = id;
  trafficDesk.pending = true;
  trafficDesk.error = "";
  trafficDesk.status = "";
  renderTrafficDesk();
  try {
    await readTrafficCase(id);
  } catch (error) {
    trafficDesk.error = error.message;
  } finally {
    trafficDesk.pending = false;
    renderTrafficDesk();
    document.querySelector(".case-tab[aria-pressed='true']")?.focus();
  }
}

async function runTrafficCase() {
  if (trafficDesk.pending) return;
  const id = trafficDesk.active;
  trafficDesk.pending = true;
  trafficDesk.error = "";
  trafficDesk.status = "正在运行本案例的交通规则…";
  renderTrafficDesk();
  try {
    const report = await trafficRequest(`/traffic-cases/${encodeURIComponent(id)}/evaluate`, {method: "POST"});
    trafficDesk.reports.set(id, report);
    trafficDesk.status = "评估完成，报告已保存。";
  } catch (error) {
    trafficDesk.error = error.message;
    trafficDesk.status = "";
  } finally {
    trafficDesk.pending = false;
    renderTrafficDesk();
    document.querySelector("#traffic-run")?.focus();
  }
  if (!trafficDesk.error) await loadPlatform();
}

function renderTrafficDesk() {
  const root = document.querySelector("#traffic-desk");
  const operators = [...trafficOperatorIndex().values()];
  const ruleCount = operators.filter((operator) => operator.status === "已实现").length;
  const stagedCount = operators.filter((operator) => operator.status === "已开发未接入").length;
  document.querySelector("#traffic-rule-count").innerHTML =
    `<strong>${ruleCount}</strong><span>已接入交通算子</span>${stagedCount ? `<span>${stagedCount} 个已开发未接入</span>` : ""}`;
  const selected = trafficDesk.cases.find((item) => item.id === trafficDesk.active);
  const report = trafficDesk.reports.get(trafficDesk.active);
  if (!selected) {
    root.innerHTML = trafficDesk.error
      ? `<div class="desk-message" role="alert">无法加载案例。${escapeHtml(trafficDesk.error)} <button class="desk-link" id="traffic-retry">重试</button></div>`
      : '<p class="desk-message" role="status">正在加载案例…</p>';
    root.querySelector("#traffic-retry")?.addEventListener("click", () => {trafficDesk.error = ""; openTrafficDesk();});
    return;
  }
  const cases = trafficDesk.cases.map((item) => `
    <button class="case-tab" type="button" data-case="${escapeHtml(item.id)}" aria-pressed="${item.id === selected.id}" ${trafficDesk.pending ? "disabled" : ""}>
      <span>${escapeHtml(item.stage)}</span><strong>${escapeHtml(item.title)}</strong>
    </button>`).join("");
  root.innerHTML = `
    <div class="case-tabs" aria-label="演示案例">${cases}</div>
    <section class="desk-case" aria-labelledby="case-title">
      <div class="desk-case-header">
        <div><p class="eyebrow">合成演示数据 / ${escapeHtml(selected.stage)}</p>
          <h2 id="case-title">${escapeHtml(selected.title)}</h2>
          <p>${escapeHtml(selected.description)}</p>
        </div>
        <button class="desk-primary" id="traffic-run" type="button" ${trafficDesk.pending ? "disabled" : ""}>${report ? "重新评估" : "运行案例"}</button>
      </div>
      ${trafficDesk.error ? `<p class="desk-error" role="alert">${escapeHtml(trafficDesk.error)}</p>` : ""}
      <p class="desk-status" role="status">${escapeHtml(trafficDesk.status)}</p>
      ${report?.traffic ? renderTrafficEvidence(report.traffic) : `<p class="desk-message">${trafficDesk.pending ? "正在读取评估记录…" : "运行案例后，这里会显示问题证据和复核建议。"}</p>`}
    </section>`;
  root.querySelectorAll("[data-case]").forEach((button) => button.addEventListener("click", () => selectTrafficCase(button.dataset.case)));
  root.querySelector("#traffic-run").addEventListener("click", runTrafficCase);
}

function renderTrafficEvidence(report) {
  const operators = trafficOperatorIndex();
  const body = report.results.map((result) => {
    const operator = operators.get(result.operator_id);
    const findings = result.samples.map(({file, record, reason, ...values}) => `
      <li>
        <strong>${escapeHtml(reason)}</strong>
        ${file ? `<code>${escapeHtml(file)} #${escapeHtml(record)}</code>` : ""}
        <div>${renderEvidenceValues(values)}</div>
      </li>`).join("");
    const status = result.status === "已执行" ? (result.issue_count ? "发现问题" : "通过") : result.status;
    const statusClass = status === "通过" ? "pass" : status === "发现问题" ? "issue" : "verify";
    const rate = result.issue_rate === null ? "—" : `${(result.issue_rate * 100).toFixed(1)}%`;
    return `<details class="evidence-rule" ${result.issue_count ? "open" : ""}>
      <summary><span>${escapeHtml(operator?.name ?? result.operator_id)}</span>
        <span class="evidence-count">${result.checked ? `${result.issue_count} / ${result.checked} ${escapeHtml(result.basis)}` : "—"}</span>
        <span class="evidence-rate">${rate}</span><span class="evidence-status ${statusClass}">${escapeHtml(status)}</span></summary>
      <div class="evidence-body">
        ${result.message ? `<p>${escapeHtml(result.message)}</p>` : ""}
        <div class="evidence-ruleset">${renderEvidenceValues(result.details)}</div>
        ${findings ? `<ul class="finding-list">${findings}</ul>` : ""}
        ${result.issue_count > result.samples.length ? `<p>展示前 ${result.samples.length} 条问题证据。</p>` : ""}
        ${result.issue_count ? `<p class="evidence-action"><strong>复核建议</strong> ${escapeHtml(result.recommendation)}</p>` : ""}
      </div>
    </details>`;
  }).join("");
  return `<div class="traffic-reading">
    <dl class="traffic-totals">
      <div><dt>CSV 记录</dt><dd>${report.records}</dd></div>
      <div><dt>已执行规则</dt><dd>${report.executed} / ${report.results.length}</dd></div>
      <div><dt>规则问题命中</dt><dd>${report.issue_count}</dd></div>
    </dl>
    <p class="traffic-method">问题命中按规则累加，同一条记录可能被多条规则命中。专项结果单独展示。</p>
    ${report.unreadable_files.length ? `<p class="desk-error">以下文件未计入检查：${escapeHtml(report.unreadable_files.join("、"))}</p>` : ""}
    ${report.unknown_rules.length ? `<p class="desk-error">清单中存在未识别的规则：${escapeHtml(report.unknown_rules.join("、"))}</p>` : ""}
    <div class="evidence-table">${body}</div>
  </div>`;
}

function renderEvidenceValues(values) {
  return Object.entries(values).map(([key, evidence]) => {
    const text = typeof evidence === "object" && evidence !== null ? JSON.stringify(evidence) : evidence ?? "—";
    return `<span><b>${escapeHtml(key)}</b> ${escapeHtml(text || (text === 0 ? 0 : "—"))}</span>`;
  }).join("");
}
