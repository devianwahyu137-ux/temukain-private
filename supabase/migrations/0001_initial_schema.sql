-- KainOps Initial Schema (PostgreSQL / Supabase)
-- Bahasa: Indonesia UI, IDR integer (bigint), timezone Asia/Jakarta

create extension if not exists "pgcrypto";

-- 1. Businesses & RBAC Memberships
create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text,
  address text,
  wa_number text,
  timezone text not null default 'Asia/Jakarta',
  created_at timestamptz not null default now()
);

create table if not exists public.memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'ibu', 'operator')),
  display_name text not null,
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

-- 2. Business Settings (unconfirmed values remain NULL)
create table if not exists public.settings (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  opening_cash bigint check (opening_cash is null or opening_cash >= 0),
  sourcing_budget bigint check (sourcing_budget is null or sourcing_budget >= 0),
  sourcing_reserve bigint check (sourcing_reserve is null or sourcing_reserve >= 0),
  stand_size text,
  max_discount_per_item bigint not null default 5000 check (max_discount_per_item >= 0),
  dp_percent int not null default 50 check (dp_percent between 10 and 100),
  voucher_validity_days int not null default 30 check (voucher_validity_days > 0),
  tailoring_quota_weekly int check (tailoring_quota_weekly is null or tailoring_quota_weekly >= 0),
  rate_hem bigint check (rate_hem is null or rate_hem >= 0),
  rate_blus bigint check (rate_blus is null or rate_blus >= 0),
  rate_tunik bigint check (rate_tunik is null or rate_tunik >= 0),
  rate_gamis bigint check (rate_gamis is null or rate_gamis >= 0),
  rate_furing bigint check (rate_furing is null or rate_furing >= 0),
  est_production_cost bigint check (est_production_cost is null or est_production_cost >= 0),
  est_initial_cost bigint check (est_initial_cost is null or est_initial_cost >= 0),
  packaging_cost bigint not null default 2000 check (packaging_cost >= 0),
  cfd_routine_fixed_cost bigint not null default 130000 check (cfd_routine_fixed_cost >= 0),
  cfd_launching_prop_cost bigint not null default 145000 check (cfd_launching_prop_cost >= 0),
  qris_mdr_bps int not null default 70 check (qris_mdr_bps >= 0),
  updated_at timestamptz not null default now()
);

-- 3. Suppliers
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  location text not null default '',
  contact text not null default '',
  moq int check (moq is null or moq >= 0),
  lead_time_days int check (lead_time_days is null or lead_time_days >= 0),
  score_quality int check (score_quality is null or score_quality between 0 and 30),
  score_price int check (score_price is null or score_price between 0 and 25),
  score_moq int check (score_moq is null or score_moq between 0 and 20),
  score_consistency int check (score_consistency is null or score_consistency between 0 and 10),
  score_return int check (score_return is null or score_return between 0 and 10),
  score_response int check (score_response is null or score_response between 0 and 5),
  red_flags text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- 4. Inventory Items & Movements
create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  sku text not null,
  name text not null,
  category_prefix text not null,
  kind text not null check (kind in ('kain', 'baju')),
  batch_code text not null default '',
  motif text not null default '',
  dimensions text not null default '',
  process_type text not null default '',
  location text not null default 'Galeri',
  hpp bigint not null check (hpp >= 0),
  price bigint not null check (price >= 0),
  minimum_price bigint not null check (minimum_price >= 0),
  status text not null default 'Ready' check (status in ('Ready', 'Reserved', 'Sold', 'Defect')),
  supplier_id uuid references public.suppliers(id) on delete set null,
  received_date date,
  photo_path text,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (business_id, sku)
);

create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  movement_type text not null check (movement_type in ('opening', 'purchase', 'sale', 'reserve', 'release', 'defect', 'adjustment', 'void_reversal')),
  from_status text,
  to_status text not null,
  reason text not null default '',
  reference_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- 5. Purchase Orders (Sourcing & Pengadaan)
create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  order_date date not null default (now() at time zone 'Asia/Jakarta')::date,
  status text not null default 'Draft' check (status in ('Draft', 'Ordered', 'Received', 'Cancelled')),
  shipping_cost bigint not null default 0 check (shipping_cost >= 0),
  survey_cost bigint not null default 0 check (survey_cost >= 0),
  total_amount bigint not null default 0 check (total_amount >= 0),
  paid_amount bigint not null default 0 check (paid_amount >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_lines (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  description text not null,
  qty int not null check (qty > 0),
  unit_cost bigint not null check (unit_cost >= 0),
  allocated_shipping bigint not null default 0 check (allocated_shipping >= 0)
);

-- 6. Customers & Consent Events
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null,
  phone text not null default '',
  wa_consent boolean not null default false,
  opted_out boolean not null default false,
  preferences text not null default '',
  target_price bigint check (target_price is null or target_price >= 0),
  follow_up_date date,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.consent_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  action text not null check (action in ('opt_in', 'opt_out', 'anonymize')),
  created_at timestamptz not null default now()
);

-- 7. Sales & Sale Lines (POS)
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  receipt_no text not null,
  idempotency_key text not null,
  channel text not null default 'CFD' check (channel in ('CFD', 'Workshop', 'WA')),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null default '',
  subtotal bigint not null check (subtotal >= 0),
  discount_total bigint not null default 0 check (discount_total >= 0),
  total bigint not null check (total >= 0),
  total_hpp bigint not null check (total_hpp >= 0),
  payment_method text not null check (payment_method in ('Tunai', 'QRIS', 'Transfer', 'Split')),
  cash_tendered bigint check (cash_tendered is null or cash_tendered >= 0),
  cash_change bigint check (cash_change is null or cash_change >= 0),
  qris_ref text,
  qris_verified boolean not null default false,
  status text not null default 'Completed' check (status in ('Completed', 'Voided')),
  void_reason text,
  sold_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  unique (business_id, idempotency_key),
  unique (business_id, receipt_no)
);

create table if not exists public.sale_lines (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  item_id uuid not null references public.inventory_items(id) on delete restrict,
  sku text not null,
  name text not null,
  kind text not null check (kind in ('kain', 'baju')),
  unit_price bigint not null check (unit_price >= 0),
  discount bigint not null default 0 check (discount >= 0),
  net_price bigint not null check (net_price >= 0),
  hpp_snapshot bigint not null check (hpp_snapshot >= 0)
);

-- 8. Tailoring Orders & Measurements
create table if not exists public.tailoring_orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  order_no text not null,
  is_service_only boolean not null default false,
  item_id uuid references public.inventory_items(id) on delete restrict,
  sku text,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  model text not null,
  fabric_price bigint not null default 0 check (fabric_price >= 0),
  tailoring_rate bigint not null check (tailoring_rate >= 0),
  extra_cost bigint not null default 0 check (extra_cost >= 0),
  discount bigint not null default 0 check (discount >= 0),
  total bigint not null check (total >= 0),
  hpp_snapshot bigint not null default 0 check (hpp_snapshot >= 0),
  estimated_prod_cost bigint not null default 0 check (estimated_prod_cost >= 0),
  actual_prod_cost bigint not null default 0 check (actual_prod_cost >= 0),
  initial_nonrecoverable_cost bigint not null default 0 check (initial_nonrecoverable_cost >= 0),
  minimum_dp bigint not null check (minimum_dp >= 0),
  paid_amount bigint not null default 0 check (paid_amount >= 0),
  fabric_checked_by_ibu boolean not null default false,
  due_date date,
  fitting_date date,
  status text not null default 'Antrean' check (status in ('Antrean', 'Dalam pengerjaan', 'Fitting', 'Siap diambil', 'Selesai', 'Dibatalkan')),
  measurements jsonb not null default '{}'::jsonb,
  notes text not null default '',
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, order_no)
);

-- 9. Vouchers
create table if not exists public.vouchers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text not null,
  discount_amount bigint not null default 5000 check (discount_amount > 0),
  source_sale_id uuid references public.sales(id) on delete set null,
  source_sku text not null,
  status text not null default 'active' check (status in ('active', 'redeemed', 'expired', 'void')),
  expires_at timestamptz not null,
  redeemed_order_id uuid references public.tailoring_orders(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, code)
);

-- 10. Accounts, Payments & Immutable Ledger
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  code text not null check (code in ('KAS_FISIK', 'BANK', 'QRIS_CLEARING')),
  name text not null,
  unique (business_id, code)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  idempotency_key text not null,
  reference_type text not null check (reference_type in ('sale', 'tailoring_order', 'purchase_order')),
  reference_id uuid not null,
  method text not null check (method in ('Tunai', 'QRIS', 'Transfer')),
  amount bigint not null check (amount > 0),
  mdr_fee bigint not null default 0 check (mdr_fee >= 0),
  external_ref text,
  paid_at timestamptz not null default now(),
  unique (business_id, idempotency_key)
);

create table if not exists public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  entry_type text not null check (entry_type in (
    'opening_balance', 'sale_receipt', 'order_deposit', 'order_settlement',
    'expense', 'transfer', 'owner_capital', 'owner_drawing',
    'purchase_payment', 'refund', 'qris_settlement'
  )),
  account_code text not null check (account_code in ('KAS_FISIK', 'BANK', 'QRIS_CLEARING')),
  direction text not null check (direction in ('in', 'out')),
  amount bigint not null check (amount >= 0),
  channel text not null default 'Workshop',
  line_of_business text not null default 'Umum',
  description text not null,
  reference_id uuid,
  is_operating_cashflow boolean not null default true,
  occurred_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category text not null check (category in ('CFD', 'Survei', 'Operasional', 'Kemasan', 'Pembayaran Fee', 'Lainnya')),
  description text not null,
  amount bigint not null check (amount > 0),
  account_code text not null check (account_code in ('KAS_FISIK', 'BANK', 'QRIS_CLEARING')),
  channel text not null default 'CFD',
  occurred_at timestamptz not null default now()
);

create table if not exists public.cash_closings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  closing_date date not null,
  opening_cash bigint not null,
  expected_cash bigint not null,
  actual_cash bigint not null,
  variance bigint not null,
  status text not null default 'Closed' check (status in ('Closed', 'Reopened')),
  notes text not null default '',
  closed_at timestamptz not null default now()
);

-- 11. Live CFD Sessions & Traffic Events
create table if not exists public.cfd_sessions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  session_date date not null,
  location text not null default 'CFD Wonosari',
  is_launching boolean not null default false,
  status text not null default 'Open' check (status in ('Open', 'Closed')),
  pass_count int not null default 0 check (pass_count >= 0),
  stop_count int not null default 0 check (stop_count >= 0),
  ask_count int not null default 0 check (ask_count >= 0),
  unique_buyer_count int not null default 0 check (unique_buyer_count >= 0),
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists public.traffic_events (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.cfd_sessions(id) on delete cascade,
  metric text not null check (metric in ('pass', 'stop', 'ask', 'unique_buyer')),
  delta int not null check (delta in (-1, 1)),
  occurred_at timestamptz not null default now()
);

create table if not exists public.cfd_observations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.cfd_sessions(id) on delete cascade,
  reason text not null check (reason in ('harga', 'motif', 'ukuran', 'kualitas', 'belum_butuh', 'lain')),
  requested_motif text not null default '',
  note text not null default '',
  created_at timestamptz not null default now()
);

-- 12. Playbook Checklists & Audit Logs
create table if not exists public.checklist_tasks (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  session_key text not null,
  task_key text not null,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (business_id, session_key, task_key)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);
