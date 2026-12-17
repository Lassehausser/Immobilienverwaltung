/* ===========================================================================
   Welche Angaben am Abschluss einen Blick verdienen.

   Die Prüfseite zeigt jede Angabe, mit der gerechnet wird (ADR 0217). Eine
   Seite, die jedes Mal gleich aussieht, wird durchgeklickt; deshalb nennt sie
   oben die Zahl der Angaben, die man ansehen sollte, und markiert sie an Ort
   und Stelle. Sie halten nicht auf - aufgehalten wird nur von dem, was fehlt
   (`vollstaendigkeit.ts`).

   Zwei Gründe, und nur diese:

   - **unsicher gelesen**: die Angabe kommt aus einem Vertrag, und der
     Feldabgleich (ADR 0173) sagt nicht `klar`. Dieselbe Regel wie beim
     Überspringen des Mieterschritts (`components/leseguete.ts`, ADR 0202).
     Eine Angabe ohne Abgleichzeile ist „nicht feststellbar" und wird hier
     nicht markiert - sie ist nicht unsicher, es fehlt nur die Auskunft.
   - **auffällig**: zwei Werte, die selten stimmen, wenn sie dastehen. Keine
     Vorauszahlung, ein Mietbeginn nach heute. Vorschlag vom 2026-09-29,
     festgehalten in ADR 0217 als offener Punkt. Bis zum 2026-10-08 zaehlte
     auch eine Einheit ohne Wohnflaeche; seit ADR 0318, Punkt 5 (#786) fragt
     erst die Abrechnung nach ihr, wenn nach Flaeche verteilt wird. Eine
     gelesene, aber unsicher gelesene Flaeche bleibt markiert.

   Hat der Vermieter einen Block über die Änderungskarte gespeichert, hat er
   ihn angesehen: seine Markierungen fallen weg, auch wenn der Wert derselbe
   blieb. Der Feldabgleich weiß davon nichts - er hält die Lesung fest, nicht
   den Blick darauf.

   **Ein auf dem Prüfbildschirm übernommener Vertrag ist angesehen.** Bis zum
   2026-10-01 stand auch dann „unsicher gelesen" am Abschluss, wenn der
   Vermieter genau diese Werte schon im Mieterschritt gesehen und mit
   „Übernehmen" bestätigt hatte (Nico: „ich habe mir die Werte doch schon im
   Mieter-Screen angeschaut"). Der Server führt das am Blatt
   (`uebernahme: "geprueft"`, `vom_nutzer_geprueft`); für solche Blätter
   entfällt „unsicher gelesen". Das Auffällige bleibt: es fragt nicht, wie
   sicher gelesen wurde, sondern ob der Wert selbst stimmen kann.

   Rein und ohne Zustand. Keine Zahl wird gerechnet, nur verglichen.
   =========================================================================== */

import { herkunftFuer } from "@/components/leseguete";
import type { Feldabgleich, Mietverhaeltnis, Objekt } from "@/app/anbindung";

/** Welche Zeile eines Blocks gemeint ist. */
export type Stelle =
  | { art: "objekt"; objektId: string; zeile: "anschrift" }
  | { art: "einheit"; einheitId: string; zeile: "wohnflaeche" }
  | { art: "mietverhaeltnis"; mietverhaeltnisId: string; zeile: "name" | "mietzeit" | "vorauszahlung" };

export type Ansehen = { stelle: Stelle; grund: string };

/** Der Schlüssel, unter dem ein gespeicherter Block als angesehen gilt. */
export const angesehenObjekt = (objektId: string) => `o:${objektId}`;
export const angesehenEinheit = (einheitId: string) => `e:${einheitId}`;
/* Nicht über die Kennung des Mietverhältnisses: der Server legt die
   Mietverhältnisse einer Einheit beim Speichern neu an, und die Kennung ist
   danach eine andere. Einheit und Beginn überleben das Speichern. */
export const angesehenMietverhaeltnis = (einheitId: string, beginn: string) => `m:${einheitId}|${beginn}`;

const UNSICHER = "unsicher gelesen";

/* Die Namen der Felder im Feldabgleich, je Zeile der Prüfseite
   (`vergleicheVertrag` in lib/server/feldabgleich.ts, Beschriftungen in
   components/feldabgleich.tsx). */
const FELDER_MV: Record<"name" | "mietzeit" | "vorauszahlung", string[]> = {
  name: ["mieter_vorname", "mieter_nachname"],
  mietzeit: ["beginn", "ende"],
  vorauszahlung: ["vorauszahlung_betriebskosten_cent", "vorauszahlung_heizkosten_cent"],
};
const FELDER_WOHNFLAECHE = ["wohnflaeche_hundertstel"];
const FELDER_ANSCHRIFT = ["objekt_strasse", "objekt_hausnummer", "objekt_plz", "objekt_ort"];

function unsicher(mv: Mietverhaeltnis, abgleiche: Map<string, Feldabgleich>, felder: string[], geprueft: ReadonlySet<string>): boolean {
  if (mv.beleg_id === null) return false;
  if (geprueft.has(mv.beleg_id)) return false;
  const abgleich = abgleiche.get(mv.beleg_id) ?? null;
  return felder.some((f) => herkunftFuer(mv, abgleich, f) === "unklar");
}

function letzte<T extends { gueltig_ab: string }>(stufen: T[]): T | null {
  return [...stufen].sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1)).pop() ?? null;
}

/**
 * Die Angaben, die einen Blick verdienen, in der Reihenfolge der Seite.
 *
 * `heute` als JJJJ-MM-TT, übergeben und nicht gelesen. `angesehen` enthält
 * die Schlüssel der Blöcke, die in dieser Sitzung gespeichert wurden,
 * `geprueft` die Kennungen der Blätter, die der Vermieter auf dem
 * Prüfbildschirm übernommen hat.
 */
export function ansehen(
  objekte: Objekt[],
  abgleiche: Map<string, Feldabgleich>,
  heute: string,
  angesehen: ReadonlySet<string> = new Set(),
  geprueft: ReadonlySet<string> = new Set(),
): Ansehen[] {
  const raus: Ansehen[] = [];

  for (const o of objekte) {
    const alleMv = o.einheiten.flatMap((e) => e.mietverhaeltnisse);
    if (!angesehen.has(angesehenObjekt(o.id)) && alleMv.some((mv) => unsicher(mv, abgleiche, FELDER_ANSCHRIFT, geprueft))) {
      raus.push({ stelle: { art: "objekt", objektId: o.id, zeile: "anschrift" }, grund: UNSICHER });
    }

    for (const e of o.einheiten) {
      if (!angesehen.has(angesehenEinheit(e.id))) {
        if (e.wohnflaeche_m2 !== null && e.mietverhaeltnisse.some((mv) => unsicher(mv, abgleiche, FELDER_WOHNFLAECHE, geprueft))) {
          raus.push({ stelle: { art: "einheit", einheitId: e.id, zeile: "wohnflaeche" }, grund: UNSICHER });
        }
      }

      for (const mv of e.mietverhaeltnisse) {
        if (angesehen.has(angesehenMietverhaeltnis(e.id, mv.beginn))) continue;
        const stelle = (zeile: "name" | "mietzeit" | "vorauszahlung"): Stelle =>
          ({ art: "mietverhaeltnis", mietverhaeltnisId: mv.id, zeile });

        if (unsicher(mv, abgleiche, FELDER_MV.name, geprueft)) raus.push({ stelle: stelle("name"), grund: UNSICHER });

        if (mv.beginn && mv.beginn > heute) raus.push({ stelle: stelle("mietzeit"), grund: "beginnt nach heute" });
        else if (unsicher(mv, abgleiche, FELDER_MV.mietzeit, geprueft)) raus.push({ stelle: stelle("mietzeit"), grund: UNSICHER });

        /* Eine Stufe mit 0 ist eine Angabe - „nichts vorausgezahlt" (ADR 0200).
           Auffällig ist sie trotzdem: meistens heißt sie, dass niemand
           nachgesehen hat. Fehlt die Stufe ganz, ist das eine Lücke und
           steht in der Liste darüber. */
        const vz = letzte(mv.vorauszahlungen);
        if (vz && vz.betriebskosten_cent === 0 && vz.heizkosten_cent === 0) {
          raus.push({ stelle: stelle("vorauszahlung"), grund: "keine Vorauszahlung" });
        } else if (unsicher(mv, abgleiche, FELDER_MV.vorauszahlung, geprueft)) {
          raus.push({ stelle: stelle("vorauszahlung"), grund: UNSICHER });
        }

        /* Die Personenzahl steht seit ADR 0338 nicht mehr am Abschluss
           (Issue #915); was dort nicht steht, wird nicht markiert. */
      }
    }
  }

  return raus;
}

/** Der Grund an einer Zeile, oder null. */
export function grundAn(liste: Ansehen[], gesucht: Stelle): string | null {
  const treffer = liste.find((a) => {
    const s = a.stelle;
    if (s.art !== gesucht.art || s.zeile !== gesucht.zeile) return false;
    if (s.art === "objekt" && gesucht.art === "objekt") return s.objektId === gesucht.objektId;
    if (s.art === "einheit" && gesucht.art === "einheit") return s.einheitId === gesucht.einheitId;
    if (s.art === "mietverhaeltnis" && gesucht.art === "mietverhaeltnis") return s.mietverhaeltnisId === gesucht.mietverhaeltnisId;
    return false;
  });
  return treffer?.grund ?? null;
}
