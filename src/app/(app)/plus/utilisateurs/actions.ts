"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string };

export async function createUser(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const functionId = String(formData.get("function_id") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!fullName || !email || !functionId) return { error: "Remplis le nom, l'e-mail et la fonction." };
  if (password.length < 8) return { error: "Le mot de passe provisoire doit faire au moins 8 caractères." };
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, function_id: functionId },
  });
  if (error) {
    return { error: error.message.includes("already") ? "Un compte existe déjà avec cet e-mail." : "Création impossible : " + error.message };
  }
  revalidatePath("/plus/utilisateurs");
  redirect(`/plus/utilisateurs/${data.user.id}?cree=1`);
}

export async function updateUser(id: string, formData: FormData) {
  await requireAdmin();
  const supabase = await createClient(); // au nom du pleins pouvoirs : le journal garde son code
  const fullName = String(formData.get("full_name") ?? "").trim();
  const functionId = String(formData.get("function_id") ?? "");
  const { error } = await supabase.from("profiles").update({ full_name: fullName, function_id: functionId }).eq("id", id);
  if (error) redirect(`/plus/utilisateurs/${id}?erreur=${encodeURIComponent(error.message)}`);
  revalidatePath("/plus/utilisateurs");
  redirect(`/plus/utilisateurs/${id}?ok=1`);
}

export async function setActive(id: string, active: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ active }).eq("id", id);
  if (error) redirect(`/plus/utilisateurs/${id}?erreur=${encodeURIComponent(error.message)}`);
  // Bloque aussi la connexion elle-même
  await createAdminClient().auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" });
  revalidatePath("/plus/utilisateurs");
  redirect(`/plus/utilisateurs/${id}?ok=1`);
}

export async function resetPassword(id: string, formData: FormData) {
  await requireAdmin();
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) redirect(`/plus/utilisateurs/${id}?erreur=${encodeURIComponent("8 caractères minimum")}`);
  const { error } = await createAdminClient().auth.admin.updateUserById(id, { password });
  if (error) redirect(`/plus/utilisateurs/${id}?erreur=${encodeURIComponent(error.message)}`);
  redirect(`/plus/utilisateurs/${id}?motdepasse=1`);
}
