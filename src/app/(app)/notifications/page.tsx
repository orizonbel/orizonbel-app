import { SubmitButton } from "@/components/SubmitButton";
import { Bell, CalendarClock, CalendarPlus, CalendarX, PencilLine, UserMinus } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { markAllRead, openNotification } from "./actions";

const ICONS: Record<string, typeof Bell> = {
  affectation: CalendarPlus,
  modification: PencilLine,
  annulation: CalendarX,
  retrait: UserMinus,
  rappel: CalendarClock,
};

const fmt = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function NotificationsPage() {
  const profile = await getProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, kind, title, body, created_at, read_at")
    .order("created_at", { ascending: false })
    .limit(60);
  const items = data ?? [];
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} non lue${unread > 1 ? "s" : ""}` : "Tout est lu"}
        back={profile.role === "admin" ? "/tableau-de-bord" : "/planning"}
        action={
          unread ? (
            <form action={markAllRead}>
              <SubmitButton className="btn-ghost min-h-10 px-3 text-sm">Tout marquer lu</SubmitButton>
            </form>
          ) : null
        }
      />
      <main className="mx-auto max-w-2xl space-y-2 p-4">
        {items.length === 0 && (
          <div className="card flex flex-col items-center py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Bell size={26} /></span>
            <p className="mt-4 font-semibold">Aucune notification</p>
            <p className="mt-1 text-sm text-muted">Tu seras prévenu ici quand on t&apos;affecte à une intervention.</p>
          </div>
        )}
        {items.map((n) => {
          const Icon = ICONS[n.kind] ?? Bell;
          return (
            <form key={n.id} action={openNotification.bind(null, n.id)}>
              <SubmitButton
                className={`card flex w-full items-start gap-3 text-left transition hover:border-brand-300 ${n.read_at ? "" : "border-brand-300 bg-brand-50/60"}`}
                data-testid="notification"
              >
                <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${n.kind === "annulation" ? "bg-red-50 text-red-600" : "bg-brand-50 text-brand-600"}`}>
                  <Icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <span className={`flex-1 ${n.read_at ? "font-medium" : "font-bold"}`}>{n.title}</span>
                    {!n.read_at && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-500" aria-label="Non lue" />}
                  </span>
                  <span className="mt-0.5 block text-[15px] text-muted">{n.body}</span>
                  <span className="mt-1 block text-xs text-muted">{fmt.format(new Date(n.created_at))}</span>
                </span>
              </SubmitButton>
            </form>
          );
        })}
      </main>
    </>
  );
}
