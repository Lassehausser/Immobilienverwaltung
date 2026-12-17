// Ist der Abrechnungsdienst einer Hausgeldabrechnung dieselbe
// Verbrauchserfassung, die der Messdienst schon abrechnet? ADR 0360, Issue #858.
//
// Eine Hausgeldabrechnung fuehrt eine Zeile „Abrechnungsdienst“, und der
// Katalog fragt dazu, ob sie umgelegt wird (ADR 0317). Ergibt der Betrag der
// ganzen Gemeinschaft (Spalte „Gesamt“) auf den Cent einen Posten der
// Verbrauchserfassung der Messdienstabrechnung desselben Hauses und Zeitraums,
// oder die Summe dieser Posten, ist es dieselbe Leistung. Dann schlaegt die
// Rueckfrage vor, sie nicht umzulegen, und nennt beide Betraege.
//
// **Woher die Posten kommen.** Aus den Gesamtkosten der Liegenschaft und seit
// dem 2026-10-14 aus ihren Unterposten (`gesamtkosten_posten`, ADR 0360,
// Folgen): Techem fuehrt die Verbrauchserfassung nicht als eigene Gruppe,
// sondern innerhalb der Heiz- und der Kaltwasserkosten. Lasse: „ja
// unterposten mitlesen aber in der kostenaufstellung zusammenlegen“. Aus den
// Unterposten entsteht deshalb nie eine Kostenzeile und kein Betrag je
// Wohnung; sie werden hier nur verglichen.
//
// **Ein Vorschlag und keine Antwort.** Hier wird nichts gesetzt; die Antwort
// bleibt beim Bestaetigen Pflicht (`klaerungsmaengel`, ADR 0317 Punkt 3).
// Ist der Betrag nicht gleich, gibt es nichts, auch keinen schwaecheren
// Hinweis (ADR 0360, Punkt 3).
//
// **Verglichen wird im Code, kein Modell entscheidet** (Regel 3). Das Modell
// hat die Betraege abgeschrieben; was daraus folgt, entscheidet der Vergleich
// in ganzen Cent. Die Bezeichnung waehlt nur aus, welche Posten verglichen
// werden; ob der Vorschlag kommt, entscheidet allein der Betrag.
//
// Rein: keine Datenbank, kein Client, keine Uhr. Nur am Server zu benutzen,
// weil die Wortliste nicht in den Browser gehoert (ADR 0146). Wann die Regel
// gilt und woher die Messdienstabrechnungen kommen, steht in
// lib/server/belegentwurf.ts.

import { deuteKostenart, vergleichsform } from './beleg/zuordnung.ts';
import { istTag } from './betragsherkunft.ts';
import { betragVomBlattZuCent, centZuEuro } from './geld-text.ts';
import { satzZu } from './meldungen.ts';
import type { NichtUmlegenVorschlag } from './vertrag.ts';

export type { NichtUmlegenVorschlag };

/** Die Kostenart, an der die Regel gilt. */
export const ABRECHNUNGSDIENST = 'abrechnungsdienst';

/**
 * Was ein Posten der Gesamtkosten des Messdienstes heissen muss, damit er
 * zur Verbrauchserfassung zaehlt, ueber die Wortliste hinaus.
 *
 * „Verbrauchserfassung“ steht in lib/beleg/zuordnung-worte.json bei keiner
 * Kostenart, und im Repository ist kein Blatt verzeichnet, auf dem es so
 * steht. Gesehen ist es auf der Techem-Abrechnung des Laufs vom 2026-10-06
 * („Verbrauchserfassung“ unter den weiteren Heizungsbetriebskosten,
 * „Verbrauchserfassung KW“ beim Kaltwasser), und die liegt nicht im Bestand
 * der Wortliste. Deshalb hier und nicht dort: ein Eintrag in der Wortliste
 * wuerde auch jede Rechnungszeile mit diesem Wort auf eine Kostenart setzen,
 * und dafuer ist nichts gemessen. „Ablesung“ steht schon in der Wortliste,
 * beim Messdienst, und zaehlt darueber.
 */
const WORTE_DER_VERBRAUCHSERFASSUNG = ['verbrauchserfassung'] as const;

/**
 * Die Kostenarten der Wortliste, deren Posten zur Verbrauchserfassung zaehlen:
 * der blosse „Abrechnungsservice“ oder „Abrechnungsdienst“ und der
 * „Abrechnungsservice Heizung“ oder „Kosten der Heizkostenabrechnung“, also
 * die Leistung des Messdienstes selbst. Nicht die Geraetemiete und nicht die
 * Wartung: ob der Vergleich fuer sie gilt, ist offen (ADR 0360, Offene Punkte).
 */
const KOSTENARTEN_DER_VERBRAUCHSERFASSUNG: ReadonlySet<string> = new Set([ABRECHNUNGSDIENST, 'messdienst']);

/** Ein Posten der Gesamtkosten einer Messdienstabrechnung, wie gelesen. */
export type GelesenerGesamtposten = {
  kostenart_text?: string | null;
  betrag?: string | null;
};

/** Eine Messdienstabrechnung des Hauses, mit dem, was ihre Lesung traegt. */
export type Messdienstkandidat = {
  beleg_id: string;
  /** Der Abrechnungszeitraum, JJJJ-MM-TT, oder null. */
  von: string | null;
  bis: string | null;
  /** Die Gesamtkosten der Liegenschaft je Kostenart, roh aus der Lesung. Null: nicht gelesen. */
  gesamtkosten: readonly GelesenerGesamtposten[] | null;
  /**
   * Die Unterposten innerhalb der Gesamtkosten (`gesamtkosten_posten`, seit
   * ADR 0360, Folgen 2026-10-14). Fehlt oder null bei einer aelteren Lesung.
   */
  unterposten?: readonly GelesenerUnterposten[] | null;
};

/** Ein Unterposten der Gesamtkosten, wie gelesen. */
export type GelesenerUnterposten = {
  gruppe?: string | null;
  bezeichnung?: string | null;
  betrag?: string | null;
};

/** Die Zeile der Hausgeldabrechnung, um die es geht. */
export type Hausgeldzeile = {
  kostenart_code: string | null;
  /** Der Betrag der Spalte „Gesamt“, als Text in der Schreibweise des Blattes. */
  gesamtbetrag: string | null | undefined;
  /** Der Leistungszeitraum der Zeile, JJJJ-MM-TT. */
  von: string | null;
  bis: string | null;
};

/** Ob eine Bezeichnung vom Blatt zur Verbrauchserfassung gehoert. */
export function istVerbrauchserfassung(bezeichnung: string | null | undefined): boolean {
  if (typeof bezeichnung !== 'string' || bezeichnung.trim() === '') return false;
  const form = vergleichsform(bezeichnung);
  if (WORTE_DER_VERBRAUCHSERFASSUNG.some((w) => form.includes(w))) return true;
  const code = deuteKostenart(bezeichnung).code;
  return code !== null && KOSTENARTEN_DER_VERBRAUCHSERFASSUNG.has(code);
}

/**
 * Die Posten der Verbrauchserfassung einer Messdienstabrechnung, in Cent, in
 * der Reihenfolge des Blattes. `vollstaendig` ist falsch, wenn ein Posten
 * dazugehoert, dessen Betrag nicht zu lesen war: dann laesst sich die Summe
 * nicht bilden, ein einzelner Posten aber weiter vergleichen.
 */
export function postenDerVerbrauchserfassung(
  gesamtkosten: readonly GelesenerGesamtposten[] | null,
  unterposten: readonly GelesenerUnterposten[] | null = null,
): { posten: { bezeichnung: string; cent: number }[]; vollstaendig: boolean } {
  const posten: { bezeichnung: string; cent: number }[] = [];
  let vollstaendig = true;
  const nimm = (bezeichnung: string | null | undefined, betrag: string | null | undefined) => {
    if (!istVerbrauchserfassung(bezeichnung)) return;
    const cent = betragVomBlattZuCent(betrag ?? null);
    if (cent === null) {
      vollstaendig = false;
      return;
    }
    const name = (bezeichnung as string).trim();
    // Steht derselbe Posten mit demselben Betrag schon unter den Gesamtkosten,
    // hat ihn das Modell zweimal abgeschrieben; gezaehlt wird er einmal.
    if (posten.some((p) => p.cent === cent && vergleichsform(p.bezeichnung) === vergleichsform(name))) return;
    posten.push({ bezeichnung: name, cent });
  };
  for (const g of gesamtkosten ?? []) nimm(g?.kostenart_text, g?.betrag);
  // Die Unterposten nach den Gesamtkosten, in der Reihenfolge des Blattes.
  // Sie waehlen nur aus, was verglichen wird; verteilt wird nichts aus ihnen.
  for (const u of unterposten ?? []) nimm(u?.bezeichnung, u?.betrag);
  return { posten, vollstaendig };
}

/** Ob der Zeitraum des Messdienstes den der Zeile umfasst oder ihm gleicht. */
function umfasst(md: { von: string | null; bis: string | null }, z: { von: string; bis: string }): boolean {
  return istTag(md.von) && istTag(md.bis) && md.von <= z.von && md.bis >= z.bis;
}

/**
 * Der Vorschlag „nicht umlegen“ zu einer Zeile der Hausgeldabrechnung, oder
 * null. ADR 0360. Rein.
 *
 * - Nur an der Kostenart Abrechnungsdienst, und nur mit lesbarem Betrag der
 *   Spalte „Gesamt“. Der Anteil der Wohnung wird nie verglichen: er ist nach
 *   einem anderen Schluessel geteilt und traefe den Betrag des Messdienstes
 *   nie (ADR 0360, Begruendung).
 * - Die Messdienstabrechnung: die eine unter `messdienste`, deren Zeitraum
 *   den der Zeile umfasst oder ihm gleicht. Passen keine oder mehrere, kein
 *   Vorschlag: welche gemeint ist, waere geraten.
 * - Gleich auf den Cent einem Posten der Verbrauchserfassung, sonst der Summe
 *   aller ihrer Posten. Posten sind die Gesamtkosten und ihre Unterposten,
 *   deren Bezeichnung zur Verbrauchserfassung gehoert. Ohne solche Posten
 *   kein Vorschlag.
 */
export function nichtUmlegenVorschlag(
  zeile: Hausgeldzeile,
  messdienste: readonly Messdienstkandidat[],
): NichtUmlegenVorschlag | null {
  if (zeile.kostenart_code !== ABRECHNUNGSDIENST) return null;
  const gesamt = betragVomBlattZuCent(zeile.gesamtbetrag ?? null);
  if (gesamt === null || gesamt <= 0) return null;
  if (!istTag(zeile.von) || !istTag(zeile.bis)) return null;
  const zeitraum = { von: zeile.von, bis: zeile.bis };

  const passend = messdienste.filter((m) => umfasst(m, zeitraum));
  if (passend.length !== 1) return null;
  const md = passend[0];

  const { posten, vollstaendig } = postenDerVerbrauchserfassung(md.gesamtkosten, md.unterposten ?? null);
  const einzeln = posten.find((p) => p.cent === gesamt);
  if (einzeln) return vorschlag(md.beleg_id, gesamt, [einzeln]);
  if (posten.length < 2 || !vollstaendig) return null;
  // Eine Summe ganzer Cent, keine Division (Regel 1).
  const summe = posten.reduce((n, p) => n + p.cent, 0);
  return summe === gesamt ? vorschlag(md.beleg_id, gesamt, posten) : null;
}

function vorschlag(
  messdienstBelegId: string,
  gesamt: number,
  posten: { bezeichnung: string; cent: number }[],
): NichtUmlegenVorschlag {
  const werte = {
    betrag: `${centZuEuro(gesamt)} €`,
    posten: posten.length < 2 ? null : aufgezaehlt(posten.map((p) => `${centZuEuro(p.cent)} €`)),
  };
  return {
    messdienst_beleg_id: messdienstBelegId,
    hausgeld_gesamt_cent: gesamt,
    messdienst_cent: posten.reduce((n, p) => n + p.cent, 0),
    posten: posten.map((p) => ({ bezeichnung: p.bezeichnung, cent: p.cent })),
    kennung: 'nicht_umlegen_wie_messdienst',
    werte,
    satz: satzZu('nicht_umlegen_wie_messdienst', werte),
  };
}

/** „a, b und c“. */
function aufgezaehlt(teile: string[]): string {
  return teile.length < 2 ? teile.join('') : `${teile.slice(0, -1).join(', ')} und ${teile[teile.length - 1]}`;
}
