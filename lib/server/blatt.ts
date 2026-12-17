// Der Weg zum eingescannten Blatt.
//
// Warum es das gibt. Der Pruefbildschirm aus Issue #40 soll das Blatt neben den
// gelesenen Werten zeigen und auf ihm umranden, woher jede Angabe kommt. Bis
// heute gab es keinen Weg dorthin: der Bucket `belege` ist privat (Migration
// 0011), und die Belegliste nennt nur `original_dateiname`. Der Browser konnte
// die Datei nicht holen, und das war richtig so — es fehlte die Route.
//
// **Signierte URL und keine gerenderten Seiten** - fuer die Formate, die der
// Browser zeigt. Rendern hiesse, aus einem PDF Bilder zu machen, und der
// Vermieter soll **seine** Aufnahme sehen, nicht eine Nachbildung davon. Siehe
// ADR 0094. Fuer HEIC, HEIF und TIFF, die kein Browser zeigt, nennt die
// Blattansicht seit dem 2026-09-20 eine Anzeigefassung als JPEG neben dem
// Original (ADR 0138): sonst sah der Vermieter mit iPhone-Fotos gar nichts.
// Fehlt sie - Belege von vor der Entscheidung -, entsteht sie hier beim
// ersten Abruf.
//
// Die Mandantentrennung liegt doppelt: die Belegzeile wird unter den
// Zugriffsregeln des Nutzers geholt, und das Signieren laeuft ueber denselben
// Client und damit unter der Storage-Regel aus Migration 0011, die den ersten
// Pfadabschnitt gegen `auth.uid()` haelt. Ein fremdes Blatt ist von einem nicht
// vorhandenen nicht zu unterscheiden.

import {
  findeFundstellen, anzeigemasse,
  type Blockseite, type Dokumentseite, type Fundstelle,
} from '../beleg/bloecke.ts';
import { alsDrehungen, mitDrehung, type Ausrichtung, type Grad } from '../beleg/ausrichtung.ts';
import type { Lesebogen } from '../beleg/weiche.ts';
import { BESCHRIFTUNG_JE_BOGEN } from '../beleg/beschriftung.ts';
import { seitenFremderSchreiben } from '../beleg/schreiben.ts';
import { BUCKET, medientypAus } from './belege.ts';
import { ANZEIGE_MEDIENTYP, anzeigefassung, anzeigepfad, bekommtAnzeige, brauchtAnzeige } from './anzeige.ts';
import { absage, fehler, type Angemeldet, type Datenbankclient } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';

/**
 * Wie lange eine signierte URL gilt: fuenfzehn Minuten.
 *
 * Eine Abwaegung und keine gemessene Zahl. Wer die URL hat, kommt ohne
 * Anmeldung an die Datei, und zuruecknehmen laesst sie sich nicht — kurz ist
 * also besser. Zu kurz heisst, dass dem Vermieter das Bild mitten im Pruefen
 * wegbricht. Laeuft sie ab, holt die Oberflaeche die Seiten neu; der Aufruf
 * kostet nichts und ruft kein Modell.
 */
export const GUELTIG_SEKUNDEN = 900;

export type Blattseite = {
  /** Die laufende Nummer im ganzen Dokument, ab 1. */
  nummer: number;
  /** Der Beleg, aus dessen Datei diese Seite kommt. */
  beleg_id: string;
  /** Die wievielte Seite innerhalb dieser Datei, ab 1. Bei einem Foto immer 1. */
  seite_in_datei: number;
  /**
   * Die signierte URL der Datei. Null heisst: die Datei war nicht zu signieren.
   *
   * Das ist kein Abbruch. Bei einem elfblaettrigen Vertrag soll nicht die ganze
   * Ansicht ausfallen, weil ein Blatt fehlt — der Vermieter sieht dann zehn
   * Seiten und eine Luecke, und das ist mehr als nichts.
   */
  url: string | null;
  /** `image/jpeg`, `application/pdf` und so fort. Null, wenn unbekannt. */
  medientyp: string | null;
  /** Die Masse der **angezeigten** Seite, also nach dem Aufrichten. */
  breite: number | null;
  hoehe: number | null;
  /**
   * Um wie viel Grad die Seite nach ihrem Inhalt gedreht angezeigt wird
   * (ADR 0490), im Uhrzeigersinn; Bild und Rahmen sind es schon. Fuer den
   * Knopf „Drehen“: er schickt die naechste an `PUT /api/belege/[id]/drehung`.
   */
  drehung: Grad;
};

export type Blattansicht = {
  ok: true;
  /** Der Kopf des Dokuments. Auch dann, wenn nach einer Folgeseite gefragt wurde. */
  beleg_id: string;
  seiten: Blattseite[];
  /** Wann die signierten URLs ablaufen, als JJJJ-MM-TTThh:mm:ss.sssZ. */
  gueltig_bis: string;
};

export type Blattantwort = Blattansicht | Fehler;

/**
 * Ob das Blatt, das der Vermieter zu sehen bekommt, schon aufgerichtet ist.
 *
 * Es sind genau die Formate mit einer Anzeigefassung, und das ist kein
 * Zufall, sondern dieselbe Aussage von zwei Seiten: wer eine Anzeigefassung
 * bekommt, bekommt sie aufgerichtet. HEIC und HEIF richtet libheif nach den
 * Drehangaben der Datei selbst auf, TIFF richtet `sharp` nach EXIF auf
 * (`.rotate()` in lib/server/anzeige.ts, das die Angabe dabei entfernt).
 * Scheitert die Umwandlung und es bleibt beim Original, aendert das nichts:
 * ein TIFF zeigt der Browser dann gar nicht, und ein HEIC zeigt Safari
 * ebenfalls aufgerichtet.
 *
 * Fuer JPEG, PNG und WebP bleibt EXIF massgeblich: dort liegen die Bildpunkte
 * wirklich ungedreht, und der Browser dreht beim Anzeigen. Siehe ADR 0138.
 */
export function giltAlsAufgerichtet(pfad: string | null): boolean {
  return brauchtAnzeige(medientypAus(pfad));
}

/** Ein Wert aus der Datenbank wird erst dann eine Ausrichtung, wenn er eine ist. */
export function alsAusrichtung(wert: unknown): Ausrichtung {
  const zahl = typeof wert === 'number' ? wert : Number(wert);
  return Number.isInteger(zahl) && zahl >= 1 && zahl <= 8 ? (zahl as Ausrichtung) : 1;
}

type Blattzeile = {
  id: string;
  seite: number;
  /** Die eigene Drehung der Datei: EXIF, wo der Browser dreht, sonst 1. */
  ausrichtung: Ausrichtung;
  /** Je Seite der Datei die Drehung nach dem Inhalt (ADR 0490, Migration 0158); leer: keine. */
  drehungen: Grad[];
  datei_pfad: string | null;
};

/**
 * Die Blaetter eines Dokuments, in ihrer Reihenfolge.
 *
 * Der Kopf und alles, was ueber `teil_von` an ihm haengt (ADR 0088). Die
 * Abfrage laeuft unter den Zugriffsregeln des Nutzers.
 */
async function blaetterVon(
  client: Datenbankclient,
  kopfId: string,
): Promise<Blattzeile[] | null> {
  const zeilen = await client.from('beleg')
    .select('id, seite, teil_von, ausrichtung, inhaltsdrehung, datei_pfad')
    .or(`id.eq.${kopfId},teil_von.eq.${kopfId}`);
  if (zeilen.error || !zeilen.data) return null;

  return (zeilen.data as unknown as Record<string, unknown>[])
    .map((z) => {
      const datei_pfad = (z.datei_pfad as string | null) ?? null;
      return {
        id: String(z.id),
        seite: z.seite === null || z.seite === undefined ? 1 : Number(z.seite),
        // Ein Blatt mit Anzeigefassung gilt als aufgerichtet, was auch immer
        // sein EXIF sagt: es wurde beim Umwandeln aufgerichtet, und die
        // EXIF-Angabe noch einmal anzuwenden drehte ein zweites Mal. Am
        // 2026-09-20 standen die Rahmen deshalb als schmale Balken quer ueber
        // einem laengs gequetschten Blatt. Siehe giltAlsAufgerichtet.
        ausrichtung: giltAlsAufgerichtet(datei_pfad) ? 1 : alsAusrichtung(z.ausrichtung),
        drehungen: alsDrehungen(z.inhaltsdrehung),
        datei_pfad,
      };
    })
    .sort((a, b) => a.seite - b.seite);
}

/**
 * Die juengste Rohantwort je Blatt.
 *
 * Dieselbe Auswahl wie in `dokument.ts`: die vereinigte Lesung am Kopf traegt
 * `rohantwort: null`, weil sie von keinem Aufruf kommt. Ohne die Bedingung auf
 * eine vorhandene Rohantwort verloere der Kopf seine Seiten, sobald ein zweites
 * Blatt angeschlossen ist.
 */
async function rohantwortenVon(
  client: Datenbankclient,
  ids: string[],
): Promise<Map<string, unknown>> {
  const juengste = new Map<string, unknown>();
  if (ids.length === 0) return juengste;

  const roh = await client.from('beleg_extraktion')
    .select('beleg_id, rohantwort, erstellt_am')
    .in('beleg_id', ids)
    .order('erstellt_am', { ascending: true });
  if (roh.error || !roh.data) return juengste;

  for (const zeile of roh.data as unknown as { beleg_id: string; rohantwort: unknown }[]) {
    if (zeile.rohantwort !== null && zeile.rohantwort !== undefined) {
      juengste.set(zeile.beleg_id, zeile.rohantwort);
    }
  }
  return juengste;
}

export type Dokumentaufbau = {
  /** Jede gelesene Seite des Dokuments, durchnummeriert. */
  seiten: Dokumentseite[];
  /** Die Blaetter, aus denen sie kommen. Ein Blatt ist eine Datei. */
  blaetter: Blattzeile[];
};

/**
 * Wie das Dokument aus Blaettern und Seiten aufgebaut ist.
 *
 * Eine Stelle fuer beide Leser: die Blattansicht braucht die Nummerierung fuer
 * ihre Bilder, der Vertragsvorschlag fuer seine Rahmen. Liefen sie
 * auseinander, zeigte ein Rahmen auf die falsche Seite — und das faellt beim
 * Lesen des Codes nicht auf, sondern erst am Bildschirm.
 */
export async function dokumentaufbau(
  client: Datenbankclient,
  kopfId: string,
): Promise<Dokumentaufbau | null> {
  const blaetter = await blaetterVon(client, kopfId);
  if (blaetter === null || blaetter.length === 0) return null;

  const roh = await rohantwortenVon(client, blaetter.map((b) => b.id));

  const seiten: Dokumentseite[] = [];
  for (const blatt of blaetter) {
    const teile = (roh.get(blatt.id) as { pages?: Blockseite[] } | undefined)?.pages ?? [];
    // Ein Blatt, das noch nicht gelesen ist, hat keine Seite in der Antwort des
    // Anbieters. Es bekommt trotzdem eine — leer, aber an seiner Stelle in der
    // Reihenfolge. Sonst ruecken die Seiten dahinter auf, und ein Rahmen laege
    // auf dem falschen Blatt.
    for (const [i, inhalt] of (teile.length > 0 ? teile : [{}]).entries()) {
      seiten.push({
        nummer: seiten.length + 1,
        beleg_id: blatt.id,
        // Die eigene Drehung und die nach dem Inhalt (ADR 0490): die Kaesten
        // kommen damit dorthin, wo die gedrehte Anzeigefassung den Text zeigt.
        ausrichtung: mitDrehung(blatt.ausrichtung, blatt.drehungen[i] ?? 0),
        inhalt,
      });
    }
  }

  return { seiten, blaetter };
}

/**
 * Wo jedes gelesene Feld auf dem Blatt steht.
 *
 * Die Bruecke zwischen dem, was gelesen wurde, und dem, was der Vermieter
 * sieht. Das Urteil faellt sie nicht: sie liefert je Feld den Kasten seines
 * Blockes und die kleinste Wortsicherheit **in seiner Zeile** (ADR 0285; bis
 * zum 2026-10-05 im ganzen Block). Ab welchem Wert ein Feld als schwach gilt,
 * steht in `SCHWELLE_KLAR` (ADR 0037, ADR 0091).
 */
export async function fundstellen(
  client: Datenbankclient,
  kopfId: string,
  bogen: Lesebogen,
  gelesen: Record<string, unknown> | null,
): Promise<Record<string, Fundstelle>> {
  const aufbau = await dokumentaufbau(client, kopfId);
  if (aufbau === null) return {};
  // Dieselbe Wahl des Ortes wie im Vorschlag des Mietvertrags, seit dem
  // 2026-10-30 fuer jeden Fragebogen (Issue #1240): erst das Vorkommen mit der
  // Beschriftung in der Zeile, sonst das erste. Fremde Schreiben gibt es nur
  // im Mietvertrag.
  const ortswahl = {
    beschriftung: BESCHRIFTUNG_JE_BOGEN[bogen],
    fremdeSeiten: bogen === 'mietvertrag'
      ? seitenFremderSchreiben(aufbau.seiten.map((s) => ({ nummer: s.nummer, datei: s.beleg_id, text: s.inhalt.markdown ?? '' })))
      : new Set<number>(),
  };
  return findeFundstellen(bogen, gelesen, aufbau.seiten, ortswahl);
}

/**
 * Die Seiten eines Dokuments, mit einem kurzlebigen Weg zu jeder Datei.
 *
 * Ist die Kennung die einer Folgeseite, wird der Kopf genommen — das Dokument
 * ist die Einheit, an der der Vermieter prueft, nicht das einzelne Blatt
 * (ADR 0088).
 *
 * Je **Datei** wird einmal signiert und nicht je Seite: ein PDF mit elf Seiten
 * ist eine Datei, und elf Signaturen darauf waeren elf Aufrufe fuer dieselbe
 * Auskunft.
 */
export async function blattansicht(
  angemeldet: Angemeldet,
  belegId: string,
): Promise<Blattantwort> {
  const { client, benutzerId } = angemeldet;

  const zeile = await client.from('beleg')
    .select('id, teil_von').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });

  const kopfId = ((zeile.data as unknown as Record<string, unknown>).teil_von as string | null)
    ?? belegId;

  const aufbau = await dokumentaufbau(client, kopfId);
  if (aufbau === null) {
    return fehler('serverfehler', 'Die Blaetter des Dokuments waren nicht zu holen.');
  }
  // Eine Rechnung ohne Datei (ADR 0383) hat nichts zum Ansehen: keine Seite,
  // statt einer Seite ohne Adresse, die nach einer Panne aussaehe.
  if (aufbau.blaetter.every((b) => b.datei_pfad === null)) {
    return {
      ok: true, beleg_id: kopfId, seiten: [],
      gueltig_bis: new Date(Date.now() + GUELTIG_SEKUNDEN * 1000).toISOString(),
    };
  }

  // Wieviele Seiten von jedem Blatt kommen. Ein Foto bringt eine, ein PDF so
  // viele, wie der Lesedienst darin gefunden hat. Die Zahl wird hier gebraucht
  // und nicht erst unten, weil die Anzeigefassungen je Seite liegen (ADR 0187)
  // und sie zu signieren heisst, ihre Pfade zu kennen.
  const seitenzahlJeBlatt = new Map<string, number>();
  for (const s of aufbau.seiten) {
    seitenzahlJeBlatt.set(s.beleg_id, (seitenzahlJeBlatt.get(s.beleg_id) ?? 0) + 1);
  }

  // Ein Blatt ohne Pfad ist von Hand erfasst und hat nichts zum Ansehen.
  // Braucht das Format eine Anzeigefassung (ADR 0187), werden deren Seiten
  // signiert - und erzeugt, wenn sie fehlen. Sonst wird die Datei selbst
  // signiert, und alle ihre Seiten teilen sich diese eine Adresse: bei JPEG,
  // PNG und WebP ist die Datei ohnehin eine Seite.
  //
  // Alle Blaetter nebeneinander und nicht eines nach dem anderen. Im
  // Normalfall sind es Signaturen, die nichts kosten. Im Altfall - ein
  // Dokument, das vor dieser Entscheidung hochgeladen wurde - ist es je Blatt
  // eine Umwandlung von einigen Sekunden, und nacheinander liefe die Anfrage
  // ab, bevor die letzte zurueck ist: bei zehn abfotografierten Seiten eine
  // Minute. Nebeneinander ist es eine Wartezeit statt zehn, und nur beim
  // ersten Ansehen.
  const urlsJeBlatt = new Map<string, (string | null)[]>();
  const typJeBlatt = new Map<string, string | null>();
  await Promise.all(aufbau.blaetter.map(async (blatt) => {
    if (blatt.datei_pfad === null) return;
    const original = medientypAus(blatt.datei_pfad);
    // Gedreht nach dem Inhalt (ADR 0490) bekommt auch ein JPEG eine Fassung.
    const anzeige = bekommtAnzeige(original, blatt.drehungen)
      ? await anzeigeSignieren(
        client, benutzerId, blatt.id, blatt.datei_pfad,
        seitenzahlJeBlatt.get(blatt.id) ?? 1, blatt.drehungen,
      )
      : null;
    if (anzeige !== null) {
      urlsJeBlatt.set(blatt.id, anzeige);
      typJeBlatt.set(blatt.id, ANZEIGE_MEDIENTYP);
      return;
    }
    typJeBlatt.set(blatt.id, original);
    // Eine XML-Rechnung nur zum Herunterladen, nie zum Anzeigen (#1550,
    // ADR 0395, Folgen): im Browser geoeffnet, liefe ein eingebettetes Skript auf der
    // Adresse der Ablage. Mit `download` schickt die Ablage sie als Anhang.
    const signiert = await client.storage.from(BUCKET)
      .createSignedUrl(blatt.datei_pfad, GUELTIG_SEKUNDEN, original === 'application/xml' ? { download: true } : undefined);
    // Kein Abbruch bei einem einzelnen Fehlschlag: zehn von elf Seiten sind
    // mehr als keine. Die fehlende Seite traegt `url: null` und die Oberflaeche
    // sagt, dass sie nicht zu holen war.
    if (signiert.data?.signedUrl) {
      urlsJeBlatt.set(blatt.id, [signiert.data.signedUrl]);
    }
  }));

  const seitenJeBlatt = new Map<string, number>();

  const drehungJeBlatt = new Map(aufbau.blaetter.map((b) => [b.id, b.drehungen]));
  const seiten: Blattseite[] = aufbau.seiten.map((s) => {
    const inDatei = (seitenJeBlatt.get(s.beleg_id) ?? 0) + 1;
    seitenJeBlatt.set(s.beleg_id, inDatei);
    const masse = anzeigemasse(s.inhalt.dimensions, s.ausrichtung);
    // Eine Adresse je Seite, wo es Anzeigefassungen gibt. Sonst hat die Liste
    // genau einen Eintrag - die Datei selbst -, und jede Seite nennt ihn.
    const adressen = urlsJeBlatt.get(s.beleg_id) ?? [];
    return {
      nummer: s.nummer,
      beleg_id: s.beleg_id,
      seite_in_datei: inDatei,
      url: (adressen.length === 1 ? adressen[0] : adressen[inDatei - 1]) ?? null,
      medientyp: typJeBlatt.get(s.beleg_id) ?? null,
      breite: masse?.breite ?? null,
      hoehe: masse?.hoehe ?? null,
      drehung: drehungJeBlatt.get(s.beleg_id)?.[inDatei - 1] ?? 0,
    };
  });

  return {
    ok: true,
    beleg_id: kopfId,
    seiten,
    gueltig_bis: new Date(Date.now() + GUELTIG_SEKUNDEN * 1000).toISOString(),
  };
}

/**
 * Blaetter, deren Anzeigefassung gerade gescheitert ist, mit dem Zeitpunkt.
 *
 * Bis zum 2026-11-04 lud und zeichnete jedes Oeffnen ein solches Blatt von
 * vorn, und ein praepariertes PDF hielt den Server damit bei jedem Blick
 * erneut auf (#1549, ADR 0464). Jetzt wird ein Fehlschlag eine Stunde lang
 * nicht wiederholt; das Blatt zeigt in der Zeit das Original. Im Speicher des
 * Servers, wie die Anmeldegrenze: es laeuft eine Maschine (ADR 0439).
 */
const OHNE_ANZEIGE = new Map<string, number>();
const OHNE_ANZEIGE_MS = 60 * 60 * 1000;
const OHNE_ANZEIGE_HOECHSTENS = 1000;

export function anzeigeZuletztGescheitert(schluessel: string, jetzt: number = Date.now()): boolean {
  const seit = OHNE_ANZEIGE.get(schluessel);
  if (seit === undefined) return false;
  if (jetzt - seit < OHNE_ANZEIGE_MS) return true;
  OHNE_ANZEIGE.delete(schluessel);
  return false;
}

export function anzeigeGescheitert(schluessel: string, jetzt: number = Date.now()): void {
  if (OHNE_ANZEIGE.size >= OHNE_ANZEIGE_HOECHSTENS) {
    const aeltester = OHNE_ANZEIGE.keys().next().value;
    if (aeltester !== undefined) OHNE_ANZEIGE.delete(aeltester);
  }
  OHNE_ANZEIGE.set(schluessel, jetzt);
}

/**
 * Die signierten URLs der Anzeigefassungen eines Blattes, eine je Seite -
 * erzeugt sie, wenn sie fehlen (ADR 0187). Null, wenn es keine gibt und keine
 * entstehen: dann nennt die Blattansicht das Original, und die Oberflaeche
 * sagt, was los ist.
 *
 * `seitenzahl` ist, wieviele Seiten dieses Blatt im Dokument stellt. Im
 * Normalfall ist das die Seitenzahl der Datei; ist das Blatt noch nicht
 * gelesen, ist es eine. Liefert die Umwandlung mehr Seiten als verlangt,
 * kommen sie alle zurueck - der Aufrufer nimmt sich, was er braucht.
 *
 * Erst signieren, dann erzeugen: im Normalfall liegen die Fassungen seit dem
 * Anlegen, und ein Abruf kostet nichts. Nur der Altfall holt das Original,
 * wandelt es um und legt die Fassungen ab - einmal.
 *
 * Signiert wird in **einem** Aufruf fuer alle Seiten und nicht je Seite: ein
 * neunseitiger Vertrag waere sonst neun Aufrufe fuer dieselbe Auskunft.
 */
async function anzeigeSignieren(
  client: Datenbankclient,
  benutzerId: string,
  belegId: string,
  originalPfad: string,
  seitenzahl: number,
  /** Je Seite die Drehung nach dem Inhalt (ADR 0490); sie steht im Namen der Fassung. */
  drehungen: readonly Grad[] = [],
): Promise<(string | null)[] | null> {
  const ablage = client.storage.from(BUCKET);
  const pfade = (anzahl: number) => Array.from(
    { length: anzahl },
    (_, i) => anzeigepfad(benutzerId, belegId, i + 1, drehungen[i] ?? 0),
  );

  const signiere = async (anzahl: number): Promise<(string | null)[]> => {
    const antwort = await ablage.createSignedUrls(pfade(anzahl), GUELTIG_SEKUNDEN);
    if (antwort.error || !antwort.data) return Array.from({ length: anzahl }, () => null);
    return antwort.data.map((e) => e.signedUrl ?? null);
  };

  // Alle da? Dann ist nichts zu tun. Fehlt eine einzige - ein abgebrochener
  // Vorgang, ein Beleg von vor dieser Entscheidung -, wird das ganze Blatt neu
  // gezeichnet: die Datei muss dafuer ohnehin geholt werden, und eine einzelne
  // Seite daraus zu zeichnen kostet dasselbe wie alle.
  const vorhanden = await signiere(seitenzahl);
  if (vorhanden.every((u) => u !== null)) return vorhanden;

  const schluessel = `${belegId}:${originalPfad}:${drehungen.join(',')}`;
  if (anzeigeZuletztGescheitert(schluessel)) return null;
  const herunter = await ablage.download(originalPfad);
  if (herunter.error || !herunter.data) return null;
  const daten = new Uint8Array(await herunter.data.arrayBuffer());
  const fassungen = await anzeigefassung(daten, medientypAus(originalPfad), drehungen);
  if (fassungen === null || fassungen.length === 0) {
    anzeigeGescheitert(schluessel);
    return null;
  }

  const abgelegt = await Promise.all(fassungen.map((seite, i) => ablage.upload(
    anzeigepfad(benutzerId, belegId, i + 1, drehungen[i] ?? 0),
    seite,
    { contentType: ANZEIGE_MEDIENTYP, upsert: true },
  )));
  if (abgelegt.some((a) => a.error)) return null;

  return await signiere(fassungen.length);
}
