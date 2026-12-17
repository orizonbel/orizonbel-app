"use client";

import { useActionState } from "react";
import { createUser, type FormState } from "../actions";

type Fn = { id: string; label: string; prefix: string; role: string };

export function NewUserForm({ functions }: { functions: Fn[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createUser, {});
  return (
    <form action={action} className="card space-y-4">
      <div>
        <label htmlFor="full_name" className="label">Nom et prénom</label>
        <input id="full_name" name="full_name" required className="field" />
      </div>
      <div>
        <label htmlFor="email" className="label">E-mail (sert à se connecter)</label>
        <input id="email" name="email" type="email" required className="field" />
      </div>
      <fieldset>
        <legend className="label">Fonction</legend>
        <div className="grid grid-cols-2 gap-2">
          {functions.map((f, i) => (
            <label key={f.id} className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-gray-300 px-3 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
              <input type="radio" name="function_id" value={f.id} defaultChecked={i === 0} className="h-5 w-5 accent-brand-500" />
              <span>
                <span className="font-semibold">{f.label}</span>
                <span className="block text-xs text-muted">{f.prefix} · {f.role === "admin" ? "pleins pouvoirs" : "travailleur"}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="password" className="label">Mot de passe provisoire (8 caractères minimum)</label>
        <input id="password" name="password" type="text" required minLength={8} autoComplete="off" className="field font-mono" />
        <p className="mt-1 text-sm text-muted">Donne-le à la personne : elle pourra le changer dans son profil.</p>
      </div>
      {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">{state.error}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? "Création…" : "Créer le compte"}</button>
      <p className="text-sm text-muted">Le code personnel (ex. OUV-06) est attribué automatiquement.</p>
    </form>
  );
}
