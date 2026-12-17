// Dieselbe Datei zweimal, Issue #436: der Weg von den Zeilen `beleg` zum
// Hinweis `dieselbe_datei`. Die Regel steht rein in lib/doppelerfassung.ts
// (`fruehereDateien`), die Namen der Objekte in lib/anschrift.ts (`hausnamen`).
//
// Zwei Leser: die Liste der Belege, die den ganzen Bestand ohnehin hat
// (`dieselbeDateiAus`), und die einzelnen Stellen, an denen ein Dokument
// angenommen oder geprueft wird -- das Hochladen, der Vertragsvorschlag, der
// Vorschlag zur alten Abrechnung (`dieselbeDateiZu`).
//
// **Der Hinweis darf nichts gefaehrden**, wie in ADR 0130, Sechstens: faellt
// eine Abfrage aus, kommt null zurueck und der Grund auf die Serverkonsole.

import { hausnamen } from '../anschrift.ts';
import { fruehereDateien, type Dateibefund, type Dateikennzeichen } from '../doppelerfassung.ts';
import type { DieselbeDatei, DieselbeDateiExemplar } from '../vertrag.ts';
import type { Datenbankclient } from './supabase.ts';

/** Die Spalten, die die Probe braucht. */
export const DATEISPALTEN = 'id, teil_von, objekt_id, datei_sha256, erstellt_am, vom_nutzer_geprueft, '
  + 'automatisch_uebernommen_am, original_dateiname';

/**
 * Eine Zeile `beleg` fuer die Probe. Uebernommen heisst: bestaetigt, oder ohne
 * Pruefbildschirm uebernommen (ADR 0206) -- beides zaehlt nur am Kopf.
 * Bestaetigt heisst: vom Vermieter (ADR 0365).
 */
export function alsDateikennzeichen(b: Record<string, unknown>): Dateikennzeichen {
  return {
    id: String(b.id),
    teilVon: (b.teil_von as string | null) ?? null,
    sha256: (b.datei_sha256 as string | null) ?? null,
    erstelltAm: String(b.erstellt_am),
    objektId: (b.objekt_id as string | null) ?? null,
    uebernommen: b.vom_nutzer_geprueft === true
      || (b.automatisch_uebernommen_am !== null && b.automatisch_uebernommen_am !== undefined),
    bestaetigt: b.vom_nutzer_geprueft === true,
  };
}

/**
 * Der Hinweis aus einem Befund.
 *
 * `zeilen` findet den Kopf des anderen Dokuments (sein Objekt) und den
 * Dateinamen der Zeile; `dokumentnamen` den Namen des anderen Dokuments, wo
 * er bekannt ist; `objektnamen` den des Objekts.
 */
export function dieselbeDateiAus(
  befund: Dateibefund,
  zeilen: ReadonlyMap<string, Record<string, unknown>>,
  dokumentnamen: ReadonlyMap<string, string>,
  objektnamen: ReadonlyMap<string, string>,
): DieselbeDatei {
  const exemplar = (zeile: Dateikennzeichen): DieselbeDateiExemplar => {
    const dort = zeile.teilVon ?? zeile.id;
    const kopf = zeilen.get(dort);
    const objekt = kopf ? ((kopf.objekt_id as string | null) ?? null) : zeile.objektId;
    return {
      beleg_id: dort,
      name: dokumentnamen.get(dort) ?? null,
      original_dateiname: (zeilen.get(zeile.id)?.original_dateiname as string | null) ?? null,
      hochgeladen_am: zeile.erstelltAm,
      objekt_id: objekt,
      objekt_name: objekt === null ? null : objektnamen.get(objekt) ?? null,
    };
  };
  return {
    grund: befund.grund,
    ...exemplar(befund.zeile),
    erstes_exemplar: befund.erstes,
    // Ob der Ein-Klick-Knopf bleibt, entscheidet dieselbe Regel wie die
    // Uebernahme ohne Klick (`sperrt` unten, ADR 0365, Punkt 4).
    frei: befund.frei,
    andere: befund.andere.map(exemplar),
  };
}

/** Die Namen aller Objekte, wie die Dokumentnamen sie fuehren. */
export async function ladeObjektnamen(client: Datenbankclient): Promise<Map<string, string> | null> {
  const haeuser = await client.from('objekt').select('id, strasse, hausnummer, plz, anschrift_nr');
  if (haeuser.error) {
    console.error(`Objektnamen lesen: ${haeuser.error.message}`);
    return null;
  }
  return hausnamen(haeuser.data.map((h) => ({
    id: String(h.id),
    strasse: String(h.strasse ?? ''),
    hausnummer: String(h.hausnummer ?? ''),
    plz: String(h.plz ?? ''),
    anschrift_nr: h.anschrift_nr,
  })));
}

/**
 * Der Hinweis zu einem einzelnen Dokument, ueber seinen Kopf.
 *
 * Gefragt wird nur nach den Zeilen mit denselben Fingerabdruecken wie die
 * Seiten dieses Dokuments, und nach den Koepfen jener Zeilen: Objekt und Haken
 * eines Dokuments stehen an seinem Kopf. Die Zugriffsregel haelt alles im
 * Konto. `name` bleibt null -- der Name haengt am ganzen Stapel (ADR 0113),
 * und die Liste traegt ihn.
 */
export async function dieselbeDateiZu(client: Datenbankclient, kopfId: string): Promise<DieselbeDatei | null> {
  return (await dateilageZu(client, kopfId)).hinweis;
}

/**
 * Wie es um die Datei eines Dokuments steht: der Hinweis, und ob er eine
 * Uebernahme ohne Klick sperrt (ADR 0365, Punkt 4). Frei ist nur das zuerst
 * hochgeladene Exemplar im selben Objekt, und nur, solange kein anderes
 * Exemplar bestaetigt oder uebernommen ist. Faellt die Probe aus, gibt es
 * keinen Hinweis und keine Sperre, wie bei `dieselbeDateiZu` (ADR 0130,
 * Sechstens).
 *
 * Dazu die Koepfe aller anderen Dokumente mit derselben Datei: deren
 * Doppelverdacht ist schon dieser Hinweis und zaehlt nicht noch einmal
 * (ADR 0365, Punkt 4).
 */
export async function dateilageZu(
  client: Datenbankclient,
  kopfId: string,
): Promise<{ hinweis: DieselbeDatei | null; sperrt: boolean; gleicheKoepfe: Set<string> }> {
  const nichts = { hinweis: null, sperrt: false, gleicheKoepfe: new Set<string>() };
  const [kopf, seiten] = await Promise.all([
    client.from('beleg').select(DATEISPALTEN).eq('id', kopfId),
    client.from('beleg').select(DATEISPALTEN).eq('teil_von', kopfId),
  ]);
  if (kopf.error || seiten.error) {
    console.error(`Dieselbe Datei, Dokument lesen: ${(kopf.error ?? seiten.error)!.message}`);
    return nichts;
  }
  const eigene = [...kopf.data, ...seiten.data] as unknown as Record<string, unknown>[];
  const abdruecke = [...new Set(eigene.map((z) => z.datei_sha256).filter((a): a is string => typeof a === 'string'))];
  if (abdruecke.length === 0) return nichts;

  const gleiche = await client.from('beleg').select(DATEISPALTEN).in('datei_sha256', abdruecke);
  if (gleiche.error) {
    console.error(`Dieselbe Datei suchen: ${gleiche.error.message}`);
    return nichts;
  }
  const zeilen = new Map<string, Record<string, unknown>>();
  for (const z of [...eigene, ...(gleiche.data as unknown as Record<string, unknown>[])]) zeilen.set(String(z.id), z);

  // Die Koepfe der gefundenen Folgeseiten: dort stehen Objekt und Haken.
  const fehlend = [...new Set([...zeilen.values()]
    .map((z) => (z.teil_von as string | null) ?? null)
    .filter((k): k is string => k !== null && !zeilen.has(k)))];
  if (fehlend.length > 0) {
    const koepfe = await client.from('beleg').select(DATEISPALTEN).in('id', fehlend);
    if (koepfe.error) {
      console.error(`Dieselbe Datei, Koepfe lesen: ${koepfe.error.message}`);
      return nichts;
    }
    for (const z of koepfe.data as unknown as Record<string, unknown>[]) zeilen.set(String(z.id), z);
  }

  const gleicheKoepfe = new Set([...zeilen.values()]
    .filter((z) => typeof z.datei_sha256 === 'string' && abdruecke.includes(z.datei_sha256))
    .map((z) => (z.teil_von as string | null) ?? String(z.id))
    .filter((k) => k !== kopfId));
  const befund = fruehereDateien([...zeilen.values()].map(alsDateikennzeichen)).get(kopfId);
  if (!befund) return { ...nichts, gleicheKoepfe };
  const objektnamen = await ladeObjektnamen(client) ?? new Map<string, string>();
  return {
    hinweis: dieselbeDateiAus(befund, zeilen, new Map(), objektnamen),
    sperrt: !befund.frei,
    gleicheKoepfe,
  };
}
