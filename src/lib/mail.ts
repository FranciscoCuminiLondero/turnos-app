// Envío de emails. En desarrollo (sin RESEND_API_KEY real) solo logueamos,
// tal como pidió Fran para esta etapa — ver docs/MVP-PHASES.md Fase 7 para
// la integración real con Resend + tabla notifications + reintentos.
export async function sendMail(params: { to: string; subject: string; body: string }) {
  const apiKey = import.meta.env.RESEND_API_KEY;

  if (!apiKey || apiKey.startsWith('mock_')) {
    console.log(`[mail:mock] para=${params.to} asunto="${params.subject}"\n${params.body}`);
    return { mocked: true };
  }

  // Integración real con Resend llega en la Fase 7.
  console.log(`[mail:todo-real] para=${params.to} asunto="${params.subject}"`);
  return { mocked: true };
}
