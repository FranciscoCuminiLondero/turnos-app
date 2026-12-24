import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { checkRateLimit, getClientIp } from '../../../lib/rate-limit';
import { destinoSeguro } from '../../../lib/modo';

const schema = z.object({
  email: z.string().email('Ingresá un email válido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  full_name: z.string().min(2, 'Ingresá tu nombre'),
  next: z.string().optional(),
});

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const parsed = schema.safeParse({
    email: form.get('email'),
    password: form.get('password'),
    full_name: form.get('full_name'),
    next: form.get('next') ?? undefined,
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? 'Datos inválidos';
    return context.redirect(`/registro?error=${encodeURIComponent(message)}`);
  }

  const { email, password, full_name, next } = parsed.data;

  // Límite por IP: evita creación masiva de cuentas desde un mismo origen.
  const ip = getClientIp(context);
  const limit = await checkRateLimit(`registro:${ip}`, 5, 60 * 60);
  if (!limit.allowed) {
    return context.redirect(
      `/registro?error=${encodeURIComponent('Demasiados registros desde tu conexión. Probá de nuevo más tarde.')}`
    );
  }

  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);

  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name } },
  });

  if (error) {
    return context.redirect(`/registro?error=${encodeURIComponent(error.message)}`);
  }

  return context.redirect(destinoSeguro(next) ?? '/');
};
