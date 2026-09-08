-- ============================================================
-- 序曲音樂學院｜適性測驗報告系統  Supabase 建表 SQL
-- 用法：到 Supabase 專案 → SQL Editor → 貼上執行一次
-- （本機無法跑 DDL，故需你手動執行；執行後我用 curl 驗證欄位到位）
-- ============================================================

create table if not exists public.adaptive_reports (
  id          text primary key,               -- 自然鍵：測驗日期|姓名，重測同一天會覆蓋
  name        text not null,
  age         int,
  test_date   date not null,
  teacher     text,
  scores      jsonb not null,                 -- 11 項指標分數 {resilience:5,...}
  prefs       jsonb not null,                 -- 偏愛分配 {piano:0,violin:1,...}
  results     jsonb,                           -- 四樂器計算結果（百分比等）
  top_instrument text,                         -- 第一推薦樂器
  is_test     boolean not null default false,  -- 測試紀錄（不列入老師正式結算，但仍存於歷史）
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 既有資料表補欄位（重複執行安全）
alter table public.adaptive_reports
  add column if not exists is_test boolean not null default false;

-- 以往名稱含「測試」字樣的舊資料，一併標記為測試
update public.adaptive_reports
  set is_test = true
  where is_test = false and name like '%測試%';

-- 依測驗日期排序查詢用
create index if not exists idx_adaptive_reports_date
  on public.adaptive_reports (test_date desc);

-- 開啟 RLS 並對 anon 全開（沿用教材庫存系統的模式）
alter table public.adaptive_reports enable row level security;

drop policy if exists "anon_all" on public.adaptive_reports;
create policy "anon_all" on public.adaptive_reports
  for all to anon
  using (true) with check (true);

-- updated_at 自動更新
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_touch_adaptive_reports on public.adaptive_reports;
create trigger trg_touch_adaptive_reports
  before update on public.adaptive_reports
  for each row execute function public.touch_updated_at();
