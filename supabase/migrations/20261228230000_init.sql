-- Axis v1 schema. Forward-only. Apply with `supabase db push`.
create extension if not exists pgcrypto;

-- ============ owner + settings ============
create table if not exists app_owner (
  id int primary key default 1 check (id = 1),
  email text not null unique,
  created_at timestamptz not null default now()
);

create or replace function is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt() ->> 'email', '') =
         (select email from app_owner limit 1)
$$;
revoke all on function is_owner() from anon;

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  timezone text not null default 'Asia/Kolkata',
  lyfta_key_last4 text,
  cses_user text,
  theme text not null default 'system' check (theme in ('system','dark','light')),
  updated_at timestamptz not null default now()
);
insert into settings (id) values (1) on conflict (id) do nothing;

-- ============ versioned targets ============
create table if not exists targets (
  id uuid primary key default gen_random_uuid(),
  metric_key text not null,
  target_value numeric(14,2),
  effective_from date not null,
  note text,
  created_at timestamptz not null default now(),
  unique (metric_key, effective_from)
);
create index if not exists targets_metric_effective_idx on targets (metric_key, effective_from desc);

create or replace view current_targets with (security_invoker = true) as
select distinct on (metric_key) metric_key, target_value, effective_from
from targets
order by metric_key, effective_from desc;

create or replace function target_at(p_metric text, p_date date) returns numeric
language sql stable set search_path = public as $$
  select target_value from targets
  where metric_key = p_metric and effective_from <= p_date
  order by effective_from desc limit 1
$$;

-- ============ sync observability ============
create table if not exists sync_runs (
  id uuid primary key default gen_random_uuid(),
  source text not null,
  trigger text not null,
  window_from date,
  window_to date,
  fetched int not null default 0,
  inserted int not null default 0,
  updated int not null default 0,
  status text not null default 'running' check (status in ('running','ok','error')),
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists sync_runs_source_started_idx on sync_runs (source, started_at desc);

-- ============ finance ============
create table if not exists finance_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null check (kind in ('spends','trip','investments')),
  currency text not null default 'INR',
  opening_balance numeric(12,2) not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists finance_balance_snapshots (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references finance_accounts(id) on delete cascade,
  as_of_date date not null,
  balance numeric(12,2) not null,
  note text,
  created_at timestamptz not null default now(),
  unique (account_id, as_of_date)
);

create table if not exists finance_holdings (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references finance_accounts(id) on delete cascade,
  name text not null,
  asset_class text not null check (asset_class in ('equity_mf','fixed_income','gold','liquid')),
  value numeric(12,2) not null,
  units numeric(16,4),
  as_of_date date not null default current_date,
  archived boolean not null default false
);

create table if not exists finance_import_batches (
  id uuid primary key default gen_random_uuid(),
  filename text,
  profile text,
  row_count int,
  skipped int,
  mapping jsonb,
  committed_at timestamptz not null default now()
);

create table if not exists finance_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references finance_accounts(id),
  local_date date not null,
  amount numeric(12,2) not null,
  category text,
  description text,
  row_hash text not null,
  source text not null default 'manual' check (source in ('manual','csv')),
  batch_id uuid references finance_import_batches(id),
  created_at timestamptz not null default now(),
  unique (account_id, row_hash)
);
create index if not exists finance_tx_date_category_idx on finance_transactions (local_date, category);

-- ============ fitness ============
create table if not exists exercises (
  exercise_id int primary key,
  name text not null,
  lift_key text check (lift_key in ('squat','bench','deadlift')),
  updated_at timestamptz not null default now()
);

create table if not exists gym_workouts (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'lyfta',
  external_id bigint not null,
  performed_at timestamptz not null,
  local_date date not null,
  title text,
  body_weight numeric(5,2),
  total_volume numeric(12,2),
  raw jsonb,
  created_at timestamptz not null default now(),
  unique (source, external_id)
);
create index if not exists gym_workouts_local_date_idx on gym_workouts (local_date);

create table if not exists gym_sets (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references gym_workouts(id) on delete cascade,
  exercise_id int references exercises(exercise_id),
  exercise_name text not null,
  set_index int not null,
  weight numeric(7,2),
  reps int,
  rir numeric(3,1),
  distance_m numeric(9,2),
  duration_s int,
  set_type_id text,
  is_completed boolean not null default true,
  e1rm numeric(7,2),
  unique (workout_id, exercise_id, set_index)
);
create index if not exists gym_sets_workout_idx on gym_sets (workout_id);

create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  local_date date not null,
  distance_km numeric(5,2) not null,
  duration_s int not null,
  avg_pace_s_per_km int generated always as (
    case when distance_km > 0 then round(duration_s::numeric / distance_km)::int end
  ) stored,
  kind text check (kind in ('easy','tempo','long','race','other')),
  source text not null default 'manual' check (source in ('manual','health_connect','csv')),
  external_id text,
  note text,
  created_at timestamptz not null default now(),
  unique (source, external_id)
);
create index if not exists runs_local_date_idx on runs (local_date);

create table if not exists plan_slots (
  id uuid primary key default gen_random_uuid(),
  week_start date not null,
  day_of_week int not null check (day_of_week between 1 and 7),
  slot text not null check (slot in ('gym_upper','gym_lower','run_easy','run_tempo','run_long','rest')),
  note text,
  updated_at timestamptz not null default now(),
  unique (week_start, day_of_week)
);

-- ============ habits ============
create table if not exists habits (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 40),
  emoji text,
  cadence text not null default 'daily',
  sort_order int not null default 0,
  state text not null default 'active' check (state in ('active','paused','archived')),
  created_at timestamptz not null default now()
);

create table if not exists habit_logs (
  habit_id uuid not null references habits(id) on delete cascade,
  local_date date not null,
  status text not null check (status in ('done','missed','skipped')),
  updated_at timestamptz not null default now(),
  primary key (habit_id, local_date)
);
create index if not exists habit_logs_date_idx on habit_logs (local_date);

-- ============ competitive programming ============
create table if not exists cses_problems (
  id text primary key,
  section text not null,
  title text not null,
  url text not null,
  sort_order int not null default 0
);
create index if not exists cses_problems_section_idx on cses_problems (section, sort_order);

create table if not exists cses_attempts (
  id uuid primary key default gen_random_uuid(),
  problem_id text not null references cses_problems(id) on delete cascade,
  status text not null check (status in ('solved_independent','needed_hint','editorial_upsolve','unsolved')),
  logged_at date not null default current_date,
  note text,
  source text not null default 'manual' check (source in ('manual','cses_sync'))
);
create index if not exists cses_attempts_problem_idx on cses_attempts (problem_id, logged_at desc);

create table if not exists contest_log (
  id uuid primary key default gen_random_uuid(),
  local_date date not null,
  contest_name text not null,
  solved_in_contest int not null default 0,
  upsolved int not null default 0,
  primary_bottleneck text,
  bottleneck_tag text,
  rating_delta int,
  notes text,
  created_at timestamptz not null default now()
);

-- ============ skills ============
create table if not exists skill_tasks (
  id uuid primary key default gen_random_uuid(),
  topic_slug text unique not null,
  domain text not null check (domain in ('hld','linux','ai_agents')),
  tier int not null default 1 check (tier between 1 and 3),
  estimated_minutes int not null default 90 check (estimated_minutes between 15 and 180),
  title text not null,
  implementation_goal text not null,
  reference_url text,
  status text not null default 'queued' check (status in ('queued','active','completed','skipped')),
  proof_url text,
  learning_note text,
  go_deeper_tag text,
  swap_count int not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint proof_gate check (
    status <> 'completed'
    or (proof_url is not null and length(btrim(proof_url)) > 0
        and learning_note is not null and length(btrim(learning_note)) >= 120)
  )
);
create unique index if not exists one_active_task on skill_tasks ((status)) where status = 'active';
create index if not exists skill_tasks_domain_idx on skill_tasks (domain, status, tier);
create index if not exists skill_tasks_fts_idx on skill_tasks using gin (
  to_tsvector('english', coalesce(title,'') || ' ' || coalesce(implementation_goal,'') || ' ' || coalesce(learning_note,'') || ' ' || coalesce(go_deeper_tag,''))
);

-- ============ functions ============
create or replace function fn_habit_streak(p_habit uuid, p_as_of date default current_date)
returns table (current_streak int, longest_streak int, done_days int, window_days int)
language plpgsql stable set search_path = public as $$
declare
  d date;
  s text;
  cur int := 0;
  longest int := 0;
  run int := 0;
  done_count int := 0;
  min_d date;
begin
  select count(*) into done_count from habit_logs
   where habit_id = p_habit and status = 'done' and local_date <= p_as_of;
  select min(local_date) into min_d from habit_logs where habit_id = p_habit and local_date <= p_as_of;

  d := p_as_of;
  select status into s from habit_logs where habit_id = p_habit and local_date = d;
  if s is null then d := d - 1; end if;
  loop
    select status into s from habit_logs where habit_id = p_habit and local_date = d;
    exit when s is null or s = 'missed';
    if s = 'done' then cur := cur + 1; end if;
    d := d - 1;
  end loop;

  if min_d is not null then
    for d in select generate_series(min_d, p_as_of, interval '1 day')::date loop
      select status into s from habit_logs where habit_id = p_habit and local_date = d;
      if s = 'done' then
        run := run + 1;
        longest := greatest(longest, run);
      elsif s = 'skipped' then
        null;
      else
        run := 0;
      end if;
    end loop;
  end if;

  return query select cur, greatest(longest, cur), done_count,
    (p_as_of - coalesce(min_d, p_as_of) + 1);
end $$;

create or replace function fn_habit_streaks_all(p_as_of date default current_date)
returns table (habit_id uuid, current_streak int, longest_streak int)
language plpgsql stable set search_path = public as $$
declare h record; s record;
begin
  for h in select id from habits where state = 'active' order by sort_order, created_at loop
    select * into s from fn_habit_streak(h.id, p_as_of);
    habit_id := h.id; current_streak := s.current_streak; longest_streak := s.longest_streak;
    return next;
  end loop;
end $$;

create or replace function fn_promote_task(p_task_id uuid)
returns skill_tasks language plpgsql security definer set search_path = public as $$
declare t skill_tasks;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  perform pg_advisory_xact_lock(42);
  update skill_tasks set status = 'queued' where status = 'active' and id <> p_task_id;
  update skill_tasks set status = 'active', started_at = coalesce(started_at, now())
   where id = p_task_id and status in ('queued','skipped')
   returning * into t;
  if t.id is null then raise exception 'task not selectable'; end if;
  return t;
end $$;

create or replace function fn_swap_task()
returns skill_tasks language plpgsql security definer set search_path = public as $$
declare cur skill_tasks; nxt skill_tasks;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  perform pg_advisory_xact_lock(42);
  select * into cur from skill_tasks where status = 'active' limit 1;
  if cur.id is null then raise exception 'no active task'; end if;
  update skill_tasks set status = 'queued', swap_count = swap_count + 1 where id = cur.id;
  select * into nxt from skill_tasks
   where status = 'queued' and domain = cur.domain and estimated_minutes <= 60
   order by created_at, id limit 1;
  if nxt.id is null then
    update skill_tasks set status = 'active' where id = cur.id;
    raise exception 'no swap candidate';
  end if;
  update skill_tasks set status = 'active', started_at = coalesce(started_at, now()) where id = nxt.id
   returning * into nxt;
  return nxt;
end $$;

create or replace function fn_commit_finance_import(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_batch uuid;
  v_row jsonb;
  v_inserted int := 0;
  v_dupes int := 0;
  v_count int;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  insert into finance_import_batches (filename, profile, row_count, skipped, mapping)
  values (payload->>'filename', payload->>'profile', jsonb_array_length(payload->'rows'), 0, payload->'mapping')
  returning id into v_batch;

  for v_row in select * from jsonb_array_elements(payload->'rows') loop
    insert into finance_transactions
      (account_id, local_date, amount, category, description, row_hash, source, batch_id)
    values (
      (v_row->>'account_id')::uuid, (v_row->>'local_date')::date, (v_row->>'amount')::numeric,
      nullif(v_row->>'category',''), nullif(v_row->>'description',''), v_row->>'row_hash', 'csv', v_batch
    ) on conflict (account_id, row_hash) do nothing;
    get diagnostics v_count = row_count;
    if v_count > 0 then v_inserted := v_inserted + 1; else v_dupes := v_dupes + 1; end if;
  end loop;

  if payload ? 'snapshot' and payload->'snapshot' is not null then
    insert into finance_balance_snapshots (account_id, as_of_date, balance, note)
    values ((payload->'snapshot'->>'account_id')::uuid, (payload->'snapshot'->>'as_of_date')::date,
            (payload->'snapshot'->>'balance')::numeric, nullif(payload->'snapshot'->>'note',''))
    on conflict (account_id, as_of_date) do update set balance = excluded.balance, note = excluded.note;
  end if;

  insert into sync_runs (source, trigger, status, fetched, inserted, updated, finished_at)
  values ('finance_csv', 'manual', 'ok', jsonb_array_length(payload->'rows'), v_inserted, v_dupes, now());

  return jsonb_build_object('batchId', v_batch, 'inserted', v_inserted, 'duplicates', v_dupes);
exception when others then
  raise;
end $$;

create or replace function fn_import_skill_tasks(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb; v_count int; v_inserted int := 0; v_dupes int := 0;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    insert into skill_tasks (topic_slug, domain, tier, estimated_minutes, title, implementation_goal, reference_url)
    values (r->>'topic_slug', r->>'domain', (r->>'tier')::int, (r->>'estimated_minutes')::int,
            r->>'title', r->>'implementation_goal', nullif(r->>'reference_url',''))
    on conflict (topic_slug) do nothing;
    get diagnostics v_count = row_count;
    if v_count > 0 then v_inserted := v_inserted + 1; else v_dupes := v_dupes + 1; end if;
  end loop;
  return jsonb_build_object('inserted', v_inserted, 'duplicates', v_dupes);
end $$;

create or replace function fn_copy_week(p_week_start date, p_from date)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  insert into plan_slots (week_start, day_of_week, slot, note)
  select p_week_start, day_of_week, slot, note from plan_slots where week_start = p_from
  on conflict (week_start, day_of_week) do update set slot = excluded.slot, note = excluded.note, updated_at = now();
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function fn_clear_week(p_week_start date)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_owner() then raise exception 'forbidden'; end if;
  delete from plan_slots where week_start = p_week_start;
  get diagnostics n = row_count;
  return n;
end $$;

-- ============ grants + RLS ============
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'app_owner','settings','targets','sync_runs','finance_accounts','finance_balance_snapshots',
    'finance_holdings','finance_import_batches','finance_transactions','exercises','gym_workouts',
    'gym_sets','runs','plan_slots','habits','habit_logs','cses_problems','cses_attempts',
    'contest_log','skill_tasks'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists owner_all on %I', t);
    execute format('create policy owner_all on %I for all to authenticated using (is_owner()) with check (is_owner())', t);
  end loop;
end $$;

-- Seed the three ledgers and nothing else.
insert into finance_accounts (name, kind) values
  ('Spends', 'spends'), ('Trip', 'trip'), ('Investments', 'investments')
on conflict (name) do nothing;
