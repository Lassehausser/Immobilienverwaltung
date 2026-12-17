// Wann ein gelesenes Feld klar gelesen ist, und wann ein ganzes Blatt es ist.
//
// Warum es das gibt. Bis zum 2026-09-30 stand die Regel nur in der
// Oberflaeche (`zustandAusMessung` in components/blattpruefer.tsx). Solange
// sie nur Rahmen einfaerbte, genuegte das. Seit ADR 0203 und ADR 0216 haengt
// an ihr, ob ein Blatt **ohne Pruefbildschirm uebernommen** wird -- und nach
// ADR 0206, Punkt 4 stellt das der Server selbst fest, an der gespeicherten
// Lesung. Entschiede der Browser allein, waere die Zusicherung eine
// Eigenschaft des Browsers (dieselbe Begruendung wie bei
// `schliesseEinrichtungAb`).
//
// Die Regel steht deshalb hier, unter `lib/` und ausserhalb von `lib/server/`,
// damit beide Seiten dieselbe anwenden: der Server bei der Uebernahme, die
// Oberflaeche beim Entscheiden, ob sie die Karte zeigt (ADR 0206, Folgen vom
// 2026-09-24). Bis die Oberflaeche von hier bezieht, steht die Regel zweimal;
// `tests/lesezustand.test.ts` haelt beide Fassungen gegeneinander.
//
// Reine Funktionen, kein Netz, keine Uhr. Hier wird verglichen, nicht
// gerechnet: eine Sicherheit gegen eine Schwelle, ein Wert gegen leer.

import type { Fundstelle } from './beleg/bloecke.ts';
import { kostenart } from './katalog.ts';
import { satzZu } from './meldungen.ts';
import {
  SCHWELLE_KLAR,
  type Belegvorbelegung, type Lesesicherheit, type Plzvorschlag, type Umlageschluessel, type Uebernahmezustand,
} from './vertrag.ts';

/**
 * Vier Zustaende, nicht drei: "nicht gelesen" ist etwas anderes als "gelesen,
 * aber ohne Aussage zur Sicherheit" (ADR 0084). Dieselben vier Worte wie in
 * components/blattpruefer.tsx.
 */
export type Lesezustand = 'klar' | 'schwach' | 'nicht_gefunden' | 'ohne_aussage';

/**
 * Der Zustand aus einer vollstaendigen Messung: Wert, eigene Sicherheit,
 * Verankerung und Fundstelle.
 *
 * Wortgleich mit `zustandAusMessung` in components/blattpruefer.tsx. Die
 * Reihenfolge der Zeilen ist die Regel:
 * - ohne Wert nichts gelesen;
 * - ohne Sicherheitszahl entscheidet allein die Verankerung -- wiedergefunden
 *   heisst `klar`, nicht wiedergefunden `ohne_aussage`;
 * - ohne Verankerung `schwach`, gleich wie hoch die Zahl ist;
 * - sonst das Minimum aus Feld- und Blocksicherheit gegen die Schwelle. Das
 *   Minimum, nie der Durchschnitt (ADR 0092).
 */
export function zustandAusMessung(
  wert: unknown,
  sicherheit: number | null,
  verankert: boolean,
  fundstelle: Fundstelle | null,
): Lesezustand {
  if (wert === null || wert === undefined || wert === '') return 'nicht_gefunden';
  if (sicherheit === null) return verankert ? 'klar' : 'ohne_aussage';
  if (!verankert) return 'schwach';
  const massgeblich = fundstelle?.sicherheit ?? sicherheit;
  return Math.min(sicherheit, massgeblich) >= SCHWELLE_KLAR ? 'klar' : 'schwach';
}

/**
 * Der Zustand aus Wert und Fundstelle allein, fuer Felder ohne eigene
 * Sicherheit: die Fundstelle ist die Verankerung, ihre Sicherheit die
 * Messung. Dieselbe Regel wie `zustandAusMessung`, nur mit einer Groesse
 * weniger; wortgleich mit `zustandAus` in components/blattpruefer.tsx, an
 * dem die Rechnungsmaske ihre Angaben misst.
 */
export function zustandAusFundstelle(wert: unknown, fundstelle: Fundstelle | null): Lesezustand {
  return zustandAusMessung(wert, fundstelle?.sicherheit ?? null, fundstelle !== null, fundstelle);
}

// --- Der Mietvertrag, ADR 0203 -----------------------------------------------

/**
 * Was dieser Regel von einem Feld des Vertragsvorschlags genuegt. Der Typ
 * `Vertragsfeld` wohnt in `lib/server/`, und von dort darf die Oberflaeche
 * nichts holen (ADR 0045); hier steht deshalb nur die Form, die gebraucht
 * wird.
 */
export type GemessenesFeld = {
  wert: string | number | null;
  sicherheit: number | null;
  verankert: boolean;
  fundstelle: Fundstelle | null;
  /** Die Kaution in Mark, solange der Euro-Betrag nicht uebernommen ist (Issue #315). */
  aus_dm_pfennig?: number | null;
  /** An der Lage: die Seiten zur Wahl, wenn sie offen ist (ADR 0390). */
  seite_offen?: string[];
  /** An einem Betrag: zwei Betraege an einer Stelle, keiner vorbelegt (ADR 0427). */
  betraege_zur_wahl?: number[];
  /** An der Postleitzahl: der Vorschlag aus einem anderen Dokument (ADR 0390). */
  vorschlag_aus_dokument?: Plzvorschlag;
  /** Was rechnerisch in das Feld gehoert, solange es leer ist (ADR 0114). */
  rechnerisch?: number | null;
  /** An der Kaltmiete: gelesen war die Gesamtmiete, in Cent (Issue #1239). */
  statt_gesamtmiete?: number;
};

/**
 * Der Zustand eines Vertragsfeldes. Wie `lesezustand` in
 * components/pruefbildschirm.tsx: eine in Mark gefundene Kaution ist
 * gefunden, nur nicht in Euro, und gilt als `schwach`.
 */
export function vertragsfeldZustand(f: GemessenesFeld | undefined): Lesezustand {
  if (f && (f.wert === null || f.wert === '') && f.aus_dm_pfennig != null) return 'schwach';
  if (f && (f.wert === null || f.wert === '') && (f.betraege_zur_wahl?.length ?? 0) >= 2) return 'schwach';
  return zustandAusMessung(f?.wert, f?.sicherheit ?? null, f?.verankert ?? false, f?.fundstelle ?? null);
}

/**
 * Die Pflichtfelder einer Vertragsuebernahme, je nach Wahl von Haus und Wohnung.
 *
 * Dieselbe Liste wie `pflichtangaben` in components/pruefbildschirm.tsx:
 * Mietbeginn und Name des Hauptmieters immer, die Anschrift nur, wenn ein
 * neues Haus entsteht, die Bezeichnung der Wohnung nur bei einer neuen.
 * Wohnflaeche und Personenzahl gehoeren seit ADR 0183 nicht dazu.
 */
export function pflichtfelderVertrag(wahl: { objektNeu: boolean; einheitNeu: boolean }): string[] {
  return [
    'beginn', 'mieter_vorname', 'mieter_nachname',
    ...(wahl.objektNeu ? ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort'] : []),
    ...(wahl.einheitNeu ? ['einheit_bezeichnung'] : []),
  ];
}

/**
 * Welche Pflichtfelder des Vertrags **nicht** klar gelesen sind. Leer heisst:
 * durchweg klar, der Vertrag darf ohne Pruefbildschirm uebernommen werden
 * (ADR 0203). Alle, ohne Mehrheitsrechnung: ein einziges schwaches Feld ist
 * der Fall, fuer den der Bildschirm da ist.
 */
export function unklarePflichtfelderVertrag(
  felder: Readonly<Record<string, GemessenesFeld>>,
  wahl: { objektNeu: boolean; einheitNeu: boolean },
): string[] {
  return pflichtfelderVertrag(wahl).filter((f) => vertragsfeldZustand(felder[f]) !== 'klar');
}

// --- Die eigene Abrechnung, ADR 0216 -----------------------------------------

/** Was dieser Regel von einer Zeile des Abrechnungsvorschlags genuegt. */
export type GelesenePosition = {
  kostenart_text: string;
  kostenart_code: string | null;
  kostenart_mehrdeutig: readonly string[];
  /**
   * Die gesetzten Kostenarten, wo der Vorschlag sie liefert: eine, oder bei
   * einer Sammelzeile jede erkannte (ADR 0286). Fehlt sie, gilt
   * `kostenart_code`, wenn er eindeutig ist.
   */
  kostenart_codes?: readonly string[];
  schluessel: Umlageschluessel | null;
  schluessel_mehrdeutig: readonly string[];
  gesamt_cent: number | null;
  betrag_einheit_cent: number | null;
};

/** Was dieser Regel vom Abrechnungsvorschlag genuegt. */
export type GeleseneAbrechnung = {
  objekt_id: string | null;
  objekt_strasse: string | null;
  objekt_hausnummer: string | null;
  objekt_plz: string | null;
  objekt_ort: string | null;
  zeitraum_von: string | null;
  zeitraum_bis: string | null;
  positionen: readonly GelesenePosition[];
  /** Je Schluessel wie `fundstellen`: 'objekt_plz', 'abrechnungszeitraum', 'kostenart.3'. */
  sicherheiten: Readonly<Record<string, Lesesicherheit>>;
  fundstellen: Readonly<Record<string, Fundstelle>>;
  /**
   * Die Zahlen des Satzes (ADR 0279, Punkt 4), in Cent, wie gelesen. Null:
   * steht nicht auf dem Blatt. Nur `unsicheresDerAbrechnung` liest sie.
   */
  betraege?: Readonly<Partial<Record<'gesamtkosten' | 'vorauszahlung' | 'saldo', number | null>>>;
  /**
   * Gesetzt, wenn die Vorauszahlung in `betraege` nicht als eine Zahl auf dem
   * Blatt stand, sondern die Summe getrennt genannter ist (ADR 0400): ihre
   * Zahl. Dann ist sie klar, wenn jeder Teil klar ist (`summeKlar`).
   */
  vorauszahlung_teile?: readonly number[];
  /**
   * Die Rechenprobe des Blattes (`saldoprobe.stimmt` aus pruefung.ts): Summe
   * der Zeilen minus Vorauszahlung gegen das Ergebnis. Null oder fehlend: nicht
   * beantwortbar. Nur `unsicheresDerAbrechnung` liest sie.
   */
  rechenprobe_stimmt?: boolean | null;
};

/**
 * Ob die gelesenen Gesamtkosten zu Vorauszahlung und Ergebnis passen:
 * Gesamtkosten minus Vorauszahlung ist das Ergebnis, mit Vorzeichen
 * (Nachzahlung positiv, Guthaben negativ). Fehlt eines der beiden, gibt es
 * nichts zu pruefen, und sie passen. Erzeugt keine Zahl, die jemand sieht.
 */
export function gesamtkostenStimmig(
  gesamtkostenCent: number, vorauszahlungCent: number | null, saldoCent: number | null,
): boolean {
  if (vorauszahlungCent === null || saldoCent === null) return true;
  return gesamtkostenCent - vorauszahlungCent === saldoCent;
}

/**
 * Die gesetzten Kostenarten einer Zeile: `kostenart_codes`, wo vorhanden,
 * sonst der eine eindeutige Code. Eine Sammelzeile mit erkannten Kostenarten
 * ist damit zugeordnet (ADR 0286); ein mehrdeutiges Wort nicht.
 */
export function gesetzteKostenarten(p: Pick<GelesenePosition, 'kostenart_code' | 'kostenart_mehrdeutig' | 'kostenart_codes'>): readonly string[] {
  if (p.kostenart_codes !== undefined) return p.kostenart_codes;
  return p.kostenart_code === null || p.kostenart_mehrdeutig.length > 0 ? [] : [p.kostenart_code];
}

/** Der Betrag einer Zeile, an dem "klar gelesen" gemessen wird. */
function betragDerZeile(p: GelesenePosition): number | null {
  return p.gesamt_cent ?? p.betrag_einheit_cent;
}

/**
 * Was an einer gelesenen eigenen Abrechnung **nicht** durchweg klar ist. Leer
 * heisst: die Karte entfaellt, bestaetigt wird in der Umlage (ADR 0216).
 *
 * Die Namen sagen, woran es liegt:
 *
 * - `objekt`: das Blatt liegt unter keinem Haus. Das Haus waehlt der
 *   Vermieter beim Hochladen je Haus; ohne diese Wahl gibt es keine, die
 *   ohne ihn gelten koennte.
 * - `objekt_strasse`, `objekt_hausnummer`, `objekt_plz`, `objekt_ort`: die
 *   Anschrift auf dem Blatt ist nicht klar gelesen.
 * - `abrechnungszeitraum`: von oder bis fehlt oder ist nicht klar gelesen.
 *   Beide teilen sich eine Fundstelle und eine Sicherheit (Issue #116).
 * - `positionen`: auf dem Blatt ist keine einzige Kostenart gelesen.
 * - `kostenart.N.kostenart`: die Kostenart der N-ten Zeile ist nicht
 *   eindeutig -- keine, oder mehrere passen. Eine offene Wahl und keine
 *   schwache Lesung; sie gehoert dem Vermieter.
 * - `kostenart.N.schluessel`: ebenso fuer den Umlageschluessel.
 * - `kostenart.N.betrag`: der Betrag fehlt oder die Zeile ist nicht klar
 *   gelesen. Die Zeile hat **eine** Messung, an ihrem woertlichen Text
 *   (`kostenart.N` in der Verankerung); einen eigenen Ausschnitt fuer den
 *   Betrag fragt der Fragebogen nicht ab.
 */
export function unklaresDerAbrechnung(v: GeleseneAbrechnung): string[] {
  const messe = (schluessel: string, wert: unknown): Lesezustand => {
    const s = v.sicherheiten[schluessel];
    return zustandAusMessung(wert, s?.sicherheit ?? null, s?.verankert ?? false, v.fundstellen[schluessel] ?? null);
  };

  const unklar: string[] = [];
  if (v.objekt_id === null) unklar.push('objekt');
  for (const feld of ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort'] as const) {
    if (messe(feld, v[feld]) !== 'klar') unklar.push(feld);
  }
  if (messe('abrechnungszeitraum', v.zeitraum_von) !== 'klar' || messe('abrechnungszeitraum', v.zeitraum_bis) !== 'klar') {
    unklar.push('abrechnungszeitraum');
  }
  if (v.positionen.length === 0) unklar.push('positionen');
  v.positionen.forEach((p, i) => {
    const zeile = `kostenart.${i + 1}`;
    if (gesetzteKostenarten(p).length === 0) unklar.push(`${zeile}.kostenart`);
    if (p.schluessel === null || p.schluessel_mehrdeutig.length > 0) unklar.push(`${zeile}.schluessel`);
    if (messe(zeile, betragDerZeile(p)) !== 'klar') unklar.push(`${zeile}.betrag`);
  });
  return unklar;
}

/**
 * Was eine eigene Abrechnung davon abhaelt, **sicher gelesen** zu sein. Leer
 * heisst: der Server uebernimmt sie ohne Karte (ADR 0279, Punkt 2).
 *
 * Gemessen wird am Kopf: Haus, Anschrift, Zeitraum, ob ueberhaupt eine
 * Kostenart dasteht, und die Zahlen des Satzes (Gesamtkosten, Vorauszahlung,
 * Ergebnis), soweit sie auf dem Blatt stehen. Dazu zwei Gegenproben: die
 * Rechenprobe des Blattes (`rechenprobe`) und die Gesamtkosten gegen
 * Vorauszahlung und Ergebnis (`gesamtkosten_unstimmig`). Kostenart, Schluessel und Betrag der einzelnen Zeile
 * halten nicht mehr an: Kostenart und Schluessel fragt die Umlagepraxis
 * ohnehin (ADR 0268), und aus den Betraegen rechnet nichts (Migration 0039).
 * Das loest fuer diesen Weg die Bedingung "durchweg klar" aus ADR 0216 ab;
 * `unklaresDerAbrechnung` bleibt fuer die Marken der Karte.
 *
 * Bis zum 2026-10-05 entschied `unklaresDerAbrechnung` selbst. An der echten
 * Abrechnung aus dem Testlauf vom 2026-10-04 hielt es aus vier Gruenden an,
 * die alle in der Zeile lagen oder am Haus (Issue #656).
 */
export function unsicheresDerAbrechnung(v: GeleseneAbrechnung): string[] {
  const gruende = unklaresDerAbrechnung(v).filter((grund) => !grund.startsWith('kostenart.'));
  // Die Zahlen des Satzes: was dasteht, muss klar gelesen sein (Lasse,
  // 2026-10-05, Fassung A). Was nicht dasteht, haelt nicht an; der Satz
  // nennt es dann nicht.
  for (const feld of ['gesamtkosten', 'vorauszahlung', 'saldo'] as const) {
    const wert = v.betraege?.[feld] ?? null;
    if (wert === null) continue;
    if (!summeKlar(feld, wert, v.sicherheiten, v.fundstellen, feld === 'vorauszahlung' ? v.vorauszahlung_teile : undefined)) {
      gruende.push(feld);
    }
  }
  // Die Gegenproben (Durchsicht 1 zu E2, 2026-10-05). Seit die Zeilen nicht
  // mehr anhalten, sind sie das Einzige, was einen verlesenen Betrag, ein
  // Guthaben ohne Minus oder vertauschte Zahlen bemerkt. Schlaegt eine an,
  // ist die Abrechnung nicht sicher gelesen, auch wenn jedes Wort klar ist.
  if (v.rechenprobe_stimmt === false) gruende.push('rechenprobe');
  const gesamt = v.betraege?.gesamtkosten ?? null;
  if (gesamt !== null
    && !gesamtkostenStimmig(gesamt, v.betraege?.vorauszahlung ?? null, v.betraege?.saldo ?? null)) {
    gruende.push('gesamtkosten_unstimmig');
  }
  return gruende;
}

/**
 * Ob eine Zahl des Satzes klar gelesen ist. Rein. ADR 0279, seit ADR 0400 auch
 * als Summe getrennt genannter Teile.
 *
 * Ohne `teile` die Messung an ihrem eigenen Schluessel, wie bis dahin. Mit
 * `teile` ist die Zahl die Summe, die der Code gebildet hat: sie steht so
 * nirgends und hat deshalb keine eigene Stelle. Klar ist sie genau dann, wenn
 * jeder Teil klar gelesen ist, unter `vorauszahlungsteil.N` je Nummer in
 * `teile` (die Schluessel der Verankerung zaehlen die Liste ab 1). Eine gebildete Summe aus einem unsicheren Teil
 * ist so unsicher wie dieser.
 */
export function summeKlar(
  feld: 'gesamtkosten' | 'vorauszahlung' | 'saldo',
  wert: number | null,
  sicherheiten: Readonly<Record<string, Lesesicherheit>>,
  fundstellen: Readonly<Record<string, Fundstelle>>,
  teile?: readonly number[],
): boolean {
  const klar = (schluessel: string, w: number | null) => {
    const s = sicherheiten[schluessel];
    return zustandAusMessung(w, s?.sicherheit ?? null, s?.verankert ?? false, fundstellen[schluessel] ?? null) === 'klar';
  };
  if (feld !== 'vorauszahlung' || teile === undefined || teile.length === 0) return klar(feld, wert);
  if (wert === null) return false;
  // Der Wert des Teils ist hier nicht bekannt, nur dass er gelesen ist; die
  // Messung fragt nach dem Wert nur, ob einer da ist.
  return teile.every((n) => klar(`vorauszahlungsteil.${n}`, wert));
}

// --- Die Rechnung, ADR 0306 --------------------------------------------------

/**
 * Was an einer gelesenen Rechnung **nicht** durchweg klar ist. Leer heisst:
 * durchweg klar nach ADR 0306, Abschnitt "Was bei einer Rechnung klar heisst"
 * -- die Rechnung ist "sauber gelesen" im Sinn von Issue #793 (Lasse,
 * 2026-10-07). Alle Bedingungen zusammen, ohne Mehrheitsrechnung (ADR 0202).
 *
 * Gemessen wird die Vorbelegung aus der Lesung (ADR 0261), also genau das,
 * was die Rechnungsmaske vorbelegt zeigt, gegen die Fundstellen, die
 * `belegFundstellen` liefert. Die Namen sind die Schluessel der Angaben in
 * components/rechnungsmaske.tsx; `n` ist die Nummer der Position in der
 * Vorbelegung, ab 1, und damit die der gelesenen Zeile:
 *
 * - `objekt`: der Beleg liegt unter keinem Objekt. Ein nur erkanntes, nicht
 *   zugeordnetes Objekt zaehlt nicht.
 * - `lieferant`, `rechnungsdatum`, `bruttobetrag`: fehlt, oder die Fundstelle
 *   liegt unter `SCHWELLE_KLAR` oder fehlt.
 * - `positionen`: die Vorbelegung hat keine einzige Position.
 * - `position.n.kostenart`: keine Kostenart, eine mehrdeutige, eine mit
 *   einem Satz, warum keine vorgeschlagen ist, eine, die der Katalog nicht
 *   kennt, oder eine, zu der der Katalog eine Rueckfrage zur
 *   Umlagefaehigkeit stellt (`klaerung_erforderlich`).
 * - `position.n.betrag`: der Betrag fehlt oder ist nicht klar gelesen. Steht
 *   in der Position der Rechnungsbetrag (`betrag_aus: 'rechnungsbetrag'`,
 *   eine einzige Position), wird an der Fundstelle des Gesamtbetrags
 *   gemessen, sonst an der der Zeile.
 * - `position.n.zeitraum`: der Leistungszeitraum fehlt, hat nur ein Ende,
 *   oder ist nicht klar gelesen, gemessen an der Fundstelle
 *   `position.n.zeitraum`. Die gibt es nur, wenn beide Daten im Ausschnitt
 *   der Zeile stehen (`Listenfeld.zeitraum` in lib/beleg/verankerung.ts).
 *
 * Der Verteilerschluessel gehoert nicht dazu (ADR 0306, ADR 0254), die
 * Rechnungsnummer auch nicht -- ausser auf einem Blatt mit Abschnitten
 * (ADR 0319, Folgen vom 2026-10-07): `position.n.umlageschluessel`, wenn der
 * Schluessel aus dem Abschnitt vorgeschlagen ist, und `summe.umlegbar` oder
 * `summe.gesamt`, wenn ein Pruefwert nicht aufgeht oder eine Zeile ohne
 * Betrag hat.
 *
 * Hier wird verglichen, nicht gerechnet. Ob die Rechnung bei der
 * Bestaetigung angenommen wird, sagt diese Funktion nicht; das prueft
 * `maengel()` in lib/server/bestaetigen.ts an dem, was gespeichert wird.
 */
export function unklaresDerRechnung(
  v: Pick<Belegvorbelegung, 'entwurf' | 'zeilen'> & Partial<Pick<Belegvorbelegung, 'summen'>>,
  fundstellen: Readonly<Record<string, Fundstelle>>,
  /**
   * Gilt fuer das Objekt der Rechnung das Abflussprinzip, haelt der
   * Leistungszeitraum nichts auf: in welche Abrechnung die Rechnung faellt,
   * entscheidet die Zahlung (ADR 0363, Punkt 7). Er bleibt an der Maske und
   * darf dort "pruefen" tragen. Ohne gewaehltes Prinzip gilt er wie bisher.
   */
  wie: { abfluss?: boolean } = {},
  /** Was die Bloecke des Blattes ueber Lieferant und Seiten sagen (ADR 0492). Ohne: wie bisher. */
  zweite: ZweiteQuelle = {},
): string[] {
  const messe = (schluessel: string, wert: unknown): Lesezustand =>
    zustandAusFundstelle(wert, fundstellen[schluessel] ?? null);
  // Auf einer am Bildrand abgeschnittenen Seite ist kein Betrag klar (ADR 0492, Punkt 9).
  const abgeschnitten = new Set(zweite.abgeschnitten ?? []);
  const aufAbgeschnittenem = (schluessel: string) => {
    const f = fundstellen[schluessel];
    return f !== undefined && abgeschnitten.has(f.seite);
  };
  const messeBetrag = (schluessel: string, wert: unknown): Lesezustand =>
    (aufAbgeschnittenem(schluessel) && wert !== null && wert !== undefined ? 'schwach' : messe(schluessel, wert));
  const e = v.entwurf;

  const unklar: string[] = [];
  if (e.objekt_id === null) unklar.push('objekt');
  // Der Lieferant: vom Bildrand nie, aus einer zweiten Quelle auch unter der
  // Schwelle (ADR 0492, Punkte 1 und 2).
  const lieferant = zweite.lieferant === 'rand' ? 'schwach'
    : zweite.lieferant === 'blatt' || zweite.lieferant === 'bekannt' ? 'klar'
      : messe('lieferant', e.lieferant);
  if (lieferant !== 'klar') unklar.push('lieferant');
  if (messe('rechnungsdatum', e.rechnungsdatum) !== 'klar') unklar.push('rechnungsdatum');
  const bruttoKlar = messeBetrag('bruttobetrag', e.bruttobetrag_cent) === 'klar';
  if (!bruttoKlar) unklar.push('bruttobetrag');
  if (e.positionen.length === 0) unklar.push('positionen');
  const aufgehend = gehenAufDenRechnungsbetrag(
    v, fundstellen,
    { brutto: bruttoKlar, netto: messeBetrag('nettobetrag', e.nettobetrag_cent) === 'klar' },
    zweite.zeilenbetraege ?? [], aufAbgeschnittenem,
  );

  e.positionen.forEach((p, i) => {
    const n = i + 1;
    const zeile = v.zeilen[i];
    const eintrag = p.kostenart_code === null ? undefined : kostenart(p.kostenart_code);
    // Eine Rueckfrage, die der Mietvertrag beantwortet, ist klar; eine
    // offene Frage zum Vertrag nicht, auch ohne Rueckfrage (ADR 0482, Punkt 7).
    const lage = zeile?.vertragslage?.kostenart_code === p.kostenart_code ? zeile?.vertragslage : undefined;
    const eindeutig = eintrag !== undefined
      && (zeile?.warum ?? null) === null
      && (zeile?.kandidaten.length ?? 0) === 0
      && (eintrag.umlagefaehigkeit !== 'klaerung_erforderlich' || (lage?.vorschlag ?? null) !== null)
      && lage?.frage === undefined
      // Aus Ueberschrift oder Betreff nur, wenn die Stelle klar gelesen ist (ADR 0484, Punkt 2),
      // oder das Vorjahr sie mit passendem Betrag fuehrt (ADR 0525, Punkt 2).
      && (zeile?.kostenart_aus === undefined || zeile.kostenart_vorjahr?.klar === true
        || messe(zeile.kostenart_aus.quelle, zeile.kostenart_aus.wortlaut) === 'klar');
    if (!eindeutig) unklar.push(`position.${n}.kostenart`);

    // Ein weiterer Teil eines anteilig verteilten Rabatts (Frage 50) wird an
    // der Zeile gemessen, an der der Rabatt auf dem Blatt steht.
    // Seit ADR 0475 steht die Zeile in der Lesung unter `stelle`, wenn davor
    // eine weggefallen ist oder die Position mehrere zusammenfasst.
    const stelle = zeile?.nachlass?.aus_zeile ?? zeile?.stelle ?? n;
    // Eine Position je Summe des Blattes misst an dieser Summe (ADR 0484, Punkt 5).
    const betragStelle = zeile?.summe !== undefined ? `zwischensumme.${zeile.summe}`
      : zeile?.betrag_aus === 'rechnungsbetrag' ? 'bruttobetrag' : `position.${stelle}.betrag`;
    // Der gezahlte Betrag laut Zahlvermerk ist ein Vorschlag (#1602).
    if (zeile?.betrag_aus === 'gezahlt') unklar.push(`position.${n}.betrag`);
    // Ein Rabatt, der nur als Satz dastand, ist gerechnet und traegt
    // "pruefen", gleich was an seiner Stelle steht (ADR 0402, Punkt 4).
    else if (zeile?.nachlass?.gerechnet === true) unklar.push(`position.${n}.betrag`);
    // Ergeben alle Betraege auf den Cent den klaren Rechnungsbetrag, sind sie
    // klar (ADR 0492, Punkt 3).
    else if (!aufgehend && messeBetrag(betragStelle, p.betrag_cent) !== 'klar') unklar.push(`position.${n}.betrag`);

    // Beide Enden muessen dastehen; ein einzelner Tag hat Anfang gleich Ende.
    // Ein Zeitraum mit nur einem Ende ist unvollstaendig (Befund
    // `position.n.zeitraum` aus pruefung.ts) und nicht klar gelesen. Der
    // Zeitraum aus dem Kopf misst an dessen Fundstelle (ADR 0492, Punkt 4).
    const zeitraum = p.leistungszeitraum_bis === null ? null : p.leistungszeitraum_von;
    const zeitraumStelle = zeile?.zeitraum_aus === 'kopf' ? 'leistungszeitraum' : `position.${stelle}.zeitraum`;
    if (wie.abfluss !== true && messe(zeitraumStelle, zeitraum) !== 'klar') unklar.push(`position.${n}.zeitraum`);

    // Ein Schluessel aus dem Abschnitt des Blattes (ADR 0319): solange der
    // Fragebogen nicht gemessen ist, nicht ohne Blick (Folgen 2026-10-07).
    if (zeile?.eingeklappt === true) unklar.push(`position.${n}.umlageschluessel`);
  });

  // Ein Blatt mit Abschnitten, dessen Pruefwerte nicht aufgehen, ebenso.
  // Ohne Abschnitte bleibt es bei den Bedingungen oben: dort weist eine
  // Rechnung mit Nettozeilen gegen den Bruttobetrag immer eine Differenz aus.
  if (v.zeilen.some((z) => z?.abschnitt !== undefined) && v.summen) {
    for (const [name, p] of [['umlegbar', v.summen.umlegbar], ['gesamt', v.summen.gesamt]] as const) {
      if (p !== null && (p.differenzCent !== 0 || p.ohneBetrag > 0)) unklar.push(`summe.${name}`);
    }
  }
  return unklar;
}

/**
 * Was ausser den Fundstellen in die Messung einer Rechnung eingeht (ADR 0492).
 * Gebildet am Server aus den Bloecken des Blattes und den bestaetigten
 * Lieferanten des Accounts (lib/zweite-quelle.ts).
 */
export type ZweiteQuelle = {
  /** `quelleDesLieferanten`: `blatt` und `bekannt` machen ihn klar, `rand` nie. */
  lieferant?: 'blatt' | 'bekannt' | 'rand' | null;
  /** Die Seiten des Dokuments, die am Bildrand abgeschnitten sind (`abgeschnitteneSeiten`). */
  abgeschnitten?: readonly number[];
  /**
   * Die gelesenen Zeilenbetraege in Cent, in der Reihenfolge der Lesung
   * (`GeprueftePosition.betragCent`): fuer die Summenprobe an einem Blatt mit
   * Nettozeilen (`gehenAufDenRechnungsbetrag`).
   */
  zeilenbetraege?: readonly (number | null)[];
};

/**
 * Ob die Positionsbetraege zusammen auf den Cent den klar gelesenen
 * Rechnungsbetrag ergeben (ADR 0492, Punkt 3). Rein; nur Addition ganzer Cent.
 *
 * Jede Position braucht einen Betrag, der so auf dem Blatt steht (eine
 * Fundstelle, gleich mit welcher Wortsicherheit, und nicht auf einer
 * abgeschnittenen Seite), und keiner darf gerechnet sein: kein Rabatt, kein
 * gezahlter Betrag, nicht der Rechnungsbetrag als einzige Position, keine
 * Summe eines Abschnitts. Ein Blatt mit Abschnitten hat seine eigene Probe
 * (ADR 0319).
 *
 * Fuehrt das Blatt seine Zeilen ohne Umsatzsteuer (`netto_auf_rechnungsbetrag`,
 * ADR 0358), tragen die Positionen ihren Anteil am Rechnungsbetrag; dann
 * muessen die **gelesenen** Zeilenbetraege (`zeilenbetraege`, in der
 * Reihenfolge der Lesung) auf den Cent den klar gelesenen Nettobetrag
 * ergeben, und der Rechnungsbetrag muss klar sein. Der Anteil folgt dann aus
 * zwei bestaetigten Zahlen. Gemischt zaehlt nicht.
 */
export function gehenAufDenRechnungsbetrag(
  v: Pick<Belegvorbelegung, 'entwurf' | 'zeilen'>,
  fundstellen: Readonly<Record<string, Fundstelle>>,
  klar: { brutto: boolean; netto?: boolean },
  zeilenbetraege: readonly (number | null)[] = [],
  aufAbgeschnittenem: (schluessel: string) => boolean = () => false,
): boolean {
  const e = v.entwurf;
  if (!klar.brutto || e.bruttobetrag_cent === null || e.positionen.length === 0) return false;
  if (v.zeilen.some((z) => z?.abschnitt !== undefined)) return false;
  const arten = new Set(v.zeilen.slice(0, e.positionen.length).map((z) => z?.betrag_aus));
  const netto = arten.size === 1 && arten.has('netto_auf_rechnungsbetrag');
  if (!netto && !(arten.size === 1 && arten.has('zeile'))) return false;
  if (netto && (klar.netto !== true || e.nettobetrag_cent === null)) return false;
  let summe = 0;
  for (const [i, p] of e.positionen.entries()) {
    const zeile = v.zeilen[i];
    if (zeile === undefined || zeile.nachlass !== undefined || zeile.summe !== undefined) return false;
    const nummer = zeile.stelle ?? i + 1;
    const betrag = netto ? zeilenbetraege[nummer - 1] ?? null : p.betrag_cent;
    if (betrag === null || !Number.isInteger(betrag)) return false;
    const stelle = `position.${nummer}.betrag`;
    if (fundstellen[stelle] === undefined || aufAbgeschnittenem(stelle)) return false;
    summe += betrag;
  }
  return summe === (netto ? e.nettobetrag_cent : e.bruttobetrag_cent);
}

/**
 * Die Vorbelegung, in der eine Kostenart aus Ueberschrift oder Betreff nur
 * dort ohne „pruefen“ bleibt, wo ihre Stelle klar gelesen ist (ADR 0484,
 * Punkt 2: „so sicher gelesen, wie es fuer jede klare Angabe gilt“). Sonst
 * traegt die Position den Satz zur Herkunft, wie jede andere abgeleitete
 * Kostenart, und die Maske zeigt „pruefen“. Rein; gemessen wird wie in
 * `unklaresDerRechnung`, an den Fundstellen von `belegFundstellen`.
 */
export function mitGemessenerKopfstelle<V extends Pick<Belegvorbelegung, 'zeilen'>>(
  v: V,
  fundstellen: Readonly<Record<string, Fundstelle>>,
): V {
  if (!v.zeilen.some((z) => z.kostenart_aus !== undefined && z.warum === null)) return v;
  return {
    ...v,
    zeilen: v.zeilen.map((z) => {
      const aus = z.kostenart_aus;
      // Das Vorjahr ist die zweite Quelle; dann zaehlt die Stelle nicht (ADR 0525).
      if (aus === undefined || z.warum !== null || z.kostenart_vorjahr?.klar === true) return z;
      if (zustandAusFundstelle(aus.wortlaut, fundstellen[aus.quelle] ?? null) === 'klar') return z;
      return {
        ...z,
        warum: aus.quelle === 'ueberschrift'
          ? satzZu('kostenart_aus_ueberschrift', { ueberschrift: aus.wortlaut })
          : satzZu('kostenart_aus_betreff', { betreff: aus.wortlaut }),
      };
    }),
  };
}

/**
 * Ob die Art einer Rechnung oder Messdienstabrechnung nicht klar ist: das
 * Textmodell und der Fragebogen sind uneins, und daran haengt, ob Kosten
 * entstehen (ADR 0321, schwerer Befund `fragebogen_art_weicht_ab`). Dann ist
 * sie nicht durchweg klar gelesen, gleich wie klar jede Angabe dasteht, und
 * wird nicht ohne Klick uebernommen (ADR 0315). Der Schluessel ist
 * `dokumentart`.
 *
 * Getrennt von `unklaresDerRechnung`, weil diese Regel an den Befunden der
 * Lesung haengt und jene an den Fundstellen.
 */
export function unklaresDerArt(befunde: readonly { art?: string; gewicht: string }[] | null | undefined): string[] {
  return (befunde ?? []).some((b) => b.art === 'fragebogen_art_weicht_ab' && b.gewicht === 'schwer')
    ? ['dokumentart'] : [];
}

// --- Die Mietanpassung, ADR 0306 Punkt 1, 2 und 5 (Issue #1177) -------------

/**
 * Der Zustand einer gelesenen Angabe, deren Wert erst aus dem Gelesenen
 * gebildet wird: ein Betrag in Cent aus „590,00 EUR“, ein Tag aus „1. März
 * 2025“.
 *
 * Steht auf dem Blatt etwas (`gelesenOhneWert`), aber kein Wert ist daraus
 * geworden -- ein Betrag in Mark, ein Betrag, der keiner ist, ein Datum, das
 * keines ist --, ist die Angabe `schwach`: gefunden, nur nicht zu nehmen. Wie
 * die Kaution in Mark beim Vertrag (`vertragsfeldZustand`). Sonst die
 * allgemeine Regel aus `zustandAusMessung`, dieselbe wie beim Vertrag:
 * Verankerung im Text, und die Wortsicherheit des Ausschnitts gegen
 * `SCHWELLE_KLAR` -- mit Fundstelle das Minimum aus ihr und der Sicherheit
 * ihrer Zeile. Eine Fundstelle ist dafuer nicht noetig.
 */
export function zustandDerAngabe(f: GemessenesFeld, gelesenOhneWert: boolean): Lesezustand {
  if ((f.wert === null || f.wert === '') && gelesenOhneWert) return 'schwach';
  return zustandAusMessung(f.wert, f.sicherheit, f.verankert, f.fundstelle);
}

/**
 * Ob eine Angabe als fertige Zeile mit Haken und Stift stehen darf (ADR 0306,
 * Punkt 1): klar gelesen, und kein Befund der Gegenrechnung an ihr. Wie
 * `istKlar` im Pruefbildschirm des Vertrags, der jede Angabe mit einem Befund
 * zur Marke „prüfen“ macht, gleich welchen Gewichts.
 */
export function klarOhneBefund(zustand: Lesezustand, befunde: readonly unknown[]): boolean {
  return zustand === 'klar' && befunde.length === 0;
}

// --- Die Betraege je Einheit einer Messdienstabrechnung (Issue #1177) --------

/**
 * Der Lesezustand eines Betrags je Einheit aus einer Messdienstabrechnung.
 *
 * `quellen` sind die Zeilen der Lesung, aus denen er stammt
 * (`einheitsbetrag.<n>`, die Schluessel von `belegFundstellen`); mehrere, wo
 * die Vorbelegung Zeilen derselben Einheit zusammengezaehlt hat. `gelesen`
 * nennt den gelesenen Betrag je Zeile in Cent.
 *
 * Klar ist er nur, wenn jede seiner Zeilen klar gelesen ist, gemessen an ihrer
 * Fundstelle wie jeder Betrag einer Rechnung (`zustandAusFundstelle`). Sonst
 * der Zustand der ersten Zeile, die es nicht ist.
 *
 * Null heisst: **kein Lesezustand**, weil der Betrag nicht der gelesene ist --
 * keine Quelle, eine Quelle, die die Lesung nicht kennt, oder ein Betrag, der
 * nicht die Summe seiner Zeilen ist (der Vermieter hat ihn geaendert). Dann
 * gilt er nie als klar. Hier wird verglichen, nicht gerechnet: die Summe ist
 * eine Probe, kein Wert, den jemand sieht.
 */
export function zustandDesEinheitsbetrags(
  betragCent: number | null,
  quellen: readonly string[] | undefined,
  gelesen: ReadonlyMap<string, number>,
  fundstellen: Readonly<Record<string, Fundstelle>>,
): Lesezustand | null {
  if (betragCent === null || quellen === undefined || quellen.length === 0) return null;
  if (quellen.some((q) => !gelesen.has(q))) return null;
  if (quellen.reduce((summe, q) => summe + (gelesen.get(q) as number), 0) !== betragCent) return null;
  for (const q of quellen) {
    const zustand = zustandAusFundstelle(gelesen.get(q), fundstellen[q] ?? null);
    if (zustand !== 'klar') return zustand;
  }
  return 'klar';
}

/** Was `mitLesung` von einer gelesenen Zeile braucht: Nummer, Betrag und Ausschnitt (`Paketzeile`). */
export type GeleseneZeile = { nummer?: number; betragCent: number; fundstelle: string | null };

/**
 * Setzt an jeden Betrag je Einheit mit `quellen` aus dieser Lesung seinen Lesezustand
 * (`zustandDesEinheitsbetrags`) und den Ausschnitt seiner Zeile, wie die
 * Vorbelegung ihn setzt: bei einer einzigen Zeile deren `fundstelle`, sonst
 * null. Wo es keinen Lesezustand gibt, faellt er weg. Ein Betrag ohne
 * `quellen` bleibt bis auf den Lesezustand, wie er ist. Rein. Issue #1177.
 */
export function mitLesung<
  B extends {
    betrag_cent: number | null; quellen?: { lesung: string; zeilen: string[] }; fundstelle?: string | null; lesezustand?: Lesezustand;
  },
  P extends { betraege_je_einheit: B[] },
>(
  positionen: readonly P[],
  /** Die Kennung der Lesung, aus der `zeilen` und `fundstellen` stammen. */
  lesung: string,
  zeilen: readonly GeleseneZeile[],
  fundstellen: Readonly<Record<string, Fundstelle>>,
): P[] {
  const gelesen = new Map<string, number>();
  const ausschnitt = new Map<string, string | null>();
  for (const z of zeilen) {
    if (z.nummer === undefined) continue;
    gelesen.set(`einheitsbetrag.${z.nummer}`, z.betragCent);
    ausschnitt.set(`einheitsbetrag.${z.nummer}`, z.fundstelle);
  }
  return positionen.map((p) => ({
    ...p,
    betraege_je_einheit: p.betraege_je_einheit.map((b) => {
      const ohne = { ...b };
      delete ohne.lesezustand;
      if (b.quellen === undefined) return ohne;
      // Quellen aus einer anderen Lesung zeigen auf fremde Zeilen: kein
      // Ausschnitt, kein Lesezustand, also nie klar.
      if (b.quellen.lesung !== lesung) {
        delete ohne.fundstelle;
        return ohne;
      }
      const z = b.quellen.zeilen;
      const zustand = zustandDesEinheitsbetrags(b.betrag_cent, z, gelesen, fundstellen);
      const stelle = z.length === 1 ? ausschnitt.get(z[0]) ?? null : null;
      return { ...ohne, fundstelle: stelle, ...(zustand === null ? {} : { lesezustand: zustand }) };
    }),
  }));
}

// --- Der Zustand einer Uebernahme, ADR 0206 ----------------------------------

/**
 * Nicht uebernommen, uebernommen und ungeprueft, oder geprueft -- aus den
 * beiden Spalten am Blatt (Migration 0064). Der Haken geht vor: ein
 * bestaetigtes Blatt behaelt seinen Vermerk, ist aber geprueft.
 */
export function uebernahmezustand(
  vomNutzerGeprueft: boolean,
  automatischUebernommenAm: string | null,
): Uebernahmezustand {
  if (vomNutzerGeprueft) return 'geprueft';
  return automatischUebernommenAm === null ? 'nicht_uebernommen' : 'ungeprueft';
}
