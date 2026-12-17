// Wo eine Station steht und wie lange sie noch braucht. ADR 0326; Issue #904.
//
// Der Massstab ist der Lauf vom 2026-10-08: 36 Blaetter, hochgeladen von
// 15:45:38 bis 15:47:57, abgeschickt um 15:49:14, gelesen von 15:49:34 bis
// 15:56:53 bei bis zu vier zugleich, fertig um 15:57:44 (51 s nach dem
// letzten Blatt). Die Zeitpunkte dazwischen sind hier gleichmaessig
// verteilt; die echten liegen in der Sicherung des Laufs, nicht im
// Repository.

import { describe, expect, it } from 'vitest';
import {
  alsSpanne, LAUFPAUSE_S, MINDESTENS_GEMESSEN, nachDemLesenS, restzeit, stationszustand,
  type Restzeitblatt,
} from '../restzeit.ts';

const um = (hms: string) => Date.parse(`2026-10-08T${hms}+02:00`);
const iso = (ms: number) => new Date(ms).toISOString();

const ABGESCHICKT = um('15:49:14');
const ERSTES = um('15:49:34');
const LETZTES = um('15:56:53');
const FERTIG = um('15:57:44');
const ANZAHL = 36;

/** Wann das i-te Blatt (0 bis 35) fertig gelesen war. */
const gelesenUm = (i: number) => ERSTES + Math.round(((LETZTES - ERSTES) * i) / (ANZAHL - 1));

/** Die Station zum Zeitpunkt `jetzt`: was bis dahin gelesen war, ist erledigt. */
function lauf(jetzt: number): Restzeitblatt[] {
  return Array.from({ length: ANZAHL }, (_, i) => ({
    hochgeladen: iso(um('15:45:38') + i * 3900),
    erledigt: gelesenUm(i) <= jetzt ? iso(gelesenUm(i)) : null,
  }));
}

const zustandUm = (jetzt: number) => {
  const offen = lauf(jetzt).filter((b) => b.erledigt === null).length;
  return stationszustand({ offen, gescheitert: 0, wird_gelesen: 0, fertig: jetzt >= FERTIG });
};

const schaetzung = (jetzt: number, noch_nachzulesen = 0) => restzeit({
  zustand: zustandUm(jetzt), blaetter: lauf(jetzt), abgeschickt: iso(ABGESCHICKT), noch_nachzulesen, jetzt,
});

/** Liegt die echte Restzeit in der Spanne? */
function trifft(jetzt: number): boolean {
  const s = schaetzung(jetzt);
  if (s === null) return false;
  const echt = (FERTIG - jetzt) / 60_000;
  return s.von_minuten <= Math.ceil(echt) && echt <= s.bis_minuten;
}

describe('Der Zustand einer Station', () => {
  it('liest, solange ein Blatt offen ist, und fuegt danach zusammen, bis sie fertig ist', () => {
    expect(stationszustand({ offen: 1, gescheitert: 0, wird_gelesen: 0, fertig: false })).toBe('lesen');
    expect(stationszustand({ offen: 0, gescheitert: 1, wird_gelesen: 0, fertig: false })).toBe('lesen');
    expect(stationszustand({ offen: 0, gescheitert: 0, wird_gelesen: 2, fertig: false })).toBe('lesen');
    expect(stationszustand({ offen: 0, gescheitert: 0, wird_gelesen: 0, fertig: false })).toBe('zusammenfuegen');
    expect(stationszustand({ offen: 0, gescheitert: 0, wird_gelesen: 0, fertig: true })).toBe('bereit');
  });
});

describe('Die Spanne', () => {
  it('rundet auf ganze Minuten und ist mindestens eine Minute breit', () => {
    expect(alsSpanne(300)).toEqual({ von_minuten: 4, bis_minuten: 7 });
    expect(alsSpanne(30)).toEqual({ von_minuten: 1, bis_minuten: 2 });
    expect(alsSpanne(0)).toEqual({ von_minuten: 1, bis_minuten: 2 });
  });
});

describe('Die Restzeit am Lauf vom 2026-10-08', () => {
  it('wird geschaetzt, bis eine volle Runde der Leser fertig ist', () => {
    expect(schaetzung(ABGESCHICKT + 5_000)).toBeNull();
    expect(schaetzung(gelesenUm(MINDESTENS_GEMESSEN - 2) + 1000)).toBeNull();
    expect(schaetzung(gelesenUm(MINDESTENS_GEMESSEN - 1) + 1000)).not.toBeNull();
  });

  it('trifft die echte Restzeit nach jedem weiteren Blatt', () => {
    for (let i = MINDESTENS_GEMESSEN - 1; i < ANZAHL; i += 1) {
      const jetzt = gelesenUm(i) + 1000;
      expect({ blatt: i + 1, trifft: trifft(jetzt), spanne: schaetzung(jetzt) })
        .toMatchObject({ blatt: i + 1, trifft: true });
    }
  });

  it('waere mit dem Mittel je Aufruf um ein Vielfaches zu kurz', () => {
    // 6 s je Aufruf, drei je Blatt, vier zugleich: 4,5 s je Blatt statt rund 12.
    const jetzt = gelesenUm(11) + 1000;
    const zuKurz = alsSpanne(24 * (6 * 3) / 4 + nachDemLesenS(ANZAHL));
    const s = schaetzung(jetzt)!;
    // Seit ADR 0501 ist der Nachlauf bei 36 Blaettern 52 s statt 60 s; die
    // obere Grenze der falschen Spanne erreicht damit gerade die untere der
    // richtigen. Dass die echte Restzeit darueber liegt, prueft die Zeile danach.
    expect(zuKurz.bis_minuten).toBeLessThanOrEqual(s.von_minuten);
    expect((FERTIG - jetzt) / 60_000).toBeGreaterThan(zuKurz.bis_minuten);
  });

  it('nennt beim Zusammenfuegen, was vom Nachlauf bleibt, und dann nicht weniger als eine Minute', () => {
    expect(zustandUm(LETZTES + 10_000)).toBe('zusammenfuegen');
    expect(schaetzung(LETZTES + 10_000)).toEqual({ von_minuten: 1, bis_minuten: 2 });
    // Laenger als im Lauf: das Zusammenfuegen haengt noch nach fuenf Minuten.
    const spaet = LETZTES + 5 * 60_000;
    expect(restzeit({
      zustand: 'zusammenfuegen', blaetter: lauf(spaet), abgeschickt: iso(ABGESCHICKT), noch_nachzulesen: 0, jetzt: spaet,
    })).toEqual({ von_minuten: 1, bis_minuten: 2 });
  });

  it('rechnet Nachzulesendes mit dem Durchsatz des Laufs', () => {
    // Rund 12 s je Blatt: 20 Blaetter sind etwa vier Minuten.
    expect(schaetzung(LETZTES + 10_000, 20)).toEqual({ von_minuten: 3, bis_minuten: 6 });
  });

  it('nennt nichts, wenn die Station bereit oder nicht abgeschickt ist', () => {
    expect(schaetzung(FERTIG + 1000)).toBeNull();
    expect(restzeit({ zustand: 'lesen', blaetter: lauf(ERSTES), abgeschickt: null, noch_nachzulesen: 0, jetzt: ERSTES }))
      .toBeNull();
  });
});

describe('Ein spaeterer Lauf in derselben Station', () => {
  it('misst nur die Blaetter, die nach dem neuen Hochladen fertig wurden', () => {
    // Der erste Lauf ist laengst durch; am Abend kommen acht Blaetter dazu.
    const abends = um('20:00:00');
    const alt: Restzeitblatt[] = lauf(FERTIG).map((b) => ({ ...b }));
    const neu: Restzeitblatt[] = Array.from({ length: 8 }, (_, i) => ({
      hochgeladen: iso(abends),
      // Je 15 s ein Blatt, vier schon fertig.
      erledigt: i < 4 ? iso(abends + (i + 1) * 15_000) : null,
    }));
    const jetzt = abends + 61_000;
    const s = restzeit({
      zustand: 'lesen', blaetter: [...alt, ...neu], abgeschickt: iso(ABGESCHICKT), noch_nachzulesen: 0, jetzt,
    });
    // Vier offen zu je gut 15 s und der Nachlauf: rund zwei Minuten, nicht Stunden.
    expect(s).toEqual(alsSpanne(4 * (61 / 4) + nachDemLesenS(ANZAHL + 8)));
    expect(LAUFPAUSE_S).toBeLessThan((abends - FERTIG) / 1000);
  });
  it('laesst sich von einem alten, noch offenen Blatt nicht den Beginn nehmen', () => {
    // Wie oben, dazu ein Blatt vom Nachmittag, das liegen blieb und jetzt
    // mitgelesen wird.
    const abends = um('20:00:00');
    const neu: Restzeitblatt[] = Array.from({ length: 8 }, (_, i) => ({
      hochgeladen: iso(abends),
      erledigt: i < 4 ? iso(abends + (i + 1) * 15_000) : null,
    }));
    const liegengeblieben: Restzeitblatt = { hochgeladen: iso(um('15:46:00')), erledigt: null };
    const jetzt = abends + 61_000;
    const s = restzeit({
      zustand: 'lesen', blaetter: [...lauf(FERTIG), ...neu, liegengeblieben],
      abgeschickt: iso(ABGESCHICKT), noch_nachzulesen: 0, jetzt,
    });
    // Fuenf offen zu je gut 15 s und der Nachlauf, nicht Stunden.
    expect(s).toEqual(alsSpanne(5 * (61 / 4) + nachDemLesenS(ANZAHL + 9)));
  });
});

describe('Der Nachlauf nach dem letzten Blatt (ADR 0501)', () => {
  it('ist 16 s und 1 s je Blatt der Station', () => {
    // Gemessen: 51 s bei 36 Blaettern, 141 s bei 128 Fotos (#1715).
    expect(nachDemLesenS(36)).toBe(52);
    expect(nachDemLesenS(128)).toBe(144);
    expect(nachDemLesenS(0)).toBe(16);
  });

  it('ist nur der Grundwert, wenn die Station zu gross zum Zusammenfuegen ist', () => {
    expect(nachDemLesenS(200)).toBe(216);
    expect(nachDemLesenS(201)).toBe(16);
  });

  it('nennt bei 128 Fotos nach dem letzten Blatt mehr als eine Minute, nicht pauschal eine', () => {
    // Der Lauf vom 2026-11-15: 128 Fotos, vom letzten Blatt bis "fertig"
    // vergingen 141 s. Gleich nach dem letzten Blatt darf die Spanne nicht
    // bei "1 bis 2 Minuten" stehen, wie mit den alten 60 s.
    const letztes = Date.parse('2026-11-15T12:00:00+01:00');
    const blaetter: Restzeitblatt[] = Array.from({ length: 128 }, (_, i) => ({
      hochgeladen: iso(letztes - 20 * 60_000),
      erledigt: iso(letztes - (127 - i) * 5_000),
    }));
    const um = (s: number) => restzeit({
      zustand: 'zusammenfuegen', blaetter, abgeschickt: iso(letztes - 15 * 60_000), noch_nachzulesen: 0,
      jetzt: letztes + s * 1000,
    });
    expect(um(5)).toEqual(alsSpanne(139));
    expect(um(5)!.bis_minuten).toBeGreaterThanOrEqual(141 / 60);
    expect(um(5)).not.toEqual({ von_minuten: 1, bis_minuten: 2 });
    // Ist der Nachlauf verbraucht, bleibt es bei mindestens einer Minute.
    expect(um(300)).toEqual({ von_minuten: 1, bis_minuten: 2 });
  });
});
