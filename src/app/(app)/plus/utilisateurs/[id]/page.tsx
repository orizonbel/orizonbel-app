import { SubmitButton } from "@/components/SubmitButton";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { avatarUrls } from "@/lib/photos";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { resetPassword, setActive, updateUser } from "../actions";

export default async function UserPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cree?: string; ok?: string; erreur?: string; motdepasse?: string }>;
}) {
  const me = await requireAdmin();
  const { id } = await params;
  const msg = await searchParams;
  const supabase = await createClient();
  const [{ data: p }, { data: functions }, { data: log }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, code, role, active, photo_path, function_id").eq("id", id).single(),
    supabase.from("functions").select("id, label, prefix").order("created_at"),
    supabase.from("activity_log").select("id, action, entity, at").eq("actor_id", id).order("at", { ascending: false }).limit(10),
  ]);
  if (!p) notFound();
  const { data: authUser } = await createAdminClient().auth.admin.getUserById(id);
  const urls = await avatarUrls(supabase, [p.photo_path]);
  const isMe = me.id === p.id;
  return (
    <>
      <PageHeader title={p.full_name} back="/plus/utilisateurs" />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        {msg.cree && <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-brand-700">Compte créé. Code attribué : <b className="font-mono">{p.code}</b></p>}
        {msg.ok && <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-brand-700">Modifications enregistrées.</p>}
        {msg.motdepasse && <p className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-brand-700">Nouveau mot de passe enregistré.</p>}
        {msg.erreur && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">{msg.erreur}</p>}

        <section className="card flex items-center gap-4">
          <Avatar name={p.full_name} url={p.photo_path ? urls[p.photo_path] : null} size={64} />
          <div>
            <p className="font-mono text-2xl font-bold text-brand-600">{p.code}</p>
            <p className="text-muted">{authUser.user?.email}</p>
            <p className="text-sm">{p.role === "admin" ? "Pleins pouvoirs" : "Travailleur"} · {p.active ? "actif" : "désactivé"}</p>
          </div>
        </section>

        <form action={updateUser.bind(null, p.id)} className="card space-y-4">
          <div>
            <label htmlFor="full_name" className="label">Nom et prénom</label>
            <input id="full_name" name="full_name" defaultValue={p.full_name} required className="field" />
          </div>
          <div>
            <label htmlFor="function_id" className="label">Fonction</label>
            <select id="function_id" name="function_id" defaultValue={p.function_id} className="field" disabled={isMe}>
              {functions?.map((f) => <option key={f.id} value={f.id}>{f.label} ({f.prefix})</option>)}
            </select>
            {isMe && <input type="hidden" name="function_id" value={p.function_id} />}
            <p className="mt-1 text-sm text-muted">Changer de fonction attribue un nouveau code.</p>
          </div>
          <SubmitButton className="btn-primary w-full">Enregistrer</SubmitButton>
        </form>

        <form action={resetPassword.bind(null, p.id)} className="card space-y-3">
          <label htmlFor="password" className="label">Définir un nouveau mot de passe provisoire</label>
          <input id="password" name="password" type="text" minLength={8} required autoComplete="off" className="field font-mono" />
          <SubmitButton className="btn-secondary w-full">Changer le mot de passe</SubmitButton>
        </form>

        {!isMe && (
          <form action={setActive.bind(null, p.id, !p.active)}>
            <SubmitButton className={p.active ? "btn-danger w-full" : "btn-primary w-full"}>
              {p.active ? "Désactiver ce compte" : "Réactiver ce compte"}
            </SubmitButton>
          </form>
        )}

        <section className="card">
          <h2 className="mb-2 font-bold">Dernières actions</h2>
          {!log?.length && <p className="text-sm text-muted">Aucune action enregistrée.</p>}
          <ul className="space-y-1 text-sm">
            {log?.map((l) => (
              <li key={l.id}>
                {new Date(l.at).toLocaleString("fr-BE", { timeZone: "Europe/Brussels" })} · {l.action} · {l.entity}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
