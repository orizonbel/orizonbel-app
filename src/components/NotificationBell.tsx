import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

/** Cloche avec le nombre de notifications non lues (serveur). */
export async function NotificationBell() {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  const n = count ?? 0;
  return (
    <Link
      href="/notifications"
      className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-brand-50"
      aria-label={n ? `Notifications : ${n} non lue${n > 1 ? "s" : ""}` : "Notifications"}
      data-testid="bell"
    >
      <Bell size={23} />
      {n > 0 && (
        <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">
          {n > 9 ? "9+" : n}
        </span>
      )}
    </Link>
  );
}
