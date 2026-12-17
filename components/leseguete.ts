import { zustandAusMessung } from "./blattpruefer";
import type { Feldabgleich, Feldabgleichzeile, Mietverhaeltnis, Objekt } from "@/app/anbindung";

/* ===========================================================================
   Woher eine Pflichtangabe kommt, und ob man ihr trauen kann. → ADR 0202

   Übersprungen wird ein Schritt nur, wenn jede Pflichtangabe darin entweder
   `klar` gelesen oder nachweislich selbst eingetragen wurde. Eine einzige
   Angabe in einem anderen Zustand hält ihn auf — keine Mehrheitsrechnung,
   kein Sonderfall.

   **Selbst eingetragen ist nicht dasselbe wie klar gelesen.** Wer tippt, hat
   entschieden; bei einer Lesung hat eine Maschine gemessen. Beides lässt
   überspringen, aus verschiedenen Gründen.

   **Eine fehlende Abgleichzeile ist kein Nachweis.** Sie hat mehrere Ursachen:
   alles, was vor ADR 0173 entstanden ist; eine Übernahme, bei der das Ablegen
   schiefging — `halteFest` ist dort ausdrücklich die Nebensache und bricht
   nichts ab; und jeder Weg in den Bestand, den es heute noch nicht gibt. Wo
   sich weder `klar` noch ein eigener Eintrag zeigen lässt, bleibt der Schritt
   stehen: unbekannte Herkunft ist kein Freibrief, sondern ein Grund zu fragen.

   Rein und ohne Zustand. Wer die Daten holt, steht daneben.
   =========================================================================== */

/** Was über eine einzelne Angabe feststeht. */
export type Herkunft =
  /** Vom Modell gelesen, sicher genug und auf dem Blatt wiedergefunden. */
  | "klar"
  /** Der Vermieter hat sie getippt — entweder gab es kein Blatt, oder er hat
      den gelesenen Wert berichtigt oder ergänzt. */
  | "selbst"
  /** Gelesen, aber schwach, gar nicht gefunden oder ohne Beleglage. */
  | "unklar"
  /** Es gibt ein Blatt, aber zu diesem Feld keine Zeile. Nicht feststellbar. */
  | "unbekannt";

/* Die Felder, um die es geht, mit ihrem Namen im Feldabgleich
   (`vergleicheVertrag` in lib/server/feldabgleich.ts): Name und Beginn, die
   Pflichtangaben des Mieterschritts. Der Name steht in zwei Feldern, deshalb
   sind es drei Namen.

   Die Vorauszahlung stand bis zum 2026-10-10 mit in der Liste. Seit ADR 0320
   ist sie im Mieterschritt keine Pflicht mehr, und eine unsicher gelesene
   Vorauszahlung hielt den Schritt trotzdem auf - mit lauter zugeklappten
   Karten und ohne erkennbaren Grund (ADR 0328, Punkt 6). Fehlt sie ganz, holt
   sie den Schritt seit ADR 0328, Punkt 8, auch nicht mehr herbei; erscheint er
   aus anderem Grund, nennt die Karte sie mit "Vorauszahlung eintragen". */
export const PFLICHTFELDER_MIETVERHAELTNIS = [
  "mieter_vorname",
  "mieter_nachname",
  "beginn",
] as const;

/* Wie die Felder am Bildschirm heissen, fuer den Satz an der Karte. */
const FELDNAME: Record<(typeof PFLICHTFELDER_MIETVERHAELTNIS)[number], string> = {
  mieter_vorname: "Vorname",
  mieter_nachname: "Nachname",
  beginn: "Beginn",
};

/**
 * Was eine Abgleichzeile über die Herkunft ihres Feldes sagt.
 *
 * `korrigiert` und `ergaenzt` heißen: der Vermieter hat getippt. `geleert`
 * heißt, er hat den Wert entfernt — dann ist das Feld leer, und darüber
 * entscheidet die Vollständigkeit, nicht diese Regel; hier zählt es als
 * unklar. `bestaetigt` heißt, die Lesung steht, und dann kommt es auf ihre
 * Güte an.
 */
export function herkunftAusZeile(z: Feldabgleichzeile): Herkunft {
  if (z.ausgang === "korrigiert" || z.ausgang === "ergaenzt") return "selbst";
  if (z.ausgang === "geleert") return "unklar";
  return zustandAusMessung(z.gelesen, z.sicherheit, z.verankert, z.fundstelle) === "klar"
    ? "klar"
    : "unklar";
}

/**
 * Die Herkunft einer einzelnen Angabe.
 *
 * Dieselbe Regel wie unten, nur für ein Feld statt für die Pflichtliste — der
 * Mieterschritt markiert auch Angaben, die keine Pflicht sind (Kaution, Miete,
 * Personenzahl). Was aus dem Vertrag kommt, soll man ansehen können, gleich ob
 * die Abrechnung es braucht.
 */
export function herkunftFuer(
  mv: Pick<Mietverhaeltnis, "beleg_id">,
  abgleich: Feldabgleich | null,
  feld: string,
): Herkunft {
  if (mv.beleg_id === null) return "selbst";
  /* Die jüngste Zeile je Feld: eine zweite Übernahme desselben Blattes legt
     eine weitere an, und was zuletzt geschah, gilt. Die Liste kommt vom
     Server in der Reihenfolge, in der sie entstanden ist. */
  const zeilen = (abgleich?.zeilen ?? []).filter((z) => z.feld === feld);
  const letzte = zeilen[zeilen.length - 1];
  return letzte === undefined ? "unbekannt" : herkunftAusZeile(letzte);
}

/**
 * Die Herkunft jeder Pflichtangabe eines Mietverhältnisses.
 *
 * `abgleich` ist der Feldabgleich seines Blattes, oder null. Trägt das
 * Mietverhältnis gar kein Blatt (`beleg_id` null), ist nichts gelesen worden
 * und alles getippt — so sagt es der Kommentar an Migration 0038.
 */
export function herkunftJeFeld(
  mv: Pick<Mietverhaeltnis, "beleg_id">,
  abgleich: Feldabgleich | null,
): Record<string, Herkunft> {
  const raus: Record<string, Herkunft> = {};
  if (mv.beleg_id === null) {
    for (const feld of PFLICHTFELDER_MIETVERHAELTNIS) raus[feld] = "selbst";
    return raus;
  }
  for (const feld of PFLICHTFELDER_MIETVERHAELTNIS) raus[feld] = herkunftFuer(mv, abgleich, feld);
  return raus;
}

/**
 * Ob eine Pflichtangabe im Mieterschritt erledigt ist. → ADR 0328, Punkt 7
 *
 * Erledigt ist, was klar gelesen oder selbst eingetragen ist, und seit dem
 * 2026-10-10 auch, was der Vermieter auf dem Prüfbildschirm bestätigt hat
 * (`ausgang` bestaetigt, korrigiert oder ergaenzt) - gleich, wie sicher es
 * gelesen war. Bis dahin hielt eine bestätigte, aber schwach gelesene Angabe
 * den Schritt auf; im Lauf vom 2026-10-08 waren das 15 von 21 Verträgen, und
 * der Vermieter prüfte ein zweites Mal (#943, Notiz 23). Offen bleiben eine
 * geleerte Angabe und eine ohne Abgleichzeile: dort hat niemand bestätigt.
 *
 * Das ändert ADR 0202 für den Mieterschritt. Die Marke am Feld
 * (`herkunftFuer`) bleibt, wie sie ist.
 */
function erledigtImMieterschritt(
  mv: Pick<Mietverhaeltnis, "beleg_id">,
  abgleich: Feldabgleich | null,
  feld: string,
): boolean {
  if (mv.beleg_id === null) return true;
  const zeilen = (abgleich?.zeilen ?? []).filter((z) => z.feld === feld);
  const letzte = zeilen[zeilen.length - 1];
  if (letzte === undefined) return false;
  return letzte.ausgang === "bestaetigt" || letzte.ausgang === "korrigiert" || letzte.ausgang === "ergaenzt";
}

/** Ob an diesem Mietverhältnis jede Pflichtangabe im Mieterschritt erledigt ist. */
export function mietverhaeltnisKlar(
  mv: Pick<Mietverhaeltnis, "beleg_id">,
  abgleich: Feldabgleich | null,
): boolean {
  return unsichereAngaben(mv, abgleich).length === 0;
}

/**
 * Die Pflichtangaben eines Mietverhältnisses, die im Mieterschritt nicht
 * erledigt sind (`erledigtImMieterschritt`), mit ihrem Namen am Bildschirm. Leer heißt: nichts
 * davon hält den Schritt auf.
 *
 * Der Mieterschritt hält genau diese Karte offen und nennt die Angaben
 * (ADR 0328, Punkt 6; ADR 0202: der Schritt sagt, warum er erscheint).
 */
export function unsichereAngaben(
  mv: Pick<Mietverhaeltnis, "beleg_id">,
  abgleich: Feldabgleich | null,
): string[] {
  return PFLICHTFELDER_MIETVERHAELTNIS
    .filter((f) => !erledigtImMieterschritt(mv, abgleich, f))
    .map((f) => FELDNAME[f]);
}

/**
 * Ob der Mieterschritt übersprungen werden darf.
 *
 * **Zusätzlich zur Vollständigkeit**, nicht an ihrer Stelle:
 * `mietverhaeltnisseVollstaendig` fragt, ob die Angaben dastehen, diese Regel,
 * ob man ihnen trauen kann. Beides muss zutreffen (ADR 0201, ADR 0202).
 *
 * `abgleiche` ist nach Belegkennung abgelegt. Fehlt ein Eintrag zu einem
 * Blatt, das dasteht, gilt er als nicht geladen — und dann hält der Schritt.
 * Ein misslungener Abruf darf nicht wie eine Unbedenklichkeit aussehen.
 */
export function mietverhaeltnisseKlar(
  objekte: Objekt[] | null,
  abgleiche: Map<string, Feldabgleich>,
): boolean {
  if (!objekte || objekte.length === 0) return false;
  const alle = objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse));
  if (alle.length === 0) return false;
  return alle.every((mv) => mietverhaeltnisKlar(mv, mv.beleg_id === null ? null : abgleiche.get(mv.beleg_id) ?? null));
}

/** Die Belegkennungen, zu denen ein Abgleich zu holen ist. Ohne Doppelte. */
export function blaetterImBestand(objekte: Objekt[] | null): string[] {
  const ids = (objekte ?? [])
    .flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse))
    .map((mv) => mv.beleg_id)
    .filter((id): id is string => id !== null);
  return [...new Set(ids)];
}
