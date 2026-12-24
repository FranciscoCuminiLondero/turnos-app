-- Datos demo: un usuario por cada tipo + agenda con turnos (24/12/2026).
-- NO es una migración. Requiere haber cargado demo_marketplace.sql.
-- Borrado: demo_agenda_borrar.sql.
--
-- La contraseña de las cuentas demo NO se guarda en el repo. Antes de
-- correr este script, en la misma sesión:
--   select set_config('demo.password', '<contraseña elegida>', false);
--
-- Agrega en Peluquería Lucía:
--   - admin.demo@tuturno.app       → rol admin (gestiona, no atiende)
--   - autonomo.demo@tuturno.app    → profesional CON autonomía (Sofía Paz)
--   (ya existían: negocio.demo = dueña Lucía; profesional.demo = Martín, sin autonomía)
-- y turnos desde 2 días atrás hasta 10 días adelante (pasados: completados o
-- ausentes; futuros: confirmados), más turnos futuros del cliente demo en
-- otros negocios. Los turnos que pisarían otro existente se saltean.

begin;

create or replace function pg_temp.sid(t text) returns uuid language sql immutable as
$$ select extensions.uuid_generate_v5('6f1d2c3a-0b4e-4c5d-8e9f-a1b2c3d4e5f6'::uuid, t) $$;

-- 1. Usuarios nuevos -------------------------------------------------------------
create temp table ag_users (email text, name text) on commit drop;
insert into ag_users values
  ('admin.demo@tuturno.app', 'Valeria Ríos'),
  ('autonomo.demo@tuturno.app', 'Sofía Paz');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select pg_temp.sid('user/' || email), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  email, extensions.crypt(current_setting('demo.password'), extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', name), now(), now(), '', '', '', ''
from ag_users
on conflict (id) do nothing;

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u
where u.email in (select email from ag_users)
  and not exists (select 1 from auth.identities i where i.provider = 'email' and i.provider_id = u.id::text);

-- 2. Membresías en Peluquería Lucía ---------------------------------------------
insert into public.business_memberships (id, user_id, business_id, role)
values
  (pg_temp.sid('membership/lucia/admin'), pg_temp.sid('user/admin.demo@tuturno.app'), 'a0000000-0000-0000-0000-00000000b001', 'admin'),
  (pg_temp.sid('membership/lucia/sofia'), pg_temp.sid('user/autonomo.demo@tuturno.app'), 'a0000000-0000-0000-0000-00000000b001', 'professional')
on conflict do nothing;

insert into public.professional_profiles (id, business_membership_id, display_name, is_active, display_order, has_autonomy, cancellation_window_hours)
values (pg_temp.sid('professional/lucia/sofia'), pg_temp.sid('membership/lucia/sofia'), 'Sofía Paz', true, 2, true, 4)
on conflict (id) do nothing;

insert into public.professional_services (professional_id, service_id)
values
  (pg_temp.sid('professional/lucia/sofia'), 'a0000000-0000-0000-0000-00000000f001'),
  (pg_temp.sid('professional/lucia/sofia'), 'a0000000-0000-0000-0000-00000000f003')
on conflict do nothing;

insert into public.availability_rules (id, professional_id, weekday, start_time, end_time)
select pg_temp.sid('rule/lucia/sofia/' || d), pg_temp.sid('professional/lucia/sofia'), d, '09:00', case when d = 6 then '13:00'::time else '18:00'::time end
from generate_series(1, 6) as d
on conflict (id) do nothing;

-- 3. Clientes que reservan ----------------------------------------------------------
-- El cliente demo + los 6 clientes de las reseñas (demo_marketplace.sql).
create temp table ag_clientes on commit drop as
select row_number() over (order by orden)::int - 1 as idx, cid, nombre, telefono from (
  select 0 as orden, 'a0000000-0000-0000-0000-00000000c101'::uuid as cid, 'Cliente Demo'::text as nombre, '+5493410000000'::text as telefono
  union all
  select 1 + row_number() over (order by c.email), c.id, c.full_name,
    case when row_number() over (order by c.email) % 2 = 0 then '+54934155500' || row_number() over (order by c.email) end
  from public.customers c where c.email like 'resena.%@demo.tuturno.app'
) x;

-- 4. Agenda de Peluquería Lucía ------------------------------------------------------
-- Plantilla de un día hábil por profesional: hora local, servicio.
create temp table ag_plantilla (slot int, prof uuid, hora time, servicio uuid, nombre text, dur int, precio numeric) on commit drop;
insert into ag_plantilla values
  (0, 'a0000000-0000-0000-0000-00000000e001', '10:00', 'a0000000-0000-0000-0000-00000000f002', 'Color', 90, 25000),
  (1, 'a0000000-0000-0000-0000-00000000e001', '13:00', 'a0000000-0000-0000-0000-00000000f001', 'Corte', 30, 8000),
  (2, 'a0000000-0000-0000-0000-00000000e001', '16:00', 'a0000000-0000-0000-0000-00000000f003', 'Peinado', 45, 12000),
  (3, 'a0000000-0000-0000-0000-00000000e002', '09:30', 'a0000000-0000-0000-0000-00000000f001', 'Corte', 30, 8000),
  (4, 'a0000000-0000-0000-0000-00000000e002', '11:00', 'a0000000-0000-0000-0000-00000000f003', 'Peinado', 45, 12000),
  (5, 'a0000000-0000-0000-0000-00000000e002', '15:00', 'a0000000-0000-0000-0000-00000000f001', 'Corte', 30, 8000),
  (6, pg_temp.sid('professional/lucia/sofia'), '10:30', 'a0000000-0000-0000-0000-00000000f003', 'Peinado', 45, 12000),
  (7, pg_temp.sid('professional/lucia/sofia'), '14:00', 'a0000000-0000-0000-0000-00000000f001', 'Corte', 30, 8000),
  (8, pg_temp.sid('professional/lucia/sofia'), '17:00', 'a0000000-0000-0000-0000-00000000f001', 'Corte', 30, 8000);

create temp table ag_turnos on commit drop as
with hoy as (select (now() at time zone 'America/Argentina/Buenos_Aires')::date as d),
fechas as (
  select (select d from hoy) + o as dia, o from generate_series(-2, 10) as o
)
select
  pg_temp.sid('agenda/lucia/' || f.dia || '/' || p.slot) as id,
  p.*, f.dia, f.o,
  ((f.dia + p.hora) at time zone 'America/Argentina/Buenos_Aires') as starts_at
from fechas f cross join ag_plantilla p
where extract(isodow from f.dia) between 1 and 5        -- lunes a viernes
  and (f.o * 7 + p.slot * 3) % 5 <> 0;                   -- huecos, para que no esté todo lleno

insert into public.bookings (id, business_id, service_id, professional_id, customer_id, starts_at, ends_at, status,
  customer_name_snapshot, customer_phone_snapshot, service_name_snapshot, service_duration_snapshot,
  price_amount_snapshot, price_currency_snapshot, ticket_number, cancelled_at)
select t.id, 'a0000000-0000-0000-0000-00000000b001', t.servicio, t.prof, c.cid, t.starts_at, t.starts_at + make_interval(mins => t.dur),
  case
    when t.starts_at >= now() then (case when (t.o + t.slot) % 11 = 0 then 'cancelada' else 'confirmada' end)::booking_status
    when (t.o + t.slot) % 5 = 0 then 'ausente'::booking_status
    else 'completada'::booking_status
  end,
  c.nombre, c.telefono, t.nombre, t.dur, t.precio, 'ARS', 200 + row_number() over (order by t.starts_at),
  case when t.starts_at >= now() and (t.o + t.slot) % 11 = 0 then now() end
from ag_turnos t
join ag_clientes c on c.idx = (t.o * 3 + t.slot) % 7
on conflict do nothing;

-- 5. Turnos futuros del cliente demo en otros negocios (para Historial) ------------
insert into public.bookings (id, business_id, service_id, professional_id, customer_id, starts_at, ends_at, status,
  customer_name_snapshot, customer_phone_snapshot, service_name_snapshot, service_duration_snapshot,
  price_amount_snapshot, price_currency_snapshot, ticket_number)
select pg_temp.sid('agenda/cliente/' || x.slug), pg_temp.sid('business/' || x.slug), pg_temp.sid('service/' || x.slug || '/' || x.servicio),
  pg_temp.sid('professional/' || x.slug || '/owner'), 'a0000000-0000-0000-0000-00000000c101',
  ((((now() at time zone 'America/Argentina/Buenos_Aires')::date + x.dias) + x.hora) at time zone 'America/Argentina/Buenos_Aires'),
  ((((now() at time zone 'America/Argentina/Buenos_Aires')::date + x.dias) + x.hora) at time zone 'America/Argentina/Buenos_Aires') + make_interval(mins => x.dur),
  'confirmada', 'Cliente Demo', '+5493410000000', x.servicio, x.dur, x.precio, 'ARS', 300
from (values
  ('raiz-spa', 'Descontracturante', 60, 28000, 5, '11:00'::time),
  ('barberia-del-puerto', 'Corte y barba', 45, 24000, 8, '17:00'::time)
) as x(slug, servicio, dur, precio, dias, hora)
on conflict do nothing;

commit;
