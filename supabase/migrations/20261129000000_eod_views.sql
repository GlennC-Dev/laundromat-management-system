-- End-of-day report sources: halts and voids with who and why, outages by day, and an idle-machine
-- check that no longer flags a machine that was out of service. Admin-only like the other report views.

create view public.eod_voids with (security_invoker = on) as
select
  t.id as ticket_id,
  (t.voided_at at time zone s.timezone)::date as business_date,
  t.kind,
  m.label as machine_label,
  t.total,
  t.void_reason,
  t.halt_reason,
  t.started_at,
  t.voided_at,
  vp.display_name as voided_by_name,
  cp.display_name as created_by_name
from public.tickets t
cross join public.settings s
left join public.machines m on m.id = t.machine_id
left join public.profiles vp on vp.id = t.voided_by
left join public.profiles cp on cp.id = t.created_by
where t.voided_at is not null and (select public.app_role()) = 'admin';

-- One row per machine per business date it was (partly) out of service; an open outage runs to today.
create view public.mart_outage_days with (security_invoker = on) as
select
  o.id as outage_id,
  o.machine_id,
  m.label as machine_label,
  o.reason,
  o.note,
  d::date as business_date,
  o.started_at,
  o.ended_at
from public.machine_outages o
join public.machines m on m.id = o.machine_id
cross join public.settings s
cross join lateral generate_series(
  (o.started_at at time zone s.timezone)::date,
  coalesce((o.ended_at at time zone s.timezone)::date, (now() at time zone s.timezone)::date),
  interval '1 day'
) d
where (select public.app_role()) = 'admin';

create or replace view public.dq_idle_machines with (security_invoker = on) as
select d.business_date, m.id as machine_id, m.label as machine_label
from (select business_date from public.mart_daily_ops) d
cross join public.machines m
where m.active
  and (select public.app_role()) = 'admin'
  and not exists (
    select 1 from public.stg_machine_runs r where r.machine_id = m.id and r.start_date = d.business_date
  )
  and not exists (
    select 1 from public.mart_outage_days od where od.machine_id = m.id and od.business_date = d.business_date
  );
