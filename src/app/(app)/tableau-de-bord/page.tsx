import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const profile = await requireAdmin();
  const supabase = await createClient();
  const [{ count: tickets }, { count: requests }] = await Promise.all([
    supabase.from("expenses").select("id", { count: "exact", head: true }).eq("status", "a_valider"),
    supabase.from("client_requests").select("id", { count: "exact", head: true }).eq("status", "nouvelle"),
  ]);
  return (
    <>
      <PageHeader title="Tableau de bord" back="/plus" />
      <main className="mx-auto max-w-2xl space-y-4 p-4">
        <p className="text-lg">Bonjour {profile.full_name.split(" ")[0]} <span className="font-mono text-sm text-gray-500">({profile.code})</span></p>
        <div className="grid grid-cols-2 gap-3">
          <div className="card"><p className="text-3xl font-bold tabular-nums text-ink">{tickets ?? 0}</p><p className="text-sm text-muted">Tickets à valider</p></div>
          <div className="card"><p className="text-3xl font-bold tabular-nums text-ink">{requests ?? 0}</p><p className="text-sm text-muted">Demandes clients non traitées</p></div>
        </div>
        <p className="card text-sm text-muted">
          Le tableau de bord complet (interventions du jour, confirmations « Vu », devis à relancer, impayés) arrive à l&apos;étape 10.
        </p>
        <Link href="/planning" className="btn-primary w-full">Ouvrir le planning</Link>
        <Link href="/plus/utilisateurs" className="btn-secondary w-full">Gérer les utilisateurs</Link>
      </main>
    </>
  );
}
