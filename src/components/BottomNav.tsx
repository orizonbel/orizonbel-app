"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, ClipboardList, FileText, Menu, Receipt, UserRound, Users, Wallet, type LucideIcon } from "lucide-react";

type Tab = { href: string; label: string; icon: LucideIcon };

const WORKER_TABS: Tab[] = [
  { href: "/planning", label: "Planning", icon: CalendarDays },
  { href: "/fiches", label: "Fiches", icon: ClipboardList },
  { href: "/tickets", label: "Tickets", icon: Receipt },
  { href: "/profil", label: "Profil", icon: UserRound },
];

const ADMIN_TABS: Tab[] = [
  { href: "/planning", label: "Planning", icon: CalendarDays },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/devis", label: "Devis", icon: FileText },
  { href: "/comptes", label: "Comptes", icon: Wallet },
  { href: "/plus", label: "Plus", icon: Menu },
];

export function BottomNav({ role }: { role: "admin" | "worker" }) {
  const pathname = usePathname();
  const tabs = role === "admin" ? ADMIN_TABS : WORKER_TABS;
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
      aria-label="Navigation principale"
    >
      <ul className="mx-auto flex max-w-3xl">
        {tabs.map((t) => {
          const active =
            pathname === t.href ||
            pathname.startsWith(t.href + "/") ||
            (t.href === "/planning" && pathname.startsWith("/interventions")) ||
            (t.href === "/plus" && pathname.startsWith("/tableau-de-bord"));
          const Icon = t.icon;
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold tracking-wide ${
                  active ? "text-brand-600" : "text-muted"
                }`}
                aria-current={active ? "page" : undefined}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition ${active ? "bg-brand-100" : ""}`}>
                  <Icon size={22} strokeWidth={active ? 2.4 : 2} aria-hidden />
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
