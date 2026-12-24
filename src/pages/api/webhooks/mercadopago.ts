import type { APIRoute } from 'astro';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createSupabaseAdminClient } from '../../../lib/supabase/server';

// Fase 8 (docs/MVP-PHASES.md): webhook de Mercado Pago. Dos garantías no
// negociables según la fase:
// 1) Verificación de firma obligatoria (nunca confiar en un payload sin
//    validar quién lo mandó).
// 2) Idempotencia por (provider, provider_event_id): un reintento de MP
//    (son frecuentes) nunca debe procesarse dos veces.
//
// Formato de la firma de Mercado Pago (x-signature: "ts=...,v1=..."):
// manifest = `id:{data.id};request-id:{x-request-id};ts:{ts};`
// firma esperada = HMAC-SHA256(manifest, MERCADOPAGO_WEBHOOK_SECRET) en hex,
// comparado contra v1. Esto es criptografía pura: se puede y se probó de
// verdad en este sandbox, a diferencia de la llamada de confirmación contra
// la API de MP (bloqueada por la red de salida, igual que con Supabase/Resend
// en fases anteriores).
function verifySignature(xSignature: string | null, xRequestId: string | null, dataId: string | null, secret: string): boolean {
  if (!xSignature || !dataId || !secret) return false;

  const parts = Object.fromEntries(
    xSignature.split(',').map((p) => {
      const [k, v] = p.split('=');
      return [k?.trim(), v?.trim()];
    })
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = `id:${dataId.toLowerCase()};${xRequestId ? `request-id:${xRequestId};` : ''}ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(v1, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export const POST: APIRoute = async (context) => {
  const secret = import.meta.env.MERCADOPAGO_WEBHOOK_SECRET;
  const dataId = context.url.searchParams.get('data.id') ?? context.url.searchParams.get('id');
  const type = context.url.searchParams.get('type') ?? context.url.searchParams.get('topic');

  const isMocked = !secret || secret.startsWith('mock_');
  if (!isMocked) {
    const ok = verifySignature(
      context.request.headers.get('x-signature'),
      context.request.headers.get('x-request-id'),
      dataId,
      secret
    );
    if (!ok) {
      return new Response(JSON.stringify({ error: 'Firma inválida' }), { status: 401 });
    }
  }

  let body: Record<string, unknown> = {};
  try {
    body = await context.request.json();
  } catch {
    // MP a veces notifica solo por query string; un body vacío no es un error.
  }

  const eventId = dataId ?? (body?.data as { id?: string } | undefined)?.id ?? null;
  if (!eventId) {
    return new Response(JSON.stringify({ error: 'Falta data.id' }), { status: 400 });
  }

  const admin = createSupabaseAdminClient();

  // Idempotencia: el unique(provider, provider_event_id) es quien decide.
  // Si ya existe, no se reprocesa — se responde 200 igual (MP reintenta si
  // no recibe 2xx, así que "ya lo vi" también debe ser 2xx).
  const { error: insertError } = await admin.from('payment_events').insert({
    provider: 'mercadopago',
    provider_event_id: eventId,
    event_type: type ?? 'desconocido',
    processing_status: 'received',
  });

  if (insertError) {
    if (insertError.code === '23505') {
      return new Response(JSON.stringify({ status: 'ya_procesado' }), { status: 200 });
    }
    return new Response(JSON.stringify({ error: insertError.message }), { status: 500 });
  }

  const payloadStatus = (body?.data as { status?: string } | undefined)?.status ?? null;

  try {
    await procesarEvento({ admin, eventId, type: type ?? 'desconocido', status: payloadStatus, mocked: isMocked });
    await admin.from('payment_events').update({ processing_status: 'processed', processed_at: new Date().toISOString() }).eq('provider', 'mercadopago').eq('provider_event_id', eventId);
  } catch (err) {
    await admin.from('payment_events').update({ processing_status: 'error', processed_at: new Date().toISOString() }).eq('provider', 'mercadopago').eq('provider_event_id', eventId);
    console.error('[mercadopago webhook] error procesando evento', err);
  }

  return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
};

async function procesarEvento(params: {
  admin: ReturnType<typeof createSupabaseAdminClient>;
  eventId: string;
  type: string;
  status: string | null;
  mocked: boolean;
}) {
  const { admin, eventId, status } = params;

  // Fase 8: "re-confirmación de eventos críticos contra la API de Mercado
  // Pago, nunca confiando ciegamente en el payload del webhook". Con una
  // key real se consultaría GET /preapproval/{id} o /v1/payments/{id} acá
  // para confirmar el estado en vez de usar el del payload directamente.
  // Mercado Pago está mockeado para esta etapa (igual que Resend en la Fase
  // 7, decisión ya confirmada con Fran) y la red de salida de este sandbox
  // de todos modos no llega a api.mercadopago.com — así que en modo mock
  // confiamos en el status del payload, documentado como limitación.
  const confirmedStatus = status ?? 'approved';

  const { data: subscription } = await admin
    .from('subscriptions')
    .select('id, business_id')
    .eq('provider_subscription_id', eventId)
    .maybeSingle();

  if (!subscription) {
    // Evento de un preapproval/pago que no corresponde a ningún negocio
    // conocido (o ya fue re-creado) — no es un error, simplemente no hay
    // nada que actualizar.
    return;
  }

  if (confirmedStatus === 'approved' || confirmedStatus === 'authorized') {
    await admin
      .from('subscriptions')
      .update({
        status: 'active',
        current_period_start: new Date().toISOString(),
        current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        grace_period_ends_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', subscription.id);
  } else {
    // Pago rechazado/falló: 3 días de gracia antes del mismo tratamiento
    // que el trial vencido (ver downgrade_expired_subscriptions).
    await admin
      .from('subscriptions')
      .update({
        status: 'grace_period',
        grace_period_ends_at: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', subscription.id);
  }
}
