-- Bug crítico encontrado en Fase 6 al probar por primera vez un SELECT/UPDATE
-- autenticado "en crudo" contra bookings (hasta ahora todo pasaba por
-- funciones security-definer como create_booking, que no disparan este
-- camino). Las fases anteriores nunca lo vieron.
--
-- Ciclo: las políticas de "bookings" ("cliente ve sus propias reservas",
-- "cliente cancela su propia reserva") hacen EXISTS(select ... from customers
-- ...). La política de "customers" ("negocio ve clientes de sus propias
-- reservas") hace EXISTS(select ... from bookings ...) de vuelta, como
-- subconsulta correlacionada normal (sujeta a RLS). Evaluar bookings exige
-- evaluar customers, que exige evaluar bookings de nuevo → 42P17 infinite
-- recursion detected in policy for relation "bookings". Afectaba CUALQUIER
-- select/update directo sobre bookings (incluido el de un owner/admin), no
-- solo el de cliente — habría roto /mis-turnos y el panel admin apenas
-- se desplegara.
--
-- Arreglo: el mismo patrón que ya usa has_business_role() — mover el lado
-- que cierra el ciclo a una función SECURITY DEFINER, que corre con
-- privilegios del dueño de la función y por lo tanto no vuelve a evaluar
-- RLS de bookings al consultarla internamente.
create or replace function public.business_owns_customer_booking(p_customer_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from bookings bk
    where bk.customer_id = p_customer_id
      and has_business_role(bk.business_id, array['owner','admin','professional']::membership_role[])
  );
$$;

revoke all on function public.business_owns_customer_booking(uuid) from public;
grant execute on function public.business_owns_customer_booking(uuid) to authenticated;

drop policy if exists "negocio ve clientes de sus propias reservas" on customers;
create policy "negocio ve clientes de sus propias reservas" on customers for select
  using (public.business_owns_customer_booking(customers.id));
