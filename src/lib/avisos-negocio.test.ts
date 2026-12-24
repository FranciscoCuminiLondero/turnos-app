import { beforeEach, describe, expect, it, vi } from 'vitest';

// Negocio de prueba: dueña (con perfil de profesional), un admin y dos profesionales.
const membresias = [
  { user_id: 'duena', role: 'owner', professional_profiles: { id: 'p-duena' } },
  { user_id: 'admin', role: 'admin', professional_profiles: null },
  { user_id: 'martin', role: 'professional', professional_profiles: { id: 'p-martin' } },
  { user_id: 'ana', role: 'professional', professional_profiles: { id: 'p-ana' } },
];
const emails: Record<string, string> = { duena: 'duena@x.com', admin: 'admin@x.com', martin: 'martin@x.com', ana: 'ana@x.com' };

const encolados: { recipient: string; templateKey: string }[] = [];

vi.mock('./supabase/server', () => ({
  createSupabaseAdminClient: () => {
    const q: any = {
      select: () => q,
      eq: () => q,
      then: (res: any) => Promise.resolve({ data: membresias }).then(res),
    };
    return {
      from: () => q,
      auth: { admin: { getUserById: async (id: string) => ({ data: { user: { email: emails[id] } } }) } },
    };
  },
}));

vi.mock('./notifications', () => ({
  queueNotification: async (p: { recipient: string; templateKey: string }) => {
    encolados.push({ recipient: p.recipient, templateKey: p.templateKey });
    return 'id';
  },
}));

const { avisarAlNegocio } = await import('./avisos-negocio');

describe('avisarAlNegocio', () => {
  beforeEach(() => {
    encolados.length = 0;
  });

  it('turno nuevo: owner, admin y el profesional del turno (no los demás)', async () => {
    await avisarAlNegocio({ businessId: 'b', professionalId: 'p-martin', templateKey: 'negocio_turno_nuevo', subject: 's', body: 'b' });
    expect(encolados.map((e) => e.recipient).sort()).toEqual(['admin@x.com', 'duena@x.com', 'martin@x.com']);
  });

  it('si el turno es de la dueña, no se le manda dos veces', async () => {
    await avisarAlNegocio({ businessId: 'b', professionalId: 'p-duena', templateKey: 'negocio_turno_nuevo', subject: 's', body: 'b' });
    expect(encolados.map((e) => e.recipient).sort()).toEqual(['admin@x.com', 'duena@x.com']);
  });

  it('aprobación: solo dueños', async () => {
    await avisarAlNegocio({ businessId: 'b', soloDuenos: true, templateKey: 'negocio_aprobado', subject: 's', body: 'b' });
    expect(encolados.map((e) => e.recipient)).toEqual(['duena@x.com']);
  });
});
