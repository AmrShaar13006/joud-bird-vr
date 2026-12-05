-- Customization, PR 2 (plan approved by Amr 5 Dec 2026): earned items and the player's bird.
-- The item catalogue lives in code (src/items, bundled as _shared/joud-items.js); the database
-- stores only ids. Starter and signed-in items are never stored: only earned ones are owned.
-- New migration only: nothing earlier is edited.

-- ---------- the counts earned items need, from the server's replay ----------
-- Null on runs stored before this migration (counted as 0).
alter table public.runs add column passed integer check (passed >= 0);
alter table public.runs add column risky_forks integer check (risky_forks >= 0);

-- ---------- the bird: item ids and palette indexes, checked by the save-bird function ----------
-- Null means Joud as she is (her own glasses, nothing else).
alter table public.profiles add column bird jsonb
  check (bird is null or (jsonb_typeof(bird) = 'object' and octet_length(bird::text) <= 2048));

-- ---------- owned items: milestones (submit-run) and the crown (officers) ----------
create table public.player_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null check (item_id ~ '^[a-z][a-z0-9_]{0,39}$'),
  earned_at timestamptz not null default now(),
  -- The verified run that earned it (null for officer grants or once the run is gone).
  run_id bigint references public.runs (id) on delete set null,
  primary key (user_id, item_id)
);

alter table public.player_items enable row level security;
create policy "read own items" on public.player_items
  for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.player_items from anon;
revoke insert, update, delete, truncate on public.player_items from authenticated;

-- ---------- record_run stores the two counts ----------
-- Same as 20261124120000_ranked_runs.sql plus p_passed and p_risky_forks.
drop function public.record_run(uuid, uuid, text, text, bigint, integer[], integer, boolean, text, integer, integer, integer, integer, text, text, integer);
create function public.record_run(
  p_ticket uuid, p_user uuid, p_ruleset text, p_mode text, p_seed bigint,
  p_flaps integer[], p_end_tick integer, p_valid boolean, p_reason text,
  p_score integer, p_obstacle_points integer, p_flowers integer, p_impact integer,
  p_end_reason text, p_hash text, p_client_score integer,
  p_passed integer default null, p_risky_forks integer default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_ticket uuid := null;
  v_valid boolean := p_valid;
  v_reason text := p_reason;
  v_id bigint;
begin
  if p_ticket is not null then
    update public.run_tickets set used_at = now()
      where id = p_ticket and user_id = p_user and used_at is null
      returning id into v_ticket;
    if v_ticket is null then
      v_valid := false;
      v_reason := 'ticketUsed';
    end if;
  end if;
  insert into public.runs (
    ticket_id, user_id, ruleset_id, mode, seed, flaps, end_tick, valid, reason,
    score, obstacle_points, flowers, impact, end_reason, hash, client_score, passed, risky_forks)
  values (
    v_ticket, p_user, p_ruleset, p_mode, p_seed, p_flaps, p_end_tick, v_valid, v_reason,
    case when v_valid then p_score else 0 end,
    case when v_valid then p_obstacle_points else 0 end,
    case when v_valid then p_flowers else 0 end,
    case when v_valid then p_impact else 0 end,
    p_end_reason, p_hash, p_client_score,
    case when v_valid then p_passed end,
    case when v_valid then p_risky_forks end)
  returning id into v_id;
  return jsonb_build_object('runId', v_id, 'valid', v_valid, 'reason', v_reason);
end;
$$;

-- ---------- service role: what the Edge Functions read and write ----------
-- The totals milestones are checked against (src/items/types.ts PlayerStats), from verified runs.
create function public.player_stats(p_user uuid, p_ruleset text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'verifiedRuns', count(*),
    'hardBestPassed', coalesce(max(r.passed) filter (where r.mode = 'hard'), 0),
    'riskyForks', coalesce(sum(r.risky_forks), 0),
    'flowers', coalesce(sum(r.flowers), 0),
    'impact', coalesce(sum(r.impact), 0),
    'playDays', count(distinct (r.submitted_at at time zone 'Asia/Riyadh')::date),
    'bestRank', coalesce((
      select min(b.rank) from unnest(array['easy', 'normal', 'hard']) m(mode),
        lateral public.ranked_best(m.mode, p_ruleset) b
      where b.user_id = p_user), 0))
  from public.runs r
  where r.user_id = p_user and r.valid;
$$;

-- Stores the items not owned yet; returns the ones that are new.
create function public.grant_items(p_user uuid, p_items text[], p_run bigint default null)
returns text[]
language sql security definer set search_path = ''
as $$
  with added as (
    insert into public.player_items (user_id, item_id, run_id)
      select p_user, i, p_run from unnest(p_items) i
      on conflict (user_id, item_id) do nothing
      returning item_id
  )
  select coalesce(array_agg(item_id order by item_id), '{}') from added;
$$;

-- What decides which items a player may wear. Null when the user is not a student.
create function public.bird_wearer(p_user uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'owned', coalesce((select jsonb_agg(i.item_id order by i.item_id) from public.player_items i
                       where i.user_id = p_user), '[]'::jsonb),
    'interlink', coalesce(s.interlink, false),
    'hasName', exists (select 1 from public.profiles p where p.id = p_user))
  from public.students s
  where s.user_id = p_user;
$$;

-- Stores a bird the save-bird function has already checked. False when there is no profile yet.
create function public.save_bird(p_user uuid, p_bird jsonb)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set bird = p_bird where id = p_user;
  return found;
end;
$$;

-- ---------- what players read ----------
create or replace function public.get_me()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'email', u.email,
    'enrolYear', s.enrol_year,
    'college', s.college_code,
    'major', s.major_code,
    'interlink', s.interlink,
    'gender', s.gender,
    'profileComplete', coalesce(s.complete, false),
    'name', case when p.id is null then null else public.name_label(p.nickname_id, p.adjective_id, p.tag) end,
    'renamesLeft', case
      when p.renamed_on = (now() at time zone 'Asia/Riyadh')::date then greatest(0, 5 - p.renames)
      else 5 end,
    'bird', p.bird,
    'items', coalesce((select jsonb_agg(i.item_id order by i.item_id) from public.player_items i
                       where i.user_id = u.id), '[]'::jsonb))
  from auth.users u
  join public.students s on s.user_id = u.id
  left join public.profiles p on p.id = u.id
  where u.id = (select auth.uid());
$$;

-- The board now carries each player's bird, so every screen draws it from the item ids.
drop function public.get_leaderboard(text, text, integer);
create function public.get_leaderboard(p_mode text, p_ruleset text default 'mobile-1', p_limit integer default 20)
returns table (rank integer, nickname text, score integer, achieved_at timestamptz, bird jsonb)
language sql stable security definer set search_path = ''
as $$
  select b.rank, public.name_label(p.nickname_id, p.adjective_id, p.tag), b.score, b.achieved_at, p.bird
  from public.ranked_best(p_mode, p_ruleset) b
  join public.profiles p on p.id = b.user_id
  order by b.rank
  limit least(greatest(p_limit, 1), 50);
$$;

-- ---------- grants ----------
revoke execute on function public.record_run(uuid, uuid, text, text, bigint, integer[], integer, boolean, text, integer, integer, integer, integer, text, text, integer, integer, integer) from public, anon, authenticated;
revoke execute on function public.player_stats(uuid, text) from public, anon, authenticated;
revoke execute on function public.grant_items(uuid, text[], bigint) from public, anon, authenticated;
revoke execute on function public.bird_wearer(uuid) from public, anon, authenticated;
revoke execute on function public.save_bird(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.record_run(uuid, uuid, text, text, bigint, integer[], integer, boolean, text, integer, integer, integer, integer, text, text, integer, integer, integer) to service_role;
grant execute on function public.player_stats(uuid, text) to service_role;
grant execute on function public.grant_items(uuid, text[], bigint) to service_role;
grant execute on function public.bird_wearer(uuid) to service_role;
grant execute on function public.save_bird(uuid, jsonb) to service_role;

revoke execute on function public.get_leaderboard(text, text, integer) from public;
grant execute on function public.get_leaderboard(text, text, integer) to anon, authenticated;
