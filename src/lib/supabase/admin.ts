import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Client avec la clé SECRÈTE : contourne les règles d'accès.
 * À utiliser uniquement côté serveur, après avoir vérifié que la personne
 * connectée a les pleins pouvoirs (voir requireAdmin()).
 */
export function createAdminClient() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
