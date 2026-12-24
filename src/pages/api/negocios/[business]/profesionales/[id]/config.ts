import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';

const schema = z.object({
  display_name: z.string().min(2, 'Ingresá el nombre a mostrar'),
  has_autonomy: z.coerce.boolean(),
  min_advance_hours: z.coerce.number().int().min(0),
  max_advance_days: z.coerce.number().int().min(1),
  cancellation_window_hours: z.coerce.number().int().min(0),
});

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const professionalId = context.params.id!;
  const backTo = `/admin/${slug}#profesionales`;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No autorizado', { status: 403 });
  }

  const form = await context.request.formData();
  const parsed = schema.safeParse({
    display_name: form.get('display_name'),
    has_autonomy: form.get('has_autonomy') === 'on',
    min_advance_hours: form.get('min_advance_hours'),
    max_advance_days: form.get('max_advance_days'),
    cancellation_window_hours: form.get('cancellation_window_hours'),
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(message)}#profesionales`);
  }

  // professional_profiles no guarda business_id directo: confirmamos que el
  // profesional pertenece a este negocio antes de tocar nada (RLS igual lo
  // exige, esto es solo para devolver un 404 prolijo en vez de un error de RLS).
  const { data: prof } = await supabase
    .from('professional_profiles')
    .select('id, business_membership_id, business_memberships!inner(business_id)')
    .eq('id', professionalId)
    .eq('business_memberships.business_id', business.id)
    .maybeSingle();

  if (!prof) return new Response('Profesional no encontrado', { status: 404 });

  const { error } = await supabase.from('professional_profiles').update(parsed.data).eq('id', professionalId);

  if (error) {
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(error.message)}#profesionales`);
  }

  return context.redirect(backTo);
};
