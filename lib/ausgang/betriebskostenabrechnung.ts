// Das Dokument der Betriebskostenabrechnung an einen Mieter, als Beschreibung
// fuer pdfmake. ADR 0243, ADR 0244.
//
// **Eine reine Funktion.** Sie bekommt alles, was auf dem Blatt steht, schon
// fertig: die Zahlen aus dem festgehaltenen Stand, die Bezugsgroessen als
// Text, die Namen, die Anschriften, das Zahlungskonto. Sie rechnet nichts nach
// und liest nichts nach; sie setzt nur. Was sie liefert, ist ein gewoehnliches
// Objekt -- pdfmake macht erst `lib/server/pdf.ts` daraus. So laesst sich am
// Objekt pruefen, was im Dokument steht, ohne ein PDF zu oeffnen.
//
// **Kein Betrag entsteht hier.** Jede Zahl kommt aus dem Rechenkern
// (`lib/abrechnung/`) und wird nur formatiert (Regel 1 und 3). Auch die Summe
// ist dessen `summeCent`, nicht die Summe der gedruckten Zeilen.
//
// **Kein Lieferant, nirgends im Dokument** (ADR 0371, Punkt 6). Die Zeilen
// heissen wie ihre Kostenart, so kommen sie aus dem Stand
// (`zeilenbezeichnung` in lib/kostenzeilen.ts); einen Lieferanten bekommt
// diese Funktion gar nicht erst.
//
// **Jede Kostenart mit einem Namen** (ADR 0380, Punkt 1). Wo der Katalog
// zwei Woerter oder eine Auswahl nennt ("Niederschlagswasser, Regenwasser"),
// steht im Brief eines (`briefname`). Gespeichert bleibt der Name des Katalogs.
//
// **Die Aufteilung ist nach dem Schluessel gruppiert** (Lasse, 2026-10-01:
// „mathematisch nachvollziehbar“, aber nicht als Formel im Tabellenkopf). Jede
// Gruppe nennt einmal, wonach verteilt wird und welcher Teil davon auf die
// Wohnung faellt -- „Ihre Wohnung: 120,0 m² von 480,0 m²“ --, darunter stehen
// die Kostenarten mit Gesamtkosten und Anteil. Ein Betrag je Einheit und eine
// Zwischensumme je Gruppe werden nicht gedruckt: beides waere eine Rechnung,
// die der Rechenkern nicht macht.
//
// **Die Texte sind ein Vorschlag und rechtlich ungeprueft.** Fest im Dokument
// stehen die Zahlungsaufforderung oder das Guthaben und die Bankverbindung.
// Oben und unten steht ein Text aus der Vorlage, die der Vermieter nach ADR
// 0243 je Haus anpassen kann.
//
// **Gesetzt nach DIN 5008, Form B**, so weit es fuer einen Fensterumschlag
// zaehlt: das Anschriftfeld 45 mm von oben und 25 mm vom linken Rand, die
// Ruecksendeangabe darin oben, Falz- und Lochmarken am Rand. Die Farben sind
// die beiden Toene der Oberflaeche im hellen Modus: das Marineblau der Knoepfe
// (`--color-navy`) fuer Schrift und Linien, der blaugraue Lichthof
// (`--schein-hof`) als Flaeche.

import { centZuEuro } from '../geld-text.ts';
import { ibanInGruppen } from '../iban.ts';
import { gleicherName } from './angaben.ts';
import type { Umlageschluessel } from '../vertrag.ts';
import { LOHNART_FUNDSTELLE, LOHNART_IM_DOKUMENT, type Lohnart } from '../lohnkosten.ts';

// --- Was hereinkommt ---------------------------------------------------------

/** Ein Tag als JJJJ-MM-TT. */
type Tag = string;

export type Abrechnungszeile = {
  bezeichnung: string;
  schluessel: Umlageschluessel;
  /** Der volle Betrag der Kostenart. */
  gesamtCent: number;
  /** Der Teil, der vorweg abgezogen wurde (ADR 0148); 0 im Normalfall. */
  vorwegabzugCent: number;
  /** Was verteilt wurde. */
  umgelegtCent: number;
  /**
   * Wonach verteilt wurde, fertig als Text: das ganze Haus und die Wohnung,
   * etwa "480,0 m²" und "120,0 m²". Null, wo nicht nach einer Groesse verteilt
   * wird (Direktzuordnung, Messdienst, nicht umlagefaehig).
   */
  bezug: {
    gesamt: string; wohnung: string; hinweis?: string;
    /** Nur bei einer Direktzuordnung mit Anteilen aus der eigenen Abrechnung (ADR 0357): "59,99 %". */
    prozent?: string;
    /** Nur bei einer Verteilung nach Anzahl (ADR 0510): was gezaehlt wird, etwa "Rauchwarnmelder". */
    anzahl?: string;
  } | null;
  /** Was davon auf dieses Mietverhaeltnis faellt. */
  anteilCent: number;
  /**
   * Wahr, wenn der Anteil der Vorwegabzug dieser Einheit ist und nicht nach
   * dem Schluessel verteilt wurde (ADR 0266). Fehlt heisst nein.
   */
  vorwegZugeordnet?: boolean;
  /**
   * Wahr, wenn dieses Mietverhaeltnis die Zeile nicht traegt, weil der
   * Mietvertrag sie nicht vereinbart (ADR 0433, Punkt 7; #1685). Der Anteil
   * ist dann 0, und die Zeile steht trotzdem da, mit dem Vermerk darunter.
   * Fehlt heisst nein.
   */
  nichtUmgelegt?: boolean;
  /**
   * Wahr, wenn der Anteil aus der Zwischenablesung beim Mieterwechsel kommt
   * (ADR 0289): `bezug.wohnung` ist dann die Menge dieses Mieters, und die
   * Tage spielen keine Rolle. Fehlt heisst nein.
   */
  nachZwischenablesung?: boolean;
  /**
   * Die Lohnkosten nach § 35a EStG dieser Kostenart und der Teil, der auf das
   * Mietverhaeltnis faellt, aus dem Rechenkern (ADR 0379). `art` ist
   * `haushaltsnah` oder `handwerk`. Fehlt: keine.
   */
  lohnkosten?: { gesamtCent: number; anteilCent: number; art: string };
};

export type Abrechnungsdokumentdaten = {
  /** Wer verschickt: der Vermieter laut Profil, bei einer Gesellschaft deren Name. */
  absender: { name: string; anschrift: string[]; kontakt: string[] };
  /** An wen: die Mieter und die Anschrift, an die das Dokument geht. */
  empfaenger: { namen: string[]; anschrift: string[] };
  /** Der Tag, an dem das Dokument entsteht. */
  datum: Tag;
  /**
   * Das Haus, wie es auf dem Blatt heisst. Steht im Kopf auch dann, wenn der
   * Brief an die Wohnung geht: nach einem Auszug geht er an eine andere
   * Anschrift, und dann sagt nur diese Zeile, um welches Haus es geht (ADR
   * 0371, Punkt 7).
   */
  objekt: { bezeichnung: string };
  /**
   * Die Wohnung, wie sie im Haus heisst ("EG links"). Ohne Anschrift: die
   * steht schon beim Empfaenger und beim Objekt (ADR 0371, Punkt 7).
   */
  einheit: { bezeichnung: string };
  abrechnungszeitraum: { von: Tag; bis: Tag };
  /**
   * Der Teil des Abrechnungszeitraums, in dem dieses Mietverhaeltnis lief.
   * Im Kopf nur, wenn er vom Abrechnungszeitraum abweicht (ADR 0371, Punkt 7).
   */
  nutzungszeitraum: { von: Tag; bis: Tag };
  /** Tage im Abrechnungszeitraum und davon in der Wohnung, aus dem Rechenkern. */
  tage: { zeitraum: number; genutzt: number };
  zeilen: Abrechnungszeile[];
  /** Die Summe aus dem Rechenkern, nicht nachgerechnet. */
  summeCent: number;
  vorauszahlungBetriebskostenCent: number;
  vorauszahlungHeizkostenCent: number;
  vorauszahlungCent: number;
  /**
   * Was der Mieter tatsaechlich vorausgezahlt hat, wenn es angegeben ist und
   * vom vereinbarten abweicht (ADR 0303). Dann nennt das Blatt beide und
   * zieht diesen ab.
   */
  vorauszahlungGeleistetCent?: number;
  /** Positiv: Nachzahlung. Negativ: Guthaben. */
  ergebnisCent: number;
  zahlungskonto: { iban: string; inhaber: string };
  /** Die Texte oben und unten, mit Platzhaltern (`fuelleVorlage`). */
  texte: { oben: string; unten: string };
  /**
   * Das Datum der zuletzt versendeten Fassung, wenn diese sie ersetzt -- null,
   * wenn der Mieter noch keine bekommen hat. ADR 0243.
   */
  ersetzt: Tag | null;
  /** Nach wie vielen Tagen eine Nachzahlung faellig ist. */
  zahlungszielTage: number;
  /**
   * Die Summe der Lohnkosten des Mieters je Art, aus dem Rechenkern (ADR
   * 0379). Fehlt: keine, und die Seite dazu entfaellt.
   */
  lohnkostenJeArt?: Array<{ art: string; anteilCent: number }>;
  /**
   * Die Lohnkosten, die der Messdienst fuer diese Wohnung druckt (ADR 0403),
   * wie gedruckt und vom Rechenkern diesem Mietverhaeltnis zugeordnet. Ihr
   * Anteil steckt schon in `lohnkostenJeArt`. Fehlt: keine, und es bleibt beim
   * Satz zum Messdienst.
   */
  lohnkostenMessdienst?: Array<{
    bezeichnung: string; art: string; gesamtCent: number | null; lohnkostenCent: number | null; anteilCent: number;
  }>;
};

// --- Die Texte ---------------------------------------------------------------

/**
 * Der Standardtext oben. Platzhalter in geschweiften Klammern, siehe
 * `fuelleVorlage`. Vorschlag, rechtlich ungeprueft.
 */
export const STANDARDTEXT_OBEN =
  'hiermit erhalten Sie die Abrechnung der Betriebskosten für Ihre Wohnung ({einheit}) '
  + 'im Haus {objekt} für die Zeit vom {von} bis {bis}. Wie sich Ihr Anteil '
  + 'zusammensetzt, steht auf der folgenden Seite.';

/** Der Standardtext unten. Vorschlag, rechtlich ungeprueft. */
export const STANDARDTEXT_UNTEN =
  'Bei Fragen zu dieser Abrechnung melden Sie sich gern.';

/**
 * Wie eine Kostenart im Brief an den Mieter heisst, wo der Katalog mehr als
 * einen Namen traegt (ADR 0380, Punkt 1). Schluessel ist die Bezeichnung des
 * Katalogs, wie sie im Stand steht; was hier nicht steht, bleibt, wie es ist.
 *
 * Nur fuer das Blatt. In der Oberflaeche und im Stand heisst die Kostenart
 * weiter wie im Katalog: dort hilft dem Vermieter die Aufzaehlung beim
 * Zuordnen einer Rechnung, dem Mieter wirft sie Fragen auf ("Welches
 * Ungeziefer?"). Zwei Kostenarten bekommen nie denselben Briefnamen, und keiner
 * ist der Katalogname einer anderen Kostenart; das prueft der Test.
 */
export const BRIEFNAME: Readonly<Record<string, string>> = {
  'Niederschlagswasser, Regenwasser': 'Niederschlagswasser',
  'Entwässerung, Schmutzwasser': 'Schmutzwasser',
  'Gebäudereinigung und Ungezieferbekämpfung': 'Gebäudereinigung',
  'Allgemeinstrom, Beleuchtung': 'Allgemeinstrom',
  'Hauswart, Hausmeister': 'Hausmeister',
  'Sachversicherung Gebäude': 'Gebäudeversicherung',
  // Seit ADR 0486, Punkt 5: neu gelesene Versicherungen stehen als eine Zeile.
  'Versicherung umlegbar': 'Versicherungen',
  'Messdienst: Ablesung, Berechnung, Aufteilung': 'Ablesung und Abrechnung',
  'Miete Heizkostenverteiler oder Wärmezähler': 'Gerätemiete Heizung',
  'Miete Warmwasserzähler': 'Gerätemiete Warmwasser',
  'Miete Kaltwasserzähler': 'Gerätemiete Kaltwasser',
};

/** Der Name einer Kostenart im Brief (`BRIEFNAME`). */
export function briefname(bezeichnung: string): string {
  return BRIEFNAME[bezeichnung] ?? bezeichnung;
}

/** Wie ein Schluessel nach „Nach“ im Kopf einer Gruppe heisst, im Dativ. */
export const SCHLUESSEL_IM_DOKUMENT: Record<Umlageschluessel, string> = {
  wohnflaeche: 'Wohnfläche',
  personen: 'Personen',
  einheiten: 'Wohnungen',
  verbrauch: 'Verbrauch',
  miteigentumsanteile: 'Miteigentumsanteilen',
  externe_abrechnung: 'laut Messdienst',
  direktzuordnung: 'nur Ihre Wohnung',
  nicht_umlagefaehig: 'nicht umlagefähig',
};

// --- Formate -----------------------------------------------------------------

/** 1234,5 Euro als "1.234,50 €". */
export function euro(cent: number): string {
  return `${centZuEuro(cent)} €`;
}

/** "2025-12-31" als "31.12.2025". */
export function datumDe(tag: Tag): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tag);
  if (!m) throw new Error(`"${tag}" ist kein Datum im Format JJJJ-MM-TT.`);
  return `${m[3]}.${m[2]}.${m[1]}`;
}

/**
 * Setzt die Platzhalter einer Vorlage ein: {einheit}, {objekt}, {von}, {bis}.
 * Ein unbekannter Platzhalter bleibt stehen, wie er ist -- lieber sichtbar
 * falsch als still leer.
 */
export function fuelleVorlage(vorlage: string, d: Abrechnungsdokumentdaten): string {
  const werte: Record<string, string> = {
    einheit: d.einheit.bezeichnung,
    objekt: d.objekt.bezeichnung,
    von: datumDe(d.abrechnungszeitraum.von),
    bis: datumDe(d.abrechnungszeitraum.bis),
  };
  return vorlage.replace(/\{(\w+)\}/g, (ganz, name: string) => werte[name] ?? ganz);
}

/** "Anna Schmidt", bei mehreren "Anna Schmidt und Bernd Schmidt". */
function aufzaehlung(namen: string[]): string {
  if (namen.length <= 1) return namen[0] ?? '';
  return `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]}`;
}

/** Wie das Ergebnis heisst: Nachzahlung, Guthaben oder ausgeglichen. */
export function ergebnisname(ergebnisCent: number): string {
  return ergebnisCent > 0 ? 'Ihre Nachzahlung' : ergebnisCent < 0 ? 'Ihr Guthaben' : 'Ausgeglichen';
}

/**
 * Der Pflichtsatz zum Ergebnis. Eine Nachzahlung mit Zahlungsziel und Konto,
 * ein Guthaben mit Auszahlung, null mit einem Satz, der das sagt.
 */
export function ergebnissatz(d: Abrechnungsdokumentdaten): string {
  if (d.ergebnisCent > 0) {
    return `Bitte überweisen Sie die Nachzahlung von ${euro(d.ergebnisCent)} innerhalb von `
      + `${d.zahlungszielTage} Tagen nach Erhalt dieser Abrechnung auf dieses Konto:`;
  }
  if (d.ergebnisCent < 0) {
    return `Das Guthaben von ${euro(-d.ergebnisCent)} wird Ihnen innerhalb von `
      + `${d.zahlungszielTage} Tagen nach Erhalt dieser Abrechnung ausgezahlt.`;
  }
  return 'Ihre Vorauszahlungen decken die Kosten genau. Es ergibt sich weder eine Nachzahlung noch ein Guthaben.';
}

/**
 * Die Bankverbindung in der Fusszeile (ADR 0380, Punkt 2). Der Brief nennt
 * einen Absender: heisst das Konto wie er, steht sein Name davor. Heisst es
 * anders, steht der Kontoinhaber ausdruecklich als solcher da und nicht wie
 * ein zweiter Name des Absenders. Verglichen wird ohne Gross- und
 * Kleinschreibung und ohne doppelte Leerzeichen.
 */
export function bankzeile(d: Abrechnungsdokumentdaten): string {
  const iban = `IBAN ${ibanInGruppen(d.zahlungskonto.iban)}`;
  /* Dieselbe Regel wie die Warnung vorab (#1196), aus lib/ausgang/angaben.ts. */
  return gleicherName(d.zahlungskonto.inhaber, d.absender.name)
    ? `${d.absender.name} · ${iban}`
    : `${d.absender.name} · Kontoinhaber ${d.zahlungskonto.inhaber} · ${iban}`;
}

/** Ob das Mietverhaeltnis nur einen Teil des Zeitraums lief. */
function teilweise(d: Abrechnungsdokumentdaten): boolean {
  return d.tage.genutzt !== d.tage.zeitraum;
}

/**
 * Ob der Kopf die Nutzung eigens nennt: nur, wenn sie vom Abrechnungszeitraum
 * abweicht, bei Ein- oder Auszug im Jahr (ADR 0371, Punkt 7). Verglichen
 * werden die beiden Tage, wie sie dastehen.
 */
export function eigeneNutzung(d: Abrechnungsdokumentdaten): boolean {
  return d.nutzungszeitraum.von !== d.abrechnungszeitraum.von
    || d.nutzungszeitraum.bis !== d.abrechnungszeitraum.bis;
}

/**
 * Der Satz unter der Aufteilung, wenn der Mieter nur einen Teil des Zeitraums
 * in der Wohnung war; sonst null. Der Satz, jeder Betrag sei auf den Cent
 * gerundet, steht seit ADR 0508 nicht mehr da (Lasse, 2026-11-17: „lass ihn
 * immer weg“).
 */
export function nutzungshinweis(d: Abrechnungsdokumentdaten): string | null {
  return teilweise(d)
    ? `Sie haben die Wohnung an ${d.tage.genutzt} von ${d.tage.zeitraum} Tagen genutzt; `
      + 'Ihr Anteil ist deshalb der entsprechende Teil des Anteils der Wohnung.'
    : null;
}

/** Der Kopf der Gruppe des Messdienstes (ADR 0380, Punkt 3; Wortlaut ADR 0508). */
export const MESSDIENST_GRUPPENKOPF =
  'Vom Messdienst abgerechnet, siehe die Abrechnung des Messdienstes für Ihre Wohnung';

/**
 * Wie eine Gruppe ueberschrieben ist: wonach verteilt wird und welcher Teil
 * auf die Wohnung faellt.
 */
export function gruppenkopf(z: Abrechnungszeile, d: Abrechnungsdokumentdaten): string {
  // Nach einer Zwischenablesung ist die Menge schon die des Mieters; ein
  // Tagesanteil darauf waere falsch (ADR 0289).
  const tage = teilweise(d) && z.bezug && !z.nachZwischenablesung
    ? `, davon Ihre ${d.tage.genutzt} von ${d.tage.zeitraum} Tagen` : '';
  // Der Vorwegabzug dieser Einheit (ADR 0266): nicht verteilt, sondern ihr
  // zugeordnet, gleich nach welchem Schluessel der Rest ging.
  if (z.vorwegZugeordnet) {
    return teilweise(d)
      ? `Ihnen vorweg zugeordnet, davon Ihre ${d.tage.genutzt} von ${d.tage.zeitraum} Tagen`
      : 'Ihnen vorweg zugeordnet';
  }
  switch (z.schluessel) {
    // Die Aufteilung dieser Kosten steht nicht hier, sondern in der
    // Abrechnung des Messdienstes; der Kopf sagt, wo (ADR 0380, Punkt 3).
    // Seit ADR 0508 ohne „seine“: es las sich, als sei die Wohnung gemeint.
    case 'externe_abrechnung': return MESSDIENST_GRUPPENKOPF;
    case 'direktzuordnung':
      // An mehrere Einheiten, jede mit ihrem Anteil (ADR 0357; Lasse,
      // 2026-10-14, Frage 32): aus der eigenen Abrechnung der Anteil in
      // Prozent, sonst die Stueckzahl. An eine einzige: nur Ihre Wohnung.
      if (z.bezug?.prozent) return `Ihr Anteil ${z.bezug.prozent}${tage}`;
      // Nach Anzahl mit dem, was gezaehlt wird (ADR 0510; Lasse, 2026-11-17).
      if (z.bezug?.anzahl) return `Nach Anzahl der ${z.bezug.anzahl}: Ihre Wohnung ${z.bezug.wohnung} von ${z.bezug.gesamt}${tage}`;
      if (z.bezug) return `Nach Anteilen: Ihre Wohnung ${z.bezug.wohnung} von ${z.bezug.gesamt}${tage}`;
      return teilweise(d) ? `Nur Ihre Wohnung, davon Ihre ${d.tage.genutzt} von ${d.tage.zeitraum} Tagen` : 'Nur Ihre Wohnung';
    case 'nicht_umlagefaehig': return 'Nicht umlagefähig';
    default:
      return z.bezug
        ? `Nach ${SCHLUESSEL_IM_DOKUMENT[z.schluessel]}: Ihre Wohnung ${z.bezug.wohnung} von ${z.bezug.gesamt}${tage}`
          + (z.bezug.hinweis ? `. ${z.bezug.hinweis}` : '')
        : `Nach ${SCHLUESSEL_IM_DOKUMENT[z.schluessel]}`;
  }
}

/**
 * In welcher Folge die Gruppen im Dokument stehen (ADR 0371, Punkt 4): fest
 * nach Schluessel, nicht nach dem ersten Auftreten. Was ihr vorweg zugeordnet
 * ist, steht zuletzt.
 */
export const GRUPPENFOLGE: readonly (Umlageschluessel | 'vorweg')[] = [
  'wohnflaeche', 'miteigentumsanteile', 'personen', 'einheiten', 'verbrauch',
  'externe_abrechnung', 'direktzuordnung', 'vorweg',
];

/**
 * Die Zeilen nach Gruppen, in fester Folge der Schluessel (`GRUPPENFOLGE`,
 * ADR 0371); innerhalb einer Gruppe in der Reihenfolge des Standes, die seit
 * ADR 0347 die des Katalogs ist. Eine Gruppe ist derselbe Schluessel mit
 * derselben Bezugsgroesse; zwei Gruppen desselben Schluessels stehen in der
 * Reihenfolge ihres ersten Auftretens. Was nicht umlagefaehig ist, traegt der
 * Vermieter und steht nicht im Dokument an den Mieter.
 *
 * Ebenso fehlt jede Kostenart, an der dieser Mieter 0,00 € traegt (#433,
 * #568; Lasse, 2026-10-02): eine Rechnung ueber 0,00 €, Kosten, die direkt
 * einer anderen Wohnung zugeordnet sind, und Kosten, die ganz als Gewerbe
 * vorweg abgezogen wurden. Sie bleiben in der Rechnung und in den abgelegten
 * Daten der Fassung (`inhalt`); nur gedruckt werden sie nicht, und ein Satz
 * dazu auch nicht. Verglichen wird nur mit null, gerechnet wird nichts: die
 * Summe bleibt `summeCent`, und eine ausgelassene Zeile traegt zu ihr nichts
 * bei. Weil eine Gruppe erst mit ihrer ersten gedruckten Zeile entsteht,
 * bleibt keine Kopfzeile ohne Kostenart stehen.
 */
export function gruppen(d: Abrechnungsdokumentdaten): Array<{ kopf: string; zeilen: Abrechnungszeile[] }> {
  const je = new Map<string, { stelle: number; kopf: string; zeilen: Abrechnungszeile[] }>();
  for (const z of d.zeilen) {
    if (z.schluessel === 'nicht_umlagefaehig') continue;
    // Eine Zeile mit 0,00 € faellt weg (#433, #568), ausser der Mietvertrag
    // vereinbart sie nicht: dann steht sie mit Vermerk da (ADR 0433, Punkt 7).
    if (z.anteilCent === 0 && !z.nichtUmgelegt) continue;
    const schluessel = z.vorwegZugeordnet
      ? 'vorweg'
      : `${z.schluessel}|${z.bezug?.gesamt ?? ''}|${z.bezug?.wohnung ?? ''}|${z.bezug?.anzahl ?? ''}`;
    const stelle = GRUPPENFOLGE.indexOf(z.vorwegZugeordnet ? 'vorweg' : z.schluessel);
    const gruppe = je.get(schluessel) ?? { stelle: stelle < 0 ? GRUPPENFOLGE.length : stelle, kopf: gruppenkopf(z, d), zeilen: [] };
    gruppe.zeilen.push(z);
    je.set(schluessel, gruppe);
  }
  // Array.prototype.sort ist stabil: Gruppen derselben Stelle behalten ihre Folge.
  return [...je.values()].sort((a, b) => a.stelle - b.stelle).map(({ kopf, zeilen }) => ({ kopf, zeilen }));
}

// --- Satz --------------------------------------------------------------------

/** Millimeter in Punkt, der Einheit von pdfmake. */
const mm = (wert: number) => Math.round(wert * 72 / 25.4 * 100) / 100;

const RAND_LINKS = 25;
const RAND_RECHTS = 20;
const TEXTBREITE = 210 - RAND_LINKS - RAND_RECHTS;

/** Das Marineblau der Knoepfe im hellen Modus, `--color-navy`. */
export const AKZENT = '#20273B';
/** Der blaugraue Lichthof hinter den Seiten im hellen Modus, `--schein-hof`. */
export const FLAECHE = '#D9DEEA';
const LEISE = '#6B7080';
const LINIE = '#D5D8E0';

/** Ein Knoten der Beschreibung. Absichtlich offen: pdfmake kennt viele Formen. */
export type Knoten = string | { [schluessel: string]: unknown };

/** Die Beschreibung, wie pdfmake sie nimmt. Nur die Schluessel, die hier vorkommen. */
export type Dokumentbeschreibung = {
  version: string;
  subset: string;
  language: string;
  info: { title: string; author: string; subject: string; creator: string; producer: string };
  pageSize: 'A4';
  pageMargins: [number, number, number, number];
  defaultStyle: { font: string; fontSize: number; lineHeight: number; color: string; fontFeatures: Record<string, boolean> };
  styles: Record<string, Record<string, unknown>>;
  background: Knoten;
  footer: (seite: number, seiten: number) => Knoten;
  content: Knoten[];
  /** Wann vor einem Knoten eine neue Seite beginnt; pdfmake fragt jeden einmal. */
  pageBreakBefore: (knoten: Umbruchknoten, hilfe: Umbruchhilfe) => boolean;
  /** Quer über jeder Seite; nur an der Vorschau eines Entwurfs (ADR 0431). */
  watermark?: { text: string; color: string; opacity: number; bold: boolean };
};

/** Die Schriftfamilie, unter der `lib/server/pdf.ts` Commissioner anmeldet. */
export const SCHRIFT = 'Commissioner';

/** Eine Zeile Name links, Wert rechts, fuer die Uebersicht. */
function betragszeile(name: string, wert: string, hervor = false): Knoten[] {
  const farbe = hervor ? { color: AKZENT } : {};
  return [
    { text: name, bold: hervor, ...farbe },
    { text: wert, bold: hervor, alignment: 'right', ...farbe },
  ];
}

/**
 * Die Vorauszahlungen in der Uebersicht. Weicht das Gezahlte vom Vereinbarten
 * ab, stehen beide da: das Vereinbarte ohne Minus, abgezogen wird das
 * Gezahlte (ADR 0303). Das Gezahlte wird nicht auf Betriebs- und Heizkosten
 * aufgeteilt.
 */
function vorauszahlungszeilen(d: Abrechnungsdokumentdaten): Knoten[][] {
  const vereinbart = d.vorauszahlungBetriebskostenCent + d.vorauszahlungHeizkostenCent;
  const geleistet = d.vorauszahlungGeleistetCent;
  if (geleistet === undefined || geleistet === vereinbart) {
    return [
      betragszeile('Ihre Vorauszahlungen für Betriebskosten', `− ${euro(d.vorauszahlungBetriebskostenCent)}`),
      ...(d.vorauszahlungHeizkostenCent
        ? [betragszeile('Ihre Vorauszahlungen für Heizkosten', `− ${euro(d.vorauszahlungHeizkostenCent)}`)]
        : []),
    ];
  }
  return [
    betragszeile('Vereinbarte Vorauszahlungen für Betriebskosten', euro(d.vorauszahlungBetriebskostenCent)),
    ...(d.vorauszahlungHeizkostenCent
      ? [betragszeile('Vereinbarte Vorauszahlungen für Heizkosten', euro(d.vorauszahlungHeizkostenCent))]
      : []),
    betragszeile('Von Ihnen gezahlt', `− ${euro(geleistet)}`),
  ];
}

/** Die Uebersicht: Kosten, Vorauszahlungen, Ergebnis, auf blaugrauer Flaeche. */
function uebersicht(d: Abrechnungsdokumentdaten): Knoten {
  const body: Knoten[][] = [
    [{ text: 'Auf einen Blick', bold: true, color: AKZENT, colSpan: 2 }, ''],
    betragszeile('Ihre Kosten', euro(d.summeCent)),
    ...vorauszahlungszeilen(d),
    betragszeile(ergebnisname(d.ergebnisCent), euro(Math.abs(d.ergebnisCent)), true),
  ];
  return {
    table: { widths: ['*', 'auto'], body },
    layout: {
      fillColor: () => FLAECHE,
      hLineWidth: (i: number, node: { table: { body: unknown[] } }) => (i === node.table.body.length - 1 ? 1 : 0),
      vLineWidth: () => 0,
      hLineColor: () => AKZENT,
      paddingLeft: () => 8,
      paddingRight: () => 8,
      paddingTop: (i: number) => (i === 0 ? 7 : 2.5),
      paddingBottom: (i: number, node: { table: { body: unknown[] } }) => (i === node.table.body.length - 1 ? 7 : 2.5),
    },
    unbreakable: true,
  };
}

/**
 * Eine Zeile der Aufteilung: Kostenart, Gesamtkosten, Anteil. Jede Zelle
 * traegt `kennung` mit dem Buchstaben ihrer Spalte (`umbruchregel`).
 */
function kostenzeile(z: Abrechnungszeile, kennung: string): Knoten[] {
  return [
    {
      stack: [
        // Die Kennung am Text und nicht am Stapel: pdfmake fuehrt nur
        // Knoten mit eigener Stelle auf der Seite, und das ist der Text.
        { text: briefname(z.bezeichnung), id: `${kennung}:a` },
        // Ein Vorwegabzug muss ausgewiesen sein (ADR 0148). Er steht unter
        // der Kostenart; in der Spalte steht, was danach verteilt wurde.
        // Bei der Einheit, der er zugeordnet ist, steht er als ihr Anteil
        // da, und die Spalte nennt die vollen Kosten (ADR 0266).
        ...(z.vorwegabzugCent && !z.vorwegZugeordnet
          ? [{ text: `${euro(z.gesamtCent)} abzüglich Gewerbe ${euro(z.vorwegabzugCent)}`, style: 'fussnote' }]
          : []),
        // Warum hier 0,00 € steht, waehrend andere Mieter die Kostenart
        // tragen (ADR 0433, Punkt 7; #1685).
        ...(z.nichtUmgelegt ? [{ text: NICHT_UMGELEGT_VERMERK, style: 'fussnote' }] : []),
      ],
    },
    { text: euro(z.vorwegZugeordnet ? z.gesamtCent : z.umgelegtCent), alignment: 'right', noWrap: true, id: `${kennung}:b` },
    { text: euro(z.anteilCent), alignment: 'right', bold: true, noWrap: true, id: `${kennung}:c` },
  ];
}

/** Der Vermerk unter einer Zeile, die das Mietverhaeltnis nicht traegt (ADR 0433, Punkt 7). */
export const NICHT_UMGELEGT_VERMERK = 'Nicht umgelegt: im Mietvertrag nicht vereinbart.';

/** Hat die letzte Gruppe hoechstens so viele Zeilen, geht sie ganz mit der Summe auf die naechste Seite. */
export const LETZTE_GRUPPE_GANZ = 8;

/** Was die Umbruchregel von pdfmake zu einem Knoten weiss: Kennung und Seiten. */
type Umbruchknoten = { id?: unknown; pageNumbers?: number[]; startPosition?: { pageNumber?: number } };
/** Was die Umbruchregel von pdfmake erfragen kann. */
type Umbruchhilfe = { getFollowingNodesOnPage: () => Umbruchknoten[] };

/**
 * Wann pdfmake vor einem Knoten der Aufteilung eine neue Seite beginnt
 * (ADR 0371, Punkt 5). Rein; sie bekommt nur die Kennungen, die
 * `aufteilung` an die Zellen schreibt, und die Kennungen der Knoten, die nach
 * dem gefragten auf derselben Seite stehen.
 *
 * - **Ein Gruppenkopf** beginnt eine neue Seite, wenn die erste Zeile seiner
 *   Gruppe nicht mehr auf seiner steht. Bei der letzten Gruppe mit hoechstens
 *   `LETZTE_GRUPPE_GANZ` Zeilen auch, wenn Summe und Fussnote nicht
 *   mehr dort stehen: dann geht die ganze Gruppe mit.
 * - **Die letzte Zeile** (jede ihrer drei Zellen) beginnt eine neue Seite,
 *   wenn Summe und Fussnote nicht mehr auf ihrer stehen. So steht die
 *   Summe nie allein oben auf einer Seite.
 *
 * pdfmake fragt jeden Knoten einmal, in der Folge des Dokuments, und setzt
 * nach jedem Ja neu. Der Kopf der Spalten wiederholt sich auf jeder Seite,
 * weil die Aufteilung eine Tabelle mit einer Kopfzeile ist.
 */
export function umbruchregel(knoten: Umbruchknoten, hilfe: Umbruchhilfe): boolean {
  const id = typeof knoten.id === 'string' ? knoten.id : '';
  const kopf = /^aufteilung:kopf:(\d+):(\d+):(\d+)$/.exec(id);
  const zeile = /^aufteilung:zeile:(\d+):(\d+):(\d+):(\d+):[abc]$/.exec(id);
  if (!kopf && !zeile) return false;
  // Ein Knoten steht nur dann auf derselben Seite, wenn er ganz dort steht:
  // pdfmake fuehrt an einer Zeile, die es auf die naechste Seite geschoben
  // hat, auch die Stelle ihres ersten Versuchs.
  const seite = knoten.startPosition?.pageNumber ?? knoten.pageNumbers?.[0];
  const danach = () => new Set(hilfe.getFollowingNodesOnPage()
    .filter((k) => (k.pageNumbers ?? []).length > 0 && (k.pageNumbers ?? []).every((p) => p === seite))
    .map((k) => (typeof k.id === 'string' ? k.id : '')));
  const mitSumme = (auf: Set<string>) => auf.has('aufteilung:summe') && auf.has('aufteilung:fussnote');
  if (kopf) {
    const [, gruppe, letzte, zeilenDerLetzten] = kopf.map(Number);
    const auf = danach();
    if (![...auf].some((k) => k.startsWith(`aufteilung:zeile:${gruppe}:0:`))) return true;
    return gruppe === letzte && zeilenDerLetzten <= LETZTE_GRUPPE_GANZ && !mitSumme(auf);
  }
  const [, gruppe, nummer, letzte, zeilenDerLetzten] = zeile!.map(Number);
  if (gruppe !== letzte || nummer !== zeilenDerLetzten - 1) return false;
  return !mitSumme(danach());
}

/**
 * Die Aufteilung: eine Tabelle mit dem Kopf der Spalten als Kopfzeile, je
 * Schluessel eine Zeile mit dem Kopf der Gruppe, darunter die Kostenarten, am
 * Ende die Summe. Der Kopf der Spalten wiederholt sich auf jeder Seite.
 *
 * **Jede Zelle traegt eine Kennung**, an der `umbruchregel` erkennt, was sie
 * ist: `aufteilung:kopf:<Gruppe>:<letzte Gruppe>:<Zeilen der letzten>` fuer
 * einen Gruppenkopf, `aufteilung:zeile:<Gruppe>:<Zeile>:<letzte
 * Gruppe>:<Zeilen der letzten>:<a|b|c>` fuer eine Kostenart,
 * `aufteilung:summe` und `aufteilung:fussnote`. So steht ein Gruppenkopf nie
 * allein am Seitenende und die Summe nie allein oben auf einer Seite (ADR
 * 0371, Punkt 5; Testlauf vom 2026-10-12 und Durchsicht vom 2026-10-13).
 */
function aufteilung(d: Abrechnungsdokumentdaten): Knoten {
  const kopf: Knoten[] = [
    { text: 'Kostenart', style: 'kopf' },
    { text: 'Gesamtkosten', style: 'kopf', alignment: 'right' },
    { text: 'Ihr Anteil', style: 'kopf', alignment: 'right' },
  ];
  const liste = gruppen(d);
  const letzte = liste.length - 1;
  const ende = `${letzte}:${liste[letzte]?.zeilen.length ?? 0}`;
  const body: Knoten[][] = [kopf];
  const gruppenzeilen = new Set<number>();
  liste.forEach((g, n) => {
    gruppenzeilen.add(body.length);
    body.push([{ text: g.kopf, bold: true, color: AKZENT, colSpan: 3, id: `aufteilung:kopf:${n}:${ende}` }, '', '']);
    g.zeilen.forEach((z, i) => body.push(kostenzeile(z, `aufteilung:zeile:${n}:${i}:${ende}`)));
  });
  body.push([
    { text: 'Ihre Kosten', bold: true, color: AKZENT, colSpan: 2, id: 'aufteilung:summe' }, '',
    { text: euro(d.summeCent), bold: true, color: AKZENT, alignment: 'right', noWrap: true },
  ]);

  return {
    table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths: ['*', 'auto', 'auto'], body },
    layout: {
      fillColor: (i: number) => (gruppenzeilen.has(i) ? FLAECHE : null),
      hLineWidth: (i: number, node: { table: { body: unknown[] } }) => {
        const ende = node.table.body.length;
        if (i === 1 || i === ende - 1) return 1;
        return i > 1 && i < ende - 1 && !gruppenzeilen.has(i) ? 0.4 : 0;
      },
      vLineWidth: () => 0,
      hLineColor: (i: number, node: { table: { body: unknown[] } }) =>
        (i === 1 || i === node.table.body.length - 1 ? AKZENT : LINIE),
      paddingLeft: () => 6,
      paddingRight: () => 6,
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
  };
}

// --- Lohnkosten nach § 35a EStG (ADR 0379) ----------------------------------

/**
 * Der Satz zu den Lohnkosten im Messdienst (ADR 0379, Punkt 7), solange der
 * Messdienst keine fuer diese Wohnung druckt (ADR 0403, Punkt 5). Vorschlag,
 * rechtlich ungeprueft.
 */
export const MESSDIENST_LOHNKOSTEN_SATZ =
  'Lohnkosten in den Kosten des Messdienstes stehen, soweit er sie ausweist, in seiner Abrechnung für Ihre Wohnung.';

/** Der Vermerk an einer Zeile, die der Messdienst druckt (ADR 0403, Punkt 3). */
export const MESSDIENST_LOHNKOSTEN_HERKUNFT = 'aus der Abrechnung des Messdienstes';

/**
 * Dass es dieselben Kosten sind wie auf dem Blatt des Messdienstes (ADR 0403,
 * Punkt 4 und Begruendung), statt des Satzes oben. Vorschlag, rechtlich
 * ungeprueft.
 */
export const MESSDIENST_LOHNKOSTEN_DIESELBEN =
  `Beträge mit dem Vermerk „${MESSDIENST_LOHNKOSTEN_HERKUNFT}“ stehen auch in dessen Abrechnung für Ihre Wohnung. `
  + 'Es sind dieselben Kosten, nicht zusätzliche.';

/**
 * Dass der Vermieter unbar gezahlt hat (ADR 0381, Punkt 8; Rdnr. 26 und 27
 * des BMF-Schreibens zu § 35a). Der Vermieter bestaetigt ihn mit der Freigabe.
 */
export const LOHNKOSTEN_UNBAR = 'Die aufgeführten Beträge hat der Vermieter unbar gezahlt.';

/** Der Hinweis aus dem Muster der Anlage 2, woertlich (ADR 0381). */
export const LOHNKOSTEN_HINWEIS = 'Hinweis: Die Entscheidung darüber, welche Positionen im Rahmen der '
  + 'Einkommensteuererklärung berücksichtigt werden können, obliegt ausschließlich der zuständigen Finanzbehörde.';

/** Der Satz unter dem Titel der Seite. Vorschlag, rechtlich ungeprueft. */
export const LOHNKOSTEN_EINLEITUNG =
  'Ein Teil Ihrer Betriebskosten sind Lohnkosten. Diese können Sie in Ihrer Steuererklärung angeben.';

/** Der Ort aus der letzten Zeile einer Anschrift, ohne Postleitzahl; leer, wenn keiner dasteht. */
export function ortDerAnschrift(anschrift: readonly string[]): string {
  const zeile = (anschrift.at(-1) ?? '').trim();
  return /^\d{4,5}\s+\S/.test(zeile) ? zeile.replace(/^\d{4,5}\s+/, '') : '';
}

/** Die Folge der Arten auf der Seite: haushaltsnah zuerst, dann Handwerk, dann was es sonst gibt. */
const LOHNARTFOLGE: readonly string[] = ['haushaltsnah', 'handwerk'];

/** Eine Zeile, die der Messdienst fuer die Wohnung druckt (ADR 0403). */
export type Messdienstlohnzeile = NonNullable<Abrechnungsdokumentdaten['lohnkostenMessdienst']>[number];

/** Die Zeilen des Messdienstes mit einem Anteil ueber 0. */
function gedruckteLohnkosten(d: Abrechnungsdokumentdaten): Messdienstlohnzeile[] {
  return (d.lohnkostenMessdienst ?? []).filter((z) => z.anteilCent > 0);
}

/**
 * Die Zeilen mit Lohnkosten des Mieters, je Art eine Gruppe mit der Summe aus
 * dem Rechenkern (ADR 0379). Nur Kostenarten, die auch in der Aufteilung
 * stehen, also umlagefaehig und mit einem Anteil ueber 0. Seit ADR 0403 in
 * derselben Gruppe die Zeilen, die der Messdienst fuer die Wohnung druckt
 * (`messdienst`), nach den eigenen; ihr Anteil steckt schon in der Summe des
 * Kerns. Leer heisst: keine Seite. Gerechnet wird nichts.
 */
export function lohnkostengruppen(d: Abrechnungsdokumentdaten): Array<{
  art: string; titel: string; fundstelle: string | null; zeilen: Abrechnungszeile[]; messdienst: Messdienstlohnzeile[];
  summeCent: number;
}> {
  const je = new Map<string, Abrechnungszeile[]>();
  for (const z of d.zeilen) {
    if (!z.lohnkosten || z.lohnkosten.anteilCent <= 0) continue;
    if (z.schluessel === 'nicht_umlagefaehig' || z.anteilCent === 0) continue;
    je.set(z.lohnkosten.art, [...(je.get(z.lohnkosten.art) ?? []), z]);
  }
  const gedruckt = new Map<string, Messdienstlohnzeile[]>();
  for (const z of gedruckteLohnkosten(d)) {
    gedruckt.set(z.art, [...(gedruckt.get(z.art) ?? []), z]);
    if (!je.has(z.art)) je.set(z.art, []);
  }
  const rang = (art: string) => {
    const i = LOHNARTFOLGE.indexOf(art);
    return i < 0 ? LOHNARTFOLGE.length : i;
  };
  return [...je.entries()]
    .sort((a, b) => rang(a[0]) - rang(b[0]))
    .map(([art, zeilen]) => ({
      art,
      titel: LOHNART_IM_DOKUMENT[art as Lohnart] ?? 'Weitere Lohnkosten',
      fundstelle: LOHNART_FUNDSTELLE[art as Lohnart] ?? null,
      zeilen,
      messdienst: gedruckt.get(art) ?? [],
      summeCent: d.lohnkostenJeArt?.find((x) => x.art === art)?.anteilCent ?? 0,
    }));
}

/**
 * Der Satz zum Messdienst auf der Seite oder unter der Aufteilung, oder null
 * (ADR 0381, Punkt 7; ADR 0403): druckt der Messdienst Lohnkosten fuer die
 * Wohnung, sagt er, dass es dieselben sind; sonst, wenn im Brief Kosten des
 * Messdienstes stehen, wo dessen Lohnkosten stehen.
 */
export function messdienstsatz(d: Abrechnungsdokumentdaten): string | null {
  if (gedruckteLohnkosten(d).length > 0) return MESSDIENST_LOHNKOSTEN_DIESELBEN;
  return mitMessdienst(d) ? MESSDIENST_LOHNKOSTEN_SATZ : null;
}

/** Ob im Brief eine Kostenart des Messdienstes steht. */
export function mitMessdienst(d: Abrechnungsdokumentdaten): boolean {
  return gruppen(d).some((g) => g.zeilen.some((z) => z.schluessel === 'externe_abrechnung' && !z.vorwegZugeordnet));
}

/**
 * Die Seite „Ihre Lohnkosten nach § 35a EStG“ (ADR 0381, Punkt 6), oder
 * nichts. Sie steht fuer sich, damit der Mieter nur sie vorlegen kann:
 * Zeitraum, Vermieter, Mieter, Objekt und Wohnung, dann die Saetze, je Art
 * eine Gruppe mit der Fundstelle, je Kostenart Gesamtbetrag, Lohnkosten und
 * Ihr Anteil, darunter die Summe der Art aus dem Rechenkern, Datum und
 * Vermieter und der Hinweis aus dem Muster. Steht im Brief eine Kostenart
 * des Messdienstes, folgt der Satz dazu.
 */
function lohnkostenseite(d: Abrechnungsdokumentdaten): Knoten[] {
  const liste = lohnkostengruppen(d);
  if (liste.length === 0) return [];
  const body: Knoten[][] = [[
    { text: 'Kostenart', style: 'kopf' },
    { text: 'Gesamtbetrag', style: 'kopf', alignment: 'right' },
    { text: 'Lohnkosten', style: 'kopf', alignment: 'right' },
    { text: 'Ihr Anteil', style: 'kopf', alignment: 'right' },
  ]];
  const koepfe = new Set<number>();
  const summen = new Set<number>();
  for (const g of liste) {
    koepfe.add(body.length);
    body.push([{ text: g.fundstelle ? `${g.titel} (${g.fundstelle})` : g.titel, bold: true, color: AKZENT, colSpan: 4 }, '', '', '']);
    for (const z of g.zeilen) {
      body.push([
        { text: briefname(z.bezeichnung) },
        { text: euro(z.gesamtCent), alignment: 'right', noWrap: true },
        { text: euro(z.lohnkosten!.gesamtCent), alignment: 'right', noWrap: true },
        { text: euro(z.lohnkosten!.anteilCent), alignment: 'right', bold: true, noWrap: true },
      ]);
    }
    // Die Zeilen des Messdienstes, wie gedruckt, mit ihrer Herkunft (ADR
    // 0403). Was er nicht druckt, steht als Strich da.
    for (const z of g.messdienst) {
      body.push([
        { stack: [{ text: z.bezeichnung }, { text: MESSDIENST_LOHNKOSTEN_HERKUNFT, style: 'fussnote' }] },
        { text: z.gesamtCent === null ? '–' : euro(z.gesamtCent), alignment: 'right', noWrap: true },
        { text: z.lohnkostenCent === null ? '–' : euro(z.lohnkostenCent), alignment: 'right', noWrap: true },
        { text: euro(z.anteilCent), alignment: 'right', bold: true, noWrap: true },
      ]);
    }
    summen.add(body.length);
    body.push([
      { text: `Summe ${g.titel}`, bold: true, color: AKZENT, colSpan: 3 }, '', '',
      { text: euro(g.summeCent), bold: true, color: AKZENT, alignment: 'right', noWrap: true },
    ]);
  }
  const zeitraum = `${datumDe(d.abrechnungszeitraum.von)} bis ${datumDe(d.abrechnungszeitraum.bis)}`;
  const angabe = (name: string, zeilen: string[]) => [
    { text: name, style: 'etikett' },
    { text: zeilen.filter(Boolean).join(', '), fontSize: 8.5 },
  ];
  return [
    { text: 'Ihre Lohnkosten nach § 35a EStG', style: 'titel', pageBreak: 'before', margin: [0, 0, 0, mm(1)] },
    { text: `Anlage zur Betriebskostenabrechnung für den Zeitraum ${zeitraum}`, style: 'fussnote', margin: [0, 0, 0, mm(3)] },
    {
      table: {
        widths: [mm(22), '*'],
        body: [
          angabe('Vermieter', [d.absender.name, ...d.absender.anschrift]),
          angabe('Mieter', [...d.empfaenger.namen, ...d.empfaenger.anschrift]),
          angabe('Objekt', [d.objekt.bezeichnung, `Wohnung ${d.einheit.bezeichnung}`]),
        ],
      },
      layout: 'noBorders',
      margin: [0, 0, 0, mm(4)],
    },
    { text: LOHNKOSTEN_EINLEITUNG },
    { text: LOHNKOSTEN_UNBAR, margin: [0, 0, 0, mm(4)] },
    {
      table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths: ['*', 'auto', 'auto', 'auto'], body },
      layout: {
        fillColor: (i: number) => (koepfe.has(i) ? FLAECHE : null),
        hLineWidth: (i: number) => (i === 1 || summen.has(i) ? 0.6 : 0),
        vLineWidth: () => 0,
        hLineColor: () => AKZENT,
        paddingLeft: () => 6,
        paddingRight: () => 6,
        paddingTop: () => 4,
        paddingBottom: () => 4,
      },
    },
    ...(messdienstsatz(d) !== null ? [{ text: messdienstsatz(d), style: 'fussnote', margin: [0, mm(3), 0, 0] }] : []),
    /* Abschluss wie im Muster der Anlage 2 (ADR 0381): Ort und Datum, darunter
       der Vermieter. Der Ort kommt aus der letzten Zeile seiner Anschrift ohne
       Postleitzahl. Bis zum 2026-11-17 stand „Datum · Name“ in einer Zeile. */
    {
      stack: [
        [ortDerAnschrift(d.absender.anschrift), datumDe(d.datum)].filter((t) => t !== '').join(', '),
        d.absender.name,
      ],
      margin: [0, mm(6), 0, 0],
    },
    { text: LOHNKOSTEN_HINWEIS, style: 'fussnote', margin: [0, mm(3), 0, 0] },
  ];
}

/**
 * Das Dokument fuer ein Mietverhaeltnis.
 *
 * Wirft nur bei einem Datum, das kein Datum ist -- ein Fehler des Aufrufers,
 * nicht der Daten des Vermieters.
 */
export function abrechnungsdokument(d: Abrechnungsdokumentdaten): Dokumentbeschreibung {
  const zeitraum = `${datumDe(d.abrechnungszeitraum.von)} bis ${datumDe(d.abrechnungszeitraum.bis)}`;
  const titel = `Betriebskostenabrechnung ${zeitraum}`;
  const info = (name: string, wert: string) => [
    { text: name, style: 'etikett' },
    { text: wert, fontSize: 8.5 },
  ];

  const content: Knoten[] = [
    // Briefkopf oben links: wer schreibt.
    {
      absolutePosition: { x: mm(RAND_LINKS), y: mm(15) },
      stack: [
        { text: d.absender.name, bold: true, color: AKZENT, fontSize: 14 },
        { text: [...d.absender.anschrift, ...d.absender.kontakt].join(' · '), fontSize: 8, color: LEISE },
      ],
    },
    // Ruecksendeangabe, klein oben im Anschriftfeld, im Fenster sichtbar.
    // Gestuft: der Name in einer Zeile, die Anschrift darunter, und nie
    // breiter als das Anschriftfeld (85 mm). In einer Zeile lief ein langer
    // Name in den Informationsblock daneben (Testlauf 2026-10-15).
    {
      absolutePosition: { x: mm(RAND_LINKS), y: mm(49) },
      table: {
        widths: [mm(85)],
        body: [[{ stack: [d.absender.name, d.absender.anschrift.join(' · ')], style: 'ruecksendung' }]],
      },
      layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 },
    },
    // Anschriftfeld.
    {
      absolutePosition: { x: mm(RAND_LINKS), y: mm(62.7) },
      stack: [...d.empfaenger.namen, ...d.empfaenger.anschrift],
    },
    // Informationsblock rechts neben der Anschrift. Jede Angabe einmal (ADR
    // 0371, Punkt 7): die Wohnung ohne Anschrift, die Nutzung nur, wenn sie
    // vom Zeitraum abweicht.
    {
      absolutePosition: { x: mm(125), y: mm(50) },
      table: {
        widths: [mm(20), mm(45)],
        body: [
          info('Datum', datumDe(d.datum)),
          info('Objekt', d.objekt.bezeichnung),
          info('Wohnung', d.einheit.bezeichnung),
          info('Zeitraum', zeitraum),
          ...(eigeneNutzung(d)
            ? [info('Ihre Nutzung', `${datumDe(d.nutzungszeitraum.von)} bis ${datumDe(d.nutzungszeitraum.bis)}`)]
            : []),
        ],
      },
      layout: 'noBorders',
    },
    // Der Fluss beginnt unter dem Anschriftfeld, auf Hoehe des Betreffs.
    { text: '', margin: [0, mm(98 - 20), 0, 0] },
    { text: titel, style: 'titel' },
    ...(d.ersetzt
      ? [{ text: `Diese Abrechnung ersetzt unsere Abrechnung vom ${datumDe(d.ersetzt)}.`, bold: true, margin: [0, 0, 0, mm(3)] }]
      : []),
    { text: `Guten Tag ${aufzaehlung(d.empfaenger.namen)},`, margin: [0, 0, 0, mm(2.5)] },
    { text: fuelleVorlage(d.texte.oben, d), margin: [0, 0, 0, mm(5)] },
    uebersicht(d),
    { text: ergebnissatz(d), margin: [0, mm(5), 0, mm(2)] },
    ...(d.ergebnisCent > 0
      ? [{
        stack: [d.zahlungskonto.inhaber, `IBAN ${ibanInGruppen(d.zahlungskonto.iban)}`],
        bold: true,
        margin: [mm(4), 0, 0, mm(3)],
      }]
      : []),
    { text: fuelleVorlage(d.texte.unten, d), margin: [0, mm(1), 0, mm(4)] },
    { text: 'Mit freundlichen Grüßen' },
    { text: d.absender.name, margin: [0, mm(1), 0, 0] },

    // Die Aufteilung auf einer neuen Seite.
    { text: 'Wie sich Ihr Anteil zusammensetzt', style: 'titel', pageBreak: 'before' },
    aufteilung(d),
    // Ohne eigene Seite fuer die Lohnkosten steht der Satz zum Messdienst
    // unter der Aufteilung (ADR 0379, Punkt 7), im selben Knoten wie der
    // Satz zur Nutzung: so haelt ihn die Umbruchregel bei der Summe. Steht
    // keiner von beiden da, steht ein Leerzeichen: einen leeren Text setzt
    // pdfmake auf keine Seite, die Umbruchregel faende ihn nicht und schoebe
    // die letzte Zeile samt Summe jedes Mal auf eine neue Seite (ADR 0508).
    {
      text: [nutzungshinweis(d), lohnkostengruppen(d).length === 0 ? messdienstsatz(d) : null]
        .filter((t): t is string => t !== null).join('\n') || ' ',
      style: 'fussnote', margin: [0, mm(3), 0, 0], id: 'aufteilung:fussnote',
    },
    ...lohnkostenseite(d),
  ];

  return {
    // PDF/A-2b mit eingebetteter Schrift (ADR 0244).
    version: '1.7',
    subset: 'PDF/A-2b',
    language: 'de-DE',
    info: {
      title: titel,
      author: d.absender.name,
      subject: `${d.einheit.bezeichnung}, ${d.objekt.bezeichnung}`,
      creator: 'Hausverwaltung',
      producer: 'Hausverwaltung',
    },
    pageSize: 'A4',
    pageMargins: [mm(RAND_LINKS), mm(20), mm(RAND_RECHTS), mm(25)],
    // Nur Unterschneidung, keine Ligaturen: mit "fl" als einem Zeichen liest
    // eine Suche oder ein Vorleseprogramm "Wohnfäche".
    defaultStyle: { font: SCHRIFT, fontSize: 10, lineHeight: 1.3, color: '#191C1F', fontFeatures: { liga: false, clig: false } },
    styles: {
      ruecksendung: { fontSize: 7, color: LEISE },
      titel: { fontSize: 13, bold: true, color: AKZENT, margin: [0, 0, 0, mm(4)] },
      etikett: { fontSize: 7.5, color: LEISE },
      kopf: { bold: true, fontSize: 8.5, color: LEISE },
      fussnote: { fontSize: 7.5, color: LEISE },
    },
    // Falzmarken bei 105 und 210 mm, die Lochmarke bei 148,5 mm.
    background: {
      canvas: [105, 148.5, 210].map((y) => ({
        type: 'line', x1: mm(4), y1: mm(y), x2: mm(y === 148.5 ? 9 : 7), y2: mm(y), lineWidth: 0.4, lineColor: '#999999',
      })),
    },
    // Unten auf jeder Seite: eine Linie, die Bankverbindung und die Seitenzahl.
    // Der Name davor ist der des Absenders, wie oben (ADR 0380, Punkt 2).
    footer: (seite, seiten) => ({
      margin: [mm(RAND_LINKS), mm(6), mm(RAND_RECHTS), 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: mm(TEXTBREITE), y2: 0, lineWidth: 0.6, lineColor: AKZENT }] },
        {
          margin: [0, mm(2), 0, 0],
          columns: [
            { text: bankzeile(d), style: 'fussnote', width: '*' },
            { text: `Seite ${seite} von ${seiten}`, style: 'fussnote', color: AKZENT, bold: true, alignment: 'right', width: 'auto' },
          ],
        },
      ],
    }),
    content,
    // Kein Gruppenkopf allein am Seitenende, keine Summe allein oben (ADR 0371, Punkt 5).
    pageBreakBefore: umbruchregel,
  };
}

/**
 * Die Vorschau eines Entwurfs: dasselbe Dokument mit dem Wort ENTWURF quer
 * über jeder Seite (ADR 0431). Sonst bleibt alles, wie es ist; die Fassung
 * ohne Vermerk entsteht aus derselben Beschreibung ohne diesen Schritt.
 */
export function alsEntwurf(b: Dokumentbeschreibung): Dokumentbeschreibung {
  return { ...b, watermark: { text: 'ENTWURF', color: AKZENT, opacity: 0.12, bold: true } };
}

// --- Zeichen -----------------------------------------------------------------

/**
 * Die Zeichen, die das Dokument sicher drucken kann: Latin-1, Latin
 * Extended-A, Euro-Zeichen und die typografischen Zeichen, die hier selbst
 * vorkommen. Commissioner kann mehr; die Liste ist bewusst enger, damit sie
 * ohne die Schriftdatei gilt. ADR 0244, Offene Punkte.
 */
function druckbar(zeichen: string): boolean {
  const c = zeichen.codePointAt(0)!;
  return (c >= 0x20 && c <= 0x7e)
    || (c >= 0xa0 && c <= 0x17f)
    || [0x20ac, 0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e, 0x2022, 0x2026, 0x2212].includes(c);
}

/**
 * Was in den Daten steht und nicht gedruckt werden kann, als Liste der
 * Zeichen. Leer heisst: alles druckbar. Geprueft wird jede Zeichenkette der
 * Daten, nicht die fertige Beschreibung -- so nennt die Meldung, was der
 * Vermieter eingegeben hat.
 */
export function nichtDruckbar(d: Abrechnungsdokumentdaten): string[] {
  const gefunden = new Set<string>();
  const pruefe = (wert: unknown): void => {
    if (typeof wert === 'string') {
      for (const z of wert) if (!druckbar(z)) gefunden.add(z);
    } else if (Array.isArray(wert)) {
      wert.forEach(pruefe);
    } else if (wert && typeof wert === 'object') {
      Object.values(wert).forEach(pruefe);
    }
  };
  pruefe(d);
  return [...gefunden];
}
