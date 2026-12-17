"use client";

import { useEffect, useState } from "react";
import { BellOff, BellRing, Smartphone } from "lucide-react";
import { deletePushSubscription, savePushSubscription } from "@/app/(app)/notifications/actions";

type State = "chargement" | "impossible" | "iphone" | "refuse" | "off" | "on";

function keyToBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export function PushToggle() {
  const [state, setState] = useState<State>("chargement");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

  useEffect(() => {
    (async () => {
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !publicKey) {
        setState(ios && !standalone ? "iphone" : "impossible");
        return;
      }
      if (Notification.permission === "denied") return setState("refuse");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setState(sub ? "on" : "off");
    })().catch(() => setState("impossible"));
  }, [publicKey]);

  async function enable() {
    setBusy(true);
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        setState(perm === "denied" ? "refuse" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey!) });
      const json = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const res = await savePushSubscription(json);
      if (!res.ok) throw new Error();
      setState("on");
      setMsg("C'est activé sur cet appareil.");
    } catch {
      setMsg("L'activation n'a pas marché. Réessaie dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await deletePushSubscription(sub.endpoint);
        await sub.unsubscribe();
      }
      setState("off");
      setMsg("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card space-y-3" data-testid="push-toggle">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          {state === "on" ? <BellRing size={20} /> : state === "iphone" ? <Smartphone size={20} /> : <BellOff size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Notifications sur ce téléphone</p>
          <p className="text-sm text-muted">
            {state === "chargement" && "Vérification…"}
            {state === "on" && "Activées : tu es prévenu même quand l'appli est fermée."}
            {state === "off" && "Désactivées sur cet appareil."}
            {state === "refuse" && "Bloquées dans les réglages du téléphone."}
            {state === "impossible" && "Ce navigateur ne permet pas les notifications."}
            {state === "iphone" && "Sur iPhone, installe d'abord l'appli sur l'écran d'accueil."}
          </p>
        </div>
      </div>
      {state === "off" && (
        <button type="button" onClick={enable} disabled={busy} className="btn-primary w-full">
          {busy ? "Activation…" : "Activer les notifications"}
        </button>
      )}
      {state === "on" && (
        <button type="button" onClick={disable} disabled={busy} className="btn-secondary w-full">
          Désactiver sur ce téléphone
        </button>
      )}
      {state === "iphone" && (
        <p className="rounded-xl bg-canvas px-3 py-2 text-sm text-muted">
          Dans Safari : bouton Partager, puis « Sur l&apos;écran d&apos;accueil ». Ouvre ensuite Orizonbel depuis l&apos;icône et reviens ici.
        </p>
      )}
      {state === "refuse" && (
        <p className="rounded-xl bg-canvas px-3 py-2 text-sm text-muted">
          Ouvre les réglages du téléphone, puis Notifications, et autorise Orizonbel (ou le navigateur).
        </p>
      )}
      {msg && <p role="status" className="text-sm text-brand-700">{msg}</p>}
    </section>
  );
}
