-- 들키지 마! 수목학 기말고사 — 순위표 테이블
-- Supabase 대시보드 > SQL Editor 에 붙여넣고 Run

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  nickname text not null check (char_length(nickname) between 1 and 12),
  score int not null check (score between 0 and 100000),
  tool text check (tool is null or char_length(tool) <= 40),
  created_at timestamptz not null default now()
);

create index if not exists scores_created_at_idx on public.scores (created_at);
create index if not exists scores_score_idx on public.scores (score desc);

alter table public.scores enable row level security;

-- 누구나(로그인 없이) 순위 보기
drop policy if exists "anyone can read scores" on public.scores;
create policy "anyone can read scores" on public.scores for select to anon using (true);

-- 누구나 점수 등록 (수정/삭제는 불가)
drop policy if exists "anyone can add a score" on public.scores;
create policy "anyone can add a score" on public.scores for insert to anon with check (true);
