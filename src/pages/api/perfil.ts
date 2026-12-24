import type { APIRoute } from 'astro';
import { z } from 'zod';

// Guarda nombre y teléfono del usuario: en profiles (nombre que ve la app)
// y en customers (lo que se precarga al reservar y ve el negocio).
const Datos = z.object({
  full_name: z.string().trim().min(2, 'El nombre es muy corto').max(80),
  phone: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+\d\s()-]*$/, 'El teléfono solo puede tener números, espacios y + ( ) -')
    .optional()
    .transform((v) => (v ? v : null)),
});

export const POST: APIRoute = async (context) => {
  const { supabase, user } = context.locals;
  if (!user) return context.redirect('/login?next=/perfil');

  const form = await context.request.formData();
  const parsed = Datos.safeParse({ full_name: form.get('full_name'), phone: form.get('phone') ?? undefined });
  if (!parsed.success) {
    return context.redirect('/perfil?error=' + encodeURIComponent(parsed.error.issues[0]?.message ?? 'Datos inválidos'));
  }
  const { full_name, phone } = parsed.data;

  const { error: errPerfil } = await supabase.from('profiles').update({ full_name }).eq('id', user.id);
  if (errPerfil) return context.redirect('/perfil?error=' + encodeURIComponent('No se pudieron guardar los datos'));

  const { data: customer } = await supabase.from('customers').select('id').eq('user_id', user.id).maybeSingle();
  const { error: errCliente } = customer
    ? await supabase.from('customers').update({ full_name, phone }).eq('id', customer.id)
    : await supabase.from('customers').insert({ user_id: user.id, full_name, phone, email: user.email });
  if (errCliente) return context.redirect('/perfil?error=' + encodeURIComponent('No se pudieron guardar los datos'));

  return context.redirect('/perfil?ok=' + encodeURIComponent('Datos guardados'));
};
