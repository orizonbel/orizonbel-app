import { SubmitButton } from "@/components/SubmitButton";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { createClient } from "@/lib/supabase/server";

async function changePassword(formData: FormData) {
  "use server";
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) redirect("/nouveau-mot-de-passe?erreur=court");
  if (password !== confirm) redirect("/nouveau-mot-de-passe?erreur=different");
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  // Déjà enregistré (double appui sur le bouton) : c'est bon, pas une erreur.
  if (error?.code === "same_password") redirect("/profil?motdepasse=ok");
  if (error?.code === "weak_password") redirect("/nouveau-mot-de-passe?erreur=faible");
  if (error) redirect("/nouveau-mot-de-passe?erreur=refuse");
  redirect("/profil?motdepasse=ok");
}

const ERRORS: Record<string, string> = {
  court: "Le mot de passe doit faire au moins 8 caractères.",
  different: "Les deux mots de passe ne sont pas identiques.",
  faible: "Ce mot de passe est trop facile à deviner. Ajoute des chiffres ou des lettres.",
  refuse: "Ce mot de passe a été refusé. Choisis-en un autre.",
};

export default async function NewPasswordPage({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { erreur } = await searchParams;
  return (
    <>
      <PageHeader title="Nouveau mot de passe" back="/profil" />
      <main className="mx-auto max-w-2xl p-4">
        <form action={changePassword} className="card space-y-4">
          <div>
            <label htmlFor="password" className="label">Nouveau mot de passe (8 caractères minimum)</label>
            <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} className="field" />
          </div>
          <div>
            <label htmlFor="confirm" className="label">Retape-le</label>
            <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="field" />
          </div>
          {erreur && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">{ERRORS[erreur] ?? "Erreur."}</p>}
          <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
        </form>
      </main>
    </>
  );
}
