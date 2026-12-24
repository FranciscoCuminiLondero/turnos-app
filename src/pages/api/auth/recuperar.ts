import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

const schema = z.object({ email: z.string().email() });

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const parsed = schema.safeParse({ email: form.get('email') });

  // Mismo mensaje exista o no el email: evita enumeración de usuarios.
  const genericRedirect = () =>
    context.redirect(
      `/recuperar-contrasena?ok=${encodeURIComponent('Si el email existe, te enviamos instrucciones.')}`
    );

  if (!parsed.success) return genericRedirect();

  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);
  const redirectTo = new URL('/actualizar-contrasena', context.url.origin).toString();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo });

  return genericRedirect();
};
