-- Security configuration of every table and view, read from the catalog.
-- The behaviour these settings produce is tested in rls_access.test.sql.
-- Run with: npm run test:db
begin;
select plan(50);

-- 1. Row Level Security is enabled on every table.
select ok((select relrowsecurity from pg_class where oid = 'public.suppliers'::regclass),         'RLS enabled on suppliers');
select ok((select relrowsecurity from pg_class where oid = 'public.products'::regclass),          'RLS enabled on products');
select ok((select relrowsecurity from pg_class where oid = 'public.product_suppliers'::regclass), 'RLS enabled on product_suppliers');
select ok((select relrowsecurity from pg_class where oid = 'public.sales_daily'::regclass),       'RLS enabled on sales_daily');
select ok((select relrowsecurity from pg_class where oid = 'public.inventory'::regclass),         'RLS enabled on inventory');
select ok((select relrowsecurity from pg_class where oid = 'public.purchase_orders'::regclass),   'RLS enabled on purchase_orders');

-- Guard for the future: a table added later without RLS fails this test.
select is_empty(
  $$ select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity $$,
  'no table in public without RLS'
);

-- 2. Every view runs with the caller's privileges (security_invoker), so the tables' RLS applies.
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'public.v_as_of'::regclass),             'v_as_of is security_invoker');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'public.v_product_demand'::regclass),    'v_product_demand is security_invoker');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'public.v_sales_weekly'::regclass),      'v_sales_weekly is security_invoker');
select ok((select 'security_invoker=true' = any(reloptions) from pg_class where oid = 'public.v_supplier_po_stats'::regclass), 'v_supplier_po_stats is security_invoker');

-- Guard for the future: a view added later without security_invoker fails this test.
select is_empty(
  $$ select relname from pg_class
     where relnamespace = 'public'::regnamespace and relkind = 'v'
       and not coalesce('security_invoker=true' = any(reloptions), false) $$,
  'no view in public without security_invoker'
);

-- 3. Each table has exactly one policy: signed-in users can SELECT. Nothing else.
select policies_are('public', 'suppliers',         array['Signed-in users can read'], 'suppliers has only the read policy');
select policies_are('public', 'products',          array['Signed-in users can read'], 'products has only the read policy');
select policies_are('public', 'product_suppliers', array['Signed-in users can read'], 'product_suppliers has only the read policy');
select policies_are('public', 'sales_daily',       array['Signed-in users can read'], 'sales_daily has only the read policy');
select policies_are('public', 'inventory',         array['Signed-in users can read'], 'inventory has only the read policy');
select policies_are('public', 'purchase_orders',   array['Signed-in users can read'], 'purchase_orders has only the read policy');

select policy_cmd_is('public', 'suppliers',         'Signed-in users can read', 'select', 'suppliers policy is SELECT only');
select policy_cmd_is('public', 'products',          'Signed-in users can read', 'select', 'products policy is SELECT only');
select policy_cmd_is('public', 'product_suppliers', 'Signed-in users can read', 'select', 'product_suppliers policy is SELECT only');
select policy_cmd_is('public', 'sales_daily',       'Signed-in users can read', 'select', 'sales_daily policy is SELECT only');
select policy_cmd_is('public', 'inventory',         'Signed-in users can read', 'select', 'inventory policy is SELECT only');
select policy_cmd_is('public', 'purchase_orders',   'Signed-in users can read', 'select', 'purchase_orders policy is SELECT only');

select policy_roles_are('public', 'suppliers',         'Signed-in users can read', array['authenticated'], 'suppliers policy applies to authenticated only');
select policy_roles_are('public', 'products',          'Signed-in users can read', array['authenticated'], 'products policy applies to authenticated only');
select policy_roles_are('public', 'product_suppliers', 'Signed-in users can read', array['authenticated'], 'product_suppliers policy applies to authenticated only');
select policy_roles_are('public', 'sales_daily',       'Signed-in users can read', array['authenticated'], 'sales_daily policy applies to authenticated only');
select policy_roles_are('public', 'inventory',         'Signed-in users can read', array['authenticated'], 'inventory policy applies to authenticated only');
select policy_roles_are('public', 'purchase_orders',   'Signed-in users can read', array['authenticated'], 'purchase_orders policy applies to authenticated only');

-- 4. Grants: anon has no privilege at all; authenticated has SELECT and nothing else.
select table_privs_are('public', 'suppliers',           'anon', array[]::text[], 'anon has no privileges on suppliers');
select table_privs_are('public', 'products',            'anon', array[]::text[], 'anon has no privileges on products');
select table_privs_are('public', 'product_suppliers',   'anon', array[]::text[], 'anon has no privileges on product_suppliers');
select table_privs_are('public', 'sales_daily',         'anon', array[]::text[], 'anon has no privileges on sales_daily');
select table_privs_are('public', 'inventory',           'anon', array[]::text[], 'anon has no privileges on inventory');
select table_privs_are('public', 'purchase_orders',     'anon', array[]::text[], 'anon has no privileges on purchase_orders');
select table_privs_are('public', 'v_as_of',             'anon', array[]::text[], 'anon has no privileges on v_as_of');
select table_privs_are('public', 'v_product_demand',    'anon', array[]::text[], 'anon has no privileges on v_product_demand');
select table_privs_are('public', 'v_sales_weekly',      'anon', array[]::text[], 'anon has no privileges on v_sales_weekly');
select table_privs_are('public', 'v_supplier_po_stats', 'anon', array[]::text[], 'anon has no privileges on v_supplier_po_stats');

select table_privs_are('public', 'suppliers',           'authenticated', array['SELECT'], 'authenticated can only SELECT suppliers');
select table_privs_are('public', 'products',            'authenticated', array['SELECT'], 'authenticated can only SELECT products');
select table_privs_are('public', 'product_suppliers',   'authenticated', array['SELECT'], 'authenticated can only SELECT product_suppliers');
select table_privs_are('public', 'sales_daily',         'authenticated', array['SELECT'], 'authenticated can only SELECT sales_daily');
select table_privs_are('public', 'inventory',           'authenticated', array['SELECT'], 'authenticated can only SELECT inventory');
select table_privs_are('public', 'purchase_orders',     'authenticated', array['SELECT'], 'authenticated can only SELECT purchase_orders');
select table_privs_are('public', 'v_as_of',             'authenticated', array['SELECT'], 'authenticated can only SELECT v_as_of');
select table_privs_are('public', 'v_product_demand',    'authenticated', array['SELECT'], 'authenticated can only SELECT v_product_demand');
select table_privs_are('public', 'v_sales_weekly',      'authenticated', array['SELECT'], 'authenticated can only SELECT v_sales_weekly');
select table_privs_are('public', 'v_supplier_po_stats', 'authenticated', array['SELECT'], 'authenticated can only SELECT v_supplier_po_stats');

select * from finish();
rollback;
