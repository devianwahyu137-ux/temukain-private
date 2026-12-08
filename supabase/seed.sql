-- KainOps Idempotent Opening Seed: 73 SKU, Modal Rp5.410.000, Potensi Omzet Rp7.770.000
-- Jalankan setelah membuat business di public.businesses.

do $$
declare
  v_biz_id uuid;
  v_groups constant jsonb := '[
    {"prefix":"BR","name":"Batik reguler","kind":"kain","count":13,"hpp":75000,"price":105000,"min":100000,"dim":"~2,4 m x 1,1-1,15 m"},
    {"prefix":"BP","name":"Batik pilihan","kind":"kain","count":16,"hpp":80000,"price":115000,"min":110000,"dim":"~2,4 m x 1,1-1,15 m"},
    {"prefix":"BX","name":"Batik premium","kind":"kain","count":10,"hpp":95000,"price":135000,"min":130000,"dim":"~2,4 m x 1,1-1,15 m"},
    {"prefix":"LG","name":"Lurik Garutan","kind":"kain","count":19,"hpp":75000,"price":110000,"min":105000,"dim":"~2 m"},
    {"prefix":"H","name":"Hem batik jadi","kind":"baju","count":6,"hpp":60000,"price":85000,"min":80000,"dim":""},
    {"prefix":"K","name":"Kemeja batik jadi","kind":"baju","count":3,"hpp":55000,"price":80000,"min":75000,"dim":""},
    {"prefix":"BM","name":"Baju batik menengah","kind":"baju","count":3,"hpp":45000,"price":65000,"min":60000,"dim":""},
    {"prefix":"BE","name":"Baju batik ekonomis","kind":"baju","count":3,"hpp":40000,"price":60000,"min":55000,"dim":""}
  ]'::jsonb;
  g jsonb;
  i int;
  v_sku text;
begin
  select id into v_biz_id from public.businesses limit 1;
  if v_biz_id is null then
    insert into public.businesses (name) values (null) returning id into v_biz_id;
  end if;

  insert into public.settings (business_id) values (v_biz_id) on conflict (business_id) do nothing;

  insert into public.accounts (business_id, code, name) values
    (v_biz_id, 'KAS_FISIK', 'Kas Fisik / Laci CFD'),
    (v_biz_id, 'BANK', 'Rekening Bank'),
    (v_biz_id, 'QRIS_CLEARING', 'QRIS Clearing (Pending Settlement)')
  on conflict (business_id, code) do nothing;

  for g in select * from jsonb_array_elements(v_groups)
  loop
    for i in 1..(g->>'count')::int
    loop
      v_sku := (g->>'prefix') || '-' || lpad(i::text, 3, '0');
      insert into public.inventory_items (
        business_id, sku, name, category_prefix, kind, dimensions, hpp, price, minimum_price, status
      ) values (
        v_biz_id, v_sku, g->>'name', g->>'prefix', g->>'kind', g->>'dim',
        (g->>'hpp')::bigint, (g->>'price')::bigint, (g->>'min')::bigint, 'Ready'
      ) on conflict (business_id, sku) do nothing;
    end loop;
  end loop;
end $$;
