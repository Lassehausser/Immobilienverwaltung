// Schreiben in einem Zug. ADR 0397, Issue #700.
//
// Ein Ablauf, der ueber mehrere Tabellen schreibt, sammelt hier seine
// Schritte, statt jeden einzeln ueber PostgREST zu schicken, und schickt sie am
// Ende als einen Aufruf an eine Datenbankfunktion (Migration 0139). Dort laufen
// sie in einer Transaktion: alles oder nichts. Bis zum 2026-10-18 stand nach
// einem Abbruch der Bestand halb geschrieben da.
//
// **Hier wird nichts entschieden.** Was zu schreiben ist, entscheidet der
// Ablauf, der die Schritte sammelt: er liest vorher, prueft und sagt ab, mit
// denselben Saetzen wie bisher. Jeder Schritt traegt den Halbsatz, mit dem der
// Ablauf frueher einen gescheiterten Einzelschritt meldete ("Kaltmiete
// anlegen"), damit die Absage dieselbe bleibt.
//
// **Kennungen vergibt der Server vorher** (`neueKennung`). Ein spaeterer
// Schritt zeigt auf eine Zeile, die erst ein frueherer anlegt -- die Mieter auf
// ihr Mietverhaeltnis, die Betraege einer Sache auf ihre Stufe --, und vor dem
// Aufruf gibt es keine Antwort, aus der die Kennung kaeme.

import { randomUUID } from 'node:crypto';
import { fehler, type Angemeldet } from './supabase.ts';
import type { Json } from '../database.types.ts';
import type { Fehler } from '../vertrag.ts';

/** Die Rahmen aus Migration 0139, je Ablauf einer, mit seinen Tabellen. */
export type Schreibweg = 'speichere_mietverhaeltnisse' | 'nimm_bestaetigung_zurueck';

type Wert = string | number | boolean | null;

/** `{ spalte: wert }`: gleich; eine Liste heisst "einer davon", null "leer". Alle Teile zusammen. */
export type Bedingung = Readonly<Record<string, Wert | readonly Wert[]>>;

export type Schritt =
  | { art: 'anlegen'; tabelle: string; zeilen: Record<string, unknown>[] }
  | { art: 'aendern'; tabelle: string; werte: Record<string, unknown>; wo: Bedingung; mindestens?: number }
  | { art: 'entfernen'; tabelle: string; wo: Bedingung; mindestens?: number };

/** Ein gesammelter Schritt und wie sein Scheitern heisst. */
type Eintrag = {
  schritt: Schritt;
  /** Der Halbsatz vor der Ursache, etwa "Mieter zuordnen". */
  wozu: string;
  /** Ob ein Scheitern hier die Ueberschneidung zweier Mietverhaeltnisse sein kann. */
  ueberschneidung?: boolean;
};

/** Woran ein Zug gescheitert ist. */
export type Zugfehler = {
  ok: false;
  /** Der Halbsatz des Schritts, oder `Speichern`, wenn der Aufruf selbst scheiterte. */
  wozu: string;
  /** Der Zustand von Postgres, etwa 23P01, oder der Code von PostgREST. */
  code: string | null;
  /** Der Satz von Postgres oder PostgREST, unveraendert. */
  meldung: string;
  ueberschneidung: boolean;
  /** Ab 1; null, wenn der Aufruf selbst scheiterte. */
  schritt: number | null;
};

export type Zugergebnis = { ok: true; zeilen: number[] } | Zugfehler;

/** Eine neue Kennung fuer eine Zeile, die erst der Zug anlegt. */
export function neueKennung(): string {
  return randomUUID();
}

/** Ein Schritt in der Form, die Migration 0139 liest. Rein, damit es ohne Datenbank pruefbar ist. */
function alsJson(schritt: Schritt): Json {
  return JSON.parse(JSON.stringify(schritt)) as Json;
}

/**
 * Die Schritte eines Zugs, in der Reihenfolge, in der sie laufen.
 *
 * Leere Schritte -- anlegen ohne Zeilen -- fallen gleich weg; sie haetten
 * frueher auch keinen Aufruf ausgeloest.
 */
export class Schreibplan {
  private readonly eintraege: Eintrag[] = [];

  constructor(readonly angemeldet: Angemeldet) {}

  get leer(): boolean {
    return this.eintraege.length === 0;
  }

  /** Die gesammelten Schritte. Fuer die Faelle. */
  get schritte(): readonly Schritt[] {
    return this.eintraege.map((e) => e.schritt);
  }

  anlegen(tabelle: string, zeilen: readonly Record<string, unknown>[], wozu: string, ueberschneidung = false): void {
    if (zeilen.length === 0) return;
    this.eintraege.push({ schritt: { art: 'anlegen', tabelle, zeilen: [...zeilen] }, wozu, ueberschneidung });
  }

  aendern(
    tabelle: string, werte: Record<string, unknown>, wo: Bedingung, wozu: string,
    zusatz: { mindestens?: number; ueberschneidung?: boolean } = {},
  ): void {
    if (Object.keys(werte).length === 0) return;
    this.eintraege.push({
      schritt: {
        art: 'aendern', tabelle, werte, wo,
        ...(zusatz.mindestens !== undefined ? { mindestens: zusatz.mindestens } : {}),
      },
      wozu,
      ueberschneidung: zusatz.ueberschneidung ?? false,
    });
  }

  entfernen(tabelle: string, wo: Bedingung, wozu: string): void {
    // Eine leere Liste trifft nichts; frueher stand davor jeweils `if (x.length)`.
    if (Object.values(wo).some((w) => Array.isArray(w) && w.length === 0)) return;
    this.eintraege.push({ schritt: { art: 'entfernen', tabelle, wo }, wozu });
  }

  /**
   * Schickt alle Schritte in einem Aufruf. Ohne Schritte kein Aufruf.
   *
   * Scheitert der Aufruf selbst -- die Leitung, ein Zeitlimit, ein fehlendes
   * Recht --, ist nichts geschrieben: entweder kam er nicht an, oder die
   * Transaktion fiel als Ganzes.
   */
  async ausfuehren(weg: Schreibweg): Promise<Zugergebnis> {
    if (this.eintraege.length === 0) return { ok: true, zeilen: [] };
    let antwort: { data: unknown; error: { code?: string; message: string } | null };
    try {
      antwort = await this.angemeldet.client.rpc(weg, { schritte: this.eintraege.map((e) => alsJson(e.schritt)) });
    } catch (f) {
      return {
        ok: false, wozu: 'Speichern', code: null, meldung: f instanceof Error ? f.message : String(f),
        ueberschneidung: false, schritt: null,
      };
    }
    if (antwort.error) {
      // 23503 an dieser Stelle: ein aufgeschobener Fremdschluessel (Migration
      // 0058) prueft erst beim Abschluss der Transaktion, also nach dem Rumpf
      // der Funktion und ausserhalb ihres Fangs. Welcher Schritt es war, weiss
      // dann niemand mehr; geschrieben ist trotzdem nichts.
      return {
        ok: false,
        wozu: antwort.error.code === '23503' ? 'Speichern, Verweis beim Abschluss' : 'Speichern',
        code: antwort.error.code ?? null, meldung: antwort.error.message,
        ueberschneidung: false, schritt: null,
      };
    }
    return deuteAntwort(antwort.data, this.eintraege);
  }
}

/** Was die Funktion zurueckgibt, gelesen. Rein. */
export function deuteAntwort(
  daten: unknown,
  eintraege: readonly Pick<Eintrag, 'wozu' | 'ueberschneidung'>[],
): Zugergebnis {
  const d = (daten ?? {}) as { ok?: unknown; zeilen?: unknown; schritt?: unknown; code?: unknown; meldung?: unknown };
  if (d.ok === true && Array.isArray(d.zeilen)) {
    return { ok: true, zeilen: d.zeilen.map((n) => Number(n)) };
  }
  const nr = typeof d.schritt === 'number' && d.schritt >= 1 ? d.schritt : null;
  const eintrag = nr !== null ? eintraege[nr - 1] : undefined;
  return {
    ok: false,
    wozu: eintrag?.wozu ?? 'Speichern',
    code: typeof d.code === 'string' ? d.code : null,
    meldung: typeof d.meldung === 'string' ? d.meldung : 'Die Datenbank hat ohne Ergebnis geantwortet.',
    ueberschneidung: eintrag?.ueberschneidung ?? false,
    schritt: nr,
  };
}

/** Die Absage zu einem gescheiterten Zug, wie die Ablaeufe sie frueher je Schritt gaben. */
export function absageZu(z: Zugfehler): Fehler {
  return fehler('serverfehler', `${z.wozu}: ${z.meldung}`);
}
