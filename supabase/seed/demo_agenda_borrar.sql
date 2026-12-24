-- Borra lo que carga demo_agenda.sql (mismos IDs determinísticos).
begin;

create or replace function pg_temp.sid(t text) returns uuid language sql immutable as
$$ select extensions.uuid_generate_v5('6f1d2c3a-0b4e-4c5d-8e9f-a1b2c3d4e5f6'::uuid, t) $$;

-- Turnos de la agenda de Lucía (13 días x 9 turnos posibles) y los del cliente demo.
delete from public.bookings where id in (
  select pg_temp.sid('agenda/lucia/' || d::date || '/' || s)
  from generate_series((now() at time zone 'America/Argentina/Buenos_Aires')::date - 40, (now() at time zone 'America/Argentina/Buenos_Aires')::date + 40, interval '1 day') as d,
       generate_series(0, 8) as s
) or id in (pg_temp.sid('agenda/cliente/raiz-spa'), pg_temp.sid('agenda/cliente/barberia-del-puerto'));

delete from public.bookings where professional_id = pg_temp.sid('professional/lucia/sofia');
delete from public.availability_rules where professional_id = pg_temp.sid('professional/lucia/sofia');
delete from public.professional_services where professional_id = pg_temp.sid('professional/lucia/sofia');
delete from public.professional_profiles where id = pg_temp.sid('professional/lucia/sofia');
delete from public.business_memberships where id in (pg_temp.sid('membership/lucia/admin'), pg_temp.sid('membership/lucia/sofia'));
delete from auth.identities where user_id in (pg_temp.sid('user/admin.demo@tuturno.app'), pg_temp.sid('user/autonomo.demo@tuturno.app'));
delete from auth.users where id in (pg_temp.sid('user/admin.demo@tuturno.app'), pg_temp.sid('user/autonomo.demo@tuturno.app'));

commit;
