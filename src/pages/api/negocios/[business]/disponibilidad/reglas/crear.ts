import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';
import { getProfessionalForAvailability, canManageAvailability } from '../../../../../../lib/availability-access';

const schema = z.object({
  professional_id: z.string().uuid(),
  weekday: z.coerce.number().int().min(0).max(6),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, 'Hora inválida'),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, 'Hora inválida'),
});

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const backTo = `/admin/${slug}#profesionales`;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business) return new Response('Negocio no encontrado', { status: 404 });
  const isAdmin = hasRole(membership, ['owner', 'admin']);

  const form = await context.request.formData();
  const parsed = schema.safeParse({
    professional_id: form.get('professional_id'),
    weekday: form.get('weekday'),
    start_time: form.get('start_time'),
    end_time: form.get('end_time'),
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(message)}#profesionales`);
  }

  if (parsed.data.end_time <= parsed.data.start_time) {
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent('El horario de cierre tiene que ser después del de apertura')}#profesionales`);
  }

  const professional = await getProfessionalForAvailability(supabase, business.id, parsed.data.professional_id);
  if (!canManageAvailability(professional, user.id, isAdmin)) {
    return new Response('No autorizado', { status: 403 });
  }

  const { error } = await supabase.from('availability_rules').insert({
    professional_id: parsed.data.professional_id,
    weekday: parsed.data.weekday,
    start_time: parsed.data.start_time,
    end_time: parsed.data.end_time,
  });

  if (error) {
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(error.message)}#profesionales`);
  }

  return context.redirect(backTo);
};
