// Die Grenzen eines Dokuments am Server: Anhaengen, Umhaengen, Entfernen,
// Aufteilen. ADR 0218.
//
// Geprueft wird ohne Datenbank und ohne Modell. Die Datenbank ist ein Nachbau
// im Speicher, der die Abfragen dieses Weges versteht und die Pruefregeln der
// Tabelle `beleg` einhaelt: die vier aus Migration 0034 — an einer davon brach
// das Lesen am 2026-09-29 mit einem Serverfehler ab (Issue #461) — und die
// beiden fuer bestaetigte Belege aus Migration 0019 und 0047. Das Modell ist
// ein Nachbau, der antwortet, was der Fall ihm vorgibt.
//
// Was das nicht prueft: die Zugriffsregeln und das Verhalten einer echten
// Postgres-Instanz. Die stehen in tests/ und laufen in der CI.

import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const modell = vi.hoisted(() => ({
  /** Die Antwort je Fragebogen; null heisst, der Aufruf scheitert. */
  antworten: new Map<string, { rohantwort: unknown; gelesen: unknown } | null>(),
  /** Welche Fragebogen gefragt wurden, in dieser Reihenfolge. */
  gefragt: [] as string[],
  /** Was geschieht, waehrend das Modell liest. Einmal, dann leer. */
  waehrend: null as null | (() => Promise<void>),
}));

vi.mock('@/lib/server/modell', () => ({
  MODELL: 'nachbau',
  // Das Textmodell fuer die Art (ADR 0321) faellt im Nachbau aus: es gilt die
  // Einordnung, wie vor ADR 0321. Seine Wirkung pruefen lib/beleg/__tests__/art.test.ts
  // und verarbeitung.test.ts.
  artaufruf: () => async () => null,
  // Womit gelesen wurde, ADR 0265. Im Nachbau ohne Belang.
  fassung: () => ({ modell: 'nachbau', server: 'eu', koernung: 'word', fragebogen: {}, code: null }),
  modellaufruf: (beiFehler?: (grund: string, zustand: number) => void) =>
    async (_daten: Uint8Array, _medientyp: string, fragebogen: string) => {
      modell.gefragt.push(fragebogen);
      const waehrend = modell.waehrend;
      modell.waehrend = null;
      if (waehrend) await waehrend();
      const antwort = modell.antworten.get(fragebogen) ?? null;
      if (antwort === null) beiFehler?.('Nachbau: abgesagt', 500);
      return antwort;
    },
}));

import { entferneBeleg, istKostenbeleg, lesefehlerMeldung, lieseBeleg, listeBelege, teileAuf } from '@/lib/server/belege';
import { bestaetigeArt, nimmArtZurueck } from '@/lib/server/bestaetigte-art';
import { ordneUm, VON_HAND_GELOEST } from '@/lib/server/dokument';
import { stelleEntferntesWiederHer } from '@/lib/server/wiederherstellen';
import { SEITENWECHSEL } from '@/lib/beleg/gruppierung';
import type { Angemeldet } from '@/lib/server/supabase';

// --- Der Nachbau der Datenbank -----------------------------------------------

type Zeile = Record<string, unknown>;
type Antwort = { data: unknown; error: { message: string } | null };
type Abfrageprotokoll = { tabelle: string; art: string; spalten: string; in: unknown[] | null };

const MIT_KOSTEN = ['rechnung', 'abschlagsrechnung', 'gebuehrenbescheid', 'versicherungsbeitrag',
  'mahnung', 'messdienstabrechnung'];

/** Die Pruefregeln der Tabelle `beleg`, wortgleich benannt. */
function verletzt(z: Zeile): string | null {
  const teilVon = (z.teil_von as string | null | undefined) ?? null;
  const seite = (z.seite as number | null | undefined) ?? null;
  // Migration 0034
  if (seite !== null && seite < 1) return 'beleg_seite_ab_eins';
  const kopfRegel = teilVon === null ? seite === null || seite === 1 : seite !== null && seite >= 2;
  if (!kopfRegel) return 'beleg_kopf_ist_seite_eins';
  if (teilVon !== null && ((z.seitenzahl ?? null) !== null || (z.seiten_erwartet ?? null) !== null)) {
    return 'beleg_seitenzahl_nur_am_kopf';
  }
  if (teilVon !== null && teilVon === z.id) return 'beleg_teil_von_nicht_selbst';
  // Migration 0019 und 0047, seit 0067 an der geltenden Art
  if (z.vom_nutzer_geprueft && (z.objekt_id ?? null) === null) return 'beleg_geprueft_hat_objekt';
  const art = (z.bestaetigte_art as string | null | undefined) ?? (z.dokumentart as string | null | undefined) ?? null;
  if (z.vom_nutzer_geprueft && (z.bruttobetrag_cent ?? null) === null
    && (art === null || MIT_KOSTEN.includes(art))) {
    return 'beleg_geprueft_hat_bruttobetrag';
  }
  // Migration 0066
  if ((z.bestaetigte_art ?? null) !== null && teilVon !== null) return 'beleg_bestaetigte_art_am_kopf';
  return null;
}

/**
 * Die generierte Spalte aus Migration 0066, bestaetigt vor gelesen: nur in dem,
 * was eine Abfrage sieht, nie in der abgelegten Zeile -- wie in Postgres ist
 * sie nicht zu schreiben.
 */
function mitGeltenderArt(tabelle: string, z: Zeile): Zeile {
  if (tabelle !== 'beleg') return z;
  return { ...z, geltende_art: (z.bestaetigte_art as string | null | undefined) ?? (z.dokumentart as string | null | undefined) ?? null };
}

class Nachbau {
  tabellen: Record<string, Zeile[]> = {
    beleg: [], beleg_extraktion: [], upload_abschluss: [], objekt: [], einheit: [],
    kostenposition: [], kostenart: [], kostenposition_einheit: [], entfernung: [],
    verlauf: [], protokoll: [],
  };
  entfernteDateien: string[] = [];
  /** Laesst das Loeschen im Speicher scheitern. */
  dateienScheitern = false;
  abfragen: Abfrageprotokoll[] = [];
  /** Laesst einen Vorgang scheitern, wenn sie einen Grund zurueckgibt. */
  scheitert: (tabelle: string, art: string, nutzlast: Zeile | null, treffer: Zeile[]) => string | null =
    () => null;
  private takt = 0;

  jetzt(): string {
    this.takt += 1;
    return new Date(Date.UTC(2026, 8, 29, 9, 0, 0) + this.takt * 1000).toISOString();
  }

  /**
   * Der Ausloeser aus Migration 0084: der Stand vor einer Loeschung, und vor
   * einer Aenderung, die einen vorhandenen Wert ersetzt. Der Elternteil vor
   * seiner Kaskade, wie in Postgres.
   */
  halteFest(tabelle: string, vorgang: 'update' | 'delete', vorher: Zeile, nachher?: Zeile): void {
    if (tabelle === 'verlauf') return;
    if (vorgang === 'update' && !Object.entries(vorher).some(
      ([k, w]) => w !== null && w !== undefined && JSON.stringify(w) !== JSON.stringify(nachher![k]),
    )) return;
    this.tabellen.verlauf.push({
      id: randomUUID(), benutzer_id: NUTZER, tabelle, zeile_id: (vorher.id as string | undefined) ?? null,
      vorgang, vorher: structuredClone(vorher), am: this.jetzt(),
    });
  }

  loesche(tabelle: string, weg: Zeile[]): void {
    for (const z of weg) this.halteFest(tabelle, 'delete', z);
    const ids = new Set(weg.map((z) => z.id));
    this.tabellen[tabelle] = this.tabellen[tabelle].filter((z) => !ids.has(z.id));
    if (tabelle !== 'beleg' || ids.size === 0) return;
    // Die Kaskaden aus Migration 0013 und 0034.
    this.loesche('beleg_extraktion', this.tabellen.beleg_extraktion.filter((e) => ids.has(e.beleg_id)));
    this.loesche('beleg', this.tabellen.beleg.filter((b) => ids.has(b.teil_von)));
  }

  als(): Angemeldet {
    const client = {
      from: (tabelle: string) => new Abfrage(this, tabelle),
      storage: {
        from: () => ({
          download: async () => ({ data: new Blob([PDF]), error: null }),
          list: async () => ({ data: [], error: null }),
          remove: async (pfade: string[]) => {
            if (this.dateienScheitern) return { data: null, error: { message: 'Speicher nicht erreichbar' } };
            this.entfernteDateien.push(...pfade);
            return { data: [], error: null };
          },
          // Seit ADR 0265 wird die Datei eines entfernten Belegs beiseitegelegt
          // statt geloescht. Fuer diese Faelle zaehlt dasselbe: sie ist nicht
          // mehr, wo sie war.
          move: async (von: string) => {
            if (this.dateienScheitern) return { data: null, error: { message: 'Speicher nicht erreichbar' } };
            this.entfernteDateien.push(von);
            return { data: { message: 'ok' }, error: null };
          },
        }),
      },
    };
    return { client, benutzerId: NUTZER, email: 'nachbau@example.invalid', token: 't' } as unknown as Angemeldet;
  }
}

class Abfrage implements PromiseLike<Antwort> {
  private art: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private spalten = '*';
  private filter: ((z: Zeile) => boolean)[] = [];
  private inWerte: unknown[] | null = null;
  private sortierung: { spalte: string; auf: boolean } | null = null;
  private grenze: number | null = null;
  private einzeln: 'genau' | 'hoechstens' | null = null;
  private nutzlast: Zeile | null = null;
  private zurueck = false;

  constructor(private db: Nachbau, private tabelle: string) {}

  select(spalten = '*'): this {
    if (this.art !== 'select') this.zurueck = true;
    else this.spalten = spalten;
    return this;
  }
  insert(z: Zeile): this { this.art = 'insert'; this.nutzlast = z; return this; }
  update(z: Zeile): this { this.art = 'update'; this.nutzlast = z; return this; }
  delete(): this { this.art = 'delete'; return this; }
  eq(s: string, w: unknown): this { this.filter.push((z) => z[s] === w); return this; }
  is(s: string, w: unknown): this { this.filter.push((z) => (z[s] ?? null) === w); return this; }
  gte(s: string, w: string): this { this.filter.push((z) => String(z[s]) >= w); return this; }
  lte(s: string, w: string): this { this.filter.push((z) => String(z[s]) <= w); return this; }
  gt(s: string, w: string): this { this.filter.push((z) => String(z[s]) > w); return this; }
  in(s: string, ws: unknown[]): this {
    this.inWerte = ws;
    this.filter.push((z) => ws.includes(z[s]));
    return this;
  }
  or(ausdruck: string): this {
    const teile = ausdruck.split(',').map((t) => {
      const [spalte, , ...wert] = t.split('.');
      return { spalte, wert: wert.join('.') };
    });
    this.filter.push((z) => teile.some((t) => String(z[t.spalte]) === t.wert));
    return this;
  }
  order(s: string, o?: { ascending?: boolean }): this {
    this.sortierung = { spalte: s, auf: o?.ascending !== false };
    return this;
  }
  limit(n: number): this { this.grenze = n; return this; }
  single(): this { this.einzeln = 'genau'; return this; }
  maybeSingle(): this { this.einzeln = 'hoechstens'; return this; }

  then<A = Antwort, B = never>(
    ok?: ((wert: Antwort) => A | PromiseLike<A>) | null,
    fehl?: ((grund: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return Promise.resolve(this.fuehreAus()).then(ok, fehl);
  }

  private fuehreAus(): Antwort {
    this.db.abfragen.push({ tabelle: this.tabelle, art: this.art, spalten: this.spalten, in: this.inWerte });
    const alle = (this.db.tabellen[this.tabelle] ??= []);
    const passt = (z: Zeile) => this.filter.every((f) => f(mitGeltenderArt(this.tabelle, z)));
    const treffer = this.art === 'insert' ? [] : alle.filter(passt);
    const grund = this.db.scheitert(this.tabelle, this.art, this.nutzlast, treffer);
    if (grund !== null) return { data: null, error: { message: grund } };

    let zeilen: Zeile[];
    if (this.art === 'insert') {
      const neu: Zeile = { id: randomUUID(), erstellt_am: this.db.jetzt(), ...this.nutzlast };
      // Migration 0107: der Beginn nach der Uhr der Datenbank.
      if (this.tabelle === 'entfernung') neu.begonnen_am = this.db.jetzt();
      const regel = this.tabelle === 'beleg' ? verletzt(neu) : null;
      if (regel) return verletzung(regel);
      alle.push(neu);
      zeilen = [mitGeltenderArt(this.tabelle, neu)];
    } else if (this.art === 'update') {
      // Migration 0107: das erste Fortschreiben setzt das Ende des Fensters.
      const neu = treffer.map((z) => ({
        ...z, ...this.nutzlast,
        ...(this.tabelle === 'entfernung' ? { begonnen_am: z.begonnen_am, fertig_am: z.fertig_am ?? this.db.jetzt() } : {}),
      }));
      for (const z of neu) {
        const regel = this.tabelle === 'beleg' ? verletzt(z) : null;
        if (regel) return verletzung(regel);
      }
      treffer.forEach((z, i) => this.db.halteFest(this.tabelle, 'update', { ...z }, neu[i]));
      treffer.forEach((z, i) => Object.assign(z, neu[i]));
      zeilen = neu.map((z) => mitGeltenderArt(this.tabelle, z));
    } else if (this.art === 'delete') {
      zeilen = treffer;
      this.db.loesche(this.tabelle, zeilen);
    } else {
      zeilen = treffer.map((z) => mitGeltenderArt(this.tabelle, z));
    }

    if (this.sortierung) {
      const { spalte, auf } = this.sortierung;
      zeilen.sort((a, b) => {
        const x = a[spalte] ?? null;
        const y = b[spalte] ?? null;
        const vergleich = typeof x === 'number' && typeof y === 'number'
          ? x - y : String(x).localeCompare(String(y));
        return auf ? vergleich : -vergleich;
      });
    }
    if (this.grenze !== null) zeilen = zeilen.slice(0, this.grenze);

    if (this.einzeln === 'genau') {
      return zeilen.length === 1
        ? { data: zeilen[0], error: null }
        : { data: null, error: { message: `erwartet eine Zeile, gefunden ${zeilen.length}` } };
    }
    if (this.einzeln === 'hoechstens') return { data: zeilen[0] ?? null, error: null };
    if (this.art !== 'select' && !this.zurueck) return { data: null, error: null };
    return { data: zeilen, error: null };
  }
}

function verletzung(regel: string): Antwort {
  return {
    data: null,
    error: { message: `new row for relation "beleg" violates check constraint "${regel}"` },
  };
}

// --- Bausteine der Faelle --------------------------------------------------------

const NUTZER = 'nutzer-nachbau';
/** Was Entfernen und Aufteilen zum Zurueckholen nennen (ADR 0330). */
const ZURUECK = { kennung: expect.any(String), bis: expect.any(String) };
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);

let db: Nachbau;

beforeEach(() => {
  db = new Nachbau();
  db.tabellen.upload_abschluss.push({ stufe: 'mietvertrag', benutzer_id: NUTZER });
  modell.antworten.clear();
  modell.gefragt.length = 0;
  modell.waehrend = null;
});

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * Eine Belegzeile, wie `nimmBelegAn` sie anlegt: abgelegt, nie gelesen.
 *
 * Ohne Station: seit ADR 0311 schliesst nur ein Blatt ohne Station beim Lesen
 * an ein Dokument davor an. Ein Blatt mit Station wird gleichzeitig gelesen,
 * und die Station fuegt das Zusammenfuegen danach zusammen (ADR 0278).
 */
function lege(id: string, teil: Zeile = {}): Zeile {
  const zeile: Zeile = {
    id, benutzer_id: NUTZER, objekt_id: null, erklaerte_art: null,
    datei_pfad: `${NUTZER}/eingang/${id}.pdf`, original_dateiname: `${id}.pdf`,
    dokumentart: null, lieferant: null, rechnungsnummer: null, rechnungsdatum: null,
    bruttobetrag_cent: null, nettobetrag_cent: null, erfassungsquelle: 'ocr', ocr_konfidenz: null,
    vom_nutzer_geprueft: false, teil_von: null, seite: null, seitenzahl: null,
    seiten_erwartet: null, anschluss_grund: null, aufgenommen_am: null, erstellt_am: db.jetzt(),
    ...teil,
  };
  db.tabellen.beleg.push(zeile);
  return zeile;
}

/** Eine Lesung, wie `halteFest` sie ablegt. */
function lies(belegId: string, seiten: string[], gelesen: Zeile, teil: Zeile = {}): Zeile {
  const zeile: Zeile = {
    id: randomUUID(), benutzer_id: NUTZER, beleg_id: belegId, herkunft: 'modell', modell: 'nachbau',
    rohantwort: { pages: seiten.map((markdown, index) => ({ index, markdown })), documentAnnotation: gelesen },
    gelesen, vorschlag: { form: 'mietvertrag' }, befunde: [], konfidenz: 1, verankerung: null,
    fehler: null, erstellt_am: db.jetzt(), ...teil,
  };
  db.tabellen.beleg_extraktion.push(zeile);
  return zeile;
}

/** Eine vereinigte Lesung am Kopf, wie `bildeKopfNeu` sie ablegt. */
function vereinigt(kopfId: string, gelesen: Zeile): Zeile {
  return lies(kopfId, [], gelesen, { herkunft: 'zusammengefuehrt', rohantwort: null, modell: null });
}

/** Was das Modell zu einem Text antwortet. */
function antwort(seiten: string[], gelesen: Zeile) {
  return { rohantwort: { pages: seiten.map((markdown, index) => ({ index, markdown })), documentAnnotation: gelesen }, gelesen };
}

/**
 * Ein ungepruefter Mietvertrag aus mehreren Dateien: der Kopf und die Teile
 * dahinter, jede mit ihrer Lesung, dazu die vereinigte Lesung am Kopf. Jede
 * Datei traegt ein eigenes Feld, damit sich zeigt, wessen Werte eine neu
 * gebildete Lesung noch enthaelt.
 */
function dokument(kopfId: string, teile: string[], kopfTeil: Zeile = {}): void {
  lege(kopfId, {
    dokumentart: 'mietvertrag', seite: 1, seitenzahl: teile.length + 1, ...kopfTeil,
  });
  lies(kopfId, [`# Mietvertrag ${kopfId}`], { dokumentart: 'mietvertrag', [`feld_${kopfId}`]: kopfId });
  teile.forEach((id, i) => {
    lege(id, { dokumentart: 'sonstiges', teil_von: kopfId, seite: i + 2, anschluss_grund: 'satzabbruch' });
    lies(id, [`Seite von ${id}`], { dokumentart: 'mietvertrag', [`feld_${id}`]: id });
  });
  vereinigt(kopfId, Object.fromEntries([kopfId, ...teile].map((id) => [`feld_${id}`, id])));
}

const zeile = (id: string) => db.tabellen.beleg.find((z) => z.id === id);
const lesungen = (id: string) => db.tabellen.beleg_extraktion.filter((e) => e.beleg_id === id);
const juengsteVereinigte = (id: string) => {
  const liste = lesungen(id).filter((e) => e.herkunft === 'zusammengefuehrt');
  return liste[liste.length - 1];
};

// --- Die Reihenfolge nach dem Umhaengen (ordneUm) ------------------------------

/**
 * Der Kopf traegt "Seite 1 von 8", beginnt aber bei Paragraph 3; das neue
 * Blatt traegt keine Seitenzahl und die Paragraphen 1 und 2. `gehoertDazu`
 * urteilt `vorne` (Gliederung rueckwaerts) — der Pfad aus Issue #461, der auch
 * nach den Regeln aus #460 erreichbar bleibt.
 */
const KOPF_TEXT = '# § 3 Miete\n\nDie Miete beträgt monatlich 615,00 Euro.\n\n'
  + 'Mietvertrag des Verlags für Hausbesitzer. Nachdruck verboten.\n\nSeite 1 von 8';
const BLATT_TEXT = '# § 1 Mietsache\n\nVermietet werden die Räume im Dachgeschoss.\n\n'
  + '# § 2 Mietzeit\n\nDas Mietverhältnis beginnt am 01.10.2025.';

describe('Die Reihenfolge nach dem Umhaengen (ordneUm)', () => {
  it('laesst den Kopf mit "Seite 1 von N" Kopf, wenn das neue Blatt keine Seitenzahl traegt', () => {
    const neu = ordneUm([
      { id: 'kopf', seite: 1, text: KOPF_TEXT },
      { id: 'neu', seite: 1, text: BLATT_TEXT },
    ], 'neu');
    expect(neu.reihenfolge).toEqual(['kopf', 'neu']);
    // Was angekuendigt ist, bleibt: vorher fiel es hier auf null.
    expect(neu.seitenErwartet).toBe(8);
  });

  it('stellt das neue Blatt vor einen Kopf mit "Seite 2 von N" — es ist die fehlende erste Seite', () => {
    // Durchsicht, Punkt 4: vorher stand das Blatt hier hinter Seite 2.
    const neu = ordneUm([
      { id: 'kopf', seite: 1, text: '# § 4 Kaution\n\nSeite 2 von 8' },
      { id: 'neu', seite: 1, text: BLATT_TEXT },
    ], 'neu');
    expect(neu.reihenfolge).toEqual(['neu', 'kopf']);
    expect(neu.seitenErwartet).toBe(8);
  });

  it('stellt das neue Blatt nach vorn, wenn niemand eine Seitenzahl traegt', () => {
    const neu = ordneUm([
      { id: 'kopf', seite: 1, text: 'Abschnitt ohne Zahl' },
      { id: 'zwei', seite: 2, text: 'noch einer' },
      { id: 'neu', seite: 1, text: 'der Anfang' },
    ], 'neu');
    expect(neu.reihenfolge).toEqual(['neu', 'kopf', 'zwei']);
    expect(neu.seitenErwartet).toBeNull();
  });

  it('ordnet nach der gedruckten Seitenzahl, wo sie dasteht', () => {
    const neu = ordneUm([
      { id: 'drei', seite: 1, text: 'Seite 3 von 3' },
      { id: 'ohne', seite: 2, text: 'ohne Zahl' },
      { id: 'eins', seite: 1, text: 'Seite 1 von 3' },
    ], 'eins');
    expect(neu.reihenfolge).toEqual(['eins', 'drei', 'ohne']);
    expect(neu.seitenErwartet).toBe(3);
  });
});

// --- Lesen und Anhaengen, ganz oder gar nicht (Issue #461) ----------------------

function kopfMitSeiteEins(teil: Zeile = {}): void {
  lege('kopf', {
    dokumentart: 'mietvertrag', teil_von: null, seite: 1, seitenzahl: 1, seiten_erwartet: 8, ...teil,
  });
  lies('kopf', [KOPF_TEXT], { dokumentart: 'mietvertrag', kaltmiete: '615,00' });
}

describe('Kein Anschluss beim Lesen (ADR 0362)', () => {
  /* Bis zum 2026-10-14 suchte ein Blatt ohne Station beim Lesen sein Dokument
     und haengte sich an (ADR 0088, Issue #461). Seit ADR 0362 entscheidet das
     allein das Zusammenfuegen, wenn der Stapel gelesen ist; die Tests des
     Anhaengens und Umhaengens beim Lesen sind mit ihm entfallen. Das Urteil
     selbst lebt im Vorschlag der Regeln weiter
     (lib/beleg/__tests__/zusammenfuegen.test.ts). */
  it('ein Blatt, das an einen Kopf passen wuerde, bleibt beim Lesen fuer sich', async () => {
    kopfMitSeiteEins();
    lege('neu');
    modell.antworten.set('einordnung', antwort([BLATT_TEXT], { dokumentart: 'sonstiges' }));
    modell.antworten.set('mietvertrag', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    expect(await lieseBeleg(db.als(), 'neu')).toMatchObject({ ok: true, teil_von: null, seite: 1 });
    expect(zeile('neu')).toMatchObject({ teil_von: null, seite: 1 });
    expect(zeile('kopf')).toMatchObject({ teil_von: null, seitenzahl: 1 });
    // Gelesen mit dem eigenen Fragebogen, nicht mit dem des Kopfes.
    expect(modell.gefragt).toEqual(['einordnung']);
  });
});

describe('Scheitert schon die eigene Lesung', () => {
  it('setzt die Zeile zurueck und schreibt ins Protokoll, wenn auch das scheitert', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    lege('allein');
    modell.antworten.set('einordnung', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    modell.antworten.set('mietvertrag', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    db.scheitert = (tabelle, art, nutzlast) => {
      if (tabelle === 'beleg_extraktion' && art === 'insert') return 'Lesung: Leitung weg';
      if (tabelle === 'beleg' && art === 'update' && nutzlast !== null
        && 'lieferant' in nutzlast && nutzlast.seite === null) return 'Zurueck: Leitung weg';
      return null;
    };
    expect(await lieseBeleg(db.als(), 'allein')).toMatchObject({ ok: false, code: 'serverfehler' });
    expect(protokoll).toHaveBeenCalledWith(expect.stringContaining('"schritt":"lesung_festhalten"'));
    // Stehen bleibt ein Dokument fuer sich ohne Lesung: es wird beim naechsten Mal gelesen.
    expect(zeile('allein')).toMatchObject({ teil_von: null, seite: 1 });
    expect(lesungen('allein')).toEqual([]);
  });
});

// Issue #658, B2. Im Lauf vom 2026-10-04 entfernte der Vermieter ein Foto,
// waehrend es gelesen wurde; die Lesung festzuhalten scheiterte an der
// Zugriffsregel von `beleg_extraktion`, und die Antwort war eine 500. Der
// Nachbau kennt keine Zugriffsregeln: er entfernt den Beleg im Moment des
// Schreibens und sagt dasselbe wie Postgres.
describe('Entfernt, waehrend er gelesen wird (Issue #658, B2)', () => {
  it('antwortet mit beleg_nicht_gefunden statt mit einem Serverfehler', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    lege('weg');
    modell.antworten.set('einordnung', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    modell.antworten.set('mietvertrag', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    db.scheitert = (tabelle, art) => {
      if (tabelle !== 'beleg_extraktion' || art !== 'insert') return null;
      db.loesche('beleg', db.tabellen.beleg.filter((b) => b.id === 'weg'));
      return 'new row violates row-level security policy for table "beleg_extraktion"';
    };
    const ergebnis = await lieseBeleg(db.als(), 'weg');
    expect(ergebnis).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden', beleg_id: 'weg' });
    expect(zeile('weg')).toBeUndefined();
    // Kein Rueckweg an einer Zeile, die es nicht mehr gibt, und nichts im Protokoll des Servers.
    expect(protokoll).not.toHaveBeenCalledWith(expect.stringContaining('lesung_festhalten'));
  });

  it('bleibt ein Serverfehler, wenn der Beleg noch da ist', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    lege('da');
    modell.antworten.set('einordnung', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    modell.antworten.set('mietvertrag', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
    db.scheitert = (tabelle, art) => (tabelle === 'beleg_extraktion' && art === 'insert' ? 'Lesung: Leitung weg' : null);
    expect(await lieseBeleg(db.als(), 'da')).toMatchObject({ ok: false, code: 'serverfehler' });
  });
});

describe('Ein Abbruch mittendrin hinterlaesst ein sichtbares Dokument (Durchsicht, Punkt 5)', () => {
  beforeEach(() => {
    kopfMitSeiteEins();
    modell.antworten.set('einordnung', antwort([BLATT_TEXT], { dokumentart: 'sonstiges' }));
    modell.antworten.set('mietvertrag', antwort([BLATT_TEXT], { dokumentart: 'mietvertrag' }));
  });

  it('steht als gelesenes Dokument fuer sich, wenn er nach der Lesung abbrach', async () => {
    // So steht es nach Schritt 2 da: fertig gelesen, nur nicht angehaengt.
    lege('neu', { dokumentart: 'sonstiges', seite: 1, seitenzahl: 1 });
    lies('neu', [BLATT_TEXT], { dokumentart: 'mietvertrag' });
    const ergebnis = await lieseBeleg(db.als(), 'neu');
    expect(ergebnis.ok).toBe(true);
    expect(modell.gefragt).toEqual([]);
    expect(zeile('neu')).toMatchObject({ teil_von: null, seite: 1, dokumentart: 'sonstiges' });
  });
});

// --- Kein Anschluss an Bestaetigtes und an Abgespaltenes -------------------------

/** Ein Vertrag, dessen Text mitten im Satz aufhoert, und ein Blatt, das dort weitergeht. */
const VERTRAG_ABBRUCH = '# Mietvertrag\n\nZwischen Erika Beispiel und Anna Meier.\n\n'
  + '# § 3 Miete\n\nDie Miete beträgt monatlich 615,00 Euro und';
const BLATT_FORT = 'ist jeweils am dritten Werktag im Voraus fällig.\n\n# § 4 Kaution\n\n'
  + 'Der Mieter leistet eine Sicherheit.';

describe('Ein bestaetigter Kopf bekommt nichts angehaengt (Durchsicht, Punkt 7)', () => {
  it('liest das neue Blatt fuer sich und laesst den bestaetigten Kopf, wie er ist', async () => {
    lege('kopf', {
      dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1, vom_nutzer_geprueft: true, objekt_id: 'objekt-1',
    });
    lies('kopf', [VERTRAG_ABBRUCH], { dokumentart: 'mietvertrag' });
    lege('neu');
    modell.antworten.set('einordnung', antwort([BLATT_FORT], { dokumentart: 'sonstiges' }));

    const ergebnis = await lieseBeleg(db.als(), 'neu');
    expect(ergebnis.ok).toBe(true);
    expect(zeile('neu')).toMatchObject({ teil_von: null, seite: 1 });
    expect(zeile('kopf')).toMatchObject({ seitenzahl: 1 });
    expect(lesungen('kopf')).toHaveLength(1);
  });
});

describe('Ein abgespaltenes Blatt haengt sich nie wieder von selbst an (Durchsicht, Punkt 1)', () => {
  beforeEach(() => {
    lege('kopf', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    lies('kopf', [VERTRAG_ABBRUCH], { dokumentart: 'mietvertrag' });
    lege('neu');
    modell.antworten.set('einordnung', antwort([BLATT_FORT], { dokumentart: 'sonstiges' }));
    modell.antworten.set('mietvertrag', antwort([BLATT_FORT], { dokumentart: 'mietvertrag' }));
  });

  it('wird nicht hinter ein neues Blatt umgehaengt', async () => {
    lege('abgespalten', {
      dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1, anschluss_grund: VON_HAND_GELOEST,
    });
    lies('abgespalten', ['# § 3 Miete\n\nDie Miete beträgt monatlich 615,00 Euro.'], { dokumentart: 'mietvertrag' });
    lege('davor');
    modell.antworten.set('einordnung', antwort([BLATT_TEXT], { dokumentart: 'sonstiges' }));
    // Gliederung rueckwaerts: das neue Blatt gehoerte vor das abgespaltene.
    const ergebnis = await lieseBeleg(db.als(), 'davor');
    expect(ergebnis.ok).toBe(true);
    expect(zeile('davor')).toMatchObject({ teil_von: null });
    expect(zeile('abgespalten')).toMatchObject({ teil_von: null, anschluss_grund: VON_HAND_GELOEST });
  });
});

describe('Ein abgespaltener Kopf zieht seine geloesten Blaetter nicht wieder an sich (zweite Durchsicht, Punkt 1)', () => {
  beforeEach(() => {
    lege('A', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 2 });
    lies('A', [VERTRAG_ABBRUCH], { dokumentart: 'mietvertrag', feld_A: 'A' });
    lege('B', { dokumentart: 'mietvertrag', teil_von: 'A', seite: 2, anschluss_grund: 'satzabbruch' });
    lies('B', [BLATT_FORT], { dokumentart: 'mietvertrag', feld_B: 'B' });
    vereinigt('A', { feld_A: 'A', feld_B: 'B' });
  });

  /** Was das Modell zu A und zu B sagt, wenn sie neu gelesen werden. */
  const liesAls = (text: string, einordnung: string) => {
    modell.antworten.clear();
    modell.antworten.set('einordnung', antwort([text], { dokumentart: einordnung }));
    modell.antworten.set('mietvertrag', antwort([text], { dokumentart: 'mietvertrag' }));
  };

  it('A abspalten, erst A lesen, dann B: beide bleiben fuer sich', async () => {
    expect(await teileAuf(db.als(), 'A', { abspalten: ['A'] }))
      .toMatchObject({ ok: true, abgespalten: ['A'], geloest: ['B'] });
    liesAls(VERTRAG_ABBRUCH, 'mietvertrag');
    expect((await lieseBeleg(db.als(), 'A')).ok).toBe(true);
    liesAls(BLATT_FORT, 'sonstiges');
    expect((await lieseBeleg(db.als(), 'B')).ok).toBe(true);
    // Vorher hing B hier ueber den Satzabbruch wieder an A.
    expect(zeile('A')).toMatchObject({ teil_von: null, seitenzahl: 1, anschluss_grund: VON_HAND_GELOEST });
    expect(zeile('B')).toMatchObject({ teil_von: null, seite: 1 });
  });

  it('umgekehrt ebenso: erst B, dann A', async () => {
    await teileAuf(db.als(), 'A', { abspalten: ['A'] });
    liesAls(BLATT_FORT, 'sonstiges');
    expect((await lieseBeleg(db.als(), 'B')).ok).toBe(true);
    liesAls(VERTRAG_ABBRUCH, 'mietvertrag');
    expect((await lieseBeleg(db.als(), 'A')).ok).toBe(true);
    expect(zeile('A')).toMatchObject({ teil_von: null, seitenzahl: 1, anschluss_grund: VON_HAND_GELOEST });
    expect(zeile('B')).toMatchObject({ teil_von: null, seite: 1 });
  });
});

// --- Entfernen: genau diese eine Datei (Issue #462) ------------------------------

describe('Einen Beleg entfernen, an dem weitere haengen (Issue #462)', () => {
  it('entfernt nur diese Datei und loest die angehaengten, ohne Vermerk', async () => {
    dokument('kopf', ['teil1', 'teil2']);
    const vermerkt: [string, string][] = [];
    const ergebnis = await entferneBeleg(db.als(), 'kopf', async (teil, kopf) => { vermerkt.push([teil, kopf]); });

    expect(ergebnis).toEqual({ ok: true, geloest: ['teil1', 'teil2'], wiederherstellen: ZURUECK });
    expect(db.tabellen.beleg.map((z) => z.id).sort()).toEqual(['teil1', 'teil2']);
    expect(vermerkt).toEqual([['teil1', 'kopf'], ['teil2', 'kopf']]);

    // Jedes steht jetzt fuer sich und ungelesen, wie nach dem Hochladen, und
    // ohne den Vermerk: es darf sich beim naechsten Lesen wieder anschliessen.
    for (const id of ['teil1', 'teil2']) {
      expect(zeile(id)).toMatchObject({
        teil_von: null, seite: null, anschluss_grund: null, seitenzahl: null,
        seiten_erwartet: null, dokumentart: null,
      });
      expect(lesungen(id)).toEqual([]);
    }

    // Ihre Dateien bleiben; entfernt wird nur die des Kopfes.
    expect(db.entfernteDateien).toEqual([`${NUTZER}/eingang/kopf.pdf`]);
  });

  it('loest ein bestaetigtes Blatt, ohne seine Lesung, Art oder Betraege anzufassen', async () => {
    // Durchsicht, Punkt 2: vorher wurden die Lesungen geloescht, dann schlug
    // das Zuruecksetzen an Migration 0047 fehl.
    dokument('kopf', ['teil1']);
    const teil = zeile('teil1')!;
    Object.assign(teil, { vom_nutzer_geprueft: true, objekt_id: 'objekt-1', dokumentart: 'mietvertrag' });

    expect(await entferneBeleg(db.als(), 'kopf')).toEqual({ ok: true, geloest: ['teil1'], wiederherstellen: ZURUECK });
    expect(zeile('teil1')).toMatchObject({
      teil_von: null, seite: 1, seitenzahl: 1, dokumentart: 'mietvertrag', vom_nutzer_geprueft: true,
    });
    expect(lesungen('teil1')).toHaveLength(1);
  });

  it('bildet den Kopf ohne ein entferntes Blatt neu und nummeriert lueckenlos', async () => {
    dokument('kopf', ['teil1', 'teil2', 'teil3']);
    expect(await entferneBeleg(db.als(), 'teil2')).toEqual({ ok: true, geloest: [], wiederherstellen: ZURUECK });

    expect(zeile('teil2')).toBeUndefined();
    expect(db.entfernteDateien).toEqual([`${NUTZER}/eingang/teil2.pdf`]);
    // Durchsicht, Punkt 9: keine Luecke, kein doppelter Platz.
    expect(zeile('teil1')).toMatchObject({ teil_von: 'kopf', seite: 2 });
    expect(zeile('teil3')).toMatchObject({ teil_von: 'kopf', seite: 3 });
    expect(zeile('kopf')).toMatchObject({ seitenzahl: 3 });
    expect(juengsteVereinigte('kopf').gelesen).not.toHaveProperty('feld_teil2');
    expect(juengsteVereinigte('kopf').gelesen).toHaveProperty('feld_teil3', 'teil3');
  });

  it('entfernt nichts aus einem bestaetigten Dokument', async () => {
    dokument('kopf', ['teil1'], { vom_nutzer_geprueft: true, objekt_id: 'objekt-1' });
    expect(await entferneBeleg(db.als(), 'teil1')).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(await entferneBeleg(db.als(), 'kopf')).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(zeile('teil1')).toMatchObject({ teil_von: 'kopf' });
    expect(lesungen('teil1')).toHaveLength(1);
  });

  it('entfernt einen Beleg ohne angehaengte wie bisher', async () => {
    lege('allein', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    expect(await entferneBeleg(db.als(), 'allein')).toEqual({ ok: true, geloest: [], wiederherstellen: ZURUECK });
    expect(db.tabellen.beleg).toEqual([]);
  });
});

// --- Aufteilen (Festlegung von Lasse vom 2026-09-29) ------------------------------

describe('Ein Dokument aufteilen', () => {
  it('A und C entfernen: B steht fuer sich, ungelesen und ohne Vermerk', async () => {
    dokument('A', ['B', 'C']);
    const vermerkt: string[] = [];
    const ergebnis = await teileAuf(db.als(), 'A', { entfernen: ['A', 'C'] }, {
      entfernt: async (id) => { vermerkt.push(`entfernt ${id}`); },
      geloest: async (id) => { vermerkt.push(`geloest ${id}`); },
    });

    expect(ergebnis).toEqual({
      ok: true, entfernt: ['C', 'A'], abgespalten: [], geloest: ['B'], neu_zu_lesen: ['B'], wiederherstellen: ZURUECK,
    });
    expect(vermerkt).toEqual(['geloest B', 'entfernt C', 'entfernt A']);
    expect(zeile('A')).toBeUndefined();
    expect(zeile('C')).toBeUndefined();
    expect(zeile('B')).toMatchObject({ teil_von: null, seite: null, anschluss_grund: null, dokumentart: null });
    expect(lesungen('B')).toEqual([]);
    expect(db.entfernteDateien.sort()).toEqual([`${NUTZER}/eingang/A.pdf`, `${NUTZER}/eingang/C.pdf`]);
  });

  it('F abspalten: F steht fuer sich, mit Vermerk, und der Rest bleibt zusammen', async () => {
    dokument('D', ['E', 'F']);
    const ergebnis = await teileAuf(db.als(), 'D', { abspalten: ['F'] });

    expect(ergebnis).toEqual({
      ok: true, entfernt: [], abgespalten: ['F'], geloest: [], neu_zu_lesen: ['F'], wiederherstellen: null,
    });
    expect(zeile('F')).toMatchObject({ teil_von: null, seite: null, anschluss_grund: VON_HAND_GELOEST });
    expect(lesungen('F')).toEqual([]);
    expect(zeile('E')).toMatchObject({ teil_von: 'D', seite: 2 });
    expect(zeile('D')).toMatchObject({ seitenzahl: 2 });
    // Neu gebildet aus den bleibenden Lesungen, ohne Modellaufruf.
    expect(modell.gefragt).toEqual([]);
    expect(juengsteVereinigte('D').gelesen).not.toHaveProperty('feld_F');
    expect(juengsteVereinigte('D').gelesen).toHaveProperty('feld_E', 'E');
  });

  it('ein Blatt entfernen: der Rest bleibt zusammen, Seiten 1 bis n', async () => {
    dokument('G', ['H', 'I', 'J']);
    expect(await teileAuf(db.als(), 'G', { entfernen: ['I'] }))
      .toMatchObject({ ok: true, entfernt: ['I'], neu_zu_lesen: [] });
    expect(zeile('G')).toMatchObject({ teil_von: null, seite: 1, seitenzahl: 3 });
    expect(zeile('H')).toMatchObject({ teil_von: 'G', seite: 2 });
    expect(zeile('J')).toMatchObject({ teil_von: 'G', seite: 3 });
  });

  it('den Kopf abspalten: die uebrigen werden geloest, ohne Vermerk', async () => {
    dokument('A', ['B', 'C']);
    expect(await teileAuf(db.als(), 'A', { abspalten: ['A'] })).toEqual({
      ok: true, entfernt: [], abgespalten: ['A'], geloest: ['B', 'C'], neu_zu_lesen: ['B', 'C', 'A'], wiederherstellen: null,
    });
    expect(zeile('A')).toMatchObject({ teil_von: null, anschluss_grund: VON_HAND_GELOEST });
    expect(lesungen('A')).toEqual([]);
    expect(zeile('B')).toMatchObject({ teil_von: null, anschluss_grund: null });
    expect(zeile('C')).toMatchObject({ teil_von: null, anschluss_grund: null });
  });

  it('weist ab, bevor etwas geschrieben ist', async () => {
    dokument('A', ['B', 'C']);
    dokument('X', ['Y']);
    const vorher = JSON.stringify(db.tabellen);
    expect(await teileAuf(db.als(), 'A', {})).toMatchObject({ code: 'rumpf_ungueltig' });
    expect(await teileAuf(db.als(), 'A', { entfernen: ['B'], abspalten: ['B'] }))
      .toMatchObject({ code: 'rumpf_ungueltig' });
    expect(await teileAuf(db.als(), 'A', { entfernen: ['Y'] })).toMatchObject({ code: 'rumpf_ungueltig' });
    expect(await teileAuf(db.als(), 'A', { entfernen: 'B' })).toMatchObject({ code: 'rumpf_ungueltig' });
    expect(await teileAuf(db.als(), 'B', { entfernen: ['C'] })).toMatchObject({ code: 'zustand_unmoeglich' });
    expect(await teileAuf(db.als(), 'fehlt', { entfernen: ['B'] })).toMatchObject({ code: 'beleg_nicht_gefunden' });
    expect(JSON.stringify(db.tabellen)).toBe(vorher);
  });

  it('teilt kein bestaetigtes Dokument auf', async () => {
    dokument('A', ['B'], { vom_nutzer_geprueft: true, objekt_id: 'objekt-1' });
    const vorher = JSON.stringify(db.tabellen);
    expect(await teileAuf(db.als(), 'A', { abspalten: ['B'] })).toMatchObject({ code: 'bereits_bestaetigt' });
    expect(JSON.stringify(db.tabellen)).toBe(vorher);
  });

  it('bleibt wiederholbar, wenn der Kopf nicht neu zu bilden ist', async () => {
    // Durchsicht, Punkt 6: der Kopf wird zuerst bestimmt, und scheitert das,
    // ist noch nichts entfernt oder abgespalten.
    dokument('D', ['E', 'F']);
    db.scheitert = (tabelle, art, nutzlast) => (tabelle === 'beleg_extraktion' && art === 'insert'
      && nutzlast?.herkunft === 'zusammengefuehrt' ? 'Leitung weg' : null);
    expect(await teileAuf(db.als(), 'D', { abspalten: ['F'] })).toMatchObject({ code: 'serverfehler' });
    expect(zeile('F')).toMatchObject({ teil_von: 'D' });
    expect(lesungen('F')).toHaveLength(1);

    db.scheitert = () => null;
    expect(await teileAuf(db.als(), 'D', { abspalten: ['F'] })).toMatchObject({ ok: true, abgespalten: ['F'] });
  });
});

// --- Zurueckholen (ADR 0330, Issue #921) -----------------------------------------
//
// Der Nachbau fuehrt den Verlauf wie der Ausloeser aus Migration 0084 und das
// Fenster wie Migration 0107. Gemessen wird am Ergebnis: nach Entfernen und
// Zurueckholen stehen Belege und Lesungen da wie vorher.

/** Belege und Lesungen, nach Kennung geordnet, zum Vergleichen. */
function stand(): { beleg: Zeile[]; beleg_extraktion: Zeile[] } {
  const geordnet = (z: Zeile[]) => structuredClone(z).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return { beleg: geordnet(db.tabellen.beleg), beleg_extraktion: geordnet(db.tabellen.beleg_extraktion) };
}

/** Eine Minute nach dem Ende des juengsten Entfernens, nach der Uhr des Nachbaus. */
function kurzDanach(minuten = 1): Date {
  const fertig = db.tabellen.entfernung.at(-1)!.fertig_am as string;
  return new Date(new Date(fertig).getTime() + minuten * 60_000);
}

async function holeZurueck(kennung: string, jetzt = kurzDanach()) {
  return stelleEntferntesWiederHer(db.als(), kennung, jetzt);
}

function kennungAus(ergebnis: { ok: boolean }): string {
  const w = (ergebnis as { wiederherstellen?: { kennung: string } | null }).wiederherstellen;
  if (!w) throw new Error('keine Kennung zum Zurueckholen');
  return w.kennung;
}

describe('Ein entferntes Dokument zurueckholen (ADR 0330)', () => {
  it('holt einen entfernten Kopf mit seinen Blaettern genau so zurueck, wie er war', async () => {
    dokument('kopf', ['teil1', 'teil2']);
    const vorher = stand();
    const kennung = kennungAus(await entferneBeleg(db.als(), 'kopf'));

    expect(await holeZurueck(kennung)).toEqual({
      ok: true, wiederhergestellt: ['kopf'], eigenstaendig: [], neu_zu_lesen: [],
    });
    expect(stand()).toEqual(vorher);
    expect(db.entfernteDateien).toContain(`${NUTZER}/entfernt/kopf.pdf`);
  });

  it('verwirft, was seit dem Entfernen aus einem freigewordenen Blatt gelesen wurde', async () => {
    dokument('kopf', ['teil1', 'teil2']);
    const vorher = stand();
    const kennung = kennungAus(await entferneBeleg(db.als(), 'kopf'));
    // Das Lesen im Hintergrund war schneller als der Klick.
    lies('teil1', ['Seite von teil1'], { dokumentart: 'sonstiges' });
    Object.assign(zeile('teil1')!, { dokumentart: 'sonstiges' });

    expect((await holeZurueck(kennung)).ok).toBe(true);
    expect(stand()).toEqual(vorher);
  });

  it('laesst ein freigewordenes Blatt fuer sich, an dem der Vermieter seitdem gearbeitet hat', async () => {
    dokument('kopf', ['teil1', 'teil2']);
    const kennung = kennungAus(await entferneBeleg(db.als(), 'kopf'));
    db.tabellen.protokoll.push({ gegenstand_id: 'teil1', handlung: 'beleg.zugeordnet', zeitpunkt: db.jetzt() });

    expect(await holeZurueck(kennung)).toEqual({
      ok: true, wiederhergestellt: ['kopf'], eigenstaendig: ['teil1'], neu_zu_lesen: [],
    });
    expect(zeile('teil1')).toMatchObject({ teil_von: null });
    // Der Rest kommt zurueck und wird lueckenlos gezaehlt.
    expect(zeile('teil2')).toMatchObject({ teil_von: 'kopf', seite: 2 });
    expect(zeile('kopf')).toMatchObject({ seitenzahl: 2 });
  });

  it('holt eine Datei an ihr Dokument zurueck, an ihre alte Stelle', async () => {
    dokument('kopf', ['teil1', 'teil2', 'teil3']);
    const kennung = kennungAus(await entferneBeleg(db.als(), 'teil2'));

    expect(await holeZurueck(kennung)).toEqual({
      ok: true, wiederhergestellt: ['teil2'], eigenstaendig: [], neu_zu_lesen: [],
    });
    expect(zeile('teil1')).toMatchObject({ teil_von: 'kopf', seite: 2 });
    expect(zeile('teil2')).toMatchObject({ teil_von: 'kopf', seite: 3 });
    expect(zeile('teil3')).toMatchObject({ teil_von: 'kopf', seite: 4 });
    expect(zeile('kopf')).toMatchObject({ seitenzahl: 4 });
    expect(lesungen('teil2')).toHaveLength(1);
    expect(juengsteVereinigte('kopf').gelesen).toHaveProperty('feld_teil2', 'teil2');
  });

  it('bringt eine Datei fuer sich und ungelesen zurueck, wenn ihr Dokument seitdem bestaetigt ist', async () => {
    dokument('kopf', ['teil1', 'teil2']);
    const kennung = kennungAus(await entferneBeleg(db.als(), 'teil2'));
    Object.assign(zeile('kopf')!, { vom_nutzer_geprueft: true, objekt_id: 'objekt-1' });

    expect(await holeZurueck(kennung)).toEqual({
      ok: true, wiederhergestellt: ['teil2'], eigenstaendig: ['teil2'], neu_zu_lesen: ['teil2'],
    });
    expect(zeile('teil2')).toMatchObject({ teil_von: null, seite: null, dokumentart: null });
    expect(lesungen('teil2')).toEqual([]);
    expect(zeile('teil1')).toMatchObject({ teil_von: 'kopf', seite: 2 });
    expect(zeile('kopf')).toMatchObject({ seitenzahl: 2, vom_nutzer_geprueft: true });
  });

  it('holt ein ganz entferntes Dokument aus dem Aufteilen zurueck', async () => {
    dokument('A', ['B', 'C']);
    const vorher = stand();
    const ergebnis = await teileAuf(db.als(), 'A', { entfernen: ['A', 'B', 'C'] });
    expect(ergebnis).toMatchObject({ ok: true, entfernt: ['B', 'C', 'A'], wiederherstellen: ZURUECK });

    expect((await holeZurueck(kennungAus(ergebnis))).ok).toBe(true);
    expect(stand()).toEqual(vorher);
  });

  it('laesst beim Aufteilen Abgespaltenes abgespalten', async () => {
    dokument('A', ['B', 'C']);
    const kennung = kennungAus(await teileAuf(db.als(), 'A', { entfernen: ['C'], abspalten: ['B'] }));

    expect(await holeZurueck(kennung)).toMatchObject({ ok: true, wiederhergestellt: ['C'] });
    expect(zeile('C')).toMatchObject({ teil_von: 'A', seite: 2 });
    expect(zeile('B')).toMatchObject({ teil_von: null, anschluss_grund: VON_HAND_GELOEST });
    expect(zeile('A')).toMatchObject({ seitenzahl: 2 });
  });

  it('nennt beim reinen Abspalten keine Kennung: es ist kein Entfernen', async () => {
    dokument('A', ['B']);
    expect(await teileAuf(db.als(), 'A', { abspalten: ['B'] })).toMatchObject({ ok: true, wiederherstellen: null });
    expect(db.tabellen.entfernung).toEqual([]);
  });

  it('sagt nach einer Viertelstunde ab und aendert nichts', async () => {
    lege('allein', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    const kennung = kennungAus(await entferneBeleg(db.als(), 'allein'));

    expect(await holeZurueck(kennung, kurzDanach(16)))
      .toMatchObject({ ok: false, code: 'wiederherstellen_abgelaufen' });
    expect(db.tabellen.beleg).toEqual([]);
  });

  it('aendert beim zweiten Zurueckholen nichts mehr', async () => {
    dokument('kopf', ['teil1']);
    const kennung = kennungAus(await entferneBeleg(db.als(), 'kopf'));
    expect((await holeZurueck(kennung)).ok).toBe(true);
    const danach = stand();

    expect(await holeZurueck(kennung)).toEqual({
      ok: true, wiederhergestellt: [], eigenstaendig: [], neu_zu_lesen: [],
    });
    expect(stand()).toEqual(danach);
  });

  it('laesst beim Aufteilen einen abgespaltenen Kopf fuer sich, und mit ihm die freigewordenen', async () => {
    dokument('A', ['B', 'C']);
    const kennung = kennungAus(await teileAuf(db.als(), 'A', { abspalten: ['A'], entfernen: ['C'] }));

    expect(await holeZurueck(kennung)).toEqual({
      ok: true, wiederhergestellt: ['C'], eigenstaendig: ['C'], neu_zu_lesen: ['C'],
    });
    for (const id of ['A', 'B', 'C']) expect(zeile(id)).toMatchObject({ teil_von: null });
    expect(zeile('A')).toMatchObject({ anschluss_grund: VON_HAND_GELOEST });
  });

  it('schreibt keine Lesung, wenn das Blatt waehrend des Lesens zurueckgeholt wurde', async () => {
    dokument('kopf', ['teil1']);
    const vorher = stand();
    const kennung = kennungAus(await entferneBeleg(db.als(), 'kopf'));
    modell.antworten.set('einordnung', antwort(['Seite von teil1'], { dokumentart: 'mietvertrag' }));
    modell.antworten.set('mietvertrag', antwort(['Seite von teil1'], { dokumentart: 'mietvertrag' }));
    modell.waehrend = async () => { expect((await holeZurueck(kennung)).ok).toBe(true); };

    expect(await lieseBeleg(db.als(), 'teil1')).toMatchObject({ ok: false, code: 'zustand_unmoeglich' });
    expect(stand()).toEqual(vorher);
  });

  it('kennt keine fremde oder falsche Kennung', async () => {
    expect(await holeZurueck(randomUUID(), new Date())).toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    expect(await holeZurueck('kein-uuid', new Date())).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });

  it('antwortet vor dem Aufraeumen, und das Aufraeumen laesst eine zurueckgeholte Datei liegen', async () => {
    lege('allein', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    const spaeter: Array<() => Promise<void>> = [];
    const ergebnis = await entferneBeleg(db.als(), 'allein', undefined, (aufgabe) => { spaeter.push(aufgabe); });

    // Die Antwort ist da, die Datei liegt noch, wo sie lag.
    expect(ergebnis.ok).toBe(true);
    expect(db.entfernteDateien).toEqual([]);

    expect((await holeZurueck(kennungAus(ergebnis))).ok).toBe(true);
    for (const aufgabe of spaeter) await aufgabe();
    expect(db.entfernteDateien).not.toContain(`${NUTZER}/eingang/allein.pdf`);
    expect(zeile('allein')).toBeDefined();
  });
});

describe('Erst die Zeile, dann die Dateien (zweite Durchsicht, Punkt 3)', () => {
  it('behaelt beim Aufteilen die Datei, deren Zeile nicht zu loeschen war, und sagt, was schon geschah', async () => {
    dokument('A', ['B', 'C']);
    db.scheitert = (tabelle, art, _nutzlast, treffer) => (tabelle === 'beleg' && art === 'delete'
      && treffer.some((z) => z.id === 'C') ? 'Leitung weg' : null);
    expect(await teileAuf(db.als(), 'A', { entfernen: ['B', 'C'] })).toMatchObject({
      ok: false, code: 'serverfehler',
      erledigt: { entfernt: ['B'], abgespalten: [], geloest: [], neu_zu_lesen: [] },
    });
    // Vorher war die Datei von C schon weg, und C stand mit Lesung und ohne Datei da.
    expect(db.entfernteDateien).toEqual([`${NUTZER}/eingang/B.pdf`]);
    expect(zeile('C')).toMatchObject({ teil_von: 'A' });
    expect(lesungen('C')).toHaveLength(1);

    // Ein zweiter Aufruf nennt nur, was fehlt.
    db.scheitert = () => null;
    expect(await teileAuf(db.als(), 'A', { entfernen: ['B', 'C'] })).toMatchObject({ code: 'rumpf_ungueltig' });
    expect(await teileAuf(db.als(), 'A', { entfernen: ['C'] })).toMatchObject({ ok: true, entfernt: ['C'] });
    expect(zeile('A')).toMatchObject({ teil_von: null, seitenzahl: 1 });
    expect(db.entfernteDateien).toContain(`${NUTZER}/eingang/C.pdf`);
  });

  it('behaelt beim Entfernen eines Kopfes dessen Datei, wenn seine Zeile nicht zu loeschen war', async () => {
    dokument('A', ['B', 'C']);
    db.scheitert = (tabelle, art, _nutzlast, treffer) => (tabelle === 'beleg' && art === 'delete'
      && treffer.some((z) => z.id === 'A') ? 'Leitung weg' : null);
    expect(await entferneBeleg(db.als(), 'A')).toMatchObject({ ok: false, code: 'serverfehler' });
    expect(db.entfernteDateien).toEqual([]);
    expect(lesungen('A').length).toBeGreaterThan(0);
    // B und C sind geloest und bleiben es; ein zweiter Versuch entfernt nur noch A.
    expect(zeile('B')).toMatchObject({ teil_von: null });
    db.scheitert = () => null;
    expect(await entferneBeleg(db.als(), 'A')).toEqual({ ok: true, geloest: [], wiederherstellen: ZURUECK });
    expect(db.entfernteDateien).toEqual([`${NUTZER}/eingang/A.pdf`]);
  });

  it('entfernt die Zeile auch, wenn die Datei nicht zu loeschen ist, und nennt ihren Pfad im Protokoll', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    lege('allein', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    db.dateienScheitern = true;
    expect(await entferneBeleg(db.als(), 'allein')).toEqual({ ok: true, geloest: [], wiederherstellen: ZURUECK });
    expect(zeile('allein')).toBeUndefined();
    expect(protokoll).toHaveBeenCalledWith(expect.stringContaining(`${NUTZER}/eingang/allein.pdf`));
  });
});

describe('Altbestand: ein bestaetigtes Blatt in einem unbestaetigten Dokument (zweite Durchsicht, Punkt 4)', () => {
  // Vor ADR 0218 konnte ein bestaetigter Kopf zum Teil eines anderen Dokuments
  // werden. So sieht das aus: X ist Kopf und nicht bestaetigt, K haengt daran
  // und ist bestaetigt, S haengt daran und ist es nicht.
  beforeEach(() => {
    lege('X', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 3 });
    lies('X', ['# § 1 Mietsache'], { dokumentart: 'mietvertrag', feld_X: 'X' });
    lege('K', {
      dokumentart: 'mietvertrag', teil_von: 'X', seite: 2, vom_nutzer_geprueft: true,
      objekt_id: 'objekt-1', anschluss_grund: 'gliederung', original_dateiname: 'vertrag-erdgeschoss.pdf',
    });
    lies('K', ['# § 3 Miete'], { dokumentart: 'mietvertrag', feld_K: 'K' });
    vereinigt('K', { feld_K: 'K' });
    lege('S', { dokumentart: 'mietvertrag', teil_von: 'X', seite: 3, anschluss_grund: 'satzabbruch' });
    lies('S', ['# § 5 Schoenheitsreparaturen'], { dokumentart: 'mietvertrag', feld_S: 'S' });
    vereinigt('X', { feld_X: 'X', feld_K: 'K', feld_S: 'S' });
  });

  it('spaltet das bestaetigte Blatt ab, ohne seine Lesungen anzufassen', async () => {
    // Vorher: "Dieses Dokument ist bestaetigt" — X war es nicht, und aufteilen
    // liess sich das Dokument gar nicht.
    expect(await teileAuf(db.als(), 'X', { abspalten: ['K'] })).toEqual({
      ok: true, entfernt: [], abgespalten: ['K'], geloest: [], neu_zu_lesen: [], wiederherstellen: null,
    });
    expect(zeile('K')).toMatchObject({
      teil_von: null, seite: 1, seitenzahl: 1, vom_nutzer_geprueft: true, dokumentart: 'mietvertrag',
      anschluss_grund: VON_HAND_GELOEST,
    });
    expect(lesungen('K')).toHaveLength(2);
    expect(zeile('S')).toMatchObject({ teil_von: 'X', seite: 2 });
    expect(juengsteVereinigte('X').gelesen).not.toHaveProperty('feld_K');
  });

  it('entfernt ein anderes, unbestaetigtes Blatt', async () => {
    expect(await teileAuf(db.als(), 'X', { entfernen: ['S'] })).toMatchObject({ ok: true, entfernt: ['S'] });
    expect(zeile('S')).toBeUndefined();
    expect(zeile('K')).toMatchObject({ teil_von: 'X', seite: 2, vom_nutzer_geprueft: true });
  });

  it('entfernt das bestaetigte Blatt nicht und sagt, welches es ist', async () => {
    const vorher = JSON.stringify(db.tabellen);
    const ergebnis = await teileAuf(db.als(), 'X', { entfernen: ['K', 'S'] });
    expect(ergebnis).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(ergebnis.ok === false && ergebnis.meldung).toContain('vertrag-erdgeschoss.pdf');
    expect(JSON.stringify(db.tabellen)).toBe(vorher);
  });

  it('loest das bestaetigte Blatt, wenn der Kopf abgespalten wird, und laesst es gelesen', async () => {
    expect(await teileAuf(db.als(), 'X', { abspalten: ['X'] })).toEqual({
      ok: true, entfernt: [], abgespalten: ['X'], geloest: ['K', 'S'], neu_zu_lesen: ['S', 'X'], wiederherstellen: null,
    });
    expect(zeile('K')).toMatchObject({ teil_von: null, seite: 1, anschluss_grund: null, vom_nutzer_geprueft: true });
    expect(lesungen('K')).toHaveLength(2);
  });
});

// --- Die Liste nennt Vertraege nach dem Mieter (Issue #473) -----------------------

describe('Die Belegliste', () => {
  it('nennt Mietvertraege nach dem Mieter und holt dafuer nur die juengste Lesung', async () => {
    const mieter = (vorname: string, nachname: string) => ({
      dokumentart: 'mietvertrag', objekt_strasse: 'Beispielweg', objekt_hausnummer: '21',
      einheit_etage: '1. OG', mieter: [{ vorname, nachname }],
    });
    lege('v1', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    lies('v1', ['alt'], { dokumentart: 'mietvertrag' }, { vorschlag: { form: 'mietvertrag', mieter: 0 } });
    const juengste1 = lies('v1', ['neu'], mieter('Anna', 'Meier'), { vorschlag: { form: 'mietvertrag', mieter: 1 } });
    lege('v2', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1 });
    const juengste2 = lies('v2', ['neu'], mieter('Carla', 'Neu'), { vorschlag: { form: 'mietvertrag', mieter: 1 } });
    lege('r1', { dokumentart: 'rechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'rechnung' });
    lies('r1', ['Rechnung'], { dokumentart: 'rechnung', lieferant: 'Beispiel GmbH' }, { vorschlag: { form: 'rechnung' } });

    const liste = await listeBelege(db.als());
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    const name = (id: string) => liste.belege.find((b) => b.id === id)?.name;
    expect(name('v1')).toBe('Mietvertrag – Beispielweg 21 – Anna Meier');
    expect(name('v2')).toBe('Mietvertrag – Beispielweg 21 – Carla Neu');

    // `gelesen` kommt nur fuer die juengste Lesung der beiden Vertraege, nicht
    // mit allen Lesungen (#449).
    const mitGelesen = db.abfragen.filter((a) => a.tabelle === 'beleg_extraktion' && a.spalten.includes('gelesen'));
    expect(mitGelesen).toHaveLength(1);
    expect([...(mitGelesen[0].in ?? [])].sort()).toEqual([juengste1.id, juengste2.id].sort());
  });

  it('nennt ein Blatt, das der Server gerade noch einmal versucht, nicht gescheitert (Issue #944, Punkt 6)', async () => {
    const vor = (sekunden: number) => new Date(Date.now() - sekunden * 1000).toISOString();
    const gescheitert = (id: string) => lies(id, [], {}, {
      herkunft: 'modellfehler', fehler: 'Lesedienst: 429 Rate limit exceeded', vorschlag: null, erstellt_am: vor(10),
    });
    // Die Reihe laeuft seit 20 s, der erste Versuch scheiterte vor 10 s.
    lege('wartet', { erklaerte_art: 'mietvertrag', lesen_seit: vor(20), lesen_aufgegeben_am: null });
    gescheitert('wartet');
    // Dieselbe Lesung, aber die Reihe ist zu Ende: jeder Versuch scheiterte.
    lege('aufgegeben', { erklaerte_art: 'mietvertrag', lesen_seit: null, lesen_aufgegeben_am: vor(5) });
    gescheitert('aufgegeben');

    const liste = await listeBelege(db.als());
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    const beleg = (id: string) => liste.belege.find((b) => b.id === id);
    expect(beleg('wartet')).toMatchObject({ status: 'abgelegt', lesefehler: null });
    // Der naechste Versuch 30 s nach dem gescheiterten (ADR 0311, Punkt 3).
    expect(Date.parse(String(beleg('wartet')?.naechster_versuch)) - Date.parse(vor(10))).toBeGreaterThan(29_000);
    expect(beleg('aufgegeben')).toMatchObject({
      status: 'nicht_lesbar', lesefehler: lesefehlerMeldung(0), naechster_versuch: null,
    });
  });

  it('nennt ein gelesenes Dokument ohne Station "wird gelesen", bis es zusammengefuegt ist (ADR 0362, Punkt 6)', async () => {
    lege('offen', { seite: 1, seitenzahl: 1, dokumentart: 'rechnung' });
    lies('offen', ['Rechnung'], { dokumentart: 'rechnung' });
    lege('fertig', { seite: 1, seitenzahl: 1, dokumentart: 'rechnung', anschluss_grund: 'zusammengefuegt' });
    lies('fertig', ['Rechnung'], { dokumentart: 'rechnung' });
    // Was der Vermieter angefasst hat, wird nicht mehr zusammengefuegt und steht da.
    lege('notiz', { seite: 1, seitenzahl: 1, dokumentart: 'rechnung', notiz: 'schon gesehen' });
    lies('notiz', ['Rechnung'], { dokumentart: 'rechnung' });
    // Mit Station gilt das nicht.
    lege('station', { seite: 1, seitenzahl: 1, dokumentart: 'mietvertrag', erklaerte_art: 'mietvertrag' });
    lies('station', ['Vertrag'], { dokumentart: 'mietvertrag' });

    const liste = await listeBelege(db.als());
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    const beleg = (id: string) => liste.belege.find((b) => b.id === id);
    expect(beleg('offen')).toMatchObject({ status: 'abgelegt', liest_gerade: true });
    for (const id of ['fertig', 'notiz', 'station']) {
      expect(beleg(id)?.status, id).not.toBe('abgelegt');
      expect(beleg(id)?.liest_gerade, id).toBe(false);
    }
  });
});

describe('Der Seitenwechsel im Text einer Datei', () => {
  it('ist das Zeichen, das der Server zwischen die Seiten setzt', () => {
    // Ein Waechter gegen stilles Auseinanderlaufen: `gehoertDazu` sucht die
    // letzte Seite an genau diesem Zeichen.
    expect(SEITENWECHSEL).toBe('\f');
  });
});

// --- Die bestaetigte Art (ADR 0234, Issue #431) ------------------------------------

describe('Die bestaetigte Art (ADR 0234)', () => {
  const VERTRAG = '# Mietvertrag\n\nZwischen Vermieter und Mieterin Anna Meier.';

  /** Ein Blatt, das die Einordnung als `sonstiges` gelesen und dabei belassen hat. */
  function alsSonstigesGelesen(id: string, teil: Zeile = {}): void {
    lege(id, { dokumentart: 'sonstiges', seite: 1, seitenzahl: 1, ...teil });
    lies(id, [], {}, { herkunft: 'nur-eingeordnet', rohantwort: null, gelesen: null, vorschlag: null });
  }

  beforeEach(() => {
    modell.antworten.set('mietvertrag', antwort([VERTRAG], { dokumentart: 'sonstiges', mietbeginn: '2025-10-01' }));
    modell.antworten.set('rechnung', antwort(['Rechnung'], { dokumentart: 'rechnung', lieferant: 'Beispiel GmbH' }));
  });

  it('liest ein als sonstiges gelesenes Blatt einmal mit dem Vertragsbogen, ohne neue Einordnung', async () => {
    alsSonstigesGelesen('s');
    const ergebnis = await bestaetigeArt(db.als(), 's', { art: 'mietvertrag' });
    expect(ergebnis).toMatchObject({
      ok: true, beleg_id: 's', dokumentart: 'sonstiges', bestaetigte_art: 'mietvertrag',
      geltende_art: 'mietvertrag', lesen: 'neu_gelesen', lesefehler: null, kostenbeleg: false,
    });
    // Nur der zweite Durchgang, und nur einmal.
    expect(modell.gefragt).toEqual(['mietvertrag']);
    // Die gelesene Art bleibt, was die Einordnung gelesen hat -- auch wenn die
    // Gegenprobe des Vertragsbogens etwas anderes sagt.
    expect(zeile('s')).toMatchObject({ dokumentart: 'sonstiges', bestaetigte_art: 'mietvertrag' });
    expect(zeile('s')?.art_bestaetigt_am).toEqual(expect.any(String));
    // Die fruehere Lesung bleibt stehen, die neue ist die juengste.
    expect(lesungen('s').map((e) => (e.vorschlag as { form?: string } | null)?.form ?? null))
      .toEqual([null, 'mietvertrag']);
  });

  it('liest nicht, wenn der Fragebogen derselbe bleibt oder keiner ist', async () => {
    lege('r', { dokumentart: 'rechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'rechnung' });
    lies('r', ['Rechnung'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    expect(await bestaetigeArt(db.als(), 'r', { art: 'abschlagsrechnung' }))
      .toMatchObject({ ok: true, lesen: 'unveraendert', geltende_art: 'abschlagsrechnung', kostenbeleg: true });
    expect(await bestaetigeArt(db.als(), 'r', { art: 'sonstiges' }))
      .toMatchObject({ ok: true, lesen: 'unveraendert', geltende_art: 'sonstiges' });
    expect(modell.gefragt).toEqual([]);
    expect(lesungen('r')).toHaveLength(1);
  });

  it('weist unlesbar, eine Folgeseite, ein ungelesenes und ein uebernommenes Dokument ab', async () => {
    alsSonstigesGelesen('s');
    expect(await bestaetigeArt(db.als(), 's', { art: 'unlesbar' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'art' });
    expect(await bestaetigeArt(db.als(), 's', { art: 'quittung' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig' });

    dokument('K', ['F']);
    expect(await bestaetigeArt(db.als(), 'F', { art: 'mietvertrag' }))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich' });

    lege('u');
    expect(await bestaetigeArt(db.als(), 'u', { art: 'mietvertrag' }))
      .toMatchObject({ ok: false, code: 'zustand_unmoeglich' });

    alsSonstigesGelesen('mv');
    db.tabellen.mietverhaeltnis = [{ id: 'mv-1', beleg_id: 'mv' }];
    expect(await bestaetigeArt(db.als(), 'mv', { art: 'mietvertrag' }))
      .toMatchObject({ ok: false, code: 'bereits_bestaetigt' });

    alsSonstigesGelesen('fv', { frueherer_vertrag: true });
    expect(await nimmArtZurueck(db.als(), 'fv')).toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(modell.gefragt).toEqual([]);
  });

  it('laesst die Bestaetigung stehen, wenn das Lesen scheitert, und liest beim naechsten Anstoss', async () => {
    alsSonstigesGelesen('s');
    modell.antworten.set('mietvertrag', null);
    const ergebnis = await bestaetigeArt(db.als(), 's', { art: 'mietvertrag' });
    expect(ergebnis).toMatchObject({ ok: true, lesen: 'gescheitert', bestaetigte_art: 'mietvertrag' });
    expect(ergebnis.ok && ergebnis.lesefehler).toBe('Das Dokument ließ sich gerade nicht lesen.');
    expect(zeile('s')).toMatchObject({ bestaetigte_art: 'mietvertrag', dokumentart: 'sonstiges' });
    const liste = await listeBelege(db.als());
    expect(liste.ok && liste.belege.find((b) => b.id === 's')?.status).toBe('nicht_lesbar');
    // Auch die Liste gibt den Satz hinaus und nie den festgehaltenen Text (#782).
    expect(liste.ok && liste.belege.find((b) => b.id === 's')?.lesefehler).toBe(lesefehlerMeldung(0));

    // Der naechste Anstoss liest mit dem bestaetigten Fragebogen und ordnet
    // nicht noch einmal ein.
    modell.antworten.set('mietvertrag', antwort([VERTRAG], { dokumentart: 'mietvertrag' }));
    modell.gefragt.length = 0;
    const gelesen = await lieseBeleg(db.als(), 's');
    expect(gelesen).toMatchObject({
      ok: true, dokumentart: 'sonstiges', bestaetigte_art: 'mietvertrag', geltende_art: 'mietvertrag',
      widerspruch: false,
    });
    expect(modell.gefragt).toEqual(['mietvertrag']);

    // Und danach nicht noch einmal.
    modell.gefragt.length = 0;
    expect(await lieseBeleg(db.als(), 's')).toMatchObject({ ok: true });
    expect(modell.gefragt).toEqual([]);
  });

  it('liest ein Dokument aus mehreren Blaettern Blatt fuer Blatt neu, und die Kette bleibt', async () => {
    lege('A', { dokumentart: 'rechnung', seite: 1, seitenzahl: 3 });
    lies('A', ['Seite A'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    for (const [id, seite] of [['B', 2], ['C', 3]] as const) {
      lege(id, { dokumentart: 'sonstiges', teil_von: 'A', seite, anschluss_grund: 'satzabbruch' });
      lies(id, [`Seite ${id}`], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    }
    vereinigt('A', { dokumentart: 'rechnung' }).vorschlag = { form: 'rechnung' };

    const ergebnis = await bestaetigeArt(db.als(), 'A', { art: 'mietvertrag' });
    expect(ergebnis).toMatchObject({ ok: true, lesen: 'neu_gelesen', geltende_art: 'mietvertrag' });
    expect(modell.gefragt).toEqual(['mietvertrag', 'mietvertrag', 'mietvertrag']);
    // Die Kette bleibt, und die gelesene Art am Kopf auch.
    expect(zeile('B')).toMatchObject({ teil_von: 'A', seite: 2 });
    expect(zeile('C')).toMatchObject({ teil_von: 'A', seite: 3 });
    expect(zeile('A')).toMatchObject({ dokumentart: 'rechnung', seitenzahl: 3 });
    // Die vereinigte Lesung am Kopf ist neu und mit dem Vertragsbogen gebildet.
    expect((juengsteVereinigte('A').vorschlag as { form: string }).form).toBe('mietvertrag');
    expect(lesungen('B').at(-1)?.herkunft).toBe('modell');
  });

  it('legt keine neue Lesung ab, wenn ein Blatt scheitert, und haelt den Fehlversuch am Kopf fest', async () => {
    lege('A', { dokumentart: 'rechnung', seite: 1, seitenzahl: 2 });
    lies('A', ['Seite A'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    lege('B', { dokumentart: 'sonstiges', teil_von: 'A', seite: 2, anschluss_grund: 'satzabbruch' });
    lies('B', ['Seite B'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    vereinigt('A', { dokumentart: 'rechnung' }).vorschlag = { form: 'rechnung' };
    let aufrufe = 0;
    const echt = modell.antworten.get('mietvertrag');
    modell.antworten.set('mietvertrag', echt ?? null);
    vi.spyOn(modell.antworten, 'get').mockImplementation((bogen: string) => {
      if (bogen !== 'mietvertrag') return undefined;
      aufrufe += 1;
      return aufrufe === 2 ? null : echt;
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(await bestaetigeArt(db.als(), 'A', { art: 'mietvertrag' }))
      .toMatchObject({ ok: true, lesen: 'gescheitert' });
    expect(lesungen('B')).toHaveLength(1);
    expect(lesungen('A').at(-1)).toMatchObject({ fehler: 'Nachbau: abgesagt' });
  });

  it('verlangt beim Weg aus einem Sperrfach in eine Art mit Kosten den Satz der Sperre', async () => {
    lege('e', { dokumentart: 'eigene_abrechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'betriebskostenabrechnung' });
    lies('e', ['Abrechnung'], { dokumentart: 'eigene_abrechnung' }, { vorschlag: { form: 'eigene_abrechnung' } });
    db.tabellen.upload_abschluss.push({ stufe: 'betriebskostenabrechnung', benutzer_id: NUTZER });

    const ohne = await bestaetigeArt(db.als(), 'e', { art: 'rechnung' });
    expect(ohne).toMatchObject({ ok: false, code: 'sperrfach_verlassen', feld: 'sperrfach_gesehen' });
    expect(!ohne.ok && ohne.meldung).toEqual(expect.stringContaining('Daraus entsteht keine Kostenzeile'));
    expect(zeile('e')?.bestaetigte_art ?? null).toBeNull();

    expect(await bestaetigeArt(db.als(), 'e', { art: 'rechnung', sperrfach_gesehen: true }))
      .toMatchObject({ ok: true, geltende_art: 'rechnung', kostenbeleg: true, lesen: 'neu_gelesen' });
    expect(modell.gefragt).toEqual(['rechnung']);
  });

  it('nimmt die Bestaetigung zurueck und liest mit dem Fragebogen der gelesenen Art', async () => {
    lege('r', { dokumentart: 'rechnung', seite: 1, seitenzahl: 1 });
    lies('r', ['Rechnung'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    await bestaetigeArt(db.als(), 'r', { art: 'mietvertrag' });
    expect(modell.gefragt).toEqual(['mietvertrag']);

    const zurueck = await nimmArtZurueck(db.als(), 'r');
    expect(zurueck).toMatchObject({
      ok: true, bestaetigte_art: null, art_bestaetigt_am: null, geltende_art: 'rechnung', lesen: 'neu_gelesen',
    });
    expect(modell.gefragt).toEqual(['mietvertrag', 'rechnung']);
    expect(zeile('r')).toMatchObject({ bestaetigte_art: null, art_bestaetigt_am: null, dokumentart: 'rechnung' });

    // Ein zweites Mal geschieht nichts.
    expect(await nimmArtZurueck(db.als(), 'r')).toMatchObject({ ok: true, lesen: 'unveraendert' });
    expect(modell.gefragt).toEqual(['mietvertrag', 'rechnung']);
  });

  it('fuehrt in der Liste die drei Arten, und nach der geltenden kostenbeleg und Namen', async () => {
    alsSonstigesGelesen('s');
    await bestaetigeArt(db.als(), 's', { art: 'mietvertrag' });
    const liste = await listeBelege(db.als());
    expect(liste.ok).toBe(true);
    if (!liste.ok) return;
    const b = liste.belege.find((x) => x.id === 's');
    expect(b).toMatchObject({
      dokumentart: 'sonstiges', bestaetigte_art: 'mietvertrag', geltende_art: 'mietvertrag',
      kostenbeleg: false, status: 'im_eingang',
    });
    expect(b?.name.startsWith('Mietvertrag')).toBe(true);
  });

  it('nennt ein bestaetigtes Blatt, dessen Lesung noch zum alten Fragebogen gehoert, noch nicht gelesen', async () => {
    // Der Stand, wenn das Lesen nach dem Setzen der Art abbrach.
    alsSonstigesGelesen('s', { bestaetigte_art: 'mietvertrag', art_bestaetigt_am: '2026-09-30T10:00:00Z' });
    const liste = await listeBelege(db.als());
    expect(liste.ok && liste.belege.find((x) => x.id === 's')?.status).toBe('abgelegt');
  });

  it('beantwortet den Widerspruch zur Stufe mit der Bestaetigung', async () => {
    lege('r', { dokumentart: 'rechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'mietvertrag' });
    lies('r', ['Rechnung'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    expect(await lieseBeleg(db.als(), 'r')).toMatchObject({ ok: true, widerspruch: true });
    await bestaetigeArt(db.als(), 'r', { art: 'rechnung' });
    expect(await lieseBeleg(db.als(), 'r')).toMatchObject({ ok: true, widerspruch: false, geltende_art: 'rechnung' });
  });

});

// --- Die bestaetigte Art entscheidet kostenbeleg (Lasse, 2026-09-30) ---------------

describe('Die bestaetigte Art entscheidet kostenbeleg ohne Rueckfall auf die Stufe', () => {
  it('faellt bei einer Lesung, die nichts behauptet, auf die Stufe zurueck, bei einer bestaetigten Art nicht', () => {
    expect(istKostenbeleg('sonstiges', 'rechnung')).toBe(true);
    expect(istKostenbeleg('sonstiges', 'rechnung', true)).toBe(false);
    expect(istKostenbeleg('rechnung', 'mietvertrag', true)).toBe(true);
    expect(istKostenbeleg('mietvertrag', 'rechnung', true)).toBe(false);
    expect(istKostenbeleg('eigene_abrechnung', 'rechnung', true)).toBe(false);
    // Der Wirtschaftsplan in der Stufe Rechnungen, gelesen und bestaetigt
    // (ADR 0250, Punkt 4); erst als Hausgeldabrechnung bestaetigt traegt er
    // Kosten (Punkt 5).
    expect(istKostenbeleg('wirtschaftsplan', 'rechnung')).toBe(false);
    expect(istKostenbeleg('wirtschaftsplan', 'rechnung', true)).toBe(false);
    expect(istKostenbeleg('hausgeldabrechnung', 'rechnung', true)).toBe(true);
  });

  it('nimmt eine als sonstiges bestaetigte Rechnung aus den Kostenbelegen', async () => {
    lege('r', { dokumentart: 'rechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'rechnung' });
    lies('r', ['Rechnung'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    expect(await bestaetigeArt(db.als(), 'r', { art: 'sonstiges' }))
      .toMatchObject({ ok: true, geltende_art: 'sonstiges', kostenbeleg: false });
    const liste = await listeBelege(db.als());
    expect(liste.ok && liste.belege.find((b) => b.id === 'r')?.kostenbeleg).toBe(false);

    // Und zurueck: als Rechnung bestaetigt, wieder einer.
    expect(await bestaetigeArt(db.als(), 'r', { art: 'rechnung' }))
      .toMatchObject({ ok: true, kostenbeleg: true });
  });

  it('macht ein als Mietvertrag gelesenes Blatt, als Rechnung bestaetigt, zum Kostenbeleg', async () => {
    lege('m', { dokumentart: 'mietvertrag', seite: 1, seitenzahl: 1, erklaerte_art: 'mietvertrag' });
    lies('m', ['Vertrag'], { dokumentart: 'mietvertrag' });
    // Ein Mietvertrag ist ein Sperrfach: erst mit dem Satz der Sperre.
    expect(await bestaetigeArt(db.als(), 'm', { art: 'rechnung' }))
      .toMatchObject({ ok: false, code: 'sperrfach_verlassen' });
    expect(await bestaetigeArt(db.als(), 'm', { art: 'rechnung', sperrfach_gesehen: true }))
      .toMatchObject({ ok: true, kostenbeleg: true });
  });

  it('bestaetigt keinen gepruefften Kostenbeleg und keinen mit Kostenzeilen auf eine andere Art um', async () => {
    lege('g', {
      dokumentart: 'rechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'rechnung',
      objekt_id: 'haus', vom_nutzer_geprueft: true, bruttobetrag_cent: 11_900,
    });
    lies('g', ['Rechnung'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    expect(await bestaetigeArt(db.als(), 'g', { art: 'sonstiges' }))
      .toMatchObject({ ok: false, code: 'bereits_bestaetigt' });

    lege('k', { dokumentart: 'rechnung', seite: 1, seitenzahl: 1, erklaerte_art: 'rechnung' });
    lies('k', ['Rechnung'], { dokumentart: 'rechnung' }, { vorschlag: { form: 'rechnung' } });
    db.tabellen.kostenposition.push({ id: 'kp-1', beleg_id: 'k' });
    expect(await bestaetigeArt(db.als(), 'k', { art: 'sonstiges' }))
      .toMatchObject({ ok: false, code: 'bereits_bestaetigt' });
    expect(zeile('g')?.bestaetigte_art ?? null).toBeNull();
    expect(zeile('k')?.bestaetigte_art ?? null).toBeNull();
  });
});
