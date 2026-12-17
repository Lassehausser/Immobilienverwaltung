// Ein Rechenstand wird festgehalten und freigegeben, ADR 0054.
//
// Hier endet der Weg, den ADR 0002 beschreibt: entwurf, geprueft, versendet.
// Der Uebergang zu geprueft ist eine Nutzerhandlung und keine
// Bestaetigungsabfrage — Regel 8.
//
// Was hier entsteht, ist ein **Schnappschuss**: das Ergebnis, wie es zum
// Zeitpunkt der Freigabe war, mitsamt der Fassung des Rechenkerns. Aendert
// sich spaeter eine Zahl im Bestand, aendert sich der freigegebene Stand nicht
// mit. Ein Dokument, das dem Mieter zugegangen ist, laesst sich nicht
// rueckwirkend anders rechnen.

import { ladeUndRechne, ungepruefteImZeitraum, type Serverbefund, type Serverhindernis } from './abrechnung.ts';
import { fingerabdruck } from './fingerabdruck.ts';
import { vermerkeMitFreigabe } from './bestaetigen.ts';
import { absage, fehler, mitUrsache, type Angemeldet } from './supabase.ts';
import type { Json } from '../database.types.ts';
import { heute } from './heute.ts';
import type {
  Fehler, Festgehalten, Freigabe, Gerechnet, NichtGerechnet, Rechenansicht,
} from '../vertrag.ts';

/**
 * Die Fassung des Rechenkerns.
 *
 * Steht in `abrechnung.engine_version` und ist `not null`. Sie beantwortet die
 * Frage, die bei einer alten Abrechnung als erste kommt: **womit** wurde das
 * gerechnet. Von Hand gepflegt, weil eine aus Git abgeleitete Angabe nach
 * ADR 0009 in keiner erzeugten Groesse stehen darf.
 *
 * 2026-10-01: Das Ergebnis traegt die Bezugsgroessen je Zeile und die
 * Personenskala (ADR 0246). Die Betraege sind dieselben; ein Entwurf von
 * vorher gilt trotzdem als anderes Ergebnis und wird beim naechsten
 * Festhalten ersetzt, samt seiner Haken (ADR 0205).
 *
 * 2026-10-05: Beim Leistungsprinzip zaehlt eine Rechnung ueber die
 * Jahresgrenze nur mit ihrem Teil, Hausgeld und Messdienst im Jahr, in dem
 * ihr Zeitraum endet (ADR 0290). Die Betraege solcher Objekte aendern sich.
 * Am selben Tag wirkt ein Vorwegabzug auch bei Einheiten, Personen und
 * Verbrauch (ADR 0288); bis dahin fiel er dort still weg. Das Datum bleibt,
 * weil beides an einem Tag kam.
 *
 * 2026-10-06: Abschlagsrechnung und Mahnung tragen keine eigenen Kosten mehr
 * (ADR 0296). Die Betraege von Objekten mit einem solchen Beleg aendern sich.
 *
 * 2026-10-06.2: Abgezogen wird die geleistete Vorauszahlung, wenn ein Betrag
 * angegeben ist (ADR 0303). Bei "vollstaendig gezahlt" bleibt das Ergebnis
 * gleich; mit einem Betrag aendern sich Abzug und Ergebnis. Ein eigener
 * Wert, obwohl am selben Tag: der erste Stand vom 2026-10-06 war schon auf
 * main und kann festgehalten sein.
 *
 * 2026-10-13: Kostenpositionen derselben Kostenart und desselben
 * Lieferanten gehen als eine Zeile in die Verteilung (ADR 0347). Die Anteile
 * solcher Zeilen aendern sich um die abgeschnittenen Cent; die Zeilen stehen
 * nach dem Katalog statt nach Kennung und tragen `zusammengefasstAus`.
 * Wie bei jeder Anhebung gilt jeder Stand der alten Fassung als anderes
 * Ergebnis (ADR 0205). Ein freigegebener Stand bleibt, wie er ist. Ein
 * Entwurf wird beim naechsten Festhalten ersetzt; sind an ihm schon einzelne
 * Fassungen freigegeben, verlieren diese dabei ihren Verweis auf den Stand
 * und die Haken, waehrend Fassung, Zustand und PDF bleiben. Am 13.10. betraf
 * das keinen Stand.
 *
 * 2026-10-15: Kostenpositionen derselben Kostenart gehen als eine Zeile in
 * die Verteilung, gleich von welchem Lieferanten (ADR 0371, ersetzt ADR
 * 0347). Die Anteile solcher Zeilen aendern sich um die abgeschnittenen
 * Cent; die Zeile heisst wie ihre Kostenart, ohne Lieferant, und zwei Zeilen
 * derselben Kostenart stehen in fester Folge der Schluessel statt nach dem
 * Alphabet. Fuer Staende von vorher gilt dasselbe wie am 2026-10-13: ein
 * freigegebener bleibt, ein Entwurf wird beim naechsten Festhalten ersetzt.
 *
 * 2026-10-15.2: Eine Kostenzeile, die schon als Posten in einer
 * Messdienstabrechnung desselben Hauses steht, geht nicht zusaetzlich in die
 * Verteilung ein (ADR 0372, im Zweifelsfall ADR 0376); die Summen und Anteile
 * solcher Abrechnungen sinken um diese Zeilen. Fuer Staende von vorher gilt
 * dasselbe wie oben.
 *
 * 2026-10-18.1: Beim Leistungsprinzip geht der Cent, der beim Teilen einer
 * Rechnung auf zwei Abrechnungsjahre abgeschnitten wird, in das Jahr mit der
 * niedrigeren Summe (ADR 0290, Folgen; ADR 0398, Punkt 5; Lasse, Frage 61);
 * die Teile ergeben zusammen den ganzen Betrag. Summen und Anteile solcher
 * Abrechnungen steigen um hoechstens einen Cent je geteilter Zeile. Fuer
 * Staende von vorher gilt dasselbe wie oben.
 *
 * 2026-11-12: Das Ergebnis traegt den Betrag beim Vermieter zusaetzlich in
 * Teilen: Leerstand, Rundung und Uebriges neben den nicht umlagefaehigen
 * Kosten (Issue #1563, Folgen an ADR 0025 und 0026). Die Betraege sind
 * dieselben; wie am 2026-10-01 gilt ein Stand von vorher trotzdem als anderes
 * Ergebnis: ein freigegebener bleibt, ein Entwurf wird beim naechsten
 * Festhalten ersetzt, und seine Haken sind neu zu setzen.
 */
export const RECHENSTAND = '2026-11-12';

export type { Freigabe };

export type Festhalten = Festgehalten | NichtGerechnet | Fehler;

/** Ein gespeicherter Stand, soweit der Vergleich ihn braucht. */
type Stand = { id: string; status: string; ergebnis_snapshot: unknown; engine_version: string };

type Gerechnetes = {
  ok: true;
  befund: Gerechnet;
  /** Das Ergebnis in der Form, in der es gespeichert wird und aus `jsonb` zurueckkommt. */
  ergebnis: Json;
  abdruck: string;
  /** Die Staende dieses Zeitraums, die nicht ersetzt sind. */
  vorhanden: Stand[];
};

/**
 * Rechnet und liest die gespeicherten Staende desselben Zeitraums. Schreibt
 * nichts.
 *
 * Beides gleichzeitig: die Staende werden je Objekt gelesen und erst danach
 * auf den Zeitraum beschraenkt, den das Rechnen nennt.
 */
async function rechneUndLies(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Gerechnetes | NichtGerechnet | Fehler> {
  // `ladeUndRechne` wirft, wenn die Datenbank nicht antwortet. Hier gefangen
  // wie an den anderen Aufrufern, damit die Antwort die Form eines
  // Serverfehlers hat und ins Protokoll kommt, statt als rohe 500 aus Next
  // (Gesamtpruefung 2026-10-19, ADR 0129).
  let befund: Serverbefund;
  let staende: Awaited<ReturnType<typeof liesStaende>>;
  try {
    [befund, staende] = await Promise.all([
      ladeUndRechne(angemeldet, objektId, jahr) as Promise<Serverbefund>,
      liesStaende(angemeldet, objektId),
    ]);
  } catch (e) {
    return fehler('serverfehler', `Abrechnung rechnen: ${e instanceof Error ? e.message : String(e)}`);
  }
  // Unveraendert weiterreichen und nicht einpacken: der Befund traegt seinen
  // Code und seine Gruende schon, und eine zweite Huelle darum haette dieselbe
  // Auskunft an zwei Stellen.
  if (!befund.ok) return befund;
  if (staende.error) {
    return fehler('serverfehler', `Vorhandene Abrechnung lesen: ${staende.error.message}`);
  }
  const ergebnis: Json = JSON.parse(JSON.stringify(befund.abrechnung));
  return {
    ok: true,
    befund,
    ergebnis,
    abdruck: fingerabdruck(ergebnis, RECHENSTAND),
    vorhanden: staendeIm(staende.data, befund.zeitraum),
  };
}

/** Die Staende eines Objekts, die nicht ersetzt sind. */
function liesStaende(angemeldet: Angemeldet, objektId: string) {
  return angemeldet.client.from('abrechnung')
    .select('id, status, zeitraum_von, zeitraum_bis, ergebnis_snapshot, engine_version')
    .eq('objekt_id', objektId)
    .neq('status', 'ersetzt');
}

/** Die gelesenen Staende eines Objekts, beschraenkt auf einen Zeitraum. Rein. */
function staendeIm(
  zeilen: ReadonlyArray<{ id: unknown; status: unknown; zeitraum_von: unknown; zeitraum_bis: unknown; ergebnis_snapshot: unknown; engine_version: unknown }>,
  zeitraum: { von: string; bis: string },
): Stand[] {
  return zeilen
    .filter((a) => a.zeitraum_von === zeitraum.von && a.zeitraum_bis === zeitraum.bis)
    .map((a) => ({
      id: String(a.id),
      status: String(a.status),
      ergebnis_snapshot: a.ergebnis_snapshot,
      engine_version: String(a.engine_version),
    }));
}

/**
 * Der Name der Regel, die je Objekt, Zeitraum und Zustand nur einen Stand
 * zulaesst (Migration 0001, Zeile 421).
 */
const EIN_STAND_JE_ZEITRAUM = 'abrechnung_objekt_id_zeitraum_von_zeitraum_bis_status_key';

/**
 * Ob das Anlegen eines Entwurfs daran gescheitert ist, dass ein gleichzeitiger
 * Aufruf fuer denselben Zeitraum eben einen angelegt hat. Issue #1194. Rein.
 *
 * So geschehen am 2026-10-15: drei Karten "Neu erzeugen" kurz nacheinander,
 * jeder Aufruf las denselben alten Entwurf, loeschte ihn und legte einen neuen
 * an, und der zweite stiess an diese Regel. Erkannt am Namen der Regel und
 * nicht an jeder Verletzung einer Eindeutigkeit: eine andere bleibt, was sie
 * war.
 */
export function gleichzeitigAngelegt(f: { message?: string | null } | null | undefined): boolean {
  return Boolean(f?.message?.includes(EIN_STAND_JE_ZEITRAUM));
}

/** Ob ein gespeicherter Stand genau dieses Ergebnis traegt. ADR 0205. */
function traegt(stand: Stand, ergebnis: unknown): boolean {
  return stand.engine_version === RECHENSTAND && gleicherInhalt(stand.ergebnis_snapshot, ergebnis);
}

/** Die Absage, wenn sich das Ergebnis seit dem Oeffnen geaendert hat. ADR 0231. */
function standGeaendert(): Fehler {
  return absage('stand_geaendert', 'stand_geaendert', { gegenstand: 'abrechnung' });
}

/**
 * Rechnen, ohne zu schreiben, und dazu, was ein gespeicherter Stand traegt.
 * ADR 0231.
 *
 * Das Oeffnen der Schritte "Bestaetigen" und "Abschluss" haelt nichts fest.
 * Was die Seite braucht, um die Haken zu zeigen, liest es: die Freigaben
 * eines Standes mit gleichem Ergebnis, und ob ein Entwurf mit anderem
 * Ergebnis dasteht, dessen Haken nicht mehr gelten.
 */
export async function ladeRechenansicht(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
): Promise<Rechenansicht | NichtGerechnet | Fehler> {
  const gerechnet = await rechneUndLies(angemeldet, objektId, jahr);
  if (!gerechnet.ok) return gerechnet;
  const { befund, ergebnis, abdruck, vorhanden } = gerechnet;

  const gleich = vorhanden.find((a) => traegt(a, ergebnis));
  let freigegeben: string[] = [];
  if (gleich) {
    const gelesen = await freigegebeneMietverhaeltnisse(angemeldet, gleich.id);
    if (!gelesen.ok) return gelesen;
    freigegeben = gelesen.ids;
  }
  // Ist keiner gleich, zeigt die Seite den ersten, der nicht ersetzt ist. Mehr
  // als einer steht je Zeitraum nur, wenn etwas schiefgegangen ist.
  const gezeigt = gleich ?? vorhanden[0];

  return {
    ...befund,
    fingerabdruck: abdruck,
    freigegeben,
    entwurf_abweichend: vorhanden.some((a) => a.status === 'entwurf' && !traegt(a, ergebnis)),
    // Der Abdruck des gespeicherten Ergebnisses, nicht des frisch gerechneten.
    // Nur mit ihm laesst sich ein Stand, der kein Entwurf mehr ist, noch
    // bedienen, wenn sich seither Daten oder Rechenkern geaendert haben --
    // sonst klemmten "versendet" und gerade "ersetzt", der Ausweg dafuer.
    // Durchsicht von #509, 2026-09-30.
    festgehalten: gezeigt
      ? {
        abrechnung_id: gezeigt.id,
        status: gezeigt.status as Freigabe,
        gleiches_ergebnis: gezeigt === gleich,
        fingerabdruck: fingerabdruck(gezeigt.ergebnis_snapshot, gezeigt.engine_version),
      }
      : null,
  };
}

/**
 * Rechnet und legt das Ergebnis als Entwurf ab.
 *
 * Immer als Entwurf. Ein Stand, der beim Anlegen schon freigegeben waere,
 * haette die Freigabe uebersprungen, und genau die ist der Zweck.
 *
 * Mit `erwartet`, dem Fingerabdruck aus der Rechenansicht, schreibt es nur,
 * wenn das Ergebnis noch dasselbe ist; sonst kommt `stand_geaendert` zurueck,
 * und nichts ist geschrieben. ADR 0231.
 */
export async function halteFest(
  angemeldet: Angemeldet,
  objektId: string,
  jahr: number,
  erwartet?: string,
): Promise<Festhalten> {
  const gerechnet = await rechneUndLies(angemeldet, objektId, jahr);
  if (!gerechnet.ok) return gerechnet;
  if (erwartet !== undefined && erwartet !== gerechnet.abdruck) return standGeaendert();
  return schreibeEntwurf(angemeldet, objektId, gerechnet);
}

async function schreibeEntwurf(
  angemeldet: Angemeldet,
  objektId: string,
  { befund, ergebnis, vorhanden }: Gerechnetes,
): Promise<Festhalten> {
  const { client, benutzerId } = angemeldet;

  // Ein bereits freigegebener Stand fuer denselben Zeitraum wird nicht
  // ueberschrieben. Wer neu rechnen will, ersetzt ihn ausdruecklich.
  const fest = vorhanden.find((a) => a.status !== 'entwurf');
  if (fest) {
    return absage('bereits_freigegeben', 'freigegeben_unveraenderlich', {});
  }

  // Ein Entwurf mit gleichem Ergebnis bleibt stehen, samt den Haken an seinen
  // Positionen und seiner Einnahmenbestaetigung. Bis zum 2026-09-24 ersetzte
  // jedes Festhalten den Entwurf, und die Haken gingen mit (Issue #382). Die
  // Freigabe gilt einem Ergebnis: ist es dasselbe, hat der Vermieter genau das
  // geprueft, was dasteht. → ADR 0205
  const bleibt = async (gleich: Stand): Promise<Festhalten> => {
    const freigegeben = await freigegebeneMietverhaeltnisse(angemeldet, gleich.id);
    if (!freigegeben.ok) return freigegeben;
    return {
      ok: true,
      abrechnung_id: gleich.id,
      status: 'entwurf',
      positionen: befund.abrechnung.jeMietverhaeltnis.length,
      freigegeben: freigegeben.ids,
      beibehalten: true,
    };
  };
  const gleich = vorhanden.find((a) => traegt(a, ergebnis));
  if (gleich) return bleibt(gleich);

  // Einen Entwurf mit anderem Ergebnis ersetzt der neue, und seine Haken
  // fallen weg: geprueft wurde ein Ergebnis, das nicht mehr gilt.
  //
  // Zwei Versuche (Issue #1194): hat ein gleichzeitiger Aufruf in der
  // Zwischenzeit schon einen Entwurf angelegt, wird neu gelesen. Traegt der
  // dasselbe Ergebnis, gilt er, wie oben; sonst wird er ersetzt wie der alte.
  // Ohne Sperre in der Datenbank, weil die Ergebnisse gleichzeitiger Aufrufe
  // aus denselben Daten dieselben sind und der zweite Versuch dann immer den
  // ersten Fall trifft.
  let zuErsetzen = vorhanden;
  let angelegt: { id: string } | null = null;
  for (let versuch = 1; ; versuch += 1) {
    for (const alt of zuErsetzen) {
      const geloescht = await client.from('abrechnung').delete().eq('id', alt.id);
      if (geloescht.error) {
        return fehler('serverfehler', `Alten Entwurf ersetzen: ${geloescht.error.message}`);
      }
    }

    const eingefuegt = await client.from('abrechnung').insert({
      benutzer_id: benutzerId,
      objekt_id: objektId,
      zeitraum_von: befund.zeitraum.von,
      zeitraum_bis: befund.zeitraum.bis,
      status: 'entwurf',
      engine_version: RECHENSTAND,
      ergebnis_snapshot: ergebnis,
    }).select('id').single();
    if (!eingefuegt.error) {
      angelegt = { id: String(eingefuegt.data.id) };
      break;
    }
    if (!gleichzeitigAngelegt(eingefuegt.error)) {
      return fehler('serverfehler', `Abrechnung anlegen: ${eingefuegt.error.message}`);
    }

    const neu = await client.from('abrechnung')
      .select('id, status, zeitraum_von, zeitraum_bis, ergebnis_snapshot, engine_version')
      .eq('objekt_id', objektId)
      .neq('status', 'ersetzt');
    if (neu.error) return fehler('serverfehler', `Vorhandene Abrechnung lesen: ${neu.error.message}`);
    const jetzt = staendeIm(neu.data, befund.zeitraum);
    if (jetzt.some((a) => a.status !== 'entwurf')) {
      return absage('bereits_freigegeben', 'freigegeben_unveraenderlich', {});
    }
    const nunGleich = jetzt.find((a) => traegt(a, ergebnis));
    if (nunGleich) return bleibt(nunGleich);
    if (versuch >= 2) {
      return { ...absage('serverfehler', 'abrechnung_gleichzeitig', {}), voruebergehend: true };
    }
    zuErsetzen = jetzt;
  }

  const zeilen = befund.abrechnung.jeMietverhaeltnis.map((m) => ({
    benutzer_id: benutzerId,
    abrechnung_id: angelegt.id,
    mietverhaeltnis_id: m.mietverhaeltnisId,
    anteil_zeitraum_von: befund.zeitraum.von,
    anteil_zeitraum_bis: befund.zeitraum.bis,
    // Die Trennung in Betriebs- und Heizkosten steht im Ergebnis noch nicht
    // getrennt; bis sie es tut, traegt die Summe die Betriebskosten und die
    // Heizkosten stehen bei null. Als offener Punkt in ADR 0054 vermerkt.
    summe_betriebskosten_cent: m.summeCent,
    summe_heizkosten_cent: 0,
    vorauszahlungen_cent: m.vorauszahlungCent,
    saldo_cent: m.ergebnisCent,
    detail_snapshot: JSON.parse(JSON.stringify(m)),
  }));

  const geschrieben = await client.from('abrechnung_position').insert(zeilen);
  if (geschrieben.error) {
    await client.from('abrechnung').delete().eq('id', angelegt.id);
    return fehler('serverfehler', `Positionen anlegen: ${geschrieben.error.message}`);
  }

  return {
    ok: true,
    abrechnung_id: angelegt.id,
    status: 'entwurf',
    positionen: zeilen.length,
    freigegeben: [],
    beibehalten: false,
  };
}

// --- Handeln an einem Stand, ADR 0231 ----------------------------------------

/** Was `[id]` in den Routen unter /api/abrechnungen/ meint. */
export type Kennung =
  | { art: 'stand'; abrechnungId: string }
  | { art: 'zeitraum'; objektId: string; jahr: number };

/**
 * Liest die Kennung aus dem Pfad.
 *
 * Bis zum 2026-09-30 war `[id]` immer die Kennung eines gespeicherten
 * Standes. Seitdem darf es auch `objekt:jahr` sein, dieselbe Form, in der die
 * Seiten einen Entwurf fuehren: wer mit Fingerabdruck handelt, braucht vorher
 * keinen festgehaltenen Stand. Der Doppelpunkt kommt je nach Weg maskiert an.
 * Null, wenn die Kennung keine der beiden Formen hat.
 */
export function leseKennung(roh: string): Kennung | null {
  const text = roh.replace(/%3A/gi, ':');
  const teile = text.split(':');
  if (teile.length === 1) return text ? { art: 'stand', abrechnungId: text } : null;
  if (teile.length !== 2 || !teile[0]) return null;
  const jahr = Number(teile[1]);
  if (!/^\d{4}$/.test(teile[1]) || !Number.isInteger(jahr)) return null;
  return { art: 'zeitraum', objektId: teile[0], jahr };
}

/**
 * Der Stand, an dem eine Handlung wirkt.
 *
 * `festgehalten` ist gesetzt, wenn fuer die Handlung festgehalten wurde; ob
 * dabei ein neuer Entwurf entstanden ist, sagt `beibehalten`.
 */
export type Handlungsstand = {
  ok: true;
  abrechnung_id: string;
  festgehalten: (Festgehalten & { objekt_id: string; jahr: number }) | null;
};

/**
 * Loest die Kennung einer Handlung in den Stand auf, an dem sie wirkt.
 * ADR 0231.
 *
 * **Ohne Fingerabdruck geht keine Handlung.** Bis zum 2026-10-06 wirkte sie
 * dann an dem gespeicherten Stand, den die Kennung nannte, ohne Vergleich --
 * der Uebergang, bis die Anbindung umgestellt ist. Sie schickt ihn seitdem bei
 * jeder Handlung mit, und ADR 0231 schaltet den Weg danach ab (Issue #701).
 *
 * Mit Fingerabdruck wird verglichen, und stimmt der Abdruck nicht, kommt
 * `stand_geaendert`, und nichts ist geschrieben.
 *
 * - Nennt die Kennung einen Stand, der kein Entwurf mehr ist, wirkt die
 *   Handlung an genau ihm, wenn sein gespeichertes Ergebnis den Abdruck
 *   traegt. Er aendert sich nicht mehr; ob die Handlung dort erlaubt ist,
 *   entscheidet die Funktion dahinter, wie bisher.
 * - Sonst rechnet der Server neu, fuer `objekt:jahr` oder fuer Objekt und
 *   Jahr des genannten Entwurfs. Steht fuer den Zeitraum ein freigegebener
 *   Stand, gilt fuer ihn dasselbe wie eben. Sonst haelt der Server einen
 *   Entwurf fest: den vorhandenen, wenn er dasselbe Ergebnis traegt, sonst
 *   einen neuen an seiner Stelle (ADR 0205).
 */
export async function standFuerHandlung(
  angemeldet: Angemeldet,
  roh: string,
  erwartet: string | undefined,
): Promise<Handlungsstand | NichtGerechnet | Fehler> {
  const kennung = leseKennung(roh);
  if (!kennung) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'id');
  }

  if (erwartet === undefined) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'fingerabdruck');
  }

  let objektId: string;
  let jahr: number;
  if (kennung.art === 'zeitraum') {
    ({ objektId, jahr } = kennung);
  } else {
    const gelesen = await angemeldet.client.from('abrechnung')
      .select('objekt_id, zeitraum_von, status, ergebnis_snapshot, engine_version')
      .eq('id', kennung.abrechnungId).maybeSingle();
    if (gelesen.error) return fehler('serverfehler', `Abrechnung lesen: ${gelesen.error.message}`);
    if (!gelesen.data) return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
    // Ein Stand, der kein Entwurf mehr ist, aendert sich nicht mehr. Die
    // Handlung wirkt an genau ihm, wenn er traegt, was der Vermieter gesehen
    // hat; ob sie dort erlaubt ist, entscheidet die Funktion dahinter.
    if (gelesen.data.status !== 'entwurf') {
      if (fingerabdruck(gelesen.data.ergebnis_snapshot, String(gelesen.data.engine_version)) !== erwartet) {
        return standGeaendert();
      }
      return { ok: true, abrechnung_id: kennung.abrechnungId, festgehalten: null };
    }
    // Ein Entwurf wird neu gerechnet wie `objekt:jahr`. Das Jahr eines
    // Standes ist das, in dem sein Wirtschaftsjahr beginnt (`wirtschaftsjahr`
    // in abrechnung.ts).
    objektId = String(gelesen.data.objekt_id);
    jahr = Number(String(gelesen.data.zeitraum_von).slice(0, 4));
  }

  const gerechnet = await rechneUndLies(angemeldet, objektId, jahr);
  if (!gerechnet.ok) return gerechnet;
  if (erwartet !== gerechnet.abdruck) return standGeaendert();

  const fest = gerechnet.vorhanden.find((a) => a.status !== 'entwurf');
  if (fest) {
    if (fingerabdruck(fest.ergebnis_snapshot, fest.engine_version) !== erwartet) return standGeaendert();
    return { ok: true, abrechnung_id: fest.id, festgehalten: null };
  }

  const festgehalten = await schreibeEntwurf(angemeldet, objektId, gerechnet);
  if (!festgehalten.ok) return festgehalten;
  return {
    ok: true,
    abrechnung_id: festgehalten.abrechnung_id,
    festgehalten: { ...festgehalten, objekt_id: objektId, jahr },
  };
}

/**
 * Ob ein gespeicherter Entwurf noch traegt, was jetzt herauskommt. Issue #701.
 *
 * Ein Entwurf wird nur ersetzt, wenn jemand festhaelt. Aendert sich danach ein
 * Beleg und haelt niemand fest, steht der alte Entwurf mit den alten Zahlen da
 * -- und das Dokument, das aus ihm erzeugt wurde, auch. Wer daraus freigibt,
 * fragt hier: es wird neu gerechnet und verglichen wie beim Festhalten
 * (ADR 0205). Laesst sich gerade gar nicht rechnen, traegt der Entwurf
 * ebenfalls nicht mehr, was gilt.
 *
 * Ein Stand, der kein Entwurf mehr ist, aendert sich nicht mehr (ADR 0054):
 * er gilt, was immer jetzt herauskaeme.
 */
export async function entwurfGiltNoch(
  angemeldet: Angemeldet,
  abrechnungId: string,
): Promise<Entwurfspruefung | Fehler> {
  const gelesen = await angemeldet.client.from('abrechnung')
    .select('id, objekt_id, zeitraum_von, status, ergebnis_snapshot, engine_version')
    .eq('id', abrechnungId).maybeSingle();
  if (gelesen.error) return fehler('serverfehler', `Abrechnung lesen: ${gelesen.error.message}`);
  if (!gelesen.data) return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
  return entwurfGiltNochFuer(angemeldet, gelesen.data);
}

/**
 * Was `entwurfGiltNoch` sagt, und dazu, welche ohne Karte uebernommenen
 * Rechnungen das neu gerechnete Ergebnis traegt. Mit ihnen vermerkt die
 * Freigabe am Dokument, ohne ein zweites Mal zu rechnen (Issue #1194).
 * `ungeprueft_uebernommen` fehlt, wenn nicht gerechnet wurde.
 */
export type Entwurfspruefung = { ok: true; gilt: boolean; ungeprueft_uebernommen?: string[] };

/**
 * Dasselbe fuer einen schon gelesenen Stand. Die Freigabe am Dokument liest
 * ihn ohnehin und spart so eine Runde (Issue #1194).
 */
export async function entwurfGiltNochFuer(
  angemeldet: Angemeldet,
  zeile: { id: unknown; objekt_id: unknown; zeitraum_von: unknown; status: unknown; ergebnis_snapshot: unknown; engine_version: unknown },
): Promise<Entwurfspruefung | Fehler> {
  if (zeile.status !== 'entwurf') return { ok: true, gilt: true };

  // Das Jahr eines Standes ist das, in dem sein Wirtschaftsjahr beginnt, wie
  // in `standFuerHandlung`.
  let gerechnet: Awaited<ReturnType<typeof rechneUndLies>>;
  try {
    gerechnet = await rechneUndLies(
      angemeldet, String(zeile.objekt_id), Number(String(zeile.zeitraum_von).slice(0, 4)),
    );
  } catch (e) {
    return fehler('serverfehler', e instanceof Error ? e.message : String(e));
  }
  if (!gerechnet.ok) return gerechnet.code === 'nicht_rechenbar' ? { ok: true, gilt: false } : gerechnet;
  const stand: Stand = {
    id: String(zeile.id),
    status: String(zeile.status),
    ergebnis_snapshot: zeile.ergebnis_snapshot,
    engine_version: String(zeile.engine_version),
  };
  return {
    ok: true,
    gilt: traegt(stand, gerechnet.ergebnis),
    ungeprueft_uebernommen: gerechnet.befund.ungeprueft_uebernommen ?? [],
  };
}

/**
 * Ob zwei Werte aus JSON denselben Inhalt haben.
 *
 * `jsonb` ordnet die Schluessel eines Objekts um; verglichen wird deshalb der
 * Inhalt und nicht die Schreibweise. Listen zaehlen in ihrer Reihenfolge,
 * denn die ist Teil des Ergebnisses. Ohne Abhaengigkeit (ADR 0005).
 */
export function gleicherInhalt(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => gleicherInhalt(x, b[i]));
  }
  const ea = Object.keys(a as Record<string, unknown>);
  const eb = Object.keys(b as Record<string, unknown>);
  if (ea.length !== eb.length) return false;
  return ea.every((k) => Object.prototype.hasOwnProperty.call(b, k)
    && gleicherInhalt((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

/** Die Mietverhaeltnisse eines Standes, deren Ergebnis abgehakt ist. */
async function freigegebeneMietverhaeltnisse(
  angemeldet: Angemeldet,
  abrechnungId: string,
): Promise<{ ok: true; ids: string[] } | Fehler> {
  const zeilen = await angemeldet.client.from('abrechnung_position')
    .select('mietverhaeltnis_id').eq('abrechnung_id', abrechnungId).not('freigegeben_am', 'is', null);
  if (zeilen.error) return fehler('serverfehler', `Freigaben lesen: ${zeilen.error.message}`);
  return { ok: true, ids: zeilen.data.map((z) => String(z.mietverhaeltnis_id)) };
}

/**
 * Der Freigabeschritt. Entwurf wird geprueft, geprueft wird versendet.
 *
 * Kein Sprung ueber eine Stufe: wer versenden will, muss vorher gelesen haben.
 * Die Datenbank haelt zusaetzlich fest, dass ein freigegebener Stand sich
 * inhaltlich nicht mehr aendert (Migration 0015).
 */
/** Die Hindernisse am Verteilerschluessel, die eine Freigabe sperren. ADR 0254. */
// Dazu `verbrauch_ohne_mengen` (ADR 0289): der Schluessel steht, aber das,
// wonach er verteilt, fehlt -- dieselbe Lage wie `externe_ohne_betraege`.
// `schluessel_nicht_durchgesehen` steht seit ADR 0368 nicht mehr darin: die
// Durchsicht entfaellt, und das Hindernis entsteht nicht mehr.
const SCHLUESSELHINDERNISSE: readonly string[] = [
  'kein_schluessel', 'externe_ohne_betraege', 'verbrauch_ohne_mengen',
];

/** Was davon in einem Befund steht. Rein; gibFrei haelt an, wenn es nicht leer ist. */
export function schluesselhindernisse(befund: Serverbefund): Serverhindernis[] {
  return befund.ok ? [] : befund.gruende.filter((g) => SCHLUESSELHINDERNISSE.includes(g.art));
}

/**
 * Die Belege, die beim Rechnen noch zu pruefen waren und deshalb fehlen: die
 * Kennungen aus der Warnung `belege_ungeprueft` (ADR 0315, Punkt 4). Rein.
 */
export function ohneBelege(befund: Serverbefund): string[] {
  return (befund.hinweise_abrechnung ?? [])
    .flatMap((h) => (h.art === 'belege_ungeprueft' ? h.belege.map((b) => b.beleg_id) : []));
}

/**
 * Die Absage, wenn die Datenbank das Setzen des Zustands abweist. Bis zum
 * 2026-10-18 ging ihre Meldung roh hinaus (Issue #1176, Punkt 1); jetzt nur
 * ins Protokoll, und der Vermieter liest den Satz zu dem, was die Ausloeser
 * aus den Migrationen 0016 und 0020 sagen. Rein, fuer den Test exportiert.
 */
export function freigabeAbgewiesen(ursache: string): Fehler {
  const offen = /Es sind noch (\d+) Ergebnisse nicht freigegeben/.exec(ursache);
  if (offen) {
    return mitUrsache(absage('zustand_unmoeglich', 'ergebnisse_nicht_freigegeben', { anzahl: Number(offen[1]) }), ursache);
  }
  // Ein zweiter Aufruf hat den Zustand dazwischen gesetzt.
  const zustand = /Aus dem Zustand (\w+) geht es nicht/.exec(ursache);
  if (zustand) return mitUrsache(absage('zustand_unmoeglich', 'abrechnung_im_zustand', { zustand: zustand[1] }), ursache);
  if (/unveraenderlich/.test(ursache)) return mitUrsache(absage('zustand_unmoeglich', 'freigegeben_unveraenderlich', {}), ursache);
  return mitUrsache(absage('zustand_unmoeglich', 'zustand_nicht_geaendert', {}), ursache);
}

export async function gibFrei(
  angemeldet: Angemeldet,
  abrechnungId: string,
  neu: Freigabe,
): Promise<Festhalten> {
  const { client } = angemeldet;

  const vorhanden = await client.from('abrechnung')
    .select('id, status, objekt_id, zeitraum_von, zeitraum_bis').eq('id', abrechnungId).maybeSingle();
  if (vorhanden.error) return fehler('serverfehler', vorhanden.error.message);
  if (!vorhanden.data) return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });

  const erlaubt: Record<Freigabe, Freigabe[]> = {
    entwurf: ['geprueft', 'ersetzt'],
    geprueft: ['versendet', 'ersetzt'],
    versendet: ['ersetzt'],
    ersetzt: [],
  };
  const jetzt = vorhanden.data.status as Freigabe;
  if (!erlaubt[jetzt].includes(neu)) {
    // Bis zum 2026-10-18 mit den Namen der Zustaende im Satz, "Aus dem
    // Zustand entwurf geht es nicht nach versendet" (Issue #1176, Punkt 1).
    return mitUrsache(
      absage('zustand_unmoeglich', 'abrechnung_im_zustand', { zustand: jetzt }),
      `Aus dem Zustand ${jetzt} geht es nicht nach ${neu}. Möglich wäre: ${erlaubt[jetzt].join(', ') || 'nichts mehr'}.`,
    );
  }

  // Kein Stand geht nach `geprueft`, solange ein ungepruefter Vertrag in
  // seinen Zeitraum faellt (ADR 0206, Punkt 7 und Folgen vom 2026-09-24).
  // Sonst liesse sich ein aelterer Entwurf freigeben, den das Festhalten
  // nicht mehr ersetzen darf.
  if (neu === 'geprueft' && jetzt === 'entwurf') {
    const ungeprueft = await ungepruefteImZeitraum(angemeldet, vorhanden.data.objekt_id, {
      von: vorhanden.data.zeitraum_von, bis: vorhanden.data.zeitraum_bis,
    });
    if (ungeprueft.length > 0) {
      return {
        ok: false,
        code: 'nicht_rechenbar',
        meldung: 'Diese Abrechnung lässt sich noch nicht freigeben: ein Mietvertrag in ihrem '
          + 'Zeitraum ist noch nicht von Ihnen bestätigt.',
        gruende: ungeprueft,
      };
    }
  }

  // Kein Stand geht nach `geprueft`, solange in seinem Zeitraum eine
  // Kostenzeile ohne Schluessel oder mit externer Abrechnung ohne Betraege
  // steht (ADR 0254, Festlegung nach der Durchsicht B4; die Durchsicht des
  // Schluessels aus der alten Abrechnung ist mit ADR 0368 entfallen). Am Server selbst und
  // unabhaengig davon, ob ein Fingerabdruck mitkommt: sonst liesse sich ein
  // aelterer Entwurf freigeben, dessen Zahlen die neue Zeile nicht kennen.
  // Gerechnet wird dafuer neu, nach derselben Regel wie ueberall
  // (`ladeUndRechne`); andere Hindernisse bleiben hier, wie bisher, aussen vor.
  // Der Befund des Zeitraums, neu gerechnet. Ausser fuer die Sperren unten
  // fuer die Freigabe selbst: welche ohne Karte uebernommenen Rechnungen sie
  // als geprueft vermerkt und ohne welche Belege sie abrechnet (ADR 0315).
  let befund: Serverbefund | null = null;
  if (neu === 'geprueft' && jetzt === 'entwurf') {
    try {
      befund = await ladeUndRechne(angemeldet, vorhanden.data.objekt_id, Number(vorhanden.data.zeitraum_von.slice(0, 4)));
    } catch (e) {
      return fehler('serverfehler', e instanceof Error ? e.message : String(e));
    }
    const schluessel = schluesselhindernisse(befund);
    if (schluessel.length > 0) {
      return {
        ok: false,
        code: 'nicht_rechenbar',
        meldung: 'Diese Abrechnung lässt sich noch nicht freigeben: in ihrem Zeitraum ist bei einer '
          + 'Kostenzeile der Verteilerschlüssel nicht festgelegt.',
        gruende: schluessel,
      };
    }
    // Ebenso ohne Angabe, was als Vorauszahlung geleistet ist (ADR 0303):
    // sonst liesse sich ein Entwurf von vor Migration 0094 freigeben, oder
    // einer, dessen Angabe danach geloescht wurde. Nichts wird still
    // angenommen. Durchsicht der Einreichung, Befund 2.
    const vorauszahlung = befund.ok ? [] : befund.gruende.filter((g) => g.art === 'vorauszahlung_geleistet_offen');
    if (vorauszahlung.length > 0) {
      return {
        ok: false,
        code: 'nicht_rechenbar',
        meldung: 'Diese Abrechnung lässt sich noch nicht freigeben: für einen Mieter ist nicht angegeben, '
          + 'ob die Vorauszahlung vollständig gezahlt wurde.',
        gruende: vorauszahlung,
      };
    }
  }

  const gesetzt = await client.from('abrechnung').update({
    status: neu,
    finalisiert_am: neu === 'geprueft' ? new Date().toISOString() : undefined,
    versandt_am: neu === 'versendet' ? heute() : undefined,
  }).eq('id', abrechnungId)
    // Nur aus dem Zustand, der oben gelesen und geprueft wurde. Bis zum
    // 2026-10-20 ohne diese Bedingung: liefen „ersetzt“ und „geprueft“
    // gleichzeitig, sprang eine ersetzte Abrechnung wieder auf `geprueft`,
    // und zwei gleichzeitige Freigaben setzten `finalisiert_am` zweimal und
    // vermerkten die Rechnungen doppelt (Gesamtpruefung 2026-10-19). Der
    // Ausloeser aus Migration 0016 schuetzt erst ab `geprueft`.
    .eq('status', jetzt)
    .select('id');
  if (gesetzt.error) return freigabeAbgewiesen(gesetzt.error.message);
  if ((gesetzt.data ?? []).length !== 1) {
    // Ein anderer Aufruf war schneller. Gesagt wird, wo die Abrechnung jetzt
    // steht; laesst sich das nicht lesen, der allgemeine Satz.
    const nun = await client.from('abrechnung').select('status').eq('id', abrechnungId).maybeSingle();
    return mitUrsache(
      absage('zustand_unmoeglich', 'abrechnung_im_zustand', { zustand: nun.data?.status ?? null }),
      `Zustand zwischen Lesen und Setzen geändert: gelesen ${jetzt}, gewollt ${neu}, jetzt ${nun.data?.status ?? 'unbekannt'}.`,
    );
  }

  // Mit der Freigabe gelten die ohne Karte uebernommenen Rechnungen dieses
  // Zeitraums als geprueft (ADR 0315, Punkt 3; ADR 0306, Punkt 4), und
  // festgehalten wird, welche Belege dabei noch zu pruefen waren (Punkt 4).
  // Nach dem Umstellen und nicht davor: eine gescheiterte Freigabe bestaetigt
  // nichts.
  const mitFreigabe = befund === null ? null : {
    rechnungen_geprueft: await vermerkeMitFreigabe(angemeldet, befund.ungeprueft_uebernommen ?? []),
    ohne_belege: ohneBelege(befund),
  };

  const freigegeben = await freigegebeneMietverhaeltnisse(angemeldet, abrechnungId);
  if (!freigegeben.ok) return freigegeben;
  return {
    ok: true, abrechnung_id: abrechnungId, status: neu, positionen: 0,
    freigegeben: freigegeben.ids, beibehalten: true, ...(mitFreigabe ?? {}),
  };
}

/**
 * Mit der Freigabe eines Dokuments an einen Mieter: die ohne Karte
 * uebernommenen Rechnungen dieser Abrechnung gelten als geprueft (ADR 0315,
 * Folge vom 2026-10-10, Issue #793). Gibt die Kennungen zurueck, die dabei
 * umgestellt wurden.
 *
 * Freigegeben wird seit ADR 0246 je Mietverhaeltnis am PDF, nicht ueber
 * `gibFrei`. Schon das erste freigegebene Dokument zaehlt: mit ihm geht der
 * Betrag hinaus, und der Vermieter hat ihn darin gesehen (Lasse, 2026-10-10).
 * Bei jedem weiteren steht nichts mehr an, und die Frage unten spart dann das
 * Neurechnen.
 *
 * Gerechnet wird neu, nach derselben Regel wie in `gibFrei`. Das trifft
 * dieselben Rechnungen wie das Dokument: die Freigabe hat eben geprueft, dass
 * der Entwurf noch traegt, was herauskommt (`entwurfGiltNoch`).
 *
 * Wirft nie: die Freigabe ist zu diesem Zeitpunkt geschehen. Scheitert etwas,
 * bleiben die Rechnungen ungeprueft und werden mit dem naechsten Dokument
 * vermerkt.
 */
export async function vermerkeRechnungenDerAbrechnung(
  angemeldet: Angemeldet,
  abrechnungId: string,
  gerechnet?: readonly string[],
): Promise<string[]> {
  const { client } = angemeldet;
  // Hat die Freigabe eben gerechnet (`entwurfGiltNoch`), steht fest, welche
  // Rechnungen das Ergebnis traegt. Ein zweites Rechnen kam bis zum
  // 2026-10-16 zum selben Schluss und kostete rund zwei Sekunden (Issue #1194).
  if (gerechnet !== undefined) return vermerkeMitFreigabe(angemeldet, gerechnet);
  try {
    const stand = await client.from('abrechnung').select('objekt_id, zeitraum_von')
      .eq('id', abrechnungId).maybeSingle();
    if (stand.error || !stand.data) return [];
    const ansteht = await client.from('beleg').select('id')
      .eq('objekt_id', stand.data.objekt_id).eq('vom_nutzer_geprueft', false)
      .not('automatisch_uebernommen_am', 'is', null).limit(1);
    if (ansteht.error || !(ansteht.data ?? []).length) return [];
    const befund = await ladeUndRechne(
      angemeldet, stand.data.objekt_id, Number(String(stand.data.zeitraum_von).slice(0, 4)),
    );
    return await vermerkeMitFreigabe(angemeldet, befund.ungeprueft_uebernommen ?? []);
  } catch (ausnahme) {
    console.error('Freigabe am Dokument, Rechnungen als geprüft vermerken:', ausnahme);
    return [];
  }
}

// --- Die Freigabe je Mietverhaeltnis, ADR 0066 -------------------------------

/**
 * Ein einzelnes Ergebnis als geprueft und gelesen abhaken.
 *
 * Jeder Mieter bekommt einen eigenen Brief, und gelesen wird einer nach dem
 * anderen. Der Zeitstempel steht an der Position; die Abrechnung als Ganzes
 * geht erst nach `geprueft`, wenn keine mehr offen ist. Das haelt ein
 * Ausloeser (Migration 0020) und nicht diese Funktion — der naechste
 * Schreibweg ist immer der, an den niemand gedacht hat.
 *
 * Nur solange die Abrechnung Entwurf ist. Danach sind ihre Ergebnisse
 * unveraenderlich (ADR 0054), und das gilt auch fuer das Haekchen: was der
 * Mieter hat, wird nicht rueckwirkend anders gelesen.
 */
export async function gibErgebnisFrei(
  angemeldet: Angemeldet,
  abrechnungId: string,
  mietverhaeltnisId: string,
  freigegeben: boolean,
): Promise<Festhalten> {
  const { client } = angemeldet;

  const stand = await client.from('abrechnung')
    .select('id, status').eq('id', abrechnungId).maybeSingle();
  if (stand.error) return fehler('serverfehler', `Abrechnung lesen: ${stand.error.message}`);
  if (!stand.data) return absage('abrechnung_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'abrechnung' });
  if (stand.data.status !== 'entwurf') {
    return absage('bereits_freigegeben', 'freigegeben_unveraenderlich', {});
  }

  const gesetzt = await client.from('abrechnung_position')
    .update({ freigegeben_am: freigegeben ? new Date().toISOString() : null })
    .eq('abrechnung_id', abrechnungId)
    .eq('mietverhaeltnis_id', mietverhaeltnisId)
    .select('id');
  if (gesetzt.error) return fehler('serverfehler', `Freigabe setzen: ${gesetzt.error.message}`);
  if (!gesetzt.data?.length) {
    return absage('abrechnung_nicht_gefunden', 'nicht_in_der_abrechnung', { gegenstand: 'mietverhaeltnis' });
  }

  // Eine Abfrage statt drei (Issue #1194): wie viele abgehakt sind und welche.
  const alle = await client.from('abrechnung_position')
    .select('mietverhaeltnis_id, freigegeben_am').eq('abrechnung_id', abrechnungId);
  if (alle.error) return fehler('serverfehler', `Freigaben lesen: ${alle.error.message}`);
  const abgehakt = (alle.data ?? []).filter((z) => z.freigegeben_am !== null);

  return {
    ok: true,
    abrechnung_id: abrechnungId,
    status: 'entwurf',
    // Wie viele bereits freigegeben sind. Die Oberflaeche sperrt daran ihren
    // Export, und der Server sperrt den Uebergang.
    positionen: abgehakt.length,
    freigegeben: abgehakt.map((z) => String(z.mietverhaeltnis_id)),
    beibehalten: true,
  };
}
