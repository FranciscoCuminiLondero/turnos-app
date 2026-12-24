import type { APIRoute } from 'astro';
import { queueNotification } from '../../../../lib/notifications';
import { fechaLarga } from '../../../../lib/fechas';
import { avisarAlNegocio } from '../../../../lib/avisos-negocio';

export const POST: APIRoute = async (context) => {
  const bookingId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect('/login?next=/historial');

  // "cliente ve sus propias reservas" / "cliente cancela su propia reserva"
  // (RLS) ya garantizan que solo puede tocar las suyas; acá solo validamos
  // la ventana de cancelación del profesional antes de intentar el update.
  const { data: booking } = await supabase
    .from('bookings')
    .select('id, business_id, status, starts_at, service_name_snapshot, customer_email_snapshot, customer_name_snapshot, professional_id, professional_profiles(cancellation_window_hours), businesses(timezone)')
    .eq('id', bookingId)
    .maybeSingle();

  if (!booking) return context.redirect('/historial?error=' + encodeURIComponent('Turno no encontrado'));
  if (booking.status !== 'confirmada') {
    return context.redirect('/historial?error=' + encodeURIComponent('Ese turno ya no está activo'));
  }

  const windowHours = (booking.professional_profiles as unknown as { cancellation_window_hours: number } | null)?.cancellation_window_hours ?? 0;
  const limite = new Date(Date.now() + windowHours * 60 * 60 * 1000);
  if (new Date(booking.starts_at) < limite) {
    return context.redirect('/historial?error=' + encodeURIComponent('Ya pasó el plazo para cancelar este turno'));
  }

  const { error } = await supabase.from('bookings').update({ status: 'cancelada', cancelled_at: new Date().toISOString() }).eq('id', bookingId);
  if (error) return context.redirect('/historial?error=' + encodeURIComponent(error.message));

  await queueNotification({
    businessId: booking.business_id,
    bookingId: booking.id,
    recipient: booking.customer_email_snapshot ?? user.email ?? '',
    templateKey: 'turno_cancelado',
    subject: `Cancelamos tu turno de ${booking.service_name_snapshot}`,
    body: `Tu turno del ${fechaLarga(booking.starts_at, (booking.businesses as unknown as { timezone: string } | null)?.timezone)} quedó cancelado.`,
  });

  const tzNegocio = (booking.businesses as unknown as { timezone: string } | null)?.timezone;
  await avisarAlNegocio({
    businessId: booking.business_id,
    bookingId: booking.id,
    professionalId: booking.professional_id,
    templateKey: 'negocio_turno_cancelado',
    subject: `Turno cancelado: ${booking.customer_name_snapshot ?? 'un cliente'} — ${fechaLarga(booking.starts_at, tzNegocio)}`,
    body: `${booking.customer_name_snapshot ?? 'Un cliente'} canceló su turno de ${booking.service_name_snapshot} del ${fechaLarga(booking.starts_at, tzNegocio)}. El horario quedó libre.`,
  });

  return context.redirect('/historial?ok=' + encodeURIComponent('Turno cancelado'));
};
