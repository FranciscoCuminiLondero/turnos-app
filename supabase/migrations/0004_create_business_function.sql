-- Fase 2 (docs/MVP-PHASES.md): alta de negocio.
--
-- Se resuelve como función RPC security definer por dos motivos:
-- 1) Atomicidad real: business + membership "owner" se crean en una sola
--    transacción de Postgres (si algo falla, no queda un negocio huérfano).
-- 2) La policy de RLS "admin/owner gestiona membresias" en business_memberships
--    exige ya tener una membresía owner/admin en ese negocio para poder
--    insertar una fila — lo cual es imposible para la primerísima membresía.
--    La función evita ese problema de huevo y gallina haciendo el insert
--    como security definer, pero sigue validando auth.uid() a mano para no
--    perder la garantía de que nadie crea un negocio a nombre de otro.
create or replace function public.create_business(
  p_name text,
  p_slug text,
  p_description text default null,
  p_timezone text default 'America/Argentina/Buenos_Aires'
) returns businesses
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

  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'El nombre del negocio es obligatorio' using errcode = '22023';
  end if;

  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'El slug solo puede tener minúsculas, números y guiones' using errcode = '22023';
  end if;

  insert into businesses (owner_user_id, name, slug, description, timezone)
  values (auth.uid(), trim(p_name), p_slug, p_description, coalesce(p_timezone, 'America/Argentina/Buenos_Aires'))
  returning * into v_business;

  insert into business_memberships (business_id, user_id, role, status)
  values (v_business.id, auth.uid(), 'owner', 'active');

  insert into subscriptions (business_id, plan_code, status, trial_started_at, trial_ends_at)
  values (v_business.id, 'basico', 'trial', now(), now() + interval '14 days');

  return v_business;
end;
$$;

grant execute on function public.create_business(text, text, text, text) to authenticated;

-- Chequeo de disponibilidad de slug en tiempo real (sin necesitar sesión
-- todavía, porque se puede querer mostrar mientras se escribe el nombre).
create or replace function public.is_slug_available(p_slug text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select not exists (select 1 from businesses where slug = p_slug);
$$;

grant execute on function public.is_slug_available(text) to anon, authenticated;
