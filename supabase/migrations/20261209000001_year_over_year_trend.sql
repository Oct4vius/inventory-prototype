-- Year-over-year trend. The trend factor used to compare the last 90 days with the
-- 90 days before them, so in December the Q4 peak looked like growth. It now compares
-- the last 90 days with the same 90 days one year earlier: the season cancels out and
-- only real growth or decline remains.
--
-- The column is renamed (units_prev_90d -> units_90d_year_ago), which `create or
-- replace view` cannot do, so the view is dropped and created again. A new view has
-- no grants (default privileges are revoked), so the grant is repeated here.

drop view public.v_product_demand;

-- Per-product demand aggregates. Sales are read for the last 455 days
-- (365 + 90, for the year-ago window); yearly totals still cover 365 days.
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
    and s.sale_date >= ref.as_of - 455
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
         -- Days 366 to 455 before as_of: the last 90 days, one year earlier.
         coalesce(sum(d.units) filter (where d.sale_date >= ref.as_of - 455
                                         and d.sale_date < ref.as_of - 365), 0) as units_90d_year_ago,
         coalesce(sum(d.units) filter (where d.sale_date >= ref.as_of - 365), 0) as units_365d,
         coalesce(sum(d.web_units) filter (where d.sale_date >= ref.as_of - 365), 0) as web_units_365d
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
       coalesce(t.units_28d, 0)::integer          as units_28d,
       coalesce(t.units_90d, 0)::integer          as units_90d,
       coalesce(t.units_90d_year_ago, 0)::integer as units_90d_year_ago,
       coalesce(t.units_365d, 0)::integer         as units_365d,
       coalesce(t.web_units_365d, 0)::integer     as web_units_365d,
       coalesce(v.daily_sd_90d, 0)::float8        as daily_sd_90d,
       f.first_sale_date
from public.products p
left join totals t      on t.sku = p.sku
left join first_sale f  on f.sku = p.sku
left join variability v on v.sku = p.sku;

grant select on public.v_product_demand to authenticated;
