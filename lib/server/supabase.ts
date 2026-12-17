// Der Datenbankzugang des Servers.
//
// Einzige Stelle neben lib/server/sitzung.ts, an der ein Schluessel gelesen
// wird — ADR 0045, Pruefung 1 haelt das maschinell.
//
// Der Client wird je Anfrage erzeugt und traegt das Token des angemeldeten
// Nutzers. Damit gelten die Zugriffsregeln aus ADR 0010 unveraendert weiter:
// der Server sieht genau das, was der Nutzer sehen darf, und nicht mehr. Ein
// Client mit dem Dienstschluessel wuerde sie aufheben und stuende hier nie.

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ohneAbschneiden } from './portionen.ts';
import { istAusDerZukunft, nachUhrversatz } from './uhrversatz.ts';
import { gemessen, messungAn, messzeile, neueMessung, seiteDer, werteAus, type Messung } from './messung.ts';
import { archiviere } from './messarchiv.ts';
import type { Database } from '../database.types.ts';

/**
 * Der Client-Typ unter eigenem Namen.
 *
 * Damit kommen andere Dateien unter lib/server/ an den Typ, ohne das Paket zu
 * nennen. Das ist keine Kosmetik: docs/STAND.md behauptet, an wie vielen
 * Stellen ausserhalb der Tests Supabase vorkommt, und scripts/pruefe-stand.mjs
 * zaehlt dafuer schlicht den Paketnamen. Eine Datei, die nur den Typ braucht,
 * wuerde die Zahl erhoehen und damit eine Aussage ueber den Schluesselraum
 * verwaessern, die etwas anderes meint.
 */
export type Datenbankclient = SupabaseClient<Database>;

/**
 * Derselbe Client ohne die Schemabeschreibung.
 *
 * Seit ADR 0194 traegt der Client den Typ aus `lib/database.types.ts`, und eine
 * falsche Spalte faellt beim Uebersetzen auf. Eine Stelle geht absichtlich an
 * ihm vorbei: `lib/server/reihe.ts` gleicht drei Tabellen gleicher Bauart mit
 * einem Ablauf ab, und welche Spalten sie hat, steht dort in `SPALTEN` und
 * nicht im Typ. Wer diesen Namen woanders benutzt, braucht dafuer einen Grund
 * derselben Art.
 *
 * Die zweite Stelle mit diesem Grund ist `lib/server/wiederherstellen.ts`
 * (ADR 0330): welche Tabelle und welche Zeile zurueckkommt, sagt dort der
 * Verlauf.
 */
export type OhneSchema = SupabaseClient;
import { STATUS, type Fehler, type Fehlercode } from '../vertrag.ts';
import { satzZu, type Meldungskennung, type Meldungswerte, type WerteZu } from '../meldungen.ts';
import type { Handlung } from './protokoll.ts';

export type Angemeldet = {
  client: SupabaseClient<Database>;
  benutzerId: string;
  email: string;
  /* Das Token der Anfrage, im Klartext.

     Es steht hier, weil das stueckweise Ablegen (`ablegeStueckweise`) an der
     Ablage vorbei ueber die HTTP-Schnittstelle von Storage geht und sich dort
     selbst ausweisen muss. Der Client traegt es zwar in seinen Kopfzeilen, gibt
     es aber nicht wieder heraus: `auth.getSession()` antwortet bei einem Client
     ohne eigene Sitzung mit null, und genau so einer steht hier. */
  token: string;
};

/**
 * Eine Absage in der Form aus dem Vertrag.
 *
 * Statt in jeder Datei ein Objekt zu tippen: der Code steht vorn, die Meldung
 * dahinter, und welcher HTTP-Status dazugehoert, entscheidet der Vertrag. So
 * kann derselbe Fall nicht an zwei Stellen zwei Status bekommen.
 */
export function fehler(code: Fehlercode, meldung: string, feld?: string): Fehler {
  return feld === undefined ? { ok: false, code, meldung } : { ok: false, code, meldung, feld };
}

/**
 * Eine Absage mit Kennung aus dem Katalog (ADR 0334).
 *
 * Wie `fehler`, aber der Satz kommt aus `lib/meldungen.ts` und nicht von der
 * Stelle, die absagt: so traegt dieselbe Ursache ueberall denselben Satz, und
 * die Oberflaeche erkennt sie an der Kennung. Der Code bleibt, er bestimmt den
 * Status.
 */
export function absage<K extends Meldungskennung>(
  code: Fehlercode, kennung: K, werte: WerteZu<K>, feld?: string,
): Fehler {
  const f: Fehler = { ok: false, code, meldung: satzZu(kennung, werte), kennung, werte: werte as Meldungswerte };
  return feld === undefined ? f : { ...f, feld };
}

/**
 * Ob die Datenbank eine Zeile abgewiesen hat, weil das Konto seine Grenze fuer
 * heute erreicht hat (Fehler `HV429` aus `intern.tagesgrenze`, Migration 0150;
 * #1549, ADR 0464).
 */
export function istTagesgrenze(f: { code?: string } | null | undefined): boolean {
  return f?.code === 'HV429';
}

/**
 * Die rohe Ursache einer Absage, nur fuer das Protokoll (Issue #1176, Punkt 1).
 *
 * Unter einem Symbol und nicht als Feld: `JSON.stringify` nimmt Symbole nie
 * mit, also auch `Response.json` nicht, und so kann die Ursache den Browser
 * nicht erreichen, wie oft die Absage auch kopiert wird (`{ ...f, beleg_id }`
 * traegt sie weiter). `mitUrsache` schreibt sie auf die Konsole und
 * `vermerkeAbsage` ins Protokoll, neben den Satz aus dem Katalog.
 */
export const URSACHE: unique symbol = Symbol('ursache');

/**
 * Eine Absage mit ihrer rohen Ursache fuer das Protokoll. Siehe `URSACHE`.
 *
 * Auf die Konsole geht die Ursache gleich hier und nicht erst in
 * `antwortFehler`: das Lesen im Hintergrund (`liesReihe`) kommt nie dort an,
 * und dann waere sie nirgends.
 */
export function mitUrsache<F extends Fehler>(f: F, ursache: string): F {
  console.error(`${f.kennung ?? f.code}: ${ursache}`);
  return { ...f, [URSACHE]: ursache };
}

/** Die Ursache, falls eine Absage sie traegt. */
function ursacheVon(f: Fehler): string | null {
  return (f as Fehler & { [URSACHE]?: string })[URSACHE] ?? null;
}

/**
 * Ob ein Satz in Wahrheit die rohe Antwort von Datenbank, Schnittstelle oder
 * Ablage ist, unter einem Code, der sonst seinen Satz behaelt.
 *
 * Das Netz unter den Stellen, die eine Kennung tragen sollten und es noch
 * nicht tun (Issue #1176, Punkt 1). Erkannt am Wortlaut, der englisch ist und
 * in keinem Satz an den Vermieter steht: Postgres, PostgREST und die Ablage.
 */
export function siehtRohAus(meldung: string): boolean {
  return /violates (check|unique|foreign key|not-null|exclusion|row-level security)|duplicate key|does not exist|permission denied|schema cache|null value in column|invalid input syntax|relation "|column "|\bPGRST\d|\bJWT\b|Object not found|The resource|Bucket not found|new row for relation|fetch failed|ECONN[A-Z]+|ETIMEDOUT/i.test(meldung);
}

/**
 * Was der Vermieter bei `serverfehler` liest, statt der Ursache.
 *
 * Unter diesem Code stehen an rund 180 Stellen Saetze wie
 * `Mitvermietetes lesen: ${fehler.message}` - der deutsche Halbsatz fuer den,
 * der den Fehler sucht, dahinter die rohe Antwort der Datenbank. Am 2026-09-23
 * stand so woertlich "Could not find the table 'public.mietsache' in the schema
 * cache" auf dem Bildschirm (Issue #348). Die Ursache gehoert ins Protokoll,
 * nicht zum Vermieter; er erfaehrt, dass es nicht an ihm liegt und was hilft.
 */
export const SERVERFEHLER_MELDUNG = 'Beim Server ist etwas schiefgegangen, nicht bei Ihren Angaben.';

/**
 * Ob ein Serverfehler vorübergehend ist: ob ein neuer Versuch helfen kann.
 * ADR 0334, Schritt 3; #798, Befund B4.
 *
 * Gelesen an der rohen Ursache, die nur ins Protokoll geht. Vorübergehend ist,
 * was an der Leitung oder an einem ueberlasteten Dienst liegt; dauerhaft, was
 * am Schema oder an den Daten liegt -- eine fehlende Spalte verschwindet nicht
 * beim Neuladen (so am 2026-10-06, B4). Ist es nicht zu erkennen: null, und die
 * Oberflaeche verspricht nichts.
 */
export function istVoruebergehend(ursache: string): boolean | null {
  if (/fetch failed|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|EPIPE|socket hang up|timed? ?out|Too Many Requests|\b(429|502|503|504)\b|overloaded|temporar/i.test(ursache)) return true;
  if (/does not exist|schema cache|violates|invalid input syntax|ENOENT|permission denied|could not find|syntax error|null value in column|duplicate key|is not unique/i.test(ursache)) return false;
  return null;
}

/**
 * Was der Vermieter liest, wenn eine Datenbankregel seine Eingabe abweist.
 *
 * Allgemein, weil hier nur der Datenbankname der Regel ankommt. Wo der Server
 * die Regel kennt, prueft er vorher und sagt sie beim Namen, etwa "das Ende
 * liegt vor dem Beginn" (#630). Diese Saetze sind das Netz darunter.
 */
export const REGEL_MELDUNG = {
  pruefung: 'Eine Angabe lässt sich so nicht speichern, zum Beispiel ein Mietende vor dem Mietbeginn '
    + 'oder ein Betrag unter null.',
  doppelt: 'Diesen Eintrag gibt es schon.',
  ueberschneidung: 'Der Zeitraum überschneidet sich mit einem vorhandenen.',
  datum: 'Ein Datum gibt es so nicht, zum Beispiel den 31. April.',
} as const;

/**
 * Ob ein Serverfehler in Wahrheit eine Datenbankregel ist, die die Eingabe
 * abgewiesen hat. #630.
 *
 * Erkannt am Wortlaut von Postgres, weil die rund 180 Stellen unter
 * `serverfehler` nur die Meldung weiterreichen, nicht den Code (23514, 23505,
 * 23P01, 22000, 22008, 22007). Der Wortlaut ist seit Jahren derselbe. Aendert
 * er sich, faellt die Absage still auf den Serverfehler zurueck, also auf den
 * Stand vor #630 -- kein Schaden, aber auch keine Warnung. Den heutigen
 * Wortlaut halten die Faelle in `tests/serverfehler-antwort.test.ts` fest.
 *
 * Eine Fremdschluessel- oder Nicht-null-Verletzung bleibt Serverfehler: die
 * entsteht nicht an einer Eingabe des Vermieters, sondern an einem Weg, der
 * etwas vergessen hat.
 */
export function alsRegelverletzung(f: Fehler): Fehler | null {
  if (f.code !== 'serverfehler') return null;
  if (f.meldung.includes('violates check constraint')) return fehler('regel_verletzt', REGEL_MELDUNG.pruefung);
  if (f.meldung.includes('violates unique constraint')) return fehler('regel_verletzt', REGEL_MELDUNG.doppelt);
  if (f.meldung.includes('violates exclusion constraint')) {
    return fehler('regel_verletzt', REGEL_MELDUNG.ueberschneidung);
  }
  // 22000: ein Zeitraum, dessen Ende vor dem Anfang liegt. Die Reihen der
  // Mieten bilden ihn als erzeugte Spalte, und die scheitert vor der Regel.
  if (f.meldung.includes('range lower bound must be less than or equal to range upper bound')) {
    return fehler('regel_verletzt', REGEL_MELDUNG.pruefung);
  }
  // 22008 und 22007: ein Datum, das es nicht gibt, etwa der 31.04.
  if (f.meldung.includes('date/time field value out of range')
    || f.meldung.includes('invalid input syntax for type date')) {
    return fehler('regel_verletzt', REGEL_MELDUNG.datum);
  }
  return null;
}

/**
 * Welche Absage eine unbekannte Kennung im Pfad bekommt, nach dem Abschnitt
 * davor: dieselbe, die der Server fuer eine wohlgeformte, aber unbekannte
 * Kennung an dieser Stelle schon gibt (etwa `loescheObjekt`,
 * `personenzahlNachtragen`, `erzeugeEntwurf`). Was hier fehlt, bleibt
 * Serverfehler: `ausgang` prueft die Kennung selbst.
 */
const KENNUNG_IM_PFAD = {
  objekte: { code: 'objekt_nicht_gefunden', gegenstand: 'objekt' },
  einheiten: { code: 'objekt_nicht_gefunden', gegenstand: 'einheit' },
  mietverhaeltnisse: { code: 'position_nicht_gefunden', gegenstand: 'mietverhaeltnis' },
  // /abrechnungen/[id]/dokumente/[mietverhaeltnisId] und …/freigaben/[…]
  dokumente: { code: 'position_nicht_gefunden', gegenstand: 'mietverhaeltnis' },
  freigaben: { code: 'position_nicht_gefunden', gegenstand: 'mietverhaeltnis' },
  belege: { code: 'beleg_nicht_gefunden', gegenstand: 'dokument' },
  abrechnungen: { code: 'abrechnung_nicht_gefunden', gegenstand: 'abrechnung' },
  kostenpositionen: { code: 'position_nicht_gefunden', gegenstand: 'position' },
  kaufbewertungen: { code: 'kaufbewertung_nicht_gefunden', gegenstand: 'kaufbewertung' },
  'bekannte-namen': { code: 'name_nicht_gefunden', gegenstand: 'name' },
  // Derselbe Code wie in `beantworteZustimmung`, seit dem 2026-10-21 mit
  // eigenem Gegenstand im Katalog.
  mietanpassungen: { code: 'beleg_nicht_gefunden', gegenstand: 'mietanpassung' },
} as const satisfies Record<string, { code: Fehlercode; gegenstand: WerteZu<'gibt_es_nicht_mehr'>['gegenstand'] }>;

/**
 * Ob ein Serverfehler in Wahrheit eine Kennung im Pfad ist, die keine uuid
 * ist. Dann gibt es den Gegenstand nicht: 404 statt 500.
 *
 * Postgres sagt dazu nur `invalid input syntax for type uuid: "…"` (22P02),
 * ohne die Spalte. Damit ein falsches uuid-Feld im Rumpf nicht ebenso als
 * "gibt es nicht" erscheint, zaehlt der Fehler nur, wenn der abgewiesene Wert
 * wortgleich ein Abschnitt des Pfads ist. Sonst bleibt er, was er war.
 */
export function alsUnbekannteKennung(f: Fehler, pfad: string): Fehler | null {
  if (f.code !== 'serverfehler' || !f.meldung.includes('invalid input syntax for type uuid')) return null;
  const abschnitte = pfad.split('/').map((a) => {
    try { return decodeURIComponent(a); } catch { return a; }
  });
  for (let i = 1; i < abschnitte.length; i++) {
    const davor = abschnitte[i - 1] as string;
    const wert = abschnitte[i] as string;
    if (!wert || !Object.hasOwn(KENNUNG_IM_PFAD, davor)) continue;
    if (!f.meldung.includes(`uuid: "${wert}"`)) continue;
    const { code, gegenstand } = KENNUNG_IM_PFAD[davor as keyof typeof KENNUNG_IM_PFAD];
    return absage(code, 'gibt_es_nicht_mehr', { gegenstand });
  }
  return null;
}

/**
 * Ob ein Serverfehler in Wahrheit ein frisches Anmeldezeichen ist, das die
 * Datenbank fuer eines aus der Zukunft haelt, auch nach der Wiederholung in
 * `nachUhrversatz`. Dann 503 wie beim nicht erreichbaren Anmeldedienst: die
 * Sitzung ist nicht abgelehnt, sie war nur einen Augenblick nicht zu pruefen.
 * Bei GET versucht die Oberflaeche es selbst noch einmal; bei einer
 * Schreibanfrage entscheidet der Vermieter ("Wiederholen", ADR 0334), weil eine
 * wiederholte Schreibanfrage doppelt anlegen koennte. Issue #944, Punkt 5.
 */
export function alsUhrversatz(f: Fehler): Fehler | null {
  if (f.code !== 'serverfehler' || !istAusDerZukunft(f.meldung)) return null;
  return { ...fehler('anmeldedienst_nicht_erreichbar', UHRVERSATZ_MELDUNG), voruebergehend: true };
}

/** Was der Vermieter dann liest. */
export const UHRVERSATZ_MELDUNG = 'Die Anmeldung war gerade nicht zu prüfen.';

/**
 * Die Antwort zu einer Absage.
 *
 * Der Status steht nicht mehr im Rumpf. Wer ihn braucht, schlaegt ihn am Code
 * nach — eine Tabelle, nicht zwanzig verstreute Zahlen.
 *
 * Bei `serverfehler` geht die Meldung ins Protokoll und nach aussen der Satz
 * oben. An einer Stelle und nicht an jeder der 180: so kann keine neue Stelle
 * die rohe Antwort wieder durchreichen. Alle weiteren Felder bleiben.
 */
export function antwortFehler(f: Fehler, anfrage?: Request): Response {
  if (anfrage) vermerkeAbsage(anfrage, f);
  const unbekannt = anfrage ? alsUnbekannteKennung(f, new URL(anfrage.url).pathname) : null;
  if (unbekannt) {
    console.error(`${unbekannt.code}: ${f.meldung}`);
    return Response.json({ ...f, ...unbekannt }, { status: STATUS[unbekannt.code] });
  }
  const regel = alsRegelverletzung(f);
  if (regel) {
    console.error(`regel_verletzt: ${f.meldung}`);
    return Response.json({ ...f, ...regel }, { status: STATUS[regel.code] });
  }
  const uhr = alsUhrversatz(f);
  if (uhr) {
    console.error(`serverfehler: ${f.meldung}`);
    return Response.json({ ...f, ...uhr }, { status: STATUS[uhr.code] });
  }
  // Die Ablage und jeder andere Code ohne Kennung, dessen Satz die rohe
  // Antwort ist (Issue #1176, Punkt 1): wie ein Serverfehler, aber mit seinem
  // Code und Status. Eine Kennung bleibt immer stehen, sie ist ein Satz aus dem
  // Katalog.
  if (f.code !== 'serverfehler' && f.kennung === undefined
    && (f.code === 'ablage_gescheitert' || siehtRohAus(f.meldung))) {
    console.error(`${f.code}: ${f.meldung}`);
    return Response.json(
      { ...f, meldung: SERVERFEHLER_MELDUNG, voruebergehend: f.voruebergehend ?? istVoruebergehend(f.meldung) },
      { status: STATUS[f.code] },
    );
  }
  if (f.code === 'serverfehler') {
    console.error(`serverfehler: ${f.meldung}`);
    // Mit Kennung ist die Meldung ein Satz aus dem Katalog (ADR 0334) und fuer
    // den Vermieter geschrieben, nicht die rohe Ursache: er bleibt stehen. So
    // sagt etwa das gescheiterte Neuuebernehmen, dass nicht gespeichert ist
    // (ADR 0359). Die Ursache hat, wer so absagt, schon auf die Konsole
    // geschrieben.
    return Response.json(
      {
        ...f,
        meldung: f.kennung !== undefined ? f.meldung : SERVERFEHLER_MELDUNG,
        voruebergehend: f.voruebergehend ?? istVoruebergehend(f.meldung),
      },
      { status: STATUS[f.code] },
    );
  }
  return Response.json(f, { status: STATUS[f.code] });
}

/**
 * Wer eine Anfrage gestellt hat, solange sie laeuft. Gesetzt von
 * `clientFuerAnfrage`, gelesen von `antwortFehler`. Eine WeakMap, damit die
 * Anfrage mit ihrer Antwort verschwindet. ADR 0265.
 */
const ANGEMELDET = new WeakMap<Request, Angemeldet>();

/**
 * Eine Absage ins Protokoll. ADR 0265.
 *
 * Bis zum 2026-10-02 blieb von einer Absage nichts: weder die 4xx, an denen
 * der Vermieter haengen blieb (`angaben_unvollstaendig`, `ueberschneidung`,
 * `anschrift_belegt`), noch die Ursache eines Serverfehlers, die nur auf der
 * Konsole des Rechners stand, auf dem der Server lief. Genau das sind die
 * Stellen, die ein Testlauf sucht.
 *
 * **Die Ursache eines Serverfehlers steht hier im Wortlaut.** Auf dem
 * Bildschirm steht weiter `SERVERFEHLER_MELDUNG` (Issue #348); das Protokoll
 * zeigt die Oberflaeche nicht. Lesen kann es nur der Eigentuemer selbst, ueber
 * die Schnittstelle -- er sieht dann die Antwort der Datenbank zu seiner
 * eigenen Anfrage. Das ist gewollt (ADR 0265).
 *
 * Nur mit Anmeldung: ohne Sitzung gibt es kein Konto, an dem der Vermerk
 * haengen koennte, und die Zugriffsregel des Protokolls nimmt ihn nicht.
 * Die Nebensache wie jeder Vermerk (ADR 0068), aber anders als `vermerke()`
 * **nicht abgewartet**: `antwortFehler` ist synchron und steht an 138 Stellen.
 * Endet der Prozess sofort nach der Antwort, kann der Vermerk fehlen; unter
 * `next dev` geschieht das nicht. Er wirft nie.
 */
function vermerkeAbsage(anfrage: Request, f: Fehler): void {
  const angemeldet = ANGEMELDET.get(anfrage);
  if (!angemeldet) return;
  const { ok: _ok, code, meldung, feld, ...rest } = f as Fehler & { feld?: string };
  void _ok;
  const pfad = (() => { try { return new URL(anfrage.url).pathname; } catch { return anfrage.url; } })();
  const handlung: Handlung = code === 'serverfehler' ? 'anfrage.gescheitert' : 'anfrage.abgewiesen';
  void Promise.resolve().then(async () => {
    const { error } = await angemeldet.client.from('protokoll').insert({
      benutzer_id: angemeldet.benutzerId,
      handlung,
      gegenstand: null,
      gegenstand_id: null,
      einzelheiten: JSON.parse(JSON.stringify({
        methode: anfrage.method, pfad, status: STATUS[code], code, feld: feld ?? null, meldung,
        // Die rohe Ursache neben dem Satz (Issue #1176), nur hier.
        ...(ursacheVon(f) !== null ? { ursache: ursacheVon(f) } : {}),
        // Was eine Absage sonst noch traegt, etwa `maengel` oder `beleg_id`.
        ...(Object.keys(rest).length ? { weiteres: rest } : {}),
      })),
    });
    if (error) console.error(`Protokoll: ${handlung} nicht vermerkt — ${error.message}`);
  }).catch((e: unknown) => {
    console.error(`Protokoll: ${handlung} nicht vermerkt — ${e instanceof Error ? e.message : String(e)}`);
  });
}

/** Fehlt eine Umgebungsvariable, ist das kein Laufzeitfehler mit Zufall. */
function pflicht(name: string): string {
  const wert = process.env[name];
  if (!wert) throw new Error(`${name} ist nicht gesetzt.`);
  return wert;
}

/**
 * Ob eine Absage des Anmeldedienstes gar keine Absage ist, sondern ein
 * Abriss auf dem Weg dorthin.
 *
 * supabase-js meldet beides auf demselben Feld `error`. Ein abgelehntes Token
 * kommt mit einem Status aus dem 4xx-Bereich; ein Abriss kommt als
 * `AuthRetryableFetchError`, ohne Status oder mit 0, und ein kranker Dienst
 * mit 5xx. Nur das Erste sagt etwas ueber die Sitzung.
 */
export function istVerbindungsfehler(f: { name?: string; status?: number }): boolean {
  if (f.name === 'AuthRetryableFetchError') return true;
  return f.status === undefined || f.status === 0 || f.status >= 500;
}

/* Warum eine Anfrage keinen angemeldeten Client bekam, wenn es **nicht** am
   Token lag. Am Anfrageobjekt gemerkt und nicht zurueckgegeben: die Routen
   fragen seit jeher `if (!angemeldet)`, und daran soll sich nichts aendern. */
const DIENST_FEHLTE = new WeakSet<Request>();

const VERSUCHE = 3;
const PAUSE_MS = 250;

/**
 * Ein Client, der als der Nutzer handelt, dessen Token die Anfrage traegt.
 *
 * Gibt null zurueck, wenn kein Token da ist oder es nicht gilt. Bewusst
 * ohne Unterscheidung der beiden Faelle: wer ein abgelaufenes von einem
 * erfundenen Token unterscheiden kann, erfaehrt etwas ueber den Bestand.
 *
 * Ein dritter Fall gehoert **nicht** dazu und wurde bis zum 2026-09-20 doch
 * dazugezaehlt: der Anmeldedienst war nicht zu erreichen. Die Strecke zur
 * gehosteten Datenbank reisst nachweislich ab (ADR 0129), und jeder Abriss
 * kam beim Nutzer als "Sitzung abgelaufen" an. Jetzt wird die Pruefung
 * wiederholt, und bleibt sie aus, antwortet `antwortNichtAngemeldet(anfrage)`
 * mit 503 statt 401.
 *
 * Seit dem 2026-10-30 prueft `getClaims()` statt `getUser()` (ADR 0451,
 * #1444). Unterschreibt das Projekt seine Zeichen asymmetrisch, wie die
 * Datenbank der Tester, prueft der Server Unterschrift und Ablauf selbst und
 * faehrt nur einmal, um den oeffentlichen Schluessel zu holen. Die
 * Uebungsdatenbank unterschreibt mit einem gemeinsamen Geheimnis; dort faehrt
 * dieselbe Funktion von sich aus zu `getUser()`. Die Fahrt kostete 21 % der
 * Serverzeit. Dafuer gilt ein Zeichen bis zu seinem Ablauf, auch nach dem
 * Abmelden: in der Datenbank der Tester zehn Minuten.
 */
export async function clientFuerAnfrage(anfrage: Request): Promise<Angemeldet | null> {
  const kopf = anfrage.headers.get('authorization') ?? '';
  const token = kopf.toLowerCase().startsWith('bearer ') ? kopf.slice(7).trim() : '';
  if (!token) return null;

  const messung = messungAn() ? neueMessung() : undefined;
  // Wer angemeldet ist, steht erst nach der Pruefung fest; die Ladezeit wird
  // aber vorher angemeldet, damit auch die Pruefung in ihr steht.
  const wer: Partial<Pick<Angemeldet, 'client' | 'benutzerId'>> = {};
  if (messung) await meldeNachDerAntwort(anfrage, messung, wer);
  const client = clientMitToken(token, messung);

  for (let versuch = 1; versuch <= VERSUCHE; versuch += 1) {
    const { data, error } = await client.auth.getClaims(token);
    const sub = data?.claims?.sub;
    if (!error && typeof sub === 'string' && sub) {
      const email = typeof data?.claims?.email === 'string' ? data.claims.email : '';
      const angemeldet = { client, benutzerId: sub, email, token };
      wer.client = client;
      wer.benutzerId = sub;
      ANGEMELDET.set(anfrage, angemeldet);
      return angemeldet;
    }
    if (!error || !istVerbindungsfehler(error)) return null;
    if (versuch < VERSUCHE) await new Promise((fertig) => setTimeout(fertig, PAUSE_MS * versuch));
  }
  DIENST_FEHLTE.add(anfrage);
  return null;
}

/**
 * Schreibt nach der Antwort eine Zeile mit der Ladezeit auf die Konsole
 * (`lib/server/messung.ts`) und legt sie ab, damit sie den naechsten Start
 * von `next dev` ueberlebt (`lib/server/messarchiv.ts`). Ausserhalb von
 * `next dev` geht sie ausserdem in die Klickspur des Kontos (ADR 0441).
 *
 * `next/server` wird erst hier geladen und nicht oben importiert: nur unter
 * `next dev` kommt der Ablauf hierher, und die Faelle laden diese Datei, ohne
 * Next zu brauchen. Ausserhalb einer Anfrage wirft `after()`; dann bleibt die
 * Zeile eben aus.
 */
async function meldeNachDerAntwort(
  anfrage: Request,
  messung: Messung,
  wer: Partial<Pick<Angemeldet, 'client' | 'benutzerId'>>,
): Promise<void> {
  try {
    const { after } = await import('next/server');
    const pfad = new URL(anfrage.url).pathname;
    after(async () => {
      const auswertung = werteAus(messung, performance.now());
      const zeile = messzeile(anfrage.method, pfad, seiteDer(anfrage), auswertung);
      console.log(zeile);
      await archiviere(zeile);
      if (wer.client && wer.benutzerId) {
        // Erst hier geladen: lib/server/klickspur.ts liest aus dieser Datei.
        const { legeLadezeitAb } = await import('./klickspur.ts');
        await legeLadezeitAb(wer.client, wer.benutzerId, anfrage, pfad, seiteDer(anfrage), auswertung);
      }
    });
  } catch {
    // Ohne Anfrage keine Zeile. Die Messung darf nie eine Antwort kosten.
  }
}

/**
 * Ein Client, der als der Traeger dieses Tokens handelt.
 *
 * Herausgeloest aus `clientFuerAnfrage`, weil die Anmeldung ihn braucht,
 * bevor es eine Anfrage mit Kopfzeile gibt: sie hat das Token gerade erst
 * bekommen und will damit ihren eigenen Vermerk schreiben (ADR 0068).
 *
 * Fragt ueber `ohneAbschneiden`: keine Liste endet still an der Zeilengrenze
 * der Datenbank (ADR 0298). Darunter `nachUhrversatz`: ein frisches Zeichen,
 * das die Datenbank fuer eines aus der Zukunft haelt, wird einmal wiederholt
 * (Issue #944).
 */
export function clientMitToken(token: string, messung?: Messung): SupabaseClient<Database> {
  const holen = messung ? gemessen(messung) : fetch;
  return createClient<Database>(
    pflicht('NEXT_PUBLIC_SUPABASE_URL'),
    pflicht('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` }, fetch: ohneAbschneiden(nachUhrversatz(holen)) },
    },
  );
}

/**
 * Die Antwort auf eine Anfrage ohne gueltige Sitzung.
 *
 * 401 und nicht 403: die Anfrage ist nicht verboten, sie ist unausgewiesen.
 *
 * Mit der Anfrage aufgerufen, unterscheidet sie den Fall, dass der
 * Anmeldedienst nicht zu erreichen war: dann 503, und die Sitzung bleibt.
 */
export function antwortNichtAngemeldet(anfrage?: Request): Response {
  if (anfrage && DIENST_FEHLTE.has(anfrage)) {
    return antwortFehler({
      ...absage('anmeldedienst_nicht_erreichbar', 'anmeldung_nicht_erreicht', {}),
      voruebergehend: true,
    });
  }
  return antwortFehler(absage('nicht_angemeldet', 'sitzung_abgelaufen', {}));
}

// --- Ablegen in Stuecken -----------------------------------------------------
//
// Warum nicht `client.storage.from(...).upload(...)`, das eine Zeile kuerzer
// waere: weil dieser eine Aufruf eine Datei in **einer** Anfrage hochlaedt, und
// eine grosse Anfrage ueber eine schlechte Leitung kommt nicht an.
//
// Gemessen am 2026-09-19 an einem gewoehnlichen Anschluss, gegen dieselbe
// Ablage, mit je einem frischen Prozess je Versuch:
//
//     1,0 MB   ok       2,0 MB   ok       3,0 MB   ok
//     3,4 MB   Abbruch  4,0 MB   Abbruch  6,7 MB   Abbruch
//
// Der Abbruch kam als EPIPE, ECONNRESET oder "other side closed" nach ein bis
// zwei uebertragenen Megabyte — die Gegenseite schliesst mitten im Senden. Es
// ist **keine Grenze der Ablage**: der Bucket nimmt 25 MiB (Migration 0011),
// und dieselben 4 MB gingen mit curl durch. Es ist auch nicht Node: curl
// scheiterte kurz darauf ebenso. Es ist die Strecke dazwischen, und sie ist
// nicht zuverlaessig: ein Versuch gelang, der naechste nicht.
//
// Ein Handyfoto liegt bei 3 bis 8 MB. Die Grenze lief also mitten durch das,
// was ein Vermieter taeglich hochlaedt, und der Fehler, den er sah, lautete
// "Ablegen gescheitert: fetch failed".
//
// Deshalb der Umweg ueber die fortsetzbare Schnittstelle von Storage (tus,
// `/storage/v1/upload/resumable`): die Datei geht in Stuecken hinaus, der
// Server fuehrt Buch ueber den Versatz, und ein abgerissenes Stueck wird
// wiederholt, ohne dass die schon uebertragenen noch einmal gehen muessen.
// Dieselben 6,7 MB, die in einem Stueck nie ankamen, lagen so nach 9,1 s da —
// mit einem Abriss unterwegs, den niemand bemerkt hat.
//
// **Auch die kleine Datei geht diesen Weg.** Sie kostet damit eine Anfrage
// mehr. Das ist der Preis dafuer, dass es nur einen Weg gibt: ein zweiter, der
// nur bei kleinen Dateien gegangen wird, waere der Weg, den kein Testlauf je
// beim Abreissen erwischt.

/** Wie viel in einem Stueck geht. Bei einem Megabyte ist kein Abriss gemessen. */
const STUECK_BYTES = 1024 * 1024;

/**
 * Wie oft ein Stueck wiederholt wird, bevor aufgegeben wird.
 *
 * Vier, nicht unbegrenzt: wer endlos wiederholt, laesst den Vermieter vor einem
 * Balken sitzen, der sich nie bewegt. Die Zahl gilt **je Stueck** und setzt
 * sich nach jedem geglueckten zurueck — eine Leitung, die jedes zweite Stueck
 * verliert, kommt damit durch, eine tote nicht.
 */
const VERSUCHE_JE_STUECK = 4;

export type Ablageergebnis = { ok: true } | { ok: false; meldung: string };

/** Was von einem Fehler als Satz uebrig bleibt, ohne `unknown` weiterzureichen. */
function ursache(f: unknown): string {
  let u = f;
  while (u instanceof Error && u.cause !== undefined) u = u.cause;
  if (u instanceof Error) {
    const code = (u as NodeJS.ErrnoException).code;
    return code ? `${code}` : u.message;
  }
  return String(u);
}

/**
 * Legt eine Datei in Stuecken ab und wiederholt, was unterwegs abreisst.
 *
 * Steht hier und nicht in `lib/server/belege.ts`, weil der Weg an der
 * Ablage vorbei geht: er braucht Adresse, oeffentlichen Schluessel und das
 * Token der Anfrage, und diese drei werden nach ADR 0045 nur im
 * Schluesselraum gelesen.
 */
export async function ablegeStueckweise(
  angemeldet: Angemeldet,
  auftrag: { bucket: string; pfad: string; daten: Uint8Array; typ: string },
): Promise<Ablageergebnis> {
  const { bucket, pfad, daten, typ } = auftrag;
  const basis = pflicht('NEXT_PUBLIC_SUPABASE_URL');
  const kopf = {
    apikey: pflicht('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    Authorization: `Bearer ${angemeldet.token}`,
    'Tus-Resumable': '1.0.0',
  };
  const alsB64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

  // Schritt eins: den Platz anmelden. Die Antwort nennt in `Location` die
  // Adresse, an die die Stuecke gehen.
  let angemeldeterOrt: string;
  try {
    const a = await fetch(`${basis}/storage/v1/upload/resumable`, {
      method: 'POST',
      headers: {
        ...kopf,
        'Upload-Length': String(daten.byteLength),
        'Upload-Metadata': [
          `bucketName ${alsB64(bucket)}`,
          `objectName ${alsB64(pfad)}`,
          `contentType ${alsB64(typ)}`,
          `cacheControl ${alsB64('3600')}`,
        ].join(','),
      },
    });
    const ort = a.headers.get('location');
    if (a.status !== 201 || !ort) {
      return { ok: false, meldung: `Die Ablage hat den Platz nicht angelegt (${a.status}).` };
    }
    angemeldeterOrt = ort;
  } catch (f) {
    return { ok: false, meldung: `Die Ablage war nicht erreichbar (${ursache(f)}).` };
  }

  // Schritt zwei: Stueck fuer Stueck. Der Versatz kommt nach jedem Stueck vom
  // Server zurueck und wird nicht selbst weitergezaehlt — nach einem Abriss
  // weiss nur er, wie viel wirklich angekommen ist.
  let versatz = 0;
  let versuche = 0;
  while (versatz < daten.byteLength) {
    const ende = Math.min(versatz + STUECK_BYTES, daten.byteLength);
    try {
      const a = await fetch(angemeldeterOrt, {
        method: 'PATCH',
        headers: {
          ...kopf,
          'Upload-Offset': String(versatz),
          'Content-Type': 'application/offset+octet-stream',
        },
        body: new Uint8Array(daten.subarray(versatz, ende)),
      });
      if (a.status !== 204) {
        // Eine Antwort mit Status ist eine Absage und kein Abriss: die
        // Gegenseite hat zugehoert und nein gesagt. Wiederholen aendert daran
        // nichts.
        return { ok: false, meldung: `Die Ablage hat das Stück abgewiesen (${a.status}).` };
      }
      versatz = Number(a.headers.get('upload-offset') ?? ende);
      versuche = 0;
    } catch (f) {
      versuche++;
      if (versuche > VERSUCHE_JE_STUECK) {
        return {
          ok: false,
          meldung: `Die Verbindung ist beim Hochladen abgerissen (${ursache(f)}), `
            + `nach ${Math.round(versatz / 1024)} von ${Math.round(daten.byteLength / 1024)} KB.`,
        };
      }
      // Wo der Server wirklich steht, sagt er selbst. Ein Stueck kann
      // vollstaendig angekommen sein und erst die Antwort darauf verloren
      // gegangen — dann waere ein Wiederholen ab dem alten Versatz ein zweites
      // Mal dieselben Bytes.
      try {
        await new Promise((weiter) => setTimeout(weiter, 300 * versuche));
        const h = await fetch(angemeldeterOrt, { method: 'HEAD', headers: kopf });
        const steht = Number(h.headers.get('upload-offset'));
        if (Number.isFinite(steht)) versatz = steht;
      } catch {
        /* Auch das Nachfragen kann abreissen. Dann steht der Versatz, wo er
           stand, und der naechste Versuch schickt dasselbe Stueck noch einmal —
           der Server nimmt es an seinem Versatz an oder weist es ab. */
      }
    }
  }

  return { ok: true };
}
