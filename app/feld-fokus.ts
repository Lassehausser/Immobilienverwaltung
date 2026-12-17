"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/* ===========================================================================
   `?feld=<name>` — der Weg von einer Lücke zu dem Feld, das sie füllt.

   Der Abschluss listet auf, was fehlt (`app/einrichtung/abschluss/
   vollstaendigkeit.ts`), und hängt an jeden Verweis den Namen des Feldes. Die
   Zielseite holt ihn hier ab, rollt hin und setzt den Fokus.

   **Der Name und nicht die Kennung.** Die Kennung eines Feldes entsteht in
   `Feld` über `useId` und ist von außen nicht vorhersagbar; `name` steht im
   Markup und ist dasselbe, was der Server erwartet. Deshalb hängt der Sprung
   daran - und deshalb bekommt ein Feld, auf das gesprungen werden soll, einen
   Namen.

   **Der Rueckgabewert ist dazu da, aufzuklappen.** Ein Feld, das in einem
   zugeklappten Abschnitt liegt, steht gar nicht im Dokument - Rollen und
   Fokus gehen dann ins Leere, und der Nutzer landet oben auf der richtigen
   Seite statt an der richtigen Stelle. Genau so ist es am 2026-09-22 auf
   beiden Zielseiten passiert: die Einheiten des Bestandes stehen zugeklappt,
   und ein fertiges Mietverhaeltnis ebenfalls. Wer springen laesst, muss also
   vorher aufmachen - und nur die Seite weiss, was bei ihr zugeklappt ist.

   **Ein Versuch, keine Schleife.** Findet sich das Feld nicht - weil die
   Seite noch lädt oder es an dieser Stelle gar nicht gibt -, geschieht
   nichts. Ein Sprung ins Leere ist besser als ein Wartezustand, der nie
   endet; der Nutzer steht dann eben oben auf der richtigen Seite.
   → ADR 0169
   =========================================================================== */
/* Woher der Nutzer kam, damit „Weiter" ihn dorthin zurückbringt.

   **Warum das nötig ist.** Der Schritt „Objekt" speichert erst beim Druck auf
   „Weiter" und schickt danach in den Schritt „Mieter". Wer aus der Lückenliste
   des Abschlusses kommt, die Wohnfläche einträgt und zurückgeht, verliert
   seine Eingabe — die Lücke steht danach unverändert da. Am 2026-09-22 genau
   so passiert. → ADR 0174 Folgen */
export function useRueckweg(): string | null {
  const suche = useSearchParams();
  return suche.get("zurueck") === "abschluss" ? "/einrichtung/abschluss" : null;
}

export function useFeldFokus(bereit: boolean): string | null {
  const suche = useSearchParams();
  const feld = suche.get("feld");

  useEffect(() => {
    if (!feld || !bereit) return;
    /* Nach dem Aufbau, nicht währenddessen: der Rahmen ist erst gesetzt, wenn
       der Browser einmal gezeichnet hat. */
    const id = window.requestAnimationFrame(() => {
      const ziel = document.querySelector<HTMLElement>(`[name^="${CSS.escape(feld)}"]`);
      if (!ziel) return;
      ziel.scrollIntoView({ block: "center", behavior: "smooth" });
      ziel.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [feld, bereit]);

  return feld;
}
