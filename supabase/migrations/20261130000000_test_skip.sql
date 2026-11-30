-- Test mode: an admin can fast-forward a running job on the test machines (W1 and D1) so it
-- finishes in 3 seconds. Off by default (settings.test_mode). The job is tagged test_skipped and
-- left out of machine-run reports (utilisation and utility estimates), because its scheduled
-- length no longer matches what the machine did. Money and stock are unaffected.

alter table public.settings add column test_mode boolean not null default false;
alter table public.tickets add column test_skipped boolean not null default false;
alter table public.tickets add column ends_at_override timestamptz;
alter table public.tickets add constraint tickets_override_needs_flag
  check (ends_at_override is null or test_skipped);

-- ends_at honours the override; everything else in the trigger is unchanged.
do $$
declare
  src text;
begin
  select pg_get_functiondef('public.tickets_before_write()'::regprocedure) into src;
  src := replace(src,
    E'      + make_interval(mins => new.base_minutes + new.extra_dry_minutes + new.extra_spin_count * new.spin_minutes);\n',
    E'      + make_interval(mins => new.base_minutes + new.extra_dry_minutes + new.extra_spin_count * new.spin_minutes);\n    if new.ends_at_override is not null then new.ends_at := new.ends_at_override; end if;\n');
  if position('ends_at_override' in src) = 0 then
    raise exception 'tickets_before_write patch did not apply';
  end if;
  execute src;
end $$;

-- A pending ticket may only gain the override; it cannot be changed or removed afterwards.
create or replace function public.test_skip_machine(p_machine_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  m public.machines;
  t public.tickets;
begin
  if (select public.app_role()) is distinct from 'admin' then
    raise exception 'only an admin can use test mode';
  end if;
  if not (select test_mode from public.settings) then
    raise exception 'test mode is off';
  end if;
  select * into m from public.machines where id = p_machine_id;
  if not found then raise exception 'unknown machine'; end if;
  if m.label not in ('W1', 'D1') then
    raise exception 'test skip is only for W1 and D1';
  end if;
  select * into t from public.tickets
   where machine_id = m.id and kind = 'machine' and status = 'pending' and voided_at is null
     and ends_at > now()
   order by started_at desc limit 1 for update;
  if not found then raise exception '% has no running job', m.label; end if;

  update public.tickets set test_skipped = true, ends_at_override = now() + interval '3 seconds'
   where id = t.id;
  perform public.log_audit('tickets', t.id::text, 'test_skip', to_jsonb(t), null);
end;
$$;
revoke all on function public.test_skip_machine(uuid) from public, anon;
grant execute on function public.test_skip_machine(uuid) to authenticated;

-- Reports: expose the flag and leave test-skipped runs out of the machine-run staging view.
create or replace view public.stg_tickets with (security_invoker = on) as
select
  t.id as ticket_id, t.kind, t.status, t.machine_id, t.level, t.started_at, t.completed_at,
  (t.started_at   at time zone s.timezone)::date as start_date,
  (t.completed_at at time zone s.timezone)::date as completion_date,
  t.base_minutes, t.extra_dry_minutes, t.extra_spin_count, t.spin_minutes, t.detergent_qty, t.fabcon_qty,
  coalesce(t.service_price, 0)                          as base_revenue,
  (t.extra_dry_minutes / 5) * t.dry_ext_unit_price      as extra_dry_revenue,
  t.extra_spin_count * t.spin_unit_price                as extra_spin_revenue,
  t.detergent_qty * t.detergent_unit_price              as detergent_revenue,
  t.fabcon_qty * t.fabcon_unit_price                    as fabcon_revenue,
  coalesce(t.service_price, 0)
    + (t.extra_dry_minutes / 5) * t.dry_ext_unit_price
    + t.extra_spin_count * t.spin_unit_price            as service_revenue,
  t.detergent_qty * t.detergent_unit_price
    + t.fabcon_qty * t.fabcon_unit_price                as item_revenue,
  t.total, t.amount_paid, t.payment_method, t.reference_no, t.created_by, t.completed_by,
  t.order_id,
  t.test_skipped
from public.tickets t
cross join public.settings s
where t.voided_at is null
  and (select public.app_role()) = 'admin';

create or replace view public.stg_machine_runs with (security_invoker = on) as
select
  t.ticket_id,
  t.machine_id,
  m.label as machine_label,
  m.type as machine_type,
  m.capacity_kg,
  t.level,
  t.status,
  t.start_date,
  t.base_minutes,
  t.extra_dry_minutes,
  t.extra_spin_count * t.spin_minutes as extra_spin_minutes,
  t.base_minutes + t.extra_dry_minutes + t.extra_spin_count * t.spin_minutes as run_minutes,
  (t.base_minutes + t.extra_dry_minutes + t.extra_spin_count * t.spin_minutes) / 60.0 as run_hours,
  e.kwh,
  w.litres,
  er.rate as electricity_rate,
  wr.rate as water_rate,
  e.kwh * er.rate as electricity_cost,
  case when w.litres = 0 then 0 else w.litres / 1000.0 * wr.rate end as water_cost,
  e.kwh * er.rate + case when w.litres = 0 then 0 else w.litres / 1000.0 * wr.rate end as utility_cost
from public.stg_tickets t
join public.machines m on m.id = t.machine_id
cross join public.settings s
cross join lateral (
  select case m.type
    when 'wash' then m.motor_kw * s.washer_load_factor
    else m.element_kw * (case t.level when 'dry' then s.dryer_duty_dry when 'drier' then s.dryer_duty_drier
                                      else s.dryer_duty_driest end) + m.motor_kw
  end * ((t.base_minutes + t.extra_dry_minutes + t.extra_spin_count * t.spin_minutes) / 60.0) as kwh
) e
cross join lateral (
  select case when m.type = 'wash'
    then m.water_l_per_cycle * (case t.level when 'clean' then s.water_factor_clean
                                             when 'cleaner' then s.water_factor_cleaner
                                             else s.water_factor_cleanest end)
    else 0 end as litres
) w
left join lateral (
  select rate from public.utility_rates
  where kind = 'electricity' and effective_from <= t.start_date order by effective_from desc limit 1
) er on true
left join lateral (
  select rate from public.utility_rates
  where kind = 'water' and effective_from <= t.start_date order by effective_from desc limit 1
) wr on true
where t.kind = 'machine' and not t.test_skipped;
