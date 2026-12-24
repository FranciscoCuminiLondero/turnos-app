import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';
import { getProfessionalForAvailability, canManageAvailability } from '../../../../../../lib/availability-access';
import { fechaCorta } from '../../../../../../lib/fechas';

const schema = z.object({
  professional_id: z.string().uuid().optional(), // vacío = bloqueo de todo el negocio
  starts_at: z.string().min(1, 'Ingresá cuándo empieza el bloqueo'),
  ends_at: z.string().min(1, 'Ingresá cuándo termina el bloqueo'),
  reason: z.string().optional(),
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
  const professionalIdRaw = form.get('professional_id');
  const parsed = schema.safeParse({
    professional_id: professionalIdRaw && professionalIdRaw !== '' ? professionalIdRaw : undefined,
    starts_at: form.get('starts_at'),
    ends_at: form.get('ends_at'),
    reason: form.get('reason') ?? undefined,
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(message)}#profesionales`);
  }

  const { professional_id, starts_at, ends_at, reason } = parsed.data;

  const startsAt = new Date(starts_at);
  const endsAt = new Date(ends_at);
  if (!(endsAt > startsAt)) {
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent('El fin del bloqueo tiene que ser después del inicio')}#profesionales`);
  }

  // Un bloqueo de todo el negocio (professional_id null) solo lo puede crear
  // un admin/owner. Uno puntual de un profesional lo puede crear ese mismo
  // profesional si tiene autonomía, o un admin/owner.
  if (!professional_id) {
    if (!isAdmin) return new Response('No autorizado', { status: 403 });
  } else {
    const professional = await getProfessionalForAvailability(supabase, business.id, professional_id);
    if (!canManageAvailability(professional, user.id, isAdmin)) {
      return new Response('No autorizado', { status: 403 });
    }
  }

  // Decisión #5 (docs/MVP-OPEN-DECISIONS.md): un bloqueo se rechaza si
  // colisiona con turnos confirmados existentes, listando el conflicto.
  let conflictQuery = supabase
    .from('bookings')
    .select('id, starts_at, ends_at, service_name_snapshot, professional_id')
    .eq('business_id', business.id)
    .eq('status', 'confirmada')
    .lt('starts_at', endsAt.toISOString())
    .gt('ends_at', startsAt.toISOString());

  if (professional_id) {
    conflictQuery = conflictQuery.eq('professional_id', professional_id);
  }

  const { data: conflicts } = await conflictQuery;

  if (conflicts && conflicts.length > 0) {
    const detalle = conflicts
      .map((c) => `${c.service_name_snapshot ?? 'turno'} el ${fechaCorta(c.starts_at, business.timezone)}`)
      .join('; ');
    return context.redirect(
      `/admin/${slug}?error=${encodeURIComponent(`No se puede bloquear: hay turnos confirmados en esa franja (${detalle})`)}#profesionales`
    );
  }

  const { error } = await supabase.from('availability_exceptions').insert({
    business_id: business.id,
    professional_id: professional_id ?? null,
    starts_at: startsAt.toISOString(),
    ends_at: endsAt.toISOString(),
    type: 'bloqueo',
    reason: reason || null,
    created_by: user.id,
  });

  if (error) {
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(error.message)}#profesionales`);
  }

  return context.redirect(backTo);
};
