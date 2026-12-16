"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = { href: string; label: string; icon: string };

const WORKER_TABS: Tab[] = [
  { href: "/planning", label: "Planning", icon: "📅" },
  { href: "/fiches", label: "Fiches chantier", icon: "📋" },
  { href: "/tickets", label: "Tickets", icon: "🧾" },
  { href: "/profil", label: "Profil", icon: "👤" },
];

const ADMIN_TABS: Tab[] = [
  { href: "/planning", label: "Planning", icon: "📅" },
  { href: "/clients", label: "Clients", icon: "👥" },
  { href: "/devis", label: "Devis", icon: "📝" },
  { href: "/comptes", label: "Comptes", icon: "💶" },
  { href: "/plus", label: "Plus", icon: "☰" },
];

export function BottomNav({ role }: { role: "admin" | "worker" }) {
  const pathname = usePathname();
  const tabs = role === "admin" ? ADMIN_TABS : WORKER_TABS;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]"
      aria-label="Navigation principale"
    >
      <ul className="mx-auto flex max-w-2xl">
        {tabs.map((t) => {
          const active = pathname === t.href || pathname.startsWith(t.href + "/");
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${
                  active ? "text-brand-600" : "text-gray-500"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <span className="text-2xl leading-none" aria-hidden>
                  {t.icon}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
