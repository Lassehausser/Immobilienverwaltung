// Die Gegenrechnung: prueft nach, was das Modell aus einem Beleg gelesen hat.
//
// Warum es das gibt. Ein Modell, das eine Ziffer verwechselt, sagt das nicht
// dazu. Fragt man es nach seiner Sicherheit, bekommt man eine Zahl, die gut
// klingt und nichts traegt. Belastbar ist nur Arithmetik: addieren sich die
// gelesenen Positionen auf den gelesenen Gesamtbetrag, passt der Steuerbetrag
// zum Steuersatz, liegt der Leistungszeitraum in sich richtig.
//
// Genau deshalb steht diese Datei getrennt und nicht im Modellaufruf. Sie
// rechnet, das Modell liest. AGENTS.md Regel 3 zieht die Grenze zwischen beidem,
// und hier verlaeuft sie.
//
// Reine Funktionen, kein Netz, keine Datenbank, keine Uhr. Alles, was von
// aussen kommt, wird uebergeben. Damit ist sie mit festen Sollwerten pruefbar,
// so wie der Rechenkern.
//
// Sie liegt bewusst NICHT unter lib/abrechnung/: dort gehoert nur die
// Umlagelogik hin (ADR 0002), und Regel 2 verbietet dort jeden Import. Diese
// Datei importiert zwei.

import { betragVomBlattZuCent, euroZuCent, ohneWaehrung } from '../geld-text.ts';
import { ibanMangel, normalisiereIban } from '../iban.ts';
import { kautionsgrenzeCent, kautionUeberGrenze } from '../kaution.ts';
import { anteil, dmZuEuroCent } from '../abrechnung/geld.ts';
import { pruefeAnteil } from './hausgeld.ts';
import {
  heizungsartAusBrennstoff, type Heizungsartvorschlag,
} from '../heizungsart-vorschlag.ts';
import { verbrauchsanteileAusSchluessel, type Verbrauchsanteile } from '../verbrauchsanteil-vorschlag.ts';
import {
  pruefeVollstaendigkeit, nurBeschriftung, hatEigenesSchema,
  type Ausgang, type Kategorie, type Vollstaendigkeit,
} from './feldverzeichnis.ts';
import { MIETSACHEN } from '../katalog.ts';
import { satzZu } from '../meldungen.ts';
import { istEinmalzahlung } from './einmalzahlung.ts';
import type { RohLohnzeile } from '../messdienstlohn.ts';
import type { Abschnittsangabe } from '../abschnitte.ts';
import { verneintDieArt, type FesteArt } from './art.ts';
import { gerechneteAnpassungsbetraege, gerechneteMietbetraege, rechnungAlsText, type Blattprobe } from './gerechnet.ts';
import { istEigeneNachlasszeile, nenntLohn, wegfallendeZeilen, type Wegfallgrund } from './zeilen.ts';
// Die Summenprobe und die Bausteine der Befundsaetze stehen seit dem
// 2026-11-11 in eigenen Dateien, damit die Maske sie im Browser fragen kann
// (#1649). Hier bleiben sie unter ihrem bisherigen Namen zu haben.
import { aufzaehlung, inEuro, zeilenbezug } from './befundtext.ts';
import { HERKUNFT_DER_SUMMENPROBE, summenprobe } from './summenprobe.ts';
export { aufzaehlung, inEuro, zeilenbezug } from './befundtext.ts';
export { summenprobe, type Summenprobe, type Summenzeile } from './summenprobe.ts';

/**
 * Lohnkosten vom Blatt als Feld, oder gar kein Feld (ADR 0379). Nur ein
 * lesbarer Betrag zwischen null und dem Betrag, zu dem er gehoert; ist dieser
 * unbekannt, gilt nur die Untergrenze. Faellt er heraus, ist er falsch gelesen,
 * und es gibt keinen.
 */
function lohnkostenFeld<K extends string>(
  name: K, wert: string | null | undefined, obergrenzeCent: number | null,
): { [k in K]?: number } {
  const cent = betragVomBlattZuCent(wert ?? null);
  if (cent === null || cent <= 0) return {};
  if (obergrenzeCent !== null && cent > Math.abs(obergrenzeCent)) return {};
  return { [name]: cent } as { [k in K]?: number };
}

// --- Was hereinkommt ---------------------------------------------------------
//
// Die Rohfassung, wie sie das Modell nach lib/beleg/rechnung-schema.json
// liefert. Alles ist Zeichenkette oder null, auch die Betraege: eine
// Fliesskommazahl waere der eine Weg, auf dem ein Geldbetrag an Regel 1
// vorbeikaeme. Nichts davon ist geprueft, deshalb heisst es "roh".

/** Die Bausteine einer Rohposition, geprueft (ADR 0516). Leer, wenn keine da sind. */
function bausteineFeld(b: RohPosition['bausteine']): Pick<GeprueftePosition, 'bausteine' | 'bausteineBasis'> {
  if (!b || !Array.isArray(b.zeilen) || b.zeilen.length === 0) return {};
  const leer = (t: string | null | undefined) => t === null || t === undefined || t.trim() === '';
  return {
    bausteine: b.zeilen.map((z) => ({
      bezeichnung: leer(z.bezeichnung) ? null : z.bezeichnung,
      betragCent: betragVomBlattZuCent(z.betrag),
      von: leer(z.leistungszeitraum_von) ? null : z.leistungszeitraum_von,
      bis: leer(z.leistungszeitraum_bis) ? null : z.leistungszeitraum_bis,
      fundstelle: leer(z.fundstelle) ? null : z.fundstelle,
    })),
    bausteineBasis: b.basis === 'brutto' ? 'brutto' : 'netto',
  };
}

export type RohPosition = {
  bezeichnung: string | null;
  betrag: string | null;
  /**
   * Der Steuersatz dieser Zeile, wenn er an der Zeile selbst steht.
   *
   * Seit ADR 0042 im Schema. Die Beschreibung von `ust_satz` am Beleg
   * versprach diesen Wert schon vorher ("dann traegt jede Position ihren
   * eigenen"), das Feld gab es aber nicht. Gelesen wird er jetzt; die
   * Steuerprobe je Satz gehoert zur Vollstaendigkeitspruefung je Dokumentart
   * und ist noch nicht gebaut (ADR 0040).
   */
  ust_satz?: string | null;
  leistungszeitraum_von: string | null;
  leistungszeitraum_bis: string | null;
  fundstelle: string | null;
  /**
   * Nur bei Zeilen mit "Gesamt | Ihr Anteil", wie in der Abrechnung eines
   * WEG-Verwalters: der Betrag der Spalte Gesamt und die beiden Mengen, alles
   * woertlich. `betrag` ist dann der Anteil. Seit ADR 0242 im Fragebogen;
   * optional, damit aeltere Lesungen lesbar bleiben.
   */
  gesamtbetrag?: string | null;
  gesamtmenge?: string | null;
  eigene_menge?: string | null;
  /**
   * Der Abschnitt, unter dem die Zeile steht, woertlich, seine Fundstelle und
   * was seine Ueberschrift ueber die Umlegbarkeit sagt. Seit ADR 0319 im
   * Fragebogen; optional, damit aeltere Lesungen lesbar bleiben.
   */
  abschnitt?: string | null;
  abschnitt_fundstelle?: string | null;
  abschnitt_umlegbar?: boolean | null;
  /**
   * Die Lohnkosten dieser Zeile, wenn das Blatt sie an ihr nennt (ADR 0379).
   * Optional, damit aeltere Lesungen lesbar bleiben.
   */
  lohnkosten?: string | null;
  /**
   * Seit ADR 0402: die Zeile ist ein Rabatt oder Nachlass auf die Zeilen
   * darueber, und der Prozentsatz, wenn das Blatt ihn nennt. Steht nur der
   * Satz da, ist `betrag` null, und `pruefe` bildet den Betrag. Optional,
   * damit aeltere Lesungen lesbar bleiben.
   */
  ist_nachlass?: boolean | null;
  nachlass_satz?: string | null;
  /**
   * Seit ADR 0475: fuer welche Wohnung oder welchen Mieter die Zeile gilt,
   * wie gedruckt, und was fuer eine Zeile sie ist (Leistung, Material,
   * Hinweis, Kulanz, Zahlung, Steuer). Optional, damit aeltere Lesungen
   * lesbar bleiben.
   */
  wohnung?: string | null;
  wohnung_fundstelle?: string | null;
  zeilenart?: string | null;
  /**
   * Seit ADR 0516: die Zeilen einer Folgeseite, die dieselben Kosten
   * aufschluesseln wie diese eine Zeile. Setzt nicht das Modell, sondern die
   * Vereinigung der Seiten (lib/beleg/summe-und-bausteine.ts).
   */
  bausteine?: { basis: 'netto' | 'brutto'; seite: number; zeilen: RohPosition[] } | null;
};

/**
 * Ein einzelner Betrag, der mit anderen zusammen eine Summe bildet, roh: ein
 * Abzug auf der Rechnung (Abschlag, Anzahlung, Teilzahlung) oder eine von
 * getrennt genannten Vorauszahlungen der eigenen Abrechnung. Seit ADR 0400 je
 * Betrag des Blattes ein Eintrag; die Summe bildet `summeDerEinzelbetraege`,
 * nicht das Modell.
 */
export type RohEinzelbetrag = {
  bezeichnung: string | null;
  betrag: string | null;
  fundstelle: string | null;
};

/** Eine Zwischensumme des Blattes, roh. Seit ADR 0319 im Fragebogen. */
export type RohZwischensumme = {
  bezeichnung: string | null;
  betrag: string | null;
  fundstelle: string | null;
  abschnitt: string | null;
};

export type RohBeleg = {
  dokumentart: string | null;
  lieferant: string | null;
  rechnungsnummer: string | null;
  rechnungsdatum: string | null;
  bruttobetrag: string | null;
  nettobetrag: string | null;
  ust_satz: string | null;
  positionen: RohPosition[] | null;
  anmerkung: string | null;
  /**
   * Die woertlichen Ausschnitte vom Beleg, je Kopffeld.
   *
   * Seit ADR 0042 im Schema. Diese Pruefung benutzt sie nicht: sie rechnet
   * nach, und dafuer braucht sie keine Fundstelle. Gebraucht werden sie von
   * lib/beleg/verankerung.ts, um dem Feld eine Wortsicherheit zuzuordnen, und
   * spaeter von der Oberflaeche, um den Vorschlag am Bild zu zeigen.
   *
   * Optional, damit aeltere abgelegte Antworten weiterhin lesbar bleiben.
   */
  lieferant_fundstelle?: string | null;
  rechnungsnummer_fundstelle?: string | null;
  rechnungsdatum_fundstelle?: string | null;
  nettobetrag_fundstelle?: string | null;
  ust_satz_fundstelle?: string | null;
  bruttobetrag_fundstelle?: string | null;
  zahlbetrag_fundstelle?: string | null;
  /**
   * Die Betragsfelder nach EN 16931, seit ADR 0056.
   *
   * Der Anlass steht in docs/fachwissen/belegarten.md: auf mindestens acht von
   * 49 Kostenbelegen ist der auffaelligste Betrag nicht der Kostenbetrag. Bei
   * einem Schmutzwasserbeleg stehen 368,36 Kosten neben 38,36 Zahlbetrag nach
   * Vorauszahlung — Faktor zehn, und die Gegenrechnung merkt davon nichts, weil
   * beide Zahlen fuer sich stimmig sind.
   *
   * Optional, damit aeltere abgelegte Antworten lesbar bleiben.
   *
   * `bereits_gezahlt` ist seit ADR 0400 eine Liste, je Abzug des Blattes ein
   * Eintrag mit Fundstelle; bis dahin ein einzelner Wert, den das Modell bei
   * zwei Abschlaegen nur durch Addieren fuellen konnte. Beide Formen werden
   * gelesen (`bereitsGezahltAus`). `zahlbetrag` steht seit derselben ADR nur,
   * wenn das Blatt ihn eigens ausweist; fehlt er, bildet ihn `pruefe` aus
   * Rechnungsbetrag und Abzuegen (Issue #1179, Punkt 1).
   */
  bereits_gezahlt?: string | RohEinzelbetrag[] | null;
  zahlbetrag?: string | null;
  skonto_betrag?: string | null;
  /**
   * Die Lohnkosten der ganzen Rechnung, wenn das Blatt sie als einen Betrag
   * nennt, und wo (ADR 0379). Optional, damit aeltere Lesungen lesbar bleiben.
   */
  lohnkosten_gesamt?: string | null;
  lohnkosten_fundstelle?: string | null;
  steueraufteilung?: RohSteuerzeile[] | null;
  /**
   * An wen der Beleg gerichtet ist, seit dem 2026-09-04 im Schema.
   *
   * Der Baustein steht auf 85 Prozent der Belege und hatte kein Feld. Er ist
   * der einzige, an dem sich ein eingehender Beleg von einer eigenen
   * ausgehenden Abrechnung unterscheiden laesst; diese Verwechslung ist im
   * eigenen Bestand neun Mal vorgekommen.
   */
  empfaenger?: string | null;
  empfaenger_fundstelle?: string | null;
  /**
   * Das Kassenzeichen eines Gebuehrenbescheids, seit ADR 0314 im Schema.
   *
   * Nur beim Bescheid einer Behoerde. Es bleibt Jahr fuer Jahr gleich und
   * zaehlt deshalb fuer den Doppelverdacht nie; bis zum 2026-10-07 stand es in
   * `rechnungsnummer`, und jeder Jahresbescheid meldete den des Vorjahres
   * (Issue #795). Was bei einer anderen Art hier steht, ordnet
   * `ordneKassenzeichenEin` als Rechnungsnummer ein.
   *
   * Optional, damit aeltere abgelegte Antworten lesbar bleiben.
   */
  kassenzeichen?: string | null;
  kassenzeichen_fundstelle?: string | null;
  /**
   * Die Zwischensummen des Blattes, seit ADR 0319 im Schema (Issue #789).
   * Optional, damit aeltere abgelegte Antworten lesbar bleiben.
   */
  zwischensummen?: RohZwischensumme[] | null;
  /**
   * Jede Rechnungsnummer und jedes Rechnungsdatum, die das Blatt nennt, je
   * woertlich in der Schreibweise des Blattes. Seit ADR 0363, Punkt 1: an
   * ihnen zaehlt `istAufstellung` (lib/beleg/am-blatt.ts), ob das Blatt eine
   * Aufstellung mehrerer Rechnungen ist. Optional, damit aeltere abgelegte
   * Antworten lesbar bleiben.
   */
  rechnungsnummern?: string[] | null;
  rechnungsdaten?: string[] | null;
  /**
   * Seit ADR 0492, Punkt 4: der Leistungszeitraum des ganzen Dokuments, wenn er
   * einmal im Kopf fuer alle Zeilen steht, mit Fundstelle. Optional, damit
   * aeltere abgelegte Antworten lesbar bleiben.
   */
  leistungszeitraum_von?: string | null;
  leistungszeitraum_bis?: string | null;
  leistungszeitraum_fundstelle?: string | null;
  /**
   * Seit ADR 0475 (#1600, #1601, #1602): die gekennzeichnete Ueberschrift
   * des Blattes, das Gewerk im Briefkopf, die Wohnung der ganzen Rechnung
   * und ein Zahlvermerk, auch handschriftlich, je mit Fundstelle. Optional,
   * damit aeltere abgelegte Antworten lesbar bleiben.
   */
  ueberschrift?: string | null;
  ueberschrift_fundstelle?: string | null;
  betreff?: string | null;
  betreff_fundstelle?: string | null;
  gewerk_briefkopf?: string | null;
  gewerk_briefkopf_fundstelle?: string | null;
  wohnung?: string | null;
  wohnung_fundstelle?: string | null;
  gezahlt_betrag?: string | null;
  gezahlt_datum?: string | null;
  gezahlt_fundstelle?: string | null;
  /**
   * **Setzt der Code, nie der Fragebogen**: das Blatt ist eine Aufstellung
   * mehrerer Rechnungen, und Rechnungsnummer und Rechnungsdatum sind deshalb
   * leer (`engAmBlatt`, ADR 0363, Punkt 1). Fehlt, wenn es keine ist.
   */
  aufstellung?: boolean;
};

/** Eine Zeile der Steueraufteilung, eine je Satz. */
export type RohSteuerzeile = {
  satz: string | null;
  /**
   * Welche Steuer. Entscheidend fuer die Probe: Versicherungsteuer ist keine
   * Umsatzsteuer, und ein Nullsatz bei Grundsteuer oder Abfall ist richtig und
   * kein Lesefehler.
   */
  art: 'umsatzsteuer' | 'versicherungsteuer' | 'steuerfrei' | 'reverse_charge' | 'unbekannt' | string;
  bemessungsgrundlage: string | null;
  steuerbetrag: string | null;
};

// --- Was herauskommt ---------------------------------------------------------

/**
 * Wie schwer ein Befund wiegt.
 *
 * `schwer` heisst: die Zahlen stimmen nicht zusammen, oder es fehlt etwas, ohne
 * das der Beleg nicht verwendbar ist. `leicht` heisst: es fehlt eine Angabe,
 * die der Nutzer nachtragen kann, ohne dass das Gelesene dadurch fragwuerdig
 * wird.
 */
export type Gewicht = 'schwer' | 'leicht';

/**
 * Woran ein Befund haengt. → ADR 0155
 *
 * `null` heisst: **kein Befund**. Vier Kennungen benutzen den Befundweg als
 * Rohrpost -- dreimal die Anmerkung des Modells (Rechnung, Mietanpassung und
 * seit ADR 0219 Mietvertrag), einmal die gerechnete Kaltmiete aus ADR 0084,
 * die immer fehlschlaegt, um einen Wert zu uebergeben. Sie bekommen keinen
 * Herkunftswert, sondern spaeter einen eigenen Weg.
 */
export type Herkunft =
  /** Der Beweis steckt im Wert selbst. Kein Sollwert noetig, das Feld ist eindeutig. */
  | 'wert_widerlegt'
  /** Zwei oder drei getrennt gelesene Werte widersprechen sich. Welcher falsch ist, steht nicht fest. */
  | 'werte_widersprechen'
  /** Eine Aussage ueber UNSER Lesen, nicht ueber den Vermieter. */
  | 'nicht_gelesen'
  /** Betrifft das Blatt, nicht ein Feld. Es gibt kein Feld, das rot werden koennte. */
  | 'blatt_unvollstaendig'
  /** Widerspricht nichts, ist aber erklaerungsbeduerftig. */
  | 'nur_auffaellig';

/**
 * Die Kennung einer Pruefung.
 *
 * **Der deutsche Satz gehoert der Oberflaeche**, nicht hierher -- dasselbe
 * Muster wie `Hindernis` in lib/rechnen.ts und `Beanstandung` in
 * lib/umlagepruefung.ts. Solange `app/texte/befunde.ts` fehlt, traegt `Befund`
 * den alten Satz uebergangsweise weiter mit; er faellt, sobald die Oberflaeche
 * ihre Texte hat. → ADR 0049, Issue #283
 */
export type Befundart =
  | 'rechnung_betrag_unlesbar'
  | 'rechnung_keine_zeilen'
  | 'rechnung_zeile_betrag_unlesbar'
  | 'rechnung_zeilensumme'
  | 'rechnung_zahlbetrag'
  | 'rechnung_skonto_zu_gross'
  | 'rechnung_blatt_unvollstaendig'
  | 'rechnung_steueraufteilung'
  | 'rechnung_ust_satz'
  | 'rechnung_kein_lieferant'
  | 'rechnung_keine_nummer'
  | 'rechnung_datum_unlesbar'
  | 'rechnung_zeile_ohne_zeitraum'
  | 'rechnung_zeitraum_verdreht'
  | 'rechnung_modellanmerkung'
  /** Ein Rabatt, der nur als Satz dastand: der Betrag ist gerechnet (ADR 0402). */
  | 'rechnung_nachlass_gerechnet'
  /** Hausgeldabrechnung: der Anteil passt nicht zu Gesamt und Mengen der Zeile. ADR 0242. */
  | 'hausgeld_anteil_weicht_ab'
  /** Hausgeldabrechnung: als Anteil steht der Gesamtbetrag. ADR 0242. */
  | 'hausgeld_gesamt_statt_anteil'
  | 'messdienst_kein_lieferant'
  | 'messdienst_zeitraum_unvollstaendig'
  | 'messdienst_zeitraum_verdreht'
  | 'messdienst_keine_zeilen'
  | 'messdienst_zeile_unvollstaendig'
  | 'messdienst_probe_unmoeglich'
  | 'messdienst_probe_stimmt_nicht'
  /**
   * Der gelesene CO2-Anteil einer Einheit ist groesser als ihre Heiz- und
   * Warmwasserkosten: vermutlich der Wert der ganzen Liegenschaft. Issue #586.
   */
  | 'messdienst_co2_ueber_kosten'
  | 'vertrag_betrag_unlesbar'
  | 'vertrag_gesamtmiete'
  | 'vertrag_kaltmiete_gerechnet'
  | 'vertrag_iban_pruefziffer'
  | 'vertrag_kaution_hoch'
  | 'vertrag_beginn_unlesbar'
  | 'vertrag_ende_unlesbar'
  | 'vertrag_ende_vor_beginn'
  | 'vertrag_flaeche_unlesbar'
  | 'vertrag_flaeche_ungewoehnlich'
  | 'vertrag_kein_mieter'
  // Seit ADR 0219. `vertrag_waehrung_dm` und `vertrag_befristung_widerspruch`
  // entstehen in der Gegenrechnung, die uebrigen beim Vorschlag (lib/beleg/vertragsangaben.ts,
  // lib/server/vertragsvorschlag.ts, lib/server/mietanpassung.ts).
  | 'vertrag_waehrung_dm'
  | 'vertrag_wohnflaeche_mehrere'
  | 'vertrag_mehrwertsteuer'
  | 'vertrag_vorauszahlung_zeile_unsicher'
  | 'vertrag_waehrung_offen'
  | 'vertrag_befristung_widerspruch'
  | 'vertrag_modellanmerkung'
  | 'vertrag_plz_nicht_bei_anschrift'
  | 'vertrag_lage_auswahl'
  | 'vertrag_datum_ohne_stuetze'
  | 'vertrag_betrag_doppelt'
  | 'vertrag_zweites_schreiben'
  // Seit Issue #653: ein Mietbetrag, der nirgends auf dem Blatt steht, und
  // einer, der die Summe anderer ist. Beide entstehen beim Vorschlag
  // (`bereinigeMietbetraege`, lib/beleg/vertragsangaben.ts), und beide Felder
  // bleiben leer.
  | 'vertrag_betrag_unverankert'
  | 'vertrag_betrag_ist_summe'
  // Seit ADR 0437: ein Mietbetrag, der nicht im Text steht und genau aus
  // anderen gelesenen folgt. Er bleibt leer wie einer, der nirgends steht,
  // und der Satz nennt die Rechnung (`bereinigeMietbetraege`).
  | 'vertrag_betrag_gerechnet'
  // Seit ADR 0223. Sie entstehen beim Vorschlag aus dem Bestand und dem
  // Profil (lib/server/wiedererkennung.ts, lib/server/vertragsvorschlag.ts).
  | 'vertrag_mieter_laeuft_schon'
  | 'vertrag_lage_vorhanden'
  | 'vertrag_anderer_vermieter'
  // Seit ADR 0257. Eine Zeile, die nicht zur Miete zaehlt: wegen eines Wortes
  // wie "Abloese", oder weil die Summe genau ohne sie aufgeht. Beide
  // beantwortbar (lib/beleg/hinweisantworten.ts).
  | 'vertrag_einmalzahlung'
  | 'vertrag_einmalzahlung_frage'
  // Seit ADR 0427: an der Stelle eines Betrags stehen zwei, etwa ein
  // gestrichener und ein neuer. Keiner wird vorbelegt, beide stehen zur Wahl.
  | 'vertrag_zwei_betraege'
  // Seit ADR 0479: der Ort gegen die Tabelle der Postleitzahlen, eine
  // einzelne Ziffer als Betrag, das Kaestchen der Mietzeit gegen das Modell.
  | 'vertrag_ortsteil_weggelassen'
  | 'vertrag_ort_weicht_ab'
  | 'vertrag_betrag_ziffer'
  | 'vertrag_befristung_kaestchen'
  // Seit #787: ein Abstellplatz ohne eigenen Preis, nur mit einem Strich im
  // Feld markiert. Ob der Strich "ja" oder "keiner" heisst, sagt der Vordruck.
  | 'vertrag_mitvermietet_strich'
  // Seit ADR 0401: eine Sache mit Betrag, deren Kaestchen sichtbar leer ist;
  // sie wird nicht angelegt (Issue #1145).
  | 'vertrag_mietsache_kaestchen_leer'
  | 'anpassung_zweites_schreiben'
  | 'anpassung_betrag_unlesbar'
  | 'anpassung_gesamtmiete'
  | 'anpassung_kein_neuer_betrag'
  | 'anpassung_alt_gleich_neu'
  | 'anpassung_stichtag_unlesbar'
  | 'anpassung_schreibdatum_unlesbar'
  | 'anpassung_zustimmung_unlesbar'
  | 'anpassung_zustimmung_vor_schreiben'
  | 'anpassung_kein_mieter'
  | 'anpassung_modellanmerkung'
  // Seit ADR 0226: ein Schreiben in Mark wird nicht als Euro gelesen.
  | 'anpassung_waehrung_dm'
  // Seit ADR 0437: wie `vertrag_betrag_gerechnet`, beim Schreiben schon in
  // der Gegenrechnung (`pruefeMietanpassung`).
  | 'anpassung_betrag_gerechnet'
  | 'eigene_kein_absender'
  | 'eigene_zeitraum_unvollstaendig'
  | 'eigene_zeitraum_verdreht'
  | 'eigene_nutzungszeitraum_unstimmig'
  | 'eigene_keine_kostenart'
  | 'eigene_zeile_ohne_bezeichnung'
  | 'eigene_flaeche_groesser_gesamt'
  | 'eigene_mea_groesser_gesamt'
  | 'eigene_saldo'
  // Seit ADR 0325: die gelesene Vorauszahlung des Zeitraums ist ein
  // Monatsbetrag aus der Anpassung der Vorauszahlung auf demselben Blatt.
  | 'eigene_vorauszahlung_monatsbetrag'
  // Seit ADR 0400: getrennt genannte Vorauszahlungen ergeben nicht die Summe,
  // die daneben auf dem Blatt steht.
  | 'eigene_vorauszahlung_teile'
  | 'abrechnung_anderer_absender'
  // Issue #86, Punkt 2: die Anschrift passt auf mehrere Objekte, und
  // vorgeschlagen ist deshalb keines. Beim Vertrag und beim Belegeingang
  // (lib/beleg/objektzuordnung.ts, `hinweisMehrereObjekte`).
  | 'zuordnung_mehrere_objekte'
  // Seit ADR 0321: die Art steht fest (Textmodell oder Vermieter), und das
  // Feld `dokumentart` des Fragebogens nennt eine andere. Ein leichter
  // Hinweis statt der Sperre, die bis dahin alles Gelesene verwarf.
  | 'fragebogen_art_weicht_ab';

/**
 * Die Einstufung aus ADR 0155, an einer Stelle statt verstreut ueber die
 * fuenfzig Aufrufstellen. Wer sie aendert, aendert eine Entscheidung.
 */
export const HERKUNFT: Record<Befundart, Herkunft | null> = {
  rechnung_betrag_unlesbar: 'nicht_gelesen',
  rechnung_keine_zeilen: 'nicht_gelesen',
  rechnung_zeile_betrag_unlesbar: 'nicht_gelesen',
  rechnung_zeilensumme: 'werte_widersprechen',
  rechnung_zahlbetrag: 'werte_widersprechen',
  rechnung_skonto_zu_gross: 'werte_widersprechen',
  rechnung_blatt_unvollstaendig: 'blatt_unvollstaendig',
  rechnung_steueraufteilung: 'werte_widersprechen',
  rechnung_ust_satz: 'werte_widersprechen',
  rechnung_kein_lieferant: 'nicht_gelesen',
  rechnung_keine_nummer: 'nicht_gelesen',
  rechnung_datum_unlesbar: 'nicht_gelesen',
  rechnung_zeile_ohne_zeitraum: 'nicht_gelesen',
  rechnung_zeitraum_verdreht: 'werte_widersprechen',
  rechnung_modellanmerkung: null,
  // ADR 0402. Kein Widerspruch: der Betrag stand nicht auf dem Blatt und ist
  // gerechnet. Eine Aussage ueber unser Lesen.
  rechnung_nachlass_gerechnet: 'nicht_gelesen',
  hausgeld_anteil_weicht_ab: 'werte_widersprechen',
  hausgeld_gesamt_statt_anteil: 'werte_widersprechen',
  messdienst_kein_lieferant: 'nicht_gelesen',
  messdienst_zeitraum_unvollstaendig: 'nicht_gelesen',
  messdienst_zeitraum_verdreht: 'werte_widersprechen',
  messdienst_keine_zeilen: 'nicht_gelesen',
  messdienst_zeile_unvollstaendig: 'nicht_gelesen',
  messdienst_probe_unmoeglich: 'werte_widersprechen',
  messdienst_probe_stimmt_nicht: 'werte_widersprechen',
  messdienst_co2_ueber_kosten: 'werte_widersprechen',
  vertrag_betrag_unlesbar: 'nicht_gelesen',
  vertrag_gesamtmiete: HERKUNFT_DER_SUMMENPROBE.vertrag_gesamtmiete,
  vertrag_kaltmiete_gerechnet: HERKUNFT_DER_SUMMENPROBE.vertrag_kaltmiete_gerechnet,
  vertrag_iban_pruefziffer: 'wert_widerlegt',
  vertrag_kaution_hoch: 'werte_widersprechen',
  vertrag_beginn_unlesbar: 'nicht_gelesen',
  vertrag_ende_unlesbar: 'nicht_gelesen',
  vertrag_ende_vor_beginn: 'werte_widersprechen',
  vertrag_flaeche_unlesbar: 'nicht_gelesen',
  vertrag_flaeche_ungewoehnlich: 'nur_auffaellig',
  vertrag_kein_mieter: 'nicht_gelesen',
  // ADR 0219. Die Waehrung widerspricht nichts, sie erklaert, warum die
  // Betraege leer sind oder warum sie es sein koennten. Die Befristung neben einem Mietende sind zwei
  // getrennt gelesene Werte, von denen einer falsch ist. Die Anmerkung ist
  // eine Rohrpost wie bei Rechnung und Mietanpassung. Postleitzahl, Lage und
  // Datum ohne Stuetze sagen etwas ueber unser Lesen. Zwei Betragsfelder aus
  // derselben Stelle widersprechen sich: ein Betrag gehoert in eine Zeile,
  // und welche es ist, steht nicht fest. Ein zweites Schreiben betrifft das
  // Dokument und widerspricht nichts.
  vertrag_waehrung_dm: 'nur_auffaellig',
  vertrag_waehrung_offen: 'nur_auffaellig',
  vertrag_wohnflaeche_mehrere: 'nur_auffaellig',
  vertrag_mehrwertsteuer: 'nur_auffaellig',
  vertrag_vorauszahlung_zeile_unsicher: 'werte_widersprechen',
  vertrag_befristung_widerspruch: 'werte_widersprechen',
  vertrag_modellanmerkung: null,
  vertrag_plz_nicht_bei_anschrift: 'nicht_gelesen',
  vertrag_lage_auswahl: 'nicht_gelesen',
  vertrag_datum_ohne_stuetze: 'nicht_gelesen',
  vertrag_betrag_doppelt: 'werte_widersprechen',
  vertrag_zweites_schreiben: 'nur_auffaellig',
  // Issue #653. Ein Betrag, der nirgends steht, ist eine Aussage ueber unser
  // Lesen; einer, der die Summe anderer ist, widerspricht ihnen als Zeile.
  vertrag_betrag_unverankert: 'nicht_gelesen',
  vertrag_betrag_ist_summe: 'werte_widersprechen',
  // ADR 0437. Wie ein Betrag, der nirgends steht: eine Aussage ueber unser
  // Lesen, kein Widerspruch zwischen Angaben des Blattes.
  vertrag_betrag_gerechnet: 'nicht_gelesen',
  // ADR 0223. Keiner der drei widerspricht einem gelesenen Wert: der Bestand
  // oder das Profil sagt etwas, das der Vermieter vor dem Uebernehmen wissen
  // sollte -- dieselbe Person laeuft schon woanders, eine Einheit dieser Lage
  // gibt es schon, der Vertrag nennt einen anderen Vermieter.
  vertrag_mieter_laeuft_schon: 'nur_auffaellig',
  vertrag_lage_vorhanden: 'nur_auffaellig',
  vertrag_anderer_vermieter: 'nur_auffaellig',
  // ADR 0257. Keiner widerspricht einem gelesenen Wert: die Zeile ist richtig
  // gelesen, sie gehoert nur nicht zur Monatsmiete, oder vielleicht nicht.
  vertrag_einmalzahlung: 'nur_auffaellig',
  vertrag_einmalzahlung_frage: HERKUNFT_DER_SUMMENPROBE.vertrag_einmalzahlung_frage,
  // ADR 0427. Zwei Betraege des Blattes an einer Stelle widersprechen sich.
  vertrag_zwei_betraege: 'werte_widersprechen',
  // ADR 0479. Der Ortsteil ist nicht klar gelesen und faellt weg: eine
  // Aussage ueber unser Lesen. Ein anderer Ort als die Tabelle: zwei Angaben
  // widersprechen sich. Die Ziffer ist vermutlich ein Zeichen des Blattes.
  // Das Kaestchen widerspricht der Lesung, und es gilt.
  vertrag_ortsteil_weggelassen: 'nicht_gelesen',
  vertrag_ort_weicht_ab: 'werte_widersprechen',
  vertrag_betrag_ziffer: 'nicht_gelesen',
  vertrag_befristung_kaestchen: 'werte_widersprechen',
  vertrag_mitvermietet_strich: 'nur_auffaellig',
  // ADR 0401. Zwei Angaben des Blattes widersprechen sich: der gelesene
  // Betrag und das leere Kaestchen. Das Kaestchen gilt.
  vertrag_mietsache_kaestchen_leer: 'werte_widersprechen',
  anpassung_zweites_schreiben: 'nur_auffaellig',
  anpassung_betrag_unlesbar: 'nicht_gelesen',
  anpassung_gesamtmiete: 'werte_widersprechen',
  anpassung_kein_neuer_betrag: 'nicht_gelesen',
  anpassung_alt_gleich_neu: 'nur_auffaellig',
  anpassung_stichtag_unlesbar: 'nicht_gelesen',
  anpassung_schreibdatum_unlesbar: 'nicht_gelesen',
  anpassung_zustimmung_unlesbar: 'nicht_gelesen',
  anpassung_zustimmung_vor_schreiben: 'werte_widersprechen',
  anpassung_kein_mieter: 'nicht_gelesen',
  anpassung_modellanmerkung: null,
  // ADR 0226. Wie beim Vertrag: die Mark widerspricht nichts, sie erklaert,
  // warum die Betraege leer sind.
  anpassung_waehrung_dm: 'nur_auffaellig',
  anpassung_betrag_gerechnet: 'nicht_gelesen',
  eigene_kein_absender: 'nicht_gelesen',
  eigene_zeitraum_unvollstaendig: 'nicht_gelesen',
  eigene_zeitraum_verdreht: 'werte_widersprechen',
  eigene_nutzungszeitraum_unstimmig: 'werte_widersprechen',
  eigene_vorauszahlung_monatsbetrag: 'werte_widersprechen',
  eigene_vorauszahlung_teile: 'werte_widersprechen',
  eigene_keine_kostenart: 'nicht_gelesen',
  eigene_zeile_ohne_bezeichnung: 'nicht_gelesen',
  eigene_flaeche_groesser_gesamt: 'werte_widersprechen',
  eigene_mea_groesser_gesamt: 'werte_widersprechen',
  eigene_saldo: 'werte_widersprechen',
  // Issue #622, ADR 0279 Punkt 8. Wie `vertrag_anderer_vermieter`: das Profil
  // sagt etwas anderes als der Briefkopf, und der Vermieter erklaert es.
  abrechnung_anderer_absender: 'nur_auffaellig',
  // Widerspricht nichts: zwei Objekte an derselben Anschrift gibt es
  // (ADR 0147). Es erklaert, warum kein Objekt vorgeschlagen ist.
  zuordnung_mehrere_objekte: 'nur_auffaellig',
  // ADR 0321. Zwei getrennt gelesene Urteile ueber die Art widersprechen
  // sich: das des Textmodells (oder des Vermieters) und das Feld im
  // Fragebogen. Welches gilt, ist entschieden; welches stimmt, nicht.
  fragebogen_art_weicht_ab: 'werte_widersprechen',
};

/**
 * Der Hinweis, wenn die Art feststeht und das Feld `dokumentart` des
 * Fragebogens etwas anderes sagt. ADR 0321, Punkt 3.
 *
 * **Leicht**, solange beide Arten auf derselben Seite stehen (beide tragen
 * Kosten, oder beide nicht): er sperrt nichts und zaehlt nicht in die
 * Konfidenz, die gelesenen Werte bleiben, und es gilt die feste Art.
 *
 * **Schwer**, wo an der Abweichung haengt, ob Kosten entstehen:
 * - beim Fragebogen der Rechnung, wenn nur eine der beiden Arten Kosten
 *   traegt (lib/beleg/verarbeitung.ts `mitFesterArt`). Dann bleibt der Wert
 *   des Fragebogens stehen wie vor ADR 0321;
 * - beim Fragebogen der Messdienstabrechnung immer (`pruefeMessdienst`): das
 *   ist die gefaehrliche Richtung aus ADR 0098 und ADR 0245, eine eigene
 *   Abrechnung wuerde sonst mit Kosten je Einheit gefuehrt.
 * Ein Mensch sieht hin: ein Dokument mit diesem Befund ist nicht durchweg klar
 * gelesen (`unklaresDerArt`, lib/lesezustand.ts) und wird nicht ohne Klick
 * uebernommen.
 */
export function befundArtWeichtAb(gewicht: Gewicht = 'leicht'): Befund {
  // Ohne den Wert des Feldes: er ist ein Bezeichner des Fragebogens und kein
  // Wort fuer den Vermieter. Er steht unveraendert in der Rohantwort.
  return {
    feld: 'dokumentart',
    gewicht,
    art: 'fragebogen_art_weicht_ab',
    herkunft: HERKUNFT.fragebogen_art_weicht_ab,
    text: gewicht === 'leicht'
      ? 'Beim Lesen der einzelnen Angaben wurde das Dokument anders eingestuft als bei der Bestimmung '
        + 'seiner Art. Es bleibt bei der bestimmten Art, und die gelesenen Angaben bleiben stehen.'
      : 'Beim Lesen der einzelnen Angaben wurde das Dokument anders eingestuft als bei der Bestimmung '
        + 'seiner Art, und daran hängt, ob es Kosten trägt. Prüfen Sie die Art des Dokuments.',
  };
}

/**
 * Ob das Feld `dokumentart` eines Fragebogens bei fester Art einen Hinweis
 * gibt: wenn es etwas anderes sagt als `soll`, und nicht `unlesbar` (das
 * sperrt weiter).
 */
function weichtAb(feste: FesteArt | null, gelesen: string | null | undefined, soll: string): boolean {
  return feste !== null && gelesen !== soll && gelesen !== 'unlesbar';
}

/**
 * Der schwere Hinweis, wenn die Lesung selbst die Art verneint: ihre
 * Anmerkung nennt ein anderes Dokument („ein Mietantrag“) oder sagt „kein
 * Mietvertrag“. Dann ist die Art unklar, das Dokument nicht durchweg klar
 * gelesen und nicht ohne Blick zu uebernehmen; die Art bleibt, bis der
 * Vermieter sie aendert. ADR 0480, Punkt 3. Im Lauf vom 2026-11-09 sagte die
 * Lesung eines Mietantrags „nicht um einen unterzeichneten Mietvertrag“, und
 * es blieb ohne Folge.
 */
export function befundArtVerneint(art: 'mietvertrag' | 'mietanpassung'): Befund {
  return {
    feld: 'dokumentart',
    gewicht: 'schwer',
    art: 'fragebogen_art_weicht_ab',
    herkunft: HERKUNFT.fragebogen_art_weicht_ab,
    text: art === 'mietvertrag'
      ? 'Beim Lesen stand, dass dieses Dokument kein Mietvertrag ist. Prüfen Sie die Art des Dokuments.'
      : 'Beim Lesen stand, dass dieses Dokument keine Mietanpassung ist. Prüfen Sie die Art des Dokuments.',
  };
}

export type Befund = {
  /** Woran es haengt, etwa 'bruttobetrag' oder 'position.2.betrag'. */
  feld: string;
  gewicht: Gewicht;
  /**
   * Welche Pruefung angeschlagen hat. Der Satz dazu gehoert der Oberflaeche.
   *
   * **Freiwillig, und das ist keine Bequemlichkeit.** Die fuenfzig Pruefungen
   * dieser Datei tragen alle eine Kennung. `lib/beleg/erechnung.ts`,
   * `bildguete.ts` und `weiche.ts` erzeugen ebenfalls Befunde und sind nach
   * ADR 0155 ausdruecklich **nicht** eingestuft -- ein Pflichtfeld zwaenge sie
   * zu einer Einstufung, die niemand vorgenommen hat.
   */
  art?: Befundart;
  /** Worauf der Befund beruht; `null` heisst: kein Befund. → ADR 0155 */
  herkunft?: Herkunft | null;
  /** Ein Satz fuer den Nutzer. Keine Fehlernummer, kein Fachbegriff. */
  text: string;
  /**
   * Welcher Widerspruch es ist, bei einem Hinweis, den der Vermieter
   * beantworten kann: der gelesene Name, die Kennung eines Mietverhaeltnisses,
   * Zeile und Betrag. Mit der Art bildet er den Schluessel seiner Antwort
   * (lib/beleg/hinweisantworten.ts). Freiwillig: die meisten Befunde stellen
   * keine Frage. ADR 0256.
   */
  bezug?: string;
};

export type GeprueftePosition = {
  bezeichnung: string | null;
  betragCent: number | null;
  von: string | null;
  bis: string | null;
  fundstelle: string | null;
  /**
   * Der Abschnitt des Blattes, unter dem die Zeile steht (ADR 0319). Fehlt,
   * wenn das Blatt keine Abschnitte hat oder die Lesung aelter ist. Was daraus
   * folgt, entscheidet lib/abschnitte.ts, nicht das Modell.
   */
  abschnitt?: Abschnittsangabe;
  /**
   * Die Lohnkosten der Zeile in Cent, wenn das Blatt sie an ihr nennt (ADR
   * 0379). Fehlt sonst. Ein Wert ueber dem Betrag der Zeile oder unter null
   * faellt weg: dann ist falsch gelesen, und nichts ist besser als falsch.
   */
  lohnkostenCent?: number;
  /**
   * Seit ADR 0402, nur an einer Zeile, die ein Rabatt oder Nachlass ist.
   * `auf`: die Zeilen, die er mindert, ab 0 -- die Zeilen darueber bis zum
   * vorigen Nachlass. `satzHundertstel`: der Prozentsatz vom Blatt (5 % sind
   * 500), oder null. `gerechnet`: der Betrag stand nicht auf dem Blatt und ist
   * hier aus dem Satz gebildet, abgeschnitten; er ist ein Vorschlag und traegt
   * "pruefen" (Punkt 4). Fehlt an jeder anderen Zeile.
   */
  nachlass?: { auf: number[]; satzHundertstel: number | null; gerechnet: boolean };
  /**
   * Seit ADR 0475: die Zeile wird keine Position, und warum
   * (lib/beleg/zeilen.ts). Sie zaehlt in keiner Summe. Fehlt sonst.
   */
  wegfall?: Wegfallgrund;
  /** Seit ADR 0475: fuer welche Wohnung die Zeile gilt, wie gedruckt. Fehlt, wenn nichts dasteht. */
  wohnung?: { wortlaut: string; fundstelle: string | null };
  /** Seit ADR 0476: der Fragebogen fuehrt die Zeile als Material oder Ersatzteil. Fehlt sonst. */
  material?: true;
  /**
   * Seit ADR 0516: die Aufschluesselung dieser Zeile auf einer Folgeseite,
   * etwa Grund- und Verbrauchspreis je Zeitraum. Zum Ansehen; sie zaehlt in
   * keiner Summe, und keine wird eine Position. Fehlt sonst.
   */
  bausteine?: Baustein[];
  /** Ob die Betraege der Bausteine netto oder brutto dastehen. Nur mit `bausteine`. */
  bausteineBasis?: 'netto' | 'brutto';
};

/** Eine Zeile der Aufschluesselung einer Position (ADR 0516). */
export type Baustein = {
  bezeichnung: string | null;
  betragCent: number | null;
  von: string | null;
  bis: string | null;
  fundstelle: string | null;
};

/** Ein Text vom Blatt mit seiner Fundstelle. */
export type Blatttext = { wortlaut: string; fundstelle: string | null };

/** Eine Zwischensumme des Blattes, in Cent (ADR 0319). */
export type GepruefteZwischensumme = {
  bezeichnung: string | null;
  betragCent: number;
  fundstelle: string | null;
  /** Die Ueberschrift des Abschnitts, den sie abschliesst, oder null. */
  abschnitt: string | null;
  /** Seit ADR 0484: die Nummer in der gelesenen Liste, ab 1, wie die Fundstelle `zwischensumme.<n>`; fehlt an aelteren Lesungen. */ nummer?: number;
};

export type GepruefterBeleg = {
  /**
   * Welcher Fragebogen dieses Ergebnis erzeugt hat.
   *
   * Die drei geprueften Formen liegen in derselben Spalte `vorschlag` und
   * gehen ueber dasselbe Feld an die Oberflaeche. Ohne dieses Kennzeichen
   * muesste jede lesende Stelle an den vorhandenen Feldern raten, welche Form
   * vor ihr liegt. Siehe ADR 0083.
   */
  form: 'rechnung';
  /**
   * Wahr, wenn das Blatt Kosten tragen kann und die Zahlen deshalb
   * nachgerechnet wurden.
   *
   * Seit ADR 0056 ist das nicht mehr gleichbedeutend mit "Dokumentart ist
   * rechnung": auch eine Abschlagsrechnung, ein Gebuehrenbescheid, ein
   * Versicherungsbeitrag und eine Mahnung tragen Kosten. Die
   * Messdienstabrechnung ist die Ausnahme in der Gegenrichtung — sie traegt
   * Kosten, wird aber mit einem eigenen Schema gelesen und von
   * pruefeMessdienst() geprueft.
   */
  istRechnung: boolean;
  dokumentart: string;
  /** An wen der Beleg gerichtet ist. Null, wenn nichts Belastbares dastand. */
  empfaenger: string | null;
  /** Wie das Dokument zum Geld steht. Siehe feldverzeichnis.ts. */
  kategorie: Kategorie;
  /** vollstaendig, unvollstaendig, ohne_geld, gesperrt oder unbekannt. */
  ausgang: Ausgang;
  /** Die Vollstaendigkeitspruefung im Einzelnen, mit dem Satz fuer den Nutzer. */
  vollstaendigkeit: Vollstaendigkeit;
  lieferant: string | null;
  rechnungsnummer: string | null;
  /**
   * Das Kassenzeichen, nur an einem Gebuehrenbescheid (ADR 0314). Zum Ansehen;
   * fuer den Doppelverdacht zaehlt es nie. Optional: aeltere Lesungen tragen es
   * nicht.
   */
  kassenzeichen?: string | null;
  rechnungsdatum: string | null;
  /**
   * Das Blatt ist eine Aufstellung mehrerer Rechnungen (ADR 0363, Punkt 1):
   * Rechnungsnummer und Rechnungsdatum sind deshalb leer. Gezaehlt hat das
   * `engAmBlatt` vor der Pruefung; hier steht es nur weiter. Fehlt, wenn es
   * keine ist.
   */
  aufstellung?: true;
  bruttobetragCent: number | null;
  nettobetragCent: number | null;
  /** Steuersatz in Hundertsteln Prozent: 19 % stehen als 1900. */
  ustSatzHundertstel: number | null;
  positionen: GeprueftePosition[];
  /**
   * Die Zwischensummen des Blattes in Cent, in seiner Reihenfolge (ADR 0319).
   * Fehlt, wenn keine gelesen ist oder die Lesung aelter ist.
   */
  zwischensummen?: GepruefteZwischensumme[];
  /**
   * Worauf sich die Zeilenbetraege summieren.
   *
   * Die meisten deutschen Rechnungen weisen die Zeilen netto aus und schlagen
   * die Steuer am Ende auf; manche, vor allem an Verbraucher, weisen sie brutto
   * aus. Beides ist ueblich, und welches vorliegt, entscheidet, worauf die
   * Umlage spaeter aufsetzt. Deshalb wird es festgehalten und nicht geraten.
   */
  positionsbasis: 'netto' | 'brutto' | 'unklar';
  /**
   * Die Lohnkosten der ganzen Rechnung in Cent, wenn das Blatt sie als einen
   * Betrag nennt (ADR 0379). Fehlt sonst, und wie bei der Zeile auch, wenn er
   * ueber dem Rechnungsbetrag oder unter null laege.
   */
  lohnkostenGesamtCent?: number;
  /**
   * Die Umsatzsteuer je Satz, wie sie gedruckt ist: Bemessungsgrundlage und
   * Steuerbetrag in Cent (#1639, Nachpruefung vom 2026-11-14). Fehlt, wenn die
   * Tabelle nicht gelesen ist, und an Lesungen von vorher.
   */
  steuerJeSatz?: Array<{ bemessungCent: number | null; steuerCent: number | null }>;
  /** BT-113: was auf diese Rechnung schon gezahlt ist, die Summe der Abzuege (ADR 0400). */
  bereitsGezahltCent: number | null;
  /**
   * BT-115: was noch zu ueberweisen ist. Gelesen, wenn das Blatt ihn eigens
   * ausweist, sonst seit ADR 0400 gebildet: Rechnungsbetrag minus Abzuege
   * (`zahlbetragGebildet`).
   */
  zahlbetragCent: number | null;
  /**
   * Gesetzt, wenn der Zahlbetrag nicht auf dem Blatt stand, sondern hier aus
   * Rechnungsbetrag und Abzuegen gebildet ist (ADR 0400). Fehlt sonst. Gegen
   * einen gebildeten Zahlbetrag prueft die Kette nichts.
   */
  zahlbetragGebildet?: true;
  /**
   * Seit ADR 0475, je nur, wenn etwas dasteht: die gekennzeichnete
   * Ueberschrift, das Gewerk im Briefkopf, die Wohnung der ganzen Rechnung
   * und der Zahlvermerk mit Betrag in Cent und Datum.
   */
  ueberschrift?: Blatttext;
  /** Seit ADR 0484: der Betreff mit dem Satz zur Leistung, getrennt von Ueberschrift und Gewerk. */
  betreff?: Blatttext;
  /**
   * Seit ADR 0492, Punkt 4: der Leistungszeitraum des ganzen Dokuments aus dem
   * Kopf, beide Enden als Kalenderdatum und `von` nicht nach `bis`. Fehlt sonst.
   */
  leistungszeitraum?: { von: string; bis: string; fundstelle: string | null };
  gewerkBriefkopf?: Blatttext;
  wohnung?: Blatttext;
  gezahlt?: { betragCent: number; datum: string | null; fundstelle: string | null };
  /** Alles, was aufgefallen ist. Das ist das eigentliche Ergebnis. */
  befunde: Befund[];
  /**
   * Zusammenfassung der Befunde als Zahl von 0 bis 1, zwei Nachkommastellen.
   * Fuer beleg.ocr_konfidenz. Siehe konfidenzAus() zur Bildung.
   */
  konfidenz: number;
};

// --- Hilfen ------------------------------------------------------------------

const DATUM = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Echtes Kalenderdatum in der Form JJJJ-MM-TT, ohne den 31. Februar. */
export function istDatum(wert: string | null): boolean {
  if (!wert) return false;
  const treffer = DATUM.exec(wert);
  if (!treffer) return false;
  const [, j, m, t] = treffer;
  const d = new Date(`${j}-${m}-${t}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  // Der 2025-02-31 wuerde sonst still zum 3. Maerz. Der Rueckweg deckt das auf.
  return d.toISOString().slice(0, 10) === `${j}-${m}-${t}`;
}

/**
 * Ob an dieser Stelle nichts steht.
 *
 * Seit dem 2026-09-04 zaehlt auch als leer, was nur aus der Beschriftung
 * besteht oder aus einem Platzhalter: "Objekt:" ohne Wert, "keine Angabe",
 * "null". Vorher galt das als gefuellt — ein Treffer ohne Inhalt, den das
 * System fuer Erfolg hielt. Siehe nurBeschriftung() in feldverzeichnis.ts.
 */
/**
 * Leer im woertlichen Sinn, fuer Abschnitt und Zwischensumme (ADR 0319):
 * „Zwischensumme“ ist dort eine Beschriftung, die bleiben soll, und
 * `nurBeschriftung` in `leer()` naehme sie weg.
 */
function ohneText(wert: string | null | undefined): boolean {
  return wert === null || wert === undefined || wert.trim() === '';
}

function leer(wert: string | null | undefined): boolean {
  if (wert === null || wert === undefined || wert.trim() === '') return true;
  return nurBeschriftung(wert);
}

/**
 * Welche Felder des Verzeichnisses die Rohfassung tatsaechlich traegt.
 *
 * Gefragt ist nicht, ob ein Schluessel da ist, sondern ob ein Wert darin steht.
 * Ein Betrag zaehlt nur, wenn er sich in ganze Cent umrechnen laesst: "keine
 * Angabe" im Betragsfeld ist kein Betrag.
 */
function vorhandeneFelder(roh: RohBeleg): Set<string> {
  const da = new Set<string>();
  const text = (feld: string, wert: string | null | undefined) => {
    if (!leer(wert)) da.add(feld);
  };
  const geld = (feld: string, wert: string | null | undefined) => {
    if (betragVomBlattZuCent(wert) !== null) da.add(feld);
  };

  text('lieferant', roh.lieferant);
  text('empfaenger', roh.empfaenger);
  text('rechnungsnummer', roh.rechnungsnummer);
  text('kassenzeichen', roh.kassenzeichen);
  if (istDatum(roh.rechnungsdatum)) da.add('rechnungsdatum');
  geld('bruttobetrag', roh.bruttobetrag);
  geld('nettobetrag', roh.nettobetrag);
  if (bereitsGezahltAus(roh.bereits_gezahlt).cent !== null) da.add('bereits_gezahlt');
  geld('zahlbetrag', roh.zahlbetrag);
  geld('skonto_betrag', roh.skonto_betrag);

  const positionen = roh.positionen ?? [];
  if (positionen.some((p) => betragVomBlattZuCent(p.betrag) !== null)) da.add('positionen');
  if (positionen.some((p) => istDatum(p.leistungszeitraum_von) || istDatum(p.leistungszeitraum_bis))) {
    da.add('leistungszeitraum');
  }
  if ((roh.steueraufteilung ?? []).length > 0) da.add('steueraufteilung');
  else if (!leer(roh.ust_satz)) da.add('steueraufteilung');

  return da;
}

// --- Was schon gezahlt ist, ADR 0400 -----------------------------------------

/**
 * Die Summe der Abzuege einer Rechnung in Cent, aus beiden Formen der Lesung.
 * Rein. ADR 0400, Issue #1179 Punkt 1.
 *
 * - Die Liste (seit ADR 0400): je Abzug ein Betrag; die Summe bildet diese
 *   Funktion, nur durch Addition ganzer Cent. Ein Eintrag ohne Betrag zaehlt
 *   nicht; einer, dessen Betrag dasteht, aber keine Zahl ist, macht die Summe
 *   unbekannt (`lesbar: false`). Abgezogen wird ohne Vorzeichen, wie der
 *   Fragebogen es verlangt; ein Minus vom Blatt wird nicht doppelt gezaehlt.
 * - Der einzelne Wert aelterer Lesungen, wie er ist.
 *
 * `cent` ist null, wenn nichts abgezogen wird oder die Summe nicht lesbar ist;
 * `lesbar` unterscheidet die beiden. `anzahl` zaehlt die Abzuege mit Betrag.
 */
export function bereitsGezahltAus(wert: RohBeleg['bereits_gezahlt']): Einzelsumme {
  if (wert === null || wert === undefined) return { cent: null, lesbar: true, anzahl: 0, stellen: [] };
  if (typeof wert === 'string') {
    if (wert.trim() === '') return { cent: null, lesbar: true, anzahl: 0, stellen: [] };
    const cent = betragVomBlattZuCent(wert);
    return cent === null ? { cent: null, lesbar: false, anzahl: 0, stellen: [] } : { cent: Math.abs(cent), lesbar: true, anzahl: 1, stellen: [] };
  }
  return summeDerEinzelbetraege(wert);
}

/**
 * Eine Summe einzeln gelesener Betraege. Siehe `summeDerEinzelbetraege`.
 * `stellen`: die Nummern (ab 1) der Eintraege der Liste, die einen Betrag
 * tragen, wie die Schluessel der Verankerung sie zaehlen.
 */
export type Einzelsumme = { cent: number | null; lesbar: boolean; anzahl: number; stellen: number[] };

/**
 * Die Summe einzeln gelesener Betraege in Cent, ohne Vorzeichen. Rein.
 * ADR 0400: das Modell liest ab, was einzeln dasteht, die Summe bildet der
 * Code, nur durch Addition ganzer Cent. Ein Eintrag ohne Betrag zaehlt nicht;
 * einer, dessen Betrag dasteht, aber keine Zahl ist, macht die Summe
 * unbekannt (`lesbar: false`). Keine Liste ist wie eine leere.
 */
export function summeDerEinzelbetraege(wert: readonly (RohEinzelbetrag | null)[] | null | undefined): Einzelsumme {
  const unlesbar: Einzelsumme = { cent: null, lesbar: false, anzahl: 0, stellen: [] };
  if (!Array.isArray(wert)) return { cent: null, lesbar: true, anzahl: 0, stellen: [] };
  let summe = 0;
  const stellen: number[] = [];
  for (const [i, eintrag] of wert.entries()) {
    const roh: unknown = eintrag && typeof eintrag === 'object' ? eintrag.betrag : null;
    if (roh === null || roh === undefined) continue;
    if (typeof roh !== 'string') return unlesbar;
    if (roh.trim() === '') continue;
    const cent = betragVomBlattZuCent(roh);
    if (cent === null) return unlesbar;
    summe += Math.abs(cent);
    stellen.push(i + 1);
  }
  return stellen.length === 0
    ? { cent: null, lesbar: true, anzahl: 0, stellen: [] }
    : { cent: summe, lesbar: true, anzahl: stellen.length, stellen };
}

// --- Das Kassenzeichen, ADR 0314 ---------------------------------------------

/**
 * Das Kassenzeichen gehoert nur an einen Gebuehrenbescheid.
 *
 * Das Feld fragt der Fragebogen bei jedem Blatt mit ab, und die Beschreibung
 * sagt, es bleibe ausserhalb eines Bescheids leer. Darauf allein verlaesst
 * sich diese Funktion nicht: legt das Modell die Rechnungsnummer einer
 * gewoehnlichen Rechnung dort ab, fiele die Doppelpruefung still weg, denn das
 * Kassenzeichen zaehlt fuer sie nie (Lasse am 2026-10-07: "die nummer kann
 * sonst leicht verwechselt werden").
 *
 * Deshalb, bei jeder Art ausser `gebuehrenbescheid`:
 * - ist die Rechnungsnummer leer, wird das Kassenzeichen zur Rechnungsnummer,
 *   mit seiner Fundstelle. Im Zweifel zaehlt die Nummer.
 * - steht schon eine Rechnungsnummer da, gilt sie, und das Kassenzeichen
 *   entfaellt.
 *
 * Am Bescheid bleibt alles, wie es gelesen ist. Dass dort keine Nummer fuer
 * das Doppel zaehlt, auch keine im Feld der Rechnungsnummer, sagt die Regel
 * selbst (`doppelverdacht` in lib/doppelerfassung.ts), nach der geltenden Art.
 *
 * Rein und idempotent; gibt eine neue Rohfassung zurueck oder dieselbe, wenn
 * nichts zu tun war.
 */
export function ordneKassenzeichenEin(roh: RohBeleg): RohBeleg {
  if (roh.dokumentart === 'gebuehrenbescheid') return roh;
  if (leer(roh.kassenzeichen) && leer(roh.kassenzeichen_fundstelle)) return roh;
  const ohne: RohBeleg = { ...roh, kassenzeichen: null, kassenzeichen_fundstelle: null };
  if (leer(roh.kassenzeichen) || !leer(roh.rechnungsnummer)) return ohne;
  return {
    ...ohne,
    rechnungsnummer: roh.kassenzeichen as string,
    rechnungsnummer_fundstelle: roh.kassenzeichen_fundstelle ?? null,
  };
}

// --- Der Leistungszeitraum des ganzen Dokuments, ADR 0492 -------------------

/**
 * Der Zeitraum aus dem Kopf als Feld, oder keiner: nur mit zwei
 * Kalenderdaten, und der Anfang nicht nach dem Ende (JJJJ-MM-TT vergleicht
 * sich als Zeichenkette in der Reihenfolge der Tage).
 */
function kopfzeitraum(roh: RohBeleg): { leistungszeitraum?: { von: string; bis: string; fundstelle: string | null } } {
  const von = roh.leistungszeitraum_von ?? null;
  const bis = roh.leistungszeitraum_bis ?? null;
  if (!istDatum(von) || !istDatum(bis) || (von as string) > (bis as string)) return {};
  return {
    leistungszeitraum: {
      von: von as string, bis: bis as string,
      fundstelle: ohneText(roh.leistungszeitraum_fundstelle) ? null : (roh.leistungszeitraum_fundstelle ?? null),
    },
  };
}

// --- Ueberschrift, Wohnung und Zahlvermerk, ADR 0475 ------------------------

/** Ein Text vom Blatt als Feld, oder gar keins. */
function blatttext<K extends string>(name: K, wert: string | null | undefined, fundstelle: string | null | undefined): { [k in K]?: Blatttext } {
  if (ohneText(wert)) return {};
  return { [name]: { wortlaut: (wert as string).trim(), fundstelle: ohneText(fundstelle) ? null : (fundstelle ?? null) } } as { [k in K]?: Blatttext };
}

/**
 * Der Zahlvermerk als Feld (#1602, ADR 0475), oder keiner. Nur ein lesbarer
 * Betrag ueber null und hoechstens der Rechnungsbetrag: gezahlt wird nach
 * Skonto weniger, nie mehr. Das Datum nur, wenn es ein Kalenderdatum ist.
 */
function gezahltFeld(roh: RohBeleg, bruttobetragCent: number | null): { gezahlt?: { betragCent: number; datum: string | null; fundstelle: string | null } } {
  const cent = betragVomBlattZuCent(roh.gezahlt_betrag ?? null);
  if (cent === null || cent <= 0 || (bruttobetragCent !== null && cent > bruttobetragCent)) return {};
  return {
    gezahlt: {
      betragCent: cent,
      datum: istDatum(roh.gezahlt_datum ?? null) ? (roh.gezahlt_datum as string) : null,
      fundstelle: ohneText(roh.gezahlt_fundstelle) ? null : (roh.gezahlt_fundstelle ?? null),
    },
  };
}

// --- Rabatt und Nachlass, ADR 0402 -------------------------------------------

/** Ein Satz in Hundertsteln als Text mit Komma: 500 wird "5", 250 "2,5". Nur fuer Befundtexte. */
function prozentText(hundertstel: number): string {
  const ganz = Math.floor(hundertstel / 100);
  const rest = hundertstel % 100;
  return rest === 0 ? String(ganz) : `${ganz},${String(rest).padStart(2, '0').replace(/0$/, '')}`;
}

/**
 * Ordnet jeder Nachlasszeile die Zeilen zu, die sie mindert, und bildet den
 * Betrag, wo nur ein Prozentsatz dasteht. Aendert `positionen` an Ort und
 * Stelle und gibt die Nummern (ab 0) der Zeilen zurueck, deren Betrag
 * gerechnet ist. ADR 0402, Issue #1092.
 *
 * - Gemindert werden die Zeilen darueber bis zum vorigen Nachlass. Eine
 *   Nachlasszeile ganz oben mindert keine Zeile; ihr Betrag steht mit Minus
 *   da, gerechnet wird an ihr nichts.
 * - Ein Nachlass mindert: ein Betrag, der ohne Minus gelesen ist, bekommt
 *   eines.
 * - Steht kein Betrag, aber ein Satz da, ist der Betrag minus `anteil(Summe
 *   der geminderten Zeilen, Satz, 10000)`, abgeschnitten (Regel 1, ADR 0025).
 *   Nur, wenn jede geminderte Zeile einen Betrag hat und die Summe nicht
 *   negativ ist; sonst bleibt er leer, und die Zeile hat keinen Betrag.
 */
function nachlaesseEinordnen(roh: readonly RohPosition[], positionen: GeprueftePosition[]): number[] {
  const gerechnet: number[] = [];
  let ab = 0;
  roh.forEach((r, i) => {
    if (r?.ist_nachlass !== true) return;
    // Eine Rabattspalte neben einem gewoehnlichen Betrag ist kein Nachlass
    // (#1602, ADR 0475): der Betrag steht dort schon nach Rabatt.
    if (!istEigeneNachlasszeile(r.bezeichnung) && (betragVomBlattZuCent(r.betrag) ?? 0) > 0) return;
    const auf: number[] = [];
    for (let j = ab; j < i; j += 1) if (positionen[j].nachlass === undefined) auf.push(j);
    ab = i + 1;
    const satz = leer(r.nachlass_satz) ? null : euroZuCent(String(r.nachlass_satz).replace(/\s*%\s*$/, ''));
    const satzHundertstel = satz !== null && satz > 0 && satz <= 10_000 ? satz : null;
    const p = positionen[i];
    let ausSatz = false;
    if (p.betragCent !== null) {
      p.betragCent = -Math.abs(p.betragCent);
    } else if (satzHundertstel !== null && auf.length > 0 && auf.every((j) => positionen[j].betragCent !== null)) {
      const grundlage = auf.reduce((s, j) => s + (positionen[j].betragCent as number), 0);
      if (grundlage >= 0) {
        p.betragCent = -anteil(grundlage, satzHundertstel, 10_000);
        ausSatz = true;
        gerechnet.push(i);
      }
    }
    p.nachlass = { auf, satzHundertstel, gerechnet: ausSatz };
  });
  return gerechnet;
}

// --- Die Pruefung ------------------------------------------------------------

/**
 * Prueft eine Rohfassung nach und gibt zurueck, was davon traegt.
 *
 * Wirft nie. Ein Beleg, aus dem nichts zu holen ist, kommt mit Befunden und
 * Konfidenz null zurueck, nicht als Ausnahme: der Nutzer soll sehen, was das
 * Modell gelesen hat, gerade wenn es wenig war.
 */
/** Die Umsatzsteuerzeilen der Tabelle in Cent, oder nichts (`steuerJeSatz`). */
function steuerJeSatzFeld(roh: RohBeleg): Pick<GepruefterBeleg, 'steuerJeSatz'> {
  const ust = (roh.steueraufteilung ?? []).filter((z) => z && (z.art === 'umsatzsteuer' || z.art === 'unbekannt'));
  if (ust.length === 0) return {};
  return {
    steuerJeSatz: ust.map((z) => ({
      bemessungCent: betragVomBlattZuCent(z.bemessungsgrundlage ?? null),
      steuerCent: betragVomBlattZuCent(z.steuerbetrag ?? null),
    })),
  };
}

export function pruefe(gelesen: RohBeleg): GepruefterBeleg {
  // Wer pruefe() mit einer aelteren oder einer nicht eingeordneten Rohfassung
  // aufruft, bekommt dasselbe Ergebnis wie der Lesepfad (ADR 0314).
  const roh = ordneKassenzeichenEin(gelesen);
  const befunde: Befund[] = [];
  // Jede Pruefung zaehlt einmal. bestanden/gesamt ergibt spaeter die Konfidenz.
  let gesamt = 0;
  let bestanden = 0;
  const pruefung = (ok: boolean, feld: string, gewicht: Gewicht, art: Befundart, text: string) => {
    gesamt += 1;
    if (ok) bestanden += 1;
    else befunde.push({ feld, gewicht, art, herkunft: HERKUNFT[art], text });
    return ok;
  };

  const dokumentart = roh.dokumentart ?? 'unbekannt';
  const vollstaendigkeit = pruefeVollstaendigkeit(roh.dokumentart, vorhandeneFelder(roh));

  // Zuerst die Dokumentart, nicht die Zahlen. Traegt das Blatt keine Kosten,
  // wird nichts weiter gerechnet und nichts weiter behauptet.
  //
  // Bis ADR 0056 stand hier ein einzelner Wert: "ist die Dokumentart nicht
  // rechnung". Das trifft die Wirklichkeit nicht — eine Abschlagsrechnung, ein
  // Gebuehrenbescheid, ein Versicherungsbeitrag und eine Mahnung tragen
  // genauso Kosten. Geprueft wird deshalb die Kategorie und nicht der Name.
  //
  // Arten mit eigenem Ausgabeschema fallen hier ebenfalls heraus, auch wenn sie
  // Kosten tragen: die Messdienstabrechnung (ADR 0056) und der Mietvertrag
  // (ADR 0072). Sie werden in einem zweiten Durchgang gelesen und von
  // pruefeMessdienst() beziehungsweise pruefeMietvertrag() geprueft. Ein
  // Rechnungsschema fasst sie nicht.
  //
  // Bis zum 2026-09-09 stand hier der Name der Messdienstabrechnung. Das
  // Kennzeichen im Verzeichnis ist die Liste, dieser Code fragt sie nur ab.
  if (vollstaendigkeit.kategorie !== 'traegt_kosten' || hatEigenesSchema(roh.dokumentart)) {
    return ohneRechnung(dokumentart, vollstaendigkeit);
  }

  // Die Betraege durch `betragVomBlattZuCent`: ein "EUR" hinter der Zahl ist
  // die Schreibweise des Blattes und kein Lesefehler (Issue #586). Der
  // Steuersatz bleibt bei euroZuCent, er ist kein Geld.
  const bruttobetragCent = betragVomBlattZuCent(roh.bruttobetrag);
  const nettobetragCent = betragVomBlattZuCent(roh.nettobetrag);
  // Der Steuersatz laeuft durch dieselbe Umwandlung wie Geld: beide fuehren
  // zwei Nachkommastellen und duerfen nicht ueber Fliesskomma laufen. 19 %
  // stehen danach als 1900, 8,5 % als 850.
  const ustSatzHundertstel = euroZuCent(roh.ust_satz ?? '');
  const gezahlt = bereitsGezahltAus(roh.bereits_gezahlt);
  const bereitsGezahltCent = gezahlt.cent;
  const gelesenerZahlbetragCent = betragVomBlattZuCent(roh.zahlbetrag);

  const rohPositionen = roh.positionen ?? [];
  const positionen: GeprueftePosition[] = rohPositionen.map((p) => ({
    bezeichnung: leer(p.bezeichnung) ? null : p.bezeichnung,
    betragCent: betragVomBlattZuCent(p.betrag),
    von: leer(p.leistungszeitraum_von) ? null : p.leistungszeitraum_von,
    bis: leer(p.leistungszeitraum_bis) ? null : p.leistungszeitraum_bis,
    fundstelle: leer(p.fundstelle) ? null : p.fundstelle,
    // Nur, wo das Blatt einen Abschnitt hat (ADR 0319): eine Zeile ohne
    // bleibt in der Form, die sie vorher hatte.
    ...(ohneText(p.abschnitt) ? {} : {
      abschnitt: {
        wortlaut: (p.abschnitt as string).trim(),
        fundstelle: ohneText(p.abschnitt_fundstelle) ? null : (p.abschnitt_fundstelle ?? null),
        umlegbar: typeof p.abschnitt_umlegbar === 'boolean' ? p.abschnitt_umlegbar : null,
      },
    }),
    ...(ohneText(p.wohnung) ? {} : {
      wohnung: { wortlaut: (p.wohnung as string).trim(), fundstelle: ohneText(p.wohnung_fundstelle) ? null : (p.wohnung_fundstelle ?? null) },
    }),
    ...(p.zeilenart === 'material' ? { material: true as const } : {}),
    ...bausteineFeld(p.bausteine),
  }));
  // Rabatt und Nachlass als eigene Zeile mit Minus (ADR 0402). Steht nur der
  // Satz da, bildet ihn hier der Kern: abgeschnitten ueber `anteil`, nie vom
  // Modell (Regel 3). Er bleibt ein Vorschlag mit eigenem leichtem Befund.
  const gerechneteNachlaesse = nachlaesseEinordnen(rohPositionen, positionen);

  // Zeilen, die keine Position werden (ADR 0475, lib/beleg/zeilen.ts): 0,00,
  // Kulanz, ein Hinweissatz mit dem Betrag der Folgezeile, Zahlungen und
  // Steuerzeilen. Sie bleiben in der Lesung, zaehlen aber in keiner Summe.
  const steuerkopf = (roh.steueraufteilung ?? []).map((z) => ({
    bemessungCent: betragVomBlattZuCent(z.bemessungsgrundlage), steuerCent: betragVomBlattZuCent(z.steuerbetrag),
  }));
  wegfallendeZeilen(
    positionen.map((p, i) => ({ ...p, zeilenart: rohPositionen[i]?.zeilenart ?? null })),
    { dokumentart: roh.dokumentart, bruttobetragCent, nettobetragCent, steuer: steuerkopf },
  ).forEach((g, i) => { if (g !== null) positionen[i].wegfall = g; });
  const geltende = positionen.filter((p) => p.wegfall === undefined);

  // Die Zwischensummen in Cent (ADR 0319). Eine ohne lesbaren Betrag faellt
  // heraus: sie kann nichts pruefen, und gegen eine falsche Zahl zu pruefen
  // waere schlimmer als nicht zu pruefen.
  const zwischensummen: GepruefteZwischensumme[] = [];
  for (const z of Array.isArray(roh.zwischensummen) ? roh.zwischensummen : []) {
    const betragCent = z ? betragVomBlattZuCent(z.betrag ?? null) : null;
    if (z === null || betragCent === null) continue;
    zwischensummen.push({
      bezeichnung: ohneText(z.bezeichnung) ? null : z.bezeichnung,
      betragCent,
      fundstelle: ohneText(z.fundstelle) ? null : z.fundstelle,
      abschnitt: ohneText(z.abschnitt) ? null : (z.abschnitt as string).trim(),
      nummer: (roh.zwischensummen as RohZwischensumme[]).indexOf(z) + 1,
    });
  }

  // --- schwer: ohne das ist der Beleg nicht verwendbar -----------------------

  pruefung(
    bruttobetragCent !== null,
    'bruttobetrag',
    'schwer',
    'rechnung_betrag_unlesbar',
    leer(roh.bruttobetrag)
      ? 'Kein Gesamtbetrag gelesen.'
      : `Der Gesamtbetrag "${roh.bruttobetrag}" ist keine lesbare Zahl.`,
  );

  pruefung(
    positionen.length > 0,
    'positionen',
    'schwer',
    'rechnung_keine_zeilen',
    'Keine einzige Kostenzeile gelesen. Eine Rechnung ohne Zeilen lässt sich nicht umlegen.',
  );

  positionen.forEach((p, i) => {
    if (p.wegfall !== undefined) return;
    pruefung(
      p.betragCent !== null,
      `position.${i + 1}.betrag`,
      'schwer',
      'rechnung_zeile_betrag_unlesbar',
      leer(rohPositionen[i].betrag)
        ? `Zeile ${i + 1} ("${p.bezeichnung ?? 'ohne Bezeichnung'}") hat keinen Betrag.`
        : `Der Betrag "${rohPositionen[i].betrag}" in Zeile ${i + 1} ist keine lesbare Zahl.`,
    );
  });

  // Die wichtigste Pruefung ueberhaupt. Sie faengt die verwechselte Ziffer, die
  // sonst niemandem auffaellt, und sie braucht keine Sollwerte: sie funktioniert
  // an jedem Beleg, auch an einem, den nie jemand von Hand nachgerechnet hat.
  //
  // Nur reine Addition ganzer Cent, keine Division. lib/abrechnung/geld.ts wird
  // dafuer nach Regel 1 erst beim Teilen gebraucht.
  //
  // Geprueft wird gegen Netto UND Brutto, nicht nur gegen Brutto. Die meisten
  // deutschen Rechnungen weisen die Zeilen netto aus und schlagen die Steuer am
  // Ende auf; die Zeilensumme ist dann der Nettobetrag und nicht der
  // Rechnungsbetrag. Eine Pruefung nur gegen Brutto haette bei ihnen allen
  // angeschlagen.
  //
  // Aufgefallen ist das beim Lauf gegen die offiziellen Musterdateien des
  // Standards: 208 von 247 gingen nicht auf, und zwar samt und sonders um genau
  // die Umsatzsteuer. Die selbst gebauten Beispiele hatten den Fall nicht.
  let basis: 'netto' | 'brutto' | 'unklar' = 'unklar';
  const alleBetraegeDa = geltende.length > 0 && geltende.every((p) => p.betragCent !== null);
  if (alleBetraegeDa && (bruttobetragCent !== null || nettobetragCent !== null)) {
    const summe = geltende.reduce((s, p) => s + (p.betragCent as number), 0);
    // Ein gerechneter Rabatt ist abgeschnitten; die Rechnung rundet ihn
    // vielleicht kaufmaennisch. Je gerechnetem Rabatt ein Cent Spielraum
    // (ADR 0402, Folgen). Ohne einen gerechneten keiner.
    const spiel = gerechneteNachlaesse.length;
    const gleich = (a: number, b: number) => Math.abs(a - b) <= spiel;
    // Die gedruckte Umsatzsteuer, wenn jede Steuerzeile einen lesbaren Betrag
    // traegt: Zeilen plus Steuer ist dann der Rechnungsbetrag, auch wenn der
    // Nettobetrag nicht dasteht (ADR 0402, Punkt 3).
    const ust = (roh.steueraufteilung ?? []).filter((z) => z.art === 'umsatzsteuer' || z.art === 'unbekannt');
    const ustBetraege = ust.map((z) => betragVomBlattZuCent(z.steuerbetrag));
    const gedruckteSteuer = ust.length > 0 && ustBetraege.every((c) => c !== null)
      ? (ustBetraege as number[]).reduce((a, c) => a + Math.abs(c), 0) : null;
    // Brutto zuerst: weist eine Rechnung beides gleich aus, weil sie keine
    // Steuer enthaelt, ist der Rechnungsbetrag die zutreffendere Auskunft.
    let ziel: number | null = null;
    if (bruttobetragCent !== null && gleich(summe, bruttobetragCent)) {
      basis = 'brutto'; ziel = bruttobetragCent;
    } else if (nettobetragCent !== null && gleich(summe, nettobetragCent)) {
      basis = 'netto'; ziel = nettobetragCent;
    } else if (bruttobetragCent !== null && gedruckteSteuer !== null && gedruckteSteuer > 0
      && gleich(summe + gedruckteSteuer, bruttobetragCent)) {
      basis = 'netto'; ziel = bruttobetragCent - gedruckteSteuer;
    }
    // Geht die Kette nur im Spielraum auf, hat das Blatt den Rabatt anders
    // gerundet. Dann traegt der letzte gerechnete Rabatt den Cent, damit die
    // Zeilen genau aufgehen und die Uebernahme nicht an einem Cent haengt; er
    // ist ein Vorschlag mit "pruefen" (ADR 0402, Punkt 4).
    if (ziel !== null && ziel !== summe && spiel > 0) {
      const letzter = positionen[gerechneteNachlaesse[spiel - 1]];
      letzter.betragCent = (letzter.betragCent as number) + (ziel - summe);
    }

    const genannt = [
      bruttobetragCent !== null ? `der Rechnungsbetrag ist ${inEuro(bruttobetragCent)}` : null,
      nettobetragCent !== null ? `der Nettobetrag ${inEuro(nettobetragCent)}` : null,
    ].filter((s): s is string => s !== null);

    pruefung(
      basis !== 'unklar',
      'positionen.summe',
      'schwer',
      'rechnung_zeilensumme',
      `Die Zeilen ergeben zusammen ${inEuro(summe)}, ${genannt.join(' und ')}. ` +
        'Die Zeilensumme passt zu keinem von beiden.',
    );
  }

  // Der Befund zu jedem gerechneten Rabatt, nach der Zeilensumme: dort kann
  // er noch einen Cent bekommen haben.
  for (const i of gerechneteNachlaesse) {
    const p = positionen[i];
    pruefung(
      false,
      `position.${i + 1}.betrag`,
      'leicht',
      'rechnung_nachlass_gerechnet',
      `Der Rabatt von ${prozentText(p.nachlass?.satzHundertstel ?? 0)} % steht ohne Betrag auf dem Dokument. `
        + `Gerechnet sind ${inEuro(p.betragCent as number)}.`,
    );
  }

  // Die Hausgeldabrechnung: je Zeile Gesamt mal eigene Menge durch
  // Gesamtmenge, gegen den gelesenen Anteil (ADR 0242). Nur bei dieser Art:
  // auf einer Handwerkerrechnung mit Menge, Einzelpreis und Gesamt hiesse
  // dieselbe Probe etwas anderes und schluege grundlos an. Eine Zeile ohne
  // Mengen -- "Heizkosten extern" -- bleibt ohne Befund.
  if (roh.dokumentart === 'hausgeldabrechnung') {
    rohPositionen.forEach((z, i) => {
      const probe = pruefeAnteil(z);
      if (probe.art === 'nicht_pruefbar') return;
      const name = `"${positionen[i].bezeichnung ?? `Zeile ${i + 1}`}"`;
      if (probe.art === 'gesamt_statt_anteil') {
        pruefung(false, `position.${i + 1}.betrag`, 'schwer', 'hausgeld_gesamt_statt_anteil',
          `Bei ${name} ist als Ihr Anteil ${inEuro(probe.gesamtCent)} gelesen, das ist der Betrag des ganzen Objekts. ` +
            `Ihr Anteil laut Dokument ist ${inEuro(probe.erwartetCent)}.`);
        return;
      }
      pruefung(
        probe.art === 'stimmt',
        `position.${i + 1}.betrag`,
        'schwer',
        'hausgeld_anteil_weicht_ab',
        probe.art === 'weicht_ab'
          ? `Bei ${name} passt Ihr Anteil ${inEuro(probe.anteilCent)} nicht zu Gesamtbetrag und Mengen der Zeile; ` +
            `nachgerechnet sind es ${inEuro(probe.erwartetCent)}.`
          : '',
      );
    });
  }

  // Die Betragskette nach EN 16931: BT-112 minus BT-113 ergibt BT-115.
  //
  // Das ist die Probe fuer den Fall, den keine Zeilensumme faengt. Auf einem
  // Schmutzwasserbeleg stehen 368,36 Kosten und 38,36 Zahlbetrag nach
  // Vorauszahlung nebeneinander; beide Zahlen sind fuer sich stimmig, und wer
  // die falsche greift, verliert Faktor zehn. Stehen alle drei da, muss die
  // Kette aufgehen.
  //
  // Seit ADR 0400 nur, wenn das Blatt einen eigenen Zahlbetrag ausweist. Bis
  // dahin verlangte der Fragebogen, dass die Kette aufgeht, und das Modell
  // konnte die drei Zahlen passend machen: dann bestand die Probe, weil das
  // Modell gerechnet hatte, nicht weil das Blatt stimmte (Issue #1179).
  // Steht keiner da, bildet ihn der Code, und gegen sich selbst prueft er
  // nichts.
  //
  // Nur Subtraktion ganzer Cent, keine Division.
  // Steht ein Abzug da, der keine Zahl ist, ist die Kette nicht zu pruefen:
  // sie naehme ihn als null und meldete die falsche Zahl.
  if (bruttobetragCent !== null && gelesenerZahlbetragCent !== null && gezahlt.lesbar) {
    const abgezogen = bereitsGezahltCent ?? 0;
    pruefung(
      bruttobetragCent - abgezogen === gelesenerZahlbetragCent,
      'zahlbetrag',
      'schwer',
      'rechnung_zahlbetrag',
      `Rechnungsbetrag ${inEuro(bruttobetragCent)} minus bereits gezahlt ${inEuro(abgezogen)} ` +
        `ergibt ${inEuro(bruttobetragCent - abgezogen)}, als Zahlbetrag steht aber ` +
        `${inEuro(gelesenerZahlbetragCent)} da. Eine der drei Zahlen ist falsch gelesen.`,
    );
  }
  // Der Zahlbetrag, den das Blatt nicht eigens ausweist: Rechnungsbetrag minus
  // Abzuege. Nicht, wenn ein Abzug dasteht, aber keine Zahl ist; dann ist die
  // Summe unbekannt, und ein gebildeter Betrag waere falsch.
  const zahlbetragGebildet = gelesenerZahlbetragCent === null && bruttobetragCent !== null && gezahlt.lesbar;
  const zahlbetragCent = zahlbetragGebildet ? bruttobetragCent - (bereitsGezahltCent ?? 0) : gelesenerZahlbetragCent;

  // Der Skontobetrag ist bedingt und darf nie der Rechnungsbetrag sein. Steht
  // er hoeher als dieser, sind die beiden vertauscht: auf einer Rechnung ueber
  // 1.523,15 stehen 1.477,46 nach Skonto, und genau diese Verwechslung ist im
  // eigenen Bestand vorgekommen.
  const skontoCent = betragVomBlattZuCent(roh.skonto_betrag);
  if (skontoCent !== null && bruttobetragCent !== null) {
    pruefung(
      skontoCent <= bruttobetragCent,
      'skonto_betrag',
      'schwer',
      'rechnung_skonto_zu_gross',
      `Der Skontobetrag ${inEuro(skontoCent)} ist größer als der Rechnungsbetrag ` +
        `${inEuro(bruttobetragCent)}. Die beiden sind vermutlich vertauscht.`,
    );
  }

  // --- leicht: nachtragbar, ohne das Gelesene fragwuerdig zu machen ----------

  // Die Vollstaendigkeit je Dokumentart. Sie zaehlt als eine Pruefung, nicht
  // als eine je fehlendem Feld: sonst haette eine Art mit vielen Pflichtfeldern
  // allein deswegen eine schlechtere Konfidenz.
  pruefung(
    vollstaendigkeit.ausgang === 'vollstaendig',
    'vollstaendigkeit',
    'leicht',
    'rechnung_blatt_unvollstaendig',
    vollstaendigkeit.text,
  );

  // Steuerprobe, nur wenn Netto und Satz gelesen wurden. Ausgewiesen ist die
  // Steuer als Unterschied zwischen Brutto und Netto; erwartet wird sie ueber
  // anteil() aus lib/abrechnung/geld.ts, weil hier geteilt wird (Regel 1).
  //
  // Zwei Cent Spielraum: anteil() schneidet immer ab, eine Rechnung rundet
  // kaufmaennisch, und viele Rechnungen runden ausserdem je Zeile statt einmal
  // am Ende. Ein groesserer Unterschied ist ein Befund, ein kleinerer die
  // uebliche Unschaerfe.
  //
  // Kategorienabhaengig seit ADR 0056. Vier Steuerregime kommen in einem
  // einzigen Jahrgang vor: 19 % bei Handwerkern, 7 % bei Wasser, 0 % bei
  // Grundsteuer, Abfall und Schmutzwasser, und Versicherungsteuer bei fuenf
  // Belegen. Die alte Probe kannte nur eines davon und haette bei den anderen
  // dreien einen Fehler gemeldet, der keiner ist.
  //
  // Versicherungsteuer wird nicht gegen den Umsatzsteuersatz geprueft, ein
  // Nullsatz und reverse_charge werden uebergangen: dort steht ein Betrag ohne
  // Steuer, und das ist richtig.
  const steuerzeilen = (roh.steueraufteilung ?? []).filter(
    (z) => z.art === 'umsatzsteuer' || z.art === 'unbekannt',
  );

  // Steht nur eine Umsatzsteuerzeile ohne Bemessungsgrundlage da und tragen
  // die Zeilen netto (ADR 0402, Punkt 3), ist die Summe der Zeilen ihre
  // Grundlage. So prueft der Satz die gedruckte Steuer auch dort, wo der
  // Betrag nach Rabatt nicht auf dem Blatt steht.
  const zeilensummeNetto = basis === 'netto' && steuerzeilen.length === 1
    ? geltende.reduce((s, p) => s + (p.betragCent ?? 0), 0) : null;
  if (steuerzeilen.length > 0) {
    steuerzeilen.forEach((zeile, i) => {
      const satz = euroZuCent(zeile.satz ?? '');
      const basis = betragVomBlattZuCent(zeile.bemessungsgrundlage)
        ?? (zeilensummeNetto !== null && zeilensummeNetto >= 0 ? zeilensummeNetto : null);
      const steuer = betragVomBlattZuCent(zeile.steuerbetrag);
      if (satz === null || satz <= 0 || basis === null || steuer === null) return;
      const erwartet = anteil(Math.abs(basis), satz, 10_000);
      pruefung(
        Math.abs(Math.abs(steuer) - erwartet) <= 2,
        `steueraufteilung.${i + 1}`,
        'leicht',
        'rechnung_steueraufteilung',
        `Bei ${satz / 100} % auf ${inEuro(basis)} wären es ${inEuro(erwartet)} Steuer, ` +
          `ausgewiesen sind ${inEuro(steuer)}.`,
      );
    });
  } else if (
    bruttobetragCent !== null && nettobetragCent !== null &&
    ustSatzHundertstel !== null && ustSatzHundertstel > 0
  ) {
    // Rueckfall fuer aeltere abgelegte Antworten ohne Steueraufteilung.
    const ausgewiesen = bruttobetragCent - nettobetragCent;
    const erwartet = anteil(Math.abs(nettobetragCent), ustSatzHundertstel, 10_000);
    pruefung(
      Math.abs(Math.abs(ausgewiesen) - erwartet) <= 2,
      'ust_satz',
      'leicht',
      'rechnung_ust_satz',
      `Brutto minus Netto ergibt ${inEuro(ausgewiesen)} Steuer, bei ` +
        `${ustSatzHundertstel / 100} % wären es ${inEuro(erwartet)}. Netto, Brutto oder Satz passt nicht zusammen.`,
    );
  }

  pruefung(!leer(roh.lieferant), 'lieferant', 'leicht', 'rechnung_kein_lieferant', 'Kein Rechnungssteller gelesen.');
  // Ein Bescheid traegt keine Rechnungsnummer, sondern ein Kassenzeichen
  // (ADR 0314). Gefragt wird nach dem, was auf dem Blatt stehen sollte.
  if (dokumentart === 'gebuehrenbescheid') {
    pruefung(
      !leer(roh.rechnungsnummer) || !leer(roh.kassenzeichen),
      'kassenzeichen', 'leicht', 'rechnung_keine_nummer', 'Kein Kassenzeichen gelesen.',
    );
  } else {
    pruefung(!leer(roh.rechnungsnummer), 'rechnungsnummer', 'leicht', 'rechnung_keine_nummer', 'Keine Rechnungsnummer gelesen.');
  }
  pruefung(
    istDatum(roh.rechnungsdatum),
    'rechnungsdatum',
    'leicht',
    'rechnung_datum_unlesbar',
    leer(roh.rechnungsdatum)
      ? 'Kein Rechnungsdatum gelesen.'
      : `Das Rechnungsdatum "${roh.rechnungsdatum}" ist kein gültiges Datum.`,
  );

  // Der Leistungszeitraum steuert nach docs/schema-README.md die zeitliche
  // Abgrenzung: bei einer Rechnung vom Januar fuer Leistungen aus dem Vorjahr
  // entscheidet er, in welche Abrechnung sie faellt. Geprueft wird hier nur, ob
  // er in sich stimmt. Wohin die Zeile faellt, entscheidet der Rechenkern und
  // niemand sonst (AGENTS.md Regel 3).
  //
  // Der Befund heisst seit dem 2026-10-07 'position.N.zeitraum' und nicht mehr
  // '...leistungszeitraum': so heisst die Fundstelle aus ADR 0306, und
  // Befunde und Verankerung tragen dieselben Schluessel (Issue #793).
  positionen.forEach((p, i) => {
    if (p.wegfall !== undefined) return;
    if (p.von === null && p.bis === null) {
      pruefung(
        false,
        `position.${i + 1}.zeitraum`,
        'leicht',
        'rechnung_zeile_ohne_zeitraum',
        `Zeile ${i + 1} hat keinen Leistungszeitraum. Er entscheidet, in welches Abrechnungsjahr sie fällt, und ist nachzutragen.`,
      );
      return;
    }
    const beideGueltig = istDatum(p.von) && istDatum(p.bis);
    pruefung(
      beideGueltig && (p.von as string) <= (p.bis as string),
      `position.${i + 1}.zeitraum`,
      'leicht',
      'rechnung_zeitraum_verdreht',
      beideGueltig
        ? `In Zeile ${i + 1} liegt das Ende des Leistungszeitraums vor seinem Anfang.`
        : `Der Leistungszeitraum in Zeile ${i + 1} ist unvollständig oder kein gültiges Datum.`,
    );
  });

  // Die Lohnkosten je Zeile (ADR 0379), seit ADR 0475 erst hier: eine Zeile,
  // die netto dasteht, darf Lohnkosten bis zu ihrem Betrag mit Umsatzsteuer
  // tragen -- so druckt der Schornsteinfeger 53,63 Euro Lohn an 45,07 Euro
  // netto. Gebracht wird mit `anteil` (Regel 1), ein Cent Spielraum fuer die
  // Rundung des Blattes. Und nur ein Betrag mit einem Lohnwort daneben, an
  // der Zeile oder beim Lohn der ganzen Rechnung (`nenntLohn`, #1602).
  const lohnwortAmBlatt = nenntLohn(roh.lohnkosten_fundstelle);
  const bringt = basis === 'netto' && bruttobetragCent !== null && nettobetragCent !== null
    && nettobetragCent > 0 && bruttobetragCent >= nettobetragCent;
  positionen.forEach((p, i) => {
    const r = rohPositionen[i];
    if (!r || p.wegfall !== undefined) return;
    if (!(lohnwortAmBlatt || nenntLohn(r.bezeichnung) || nenntLohn(r.fundstelle))) return;
    const grenze = p.betragCent === null ? null
      : bringt ? anteil(Math.abs(p.betragCent), bruttobetragCent as number, nettobetragCent as number) + 1
        : p.betragCent;
    Object.assign(p, lohnkostenFeld('lohnkostenCent', r.lohnkosten, grenze));
  });

  // Das Modell durfte selbst sagen, was ihm unklar war. Wenn es das getan hat,
  // ist das ein Hinweis und kein Nebengeraeusch.
  pruefung(
    leer(roh.anmerkung),
    'anmerkung',
    'leicht',
    'rechnung_modellanmerkung',
    `Das Modell merkt an: ${roh.anmerkung}`,
  );

  return {
    form: 'rechnung',
    istRechnung: true,
    dokumentart,
    kategorie: vollstaendigkeit.kategorie,
    ausgang: vollstaendigkeit.ausgang,
    vollstaendigkeit,
    lieferant: leer(roh.lieferant) ? null : roh.lieferant,
    empfaenger: leer(roh.empfaenger) ? null : (roh.empfaenger ?? null),
    rechnungsnummer: leer(roh.rechnungsnummer) ? null : roh.rechnungsnummer,
    kassenzeichen: leer(roh.kassenzeichen) ? null : (roh.kassenzeichen ?? null),
    rechnungsdatum: istDatum(roh.rechnungsdatum) ? roh.rechnungsdatum : null,
    ...(roh.aufstellung === true ? { aufstellung: true as const } : {}),
    bruttobetragCent,
    nettobetragCent,
    ustSatzHundertstel,
    positionen,
    ...(zwischensummen.length > 0 ? { zwischensummen } : {}),
    // Der Lohn der ganzen Rechnung nur mit einem Lohnwort in seinem
    // Ausschnitt, wenn einer gelesen ist (#1602): „Monteurstunden“ sind keiner.
    ...(ohneText(roh.lohnkosten_fundstelle) || lohnwortAmBlatt
      ? lohnkostenFeld('lohnkostenGesamtCent', roh.lohnkosten_gesamt, bruttobetragCent) : {}),
    ...steuerJeSatzFeld(roh),
    ...blatttext('ueberschrift', roh.ueberschrift, roh.ueberschrift_fundstelle),
    ...blatttext('betreff', roh.betreff, roh.betreff_fundstelle),
    ...kopfzeitraum(roh),
    ...blatttext('gewerkBriefkopf', roh.gewerk_briefkopf, roh.gewerk_briefkopf_fundstelle),
    ...blatttext('wohnung', roh.wohnung, roh.wohnung_fundstelle),
    ...gezahltFeld(roh, bruttobetragCent),
    positionsbasis: basis,
    bereitsGezahltCent,
    zahlbetragCent,
    ...(zahlbetragGebildet ? { zahlbetragGebildet: true as const } : {}),
    befunde,
    konfidenz: konfidenzAus(bestanden, gesamt, befunde),
  };
}

/**
 * Fasst die Befunde zu einer Zahl zwischen 0 und 1 zusammen, fuer
 * beleg.ocr_konfidenz (numeric(3,2)).
 *
 * Zwei Regeln, beide gesetzt und nicht gemessen:
 *
 * 1. Der Anteil bestandener Pruefungen, abgeschnitten auf zwei Stellen. Nie
 *    aufgerundet, aus demselben Grund wie bei anteil(): nach oben zu runden
 *    hiesse, mehr Sicherheit zu behaupten, als da ist.
 * 2. Ein schwerer Befund deckelt das Ergebnis bei 0,49. Ob die Zahlen
 *    zusammenpassen, ist keine Frage des Anteils: sie tun es oder nicht.
 *
 * Diese Zahl ist eine Zusammenfassung, keine Wahrscheinlichkeit. Sie sagt nicht,
 * mit welcher Sicherheit der Beleg richtig gelesen wurde. Wer entscheidet,
 * liest die Befunde; die Zahl taugt zum Sortieren einer Liste und sonst zu
 * nichts.
 */
export function konfidenzAus(bestanden: number, gesamt: number, befunde: Befund[]): number {
  if (gesamt === 0) return 0;
  const anteilBestanden = Math.floor((bestanden / gesamt) * 100) / 100;
  const schwer = befunde.some((b) => b.gewicht === 'schwer');
  return schwer ? Math.min(anteilBestanden, 0.49) : anteilBestanden;
}

// --- Dokumente, die keine Kostenzeile tragen ---------------------------------

/**
 * Das Ergebnis fuer ein Blatt, an dem nichts nachzurechnen ist.
 *
 * Konfidenz null heisst hier ausdruecklich **keine Aussage** und nicht
 * "schlecht". ADR 0037: ist nichts zu pruefen, wird nichts behauptet. Wer eine
 * Liste sortieren will, nimmt `ausgang` und nicht diese Zahl.
 */
function ohneRechnung(dokumentart: string, vollstaendigkeit: Vollstaendigkeit): GepruefterBeleg {
  // Nur die unlesbare Aufnahme ist ein schwerer Befund: dort ist etwas
  // schiefgegangen. Ein Wartungsprotokoll oder eine eigene Abrechnung sind
  // richtig erkannt worden, das ist kein Mangel, sondern eine Einordnung.
  const gewicht: Gewicht =
    dokumentart === 'unlesbar' || vollstaendigkeit.ausgang === 'unvollstaendig' ? 'schwer' : 'leicht';

  return {
    form: 'rechnung',
    istRechnung: false,
    dokumentart,
    kategorie: vollstaendigkeit.kategorie,
    ausgang: vollstaendigkeit.ausgang,
    vollstaendigkeit,
    empfaenger: null,
    lieferant: null,
    rechnungsnummer: null,
    rechnungsdatum: null,
    bruttobetragCent: null,
    nettobetragCent: null,
    ustSatzHundertstel: null,
    positionen: [],
    positionsbasis: 'unklar',
    bereitsGezahltCent: null,
    zahlbetragCent: null,
    befunde: [{ feld: 'dokumentart', gewicht, text: vollstaendigkeit.text }],
    konfidenz: 0,
  };
}

// --- Die Messdienstabrechnung ------------------------------------------------
//
// Ein eigenes Ausgabeschema braucht eine eigene Gegenrechnung. Auf diesem
// Dokument stehen nach docs/fachwissen/belegarten.md 52 Prozent der
// umlagefaehigen Jahreskosten, und es traegt keinen Endbetrag, gegen den sich
// etwas addieren liesse. Die Probe ist deshalb eine andere: die Betraege je
// Einheit muessen sich je Kostenart auf die genannten Gesamtkosten addieren.
//
// Das ist die staerkste Probe, die dieses Dokument zulaesst, und sie ist
// zugleich die wichtigste: sie faengt eine ausgelassene Wohnung. Eine fehlende
// Zeile faellt sonst niemandem auf, weil das Ergebnis fuer jede einzelne
// Wohnung plausibel bleibt.

export type RohEinheitsbetrag = {
  einheit_bezeichnung: string | null;
  /** Seit ADR 0324: der Name des Nutzers dieser Zeile, wenn er dasteht. Aeltere Lesungen tragen ihn nicht. */
  nutzer_name?: string | null;
  kostenart_text: string | null;
  betrag: string | null;
  anteil_text: string | null;
  /** Seit ADR 0301. Aeltere Lesungen tragen die beiden Felder nicht. */
  nutzungszeitraum_von?: string | null;
  nutzungszeitraum_bis?: string | null;
  fundstelle: string | null;
};

/**
 * Eine Zeile je Nutzer und Kostenart, wie sie auf dem Blatt steht. ADR 0301.
 *
 * Nur Zeilen mit Einheit, Kostenart und lesbarem Betrag; die anderen meldet
 * die Pruefung als `messdienst_zeile_unvollstaendig`. Der Zeitraum gilt nur,
 * wenn beide Daten echt sind und nicht verdreht, sonst ist er null wie bei
 * einer Zeile ohne Zeitraum.
 */
export type Paketzeile = {
  einheit: string;
  /**
   * Der Name des Nutzers dieser Zeile, wie gelesen (ADR 0324). Nur ein
   * Zeichen, um die Wohnung zu finden; er geht in keine Kostenzeile. Fehlt,
   * wo keiner dasteht und in aelteren Lesungen.
   */
  nutzer?: string;
  kostenart: string;
  betragCent: number;
  nutzungVon: string | null;
  nutzungBis: string | null;
  fundstelle: string | null;
  /**
   * Die Nummer der Zeile in der Lesung, ab 1: ihr Schluessel bei Verankerung,
   * Fundstellen und Befunden ist `einheitsbetrag.<nummer>`. Nicht die Stelle
   * in dieser Liste, weil unvollstaendige Zeilen hier fehlen. Fehlt in
   * Ergebnissen von vor dem 2026-10-16; `nummeriereZeilen` holt sie nach.
   * Issue #1177.
   */
  nummer?: number;
};

/** Die Zeilen je Nutzer aus einer Lesung. Rein. ADR 0301. */
export function paketzeilenAus(roh: Pick<RohMessdienst, 'einheitsbetraege'> | null | undefined): Paketzeile[] {
  const zeilen: Paketzeile[] = [];
  (roh?.einheitsbetraege ?? []).forEach((z, i) => {
    const cent = betragVomBlattZuCent(z.betrag);
    if (cent === null || leer(z.einheit_bezeichnung) || leer(z.kostenart_text)) return;
    const von = z.nutzungszeitraum_von ?? null;
    const bis = z.nutzungszeitraum_bis ?? null;
    const mitZeitraum = istDatum(von) && istDatum(bis) && (von as string) <= (bis as string);
    zeilen.push({
      einheit: (z.einheit_bezeichnung as string).trim(),
      ...(leer(z.nutzer_name) ? {} : { nutzer: (z.nutzer_name as string).trim() }),
      kostenart: (z.kostenart_text as string).trim(),
      betragCent: cent,
      nutzungVon: mitZeitraum ? von : null,
      nutzungBis: mitZeitraum ? bis : null,
      fundstelle: leer(z.fundstelle) ? null : (z.fundstelle as string),
      nummer: i + 1,
    });
  });
  return zeilen;
}

/**
 * Die Nummer der Zeile in der Lesung (`Paketzeile.nummer`) fuer Zeilen, die
 * ohne sie abgelegt sind. Rein. Issue #1177.
 *
 * Zugeordnet wird an der frisch aus der Lesung gebildeten Zeile, die in allen
 * Angaben gleicht -- Bezeichnung, Name, Kostenart, Betrag, Zeitraum und
 * Ausschnitt --, jede hoechstens einmal, in der Reihenfolge des Blattes. Was
 * keine gleiche findet, bleibt ohne Nummer: lieber keine Stelle als eine
 * fremde. Zeilen mit Nummer bleiben, wie sie sind.
 */
export function nummeriereZeilen(
  zeilen: readonly Paketzeile[],
  roh: Pick<RohMessdienst, 'einheitsbetraege'> | null | undefined,
): Paketzeile[] {
  if (zeilen.every((z) => z.nummer !== undefined)) return [...zeilen];
  const frisch = paketzeilenAus(roh);
  const vergeben = new Set(zeilen.flatMap((z) => (z.nummer === undefined ? [] : [z.nummer])));
  return zeilen.map((z) => {
    if (z.nummer !== undefined) return z;
    const gleich = frisch.find((f) => f.nummer !== undefined && !vergeben.has(f.nummer)
      && f.einheit === z.einheit && (f.nutzer ?? null) === (z.nutzer ?? null) && f.kostenart === z.kostenart
      && f.betragCent === z.betragCent && f.nutzungVon === z.nutzungVon && f.nutzungBis === z.nutzungBis
      && f.fundstelle === z.fundstelle);
    if (gleich?.nummer === undefined) return z;
    vergeben.add(gleich.nummer);
    return { ...z, nummer: gleich.nummer };
  });
}

/**
 * Ein Name vom Blatt, wie das Modell ihn liefert: Vor- und Familienname
 * getrennt, dazu die Stelle. ADR 0324.
 */
export type RohName = { vorname?: string | null; nachname?: string | null; fundstelle?: string | null };

/** Ein gelesener Name, getrennt in Vor- und Familienname. Leer heisst null. ADR 0324. */
export type GelesenerName = { vorname: string | null; nachname: string | null };

/**
 * Die gelesenen Namen eines Blattes, ohne die leeren. Rein. ADR 0324.
 *
 * Nur ein Zeichen, um die Wohnung zu finden: abgelegt wird er in der Lesung
 * und nirgends sonst.
 */
export function namenAus(roh: readonly RohName[] | null | undefined): GelesenerName[] {
  const text = (w: unknown) => (typeof w === 'string' && !leer(w) ? w.trim() : null);
  return (Array.isArray(roh) ? roh : [])
    .map((n) => ({ vorname: text(n?.vorname), nachname: text(n?.nachname) }))
    .filter((n) => n.vorname !== null || n.nachname !== null);
}

export type RohGesamtkosten = {
  kostenart_text: string | null;
  betrag: string | null;
  fundstelle: string | null;
};

/** Ein Unterposten der Gesamtkosten, roh. ADR 0360, Folgen 2026-10-14. */
export type RohGesamtkostenposten = {
  gruppe: string | null;
  bezeichnung: string | null;
  betrag: string | null;
  fundstelle: string | null;
};

export type RohMessdienst = {
  dokumentart: string | null;
  anmerkung: string | null;
  lieferant: string | null;
  /**
   * Der woertliche Ausschnitt zum Lieferanten. Wie bei RohBeleg: diese Pruefung
   * benutzt ihn nicht, verankerung.ts schon. Optional, damit aeltere abgelegte
   * Antworten lesbar bleiben.
   */
  lieferant_fundstelle?: string | null;
  /**
   * Seit ADR 0447 der Kopf des Blattes: das Datum, an dem die Abrechnung
   * erstellt ist, und eine Rechnungsnummer nur, wo eine als solche dasteht.
   * Optional, damit aeltere Lesungen lesbar bleiben.
   */
  rechnungsdatum?: string | null;
  rechnungsdatum_fundstelle?: string | null;
  rechnungsnummer?: string | null;
  rechnungsnummer_fundstelle?: string | null;
  liegenschaft: string | null;
  /** Seit ADR 0324: die Personen, an die ein Einzelblatt geht. Aeltere Lesungen tragen sie nicht. */
  nutzer?: RohName[] | null;
  abrechnungszeitraum_von: string | null;
  abrechnungszeitraum_bis: string | null;
  gesamtkosten: RohGesamtkosten[] | null;
  /**
   * Die Unterposten innerhalb der Gesamtkosten, wie das Blatt sie ausweist
   * ("Verbrauchserfassung" unter den Heizkosten). Seit ADR 0360, Folgen
   * 2026-10-14, im Fragebogen; optional, damit aeltere Lesungen lesbar
   * bleiben. **Nur gelesen, nie verteilt:** keine Kostenzeile, kein Betrag je
   * Wohnung und keine Probe entsteht daraus. Diese Pruefung liest sie nicht;
   * gebraucht werden sie allein fuer den Vergleich in lib/abrechnungsdienst.ts.
   */
  gesamtkosten_posten?: RohGesamtkostenposten[] | null;
  einheitsbetraege: RohEinheitsbetrag[] | null;
  /**
   * Die Lohnkosten nach § 35a, die das Blatt je Wohnung druckt (Promess), seit
   * ADR 0403 im Fragebogen; optional, damit aeltere Lesungen lesbar bleiben.
   * Diese Pruefung liest sie nicht; die Zeilen bildet `lohnzeilenAus` in
   * lib/messdienstlohn.ts.
   */
  lohnkosten_35a?: RohLohnzeile[] | null;
  zaehler?: { nummer: string | null; einheit_bezeichnung: string | null }[] | null;
  /**
   * Womit geheizt wird, woertlich vom Blatt -- "Erdgas", "Heizoel",
   * "Fernwaerme", "Pellets". Das Ausgabeschema fragt es seit jeher ab; bis
   * zum 2026-09-21 hat es nur niemand gelesen.
   *
   * Optional, wie `lieferant_fundstelle`, damit aeltere abgelegte Antworten
   * lesbar bleiben. → ADR 0149
   */
  brennstoff_art?: string | null;
  /**
   * Welcher Schluessel fuer welche Kostenart gilt, wie der Messdienst ihn
   * angibt. Das Ausgabeschema fragt es seit jeher ab, gelesen hat es hier
   * bis zum 2026-10-01 niemand. Optional wie oben. → ADR 0241
   */
  verteilerschluessel?: {
    kostenart_text?: string | null;
    schluessel_text?: string | null;
    grundanteil_prozent?: string | null;
  }[] | null;
  /**
   * Die CO2-Kostenanteile der Einheit dieses Blattes, woertlich. Das
   * Ausgabeschema fragt sie seit jeher ab, gelesen hat sie hier bis zum
   * 2026-10-02 niemand. Seit diesem Tag sagt das Schema ausdruecklich: der
   * Anteil der Einheit, nicht der der Liegenschaft -- der steht in
   * `co2_kostenanteil_vermieter_liegenschaft`. Optional wie oben. Issue #586.
   */
  co2_menge_kg?: string | null;
  /**
   * Ob das Blatt die Abrechnung eines einzelnen Nutzers ist und nicht das
   * Paket fuer alle Einheiten. Seit dem 2026-10-02 im Fragebogen; optional,
   * damit aeltere Lesungen lesbar bleiben (dann zaehlt die Anrede).
   */
  abrechnung_eines_nutzers?: boolean | null;
  co2_kostenanteil_vermieter?: string | null;
  co2_kostenanteil_mieter?: string | null;
  co2_kostenanteil_vermieter_liegenschaft?: string | null;
};

export type GeprueftesPaket = {
  /** Welcher Fragebogen dieses Ergebnis erzeugt hat. Siehe ADR 0083. */
  form: 'messdienstabrechnung';
  istMessdienstabrechnung: boolean;
  lieferant: string | null;
  /**
   * Seit ADR 0447 fuer den Kopf des Belegs, wie beim Fragebogen der Rechnung.
   * Fehlt in aelteren Ergebnissen. Eine fehlende Nummer ist kein Befund.
   */
  rechnungsnummer?: string | null;
  rechnungsdatum?: string | null;
  liegenschaft: string | null;
  von: string | null;
  bis: string | null;
  /** Wieviele Einheiten das Paket kennt. */
  einheiten: number;
  /** Wieviele Kostenarten es verteilt. */
  kostenarten: number;
  /**
   * Die Zeilen je Nutzer, aus denen die Vorbelegung entsteht (ADR 0301).
   * Fehlt in aelteren Ergebnissen; dann bildet der Server sie aus der
   * abgelegten Lesung nach (`paketzeilenAus`).
   */
  zeilen?: Paketzeile[];
  /** Je Kostenart: Summe der Einzelbetraege gegen die genannten Gesamtkosten. */
  proben: {
    kostenart: string;
    summeCent: number;
    gesamtCent: number | null;
    stimmt: boolean;
  }[];
  /** Der Wortlaut zum Brennstoff, unveraendert vom Blatt. */
  brennstoffArt: string | null;
  /**
   * Welche Heizungsart daraus folgen koennte -- ein **Vorschlag**.
   *
   * Gedeutet wird der Wortlaut nicht hier, sondern in
   * `lib/heizungsart-vorschlag.ts`; diese Datei ruft nur auf. Null heisst,
   * dass aus dem Blatt nichts folgt: kein Brennstoff genannt, ein unbekannter,
   * oder einer, der auf zweierlei deutet.
   *
   * **Null heisst nie "keine gemeinsame Heizung".** Aus einem Blatt folgt
   * diese Aussage nicht, und aus einem fehlenden erst recht nicht. Der
   * Vorschlag geht an den Vermieter und wird von ihm bestaetigt, nie still
   * uebernommen -- wie der Verteilerschluessel (ADR 0089, Regel 8).
   * → ADR 0149
   */
  heizungsartVorschlag: Heizungsartvorschlag | null;
  /**
   * Wie viel der Heiz- und Warmwasserkosten nach Verbrauch verteilt wird,
   * aus dem Verteilerschluessel -- ein **Vorschlag** wie die Heizungsart.
   * Gedeutet in `lib/verbrauchsanteil-vorschlag.ts`. Null je Art: nichts
   * Lesbares, oder zwei verschiedene Anteile fuer dieselbe Art.
   *
   * Optional, damit aeltere abgelegte Pakete lesbar bleiben; der Server
   * rechnet sie aus der Rohfassung nach. → ADR 0241
   */
  verbrauchsanteile?: Verbrauchsanteile;
  /**
   * Das Blatt nennt die Betraege einer einzigen Einheit: die Abrechnung eines
   * Nutzers, nicht das Paket fuer alle. Dann geht die Probe "Einzelbetraege
   * gegen Gesamtkosten" nie auf, und sie wird nicht als Befund gefuehrt; die
   * Proben stehen trotzdem da, als Angabe. Issue #586.
   *
   * Optional, damit aeltere abgelegte Pakete lesbar bleiben.
   */
  einzelblatt?: boolean;
  /**
   * Die Personen, an die das Blatt geht, wie gelesen (ADR 0324). Auf einem
   * Einzelblatt das Zeichen, um die Wohnung zu finden, wenn die Bezeichnung
   * nicht reicht. Fehlt in aelteren Paketen.
   */
  nutzer?: GelesenerName[];
  /**
   * Die CO2-Kostenanteile **der Einheit**, in Cent, wie sie auf dem Blatt
   * stehen. Nur auf einem Einzelblatt; auf einem Paket fuer alle Einheiten
   * gaebe es je Einheit einen, und das Schema fragt nur einen ab.
   *
   * **Nur gelesen, nirgends abgezogen.** Ob und wie der Anteil des Vermieters
   * in die Abrechnung eingeht, ist offen (#576), und rechnen wird ihn kein
   * Modell (Regel 3). Null, wo nichts steht oder der Wert nicht zur Einheit
   * passen kann: groesser als ihre Heiz- und Warmwasserkosten ist er dann
   * der Wert der Liegenschaft (Befund `messdienst_co2_ueber_kosten`).
   *
   * Optional wie darueber.
   */
  co2Anteil?: { vermieterCent: number | null; mieterCent: number | null };
  befunde: Befund[];
  konfidenz: number;
};

/**
 * Ob eine gepruefte Lesung **stimmig null** ist: ein Blatt, auf dem
 * nachweislich nichts anfiel. ADR 0260, Durchsicht Befunde E2 und N1.
 *
 * Brutto genau null; Netto, bereits Gezahltes und Zahlbetrag null oder nicht
 * gelesen; jede gelesene Position null; keine Steuerzeile mit einem Betrag;
 * und kein schwerer Befund. Eine Endabrechnung "Kosten 368,36, Abschlaege
 * 368,36, zu zahlen 0,00" ist das nicht: liest das Modell dort die 0,00 als
 * Brutto, stehen Positionen, Netto, das bereits Gezahlte oder die Steuer
 * dagegen, oder die Gegenrechnung meldet schwer, und das Blatt bleibt eine
 * Rechnung, die zu pruefen ist.
 *
 * Rein. `vorschlag` ist der abgelegte, gepruefte Vorschlag einer Lesung,
 * `gelesen` ihre Rohfassung: die Steuerzeilen stehen nur dort. Fehlt sie,
 * gibt es keine Steuerzeile, die widersprechen koennte.
 */
export function liestStimmigNull(vorschlag: unknown, gelesen: unknown = null): boolean {
  const v = vorschlag as Partial<GepruefterBeleg> | null;
  if (!v || v.form !== 'rechnung') return false;
  if (v.bruttobetragCent !== 0) return false;
  const nullOderLeer = (c: number | null | undefined) => c === null || c === undefined || c === 0;
  if (!nullOderLeer(v.nettobetragCent) || !nullOderLeer(v.bereitsGezahltCent) || !nullOderLeer(v.zahlbetragCent)) {
    return false;
  }
  if ((v.positionen ?? []).some((p) => p.betragCent !== null && p.betragCent !== 0)) return false;
  const steuer = (gelesen as Partial<RohBeleg> | null)?.steueraufteilung ?? [];
  if ((Array.isArray(steuer) ? steuer : []).some((z) => !nullOderLeer(betragVomBlattZuCent(z?.steuerbetrag)))) {
    return false;
  }
  return !(v.befunde ?? []).some((b) => b.gewicht === 'schwer');
}

/** Die Anrede eines Nutzers in einer Zeile: "Ihre Heizkosten", "Ihr Anteil". Gross, wie im Brief. */
const ANREDE = /(?<![A-Za-zÄÖÜäöüß])Ihr(?:e|en|er|es)?(?![A-Za-zÄÖÜäöüß])/;

/**
 * Wie pruefe(), aber fuer das Abrechnungspaket eines Messdienstes.
 *
 * `feste`: die Art steht fest, bevor der Fragebogen liest (ADR 0321). Dann
 * verwirft ein anderes Feld `dokumentart` die gelesenen Werte nicht mehr, es
 * gibt einen **schweren** Befund: sagt der Fragebogen "keine
 * Messdienstabrechnung", kann es die eigene Abrechnung sein, und als
 * Messdienstabrechnung truege sie Kosten je Einheit (ADR 0098, ADR 0245;
 * Durchsicht vom 2026-10-07). Unlesbar sperrt weiter. Ohne `feste` wie bis
 * zum 2026-10-07.
 */
export function pruefeMessdienst(roh: RohMessdienst, feste: FesteArt | null = null): GeprueftesPaket {
  const befunde: Befund[] = [];
  let gesamt = 0;
  let bestanden = 0;
  const pruefung = (ok: boolean, feld: string, gewicht: Gewicht, art: Befundart, text: string) => {
    gesamt += 1;
    if (ok) bestanden += 1;
    else befunde.push({ feld, gewicht, art, herkunft: HERKUNFT[art], text });
    return ok;
  };

  const leerErgebnis = (text: string): GeprueftesPaket => ({
    form: 'messdienstabrechnung',
    istMessdienstabrechnung: false,
    lieferant: null, liegenschaft: null, von: null, bis: null,
    einheiten: 0, kostenarten: 0, zeilen: [], proben: [], brennstoffArt: null,
    heizungsartVorschlag: null,
    verbrauchsanteile: { heizung: null, warmwasser: null },
    einzelblatt: false,
    co2Anteil: { vermieterCent: null, mieterCent: null },
    befunde: [{ feld: 'dokumentart', gewicht: 'schwer', text }],
    konfidenz: 0,
  });

  if (roh.dokumentart === 'unlesbar' || (feste === null && roh.dokumentart !== 'messdienstabrechnung')) {
    return leerErgebnis(
      roh.dokumentart === 'unlesbar'
        ? 'Das Paket war nicht lesbar. Neu aufnehmen, mit mehr Licht und ohne Schatten.'
        : 'Das sieht nicht nach einer Messdienstabrechnung aus.',
    );
  }
  if (weichtAb(feste, roh.dokumentart, 'messdienstabrechnung')) befunde.push(befundArtWeichtAb('schwer'));

  const zeilen = roh.einheitsbetraege ?? [];
  const gesamtkosten = roh.gesamtkosten ?? [];

  pruefung(!leer(roh.lieferant), 'lieferant', 'leicht', 'messdienst_kein_lieferant', 'Kein Messdienst gelesen.');
  pruefung(
    istDatum(roh.abrechnungszeitraum_von) && istDatum(roh.abrechnungszeitraum_bis),
    'abrechnungszeitraum',
    'schwer',
    'messdienst_zeitraum_unvollstaendig',
    'Auf dem Dokument ist kein vollständiger Abrechnungszeitraum gelesen.',
  );
  if (istDatum(roh.abrechnungszeitraum_von) && istDatum(roh.abrechnungszeitraum_bis)) {
    pruefung(
      (roh.abrechnungszeitraum_von as string) <= (roh.abrechnungszeitraum_bis as string),
      'abrechnungszeitraum',
      'schwer',
      'messdienst_zeitraum_verdreht',
      'Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.',
    );
  }
  pruefung(
    zeilen.length > 0,
    'einheitsbetraege',
    'schwer',
    'messdienst_keine_zeilen',
    'Keine einzige Zeile je Einheit gelesen. Die verteilten Beträge sind der Zweck dieses Dokuments.',
  );

  // Jede Zeile braucht Einheit, Kostenart und einen lesbaren Betrag.
  zeilen.forEach((z, i) => {
    pruefung(
      !leer(z.einheit_bezeichnung) && !leer(z.kostenart_text) && betragVomBlattZuCent(z.betrag) !== null,
      `einheitsbetrag.${i + 1}`,
      'schwer',
      'messdienst_zeile_unvollstaendig',
      `Zeile ${i + 1} ist unvollständig: ${z.einheit_bezeichnung ?? '(keine Einheit)'} / ` +
        `${z.kostenart_text ?? '(keine Kostenart)'} / ${z.betrag ?? '(kein Betrag)'}.`,
    );
  });

  // Ein Blatt fuer eine einzige Einheit: die Abrechnung eines Nutzers. Ihre
  // Betraege koennen die Gesamtkosten der Liegenschaft nie ergeben, und ein
  // schwerer Befund "es fehlt vermutlich eine Einheit" saehe aus wie eine
  // Auskunft und waere jedes Mal falsch (Issue #586).
  //
  // **Eine gelesene Einheit allein genuegt dafuer nicht.** Ein Paket fuer alle
  // Einheiten, aus dem das Modell nur eine Zeile gelesen hat, sieht in der
  // Zahl genauso aus, und dort ist die Probe die einzige Stelle, an der die
  // fehlende Einheit auffaellt: beim Bestaetigen wird nur geprueft, dass die
  // Betraege je Einheit die Position ergeben, und was keiner Wohnung
  // zugeordnet ist, traegt still der Vermieter (lib/abrechnung/umlage.ts).
  // Das Blatt muss sich deshalb selbst als Abrechnung eines Nutzers zu
  // erkennen geben: ausdruecklich (`abrechnung_eines_nutzers`), oder, bei
  // einer aelteren Lesung, in der das Feld **fehlt**, durch die Anrede in jeder
  // Zeile ("Ihre Heizkosten 403,68"). Antwortet das Modell `null` ("nicht zu
  // erkennen"), gilt das nicht als Einzelblatt: ein Paket besteht oft aus
  // lauter Nutzerblaettern, die alle "Ihre" sagen. Durchsicht, Befunde M2, N3.
  const einheiten = new Set(
    zeilen.map((z) => (z.einheit_bezeichnung ?? '').trim()).filter((b) => b !== ''),
  );
  const nutzerblatt = roh.abrechnung_eines_nutzers === undefined
    ? zeilen.length > 0 && zeilen.every((z) => ANREDE.test(z.fundstelle ?? ''))
    : roh.abrechnung_eines_nutzers;
  const einzelblatt = einheiten.size === 1 && nutzerblatt === true;

  // Die eigentliche Gegenrechnung, je Kostenart.
  const summen = new Map<string, number>();
  for (const z of zeilen) {
    const cent = betragVomBlattZuCent(z.betrag);
    if (cent === null || leer(z.kostenart_text)) continue;
    const schluessel = (z.kostenart_text as string).trim();
    summen.set(schluessel, (summen.get(schluessel) ?? 0) + cent);
  }

  const proben: GeprueftesPaket['proben'] = [];
  for (const [kostenart, summeCent] of summen) {
    // Der Vergleich laeuft ueber den Text, wie er auf dem Blatt steht, ohne
    // Ruecksicht auf Gross- und Kleinschreibung. Auf eine Deutung wird
    // ausdruecklich verzichtet: welche Kostenart gemeint ist, entscheidet nach
    // ADR 0015 der Nutzer und nicht dieser Code.
    const treffer = gesamtkosten.find(
      (g) => (g.kostenart_text ?? '').trim().toLowerCase() === kostenart.toLowerCase(),
    );
    const gesamtCent = treffer ? betragVomBlattZuCent(treffer.betrag) : null;
    const stimmt = gesamtCent !== null && gesamtCent === summeCent;
    proben.push({ kostenart, summeCent, gesamtCent, stimmt });

    // Auf einem Einzelblatt ist die Probe eine Angabe und keine Pruefung.
    if (einzelblatt) continue;

    if (gesamtCent === null) {
      pruefung(
        false,
        `probe.${kostenart}`,
        'leicht',
        'messdienst_probe_unmoeglich',
        `Für "${kostenart}" ergeben die Einzelbeträge ${inEuro(summeCent)}; Gesamtkosten stehen auf dem Dokument nicht.`,
      );
      continue;
    }
    pruefung(
      stimmt,
      `probe.${kostenart}`,
      'schwer',
      'messdienst_probe_stimmt_nicht',
      `Für "${kostenart}" summieren sich die Einzelbeträge auf ${inEuro(summeCent)}, ` +
        `als Gesamtkosten stehen ${inEuro(gesamtCent)} da. Es fehlt vermutlich eine Einheit.`,
    );
  }

  // Der CO2-Anteil der Einheit, nur gelesen (Issue #586, #576). Er ist ein
  // Teil der Brennstoffkosten der Einheit und kann ihre Heiz- und
  // Warmwasserkosten nicht uebersteigen; ist er groesser, ist es der Wert der
  // ganzen Liegenschaft, und er wird nicht als Anteil der Einheit gefuehrt.
  // Verglichen wird, nicht gerechnet: die Summe der Einheit ist die Summe
  // ihrer gelesenen Zeilen.
  const co2Anteil: { vermieterCent: number | null; mieterCent: number | null } = {
    vermieterCent: null, mieterCent: null,
  };
  if (einzelblatt) {
    const kostenDerEinheit = [...summen.values()].reduce((n, c) => n + c, 0);
    const co2 = (wert: string | null | undefined, wer: 'vermieterCent' | 'mieterCent', name: string) => {
      const cent = betragVomBlattZuCent(wert);
      if (cent === null) return;
      if (kostenDerEinheit > 0) {
        const passt = pruefung(
          cent <= kostenDerEinheit,
          `co2.${wer === 'vermieterCent' ? 'vermieter' : 'mieter'}`,
          'leicht',
          'messdienst_co2_ueber_kosten',
          `Als CO2-Anteil ${name} stehen ${inEuro(cent)} da, mehr als die Heiz- und ` +
            `Warmwasserkosten dieser Einheit (${inEuro(kostenDerEinheit)}). Das ist vermutlich ` +
            'der Wert der ganzen Liegenschaft; als Anteil der Einheit wird er nicht gefuehrt.',
        );
        if (!passt) return;
      }
      co2Anteil[wer] = cent;
    };
    co2(roh.co2_kostenanteil_vermieter, 'vermieterCent', 'des Vermieters');
    co2(roh.co2_kostenanteil_mieter, 'mieterCent', 'des Mieters');
  }

  return {
    form: 'messdienstabrechnung',
    istMessdienstabrechnung: true,
    lieferant: leer(roh.lieferant) ? null : roh.lieferant,
    rechnungsnummer: leer(roh.rechnungsnummer) ? null : (roh.rechnungsnummer as string).trim(),
    rechnungsdatum: istDatum(roh.rechnungsdatum ?? null) ? roh.rechnungsdatum as string : null,
    liegenschaft: leer(roh.liegenschaft) ? null : roh.liegenschaft,
    von: istDatum(roh.abrechnungszeitraum_von) ? roh.abrechnungszeitraum_von : null,
    bis: istDatum(roh.abrechnungszeitraum_bis) ? roh.abrechnungszeitraum_bis : null,
    einheiten: einheiten.size,
    kostenarten: summen.size,
    zeilen: paketzeilenAus(roh),
    brennstoffArt: leer(roh.brennstoff_art) ? null : (roh.brennstoff_art ?? null),
    heizungsartVorschlag: heizungsartAusBrennstoff(roh.brennstoff_art),
    verbrauchsanteile: verbrauchsanteileAusSchluessel(roh.verteilerschluessel),
    einzelblatt,
    nutzer: namenAus(roh.nutzer),
    co2Anteil,
    proben,
    befunde,
    konfidenz: konfidenzAus(bestanden, gesamt, befunde),
  };
}

// --- Der Mietvertrag ---------------------------------------------------------
//
// Das dritte Ausgabeschema, nach ADR 0072. Ein Mietvertrag traegt keine
// Kostenzeile und deshalb auch keine Positionssumme, an der sich rechnen
// liesse. Was er stattdessen hergibt, sind vier echte Proben und eine Handvoll
// Plausibilitaeten:
//
//   1. Die Gesamtmiete, falls sie dasteht, muss die Summe der drei Betraege
//      sein. Das ist dieselbe Probe wie bei den Positionen einer Rechnung und
//      die staerkste, die dieses Dokument zulaesst.
//   2. Die IBAN traegt eine Pruefziffer. Eine verlesene Ziffer faellt damit
//      sofort auf, ohne Sollwert und ohne Vergleich.
//   3. Die Kaution ist nach § 551 Abs. 1 BGB auf drei Kaltmieten begrenzt.
//   4. Das Mietende darf nicht vor dem Mietbeginn liegen, und seit ADR 0219
//      steht es nicht an einem Vertrag, der als unbefristet gelesen ist.
//
// Der Rest ist Vorhandensein und Lesbarkeit. Das ist weniger als bei einer
// Rechnung, und die Zahl am Ende sagt entsprechend weniger — ADR 0037 gilt
// hier wie dort: wer entscheidet, liest die Befunde.
//
// Seit ADR 0219 steht vor allem anderen die Waehrung: ein Vertrag in Mark
// gibt keinen seiner Mietbetraege als Euro weiter, und an ihnen wird nichts
// nachgerechnet.

export type RohMieter = {
  vorname: string | null;
  nachname: string | null;
  fundstelle: string | null;
};

export type RohMietvertrag = {
  dokumentart: string | null;
  anmerkung: string | null;
  vermieter: string | null;
  mieter: RohMieter[] | null;
  objekt_strasse: string | null;
  objekt_hausnummer: string | null;
  objekt_plz: string | null;
  objekt_ort: string | null;
  einheit_lage: string | null;
  /**
   * Wie der Vertrag das Haus nennt, wenn er das ganze Haus vermietet
   * (ADR 0507), etwa „Reihen-Mittel-Haus“. Optional: aeltere Lesungen kennen
   * es nicht.
   */
  mietgegenstand_haus?: string | null;
  einheit_etage: string | null;
  zimmer: string | null;
  wohnflaeche_m2: string | null;
  nutzungsart: string | null;
  mietbeginn: string | null;
  mietende: string | null;
  kaltmiete: string | null;
  vorauszahlung_betriebskosten: string | null;
  vorauszahlung_heizkosten: string | null;
  /**
   * Was neben der Kaltmiete der Wohnung vermietet ist, je Zeile des Blattes.
   * Seit ADR 0181 im Fragebogen, gelesen seit Issue #96. Optional, damit
   * aeltere Lesungen lesbar bleiben: sie tragen `sonstige_miete`.
   */
  mietsachen?: RohMietsache[] | null;
  /**
   * Abstellplaetze fuer Fahrzeuge, die mitvermietet sind und keinen eigenen
   * Preis haben (Issue #787). Optional: aeltere Lesungen kennen das Feld nicht.
   */
  mitvermietet_ohne_preis?: RohOhnePreis[] | null;
  /** Was als Zubehoer der Wohnung im Freitext steht, ohne Marke. ADR 0339. */
  wohnungszubehoer?: RohZubehoer[] | null;
  /**
   * Nur in Lesungen von vor der Liste: eine einzige sonstige Miete. Sie wird
   * zu einer Sache der Art `sonstiges` (`mietsachenAus`). Siehe ADR 0126.
   */
  sonstige_miete?: string | null;
  /** Wofuer sie gezahlt wird, im Wortlaut des Blattes. Nur aeltere Lesungen. */
  sonstige_miete_bezeichnung?: string | null;
  gesamtmiete: string | null;
  kaution: string | null;
  umlagevereinbarung?: { text: string | null; fundstelle: string | null }[] | null;
  verteilerschluessel?: {
    kostenart_text: string | null;
    schluessel_text: string | null;
    fundstelle?: string | null;
  }[] | null;
  mieter_iban: string | null;
  mieter_email: string | null;
  mieter_telefon: string | null;
  personenzahl_bei_einzug: string | null;
  /**
   * Ob der Vertrag auf unbestimmte Zeit laeuft, laut Kreuz oder Streichung
   * auf dem Vordruck. Seit ADR 0219 im Fragebogen; optional, damit aeltere
   * Lesungen lesbar bleiben. Siehe `befristungAus`.
   */
  befristung?: string | null;
  /** In welcher Waehrung die Betraege stehen, `EUR` oder `DM`. ADR 0219. */
  waehrung?: string | null;
  /**
   * Die woertlichen Ausschnitte vom Blatt, je Kopffeld. Wie bei RohBeleg
   * benutzt diese Pruefung sie nicht, verankerung.ts schon.
   *
   * Eine Ausnahme seit ADR 0219: die Ausschnitte der Betraege sagen, in
   * welcher Waehrung sie stehen, auch wo das Modell sie beim Wert weggelassen
   * hat (`waehrungDesVertrags`).
   *
   * Zwei Namen weichen ab und stehen deshalb hier ausgeschrieben:
   * `anschrift_fundstelle` gilt fuer alle vier Anschriftsfelder zusammen, weil
   * die Anschrift auf dem Blatt in einer Zeile steht, und
   * `wohnflaeche_fundstelle` gehoert zu `wohnflaeche_m2`.
   *
   * Optional, damit aeltere abgelegte Antworten lesbar bleiben.
   */
  vermieter_fundstelle?: string | null;
  anschrift_fundstelle?: string | null;
  einheit_lage_fundstelle?: string | null;
  mietgegenstand_haus_fundstelle?: string | null;
  wohnflaeche_fundstelle?: string | null;
  mietbeginn_fundstelle?: string | null;
  mietende_fundstelle?: string | null;
  kaltmiete_fundstelle?: string | null;
  vorauszahlung_betriebskosten_fundstelle?: string | null;
  vorauszahlung_heizkosten_fundstelle?: string | null;
  sonstige_miete_fundstelle?: string | null;
  gesamtmiete_fundstelle?: string | null;
  kaution_fundstelle?: string | null;
  mieter_iban_fundstelle?: string | null;
  // Seit ADR 0219: eigene Ausschnitte statt geliehener.
  zimmer_fundstelle?: string | null;
  nutzungsart_fundstelle?: string | null;
  befristung_fundstelle?: string | null;
  waehrung_fundstelle?: string | null;
  mieter_email_fundstelle?: string | null;
  mieter_telefon_fundstelle?: string | null;
  personenzahl_bei_einzug_fundstelle?: string | null;
};

/** Eine Zeile der Liste `mietsachen`, wie das Modell sie liest. ADR 0181. */
export type RohMietsache = {
  art: string | null;
  bezeichnung: string | null;
  betrag: string | null;
  fundstelle?: string | null;
};

/** Ein Abstellplatz ohne eigenen Preis, wie das Modell ihn liest. Issue #787. */
export type RohOhnePreis = {
  art: string | null;
  bezeichnung: string | null;
  zeichen: string | null;
  fundstelle?: string | null;
};

/** Ein Eintrag des Wohnungszubehoers, wie das Modell ihn liest. ADR 0339. */
export type RohZubehoer = {
  art: string | null;
  wortlaut: string | null;
  fundstelle?: string | null;
};

/** Die Arten, die ohne eigenen Preis vorgeschlagen werden (Lasse, 2026-10-07). */
const OHNE_PREIS_ARTEN = new Set(['garage', 'tiefgaragenstellplatz', 'stellplatz', 'carport', 'duplexparker']);

/**
 * Die Abstellplaetze ohne eigenen Preis, als mitvermietete Sachen ohne Betrag.
 * Rein. Issue #787.
 *
 * - Nur die Arten aus `OHNE_PREIS_ARTEN`; was sonst kommt, wird verworfen,
 *   nicht zu `sonstiges` gemacht: eine Sache ohne Preis und ohne bekannte Art
 *   waere eine Vermutung.
 * - Steht dieselbe Art schon mit einem Betrag in `mietsachen`, nicht noch
 *   einmal.
 * - Ein Strich im Feld wird vorgeschlagen und bekommt einen leichten Hinweis:
 *   auf dem Vertrag aus dem Lauf vom 2026-10-06 hiess er "ja", auf anderen
 *   Vordrucken heisst er "keiner".
 */
export function ohnePreisAus(
  roh: Partial<RohMietvertrag>,
  mitBetrag: readonly { art_code: string }[],
): { sachen: GepruefteMietsache[]; befunde: Befund[] } {
  const text = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w.trim() : null);
  const sachen: GepruefteMietsache[] = [];
  const befunde: Befund[] = [];
  const schon = new Set(mitBetrag.map((s) => s.art_code));
  (Array.isArray(roh.mitvermietet_ohne_preis) ? roh.mitvermietet_ohne_preis : []).forEach((z, i) => {
    const zeile = (z ?? {}) as Partial<RohOhnePreis>;
    const art = text(zeile.art);
    if (art === null || !OHNE_PREIS_ARTEN.has(art) || schon.has(art)) return;
    schon.add(art);
    const schluessel = `ohne_preis.${i + 1}`;
    const bezeichnung = text(zeile.bezeichnung)?.slice(0, 120) ?? null;
    sachen.push({ art_code: art, bezeichnung, betragCent: null, schluessel });
    if (zeile.zeichen === 'strich') {
      const name = [MIETSACHENARTEN.get(art) ?? art, bezeichnung].filter(Boolean).join(' ');
      befunde.push({
        feld: schluessel, gewicht: 'leicht', art: 'vertrag_mitvermietet_strich',
        herkunft: HERKUNFT.vertrag_mitvermietet_strich,
        text: `${name} ist im Vertrag nur mit einem Strich markiert. Vorgeschlagen ist er als mitvermietet ohne eigenen Preis; sehen Sie auf dem Vertrag nach, ob der Strich das meint.`,
      });
    }
  });
  return { sachen, befunde };
}

/**
 * Eine mitvermietete Sache nach der Gegenrechnung.
 *
 * `art_code` ist immer ein Eintrag des Katalogs (`MIETSACHEN`, Migration
 * 0056): ein Wort, das der Katalog nicht kennt, wird `sonstiges`, und der
 * Wortlaut geht in die Bezeichnung (ADR 0181, siebte Festlegung).
 * `schluessel` ist der Name, unter dem Verankerung, Fundstelle und Befunde
 * sie fuehren: `mietsache.1`, `mietsache.2` ..., bei einer aelteren Lesung
 * `sonstige_miete`.
 */
export type GepruefteMietsache = {
  art_code: string;
  bezeichnung: string | null;
  betragCent: number | null;
  schluessel: string;
};

export type GepruefterMietvertrag = {
  /** Welcher Fragebogen dieses Ergebnis erzeugt hat. Siehe ADR 0083. */
  form: 'mietvertrag';
  istMietvertrag: boolean;
  /** Was die Vollstaendigkeitspruefung aus dem Feldverzeichnis sagt. */
  ausgang: Ausgang;
  fehlend: { feld: string; wozu: string }[];
  mietbeginn: string | null;
  mietende: string | null;
  wohnflaecheHundertstel: number | null;
  kaltmieteCent: number | null;
  /**
   * Die Kaltmiete, wie sie sich aus Gesamtmiete und Vorauszahlungen ergibt —
   * nur gesetzt, wenn das Modell die Kaltmiete **nicht** gelesen hat.
   *
   * Der Anlass ist ein gemessener Fall vom 2026-09-11: auf einem Vertrag stand
   * handschriftlich "Wohnung 900,00 EURO", die Texterkennung hatte das Wort mit
   * 0,99 Sicherheit, und die Zuordnung liess es viermal hintereinander aus.
   * Gesamtmiete und Vorauszahlung waren gelesen; die Differenz war die Miete.
   *
   * Das ist ein **Vorschlag** und nie der Wert. Er steht bewusst nicht in
   * `kaltmieteCent`: was gelesen wurde und was gerechnet wurde, bleibt
   * auseinander, und ob der Vorschlag stimmt, entscheidet der Vermieter
   * (AGENTS.md Regel 8). Null, wenn keine Vorauszahlung gelesen wurde — dann
   * waere die Differenz die ganze Gesamtmiete, und die kann eine Warmmiete
   * sein. Siehe ADR 0084.
   */
  kaltmieteRechnerischCent: number | null;
  vorauszahlungBetriebskostenCent: number | null;
  vorauszahlungHeizkostenCent: number | null;
  /**
   * Ein weiterer Mietbestandteil neben der Kaltmiete, der in der Gesamtmiete
   * steckt und keine Vorauszahlung ist — fast immer eine Garage oder ein
   * Stellplatz.
   *
   * Er wird **gelesen, aber nirgends gespeichert**: das Datenmodell kennt
   * weder eine Nutzungsart noch eine Kostenart dafuer, das ist Issue #96 und
   * ausdruecklich nicht entschieden. Hier steht er trotzdem, weil die
   * Summenprobe ohne ihn auf einem richtigen Vertrag anschlaegt und die
   * zurueckgerechnete Kaltmiete ohne ihn zu hoch ist. Siehe ADR 0125.
   */
  sonstigeMieteCent: number | null;
  /**
   * Wofuer sie gezahlt wird, im Wortlaut des Blattes -- "Garage",
   * "Stellplatz Nr. 4", "Kellerraum". Unveraendert durchgereicht und nicht
   * eingeordnet: welche Arten vorkommen, ist ungemessen. Siehe ADR 0126.
   */
  sonstigeMieteBezeichnung: string | null;
  /**
   * Alles, was neben der Kaltmiete der Wohnung vermietet ist, je Zeile. Seit
   * Issue #96 aus der Liste des Fragebogens; bei einer Lesung von davor die
   * eine sonstige Miete als `sonstiges`. `sonstigeMieteCent` daneben ist
   * dann die Summe der Betraege, fuer Leser, die die Liste nicht kennen.
   *
   * Optional, weil eine abgelegte Gegenrechnung von vor der Liste das Feld
   * nicht traegt; `mietsachenDesVertrags` liest beide.
   */
  mietsachen?: GepruefteMietsache[];
  kautionCent: number | null;
  /**
   * Die Kaution, wenn sie in Deutscher Mark auf dem Blatt steht, in Pfennig
   * wie gelesen. Sonst null. Issue #315.
   */
  kautionDmPfennig: number | null;
  /**
   * Dieselbe Kaution zum amtlichen Kurs in Euro-Cent (`dmZuEuroCent`). Ein
   * Vorschlag, den der Vermieter uebernimmt, nicht der Wert. Sonst null.
   */
  kautionAusDmCent: number | null;
  /**
   * In welcher Waehrung die Mietbetraege des Vertrags stehen. `DM` heisst:
   * Kaltmiete, Vorauszahlungen, sonstige Miete und Gesamtmiete sind **nicht**
   * in Cent umgerechnet und stehen oben als null — ein Markbetrag wird nie als
   * Euro weitergereicht (ADR 0219). Null heisst: nichts zu erkennen; dann gilt
   * wie bisher Euro.
   *
   * Optional, weil Lesungen von vor ADR 0219 das Feld nicht tragen. Der
   * Vorschlag erkennt daran, dass er die Waehrung selbst bestimmen muss.
   */
  waehrung?: 'EUR' | 'DM' | null;
  /**
   * Ob der Vertrag laut Blatt unbefristet ist. Getragen und nicht
   * umgerechnet: bei `unbefristet` bleibt `mietende` null. Optional wie
   * `waehrung`.
   */
  befristung?: Befristung | null;
  /** Wieviele Personen der Vertrag als Mieter nennt. */
  mieter: number;
  /**
   * Ob eine Umlagevereinbarung im Vertrag steht.
   *
   * Falsch ist hier ausdruecklich **kein Befund**. Viele Vertraege regeln die
   * Umlage nicht, und dann ist sie aus einer frueheren Betriebskostenabrechnung
   * nachzutragen. Das ist eine Aufgabe fuer den Vermieter und kein Mangel des
   * Blattes. Entscheidung des Gruenders, ADR 0072.
   */
  hatUmlagevereinbarung: boolean;
  befunde: Befund[];
  konfidenz: number;
};

/**
 * Prueft eine IBAN ueber ihre Pruefziffer, ISO 7064 mod 97-10.
 *
 * Das ist die einzige Stelle im ganzen Beleglauf, an der ein einzelnes
 * verlesenes Zeichen ohne jeden Sollwert auffaellt. Keine Netzabfrage, keine
 * Bankleitzahlentabelle: reine Arithmetik auf dem, was dasteht.
 *
 * Geprueft wird nur die Pruefziffer, nicht ob das Konto existiert. Die Laenge
 * je Land steht bewusst nicht hier — sie waere eine Tabelle, die veraltet,
 * und die Pruefziffer faengt den Zifferndreher ohnehin.
 */
export function istIban(wert: string | null): boolean {
  if (!wert) return false;
  const roh = wert.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(roh)) return false;

  // Die ersten vier Zeichen ans Ende, Buchstaben zu Zahlen: A wird 10, Z wird 35.
  const gedreht = roh.slice(4) + roh.slice(0, 4);
  let rest = 0;
  for (const z of gedreht) {
    const teil = z >= 'A' && z <= 'Z' ? String(z.charCodeAt(0) - 55) : z;
    // Ziffernweise, damit die Zahl nie groesser wird, als eine Zahl sein darf.
    for (const ziffer of teil) rest = (rest * 10 + Number(ziffer)) % 97;
  }
  return rest === 1;
}

/**
 * Liest eine Flaechenangabe in Hundertstel Quadratmeter.
 *
 * Dieselbe Bauart wie euroZuCent und aus demselben Grund: "74,3" ist eine
 * Zeichenkette auf einem Blatt, und eine Fliesskommazahl daraus zu machen
 * hiesse, sie zu verlieren, bevor jemand hingesehen hat.
 */
export function flaecheZuHundertstel(wert: string | null): number | null {
  if (!wert) return null;
  const ohneEinheit = wert.replace(/m²|m2|qm|Quadratmeter/gi, '').trim();
  return euroZuCent(ohneEinheit);
}

/*
 * Ein Betrag vom Blatt, ohne das Waehrungszeichen dahinter oder davor.
 *
 * Die Fragebogen verlangen die Schreibweise des Blattes, und auf einem
 * Anpassungsschreiben steht "970,00 €" — mit Zeichen. euroZuCent nimmt nur
 * Ziffern, Punkt und Komma, und das ist richtig so: es soll nichts deuten.
 * Das Abstreifen gehoert deshalb vor die Zahl und nicht in sie.
 * Gemessen am 2026-09-11: alle sechs Betraege eines Erhoehungsschreibens
 * kamen als "nicht als Betrag zu lesen" zurueck, jeder mit Eurozeichen.
 *
 * Seit dem 2026-10-02 steht die Funktion in lib/geld-text.ts, neben
 * `betragVomBlattZuCent`, mit der die Rechnung ihre Betraege liest
 * (Issue #586). Hier wird sie nur weitergereicht.
 */
export { ohneWaehrung };

/**
 * Ein glatter Betrag mit Strich statt Pfennig: "550,--", "1.050,-",
 * "2.100,– ". Auf Vordrucken und Altvertraegen ist das die uebliche
 * Schreibweise. euroZuCent kennt sie nicht, und das bleibt so: es soll nichts
 * deuten. Deshalb wird der Strich hier davor zu ",00". ADR 0219.
 */
function ohneStrich(wert: string): string {
  // Seit ADR 0341 auch mit Punkt vor dem Strich: "1.458.-", "80.-" (Issue
  // #937, ein Pachtvertrag und ein Garagenvertrag).
  return wert.replace(/,\s*[-‐‑‒–—]{1,2}\s*$/, ',00').replace(/(\d)\.\s*[-‐‑‒–—]{1,2}\s*$/, '$1,00');
}

const MARK_ZEICHEN = /(?:DM|D-Mark|DEM|Deutsche\s+Mark)/i;
const MARK_VORN = new RegExp(`^\\s*${MARK_ZEICHEN.source}\\s*`, 'i');
const MARK_HINTEN = new RegExp(`\\s*${MARK_ZEICHEN.source}\\.?\\s*$`, 'i');

/*
 * Mark und Euro, **an einer Zahl**. Ein Waehrungszeichen zaehlt nur, wo es an
 * einem Betrag steht, davor oder dahinter, mit nichts dazwischen als Leerraum,
 * Tabellenstrichen oder Auszeichnung: "1.050,- DM", "| 1.050,- | DM |",
 * "DM 3.520,00", "550,--DM", "620,00 EUR", "€ 340,00". Als Wort im Satz zaehlt
 * es nicht: "gemaess DEM Mietspiegel" ist ein Artikel in Grossbuchstaben.
 * Gross geschrieben, wie Waehrungen auf Vordrucken stehen. ADR 0219.
 */
// Seit ADR 0341 auch "550.--" und "1.458.-": der Strich direkt hinter dem Punkt.
const ZAHL = String.raw`\d[\d.']*(?:,(?:\d+|\s*[-‐‑‒–—]{1,2})|(?<=\.)\s*[-‐‑‒–—]{1,2})?`;
const DAZWISCHEN = String.raw`[\s|*_]*`;
const KEIN_BUCHSTABE_DAVOR = '(?<![A-Za-zÄÖÜäöüß])';
const KEIN_BUCHSTABE_DANACH = '(?![A-Za-zÄÖÜäöüß])';
const MARK_WORT = String.raw`(?:DM|DEM|D-Mark|Deutsche\s+Mark)`;
const EURO_WORT = String.raw`(?:EURO|EUR|Euro)`;
const MARK_AN_ZAHL = new RegExp(
  `${ZAHL}${DAZWISCHEN}${MARK_WORT}${KEIN_BUCHSTABE_DANACH}`
    + `|${KEIN_BUCHSTABE_DAVOR}${MARK_WORT}${DAZWISCHEN}\\d`,
);
const EURO_AN_ZAHL = new RegExp(
  `${ZAHL}${DAZWISCHEN}(?:€|${EURO_WORT}${KEIN_BUCHSTABE_DANACH})`
    + `|(?:€|${KEIN_BUCHSTABE_DAVOR}${EURO_WORT})${DAZWISCHEN}\\d`,
);
/* Ein Vordruck, der beide Waehrungen zur Auswahl druckt ("DM/EUR"), sagt
   ueber die Zahl dahinter nichts. */
const WAEHRUNGSAUSWAHL = /(?:DM|EURO|EUR|€)\s*\/\s*(?:DM|EURO|EUR|€)/g;
/* Dasselbe wie MARK_AN_ZAHL, mit der Zahl als Gruppe. */
const MARKBETRAG_AN_ZAHL = new RegExp(
  `(${ZAHL})${DAZWISCHEN}${MARK_WORT}${KEIN_BUCHSTABE_DANACH}`
    + `|${KEIN_BUCHSTABE_DAVOR}${MARK_WORT}${DAZWISCHEN}(${ZAHL})`,
  'g',
);

/**
 * Der eine Betrag in Mark in einem Ausschnitt, in Pfennig, oder null, wenn
 * dort keiner oder mehrere verschiedene stehen. Fuer eine Kaution, deren Wert
 * nur das Zeichen ist ("DM", Issue #1525): gelesen war das Zeichen, und die
 * Zahl daneben steht im Ausschnitt.
 */
function markbetragImAusschnitt(stelle: unknown): number | null {
  if (typeof stelle !== 'string') return null;
  const betraege = new Set<number>();
  for (const m of stelle.replace(WAEHRUNGSAUSWAHL, ' ').matchAll(MARKBETRAG_AN_ZAHL)) {
    const pfennig = euroZuCent(ohneStrich((m[1] ?? m[2]).trim()));
    if (pfennig !== null) betraege.add(pfennig);
  }
  return betraege.size === 1 ? [...betraege][0] : null;
}

/** Welche Waehrung an einer Zahl dieses Textes steht. */
function waehrungszeichen(text: unknown): { mark: boolean; euro: boolean } {
  if (typeof text !== 'string') return { mark: false, euro: false };
  const ohneAuswahl = text.replace(WAEHRUNGSAUSWAHL, ' ');
  return { mark: MARK_AN_ZAHL.test(ohneAuswahl), euro: EURO_AN_ZAHL.test(ohneAuswahl) };
}

/**
 * Was ein Betrag ueber seine Waehrung sagt: zuerst sein Wert, dann sein
 * Ausschnitt. Steht im selben Text beides, sagt er nichts — ein Vertrag aus der
 * Umstellungszeit nennt "620,00 EUR (1.212,60 DM)".
 */
function waehrungDesBetrags(wert: unknown, stelle: unknown): { mark: boolean; euro: boolean } {
  const amWert = waehrungszeichen(wert);
  if (amWert.mark !== amWert.euro) return amWert;
  if (amWert.mark && amWert.euro) return { mark: false, euro: false };
  const imAusschnitt = waehrungszeichen(stelle);
  return imAusschnitt.mark && imAusschnitt.euro ? { mark: false, euro: false } : imAusschnitt;
}

/**
 * Ein Betrag in Deutscher Mark, in Pfennig, oder null, wenn am Wert keine
 * Mark steht oder die Zahl nicht zu lesen ist. Issue #315.
 *
 * Erkannt wird nur, was ausdruecklich dasteht: "DM", "D-Mark", "DEM" oder
 * "Deutsche Mark", davor oder dahinter. Ein Betrag ohne Waehrung bleibt Euro,
 * auch auf einem Vertrag von 1995 — die Waehrung aus dem Datum zu schliessen
 * waere geraten.
 *
 * Seit ADR 0219 auch in der Schreibweise mit Strich: "550,--DM",
 * "2.100,-- DM", "1.500,- DM".
 */
export function dmPfennig(wert: string): number | null {
  if (!MARK_VORN.test(wert) && !MARK_HINTEN.test(wert)) return null;
  return markbetrag(wert);
}

/**
 * Die Zahl eines Betrags in Mark, in Pfennig, auch wenn das Zeichen nicht am
 * Wert steht. Gebraucht fuer eine Kaution, deren Waehrung nur im Ausschnitt
 * oder am ganzen Vertrag zu erkennen ist ("2100,00" mit dem Ausschnitt
 * "2.100,- DM", gemessen am 2026-09-29).
 */
function markbetrag(wert: string): number | null {
  // Die Zahl liest dieselbe Regel wie jeden Eurobetrag: zwei Nachkommastellen,
  // Tausenderpunkte nur in Dreiergruppen. Pfennig und Cent haben dieselbe
  // Teilung, deshalb ist das Ergebnis schon in Pfennig.
  return euroZuCent(ohneStrich(wert.replace(MARK_VORN, '').replace(MARK_HINTEN, '').trim()));
}

/**
 * Die Zahl eines Betrags vom Blatt in Hundertsteln, gleich in welcher
 * Waehrung. Nur zum Vergleichen zweier Betraege desselben Vertrags
 * (lib/beleg/vertragsangaben.ts): ob sie in Cent oder Pfennig zaehlt, ist
 * dafuer gleich, und in Geld umgerechnet wird damit nichts.
 */
export function zahlDesBetrags(wert: string): number | null {
  return euroZuCent(ohneStrich(ohneWaehrung(ohneKlammerzusatz(wert).replace(MARK_VORN, '').replace(MARK_HINTEN, '').trim())));
}

/**
 * Ein Betrag ohne die Erlaeuterung in Klammern dahinter: „880.- € (entspricht
 * zwei Monatsmieten)“ ist „880.- €“ (Issue #1317, Vertrag der Wohnung 19:
 * die Kaution ging als 0 € in den Bestand). Nur eine Klammer am Ende, in der
 * kein zweiter Betrag steht: „(1.760,00 €)“ bleibt, wie es ist, und die Zahl
 * ist dann nicht zu lesen, wie bisher.
 */
export function ohneKlammerzusatz(wert: string): string {
  return wert.replace(/\s*\((?![^()]*(?:\d,\d|€|EUR|DM))[^()]*\)\s*$/i, '').trim();
}

/** Die Mietbetraege eines Vertrags, je mit Wert und Ausschnitt. Die Kaution gehoert nicht dazu. */
function mietbetraege(roh: Partial<RohMietvertrag>): [unknown, unknown][] {
  return ([
    [roh.kaltmiete, roh.kaltmiete_fundstelle],
    [roh.vorauszahlung_betriebskosten, roh.vorauszahlung_betriebskosten_fundstelle],
    [roh.vorauszahlung_heizkosten, roh.vorauszahlung_heizkosten_fundstelle],
    ...mietsachenAus(roh).map((s) => [s.betrag, s.fundstelle]),
    [roh.gesamtmiete, roh.gesamtmiete_fundstelle],
  ] as [unknown, unknown][]).filter(([wert]) => typeof wert === 'string' && !leer(wert));
}

// --- Die mitvermieteten Sachen, ADR 0181 und Issue #96 -----------------------

const MIETSACHENARTEN = new Map(MIETSACHEN.map((a) => [a.code, a.bezeichnung]));

/** Eine gelesene Zeile, eingeordnet: Art aus dem Katalog, Schluessel fuer Verankerung und Befunde. */
export type Mietsachenzeile = {
  art_code: string;
  bezeichnung: string | null;
  betrag: string | null;
  fundstelle: string | null;
  schluessel: string;
  /** Wie die Zeile in einem Satz heisst, etwa "Garage Nr. 4" oder bei einer aelteren Lesung "sonstige Miete". */
  name: string;
};

/**
 * Die mitvermieteten Sachen einer Rohfassung, in der Reihenfolge des Blattes.
 *
 * **Zwei Formen, und beide bleiben lesbar** (Entscheidung von Lasse vom
 * 2026-09-30: schon gelesene Vertraege werden nicht neu gelesen). Traegt die
 * Lesung die Liste `mietsachen`, gilt sie, auch leer. Sonst wird aus der
 * einzelnen `sonstige_miete` einer aelteren Lesung eine Sache der Art
 * `sonstiges`, mit der Bezeichnung vom Blatt -- dasselbe, was die Uebernahme
 * bis dahin aus ihr machte (`sachenAusEingabe`, lib/server/stammdaten.ts).
 *
 * Ein Wort, das der Katalog nicht kennt, wird `sonstiges`, und der Wortlaut
 * geht in die Bezeichnung, wo dort nichts steht. Kein Modell entscheidet
 * hier: das Schema nennt die erlaubten Woerter, und was davon abweicht, wird
 * nicht gedeutet.
 */
export function mietsachenAus(roh: Partial<RohMietvertrag>): Mietsachenzeile[] {
  const text = (w: unknown): string | null => (typeof w === 'string' && w.trim() !== '' ? w.trim() : null);
  if (Array.isArray(roh.mietsachen)) {
    return roh.mietsachen.map((z, i) => {
      const zeile = (z ?? {}) as Partial<RohMietsache>;
      const gelesen = text(zeile.art);
      const art = gelesen !== null && MIETSACHENARTEN.has(gelesen) ? gelesen : 'sonstiges';
      const bezeichnung = text(zeile.bezeichnung) ?? (art !== gelesen ? gelesen : null);
      return {
        art_code: art,
        bezeichnung: bezeichnung?.slice(0, 120) ?? null,
        betrag: text(zeile.betrag),
        fundstelle: text(zeile.fundstelle),
        schluessel: `mietsache.${i + 1}`,
        name: [MIETSACHENARTEN.get(art) ?? 'Sonstiges', bezeichnung].filter(Boolean).join(' '),
      };
    });
  }
  if (leer(roh.sonstige_miete)) return [];
  return [{
    art_code: 'sonstiges',
    bezeichnung: text(roh.sonstige_miete_bezeichnung),
    betrag: text(roh.sonstige_miete),
    fundstelle: text(roh.sonstige_miete_fundstelle),
    schluessel: 'sonstige_miete',
    name: 'sonstige Miete',
  }];
}

/**
 * In welcher Waehrung die Mietbetraege eines Vertrags stehen. ADR 0219.
 *
 * **Die Zeichen an den Mietbetraegen entscheiden, in beide Richtungen.** Ein
 * Markzeichen an einem Mietbetrag, am Wert oder in seinem Ausschnitt, macht
 * den Vertrag zu einem in Mark, auch gegen ein `EUR` des Fragebogens: am
 * 2026-09-29 lieferte das Modell "1050,00" ohne Waehrung, im Ausschnitt stand
 * "1.050,- DM", und der Vorschlag rechnete die Betraege als Euro. Eine Mark
 * als Euro zu nehmen ist der teure Fehler. Ein Eurozeichen an einem
 * Mietbetrag, und kein Markzeichen, macht ihn zu einem in Euro, auch gegen ein
 * `DM` des Fragebogens. **Nur ohne Zeichen an den Mietbetraegen gilt die
 * Angabe des Fragebogens.**
 *
 * Die Kaution zaehlt hier nicht mit. Sie ist oft die eine Zahl, die seit
 * Vertragsschluss in Mark steht, auch wenn die Miete laengst in Euro gezahlt
 * wird (Issue #315); sie wird fuer sich beurteilt (`markkaution`).
 *
 * Null heisst: nichts zu erkennen. Dann gilt wie bisher Euro — die Waehrung
 * aus dem Datum zu schliessen, waere geraten.
 */
export function waehrungDesVertrags(roh: Partial<RohMietvertrag>): 'EUR' | 'DM' | null {
  let mark = false;
  let euro = false;
  for (const [wert, stelle] of mietbetraege(roh)) {
    const z = waehrungDesBetrags(wert, stelle);
    mark ||= z.mark;
    euro ||= z.euro;
  }
  if (mark) return 'DM';
  if (euro) return 'EUR';
  return roh.waehrung === 'DM' || roh.waehrung === 'EUR' ? roh.waehrung : null;
}

/**
 * Ob eine Kaution in Mark steht: nach ihrem eigenen Wert und Ausschnitt, und
 * wo dort keine Waehrung steht, nach dem Vertrag.
 */
function kautionInMark(roh: Partial<RohMietvertrag>, vertragInMark: boolean): boolean {
  const wert = typeof roh.kaution === 'string' ? roh.kaution : '';
  if (leer(wert)) return false;
  // Am Wert selbst gilt auch die bisherige Lesart von `dmPfennig`: "3520 dm".
  if (MARK_VORN.test(wert) || MARK_HINTEN.test(wert)) return true;
  const z = waehrungDesBetrags(roh.kaution, roh.kaution_fundstelle);
  if (z.mark) return true;
  if (z.euro) return false;
  return vertragInMark;
}

/**
 * Die Kaution in Mark, in Pfennig und zum amtlichen Kurs in Cent, oder null,
 * wenn sie nicht in Mark steht. `pfennig` ist null, wenn sie in Mark steht,
 * die Zahl aber nicht zu lesen ist. Fuer die Gegenrechnung und fuer den
 * Vorschlag zu einer Lesung von vor ADR 0219 (lib/server/vertragsvorschlag.ts).
 */
export function markkaution(
  roh: Partial<RohMietvertrag>,
  vertragInMark: boolean,
): { pfennig: number | null; cent: number | null } | null {
  if (!kautionInMark(roh, vertragInMark)) return null;
  const wert = roh.kaution as string;
  // Ist der Wert nur das Zeichen, steht die Zahl womoeglich im Ausschnitt
  // (Issue #1525, ADR 0455). Ein Wert mit Ziffern wird nicht ersetzt: was
  // dann nicht zu lesen ist, sagt der Befund mit dem gelesenen Wortlaut.
  const pfennig = markbetrag(wert) ?? (/\d/.test(wert) ? null : markbetragImAusschnitt(roh.kaution_fundstelle));
  return { pfennig, cent: pfennig === null ? null : dmZuEuroCent(pfennig) };
}

/**
 * Der Hinweis, wenn nur die Kaution in Mark steht und an den Mietbetraegen
 * gar keine Waehrung. Dann kann auch die Miete in Mark stehen — sagen laesst
 * sich das nicht, und aus dem Datum zu schliessen waere geraten. Der Vermieter
 * sieht nach. Null, wenn der Vertrag ohnehin in Mark steht, die Kaution nicht,
 * oder an einem Mietbetrag eine Waehrung steht. ADR 0219.
 */
export function markkautionOhneMietwaehrung(roh: Partial<RohMietvertrag>): Befund | null {
  if (waehrungDesVertrags(roh) === 'DM') return null;
  if (!kautionInMark(roh, false)) return null;
  const miete = mietbetraege(roh);
  if (miete.length === 0) return null;
  if (miete.some(([wert, stelle]) => {
    const z = waehrungDesBetrags(wert, stelle);
    return z.mark || z.euro;
  })) return null;
  return {
    feld: 'kaltmiete',
    gewicht: 'leicht',
    art: 'vertrag_waehrung_offen',
    herkunft: HERKUNFT.vertrag_waehrung_offen,
    text: 'Die Kaution steht im Vertrag in DM, bei der Miete steht keine Währung. Steht auch die Miete '
      + 'in DM, ist sie nicht als Euro zu übernehmen. Sehen Sie auf dem Dokument nach.',
  };
}

/*
 * "zzgl. MwSt.", "zzgl. ges. MwSt.", "zuzueglich der gesetzlichen
 * Mehrwertsteuer", "zzgl. derzeit 19 % MwSt.", "zzgl. USt." Gemessen am
 * Pachtvertrag vom 2026-10-08 (Issue #937).
 */
const MEHRWERTSTEUER =
  /(?:\b(?:zzgl\.?|zuz(?:ü|ue)glich)|(?:^|[\s(])\+)\s*(?:der\s+)?(?:jeweils\s+)?(?:(?:ges\.?|gesetzl(?:\.|ich(?:e[nrs]?)?)?|g(?:ü|ue)ltigen|derzeit)\s*)*(?:\d{1,2}(?:,\d)?\s*%\s*)?(?:MwSt|Mehrwertsteuer|USt|Umsatzsteuer)\b/i;

/** Eine Zeile, die zur Miete gehoert, und ein Geldbetrag darin (kein Datum). */
const MIETZEILE = /Miete|Pacht|Nebenkosten|Vorauszahlung|Stellplatz|Garage/i;
const GELDBETRAG = /\d,(?:\d{2}|[-‐‑‒–—])|\d{2,}\.[-‐‑‒–—]|€|\bEUR\b/;

/**
 * Ob die Mietbetraege eines Vertrags netto zuzueglich Mehrwertsteuer stehen.
 * Rein, ohne Modell: am Wert oder Ausschnitt eines Mietbetrags, oder, wenn
 * die Seiten zur Hand sind, in einer Zeile mit einem Betrag. ADR 0341.
 */
export function mehrwertsteuerVereinbart(roh: Partial<RohMietvertrag>, seitentexte: readonly string[] = []): boolean {
  if (mietbetraege(roh).some(([wert, stelle]) => [wert, stelle].some((w) => typeof w === 'string' && MEHRWERTSTEUER.test(w)))) {
    return true;
  }
  // In einer Zeile der Seite nur, wenn sie zur Miete gehoert: "Mahnkosten
  // 5,00 € zzgl. MwSt." macht keinen Mietvertrag mit Mehrwertsteuer.
  return seitentexte.some((text) => text.split('\n')
    .some((z) => MEHRWERTSTEUER.test(z) && MIETZEILE.test(z) && GELDBETRAG.test(z)));
}

/**
 * Der Hinweis, dass Mehrwertsteuer vereinbart ist (ADR 0341). Leicht: es fehlt
 * nichts, gesagt wird nur, was im Vertrag steht und nirgends gefuehrt wird.
 * Wortlaut offen, Meldungsdurchsicht.
 */
export function mehrwertsteuerbefund(): Befund {
  return {
    feld: 'kaltmiete',
    gewicht: 'leicht',
    art: 'vertrag_mehrwertsteuer',
    herkunft: HERKUNFT.vertrag_mehrwertsteuer,
    // Seit Issue #1317 (Notiz 28) aus dem Katalog.
    text: satzZu('vertrag_mehrwertsteuer', {}),
  };
}

/** Ein Mietbetrag in Mark: was auf dem Blatt steht, und der Betrag zum amtlichen Kurs. */
export type Markvorschlag = { pfennig: number; cent: number };

/**
 * Die Umrechnung der Mietbetraege eines Vertrags in Mark, als Vorschlag am
 * leeren Feld. ADR 0343. Rein.
 *
 * Nur, wo das Markzeichen **an der Zahl** steht, am Wert oder in seinem
 * Ausschnitt (Punkt 2); steht der Vertrag nur nach der Angabe des
 * Fragebogens in Mark, gibt es keinen. Eine Zahl, die sich nicht lesen
 * laesst, bekommt keinen. Schluessel wie die Verankerung: `kaltmiete`,
 * `vorauszahlung_betriebskosten`, `vorauszahlung_heizkosten`, `mietsache.N`.
 */
export function markvorschlaege(roh: Partial<RohMietvertrag>): Record<string, Markvorschlag> {
  const ergebnis: Record<string, Markvorschlag> = {};
  if (waehrungDesVertrags(roh) !== 'DM') return ergebnis;
  const felder: [string, unknown, unknown][] = [
    ['kaltmiete', roh.kaltmiete, roh.kaltmiete_fundstelle],
    ['vorauszahlung_betriebskosten', roh.vorauszahlung_betriebskosten, roh.vorauszahlung_betriebskosten_fundstelle],
    ['vorauszahlung_heizkosten', roh.vorauszahlung_heizkosten, roh.vorauszahlung_heizkosten_fundstelle],
    ...mietsachenAus(roh).map((s): [string, unknown, unknown] => [s.schluessel, s.betrag, s.fundstelle]),
  ];
  for (const [schluessel, wert, stelle] of felder) {
    if (typeof wert !== 'string' || leer(wert)) continue;
    const amWert = MARK_VORN.test(wert) || MARK_HINTEN.test(wert);
    if (!amWert && !waehrungDesBetrags(wert, stelle).mark) continue;
    const pfennig = markbetrag(wert);
    if (pfennig === null || pfennig <= 0) continue;
    ergebnis[schluessel] = { pfennig, cent: dmZuEuroCent(pfennig) };
  }
  return ergebnis;
}

/**
 * Der Hinweis an einem Vertrag in Mark. Ein Satz fuer beide Wege, ADR 0219,
 * und nur an der Kaltmiete (ADR 0455). Seit #1525 zwei kurze Saetze: dass
 * nicht als Euro uebernommen wird, sagt der Vorschlag am Feld selbst
 * („Vertrag in DM“), und „Tragen Sie sie selbst ein“ widersprach dem Knopf
 * zum Uebernehmen der Umrechnung daneben (ADR 0343).
 */
export function markbefund(): Befund {
  return {
    feld: 'kaltmiete',
    gewicht: 'leicht',
    art: 'vertrag_waehrung_dm',
    herkunft: HERKUNFT.vertrag_waehrung_dm,
    text: 'Der Vertrag steht in DM. Die heutige Miete steht meist in einer späteren Mietanpassung.',
  };
}

/** Die drei Antworten des Fragebogens auf die Befristung. ADR 0219. */
export const BEFRISTUNGEN = ['unbefristet', 'befristet', 'unklar'] as const;
export type Befristung = (typeof BEFRISTUNGEN)[number];

/** Die Befristung, wenn sie eine der drei Antworten ist; sonst null. */
export function befristungAus(wert: unknown): Befristung | null {
  if (typeof wert !== 'string') return null;
  const w = wert.trim();
  return (BEFRISTUNGEN as readonly string[]).includes(w) ? (w as Befristung) : null;
}

/** TT.MM.JJJJ fuer die Saetze. Ein Wert, der kein Datum ist, bleibt, wie er ist. */
export function datumAlsText(iso: string): string {
  const treffer = DATUM.exec(iso);
  return treffer ? `${treffer[3]}.${treffer[2]}.${treffer[1]}` : iso;
}

/** Welche Felder des Vertrags gefuellt sind, fuer die Vollstaendigkeitspruefung. */
function vorhandeneFelderMietvertrag(roh: RohMietvertrag): Set<string> {
  const da = new Set<string>();
  const merke = (feld: string, wert: string | null) => {
    if (!leer(wert)) da.add(feld);
  };
  merke('vermieter', roh.vermieter);
  merke('objekt_strasse', roh.objekt_strasse);
  merke('objekt_hausnummer', roh.objekt_hausnummer);
  merke('objekt_plz', roh.objekt_plz);
  merke('objekt_ort', roh.objekt_ort);
  merke('einheit_lage', roh.einheit_lage);
  merke('einheit_etage', roh.einheit_etage);
  merke('zimmer', roh.zimmer);
  merke('wohnflaeche_m2', roh.wohnflaeche_m2);
  merke('nutzungsart', roh.nutzungsart);
  merke('mietbeginn', roh.mietbeginn);
  merke('mietende', roh.mietende);
  merke('kaltmiete', roh.kaltmiete);
  merke('vorauszahlung_betriebskosten', roh.vorauszahlung_betriebskosten);
  merke('vorauszahlung_heizkosten', roh.vorauszahlung_heizkosten);
  if (mietsachenAus(roh).some((s) => !leer(s.betrag))) da.add('mietsachen');
  merke('gesamtmiete', roh.gesamtmiete);
  merke('kaution', roh.kaution);
  merke('mieter_iban', roh.mieter_iban);
  merke('mieter_email', roh.mieter_email);
  merke('mieter_telefon', roh.mieter_telefon);
  merke('personenzahl_bei_einzug', roh.personenzahl_bei_einzug);
  // Seit ADR 0219. Beide nur, wenn sie eine der erlaubten Antworten sind.
  if (befristungAus(roh.befristung) !== null) da.add('befristung');
  if (roh.waehrung === 'EUR' || roh.waehrung === 'DM') da.add('waehrung');

  // Ein Mieter zaehlt nur mit Nachnamen: der Vorname allein traegt keine
  // Abrechnung, und ADR 0064 macht den Nachnamen zum Pflichtfeld.
  if ((roh.mieter ?? []).some((m) => !leer(m.nachname))) da.add('mieter');
  if ((roh.umlagevereinbarung ?? []).some((u) => !leer(u.text))) da.add('umlagevereinbarung');
  if ((roh.verteilerschluessel ?? []).some((v) => !leer(v.schluessel_text))) da.add('verteilerschluessel');
  return da;
}

/**
 * Wie eine mitvermietete Zeile in einem Satz an sie heisst: bei `sonstiges`
 * das Wort vom Blatt ("Elektrogeräte-Ablöse"), sonst Art und Lage
 * ("Garage Nr. 4").
 */
export function zeilenname(zeile: Pick<Mietsachenzeile, 'art_code' | 'bezeichnung' | 'name'>): string {
  return zeile.art_code === 'sonstiges' && zeile.bezeichnung ? zeile.bezeichnung : zeile.name;
}

/**
 * Der leise Hinweis an einer Zeile, die als Einmalzahlung nicht zur Miete
 * zaehlt. Beantwortbar: der Vermieter kann widersprechen. ADR 0257, Punkt 3.
 */
export function einmalzahlungsbefund(
  zeile: Pick<Mietsachenzeile, 'art_code' | 'bezeichnung' | 'name' | 'schluessel'>,
  cent: number | null,
): Befund {
  return {
    feld: zeile.schluessel,
    gewicht: 'leicht',
    art: 'vertrag_einmalzahlung',
    herkunft: HERKUNFT.vertrag_einmalzahlung,
    bezug: zeilenbezug(zeile.schluessel, cent),
    text: `„${zeilenname(zeile)}“${cent === null ? '' : ` (${inEuro(cent)})`} ist eine einmalige Zahlung `
      + 'und zählt nicht zur Miete.',
  };
}

/**
 * Wie pruefe(), aber fuer einen Mietvertrag.
 *
 * `feste` wie bei `pruefeEigeneAbrechnung` (ADR 0321, Punkt 3): steht die Art
 * fest, ist es ein Mietvertrag, auch wenn das Feld `dokumentart` des
 * Fragebogens etwas anderes sagt; das wird ein leichter Hinweis.
 *
 * `stehtDa` sagt, ob ein Betrag auf dem Blatt steht (ADR 0437). Ist einer der
 * Mietbetraege gerechnet, zaehlt eine bestandene Summenprobe nicht zur
 * Konfidenz: sie besteht dann mit der Rechnung des Modells. Ohne `stehtDa`
 * wie bisher.
 */
export function pruefeMietvertrag(
  roh: RohMietvertrag,
  feste: FesteArt | null = null,
  stehtDa: Blattprobe | null = null,
): GepruefterMietvertrag {
  const befunde: Befund[] = [];
  let gesamt = 0;
  let bestanden = 0;
  const pruefung = (ok: boolean, feld: string, gewicht: Gewicht, art: Befundart, text: string) => {
    gesamt += 1;
    if (ok) bestanden += 1;
    else befunde.push({ feld, gewicht, art, herkunft: HERKUNFT[art], text });
    return ok;
  };

  const istMietvertrag = roh.dokumentart === 'mietvertrag' || (feste !== null && roh.dokumentart !== 'unlesbar');
  // Verneint der Fragebogen die Art selbst, ist sie unklar (ADR 0480, Punkt 3).
  if (verneintDieArt(roh.anmerkung, 'mietvertrag')) befunde.push(befundArtVerneint('mietvertrag'));
  else if (weichtAb(feste, roh.dokumentart, 'mietvertrag')) befunde.push(befundArtWeichtAb());
  const vollstaendigkeit = pruefeVollstaendigkeit('mietvertrag', [...vorhandeneFelderMietvertrag(roh)], true);

  // 0. Die Waehrung, vor jedem Betrag. Steht der Vertrag in Mark, wird keiner
  //    seiner Mietbetraege in Cent umgerechnet: eine Mark ist kein Euro, und
  //    ein umgerechneter Betrag von 1997 ist nicht die Miete von heute. Die
  //    Felder bleiben leer, ein Hinweis sagt warum, und geprueft wird an ihnen
  //    nichts — eine Summenprobe ueber Betraege, die niemand uebernimmt,
  //    hielte den Vermieter nur auf. ADR 0219, entschieden von Lasse am
  //    2026-09-29.
  const waehrung = waehrungDesVertrags(roh);
  const inMark = waehrung === 'DM';

  const betrag = (wert: string | null, feld: string, name: string): number | null => {
    if (leer(wert)) return null;
    if (inMark) return null;
    // "300,-- €" ist dieselbe Zahl wie "300,00 €". ADR 0219.
    const cent = euroZuCent(ohneStrich(ohneWaehrung(ohneKlammerzusatz(wert as string))));
    pruefung(cent !== null, feld, 'schwer', 'vertrag_betrag_unlesbar', `${name} steht da, ist aber nicht als Betrag zu lesen: "${wert}".`);
    return cent;
  };

  const kaltmieteCent = betrag(roh.kaltmiete, 'kaltmiete', 'Die Kaltmiete');
  const vzBetriebskostenCent = betrag(roh.vorauszahlung_betriebskosten, 'vorauszahlung_betriebskosten', 'Die Betriebskostenvorauszahlung');
  const vzHeizkostenCent = betrag(roh.vorauszahlung_heizkosten, 'vorauszahlung_heizkosten', 'Die Heizkostenvorauszahlung');
  // Jede mitvermietete Sache mit ihrem eigenen Betrag und ihrem eigenen
  // Befund, wenn er nicht zu lesen ist. Seit Issue #96 eine Liste; bis dahin
  // stand hier die eine sonstige Miete, und die Summenprobe schlug bei Garage
  // und Keller an.
  const sachen = mietsachenAus(roh).map((s) => ({
    ...s,
    cent: betrag(s.betrag, s.schluessel, s.schluessel === 'sonstige_miete' ? 'Die sonstige Miete' : `Der Betrag für ${s.name}`),
  }));
  const sachenMitBetrag = sachen.filter((s): s is typeof s & { cent: number } => s.cent !== null);
  // Abstellplaetze ohne eigenen Preis (#787): nicht in der Summenprobe, nur
  // als Sache; ein blosser Strich mit Hinweis.
  const ohnePreis = ohnePreisAus(roh, sachen);
  befunde.push(...ohnePreis.befunde);
  const sonstigeMieteCent = sachenMitBetrag.length ? sachenMitBetrag.reduce((summe, s) => summe + s.cent, 0) : null;
  const gesamtmieteCent = betrag(roh.gesamtmiete, 'gesamtmiete', 'Die Gesamtmiete');
  // Die Kaution steht auf Altvertraegen oft in Mark: sie ist die eine Zahl,
  // die sich seit Vertragsschluss nie geaendert hat. Dann ist sie nicht
  // unlesbar, sondern in einer anderen Waehrung, und umgerechnet wird sie
  // hier nach dem amtlichen Kurs. Der umgerechnete Betrag ist ein Vorschlag
  // und nicht der Wert: `kautionCent` bleibt leer, bis der Vermieter ihn
  // uebernimmt (ADR 0084). Issue #315.
  //
  // Seit ADR 0219 zaehlt als Mark auch, was nur im Ausschnitt so steht oder
  // mit dem ganzen Vertrag in Mark steht: das Modell liess das Zeichen am
  // 2026-09-29 beim Wert weg ("2100,00" zum Ausschnitt "2.100,- DM"), und die
  // Kaution ging als 2.100 Euro durch.
  const mark = markkaution(roh, inMark);
  // Ohne eine Ziffer im Wert ist nur das Zeichen gelesen; das ist kein
  // verlesener Betrag, sondern keiner, und ein roter Satz mit „"DM"“ las sich
  // wie ein Fehler der Software (Issue #1525, ADR 0455).
  if (mark !== null && mark.pfennig === null) {
    if (/\d/.test(String(roh.kaution))) {
      pruefung(false, 'kaution', 'schwer', 'vertrag_betrag_unlesbar', `Die Kaution steht da, ist aber nicht als Betrag zu lesen: "${roh.kaution}".`);
    } else {
      pruefung(false, 'kaution', 'leicht', 'vertrag_betrag_unlesbar', 'Die Kaution steht in DM, ihr Betrag war nicht zu lesen. Sehen Sie auf dem Dokument nach.');
    }
  }
  const kautionDm = mark?.pfennig ?? null;
  const kautionCent = mark !== null ? null : betrag(roh.kaution, 'kaution', 'Die Kaution');
  const kautionAusDmCent = mark?.cent ?? null;

  // 1. Die Summenprobe, ADR 0084 und 0125, seit ADR 0257 ohne Einmalzahlungen
  //    und mit einer Frage, wo die Summe genau ohne eine Zeile aufgeht. Sie
  //    steht als eigene Funktion (`summenprobe`), weil der Vorschlag sie mit
  //    den Antworten des Vermieters neu rechnet, auch fuer Vertraege, die vor
  //    ADR 0257 gelesen sind. Eine Zeile mit einem Wort wie "Abloese" zaehlt
  //    nicht (lib/beleg/einmalzahlung.ts) und bekommt ihren leisen Hinweis.
  const einmalig = new Set(sachen.filter((s) => istEinmalzahlung(s)).map((s) => s.schluessel));
  for (const s of sachen) {
    if (einmalig.has(s.schluessel)) befunde.push(einmalzahlungsbefund(s, s.cent));
  }
  // Netto zuzueglich Mehrwertsteuer (ADR 0341): gesagt wird es, gefuehrt
  // nicht, und die Summenprobe rechnet netto.
  const mwst = mehrwertsteuerVereinbart(roh);
  if (mwst) befunde.push(mehrwertsteuerbefund());
  const probe = summenprobe({
    kaltmieteCent,
    vorauszahlungBetriebskostenCent: vzBetriebskostenCent,
    vorauszahlungHeizkostenCent: vzHeizkostenCent,
    sachen: sachenMitBetrag.filter((s) => !einmalig.has(s.schluessel))
      .map((s) => ({ schluessel: s.schluessel, name: s.name, kurz: zeilenname(s), cent: s.cent })),
    gesamtmieteCent,
    brutto: mwst,
  });
  // Eine Probe, die das Modell mit seiner eigenen Rechnung besteht, ist
  // keine (ADR 0437). Gemessen am 2026-10-28: sechs Gesamtmieten, die genau
  // die Summe ihrer Teile waren und nirgends auf dem Blatt standen. Scheitert
  // sie trotzdem, zaehlt das Scheitern: es sagt etwas.
  const mitGerechnetem = stehtDa !== null && gerechneteMietbetraege(
    [
      { feld: 'kaltmiete', name: 'Kaltmiete', cent: kaltmieteCent },
      { feld: 'vorauszahlung_betriebskosten', name: 'Vorauszahlung Betriebskosten', cent: vzBetriebskostenCent },
      { feld: 'vorauszahlung_heizkosten', name: 'Vorauszahlung Heizkosten', cent: vzHeizkostenCent },
      ...sachenMitBetrag.filter((s) => !einmalig.has(s.schluessel)).map((s) => ({ feld: s.schluessel, name: s.name, cent: s.cent })),
    ],
    { feld: 'gesamtmiete', name: 'Gesamtmiete', cent: gesamtmieteCent },
    stehtDa,
  ).size > 0;
  if (probe.geprueft && !(mitGerechnetem && probe.bestanden)) {
    gesamt += 1;
    if (probe.bestanden) bestanden += 1;
  }
  befunde.push(...probe.befunde);
  const kaltmieteRechnerischCent = probe.kaltmieteRechnerischCent;

  // 1b. Hier stand vom 2026-09-19 bis zum selben Tag ein leichter Befund, der
  //     sagte, die sonstige Miete werde gelesen und nirgends gespeichert. Sein
  //     Grund ist mit ADR 0126 entfallen: der Betrag geht jetzt in die
  //     Mietstufe und in den Abgleich der Zahlungseingaenge. Einen Hinweis auf
  //     etwas stehen zu lassen, das nicht mehr stimmt, waere schlimmer als
  //     keiner. Was offen bleibt, ist die Garage als **Sache** im Haus --
  //     Issue #96 --, und davon merkt dieses Blatt nichts.

  // 2. Die Pruefziffer der IBAN.
  if (!leer(roh.mieter_iban)) {
    pruefung(
      istIban(roh.mieter_iban),
      'mieter_iban',
      'leicht',
      'vertrag_iban_pruefziffer',
      'Die gelesene IBAN besteht ihre eigene Prüfziffer nicht. Sehr wahrscheinlich ist eine Ziffer verlesen.',
    );
  }

  // 3. Die Kautionsgrenze. Sie faengt zwei verschiedene Dinge, und der Satz
  //    sagt beide: eine verlesene Ziffer und eine unwirksame Klausel. Deshalb
  //    leicht und nicht schwer — das Gelesene wird dadurch nicht fragwuerdig.
  //    Die Grenze selbst steht seit dem 2026-10-16 in lib/kaution.ts, dieselbe
  //    fuer das von Hand erfasste Mietverhaeltnis (#1178, Punkt 2).
  if (kautionCent !== null && kaltmieteCent !== null && kautionsgrenzeCent(kaltmieteCent) !== null) {
    pruefung(
      !kautionUeberGrenze(kautionCent, kaltmieteCent),
      'kaution',
      'leicht',
      'vertrag_kaution_hoch',
      `Die Kaution ist ${inEuro(kautionCent)} bei ${inEuro(kaltmieteCent)} Kaltmiete, also mehr als drei Monatsmieten. Entweder ist eine Ziffer verlesen, oder die Klausel ist nach § 551 BGB unwirksam.`,
    );
  }

  // 4. Die Zeitspanne in sich.
  if (!leer(roh.mietbeginn)) {
    pruefung(istDatum(roh.mietbeginn), 'mietbeginn', 'schwer', 'vertrag_beginn_unlesbar', `Der Mietbeginn ist kein Datum: "${roh.mietbeginn}".`);
  }
  if (!leer(roh.mietende)) {
    const endeIstDatum = pruefung(istDatum(roh.mietende), 'mietende', 'leicht', 'vertrag_ende_unlesbar', `Das Mietende ist kein Datum: "${roh.mietende}".`);
    if (endeIstDatum && istDatum(roh.mietbeginn)) {
      pruefung(
        (roh.mietende as string) >= (roh.mietbeginn as string),
        'mietende',
        'schwer',
        'vertrag_ende_vor_beginn',
        'Das Mietende liegt vor dem Mietbeginn.',
      );
    }
  }

  // 4b. Befristung und Mietende. Seit ADR 0219 fragt der Fragebogen, ob der
  //     Vertrag auf unbestimmte Zeit laeuft, und nennt die Stelle, an der das
  //     Kreuz oder die Streichung steht. Ein unbefristeter Vertrag mit einem
  //     Mietende sind zwei getrennt gelesene Angaben, von denen eine falsch
  //     ist — und ein falsches Ende beendet das Mietverhaeltnis im Bestand.
  //     Welche falsch ist, sagt die Probe nicht.
  const befristung = befristungAus(roh.befristung);
  if ((befristung === 'unbefristet' || befristung === 'befristet') && istDatum(roh.mietende)) {
    pruefung(
      befristung === 'befristet',
      'mietende',
      'schwer',
      'vertrag_befristung_widerspruch',
      `Der Vertrag ist als unbefristet gelesen, nennt aber ein Mietende (${datumAlsText(roh.mietende as string)}). `
        + 'Eines von beiden ist falsch gelesen; sehen Sie auf dem Dokument nach.',
    );
  }

  // 5. Die Wohnflaeche. Keine Arithmetik, nur eine Schranke — aber die Zahl
  //    traegt jede spaetere Umlage, und eine verrutschte Stelle faellt sonst
  //    erst in der Abrechnung auf.
  const flaeche = flaecheZuHundertstel(roh.wohnflaeche_m2);
  if (!leer(roh.wohnflaeche_m2)) {
    pruefung(
      flaeche !== null && flaeche > 0,
      'wohnflaeche_m2',
      'schwer',
      'vertrag_flaeche_unlesbar',
      `Die Wohnfläche steht da, ist aber nicht als Zahl zu lesen: "${roh.wohnflaeche_m2}".`,
    );
    if (flaeche !== null && flaeche > 0) {
      pruefung(
        flaeche >= 800 && flaeche <= 100000,
        'wohnflaeche_m2',
        'leicht',
        'vertrag_flaeche_ungewoehnlich',
        `Die gelesene Wohnfläche ist ${flaeche / 100} Quadratmeter. Das ist für eine Einheit ungewöhnlich. Sehen Sie nach, ob eine Stelle verrutscht ist.`,
      );
    }
  }

  // 6. Der Mieter. Ohne Nachnamen traegt die Abrechnung keinen Empfaenger.
  const mieterMitNamen = (roh.mieter ?? []).filter((m) => !leer(m.nachname));
  pruefung(
    mieterMitNamen.length > 0,
    'mieter',
    'schwer',
    'vertrag_kein_mieter',
    'Auf dem Vertrag ist kein Mieter mit Nachnamen zu lesen.',
  );

  // Der Hinweis auf die Mark steht neben den Pruefungen und zaehlt nicht in
  // die Konfidenz: er sagt nicht, dass etwas schlecht gelesen oder widerlegt
  // ist, sondern warum die Betraege leer sind. ADR 0219.
  if (inMark) befunde.push(markbefund());

  return {
    form: 'mietvertrag',
    istMietvertrag,
    ausgang: vollstaendigkeit.ausgang,
    fehlend: vollstaendigkeit.fehlend,
    mietbeginn: leer(roh.mietbeginn) ? null : roh.mietbeginn,
    mietende: leer(roh.mietende) ? null : roh.mietende,
    wohnflaecheHundertstel: flaeche,
    kaltmieteCent,
    kaltmieteRechnerischCent,
    vorauszahlungBetriebskostenCent: vzBetriebskostenCent,
    vorauszahlungHeizkostenCent: vzHeizkostenCent,
    sonstigeMieteCent,
    // Die Bezeichnung einer einzigen Sache; bei mehreren steht sie je Sache.
    sonstigeMieteBezeichnung: sachen.length === 1 ? sachen[0].bezeichnung : null,
    mietsachen: [
      ...sachen.map((s) => ({
        art_code: s.art_code, bezeichnung: s.bezeichnung, betragCent: s.cent, schluessel: s.schluessel,
      })),
      // Ohne eigenen Preis: in keiner Summe, nur als Sache (#787).
      ...ohnePreis.sachen,
    ],
    kautionCent,
    kautionDmPfennig: kautionDm,
    kautionAusDmCent,
    waehrung,
    befristung,
    mieter: mieterMitNamen.length,
    hatUmlagevereinbarung: (roh.umlagevereinbarung ?? []).some((u) => !leer(u.text)),
    befunde,
    konfidenz: konfidenzAus(bestanden, gesamt, befunde),
  };
}

// --- Die Mietanpassung -------------------------------------------------------
//
// Das vierte Ausgabeschema, nach ADR 0085. Ein Schreiben, das Miete oder
// Vorauszahlung eines bestehenden Mietverhaeltnisses ab einem Stichtag
// aendert. Es traegt keine Kostenzeile und keine Positionssumme; was es
// hergibt, sind zwei Summenproben und eine Handvoll Plausibilitaeten:
//
//   1. Steht eine Gesamtzahlung da, alt oder neu, muss sie die Summe der
//      jeweiligen Betraege sein. Das ist dieselbe Probe wie beim Vertrag.
//   2. Mindestens ein neuer Betrag muss lesbar sein. Ein Anpassungsschreiben
//      ohne neuen Betrag ist keines — oder es wurde die falsche Spalte gelesen.
//   3. Alt und neu duerfen nicht dasselbe sein, wo beide dastehen.
//   4. Der Stichtag ist ein Datum, und die Zustimmung liegt nicht vor dem
//      Schreiben.
//
// Seit ADR 0226 drei Regeln mehr, alle aus dem Durchlauf vom 2026-09-29:
//
//   5. Ein Betrag "zuzueglich Nebenkosten" ist die Kaltmiete und keine
//      Gesamtzahlung, auch wenn er unter der Gesamtmiete gelesen wurde. Zwei
//      Schreiben ("Erhoehung um 50 EUR auf 590 EUR zuzueglich Nebenkosten")
//      kamen so ohne jeden neuen Betrag an, den eine Stufe haette tragen
//      koennen, und die Probe 2 liess sie durch, weil sie die Gesamtmiete
//      mitzaehlt.
//   6. Der Erhoehungsbetrag wird gelesen, wo er dasteht, und nie gerechnet.
//      Er ist eine Angabe und keine Rechengroesse: aus ihm entsteht keine
//      Stufe.
//   7. Eine Mark wird nie als Euro gelesen, wie beim Vertrag (ADR 0219).
//
// Was hier NICHT geprueft wird, mit Absicht: ob die Erhoehung nach Hoehe oder
// Frist zulaessig ist. Das ist eine Aussage zum Mietrecht, und die ist nach
// AGENTS.md vorher in docs/fachwissen/ zu pruefen. Die Differenz alt zu neu
// wird ausgegeben; was sie bedeutet, sagt jemand anderes.

export type RohMietanpassung = {
  dokumentart: string | null;
  anmerkung: string | null;
  anlass: string | null;
  vermieter: string | null;
  mieter: RohMieter[] | null;
  objekt_strasse: string | null;
  objekt_hausnummer: string | null;
  objekt_plz: string | null;
  objekt_ort: string | null;
  einheit_lage: string | null;
  schreiben_datum: string | null;
  gilt_ab: string | null;
  kaltmiete_alt: string | null;
  kaltmiete_neu: string | null;
  vorauszahlung_betriebskosten_alt: string | null;
  vorauszahlung_betriebskosten_neu: string | null;
  vorauszahlung_heizkosten_alt: string | null;
  vorauszahlung_heizkosten_neu: string | null;
  gesamtmiete_alt: string | null;
  gesamtmiete_neu: string | null;
  zustimmung_erforderlich: boolean | null;
  zustimmung_datum: string | null;
  /**
   * Seit ADR 0226: der Erhoehungsbetrag, wo er dasteht ("um 50,00 EUR auf
   * 590,00 EUR"), und ob das Schreiben die Miete nur bestaetigt. Eine Lesung
   * von davor kennt beide nicht.
   */
  erhoehung_betrag?: string | null;
  nur_bestaetigung?: boolean | null;
  /** Die woertlichen Ausschnitte, je Kopffeld. Fuer verankerung.ts, optional. */
  vermieter_fundstelle?: string | null;
  anschrift_fundstelle?: string | null;
  einheit_lage_fundstelle?: string | null;
  schreiben_datum_fundstelle?: string | null;
  gilt_ab_fundstelle?: string | null;
  kaltmiete_alt_fundstelle?: string | null;
  kaltmiete_neu_fundstelle?: string | null;
  vorauszahlung_betriebskosten_alt_fundstelle?: string | null;
  vorauszahlung_betriebskosten_neu_fundstelle?: string | null;
  vorauszahlung_heizkosten_alt_fundstelle?: string | null;
  vorauszahlung_heizkosten_neu_fundstelle?: string | null;
  gesamtmiete_alt_fundstelle?: string | null;
  gesamtmiete_neu_fundstelle?: string | null;
  erhoehung_betrag_fundstelle?: string | null;
  zustimmung_fundstelle?: string | null;
  /**
   * Seit ADR 0392: weitere eigene Schreiben in derselben Datei, je Schreiben
   * ein Eintrag mit den Feldern eines Schreibens (Datum, Stichtag, Betraege,
   * Zustimmung) und ihren Fundstellen. Die Felder oben gehoeren dann nur zum
   * ersten. Gegengerechnet wird jedes fuer sich (`briefeAus`,
   * lib/beleg/briefe.ts); diese Funktion sieht die Liste nicht an. Eine
   * Lesung von davor kennt sie nicht.
   */
  weitere_schreiben?: Record<string, unknown>[] | null;
  /** Seit ADR 0479; fehlt an einer Lesung von davor. */
  mietsachen?: RohAnpassungssache[] | null;
};

/** Eine mitvermietete Sache im Schreiben, alt und neu. ADR 0479, Punkt 7. */
export type RohAnpassungssache = {
  art: string | null;
  betrag_alt: string | null;
  betrag_alt_fundstelle: string | null;
  betrag_neu: string | null;
  /** Die Fundstelle des neuen Betrags. */
  fundstelle: string | null;
};

/** Eine gelesene Sache der Mietanpassung in Cent. Null heisst: in dieser Spalte nicht genannt. */
export type Anpassungssache = { art_code: string; alt_cent: number | null; neu_cent: number | null };

/** Die Anlaesse, die das Schema nennt. Alles andere wird zu `sonstiges`. */
export const ANLAESSE = [
  'mieterhoehung', 'vorauszahlungsanpassung', 'modernisierung', 'indexmiete', 'staffelmiete', 'sonstiges',
] as const;
export type Anlass = (typeof ANLAESSE)[number];

export type GepruefteMietanpassung = {
  /** Welcher Fragebogen dieses Ergebnis erzeugt hat. Siehe ADR 0083. */
  form: 'mietanpassung';
  istMietanpassung: boolean;
  ausgang: Ausgang;
  fehlend: { feld: string; wozu: string }[];
  anlass: Anlass | null;
  schreibenDatum: string | null;
  /** Der Stichtag. Ohne ihn hat die neue Stufe keinen Anfang. */
  giltAb: string | null;
  kaltmieteAltCent: number | null;
  kaltmieteNeuCent: number | null;
  vorauszahlungBetriebskostenAltCent: number | null;
  vorauszahlungBetriebskostenNeuCent: number | null;
  vorauszahlungHeizkostenAltCent: number | null;
  vorauszahlungHeizkostenNeuCent: number | null;
  gesamtmieteAltCent: number | null;
  gesamtmieteNeuCent: number | null;
  /**
   * Um wieviel die Kaltmiete steigt, in Cent. Nur gesetzt, wenn beide
   * Betraege gelesen wurden. Eine Differenz und keine Quote: ob sie zulaessig
   * ist, ist eine Frage des Mietrechts und wird hier nicht beantwortet.
   */
  kaltmieteDifferenzCent: number | null;
  /**
   * Der Erhoehungsbetrag, wie er auf dem Blatt steht, in Cent: "um 50,00 EUR"
   * wird 5000. Null, wo keiner dasteht. Seit ADR 0226; fehlt an einer Lesung
   * von davor. Anders als `kaltmieteDifferenzCent` gelesen und nicht
   * gerechnet, und aus ihm entsteht keine Stufe.
   */
  erhoehungCent?: number | null;
  /**
   * Das Schreiben bestaetigt nur die geltende Miete und aendert nichts. Dann
   * gilt als Stichtag das Datum des Schreibens, wenn es keinen eigenen nennt
   * (ADR 0226). Seit ADR 0226; fehlt an einer Lesung von davor.
   */
  nurBestaetigung?: boolean;
  /**
   * Die Betraege stehen in Mark und sind deshalb leer, ausser denen, an denen
   * ausdruecklich Euro steht. Seit ADR 0226.
   */
  inMark?: boolean;
  zustimmungErforderlich: boolean | null;
  zustimmungDatum: string | null;
  /**
   * Die mitvermieteten Sachen mit Betrag, in der Reihenfolge des Blattes
   * (ADR 0479, Punkt 7). Fehlt an einer Lesung von davor.
   */
  sachen?: Anpassungssache[];
  /** Wieviele Personen das Schreiben als Mieter nennt. */
  mieter: number;
  befunde: Befund[];
  konfidenz: number;
};

/** Welche Felder des Schreibens gefuellt sind, fuer die Vollstaendigkeitspruefung. */
function vorhandeneFelderMietanpassung(roh: RohMietanpassung): Set<string> {
  const da = new Set<string>();
  const merke = (feld: string, wert: string | null | undefined) => {
    if (!leer(wert)) da.add(feld);
  };
  merke('anlass', roh.anlass);
  merke('vermieter', roh.vermieter);
  merke('objekt_strasse', roh.objekt_strasse);
  merke('objekt_hausnummer', roh.objekt_hausnummer);
  merke('objekt_plz', roh.objekt_plz);
  merke('objekt_ort', roh.objekt_ort);
  merke('einheit_lage', roh.einheit_lage);
  merke('schreiben_datum', roh.schreiben_datum);
  merke('gilt_ab', roh.gilt_ab);
  // Eine reine Bestaetigung ohne eigenen Stichtag hat ihren im Datum des
  // Schreibens (ADR 0226). Er fehlt dann nicht.
  if (roh.nur_bestaetigung === true && leer(roh.gilt_ab) && istDatum(roh.schreiben_datum)) da.add('gilt_ab');
  merke('kaltmiete_alt', roh.kaltmiete_alt);
  merke('kaltmiete_neu', roh.kaltmiete_neu);
  merke('vorauszahlung_betriebskosten_alt', roh.vorauszahlung_betriebskosten_alt);
  merke('vorauszahlung_betriebskosten_neu', roh.vorauszahlung_betriebskosten_neu);
  merke('vorauszahlung_heizkosten_alt', roh.vorauszahlung_heizkosten_alt);
  merke('vorauszahlung_heizkosten_neu', roh.vorauszahlung_heizkosten_neu);
  merke('gesamtmiete_alt', roh.gesamtmiete_alt);
  merke('gesamtmiete_neu', roh.gesamtmiete_neu);
  merke('erhoehung_betrag', roh.erhoehung_betrag);
  merke('zustimmung_datum', roh.zustimmung_datum);
  if (roh.zustimmung_erforderlich !== null && roh.zustimmung_erforderlich !== undefined) da.add('zustimmung_erforderlich');
  if (roh.nur_bestaetigung !== null && roh.nur_bestaetigung !== undefined) da.add('nur_bestaetigung');
  if ((roh.mieter ?? []).some((m) => !leer(m.nachname))) da.add('mieter');
  return da;
}

/*
 * "zuzueglich Nebenkosten" und seine Schreibweisen, direkt hinter einem
 * Betrag: "590,00 EUR zuzueglich Nebenkosten", "EUR 620,00 zusaetzlich NK",
 * "700,- zzgl. BK", "340,00 + Nebenkosten". Gemessen am 2026-09-29 stand auf
 * allen sieben Schreiben "zusaetzlich" und nicht "zuzueglich". ADR 0226.
 */
const ZUSCHLAG = String.raw`(?:zuz(?:ü|ue|u)?gl(?:ich|\.)?|zzgl\.?|zus(?:ä|ae|a)tzl(?:ich|\.)|plus|\+)`;
const NEBENKOSTEN = String.raw`(?:der\s+|den\s+|die\s+)?(?:NK|BK|HK|Neben\s*kosten\w*|Betriebs\s*kosten\w*|Heiz(?:ungs)?\s*kosten\w*|Vorauszahlung\w*)(?![A-Za-zÄÖÜäöüß])`;
const BETRAG_MIT_ZUSCHLAG = new RegExp(
  String.raw`(\d[\d.']*(?:,(?:\d+|\s*[-‐‑‒–—]{1,2}))?)[\s|*_]*(?:€|EUR(?:O)?|Euro)?[\s|*_]*`
    + `${ZUSCHLAG}\\s*${NEBENKOSTEN}`,
  'gi',
);

/**
 * Ob dieser Betrag "zuzueglich Nebenkosten" dasteht: in seinem Ausschnitt
 * steht hinter genau dieser Zahl die Wendung. Dann ist er die Kaltmiete und
 * keine Gesamtzahlung. ADR 0226.
 *
 * Verlangt wird die Wendung **hinter dem Betrag selbst** und nicht irgendwo im
 * Ausschnitt: eine Gesamtzahlung mit ihrer Aufteilung daneben ("600,00, das
 * sind 500,00 + Nebenkosten 100,00") bleibt eine Gesamtzahlung.
 */
export function mitZuschlagDerNebenkosten(wert: string | null | undefined, stelle: string | null | undefined): boolean {
  if (leer(wert)) return false;
  const gesucht = zahlDesBetrags(wert as string);
  if (gesucht === null) return false;
  for (const text of [wert as string, stelle ?? '']) {
    for (const treffer of text.matchAll(BETRAG_MIT_ZUSCHLAG)) {
      if (zahlDesBetrags(treffer[1]) === gesucht) return true;
    }
  }
  return false;
}

/**
 * Wie pruefe(), aber fuer ein Anpassungsschreiben.
 *
 * `feste` wie bei `pruefeMietvertrag` (ADR 0321, Punkt 3). Der Anlass ist
 * #785: ein Schreiben mit der Betreffzeile "Betriebskostenabrechnung", das
 * die Vorauszahlung ab einem Stichtag aendert, ist nach der Regel eine
 * Mietanpassung, auch wenn der Fragebogen es anders nennt.
 *
 * `stehtDa` wie bei `pruefeMietvertrag` (ADR 0437): ein gerechneter Betrag
 * gilt hier als nicht gelesen. Ohne `stehtDa` wie bisher.
 */
export function pruefeMietanpassung(
  roh: RohMietanpassung,
  feste: FesteArt | null = null,
  stehtDa: Blattprobe | null = null,
): GepruefteMietanpassung {
  const befunde: Befund[] = [];
  let gesamt = 0;
  let bestanden = 0;
  const pruefung = (ok: boolean, feld: string, gewicht: Gewicht, art: Befundart, text: string) => {
    gesamt += 1;
    if (ok) bestanden += 1;
    else befunde.push({ feld, gewicht, art, herkunft: HERKUNFT[art], text });
    return ok;
  };

  const istMietanpassung = roh.dokumentart === 'mietanpassung' || (feste !== null && roh.dokumentart !== 'unlesbar');
  if (verneintDieArt(roh.anmerkung, 'mietanpassung')) befunde.push(befundArtVerneint('mietanpassung'));
  else if (weichtAb(feste, roh.dokumentart, 'mietanpassung')) befunde.push(befundArtWeichtAb());
  const vollstaendigkeit = pruefeVollstaendigkeit('mietanpassung', [...vorhandeneFelderMietanpassung(roh)], true);

  // 7. Die Mark. Steht an einem Betrag, am Wert oder im Ausschnitt, das
  //    Zeichen der Mark, ist das Schreiben eines in Mark: dann bleibt jeder
  //    Betrag leer, an dem nicht ausdruecklich Euro steht. Ein Betrag ohne
  //    Zeichen daneben koennte ebenso Mark sein, und eine Mark als Euro zu
  //    nehmen ist der teure Fehler. Ohne jedes Markzeichen gilt Euro, wie
  //    bisher; die Waehrung aus dem Datum zu schliessen waere geraten.
  const betraege: [string | null | undefined, string | null | undefined][] = [
    [roh.kaltmiete_alt, roh.kaltmiete_alt_fundstelle],
    [roh.kaltmiete_neu, roh.kaltmiete_neu_fundstelle],
    [roh.vorauszahlung_betriebskosten_alt, roh.vorauszahlung_betriebskosten_alt_fundstelle],
    [roh.vorauszahlung_betriebskosten_neu, roh.vorauszahlung_betriebskosten_neu_fundstelle],
    [roh.vorauszahlung_heizkosten_alt, roh.vorauszahlung_heizkosten_alt_fundstelle],
    [roh.vorauszahlung_heizkosten_neu, roh.vorauszahlung_heizkosten_neu_fundstelle],
    [roh.gesamtmiete_alt, roh.gesamtmiete_alt_fundstelle],
    [roh.gesamtmiete_neu, roh.gesamtmiete_neu_fundstelle],
    [roh.erhoehung_betrag, roh.erhoehung_betrag_fundstelle],
  ];
  const inMark = betraege.some(([wert, stelle]) => !leer(wert) && waehrungDesBetrags(wert, stelle).mark);
  if (inMark) {
    befunde.push({
      feld: 'kaltmiete_neu',
      gewicht: 'leicht',
      art: 'anpassung_waehrung_dm',
      herkunft: HERKUNFT.anpassung_waehrung_dm,
      text: 'Die Beträge dieses Schreibens stehen in DM und werden nicht als Euro übernommen. '
        + 'Tragen Sie die neue Miete in Euro selbst ein.',
    });
  }

  const betrag = (
    wert: string | null | undefined, stelle: string | null | undefined, feld: string, name: string,
    gewicht: Gewicht = 'schwer',
  ): number | null => {
    if (leer(wert)) return null;
    if (inMark) {
      const z = waehrungDesBetrags(wert, stelle);
      if (z.mark || !z.euro) return null;
    }
    const cent = euroZuCent(ohneStrich(ohneWaehrung(wert as string)));
    pruefung(cent !== null, feld, gewicht, 'anpassung_betrag_unlesbar', `${name} steht da, ist aber nicht als Betrag zu lesen: "${wert}".`);
    return cent;
  };

  let kaltAlt = betrag(roh.kaltmiete_alt, roh.kaltmiete_alt_fundstelle, 'kaltmiete_alt', 'Die bisherige Kaltmiete');
  let kaltNeu = betrag(roh.kaltmiete_neu, roh.kaltmiete_neu_fundstelle, 'kaltmiete_neu', 'Die neue Kaltmiete');
  let bkAlt = betrag(roh.vorauszahlung_betriebskosten_alt, roh.vorauszahlung_betriebskosten_alt_fundstelle, 'vorauszahlung_betriebskosten_alt', 'Die bisherige Betriebskostenvorauszahlung');
  let bkNeu = betrag(roh.vorauszahlung_betriebskosten_neu, roh.vorauszahlung_betriebskosten_neu_fundstelle, 'vorauszahlung_betriebskosten_neu', 'Die neue Betriebskostenvorauszahlung');
  let hkAlt = betrag(roh.vorauszahlung_heizkosten_alt, roh.vorauszahlung_heizkosten_alt_fundstelle, 'vorauszahlung_heizkosten_alt', 'Die bisherige Heizkostenvorauszahlung');
  let hkNeu = betrag(roh.vorauszahlung_heizkosten_neu, roh.vorauszahlung_heizkosten_neu_fundstelle, 'vorauszahlung_heizkosten_neu', 'Die neue Heizkostenvorauszahlung');
  let gesamtAlt = betrag(roh.gesamtmiete_alt, roh.gesamtmiete_alt_fundstelle, 'gesamtmiete_alt', 'Die bisherige Gesamtzahlung');
  let gesamtNeu = betrag(roh.gesamtmiete_neu, roh.gesamtmiete_neu_fundstelle, 'gesamtmiete_neu', 'Die neue Gesamtzahlung');
  // 6. Leicht und nicht schwer: der Erhoehungsbetrag ist eine Angabe, keine
  //    Grundlage einer Stufe.
  let erhoehung = betrag(roh.erhoehung_betrag, roh.erhoehung_betrag_fundstelle, 'erhoehung_betrag', 'Der Erhöhungsbetrag', 'leicht');
  // 9. Die mitvermieteten Sachen, alt und neu (ADR 0479, Punkt 7). Eine Art
  //    ausserhalb des Katalogs gilt als `sonstiges`.
  const sachen: Anpassungssache[] = (Array.isArray(roh.mietsachen) ? roh.mietsachen : []).map((x, i) => {
    const art = typeof x?.art === 'string' && MIETSACHENARTEN.has(x.art) ? x.art : 'sonstiges';
    const name = `Der Betrag für ${MIETSACHENARTEN.get(art) ?? art}`;
    return {
      art_code: art,
      alt_cent: betrag(x?.betrag_alt, x?.betrag_alt_fundstelle, `mietsache.${i + 1}.alt`, `${name} (bisher)`),
      neu_cent: betrag(x?.betrag_neu, x?.fundstelle, `mietsache.${i + 1}.neu`, `${name} (neu)`),
    };
  }).filter((x) => x.alt_cent !== null || x.neu_cent !== null);
  const sachenAlt = sachen.reduce((summe, x) => summe + (x.alt_cent ?? 0), 0);
  const sachenNeu = sachen.reduce((summe, x) => summe + (x.neu_cent ?? 0), 0);

  // 5. "zuzueglich Nebenkosten" ist die Kaltmiete. Unter der Gesamtmiete
  //    gelesen, wird sie zur Kaltmiete, wo keine gelesen ist, und faellt als
  //    Gesamtzahlung weg: gegen die Summe der Betraege gehalten, gaebe sie
  //    einen Widerspruch, den es nicht gibt.
  if (gesamtNeu !== null && mitZuschlagDerNebenkosten(roh.gesamtmiete_neu, roh.gesamtmiete_neu_fundstelle)) {
    if (kaltNeu === null) kaltNeu = gesamtNeu;
    gesamtNeu = null;
  }
  if (gesamtAlt !== null && mitZuschlagDerNebenkosten(roh.gesamtmiete_alt, roh.gesamtmiete_alt_fundstelle)) {
    if (kaltAlt === null) kaltAlt = gesamtAlt;
    gesamtAlt = null;
  }

  // 8. Gerechnet (ADR 0437). Ein Betrag, der nicht im Text steht und genau
  //    aus anderen folgt, die dort stehen, gilt als nicht gelesen: er wird
  //    nicht uebernommen und zaehlt in keiner Probe. Gemessen am 2026-10-28:
  //    acht von zehn Erhoehungsbetraegen waren neue minus alte Kaltmiete und
  //    standen nirgends. Der Erhoehungsbetrag bekommt keinen Satz; an seiner
  //    Stelle nennt der Vorschlag die Differenz, die das System selbst
  //    rechnet (`erhoehung_gerechnet_cent` in lib/server/mietanpassung.ts).
  if (stehtDa !== null) {
    const posten: [string, string, number | null][] = [
      ['kaltmiete_alt', 'die bisherige Kaltmiete', kaltAlt],
      ['kaltmiete_neu', 'die neue Kaltmiete', kaltNeu],
      ['vorauszahlung_betriebskosten_alt', 'die bisherige Vorauszahlung für Betriebskosten', bkAlt],
      ['vorauszahlung_betriebskosten_neu', 'die neue Vorauszahlung für Betriebskosten', bkNeu],
      ['vorauszahlung_heizkosten_alt', 'die bisherige Vorauszahlung für Heizkosten', hkAlt],
      ['vorauszahlung_heizkosten_neu', 'die neue Vorauszahlung für Heizkosten', hkNeu],
      ['gesamtmiete_alt', 'die bisherige Gesamtzahlung', gesamtAlt],
      ['gesamtmiete_neu', 'die neue Gesamtzahlung', gesamtNeu],
      ['erhoehung_betrag', 'der Erhöhungsbetrag', erhoehung],
    ];
    const gerechnet = gerechneteAnpassungsbetraege(posten.map(([feld, name, cent]) => ({ feld, name, cent })), stehtDa);
    for (const [feld, name, cent] of posten) {
      const r = gerechnet.get(feld);
      if (r === undefined || feld === 'erhoehung_betrag') continue;
      befunde.push({
        feld,
        gewicht: 'leicht',
        art: 'anpassung_betrag_gerechnet',
        herkunft: HERKUNFT.anpassung_betrag_gerechnet,
        text: `Gelesen wurde ${name} mit ${inEuro(cent as number)}, aber dieser Betrag steht nicht im gelesenen Text `
          + `und ist genau ${rechnungAlsText(r, inEuro)}. Er ist deshalb nicht vorbelegt.`,
      });
    }
    if (gerechnet.has('kaltmiete_alt')) kaltAlt = null;
    if (gerechnet.has('kaltmiete_neu')) kaltNeu = null;
    if (gerechnet.has('vorauszahlung_betriebskosten_alt')) bkAlt = null;
    if (gerechnet.has('vorauszahlung_betriebskosten_neu')) bkNeu = null;
    if (gerechnet.has('vorauszahlung_heizkosten_alt')) hkAlt = null;
    if (gerechnet.has('vorauszahlung_heizkosten_neu')) hkNeu = null;
    if (gerechnet.has('gesamtmiete_alt')) gesamtAlt = null;
    if (gerechnet.has('gesamtmiete_neu')) gesamtNeu = null;
    if (gerechnet.has('erhoehung_betrag')) erhoehung = null;
  }

  // 1. Die Summenproben, alt und neu. Nur moeglich, wenn die Gesamtzahlung
  //    auf dem Blatt steht; sie selbst auszurechnen und dann gegen sich zu
  //    halten waere keine Probe. Und nur, wenn die Kaltmiete der Seite gelesen
  //    wurde — fehlt sie, meldet das Punkt 2 mit dem passenderen Satz.
  const summenprobe = (
    seite: 'alt' | 'neu', gesamtCent: number | null, kalt: number | null, bk: number | null, hk: number | null,
  ) => {
    if (gesamtCent === null || kalt === null) return;
    // Mit den mitvermieteten Sachen (ADR 0479, Punkt 7).
    const mitSachen = seite === 'alt' ? sachenAlt : sachenNeu;
    const summe = kalt + (bk ?? 0) + (hk ?? 0) + mitSachen;
    pruefung(
      summe === gesamtCent,
      `gesamtmiete_${seite}`,
      'schwer',
      'anpassung_gesamtmiete',
      mitSachen > 0
        ? `Kaltmiete, Vorauszahlungen und mitvermietete Sachen (${seite}) ergeben ${inEuro(summe)}, als Gesamtzahlung steht ${inEuro(gesamtCent)} da.`
        : `Kaltmiete und Vorauszahlungen (${seite}) ergeben ${inEuro(summe)}, als Gesamtzahlung steht ${inEuro(gesamtCent)} da.`,
    );
  };
  summenprobe('alt', gesamtAlt, kaltAlt, bkAlt, hkAlt);
  summenprobe('neu', gesamtNeu, kaltNeu, bkNeu, hkNeu);

  // 2. Mindestens ein neuer Betrag. Das ist der Zweck des Blattes; fehlt er,
  //    wurde entweder die falsche Spalte gelesen oder es ist keine Anpassung.
  //    Genau der Fehler, den dieses Schema verhindern soll: die alte Miete als
  //    einzigen Wert (ADR 0085). Bei einem Schreiben in Mark sagt der Befund
  //    zur Mark, warum nichts da ist.
  if (!inMark) {
    pruefung(
      kaltNeu !== null || bkNeu !== null || hkNeu !== null || gesamtNeu !== null || sachen.some((x) => x.neu_cent !== null),
      'anpassung',
      'schwer',
      'anpassung_kein_neuer_betrag',
      'Kein neuer Betrag zu lesen. Ein Anpassungsschreiben nennt, was ab dem Stichtag gilt; '
        + 'steht nur ein Betrag darauf, ist nicht zu sagen, ob es der alte oder der neue ist.',
    );
  }

  // 3. Alt und neu sind nicht dasselbe, wo beide dastehen. Bei der Vorauszahlung
  //    ist Gleichheit erlaubt und eine Auskunft (sie aendert sich nicht); bei
  //    der Kaltmiete waere sie ein Lesefehler — oder das Schreiben aendert nur
  //    die Vorauszahlung, dann ist es leicht.
  if (kaltAlt !== null && kaltNeu !== null) {
    pruefung(
      kaltAlt !== kaltNeu || bkAlt !== bkNeu || hkAlt !== hkNeu,
      'kaltmiete_neu',
      'leicht',
      'anpassung_alt_gleich_neu',
      `Alt und neu sind gleich: ${inEuro(kaltNeu)} Kaltmiete, und auch die Vorauszahlungen ändern sich nicht. Was ändert dieses Schreiben?`,
    );
  }

  // 4. Der Stichtag ist ein Datum; das Schreiben auch; die Zustimmung liegt
  //    nicht vor dem Schreiben.
  if (!leer(roh.gilt_ab)) {
    pruefung(istDatum(roh.gilt_ab), 'gilt_ab', 'schwer', 'anpassung_stichtag_unlesbar', `Der Stichtag steht da, ist aber kein Datum: "${roh.gilt_ab}".`);
  }
  if (!leer(roh.schreiben_datum)) {
    pruefung(istDatum(roh.schreiben_datum), 'schreiben_datum', 'leicht', 'anpassung_schreibdatum_unlesbar', `Das Datum des Schreibens ist keines: "${roh.schreiben_datum}".`);
  }
  if (!leer(roh.zustimmung_datum)) {
    const gueltig = pruefung(istDatum(roh.zustimmung_datum), 'zustimmung_datum', 'leicht', 'anpassung_zustimmung_unlesbar', `Das Datum der Zustimmung ist keines: "${roh.zustimmung_datum}".`);
    if (gueltig && istDatum(roh.schreiben_datum)) {
      pruefung(
        (roh.zustimmung_datum as string) >= (roh.schreiben_datum as string),
        'zustimmung_datum',
        'leicht',
        'anpassung_zustimmung_vor_schreiben',
        `Die Zustimmung (${roh.zustimmung_datum}) liegt vor dem Schreiben (${roh.schreiben_datum}). Eines der beiden Daten ist verlesen.`,
      );
    }
  }

  // 5. Ein Mieter mit Nachnamen, wie beim Vertrag.
  const mieterMitNamen = (roh.mieter ?? []).filter((m) => !leer(m.nachname));
  pruefung(mieterMitNamen.length > 0, 'mieter', 'schwer', 'anpassung_kein_mieter', 'Auf dem Schreiben ist kein Mieter mit Nachnamen zu lesen.');

  if (!leer(roh.anmerkung)) {
    pruefung(false, 'anmerkung', 'leicht', 'anpassung_modellanmerkung', `Das Modell merkt an: ${roh.anmerkung}`);
  }

  const anlass = (ANLAESSE as readonly string[]).includes(roh.anlass ?? '')
    ? (roh.anlass as Anlass)
    : (leer(roh.anlass) ? null : 'sonstiges');

  return {
    form: 'mietanpassung',
    istMietanpassung,
    ausgang: vollstaendigkeit.ausgang,
    fehlend: vollstaendigkeit.fehlend,
    anlass,
    schreibenDatum: istDatum(roh.schreiben_datum) ? roh.schreiben_datum : null,
    giltAb: istDatum(roh.gilt_ab) ? roh.gilt_ab : null,
    kaltmieteAltCent: kaltAlt,
    kaltmieteNeuCent: kaltNeu,
    vorauszahlungBetriebskostenAltCent: bkAlt,
    vorauszahlungBetriebskostenNeuCent: bkNeu,
    vorauszahlungHeizkostenAltCent: hkAlt,
    vorauszahlungHeizkostenNeuCent: hkNeu,
    gesamtmieteAltCent: gesamtAlt,
    gesamtmieteNeuCent: gesamtNeu,
    kaltmieteDifferenzCent: kaltAlt !== null && kaltNeu !== null ? kaltNeu - kaltAlt : null,
    erhoehungCent: erhoehung,
    nurBestaetigung: roh.nur_bestaetigung === true,
    inMark,
    zustimmungErforderlich: roh.zustimmung_erforderlich ?? null,
    zustimmungDatum: istDatum(roh.zustimmung_datum) ? roh.zustimmung_datum : null,
    sachen,
    mieter: mieterMitNamen.length,
    befunde,
    konfidenz: konfidenzAus(bestanden, gesamt, befunde),
  };
}

// --- Die eigene Betriebskostenabrechnung, ADR 0098 --------------------------
//
// Das fuenfte geprueffte Ergebnis. Es entsteht aus einem Sperrfach, und das
// bleibt es: aus diesem Blatt darf nie eine Kostenzeile werden. Gelesen wird es
// wegen einer einzigen Angabe — welcher Verteilerschluessel fuer welche
// Kostenart benutzt wurde.
//
// Die Proben hier gelten dem **einzelnen** Blatt. Was sich erst ueber mehrere
// Blaetter desselben Hauses zeigt — die ausgelassene Wohnung, der uneinheitliche
// Schluessel —, prueft `fasseBlaetterZusammen` in praxis.ts. Beide sind rein,
// und beide haengen an keinem Pruefstatus: sie stellen fest, dass Zahlen nicht
// zusammenpassen, und behaupten nichts ueber Recht (ADR 0100).

/** Eine Zeile der Kostenartentabelle, roh. */
export type RohKostenartzeile = {
  kostenart_text: string | null;
  gesamtbetrag: string | null;
  schluessel_text: string | null;
  grundanteil_prozent: string | null;
  bezugsgroesse_gesamt: string | null;
  bezugsgroesse_einheit: string | null;
  betrag_einheit: string | null;
  fundstelle: string | null;
};

export type RohEigeneAbrechnung = {
  dokumentart: string | null;
  anmerkung: string | null;
  absender: string | null;
  /** Wie bei RohBeleg: diese Pruefung benutzt ihn nicht, verankerung.ts schon. */
  absender_fundstelle?: string | null;
  objekt_strasse: string | null;
  objekt_hausnummer: string | null;
  objekt_plz: string | null;
  objekt_ort: string | null;
  anschrift_fundstelle?: string | null;
  /** Seit ADR 0324: die Personen, an die die Abrechnung geht. Aeltere Lesungen tragen sie nicht. */
  mieter?: RohName[] | null;
  einheit_bezeichnung: string | null;
  einheit_fundstelle?: string | null;
  abrechnungszeitraum_von: string | null;
  abrechnungszeitraum_bis: string | null;
  zeitraum_fundstelle?: string | null;
  /** Seit ADR 0272. Aeltere Lesungen tragen das Feld nicht. */
  nutzungszeitraum_von?: string | null;
  nutzungszeitraum_bis?: string | null;
  nutzungszeitraum_fundstelle?: string | null;
  erstellt_am: string | null;
  /** Seit ADR 0456, wie die drei Fundstellen unter der Gesamtflaeche. Aeltere Lesungen tragen sie nicht. */
  erstellt_am_fundstelle?: string | null;
  gesamtflaeche: string | null;
  gesamtflaeche_fundstelle?: string | null;
  gesamt_personen: string | null;
  gesamt_personen_fundstelle?: string | null;
  /** Seit ADR 0338: die Kopfzahl der Wohnung („Ihre Personen 3“). Aeltere Lesungen tragen sie nicht. */
  personen_wohnung?: string | null;
  einheiten_gesamt: string | null;
  einheiten_gesamt_fundstelle?: string | null;
  bezugsgroesse_einheit: string | null;
  bezugsgroesse_einheit_fundstelle?: string | null;
  /** Seit ADR 0300. Aeltere Lesungen tragen die drei Felder nicht. */
  miteigentumsanteile_gesamt?: string | null;
  miteigentumsanteil_einheit?: string | null;
  miteigentumsanteile_fundstelle?: string | null;
  /** Seit ADR 0279. Aeltere Lesungen tragen das Feld nicht. */
  gesamtkosten?: string | null;
  gesamtkosten_fundstelle?: string | null;
  vorauszahlung: string | null;
  vorauszahlung_fundstelle?: string | null;
  /**
   * Seit ADR 0400: die Vorauszahlungen, die das Blatt getrennt nennt, je
   * Betrag ein Eintrag. Die Summe bildet `pruefeEigeneAbrechnung`, wenn keine
   * dasteht (Issue #1179, Punkt 2). Aeltere Lesungen tragen das Feld nicht.
   */
  vorauszahlungen?: RohEinzelbetrag[] | null;
  saldo: string | null;
  saldo_fundstelle?: string | null;
  /** Seit ADR 0369: das Konto des Vermieters, auf das die Mieter zahlen. Aeltere Lesungen tragen es nicht. */
  zahlungskonto_iban?: string | null;
  zahlungskonto_inhaber?: string | null;
  zahlungskonto_fundstelle?: string | null;
  /** Seit ADR 0325: eine Aenderung der monatlichen Vorauszahlung, die das Blatt ausspricht. */
  vorauszahlungsaenderung?: RohVorauszahlungsaenderung | null;
  kostenarten: RohKostenartzeile[] | null;
  co2_menge_kg?: string | null;
  co2_kostenanteil_vermieter?: string | null;
  co2_kostenanteil_mieter?: string | null;
};

/** Eine Aenderung der Vorauszahlung, wie das Modell sie liefert. ADR 0325. */
export type RohVorauszahlungsaenderung = {
  gilt_ab?: string | null;
  gilt_ab_fundstelle?: string | null;
  vorauszahlung_betriebskosten_alt?: string | null;
  vorauszahlung_betriebskosten_neu?: string | null;
  vorauszahlung_heizkosten_alt?: string | null;
  vorauszahlung_heizkosten_neu?: string | null;
  fundstelle?: string | null;
};

/**
 * Eine Aenderung der monatlichen Vorauszahlung, die eine eigene Abrechnung
 * ausspricht, gelesen und in Cent. ADR 0325.
 *
 * Null je Betrag heisst: nicht genannt. Ein Vorschlag entsteht daraus erst am
 * Server, und nur mit dem Merkmal des Textmodells (ADR 0321).
 */
export type GeleseneVorauszahlungsaenderung = {
  giltAb: string | null;
  betriebskostenAltCent: number | null;
  betriebskostenNeuCent: number | null;
  heizkostenAltCent: number | null;
  heizkostenNeuCent: number | null;
  /** Der Satz oder die Zeile mit alt und neu, woertlich. */
  fundstelle: string | null;
  giltAbFundstelle: string | null;
};

/**
 * Die Aenderung der Vorauszahlung aus der Rohfassung. Rein. ADR 0325.
 *
 * Null, wenn das Blatt keine ausspricht: kein neuer Betrag gelesen. Ein Tag,
 * der kein Datum ist, bleibt leer; die Aenderung steht dann ohne Tag da, und
 * vorgeschlagen wird sie nicht.
 */
export function vorauszahlungsaenderungAus(
  roh: RohVorauszahlungsaenderung | null | undefined,
): GeleseneVorauszahlungsaenderung | null {
  if (roh === null || roh === undefined || typeof roh !== 'object') return null;
  const cent = (w: string | null | undefined) => {
    const c = euroZuCent(ohneWaehrung(w ?? ''));
    return c !== null && c >= 0 ? c : null;
  };
  const text = (w: string | null | undefined) => (leer(w) ? null : (w as string).trim());
  const aenderung: GeleseneVorauszahlungsaenderung = {
    giltAb: istDatum(roh.gilt_ab ?? null) ? (roh.gilt_ab as string) : null,
    betriebskostenAltCent: cent(roh.vorauszahlung_betriebskosten_alt),
    betriebskostenNeuCent: cent(roh.vorauszahlung_betriebskosten_neu),
    heizkostenAltCent: cent(roh.vorauszahlung_heizkosten_alt),
    heizkostenNeuCent: cent(roh.vorauszahlung_heizkosten_neu),
    fundstelle: text(roh.fundstelle),
    giltAbFundstelle: text(roh.gilt_ab_fundstelle),
  };
  return aenderung.betriebskostenNeuCent === null && aenderung.heizkostenNeuCent === null ? null : aenderung;
}

/** Das Konto, auf das die Mieter zahlen, wie eine eigene Abrechnung es nennt. ADR 0369. */
export type GelesenesZahlungskonto = {
  /** Ohne Leerzeichen, in Grossbuchstaben. */
  iban: string;
  /** Woertlich, wenn das Blatt ihn beim Konto nennt; sonst null. */
  kontoinhaber: string | null;
  /** Die Zeile, aus der es stammt, woertlich. */
  fundstelle: string | null;
};

/**
 * Das Konto aus der Rohfassung, oder null. Rein. ADR 0369, Punkt 4.
 *
 * Null, wenn keine IBAN gelesen ist oder ihre Pruefziffer nicht stimmt: eine
 * falsch gelesene IBAN schickt das Geld der Mieter auf ein fremdes Konto, und
 * vorgeschlagen wird nur, was sich wenigstens rechnerisch halten laesst.
 */
export function zahlungskontoAus(roh: Pick<RohEigeneAbrechnung,
  'zahlungskonto_iban' | 'zahlungskonto_inhaber' | 'zahlungskonto_fundstelle'>): GelesenesZahlungskonto | null {
  const iban = roh.zahlungskonto_iban;
  if (leer(iban) || ibanMangel(iban as string) !== null) return null;
  return {
    iban: normalisiereIban(iban as string),
    kontoinhaber: leer(roh.zahlungskonto_inhaber) ? null : (roh.zahlungskonto_inhaber as string).trim(),
    fundstelle: leer(roh.zahlungskonto_fundstelle) ? null : (roh.zahlungskonto_fundstelle as string).trim(),
  };
}

/** Eine Kostenart des Blattes, gepruefft und in Cent. */
export type GepruefteKostenart = {
  text: string;
  gesamtCent: number | null;
  schluesselText: string | null;
  /** 30 Prozent stehen als 3000. */
  grundanteilHundertstel: number | null;
  bezugsgroesseGesamtText: string | null;
  bezugsgroesseEinheitText: string | null;
  betragEinheitCent: number | null;
};

export type GepruefteEigeneAbrechnung = {
  /** Welcher Fragebogen dieses Ergebnis erzeugt hat. Siehe ADR 0083. */
  form: 'eigene_abrechnung';
  istEigeneAbrechnung: boolean;
  /** Was die Vollstaendigkeitspruefung aus dem Feldverzeichnis sagt. */
  ausgang: Ausgang;
  fehlend: { feld: string; wozu: string }[];
  /**
   * Wer die Abrechnung erstellt hat. Der Riegel gegen die Verwechslung mit dem
   * Messdienstpaket: ob dieser Name der des Vermieters ist, entscheidet nicht
   * diese reine Funktion, sondern der Server gegen das Profil (ADR 0098).
   */
  absender: string | null;
  objektStrasse: string | null;
  objektHausnummer: string | null;
  objektPlz: string | null;
  objektOrt: string | null;
  einheitBezeichnung: string | null;
  /**
   * Die Personen, an die die Abrechnung geht, wie gelesen (ADR 0324). Nur ein
   * Zeichen, um die Wohnung zu finden; die gespeicherte Abrechnung traegt sie
   * nicht. Fehlt in aelteren Ergebnissen.
   */
  mieter?: GelesenerName[];
  von: string | null;
  bis: string | null;
  /**
   * Der Zeitraum, fuer den dieser Mieter abgerechnet wird, wenn das Blatt
   * einen eigenen nennt (Mieterwechsel). Null: der ganze Abrechnungszeitraum.
   * Nur gesetzt, wenn beide Daten echt sind und im Abrechnungszeitraum liegen;
   * sonst ein Befund und null. ADR 0272.
   */
  nutzungVon?: string | null;
  nutzungBis?: string | null;
  erstelltAm: string | null;
  gesamtflaecheHundertstel: number | null;
  gesamtPersonenHundertstel: number | null;
  /**
   * Die Personen der Wohnung als Kopfzahl, wie das Blatt sie nennt („Ihre
   * Personen 3 (99 Tage)“), in Hundertsteln. Sie gilt fuer den
   * Nutzungszeitraum. Null, wenn nicht genannt; fehlt in aelteren Lesungen.
   * ADR 0338, Punkt 2.
   */
  personenWohnungHundertstel?: number | null;
  einheitenGesamt: number | null;
  bezugsgroesseEinheitHundertstel: number | null;
  /**
   * Die Miteigentumsanteile des Hauses und der Wohnung, wie das Blatt sie
   * nennt, in Zehntausendsteln: 207,5 sind 2.075.000. Vier Nachkommastellen
   * wie an Haus und Wohnung (ADR 0230). Eine Lesung und ein Vorschlag, nie ein
   * Stammdatum (ADR 0300). Fehlt in aelteren Ergebnissen.
   */
  miteigentumsanteileGesamtZehntausendstel?: number | null;
  miteigentumsanteilEinheitZehntausendstel?: number | null;
  /**
   * Die Kosten dieser Wohnung zusammen, wie sie als eine Zahl auf dem Blatt
   * stehen ("Ihre Gesamtkosten"). Gelesen, nie aus den Zeilen addiert: sie
   * traegt die Zusammenfassung nach ADR 0279. Fehlt in aelteren Lesungen.
   */
  gesamtkostenCent?: number | null;
  vorauszahlungCent: number | null;
  /**
   * Gesetzt, wenn `vorauszahlungCent` nicht als eine Zahl auf dem Blatt stand,
   * sondern die Summe getrennt genannter Vorauszahlungen ist (ADR 0400): die
   * Nummern (ab 1) der Eintraege mit Betrag. Klar ist die Summe dann, wenn
   * jeder dieser Teile klar gelesen ist, unter `vorauszahlungsteil.N`. Fehlt
   * sonst.
   */
  vorauszahlungTeile?: number[];
  saldoCent: number | null;
  /**
   * Eine Aenderung der monatlichen Vorauszahlung, die das Blatt ausspricht
   * (ADR 0325), oder null. Fehlt in aelteren Ergebnissen.
   */
  vorauszahlungsaenderung?: GeleseneVorauszahlungsaenderung | null;
  /**
   * Das Konto des Vermieters, auf das die Mieter zahlen, wie das Blatt es
   * nennt (ADR 0369, Punkt 4). Nur mit einer IBAN, deren Pruefziffer stimmt;
   * sonst null. Ein Vorschlag fuer das Profil, nie ein Stammdatum: gespeichert
   * wird es erst auf den Klick des Vermieters. Fehlt in aelteren Ergebnissen.
   */
  zahlungskonto?: GelesenesZahlungskonto | null;
  kostenarten: GepruefteKostenart[];
  /**
   * Die Rechenprobe des Blattes: Summe der Kosten dieser Wohnung minus
   * Vorauszahlung gegen den ausgewiesenen Saldo.
   *
   * Null, wo sie nicht beantwortbar ist — fehlt ein einzelner Betrag, ist die
   * Summe unbekannt, und eine unbeantwortbare Probe darf nicht anschlagen.
   */
  saldoprobe: {
    summeCent: number;
    erwartetCent: number;
    genanntCent: number;
    stimmt: boolean;
  } | null;
  befunde: Befund[];
  konfidenz: number;
};

/**
 * Der Nutzungszeitraum einer eigenen Abrechnung, wenn er stimmig ist.
 * ADR 0272. Rein.
 *
 * Stimmig heisst: beide Daten echt, Anfang nicht nach dem Ende, und beide im
 * Abrechnungszeitraum. Gleicht er dem Abrechnungszeitraum, ist er leer -- dann
 * ist es kein Teilzeitraum. `gelesen` sagt, ob ueberhaupt etwas dastand, damit
 * ein verworfener Zeitraum einen Befund bekommt und kein stiller Ausfall ist.
 */
export function nutzungszeitraumAus(
  roh: Pick<RohEigeneAbrechnung, 'abrechnungszeitraum_von' | 'abrechnungszeitraum_bis' | 'nutzungszeitraum_von' | 'nutzungszeitraum_bis'>,
): { von: string | null; bis: string | null; gelesen: boolean } {
  const gelesen = !leer(roh.nutzungszeitraum_von) || !leer(roh.nutzungszeitraum_bis);
  const von = roh.nutzungszeitraum_von ?? null;
  const bis = roh.nutzungszeitraum_bis ?? null;
  const azVon = roh.abrechnungszeitraum_von ?? null;
  const azBis = roh.abrechnungszeitraum_bis ?? null;
  if (!istDatum(von) || !istDatum(bis) || !istDatum(azVon) || !istDatum(azBis)) {
    return { von: null, bis: null, gelesen };
  }
  if (von! > bis! || von! < azVon! || bis! > azBis!) return { von: null, bis: null, gelesen };
  if (von === azVon && bis === azBis) return { von: null, bis: null, gelesen: false };
  return { von, bis, gelesen };
}

/**
 * Eine Zahl in deutscher Schreibweise als ganze Zahl in Einheiten von
 * 10^-stellen: mit `stellen` 4 wird "207,5" zu 2.075.000. Rein.
 *
 * Gelesen wird die erste Zahl im Text, ein Wort dahinter ("MEA", "Einheiten")
 * stoert nicht. Der Punkt trennt Tausender, das Komma Nachkommastellen; ein
 * Punkt ohne Komma ist nur dann ein Tausenderpunkt, wenn genau drei Ziffern
 * folgen, sonst ein Dezimalpunkt. Nachkommastellen ueber `stellen` hinaus
 * muessen null sein, sonst gibt es nichts: "1.000,00" ist als Anzahl 1000,
 * "6,5" ist keine. ADR 0300, Punkt 1.
 */
export function festkommaAus(wert: string | null | undefined, stellen: number): number | null {
  if (leer(wert)) return null;
  const text = wert as string;
  const treffer = text.match(/-?\d[\d.]*(,\d+)?/);
  if (treffer === null) return null;
  // Englische Schreibweise ("1,000.50") ist keine deutsche Zahl mit einem
  // Rest dahinter; dann lieber nichts als 100.
  const danach = text.slice((treffer.index ?? 0) + treffer[0].length);
  if (/^[.,]\d/.test(danach)) return null;
  // Ein Satzpunkt am Ende gehoert nicht zur Zahl: "1.000." ist 1000.
  const roh = treffer[0].replace(/\.+$/, '');
  const negativ = roh.startsWith('-');
  const zahl = negativ ? roh.slice(1) : roh;

  let ganz: string;
  let bruch: string;
  if (zahl.includes(',')) {
    [ganz, bruch] = zahl.split(',');
    if (ganz.includes('.') && !/^[1-9]\d{0,2}(\.\d{3})+$/.test(ganz)) return null;
    ganz = ganz.replace(/\./g, '');
  } else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(zahl)) {
    // Ein Tausenderblock beginnt nie mit einer Null: "0.500" ist ein halb.
    ganz = zahl.replace(/\./g, '');
    bruch = '';
  } else if (zahl.includes('.')) {
    const teile = zahl.split('.');
    if (teile.length !== 2) return null;
    [ganz, bruch] = teile;
  } else {
    ganz = zahl;
    bruch = '';
  }
  if (!/^\d+$/.test(ganz) || !/^\d*$/.test(bruch)) return null;
  if (/[^0]/.test(bruch.slice(stellen))) return null;

  const ergebnis = Number(ganz + bruch.slice(0, stellen).padEnd(stellen, '0'));
  if (!Number.isSafeInteger(ergebnis)) return null;
  return negativ ? -ergebnis : ergebnis;
}

/**
 * Eine Ganzzahl aus einer Zeichenkette.
 *
 * Nicht `euroZuCent`: das rechnet in Hundertstel um, und aus "6 Einheiten"
 * wuerden 600. Fuer eine Anzahl ist das die falsche Skala. Bis zum 2026-10-06
 * nahm sie die erste Ziffernfolge, und aus "1.000,00" wurde 1 (Issue #735).
 */
function ganzzahlAus(wert: string | null | undefined): number | null {
  return festkommaAus(wert, 0);
}

/** Welche Felder der Abrechnung gefuellt sind, fuer die Vollstaendigkeitspruefung. */
function vorhandeneFelderEigeneAbrechnung(roh: RohEigeneAbrechnung): Set<string> {
  const da = new Set<string>();
  const merke = (feld: string, wert: string | null | undefined) => {
    if (!leer(wert)) da.add(feld);
  };
  merke('absender', roh.absender);
  merke('objekt_strasse', roh.objekt_strasse);
  merke('einheit_bezeichnung', roh.einheit_bezeichnung);
  merke('erstellt_am', roh.erstellt_am);
  merke('gesamtkosten', roh.gesamtkosten);
  merke('vorauszahlung', roh.vorauszahlung);
  if (summeDerEinzelbetraege(roh.vorauszahlungen).cent !== null) da.add('vorauszahlung');
  merke('saldo', roh.saldo);
  merke('co2', roh.co2_menge_kg);
  merke('zahlungskonto', roh.zahlungskonto_iban);

  // Der Zeitraum zaehlt nur vollstaendig: ein Anfang ohne Ende sagt nicht, in
  // welches Jahr die Praxis gehoert.
  if (!leer(roh.abrechnungszeitraum_von) && !leer(roh.abrechnungszeitraum_bis)) {
    da.add('abrechnungszeitraum');
  }
  if (!leer(roh.gesamtflaeche) || !leer(roh.gesamt_personen) || !leer(roh.einheiten_gesamt)
    || !leer(roh.miteigentumsanteile_gesamt)) {
    da.add('bezugsgroessen');
  }

  const zeilen = roh.kostenarten ?? [];
  if (zeilen.some((z) => !leer(z.kostenart_text))) da.add('kostenarten');
  if (zeilen.some((z) => !leer(z.schluessel_text))) da.add('verteilerschluessel');
  if (zeilen.some((z) => !leer(z.gesamtbetrag))) da.add('gesamtbetrag');
  if (zeilen.some((z) => !leer(z.betrag_einheit))) da.add('betrag_einheit');
  return da;
}

/**
 * Wie pruefe(), aber fuer die eigene ausgehende Betriebskostenabrechnung.
 *
 * Sechs Proben, und keine davon ist eine Rechtsaussage:
 *
 *  1. Es ist ueberhaupt eine eigene Abrechnung.
 *  2. Ein Absender steht da — ohne ihn ist die Gegenprobe gegen das
 *     Messdienstpaket nicht zu fuehren.
 *  3. Der Abrechnungszeitraum ist vollstaendig, und sein Ende liegt nicht vor
 *     seinem Anfang.
 *  4. Es gibt mindestens eine Kostenart, und jede traegt eine Bezeichnung.
 *  5. Die Flaeche dieser Wohnung ist nicht groesser als die Gesamtflaeche des
 *     Blattes. Auf EINEM Blatt gilt das: die dort genannte Gesamtflaeche ist
 *     die Grundlage, nach der genau diese Wohnung ihren Anteil bekommt. Ueber
 *     mehrere Haeuser hinweg gilt es nicht — `objekt.gesamtflaeche_m2` ist die
 *     Umlageflaeche und darf kleiner sein als die Summe aller Wohnungen.
 *  6. Kosten dieser Wohnung minus Vorauszahlung ergeben den Saldo.
 */
export function pruefeEigeneAbrechnung(
  roh: RohEigeneAbrechnung,
  /**
   * Die Art steht fest, bevor der Fragebogen liest (ADR 0321, Punkt 3): vom
   * Textmodell bestimmt, vom Vermieter bestaetigt, oder die Art des
   * Dokuments. Dann sperrt das Feld `dokumentart` nicht mehr, sondern nur
   * noch ein Messdienst als Absender. Null ist der Rueckfall.
   */
  feste: FesteArt | null = null,
): GepruefteEigeneAbrechnung {
  const befunde: Befund[] = [];
  let gesamt = 0;
  let bestanden = 0;
  const pruefung = (ok: boolean, feld: string, gewicht: Gewicht, art: Befundart, text: string) => {
    gesamt += 1;
    if (ok) bestanden += 1;
    else befunde.push({ feld, gewicht, art, herkunft: HERKUNFT[art], text });
    return ok;
  };

  const leerErgebnis = (text: string): GepruefteEigeneAbrechnung => ({
    form: 'eigene_abrechnung',
    istEigeneAbrechnung: false,
    ausgang: 'gesperrt',
    fehlend: [],
    absender: null,
    objektStrasse: null, objektHausnummer: null, objektPlz: null, objektOrt: null,
    einheitBezeichnung: null, von: null, bis: null, erstelltAm: null,
    gesamtflaecheHundertstel: null, gesamtPersonenHundertstel: null,
    einheitenGesamt: null, bezugsgroesseEinheitHundertstel: null,
    miteigentumsanteileGesamtZehntausendstel: null, miteigentumsanteilEinheitZehntausendstel: null,
    gesamtkostenCent: null, vorauszahlungCent: null, saldoCent: null,
    kostenarten: [], saldoprobe: null,
    befunde: [{ feld: 'dokumentart', gewicht: 'schwer', text }],
    konfidenz: 0,
  });

  if (roh.dokumentart === 'unlesbar') {
    return leerErgebnis('Auf dem Dokument ist nichts zu lesen. Laden Sie eine schärfere Aufnahme hoch.');
  }

  // Die gefaehrliche Richtung aus ADR 0098 und ADR 0245: eine
  // Messdienstabrechnung traegt Kosten, eine eigene nie. Seit ADR 0321 haelt
  // sie der Absender zu und nicht mehr das Feld `dokumentart` des
  // Fragebogens. Nur wo ein Messdienst der Absender ist, steht der Rat, das
  // Dokument zu den Rechnungen zu legen: dort wird es als Kostenbeleg
  // gelesen. Bei einer eigenen Abrechnung waere es die Doppelbuchung (#783).
  if (feste !== null && feste.absenderRolle === 'messdienst') {
    return leerErgebnis(
      'Das sieht nach der Abrechnung eines Messdienstes aus und nicht nach Ihrer eigenen. '
        + 'Legen Sie sie zu den Rechnungen; dort wird sie als Kostenbeleg gelesen.',
    );
  }

  // Der Rueckfall (ADR 0321, Punkt 4): das Textmodell ist ausgefallen, und
  // niemand hat die Art bestaetigt. Dann sperrt das Feld wie bis zum
  // 2026-10-07. Den Rat "zu den Rechnungen" gibt es hier nicht mehr: ob ein
  // Messdienst der Absender ist, laesst sich ohne das Textmodell nicht
  // sagen, und im Code steht keine Liste der Messdienste, an der der gelesene
  // Absender zu messen waere.
  if (feste === null && roh.dokumentart !== 'eigene_abrechnung') {
    return leerErgebnis(
      roh.dokumentart === 'messdienstabrechnung'
        ? 'Beim Lesen wurde das Dokument als Abrechnung eines Messdienstes eingestuft und nicht als Ihre '
          + 'eigene. Prüfen Sie die Art des Dokuments.'
        : 'Das sieht nicht nach Ihrer eigenen Betriebskostenabrechnung aus.',
    );
  }
  if (weichtAb(feste, roh.dokumentart, 'eigene_abrechnung')) befunde.push(befundArtWeichtAb());

  const zeilen = roh.kostenarten ?? [];

  pruefung(
    !leer(roh.absender),
    'absender',
    'schwer',
    'eigene_kein_absender',
    'Auf dem Dokument ist kein Absender gelesen.',
  );

  pruefung(
    istDatum(roh.abrechnungszeitraum_von) && istDatum(roh.abrechnungszeitraum_bis),
    'abrechnungszeitraum',
    'schwer',
    'eigene_zeitraum_unvollstaendig',
    'Auf dem Dokument ist kein vollständiger Abrechnungszeitraum gelesen.',
  );
  if (istDatum(roh.abrechnungszeitraum_von) && istDatum(roh.abrechnungszeitraum_bis)) {
    pruefung(
      (roh.abrechnungszeitraum_von as string) <= (roh.abrechnungszeitraum_bis as string),
      'abrechnungszeitraum',
      'schwer',
      'eigene_zeitraum_verdreht',
      'Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.',
    );
  }

  // Der Nutzungszeitraum (ADR 0272): nur wenn er stimmig ist, sonst leer und
  // ein leichter Befund. Leer heisst der ganze Abrechnungszeitraum, und das
  // ist der sichere Ausfall: zwei Abrechnungen derselben Einheit werden dann
  // abgewiesen, statt still nebeneinander zu stehen.
  const nutzung = nutzungszeitraumAus(roh);
  if (nutzung.gelesen && nutzung.von === null) {
    pruefung(
      false,
      'nutzungszeitraum',
      'leicht',
      'eigene_nutzungszeitraum_unstimmig',
      'Der gelesene Nutzungszeitraum ist unvollständig oder liegt nicht im Abrechnungszeitraum. '
        + 'Er wird nicht übernommen.',
    );
  }

  pruefung(
    zeilen.length > 0,
    'kostenarten',
    'schwer',
    'eigene_keine_kostenart',
    'Auf dem Dokument ist keine Kostenart gelesen.',
  );
  zeilen.forEach((z, i) => {
    pruefung(
      !leer(z.kostenart_text),
      `kostenart.${i + 1}`,
      'schwer',
      'eigene_zeile_ohne_bezeichnung',
      `Zeile ${i + 1}: die Bezeichnung fehlt.`,
    );
  });

  // Die Miteigentumsanteile, eigens gelesen seit ADR 0300. Stand dieselbe Zahl
  // auch noch bei der Flaeche der Wohnung oder bei der Zahl der Einheiten,
  // gilt sie dort nicht: so wurden am 2026-10-05 aus 207 Anteilen 207 m2 und
  // aus 1.000 Anteilen eine Einheit (Issue #735). Eine Zahl, eine Bedeutung.
  // Ueber 10^12 Zehntausendstel faesst die Spalte numeric(12,4) nicht; ein
  // solcher Wert ist verlesen und wird nicht gefuehrt, statt die ganze
  // Uebernahme abzuweisen.
  const anteilAus = (w: string | null | undefined) => {
    const z = festkommaAus(w, 4);
    return z !== null && z > 0 && z < 1e12 ? z : null;
  };
  const miteigentumsanteileGesamtZehntausendstel = anteilAus(roh.miteigentumsanteile_gesamt);
  const miteigentumsanteilEinheitZehntausendstel = anteilAus(roh.miteigentumsanteil_einheit);
  if (miteigentumsanteileGesamtZehntausendstel !== null && miteigentumsanteilEinheitZehntausendstel !== null) {
    pruefung(
      miteigentumsanteilEinheitZehntausendstel <= miteigentumsanteileGesamtZehntausendstel,
      'miteigentumsanteil_einheit',
      'leicht',
      'eigene_mea_groesser_gesamt',
      'Der Miteigentumsanteil der Einheit ist größer als der Gesamtanteil des Objekts auf dem Dokument.',
    );
  }
  const gleich = (hundertstel: number | null, zehntausendstel: number | null) =>
    hundertstel !== null && zehntausendstel !== null && hundertstel * 100 === zehntausendstel;
  const flaecheGelesen = euroZuCent(roh.bezugsgroesse_einheit ?? '');
  const einheitenGelesen = ganzzahlAus(roh.einheiten_gesamt);

  const gesamtflaecheHundertstel = euroZuCent(roh.gesamtflaeche ?? '');
  // Die Flaeche nur dann, wenn das Blatt keine Gesamtflaeche nennt: in mancher
  // Eigentuemergemeinschaft sind die Anteile die Wohnflaeche, und mit einer
  // Gesamtflaeche daneben stimmen beide Zahlen zu Recht ueberein.
  const bezugsgroesseEinheitHundertstel = gleich(flaecheGelesen, miteigentumsanteilEinheitZehntausendstel)
    && gesamtflaecheHundertstel === null ? null : flaecheGelesen;
  const einheitenGesamt = einheitenGelesen !== null && miteigentumsanteileGesamtZehntausendstel !== null
    && einheitenGelesen * 10_000 === miteigentumsanteileGesamtZehntausendstel
    ? null : einheitenGelesen;
  if (gesamtflaecheHundertstel !== null && bezugsgroesseEinheitHundertstel !== null) {
    pruefung(
      bezugsgroesseEinheitHundertstel <= gesamtflaecheHundertstel,
      'bezugsgroesse_einheit',
      'leicht',
      'eigene_flaeche_groesser_gesamt',
      'Die Fläche der Einheit ist größer als die Gesamtfläche des Objekts auf dem Dokument.',
    );
  }

  const kostenarten: GepruefteKostenart[] = zeilen.map((z) => ({
    text: (z.kostenart_text ?? '').trim(),
    gesamtCent: euroZuCent(ohneWaehrung(z.gesamtbetrag ?? '')),
    schluesselText: leer(z.schluessel_text) ? null : (z.schluessel_text as string).trim(),
    grundanteilHundertstel: euroZuCent(z.grundanteil_prozent ?? ''),
    bezugsgroesseGesamtText: leer(z.bezugsgroesse_gesamt)
      ? null : (z.bezugsgroesse_gesamt as string).trim(),
    bezugsgroesseEinheitText: leer(z.bezugsgroesse_einheit)
      ? null : (z.bezugsgroesse_einheit as string).trim(),
    betragEinheitCent: euroZuCent(ohneWaehrung(z.betrag_einheit ?? '')),
  }));

  // Die Rechenprobe des Blattes. Sie laeuft nur, wenn jede Zeile einen Betrag
  // traegt: fehlt einer, ist die Summe unbekannt, und eine unbeantwortbare
  // Probe darf nicht anschlagen. Dieselbe Linie wie in praxis.ts.
  // Der Monatsbetrag ist nie die Vorauszahlung des Zeitraums (ADR 0325,
  // Punkt 3): gleicht die gelesene einem Betrag der Aenderung auf demselben
  // Blatt, hat das Modell "von 200 auf 240" gegriffen und nicht die Summe.
  // Dann gilt sie als nicht gelesen, statt den Saldo und jede Probe daran zu
  // verschieben.
  const aenderung = vorauszahlungsaenderungAus(roh.vorauszahlungsaenderung);
  const gelesenVorauszahlung = euroZuCent(ohneWaehrung(roh.vorauszahlung ?? ''));
  const monatsbetraege = aenderung === null ? [] : [
    aenderung.betriebskostenAltCent, aenderung.betriebskostenNeuCent,
    aenderung.heizkostenAltCent, aenderung.heizkostenNeuCent,
  ].filter((c): c is number => c !== null);
  const istMonatsbetrag = gelesenVorauszahlung !== null && monatsbetraege.includes(gelesenVorauszahlung);
  if (istMonatsbetrag) {
    pruefung(
      false,
      'vorauszahlung',
      'leicht',
      'eigene_vorauszahlung_monatsbetrag',
      `${inEuro(gelesenVorauszahlung as number)} ist der Monatsbetrag der neuen Vorauszahlung, nicht die Summe für den `
        + 'Abrechnungszeitraum, und wurde nicht übernommen.',
    );
  }
  // Getrennt genannte Vorauszahlungen (ADR 0400): steht keine Summe da, ist
  // ihre Summe die Vorauszahlung, gebildet hier und nicht vom Modell. Steht
  // eine da, gilt sie, und die Teile pruefen sie nach.
  const alsSumme = istMonatsbetrag ? null : gelesenVorauszahlung;
  const teile = summeDerEinzelbetraege(roh.vorauszahlungen);
  if (alsSumme !== null && teile.cent !== null && teile.anzahl > 1) {
    pruefung(
      teile.cent === alsSumme,
      'vorauszahlung',
      'leicht',
      'eigene_vorauszahlung_teile',
      `Die einzelnen Vorauszahlungen ergeben zusammen ${inEuro(teile.cent)}, als Vorauszahlung steht `
        + `${inEuro(alsSumme)} auf dem Dokument.`,
    );
  }
  const ausTeilen = alsSumme === null && teile.cent !== null;
  const vorauszahlungCent = ausTeilen ? teile.cent : alsSumme;
  const saldoCent = euroZuCent(ohneWaehrung(roh.saldo ?? ''));
  let saldoprobe: GepruefteEigeneAbrechnung['saldoprobe'] = null;
  if (
    kostenarten.length > 0
    && kostenarten.every((k) => k.betragEinheitCent !== null)
    && vorauszahlungCent !== null
    && saldoCent !== null
  ) {
    const summeCent = kostenarten.reduce((s, k) => s + (k.betragEinheitCent as number), 0);
    const erwartetCent = summeCent - vorauszahlungCent;
    saldoprobe = {
      summeCent, erwartetCent, genanntCent: saldoCent, stimmt: erwartetCent === saldoCent,
    };
    pruefung(
      saldoprobe.stimmt,
      'saldo',
      'schwer',
      'eigene_saldo',
      `Kosten ${inEuro(summeCent)} minus Vorauszahlung ${inEuro(vorauszahlungCent)} ergeben `
        + `${inEuro(erwartetCent)}, auf dem Dokument steht ${inEuro(saldoCent)}.`,
    );
  }

  const vollstaendigkeit = pruefeVollstaendigkeit(
    'eigene_abrechnung',
    [...vorhandeneFelderEigeneAbrechnung(roh)],
    true,
  );
  for (const f of vollstaendigkeit.fehlend) {
    befunde.push({ feld: f.feld, gewicht: 'schwer', text: `${f.feld} fehlt: ${f.wozu}.` });
  }

  return {
    form: 'eigene_abrechnung',
    // Ohne eine einzige Kostenart ist es keine Abrechnung, gleich was die
    // Einordnung sagt. Bis zum 2026-09-23 stand hier fest `true`, und die
    // Probe trug nur gegen leere Lesungen: ein Anschreiben zur Abrechnung,
    // mit Anschrift, Datum und einem Betrag im Fliesstext, lief als eigene
    // Abrechnung durch und wurde zur Uebernahme vorgelegt (Issue #358). Eine
    // feste Regel am Ergebnis, kein Modellurteil (Regel 3).
    istEigeneAbrechnung: zeilen.length > 0,
    ausgang: vollstaendigkeit.ausgang,
    fehlend: vollstaendigkeit.fehlend,
    absender: leer(roh.absender) ? null : (roh.absender as string).trim(),
    objektStrasse: leer(roh.objekt_strasse) ? null : (roh.objekt_strasse as string).trim(),
    objektHausnummer: leer(roh.objekt_hausnummer) ? null : (roh.objekt_hausnummer as string).trim(),
    objektPlz: leer(roh.objekt_plz) ? null : (roh.objekt_plz as string).trim(),
    objektOrt: leer(roh.objekt_ort) ? null : (roh.objekt_ort as string).trim(),
    einheitBezeichnung: leer(roh.einheit_bezeichnung)
      ? null : (roh.einheit_bezeichnung as string).trim(),
    mieter: namenAus(roh.mieter),
    von: istDatum(roh.abrechnungszeitraum_von) ? roh.abrechnungszeitraum_von : null,
    bis: istDatum(roh.abrechnungszeitraum_bis) ? roh.abrechnungszeitraum_bis : null,
    nutzungVon: nutzung.von,
    nutzungBis: nutzung.bis,
    erstelltAm: istDatum(roh.erstellt_am) ? roh.erstellt_am : null,
    gesamtflaecheHundertstel,
    gesamtPersonenHundertstel: euroZuCent(roh.gesamt_personen ?? ''),
    personenWohnungHundertstel: euroZuCent(roh.personen_wohnung ?? ''),
    einheitenGesamt,
    bezugsgroesseEinheitHundertstel,
    miteigentumsanteileGesamtZehntausendstel,
    miteigentumsanteilEinheitZehntausendstel,
    gesamtkostenCent: euroZuCent(ohneWaehrung(roh.gesamtkosten ?? '')),
    vorauszahlungCent,
    ...(ausTeilen ? { vorauszahlungTeile: teile.stellen } : {}),
    saldoCent,
    vorauszahlungsaenderung: aenderung,
    zahlungskonto: zahlungskontoAus(roh),
    kostenarten,
    saldoprobe,
    befunde,
    konfidenz: konfidenzAus(bestanden, gesamt, befunde),
  };
}
