import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../lib/business';
import { volverAlPanel } from '../../../../lib/panel';

// Fase 21 — "Mi negocio": datos públicos del negocio y su portada.
// El slug no cambia aunque cambie el nombre, para no romper enlaces ya
// compartidos. La portada se sube con la sesión del usuario: las policies
// de storage (migración 0020) solo dejan escribir a owner/admin en la
// carpeta {business_id}/.

const MAX_BYTES = 4 * 1024 * 1024; // límite de cuerpo de Vercel: ~4,5 MB
const TIPOS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

const schema = z.object({
  name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  description: z.string().trim().max(500).optional(),
  category_id: z.string().uuid('Elegí un rubro'),
  address: z.string().trim().min(3, 'Ingresá la dirección').max(160),
  latitude: z.coerce.number({ message: 'Marcá la ubicación en el mapa' }).min(-90).max(90),
  longitude: z.coerce.number({ message: 'Marcá la ubicación en el mapa' }).min(-180).max(180),
  contact_phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+\d\s()-]*$/, 'El teléfono solo puede tener números, espacios y + ( ) -')
    .optional(),
  contact_email: z.string().trim().email('Email de contacto inválido').max(120).optional(),
});

export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}/negocio`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No tenés permiso para editar este negocio', { status: 403 });
  }

  const form = await context.request.formData();
  const campo = (k: string) => {
    const v = form.get(k);
    return typeof v === 'string' && v.trim() !== '' ? v : undefined;
  };

  const parsed = schema.safeParse({
    name: campo('name'),
    description: campo('description'),
    category_id: campo('category_id'),
    address: campo('address'),
    latitude: campo('latitude'),
    longitude: campo('longitude'),
    contact_phone: campo('contact_phone'),
    contact_email: campo('contact_email'),
  });
  if (!parsed.success) {
    return volverAlPanel(context, slug, 'negocio', { error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
  }
  const d = parsed.data;

  // Portada (opcional)
  let cover_image_url: string | null | undefined = undefined; // undefined = no cambia
  const archivo = form.get('portada');
  const quitar = form.get('quitar_portada') === 'on';

  if (archivo instanceof File && archivo.size > 0) {
    const ext = TIPOS[archivo.type];
    if (!ext) return volverAlPanel(context, slug, 'negocio', { error: 'La portada tiene que ser JPG, PNG o WebP' });
    if (archivo.size > MAX_BYTES) return volverAlPanel(context, slug, 'negocio', { error: 'La portada pesa más de 4 MB' });

    const ruta = `${business.id}/portada-${Date.now()}.${ext}`;
    const { error: errSubida } = await supabase.storage
      .from('portadas')
      .upload(ruta, archivo, { contentType: archivo.type, cacheControl: '31536000', upsert: false });
    if (errSubida) return volverAlPanel(context, slug, 'negocio', { error: 'No se pudo subir la portada' });
    cover_image_url = supabase.storage.from('portadas').getPublicUrl(ruta).data.publicUrl;
  } else if (quitar) {
    cover_image_url = null;
  }

  const { error } = await supabase
    .from('businesses')
    .update({
      name: d.name,
      description: d.description ?? null,
      category_id: d.category_id,
      address: d.address,
      latitude: d.latitude,
      longitude: d.longitude,
      contact_phone: d.contact_phone ?? null,
      contact_email: d.contact_email ?? null,
      ...(cover_image_url !== undefined ? { cover_image_url } : {}),
    })
    .eq('id', business.id);

  if (error) return volverAlPanel(context, slug, 'negocio', { error: 'No se pudieron guardar los cambios' });

  // Si se reemplazó o quitó una portada nuestra, se borra el archivo viejo.
  const anterior: string | null = business.cover_image_url;
  const marca = '/storage/v1/object/public/portadas/';
  if (cover_image_url !== undefined && anterior && anterior.includes(marca)) {
    const rutaVieja = decodeURIComponent(anterior.split(marca)[1].split('?')[0]);
    await supabase.storage.from('portadas').remove([rutaVieja]);
  }

  return volverAlPanel(context, slug, 'negocio', { ok: 'Cambios guardados' });
};
