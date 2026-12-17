// Die Suche der Kostenartwahl findet die Gebaeudeversicherung unter dem
// Wort, das auf dem Versicherungsschein steht. Issue #1603.
import { describe, expect, it } from 'vitest';
import { trifft } from '@/components/kostenartwahl';
import { KATALOG } from '@/lib/katalog';

const treffer = (suche: string) => KATALOG.filter((k) => trifft(k, suche)).map((k) => k.code);

describe('Suche nach der Wohngebaeudeversicherung (#1603)', () => {
  it.each(['Wohngebäude', 'wohngeb', 'Wohngebäude-Versicherung', 'wohngebäudeversicherung', 'Wohngebäudeversicherung Folgebeitrag'])(
    '„%s“ findet die Versicherung umlegbar', (suche) => {
      expect(treffer(suche)).toContain('versicherung_umlegbar');
    },
  );

  it('findet die Rohrreinigung beim Namen', () => {
    expect(treffer('Rohrreinigung')).toEqual(['rohrreinigung']);
  });

  it('ein kurzes Wort der Liste in der Suche zaehlt nicht', () => {
    // "rwm" steht in der Liste der Rauchwarnmelder; erst ab sechs Zeichen
    // zaehlt ein Wort, das in der Suche steckt.
    expect(treffer('xyzrwmxyz')).not.toContain('rauchwarnmelder_wartung');
  });
});
