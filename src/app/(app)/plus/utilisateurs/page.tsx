import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";
import { avatarUrls } from "@/lib/photos";
import { createClient } from "@/lib/supabase/server";

export default async function UsersPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: people } = await supabase
    .from("profiles")
    .select("id, full_name, code, role, active, photo_path, function:functions(label)")
    .order("active", { ascending: false })
    .order("code");
  const urls = await avatarUrls(supabase, (people ?? []).map((p) => p.photo_path));
  return (
    <>
      <PageHeader title="Utilisateurs" back="/plus" />
      <main className="mx-auto max-w-2xl space-y-3 p-4">
        <Link href="/plus/utilisateurs/nouveau" className="btn-primary w-full">＋ Ajouter une personne</Link>
        <ul className="space-y-2">
          {people?.map((p) => (
            <li key={p.id}>
              <Link href={`/plus/utilisateurs/${p.id}`} className={`card flex items-center gap-3 hover:bg-brand-50 ${p.active ? "" : "opacity-50"}`}>
                <Avatar name={p.full_name} url={p.photo_path ? urls[p.photo_path] : null} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.full_name}</p>
                  <p className="text-sm text-gray-600">
                    {(p.function as unknown as { label: string } | null)?.label}
                    {p.role === "admin" && " · pleins pouvoirs"}
                    {!p.active && " · désactivé"}
                  </p>
                </div>
                <span className="rounded-lg bg-gray-100 px-2 py-1 font-mono font-bold">{p.code}</span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
