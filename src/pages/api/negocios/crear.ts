import type { APIRoute } from 'astro';
import { z } from 'zod';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const schema = z.object({
  name: z.string().trim().min(2, 'Ingresá el nombre del negocio').max(80),
  category_id: z.string().uuid('Elegí una categoría'),
  address: z.string().trim().min(3, 'Ingresá la dirección del negocio').max(160),
  city: z.string().trim().max(80).optional(),
  latitude: z.coerce.number({ message: 'Marcá la ubicación en el mapa' }).min(-90).max(90),
  longitude: z.coerce.number({ message: 'Marcá la ubicación en el mapa' }).min(-180).max(180),
  description: z.string().trim().max(500).optional(),
  terms: z.literal('on', { message: 'Tenés que aceptar los términos y condiciones' }),
});

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) return context.redirect('/login?next=/negocios/crear');

  const form = await context.request.formData();
  const campo = (k: string) => {
    const v = form.get(k);
    return typeof v === 'string' && v !== '' ? v : undefined;
  };
  const parsed = schema.safeParse({
    name: campo('name'),
    category_id: campo('category_id'),
    address: campo('address'),
    city: campo('city'),
    latitude: campo('latitude'),
    longitude: campo('longitude'),
    description: campo('description'),
    terms: campo('terms'),
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/negocios/crear?error=${encodeURIComponent(message)}`);
  }

  const d = parsed.data;
  const base = slugify(d.name) || 'negocio';
  const supabase = context.locals.supabase;

  // Si el slug ya existe o es una ruta reservada de la app, se reintenta
  // con sufijo: "barberia-centro", "barberia-centro-2", ...
  for (let intento = 1; intento <= 5; intento++) {
    const slug = intento === 1 ? base : `${base}-${intento}`;
    const { data, error } = await supabase
      .rpc('create_business', {
        p_name: d.name,
        p_slug: slug,
        p_terms_accepted: true,
        p_category_id: d.category_id,
        p_address: d.address,
        p_latitude: d.latitude,
        p_longitude: d.longitude,
        p_city: d.city ?? 'Rosario',
        p_description: d.description ?? null,
      })
      .single<{ id: string; slug: string }>();

    if (!error) return context.redirect(`/negocios/enviado?negocio=${encodeURIComponent(data.slug)}`);
    if (error.code !== '23505') {
      return context.redirect(`/negocios/crear?error=${encodeURIComponent(error.message)}`);
    }
  }

  return context.redirect(`/negocios/crear?error=${encodeURIComponent('Ya hay negocios con un nombre muy parecido, probá con otro')}`);
};
