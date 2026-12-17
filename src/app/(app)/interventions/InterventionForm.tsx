"use client";

import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { AlertTriangle, Check, Lock, Star } from "lucide-react";
import { checkConflicts, saveIntervention, type Conflicts, type SaveState } from "./actions";

export type Option = { id: string; name: string; color?: string };
export type ClientOption = { id: string; name: string; phone: string | null; email: string | null; sites: { id: string; address: string; access_info: string | null }[] };
export type Worker = { id: string; full_name: string; code: string; photo: string | null };
export type Initial = {
  id?: string; planning_id?: string; client_id?: string | null; site_id?: string | null; title?: string; work_type?: string | null;
  address?: string; access_info?: string | null; description?: string | null; instructions?: string | null; status?: string;
  date: string; start: string; end: string; contact_phone?: string | null; contact_email?: string | null; internal_notes?: string | null;
  team: string[]; lead?: string | null;
};

const WORK_TYPES = ["Jardinage", "Déménagement", "Débarras", "Vide-maison", "Élagage", "Autre"];

function Section({ title, children, admin }: { title: string; children: React.ReactNode; admin?: boolean }) {
  return (
    <section className={`card space-y-4 ${admin ? "border-amber-200 bg-amber-50/40" : ""}`}>
      <h2 className="flex items-center gap-2 text-[16px] font-bold text-ink">
        {title}
        {admin && <span className="flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-800"><Lock size={11} /> Pleins pouvoirs</span>}
      </h2>
      {children}
    </section>
  );
}

export function InterventionForm({ initial, plannings, clients, workers }: { initial: Initial; plannings: Option[]; clients: ClientOption[]; workers: Worker[] }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveIntervention, {});
  const [clientId, setClientId] = useState(initial.client_id ?? "");
  const [address, setAddress] = useState(initial.address ?? "");
  const [access, setAccess] = useState(initial.access_info ?? "");
  const [siteId, setSiteId] = useState(initial.site_id ?? "");
  const [phone, setPhone] = useState(initial.contact_phone ?? "");
  const [email, setEmail] = useState(initial.contact_email ?? "");
  const [date, setDate] = useState(initial.date);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [team, setTeam] = useState<string[]>(initial.team);
  const [lead, setLead] = useState(initial.lead ?? "");
  const [conflicts, setConflicts] = useState<Conflicts>({});
  const [, startCheck] = useTransition();

  useEffect(() => {
    startCheck(async () => setConflicts(await checkConflicts(date, start, end, initial.id)));
  }, [date, start, end, initial.id]);

  const client = useMemo(() => clients.find((c) => c.id === clientId), [clients, clientId]);

  function pickClient(id: string) {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    if (!c) return;
    const site = c.sites[0];
    if (site) { setSiteId(site.id); setAddress(site.address); setAccess(site.access_info ?? ""); }
    setPhone(c.phone ?? ""); setEmail(c.email ?? "");
  }

  function toggle(id: string) {
    setTeam((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
    if (lead === id) setLead("");
  }

  const busy = team.filter((t) => conflicts[t]);

  return (
    <form action={action} className="space-y-4">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="site_id" value={siteId} />
      <input type="hidden" name="lead" value={lead} />
      {team.map((t) => <input key={t} type="hidden" name="team" value={t} />)}

      <Section title="Quand et où">
        <div>
          <span className="label">Planning</span>
          <div className="flex flex-wrap gap-2">
            {plannings.map((p, k) => (
              <label key={p.id} className="chip cursor-pointer has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                <input type="radio" name="planning_id" value={p.id} defaultChecked={initial.planning_id ? initial.planning_id === p.id : k === 0} className="sr-only" />
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} /> {p.name}
              </label>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
          <div className="min-w-0"><label htmlFor="date" className="label">Date</label><input id="date" name="date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="field min-w-0 px-2.5" /></div>
          <div className="min-w-0"><label htmlFor="start" className="label">Début</label><input id="start" name="start" type="time" required step={900} value={start} onChange={(e) => setStart(e.target.value)} className="field min-w-0 px-2.5" /></div>
          <div className="min-w-0"><label htmlFor="end" className="label">Fin</label><input id="end" name="end" type="time" required step={900} value={end} onChange={(e) => setEnd(e.target.value)} className="field min-w-0 px-2.5" /></div>
        </div>
        <div>
          <label htmlFor="client_id" className="label">Client</label>
          <select id="client_id" name="client_id" value={clientId} onChange={(e) => pickClient(e.target.value)} className="field">
            <option value="">— Sans fiche client —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          {client && client.sites.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {client.sites.map((s) => (
                <button type="button" key={s.id} onClick={() => { setSiteId(s.id); setAddress(s.address); setAccess(s.access_info ?? ""); }}
                  className={siteId === s.id ? "chip-on" : "chip"}>{s.address}</button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label htmlFor="address" className="label">Adresse du chantier</label>
          <input id="address" name="address" required value={address} onChange={(e) => setAddress(e.target.value)} className="field" placeholder="Rue, numéro, code postal, commune" />
          {address && (
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`} target="_blank" rel="noreferrer" className="mt-1.5 inline-block text-[14px] font-semibold text-brand-600">
              Voir sur Google Maps ↗
            </a>
          )}
        </div>
        <div>
          <label htmlFor="access_info" className="label">Infos d&apos;accès (portail, interphone, parking, étage)</label>
          <textarea id="access_info" name="access_info" rows={2} value={access} onChange={(e) => setAccess(e.target.value)} className="field py-3" />
        </div>
      </Section>

      <Section title="Le travail">
        <div>
          <label htmlFor="title" className="label">Titre</label>
          <input id="title" name="title" required defaultValue={initial.title} className="field" placeholder="Ex. Taille des haies et nettoyage" />
        </div>
        <div>
          <span className="label">Type de travail</span>
          <div className="flex flex-wrap gap-2">
            {WORK_TYPES.map((w) => (
              <label key={w} className="chip cursor-pointer has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                <input type="radio" name="work_type" value={w} defaultChecked={initial.work_type === w} className="sr-only" /> {w}
              </label>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="description" className="label">Ce qu&apos;il y a à faire</label>
          <textarea id="description" name="description" rows={4} defaultValue={initial.description ?? ""} className="field py-3" placeholder={"1. …\n2. …"} />
        </div>
        <div>
          <label htmlFor="instructions" className="label">Consignes</label>
          <textarea id="instructions" name="instructions" rows={2} defaultValue={initial.instructions ?? ""} className="field py-3" />
        </div>
        {initial.id && (
          <div>
            <label htmlFor="status" className="label">Statut</label>
            <select id="status" name="status" defaultValue={initial.status} className="field">
              <option value="prevu">Prévu</option><option value="en_cours">En cours</option><option value="termine">Terminé</option><option value="annule">Annulé</option>
            </select>
          </div>
        )}
      </Section>

      <Section title={`Équipe${team.length ? ` · ${team.length}` : ""}`}>
        <p className="-mt-2 text-[14px] text-muted">Touche les personnes à envoyer. Touche l&apos;étoile pour désigner le chef de chantier.</p>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {workers.map((w) => {
            const on = team.includes(w.id);
            const conflict = conflicts[w.id];
            return (
              <li key={w.id} className={`flex items-center gap-2 rounded-2xl border p-1.5 transition ${on ? "border-brand-500 bg-brand-50" : "border-line bg-white"}`}>
                <button type="button" onClick={() => toggle(w.id)} aria-pressed={on} className="flex min-h-12 flex-1 items-center gap-3 rounded-xl px-1.5 text-left">
                  <span className={`relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-[14px] font-bold ${on ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-700"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {w.photo ? <img src={w.photo} alt="" className="h-full w-full object-cover" /> : w.full_name.split(/\s+/).slice(0, 2).map((x) => x[0]).join("").toUpperCase()}
                    {on && <span className="absolute inset-0 flex items-center justify-center bg-brand-500/80"><Check size={22} strokeWidth={3} /></span>}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{w.full_name}</span>
                    {conflict ? (
                      <span className="flex items-center gap-1 text-[12px] font-semibold text-amber-700"><AlertTriangle size={12} className="shrink-0" /><span className="line-clamp-1">{conflict}</span></span>
                    ) : (
                      <span className="text-[12px] font-mono text-muted">{w.code}</span>
                    )}
                  </span>
                </button>
                {on && (
                  <button type="button" onClick={() => setLead(lead === w.id ? "" : w.id)} aria-pressed={lead === w.id} aria-label={`Chef de chantier : ${w.full_name}`}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${lead === w.id ? "bg-amber-400 text-white" : "text-slate-400 hover:bg-white"}`}>
                    <Star size={20} fill={lead === w.id ? "currentColor" : "none"} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {busy.length > 0 && (
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[14px] text-amber-900">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            {busy.length === 1 ? "Une personne choisie est" : `${busy.length} personnes choisies sont`} déjà prise{busy.length > 1 ? "s" : ""} sur ce créneau. Tu peux quand même enregistrer.
          </p>
        )}
      </Section>

      <Section title="Contact et notes internes" admin>
        <p className="-mt-2 text-[14px] text-muted">Jamais visible par les travailleurs.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="contact_phone" className="label">Téléphone</label><input id="contact_phone" name="contact_phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="field" /></div>
          <div><label htmlFor="contact_email" className="label">E-mail</label><input id="contact_email" name="contact_email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field" /></div>
        </div>
        <div><label htmlFor="internal_notes" className="label">Notes internes</label><textarea id="internal_notes" name="internal_notes" rows={2} defaultValue={initial.internal_notes ?? ""} className="field py-3" /></div>
      </Section>

      {state.error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">{state.error}</p>}
      <div className="pt-1">
        <button disabled={pending} className="btn-primary w-full">{pending ? "Enregistrement…" : initial.id ? "Enregistrer les modifications" : "Créer l'intervention"}</button>
      </div>
    </form>
  );
}
