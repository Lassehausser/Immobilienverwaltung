// Wie eine Einheit heisst, an einer Stelle (Nico, 2026-11-10).
//
// In jeder Auswahl einer Einheit: erst wer dort wohnt, in Klammern die Lage,
// „Anna Muster (EG links)“ (#1601, Lasse, 2026-11-09; #918, Notiz 42). Vorher
// schrieb jeder Bildschirm sie anders: „Anna Muster – EG links“, „EG links –
// Anna Muster“ oder nur „EG links“. Wer dort wohnt, sagt der Server: heute
// das Mietverhaeltnis mit `aktuell`, fuer eine eigene Abrechnung
// `einheiten_im_zeitraum`, nie der heutige. Hier wird nur zusammengesetzt,
// verglichen oder gerechnet wird nichts.
//
// `components/__tests__/einheit-ein-name.test.ts` haelt fest, dass keine
// Auswahl und kein Ersatzname „Einheit N“ daneben selbst gebaut wird.

import type { Abrechnungsvorschlag } from "@/app/anbindung";

type ImZeitraum = NonNullable<Abrechnungsvorschlag["einheiten_im_zeitraum"]>;

/** Wer vor der Lage steht: Namen, ausdruecklich Leerstand, oder niemand. */
export type Bewohner = readonly string[] | "leerstand" | null;

type Person = { vorname?: string | null; nachname?: string | null };
type MitMietern = {
  hauptmieter?: Person | null;
  mieter?: readonly (Person & { rolle?: string | null })[];
};
type Waehlbar = {
  bezeichnung: string;
  mietverhaeltnisse?: readonly (MitMietern & { aktuell?: boolean })[];
};

/** Die Lage, ohne Lage „Einheit N“ (N zaehlt ab 1). */
export function einheitName(bezeichnung: string, nr: number): string {
  return bezeichnung.trim() || `Einheit ${nr}`;
}

function vollerName(p: Person | null | undefined): string {
  return p ? [p.vorname, p.nachname].map((t) => (t ?? "").trim()).filter(Boolean).join(" ") : "";
}

/* Alle Mieter eines Mietverhaeltnisses, der Hauptmieter zuerst (#1653,
   Punkt 4). Ohne Liste `mieter` nur der Hauptmieter. */
function personen(mv: MitMietern): string[] {
  const liste = mv.mieter && mv.mieter.length > 0
    ? [...mv.mieter.filter((m) => m.rolle === "hauptmieter"), ...mv.mieter.filter((m) => m.rolle !== "hauptmieter")]
    : [mv.hauptmieter];
  return [...new Set(liste.map(vollerName).filter(Boolean))];
}

/** Alle Mieter des aktuellen Mietverhaeltnisses. Ohne aktuelles nichts:
    ob die Einheit leer steht, sagt der Server so nicht (#1601). */
export function mieterHeute(e: Waehlbar): Bewohner {
  const mv = (e.mietverhaeltnisse ?? []).find((m) => m.aktuell === true);
  const namen = mv ? personen(mv) : [];
  return namen.length > 0 ? namen : null;
}

/** Wer am Leistungstag dort wohnte (#1653, Punkt 4): die Mietverhaeltnisse
    in der Reihenfolge, die der Aufrufer schon gewaehlt hat (ueber
    `zeitraeumeJeMieter` aus dem Kern), je eines mit allen Mietern, mehrere
    mit „danach“: „Anna Muster und Ben Muster, danach Carl Beispiel“.
    Ohne Mietverhaeltnis niemand. */
export function mieterDerVertraege(mvs: readonly MitMietern[]): Bewohner {
  /* Dieselben Mieter in zwei Vertraegen hintereinander (etwa nach einer
     Verlaengerung) stehen einmal da, nicht „A, danach A“. */
  const teile = mvs.map((mv) => personen(mv)).filter((n) => n.length > 0).map(namen)
    .filter((t, i, alle) => i === 0 || t !== alle[i - 1]);
  return teile.length > 0 ? [teile.join(", danach ")] : null;
}

/** Wer im Zeitraum einer Abrechnung dort wohnte, wie der Server es sagt.
    Ohne Mietverhaeltnis, ohne Zeitraum oder ohne Angabe (Nachbau) niemand. */
export function mieterImZeitraum(einheitId: string, imZeitraum: ImZeitraum | undefined): Bewohner {
  const z = imZeitraum?.find((x) => x.einheit_id === einheitId);
  if (z?.stand === "vermietet" && z.mieter.length > 0) return z.mieter;
  if (z?.stand === "leerstand") return "leerstand";
  return null;
}

/** „Anna Muster (EG links)“, „Anna Muster und Ben Muster (EG links)“,
    „Leerstand (EG links)“, ohne Bewohner „EG links“, ohne Lage „Einheit 3“.
    Ohne Angabe, wer dort wohnt, gelten die heutigen Mieter. */
export function einheitWahltext(e: Waehlbar, nr: number, wer: Bewohner = mieterHeute(e)): string {
  const lage = einheitName(e.bezeichnung, nr);
  if (wer === "leerstand") return `Leerstand (${lage})`;
  if (wer && wer.length > 0) return `${namen(wer)} (${lage})`;
  return lage;
}

function namen(mieter: readonly string[]): string {
  return mieter.length === 1 ? mieter[0] : `${mieter.slice(0, -1).join(", ")} und ${mieter[mieter.length - 1]}`;
}
