-- Rate limit of "Ask the data", made atomic (security audit, Dec 10).
--
-- 1. A user may set only the question. id, user_id and asked_at always take their defaults, so
--    nobody can backdate or future-date a row (20 future rows would block the shared test account).
-- 2. reserve_question() counts the user's questions in the window and records the new one in the
--    same transaction, under a per-user lock. Two requests at the same instant can no longer both
--    pass a check made before either was recorded.

revoke insert on public.ai_questions from authenticated;
grant insert (question) on public.ai_questions to authenticated;

-- Returns when the caller asked within the last window_minutes, oldest first, read before this
-- question. The question is stored only if that list has fewer than max_questions entries.
-- The limits come from the app's config (src/config/ai.ts), not from here.
-- security invoker: RLS still scopes the read and the insert to the caller's own rows.
create function public.reserve_question(question text, max_questions integer, window_minutes integer)
returns timestamptz[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  asked timestamptz[];
begin
  -- Serialises one user's concurrent requests until this transaction ends; other users never wait.
  perform pg_advisory_xact_lock(hashtextextended('reserve_question:' || auth.uid()::text, 0));

  select coalesce(array_agg(q.asked_at order by q.asked_at), '{}')
    into asked
    from public.ai_questions q
   where q.asked_at >= now() - make_interval(mins => window_minutes);

  if cardinality(asked) < max_questions then
    insert into public.ai_questions (question) values (reserve_question.question);
  end if;

  return asked;
end;
$$;

revoke all on function public.reserve_question(text, integer, integer) from public, anon, authenticated;
grant execute on function public.reserve_question(text, integer, integer) to authenticated;
