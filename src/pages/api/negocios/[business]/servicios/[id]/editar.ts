import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../../lib/business';
import { volverAlPanel } from '../../../../../../lib/panel';

// Fase 22: editar un servicio existente. Los turnos ya reservados no
// cambian: guardan una copia del nombre, duración y precio del momento.
const schema = z.object({
  name: z.string().trim().min(2, 'Ingresá el nombre del servicio').max(80),
  description: z.string().trim().max(300).optional(),
  duration_minutes: z.coerce.number().int().positive('La duración tiene que ser mayor a 0').max(720),
  buffer_minutes: z.coerce.number().int().min(0).max(240).default(0),
  price_amount: z.union([z.coerce.number().nonnegative(), z.nan()]).optional(),
});

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const serviceId = context.params.id!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}/servicios`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No autorizado', { status: 403 });
  }

  const form = await context.request.formData();
  const priceRaw = form.get('price_amount');
  const parsed = schema.safeParse({
    name: form.get('name'),
    description: (form.get('description') as string) || undefined,
    duration_minutes: form.get('duration_minutes'),
    buffer_minutes: form.get('buffer_minutes') || 0,
    price_amount: priceRaw && priceRaw !== '' ? priceRaw : NaN,
  });
  if (!parsed.success) {
    return volverAlPanel(context, slug, 'servicios', { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
  }

  const { name, description, duration_minutes, buffer_minutes, price_amount } = parsed.data;
  const hasPrice = price_amount !== undefined && !Number.isNaN(price_amount);

  const { data, error } = await supabase
    .from('services')
    .update({
      name,
      description: description || null,
      duration_minutes,
      buffer_minutes,
      price_amount: hasPrice ? price_amount : null,
      price_currency: hasPrice ? 'ARS' : null,
    })
    .eq('id', serviceId)
    .eq('business_id', business.id)
    .select('id');

  if (error) return volverAlPanel(context, slug, 'servicios', { error: error.message });
  if (!data?.length) return volverAlPanel(context, slug, 'servicios', { error: 'Servicio no encontrado' });

  return volverAlPanel(context, slug, 'servicios', { ok: 'Servicio actualizado' });
};
