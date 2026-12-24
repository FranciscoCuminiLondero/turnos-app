import type { APIRoute } from 'astro';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';
import { getOwnProfessionalProfile } from '../../../../../../lib/booking-access';

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const bookingId = context.params.id!;
  const backTo = (extra = '') => `/admin/${slug}${extra ? `?error=${encodeURIComponent(extra)}` : ''}#turnos`;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business) return new Response('Negocio no encontrado', { status: 404 });
  const isAdmin = hasRole(membership, ['owner', 'admin']);

  const { data: booking } = await supabase.from('bookings').select('id, professional_id, status').eq('id', bookingId).eq('business_id', business.id).maybeSingle();
  if (!booking) return new Response('Turno no encontrado', { status: 404 });

  if (!isAdmin) {
    // Marcar completado/ausente está siempre permitido para el profesional,
    // independiente de autonomía — pero solo sobre sus propios turnos.
    const own = await getOwnProfessionalProfile(supabase, business.id, user.id);
    if (!own || own.id !== booking.professional_id) {
      return new Response('No autorizado', { status: 403 });
    }
  }

  if (booking.status !== 'confirmada') {
    return context.redirect(backTo('Ese turno ya no está confirmado'));
  }

  await supabase.from('bookings').update({ status: 'completada' }).eq('id', bookingId);

  return context.redirect(backTo());
};
