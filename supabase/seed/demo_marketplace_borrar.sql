-- Borra todo lo que carga demo_marketplace.sql (mismos IDs determinísticos).
-- No toca las cuentas ni los datos de la Fase 13 salvo para limpiar la
-- ficha de Peluquería Lucía y sus turnos/reseñas demo.

begin;

create or replace function pg_temp.sid(t text) returns uuid language sql immutable as
$$ select extensions.uuid_generate_v5('6f1d2c3a-0b4e-4c5d-8e9f-a1b2c3d4e5f6'::uuid, t) $$;

create temp table del_neg on commit drop as
select pg_temp.sid('business/' || slug) as id from unnest(array[
  'barberia-del-puerto', 'corte-norte', 'estudio-flor', 'nails-orono', 'esmalte-studio', 'piel-estetica',
  'bruma-estetica', 'raiz-spa', 'manos-masajes', 'paula-rios-psicologa', 'kinesio-parque', 'box-rio', 'funcional-oeste'
]) as slug;

create temp table del_users on commit drop as
select pg_temp.sid('user/' || email) as id from unnest(array[
  'demo.marketplace@tuturno.app', 'staff.marketplace@tuturno.app',
  'resena.camila@demo.tuturno.app', 'resena.juan@demo.tuturno.app', 'resena.sofia@demo.tuturno.app',
  'resena.tomas@demo.tuturno.app', 'resena.valentina@demo.tuturno.app', 'resena.nicolas@demo.tuturno.app'
]) as email;

-- Turnos y reseñas demo de Peluquería Lucía (hasta 10 por las dudas).
create temp table del_lucia on commit drop as
select pg_temp.sid('booking/peluqueria-lucia/' || k) as booking_id, pg_temp.sid('review/peluqueria-lucia/' || k) as review_id
from generate_series(0, 9) as k;

delete from public.reviews where business_id in (select id from del_neg) or id in (select review_id from del_lucia);
delete from public.bookings where business_id in (select id from del_neg) or id in (select booking_id from del_lucia);
delete from public.availability_rules where professional_id in (
  select pp.id from public.professional_profiles pp
  join public.business_memberships m on m.id = pp.business_membership_id
  where m.business_id in (select id from del_neg));
delete from public.professional_services where service_id in (select id from public.services where business_id in (select id from del_neg));
delete from public.professional_profiles where business_membership_id in (select id from public.business_memberships where business_id in (select id from del_neg));
delete from public.business_memberships where business_id in (select id from del_neg);
delete from public.services where business_id in (select id from del_neg);
delete from public.subscriptions where business_id in (select id from del_neg);
delete from public.booking_pages where business_id in (select id from del_neg);
delete from public.businesses where id in (select id from del_neg);
delete from public.customers where user_id in (select id from del_users);
delete from auth.identities where user_id in (select id from del_users);
delete from auth.users where id in (select id from del_users);

update public.businesses set category_id = null, address = null, city = null, latitude = null, longitude = null,
  cover_image_url = null, is_featured = false
where id = 'a0000000-0000-0000-0000-00000000b001';

commit;
