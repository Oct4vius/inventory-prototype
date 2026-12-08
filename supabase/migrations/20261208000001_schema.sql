-- Inventory Intelligence: tables, grants and Row Level Security.
--
-- The app only reads data, through the signed-in user's session. Only the seed script writes,
-- using the secret key, which bypasses RLS. Two layers protect every table:
--   1. grants: anon has no privileges at all, authenticated may only SELECT;
--   2. RLS: the only policy is "signed-in users can read".

-- New objects in public must not be exposed to the Data API by default.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on functions from anon, authenticated;

create type public.sales_channel as enum ('retail', 'web');
create type public.po_status as enum ('open', 'received', 'cancelled');

create table public.suppliers (
  code               text primary key,
  name               text not null,
  country            text not null,
  payment_terms_days integer not null check (payment_terms_days >= 0)
);

-- unit_cost is the standard cost used to value stock (cash tied up).
-- Supplier quotes live in product_suppliers.
create table public.products (
  sku        text primary key,
  name       text not null,
  category   text not null,
  unit_cost  numeric(10, 2) not null check (unit_cost > 0),
  unit_price numeric(10, 2) not null check (unit_price > 0)
);

-- 1 to 3 supplier options per product, each with its own cost, MOQ and quoted lead time.
create table public.product_suppliers (
  sku            text not null references public.products (sku) on delete cascade,
  supplier_code  text not null references public.suppliers (code) on delete cascade,
  unit_cost      numeric(10, 2) not null check (unit_cost > 0),
  moq            integer not null check (moq > 0),
  lead_time_days integer not null check (lead_time_days > 0),
  primary key (sku, supplier_code)
);
create index product_suppliers_supplier_idx on public.product_suppliers (supplier_code);

create table public.sales_daily (
  sku       text not null references public.products (sku) on delete cascade,
  sale_date date not null,
  channel   public.sales_channel not null,
  units     integer not null check (units > 0),
  primary key (sku, sale_date, channel)
);
create index sales_daily_date_idx on public.sales_daily (sale_date);

-- One current snapshot per product. as_of is the reference date for every calculation.
create table public.inventory (
  sku     text primary key references public.products (sku) on delete cascade,
  on_hand integer not null check (on_hand >= 0),
  as_of   date not null
);

-- "Late" is not stored: it is derived (status = 'open' and expected_at < as_of).
create table public.purchase_orders (
  po_number     text primary key,
  sku           text not null,
  supplier_code text not null,
  qty           integer not null check (qty > 0),
  unit_cost     numeric(10, 2) not null check (unit_cost > 0),
  ordered_at    date not null,
  expected_at   date not null,
  received_at   date,
  status        public.po_status not null,
  foreign key (sku, supplier_code)
    references public.product_suppliers (sku, supplier_code) on delete cascade,
  check (expected_at >= ordered_at),
  check ((status = 'received') = (received_at is not null))
);
create index purchase_orders_sku_idx on public.purchase_orders (sku);
create index purchase_orders_supplier_status_idx on public.purchase_orders (supplier_code, status);

-- Grants: belt and braces on top of the default privileges above.
revoke all on all tables in schema public from anon, authenticated;
grant select on
  public.suppliers,
  public.products,
  public.product_suppliers,
  public.sales_daily,
  public.inventory,
  public.purchase_orders
to authenticated;

-- RLS: enabled on every table, read-only policy for signed-in users.
alter table public.suppliers         enable row level security;
alter table public.products          enable row level security;
alter table public.product_suppliers enable row level security;
alter table public.sales_daily       enable row level security;
alter table public.inventory         enable row level security;
alter table public.purchase_orders   enable row level security;

create policy "Signed-in users can read" on public.suppliers
  for select to authenticated using (true);
create policy "Signed-in users can read" on public.products
  for select to authenticated using (true);
create policy "Signed-in users can read" on public.product_suppliers
  for select to authenticated using (true);
create policy "Signed-in users can read" on public.sales_daily
  for select to authenticated using (true);
create policy "Signed-in users can read" on public.inventory
  for select to authenticated using (true);
create policy "Signed-in users can read" on public.purchase_orders
  for select to authenticated using (true);
