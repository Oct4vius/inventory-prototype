-- Questions asked to "Ask the data". One row per question, written by the signed-in user's own
-- session (no secret key involved). Two uses:
--   1. rate limit: the AI route counts the user's rows in the last window before calling Claude;
--   2. audit: what was asked, by whom, when.
-- This is the only table the app writes. Users can add and read only their own rows; nobody
-- can change or delete a row through the Data API.

create table public.ai_questions (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 1000),
  asked_at timestamptz not null default now()
);
create index ai_questions_user_time_idx on public.ai_questions (user_id, asked_at desc);

-- Grants: anon nothing; authenticated may insert and read, never update or delete.
revoke all on public.ai_questions from anon, authenticated;
grant select, insert on public.ai_questions to authenticated;

alter table public.ai_questions enable row level security;

-- (select auth.uid()) is evaluated once per statement, not once per row.
create policy "Users read their own questions" on public.ai_questions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Users add their own questions" on public.ai_questions
  for insert to authenticated
  with check (user_id = (select auth.uid()));
