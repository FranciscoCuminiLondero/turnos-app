import type { APIRoute } from 'astro';
import { sendMail } from '../../../../lib/mail';

export const POST: APIRoute = async (context) => {
  const token = context.params.token!;
  const { supabase } = context.locals;

  const { data, error } = await supabase
    .rpc('cancel_booking_by_token', { p_token: token })
    .single<{ booking_id: string; service_name: string; starts_at: string; customer_email: string | null }>();

  if (error || !data) {
    return context.redirect(`/mis-turnos/cancelar/${token}?error=${encodeURIComponent(error?.message ?? 'No se pudo cancelar')}`);
  }

  await sendMail({
    to: data.customer_email ?? '',
    subject: `Cancelamos tu turno de ${data.service_name}`,
    body: `Tu turno del ${new Date(data.starts_at).toLocaleString('es-AR')} quedó cancelado.`,
  });

  return context.redirect(`/mis-turnos/cancelar/${token}?confirmado=1`);
};
