// Ein Nachbau der Datenbank im Speicher, fuer die Faelle des Zusammenfuegens
// (ADR 0278). Abgeschrieben aus lib/server/__tests__/dokumentgrenzen.test.ts,
// dort inline und an den Faellen jener Datei; hier fuer sich, damit die
// Faelle des Zusammenfuegens die Pruefregeln der Tabelle `beleg` (Migration
// 0034, 0019, 0047, 0066) genauso einhalten muessen. Keine Testdatei.

import { randomUUID } from 'node:crypto';
import type { Angemeldet } from '@/lib/server/supabase';

export const NUTZER = 'nutzer-nachbau';
export const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a]);

// --- Der Nachbau der Datenbank -----------------------------------------------

export type Zeile = Record<string, unknown>;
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

export class Nachbau {
  tabellen: Record<string, Zeile[]> = {
    beleg: [], beleg_extraktion: [], upload_abschluss: [], objekt: [], einheit: [],
    kostenposition: [], kostenart: [], kostenposition_einheit: [],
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

  loesche(tabelle: string, weg: Zeile[]): void {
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
  /** Wie Postgres: null ist nie kleiner. Fuer Zeitpunkte als Zeichenkette (ADR 0311, `lesen_seit`). */
  lt(s: string, w: string): this { this.filter.push((z) => (z[s] ?? null) !== null && String(z[s]) < w); return this; }
  not(s: string, op: 'is', w: null): this {
    if (op !== 'is' || w !== null) throw new Error(`Nachbau kennt not.${op}.${String(w)} nicht`);
    this.filter.push((z) => (z[s] ?? null) !== null);
    return this;
  }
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
      const regel = this.tabelle === 'beleg' ? verletzt(neu) : null;
      if (regel) return verletzung(regel);
      alle.push(neu);
      zeilen = [mitGeltenderArt(this.tabelle, neu)];
    } else if (this.art === 'update') {
      const neu = treffer.map((z) => ({ ...z, ...this.nutzlast }));
      for (const z of neu) {
        const regel = this.tabelle === 'beleg' ? verletzt(z) : null;
        if (regel) return verletzung(regel);
      }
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

    // Eine Auswahl mit Pfad in eine JSON-Spalte (`alias:vorschlag->>form`)
    // liefert wie PostgREST nur die genannten Teile. Ohne Pfad bleibt es bei
    // der ganzen Zeile, wie bisher.
    if (this.art === 'select' && this.spalten.includes('->')) zeilen = zeilen.map((z) => projiziere(z, this.spalten));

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


/** Die Auswahl `a, b:c->d->>e` auf eine Zeile, wie PostgREST: `->>` gibt Text, `->` den Wert. */
function projiziere(z: Zeile, spalten: string): Zeile {
  const raus: Zeile = {};
  for (const teil of spalten.split(',').map((t) => t.trim()).filter(Boolean)) {
    const doppel = teil.indexOf(':');
    const alias = doppel >= 0 ? teil.slice(0, doppel) : null;
    const pfad = doppel >= 0 ? teil.slice(doppel + 1) : teil;
    const schritte = pfad.split(/->>?/);
    let wert: unknown = z[schritte[0]];
    for (const k of schritte.slice(1)) wert = wert !== null && typeof wert === 'object' ? (wert as Zeile)[k] : undefined;
    if (pfad.includes('->>') && wert !== undefined && wert !== null && typeof wert !== 'string') wert = JSON.stringify(wert);
    raus[alias ?? schritte[schritte.length - 1]] = wert ?? null;
  }
  return raus;
}
