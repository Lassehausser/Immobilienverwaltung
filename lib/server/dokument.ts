// Gehoert dieses Blatt an das Dokument davor, und was ergibt es zusammen?
//
// `lib/beleg/gruppierung.ts` beurteilt einen Text gegen einen anderen, rein und
// ohne Datenbank. Diese Datei holt, was dafuer aus dem Bestand kommen muss: das
// Blatt davor, seinen Kopf, die Texte der bisherigen Seiten. Und sie legt
// danach ab, was aus den Seiten zusammen entstanden ist.
//
// Sie liegt im Schluesselraum, weil sie einen Datenbank-Client haelt (ADR
// 0045). Ein Urteil faellt sie nicht — das tut `gehoertDazu()`.
//
// Siehe ADR 0088.

import { seitenangabe, SEITENWECHSEL, type Anschluss } from '../beleg/gruppierung.ts';
import {
  ordneStapel, ordneUm, urteileAnschluss, VON_HAND_GELOEST, ZUSAMMENGEFUEGT, type Stapeldatei, type Stapelzeile,
} from '../beleg/zusammenfuegen.ts';
import { gelesenAus, seitentexteAus, verschmelzeSeiten, type Seitenlesung, type Seitenwiderspruch } from '../beleg/seiten.ts';
import { schemaFuer, type Lesebogen } from '../beleg/weiche.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import type { Datenbankclient } from './supabase.ts';

/**
 * Wie die Seiten einer Datei zu einem Text werden: mit dem Seitenwechsel auf
 * einer eigenen Zeile dazwischen. So findet `gehoertDazu` die letzte Seite
 * eines mehrseitigen PDFs wieder (ADR 0218); fuer jedes andere Merkmal ist er
 * Leerraum.
 */
const ZWISCHEN_SEITEN = `\n${SEITENWECHSEL}\n`;

/**
 * Der Vermerk an einem Blatt, das der Vermieter von Hand abgespalten hat.
 *
 * Er steht in `anschluss_grund`, an einer Zeile ohne `teil_von` — Migration
 * 0034 prueft die Spalte nicht, und eine eigene Spalte braeuchte eine
 * Migration. Ein so vermerktes Blatt wird **nie wieder von selbst mit einem
 * anderen verbunden**, in keiner Richtung: `sucheAnschluss` sucht fuer es
 * nichts, und fuer jedes andere Blatt ist es kein Kandidat, weder hinten noch
 * vorn. Es war von Hand getrennt; wer es wieder verbinden will, tut es von
 * Hand.
 *
 * Bis zum 2026-09-29 hing sich ein geloestes Blatt beim naechsten Lesen mit
 * denselben Texten wieder an denselben Kopf (Durchsicht zu ADR 0218, Punkt 1).
 * Und solange der Vermerk nur die eigene Suche sperrte, zog ein abgespaltener
 * Kopf seine geloesten Blaetter wieder an sich, sobald er vor ihnen gelesen
 * wurde (zweite Durchsicht, Punkt 1).
 */
export { VON_HAND_GELOEST };

/** Seit dem 2026-10-05 in lib/beleg/zusammenfuegen.ts, weil der Regelvorschlag dasselbe Umhaengen nachspielt (ADR 0278). */
export { ordneUm, type Umzuordnen, type Neuordnung } from '../beleg/zusammenfuegen.ts';

/** Die Spalten, die ein Blatt fuer die Gruppierung braucht. */
const SPALTEN = 'id, teil_von, seite, seitenzahl, seiten_erwartet, geltende_art, '
  + 'erklaerte_art, aufgenommen_am, erstellt_am, anschluss_grund, vom_nutzer_geprueft, datei_pfad, original_dateiname';

type Blattzeile = {
  id: string;
  teil_von: string | null;
  seite: number | null;
  seitenzahl: number | null;
  seiten_erwartet: number | null;
  /**
   * Die geltende Art, bestaetigt vor gelesen (ADR 0234). Am Kopf entscheidet
   * sie, ob die Suche streng oder gelockert ist und mit welchem Fragebogen ein
   * neues Blatt gelesen wird: ein als Mietvertrag bestaetigtes Dokument liest
   * seine naechste Seite als Mietvertrag.
   */
  geltende_art: string | null;
  erklaerte_art: string | null;
  aufgenommen_am: string | null;
  erstellt_am: string;
  anschluss_grund: string | null;
  vom_nutzer_geprueft: boolean;
  /** Pfad und Name: woran `ordneStapel` eine PDF erkennt (ADR 0278). */
  datei_pfad: string | null;
  original_dateiname: string | null;
};

/**
 * Die Blaetter eines Stapels in ihrer Reihenfolge.
 *
 * ADR 0088 sagt: wann fotografiert, ersatzweise wann abgelegt. Bis zum
 * 2026-09-18 stand das als `z.aufgenommen_am ?? z.erstellt_am` da, und
 * `ersatzweise` galt damit **je Zeile**. Damit wurden zwei verschiedene Uhren
 * miteinander verglichen: die Aufnahmezeit steht in EXIF und ist oft Wochen
 * alt, die Ablagezeit entsteht beim Hochladen. In einem Stapel, in dem ein
 * einziges Blatt keine EXIF-Angabe traegt — ein PDF, ein Bildschirmfoto, ein
 * umgewandeltes HEIC —, rutschte genau dieses Blatt an das Ende des Stapels,
 * gleichgueltig wo der Vermieter es hingelegt hatte.
 *
 * Deshalb: **eine Uhr fuer den ganzen Stapel.** Die Aufnahmezeit gilt nur,
 * wenn jedes Blatt eine traegt; sonst gilt fuer alle die Ablagezeit. Zwei
 * Zeitpunkte derselben Uhr sind vergleichbar, zwei verschiedener nicht.
 *
 * Verglichen wird ausserdem als Zeitpunkt und nicht als Zeichenkette:
 * `localeCompare` ordnet nach Sprachregeln, und Zeitstempel sind keine
 * Sprache. Was sich nicht lesen laesst, faellt ans Ende und nicht an eine
 * zufaellige Stelle.
 *
 * **Was das nicht behebt:** die Reihenfolge bleibt die des Uploads. Wer einen
 * Ordner von unten nach oben auswaehlt, legt Seite 1 zuletzt ab, und daran
 * scheitert der Anschluss weiterhin. Das ist der offene Punkt aus ADR 0088.
 *
 * **Seit dem 2026-10-05 gilt die eine Uhr nur noch, wenn der Stapel nicht
 * gemischt ist.** Im Lauf vom 2026-10-04 lagen zwei PDF zwischen 17 Fotos,
 * alle Blaetter wurden nach der Ablagezeit geordnet, und zwischen Seite 1 und
 * Seite 2 eines Vertrags lagen zwei fremde Blaetter. Lasse hat festgelegt: die
 * Fotos nach Aufnahmezeit, jede PDF zunaechst fuer sich (`ordneStapel`,
 * ADR 0278). Gemischt heisst: Fotos und PDF; ein Foto ohne Aufnahmezeit in
 * einem Fotostapel laesst wie bisher alle nach der Ablagezeit ordnen.
 */
export function ordneBlaetter<T extends Stapeldatei>(
  zeilen: T[],
): T[] {
  // Seit dem 2026-10-05 nach `ordneStapel` (ADR 0278): ein gemischter Stapel
  // — Fotos und PDF, an der Endung erkannt — ordnet die Fotos nach ihrer Uhr
  // und stellt die PDF dahinter, statt fuer alle die Ablagezeit zu nehmen.
  return ordneStapel(zeilen).reihenfolge;
}

export type Anschlussbefund = {
  /** Der Kopf, an den angeschlossen wird. */
  kopfId: string;
  /** Die Seitenzahl, die dieses Blatt im Dokument bekommt. */
  seite: number;
  /** Woran der Anschluss erkannt wurde. */
  grund: NonNullable<Anschluss['grund']>;
  /**
   * Der Fragebogen des Kopfes.
   *
   * Damit wird das Blatt gelesen und nicht mit dem, den seine eigene
   * Einordnung nennen wuerde: Seite 7 eines Mietvertrags traegt nichts, was
   * sie als Mietvertrag ausweist, und endet allein als `sonstiges`.
   */
  bogen: Lesebogen | null;
  /**
   * Das Blatt gehoert **vor** den bisherigen Kopf, und das Dokument wird
   * umgehaengt: dieses Blatt wird der Kopf, alle bisherigen Blaetter haengen
   * sich daran. Der Fall, in dem Seite 1 zuletzt ankommt. ADR 0115, Frage 2.
   */
  vorne: boolean;
};

export type Anschlusslage = {
  /** Null heisst: dieses Blatt faengt ein Dokument an. */
  anschluss: Anschlussbefund | null;
  /** Was dem Urteil aufgefallen ist, etwa eine Kopie oder fehlende Seiten. */
  befund: string | null;
};

/**
 * Sucht das Dokument, an das dieses Blatt anschliessen koennte.
 *
 * Gesucht wird **nur innerhalb derselben Uploadstufe**. Ein Mietvertrag und
 * eine Handwerkerrechnung liegen in verschiedenen Stationen, und was der
 * Vermieter getrennt abgelegt hat, wird hier nicht zusammengefuehrt. Ein Beleg
 * ohne Stufe schliesst nur an einen anderen ohne Stufe an.
 *
 * `seitentexte` ist der Text dieses Blattes aus dem ersten Durchgang. Ohne ihn
 * gibt es nichts zu beurteilen, und das Blatt wird ein Kopf.
 *
 * `eigeneArt` ist die Einordnung desselben Durchgangs. Sie entscheidet mit, ob
 * das Blatt ueberhaupt an einen Kopf passt: ein Mietvertrag setzt kein
 * Schreiben fort und eine Mieterhoehung keinen Mietvertrag
 * (`artenVertraeglich`, ADR 0218). Bis zum 2026-09-29 spielte sie hier keine
 * Rolle; die Art des Kopfes entschied nur ueber streng oder gelockert.
 *
 * Drei Faelle scheiden vorher aus (ADR 0218):
 *
 * - Ein Blatt, das der Vermieter von Hand abgespalten hat (`VON_HAND_GELOEST`),
 *   sucht keinen Anschluss mehr.
 * - Ein abgespaltener Kopf ist kein Kandidat, weder hinten noch vorn: was von
 *   Hand getrennt wurde, verbindet sich nicht von selbst wieder.
 * - Ein **bestaetigter** Kopf ist kein Kandidat. Was geprueft ist, aendert
 *   sich nicht still (AGENTS.md, Regel 8): ein neues Blatt wuerde seine
 *   vereinigte Lesung und seine Kopffelder ueberschreiben, und bei einem
 *   Kostenbeleg scheiterte das an Migration 0047 erst nach dem Modellaufruf.
 *
 * Beide Koepfe zaehlen wie ein Nein.
 */
export async function sucheAnschluss(
  client: Datenbankclient,
  belegId: string,
  stufe: string | null,
  seitentexte: string[],
  eigeneArt: string | null,
): Promise<Anschlusslage> {
  const blattText = seitentexte.join(ZWISCHEN_SEITEN).trim();
  if (blattText === '') return { anschluss: null, befund: null };

  // Alle Blaetter dieser Station. Ein Stapel ist ein Gang durch einen Ordner
  // und selten lang; die Grenze faengt den Fall, in dem jemand seinen ganzen
  // Bestand in eine Station legt.
  //
  // Nur Blaetter mit Datei: eine Rechnung ohne Datei (ADR 0383) hat keine
  // Aufnahmezeit, keinen Text und keinen Platz in der Reihenfolge der Fotos,
  // und sie zaehlte sonst in die Grenze (Durchsicht vom 2026-10-16, Befund 4).
  const abfrage = client.from('beleg').select(SPALTEN).not('datei_pfad', 'is', null).order('erstellt_am').limit(200);
  const alle = stufe === null
    ? await abfrage.is('erklaerte_art', null)
    : await abfrage.eq('erklaerte_art', stufe);
  if (alle.error || !alle.data) return { anschluss: null, befund: null };

  // Ein gemischter Stapel: die Fotos nach Aufnahmezeit, jede PDF zunaechst
  // fuer sich — sie sucht keinen Anschluss und ist kein Kandidat (ADR 0278).
  const { reihenfolge, fuerSich } = ordneStapel(alle.data as unknown as Blattzeile[]);
  const zeilen = reihenfolge.map((z) => ({ ...z, fuer_sich: fuerSich.has(z) }));

  const stelle = zeilen.findIndex((z) => z.id === belegId);
  if (stelle <= 0) return { anschluss: null, befund: null };
  const selbst = zeilen[stelle];
  if (selbst.fuer_sich || selbst.anschluss_grund === VON_HAND_GELOEST || selbst.anschluss_grund === ZUSAMMENGEFUEGT) {
    return { anschluss: null, befund: null };
  }

  // Alles, was vor diesem Blatt angekommen ist. Nur daran kann angeschlossen
  // werden: was danach kommt, ist noch nicht gelesen und hat keinen Text.
  // Das ganze Stapelbild faellt erst das Zusammenfuegen, wenn alles gelesen
  // ist (ADR 0278).
  const davorliegend = zeilen.slice(0, stelle);

  // Die Texte aller in Frage kommenden Blaetter in einem Zug. Eine Abfrage je
  // Kandidat waere dieselbe Auskunft mehrfach geholt.
  const texteJeBlatt = await seitentexteVon(client, davorliegend.map((z) => z.id));

  // Das Urteil selbst ist rein und steht seit dem 2026-10-05 in
  // lib/beleg/zusammenfuegen.ts: der Regelvorschlag faellt dasselbe.
  const urteil = urteileAnschluss(davorliegend as Stapelzeile[], texteJeBlatt, blattText, eigeneArt);
  if (urteil.anschluss === null) return { anschluss: null, befund: urteil.befund };
  const { kopfId, seite, grund, vorne, art } = urteil.anschluss;
  return {
    anschluss: {
      kopfId,
      seite,
      grund,
      bogen: istDokumentart(art) ? schemaFuer(art) : null,
      vorne,
    },
    befund: urteil.befund,
  };
}

/** Die erkannten Texte mehrerer Blaetter, je Kennung. */
async function seitentexteVon(
  client: Datenbankclient, ids: string[],
): Promise<Map<string, string>> {
  const texte = new Map<string, string>();
  if (ids.length === 0) return texte;
  const roh = await client.from('beleg_extraktion')
    .select('beleg_id, rohantwort, erstellt_am')
    .in('beleg_id', ids)
    .order('erstellt_am', { ascending: true });
  if (roh.error || !roh.data) return texte;

  // Je Blatt die juengste Lesung **mit Text**. Am Kopf liegt daneben die
  // vereinigte Lesung, und die traegt keine Rohantwort: sie kommt von keinem
  // Aufruf. Ohne diese Bedingung verloere der Kopf seinen Seitentext, sobald
  // das zweite Blatt angeschlossen ist — und das dritte faende nichts mehr,
  // woran es sich messen koennte. Wird ein Blatt neu gelesen, zaehlt die neue.
  const juengste = new Map<string, unknown>();
  for (const zeile of roh.data as unknown as { beleg_id: string; rohantwort: unknown }[]) {
    if (zeile.rohantwort !== null && zeile.rohantwort !== undefined) {
      juengste.set(zeile.beleg_id, zeile.rohantwort);
    }
  }

  for (const id of ids) {
    const text = seitentexteAus(juengste.get(id) ?? null).join(ZWISCHEN_SEITEN).trim();
    if (text !== '') texte.set(id, text);
  }
  return texte;
}

export type Zusammenfuehrung = {
  /** Die vereinigte Rohfassung aller Seiten. */
  roh: Record<string, unknown>;
  widersprueche: Seitenwiderspruch[];
  /** Wieviele Blaetter zu diesem Dokument gehoeren. */
  seitenzahl: number;
  /** Die Seitentexte aller Blaetter, fuer die Verankerung ueber das Ganze. */
  seiten: { markdown?: string; confidenceScores?: { wordConfidenceScores?: unknown[] } }[];
};

/**
 * Holt alle Seiten eines Dokuments und vereinigt, was sie gelesen haben.
 *
 * Vereinigt werden die **Lesungen**, nicht die Bilder: ein PDF aus elf Fotos
 * zu bauen braeuchte eine Bildbibliothek, und die kommt nach ADR 0005 nicht
 * dazu. Jede Seite ist einzeln gelesen worden, mit dem Fragebogen des Kopfes.
 *
 * **Nur an einem Kopf.** Ist `kopfId` selbst ein angehaengtes Blatt, kommt null
 * zurueck. Am 2026-09-29 entstand die vereinigte Lesung zweimal an einem
 * Blatt statt am Kopf, weil der Aufrufer den Kopf vor dem Umhaengen annahm und
 * nicht den, den das Umhaengen hinterlassen hatte (Issue #461, ADR 0218).
 *
 * `ohne` nennt Blaetter, die gleich darauf aus dem Dokument gehen — beim
 * Aufteilen wird der Kopf zuerst aus dem gebildet, was bleibt, damit ein
 * Fehler danach wiederholbar ist (ADR 0218).
 */
export async function fuehreZusammen(
  client: Datenbankclient,
  kopfId: string,
  ohne: ReadonlySet<string> = new Set(),
): Promise<Zusammenfuehrung | null> {
  const blaetter = await client.from('beleg')
    .select('id, seite, teil_von')
    .or(`id.eq.${kopfId},teil_von.eq.${kopfId}`);
  if (blaetter.error || !blaetter.data) return null;

  const zeilen = blaetter.data as unknown as { id: string; seite: number | null; teil_von: string | null }[];
  const kopf = zeilen.find((z) => z.id === kopfId);
  if (!kopf || kopf.teil_von !== null) return null;

  const nachSeite = new Map<string, number>();
  for (const z of zeilen) {
    if (ohne.has(z.id)) continue;
    nachSeite.set(z.id, z.seite ?? 1);
  }
  if (nachSeite.size === 0) return null;

  const roh = await client.from('beleg_extraktion')
    .select('beleg_id, rohantwort, erstellt_am')
    .in('beleg_id', [...nachSeite.keys()])
    .order('erstellt_am', { ascending: true });
  if (roh.error || !roh.data) return null;

  const juengste = new Map<string, unknown>();
  for (const zeile of roh.data as unknown as { beleg_id: string; rohantwort: unknown }[]) {
    if (zeile.rohantwort !== null && zeile.rohantwort !== undefined) {
      juengste.set(zeile.beleg_id, zeile.rohantwort);
    }
  }

  const lesungen: Seitenlesung[] = [];
  const seiten: Zusammenfuehrung['seiten'] = [];
  const geordnet = [...nachSeite.entries()].sort((a, b) => a[1] - b[1]);

  for (const [id, nummer] of geordnet) {
    const rohantwort = juengste.get(id) ?? null;
    const gelesen = gelesenAus(rohantwort);
    // Mit Text: an ihm erkennt die Vereinigung einen Briefanfang (ADR 0392).
    const text = seitentexteAus(rohantwort).join(ZWISCHEN_SEITEN);
    if (gelesen !== null) lesungen.push({ seite: nummer, gelesen, ...(text.trim() === '' ? {} : { text }) });
    const teile = (rohantwort as { pages?: Zusammenfuehrung['seiten'] } | null)?.pages ?? [];
    seiten.push(...teile);
  }

  const { roh: vereinigt, widersprueche } = verschmelzeSeiten(lesungen);
  return { roh: vereinigt, widersprueche, seitenzahl: nachSeite.size, seiten };
}

/**
 * Was ein Blatt ueber seine eigene Seitenzahl sagt.
 *
 * Steht "Seite 1 von 11" darauf, weiss der Kopf von Anfang an, wieviele
 * Blaetter noch kommen — und am Ende laesst sich sagen, ob welche fehlen. Das
 * ist die einzige Probe, die dieser Weg ohne Sollwert zulaesst.
 */
export function angekuendigteSeiten(seitentexte: string[]): number | null {
  return seitenangabe(seitentexte.join('\n')) ?.von ?? null;
}

/** Was an einem Blatt ueber seine Stelle im Dokument steht. Zum Zuruecksetzen. */
export type Blattstand = {
  id: string;
  teil_von: string | null;
  seite: number | null;
  seitenzahl: number | null;
  seiten_erwartet: number | null;
  /**
   * Die bestaetigte Art und ihr Zeitpunkt, nur an den beiden Blaettern, zwischen
   * denen sie beim Umhaengen wandert (ADR 0234: sie steht am Kopf). Fehlen sie,
   * werden sie beim Wiederherstellen nicht angefasst.
   */
  bestaetigte_art?: string | null;
  art_bestaetigt_am?: string | null;
  /**
   * Woran das Blatt angeschlossen war. Fehlt er, wird er beim
   * Wiederherstellen nicht angefasst.
   */
  anschluss_grund?: string | null;
  /**
   * Was dieser Vorgang an die Stelle geschrieben hat. Steht es da, wird nur
   * zurueckgeschrieben, wenn die Zeile es noch traegt: hat ein anderer
   * Vorgang sie inzwischen umgeschrieben, bleibt sie, wie er sie hinterliess
   * (zweite Durchsicht zu ADR 0278 — ein unbedingter Rueckweg setzte eine
   * Zeile zurueck, auf die ein anderer Anstoss schon gebaut hatte).
   */
  nachher?: { teil_von: string | null; seite: number | null };
};

export type Umhaengung =
  | {
    ok: true;
    /** Der Kopf, den das Umhaengen hinterlassen hat. Nicht zwingend das neue Blatt. */
    kopfId: string;
    /** Wo das neue Blatt jetzt steht. Eins, wenn es selbst der Kopf ist. */
    seite: number;
    /**
     * Der Stand davor, in der Reihenfolge, in der geschrieben wurde. Scheitert
     * ein spaeterer Schritt, gibt `stelleWiederHer` ihn zurueck.
     */
    vorher: Blattstand[];
  }
  | {
    ok: false;
    meldung: string;
    /**
     * Der Stand der Blaetter, die schon umgeschrieben sein koennen, in der
     * Reihenfolge des Schreibens — samt dem, an dem es scheiterte: ob dessen
     * Schreiben ankam, weiss hier niemand. Leer, wenn nichts geschrieben wurde.
     */
    vorher: Blattstand[];
    /** Ob sie wieder auf diesem Stand stehen. */
    zurueckgestellt: boolean;
  };

/**
 * Schreibt einen frueheren Stand zurueck, in umgekehrter Reihenfolge des
 * Schreibens, und hoert beim ersten Fehler auf.
 *
 * `staende` ist der Stand davor, in der Reihenfolge, in der geschrieben wurde
 * (`haengeUm`). Rueckwaerts zurueckgeschrieben, ist jeder Zwischenstand einer,
 * den das Umhaengen selbst durchlaufen hat — und dessen Reihenfolge ist so
 * gewaehlt, dass keiner davon eine Kette enthaelt, ein Blatt also, das an einem
 * angehaengten Blatt haengt. Weiterzuschreiben, was sicher scheint, koennte
 * genau so eine Kette bauen: ob der gescheiterte Schritt angekommen ist, weiss
 * hier niemand. Jede Zeile fuer sich erfuellt dabei die Pruefregeln aus
 * Migration 0034, weil sie sie vorher schon erfuellt hat.
 *
 * Traegt ein Stand, was geschrieben wurde (`nachher`), wird die Zeile nur
 * zurueckgeschrieben, wenn sie es noch traegt (seit der zweiten Durchsicht zu
 * ADR 0278). Eine Zeile, die ein anderer Vorgang inzwischen umgeschrieben hat,
 * gehoert ihm.
 *
 * Gibt zurueck, ob alles wieder steht. Wenn nicht, bleibt ein halber Stand ohne
 * Kette, und der Aufrufer muss ihn ins Protokoll schreiben. Ohne Transaktion
 * (keine Datenbankfunktion, ADR 0005) ist das die Grenze dessen, was sich
 * zusagen laesst.
 */
export async function stelleWiederHer(
  client: Datenbankclient,
  staende: readonly Blattstand[],
): Promise<boolean> {
  for (const s of [...staende].reverse()) {
    let zurueck = client.from('beleg').update({
      teil_von: s.teil_von,
      seite: s.seite,
      seitenzahl: s.seitenzahl,
      seiten_erwartet: s.seiten_erwartet,
      ...(s.bestaetigte_art !== undefined
        ? { bestaetigte_art: s.bestaetigte_art, art_bestaetigt_am: s.art_bestaetigt_am ?? null }
        : {}),
      ...(s.anschluss_grund !== undefined ? { anschluss_grund: s.anschluss_grund } : {}),
    }).eq('id', s.id);
    // Bedingt: nur, was noch traegt, was dieser Vorgang geschrieben hat — und
    // nur, wenn dabei keine Kette entsteht: das Blatt, an das es zurueck soll,
    // ist noch ein Kopf, und an einem Blatt, das wieder angehaengt wird, haengt
    // nichts mehr. Hat ein anderer Vorgang inzwischen daran gebaut, bleibt die
    // Zeile, wie sie ist; das ist ein Stand ohne Kette.
    if (s.nachher !== undefined) {
      zurueck = s.nachher.teil_von === null ? zurueck.is('teil_von', null) : zurueck.eq('teil_von', s.nachher.teil_von);
      zurueck = s.nachher.seite === null ? zurueck.is('seite', null) : zurueck.eq('seite', s.nachher.seite);
      if (s.teil_von !== null) {
        const ziel = await client.from('beleg').select('id, teil_von').eq('id', s.teil_von).maybeSingle();
        if (ziel.error) return false;
        if (!ziel.data || ziel.data.teil_von !== null) continue;
        const daran = await client.from('beleg').select('id').eq('teil_von', s.id);
        if (daran.error) return false;
        if ((daran.data ?? []).length > 0) continue;
      }
    }
    const ergebnis = await zurueck;
    if (ergebnis.error) return false;
  }
  return true;
}

/**
 * Nummeriert die angehaengten Blaetter eines Kopfes lueckenlos, ab zwei.
 *
 * Geht ein Blatt aus der Mitte eines Dokuments, bliebe sonst eine Luecke — und
 * das naechste Blatt, das sich hinten anschliesst, bekaeme eine Nummer, die
 * schon vergeben ist, denn `gehoertDazu` zaehlt die vorhandenen Seiten
 * (Durchsicht zu ADR 0218, Punkt 9). `ohne` nennt Blaetter, die gleich darauf
 * gehen; sie werden uebersprungen. Gibt null zurueck oder den Grund, warum es
 * nicht ging.
 */
export async function nummeriereNeu(
  client: Datenbankclient,
  kopfId: string,
  ohne: ReadonlySet<string> = new Set(),
): Promise<string | null> {
  const teile = await client.from('beleg').select('id, seite')
    .eq('teil_von', kopfId).order('seite', { ascending: true });
  if (teile.error) return `Angehängte Dokumente lesen: ${teile.error.message}`;
  const bleibend = teile.data.filter((t) => !ohne.has(String(t.id)));
  for (const [i, teil] of bleibend.entries()) {
    const soll = i + 2;
    if (teil.seite === soll) continue;
    const gesetzt = await client.from('beleg').update({ seite: soll }).eq('id', teil.id);
    if (gesetzt.error) return `Neu nummerieren: ${gesetzt.error.message}`;
  }
  return null;
}

/**
 * Haengt ein Dokument um, weil ein neues Blatt nach vorn gehoert.
 *
 * Der Fall aus ADR 0115, Frage 2 — Seite 1 kommt zuletzt an. Bis dahin hat ein
 * spaeteres Blatt den Kopf gespielt, weil es zuerst da war; jetzt zieht die
 * echte erste Seite nach vorn, und alles andere haengt sich daran.
 *
 * **Warum umgehaengt und nicht nur umsortiert.** Am Kopf liegt die vereinigte
 * Lesung (`bildeKopfNeu`), an ihm haengt die Belegliste, und `blattansicht`
 * gibt seine Kennung zurueck. Ein Dokument, dessen Kopf die letzte Seite ist,
 * waere inhaltlich richtig und an jeder Anzeige falsch.
 *
 * Die Reihenfolge bestimmt `ordneUm`. **Wer danach Kopf ist, sagt die Antwort**
 * — nicht der Aufrufer. Bis zum 2026-09-29 nahm `lieseBeleg` an, das neue Blatt
 * sei jetzt der Kopf, und bildete die vereinigte Lesung an einem Blatt, das
 * hinter dem Kopf haengen geblieben war: Serverfehler, und ein halbes Dokument
 * (Issue #461). Der Text des neuen Blattes muss deshalb schon abgelegt sein,
 * wenn diese Funktion laeuft; ohne ihn kennt sie seine Seitenzahl nicht.
 *
 * **Geschrieben wird so, dass nie eine Kette entsteht**: zuerst der neue Kopf,
 * dann die bisher angehaengten Blaetter, zuletzt die bisherigen Koepfe. Wird
 * ein bisheriger Kopf selbst ein angehaengtes Blatt, haengt an ihm schon nichts
 * mehr. Bis zum 2026-09-29 kamen seine Blaetter erst nach ihm dran; riss die
 * Leitung dazwischen, hing ein Blatt an einem angehaengten Blatt, sah es
 * niemand, und gelesen wurde es nie wieder (zweite Durchsicht zu ADR 0218,
 * Punkt 2).
 *
 * Scheitert ein Schreibvorgang, wird der Stand davor zurueckgeschrieben
 * (`stelleWiederHer`), und die Antwort sagt, ob das gelang und was vorher
 * stand. Die Pruefregeln aus Migration 0034 bleiben dabei eingehalten: der Kopf
 * traegt `seite = 1`, jedes angeschlossene Blatt `seite >= 2`, und
 * `seitenzahl` sowie `seiten_erwartet` stehen nur am Kopf.
 */
export async function haengeUm(
  client: Datenbankclient,
  neuesBlattId: string,
  alterKopfId: string,
  grund: string | null = null,
): Promise<Umhaengung> {
  const zeilen = await client.from('beleg')
    .select('id, teil_von, seite, seitenzahl, seiten_erwartet, vom_nutzer_geprueft, anschluss_grund, '
      + 'bestaetigte_art, art_bestaetigt_am')
    .or(`id.eq.${alterKopfId},teil_von.eq.${alterKopfId},id.eq.${neuesBlattId}`);
  if (zeilen.error || !zeilen.data) {
    return {
      ok: false, meldung: `Dokument zum Umhängen lesen: ${zeilen.error?.message ?? 'keine Zeilen'}`,
      vorher: [], zurueckgestellt: true,
    };
  }

  const gelesen = zeilen.data as unknown as (Blattstand & {
    vom_nutzer_geprueft: boolean; anschluss_grund: string | null;
    bestaetigte_art: string | null; art_bestaetigt_am: string | null;
  })[];
  const stand = new Map<string, Blattstand>(gelesen.map((z) => [String(z.id), {
    id: String(z.id), teil_von: z.teil_von, seite: z.seite,
    seitenzahl: z.seitenzahl, seiten_erwartet: z.seiten_erwartet,
  }]));
  const alterKopf = gelesen.find((z) => String(z.id) === alterKopfId);
  if (!stand.has(neuesBlattId) || !alterKopf) {
    return {
      ok: false, meldung: 'Dokument zum Umhängen lesen: eine der beiden Zeilen fehlt.',
      vorher: [], zurueckgestellt: true,
    };
  }

  // Ein bestaetigter oder von Hand abgespaltener Kopf wird nicht umgehaengt,
  // und nichts kommt an ihn. `sucheAnschluss` bietet ihn gar nicht erst an; das
  // hier ist der Riegel an der Stelle, die schreibt (ADR 0218).
  if (alterKopf.vom_nutzer_geprueft || alterKopf.anschluss_grund === VON_HAND_GELOEST) {
    return {
      ok: false, meldung: 'Umhängen: der bisherige Kopf ist bestätigt oder abgespalten.',
      vorher: [], zurueckgestellt: true,
    };
  }

  const texte = await seitentexteVon(client, [...stand.keys()]);
  const { reihenfolge, seitenErwartet } = ordneUm(
    [...stand.values()].map((z) => ({ id: z.id, seite: z.seite, text: texte.get(z.id) ?? '' })),
    neuesBlattId,
  );
  const kopfId = reihenfolge[0];

  // Die bestaetigte Art steht am Kopf (ADR 0234). Wird ein anderes Blatt Kopf,
  // wandert sie mit: sie gilt dem Dokument, nicht der Datei. Beide Blaetter
  // tragen dafuer ihren Stand fuer das Wiederherstellen.
  const wandert = kopfId !== alterKopfId && alterKopf.bestaetigte_art !== null;
  if (wandert) {
    for (const [id, art, am] of [
      [alterKopfId, alterKopf.bestaetigte_art, alterKopf.art_bestaetigt_am],
      [kopfId, null, null],
    ] as const) {
      const bisher = stand.get(id);
      if (bisher) stand.set(id, { ...bisher, bestaetigte_art: art, art_bestaetigt_am: am });
    }
  }

  // Die Reihenfolge des Schreibens, ohne Kette in jedem Zwischenstand: zuerst
  // der neue Kopf, dann was bisher angehaengt war, zuletzt die bisherigen
  // Koepfe — an denen haengt dann schon nichts mehr.
  const war = (id: string) => stand.get(id) as Blattstand;
  const schreibfolge = [
    kopfId,
    ...reihenfolge.filter((id) => id !== kopfId && war(id).teil_von !== null),
    ...reihenfolge.filter((id) => id !== kopfId && war(id).teil_von === null),
  ];
  const vorher = schreibfolge.map((id) => {
    const platz = reihenfolge.indexOf(id);
    return { ...war(id), nachher: { teil_von: platz === 0 ? null : kopfId, seite: platz === 0 ? 1 : platz + 1 } };
  });

  for (const [i, id] of schreibfolge.entries()) {
    const platz = reihenfolge.indexOf(id);
    const art = !wandert ? {}
      : id === kopfId
        ? { bestaetigte_art: alterKopf.bestaetigte_art, art_bestaetigt_am: alterKopf.art_bestaetigt_am }
        : id === alterKopfId ? { bestaetigte_art: null, art_bestaetigt_am: null } : {};
    const ziel = platz === 0
      ? { teil_von: null, seite: 1, seitenzahl: reihenfolge.length, seiten_erwartet: seitenErwartet, ...art }
      : { teil_von: kopfId, seite: platz + 1, seitenzahl: null, seiten_erwartet: null, ...art };
    // Das neue Blatt traegt, woran es angeschlossen wurde — auch wenn es jetzt
    // selbst der Kopf ist.
    const gesetzt = await client.from('beleg')
      .update(id === neuesBlattId ? { ...ziel, anschluss_grund: grund } : ziel).eq('id', id);
    if (gesetzt.error) {
      const geschrieben = vorher.slice(0, i + 1);
      const zurueckgestellt = await stelleWiederHer(client, geschrieben);
      return { ok: false, meldung: `Umhängen: ${gesetzt.error.message}`, vorher: geschrieben, zurueckgestellt };
    }
  }

  return { ok: true, kopfId, seite: reihenfolge.indexOf(neuesBlattId) + 1, vorher };
}
