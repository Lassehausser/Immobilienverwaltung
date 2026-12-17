// Das Archiv am Server: die Einstufung aller Schreiben, das "Fertig" der
// Vertragspruefung und das Zurueckholen. ADR 0227.
//
// Geprueft wird ohne Datenbank: was aus Bestand, Schreiben und Seiten geladen
// wird, kommt aus Nachbauten, und die Tabelle `beleg` ist ein kleiner Nachbau
// fuer die Abfrage der Koepfe. Geprueft wird der Anschluss: einmal Bestand je
// Anfrage, die Seiten nur fuer das, was ins Archiv kaeme, was der Vermieter
// selbst archiviert hat, die als frueher markierten Vertraege, dass das
// "Fertig" nichts schreibt (Durchsicht vom 2026-09-30), und was das
// Zurueckholen in jedem der drei Faelle setzt (Punkt 10). Gegen eine echte
// Datenbank laeuft derselbe Weg in tests/uebernahme.test.ts, in der CI.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const nachbau = vi.hoisted(() => ({
  objekte: [] as unknown[],
  vertraege: [] as unknown[],
  fruehere: [] as unknown[],
  schreiben: [] as unknown[],
  angewendet: new Map<string, string>(),
  /** Schreiben, aus denen irgendeine Anpassung wurde, auch eine zurueckgenommene. */
  mitAnpassung: new Set<string>(),
  /** Die Anschrift im Profil; `scheitert` heisst, das Profil ist nicht zu lesen. */
  profil: null as null | 'scheitert' | { strasse: string; hausnummer: string; plz: string; ort: string },
  /** Je Kopf der Text seiner Seiten; fehlt er, fehlen die Seiten. */
  seiten: new Map<string, string[]>(),
  aufrufe: { bestand: 0, seiten: [] as string[] },
  bestandScheitert: false,
}));

vi.mock('@/lib/server/stammdaten', () => ({
  ladeObjektbaeume: async () => {
    nachbau.aufrufe.bestand += 1;
    return nachbau.bestandScheitert
      ? { ok: false, code: 'serverfehler', meldung: 'Nachbau: Bestand nicht erreichbar' }
      : { ok: true, objekte: nachbau.objekte };
  },
}));
vi.mock('@/lib/server/blatt', () => ({
  dokumentaufbau: async (_client: unknown, kopfId: string) => {
    nachbau.aufrufe.seiten.push(kopfId);
    const texte = nachbau.seiten.get(kopfId);
    return texte === undefined ? null : {
      blaetter: [],
      seiten: texte.map((text, i) => ({ nummer: i + 1, beleg_id: kopfId, inhalt: { markdown: text } })),
    };
  },
}));
vi.mock('@/lib/server/profil', () => ({
  ladeProfil: async () => (nachbau.profil === 'scheitert'
    ? { ok: false, code: 'serverfehler', meldung: 'Nachbau: Profil nicht erreichbar' }
    : { ok: true, profil: nachbau.profil === null ? null : { rechnungsadresse: nachbau.profil } }),
}));
vi.mock('@/lib/server/mietanpassung', async (original) => ({
  ...(await original<typeof import('@/lib/server/mietanpassung')>()),
  ladeSchreiben: async (_a: unknown, nur: readonly string[] | null) => (nachbau.schreiben as { beleg_id: string }[])
    .filter((s) => nur === null || nur.includes(s.beleg_id)),
  offeneVertraege: async () => nachbau.vertraege,
  fruehereVertraege: async () => nachbau.fruehere,
  angewendeteSchreiben: async (_a: unknown, koepfe: readonly string[]) => new Map(
    [...nachbau.angewendet].filter(([id]) => koepfe.includes(id)),
  ),
  schreibenMitAnpassung: async (_a: unknown, koepfe: readonly string[]) => new Set(
    [...nachbau.mitAnpassung, ...nachbau.angewendet.keys()].filter((id) => koepfe.includes(id)),
  ),
}));

import { AUSZUG_WIEDER_ANGEBEN, holeZurueck, ladeEinstufungen, ordneSchreibenEin } from '@/lib/server/archiv';
import { fruehererVertragAusLesung, schreibenAusLesung } from '@/lib/server/mietanpassung';
import type { Angemeldet } from '@/lib/server/supabase';
import type { Archiveinstufung } from '@/lib/vertrag';

// --- Bausteine ---------------------------------------------------------------------

const ANSCHRIFT = { objekt_strasse: 'Grünleswiesen', objekt_hausnummer: '21' };

function schreiben(
  id: string, roh: Record<string, unknown>, objektId: string | null = null,
  kopf: { geprueft?: boolean; zurueckgeholt?: boolean } = {},
) {
  const s = schreibenAusLesung({
    id, objekt_id: objektId, vom_nutzer_geprueft: kopf.geprueft ?? false,
    zurueckgeholt_am: kopf.zurueckgeholt ? '2026-09-30T12:00:00Z' : null,
  }, { form: 'mietanpassung' }, {
    dokumentart: 'mietanpassung', anlass: 'mieterhoehung', ...ANSCHRIFT, ...roh,
  });
  if (!s) throw new Error(id);
  return s;
}
const an = (vorname: string, nachname: string) => [{ vorname, nachname, fundstelle: null }];

const HAUS = {
  id: 'haus', strasse: 'Grünleswiesen', hausnummer: '21', bezeichnung: 'Grünleswiesen 21',
  einheiten: [{
    id: 'e-eg', objekt_id: 'haus', bezeichnung: 'EG',
    mietverhaeltnisse: [{
      id: 'mv-eg', einheit_id: 'e-eg', beginn: '1982-10-01', ende: null, beleg_id: null,
      hauptmieter: { vorname: 'Clara', nachname: 'Muster' }, mieter: [{ vorname: 'Clara', nachname: 'Muster' }],
      kaltmieten: [{ gueltig_ab: '2019-07-01', gueltig_bis: null, betrag_cent: 70_000 }],
      vorauszahlungen: [], personenzahlen: [],
    }],
  }],
};

/** Die Aenderung am Mietverhaeltnis des EG: faellt hinein und aendert etwas. */
const AUFGABE = schreiben('aufgabe', { mieter: an('Clara', 'Muster'), schreiben_datum: '2026-03-01', gilt_ab: '2026-06-01', kaltmiete_neu: '740,00' });
/** Die Vormieterin: zu ihr wurde kein Mietverhaeltnis gefunden. */
const VORMIETERIN = schreiben('vormieterin', { mieter: an('Hanna', 'Vorher'), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00' });
/**
 * Eine Anschrift, die nach ADR 0228 zu keinem Objekt gehoert: im Archiv, wenn
 * keine Gegenprobe anschlaegt.
 */
const FREMD = schreiben('fremd', {
  mieter: an('Otto', 'Fremd'), objekt_strasse: 'Birkenallee', objekt_hausnummer: '9',
  schreiben_datum: '2026-03-01', gilt_ab: '2026-06-01', kaltmiete_neu: '900,00',
});
/** Dieselbe Erhoehung wie die Stufe am 01.07.2019, ein zweites Mal hochgeladen: schon erfasst. */
const KOPIE = schreiben('kopie', { mieter: an('Clara', 'Muster'), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00' });
/** Ein Schreiben der Vormieterin aus der Zeit ihres Vertrags, der als frueherer abgelegt ist. */
const AUS_DEM_FRUEHEREN = schreiben('aus-dem-frueheren', {
  mieter: an('Hanna', 'Vorher'), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '640,00',
});
const FRUEHERER = fruehererVertragAusLesung(
  { id: 'v-vorher', objekt_id: 'haus', geltende_art: 'mietvertrag' },
  { form: 'mietvertrag', mietbeginn: '2001-05-01', mietende: '2012-12-31' },
  { ...ANSCHRIFT, objekt_plz: '70619', objekt_ort: 'Stuttgart', mieter: [{ vorname: 'Hanna', nachname: 'Vorher' }] },
);

type Zeile = {
  id: string; objekt_id: string | null; geltende_art: string; teil_von: string | null; vom_nutzer_geprueft: boolean;
  frueherer_vertrag: boolean; zurueckgeholt_am: string | null;
};

/** Die Tabelle `beleg`, so weit Einstufung und "Fertig" sie brauchen. Jeder Schreibvorgang wird mitgeschrieben. */
class Belegtabelle {
  zeilen: Zeile[] = [];
  geschrieben: unknown[] = [];

  als(): Angemeldet {
    const client = {
      from: () => {
        const filter: ((z: Zeile) => boolean)[] = [];
        let aenderung: unknown = null;
        const kette = {
          select: () => kette,
          update: (z: unknown) => { aenderung = z; return kette; },
          eq: (s: string, w: unknown) => { filter.push((z) => (z as Record<string, unknown>)[s] === w); return kette; },
          is: (s: string, w: unknown) => { filter.push((z) => ((z as Record<string, unknown>)[s] ?? null) === w); return kette; },
          in: (s: string, ws: unknown[]) => { filter.push((z) => ws.includes((z as Record<string, unknown>)[s])); return kette; },
          maybeSingle: () => {
            const treffer = this.zeilen.filter((z) => filter.every((f) => f(z)));
            return Promise.resolve({ data: treffer[0] ? { ...treffer[0] } : null, error: null });
          },
          then: (ok: (a: unknown) => unknown) => {
            const treffer = this.zeilen.filter((z) => filter.every((f) => f(z)));
            if (aenderung !== null) {
              this.geschrieben.push(aenderung);
              for (const z of treffer) Object.assign(z, aenderung);
              return Promise.resolve({ data: treffer.map((z) => ({ id: z.id })), error: null }).then(ok);
            }
            return Promise.resolve({ data: treffer.map((z) => ({ ...z })), error: null }).then(ok);
          },
        };
        return kette;
      },
    };
    return { client, benutzerId: 'nutzer', email: 'nachbau@example.invalid', token: 't' } as unknown as Angemeldet;
  }
}

const zeile = (id: string, teile: Partial<Zeile> = {}): Zeile => ({
  id, objekt_id: null, geltende_art: 'mietanpassung', teil_von: null, vom_nutzer_geprueft: false,
  frueherer_vertrag: false, zurueckgeholt_am: null, ...teile,
});

let tabelle: Belegtabelle;

beforeEach(() => {
  nachbau.objekte = [HAUS];
  nachbau.vertraege = [];
  nachbau.fruehere = [FRUEHERER];
  nachbau.schreiben = [AUFGABE, VORMIETERIN, FREMD, KOPIE];
  nachbau.angewendet = new Map();
  nachbau.mitAnpassung = new Set();
  nachbau.profil = { strasse: 'Vermieterweg', hausnummer: '1', plz: '70173', ort: 'Stuttgart' };
  nachbau.seiten = new Map([
    ['kopie', ['Sehr geehrte Frau Muster, ...']], ['aus-dem-frueheren', ['Sehr geehrte Frau Vorher, ...']],
    ['fremd', ['Sehr geehrter Herr Fremd, ...']],
  ]);
  nachbau.aufrufe = { bestand: 0, seiten: [] };
  nachbau.bestandScheitert = false;
  tabelle = new Belegtabelle();
  tabelle.zeilen = [zeile('aufgabe'), zeile('vormieterin'), zeile('fremd'), zeile('kopie'), zeile('vertrag', { geltende_art: 'mietvertrag' })];
});

async function einstufungen(): Promise<Record<string, Archiveinstufung>> {
  const e = await ladeEinstufungen(tabelle.als());
  if (!e.ok) throw new Error(e.meldung);
  return Object.fromEntries(e.einstufungen.map((x) => [x.beleg_id, x]));
}

// --- Die Einstufung ------------------------------------------------------------------

describe('Die Einstufung aller Schreiben', () => {
  it('stuft jedes ungepruefte Schreiben ein, mit einmal Bestand, und laesst andere Belege aus', async () => {
    const je = await einstufungen();
    expect(je.aufgabe).toMatchObject({ archiv: false, grund: 'aendert_miete', objekt_id: 'haus', mietverhaeltnis_id: 'mv-eg' });
    expect(je.vormieterin).toMatchObject({
      archiv: false, grund: 'kein_mietverhaeltnis', objekt_id: 'haus', satz: 'Zu diesem Schreiben wurde kein Mietverhältnis gefunden.',
    });
    expect(je.fremd).toMatchObject({ archiv: true, grund: 'fremde_anschrift', eingeordnet_von: 'software', objekt_id: null });
    expect(je.kopie).toMatchObject({ archiv: true, grund: 'schon_erfasst', eingeordnet_von: 'software' });
    expect(je.vertrag).toBeUndefined();
    expect(nachbau.aufrufe.bestand).toBe(1);
    // Die Seiten nur fuer, was ins Archiv kaeme.
    expect(nachbau.aufrufe.seiten.sort()).toEqual(['fremd', 'kopie']);
  });

  /* ADR 0227, Punkte 6 und 7, Festlegung 21: am Dokument im Archiv stehen
     Dokumentgruppe, gelesene Anschrift, Empfaenger und Datum, der Satz, wer es
     eingeordnet hat -- und keine Zuordnung zu Mieter oder Mietverhaeltnis. */
  it('traegt im Archiv das Gelesene und keine Zuordnung', async () => {
    const kopie = (await einstufungen()).kopie;
    expect(kopie).toEqual({
      beleg_id: 'kopie', archiv: true, grund: 'schon_erfasst', eingeordnet_von: 'software',
      grund_text: 'Miete ist schon so erfasst', satz: 'Die Miete ist ab dem 01.07.2019 schon so erfasst.',
      archivsatz: 'Von der Software eingeordnet, nicht von Ihnen geprüft: Miete ist schon so erfasst.',
      dokumentgruppe: 'mietschreiben', objekt_id: null,
      anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz: null, ort: null },
      empfaenger: ['Clara Muster'], datum: '2019-03-26',
    });
    expect(kopie).not.toHaveProperty('mietverhaeltnis_id');
    expect(kopie).not.toHaveProperty('vertrag_id');
  });

  it('laesst am Dokument im Archiv ein Objekt stehen, das schon am Beleg stand', async () => {
    tabelle.zeilen[3].objekt_id = 'haus';
    nachbau.schreiben = [schreiben('kopie', {
      mieter: an('Clara', 'Muster'), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00',
    }, 'haus')];
    expect((await einstufungen()).kopie).toMatchObject({ archiv: true, objekt_id: 'haus' });
  });

  it('nennt, was der Vermieter selbst archiviert hat, und laesst aus, woraus eine Anpassung wurde', async () => {
    tabelle.zeilen.push(zeile('archiviert', { vom_nutzer_geprueft: true, objekt_id: 'haus' }));
    tabelle.zeilen.push(zeile('angewendet', { vom_nutzer_geprueft: true, objekt_id: 'haus' }));
    tabelle.zeilen.push(zeile('zurueckgenommen', { vom_nutzer_geprueft: true, objekt_id: 'haus' }));
    nachbau.angewendet = new Map([['angewendet', 'mv-eg']]);
    nachbau.mitAnpassung = new Set(['zurueckgenommen']);
    nachbau.schreiben = [...nachbau.schreiben, schreiben('archiviert', {
      mieter: an('Hanna', 'Vorher'), schreiben_datum: '2009-09-02', gilt_ab: '2010-01-01', kaltmiete_neu: '640,00',
    }, 'haus', { geprueft: true })];
    const je = await einstufungen();
    expect(je.archiviert).toEqual({
      beleg_id: 'archiviert', archiv: true, grund: 'von_ihnen_archiviert', eingeordnet_von: 'vermieter',
      grund_text: 'von Ihnen archiviert', satz: 'Als erledigt vermerkt, ohne dass eine Mietanpassung daraus entstanden ist.',
      archivsatz: 'Von Ihnen archiviert.', dokumentgruppe: 'mietschreiben', objekt_id: 'haus',
      anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz: null, ort: null },
      empfaenger: ['Hanna Vorher'], datum: '2009-09-02',
    });
    expect(je.angewendet).toBeUndefined();
    expect(je.zurueckgenommen).toBeUndefined();
  });

  /* ADR 0227, Punkt 8: ein Archiv fuer alles ohne Wirkung, die frueheren
     Vertraege darin unter Mietvertrag, mit einem Schluessel, der nicht der
     Grund `frueherer_vertrag` eines Schreibens ist. */
  it('fuehrt jeden als frueher markierten Vertrag im Archiv, unter Mietvertrag', async () => {
    const ohneLesung = fruehererVertragAusLesung({ id: 'v-ungelesen', objekt_id: null, geltende_art: 'mietvertrag' }, null, {});
    nachbau.fruehere = [FRUEHERER, ohneLesung];
    const je = await einstufungen();
    expect(je['v-vorher']).toEqual({
      beleg_id: 'v-vorher', archiv: true, grund: 'von_ihnen_als_frueherer_vertrag', eingeordnet_von: 'vermieter',
      grund_text: 'von Ihnen als früherer Vertrag markiert',
      satz: 'Der Vertrag begann am 01.05.2001 und ist nicht übernommen.',
      archivsatz: 'Von Ihnen als früherer Vertrag markiert und nicht übernommen.',
      dokumentgruppe: 'mietvertrag', objekt_id: 'haus',
      anschrift: { strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', ort: 'Stuttgart' },
      empfaenger: ['Hanna Vorher'], datum: '2001-05-01',
    });
    expect(je['v-ungelesen']).toMatchObject({
      archiv: true, grund: 'von_ihnen_als_frueherer_vertrag', dokumentgruppe: 'mietvertrag', empfaenger: [], datum: null,
    });
  });

  it('ordnet ein Schreiben aus der Zeit eines frueheren Vertrags ein, ohne den Vertrag zu nennen', async () => {
    nachbau.schreiben = [AUS_DEM_FRUEHEREN];
    tabelle.zeilen = [zeile('aus-dem-frueheren')];
    const je = await einstufungen();
    expect(je['aus-dem-frueheren']).toMatchObject({ archiv: true, grund: 'frueherer_vertrag', objekt_id: null });
    expect(je['aus-dem-frueheren']).not.toHaveProperty('vertrag_id');
    nachbau.fruehere = [];
    expect((await einstufungen())['aus-dem-frueheren']).toMatchObject({ archiv: false, grund: 'kein_mietverhaeltnis' });
  });

  it('haelt ein Schreiben aus dem Archiv, wenn in seiner Datei ein zweites beginnt oder die Seiten keinen Text tragen', async () => {
    nachbau.seiten.set('kopie', [
      'Sehr geehrte Frau Muster,\nab dem 01.07.2019 beträgt die Miete ...\nMit freundlichen Grüßen',
      'Stuttgart, 28.10.2025\n\nSehr geehrte Frau Muster,\nwir bestätigen Ihnen ...',
    ]);
    expect((await einstufungen()).kopie).toMatchObject({ archiv: false, grund: 'zweites_schreiben' });
    nachbau.seiten.set('kopie', ['', '  ']);
    expect((await einstufungen()).kopie?.satz).toContain('ließ sich nicht erkennen');
    nachbau.seiten.delete('kopie');
    expect((await einstufungen()).kopie).toMatchObject({ archiv: false, grund: 'zweites_schreiben' });
  });

  it('nennt ein Schreiben ohne Lesung als Mietanpassung eine Aufgabe', async () => {
    nachbau.schreiben = [AUFGABE, FREMD];
    expect((await einstufungen()).vormieterin).toMatchObject({ archiv: false, grund: 'keine_anpassung' });
  });

  it('vergibt die fremde Anschrift nicht, wenn das Profil nicht zu lesen ist', async () => {
    nachbau.profil = 'scheitert';
    expect((await einstufungen()).fremd).toMatchObject({ archiv: false, grund: 'nicht_zuzuordnen', objekt_id: null });
  });

  it('sagt ab, wenn der Bestand nicht zu laden ist', async () => {
    nachbau.bestandScheitert = true;
    const e = await ladeEinstufungen(tabelle.als());
    expect(e.ok).toBe(false);
  });
});

// --- Das "Fertig" -------------------------------------------------------------------------

describe('Das Fertig der Vertragspruefung', () => {
  it('antwortet mit eingeordnet und offen und schreibt nichts', async () => {
    const e = await ordneSchreibenEin(tabelle.als());
    if (!e.ok) throw new Error(e.meldung);
    expect(e.eingeordnet.map((x) => [x.beleg_id, x.grund, x.eingeordnet_von]).sort()).toEqual([
      ['fremd', 'fremde_anschrift', 'software'], ['kopie', 'schon_erfasst', 'software'],
    ]);
    expect(e.offen.map((x) => [x.beleg_id, x.grund, x.objekt_id])).toEqual([
      ['aufgabe', 'aendert_miete', 'haus'], ['vormieterin', 'kein_mietverhaeltnis', 'haus'],
    ]);
    expect(Object.keys(e).sort()).toEqual(['eingeordnet', 'offen', 'ok']);
    /* Durchsicht vom 2026-09-30, Befunde 3 und 4: bis dahin setzte das
       "Fertig" `beleg.objekt_id`. Danach zaehlten nur noch die
       Mietverhaeltnisse dieses Objekts, und das Loeschen des Objekts nahm die
       Schreiben mit. */
    expect(tabelle.geschrieben).toEqual([]);
    expect(tabelle.zeilen.map((z) => [z.id, z.objekt_id, z.vom_nutzer_geprueft])).toEqual([
      ['aufgabe', null, false], ['vormieterin', null, false], ['fremd', null, false], ['kopie', null, false], ['vertrag', null, false],
    ]);
  });

  it('nennt weder, was der Vermieter archiviert, noch die frueheren Vertraege', async () => {
    tabelle.zeilen.push(zeile('archiviert', { vom_nutzer_geprueft: true, objekt_id: 'haus' }));
    const e = await ordneSchreibenEin(tabelle.als());
    if (!e.ok) throw new Error(e.meldung);
    const alle = [...e.eingeordnet, ...e.offen].map((x) => x.beleg_id);
    expect(alle).not.toContain('archiviert');
    expect(alle).not.toContain('v-vorher');
  });

  it('ist wiederholbar und laesst eine Zuordnung des Vermieters stehen', async () => {
    tabelle.zeilen[1].objekt_id = 'anderes';
    nachbau.schreiben = [AUFGABE, schreiben('vormieterin', { mieter: an('Hanna', 'Vorher'), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '720,00' }, 'anderes'), FREMD, KOPIE];
    const erstes = await ordneSchreibenEin(tabelle.als());
    const zweites = await ordneSchreibenEin(tabelle.als());
    expect(zweites).toEqual(erstes);
    if (!zweites.ok) throw new Error(zweites.meldung);
    expect(zweites.offen.find((x) => x.beleg_id === 'vormieterin')).toMatchObject({ grund: 'kein_mietverhaeltnis', objekt_id: 'anderes' });
    expect(tabelle.geschrieben).toEqual([]);
    expect(tabelle.zeilen[1].objekt_id).toBe('anderes');
  });

  it('antwortet leer, wenn es kein ungeprueftes Schreiben gibt', async () => {
    tabelle.zeilen = [];
    expect(await ordneSchreibenEin(tabelle.als())).toEqual({ ok: true, eingeordnet: [], offen: [] });
    expect(nachbau.aufrufe.bestand).toBe(0);
  });
});

// --- Zurueckholen, ADR 0227, Punkt 10 --------------------------------------------------------

describe('Zurueckholen', () => {
  it('von der Software eingeordnet: setzt nur die Spalte, und das Schreiben ist Aufgabe', async () => {
    const r = await holeZurueck(tabelle.als(), 'kopie');
    if (!r.ok) throw new Error(r.meldung);
    expect(r).toMatchObject({ beleg_id: 'kopie', fall: 'eingeordnet', hinweis: null });
    expect(tabelle.geschrieben).toEqual([{ zurueckgeholt_am: r.zurueckgeholt_am }]);
    const z = tabelle.zeilen.find((x) => x.id === 'kopie')!;
    expect(z).toMatchObject({ vom_nutzer_geprueft: false, objekt_id: null, zurueckgeholt_am: r.zurueckgeholt_am });

    // Die Einstufung sieht die Spalte: nie wieder von selbst im Archiv.
    nachbau.schreiben = [AUFGABE, VORMIETERIN, FREMD, schreiben('kopie', {
      mieter: an('Clara', 'Muster'), schreiben_datum: '2019-03-26', gilt_ab: '2019-07-01', kaltmiete_neu: '700,00',
    }, null, { zurueckgeholt: true })];
    expect((await einstufungen()).kopie).toMatchObject({
      archiv: false, grund: 'zurueckgeholt', grund_text: 'von Ihnen zurückgeholt', objekt_id: 'haus', mietverhaeltnis_id: 'mv-eg',
    });
  });

  it('von der Software eingeordnet: nur, solange die Einstufung es ins Archiv stellt', async () => {
    const r = await holeZurueck(tabelle.als(), 'aufgabe');
    expect(r.ok ? 'ok' : r.code).toBe('zustand_unmoeglich');
    expect(tabelle.geschrieben).toEqual([]);
  });

  it('von Ihnen archiviert: nimmt den Haken zurueck, laesst das Objekt, und nur ohne Anpassung', async () => {
    tabelle.zeilen.push(zeile('archiviert', { vom_nutzer_geprueft: true, objekt_id: 'haus' }));
    tabelle.zeilen.push(zeile('mit-stufe', { vom_nutzer_geprueft: true, objekt_id: 'haus' }));
    nachbau.mitAnpassung = new Set(['mit-stufe']);

    const abgewiesen = await holeZurueck(tabelle.als(), 'mit-stufe');
    expect(abgewiesen.ok ? 'ok' : abgewiesen.code).toBe('zustand_unmoeglich');
    expect(tabelle.geschrieben).toEqual([]);

    const r = await holeZurueck(tabelle.als(), 'archiviert');
    if (!r.ok) throw new Error(r.meldung);
    expect(r).toMatchObject({ fall: 'archiviert', hinweis: null });
    expect(tabelle.zeilen.find((x) => x.id === 'archiviert')).toMatchObject({
      vom_nutzer_geprueft: false, objekt_id: 'haus', zurueckgeholt_am: r.zurueckgeholt_am,
    });
  });

  it('frueherer Vertrag: nimmt die Markierung zurueck, laesst das Objekt, und sagt es zum Auszug', async () => {
    tabelle.zeilen.push(zeile('v-vorher', { geltende_art: 'mietvertrag', frueherer_vertrag: true, objekt_id: 'haus' }));
    tabelle.zeilen.push(zeile('v-seite', { geltende_art: 'mietvertrag', teil_von: 'v-vorher' }));
    const r = await holeZurueck(tabelle.als(), 'v-seite');
    if (!r.ok) throw new Error(r.meldung);
    expect(r).toMatchObject({ beleg_id: 'v-vorher', fall: 'frueherer_vertrag', hinweis: AUSZUG_WIEDER_ANGEBEN });
    expect(tabelle.zeilen.find((x) => x.id === 'v-vorher')).toMatchObject({
      frueherer_vertrag: false, objekt_id: 'haus', vom_nutzer_geprueft: false, zurueckgeholt_am: r.zurueckgeholt_am,
    });
  });

  it('sagt ab, was nicht im Archiv steht', async () => {
    const vertrag = await holeZurueck(tabelle.als(), 'vertrag');
    expect(vertrag.ok ? 'ok' : vertrag.code).toBe('zustand_unmoeglich');
    const nichts = await holeZurueck(tabelle.als(), 'gibt-es-nicht');
    expect(nichts.ok ? 'ok' : nichts.code).toBe('beleg_nicht_gefunden');
    expect(tabelle.geschrieben).toEqual([]);
  });
});

// --- Ueberholt (Lasse, 2026-10-19) ------------------------------------------------

describe('Ein Schreiben, das eine spaetere Stufe ueberholt hat', () => {
  /** Die Erhoehung von 2010 im EG; seit dem 01.07.2019 gilt schon eine spaetere Kaltmiete. */
  const ALT = schreiben('alt', { mieter: an('Clara', 'Muster'), schreiben_datum: '2009-10-01', gilt_ab: '2010-01-01', kaltmiete_neu: '640,00' });
  /** Dasselbe Jahr, aber es aendert auch die Vorauszahlung, und davon gibt es keine spaetere Stufe. */
  const ALT_MIT_VORAUSZAHLUNG = schreiben('alt-vz', {
    mieter: an('Clara', 'Muster'), schreiben_datum: '2009-10-01', gilt_ab: '2010-01-01', kaltmiete_neu: '640,00',
    vorauszahlung_betriebskosten_neu: '120,00',
  });

  beforeEach(() => {
    nachbau.schreiben = [ALT, ALT_MIT_VORAUSZAHLUNG];
    nachbau.seiten.set('alt', ['Sehr geehrte Frau Muster, ...']);
    nachbau.seiten.set('alt-vz', ['Sehr geehrte Frau Muster, ...']);
    tabelle.zeilen = [zeile('alt'), zeile('alt-vz')];
  });

  it('kommt ins Archiv, wenn jeder geaenderte Betrag eine spaetere Stufe vor dem letzten Abrechnungsjahr hat', async () => {
    const je = await einstufungen();
    expect(je.alt).toMatchObject({ archiv: true, grund: 'ueberholt', eingeordnet_von: 'software' });
  });

  it('bleibt Aufgabe, wenn ein geaenderter Betrag keine spaetere Stufe hat', async () => {
    const je = await einstufungen();
    expect(je['alt-vz']).toMatchObject({ archiv: false, grund: 'aendert_miete' });
  });
});
