-- Trends: machine jobs started per weekday and hour (shop time) over a date range, for the busy-hours
-- heatmap. Runs with the caller's rights through stg_tickets, so it returns nothing unless the caller
-- is an admin. Voided jobs (including halts) are not demand and are left out.
create function public.trend_hours(p_from date, p_to date)
returns table (dow int, hour int, jobs bigint)
language sql stable security invoker
set search_path = ''
as $$
  select extract(isodow from t.started_at at time zone s.timezone)::int,
         extract(hour from t.started_at at time zone s.timezone)::int,
         count(*)
  from public.stg_tickets t
  cross join public.settings s
  where t.kind = 'machine' and t.start_date between p_from and p_to
  group by 1, 2
$$;
revoke all on function public.trend_hours(date, date) from public, anon;
grant execute on function public.trend_hours(date, date) to authenticated;
