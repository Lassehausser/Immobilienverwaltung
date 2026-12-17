// Die rohe Antwort der Datenbank erreicht den Vermieter nicht (Issue #348).
//
// Unter `serverfehler` stehen an rund 180 Stellen Saetze mit der Meldung des
// Treibers darin. `antwortFehler` ist die eine Stelle, durch die jede Absage
// nach aussen geht; dort wird sie ersetzt. Die Ursache geht ins Protokoll.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  absage, antwortFehler, fehler, istVoruebergehend, mitUrsache, REGEL_MELDUNG, SERVERFEHLER_MELDUNG, siehtRohAus,
  UHRVERSATZ_MELDUNG,
} from '@/lib/server/supabase';
import { freigabeAbgewiesen } from '@/lib/server/schnappschuss';

afterEach(() => vi.restoreAllMocks());

describe('antwortFehler', () => {
  it('ersetzt die Meldung eines Serverfehlers und behaelt Code und Status', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    const roh = "Mitvermietetes lesen: Could not find the table 'public.mietsache' in the schema cache";
    const antwort = antwortFehler(fehler('serverfehler', roh));
    expect(antwort.status).toBe(500);
    const rumpf = await antwort.json();
    // Ein fehlender Teil des Schemas bleibt: Neuladen hilft nicht (#798, B4).
    expect(rumpf).toEqual({ ok: false, code: 'serverfehler', meldung: SERVERFEHLER_MELDUNG, voruebergehend: false });
    expect(JSON.stringify(rumpf)).not.toContain('schema cache');
    // Wer den Fehler sucht, findet ihn im Protokoll.
    expect(protokoll).toHaveBeenCalledWith(`serverfehler: ${roh}`);
  });

  it('behaelt weitere Felder einer Absage', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const antwort = antwortFehler({ ...fehler('serverfehler', 'Ablage: timeout'), beleg_id: 'b-1' } as never);
    expect(await antwort.json()).toMatchObject({ beleg_id: 'b-1', meldung: SERVERFEHLER_MELDUNG, voruebergehend: true });
  });

  it('laesst jeden anderen Code mit seinem Satz stehen', async () => {
    const antwort = antwortFehler(fehler('angaben_unvollstaendig', 'Der Mietbeginn fehlt.', 'beginn'));
    expect(antwort.status).toBe(422);
    expect(await antwort.json()).toEqual({
      ok: false, code: 'angaben_unvollstaendig', meldung: 'Der Mietbeginn fehlt.', feld: 'beginn',
    });
  });

  it('sagt dem Vermieter, dass es nicht an ihm liegt, und verspricht kein Neuladen', () => {
    expect(SERVERFEHLER_MELDUNG).toBe('Beim Server ist etwas schiefgegangen, nicht bei Ihren Angaben.');
  });

  it('sagt, ob ein neuer Versuch helfen kann (ADR 0334, Schritt 3)', () => {
    expect(istVoruebergehend('Objekte lesen: TypeError: fetch failed')).toBe(true);
    expect(istVoruebergehend('Ablage: ECONNRESET')).toBe(true);
    expect(istVoruebergehend('Lesen: 503 Service Unavailable')).toBe(true);
    expect(istVoruebergehend('Pruefung: column abrechnung.foo does not exist')).toBe(false);
    expect(istVoruebergehend('PDF: ENOENT: no such file or directory, open sRGB.icc')).toBe(false);
    expect(istVoruebergehend('Etwas ganz anderes')).toBeNull();
  });

  it('laesst eine Stelle, die es weiss, selbst sagen, dass ein neuer Versuch hilft', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const f = { ...fehler('serverfehler', 'Verbinden: die Dokumente haben sich dazwischen geändert'), voruebergehend: true };
    expect(await antwortFehler(f).json()).toMatchObject({ meldung: SERVERFEHLER_MELDUNG, voruebergehend: true });
  });
});

// Eine Datenbankregel, die die Eingabe abweist, ist kein Serverfehler (#630).
// Die Meldungen unten sind der Wortlaut von Postgres, wie er ueber
// `fehler('serverfehler', `...: ${error.message}`)` ankommt.
describe('antwortFehler bei einer verletzten Datenbankregel', () => {
  const faelle = [
    ['check', 'Mietverhaeltnis aendern: new row for relation "mietverhaeltnis" violates check constraint "mv_ende_nach_beginn"', REGEL_MELDUNG.pruefung],
    ['unique', 'Abrechnung anlegen: duplicate key value violates unique constraint "ea_je_wohnung_und_zeitraum_einmal"', REGEL_MELDUNG.doppelt],
    ['exclusion', 'Stufe anlegen: conflicting key value violates exclusion constraint "km_keine_ueberlappung"', REGEL_MELDUNG.ueberschneidung],
  ] as const;

  for (const [art, roh, satz] of faelle) {
    it(`meldet eine ${art}-Regel als regel_verletzt mit 422 und eigenem Satz`, async () => {
      const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
      const antwort = antwortFehler(fehler('serverfehler', roh));
      expect(antwort.status).toBe(422);
      const rumpf = await antwort.json();
      expect(rumpf).toEqual({ ok: false, code: 'regel_verletzt', meldung: satz });
      expect(rumpf.meldung).not.toContain('nicht bei Ihren Angaben');
      expect(JSON.stringify(rumpf)).not.toContain('constraint');
      expect(protokoll).toHaveBeenCalledWith(`regel_verletzt: ${roh}`);
    });
  }

  it('behaelt weitere Felder', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const roh = 'x: duplicate key value violates unique constraint "ea_je_beleg_einmal"';
    const antwort = antwortFehler({ ...fehler('serverfehler', roh), beleg_id: 'b-1' } as never);
    expect(await antwort.json()).toMatchObject({ beleg_id: 'b-1', code: 'regel_verletzt' });
  });

  it('laesst Fremdschluessel und fehlende Pflichtspalten Serverfehler bleiben', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const roh of [
      'x: insert or update on table "beleg" violates foreign key constraint "beleg_objekt_id_fkey"',
      'x: null value in column "objekt_id" of relation "beleg" violates not-null constraint',
    ]) {
      const antwort = antwortFehler(fehler('serverfehler', roh));
      expect(antwort.status).toBe(500);
      expect((await antwort.json()).code).toBe('serverfehler');
    }
  });
});

describe('antwortFehler bei Zeitraum und Datum, die Postgres vor der Regel abweist', () => {
  it('meldet einen umgedrehten Zeitraum (22000) als Regel', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const roh = 'Stufen schreiben: range lower bound must be less than or equal to range upper bound';
    const rumpf = await antwortFehler(fehler('serverfehler', roh)).json();
    expect(rumpf).toEqual({ ok: false, code: 'regel_verletzt', meldung: REGEL_MELDUNG.pruefung });
  });

  it('meldet ein Datum, das es nicht gibt (22008, 22007), mit eigenem Satz', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const roh of [
      'x: date/time field value out of range: "2026-04-31"',
      'x: invalid input syntax for type date: "31.04.2026"',
    ]) {
      const rumpf = await antwortFehler(fehler('serverfehler', roh)).json();
      expect(rumpf).toEqual({ ok: false, code: 'regel_verletzt', meldung: REGEL_MELDUNG.datum });
    }
  });
});

// Issue #944, Punkt 5: ein frisches Anmeldezeichen, das die Datenbank auch
// nach der Wiederholung noch fuer eines aus der Zukunft haelt.
describe('antwortFehler bei einem Zeichen aus der Zukunft', () => {
  it('antwortet 503 statt 500, damit die Oberflaeche es noch einmal versucht', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    const roh = 'Beleg nachschlagen: JWT issued at future';
    const antwort = antwortFehler(fehler('serverfehler', roh));
    expect(antwort.status).toBe(503);
    expect(await antwort.json()).toEqual({
      ok: false, code: 'anmeldedienst_nicht_erreichbar', meldung: UHRVERSATZ_MELDUNG, voruebergehend: true,
    });
    expect(protokoll).toHaveBeenCalledWith(`serverfehler: ${roh}`);
  });

  it('laesst ein abgelaufenes Zeichen den Serverfehler bleiben', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(antwortFehler(fehler('serverfehler', 'Beleg nachschlagen: JWT expired')).status).toBe(500);
  });
});

// Issue #1176, Punkt 1: auch unter einem anderen Code als `serverfehler`
// gingen rohe Meldungen hinaus, mit Namen von Bedingungen, Tabellen und
// Speicherpfaden samt Konto- und Objektkennung.
describe('antwortFehler bei roher Meldung unter anderem Code', () => {
  const pfad = 'Datei verschieben: Object not found: 5f1c0000-0000-4000-8000-000000000001/eingang/b-1.pdf';

  it('ersetzt eine Absage der Ablage ohne Kennung und behaelt Code und Status', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    const antwort = antwortFehler(fehler('ablage_gescheitert', pfad));
    expect(antwort.status).toBe(502);
    const rumpf = await antwort.json();
    expect(rumpf).toMatchObject({ ok: false, code: 'ablage_gescheitert', meldung: SERVERFEHLER_MELDUNG });
    expect(JSON.stringify(rumpf)).not.toContain('eingang');
    expect(protokoll).toHaveBeenCalledWith(`ablage_gescheitert: ${pfad}`);
  });

  it('ersetzt die Meldung von Postgres unter jedem Code ohne Kennung', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const roh = 'new row for relation "abrechnung" violates check constraint "abrechnung_status_check"';
    const rumpf = await antwortFehler(fehler('zustand_unmoeglich', roh)).json();
    expect(rumpf.meldung).toBe(SERVERFEHLER_MELDUNG);
    expect(rumpf.code).toBe('zustand_unmoeglich');
  });

  it('laesst einen Satz aus dem Katalog stehen und schreibt die Ursache nur ins Protokoll', async () => {
    const protokoll = vi.spyOn(console, 'error').mockImplementation(() => {});
    const f = mitUrsache(absage('ablage_gescheitert', 'zuordnung_nicht_geaendert', {}), pfad);
    // Kopiert, wie die Stellen es tun: die Ursache reist mit, nach aussen nie.
    const rumpf = await antwortFehler({ ...f, beleg_id: 'b-1' } as never).json();
    expect(rumpf).toEqual({
      ok: false, code: 'ablage_gescheitert', kennung: 'zuordnung_nicht_geaendert', werte: {}, beleg_id: 'b-1',
      meldung: 'Die Zuordnung ist nicht geändert, weil sich die Datei des Dokuments gerade nicht verschieben ließ.',
    });
    expect(protokoll).toHaveBeenCalledWith(`zuordnung_nicht_geaendert: ${pfad}`);
  });

  it('erkennt die rohen Antworten und keinen deutschen Satz', () => {
    expect(siehtRohAus('duplicate key value violates unique constraint "x"')).toBe(true);
    expect(siehtRohAus('JWT expired')).toBe(true);
    expect(siehtRohAus('Die Ablage war nicht erreichbar (ECONNREFUSED).')).toBe(true);
    expect(siehtRohAus('Der Mietbeginn fehlt.')).toBe(false);
    expect(siehtRohAus('Diese Abrechnung ist schon versendet.')).toBe(false);
  });
});

describe('Der Freigabeweg sagt, was die Datenbank abweist, mit Kennung', () => {
  // mitUrsache schreibt die Ursache gleich auf die Konsole.
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });

  it('nennt offene Ergebnisse mit ihrer Zahl', () => {
    const f = freigabeAbgewiesen('Es sind noch 2 Ergebnisse nicht freigegeben. Eine Abrechnung wird geprueft, wenn jedes einzelne gelesen ist.');
    expect(f).toMatchObject({ code: 'zustand_unmoeglich', kennung: 'ergebnisse_nicht_freigegeben', werte: { anzahl: 2 } });
    expect(f.meldung).toBe('2 Ergebnisse dieser Abrechnung sind noch nicht freigegeben.');
  });

  it('nennt den Zustand in Worten statt seines Namens', () => {
    const f = freigabeAbgewiesen('Aus dem Zustand versendet geht es nicht nach geprueft. Moeglich waere: versendet, ersetzt.');
    expect(f.kennung).toBe('abrechnung_im_zustand');
    expect(f.meldung).toBe('Diese Abrechnung ist schon versendet.');
  });

  it('faellt sonst auf einen allgemeinen Satz zurueck, nie auf die Meldung', () => {
    const f = freigabeAbgewiesen('permission denied for table abrechnung');
    expect(f.kennung).toBe('zustand_nicht_geaendert');
    expect(f.meldung).not.toContain('abrechnung_');
  });
});
