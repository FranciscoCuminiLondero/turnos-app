import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseServerClient } from '../../../lib/supabase/server';

const schema = z.object({
  email: z.string().email('Ingresá un email válido'),
  password: z.string().min(1, 'Ingresá tu contraseña'),
  next: z.string().optional(),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const parsed = schema.safeParse({
    email: form.get('email'),
    password: form.get('password'),
    next: form.get('next') ?? undefined,
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/login?error=${encodeURIComponent(message)}`);
  }

  const { email, password, next } = parsed.data;
  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Nunca distinguir "no existe" de "contraseña incorrecta": evita enumeración de usuarios.
    return context.redirect(`/login?error=${encodeURIComponent('Email o contraseña incorrectos')}`);
  }

  return context.redirect(next && next.startsWith('/') ? next : '/');
};
