import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "admin" | "worker";
export type Profile = {
  id: string;
  full_name: string;
  code: string;
  role: Role;
  photo_path: string | null;
  active: boolean;
  function: { label: string; prefix: string } | null;
};

/** Profil de la personne connectée, ou redirection vers la connexion. */
export const getProfile = cache(async (): Promise<Profile> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/connexion");
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, code, role, photo_path, active, function:functions(label, prefix)")
    .eq("id", auth.user.id)
    .single();
  if (!data || !data.active) {
    await supabase.auth.signOut();
    redirect("/connexion?inactif=1");
  }
  return data as unknown as Profile;
});

/** Bloque l'accès si la personne n'a pas les pleins pouvoirs. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");
  return profile;
}
