// Was an einer von Hand eingetragenen Mietanpassung fehlen kann (Issue #209).
//
// Geprueft wird nur `anpassungsmaengel()` — rein, ohne Datenbank. Der Rest von
// `legeAnpassungAn()` braucht eine Uebungsdatenbank und laeuft in der CI.
//
// Die Faelle sind nach dem geordnet, was der Vermieter falsch machen kann,
// nicht nach den Zeilen der Funktion.

import { describe, expect, it } from 'vitest';
import { anpassungsmaengel, type Anpassungseingabe } from '@/lib/server/mietanpassung';

const eingabe = (teile: Partial<Anpassungseingabe> = {}): Anpassungseingabe => ({
  mietverhaeltnis_id: '11111111-1111-1111-1111-111111111111',
  anlass: 'mieterhoehung',
  gilt_ab: '2026-10-01',
  kaltmiete_neu_cent: 85_000,
  vorauszahlung_betriebskosten_neu_cent: null,
  vorauszahlung_heizkosten_neu_cent: null,
  ...teile,
});

describe('Die vollstaendige Eingabe', () => {
  it('hat keine Maengel', () => {
    expect(anpassungsmaengel(eingabe())).toEqual([]);
  });

  it('kommt auch mit nur einer Vorauszahlung aus', () => {
    expect(anpassungsmaengel(eingabe({
      kaltmiete_neu_cent: null,
      vorauszahlung_betriebskosten_neu_cent: 15_000,
    }))).toEqual([]);
  });

  it('laesst eine Null als Betrag zu', () => {
    // Null ist eine Aussage: die Vorauszahlung entfaellt. Nur negativ ist
    // keine.
    expect(anpassungsmaengel(eingabe({
      kaltmiete_neu_cent: null,
      vorauszahlung_heizkosten_neu_cent: 0,
    }))).toEqual([]);
  });
});

describe('Was gemeldet wird', () => {
  it('nennt eine Anpassung ohne jeden Betrag', () => {
    /* Dieselbe Aussage wie `ma_aendert_etwas` in Migration 0042. Die Datenbank
       faengt es auch — aber mit einer Meldung, die dem Vermieter nichts sagt. */
    const m = anpassungsmaengel(eingabe({
      kaltmiete_neu_cent: null,
      vorauszahlung_betriebskosten_neu_cent: null,
      vorauszahlung_heizkosten_neu_cent: null,
    }));
    expect(m).toHaveLength(1);
    expect(m[0]).toContain('Mindestens einer der drei Beträge');
  });

  it('weist einen negativen Betrag ab', () => {
    expect(anpassungsmaengel(eingabe({ kaltmiete_neu_cent: -1 }))[0])
      .toContain('Die neue Kaltmiete');
  });

  it('weist Bruchteile eines Cents ab', () => {
    // Regel 1, ADR 0004. 850,005 Euro sind keine Miete, die sich verlustfrei
    // rechnen laesst.
    expect(anpassungsmaengel(eingabe({ kaltmiete_neu_cent: 85_000.5 }))[0])
      .toContain('kein Betrag in Euro');
  });

  it('weist einen unbekannten Anlass ab', () => {
    expect(anpassungsmaengel(eingabe({ anlass: 'kuendigung' as never }))[0])
      .toContain('anlass ist unbekannt');
  });

  it('weist ein Datum in der falschen Form ab', () => {
    expect(anpassungsmaengel(eingabe({ gilt_ab: '01.10.2026' }))[0])
      .toContain('kein Datum');
  });

  it('weist ein fehlendes Mietverhaeltnis ab', () => {
    expect(anpassungsmaengel(eingabe({ mietverhaeltnis_id: '' }))[0])
      .toContain('mietverhaeltnis_id');
  });

  it('nennt alle Maengel auf einmal, nicht den ersten', () => {
    /* Der Punkt der Funktion. Wer einen Mangel nach dem anderen bekommt,
       schickt viermal ab. */
    expect(anpassungsmaengel({
      mietverhaeltnis_id: '',
      anlass: 'unfug' as never,
      gilt_ab: 'gestern',
      kaltmiete_neu_cent: -5,
      vorauszahlung_betriebskosten_neu_cent: null,
      vorauszahlung_heizkosten_neu_cent: null,
    })).toHaveLength(4);
  });
});
