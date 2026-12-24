import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const schema = z.object({
  name: z.string().min(2, 'Ingresá el nombre del negocio'),
  description: z.string().optional(),
  timezone: z.string().default('America/Argentina/Buenos_Aires'),
});

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) return context.redirect('/login?next=/negocios/crear');

  const form = await context.request.formData();
  const parsed = schema.safeParse({
    name: form.get('name'),
    description: form.get('description') ?? undefined,
    timezone: form.get('timezone') ?? undefined,
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/negocios/crear?error=${encodeURIComponent(message)}`);
  }

  const { name, description, timezone } = parsed.data;
  const slug = slugify(name);

  const supabase = context.locals.supabase;
  const { data, error } = await supabase
    .rpc('create_business', {
      p_name: name,
      p_slug: slug,
      p_description: description ?? null,
      p_timezone: timezone,
    })
    .single<{ id: string; slug: string }>();

  if (error) {
    const message = error.code === '23505' ? 'Ya existe un negocio con un nombre muy parecido, probá con otro' : error.message;
    return context.redirect(`/negocios/crear?error=${encodeURIComponent(message)}`);
  }

  return context.redirect(`/admin/${data.slug}`);
};
