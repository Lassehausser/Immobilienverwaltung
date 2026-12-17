// Eine Mieterhoehung, die mit dem Vertrag bestaetigt ist und schon galt,
// braucht keine Zustimmung (`nicht_noetig`). Ein spaeteres Nein des Mieters
// muss sich trotzdem eintragen lassen (ADR 0226). Dafuer braucht die
// Oberflaeche die Kennung der Anpassung an der Erhoehung des Vertrags.
// Issue #472.
//
// Geprueft wird ohne Datenbank, mit einem Nachbau der Tabelle `mietanpassung`.

import { describe, expect, it } from 'vitest';
import { mitAnpassung, type Vertragsanpassung } from '@/lib/server/vertragsanpassungen';
import type { Angemeldet } from '@/lib/server/supabase';

type Zeile = { id: string; beleg_id: string; anlass: string | null; zustimmung: string; ausgang: string };

function angemeldet(zeilen: Zeile[], scheitert = false): Angemeldet {
  const client = {
    from: (tabelle: string) => {
      expect(tabelle).toBe('mietanpassung');
      let auswahl = [...zeilen];
      const kette = {
        select: () => kette,
        in: (spalte: keyof Zeile, werte: string[]) => { auswahl = auswahl.filter((z) => werte.includes(z[spalte] as string)); return kette; },
        eq: (spalte: keyof Zeile, wert: string) => { auswahl = auswahl.filter((z) => z[spalte] === wert); return kette; },
        then: (fertig: (a: unknown) => unknown) => Promise.resolve(
          scheitert ? { data: null, error: { message: 'Nachbau' } } : { data: auswahl, error: null },
        ).then(fertig),
      };
      return kette;
    },
  };
  return { client } as unknown as Angemeldet;
}

const schreiben = (beleg_id: string, angewendet: boolean) => ({ beleg_id, angewendet }) as unknown as Vertragsanpassung;

describe('Die Anpassung an einer Erhoehung des Vertrags', () => {
  it('nennt bei einer bestaetigten Mieterhoehung die Kennung, und dass ein Nein noch geht', async () => {
    const liste = await mitAnpassung(angemeldet([
      { id: 'a-1', beleg_id: 's-1', anlass: 'mieterhoehung', zustimmung: 'nicht_noetig', ausgang: 'gilt' },
    ]), [schreiben('s-1', true)]);
    expect(liste[0].anpassung).toEqual({ mietanpassung_id: 'a-1', zustimmung: 'nicht_noetig', antwort_moeglich: true });
  });

  it('bei einer beantworteten oder einer ohne Zustimmung keine Antwort mehr', async () => {
    const liste = await mitAnpassung(angemeldet([
      { id: 'a-1', beleg_id: 's-1', anlass: 'mieterhoehung', zustimmung: 'erteilt', ausgang: 'gilt' },
      { id: 'a-2', beleg_id: 's-2', anlass: 'sonstiges', zustimmung: 'nicht_noetig', ausgang: 'gilt' },
    ]), [schreiben('s-1', true), schreiben('s-2', true)]);
    expect(liste.map((e) => e.anpassung?.antwort_moeglich)).toEqual([false, false]);
  });

  it('ein noch nicht angewendetes Schreiben und eine zurueckgenommene Anpassung haben keine', async () => {
    const liste = await mitAnpassung(angemeldet([
      { id: 'a-1', beleg_id: 's-1', anlass: 'mieterhoehung', zustimmung: 'offen', ausgang: 'zurueckgenommen' },
    ]), [schreiben('s-1', true), schreiben('s-2', false)]);
    expect(liste.map((e) => e.anpassung)).toEqual([null, null]);
  });

  it('laesst sich die Tabelle nicht lesen, bleibt die Liste und traegt keine', async () => {
    const liste = await mitAnpassung(angemeldet([], true), [schreiben('s-1', true)]);
    expect(liste).toEqual([{ beleg_id: 's-1', angewendet: true, anpassung: null }]);
  });
});
