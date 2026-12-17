// Schreiben in einem Zug. ADR 0397, Issue #700.
//
// Ohne Datenbank: was ein Plan sammelt, was er schickt, und wie er die
// Antwort der Funktion aus Migration 0139 liest. Dass die Funktion selbst ganz
// oder gar nicht schreibt und keine fremde Zeile trifft, pruefen die Faelle
// unter "In einem Zug" in tests/isolation.test.ts gegen die echte Datenbank.
//
// Dazu eine Wache: jede Tabelle, in die ein Ablauf seine Schritte legt, steht
// in der Liste seines Rahmens in der Migration. Sonst bricht der Zug zur
// Laufzeit mit "gehoert nicht zu diesem Schreibweg" ab, und kein Test ohne
// Datenbank saehe es.

import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { absageZu, deuteAntwort, neueKennung, Schreibplan } from '@/lib/server/schreibplan';
import type { Angemeldet } from '@/lib/server/supabase';

function mitRpc(antwort: (weg: string, args: unknown) => { data: unknown; error: { code?: string; message: string } | null }) {
  const aufrufe: { weg: string; args: unknown }[] = [];
  const client = {
    rpc: async (weg: string, args: unknown) => { aufrufe.push({ weg, args }); return antwort(weg, args); },
  };
  return { angemeldet: { client, benutzerId: 'n1', email: '', token: '' } as unknown as Angemeldet, aufrufe };
}

describe('Ein Schreibplan sammelt', () => {
  it('in der Reihenfolge, ohne leere Schritte', () => {
    const plan = new Schreibplan(mitRpc(() => ({ data: null, error: null })).angemeldet);
    plan.entfernen('mietverhaeltnis', { id: [] }, 'Mietverhältnisse entfernen');
    plan.anlegen('mieter', [], 'Mieter anlegen');
    plan.aendern('mieter', {}, { id: 'm1' }, 'Mieter ergaenzen');
    expect(plan.leer).toBe(true);

    plan.entfernen('mietverhaeltnis_mieter', { mietverhaeltnis_id: 'mv1' }, 'Mieter lösen');
    plan.anlegen('mieter', [{ id: 'm2', vorname: 'Erika' }], 'Mieter anlegen');
    plan.aendern('mietverhaeltnis', { ende: null }, { id: 'mv1' }, 'Mietverhältnis ändern', { mindestens: 1 });
    expect(plan.schritte).toEqual([
      { art: 'entfernen', tabelle: 'mietverhaeltnis_mieter', wo: { mietverhaeltnis_id: 'mv1' } },
      { art: 'anlegen', tabelle: 'mieter', zeilen: [{ id: 'm2', vorname: 'Erika' }] },
      { art: 'aendern', tabelle: 'mietverhaeltnis', werte: { ende: null }, wo: { id: 'mv1' }, mindestens: 1 },
    ]);
  });

  it('vergibt Kennungen vorher, jede neu', () => {
    const a = neueKennung();
    expect(a).toMatch(/^[0-9a-f-]{36}$/);
    expect(neueKennung()).not.toBe(a);
  });
});

describe('Ein Schreibplan schickt', () => {
  it('nichts, wenn er nichts gesammelt hat', async () => {
    const { angemeldet, aufrufe } = mitRpc(() => ({ data: null, error: null }));
    expect(await new Schreibplan(angemeldet).ausfuehren('speichere_mietverhaeltnisse')).toEqual({ ok: true, zeilen: [] });
    expect(aufrufe).toEqual([]);
  });

  it('alles in einem Aufruf an den genannten Rahmen und liest die Zahl der Treffer', async () => {
    const { angemeldet, aufrufe } = mitRpc(() => ({ data: { ok: true, zeilen: [2, 1] }, error: null }));
    const plan = new Schreibplan(angemeldet);
    plan.entfernen('kostenposition', { beleg_id: 'b1' }, 'Positionen entfernen');
    plan.aendern('beleg', { vom_nutzer_geprueft: false }, { id: 'b1' }, 'Beleg zurücksetzen');
    expect(await plan.ausfuehren('nimm_bestaetigung_zurueck')).toEqual({ ok: true, zeilen: [2, 1] });
    expect(aufrufe).toHaveLength(1);
    expect(aufrufe[0].weg).toBe('nimm_bestaetigung_zurueck');
    expect((aufrufe[0].args as { schritte: unknown[] }).schritte).toHaveLength(2);
  });

  it('nennt beim Scheitern den Halbsatz des Schritts und die Ursache, wie frueher je Schritt', async () => {
    const { angemeldet } = mitRpc(() => ({
      data: { ok: false, schritt: 2, code: '23514', meldung: 'new row violates check constraint "x"' }, error: null,
    }));
    const plan = new Schreibplan(angemeldet);
    plan.anlegen('mietverhaeltnis', [{ id: 'mv1' }], 'Mietverhältnis anlegen', true);
    plan.anlegen('kaltmiete_zeitraum', [{ id: 'k1' }], 'Kaltmiete anlegen');
    const zug = await plan.ausfuehren('speichere_mietverhaeltnisse');
    expect(zug).toMatchObject({ ok: false, schritt: 2, wozu: 'Kaltmiete anlegen', code: '23514', ueberschneidung: false });
    if (zug.ok) return;
    expect(absageZu(zug)).toEqual({
      ok: false, code: 'serverfehler', meldung: 'Kaltmiete anlegen: new row violates check constraint "x"',
    });
  });

  it('merkt sich, wo eine Ueberschneidung moeglich ist', async () => {
    const { angemeldet } = mitRpc(() => ({
      data: { ok: false, schritt: 1, code: '23P01', meldung: 'conflicting key value violates exclusion constraint "mv_keine_ueberlappung"' },
      error: null,
    }));
    const plan = new Schreibplan(angemeldet);
    plan.aendern('mietverhaeltnis', { beginn: '2020-01-01' }, { id: 'mv1' }, 'Mietverhältnis ändern', { ueberschneidung: true });
    expect(await plan.ausfuehren('speichere_mietverhaeltnisse')).toMatchObject({ ok: false, ueberschneidung: true, code: '23P01' });
  });

  it('sagt "Speichern", wenn der Aufruf selbst scheitert, und wirft nicht', async () => {
    const abgelehnt = mitRpc(() => ({ data: null, error: { code: '42501', message: 'permission denied for function' } }));
    const plan = new Schreibplan(abgelehnt.angemeldet);
    plan.entfernen('kostenposition', { beleg_id: 'b1' }, 'Positionen entfernen');
    expect(await plan.ausfuehren('nimm_bestaetigung_zurueck')).toMatchObject({
      ok: false, wozu: 'Speichern', code: '42501', schritt: null,
    });

    const weg = { client: { rpc: async () => { throw new Error('fetch failed'); } } } as unknown as Angemeldet;
    const zweiter = new Schreibplan(weg);
    zweiter.entfernen('kostenposition', { beleg_id: 'b1' }, 'Positionen entfernen');
    expect(await zweiter.ausfuehren('nimm_bestaetigung_zurueck')).toMatchObject({ ok: false, wozu: 'Speichern', meldung: 'fetch failed' });
  });
});

describe('Die Antwort der Funktion', () => {
  it('ohne erkennbare Form ist ein Scheitern, kein Erfolg', () => {
    expect(deuteAntwort(null, [])).toMatchObject({ ok: false, wozu: 'Speichern' });
    expect(deuteAntwort({ ok: true }, [])).toMatchObject({ ok: false });
    expect(deuteAntwort({ ok: false, schritt: 9 }, [{ wozu: 'a' }])).toMatchObject({ ok: false, wozu: 'Speichern', schritt: 9 });
  });
});

describe('Jede Tabelle eines Zugs steht im Rahmen seiner Migration', () => {
  // Die juengste Fassung jedes Rahmens: Migration 0141 ersetzt
  // `nimm_bestaetigung_zurueck` um `messdienst_lohnkosten` (ADR 0403).
  const migrationen = readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort()
    .map((f) => readFileSync(`supabase/migrations/${f}`, 'utf8'));
  const rahmen = (name: string): Set<string> => {
    const muster = new RegExp(`create (?:or replace )?function public\\.${name}\\([\\s\\S]*?\\$\\$([\\s\\S]*?)\\$\\$`, 'g');
    const rumpfe = migrationen.flatMap((sql) => [...sql.matchAll(muster)].map((m) => m[1]));
    const rumpf = rumpfe[rumpfe.length - 1] ?? '';
    return new Set([...rumpf.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]));
  };
  const tabellenIn = (datei: string): string[] => {
    const text = readFileSync(datei, 'utf8');
    return [...text.matchAll(/plan\.(?:anlegen|aendern|entfernen)\(\s*'([a-z_]+)'/g)].map((m) => m[1]);
  };

  it('fuer die Mietverhaeltnisse', () => {
    const erlaubt = rahmen('speichere_mietverhaeltnisse');
    const genutzt = [
      ...tabellenIn('lib/server/stammdaten.ts'),
      ...tabellenIn('lib/server/reihe.ts'),
      ...tabellenIn('lib/server/mietende.ts'),
      // Die Reihen gehen in reihe.ts und mietende.ts ueber eine Variable.
      'kaltmiete_zeitraum', 'vorauszahlung_zeitraum', 'personenzahl_zeitraum',
    ];
    expect(genutzt.length).toBeGreaterThan(5);
    expect(genutzt.filter((t) => !erlaubt.has(t))).toEqual([]);
  });

  it('fuer die Ruecknahme einer Bestaetigung', () => {
    const erlaubt = rahmen('nimm_bestaetigung_zurueck');
    const genutzt = tabellenIn('lib/server/bestaetigen.ts');
    expect(genutzt).toEqual(['messdienst_lohnkosten', 'kostenposition', 'beleg']);
    expect(genutzt.filter((t) => !erlaubt.has(t))).toEqual([]);
  });
});

/* Im Zug liegen alle Zeilen in einer Transaktion, und `now()` ist dort fuer
   jede derselbe Augenblick. Wer nach `erstellt_am` ordnet, bekaeme sie dann in
   der Folge ihrer zufaelligen Kennung (CI zu #1236: tests/uebernahme.test.ts
   las [keller, garage] statt [garage, keller]). Die Migration gibt deshalb
   jeder neuen Zeile die Uhrzeit ihres Anlegens; dieser Fall haelt das ohne
   Datenbank fest. */
describe('Angelegte Zeilen behalten die Reihenfolge der Schritte', () => {
  const sql = readFileSync('supabase/migrations/0139_schreiben_in_einem_zug.sql', 'utf8');
  const rumpf = /create function intern\.schreibe_in_einem_zug\([\s\S]*?\$\$([\s\S]*?)\$\$/.exec(sql)?.[1] ?? '';

  it('setzt erstellt_am mit clock_timestamp, wenn die Tabelle die Spalte hat und die Zeile sie nicht nennt', () => {
    expect(rumpf).toMatch(/a\.attname = 'erstellt_am'[^;]*not a\.attisdropped/);
    expect(rumpf).toMatch(/if mit_erstellt and not \(zeile \? 'erstellt_am'\) then\s+zeile := zeile \|\| jsonb_build_object\('erstellt_am', clock_timestamp\(\)\);/);
  });

  it('tut es vor dem Einfuegen, nicht danach', () => {
    expect(rumpf.indexOf("clock_timestamp()")).toBeGreaterThan(-1);
    expect(rumpf.indexOf("clock_timestamp()")).toBeLessThan(rumpf.indexOf('insert into'));
  });
});
