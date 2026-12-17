import { LoginForm } from "./LoginForm";
import { Notice } from "@/components/PageHeader";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ inactif?: string; ok?: string; lien?: string }> }) {
  const { inactif, ok, lien } = await searchParams;
  return (
    <main className="min-h-dvh bg-brand-900">
      <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5">
        <div className="flex flex-1 flex-col justify-end pb-10 pt-16 text-white">
          <span className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-2xl font-black text-brand-700">O</span>
          <h1 className="text-3xl font-bold tracking-tight">Orizonbel</h1>
          <p className="mt-1 text-brand-200">Jardinage · Déménagement · Débarras</p>
        </div>
        <div className="-mx-5 rounded-t-3xl bg-white px-5 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-8">
          <h2 className="mb-5 text-xl font-bold text-ink">Connexion</h2>
          <div className="mb-4 space-y-2">
            {inactif && <Notice tone="error">Ce compte est désactivé. Contacte le bureau.</Notice>}
            {ok && <Notice>Mot de passe changé. Tu peux te connecter.</Notice>}
            {lien && <Notice tone="error">Ce lien a expiré. Redemande un e-mail.</Notice>}
          </div>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
