import type { APIRoute } from 'astro';
import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { queueNotification } from '../../../../lib/notifications';
import { checkRateLimit, getClientIp } from '../../../../lib/rate-limit';
import { fechaLarga } from '../../../../lib/fechas';
import { avisarAlNegocio } from '../../../../lib/avisos-negocio';

const schema = z.object({
  service_id: z.string().uuid(),
  professional_id: z.string().uuid().nullable(),
  starts_at: z.string().min(1),
  customer_full_name: z.string().min(2, 'Ingresá tu nombre'),
  customer_phone: z.string().optional(),
});

export const POST: APIRoute = async (context) => {
  const slug = context.params.slug!;
  const { supabase, user } = context.locals;

  if (!user) {
    return new Response(JSON.stringify({ error: 'Necesitás iniciar sesión para reservar' }), { status: 401 });
  }

  // Límite por IP: evita que un script genere decenas de reservas en minutos
  // (el exclusion constraint evita el doble-booking, pero no el spam de turnos válidos).
  const ip = getClientIp(context);
  const limit = await checkRateLimit(`reservar:${ip}`, 10, 10 * 60);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: 'Demasiadas reservas desde tu conexión. Esperá unos minutos.' }),
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await context.request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Datos inválidos' }), { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' }), { status: 400 });
  }

  const { service_id, professional_id, starts_at, customer_full_name, customer_phone } = parsed.data;

  const token = randomBytes(24).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');

  const { data, error } = await supabase
    .rpc('create_booking', {
      p_business_slug: slug,
      p_service_id: service_id,
      p_professional_id: professional_id,
      p_starts_at: starts_at,
      p_customer_full_name: customer_full_name,
      p_customer_phone: customer_phone || null,
      p_cancellation_token_hash: tokenHash,
    })
    .single<{
      booking_id: string;
      professional_id: string;
      ticket_number: number;
      starts_at: string;
      ends_at: string;
      service_name: string;
      price_amount: number | null;
      price_currency: string | null;
    }>();

  if (error || !data) {
    return new Response(JSON.stringify({ error: error?.message ?? 'No se pudo confirmar la reserva' }), { status: 409 });
  }

  const cancelUrl = new URL(`/mis-turnos/cancelar/${token}`, context.url.origin).toString();

  const { data: negocio } = await supabase.from('businesses').select('id, timezone').eq('slug', slug).maybeSingle();

  // No bloquea la respuesta: si Resend falla, la reserva ya quedó confirmada
  // arriba y la notificación queda pendiente para que la reintente el cron.
  await queueNotification({
    businessId: negocio?.id ?? null,
    bookingId: data.booking_id,
    recipient: user.email ?? '',
    templateKey: 'turno_confirmado',
    subject: `Confirmamos tu turno — ficha N°${data.ticket_number}`,
    body: `Tu turno de ${data.service_name} quedó confirmado para el ${fechaLarga(data.starts_at, negocio?.timezone ?? undefined)}. Si necesitás cancelarlo: ${cancelUrl}`,
  });

  if (negocio?.id) {
    await avisarAlNegocio({
      businessId: negocio.id,
      bookingId: data.booking_id,
      professionalId: data.professional_id,
      templateKey: 'negocio_turno_nuevo',
      subject: `Nuevo turno: ${customer_full_name} — ${fechaLarga(data.starts_at, negocio.timezone ?? undefined)}`,
      body: `${customer_full_name} reservó ${data.service_name} para el ${fechaLarga(data.starts_at, negocio.timezone ?? undefined)}${customer_phone ? `. Teléfono: ${customer_phone}` : ''}. Lo ves en la agenda: ${new URL(`/admin/${slug}`, context.url.origin)}`,
    });
  }

  return new Response(JSON.stringify(data), { status: 200, headers: { 'content-type': 'application/json' } });
};
