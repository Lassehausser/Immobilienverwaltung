"use client";

import { useEffect, useRef } from "react";
import { api } from "@/app/anbindung";
import { Willkommen } from "@/components/willkommen";

/* ===========================================================================
   Die Ankunft nach der Einrichtung.

   **Erst geprüft, dann angekommen.** Der Abschluss hat die Einrichtung beim
   Druck auf „Angaben bestätigen" abgeschlossen, bevor er hierher geschickt
   hat. Hier wird nichts mehr gespeichert. → ADR 0217

   Seit dem 2026-09-30 ist die Ankunft ein Willkommensbildschirm, der sich
   aus dem Schwarz aufbaut (components/willkommen.tsx), statt der Seite
   „Alles eingerichtet." mit drehendem Haus und der nächsten Frist je Objekt.
   Die Frist steht auf dem Start in den To-dos (ADR 0454). Am Ende wählt der
   Vermieter zwischen der Tour und der Übersicht.
   =========================================================================== */

export default function Angekommen() {
  /* **Auch diese Seite wird als besucht vermerkt** (Issue #617, Nachpruefung).
     Sie haengt nicht am Seitenrahmen, der das sonst tut
     (components/seitenrahmen.tsx), und fehlte deshalb in jedem Testlauf,
     obwohl der Server sie erwartet (lib/server/einrichtungsvermerk.ts).
     Einmal, auch wenn der Effekt im Entwicklungsmodus doppelt laeuft; ein
     Fehler haelt nichts auf. */
  const vermerkt = useRef(false);
  useEffect(() => {
    if (vermerkt.current) return;
    vermerkt.current = true;
    void api().einrichtungVermerken({ art: "seite_besucht", seite: "/einrichtung/angekommen" }).catch(() => {});
  }, []);
  return <Willkommen />;
}
