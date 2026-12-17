"use client";

import { useEffect, useState } from "react";
import { api, type Profil } from "@/app/anbindung";
import { Hinweis } from "@/components/schale";
import { Verweisknopf } from "@/components/knopf";

/* ===========================================================================
   Erst die Profildaten, dann hochladen (Nachpruefung des Projektinhabers vom
   2026-10-15).

   Nach dem Zuruecksetzen eines Kontos gibt es kein Profil. Wer die Upload-
   Seiten der Einrichtung trotzdem aufrief und Dateien ablegte, bekam bei
   jeder Datei einen Serverfehler: der Beleg haengt am Profil
   (`beleg_benutzer_id_fkey`). Die Seiten fragen deshalb beim Laden nach dem
   Profil und zeigen ohne Profil statt der Ablageflaeche den Weg dorthin.

   Scheitert die Abfrage, geht es weiter wie bisher: die Seite sperrt nichts,
   was vorher ging. Gesperrt wird nur bei der ausdruecklichen Antwort „kein
   Profil“ (`null`).
   =========================================================================== */

export type Profilstand = "laedt" | "da" | "fehlt";

/** Rein, fuer den Test: `undefined` heisst noch keine Antwort. */
export function profilstand(antwort: Profil | null | undefined, gescheitert: boolean): Profilstand {
  if (gescheitert) return "da";
  if (antwort === undefined) return "laedt";
  return antwort === null ? "fehlt" : "da";
}

export function useProfilstand(): Profilstand {
  const [antwort, setAntwort] = useState<Profil | null | undefined>(undefined);
  const [gescheitert, setGescheitert] = useState(false);
  useEffect(() => {
    let aktiv = true;
    api()
      .profilLaden()
      .then((p) => { if (aktiv) setAntwort(p); })
      .catch(() => { if (aktiv) setGescheitert(true); });
    return () => {
      aktiv = false;
    };
  }, []);
  return profilstand(antwort, gescheitert);
}

/** Steht statt der Ablageflaeche, solange kein Profil angelegt ist. */
export function ZuerstProfildaten() {
  return (
    <Hinweis
      art="neutral"
      titel="Zuerst Ihre Profildaten"
      aktion={<Verweisknopf href="/einrichtung/profil" art="sekundaer" groesse="klein">Zu den Profildaten</Verweisknopf>}
    >
      Ohne Profildaten lassen sich keine Dokumente hochladen.
    </Hinweis>
  );
}
