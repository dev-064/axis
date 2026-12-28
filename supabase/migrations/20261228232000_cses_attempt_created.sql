alter table cses_attempts
  add column if not exists created_at timestamptz not null default now();

create index if not exists cses_attempts_problem_created_idx
  on cses_attempts (problem_id, created_at desc);
