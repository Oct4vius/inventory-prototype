-- ai_questions: the only table the app writes (rate limit + audit of "Ask the data").
-- Users add and read only their own rows; anon has no access; nobody updates or deletes.
-- Runs in a transaction that is rolled back. Run with: npm run test:db
begin;
select plan(16);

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
select table_privs_are('public', 'ai_questions', 'authenticated', array['INSERT', 'SELECT'],
  'authenticated can only INSERT and SELECT ai_questions');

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
select throws_ok($$ update public.ai_questions set question = 'edited' $$, '42501', null, 'user A cannot update');
select throws_ok($$ delete from public.ai_questions $$, '42501', null, 'user A cannot delete');
select throws_ok($$ insert into public.ai_questions (question) values ('') $$, '23514', null, 'an empty question is rejected');
reset role;

-- 4. User B's row is still there, untouched.
select is((select count(*)::int from public.ai_questions where user_id = '00000000-0000-0000-0000-00000000000b'), 1,
  'user B''s question is intact');

select * from finish();
rollback;
