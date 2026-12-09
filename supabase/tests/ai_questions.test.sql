-- ai_questions: the only table the app writes (rate limit + audit of "Ask the data").
-- Users add and read only their own rows, and may set only the question; anon has no access;
-- nobody updates or deletes. reserve_question() counts and records in one step.
-- Runs in a transaction that is rolled back. Run with: npm run test:db
begin;
select plan(26);

-- Two users. auth.users rows are needed for the foreign key.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'pgtap-a@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'pgtap-b@example.com');
insert into public.ai_questions (user_id, question)
values ('00000000-0000-0000-0000-00000000000b', 'Question from user B');

-- 1. Configuration.
select ok((select relrowsecurity from pg_class where oid = 'public.ai_questions'::regclass), 'RLS enabled on ai_questions');
select policies_are('public', 'ai_questions',
  array['Users read their own questions', 'Users add their own questions'], 'ai_questions has only its two policies');
select policy_cmd_is('public', 'ai_questions', 'Users read their own questions', 'select', 'read policy is SELECT');
select policy_cmd_is('public', 'ai_questions', 'Users add their own questions', 'insert', 'add policy is INSERT');
select table_privs_are('public', 'ai_questions', 'anon', array[]::text[], 'anon has no privileges on ai_questions');
select table_privs_are('public', 'ai_questions', 'authenticated', array['SELECT'],
  'authenticated can only SELECT the whole table');
select column_privs_are('public', 'ai_questions', 'question', 'authenticated', array['INSERT', 'SELECT'],
  'authenticated can insert the question');
select column_privs_are('public', 'ai_questions', 'asked_at', 'authenticated', array['SELECT'],
  'authenticated cannot set asked_at');
select column_privs_are('public', 'ai_questions', 'user_id', 'authenticated', array['SELECT'],
  'authenticated cannot set user_id');
select function_privs_are('public', 'reserve_question', array['text', 'integer', 'integer'], 'anon', array[]::text[],
  'anon cannot call reserve_question');
select function_privs_are('public', 'reserve_question', array['text', 'integer', 'integer'], 'authenticated',
  array['EXECUTE'], 'authenticated can call reserve_question');
select is((select prosecdef from pg_proc where oid = 'public.reserve_question(text, integer, integer)'::regprocedure),
  false, 'reserve_question runs as the caller (security invoker), so RLS applies');

-- 2. anon: no read, no write.
set local role anon;
select throws_ok($$ select * from public.ai_questions $$, '42501', null, 'anon cannot read ai_questions');
select throws_ok($$ insert into public.ai_questions (question) values ('x') $$, '42501', null, 'anon cannot insert');
reset role;

-- 3. User A.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok($$ insert into public.ai_questions (question) values ('What runs out first?') $$,
  'user A adds a question (user_id defaults to their id)');
select results_eq($$ select user_id::text from public.ai_questions where question = 'What runs out first?' $$,
  $$ values ('00000000-0000-0000-0000-00000000000a') $$, 'the row belongs to user A');
select is((select count(*)::int from public.ai_questions), 1, 'user A sees only their own question, not user B''s');
select throws_ok(
  $$ insert into public.ai_questions (user_id, question) values ('00000000-0000-0000-0000-00000000000b', 'spoof') $$,
  '42501', null, 'user A cannot add a question as user B');
select throws_ok(
  $$ insert into public.ai_questions (question, asked_at) values ('future', now() + interval '1 day') $$,
  '42501', null, 'user A cannot choose when a question was asked');
select throws_ok($$ update public.ai_questions set question = 'edited' $$, '42501', null, 'user A cannot update');
select throws_ok($$ delete from public.ai_questions $$, '42501', null, 'user A cannot delete');
select throws_ok($$ insert into public.ai_questions (question) values ('') $$, '23514', null, 'an empty question is rejected');

-- 4. reserve_question: user A has 1 question in the window; a limit of 2 lets exactly one more in.
select is(cardinality(public.reserve_question('Second question', 2, 60)), 1,
  'reserve_question returns the one earlier question and records the new one');
select is(cardinality(public.reserve_question('Third question', 2, 60)), 2,
  'at the limit it returns both earlier questions');
select is((select count(*)::int from public.ai_questions), 2, 'the question over the limit was not recorded');
reset role;

-- 5. User B's row is still there, untouched.
select is((select count(*)::int from public.ai_questions where user_id = '00000000-0000-0000-0000-00000000000b'), 1,
  'user B''s question is intact');

select * from finish();
rollback;
