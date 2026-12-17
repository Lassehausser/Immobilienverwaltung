import type { Objekt } from "@/app/anbindung";
import type { Luecke } from "@/app/einrichtung/abschluss/vollstaendigkeit";
import { einheitName } from "@/app/texte/einheitwahl";

/* Stand bis zum 2026-10-01 in app/(anwendung)/start/page.tsx; jetzt hier,
   weil auch der Wochenrückblick (components/tagesgruss.tsx) die offenen
   Aufgaben des Starts nennt und dafür die Zahl der Lücken braucht. */

/* Die fehlenden Vorauszahlungen als Karten zum Ergänzen, je Angabe eine
   (Wunsch des Projektinhabers vom 2026-09-30): statt der ganzen Mieterseite
   kommt die eine Frage zum Vermieter, wie auf dem Abschluss (ADR 0207).

   **Ohne Personenzahl** seit der Nachpruefung vom 2026-10-15 (#915): nach
   ADR 0338, Punkt 1 und 3, fragt erst die Abrechnung nach ihr, und nur, wo
   nach Personen verteilt wird. Bis dahin stand jedes Mietverhaeltnis ohne
   Stufe hier als Luecke und die Startseite meldete dringend „ohne sie laesst
   sich nicht abrechnen“ - auch dort, wo die Abrechnung sie nie braucht. */
export function stammdatenLuecken(objekte: Objekt[]): Luecke[] {
  return objekte.flatMap((o) =>
    o.einheiten.flatMap((e, ei) =>
      e.mietverhaeltnisse.flatMap((mv) => {
        const einheit = einheitName(e.bezeichnung, ei + 1);
        const mieter = [mv.hauptmieter.vorname, mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ");
        const text = mieter ? `${einheit}, ${mieter}` : einheit;
        const href = `/objekte/${encodeURIComponent(o.id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}`;
        const ort = { objektId: o.id, einheitId: e.id, mietverhaeltnisId: mv.id };
        const liste: Luecke[] = [];
        if (mv.vorauszahlungen.length === 0) liste.push({ text, href, ziel: { art: "vorauszahlung", ...ort } });
        return liste;
      }),
    ),
  );
}
