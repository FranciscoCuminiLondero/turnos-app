// Cliente de Supabase para uso en el browser (componentes React interactivos).
// Usa la anon key: respeta RLS siempre. Nunca importar este archivo desde
// código que corre solo en el servidor con la service role key.
import { createBrowserClient } from '@supabase/ssr';

export function createSupabaseBrowserClient() {
  return createBrowserClient(
    import.meta.env.PUBLIC_SUPABASE_URL,
    import.meta.env.PUBLIC_SUPABASE_ANON_KEY
  );
}
