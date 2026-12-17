/**
 * Textes des notifications. On ne passe ici QUE des champs visibles par les
 * travailleurs (titre, date, adresse) : jamais de téléphone, d'e-mail ni de prix.
 */
export type PublicJob = { title: string; address: string; starts_at: string; ends_at: string };

const day = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", weekday: "long", day: "numeric", month: "long" });
const hour = new Intl.DateTimeFormat("fr-BE", { timeZone: "Europe/Brussels", hour: "2-digit", minute: "2-digit" });

export function when(job: Pick<PublicJob, "starts_at" | "ends_at">) {
  return `${day.format(new Date(job.starts_at))}, ${hour.format(new Date(job.starts_at))}–${hour.format(new Date(job.ends_at))}`;
}

export type Change = "date" | "adresse" | "consignes" | "accès" | "description";

export function messageFor(kind: "affectation" | "modification" | "annulation" | "retrait" | "rappel", job: PublicJob, changes: Change[] = []) {
  switch (kind) {
    case "affectation":
      return { title: `Nouvelle intervention : ${job.title}`, body: `${when(job)} · ${job.address}` };
    case "modification":
      return { title: `Changement : ${job.title}`, body: `Modifié : ${changes.join(", ")}. ${when(job)} · ${job.address}` };
    case "annulation":
      return { title: `Annulé : ${job.title}`, body: `L'intervention du ${when(job)} est annulée.` };
    case "retrait":
      return { title: `Retiré de : ${job.title}`, body: `Tu n'es plus prévu le ${when(job)}.` };
    case "rappel":
      return { title: `Demain : ${job.title}`, body: `${when(job)} · ${job.address}` };
  }
}
