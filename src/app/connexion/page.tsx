import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ inactif?: string; ok?: string }> }) {
  const { inactif, ok } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500 text-3xl text-white">🌿</div>
        <h1 className="text-2xl font-bold text-brand-700">Orizonbel</h1>
        <p className="text-gray-600">Plannings et chantiers</p>
      </div>
      {inactif && <p className="mb-4 rounded-xl bg-red-50 p-3 text-red-700">Ce compte est désactivé. Contacte le bureau.</p>}
      {ok && <p className="mb-4 rounded-xl bg-brand-50 p-3 text-brand-700">Mot de passe changé. Tu peux te connecter.</p>}
      <div className="card">
        <LoginForm />
      </div>
    </main>
  );
}
