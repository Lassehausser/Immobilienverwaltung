// Der Nutzer bestaetigt einen gelesenen Beleg, ADR 0052.
//
// Hier lebt Regel 8. Was ein Modell vorschlaegt, ist ein Vorschlag; erst diese
// Handlung macht daraus Zahlen, mit denen gerechnet wird. Der Uebergang ist
// deshalb ein eigener Schritt mit einer eigenen Route und nicht ein Feld, das
// beim Hochladen nebenbei mitgesetzt wird.
//
// Gepruefft wird mit derselben Strenge wie in hindernisse() (lib/rechnen.ts):
// eine Direktzuordnung braucht ihre Einheit, und die Summe der Positionen muss
// zum Brutto passen. Was hier durchgeht, geht spaeter unbesehen in die
// Abrechnung.
//
// **Der Schluessel ist keine Pflicht mehr** (ADR 0254, seit dem 2026-10-02).
// Eine Position ohne Schluessel ist gueltig; festgelegt wird er in der
// Durchsicht der Abrechnung, und bis dahin haelt die Abrechnung an
// (`kein_schluessel`, lib/server/abrechnung.ts). Kommt einer mit, bestimmt
// der Server seine Herkunft: stimmt er mit der Vorbelegung aus der alten
// Abrechnung ueberein, stammt er von dort. Durchgesehen werden muss er seit
// ADR 0368 nicht mehr: mit der Uebernahme der Rechnung gilt er als gesehen.

import { aufstellungDerLesung } from '../beleg/am-blatt.ts';
import { betragVomBlattZuCent, centZuEuro } from '../geld-text.ts';
import { freierMangel, mangel, type Mangel } from '../meldungen.ts';
import { istTag } from '../betragsherkunft.ts';
import { absage, fehler, istVoruebergehend, type Angemeldet } from './supabase.ts';
import {
  artUngeklaert, halteObjektwahlFest, istKostenbeleg, istNullbetragsunterlage, pruefeObjekt, setzeObjekt,
} from './belege.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { istVorauswahl } from '../beleg/weiche.ts';
import { NACHGEREICHT, NACHGETRAGEN } from '../beleg/zusammenfuegen.ts';
import { gesamtStattAnteilMaengel } from '../beleg/hausgeld.ts';
import { lohnkostenDerPositionen, lohnkostenDerRechnung, lohnkostenWieUmsatzsteuer } from '../lohnkosten.ts';
import { messdienstlohnForm, messdienstlohnMaengel, messdienstlohnZumSpeichern } from '../messdienstlohn.ts';
// Die Werte des Enums umlageschluessel stehen im Vertrag und werden dort gegen
// die erzeugten Datenbanktypen gehalten. Frueher standen sie hier noch einmal.
import { dokumentartText, UMLAGESCHLUESSEL as SCHLUESSEL } from '../vertrag.ts';
import type {
  AnteilJeEinheit, BelegBestaetigt, Belegentwurf, BestaetigungEingang, Doppelverdacht, Fehler, GetroffeneFassung, MaengelGefunden,
  PositionEingang, SchluesseldurchsichtBestaetigt, SchluesseldurchsichtEingang, Umlageschluessel, Zeilenluecke,
} from '../vertrag.ts';
// Welche freigegebene Fassung eine Aenderung an einem Beleg nicht mehr
// trifft. Ein Hinweis, keine Sperre. ADR 0287.
import { ladeGetroffeneFassungen } from './getroffene-fassungen.ts';
// Welche Zeile in welchen Zeitraum gehoert: dieselbe Regel wie die Abrechnung.
import { belegImAbrechnungszeitraum } from './abrechnung.ts';
// Der alte Stand als Entwurf, als Sicherung beim Neuuebernehmen (ADR 0359).
import { formeEntwurf } from '../belegentwurf.ts';
// Die Regel, wann zwei Belege dieselbe Rechnung sein koennten. Rein und
// getrennt geprueft; hier steht nur, woher der Bestand kommt. ADR 0130.
import { doppelverdacht } from '../doppelerfassung.ts';
// Welche Zeilen der Bestand ist und wie aus einer ein Kennzeichen wird: an
// einer Stelle, damit die Liste denselben Verdacht zeigt (ADR 0314).
import { alsBelegkennzeichen, zaehltFuerDasDoppel } from './doppelverdacht.ts';
import { dateilageZu } from './dieselbe-datei.ts';
// Die Gegenrichtung der Gegenrechnung: Zeilen unter dem Rechnungsbetrag.
// Rein und getrennt geprueft. → Issue #137
import { nettobetragDerLesung, summenpruefung, zeilenluecke, type Summenpruefung } from '../zeilensumme.ts';
import { imUmlegbarenAbschnitt, ordneNachBetrag, zwischensummeDerUmlegbaren } from '../abschnitte.ts';
// Was aus den gelesenen Kopffeldern geworden ist, je Feld. ADR 0173.
import type { GepruefterBeleg, RohSteuerzeile } from '../beleg/pruefung.ts';
import { fundstellen } from './blatt.ts';
import { halteFest, juengsteLesung, vergleicheRechnung, vergleicheVorbelegung } from './feldabgleich.ts';
// Was die Lesung fuer das Formular angeboten hat, fuer den Abgleich der
// Positionen. ADR 0261, Punkt 8.
import { nettoAufRechnungsbetrag, vorbelegungAus } from '../belegvorbelegung.ts';
// Wann die Rechnung bezahlt wurde: Jahr und Datum, und ob sie zusammenpassen.
// Dieselbe Regel wie der Haken in der Liste (ADR 0253).
import { alsMonat, KALENDERJAHR, neueZahlungsangabe } from '../abfluss.ts';
import { jahresbeginn, laufendesJahrJetzt, monatAlsSpalte } from './belegzahlung.ts';
// Woher ein Schluessel stammt (ADR 0254). Die Regel ist rein und steht dort.
import {
  anteilsvorlage, herkunftDerAnteile, herkunftDesSchluessels, schluesselvorlage, type Vorlagengrundlage,
} from '../schluesselvorlage.ts';
import { ladeVorlagengrundlagen } from './schluesselvorlage.ts';
import { nimmMessdienstnummernZurueck, schreibeMessdienstnummern } from './messdienstnummer.ts';
// Die Daten der Warnung beim Verteilen trotz „nie umlagefaehig“ (ADR 0316).
import { umlagewarnung } from '../umlagepruefung.ts';
// Die Antwort auf die Rueckfrage zur Umlagefaehigkeit (ADR 0317): wann sie
// verlangt ist, und welcher Schluessel zu ihr gehoert. Rein, dieselbe Regel
// wie im Uebungsbestand der Oberflaeche.
import { antwortAus, antwortDerPosition, antwortZumSchluessel, klaerungsmaengelMitKennung, schluesselZurAntwort } from '../klaerung.ts';
import { brauchtHerkunft, rueckfrageErlassenFuer } from './selbst-gewaehlt.ts';
import type { Umlagewarnung } from '../vertrag.ts';
import type { TablesInsert, TablesUpdate } from '../database.types.ts';
import { istGarage } from '../garage.ts';
import { absageZu, Schreibplan } from './schreibplan.ts';

export type { Umlageschluessel, PositionEingang, BestaetigungEingang, SchluesseldurchsichtEingang };

export type Bestaetigung = BelegBestaetigt | MaengelGefunden | Fehler;

/**
 * Wie `bestaetigeBeleg` geht, wenn `uebernimmNeu` es aufruft (ADR 0359).
 * `nurPruefen`: alles pruefen, was eine Uebernahme abwiese, und vor dem
 * ersten Schreiben aufhoeren. `auchBestaetigt`: dabei einen schon
 * bestaetigten Beleg nicht mit `bereits_bestaetigt` abweisen. Jeder andere
 * Aufrufer laesst beides weg, und ein zweites Bestaetigen bleibt abgewiesen.
 */
type Bestaetigungsweg = {
  nurPruefen?: boolean;
  auchBestaetigt?: boolean;
  /**
   * Je Position, in ihrer Reihenfolge: die Kennung, unter der sie angelegt
   * wird, und bei einer Zeile, die unveraendert aus der vorigen Uebernahme
   * kommt, deren Vermerke (ADR 0359, Nachbesserung 6). So behaelt eine
   * unveraenderte Zeile Durchsicht, Bestaetigung der Umlage und ihren Bezug
   * in einer festgehaltenen Abrechnung.
   */
  zeilen?: readonly Zeilenvorgabe[];
  /**
   * Kostenzeilen, die an einem ungeprueften Beleg ohne Vermerk der Uebernahme
   * stehen, sind Reste eines abgebrochenen Speicherns: sie werden ersetzt wie
   * die Zeilen einer Uebernahme ohne Karte, statt neben den neuen zu bleiben.
   */
  ersetzeReste?: boolean;
};

/** Was an einer Kostenzeile steht, ohne aus der Eingabe zu kommen. Bleibt an einer unveraenderten Zeile. */
export const VERMERKE = [
  'schluessel_herkunft', 'schluessel_durchgesehen_am', 'umlage_bestaetigt_am',
  'brennstoffeinheit', 'brennstoffmenge', 'co2_kosten_cent', 'co2_menge_kg',
  // Die Antworten „doch umlegen“ (ADR 0372, Punkt 7) und „nicht umlegen“
  // im Zweifelsfall (ADR 0376): sie gelten, bis der Vermieter sie
  // zuruecknimmt, auch ueber ein neues Uebernehmen hinweg.
  'doch_umlegen_am', 'nicht_umlegen_am',
] as const;

export type Zeilenvorgabe = {
  id: string;
  /** Null: eine neue oder geaenderte Zeile, ohne Vermerke. */
  vermerke: Partial<Pick<TablesInsert<'kostenposition'>, (typeof VERMERKE)[number]>> | null;
};

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function ganzeCent(wert: unknown): number | null {
  return typeof wert === 'number' && Number.isSafeInteger(wert) ? wert : null;
}


/**
 * Was an den Nutzungszeitraeumen der Betraege je Einheit nicht stimmt
 * (ADR 0291). Rein. Eine Wohnung steht einmal ohne Zeitraum da, oder einmal
 * je Nutzungszeitraum; beide Daten oder keines; die Zeitraeume einer Wohnung
 * ueberschneiden sich nicht. Dieselbe Regel haelt die Datenbank
 * (`kpe_je_wohnung_und_nutzung_einmal`), hier kommt sie als Satz.
 */
export function nutzungsmaengel(
  je: ReadonlyArray<{ einheit_id: string; nutzung_von?: string | null; nutzung_bis?: string | null }>,
): string[] {
  const maengel: string[] = [];
  const jeWohnung = new Map<string, { von: string | null; bis: string | null }[]>();
  for (const e of je) {
    const von = e.nutzung_von ?? null;
    const bis = e.nutzung_bis ?? null;
    if ((von === null) !== (bis === null)) {
      maengel.push('ein Nutzungszeitraum braucht Beginn und Ende, oder keines von beiden.');
      continue;
    }
    if (von !== null && bis !== null) {
      // istTag prueft den Kalender: Date.parse rollte den 30.02. still auf
      // den 2. Maerz, und die Datenbank wiese ihn erst nach dem Schreiben ab.
      if (!istTag(von) || !istTag(bis)) {
        maengel.push('ein Nutzungszeitraum ist kein Datum.');
        continue;
      }
      if (bis < von) {
        maengel.push(`der Nutzungszeitraum ${von} bis ${bis} endet vor seinem Beginn.`);
        continue;
      }
    }
    jeWohnung.set(e.einheit_id, [...(jeWohnung.get(e.einheit_id) ?? []), { von, bis }]);
  }
  for (const zeiten of jeWohnung.values()) {
    if (zeiten.length < 2) continue;
    if (zeiten.some((z) => z.von === null)) {
      maengel.push('eine Einheit steht bei den Beträgen je Einheit zweimal. Mehrmals geht nur je Nutzungszeitraum.');
      continue;
    }
    const sortiert = [...zeiten].sort((a, b) => (a.von! < b.von! ? -1 : 1));
    if (sortiert.some((z, i) => i > 0 && z.von! <= sortiert[i - 1].bis!)) {
      maengel.push('zwei Nutzungszeiträume derselben Einheit überschneiden sich.');
    }
  }
  return maengel;
}

/**
 * Was am Kopf eines Belegs fehlt: von wem er stammt und von wann. Fuer eine
 * Rechnung wie fuer eine Unterlage ueber 0,00 Euro (Issue #863).
 *
 * Dieselben Pflichtangaben wie in der Oberflaeche (`belegOffen`): ohne sie
 * zaehlte sie eine Rechnung als offen, die der Server schon als geprueft
 * gespeichert hat. Der Absender ist Pflicht, weil der Mieter bei der
 * Belegeinsicht sehen muss, von wem die Kosten stammen; das Datum, weil ohne
 * Zahlungsdatum danach ins Jahr sortiert wird (ADR 0253). Lasse,
 * 2026-10-10. Ein Zahlungsdatum bleibt freiwillig.
 *
 * Bei einer Aufstellung mehrerer Rechnungen ist das Rechnungsdatum keine
 * Pflicht (ADR 0429, Lasse am 2026-10-27, #1376): sie traegt oft keines, und
 * ihr Jahr kommt aus der Zahlung, sonst aus den Zeitraeumen ihrer Zeilen
 * (`abflussstelle` in lib/abfluss.ts).
 */
function kopfmaengelMitKennung(eingang: BestaetigungEingang, aufstellung = false): Mangel[] {
  const gefunden: Mangel[] = [];
  if (typeof eingang.lieferant !== 'string' || eingang.lieferant.trim() === '') {
    gefunden.push(mangel('angabe_fehlt', { angabe: 'lieferant' }, 'lieferant'));
  }
  if (!aufstellung && (eingang.rechnungsdatum == null || eingang.rechnungsdatum === '')) {
    gefunden.push(mangel('angabe_fehlt', { angabe: 'rechnungsdatum' }, 'rechnungsdatum'));
  }
  for (const feld of ['rechnungsdatum', 'zahlungsdatum'] as const) {
    const wert = eingang[feld];
    if (wert != null && wert !== '' && !DATUM.test(wert)) gefunden.push(mangel('kein_datum', { angabe: feld }, feld));
  }
  return gefunden;
}

/** Ein Betrag, der fehlt oder kein Betrag ist: zwei Faelle, zwei Saetze (ADR 0334). */
function betragsmangel(wert: unknown, angabe: 'bruttobetrag_cent' | 'betrag_cent', feld: string, position?: number): Mangel | null {
  if (ganzeCent(wert) !== null) return null;
  const werte = position === undefined ? { angabe } : { angabe, position };
  return wert == null || wert === '' ? mangel('angabe_fehlt', werte, feld) : mangel('kein_betrag', werte, feld);
}

/**
 * Was an den Angaben fehlt oder nicht zusammenpasst, je Mangel mit Kennung
 * und Feld (ADR 0334).
 *
 * Alle Maengel auf einmal und nicht der erste: wer ein Formular ausfuellt, will
 * nicht siebenmal hintereinander eine einzelne Absage bekommen.
 */
export function maengelMitKennung(
  eingang: BestaetigungEingang,
  aufstellung = false,
  /** Die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt (ADR 0495, Punkt 5). */
  erlassen: readonly string[] = [],
): Mangel[] {
  const gefunden: Mangel[] = [];

  const brutto = betragsmangel(eingang.bruttobetrag_cent, 'bruttobetrag_cent', 'bruttobetrag_cent');
  if (brutto) gefunden.push(brutto);
  gefunden.push(...kopfmaengelMitKennung(eingang, aufstellung));

  if (!Array.isArray(eingang.positionen) || eingang.positionen.length === 0) {
    gefunden.push(mangel('keine_position', {}, 'positionen'));
    return gefunden;
  }

  eingang.positionen.forEach((p, i) => {
    const position = i + 1;
    const nr = `Position ${position}`;
    const an = (feld: string) => `position.${position}.${feld}`;
    const frei = (satz: string, feld: string | null = null) => gefunden.push(freierMangel(satz, feld));
    // Bei „nicht umlagefaehig“ ist die Kostenart freiwillig (ADR 0495, Punkt 6;
    // Lasse, 2026-11-10, Frage 6): wer die Kosten selbst traegt, muss sie
    // nicht einordnen. Die Datenbank haelt dasselbe (Migration 0160).
    if (!p.kostenart_code && p.umlageschluessel !== 'nicht_umlagefaehig') {
      gefunden.push(mangel('angabe_fehlt', { angabe: 'kostenart_code', position }, an('kostenart_code')));
    }
    const betrag = betragsmangel(p.betrag_cent, 'betrag_cent', an('betrag_cent'), position);
    if (betrag) gefunden.push(betrag);
    // Die Lohnkosten (ADR 0379): freiwillig; wenn, dann ganze Cent ab 0 und
    // nicht mehr als der Betrag. Dieselbe Grenze haelt Migration 0131.
    if (p.lohnkosten_cent != null) {
      const lohn = ganzeCent(p.lohnkosten_cent);
      if (lohn === null || lohn < 0) {
        gefunden.push(mangel('kein_betrag', { angabe: 'lohnkosten_cent', position }, an('lohnkosten_cent')));
      } else if (ganzeCent(p.betrag_cent) !== null && lohn > Math.abs(p.betrag_cent)) {
        gefunden.push(mangel('lohnkosten_ueber_betrag', {
          position, lohnkosten: `${centZuEuro(lohn)} €`, betrag: `${centZuEuro(Math.abs(p.betrag_cent))} €`,
        }, an('lohnkosten_cent')));
      }
    }
    if (!DATUM.test(p.leistungszeitraum_von ?? '') || !DATUM.test(p.leistungszeitraum_bis ?? '')) {
      const leer = !p.leistungszeitraum_von && !p.leistungszeitraum_bis;
      gefunden.push(mangel(leer ? 'angabe_fehlt' : 'kein_datum', { angabe: 'leistungszeitraum', position }, an('leistungszeitraum')));
    } else if (p.leistungszeitraum_bis < p.leistungszeitraum_von) {
      gefunden.push(mangel('ende_vor_beginn', { angabe: 'leistungszeitraum', position }, an('leistungszeitraum')));
    }

    // Die Rueckfrage zur Umlagefaehigkeit (ADR 0317): bei einer Kostenart mit
    // Klaerungsbedarf Pflicht, bei jeder anderen nicht vorgesehen, und
    // „nicht umlagefaehig“ verteilt nichts. Vor dem Schluessel, weil die
    // Zweige darunter frueh enden. Bis zum 2026-10-07 hatte die Antwort keine
    // Spalte, und ein bestaetigter Beleg stand fuer immer als offen da (#790).
    // Seit ADR 0495 setzt der Server die Antwort selbst bei `nicht_umlagefaehig`
    // und bei einer selbst gewaehlten Kostenart aus `erlassen`.
    // Die fehlende Antwort mit Kennung (Regel 10, #1724), die uebrigen frei.
    if (p.kostenart_code) for (const m of klaerungsmaengelMitKennung(p, nr, erlassen)) gefunden.push({ ...m, feld: an('klaerung') });

    // Ohne Schluessel ist die Position gueltig (ADR 0254): er wird in der
    // Durchsicht der Abrechnung festgelegt, und bis dahin haelt sie an. Eine
    // Wohnung oder Betraege je Wohnung gibt es dann nicht, sie haengen am
    // Schluessel. Ein Wert, der kein Schluessel ist, bleibt ein Mangel.
    const mitAnteilen = Array.isArray(p.anteile_je_einheit) && p.anteile_je_einheit.length > 0;
    if (p.umlageschluessel == null || (p.umlageschluessel as string) === '') {
      if (p.einheit_id) frei(`${nr}: eine Einheit ist nur bei einer Direktzuordnung zulässig.`, an('einheit_id'));
      if (mitAnteilen) gefunden.push(mangel('anteile_nur_bei_direktzuordnung', { position }, an('anteile_je_einheit')));
      if (Array.isArray(p.betraege_je_einheit) && p.betraege_je_einheit.length > 0) {
        frei(`${nr}: Beträge je Einheit gibt es nur bei externer Abrechnung.`, an('betraege_je_einheit'));
      }
      return;
    }
    if (!SCHLUESSEL.includes(p.umlageschluessel)) {
      frei(`${nr}: "${String(p.umlageschluessel)}" ist kein bekannter Verteilerschlüssel.`, an('umlageschluessel'));
      return;
    }

    // Eine Direktzuordnung traegt eine Einheit oder Anteile je Einheit
    // (ADR 0357), nicht beides. Die Form und die Zahlen prueft `anteilsmaengel`.
    if (p.umlageschluessel === 'direktzuordnung') {
      const anteilsform = anteilsmaengel(p.anteile_je_einheit, position);
      gefunden.push(...anteilsform);
      if (mitAnteilen && p.einheit_id) {
        gefunden.push(mangel('einheit_oder_anteile', { position }, an('anteile_je_einheit')));
      } else if (!p.einheit_id && !mitAnteilen && anteilsform.length === 0) {
        gefunden.push(mangel('angabe_fehlt', { angabe: 'einheit_id', position }, an('einheit_id')));
      }
    } else if (mitAnteilen || (p.anteile_je_einheit != null && !Array.isArray(p.anteile_je_einheit))) {
      gefunden.push(mangel('anteile_nur_bei_direktzuordnung', { position }, an('anteile_je_einheit')));
    }
    // Herausgenommene Einheiten und was gezaehlt wird (ADR 0510). Ob die
    // Einheiten zum Objekt gehoeren, prueft `anteilseinheitenPruefen`.
    gefunden.push(...ausnahmemaengel(p, position));
    if (p.umlageschluessel !== 'direktzuordnung' && p.einheit_id) {
      // Die Datenbank haelt das ohnehin (kp_einheit_nur_bei_direktzuordnung, 0126); hier
      // steht es, damit die Absage einen Satz statt einer Bedingung nennt.
      frei(`${nr}: eine Einheit ist nur bei einer Direktzuordnung zulässig.`, an('einheit_id'));
    }

    // Die Form vor dem Inhalt. Bis PR #75 schickte die Oberflaeche die
    // Betraege je Wohnung als Abbildung Wohnung -> Betrag, der Vertrag fuehrt
    // sie als Liste. Auf einer Abbildung ist `.length` undefined und `.reduce`
    // nicht vorhanden: ein Serverfehler statt einer Absage. Eine Pruefung, die
    // an der falschen Form abstuerzt statt abzuweisen, ist keine Pruefung, und
    // der naechste Absender kommt bestimmt (Issue #73).
    const jeRoh: unknown = p.betraege_je_einheit;
    const jeGeformt = jeRoh == null
      || (Array.isArray(jeRoh)
        && jeRoh.every((e) => e !== null && typeof e === 'object' && typeof (e as { einheit_id?: unknown }).einheit_id === 'string'));
    if (!jeGeformt) {
      frei(`${nr}: die Beträge je Einheit haben nicht die erwartete Form, eine Liste aus Einheit und Betrag.`, an('betraege_je_einheit'));
      return;
    }

    if (p.umlageschluessel === 'externe_abrechnung') {
      const je = p.betraege_je_einheit ?? [];
      // Dieselbe Einheit zweimal geht nur je Nutzungszeitraum, und die
      // Zeitraeume duerfen sich nicht ueberschneiden (ADR 0291). Die
      // Datenbank haelt das sonst ab -- nach dem Schreiben und als
      // Serverfehler. #630.
      for (const m of nutzungsmaengel(je)) frei(`${nr}: ${m}`, an('betraege_je_einheit'));
      if (je.length === 0) {
        gefunden.push(mangel('angabe_fehlt', { angabe: 'betraege_je_einheit', position }, an('betraege_je_einheit')));
      } else {
        const summe = je.reduce((n, e) => n + (ganzeCent(e.betrag_cent) ?? NaN), 0);
        if (!Number.isSafeInteger(summe)) {
          gefunden.push(mangel('kein_betrag', { angabe: 'betraege_je_einheit', position }, an('betraege_je_einheit')));
        } else if (summe !== p.betrag_cent) {
          gefunden.push(mangel('je_einheit_ungleich_position', {
            position, summe: `${centZuEuro(summe)} €`, betrag: `${centZuEuro(p.betrag_cent as number)} €`,
          }, an('betraege_je_einheit')));
        }
      }
    } else if ((p.betraege_je_einheit ?? []).length > 0) {
      frei(`${nr}: Beträge je Einheit gibt es nur bei externer Abrechnung.`, an('betraege_je_einheit'));
    }
  });

  // Die Gegenrechnung aus ADR 0037, hier noch einmal gegen die bestaetigten
  // Werte: das Modell hat gelesen, der Nutzer hat geaendert, und geprueft wird
  // das Ergebnis und nicht der Vorschlag.
  const summe = eingang.positionen.reduce((n, p) => n + (ganzeCent(p.betrag_cent) ?? NaN), 0);
  if (Number.isSafeInteger(summe) && ganzeCent(eingang.bruttobetrag_cent) !== null) {
    if (summe > eingang.bruttobetrag_cent) {
      gefunden.push(mangel('positionen_ueber_rechnungsbetrag', {
        summe: `${centZuEuro(summe)} €`, rechnungsbetrag: `${centZuEuro(eingang.bruttobetrag_cent as number)} €`,
      }, 'bruttobetrag_cent'));
    }
  }

  // Die Lohnkosten, die der Messdienst je Wohnung druckt (ADR 0403). Ob sie
  // an eine Messdienstabrechnung und ihr Objekt gehoeren, prueft
  // `messdienstlohnAmObjekt` an der Datenbank.
  gefunden.push(...messdienstlohnMaengel(eingang.lohnkosten_messdienst));

  return gefunden;
}

/**
 * Die Lohnkosten des Messdienstes am Objekt (ADR 0403): nur an einer
 * Messdienstabrechnung, und jede Wohnung gehoert zum Objekt des Belegs und
 * ist keine Garage. Gelesen unter den Zugriffsregeln, wie bei den Anteilen
 * (`anteilseinheitenPruefen`). Ohne Eintraege keine Abfrage.
 */
async function messdienstlohnAmObjekt(
  angemeldet: Angemeldet,
  objektId: string,
  geltend: string | null,
  liste: BestaetigungEingang['lohnkosten_messdienst'],
): Promise<Mangel[] | Fehler> {
  if (!Array.isArray(liste) || liste.length === 0) return [];
  if (geltend !== 'messdienstabrechnung') return [mangel('messdienstlohn_nur_am_messdienst', {}, 'lohnkosten_messdienst')];
  const kennung = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const ids = [...new Set(liste.map((e) => e?.einheit_id)
    .filter((id): id is string => typeof id === 'string' && kennung.test(id)).map((id) => id.toLowerCase()))];
  const gefunden = ids.length === 0 ? { data: [], error: null }
    : await angemeldet.client.from('einheit').select('id, nutzungsart').eq('objekt_id', objektId).in('id', ids);
  if (gefunden.error) return fehler('serverfehler', `Einheiten lesen: ${gefunden.error.message}`);
  const amObjekt = new Map((gefunden.data as { id: string; nutzungsart: string | null }[]).map((e) => [String(e.id).toLowerCase(), e]));
  const maengel: Mangel[] = [];
  liste.forEach((e, i) => {
    const id = e?.einheit_id;
    if (typeof id !== 'string' || !kennung.test(id)) return;
    const einheit = amObjekt.get(id.toLowerCase());
    if (einheit === undefined || istGarage(einheit)) {
      maengel.push(mangel('messdienstlohn_einheit_fremd', { ort: `Lohnkosten des Messdienstes ${i + 1}` }, `lohnkosten_messdienst.${i + 1}.einheit_id`));
    }
  });
  return maengel;
}

/**
 * Der groesste Anteil einer Einheit an einer Direktzuordnung (ADR 0357).
 *
 * Eine Stueckzahl oder ein Betrag in Cent aus einer alten Abrechnung liegt
 * weit darunter. Die Grenze kommt aus `anteil()` in lib/abrechnung/geld.ts:
 * dort muss `Betrag x Anteil` eine sichere ganze Zahl bleiben (2^53, rund
 * 9 x 10^15), sonst bricht die Verteilung ab. Mit hoechstens 1.000.000 je
 * Einheit bleibt das bis zu einem Betrag von 9 x 10^9 Cent, 90 Mio. Euro,
 * sicher; die Pruefung `(ergebnis + 1) x Summe der Anteile` liegt dort
 * hoechstens um die Summe der Anteile ueber dem Produkt. Am Server geprueft;
 * Migration 0126 haelt nur `anteil >= 0`, weil sie auf origin schon lag, als
 * die Grenze dazukam.
 */
export const ANTEIL_HOECHSTENS = 1_000_000;

/**
 * Was an den Anteilen einer Direktzuordnung nicht stimmt (ADR 0357). Rein.
 * Eine Liste aus Einheit und Anteil, jeder Anteil eine ganze Zahl ab 0, jede
 * Einheit einmal, und mindestens ein Anteil ueber 0. Ob die Einheiten zum
 * Objekt gehoeren, prueft `bestaetigeBeleg` an der Datenbank. Leer oder
 * fehlend ist kein Mangel: dann gilt `einheit_id`.
 */
export function anteilsmaengel(roh: unknown, position: number): Mangel[] {
  const feld = `position.${position}.anteile_je_einheit`;
  if (roh === undefined || roh === null) return [];
  const geformt = Array.isArray(roh) && roh.every((e) => e !== null && typeof e === 'object'
    && typeof (e as { einheit_id?: unknown }).einheit_id === 'string' && (e as { einheit_id: string }).einheit_id !== '');
  if (!geformt) return [mangel('anteile_ungeformt', { position }, feld)];
  const liste = roh as { einheit_id: string; anteil: unknown }[];
  if (liste.length === 0) return [];
  const gefunden: Mangel[] = [];
  if (liste.some((e) => typeof e.anteil !== 'number' || !Number.isSafeInteger(e.anteil) || e.anteil < 0)) {
    gefunden.push(mangel('anteil_keine_ganze_zahl', { position }, feld));
  } else if (liste.some((e) => (e.anteil as number) > ANTEIL_HOECHSTENS)) {
    gefunden.push(mangel('anteil_zu_gross', { position, hoechstens: ANTEIL_HOECHSTENS.toLocaleString('de-DE') }, feld));
  } else if (!liste.some((e) => (e.anteil as number) > 0)) {
    gefunden.push(mangel('anteile_alle_null', { position }, feld));
  }
  if (new Set(liste.map((e) => e.einheit_id)).size !== liste.length) {
    gefunden.push(mangel('anteil_einheit_doppelt', { position }, feld));
  }
  return gefunden;
}

/** Die Schluessel, bei denen sich Einheiten herausnehmen lassen (ADR 0510, wie `NACH_GROESSE` im Kern). */
const MIT_AUSNAHME: ReadonlySet<string> = new Set(['wohnflaeche', 'einheiten', 'miteigentumsanteile', 'verbrauch', 'personen']);

/** Die herausgenommenen Einheiten einer Position, ohne Doppel und sortiert; leer ohne. Rein. */
export function ausnahmenAus(p: Pick<PositionEingang, 'ohne_einheiten'>): string[] {
  return Array.isArray(p.ohne_einheiten) ? [...new Set(p.ohne_einheiten)].sort() : [];
}

/** Was gezaehlt wird, getrimmt, oder null (ADR 0510). Rein. */
export function anzahlbezeichnungAus(p: Pick<PositionEingang, 'anteile_bezeichnung'>): string | null {
  const text = typeof p.anteile_bezeichnung === 'string' ? p.anteile_bezeichnung.trim() : '';
  return text === '' ? null : text;
}

/**
 * Was an den herausgenommenen Einheiten und an der Bezeichnung nach Anzahl
 * nicht stimmt (ADR 0510). Rein. Ob die Einheiten zum Objekt gehoeren und ob
 * eine uebrig bleibt, prueft `anteilseinheitenPruefen` an der Datenbank.
 */
export function ausnahmemaengel(p: PositionEingang, position: number): Mangel[] {
  const gefunden: Mangel[] = [];
  const roh: unknown = p.ohne_einheiten;
  if (roh !== undefined && roh !== null) {
    const feld = `position.${position}.ohne_einheiten`;
    if (!Array.isArray(roh) || roh.some((id) => typeof id !== 'string' || id === '')) {
      gefunden.push(mangel('ohne_einheiten_ungeformt', { position }, feld));
    } else if (roh.length > 0 && !MIT_AUSNAHME.has(String(p.umlageschluessel))) {
      gefunden.push(mangel('ohne_einheiten_nur_nach_groesse', { position }, feld));
    }
  }
  const text: unknown = p.anteile_bezeichnung;
  if (text !== undefined && text !== null) {
    const feld = `position.${position}.anteile_bezeichnung`;
    const bezeichnung = typeof text === 'string' ? text.trim() : null;
    const mitAnteilen = Array.isArray(p.anteile_je_einheit) && p.anteile_je_einheit.length > 0;
    if (bezeichnung === null || bezeichnung.length > 60 || (bezeichnung !== '' && (p.umlageschluessel !== 'direktzuordnung' || !mitAnteilen))) {
      gefunden.push(mangel('anteile_bezeichnung_ungueltig', { position }, feld));
    }
  }
  return gefunden;
}

/**
 * Wie eine Direktzuordnung gespeichert wird (ADR 0357). Rein.
 *
 * Traegt genau eine Einheit einen Anteil ueber 0, ist es die Direktzuordnung
 * an diese eine Einheit, wie bisher: `einheit_id` an der Kostenzeile, keine
 * Anteile. Sonst stehen die Anteile da, auch die Nullen (die Maske zeigt sie
 * wieder), und `einheit_id` ist leer. Ohne Anteile bleibt `einheit_id`, wie
 * sie kam.
 */
export function direktzuordnungAus(p: Pick<PositionEingang, 'einheit_id' | 'anteile_je_einheit'>): {
  einheitId: string | null;
  anteile: { einheit_id: string; anteil: number }[];
} {
  const liste = Array.isArray(p.anteile_je_einheit) ? p.anteile_je_einheit : [];
  if (liste.length === 0) return { einheitId: p.einheit_id ?? null, anteile: [] };
  const positiv = liste.filter((a) => a.anteil > 0);
  if (positiv.length === 1) return { einheitId: positiv[0].einheit_id, anteile: [] };
  return {
    einheitId: null,
    anteile: [...liste].map((a) => ({ einheit_id: a.einheit_id, anteil: a.anteil }))
      .sort((a, b) => (a.einheit_id < b.einheit_id ? -1 : a.einheit_id > b.einheit_id ? 1 : 0)),
  };
}

/** Die Maengel als Saetze, wie bisher. */
export function maengel(eingang: BestaetigungEingang): string[] {
  return maengelMitKennung(eingang).map((m) => m.satz);
}

/**
 * Was an einer Unterlage ueber 0,00 Euro fehlt oder nicht passt. ADR 0260.
 *
 * Rein, wie `maengel()`. Eine solche Unterlage traegt keine Kostenzeile; also
 * wird keine Kostenart, kein Schluessel und kein Zahlungsdatum verlangt, und
 * eine mitgeschickte Position ist ein Widerspruch und kein Zusatz.
 */
export function unterlagenmaengelMitKennung(eingang: BestaetigungEingang): Mangel[] {
  const gefunden = kopfmaengelMitKennung(eingang);
  if (Array.isArray(eingang.positionen) && eingang.positionen.length > 0) {
    gefunden.push(freierMangel(
      'Ein Dokument über 0,00 € trägt keine Kostenzeile. Entfernen Sie die '
        + 'Positionen, oder tragen Sie den Betrag ein, wenn er nicht null ist.',
      'positionen',
    ));
  }
  return gefunden;
}

/** Die Maengel einer Unterlage als Saetze, wie bisher. */
export function unterlagenmaengel(eingang: BestaetigungEingang): string[] {
  return unterlagenmaengelMitKennung(eingang).map((m) => m.satz);
}

/**
 * Das Objekt aus dem Rumpf: eine Kennung, oder null, wenn keines mitkam.
 * Eine Angabe, die keine Kennung sein kann, ist ein Fehler und kein "keines".
 */
function gewaehltesObjekt(eingang: BestaetigungEingang): string | null | Fehler {
  const roh: unknown = (eingang as { objekt_id?: unknown }).objekt_id;
  if (roh === undefined || roh === null) return null;
  if (typeof roh !== 'string' || roh.trim() === '') {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'objekt_id');
  }
  return roh;
}

/**
 * Ob das Objekt beim Oeffnen schon im Feld stand, wie die Seite es meldet
 * (Migration 0103, Issue #794). Nur fuer die Messung: was kein Wahrheitswert
 * ist, gilt als nicht gemeldet und weist nichts ab.
 */
function gemeldetVorbelegt(eingang: BestaetigungEingang): boolean | null {
  const roh: unknown = (eingang as { objekt_vorbelegt?: unknown }).objekt_vorbelegt;
  return typeof roh === 'boolean' ? roh : null;
}

/**
 * Schreibt die bestaetigten Positionen und setzt den Beleg auf geprueft.
 *
 * Ohne Transaktion: supabase-js kann keine. Scheitert ein Schritt, werden die
 * bereits geschriebenen Zeilen wieder entfernt. Das ist nicht dasselbe wie ein
 * Rollback — zwischen beiden Schritten koennte jemand mitlesen —, aber es
 * hinterlaesst keinen halb bestaetigten Beleg.
 *
 * **Zuerst der Beleg und sein Objekt, dann die Angaben** (seit dem
 * 2026-10-02, Issue #578). Bis dahin kamen die Maengel der Positionen zuerst,
 * und wer einen Beleg aus dem Eingang bestaetigen wollte, fuellte erst alle
 * Positionen aus, um dann zu erfahren, dass es ohne Objekt ohnehin nicht geht.
 * Kommt das Objekt mit (`objekt_id`), wird der Beleg aus dem Eingang ihm
 * zugeordnet -- aber erst, wenn alles andere geprueft ist: eine Absage wegen
 * einer Position soll keinen Beleg umgehaengt zuruecklassen.
 *
 * **Ohne Blick** (`wie: 'ohne_blick'`, ADR 0315, Punkt 2) schreibt derselbe
 * Weg die Kostenzeilen einer durchweg klar gelesenen Rechnung, vermerkt den
 * Beleg aber als ungeprueft uebernommen (`automatisch_uebernommen_am`) statt
 * als geprueft, und der Feldabgleich traegt `angesehen` falsch (ADR 0206).
 * Ob die Rechnung klar ist, prueft, wer so aufruft
 * (`uebernimmRechnungOhneKarte` in rechnung-ohne-karte.ts); hier gelten
 * dieselben Maengel wie bei jeder Bestaetigung.
 *
 * **Eine ohne Karte uebernommene Rechnung bestaetigt der Vermieter** mit
 * demselben Weg: seine Angaben ersetzen die Kostenzeilen der Uebernahme, und
 * der Beleg ist geprueft (ADR 0315, Punkt 2). Die neuen Zeilen entstehen vor
 * dem Entfernen der alten, damit ein Fehler dazwischen keine Rechnung ohne
 * Kostenzeilen zuruecklaesst, die als uebernommen gilt und in keiner Warnung
 * steht.
 */
export async function bestaetigeBeleg(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: BestaetigungEingang,
  /** Fuer die Spanne des Zahlungsjahrs (ADR 0253); nur Tests geben es vor. */
  laufendesJahr: number = laufendesJahrJetzt(),
  /** Ob ein Mensch die Angaben gesehen hat. ADR 0206, ADR 0315. */
  wie: 'angesehen' | 'ohne_blick' = 'angesehen',
  /** Nur fuer `uebernimmNeu` (ADR 0359): pruefen ohne zu schreiben, auch an einem bestaetigten Beleg. */
  weg: Bestaetigungsweg = {},
): Promise<Bestaetigung> {
  const { client, benutzerId } = angemeldet;
  const ohneBlick = wie === 'ohne_blick';

  // Die Lohnkosten der ganzen Rechnung zuerst auf die Positionen (#1193),
  // auch hier und nicht nur in `bestaetigeAusRumpf`: so kommt das Feld auf
  // jedem Weg an, auch bei der Rechnung ohne Datei. Ein zweites Mal aendert
  // es nichts, das Feld ist danach fort.
  const verteilt = mitLohnkostenDerRechnung(rumpf);
  if (!('positionen' in verteilt)) return verteilt;
  const eingang = verteilt;

  // Der Beleg gehoert dem Nutzer? Die Abfrage laeuft unter seinen
  // Zugriffsregeln: ein fremder Beleg ist von einem nicht vorhandenen nicht zu
  // unterscheiden.
  const beleg = await client.from('beleg')
    .select('id, objekt_id, datei_pfad, vom_nutzer_geprueft, geltende_art, bestaetigte_art, erklaerte_art, zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, automatisch_uebernommen_am')
    .eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  // Seit Migration 0019 darf ein Beleg ohne Objekt hereinkommen. Bestaetigen
  // laesst er sich so nicht: `kostenposition.objekt_id` ist `not null`, und
  // eine Kostenzeile ohne Haus faellt in keine Abrechnung. Die Datenbank haelt
  // dieselbe Bedingung als Check; hier steht sie mit einem Satz davor.
  //
  // Seit dem 2026-10-02 nimmt der Server das Objekt aus dem Rumpf an, wenn
  // der Beleg im Eingang liegt (Issue #578). Ein anderes Objekt als das am
  // Beleg wird abgewiesen: still umzuhaengen ist mehr, als die Festlegung
  // sagt, und ein Beleg, der woanders landet als erwartet, faellt niemandem
  // auf.
  const gewaehlt = gewaehltesObjekt(eingang);
  if (gewaehlt !== null && typeof gewaehlt !== 'string') return gewaehlt;
  const amBeleg = beleg.data.objekt_id;
  if (amBeleg === null && gewaehlt === null) {
    return absage('objekt_nicht_gefunden', 'dokument_im_eingang', {}, 'objekt_id');
  }
  if (amBeleg !== null && gewaehlt !== null && gewaehlt !== amBeleg) {
    return fehler(
      'zustand_unmoeglich',
      'Dieses Dokument gehört schon zu einem anderen Objekt als dem gewählten. Beim Bestätigen '
        + 'wird es nicht umgehängt.',
      'objekt_id',
    );
  }
  const zuordnen = amBeleg === null ? gewaehlt : null;
  if (zuordnen !== null) {
    const unbekannt = await pruefeObjekt(angemeldet, zuordnen);
    if (unbekannt !== null) return unbekannt;
  }
  const objektId = (amBeleg ?? zuordnen) as string;

  // Kostenzeilen nur aus einem Kostenbeleg, nach derselben Regel wie in der
  // Liste (`istKostenbeleg`, ADR 0040, 0078). Bis zum 2026-09-30 sperrte das
  // nur die Oberflaeche, indem sie solche Belege gar nicht anbot; seit ein
  // Vermieter eine Art bestaetigen kann, die keine Kosten traegt (ADR 0234),
  // sperrt es auch der Server.
  const geltend = istDokumentart(beleg.data.geltende_art) ? beleg.data.geltende_art : null;
  const stufe = istVorauswahl(beleg.data.erklaerte_art) ? beleg.data.erklaerte_art : null;
  // Ein Bescheid oder eine Rechnung ueber 0,00 Euro ist eine Unterlage: ohne
  // Kostenzeile, ohne Schluessel, ohne Zahlungsdatum (ADR 0260). Es zaehlt der
  // Betrag, den der Vermieter schickt, nicht der gelesene: hat er ihn
  // berichtigt, gilt seine Zahl.
  const unterlage = istNullbetragsunterlage(geltend, ganzeCent(eingang.bruttobetrag_cent), { geprueft: true });

  // Ohne Rechnungsdatum: ist das Blatt laut Lesung eine Aufstellung, ist es
  // keine Pflicht (ADR 0429). Nur dann wird die Lesung dafuer gelesen.
  const ohneDatum = eingang.rechnungsdatum == null || eingang.rechnungsdatum === '';
  const aufstellung = !unterlage && ohneDatum && await istAufstellungLautLesung(angemeldet, belegId);
  // Selbst gewaehlt oder vorgeschlagen (ADR 0495, Punkt 5): nur gefragt, wo
  // eine Position eine solche Kostenart ohne Antwort traegt.
  const erlassen = !unterlage && Array.isArray(eingang.positionen) && brauchtHerkunft(eingang.positionen)
    ? await rueckfrageErlassenFuer(client, belegId) : [];
  const gefunden = unterlage ? unterlagenmaengelMitKennung(eingang) : maengelMitKennung(eingang, aufstellung, erlassen);

  // Wann bezahlt wurde (ADR 0355): freiwillig, auch beim Abflussprinzip. Fehlt
  // ein Feld, bleibt das gespeicherte -- sonst loeschte das Bestaetigen das
  // Jahr oder den Monat, die der Haken in der Liste vorher gesetzt hat. Das
  // Objekt wird nur gelesen, wenn danach ein Jahr dasteht und Datum oder Monat
  // mit ihm zu vergleichen sind.
  const gespeichert = {
    zahlungsdatum: beleg.data.zahlungsdatum ?? null,
    bezahltImMonat: alsMonat(beleg.data.bezahlt_im_monat ?? null),
    bezahltImJahr: beleg.data.bezahlt_im_jahr ?? null,
  };
  const zahlungsfelder = {
    zahlungsdatum: eingang.zahlungsdatum, bezahlt_im_monat: eingang.bezahlt_im_monat, bezahlt_im_jahr: eingang.bezahlt_im_jahr,
  };
  const datumDanach = eingang.zahlungsdatum !== undefined ? eingang.zahlungsdatum : gespeichert.zahlungsdatum;
  const monatDanach = eingang.bezahlt_im_monat !== undefined ? eingang.bezahlt_im_monat : gespeichert.bezahltImMonat;
  const jahrDanach = eingang.bezahlt_im_jahr !== undefined ? eingang.bezahlt_im_jahr : gespeichert.bezahltImJahr;
  const beginn = (datumDanach != null || monatDanach != null) && jahrDanach != null
    ? await jahresbeginn(angemeldet, objektId)
    : KALENDERJAHR;
  if ('ok' in beginn) return beginn;
  const zahlung = neueZahlungsangabe(gespeichert, zahlungsfelder, beginn, laufendesJahr);
  // Die Form des Datums prueft `maengel()` schon; derselbe Satz steht nur einmal da.
  if (!zahlung.ok) {
    for (const m of zahlung.maengel) {
      if (gefunden.some((g) => g.satz === m)) continue;
      gefunden.push(freierMangel(
        m, m.startsWith('Der Monat') ? 'bezahlt_im_monat' : m.includes('Jahr der Zahlung') ? 'bezahlt_im_jahr' : 'zahlungsdatum',
      ));
    }
  }

  if (gefunden.length || !zahlung.ok) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden.map((m) => m.satz),
      maengel_mit_kennung: gefunden,
    };
  }

  // Was danach gelesen wird, haengt nicht voneinander ab: es startet hier
  // gemeinsam und wird an seiner Stelle erwartet, damit die Absagen in
  // derselben Reihenfolge kommen wie bisher (#1195). Bis zum 2026-10-16 lief
  // jede Abfrage erst, wenn die davor fertig war. `vorab` faengt eine
  // Ausnahme ab, solange niemand wartet; wer wartet, bekommt sie trotzdem.
  const vorab = <T>(arbeit: Promise<T>): Promise<T> => { arbeit.catch(() => undefined); return arbeit; };
  const vorherUebernommen = (beleg.data.automatisch_uebernommen_am ?? null) !== null;
  const alteZeilen = vorherUebernommen || weg.ersetzeReste
    ? vorab(Promise.resolve(client.from('kostenposition').select('id').eq('beleg_id', belegId)))
    : null;
  const lesungGelesen = vorab(Promise.resolve(geltend === 'hausgeldabrechnung' ? juengsteLesung(client, belegId) : null));
  // Ohne Kostenart (ADR 0495, Punkt 6) wird keine gesucht.
  const codes = unterlage ? [] : [...new Set(eingang.positionen.map((p) => p.kostenart_code).filter((c) => !!c))];
  const artenGelesen = vorab(Promise.resolve(codes.length > 0
    ? client.from('kostenart').select('id, code').is('benutzer_id', null).in('code', codes)
    : null));
  const anteileGeprueft = vorab(Promise.resolve(unterlage ? [] : anteilseinheitenPruefen(angemeldet, objektId, eingang.positionen)));
  const lohnGeprueft = vorab(Promise.resolve(messdienstlohnAmObjekt(angemeldet, objektId, geltend, eingang.lohnkosten_messdienst)));
  // Die gespeicherten Lohnkosten des Messdienstes (ADR 0403) nur, wo auch alte
  // Kostenzeilen ersetzt werden: sie weichen den neuen wie jene.
  const alteLohnzeilen = vorherUebernommen || weg.ersetzeReste
    ? vorab(Promise.resolve(client.from('messdienst_lohnkosten').select('id').eq('beleg_id', belegId)))
    : null;
  // Woher jeder Schluessel stammt (ADR 0254), unten bei `grundlagen`. Nicht
  // bei der Probe vor dem Neuuebernehmen: die schreibt nichts und braucht sie nicht.
  const schluesselVon = (p: PositionEingang): Umlageschluessel | null =>
    p.umlageschluessel == null || (p.umlageschluessel as string) === '' ? null : p.umlageschluessel;
  const mitSchluessel = !unterlage && eingang.positionen.some(
    (p) => schluesselZurAntwort(schluesselVon(p), antwortDerPosition(p, erlassen)) !== null,
  );
  const grundlagenGelesen = vorab(Promise.resolve(mitSchluessel && !weg.nurPruefen
    ? ladeVorlagengrundlagen(angemeldet, [objektId])
    : new Map()));

  if (artUngeklaert(geltend, stufe, beleg.data.bestaetigte_art !== null)) {
    return fehler(
      'falsche_art',
      `Dieses Dokument liegt unter „Betriebskostenabrechnung“, gelesen wurde aber eine ${dokumentartText(geltend!)}. `
        + 'Bestätigen Sie zuerst die Art.',
    );
  }
  if (!unterlage && !istKostenbeleg(geltend, stufe, beleg.data.bestaetigte_art !== null)) {
    const wie = geltend === null ? 'hat keine Art, die Kosten trägt'
      : `ist als ${dokumentartText(geltend)} ${beleg.data.bestaetigte_art !== null ? 'bestätigt' : 'eingeordnet'}`;
    return fehler(
      'falsche_art',
      `Aus diesem Dokument entsteht keine Kostenzeile: es ${wie}. `
        + 'Bestätigen Sie zuerst eine Art, die Kosten trägt.',
    );
  }
  if (beleg.data.vom_nutzer_geprueft && !weg.auchBestaetigt) {
    return absage('bereits_bestaetigt', 'schon_geprueft', { gegenstand: 'dokument' });
  }
  // Ohne Karte uebernommen (ADR 0315): ein Mensch ersetzt die Zeilen und
  // bestaetigt; eine zweite Uebernahme ohne Blick schreibt nichts.
  if (vorherUebernommen && ohneBlick) {
    return absage('bereits_bestaetigt', 'schon_uebernommen', { gegenstand: 'rechnung' });
  }
  if (ohneBlick && (zuordnen !== null || unterlage)) {
    return absage('zustand_unmoeglich', 'ohne_pruefung_nur_rechnung', {});
  }
  const alte = alteZeilen === null ? null : await alteZeilen;
  if (alte?.error) return fehler('serverfehler', `Positionen lesen: ${alte.error.message}`);
  const alteIds = (alte?.data ?? []).map((z) => String(z.id));

  // Die Hausgeldabrechnung: eine Kostenzeile mit dem Betrag des ganzen Hauses
  // statt des Anteils wird abgewiesen, mit beiden Zahlen (ADR 0242, Punkt 6).
  // Gemessen an der abgelegten Lesung; ohne Lesung oder ohne Spalte Gesamt
  // gibt es nichts zu vergleichen.
  if (geltend === 'hausgeldabrechnung') {
    const gelesen = await lesungGelesen;
    if (gelesen !== null && 'ok' in gelesen) return gelesen;
    const positionen = (gelesen?.gelesen as { positionen?: unknown } | null)?.positionen;
    const falsch = Array.isArray(positionen)
      ? gesamtStattAnteilMaengel(positionen as Parameters<typeof gesamtStattAnteilMaengel>[0],
        eingang.positionen.map((p) => p.betrag_cent))
      : [];
    if (falsch.length) {
      return {
        ...absage('angaben_unvollstaendig', 'hausgeld_ihr_anteil', {}),
        code: 'angaben_unvollstaendig',
        maengel: falsch,
      };
    }
  }

  // Kostenarten des Systemkatalogs. benutzer_id is null heisst: gehoert
  // niemandem. Eine Eigentumspruefung waere hier falsch.
  const nachCode = new Map<string, string>();
  const arten = await artenGelesen;
  if (arten !== null) {
    if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
    for (const a of arten.data) nachCode.set(a.code, a.id);
    const unbekannt = codes.filter((c) => !nachCode.has(c));
    if (unbekannt.length) {
      return {
        ...absage('kostenart_unbekannt', 'kostenart_unbekannt', { kostenart: unbekannt.join(', ') }),
        code: 'kostenart_unbekannt',
        maengel: unbekannt.map((c) => `Der Katalog kennt den Code ${c} nicht.`),
      };
    }
  }

  // Die Einheiten der Anteile einer Direktzuordnung gehoeren zum Objekt der
  // Rechnung und sind keine Garage (ADR 0357, ADR 0346). Gelesen unter den
  // Zugriffsregeln: eine fremde Einheit ist von einer anderen des eigenen
  // Bestands nicht zu unterscheiden, und beide weist dieselbe Absage ab.
  if (!unterlage) {
    const anteilsmaengelAmObjekt = await anteileGeprueft;
    if (!Array.isArray(anteilsmaengelAmObjekt)) return anteilsmaengelAmObjekt;
    if (anteilsmaengelAmObjekt.length > 0) {
      return {
        ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
        code: 'angaben_unvollstaendig',
        maengel: anteilsmaengelAmObjekt.map((m) => m.satz),
        maengel_mit_kennung: anteilsmaengelAmObjekt,
      };
    }
  }

  // Die Lohnkosten des Messdienstes (ADR 0403): an einer Messdienstabrechnung
  // und je an einer Wohnung ihres Objekts.
  const lohnAmObjekt = await lohnGeprueft;
  if (!Array.isArray(lohnAmObjekt)) return lohnAmObjekt;
  if (lohnAmObjekt.length > 0) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: lohnAmObjekt.map((m) => m.satz),
      maengel_mit_kennung: lohnAmObjekt,
    };
  }
  const alteLohn = alteLohnzeilen === null ? null : await alteLohnzeilen;
  if (alteLohn?.error) return fehler('serverfehler', `Lohnkosten des Messdienstes lesen: ${alteLohn.error.message}`);
  const alteLohnIds = (alteLohn?.data ?? []).map((z) => String(z.id));

  // Die Probe vor dem Neuuebernehmen (ADR 0359, Punkt 1.1): bis hierher ist
  // alles geprueft, was eine Uebernahme abwiese, und nichts geschrieben.
  if (weg.nurPruefen) return { ok: true, beleg_id: belegId, positionen: 0, doppelverdacht: [], zeilenluecke: null };

  // Jetzt erst zuordnen, nach allen Pruefungen, die nichts schreiben. Dieselbe
  // Regel wie `belegZuordnen`: die Datei zieht mit (ADR 0065). Scheitert
  // danach ein Schritt, bleibt die Zuordnung stehen -- sie ist eine
  // Entscheidung des Vermieters fuer sich und gilt auch ohne die Zahlen.
  if (zuordnen !== null) {
    const umgezogen = await setzeObjekt(angemeldet, belegId, beleg.data.datei_pfad, zuordnen);
    if (umgezogen !== null) return umgezogen;
    await halteObjektwahlFest(angemeldet, belegId, zuordnen, gemeldetVorbelegt(eingang));
  }

  const kopf = {
    lieferant: eingang.lieferant ?? null,
    rechnungsnummer: eingang.rechnungsnummer ?? null,
    rechnungsdatum: eingang.rechnungsdatum ?? null,
    zahlungsdatum: zahlung.zahlungsdatum,
    bezahlt_im_jahr: zahlung.bezahltImJahr,
    // Der Monat nur, wenn er sich aendert: im Rumpf, oder weil ein
    // widersprechendes Jahr ihn ersetzt (ADR 0355, `neueZahlungsangabe`).
    ...(eingang.bezahlt_im_monat !== undefined || zahlung.bezahltImMonat !== gespeichert.bezahltImMonat
      ? { bezahlt_im_monat: monatAlsSpalte(zahlung.bezahltImMonat) } : {}),
    bruttobetrag_cent: eingang.bruttobetrag_cent,
    nettobetrag_cent: eingang.nettobetrag_cent ?? null,
    // Die Notiz nur, wenn sie mitkommt; fehlt sie, bleibt die gespeicherte.
    // Bis ADR 0359 kam sie mit und wurde nicht geschrieben.
    ...(eingang.notiz !== undefined ? { notiz: eingang.notiz } : {}),
    // Ohne Blick bleibt der Haken falsch und behaelt seine Bedeutung; der
    // Vermerk sagt, dass ohne Menschen uebernommen ist (ADR 0206, Punkt 1).
    // Mit dem Haken endet ein Entwurf, auch der, den das Neuuebernehmen als
    // Sicherung abgelegt hat (ADR 0359); die Datenbank leert ihn ohnehin
    // (Migration 0079), hier steht es ausdruecklich.
    ...(ohneBlick
      ? { automatisch_uebernommen_am: new Date().toISOString() }
      : { vom_nutzer_geprueft: true, entwurf: null, entwurf_geaendert_am: null }),
  };

  // Die Unterlage ueber 0,00 Euro: geprueft, ohne Kostenzeile. Sie erscheint
  // in keiner Abrechnung, und weil sie geprueft ist, haelt sie auch keine an.
  if (unterlage) {
    // Eine ohne Karte uebernommene Rechnung, die der Vermieter auf 0,00 Euro
    // berichtigt: ihre Kostenzeilen fallen weg (ADR 0315, ADR 0260).
    if (alteIds.length > 0) {
      const weg = await client.from('kostenposition').delete().in('id', alteIds);
      if (weg.error) return fehler('serverfehler', `Positionen der Übernahme entfernen: ${weg.error.message}`);
    }
    const gesetzt = await client.from('beleg').update(kopf).eq('id', belegId);
    if (gesetzt.error) return fehler('serverfehler', `Dokument auf geprüft setzen: ${gesetzt.error.message}`);
    // Ohne Positionen: einer Unterlage wurde keine Vorbelegung angeboten
    // (ADR 0261, Punkt 7), also gibt es keine, an der zu messen waere.
    await halteAbgleichFest(angemeldet, belegId, eingang, false);
    return {
      ok: true, beleg_id: belegId, positionen: 0, doppelverdacht: [], zeilenluecke: null,
      ...(zuordnen !== null ? { objekt_zugeordnet: zuordnen } : {}),
    };
  }

  // Woher jeder Schluessel stammt (ADR 0254). Gelesen nur, wenn einer
  // mitkommt; ohne Schluessel gibt es keine Herkunft. Scheitert das Lesen,
  // wird nichts geschrieben: ein Schluessel aus der alten Abrechnung, der als
  // gewaehlt gespeichert waere, ginge ohne Durchsicht in die Abrechnung.
  // Ein leerer Schluessel heisst "keiner", wie in `maengel()`; er erreicht die
  // Enum-Spalte nie (sonst ein Serverfehler statt einer Zeile ohne Schluessel).
  const grundlagen = await grundlagenGelesen;
  if (!(grundlagen instanceof Map)) return grundlagen;
  const grundlage = grundlagen.get(objektId);

  const zeilen = eingang.positionen.map((p, i) => {
    const vorgabe = weg.zeilen?.[i];
    // „Nicht umlagefaehig“ ist der Schluessel `nicht_umlagefaehig`, auch wenn
    // keiner mitkam (ADR 0317, Punkt 4); einen Widerspruch hat `maengel()`
    // schon abgewiesen. Fehlt die Antwort, setzt sie der Server, wo ADR 0495
    // es sagt: bei `nicht_umlagefaehig` und bei selbst gewaehlter Wartung.
    const antwort = antwortDerPosition(p, erlassen);
    const schluessel = schluesselZurAntwort(schluesselVon(p), antwort);
    // Eine Einheit, oder Anteile an mehreren (ADR 0357, `direktzuordnungAus`).
    const direkt = schluessel === 'direktzuordnung' ? direktzuordnungAus(p) : null;
    const einheitId = direkt?.einheitId ?? null;
    const vorlage = grundlage === undefined || schluessel === null || !p.kostenart_code ? undefined
      : schluesselvorlage(p.kostenart_code, grundlage, Number(p.leistungszeitraum_von.slice(0, 4)));
    return {
      benutzer_id: benutzerId,
      beleg_id: belegId,
      objekt_id: objektId,
      // Leer nur neben `nicht_umlagefaehig` (ADR 0495, Punkt 6; Migration 0160).
      kostenart_id: p.kostenart_code ? nachCode.get(p.kostenart_code)! : null,
      betrag_cent: p.betrag_cent,
      leistungszeitraum_von: p.leistungszeitraum_von,
      leistungszeitraum_bis: p.leistungszeitraum_bis,
      umlageschluessel: schluessel,
      einheit_id: einheitId,
      // Herausgenommene Einheiten nur bei einem Schluessel nach Groesse, was
      // gezaehlt wird nur neben Anteilen (ADR 0510, Migration 0161).
      ohne_einheiten: schluessel !== null && MIT_AUSNAHME.has(schluessel) ? ausnahmenAus(p) : [],
      // Nicht neben Anteilen aus der eigenen Abrechnung: das sind Betraege,
      // keine Anzahl, und das Dokument nennt dort den Prozentsatz (#1768).
      anteile_bezeichnung: (direkt?.anteile.length ?? 0) > 0 && herkunftDerAnteile(
        direkt!.anteile.map((a) => ({ einheitId: a.einheit_id, anteil: a.anteil })),
        grundlage === undefined ? null : anteilsvorlage(p.kostenart_code, grundlage),
      ).herkunft !== 'abrechnung' ? anzahlbezeichnungAus(p) : null,
      schluessel_herkunft: herkunftDesSchluessels({
        schluessel, einheitId, anteile: (direkt?.anteile ?? []).map((a) => ({ einheitId: a.einheit_id, anteil: a.anteil })),
      }, vorlage),
      klaerung_antwort: antwort,
      // Was der Vermieter an Lohnkosten bestaetigt (ADR 0379); fehlt das Feld: keine.
      lohnkosten_cent: p.lohnkosten_cent ?? null,
      // Beim Neuuebernehmen (ADR 0359): die Kennung, und an einer
      // unveraenderten Zeile ihre Vermerke.
      ...(vorgabe ? { id: vorgabe.id, ...(vorgabe.vermerke ?? {}) } : {}),
    };
  });

  const angelegt = await client.from('kostenposition').insert(zeilen).select('id');
  if (angelegt.error) {
    return fehler('serverfehler', `Positionen anlegen: ${angelegt.error.message}`);
  }

  /** Die Lohnkosten des Messdienstes, die dieser Aufruf angelegt hat (ADR 0403). */
  let neueLohnIds: string[] = [];

  /** Raeumt weg, was dieser Aufruf angelegt hat. Die Anteile fallen ueber die Kaskade mit. */
  async function zuruecknehmen(): Promise<void> {
    const ids = angelegt.data!.map((z) => z.id);
    await client.from('kostenposition_einheit').delete().in('kostenposition_id', ids);
    await client.from('kostenposition').delete().in('id', ids);
    if (neueLohnIds.length > 0) await client.from('messdienst_lohnkosten').delete().in('id', neueLohnIds);
  }

  // Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357), mit
  // ihrer Herkunft: dieselben Zahlen wie die Vorbelegung aus der eigenen
  // Abrechnung heissen `abrechnung`, alles andere `hand` (Migration 0127).
  // Danach richtet sich, wie das Dokument an den Mieter den Anteil nennt.
  const anteilZeilen = eingang.positionen.flatMap((p, i) => {
    const anteile = zeilen[i].umlageschluessel === 'direktzuordnung' ? direktzuordnungAus(p).anteile : [];
    if (anteile.length === 0) return [];
    const vorlage = grundlage === undefined ? null : anteilsvorlage(p.kostenart_code, grundlage);
    const { herkunft } = herkunftDerAnteile(anteile.map((a) => ({ einheitId: a.einheit_id, anteil: a.anteil })), vorlage);
    return anteile.map((a) => ({
      benutzer_id: benutzerId,
      kostenposition_id: angelegt.data![i].id,
      einheit_id: a.einheit_id,
      anteil: a.anteil,
      herkunft,
    }));
  });
  if (anteilZeilen.length) {
    const geschrieben = await client.from('kostenposition_anteil').insert(anteilZeilen);
    if (geschrieben.error) {
      await zuruecknehmen();
      return fehler('serverfehler', `Anteile je Einheit: ${geschrieben.error.message}`);
    }
  }

  const jeEinheit = eingang.positionen.flatMap((p, i) =>
    (p.umlageschluessel === 'externe_abrechnung' ? p.betraege_je_einheit ?? [] : []).map((e) => ({
      benutzer_id: benutzerId,
      kostenposition_id: angelegt.data![i].id,
      einheit_id: e.einheit_id,
      betrag_cent: e.betrag_cent,
      nutzung_von: e.nutzung_von ?? null,
      nutzung_bis: e.nutzung_bis ?? null,
    })),
  );

  if (jeEinheit.length) {
    const geschrieben = await client.from('kostenposition_einheit').insert(jeEinheit);
    if (geschrieben.error) {
      await zuruecknehmen();
      return fehler('serverfehler', `Beträge je Einheit: ${geschrieben.error.message}`);
    }
  }

  // Die Lohnkosten, die der Messdienst je Wohnung druckt (ADR 0403), wie
  // bestaetigt und in der Folge der Liste. Ohne das Feld keine; die alten
  // weichen unten mit den alten Kostenzeilen.
  const lohnZeilen = geltend === 'messdienstabrechnung' && Array.isArray(eingang.lohnkosten_messdienst)
    ? messdienstlohnZumSpeichern(eingang.lohnkosten_messdienst).map((e, reihe) => ({
      benutzer_id: benutzerId,
      beleg_id: belegId,
      reihe,
      ...e,
    }))
    : [];
  if (lohnZeilen.length) {
    const geschrieben = await client.from('messdienst_lohnkosten').insert(lohnZeilen).select('id');
    if (geschrieben.error) {
      await zuruecknehmen();
      return fehler('serverfehler', `Lohnkosten des Messdienstes: ${geschrieben.error.message}`);
    }
    neueLohnIds = (geschrieben.data ?? []).map((z) => String(z.id));
  }

  // Die Zeilen der Uebernahme ohne Karte weichen denen des Vermieters, erst
  // jetzt, da die neuen stehen (ADR 0315, Punkt 2). Scheitert es, bleibt der
  // Beleg wie vorher.
  if (alteIds.length > 0) {
    const weg = await client.from('kostenposition').delete().in('id', alteIds);
    if (weg.error) {
      await zuruecknehmen();
      return fehler('serverfehler', `Positionen der Übernahme entfernen: ${weg.error.message}`);
    }
  }
  // Ebenso die alten Lohnkosten des Messdienstes (ADR 0403), wie die alten
  // Kostenzeilen erst, wenn die neuen stehen.
  if (alteLohnIds.length > 0) {
    const weg = await client.from('messdienst_lohnkosten').delete().in('id', alteLohnIds);
    if (weg.error) {
      await zuruecknehmen();
      return fehler('serverfehler', `Lohnkosten des Messdienstes entfernen: ${weg.error.message}`);
    }
  }

  // Nur, wenn niemand inzwischen uebernommen oder bestaetigt hat: zwei
  // gleichzeitige Anfragen ergaeben sonst doppelte Kostenzeilen. Ohne Blick
  // seit ADR 0315, mit Blick seit ADR 0359 (Nachbesserung 1): die Anfrage,
  // die verliert, raeumt ihre Zeilen weg und sagt es.
  const gesetzt = ohneBlick
    ? await client.from('beleg').update(kopf).eq('id', belegId)
      .eq('vom_nutzer_geprueft', false).is('automatisch_uebernommen_am', null).select('id')
    : await client.from('beleg').update(kopf).eq('id', belegId).eq('vom_nutzer_geprueft', false).select('id');

  if (gesetzt.error) {
    await zuruecknehmen();
    return fehler('serverfehler', `Dokument auf geprüft setzen: ${gesetzt.error.message}`);
  }
  if ((gesetzt.data ?? []).length === 0) {
    await zuruecknehmen();
    return absage('bereits_bestaetigt', 'schon_uebernommen', { gegenstand: 'rechnung' });
  }

  // Was jetzt kommt, haelt nichts auf, und keines braucht das andere: es
  // laeuft gleichzeitig (#1195). Bis zum 2026-10-16 nacheinander, rund die
  // Haelfte der Runden einer Bestaetigung, und die Antwort wartete darauf.
  //
  // - Der Abgleich der Felder (ADR 0173).
  // - Die Anteile merkt sich das Objekt je Kostenart (ADR 0357, Punkt 4), nur
  //   wenn ein Mensch sie gesehen hat. Fehlt die Vorbelegung beim naechsten
  //   Mal, traegt der Vermieter sie ein.
  // - Die Nummer des Messdienstes an der Wohnung (ADR 0340, Punkt 2), aus der
  //   Bezeichnung jeder Zeile und dem bestaetigten Lieferanten. Faellt das
  //   Schreiben aus, ist der Beleg trotzdem bestaetigt, und die naechste
  //   Abrechnung setzt sie.
  // - Der zweite Pruefwert (ADR 0319, Punkt 6, mit den Folgen vom
  //   2026-10-07): die Zeilen, die im umlegbaren Abschnitt stehen, gleich
  //   welcher Schluessel, gegen dessen Zwischensumme laut Lesung.
  // - Doppelverdacht, Zeilenluecke und der Hinweis zu den Lohnkosten, die
  //   Hinweise der Antwort. Faellt eine Abfrage aus, ist der Beleg trotzdem
  //   bestaetigt und die Liste leer -- ein Hinweis, den es nicht gibt, ist
  //   kein Grund, die Arbeit abzubrechen.
  const messdienst = geltend === 'messdienstabrechnung' && typeof eingang.lieferant === 'string'
    ? eingang.positionen.filter((p) => p.umlageschluessel === 'externe_abrechnung') : null;
  const [, , , zwischensumme, doppelverdacht, zeilenluecke, lohnhinweis] = await Promise.all([
    halteAbgleichFest(angemeldet, belegId, eingang, true, !ohneBlick),
    ohneBlick ? null : merkeAnteile(angemeldet, objektId, eingang.positionen, zeilen, grundlage),
    messdienst === null ? null : (() => {
      const enden = messdienst.map((p) => p.leistungszeitraum_bis).filter((t): t is string => typeof t === 'string' && istTag(t));
      return schreibeMessdienstnummern(angemeldet, {
        belegId,
        firma: eingang.lieferant as string,
        standBis: enden.length > 0 ? enden.reduce((x, y) => (y > x ? y : x)) : null,
        zeilen: messdienst.flatMap((p) => p.betraege_je_einheit ?? []),
      });
    })(),
    zwischensummenpruefungFuer(
      angemeldet,
      belegId,
      zeilen.map((z, i) => ({
        betragCent: z.betrag_cent, kostenartCode: eingang.positionen[i].kostenart_code,
        betragGelesenCent: ganzeCent(eingang.positionen[i].betrag_gelesen_cent),
      })),
      ganzeCent(eingang.bruttobetrag_cent),
    ),
    sucheDoppel(angemeldet, belegId, objektId, eingang, geltend),
    /* Gegen die **bestaetigten** Werte gerechnet und nicht gegen den Vorschlag
       des Modells -- dieselbe Linie wie die Gegenrechnung in `maengel()`
       darueber. Der Mangel dort faengt die eine Richtung, dieser Hinweis die
       andere. → Issue #137 */
    zeilenlueckeMitNetto(angemeldet, belegId, eingang),
    lohnkostenhinweisMitNetto(angemeldet, belegId, eingang),
  ]);

  return {
    ok: true,
    beleg_id: belegId,
    positionen: zeilen.length,
    doppelverdacht,
    zeilenluecke,
    ...(zwischensumme !== null ? { zwischensummenpruefung: zwischensumme } : {}),
    ...(zuordnen !== null ? { objekt_zugeordnet: zuordnen } : {}),
    ...lohnhinweis,
  };
}

/**
 * Der Hinweis, wenn die Lohnkosten der Umsatzsteuer gleichen (#1193), oder
 * nichts. Rein. Der Nettobetrag ist der bestaetigte, sonst `nettoGelesen`.
 */
export function lohnkostenhinweis(
  eingang: BestaetigungEingang,
  nettoGelesen: number | null = null,
): { lohnkosten_hinweis?: Mangel } {
  const lohn = Array.isArray(eingang.positionen) ? lohnkostenDerPositionen(eingang.positionen) : null;
  const netto = ganzeCent(eingang.nettobetrag_cent) ?? nettoGelesen;
  if (!lohnkostenWieUmsatzsteuer(lohn, ganzeCent(eingang.bruttobetrag_cent), netto)) return {};
  return {
    lohnkosten_hinweis: mangel('lohnkosten_wie_umsatzsteuer', { lohnkosten: `${centZuEuro(lohn as number)} €` }, 'lohnkosten_rechnung_cent'),
  };
}

/**
 * Derselbe Hinweis, mit dem Nettobetrag der Lesung, wenn keiner bestaetigt
 * ist. Die Maske schickt keinen (#1297); bis zum 2026-10-21 kam der Hinweis
 * deshalb nie. Gelesen wird nur, wenn es Lohnkosten gibt und der Nettobetrag
 * fehlt.
 */
export async function lohnkostenhinweisMitNetto(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: BestaetigungEingang,
): Promise<{ lohnkosten_hinweis?: Mangel }> {
  const lohn = Array.isArray(eingang.positionen) ? lohnkostenDerPositionen(eingang.positionen) : null;
  if (lohn === null || lohn <= 0 || ganzeCent(eingang.nettobetrag_cent) !== null) return lohnkostenhinweis(eingang);
  return lohnkostenhinweis(eingang, await nettoDerLesung(angemeldet, belegId));
}

/**
 * Ob die Einheiten der Anteile zum Objekt gehoeren und keine Garage sind
 * (ADR 0357, ADR 0346). Eine Abfrage fuer alle Positionen; ohne Anteile
 * keine.
 */
async function anteilseinheitenPruefen(
  angemeldet: Angemeldet,
  objektId: string,
  positionen: readonly PositionEingang[],
): Promise<Mangel[] | Fehler> {
  const je = positionen.map((p) => (p.umlageschluessel === 'direktzuordnung' && Array.isArray(p.anteile_je_einheit)
    ? p.anteile_je_einheit.map((a) => a.einheit_id) : []));
  // Die herausgenommenen Einheiten (ADR 0510) gegen dasselbe Objekt.
  const ohne = positionen.map((p) => (MIT_AUSNAHME.has(String(p.umlageschluessel)) ? ausnahmenAus(p) : []));
  if (ohne.some((ids) => ids.length > 0)) {
    const ausnahmen = await ausnahmeeinheitenPruefen(angemeldet, objektId, ohne);
    if (!Array.isArray(ausnahmen)) return ausnahmen;
    if (ausnahmen.length > 0) return ausnahmen;
  }
  const alle = [...new Set(je.flat())];
  if (alle.length === 0) return [];
  // Eine Kennung, die keine ist, waere ein Datenbankfehler statt einer Absage.
  const kennung = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const gueltig = alle.filter((id) => kennung.test(id));
  const gefunden = gueltig.length === 0 ? { data: [], error: null }
    : await angemeldet.client.from('einheit').select('id, nutzungsart').eq('objekt_id', objektId).in('id', gueltig);
  if (gefunden.error) return fehler('serverfehler', `Einheiten lesen: ${gefunden.error.message}`);
  const amObjekt = new Map((gefunden.data as { id: string; nutzungsart: string | null }[]).map((e) => [e.id, e]));
  const maengel: Mangel[] = [];
  je.forEach((ids, i) => {
    const position = i + 1;
    const feld = `position.${position}.anteile_je_einheit`;
    if (ids.some((id) => !amObjekt.has(id))) maengel.push(mangel('anteil_einheit_fremd', { position }, feld));
    else if (ids.some((id) => istGarage(amObjekt.get(id)!))) maengel.push(mangel('anteil_an_garage', { position }, feld));
  });
  return maengel;
}

/**
 * Ob die herausgenommenen Einheiten zum Objekt gehoeren und mindestens eine
 * Einheit uebrig bleibt, die die Kosten traegt (ADR 0510). Garagen zaehlen bei
 * keiner Verteilung (ADR 0346) und bleiben deshalb nicht als Traeger uebrig.
 */
async function ausnahmeeinheitenPruefen(
  angemeldet: Angemeldet,
  objektId: string,
  je: readonly string[][],
): Promise<Mangel[] | Fehler> {
  const gefunden = await angemeldet.client.from('einheit').select('id, nutzungsart').eq('objekt_id', objektId);
  if (gefunden.error) return fehler('serverfehler', `Einheiten lesen: ${gefunden.error.message}`);
  const einheiten = gefunden.data as { id: string; nutzungsart: string | null }[];
  const amObjekt = new Set(einheiten.map((e) => e.id));
  const traeger = einheiten.filter((e) => !istGarage(e)).map((e) => e.id);
  const maengel: Mangel[] = [];
  je.forEach((ids, i) => {
    if (ids.length === 0) return;
    const position = i + 1;
    const feld = `position.${position}.ohne_einheiten`;
    if (ids.some((id) => !amObjekt.has(id))) maengel.push(mangel('ohne_einheit_fremd', { position }, feld));
    else if (traeger.every((id) => ids.includes(id))) maengel.push(mangel('ohne_einheiten_alle', { position }, feld));
  });
  return maengel;
}

/**
 * Merkt die Anteile je Objekt, Kostenart und Einheit (ADR 0357, Punkt 4):
 * je Kostenart, an der eine Position mit Anteilen steht, ersetzen ihre
 * Anteile die gemerkten. Woher sie stammen, bestimmt der Server
 * (`herkunftDerAnteile`): dieselben Zahlen wie die Vorbelegung aus der
 * eigenen Abrechnung heissen `abrechnung`, mit Blatt und Zeitraum, alles
 * andere `hand`.
 *
 * Nur Positionen, die Anteile mitschicken. Eine Direktzuordnung an eine
 * Einheit (`einheit_id` allein) merkt nichts: sie ist meist die Reparatur in
 * einer Einheit, und die naechste Rechnung derselben Kostenart trifft eine
 * andere. Haelt nichts auf; ein Fehler geht auf die Serverkonsole.
 */
async function merkeAnteile(
  angemeldet: Angemeldet,
  objektId: string,
  positionen: readonly PositionEingang[],
  zeilen: ReadonlyArray<{ kostenart_id?: string | null; umlageschluessel?: Umlageschluessel | null }>,
  grundlage: Vorlagengrundlage | undefined,
): Promise<void> {
  const jeArt = new Map<string, { code: string; anteile: AnteilJeEinheit[] }>();
  positionen.forEach((p, i) => {
    const artId = zeilen[i].kostenart_id ?? null;
    if (zeilen[i].umlageschluessel !== 'direktzuordnung' || artId === null) return;
    if (!Array.isArray(p.anteile_je_einheit) || p.anteile_je_einheit.length === 0) return;
    jeArt.set(artId, { code: p.kostenart_code, anteile: p.anteile_je_einheit });
  });
  if (jeArt.size === 0) return;
  try {
    const { client, benutzerId } = angemeldet;
    for (const [kostenartId, { code, anteile }] of jeArt) {
      const vorlage = grundlage === undefined ? null : anteilsvorlage(code, grundlage);
      const herkunft = herkunftDerAnteile(anteile.map((a) => ({ einheitId: a.einheit_id, anteil: a.anteil })), vorlage);
      const weg = await client.from('umlagepraxis_anteil').delete().eq('objekt_id', objektId).eq('kostenart_id', kostenartId);
      if (weg.error) throw new Error(weg.error.message);
      const neu = await client.from('umlagepraxis_anteil').insert(anteile.map((a) => ({
        benutzer_id: benutzerId,
        objekt_id: objektId,
        kostenart_id: kostenartId,
        einheit_id: a.einheit_id,
        anteil: a.anteil,
        herkunft: herkunft.herkunft,
        quelle_beleg_id: herkunft.quelleBelegId,
        zeitraum_von: herkunft.zeitraumVon,
        zeitraum_bis: herkunft.zeitraumBis,
      })));
      if (neu.error) throw new Error(neu.error.message);
    }
  } catch (ausnahme) {
    console.error('Anteile merken:', ausnahme instanceof Error ? ausnahme.message : ausnahme);
  }
}

/**
 * Die bestaetigten Zeilen des umlegbaren Abschnitts gegen dessen
 * Zwischensumme laut juengster Lesung, ADR 0319. Welche bestaetigte Zeile in
 * welchem Abschnitt steht, ordnet `ordneNachBetrag` zu; bleibt eine ohne
 * gelesene Zeile, ist das nicht sicher, und es gibt keinen Wert.
 *
 * Null auch, wenn die Lesung keine Zwischensumme kennt -- der Normalfall --,
 * und wenn sie nicht zu lesen ist: ein Hinweis, den es nicht gibt, ist kein
 * Grund, die Bestaetigung scheitern zu lassen. Sie ist zu diesem Zeitpunkt
 * geschrieben.
 */
async function zwischensummenpruefungFuer(
  angemeldet: Angemeldet,
  belegId: string,
  zeilen: readonly Bestaetigte[],
  bruttobetragCent: number | null,
): Promise<Summenpruefung | null> {
  try {
    const lesung = await juengsteLesung(angemeldet.client, belegId);
    if (lesung === null || 'ok' in lesung) return null;
    return zwischensummenpruefungAus(lesung.vorschlag as GepruefterBeleg | null, zeilen, bruttobetragCent);
  } catch (ausnahme) {
    console.error('Zwischensumme prüfen:', ausnahme);
    return null;
  }
}

/** Eine bestaetigte Zeile, wie sie gegen die Zwischensumme geht. */
type Bestaetigte = { betragCent: number; kostenartCode: string; betragGelesenCent?: number | null };

/**
 * Der Pruefwert gegen die Zwischensumme, aus Lesung und bestaetigten Zeilen.
 * Rein. ADR 0319, Punkt 6; seit ADR 0358 auch auf einem Blatt mit
 * Netto-Zeilen.
 *
 * Hat die Vorbelegung die Zeilen auf den Rechnungsbetrag gebracht
 * (`nettoAufRechnungsbetrag`), steht die Zwischensumme des Blattes netto und
 * die bestaetigten Zeilen brutto. Dann wird jede bestaetigte Zeile der
 * gelesenen zugeordnet, ueber den gelesenen Betrag, den sie mitbringt
 * (`betrag_gelesen_cent`), oder sonst ueber den gebrachten, den der Server
 * nach derselben Regel noch einmal bildet; gezaehlt wird der gelesene. So
 * entfaellt die Pruefung nicht still, nur weil die Betraege umgerechnet sind.
 */
export function zwischensummenpruefungAus(
  g: GepruefterBeleg | null,
  zeilen: readonly Bestaetigte[],
  bruttobetragCent: number | null,
): Summenpruefung | null {
  if (!g || g.form !== 'rechnung' || !Array.isArray(g.positionen)) return null;
  const angaben = g.positionen.map((p) => p.abschnitt ?? null);
  const soll = zwischensummeDerUmlegbaren(angaben, g.zwischensummen ?? []);
  if (soll === null) return null;
  const umlegbar = imUmlegbarenAbschnitt(angaben);
  const gelesen = g.positionen.map((p) => p.betragCent);
  const gebracht = nettoAufRechnungsbetrag(g, { bruttobetrag_cent: bruttobetragCent });
  const ueberGelesen = gebracht === null || zeilen.every((z) => z.betragGelesenCent != null);
  const stelle = gebracht === null
    ? ordneNachBetrag(gelesen, zeilen.map((z) => z.betragCent))
    : ueberGelesen
      ? ordneNachBetrag(gelesen, zeilen.map((z) => z.betragGelesenCent ?? null))
      : ordneNachBetrag(gebracht, zeilen.map((z) => z.betragCent));
  if (stelle.some((i) => i === null)) return null;
  return summenpruefung(
    zeilen
      .map((z, i) => ({
        betragCent: gebracht === null ? z.betragCent : gelesen[stelle[i]!],
        kostenartCode: z.kostenartCode,
        imUmlegbarenAbschnitt: umlegbar[stelle[i]!],
      }))
      .filter((z) => z.imUmlegbarenAbschnitt),
    soll,
  );
}

/**
 * Die Zeilenluecke der bestaetigten Werte, und ob die Zeilen genau den Betrag
 * ohne Umsatzsteuer ergeben (ADR 0358, Punkt 7). Die Lesung wird nur gelesen,
 * wenn es eine Luecke gibt; der Normalfall kostet keine Abfrage.
 *
 * Ein getippter Betrag wird nicht umgerechnet, nur benannt. Faellt die Abfrage
 * aus, bleibt es die Luecke ohne Art, wie bisher.
 */
async function zeilenlueckeMitNetto(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: BestaetigungEingang,
): Promise<Zeilenluecke | null> {
  const betraege = eingang.positionen.map((p) => ganzeCent(p.betrag_cent));
  const brutto = ganzeCent(eingang.bruttobetrag_cent);
  const luecke = zeilenluecke(betraege, brutto);
  if (luecke === null) return null;
  const netto = await nettoDerLesung(angemeldet, belegId);
  return netto === null ? luecke : zeilenluecke(betraege, brutto, netto);
}

/**
 * Der Nettobetrag der juengsten Lesung einer Rechnung (`nettobetragDerLesung`),
 * oder null. Scheitert das Lesen, auch null: daran haengt nur ein Hinweis.
 */
/** Ob die juengste Lesung das Blatt als Aufstellung mehrerer Rechnungen fuehrt (ADR 0363, Punkt 1). */
async function istAufstellungLautLesung(angemeldet: Angemeldet, belegId: string): Promise<boolean> {
  try {
    const lesung = await juengsteLesung(angemeldet.client, belegId);
    if (lesung === null || 'ok' in lesung) return false;
    return aufstellungDerLesung(lesung.vorschlag);
  } catch (ausnahme) {
    console.error('Aufstellung der Lesung:', ausnahme);
    return false;
  }
}

async function nettoDerLesung(angemeldet: Angemeldet, belegId: string): Promise<number | null> {
  try {
    const lesung = await juengsteLesung(angemeldet.client, belegId);
    if (lesung === null || 'ok' in lesung) return null;
    const g = lesung.vorschlag as GepruefterBeleg | null;
    if (!g || g.form !== 'rechnung') return null;
    const steuer = (lesung.gelesen as { steueraufteilung?: unknown } | null)?.steueraufteilung;
    const umsatzsteuer = (Array.isArray(steuer) ? steuer as RohSteuerzeile[] : [])
      .filter((z) => z?.art === 'umsatzsteuer')
      .map((z) => betragVomBlattZuCent(z.steuerbetrag));
    return nettobetragDerLesung(g.nettobetragCent, g.bruttobetragCent, umsatzsteuer);
  } catch (ausnahme) {
    console.error('Nettobetrag der Lesung:', ausnahme);
    return null;
  }
}

/**
 * Mit der Freigabe einer Abrechnung: die ohne Karte uebernommenen Rechnungen,
 * deren Kostenzeilen in sie eingehen, gelten als geprueft (ADR 0315, Punkt 3;
 * ADR 0306, Punkt 4). Gibt die Kennungen zurueck, die diese Anfrage
 * umgestellt hat.
 *
 * Wie `bestaetigeVertrag` (ADR 0206, Punkt 6): erst der Haken, nur wo er noch
 * fehlt und die Uebernahme ohne Karte noch steht, dann je umgestellter
 * Rechnung ein zweiter Feldabgleich mit `angesehen` wahr. Eingegeben ist darin,
 * was jetzt am Beleg steht, auch eine Berichtigung einer einzelnen Zeile
 * dazwischen. So bekommt gerade die klar gelesene Rechnung ein menschliches
 * Urteil, an dem sich `SCHWELLE_KLAR` messen laesst.
 *
 * Wirft nie und schreibt keinen Fehler in die Antwort: die Freigabe ist zu
 * diesem Zeitpunkt geschehen. Scheitert der Haken, bleibt die Rechnung
 * ungeprueft und steht in der naechsten Abrechnung wieder als ohne Karte
 * uebernommen da.
 */
export async function vermerkeMitFreigabe(angemeldet: Angemeldet, belegIds: readonly string[]): Promise<string[]> {
  if (belegIds.length === 0) return [];
  const { client } = angemeldet;
  try {
    const gesetzt = await client.from('beleg')
      .update({ vom_nutzer_geprueft: true })
      .in('id', [...belegIds]).eq('vom_nutzer_geprueft', false).not('automatisch_uebernommen_am', 'is', null)
      .select('id');
    if (gesetzt.error) {
      console.error(`Freigabe, Rechnungen als geprüft vermerken: ${gesetzt.error.message}`);
      return [];
    }
    const umgestellt = (gesetzt.data ?? []).map((z) => String(z.id));
    for (const id of umgestellt) {
      const eingang = await eingangAusBestand(angemeldet, id);
      if (eingang !== null) await halteAbgleichFest(angemeldet, id, eingang, true, true);
    }
    return umgestellt;
  } catch (ausnahme) {
    console.error('Freigabe, Rechnungen als geprüft vermerken:', ausnahme);
    return [];
  }
}

/**
 * Was jetzt an einem Beleg steht, in der Form einer Bestaetigung: Kopf,
 * Kostenzeilen und Betraege je Einheit. Fuer den zweiten Feldabgleich. Null,
 * wenn es nicht zu lesen ist; dann entfaellt der Abgleich, nicht der Haken.
 */
async function eingangAusBestand(angemeldet: Angemeldet, belegId: string): Promise<BestaetigungEingang | null> {
  const stand = await ladeStand(angemeldet, belegId);
  return 'ok' in stand ? null : stand.eingang;
}

/** Die Spalten einer Kostenzeile, wie sie gesichert und zurueckgeschrieben werden (ADR 0359). */
const KOSTENZEILE = 'id, benutzer_id, beleg_id, objekt_id, kostenart_id, betrag_cent, leistungszeitraum_von, '
  + 'leistungszeitraum_bis, umlageschluessel, einheit_id, schluessel_herkunft, klaerung_antwort, '
  + 'schluessel_durchgesehen_am, umlage_bestaetigt_am, brennstoffeinheit, brennstoffmenge, co2_kosten_cent, co2_menge_kg, '
  + 'doch_umlegen_am, nicht_umlegen_am, lohnkosten_cent, ohne_einheiten, anteile_bezeichnung';
const JE_EINHEIT = 'id, benutzer_id, kostenposition_id, einheit_id, betrag_cent, nutzung_von, nutzung_bis';
const ANTEIL = 'id, benutzer_id, kostenposition_id, einheit_id, anteil, herkunft';
// Ohne `firma_schluessel`: die Spalte ist erzeugt und laesst sich nicht schreiben.
const MESSDIENSTNUMMER = 'id, benutzer_id, einheit_id, firma, nummer, stand_bis, beleg_id, erstellt_am';
const MESSDIENSTLOHN = 'id, benutzer_id, beleg_id, einheit_id, reihe, bezeichnung, art, gesamt_cent, lohnkosten_cent, anteil_cent, '
  + 'nutzung_von, nutzung_bis';
// Ohne `id`: geschrieben wird der Kopf ueber `.eq('id', …)`, nicht mit ihr.
// Ohne `entwurf`: den liest nur lib/server/belegentwurf.ts (ADR 0255), und an
// einem bestaetigten Beleg ist er ohnehin leer (Migration 0079). Der Kopf, der
// zurueckgeschrieben wird, leert ihn deshalb ausdruecklich (`ladeStand`).
const KOPF = 'objekt_id, lieferant, rechnungsnummer, rechnungsdatum, zahlungsdatum, bezahlt_im_jahr, bezahlt_im_monat, '
  + 'bruttobetrag_cent, nettobetrag_cent, notiz, vom_nutzer_geprueft, automatisch_uebernommen_am';

/**
 * Was jetzt an einem Beleg steht: als Bestaetigung geformt (`eingang`), fuer
 * den Vergleich und den Feldabgleich, und Zeile fuer Zeile, so wie sie in den
 * Tabellen stehen, um sie wiederherzustellen (ADR 0359, Punkt 1.3).
 */
export type GespeicherterStand = {
  eingang: BestaetigungEingang;
  /** Die Felder des Belegs, die das Zuruecknehmen und das Uebernehmen schreiben. */
  kopf: TablesUpdate<'beleg'>;
  zeilen: TablesInsert<'kostenposition'>[];
  jeEinheit: TablesInsert<'kostenposition_einheit'>[];
  /** Die Anteile einer Direktzuordnung an mehreren Einheiten (ADR 0357). Freiwillig fuer Nachbauten ohne sie. */
  anteile?: TablesInsert<'kostenposition_anteil'>[];
  messdienstnummern: TablesInsert<'einheit_messdienstnummer'>[];
  /** Die Lohnkosten des Messdienstes am Beleg (ADR 0403). Freiwillig fuer Nachbauten ohne sie. */
  lohnkosten?: TablesInsert<'messdienst_lohnkosten'>[];
};

/** Der gespeicherte Stand einer uebernommenen Rechnung; auch fuer den Rechnungsnachtrag (ADR 0446). */
export async function ladeStand(angemeldet: Angemeldet, belegId: string): Promise<GespeicherterStand | Fehler> {
  const { client } = angemeldet;
  const kopf = await client.from('beleg').select(KOPF).eq('id', belegId).maybeSingle();
  if (kopf.error) return fehler('serverfehler', `Beleg lesen: ${kopf.error.message}`);
  if (!kopf.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const zeilen = await client.from('kostenposition').select(KOSTENZEILE).eq('beleg_id', belegId).order('id');
  if (zeilen.error) return fehler('serverfehler', `Positionen lesen: ${zeilen.error.message}`);
  const z = zeilen.data as unknown as Record<string, unknown>[];
  // Ohne Kostenart (ADR 0495, Punkt 6) wird nichts nachgeschlagen; der Code bleibt leer.
  const artIds = [...new Set(z.filter((r) => r.kostenart_id != null).map((r) => String(r.kostenart_id)))];
  const arten = artIds.length === 0 ? { data: [], error: null }
    : await client.from('kostenart').select('id, code').in('id', artIds);
  if (arten.error) return fehler('serverfehler', `Kostenarten lesen: ${arten.error.message}`);
  const codeNach = new Map((arten.data as { id: string; code: string }[]).map((a) => [a.id, a.code]));
  const je = z.length === 0 ? { data: [], error: null }
    : await client.from('kostenposition_einheit').select(JE_EINHEIT).in('kostenposition_id', z.map((r) => String(r.id)));
  if (je.error) return fehler('serverfehler', `Beträge je Einheit lesen: ${je.error.message}`);
  const jeZeilen = je.data as unknown as Record<string, unknown>[];
  const an = z.length === 0 ? { data: [], error: null }
    : await client.from('kostenposition_anteil').select(ANTEIL).in('kostenposition_id', z.map((r) => String(r.id)));
  if (an.error) return fehler('serverfehler', `Anteile je Einheit lesen: ${an.error.message}`);
  const anteilZeilen = an.data as unknown as Record<string, unknown>[];
  const nummern = await client.from('einheit_messdienstnummer').select(MESSDIENSTNUMMER).eq('beleg_id', belegId);
  if (nummern.error) return fehler('serverfehler', `Messdienstnummern lesen: ${nummern.error.message}`);
  const lohn = await client.from('messdienst_lohnkosten').select(MESSDIENSTLOHN).eq('beleg_id', belegId).order('reihe');
  if (lohn.error) return fehler('serverfehler', `Lohnkosten des Messdienstes lesen: ${lohn.error.message}`);
  const lohnZeilen = ((lohn.data ?? []) as unknown as Record<string, unknown>[])
    .sort((a, b) => Number(a.reihe) - Number(b.reihe));

  const k = kopf.data as unknown as Record<string, unknown>;
  const zahl = (w: unknown) => (w === null || w === undefined ? null : Number(w));
  const text = (w: unknown) => (w === null || w === undefined ? null : String(w));
  // Abgeschrieben, nicht verwiesen: was spaeter an denselben Zeilen geschieht,
  // darf den gesicherten Stand nicht mitaendern.
  const kopie = <T>(r: Record<string, unknown>) => ({ ...r }) as T;
  return {
    // Mit dem leeren Entwurf: wiederhergestellt steht die Rechnung bestaetigt
    // da, und daneben steht nie einer (Migration 0079) -- auch nicht die
    // Sicherung, die das Neuuebernehmen abgelegt hat.
    kopf: { ...kopie<TablesUpdate<'beleg'>>(k), entwurf: null, entwurf_geaendert_am: null },
    zeilen: z.map((r) => kopie<TablesInsert<'kostenposition'>>(r)),
    jeEinheit: jeZeilen.map((r) => kopie<TablesInsert<'kostenposition_einheit'>>(r)),
    anteile: anteilZeilen.map((r) => kopie<TablesInsert<'kostenposition_anteil'>>(r)),
    messdienstnummern: (nummern.data as unknown as Record<string, unknown>[]).map((r) => kopie<TablesInsert<'einheit_messdienstnummer'>>(r)),
    lohnkosten: lohnZeilen.map((r) => kopie<TablesInsert<'messdienst_lohnkosten'>>(r)),
    eingang: {
      objekt_id: text(k.objekt_id),
      lieferant: text(k.lieferant),
      rechnungsnummer: text(k.rechnungsnummer),
      rechnungsdatum: text(k.rechnungsdatum),
      zahlungsdatum: text(k.zahlungsdatum),
      bezahlt_im_jahr: zahl(k.bezahlt_im_jahr),
      // Der Monat wie im Eingang, JJJJ-MM; die Spalte haelt den Ersten
      // (`monatAlsSpalte`). Ohne ihn hielt `wasGeaendert` eine Aenderung nur
      // des Monats fuer keine (Testlauf 2026-10-15, B6).
      bezahlt_im_monat: k.bezahlt_im_monat == null ? null : String(k.bezahlt_im_monat).slice(0, 7),
      bruttobetrag_cent: zahl(k.bruttobetrag_cent) ?? 0,
      nettobetrag_cent: zahl(k.nettobetrag_cent),
      notiz: text(k.notiz),
      // Die Lohnkosten des Messdienstes (ADR 0403), nur wo welche stehen.
      ...(lohnZeilen.length > 0
        ? {
          lohnkosten_messdienst: lohnZeilen.map((r) => ({
            einheit_id: String(r.einheit_id),
            bezeichnung: String(r.bezeichnung),
            art: r.art === 'haushaltsnah' ? 'haushaltsnah' as const : 'handwerk' as const,
            gesamt_cent: zahl(r.gesamt_cent),
            lohnkosten_cent: zahl(r.lohnkosten_cent),
            anteil_cent: Number(r.anteil_cent),
            nutzung_von: text(r.nutzung_von),
            nutzung_bis: text(r.nutzung_bis),
          })),
        }
        : {}),
      positionen: z.map((r) => ({
        kostenart_code: codeNach.get(String(r.kostenart_id)) ?? '',
        betrag_cent: Number(r.betrag_cent),
        leistungszeitraum_von: String(r.leistungszeitraum_von),
        leistungszeitraum_bis: String(r.leistungszeitraum_bis),
        umlageschluessel: (r.umlageschluessel as Umlageschluessel | null) ?? null,
        einheit_id: text(r.einheit_id),
        // Nur wo es welche gibt: eine Zeile ohne Anteile sieht aus wie vorher.
        ...(anteilZeilen.some((e) => e.kostenposition_id === r.id)
          ? {
            anteile_je_einheit: anteilZeilen.filter((e) => e.kostenposition_id === r.id)
              .map((e) => ({ einheit_id: String(e.einheit_id), anteil: Number(e.anteil) }))
              .sort((a, b) => (a.einheit_id < b.einheit_id ? -1 : a.einheit_id > b.einheit_id ? 1 : 0)),
          }
          : {}),
        // Herausgenommene Einheiten und was gezaehlt wird (ADR 0510), nur wo welche stehen.
        ...(Array.isArray(r.ohne_einheiten) && r.ohne_einheiten.length > 0
          ? { ohne_einheiten: (r.ohne_einheiten as string[]).map(String).sort() } : {}),
        ...(r.anteile_bezeichnung != null ? { anteile_bezeichnung: String(r.anteile_bezeichnung) } : {}),
        betraege_je_einheit: jeZeilen.filter((e) => e.kostenposition_id === r.id).map((e) => ({
          einheit_id: String(e.einheit_id), betrag_cent: Number(e.betrag_cent),
          nutzung_von: text(e.nutzung_von), nutzung_bis: text(e.nutzung_bis),
        })),
        klaerung_antwort: antwortAus(r.klaerung_antwort) ?? null,
        // Die Lohnkosten (ADR 0379), nur wo welche stehen. Ohne sie hielt
        // `wasGeaendert` eingetragene Lohnkosten fuer keine Aenderung.
        ...(r.lohnkosten_cent != null ? { lohnkosten_cent: Number(r.lohnkosten_cent) } : {}),
      })),
    },
  };
}

/** Ein leerer Kopf: fuer den Abgleich zaehlen nur die Positionen der Vorbelegung. */
const OHNE_KOPF = {
  objekt_id: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
  zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: null, nettobetrag_cent: null,
  notiz: null,
};

/**
 * Was aus den gelesenen Kopffeldern geworden ist (ADR 0173), und seit
 * ADR 0261 aus den vorbelegten Positionen. Ein von Hand
 * erfasster Beleg hat keine Lesung, und dann gibt es nichts zu vergleichen.
 * Ein Fehlschlag hier kippt die Bestaetigung nicht mehr.
 */
async function halteAbgleichFest(
  angemeldet: Angemeldet,
  belegId: string,
  eingang: BestaetigungEingang,
  /** Ob dem Formular eine Vorbelegung angeboten wurde: nur an einem Kostenbeleg. */
  vorbelegt: boolean,
  /** Falsch nur bei einer Uebernahme ohne Karte (ADR 0315, ADR 0206). */
  angesehen = true,
): Promise<void> {
  const lesung = await juengsteLesung(angemeldet.client, belegId);
  if (lesung === null || 'ok' in lesung) return;
  const geprueft = lesung.vorschlag as GepruefterBeleg | null;
  if (geprueft === null || geprueft.form !== 'rechnung') return;
  const stellen = await fundstellen(angemeldet.client, belegId, 'rechnung', lesung.gelesen);
  await halteFest(angemeldet, {
    belegId,
    extraktionId: lesung.id,
    bogen: 'rechnung',
    zeilen: [
      ...vergleicheRechnung(geprueft, lesung.verankerung, stellen, eingang),
      ...(vorbelegt ? vergleicheVorbelegung(vorbelegungAus(geprueft, OHNE_KOPF), geprueft, eingang) : []),
    ],
    // Auf ihrer Karte bestaetigt von jemandem, der die Werte vor sich hat;
    // ohne Karte uebernommen von niemandem (ADR 0206, ADR 0315). Die
    // Freigabe der Abrechnung schreibt dann einen zweiten mit `angesehen`
    // wahr (`vermerkeMitFreigabe`).
    angesehen,
  });
}

/**
 * Welche Belege desselben Hauses wie dieser aussehen.
 *
 * **Desselben Hauses** ist die wesentliche Einschraenkung: eine
 * Handwerkerrechnung ueber zwei Haeuser wird zu Recht zweimal erfasst, einmal
 * je Haus, und darf keinen Verdacht ausloesen. Die Regel selbst weiss davon
 * nichts -- sie vergleicht, was sie bekommt. Siehe lib/doppelerfassung.ts.
 *
 * Verglichen wird, was der Vermieter **bestaetigt** hat, und nicht, was das
 * Modell gelesen hatte: er hat die Angaben eben noch einmal angesehen, und sie
 * sind es, die gespeichert werden.
 *
 * Der Bestand sind die Koepfe mit einem Betrag (lib/server/doppelverdacht.ts),
 * und die Art zaehlt: an einem Bescheid zaehlt keine Nummer, weder an diesem
 * noch an dem anderen (ADR 0314). Dieselbe Auswahl nimmt die Liste.
 *
 * Ein Dokument mit derselben Datei ist kein Verdacht: es traegt schon den
 * Hinweis `dieselbe_datei`, und sonst stuende nach dem Bestaetigen ein
 * Verdacht gegen die eigene Kopie da (ADR 0365, Punkt 4; Issue #1109). Die
 * Liste laesst es ebenso aus (`abdruecke` in `doppelverdachtJeDokument`).
 *
 * Bei einem Fehler in der Abfrage kommt eine leere Liste zurueck. Das ist
 * Absicht: der Beleg ist zu diesem Zeitpunkt geschrieben, und eine Absage
 * waere schlimmer als ein fehlender Hinweis.
 */
export async function sucheDoppel(
  angemeldet: Angemeldet,
  belegId: string,
  objektId: string,
  eingang: BestaetigungEingang,
  /** Die geltende Art dieses Belegs. */
  art: string | null,
  /**
   * Die Koepfe mit derselben Datei (`dateilageZu`), wo der Aufrufer sie schon
   * hat. Sonst fragt die Suche selbst.
   */
  gleicheKoepfe?: ReadonlySet<string>,
): Promise<Doppelverdacht[]> {
  const [bestand, ohne] = await Promise.all([
    angemeldet.client.from('beleg')
      .select('id, lieferant, rechnungsnummer, rechnungsdatum, bruttobetrag_cent, geltende_art, teil_von, erstellt_am')
      .eq('objekt_id', objektId)
      .neq('id', belegId),
    gleicheKoepfe ?? dateilageZu(angemeldet.client, belegId).then((l) => l.gleicheKoepfe),
  ]);
  if (bestand.error || !bestand.data) return [];

  return doppelverdacht(
    {
      id: belegId,
      lieferant: eingang.lieferant ?? null,
      rechnungsnummer: eingang.rechnungsnummer ?? null,
      rechnungsdatum: eingang.rechnungsdatum ?? null,
      bruttobetragCent: eingang.bruttobetrag_cent,
      dokumentart: art,
    },
    (bestand.data as Record<string, unknown>[])
      .filter((z) => zaehltFuerDasDoppel(z) && !ohne.has(String(z.id)))
      .map(alsBelegkennzeichen),
  );
}

/**
 * Die Bestaetigung zuruecknehmen.
 *
 * ADR 0021 verlangt es: erneutes Oeffnen nimmt die Bestaetigung zurueck, damit
 * ein Haekchen nicht endgueltig ist. ADR 0052 hat den Weg dorthin nicht
 * gebaut — Bestaetigen war einmalig und ohne Rueckweg, und ein Tippfehler im
 * Betrag waere damit dauerhaft gewesen.
 *
 * Die Kostenpositionen fallen mit. Sie entstehen aus der Bestaetigung und
 * haben ohne sie keinen Grund; `kostenposition_einheit` geht ueber die Kaskade
 * des Schemas mit.
 *
 * **Eine freigegebene Abrechnung haelt nichts auf** (ADR 0287, Issue #674).
 * Bis zum 2026-10-05 lehnte der Server ab, sobald das Haus irgendeinen Stand
 * ueber den Entwurf hinaus hatte, und sperrte damit jedes Dokument des Hauses.
 * Die Fassung beim Mieter ist abgelegt und aendert sich nicht (ADR 0246), und
 * Berichtigen heisst gerade, einen Beleg zu aendern (ADR 0282). Steht eine
 * Kostenzeile des Belegs in einer freigegebenen Fassung, nennt die Antwort sie
 * in `freigegebene_fassungen`: die Zeile dort hat jetzt keinen Beleg mehr im
 * System. Ob eine neue Fassung entsteht, entscheidet der Vermieter.
 */
export async function nimmBestaetigungZurueck(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<Bestaetigung> {
  const { client } = angemeldet;

  const beleg = await client.from('beleg')
    .select('id, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, datei_pfad').eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (!beleg.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  // Eine ohne Karte uebernommene Rechnung (ADR 0315) wird ebenso
  // zurueckgenommen: ihre Kostenzeilen fallen, der Vermerk der Uebernahme
  // auch, und sie ist wieder zu pruefen.
  const ohneKarte = !beleg.data.vom_nutzer_geprueft && (beleg.data.automatisch_uebernommen_am ?? null) !== null;
  if (!beleg.data.vom_nutzer_geprueft && !ohneKarte) {
    return { ok: true, beleg_id: belegId, positionen: 0, doppelverdacht: [], zeilenluecke: null };
  }

  // Welche freigegebenen Fassungen eine Kostenzeile dieses Belegs tragen
  // (ADR 0287). Gelesen, bevor etwas geloescht ist: danach gibt es die
  // Kennungen nicht mehr, und ein Lesefehler soll nichts halb geschrieben
  // zuruecklassen.
  const zeilen = await client.from('kostenposition').select('id').eq('beleg_id', belegId);
  if (zeilen.error) return fehler('serverfehler', `Positionen lesen: ${zeilen.error.message}`);
  const getroffen = await ladeGetroffeneFassungen(
    angemeldet, beleg.data.objekt_id, zeilen.data.map((z) => String(z.id)),
  );
  if (!Array.isArray(getroffen)) return getroffen;

  // Eine Rechnung ohne Datei (ADR 0383) hat keine Lesung, aus der die Maske
  // ihre Angaben wieder vorbelegen koennte. Ihr Stand geht deshalb als
  // Entwurf an den Beleg, im selben Schreiben wie der Haken, wie beim
  // Neuuebernehmen (`alsEntwurf`). Sonst stuende sie nach dem Zuruecknehmen
  // leer da (Durchsicht vom 2026-10-16, Befund 2). Gelesen, bevor die
  // Kostenzeilen fallen.
  const ohneDatei = (beleg.data.datei_pfad ?? null) === null && beleg.data.vom_nutzer_geprueft;
  const stand = ohneDatei ? await ladeStand(angemeldet, belegId) : null;
  if (stand !== null && 'ok' in stand) return stand;
  const sicherung = stand === null ? null : alsEntwurf(stand);

  // Lohnkosten des Messdienstes (ADR 0403), Kostenzeilen und Haken in einem
  // Zug (ADR 0397, Issue #700; `nimm_bestaetigung_zurueck` seit Migration 0141
  // mit `messdienst_lohnkosten`). Bis zum 2026-10-18 nacheinander: scheiterte
  // das Zuruecksetzen, stand ein gepruefter Beleg ohne Kostenzeilen da.
  const plan = new Schreibplan(angemeldet);
  plan.entfernen('messdienst_lohnkosten', { beleg_id: belegId }, 'Lohnkosten des Messdienstes entfernen');
  plan.entfernen('kostenposition', { beleg_id: belegId }, 'Positionen entfernen');
  plan.aendern('beleg', {
    // Der Vermerk der Uebernahme faellt mit den Kostenzeilen: eine Rechnung
    // mit Vermerk und ohne Zeilen galte als uebernommen, zaehlte nicht und
    // stuende in keiner Warnung. Ein Vertrag hat keine Kostenzeilen und
    // behaelt ihn; sein Mietverhaeltnis bleibt ja stehen (ADR 0206).
    vom_nutzer_geprueft: false,
    ...(zeilen.data.length > 0 || ohneKarte ? { automatisch_uebernommen_am: null } : {}),
    ...(sicherung !== null
      ? { entwurf: JSON.parse(JSON.stringify(sicherung)), entwurf_geaendert_am: new Date().toISOString() }
      : {}),
  }, { id: belegId }, 'Beleg zurücksetzen');
  const zug = await plan.ausfuehren('nimm_bestaetigung_zurueck');
  if (!zug.ok) return absageZu(zug);

  // Die Nummern des Messdienstes, die aus diesem Beleg stammen, fallen mit
  // (ADR 0340, Punkt 2). Erst jetzt, da der Beleg zurueckgesetzt ist, und
  // ohne aufzuhalten: scheitert es, bleibt eine Nummer stehen, die die
  // naechste Abrechnung derselben Firma ersetzt. Ein halb zurueckgenommener
  // Beleg waere schlimmer.
  await nimmMessdienstnummernZurueck(angemeldet, belegId);

  /* Beim Zuruecknehmen gibt es nichts zu melden: der Beleg verlaesst die
     Abrechnung, er kommt nicht hinein. */
  return {
    // Der zweite Schritt sind die Kostenzeilen; der erste die Lohnkosten.
    ok: true, beleg_id: belegId, positionen: zug.zeilen[1] ?? 0,
    doppelverdacht: [], zeilenluecke: null, freigegebene_fassungen: getroffen,
  };
}

// --- Speichern an einer uebernommenen Rechnung, ADR 0359 --------------------
//
// Lasse hat am 2026-10-12 an einer uebernommenen Rechnung die falsche Nummer
// entfernt und „Speichern“ gedrueckt; der Server wies ab (`bereits_bestaetigt`),
// und er wusste nicht, ob gespeichert war (Issue #1039, Punkt 3). Seither
// nimmt dieser Weg den neuen Stand an: erst pruefen ohne zu schreiben, dann
// zuruecknehmen und neu uebernehmen, und scheitert das, den alten Stand
// wiederherstellen. Aendert sich nur der Kopf, bleiben die Kostenzeilen
// unberuehrt.
//
// Keine Datenbankfunktion (AGENTS.md: keine Supabase-Funktionen jenseits Auth,
// Storage und RLS), also keine Transaktion (Issue #700). Gesichert wird in der
// Reihenfolge des Codes: der alte Stand wird vor dem ersten Schreiben gelesen,
// und `stelleWiederHer` schreibt ihn Zeile fuer Zeile zurueck, mit seinen
// Kennungen.

/** Die Felder, die sich aendern duerfen, ohne dass zurueckgenommen wird (ADR 0359, Punkt 2). */
export const KOPFFELDER = ['rechnungsnummer', 'lieferant', 'notiz'] as const;

/** Leer, `undefined` und null sind dasselbe: nichts. */
function nichts(w: unknown): unknown {
  return w === undefined || w === '' ? null : w;
}

/** Eine Position in einer Form, in der zwei gleiche gleich aussehen. Wie `bestaetigeBeleg` sie schreibt. */
function positionsform(p: PositionEingang, erlassen: readonly string[] = []): string {
  // Wie gespeichert: die Antwort, die der Server selbst setzt (ADR 0495), bei
  // `nicht_umlagefaehig` und bei einer selbst gewaehlten Kostenart aus
  // `erlassen`. Sonst saehe eine unveraenderte Zeile geaendert aus, und es
  // wuerde neu uebernommen statt nur der Kopf (#1039; Durchsicht 1, Befund 7).
  const antwort = antwortDerPosition(p, erlassen);
  const schluessel = schluesselZurAntwort(nichts(p.umlageschluessel) as Umlageschluessel | null, antwort);
  const je = schluessel === 'externe_abrechnung'
    ? (p.betraege_je_einheit ?? [])
      .map((e) => JSON.stringify([e.einheit_id, e.betrag_cent, nichts(e.nutzung_von), nichts(e.nutzung_bis)]))
      .sort()
    : [];
  // Wie gespeichert (`direktzuordnungAus`): eine Einheit mit Anteil ueber 0
  // ist dieselbe Zeile wie die Einheit allein; sonst zaehlen die Anteile ueber
  // 0, gleiche Anteile sind dieselbe Zeile (ADR 0357).
  const direkt = schluessel === 'direktzuordnung'
    ? direktzuordnungAus({ einheit_id: nichts(p.einheit_id) as string | null, anteile_je_einheit: p.anteile_je_einheit })
    : null;
  const anteile = (direkt?.anteile ?? []).filter((a) => a.anteil > 0).map((a) => `${a.einheit_id}:${a.anteil}`).sort();
  // Die Lohnkosten (ADR 0379) gehoeren zur Zeile; ohne welche bleibt die Form
  // wie vorher.
  const lohn = p.lohnkosten_cent == null ? null : p.lohnkosten_cent;
  // Wie gespeichert (ADR 0510): herausgenommene Einheiten nur bei einem
  // Schluessel nach Groesse, was gezaehlt wird nur neben Anteilen. Ohne beides
  // bleibt die Form wie vorher.
  const ohne = schluessel !== null && MIT_AUSNAHME.has(schluessel) ? ausnahmenAus(p) : [];
  const bezeichnung = (direkt?.anteile.length ?? 0) > 0 ? anzahlbezeichnungAus(p) : null;
  return JSON.stringify([
    // Leer, null und fehlend sind dieselbe Aussage: keine Kostenart (ADR 0495,
    // Punkt 6; Durchsicht 2 zu A3). Gespeichert kommt `''` zurueck.
    nichts(p.kostenart_code), p.betrag_cent, p.leistungszeitraum_von, p.leistungszeitraum_bis,
    schluessel, direkt?.einheitId ?? null, antwort, je, ...(anteile.length > 0 ? [anteile] : []),
    ...(lohn !== null ? [['lohnkosten', lohn]] : []),
    ...(ohne.length > 0 ? [['ohne', ohne]] : []),
    ...(bezeichnung !== null ? [['anzahl', bezeichnung]] : []),
  ]);
}

/**
 * Was sich gegenueber dem gespeicherten Stand geaendert hat. ADR 0359,
 * Punkt 2. Rein.
 *
 * - `nichts`: alles wie gespeichert.
 * - `kopf`: nur Rechnungsnummer, Lieferant oder Notiz. Diese Felder werden
 *   geschrieben, sonst nichts.
 * - `mehr`: alles andere, auch Rechnungsdatum, Zahlungsangabe oder
 *   Rechnungsbetrag: es kann Kostenzeilen oder ihre Einordnung ins Jahr
 *   beruehren und geht den Weg des Neuuebernehmens.
 *
 * Ein Feld, das nicht mitkommt (`undefined`), gilt als unveraendert, wo der
 * Server es beim Bestaetigen ebenso stehen laesst: Zahlungsdatum, Jahr der
 * Zahlung, Nettobetrag, Notiz. An einer Messdienstabrechnung ist ein anderer
 * Lieferant `mehr`: an ihm haengen die Nummern des Messdienstes (ADR 0340). Die Positionen werden ohne Reihenfolge
 * verglichen: gespeichert stehen sie in der Reihenfolge ihrer Kennungen.
 */
export function wasGeaendert(
  gespeichert: BestaetigungEingang,
  neu: BestaetigungEingang,
  /** Die geltende Art des Belegs. */
  art: string | null = null,
  /** Die Kostenarten, deren Rueckfrage an diesem Beleg entfaellt (ADR 0495, Punkt 5). */
  erlassen: readonly string[] = [],
): 'nichts' | 'kopf' | 'mehr' {
  const gleich = (a: unknown, b: unknown) => nichts(a) === nichts(b);
  const freiwillig = (feld: 'zahlungsdatum' | 'bezahlt_im_jahr' | 'bezahlt_im_monat' | 'nettobetrag_cent') =>
    neu[feld] === undefined || gleich(neu[feld], gespeichert[feld]);
  const positionen = (e: BestaetigungEingang) => (Array.isArray(e.positionen) ? e.positionen : []).map((p) => positionsform(p, erlassen)).sort();

  const sonstGleich = (neu.objekt_id == null || neu.objekt_id === gespeichert.objekt_id)
    && gleich(neu.rechnungsdatum, gespeichert.rechnungsdatum)
    && gleich(neu.bruttobetrag_cent, gespeichert.bruttobetrag_cent)
    && freiwillig('zahlungsdatum') && freiwillig('bezahlt_im_jahr') && freiwillig('bezahlt_im_monat')
    && freiwillig('nettobetrag_cent')
    && JSON.stringify(positionen(neu)) === JSON.stringify(positionen(gespeichert))
    // Die Lohnkosten des Messdienstes (ADR 0403); fehlt das Feld, bleiben sie.
    && (neu.lohnkosten_messdienst === undefined
      || messdienstlohnForm(neu.lohnkosten_messdienst) === messdienstlohnForm(gespeichert.lohnkosten_messdienst));
  if (!sonstGleich) return 'mehr';
  // An einer Messdienstabrechnung haengen die Nummern des Messdienstes am
  // Lieferanten (ADR 0340, `firma`): ein anderer ist dort mehr als der Kopf.
  if (art === 'messdienstabrechnung' && !gleich(neu.lieferant, gespeichert.lieferant)) return 'mehr';
  const kopfGleich = gleich(neu.rechnungsnummer, gespeichert.rechnungsnummer)
    && gleich(neu.lieferant, gespeichert.lieferant)
    && (neu.notiz === undefined || gleich(neu.notiz, gespeichert.notiz));
  return kopfGleich ? 'nichts' : 'kopf';
}

/** Wie das Zuruecknehmen vor dem Neuuebernehmen ausgegangen ist. */
export type Ruecknahme =
  | { art: 'genommen' }
  /** Eine andere Anfrage hat den Beleg inzwischen zurueckgenommen oder neu bestaetigt. Nichts geschrieben. */
  | { art: 'verloren' }
  /** Gescheitert; `geschrieben` sagt, ob vorher schon etwas geschrieben war. */
  | { art: 'gescheitert'; geschrieben: boolean; fehler: Fehler };

/**
 * Die Schritte des Neuuebernehmens, einzeln austauschbar. Nur die Tests
 * geben eigene vor, um einen Fehler an einer bestimmten Stelle oder eine
 * zweite Anfrage dazwischen nachzustellen; sonst sind es die Funktionen
 * dieser Datei.
 */
export type Neuuebernahmeschritte = {
  zuruecknehmen: typeof nimmZurueckZumNeuuebernehmen;
  uebernehmen: (
    angemeldet: Angemeldet, belegId: string, eingang: BestaetigungEingang, laufendesJahr: number,
    zeilen: readonly Zeilenvorgabe[],
  ) => Promise<Bestaetigung>;
  wiederherstellen: typeof stelleWiederHer;
};

const SCHRITTE: Neuuebernahmeschritte = {
  zuruecknehmen: nimmZurueckZumNeuuebernehmen,
  uebernehmen: (angemeldet, belegId, eingang, laufendesJahr, zeilen) =>
    bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr, 'angesehen', { zeilen }),
  wiederherstellen: stelleWiederHer,
};

/**
 * Die Route `POST /api/belege/[id]/bestaetigen`: mit `modus: 'neu_uebernehmen'`
 * dieser Weg, sonst -- ohne Modus oder mit einem anderen Wert -- das
 * Bestaetigen wie bisher, das ein zweites Bestaetigen mit `bereits_bestaetigt`
 * abweist. Hier und nicht in der Route, damit die
 * Route nichts entscheidet (ADR 0045).
 */
export async function bestaetigeAusRumpf(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: BestaetigungEingang,
): Promise<Bestaetigung> {
  const eingang = mitLohnkostenDerRechnung(rumpf);
  if (!('positionen' in eingang)) return eingang;
  // Nur genau dieser Wert: alles andere ist das Bestaetigen wie bisher, und
  // ein zweites wird dort abgewiesen.
  const ergebnis = eingang.modus === 'neu_uebernehmen'
    ? await uebernimmNeu(angemeldet, belegId, eingang)
    : await bestaetigeBeleg(angemeldet, belegId, eingang);
  // Gespeichert heisst: was eine nachgereichte Seite brachte, hat der
  // Vermieter in der Maske gesehen, auch wo er eine Zeile bewusst anders
  // gespeichert hat. Der Nachtrag ist erledigt (ADR 0446, Punkt 16).
  // Scheitert das, scheitert das Speichern nicht.
  // Geschrieben wird nur, wo es nachgereichte Blaetter gibt: sonst bleibt es
  // beim Schreiben, das das Speichern selbst braucht (ADR 0359).
  if (ergebnis.ok) {
    const offen = await angemeldet.client.from('beleg').select('id')
      .eq('teil_von', ergebnis.beleg_id).eq('anschluss_grund', NACHGEREICHT);
    const ids = (offen.data ?? []).map((b) => String(b.id));
    const erledigt = offen.error ?? (ids.length === 0 ? null
      : (await angemeldet.client.from('beleg').update({ anschluss_grund: NACHGETRAGEN }).in('id', ids)
        .eq('anschluss_grund', NACHGEREICHT)).error);
    if (erledigt) console.error(`Nachtrag ${ergebnis.beleg_id}: ${erledigt.message}`);
  }
  return ergebnis;
}

/**
 * Die Lohnkosten der ganzen Rechnung, verteilt auf die Positionen (#1193).
 *
 * Vor allem anderen und an einer Stelle: danach traegt jede Position ihren
 * Wert, wie wenn die Maske ihn je Position geschickt haette, und alles
 * Weitere, auch `wasGeaendert`, sieht nur noch die Positionen. Gespeichert
 * wird je Position (Migration 0131); das Feld der Rechnung selbst nicht.
 * Ohne das Feld bleibt der Rumpf, wie er ist.
 */
export function mitLohnkostenDerRechnung(rumpf: BestaetigungEingang): BestaetigungEingang | MaengelGefunden {
  if (rumpf.lohnkosten_rechnung_cent === undefined) return rumpf;
  const { lohnkosten_rechnung_cent: summe, ...ohne } = rumpf;
  if (summe === null || !Array.isArray(rumpf.positionen)) return ohne;
  const verteilt = lohnkostenDerRechnung(summe, rumpf.positionen);
  if (verteilt.ok) {
    return { ...ohne, positionen: rumpf.positionen.map((p, i) => ({ ...p, lohnkosten_cent: verteilt.jePosition[i] })) };
  }
  const euro = (cent: number | null) => (cent === null ? null : `${centZuEuro(cent)} €`);
  const summePositionen = rumpf.positionen.reduce((n, p) => n + (ganzeCent(p.betrag_cent) ?? 0), 0);
  const gefunden: Mangel = verteilt.grund === 'kein_betrag'
    ? mangel('kein_betrag', { angabe: 'lohnkosten_cent' }, 'lohnkosten_rechnung_cent')
    : verteilt.grund === 'ueber_summe'
      ? mangel('lohnkosten_ueber_rechnung', { lohnkosten: euro(verteilt.summeCent), summe: euro(summePositionen) }, 'lohnkosten_rechnung_cent')
      : mangel('lohnkosten_je_position', { lohnkosten: euro(verteilt.summeCent) }, 'lohnkosten_rechnung_cent');
  return {
    ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
    code: 'angaben_unvollstaendig',
    maengel: [gefunden.satz],
    maengel_mit_kennung: [gefunden],
  };
}

/**
 * Wie lange ein abgelegter Entwurf als Zeichen gilt, dass gerade ein
 * Neuuebernehmen laeuft. Steht an einem ungeprueften Beleg ein so junger
 * Entwurf neben Kostenzeilen, ist eine andere Anfrage mitten im Speichern;
 * ist er aelter, ist sie abgebrochen, und die Zeilen sind Reste.
 */
export const LAUFENDES_SPEICHERN_MS = 120_000;

/**
 * Eine uebernommene Rechnung mit neuem Stand speichern, in einem Schritt.
 * ADR 0359.
 *
 * 1. **Pruefen ohne zu schreiben**: dieselben Pruefungen wie bei der ersten
 *    Uebernahme, gegen den neuen Stand (`bestaetigeBeleg` mit `nurPruefen`).
 *    Gibt es Maengel, kommen sie zurueck wie dort, und nichts ist
 *    geschrieben.
 * 2. **Nur der Kopf geaendert** (`wasGeaendert`): Rechnungsnummer, Lieferant
 *    und Notiz schreiben, nichts zuruecknehmen.
 * 3. **Sonst** den alten Stand sichern, zuruecknehmen und neu uebernehmen.
 *    - Das Zuruecknehmen nimmt den Haken nur, wenn er noch steht
 *      (`nimmZurueckZumNeuuebernehmen`); hat eine andere Anfrage ihn schon
 *      genommen, bricht dieser Weg ab, ohne etwas zu schreiben.
 *    - Mit dem Haken legt es den alten Stand als Entwurf ab (ADR 0255): bricht
 *      der Prozess dazwischen ab, laedt die Maske ihn. Mit dem neuen Haken
 *      endet er wieder.
 *    - Unveraenderte Zeilen behalten Kennung und Vermerke (`ordneZeilenZu`):
 *      nach einer kleinen Korrektur ist nur durchzusehen, was sich geaendert
 *      hat.
 *    - Der Feldabgleich der neuen Uebernahme haelt die neue Fassung als
 *      eingegeben fest, vorgeschlagen bleibt die Lesung (ADR 0173).
 * 4. **Scheitert das**, den alten Stand wiederherstellen und sagen, dass
 *    nicht gespeichert ist -- aber nur, wenn der Beleg noch so dasteht, wie
 *    dieser Weg ihn zurueckgenommen hat. Hat inzwischen eine andere Anfrage
 *    bestaetigt, gilt deren Stand, und die Antwort sagt, dass sich die
 *    Rechnung geaendert hat. Sind Maengel der Grund, kommen sie selbst
 *    zurueck.
 *
 * Die freigegebenen Fassungen, die die alten Zeilen tragen oder in deren Jahr
 * die Rechnung jetzt faellt, gehen in der Antwort weiter (ADR 0287): ein
 * Hinweis nach dem Speichern, keine Sperre.
 *
 * An einem Beleg, der noch nicht uebernommen ist, ist es eine gewoehnliche
 * Bestaetigung. Ohne Karte uebernommen (ADR 0315) gehoert dazu: dort ersetzt
 * `bestaetigeBeleg` die Zeilen selbst; ebenso Reste eines abgebrochenen
 * Speicherns.
 */
export async function uebernimmNeu(
  angemeldet: Angemeldet,
  belegId: string,
  rumpf: BestaetigungEingang,
  laufendesJahr: number = laufendesJahrJetzt(),
  schritte: Neuuebernahmeschritte = SCHRITTE,
  jetzt: () => number = Date.now,
): Promise<Bestaetigung> {
  // Wie in `bestaetigeBeleg` (#1193): `wasGeaendert` unten vergleicht die
  // Positionen, also muessen sie ihre Lohnkosten schon tragen.
  const verteilt = mitLohnkostenDerRechnung(rumpf);
  if (!('positionen' in verteilt)) return verteilt;
  const eingang = verteilt;
  const { client } = angemeldet;
  const beleg = await client.from('beleg')
    .select('id, objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am, geltende_art, entwurf_geaendert_am')
    .eq('id', belegId).maybeSingle();
  if (beleg.error) return fehler('serverfehler', `Beleg nachschlagen: ${beleg.error.message}`);
  if (!beleg.data?.vom_nutzer_geprueft) {
    if (!beleg.data) return bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr);
    // Ungeprueft und ohne Vermerk der Uebernahme, aber mit Kostenzeilen: ein
    // anderes Speichern laeuft gerade (junger Entwurf), oder eines ist
    // abgebrochen (Reste). Im ersten Fall nichts schreiben, im zweiten die
    // Reste ersetzen statt zu verdoppeln.
    const ohneKarte = (beleg.data.automatisch_uebernommen_am ?? null) !== null;
    if (!ohneKarte) {
      const reste = await client.from('kostenposition').select('id').eq('beleg_id', belegId);
      if (reste.error) return fehler('serverfehler', `Positionen lesen: ${reste.error.message}`);
      if (reste.data.length > 0) {
        const seit = beleg.data.entwurf_geaendert_am ? jetzt() - Date.parse(beleg.data.entwurf_geaendert_am) : Infinity;
        if (seit < LAUFENDES_SPEICHERN_MS) return absage('bereits_bestaetigt', 'stand_geaendert', { gegenstand: 'rechnung' });
        return bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr, 'angesehen', { ersetzeReste: true });
      }
    }
    return bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr);
  }
  const geltend = beleg.data.geltende_art ?? null;

  // 1. Pruefen, ohne zu schreiben. Den gespeicherten Stand liest es dabei
  // gleich mit; beides schreibt nichts (#1195).
  const [probe, stand] = await Promise.all([
    bestaetigeBeleg(angemeldet, belegId, eingang, laufendesJahr, 'angesehen', { nurPruefen: true, auchBestaetigt: true }),
    ladeStand(angemeldet, belegId),
  ]);
  if (!probe.ok) return probe;
  if ('ok' in stand) return stand;
  // Schickt die Seite die Lohnkosten des Messdienstes nicht mit (ADR 0403),
  // bleiben die gespeicherten: ein fehlendes Feld heisst „nicht gesagt“.
  const mitLohn: BestaetigungEingang = eingang.lohnkosten_messdienst === undefined && stand.eingang.lohnkosten_messdienst !== undefined
    ? { ...eingang, lohnkosten_messdienst: stand.eingang.lohnkosten_messdienst }
    : eingang;

  // 2. Nur der Kopf. Die selbst gewaehlte Wartung wie beim Bestaetigen (ADR 0495, Punkt 5).
  const erlassen = Array.isArray(mitLohn.positionen) && brauchtHerkunft(mitLohn.positionen)
    ? await rueckfrageErlassenFuer(angemeldet.client, belegId) : [];
  const geaendert = wasGeaendert(stand.eingang, mitLohn, geltend, erlassen);
  if (geaendert !== 'mehr') {
    const felder = {
      lieferant: mitLohn.lieferant ?? null,
      rechnungsnummer: mitLohn.rechnungsnummer ?? null,
      ...(mitLohn.notiz !== undefined ? { notiz: mitLohn.notiz } : {}),
    };
    if (geaendert === 'kopf') {
      // Nur an einer Rechnung, die noch uebernommen ist: sonst hat eine andere
      // Anfrage inzwischen zurueckgenommen, und ihr Stand gilt.
      const gesetzt = await client.from('beleg').update(felder).eq('id', belegId).eq('vom_nutzer_geprueft', true).select('id');
      if (gesetzt.error) return fehler('serverfehler', `Rechnung speichern: ${gesetzt.error.message}`);
      if ((gesetzt.data ?? []).length === 0) return absage('bereits_bestaetigt', 'stand_geaendert', { gegenstand: 'rechnung' });
    }
    const objektId = stand.eingang.objekt_id ?? null;
    // Gleichzeitig, wie nach der ersten Uebernahme (#1195).
    const [, doppelverdacht, zeilenluecke, lohnhinweis] = await Promise.all([
      // Nur die Felder des Kopfes: die Positionen sind dieselben wie beim
      // letzten Abgleich und werden nicht noch einmal gezaehlt.
      geaendert === 'kopf' ? halteAbgleichFest(angemeldet, belegId, { ...stand.eingang, ...felder }, false) : null,
      objektId === null ? [] : sucheDoppel(angemeldet, belegId, objektId, { ...stand.eingang, ...felder }, geltend),
      zeilenlueckeMitNetto(angemeldet, belegId, stand.eingang),
      lohnkostenhinweisMitNetto(angemeldet, belegId, stand.eingang),
    ]);
    return {
      ok: true,
      beleg_id: belegId,
      positionen: stand.eingang.positionen.length,
      doppelverdacht,
      zeilenluecke,
      aenderung: 'kopf',
      // Nichts geaendert und nichts geschrieben (B10-A, #1195). `aenderung`
      // bleibt 'kopf', damit eine Seite, die das Feld noch nicht kennt, wie
      // bisher „unveraendert“ sagt.
      ...(geaendert === 'nichts' ? { unveraendert: true as const } : {}),
      // Derselbe Hinweis wie nach der ersten Uebernahme, am gespeicherten Stand.
      ...lohnhinweis,
    };
  }

  // 3. Zuruecknehmen und neu uebernehmen. Die Kennungen stehen vorher fest:
  // so weiss das Wiederherstellen, welche Zeilen von diesem Weg stammen.
  const zeilen = ordneZeilenZu(stand, mitLohn.positionen, undefined, erlassen);
  const erlaubt = [...stand.zeilen.map((z) => String(z.id)), ...zeilen.map((z) => z.id)];
  const zurueck = await schritte.zuruecknehmen(angemeldet, belegId, stand);
  if (zurueck.art === 'verloren') return absage('bereits_bestaetigt', 'stand_geaendert', { gegenstand: 'rechnung' });
  if (zurueck.art === 'gescheitert') {
    return nichtGespeichert(
      zurueck.fehler,
      zurueck.geschrieben ? await schritte.wiederherstellen(angemeldet, belegId, stand, erlaubt) : null,
    );
  }
  const neu = await schritte.uebernehmen(angemeldet, belegId, mitLohn, laufendesJahr, zeilen);
  // 4. Scheitert es, gilt der alte Stand -- ausser eine andere Anfrage hat
  // inzwischen bestaetigt: dann gilt ihrer, und wiederhergestellt wird nichts.
  if (!neu.ok) {
    if (neu.code === 'bereits_bestaetigt') return absage('bereits_bestaetigt', 'stand_geaendert', { gegenstand: 'rechnung' });
    return nichtGespeichert(neu, await schritte.wiederherstellen(angemeldet, belegId, stand, erlaubt));
  }
  return {
    ...neu,
    aenderung: 'neu_uebernommen',
    freigegebene_fassungen: await getroffenVomNeuuebernehmen(angemeldet, belegId, stand),
  };
}

/**
 * Welche alte Zeile zu welcher neuen gehoert: gleicher Inhalt (`positionsform`:
 * Kostenart, Betrag, Zeitraum, Schluessel, Einheit, Betraege je Einheit,
 * Antwort auf die Rueckfrage), als Mehrfachmenge in der Reihenfolge. Rein.
 * ADR 0359, Nachbesserung 6.
 *
 * Eine zugeordnete neue Zeile bekommt Kennung und Vermerke der alten, jede
 * andere eine neue Kennung ohne Vermerke.
 */
export function ordneZeilenZu(
  stand: Pick<GespeicherterStand, 'eingang' | 'zeilen'>,
  neu: readonly PositionEingang[],
  neueKennung: () => string = () => crypto.randomUUID(),
  /** Wie bei `wasGeaendert` (ADR 0495, Punkt 5). */
  erlassen: readonly string[] = [],
): Zeilenvorgabe[] {
  const frei = stand.eingang.positionen.map((p, j) => ({ form: positionsform(p, erlassen), zeile: stand.zeilen[j], frei: true }));
  return neu.map((p) => {
    const form = positionsform(p, erlassen);
    const alt = frei.find((f) => f.frei && f.form === form && f.zeile !== undefined);
    if (!alt) return { id: neueKennung(), vermerke: null };
    alt.frei = false;
    const vermerke: Record<string, unknown> = {};
    for (const v of VERMERKE) vermerke[v] = (alt.zeile as Record<string, unknown>)[v] ?? null;
    return { id: String(alt.zeile.id), vermerke: vermerke as Zeilenvorgabe['vermerke'] };
  });
}

/**
 * Der alte Stand in der Form des Entwurfs (ADR 0255), als Sicherung beim
 * Zuruecknehmen. Null, wenn er die Form des Entwurfs nicht hat; dann geht es
 * ohne Sicherung weiter, wie bis zur Nachbesserung.
 */
function alsEntwurf(stand: GespeicherterStand): Belegentwurf | null {
  const e = stand.eingang;
  const geformt = formeEntwurf({
    objekt_id: e.objekt_id ?? null, lieferant: e.lieferant ?? null, rechnungsnummer: e.rechnungsnummer ?? null,
    rechnungsdatum: e.rechnungsdatum ?? null, zahlungsdatum: e.zahlungsdatum ?? null,
    bezahlt_im_jahr: e.bezahlt_im_jahr ?? null, bruttobetrag_cent: e.bruttobetrag_cent,
    nettobetrag_cent: e.nettobetrag_cent ?? null, notiz: e.notiz ?? null,
    // Die Lohnkosten des Messdienstes (ADR 0403) gehen mit in den alten Stand.
    ...(e.lohnkosten_messdienst !== undefined ? { lohnkosten_messdienst: e.lohnkosten_messdienst } : {}),
    positionen: e.positionen.map((p) => ({
      kostenart_code: p.kostenart_code, betrag_cent: p.betrag_cent,
      leistungszeitraum_von: p.leistungszeitraum_von, leistungszeitraum_bis: p.leistungszeitraum_bis,
      umlageschluessel: p.umlageschluessel ?? null, einheit_id: p.einheit_id ?? null,
      ...((p.anteile_je_einheit ?? []).length > 0 ? { anteile_je_einheit: p.anteile_je_einheit } : {}),
      ...((p.ohne_einheiten ?? []).length > 0 ? { ohne_einheiten: p.ohne_einheiten } : {}),
      ...(p.anteile_bezeichnung != null ? { anteile_bezeichnung: p.anteile_bezeichnung } : {}),
      betraege_je_einheit: p.betraege_je_einheit ?? [], klaerung_antwort: p.klaerung_antwort ?? null,
      // Die Lohnkosten (ADR 0379) gehen mit in den alten Stand; bis zum
      // 2026-10-16 fielen sie hier weg (#1193).
      ...(p.lohnkosten_cent != null ? { lohnkosten_cent: p.lohnkosten_cent } : {}),
    })),
  });
  if (!geformt.ok) {
    console.error(`Neu übernehmen, alter Stand nicht als Entwurf: ${geformt.maengel.join(' ')}`);
    return null;
  }
  return geformt.entwurf;
}

/**
 * Das Zuruecknehmen vor dem Neuuebernehmen. ADR 0359, Nachbesserungen 1
 * und 2.
 *
 * Zuerst der Haken, und nur, wo er noch steht: zwei Anfragen, die zugleich
 * speichern, nimmt so genau eine zurueck; die andere bekommt `verloren` und
 * schreibt nichts. Im selben Schreiben liegt der alte Stand als Entwurf ab:
 * bricht der Prozess danach ab, steht eine ungepruefte Rechnung mit ihrem
 * alten Stand im Entwurf da, und der zaehlt nie (ADR 0255).
 *
 * Danach die alten Kostenzeilen, ueber ihre Kennungen und nicht ueber den
 * Beleg: was eine andere Anfrage inzwischen angelegt hat, bleibt stehen. Die
 * Nummern des Messdienstes fallen mit, ohne aufzuhalten (ADR 0340).
 */
export async function nimmZurueckZumNeuuebernehmen(
  angemeldet: Angemeldet,
  belegId: string,
  stand: GespeicherterStand,
): Promise<Ruecknahme> {
  const { client } = angemeldet;
  const entwurf = alsEntwurf(stand);
  const genommen = await client.from('beleg')
    .update({
      vom_nutzer_geprueft: false,
      automatisch_uebernommen_am: null,
      ...(entwurf !== null
        ? { entwurf: JSON.parse(JSON.stringify(entwurf)), entwurf_geaendert_am: new Date().toISOString() }
        : {}),
    })
    .eq('id', belegId).eq('vom_nutzer_geprueft', true).select('id');
  if (genommen.error) {
    return { art: 'gescheitert', geschrieben: false, fehler: fehler('serverfehler', `Beleg zurücksetzen: ${genommen.error.message}`) };
  }
  if ((genommen.data ?? []).length === 0) return { art: 'verloren' };

  const alte = stand.zeilen.map((z) => String(z.id));
  if (alte.length > 0) {
    const weg = await client.from('kostenposition').delete().in('id', alte);
    if (weg.error) {
      return { art: 'gescheitert', geschrieben: true, fehler: fehler('serverfehler', `Positionen entfernen: ${weg.error.message}`) };
    }
  }
  // Die Lohnkosten des Messdienstes (ADR 0403), ueber ihre Kennungen wie die
  // Kostenzeilen: was eine andere Anfrage inzwischen angelegt hat, bleibt.
  const alteLohn = (stand.lohnkosten ?? []).map((z) => String(z.id));
  if (alteLohn.length > 0) {
    const weg = await client.from('messdienst_lohnkosten').delete().in('id', alteLohn);
    if (weg.error) {
      return {
        art: 'gescheitert', geschrieben: true,
        fehler: fehler('serverfehler', `Lohnkosten des Messdienstes entfernen: ${weg.error.message}`),
      };
    }
  }
  await nimmMessdienstnummernZurueck(angemeldet, belegId);
  return { art: 'genommen' };
}

/**
 * Die freigegebenen Fassungen, die das Neuuebernehmen trifft (ADR 0287):
 * jede, die eine der alten Zeilen traegt, und jede eines Jahres, in das die
 * Rechnung mit ihrem neuen Stand faellt und in der sie nicht steht. Nach dem
 * Speichern gelesen; scheitert das, bleibt die Liste leer -- gespeichert ist
 * zu diesem Zeitpunkt, und ein Hinweis, den es nicht gibt, kippt das nicht.
 */
async function getroffenVomNeuuebernehmen(
  angemeldet: Angemeldet,
  belegId: string,
  stand: GespeicherterStand,
): Promise<GetroffeneFassung[]> {
  const objektId = stand.eingang.objekt_id ?? null;
  if (objektId === null) return [];
  try {
    const hinein = await jahreDesBelegs(angemeldet, belegId, objektId);
    if (!Array.isArray(hinein)) {
      console.error(`Freigegebene Fassungen: ${hinein.meldung}`);
      return [];
    }
    const getroffen = await ladeGetroffeneFassungen(angemeldet, objektId, stand.zeilen.map((z) => String(z.id)), hinein);
    if (!Array.isArray(getroffen)) {
      console.error(`Freigegebene Fassungen: ${getroffen.meldung}`);
      return [];
    }
    return getroffen;
  } catch (ausnahme) {
    console.error('Freigegebene Fassungen:', ausnahme);
    return [];
  }
}

/**
 * Die Jahre der geltenden Staende des Objekts, in die der Beleg mit einer
 * umgelegten Kostenzeile faellt, nach der Regel der Abrechnung
 * (`belegImAbrechnungszeitraum`), wie `jahreDerZeile` fuer den ganzen Beleg.
 * Ohne umgelegte Zeile keines: sonst fehlt den Mietern dort nichts.
 */
async function jahreDesBelegs(angemeldet: Angemeldet, belegId: string, objektId: string): Promise<number[] | Fehler> {
  const { client } = angemeldet;
  const staende = await client.from('abrechnung')
    .select('zeitraum_von, zeitraum_bis').eq('objekt_id', objektId).neq('status', 'ersetzt');
  if (staende.error) return fehler('serverfehler', `Abrechnungen lesen: ${staende.error.message}`);
  if (staende.data.length === 0) return [];
  const [objekt, beleg, alle] = await Promise.all([
    client.from('objekt').select('abrechnungsprinzip').eq('id', objektId).maybeSingle(),
    client.from('beleg').select('zahlungsdatum, bezahlt_im_jahr, rechnungsdatum, geltende_art').eq('id', belegId).maybeSingle(),
    client.from('kostenposition')
      .select('id, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel').eq('beleg_id', belegId),
  ]);
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (alle.error) return fehler('serverfehler', `Kostenzeilen lesen: ${alle.error.message}`);
  if (!beleg.data) return [];
  const umgelegt = alle.data.filter((z) => z.umlageschluessel !== null && z.umlageschluessel !== 'nicht_umlagefaehig');
  if (umgelegt.length === 0) return [];
  const prinzip = objekt.data?.abrechnungsprinzip ?? null;
  return staende.data
    .filter((a) => belegImAbrechnungszeitraum(prinzip, beleg.data!, umgelegt, { von: a.zeitraum_von, bis: a.zeitraum_bis }))
    .map((a) => Number(String(a.zeitraum_von).slice(0, 4)));
}

/**
 * Was der Vermieter liest, wenn das Neuuebernehmen gescheitert ist. Die
 * Ursache geht auf die Serverkonsole und ins Protokoll; am Bildschirm steht,
 * dass nicht gespeichert ist (ADR 0359, Punkt 1.3, ADR 0334).
 *
 * `wiederhergestellt`: null, wenn der alte Stand wieder steht oder nichts
 * wiederherzustellen war; `fremd`, wenn eine andere Anfrage inzwischen
 * gespeichert hat und deren Stand gilt; sonst der Fehler des Wiederherstellens.
 */
function nichtGespeichert(ursache: Fehler | MaengelGefunden, wiederhergestellt: Fehler | 'fremd' | null): Fehler {
  if (wiederhergestellt === 'fremd') {
    console.error(`Neu übernehmen: ${ursache.meldung} — inzwischen anders gespeichert, nichts wiederhergestellt`);
    return absage('bereits_bestaetigt', 'stand_geaendert', { gegenstand: 'rechnung' });
  }
  if (wiederhergestellt !== null) {
    console.error(`Neu übernehmen: ${ursache.meldung} — Wiederherstellen: ${wiederhergestellt.meldung}`);
    return { ...absage('serverfehler', 'alter_stand_nicht_wiederhergestellt', {}), voruebergehend: false };
  }
  // Eine Absage der Sache (Maengel, Art, Objekt) sagt selbst, was nicht
  // stimmt, und dass nichts gespeichert ist, folgt daraus wie bei der ersten
  // Uebernahme.
  if (ursache.code !== 'serverfehler') return ursache;
  console.error(`Neu übernehmen, nicht gespeichert: ${ursache.meldung}`);
  return {
    ...absage('serverfehler', 'aenderung_nicht_gespeichert', {}),
    voruebergehend: ursache.voruebergehend ?? istVoruebergehend(ursache.meldung),
  };
}

/**
 * Schreibt einen gesicherten Stand zurueck (ADR 0359, Punkt 1.3). Null heisst:
 * wiederhergestellt.
 *
 * **Nur, wenn der Beleg noch so dasteht, wie das Neuuebernehmen ihn
 * zurueckgenommen hat**: ohne Haken, ohne Vermerk der Uebernahme, und mit
 * keinen anderen Kostenzeilen als denen, die dieser Weg kennt (`erlaubt`: die
 * alten und die eben angelegten). Sonst hat eine andere Anfrage inzwischen
 * gespeichert, ihr Stand gilt, und es kommt `fremd` zurueck, ohne dass
 * etwas geschrieben ist.
 *
 * Erst die Kostenzeilen, dann der Kopf mit Haken und Vermerk: scheitert der
 * Kopf, steht eine ungepruefte Rechnung mit Zeilen da, und die Abrechnung haelt
 * bei ihr an (`beleg_ungeprueft`). Andersherum stuende eine uebernommene
 * Rechnung ohne Zeilen da, die in keiner Abrechnung zaehlt und in keiner
 * Warnung steht. Der Kopf nur, wo der Haken noch fehlt; mit ihm endet auch
 * der als Sicherung abgelegte Entwurf.
 *
 * Was jetzt an Kostenzeilen am Beleg steht, wird zuerst entfernt: Reste eines
 * halben Versuchs, oder die alten Zeilen selbst, wenn das Zuruecknehmen vor dem
 * Loeschen scheiterte. Die Betraege je Einheit fallen ueber die Kaskade mit.
 * Danach stehen die alten Zeilen mit ihren Kennungen wieder da, und eine
 * freigegebene Fassung, die sie nennt, findet sie wieder.
 *
 * Der Feldabgleich braucht nichts: er wird nur angehaengt, nie geaendert, und
 * ein gescheiterter Versuch hat keinen geschrieben. Die Nummern des
 * Messdienstes (ADR 0340) halten nichts auf, wie beim Schreiben.
 */
export async function stelleWiederHer(
  angemeldet: Angemeldet,
  belegId: string,
  stand: GespeicherterStand,
  erlaubt: readonly string[],
): Promise<Fehler | 'fremd' | null> {
  const { client } = angemeldet;
  try {
    const jetzt = await client.from('beleg')
      .select('vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', belegId).maybeSingle();
    if (jetzt.error) return fehler('serverfehler', `Beleg lesen: ${jetzt.error.message}`);
    if (!jetzt.data || jetzt.data.vom_nutzer_geprueft || (jetzt.data.automatisch_uebernommen_am ?? null) !== null) return 'fremd';
    const da = await client.from('kostenposition').select('id').eq('beleg_id', belegId);
    if (da.error) return fehler('serverfehler', `Positionen lesen: ${da.error.message}`);
    const bekannt = new Set(erlaubt);
    const ids = da.data.map((z) => String(z.id));
    if (ids.some((id) => !bekannt.has(id))) return 'fremd';

    if (ids.length > 0) {
      const weg = await client.from('kostenposition').delete().in('id', ids);
      if (weg.error) return fehler('serverfehler', `Positionen räumen: ${weg.error.message}`);
    }
    if (stand.zeilen.length > 0) {
      const zeilen = await client.from('kostenposition').insert(stand.zeilen);
      if (zeilen.error) return fehler('serverfehler', `Positionen zurückschreiben: ${zeilen.error.message}`);
    }
    if (stand.jeEinheit.length > 0) {
      const je = await client.from('kostenposition_einheit').insert(stand.jeEinheit);
      if (je.error) return fehler('serverfehler', `Beträge je Einheit zurückschreiben: ${je.error.message}`);
    }
    if ((stand.anteile ?? []).length > 0) {
      const an = await client.from('kostenposition_anteil').insert(stand.anteile!);
      if (an.error) return fehler('serverfehler', `Anteile je Einheit zurückschreiben: ${an.error.message}`);
    }
    // Die Lohnkosten des Messdienstes (ADR 0403): was jetzt am Beleg steht,
    // weicht dem gesicherten Stand. Ohne Haken zaehlt keine von ihnen.
    if (stand.lohnkosten !== undefined) {
      const lohnWeg = await client.from('messdienst_lohnkosten').delete().eq('beleg_id', belegId);
      if (lohnWeg.error) return fehler('serverfehler', `Lohnkosten des Messdienstes räumen: ${lohnWeg.error.message}`);
      if (stand.lohnkosten.length > 0) {
        const lohn = await client.from('messdienst_lohnkosten').insert(stand.lohnkosten);
        if (lohn.error) return fehler('serverfehler', `Lohnkosten des Messdienstes zurückschreiben: ${lohn.error.message}`);
      }
    }
    const kopf = await client.from('beleg').update(stand.kopf).eq('id', belegId).eq('vom_nutzer_geprueft', false).select('id');
    if (kopf.error) return fehler('serverfehler', `Beleg zurückschreiben: ${kopf.error.message}`);
    if ((kopf.data ?? []).length === 0) return 'fremd';
  } catch (ausnahme) {
    return fehler('serverfehler', `Wiederherstellen: ${ausnahme instanceof Error ? ausnahme.message : String(ausnahme)}`);
  }
  try {
    const weg = await client.from('einheit_messdienstnummer').delete().eq('beleg_id', belegId);
    const zurueck = weg.error || stand.messdienstnummern.length === 0 ? null
      : await client.from('einheit_messdienstnummer').insert(stand.messdienstnummern);
    const f = weg.error ?? zurueck?.error;
    if (f) console.error(`Messdienstnummern zurückschreiben: ${f.message}`);
  } catch (ausnahme) {
    console.error('Messdienstnummern zurückschreiben:', ausnahme);
  }
  return null;
}

// --- Den Schluessel einer einzelnen Position aendern -------------------------
//
// Der Knopf dafuer steht seit jeher an zwei Stellen im Abrechnungslauf und tat
// bis zum 2026-09-20 **nichts**: es gab keine Route, der Browser baute die
// Adresse von Hand, und bedient wurde sie nur vom Uebungsbestand. In der echten
// Stellung brach sie mit "Diese Position gibt es nicht." ab.
//
// **Eine Begruendung wird nicht verlangt.** ADR 0097 fordert sie fuer die
// *Praxis des Hauses*, die fuer alle kommenden Abrechnungen gilt -- nicht fuer
// die Berichtigung einer einzelnen Rechnung. Wer an einer Rechnung etwas
// richtigstellt, trifft keine Grundsatzentscheidung, und eine Begruendung, die
// man fuer jede Korrektur tippen muss, wird nach dem dritten Mal eine
// Formalie. → ADR 0146, Issue #110

/**
 * Was an einer Position geaendert werden kann.
 *
 * **`umlagefaehig: true` allein reicht nicht.** Wieder umlagefaehig heisst:
 * einen Schluessel waehlen. Seit Migration 0078 darf eine Position zwar ohne
 * Schluessel dastehen (ADR 0254), aber nur, solange noch keiner festgelegt
 * ist -- dieser Weg setzt einen, er nimmt keinen weg. Ein leeres Feld, das wie
 * eine Entscheidung aussieht, verhindert weiterhin das Hindernis
 * `kein_schluessel` in der Abrechnung.
 *
 * Dieser Weg ist zugleich die Durchsicht einer einzelnen Zeile: was hier
 * gesetzt wird, hat der Vermieter gewaehlt (`schluessel_herkunft =
 * vermieter`), auch wenn es die Vorbelegung oder der Katalogvorschlag war.
 */
export type Positionsaenderung = {
  umlageschluessel?: Umlageschluessel;
  /** Falsch setzt `nicht_umlagefaehig`. Wahr braucht einen Schluessel daneben. */
  umlagefaehig?: boolean;
  /**
   * Die Wohnung einer Direktzuordnung. Noetig, wenn die Zeile bisher keine
   * traegt, etwa weil sie ohne Schluessel bestaetigt wurde (ADR 0254); sonst
   * bleibt die bisherige.
   */
  einheit_id?: string;
};

export type Positionsstand = {
  ok: true;
  id: string;
  beleg_id: string;
  umlageschluessel: Umlageschluessel;
  /** Abgeleitet und keine eigene Spalte, wie ueberall im Server. */
  umlagefaehig: boolean;
  /**
   * Die freigegebenen Fassungen, in denen diese Zeile mit dem bisherigen
   * Schluessel steht. Leer ist der Normalfall. ADR 0287.
   */
  freigegebene_fassungen: GetroffeneFassung[];
};

/** Was an der Aenderung fehlt oder sich widerspricht. Rein, ohne Client. */
export function positionsmaengel(aenderung: Positionsaenderung): string[] {
  const gefunden: string[] = [];
  if (!aenderung || typeof aenderung !== 'object') return ['Es wurde nichts geschickt.'];

  const { umlageschluessel: schluessel, umlagefaehig } = aenderung;

  if (schluessel !== undefined && !SCHLUESSEL.includes(schluessel)) {
    gefunden.push(`"${schluessel}" ist kein bekannter Verteilerschlüssel.`);
  }
  if (schluessel === undefined && umlagefaehig === undefined) {
    gefunden.push('Es ist nichts zu ändern: weder ein Schlüssel noch umlagefähig.');
  }
  if (umlagefaehig === false && schluessel !== undefined && schluessel !== 'nicht_umlagefaehig') {
    gefunden.push(
      `Das widerspricht sich: nicht umlagefähig, und zugleich "${schluessel}" als Schlüssel.`,
    );
  }
  if (umlagefaehig === true && schluessel === undefined) {
    gefunden.push(
      'Welcher Schlüssel stattdessen gelten soll, steht nicht dabei. Umlagefähig heißt, '
        + 'nach einem Schlüssel verteilt -- wählen Sie einen aus.',
    );
  }
  if (umlagefaehig === true && schluessel === 'nicht_umlagefaehig') {
    gefunden.push('Das widerspricht sich: umlagefähig, und zugleich der Schlüssel dagegen.');
  }
  const einheit = (aenderung as { einheit_id?: unknown }).einheit_id;
  if (einheit !== undefined && (typeof einheit !== 'string' || einheit.trim() === '')) {
    gefunden.push('einheit_id ist keine Kennung einer Einheit.');
  } else if (einheit !== undefined && schluessel !== 'direktzuordnung') {
    gefunden.push('Eine Einheit ist nur bei einer Direktzuordnung zulässig.');
  }
  return gefunden;
}

/**
 * Die beiden Maengel beim Setzen eines Schluessels, die erst die Datenbank
 * zeigt. Auch fuer den Schluessel je Kostenart (lib/server/listenantworten.ts,
 * ADR 0374), damit es derselbe Satz ist.
 */
export const EXTERNE_OHNE_BETRAEGE = 'Bei externer Abrechnung fehlen die Beträge je Einheit. Sie kommen nur mit der '
  + 'Messdienstabrechnung: bestätigen Sie diese mit den Beträgen je Einheit, oder wählen Sie '
  + 'einen anderen Schlüssel.';
export const DIREKTZUORDNUNG_OHNE_EINHEIT = 'Eine Direktzuordnung braucht die Einheit, die die Kosten trägt.';

/**
 * Den Verteilerschluessel einer Kostenposition setzen.
 *
 * An der Position und nicht an der Abrechnung: die Abrechnung ist ein Entwurf
 * und keine Zeile (ADR 0054), die Position dagegen hat eine eigene Kennung und
 * haengt am Beleg. Eine Adresse, die eine Abrechnung nennt, die es als Zeile
 * nicht gibt, schickte den Leser in die Irre.
 *
 * Eine freigegebene Abrechnung haelt die Aenderung nicht auf (ADR 0287), wie
 * beim Zuruecknehmen einer Bestaetigung. Steht die Zeile in einer
 * freigegebenen Fassung und aendert sich ihr Schluessel oder ihre Wohnung,
 * nennt die Antwort die Fassung: sie ist mit dem bisherigen gerechnet.
 */
export async function aenderePosition(
  angemeldet: Angemeldet,
  positionId: string,
  aenderung: Positionsaenderung,
): Promise<Positionsstand | MaengelGefunden | Fehler> {
  const { client } = angemeldet;

  const gefunden = positionsmaengel(aenderung);
  if (gefunden.length > 0) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden,
    };
  }

  const zeile = await client.from('kostenposition')
    .select('id, beleg_id, objekt_id, kostenart_id, umlageschluessel, einheit_id').eq('id', positionId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Position lesen: ${zeile.error.message}`);
  if (!zeile.data) {
    return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  }
  // Der Code der Kostenart, fuer die Antwort auf die Rueckfrage (ADR 0317,
  // Punkt 5). Scheitert das Lesen, wird nichts geschrieben: ein Schluessel
  // ohne die Antwort dazu verletzte bei „nicht umlagefaehig“ die Bedingung
  // der Datenbank, und bei „umlagefaehig“ stuende die alte Antwort falsch da.
  // Ohne Kostenart (ADR 0495, Punkt 6) gibt es nichts nachzuschlagen.
  const art = zeile.data.kostenart_id === null ? { data: null, error: null }
    : await client.from('kostenart').select('code').eq('id', zeile.data.kostenart_id).maybeSingle();
  if (art.error) return fehler('serverfehler', `Kostenart lesen: ${art.error.message}`);

  const neu: Umlageschluessel = aenderung.umlagefaehig === false
    ? 'nicht_umlagefaehig'
    : aenderung.umlageschluessel!;
  // Eine Zeile ohne Kostenart wird nie verteilt (ADR 0495, Punkt 6); die
  // Datenbank haelt dasselbe (Migration 0160).
  if (zeile.data.kostenart_id === null && neu !== 'nicht_umlagefaehig') {
    return absage('zustand_unmoeglich', 'angabe_fehlt', { angabe: 'kostenart_code' }, 'kostenart_code');
  }

  // Die Wohnung der Direktzuordnung: die mitgeschickte, sonst die bisherige.
  // Ohne beide und ohne Anteile gibt es keine (ADR 0357) -- ein Satz
  // statt einer verletzten Bedingung.
  const einheitId = aenderung.einheit_id ?? zeile.data.einheit_id ?? null;
  // Externe Abrechnung heisst: der Messdienst hat verteilt, die Betraege je
  // Einheit stehen da (ADR 0020). Dieser Weg bringt keine mit; gibt es fuer
  // die Zeile keine, verteilte der Schluessel nichts, und die ganze Zeile
  // bliebe still beim Vermieter. Dieselbe Absage wie beim Bestaetigen
  // (`maengel()`), Festlegung vom 2026-10-02 nach der Durchsicht (B1).
  if (neu === 'externe_abrechnung') {
    const je = await client.from('kostenposition_einheit').select('id').eq('kostenposition_id', positionId).limit(1);
    if (je.error) return fehler('serverfehler', `Beträge je Einheit lesen: ${je.error.message}`);
    if (je.data.length === 0) {
      return {
        ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
        code: 'angaben_unvollstaendig',
        maengel: [EXTERNE_OHNE_BETRAEGE],
      };
    }
  }
  // Eine Direktzuordnung an mehrere Einheiten traegt ihre Anteile in
  // `kostenposition_anteil` (ADR 0357) und keine Einheit. Dieser Weg aendert
  // sie nicht; er laesst sie stehen, solange die Zeile eine Direktzuordnung
  // ohne neue Einheit bleibt, und entfernt sie sonst.
  const anteile = zeile.data.umlageschluessel === 'direktzuordnung' && (zeile.data.einheit_id ?? null) === null
    ? await client.from('kostenposition_anteil').select('id').eq('kostenposition_id', positionId).limit(1)
    : { data: [] as { id: string }[], error: null };
  if (anteile.error) return fehler('serverfehler', `Anteile je Einheit lesen: ${anteile.error.message}`);
  const mitAnteilen = anteile.data.length > 0;
  const behaeltAnteile = mitAnteilen && neu === 'direktzuordnung' && aenderung.einheit_id === undefined;
  if (neu === 'direktzuordnung' && einheitId === null && !behaeltAnteile) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: [DIREKTZUORDNUNG_OHNE_EINHEIT],
    };
  }
  if (aenderung.einheit_id !== undefined) {
    const eigene = await client.from('einheit').select('id')
      .eq('id', aenderung.einheit_id).eq('objekt_id', zeile.data.objekt_id).maybeSingle();
    if (eigene.error) return fehler('serverfehler', `Einheit lesen: ${eigene.error.message}`);
    if (!eigene.data) {
      return absage('rumpf_ungueltig', 'nicht_in_diesem_objekt', { gegenstand: 'einheit' }, 'einheit_id');
    }
  }

  // Welche freigegebenen Fassungen mit dem bisherigen Wert gerechnet sind
  // (ADR 0287). Nur, wenn sich etwas aendert, was die Umlage betrifft; ein
  // Speichern mit demselben Schluessel trifft nichts.
  const neueEinheit = neu === 'direktzuordnung' ? einheitId : null;
  const aendertUmlage = neu !== zeile.data.umlageschluessel
    || neueEinheit !== (zeile.data.einheit_id ?? null)
    || (mitAnteilen && !behaeltAnteile);
  // Wird die Zeile erst jetzt umgelegt, stand sie in keinem Ergebnis eines
  // Mieters, und die Fassungen ihrer Jahre fehlt sie (Durchsicht der
  // Einreichung, Befund 2).
  const warUmgelegt = zeile.data.umlageschluessel !== null && zeile.data.umlageschluessel !== 'nicht_umlagefaehig';
  const hinein = aendertUmlage && !warUmgelegt && neu !== 'nicht_umlagefaehig'
    ? await jahreDerZeile(angemeldet, { id: positionId, beleg_id: String(zeile.data.beleg_id), objekt_id: zeile.data.objekt_id })
    : [];
  if (!Array.isArray(hinein)) return hinein;
  const getroffen = aendertUmlage
    ? await ladeGetroffeneFassungen(angemeldet, zeile.data.objekt_id, [positionId], hinein)
    : [];
  if (!Array.isArray(getroffen)) return getroffen;

  // Die Wohnung der Direktzuordnung faellt weg, sobald ein anderer Schluessel
  // gilt: sie steht in derselben Zeile und bedeutet nur bei `direktzuordnung`
  // etwas. Bliebe sie stehen, zeigte die Zeile auf eine Wohnung, die mit ihr
  // nichts mehr zu tun hat.
  //
  // Was hier gesetzt wird, hat der Vermieter gewaehlt (ADR 0254): die
  // Herkunft wird `vermieter`, und eine Durchsicht ist nicht mehr noetig.
  //
  // Eine Bestaetigung, dass eine nie umlagefaehige Kostenart trotzdem
  // verteilt wird (ADR 0288), galt dem Schluessel von vorher und faellt mit
  // ihm. Sonst wuerde eine Zeile, die einmal bestaetigt, dann auf „nicht
  // umlagefaehig“ und spaeter versehentlich zurueckgestellt wurde, still
  // verteilt.
  //
  // Bei einer Kostenart mit Rueckfrage ist der neue Schluessel zugleich die
  // neue Antwort (ADR 0317, Punkt 5): wer die Hauswartzeile hier auf
  // „Wohnflaeche“ stellt, hat entschieden, dass sie verteilt wird. Bei jeder
  // anderen Kostenart bleibt die Spalte, wie sie ist.
  const antwort = antwortZumSchluessel(art.data?.code ?? '', neu);
  const gesetzt = await client.from('kostenposition')
    .update({
      umlageschluessel: neu,
      einheit_id: neueEinheit,
      schluessel_herkunft: 'vermieter',
      schluessel_durchgesehen_am: null,
      umlage_bestaetigt_am: null,
      ...(antwort !== null ? { klaerung_antwort: antwort } : {}),
    })
    .eq('id', positionId)
    .select('id, beleg_id, umlageschluessel').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Position ändern: ${gesetzt.error.message}`);
  if (!gesetzt.data) {
    return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  }
  // Ein anderer Schluessel oder eine Einheit: die Anteile gelten nicht mehr.
  if (mitAnteilen && !behaeltAnteile) {
    const weg = await client.from('kostenposition_anteil').delete().eq('kostenposition_id', positionId);
    if (weg.error) return fehler('serverfehler', `Anteile je Einheit entfernen: ${weg.error.message}`);
  }

  return {
    ok: true,
    id: gesetzt.data.id,
    beleg_id: gesetzt.data.beleg_id,
    umlageschluessel: gesetzt.data.umlageschluessel as Umlageschluessel,
    umlagefaehig: gesetzt.data.umlageschluessel !== 'nicht_umlagefaehig',
    freigegebene_fassungen: getroffen,
  };
}

/**
 * Die Jahre der geltenden Staende des Objekts, in die eine Kostenzeile
 * faellt, nach derselben Regel wie die Abrechnung
 * (`belegImAbrechnungszeitraum`): beim Abflussprinzip das Jahr der Zahlung
 * des Belegs, beim Leistungsprinzip der Leistungszeitraum dieser Zeile.
 * Schreibt nichts. ADR 0287.
 */
export async function jahreDerZeile(
  angemeldet: Angemeldet,
  zeile: { id: string; beleg_id: string; objekt_id: string },
): Promise<number[] | Fehler> {
  const { client } = angemeldet;
  const staende = await client.from('abrechnung')
    .select('zeitraum_von, zeitraum_bis').eq('objekt_id', zeile.objekt_id).neq('status', 'ersetzt');
  if (staende.error) return fehler('serverfehler', `Abrechnungen lesen: ${staende.error.message}`);
  if (staende.data.length === 0) return [];
  const [objekt, beleg, alle] = await Promise.all([
    client.from('objekt').select('abrechnungsprinzip').eq('id', zeile.objekt_id).maybeSingle(),
    client.from('beleg')
      .select('zahlungsdatum, bezahlt_im_monat, bezahlt_im_jahr, rechnungsdatum, geltende_art').eq('id', zeile.beleg_id).maybeSingle(),
    client.from('kostenposition')
      .select('id, leistungszeitraum_von, leistungszeitraum_bis, umlageschluessel').eq('beleg_id', zeile.beleg_id),
  ]);
  if (objekt.error) return fehler('serverfehler', `Objekt lesen: ${objekt.error.message}`);
  if (beleg.error) return fehler('serverfehler', `Beleg lesen: ${beleg.error.message}`);
  if (alle.error) return fehler('serverfehler', `Kostenzeilen lesen: ${alle.error.message}`);
  if (!beleg.data) return [];
  // Ohne Prinzip (ADR 0353) faellt der Beleg in kein Jahr, und es gibt keine
  // Abrechnung, die er beruehrt.
  const prinzip = objekt.data?.abrechnungsprinzip ?? null;
  const zeilen = prinzip === 'abfluss' ? alle.data : alle.data.filter((z) => String(z.id) === zeile.id);
  return staende.data
    .filter((a) => belegImAbrechnungszeitraum(prinzip, beleg.data!, zeilen, { von: a.zeitraum_von, bis: a.zeitraum_bis }))
    .map((a) => Number(String(a.zeitraum_von).slice(0, 4)));
}

// --- Nie umlagefaehig und trotzdem verteilt, ADR 0288 -----------------------
//
// Steht eine Kostenart, die nie umlagefaehig ist, auf einem verteilenden
// Schluessel, haelt die Abrechnung an (`nicht_umlagefaehig_verteilt`). Der
// eine Ausweg ist, die Zeile auf `nicht_umlagefaehig` zu stellen
// (`aenderePosition`), der andere diese Bestaetigung: die Zeile wird
// trotzdem verteilt, etwa weil ein Gewerbevertrag es vorsieht.

export type Umlagebestaetigung = {
  ok: true;
  id: string;
  beleg_id: string;
  umlage_bestaetigt_am: string;
} & Umlagewarnung;

/**
 * Setzt `umlage_bestaetigt_am` an einer Kostenzeile.
 *
 * Verweigert, wo die Kostenart nicht nie umlagefaehig ist oder die Zeile gar
 * nicht verteilt wird: dort haelt nichts an, und eine Bestaetigung stuende als
 * Aussage da, die niemand verlangt hat und die spaeter still wirken wuerde.
 * Ein Zeitpunkt, der schon steht, bleibt stehen; das erste Mal ist die Spur.
 * Wechselt der Schluessel, faellt sie (`aenderePosition`).
 */
export async function bestaetigeUmlage(
  angemeldet: Angemeldet,
  positionId: string,
): Promise<Umlagebestaetigung | Fehler> {
  const { client } = angemeldet;
  const zeile = await client.from('kostenposition')
    .select('id, beleg_id, kostenart_id, umlageschluessel, umlage_bestaetigt_am').eq('id', positionId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Position lesen: ${zeile.error.message}`);
  if (!zeile.data) return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  if (zeile.data.umlageschluessel === null || zeile.data.umlageschluessel === 'nicht_umlagefaehig') {
    return absage('zustand_unmoeglich', 'kostenzeile_nicht_umgelegt', {});
  }
  // Die Kostenart vor dem Zeitpunkt: die Antwort traegt die Daten der
  // Warnung auch, wenn schon bestaetigt war (ADR 0316, Punkt 2).
  // Eine Zeile ohne Kostenart traegt immer `nicht_umlagefaehig` (Migration
  // 0160) und kam oben nicht an.
  const art = await client.from('kostenart').select('code, umlagefaehigkeit, rechtsgrundlage')
    .eq('id', zeile.data.kostenart_id!).maybeSingle();
  if (art.error) return fehler('serverfehler', `Kostenart lesen: ${art.error.message}`);
  const warnung = umlagewarnung(art.data);
  if (zeile.data.umlage_bestaetigt_am !== null) {
    return { ok: true, id: zeile.data.id, beleg_id: zeile.data.beleg_id, umlage_bestaetigt_am: zeile.data.umlage_bestaetigt_am, ...warnung };
  }

  if (art.data?.umlagefaehigkeit !== 'nein') {
    return absage('zustand_unmoeglich', 'kostenart_nicht_nie_umlagefaehig', {});
  }

  const gesetzt = await client.from('kostenposition')
    .update({ umlage_bestaetigt_am: new Date().toISOString() })
    .eq('id', positionId)
    .select('id, beleg_id, umlage_bestaetigt_am').maybeSingle();
  if (gesetzt.error) return fehler('serverfehler', `Position ändern: ${gesetzt.error.message}`);
  if (!gesetzt.data || gesetzt.data.umlage_bestaetigt_am === null) {
    return absage('position_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'position' });
  }
  return { ok: true, id: gesetzt.data.id, beleg_id: gesetzt.data.beleg_id, umlage_bestaetigt_am: gesetzt.data.umlage_bestaetigt_am, ...warnung };
}

// --- Die gesammelte Durchsicht der Schluessel, ADR 0254 ---------------------
//
// Ein Schluessel aus der alten Abrechnung gilt erst nach der Durchsicht in der
// Abrechnung als bestaetigt (Punkt 4). Die Durchsicht zeigt alle Kostenzeilen
// des Zeitraums (`ladeEntwuerfe`, Feld `positionen`), der Vermieter aendert,
// was nicht stimmt (`aenderePosition`), und bestaetigt den Rest auf einmal.
//
// **So knapp wie moeglich:** ein Rumpf mit den Kennungen, die er gesehen hat,
// und eine Spalte, die gesetzt wird. Ausdruecklich die Kennungen und nicht
// "alles dieses Jahres": was nach dem Oeffnen dazugekommen ist, hat er nicht
// gesehen, und das soll weiter anhalten.

/** Was am Rumpf der Durchsicht nicht stimmt. Rein. */
export function durchsichtmaengel(eingang: SchluesseldurchsichtEingang): string[] {
  const ids: unknown = (eingang as { position_ids?: unknown } | null)?.position_ids;
  if (!Array.isArray(ids) || ids.length === 0) {
    return ['position_ids fehlt oder ist leer: welche Kostenzeilen wurden durchgesehen?'];
  }
  if (!ids.every((id) => typeof id === 'string' && KENNUNG.test(id))) {
    return ['position_ids enthält etwas, das keine Kennung einer Kostenzeile ist.'];
  }
  return [];
}

/** Die Form einer Kennung (uuid). Was ihr nicht folgt, wird abgewiesen, bevor die Datenbank es sieht. */
const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Bestaetigt die Durchsicht der genannten Kostenzeilen eines Objekts.
 *
 * Seit ADR 0368 haelt nichts mehr an der Durchsicht: der Zeitpunkt wird noch
 * gespeichert, aber nicht mehr gelesen. Der Weg bleibt, bis die Oberflaeche
 * ihn nicht mehr ruft; was unten "haelt an" heisst, galt bis dahin.
 *
 * Gesetzt wird `schluessel_durchgesehen_am` an jeder genannten Zeile, deren
 * Schluessel aus der alten Abrechnung stammt und die noch nicht durchgesehen
 * ist -- nur dort haelt er an, und ein zweiter Aufruf ueberschreibt den
 * ersten Zeitpunkt nicht. Diese Zeilen kommen in `vermerkt` zurueck und
 * stehen im Protokoll. Eine Zeile ohne Schluessel hat nichts durchzusehen
 * und haelt weiter an; sie kommt in `ohne_schluessel` zurueck und wird weder
 * markiert noch vermerkt. Eine Kennung, die nicht zu diesem Objekt gehoert,
 * weist alles ab: still nur einen Teil zu bestaetigen, hiesse etwas als
 * gesehen zu fuehren, das der Vermieter woanders vermutet.
 *
 * Bis zum 2026-10-05 hielt ein Stand, der nicht mehr Entwurf war, die
 * Durchsicht seines Zeitraums auf (Festlegung nach der Durchsicht, B4), wie
 * die anderen Schreibwege an einem Beleg. Seit ADR 0287 sperrt eine
 * freigegebene Abrechnung keinen davon. Die Durchsicht aendert keinen Betrag
 * und keinen Schluessel, also trifft sie auch keine Fassung, und einen
 * Hinweis gibt es hier nicht.
 */
export async function bestaetigeSchluesseldurchsicht(
  angemeldet: Angemeldet,
  objektId: string,
  eingang: SchluesseldurchsichtEingang,
): Promise<SchluesseldurchsichtBestaetigt | MaengelGefunden | Fehler> {
  const gefunden = durchsichtmaengel(eingang);
  if (gefunden.length > 0) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden,
    };
  }
  const ids = [...new Set(eingang.position_ids)];

  const zeilen = await angemeldet.client.from('kostenposition')
    .select('id, beleg_id, umlageschluessel, schluessel_herkunft, schluessel_durchgesehen_am')
    .eq('objekt_id', objektId).in('id', ids);
  if (zeilen.error) return fehler('serverfehler', `Kostenzeilen lesen: ${zeilen.error.message}`);
  if (zeilen.data.length !== ids.length) {
    return absage('position_nicht_gefunden', 'kostenzeilen_fehlen', {}, 'position_ids');
  }

  const offen = zeilen.data
    .filter((z) => z.umlageschluessel !== null && z.schluessel_herkunft === 'eigene_abrechnung'
      && z.schluessel_durchgesehen_am === null)
    .map((z) => z.id).sort();
  const ohne = zeilen.data.filter((z) => z.umlageschluessel === null).map((z) => z.id).sort();
  if (offen.length > 0) {
    const gesetzt = await angemeldet.client.from('kostenposition')
      .update({ schluessel_durchgesehen_am: new Date().toISOString() })
      .in('id', offen).eq('objekt_id', objektId).is('schluessel_durchgesehen_am', null);
    if (gesetzt.error) return fehler('serverfehler', `Durchsicht vermerken: ${gesetzt.error.message}`);
  }
  return { ok: true, objekt_id: objektId, durchgesehen: offen.length, vermerkt: offen, ohne_schluessel: ohne };
}
