// Die Summenprobe eines Mietvertrags (ADR 0084, ADR 0125, ADR 0257).
//
// Eigene Datei seit dem 2026-11-11 (#1649, Punkt 1, Weg a): die Maske des
// Pruefbildschirms fragt sie ueber lib/rechnen.ts mit den eingetippten
// Betraegen, wie die Kautionsregel aus lib/kaution.ts. Bis dahin stand sie
// in lib/beleg/pruefung.ts und wurde einmal beim Lesen gerechnet; ein
// korrigierter Betrag liess ihren Satz stehen. Die Gegenrechnung ruft sie
// weiter von dort, und lib/beleg/pruefung.ts reicht sie unveraendert durch.
//
// Rein. Die Typen kommen aus lib/beleg/pruefung.ts und fallen beim Bauen weg;
// zur Laufzeit liest diese Datei nur lib/beleg/befundtext.ts und
// lib/vorauszahlung-gemeinsam.ts, beide ohne Importe.

import type { Befund, Befundart, Herkunft } from './pruefung.ts';
import { aufzaehlung, inEuro, zeilenbezug } from './befundtext.ts';
import { gemeinsamerBetrag } from '../vorauszahlung-gemeinsam.ts';

/**
 * Die Einstufung nach ADR 0155 fuer die Befunde dieser Probe. `HERKUNFT` in
 * lib/beleg/pruefung.ts nimmt sie von hier, damit sie an einer Stelle steht.
 */
export const HERKUNFT_DER_SUMMENPROBE = {
  vertrag_gesamtmiete: 'werte_widersprechen',
  vertrag_kaltmiete_gerechnet: null,
  vertrag_einmalzahlung_frage: 'nur_auffaellig',
} as const satisfies Partial<Record<Befundart, Herkunft | null>>;

/** Eine Zeile der Summenprobe: was addiert wird, mit ihrem Namen im Satz. */
export type Summenzeile = {
  schluessel: string;
  /** Wie die Zeile in der Aufzaehlung heisst, etwa "Garage Nr. 4". */
  name: string;
  /** Wie die Zeile in einer Frage an sie heisst; sonst `name`. */
  kurz?: string;
  cent: number;
};

/** Was die Summenprobe sagt. */
export type Summenprobe = {
  /** Ob sie laufen konnte: nur, wenn die Gesamtmiete auf dem Blatt steht. */
  geprueft: boolean;
  /** Ob Kaltmiete und Nebenbetraege genau die Gesamtmiete ergeben. */
  bestanden: boolean;
  befunde: Befund[];
  /** Die gerechnete Kaltmiete, wenn keine gelesen ist. ADR 0084. */
  kaltmieteRechnerischCent: number | null;
  /** Die eine Zeile, ohne die die Summe genau aufgeht, oder null. ADR 0257. */
  ohneZeile: string | null;
};

/**
 * Die Summenprobe eines Mietvertrags: ergeben Kaltmiete, Vorauszahlungen und
 * die mitvermieteten Sachen die Gesamtmiete?
 *
 * Nur moeglich, wenn die Gesamtmiete auf dem Blatt steht; sie selbst
 * auszurechnen und dann gegen sich zu halten waere keine Probe.
 *
 * Sie laeuft in **beide** Richtungen. Bis zum 2026-09-11 setzte sie aus,
 * sobald die Kaltmiete fehlte -- und genau das war der Fall, in dem sie
 * gebraucht wurde: Gesamtmiete 1.060,00 und Vorauszahlung 160,00 gelesen, die
 * handschriftliche Kaltmiete von 900,00 in vier Laeufen nicht. Die Differenz
 * stand rechnerisch da, und niemand hat sie gebildet. ADR 0084.
 *
 * Seit dem 2026-09-19 rechnet sie die mitvermieteten Sachen mit. Sie fehlten,
 * und damit war die Probe auf jedem Vertrag falsch, der neben der Wohnung eine
 * Garage oder einen Stellplatz ausweist. ADR 0125, Issue #96.
 *
 * Seit ADR 0257: **geht die Summe genau ohne eine einzige Zeile auf**, ist das
 * kein schwerer Befund, sondern eine Frage an diese Zeile, ob sie zur
 * monatlichen Miete gehoert (`vertrag_einmalzahlung_frage`). Am 2026-10-02
 * stand eine Elektrogeraete-Abloese von 600 Euro als Sache da, und die
 * richtig gelesene Kaltmiete bekam einen roten Satz ueber 1.540 Euro, die
 * niemand vereinbart hatte. Kommen zwei oder mehr Positionen in Frage, auch
 * eine Vorauszahlung mit demselben Betrag, bleibt es beim schweren Befund:
 * welche gemeint waere, ist nicht zu sagen. Was mit der
 * Zeile geschieht, entscheidet der Aufrufer (`ohneZeile`).
 *
 * Wer die Sachen hereingibt, hat Einmalzahlungen schon herausgenommen.
 */
export function summenprobe(e: {
  kaltmieteCent: number | null;
  vorauszahlungBetriebskostenCent: number | null;
  vorauszahlungHeizkostenCent: number | null;
  sachen: readonly Summenzeile[];
  gesamtmieteCent: number | null;
  /**
   * Die Mietbetraege stehen netto, zuzueglich Mehrwertsteuer (ADR 0341). Dann
   * kann die Gesamtmiete brutto dastehen: liegt sie ueber der Summe, ist das
   * kein Widerspruch, und eine Kaltmiete wird nicht zurueckgerechnet.
   */
  brutto?: boolean;
  /**
   * Die Kaltmiete ist geleert, weil sie die Gesamtmiete war
   * (`bereinigeMietbetraege`, Issue #1239). Der Satz sagt dann das und nicht
   * „nicht gelesen“.
   */
  kaltmieteWarGesamtmiete?: boolean;
}): Summenprobe {
  const { kaltmieteCent, gesamtmieteCent, sachen } = e;
  const vzB = e.vorauszahlungBetriebskostenCent;
  const vzH = e.vorauszahlungHeizkostenCent;
  const ohne = { geprueft: false, bestanden: true, befunde: [], kaltmieteRechnerischCent: null, ohneZeile: null };
  if (gesamtmieteCent === null) return ohne;

  const nebenbetraegeCent = (vzB ?? 0) + (vzH ?? 0) + sachen.reduce((summe, s) => summe + s.cent, 0);
  // Was addiert wurde, mit Betrag. ADR 0125 verlangt, dass der Text nennt,
  // was addiert wurde, sonst sucht der Vermieter den Fehler an der falschen
  // Zeile. Die Namen sind die der Zeilen am Pruefbildschirm. ADR 0219.
  const posten = (ohneSchluessel: string | null): string[] => ([
    ['Vorauszahlung Betriebskosten', vzB],
    ['Vorauszahlung Heizkosten', vzH],
    ...sachen.filter((s) => s.schluessel !== ohneSchluessel).map((s) => [s.name, s.cent]),
  ] as [string, number | null][])
    .filter((t): t is [string, number] => t[1] !== null)
    .map(([name, cent]) => `${name} (${inEuro(cent)})`);
  const nebenbetraege = posten(null);

  if (kaltmieteCent !== null) {
    const summe = kaltmieteCent + nebenbetraegeCent;
    if (summe === gesamtmieteCent) return { ...ohne, geprueft: true };
    // Hoechstens um die Mehrwertsteuer darueber (19 %, ein Euro Rundung),
    // gerechnet ohne Division (Durchsicht vom 2026-10-11).
    if (e.brutto && gesamtmieteCent > summe && gesamtmieteCent * 100 <= summe * 119 + 100) {
      return { ...ohne, geprueft: true };
    }
    const kalt = `Kaltmiete (${inEuro(kaltmieteCent)})`;
    // Genau eine Position erklaert den Unterschied, und sie ist eine Sache.
    // Hat eine Vorauszahlung denselben Betrag, ist nicht zu sagen, welche
    // gemeint ist -- am 2026-09-29 stand dieselbe 50 als Vorauszahlung und als
    // sonstige Miete da, und verlesen war die zweite.
    const unterschied = summe - gesamtmieteCent;
    const ohneEine = sachen.filter((s) => s.cent === unterschied);
    const auchVorauszahlung = vzB === unterschied || vzH === unterschied;
    if (ohneEine.length === 1 && !auchVorauszahlung) {
      const zeile = ohneEine[0];
      return {
        geprueft: true,
        bestanden: false,
        kaltmieteRechnerischCent: null,
        ohneZeile: zeile.schluessel,
        befunde: [{
          feld: zeile.schluessel,
          gewicht: 'leicht',
          art: 'vertrag_einmalzahlung_frage',
          herkunft: HERKUNFT_DER_SUMMENPROBE.vertrag_einmalzahlung_frage,
          bezug: zeilenbezug(zeile.schluessel, zeile.cent),
          text: `Ohne „${zeile.kurz ?? zeile.name}“ (${inEuro(zeile.cent)}) ergeben `
            + `${aufzaehlung([kalt, ...posten(zeile.schluessel)])} genau die Gesamtmiete von `
            + `${inEuro(gesamtmieteCent)}. Gehört diese Zeile zur monatlichen Miete?`,
        }],
      };
    }
    return {
      geprueft: true,
      bestanden: false,
      kaltmieteRechnerischCent: null,
      ohneZeile: null,
      befunde: [{
        feld: 'gesamtmiete',
        gewicht: 'schwer',
        art: 'vertrag_gesamtmiete',
        herkunft: HERKUNFT_DER_SUMMENPROBE.vertrag_gesamtmiete,
        text: nebenbetraege.length === 0
          ? `Gelesen wurde nur die ${kalt}; als Gesamtmiete steht ${inEuro(gesamtmieteCent)} da.`
          : `${aufzaehlung([kalt, ...nebenbetraege])} ergeben zusammen ${inEuro(summe)}; `
            + `als Gesamtmiete steht ${inEuro(gesamtmieteCent)} da.`,
      }],
    };
  }

  // Ohne gelesene Vorauszahlung ist die Differenz die ganze Gesamtmiete, und
  // die kann eine Warmmiete sein. Dann gibt es den Befund, aber keinen
  // Vorschlag: ein falscher Vorschlag ist schlimmer als keiner.
  //
  // Die Sachen tragen diese Schwelle **nicht** mit: steht auf dem Blatt nur
  // Gesamtmiete und Garage, ist die Differenz Kaltmiete plus beide
  // Vorauszahlungen und damit wieder eine Warmmiete.
  const vorauszahlungGelesen = vzB !== null || vzH !== null;
  const differenz = gesamtmieteCent - nebenbetraegeCent;
  // Brutto laesst sich keine Kaltmiete zurueckrechnen; der Befund bleibt.
  const gerechnet = !e.brutto && vorauszahlungGelesen && differenz > 0 ? differenz : null;
  // Die Kaltmiete war die Gesamtmiete (Issue #1239): zwei Saetze, ADR 0334.
  const statt = `Als Kaltmiete stand die Gesamtmiete von ${inEuro(gesamtmieteCent)} da. `
    + (gerechnet !== null
      ? `Abzüglich ${aufzaehlung(nebenbetraege)} bleiben rechnerisch ${inEuro(differenz)} als Kaltmiete.`
      : 'Sehen Sie auf dem Dokument nach.');
  return {
    geprueft: true,
    bestanden: false,
    kaltmieteRechnerischCent: gerechnet,
    ohneZeile: null,
    befunde: [{
      feld: 'kaltmiete',
      gewicht: 'schwer',
      art: 'vertrag_kaltmiete_gerechnet',
      herkunft: HERKUNFT_DER_SUMMENPROBE.vertrag_kaltmiete_gerechnet,
      text: e.kaltmieteWarGesamtmiete === true ? statt
        : gerechnet !== null
          ? `Die Kaltmiete wurde nicht gelesen. Als Gesamtmiete stehen ${inEuro(gesamtmieteCent)} da; `
            + `abzüglich ${aufzaehlung(nebenbetraege)} bleiben rechnerisch ${inEuro(differenz)} als Kaltmiete. `
            + 'Sehen Sie auf dem Dokument nach.'
          : `Die Kaltmiete wurde nicht gelesen, obwohl eine Gesamtmiete von ${inEuro(gesamtmieteCent)} dasteht. `
            + 'Sehen Sie auf dem Dokument nach.',
    }],
  };
}

// --- Die Probe am eingetippten Wert (#1649, Punkt 1, Weg a) -----------------

/**
 * Was der Vorschlag fuer die Probe in der Maske mitgibt, aus
 * `Vertragsvorschlag.pruefwerte` (lib/server/vertragsvorschlag.ts). Die
 * Fundstelle gehoert nicht dazu.
 */
export type Pruefwerte = {
  gesamtmiete: { cent: number | null; betraege_zur_wahl?: readonly number[] };
  mehrwertsteuer: boolean;
  weitere_sachen?: readonly { cent: number; leer: number | null }[];
};

/** Was der Vermieter in der Maske stehen hat, in Cent; leer ist null. */
export type Eingetippte = {
  kaltmieteCent: number | null;
  vorauszahlungBetriebskostenCent: number | null;
  vorauszahlungHeizkostenCent: number | null;
  /** Ob der Haken „Betriebs- und Heizkosten in einem Betrag“ gesetzt ist (ADR 0344). */
  gemeinsam: boolean;
  /**
   * Die Betraege der Sachen, wie sie in der Maske stehen: die aus
   * `mietsachen` und die, die der Vermieter aus `mietsachen_leer` doch
   * angelegt hat.
   */
  sachenCent: readonly (number | null)[];
  /** Die Stellen in `mietsachen_leer`, die der Vermieter doch angelegt hat; sie stehen schon in `sachenCent`. */
  angelegteLeere?: readonly number[];
};

/**
 * Ob Kaltmiete, Vorauszahlungen und Sachen aus der Maske genau die
 * Gesamtmiete ergeben, nach derselben Probe wie am Server. Rein.
 *
 * - `null`: es gibt keine Probe (keine Gesamtmiete gelesen, Vertrag in Mark).
 * - `true`: sie geht auf. Dann verwirft die Maske die Befunde
 *   `vertrag_gesamtmiete` und `vertrag_kaltmiete_gerechnet` des Servers.
 * - `false`: sie geht nicht auf; die Befunde bleiben, wie der Server sie
 *   liefert.
 *
 * Jeder andere Befund bleibt immer, auch `vertrag_einmalzahlung_frage` und
 * `vertrag_zwei_betraege`: beantwortet werden sie am Server. Gefragt wird
 * erst, wenn der Vermieter einen der Betraege geaendert hat; bis dahin gilt,
 * was der Server sagt.
 *
 * Mit Haken gilt der gemeinsame Betrag wie beim Uebernehmen
 * (`gemeinsamerBetrag`, ADR 0344): der Betrag der Betriebskosten, sonst der
 * der Heizkosten, nie beide. Die Sachen sind die der Maske, dazu
 * `weitere_sachen` (ADR 0401), ausser denen, die die Maske schon fuehrt. Stehen an der Stelle der Gesamtmiete zwei
 * Betraege (ADR 0427), genuegt einer davon.
 */
export function gesamtmieteGehtAuf(p: Pruefwerte, e: Eingetippte): boolean | null {
  const gelesen = p?.gesamtmiete?.cent;
  if (typeof gelesen !== 'number') return null;
  const zurWahl = p.gesamtmiete.betraege_zur_wahl ?? [];
  const kandidaten = zurWahl.length > 1 ? [gelesen, ...zurWahl] : [gelesen];

  const bk = e.vorauszahlungBetriebskostenCent;
  const hk = e.vorauszahlungHeizkostenCent;
  const vorauszahlungen = e.gemeinsam ? { b: gemeinsamerBetrag(bk, hk).betriebskostenCent, h: null } : { b: bk, h: hk };

  const angelegt = new Set(e?.angelegteLeere ?? []);
  const weitere = (p.weitere_sachen ?? []).filter((w) => w.leer === null || !angelegt.has(w.leer)).map((w) => w.cent);
  const sachen: Summenzeile[] = [...(e?.sachenCent ?? []), ...weitere]
    .filter((cent): cent is number => typeof cent === 'number' && cent !== 0)
    .map((cent, i) => ({ schluessel: `sache.${i + 1}`, name: 'Sache', cent }));

  return kandidaten.some((g) => {
    const probe = summenprobe({
      kaltmieteCent: e.kaltmieteCent,
      vorauszahlungBetriebskostenCent: vorauszahlungen.b,
      vorauszahlungHeizkostenCent: vorauszahlungen.h,
      sachen,
      gesamtmieteCent: g,
      brutto: p.mehrwertsteuer === true,
    });
    return probe.geprueft && probe.bestanden;
  });
}
