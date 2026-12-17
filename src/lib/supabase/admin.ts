import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client avec la clé SECRÈTE : contourne les règles d'accès.
 * À utiliser uniquement côté serveur, après avoir vérifié que la personne
 * connectée a les pleins pouvoirs (voir requireAdmin()).
 * SUPABASE_SERVICE_ROLE_KEY : nom posé par l'intégration officielle Supabase ↔ Vercel.
 */
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, (process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY)!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
