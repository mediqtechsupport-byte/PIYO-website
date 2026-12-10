-- PIYO Grill & Restaurant (Tagaytay) — Production Supabase Postgres Schema
-- Live Online Pick-up / Dine-In Orders, PayMongo Webhook Verification & Table Reservations

-- 1. Orders table (Pick-up / Takeout paid via PayMongo + Dine-In Table QR orders)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 427) unique not null,
  order_type text not null check (order_type in ('Pickup', 'Dine-In', 'Takeout')),
  table_number text,
  customer text not null default '',
  phone text,
  scheduled_for text not null default 'ASAP (Fastest)',
  items jsonb not null default '[]'::jsonb,
  subtotal integer not null check (subtotal >= 0),
  discount_amount integer not null default 0 check (discount_amount >= 0),
  promo_code text,
  total integer not null check (total >= 0),
  payment_provider text not null default 'paymongo' check (payment_provider in ('paymongo', 'manual_ref', 'counter')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  payment_method text,
  payment_ref text,
  paymongo_checkout_id text unique,
  paymongo_payment_id text,
  paid_at timestamptz,
  status text not null default 'pending_payment' check (
    status in ('pending_payment', 'new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')
  ),
  sms_notified_status text,
  sms_notified_at timestamptz,
  sms_notified_via text check (sms_notified_via is null or sms_notified_via in ('Auto', 'SMS')),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_status on public.orders (status) where status not in ('completed', 'cancelled');
create index if not exists idx_orders_paymongo_checkout on public.orders (paymongo_checkout_id) where paymongo_checkout_id is not null;

-- 2. Table reservations table
create table if not exists public.table_reservations (
  id uuid primary key default gen_random_uuid(),
  booking_number bigint generated always as identity (start with 101) unique not null,
  booking_code text generated always as ('RES-' || lpad(booking_number::text, 4, '0')) stored unique,
  guest_name text not null,
  phone text not null,
  email text,
  visit_date date not null,
  time_slot text not null,
  party_size text not null,
  occasion text not null default 'General Dining',
  notes text not null default '',
  assigned_table text,
  notified_at timestamptz,
  notified_via text check (notified_via is null or notified_via in ('SMS', 'Email', 'Copy', 'Auto')),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'seated', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_table_reservations_created_at on public.table_reservations (created_at desc);
create index if not exists idx_table_reservations_visit_date on public.table_reservations (visit_date desc);
create index if not exists idx_table_reservations_status on public.table_reservations (status) where status not in ('completed', 'cancelled');

-- 3. PayMongo webhook idempotency log (prevents double-processing retries)
create table if not exists public.paymongo_webhook_events (
  event_id text primary key,
  event_type text not null,
  order_id uuid references public.orders (id) on delete set null,
  received_at timestamptz not null default now()
);

-- Automatic updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists trg_table_reservations_updated_at on public.table_reservations;
create trigger trg_table_reservations_updated_at
  before update on public.table_reservations
  for each row execute function public.set_updated_at();

-- Strict Defense-in-Depth Row Level Security:
-- All reads/writes go exclusively through PIN-checked or webhook-verified Supabase Edge Functions (service_role).
-- Zero customer PII (phone, email, customer names) is exposed via public anon PostgREST queries.
alter table public.orders enable row level security;
alter table public.table_reservations enable row level security;
alter table public.paymongo_webhook_events enable row level security;

revoke all on public.orders from anon, authenticated;
revoke all on public.table_reservations from anon, authenticated;
revoke all on public.paymongo_webhook_events from anon, authenticated;
