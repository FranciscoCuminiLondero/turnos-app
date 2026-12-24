-- Fase 10 (Hardening): bug crítico encontrado en la auditoría RLS cross-tenant.
--
-- La política "publico ve profesionales activos de negocios activos" de
-- professional_profiles valida la existencia de la fila vía un subquery directo
-- contra business_memberships/businesses. Ese subquery se ejecuta sujeto a las
-- propias RLS policies de business_memberships para el rol que hace la consulta
-- (anon o un usuario autenticado que no es miembro) -- y business_memberships NO
-- tiene ninguna policy pública. Resultado: el EXISTS nunca es verdadero para
-- nadie que no sea ya miembro del negocio, así que la policy "publico" queda
-- completamente inoperante: ningún visitante anónimo puede ver profesionales,
-- ni siquiera de un negocio activo.
--
-- Esto rompe en producción la página pública de reserva (/[slug] y
-- /[slug]/reservar, que leen professional_profiles directamente como cliente
-- anónimo) y, en cascada, la policy "publico ve reglas de profesionales activos"
-- de availability_rules (que depende de poder ver professional_profiles).
-- Nunca se detectó antes porque toda la creación de turnos se probó siempre a
-- través de la función create_booking (SECURITY DEFINER, bypassa RLS), nunca
-- renderizando la página pública real.
--
-- Fix: mismo patrón que business_owns_customer_booking (migración 0009) --
-- envolver el chequeo en una función SECURITY DEFINER que no está sujeta a la
-- RLS de las tablas que lee.

create or replace function public.membership_belongs_to_active_business(p_business_membership_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from business_memberships bm
    join businesses b on b.id = bm.business_id
    where bm.id = p_business_membership_id
      and b.status = 'active'
  );
$$;

revoke all on function public.membership_belongs_to_active_business(uuid) from public;
grant execute on function public.membership_belongs_to_active_business(uuid) to anon, authenticated;

drop policy if exists "publico ve profesionales activos de negocios activos" on professional_profiles;
create policy "publico ve profesionales activos de negocios activos" on professional_profiles
  for select
  using (
    is_active = true
    and public.membership_belongs_to_active_business(business_membership_id)
  );
