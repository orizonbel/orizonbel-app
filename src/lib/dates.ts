// Outils de dates, toujours à l'heure de Bruxelles.
export const TZ = "Europe/Brussels";

/** Date du jour à Bruxelles, au format AAAA-MM-JJ. */
export function todayInBrussels(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(now);
}

/** Ajoute des jours à une date AAAA-MM-JJ. */
export function addDays(date: string, days: number): string {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Décalage horaire de Bruxelles (en minutes) à un instant donné. */
function offsetMinutes(at: Date): number {
  const part = new Intl.DateTimeFormat("en-US", { timeZone: TZ, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((p) => p.type === "timeZoneName")!.value; // ex. "GMT+01:00"
  const m = part.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 0;
  return (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
}

/** Instant ISO correspondant à "date à hh:mm, heure de Bruxelles". */
export function brusselsDate(date: string, hour: number, minute = 0): string {
  const guess = new Date(`${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00Z`);
  return new Date(guess.getTime() - offsetMinutes(guess) * 60_000).toISOString();
}

const fmtDay = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
const fmtTime = new Intl.DateTimeFormat("fr-BE", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

export const formatDay = (iso: string) => fmtDay.format(new Date(iso));
export const formatTime = (iso: string) => fmtTime.format(new Date(iso));
