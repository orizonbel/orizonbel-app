"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";

/**
 * Bouton d'envoi de formulaire : dès l'appui, il montre un rond qui tourne et
 * se bloque, pour qu'on voie que c'est pris en compte (et éviter le double appui).
 */
export function SubmitButton({ className, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  return (
    <button {...rest} className={`${className ?? ""} ${pending ? "opacity-80" : ""}`} disabled={pending || rest.disabled} aria-busy={pending}>
      {pending ? <LoaderCircle size={19} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
