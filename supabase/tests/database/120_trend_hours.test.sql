begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'boss@shop.test'),
  ('00000000-0000-0000-0000-0000000000d2', 'attendant@shop.test');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000d1';
insert into public.machines (id, label, type, capacity_kg, motor_kw, element_kw, water_l_per_cycle) values
  ('40000000-0000-0000-0000-000000000001', 'W1', 'wash', 8, 0.56, null, 44),
  ('40000000-0000-0000-0000-000000000002', 'W2', 'wash', 8, 0.56, null, 44),
  ('40000000-0000-0000-0000-000000000003', 'W3', 'wash', 8, 0.56, null, 44);
insert into public.price_list (kind, code, machine_type, size_kg, level, price, default_minutes, effective_from) values
  ('service', null, 'wash', 8, 'clean', 80, 30, '2025-01-01');
insert into public.utility_rates (kind, rate, effective_from) values ('electricity', 12, '2025-01-01'), ('water', 30, '2025-01-01');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000d2","role":"authenticated"}';
select public.create_ticket('40000000-0000-0000-0000-000000000001', 'clean', 0, 0, null, 'One', '09170000001');
select public.create_ticket('40000000-0000-0000-0000-000000000002', 'clean', 0, 0, null, 'Two', '09170000002');
select public.create_ticket('40000000-0000-0000-0000-000000000003', 'clean', 0, 0, null, 'Three', '09170000003');
select public.halt_ticket((select id from public.tickets where machine_id = '40000000-0000-0000-0000-000000000003'), 'machine_error');
select is((select count(*)::int from public.trend_hours(current_date - 1, current_date + 1)), 0, 'staff get nothing');

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}';
select is((select sum(jobs)::int from public.trend_hours(current_date - 1, current_date + 1)), 2,
  'admin sees the two live jobs; the halted one is not demand');
select is((select count(*)::int from public.trend_hours(current_date - 1, current_date + 1)), 1,
  'both started in the same weekday and hour');
select is((select dow from public.trend_hours(current_date - 1, current_date + 1)),
  extract(isodow from (now() at time zone (select timezone from public.settings)))::int, 'on today''s weekday');

select * from finish();
rollback;
