/* ============================================================
 * 序曲音樂學院｜適性學習測驗報告系統  app.js
 * ============================================================ */
const D = window.APP_DATA;

/* ---------------- 小工具 ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const round1 = (n) => Math.round(n * 10) / 10;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* 是否為「測試」紀錄：is_test 欄位為真，或（相容舊資料）姓名含「測試」字樣 */
const isTestRecord = (r) => !!(r && (r.isTest || /測試/.test(r.name || "")));

/* 依輸入內容做確定性種子（保證同一筆資料每次產出一致） */
function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];

/* ---------------- 建立輸入表單 ---------------- */
function buildForm() {
  // 11 項指標：美化版評分表（點對應分數格子選分，會變色）
  const box = $("#indicator-fields");
  box.innerHTML = "";
  D.INDICATORS.forEach((ind) => {
    const row = el("div", "rub-row");
    row.dataset.key = ind.key;
    const note = ind.note ? `<span class="rub-note">${ind.note}</span>` : "";
    row.appendChild(el("div", "rub-name",
      `<span class="rn-name">${ind.name}</span><span class="rn-scale">1–${ind.scale}</span>${note}`));
    const cells = el("div", "rub-cells");
    ind.levels.forEach((lv, i) => {
      const cell = el("button", "rub-cell");
      cell.type = "button";
      cell.dataset.key = ind.key;
      cell.dataset.val = String(i + 1);
      cell.innerHTML = `<b>${i + 1}</b><span>${lv}</span>`;
      cell.addEventListener("click", () => selectCell(ind.key, i + 1));
      cells.appendChild(cell);
    });
    row.appendChild(cells);
    box.appendChild(row);
  });

  // 偏愛分配（每格 0–5，且總和不可超過 5；不足或超過都無法送出）
  const pbox = $("#pref-fields");
  pbox.innerHTML = "";
  D.INSTRUMENTS.forEach((inst) => {
    const row = el("div", "pref-row");
    row.appendChild(el("label", null, `${inst.icon} ${inst.name}`));
    const inp = el("input");
    inp.type = "number"; inp.min = "0"; inp.max = "5"; inp.step = "1"; inp.value = "0";
    inp.id = `pref-${inst.key}`;
    inp.addEventListener("input", () => clampPref(inst.key));
    row.appendChild(inp);
    pbox.appendChild(row);
  });
}

// 點格子選分（同列互斥、變色）
function selectCell(key, val) {
  document.querySelectorAll(`.rub-cell[data-key="${key}"]`).forEach((c) =>
    c.classList.toggle("sel", Number(c.dataset.val) === val));
}

// 夾住偏愛分數：每格 0–5，且與其他樂器合計不超過 5
function clampPref(changedKey) {
  const inp = $(`#pref-${changedKey}`);
  let v = Math.floor(Number(inp.value) || 0);
  if (v < 0) v = 0;
  let others = 0;
  D.INSTRUMENTS.forEach((i) => { if (i.key !== changedKey) others += Number($(`#pref-${i.key}`).value) || 0; });
  const room = Math.max(0, D.PREFERENCE_TOTAL - others);
  if (v > room) v = room;
  inp.value = String(v);
  updatePrefTotal();
}

function updatePrefTotal() {
  let sum = 0;
  D.INSTRUMENTS.forEach((i) => { sum += Number($(`#pref-${i.key}`).value) || 0; });
  const ok = sum === D.PREFERENCE_TOTAL;
  const hint = ok ? "　✓ 已分配完成" : (sum < D.PREFERENCE_TOTAL ? "　（還要再分配，未滿無法送出）" : "");
  const t = $("#pref-total");
  t.textContent = `偏愛分配合計：${sum} / ${D.PREFERENCE_TOTAL}${hint}`;
  t.className = "pref-total " + (ok ? "ok" : "bad");
  return sum;
}

/* ---------------- 讀取 + 驗證輸入 ---------------- */
function collectInput() {
  const errs = [];
  const name = $("#f-name").value.trim();
  const age = $("#f-age").value.trim();
  const date = $("#f-date").value;
  const teacher = $("#f-teacher").value.trim();
  if (!name) errs.push("請填寫學生姓名");
  if (!date) errs.push("請填寫測驗日期");

  const scores = {};
  D.INDICATORS.forEach((ind) => {
    const cell = document.querySelector(`.rub-cell.sel[data-key="${ind.key}"]`);
    if (!cell) errs.push(`「${ind.name}」尚未評分`);
    else scores[ind.key] = Number(cell.dataset.val);
  });

  const prefs = {};
  let psum = 0;
  D.INSTRUMENTS.forEach((i) => {
    const v = Number($(`#pref-${i.key}`).value) || 0;
    prefs[i.key] = v; psum += v;
  });
  if (psum !== D.PREFERENCE_TOTAL) errs.push(`偏愛分配需合計 ${D.PREFERENCE_TOTAL} 分（目前 ${psum} 分）`);

  return { data: { name, age, date, teacher, scores, prefs }, errs };
}

/* ---------------- 計分（附錄 B） ---------------- */
function computeScores({ scores, prefs }) {
  const results = D.INSTRUMENTS.map((inst) => {
    let raw = 0;
    for (const [k, w] of Object.entries(inst.weights)) raw += (scores[k] || 0) * w;
    raw += prefs[inst.key] || 0;
    const pct = round1((raw / D.SCORE_DIVISOR) * 100);
    return { key: inst.key, name: inst.name, color: inst.color, icon: inst.icon, raw: round1(raw), pct };
  });
  // 第一推薦 = 百分比最高（同分依樂器順序）
  let top = results[0];
  results.forEach((r) => { if (r.pct > top.pct) top = r; });
  return { results, top };
}

/* ---------------- 評語生成（確定性） ---------------- */
function buildComments(data) {
  const seedStr = data.name + "|" + data.date + "|" +
    D.INDICATORS.map((i) => data.scores[i.key]).join(",") + "|" +
    D.INSTRUMENTS.map((i) => data.prefs[i.key]).join(",");
  const rnd = mulberry32(hashSeed(seedStr));

  // 依「原始指標分數」排名（與 Apps Script 一致：好評取最高三項、建議取最低三項）
  // 注意：肺活量/口腔為 1–3 量表，原始分天生偏低，較易落入建議側 —— 此為現行既有行為，保留一致。
  const ranked = D.INDICATORS.map((ind) => ({
    key: ind.key, name: ind.name,
    score: data.scores[ind.key],
  }));
  const byHigh = [...ranked].sort((a, b) => b.score - a.score);
  const byLow = [...ranked].sort((a, b) => a.score - b.score);
  const top3 = byHigh.slice(0, 3);
  const low3 = byLow.slice(0, 3);

  const goods = top3.map((r) => pick(D.INDICATOR_COMMENTS[r.key].good, rnd));
  const tips = low3.map((r) => pick(D.INDICATOR_COMMENTS[r.key].tip, rnd));
  return { goods, tips, rnd };
}

/* ---------------- 圖表 ---------------- */
// 顯示順序（對齊範例：爵士鼓、長笛、鋼琴、小提琴）
const CHART_ORDER = ["drums", "flute", "piano", "violin"];
const orderResults = (results) => CHART_ORDER.map((k) => results.find((r) => r.key === k));

// 長條圖：只畫名稱＋圓角條＋百分比，樂器圖示沿用底圖中你原本畫的（rowY 對齊那些圖示）
const BAR_ROW_Y = [59, 85, 110, 138]; // 卡片內各列中心 Y（爵士鼓/長笛/鋼琴/小提琴）
function buildBars(results) {
  const ord = orderResults(results);
  const max = Math.max(100, ...ord.map((r) => r.pct));
  return `<div class="tpl-bars">${ord.map((r, i) => `
    <div class="tpl-bar-row" style="top:${BAR_ROW_Y[i]}px">
      <span class="tpl-bar-name">${r.name}</span>
      <span class="tpl-bar-track"><span class="tpl-bar-fill" style="width:${(r.pct / max) * 100}%;background:${r.color}"></span></span>
      <span class="tpl-bar-val">${r.pct}%</span>
    </div>`).join("")}</div>`;
}

// 雷達圖：四樂器適性分數（家長友善、永遠是漂亮的形狀，不會暴露單項弱點）
let radarChart;
function drawCharts(results, scores) {
  const ctx = $("#radarChart");
  if (!ctx) return;
  const ord = orderResults(results); // 爵士鼓、長笛、鋼琴、小提琴
  const vals = ord.map((r) => r.pct);
  const grad = ctx.getContext("2d").createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, "rgba(233,196,61,.45)");
  grad.addColorStop(1, "rgba(229,137,60,.28)");
  if (radarChart) radarChart.destroy();
  radarChart = new Chart(ctx, {
    type: "radar",
    data: {
      labels: ord.map((r) => r.name),
      datasets: [{
        label: "總分", data: vals,
        backgroundColor: grad, borderColor: "#E5A93C", borderWidth: 2.5,
        pointBackgroundColor: "#E5893C", pointBorderColor: "#fff", pointBorderWidth: 1.4, pointRadius: 4,
        tension: 0.02,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false },
        tooltip: { callbacks: { label: (c) => ` ${ord[c.dataIndex].name}：${c.raw}%` } } },
      scales: {
        r: {
          suggestedMin: 0, suggestedMax: Math.max(100, ...vals),
          ticks: { display: false, stepSize: 25 },
          grid: { color: "#E3D4B5" }, angleLines: { color: "#E3D4B5" },
          pointLabels: { font: { size: 15, weight: "700", family: "SweiSpringSugar, Noto Sans TC" }, color: "#5A4B36" },
        },
      },
      animation: false,
    },
  });
}

/* ---------------- 渲染報告（底圖＋座標疊字） ---------------- */
// 依字數自動縮字級，避免長姓名/長評語跑版
function fitFont(str, base, min, budget) {
  const len = [...String(str || "")].length || 1;
  return Math.max(min, Math.min(base, budget / len));
}
function renderReport(data, comp, comments) {
  const { results, top } = comp;
  const recoText = pick(D.INSTRUMENT_COMMENTS[top.key].reco, comments.rnd);
  const teacherText = pick(D.INSTRUMENT_COMMENTS[top.key].teacher, comments.rnd);
  const g = comments.goods, t = comments.tips;

  $("#report").innerHTML = `
    <img class="tpl-bg" src="assets/template-bg.png" alt="" />

    <!-- 學生資料列（top=標籤列垂直中心，配合 translateY(-50%) 置中對齊） -->
    <div class="ov info" style="left:92px;top:187px;font-size:${fitFont(data.name,15,10,150)}px;font-weight:700">${esc(data.name)}</div>
    <div class="ov info" style="left:235px;top:187px;font-size:15px;font-weight:700">${esc(String(data.age || ""))}</div>
    <div class="ov info" style="left:334px;top:187px;font-size:13px;font-weight:700">${esc(data.date)}</div>
    <div class="ov info" style="left:504px;top:187px;font-size:${fitFont(data.teacher,14,9,132)}px;font-weight:700">${esc(data.teacher || "")}</div>

    <!-- 第一推薦樂器（往右往下） -->
    <div class="ov inst-name" style="left:248px;top:283px">${esc(top.name)}</div>
    <div class="ov reco-text" style="left:231px;top:357px;width:292px">${esc(recoText)}</div>

    <!-- 好評 ×3（往右讓開列點） -->
    <div class="ov cmt" style="left:611px;top:311px;width:205px">${esc(g[0])}</div>
    <div class="ov cmt" style="left:611px;top:340px;width:205px">${esc(g[1])}</div>
    <div class="ov cmt" style="left:611px;top:374px;width:205px">${esc(g[2])}</div>

    <!-- 建議 ×3（往右讓開列點） -->
    <div class="ov cmt" style="left:875px;top:309px;width:197px">${esc(t[0])}</div>
    <div class="ov cmt" style="left:875px;top:343px;width:197px">${esc(t[1])}</div>
    <div class="ov cmt" style="left:875px;top:379px;width:197px">${esc(t[2])}</div>

    <!-- 老師建議 -->
    <div class="ov teacher-text" style="left:621px;top:566px;width:430px">${esc(teacherText)}</div>

    <!-- 雷達圖（四樂器，家長友善） -->
    <div class="chart-zone radar-zone">
      <div class="cz-title">四象限適性量表</div>
      <div class="cz-body"><canvas id="radarChart"></canvas></div>
    </div>

    <!-- 長條圖（四項樂器適性分數） -->
    <div class="chart-zone bar-zone">
      <div class="cz-title">四項樂器適性分數</div>
      ${buildBars(results)}
    </div>
  `;
  drawCharts(results, data.scores);
}

/* ---------------- 各項分數面板（歷史檢視用，僅檢視不可改動） ---------------- */
function renderScoresPanel(data, comp) {
  const box = $("#report-scores");
  const indRows = D.INDICATORS.map((ind) => {
    const v = data.scores[ind.key];
    const lv = (v && ind.levels[v - 1]) ? ind.levels[v - 1] : "—";
    return `<tr>
      <td class="rs-name">${esc(ind.name)}</td>
      <td class="rs-val">${v != null ? v : "—"} <span class="rs-scale">/ ${ind.scale}</span></td>
      <td class="rs-desc">${esc(lv)}</td>
    </tr>`;
  }).join("");

  const prefRow = D.INSTRUMENTS.map((i) =>
    `<span class="rs-chip">${i.icon} ${esc(i.name)}：<b>${data.prefs[i.key] || 0}</b></span>`).join("");
  const resRow = comp.results.map((r) =>
    `<span class="rs-chip">${r.icon} ${esc(r.name)}：<b>${r.pct}%</b></span>`).join("");

  box.innerHTML = `
    <div class="rs-inner">
      <h2 class="rs-title">各項評分明細　<span class="rs-readonly">僅檢視 · 不可修改</span></h2>
      <table class="rs-table">
        <thead><tr><th>指標</th><th>分數</th><th>級距描述</th></tr></thead>
        <tbody>${indRows}</tbody>
      </table>
      <div class="rs-sub">樂器偏愛分配（共 ${D.PREFERENCE_TOTAL} 分）</div>
      <div class="rs-chips">${prefRow}</div>
      <div class="rs-sub">四樂器適性分數</div>
      <div class="rs-chips">${resRow}</div>
    </div>
  `;
}

/* ---------------- 畫面切換 ＋ 報告縮放 ---------------- */
const REPORT_W = 1123, REPORT_H = 794;
// 依可用寬度把報告等比縮放，讓整份報告完整顯示（不超過原尺寸）
function fitReport() {
  const stage = $("#report-stage");
  const fit = $("#report-fit");
  const rep = $("#report");
  if (!stage || !fit || !rep) return;
  const avail = stage.clientWidth - 32;          // 扣掉左右 padding
  const scale = Math.min(1, avail / REPORT_W);
  rep.style.transform = `scale(${scale})`;
  fit.style.width = REPORT_W * scale + "px";
  fit.style.height = REPORT_H * scale + "px";
}

const VIEWS = ["input-view", "report-view", "history-view", "summary-view"];
function hideAllViews() { VIEWS.forEach((id) => { const v = document.getElementById(id); if (v) v.hidden = true; }); }

let reportMode = "generate"; // "generate"（產生後）｜"review"（歷史檢視）
function showReport(mode, isTest) {
  reportMode = mode;
  hideAllViews();
  $("#report-view").hidden = false;

  const back = $("#btn-back");
  back.textContent = (mode === "review") ? "← 返回歷史紀錄" : "← 返回編輯";
  $("#report-scores").hidden = (mode !== "review");
  $("#report-test-badge").hidden = !isTest;

  fitReport();
  window.scrollTo(0, 0);
}
function showInput() { hideAllViews(); $("#input-view").hidden = false; window.scrollTo(0, 0); }
function showHistory() { hideAllViews(); $("#history-view").hidden = false; renderHistoryPage(); window.scrollTo(0, 0); }
function showSummary() { hideAllViews(); $("#summary-view").hidden = false; renderSummary(); window.scrollTo(0, 0); }

/* ---------------- 主流程：產生報告 ---------------- */
let lastData = null;
function generate(isTest) {
  const { data, errs } = collectInput();
  const msg = $("#msg");
  if (errs.length) {
    msg.className = "msg err";
    msg.innerHTML = "⚠️ " + errs.slice(0, 4).join("<br>⚠️ ") +
      (errs.length > 4 ? `<br>…共 ${errs.length} 項待補` : "");
    msg.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  msg.className = "msg"; msg.textContent = "";
  const comp = computeScores(data);
  const comments = buildComments(data);
  renderReport(data, comp, comments);
  lastData = { data, comp };
  rememberTeacher(data.teacher);
  saveRecord(data, comp, !!isTest);
  showReport("generate", !!isTest);   // 產生後跳轉到報告畫面
}

/* ---------------- 歷史檢視（僅檢視不可改動） ---------------- */
function openReview(id) {
  const r = records.find((x) => x.id === id);
  if (!r) return;
  const data = { name: r.name, age: r.age, date: r.date, teacher: r.teacher, scores: r.scores || {}, prefs: r.prefs || {} };
  const comp = computeScores(data);
  const comments = buildComments(data);
  renderReport(data, comp, comments);
  renderScoresPanel(data, comp);
  lastData = { data, comp };
  showReport("review", isTestRecord(r));
}

/* ---------------- PDF 匯出 ---------------- */
async function exportPDF() {
  if (!lastData) return;
  const { data } = lastData;
  const node = $("#report");
  // 擷取前先解除螢幕縮放，確保以原始 1123×794 清晰輸出，之後還原
  const prevTransform = node.style.transform;
  node.style.transform = "none";
  let canvas;
  try {
    await document.fonts.ready;
    canvas = await html2canvas(node, { scale: 2, backgroundColor: "#FAF3E8", useCORS: true });
  } finally {
    node.style.transform = prevTransform;
  }
  const img = canvas.toDataURL("image/jpeg", 0.95);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  const ratio = Math.min(pw / canvas.width, ph / canvas.height);
  const w = canvas.width * ratio, h = canvas.height * ratio;
  pdf.addImage(img, "JPEG", (pw - w) / 2, (ph - h) / 2, w, h);
  const d = (data.date || "").replace(/-/g, "");
  pdf.save(`${d}_${data.name}_適性測驗報告.pdf`);
}

/* 列印：@media print 會隱藏其他畫面、以原尺寸輸出報告 */
function printReport() {
  if (!lastData) return;
  window.print();
}

/* ---------------- 紀錄儲存（Supabase 優先，否則 localStorage） ---------------- */
const LS_KEY = "overture_reports";
const SB = D.SUPABASE;
const useCloud = () => !!(SB.url && SB.key);
let records = [];          // 記憶體快取，畫面由此渲染

function sbHeaders(extra) {
  return Object.assign({ apikey: SB.key, Authorization: "Bearer " + SB.key,
    "Content-Type": "application/json" }, window.Gate ? Gate.headers() : {}, extra || {});
}
// 資料庫回「沒權限」＝登入過期：請使用者重新登入
const isDenied = (res) => res.status === 401 || res.status === 403;

// 把一筆輸入 + 結果，轉成資料列
function toRow(data, comp, isTest) {
  return {
    id: data.date + "|" + data.name,
    name: data.name, age: data.age ? Number(data.age) : null,
    test_date: data.date, teacher: data.teacher,
    scores: data.scores, prefs: data.prefs,
    results: comp.results, top_instrument: comp.top.name,
    is_test: !!isTest,
  };
}
// 資料列 → 畫面/表單用格式
const rowToRec = (r) => ({
  id: r.id, name: r.name, age: r.age, date: r.test_date, teacher: r.teacher,
  scores: r.scores, prefs: r.prefs, top: r.top_instrument,
  isTest: !!r.is_test || /測試/.test(r.name || ""),
});

async function saveRecord(data, comp, isTest) {
  const row = toRow(data, comp, isTest);
  if (useCloud()) {
    try {
      const post = () => fetch(`${SB.url}/rest/v1/${SB.table}?on_conflict=id`, {
        method: "POST",
        headers: sbHeaders({ Prefer: "resolution=merge-duplicates,return=minimal" }),
        body: JSON.stringify(row),
      });
      let res = await post();
      if (isDenied(res)) { await Gate.expired(); res = await post(); }
      if (!res.ok) throw new Error("save HTTP " + res.status);
      await refreshRecords();
      return;
    } catch (e) { console.warn("Supabase 儲存失敗，改存本機", e); }
  }
  const rec = rowToRec(row);
  const i = records.findIndex((r) => r.id === rec.id);
  if (i >= 0) records[i] = rec; else records.unshift(rec);
  localStorage.setItem(LS_KEY, JSON.stringify(records.slice(0, 200)));
  afterRecordsChanged();
}

async function refreshRecords() {
  if (useCloud()) {
    try {
      const res = await fetch(
        `${SB.url}/rest/v1/${SB.table}?select=*&order=test_date.desc&limit=500`,
        { headers: sbHeaders() });
      if (!res.ok) throw new Error("read HTTP " + res.status);
      records = (await res.json()).map(rowToRec);
    } catch (e) { console.warn("Supabase 讀取失敗，改讀本機", e); records = readLocal(); }
  } else {
    records = readLocal();
  }
  afterRecordsChanged();
}
function readLocal() {
  try {
    const arr = JSON.parse(localStorage.getItem(LS_KEY)) || [];
    return arr.map((r) => ({ ...r, isTest: !!r.isTest || /測試/.test(r.name || "") }));
  } catch { return []; }
}

// 紀錄變動後，重繪目前開著的動態畫面
function afterRecordsChanged() {
  if (!$("#history-view").hidden) renderHistoryPage();
  if (!$("#summary-view").hidden) renderSummary();
}

/* ---------------- 歷史紀錄畫面（以月份區分、可依老師檢視、日期正反排序） ---------------- */
let histTeacher = "";        // ""＝全部老師
let histSort = "desc";       // "desc"＝新→舊、"asc"＝舊→新
let histExpanded = null;     // 展開中的月份集合（預設＝本月，其餘收合）

// 所有出現過的老師（預設清單 + 自訂 + 紀錄內），供篩選下拉用
function allTeachers() {
  const fromRecords = records.map((r) => r.teacher).filter(Boolean);
  return [...new Set([...TEACHER_PRESETS, ...loadTeachers(), ...fromRecords])];
}

function renderHistoryPage() {
  // 老師篩選下拉
  const sel = $("#hist-teacher");
  sel.innerHTML = `<option value="">全部老師</option>` +
    allTeachers().map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("");
  sel.value = histTeacher;

  // 排序鍵按鈕文字
  $("#btn-hist-sort").textContent = histSort === "desc" ? "日期 ↓ 新→舊" : "日期 ↑ 舊→新";

  let list = records.slice();
  if (histTeacher) list = list.filter((r) => r.teacher === histTeacher);
  const cmp = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  list.sort((a, b) => histSort === "desc" ? -cmp(a, b) : cmp(a, b));

  const box = $("#history-list");
  if (!list.length) { box.innerHTML = `<div class="empty">尚無紀錄</div>`; return; }

  // 依月份分組（YYYY-MM）
  const groups = {};
  list.forEach((r) => { const m = (r.date || "").slice(0, 7); (groups[m] = groups[m] || []).push(r); });
  const months = Object.keys(groups).sort((a, b) => histSort === "desc" ? (a < b ? 1 : -1) : (a > b ? 1 : -1));

  // 預設展開「本月」，其餘收合；找不到本月則展開最靠前的月份
  if (histExpanded === null) histExpanded = new Set([new Date().toISOString().slice(0, 7)]);
  if (months.length && !months.some((m) => histExpanded.has(m))) histExpanded.add(months[0]);

  box.innerHTML = months.map((m) => {
    const [y, mo] = m.split("-");
    const open = histExpanded.has(m);
    const items = groups[m].map((r) => {
      const badge = isTestRecord(r) ? `<span class="mini-badge">測試</span>` : "";
      return `<div class="hist-item ${isTestRecord(r) ? "is-test" : ""}" data-id="${esc(r.id)}">
        <span class="hi-name">${esc(r.name)}${badge}</span>
        <span class="hi-date">${esc(r.date)}</span>
        <span class="hi-teacher">${esc(r.teacher || "—")}</span>
        <span class="hi-top">推薦 ${esc(r.top || "—")}</span>
        <span class="hi-go">檢視 ›</span>
      </div>`;
    }).join("");
    return `<section class="hist-month ${open ? "" : "collapsed"}">
      <h3 class="hist-month-title" data-toggle="${m}">
        <span class="hm-caret">${open ? "▾" : "▸"}</span>${y} 年 ${Number(mo)} 月 <span class="hm-count">${groups[m].length} 筆</span>
      </h3>
      <div class="hist-items">${items}</div>
    </section>`;
  }).join("");

  // 點月份標題 → 展開／收合
  box.querySelectorAll(".hist-month-title").forEach((h) =>
    h.addEventListener("click", () => {
      const m = h.dataset.toggle;
      if (histExpanded.has(m)) histExpanded.delete(m); else histExpanded.add(m);
      renderHistoryPage();
    }));
  // 點紀錄 → 檢視
  box.querySelectorAll(".hist-item").forEach((n) =>
    n.addEventListener("click", () => openReview(n.dataset.id)));
}

/* ---------------- 每月結算（每月每位老師執行幾次正式適性測驗） ---------------- */
function renderSummary() {
  const box = $("#summary-content");
  const official = records.filter((r) => !isTestRecord(r));
  const testTotal = records.length - official.length;

  if (!official.length) {
    box.innerHTML = `<div class="empty">尚無正式紀錄${testTotal ? `（另有 ${testTotal} 筆測試紀錄不列入）` : ""}</div>`;
    return;
  }

  const tName = (r) => r.teacher || "（未填）";
  const present = [...new Set(official.map(tName))];
  // 欄位順序：預設老師（有紀錄者）在前，其餘老師在後
  const teachers = [
    ...TEACHER_PRESETS.filter((t) => present.includes(t)),
    ...present.filter((t) => !TEACHER_PRESETS.includes(t)),
  ];

  const months = [...new Set(official.map((r) => (r.date || "").slice(0, 7)))].sort().reverse();

  const head = `<tr><th>月份</th>${teachers.map((t) => `<th>${esc(t)}</th>`).join("")}<th>合計</th></tr>`;
  const rows = months.map((m) => {
    const [y, mo] = m.split("-");
    let rowTotal = 0;
    const cells = teachers.map((t) => {
      const c = official.filter((r) => (r.date || "").slice(0, 7) === m && tName(r) === t).length;
      rowTotal += c;
      return `<td>${c || ""}</td>`;
    }).join("");
    return `<tr><td class="sum-month">${y}/${Number(mo)}</td>${cells}<td class="sum-total">${rowTotal}</td></tr>`;
  }).join("");

  let grand = 0;
  const totalCells = teachers.map((t) => {
    const c = official.filter((r) => tName(r) === t).length;
    grand += c;
    return `<td class="sum-total">${c}</td>`;
  }).join("");

  box.innerHTML = `
    <div class="sum-wrap">
      <table class="sum-table">
        <thead>${head}</thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td class="sum-month">總計</td>${totalCells}<td class="sum-total">${grand}</td></tr></tfoot>
      </table>
    </div>
    <p class="sum-note">＊每格數字＝該月該老師執行的<b>正式</b>適性測驗次數；測試紀錄（共 ${testTotal} 筆）不列入結算。</p>
  `;
}

/* ---------------- 測驗老師清單（預設 6 位 + 記住新輸入的） ---------------- */
const TEACHER_PRESETS = ["宇群", "奕寬", "美君", "恩妤", "孟凱", "蓁芸"];
const LS_TEACHERS = "overture_teachers";
function loadTeachers() { try { return JSON.parse(localStorage.getItem(LS_TEACHERS)) || []; } catch { return []; } }
function renderTeacherOptions() {
  const all = [...new Set([...TEACHER_PRESETS, ...loadTeachers()])];
  const dl = $("#teacher-list");
  if (dl) dl.innerHTML = all.map((n) => `<option value="${esc(n)}"></option>`).join("");
}
function rememberTeacher(name) {
  name = (name || "").trim();
  if (!name || TEACHER_PRESETS.includes(name)) return;
  const cur = loadTeachers();
  if (!cur.includes(name)) {
    cur.push(name);
    localStorage.setItem(LS_TEACHERS, JSON.stringify(cur));
    renderTeacherOptions();
  }
}

/* ---------------- 啟動 ---------------- */
window.addEventListener("DOMContentLoaded", () => {
  buildForm();
  renderTeacherOptions();
  updatePrefTotal();
  $("#f-date").value = new Date().toISOString().slice(0, 10);

  $("#btn-gen").addEventListener("click", () => generate(false));
  $("#btn-gen-test").addEventListener("click", () => generate(true));
  $("#btn-pdf").addEventListener("click", exportPDF);
  $("#btn-print").addEventListener("click", printReport);
  $("#btn-back").addEventListener("click", () => { reportMode === "review" ? showHistory() : showInput(); });

  // 頂部導覽
  $("#btn-history").addEventListener("click", showHistory);
  $("#btn-summary").addEventListener("click", showSummary);
  $("#btn-hist-back").addEventListener("click", showInput);
  $("#btn-sum-back").addEventListener("click", showInput);
  $("#btn-logout").addEventListener("click", () => { if (confirm("登出這台裝置？下次要重新輸入密碼。")) Gate.logout(); });

  // 歷史紀錄篩選 / 排序
  $("#hist-teacher").addEventListener("change", (e) => { histTeacher = e.target.value; renderHistoryPage(); });
  $("#btn-hist-sort").addEventListener("click", () => { histSort = histSort === "desc" ? "asc" : "desc"; renderHistoryPage(); });

  // 先登入（資料庫要密碼才能讀寫），再讀紀錄
  (useCloud() ? Gate.ensure() : Promise.resolve()).then(refreshRecords);
});
// 視窗縮放時，若正在看報告則重新計算縮放比例
window.addEventListener("resize", () => {
  if (!$("#report-view").hidden) fitReport();
});
