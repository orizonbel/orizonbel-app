"use client";

import { createBrowserClient } from "@supabase/ssr";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Arrivée depuis un lien reçu par e-mail (mot de passe oublié, invitation).
 * Supabase met la session dans la partie "#..." de l'adresse, que seul le
 * navigateur voit : on l'enregistre puis on continue vers la page demandée.
 */
export default function EmailLinkPage() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const url = new URL(window.location.href);
    const rawNext = url.searchParams.get("next") ?? "/";
    const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";
    const code = url.searchParams.get("code");
    if (code) {
      window.location.replace(`/auth/confirm?code=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`);
      return;
    }
    const hash = new URLSearchParams(url.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) {
      // Lien sans session (déjà utilisé ou expiré) : Supabase met l'erreur dans "#error=...".
      queueMicrotask(() => setFailed(true));
      return;
    }
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    );
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      if (error) setFailed(true);
      else window.location.replace(next);
    });
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      {failed ? (
        <div className="card space-y-4">
          <p>Ce lien n&apos;est plus valable (il a peut-être déjà servi, ou un lien plus récent a été envoyé).</p>
          <Link href="/mot-de-passe-oublie" className="btn-primary w-full">Recevoir un nouveau lien</Link>
        </div>
      ) : (
        <p className="text-center text-gray-700">Connexion en cours…</p>
      )}
    </main>
  );
}
