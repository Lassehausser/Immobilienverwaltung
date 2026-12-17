// Die Dokumente der Station "Mietvertraege", geordnet. ADR 0235, Issue #522.
//
// Die Regel steht rein in lib/vertragsordnung.ts. Hier kommt zusammen, was sie
// braucht: die Koepfe der Station, ihre juengsten Lesungen, der Bestand, und
// fuer jedes Dokument, was der Bestand schon ueber es sagt -- mit denselben
// Funktionen, mit denen der Vertragsvorschlag Haus und Wohnung findet
// (`zuordnungAusBestand`, ADR 0213, 0223, 0228) und mit denen ein Schreiben
// seinem Vertrag zugeordnet wird (`ordneSchreibenZu`, ADR 0226). So laufen
// Ordnung und Uebernahme nicht auseinander.
//
// Gebildet bei jedem Aufruf, nichts wird abgelegt (ADR 0235, Folgen). Kein
// Modell (Regel 3).

import { sucheHaus, type Hauskandidat, type Plzzeuge } from '../anschrift.ts';
import { istDokumentart } from '../beleg/feldverzeichnis.ts';
import { lesezustand } from '../beleg/lesezustand.ts';
import { vertragsfeldZustand } from '../lesezustand.ts';
import type { GepruefterMietvertrag } from '../beleg/pruefung.ts';
import type { Verankerung } from '../beleg/verankerung.ts';
import { ordneSchreibenZu, type Anpassungsziel } from '../mietanpassung.ts';
import { ordneVertraege, type Ordnungsbestand, type Ordnungsdokument } from '../vertragsordnung.ts';
import type { Fehler, Objekt, Strassenmehrheit, Vertragsordnung } from '../vertrag.ts';
import {
  angewendeteSchreiben, schreibenAusLesung, vertragszielAusLesung, zieleAusBestand,
} from './mietanpassung.ts';
import { rohfassung } from './rohfassung.ts';
import { ladeObjektbaeume } from './stammdaten.ts';
import { fehler, type Angemeldet } from './supabase.ts';
import { baueVorschlag } from './vertragsvorschlag.ts';
import { ladeNamenslage, lesungIstFremd } from './bekannte-namen.ts';
import {
  heute, mehrereHaeuserZumVertrag, mietzeitenAus, personenDesVertrags, zuordnungAusBestand,
} from './wiedererkennung.ts';

type Kopf = {
  id: string;
  geltende_art: string | null;
  objekt_id: string | null;
  vom_nutzer_geprueft: boolean;
  frueherer_vertrag: boolean;
  lesen_seit?: string | null;
  lesen_aufgegeben_am?: string | null;
};

export type Lesung = {
  vorschlag: unknown;
  roh: Record<string, unknown>;
  verankerung: Record<string, Verankerung> | null;
  fehlerfrei: boolean;
  /** Fuer den Lesezustand (Issue #904): woher die Lesung kam, ihr Fehler und wann. */
  herkunft: string;
  fehler: string | null;
  erstellt_am: string;
  /** Alle Lesungen des Kopfes in dieser Form, die juengste zuerst; `lesezustand` braucht die ganze Reihe. */
  reihe: { herkunft: string; fehler: string | null; erstellt_am: string }[];
};

/** Die juengste Lesung je Kopf, in einem Zug. Ohne Rohantwort, ausser fuer eine Zeile von vor ADR 0089. */
export async function juengsteLesungen(angemeldet: Angemeldet, koepfe: readonly string[]): Promise<Map<string, Lesung> | Fehler> {
  const raus = new Map<string, Lesung>();
  if (koepfe.length === 0) return raus;
  const { client } = angemeldet;
  const zeilen = await client.from('beleg_extraktion')
    .select('id, beleg_id, herkunft, vorschlag, gelesen, verankerung, fehler, erstellt_am')
    .in('beleg_id', [...koepfe]).order('erstellt_am', { ascending: false });
  if (zeilen.error) return fehler('serverfehler', `Lesungen nachschlagen: ${zeilen.error.message}`);
  for (const z of zeilen.data as unknown as Record<string, unknown>[]) {
    const kopf = String(z.beleg_id);
    const kurz = { herkunft: String(z.herkunft), fehler: (z.fehler as string | null) ?? null, erstellt_am: String(z.erstellt_am) };
    const schon = raus.get(kopf);
    if (schon) {
      schon.reihe.push(kurz);
      continue;
    }
    let roh = rohfassung(z.gelesen ?? null, null);
    if (Object.keys(roh).length === 0 && z.fehler === null) {
      const alt = await client.from('beleg_extraktion').select('rohantwort').eq('id', String(z.id)).maybeSingle();
      if (!alt.error && alt.data) roh = rohfassung(null, (alt.data as Record<string, unknown>).rohantwort ?? null);
    }
    raus.set(kopf, {
      vorschlag: z.vorschlag ?? null,
      roh,
      verankerung: (z.verankerung as Record<string, Verankerung> | null) ?? null,
      fehlerfrei: z.fehler === null,
      ...kurz,
      reihe: [kurz],
    });
  }
  return raus;
}

/** Wo ein Mietverhaeltnis im Bestand steht. */
function stelleDes(objekte: readonly Objekt[], mvId: string): { objekt: string; einheit: string; beleg: string | null } | null {
  for (const o of objekte) {
    for (const e of o.einheiten) {
      const mv = e.mietverhaeltnisse.find((m) => m.id === mvId);
      if (mv) return { objekt: o.id, einheit: e.id, beleg: mv.beleg_id ?? null };
    }
  }
  return null;
}

/** Das Mietverhaeltnis, das aus diesem Vertrag entstanden ist. */
function ausDemVertrag(objekte: readonly Objekt[], kopfId: string): { objekt: string; einheit: string } | null {
  for (const o of objekte) {
    for (const e of o.einheiten) {
      if (e.mietverhaeltnisse.some((m) => m.beleg_id === kopfId)) return { objekt: o.id, einheit: e.id };
    }
  }
  return null;
}

/**
 * Die Dokumente der Station "Mietvertraege", geordnet. ADR 0235.
 *
 * Einbezogen sind die Koepfe mit der geltenden Art Mietvertrag (ADR 0234) und
 * alle, die in dieser Stufe hochgeladen wurden -- darunter die
 * Mieterhoehungsschreiben, und ein Dokument, das weder das eine noch das
 * andere ist; es steht ohne Zuordnung. Das ist ein wenig mehr, als die
 * Station zeigt (`station()` in der Oberflaeche); was sie nicht zeigt,
 * uebergeht sie.
 */
export async function vertragsordnung(angemeldet: Angemeldet): Promise<Vertragsordnung | Fehler> {
  const { client } = angemeldet;
  const [koepfeAntwort, bestand] = await Promise.all([
    client.from('beleg')
      .select('id, geltende_art, objekt_id, vom_nutzer_geprueft, frueherer_vertrag, erstellt_am, lesen_seit, lesen_aufgegeben_am')
      .is('teil_von', null)
      .or('geltende_art.eq.mietvertrag,erklaerte_art.eq.mietvertrag')
      .order('erstellt_am'),
    ladeObjektbaeume(angemeldet),
  ]);
  if (koepfeAntwort.error) return fehler('serverfehler', `Verträge nachschlagen: ${koepfeAntwort.error.message}`);
  if (!bestand.ok) return bestand;
  const koepfe = koepfeAntwort.data as unknown as Kopf[];
  const objekte = bestand.objekte;

  const lesungen = await juengsteLesungen(angemeldet, koepfe.map((k) => k.id));
  if (!(lesungen instanceof Map)) return lesungen;
  // Ein Vertrag, dessen Vermieter laut Liste bekannter Namen jemand anderes
  // ist, steht im Archiv (ADR 0389, Punkt 9): erledigt, und kein Ziel fuer
  // ein Schreiben.
  const namenslage = await ladeNamenslage(angemeldet);
  const fremd = new Set(koepfe
    .filter((k) => !k.vom_nutzer_geprueft && !k.frueherer_vertrag && lesungIstFremd(lesungen.get(k.id), namenslage))
    .map((k) => k.id));

  const art = (k: Kopf): Ordnungsdokument['art'] => (
    k.geltende_art === 'mietvertrag' || k.geltende_art === 'mietanpassung' ? k.geltende_art : 'anderes'
  );
  const mitForm = (k: Kopf, form: string): Lesung | null => {
    const l = lesungen.get(k.id);
    return l && l.fehlerfrei && (l.vorschlag as { form?: unknown } | null)?.form === form ? l : null;
  };

  // Die Ziele eines Schreibens: der Bestand und die gelesenen, noch offenen
  // Vertraege der Station -- dieselben wie bei `anpassungenZumVertrag`.
  const offeneVertraege: Anpassungsziel[] = koepfe
    .filter((k) => art(k) === 'mietvertrag' && !k.vom_nutzer_geprueft && !k.frueherer_vertrag && !fremd.has(k.id))
    .map((k) => {
      const l = mitForm(k, 'mietvertrag');
      return l ? vertragszielAusLesung(k.id, l.vorschlag, l.roh) : null;
    })
    .filter((z): z is NonNullable<typeof z> => z !== null);
  const ziele: Anpassungsziel[] = [...zieleAusBestand(objekte), ...offeneVertraege];
  const schreibenIds = koepfe.filter((k) => art(k) === 'mietanpassung').map((k) => k.id);
  const angewendet = await angewendeteSchreiben(angemeldet, schreibenIds);
  if (!(angewendet instanceof Map)) return angewendet;

  const haeuser: Hauskandidat[] = objekte.map((o) => ({
    id: o.id, strasse: o.strasse, hausnummer: o.hausnummer, plz: o.plz, ort: o.ort,
  }));
  const tag = heute();
  const jetzt = Date.now();

  const dokumente: Ordnungsdokument[] = koepfe.map((k): Ordnungsdokument => {
    // Wie es um das Lesen steht, aus der juengsten Lesung des Kopfes und den
    // Vermerken am Blatt (ADR 0310, 0311). Issue #904, Notiz 4.
    const juengste = lesungen.get(k.id);
    const lesen = lesezustand(juengste?.reihe ?? [], k.lesen_seit ?? null, jetzt, k.lesen_aufgegeben_am ?? null);
    const leer: Ordnungsdokument = {
      id: k.id, art: art(k), gelesen: false, nicht_lesbar: lesen.zustand === 'aufgegeben',
      erledigt: k.vom_nutzer_geprueft || k.frueherer_vertrag || fremd.has(k.id),
      anschrift: { strasse: null, hausnummer: null, plz: null, ort: null },
      lage: null, etage: null, beginn: null, ende: null, personen: [],
      bestand_objekt: null, bestand_mehrere: false, bestand_einheit: null, bei_vertrag: null,
    };

    if (leer.art === 'mietvertrag') {
      const l = mitForm(k, 'mietvertrag');
      if (!l) return leer;
      // Die Felder wie im Vertragsvorschlag, ohne die Seiten: die Anschrift,
      // die Lage, Beginn, Ende und die Mieter kommen allein aus der Lesung.
      const gebaut = baueVorschlag(l.vorschlag as GepruefterMietvertrag, l.roh, l.verankerung ?? {});
      const felder = gebaut.felder;
      const text = (name: string) => {
        const w = felder[name]?.wert;
        return w === null || w === undefined || w === '' ? null : String(w);
      };
      const personen = personenDesVertrags(gebaut.mieter, felder);
      const fest = ausDemVertrag(objekte, k.id);
      const vorschlag = fest === null ? zuordnungAusBestand(objekte, felder, tag, personen, k.id) : null;
      // Ein frueherer Vertrag traegt sein Haus am Beleg (ADR 0213).
      const objekt = fest?.objekt ?? (k.frueherer_vertrag ? k.objekt_id : null) ?? vorschlag?.objekt?.objekt_id ?? null;
      const einheit = fest?.einheit
        ?? (vorschlag?.objekt?.objekt_id === objekt ? vorschlag?.einheit?.einheit_id ?? null : null);
      return {
        ...leer,
        gelesen: true,
        anschrift: {
          strasse: text('objekt_strasse'), hausnummer: text('objekt_hausnummer'),
          plz: text('objekt_plz'), ort: text('objekt_ort'),
        },
        lage: text('einheit_bezeichnung'),
        etage: text('einheit_etage'),
        beginn: text('beginn'),
        ende: text('ende'),
        personen,
        bestand_objekt: objekt,
        bestand_mehrere: objekt === null && mehrereHaeuserZumVertrag(objekte, felder).length > 0,
        bestand_einheit: einheit,
      };
    }

    if (leer.art === 'mietanpassung') {
      const l = mitForm(k, 'mietanpassung');
      const s = l ? schreibenAusLesung(k, l.vorschlag, l.roh) : null;
      if (!s) return leer;
      const anschrift = { strasse: s.zeichen.strasse, hausnummer: s.zeichen.hausnummer, plz: s.zeichen.plz ?? null, ort: s.zeichen.ort ?? null };
      // Angewendet steht es fest bei seinem Mietverhaeltnis; sonst dort, wo
      // es nach ADR 0226 vorbelegt ist.
      const ziel = angewendet.get(k.id) ?? ordneSchreibenZu(s.zeichen, ziele).vorbelegt;
      const mv = ziel === null ? null : stelleDes(objekte, ziel);
      const beiVertrag = mv?.beleg ?? (ziel !== null && offeneVertraege.some((v) => v.id === ziel) ? ziel : null);
      const haus = mv === null ? sucheHaus(anschrift, haeuser, { wer: 'Das Schreiben' }) : null;
      return {
        ...leer,
        gelesen: true,
        erledigt: leer.erledigt || angewendet.has(k.id),
        anschrift,
        beginn: s.stichtag,
        bestand_objekt: mv?.objekt ?? haus?.haus?.objekt_id ?? null,
        bestand_mehrere: mv === null && haus !== null && haus.haus === null && haus.mehrere.length > 0,
        bestand_einheit: mv?.einheit ?? null,
        bei_vertrag: beiVertrag,
      };
    }

    // Weder Vertrag noch Schreiben: gelesen oder nicht, es steht ohne Zuordnung.
    // Gelesen heisst hier: fertig gelesen und mit einer Art, oder als nicht in
    // Frage kommend abgelehnt. Ein abgelehntes Blatt ist gelesen und steht als
    // andere Art, nicht als ungelesen (Issue #904, Notiz 4).
    return {
      ...leer,
      gelesen: lesen.zustand === 'gelesen' && (istDokumentart(k.geltende_art) || juengste?.herkunft === 'abgelehnt'),
    };
  });

  const ordnungsbestand: Ordnungsbestand[] = objekte.map((o) => ({
    id: o.id, strasse: o.strasse, hausnummer: o.hausnummer, plz: o.plz, ort: o.ort,
    einheiten: o.einheiten.map((e) => ({
      id: e.id, bezeichnung: e.bezeichnung, etage: e.etage ?? null, mietzeiten: mietzeitenAus(e),
    })),
  }));

  return { ok: true, ...ordneVertraege(dokumente, ordnungsbestand) };
}

/**
 * Die anderen gelesenen Mietvertraege des Kontos als Zeugen fuer die
 * Postleitzahl eines Objekts (ADR 0390, Issue #911): ihre Anschrift, wie der
 * Vertragsvorschlag sie bildet, und ob ihre Postleitzahl klar gelesen ist.
 * Ohne `ohne` selbst. Laesst sich etwas nicht lesen, eine leere Liste: der
 * Vorschlag ist eine Hilfe und kein Grund, den Vertrag scheitern zu lassen.
 */
export async function plzZeugen(angemeldet: Angemeldet, ohne: string): Promise<Plzzeuge[]> {
  const koepfe = await angemeldet.client.from('beleg')
    .select('id')
    .is('teil_von', null)
    .eq('geltende_art', 'mietvertrag')
    .neq('id', ohne);
  if (koepfe.error) {
    console.error(`Verträge für die Postleitzahl lesen: ${koepfe.error.message}`);
    return [];
  }
  const ids = (koepfe.data as { id: string }[]).map((k) => String(k.id));
  const lesungen = await juengsteLesungen(angemeldet, ids);
  if (!(lesungen instanceof Map)) return [];
  const zeugen: Plzzeuge[] = [];
  for (const [id, l] of lesungen) {
    if (!l.fehlerfrei || (l.vorschlag as { form?: unknown } | null)?.form !== 'mietvertrag') continue;
    const felder = baueVorschlag(l.vorschlag as GepruefterMietvertrag, l.roh, l.verankerung ?? {}).felder;
    const text = (name: string) => {
      const w = felder[name]?.wert;
      return w === null || w === undefined || w === '' ? null : String(w);
    };
    const ausschnitt = typeof l.roh.anschrift_fundstelle === 'string' ? l.roh.anschrift_fundstelle.trim() || null : null;
    zeugen.push({
      beleg_id: id,
      anschrift: {
        strasse: text('objekt_strasse'), hausnummer: text('objekt_hausnummer'),
        plz: text('objekt_plz'), ort: text('objekt_ort'),
      },
      plz_klar: vertragsfeldZustand(felder.objekt_plz) === 'klar',
      ausschnitt,
    });
  }
  return zeugen;
}

/**
 * Der Vorschlag der Mehrheit fuer einen Vertrag, wie die Station ihn gerade
 * zeigt. Fuer den Zuordnungsabgleich bei der Uebernahme (ADR 0235,
 * Festlegung): gefragt **vor** dem Anlegen, denn danach steht das Haus im
 * Bestand, und die Mehrheit schweigt. Null: keiner, oder die Ordnung liess
 * sich nicht bilden -- die Messung ist die Nebensache.
 */
export async function mehrheitZu(angemeldet: Angemeldet, kopfId: string): Promise<Strassenmehrheit | null> {
  const ordnung = await vertragsordnung(angemeldet);
  if (!ordnung.ok) return null;
  return ordnung.mehrheit.find((m) => m.beleg_id === kopfId) ?? null;
}
