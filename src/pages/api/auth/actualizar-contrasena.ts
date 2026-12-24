import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

const schema = z.object({ password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres') });

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const parsed = schema.safeParse({ password: form.get('password') });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/actualizar-contrasena?error=${encodeURIComponent(message)}`);
  }

  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);
  // Esta ruta solo funciona dentro de la sesión temporal que crea el link
  // de recuperación (ver recuperar.ts: redirectTo apunta acá).
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });

  if (error) {
    return context.redirect(`/actualizar-contrasena?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect('/login?ok=' + encodeURIComponent('Contraseña actualizada, iniciá sesión.'));
};
