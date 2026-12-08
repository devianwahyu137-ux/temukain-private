-- KainOps RLS Policies & Atomic RPCs
-- Default deny on all tables; access scoped by business_id & role.

create or replace function public.has_business_role(p_business_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.memberships m
    where m.business_id = p_business_id
      and m.user_id = auth.uid()
      and m.role = any(p_roles)
  );
$$;

-- Enable RLS on all business tables
alter table public.businesses enable row level security;
alter table public.memberships enable row level security;
alter table public.settings enable row level security;
alter table public.suppliers enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_lines enable row level security;
alter table public.customers enable row level security;
alter table public.consent_events enable row level security;
alter table public.sales enable row level security;
alter table public.sale_lines enable row level security;
alter table public.tailoring_orders enable row level security;
alter table public.vouchers enable row level security;
alter table public.accounts enable row level security;
alter table public.payments enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.expenses enable row level security;
alter table public.cash_closings enable row level security;
alter table public.cfd_sessions enable row level security;
alter table public.traffic_events enable row level security;
alter table public.cfd_observations enable row level security;
alter table public.checklist_tasks enable row level security;
alter table public.audit_logs enable row level security;

-- Core policies (owner: full; ibu: inventory, orders, cfd, customers; operator: pos, cfd, read inventory)
create policy "members_read_business" on public.businesses
  for select using (public.has_business_role(id, array['owner', 'ibu', 'operator']));

create policy "owner_manage_settings" on public.settings
  for all using (public.has_business_role(business_id, array['owner']))
  with check (public.has_business_role(business_id, array['owner']));

create policy "members_read_settings" on public.settings
  for select using (public.has_business_role(business_id, array['owner', 'ibu', 'operator']));

create policy "members_read_inventory" on public.inventory_items
  for select using (public.has_business_role(business_id, array['owner', 'ibu', 'operator']));

create policy "owner_ibu_write_inventory" on public.inventory_items
  for all using (public.has_business_role(business_id, array['owner', 'ibu']))
  with check (public.has_business_role(business_id, array['owner', 'ibu']));

create policy "members_pos_sales" on public.sales
  for select using (public.has_business_role(business_id, array['owner', 'ibu', 'operator']));

create policy "owner_ibu_orders" on public.tailoring_orders
  for all using (public.has_business_role(business_id, array['owner', 'ibu']))
  with check (public.has_business_role(business_id, array['owner', 'ibu']));

create policy "owner_finance_ledger" on public.ledger_entries
  for select using (public.has_business_role(business_id, array['owner']));

create policy "owner_expenses" on public.expenses
  for all using (public.has_business_role(business_id, array['owner']))
  with check (public.has_business_role(business_id, array['owner']));

create policy "members_cfd" on public.cfd_sessions
  for all using (public.has_business_role(business_id, array['owner', 'ibu', 'operator']))
  with check (public.has_business_role(business_id, array['owner', 'ibu', 'operator']));

create policy "owner_audit" on public.audit_logs
  for select using (public.has_business_role(business_id, array['owner']));

-- Atomic POS Checkout RPC with row-level lock (FOR UPDATE) & idempotency
create or replace function public.rpc_pos_checkout(
  p_business_id uuid,
  p_idempotency_key text,
  p_channel text,
  p_payment_method text,
  p_qris_ref text,
  p_cash_tendered bigint,
  p_items jsonb -- [{ "sku": "BR-001", "discount": 0, "issue_voucher": true }]
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_existing_sale_id uuid;
  v_max_disc bigint;
  v_item record;
  v_line jsonb;
  v_subtotal bigint := 0;
  v_disc_total bigint := 0;
  v_total bigint := 0;
  v_hpp_total bigint := 0;
  v_sale_id uuid;
  v_receipt_no text;
  v_account text;
begin
  if not public.has_business_role(p_business_id, array['owner', 'ibu', 'operator']) then
    raise exception 'Akses ditolak';
  end if;

  select id into v_existing_sale_id from public.sales
  where business_id = p_business_id and idempotency_key = p_idempotency_key;
  if v_existing_sale_id is not null then
    return jsonb_build_object('sale_id', v_existing_sale_id, 'idempotent', true);
  end if;

  select max_discount_per_item into v_max_disc from public.settings where business_id = p_business_id;
  v_max_disc := coalesce(v_max_disc, 5000);

  v_receipt_no := 'POS-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD-HH24MISS');
  v_sale_id := gen_random_uuid();

  -- Lock & validate all items first
  for v_line in select * from jsonb_array_elements(p_items)
  loop
    select * into v_item from public.inventory_items
    where business_id = p_business_id and sku = (v_line->>'sku')
    for update;

    if not found then
      raise exception 'SKU % tidak ditemukan', v_line->>'sku';
    end if;
    if v_item.status <> 'Ready' then
      raise exception 'SKU % berstatus %, tidak siap dijual', v_item.sku, v_item.status;
    end if;

    if coalesce((v_line->>'discount')::bigint, 0) < 0 or coalesce((v_line->>'discount')::bigint, 0) > v_max_disc then
      raise exception 'Diskon SKU % melebihi batas', v_item.sku;
    end if;
    if (v_item.price - coalesce((v_line->>'discount')::bigint, 0)) < v_item.minimum_price then
      raise exception 'Harga netto SKU % di bawah minimum', v_item.sku;
    end if;

    v_subtotal := v_subtotal + v_item.price;
    v_disc_total := v_disc_total + coalesce((v_line->>'discount')::bigint, 0);
    v_hpp_total := v_hpp_total + v_item.hpp;
  end loop;

  v_total := v_subtotal - v_disc_total;

  insert into public.sales (
    id, business_id, receipt_no, idempotency_key, channel,
    subtotal, discount_total, total, total_hpp,
    payment_method, cash_tendered, cash_change, qris_ref, created_by
  ) values (
    v_sale_id, p_business_id, v_receipt_no, p_idempotency_key, p_channel,
    v_subtotal, v_disc_total, v_total, v_hpp_total,
    p_payment_method, p_cash_tendered,
    case when p_payment_method = 'Tunai' and p_cash_tendered is not null then greatest(0, p_cash_tendered - v_total) else null end,
    p_qris_ref, auth.uid()
  );

  for v_line in select * from jsonb_array_elements(p_items)
  loop
    select * into v_item from public.inventory_items
    where business_id = p_business_id and sku = (v_line->>'sku');

    insert into public.sale_lines (sale_id, item_id, sku, name, kind, unit_price, discount, net_price, hpp_snapshot)
    values (
      v_sale_id, v_item.id, v_item.sku, v_item.name, v_item.kind,
      v_item.price, coalesce((v_line->>'discount')::bigint, 0),
      v_item.price - coalesce((v_line->>'discount')::bigint, 0), v_item.hpp
    );

    update public.inventory_items set status = 'Sold' where id = v_item.id;
    insert into public.inventory_movements (business_id, item_id, movement_type, from_status, to_status, reason, reference_id, created_by)
    values (p_business_id, v_item.id, 'sale', 'Ready', 'Sold', 'POS ' || v_receipt_no, v_sale_id, auth.uid());
  end loop;

  v_account := case
    when p_payment_method = 'Tunai' then 'KAS_FISIK'
    when p_payment_method = 'QRIS' then 'QRIS_CLEARING'
    else 'BANK'
  end;

  insert into public.ledger_entries (
    business_id, entry_type, account_code, direction, amount, channel, line_of_business, description, reference_id, created_by
  ) values (
    p_business_id, 'sale_receipt', v_account, 'in', v_total, p_channel, 'Kain', 'Penjualan ' || v_receipt_no, v_sale_id, auth.uid()
  );

  return jsonb_build_object('sale_id', v_sale_id, 'receipt_no', v_receipt_no, 'total', v_total, 'idempotent', false);
end;
$$;
