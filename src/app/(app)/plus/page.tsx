import Link from "next/link";
import { ChevronRight, LayoutDashboard, Tags, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";

const ITEMS: { href: string; icon: LucideIcon; label: string; hint: string }[] = [
  { href: "/tableau-de-bord", icon: LayoutDashboard, label: "Tableau de bord", hint: "Le point sur la journée" },
  { href: "/plus/utilisateurs", icon: UsersRound, label: "Utilisateurs et codes", hint: "Créer, modifier, désactiver" },
  { href: "/plus/fonctions", icon: Tags, label: "Fonctions et préfixes", hint: "PAT, SEC, OUV, PRE…" },
  { href: "/profil", icon: UserRound, label: "Mon profil", hint: "Photo, mot de passe" },
];

export default async function MorePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Plus" />
      <main className="mx-auto max-w-2xl space-y-2 p-4">
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href} className="card flex min-h-16 items-center gap-4 hover:border-brand-200">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><i.icon size={22} /></span>
            <span className="flex-1"><span className="block font-semibold text-ink">{i.label}</span><span className="text-[13px] text-muted">{i.hint}</span></span>
            <ChevronRight size={20} className="text-slate-400" />
          </Link>
        ))}
      </main>
    </>
  );
}
