import type { APIRoute } from 'astro';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';
import { getOwnProfessionalProfile } from '../../../../../../lib/booking-access';
import { queueNotification } from '../../../../../../lib/notifications';
import { fechaLarga } from '../../../../../../lib/fechas';
import { volverAlPanel } from '../../../../../../lib/panel';

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const bookingId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business) return new Response('Negocio no encontrado', { status: 404 });
  const isAdmin = hasRole(membership, ['owner', 'admin']);

  const { data: booking } = await supabase
    .from('bookings')
    .select('id, professional_id, status, starts_at, service_name_snapshot, customer_email_snapshot')
    .eq('id', bookingId)
    .eq('business_id', business.id)
    .maybeSingle();
  if (!booking) return new Response('Turno no encontrado', { status: 404 });

  if (!isAdmin) {
    // Un profesional sin autonomía no puede cancelar un turno ajeno ni
    // propio desde su panel — docs/MVP-PHASES.md Fase 6. RLS por sí sola
    // permitiría el UPDATE (role=professional alcanza), así que el chequeo
    // real vive acá, a nivel de aplicación.
    const own = await getOwnProfessionalProfile(supabase, business.id, user.id);
    if (!own || own.id !== booking.professional_id || !own.has_autonomy) {
      return new Response('No autorizado', { status: 403 });
    }
  }

  if (booking.status !== 'confirmada') {
    return volverAlPanel(context, slug, 'agenda', { error: 'Ese turno ya no está confirmado' });
  }

  const { error } = await supabase.from('bookings').update({ status: 'cancelada', cancelled_at: new Date().toISOString() }).eq('id', bookingId);
  if (error) return volverAlPanel(context, slug, 'agenda', { error: error.message });

  // La cancelación siempre dispara el email al cliente, sin importar quién la inició.
  await queueNotification({
    businessId: business.id,
    bookingId: booking.id,
    recipient: booking.customer_email_snapshot ?? '',
    templateKey: 'turno_cancelado',
    subject: `Cancelamos tu turno de ${booking.service_name_snapshot}`,
    body: `Tu turno del ${fechaLarga(booking.starts_at, business.timezone)} quedó cancelado por el negocio.`,
  });

  return volverAlPanel(context, slug, 'agenda');
};
