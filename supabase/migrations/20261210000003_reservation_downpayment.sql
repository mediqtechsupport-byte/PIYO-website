-- PIYO Grill & Restaurant (Tagaytay) — 50% Reservation Downpayment & Pre-Order Schema
-- Enforces Payment-First verification for Table Reservations (same security model as Pick-up orders):
-- 1. Stores server-validated pre-order menu items, total, 50% downpayment, remaining 50% balance, and payment Ref #.
-- 2. Adds 'pending_payment' reservation status so unpaid/unverified reservations NEVER enter Confirmed Tables.
-- 3. Adds database-level unique active payment_ref index to block duplicate/replayed GCash/Maya Ref #s.

alter table public.table_reservations
  add column if not exists preorder_items jsonb not null default '[]'::jsonb,
  add column if not exists preorder_total integer not null default 0 check (preorder_total >= 0),
  add column if not exists downpayment_amount integer not null default 0 check (downpayment_amount >= 0),
  add column if not exists remaining_balance integer not null default 0 check (remaining_balance >= 0),
  add column if not exists payment_provider text not null default 'manual_ref' check (payment_provider in ('manual_ref', 'paymongo')),
  add column if not exists payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')),
  add column if not exists payment_method text,
  add column if not exists payment_ref text,
  add column if not exists downpayment_paid_at timestamptz;

alter table public.table_reservations
  drop constraint if exists table_reservations_status_check;

alter table public.table_reservations
  add constraint table_reservations_status_check
  check (status in ('pending_payment', 'pending', 'confirmed', 'seated', 'completed', 'cancelled'));

create unique index if not exists idx_table_reservations_unique_active_payment_ref
  on public.table_reservations (upper(regexp_replace(payment_ref, '[^A-Za-z0-9]', '', 'g')))
  where payment_ref is not null
    and payment_ref <> ''
    and status <> 'cancelled'
    and payment_status <> 'failed';

create index if not exists idx_table_reservations_pending_payment
  on public.table_reservations (created_at desc)
  where status = 'pending_payment';
