import type { APIRoute } from 'astro';
import { createSupabaseAdminClient } from '../../../../lib/supabase/server';
import { getAvailableSlots, type AvailabilityRule, type AvailabilityException, type ExistingBooking } from '../../../../server/domain/availability';
import { toFakeUtc, fromFakeUtc } from '../../../../lib/timezone';

// Disponibilidad pública: service-role a propósito. No hay (ni debería
// haber) una policy de RLS que deje leer `bookings` a un anónimo, pero
// calcular qué horarios están libres es información que SÍ debe ser
// pública — por eso esta única ruta usa el cliente admin, documentado
// igual que en src/lib/supabase/server.ts.
function timeToMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export const GET: APIRoute = async ({ params, url }) => {
  const slug = params.slug!;
  const serviceId = url.searchParams.get('service');
  const professionalParam = url.searchParams.get('professional'); // id puntual, "cualquiera", o ausente
  const dateParam = url.searchParams.get('date'); // YYYY-MM-DD, hora local del negocio

  if (!serviceId || !dateParam || !/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    return new Response(JSON.stringify({ error: 'Faltan parámetros (service, date)' }), { status: 400 });
  }

  const supabase = createSupabaseAdminClient();

  const { data: business } = await supabase.from('businesses').select('id, timezone').eq('slug', slug).eq('status', 'active').maybeSingle();
  if (!business) return new Response(JSON.stringify({ error: 'Negocio no encontrado' }), { status: 404 });

  const { data: service } = await supabase
    .from('services')
    .select('id, duration_minutes, buffer_minutes')
    .eq('id', serviceId)
    .eq('business_id', business.id)
    .eq('is_active', true)
    .maybeSingle();
  if (!service) return new Response(JSON.stringify({ error: 'Servicio no encontrado' }), { status: 404 });

  let candidatesQuery = supabase
    .from('professional_profiles')
    .select('id, min_advance_hours, max_advance_days, business_membership_id, business_memberships!inner(business_id), professional_services!inner(service_id)')
    .eq('is_active', true)
    .eq('business_memberships.business_id', business.id)
    .eq('professional_services.service_id', serviceId);

  if (professionalParam && professionalParam !== 'cualquiera') {
    candidatesQuery = candidatesQuery.eq('id', professionalParam);
  }

  const { data: candidates } = await candidatesQuery;

  if (!candidates || candidates.length === 0) {
    return new Response(JSON.stringify({ slots: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
  }

  const candidateIds = candidates.map((c) => c.id);

  const [{ data: rulesRows }, { data: exceptionRows }, { data: bookingRows }] = await Promise.all([
    supabase.from('availability_rules').select('professional_id, weekday, start_time, end_time, is_active').in('professional_id', candidateIds),
    supabase
      .from('availability_exceptions')
      .select('professional_id, starts_at, ends_at, type')
      .eq('business_id', business.id)
      .eq('type', 'bloqueo'),
    supabase.from('bookings').select('professional_id, starts_at, ends_at').eq('business_id', business.id).eq('status', 'confirmada').in('professional_id', candidateIds),
  ]);

  const [y, m, d] = dateParam.split('-').map(Number);
  const rangeStart = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  const rangeEnd = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
  const nowFake = toFakeUtc(new Date(), business.timezone);

  const allRealSlots = new Set<string>();

  for (const candidate of candidates) {
    const rules: AvailabilityRule[] = (rulesRows ?? [])
      .filter((r) => r.professional_id === candidate.id)
      .map((r) => ({
        weekday: r.weekday,
        startMinutes: timeToMinutes(r.start_time),
        endMinutes: timeToMinutes(r.end_time),
        isActive: r.is_active,
      }));

    const exceptions: AvailabilityException[] = (exceptionRows ?? [])
      .filter((e) => e.professional_id === candidate.id || e.professional_id === null)
      .map((e) => ({
        professionalId: e.professional_id,
        type: e.type,
        startsAt: toFakeUtc(new Date(e.starts_at), business.timezone),
        endsAt: toFakeUtc(new Date(e.ends_at), business.timezone),
      }));

    const existingBookings: ExistingBooking[] = (bookingRows ?? [])
      .filter((b) => b.professional_id === candidate.id)
      .map((b) => ({
        startsAt: toFakeUtc(new Date(b.starts_at), business.timezone),
        endsAt: toFakeUtc(new Date(b.ends_at), business.timezone),
      }));

    const slots = getAvailableSlots({
      professionalId: candidate.id,
      rules,
      exceptions,
      existingBookings,
      serviceDurationMinutes: service.duration_minutes,
      bufferMinutes: service.buffer_minutes ?? 0,
      rangeStart,
      rangeEnd,
      minAdvanceHours: candidate.min_advance_hours,
      maxAdvanceDays: candidate.max_advance_days,
      now: nowFake,
    });

    for (const fakeSlot of slots) {
      allRealSlots.add(fromFakeUtc(fakeSlot, business.timezone).toISOString());
    }
  }

  const sorted = [...allRealSlots].sort();

  return new Response(JSON.stringify({ slots: sorted }), { status: 200, headers: { 'content-type': 'application/json' } });
};
