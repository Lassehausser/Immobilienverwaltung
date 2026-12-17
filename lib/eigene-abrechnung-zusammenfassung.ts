// Die Zusammenfassung einer eigenen Abrechnung, je Blatt ein Satz. ADR 0279,
// Issue #656.
//
// Lasse hat sie am 2026-10-05 so festgelegt, woertlich: „Alle Angaben wurden
// zuverlaessig gelesen. Die Betriebskostenabrechnung 2024 fuer <Haus>,
// <Wohnung>, <Mieter>, summierte sich auf 4.403,44 €. Nach 3.000 €
// Vorauszahlungen blieb eine Nachzahlung von 1.403,44 €.“
//
// **Gerechnet wird nichts.** Alle drei Betraege sind gelesen: die
// Gesamtkosten seit ADR 0279 als eigene Angabe des Fragebogens, Vorauszahlung
// und Ergebnis wie bisher. Hier wird nur ausgewaehlt, was in den Satz darf,
// und eine Zahl als Text geschrieben. Die einzige Rechnung ist eine Probe:
// passen die gelesenen Gesamtkosten zu Vorauszahlung und Ergebnis? Sie
// erzeugt keine Zahl, die jemand sieht, sondern haelt eine verlesene heraus,
// etwa die Gesamtkosten des Hauses statt der Wohnung.
//
// Haus, Wohnung und Mieter kommen aus dem Bestand und nicht vom Blatt. Den
// Namen des Mieters liest der Fragebogen seit ADR 0324; er hilft nur, die
// Wohnung zu finden (`erkenneEinheitMitNamen`), und im Satz steht weiter der
// Mieter aus dem Bestand. Wer sie waehlt, steht hier (`waehleEinheit`,
// `waehleMietverhaeltnis`); geladen wird in lib/server/eigene-abrechnung.ts.
//
// Rein: kein Netz, keine Uhr, kein Modell.

import { centZuEuro } from './geld-text.ts';
import { erkenneWohnung, wohnungUeberGeschosszaehlung, type Wohnungssuche } from './beleg/wiedererkennung.ts';
import { ohneGaragen } from './garage.ts';
import type { Abrechnungszusammenfassung, Wohnungserkennung } from './vertrag.ts';
import { lageWiderspricht, ordneWohnungZu, wohnungUeberNamen, type MietverhaeltnisMitMietern, type NameVomBlatt } from './mietername.ts';
import { gesamtkostenStimmig } from './lesezustand.ts';
import { abrechnungsjahr } from './abfluss.ts';

/** Was der Satz braucht. Betraege in Cent, wie gelesen; `klar` je Betrag nach lib/lesezustand.ts. */
export type Zusammenfassungsgrundlage = {
  zeitraumVon: string | null;
  zeitraumBis: string | null;
  haus: string | null;
  wohnung: string | null;
  mieter: string | null;
  gesamtkostenCent: number | null;
  vorauszahlungCent: number | null;
  /** Nachzahlung positiv, Guthaben negativ, wie im Fragebogen. */
  saldoCent: number | null;
  klar: { gesamtkosten: boolean; vorauszahlung: boolean; saldo: boolean };
  /** Ohne Pruefbildschirm uebernommen: dann beginnt der Satz mit der Zusicherung. */
  ohneKarte: boolean;
};

/**
 * Ein Betrag, wie er im Satz steht: "4.403,44 €", ganze Euro ohne ",00"
 * ("3.000 €", so im Sollwert vom 2026-10-05). Ohne Vorzeichen: ob Nachzahlung
 * oder Guthaben, sagt das Wort davor.
 */
export function betragImSatz(cent: number): string {
  const text = centZuEuro(cent).replace(/^-/, '').replace(/,00$/, '');
  return `${text} €`;
}

// Der Name des Jahres steht seit ADR 0369, Punkt 5, in lib/abfluss.ts: auch
// die Abrechnungen und die Finanzen tragen ihn. Hier weitergereicht, damit
// die bisherigen Leser bleiben, wie sie sind.
export { abrechnungsjahr };

/** Die Probe der Gesamtkosten steht in lib/lesezustand.ts, weil auch "sicher gelesen" sie fragt. */
export { gesamtkostenStimmig };

/**
 * Die Zusammenfassung: die Bausteine, so weit sie in den Satz duerfen, und
 * der Satz.
 *
 * Ein Betrag steht nur darin, wenn er klar gelesen ist; die Gesamtkosten
 * zusaetzlich nur, wenn sie stimmig sind. Fehlt ein Baustein, faellt er aus
 * dem Satz, statt geraten zu werden. Die Bausteine in der Antwort sind
 * dieselben, die im Satz stehen: eine Oberflaeche mit eigener Wortwahl zeigt
 * nichts, was der Satz weglaesst.
 */
export function abrechnungszusammenfassung(g: Zusammenfassungsgrundlage): Abrechnungszusammenfassung {
  const vorauszahlung = g.klar.vorauszahlung ? g.vorauszahlungCent : null;
  const saldo = g.klar.saldo ? g.saldoCent : null;
  const gesamtkosten = g.klar.gesamtkosten && g.gesamtkostenCent !== null
    && gesamtkostenStimmig(g.gesamtkostenCent, g.vorauszahlungCent, g.saldoCent)
    ? g.gesamtkostenCent : null;
  const jahr = abrechnungsjahr(g.zeitraumVon, g.zeitraumBis);
  const wer = [g.haus, g.wohnung, g.mieter].filter((t): t is string => t !== null && t.trim() !== '');

  let erster = `Die Betriebskostenabrechnung${jahr ? ` ${jahr}` : ''}`;
  if (wer.length) erster += ` für ${wer.join(', ')}`;
  erster += gesamtkosten !== null
    ? `${wer.length ? ',' : ''} summierte sich auf ${betragImSatz(gesamtkosten)}.`
    : ' liegt vor.';

  let zweiter: string | null = null;
  const ergebnis = saldo === null ? null
    : saldo > 0 ? `eine Nachzahlung von ${betragImSatz(saldo)}`
      : saldo < 0 ? `ein Guthaben von ${betragImSatz(saldo)}`
        : null;
  if (vorauszahlung !== null && saldo !== null) {
    zweiter = ergebnis === null
      ? `Nach ${betragImSatz(vorauszahlung)} Vorauszahlungen blieb nichts offen.`
      : `Nach ${betragImSatz(vorauszahlung)} Vorauszahlungen blieb ${ergebnis}.`;
  } else if (saldo !== null) {
    zweiter = ergebnis === null ? 'Es blieb nichts offen.' : `Es blieb ${ergebnis}.`;
  } else if (vorauszahlung !== null) {
    zweiter = `Vorausgezahlt wurden ${betragImSatz(vorauszahlung)}.`;
  }

  const saetze = [
    ...(g.ohneKarte ? ['Alle Angaben wurden zuverlässig gelesen.'] : []),
    erster,
    ...(zweiter ? [zweiter] : []),
  ];

  return {
    jahr,
    haus: g.haus,
    wohnung: g.wohnung,
    mieter: g.mieter,
    gesamtkosten_cent: gesamtkosten,
    vorauszahlung_cent: vorauszahlung,
    saldo_cent: saldo,
    ohne_karte: g.ohneKarte,
    satz: saetze.join(' '),
  };
}

// --- Wohnung und Mieter aus dem Bestand --------------------------------------

/** Eine Einheit des Hauses, so weit die Wahl sie braucht. */
export type Einheitszeile = { id: string; bezeichnung: string; wird_vermietet: boolean; etage?: string | null };

/** Wie die Abrechnung in den Saetzen der Erkennung heisst. */
const ABRECHNUNG: Wohnungssuche = { zweck: 'zuordnen', wer: 'Die Abrechnung', wo: 'Auf der Abrechnung' };

/**
 * Welche Wohnung des Hauses die Abrechnung meint, in der Form aus ADR 0294:
 * sicher, nicht sicher oder mehrere, mit Grund. Die eine Regel fuer die
 * Wohnung (`erkenneWohnung`, Issue #740) mit dem Zweck `zuordnen`: aus einer
 * Abrechnung entsteht keine Einheit. Rein.
 */
export function erkenneEinheitDerAbrechnung(
  einheiten: readonly Einheitszeile[],
  gelesen: string | null,
): Wohnungserkennung {
  return erkenneWohnung({ bezeichnung: gelesen, etage: null }, einheiten, ABRECHNUNG);
}

/**
 * Was der Name vom Blatt zur Wahl der Wohnung beitraegt (ADR 0324): die
 * gelesenen Namen, die Mietverhaeltnisse des Hauses mit ihren Mietern und der
 * Zeitraum des Blattes, der Nutzungszeitraum vor dem Abrechnungszeitraum.
 */
export type Namenszeichen = {
  namen: readonly NameVomBlatt[];
  mietverhaeltnisse: readonly MietverhaeltnisMitMietern[];
  zeitraum: { von: string | null; bis: string | null };
};

/** Woran die Wohnung einer Abrechnung erkannt ist. Fuer die Messung, nicht zum Zeigen (ADR 0324, Punkt 7). */
export type Einheitsgrund = 'bezeichnung' | 'name' | null;

/**
 * Welche Wohnung die Abrechnung meint, nach der einen Regel (ADR 0294) und
 * seit ADR 0324 auch nach dem Namen des Mieters. Rein.
 *
 * - Erkennt die Regel die Wohnung sicher, und zeigt der Name auf dieselbe
 *   oder auf keine, gilt sie (`bezeichnung`).
 * - Zeigt der Name auf eine andere, ist es `mehrere` mit beiden, und
 *   vorbelegt ist keine.
 * - Sonst findet der Name sie, wenn er zu den Mietverhaeltnissen genau einer
 *   Wohnung passt (`name`), auch wenn die Bezeichnung nicht passt.
 *
 * Die Regel des Einzelblattes (ADR 0324, Punkt 6) gilt hier nicht: eine
 * Bezeichnung, die auf keine Wohnung passt, kann einer gelten, die im Bestand
 * fehlt (ADR 0279).
 */
export function erkenneEinheitMitNamen(
  einheiten: readonly Einheitszeile[],
  gelesen: string | null,
  zeichen: Namenszeichen | null,
): { erkennung: Wohnungserkennung; grund: Einheitsgrund } {
  const e = erkenneEinheitDerAbrechnung(einheiten, gelesen);
  const bezeichnung: Einheitsgrund = e.antwort === 'sicher' ? 'bezeichnung' : null;
  if (zeichen === null || zeichen.namen.length === 0) return { erkennung: e, grund: bezeichnung };
  const bekannt = new Set(einheiten.map((x) => x.id));
  const n = wohnungUeberNamen(zeichen.namen, zeichen.mietverhaeltnisse, zeichen.zeitraum);
  const ueberName = n !== null && bekannt.has(n.einheit_id) ? n.einheit_id : null;
  const zu = ordneWohnungZu(
    e, ueberName, null, (id) => lageWiderspricht(gelesen, einheiten.find((x) => x.id === id)),
  );
  if (zu.einheit_id === null) {
    if (zu.widerspruch === null) return { erkennung: e, grund: null };
    return {
      erkennung: {
        antwort: 'mehrere', kandidat: null,
        kandidaten: [...new Set([zu.widerspruch.bezeichnung ?? e.kandidat, zu.widerspruch.name])]
          .filter((k): k is string => k !== null),
        satz: 'Die Bezeichnung und der Name auf der Abrechnung passen zu verschiedenen Einheiten. Vorbelegt ist deshalb keine.',
        abweichungen: [], bestaetigt: [], berichtigen: false, sonst: e.sonst,
      },
      grund: null,
    };
  }
  if (zu.grund !== 'name') return { erkennung: e, grund: bezeichnung };
  const einheit = einheiten.find((x) => x.id === zu.einheit_id)!;
  const blatt = (gelesen ?? '').trim();
  return {
    erkennung: {
      antwort: 'sicher', kandidat: einheit.id, kandidaten: [],
      // Ohne Grund im Satz (ADR 0324, Punkt 7): der steht in `grund`.
      satz: `Die Abrechnung gehört zur Einheit „${einheit.bezeichnung}“.`,
      abweichungen: blatt === '' ? [] : [{ feld: 'lage', gelesen: blatt, bestand: einheit.bezeichnung }],
      bestaetigt: [], berichtigen: false, sonst: e.sonst,
    },
    grund: 'name',
  };
}

/**
 * Welche Wohnung des Hauses das Blatt meint, oder keine.
 *
 * 1. Gewaehlt ist sie schon, wenn die Abrechnung eine traegt.
 * 2. Sonst die, die die eine Regel fuer die Wohnung **sicher** erkennt
 *    (`erkenneEinheitDerAbrechnung`, ADR 0294, Issue #740). Was sie nur
 *    vermutet oder wo sie mehrere nennt, ist keine: das Blatt kann einer
 *    Wohnung gelten, die im Bestand fehlt, und dann stuenden im Satz eine
 *    fremde Wohnung und ihr Mieter, und die Direktzuordnung ginge an sie
 *    (Durchsicht 1 zu E2, 2026-10-05).
 *
 * Die Faelle, die bis zum 2026-10-07 hier einzeln standen, sind Faelle der
 * Regel: dieselbe Bezeichnung, dieselbe Lage (ADR 0213 Punkt 2, ADR 0285),
 * die einzige Einheit, wenn die Lage ihr nicht widerspricht, und ohne
 * Bezeichnung auf dem Blatt die einzige vermietete.
 *
 * Der Satz nennt ohne Wahl die Wohnung wie vom Blatt und keinen Mieter.
 * Gewaehlt wird fuer den Satz, die Ueberschneidungspruefung und den
 * Praxisvorschlag; an der Abrechnung bleibt die Wohnung, was sie ist, ohne
 * Blick waehlt der Server keine (ADR 0206).
 */
export function waehleEinheit(
  einheiten: readonly Einheitszeile[],
  gewaehlt: string | null,
  gelesen: string | null,
  /** Seit ADR 0324: der Name vom Blatt, wo der Aufrufer die Mieter kennt. */
  zeichen: Namenszeichen | null = null,
): Einheitszeile | null {
  if (gewaehlt !== null) return einheiten.find((e) => e.id === gewaehlt) ?? null;
  const { erkennung: erkannt } = erkenneEinheitMitNamen(einheiten, gelesen, zeichen);
  if (erkannt.antwort !== 'sicher') return null;
  return einheiten.find((e) => e.id === erkannt.kandidat) ?? null;
}

/**
 * Welche Wohnung eine Abrechnung meint, nach der strengen Lesart der einen
 * Regel (Zweck `anlegen`): nur, was die gelesene Bezeichnung selbst sicher
 * erkennen laesst. Ohne Bezeichnung keine, auch nicht die einzige
 * vermietete, und "DG rechts" ist nicht die einzige Einheit "DG". Fuer die
 * Abloesung (ADR 0271), wo eine falsch erkannte Wohnung eine Abrechnung
 * still verschwinden liesse (Durchsicht zu #740). Rein.
 */
export function waehleEinheitStreng(
  einheiten: readonly Einheitszeile[],
  gelesen: string | null,
): Einheitszeile | null {
  if ((gelesen ?? '').trim() === '') return null;
  const erkannt = erkenneWohnung({ bezeichnung: gelesen, etage: null }, einheiten, { ...ABRECHNUNG, zweck: 'anlegen' });
  if (erkannt.antwort !== 'sicher') return null;
  return einheiten.find((e) => e.id === erkannt.kandidat) ?? null;
}

/** Woran die Wohnung einer eigenen Abrechnung gefunden ist (ADR 0356, Punkt 1). Fuer die Messung, nicht zum Zeigen. */
export type Wohnungsfund = 'name' | 'bezeichnung' | 'geschosszahl';

export type WohnungDerAbrechnung =
  | { einheit_id: string; grund: Wohnungsfund }
  | { einheit_id: null; grund: null; widerspruch: { bezeichnung: string | null; name: string } | null };

/**
 * Welche Wohnung eine eigene Abrechnung meint, in der Reihenfolge aus
 * ADR 0356, Punkt 1. Rein.
 *
 * 1. **Der Name des Mieters** vom Blatt (`wohnungUeberNamen`, ADR 0324,
 *    Punkt 4), wenn er zu den Mietverhaeltnissen genau einer Wohnung im
 *    Nutzungszeitraum passt.
 * 2. **Sonst die Lage**, wenn die eine Regel fuer die Wohnung sie in der
 *    strengen Lesart sicher erkennt (`waehleEinheitStreng`, ADR 0294): ohne
 *    Bezeichnung nie, auch nicht die einzige vermietete Einheit.
 * 3. **Sonst die Zaehlung der Geschosse** vom Erdgeschoss an
 *    (`wohnungUeberGeschosszaehlung`), nur wenn genau eine Wohnung passt.
 *
 * Zeigen Name und sicher erkannte Lage auf verschiedene Wohnungen, oder
 * widerspricht die gelesene Lage der Wohnung des Namens eindeutig, ist es
 * keine, und `widerspruch` nennt beide (`ordneWohnungZu`, ADR 0324, Punkt 5).
 * Die Zaehlung der Geschosse kommt dann nicht mehr zum Zug.
 *
 * Garagen nie (ADR 0346): weder als Ergebnis noch mit ihren
 * Mietverhaeltnissen beim Namen, sonst faende der Name eines Mieters mit
 * Wohnung und Garage zwei Wohnungen und damit keine.
 */
export function findeWohnungDerAbrechnung(
  alleEinheiten: readonly (Einheitszeile & { nutzungsart?: string | null })[],
  gelesen: string | null,
  zeichen: Namenszeichen | null,
): WohnungDerAbrechnung {
  const einheiten = ohneGaragen(alleEinheiten);
  const bekannt = new Set(einheiten.map((e) => e.id));
  const n = zeichen === null || zeichen.namen.length === 0 ? null
    : wohnungUeberNamen(zeichen.namen, zeichen.mietverhaeltnisse.filter((m) => bekannt.has(m.einheit_id)), zeichen.zeitraum);
  const ueberName = n !== null && bekannt.has(n.einheit_id) ? n.einheit_id : null;
  const streng = waehleEinheitStreng(einheiten, gelesen);
  const zu = ordneWohnungZu(
    { antwort: streng === null ? 'nicht_sicher' : 'sicher', kandidat: streng?.id ?? null },
    ueberName, null,
    (id) => lageWiderspricht(gelesen, einheiten.find((x) => x.id === id)),
  );
  if (zu.einheit_id !== null) return { einheit_id: zu.einheit_id, grund: zu.einheit_id === ueberName ? 'name' : 'bezeichnung' };
  if (zu.widerspruch !== null) return zu;
  const gezaehlt = wohnungUeberGeschosszaehlung(gelesen, einheiten);
  return gezaehlt === null ? { einheit_id: null, grund: null, widerspruch: null } : { einheit_id: gezaehlt, grund: 'geschosszahl' };
}

/** Ein Mietverhaeltnis, so weit die Wahl es braucht. */
export type Mietzeile = { id: string; beginn: string; ende: string | null; mieter: string | null };

/**
 * Wer in dieser Zeit die Wohnung gemietet hat, oder niemand: genau ein
 * Mietverhaeltnis, das sich mit dem Zeitraum ueberschneidet. Zwei heisst
 * Mieterwechsel, und welchem dieses Blatt gilt, sagt erst der Nutzungszeitraum.
 * Ist der gelesen, wird mit ihm gefragt.
 */
export function waehleMietverhaeltnis(
  mietverhaeltnisse: readonly Mietzeile[],
  von: string | null,
  bis: string | null,
): Mietzeile | null {
  if (von === null || bis === null) return null;
  const im = mietverhaeltnisse.filter((m) => m.beginn <= bis && (m.ende === null || m.ende >= von));
  return im.length === 1 ? im[0] : null;
}
