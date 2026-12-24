-- Datos demo de la Fase 16 (app tipo marketplace). NO es una migración:
-- se aplica a mano en entornos de demo. Borrado: demo_marketplace_borrar.sql.
--
-- Carga 13 negocios en Rosario (+ completa Peluquería Lucía de la Fase 13)
-- con categoría, ubicación, portada de Unsplash, servicios, profesionales,
-- horarios, turnos completados y reseñas. IDs determinísticos (uuid v5),
-- así recargar no duplica y el borrado sabe exactamente qué sacar.
--
-- Contraseña de todas las cuentas del seed: TuTurno2026!

begin;

create or replace function pg_temp.sid(t text) returns uuid language sql immutable as
$$ select extensions.uuid_generate_v5('6f1d2c3a-0b4e-4c5d-8e9f-a1b2c3d4e5f6'::uuid, t) $$;

-- 1. Reparar cuentas demo de la Fase 13 ---------------------------------------
-- Con estos campos en NULL el login de Supabase falla; las cuentas
-- creadas por el registro normal los tienen en ''.
update auth.users
set confirmation_token = coalesce(confirmation_token, ''),
    recovery_token = coalesce(recovery_token, ''),
    email_change_token_new = coalesce(email_change_token_new, ''),
    email_change = coalesce(email_change, '')
where email in ('cliente.demo@tuturno.app', 'negocio.demo@tuturno.app', 'profesional.demo@tuturno.app');

-- 2. Usuarios del seed --------------------------------------------------------
create temp table seed_users (email text, name text, kind text) on commit drop;
insert into seed_users values
  ('demo.marketplace@tuturno.app', 'Equipo Demo', 'owner'),
  ('staff.marketplace@tuturno.app', 'Staff Demo', 'staff'),
  ('resena.camila@demo.tuturno.app', 'Camila Ruiz', 'reviewer'),
  ('resena.juan@demo.tuturno.app', 'Juan Pérez', 'reviewer'),
  ('resena.sofia@demo.tuturno.app', 'Sofía Benítez', 'reviewer'),
  ('resena.tomas@demo.tuturno.app', 'Tomás Acosta', 'reviewer'),
  ('resena.valentina@demo.tuturno.app', 'Valentina Gómez', 'reviewer'),
  ('resena.nicolas@demo.tuturno.app', 'Nicolás Ferrari', 'reviewer');

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select pg_temp.sid('user/' || email), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  email, extensions.crypt('TuTurno2026!', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', name), now(), now(),
  '', '', '', ''
from seed_users
on conflict (id) do nothing;

-- Identidad "email" (la que crea el registro normal) para el seed y las cuentas de la Fase 13.
insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select u.id::text, u.id, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where (u.email in (select email from seed_users)
       or u.email in ('cliente.demo@tuturno.app', 'negocio.demo@tuturno.app', 'profesional.demo@tuturno.app'))
  and not exists (select 1 from auth.identities i where i.provider = 'email' and i.provider_id = u.id::text);

insert into public.customers (id, user_id, full_name, email)
select pg_temp.sid('customer/' || email), pg_temp.sid('user/' || email), name, email
from seed_users where kind = 'reviewer'
on conflict do nothing;

-- 3. Negocios -----------------------------------------------------------------
create temp table seed_neg on commit drop as
select * from (values
  ('barberia-del-puerto', 'Barbería del Puerto', 'barberia', 'Salta 2150', -32.9405, -60.6505,
   'photo-1627238773196-423495d97424', true, array['Santi', 'Leo'], 'Cortes clásicos y fade, con café de por medio.'),
  ('corte-norte', 'Corte Norte', 'barberia', 'Av. Alberdi 450', -32.9035, -60.6815,
   'photo-1627238772768-e3d0ccb1adb0', false, array['Fede'], null),
  ('estudio-flor', 'Estudio Flor', 'peluqueria', 'Av. Eva Perón 8150', -32.9265, -60.7185,
   'photo-1580618672591-eb180b1a973f', false, array['Flor', 'Agus'], 'Color y cortes con turno, sin esperas.'),
  ('nails-orono', 'Nails Oroño', 'unas', 'Bv. Oroño 1240', -32.9510, -60.6450,
   'photo-1604654894610-df63bc536371', false, array['Meli', 'Juli'], null),
  ('esmalte-studio', 'Esmalte Studio', 'unas', 'Mendoza 3650', -32.9545, -60.6705,
   'photo-1610992015762-45dca7fa3a85', false, array['Caro'], null),
  ('piel-estetica', 'Piel Estética', 'estetica', 'Santa Fe 1820', -32.9440, -60.6440,
   'photo-1555820585-c5ae44394b79', true, array['Dra. Inés', 'Mica'], 'Tratamientos faciales con profesionales matriculadas.'),
  ('bruma-estetica', 'Bruma', 'estetica', 'Wilde 520', -32.9205, -60.7290,
   'photo-1616394584738-fc6e612e71b9', false, array['Lau'], null),
  ('raiz-spa', 'Raíz Spa', 'masajes', 'Bv. Oroño 230', -32.9380, -60.6480,
   'photo-1540555700478-4be289fbecef', true, array['Ana', 'Bruno'], 'Masajes y circuito de relax frente al río.'),
  ('manos-masajes', 'Manos', 'masajes', 'San Juan 380', -32.9530, -60.6280,
   'photo-1519823551278-64ac92734fb1', false, array['Vero'], null),
  ('paula-rios-psicologa', 'Lic. Paula Ríos', 'psicologia', 'Entre Ríos 1050', -32.9490, -60.6370,
   'photo-1464029902023-f42eba355bde', false, array['Lic. Paula Ríos'], 'Terapia individual para adultos. Presencial y online.'),
  ('kinesio-parque', 'Kinesio Parque', 'salud', 'Moreno 1850', -32.9560, -60.6510,
   'photo-1649751361457-01d3a696c7e6', false, array['Lic. Martín Sosa', 'Lic. Julia Paz'], null),
  ('box-rio', 'Box Río', 'entrenamiento', 'Av. Belgrano 1100', -32.9430, -60.6325,
   'photo-1623874514711-0f321325f318', true, array['Nico', 'Rocío'], 'Entrenamiento funcional en grupos chicos.'),
  ('funcional-oeste', 'Funcional Oeste', 'entrenamiento', 'Av. Pellegrini 3900', -32.9575, -60.6760,
   'photo-1581009146145-b5ef050c2e1e', false, array['Gonza'], null)
) v(slug, name, cat, address, lat, lng, photo, featured, profs, descr);

insert into public.businesses (id, owner_user_id, name, slug, description, timezone, status, category_id,
  address, city, latitude, longitude, cover_image_url, is_featured, terms_accepted_at)
select pg_temp.sid('business/' || n.slug), pg_temp.sid('user/demo.marketplace@tuturno.app'), n.name, n.slug, n.descr,
  'America/Argentina/Buenos_Aires', 'active', c.id, n.address, 'Rosario', n.lat, n.lng,
  'https://images.unsplash.com/' || n.photo || '?auto=format&fit=crop&w=1200&q=70', n.featured, now()
from seed_neg n join public.categories c on c.slug = n.cat
on conflict (id) do nothing;

insert into public.booking_pages (business_id, status)
select pg_temp.sid('business/' || slug), 'published' from seed_neg
on conflict do nothing;

insert into public.subscriptions (id, business_id, plan_code, status, current_period_start, current_period_end)
select pg_temp.sid('sub/' || slug), pg_temp.sid('business/' || slug), 'negocio', 'active', now(), now() + interval '1 year'
from seed_neg
on conflict do nothing;

-- Servicios por categoría (ord = 1 es el que se usa en los turnos demo)
create temp table seed_serv on commit drop as
select * from (values
  ('barberia', 'Corte', 30, 18000, 1), ('barberia', 'Corte y barba', 45, 24000, 2), ('barberia', 'Barba', 20, 10000, 3),
  ('peluqueria', 'Corte', 45, 20000, 1), ('peluqueria', 'Color', 120, 45000, 2), ('peluqueria', 'Brushing', 40, 15000, 3),
  ('unas', 'Semipermanente', 60, 16000, 1), ('unas', 'Kapping', 75, 20000, 2), ('unas', 'Esculpidas', 90, 28000, 3),
  ('estetica', 'Limpieza facial', 60, 30000, 1), ('estetica', 'Dermaplaning', 45, 35000, 2), ('estetica', 'Peeling', 50, 40000, 3),
  ('masajes', 'Descontracturante', 60, 28000, 1), ('masajes', 'Relajante', 60, 26000, 2), ('masajes', 'Piedras calientes', 75, 38000, 3),
  ('psicologia', 'Sesión individual', 50, 25000, 1), ('psicologia', 'Sesión online', 50, 22000, 2),
  ('salud', 'Sesión de kinesiología', 45, 18000, 1), ('salud', 'Evaluación inicial', 40, 20000, 2),
  ('entrenamiento', 'Clase personalizada', 60, 15000, 1), ('entrenamiento', 'Evaluación funcional', 30, 12000, 2)
) v(cat, name, dur, price, ord);

insert into public.services (id, business_id, name, duration_minutes, price_amount, price_currency)
select pg_temp.sid('service/' || n.slug || '/' || s.name), pg_temp.sid('business/' || n.slug), s.name, s.dur, s.price, 'ARS'
from seed_neg n join seed_serv s on s.cat = n.cat
on conflict (id) do nothing;

-- Profesionales: el 1° es el dueño demo, el 2° (si hay) el staff demo.
create temp table seed_prof on commit drop as
select n.slug, n.cat, p.display, p.ord::int as ord,
  case when p.ord = 1 then 'owner' else 'professional' end as rol,
  case when p.ord = 1 then 'demo.marketplace@tuturno.app' else 'staff.marketplace@tuturno.app' end as email
from seed_neg n, unnest(n.profs) with ordinality as p(display, ord);

insert into public.business_memberships (id, user_id, business_id, role)
select pg_temp.sid('membership/' || slug || '/' || rol), pg_temp.sid('user/' || email), pg_temp.sid('business/' || slug), rol::membership_role
from seed_prof
on conflict do nothing;

insert into public.professional_profiles (id, business_membership_id, display_name, is_active, display_order, has_autonomy)
select pg_temp.sid('professional/' || slug || '/' || rol), pg_temp.sid('membership/' || slug || '/' || rol), display, true, ord - 1, rol = 'owner'
from seed_prof
on conflict (id) do nothing;

insert into public.professional_services (professional_id, service_id)
select pg_temp.sid('professional/' || p.slug || '/' || p.rol), pg_temp.sid('service/' || p.slug || '/' || s.name)
from seed_prof p join seed_serv s on s.cat = p.cat
on conflict do nothing;

-- Lunes a viernes 9–18; sábados 9–13 salvo psicología y salud.
insert into public.availability_rules (id, professional_id, weekday, start_time, end_time)
select pg_temp.sid('rule/' || p.slug || '/' || p.rol || '/' || d), pg_temp.sid('professional/' || p.slug || '/' || p.rol),
  d, '09:00', case when d = 6 then '13:00'::time else '18:00'::time end
from seed_prof p cross join generate_series(1, 6) as d
where d < 6 or p.cat not in ('psicologia', 'salud')
on conflict (id) do nothing;

-- Peluquería Lucía (Fase 13): completar ficha.
update public.businesses set
  category_id = (select id from public.categories where slug = 'peluqueria'),
  address = 'Córdoba 1450', city = 'Rosario', latitude = -32.9468, longitude = -60.6393,
  cover_image_url = 'https://images.unsplash.com/photo-1560869713-7d0a29430803?auto=format&fit=crop&w=1200&q=70',
  is_featured = true
where id = 'a0000000-0000-0000-0000-00000000b001';

-- 4. Turnos completados + reseñas --------------------------------------------
-- Qué profesional/servicio se usa en cada turno demo, por negocio.
create temp table seed_bk_prof on commit drop as
select p.slug, pg_temp.sid('business/' || p.slug) as bid, pg_temp.sid('professional/' || p.slug || '/' || p.rol) as prof_id,
  pg_temp.sid('service/' || p.slug || '/' || s.name) as service_id, s.name as s_name, s.dur, s.price, p.ord - 1 as pidx
from seed_prof p join seed_serv s on s.cat = p.cat and s.ord = 1
union all
select 'peluqueria-lucia', 'a0000000-0000-0000-0000-00000000b001'::uuid, 'a0000000-0000-0000-0000-00000000e001'::uuid,
  'a0000000-0000-0000-0000-00000000f001'::uuid, 'Corte', 30, 8000, 0
union all
select 'peluqueria-lucia', 'a0000000-0000-0000-0000-00000000b001'::uuid, 'a0000000-0000-0000-0000-00000000e002'::uuid,
  'a0000000-0000-0000-0000-00000000f003'::uuid, 'Peinado', 45, 12000, 1;

-- Cuántos turnos/reseñas por negocio (entre 3 y 7).
create temp table seed_bk_neg on commit drop as
select slug, count(*)::int as nprof, 3 + ((row_number() over (order by slug))::int * 2) % 5 as cantidad
from seed_bk_prof group by slug;

create temp table seed_cust on commit drop as
select (row_number() over (order by email) - 1)::int as idx, pg_temp.sid('customer/' || email) as cid, name
from seed_users where kind = 'reviewer';

create temp table seed_bk on commit drop as
select pg_temp.sid('booking/' || n.slug || '/' || k) as id, pg_temp.sid('review/' || n.slug || '/' || k) as review_id,
  bp.bid, bp.service_id, bp.prof_id, bp.s_name, bp.dur, bp.price, c.cid, c.name, k,
  ((date_trunc('day', now() at time zone 'America/Argentina/Buenos_Aires')
    - make_interval(days => 4 + k * 6) + make_interval(hours => 10 + k % 6))
    at time zone 'America/Argentina/Buenos_Aires') as starts_at,
  (array[5, 5, 4, 5, 5, 4, 5])[(k + length(n.slug)) % 7 + 1] as rating,
  (array['Excelente atención, súper puntuales.', 'Volvería sin dudarlo.', 'Muy bien, solo tuve que esperar unos minutos.',
         null, 'El lugar es muy lindo y tranquilo.', null, 'Reservar fue facilísimo.'])[(k + length(n.slug)) % 7 + 1] as comment
from seed_bk_neg n
cross join lateral generate_series(0, n.cantidad - 1) as k
join seed_bk_prof bp on bp.slug = n.slug and bp.pidx = k % n.nprof
join seed_cust c on c.idx = (k + length(n.slug)) % 6;

insert into public.bookings (id, business_id, service_id, professional_id, customer_id, starts_at, ends_at, status,
  customer_name_snapshot, service_name_snapshot, service_duration_snapshot, price_amount_snapshot, price_currency_snapshot, ticket_number)
select id, bid, service_id, prof_id, cid, starts_at, starts_at + make_interval(mins => dur), 'completada',
  name, s_name, dur, price, 'ARS', 100 + k
from seed_bk
on conflict (id) do nothing;

insert into public.reviews (id, business_id, booking_id, customer_id, rating, comment, reviewer_name, created_at)
select review_id, bid, id, cid, rating, comment,
  split_part(name, ' ', 1) || ' ' || left(split_part(name, ' ', 2), 1) || '.', starts_at + interval '1 day'
from seed_bk
on conflict (id) do nothing;

commit;
