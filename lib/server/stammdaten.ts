// Objekte, Wohnungen und Mietverhaeltnisse, ADR 0064.
//
// Die Oberflaeche schickt und erwartet einen **Baum**: Objekt > Wohnung >
// Mietverhaeltnis > Stufen. Die Datenbank fuehrt fuenf Tabellen mit
// Fremdschluesseln. Hier wird das eine in das andere umgesetzt, und zwar
// unmittelbar — dasselbe Argument wie in ADR 0047 fuer die Abrechnung: der
// Umweg ueber eine dritte Form macht aus ganzen Cent Zeichenketten und zurueck.
//
// **Zwei Regeln, die den ganzen Aufbau erklaeren.**
//
// 1. Eine Wohnung mit `id` bleibt dieselbe Zeile. Sie zu loeschen und neu
//    anzulegen waere kuerzer und falsch: `mietverhaeltnis` haengt an ihr,
//    `abrechnung_position` haengt am Mietverhaeltnis, und ein freigegebener
//    Stand darf nicht verschwinden, weil jemand eine Zimmerzahl berichtigt.
//
// 2. Ueber PostgREST gibt es keine Transaktion ueber mehrere Aufrufe. Beim
//    Anlegen eines Objekts wird deshalb zurueckgebaut: geht ein Schritt
//    schief, faellt das Objekt, und die Kaskade nimmt alles mit. Dasselbe
//    Muster wie in ADR 0052. Die Mietverhaeltnisse einer Wohnung schreiben
//    seit ADR 0397 in einem Zug, als eine Transaktion in der Datenbank
//    (`Schreibplan`, Migration 0139).
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers. Es gibt hier
// keinen Dienstschluessel und keine Abfrage, die einen braeuchte.

import { alleMieter, ersterHauptmieter, mieterJeMietverhaeltnis } from './mieter.ts';
import { zahlungskontoAusZeile } from './zahlungskonto.ts';
import { anteilsvorschlaege, mitWohnungDesBlattes, type GeleseneAnteile } from '../anteilsvorschlag.ts';
import { freierMangel, mangel, type Mangel } from '../meldungen.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import { bisZumEnde, mitEnde, sonstigeMieteJeStichtag } from '../mietanpassung.ts';
import { herkunftDerStufe } from '../betragsherkunft.ts';
import { ladeReihe, planeAbgleich } from './reihe.ts';
import { aehnlicheAnschriften, anschriftBelegt, vereinheitlichteAnschrift } from '../anschrift.ts';
import { aktuellesMietverhaeltnis, istBeendet } from '../beleg/wiedererkennung.ts';
import { istDatum } from '../beleg/pruefung.ts';
import { waehlePerson, type Aenderung, type Person } from '../beleg/personen.ts';
import { heute } from './wiedererkennung.ts';
import { abrechnungsjahr } from '../eigene-abrechnung-zusammenfassung.ts';
import { dateienImOrdner, holeZurueck, legeBeiseite } from './beiseite.ts';
import { abrechnungsjahrWiderspruch, herkunftAus, type Wirtschaftsjahrherkunft } from './abrechnungsjahr.ts';
import { flaechenabweichung, type Flaechenbedenken } from '../wohnflaeche.ts';
import { vorauszahlungsvergleich, type AbrechnungFuerVergleich } from '../vorauszahlungsvergleich.ts';
import { behalteneFlaeche, wohnungenDerAbrechnungen, type Einheitsdaten } from './wohnung-der-abrechnung.ts';
import { createHash } from 'node:crypto';
import type {
  AnschriftGeprueft, Anschriftsfrage, Einheit, EinheitEntfernenFrage, Einheitseingabe, Einheitsvermerk, EinObjekt, Erledigt,
  Fehler, Messdienstnummer, MaengelGefunden, MitgehendesMietverhaeltnis,
  Mieterrolle, Mieterzeile, Mietsacheneingabe, Mietverhaeltnis, Mietverhaeltnisentfernung,
  Mietverhaeltniseingabe, Objekt, Objektaenderung, Objekte, Personenherkunft,
} from '../vertrag.ts';
import { GARAGENPAUSCHALE } from '../katalog.ts';
import { garagenAmEnde, istGarage, ohneGaragen, type VerbundeneGarage } from '../garage.ts';
import { planeEnde } from './mietende.ts';
import { absageZu, neueKennung, Schreibplan, type Zugfehler } from './schreibplan.ts';
import { eigentuemergemeinschaftBeimSpeichern } from './eigentuemergemeinschaft.ts';
import { stufenAusEigenenAbrechnungen } from './vorauszahlungsherkunft.ts';
import { profilFehlt } from './upload.ts';
import { stufenschluessel } from '../vorauszahlungsherkunft.ts';
import { grundmieteAmBeginn, kautionsgrenzeCent, kautionUeberGrenze } from '../kaution.ts';
import { centZuEuro } from '../geld-text.ts';
import { vermerkeOhneSachen, type Vermerkangaben } from '../vermerkverbrauch.ts';
import { istThermeWartung, type ThermeWartung } from '../zentralanlage.ts';
import { heizkostenhinweis } from './zentralheizung.ts';

// Weitergereicht, damit die Durchreichen unter app/api/ sie bekommen: nach
// ADR 0045, Pruefung 3 duerfen sie ausschliesslich aus lib/server/ und next/
// importieren, und das gilt auch fuer einen reinen Typimport.
export type { Anschriftsfrage, Objektaenderung, Mietverhaeltniseingabe, Mietverhaeltnisentfernung };

export type Objektantwort = EinObjekt | MaengelGefunden | EinheitEntfernenFrage | Fehler;
export type Objektliste = Objekte | Fehler;
export type Loeschantwort = Erledigt | Fehler;

// --- Umsetzung: Zeile zu Baum ------------------------------------------------
//
// `numeric` kommt als Zeichenkette aus Postgres, nicht als Zahl. Der Treiber
// gibt sie bewusst so zurueck, weil eine Gleitkommazahl den Wert veraendern
// koennte. Fuer Flaechen und Anteile ist das richtig; sie sind hier Zahlen,
// weil die Oberflaeche mit ihnen rechnet und nicht mit Cent.

function zahl(wert: unknown): number | null {
  if (wert === null || wert === undefined) return null;
  const n = typeof wert === 'number' ? wert : Number(wert);
  return Number.isFinite(n) ? n : null;
}

function ganz(wert: unknown): number {
  const n = zahl(wert);
  return n === null ? 0 : Math.trunc(n);
}

/**
 * Die Kaltmiete, die heute gilt.
 *
 * Seit Migration 0028 ist sie eine Zeitreihe: eine Mieterhoehung nach § 558 BGB
 * gilt ab ihrem Stichtag und nicht rueckwirkend. Der Vertrag nach aussen fuehrt
 * bis auf weiteres **einen** Betrag, und das ist der heute geltende.
 *
 * Das ist ausdruecklich eine Verkuerzung. Wer den Rueckstand eines Mieters ueber
 * zwei Jahre rechnet, braucht die ganze Reihe, so wie es die Vorauszahlungen
 * schon vormachen. Bis die Oberflaeche sie fuehrt, steht hier der eine Wert.
 * Siehe ADR 0075, Offene Punkte.
 *
 * **Die Verkuerzung betrifft nicht nur das Lesen, und der Schreibweg ist der
 * gefaehrlichere.** Gemeldet von Nico an PR #39.
 *
 * ersetzeMietverhaeltnisse() loescht die Mietverhaeltnisse der Wohnung und legt
 * sie neu an. kaltmiete_zeitraum haengt mit `on delete cascade` daran, also
 * geht die ganze Reihe mit; legeMietverhaeltnisAn() schreibt danach **eine**
 * Stufe, gueltig ab Vertragsbeginn. Geladen wurde die heute geltende Miete,
 * zurueckgeschrieben wird sie als die von Anfang an.
 *
 * Ein gewoehnliches Speichern der Wohnung ebnet die Historie damit ein und
 * macht den aktuellen Betrag rueckwirkend -- genau der Fehler, den ADR 0075
 * beheben soll. Die Sperre `bereits_freigegeben` faengt das nicht: sie haengt
 * an abrechnung_position, und die Kaltmiete geht in keine
 * Betriebskostenabrechnung ein.
 *
 * Warum die beiden anderen Zeitreihen den Umlauf ueberleben und diese nicht:
 * `vorauszahlungen` und `personenzahlen` stehen in der Schnittstelle als
 * **Listen von Stufen**, `kaltmiete_cent` als einzelner Betrag. Was die
 * Schnittstelle nicht fuehren kann, kann sie auch nicht zurueckgeben.
 *
 * Heute ist der Schaden latent: ueber die Oberflaeche entsteht gar keine
 * zweite Stufe. Er wird real, sobald etwas eine anlegt -- und das ist der
 * Zweck der Tabelle. Der Weg heraus ist Issue #44.
 *
 * Genommen wird die letzte Stufe, die begonnen hat. Liegt die erste noch in der
 * Zukunft -- ein Vertrag, der noch nicht laeuft --, ist es die erste: eine
 * Miete von null zu melden waere schlechter als die kuenftige zu nennen.
 */
/**
 * Die Mietstufe, die heute gilt. Hat noch keine begonnen, die erste.
 *
 * Gibt die ganze Zeile zurueck und nicht einen Betrag: seit Migration 0044
 * stehen zwei Betraege darin, Grundmiete und sonstige Miete, und sie gehoeren
 * derselben Stufe. Zweimal zu suchen hiesse, sie auseinanderlaufen zu lassen.
 */
function geltendeStufe(
  km: Record<string, unknown>[],
  mietverhaeltnisId: string,
): Record<string, unknown> | null {
  const tag = heute();
  const eigene = km.filter((k) => k.mietverhaeltnis_id === mietverhaeltnisId);
  if (eigene.length === 0) return null;
  const begonnen = eigene.filter((k) => String(k.gueltig_ab) <= tag);
  return begonnen.length ? begonnen[begonnen.length - 1] : eigene[0];
}

function alsMietverhaeltnis(
  zeile: Record<string, unknown>,
  vz: Record<string, unknown>[],
  pz: Record<string, unknown>[],
  km: Record<string, unknown>[],
  mieter: Mieterzeile[],
  ms: Record<string, unknown>[] = [],
  msb: Record<string, unknown>[] = [],
  /** Je `mietverhaeltnis|stichtag` das Datum des Schreibens einer geltenden Anpassung. ADR 0236. */
  schreiben: ReadonlyMap<string, string | null> = new Map(),
  /** Je Beleg einer eigenen Abrechnung ihr Jahr, fuer die Herkunft einer Personenzahl. ADR 0323. */
  jahrJeBeleg: ReadonlyMap<string, string | null> = new Map(),
  /** Je `mietverhaeltnis|stichtag` die eigene Abrechnung, aus der die Vorauszahlung stammt (ADR 0325, #919). */
  ausAbrechnung: ReadonlyMap<string, Personenherkunft> = new Map(),
): Mietverhaeltnis {
  const id = String(zeile.id);
  const herkunft = (z: Record<string, unknown>) => herkunftDerStufe(z, schreiben.get(`${id}|${String(z.gueltig_ab)}`) ?? null);
  const gilt = geltendeStufe(km, id);
  // Der Betrag haengt an der Stufe, die Oberflaeche kennt aber Stichtage.
  // Hier wird zurueckuebersetzt, damit hin und zurueck dieselbe Form hat.
  const tagJeStufe = new Map(km.map((k) => [String(k.id), String(k.gueltig_ab)]));
  return {
    id,
    einheit_id: String(zeile.einheit_id),
    // Seit Migration 0038 an der Zeile und mit `select('*')` schon gelesen;
    // bis zum 2026-09-24 fiel es erst hier heraus. Issue #387.
    beleg_id: (zeile.beleg_id as string | null) ?? null,
    bezeichnung: '',
    // Beides nebeneinander, solange die Oberflaeche die Liste nicht fuehrt:
    // `hauptmieter` bleibt gefuellt, damit sie nicht bricht. → ADR 0142
    hauptmieter: ersterHauptmieter(mieter),
    mieter,
    beginn: String(zeile.beginn),
    ende: (zeile.ende as string | null) ?? null,
    // Das Ende ist der spaetestmoegliche Tag, nicht der Auszugstag (ADR 0336).
    ende_vorlaeufig: zeile.ende_vorlaeufig === true,
    // Die Verbindung einer Garage zur Wohnung (ADR 0346).
    verbunden_mit: (zeile.verbunden_mit as string | null) ?? null,
    // Die Antwort zu Wartung und Schornsteinfeger der eigenen Therme (ADR 0487, Punkt 2).
    wartung_eigene_therme: istThermeWartung(zeile.wartung_eigene_therme) ? zeile.wartung_eigene_therme : null,
    kaltmiete_cent: ganz(gilt?.betrag_cent ?? 0),
    sonstige_miete_cent: ganz(gilt?.sonstige_miete_cent ?? 0),
    sonstige_miete_bezeichnung: (zeile.sonstige_miete_bezeichnung as string | null) ?? null,
    kaltmieten: km.filter((k) => k.mietverhaeltnis_id === id).map((k) => ({
      id: String(k.id),
      mietverhaeltnis_id: id,
      gueltig_ab: String(k.gueltig_ab),
      gueltig_bis: (k.gueltig_bis as string | null) ?? null,
      betrag_cent: ganz(k.betrag_cent),
      sonstige_miete_cent: ganz(k.sonstige_miete_cent ?? 0),
      erfasst_am: String(k.erstellt_am),
      ...herkunft(k),
    })),
    mietsachen: ms
      .filter((s) => String(s.mietverhaeltnis_id) === id)
      .map((s) => ({
        art_code: String(s.art_code),
        bezeichnung: (s.bezeichnung as string | null) ?? null,
        // Seit Migration 0132 (#927, #1150).
        nummer: (s.nummer as string | null | undefined) ?? null,
        betraege: msb
          .filter((b) => String(b.mietsache_id) === String(s.id))
          .map((b) => ({
            gueltig_ab: tagJeStufe.get(String(b.stufe_id)) ?? '',
            betrag_cent: ganz(b.betrag_cent),
          }))
          // Ein Betrag an einer Stufe, die hier nicht mitgelesen wurde, hat
          // keinen Stichtag. Er wird ausgelassen und nicht mit leerem Datum
          // weitergereicht -- sonst schriebe ihn der Rueckweg als neue Zeile.
          .filter((b) => b.gueltig_ab !== '')
          // Nach Stichtag, wie die Stufen selbst. Die Tabelle hat keine
          // Reihenfolge, und seit Stufen abgeglichen statt neu geschrieben
          // werden, liegen ihre Zeilen nicht mehr zufaellig in dieser.
          .sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab)),
      })),
    kaution_cent: ganz(zeile.kaution_cent),
    vorauszahlungen: vz.filter((v) => v.mietverhaeltnis_id === id).map((v) => ({
      id: String(v.id),
      mietverhaeltnis_id: id,
      gueltig_ab: String(v.gueltig_ab),
      gueltig_bis: (v.gueltig_bis as string | null) ?? null,
      betriebskosten_cent: ganz(v.betriebskosten_cent),
      heizkosten_cent: ganz(v.heizkosten_cent),
      erfasst_am: String(v.erstellt_am),
      ...herkunft(v),
      // Nur an einer Stufe aus einem Schreiben: eine, die der Vermieter
      // danach von Hand geaendert hat, stammt nicht mehr aus der Abrechnung.
      aus_abrechnung: v.herkunft === 'schreiben'
        ? ausAbrechnung.get(stufenschluessel(id, String(v.gueltig_ab))) ?? null : null,
    })),
    personenzahlen: pz.filter((p) => p.mietverhaeltnis_id === id).map((p) => ({
      id: String(p.id),
      mietverhaeltnis_id: id,
      gueltig_ab: String(p.gueltig_ab),
      gueltig_bis: (p.gueltig_bis as string | null) ?? null,
      personen_hundertstel: ganz(p.personen_hundertstel),
      aus_abrechnung: p.aus_beleg_id == null ? null : {
        beleg_id: String(p.aus_beleg_id),
        jahr: jahrJeBeleg.get(String(p.aus_beleg_id)) ?? null,
      },
    })),
  };
}

/**
 * Das Jahr jeder eigenen Abrechnung, aus der eine Personenzahl still
 * eingetragen ist (ADR 0323), je Beleg. Nur wenn es eine solche Stufe gibt;
 * sonst keine Abfrage. Faellt sie aus, steht die Herkunft ohne Jahr da: daran
 * haengt nichts, was angehalten werden muesste.
 */
async function jahreDerHerkunft(
  angemeldet: Angemeldet,
  pz: readonly Record<string, unknown>[],
): Promise<Map<string, string | null>> {
  const belege = [...new Set(pz.map((p) => p.aus_beleg_id).filter((b): b is string => typeof b === 'string'))];
  const jahre = new Map<string, string | null>();
  if (belege.length === 0) return jahre;
  const gelesen = await angemeldet.client.from('eigene_abrechnung')
    .select('beleg_id, zeitraum_von, zeitraum_bis').in('beleg_id', belege);
  if (gelesen.error) {
    console.error(`Herkunft der Personenzahl lesen: ${gelesen.error.message}`);
    return jahre;
  }
  for (const a of gelesen.data) jahre.set(a.beleg_id, abrechnungsjahr(a.zeitraum_von, a.zeitraum_bis));
  return jahre;
}

// --- Lesen -------------------------------------------------------------------

/**
 * Alle Objekte des Nutzers, vollstaendig.
 *
 * Sechs Abfragen und kein Join ueber alles: die Zugriffsregeln greifen je
 * Tabelle, und sechs flache Abfragen sind leichter zu lesen als eine
 * geschachtelte Auswahl, deren Form sich beim naechsten Feld aendert. Die
 * Zahl der Zeilen ist bei einem Kleinvermieter zweistellig.
 */
/** Der Vergleich der Vorauszahlung fuer ein Mietverhaeltnis (ADR 0335, Punkt 3). */
function vergleichFuer(m: Mietverhaeltnis, abrechnungen: readonly AbrechnungFuerVergleich[]) {
  return vorauszahlungsvergleich(
    { einheit_id: m.einheit_id, beginn: m.beginn, ende: m.ende ?? null },
    m.vorauszahlungen.map((v) => ({
      abTag: v.gueltig_ab, betriebskostenCent: v.betriebskosten_cent, heizkostenCent: v.heizkosten_cent,
    })),
    abrechnungen,
  );
}

/**
 * Der Hinweis auf eine Kaution ueber drei Grundmieten, nur bei Wohnraum
 * (ADR 0167, Regel in lib/kaution.ts). Gemessen an der Grundmiete am
 * Mietbeginn, also an der fruehesten Stufe der Reihe, wie es die Maske bis
 * zum 2026-10-16 selbst tat; ohne Reihe an der Kaltmiete des Mietverhaeltnisses.
 * Ein Hinweis, kein Hindernis: er haelt kein Speichern an (#1178, Punkt 2).
 */
export function kautionshinweis(
  m: Pick<Mietverhaeltnis, 'beginn' | 'kaution_cent' | 'kaltmiete_cent' | 'kaltmieten'>,
  nutzungsart: string | null | undefined,
): Mangel | null {
  if (nutzungsart !== 'wohnen') return null;
  const grundmiete = m.kaltmieten && m.kaltmieten.length > 0
    ? grundmieteAmBeginn(m.kaltmieten.map((k) => ({ ab: k.gueltig_ab || m.beginn, cent: k.betrag_cent })))
    : m.kaltmiete_cent;
  if (!kautionUeberGrenze(m.kaution_cent, grundmiete)) return null;
  return mangel('kaution_ueber_drei_kaltmieten', {
    kaution: `${centZuEuro(m.kaution_cent)} €`,
    grenze: `${centZuEuro(kautionsgrenzeCent(grundmiete) as number)} €`,
  }, 'kaution_cent');
}

/**
 * Markiert das aktuelle Mietverhaeltnis einer Wohnung: das mit dem spaetesten
 * Beginn, der nicht nach heute liegt. Die Oberflaeche rechnet das nicht selbst
 * (ADR 0045). ADR 0213, Punkt 3.
 *
 * Und seit ADR 0223 jedes beendete: sein Ende liegt vor heute. Die
 * Oberflaeche zeigt es als "nicht mehr aktiv".
 */
function mitAktuellem(mvs: Mietverhaeltnis[]): Mietverhaeltnis[] {
  const tag = heute();
  const aktuell = aktuellesMietverhaeltnis(mvs, tag);
  return mvs.map((m) => ({ ...m, aktuell: m.id === aktuell, beendet: istBeendet(m.ende, tag) }));
}

/**
 * Die Abrechnungen ohne Wohnung mit der Wohnung, die ihr Blatt nennt, nur fuer
 * den Vorschlag der Anteile (#784, `mitWohnungDesBlattes`). Die Lage steht nur
 * in der Lesung. Faellt die Abfrage aus, bleibt es beim Vorschlag fuer das
 * Haus; daran haengt nichts, was angehalten werden muesste.
 */
async function mitGelesenerWohnung(
  angemeldet: Angemeldet,
  zeilen: GeleseneAnteile[],
  einheiten: readonly Record<string, unknown>[],
): Promise<GeleseneAnteile[]> {
  const ohne = [...new Set(zeilen.filter((z) => z.einheit_id === null && z.miteigentumsanteil_einheit !== null).map((z) => z.beleg_id))];
  if (ohne.length === 0) return zeilen;
  const lesungen = await angemeldet.client.from('beleg_extraktion')
    .select('beleg_id, vorschlag').in('beleg_id', ohne).order('erstellt_am');
  if (lesungen.error) return zeilen;
  // Die juengste Lesung je Blatt gilt; die Reihenfolge der Abfrage traegt das.
  const lage = new Map<string, string | null>();
  for (const l of lesungen.data as { beleg_id: string; vorschlag: { einheitBezeichnung?: string | null } | null }[]) {
    if (l.vorschlag !== null) lage.set(l.beleg_id, l.vorschlag.einheitBezeichnung ?? null);
  }
  // Ohne die Garagen: eine Abrechnung gehoert nie zu einer Garage (ADR 0346).
  return mitWohnungDesBlattes(zeilen, ohneGaragen(einheiten as (Record<string, unknown> & { nutzungsart?: string | null })[]).map((e) => ({
    id: String(e.id), objekt_id: String(e.objekt_id), bezeichnung: (e.bezeichnung as string | null) ?? '',
    wird_vermietet: e.wird_vermietet === true, etage: (e.etage as string | null) ?? null,
  })), lage);
}

export async function ladeObjektbaeume(angemeldet: Angemeldet): Promise<Objektliste> {
  const { client } = angemeldet;

  // Keine dieser Abfragen wartet auf eine andere, also gehen alle zugleich
  // hinaus: eine Rundreise statt neun hintereinander (Wunsch #449). Geprueft
  // wird danach in der bisherigen Reihenfolge, damit bei mehreren Fehlern
  // dieselbe Meldung kommt wie vorher.
  const [objekte, einheiten, mvs, vz, km, pz, ms, msb, mieterJeMv, anpassungen, anteile, eigene, hausgeld, vermerke, messdienstnummern] = await Promise.all([
    client.from('objekt').select('*').order('bezeichnung'),
    client.from('einheit').select('*').order('bezeichnung'),
    // Das juengste zuerst: bei mehreren Mietverhaeltnissen einer Wohnung steht
    // das neueste oben. Welches davon das aktuelle ist, sagt `aktuell` -- ein
    // Vertrag, der erst naechsten Monat beginnt, steht oben und ist es nicht.
    // ADR 0213, Punkt 3.
    client.from('mietverhaeltnis').select('*').order('beginn', { ascending: false }),
    client.from('vorauszahlung_zeitraum').select('*').order('gueltig_ab'),
    client.from('kaltmiete_zeitraum').select('*').order('gueltig_ab'),
    client.from('personenzahl_zeitraum').select('*').order('gueltig_ab'),
    // Was neben der Kaltmiete vereinbart ist, seit ADR 0181 als Liste. Beides
    // muss mit: ohne die Betraege kaeme die Maske mit einer Sache ohne Preis
    // zurueck, und `ersetzeMietverhaeltnisse` schriebe sie als solche fort.
    client.from('mietsache').select('*').order('erstellt_am').order('id'),
    client.from('mietsache_betrag').select('*'),
    alleMieter(angemeldet),
    // Das Datum des Schreibens je Stichtag, fuer "laut Mieterhoehung vom"
    // an der Stufe (ADR 0236). Es steht an der Anpassung und nicht an der
    // Stufe.
    // Das Dokument dazu sagt, ob die Stufe aus einer eigenen Abrechnung
    // stammt (ADR 0325, #919).
    client.from('mietanpassung').select('mietverhaeltnis_id, gilt_ab, schreiben_datum, beleg_id')
      .eq('ausgang', 'gilt').not('beleg_id', 'is', null),
    // Die Miteigentumsanteile, die die eigenen Abrechnungen nennen: ein
    // Vorschlag, wo Haus oder Wohnung noch keinen haben (ADR 0300).
    client.from('eigene_abrechnung')
      .select('objekt_id, einheit_id, beleg_id, zeitraum_von, zeitraum_bis, miteigentumsanteile_gesamt, miteigentumsanteil_einheit')
      .or('miteigentumsanteile_gesamt.not.is.null,miteigentumsanteil_einheit.not.is.null'),
    // Alle eigenen Abrechnungen: ihr Zeitraum fuer den Widerspruch im
    // Abrechnungsjahr, ihre Vorauszahlung fuer den Vergleich (ADR 0335).
    client.from('eigene_abrechnung')
      .select('objekt_id, einheit_id, beleg_id, zeitraum_von, zeitraum_bis, nutzung_von, nutzung_bis, vorauszahlung_cent, bezugsgroesse_einheit_m2'),
    // Die Hausgeldabrechnungen je Haus: sie gibt es nur in einer
    // Eigentuemergemeinschaft, und sie sind der einzige Vorschlag dafuer
    // (ADR 0337, Punkt 3). Nur das Kopfblatt.
    client.from('beleg').select('id, objekt_id')
      .eq('geltende_art', 'hausgeldabrechnung').is('teil_von', null).not('objekt_id', 'is', null),
    // Was ohne eigenen Betrag zur Wohnung gehoert (ADR 0339).
    client.from('einheit_vermerk').select('id, einheit_id, art_code, anzahl, nummer, bezeichnung, beleg_id')
      .order('erstellt_am').order('id'),
    // Die Nummern der Messdienste an der Wohnung (ADR 0340, Punkt 2).
    client.from('einheit_messdienstnummer').select('einheit_id, firma, nummer, stand_bis, beleg_id')
      .order('erstellt_am').order('id'),
  ]);

  if (objekte.error) return fehler('serverfehler', `Objekte lesen: ${objekte.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  if (vz.error) return fehler('serverfehler', `Vorauszahlungen lesen: ${vz.error.message}`);
  if (km.error) return fehler('serverfehler', `Kaltmieten lesen: ${km.error.message}`);
  if (pz.error) return fehler('serverfehler', `Personenzahlen lesen: ${pz.error.message}`);
  if (ms.error) return fehler('serverfehler', `Mitvermietetes lesen: ${ms.error.message}`);
  if (msb.error) return fehler('serverfehler', `Mitvermietetes lesen: ${msb.error.message}`);
  if (!(mieterJeMv instanceof Map)) return mieterJeMv;
  if (anpassungen.error) return fehler('serverfehler', `Mietanpassungen lesen: ${anpassungen.error.message}`);
  if (anteile.error) return fehler('serverfehler', `Miteigentumsanteile der Abrechnungen lesen: ${anteile.error.message}`);
  if (eigene.error) return fehler('serverfehler', `Eigene Abrechnungen lesen: ${eigene.error.message}`);
  if (hausgeld.error) return fehler('serverfehler', `Hausgeldabrechnungen lesen: ${hausgeld.error.message}`);
  const hausgeldJeObjekt = new Map<string, { beleg_id: string }>();
  for (const h of hausgeld.data as { id: string; objekt_id: string }[]) hausgeldJeObjekt.set(h.objekt_id, { beleg_id: h.id });
  if (vermerke.error) return fehler('serverfehler', `Vermerke lesen: ${vermerke.error.message}`);
  const vermerkZeilen = vermerke.data as (Einheitsvermerk & { einheit_id: string })[];
  if (messdienstnummern.error) return fehler('serverfehler', `Messdienstnummern lesen: ${messdienstnummern.error.message}`);
  const nummernZeilen = messdienstnummern.data as (Messdienstnummer & { einheit_id: string })[];
  const eigeneZeilen = (eigene.data as (AbrechnungFuerVergleich & { objekt_id: string; bezugsgroesse_einheit_m2: number | null })[]);
  // Die Abrechnungen ohne eingetragene Wohnung mit der Wohnung, die sie nach
  // ADR 0356, Punkt 1 meinen: Name, Lage, Zaehlung der Geschosse. Fuer den
  // Abgleich der Flaeche und den Vergleich der Vorauszahlung, nicht zum
  // Eintragen: an der Abrechnung bleibt, was sie traegt.
  const stand = await wohnungenDerAbrechnungen(angemeldet, eigeneZeilen, einheiten.data as Einheitsdaten[]);
  const eigeneMitWohnung = eigeneZeilen.map((a) => ({ ...a, einheit_id: stand.get(a.beleg_id)?.einheit_id ?? null }));
  const abrechnungJeBeleg = new Map(eigeneZeilen.map((a) => [a.beleg_id, a]));
  const herkunftDerFlaeche = (wert: unknown): Einheit['wohnflaeche_herkunft'] =>
    (wert === 'hand' || wert === 'vertrag' || wert === 'abrechnung' ? wert : null);
  const vorschlag = anteilsvorschlaege(await mitGelesenerWohnung(
    angemeldet, anteile.data as GeleseneAnteile[], einheiten.data as Record<string, unknown>[],
  ));
  // Nur wo nichts eingetragen ist. Ein eingetragener Anteil wird nie
  // ueberschrieben, auch nicht durch einen Vorschlag (ADR 0300).
  const ohneAnteil = (wert: number | null) => !(wert !== null && wert > 0);
  const schreibenJeStufe = new Map(anpassungen.data.map((a) => [`${a.mietverhaeltnis_id}|${a.gilt_ab}`, a.schreiben_datum]));
  const mvZeilen = mvs.data as Record<string, unknown>[];
  const vzZeilen = vz.data as Record<string, unknown>[];
  const pzZeilen = pz.data as Record<string, unknown>[];
  const kmZeilen = km.data as Record<string, unknown>[];
  const msZeilen = ms.data as Record<string, unknown>[];
  const msbZeilen = msb.data as Record<string, unknown>[];
  const [jahrJeBeleg, ausAbrechnung] = await Promise.all([
    jahreDerHerkunft(angemeldet, pzZeilen),
    stufenAusEigenenAbrechnungen(angemeldet, anpassungen.data.map((a) => ({
      mietverhaeltnis_id: String(a.mietverhaeltnis_id), gilt_ab: String(a.gilt_ab), beleg_id: a.beleg_id ?? null,
    }))),
  ]);

  const gebaut: Objekt[] = (objekte.data as Record<string, unknown>[]).map((o) => {
    const objektId = String(o.id);
    const meineEinheiten: Einheit[] = (einheiten.data as Record<string, unknown>[])
      .filter((e) => String(e.objekt_id) === objektId)
      .map((e) => {
        const einheitId = String(e.id);
        return {
          id: einheitId,
          objekt_id: objektId,
          bezeichnung: String(e.bezeichnung ?? ''),
          etage: (e.etage as string | null) ?? null,
          wohnflaeche_m2: zahl(e.wohnflaeche_m2),
          miteigentumsanteil: zahl(e.miteigentumsanteil),
          miteigentumsanteil_vorschlag: ohneAnteil(zahl(e.miteigentumsanteil))
            ? vorschlag.jeEinheit.get(einheitId) ?? null : null,
          zimmer: zahl(e.zimmer),
          nutzungsart: e.nutzungsart as Einheit['nutzungsart'],
          wird_vermietet: Boolean(e.wird_vermietet),
          hat_feuerstaette: Boolean(e.hat_feuerstaette),
          // Woran die Einheit haengt (ADR 0487); fehlt die Spalte, an beidem.
          an_zentralheizung: e.an_zentralheizung !== false,
          warmwasser_zentral: e.warmwasser_zentral !== false,
          wohnungsnummer: (e.wohnungsnummer as string | null) ?? null,
          // Eine andere Flaeche in der juengsten ganzjaehrigen eigenen
          // Abrechnung (ADR 0342, Punkt 3). Nur ein Hinweis. Mit der
          // gemerkten Antwort „behalten“ still, solange beide Zahlen bleiben
          // (ADR 0385, Punkt 3). Gefragt wird in Schritt 1 der Abrechnung
          // (Hinweis `wohnflaeche_weicht_ab`); das Feld bleibt, bis die
          // Objektseite es nicht mehr liest.
          wohnflaeche_abweichung: flaechenabweichung(
            zahl(e.wohnflaeche_m2) === null ? null : Math.round((zahl(e.wohnflaeche_m2) as number) * 100),
            eigeneMitWohnung.filter((a) => a.einheit_id === einheitId).map((a) => ({
              beleg_id: a.beleg_id, zeitraum_von: a.zeitraum_von, zeitraum_bis: a.zeitraum_bis,
              nutzung_von: a.nutzung_von, nutzung_bis: a.nutzung_bis,
              flaeche_hundertstel: a.bezugsgroesse_einheit_m2 === null ? null : Math.round(Number(a.bezugsgroesse_einheit_m2) * 100),
            })),
            behalteneFlaeche(e),
          ),
          // Woher die Flaeche stammt (ADR 0356, Punkt 2), bei einer eigenen
          // Abrechnung mit ihrem Zeitraum.
          wohnflaeche_herkunft: herkunftDerFlaeche(e.wohnflaeche_herkunft),
          wohnflaeche_aus: (() => {
            const a = typeof e.wohnflaeche_aus_beleg_id === 'string' ? abrechnungJeBeleg.get(e.wohnflaeche_aus_beleg_id) : undefined;
            return a === undefined ? null : { beleg_id: a.beleg_id, zeitraum_von: a.zeitraum_von, zeitraum_bis: a.zeitraum_bis };
          })(),
          // Still oder vom Vermieter uebernommen (Migration 0132, #1150); nur
          // bei einer Flaeche aus einer Abrechnung.
          wohnflaeche_uebernahme: herkunftDerFlaeche(e.wohnflaeche_herkunft) === 'abrechnung' && typeof e.wohnflaeche_still === 'boolean'
            ? { still: e.wohnflaeche_still, bedenken: bekannteBedenken(e.wohnflaeche_bedenken) }
            : null,
          vermerke: vermerkZeilen.filter((v) => v.einheit_id === einheitId)
            .map((v) => ({
              id: v.id, art_code: v.art_code, anzahl: v.anzahl, nummer: v.nummer, bezeichnung: v.bezeichnung, beleg_id: v.beleg_id,
            })),
          messdienstnummern: nummernZeilen.filter((n) => n.einheit_id === einheitId)
            .map((n) => ({ firma: n.firma, nummer: n.nummer, stand_bis: n.stand_bis, beleg_id: n.beleg_id })),
          mietverhaeltnisse: mitAktuellem(mvZeilen
            .filter((m) => String(m.einheit_id) === einheitId)
            .map((m) => alsMietverhaeltnis(
              m, vzZeilen, pzZeilen, kmZeilen, mieterJeMv.get(String(m.id)) ?? [],
              msZeilen, msbZeilen, schreibenJeStufe, jahrJeBeleg, ausAbrechnung,
            ))).map((m) => ({
              ...m,
              vorauszahlung_vergleich: vergleichFuer(m, eigeneMitWohnung),
              kaution_hinweis: kautionshinweis(m, e.nutzungsart as string | null),
              // Vorauszahlung Heizkosten ueber 0 € bei einer Einheit ohne Heizung und Warmwasser der Zentralanlage (ADR 0487, Punkt 10).
              heizkosten_hinweis: heizkostenhinweis(
                {
                  id: einheitId, bezeichnung: String(e.bezeichnung ?? ''),
                  an_zentralheizung: e.an_zentralheizung as boolean | null | undefined,
                  warmwasser_zentral: e.warmwasser_zentral as boolean | null | undefined,
                },
                m.vorauszahlungen.map((v) => ({ gueltig_ab: v.gueltig_ab, heizkosten_cent: v.heizkosten_cent })),
                { beginn: m.beginn, ende: m.ende ?? null },
              ),
            })),
        };
      });

    return {
      id: objektId,
      bezeichnung: String(o.bezeichnung ?? ''),
      strasse: String(o.strasse ?? ''),
      hausnummer: String(o.hausnummer ?? ''),
      plz: String(o.plz ?? ''),
      ort: String(o.ort ?? ''),
      /* Ohne Rueckfall auf 'keine'. Seit Migration 0049 darf die Spalte leer
         sein, und leer heisst "noch nicht gewaehlt" -- daraus 'keine' zu
         machen hiesse, im Namen des Vermieters zu behaupten, sein Haus habe
         keine gemeinsame Heizung. → ADR 0149 */
      heizungsart: (o.heizungsart ?? null) as Objekt['heizungsart'],
      warmwasser_verbunden: Boolean(o.warmwasser_verbunden),
      /* Ohne Rueckfall auf 0,7. Seit Migration 0045 darf die Spalte leer
         sein, und leer heisst "noch nicht gewaehlt" -- daraus stillschweigend
         das obere Ende der Spanne zu machen waere die Vorbelegung an einer
         Stelle, an der sie niemand sieht. → ADR 0128 */
      verbrauchsanteil_heizung: zahl(o.verbrauchsanteil_heizung),
      verbrauchsanteil_warmwasser: zahl(o.verbrauchsanteil_warmwasser),
      ist_wohngebaeude: Boolean(o.ist_wohngebaeude),
      baujahr: zahl(o.baujahr),
      // Leer heisst „noch offen“ und nie nein (ADR 0337, Punkt 1).
      ist_weg: o.ist_weg === null || o.ist_weg === undefined ? null : Boolean(o.ist_weg),
      ist_weg_vorschlag: o.ist_weg === null || o.ist_weg === undefined
        ? hausgeldJeObjekt.get(objektId) ?? null : null,
      // Wann der Vermieter geantwortet hat (ADR 0369, Punkt 6).
      ist_weg_beantwortet_am: (o.eigentuemergemeinschaft_beantwortet_am as string | null | undefined) ?? null,
      miteigentumsanteile_gesamt: zahl(o.miteigentumsanteile_gesamt),
      miteigentumsanteile_gesamt_vorschlag: ohneAnteil(zahl(o.miteigentumsanteile_gesamt))
        ? vorschlag.jeObjekt.get(objektId) ?? null : null,
      abrechnungsprinzip: o.abrechnungsprinzip as Objekt['abrechnungsprinzip'],
      zahlungskonto: zahlungskontoAusZeile(o),
      wirtschaftsjahr_beginn_monat: ganz(o.wirtschaftsjahr_beginn_monat),
      wirtschaftsjahr_beginn_tag: ganz(o.wirtschaftsjahr_beginn_tag),
      wirtschaftsjahr_herkunft: herkunftAus(o.wirtschaftsjahr_herkunft),
      wirtschaftsjahr_widerspruch: abrechnungsjahrWiderspruch(eigeneZeilen
        .filter((a) => a.objekt_id === objektId)
        .map((a) => ({ von: a.zeitraum_von, bis: a.zeitraum_bis }))),
      einheiten: meineEinheiten,
    };
  });

  return { ok: true, objekte: gebaut };
}

// --- Pruefung ----------------------------------------------------------------

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Was an den Angaben fehlt.
 *
 * Alle Maengel auf einmal, wie in `bestaetigen.ts` und `profil.ts`. Geprueft
 * wird, was die Datenbank ohnehin verlangt — nur mit einem Satz statt mit dem
 * Namen eines Constraints.
 */
export function maengelMitKennung(eingang: Objektaenderung): Mangel[] {
  const gefunden: Mangel[] = [];
  if (!eingang || typeof eingang !== 'object') return [freierMangel('Es wurde kein Objekt geschickt.')];

  if (!eingang.bezeichnung?.trim()) gefunden.push(mangel('angabe_fehlt', { angabe: 'objekt_bezeichnung' }, 'bezeichnung'));

  /* **Die Heizungsart steht hier nicht mehr.** Bis zum 2026-09-21 war sie die
     zweite Pflichtangabe. Sie darf seit Migration 0049 fehlen: kein Rechenweg
     liest sie, und im Mietvertrags-Onboarding hielt sie den Vermieter an
     einer Stelle auf, an der ein fremdes Dokument vor ihm liegt, in dem sie
     nicht steht. Gemeldet wird sie jetzt als offener Punkt am Haus
     (`offenePunkteObjekt`), nicht als Absage beim Speichern. → ADR 0149 */

  const monat = eingang.wirtschaftsjahr_beginn_monat;
  const tag = eingang.wirtschaftsjahr_beginn_tag;
  if (!Number.isInteger(monat) || monat < 1 || monat > 12) {
    gefunden.push(freierMangel('Der Beginn des Wirtschaftsjahres braucht einen Monat von 1 bis 12.', 'wirtschaftsjahr_beginn_monat'));
  }
  if (!Number.isInteger(tag) || tag < 1 || tag > 31) {
    gefunden.push(freierMangel('Der Beginn des Wirtschaftsjahres braucht einen Tag von 1 bis 31.', 'wirtschaftsjahr_beginn_tag'));
  }

  // Die Anteile stehen im Schema mit einem Check auf 0,50 bis 0,70 nach
  // § 7 HeizkostenV. Hier noch einmal, damit die Absage einen Satz nennt.
  //
  // **Fehlen duerfen sie**, seit Migration 0045: null heisst "noch nicht
  // gewaehlt", und gebraucht wird der Wert heute von keinem Rechenweg.
  // Geprueft wird nur, was dasteht. → ADR 0128
  for (const [wert, name, feld] of [
    [eingang.verbrauchsanteil_heizung, 'Heizung', 'verbrauchsanteil_heizung'],
    [eingang.verbrauchsanteil_warmwasser, 'Warmwasser', 'verbrauchsanteil_warmwasser'],
  ] as const) {
    if (wert === null || wert === undefined) continue;
    if (typeof wert !== 'number' || wert < 0.5 || wert > 0.7) {
      gefunden.push(freierMangel(`Der Verbrauchsanteil ${name} muss zwischen 0,50 und 0,70 liegen.`, feld));
    }
  }

  const einheiten = eingang.einheiten ?? [];
  einheiten.forEach((e, i) => {
    // Beim Namen, wo es einen gibt (ADR 0334, Punkt 4: sagen, wovon die Rede
    // ist); die Stelle im Formular nur, solange die Einheit keinen hat. #983.
    const name = e?.bezeichnung?.trim();
    const einheit = { ort: name ? `Einheit „${name}“` : `Einheit ${i + 1}`, pfad: `einheiten.${i + 1}.` };
    gefunden.push(...einheitsmaengelMitKennung(e, einheit));
    (e.mietverhaeltnisse ?? []).forEach((m, j) => {
      gefunden.push(...mietverhaeltnismaengelMitKennung(m, {
        ort: `${einheit.ort}, ${istDatum(m?.beginn ?? null) ? `Mietverhältnis ab ${tagText(m.beginn)}` : `Mietverhältnis ${j + 1}`}`,
        pfad: `${einheit.pfad}mietverhaeltnisse.${j + 1}.`,
      }));
    });
  });

  return gefunden;
}

/** Die Maengel als Saetze, wie bisher. */
export function maengel(eingang: Objektaenderung): string[] {
  return maengelMitKennung(eingang).map((m) => m.satz);
}

/**
 * Wo im Objekt ein Mangel steht: `ort` nennt die Stelle im Satz („Einheit 1“,
 * „Die Einheit“), `pfad` ist der Anfang des Felds in der Anfrage
 * („einheiten.1.“), leer, wenn die Anfrage nur diese eine Sache traegt.
 */
export type Stelle = { ort: string; pfad: string };

/**
 * Was an einer einzelnen Wohnung fehlt.
 *
 * Ausgefuehrt, damit die Uebernahme eines gelesenen Vertrags (ADR 0092)
 * dieselben Saetze nennt. Sie schickt **eine** Wohnung an ein vorhandenes Haus
 * und hat die Objektangaben gar nicht dabei; ohne diese Trennung muesste sie
 * die Pruefung nachbauen, und die zweite Fassung waere die, die veraltet.
 */
export function einheitsmaengelMitKennung(
  e: Pick<Einheitseingabe, 'bezeichnung' | 'wohnflaeche_m2' | 'miteigentumsanteil'>,
  stelle: Stelle,
): Mangel[] {
  const { ort: wo, pfad } = stelle;
  const gefunden: Mangel[] = [];
  if (!e?.bezeichnung?.trim()) gefunden.push(mangel('angabe_fehlt', { angabe: 'bezeichnung', ort: wo }, `${pfad}bezeichnung`));
  // Die Wohnflaeche darf fehlen, seit ADR 0090. Viele Mietvertraege nennen
  // sie nicht — der verbreitete Vordruck des Verlags fuer Hausbesitzer fragt
  // sie gar nicht ab. Verlangt wird sie beim Rechnen, und nur dort, wo nach
  // ihr verteilt wird. Eine Wohnung ohne sie ist trotzdem eine Wohnung.
  //
  // Was hier bleibt, ist die Absage an eine unsinnige Zahl: null oder
  // negativ ist keine Flaeche, und sie wuerde beim Verteilen still zu einem
  // Anteil von null fuehren.
  if (e?.wohnflaeche_m2 !== null && e?.wohnflaeche_m2 !== undefined && e.wohnflaeche_m2 <= 0) {
    gefunden.push(freierMangel(
      `${wo}: die Wohnfläche ist ${e.wohnflaeche_m2}. Entweder eine Zahl größer null oder gar keine.`,
      `${pfad}wohnflaeche_m2`,
    ));
  }
  // Ein Miteigentumsanteil mit Komma ist zulaessig und wird genau gerechnet
  // (Issue #482), aber hoechstens auf vier Stellen: die Spalte ist
  // `numeric(12,4)`, und Postgres runde eine fuenfte Stelle still weg. Dann
  // stuende ein anderer Anteil in der Datenbank als der, den der Vermieter
  // eingetragen hat. `toFixed(4)` rundet auf vier Stellen; ist das Ergebnis
  // eine andere Zahl, hatte die Eingabe mehr.
  const anteil = e?.miteigentumsanteil;
  // Ein negativer Anteil ist keiner, wie eine negative Flaeche. Bis zum
  // 2026-09-30 ging er durch und stand beim Rechnen als fehlend da
  // (`ohneMiteigentumsanteil`), ohne dass der Vermieter erfuhr, warum. Null
  // bleibt zulaessig und gilt dort wie ein leerer. Durchsicht von #509.
  if (typeof anteil === 'number' && anteil < 0) {
    gefunden.push(freierMangel(
      `${wo}: der Miteigentumsanteil ist ${String(anteil).replace('.', ',')}. Ein Anteil ist nie negativ. `
        + 'Tragen Sie ihn so ein, wie er in der Teilungserklärung steht, oder lassen Sie ihn leer.',
      `${pfad}miteigentumsanteil`,
    ));
  }
  if (typeof anteil === 'number' && Number.isFinite(anteil) && Number(anteil.toFixed(4)) !== anteil) {
    gefunden.push(freierMangel(
      `${wo}: der Miteigentumsanteil ${String(anteil).replace('.', ',')} hat mehr als vier Stellen nach dem Komma. `
        + 'Tragen Sie ihn so ein, wie er in der Teilungserklärung steht, mit höchstens vier Stellen nach dem Komma.',
      `${pfad}miteigentumsanteil`,
    ));
  }
  return gefunden;
}

/** Wie `einheitsmaengelMitKennung`, als Saetze. `wo` benennt die Stelle im Satz. */
export function einheitsmaengel(e: Einheitseingabe, wo: string): string[] {
  return einheitsmaengelMitKennung(e, { ort: wo, pfad: '' }).map((m) => m.satz);
}

/**
 * Was am Zeitraum eines Mietverhaeltnisses nicht stimmt: Beginn und Ende als
 * Datum, das Ende nicht vor dem Beginn.
 *
 * Eigens, weil `ersetzeMietverhaeltnisse` genau das braucht und nicht mehr.
 * Bis zum 2026-10-04 prueften dort nur die Datenbankregeln, und ein Ende vor
 * dem Beginn kam als Serverfehler "nicht bei Ihren Angaben" zurueck (#630).
 */
export function zeitraummaengelMitKennung(m: Pick<Mietverhaeltniseingabe, 'beginn' | 'ende'>, stelle: Stelle): Mangel[] {
  const { ort, pfad } = stelle;
  const gefunden: Mangel[] = [];
  // Ein echtes Kalenderdatum, nicht nur die Form: den 31.04. weist die
  // Datenbank sonst als Serverfehler ab (#630).
  const beginnOk = istDatum(m?.beginn ?? null);
  const endeOk = m?.ende === null || m?.ende === undefined || istDatum(m.ende);
  if (!beginnOk) {
    gefunden.push(mangel(m?.beginn ? 'kein_datum' : 'angabe_fehlt', { angabe: 'mietbeginn', ort }, `${pfad}beginn`));
  }
  if (!endeOk) gefunden.push(mangel('kein_datum', { angabe: 'mietende', ort }, `${pfad}ende`));
  if (beginnOk && endeOk && m?.ende && m.ende < m.beginn) {
    /* Nennt die Stelle den Mietbeginn schon („Das Mietverhältnis ab …“), steht er nicht zweimal da. */
    const beginn = tagText(m.beginn);
    gefunden.push(mangel('mietende_vor_mietbeginn', ort.includes(beginn) ? { ort } : { ort, mietbeginn: beginn }, `${pfad}ende`));
  }
  return gefunden;
}

/** Wie `zeitraummaengelMitKennung`, als Saetze. */
export function zeitraummaengel(m: Pick<Mietverhaeltniseingabe, 'beginn' | 'ende'>, was: string): string[] {
  return zeitraummaengelMitKennung(m, { ort: was, pfad: '' }).map((x) => x.satz);
}

/** Was an einem einzelnen Mietverhaeltnis fehlt. Siehe `einheitsmaengelMitKennung`. */
export function mietverhaeltnismaengelMitKennung(m: Mietverhaeltniseingabe, stelle: Stelle): Mangel[] {
  const { ort: was, pfad } = stelle;
  const gefunden: Mangel[] = zeitraummaengelMitKennung(m, stelle);
  // Geprueft wird, was geschrieben wird: steht die Liste da, hat sie Vorrang,
  // und `hauptmieter` wird dann gar nicht gelesen. Beides zu verlangen hiesse,
  // ein Feld zur Pflicht zu machen, das keine Wirkung mehr hat. → ADR 0142
  if (m?.mieter?.length) {
    m.mieter.forEach((p, i) => {
      const wer = m.mieter!.length === 1 ? 'des Mieters' : `des ${i + 1}. Mieters`;
      if (!p?.vorname?.trim() || !p?.nachname?.trim()) {
        gefunden.push(freierMangel(`${was}: Vor- und Nachname ${wer} sind Pflicht.`, `${pfad}mieter.${i + 1}.${p?.vorname?.trim() ? 'nachname' : 'vorname'}`));
      }
      if (p?.rolle !== 'hauptmieter' && p?.rolle !== 'mitmieter') {
        gefunden.push(freierMangel(`${was}: die Rolle ${wer} ist unbekannt.`, `${pfad}mieter.${i + 1}.rolle`));
      }
    });
    if (!m.mieter.some((p) => p?.rolle === 'hauptmieter')) {
      gefunden.push(freierMangel(`${was}: mindestens ein Mieter muss Hauptmieter sein.`, `${pfad}mieter`));
    }
  } else if (!m?.hauptmieter?.vorname?.trim() || !m?.hauptmieter?.nachname?.trim()) {
    gefunden.push(freierMangel(`${was}: Vor- und Nachname des Hauptmieters sind Pflicht.`, `${pfad}hauptmieter`));
  }
  return gefunden;
}

/** Wie `mietverhaeltnismaengelMitKennung`, als Saetze. */
export function mietverhaeltnismaengel(m: Mietverhaeltniseingabe, was: string): string[] {
  return mietverhaeltnismaengelMitKennung(m, { ort: was, pfad: '' }).map((x) => x.satz);
}

// --- Schreiben ---------------------------------------------------------------

/** Die Spalten von `objekt`, ohne Kennung und ohne Baum. */
function objektzeile(eingang: Objektaenderung, benutzerId: string) {
  return {
    benutzer_id: benutzerId,
    bezeichnung: eingang.bezeichnung.trim(),
    strasse: eingang.strasse?.trim() ?? '',
    hausnummer: eingang.hausnummer?.trim() ?? '',
    plz: eingang.plz?.trim() ?? '',
    ort: eingang.ort?.trim() ?? '',
    /* Leer wird zu null und nicht durchgereicht: der Aufzaehlungstyp in der
       Datenbank kennt keine leere Zeichenkette, und ein Formular schickt
       genau die, wenn nichts gewaehlt ist. → ADR 0149 */
    heizungsart: eingang.heizungsart || null,
    warmwasser_verbunden: eingang.warmwasser_verbunden,
    verbrauchsanteil_heizung: eingang.verbrauchsanteil_heizung,
    verbrauchsanteil_warmwasser: eingang.verbrauchsanteil_warmwasser,
    ist_wohngebaeude: eingang.ist_wohngebaeude,
    baujahr: eingang.baujahr,
    // `ist_weg` steht nicht hier, sondern beim Anlegen und Aendern: ob und wie
    // es geschrieben wird, haengt am bisherigen Stand (ADR 0369, Punkt 6,
    // `eigentuemergemeinschaftBeimSpeichern`).
    miteigentumsanteile_gesamt: eingang.miteigentumsanteile_gesamt,
    abrechnungsprinzip: eingang.abrechnungsprinzip,
    wirtschaftsjahr_beginn_monat: eingang.wirtschaftsjahr_beginn_monat,
    wirtschaftsjahr_beginn_tag: eingang.wirtschaftsjahr_beginn_tag,
  };
}

type Wirtschaftsjahrstand = {
  wirtschaftsjahr_beginn_monat: number;
  wirtschaftsjahr_beginn_tag: number;
  wirtschaftsjahr_herkunft: string | null;
};

/** Woher der Beginn eines neuen Hauses stammt. ADR 0335, Punkt 1. */
export function herkunftBeimAnlegen(
  eingang: Pick<Objektaenderung, 'wirtschaftsjahr_beginn_monat' | 'wirtschaftsjahr_beginn_tag'>,
): Wirtschaftsjahrherkunft {
  return eingang.wirtschaftsjahr_beginn_monat === 1 && eingang.wirtschaftsjahr_beginn_tag === 1 ? 'vorgabe' : 'hand';
}

/**
 * Woher der Beginn nach dem Speichern des Objektformulars stammt. Das
 * Formular schickt den Beginn bei jedem Speichern mit; nur wer ihn aendert,
 * setzt ihn von Hand. Sonst bleibt die Herkunft, auch eine aus den
 * Abrechnungen. ADR 0335, Punkt 1.
 */
export function herkunftBeimAendern(
  eingang: Pick<Objektaenderung, 'wirtschaftsjahr_beginn_monat' | 'wirtschaftsjahr_beginn_tag'>,
  bisher: Wirtschaftsjahrstand,
): Wirtschaftsjahrherkunft {
  const gleich = Number(bisher.wirtschaftsjahr_beginn_monat) === eingang.wirtschaftsjahr_beginn_monat
    && Number(bisher.wirtschaftsjahr_beginn_tag) === eingang.wirtschaftsjahr_beginn_tag;
  return gleich ? herkunftAus(bisher.wirtschaftsjahr_herkunft) : 'hand';
}

/** Die Bedenken aus der Spalte, nur die bekannten (Migration 0132). */
function bekannteBedenken(wert: unknown): Flaechenbedenken[] {
  const bekannt: readonly string[] = ['nicht_klar', 'keine_gesamtflaeche', 'summe_offen', 'summe_weicht_ab', 'bewusst_leer'];
  return Array.isArray(wert) ? wert.filter((b): b is Flaechenbedenken => typeof b === 'string' && bekannt.includes(b)) : [];
}

/**
 * Woher die Wohnflaeche nach dem Speichern des Objektformulars stammt
 * (ADR 0356, Punkt 2). Das Formular schickt sie bei jedem Speichern mit; nur
 * wer sie aendert, setzt sie von Hand, und der Verweis auf die Abrechnung
 * faellt weg. Unveraendert bleibt die Herkunft, auch eine aus einer
 * Abrechnung. Wie `herkunftBeimAendern` fuer das Abrechnungsjahr.
 *
 * **Wer eine Flaeche leert, leert sie von Hand:** `hand` ohne Wert heisst
 * „bewusst leer“, und dann traegt der Server keine Flaeche aus einer
 * Abrechnung still ein, er schlaegt sie nur vor (Durchsicht vom 2026-10-14).
 * Eine neue Einheit ohne Flaeche ist dagegen nur noch nicht erfasst.
 */
export function flaechenherkunftBeimAendern(
  eingang: Pick<Einheitseingabe, 'wohnflaeche_m2'>,
  bisher: { wohnflaeche_m2?: unknown } | undefined,
): Flaechenherkunft {
  const alt = bisher?.wohnflaeche_m2 === null || bisher?.wohnflaeche_m2 === undefined ? null : Number(bisher.wohnflaeche_m2);
  const neu = eingang.wohnflaeche_m2 ?? null;
  // Wie sie aus einer Abrechnung kam (Migration 0132), gilt nur mit dieser
  // Herkunft; von Hand faellt es mit dem Verweis weg.
  // Die gemerkte Antwort „behalten“ (Migration 0133, ADR 0385) faellt mit
  // jeder Aenderung von Hand weg: sie galt der alten Zahl.
  const ohneAbrechnung = {
    wohnflaeche_aus_beleg_id: null, wohnflaeche_still: null, wohnflaeche_bedenken: null,
    wohnflaeche_behalten_m2: null, wohnflaeche_behalten_abrechnung_m2: null, wohnflaeche_behalten_beleg_id: null,
  } as const;
  if (bisher === undefined) return { wohnflaeche_herkunft: neu === null ? null : 'hand', ...ohneAbrechnung };
  if (alt === neu) return {};
  return { wohnflaeche_herkunft: 'hand', ...ohneAbrechnung };
}

/** Was `flaechenherkunftBeimAendern` an der Einheit setzt; leer heisst: nichts. */
export type Flaechenherkunft = {
  wohnflaeche_herkunft?: 'hand' | null;
  wohnflaeche_aus_beleg_id?: null;
  wohnflaeche_still?: null;
  wohnflaeche_bedenken?: null;
  wohnflaeche_behalten_m2?: null;
  wohnflaeche_behalten_abrechnung_m2?: null;
  wohnflaeche_behalten_beleg_id?: null;
};

function einheitszeile(e: Einheitseingabe, objektId: string, benutzerId: string) {
  return {
    benutzer_id: benutzerId,
    objekt_id: objektId,
    bezeichnung: e.bezeichnung.trim(),
    etage: e.etage,
    wohnflaeche_m2: e.wohnflaeche_m2,
    miteigentumsanteil: e.miteigentumsanteil,
    zimmer: e.zimmer,
    nutzungsart: e.nutzungsart,
    wird_vermietet: e.wird_vermietet,
    hat_feuerstaette: e.hat_feuerstaette,
    // Nur wenn die Eingabe sie nennt (ADR 0487): sonst bleibt der gespeicherte
    // Wert, und eine neue Einheit haengt nach der Vorgabe an beidem.
    ...(typeof e.an_zentralheizung === 'boolean' ? { an_zentralheizung: e.an_zentralheizung } : {}),
    ...(typeof e.warmwasser_zentral === 'boolean' ? { warmwasser_zentral: e.warmwasser_zentral } : {}),
  };
}

/**
 * Setzt `gueltig_bis` je Stufe: der Tag vor der naechsten.
 *
 * Die Datenbank leitet es nicht ab — sie prueft nur, dass sich nichts
 * ueberschneidet. Abgeleitet wird es hier, weil die Oberflaeche Stichtage
 * erhebt und keine Zeitraeume: der Vermieter weiss, ab wann etwas gilt, nicht
 * bis wann.
 */

// --- Schreiben in einem Zug. ADR 0397, Issue #700 ----------------------------
//
// Die Mietverhaeltnisse einer Wohnung werden seit dem 2026-10-18 in einem Zug
// geschrieben: gelesen, geprueft und abgeglichen wird hier wie vorher, aber
// jeder Schritt, der frueher sofort ueber PostgREST ging, kommt in einen
// `Schreibplan`, und der laeuft am Ende als eine Transaktion in der Datenbank
// (Migration 0139). Bricht etwas ab, ist nichts geschrieben; vorher konnte ein
// Mietverhaeltnis ohne Mieter oder ohne Stufen stehen bleiben.
//
// Was ein spaeterer Schritt frueher in der Datenbank nachlas, nachdem ein
// frueherer geschrieben hatte, weiss jetzt `Zugstand`: welche Personen der
// Zug anlegt, aendert oder entfernt, welche Zuordnungen er loest und knuepft,
// welche Vermerke er an eine Wohnung schreibt.

type Gespeicherte = Person & { id: string };

/** Was der Zug ueber den Bestand weiss, waehrend er gesammelt wird. */
class Zugstand {
  private personenBasis: Gespeicherte[] | null = null;
  private readonly personenNeu: Gespeicherte[] = [];
  private readonly personenGeaendert = new Map<string, Partial<Person>>();
  private readonly personenWeg = new Set<string>();
  private readonly geloest = new Set<string>();
  private readonly geknuepft: { mietverhaeltnis_id: string; mieter_id: string }[] = [];
  private readonly vermerkeJe = new Map<string, Set<string>>();
  /** Die gespeicherten Vermerke je Wohnung mit Kennung, nach dem, was dieser Zug schon verbraucht hat (#1370). */
  private readonly vermerkzeilenJe = new Map<string, (Vermerkangaben & { id: string })[]>();
  private katalogCodes: Set<string> | null = null;

  constructor(private readonly angemeldet: Pick<Angemeldet, 'client'>) {}

  /**
   * Die Personen des Vermieters, wie sie nach den bisher gesammelten Schritten
   * stehen. Neue Gegenstaende je Aufruf: wer sie haelt, haelt einen Stand.
   */
  async personen(): Promise<Gespeicherte[] | Fehler> {
    if (this.personenBasis === null) {
      // Die Zugriffsregel liefert nur seine; bei einem Kleinvermieter sind es
      // wenige Dutzend Zeilen.
      const vorhanden = await this.angemeldet.client.from('mieter').select('id, vorname, nachname, iban, email, telefon');
      if (vorhanden.error) return fehler('serverfehler', `Mieter lesen: ${vorhanden.error.message}`);
      this.personenBasis = (vorhanden.data ?? []).map((z) => ({ ...(z as Person), id: String((z as { id: unknown }).id) }));
    }
    return [...this.personenBasis, ...this.personenNeu]
      .filter((p) => !this.personenWeg.has(p.id))
      .map((p) => ({ ...p, ...(this.personenGeaendert.get(p.id) ?? {}) }));
  }

  personAngelegt(p: Gespeicherte): void { this.personenNeu.push({ ...p }); }

  personGeaendert(id: string, setzen: Partial<Person>): void {
    this.personenGeaendert.set(id, { ...(this.personenGeaendert.get(id) ?? {}), ...setzen });
  }

  personenEntfernt(ids: readonly string[]): void { for (const id of ids) this.personenWeg.add(id); }

  /** Die Zuordnungen eines Mietverhaeltnisses fallen, ob geloest oder mit ihm geloescht. */
  zuordnungenGeloest(mietverhaeltnisId: string): void {
    this.geloest.add(mietverhaeltnisId);
    for (let i = this.geknuepft.length - 1; i >= 0; i -= 1) {
      if (this.geknuepft[i].mietverhaeltnis_id === mietverhaeltnisId) this.geknuepft.splice(i, 1);
    }
  }

  zuordnungenGeknuepft(zeilen: readonly { mietverhaeltnis_id: string; mieter_id: string }[]): void {
    this.geknuepft.push(...zeilen.map((z) => ({ mietverhaeltnis_id: z.mietverhaeltnis_id, mieter_id: z.mieter_id })));
  }

  /** Woran die genannten Personen nach den bisher gesammelten Schritten haengen. */
  async zuordnungenVon(mieterIds: readonly string[]): Promise<{ mietverhaeltnis_id: string; mieter_id: string }[] | Fehler> {
    if (mieterIds.length === 0) return [];
    const gelesen = await this.angemeldet.client.from('mietverhaeltnis_mieter')
      .select('mietverhaeltnis_id, mieter_id').in('mieter_id', [...mieterIds]);
    if (gelesen.error) return fehler('serverfehler', `Mieter lesen: ${gelesen.error.message}`);
    const gesucht = new Set(mieterIds);
    return [
      ...(gelesen.data ?? [])
        .map((z) => ({ mietverhaeltnis_id: String(z.mietverhaeltnis_id), mieter_id: String(z.mieter_id) }))
        .filter((z) => !this.geloest.has(z.mietverhaeltnis_id)),
      ...this.geknuepft.filter((z) => gesucht.has(z.mieter_id)),
    ];
  }

  /** Die Schluessel der Vermerke einer Wohnung (`vermerkschluessel`). Die Menge waechst mit jedem gesammelten. */
  async vermerke(einheitId: string): Promise<Set<string> | Fehler> {
    const schon = this.vermerkeJe.get(einheitId);
    if (schon) return schon;
    const bestand = await this.angemeldet.client.from('einheit_vermerk')
      .select('art_code, nummer, bezeichnung').eq('einheit_id', einheitId);
    if (bestand.error) return fehler('serverfehler', `Vermerke lesen: ${bestand.error.message}`);
    const neu = new Set((bestand.data as Vermerkeingabe[]).map(vermerkschluessel));
    this.vermerkeJe.set(einheitId, neu);
    return neu;
  }

  /** Die gespeicherten Vermerke einer Wohnung mit Kennung, ohne die, die dieser Zug schon verbraucht hat (#1370). */
  async vermerkzeilen(einheitId: string): Promise<(Vermerkangaben & { id: string })[] | Fehler> {
    const schon = this.vermerkzeilenJe.get(einheitId);
    if (schon) return schon;
    const bestand = await this.angemeldet.client.from('einheit_vermerk')
      .select('id, art_code, anzahl, nummer, bezeichnung').eq('einheit_id', einheitId).order('id');
    if (bestand.error) return fehler('serverfehler', `Vermerke lesen: ${bestand.error.message}`);
    const zeilen = (bestand.data as Record<string, unknown>[]).map((z) => ({
      id: String(z.id), art_code: String(z.art_code), anzahl: (z.anzahl as number | null) ?? null,
      nummer: (z.nummer as string | null) ?? null, bezeichnung: (z.bezeichnung as string | null) ?? null,
    }));
    this.vermerkzeilenJe.set(einheitId, zeilen);
    return zeilen;
  }

  vermerkeVerbraucht(einheitId: string, bleiben: (Vermerkangaben & { id: string })[]): void {
    this.vermerkzeilenJe.set(einheitId, bleiben);
  }

  /** Die Arten des Mitvermieteten (`mietsache_art`). */
  async katalog(): Promise<Set<string> | Fehler> {
    if (this.katalogCodes) return this.katalogCodes;
    const katalog = await this.angemeldet.client.from('mietsache_art').select('code');
    if (katalog.error) return fehler('serverfehler', `Katalog lesen: ${katalog.error.message}`);
    this.katalogCodes = new Set((katalog.data as Record<string, unknown>[]).map((z) => String(z.code)));
    return this.katalogCodes;
  }
}

/**
 * Die Absage zu einem gescheiterten Zug. Wo der Schritt ein Mietverhaeltnis
 * anlegt oder aendert, kann es die Ueberschneidung sein, und die hat ihren
 * eigenen Satz am Feld `beginn` (ADR 0213, Punkt 4) wie vorher.
 */
function zugAbsage(z: Zugfehler): Fehler {
  if (z.ueberschneidung) {
    const ueber = ueberschneidung({ code: z.code ?? undefined, message: z.meldung });
    if (ueber) return ueber;
  }
  return absageZu(z);
}

/**
 * Sammelt, was neben der Kaltmiete vereinbart ist. → ADR 0181
 *
 * **Eine unbekannte Art bricht nicht ab.** Sie wird `sonstiges`, und der
 * eingelieferte Wortlaut wandert in die Bezeichnung, wo sonst nichts steht.
 * Ohne diese Stelle kaeme beim Vermieter die Fehlermeldung der Datenbank an —
 * genau das ist bei der Garage schon einmal passiert (Issue #96).
 *
 * **Ein Betrag ohne Stufe wird ausgelassen, nicht geraten.** Nennt eine Zeile
 * ein Datum, zu dem keine Mietstufe besteht, gibt es keinen Zeitraum, in dem
 * der Betrag gilt. Ihn an die naechstgelegene Stufe zu haengen waere eine
 * Annahme, und sie waere still.
 */
async function planeMietsachen(
  plan: Schreibplan,
  stand: Zugstand,
  mvId: string,
  /** Die Wohnung des Mietverhaeltnisses. Frueher am Mietverhaeltnis gelesen; im Zug steht es dort erst am Ende. */
  einheitId: string,
  alleSachen: readonly Mietsacheneingabe[],
  stufeJeTag: Map<string, string>,
  /** Die Sachen vor dem Ersetzen: wer `nummer` nicht schickt, behaelt die alte (#1150). */
  bisher: readonly { art_code: string; bezeichnung: string | null; nummer: string | null }[] = [],
  /**
   * Ob eine neue Sache mit Betrag einen gespeicherten Vermerk derselben Art
   * an der Wohnung verbraucht (#1370). Nur beim Speichern im Schritt Mieter:
   * die Uebernahme filtert die Vermerke ihres Vorschlags schon vorher
   * (`vermerkeOhneSachen` in lib/server/uebernahme.ts), und zweimal
   * verbraucht waere ein Vermerk zu viel.
   */
  verbraucheVermerke = false,
): Promise<Fehler | null> {
  const { client, benutzerId } = plan.angemeldet;
  if (alleSachen.length === 0) return null;

  // Eine Sache ohne eigenen Betrag ist seit ADR 0339 ein Vermerk an der
  // Wohnung, keine Sache am Mietverhaeltnis: sie ginge sonst mit 0 in die
  // Sollmiete, und "0 EUR" waere von "ohne Preis" nicht zu unterscheiden.
  const sachen = alleSachen.filter((s) => (s.betraege ?? []).some((b) => b.betrag_cent > 0));
  const ohneBetrag = alleSachen.filter((s) => !sachen.includes(s));
  if (ohneBetrag.length > 0) {
    const vermerkt = await planeVermerke(
      plan, stand, einheitId,
      ohneBetrag.map((s) => ({ art_code: s.art_code, bezeichnung: s.bezeichnung ?? null, nummer: s.nummer ?? null })), null,
    );
    if (vermerkt) return vermerkt;
  }
  if (sachen.length === 0) return null;

  const katalog = await stand.katalog();
  if (!(katalog instanceof Set)) return katalog;
  const bekannt = new Set(katalog);
  // Die Pauschale gibt es nur am Mietverhaeltnis einer Garage (ADR 0346).
  // An einer Wohnung gilt sie als unbekannte Art und wird `sonstiges`, wie
  // jede andere, die der Katalog dort nicht fuehrt.
  if (sachen.some((x) => String(x.art_code ?? '').trim() === GARAGENPAUSCHALE.code)) {
    const einheit = await client.from('einheit').select('nutzungsart').eq('id', einheitId).maybeSingle();
    if (einheit.error) return fehler('serverfehler', `Einheit lesen: ${einheit.error.message}`);
    if (!einheit.data || !istGarage(einheit.data)) bekannt.delete(GARAGENPAUSCHALE.code);
  }

  const frei = [...bisher];
  // Was es vorher noch nicht gab (#1370): eine Sache, die beim Speichern
  // wieder mitkommt, hat ihren Vermerk schon damals verbraucht oder nie einen
  // gehabt. Sonst nähme jedes gewöhnliche Speichern einen weiteren weg.
  const vorher = [...bisher];
  const neue: Pick<Mietsacheneingabe, 'art_code' | 'bezeichnung' | 'nummer' | 'betraege'>[] = [];
  for (const s of sachen) {
    const gewuenscht = String(s.art_code ?? '').trim();
    const art = bekannt.has(gewuenscht) ? gewuenscht : 'sonstiges';
    const wortlaut = s.bezeichnung?.trim() || null;
    // Was der Katalog nicht kannte, geht nicht verloren: es steht danach in
    // der Bezeichnung, wenn dort nichts Eigenes stand.
    const bezeichnung = art === gewuenscht
      ? wortlaut
      : (wortlaut ?? (gewuenscht || null));
    // Die Nummer (Migration 0132). Schickt die Eingabe keine, bleibt die der
    // gespeicherten Sache derselben Art und Bezeichnung: eine Maske, die das
    // Feld nicht kennt, loescht sie so nicht beim Speichern (#1150).
    let nummer: string | null;
    if (s.nummer !== undefined) nummer = s.nummer?.trim().slice(0, 20) || null;
    else {
      const i = frei.findIndex((b) => b.art_code === art && (b.bezeichnung ?? null) === (bezeichnung?.slice(0, 120) ?? null));
      nummer = i >= 0 ? frei.splice(i, 1)[0].nummer : null;
    }

    const sacheId = neueKennung();
    plan.anlegen('mietsache', [{
      id: sacheId,
      benutzer_id: benutzerId,
      mietverhaeltnis_id: mvId,
      art_code: art,
      bezeichnung: bezeichnung?.slice(0, 120) ?? null,
      nummer,
    }], 'Mitvermietetes anlegen');
    const gleich = (a: string | null | undefined, b: string | null | undefined) =>
      (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
    // Wie bei `vermerkeOhneSachen`: dieselbe Nummer zuerst, sonst eine, bei
    // der auf einer Seite die Nummer fehlt. Wer einer gespeicherten Garage nur
    // die Nummer nachtraegt, legt keine neue an.
    const passt = (b: (typeof vorher)[number], genau: boolean) => b.art_code === art && (art === 'sonstiges'
      ? gleich(b.bezeichnung, bezeichnung)
      : genau ? gleich(b.nummer, nummer) : !b.nummer || !nummer);
    let schonDa = vorher.findIndex((b) => passt(b, true));
    if (schonDa < 0) schonDa = vorher.findIndex((b) => passt(b, false));
    if (schonDa >= 0) vorher.splice(schonDa, 1);
    else neue.push({ art_code: art, bezeichnung, nummer, betraege: s.betraege });

    const zeilen = (s.betraege ?? [])
      .map((b) => ({ stufeId: stufeJeTag.get(b.gueltig_ab), betrag: b.betrag_cent }))
      .filter((b): b is { stufeId: string; betrag: number } => b.stufeId !== undefined)
      .map((b) => ({
        benutzer_id: benutzerId,
        mietsache_id: sacheId,
        stufe_id: b.stufeId,
        betrag_cent: b.betrag,
      }));
    plan.anlegen('mietsache_betrag', zeilen, 'Mitvermietetes');
  }

  return verbraucheVermerke ? planeVermerkverbrauch(plan, stand, einheitId, neue) : null;
}

/**
 * Eine neue Sache mit Betrag verbraucht einen Vermerk derselben Art an der
 * Wohnung, nach derselben Regel wie die Uebernahme (`vermerkeOhneSachen`,
 * #1370, ADR 0339). Der Vermieter hat am Vermerk „Garage Nr. 4“ einen Betrag
 * eingetragen; ohne das stuende die Garage danach zweimal da, als Sache und
 * als Vermerk, und einen Vermerk kann er nicht selbst entfernen. Traegt der
 * Vermerk eine Anzahl ueber 1, sinkt sie um eins.
 */
async function planeVermerkverbrauch(
  plan: Schreibplan,
  stand: Zugstand,
  einheitId: string,
  neue: readonly Pick<Mietsacheneingabe, 'art_code' | 'bezeichnung' | 'nummer' | 'betraege'>[],
): Promise<Fehler | null> {
  if (neue.length === 0) return null;
  const zeilen = await stand.vermerkzeilen(einheitId);
  if (!Array.isArray(zeilen)) return zeilen;
  const bleiben = vermerkeOhneSachen(zeilen, neue);
  const weg = zeilen.filter((v) => !bleiben.some((b) => b.id === v.id)).map((v) => v.id);
  plan.entfernen('einheit_vermerk', { id: weg }, 'Vermerk zur Sache machen');
  for (const b of bleiben) {
    const v = zeilen.find((z) => z.id === b.id);
    if (v && v.anzahl !== b.anzahl) plan.aendern('einheit_vermerk', { anzahl: b.anzahl }, { id: b.id }, 'Vermerk zur Sache machen');
  }
  stand.vermerkeVerbraucht(einheitId, bleiben);
  return null;
}

/** Ein Vermerk an der Wohnung, wie er geschrieben wird. ADR 0339. */
export type Vermerkeingabe = {
  art_code: string;
  anzahl?: number | null;
  nummer?: string | null;
  bezeichnung?: string | null;
};

/** Woran zwei Vermerke derselben Wohnung als derselbe gelten. */
function vermerkschluessel(v: { art_code: string; nummer?: string | null; bezeichnung?: string | null }): string {
  return v.art_code === 'sonstiges'
    ? `sonstiges|${(v.bezeichnung ?? '').trim().toLowerCase()}`
    : `${v.art_code}|${(v.nummer ?? '').trim().toLowerCase()}`;
}

/**
 * Schreibt Vermerke an eine Wohnung. → ADR 0339
 *
 * Was schon dasteht -- dieselbe Art mit derselben Nummer, bei `sonstiges`
 * derselbe Wortlaut --, kommt nicht noch einmal; gelöscht wird nichts.
 * Eine Art, die der Katalog nicht kennt, wird `sonstiges` mit dem Wort in
 * der Bezeichnung (ADR 0181, siebte Festlegung). Gibt die Kennungen der neu
 * geschriebenen zurueck, damit eine gescheiterte Uebernahme sie zuruecknehmen
 * kann.
 */
export async function vermerkeAnDieWohnung(
  angemeldet: Angemeldet,
  einheitId: string,
  vermerke: readonly Vermerkeingabe[],
  belegId: string | null,
): Promise<{ ok: true; neu: string[] } | Fehler> {
  const { client, benutzerId } = angemeldet;
  if (vermerke.length === 0) return { ok: true, neu: [] };

  const [katalog, bestand] = await Promise.all([
    client.from('mietsache_art').select('code'),
    client.from('einheit_vermerk').select('art_code, nummer, bezeichnung').eq('einheit_id', einheitId),
  ]);
  if (katalog.error) return fehler('serverfehler', `Katalog lesen: ${katalog.error.message}`);
  if (bestand.error) return fehler('serverfehler', `Vermerke lesen: ${bestand.error.message}`);
  const bekannt = new Set((katalog.data as Record<string, unknown>[]).map((z) => String(z.code)));
  const schon = new Set((bestand.data as Vermerkeingabe[]).map(vermerkschluessel));

  const zeilen = neueVermerkzeilen(vermerke, bekannt, schon)
    .map((zeile) => ({ ...zeile, benutzer_id: benutzerId, einheit_id: einheitId, beleg_id: belegId }));
  if (zeilen.length === 0) return { ok: true, neu: [] };

  const geschrieben = await client.from('einheit_vermerk').insert(zeilen).select('id');
  if (geschrieben.error) return fehler('serverfehler', `Vermerke schreiben: ${geschrieben.error.message}`);
  return { ok: true, neu: (geschrieben.data as Record<string, unknown>[]).map((z) => String(z.id)) };
}

/**
 * Welche Vermerke neu zu schreiben sind, und in welcher Form. Rein; `schon`
 * waechst um jeden neuen, damit derselbe Vermerk in einer Liste nur einmal
 * kommt. Fuer `vermerkeAnDieWohnung` und `planeVermerke`.
 */
function neueVermerkzeilen(
  vermerke: readonly Vermerkeingabe[],
  bekannt: ReadonlySet<string>,
  schon: Set<string>,
): { art_code: string; anzahl: number | null; nummer: string | null; bezeichnung: string | null }[] {
  const zeilen = [];
  for (const v of vermerke) {
    const gewuenscht = String(v.art_code ?? '').trim();
    const art = bekannt.has(gewuenscht) ? gewuenscht : 'sonstiges';
    const wortlaut = v.bezeichnung?.trim() || null;
    const bezeichnung = (art === gewuenscht ? wortlaut : (wortlaut ?? (gewuenscht || null)))?.slice(0, 120) ?? null;
    const anzahl = typeof v.anzahl === 'number' && Number.isInteger(v.anzahl) && v.anzahl >= 1 && v.anzahl <= 99 ? v.anzahl : null;
    const nummer = v.nummer?.trim().slice(0, 20) || null;
    const zeile = { art_code: art, anzahl, nummer, bezeichnung };
    const schluessel = vermerkschluessel(zeile);
    if (schon.has(schluessel)) continue;
    schon.add(schluessel);
    zeilen.push(zeile);
  }
  return zeilen;
}

/**
 * Dieselben Vermerke, gesammelt statt geschrieben (ADR 0397). Was ein frueherer
 * Schritt desselben Zugs an dieselbe Wohnung schreibt, zaehlt schon mit
 * (`Zugstand`): frueher stand es beim naechsten Lesen in der Datenbank.
 */
async function planeVermerke(
  plan: Schreibplan,
  stand: Zugstand,
  einheitId: string,
  vermerke: readonly Vermerkeingabe[],
  belegId: string | null,
): Promise<Fehler | null> {
  if (vermerke.length === 0) return null;
  const katalog = await stand.katalog();
  if (!(katalog instanceof Set)) return katalog;
  const schon = await stand.vermerke(einheitId);
  if (!(schon instanceof Set)) return schon;
  const { benutzerId } = plan.angemeldet;
  plan.anlegen('einheit_vermerk', neueVermerkzeilen(vermerke, katalog, schon).map((zeile) => ({
    ...zeile, id: neueKennung(), benutzer_id: benutzerId, einheit_id: einheitId, beleg_id: belegId,
  })), 'Vermerke schreiben');
  return null;
}

/**
 * Was die Eingabe ueber das Mitvermietete sagt. → ADR 0181
 *
 * **Zwei Wege hinein, und der neuere gewinnt.** Nennt die Eingabe `mietsachen`,
 * gilt die Liste — auch leer: eine leere Liste sagt, dass nichts vereinbart
 * ist. Nennt sie nur die alten Felder, wird daraus eine einzelne Sache der Art
 * `sonstiges`, mit dem Betrag je Stufe. Der zweite Weg ist der Notbehelf fuer
 * die Oberflaeche, solange sie die Liste nicht fuehrt.
 *
 * Bis zum 2026-09-23 las der Notbehelf nur `sonstige_miete_cent` am
 * Mietverhaeltnis. Die Erfassungsmaske schickt den Betrag aber je Stufe, in
 * `kaltmieten` — dort sah ihn niemand, und jedes Speichern der Maske liess die
 * Sache weg. → ADR 0191
 *
 * `null` heisst: die Eingabe sagt nichts, und was dasteht, bleibt stehen.
 */
function sachenAusEingabe(
  m: Mietverhaeltniseingabe,
  stichtage: readonly string[],
): Mietsacheneingabe[] | null {
  if (m.mietsachen !== undefined) return m.mietsachen ?? [];
  const betraege = sonstigeMieteJeStichtag(m, stichtage);
  if (betraege === null) return null;
  if ([...betraege.values()].every((cent) => cent === 0)) return [];
  return [{
    art_code: 'sonstiges',
    bezeichnung: m.sonstige_miete_bezeichnung?.trim() || null,
    betraege: [...betraege].map(([gueltig_ab, betrag_cent]) => ({ gueltig_ab, betrag_cent })),
  }];
}

/**
 * Die Kaltmietenreihe, wie die Eingabe sie will, mit abgeleitetem Ende.
 *
 * Die Kaltmiete geht seit Migration 0028 in ihre eigene Zeitreihe. Die Reihe
 * hat Vorrang: schickt die Oberflaeche sie, entstehen so viele Stufen, wie sie
 * nennt — eine Mieterhoehung ist dann eine zweite Zeile mit ihrem eigenen
 * Stichtag, und die Geschichte davor bleibt stehen.
 *
 * Fehlt sie, bleibt der Notbehelf: aus dem einen Betrag wird eine Stufe ab
 * Vertragsbeginn. Das ebnet eine vorhandene Reihe ein, und genau deshalb ist
 * es ein Notbehelf und kein Weg. Issue #44.
 *
 * Null erzeugt keine Zeile. Ein leer gelassenes Feld ist keine Angabe, und in
 * der Zeitreihe stuende sonst eine Behauptung, die niemand aufgestellt hat —
 * dieselbe Regel wie in der Migration selbst. Die sonstige Miete faehrt in
 * derselben Stufe mit; sie allein loest keine Stufe aus.
 *
 * **Eine Stufe ohne Betrag wird nicht geschrieben.** Bis zum 2026-10-07 wurde
 * sie mit 0 geschrieben (`betrag_cent ?? 0`), und eine fehlende Kaltmiete sah
 * danach aus wie eine vereinbarte von null Euro. Seit ADR 0318, Punkt 6 heisst
 * "fehlt" an jeder Stelle: keine Stufe fuer diese Zeit. Das Ende der Stufe
 * davor bleibt, wie `mitEnde` es aus der ganzen Reihe rechnet; gespeichert
 * steht dort eine Luecke und nicht die vorige Miete. (`betragImZeitraum`
 * kennt kein Ende und rechnet ueber eine solche Luecke mit der vorigen
 * Stufe weiter; eine Luecke mitten in der Reihe entsteht nur so.) Eine
 * angegebene 0 bleibt eine Stufe.
 */
export function kaltmietenAus(m: Pick<Mietverhaeltniseingabe, 'beginn' | 'ende' | 'kaltmiete_cent' | 'kaltmieten' | 'sonstige_miete_cent'>) {
  const stufen = m.kaltmieten?.length
    ? bisZumEnde(mitEnde(m.kaltmieten), m.ende)
    : ((m.kaltmiete_cent ?? 0) !== 0
      ? [{
        gueltig_ab: m.beginn,
        gueltig_bis: m.ende,
        betrag_cent: m.kaltmiete_cent,
        sonstige_miete_cent: m.sonstige_miete_cent ?? 0,
      }]
      : []);
  return stufen
    .filter((s): s is typeof s & { betrag_cent: number } => typeof s.betrag_cent === 'number')
    .map((s) => ({
      gueltig_ab: s.gueltig_ab,
      gueltig_bis: s.gueltig_bis,
      betrag_cent: s.betrag_cent,
      sonstige_miete_cent: s.sonstige_miete_cent ?? 0,
    }));
}

function vorauszahlungenAus(m: Mietverhaeltniseingabe) {
  return bisZumEnde(mitEnde(m.vorauszahlungen ?? []), m.ende).map((v) => ({
    gueltig_ab: v.gueltig_ab,
    gueltig_bis: v.gueltig_bis,
    betriebskosten_cent: v.betriebskosten_cent ?? 0,
    heizkosten_cent: v.heizkosten_cent ?? 0,
  }));
}

function personenzahlenAus(m: Mietverhaeltniseingabe) {
  return bisZumEnde(mitEnde(m.personenzahlen ?? []), m.ende).map((p) => ({
    gueltig_ab: p.gueltig_ab,
    gueltig_bis: p.gueltig_bis,
    personen_hundertstel: p.personen_hundertstel ?? 100,
  }));
}

/**
 * Legt die Mieter eines Mietverhaeltnisses an und ordnet sie zu.
 *
 * Die Liste hat Vorrang vor `hauptmieter`; steht sie nicht da, gilt der
 * einzelne wie bisher. Additiv wie `kaltmieten` neben `kaltmiete_cent`, damit
 * die Oberflaeche umsteigen kann, ohne dass der Server wartet. → ADR 0142
 *
 * **Dieselbe Person wird wiederverwendet**, seit ADR 0223: gleicher Name nach
 * der Umformung und eine gleiche E-Mail, IBAN oder Telefonnummer. Bis zum
 * 2026-09-29 entstand der Mieter je Mietverhaeltnis neu, und wer im Haus
 * umzog, stand danach zweimal in der Tabelle -- hingenommen, weil Vor- und
 * Nachname zwei Menschen nicht sicher unterscheiden. Die Kontaktangabe tut es.
 * Was dabei an der vorhandenen Person geschrieben wird, entscheidet
 * `waehlePerson` in lib/beleg/personen.ts: beim Aendern eines gespeicherten
 * Mietverhaeltnisses (`bisher`, die Mieter, die schon daran hingen) gilt die
 * Eingabe, Name und Kontaktangaben, solange die Person an keinem weiteren
 * Mietverhaeltnis haengt; sonst werden nur leere Angaben ergaenzt, und eine
 * Person, deren Angabe widerspricht, wird nicht genommen.
 */
async function planeMieter(
  plan: Schreibplan,
  stand: Zugstand,
  mvId: string,
  m: Mietverhaeltniseingabe,
  bisher: readonly string[] | null = null,
): Promise<Fehler | null> {
  const { benutzerId } = plan.angemeldet;

  const zuSchreiben: Mieterzeile[] = m.mieter?.length
    ? m.mieter
    : [{ ...m.hauptmieter, rolle: 'hauptmieter' }];

  // Die Personen des Vermieters, so wie sie vor diesem Mietverhaeltnis
  // stehen: was ein frueheres Mietverhaeltnis desselben Zugs angelegt oder
  // ergaenzt hat, ist dabei, was dieses gleich anlegt, nicht.
  const bestand = await stand.personen();
  if (!Array.isArray(bestand)) return bestand;

  // Beim Aendern: welche der bisherigen Mieter noch an einem anderen
  // Mietverhaeltnis haengen. Die eigenen Zuordnungen sind in dem Moment schon
  // geloest (`planeAenderung`), also ist jede, die hier noch steht, eine
  // fremde. Eine solche Person wird nicht ueberschrieben (`waehlePerson`).
  let aenderung: Aenderung | null = null;
  if (bisher !== null) {
    const woanders = await stand.zuordnungenVon(bisher);
    if (!Array.isArray(woanders)) return woanders;
    aenderung = { bisher, geteilt: woanders.map((z) => z.mieter_id) };
  }

  // **Einer nach dem anderen, und das ist Absicht.** Ein Stapel-Insert waere
  // ein Aufruf statt zweien, aber die Zuordnung von Rolle zu Person ruhte dann
  // darauf, dass die Antwort in der Reihenfolge der Eingabe kommt. Das sichert
  // niemand zu -- und wenn es bricht, tauschen zwei Mieter **still** ihre
  // Rollen: aus dem Hauptmieter wird der Mitmieter, und auf der Freigabekarte
  // steht der falsche Name zuerst. Seit dem Zug (ADR 0397) vergibt der Server
  // die Kennung selbst, und die Frage stellt sich nicht mehr; jede Person
  // bleibt trotzdem ein eigener Schritt mit eigener Absage.
  const zugeordnet: Array<{ mieter_id: string; rolle: Mieterrolle }> = [];
  for (const p of zuSchreiben) {
    const wahl = waehlePerson(p, bestand, aenderung);
    if (wahl.art === 'vorhanden') {
      if (wahl.setzen) {
        plan.aendern('mieter', wahl.setzen, { id: wahl.id }, 'Mieter ergaenzen');
        stand.personGeaendert(wahl.id, wahl.setzen);
      }
      // Zweimal dieselbe Person an einem Mietverhaeltnis verbietet der
      // Schluessel der Zuordnung; die erste Rolle gilt, ein Hauptmieter vor
      // einem Mitmieter.
      const schon = zugeordnet.find((z) => z.mieter_id === wahl.id);
      if (schon) {
        if (p.rolle === 'hauptmieter') schon.rolle = 'hauptmieter';
        continue;
      }
      zugeordnet.push({ mieter_id: wahl.id, rolle: p.rolle });
      continue;
    }
    const person = {
      id: neueKennung(),
      benutzer_id: benutzerId,
      vorname: p.vorname.trim(),
      nachname: p.nachname.trim(),
      // Leer eingetippt ist dasselbe wie nicht gesagt -- sonst stuende eine
      // leere Zeichenkette da und saehe von einer echten Angabe nicht zu
      // unterscheiden aus. Ungeprueft durchgereicht, siehe ADR 0142.
      iban: p.iban?.trim() || null,
      email: p.email?.trim() || null,
      telefon: p.telefon?.trim() || null,
    };
    plan.anlegen('mieter', [person], 'Mieter anlegen');
    stand.personAngelegt({
      id: person.id, vorname: person.vorname, nachname: person.nachname,
      iban: person.iban, email: person.email, telefon: person.telefon,
    });
    zugeordnet.push({ mieter_id: person.id, rolle: p.rolle });
  }

  const zeilen = zugeordnet.map((z) => ({ mietverhaeltnis_id: mvId, ...z }));
  plan.anlegen('mietverhaeltnis_mieter', zeilen, 'Mieter zuordnen');
  stand.zuordnungenGeknuepft(zeilen);
  return null;
}

/** Legt ein Mietverhaeltnis samt Mietern, Stufen und Mitvermietetem an. */
/**
 * Die Absage der Datenbank bei zwei Mietverhaeltnissen einer Wohnung, die
 * sich ueberschneiden (`mv_keine_ueberlappung`, Migration 0001), als Satz an
 * den Vermieter. Bis zum 2026-09-28 kam sie als allgemeiner Serverfehler an.
 * ADR 0213, Punkt 4.
 */
function ueberschneidung(fehlerDb: { code?: string; message: string }): Fehler | null {
  if (fehlerDb.code !== '23P01' && !fehlerDb.message.includes('mv_keine_ueberlappung')) return null;
  return fehler(
    'ueberschneidung',
    'Das Mietverhältnis überschneidet sich mit einem anderen derselben Einheit. '
      + 'Prüfen Sie Beginn und Ende beider Mietverhältnisse.',
    'beginn',
  );
}

export async function legeMietverhaeltnisAn(
  angemeldet: Angemeldet,
  einheitId: string,
  m: Mietverhaeltniseingabe,
): Promise<string | Fehler> {
  // In einem Zug (ADR 0397): bricht etwas ab, steht kein Mietverhaeltnis ohne
  // Mieter oder Stufen da. Bis zum 2026-10-18 wurde in fuenf Tabellen
  // nacheinander geschrieben, und ein Fehler raeumte nicht auf (#700).
  const plan = new Schreibplan(angemeldet);
  const geplant = await planeNeuesMietverhaeltnis(plan, new Zugstand(angemeldet), einheitId, m);
  if (typeof geplant !== 'string') return geplant;
  const zug = await plan.ausfuehren('speichere_mietverhaeltnisse');
  return zug.ok ? geplant : zugAbsage(zug);
}

/** Sammelt ein neues Mietverhaeltnis samt Mietern, Stufen und Mitvermietetem. Gibt seine Kennung zurueck. */
/**
 * Die Antwort zu Wartung und Schornsteinfeger der eigenen Therme aus der
 * Eingabe, fuer die Zeile (ADR 0487, Punkt 2). Fehlt sie, oder ist sie keine
 * der beiden Antworten und nicht null, bleibt die gespeicherte.
 */
function thermeWartungDerEingabe(m: Pick<Mietverhaeltniseingabe, 'wartung_eigene_therme'>): { wartung_eigene_therme?: ThermeWartung | null } {
  const w = m.wartung_eigene_therme;
  return w === null || istThermeWartung(w) ? { wartung_eigene_therme: w } : {};
}

async function planeNeuesMietverhaeltnis(
  plan: Schreibplan,
  stand: Zugstand,
  einheitId: string,
  m: Mietverhaeltniseingabe,
  /** Beim Speichern im Schritt Mieter: eine Sache mit Betrag verbraucht einen Vermerk (#1370). */
  verbraucheVermerke = false,
): Promise<string | Fehler> {
  const { benutzerId } = plan.angemeldet;

  const mvId = neueKennung();
  plan.anlegen('mietverhaeltnis', [{
    id: mvId,
    benutzer_id: benutzerId,
    einheit_id: einheitId,
    beginn: m.beginn,
    ende: m.ende,
    kaution_cent: m.kaution_cent ?? 0,
    // Der Wortlaut vom Blatt. Leer eingetippt ist dasselbe wie nicht gesagt:
    // sonst stuende eine Bezeichnung ohne Inhalt in der Datenbank und saehe
    // von einer echten nicht zu unterscheiden aus.
    sonstige_miete_bezeichnung: m.sonstige_miete_bezeichnung?.trim() || null,
    // Nur wenn die Eingabe sie nennt (ADR 0487, Punkt 2).
    ...thermeWartungDerEingabe(m),
  }], 'Mietverhältnis anlegen', true);

  const mieterFehler = await planeMieter(plan, stand, mvId, m);
  if (mieterFehler) return mieterFehler;

  // Je Stichtag die Kennung der Stufe, damit die mitvermieteten Sachen ihre
  // Betraege daran haengen koennen. Die Oberflaeche kennt vor dem Schreiben
  // keine Kennung und nennt im Datenvertrag deshalb ein Datum. → ADR 0181
  const stufeJeTag = new Map<string, string>();
  const kmStufen = kaltmietenAus(m).map((s) => ({
    ...s, id: neueKennung(), benutzer_id: benutzerId, mietverhaeltnis_id: mvId,
  }));
  plan.anlegen('kaltmiete_zeitraum', kmStufen, 'Kaltmiete anlegen');
  for (const s of kmStufen) stufeJeTag.set(String(s.gueltig_ab), s.id);

  const sachenFehler = await planeMietsachen(
    plan, stand, mvId, einheitId, sachenAusEingabe(m, [...stufeJeTag.keys()]) ?? [], stufeJeTag, [], verbraucheVermerke,
  );
  if (sachenFehler) return sachenFehler;

  plan.anlegen('vorauszahlung_zeitraum', vorauszahlungenAus(m).map((v) => ({
    ...v, benutzer_id: benutzerId, mietverhaeltnis_id: mvId,
  })), 'Vorauszahlungen anlegen');

  plan.anlegen('personenzahl_zeitraum', personenzahlenAus(m).map((p) => ({
    ...p, benutzer_id: benutzerId, mietverhaeltnis_id: mvId,
  })), 'Personenzahlen anlegen');

  return mvId;
}

/**
 * Aendert ein gespeichertes Mietverhaeltnis, ohne es zu loeschen. → ADR 0191
 *
 * Gesammelt fuer den Zug von `ersetzeMietverhaeltnisse` (ADR 0397).
 *
 * Die Zeile bleibt dieselbe, und mit ihr alles, was an ihr haengt und die
 * Eingabe gar nicht kennt: erfasste Zahlungen, Mietanpassungen, die Positionen
 * einer festgehaltenen Abrechnung. Bis zum 2026-09-23 wurde hier geloescht und
 * neu angelegt, und die Kaskade des Schemas nahm Zahlungen und Anpassungen
 * still mit.
 *
 * Die drei Reihen werden abgeglichen und nicht neu geschrieben: eine Stufe mit
 * unveraendertem Stichtag bleibt dieselbe Zeile, und mit ihr ihr
 * Eintragungsdatum und die Betraege fuer Garage und Keller.
 *
 * Die Mieter werden neu zugeordnet, wie beim Anlegen. Wer danach an keinem
 * Mietverhaeltnis mehr haengt, faellt: vorher blieb er als Zeile ohne Bezug
 * stehen, mit Name und IBAN, und niemand sah ihn mehr.
 */
async function planeAenderung(
  plan: Schreibplan,
  stand: Zugstand,
  mvId: string,
  einheitId: string,
  m: Mietverhaeltniseingabe,
): Promise<Fehler | null> {
  const { client } = plan.angemeldet;

  // Ein vorlaeufiges Ende (ADR 0336) bleibt vorlaeufig, solange die Maske es
  // unveraendert zurueckschickt; wer es aendert, nennt den Auszugstag.
  const bisher = await client.from('mietverhaeltnis').select('ende, ende_vorlaeufig').eq('id', mvId).maybeSingle();
  if (bisher.error) return fehler('serverfehler', `Mietverhältnis lesen: ${bisher.error.message}`);
  const vorlaeufig = bisher.data?.ende_vorlaeufig === true && (bisher.data.ende ?? null) === (m.ende ?? null);

  plan.aendern('mietverhaeltnis', {
    beginn: m.beginn,
    ende: m.ende,
    ende_vorlaeufig: vorlaeufig,
    kaution_cent: m.kaution_cent ?? 0,
    sonstige_miete_bezeichnung: m.sonstige_miete_bezeichnung?.trim() || null,
    ...thermeWartungDerEingabe(m),
  }, { id: mvId }, 'Mietverhältnis ändern', { ueberschneidung: true });

  const vorher = await client.from('mietverhaeltnis_mieter').select('mieter_id').eq('mietverhaeltnis_id', mvId);
  if (vorher.error) return fehler('serverfehler', `Mieter lesen: ${vorher.error.message}`);
  const bisherige = vorher.data.map((z) => z.mieter_id);

  plan.entfernen('mietverhaeltnis_mieter', { mietverhaeltnis_id: mvId }, 'Mieter lösen');
  stand.zuordnungenGeloest(mvId);
  // Die Mieter von vorher werden wiedererkannt, und die Eingabe gilt fuer sie:
  // hier aendert der Vermieter sein eigenes Mietverhaeltnis (ADR 0223).
  const mieterFehler = await planeMieter(plan, stand, mvId, m, bisherige);
  if (mieterFehler) return mieterFehler;

  const aufgeraeumt = await planeAufraeumen(plan, stand, bisherige);
  if (aufgeraeumt) return aufgeraeumt;

  const reihen = [
    ['kaltmiete_zeitraum', kaltmietenAus(m)],
    ['vorauszahlung_zeitraum', vorauszahlungenAus(m)],
    ['personenzahl_zeitraum', personenzahlenAus(m)],
  ] as const;
  let kaltmieteDanach: { id: string; gueltig_ab: string }[] = [];
  for (const [tabelle, gewuenscht] of reihen) {
    const alt = await ladeReihe(plan.angemeldet, tabelle, mvId);
    if (!Array.isArray(alt)) return alt;
    // Ein geaenderter Betrag heisst danach "von Hand eingetragen" (ADR 0236).
    const abgeglichen = await planeAbgleich(plan, tabelle, mvId, alt, gewuenscht, undefined, undefined, true);
    if (!abgeglichen.ok) return abgeglichen;
    if (tabelle === 'kaltmiete_zeitraum') kaltmieteDanach = abgeglichen.danach;
  }

  return planeSachenabgleich(plan, stand, mvId, einheitId, m, kaltmieteDanach);
}

/**
 * Loescht die Mieter, an denen kein Mietverhaeltnis mehr haengt.
 *
 * Ein Mieter entsteht je Mietverhaeltnis neu (`planeMieter`), es sei denn,
 * dieselbe Person steht schon da (ADR 0223). Faellt die Zuordnung weg, weil
 * das Mietverhaeltnis geloescht oder neu zugeordnet wird, bliebe er sonst als
 * Zeile ohne Bezug stehen, mit Name und IBAN, und niemand saehe ihn mehr.
 * Geprueft wird deshalb, ob er noch irgendwo haengt: seit ADR 0223 kann
 * dieselbe Person an mehreren Mietverhaeltnissen haengen, und dann bleibt sie.
 * Seit ADR 0226 auch beim Rueckbau einer Uebernahme (lib/server/uebernahme.ts).
 */
export async function raeumeMieterAuf(
  angemeldet: Angemeldet,
  mieterIds: readonly string[],
): Promise<Fehler | null> {
  if (mieterIds.length === 0) return null;
  const { client } = angemeldet;
  const noch = await client.from('mietverhaeltnis_mieter').select('mieter_id').in('mieter_id', mieterIds);
  if (noch.error) return fehler('serverfehler', `Mieter lesen: ${noch.error.message}`);
  const gebunden = new Set(noch.data.map((z) => z.mieter_id));
  const frei = mieterIds.filter((id) => !gebunden.has(id));
  if (frei.length === 0) return null;
  const weg = await client.from('mieter').delete().in('id', frei);
  if (weg.error) return fehler('serverfehler', `Mieter entfernen: ${weg.error.message}`);
  return null;
}

/** Dasselbe Aufraeumen, gesammelt fuer den Zug (ADR 0397). */
async function planeAufraeumen(
  plan: Schreibplan,
  stand: Zugstand,
  mieterIds: readonly string[],
): Promise<Fehler | null> {
  if (mieterIds.length === 0) return null;
  const noch = await stand.zuordnungenVon(mieterIds);
  if (!Array.isArray(noch)) return noch;
  const gebunden = new Set(noch.map((z) => z.mieter_id));
  const frei = [...new Set(mieterIds.filter((id) => !gebunden.has(id)))];
  if (frei.length === 0) return null;
  plan.entfernen('mieter', { id: frei }, 'Mieter entfernen');
  stand.personenEntfernt(frei);
  return null;
}

/**
 * Das Mitvermietete eines gespeicherten Mietverhaeltnisses nach der Eingabe.
 *
 * Nennt die Eingabe die Liste, ersetzt sie, was dasteht. Nennt sie nur die
 * alten Felder, fuehrt sie damit genau eine Sache der Art `sonstiges` — und
 * nur dann, wenn auch nicht mehr dasteht. Eine Garage und ein Keller, die ueber
 * die Liste gekommen sind, kann der Notbehelf nicht abbilden; er laesst sie
 * stehen. Sagt die Eingabe nichts, bleibt alles, wie es ist, und neue Stufen
 * haben ihre Betraege beim Abgleich geerbt.
 *
 * `stufen` ist die Kaltmiete, wie sie nach dem Abgleich im selben Zug steht
 * (`planeAbgleich`); frueher wurde sie hier nach dem Schreiben neu gelesen.
 */
async function planeSachenabgleich(
  plan: Schreibplan,
  stand: Zugstand,
  mvId: string,
  einheitId: string,
  m: Mietverhaeltniseingabe,
  stufen: readonly { id: string; gueltig_ab: string }[],
): Promise<Fehler | null> {
  const { client } = plan.angemeldet;
  const stufeJeTag = new Map(stufen.map((s) => [s.gueltig_ab, s.id]));

  const sachen = sachenAusEingabe(m, [...stufeJeTag.keys()]);
  if (sachen === null) return null;

  const bestand = await client.from('mietsache').select('id, art_code, bezeichnung, nummer').eq('mietverhaeltnis_id', mvId);
  if (bestand.error) return fehler('serverfehler', `Mitvermietetes lesen: ${bestand.error.message}`);
  const vorhanden = bestand.data;

  const nurNotbehelf = vorhanden.length === 0
    || (vorhanden.length === 1 && vorhanden[0].art_code === 'sonstiges');
  if (m.mietsachen === undefined && !nurNotbehelf) return null;

  if (vorhanden.length) {
    plan.entfernen('mietsache', { id: vorhanden.map((s) => s.id) }, 'Mitvermietetes entfernen');
  }
  return planeMietsachen(plan, stand, mvId, einheitId, sachen, stufeJeTag, vorhanden, true);
}

/**
 * Wie oft `legeObjektAn` neu liest, wenn ein gleichzeitig angelegtes Haus die
 * Stelle genommen hat (Migration 0145). Jeder Versuch liest den Bestand neu;
 * mehr als zwei gleichzeitige Anlagen derselben Anschrift sind nicht zu
 * erwarten. Gesetzt, nicht gemessen (ADR 0416).
 */
const STELLE_VERSUCHE = 3;

/** Die Absage, wenn die Eindeutigkeit aus Migration 0145 ein Haus abweist. */
function stelleBesetzt(e: { code?: string; message?: string }): boolean {
  return e.code === '23505' && (e.message ?? '').includes('objekt_ein_haus_je_stelle');
}

/**
 * Ein Objekt mit allem, was daran haengt.
 *
 * `sperre` sagt, nach welcher Regel eine belegte Anschrift abgewiesen wird
 * (ADR 0416): das Objektformular warnt buchstabengleich, die Uebernahme eines
 * Vertrags nach der vereinheitlichten Anschrift.
 *
 * `neueEinheiten` bekommt die Kennungen der Wohnungen, die dieser Aufruf
 * anlegt, in der Reihenfolge des Eingangs. Das zurueckgegebene Haus kann mehr
 * Wohnungen tragen: eine gleichzeitige Uebernahme haengt ihre an das eben
 * entstandene Haus (ADR 0416), und die Liste ist nach Bezeichnung sortiert.
 */
export async function legeObjektAn(
  angemeldet: Angemeldet,
  eingang: Objektaenderung,
  sperre: 'buchstabengleich' | 'vereinheitlicht' = 'buchstabengleich',
  neueEinheiten: string[] = [],
): Promise<Objektantwort> {
  const gefunden = maengelMitKennung(eingang);
  if (gefunden.length) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden.map((m) => m.satz),
      maengel_mit_kennung: gefunden,
    };
  }

  // Ohne Profil eine Absage statt eines Serverfehlers (#1154): `objekt`
  // verweist auf `profil`, wie `beleg` und `upload_abschluss`.
  const ohneProfil = await profilFehlt(angemeldet);
  if (ohneProfil) return ohneProfil;

  const { client, benutzerId } = angemeldet;

  // Ein zweites Haus an einer belegten Anschrift entsteht nur, nachdem der
  // Vermieter bestaetigt hat, dass es ein zweites Gebaeude ist -- und der
  // Server vergibt dann die Unterscheidungsnummer, nie die Oberflaeche. Zwei
  // offene Fenster bekaemen sonst dieselbe, und niemand merkte es.
  //
  // Die Pruefung steht hier und nicht in der Oberflaeche allein: eine Sperre,
  // die nur im Browser sitzt, ist keine. Der Weg ueber den Pruefbildschirm
  // (lib/server/uebernahme.ts) laeuft durch diese Funktion und ist damit
  // mitgesichert. → ADR 0147, Issue #276
  //
  // **Gelesen wird vor dem Schreiben, und dazwischen kann ein zweites Haus
  // entstehen** (Issue #1320, zwei Uebernahmen in 0,8 s). Die Datenbank haelt
  // deshalb je Anschrift und Stelle ein Haus (Migration 0145). Weist sie die
  // Stelle ab, wird neu gelesen: mit Bestaetigung bekommt das Haus die
  // naechste Stelle, ohne sie steht jetzt die Absage `anschrift_belegt` da,
  // und die Uebernahme haengt den Vertrag an das eben angelegte Haus
  // (`uebernimmVertrag`, ADR 0416).
  let objektId = '';
  for (let versuch = 1; ; versuch++) {
    const bestand = await client.from('objekt')
      .select('bezeichnung, strasse, hausnummer, plz, anschrift_nr')
      .eq('benutzer_id', benutzerId);
    if (bestand.error) {
      return fehler('serverfehler', `Anschriften lesen: ${bestand.error.message}`);
    }

    const { belegt, naechsteNr } = anschriftBelegt(
      {
        strasse: eingang.strasse ?? '',
        hausnummer: eingang.hausnummer ?? '',
        plz: eingang.plz ?? '',
      },
      bestand.data.map((o) => ({
        bezeichnung: String(o.bezeichnung ?? ''),
        strasse: String(o.strasse ?? ''),
        hausnummer: String(o.hausnummer ?? ''),
        plz: String(o.plz ?? ''),
        anschriftNr: Number(o.anschrift_nr ?? 1),
      })),
      sperre,
    );
    if (belegt.length > 0 && eingang.anschrift_bestaetigt !== true) {
      // Der Satz nennt das vorhandene Haus. Die Oberflaeche schreibt ihren
      // eigenen (ADR 0049); dieser steht fuer alle anderen Wege zur Route.
      return fehler(
        'anschrift_belegt',
        `An dieser Anschrift steht bereits ein Objekt: "${belegt[0].bezeichnung}". `
          + 'Ist dies ein zweites Gebäude, muss das bestätigt werden.',
      );
    }

    const objekt = await client.from('objekt')
      // `anschrift_nr` steht hier und nicht in `objektzeile`: jene Zeile dient
      // auch dem Aendern, und die Nummer aendert sich nie.
      .insert({
        ...objektzeile(eingang, benutzerId),
        // Fehlt die Angabe, ist ein neues Haus offen (ADR 0337, Punkt 1); ja
        // oder nein ist eine Antwort, mit Zeitpunkt (ADR 0369, Punkt 6).
        ...eigentuemergemeinschaftBeimSpeichern(eingang.ist_weg, null, new Date().toISOString()),
        anschrift_nr: naechsteNr,
        // Das Kalenderjahr ist die Vorgabe, mit der jedes Haus entsteht
        // (ADR 0166); jeder andere Beginn ist eine Angabe des Vermieters, und
        // die ueberschreibt keine Abrechnung (ADR 0335, Punkt 1).
        wirtschaftsjahr_herkunft: herkunftBeimAnlegen(eingang),
      })
      .select('id').single();
    if (objekt.error && stelleBesetzt(objekt.error) && versuch < STELLE_VERSUCHE) continue;
    if (objekt.error) return fehler('serverfehler', `Objekt anlegen: ${objekt.error.message}`);
    objektId = String((objekt.data as Record<string, unknown>).id);
    break;
  }

  // Ab hier wird zurueckgebaut, wenn etwas schiefgeht: das Objekt faellt, und
  // die Kaskade nimmt Wohnungen, Mietverhaeltnisse und Stufen mit. Ein halbes
  // Objekt waere schlimmer als keines — der Nutzer saehe es in der Liste und
  // wuesste nicht, was fehlt.
  const zurueck = async (f: Fehler): Promise<Fehler> => {
    await client.from('objekt').delete().eq('id', objektId);
    return f;
  };

  for (const e of eingang.einheiten ?? []) {
    const einheit = await client.from('einheit')
      .insert({ ...einheitszeile(e, objektId, benutzerId), ...flaechenherkunftBeimAendern(e, undefined) }).select('id').single();
    if (einheit.error) {
      return zurueck(fehler('serverfehler', `Einheit anlegen: ${einheit.error.message}`));
    }
    const einheitId = String((einheit.data as Record<string, unknown>).id);
    neueEinheiten.push(einheitId);

    for (const m of e.mietverhaeltnisse ?? []) {
      const ergebnis = await legeMietverhaeltnisAn(angemeldet, einheitId, m);
      if (typeof ergebnis !== 'string') return zurueck(ergebnis);
    }
  }

  return einObjekt(angemeldet, objektId);
}

/** Liest den Baum und gibt das eine Objekt zurueck. */
async function einObjekt(angemeldet: Angemeldet, objektId: string): Promise<Objektantwort> {
  const alle = await ladeObjektbaeume(angemeldet);
  if (!alle.ok) return alle;
  const gefunden = alle.objekte.find((o) => o.id === objektId);
  if (!gefunden) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });
  return { ok: true, objekt: gefunden };
}

/**
 * Wie lang die Felder einer Anschriftsfrage hoechstens sein duerfen. Der
 * Vergleich zaehlt Lesefehler in einer Matrix aus Zeichen mal Zeichen
 * (`abstand`): gemessen 0,24 MB Heap je 1000 Zeichen, ein Rumpf von 4 MB
 * brauchte rund 1 GB. Eine Anschrift ist weit darunter. Trifft nur den eigenen
 * Aufruf des angemeldeten Nutzers, soll aber nicht moeglich sein.
 */
export const ANSCHRIFT_HOECHSTLAENGE = { strasse: 200, hausnummer: 20, plz: 10, ort: 200 } as const;

/**
 * Ob die Frage ein brauchbarer Rumpf ist: die vier Felder und `objekt_id` sind
 * Texte oder leer, und kein Feld ist laenger als `ANSCHRIFT_HOECHSTLAENGE`.
 * Sonst `rumpf_ungueltig`, wie bei den Nachbarn, mit dem Feld, das zu lang ist.
 * Rein: keine Datenbank, deshalb ohne Datenbank pruefbar.
 */
export function pruefeAnschriftsfrage(frage: Anschriftsfrage): Fehler | null {
  const felder = ['strasse', 'hausnummer', 'plz', 'ort'] as const;
  const falsch = felder.filter((f) => frage[f] !== undefined && frage[f] !== null && typeof frage[f] !== 'string');
  if (falsch.length > 0 || (frage.objekt_id !== undefined && frage.objekt_id !== null && typeof frage.objekt_id !== 'string')) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  const zuLang = felder.find((f) => (frage[f] ?? '').length > ANSCHRIFT_HOECHSTLAENGE[f]);
  if (zuLang) {
    const h = ANSCHRIFT_HOECHSTLAENGE;
    return fehler(
      'rumpf_ungueltig',
      `Ein Feld ist zu lang. Erlaubt sind höchstens ${h.strasse} Zeichen bei der Straße, ${h.hausnummer} bei der `
      + `Hausnummer, ${h.plz} bei der Postleitzahl und ${h.ort} beim Ort.`,
      zuLang,
    );
  }
  return null;
}

/**
 * Welche Objekte des Bestands dieselbe Anschrift tragen wie eine neue, auch
 * anders geschrieben oder bis auf Lesefehler. ADR 0228, fuer die Warnung aus
 * ADR 0147. Legt nichts an und sperrt nichts.
 *
 * Die Sperre beim Anlegen (`legeObjektAn`, `anschrift_belegt`) bleibt beim
 * buchstabengleichen Schluessel, bis das Formular die Warnung hier holt: ein
 * Server, der mehr sperrt, als der Browser warnt, schickt eine Absage ohne
 * Haekchen. `objekt_id` ist das Objekt, das gerade bearbeitet wird; es findet
 * sich nie selbst.
 */
export async function aehnlicheAnschriftenImBestand(
  angemeldet: Angemeldet,
  frage: Anschriftsfrage,
): Promise<AnschriftGeprueft | Fehler> {
  const text = (w: unknown) => (typeof w === 'string' ? w : null);
  const mangel = pruefeAnschriftsfrage(frage);
  if (mangel) return mangel;

  const { client, benutzerId } = angemeldet;
  const bestand = await client.from('objekt')
    .select('id, bezeichnung, strasse, hausnummer, plz, ort')
    .eq('benutzer_id', benutzerId);
  if (bestand.error) return fehler('serverfehler', `Anschriften lesen: ${bestand.error.message}`);

  const anschriften = aehnlicheAnschriften(
    { strasse: text(frage.strasse), hausnummer: text(frage.hausnummer), plz: text(frage.plz), ort: text(frage.ort) },
    (bestand.data as Record<string, unknown>[]).map((o) => ({
      id: String(o.id),
      bezeichnung: String(o.bezeichnung ?? ''),
      strasse: String(o.strasse ?? ''),
      hausnummer: String(o.hausnummer ?? ''),
      plz: String(o.plz ?? ''),
      ort: String(o.ort ?? ''),
    })),
    text(frage.objekt_id),
  );
  return { ok: true, anschriften };
}

/**
 * Schreibt `zeile` an ein vorhandenes Objekt. Zieht es damit an eine andere
 * Anschrift (Strasse, Hausnummer oder Postleitzahl, vereinheitlicht), bekommt
 * es dort seine Stelle (ADR 0416): die naechste nach den Haeusern, die schon
 * dort stehen, sonst die 1. Ohne das wiese die Datenbank eine Anschrift ab, an
 * der schon ein Haus mit derselben Stelle steht (Migration 0145). Gesperrt
 * wird dabei nichts, wie bisher beim Aendern.
 *
 * `gefunden` ist falsch, wenn es das Objekt fuer den Angemeldeten nicht gibt.
 */
export async function aendereMitStelle(
  angemeldet: Angemeldet,
  objektId: string,
  zeile: Record<string, unknown> & Partial<Record<'strasse' | 'hausnummer' | 'plz', string>>,
): Promise<{ ok: true; gefunden: boolean } | { ok: false; meldung: string }> {
  const { client, benutzerId } = angemeldet;
  const vorher = await client.from('objekt').select('strasse, hausnummer, plz').eq('id', objektId).maybeSingle();
  if (vorher.error) return { ok: false, meldung: vorher.error.message };
  if (!vorher.data) return { ok: true, gefunden: false };
  const alt = {
    strasse: String(vorher.data.strasse ?? ''),
    hausnummer: String(vorher.data.hausnummer ?? ''),
    plz: String(vorher.data.plz ?? ''),
  };
  const neu = {
    strasse: zeile.strasse ?? alt.strasse, hausnummer: zeile.hausnummer ?? alt.hausnummer, plz: zeile.plz ?? alt.plz,
  };
  const zieht = vereinheitlichteAnschrift(neu) !== vereinheitlichteAnschrift(alt);

  for (let versuch = 1; ; versuch++) {
    let stelle: { anschrift_nr: number } | Record<string, never> = {};
    if (zieht) {
      const andere = await client.from('objekt')
        .select('bezeichnung, strasse, hausnummer, plz, anschrift_nr')
        .eq('benutzer_id', benutzerId).neq('id', objektId);
      if (andere.error) return { ok: false, meldung: andere.error.message };
      stelle = {
        anschrift_nr: anschriftBelegt(neu, andere.data.map((o) => ({
          bezeichnung: String(o.bezeichnung ?? ''),
          strasse: String(o.strasse ?? ''),
          hausnummer: String(o.hausnummer ?? ''),
          plz: String(o.plz ?? ''),
          anschriftNr: Number(o.anschrift_nr ?? 1),
        }))).naechsteNr,
      };
    }
    const geschrieben = await client.from('objekt').update({ ...zeile, ...stelle }).eq('id', objektId).select('id').maybeSingle();
    if (geschrieben.error && zieht && stelleBesetzt(geschrieben.error) && versuch < STELLE_VERSUCHE) continue;
    if (geschrieben.error) return { ok: false, meldung: geschrieben.error.message };
    return { ok: true, gefunden: geschrieben.data !== null };
  }
}

/**
 * Ein Objekt aendern.
 *
 * Wohnungen mit `id` werden geaendert, ohne `id` angelegt, fehlende geloescht.
 * Die Mietverhaeltnisse bleibender Wohnungen bleiben dabei unberuehrt — sie
 * pflegt `ersetzeMietverhaeltnisse`.
 *
 * Eine fehlende Wohnung geht nur, wenn nichts an ihr haengt, das sperrt
 * (`anhangAn`, ADR 0121), und ihre Mietverhaeltnisse nur mit ihr, wenn der
 * Vermieter genau sie bestaetigt hat (`entfernen_bestaetigt`, ADR 0493).
 * Dann nimmt die Kaskade des Schemas sie mit.
 */
export async function aendereObjekt(
  angemeldet: Angemeldet,
  objektId: string,
  eingang: Objektaenderung,
): Promise<Objektantwort> {
  const gefunden = maengelMitKennung(eingang);
  if (gefunden.length) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: gefunden.map((m) => m.satz),
      maengel_mit_kennung: gefunden,
    };
  }

  const { client, benutzerId } = angemeldet;

  const vorhanden = await client.from('objekt')
    .select('id, wirtschaftsjahr_beginn_monat, wirtschaftsjahr_beginn_tag, wirtschaftsjahr_herkunft, ist_weg, eigentuemergemeinschaft_beantwortet_am')
    .eq('id', objektId).maybeSingle();
  if (vorhanden.error) return fehler('serverfehler', `Objekt lesen: ${vorhanden.error.message}`);
  if (!vorhanden.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  const alte = await client.from('einheit').select('id, bezeichnung, wohnflaeche_m2').eq('objekt_id', objektId);
  if (alte.error) return fehler('serverfehler', `Einheiten lesen: ${alte.error.message}`);
  const alteZeilen = alte.data as Record<string, unknown>[];
  const alteIds = new Set(alteZeilen.map((e) => String(e.id)));

  // Die Wache steht vor dem ersten Schreiben. Eine Aenderung, die zur Haelfte
  // wirkt, sieht von aussen aus wie eine, die ganz gewirkt hat — ADR 0121.
  const geschickt = new Set((eingang.einheiten ?? []).map((e) => e.id).filter(Boolean));
  const faelltWeg = alteZeilen.filter((e) => !geschickt.has(String(e.id)));
  const anhang = await anhangAn(angemeldet, faelltWeg.map((e) => String(e.id)));
  if (!Array.isArray(anhang)) return anhang;
  if (anhang.length) {
    const namen = new Map(faelltWeg.map((e) => [String(e.id), String(e.bezeichnung)]));
    return {
      ...fehler(
        'wohnung_hat_anhang',
        'Diese Änderung würde eine Einheit entfernen, an der noch etwas hängt. '
          + 'Entfernt wurde nichts.',
        'einheiten',
      ),
      code: 'wohnung_hat_anhang',
      // Mit Semikolon: „das Mietverhaeltnis ab … hat A und B, C“ laese sich,
      // als hinge C am Mietverhaeltnis und nicht an der Einheit.
      maengel: anhang.map((a) => `${namen.get(a.einheitId) ?? 'Eine Einheit'}: ${a.was.join('; ')}.`),
    };
  }

  // Die Mietverhaeltnisse der wegfallenden Wohnungen gehen nur mit, wenn die
  // Bestaetigung genau sie nennt (ADR 0493). Sonst die Frage, und geschrieben
  // ist nichts. Gesperrtes ist oben schon abgewiesen: gefragt wird nur, was
  // sich danach auch entfernen laesst.
  const mitgehend = await mitgehendeMietverhaeltnisse(
    angemeldet, faelltWeg.map((e) => ({ id: String(e.id), bezeichnung: String(e.bezeichnung ?? '') })),
  );
  if (!Array.isArray(mitgehend)) return mitgehend;
  if (mitgehend.length && !genauBestaetigt(mitgehend.map((m) => m.schluessel), eingang.entfernen_bestaetigt)) {
    return einheitEntfernenFrage(mitgehend);
  }

  // Entfernt wird gleich nach der Pruefung und vor allem anderen Schreiben,
  // damit zwischen dem, was bestaetigt ist, und dem, was die Kaskade
  // mitnimmt, keine Zeit fuer ein neues Mietverhaeltnis bleibt (zweite
  // Durchsicht zu ADR 0493). Bis zum 2026-11-12 stand das Loeschen am Ende.
  const weg = faelltWeg.map((e) => String(e.id));
  if (weg.length) {
    const geloescht = await client.from('einheit').delete().in('id', weg);
    if (geloescht.error) {
      return fehler('serverfehler', `Einheit entfernen: ${geloescht.error.message}`);
    }
    // Mieter, die jetzt an keinem Mietverhaeltnis mehr haengen, gehen mit,
    // wie beim Entfernen eines Mietverhaeltnisses (ADR 0331; ADR 0493, Punkt 4).
    const aufgeraeumt = await raeumeMieterAuf(angemeldet, [...new Set(mitgehend.flatMap((m) => m.mieterIds))]);
    if (aufgeraeumt) return aufgeraeumt;
  }

  const geaendert = await aendereMitStelle(angemeldet, objektId, {
    ...objektzeile(eingang, benutzerId),
    wirtschaftsjahr_herkunft: herkunftBeimAendern(eingang, vorhanden.data as Wirtschaftsjahrstand),
    // Nur eine wirkliche Aenderung schreibt, und null setzt keine gegebene
    // Antwort zurueck (ADR 0369, Punkt 6).
    ...eigentuemergemeinschaftBeimSpeichern(eingang.ist_weg, {
      ist_weg: vorhanden.data.ist_weg ?? null,
      eigentuemergemeinschaft_beantwortet_am: vorhanden.data.eigentuemergemeinschaft_beantwortet_am ?? null,
    }, new Date().toISOString()),
  });
  if (!geaendert.ok) return fehler('serverfehler', `Objekt ändern: ${geaendert.meldung}`);

  for (const e of eingang.einheiten ?? []) {
    if (e.id && alteIds.has(e.id)) {
      const alt = alteZeilen.find((z) => String(z.id) === e.id);
      const gesetzt = await client.from('einheit')
        .update({ ...einheitszeile(e, objektId, benutzerId), ...flaechenherkunftBeimAendern(e, alt) }).eq('id', e.id);
      if (gesetzt.error) {
        return fehler('serverfehler', `Einheit ändern: ${gesetzt.error.message}`);
      }
    } else {
      const neu = await client.from('einheit')
        .insert({ ...einheitszeile(e, objektId, benutzerId), ...flaechenherkunftBeimAendern(e, undefined) }).select('id').single();
      if (neu.error) return fehler('serverfehler', `Einheit anlegen: ${neu.error.message}`);
      const neueId = String((neu.data as Record<string, unknown>).id);
      for (const m of e.mietverhaeltnisse ?? []) {
        const ergebnis = await legeMietverhaeltnisAn(angemeldet, neueId, m);
        if (typeof ergebnis !== 'string') return ergebnis;
      }
    }
  }

  return einObjekt(angemeldet, objektId);
}

/**
 * Was an Wohnungen haengt, die geloescht werden sollen, und das Loeschen
 * sperrt.
 *
 * Das Schema raeumt ueber drei Kaskaden still mit: Mietverhaeltnisse samt
 * ihren Zeitreihen, direkt zugeordnete Kostenpositionen und Betraege je Wohnung
 * aus einer Messdienstabrechnung. Der Beleg darueber bliebe auf geprueft,
 * obwohl sein Inhalt ein anderer waere. Deshalb wird vorher nachgesehen und
 * nicht hinterher aufgeraeumt — ADR 0121.
 *
 * Ein Mietverhaeltnis sperrt seit ADR 0493 nicht mehr von selbst; es geht nach
 * einer Bestaetigung mit (`mitgehendeMietverhaeltnisse`). Es sperrt, wenn an
 * ihm Geschichte haengt, mit derselben Wache wie beim Entfernen auf seiner
 * Seite (`geschichteAn`, ADR 0191).
 *
 * Eine leere Liste heisst: nichts sperrt, die Wohnungen duerfen weg.
 */
async function anhangAn(
  angemeldet: Angemeldet,
  einheitIds: string[],
): Promise<Array<{ einheitId: string; was: string[] }> | Fehler> {
  if (einheitIds.length === 0) return [];
  const { client } = angemeldet;

  // Ein Anteil ueber 0 an einer Direktzuordnung zaehlt wie die Direktzuordnung
  // selbst (ADR 0357): ohne die Einheit truegen die uebrigen still ihren
  // Anteil. Ein Anteil von 0 haelt nichts; er faellt mit der Einheit.
  const [mvs, direkt, jeWohnung, anteile] = await Promise.all([
    client.from('mietverhaeltnis').select('id, einheit_id, beginn').in('einheit_id', einheitIds),
    client.from('kostenposition').select('einheit_id').in('einheit_id', einheitIds),
    client.from('kostenposition_einheit').select('einheit_id').in('einheit_id', einheitIds),
    client.from('kostenposition_anteil').select('einheit_id').in('einheit_id', einheitIds).gt('anteil', 0),
  ]);
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  if (direkt.error) return fehler('serverfehler', `Kostenpositionen lesen: ${direkt.error.message}`);
  if (anteile.error) return fehler('serverfehler', `Anteile je Einheit lesen: ${anteile.error.message}`);
  if (jeWohnung.error) {
    return fehler('serverfehler', `Beträge je Einheit lesen: ${jeWohnung.error.message}`);
  }

  const zaehle = (zeilen: Array<{ einheit_id: string | null }>) => {
    const n = new Map<string, number>();
    for (const z of zeilen) {
      if (z.einheit_id) n.set(z.einheit_id, (n.get(z.einheit_id) ?? 0) + 1);
    }
    return n;
  };
  const geschichte = await geschichteAn(angemeldet, mvs.data.map((m) => String(m.id)));
  if (!(geschichte instanceof Map)) return geschichte;
  const jeDirekt = zaehle([...direkt.data, ...anteile.data]);
  const jeBetrag = zaehle(jeWohnung.data);

  const gefunden: Array<{ einheitId: string; was: string[] }> = [];
  for (const id of einheitIds) {
    const was: string[] = [];
    const d = jeDirekt.get(id) ?? 0;
    const b = jeBetrag.get(id) ?? 0;
    const mitGeschichte = mvs.data
      .filter((m) => m.einheit_id === id && geschichte.has(String(m.id)))
      .sort((x, y) => String(x.beginn).localeCompare(String(y.beginn)));
    for (const m of mitGeschichte) {
      was.push(`das Mietverhältnis ab ${tagText(String(m.beginn))} hat ${aufzaehlung(geschichte.get(String(m.id))!)}`);
    }
    if (d) was.push(d === 1 ? 'eine direkt zugeordnete Kostenposition' : `${d} direkt zugeordnete Kostenpositionen`);
    if (b) was.push(b === 1 ? 'ein Betrag aus einer Messdienstabrechnung' : `${b} Beträge aus Messdienstabrechnungen`);
    if (was.length) gefunden.push({ einheitId: id, was });
  }
  return gefunden;
}

/** Ein Mietverhaeltnis, das mit seiner Einheit ginge, und die Kennungen seiner Mieter zum Aufraeumen. */
type Mitgehend = MitgehendesMietverhaeltnis & { mieterIds: string[] };

/**
 * Die Mietverhaeltnisse an Wohnungen, die wegfallen sollen, mit ihren Mietern
 * und dem Schluessel fuer die Bestaetigung. ADR 0493.
 *
 * Der Schluessel ist die Kennung des Mietverhaeltnisses und ein Pruefwert
 * ueber seine Mieter (Kennung, Vor- und Nachname). Kommt ein Mieter dazu,
 * geht einer oder heisst einer anders, aendert er sich, und eine Bestaetigung
 * von vorher passt nicht mehr. Die Reihenfolge folgt den Wohnungen und darin
 * dem Beginn.
 */
async function mitgehendeMietverhaeltnisse(
  angemeldet: Angemeldet,
  einheiten: readonly { id: string; bezeichnung: string }[],
): Promise<Mitgehend[] | Fehler> {
  if (einheiten.length === 0) return [];
  const { client } = angemeldet;

  const mvs = await client.from('mietverhaeltnis')
    .select('id, einheit_id, beginn, ende').in('einheit_id', einheiten.map((e) => e.id));
  if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
  if (mvs.data.length === 0) return [];
  const mvIds = mvs.data.map((m) => String(m.id));

  const zugeordnet = await client.from('mietverhaeltnis_mieter')
    .select('mietverhaeltnis_id, mieter_id, rolle').in('mietverhaeltnis_id', mvIds);
  if (zugeordnet.error) return fehler('serverfehler', `Mieter lesen: ${zugeordnet.error.message}`);
  const mieterIds = [...new Set(zugeordnet.data.map((z) => String(z.mieter_id)))];
  const personen = mieterIds.length
    ? await client.from('mieter').select('id, vorname, nachname').in('id', mieterIds)
    : { data: [] as { id: string; vorname: string | null; nachname: string | null }[], error: null };
  if (personen.error) return fehler('serverfehler', `Mieter lesen: ${personen.error.message}`);
  const person = new Map(personen.data.map((p) => [String(p.id), p]));

  const reihe = new Map(einheiten.map((e, i) => [e.id, i]));
  const bezeichnung = new Map(einheiten.map((e) => [e.id, e.bezeichnung]));
  return mvs.data
    .map((m) => {
      const id = String(m.id);
      const leute = zugeordnet.data
        .filter((z) => String(z.mietverhaeltnis_id) === id)
        .map((z) => {
          const p = person.get(String(z.mieter_id));
          return {
            id: String(z.mieter_id),
            vorname: String(p?.vorname ?? '').trim(),
            nachname: String(p?.nachname ?? '').trim(),
            haupt: z.rolle !== 'mitmieter',
          };
        })
        .sort((a, b) => Number(b.haupt) - Number(a.haupt)
          || a.nachname.localeCompare(b.nachname, 'de')
          || a.vorname.localeCompare(b.vorname, 'de')
          || a.id.localeCompare(b.id));
      const pruefwert = createHash('sha256')
        .update(JSON.stringify(leute.map((l) => [l.id, l.vorname, l.nachname])))
        .digest('hex').slice(0, 16);
      return {
        schluessel: `${id}:${pruefwert}`,
        mietverhaeltnis_id: id,
        einheit_id: String(m.einheit_id),
        einheit: bezeichnung.get(String(m.einheit_id)) ?? '',
        beginn: String(m.beginn),
        ende: (m.ende as string | null) ?? null,
        mieter: leute.map((l) => `${l.vorname} ${l.nachname}`.trim()).filter((n) => n !== ''),
        mieterIds: leute.map((l) => l.id),
      };
    })
    .sort((a, b) => (reihe.get(a.einheit_id)! - reihe.get(b.einheit_id)!) || a.beginn.localeCompare(b.beginn));
}

/**
 * Ob die Bestaetigung genau die Mietverhaeltnisse nennt, die mitgehen: jeder
 * Schluessel da, keiner zu viel. Rein. ADR 0493, Punkt 2.
 */
export function genauBestaetigt(erwartet: readonly string[], bestaetigt: unknown): boolean {
  if (!Array.isArray(bestaetigt) || !bestaetigt.every((b) => typeof b === 'string')) return false;
  const genannt = new Set(bestaetigt as string[]);
  const gesucht = new Set(erwartet);
  return genannt.size === gesucht.size && [...gesucht].every((s) => genannt.has(s));
}

/**
 * Die Frage vor dem Entfernen: welche Mietverhaeltnisse mit welchen Mietern
 * mitgehen. Mit den Namen, weil der Vermieter den Vertrag an den Menschen
 * darin erkennt; ohne Namen am Beginn. Die Wohnung steht nur dabei, wenn
 * mehrere wegfallen. ADR 0493.
 */
export function einheitEntfernenFrage(mitgehend: readonly Mitgehend[]): EinheitEntfernenFrage {
  const mehrereWohnungen = new Set(mitgehend.map((m) => m.einheit_id)).size > 1;
  const teile = mitgehend.map((m) => {
    const wer = m.mieter.length ? `mit ${aufzaehlung(m.mieter)}` : `ab ${tagText(m.beginn)}`;
    return mehrereWohnungen && m.einheit.trim() ? `${wer} (${m.einheit.trim()})` : wer;
  });
  const genannt = teile.length === 1 ? `das Mietverhältnis ${teile[0]}` : `die Mietverhältnisse ${aufzaehlung(teile)}`;
  return {
    ...absage('einheit_entfernen_frage', 'einheit_entfernen_bestaetigen', { mitgehend: genannt, anzahl: teile.length }, 'entfernen_bestaetigt'),
    code: 'einheit_entfernen_frage',
    mietverhaeltnisse: mitgehend.map((m) => ({
      schluessel: m.schluessel, mietverhaeltnis_id: m.mietverhaeltnis_id, einheit_id: m.einheit_id,
      einheit: m.einheit, beginn: m.beginn, ende: m.ende, mieter: m.mieter,
    })),
  };
}

/**
 * Was an einem Objekt haengt, das ein Loeschen nicht ueberleben darf.
 *
 * Eine Abrechnung, die ueber den Entwurf hinaus ist, und die Zahlungen und
 * Mietanpassungen seiner Mietverhaeltnisse. Die Datenbank verweigert beides
 * seit Migration 0058 selbst; hier wird vorher gefragt, damit die Absage kommt,
 * bevor die Belegdateien aus dem Bucket geraeumt sind. → ADR 0191
 */
async function geschichteAmObjekt(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<string[] | Fehler> {
  const { client } = angemeldet;

  const [abrechnungen, einheiten] = await Promise.all([
    client.from('abrechnung').select('id').eq('objekt_id', objektId).neq('status', 'entwurf'),
    client.from('einheit').select('id').eq('objekt_id', objektId),
  ]);
  if (abrechnungen.error) return fehler('serverfehler', `Abrechnungen lesen: ${abrechnungen.error.message}`);
  if (einheiten.error) return fehler('serverfehler', `Einheiten lesen: ${einheiten.error.message}`);

  const was: string[] = [];
  const f = abrechnungen.data.length;
  if (f) was.push(anzahl(f, 'eine freigegebene Abrechnung', 'freigegebene Abrechnungen'));

  const einheitIds = einheiten.data.map((e) => e.id);
  if (einheitIds.length) {
    const mvs = await client.from('mietverhaeltnis').select('id').in('einheit_id', einheitIds);
    if (mvs.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${mvs.error.message}`);
    const mvIds = mvs.data.map((m) => m.id);
    if (mvIds.length) {
      const [zp, ap] = await Promise.all([
        client.from('zahlung').select('id').in('mietverhaeltnis_id', mvIds),
        client.from('mietanpassung').select('id').in('mietverhaeltnis_id', mvIds),
      ]);
      if (zp.error) return fehler('serverfehler', `Zahlungen lesen: ${zp.error.message}`);
      if (ap.error) return fehler('serverfehler', `Mietanpassungen lesen: ${ap.error.message}`);
      const zahlungen = zp.data.length;
      const anpassungen = ap.data.length;
      if (zahlungen) was.push(anzahl(zahlungen, 'eine erfasste Zahlung', 'erfasste Zahlungen'));
      if (anpassungen) was.push(anzahl(anpassungen, 'eine Mietanpassung', 'Mietanpassungen'));
    }
  }
  return was;
}

/**
 * Ein Objekt loeschen.
 *
 * Die Belege des Objekts liegen im Bucket unter `{benutzer_id}/{objekt_id}/`.
 * Die Kaskade des Schemas raeumt die Zeilen, nicht die Dateien — deshalb erst
 * der Bucket, dann die Zeile. Andersherum waeren die Dateien verwaist und
 * niemand wuesste mehr, wozu sie gehoerten.
 *
 * **Davor steht die Wache aus ADR 0191.** Haengt am Objekt eine freigegebene
 * Abrechnung, eine erfasste Zahlung oder eine Mietanpassung, wird nichts
 * geloescht, auch keine Datei.
 */
export async function loescheObjekt(
  angemeldet: Angemeldet,
  objektId: string,
): Promise<Loeschantwort> {
  const { client, benutzerId } = angemeldet;

  const vorhanden = await client.from('objekt').select('id').eq('id', objektId).maybeSingle();
  if (vorhanden.error) return fehler('serverfehler', `Objekt lesen: ${vorhanden.error.message}`);
  if (!vorhanden.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'objekt' });

  const anhang = await geschichteAmObjekt(angemeldet, objektId);
  if (!Array.isArray(anhang)) return anhang;
  if (anhang.length) {
    return fehler(
      'objekt_hat_anhang',
      `An diesem Objekt hängen ${aufzaehlung(anhang)}. Es wird deshalb nicht gelöscht, `
        + 'und gelöscht wurde nichts, auch keine Datei.',
    );
  }

  // Die Dateien der Belege unter dem Objekt werden beiseitegelegt und nicht
  // geloescht; ihre Zeilen haelt der Verlauf (ADR 0265). Alle, seitenweise zu
  // je tausend -- vorher hundert, dann tausend in einer Abfrage, und was
  // darueber lag, blieb jeweils verwaist im Ordner. Scheitert eine Seite,
  // wird trotzdem geloescht, wie vorher bei der einen Abfrage; was die Liste
  // nicht hergab, bleibt im Ordner liegen (siehe `dateienImOrdner`).
  const ordner = `${benutzerId}/${objektId}`;
  const dateien = await dateienImOrdner(client, ordner);
  const beiseite = dateien.length ? await legeBeiseite(client, benutzerId, dateien) : [];

  const geloescht = await client.from('objekt').delete().eq('id', objektId);
  if (geloescht.error) {
    // Die Belege stehen noch und zeigen auf ihre Dateien: zuruecklegen.
    await holeZurueck(client, benutzerId, beiseite);
    return fehler('serverfehler', `Objekt loeschen: ${geloescht.error.message}`);
  }
  return { ok: true };
}

/** `2021-03-01` als `01.03.2021`, so wie der Vermieter ein Datum liest. */
function tagText(iso: string): string {
  const [jahr, monat, tag] = iso.slice(0, 10).split('-');
  return `${tag}.${monat}.${jahr}`;
}

/** `a`, `a und b`, `a, b und c`. */
function aufzaehlung(teile: readonly string[]): string {
  if (teile.length <= 1) return teile.join('');
  return `${teile.slice(0, -1).join(', ')} und ${teile[teile.length - 1]}`;
}

/** `eine erfasste Zahlung`, `3 erfasste Zahlungen`. */
function anzahl(n: number, eins: string, viele: string): string {
  return n === 1 ? eins : `${n} ${viele}`;
}

/**
 * Welche gespeicherte Zeile welche Eingabe meint.
 *
 * Zuerst ueber die Kennung, wenn die Eingabe eine traegt. Dann ueber den
 * Beginn: zwei Mietverhaeltnisse derselben Wohnung duerfen sich nicht
 * ueberschneiden (Migration 0001), also beginnen sie nie am selben Tag. Dann
 * ueber den Hauptmieter (ADR 0270): wer einen falsch gelesenen Beginn
 * berichtigt, aendert den Namen nicht. Was danach auf keiner Seite ein
 * Gegenstueck hat, ist neu oder faellt weg.
 *
 * Der Hauptmieter zaehlt nur, wenn er auf beiden Seiten genau einmal unter
 * den noch Offenen steht. Zwei gleiche Namen waeren geraten; dann bleibt es
 * beim alten Weg, und die Absage nennt, was daran haengt. Fehlt der Name auf
 * einer Seite (`name` nicht angegeben oder leer), zaehlt er nicht.
 *
 * Erst wenn Beginn **und** Hauptmieter geaendert sind und die Eingabe keine
 * Kennung traegt, ist es ein neues Mietverhaeltnis. `weg` nennt, was ohne
 * Gegenstueck bleibt; geloescht wird es seit ADR 0331 nicht mehr, nur noch,
 * was die Liste ausdruecklich zum Entfernen nennt (`teileListeAuf`).
 */
export function ordneZuBestand(
  bestehend: readonly { id: string; beginn: string; name?: string | null }[],
  eingaben: readonly { id?: string; beginn: string; name?: string | null }[],
): { paare: Array<{ id: string; index: number }>; neu: number[]; weg: string[] } {
  const frei = new Map(bestehend.map((b) => [b.id, b]));
  const paare: Array<{ id: string; index: number }> = [];
  const offen: number[] = [];

  eingaben.forEach((e, index) => {
    if (e.id && frei.has(e.id)) {
      paare.push({ id: e.id, index });
      frei.delete(e.id);
    } else {
      offen.push(index);
    }
  });

  const ohneBeginn: number[] = [];
  for (const index of offen) {
    const treffer = [...frei.values()].find((b) => b.beginn === eingaben[index].beginn);
    if (treffer) {
      paare.push({ id: treffer.id, index });
      frei.delete(treffer.id);
    } else {
      ohneBeginn.push(index);
    }
  }

  const neu: number[] = [];
  const name = (wert: string | null | undefined) => namensform(wert);
  for (const index of ohneBeginn) {
    const gesucht = name(eingaben[index].name);
    const treffer = gesucht === '' ? [] : [...frei.values()].filter((b) => name(b.name) === gesucht);
    const gleichGesucht = ohneBeginn.filter((i) => name(eingaben[i].name) === gesucht).length;
    if (treffer.length === 1 && gleichGesucht === 1) {
      paare.push({ id: treffer[0].id, index });
      frei.delete(treffer[0].id);
    } else {
      neu.push(index);
    }
  }

  return { paare, neu, weg: [...frei.keys()] };
}

/**
 * Ein Name zum Vergleichen: klein, ohne Leerzeichen und Satzzeichen. Aus
 * "Erika  Muster" und "erika muster" wird dasselbe. ADR 0270.
 */
export function namensform(name: string | null | undefined): string {
  return (name ?? '').toLocaleLowerCase('de-DE').replace(/[^\p{L}\p{N}]/gu, '');
}

/** Der Hauptmieter einer Eingabe als ein Name, wie ihn `ordneZuBestand` vergleicht. */
function hauptmieterDerEingabe(m: Mietverhaeltniseingabe): string {
  const h = m?.mieter?.length ? ersterHauptmieter(m.mieter) : m?.hauptmieter;
  return `${h?.vorname ?? ''} ${h?.nachname ?? ''}`;
}

/**
 * Was an Mietverhaeltnissen haengt, das ein Loeschen nicht ueberleben darf.
 *
 * Erfasste Zahlungen, Mietanpassungen und die Positionen einer festgehaltenen
 * Abrechnung. Die Datenbank verweigert das Loeschen seit Migration 0058 selbst;
 * hier wird vorher nachgesehen, damit die Absage sagt, woran es liegt, und
 * damit nichts halb geschrieben ist, wenn sie kommt. → ADR 0191
 */
async function geschichteAn(
  angemeldet: Angemeldet,
  ids: readonly string[],
): Promise<Map<string, string[]> | Fehler> {
  const gefunden = new Map<string, string[]>();
  if (ids.length === 0) return gefunden;
  const { client } = angemeldet;

  const [zahlungen, anpassungen, positionen, dokumente, monate] = await Promise.all([
    client.from('zahlung').select('mietverhaeltnis_id').in('mietverhaeltnis_id', ids),
    client.from('mietanpassung').select('mietverhaeltnis_id').in('mietverhaeltnis_id', ids),
    client.from('abrechnung_position').select('mietverhaeltnis_id, abrechnung_id').in('mietverhaeltnis_id', ids),
    // Freigegebene Dokumente an den Mieter; Entwuerfe gehen mit (0072, ADR 0246).
    client.from('ausgangsfassung').select('mietverhaeltnis_id').in('mietverhaeltnis_id', ids).neq('zustand', 'entwurf'),
    // Als bezahlt markierte Monate im Mieteingang (ADR 0458): sie speisen die
    // Vorauszahlung der Abrechnung und gingen sonst still mit (Migration
    // 0151, Kaskade). Seit dem 2026-11-12, Durchsicht zu ADR 0493.
    client.from('miete_monat').select('mietverhaeltnis_id').in('mietverhaeltnis_id', ids).eq('bezahlt', true),
  ]);
  if (zahlungen.error) return fehler('serverfehler', `Zahlungen lesen: ${zahlungen.error.message}`);
  if (anpassungen.error) return fehler('serverfehler', `Mietanpassungen lesen: ${anpassungen.error.message}`);
  if (positionen.error) return fehler('serverfehler', `Abrechnungspositionen lesen: ${positionen.error.message}`);
  if (dokumente.error) return fehler('serverfehler', `Dokumente lesen: ${dokumente.error.message}`);
  if (monate.error) return fehler('serverfehler', `Mieteingänge lesen: ${monate.error.message}`);

  const zaehle = (zeilen: readonly { mietverhaeltnis_id: string }[], id: string) =>
    zeilen.filter((z) => z.mietverhaeltnis_id === id).length;
  const zp = zahlungen.data;
  const ap = anpassungen.data;
  const pp = positionen.data;

  for (const id of ids) {
    const was: string[] = [];
    const z = zaehle(zp, id);
    const a = zaehle(ap, id);
    const p = new Set(pp.filter((x) => x.mietverhaeltnis_id === id).map((x) => x.abrechnung_id)).size;
    if (z) was.push(anzahl(z, 'eine erfasste Zahlung', 'erfasste Zahlungen'));
    if (a) was.push(anzahl(a, 'eine Mietanpassung', 'Mietanpassungen'));
    if (p) was.push(anzahl(p, 'eine festgehaltene Abrechnung', 'festgehaltene Abrechnungen'));
    const d = zaehle(dokumente.data, id);
    if (d) was.push(anzahl(d, 'ein freigegebenes Dokument an den Mieter', 'freigegebene Dokumente an den Mieter'));
    const b = zaehle(monate.data, id);
    if (b) was.push(anzahl(b, 'einen als bezahlt markierten Monat', 'als bezahlt markierte Monate'));
    if (was.length) gefunden.set(id, was);
  }
  return gefunden;
}

/**
 * Die Absage, wenn ein Mietverhaeltnis mit Geschichte entfernt werden soll.
 *
 * Seit ADR 0331 loescht nur noch ein ausdrueckliches Entfernen. Der Satz,
 * dass ein Mietverhaeltnis mit geaendertem Beginn und Hauptmieter als neues
 * zaehlt und das alte wegfaellt, ist damit entfallen: das alte bleibt.
 */
export function anhangsmeldung(betroffen: ReadonlyArray<{ beginn: string; was: string[] }>): string {
  const saetze = [...betroffen]
    .sort((a, b) => a.beginn.localeCompare(b.beginn))
    .map((e) => `Das Mietverhältnis ab ${tagText(e.beginn)} hat ${aufzaehlung(e.was)}.`);
  return [
    'Ein Mietverhältnis, an dem Geld oder eine Abrechnung hängt, lässt sich nicht entfernen. '
      + 'Gespeichert wurde nichts.',
    ...saetze,
  ].join(' ');
}

/** Ob ein Eintrag der Liste ein Mietverhaeltnis zum Entfernen nennt. ADR 0331. */
function istEntfernung(m: unknown): m is Mietverhaeltnisentfernung {
  return typeof m === 'object' && m !== null && (m as { entfernen?: unknown }).entfernen === true;
}

/**
 * Teilt die Liste der Oberflaeche in das, was gespeichert, und das, was
 * entfernt werden soll. ADR 0331.
 *
 * Gespeichert wird jede Eingabe; entfernt nur, was die Liste mit Kennung und
 * `entfernen: true` nennt und in dieser Wohnung steht. Eine Kennung, die es
 * hier nicht (mehr) gibt, aendert nichts: wer zweimal entfernt, hat einmal
 * entfernt. Ein Mietverhaeltnis, das in der Liste einfach fehlt, bleibt
 * stehen. Rein.
 */
export function teileListeAuf(
  bestand: readonly { id: string }[],
  eingaben: readonly unknown[],
): { liste: Mietverhaeltniseingabe[]; entfernen: string[] } | Fehler {
  const liste: Mietverhaeltniseingabe[] = [];
  const genannt = new Set<string>();
  for (const e of eingaben) {
    if (!istEntfernung(e)) {
      liste.push(e as Mietverhaeltniseingabe);
      continue;
    }
    if (typeof e.id !== 'string' || e.id.trim() === '') {
      return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
    }
    genannt.add(e.id);
  }
  if (liste.some((m) => m?.id !== undefined && genannt.has(m.id))) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {});
  }
  return { liste, entfernen: bestand.map((b) => b.id).filter((id) => genannt.has(id)) };
}

/**
 * Die Mietverhaeltnisse einer Wohnung speichern. → ADR 0191, ADR 0331
 *
 * Die Oberflaeche schickt die ganze Liste. Abgeglichen wird sie gegen das, was
 * dasteht (`ordneZuBestand`): ein wiedererkanntes Mietverhaeltnis wird
 * geaendert und bleibt dieselbe Zeile, ein neues angelegt. **Geloescht wird
 * nur, was die Liste ausdruecklich zum Entfernen nennt** (`{ id, entfernen:
 * true }`). Eines, das in der Liste einfach fehlt, bleibt stehen.
 *
 * Bis zum 2026-10-09 wurde geloescht, was fehlte. Im Einrichtungslauf vom
 * 2026-10-08 kamen so fuenf leere Listen an, und fuenf Mietverhaeltnisse aus
 * Vertraegen waren ohne Meldung weg (#933). Eine leere Liste aus Versehen sah
 * fuer den Server genauso aus wie eine gewollte.
 *
 * Bis zum 2026-09-23 wurde ersetzt: alle loeschen, alle neu anlegen. Die
 * Kaskade des Schemas nahm dabei erfasste Zahlungen und Mietanpassungen mit,
 * und die Betraege fuer Garage und Keller auch.
 *
 * **Die Wache steht vor dem ersten Schreiben.** Haengt an einem Mietverhaeltnis,
 * das wegfallen wuerde, eine Zahlung, eine Anpassung oder eine festgehaltene
 * Abrechnung, wird nichts geschrieben, und die Absage nennt es — dasselbe
 * Muster wie ADR 0121 fuer die Wohnung.
 *
 * **Die Reihenfolge haelt die Ueberschneidungsbedingung.** Zwei
 * Mietverhaeltnisse derselben Wohnung duerfen sich an keinem Tag
 * ueberschneiden, und die Datenbank prueft das nach jeder Anweisung. Also
 * zuerst loeschen, dann was kuerzer wird, dann was laenger wird, zuletzt
 * anlegen.
 */
export async function ersetzeMietverhaeltnisse(
  angemeldet: Angemeldet,
  einheitId: string,
  eingaben: Array<Mietverhaeltniseingabe | Mietverhaeltnisentfernung>,
): Promise<Objektliste | MaengelGefunden> {
  const { client } = angemeldet;
  const gespeichert = (eingaben ?? []).filter((m) => !istEntfernung(m)) as Mietverhaeltniseingabe[];

  // **Vor dem ersten Lesen und Schreiben.** Den Rest prueft hier die
  // Datenbank, aber deren Absage kommt als Serverfehler an, mit dem Satz
  // "nicht bei Ihren Angaben" -- bei einem Ende vor dem Beginn das Gegenteil
  // dessen, was los ist (#630). Nur der Zeitraum, nicht die ganze
  // `mietverhaeltnismaengel`: ein Mietverhaeltnis ohne Namen, etwa aus einem
  // unvollstaendig gelesenen Vertrag, soll sich an seinem Beginn weiter
  // berichtigen lassen, ohne dass eine fremde Pflicht dazwischenkommt.
  const zeitraum = gespeichert.flatMap((m, i) => zeitraummaengelMitKennung(m, {
    ort: DATUM.test(m?.beginn ?? '') ? `Das Mietverhältnis ab ${tagText(m.beginn)}` : `Mietverhältnis ${i + 1}`,
    pfad: `mietverhaeltnisse.${i + 1}.`,
  }));
  if (zeitraum.length) {
    return {
      ...absage('angaben_unvollstaendig', 'angaben_unvollstaendig', {}),
      code: 'angaben_unvollstaendig',
      maengel: zeitraum.map((m) => m.satz),
      maengel_mit_kennung: zeitraum,
    };
  }

  const einheit = await client.from('einheit')
    .select('id, objekt_id').eq('id', einheitId).maybeSingle();
  if (einheit.error) return fehler('serverfehler', `Einheit lesen: ${einheit.error.message}`);
  if (!einheit.data) return absage('objekt_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'einheit' });

  const alte = await client.from('mietverhaeltnis')
    .select('id, beginn, ende').eq('einheit_id', einheitId);
  if (alte.error) return fehler('serverfehler', `Mietverhältnisse lesen: ${alte.error.message}`);
  const bestand = alte.data;
  const geteilt = teileListeAuf(bestand, eingaben ?? []);
  if ('ok' in geteilt) return geteilt;
  const { liste, entfernen } = geteilt;
  // Abgeglichen wird nur gegen das, was bleiben soll: ein Mietverhaeltnis zum
  // Entfernen ist kein Gegenstueck fuer eine Eingabe.
  const bleibt = bestand.filter((b) => !entfernen.includes(b.id));
  let zuordnung = ordneZuBestand(bleibt, liste.map((m) => ({ id: m.id, beginn: m.beginn })));

  // Die Namen nur, wenn sie etwas entscheiden koennen: es bleibt auf beiden
  // Seiten etwas ohne Gegenstueck (ADR 0270).
  if (zuordnung.neu.length && zuordnung.weg.length) {
    const namen = await mieterJeMietverhaeltnis(angemeldet, zuordnung.weg);
    if (!(namen instanceof Map)) return namen;
    const mitNamen = bleibt.map((b) => {
      const h = ersterHauptmieter(namen.get(b.id));
      return { ...b, name: `${h.vorname} ${h.nachname}` };
    });
    zuordnung = ordneZuBestand(mitNamen, liste.map((m) => ({ id: m.id, beginn: m.beginn, name: hauptmieterDerEingabe(m) })));
  }

  // Was ohne Gegenstueck bleibt (`zuordnung.weg`), bleibt stehen. ADR 0331.
  const anhang = await geschichteAn(angemeldet, entfernen);
  if (!(anhang instanceof Map)) return anhang;
  if (anhang.size) {
    const beginnJeId = new Map(bestand.map((b) => [b.id, b.beginn]));
    return fehler('mietverhaeltnis_hat_anhang', anhangsmeldung(
      [...anhang].map(([id, was]) => ({ beginn: beginnJeId.get(id) ?? '', was })),
    ));
  }

  // Endet eine Wohnung, an der eine Garage aus eigenem Vertrag haengt, wird
  // gefragt, ob sie mitendet (ADR 0346, Punkt 6). Vor dem ersten Schreiben.
  const altEnde = new Map(bestand.map((b) => [b.id, b.ende as string | null]));
  const aenderungen = zuordnung.paare.map((p) => ({
    mietverhaeltnis_id: p.id, ende_alt: altEnde.get(p.id) ?? null, ende_neu: liste[p.index].ende ?? null,
  }));
  const verbunden = aenderungen.some((a) => a.ende_neu !== null)
    ? await client.from('mietverhaeltnis').select('id, verbunden_mit, beginn, ende').in('verbunden_mit', aenderungen.map((a) => a.mietverhaeltnis_id))
    : { data: [], error: null };
  if (verbunden.error) return fehler('serverfehler', `Garagen lesen: ${verbunden.error.message}`);
  const amEnde = garagenAmEnde(aenderungen, (verbunden.data ?? []) as VerbundeneGarage[]);
  const indexJeId = new Map(zuordnung.paare.map((p) => [p.id, p.index]));
  const offen = amEnde.find((g) => typeof liste[indexJeId.get(g.mietverhaeltnis_id)!].garage_endet_mit !== 'boolean');
  if (offen) {
    // Wortlaut offen (Meldungsdurchsicht): der Satz ist ein Platzhalter.
    return absage('garage_frage', 'garage_endet_mit_frage', { datum: tagText(offen.ende) }, `mietverhaeltnisse.${indexJeId.get(offen.mietverhaeltnis_id)! + 1}.garage_endet_mit`);
  }

  // Ab hier in einem Zug (ADR 0397): gesammelt in der Reihenfolge, die bisher
  // geschrieben wurde, und am Ende als eine Transaktion. Scheitert ein
  // Schritt, ist nichts geschrieben -- auch kein Ende einer Garage, und beim
  // naechsten Versuch wird wieder gefragt. Bis zum 2026-10-18 stand ein
  // geloeschtes Mietverhaeltnis ohne sein neues da, wenn danach etwas brach
  // (#700); die Garage hatte einen Rueckweg von Hand.
  const plan = new Schreibplan(angemeldet);
  const stand = new Zugstand(angemeldet);

  if (entfernen.length) {
    const zugeordnet = await client.from('mietverhaeltnis_mieter')
      .select('mieter_id').in('mietverhaeltnis_id', entfernen);
    if (zugeordnet.error) return fehler('serverfehler', `Mieter lesen: ${zugeordnet.error.message}`);
    plan.entfernen('mietverhaeltnis', { id: entfernen }, 'Mietverhältnisse entfernen');
    for (const id of entfernen) stand.zuordnungenGeloest(id);
    const aufgeraeumt = await planeAufraeumen(plan, stand, zugeordnet.data.map((z) => z.mieter_id));
    if (aufgeraeumt) return aufgeraeumt;
  }

  const altJeId = new Map(bestand.map((b) => [b.id, b]));
  const kuerzer = (p: { id: string; index: number }) => {
    const alt = altJeId.get(p.id)!;
    const neu = liste[p.index];
    const neuesEnde = neu.ende ?? null;
    const endeFrueher = neuesEnde === null
      ? alt.ende === null
      : alt.ende === null || neuesEnde <= alt.ende;
    return neu.beginn >= alt.beginn && endeFrueher;
  };
  const reihenfolge = [
    ...zuordnung.paare.filter(kuerzer),
    ...zuordnung.paare.filter((p) => !kuerzer(p)),
  ];
  // Mit Ja endet die Garage am selben Tag, und ihre Stufen laufen dort aus.
  // Vor der Wohnung, wie bisher.
  for (const g of amEnde) {
    if (liste[indexJeId.get(g.mietverhaeltnis_id)!].garage_endet_mit !== true) continue;
    const beendet = await planeEnde(plan, g.garage_id, g.ende, false);
    if (beendet) return beendet;
  }

  for (const { id, index } of reihenfolge) {
    const geaendert = await planeAenderung(plan, stand, id, einheitId, liste[index]);
    if (geaendert) return geaendert;
  }

  for (const index of zuordnung.neu) {
    const ergebnis = await planeNeuesMietverhaeltnis(plan, stand, einheitId, liste[index], true);
    if (typeof ergebnis !== 'string') return ergebnis;
  }

  const zug = await plan.ausfuehren('speichere_mietverhaeltnisse');
  if (!zug.ok) return zugAbsage(zug);

  return ladeObjektbaeume(angemeldet);
}
