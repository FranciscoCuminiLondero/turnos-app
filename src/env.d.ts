/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SUPABASE_URL: string;
  readonly PUBLIC_SUPABASE_ANON_KEY: string;
  readonly SUPABASE_SERVICE_ROLE_KEY: string;
  readonly RESEND_API_KEY: string;
  readonly RESEND_FROM_EMAIL: string;
  readonly CRON_SECRET: string;
  readonly MERCADOPAGO_ACCESS_TOKEN: string;
  readonly MERCADOPAGO_WEBHOOK_SECRET: string;
  /** Opcional: URL de teselas del mapa (por defecto, OpenStreetMap). */
  readonly PUBLIC_MAPA_TESELAS?: string;
  /** Opcional: atribución de esas teselas (HTML). */
  readonly PUBLIC_MAPA_ATRIBUCION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare namespace App {
  interface Locals {
    supabase: import('@supabase/supabase-js').SupabaseClient;
    session: import('@supabase/supabase-js').Session | null;
    user: import('@supabase/supabase-js').User | null;
    profile: { id: string; full_name: string | null; is_super_admin: boolean } | null;
  }
}
