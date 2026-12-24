import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../lib/business';
import { volverAlPanel } from '../../../../../lib/panel';

const schema = z.object({
  name: z.string().min(2, 'Ingresá el nombre del servicio'),
  description: z.string().optional(),
  duration_minutes: z.coerce.number().int().positive('La duración tiene que ser mayor a 0'),
  buffer_minutes: z.coerce.number().int().min(0).default(0),
  price_amount: z.union([z.coerce.number().nonnegative(), z.nan()]).optional(),
});

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No autorizado', { status: 403 });
  }

  const form = await context.request.formData();
  const priceRaw = form.get('price_amount');
  const parsed = schema.safeParse({
    name: form.get('name'),
    description: form.get('description') ?? undefined,
    duration_minutes: form.get('duration_minutes'),
    buffer_minutes: form.get('buffer_minutes') ?? 0,
    price_amount: priceRaw && priceRaw !== '' ? priceRaw : NaN,
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return volverAlPanel(context, slug, 'servicios', { error: message });
  }

  const { name, description, duration_minutes, buffer_minutes, price_amount } = parsed.data;
  const hasPrice = price_amount !== undefined && !Number.isNaN(price_amount);

  const { error } = await supabase.from('services').insert({
    business_id: business.id,
    name,
    description: description || null,
    duration_minutes,
    buffer_minutes,
    price_amount: hasPrice ? price_amount : null,
    price_currency: hasPrice ? 'ARS' : null,
  });

  if (error) {
    return volverAlPanel(context, slug, 'servicios', { error: error.message });
  }

  return volverAlPanel(context, slug, 'servicios');
};
