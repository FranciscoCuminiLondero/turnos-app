// Fase 24 — Avisos al negocio. Encola un email para los owner/admin
// activos del negocio y, si se indica, para el profesional del turno.
// Usa la misma cola que los avisos al cliente (src/lib/notifications.ts):
// nunca lanza, así un problema con los emails no rompe la reserva.
import { createSupabaseAdminClient } from './supabase/server';
import { queueNotification, type NotificationTemplateKey } from './notifications';

interface Aviso {
  businessId: string;
  bookingId?: string | null;
  /** professional_profiles.id del turno: su dueño también recibe el aviso. */
  professionalId?: string | null;
  /** Solo owner (ej. aprobación del negocio); por defecto owner + admin. */
  soloDuenos?: boolean;
  templateKey: NotificationTemplateKey;
  subject: string;
  body: string;
}

export async function avisarAlNegocio(aviso: Aviso): Promise<void> {
  try {
    const admin = createSupabaseAdminClient();
    const roles = aviso.soloDuenos ? ['owner'] : ['owner', 'admin'];

    const { data: membresias } = await admin
      .from('business_memberships')
      .select('user_id, role, professional_profiles(id)')
      .eq('business_id', aviso.businessId)
      .eq('status', 'active');

    const usuarios = new Set<string>();
    for (const m of membresias ?? []) {
      const perfil = m.professional_profiles as unknown as { id: string } | { id: string }[] | null;
      const idsPerfil = Array.isArray(perfil) ? perfil.map((p) => p.id) : perfil ? [perfil.id] : [];
      if (roles.includes(m.role) || (aviso.professionalId && idsPerfil.includes(aviso.professionalId))) {
        usuarios.add(m.user_id);
      }
    }

    const emails = new Set<string>();
    for (const id of usuarios) {
      const { data } = await admin.auth.admin.getUserById(id);
      if (data?.user?.email) emails.add(data.user.email);
    }

    for (const recipient of emails) {
      await queueNotification({
        businessId: aviso.businessId,
        bookingId: aviso.bookingId ?? null,
        recipient,
        templateKey: aviso.templateKey,
        subject: aviso.subject,
        body: aviso.body,
      });
    }
  } catch (err) {
    console.error('[avisos-negocio] no se pudo avisar al negocio', err);
  }
}
