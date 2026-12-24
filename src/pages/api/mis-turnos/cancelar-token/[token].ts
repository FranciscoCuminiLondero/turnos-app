import type { APIRoute } from 'astro';
import { queueNotification } from '../../../../lib/notifications';
import { fechaLarga } from '../../../../lib/fechas';
import { avisarAlNegocio } from '../../../../lib/avisos-negocio';
import { createSupabaseAdminClient } from '../../../../lib/supabase/server';

export const POST: APIRoute = async (context) => {
  const token = context.params.token!;
  const { supabase } = context.locals;

  const { data, error } = await supabase
    .rpc('cancel_booking_by_token', { p_token: token })
    .single<{ booking_id: string; service_name: string; starts_at: string; customer_email: string | null }>();

  if (error || !data) {
    return context.redirect(`/mis-turnos/cancelar/${token}?error=${encodeURIComponent(error?.message ?? 'No se pudo cancelar')}`);
  }

  await queueNotification({
    businessId: null,
    bookingId: data.booking_id,
    recipient: data.customer_email ?? '',
    templateKey: 'turno_cancelado',
    subject: `Cancelamos tu turno de ${data.service_name}`,
    body: `Tu turno del ${fechaLarga(data.starts_at)} quedó cancelado.`,
  });

  // El RPC no devuelve negocio ni profesional: se buscan con el cliente admin
  // (el visitante no tiene sesión) solo para avisarle al negocio.
  const { data: turno } = await createSupabaseAdminClient()
    .from('bookings')
    .select('business_id, professional_id, customer_name_snapshot, businesses(timezone)')
    .eq('id', data.booking_id)
    .maybeSingle();
  if (turno) {
    const tzNegocio = (turno.businesses as unknown as { timezone: string } | null)?.timezone;
    await avisarAlNegocio({
      businessId: turno.business_id,
      bookingId: data.booking_id,
      professionalId: turno.professional_id,
      templateKey: 'negocio_turno_cancelado',
      subject: `Turno cancelado: ${turno.customer_name_snapshot ?? 'un cliente'} — ${fechaLarga(data.starts_at, tzNegocio)}`,
      body: `${turno.customer_name_snapshot ?? 'Un cliente'} canceló su turno de ${data.service_name} del ${fechaLarga(data.starts_at, tzNegocio)}. El horario quedó libre.`,
    });
  }

  return context.redirect(`/mis-turnos/cancelar/${token}?confirmado=1`);
};
