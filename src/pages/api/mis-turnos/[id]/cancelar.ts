import type { APIRoute } from 'astro';
import { queueNotification } from '../../../../lib/notifications';

export const POST: APIRoute = async (context) => {
  const bookingId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect('/login?next=/mis-turnos');

  // "cliente ve sus propias reservas" / "cliente cancela su propia reserva"
  // (RLS) ya garantizan que solo puede tocar las suyas; acá solo validamos
  // la ventana de cancelación del profesional antes de intentar el update.
  const { data: booking } = await supabase
    .from('bookings')
    .select('id, business_id, status, starts_at, service_name_snapshot, customer_email_snapshot, professional_id, professional_profiles(cancellation_window_hours)')
    .eq('id', bookingId)
    .maybeSingle();

  if (!booking) return context.redirect('/mis-turnos?error=' + encodeURIComponent('Turno no encontrado'));
  if (booking.status !== 'confirmada') {
    return context.redirect('/mis-turnos?error=' + encodeURIComponent('Ese turno ya no está activo'));
  }

  const windowHours = (booking.professional_profiles as unknown as { cancellation_window_hours: number } | null)?.cancellation_window_hours ?? 0;
  const limite = new Date(Date.now() + windowHours * 60 * 60 * 1000);
  if (new Date(booking.starts_at) < limite) {
    return context.redirect('/mis-turnos?error=' + encodeURIComponent('Ya pasó el plazo para cancelar este turno'));
  }

  const { error } = await supabase.from('bookings').update({ status: 'cancelada', cancelled_at: new Date().toISOString() }).eq('id', bookingId);
  if (error) return context.redirect('/mis-turnos?error=' + encodeURIComponent(error.message));

  await queueNotification({
    businessId: booking.business_id,
    bookingId: booking.id,
    recipient: booking.customer_email_snapshot ?? user.email ?? '',
    templateKey: 'turno_cancelado',
    subject: `Cancelamos tu turno de ${booking.service_name_snapshot}`,
    body: `Tu turno del ${new Date(booking.starts_at).toLocaleString('es-AR')} quedó cancelado.`,
  });

  return context.redirect('/mis-turnos?ok=' + encodeURIComponent('Turno cancelado'));
};
