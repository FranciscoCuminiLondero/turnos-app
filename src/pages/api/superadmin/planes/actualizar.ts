import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../../../../lib/supabase/server';

const schema = z.object({
  code: z.string().min(1),
  name: z.string().min(2),
  max_professionals: z.coerce.number().int().min(1),
  price_amount: z.coerce.number().min(0),
  status: z.enum(['active', 'archived']),
});

export const POST: APIRoute = async (context) => {
  const { profile } = context.locals;
  if (!profile?.is_super_admin) return new Response('No autorizado', { status: 403 });

  const form = await context.request.formData();
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    return context.redirect(`/superadmin/planes?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? 'Datos inválidos')}`);
  }

  const { code, ...rest } = parsed.data;
  const admin = createSupabaseAdminClient();
  await admin.from('plans').update(rest).eq('code', code);

  return context.redirect('/superadmin/planes');
};
