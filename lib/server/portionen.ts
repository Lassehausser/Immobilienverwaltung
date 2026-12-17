// Keine Liste wird still abgeschnitten. ADR 0298, Punkt 4.
//
// Die Datenbank gibt je Abfrage hoechstens `max_rows` Zeilen heraus, 1000 in
// supabase/config.toml und als Voreinstellung auf dem gehosteten Projekt. Was
// darueber liegt, laesst sie weg, ohne Fehler und ohne Hinweis. Im Server
// standen am 2026-10-06 rund 180 Abfragen, die eine Liste holen und davon
// nichts wissen; die Belegliste sortiert aufsteigend, abgeschnitten wuerden
// dort die neuesten Belege (Issue #704).
//
// Statt jede Abfrage einzeln zu aendern, sitzt die Regel hier einmal: als
// `fetch` des Clients, durch den jede Abfrage des Servers laeuft
// (`clientMitToken`). Endet eine Antwort genau an der Grenze, wird die Liste
// von vorn in Portionen geholt, in einer festen Reihenfolge, und als eine
// Antwort zurueckgegeben. Die Aufrufer merken davon nichts.
//
// Eine feste Reihenfolge braucht einen eindeutigen Schluessel. Fast jede
// Tabelle hat `id`; fuer die uebrigen steht er unten in `SCHLUESSEL`, und der
// Uebersetzer haelt die Liste vollstaendig. Laesst sich keine Reihenfolge
// herstellen, kommt die Absage der Datenbank durch und kein gekuerztes
// Ergebnis.

import type { Database } from '../database.types.ts';

/**
 * Wieviele Zeilen die Datenbank je Antwort hoechstens herausgibt.
 *
 * Muss `max_rows` in supabase/config.toml sein; ein Test haelt beides gleich.
 * Auf dem gehosteten Projekt steht der Wert im Dashboard und ist von hier
 * nicht zu sehen. Liegt er dort **unter** diesem, erkennt diese Datei eine
 * gekuerzte Antwort nicht mehr. Darueber ist es nur langsamer.
 */
export const ZEILENGRENZE = 1000;

/**
 * Wieviele Portionen hoechstens nachgeholt werden. Eine Million Zeilen in
 * einer Antwort hat niemand bestellt; wer dorthin kommt, bekommt eine Absage
 * statt einer Schleife.
 */
const HOECHSTENS_PORTIONEN = 1000;

type Tabellen = Database['public']['Tables'];
type OhneId = {
  [T in keyof Tabellen]: 'id' extends keyof Tabellen[T]['Row'] ? never : T
}[keyof Tabellen];

/**
 * Der Primaerschluessel jeder Tabelle ohne Spalte `id`.
 *
 * Der Typ verlangt jede solche Tabelle und nur sie, und je Tabelle nur
 * Spalten, die es gibt. Kommt eine neue Tabelle ohne `id` dazu, ist
 * `npm run pruefe` rot, bis sie hier steht.
 */
export const SCHLUESSEL: { [T in OhneId]: readonly (keyof Tabellen[T]['Row'] & string)[] } = {
  eigene_abrechnung_position_kostenart: ['eigene_abrechnung_position_id', 'kostenart_id'],
  leseverbrauch: ['benutzer_id', 'tag'],
  mietsache_art: ['code'],
  mietsache_betrag: ['mietsache_id', 'stufe_id'],
  mietverhaeltnis_kostenart: ['mietverhaeltnis_id', 'kostenart_id'],
  mietverhaeltnis_mieter: ['mietverhaeltnis_id', 'mieter_id'],
  upload_abschluss: ['benutzer_id', 'stufe'],
};

/** Die Tabelle einer Abfrage, oder null, wenn es keine Tabellenabfrage ist. */
function tabelleAus(url: URL): string | null {
  const treffer = /\/rest\/v1\/([^/]+)$/.exec(url.pathname);
  if (!treffer || treffer[1] === 'rpc') return null;
  return decodeURIComponent(treffer[1]);
}

/**
 * Ob diese Anfrage eine Liste holt, die abgeschnitten sein koennte.
 *
 * Nicht betroffen: alles ausser GET; eine Abfrage mit eigener Grenze
 * (`limit`, `offset`, `Range`), weil der Aufrufer dann selbst bestimmt, wie
 * viel er will; und alles, was nicht als JSON-Liste zurueckkommt.
 */
function holtListe(url: URL, methode: string, kopf: Headers): boolean {
  if (methode !== 'GET') return false;
  if (tabelleAus(url) === null) return false;
  if (url.searchParams.has('limit') || url.searchParams.has('offset')) return false;
  if (kopf.has('range')) return false;
  // `single()` verlangt genau eine Zeile, `csv()` und `explain()` liefern
  // keine Liste, die sich aneinanderhaengen liesse.
  const annahme = kopf.get('accept') ?? 'application/json';
  return annahme === '*/*' || annahme.startsWith('application/json')
    || annahme.startsWith('application/vnd.pgrst.array+json');
}

/** Zeilen einer Antwort nach `Content-Range`, `0-999/*` sind 1000. */
function zeilenLaut(bereich: string | null): number | null {
  const treffer = /^(\d+)-(\d+)\//.exec(bereich ?? '');
  if (!treffer) return bereich?.startsWith('*/') ? 0 : null;
  return Number(treffer[2]) - Number(treffer[1]) + 1;
}

/**
 * Die Reihenfolge, in der die Portionen geholt werden: die des Aufrufers,
 * dahinter der Schluessel der Tabelle, soweit er nicht schon darin steht.
 * Erst der Schluessel macht sie eindeutig; ohne ihn koennte eine Zeile mit
 * gleichem Sortierwert in zwei Portionen auftauchen und eine andere in keiner.
 */
export function festeReihenfolge(tabelle: string, gewuenscht: string | null): string {
  const schluessel: readonly string[] = (SCHLUESSEL as Record<string, readonly string[]>)[tabelle] ?? ['id'];
  const teile = gewuenscht ? gewuenscht.split(',').filter((t) => t !== '') : [];
  const schon = new Set(teile.map((t) => t.split('.')[0]));
  return [...teile, ...schluessel.filter((s) => !schon.has(s)).map((s) => `${s}.asc`)].join(',');
}

/**
 * Ein `fetch`, das keine Liste an der Zeilengrenze abschneidet.
 *
 * `grund` ist das `fetch`, das eigentlich fragt; in den Tests ein
 * nachgebautes.
 */
export function ohneAbschneiden(grund: typeof fetch = fetch): typeof fetch {
  return async (eingabe, init) => {
    // Ohne `new Request(...)`: das liest bei einem Upload als Datenstrom den
    // Rumpf an oder wirft ohne `duplex`. Gebraucht werden nur drei Angaben.
    const vorgabe = eingabe instanceof Request ? eingabe : null;
    const url = new URL(typeof eingabe === 'string' ? eingabe : eingabe instanceof URL ? eingabe.href : eingabe.url);
    const methode = (init?.method ?? vorgabe?.method ?? 'GET').toUpperCase();
    const kopf = new Headers(init?.headers ?? vorgabe?.headers);
    if (!holtListe(url, methode, kopf)) return grund(eingabe, init);

    const erste = await grund(eingabe, init);
    if (!erste.ok) return erste;
    const zeilen = zeilenLaut(erste.headers.get('content-range'));
    if (zeilen === null || zeilen < ZEILENGRENZE) return erste;

    // Voll. Die erste Antwort hatte keine feste Reihenfolge, also von vorn.
    // Ihr Rumpf wird verworfen; ungelesen hielte er die Verbindung, bis der
    // Speicher ihn einsammelt.
    await erste.body?.cancel();
    const tabelle = tabelleAus(url) as string;
    url.searchParams.set('order', festeReihenfolge(tabelle, url.searchParams.get('order')));
    url.searchParams.set('limit', String(ZEILENGRENZE));

    const alle: unknown[] = [];
    let letzte: Response = erste;
    for (let portion = 0; ; portion += 1) {
      if (portion === HOECHSTENS_PORTIONEN) {
        return Response.json({
          message: `Mehr als ${HOECHSTENS_PORTIONEN * ZEILENGRENZE} Zeilen in ${tabelle}.`,
        }, { status: 500 });
      }
      url.searchParams.set('offset', String(portion * ZEILENGRENZE));
      letzte = await grund(url.toString(), { ...init, method: 'GET', headers: kopf });
      if (!letzte.ok) return letzte;
      const stueck: unknown = await letzte.json();
      if (!Array.isArray(stueck)) {
        return Response.json({ message: `Keine Liste von ${tabelle}.` }, { status: 500 });
      }
      alle.push(...stueck);
      if (stueck.length < ZEILENGRENZE) break;
    }

    const antwortkopf = new Headers(erste.headers);
    antwortkopf.delete('content-length');
    antwortkopf.delete('content-encoding');
    const gesamt = (letzte.headers.get('content-range') ?? '').split('/')[1] ?? '*';
    antwortkopf.set('content-range', alle.length === 0 ? `*/${gesamt}` : `0-${alle.length - 1}/${gesamt}`);
    return new Response(JSON.stringify(alle), { status: 200, headers: antwortkopf });
  };
}
