import { createSupabaseAdminClient } from './supabase/server';
import { sendMail } from './mail';

// Fase 7 (docs/MVP-PHASES.md): una caída del proveedor de email nunca debe
// impedir crear o cancelar un turno. Por eso encolar una notificación nunca
// lanza hacia quien llama: el booking/cancelación ya se confirmó en su
// propia transacción antes de que se llegue acá, y lo único que puede pasar
// es que el email quede "pending"/"failed" para que lo reintente el cron.

export const MAX_ATTEMPTS = 5;

export type NotificationTemplateKey =
  | 'turno_confirmado'
  | 'turno_cancelado'
  | 'invitacion'
  // Fase 24: avisos al negocio
  | 'negocio_turno_nuevo'
  | 'negocio_turno_cancelado'
  | 'negocio_aprobado'
  | 'negocio_rechazado';

interface QueueParams {
  businessId: string | null;
  bookingId: string | null;
  recipient: string;
  templateKey: NotificationTemplateKey;
  subject: string;
  body: string;
}

/** Encola una notificación y hace un intento inmediato de mejor esfuerzo. Nunca lanza. */
export async function queueNotification(params: QueueParams): Promise<string | null> {
  if (!params.recipient) {
    console.warn('[notifications] sin destinatario, no se encola', params.templateKey);
    return null;
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from('notifications')
      .insert({
        business_id: params.businessId,
        booking_id: params.bookingId,
        recipient: params.recipient,
        template_key: params.templateKey,
        subject: params.subject,
        body: params.body,
        status: 'pending',
      })
      .select('id')
      .single();

    if (error || !data) {
      console.error('[notifications] no se pudo encolar', error);
      return null;
    }

    // Intento inmediato de mejor esfuerzo: si falla (Resend caído, red, etc.)
    // la fila queda pending/failed y el cron la retoma — ver /api/cron/notificaciones.
    try {
      await deliverNotification(data.id);
    } catch (err) {
      console.error('[notifications] intento inmediato falló, queda para el cron', err);
    }

    return data.id as string;
  } catch (err) {
    console.error('[notifications] fallo inesperado encolando notificación', err);
    return null;
  }
}

/** Intenta enviar una notificación puntual y actualiza su estado. Puede lanzar (el llamador decide si reintenta). */
export async function deliverNotification(notificationId: string) {
  const admin = createSupabaseAdminClient();

  const { data: notification } = await admin
    .from('notifications')
    .select('id, recipient, subject, body, status, attempt_count')
    .eq('id', notificationId)
    .maybeSingle();

  if (!notification || notification.status === 'sent') return;

  try {
    await sendMail({ to: notification.recipient, subject: notification.subject, body: notification.body });
    await admin
      .from('notifications')
      .update({ status: 'sent', sent_at: new Date().toISOString(), attempt_count: notification.attempt_count + 1 })
      .eq('id', notificationId);
  } catch (err) {
    await admin
      .from('notifications')
      .update({ status: 'failed', attempt_count: notification.attempt_count + 1 })
      .eq('id', notificationId);
    throw err;
  }
}

/** Reintenta las notificaciones pendientes/fallidas que no agotaron sus intentos. Lo llama el cron de Vercel. */
export async function processPendingNotifications(limit = 25) {
  const admin = createSupabaseAdminClient();
  const { data: pending } = await admin
    .from('notifications')
    .select('id')
    .in('status', ['pending', 'failed'])
    .lt('attempt_count', MAX_ATTEMPTS)
    .order('created_at', { ascending: true })
    .limit(limit);

  let sent = 0;
  let failed = 0;
  for (const n of pending ?? []) {
    try {
      await deliverNotification(n.id as string);
      sent++;
    } catch {
      failed++;
    }
  }

  return { processed: (pending ?? []).length, sent, failed };
}
