-- PIYO Grill & Restaurant — Production Security Hardening Migration
-- 1. Database-level Duplicate Payment Reference # Blocker (prevents reusing 1 GCash/Maya Ref # across multiple orders)
-- 2. Atomic Postgres Rate Limiting & Kitchen PIN Brute-Force Lockout table + RPCs

create unique index if not exists idx_orders_unique_active_payment_ref
  on public.orders (upper(regexp_replace(payment_ref, '[^A-Za-z0-9]', '', 'g')))
  where payment_ref is not null
    and payment_ref <> ''
    and status <> 'cancelled'
    and payment_status <> 'failed';

create table if not exists public.api_rate_limits (
  bucket text primary key,
  hits integer not null default 1 check (hits >= 0),
  window_start timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from anon, authenticated;

create or replace function public.consume_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, current_hits integer, retry_after_seconds integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.api_rate_limits%rowtype;
  v_elapsed integer;
begin
  insert into public.api_rate_limits (bucket, hits, window_start, updated_at)
  values (p_bucket, 1, v_now, v_now)
  on conflict (bucket) do update
    set
      hits = case
        when extract(epoch from (v_now - public.api_rate_limits.window_start)) >= p_window_seconds
          then 1
        else public.api_rate_limits.hits + 1
      end,
      window_start = case
        when extract(epoch from (v_now - public.api_rate_limits.window_start)) >= p_window_seconds
          then v_now
        else public.api_rate_limits.window_start
      end,
      updated_at = v_now
  returning * into v_row;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_row.window_start)))::integer);
  allowed := v_row.hits <= p_limit;
  current_hits := v_row.hits;
  retry_after_seconds := case
    when v_row.hits <= p_limit then 0
    else greatest(1, p_window_seconds - v_elapsed)
  end;
  return next;
end;
$$;

create or replace function public.check_rate_limit_status(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
)
returns table (blocked boolean, current_hits integer, retry_after_seconds integer)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.api_rate_limits%rowtype;
  v_elapsed integer;
begin
  select * into v_row from public.api_rate_limits where bucket = p_bucket;
  if not found then
    blocked := false;
    current_hits := 0;
    retry_after_seconds := 0;
    return next;
    return;
  end if;

  v_elapsed := greatest(0, floor(extract(epoch from (v_now - v_row.window_start)))::integer);
  if v_elapsed >= p_window_seconds then
    blocked := false;
    current_hits := 0;
    retry_after_seconds := 0;
    return next;
    return;
  end if;

  blocked := v_row.hits >= p_limit;
  current_hits := v_row.hits;
  retry_after_seconds := case
    when v_row.hits >= p_limit then greatest(1, p_window_seconds - v_elapsed)
    else 0
  end;
  return next;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.check_rate_limit_status(text, integer, integer) from public, anon, authenticated;
