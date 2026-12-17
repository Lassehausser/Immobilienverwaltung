// Vermerke aus der Einrichtung, Issue #617 (Punkte 3 und 4).
//
// Geprueft wird ohne Datenbank: was angenommen wird, was nicht, und dass ein
// Vermerk genau eine Zeile im Protokoll schreibt, ohne mehr als die Seite und
// die Kennung des Dokuments. Dazu, dass die feste Liste der Seiten zu den
// Seiten unter app/einrichtung/ passt: sonst weist der Server eine neue Seite
// still ab.

import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { EINRICHTUNGSSEITEN, vermerkAus, vermerkeEinrichtung } from '@/lib/server/einrichtungsvermerk';
import type { Angemeldet } from '@/lib/server/supabase';

const KENNUNG = '3f1c2b6e-0d4a-4c1e-9b7a-2e5f6a7b8c9d';

function seitenUnter(ordner: string): string[] {
  const gefunden: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) gefunden.push(...seitenUnter(pfad));
    else if (name === 'page.tsx') gefunden.push(`/${relative('app', ordner)}`);
  }
  return gefunden;
}

describe('Was ein Vermerk aus der Einrichtung enthalten darf', () => {
  it('nimmt Art, Seite und hoechstens ein Dokument', () => {
    expect(vermerkAus({ art: 'seite_besucht', seite: '/einrichtung/profil' }))
      .toEqual({ ok: true, vermerk: { art: 'seite_besucht', seite: '/einrichtung/profil', beleg_id: null } });
    expect(vermerkAus({ art: 'pruefseite_verlassen', seite: '/einrichtung/upload/mietvertraege/pruefen', beleg_id: KENNUNG }))
      .toMatchObject({ ok: true, vermerk: { beleg_id: KENNUNG } });
  });

  it('weist eine unbekannte Art, eine fremde Seite und Parameter ab', () => {
    for (const [roh, feld] of [
      [{ art: 'geklickt', seite: '/einrichtung/profil' }, 'art'],
      [{ art: 'seite_besucht', seite: '/abrechnungen' }, 'seite'],
      [{ art: 'seite_besucht', seite: '/einrichtung/profil?name=Mustermann' }, 'seite'],
      [{ art: 'seite_besucht', seite: '/einrichtung/profil', beleg_id: 'Musterstrasse 1' }, 'beleg_id'],
      [null, 'art'],
    ] as const) {
      const r = vermerkAus(roh);
      expect(r.ok ? 'angenommen' : [r.code, r.feld]).toEqual(['rumpf_ungueltig', feld]);
    }
  });

  it('kennt jede Seite unter app/einrichtung/', () => {
    expect([...EINRICHTUNGSSEITEN].sort()).toEqual(seitenUnter('app/einrichtung').sort());
  });
});

describe('Der Vermerk im Protokoll', () => {
  function angemeldet() {
    const zeilen: Record<string, unknown>[] = [];
    const client = {
      from: (tabelle: string) => {
        expect(tabelle).toBe('protokoll');
        return { insert: async (z: Record<string, unknown>) => { zeilen.push(z); return { error: null }; } };
      },
    };
    return { angemeldet: { client, benutzerId: 'nutzer-1' } as unknown as Angemeldet, zeilen };
  }

  it('schreibt eine Zeile mit Seite und Dokument, sonst nichts', async () => {
    const { angemeldet: a, zeilen } = angemeldet();
    expect(await vermerkeEinrichtung(a, {
      art: 'pruefseite_verlassen', seite: '/einrichtung/upload/mietvertraege/pruefen', beleg_id: KENNUNG,
    })).toEqual({ ok: true });
    expect(zeilen).toEqual([{
      benutzer_id: 'nutzer-1', handlung: 'einrichtung.pruefseite_verlassen', gegenstand: 'beleg', gegenstand_id: KENNUNG,
      einzelheiten: { seite: '/einrichtung/upload/mietvertraege/pruefen' },
    }]);
  });

  it('schreibt nichts, was abgewiesen ist', async () => {
    const { angemeldet: a, zeilen } = angemeldet();
    expect((await vermerkeEinrichtung(a, { art: 'seite_besucht', seite: '/woanders' })).ok).toBe(false);
    expect(zeilen).toEqual([]);
  });
});

// #617, #1150 (Lasse, 2026-10-16: „sicher ist sicher“): der Server merkt sich,
// wo der Vermieter weitermachen wollte, statt nur der Browser.
describe('Der Wiedereinstieg am Profil', () => {
  function angemeldet(scheitert = false) {
    const profil: { setzt: Record<string, unknown>; wo: string[] }[] = [];
    const client = {
      from: (tabelle: string) => {
        if (tabelle === 'protokoll') return { insert: async () => ({ error: null }) };
        expect(tabelle).toBe('profil');
        const schritt = { setzt: {} as Record<string, unknown>, wo: [] as string[] };
        const kette = {
          update: (z: Record<string, unknown>) => { schritt.setzt = z; profil.push(schritt); return kette; },
          eq: (sp: string, w: unknown) => { schritt.wo.push(`${sp}=${String(w)}`); return kette; },
          not: (sp: string, op: string, w: unknown) => { schritt.wo.push(`${sp} ${op} not ${String(w)}`); return kette; },
          then: (fertig: (a: unknown) => unknown) =>
            Promise.resolve({ error: scheitert ? { message: 'column "einrichtung_spaeter_seite" does not exist' } : null }).then(fertig),
        };
        return kette;
      },
    };
    return { a: { client, benutzerId: 'nutzer-1' } as unknown as Angemeldet, profil };
  }

  it('merkt sich die Seite bei „Spaeter weitermachen“', async () => {
    const { a, profil } = angemeldet();
    expect(await vermerkeEinrichtung(a, { art: 'spaeter_weitermachen', seite: '/einrichtung/upload/mietvertraege/pruefen' }))
      .toEqual({ ok: true });
    expect(profil).toHaveLength(1);
    expect(profil[0].setzt).toMatchObject({ einrichtung_spaeter_seite: '/einrichtung/upload/mietvertraege/pruefen' });
    expect(typeof profil[0].setzt.einrichtung_spaeter_am).toBe('string');
    expect(profil[0].wo).toEqual(['id=nutzer-1']);
  });

  it('leert sie, sobald wieder eine Seite der Einrichtung offen ist', async () => {
    const { a, profil } = angemeldet();
    await vermerkeEinrichtung(a, { art: 'seite_besucht', seite: '/einrichtung/upload/mietvertraege/pruefen' });
    expect(profil).toEqual([{
      setzt: { einrichtung_spaeter_seite: null, einrichtung_spaeter_am: null },
      wo: ['id=nutzer-1', 'einrichtung_spaeter_seite is not null'],
    }]);
  });

  // Durchsicht zu #1150, Befund 6: das Merken kippt den Vermerk nicht.
  it('antwortet ok, auch wenn das Profil sich nicht schreiben laesst', async () => {
    const { a, profil } = angemeldet(true);
    expect(await vermerkeEinrichtung(a, { art: 'spaeter_weitermachen', seite: '/einrichtung/profil' })).toEqual({ ok: true });
    expect(await vermerkeEinrichtung(a, { art: 'seite_besucht', seite: '/einrichtung/profil' })).toEqual({ ok: true });
    expect(profil).toHaveLength(2);
  });

  it('laesst sie beim Verlassen einer Pruefseite und auf der Seite „Bis spaeter“ stehen', async () => {
    const { a, profil } = angemeldet();
    await vermerkeEinrichtung(a, { art: 'pruefseite_verlassen', seite: '/einrichtung/upload/mietvertraege/pruefen' });
    await vermerkeEinrichtung(a, { art: 'seite_besucht', seite: '/einrichtung/spaeter' });
    expect(profil).toEqual([]);
  });
});
