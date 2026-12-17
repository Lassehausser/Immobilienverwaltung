// Der Takt des Lesens mit einer Uhr, die nur so tut. ADR 0489; #1647, #659.
//
// Erst die Tore einzeln: Plaetze ueber zwei Konten, Fenster beim Anbieter,
// Drossel nach einer Absage. Dann die Probe: die 128 Blaetter vom 2026-11-10
// gegen einen nachgebauten Lesedienst, der jeden Aufruf so lange braucht wie
// im Lauf gemessen (`lauf-2026-11-10-aufrufe.json`, ohne Namen und Inhalte).
//
// **Was gemessen ist und was nachgebaut.** Gemessen: die Dauer jedes Aufrufs
// und 22,51 Minuten vom Abschicken bis zum letzten fertigen Blatt bei vier
// zugleich. Nachgebaut: alles zwischen den Aufrufen (Datei holen, Datenbank),
// als feste Nebenzeit je Versuch, so gewaehlt, dass der Nachbau mit vier
// Plaetzen die gemessenen 22,51 Minuten trifft. Angenommen, nicht gemessen:
// ein Aufruf dauert beim Anbieter gleich lange, ob vier oder zwanzig zugleich
// laufen, und keiner wird abgesagt.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GRENZEN_DES_ANBIETERS, GRENZEN_DES_SERVERS, WACHSEN_FRUEHESTENS_NACH_MS } from '@/lib/beleg/lesetakt';
import { Lesetakt, PAUSE_NACH_ABSAGE_MS, PLATZ_HOECHSTENS_MS, type Platz, type Taktuhr } from '@/lib/server/lesetakt';

/** Eine Uhr, die springt: `schlafe` wartet auf `weiter`, das immer den naechsten Wecker stellt. */
class Uhrwerk {
  jetzt = 0;
  private nr = 0;
  private wecker: { t: number; nr: number; f: () => void }[] = [];
  readonly uhr: Taktuhr = {
    jetzt: () => this.jetzt,
    schlafe: (ms) => new Promise<void>((f) => { this.wecker.push({ t: this.jetzt + Math.max(0, ms), nr: this.nr++, f }); }),
  };

  /** Laesst die Zeit laufen, bis `arbeit` fertig ist. */
  async bis<T>(arbeit: Promise<T>): Promise<T> {
    let fertig = false;
    void arbeit.then(() => { fertig = true; }, () => { fertig = true; });
    for (;;) {
      await new Promise((r) => setImmediate(r));
      if (fertig) return arbeit;
      this.wecker.sort((a, b) => a.t - b.t || a.nr - b.nr);
      const naechster = this.wecker.shift();
      if (naechster === undefined) throw new Error('Nichts mehr zu tun, und die Arbeit ist nicht fertig.');
      this.jetzt = naechster.t;
      naechster.f();
    }
  }
}

describe('Die Plaetze ueber alle Konten', () => {
  it('gibt einem Konto alle, und einem zweiten die Haelfte, sobald es wartet', async () => {
    const takt = new Lesetakt(new Uhrwerk().uhr, { blaetter_zugleich: 4, bytes_zugleich: 1000 });
    const a: Platz[] = [];
    for (let i = 0; i < 4; i += 1) a.push(await takt.nimmPlatz('a', 10));
    expect(takt.stand()).toMatchObject({ belegt: 4, wartend: 0 });
    expect(takt.gleichzeitigFuer('a')).toBe(4);

    const fuerA = takt.nimmPlatz('a', 10);
    const fuerB: Promise<Platz>[] = [takt.nimmPlatz('b', 10), takt.nimmPlatz('b', 10), takt.nimmPlatz('b', 10)];
    expect(takt.gleichzeitigFuer('b')).toBe(2);
    let anA = false;
    void fuerA.then(() => { anA = true; });

    // a gibt zwei Plaetze zurueck: beide gehen an b, nicht an a.
    a[0].gib();
    a[1].gib();
    const b0 = await fuerB[0];
    const b1 = await fuerB[1];
    await Promise.resolve();
    expect(anA).toBe(false);
    expect(takt.stand()).toMatchObject({ belegt: 4, wartend: 2 });
    // Ein zweites Zurueckgeben desselben Platzes aendert nichts.
    a[0].gib();
    expect(takt.stand()).toMatchObject({ belegt: 4 });

    // a hat noch zwei, b zwei: der naechste freie Platz geht an das Konto mit
    // weniger, bei gleich vielen an den aelteren Wunsch (a).
    a[2].gib();
    await fuerA;
    expect(anA).toBe(true);
    b0.gib();
    await fuerB[2];
    b1.gib();
    expect(takt.stand()).toMatchObject({ wartend: 0 });
  });

  it('gibt einen Platz nach fuenf Minuten von selbst zurueck, wenn ein Versuch haengt', async () => {
    const werk = new Uhrwerk();
    const takt = new Lesetakt(werk.uhr, { blaetter_zugleich: 1, bytes_zugleich: 1000 });
    await takt.nimmPlatz('a', 10);
    const zweiter = await werk.bis(takt.nimmPlatz('b', 10));
    expect(werk.jetzt).toBe(PLATZ_HOECHSTENS_MS);
    zweiter.gib();
    expect(takt.stand()).toMatchObject({ belegt: 0, wartend: 0 });
  });

  it('nennt fuer die Restzeit hoechstens so viele zugleich, wie in die Bytes passen', () => {
    const takt = new Lesetakt(new Uhrwerk().uhr, { blaetter_zugleich: 32, bytes_zugleich: 48 });
    expect(takt.gleichzeitigFuer('a')).toBe(32);
    expect(takt.gleichzeitigFuer('a', 3)).toBe(16);
    expect(takt.gleichzeitigFuer('a', 100)).toBe(1);
  });

  it('haelt die Bytes aller Konten zusammen', async () => {
    const takt = new Lesetakt(new Uhrwerk().uhr, { blaetter_zugleich: 10, bytes_zugleich: 100 });
    const erster = await takt.nimmPlatz('a', 60);
    let zweiter = false;
    const zweit = takt.nimmPlatz('b', 60).then((p) => { zweiter = true; return p; });
    await Promise.resolve();
    expect(zweiter).toBe(false);
    erster.gib();
    (await zweit).gib();
    expect(zweiter).toBe(true);
  });
});

describe('Die Aufrufe beim Anbieter', () => {
  it('wartet, bis die Seiten in die Minute passen, und zaehlt danach die berechneten', async () => {
    const werk = new Uhrwerk();
    const takt = new Lesetakt(werk.uhr);
    const erster = await takt.vorDemAufruf('ocr', 1200);
    expect(werk.jetzt).toBe(0);
    werk.jetzt = 10_000;
    const zweiter = await werk.bis(takt.vorDemAufruf('ocr', 100));
    // Erst wenn die 1200 aus der Minute fallen.
    expect(werk.jetzt).toBe(60_000);
    // Berechnet wurden nur 50: dann haette er gleich gehen koennen.
    takt.nachDemAufruf(zweiter, 100);
    takt.nachDemAufruf(erster, 50);
    werk.jetzt = 61_000;
    await werk.bis(takt.vorDemAufruf('ocr', 1100));
    expect(werk.jetzt).toBe(61_000);
  });

  it('haelt Tokens je Minute und Anfragen je Sekunde des Textmodells', async () => {
    const werk = new Uhrwerk();
    const takt = new Lesetakt(werk.uhr);
    for (let i = 0; i < 16; i += 1) await takt.vorDemAufruf('text', 1000);
    expect(werk.jetzt).toBe(0);
    // Die siebzehnte Anfrage in derselben Sekunde wartet die Sekunde ab.
    await werk.bis(takt.vorDemAufruf('text', 1000));
    expect(werk.jetzt).toBe(1000);
    // Tokens: 17.000 belegt, 490.000 mehr passen nicht in dieselbe Minute.
    await werk.bis(takt.vorDemAufruf('text', 490_000));
    expect(werk.jetzt).toBe(60_000);
    expect(GRENZEN_DES_ANBIETERS.text_tokens_je_minute).toBe(500_000);
  });

  it('wird nach einer Absage langsamer, laesst neue Aufrufe warten und erholt sich', async () => {
    const werk = new Uhrwerk();
    const takt = new Lesetakt(werk.uhr);
    expect(takt.stand().drossel).toBe(GRENZEN_DES_SERVERS.blaetter_zugleich);
    takt.grenzeErreicht('ocr', null);
    expect(takt.stand().drossel).toBe(GRENZEN_DES_SERVERS.blaetter_zugleich / 2);
    // Neue Aufrufe derselben Art warten die Pause ab, das Textmodell nicht.
    await werk.bis(takt.vorDemAufruf('ocr', 1));
    expect(werk.jetzt).toBe(PAUSE_NACH_ABSAGE_MS);
    await werk.bis(takt.vorDemAufruf('text', 1));
    expect(werk.jetzt).toBe(PAUSE_NACH_ABSAGE_MS);
    // Ein Retry-After von 20 Sekunden gilt, laenger als eine Minute nie.
    takt.grenzeErreicht('text', 20_000);
    await werk.bis(takt.vorDemAufruf('text', 1));
    expect(werk.jetzt).toBe(PAUSE_NACH_ABSAGE_MS + 20_000);
    // Erst nach einer halben Minute ohne Absage waechst die Zahl wieder.
    takt.gelungen();
    expect(takt.stand().drossel).toBe(GRENZEN_DES_SERVERS.blaetter_zugleich / 2);
    werk.jetzt = WACHSEN_FRUEHESTENS_NACH_MS;
    takt.gelungen();
    expect(takt.stand().drossel).toBe(GRENZEN_DES_SERVERS.blaetter_zugleich / 2 + 1);
  });

  it('gibt nach einer Absage weniger Plaetze aus, behaelt aber, was gehalten ist', async () => {
    const takt = new Lesetakt(new Uhrwerk().uhr, { blaetter_zugleich: 4, bytes_zugleich: 1000 });
    const gehalten = await Promise.all([1, 2, 3].map(() => takt.nimmPlatz('a', 1)));
    takt.grenzeErreicht('ocr', null);
    let vierter = false;
    const naechster = takt.nimmPlatz('a', 1).then((p) => { vierter = true; return p; });
    gehalten[0].gib();
    await Promise.resolve();
    // Zwei sind noch gehalten, die Drossel erlaubt zwei: kein dritter.
    expect(vierter).toBe(false);
    gehalten[1].gib();
    (await naechster).gib();
    gehalten[2].gib();
  });
});

// --- Die Probe: 128 Fotos vom 2026-11-10 -------------------------------------------

type Aufruf = [art: 0 | 1, ms: number, menge: number];
const LAUF = JSON.parse(readFileSync('lib/server/__tests__/lauf-2026-11-10-aufrufe.json', 'utf8')) as {
  gemessen: { minuten: number; gleichzeitig: number };
  blaetter: [bytes: number, versuche: Aufruf[][]][];
};

/**
 * Was zwischen den Aufrufen eines Versuchs vergeht (Datei holen, Datenbank),
 * im Nachbau als feste Zeit. So gewaehlt, dass der Nachbau mit vier Plaetzen
 * die gemessenen 22,51 Minuten trifft (erster Fall unten).
 */
const NEBENZEIT_MS = 2550;

/** Die Pause vor der ersten Wiederholung (ADR 0311, `WIEDERHOLEN_NACH_S`). */
const ERSTE_PAUSE_MS = 30_000;

/**
 * Liest den Lauf im Nachbau: wie `liesAlle` in lib/server/lesen.ts erst ein
 * Platz, dann das Blatt; jeder Versuch auf einem Platz, jeder Aufruf durch
 * den Takt und so lange wie gemessen.
 */
async function probe(grenzen: { blaetter_zugleich: number; bytes_zugleich: number }, nebenzeit = NEBENZEIT_MS) {
  const werk = new Uhrwerk();
  const takt = new Lesetakt(werk.uhr, grenzen);
  let zugleich = 0;
  let hoechstens = 0;
  let ende = 0;
  const seiten: { am: number; menge: number }[] = [];
  const tokens: { am: number; menge: number }[] = [];

  const reihe = async ([bytes, versuche]: (typeof LAUF.blaetter)[number], erster: Platz) => {
    let platz: Platz | null = erster;
    for (const [i, aufrufe] of versuche.entries()) {
      if (i > 0) await werk.uhr.schlafe(ERSTE_PAUSE_MS);
      const p: Platz = platz ?? await takt.nimmPlatz('konto', bytes);
      platz = null;
      zugleich += 1;
      hoechstens = Math.max(hoechstens, zugleich);
      await werk.uhr.schlafe(nebenzeit);
      for (const [art, ms, menge] of aufrufe) {
        const v = await takt.vorDemAufruf(art === 1 ? 'text' : 'ocr', art === 1 ? 4000 : menge);
        (art === 1 ? tokens : seiten).push({ am: werk.jetzt, menge });
        await werk.uhr.schlafe(ms);
        takt.nachDemAufruf(v, menge);
        takt.gelungen();
      }
      zugleich -= 1;
      p.gib();
    }
    ende = Math.max(ende, werk.jetzt);
  };

  await werk.bis((async () => {
    const laufend: Promise<void>[] = [];
    for (const blatt of LAUF.blaetter) laufend.push(reihe(blatt, await takt.nimmPlatz('konto', blatt[0])));
    await Promise.all(laufend);
  })());

  const jeMinute = (eintraege: typeof seiten) => Math.max(0, ...eintraege.map((e) => eintraege
    .filter((x) => x.am > e.am - 60_000 && x.am <= e.am).reduce((s, x) => s + x.menge, 0)));
  const minuten = ende / 60_000;
  return { minuten, je10: (minuten * 10) / LAUF.blaetter.length, hoechstens, seitenJeMinute: jeMinute(seiten), tokensJeMinute: jeMinute(tokens) };
}

describe('Die Probe: 128 Fotos vom 2026-11-10 gegen einen nachgebauten Lesedienst', () => {
  it('trifft mit vier Plaetzen je Station, wie bisher, den gemessenen Lauf', async () => {
    expect(LAUF.blaetter).toHaveLength(128);
    const vorher = await probe({ blaetter_zugleich: LAUF.gemessen.gleichzeitig, bytes_zugleich: Number.MAX_SAFE_INTEGER });
    expect(vorher.hoechstens).toBe(4);
    expect(Math.abs(vorher.minuten - LAUF.gemessen.minuten)).toBeLessThan(0.1);
    // Gemessen 22,51 Minuten: 1,76 je zehn Blaetter, ueber dem Soll.
    expect(vorher.je10).toBeGreaterThan(1.7);
  });

  it('bleibt mit dem neuen Takt unter 1,7 Minuten je zehn Blaetter, auch mit vierfacher Nebenzeit', async () => {
    const nachher = await probe(GRENZEN_DES_SERVERS);
    // Rechnerisch rund 8 Minuten, 0,62 je zehn Blaetter; begrenzt haben die
    // 48 MiB (19 Blaetter zugleich), nicht der Anbieter.
    expect(nachher.je10).toBeLessThan(1.7);
    expect(nachher.je10).toBeLessThan(0.7);
    expect(nachher.hoechstens).toBeLessThanOrEqual(GRENZEN_DES_SERVERS.blaetter_zugleich);
    expect(nachher.seitenJeMinute).toBeLessThanOrEqual(GRENZEN_DES_ANBIETERS.ocr_seiten_je_minute);
    expect(nachher.tokensJeMinute).toBeLessThanOrEqual(GRENZEN_DES_ANBIETERS.text_tokens_je_minute);

    const langsam = await probe(GRENZEN_DES_SERVERS, 4 * NEBENZEIT_MS);
    expect(langsam.je10).toBeLessThan(1.7);
  });
});
