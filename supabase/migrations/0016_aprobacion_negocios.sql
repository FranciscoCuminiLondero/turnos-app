-- Fase 12: los negocios nuevos quedan pendientes de aprobación del superadmin
-- antes de ser públicos. Antes, create_business dejaba todo negocio en
-- 'active' por el default de la columna — se corrige acá.

alter type business_status add value if not exists 'pending';

create or replace function public.create_business(
  p_name text,
  p_slug text,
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

  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'El nombre del negocio es obligatorio' using errcode = '22023';
  end if;

  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'El slug solo puede tener minúsculas, números y guiones' using errcode = '22023';
  end if;

  insert into businesses (owner_user_id, name, slug, description, timezone, status)
  values (auth.uid(), trim(p_name), p_slug, p_description, coalesce(p_timezone, 'America/Argentina/Buenos_Aires'), 'pending')
  returning * into v_business;

  insert into business_memberships (business_id, user_id, role, status)
  values (v_business.id, auth.uid(), 'owner', 'active');

  insert into subscriptions (business_id, plan_code, status, trial_started_at, trial_ends_at)
  values (v_business.id, 'basico', 'trial', now(), now() + interval '14 days');

  return v_business;
end;
$$;
