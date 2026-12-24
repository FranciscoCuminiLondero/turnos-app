import type { APIRoute } from 'astro';
import { getBusinessContext, hasRole } from '../../../../../lib/business';
import { createSupabaseAdminClient } from '../../../../../lib/supabase/server';
import { volverAlPanel } from '../../../../../lib/panel';

// Fase 8 (docs/MVP-PHASES.md): alta de la suscripción paga (preapproval de
// Mercado Pago). Solo el owner/admin del negocio puede iniciarla.
//
// Con MERCADOPAGO_ACCESS_TOKEN real, acá se llamaría a POST /preapproval de
// Mercado Pago y se redirigiría al init_point que devuelve para que el
// dueño complete el pago; el webhook (/api/webhooks/mercadopago) confirma
// la activación después. Mercado Pago está mockeado para esta etapa
// (decisión ya confirmada con Fran, igual que Resend) y la red de salida de
// este sandbox no llega a api.mercadopago.com de todos modos — en modo mock
// activamos la suscripción directamente para poder probar el resto del
// ciclo (downgrade, límites de plan) sin depender de un pago real.
export const POST: APIRoute = async (context) => {
  const slug = context.params.business!;
  const { supabase, user } = context.locals;
  if (!user) return context.redirect(`/login?next=/admin/${slug}`);

  const { business, membership } = await getBusinessContext(supabase, slug, user.id);
  if (!business || !hasRole(membership, ['owner', 'admin'])) {
    return new Response('No autorizado', { status: 403 });
  }

  const form = await context.request.formData();
  const planCode = String(form.get('plan_code') ?? 'profesional');

  const accessToken = import.meta.env.MERCADOPAGO_ACCESS_TOKEN;
  const isMocked = !accessToken || accessToken.startsWith('mock_');

  if (!isMocked) {
    // Integración real: crear el preapproval contra la API de Mercado Pago
    // y redirigir al init_point. No ejercitable desde este sandbox (red
    // bloqueada hacia api.mercadopago.com), documentado como limitación.
    return new Response('Integración real de Mercado Pago pendiente de credenciales de producción', { status: 501 });
  }

  const mockSubscriptionId = `mock-preapproval-${crypto.randomUUID()}`;

  // No existe policy de UPDATE para subscriptions (solo SELECT para admin/
  // owner) — a propósito: el estado de facturación no debe ser escribible
  // directo por RLS, solo a través de rutas de servidor que ya validaron la
  // autorización a mano (como esta) o del webhook. Por eso admin client acá.
  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from('subscriptions')
    .update({
      plan_code: planCode,
      status: 'active',
      provider_subscription_id: mockSubscriptionId,
      current_period_start: new Date().toISOString(),
      current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      grace_period_ends_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq('business_id', business.id);

  if (error) {
    return volverAlPanel(context, slug, 'negocio', { error: error.message });
  }

  return volverAlPanel(context, slug, 'negocio');
};
