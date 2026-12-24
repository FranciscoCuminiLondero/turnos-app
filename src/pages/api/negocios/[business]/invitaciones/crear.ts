import type { APIRoute } from 'astro';
import { randomBytes, createHash } from 'node:crypto';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../lib/business';
import { queueNotification } from '../../../../../lib/notifications';
import { getProfessionalSeatUsage } from '../../../../../lib/plan-limits';

const schema = z.object({
  email: z.string().email('Ingresá un email válido'),
  role: z.enum(['admin', 'professional']),
});

const INVITATION_TTL_DAYS = 7;

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const backTo = `/admin/${slug}#profesionales`;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No autorizado', { status: 403 });
  }

  const form = await context.request.formData();
  const parsed = schema.safeParse({ email: form.get('email'), role: form.get('role') ?? 'professional' });
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(message)}#profesionales`);
  }

  const { email, role } = parsed.data;

  if (role === 'professional') {
    // BUSINESS-MODEL.md: "si se intenta agregar un profesional por encima
    // del límite del plan vigente, se impide la nueva alta" — cuentan
    // activos + invitaciones pendientes, para no sobrevender el límite.
    const seats = await getProfessionalSeatUsage(supabase, business.id);
    if (!seats.hasCapacity) {
      return context.redirect(
        `/admin/${slug}?error=${encodeURIComponent(`Llegaste al límite de profesionales de tu plan (${seats.planName}: ${seats.max}). Cambiá de plan para invitar a más gente.`)}#plan`
      );
    }
  }

  const token = randomBytes(24).toString('hex');
  const tokenHash = createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();

  const { error } = await supabase.from('invitations').insert({
    business_id: business.id,
    email,
    role,
    token_hash: tokenHash,
    expires_at: expiresAt,
    invited_by: user.id,
  });

  if (error) {
    return context.redirect(`/admin/${slug}?error=${encodeURIComponent(error.message)}#profesionales`);
  }

  const acceptUrl = new URL(`/invitaciones/aceptar/${token}`, context.url.origin).toString();
  await queueNotification({
    businessId: business.id,
    bookingId: null,
    recipient: email,
    templateKey: 'invitacion',
    subject: `Te invitaron a sumarte a ${business.name} en Tu Turno`,
    body: `Entrá a ${acceptUrl} para aceptar la invitación (vence en ${INVITATION_TTL_DAYS} días). Si no tenés cuenta todavía, registrate primero con este mismo email.`,
  });

  return context.redirect(backTo);
};
