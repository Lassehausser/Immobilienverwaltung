// „Daten herunterladen": alle Dokumente und die Stammdaten als ein ZIP
// (Issue #1348, Festlegungen vom 2026-10-24).
//
// **Was hineinkommt.**
//
// - Die Originaldateien aller Dokumente, so wie sie hochgeladen wurden, in
//   `<Objekt>/<Jahr>/`. Ohne Objekt: `Ohne Objekt/<Jahr>/`. Das Jahr ist das
//   Rechnungsdatum, sonst das Zahlungsjahr, sonst das Jahr des Hochladens.
// - Die freigegebenen Abrechnungen an die Mieter, als PDF, wie sie abgelegt
//   sind (ADR 0246), in `<Objekt>/<Jahr>/Abrechnungen an Mieter/`. Entwuerfe
//   nicht: die hat niemand freigegeben.
// - Die Stammdaten unter `Stammdaten/` als JSON, eine Datei je Tabelle, mit
//   den Spalten der Datenbank. Betraege bleiben in Cent, wie sie stehen. Hier
//   wird nichts umgerechnet und nichts zusammengezaehlt.
// - `LIESMICH.txt`: was wo liegt, und welche Dateien nicht zu holen waren.
//
// **Was nicht hineinkommt:** kein fremdes Format, kein DATEV (Festlegung vom
// 2026-10-24). Keine Lesungen und Protokolle; das sind Arbeitsdaten der
// Software, nicht Daten des Vermieters.
//
// Alles laeuft unter den Zugriffsregeln des angemeldeten Nutzers. Es gibt hier
// keinen Dienstschluessel.
//
// **Warum ein Strom.** Ein Konto kann Tausende Dokumente haben. Erst werden
// alle Zeilen gelesen -- scheitert das, kommt eine ordentliche Fehlerantwort.
// Danach geht Datei fuer Datei hinaus, und der Server haelt nie mehr als eine
// im Speicher. Ist eine Datei nicht zu holen, bricht das Archiv nicht ab: sie
// steht in `LIESMICH.txt`.

import { absage, fehler, type Angemeldet, type OhneSchema } from './supabase.ts';
import type { Fehler } from '../vertrag.ts';
import { AUSGANG } from './ausgang.ts';
import { ZipSchreiber, ZIP_HOECHSTEINTRAEGE, ZIP_HOECHSTGROESSE } from './zip.ts';

const BELEGE = 'belege';
const SEITE = 1000; // `max_rows` in supabase/config.toml

/**
 * Die Tabellen der Stammdaten, je eine Datei. Die Reihenfolge ist die, in der
 * man sie liest: vom Objekt zum Mieter, dann Geld, dann Rechnungen.
 *
 * `sortierung`: wonach seitenweise gelesen wird, damit keine Zeile zwischen
 * zwei Seiten verloren geht. Ohne Angabe `id`. Die Verbindungstabelle
 * `mietverhaeltnis_mieter` hat keine `id`, ihr Schluessel sind die beiden
 * Kennungen; mit `id` lehnte die Datenbank die Abfrage ab, und jeder
 * Download scheiterte (Lasse an #1372).
 */
export const STAMMDATEN: ReadonlyArray<{ tabelle: string; datei: string; sortierung?: readonly string[] }> = [
  { tabelle: 'objekt', datei: 'objekte.json' },
  { tabelle: 'einheit', datei: 'einheiten.json' },
  { tabelle: 'mietverhaeltnis', datei: 'mietverhaeltnisse.json' },
  { tabelle: 'mieter', datei: 'mieter.json' },
  { tabelle: 'mietverhaeltnis_mieter', datei: 'mieter-je-mietverhaeltnis.json', sortierung: ['mietverhaeltnis_id', 'mieter_id'] },
  { tabelle: 'kaltmiete_zeitraum', datei: 'miete.json' },
  { tabelle: 'vorauszahlung_zeitraum', datei: 'vorauszahlungen.json' },
  { tabelle: 'mietanpassung', datei: 'mietanpassungen.json' },
  { tabelle: 'anschaffung', datei: 'kauf.json' },
  { tabelle: 'darlehen', datei: 'darlehen.json' },
  { tabelle: 'kostenart', datei: 'kostenarten.json' },
  { tabelle: 'kostenposition', datei: 'rechnungsposten.json' },
  { tabelle: 'beleg', datei: 'dokumente.json' },
];

/** Spalten, die fuer den Vermieter nichts bedeuten oder Arbeitsstand sind. */
const WEGLASSEN = new Set(['benutzer_id', 'entwurf', 'hinweis_antworten', 'hinweis_antworten_fassung']);

type Zeile = Record<string, unknown>;

export interface Belegdatei {
  id: string;
  objekt_id: string | null;
  datei_pfad: string;
  original_dateiname: string | null;
  rechnungsdatum: string | null;
  bezahlt_im_jahr: number | null;
  erstellt_am: string;
  groesse_bytes: number | null;
}

export interface Hausname {
  id: string;
  bezeichnung: string | null;
  strasse: string | null;
  hausnummer: string | null;
}

export interface Fassungsdatei {
  id: string;
  datei_pfad: string;
  objekt_id: string | null;
  einheit: string | null;
  zeitraum_von: string;
  fassung: number | null;
  groesse_bytes: number | null;
}

/** Ein Name, den jedes Dateisystem annimmt: keine Trenner, keine Steuerzeichen. */
export function sichererName(roh: string | null | undefined, ersatz: string): string {
  const bereinigt = (roh ?? '').replace(/[\u0000-\u001f\u007f/\\:*?"<>|]/g, '_').replace(/\s+/g, ' ').trim()
    .replace(/^\.+/, '').slice(0, 120).trim();
  return bereinigt === '' ? ersatz : bereinigt;
}

function endung(pfad: string): string {
  const treffer = /\.([A-Za-z0-9]{1,5})$/.exec(pfad);
  return treffer ? treffer[1].toLowerCase() : '';
}

/** Ordnername je Haus; zwei Haeuser mit demselben Namen bekommen „(2)". */
export function hausordner(haeuser: Hausname[]): Map<string, string> {
  const ordner = new Map<string, string>();
  const vergeben = new Set<string>(['ohne objekt', 'stammdaten']);
  for (const h of haeuser) {
    const anschrift = [h.strasse, h.hausnummer].map((t) => (t ?? '').trim()).filter(Boolean).join(' ');
    const basis = sichererName(h.bezeichnung?.trim() || anschrift, 'Objekt');
    let name = basis;
    for (let n = 2; vergeben.has(name.toLowerCase()); n++) name = `${basis} (${n})`;
    vergeben.add(name.toLowerCase());
    ordner.set(h.id, name);
  }
  return ordner;
}

/** Haengt „ (2)" vor die Endung, bis der Pfad frei ist. */
function freierPfad(pfad: string, vergeben: Set<string>): string {
  const punkt = pfad.lastIndexOf('.');
  const ohne = punkt > pfad.lastIndexOf('/') ? pfad.slice(0, punkt) : pfad;
  const mit = punkt > pfad.lastIndexOf('/') ? pfad.slice(punkt) : '';
  let frei = pfad;
  for (let n = 2; vergeben.has(frei.toLowerCase()); n++) frei = `${ohne} (${n})${mit}`;
  vergeben.add(frei.toLowerCase());
  return frei;
}

/** Wo jedes Dokument im Archiv liegt. Rein, damit es ohne Datenbank zu pruefen ist. */
export function belegpfade(belege: Belegdatei[], ordner: Map<string, string>, vergeben: Set<string>): Map<string, string> {
  const pfade = new Map<string, string>();
  for (const b of belege) {
    const haus = (b.objekt_id && ordner.get(b.objekt_id)) || 'Ohne Objekt';
    const jahr = b.rechnungsdatum?.slice(0, 4) ?? (b.bezahlt_im_jahr !== null ? String(b.bezahlt_im_jahr) : b.erstellt_am.slice(0, 4));
    const ext = endung(b.datei_pfad);
    let name = sichererName(b.original_dateiname, `Dokument-${b.id.slice(0, 8)}`);
    if (ext && endung(name) !== ext) name = `${name}.${ext}`;
    pfade.set(b.id, freierPfad(`${haus}/${jahr}/${name}`, vergeben));
  }
  return pfade;
}

/** Wo jede freigegebene Abrechnung an einen Mieter im Archiv liegt. */
export function fassungspfade(fassungen: Fassungsdatei[], ordner: Map<string, string>, vergeben: Set<string>): Map<string, string> {
  const pfade = new Map<string, string>();
  for (const f of fassungen) {
    const haus = (f.objekt_id && ordner.get(f.objekt_id)) || 'Ohne Objekt';
    const jahr = f.zeitraum_von.slice(0, 4);
    const einheit = sichererName(f.einheit, 'Einheit');
    const name = `Betriebskostenabrechnung-${jahr}-${einheit}-Fassung-${f.fassung ?? 1}.pdf`;
    pfade.set(f.id, freierPfad(`${haus}/${jahr}/Abrechnungen an Mieter/${name}`, vergeben));
  }
  return pfade;
}

export function liesmich(stand: Date, fehlend: string[]): string {
  const zeilen = [
    'Ihre Daten aus der Hausverwaltung',
    `Heruntergeladen am ${stand.toLocaleString('de-DE', { timeZone: 'Europe/Berlin' })}`,
    '',
    'Je Objekt ein Ordner, darin je Jahr ein Ordner mit den Dokumenten, so wie Sie sie hochgeladen haben.',
    'Das Jahr ist das Rechnungsdatum, sonst das Jahr der Zahlung, sonst das Jahr des Hochladens.',
    'Dokumente ohne Objekt liegen unter „Ohne Objekt“.',
    'Freigegebene Abrechnungen an Ihre Mieter liegen im Jahr unter „Abrechnungen an Mieter“.',
    '',
    'Unter „Stammdaten“ liegen Ihre Angaben als JSON, eine Datei je Bereich.',
  ];
  if (fehlend.length > 0) {
    zeilen.push('', 'Diese Dateien waren beim Herunterladen nicht zu holen:', ...fehlend.map((f) => `- ${f}`));
  }
  return `${zeilen.join('\r\n')}\r\n`;
}

async function alleZeilen(
  client: OhneSchema, tabelle: string, spalten = '*', sortierung: readonly string[] = ['id'],
): Promise<Zeile[] | Fehler> {
  const zeilen: Zeile[] = [];
  for (let von = 0; ; von += SEITE) {
    let abfrage = client.from(tabelle).select(spalten);
    for (const spalte of sortierung) abfrage = abfrage.order(spalte);
    const antwort = await abfrage.range(von, von + SEITE - 1);
    if (antwort.error) return fehler('serverfehler', `${tabelle} lesen: ${antwort.error.message}`);
    const seite = (antwort.data ?? []) as unknown as Zeile[];
    zeilen.push(...seite);
    if (seite.length < SEITE) return zeilen;
  }
}

function ohneArbeitsspalten(zeilen: Zeile[]): Zeile[] {
  return zeilen.map((z) => Object.fromEntries(Object.entries(z).filter(([k]) => !WEGLASSEN.has(k))));
}

export type Export = { ok: true; strom: ReadableStream<Uint8Array>; dateiname: string };

/**
 * Liest alles und gibt den Strom des Archivs zurueck. Fehler beim Lesen der
 * Zeilen kommen als `Fehler`, bevor ein Byte hinausgeht.
 */
export async function bereiteExportVor(angemeldet: Angemeldet, jetzt = new Date()): Promise<Export | Fehler> {
  // Die Tabellen kommen aus einer Liste, nicht aus dem Typ: dieselbe Lage wie
  // in `reihe.ts` und `wiederherstellen.ts` (siehe `OhneSchema`).
  const client = angemeldet.client as unknown as OhneSchema;

  const stammdaten: Array<{ datei: string; zeilen: Zeile[] }> = [];
  for (const { tabelle, datei, sortierung } of STAMMDATEN) {
    const zeilen = await alleZeilen(client, tabelle, '*', sortierung);
    if (!Array.isArray(zeilen)) return zeilen;
    stammdaten.push({ datei, zeilen: ohneArbeitsspalten(zeilen) });
  }
  const zeilenVon = (datei: string) => stammdaten.find((s) => s.datei === datei)?.zeilen ?? [];

  const haeuser = zeilenVon('objekte.json') as unknown as Hausname[];
  const einheiten = new Map(zeilenVon('einheiten.json').map((e) => [String(e.id), e]));
  const mietverhaeltnisse = new Map(zeilenVon('mietverhaeltnisse.json').map((m) => [String(m.id), m]));
  const belege = (zeilenVon('dokumente.json') as unknown as Array<Belegdatei & { datei_pfad: string | null }>)
    .filter((b): b is Belegdatei => typeof b.datei_pfad === 'string' && b.datei_pfad !== '');

  const fassungszeilen = await alleZeilen(client, 'ausgangsfassung', 'id, datei_pfad, mietverhaeltnis_id, zeitraum_von, fassung, zustand, groesse_bytes');
  if (!Array.isArray(fassungszeilen)) return fassungszeilen;
  const fassungen: Fassungsdatei[] = fassungszeilen
    .filter((f) => f.zustand !== 'entwurf' && typeof f.datei_pfad === 'string')
    .map((f) => {
      const mv = mietverhaeltnisse.get(String(f.mietverhaeltnis_id));
      const einheit = mv ? einheiten.get(String(mv.einheit_id)) : undefined;
      return {
        id: String(f.id),
        datei_pfad: String(f.datei_pfad),
        objekt_id: einheit ? String(einheit.objekt_id) : null,
        einheit: einheit ? String(einheit.bezeichnung ?? einheit.wohnungsnummer ?? '') : null,
        zeitraum_von: String(f.zeitraum_von),
        fassung: typeof f.fassung === 'number' ? f.fassung : null,
        groesse_bytes: typeof f.groesse_bytes === 'number' ? f.groesse_bytes : null,
      };
    });

  // Die Grenze vorher, an der Summe: mitten im Strom laesst sich keine
  // Fehlerantwort mehr geben.
  const summe = [...belege, ...fassungen].reduce((s, d) => s + (d.groesse_bytes ?? 0), 0);
  const eintraege = belege.length + fassungen.length + stammdaten.length + 1;
  if (eintraege > ZIP_HOECHSTEINTRAEGE) return absage('datei_zu_gross', 'zu_viele_dateien_fuer_download', {});
  if (summe > ZIP_HOECHSTGROESSE * 0.95) return absage('datei_zu_gross', 'daten_zu_gross_fuer_download', {});

  const ordner = hausordner(haeuser);
  const vergeben = new Set<string>();
  const belegpfad = belegpfade(belege, ordner, vergeben);
  const fassungspfad = fassungspfade(fassungen, ordner, vergeben);

  const zip = new ZipSchreiber(jetzt);
  const json = (zeilen: Zeile[]) => new TextEncoder().encode(`${JSON.stringify(zeilen, null, 2)}\n`);
  const auftraege: Array<() => Promise<Uint8Array | null>> = [
    ...stammdaten.map(({ datei, zeilen }) => async () => zip.datei(`Stammdaten/${datei}`, json(zeilen))),
  ];
  const fehlend: string[] = [];
  const hole = (bucket: string, quelle: string, ziel: string) => async () => {
    const geladen = await angemeldet.client.storage.from(bucket).download(quelle);
    if (geladen.error || !geladen.data) {
      fehlend.push(ziel);
      return null;
    }
    return zip.datei(ziel, new Uint8Array(await geladen.data.arrayBuffer()));
  };
  for (const b of belege) auftraege.push(hole(BELEGE, b.datei_pfad, belegpfad.get(b.id)!));
  for (const f of fassungen) auftraege.push(hole(AUSGANG, f.datei_pfad, fassungspfad.get(f.id)!));

  let naechster = 0;
  const strom = new ReadableStream<Uint8Array>({
    async pull(steuerung) {
      while (naechster < auftraege.length) {
        const stueck = await auftraege[naechster++]();
        if (stueck) {
          steuerung.enqueue(stueck);
          return;
        }
      }
      steuerung.enqueue(zip.datei('LIESMICH.txt', new TextEncoder().encode(liesmich(jetzt, fehlend))));
      steuerung.enqueue(zip.ende());
      steuerung.close();
    },
  });

  const tag = jetzt.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  return { ok: true, strom, dateiname: `Hausverwaltung-Daten-${tag}.zip` };
}
