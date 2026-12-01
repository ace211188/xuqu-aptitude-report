/* ============================================================
 * 登入（2026-12-01）
 * 測驗報告有孩子的姓名、年齡和分數，資料庫改成要密碼才能讀寫。
 * 登入後拿到一組 token，存在這台裝置；之後每個請求都帶 x-gate-token 標頭，
 * 資料庫（RLS）檢查 token 有效才給讀寫。密碼只存在資料庫（雜湊過），程式碼裡沒有。
 * 連續錯 5 次鎖 15 分鐘；90 天沒用要重新登入。
 * ============================================================ */
(function () {
  const APP = "aptitude";
  const LABEL = "staff";
  const TOKEN_KEY = "overture_gate_token";
  const SB = window.APP_DATA.SUPABASE;

  let token = null;
  try { token = localStorage.getItem(TOKEN_KEY); } catch (e) {}

  async function rpc(fn, args) {
    const res = await fetch(`${SB.url}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: { apikey: SB.key, Authorization: "Bearer " + SB.key, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error((json && json.message) || "HTTP " + res.status);
    return json;
  }

  const MSG = {
    too_many_attempts: "密碼錯太多次，請 15 分鐘後再試。",
    password_too_short: "密碼至少要 8 個字。",
    already_initialized: "密碼已經設定過了，請直接登入。",
    init_closed: "密碼還沒設定，請聯絡宇群開放設定。",
  };
  const errText = (e) => MSG[e.message] || "連線失敗，請檢查網路後再試。（" + e.message + "）";

  function save(t) {
    token = t;
    try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }

  /* ---------- 畫面 ---------- */
  const css = `
  #gate{position:fixed;inset:0;z-index:9999;background:var(--cream,#FAF3E8);display:flex;align-items:center;justify-content:center;padding:16px}
  #gate .g-card{width:100%;max-width:380px;background:var(--cream-card,#FBF6EC);border:1px solid var(--line,#D9C7A6);border-radius:16px;padding:28px 24px;box-shadow:0 10px 30px rgba(58,52,43,.08)}
  #gate h2{font-size:20px;margin:0 0 6px;color:var(--ink,#3A342B)}
  #gate p{font-size:14px;color:var(--ink-soft,#6B6152);margin:0 0 18px;line-height:1.6}
  #gate input{width:100%;box-sizing:border-box;font-size:16px;padding:12px 14px;border:1px solid var(--line,#D9C7A6);border-radius:10px;margin-bottom:10px;background:#fff}
  #gate .btn{width:100%;margin-top:6px}
  #gate .g-err{color:var(--brand-red,#C0392B);font-size:13.5px;min-height:20px;margin:4px 0 0}`;

  function render(mode, note) {
    let g = document.getElementById("gate");
    if (!g) {
      const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
      g = document.createElement("div"); g.id = "gate"; document.body.appendChild(g);
    }
    g.hidden = false;
    if (mode === "closed") {
      g.innerHTML = `<div class="g-card"><h2>🔒 尚未設定密碼</h2><p>測驗紀錄改成要密碼才能看。密碼還沒設定，請聯絡宇群。</p></div>`;
      return Promise.resolve();
    }
    const setup = mode === "setup";
    g.innerHTML = `<form class="g-card" autocomplete="on">
      <h2>🔒 ${setup ? "設定密碼" : "請輸入密碼"}</h2>
      <p>${setup ? "第一次使用，請設定測驗系統的密碼（至少 8 個字）。老師們共用這組密碼，請不要寫在看得到的地方。" : "測驗紀錄有孩子的個資，要輸入密碼才能使用。這台裝置登入一次，90 天內不用再輸入。"}</p>
      <input type="text" name="username" value="序曲適性測驗" autocomplete="username" hidden>
      <input type="password" id="g-pw" placeholder="密碼" autocomplete="${setup ? "new-password" : "current-password"}" required>
      ${setup ? `<input type="password" id="g-pw2" placeholder="再輸入一次" autocomplete="new-password" required>` : ""}
      <button class="btn btn-lg" type="submit">${setup ? "設定並進入" : "進入"}</button>
      <div class="g-err" id="g-err">${note || ""}</div>
    </form>`;
    const form = g.querySelector("form");
    setTimeout(() => g.querySelector("#g-pw").focus(), 50);
    return new Promise((resolve) => {
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const pw = g.querySelector("#g-pw").value;
        const err = g.querySelector("#g-err");
        const btn = form.querySelector("button");
        if (setup && pw !== g.querySelector("#g-pw2").value) { err.textContent = "兩次輸入的密碼不一樣。"; return; }
        btn.disabled = true; err.textContent = "";
        try {
          const r = setup ? await rpc("gate_init", { p_app: APP, p_label: LABEL, p_pw: pw })
                          : await rpc("gate_login", { p_app: APP, p_pw: pw });
          if (!r || !r.token) { err.textContent = "密碼不對，再試一次。"; btn.disabled = false; return; }
          save(r.token);
          g.hidden = true;
          resolve();
        } catch (e) { err.textContent = errText(e); btn.disabled = false; }
      });
    });
  }

  /** 確認已登入；沒登入就顯示登入畫面，登入成功才 resolve */
  async function ensure(note) {
    if (token && !note) {
      try {
        const who = await rpc("gate_whoami", { p_app: APP, p_token: token });
        if (who) return;
      } catch (e) {
        return; // 網路斷線時先讓畫面能用（存檔會退回本機），不要把人鎖在外面
      }
      save(null);
    }
    let status = { labels: [], can_init: false };
    try { status = await rpc("gate_status", { p_app: APP }); } catch (e) {}
    const mode = status.labels && status.labels.length ? "login" : status.can_init ? "setup" : "closed";
    await render(mode, note);
    if (mode === "closed") return new Promise(() => {}); // 停在這裡
  }

  async function logout() {
    const t = token; save(null);
    if (t) { try { await rpc("gate_logout", { p_token: t }); } catch (e) {} }
    location.reload();
  }

  window.Gate = {
    ensure,
    logout,
    headers: () => (token ? { "x-gate-token": token } : {}),
    /** 資料庫說沒權限（token 過期或被登出）時呼叫 */
    expired: () => { save(null); return ensure("登入已過期，請重新輸入密碼。"); },
  };
})();
