// Quer fotografierte Blaetter aufrichten. ADR 0490; Issue #1648, Teil C.
//
// Nach dem Lesen: aus den Kaesten der Lesung die Drehung je Seite
// (`drehungAusKaesten`, lib/beleg/ausrichtung.ts), gespeichert an
// `beleg.inhaltsdrehung` (Migration 0158), getrennt von EXIF. Die
// Blattansicht zeigt danach eine gedrehte Anzeigefassung und dreht die
// Rahmen mit (lib/server/blatt.ts). Kein Modell, nur die Kaesten (Regel 3).
//
// Der Notweg, falls die Erkennung danebenliegt: der Vermieter setzt die
// Drehung einer Seite selbst (`setzeDrehung`, `PUT /api/belege/[id]/drehung`).

import {
  alsDrehungen, drehungAusKaesten, istGrad, type Ausrichtung, type Grad, type Kastenseite,
} from '../beleg/ausrichtung.ts';
import {
  ANZEIGE_MEDIENTYP, anzeigefassung, anzeigepfad, bekommtAnzeige, brauchtAnzeige, HOECHSTENS_SEITEN, seitenzahl,
} from './anzeige.ts';
import { BUCKET, medientypAus } from './belege.ts';
import { absage, fehler, type Angemeldet } from './supabase.ts';
import type { Blattdrehung, Fehler } from '../vertrag.ts';

/** Ob zwei Drehungen je Seite dasselbe sagen; was fehlt, ist 0. */
function gleich(a: readonly number[], b: readonly number[]): boolean {
  const laenge = Math.max(a.length, b.length);
  for (let i = 0; i < laenge; i += 1) if ((a[i] ?? 0) !== (b[i] ?? 0)) return false;
  return true;
}

/**
 * Die eigene Drehung einer Datei, wie die Blattansicht sie nimmt
 * (`giltAlsAufgerichtet` und `alsAusrichtung` in blatt.ts): 1, wo die
 * Anzeigefassung aufgerichtet ist, sonst EXIF.
 */
function eigeneDrehung(pfad: string | null, exif: unknown): Ausrichtung {
  if (brauchtAnzeige(medientypAus(pfad))) return 1;
  const zahl = typeof exif === 'number' ? exif : Number(exif);
  return Number.isInteger(zahl) && zahl >= 1 && zahl <= 8 ? (zahl as Ausrichtung) : 1;
}

/** Die Drehungen je Seite aus den Seiten einer Lesung, mit der eigenen Drehung der Datei. Rein. */
export function drehungenAus(seiten: readonly Kastenseite[], pfad: string | null, exif: unknown): Grad[] {
  const eigene = eigeneDrehung(pfad, exif);
  return seiten.map((s) => drehungAusKaesten(s, eigene));
}

/**
 * Legt die gedrehten Anzeigefassungen ab, eine je Seite, mit der Drehung im
 * Namen (`anzeigepfad`). Wirft nicht: scheitert es, zeichnet die
 * Blattansicht sie beim ersten Abruf (`anzeigeSignieren` in blatt.ts).
 */
async function legeGedrehteAb(
  angemeldet: Angemeldet, belegId: string, daten: Uint8Array, medientyp: string | null, drehungen: readonly Grad[],
): Promise<boolean> {
  try {
    const fassungen = await anzeigefassung(daten, medientyp, drehungen);
    if (fassungen === null) return false;
    const abgelegt = await Promise.all(fassungen.map((seite, i) => angemeldet.client.storage.from(BUCKET)
      .upload(anzeigepfad(angemeldet.benutzerId, belegId, i + 1, drehungen[i] ?? 0), seite, {
        contentType: ANZEIGE_MEDIENTYP, upsert: true,
      })));
    return abgelegt.every((a) => !a.error);
  } catch (ausnahme) {
    console.error(`Aufrichten, Anzeigefassung ${belegId}:`, ausnahme);
    return false;
  }
}

/**
 * Legt die gedrehten Fassungen ab und schreibt erst danach die Drehung ans
 * Blatt: gibt es kein gedrehtes Bild, bleiben auch die Rahmen ungedreht
 * (Durchsicht vom 2026-11-11). Eine von Hand gesetzte Drehung ueberschreibt
 * es nicht, auch wenn sie inzwischen kam.
 */
async function legeAbUndSetze(
  angemeldet: Angemeldet, belegId: string, daten: Uint8Array, typ: string | null, drehungen: Grad[],
): Promise<boolean> {
  if (bekommtAnzeige(typ, drehungen) && !(await legeGedrehteAb(angemeldet, belegId, daten, typ, drehungen))) {
    console.error(`Aufrichten ${belegId}: keine gedrehte Fassung, die Drehung bleibt ungesetzt.`);
    return false;
  }
  const gesetzt = await angemeldet.client.from('beleg')
    .update({ inhaltsdrehung: drehungen.some((g) => g !== 0) ? drehungen : null })
    .eq('id', belegId).eq('inhaltsdrehung_von_hand', false);
  if (gesetzt.error) {
    console.error(`Aufrichten ${belegId}: ${gesetzt.error.message}`);
    return false;
  }
  return true;
}

/**
 * Nach dem Lesen eines Blattes: ist eine Seite quer fotografiert, entsteht die
 * gedrehte Anzeigefassung aus den Bytes, die das Lesen ohnehin hat, und danach
 * steht ihre Drehung am Blatt. Schreibt nur, wenn sich etwas aendert; ein
 * aufrechtes Blatt kostet eine Abfrage. Eine von Hand gesetzte Drehung bleibt
 * (`inhaltsdrehung_von_hand`, ADR 0490, Punkt 5).
 *
 * `imHintergrund`: die Fassung entsteht nach der Rueckkehr, damit das Lesen
 * nicht auf die Umwandlung wartet (eine zur Zeit, ADR 0464). Zurueck kommt
 * die Drehung, die gesetzt wird, oder null, wenn nichts zu tun ist.
 *
 * Wirft nie: das Aufrichten ist eine Hilfe beim Ansehen, und das Lesen ist
 * schon gelungen, wenn es laeuft.
 */
export async function richteAufNachDemLesen(
  angemeldet: Angemeldet,
  belegId: string,
  daten: Uint8Array,
  rohantwort: unknown,
  imHintergrund = true,
): Promise<Grad[] | null> {
  try {
    const seiten = (rohantwort as { pages?: Kastenseite[] } | null)?.pages;
    if (!Array.isArray(seiten) || seiten.length === 0) return null;
    const zeile = await angemeldet.client.from('beleg')
      .select('datei_pfad, ausrichtung, inhaltsdrehung, inhaltsdrehung_von_hand')
      .eq('id', belegId).maybeSingle();
    if (zeile.error || !zeile.data) return null;
    const z = zeile.data as {
      datei_pfad: string | null; ausrichtung: unknown; inhaltsdrehung: unknown; inhaltsdrehung_von_hand?: boolean | null;
    };
    if (z.inhaltsdrehung_von_hand === true) return null;
    const drehungen = drehungenAus(seiten, z.datei_pfad, z.ausrichtung);
    if (gleich(drehungen, alsDrehungen(z.inhaltsdrehung))) return null;
    const arbeit = legeAbUndSetze(angemeldet, belegId, daten, medientypAus(z.datei_pfad), drehungen)
      .catch((ausnahme: unknown) => { console.error(`Aufrichten ${belegId}:`, ausnahme); return false; });
    if (imHintergrund) {
      void arbeit;
      return drehungen;
    }
    return (await arbeit) ? drehungen : null;
  } catch (ausnahme) {
    console.error(`Aufrichten ${belegId}:`, ausnahme);
    return null;
  }
}

const KENNUNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Der Notweg (ADR 0490, Punkt 5): der Vermieter setzt die Drehung einer
 * Seite. Rumpf `{ seite_in_datei: 1, grad: 0 | 90 | 180 | 270 }`; `grad` ist
 * die ganze Drehung dieser Seite nach dem Inhalt, nicht ein Schritt. Die
 * Fassung entsteht vor der Antwort, damit die naechste Blattansicht sie hat;
 * entsteht sie nicht, bleibt alles, wie es war. Danach ueberschreibt das
 * Lesen die Drehung dieses Blattes nicht mehr (`inhaltsdrehung_von_hand`).
 */
export async function setzeDrehung(angemeldet: Angemeldet, belegId: string, rumpf: unknown): Promise<Blattdrehung | Fehler> {
  if (!KENNUNG.test(belegId)) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const r = rumpf && typeof rumpf === 'object' ? (rumpf as Record<string, unknown>) : {};
  const seite = r.seite_in_datei;
  if (typeof seite !== 'number' || !Number.isInteger(seite) || seite < 1 || seite > HOECHSTENS_SEITEN) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'seite_in_datei');
  }
  if (!istGrad(r.grad)) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'grad');
  const grad: Grad = r.grad;

  const { client } = angemeldet;
  const zeile = await client.from('beleg').select('id, datei_pfad, inhaltsdrehung').eq('id', belegId).maybeSingle();
  if (zeile.error) return fehler('serverfehler', `Beleg nachschlagen: ${zeile.error.message}`);
  if (!zeile.data) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  const z = zeile.data as { datei_pfad: string | null; inhaltsdrehung: unknown };
  const typ = medientypAus(z.datei_pfad);
  if (z.datei_pfad === null) return absage('nicht_lesbar', 'keine_datei', { gegenstand: 'dokument' });
  // Eine XML-Rechnung hat kein Bild zum Drehen; die Oberflaeche bietet es dort nicht an.
  if (typ === null || !(typ.startsWith('image/') || typ === 'application/pdf')) {
    return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'id');
  }

  const herunter = await client.storage.from(BUCKET).download(z.datei_pfad);
  if (herunter.error || !herunter.data) return absage('ablage_gescheitert', 'datei_nicht_zu_laden', {});
  const daten = new Uint8Array(await herunter.data.arrayBuffer());
  // Ein Bild hat eine Seite, ein PDF so viele, wie gezeichnet werden.
  const seiten = typ === 'application/pdf' ? Math.min(HOECHSTENS_SEITEN, (await seitenzahl(daten)) ?? HOECHSTENS_SEITEN) : 1;
  if (seite > seiten) return absage('rumpf_ungueltig', 'anfrage_ungeformt', {}, 'seite_in_datei');

  const drehungen = alsDrehungen(z.inhaltsdrehung);
  while (drehungen.length < seite) drehungen.push(0);
  drehungen[seite - 1] = grad;
  if (bekommtAnzeige(typ, drehungen) && !(await legeGedrehteAb(angemeldet, belegId, daten, typ, drehungen))) {
    return fehler('serverfehler', `Gedrehte Fassung von ${belegId} nicht erzeugt.`);
  }
  const gesetzt = await client.from('beleg')
    .update({ inhaltsdrehung: drehungen.some((g) => g !== 0) ? drehungen : null, inhaltsdrehung_von_hand: true })
    .eq('id', belegId).select('id');
  if (gesetzt.error) return fehler('serverfehler', `Drehung setzen: ${gesetzt.error.message}`);
  if ((gesetzt.data ?? []).length === 0) return absage('beleg_nicht_gefunden', 'gibt_es_nicht_mehr', { gegenstand: 'dokument' });
  return { ok: true, beleg_id: belegId, inhaltsdrehung: drehungen };
}
