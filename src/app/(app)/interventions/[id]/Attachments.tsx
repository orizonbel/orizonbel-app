"use client";

import { SubmitButton } from "@/components/SubmitButton";

import { useState, useTransition } from "react";
import { AlertTriangle, Eye, FileText, Lock, Trash2, Upload } from "lucide-react";
import { deleteAttachment, setAttachmentVisibility, uploadAttachment } from "../actions";

export type Att = { id: string; filename: string; visibility: "internal" | "team"; url: string | null };

export function Attachments({ interventionId, items }: { interventionId: string; items: Att[] }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card space-y-3">
      <h2 className="text-[16px] font-bold text-ink">Pièces jointes</h2>
      {items.length === 0 && <p className="text-[14px] text-muted">Aucun fichier.</p>}
      <ul className="space-y-2">
        {items.map((a) => (
          <li key={a.id} className="rounded-xl border border-line p-3">
            <div className="flex items-center gap-3">
              <FileText size={22} className="shrink-0 text-muted" />
              <a href={a.url ?? "#"} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-semibold text-ink underline-offset-2 hover:underline">{a.filename}</a>
              <span className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-bold ${a.visibility === "team" ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-700"}`}>
                {a.visibility === "team" ? <><Eye size={12} /> Visible par l&apos;équipe</> : <><Lock size={12} /> Interne</>}
              </span>
            </div>
            {confirming === a.id ? (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="flex items-start gap-2 text-[14px] font-semibold text-amber-900"><AlertTriangle size={18} className="shrink-0" /> Vérifie qu&apos;il ne contient ni téléphone ni prix.</p>
                <div className="mt-3 flex gap-2">
                  <button type="button" disabled={pending} className="btn-primary flex-1" onClick={() => start(async () => { await setAttachmentVisibility(a.id, interventionId, "team"); setConfirming(null); })}>
                    C&apos;est vérifié, rendre visible
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => setConfirming(null)}>Annuler</button>
                </div>
              </div>
            ) : (
              <div className="mt-2 flex gap-2">
                {a.visibility === "internal" ? (
                  <button type="button" className="btn-ghost min-h-10 text-[14px]" onClick={() => setConfirming(a.id)}><Eye size={16} /> Rendre visible par l&apos;équipe</button>
                ) : (
                  <button type="button" disabled={pending} className="btn-ghost min-h-10 text-[14px]" onClick={() => start(() => setAttachmentVisibility(a.id, interventionId, "internal"))}><Lock size={16} /> Repasser en interne</button>
                )}
                <button type="button" disabled={pending} className="btn-ghost ml-auto min-h-10 text-[14px] text-red-700" aria-label={`Supprimer ${a.filename}`}
                  onClick={() => start(() => deleteAttachment(a.id, interventionId))}><Trash2 size={16} /></button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form action={uploadAttachment.bind(null, interventionId)} className="flex flex-col gap-2 sm:flex-row">
        <input name="file" type="file" accept="image/*,application/pdf" required className="field py-2.5 text-[14px]" aria-label="Fichier à joindre" />
        <SubmitButton className="btn-secondary shrink-0"><Upload size={18} /> Ajouter</SubmitButton>
      </form>
      <p className="text-[13px] text-muted">Un fichier ajouté est « Interne » par défaut.</p>
    </section>
  );
}
