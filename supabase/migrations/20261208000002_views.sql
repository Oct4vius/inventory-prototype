-- Aggregation views. SQL reduces raw rows (sums, counts, standard deviations);
-- TypeScript applies the business formulas. The API caps responses at 1000 rows,
-- so raw sales rows (~200k) are never sent to the app.
--
-- security_invoker = true: the view runs with the caller's privileges, so the
-- tables' RLS applies. Without it a view runs as its owner and bypasses RLS.
--
-- Every window is relative to as_of (the inventory snapshot date), never now(),
-- so results are reproducible. Sales windows cover the days before as_of.

-- The single reference date for the whole dataset.
create view public.v_as_of with (security_invoker = true) as
select max(as_of) as as_of
from public.inventory;

-- Per-product demand aggregates over the last 365 days.
create view public.v_product_demand with (security_invoker = true) as
with ref as (
  select max(as_of) as as_of from public.inventory
),
daily as (
  select s.sku,
         s.sale_date,
         sum(s.units) as units,
         coalesce(sum(s.units) filter (where s.channel = 'web'), 0) as web_units
  from public.sales_daily s
  cross join ref
  where s.sale_date < ref.as_of
    and s.sale_date >= ref.as_of - 365
  group by s.sku, s.sale_date
),
first_sale as (
  select sku, min(sale_date) as first_sale_date
  from public.sales_daily
  group by sku
),
totals as (
  select d.sku,
         coalesce(sum(d.units) filter (where d.sale_date >= ref.as_of - 28), 0) as units_28d,
         coalesce(sum(d.units) filter (where d.sale_date >= ref.as_of - 90), 0) as units_90d,
         coalesce(sum(d.units) filter (where d.sale_date >= ref.as_of - 180
                                         and d.sale_date < ref.as_of - 90), 0) as units_prev_90d,
         sum(d.units) as units_365d,
         sum(d.web_units) as web_units_365d
  from daily d
  cross join ref
  group by d.sku
),
-- Std dev of daily units over the last 90 days, counting days without sales as 0.
-- Days before the first sale are excluded so new products are not penalised.
variability as (
  select f.sku,
         stddev_pop(coalesce(d.units, 0)) as daily_sd_90d
  from first_sale f
  cross join ref
  cross join lateral generate_series(
    greatest(ref.as_of - 90, f.first_sale_date),
    ref.as_of - 1,
    interval '1 day'
  ) as g(day)
  left join daily d on d.sku = f.sku and d.sale_date = g.day::date
  group by f.sku
)
select p.sku,
       coalesce(t.units_28d, 0)::integer      as units_28d,
       coalesce(t.units_90d, 0)::integer      as units_90d,
       coalesce(t.units_prev_90d, 0)::integer as units_prev_90d,
       coalesce(t.units_365d, 0)::integer     as units_365d,
       coalesce(t.web_units_365d, 0)::integer as web_units_365d,
       coalesce(v.daily_sd_90d, 0)::float8    as daily_sd_90d,
       f.first_sale_date
from public.products p
left join totals t      on t.sku = p.sku
left join first_sale f  on f.sku = p.sku
left join variability v on v.sku = p.sku;

-- Weekly units per channel, for the product detail chart (~78 rows per product).
create view public.v_sales_weekly with (security_invoker = true) as
select sku,
       date_trunc('week', sale_date)::date as week_start,
       coalesce(sum(units) filter (where channel = 'retail'), 0)::integer as retail_units,
       coalesce(sum(units) filter (where channel = 'web'), 0)::integer    as web_units
from public.sales_daily
group by sku, date_trunc('week', sale_date);

-- Supplier facts plus purchase-order history. On time = received on or before expected_at.
-- delay_days = received_at - expected_at (negative when early).
create view public.v_supplier_po_stats with (security_invoker = true) as
with ref as (
  select max(as_of) as as_of from public.inventory
)
select s.code as supplier_code,
       s.name,
       s.country,
       s.payment_terms_days,
       count(po.po_number) filter (where po.status = 'received')::integer as received_count,
       count(po.po_number) filter (where po.status = 'received'
                                     and po.received_at <= po.expected_at)::integer as on_time_count,
       coalesce(avg(greatest(po.received_at - po.expected_at, 0))
                  filter (where po.status = 'received'), 0)::float8 as avg_days_late,
       coalesce(stddev_pop(po.received_at - po.expected_at)
                  filter (where po.status = 'received'), 0)::float8 as delay_sd_days,
       count(po.po_number) filter (where po.status = 'open')::integer as open_count,
       count(po.po_number) filter (where po.status = 'open'
                                     and po.expected_at < ref.as_of)::integer as open_late_count
from public.suppliers s
cross join ref
left join public.purchase_orders po on po.supplier_code = s.code
group by s.code, s.name, s.country, s.payment_terms_days, ref.as_of;

revoke all on public.v_as_of, public.v_product_demand, public.v_sales_weekly, public.v_supplier_po_stats
  from anon, authenticated;
grant select on public.v_as_of, public.v_product_demand, public.v_sales_weekly, public.v_supplier_po_stats
  to authenticated;
