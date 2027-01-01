-- Finman (Android expense tracker) ledger, living in the axis project so the dashboard
-- can read the same spends. Forward-only.
--
-- Unlike finman's standalone migration this table coexists with the axis schema:
--   * `is_owner()` (already defined in init.sql) lets the axis owner read/write everything,
--   * `auth.uid() = user_id` keeps the default per-user isolation for any other account.
create table if not exists public.finman_transactions (
    id                uuid primary key,
    user_id           uuid not null default auth.uid(),
    amount            numeric(14, 2) not null check (amount >= 0),
    type              text not null check (type in ('CREDIT', 'DEBIT')),
    merchant          text,
    note              text,
    category          text not null default 'OTHER',
    tags              jsonb not null default '[]'::jsonb,
    split             jsonb not null default '[]'::jsonb,
    source            text not null default 'MANUAL' check (source in ('EMAIL', 'MANUAL', 'SMS')),
    status            text not null default 'SAVED' check (status in ('PENDING', 'SAVED')),
    origin            text not null default '',
    email_message_id  text,
    email_subject     text,
    raw_text          text,
    timestamp         bigint not null,
    created_at        bigint not null,
    updated_at        bigint not null,
    deleted           boolean not null default false
);

create index if not exists finman_transactions_user_timestamp_idx
    on public.finman_transactions (user_id, timestamp desc);

create index if not exists finman_transactions_user_updated_idx
    on public.finman_transactions (user_id, updated_at);

-- One row per bank email: rescanning the inbox is idempotent.
create unique index if not exists finman_transactions_user_email_message_idx
    on public.finman_transactions (user_id, email_message_id)
    where email_message_id is not null;

-- Month roll-up used by the dashboard; security_invoker so RLS still applies.
create or replace view public.finman_monthly_spend with (security_invoker = true) as
select
    user_id,
    to_char(to_timestamp(timestamp / 1000) at time zone 'Asia/Kolkata', 'YYYY-MM') as month,
    category,
    sum(amount) filter (where type = 'DEBIT') as spent,
    sum(amount) filter (where type = 'CREDIT') as received,
    count(*) as entries
from public.finman_transactions
where deleted = false and status = 'SAVED'
group by 1, 2, 3;

alter table public.finman_transactions enable row level security;

drop policy if exists "finman owner access" on public.finman_transactions;
create policy "finman owner access"
    on public.finman_transactions
    for all
    to authenticated
    using (auth.uid() = user_id or is_owner())
    with check (auth.uid() = user_id or is_owner());

grant select, insert, update, delete on public.finman_transactions to authenticated;
grant select on public.finman_monthly_spend to authenticated;
