-- Fase 20 — Alta de negocio: categoría, ubicación, aceptación de términos,
-- y slugs reservados para las rutas propias de la app.

-- 1. Slugs reservados -----------------------------------------------------------
-- Las rutas estáticas de Astro ganan sobre /[slug]: un negocio con slug
-- "buscar" tendría su página inaccesible. Se bloquean al crear.
create or replace function public.is_reserved_slug(p_slug text)
returns boolean
language sql
immutable
set search_path = public
as $$
  select p_slug = any (array[
    'admin', 'pro', 'superadmin', 'api', 'dev', 'assets', 'negocios', 'invitaciones',
    'buscar', 'historial', 'perfil', 'terminos', 'privacidad', 'ayuda',
    'login', 'registro', 'recuperar-contrasena', 'actualizar-contrasena', 'mis-turnos'
  ]);
$$;

create or replace function public.is_slug_available(p_slug text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not public.is_reserved_slug(p_slug)
     and not exists (select 1 from businesses where slug = p_slug);
$$;

grant execute on function public.is_reserved_slug(text) to anon, authenticated;
grant execute on function public.is_slug_available(text) to anon, authenticated;

-- 2. create_business con los campos nuevos ------------------------------------
-- Se reemplaza la firma vieja (4 parámetros) para no dejar dos versiones.
drop function if exists public.create_business(text, text, text, text);

create or replace function public.create_business(
  p_name text,
  p_slug text,
  p_terms_accepted boolean,
  p_category_id uuid,
  p_address text,
  p_latitude double precision,
  p_longitude double precision,
  p_city text default null,
  p_description text default null,
  p_timezone text default 'America/Argentina/Buenos_Aires'
)
returns businesses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business businesses;
begin
  if auth.uid() is null then
    raise exception 'Debés estar logueado para crear un negocio' using errcode = '28000';
  end if;

  if p_terms_accepted is distinct from true then
    raise exception 'Tenés que aceptar los términos y condiciones' using errcode = '22023';
  end if;

  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'El nombre del negocio es obligatorio' using errcode = '22023';
  end if;

  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'El slug solo puede tener minúsculas, números y guiones' using errcode = '22023';
  end if;

  -- Mismo código que una colisión de slug: el backend reintenta con sufijo.
  if public.is_reserved_slug(p_slug) then
    raise exception 'Ese nombre no está disponible' using errcode = '23505';
  end if;

  if p_category_id is null or not exists (select 1 from categories where id = p_category_id) then
    raise exception 'Elegí una categoría' using errcode = '22023';
  end if;

  if p_address is null or length(trim(p_address)) < 3 then
    raise exception 'Ingresá la dirección del negocio' using errcode = '22023';
  end if;

  if p_latitude is null or p_longitude is null then
    raise exception 'Marcá la ubicación del negocio en el mapa' using errcode = '22023';
  end if;

  insert into businesses (owner_user_id, name, slug, description, timezone, status,
    category_id, address, city, latitude, longitude, terms_accepted_at)
  values (auth.uid(), trim(p_name), p_slug, nullif(trim(p_description), ''),
    coalesce(p_timezone, 'America/Argentina/Buenos_Aires'), 'pending',
    p_category_id, trim(p_address), nullif(trim(p_city), ''), p_latitude, p_longitude, now())
  returning * into v_business;

  insert into business_memberships (business_id, user_id, role, status)
  values (v_business.id, auth.uid(), 'owner', 'active');

  insert into subscriptions (business_id, plan_code, status, trial_started_at, trial_ends_at)
  values (v_business.id, 'basico', 'trial', now(), now() + interval '14 days');

  return v_business;
end;
$$;

revoke all on function public.create_business(text, text, boolean, uuid, text, double precision, double precision, text, text, text) from public, anon;
grant execute on function public.create_business(text, text, boolean, uuid, text, double precision, double precision, text, text, text) to authenticated, service_role;
