begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e1', 'boss@shop.test'),
  ('00000000-0000-0000-0000-0000000000e2', 'attendant@shop.test');
update public.profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000e1';
insert into public.machines (id, label, type, capacity_kg, motor_kw, element_kw, water_l_per_cycle) values
  ('40000000-0000-0000-0000-000000000001', 'W1', 'wash', 8, 0.56, null, 44),
  ('40000000-0000-0000-0000-000000000002', 'W2', 'wash', 8, 0.56, null, 44);
insert into public.price_list (kind, code, machine_type, size_kg, level, price, default_minutes, effective_from) values
  ('service', null, 'wash', 8, 'clean', 80, 30, '2025-01-01'),
  ('add_on', 'extra_spin', 'wash', null, null, 15, 5, '2025-01-01');
insert into public.utility_rates (kind, rate, effective_from) values ('electricity', 12, '2025-01-01'), ('water', 30, '2025-01-01');

set local role authenticated;
set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000e2","role":"authenticated"}';
select lives_ok($$select public.create_ticket('40000000-0000-0000-0000-000000000001', 'clean', 0, 0, null, 'Test Customer', '09170000001')$$, 'staff starts a job on W1');
select lives_ok($$select public.create_ticket('40000000-0000-0000-0000-000000000002', 'clean', 0, 0, null, 'Test Customer', '09170000002')$$, 'staff starts a job on W2');
select throws_ilike($$select public.test_skip_machine('40000000-0000-0000-0000-000000000001')$$, '%only an admin%', 'staff cannot skip');

set local "request.jwt.claims" = '{"sub":"00000000-0000-0000-0000-0000000000e1","role":"authenticated"}';
select throws_ilike($$select public.test_skip_machine('40000000-0000-0000-0000-000000000001')$$, '%test mode is off%', 'refused while test mode is off');
update public.settings set test_mode = true;
select throws_ilike($$select public.test_skip_machine('40000000-0000-0000-0000-000000000002')$$, '%only for W1 and D1%', 'other machines refused');
select lives_ok($$select public.test_skip_machine('40000000-0000-0000-0000-000000000001')$$, 'admin skips W1');
select ok((select ends_at < now() + interval '5 seconds' and test_skipped from public.tickets where machine_id = '40000000-0000-0000-0000-000000000001'),
  'the job now ends in a few seconds and is tagged');
-- an add-on afterwards keeps the shortened end time
select lives_ok($$select public.add_to_ticket((select id from public.tickets where machine_id = '40000000-0000-0000-0000-000000000001'), 0, 1, 0, 0)$$, 'an add-on after the skip is allowed');
select ok((select ends_at < now() + interval '5 seconds' from public.tickets where machine_id = '40000000-0000-0000-0000-000000000001'),
  'the end time stays shortened');
select is((select count(*)::int from public.stg_machine_runs where machine_label = 'W1'), 0, 'the skipped run is left out of machine-run reports');
select is((select count(*)::int from public.stg_machine_runs where machine_label = 'W2'), 1, 'normal runs are still counted');

select * from finish();
rollback;
