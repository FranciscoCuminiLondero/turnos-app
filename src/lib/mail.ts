// Envío de emails. Sin RESEND_API_KEY real (o con el valor mock_* que pidió
// Fran para esta etapa) solo logueamos. Con una key real, se llama a la API
// de Resend de verdad — y si falla, lanza: quien use sendMail() fuera de
// src/lib/notifications.ts debe tener presente que puede fallar (ver Fase 7,
// docs/MVP-PHASES.md: un fallo de Resend nunca debe tumbar el booking/
// cancelación en sí, solo la notificación, que queda para el cron).
export async function sendMail(params: { to: string; subject: string; body: string }) {
  const apiKey = import.meta.env.RESEND_API_KEY;

  if (!apiKey || apiKey.startsWith('mock_')) {
    console.log(`[mail:mock] para=${params.to} asunto="${params.subject}"\n${params.body}`);
    return { mocked: true };
  }

  const from = import.meta.env.RESEND_FROM_EMAIL || 'Tu Turno <turnos@notificaciones.tuturno.app>';

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: params.to,
      subject: params.subject,
      text: params.body,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Resend respondió ${res.status}: ${detail}`);
  }

  return { mocked: false };
}
