-- Bug encontrado en Fase 9 al probar el camino "legítimo" de otorgar
-- is_super_admin (un super admin promoviendo a otro usuario, o el alta del
-- primerísimo super admin): el trigger protect_super_admin_flag (migración
-- 0001) exige `exists(select 1 from profiles where id=auth.uid() and
-- is_super_admin)`, pero auth.uid() es NULL fuera de una request autenticada
-- de PostgREST — es decir, en CUALQUIER sesión directa a la base (el SQL
-- editor de Supabase, una migración, una conexión de servicio). Eso bloqueaba
-- incluso al operador de confianza que necesita dar de alta al primer super
-- admin, porque no existe ningún camino autenticado-vía-JWT para hacerlo la
-- primera vez (nadie es super admin todavía). No se había detectado antes
-- porque ninguna fase anterior probó el camino "legítimo" end-to-end, solo
-- el de auto-promoción (que sí debía fallar, y fallaba, pero por el motivo
-- equivocado).
--
-- La política de RLS "editar propio perfil" ya exige auth.uid() = id, así
-- que una request de un usuario NO autenticado (anon, auth.uid() NULL)
-- nunca llega siquiera a este trigger — RLS la frena antes. Por eso permitir
-- el cambio cuando auth.uid() es NULL es seguro: solo representa una sesión
-- de base directa (la única vía de bootstrap posible), no un usuario final.
create or replace function public.prevent_self_promotion_super_admin()
returns trigger as $$
begin
  if new.is_super_admin is distinct from old.is_super_admin then
    if auth.uid() is not null and not exists (
      select 1 from profiles p where p.id = auth.uid() and p.is_super_admin = true
    ) then
      raise exception 'Solo un super admin puede cambiar is_super_admin';
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;
