begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000f1', 'boss@shop.test'),
  ('00000000-0000-0000-0000-0000000000f2', 'attendant@shop.test');
update public.profiles set role = 'admin', display_name = 'Boss' where id = '00000000-0000-0000-0000-0000000000f1';
update public.profiles set display_name = 'Ana' where id = '00000000-0000-0000-0000-0000000000f2';
insert into public.machines (id, label, type, capacity_kg, motor_kw, element_kw, water_l_per_cycle) values
  ('40000000-0000-0000-0000-000000000001', 'W1', 'wash', 8, 0.56, null, 44),
  ('40000000-0000-0000-0000-000000000002', 'W2', 'wash', 8, 0.56, null, 44),
  ('40000000-0000-0000-0000-000000000003', 'W3', 'wash', 8, 0.56, null, 44),
  ('40000000-0000-0000-0000-000000000004', 'W4', 'wash', 8, 0.56, null, 44);
insert into public.price_list (kind, code, machine_type, size_kg, level, price, default_minutes, effective_from) values
  ('service', null, 'wash', 8, 'clean', 80, 30, '2025-01-01');
insert into public.utility_rates (kind, rate, effective_from) values ('electricity', 12, '2025-01-01'), ('water', 30, '2025-01-01');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f2","role":"authenticated"}';
-- W1: halted at once; W2: voided later; W3: runs normally
select public.create_ticket('40000000-0000-0000-0000-000000000001', 'clean', 0, 0, null, 'Halt Customer', '09170000001');
select public.halt_ticket((select id from public.tickets where machine_id = '40000000-0000-0000-0000-000000000001'), 'door_problem');
select public.create_ticket('40000000-0000-0000-0000-000000000003', 'clean', 0, 0, null, 'Runs Customer', '09170000002');
select public.create_ticket('40000000-0000-0000-0000-000000000002', 'clean', 0, 0, null, 'Void Customer', '09170000003');
select is((select count(*)::int from public.eod_voids), 0, 'staff cannot read the void report');

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000f1","role":"authenticated"}';
select public.void_ticket((select id from public.tickets where machine_id = '40000000-0000-0000-0000-000000000002'), 'Rang up twice');
select public.take_machine_down('40000000-0000-0000-0000-000000000004', 'maintenance', 'Belt');

select is((select count(*)::int from public.eod_voids), 2, 'admin sees the halt and the void');
select is((select halt_reason::text from public.eod_voids where machine_label = 'W1'), 'door_problem', 'the halt keeps its reason');
select is((select voided_by_name || ' / ' || created_by_name from public.eod_voids where machine_label = 'W1'), 'Ana / Ana',
  'who halted it and who started it');
select is((select halt_reason from public.eod_voids where machine_label = 'W2'), null, 'a plain void has no halt reason');
select is((select void_reason from public.eod_voids where machine_label = 'W2'), 'Rang up twice', 'and keeps its void reason');
select is((select count(*)::int from public.mart_outage_days where machine_label = 'W4' and reason = 'maintenance'), 1,
  'an open outage shows for today');
select is((select array_agg(machine_label order by machine_label) from public.dq_idle_machines), array['W1', 'W2'],
  'idle machines leave out the one that was out of service');

select * from finish();
rollback;
