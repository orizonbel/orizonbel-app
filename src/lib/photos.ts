import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Liens temporaires (1 heure) vers les photos de profil. */
export async function avatarUrls(supabase: SupabaseClient, paths: (string | null)[]): Promise<Record<string, string>> {
  const list = paths.filter((p): p is string => !!p);
  if (!list.length) return {};
  const { data } = await supabase.storage.from("avatars").createSignedUrls(list, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path!, d.signedUrl as string]));
}
