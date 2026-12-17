// Wie es um das Lesen eines Blattes steht. ADR 0310, ADR 0311.

import { describe, expect, it } from 'vitest';
import {
  erledigt, lesezustand, liestGerade, versuchtNoch, zuLesen, VERSUCHE, VERWAIST_NACH_MINUTEN, WIEDERHOLEN_NACH_S,
} from '../lesezustand.ts';
import { NACHLESEN_GESCHEITERT } from '../zusammenfuegen.ts';

const JETZT = Date.parse('2026-10-06T12:00:00Z');
const um = (sekunden: number) => new Date(JETZT + sekunden * 1000).toISOString();
const gut = (s: number) => ({ herkunft: 'modell', fehler: null, erstellt_am: um(s) });
const kaputt = (s: number) => ({ herkunft: 'modellfehler', fehler: 'Lesedienst: 503', erstellt_am: um(s) });

describe('Der Zustand eines Blattes', () => {
  it('ist ungelesen ohne Lesung und gelesen nach einer fehlerfreien', () => {
    expect(lesezustand([], null, JETZT)).toEqual({ zustand: 'ungelesen', fehlversuche: 0, naechster_versuch: null });
    expect(lesezustand([kaputt(-90), gut(-60)], null, JETZT)).toMatchObject({ zustand: 'gelesen', fehlversuche: 0 });
  });

  it('zaehlt ein abgelehntes Blatt und ein gescheitertes Nachlesen als gelesen', () => {
    expect(lesezustand([{ herkunft: 'abgelehnt', fehler: 'kein Beleg', erstellt_am: um(-5) }], null, JETZT).zustand)
      .toBe('gelesen');
    expect(lesezustand([gut(-50), { herkunft: 'modellfehler', fehler: `${NACHLESEN_GESCHEITERT}x`, erstellt_am: um(-5) }],
      null, JETZT).zustand).toBe('gelesen');
  });

  it('gibt auf, wenn die Reihe es vermerkt hat, gleich wie viele Lesungen dastehen', () => {
    const vier = [kaputt(-40), kaputt(-30), kaputt(-20), kaputt(-10)];
    // Ohne Vermerk: eine Reihe, die nicht zu Ende kam; sie wird wieder aufgenommen.
    expect(lesezustand(vier, null, JETZT)).toMatchObject({ zustand: 'gescheitert', fehlversuche: VERSUCHE });
    expect(lesezustand(vier, null, JETZT, um(-5))).toMatchObject({ zustand: 'aufgegeben', fehlversuche: VERSUCHE });
    // Auch ohne jede Lesung, wenn schon die Datei nicht zu holen war.
    expect(lesezustand([], null, JETZT, um(-5)).zustand).toBe('aufgegeben');
    // Ein Vermerk vor einer spaeteren fehlerfreien Lesung ist alt.
    expect(lesezustand([gut(-3), kaputt(-1)], null, JETZT, um(-5)).zustand).toBe('gescheitert');
    // Eine spaetere fertige Lesung geht vor.
    expect(lesezustand([...vier, gut(-1)], null, JETZT, um(-5)).zustand).toBe('gelesen');
    // Und wer gerade liest, liest: eine neue Reihe.
    expect(lesezustand(vier, um(-1), JETZT, um(-5)).zustand).toBe('wird_gelesen');
  });

  it('zaehlt nur die Fehlversuche seit der letzten fehlerfreien Lesung', () => {
    const vorher = [kaputt(-100), kaputt(-90), kaputt(-80), kaputt(-70), gut(-60)];
    expect(lesezustand([...vorher, kaputt(-10)], null, JETZT)).toMatchObject({ zustand: 'gescheitert', fehlversuche: 1 });
  });

  it('liest gerade, solange der Vermerk nicht verwaist ist, und nennt dann den naechsten Versuch', () => {
    const seit = um(-40);
    expect(lesezustand([], seit, JETZT)).toEqual({ zustand: 'wird_gelesen', fehlversuche: 0, naechster_versuch: null });
    // Ein Fehlversuch in dieser Reihe: der naechste nach der ersten Pause.
    expect(lesezustand([kaputt(-35)], seit, JETZT)).toEqual({
      zustand: 'wird_gelesen', fehlversuche: 1, naechster_versuch: um(-35 + WIEDERHOLEN_NACH_S[0]),
    });
    // Ein Fehlversuch vor dieser Reihe zaehlt fuer die Pause nicht.
    expect(lesezustand([kaputt(-60)], seit, JETZT).naechster_versuch).toBeNull();
    // Ein schon gelesenes Blatt, das jemand kurz nimmt, bleibt gelesen.
    expect(lesezustand([gut(-50)], seit, JETZT).zustand).toBe('gelesen');
    // Verwaist: niemand liest mehr.
    const alt = new Date(JETZT - VERWAIST_NACH_MINUTEN * 60_000).toISOString();
    expect(liestGerade(alt, JETZT)).toBe(false);
    expect(lesezustand([kaputt(-2000)], alt, JETZT).zustand).toBe('gescheitert');
  });

  it('haelt die Station nur an, was gelesen wird oder noch einen Versuch bekommt (ADR 0310)', () => {
    const z = (lesungen: Parameters<typeof lesezustand>[0], seit: string | null = null) => lesezustand(lesungen, seit, JETZT);
    expect(erledigt(z([gut(-1)]))).toBe(true);
    expect(erledigt(lesezustand([kaputt(-1)], null, JETZT, um(0)))).toBe(true);
    expect(erledigt(z([kaputt(-4), kaputt(-3), kaputt(-2), kaputt(-1)]))).toBe(false);
    expect(erledigt(z([kaputt(-1)]))).toBe(false);
    expect(erledigt(z([]))).toBe(false);
    expect(erledigt(z([], um(-1)))).toBe(false);
    // Was der Server wieder aufnimmt (ADR 0311, Punkt 5).
    expect(zuLesen(z([]))).toBe(true);
    expect(zuLesen(z([kaputt(-1)]))).toBe(true);
    expect(zuLesen(lesezustand([kaputt(-1)], null, JETZT, um(0)))).toBe(false);
    expect(zuLesen(z([], um(-1)))).toBe(false);
  });

  it('nennt ein Blatt nur gescheitert, wenn der Server es nicht gerade selbst liest (Issue #944, Punkt 6)', () => {
    // Die Reihe wartet auf den naechsten Versuch: der Lauf vom 2026-10-08.
    const wartet = lesezustand([kaputt(-10)], um(-20), JETZT);
    expect(wartet).toMatchObject({ zustand: 'wird_gelesen', naechster_versuch: um(20) });
    expect(versuchtNoch(wartet)).toBe(true);
    // Abgebrochen: das nimmt nur die Einrichtung wieder auf, also gescheitert.
    expect(versuchtNoch(lesezustand([kaputt(-10)], null, JETZT))).toBe(false);
    // Aufgegeben ist aufgegeben, gelesen ist gelesen.
    expect(versuchtNoch(lesezustand([kaputt(-10)], null, JETZT, um(-5)))).toBe(false);
    expect(versuchtNoch(lesezustand([gut(-10)], null, JETZT))).toBe(false);
  });
});
