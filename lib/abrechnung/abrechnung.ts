// Der Zusammenbau: aus Rechnungen, Wohnungen und Mietverhaeltnissen wird die
// Zahl, die am Ende auf dem Papier steht.
//
// Die Kette hat drei Glieder, jedes einzeln geprueft:
//   1. Kostenzeile auf die Wohnungen          -> umlage.ts
//   2. Anteil der Wohnung auf die Mietzeiten  -> zeit.ts
//   3. abzueglich der Vorauszahlungen         -> hier
//
// Hier steht nur die Verkettung und der dritte Schritt. Nichts wird
// nachgerechnet, was eines der beiden anderen Module schon kann.
//
// AGENTS.md Regel 1: jede Division laeuft ueber geld.ts.
// AGENTS.md Regel 2: keine Abhaengigkeiten ausser den Nachbarmodulen.

import type { Umlageschluessel } from '../katalog';
import { centZuEuro } from '../geld-text';
import { anteil, pruefeGanzzahl } from './geld';
import { gewichteNachSchluessel, verteileNachSchluessel, type EinheitFuerUmlage } from './umlage';
import {
  betraegeNachMengen, personengewichte, tage, verteileAufZeiten, verteileNachNutzung,
  type Belegung, type Nutzungsbetrag, type Nutzungsmenge, type Tag, type Zeitraum,
} from './zeit';

// --- Eingaben ---------------------------------------------------------------

/**
 * Welche Einheiten eine Kostenzeile der zentralen Heizungs- und
 * Warmwasseranlage trifft (ADR 0487). Der Kern kennt keine Kostenart; welche
 * Zeile zu welchem Kreis gehoert, sagt der Aufrufer (lib/zentralanlage.ts).
 *
 * - `heizung`: die Einheiten an der Zentralheizung;
 * - `warmwasser`: die Einheiten mit Warmwasser aus der zentralen Anlage;
 * - `verbunden`: Heiz- und Warmwasserkosten in einem Betrag. Haengt eine
 *   Einheit nur an einem der beiden, laesst sich der Betrag nicht teilen, und
 *   der Kern weist ab, statt still zu verteilen;
 * - `anlage`: die Kosten der Anlage selbst, Wartung, Schornsteinfeger und
 *   Messdienst: jede Einheit, die an einem der beiden Kreise haengt.
 */
export type Versorgungskreis = 'heizung' | 'warmwasser' | 'verbunden' | 'anlage';

/** Ob eine Einheit in einem Kreis liegt. Fehlt eine Angabe, haengt sie an der Anlage. Rein. */
export function imKreis(e: Pick<EinheitFuerUmlage, 'zentralheizung' | 'warmwasserZentral'>, kreis: Versorgungskreis): boolean {
  const heizung = e.zentralheizung !== false;
  const warmwasser = e.warmwasserZentral !== false;
  switch (kreis) {
    case 'heizung': return heizung;
    case 'warmwasser': return warmwasser;
    // Im gemischten Fall weist der Kern vorher ab; sonst sind beide gleich.
    case 'verbunden': return heizung && warmwasser;
    case 'anlage': return heizung || warmwasser;
  }
}

/** Ob eine Einheit nur an einem der beiden Kreise haengt (ADR 0487, Punkt 6). Rein. */
export function nurEinKreis(e: Pick<EinheitFuerUmlage, 'zentralheizung' | 'warmwasserZentral'>): boolean {
  return (e.zentralheizung !== false) !== (e.warmwasserZentral !== false);
}

/**
 * Die Schluessel, bei denen der Kreis gilt: die nach einer Groesse der
 * Einheiten verteilen. Bei `externe_abrechnung` hat der Messdienst schon
 * verteilt, und seine Betraege gelten wie bisher (ADR 0487, Punkt 8); eine
 * Direktzuordnung nennt ihre Einheiten selbst (Punkt 5); was nicht umgelegt
 * wird, trifft keine.
 */
const NACH_GROESSE: ReadonlySet<Umlageschluessel> = new Set([
  'wohnflaeche', 'einheiten', 'miteigentumsanteile', 'verbrauch', 'personen',
]);

/** Eine Kostenzeile einer Rechnung, bereits dem Abrechnungszeitraum zugeordnet. */
export type Kostenzeile = {
  id: string;
  /** Nur zur Anzeige, etwa "Müllabfuhr". Wird nicht ausgewertet. */
  bezeichnung: string;
  betragCent: number;
  schluessel: Umlageschluessel;
  /**
   * Gehoert die Zeile zur zentralen Heizungs- und Warmwasseranlage, der Kreis
   * der Einheiten, die sie trifft (ADR 0487). Verteilt wird dann nur auf die
   * Einheiten darin, und die Bezugsgroesse ist die Summe dieser Einheiten.
   * Fehlt: alle Einheiten, wie bisher. Gilt nur bei den Schluesseln, die nach
   * einer Groesse verteilen (`NACH_GROESSE`).
   */
  kreis?: Versorgungskreis;
  /** Was der Schluessel nicht aus der Wohnung ablesen kann. Siehe umlage.ts. */
  vorgabe?: {
    einheitId?: string;
    /**
     * Nur bei `direktzuordnung`, statt `einheitId`: der Anteil je Wohnung,
     * ganze Zahlen ab 0 (ADR 0357). Siehe umlage.ts. Nicht in `nurFuer`: eine
     * Direktzuordnung traegt keinen Vorwegabzug, und ein Anteil an einer
     * ausgenommenen Wohnung soll abgewiesen werden, nicht still wegfallen.
     */
    anteileJeEinheit?: Record<string, number>;
    /**
     * Woher die Anteile stammen (ADR 0357, Folgen vom 2026-10-14): `abrechnung`
     * aus der eigenen Abrechnung, `hand` vom Vermieter. Rechnet nichts; es
     * sagt dem Dokument, ob es den Anteil in Prozent nennt. Fehlt: `hand`.
     */
    anteileHerkunft?: 'abrechnung' | 'hand';
    /**
     * Nur neben `anteileJeEinheit`: was gezaehlt wird, im Plural, etwa
     * „Rauchwarnmelder“ (ADR 0510). Rechnet nichts; das Dokument nennt es.
     */
    anteileBezeichnung?: string;
    /**
     * Die Einheiten, die bei dieser Zeile nicht mitzaehlen (ADR 0510, #1763):
     * weder mit ihrer Groesse noch als Leerstand. Die uebrigen tragen die
     * Kosten. Gilt nur bei den Schluesseln, die nach einer Groesse verteilen
     * (`NACH_GROESSE`); eine Direktzuordnung nennt ihre Einheiten selbst.
     * Aufsteigend sortiert, damit zwei Zeilen mit denselben Ausnahmen sich
     * zusammenfassen lassen (zusammenfassen.ts). Fehlt: keine.
     */
    ohneEinheiten?: string[];
    betraegeJeEinheit?: Record<string, number>;
    verbrauchJeEinheit?: Record<string, number>;
    /**
     * Nur bei `externe_abrechnung`, und nur fuer Wohnungen, fuer die der
     * Messdienst je Nutzungszeitraum ausweist (ADR 0291). Die Betraege einer
     * Wohnung ergeben zusammen ihren Betrag in `betraegeJeEinheit`. Fehlt die
     * Wohnung hier, wird ihr Betrag wie bisher nach Tagen geteilt.
     */
    betraegeJeNutzung?: Record<string, Nutzungsbetrag[]>;
    /**
     * Nur bei `verbrauch`, und nur fuer Wohnungen mit Zwischenablesung beim
     * Mieterwechsel (ADR 0289). Die Mengen einer Wohnung ergeben zusammen
     * ihre Menge in `verbrauchJeEinheit`. Der Anteil der Wohnung wird im
     * Verhaeltnis dieser Mengen auf die Nutzungszeitraeume geteilt und geht
     * von dort wie ein Betrag des Messdienstes an die Mietverhaeltnisse. Fehlt
     * die Wohnung hier, wird ihr Anteil nach Tagen geteilt.
     */
    verbrauchJeNutzung?: Record<string, Nutzungsmenge[]>;
  };
  /**
   * Was vor der Umlage abgezogen wird, weil es auf eine gewerbliche Einheit
   * entfaellt. Fehlt oder 0 heisst: nichts abzuziehen, und das ist der
   * Normalfall.
   *
   * **Eine Zahl und keine Begruendung.** Warum sie da ist, woher sie stammt
   * und ob sie noetig war, entscheidet der Vermieter ausserhalb dieses Kerns
   * (ADR 0148). Hier ist sie ein Betrag wie jeder andere — dieselbe Linie wie
   * bei `betraegeJeEinheit`, wo der Messdienst schon verteilt hat.
   *
   * Sie steht hier und wird nicht am Rand vom `betragCent` abgezogen, weil die
   * Abrechnung sie **ausweisen** muss: ein vorgenommener, aber nicht
   * ausgewiesener Vorwegabzug ist ein formeller Fehler
   * (docs/fachwissen/verteilerschluessel.md, Abschnitt 8). Wer am Rand kuerzt,
   * kann ihn nicht mehr zeigen.
   */
  vorwegabzugCent?: number;
  /**
   * Wer den Vorwegabzug traegt, ADR 0266. Fehlt die Liste, traegt ihn der
   * Vermieter und alle Einheiten bleiben beim Rest dabei -- so wurde bis zum
   * 2026-10-04 gerechnet, und so rechnet der Kern weiter, wenn der Aufrufer
   * keine Einheit nennt.
   *
   * Jeder Eintrag nimmt seine Einheit aus der Verteilung des Rests heraus: der
   * Betrag ist schon ihr ganzer Anteil an dieser Zeile. Ohne `traegtVermieter`
   * geht er an sie und von dort auf ihre Mietzeiten wie jeder andere Anteil;
   * mit `traegtVermieter` (Pauschalmiete) an den Vermieter.
   *
   * Die Summe darf `vorwegabzugCent` nicht uebersteigen. Fehlt
   * `vorwegabzugCent`, ist die Summe der Abzug. Was `vorwegabzugCent` ueber
   * der Summe hat, traegt der Vermieter wie bisher.
   *
   * **Der Kern erfaehrt nicht, warum die Einheit herausfaellt.** Er bekommt
   * eine Kennung und keine Nutzungsart (ADR 0148, Folgen).
   */
  vorwegabzuege?: Vorwegabzugsanteil[];
  /**
   * Die Kennungen der Kostenzeilen, aus denen diese vor dem Verteilen
   * zusammengefasst ist, die eigene zuerst (ADR 0347, `fasseKostenzeilenZusammen`
   * in zusammenfassen.ts). Fehlt bei einer Zeile, die allein steht. Wird nicht
   * ausgewertet, nur in das Ergebnis weitergereicht.
   */
  zusammengefasstAus?: string[];
  /**
   * Die Lohnkosten dieser Kostenzeile in Cent, wie die Rechnung sie nennt
   * (ADR 0379). Ein Teil von `betragCent`, nicht zusaetzlich: verteilt wird
   * nichts danach, der Kern rechnet nur aus, welcher Teil auf ein
   * Mietverhaeltnis faellt. Fehlt: keine.
   */
  lohnkostenCent?: number;
  /** Die Art der Lohnkosten, vom Aufrufer gesetzt; der Kern reicht sie nur weiter. */
  lohnart?: string;
  /**
   * Die Messdienstabrechnungen, in denen die Kosten dieser Zeile schon
   * stecken (ADR 0372), wenn sie trotzdem umgelegt wird (Punkt 7, ADR 0376).
   * Bekommt ein Mietverhaeltnis von einer davon gedruckte Lohnkosten
   * (`MessdienstLohnzeile`), traegt die Zeile dort keine: in der Summe nur
   * einmal (ADR 0403, Punkt 4). Fehlt: keine.
   */
  lohnImMessdienst?: string[];
};

/**
 * Lohnkosten nach § 35a, die ein Messdienst fuer eine Wohnung druckt (ADR
 * 0403), je Kostenposition eine Zeile. **Keine Kostenzeile:** sie stecken
 * schon in den Betraegen des Messdienstes und werden nicht umgelegt. Der Kern
 * rechnet sie nicht, er ordnet sie nur einem Mietverhaeltnis zu
 * (`ordneMessdienstlohnZu`).
 */
export type MessdienstLohnzeile = {
  /** Die Messdienstabrechnung, auf der sie steht (fuer `Kostenzeile.lohnImMessdienst`). */
  belegId: string;
  einheitId: string;
  /** Die Kostenposition, wie gedruckt, etwa „Kaminreinigung“. Wird nicht ausgewertet. */
  bezeichnung: string;
  /** Die Art, vom Aufrufer gesetzt; der Kern reicht sie nur weiter. */
  art: string;
  /** Betrag und Lohnanteil des Hauses, wie gedruckt; null, wenn nicht. */
  gesamtCent: number | null;
  lohnkostenCent: number | null;
  /** Der Lohnanteil des Nutzers, wie gedruckt. */
  anteilCent: number;
  /** Der Nutzungszeitraum, wenn der Messdienst einen nennt; sonst beide null. */
  nutzungVon: Tag | null;
  nutzungBis: Tag | null;
};

/** Ein Teil des Vorwegabzugs einer Kostenzeile und die Einheit dazu. ADR 0266 */
export type Vorwegabzugsanteil = {
  einheitId: string;
  betragCent: number;
  /** In der Pauschalmiete der Einheit inbegriffen: den Betrag traegt der Vermieter. */
  traegtVermieter: boolean;
};

/** Eine Vorauszahlung ab einem Stichtag. Gilt bis zum Tag vor der naechsten. */
export type Vorauszahlung = {
  abTag: Tag;
  betriebskostenCent: number;
  heizkostenCent: number;
};

export type Mietverhaeltnis = {
  id: string;
  einheitId: string;
  /** Nur zur Anzeige. */
  bezeichnung: string;
  von: Tag;
  bis: Tag;
  /** Bewohnte Zeiten mit Personenzahl, fuer den Schluessel "Personen". */
  belegungen: Belegung[];
  /** Mindestens eine, sonst ist die Vorauszahlung unbekannt. */
  vorauszahlungen: Vorauszahlung[];
  /**
   * Was der Mieter im Zeitraum tatsaechlich vorausgezahlt hat, in Cent
   * (ADR 0303). Abgezogen wird dann dieser Betrag statt des vereinbarten.
   * Fehlt die Angabe, gilt der vereinbarte: ob sie fehlen darf, entscheidet
   * der Aufrufer, und der Server haelt an, statt sie wegzulassen. Fuer
   * "vollstaendig gezahlt" wird sie weggelassen, denn das heisst: gezahlt
   * wurde, was vereinbart war.
   */
  vorauszahlungGeleistetCent?: number;
  /**
   * Die Mietstufen. Freiwillig, und zwar aus einem anderen Grund als die
   * Vorauszahlung: die Kaltmiete geht in **keine** Betriebskostenabrechnung
   * ein -- Miete ist keine Betriebskosten. Sie wird nur fuer den Abgleich der
   * Einnahmen gebraucht (`sollEinnahmenImZeitraum`), und der ist eine eigene
   * Frage. Fehlt sie, faellt dort die Miete aus der Summe, und das steht auch
   * so im Ergebnis.
   */
  kaltmieten?: Betragsstufe[];
  /**
   * Die Stufen der sonstigen Miete: Garage, Stellplatz, zusaetzlicher Keller,
   * Moeblierungszuschlag. Freiwillig wie die Kaltmiete und aus demselben
   * Grund — Miete ist keine Betriebskosten, das hier ist nur fuer den Abgleich
   * der Einnahmen da.
   *
   * Sie steht **neben** der Kaltmiete und nicht in ihr. Hineingerechnet waere
   * die Kaltmiete um die Garagenmiete zu hoch, und daran haengen die
   * Kappungsgrenze und die Kautionshoehe. Siehe ADR 0125 und ADR 0126.
   */
  sonstigeMieten?: Betragsstufe[];
  /**
   * Die Kennungen der Kostenzeilen, die dieses Mietverhaeltnis nicht traegt,
   * weil sein Vertrag sie nicht vereinbart und der Vermieter „nicht umlegen“
   * gesagt hat (ADR 0433). Sein Anteil daran geht zum Vermieter wie Leerstand;
   * die Anteile der anderen bleiben, wie sie sind. Fehlt: traegt alle.
   */
  nichtUmgelegt?: string[];
};

/**
 * Die Lohnkosten einer Ergebniszeile (ADR 0379), oder nichts. Nur bei
 * Lohnkosten ueber 0, einem Betrag ueber 0 und einem Anteil ueber 0; eine
 * Gutschrift traegt keine.
 */
function lohnkostenangaben(
  zeile: Kostenzeile, anteilCent: number,
): Pick<ErgebniszeileMietverhaeltnis, 'lohnkostenGesamtCent' | 'lohnkostenAnteilCent' | 'lohnart'> {
  const lohn = zeile.lohnkostenCent;
  if (lohn === undefined) return {};
  pruefeGanzzahl(lohn, `Lohnkosten der Zeile "${zeile.bezeichnung}"`);
  if (lohn < 0 || lohn > Math.abs(zeile.betragCent)) {
    throw new Error(
      `Die Lohnkosten der Zeile "${zeile.bezeichnung}" (${centZuEuro(lohn)} €) liegen nicht zwischen 0,00 € `
        + `und ihrem Betrag von ${centZuEuro(Math.abs(zeile.betragCent))} €.`,
    );
  }
  if (lohn === 0 || zeile.betragCent <= 0 || anteilCent <= 0) return {};
  return {
    lohnkostenGesamtCent: lohn,
    lohnkostenAnteilCent: anteil(lohn, anteilCent, zeile.betragCent),
    ...(zeile.lohnart !== undefined ? { lohnart: zeile.lohnart } : {}),
  };
}

// --- Ergebnis ---------------------------------------------------------------

export type ErgebniszeileMietverhaeltnis = {
  kostenzeileId: string;
  bezeichnung: string;
  schluessel: Umlageschluessel;
  /** Der volle Betrag der Kostenzeile, wie er auf der Rechnung steht. */
  betragGesamtCent: number;
  /**
   * Was davon vorweg abgezogen wurde, weil es auf eine gewerbliche Einheit
   * entfaellt. 0 ist der Normalfall.
   *
   * **Steht hier, damit die Abrechnung es ausweisen kann.** Ein vorgenommener,
   * aber nicht ausgewiesener Vorwegabzug ist ein formeller Fehler; die Angabe
   * des umlegbaren Betrages genuegt, die Rechenschritte muessen nicht
   * offengelegt werden. → ADR 0148
   */
  vorwegabzugCent: number;
  /**
   * Was verteilt wurde: `betragGesamtCent` minus `vorwegabzugCent`.
   *
   * Ohne Vorwegabzug derselbe Wert wie `betragGesamtCent`. Die Zahl steht
   * ausdruecklich da und wird nicht der Oberflaeche zum Ausrechnen
   * ueberlassen — sie rechnet nie (ADR 0045).
   */
  umgelegtCent: number;
  /** Was davon auf die Wohnung faellt. */
  anteilWohnungCent: number;
  /** Was davon auf dieses Mietverhaeltnis faellt. */
  anteilCent: number;
  /**
   * Wonach verteilt wurde: die Summe der Gewichte aller Wohnungen und das
   * Gewicht dieser Wohnung, in der Skala des Schluessels -- Wohnflaeche in
   * Zehntel-m², Wohnungen als Anzahl, Miteigentumsanteile gekuerzt,
   * Verbrauch in der Skala der Ablesung, Personen in skalierten
   * Personentagen (`Abrechnung.personenSkala`). Null, wo nicht nach einer
   * Groesse verteilt wird. Das Dokument an den Mieter nennt sie (ADR 0246);
   * gerechnet wird mit ihnen hier nichts mehr.
   *
   * **Optional, weil es sie nicht immer gab.** `rechneAbrechnung` setzt beide immer.
   * Ein Stand, der vor dem 2026-10-01 festgehalten wurde, traegt sie in
   * `ergebnis_snapshot` nicht; wer einen solchen Stand liest, bekommt
   * `undefined` und darf daraus keine Bezugsgroesse machen.
   */
  bezugGesamt?: number | null;
  bezugWohnung?: number | null;
  /**
   * Wahr, wenn `anteilWohnungCent` der Vorwegabzug dieser Einheit ist und
   * kein Anteil nach dem Schluessel (ADR 0266). Die Bezugsgroessen sind dann
   * null: verteilt wurde nicht, der Betrag ist ihr zugeordnet. Fehlt in einem
   * Stand von vor dem 2026-10-04 und heisst dort: nein.
   */
  vorwegZugeordnet?: boolean;
  /**
   * Wahr, wenn der Anteil aus den Mengen einer Zwischenablesung kommt (ADR
   * 0289) und nicht nach Tagen. `bezugWohnung` ist dann die Menge dieses
   * Mieters und nicht die der Wohnung -- oder null, wenn ein Zeitraum
   * mehrere Mietverhaeltnisse beruehrt und seine Menge sich nicht einem
   * zuschreiben laesst. Fehlt heisst nein.
   */
  nachZwischenablesung?: boolean;
  /**
   * Nur bei einer Direktzuordnung an mehrere Wohnungen, jede mit ihrem Anteil
   * (ADR 0357, mehr als eine mit einem Anteil ueber 0). `bezugWohnung` und
   * `bezugGesamt` sind dann der Anteil der Wohnung und die Summe der Anteile.
   *
   * - `anteileHerkunft`: woher die Anteile stammen, aus der Kostenzeile.
   * - `anteilHundertstelProzent`: der Anteil der Wohnung in Hundertstel
   *   Prozent, abgeschnitten wie jeder Anteil (`anteil()` in geld.ts):
   *   1.390 von 2.317 sind 5.999, also 59,99 %. Das Dokument nennt ihn bei
   *   Anteilen aus der Abrechnung und rechnet ihn nicht selbst (Regel 1).
   *
   * Fehlen bei jeder anderen Zeile und in jedem Stand von vor dem 2026-10-14.
   */
  anteileHerkunft?: 'abrechnung' | 'hand';
  anteilHundertstelProzent?: number;
  /** Neben den Anteilen: was gezaehlt wird, aus der Kostenzeile (ADR 0510). Fehlt sonst. */
  anteileBezeichnung?: string;
  /**
   * Die Einheiten, die bei dieser Zeile herausgenommen sind (ADR 0510):
   * `bezugGesamt` ist dann die Summe ohne sie. Fuer das Dokument und die
   * Anzeige; gerechnet wird damit nichts mehr. Fehlt sonst und in jedem
   * Stand von vorher.
   */
  ohneEinheiten?: string[];
  /**
   * Die Kennungen aller Kostenzeilen, die in dieser Zeile zusammengefasst
   * sind, `kostenzeileId` zuerst (ADR 0347). Fehlt, wenn die Zeile allein
   * steht, und in jedem Stand von vor dem 2026-10-13. Wer wissen will, welche
   * Kostenzeilen ein Ergebnis traegt, liest dieses Feld und sonst
   * `kostenzeileId`.
   */
  zusammengefasstAus?: string[];
  /**
   * Nur, wenn die Kostenzeile Lohnkosten traegt und auf dieses
   * Mietverhaeltnis etwas faellt (ADR 0379): die Lohnkosten der Zeile, ihre
   * Art und der Teil davon, der dem Anteil an den Kosten entspricht --
   * Lohnkosten mal `anteilCent` durch `betragGesamtCent`, abgeschnitten
   * (`anteil()`, ADR 0025). Fehlen sonst und in jedem Stand von vorher.
   */
  lohnkostenGesamtCent?: number;
  lohnkostenAnteilCent?: number;
  lohnart?: string;
  /**
   * Nur, wenn das Mietverhaeltnis diese Zeile nicht traegt (ADR 0433): was
   * sein Anteil gewesen waere und jetzt der Vermieter traegt. `anteilCent`
   * ist dann 0. Fehlt sonst und in jedem Stand von vorher.
   */
  nichtUmgelegtCent?: number;
  /**
   * Nur, wenn die Zeile zu einem Kreis der Zentralanlage gehoert und eine
   * Einheit des Objekts nicht darin liegt (ADR 0487): der Kreis und die
   * Einheiten ausserhalb. `bezugGesamt` ist dann die Summe der Einheiten im
   * Kreis, die kleinere Gesamtflaeche. Fuer das Dokument; gerechnet wird damit
   * nichts mehr. Fehlt sonst und in jedem Stand von vorher.
   */
  versorgung?: { kreis: Versorgungskreis; ohneEinheiten: string[] };
};

export type ErgebnisMietverhaeltnis = {
  mietverhaeltnisId: string;
  bezeichnung: string;
  einheitId: string;
  /** Tage innerhalb des Abrechnungszeitraums. */
  tage: number;
  zeilen: ErgebniszeileMietverhaeltnis[];
  summeCent: number;
  vorauszahlungBetriebskostenCent: number;
  vorauszahlungHeizkostenCent: number;
  /**
   * Der abgezogene Betrag: der geleistete, wenn er angegeben ist, sonst die
   * Summe der beiden vereinbarten darueber (ADR 0303).
   */
  vorauszahlungCent: number;
  /**
   * Nur wenn ein geleisteter Betrag angegeben ist. Die beiden vereinbarten
   * Felder darueber bleiben dann der Vertrag; das Blatt nennt beide, wenn sie
   * abweichen.
   */
  vorauszahlungGeleistetCent?: number;
  /** Positiv heisst Nachzahlung, negativ heisst Guthaben. */
  ergebnisCent: number;
  /**
   * Die Summe von `lohnkostenAnteilCent` der Zeilen je Art (ADR 0379), in der
   * Folge des ersten Auftretens. Fehlt, wenn keine Zeile Lohnkosten auf
   * dieses Mietverhaeltnis bringt, und in jedem Stand von vorher.
   */
  lohnkostenJeArt?: Array<{ art: string; anteilCent: number }>;
  /**
   * Die Lohnkosten, die der Messdienst fuer dieses Mietverhaeltnis druckt (ADR
   * 0403), wie gedruckt und in der Folge der Eingabe. Ihr Anteil geht in
   * `lohnkostenJeArt` ein, einmal. Fehlt, wenn keine diesem Mietverhaeltnis
   * gehoert, und in jedem Stand von vor dem 2026-10-18.
   */
  lohnkostenMessdienst?: Array<{
    bezeichnung: string; art: string; gesamtCent: number | null; lohnkostenCent: number | null; anteilCent: number;
  }>;
};

export type Abrechnung = {
  zeitraum: Zeitraum;
  jeMietverhaeltnis: ErgebnisMietverhaeltnis[];
  /**
   * Was kein Mietverhaeltnis traegt: Leerstand, Rundungsdifferenzen und der
   * volle Betrag nicht umlagefaehiger Zeilen. Siehe ADR 0025 und ADR 0026.
   */
  vermieterCent: number;
  /** Der Teil davon, der auf nicht umlagefaehige Zeilen entfaellt. */
  nichtUmlagefaehigCent: number;
  /**
   * Der Teil davon, der auf Tage ohne Mietverhaeltnis faellt (ADR 0026),
   * einschliesslich einer Wohnung, die das ganze Jahr leer stand, und eines
   * Betrags des Messdienstes fuer einen Zeitraum ohne Mieter (ADR 0291).
   * Issue #1563. Fehlt in einem Stand von vor dem 2026-11-12.
   */
  leerstandCent?: number;
  /**
   * Der Teil davon, der beim Abschneiden auf ganze Cent uebrig bleibt
   * (ADR 0025). Issue #1563. Fehlt in einem Stand von vor dem 2026-11-12.
   */
  rundungCent?: number;
  /**
   * Was sonst beim Vermieter bleibt: ein Vorwegabzug, der keiner Einheit
   * zugeordnet ist (ADR 0148), der Anteil einer Pauschalmiete (ADR 0266), eine
   * Zeile, die ein Mietverhaeltnis laut Vertrag nicht traegt (ADR 0433), eine
   * Zeile der Zentralanlage ohne versorgte Einheit (ADR 0487), was der
   * Messdienst keiner Einheit zuweist, und eine Zeile, deren Schluessel
   * keiner Einheit ein Gewicht gibt, obwohl jemand darin wohnt. Mit `nichtUmlagefaehigCent`,
   * `leerstandCent` und `rundungCent` zusammen genau `vermieterCent`.
   * Issue #1563. Fehlt in einem Stand von vor dem 2026-11-12.
   */
  uebrigesCent?: number;
  /** Summe aller Kostenzeilen. Kontrollwert. */
  gesamtCent: number;
  /**
   * Wie viel Personengewicht eine Person an einem Tag ist: 100 (Hundertstel)
   * mal den Faktor aus `personengewichte`. Ein Gewicht geteilt durch diese
   * Skala und die Tage des Zeitraums ist die Zahl der Personen im
   * Durchschnitt. Fuer die Anzeige, nicht zum Rechnen (ADR 0246). Fehlt in
   * einem Stand von vor dem 2026-10-01, wie die Bezugsgroessen der Zeilen.
   */
  personenSkala?: number;
  /**
   * Die Zeilen der Zentralanlage, deren Kreis keine Einheit des Objekts
   * enthaelt (ADR 0487): ihr Betrag geht ganz an den Vermieter und steht in
   * `vermieterCent`. Fehlt, wenn es keine gibt, und in jedem Stand von vorher.
   */
  ohneVersorgteEinheit?: Array<{ kostenzeileId: string; betragCent: number }>;
};

// --- Kalender fuer die Vorauszahlung ----------------------------------------

function zerlege(t: Tag): [number, number, number] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (!m) throw new Error(`"${t}" ist kein Datum im Format JJJJ-MM-TT.`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function tagImMonat(jahr: number, monat: number): number {
  return new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
}

function alsTag(jahr: number, monat: number, tag: number): Tag {
  const zwei = (n: number) => String(n).padStart(2, '0');
  return `${jahr}-${zwei(monat)}-${zwei(tag)}`;
}

/** Kleiner-Vergleich auf Datumszeichenketten. JJJJ-MM-TT sortiert wie ein Datum. */
function spaeter(a: Tag, b: Tag): Tag {
  return a > b ? a : b;
}

function frueher(a: Tag, b: Tag): Tag {
  return a < b ? a : b;
}

/**
 * Aufrunden statt abrunden.
 *
 * Bei der Vorauszahlung geht ein abgeschnittener Cent zulasten des Mieters:
 * eine zu niedrig angesetzte Vorauszahlung ergibt eine zu hohe Nachzahlung.
 * ADR 0025 legt fest, dass Rundungsdifferenzen der Vermieter traegt, also wird
 * hier zugunsten des Mieters gerundet.
 */
function anteilAufgerundet(betragCent: number, zaehler: number, nenner: number): number {
  return -anteil(-betragCent, zaehler, nenner);
}

/**
 * Wie ein Mietverhaeltnis in einer Meldung heisst.
 *
 * Die Bezeichnung, und nur ersatzweise die Kennung. Bis zum 2026-09-20 stand
 * in diesen beiden Meldungen ausschliesslich `mv.id` -- eine sechsunddreissig
 * Zeichen lange Zeichenkette, die auf keinem Bildschirm des Vermieters
 * vorkommt und die er deshalb auch nicht zuordnen kann. Genau das, was er zum
 * Nachtragen braeuchte, fehlte. → ADR 0142, Issue #102
 *
 * Der Rueckfall auf die Kennung bleibt: ein Aufrufer, der keine Bezeichnung
 * setzt, bekommt lieber eine unhandliche Meldung als gar keinen Hinweis
 * darauf, welche Zeile gemeint ist.
 */
function benennung(mv: Mietverhaeltnis): string {
  const bezeichnung = mv.bezeichnung.trim();
  return bezeichnung === '' ? `das Mietverhältnis ${mv.id}` : `das Mietverhältnis ${bezeichnung}`;
}

/**
 * Was ein Mietverhaeltnis im Abrechnungszeitraum vorausgezahlt hat.
 *
 * Gerechnet wird Monat fuer Monat. Ein voller Monat zaehlt mit dem vollen
 * Betrag, ohne jede Division. Nur ein angebrochener Monat wird geteilt, und
 * zwar nach Tagen dieses Monats.
 *
 * Aendert sich der Betrag mitten im Monat, zerfaellt der Monat in zwei
 * Abschnitte, die getrennt anteilig gerechnet werden.
 */
export function vorauszahlungImZeitraum(
  mv: Mietverhaeltnis,
  zeitraum: Zeitraum,
): { betriebskostenCent: number; heizkostenCent: number } {
  if (mv.vorauszahlungen.length === 0) {
    throw new Error(
      `Für ${benennung(mv)} ist keine Vorauszahlung hinterlegt.\n` +
        'Unbekannt ist nicht null: ohne Angabe wäre die Nachzahlung um den ' +
        'gesamten vorausgezahlten Betrag zu hoch.',
    );
  }

  const von = spaeter(mv.von, zeitraum.von);
  const bis = frueher(mv.bis, zeitraum.bis);
  if (von > bis) return { betriebskostenCent: 0, heizkostenCent: 0 };

  const stufen = [...mv.vorauszahlungen].sort((a, b) => (a.abTag < b.abTag ? -1 : 1));
  if (stufen[0].abTag > mv.von) {
    throw new Error(
      `Die früheste Vorauszahlung für ${benennung(mv)} gilt erst ab ` +
        `${stufen[0].abTag}, das Mietverhältnis beginnt aber am ${mv.von}.\n` +
        'Für die Zeit dazwischen ist kein Betrag bekannt.',
    );
  }

  return {
    betriebskostenCent: betragImZeitraum(
      stufen.map((s) => ({ abTag: s.abTag, betragCent: s.betriebskostenCent })), von, bis,
    ),
    heizkostenCent: betragImZeitraum(
      stufen.map((s) => ({ abTag: s.abTag, betragCent: s.heizkostenCent })), von, bis,
    ),
  };
}

/** Eine Stufe: ab diesem Tag gilt dieser Betrag je Monat. */
export type Betragsstufe = { abTag: Tag; betragCent: number };

/**
 * Was eine Stufenreihe zwischen zwei Tagen ergibt.
 *
 * Herausgeloest am 2026-09-09, weil die Kaltmiete dieselbe Rechnung braucht
 * wie die Vorauszahlung. Zwei Fassungen derselben Kalenderarithmetik laufen
 * auseinander, und die schlechtere merkt niemand — dasselbe Argument, mit dem
 * ADR 0050 die doppelte Kette im Messskript aufgeraeumt hat.
 *
 * Gerechnet wird Monat fuer Monat. Ein voller Monat zaehlt mit dem vollen
 * Betrag, **ohne jede Division** — damit gibt es dort auch keinen
 * Rundungsfehler. Nur ein angebrochener Monat wird geteilt, nach Tagen dieses
 * Monats. Aendert sich der Betrag mitten im Monat, zerfaellt der Monat an der
 * Stufengrenze in zwei Abschnitte, die getrennt anteilig gerechnet werden.
 *
 * `von` und `bis` sind bereits auf Mietverhaeltnis und Abrechnungszeitraum
 * zugeschnitten; diese Funktion schneidet nicht selbst.
 */
export function betragImZeitraum(stufen: Betragsstufe[], von: Tag, bis: Tag): number {
  if (von > bis || stufen.length === 0) return 0;

  const sortiert = [...stufen].sort((a, b) => (a.abTag < b.abTag ? -1 : 1));

  /** Der Betrag, der an einem Tag gilt. */
  const stufeAn = (t: Tag): Betragsstufe => {
    let gefunden = sortiert[0];
    for (const s of sortiert) if (s.abTag <= t) gefunden = s;
    return gefunden;
  };

  let summeCent = 0;
  const [startJahr, startMonat] = zerlege(von);
  const [endJahr, endMonat] = zerlege(bis);

  let jahr = startJahr;
  let monat = startMonat;
  while (jahr < endJahr || (jahr === endJahr && monat <= endMonat)) {
    const laenge = tagImMonat(jahr, monat);
    const monatsVon = spaeter(alsTag(jahr, monat, 1), von);
    const monatsBis = frueher(alsTag(jahr, monat, laenge), bis);

    // Der Monat zerfaellt an jeder Stufengrenze, die in ihn hineinfaellt.
    const grenzen = [monatsVon];
    for (const s of sortiert) {
      if (s.abTag > monatsVon && s.abTag <= monatsBis) grenzen.push(s.abTag);
    }

    for (let i = 0; i < grenzen.length; i++) {
      const abschnittVon = grenzen[i];
      const abschnittBis = i + 1 < grenzen.length
        ? alsTag(...verschiebeUmEinenTagZurueck(grenzen[i + 1]))
        : monatsBis;
      const tageImAbschnitt = tage({ von: abschnittVon, bis: abschnittBis });
      const s = stufeAn(abschnittVon);

      summeCent += tageImAbschnitt === laenge
        // Voller Monat: keine Division, kein Rundungsfehler.
        ? s.betragCent
        : anteilAufgerundet(s.betragCent, tageImAbschnitt, laenge);
    }

    monat += 1;
    if (monat > 12) { monat = 1; jahr += 1; }
  }

  return summeCent;
}

function verschiebeUmEinenTagZurueck(t: Tag): [number, number, number] {
  const [j, m, tg] = zerlege(t);
  const d = new Date(Date.UTC(j, m - 1, tg - 1));
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
}

// --- Der Zusammenbau --------------------------------------------------------

/**
 * Die Vorwegabzuege einer Zeile, die einer Einheit zugeordnet sind, geprueft.
 * ADR 0266. Eine unbekannte Einheit, eine doppelte oder ein Betrag, der kein
 * ganzer Cent oder negativ ist, wird abgewiesen statt geraten.
 */
function vorwegabzugsanteile(zeile: Kostenzeile, bekannt: Set<string>): Vorwegabzugsanteil[] {
  const liste = zeile.vorwegabzuege ?? [];
  const gesehen = new Set<string>();
  for (const a of liste) {
    if (!bekannt.has(a.einheitId)) {
      throw new Error(
        `Der Vorwegabzug von ${zeile.bezeichnung} ist der Einheit ${a.einheitId} zugeordnet, `
          + 'die es in diesem Objekt nicht gibt.',
      );
    }
    if (gesehen.has(a.einheitId)) {
      throw new Error(`Der Vorwegabzug von ${zeile.bezeichnung} nennt die Einheit ${a.einheitId} zweimal.`);
    }
    gesehen.add(a.einheitId);
    pruefeGanzzahl(a.betragCent, `Der Vorwegabzug der Einheit ${a.einheitId}`);
    // Null ist zulaessig: die Einheit faellt aus dem Rest dieser Zeile, auch
    // wenn vom Abzug ihrer Kostenart auf diese Rechnung kein Cent kam.
    if (a.betragCent < 0) {
      throw new Error(`Der Vorwegabzug der Einheit ${a.einheitId} ist negativ.`);
    }
  }
  return liste;
}

/** Ein Eintrag je Einheit, ohne die ausgenommenen. */
function ohne<T>(werte: Record<string, T>, ausgenommen: Set<string>): Record<string, T> {
  if (ausgenommen.size === 0) return werte;
  return Object.fromEntries(Object.entries(werte).filter(([id]) => !ausgenommen.has(id)));
}

/** Die Vorgabe einer Zeile, beschraenkt auf die Einheiten, die beim Rest dabei sind. */
function nurFuer(vorgabe: NonNullable<Kostenzeile['vorgabe']>, ausgenommen: Set<string>): NonNullable<Kostenzeile['vorgabe']> {
  if (ausgenommen.size === 0) return vorgabe;
  return {
    ...vorgabe,
    betraegeJeEinheit: vorgabe.betraegeJeEinheit && ohne(vorgabe.betraegeJeEinheit, ausgenommen),
    verbrauchJeEinheit: vorgabe.verbrauchJeEinheit && ohne(vorgabe.verbrauchJeEinheit, ausgenommen),
    betraegeJeNutzung: vorgabe.betraegeJeNutzung && ohne(vorgabe.betraegeJeNutzung, ausgenommen),
    verbrauchJeNutzung: vorgabe.verbrauchJeNutzung && ohne(vorgabe.verbrauchJeNutzung, ausgenommen),
  };
}

/**
 * Rechnet eine Betriebskostenabrechnung fuer einen Zeitraum.
 *
 * Jede Kostenzeile wird zuerst auf die Wohnungen verteilt und der Anteil jeder
 * Wohnung anschliessend zeitanteilig auf die Mietverhaeltnisse darin. Was
 * dabei uebrig bleibt, traegt der Vermieter: Leerstand (ADR 0026),
 * Rundungsdifferenzen (ADR 0025) und nicht umlagefaehige Zeilen.
 *
 * Es wird nichts geschaetzt und nichts weggelassen. Fehlt eine Angabe, wirft
 * das aufgerufene Modul; eine unvollstaendige Abrechnung waere schlimmer als
 * gar keine, weil ihr nicht anzusehen ist, was fehlt.
 */
export function rechneAbrechnung(
  zeitraum: Zeitraum,
  einheiten: EinheitFuerUmlage[],
  mietverhaeltnisse: Mietverhaeltnis[],
  kostenzeilen: Kostenzeile[],
  /** Die Lohnkosten, die der Messdienst je Wohnung druckt (ADR 0403). Fehlt: keine. */
  messdienstLohn: MessdienstLohnzeile[] = [],
): Abrechnung {
  const bekannt = new Set(einheiten.map((e) => e.id));
  const zeilenIds = new Set(kostenzeilen.map((z) => z.id));
  for (const mv of mietverhaeltnisse) {
    if (!bekannt.has(mv.einheitId)) {
      throw new Error(
        `Das Mietverhältnis ${mv.id} zeigt auf die Wohnung ${mv.einheitId}, ` +
          'die es in diesem Objekt nicht gibt.',
      );
    }
    for (const id of mv.nichtUmgelegt ?? []) {
      if (!zeilenIds.has(id)) {
        throw new Error(`Das Mietverhältnis ${mv.id} nennt die Kostenzeile ${id}, die es nicht gibt.`);
      }
    }
  }
  // Was ein Mietverhaeltnis nicht traegt (ADR 0433), je Mietverhaeltnis.
  const nichtGetragen = new Map(mietverhaeltnisse.map((m) => [m.id, new Set(m.nichtUmgelegt ?? [])]));

  // Die Personengewichte gelten fuer den ganzen Zeitraum und werden einmal
  // bestimmt. Sie duerfen nicht je Kostenzeile neu gerechnet werden: die Skala
  // muss ueber alle Zeilen dieselbe sein.
  const gewichte = personengewichte(
    zeitraum,
    einheiten.map((e) => ({
      einheitId: e.id,
      belegungen: mietverhaeltnisse
        .filter((m) => m.einheitId === e.id)
        .flatMap((m) => m.belegungen),
    })),
  );

  // Die Einheiten, in denen im Zeitraum an wenigstens einem Tag jemand wohnt.
  // Nur fuer die Teile beim Vermieter (Issue #1563), nicht zum Verteilen.
  const bewohnt = new Set(mietverhaeltnisse
    .filter((m) => spaeter(m.von, zeitraum.von) <= frueher(m.bis, zeitraum.bis))
    .map((m) => m.einheitId));

  const ergebnisse = new Map<string, ErgebnisMietverhaeltnis>();
  for (const mv of mietverhaeltnisse) {
    const von = spaeter(mv.von, zeitraum.von);
    const bis = frueher(mv.bis, zeitraum.bis);
    ergebnisse.set(mv.id, {
      mietverhaeltnisId: mv.id,
      bezeichnung: mv.bezeichnung,
      einheitId: mv.einheitId,
      tage: von > bis ? 0 : tage({ von, bis }),
      zeilen: [],
      summeCent: 0,
      vorauszahlungBetriebskostenCent: 0,
      vorauszahlungHeizkostenCent: 0,
      vorauszahlungCent: 0,
      ergebnisCent: 0,
    });
  }

  // Die Lohnkosten, die der Messdienst druckt (ADR 0403), vorab zugeordnet:
  // wer welche bekommt, entscheidet unten, ob eine eigene Zeile, die im
  // Messdienst steckt, dort noch Lohnkosten traegt.
  const messdienstZu = messdienstLohn.map((z) => ordneMessdienstlohnZu(z, zeitraum, mietverhaeltnisse));
  const lohnVon = new Map<string, Set<string>>();
  messdienstLohn.forEach((z, i) => {
    const mvId = messdienstZu[i];
    if (mvId !== null) lohnVon.set(mvId, new Set([...(lohnVon.get(mvId) ?? []), z.belegId]));
  });
  const lohnSchonGedruckt = (zeile: Kostenzeile, mvId: string) =>
    (zeile.lohnImMessdienst ?? []).some((b) => lohnVon.get(mvId)?.has(b) ?? false);

  // vermieterCent ist die Summe der vier Teile darunter (Issue #1563). Jede
  // Stelle, die vermieterCent erhoeht, erhoeht genau einen davon.
  let vermieterCent = 0;
  let nichtUmlagefaehigCent = 0;
  let leerstandCent = 0;
  let rundungCent = 0;
  let uebrigesCent = 0;
  let gesamtCent = 0;
  const ohneVersorgteEinheit: Array<{ kostenzeileId: string; betragCent: number }> = [];

  for (const zeile of kostenzeilen) {
    gesamtCent += zeile.betragCent;

    // Der Vorwegabzug, ADR 0148. Er faellt VOR der Verteilung heraus.
    //
    // Null und negativ sind beide kein Abzug: eine Zahl, die groesser ist als
    // der Betrag, wuerde sonst eine negative Umlage ergeben. Dass sie nicht
    // groesser sein DARF, prueft der Rand -- hier wird sie nur gekappt, damit
    // kein Aufrufer einen negativen Betrag in die Verteilung schickt.
    const zugeordnet = vorwegabzugsanteile(zeile, bekannt);
    const zugeordnetCent = zugeordnet.reduce((s, a) => s + a.betragCent, 0);
    const abzugCent = Math.max(0, Math.min(zeile.vorwegabzugCent ?? zugeordnetCent, zeile.betragCent));
    if (zugeordnetCent > abzugCent) {
      throw new Error(
        `Der Vorwegabzug von ${zeile.bezeichnung} ist den Einheiten mit ${centZuEuro(zugeordnetCent)} € `
          + `zugeordnet, beträgt aber nur ${centZuEuro(abzugCent)} €.`,
      );
    }
    const umgelegtCent = zeile.betragCent - abzugCent;

    // Was keiner Einheit zugeordnet ist, traegt der Vermieter -- so wurde bis
    // zum 2026-10-04 der ganze Abzug gerechnet. Ebenso, was in einer
    // Pauschalmiete steckt (ADR 0266).
    vermieterCent += abzugCent - zugeordnetCent;
    uebrigesCent += abzugCent - zugeordnetCent;
    for (const a of zugeordnet) {
      if (!a.traegtVermieter) continue;
      vermieterCent += a.betragCent;
      uebrigesCent += a.betragCent;
    }

    // Der Rest geht nur an die Einheiten ohne eigenen Abzug: deren Betrag ist
    // schon ihr ganzer Anteil an dieser Zeile (ADR 0266).
    const ausgenommen = new Set(zugeordnet.map((a) => a.einheitId));
    const ohneAbzug = ausgenommen.size === 0 ? einheiten : einheiten.filter((e) => !ausgenommen.has(e.id));
    if (ohneAbzug.length === 0 && umgelegtCent !== 0) {
      throw new Error(
        `Nach dem Vorwegabzug bleiben von ${zeile.bezeichnung} ${centZuEuro(umgelegtCent)} €, aber jede `
          + 'Einheit hat schon einen eigenen Abzug. Die Abzüge müssen zusammen den Betrag ergeben.',
      );
    }

    // Eine Zeile der Zentralanlage trifft nur die Einheiten in ihrem Kreis
    // (ADR 0487). Die anderen fallen heraus wie eine Einheit mit eigenem
    // Abzug: die Einheiten im Kreis tragen den ganzen Betrag, nicht der
    // Vermieter. Eine leere, aber angeschlossene Einheit bleibt im Kreis,
    // ihren Anteil traegt der Vermieter wie jeden Leerstand (Punkt 7).
    const kreis = zeile.kreis !== undefined && NACH_GROESSE.has(zeile.schluessel) ? zeile.kreis : null;
    if (kreis === 'verbunden') {
      const gemischt = einheiten.filter(nurEinKreis).map((e) => e.id);
      if (gemischt.length > 0) {
        throw new Error(
          `${zeile.bezeichnung} lässt sich nicht verteilen: die Einheit ${gemischt.join(', ')} hängt nur an der `
            + 'Heizung oder nur am Warmwasser der Zentralanlage. Heizung und Warmwasser sind getrennt anzugeben.',
        );
      }
    }
    const ausserhalb = kreis === null ? [] : ohneAbzug.filter((e) => !imKreis(e, kreis)).map((e) => e.id);
    for (const id of ausserhalb) ausgenommen.add(id);

    // Vom Vermieter bei dieser Zeile herausgenommene Einheiten (ADR 0510,
    // #1763): sie fallen heraus wie eine Einheit ausserhalb des Kreises, die
    // uebrigen tragen den ganzen Betrag. Auch eine leere Einheit zaehlt dann
    // nicht mehr als Leerstand mit, und beim Personenschluessel nicht mit dem
    // Hausdurchschnitt (ADR 0026).
    const ohneListe = NACH_GROESSE.has(zeile.schluessel) ? zeile.vorgabe?.ohneEinheiten ?? [] : [];
    const fremdOhne = ohneListe.filter((id) => !bekannt.has(id));
    if (fremdOhne.length > 0) {
      throw new Error(
        `Bei ${zeile.bezeichnung} sind Einheiten herausgenommen, die es in diesem Objekt nicht gibt: ${fremdOhne.join(', ')}.`,
      );
    }
    const herausgenommen = ohneAbzug.filter((e) => ohneListe.includes(e.id) && !ausgenommen.has(e.id)).map((e) => e.id);
    for (const id of herausgenommen) ausgenommen.add(id);
    const verteilt = ausserhalb.length === 0 && herausgenommen.length === 0
      ? ohneAbzug
      : ohneAbzug.filter((e) => !ausgenommen.has(e.id));
    if (verteilt.length === 0 && herausgenommen.length > 0 && umgelegtCent !== 0) {
      throw new Error(
        `Bei ${zeile.bezeichnung} sind alle Einheiten herausgenommen. Mindestens eine Einheit muss die Kosten tragen.`,
      );
    }
    // Liegt keine Einheit im Kreis, gibt es niemanden, der die Zeile traegt:
    // sie geht ganz an den Vermieter, und das Ergebnis nennt sie.
    if (verteilt.length === 0 && ausserhalb.length > 0 && umgelegtCent !== 0) {
      ohneVersorgteEinheit.push({ kostenzeileId: zeile.id, betragCent: umgelegtCent });
    }
    const versorgung = kreis !== null && ausserhalb.length > 0 ? { kreis, ohneEinheiten: ausserhalb } : null;
    const vorgabe = {
      ...nurFuer(zeile.vorgabe ?? {}, ausgenommen),
      personengewichteJeEinheit: ohne(gewichte.gewichte, ausgenommen),
    };

    const aufWohnungen = verteileNachSchluessel(umgelegtCent, zeile.schluessel, verteilt, vorgabe);

    // Die Gewichte, mit denen eben verteilt wurde, fuer das Dokument.
    const bezug = gewichteNachSchluessel(zeile.schluessel, verteilt, vorgabe);
    const bezugGesamt = bezug ? bezug.reduce((a, b) => a + b, 0) : null;
    // Eine Direktzuordnung an mehrere Wohnungen (ADR 0357): der Anteil der
    // Wohnung auch in Hundertstel Prozent, fuer das Dokument, ueber anteil().
    const geteilt = zeile.schluessel === 'direktzuordnung' && bezug !== null && bezugGesamt !== null
      && bezug.filter((g) => g > 0).length > 1;
    const geteiltAngaben = (bezugWohnung: number | null) => (geteilt && bezugWohnung !== null
      ? {
        anteileHerkunft: zeile.vorgabe?.anteileHerkunft ?? 'hand',
        anteilHundertstelProzent: anteil(10_000, bezugWohnung, bezugGesamt!),
        ...(zeile.vorgabe?.anteileBezeichnung ? { anteileBezeichnung: zeile.vorgabe.anteileBezeichnung } : {}),
      }
      : {});

    // Was der Schluessel schon beim Vermieter laesst: nicht umlagefaehige
    // Zeilen in voller Hoehe, sonst die Rundungsdifferenz.
    vermieterCent += aufWohnungen.rest;
    if (zeile.schluessel === 'nicht_umlagefaehig') {
      nichtUmlagefaehigCent += aufWohnungen.rest;
    } else if ((zeile.schluessel === 'personen' || zeile.schluessel === 'verbrauch')
      && bezugGesamt === 0 && verteilt.length > 0 && verteilt.every((e) => !bewohnt.has(e.id))) {
      // Ohne Gewicht, weil im ganzen Zeitraum niemand in den Wohnungen wohnt
      // (nach Personen oder Verbrauch): das ist Leerstand, wie nach Flaeche.
      leerstandCent += aufWohnungen.rest;
    } else if (verteilt.length === 0 || zeile.schluessel === 'externe_abrechnung' || bezugGesamt === 0) {
      // Keine Rundung: niemand im Kreis, was der Messdienst keiner Einheit
      // gibt, oder ein Schluessel ohne Gewicht. Der ganze Rest bleibt.
      uebrigesCent += aufWohnungen.rest;
    } else {
      rundungCent += aufWohnungen.rest;
    }

    const aufEinheiten: { einheitId: string; anteilWohnungCent: number; bezugWohnung: number | null; vorweg: boolean }[] = [
      ...aufWohnungen.einheitIds.map((einheitId, i) => ({
        einheitId, anteilWohnungCent: aufWohnungen.anteile[i], bezugWohnung: bezug ? bezug[i] : null, vorweg: false,
      })),
      ...zugeordnet.filter((a) => !a.traegtVermieter).map((a) => ({
        einheitId: a.einheitId, anteilWohnungCent: a.betragCent, bezugWohnung: null, vorweg: true,
      })),
    ];

    for (const { einheitId, anteilWohnungCent, bezugWohnung, vorweg } of aufEinheiten) {
      const inWohnung = mietverhaeltnisse.filter((m) => m.einheitId === einheitId);

      // Weist der Messdienst je Nutzungszeitraum aus, gilt das, was er
      // ausweist, sonst die Teilung nach Tagen (ADR 0291). Ebenso, wenn der
      // Vermieter beim Mieterwechsel selbst abgelesen hat (ADR 0289): dann
      // entstehen die Betraege je Zeitraum aus seinen Mengen.
      const zeiten = inWohnung.map((m) => ({ id: m.id, von: m.von, bis: m.bis }));
      const mengen = vorweg || zeile.schluessel !== 'verbrauch' ? undefined : zeile.vorgabe?.verbrauchJeNutzung?.[einheitId];
      let nutzung = vorweg ? undefined : zeile.vorgabe?.betraegeJeNutzung?.[einheitId];
      let mengeJeMieter: Map<string, number> | null | undefined;
      if (mengen && mengen.length > 0) {
        const summe = mengen.reduce((n, m) => n + m.menge, 0);
        const wohnung = zeile.vorgabe?.verbrauchJeEinheit?.[einheitId];
        if (summe !== wohnung) {
          throw new Error(
            `Die Mengen je Nutzungszeitraum der Zeile "${zeile.bezeichnung}" ergeben ${summe}, `
              + `für die Wohnung steht ${wohnung ?? 'nichts'}. Sie müssen übereinstimmen.`,
          );
        }
        // Der Rundungsrest ist schon beim Vermieter; die Summenprobe darunter
        // gilt den Betraegen des Messdienstes und nicht diesen.
        const nachMengen = betraegeNachMengen(anteilWohnungCent, mengen);
        vermieterCent += nachMengen.rest;
        if (summe > 0) rundungCent += nachMengen.rest;
        else uebrigesCent += nachMengen.rest;
        nutzung = nachMengen.betraege;
        // Die Menge je Mieter, fuer das Dokument: jeder Zeitraum gehoert dem
        // einen Mietverhaeltnis, das ihn beruehrt. Beruehrt einer mehrere,
        // nennt das Dokument keine Mengen, statt eine falsche.
        mengeJeMieter = new Map();
        for (const m of mengen) {
          const beruehrt = zeiten.filter((t) => t.von <= m.bis && t.bis >= m.von);
          if (beruehrt.length > 1) { mengeJeMieter = null; break; }
          if (beruehrt.length === 1) mengeJeMieter.set(beruehrt[0].id, (mengeJeMieter.get(beruehrt[0].id) ?? 0) + m.menge);
        }
      } else if (nutzung && nutzung.length > 0) {
        const summe = nutzung.reduce((n, b) => n + b.betragCent, 0);
        if (summe !== anteilWohnungCent) {
          throw new Error(
            `Die Beträge je Nutzungszeitraum der Zeile "${zeile.bezeichnung}" ergeben ${centZuEuro(summe)} €, `
              + `die Einheit trägt ${centZuEuro(anteilWohnungCent)} €. Sie müssen übereinstimmen.`,
          );
        }
      }
      const aufZeiten = nutzung && nutzung.length > 0
        ? verteileNachNutzung(nutzung, zeitraum, zeiten)
        : verteileAufZeiten(anteilWohnungCent, zeitraum, zeiten);

      // Leerstand und Rundung innerhalb der Wohnung.
      vermieterCent += aufZeiten.rest;
      leerstandCent += aufZeiten.leerstandCent;
      rundungCent += aufZeiten.rest - aufZeiten.leerstandCent;

      aufZeiten.mietverhaeltnisIds.forEach((mvId, j) => {
        const e = ergebnisse.get(mvId)!;
        // Traegt das Mietverhaeltnis die Zeile nicht, geht sein Anteil zum
        // Vermieter, und die Zeile steht bei ihm mit 0,00 € (ADR 0433).
        const nichtUmgelegtCent = nichtGetragen.get(mvId)!.has(zeile.id) ? aufZeiten.anteile[j] : null;
        if (nichtUmgelegtCent !== null) {
          vermieterCent += nichtUmgelegtCent;
          uebrigesCent += nichtUmgelegtCent;
        }
        const anteilCent = nichtUmgelegtCent === null ? aufZeiten.anteile[j] : 0;
        e.zeilen.push({
          kostenzeileId: zeile.id,
          bezeichnung: zeile.bezeichnung,
          schluessel: zeile.schluessel,
          betragGesamtCent: zeile.betragCent,
          vorwegabzugCent: abzugCent,
          umgelegtCent,
          anteilWohnungCent,
          anteilCent,
          bezugGesamt: vorweg ? null : bezugGesamt,
          bezugWohnung: mengeJeMieter === undefined ? bezugWohnung : (mengeJeMieter?.get(mvId) ?? null),
          ...(vorweg ? { vorwegZugeordnet: true } : {}),
          ...(mengeJeMieter !== undefined ? { nachZwischenablesung: true } : {}),
          ...(vorweg ? {} : geteiltAngaben(bezugWohnung)),
          ...(zeile.zusammengefasstAus ? { zusammengefasstAus: [...zeile.zusammengefasstAus] } : {}),
          ...(lohnSchonGedruckt(zeile, mvId) ? {} : lohnkostenangaben(zeile, anteilCent)),
          ...(nichtUmgelegtCent !== null ? { nichtUmgelegtCent } : {}),
          ...(versorgung !== null && !vorweg ? { versorgung: { kreis: versorgung.kreis, ohneEinheiten: [...versorgung.ohneEinheiten] } } : {}),
          ...(herausgenommen.length > 0 && !vorweg ? { ohneEinheiten: [...herausgenommen] } : {}),
        });
        e.summeCent += anteilCent;
        const lohn = e.zeilen[e.zeilen.length - 1];
        if (lohn.lohnkostenAnteilCent !== undefined) {
          const art = lohn.lohnart ?? '';
          const liste = e.lohnkostenJeArt ?? (e.lohnkostenJeArt = []);
          const da = liste.find((x) => x.art === art);
          if (da) da.anteilCent += lohn.lohnkostenAnteilCent;
          else liste.push({ art, anteilCent: lohn.lohnkostenAnteilCent });
        }
      });
    }
  }

  for (const mv of mietverhaeltnisse) {
    const e = ergebnisse.get(mv.id)!;
    const vz = vorauszahlungImZeitraum(mv, zeitraum);
    e.vorauszahlungBetriebskostenCent = vz.betriebskostenCent;
    e.vorauszahlungHeizkostenCent = vz.heizkostenCent;
    const geleistet = mv.vorauszahlungGeleistetCent;
    if (geleistet !== undefined) {
      if (!Number.isSafeInteger(geleistet) || geleistet < 0) {
        throw new Error(
          `Die geleistete Vorauszahlung für ${benennung(mv)} ist kein Betrag ab 0,00 €.`,
        );
      }
      e.vorauszahlungGeleistetCent = geleistet;
      e.vorauszahlungCent = geleistet;
    } else {
      e.vorauszahlungCent = vz.betriebskostenCent + vz.heizkostenCent;
    }
    e.ergebnisCent = e.summeCent - e.vorauszahlungCent;
  }

  // Die Lohnkosten, die der Messdienst druckt (ADR 0403): an ihr
  // Mietverhaeltnis, und ihr Anteil einmal in die Summe ihrer Art.
  messdienstLohn.forEach((z, i) => {
    const mvId = messdienstZu[i];
    if (mvId === null) return;
    const e = ergebnisse.get(mvId)!;
    (e.lohnkostenMessdienst ??= []).push({
      bezeichnung: z.bezeichnung, art: z.art, gesamtCent: z.gesamtCent, lohnkostenCent: z.lohnkostenCent, anteilCent: z.anteilCent,
    });
    if (z.anteilCent === 0) return;
    const liste = e.lohnkostenJeArt ?? (e.lohnkostenJeArt = []);
    const da = liste.find((x) => x.art === z.art);
    if (da) da.anteilCent += z.anteilCent;
    else liste.push({ art: z.art, anteilCent: z.anteilCent });
  });

  return {
    zeitraum,
    jeMietverhaeltnis: mietverhaeltnisse.map((m) => ergebnisse.get(m.id)!),
    vermieterCent,
    nichtUmlagefaehigCent,
    leerstandCent,
    rundungCent,
    uebrigesCent,
    gesamtCent,
    personenSkala: 100 * gewichte.faktor,
    ...(ohneVersorgteEinheit.length > 0 ? { ohneVersorgteEinheit } : {}),
  };
}

/**
 * Welchem Mietverhaeltnis eine Lohnkostenzeile des Messdienstes gehoert, oder
 * null (ADR 0403). Rein.
 *
 * **Verteilt wird nichts.** Sie gehoert dem einen Mietverhaeltnis ihrer
 * Wohnung, das ihren Nutzungszeitraum beruehrt -- ohne Zeitraum den
 * Abrechnungszeitraum -- und ihn ganz abdeckt. Beruehren ihn mehrere, weil
 * der Mieter gewechselt hat und der Messdienst nicht je Nutzer druckt, oder
 * deckt das eine ihn nur zum Teil ab, gehoert sie keinem: wessen Betrag es
 * ist, sagt das Blatt dann nicht sicher, und eine falsche Zahl auf einem
 * Nachweis fuers Finanzamt wiegt schwerer als eine fehlende (ADR 0403,
 * Begruendung). Der Brief behaelt dann den Satz zum Messdienst.
 *
 * Wirft bei einem Betrag, der keine ganze Zahl ab 0 ist, wie jede Angabe des
 * Kerns, die nicht stimmt.
 */
export function ordneMessdienstlohnZu(
  z: MessdienstLohnzeile, zeitraum: Zeitraum, mietverhaeltnisse: readonly Mietverhaeltnis[],
): string | null {
  for (const [wert, was] of [[z.anteilCent, 'Anteil'], [z.gesamtCent, 'Betrag'], [z.lohnkostenCent, 'Lohnkosten']] as const) {
    if (wert === null) continue;
    pruefeGanzzahl(wert, `${was} der Lohnkosten "${z.bezeichnung}" des Messdienstes`);
    if (wert < 0) throw new Error(`${was} der Lohnkosten "${z.bezeichnung}" des Messdienstes liegt unter 0,00 €.`);
  }
  const von = spaeter(z.nutzungVon ?? zeitraum.von, zeitraum.von);
  const bis = frueher(z.nutzungBis ?? zeitraum.bis, zeitraum.bis);
  if (von > bis) return null;
  const beruehrt = mietverhaeltnisse.filter((m) => m.einheitId === z.einheitId && m.von <= bis && m.bis >= von);
  return beruehrt.length === 1 && beruehrt[0].von <= von && beruehrt[0].bis >= bis ? beruehrt[0].id : null;
}

// --- Die Einnahmenseite -----------------------------------------------------
//
// Was ein Mietverhaeltnis im Abrechnungszeitraum zu zahlen hatte. Nicht Teil
// der Umlage: die Umlage verteilt Kosten, das hier zaehlt Einnahmen zusammen.
//
// Warum es trotzdem hier steht und nicht daneben: es rechnet mit denselben
// Stufenreihen und derselben Kalenderarithmetik, und ein zweiter Ort dafuer
// liefe auseinander. Die Trennung haelt der Name, nicht die Datei.
//
// Wozu. Am Ende einer Betriebskostenabrechnung soll der Vermieter bestaetigen,
// dass er seine Einnahmen wie erwartet erhalten hat. Damit das eine Pruefung
// ist und keine Bestaetigungsabfrage, muss ihm jemand sagen, was erwartet war.
// Diese Funktion sagt es. Siehe ADR 0070 fuer dasselbe Muster auf der
// Rechnungsseite: die Angabe des Vermieters ist die Grundlage, Bankdaten
// fuellen sie spaeter von selbst.

export type SollEinnahmen = {
  mietverhaeltnisId: string;
  bezeichnung: string;
  /** Tage, die das Mietverhaeltnis im Zeitraum lag. Null heisst: gar nicht. */
  tage: number;
  /**
   * Die Grundmiete. Null, wenn keine Mietstufe hinterlegt ist.
   *
   * Null ist hier ausdruecklich **nicht** "es war nichts zu zahlen", sondern
   * "unbekannt" — `mieteBekannt` sagt, welches von beidem. Eine fehlende
   * Angabe als Null zu zeigen waere dieselbe Falle wie bei der Vorauszahlung,
   * wo diese Datei deshalb wirft.
   */
  kaltmieteCent: number;
  mieteBekannt: boolean;
  vorauszahlungBetriebskostenCent: number;
  vorauszahlungHeizkostenCent: number;
  /**
   * Garage, Stellplatz, Keller, Moeblierungszuschlag. Null heisst hier
   * schlicht "keine" und nicht "unbekannt": anders als bei der Kaltmiete ist
   * das Fehlen der Normalfall, und es gibt nichts zu melden.
   */
  sonstigeMieteCent: number;
  /**
   * Was insgesamt hereinkommen sollte: Miete, sonstige Miete und beide
   * Vorauszahlungen. Genau diese Summe wird gegen den Zahlungseingang
   * gehalten — deshalb muss die Garagenmiete darin stehen, sonst meldet der
   * Abgleich Monat fuer Monat eine Abweichung in ihrer Hoehe.
   */
  gesamtCent: number;
};

/**
 * Was die Mietverhaeltnisse im Zeitraum haetten zahlen muessen.
 *
 * Anteilig ueber die Stufen: eine Mieterhoehung mitten im Jahr wirkt ab ihrem
 * Stichtag und nicht rueckwirkend, und ein Mietverhaeltnis, das mitten im Jahr
 * beginnt, zahlt nur seinen Teil.
 */
export function sollEinnahmenImZeitraum(
  mietverhaeltnisse: Mietverhaeltnis[],
  zeitraum: Zeitraum,
): SollEinnahmen[] {
  return mietverhaeltnisse.map((mv) => {
    const von = mv.von > zeitraum.von ? mv.von : zeitraum.von;
    const bis = mv.bis < zeitraum.bis ? mv.bis : zeitraum.bis;
    const liegtDrin = von <= bis;

    const mieteBekannt = (mv.kaltmieten?.length ?? 0) > 0;
    const kaltmieteCent = liegtDrin && mieteBekannt
      ? betragImZeitraum(mv.kaltmieten as Betragsstufe[], von, bis)
      : 0;

    // Ohne Stufen ist sie schlicht nicht vereinbart. Kein Gegenstueck zu
    // `mieteBekannt`: eine fehlende Garagenmiete ist keine fehlende Angabe.
    const sonstigeMieteCent = liegtDrin && (mv.sonstigeMieten?.length ?? 0) > 0
      ? betragImZeitraum(mv.sonstigeMieten as Betragsstufe[], von, bis)
      : 0;

    const vz = liegtDrin
      ? vorauszahlungImZeitraum(mv, zeitraum)
      : { betriebskostenCent: 0, heizkostenCent: 0 };

    return {
      mietverhaeltnisId: mv.id,
      bezeichnung: mv.bezeichnung,
      tage: liegtDrin ? tage({ von, bis }) : 0,
      kaltmieteCent,
      mieteBekannt,
      vorauszahlungBetriebskostenCent: vz.betriebskostenCent,
      vorauszahlungHeizkostenCent: vz.heizkostenCent,
      sonstigeMieteCent,
      gesamtCent: kaltmieteCent + sonstigeMieteCent
        + vz.betriebskostenCent + vz.heizkostenCent,
    };
  });
}
