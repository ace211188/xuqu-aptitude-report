# 序曲音樂學院｜適性學習測驗報告系統

老師在網頁填一份「美化評分表」，一鍵產出與 Canva 設計一致的品牌報告 PDF。
純前端靜態網站（無框架、無 build），可直接用 GitHub Pages 上線。

## 線上使用
<https://ace211188.github.io/xuqu-aptitude-report/>

## 運作方式
1. 老師輸入 11 項指標分數 ＋ 4 樂器偏愛分配（合計剛好 5 分）。
2. 系統依附錄 B 權重計分 → 選出第一推薦樂器 → 依種子亂數抽評語（同一筆資料每次產出一致）。
3. 以「烤底圖 + 程式疊字」方式，把資料／評語／雷達圖／長條圖疊到 Canva 匯出的底圖
   （`assets/template-bg.png`）上，再用 html2canvas + jsPDF 匯出 PDF。

## 檔案
| 檔案 | 說明 |
|---|---|
| `index.html` | 版面骨架，載入 Chart.js / html2canvas / jsPDF（CDN）＋ 本地 js |
| `styles.css` | 所有樣式，含 `@font-face`（獅尾四季春加糖 subset）、疊字模式 |
| `data.js` | 計分權重、量表、評語文字庫、Supabase 設定 |
| `app.js` | 主邏輯：建表單、計分、評語、畫圖、疊字渲染、PDF、紀錄儲存 |
| `assets/template-bg.png` | 底圖（Canva 匯出，核心資產） |
| `assets/fonts/*.subset.woff2` | 獅尾四季春加糖 subset（Big5 全字集＋報告用字） |
| `tools/subset-font.py` | 重製字型 subset 用的腳本（見檔內說明） |
| `supabase_setup.sql` | 建立 `adaptive_reports` 資料表的 SQL（於 Supabase SQL Editor 執行一次） |

## 資料儲存
報告紀錄寫入 Supabase（PostgREST，publishable 公開金鑰內建於 `data.js`）；
若資料表尚未建立或連線失敗，自動退回瀏覽器 localStorage，報告照常產出。

## 字型
獅尾四季春加糖（SweiSpringSugarCJKtc，開源，作者 max32002/swei-spring）。
全字庫每檔約 7MB、載入慢，已 subset 為報告實際用字集。要重製見 `tools/subset-font.py`。

## 授權 / 素材
- 字型：獅尾四季春加糖，依原作者授權。
- 底圖與品牌素材：序曲音樂學院所有。
