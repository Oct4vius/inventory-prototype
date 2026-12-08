-- What anon and signed-in users can actually do with every table and view.
-- Everything runs in one transaction that is rolled back, so the fixture rows never persist
-- and the test does not depend on the seed. Run with: npm run test:db
begin;
select plan(39);

-- Fixtures, inserted as postgres (the owner). The PGTAP- prefix cannot clash with seed data.
-- as_of is far in the future so it is the latest snapshot even when the seed has run,
-- which makes the view results below exact.
insert into public.suppliers (code, name, country, payment_terms_days)
values ('PGTAP-SUP', 'pgTAP Supplier', 'Testland', 30);

insert into public.products (sku, name, category, unit_cost, unit_price)
values ('PGTAP-SKU', 'pgTAP Product', 'Test', 5.00, 12.00);

insert into public.product_suppliers (sku, supplier_code, unit_cost, moq, lead_time_days)
values ('PGTAP-SKU', 'PGTAP-SUP', 4.50, 10, 20);

insert into public.sales_daily (sku, sale_date, channel, units)
values ('PGTAP-SKU', '2099-12-30', 'retail', 3),
       ('PGTAP-SKU', '2099-12-30', 'web', 2);

insert into public.inventory (sku, on_hand, as_of)
values ('PGTAP-SKU', 40, '2100-01-01');

insert into public.purchase_orders
  (po_number, sku, supplier_code, qty, unit_cost, ordered_at, expected_at, received_at, status)
values ('PGTAP-PO-1', 'PGTAP-SKU', 'PGTAP-SUP', 50, 4.50, '2099-11-01', '2099-11-21', '2099-11-23', 'received'),
       ('PGTAP-PO-2', 'PGTAP-SKU', 'PGTAP-SUP', 50, 4.50, '2099-12-15', '2100-01-04', null, 'open');

-- 1. anon (no session): every read fails with permission denied (42501), although rows exist.
set local role anon;

select throws_ok($$ select * from public.suppliers $$,           '42501', null, 'anon cannot read suppliers');
select throws_ok($$ select * from public.products $$,            '42501', null, 'anon cannot read products');
select throws_ok($$ select * from public.product_suppliers $$,   '42501', null, 'anon cannot read product_suppliers');
select throws_ok($$ select * from public.sales_daily $$,         '42501', null, 'anon cannot read sales_daily');
select throws_ok($$ select * from public.inventory $$,           '42501', null, 'anon cannot read inventory');
select throws_ok($$ select * from public.purchase_orders $$,     '42501', null, 'anon cannot read purchase_orders');
select throws_ok($$ select * from public.v_as_of $$,             '42501', null, 'anon cannot read v_as_of');
select throws_ok($$ select * from public.v_product_demand $$,    '42501', null, 'anon cannot read v_product_demand');
select throws_ok($$ select * from public.v_sales_weekly $$,      '42501', null, 'anon cannot read v_sales_weekly');
select throws_ok($$ select * from public.v_supplier_po_stats $$, '42501', null, 'anon cannot read v_supplier_po_stats');

reset role;

-- 2. authenticated (a signed-in user, as PostgREST sets it up from the JWT): can read every table and view.
set local role authenticated;
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-000000000001", "role": "authenticated"}';

select isnt_empty($$ select 1 from public.suppliers where code = 'PGTAP-SUP' $$,          'authenticated reads suppliers');
select isnt_empty($$ select 1 from public.products where sku = 'PGTAP-SKU' $$,            'authenticated reads products');
select isnt_empty($$ select 1 from public.product_suppliers where sku = 'PGTAP-SKU' $$,   'authenticated reads product_suppliers');
select isnt_empty($$ select 1 from public.sales_daily where sku = 'PGTAP-SKU' $$,         'authenticated reads sales_daily');
select isnt_empty($$ select 1 from public.inventory where sku = 'PGTAP-SKU' $$,           'authenticated reads inventory');
select isnt_empty($$ select 1 from public.purchase_orders where sku = 'PGTAP-SKU' $$,     'authenticated reads purchase_orders');

-- The views run as the caller (security_invoker), so these results also prove RLS lets the rows through.
select results_eq(
  $$ select as_of from public.v_as_of $$,
  $$ values ('2100-01-01'::date) $$,
  'authenticated reads v_as_of'
);
select results_eq(
  $$ select units_28d, web_units_365d from public.v_product_demand where sku = 'PGTAP-SKU' $$,
  $$ values (5, 2) $$,
  'authenticated reads v_product_demand'
);
select results_eq(
  $$ select retail_units, web_units from public.v_sales_weekly where sku = 'PGTAP-SKU' $$,
  $$ values (3, 2) $$,
  'authenticated reads v_sales_weekly'
);
select results_eq(
  $$ select received_count, open_count from public.v_supplier_po_stats where supplier_code = 'PGTAP-SUP' $$,
  $$ values (1, 1) $$,
  'authenticated reads v_supplier_po_stats'
);

-- 3. authenticated cannot write: INSERT, UPDATE and DELETE fail on every table.
-- Privileges are checked before any row is touched, so the statements need not be valid rows.
select throws_ok($$ insert into public.suppliers (code) values ('PGTAP-NEW') $$,         '42501', null, 'authenticated cannot insert suppliers');
select throws_ok($$ insert into public.products (sku) values ('PGTAP-NEW') $$,           '42501', null, 'authenticated cannot insert products');
select throws_ok($$ insert into public.product_suppliers (sku) values ('PGTAP-NEW') $$,  '42501', null, 'authenticated cannot insert product_suppliers');
select throws_ok($$ insert into public.sales_daily (sku) values ('PGTAP-NEW') $$,        '42501', null, 'authenticated cannot insert sales_daily');
select throws_ok($$ insert into public.inventory (sku) values ('PGTAP-NEW') $$,          '42501', null, 'authenticated cannot insert inventory');
select throws_ok($$ insert into public.purchase_orders (po_number) values ('PGTAP-NEW') $$, '42501', null, 'authenticated cannot insert purchase_orders');

select throws_ok($$ update public.suppliers set name = 'x' $$,               '42501', null, 'authenticated cannot update suppliers');
select throws_ok($$ update public.products set unit_price = 1 $$,           '42501', null, 'authenticated cannot update products');
select throws_ok($$ update public.product_suppliers set moq = 1 $$,         '42501', null, 'authenticated cannot update product_suppliers');
select throws_ok($$ update public.sales_daily set units = 1 $$,             '42501', null, 'authenticated cannot update sales_daily');
select throws_ok($$ update public.inventory set on_hand = 0 $$,             '42501', null, 'authenticated cannot update inventory');
select throws_ok($$ update public.purchase_orders set status = 'cancelled' $$, '42501', null, 'authenticated cannot update purchase_orders');

select throws_ok($$ delete from public.suppliers $$,         '42501', null, 'authenticated cannot delete suppliers');
select throws_ok($$ delete from public.products $$,          '42501', null, 'authenticated cannot delete products');
select throws_ok($$ delete from public.product_suppliers $$, '42501', null, 'authenticated cannot delete product_suppliers');
select throws_ok($$ delete from public.sales_daily $$,       '42501', null, 'authenticated cannot delete sales_daily');
select throws_ok($$ delete from public.inventory $$,         '42501', null, 'authenticated cannot delete inventory');
select throws_ok($$ delete from public.purchase_orders $$,   '42501', null, 'authenticated cannot delete purchase_orders');

reset role;

-- The writes above really failed: the fixture rows are untouched (checked as postgres).
select results_eq(
  $$ select on_hand from public.inventory where sku = 'PGTAP-SKU' $$,
  $$ values (40) $$,
  'fixture rows unchanged after the rejected writes'
);

select * from finish();
rollback;
