import type { APIRoute } from 'astro';
import { z } from 'zod';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import { checkRateLimit, getClientIp } from '../../../lib/rate-limit';
import { destinoSeguro, panelPrincipal, salirDeModoCliente } from '../../../lib/modo';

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

  // Límite por IP+email combinados: protege cada cuenta de fuerza bruta sin
  // bloquear a todos los usuarios detrás de la misma IP (redes compartidas/NAT).
  const ip = getClientIp(context);
  const rateLimitKey = `login:${ip}:${email.toLowerCase()}`;
  const limit = await checkRateLimit(rateLimitKey, 5, 15 * 60);
  if (!limit.allowed) {
    return context.redirect(
      `/login?error=${encodeURIComponent('Demasiados intentos. Esperá unos minutos y volvé a intentar.')}`
    );
  }

  const supabase = createSupabaseServerClient(context.cookies, context.request.headers);

  const { data: sesion, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // Nunca distinguir "no existe" de "contraseña incorrecta": evita enumeración de usuarios.
    return context.redirect(`/login?error=${encodeURIComponent('Email o contraseña incorrectos')}`);
  }

  // Cada login arranca en el modo que le corresponde al usuario.
  salirDeModoCliente(context.cookies);

  // Si venía de algo puntual (ej. terminar una reserva), vuelve ahí.
  const destino = destinoSeguro(next);
  if (destino && destino !== '/') return context.redirect(destino);

  // Si es parte de un negocio, entra directo a la agenda de su panel.
  const panel = sesion.user ? await panelPrincipal(supabase, sesion.user.id) : null;
  return context.redirect(panel ?? '/');
};
