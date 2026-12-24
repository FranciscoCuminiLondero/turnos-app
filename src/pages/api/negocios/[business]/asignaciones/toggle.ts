import type { APIRoute } from 'astro';
import { z } from 'zod';
import { getBusinessContext, hasRole } from '../../../../../lib/business';
import { volverAlPanel } from '../../../../../lib/panel';

const schema = z.object({
  professional_id: z.string().uuid(),
  service_id: z.string().uuid(),
  assigned: z.enum(['true', 'false']),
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
  const parsed = schema.safeParse({
    professional_id: form.get('professional_id'),
    service_id: form.get('service_id'),
    assigned: form.get('assigned'),
  });

  if (!parsed.success) return new Response('Datos inválidos', { status: 400 });

  const { professional_id, service_id, assigned } = parsed.data;

  if (assigned === 'true') {
    await supabase.from('professional_services').delete().match({ professional_id, service_id });
  } else {
    await supabase.from('professional_services').insert({ professional_id, service_id });
  }

  return volverAlPanel(context, slug, 'servicios');
};
