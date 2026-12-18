import Link from "next/link";
import { Suspense } from "react";
import { Bell, ChevronLeft, Hammer } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";

export function PageHeader({
  title,
  subtitle,
  back,
  action,
  bell = !back,
}: {
  title: string;
  subtitle?: string;
  back?: string;
  action?: React.ReactNode;
  bell?: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex min-h-16 max-w-3xl items-center gap-2 px-4">
        {back ? (
          <Link href={back} className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-brand-50" aria-label="Retour">
            <ChevronLeft size={26} />
          </Link>
        ) : (
          <span className="mr-1 flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-sm font-black text-white" aria-hidden>
            O
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[19px] font-bold tracking-tight text-ink">{title}</h1>
          {subtitle && <p className="truncate text-[13px] text-muted">{subtitle}</p>}
        </div>
        {action}
        {bell && (
          <Suspense fallback={<span className="flex h-11 w-11 items-center justify-center text-ink"><Bell size={23} /></span>}>
            <NotificationBell />
          </Suspense>
        )}
      </div>
    </header>
  );
}

export function ComingSoon({ step, what }: { step: number; what: string }) {
  return (
    <div className="card flex flex-col items-center py-10 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Hammer size={26} />
      </span>
      <p className="mt-4 font-semibold text-ink">{what}</p>
      <p className="mt-1 text-sm text-muted">En construction · étape {step}</p>
    </div>
  );
}

export function Notice({ tone = "ok", children }: { tone?: "ok" | "error" | "warn"; children: React.ReactNode }) {
  const cls =
    tone === "ok"
      ? "border-brand-200 bg-brand-50 text-brand-700"
      : tone === "warn"
        ? "border-amber-200 bg-amber-50 text-amber-900"
        : "border-red-200 bg-red-50 text-red-700";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-[15px] ${cls}`}>
      {children}
    </p>
  );
}
