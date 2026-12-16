import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { requireAdmin } from "@/lib/auth";

const ITEMS = [
  { href: "/tableau-de-bord", icon: "📊", label: "Tableau de bord" },
  { href: "/plus/utilisateurs", icon: "👷", label: "Utilisateurs et codes" },
  { href: "/plus/fonctions", icon: "🏷️", label: "Fonctions et préfixes" },
  { href: "/profil", icon: "👤", label: "Mon profil" },
];

export default async function MorePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Plus" />
      <main className="mx-auto max-w-2xl space-y-2 p-4">
        {ITEMS.map((i) => (
          <Link key={i.href} href={i.href} className="card flex min-h-16 items-center gap-4 text-lg font-semibold hover:bg-brand-50">
            <span className="text-2xl" aria-hidden>{i.icon}</span>
            {i.label}
            <span className="ml-auto text-gray-400" aria-hidden>›</span>
          </Link>
        ))}
      </main>
    </>
  );
}
