// Bricht die Datenbank waehrend `ladeUndRechne` ab, wirft es. Die Wege
// darueber fangen das und antworten mit der Form eines Serverfehlers, statt
// eine rohe 500 aus Next durchzulassen (Gesamtpruefung 2026-10-19, ADR 0129).
//
// Rein: ein unechter Client, dessen Abfragen nach Tabelle antworten.

import { describe, expect, it } from 'vitest';
import { antwortFehler, type Angemeldet } from '@/lib/server/supabase';
import { halteFest, ladeRechenansicht, standFuerHandlung } from '@/lib/server/schnappschuss';
import { ladePruefung } from '@/lib/server/pruefung';

const ABBRUCH = { data: null, error: { message: 'TypeError: fetch failed' } };

/**
 * Ein Client, dessen n-te Abfrage an `objekt` die Antwort `objekt(n)` bekommt;
 * jede andere Tabelle antwortet leer.
 */
function unecht(objekt: (n: number) => { data: unknown; error: unknown }): Angemeldet {
  let n = 0;
  const client = {
    from(tabelle: string) {
      const antwort = tabelle === 'objekt' ? objekt(n++) : { data: [], error: null };
      const kette: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'neq', 'in', 'is', 'not', 'or', 'order', 'gte', 'lte', 'lt', 'gt', 'limit']) {
        kette[m] = () => kette;
      }
      kette.maybeSingle = () => Promise.resolve(antwort);
      kette.single = () => Promise.resolve(antwort);
      kette.then = (fertig: (a: unknown) => unknown, fehlt: (e: unknown) => unknown) =>
        Promise.resolve(antwort).then(fertig, fehlt);
      return kette;
    },
  };
  return { client, benutzerId: 'nutzer-1', email: '', token: '' } as unknown as Angemeldet;
}

async function alsAntwort(f: { ok: boolean }) {
  expect(f.ok).toBe(false);
  const antwort = antwortFehler(f as Parameters<typeof antwortFehler>[0]);
  return { status: antwort.status, rumpf: await antwort.json() };
}

describe('Abbruch der Datenbank beim Rechnen', () => {
  it('die Rechenansicht antwortet als Serverfehler, voruebergehend', async () => {
    const ergebnis = await ladeRechenansicht(unecht(() => ABBRUCH), 'objekt-1', 2025);
    expect(ergebnis).toMatchObject({ ok: false, code: 'serverfehler' });
    const { status, rumpf } = await alsAntwort(ergebnis);
    expect(status).toBe(500);
    expect(rumpf).toMatchObject({ ok: false, code: 'serverfehler', voruebergehend: true });
  });

  it('das Festhalten ebenso', async () => {
    const ergebnis = await halteFest(unecht(() => ABBRUCH), 'objekt-1', 2025);
    expect(ergebnis).toMatchObject({ ok: false, code: 'serverfehler' });
  });

  it('der Stand fuer eine Handlung (Freigabe) ebenso', async () => {
    const ergebnis = await standFuerHandlung(
      unecht(() => ABBRUCH), 'objekt-1:2025', 'abdruck',
    );
    expect(ergebnis).toMatchObject({ ok: false, code: 'serverfehler' });
  });

  it('die Pruefung ebenso, wenn erst das Rechnen abbricht', async () => {
    // Die erste Abfrage an `objekt` stellt die Pruefung selbst, die zweite das Rechnen.
    const angemeldet = unecht((n) => (n === 0
      ? { data: { id: 'objekt-1', wirtschaftsjahr_beginn_monat: 1, wirtschaftsjahr_beginn_tag: 1 }, error: null }
      : ABBRUCH));
    const ergebnis = await ladePruefung(angemeldet, 'objekt-1', 2025);
    expect(ergebnis).toMatchObject({ ok: false, code: 'serverfehler' });
    const { rumpf } = await alsAntwort(ergebnis);
    expect(rumpf.voruebergehend).toBe(true);
  });
});
