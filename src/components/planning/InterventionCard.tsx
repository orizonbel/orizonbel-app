import Link from "next/link";
import { Eye, MapPin, Star } from "lucide-react";
import { formatTime } from "@/lib/dates";
import type { InterventionRow } from "@/lib/planning";
import { STATUS_LABEL } from "@/lib/planning";

export function StatusBadge({ status }: { status: string }) {
  const cls: Record<string, string> = {
    prevu: "bg-slate-100 text-slate-700",
    en_cours: "bg-sky-100 text-sky-800",
    termine: "bg-brand-100 text-brand-700",
    annule: "bg-red-100 text-red-700",
  };
  return <span className={`rounded-md px-2 py-0.5 text-[12px] font-bold ${cls[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Initials({ name, lead, seen }: { name: string; lead?: boolean; seen?: boolean }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
  return (
    <span
      title={`${name}${lead ? " (chef de chantier)" : ""}${seen ? " · vu" : ""}`}
      className={`relative flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-[11px] font-bold ${
        seen ? "bg-brand-500 text-white" : "bg-slate-200 text-slate-700"
      }`}
    >
      {ini}
      {lead && (
        <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-white">
          <Star size={10} fill="currentColor" strokeWidth={0} />
        </span>
      )}
    </span>
  );
}

export function InterventionCard({ i, color, compact }: { i: InterventionRow; color: string; compact?: boolean }) {
  const seen = i.team.filter((t) => t.seen_at).length;
  return (
    <Link
      href={`/interventions/${i.id}`}
      className={`card block overflow-hidden p-0 transition hover:border-brand-200 ${i.status === "annule" ? "opacity-60" : ""}`}
    >
      <div className="flex">
        <span className="w-1.5 shrink-0" style={{ background: color }} aria-hidden />
        <div className="min-w-0 flex-1 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[14px] font-bold tabular-nums text-ink">
              {formatTime(i.starts_at)} – {formatTime(i.ends_at)}
            </p>
            <StatusBadge status={i.status} />
          </div>
          <p className={`mt-1 font-semibold leading-snug text-ink ${i.status === "annule" ? "line-through" : ""}`}>{i.title}</p>
          {!compact && (
            <p className="mt-1 flex items-start gap-1 text-[14px] text-muted">
              <MapPin size={15} className="mt-0.5 shrink-0" /> <span className="line-clamp-1">{i.address}</span>
            </p>
          )}
          <div className="mt-2.5 flex items-center justify-between">
            <div className="flex -space-x-2">
              {i.team.length === 0 && <span className="text-[13px] font-semibold text-amber-700">Personne affecté</span>}
              {i.team.map((t) => (
                <Initials key={t.profile_id} name={t.full_name} lead={t.is_lead} seen={!!t.seen_at} />
              ))}
            </div>
            {i.team.length > 0 && (
              <span className={`flex items-center gap-1 text-[12px] font-semibold ${seen === i.team.length ? "text-brand-600" : "text-muted"}`}>
                <Eye size={14} /> {seen}/{i.team.length} vu
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
