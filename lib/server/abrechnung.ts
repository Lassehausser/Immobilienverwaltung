// Die Abrechnung aus Datenbankzeilen, ADR 0047.
//
// Zeile -> Kerntyp **unmittelbar**, nicht ueber den Browserbestand. Postgres
// liefert bereits typisiert: bigint, numeric, date. Den Umweg ueber die
// Formularform zu nehmen hiesse, eine Zahl zu einer Zeichenkette zu machen und
// wieder zurueck — genau die Stelle, an der aus ganzen Cent etwas anderes wird
// (Regel 1).
//
// Der Rechenkern bleibt unberuehrt. Was hier entsteht, ist ein zweiter
// Umsetzer neben lib/rechnen.ts, kein zweiter Rechenweg.
//
// Es wird **nichts geschrieben**. Ein Rechenergebnis festzuhalten ist der
// Freigabeschritt nach Regel 8 und eine eigene Entscheidung.

import { centZuEuro } from '../geld-text.ts';
import { satzZu } from '../meldungen.ts';
import {
  rechneAbrechnung, type Abrechnung, type Kostenzeile, type MessdienstLohnzeile, type Mietverhaeltnis, type Vorauszahlung,
  type Vorwegabzugsanteil,
} from '../abrechnung/abrechnung.ts';
import { verteile } from '../abrechnung/geld.ts';
import { fasseKostenzeilenZusammen } from '../abrechnung/zusammenfassen.ts';
import type { EinheitFuerUmlage } from '../abrechnung/umlage.ts';
import { anteilImJahrOhneVerlust, type Belegung, type Nutzungsbetrag, type Nutzungsmenge, type Tag, type Zeitraum } from '../abrechnung/zeit.ts';
import { OHNE_KOSTENART, OHNE_KOSTENART_TEXT, type Umlageschluessel } from '../katalog.ts';
import { kubikmeterText } from '../menge.ts';
import { offeneSchluessel } from '../schluesselvorlage.ts';
import { fragtNachEigentuemergemeinschaft } from './eigentuemergemeinschaft.ts';
import type {
  Abrechnungshinweis, AusgelasseneZeile, Gerechnet, ImMessdienstAnDerRechnung, NichtGerechnet, Serverhindernis, ZuPruefenderBeleg, Kostengruppe,
} from '../vertrag.ts';
import { personenvorschlag, unbestaetigtImZeitraum } from '../personen-bestaetigung.ts';
import type { Angemeldet, Datenbankclient } from './supabase.ts';
import { beschriftung, mieterJeMietverhaeltnis } from './mieter.ts';
import { artUngeklaert, istKostenbeleg, istNullbetragsunterlage, NULLBETRAG_ARTEN } from './belege.ts';
import { geleisteteVorauszahlung, zeilenFuerVorauszahlung, type Zahlungszeile } from '../zahlungen.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { traegtKeineEigenenKosten, zugehoerigeRechnung } from '../abschlag.ts';
import { istVorauswahl } from '../beleg/weiche.ts';
import { offeneStichtage } from '../betragsherkunft.ts';
import { bisherigeBetraegeImZeitraum } from '../bisheriger-betrag.ts';
import { ladeBisherigeBetraege } from './bisherige-betraege-lesen.ts';
import {
  teilweiseGedeckt, vomMessdienstGedeckt, type VomMessdienstGedeckt, type Vorrangzeile,
} from '../heizkostenvorrang.ts';
import {
  bleibtDraussen, imMessdienstEnthalten, postenDerMessdienstabrechnung, type ImMessdienst, type Messdienstposten,
} from '../messdienstposten.ts';
import {
  alsMonat, alsTag, faelltInDenZeitraum, leistungszeitraumDerLesung, leistungszeitraumDerZeilen, rechnungInAnderemJahr,
  warnfristAb, ZEITRAUM_ARTEN, zahlungNaheZeitraumende, type Zahlungsangabe,
} from '../abfluss.ts';
import { umlagewarnung } from '../umlagepruefung.ts';
import { nichtVereinbart } from '../umlagevereinbarung.ts';
import { ladeVereinbarungen } from './umlagevereinbarung.ts';
import { ohneGaragen } from '../garage.ts';
import {
  flaechenabweichungenAus, flaechenhinweis, flaechenvorschlaegeFuer, type AbrechnungenDesHauses,
} from './wohnung-der-abrechnung.ts';
import { flaecheZehntel } from '../wohnflaeche.ts';
import { vergleicheZeilenrang, zeilenbezeichnung, zeilengruppe, zeilenrang, type Zeilenrang } from '../kostenzeilen.ts';
import { lohnart } from '../lohnkosten.ts';
import { vorauszahlungenFuerDenKern, vorauszahlungGiltAmNutzungsbeginn } from '../stufen-im-zeitraum.ts';
import { imArchiv } from '../fremde-abrechnung.ts';
import { heute } from './heute.ts';
import { ganzBezahltImZeitraum } from './mieteingang.ts';
import { kreisDerKostenart } from '../zentralanlage.ts';
import { alsThermeDerEinzigen, thermeNichtUmgelegt, zentralanlagenbefunde } from './zentralheizung.ts';

export type { Serverhindernis };

/** JJJJ-MM-TT als TT.MM.JJJJ, fuer den Satz eines Hinweises. */
function deutsch(tag: string): string {
  return `${tag.slice(8, 10)}.${tag.slice(5, 7)}.${tag.slice(0, 4)}`;
}

export type Serverbefund = Gerechnet | NichtGerechnet;

/**
 * Nicht gerechnet, mit Gruenden.
 *
 * Der Code ist immer derselbe; was den Fall unterscheidet, steht in `gruende`
 * und ist maschinenlesbar. Die Oberflaeche macht daraus Saetze, wie sie es
 * fuer die Browserseite schon tut — ADR 0049.
 */
function nichtGerechnet(gruende: Serverhindernis[]): NichtGerechnet {
  return {
    ok: false,
    code: 'nicht_rechenbar',
    meldung: 'Für diesen Zeitraum lässt sich nicht rechnen.',
    gruende,
  };
}

// --- Umwandlung: Zeile -> Kerntyp -------------------------------------------

/**
 * `numeric` kommt als Zeichenkette aus Postgres, nicht als Zahl.
 *
 * Der Treiber gibt numeric bewusst als Text zurueck, weil eine
 * Fliesskommazahl den Wert veraendern koennte. Wer das uebersieht, bekommt
 * `NaN` oder eine stillschweigend gerundete Flaeche.
 */
function numerisch(wert: string | number | null): number {
  if (wert === null) return 0;
  const n = typeof wert === 'number' ? wert : Number(wert);
  return Number.isFinite(n) ? n : 0;
}

// Zehntel Quadratmeter: `flaecheZehntel` aus lib/wohnflaeche.ts, dieselbe
// Rundung wie im Abgleich mit der eigenen Abrechnung (ADR 0385).

/**
 * Ein Miteigentumsanteil in Zehntausendsteln als ganze Zahl. 207,5 wird zu
 * 2.075.000. Issue #482.
 *
 * Die Spalte ist `numeric(12,4)`: vier Nachkommastellen sind das Feinste, was
 * dort stehen kann, und die Skala verliert nichts. `Math.round` nimmt nur den
 * Fliesskommarest aus `207.5 * 10000` weg. Bis zum 2026-09-30 ging der Anteil
 * ungerundet in `verteile()`, und ein Anteil mit Komma hielt die Rechnung mit
 * "Gewicht 1 muss eine ganze Zahl sein" an.
 *
 * Dass alle Anteile mit demselben Faktor wachsen, aendert kein Ergebnis:
 * `verteile()` rechnet je Einheit Betrag mal Gewicht durch Summe der Gewichte,
 * und der Faktor steht in Zaehler und Nenner.
 */
export function anteilZehntausendstel(wert: string | number | null): number {
  return Math.round(numerisch(wert) * 10_000);
}

/**
 * Kuerzt ganze Gewichte durch ihren groessten gemeinsamen Teiler.
 *
 * Die Zehntausendstel machen die Gewichte gross: ein Anteil von 876.544
 * Millionsteln wird zu 8.765.440.000, und `anteil()` in geld.ts bricht ab,
 * sobald Betrag mal Gewicht die sichere Ganzzahlgrenze uebersteigt — hier
 * schon ab rund 10.000 Euro je Kostenzeile. Gekuerzt bleibt das Verhaeltnis
 * dasselbe und damit jedes Ergebnis auf den Cent, und die Zahlen sind so
 * klein, wie das Verhaeltnis es zulaesst: 207,5 zu 792,5 wird 83 zu 317.
 *
 * Die Teilung geht immer auf, denn der Teiler teilt jedes Gewicht. Es ist
 * keine Teilung eines Geldbetrags; die bleibt in geld.ts (Regel 1). Nullen
 * aendern den Teiler nicht. Sind alle Gewichte null, bleibt alles, wie es
 * ist. Issue #482.
 */
export function gekuerzt(gewichte: readonly number[]): number[] {
  const ggt = (a: number, b: number): number => (b === 0 ? a : ggt(b, a % b));
  const teiler = gewichte.reduce((t, g) => ggt(t, Math.abs(g)), 0);
  return teiler <= 1 ? [...gewichte] : gewichte.map((g) => g / teiler);
}

/**
 * Ob ein bestaetigter Beleg in den Abrechnungszeitraum faellt. Die eine Regel
 * fuer `ladeUndRechne` und den Riegel der Durchsicht (ADR 0254). Rein.
 *
 * Beim Abflussprinzip entscheidet, wann bezahlt wurde, nach lib/abfluss.ts
 * (ADR 0355): Zahlungsdatum, sonst der Monat der Zahlung, sonst das
 * gespeicherte Jahr, sonst bei Hausgeld und Messdienst der Leistungszeitraum
 * der Kostenzeilen, sonst das Rechnungsdatum. Unbekannt zaehlt nicht: ein
 * solcher Beleg haelt die Abrechnung mit `zahlungsangabe_fehlt` an und
 * steckt in keinem Stand.
 *
 * Dieselbe Funktion fragt die Vollstaendigkeitspruefung (ADR 0355, Punkt 6),
 * ueber `zeilenDerAbrechnung`.
 *
 * Beim Leistungsprinzip genuegt es, dass eine Kostenzeile den Zeitraum
 * beruehrt; mit welchem Betrag sie zaehlt, sagt `zeilenDerAbrechnung` (ADR
 * 0290). Hausgeld- und Messdienstabrechnungen werden nicht geteilt, sie fallen
 * ganz in ein Jahr (`ganzInDiesesJahr`), ebenso eine Zeile mit Betraegen je
 * Einheit.
 */
export function belegImAbrechnungszeitraum(
  prinzip: string | null,
  beleg: {
    zahlungsdatum: string | null; bezahlt_im_monat?: string | null; bezahlt_im_jahr?: number | null;
    rechnungsdatum: string | null; geltende_art: string | null;
  },
  zeilen: readonly Leistungszeile[],
  z: Zeitraum,
): boolean {
  // Ohne Prinzip zaehlt kein Beleg (ADR 0353): welche Rechnung in das Jahr
  // gehoert, entscheidet erst die Antwort, und die Abrechnung haelt bis dahin
  // an. Weder Abfluss noch Leistung ist eine Vorgabe.
  if (prinzip === null) return false;
  if (prinzip === 'abfluss') {
    return faelltInDenZeitraum({
      zahlungsdatum: beleg.zahlungsdatum,
      bezahltImMonat: alsMonat(beleg.bezahlt_im_monat ?? null),
      bezahltImJahr: beleg.bezahlt_im_jahr ?? null,
      rechnungsdatum: beleg.rechnungsdatum,
      belegart: beleg.geltende_art,
      leistungszeitraum: leistungszeitraumDerZeilen(zeilen),
    }, z) === true;
  }
  if (wirdNichtGeteilt(beleg.geltende_art)) {
    const lz = leistungszeitraumDerZeilen(zeilen);
    return lz !== null && ganzInDiesesJahr(lz, z);
  }
  return zeilen.some((p) => zeileZaehltNachLeistung(p, z));
}

/**
 * Der Hinweis aus ADR 0304, je liegengebliebener alter Abrechnung einer.
 *
 * Drei Bedingungen: keine bestaetigte Umlagepraxis, die fuer dieses Jahr
 * gilt; keine bestaetigte Kostenzeile im Vorjahr; und ein Blatt mit der Art
 * "eigene Abrechnung", das weder bestaetigt noch ohne Pruefbildschirm
 * uebernommen ist und zu diesem Objekt oder zu keinem gehoert. Das Jahr der
 * Praxis ist das, in dem der Zeitraum endet, wie in `geltendePraxis`.
 */
async function alteAbrechnungNichtUebernommen(
  angemeldet: Angemeldet,
  objektId: string,
  objekt: { wirtschaftsjahr_beginn_monat: number; wirtschaftsjahr_beginn_tag: number },
  jahr: number,
  bestaetigteZeilen: readonly { leistungszeitraum_von: string; leistungszeitraum_bis: string }[],
): Promise<Abrechnungshinweis[]> {
  const { client } = angemeldet;
  const vorjahr = wirtschaftsjahr(objekt.wirtschaftsjahr_beginn_monat, objekt.wirtschaftsjahr_beginn_tag, jahr - 1);
  if (bestaetigteZeilen.some((p) => p.leistungszeitraum_von <= vorjahr.bis && p.leistungszeitraum_bis >= vorjahr.von)) return [];

  const jahrDerPraxis = Number(wirtschaftsjahr(objekt.wirtschaftsjahr_beginn_monat, objekt.wirtschaftsjahr_beginn_tag, jahr).bis.slice(0, 4));
  const praxis = await client.from('umlagepraxis').select('id')
    .eq('objekt_id', objektId).lte('gilt_ab_jahr', jahrDerPraxis).order('id');
  if (praxis.error) throw new Error(`Umlagepraxis lesen: ${praxis.error.message}`);
  if (praxis.data.length > 0) return [];

  const blaetter = await client.from('beleg')
    .select('id, objekt_id, automatisch_uebernommen_am, hinweis_antworten')
    .eq('geltende_art', 'eigene_abrechnung').eq('vom_nutzer_geprueft', false).is('teil_von', null)
    .order('erstellt_am').order('id');
  if (blaetter.error) throw new Error(`Alte Abrechnungen lesen: ${blaetter.error.message}`);
  // Eine im Archiv gehoert zu keinem Objekt (ADR 0391) und ist keine alte
  // Abrechnung dieses.
  return blaetter.data
    .filter((b) => (b.objekt_id === null || b.objekt_id === objektId) && b.automatisch_uebernommen_am === null
      && !imArchiv(b.hinweis_antworten))
    .map((b) => ({
      art: 'alte_abrechnung_nicht_uebernommen' as const,
      meldung: 'Für dieses Objekt liegt eine alte Abrechnung, die noch nicht übernommen ist. '
        + 'Ohne sie werden die Verteilerschlüssel nicht mit dem Vorjahr verglichen.',
      beleg_id: String(b.id),
    }));
}

/**
 * Die eine Warnung fuer alle Belege im Zeitraum, die noch zu pruefen sind
 * (ADR 0315, Punkt 1). Null, wenn keiner zu pruefen ist. Rein.
 *
 * Der Satz ist fuer den Vermieter, wie bei jedem Hinweis zur Abrechnung, und
 * steht da, bis die Oberflaeche eigene Saetze hat. Bei einem Beleg nennt er
 * ihn, bei mehreren zaehlt er; die Liste traegt die Einzelheiten.
 */
export function warnungZuPruefen(belege: readonly ZuPruefenderBeleg[]): Abrechnungshinweis | null {
  if (belege.length === 0) return null;
  const eine = belege.length === 1 ? belege[0] : null;
  const name = eine === null ? null
    : `${eine.lieferant?.trim() || 'Eine Rechnung'}${eine.rechnungsdatum ? ` vom ${deutsch(eine.rechnungsdatum)}` : ''}`;
  // Seit #1406 auch Belege ohne Haus. Von ihnen sagt der Satz nicht, dass sie
  // vermutlich hierher gehoeren, sondern dass sie noch keinem Objekt zugeordnet
  // sind.
  const ohneHaus = belege.filter((b) => b.ohne_haus === true).length;
  const meldung = (() => {
    if (name !== null) {
      return ohneHaus === 1
        ? `${name} ist noch keinem Objekt zugeordnet und noch nicht geprüft. Sie ist in dieser Abrechnung nicht enthalten.`
        : `${name} gehört vermutlich in diesen Zeitraum und ist noch nicht geprüft. `
          + 'Sie ist in dieser Abrechnung nicht enthalten.';
    }
    if (ohneHaus === 0) {
      return `${belege.length} Rechnungen gehören vermutlich in diesen Zeitraum und sind noch nicht geprüft. `
        + 'Sie sind in dieser Abrechnung nicht enthalten.';
    }
    if (ohneHaus === belege.length) {
      return `${belege.length} Rechnungen sind noch keinem Objekt zugeordnet und noch nicht geprüft. `
        + 'Sie sind in dieser Abrechnung nicht enthalten.';
    }
    return `${belege.length} Rechnungen sind noch nicht geprüft, ${ohneHaus} davon noch keinem Objekt zugeordnet. `
      + 'Sie sind in dieser Abrechnung nicht enthalten.';
  })();
  return {
    art: 'belege_ungeprueft',
    meldung,
    beleg_id: null,
    belege: belege.map((b) => ({ ...b })),
  };
}

/**
 * Wie lange nach dem Abrechnungszeitraum eine ungepruefte Rechnung ohne
 * gelesenen Leistungszeitraum noch anhaelt. Gesetzt, nicht gemessen
 * (ADR 0295, offener Punkt).
 */
export const NACHFRIST_MONATE = 3;

/**
 * Der letzte Tag der Nachfrist: `bis` plus `NACHFRIST_MONATE` Monate. Endet
 * `bis` an einem Monatsletzten, endet die Nachfrist an einem (31.12. -> 31.03.,
 * 30.11. -> 28.02., 28.02. -> 31.05.); sonst am selben Tag, am Monatsende
 * abgeschnitten. Rein.
 */
export function nachfristEnde(bis: Tag): Tag {
  const jahr = Number(bis.slice(0, 4));
  const monat = Number(bis.slice(5, 7)) - 1 + NACHFRIST_MONATE;
  const zielJahr = jahr + Math.floor(monat / 12);
  const zielMonat = monat % 12;
  // Der Monatsletzte: Tag 0 des Folgemonats, in UTC und ohne Uhrzeit.
  const monatsletzter = (j: number, m: number) => new Date(Date.UTC(j, m + 1, 0)).getUTCDate();
  const letzter = monatsletzter(zielJahr, zielMonat);
  const tagVon = Number(bis.slice(8, 10));
  const tag = tagVon === monatsletzter(jahr, Number(bis.slice(5, 7)) - 1) ? letzter : Math.min(tagVon, letzter);
  return `${String(zielJahr).padStart(4, '0')}-${String(zielMonat + 1).padStart(2, '0')}-${String(tag).padStart(2, '0')}`;
}

/**
 * Ob ein ungeprueftes Kostenblatt beim Leistungsprinzip die Abrechnung fuer
 * `z` anhaelt (ADR 0295). Rein.
 *
 * Mit gelesenem Leistungszeitraum nach derselben Regel wie ein bestaetigter
 * Beleg (`belegImAbrechnungszeitraum`, ADR 0290). Ohne ihn das
 * Rechnungsdatum, im Zeitraum oder bis `nachfristEnde`; ohne jedes Datum
 * haelt es an.
 */
export function ungepruefterBelegNachLeistung(
  beleg: {
    zahlungsdatum: string | null; bezahlt_im_monat?: string | null; bezahlt_im_jahr?: number | null;
    rechnungsdatum: string | null; geltende_art: string | null;
  },
  gelesen: { von: string; bis: string } | null,
  z: Zeitraum,
): boolean {
  if (gelesen !== null) {
    return belegImAbrechnungszeitraum(
      'leistung', beleg, [{ leistungszeitraum_von: gelesen.von, leistungszeitraum_bis: gelesen.bis }], z,
    );
  }
  if (beleg.rechnungsdatum === null) return true;
  return beleg.rechnungsdatum >= z.von && beleg.rechnungsdatum <= nachfristEnde(z.bis);
}

/** Eine Kostenzeile, soweit das Leistungsprinzip sie braucht. */
type Leistungszeile = {
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  umlageschluessel?: string | null;
};

/**
 * Hausgeld- und Messdienstabrechnungen werden beim Leistungsprinzip nicht
 * nach Tagen geteilt (ADR 0290). Ihre Betraege je Wohnung stammen aus einer
 * Ablesung oder Abrechnung ueber ihren eigenen Zeitraum; nach Tagen geteilt
 * passten sie nicht mehr zum Blatt, und eine Heizperiode traegt im Winter mehr
 * als im Sommer.
 */
function wirdNichtGeteilt(belegart: string | null): boolean {
  return belegart !== null && ZEITRAUM_ARTEN.has(belegart);
}

/**
 * Ob ein ungeteilter Leistungszeitraum in das Abrechnungsjahr `z` faellt: in
 * das Jahr, in dem er endet (ADR 0290). So hat der BGH eine Heizperiode vom
 * 01.08. bis 31.07. in die Abrechnung des Kalenderjahrs gestellt, in dem sie
 * endete (VIII ZR 240/07), und so steht das Jahr fest, sobald die Abrechnung
 * des Messdienstes vorliegt.
 */
function ganzInDiesesJahr(lz: { von: string; bis: string }, z: Zeitraum): boolean {
  return lz.bis >= z.von && lz.bis <= z.bis;
}

/**
 * Ob eine Zeile eines gewoehnlichen Belegs beim Leistungsprinzip in `z`
 * zaehlt: wenn ihr Leistungszeitraum ihn beruehrt. Eine Zeile mit Betraegen
 * je Einheit wird nicht geteilt und faellt ganz in ein Jahr.
 */
function zeileZaehltNachLeistung(p: Leistungszeile, z: Zeitraum): boolean {
  if (p.umlageschluessel === 'externe_abrechnung') {
    const von = alsTag(p.leistungszeitraum_von);
    const bis = alsTag(p.leistungszeitraum_bis);
    return von !== null && bis !== null && von <= bis && ganzInDiesesJahr({ von, bis }, z);
  }
  return p.leistungszeitraum_von <= z.bis && p.leistungszeitraum_bis >= z.von;
}

/**
 * Welche Zeilen eines Belegs beim Leistungsprinzip in `z` zaehlen, und mit
 * welchem Betrag (ADR 0290). Die eine Regel fuer die Abrechnung und fuer die
 * Positionstabelle der Entwurfsliste.
 *
 * Bei Hausgeld und Messdienst zaehlen alle Zeilen ungeteilt, wenn sie in
 * diesem Jahr enden -- das entscheidet `belegImAbrechnungszeitraum` am ganzen
 * Beleg, deshalb hier jede Zeile fuer sich nach demselben Endjahr. Sonst
 * zaehlt eine Zeile, die `z` beruehrt, mit dem Teil, der hineinfaellt; eine
 * Zeile mit Betraegen je Einheit ungeteilt, wenn sie in `z` endet.
 */
export function zeilenNachLeistung<P extends Leistungszeile & { betrag_cent?: number | string | null }>(
  belegart: string | null, zeilen: readonly P[], z: Zeitraum,
): P[] {
  if (wirdNichtGeteilt(belegart)) {
    const lz = leistungszeitraumDerZeilen(zeilen);
    return lz !== null && ganzInDiesesJahr(lz, z) ? [...zeilen] : [];
  }
  return zeilen.flatMap((p) => {
    if (!zeileZaehltNachLeistung(p, z)) return [];
    if (p.umlageschluessel === 'externe_abrechnung') return [p];
    return [{ ...p, betrag_cent: betragNachLeistung(p.betrag_cent, p, z) }];
  });
}

/**
 * Der Betrag einer Zeile beim Leistungsprinzip: der Teil, der nach Tagen auf
 * `z` faellt (ADR 0290, Issue #667), so dass die Teile ueber alle
 * Abrechnungsjahre den ganzen Betrag ergeben (ADR 0290, Folgen vom
 * 2026-10-18, ADR 0398, Punkt 5; Lasse, Frage 61). Bis zum 2026-10-18 fiel der
 * abgeschnittene Cent in kein Jahr. Ohne lesbaren Leistungszeitraum bleibt
 * er, wie er ist.
 */
function betragNachLeistung(
  betrag: number | string | null | undefined, p: Leistungszeile, z: Zeitraum,
): number | string | null | undefined {
  if (betrag === null || betrag === undefined) return betrag;
  const von = alsTag(p.leistungszeitraum_von);
  const bis = alsTag(p.leistungszeitraum_bis);
  if (von === null || bis === null || von > bis) return betrag;
  return anteilImJahrOhneVerlust(Number(betrag), { von, bis }, z);
}

/** Ein bestaetigter Beleg, soweit die Auswahl der Zeilen ihn braucht. */
export type Auswahlbeleg = {
  id: string;
  zahlungsdatum: string | null;
  /** Der Monat der Zahlung, JJJJ-MM oder JJJJ-MM-01 wie aus der Datenbank (ADR 0355). */
  bezahlt_im_monat?: string | null;
  bezahlt_im_jahr?: number | null;
  rechnungsdatum: string | null;
  geltende_art: string | null;
};

/** Eine bestaetigte Kostenzeile, soweit die Auswahl sie braucht. */
export type Auswahlzeile = {
  id: string;
  beleg_id: string;
  kostenart_id: string;
  leistungszeitraum_von: string;
  leistungszeitraum_bis: string;
  umlageschluessel?: string | null;
  betrag_cent?: number | string | null;
  /** Die Antwort „doch umlegen“ (ADR 0372, Punkt 7). Fehlt sie, gilt keine. */
  doch_umlegen_am?: string | null;
  /** Die Wahl „nicht umlegen“ im Zweifelsfall (ADR 0376). Fehlt sie, gilt keine. */
  nicht_umlegen_am?: string | null;
};

/**
 * Welche bestaetigten Zeilen in die Abrechnung eines Zeitraums eingehen. Rein.
 *
 * Die eine Auswahl fuer `ladeUndRechne` und fuer die Summe der umlagefaehigen
 * Kosten in der Entwurfsliste (Issue #511). Zwei Stellen, die je fuer sich
 * entscheiden, welche Zeile zaehlt, laufen auseinander, sobald eine Regel
 * dazukommt -- genau das ist mit ADR 0259 geschehen: die Abrechnung liess das
 * Sammelkonto Heizkosten aus, die Positionstabelle zaehlte es mit.
 *
 * Drei Schritte, in dieser Reihenfolge:
 *  1. Der Beleg faellt in den Zeitraum (`belegImAbrechnungszeitraum`, ADR 0253).
 *  2. Heizkosten zaehlen einmal (ADR 0259): die Heizzeile einer
 *     Hausgeldabrechnung bleibt draussen, wenn Messdienstzeilen derselben Art
 *     ihren Leistungszeitraum decken -- gemessen nur an Belegen, die selbst in
 *     diesen Zeitraum fallen.
 *  3. Was schon im Messdienst steht, zaehlt einmal (ADR 0372): eine
 *     Kostenzeile, die in einem Posten einer Messdienstabrechnung steckt, die
 *     selbst in diesen Zeitraum faellt, bleibt draussen, solange der Vermieter
 *     nicht gesagt hat, sie doch umzulegen. Kommen fuer einen Posten mehrere
 *     Zeilen in Frage, bleibt nur die draussen, die der Vermieter gewaehlt
 *     hat (ADR 0376). Die Posten je Messdienstabrechnung
 *     gibt der Aufrufer in `messdienstposten`; ohne sie gilt dieser Schritt
 *     nicht. Verglichen wird der gespeicherte Betrag der Zeile, beim
 *     Leistungsprinzip vor dem Teilen: der Posten nennt die ganze Rechnung.
 *
 * `belege` sind die **bestaetigten** Belege; mit Vorschlaegen wird nicht
 * gerechnet (Regel 8, ADR 0052). Die Reihenfolge der Eingaben bleibt in jeder
 * Liste erhalten: der Fingerabdruck (ADR 0231) vergleicht der Reihe nach.
 *
 * `gezaehlt` sind die Zeilen der Belege im Zeitraum ohne die ausgelassenen,
 * mit und ohne Schluessel. Was davon ohne Schluessel ist, haelt die Abrechnung
 * an (ADR 0254); das entscheidet der Aufrufer.
 *
 * Abschlagsrechnungen und Mahnungen tragen keine eigenen Kosten (ADR 0296):
 * sie stehen nicht in `imZeitraum`, ihre Zeilen nicht in `gezaehlt`, sondern
 * in `ohneEigeneKosten` die, die mit einer Kostenzeile in den Zeitraum fallen.
 * Ob ihre Rechnung da ist, prueft der Aufrufer (`zugehoerigeRechnung`).
 */
export function zeilenDerAbrechnung<B extends Auswahlbeleg, P extends Auswahlzeile>(
  prinzip: string | null,
  belege: readonly B[],
  positionen: readonly P[],
  codeVon: (kostenartId: string) => string,
  z: Zeitraum,
  /** Die Posten je Messdienstabrechnung (ADR 0372), nach Kennung des Belegs. */
  messdienstposten: ReadonlyMap<string, readonly Messdienstposten[]> = new Map(),
): {
  imZeitraum: B[]; ohneEigeneKosten: B[]; vorrangzeilen: Vorrangzeile[]; gedeckt: VomMessdienstGedeckt[];
  imMessdienst: ImMessdienst[]; gezaehlt: P[];
} {
  const jeBeleg = new Map<string, P[]>();
  for (const p of positionen) jeBeleg.set(p.beleg_id, [...(jeBeleg.get(p.beleg_id) ?? []), p]);

  const imZeitraumAlle = belege.filter((b) => belegImAbrechnungszeitraum(prinzip, b, jeBeleg.get(b.id) ?? [], z));
  const ohneEigeneKosten = imZeitraumAlle
    .filter((b) => traegtKeineEigenenKosten(b.geltende_art) && (jeBeleg.get(b.id) ?? []).length > 0);
  const imZeitraum = imZeitraumAlle.filter((b) => !traegtKeineEigenenKosten(b.geltende_art));
  const imZeitraumIds = new Set(imZeitraum.map((b) => b.id));
  const artNachBeleg = new Map(belege.map((b) => [b.id, b.geltende_art]));

  const vorrangzeilen: Vorrangzeile[] = positionen
    .filter((p) => imZeitraumIds.has(p.beleg_id))
    .map((p) => ({
      id: p.id,
      belegId: p.beleg_id,
      belegart: artNachBeleg.get(p.beleg_id) ?? null,
      kostenartCode: codeVon(p.kostenart_id),
      von: p.leistungszeitraum_von,
      bis: p.leistungszeitraum_bis,
    }));
  const gedeckt = vomMessdienstGedeckt(vorrangzeilen);
  const vomVorrang = new Set(gedeckt.map((g) => g.positionId));

  // Die Posten nur der Messdienstabrechnungen, die selbst in diesem Zeitraum
  // zaehlen (ADR 0372, Punkt 4, dieselbe Regel wie ADR 0259). Eine Zeile, die
  // schon der Vorrang auslaesst, wird nicht noch einmal genannt.
  const posten = imZeitraum
    .filter((b) => b.geltende_art === 'messdienstabrechnung')
    .flatMap((b) => messdienstposten.get(b.id) ?? []);
  const positionNach = new Map(positionen.map((p) => [p.id, p]));
  const imMessdienst = imMessdienstEnthalten(
    vorrangzeilen.filter((v) => !vomVorrang.has(v.id)).map((v) => ({
      id: v.id,
      belegId: v.belegId,
      belegart: v.belegart,
      kostenartCode: v.kostenartCode,
      betragCent: cent(positionNach.get(v.id)?.betrag_cent ?? null),
      dochUmlegenAm: positionNach.get(v.id)?.doch_umlegen_am ?? null,
      nichtUmlegenAm: positionNach.get(v.id)?.nicht_umlegen_am ?? null,
    })),
    posten,
  );
  const ausgelassen = new Set([
    ...vomVorrang,
    ...imMessdienst.filter(bleibtDraussen).map((m) => m.positionId),
  ]);
  const imZeitraumGezaehlt = positionen.filter((p) => imZeitraumIds.has(p.beleg_id) && !ausgelassen.has(p.id));

  // Beim Leistungsprinzip zaehlt jede Zeile nur mit dem Teil, der in den
  // Zeitraum faellt (ADR 0290). Eine Zeile, die ihn nicht beruehrt, zaehlt
  // gar nicht -- bis hierher zaehlte der Beleg mit allen seinen Zeilen.
  // Hausgeld, Messdienst und Betraege je Einheit bleiben ungeteilt.
  // Hausgeld und Messdienst: der Beleg ist schon als Ganzes im Zeitraum,
  // also zaehlen alle seine Zeilen ungeteilt.
  const gezaehlt = prinzip !== 'leistung' ? imZeitraumGezaehlt : imZeitraumGezaehlt.flatMap((p) => {
    const art = artNachBeleg.get(p.beleg_id) ?? null;
    return wirdNichtGeteilt(art) ? [p] : zeilenNachLeistung(art, [p], z);
  });

  return { imZeitraum, ohneEigeneKosten, vorrangzeilen, gedeckt, imMessdienst, gezaehlt };
}

/**
 * Die Posten der Messdienstabrechnungen `belegIds`, aus ihrer juengsten
 * Lesung, je Beleg (ADR 0372, Punkt 1). Fuer `zeilenDerAbrechnung`. Welche
 * Messdienstabrechnung in einem Zeitraum zaehlt, entscheidet erst dort die
 * Regel; hier wird nur gelesen. Ohne Lesung oder ohne erkannte Posten fehlt
 * der Beleg in der Karte. Wirft, wenn die Datenbank nicht antwortet, wie jede
 * Abfrage von `ladeUndRechne`.
 *
 * Dieselbe Quelle wie der Vergleich des Abrechnungsdienstes (ADR 0360,
 * `messdiensteDesHauses` in lib/server/belegentwurf.ts): die juengste Lesung
 * des Kopfes, wie ueberall sonst.
 */
export async function ladeMessdienstposten(
  client: Datenbankclient,
  belegIds: readonly string[],
): Promise<Map<string, Messdienstposten[]>> {
  const posten = new Map<string, Messdienstposten[]>();
  if (belegIds.length === 0) return posten;
  const lesungen = await client.from('beleg_extraktion').select('beleg_id, gelesen, erstellt_am')
    .in('beleg_id', [...belegIds]).order('erstellt_am').order('id');
  if (lesungen.error) throw new Error(`Lesungen der Messdienstabrechnungen lesen: ${lesungen.error.message}`);
  // Aufsteigend, also gewinnt die juengste.
  const juengste = new Map<string, unknown>();
  for (const l of lesungen.data as { beleg_id: string; gelesen: unknown }[]) juengste.set(String(l.beleg_id), l.gelesen ?? null);
  for (const [id, gelesen] of juengste) {
    const p = postenDerMessdienstabrechnung(id, gelesen);
    if (p.length > 0) posten.set(id, p);
  }
  return posten;
}

/**
 * Die anderen Kandidaten desselben Postens im Zweifelsfall (ADR 0376), mit
 * Rechnung und Betrag. Leer im eindeutigen Fall. Rein.
 */
export function andereKandidaten(
  m: Pick<ImMessdienst, 'zweifel'>,
  positionNach: ReadonlyMap<string, { beleg_id: string; betrag_cent?: number | string | null }>,
): ImMessdienstAnDerRechnung['andere_kandidaten'] {
  return (m.zweifel?.andere ?? []).flatMap((id) => {
    const p = positionNach.get(id);
    return p ? [{ position_id: id, beleg_id: p.beleg_id, betrag_cent: cent(p.betrag_cent ?? null) }] : [];
  });
}

/**
 * Die Werte des Satzes zu einer Kostenzeile, die im Messdienst steckt (ADR
 * 0372), fuer `im_messdienst_enthalten` und `im_messdienst_doch_umgelegt`.
 * Die Summe nur, wenn erst sie den Posten ergibt. Rein.
 */
export function imMessdienstWerte(
  m: Pick<ImMessdienst, 'posten' | 'ueberSumme'>,
  betragCent: number,
  kostenart: string | null,
  lieferant: string | null,
): ImMessdienstAnDerRechnung['werte'] {
  return {
    kostenart: kostenart?.trim() || null,
    betrag: `${centZuEuro(betragCent)} €`,
    lieferant: lieferant?.trim() || null,
    summe: m.ueberSumme ? `${centZuEuro(m.posten.cent)} €` : null,
  };
}

/**
 * Die umlagefaehigen Kosten gesamt: die Betraege der gezaehlten Zeilen mit
 * einem Schluessel, der nicht `nicht_umlagefaehig` ist. Issue #511.
 *
 * Nur ueber `gezaehlt` aus `zeilenDerAbrechnung` aufzurufen. Rechnet die
 * Abrechnung, ist es dieselbe Zahl wie `gesamtCent - nichtUmlagefaehigCent`
 * des Rechenkerns; tests/abrechnung-vorrang.test.ts haelt beide zusammen.
 *
 * **Vor dem Vorwegabzug** (ADR 0148): der Abzug ist umlagefaehig und traegt
 * die gewerbliche Einheit, er steht im Dokument als "abzüglich Gewerbe" neben
 * dem vollen Betrag. Eine Zeile ohne Schluessel zaehlt nicht, sie haelt die
 * Abrechnung an (ADR 0254).
 */
export function umlagefaehigGesamtCent(
  gezaehlt: readonly { betrag_cent: number | string | null; umlageschluessel: string | null }[],
): number {
  return gezaehlt.reduce(
    (summe, p) => (p.umlageschluessel === null || p.umlageschluessel === 'nicht_umlagefaehig'
      ? summe
      : summe + cent(p.betrag_cent)),
    0,
  );
}

/**
 * Die Einheiten, bei denen der Miteigentumsanteil fehlt oder null ist.
 *
 * Gegenstueck zur Pruefung der Wohnflaeche weiter unten, als eigene Funktion,
 * damit sie ohne Datenbank pruefbar ist.
 */
export function ohneMiteigentumsanteil(
  einheiten: ReadonlyArray<{ id: string; miteigentumsanteil: string | number | null }>,
): string[] {
  return einheiten
    .filter((e) => anteilZehntausendstel(e.miteigentumsanteil) <= 0)
    .map((e) => String(e.id));
}

/**
 * Ganze Cent aus einem bigint. Der Treiber liefert ihn als number.
 *
 * Ausgefuehrt am 2026-09-13, weil der Einnahmenabgleich (ADR 0095) dieselben
 * Spalten liest und dieselbe Pruefung braucht. Zwei Fassungen der Wache zu
 * Regel 1 waeren eine zu viel.
 */
export function cent(wert: number | string | null): number {
  const n = typeof wert === 'string' ? Number(wert) : (wert ?? 0);
  if (!Number.isSafeInteger(n)) {
    throw new Error(
      `Der Betrag ${wert} ist keine ganze Zahl in Cent, die sich sicher rechnen lässt. `
        + 'Regel 1 verlangt ganze Cent.',
    );
  }
  return n;
}

/** Der Tag davor, fuer das Ende einer Zeitscheibe. */
function tagDavor(t: Tag): Tag {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

function zwei(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Die Personenzahl, die ein Vertrag ausdruecklich nennt, je Kopf des Vertrags,
 * in Hundertsteln: nur mit Fundstelle, sonst ist sie gezaehlt (ADR 0219,
 * Punkt 4). Aus der juengsten Lesung. Faellt die Abfrage aus, gibt es keine;
 * der Vorschlag faellt dann auf die Zahl der Mieter zurueck.
 */
async function personenzahlenDerVertraege(angemeldet: Angemeldet, koepfe: readonly string[]): Promise<Map<string, number>> {
  const zahlen = new Map<string, number>();
  if (koepfe.length === 0) return zahlen;
  const lesungen = await angemeldet.client.from('beleg_extraktion')
    .select('beleg_id, gelesen').in('beleg_id', [...new Set(koepfe)]).order('erstellt_am');
  if (lesungen.error) {
    console.error(`Personenzahl der Verträge lesen: ${lesungen.error.message}`);
    return zahlen;
  }
  // Aufsteigend, also gewinnt die juengste.
  for (const l of lesungen.data as { beleg_id: string; gelesen: Record<string, unknown> | null }[]) {
    const g = l.gelesen ?? {};
    const zahl = typeof g.personenzahl_bei_einzug === 'string' ? g.personenzahl_bei_einzug.trim() : '';
    const fundstelle = typeof g.personenzahl_bei_einzug_fundstelle === 'string' ? g.personenzahl_bei_einzug_fundstelle.trim() : '';
    if (/^\d{1,2}$/.test(zahl) && fundstelle !== '') zahlen.set(l.beleg_id, Number(zahl) * 100);
    else zahlen.delete(l.beleg_id);
  }
  return zahlen;
}

/**
 * Das Hindernis eines vorlaeufigen Endes (ADR 0336, Punkt 5), oder null. Der
 * Nachfolger ist das naechste Mietverhaeltnis derselben Wohnung, das nach
 * diesem beginnt. Rein.
 */
export function auszugOffen(
  m: { id: string; einheit_id: string; beginn: string; ende: string | null; ende_vorlaeufig?: boolean | null },
  alle: readonly { id: string; einheit_id: string; beginn: string }[],
): Extract<Serverhindernis, { art: 'auszug_vorlaeufig' }> | null {
  if (m.ende_vorlaeufig !== true || m.ende === null) return null;
  const nachfolger = alle
    .filter((n) => n.einheit_id === m.einheit_id && n.id !== m.id && n.beginn > m.beginn)
    .sort((a, b) => a.beginn.localeCompare(b.beginn))[0] ?? null;
  return {
    art: 'auszug_vorlaeufig',
    mietverhaeltnis: m.id,
    ende_spaetestens: m.ende,
    einzug_nachfolger: nachfolger?.beginn ?? null,
  };
}

/**
 * Das Wirtschaftsjahr eines Objekts.
 *
 * Gleiche Rechnung wie `abrechnungszeitraum()` in lib/rechnen.ts, hier auf
 * Zahlen statt auf Formularfeldern. Die beiden getrennt zu halten ist billiger,
 * als eine Funktion zu bauen, die beide Formen kennt — siehe ADR 0047.
 */
export function wirtschaftsjahr(beginnMonat: number, beginnTag: number, jahr: number): Zeitraum {
  const monat = beginnMonat || 1;
  const tag = beginnTag || 1;
  const von = `${jahr}-${zwei(monat)}-${zwei(tag)}`;
  const d = new Date(Date.UTC(jahr + 1, monat - 1, tag));
  const bis = tagDavor(`${d.getUTCFullYear()}-${zwei(d.getUTCMonth() + 1)}-${zwei(d.getUTCDate())}`);
  return { von, bis };
}

/**
 * Zeitscheiben in Belegungen: jede Stufe gilt bis zum Tag vor der naechsten.
 *
 * `gueltig_bis` steht in der Datenbank und wird trotzdem nicht bevorzugt: der
 * Rechenkern erwartet eine luckenlose Kette bis zum Ende des
 * Mietverhaeltnisses, und eine Stufe ohne Ende meint genau das.
 */
export function alsBelegungen(
  stufen: Array<{ gueltig_ab: string; gueltig_bis: string | null; personen_hundertstel: number }>,
  bis: Tag,
): Belegung[] {
  const sortiert = [...stufen].sort((a, b) => (a.gueltig_ab < b.gueltig_ab ? -1 : 1));
  return sortiert
    .map((s, i) => ({
      von: s.gueltig_ab,
      bis: sortiert[i + 1] ? tagDavor(sortiert[i + 1].gueltig_ab) : (s.gueltig_bis ?? bis),
      // Die Spalte traegt bereits Hundertstel: 2,23 Personen stehen als 223.
      // Migration 0010 hat sie dafuer umbenannt und den Typ geaendert. Hier
      // noch einmal mit hundert zu multiplizieren waere genau der Fehler, den
      // der Name verhindern soll.
      personenHundertstel: cent(s.personen_hundertstel),
    }))
    .filter((b) => b.von <= b.bis);
}

/** Der Tag danach. */
export function tagDanach(t: Tag): Tag {
  const d = new Date(`${t}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Der erste Tag der Mietzeit im Zeitraum, fuer den keine Personenzahl gilt,
 * oder null, wenn jeder Tag eine hat. ADR 0288, Issue #666.
 *
 * Die Stufen werden gelesen wie beim Rechnen (`alsBelegungen`): jede gilt bis
 * zum Tag vor der naechsten, die letzte bis zu ihrem `gueltig_bis` oder bis
 * zum Ende des Mietverhaeltnisses. Eine Luecke gibt es also nur vor der
 * ersten Stufe oder nach einer letzten, die frueher endet.
 *
 * `folgende` ist die Zahl der Stufe, die nach der Luecke beginnt, oder null,
 * wenn keine folgt: die Antwort „gilt seit“ auf die Frage nach der Zahl.
 */
export function ersterTagOhnePersonenzahl(
  stufen: Array<{ gueltig_ab: string; gueltig_bis: string | null; personen_hundertstel: number }>,
  mietzeit: { beginn: Tag; ende: Tag | null },
  zeitraum: Zeitraum,
): { ab: Tag; folgende: number | null } | null {
  const von = mietzeit.beginn > zeitraum.von ? mietzeit.beginn : zeitraum.von;
  const bis = mietzeit.ende !== null && mietzeit.ende < zeitraum.bis ? mietzeit.ende : zeitraum.bis;
  if (von > bis) return null;

  let tag = von;
  for (const b of alsBelegungen(stufen, mietzeit.ende ?? '9999-12-31')) {
    if (b.bis < tag) continue;
    if (b.von > tag) return { ab: tag, folgende: b.personenHundertstel };
    if (b.bis >= bis) return null;
    tag = tagDanach(b.bis);
  }
  return { ab: tag, folgende: null };
}

// --- Laden und rechnen -------------------------------------------------------

/**
 * Liest den Bestand eines Objekts und rechnet das Wirtschaftsjahr.
 *
 * Alle Abfragen laufen unter den Zugriffsregeln des angemeldeten Nutzers. Ein
 * fremdes Objekt liefert null Zeilen und ist von einem nicht vorhandenen nicht
 * zu unterscheiden.
 *
 * **Jede Liste wird fest sortiert gelesen, zuletzt nach `id`.** Der
 * Rechenkern uebernimmt die Reihenfolge seiner Eingaben in die Listen des
 * Ergebnisses (Einheiten, Mietverhaeltnisse, Zeilen), und der Fingerabdruck
 * (ADR 0231) wie `gleicherInhalt` (ADR 0205) vergleichen Listen der Reihe
 * nach. Ohne `order` liefert die Datenbank eine Reihenfolge, die sie nicht
 * zusagt; derselbe Stand haette dann zwei Abdruecke haben koennen, und eine
 * Handlung waere mit `stand_geaendert` abgewiesen oder ein Entwurf samt
 * Haken ersetzt worden. Durchsicht von #509, 2026-09-30.
 *
 * An den Betraegen aendert die Reihenfolge nichts: `verteile` schneidet
 * jeden Anteil fuer sich ab und laesst den Rest beim Vermieter, ohne ihn
 * einer Stelle der Liste zuzuschlagen, und alle Summen sind Summen.
 *
 * **Die Kostenzeilen des Ergebnisses sind nicht die Kostenpositionen.** Seit
 * ADR 0371 (vorher ADR 0347 je Lieferant) gehen Positionen derselben
 * Kostenart als eine Zeile in die Verteilung, gleich von welchem Lieferanten
 * (`kostenzeilenDerAbrechnung`), und die Zeilen stehen nach dem Katalog,
 * nicht nach Kennung.
 */
export async function ladeUndRechne(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  /** Der Tag, an dem gerechnet wird, fuer "der Zeitraum laeuft noch". Nur fuer Tests anders. */
  stichtag: string = heute(),
  /**
   * Was der Aufrufer schon geladen hat und hier wiederverwendet wird: die
   * eigenen Abrechnungen des Hauses mit ihren Wohnungen und Lesungen, fuer
   * den Vorschlag am Hindernis `keine_wohnflaeche` (ADR 0356). `ladePruefung`
   * braucht sie ohnehin fuer den Vergleich der Vorauszahlung.
   */
  vorgeladen: { abrechnungenDesHauses?: AbrechnungenDesHauses } = {},
): Promise<Serverbefund> {
  const { client } = angemeldet;

  // Gelesen wird in drei Wellen statt Lesung fuer Lesung (Lasse, 2026-10-30,
  // ADR 0443): jede Welle wartet nur auf das, wovon sie abhaengt. Erst alles,
  // was nur das Haus und das Jahr braucht; dann, was an Wohnungen und
  // Belegen haengt; dann, was an Mietverhaeltnissen und Kostenzeilen haengt.
  // Bis dahin waren es zwoelf bis vierzehn Runden nacheinander, und dieser
  // Lauf steht hinter dem Schritt "Pruefen" und, je Haus, hinter den offenen
  // Punkten der Startseite. Gerechnet wird wie vorher; geprueft und
  // ausgewertet wird in derselben Reihenfolge wie vorher.
  const [objekt, alleEinheiten, belegeRoh, mengen, unbestaetigt, abzuege] = await Promise.all([
    client.from('objekt')
      .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag, abrechnungsprinzip, ist_weg, eigentuemergemeinschaft_beantwortet_am')
      .eq('id', objektId).maybeSingle(),
    // Nach der Bezeichnung wie in den Stammdaten (`ladeObjektbaeume`), damit
    // die Abrechnung die Einheiten in derselben Reihenfolge nennt.
    client.from('einheit')
      .select('id, bezeichnung, wohnflaeche_m2, miteigentumsanteil, nutzungsart, an_zentralheizung, warmwasser_zentral').eq('objekt_id', objektId)
      .order('bezeichnung').order('id'),
    // Bestaetigte Belege und ohne Karte uebernommene Rechnungen, siehe unten.
    client.from('beleg')
      .select('id, lieferant, rechnungsnummer, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, bruttobetrag_cent, teil_von, geltende_art, vom_nutzer_geprueft, automatisch_uebernommen_am')
      .eq('objekt_id', objektId).or('vom_nutzer_geprueft.eq.true,automatisch_uebernommen_am.not.is.null')
      .order('erstellt_am').order('id'),
    // Die selbst abgelesenen Wassermengen des Jahres, siehe unten.
    client.from('verbrauchsmenge')
      .select('einheit_id, nutzung_von, nutzung_bis, menge_liter')
      .eq('objekt_id', objektId).eq('jahr', jahr)
      .order('einheit_id').order('nutzung_von', { nullsFirst: true }).order('id'),
    // Die noch nicht bestaetigten Belege des Hauses und die ohne Haus, siehe unten.
    client.from('beleg')
      .select('id, objekt_id, lieferant, rechnungsdatum, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, bruttobetrag_cent, geltende_art, bestaetigte_art, erklaerte_art, teil_von')
      .or(`objekt_id.eq.${objektId},and(objekt_id.is.null,objekt_vorbelegt_id.is.null),`
        + `and(objekt_id.is.null,objekt_vorbelegt_id.eq.${objektId})`)
      .eq('vom_nutzer_geprueft', false).is('teil_von', null)
      .is('automatisch_uebernommen_am', null)
      .order('erstellt_am').order('id'),
    // Der Vorwegabzug des Jahres, siehe unten.
    client.from('vorwegabzug')
      .select('kostenart_id, betrag_cent, quelle, einheit_id, in_pauschalmiete')
      .eq('objekt_id', objektId).eq('jahr', jahr)
      .order('kostenart_id').order('id'),
  ]);
  if (objekt.error) throw new Error(`Objekt lesen: ${objekt.error.message}`);
  if (!objekt.data) return nichtGerechnet([{ art: 'objekt_fehlt' }]);

  const z = wirtschaftsjahr(
    objekt.data.wirtschaftsjahr_beginn_monat,
    objekt.data.wirtschaftsjahr_beginn_tag,
    jahr,
  );

  // Ohne die Garagen (ADR 0346): sie nehmen an keiner Verteilung teil, und
  // mit ihnen fallen ihre Mietverhaeltnisse aus Personenzahl, Vorauszahlung
  // und den Ergebnissen heraus.
  if (alleEinheiten.error) throw new Error(`Einheiten lesen: ${alleEinheiten.error.message}`);
  const einheiten = { data: ohneGaragen(alleEinheiten.data) };

  const gruende: Serverhindernis[] = [];
  if (einheiten.data.length === 0) gruende.push({ art: 'keine_wohnung' });

  const einheitIds = einheiten.data.map((e) => e.id);

  // Mietverhaeltnisse haengen an der Einheit, nicht am Objekt.
  // Bewusst auch bei leerer Liste abgefragt: die Abkuerzung
  // `laenge === 0 ? { data: [] } : await ...` laesst den erzeugten Typ
  // zusammenfallen, und `in(spalte, [])` liefert ohnehin nichts.
  //
  // Belege, ihre Kostenzeilen und die Posten der Messdienstabrechnungen
  // haengen nicht an den Mietverhaeltnissen und kommen in derselben Welle.
  if (belegeRoh.error) throw new Error(`Belege lesen: ${belegeRoh.error.message}`);
  const belege = { data: belegeRoh.data.filter((b) => b.vom_nutzer_geprueft === true || (b.automatisch_uebernommen_am ?? null) !== null) };
  const belegIds = belege.data.map((b) => b.id);
  const [mvs, positionen, messdienstposten] = await Promise.all([
    client
      .from('mietverhaeltnis')
      .select('id, einheit_id, beginn, ende, beleg_id, ende_vorlaeufig, umlagevereinbarung, wartung_eigene_therme')
      .in('einheit_id', einheitIds)
      .lte('beginn', z.bis)
      .or(`ende.is.null,ende.gte.${z.von}`)
      .order('beginn').order('id'),
    client
      .from('kostenposition')
      // Die Auswahl steht in einer Zeile und wird nicht zusammengesetzt:
      // supabase-js leitet den Ergebnistyp aus dem Literal ab. Aus einem
      // zusammengesetzten Ausdruck wird `string`, und der Typ faellt auf
      // GenericStringError zurueck — der Fehler zeigt dann auf jede Spalte
      // statt auf die Ursache.
      .select('id, beleg_id, kostenart_id, betrag_cent, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel, einheit_id, schluessel_herkunft, umlage_bestaetigt_am, doch_umlegen_am, nicht_umlegen_am, lohnkosten_cent, ohne_einheiten, anteile_bezeichnung')
      .in('beleg_id', belegIds)
      .order('id'),
    // Die Posten der bestaetigten Messdienstabrechnungen (ADR 0372), siehe unten.
    ladeMessdienstposten(
      client, belege.data.filter((b) => b.geltende_art === 'messdienstabrechnung').map((b) => b.id),
    ),
  ]);
  if (mvs.error) throw new Error(`Mietverhältnisse lesen: ${mvs.error.message}`);
  if (mvs.data.length === 0) gruende.push({ art: 'kein_mietverhaeltnis' });

  const mvIds = mvs.data.map((m) => m.id);
  if (positionen.error) throw new Error(`Positionen lesen: ${positionen.error.message}`);
  // Eine Zeile ohne Kostenart (ADR 0495, Punkt 6; Migration 0160) traegt hier
  // den leeren Code: jede Nachschlagetabelle findet ihn nicht und faellt auf
  // ihren Ersatz zurueck, und sie steht als eigene Zeile „Ohne Kostenart“ bei
  // den nicht umlagefaehigen Kosten. Sie traegt immer `nicht_umlagefaehig`.
  const positionenDaten = positionen.data.map((p) => ({ ...p, kostenart_id: p.kostenart_id ?? OHNE_KOSTENART }));
  const artIds = [...new Set(positionenDaten.map((p) => p.kostenart_id))].filter((id) => id !== OHNE_KOSTENART);
  const positionsIds = positionenDaten.map((p) => p.id);
  // Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357). Nur an
  // Zeilen mit diesem Schluessel und ohne Einheit schreibt das Bestaetigen
  // welche; an jeder anderen zaehlen sie nicht.
  const mitAnteilenIds = positionenDaten
    .filter((p) => p.umlageschluessel === 'direktzuordnung' && p.einheit_id === null).map((p) => p.id);
  // Zwei Pruefungen, die nur lesen und erst weiter unten gebraucht werden,
  // beginnen schon jetzt und werden dort abgewartet, wo sie bisher standen:
  // die Reihenfolge der Gruende und Hinweise bleibt. Ohne den leeren `catch`
  // gaelte ein Fehler als unbehandelt, solange niemand wartet; abgewartet
  // wirft er wie bisher.
  const ungepruefteMvs = ungepruefteMietverhaeltnisse(angemeldet, mvs.data);
  ungepruefteMvs.catch(() => {});
  const alteAbrechnung = alteAbrechnungNichtUebernommen(angemeldet, objektId, objekt.data, jahr, positionenDaten);
  alteAbrechnung.catch(() => {});
  const [vorauszahlungen, personen, mieter, eingaenge, arten, jeEinheit, anteilDaten, bisherige] = await Promise.all([
    client.from('vorauszahlung_zeitraum')
      .select('id, mietverhaeltnis_id, gueltig_ab, gueltig_ab_fruehestens, betriebskosten_cent, heizkosten_cent')
      .in('mietverhaeltnis_id', mvIds)
      .order('mietverhaeltnis_id').order('gueltig_ab').order('id'),
    client.from('personenzahl_zeitraum')
      .select('mietverhaeltnis_id, gueltig_ab, gueltig_bis, personen_hundertstel, bestaetigt_bis, aus_beleg_id')
      .in('mietverhaeltnis_id', mvIds)
      .order('mietverhaeltnis_id').order('gueltig_ab').order('id'),
    // Nicht zum Rechnen, sondern damit jede Zeile sagen kann, fuer wen sie
    // ist. Bis zum 2026-09-20 stand hier die rohe Kennung, und die stand
    // danach auf der Freigabekarte und in jeder Absage. → ADR 0142
    mieterJeMietverhaeltnis(angemeldet, mvIds),
    // Was als Vorauszahlung geleistet ist (ADR 0303): die Angabe des
    // Vermieters im Schritt Kosten, die bestaetigte Summe des Zeitraums. Eine
    // in den Finanzen ueber das ganze Jahr vollstaendig bestaetigte Miete
    // gilt auch dafuer (ADR 0399, Punkt 5; `zeilenFuerVorauszahlung`).
    client.from('zahlung')
      .select('mietverhaeltnis_id, betrag_cent, art, vorauszahlung_vollstaendig, umfang, miete_vollstaendig, miete_bestaetigt_bis')
      .in('mietverhaeltnis_id', mvIds).eq('art', 'vermieter_bestaetigt')
      .gte('datum', z.von).lte('datum', z.bis)
      .order('mietverhaeltnis_id').order('id'),
    // Die Bezeichnungen getrennt holen statt ueber einen Verbund: der erzeugte
    // Typ eines Verbunds ist bei supabase-js nicht zuverlaessig ableitbar, und
    // eine Bezeichnung ist reine Anzeige.
    client
      .from('kostenart').select('id, code, bezeichnung, umlagefaehigkeit, rechtsgrundlage').in('id', artIds).order('id'),
    client
      .from('kostenposition_einheit')
      .select('kostenposition_id, einheit_id, betrag_cent, nutzung_von, nutzung_bis')
      .in('kostenposition_id', positionsIds)
      .order('kostenposition_id').order('einheit_id').order('nutzung_von', { nullsFirst: true }).order('id'),
    mitAnteilenIds.length === 0
      ? { data: [] as { kostenposition_id: string; einheit_id: string; anteil: number; herkunft: string }[], error: null }
      : client.from('kostenposition_anteil').select('kostenposition_id, einheit_id, anteil, herkunft')
        .in('kostenposition_id', mitAnteilenIds).order('kostenposition_id').order('einheit_id'),
    // Was ein uebernommenes Schreiben als bisherige Vorauszahlung nennt, wo
    // es vom System abweicht (ADR 0519, Issue #1718).
    ladeBisherigeBetraege(angemeldet, mvIds),
  ]);
  if (vorauszahlungen.error) throw new Error(`Vorauszahlungen lesen: ${vorauszahlungen.error.message}`);
  if (!Array.isArray(bisherige)) throw new Error(bisherige.meldung);
  if (eingaenge.error) throw new Error(`Zahlungen lesen: ${eingaenge.error.message}`);
  if (personen.error) throw new Error(`Personenzahlen lesen: ${personen.error.message}`);
  if (!(mieter instanceof Map)) throw new Error(mieter.meldung);

  const wohnungNach = new Map(einheiten.data.map((e) => [e.id, String(e.bezeichnung ?? '')]));

  // Bestaetigte Belege und ohne Karte uebernommene Rechnungen (ADR 0315,
  // Punkt 2). Ein Beleg, der nur gelesen ist, ist ein Vorschlag, und mit
  // Vorschlaegen wird nicht gerechnet (Regel 8, ADR 0052). Eine ohne Karte
  // uebernommene Rechnung hat ihre Kostenzeilen, weil der Server sie durchweg
  // klar gelesen fand; geprueft wird sie mit der Freigabe (Punkt 3). Der
  // Filter steht zweimal, in der Abfrage und danach: die Nachbauten der
  // Datenbank in den Tests werten `or` nicht aus.
  // (Gelesen in der ersten Welle, gefiltert in der zweiten.)
  /** Ohne Karte uebernommen und noch nicht geprueft (ADR 0315). */
  const ohneKarte = new Set(belege.data.filter((b) => b.vom_nutzer_geprueft !== true).map((b) => b.id));

  if (arten.error) throw new Error(`Kostenarten lesen: ${arten.error.message}`);
  const bezeichnungNach = new Map(arten.data.map((a) => [a.id, a.bezeichnung]));
  const codeNach = new Map(arten.data.map((a) => [a.id, a.code]));
  const nieUmlagefaehig = new Set(arten.data.filter((a) => a.umlagefaehigkeit === 'nein').map((a) => a.id));
  // Die Daten der Warnung je Kostenart (ADR 0316, Punkt 2).
  const warnungNach = new Map(arten.data.map((a) => [a.id, umlagewarnung(a)]));

  if (jeEinheit.error) throw new Error(`Beträge je Einheit lesen: ${jeEinheit.error.message}`);

  if (anteilDaten.error) throw new Error(`Anteile je Einheit lesen: ${anteilDaten.error.message}`);
  const { anteileNach, ausAbrechnung } = anteileAus(anteilDaten.data);

  // Die selbst abgelesenen Wassermengen des Jahres, fuer `verbrauch` (ADR
  // 0289). Je Haus und Jahr, nicht je Rechnung: sie gelten fuer jede Zeile
  // nach Verbrauch, Wasser wie Abwasser. `einheit_id` null ist der
  // Hauptzaehler. (Gelesen in der ersten Welle.)
  if (mengen.error) throw new Error(`Wassermengen lesen: ${mengen.error.message}`);

  // --- Vollstaendigkeit ------------------------------------------------------
  // Was die Datenbankbedingungen nicht abdecken: Ueberlappung und Pflichtfelder
  // halten sie, das Vorhandensein nicht.

  // Ein Schreiben belegt eine andere bisherige Vorauszahlung ab seinem Monat
  // (ADR 0519): beginnt der Zeitraum am oder nach seinem Datum, rechnet er ab
  // diesem Monat mit dem Betrag laut Schreiben, ohne Frage und ohne dass die
  // Stufe in die Datenbank geht (ADR 0231). Sonst fragt die Abrechnung, unten.
  const bisherigeImZeitraum = bisherigeBetraegeImZeitraum(bisherige, mvs.data, vorauszahlungen.data, z);
  const vorauszahlungenDerRechnung = [
    ...vorauszahlungen.data,
    ...bisherigeImZeitraum.stufen.map((b) => ({
      id: `belegt:${b.mietverhaeltnis_id}:${b.gueltig_ab}`, mietverhaeltnis_id: b.mietverhaeltnis_id,
      gueltig_ab: b.gueltig_ab, gueltig_ab_fruehestens: null as string | null,
      betriebskosten_cent: b.betriebskosten_cent, heizkosten_cent: b.heizkosten_cent,
    })),
  ].sort((a, b) => a.mietverhaeltnis_id.localeCompare(b.mietverhaeltnis_id)
    || a.gueltig_ab.localeCompare(b.gueltig_ab) || a.id.localeCompare(b.id));
  const vzNach = new Map<string, typeof vorauszahlungenDerRechnung>();
  for (const v of vorauszahlungenDerRechnung) {
    vzNach.set(v.mietverhaeltnis_id, [...(vzNach.get(v.mietverhaeltnis_id) ?? []), v]);
  }
  const persNach = new Map<string, typeof personen.data>();
  for (const p of personen.data) {
    persNach.set(p.mietverhaeltnis_id, [...(persNach.get(p.mietverhaeltnis_id) ?? []), p]);
  }
  // Fehlt am ersten Tag im Zeitraum eine Vorauszahlung, fehlt sie fuer diesen
  // Zeitraum, auch wenn spaeter eine beginnt (ADR 0374, Nachtrag): eine Stufe
  // ab Zeitraumbeginn sagt nichts ueber die Zeit davor.
  const ohneVorauszahlung = new Set(mvs.data.filter((m) => !vorauszahlungGiltAmNutzungsbeginn(
    (vzNach.get(m.id) ?? []).map((v) => ({ ab: v.gueltig_ab })), m.beginn, z.von,
  )).map((m) => m.id));
  for (const m of mvs.data) {
    if (ohneVorauszahlung.has(m.id)) {
      gruende.push({ art: 'keine_vorauszahlung', mietverhaeltnis: m.id });
    }
  }
  // Ein vorlaeufiges Ende, das den Zeitraum beruehrt: der Auszugstag eines
  // Vormieters ist unbekannt, und erst hier wird er gebraucht (ADR 0336,
  // Punkt 5). Mit dem Einzug des Nachfolgers als Hinweis; abgeleitet wird der
  // Tag nie, zwischen beiden kann die Wohnung leer gestanden haben.
  // Der Nachfolger kann nach dem Zeitraum beginnen; die Mietverhaeltnisse
  // oben reichen nur bis zu dessen Ende. Deshalb, nur wenn es ein vorlaeufiges
  // Ende gibt, alle der Wohnungen (Durchsicht vom 2026-10-10).
  if (mvs.data.some((m) => m.ende_vorlaeufig === true)) {
    const alle = await client.from('mietverhaeltnis').select('id, einheit_id, beginn').in('einheit_id', einheitIds);
    if (alle.error) throw new Error(`Mietverhältnisse lesen: ${alle.error.message}`);
    for (const m of mvs.data) {
      const hinweis = auszugOffen(m, alle.data);
      if (hinweis) gruende.push(hinweis);
    }
  }
  // Die geleistete Vorauszahlung je Mietverhaeltnis (ADR 0303). Ohne Angabe
  // haelt die Abrechnung an; "vollstaendig gezahlt" heisst: der vereinbarte
  // Betrag, und dann bekommt der Kern keine eigene Angabe. Ein
  // Mietverhaeltnis ohne vereinbarte Vorauszahlung haelt schon oben an.
  //
  // Solange der Zeitraum noch laeuft, wird nicht gefragt (Lasse, 2026-10-10,
  // Issue #928; Folge in ADR 0303): November und Dezember kann noch niemand
  // bestaetigen. Gerechnet wird dann mit dem vereinbarten Betrag, wie nach
  // "vollstaendig gezahlt", und ein Hinweis sagt es. Nach dem Ende des
  // Zeitraums kommt die Frage von selbst.
  const geleistetNach = new Map<string, number>();
  const laeuftNoch = z.bis >= stichtag;
  // Ob jeder Monat des Zeitraums bezahlt ist (ADR 0466, Punkt 8); nur fuer
  // Mietverhaeltnisse, an denen das Fenster „Mieteingänge“ etwas sagt.
  const ganz = await ganzBezahltImZeitraum(angemeldet, mvs.data.map((m) => m.id), z);
  if (!(ganz instanceof Map)) throw new Error(ganz.meldung);
  const angenommen: string[] = [];
  for (const m of mvs.data) {
    const angabe = geleisteteVorauszahlung(zeilenFuerVorauszahlung(
      eingaenge.data.filter((e) => e.mietverhaeltnis_id === m.id).map((e) => ({ ...e, art: e.art as Zahlungszeile['art'] })),
      z.bis,
      ganz.get(m.id),
    ));
    if (angabe === null) {
      if (ohneVorauszahlung.has(m.id)) continue;
      if (laeuftNoch) angenommen.push(m.id);
      else gruende.push({ art: 'vorauszahlung_geleistet_offen', mietverhaeltnis: m.id });
    } else if (angabe.art === 'betrag') geleistetNach.set(m.id, angabe.cent);
  }

  // Ein Beleg zaehlt, wenn eine seiner Positionen den Zeitraum beruehrt. Beim
  // Abflussprinzip entscheidet, wann bezahlt wurde, nach der einen Regel aus
  // lib/abfluss.ts (ADR 0355): Zahlungsdatum, sonst der Monat, sonst das
  // gespeicherte Jahr, sonst bei Hausgeld und Messdienst der
  // Leistungszeitraum, sonst das Rechnungsdatum. Beim Leistungsprinzip der
  // Leistungszeitraum der Position.
  const nachAbfluss = objekt.data.abrechnungsprinzip === 'abfluss';
  // Bei Hausgeld- und Messdienstabrechnungen zaehlt ohne Angabe der
  // Leistungszeitraum vor dem Rechnungsdatum: bei einem bestaetigten Beleg
  // der seiner Kostenzeilen, bei einem ungeprueften der seiner Lesung.
  const zahlungVon = (
    b: {
      zahlungsdatum: string | null; bezahlt_im_monat?: string | null; bezahlt_im_jahr?: number | null;
      rechnungsdatum: string | null; geltende_art: string | null;
    },
    leistungszeitraum: { von: string; bis: string } | null,
  ): Zahlungsangabe => ({
    zahlungsdatum: b.zahlungsdatum,
    bezahltImMonat: alsMonat(b.bezahlt_im_monat ?? null),
    bezahltImJahr: b.bezahlt_im_jahr ?? null,
    rechnungsdatum: b.rechnungsdatum,
    belegart: b.geltende_art,
    leistungszeitraum,
  });
  const allePosNach = new Map<string, typeof positionenDaten>();
  for (const p of positionenDaten) {
    allePosNach.set(p.beleg_id, [...(allePosNach.get(p.beleg_id) ?? []), p]);
  }
  const zeitraumNach = (id: string) => leistungszeitraumDerZeilen(allePosNach.get(id) ?? []);

  // Die Posten der bestaetigten Messdienstabrechnungen (ADR 0372), gelesen in
  // der zweiten Welle. Welche davon in diesem Zeitraum zaehlt, entscheidet
  // `zeilenDerAbrechnung`.

  // Welche Zeilen zaehlen, entscheidet `zeilenDerAbrechnung`, dieselbe
  // Funktion, aus der die Entwurfsliste ihre Summe der umlagefaehigen Kosten
  // bildet (Issue #511).
  const { imZeitraum, ohneEigeneKosten, vorrangzeilen, gedeckt, imMessdienst, gezaehlt } = zeilenDerAbrechnung(
    objekt.data.abrechnungsprinzip, belege.data, positionenDaten, (id) => codeNach.get(id) ?? '', z, messdienstposten,
  );
  // Ohne Prinzip zaehlt keine Rechnung; das Hindernis ist dann die Frage nach
  // dem Prinzip und nicht „keine Rechnung“ (ADR 0353).
  if (objekt.data.abrechnungsprinzip === null) gruende.push({ art: 'abrechnungsprinzip_offen' });
  else if (imZeitraum.length === 0) gruende.push({ art: 'keine_rechnung' });
  // Ein Abschlag oder eine Mahnung zaehlt nie selbst (ADR 0296). Fehlt die
  // Rechnung, zu der er gehoert, ist die Abrechnung unvollstaendig, und sie
  // haelt an. Gesucht wird unter allen bestaetigten Belegen des Hauses, nicht
  // nur denen dieses Zeitraums: beim Abflussprinzip kann die Schlussrechnung
  // erst im Folgejahr bezahlt sein.
  for (const b of ohneEigeneKosten) {
    if (zugehoerigeRechnung(b, belege.data, positionenDaten) !== null) continue;
    gruende.push({
      art: 'rechnung_fehlt', beleg: String(b.id), lieferant: b.lieferant,
      belegart: b.geltende_art === 'mahnung' ? 'mahnung' : 'abschlagsrechnung',
    });
  }
  const imZeitraumIds = new Set(imZeitraum.map((b) => b.id));

  // Heizkosten zaehlen einmal (ADR 0259): die Heizkostenzeile einer
  // Hausgeldabrechnung bleibt draussen, wenn Messdienstzeilen derselben Art
  // ihren Leistungszeitraum decken. Hier und nicht beim Bestaetigen: die Zeile
  // bleibt gespeichert und kommt zurueck, sobald die Messdienstabrechnung
  // geht. Die Regel steht rein in lib/heizkostenvorrang.ts, angewandt wird sie
  // in `zeilenDerAbrechnung`; hier entstehen nur Auskunft und Hinweis.
  //
  // **Nur Belege, die in diesem Lauf selbst zaehlen**, nach derselben Regel
  // wie oben, beim Abflussprinzip also nach der Zahlung. Eine
  // Messdienstabrechnung, die erst im Folgejahr bezahlt ist, zaehlt in diesem
  // Jahr nicht, und dann darf sie hier auch keine Heizkosten verdraengen --
  // sonst fehlten sie in beiden Jahren (Durchsicht, Befund E1).
  const positionNach = new Map(positionenDaten.map((p) => [p.id, p]));
  const ausgelassen: AusgelasseneZeile[] = gedeckt.map((g) => {
    const p = positionNach.get(g.positionId)!;
    return {
      grund: 'heizkosten_beim_messdienst' as const,
      position_id: g.positionId,
      beleg_id: g.belegId,
      kostenart_code: codeNach.get(p.kostenart_id) ?? '',
      betrag_cent: cent(p.betrag_cent),
      leistungszeitraum_von: p.leistungszeitraum_von,
      leistungszeitraum_bis: p.leistungszeitraum_bis,
      messdienst_belege: g.messdienstBelege,
    };
  });
  // Was schon im Messdienst steht (ADR 0372, Punkt 6): ausgelassen, mit
  // Betrag, Rechnung und der Messdienstabrechnung, die dieselben Kosten
  // traegt. Ein Hinweis und keine Sperre. Hat der Vermieter gesagt, die Zeile
  // doch umzulegen, ist sie mitgerechnet und steht unter den Hinweisen, damit
  // sich die Antwort zuruecknehmen laesst (Punkt 7).
  const lieferantDes = new Map(belege.data.map((b) => [b.id, b.lieferant]));
  const imMessdienstHinweise: Abrechnungshinweis[] = [];
  for (const m of imMessdienst) {
    const p = positionNach.get(m.positionId)!;
    const gemeinsam = {
      position_id: m.positionId,
      beleg_id: m.belegId,
      kostenart_code: codeNach.get(p.kostenart_id) ?? '',
      betrag_cent: cent(p.betrag_cent),
      messdienst_beleg_id: m.messdienstBelegId,
      posten_bezeichnung: m.posten.bezeichnung,
      posten_cent: m.posten.cent,
      ueber_summe: m.ueberSumme,
      andere_kandidaten: andereKandidaten(m, positionNach),
    };
    const werte = imMessdienstWerte(
      m, cent(p.betrag_cent), bezeichnungNach.get(p.kostenart_id) ?? null, lieferantDes.get(m.belegId) ?? null,
    );
    if (bleibtDraussen(m)) {
      ausgelassen.push({
        ...gemeinsam,
        grund: 'im_messdienst_enthalten',
        leistungszeitraum_von: p.leistungszeitraum_von,
        leistungszeitraum_bis: p.leistungszeitraum_bis,
        messdienst_belege: [m.messdienstBelegId],
        gewaehlt_am: m.zweifel?.nichtUmlegenAm ?? null,
        kennung: 'im_messdienst_enthalten',
        werte,
        satz: satzZu('im_messdienst_enthalten', werte),
      });
    } else if (m.zweifel !== null) {
      // Der Zweifelsfall ohne Wahl (ADR 0376): mitgerechnet, mit Hinweis.
      imMessdienstHinweise.push({
        ...gemeinsam,
        art: 'im_messdienst_zweifel',
        meldung: satzZu('im_messdienst_zweifel', werte),
        kennung: 'im_messdienst_zweifel',
        werte,
      });
    } else {
      imMessdienstHinweise.push({
        ...gemeinsam,
        art: 'im_messdienst_doch_umgelegt',
        meldung: satzZu('im_messdienst_doch_umgelegt', werte),
        doch_umlegen_am: m.dochUmlegenAm!,
        kennung: 'im_messdienst_doch_umgelegt',
        werte,
      });
    }
  }
  // Nur zum Teil gedeckt: die Zeile zaehlt, und die Pruefung sagt, dass der
  // gedeckte Teil doppelt zaehlen kann (Durchsicht, Befund N2). Ein Hinweis
  // und kein Hindernis: aufloesen kann der Vermieter ihn heute nicht.
  const hinweise: Abrechnungshinweis[] = teilweiseGedeckt(vorrangzeilen).map((t) => {
    const p = positionNach.get(t.positionId)!;
    return {
      art: 'heizkosten_teilweise_gedeckt' as const,
      meldung: satzZu('heizkosten_teilweise_gedeckt', {}),
      position_id: t.positionId,
      beleg_id: t.belegId,
      kostenart_code: codeNach.get(p.kostenart_id) ?? '',
      betrag_cent: cent(p.betrag_cent),
      leistungszeitraum_von: p.leistungszeitraum_von,
      leistungszeitraum_bis: p.leistungszeitraum_bis,
      messdienst_belege: t.messdienstBelege,
      messdienst_cent: t.messdienstZeilen.reduce((n, id) => n + cent(positionNach.get(id)!.betrag_cent), 0),
    };
  });
  hinweise.push(...imMessdienstHinweise);
  // Ohne jede Zahlungsangabe haelt die Abrechnung an (ADR 0253, Punkt 3):
  // kein Zahlungsdatum, kein Jahr, kein Rechnungsdatum. Die Rechnung kann in
  // dieses Jahr gehoeren, und unbekannt ist nicht null -- dieselbe Linie wie
  // beim ungeprueften Beleg (ADR 0122). Nur Kostenbelege: einer ohne
  // Kostenzeile, etwa die Unterlage ueber 0,00 Euro (ADR 0260) oder ein
  // Mietvertrag, traegt nichts bei und haelt nichts an.
  //
  // Und der Hinweis (Punkt 4): eine Rechnung in den letzten 45 Tagen des
  // Zeitraums ohne genaues Zahlungsdatum und ohne Monat der Zahlung. Er haelt
  // nichts an und steht bei den uebrigen Hinweisen zur Abrechnung.
  //
  // Dazu, seit ADR 0355 Punkt 5: eine Rechnung, die nur nach ihrem
  // Rechnungsdatum in ein anderes Jahr faellt, obwohl ihre Leistung dieses
  // beruehrt. Ebenfalls ein Hinweis und keine Sperre; nur Kopfblaetter, nur
  // Kostenbelege, nicht Abschlag und Mahnung, nicht Hausgeld und Messdienst
  // (`rechnungInAnderemJahr`). Wie die anderen Hinweise ueber alle
  // Rechnungen, die die Abrechnung zaehlen wuerde, also auch ueber die ohne
  // Karte uebernommenen (ADR 0315).
  if (nachAbfluss) {
    for (const b of belege.data) {
      if ((allePosNach.get(b.id) ?? []).length === 0) continue;
      // Abschlag und Mahnung zaehlen nicht (ADR 0296), also braucht es nicht,
      // wann sie bezahlt sind -- solange ihre Rechnung da ist. Ohne sie und
      // ohne Zahlungsangabe faellt er in kein Jahr, und `rechnung_fehlt`
      // kaeme nie; dann haelt er an wie bisher (Durchsicht, Befund 1).
      const ohneEigene = traegtKeineEigenenKosten(b.geltende_art);
      if (ohneEigene && zugehoerigeRechnung(b, belege.data, positionenDaten) !== null) continue;
      const angabe = zahlungVon(b, zeitraumNach(b.id));
      if (faelltInDenZeitraum(angabe, z) === null) {
        gruende.push({ art: 'zahlungsangabe_fehlt', beleg: String(b.id), lieferant: b.lieferant });
      }
      if (!ohneEigene && zahlungNaheZeitraumende(angabe, z)) {
        hinweise.push({
          art: 'zahlung_nahe_zeitraumende',
          meldung: `${b.lieferant?.trim() || 'Eine Rechnung'} vom ${deutsch(b.rechnungsdatum!)} liegt in den `
            + 'letzten 45 Tagen des Abrechnungszeitraums. Prüfen Sie, wann sie bezahlt wurde.',
          beleg_id: String(b.id),
          lieferant: b.lieferant,
          rechnungsdatum: b.rechnungsdatum!,
          bezahlt_im_jahr: angabe.bezahltImJahr,
          im_zeitraum: imZeitraumIds.has(b.id),
          ab: warnfristAb(z.bis),
        });
      }
      const anders = !ohneEigene && (b.teil_von ?? null) === null
        ? rechnungInAnderemJahr(angabe, z, allePosNach.get(b.id) ?? [])
        : null;
      if (anders !== null) {
        const betrag = b.bruttobetrag_cent === null || b.bruttobetrag_cent === undefined
          ? null : cent(b.bruttobetrag_cent);
        hinweise.push({
          art: 'rechnung_in_anderem_jahr',
          // Platzhalter vom Server-Zweig: Wortlaut offen, Meldungsdurchsicht
          // (ADR 0334). Den Satz der Seite schreibt die Oberflaeche.
          meldung: `${b.lieferant?.trim() ? `Die Rechnung von ${b.lieferant.trim()}` : 'Eine Rechnung'}`
            + ` vom ${deutsch(b.rechnungsdatum!)}${betrag !== null ? ` über ${centZuEuro(betrag)} €` : ''}`
            + ` zählt nach ihrem Rechnungsdatum im Abrechnungszeitraum ${deutsch(anders.von)}–${deutsch(anders.bis)},`
            + ' ihre Leistung reicht in diesen. Tragen Sie den Monat der Zahlung ein.',
          beleg_id: String(b.id),
          lieferant: b.lieferant,
          rechnungsdatum: b.rechnungsdatum!,
          betrag_cent: betrag,
          faellt_in: anders,
        });
      }
    }
  }

  // Was gerechnet wird: die Zeilen der Belege im Zeitraum ohne die
  // ausgelassenen, aus `zeilenDerAbrechnung` oben.
  const posNach = new Map<string, typeof positionenDaten>();
  for (const p of gezaehlt) {
    posNach.set(p.beleg_id, [...(posNach.get(p.beleg_id) ?? []), p]);
  }

  // Was im Zeitraum liegt und noch zu pruefen ist, haelt nicht mehr an,
  // sondern steht in einer Warnung (ADR 0315, Punkt 1; bis zum 2026-10-07
  // das Hindernis `beleg_ungeprueft` nach ADR 0122 und 0295). Gerechnet wird
  // ohne diese Belege: mit einem Vorschlag wird nicht gerechnet. Die Warnung
  // sagt, was fehlt, denn einer Abrechnung ohne die Gasrechnung ist es nicht
  // anzusehen.
  //
  // Welche Belege darin stehen, ist unveraendert (ADR 0315, Punkt 5). Ein
  // unbestaetigter Beleg hat noch keine Kostenpositionen. Gemessen wird
  // deshalb an dem, was bekannt ist (ADR 0295): beim Abflussprinzip nach
  // lib/abfluss.ts, beim Leistungsprinzip am gelesenen Leistungszeitraum und
  // ohne ihn am Rechnungsdatum bis drei Monate nach dem Zeitraum
  // (`ungepruefterBelegNachLeistung`). Ohne jedes Datum zaehlt er als im
  // Zeitraum liegend.
  //
  // Folgeblaetter (`teil_von`) zaehlen nicht, ihr Kopf steht fuer sie. Ob ein
  // Blatt ueberhaupt Kosten traegt, sagt dieselbe Regel wie in der Belegliste.
  // Eine ohne Karte uebernommene Rechnung ist nicht mehr zu pruefen: sie
  // zaehlt schon (oben).
  //
  // Dazu die Belege, die noch an keinem Haus haengen (#1406, Nico 2026-10-28):
  // `objekt_id` leer und nicht fuer ein anderes Haus vorbelegt. Sie heissen
  // „noch keinem Objekt zugeordnet“ und nicht „gehoert vermutlich hierher“: bei
  // mehreren Haeusern weiss der Server nicht, wohin sie gehoeren, und sie
  // stehen deshalb im Hinweis jedes Hauses. Ein Haus bekommen sie beim
  // Bestaetigen (lib/server/bestaetigen.ts).
  // Gelesen in der ersten Welle.
  if (unbestaetigt.error) throw new Error(`Unbestätigte Dokumente lesen: ${unbestaetigt.error.message}`);
  const zuPruefen: ZuPruefenderBeleg[] = [];
  // Ein Bescheid ueber 0,00 Euro ist eine Unterlage und haelt nichts an
  // (ADR 0260) -- aber nur, wenn seine Lesung stimmig null ist. Gelesen wird
  // sie nur fuer die Kandidaten: Rechnung oder Bescheid mit Betrag null.
  // Dazu, beim Abflussprinzip, die Hausgeld- und Messdienstabrechnungen: ihr
  // Leistungszeitraum steht vor dem Bestaetigen nur in der Lesung (ADR 0253).
  // Beim Leistungsprinzip jeder: dort entscheidet der gelesene
  // Leistungszeitraum (ADR 0295).
  const kandidaten = unbestaetigt.data
    .filter((b) => !nachAbfluss
      || (b.bruttobetrag_cent !== null && Number(b.bruttobetrag_cent) === 0
        && istDokumentart(b.geltende_art) && NULLBETRAG_ARTEN.includes(b.geltende_art))
      || (b.geltende_art !== null && ZEITRAUM_ARTEN.has(b.geltende_art)))
    .map((b) => b.id);
  const lesungNach = new Map<string, { vorschlag: unknown; gelesen: unknown }>();
  if (kandidaten.length > 0) {
    const lesungen = await client.from('beleg_extraktion')
      .select('beleg_id, vorschlag, gelesen, erstellt_am').in('beleg_id', kandidaten).order('erstellt_am');
    if (lesungen.error) throw new Error(`Lesungen lesen: ${lesungen.error.message}`);
    // Aufsteigend, also gewinnt die juengste.
    for (const l of lesungen.data) lesungNach.set(String(l.beleg_id), { vorschlag: l.vorschlag, gelesen: l.gelesen });
  }
  for (const b of unbestaetigt.data) {
    // Die geltende Art, wie in der Belegliste (ADR 0234).
    const art = istDokumentart(b.geltende_art) ? b.geltende_art : null;
    const stufe = istVorauswahl(b.erklaerte_art) ? b.erklaerte_art : null;
    // Auch ein Beleg, dessen Art offen ist (ADR 0245): kein Kostenbeleg, bis
    // der Vermieter sie bestaetigt, aber deshalb nicht null.
    const offen = artUngeklaert(art, stufe, b.bestaetigte_art !== null);
    const unterlage = istNullbetragsunterlage(
      art, b.bruttobetrag_cent === null ? null : Number(b.bruttobetrag_cent),
      { geprueft: false, vorschlag: lesungNach.get(b.id)?.vorschlag ?? null, gelesen: lesungNach.get(b.id)?.gelesen ?? null },
    );
    if (!offen && !istKostenbeleg(art, stufe, b.bestaetigte_art !== null, unterlage)) continue;
    // Beim Abflussprinzip nach derselben Regel wie oben (ADR 0253); auch ein
    // ungepruefter Beleg kann ein Jahr tragen, der Haken in der Liste setzt
    // es. Unbekannt zaehlt als im Zeitraum. Beim Leistungsprinzip der
    // gelesene Leistungszeitraum, ohne ihn das Rechnungsdatum (ADR 0295).
    const gelesen = leistungszeitraumDerLesung(lesungNach.get(b.id)?.vorschlag ?? null);
    if (nachAbfluss) {
      if (faelltInDenZeitraum(zahlungVon(b, gelesen), z) === false) continue;
    } else if (!ungepruefterBelegNachLeistung(b, gelesen, z)) continue;
    zuPruefen.push({
      beleg_id: String(b.id),
      lieferant: b.lieferant,
      rechnungsdatum: b.rechnungsdatum,
      betrag_cent: b.bruttobetrag_cent === null ? null : cent(b.bruttobetrag_cent),
      ...(b.objekt_id === null ? { ohne_haus: true as const } : {}),
    });
  }
  const warnung = warnungZuPruefen(zuPruefen);
  if (warnung !== null) hinweise.push(warnung);
  // Ob das Haus zu einer Eigentuemergemeinschaft gehoert, solange es offen ist:
  // eine Frage und keine Sperre, denn gerechnet wird damit nichts (ADR 0337,
  // Punkt 4). Mit der Hausgeldabrechnung als Vorschlag, wenn eine da ist.
  // Gefragt wird nur, solange der Vermieter nicht geantwortet hat (ADR 0369,
  // Punkt 6).
  if (fragtNachEigentuemergemeinschaft(objekt.data)) {
    const hausgeld = await client.from('beleg').select('id')
      .eq('objekt_id', objektId).eq('geltende_art', 'hausgeldabrechnung').is('teil_von', null).limit(1);
    if (hausgeld.error) throw new Error(`Hausgeldabrechnungen lesen: ${hausgeld.error.message}`);
    hinweise.push({
      art: 'eigentuemergemeinschaft_offen',
      // Der Satz aus dem Katalog (ADR 0334), dort noch Platzhalter (#914, #1150).
      meldung: satzZu('eigentuemergemeinschaft_offen', {}),
      beleg_id: hausgeld.data[0]?.id ?? null,
    });
  }
  if (angenommen.length > 0) {
    hinweise.push({
      art: 'vorauszahlung_angenommen',
      // Der kurze Satz aus dem Katalog, Wortlaut Lasse (#987, ADR 0334).
      meldung: satzZu('vorauszahlung_angenommen', {}),
      beleg_id: null,
      mietverhaeltnisse: angenommen,
    });
  }
  // Was ohne Karte uebernommen ist und in diesen Zeitraum faellt: mit der
  // Freigabe gilt es als geprueft (ADR 0315, Punkt 3).
  const ungeprueftUebernommen = imZeitraum.filter((b) => ohneKarte.has(b.id)).map((b) => String(b.id));

  // Der Verteilerschluessel (ADR 0254). Seit Migration 0078 darf eine
  // bestaetigte Zeile ohne ihn dastehen; dann haelt die Abrechnung an, je
  // Zeile ein Hindernis, und nichts faellt still heraus. Ein Schluessel aus der
  // alten Abrechnung haelt seit ADR 0368 nicht mehr an: er gilt als
  // durchgesehen, sobald die Rechnung uebernommen ist, und das Hindernis
  // `schluessel_nicht_durchgesehen` entsteht nicht mehr. Nur Zeilen, die in
  // diesem Lauf zaehlen: eine vom Messdienst gedeckte Heizkostenzeile geht
  // nicht ein und braucht keinen.
  const lieferantNach = new Map(belege.data.map((b) => [b.id, b.lieferant]));
  const offen = offeneSchluessel(gezaehlt
    .filter((p) => imZeitraumIds.has(p.beleg_id))
    .map((p) => ({
      id: p.id,
      belegId: p.beleg_id,
      kostenartId: p.kostenart_id,
      schluessel: p.umlageschluessel,
    })));
  for (const p of offen.ohneSchluessel) {
    gruende.push({
      art: 'kein_schluessel',
      position: p.id,
      beleg: p.belegId,
      lieferant: lieferantNach.get(p.belegId) ?? null,
      kostenart_code: codeNach.get(p.kostenartId) ?? '',
    });
  }

  // Externe Abrechnung ohne Betraege je Einheit (Festlegung nach der
  // Durchsicht, B1): der Schluessel sagt "der Messdienst hat verteilt", aber
  // es steht nichts da. Der Rechenkern verteilte dann nichts und liesse den
  // ganzen Betrag still beim Vermieter. Er bekommt so eine Zeile nie.
  const mitBetraegen = new Set(jeEinheit.data.map((e) => e.kostenposition_id));
  for (const p of gezaehlt) {
    if (!imZeitraumIds.has(p.beleg_id) || p.umlageschluessel !== 'externe_abrechnung' || mitBetraegen.has(p.id)) continue;
    gruende.push({
      art: 'externe_ohne_betraege',
      position: p.id,
      beleg: p.beleg_id,
      lieferant: lieferantNach.get(p.beleg_id) ?? null,
      kostenart_code: codeNach.get(p.kostenart_id) ?? '',
    });
  }

  // Eine Direktzuordnung ohne Einheit und ohne Anteile (ADR 0357): der Kern
  // wiese ab, mit einem Satz ueber Kennungen. Bestaetigen und Aendern
  // schreiben so eine Zeile nicht; seit Migration 0126 verbietet sie aber
  // keine Bedingung mehr. Haelt an wie bisher, mit einem Satz aus dem Katalog.
  for (const p of gezaehlt) {
    if (!imZeitraumIds.has(p.beleg_id) || p.umlageschluessel !== 'direktzuordnung') continue;
    if (p.einheit_id !== null || anteileNach.has(p.id)) continue;
    gruende.push({
      art: 'rechenkern',
      meldung: satzZu('direktzuordnung_ohne_einheit', {
        lieferant: lieferantNach.get(p.beleg_id) ?? null,
        kostenart: bezeichnungNach.get(p.kostenart_id) ?? null,
      }),
    });
  }

  // Nach Verbrauch ohne Mengen (ADR 0289, Punkt 7): der Kern wiese ab, und
  // was er sagt, versteht der Vermieter nicht. Verlangt wird eine Menge fuer
  // jede Einheit des Hauses -- die Verteilung braucht das Verhaeltnis aller
  // Zaehler, und eine Wohnung ohne Verbrauch traegt 0. Ein Hindernis fuer
  // die ganze Abrechnung, weil die Mengen je Haus und Jahr gelten.
  const nachVerbrauch = gezaehlt.filter(
    (p) => p.umlageschluessel === 'verbrauch' && imZeitraumIds.has(p.beleg_id),
  );
  //
  // Steht eine Einheit je Nutzungszeitraum da, braucht jedes ihrer
  // Mietverhaeltnisse im Zeitraum eine Menge: fehlt der neue Mieter, truege
  // er still nichts, und die anderen Wohnungen zahlten seinen Verbrauch mit.
  // Ein Zeitraum ohne Mieter dazwischen ist Leerstand und fehlt nicht.
  const mitMenge = new Set(mengen.data.flatMap((m) => (m.einheit_id === null ? [] : [m.einheit_id])));
  const luecke = (einheitId: string): boolean => {
    const zeiten = mengen.data.filter((m) => m.einheit_id === einheitId && m.nutzung_von !== null);
    if (zeiten.length === 0) return false;
    return mvs.data.filter((v) => v.einheit_id === einheitId).some((v) => {
      const von = v.beginn > z.von ? v.beginn : z.von;
      const bis = (v.ende ?? '9999-12-31') < z.bis ? v.ende! : z.bis;
      return !zeiten.some((m) => m.nutzung_von! <= bis && m.nutzung_bis! >= von);
    });
  };
  if (nachVerbrauch.length > 0) {
    const ohneMenge = einheiten.data.filter((e) => !mitMenge.has(e.id) || luecke(e.id)).map((e) => String(e.id));
    if (ohneMenge.length > 0) {
      gruende.push({ art: 'verbrauch_ohne_mengen', positionen: nachVerbrauch.map((p) => p.id), einheiten: ohneMenge });
    }
  }

  // Die Wohnflaeche wird hier verlangt und nicht am Vertrag: viele Vordrucke
  // fragen sie gar nicht ab (ADR 0090). Gebraucht wird sie erst, wenn wirklich
  // nach ihr verteilt wird — und dann zwingend. Ohne sie gaebe `verteile()`
  // bei lauter Nullen jeder Wohnung null Euro und liesse den ganzen Betrag als
  // Rest liegen; das faellt nirgends auf.
  const nachFlaeche = gezaehlt.some(
    (p) => p.umlageschluessel === 'wohnflaeche' && imZeitraumIds.has(p.beleg_id),
  );
  if (nachFlaeche) {
    const ohneFlaeche = einheiten.data
      .filter((e) => flaecheZehntel(e.wohnflaeche_m2) <= 0)
      .map((e) => String(e.id));
    // Mit dem Vorschlag aus den eigenen Abrechnungen (ADR 0356, Punkt 2).
    // Eingetragen wird hier nichts: dieser Weg liest nur, und er laeuft auch
    // fuer die Uebersicht und das Festhalten. Still eingetragen wird nach
    // jeder Uebernahme einer eigenen Abrechnung und ueber
    // `POST /api/objekte/[id]/wohnflaechen`, den die Oberflaeche vor dem
    // Oeffnen der Abrechnung ruft; was dann noch fehlt, ist ein Vorschlag mit
    // „prüfen“.
    if (ohneFlaeche.length > 0) {
      gruende.push({
        art: 'keine_wohnflaeche', einheiten: ohneFlaeche,
        vorschlaege: await flaechenvorschlaegeFuer(angemeldet, objektId, ohneFlaeche, vorgeladen.abrechnungenDesHauses),
      });
    }
  }
  // Und, wo nach Flaeche verteilt wird, die Wohnungen, deren Flaeche von ihrer
  // eigenen Abrechnung abweicht (ADR 0385, Punkt 1 und Folgen): eine Frage,
  // keine Sperre; gerechnet wird mit der eingetragenen. Dieselbe Bedingung wie
  // `keine_wohnflaeche`, denn nur der Schluessel `wohnflaeche` rechnet mit der
  // Flaeche (`gewichteNachSchluessel`). Leerstehende Wohnungen zaehlen mit,
  // ihre Flaeche geht in die Verteilung ein. Nur, wenn der Aufrufer die
  // Abrechnungen des Hauses mitgibt (heute `ladePruefung`, Schritt 1): ohne
  // sie wird hier nichts nachgeladen.
  if (nachFlaeche && vorgeladen.abrechnungenDesHauses) {
    const abweichend = flaechenabweichungenAus(vorgeladen.abrechnungenDesHauses);
    if (abweichend.length > 0) hinweise.push(flaechenhinweis(abweichend));
  }

  // Die Miteigentumsanteile ebenso, Issue #482: verlangt, wo nach ihnen
  // verteilt wird, und nur dort. Bis zum 2026-09-30 wurde ein fehlender
  // Anteil still zu null. Fehlte er einer Einheit, trugen die anderen ihren
  // Teil mit; fehlte er allen, blieb der ganze Betrag beim Vermieter. Eine
  // Meldung gab es in keinem der beiden Faelle.
  //
  // Geteilt wird durch die Summe der Anteile der erfassten Einheiten, nicht
  // durch `miteigentumsanteile_gesamt`: der erfasste Betrag ist der Anteil
  // des Vermieters, wie er in der Hausgeldabrechnung unter "Ihr Anteil"
  // steht, und die Gesamtzahl geht in keine Rechnung ein. Entschieden in
  // ADR 0230.
  const nachAnteilen = gezaehlt.some(
    (p) => p.umlageschluessel === 'miteigentumsanteile' && imZeitraumIds.has(p.beleg_id),
  );
  if (nachAnteilen) {
    const ohneAnteil = ohneMiteigentumsanteil(einheiten.data);
    if (ohneAnteil.length > 0) gruende.push({ art: 'keine_miteigentumsanteile', einheiten: ohneAnteil });
  }

  // Die Personenzahl ebenso: verlangt, wo nach Personen verteilt wird, und
  // nur dort. Bis zum 2026-09-23 stand die Pruefung oben bei den
  // Vorauszahlungen und hielt jede Abrechnung an, auch eine, in der keine
  // Zeile nach Personen geht. Die Einrichtung verlangt sie seither nicht mehr
  // (ADR 0183): die Zahl beim Einzug sagt nichts darueber, wer im Zeitraum
  // dort wohnt, und der aktuelle Stand steht meist erst in der letzten
  // Abrechnung. Ohne diese Pruefung gaebe `personengewichte()` einem
  // Mietverhaeltnis ohne Stufe den Hausdurchschnitt -- eine erfundene Zahl,
  // die niemand sieht.
  //
  // Und nicht nur ohne jede Stufe: bis zum 2026-10-05 genuegte eine einzige,
  // auch wenn sie erst im Juli begann. Die Tage davor bekamen den
  // Hausdurchschnitt, und weil sie in der Mietzeit liegen, zahlte ihn der
  // Mieter (Issue #666). Jetzt haelt jeder Tag der Mietzeit ohne Angabe an,
  // und die Frage nennt den ersten (ADR 0288).
  const nachPersonen = gezaehlt.some(
    (p) => p.umlageschluessel === 'personen' && imZeitraumIds.has(p.beleg_id),
  );
  if (nachPersonen) {
    // Fuer den Vorschlag: die Zahl, die ein Vertrag ausdruecklich nennt, und
    // die Zahl seiner Mieter (ADR 0338, Punkt 3). Nur geladen, wenn gefragt wird.
    const zuFragen: string[] = [];
    const luecken = new Map<string, NonNullable<ReturnType<typeof ersterTagOhnePersonenzahl>>>();
    for (const m of mvs.data) {
      const luecke = ersterTagOhnePersonenzahl(persNach.get(m.id) ?? [], m, z);
      if (luecke) luecken.set(m.id, luecke);
      // Im laufenden Zeitraum wird nicht gefragt, wie bei der geleisteten
      // Vorauszahlung (#928): bestaetigen laesst sich nur, was vorbei ist.
      else if (!laeuftNoch && unbestaetigtImZeitraum(persNach.get(m.id) ?? [], m, z)) {
        zuFragen.push(m.id);
      }
    }
    const vertragszahl = luecken.size + zuFragen.length > 0
      ? await personenzahlenDerVertraege(angemeldet, mvs.data.map((m) => m.beleg_id).filter((b): b is string => b !== null))
      : new Map<string, number>();
    const vorschlagFuer = (m: (typeof mvs.data)[number]) => personenvorschlag(persNach.get(m.id) ?? [], {
      beleg_id: m.beleg_id,
      personen_hundertstel: m.beleg_id === null ? null : vertragszahl.get(m.beleg_id) ?? null,
      mieter: (mieter.get(m.id) ?? []).length,
    });
    for (const m of mvs.data) {
      const luecke = luecken.get(m.id);
      if (luecke) {
        gruende.push({
          art: 'keine_personenzahl',
          mietverhaeltnis: m.id,
          ab: luecke.ab,
          folgende_personen_hundertstel: luecke.folgende,
          vorschlag: vorschlagFuer(m),
        });
      }
    }
    // Und einmal fuer alle, deren Zahl fuer den Zeitraum niemand bestaetigt
    // hat (ADR 0338, Punkt 3): bis zum 2026-10-10 rechnete die Abrechnung mit
    // einer Zahl weiter, die seit Jahren nicht mehr stimmen konnte.
    if (zuFragen.length > 0) {
      gruende.push({
        art: 'personenzahl_bestaetigen',
        zeitraum: { von: z.von, bis: z.bis },
        mietverhaeltnisse: mvs.data.filter((m) => zuFragen.includes(m.id)).map((m) => ({
          mietverhaeltnis: m.id,
          vorschlag: vorschlagFuer(m),
        })),
      });
    }
  }

  // Eine Kostenart, die nie umlagefaehig ist, auf einem Schluessel, der an
  // die Mieter verteilt: fast immer ein Versehen, etwa Instandhaltung nach
  // Wohnflaeche (Issue #670). Bis zum 2026-10-05 wurde sie verteilt, ohne
  // Meldung. Sie haelt an, bis die Zeile auf `nicht_umlagefaehig` steht oder
  // der Vermieter bestaetigt, dass sie trotzdem verteilt wird -- ein
  // Gewerbevertrag kann mehr umlegen (ADR 0288). Eine Zeile ohne Schluessel
  // hat oben schon `kein_schluessel`.
  for (const p of gezaehlt) {
    if (!imZeitraumIds.has(p.beleg_id) || !nieUmlagefaehig.has(p.kostenart_id)) continue;
    if (p.umlageschluessel === null || p.umlageschluessel === 'nicht_umlagefaehig') continue;
    if (p.umlage_bestaetigt_am !== null) continue;
    gruende.push({
      art: 'nicht_umlagefaehig_verteilt',
      position: p.id,
      beleg: p.beleg_id,
      lieferant: lieferantNach.get(p.beleg_id) ?? null,
      kostenart_code: codeNach.get(p.kostenart_id) ?? '',
      schluessel: p.umlageschluessel,
      // Der Ausweg „trotzdem verteilen“ bleibt, aber er wird gewarnt: die
      // Daten dazu, den Satz schreibt die Oberflaeche (ADR 0316, Punkt 2).
      ...warnungNach.get(p.kostenart_id)!,
    });
  }

  // Was der Mietvertrag nicht vereinbart, haelt an, bis der Vermieter je
  // Kostenart „umlegen“ oder „nicht umlegen“ gesagt hat (ADR 0433). Gefragt
  // wird je Mietverhaeltnis nach den Kostenarten der Zeilen, die es treffen:
  // eine Direktzuordnung an eine andere Wohnung trifft es nicht. Was es nicht
  // traegt, geht unten als `nichtUmgelegt` in den Kern. Ist bei einem
  // uebernommenen Vertrag nichts bekannt, steht einmal ein Hinweis.
  const vereinbarungen = await ladeVereinbarungen(angemeldet, mvs.data);
  const nichtUmlegenNach = new Map<string, Set<string>>();
  const ohneVereinbarung: string[] = [];
  const anMieter = gezaehlt.filter((p) => imZeitraumIds.has(p.beleg_id)
    && p.umlageschluessel !== null && p.umlageschluessel !== 'nicht_umlagefaehig');
  for (const m of mvs.data) {
    const v = vereinbarungen.get(m.id)!;
    const codes = anMieter
      .filter((p) => p.umlageschluessel !== 'direktzuordnung' || p.einheit_id === null || p.einheit_id === m.einheit_id)
      .map((p) => codeNach.get(p.kostenart_id) ?? '');
    if (codes.length === 0) continue;
    if (v.art === null && m.beleg_id !== null) ohneVereinbarung.push(m.id);
    const { offen, nichtUmlegen } = nichtVereinbart(v.art, v.zeilen, codes);
    if (offen.length > 0 && (v.art === 'einzeln' || v.art === 'keine')) {
      gruende.push({ art: 'umlage_nicht_vereinbart', mietverhaeltnis: m.id, vereinbarung: v.art, kostenart_codes: offen });
    }
    if (nichtUmlegen.length > 0) nichtUmlegenNach.set(m.id, new Set(nichtUmlegen));
  }
  if (ohneVereinbarung.length > 0) hinweise.push(umlagehinweis(ohneVereinbarung));

  // Heizkosten direkt an den Versorger (ADR 0487): die Frage nach Wartung
  // und Schornsteinfeger der eigenen Therme, Heiz- und Warmwasserkosten in
  // einem Betrag im gemischten Fall, und die Hinweise. Nur wo eine Einheit
  // nicht an der Zentralanlage haengt; sonst kommt nichts.
  // Im Objekt mit genau einer Einheit ohne Anschluss gehen Wartung und
  // Schornsteinfeger an deren Therme (ADR 0487, Punkt 16), hier wie im Kern.
  const heizungseinheiten = einheiten.data.map((e) => ({
    id: e.id, bezeichnung: e.bezeichnung, an_zentralheizung: e.an_zentralheizung, warmwasser_zentral: e.warmwasser_zentral,
  }));
  const zentralanlage = zentralanlagenbefunde({
    einheiten: heizungseinheiten,
    mietverhaeltnisse: mvs.data,
    positionen: gezaehlt.filter((p) => imZeitraumIds.has(p.beleg_id))
      .map((p) => alsThermeDerEinzigen(p, codeNach.get(p.kostenart_id) ?? '', heizungseinheiten)).map((p) => ({
      id: p.id,
      beleg_id: p.beleg_id,
      code: codeNach.get(p.kostenart_id) ?? '',
      bezeichnung: bezeichnungNach.get(p.kostenart_id) ?? null,
      lieferant: lieferantNach.get(p.beleg_id) ?? null,
      schluessel: p.umlageschluessel as Umlageschluessel | null,
      einheit_id: p.einheit_id,
      anteile_einheiten: Object.entries(anteileNach.get(p.id) ?? {}).filter(([, a]) => a > 0).map(([id]) => id),
      betrag_cent: cent(p.betrag_cent),
    })),
    vorauszahlungen: vorauszahlungenDerRechnung.map((v) => ({
      mietverhaeltnis_id: v.mietverhaeltnis_id, gueltig_ab: v.gueltig_ab, heizkosten_cent: cent(v.heizkosten_cent),
    })),
    zeitraum: z,
  });
  gruende.push(...zentralanlage.gruende);
  hinweise.push(...zentralanlage.hinweise);

  // Ein Vorwegabzug, den keine Zeile seiner Kostenart traegt, haelt an
  // (ADR 0288, Issue #669). Bis zum 2026-10-05 fiel er still weg, sobald die
  // Kostenart nicht nach Flaeche verteilt wurde, und die Wohnungen zahlten
  // den Anteil des Gewerbes mit. Gelesen wird er hier, bei den uebrigen
  // Gruenden, damit der Vermieter ihn mit ihnen sieht und nicht erst, wenn
  // alles andere behoben ist. Gelesen in der ersten Welle.
  if (abzuege.error) throw new Error(`Vorwegabzug lesen: ${abzuege.error.message}`);
  // Ein Abzug kann eine Kostenart nennen, die im Zeitraum keine Zeile hat;
  // deren Code steht dann nicht in `codeNach`.
  const codeVonArt = new Map(codeNach);
  const fehlendeArten = [...new Set(abzuege.data.map((a) => a.kostenart_id))].filter((id) => !codeVonArt.has(id));
  if (fehlendeArten.length > 0) {
    const weitere = await client.from('kostenart').select('id, code').in('id', fehlendeArten).order('id');
    if (weitere.error) throw new Error(`Kostenarten lesen: ${weitere.error.message}`);
    for (const a of weitere.data) codeVonArt.set(a.id, a.code);
  }
  for (const o of vorwegabzuegeOhneZeile(
    gezaehlt.filter((p) => imZeitraumIds.has(p.beleg_id)), abzuege.data,
  )) {
    gruende.push({
      art: 'vorwegabzug_ohne_zeile',
      kostenart_code: codeVonArt.get(o.kostenartId) ?? '',
      betrag_cent: o.betragCent,
      schluessel: o.schluessel,
    });
  }

  // Ein Mietverhaeltnis, dessen Vertrag ohne Pruefbildschirm uebernommen und
  // noch nicht bestaetigt ist, haelt an -- ADR 0206, Punkt 7. Ein falsch
  // gelesener Mietbeginn verschoebe jede Zeitanteilsrechnung, und dem
  // Ergebnis saehe es niemand an. Dieselbe Art Sperre wie beim unbestaetigten
  // Kostenbeleg darueber; `lib/abrechnung/` bleibt unberuehrt.
  gruende.push(...await ungepruefteMvs);

  // Eine Vorauszahlung mit unbekanntem Stichtag, deren Spanne in diesen
  // Zeitraum faellt, haelt an und fragt -- ADR 0236. Gerechnet wird erst mit
  // der Antwort; der Rechenkern bekommt nie eine Spanne, nur einen Stichtag.
  gruende.push(...offeneStichtage(mvs.data, vorauszahlungen.data, z));

  // Ein Schreiben nennt eine andere bisherige Vorauszahlung, und seit wann sie
  // galt, aendert diesen Zeitraum: die Abrechnung haelt an und fragt, wie bei
  // einer fehlenden Angabe (ADR 0288, ADR 0519). Ohne Frage rechnet sie ab dem
  // Monat des Schreibens mit dem Betrag laut Schreiben, und ein Hinweis sagt es.
  gruende.push(...bisherigeImZeitraum.fragen);
  hinweise.push(...bisherigeImZeitraum.stufen.map((b) => b.hinweis));

  // Ein Betrag des Messdienstes fuer die ganze Wohnung, in der im Zeitraum
  // seiner Abrechnung der Mieter gewechselt hat: er wird nach Tagen geteilt,
  // und das stimmt nur, wenn der Messdienst nicht zwischenabgelesen hat (ADR
  // 0291). Ein Hinweis und kein Hindernis: oft gibt es nur diesen einen
  // Betrag.
  {
    const mitZeiten = new Set<string>();
    for (const e of jeEinheit.data) {
      if ((e.nutzung_von ?? null) !== null) mitZeiten.add(`${e.kostenposition_id}|${e.einheit_id}`);
    }
    const gezaehltNach = new Map(gezaehlt.map((p) => [p.id, p]));
    const gesehen = new Set<string>();
    for (const e of jeEinheit.data) {
      const p = gezaehltNach.get(e.kostenposition_id);
      const schluessel = `${e.kostenposition_id}|${e.einheit_id}`;
      if (!p || p.umlageschluessel !== 'externe_abrechnung' || mitZeiten.has(schluessel) || gesehen.has(schluessel)) continue;
      gesehen.add(schluessel);
      const wechsel = mvs.data.filter((m) => m.einheit_id === e.einheit_id
        && m.beginn <= p.leistungszeitraum_bis && (m.ende ?? '9999-12-31') >= p.leistungszeitraum_von);
      if (wechsel.length < 2) continue;
      hinweise.push({
        art: 'messdienst_nach_tagen',
        meldung: `In ${wohnungNach.get(e.einheit_id) || 'einer Einheit'} hat im Zeitraum der Messdienstabrechnung `
          + 'der Mieter gewechselt. Ihr Betrag für die Einheit wird nach Tagen auf die Mieter geteilt. '
          + 'Weist der Messdienst je Mieter einen eigenen Betrag aus, tragen Sie ihn je Mieter ein.',
        position_id: p.id,
        beleg_id: p.beleg_id,
        einheit_id: e.einheit_id,
        betrag_cent: cent(e.betrag_cent),
        mietverhaeltnis_ids: wechsel.map((m) => m.id),
      });
    }
  }

  // Zwei Hinweise zu den Wassermengen, nur wo nach Verbrauch verteilt wird
  // (ADR 0289). Keine Hindernisse: der Vermieter hat oft nur diese Zahlen.
  if (nachVerbrauch.length > 0) {
    // Punkt 6: eine Menge fuer das ganze Jahr in einer Wohnung mit
    // Mieterwechsel. Ihr Anteil wird nach Tagen aufgeteilt.
    const mitZeitraum = new Set(mengen.data.flatMap((m) => (m.einheit_id !== null && m.nutzung_von !== null ? [m.einheit_id] : [])));
    for (const m of mengen.data) {
      if (m.einheit_id === null || m.nutzung_von !== null || mitZeitraum.has(m.einheit_id)) continue;
      const wechsel = mvs.data.filter((v) => v.einheit_id === m.einheit_id);
      if (wechsel.length < 2) continue;
      hinweise.push({
        art: 'verbrauch_nach_tagen',
        beleg_id: null,
        meldung: `Aufgeteilt nach Tagen: In ${wohnungNach.get(m.einheit_id) || 'einer Einheit'} hat im `
          + `Abrechnungszeitraum der Mieter gewechselt. Die Wassermenge von ${kubikmeterText(Number(m.menge_liter))} `
          + 'gilt für das ganze Jahr, deshalb wird ihr Anteil nach Tagen auf die Mieter aufgeteilt. Haben Sie '
          + 'beim Wechsel abgelesen, tragen Sie die Menge je Mieter ein.',
        einheit_id: m.einheit_id,
        menge_liter: Number(m.menge_liter),
        mietverhaeltnis_ids: wechsel.map((v) => v.id),
      });
    }

    // Punkt 4: die Wohnungen gegen den Hauptzaehler, mehr als ein Fuenftel
    // Abweichung in beide Richtungen. Ganzzahlig verglichen, ohne Division.
    const haupt = mengen.data.find((m) => m.einheit_id === null);
    if (haupt) {
      const hauptLiter = Number(haupt.menge_liter);
      const summe = mengen.data.reduce((n, m) => n + (m.einheit_id === null ? 0 : Number(m.menge_liter)), 0);
      if (Math.abs(summe - hauptLiter) * 5 > hauptLiter) {
        hinweise.push({
          art: 'hauptzaehler_abweichung',
          beleg_id: null,
          meldung: `Die Wasserzähler der Einheiten ergeben zusammen ${kubikmeterText(summe)}, der Hauptzähler `
            + `zeigt ${kubikmeterText(hauptLiter)}. Das weicht um mehr als 20 % ab. Verteilt wird die ganze `
            + 'Rechnung im Verhältnis der Einheiten. Prüfen Sie die Ablesung. Bei einer großen '
            + 'Abweichung kann es sein, dass Sie die Differenz nicht auf die Mieter umlegen dürfen.',
          hauptzaehler_liter: hauptLiter,
          summe_liter: summe,
        });
      }
    }
  }

  // Eine alte Abrechnung, die nur in den Dokumenten liegt (ADR 0304): ein
  // Hinweis und keine Sperre, nur wenn es fuer das Objekt weder eine
  // bestaetigte Umlagepraxis noch ein Vorjahr mit Kostenzeilen gibt -- sonst
  // gibt es den Vergleich schon, an dem ein Schluesselwechsel auffaellt.
  hinweise.push(...await alteAbrechnung);

  if (gruende.length > 0) {
    return {
      ...nichtGerechnet(gruende), ausgelassen, hinweise_abrechnung: hinweise,
      ungeprueft_uebernommen: ungeprueftUebernommen,
    };
  }

  // --- In die Kerntypen ------------------------------------------------------

  // Gekuerzt ueber alle Einheiten des Objekts, denn genau die gehen in die
  // Verteilung nach Miteigentumsanteilen ein (umlage.ts). Fehlt ein Anteil,
  // hat der Riegel oben schon angehalten.
  const anteile = gekuerzt(einheiten.data.map((e) => anteilZehntausendstel(e.miteigentumsanteil)));
  const kernEinheiten: EinheitFuerUmlage[] = einheiten.data.map((e, i) => ({
    id: e.id,
    wohnflaecheZehntel: flaecheZehntel(e.wohnflaeche_m2),
    miteigentumsanteil: anteile[i],
    // Woran die Einheit haengt (ADR 0487); fehlt die Spalte, an beidem.
    zentralheizung: e.an_zentralheizung !== false,
    warmwasserZentral: e.warmwasser_zentral !== false,
  }));

  const kernMvs: Mietverhaeltnis[] = mvs.data.map((m) => {
    const bis: Tag = m.ende ?? '9999-12-31';
    // Eine Stufe ab Zeitraumbeginn gilt fuer den Kern ab Mietbeginn
    // (`vorauszahlungenFuerDenKern`); im Zeitraum rechnet er dasselbe.
    const vz: Vorauszahlung[] = vorauszahlungenFuerDenKern((vzNach.get(m.id) ?? [])
      .map((v) => ({
        abTag: v.gueltig_ab,
        betriebskostenCent: cent(v.betriebskosten_cent),
        heizkostenCent: cent(v.heizkosten_cent),
      })), m.beginn, z.von);
    return {
      id: m.id,
      einheitId: m.einheit_id,
      bezeichnung: beschriftung(wohnungNach.get(m.einheit_id) ?? '', mieter.get(m.id)),
      von: m.beginn,
      bis,
      belegungen: alsBelegungen(persNach.get(m.id) ?? [], bis),
      vorauszahlungen: vz,
      ...(geleistetNach.has(m.id) ? { vorauszahlungGeleistetCent: geleistetNach.get(m.id)! } : {}),
    };
  });

  // Je Wohnung die Summe; steht eine Wohnung je Nutzungszeitraum da (ADR
  // 0291), zusaetzlich die einzelnen Betraege, damit der Kern sie den
  // Mietverhaeltnissen so zuordnet, wie der Messdienst sie ausweist.
  const { jeNach, jeNutzung } = betraegeJeEinheitAus(jeEinheit.data);

  // Je Wohnung die Summe ihrer Mengen; steht eine Wohnung je
  // Nutzungszeitraum da, zusaetzlich die einzelnen Mengen (ADR 0289), wie bei
  // den Betraegen des Messdienstes darueber. In Litern.
  const mengeJeEinheit: Record<string, number> = {};
  const mengeJeNutzung: Record<string, Nutzungsmenge[]> = {};
  for (const m of mengen.data) {
    if (m.einheit_id === null) continue;
    mengeJeEinheit[m.einheit_id] = (mengeJeEinheit[m.einheit_id] ?? 0) + Number(m.menge_liter);
    if (m.nutzung_von !== null && m.nutzung_bis !== null) {
      mengeJeNutzung[m.einheit_id] = [
        ...(mengeJeNutzung[m.einheit_id] ?? []),
        { von: m.nutzung_von, bis: m.nutzung_bis, menge: Number(m.menge_liter) },
      ];
    }
  }

  // Die Lohnkosten, die ein Messdienst je Wohnung druckt (ADR 0403), von den
  // Messdienstabrechnungen, die in diesem Zeitraum zaehlen.
  const messdienstIds = imZeitraum.filter((b) => b.geltende_art === 'messdienstabrechnung').map((b) => b.id);
  const lohnDaten = messdienstIds.length === 0
    ? { data: [] as Record<string, unknown>[], error: null }
    : await client.from('messdienst_lohnkosten')
      .select('beleg_id, einheit_id, reihe, bezeichnung, art, gesamt_cent, lohnkosten_cent, anteil_cent, nutzung_von, nutzung_bis')
      .in('beleg_id', messdienstIds).order('beleg_id').order('reihe');
  if (lohnDaten.error) throw new Error(`Lohnkosten des Messdienstes lesen: ${lohnDaten.error.message}`);
  const lohnRoh = (lohnDaten.data ?? []) as unknown as Record<string, unknown>[];
  const reihenfolge = new Map(messdienstIds.map((id, i) => [id, i]));
  const messdienstLohn: MessdienstLohnzeile[] = [...lohnRoh]
    .sort((a, b) => (reihenfolge.get(String(a.beleg_id)) ?? 0) - (reihenfolge.get(String(b.beleg_id)) ?? 0)
      || Number(a.reihe) - Number(b.reihe))
    .map((r) => ({
      belegId: String(r.beleg_id),
      einheitId: String(r.einheit_id),
      bezeichnung: String(r.bezeichnung),
      art: String(r.art),
      gesamtCent: r.gesamt_cent == null ? null : cent(r.gesamt_cent as number),
      lohnkostenCent: r.lohnkosten_cent == null ? null : cent(r.lohnkosten_cent as number),
      anteilCent: cent(r.anteil_cent as number),
      nutzungVon: (r.nutzung_von as string | null) ?? null,
      nutzungBis: (r.nutzung_bis as string | null) ?? null,
    }));
  // In der Summe nur einmal (ADR 0403, Punkt 4): eine eigene Rechnung, deren
  // Kosten in einer Messdienstabrechnung stecken und trotzdem umgelegt werden
  // (ADR 0372, Punkt 7; ADR 0376), traegt die Messdienstabrechnung mit. Ob
  // ein Mietverhaeltnis dort ihre Lohnkosten verliert, entscheidet der Kern:
  // nur, wenn es von dieser Messdienstabrechnung gedruckte bekommt. Bleibt
  // sie draussen, ist sie ohnehin nicht in der Verteilung.
  const imMessdienstVon = new Map<string, string[]>();
  for (const m of imMessdienst) {
    imMessdienstVon.set(m.positionId, [...new Set([...(imMessdienstVon.get(m.positionId) ?? []), m.messdienstBelegId])]);
  }

  // Je Kostenposition eine Zeile, dann zusammengefasst und geordnet (ADR
  // 0371). Die Bezeichnung ist die Kostenart; einen Lieferanten nennt sie
  // nicht, weder hier noch im Dokument.
  const kernZeilen = kostenzeilenDerAbrechnung(imZeitraum.flatMap((b) =>
    (posNach.get(b.id) ?? []).map((roh): Einzelzeile => {
      const code = codeNach.get(roh.kostenart_id) ?? '';
      const p = alsThermeDerEinzigen(roh, code, heizungseinheiten);
      const art = p.kostenart_id === OHNE_KOSTENART ? OHNE_KOSTENART_TEXT : bezeichnungNach.get(p.kostenart_id) ?? 'Kostenart';
      return {
        id: p.id,
        bezeichnung: zeilenbezeichnung(art),
        betragCent: cent(p.betrag_cent),
        // Nie null: eine Zeile ohne Schluessel hat oben `kein_schluessel`
        // ausgeloest, und dann wird hier nicht mehr gerechnet.
        schluessel: p.umlageschluessel as Umlageschluessel,
        // Der Kreis der Zentralanlage (ADR 0487, lib/zentralanlage.ts).
        ...(kreisDerKostenart(code) !== null ? { kreis: kreisDerKostenart(code)! } : {}),
        kostenartId: p.kostenart_id as string,
        vorgabe: vorgabeDerZeile(p, {
          jeNach, jeNutzung, anteileNach, ausAbrechnung, mengeJeEinheit, mengeJeNutzung,
          einheitIds: new Set(kernEinheiten.map((e) => e.id)),
        }),
        gruppe: zeilengruppe(p.kostenart_id),
        rang: zeilenrang(code, art, p.umlageschluessel as Umlageschluessel),
        // Die Lohnkosten vom Blatt und ihre Art nach der Kostenart (ADR 0379).
        ...(p.lohnkosten_cent != null ? { lohnkostenCent: cent(p.lohnkosten_cent), lohnart: lohnart(code) } : {}),
        ...(p.lohnkosten_cent != null && imMessdienstVon.has(p.id) ? { lohnImMessdienst: imMessdienstVon.get(p.id)! } : {}),
      };
    }),
  ));

  // Was ein Mietverhaeltnis nach seiner Antwort nicht traegt (ADR 0433).
  for (const m of kernMvs) {
    const codes = nichtUmlegenNach.get(m.id);
    if (codes) m.nichtUmgelegt = kernZeilen.filter((z) => codes.has(codeNach.get(z.kostenartId) ?? '')).map((z) => z.id);
  }
  // Und nach der Antwort „Mieter tragen selbst“ die Rechnungen ihrer Therme (ADR 0487, Punkt 2).
  const therme = thermeNichtUmgelegt(kernZeilen, mvs.data, einheiten.data, (id) => codeNach.get(id) ?? '');
  for (const m of kernMvs) {
    const ids = therme.get(m.id);
    if (ids) m.nichtUmgelegt = [...new Set([...(m.nichtUmgelegt ?? []), ...ids])];
  }

  const mitAbzug = mitVorwegabzug(abzuege.data, kernZeilen);
  if (!Array.isArray(mitAbzug)) return mitAbzug;

  try {
    return {
      ok: true, zeitraum: z, abrechnung: rechneAbrechnung(z, kernEinheiten, kernMvs, mitAbzug, messdienstLohn), ausgelassen,
      hinweise_abrechnung: hinweise, ungeprueft_uebernommen: ungeprueftUebernommen,
    };
  } catch (e) {
    // Der Kern weist ab, statt zu raten. Was er sagt, gehoert weitergegeben --
    // aber lesbar: der Kern kennt Einheiten und Mietverhaeltnisse nur als
    // Kennung und Tage nur als JJJJ-MM-TT (ADR 0334).
    const namen = new Map<string, string>([
      ...kernMvs.map((m) => [m.id, m.bezeichnung] as const),
      ...einheiten.data.map((e) => [e.id, String(e.bezeichnung ?? '')] as const),
    ]);
    return nichtGerechnet([{ art: 'rechenkern', meldung: rechenkernLesbar(e instanceof Error ? e.message : String(e), namen) }]);
  }
}

/**
 * Eine Absage des Rechenkerns in Worten des Vermieters: Kennungen von
 * Einheiten und Mietverhaeltnissen werden zu ihrem Namen, Tage zu TT.MM.JJJJ.
 * Rein. ADR 0334, Schritt 2.6.
 */
export function rechenkernLesbar(meldung: string, namen: ReadonlyMap<string, string>): string {
  let text = meldung.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, '$3.$2.$1');
  for (const [id, name] of namen) {
    if (id === '' || !text.includes(id)) continue;
    text = text.split(id).join(name.trim() === '' ? 'ohne Namen' : `„${name.trim()}“`);
  }
  return text;
}

/**
 * Die Mietverhaeltnisse, deren Vertrag ungeprueft uebernommen ist. ADR 0206,
 * Punkt 7.
 *
 * Ein Mietverhaeltnis erreicht den Zustand seines Vertrags ueber `beleg_id`
 * (ADR 0206, Punkt 1): ungeprueft ist es, wenn das Blatt den Vermerk der
 * automatischen Uebernahme traegt und keinen Haken. Ein von Hand angelegtes
 * Mietverhaeltnis hat kein Blatt und gilt als geprueft.
 */
export async function ungepruefteMietverhaeltnisse(
  angemeldet: Angemeldet,
  mvs: readonly { id: string; beleg_id: string | null }[],
): Promise<Serverhindernis[]> {
  const mitBlatt = mvs.filter((m): m is { id: string; beleg_id: string } => m.beleg_id !== null);
  if (mitBlatt.length === 0) return [];
  const belege = await angemeldet.client.from('beleg')
    .select('id')
    .in('id', [...new Set(mitBlatt.map((m) => m.beleg_id))])
    .eq('vom_nutzer_geprueft', false)
    .not('automatisch_uebernommen_am', 'is', null);
  if (belege.error) throw new Error(`Übernommene Verträge lesen: ${belege.error.message}`);
  const ungeprueft = new Set(belege.data.map((b) => b.id));
  return mitBlatt
    .filter((m) => ungeprueft.has(m.beleg_id))
    .map((m) => ({ art: 'mietverhaeltnis_ungeprueft' as const, mietverhaeltnis: m.id, beleg: m.beleg_id }));
}

/**
 * Dieselbe Sperre fuer einen festgehaltenen Stand: die Mietverhaeltnisse
 * eines Hauses, die in den Zeitraum fallen und ungeprueft sind. Fuer den
 * Uebergang nach `geprueft` (ADR 0206, Folgen vom 2026-09-24): verweigert
 * `ladeUndRechne` das Festhalten, bliebe ein aelterer Entwurf ohne das
 * Mietverhaeltnis stehen und liesse sich sonst freigeben.
 */
export async function ungepruefteImZeitraum(
  angemeldet: Angemeldet,
  objektId: string,
  zeitraum: Zeitraum,
): Promise<Serverhindernis[]> {
  const { client } = angemeldet;
  const einheiten = await client.from('einheit').select('id, nutzungsart').eq('objekt_id', objektId);
  if (einheiten.error) throw new Error(`Einheiten lesen: ${einheiten.error.message}`);
  // Ohne die Garagen (ADR 0346): ihr Mietverhaeltnis haelt keine Abrechnung an.
  const mvs = await client.from('mietverhaeltnis')
    .select('id, beleg_id')
    .in('einheit_id', ohneGaragen(einheiten.data).map((e) => e.id))
    .lte('beginn', zeitraum.bis)
    .or(`ende.is.null,ende.gte.${zeitraum.von}`);
  if (mvs.error) throw new Error(`Mietverhältnisse lesen: ${mvs.error.message}`);
  return ungepruefteMietverhaeltnisse(angemeldet, mvs.data);
}

/**
 * Welche Schluessel keinen Vorwegabzug tragen. ADR 0288, ersetzt Punkt drei
 * von ADR 0148.
 *
 * Bis zum 2026-10-05 stand hier das Gegenteil: nur Wohnflaeche und
 * Miteigentumsanteile trugen einen Abzug, weil er bei Verbrauch zweimal
 * abzoege und sich bei Personen und Einheiten die Frage nicht stelle. Seit
 * ADR 0266 faellt die Einheit mit Abzug aus dem Rest heraus und zahlt genau
 * ihren Abzug; doppelt abgezogen wird damit bei keinem Schluessel mehr. Und
 * die Frage stellt sich: ein Laden macht mehr Muell, und auf Gewerbe kann
 * mehr Grundsteuer entfallen (Issue #669).
 *
 * Keinen Abzug tragen die drei, die nicht nach einer Groesse verteilen. Beim
 * Messdienst ist schon je Einheit verteilt, und seine Betraege passten nicht
 * mehr zum Blatt. Bei der Direktzuordnung gehoert die Rechnung schon einer
 * Einheit. Und bei `nicht_umlagefaehig` berechnete der Abzug dem Laden Kosten,
 * die niemand umlegt.
 */
const TRAEGT_KEINEN_ABZUG: readonly Umlageschluessel[] = ['externe_abrechnung', 'direktzuordnung', 'nicht_umlagefaehig'];

/** Ob eine Zeile mit diesem Schluessel einen Vorwegabzug traegt. */
export function traegtVorwegabzug(schluessel: Umlageschluessel): boolean {
  return !TRAEGT_KEINEN_ABZUG.includes(schluessel);
}

/**
 * Die Vorwegabzuege, die keine Zeile ihrer Kostenart traegt. Rein. ADR 0288,
 * Issue #669.
 *
 * Je Kostenart mit einem Abzug ueber null: gibt es im Zeitraum keine Zeile,
 * deren Schluessel ihn traegt, steht sie hier, mit der Summe ihrer Abzuege und
 * den Schluesseln ihrer Zeilen. Eine Zeile ohne Schluessel zaehlt als
 * tragend: sie haelt schon mit `kein_schluessel` an, und welcher Schluessel
 * kommt, entscheidet der Vermieter erst.
 */
export function vorwegabzuegeOhneZeile(
  zeilen: readonly { kostenart_id: string; umlageschluessel: string | null }[],
  abzuege: readonly { kostenart_id: string; betrag_cent: number | string | null }[],
): { kostenartId: string; betragCent: number; schluessel: Umlageschluessel[] }[] {
  const summeNach = new Map<string, number>();
  for (const a of abzuege) summeNach.set(a.kostenart_id, (summeNach.get(a.kostenart_id) ?? 0) + cent(a.betrag_cent));
  const ergebnis: { kostenartId: string; betragCent: number; schluessel: Umlageschluessel[] }[] = [];
  for (const [kostenartId, betragCent] of summeNach) {
    if (betragCent <= 0) continue;
    const meine = zeilen.filter((z) => z.kostenart_id === kostenartId);
    if (meine.some((z) => z.umlageschluessel === null || traegtVorwegabzug(z.umlageschluessel as Umlageschluessel))) continue;
    const schluessel = [...new Set(meine.map((z) => z.umlageschluessel as Umlageschluessel))].sort();
    ergebnis.push({ kostenartId, betragCent, schluessel });
  }
  return ergebnis;
}

/**
 * Was eine Kostenzeile ausser Betrag und Schluessel zum Verteilen braucht:
 * die Betraege je Wohnung des Messdienstes, die Anteile einer
 * Direktzuordnung, die Wassermengen. Aus den Zeilen der Datenbank, einmal fuer
 * alle Positionen. Ausgezogen aus `ladeUndRechne` (#1196), damit die
 * Kostenliste ihre Zeilen nach derselben Regel zusammenstellt wie der Brief.
 */
export type Vorgabedaten = {
  jeNach: Map<string, Record<string, number>>;
  jeNutzung: Map<string, Record<string, Nutzungsbetrag[]>>;
  anteileNach: Map<string, Record<string, number>>;
  ausAbrechnung: Map<string, boolean>;
  mengeJeEinheit: Record<string, number>;
  mengeJeNutzung: Record<string, Nutzungsmenge[]>;
  /**
   * Die Einheiten, mit denen gerechnet wird (ADR 0510): eine herausgenommene
   * Einheit, die es nicht mehr gibt, faellt beim Lesen weg. Fehlt: alle, wie
   * sie stehen.
   */
  einheitIds?: ReadonlySet<string>;
};

/**
 * Je Kostenposition die Summe je Wohnung; steht eine Wohnung je
 * Nutzungszeitraum da (ADR 0291), zusaetzlich die einzelnen Betraege, damit
 * der Kern sie den Mietverhaeltnissen so zuordnet, wie der Messdienst sie
 * ausweist. Rein.
 */
export function betraegeJeEinheitAus(
  zeilen: readonly { kostenposition_id: string; einheit_id: string; betrag_cent: number | string | null; nutzung_von?: string | null; nutzung_bis?: string | null }[],
): Pick<Vorgabedaten, 'jeNach' | 'jeNutzung'> {
  const jeNach = new Map<string, Record<string, number>>();
  const jeNutzung = new Map<string, Record<string, Nutzungsbetrag[]>>();
  for (const e of zeilen) {
    const vorhanden = jeNach.get(e.kostenposition_id) ?? {};
    vorhanden[e.einheit_id] = (vorhanden[e.einheit_id] ?? 0) + cent(e.betrag_cent);
    jeNach.set(e.kostenposition_id, vorhanden);
    if ((e.nutzung_von ?? null) !== null && (e.nutzung_bis ?? null) !== null) {
      const zeiten = jeNutzung.get(e.kostenposition_id) ?? {};
      zeiten[e.einheit_id] = [
        ...(zeiten[e.einheit_id] ?? []),
        { von: e.nutzung_von!, bis: e.nutzung_bis!, betragCent: cent(e.betrag_cent) },
      ];
      jeNutzung.set(e.kostenposition_id, zeiten);
    }
  }
  return { jeNach, jeNutzung };
}

/**
 * Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357) je
 * Kostenposition, und woher sie stammen (Migration 0127): `abrechnung` nur,
 * wenn alle Zeilen es sagen, sonst `hand`. Rein.
 */
export function anteileAus(
  zeilen: readonly { kostenposition_id: string; einheit_id: string; anteil: number | string; herkunft: string }[],
): Pick<Vorgabedaten, 'anteileNach' | 'ausAbrechnung'> {
  const anteileNach = new Map<string, Record<string, number>>();
  const ausAbrechnung = new Map<string, boolean>();
  for (const a of zeilen) {
    anteileNach.set(a.kostenposition_id, { ...(anteileNach.get(a.kostenposition_id) ?? {}), [a.einheit_id]: Number(a.anteil) });
    ausAbrechnung.set(a.kostenposition_id, (ausAbrechnung.get(a.kostenposition_id) ?? true) && a.herkunft === 'abrechnung');
  }
  return { anteileNach, ausAbrechnung };
}

/** Die Vorgabe einer Kostenzeile nach ihrem Schluessel. Rein. */
export function vorgabeDerZeile(
  p: {
    id: string; umlageschluessel: string | null; einheit_id: string | null;
    /** Seit Migration 0161 (ADR 0510). Freiwillig fuer Leser ohne die Spalten. */
    ohne_einheiten?: readonly string[] | null; anteile_bezeichnung?: string | null;
  },
  d: Vorgabedaten,
): NonNullable<Kostenzeile['vorgabe']> {
  // Herausgenommene Einheiten (ADR 0510), sortiert, damit zwei Zeilen mit
  // denselben Ausnahmen sich zusammenfassen lassen; eine entfernte Einheit
  // faellt weg (Migration 0161).
  const ohne = [...new Set(p.ohne_einheiten ?? [])]
    .filter((id) => d.einheitIds === undefined || d.einheitIds.has(id))
    .sort();
  // Was gezaehlt wird, nur neben Anteilen von Hand: aus der eigenen
  // Abrechnung sind es Betraege, und das Dokument nennt den Prozentsatz (#1768).
  const mitAnteilen = p.umlageschluessel === 'direktzuordnung' && p.einheit_id === null && d.anteileNach.has(p.id)
    && d.ausAbrechnung.get(p.id) !== true;
  return {
    ...(ohne.length > 0 ? { ohneEinheiten: ohne } : {}),
    ...(mitAnteilen && p.anteile_bezeichnung ? { anteileBezeichnung: p.anteile_bezeichnung } : {}),
    einheitId: p.einheit_id ?? undefined,
    // An mehrere Einheiten, jede mit ihrem Anteil (ADR 0357).
    anteileJeEinheit: p.umlageschluessel === 'direktzuordnung' && p.einheit_id === null
      ? d.anteileNach.get(p.id)
      : undefined,
    anteileHerkunft: d.anteileNach.has(p.id) ? (d.ausAbrechnung.get(p.id) ? 'abrechnung' : 'hand') : undefined,
    betraegeJeEinheit: p.umlageschluessel === 'externe_abrechnung'
      ? d.jeNach.get(p.id) ?? {}
      : undefined,
    betraegeJeNutzung: p.umlageschluessel === 'externe_abrechnung'
      ? d.jeNutzung.get(p.id)
      : undefined,
    verbrauchJeEinheit: p.umlageschluessel === 'verbrauch' ? d.mengeJeEinheit : undefined,
    verbrauchJeNutzung: p.umlageschluessel === 'verbrauch' ? d.mengeJeNutzung : undefined,
  };
}

/**
 * Eine Kostenzeile, solange sie noch im Server liegt.
 *
 * `kostenartId` steht hier und nicht in `Kostenzeile`: der Rechenkern
 * unterscheidet Kostenarten nicht, er verteilt Betraege. Die Kennung wird
 * gebraucht, um den Vorwegabzug zuzuordnen, und faellt weg, bevor gerechnet
 * wird — ein Feld, das der Kern nicht liest, gehoert nicht in seinen Typ.
 */
type Serverzeile = Kostenzeile & { kostenartId: string };

/**
 * Eine Kostenzeile je Kostenposition, bevor zusammengefasst wird: mit der
 * Gruppe (die Kostenart, ADR 0371), in der sie mit anderen eine Zeile wird,
 * und ihrem Rang in der Reihenfolge (lib/kostenzeilen.ts).
 */
export type Einzelzeile = Serverzeile & { gruppe: string; rang: Zeilenrang };

/**
 * Die Kostenzeilen, mit denen gerechnet wird: zusammengefasst und geordnet.
 * Rein. ADR 0371, die ADR 0347 ersetzt.
 *
 * Zusammengefasst wird vor dem Verteilen und vor dem Vorwegabzug, mit
 * `fasseKostenzeilenZusammen` aus dem Kern. Geordnet nach dem Rang der
 * Zeile (Katalog, Kostenart, feste Folge der Schluessel), bei gleichem Rang
 * nach der Kennung: dieselben Positionen ergeben immer
 * dieselbe Liste, gleich in welcher Folge sie gelesen wurden, und der
 * Fingerabdruck (ADR 0231) vergleicht der Reihe nach.
 * Gruppe und Rang fallen weg; `kostenartId` bleibt fuer den Vorwegabzug.
 */
export function kostenzeilenDerAbrechnung(einzeln: readonly Einzelzeile[]): Serverzeile[] {
  const geordnet = [...einzeln].sort((a, b) => vergleicheZeilenrang(a.rang, b.rang)
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // Geordnet vor dem Zusammenfassen: die Zeilen stehen dann schon in ihrer
  // Folge, und eine zusammengefasste traegt die kleinste Kennung ihrer Gruppe.
  return fasseKostenzeilenZusammen(geordnet, (z) => z.gruppe)
    .map((z) => {
      const zeile: Serverzeile & Partial<Pick<Einzelzeile, 'gruppe' | 'rang'>> = { ...z };
      delete zeile.gruppe;
      delete zeile.rang;
      return zeile;
    });
}

/**
 * Die Gruppen der Kostenliste (#1196): welche Zeilen der Tabelle im Brief eine
 * sind, nach derselben Regel (`kostenzeilenDerAbrechnung`, ADR 0371): gleiche
 * Kostenart, gleicher Schluessel, gleiche Bezugsgroesse, bei Direktzuordnung
 * dieselbe Wohnung. Rein.
 *
 * Nur Zeilen mit Schluessel, die in die Abrechnung eingehen (`zaehlt`); alle
 * anderen bleiben fuer sich. Die Summe kommt aus dem Kern, der die Betraege
 * beim Zusammenfassen addiert (Regel 1, 3). Je Zeile einer Gruppe dieselbe
 * Gruppe; eine Zeile, die allein bleibt, steht nicht in der Antwort.
 */
export function kostengruppen(
  zeilen: readonly {
    id: string; kostenart_id: string; kostenart_code: string; kostenart: string;
    betrag_cent: number; umlageschluessel: string | null; einheit_id: string | null;
  }[],
  zaehlt: ReadonlySet<string>,
  d: Vorgabedaten,
): Map<string, Kostengruppe> {
  const einzeln: Einzelzeile[] = zeilen
    .filter((z) => z.umlageschluessel !== null && zaehlt.has(z.id))
    .map((z) => ({
      id: z.id,
      bezeichnung: zeilenbezeichnung(z.kostenart),
      betragCent: z.betrag_cent,
      schluessel: z.umlageschluessel as Umlageschluessel,
      kostenartId: z.kostenart_id,
      vorgabe: vorgabeDerZeile(z, d),
      gruppe: zeilengruppe(z.kostenart_id),
      rang: zeilenrang(z.kostenart_code, z.kostenart, z.umlageschluessel as Umlageschluessel),
    }));
  const raus = new Map<string, Kostengruppe>();
  for (const z of kostenzeilenDerAbrechnung(einzeln)) {
    const ids = z.zusammengefasstAus;
    if (!ids || ids.length < 2) continue;
    const gruppe: Kostengruppe = { erste: ids[0], ids: [...ids], summe_cent: z.betragCent };
    for (const id of ids) raus.set(id, gruppe);
  }
  return raus;
}

type Vorwegabzugszeile = {
  kostenart_id: string;
  betrag_cent: number | string | null;
  einheit_id: string | null;
  in_pauschalmiete: boolean | null;
};

/**
 * Traegt den bestaetigten Vorwegabzug in die Kostenzeilen ein.
 *
 * **Der Abzug gilt je Kostenart, die Zeilen stehen je Rechnung.** Eine
 * Kostenart kann mehrere Belege haben — zwei Muellrechnungen in einem Jahr
 * sind der Normalfall. Der Abzug wird deshalb **anteilig nach Betrag** auf die
 * Zeilen dieser Kostenart verteilt, und zwar mit `verteile()` aus geld.ts:
 * Regel 1 laesst keine Division daneben zu, und die letzten Cent muessen
 * irgendwo landen.
 *
 * Zeilen mit einem Schluessel, der keinen Abzug traegt, bleiben aussen vor —
 * auch bei der Verteilung. Sonst verschwaende ein Teil des Abzugs an einer
 * Zeile, die ihn nicht anwendet. Traegt ihn gar keine Zeile, hat die Abrechnung
 * schon vorher angehalten (`vorwegabzug_ohne_zeile`, ADR 0288).
 *
 * **Ist der Abzug groesser als die Kosten der Kostenart, wird nicht
 * gerechnet.** Das ist keine Kappung, sondern eine Absage: eine Zahl ueber den
 * Kosten heisst, dass der Vermieter sich vertan hat oder dass ein Beleg fehlt,
 * und beides still zu verschlucken waere schlimmer als abzubrechen. Der Kern
 * kappt zwar auch (abrechnung.ts), aber das ist sein Riegel gegen einen
 * negativen Betrag und keine Auskunft an den Vermieter.
 */
function mitVorwegabzug(
  abzuege: readonly Vorwegabzugszeile[],
  zeilen: Serverzeile[],
): Kostenzeile[] | NichtGerechnet {
  // Ein Abzug ohne Einheit haelt an (ADR 0266): wem er gehoert, entscheidet,
  // wer zahlt, und geraten wird nicht. So steht er da, wenn das Haus beim
  // Nachtragen der Einheit mehr als eine gewerbliche hatte oder die Einheit
  // seither geloescht wurde.
  if (abzuege.some((a) => a.einheit_id === null)) {
    return nichtGerechnet([{
      art: 'rechenkern',
      meldung: 'Ein Vorwegabzug nennt keine Einheit, die ihn verursacht. Tragen Sie im '
        + 'Schritt Kosten ein, welche Einheit mit Gewerbe ihn trägt.',
    }]);
  }

  const { zeilen: ergebnis, zuViel } = verteileVorwegabzug(zeilen, abzuege);
  if (zuViel.length > 0) {
    const { abzug, summe } = zuViel[0];
    return nichtGerechnet([{
      art: 'rechenkern',
      meldung: `Für eine Kostenart ist ein Vorwegabzug von ${centZuEuro(abzug)} € eingetragen, `
        + `die Rechnungen des Zeitraums ergeben aber nur ${centZuEuro(summe)} €. Prüfen Sie den `
        + 'Abzug oder ob eine Rechnung fehlt.',
    }]);
  }
  return ergebnis;
}

/**
 * Verteilt die Vorwegabzuege auf die Zeilen ihrer Kostenart. Rein; der
 * Rechenweg von `mitVorwegabzug` ohne das Lesen, damit die Entwurfsliste ihre
 * Summe `vorwegabzug_gesamt_cent` aus derselben Verteilung nimmt wie die
 * Abrechnung (Issue #511, Festlegung von Lasse am 2026-10-02).
 *
 * Je Kostenart: die Zeilen mit einem Schluessel, der den Abzug traegt
 * (`traegtVorwegabzug`). Ist die Summe ihrer Abzuege groesser als die ihrer
 * Zeilen, wird nichts verteilt und die Kostenart steht in `zuViel`; die
 * Abrechnung haelt dann an (siehe oben). Ohne betroffene Zeile bleibt ein
 * Abzug hier unverteilt; die Abrechnung haelt dann schon vorher an
 * (`vorwegabzuegeOhneZeile`, ADR 0288).
 *
 * Seit ADR 0266 kann eine Kostenart mehrere Abzuege haben, einen je Einheit.
 * Sie werden nacheinander verteilt, jeder anteilig nach dem, was an den
 * Zeilen noch frei ist. So bleibt jede Zeile unter ihrem Betrag, und bei
 * einem einzigen Abzug ist es dieselbe Verteilung wie zuvor: anteilig nach
 * Betrag, mit `verteile()`.
 *
 * Ein Abzug mit Einheit geht dabei auf den Cent genau auf (siehe unten) und
 * steht zusaetzlich in `vorwegabzuege` der Zeile, auch
 * wo auf sie 0 Cent fallen: die Einheit faellt bei jeder Zeile ihrer
 * Kostenart aus dem Rest, nicht nur bei denen, auf die ein Cent kam.
 */
export function verteileVorwegabzug<Z extends Kostenzeile & { kostenartId: string }>(
  zeilen: readonly Z[],
  abzuege: readonly {
    kostenart_id: string;
    betrag_cent: number | string | null;
    einheit_id?: string | null;
    in_pauschalmiete?: boolean | null;
  }[],
): { zeilen: Z[]; zuViel: { kostenartId: string; abzug: number; summe: number }[] } {
  const ergebnis = [...zeilen];
  const zuViel: { kostenartId: string; abzug: number; summe: number }[] = [];

  const nachArt = new Map<string, (typeof abzuege)[number][]>();
  for (const a of abzuege) nachArt.set(a.kostenart_id, [...(nachArt.get(a.kostenart_id) ?? []), a]);

  for (const [kostenartId, liste] of nachArt) {
    const betroffen = zeilen
      .map((z, i) => ({ z, i }))
      .filter(({ z }) => z.kostenartId === kostenartId && traegtVorwegabzug(z.schluessel));
    if (betroffen.length === 0) continue;

    const summe = betroffen.reduce((s, { z }) => s + z.betragCent, 0);
    const abzug = liste.reduce((s, a) => s + cent(a.betrag_cent), 0);
    if (abzug > summe) {
      zuViel.push({ kostenartId, abzug, summe });
      continue;
    }

    const frei = betroffen.map(({ z }) => z.betragCent);
    const gesamt = betroffen.map(() => 0);
    const anteile: Vorwegabzugsanteil[][] = betroffen.map(() => []);
    for (const a of liste) {
      const verteilt = verteile(cent(a.betrag_cent), frei);
      // Ein Abzug mit Einheit geht auf den Cent genau auf: sonst stuende in
      // der Abrechnung des Ladens 599,99 statt der eingetragenen 600,00 EUR,
      // und der Cent fiele in den Rest der Wohnungen. Was `verteile()`
      // abrundet, geht cent-weise an die Zeilen mit dem meisten freien
      // Betrag; Platz ist da, weil die Summe der Abzuege die Kosten nicht
      // uebersteigt. Ohne Einheit bleibt es beim bisherigen Weg (#511).
      if (a.einheit_id) {
        const reihenfolge = frei.map((f, n) => ({ f: f - verteilt.anteile[n], n }))
          .sort((x, y) => y.f - x.f || x.n - y.n);
        // Die Schranke ist nur ein Riegel gegen eine Endlosschleife; der
        // Platz reicht nach der Pruefung oben immer.
        for (let r = 0, k = 0; r < verteilt.rest && k < verteilt.rest * reihenfolge.length + reihenfolge.length; k++) {
          const { n } = reihenfolge[k % reihenfolge.length];
          if (frei[n] - verteilt.anteile[n] > 0) { verteilt.anteile[n] += 1; r++; }
        }
      }
      verteilt.anteile.forEach((x, n) => {
        frei[n] -= x;
        gesamt[n] += x;
        if (a.einheit_id) {
          anteile[n].push({ einheitId: a.einheit_id, betragCent: x, traegtVermieter: a.in_pauschalmiete === true });
        }
      });
    }

    betroffen.forEach(({ i }, n) => {
      ergebnis[i] = {
        ...ergebnis[i],
        vorwegabzugCent: gesamt[n],
        ...(anteile[n].length > 0 ? { vorwegabzuege: anteile[n] } : {}),
      };
    });
  }

  return { zeilen: ergebnis, zuViel };
}

/**
 * Die Vorwegabzuege gesamt, wie die Abrechnung sie auf die gezaehlten Zeilen
 * verteilt (ADR 0148). Issue #511, Festlegung von Lasse am 2026-10-02: die
 * Summe der umlagefaehigen Kosten steht vor dem Abzug, der Abzug als eigene
 * Zahl daneben. Die Differenz beider ist, was auf die Wohnungen umgelegt wird.
 *
 * Nur ueber `gezaehlt` aus `zeilenDerAbrechnung` aufzurufen. Gerechnet wird
 * mit `verteileVorwegabzug`, demselben Weg wie in `ladeUndRechne`: ein Rest
 * aus `verteile()` geht also auch hier nicht ein, und ein Abzug ueber den
 * Kosten seiner Kostenart (die Abrechnung haelt dann an) zaehlt nicht. Eine
 * Zeile ohne Schluessel traegt keinen Abzug.
 */
export function vorwegabzugGesamtCent(
  gezaehlt: readonly {
    id: string; kostenart_id: string; betrag_cent: number | string | null; umlageschluessel: string | null;
  }[],
  abzuege: readonly { kostenart_id: string; betrag_cent: number | string | null }[],
): number {
  if (abzuege.length === 0) return 0;
  const zeilen: Serverzeile[] = gezaehlt
    .filter((p) => p.umlageschluessel !== null)
    .map((p) => ({
      id: p.id,
      bezeichnung: '',
      betragCent: cent(p.betrag_cent),
      schluessel: p.umlageschluessel as Umlageschluessel,
      kostenartId: p.kostenart_id,
    }));
  return verteileVorwegabzug(zeilen, abzuege).zeilen.reduce((s, z) => s + (z.vorwegabzugCent ?? 0), 0);
}

/**
 * Der Hinweis `umlagevereinbarung_unbekannt` (ADR 0433, Punkt 6): fuer diese
 * Mietverhaeltnisse liegt ein uebernommener Vertrag vor, aber was er zur
 * Umlage vereinbart, ist nicht bekannt. Einer fuer alle. Rein.
 */
export function umlagehinweis(mietverhaeltnisse: readonly string[]): Abrechnungshinweis {
  const werte = { anzahl: mietverhaeltnisse.length };
  return {
    art: 'umlagevereinbarung_unbekannt',
    meldung: satzZu('umlagevereinbarung_unbekannt', werte),
    kennung: 'umlagevereinbarung_unbekannt',
    werte,
    beleg_id: null,
    mietverhaeltnisse: [...mietverhaeltnisse],
  };
}
