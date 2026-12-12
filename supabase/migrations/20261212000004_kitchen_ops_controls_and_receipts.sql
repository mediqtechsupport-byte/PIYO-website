-- PIYO Grill & Restaurant (Tagaytay) — Daily Kitchen & Cashier Life-Savers Schema
-- 1. Live Store Controls (`store_controls`): 1-Tap Sold Out dishes + Rush-Hour Pause switches (Online Pick-up & Table Reservations).
-- 2. Private Payment Receipt Screenshot Storage (`payment-receipts` bucket + `payment_receipt_path` on `orders` and `table_reservations`).

-- 1. Singleton Store Controls table (zero public direct access; read/updated via Edge Functions)
create table if not exists public.store_controls (
  id text primary key default 'default' check (id = 'default'),
  sold_out_dish_ids text[] not null default '{}'::text[],
  pickup_paused boolean not null default false,
  pickup_pause_message text not null default 'Our Km. 64 kitchen is currently at peak rush. Online Pick-up orders will resume shortly — walk-in dining & Foodpanda remain available.',
  reservations_paused boolean not null default false,
  reservations_pause_message text not null default 'Table reservations are temporarily paused during peak Tagaytay service. Please call 0939 637 4163 for live table availability.',
  updated_at timestamptz not null default now()
);

insert into public.store_controls (id)
values ('default')
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgname = 'trg_store_controls_updated_at'
  ) then
    create trigger trg_store_controls_updated_at
      before update on public.store_controls
      for each row execute function public.set_updated_at();
  end if;
end
$$;

alter table public.store_controls enable row level security;
revoke all on public.store_controls from anon, authenticated;

-- 2. Optional Payment Receipt Screenshot Storage Path on Orders & Table Reservations
alter table public.orders
  add column if not exists payment_receipt_path text;

alter table public.table_reservations
  add column if not exists payment_receipt_path text;

-- 3. Strictly Private Supabase Storage Bucket for Customer Payment Receipt Screenshots
-- public = false + zero anon/authenticated policies => ONLY PIN-verified Edge Function signed URLs can read receipts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-receipts',
  'payment-receipts',
  false,
  3145728,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
