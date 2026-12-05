-- SQL tests for 20261205120000_items.sql (counts on runs, stats, owned items, birds, grants).
-- Run after accounts.test.sql on the same throwaway database (docs/server.md).
\set ON_ERROR_STOP 1
create function pg_temp.expect_error(stmt text, state text, msg text default null) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'expected % from: %', state, stmt;
exception when others then
  if sqlstate <> state or (msg is not null and sqlerrm <> msg) then
    raise exception 'got % "%" (expected % %) from: %', sqlstate, sqlerrm, state, msg, stmt;
  end if;
end $$;
grant execute on function pg_temp.expect_error(text, text, text) to anon, authenticated, service_role;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
grant execute on function pg_temp.check(boolean, text) to anon, authenticated, service_role;

-- Two students: one Interlink with a name, one with no name yet.
insert into auth.users (id, email) values
  ('44444444-0000-0000-0000-000000000000', '202355555@yu.edu.sa'),
  ('55555555-0000-0000-0000-000000000000', '202466666@yu.edu.sa');
set role service_role;
select public.create_account('44444444-0000-0000-0000-000000000000', 2023::smallint);
select public.create_account('55555555-0000-0000-0000-000000000000', 2024::smallint);
reset role;
set role authenticated; set request.jwt.claim.sub = '44444444-0000-0000-0000-000000000000';
select public.save_profile('LAW', 'LAW', true, 'm');
select public.claim_name(13::smallint, 8::smallint, 44::smallint);
reset role; reset request.jwt.claim.sub;

-- Runs carry the replay's counts; an invalid run keeps none.
set role service_role;
select public.record_run(null, '44444444-0000-0000-0000-000000000000', 'mobile-1', 'hard', 1, '{0}', 900, true, null,
  40, 35, 5, 120, 'hit', 'aa', 40, 22, 3);
select public.record_run(null, '44444444-0000-0000-0000-000000000000', 'mobile-1', 'normal', 2, '{0}', 900, true, null,
  60, 50, 10, 120, 'hit', 'bb', 60, 30, 8);
select public.record_run(null, '44444444-0000-0000-0000-000000000000', 'mobile-1', 'hard', 3, '{0}', 900, false, 'tooFast',
  99, 99, 0, 297, 'hit', 'cc', 99, 40, 40);
select public.record_run(null, '44444444-0000-0000-0000-000000000000', 'mobile-1', 'easy', 4, '{0}', 900, true, null,
  5, 5, 0, 5, 'hit', 'dd', 5);
reset role;
select pg_temp.check((select passed is null and risky_forks is null from public.runs where hash = 'cc'), 'invalid run stores no counts');
select pg_temp.check((select passed is null from public.runs where hash = 'dd'), 'old-style call still works');

set role service_role;
select pg_temp.check(public.player_stats('44444444-0000-0000-0000-000000000000', 'mobile-1') =
  '{"verifiedRuns": 3, "hardBestPassed": 22, "riskyForks": 11, "flowers": 15, "impact": 245, "playDays": 1, "bestRank": 1}'::jsonb,
  'stats from verified runs only, rank from the boards');
select pg_temp.check(public.player_stats('55555555-0000-0000-0000-000000000000', 'mobile-1') =
  '{"verifiedRuns": 0, "hardBestPassed": 0, "riskyForks": 0, "flowers": 0, "impact": 0, "playDays": 0, "bestRank": 0}'::jsonb,
  'stats of a player with no runs');

-- Granting is idempotent and returns only what is new.
select pg_temp.check(public.grant_items('44444444-0000-0000-0000-000000000000', array['dsc_lanyard', 'sports_visor'], 1)
  = array['dsc_lanyard', 'sports_visor'], 'grant returns new items');
select pg_temp.check(public.grant_items('44444444-0000-0000-0000-000000000000', array['dsc_lanyard', 'medal_bronze'])
  = array['medal_bronze'], 'already owned items are not new');
select pg_temp.check(public.grant_items('44444444-0000-0000-0000-000000000000', '{}') = '{}', 'nothing to grant');
select pg_temp.expect_error($$select public.grant_items('44444444-0000-0000-0000-000000000000', array['Bad Id'])$$, '23514');

select pg_temp.check(public.bird_wearer('44444444-0000-0000-0000-000000000000') =
  '{"owned": ["dsc_lanyard", "medal_bronze", "sports_visor"], "interlink": true, "hasName": true}'::jsonb, 'wearer');
select pg_temp.check(public.bird_wearer('55555555-0000-0000-0000-000000000000') =
  '{"owned": [], "interlink": false, "hasName": false}'::jsonb, 'wearer without a name');
select pg_temp.check(public.bird_wearer('99999999-0000-0000-0000-000000000000') is null, 'not a student');

select pg_temp.check(public.save_bird('44444444-0000-0000-0000-000000000000',
  '{"v": 1, "items": {"eyes": "sports_visor", "neck": "dsc_lanyard"}, "colours": {"sports_visor": [3], "dsc_lanyard": [7]}}'),
  'bird saved');
select pg_temp.check(not public.save_bird('55555555-0000-0000-0000-000000000000', '{"v": 1, "items": {}}'), 'no profile: not saved');
select pg_temp.expect_error($$select public.save_bird('44444444-0000-0000-0000-000000000000', '[1]')$$, '23514');
reset role;

-- Players read their own items and bird, and see birds on the board.
set role authenticated; set request.jwt.claim.sub = '44444444-0000-0000-0000-000000000000';
select pg_temp.check((select public.get_me()->'items') = '["dsc_lanyard", "medal_bronze", "sports_visor"]'::jsonb, 'get_me items');
select pg_temp.check((select public.get_me()->'bird'->'items'->>'eyes') = 'sports_visor', 'get_me bird');
select pg_temp.check((select count(*) = 3 from public.player_items), 'read own items');
select pg_temp.expect_error($$insert into public.player_items (user_id, item_id) values ('44444444-0000-0000-0000-000000000000', 'crown')$$, '42501');
select pg_temp.expect_error($$select public.grant_items('44444444-0000-0000-0000-000000000000', array['crown'])$$, '42501');
select pg_temp.expect_error($$select public.save_bird('44444444-0000-0000-0000-000000000000', '{}')$$, '42501');
select pg_temp.expect_error($$select public.player_stats('44444444-0000-0000-0000-000000000000', 'mobile-1')$$, '42501');
select pg_temp.expect_error($$select public.bird_wearer('44444444-0000-0000-0000-000000000000')$$, '42501');
reset role;
set role authenticated; set request.jwt.claim.sub = '55555555-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) = 0 from public.player_items), 'others'' items hidden');
select pg_temp.check((select public.get_me()->'items') = '[]'::jsonb and (select public.get_me()->'bird') = 'null'::jsonb, 'no items, no bird');
reset role; reset request.jwt.claim.sub;
set role anon;
select pg_temp.check((select bird->'items'->>'eyes' from public.get_leaderboard('hard') where nickname like '% 44') = 'sports_visor', 'board shows the bird');
select pg_temp.expect_error($$select * from public.player_items$$, '42501');
reset role;

-- Deleting an account deletes its items.
delete from auth.users where id = '44444444-0000-0000-0000-000000000000';
select pg_temp.check((select count(*) = 0 from public.player_items where user_id = '44444444-0000-0000-0000-000000000000'), 'items deleted with the account');
\echo ALL ITEMS SQL CHECKS PASSED
