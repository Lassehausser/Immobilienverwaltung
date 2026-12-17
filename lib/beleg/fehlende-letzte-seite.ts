// Wann eine fehlende letzte Seite eines Bescheids die Uebernahme nicht anhaelt.
// ADR 0513, schraenkt ADR 0478, Punkt 4 ein. Issue #1746.
//
// Seit ADR 0478 haelt jede fehlende Seite eine Uebernahme ohne Klick auf. Im
// Testlauf vom 2026-11-10 waren das fast nur Bescheide „Seite 1 von 2“, deren
// Summe auf Seite 1 aufging; die Rueckseite trug die Rechtsbehelfsbelehrung.
// Lasse am 2026-11-16/17: sie haelt nicht mehr an, wenn **alles** gilt:
//
//   1. das Dokument ist ein Bescheid, keine Rechnung;
//   2. die gelesenen Zeilen ergeben auf den Cent den Betrag, und der Betrag
//      ist klar gelesen;
//   3. es fehlen nur die letzten Seiten, keine aus der Mitte;
//   4. auf den vorhandenen Seiten zeigt nichts auf weitere Betraege
//      („Uebertrag“, „Fortsetzung auf Seite 2“ und aehnliche).
//
// Sonst bleibt es bei ADR 0478. Statt des Hinweises mit „pruefen“ steht dann
// ein leiser Satz am Dokument (`seite_entbehrlich` in lib/meldungen.ts).
//
// Rein: keine Datenbank, kein Netz, keine Uhr. Gerechnet wird nicht; die
// Summenprobe ist `summenpruefung` aus lib/zeilensumme.ts, ganze Cent.

import { fehlendeSeiten, seitennummer, type Seitenluecke } from './zusammenfuegen.ts';
import { seitenangabe, SEITENWECHSEL } from './gruppierung.ts';
import { summenpruefung } from '../zeilensumme.ts';

/**
 * Die Arten, die als Bescheid gelten. Heute nur eine: Grundsteuer,
 * Abfallgebuehren und Grundbesitzabgaben werden alle als `gebuehrenbescheid`
 * gelesen. Eine Rechnung nie, auch nicht eine mit „Gebuehr“ im Namen: ihre
 * Rueckseite traegt oefter Positionen (Lasse, 2026-11-16).
 */
const BESCHEIDE: ReadonlySet<string> = new Set(['gebuehrenbescheid']);

/** Ob eine Dokumentart ein Bescheid ist (Bedingung 1). */
export function istBescheid(art: string | null | undefined): boolean {
  return art !== null && art !== undefined && BESCHEIDE.has(art);
}

/** Die Seiten eines Dokuments einzeln, auch wo eine Datei mehrere traegt; wie in zusammenfuegen.ts. */
function einzelseiten(seiten: readonly string[]): string[] {
  return seiten.flatMap((s) => s.split(SEITENWECHSEL)).map((s) => s.trim()).filter((s) => s !== '');
}

/**
 * Die fehlenden Seitenzahlen, wenn nur die letzten fehlen, sonst null
 * (Bedingung 3).
 *
 * Nur bei einer Luecke mit bekannten Seitenzahlen (`fehlen`), die ohne Sprung
 * hinter der hoechsten vorhandenen Seite liegt: „Seite 1 von 3“ ohne 2 und 3.
 * Fehlt eine Seite aus der Mitte oder vom Anfang („Seite 2 von 8“ allein),
 * oder ist nur die Anzahl sicher (`zu_wenige`), null.
 */
export function fehlenNurDieLetzten(seiten: readonly string[], luecke: Seitenluecke | null): number[] | null {
  if (luecke === null || luecke.art !== 'fehlen' || luecke.seiten.length === 0) return null;
  const fehlen = [...luecke.seiten].sort((a, b) => a - b);
  for (let i = 1; i < fehlen.length; i += 1) {
    if (fehlen[i] !== fehlen[i - 1] + 1) return null;
  }
  const nummern = einzelseiten(seiten).map((s) => seitenangabe(s)?.seite ?? seitennummer(s));
  if (nummern.length === 0 || nummern.some((n) => n === null)) return null;
  const hoechste = Math.max(...(nummern as number[]));
  return fehlen[0] > hoechste ? fehlen : null;
}

/**
 * Was auf einer Seite auf weitere Betraege zeigt (Bedingung 4). Lieber einmal
 * zu oft angehalten als eine halbe Summe uebernommen: auch eine Zwischensumme
 * zaehlt, und „Fortsetzung“ gleich wohin.
 *
 * Nicht dabei: „Rechtsbehelfsbelehrung … siehe Rueckseite“, „Telefonnummern:
 * siehe Rueckseite“ und Faelligkeiten auf der Rueckseite. Faelligkeiten teilen
 * den Betrag der ersten Seite nur auf (Pruefung an den gesicherten Laeufen vom
 * 2026-11-17: an keiner vorhandenen Rueckseite standen Kosten, die auf der
 * ersten fehlten).
 */
const VERWEIS_AUF_BETRAEGE: readonly RegExp[] = [
  /(?<!\p{L})(?:ü|ue)bertrag(?!\p{L})/iu,
  /(?<!\p{L})fortsetzung(?!\p{L})/iu,
  /(?<!\p{L})zwischensumme(?!\p{L})/iu,
  /(?<!\p{L})bitte\s+wenden(?!\p{L})/iu,
  /(?<!\p{L})b\.\s?w\.(?=\s|$)/iu,
  /(?<!\p{L})(?:weitere|folgende|(?:ü|ue)brige)\s+(?:positionen|betr(?:ä|ae)ge|kosten|geb(?:ü|ue)hren|abgaben|leistungen|forderungen)(?!\p{L})/iu,
  /(?<!\p{L})(?:summe|gesamtsumme|gesamtbetrag|endbetrag|betrag|betr(?:ä|ae)ge|positionen|kosten|geb(?:ü|ue)hren|abgaben|berechnung|abrechnung|festsetzung|forderung(?:en)?)(?!\p{L})[^\n]{0,60}?(?<!\p{L})(?:siehe|s\.|auf|n(?:ä|ae)chste[nr]?|folgende[nr]?)\s+(?:(?:der|die|den)\s+)?(?:r(?:ü|ue)ckseite|seite\s*\d+|n(?:ä|ae)chste[nr]?\s+seite|folgeseite)(?!\p{L})/iu,
];

/** Ob eine der vorhandenen Seiten auf weitere Betraege zeigt (Bedingung 4). */
export function verweistAufWeitereBetraege(seiten: readonly string[]): boolean {
  return einzelseiten(seiten).some((s) => VERWEIS_AUF_BETRAEGE.some((muster) => muster.test(s)));
}

/**
 * Ob die gelesenen Zeilen auf den Cent den Betrag ergeben (Bedingung 2, erster
 * Teil). Die Zeilen sind die Betraege, wie sie auf dem Blatt gelesen sind,
 * nicht die der Vorbelegung: bei einer einzigen Zeile traegt die Vorbelegung
 * den Rechnungsbetrag selbst, und die Probe ginge immer auf.
 *
 * Ohne Zeile, mit einer Zeile ohne Betrag oder ohne Betrag des Dokuments:
 * keine Probe, also nein.
 */
export function summeGehtAuf(zeilenbetraege: readonly (number | null)[], betragCent: number | null): boolean {
  if (zeilenbetraege.length === 0) return false;
  const probe = summenpruefung(
    zeilenbetraege.map((betragCent) => ({ betragCent, kostenartCode: null, imUmlegbarenAbschnitt: false })),
    betragCent,
  );
  return probe !== null && probe.ohneBetrag === 0 && probe.differenzCent === 0;
}

/** Was die Entscheidung braucht, ohne die Betraege. */
export type Seitenlage = {
  /** Die geltende Dokumentart. */
  art: string | null;
  /** Die Seitentexte des Dokuments in Leserichtung, wie fuer `fehlendeSeiten`. */
  seiten: readonly string[];
  /** Ob die Paragraphen gelesen werden (nur am Mietvertrag), wie fuer `fehlendeSeiten`. */
  paragraphen?: boolean;
};

/**
 * Die fehlenden letzten Seiten, wenn die Bedingungen 1, 3 und 4 gelten, sonst
 * null. Die Vorpruefung ohne Betraege: nur wo sie etwas nennt, lohnt sich die
 * Lesung des Betrags (`entbehrlicheSeiten`).
 */
export function kommtOhneLetzteSeiteInFrage(lage: Seitenlage): number[] | null {
  if (!istBescheid(lage.art)) return null;
  const letzte = fehlenNurDieLetzten(lage.seiten, fehlendeSeiten(lage.seiten, { paragraphen: lage.paragraphen }));
  if (letzte === null) return null;
  return verweistAufWeitereBetraege(lage.seiten) ? null : letzte;
}

/**
 * Die fehlenden Seiten, die fuer die Abrechnung nicht noetig sind, oder null,
 * wenn es bei ADR 0478 bleibt. ADR 0513.
 *
 * Nicht null nur, wenn alle vier Bedingungen gelten. Dann haelt die Luecke die
 * Uebernahme nicht an, und am Dokument steht statt des Hinweises der Satz
 * `seite_entbehrlich`.
 */
export function entbehrlicheSeiten(
  lage: Seitenlage & {
    /** Ob der Betrag des Dokuments klar gelesen ist (kein `bruttobetrag` in `unklar`). */
    betragKlar: boolean;
    /** Der Betrag des Dokuments, in Cent. */
    betragCent: number | null;
    /** Die Zeilenbetraege vom Blatt, in Cent, in der Reihenfolge der Lesung. */
    zeilenbetraege: readonly (number | null)[];
  },
): number[] | null {
  const letzte = kommtOhneLetzteSeiteInFrage(lage);
  if (letzte === null || !lage.betragKlar) return null;
  return summeGehtAuf(lage.zeilenbetraege, lage.betragCent) ? letzte : null;
}
