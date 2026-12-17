"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { rueckzielAus } from "@/app/rueckziel";

/* ===========================================================================
   Nach dem Speichern zurueck in den Ablauf (ADR 0473).

   Kam der Vermieter mit einem Rueckziel auf die Seite (`?rueckziel=`, auch
   `?zurueck=abschluss`, ADR 0373 und 0174), fuehrt ein erfolgreiches
   Speichern ihn dorthin zurueck. Ohne Rueckziel bleibt die Seite stehen,
   ausser sie nennt ein eigenes Ziel (`sonst`). Das Rueckziel geht nur durch
   `rueckzielAus` an den Router, nie roh aus der Adresse.

   Die Adresse wird hier ohne `useSearchParams` gelesen: das haelt auf einer
   festen Seite ohne Suspense den Build an (wie in belege/pruefen/page.tsx).
   Gelesen wird beim Aufruf, also nach dem Speichern, im Browser.

   Gibt zurueck, ob weitergeleitet wird: die Seite kann dann ihre
   Erfolgsmeldung sparen.
   =========================================================================== */
const keineAenderung = () => () => {};

export function useNachSpeichern(): (sonst?: string) => boolean {
  const router = useRouter();
  const suche = useSyncExternalStore(keineAenderung, () => window.location.search, () => "");
  return useCallback((sonst?: string) => {
    const wohin = rueckzielAus(new URLSearchParams(suche)) ?? sonst ?? null;
    if (!wohin) return false;
    router.push(wohin);
    return true;
  }, [router, suche]);
}
