import { SubmitButton } from "@/components/SubmitButton";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";

async function sendReset(formData: FormData) {
  "use server";
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  // Flux "implicite" : le lien de l'e-mail marche sur n'importe quel appareil
  // (téléphone, autre navigateur), pas seulement celui qui a fait la demande.
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
  });
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/lien?next=/nouveau-mot-de-passe`,
  });
  const { redirect } = await import("next/navigation");
  redirect("/mot-de-passe-oublie?envoye=1");
}

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ envoye?: string }> }) {
  const { envoye } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <h1 className="mb-4 text-2xl font-bold text-brand-700">Mot de passe oublié</h1>
      {envoye ? (
        <div className="card space-y-4">
          <p>Si un compte existe avec cette adresse, un e-mail vient d&apos;être envoyé. Ouvre-le et touche le lien pour choisir un nouveau mot de passe.</p>
          <Link href="/connexion" className="btn-secondary w-full">Retour à la connexion</Link>
        </div>
      ) : (
        <form action={sendReset} className="card space-y-4">
          <p className="text-gray-700">Indique ton e-mail : tu recevras un lien pour choisir un nouveau mot de passe.</p>
          <div>
            <label htmlFor="email" className="label">E-mail</label>
            <input id="email" name="email" type="email" required className="field" />
          </div>
          <SubmitButton className="btn-primary w-full">Envoyer le lien</SubmitButton>
          <Link href="/connexion" className="block text-center text-brand-600 underline">Retour</Link>
        </form>
      )}
    </main>
  );
}
