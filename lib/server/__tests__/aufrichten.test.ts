// Quer fotografierte Blaetter aufrichten, am Server. ADR 0490; Issue #1648,
// Teil C. Ohne Datenbank, mit dem Nachbau aus `nachbau-datenbank.ts`; die
// Fassungen mit sharp an einem kleinen, ausgedachten Bild.

import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { Nachbau, NUTZER, type Zeile } from './nachbau-datenbank';
import { drehungenAus, richteAufNachDemLesen, setzeDrehung } from '@/lib/server/aufrichten';
import { anzeigefassung, anzeigepfad, bekommtAnzeige } from '@/lib/server/anzeige';
import { dokumentaufbau } from '@/lib/server/blatt';

/** Eine quer fotografierte Seite mit dem Kopf rechts, wie am 2026-11-10. */
const QUER = {
  dimensions: { width: 4032, height: 3024 },
  blocks: Array.from({ length: 10 }, (_, i) => ({
    type: 'text', content: 'Rechnungsnummer 24-00042',
    topLeftX: 3400 - i * 60, topLeftY: 480, bottomRightX: 3450 - i * 60, bottomRightY: 1380,
  })),
};
/** Eine aufrechte Seite. */
const AUFRECHT = {
  dimensions: { width: 720, height: 1019 },
  blocks: Array.from({ length: 10 }, (_, i) => ({
    type: 'text', content: 'Die Miete betraegt 600 Euro.',
    topLeftX: 70, topLeftY: 100 + i * 20, bottomRightX: 500, bottomRightY: 115 + i * 20,
  })),
};

/** Kennungen wie in der Datenbank. */
const ID = {
  q: '00000000-0000-4000-8000-000000000001', a: '00000000-0000-4000-8000-000000000002',
  j: '00000000-0000-4000-8000-000000000003', h: '00000000-0000-4000-8000-000000000004',
  x: '00000000-0000-4000-8000-000000000005', o: '00000000-0000-4000-8000-000000000006',
};

function lege(db: Nachbau, id: string, endung: string, teil: Zeile = {}): Zeile {
  const zeile: Zeile = {
    id, benutzer_id: NUTZER, datei_pfad: `${NUTZER}/eingang/${id}.${endung}`, teil_von: null, seite: 1,
    ausrichtung: 1, inhaltsdrehung_von_hand: false, erstellt_am: db.jetzt(), ...teil,
  };
  db.tabellen.beleg.push(zeile);
  return zeile;
}

/** Ein kleines Querformat als PNG, rechts blau: der Kopf des Blattes. */
async function querbild(): Promise<Uint8Array> {
  const roh = Buffer.alloc(40 * 20 * 3);
  for (let y = 0; y < 20; y += 1) for (let x = 0; x < 40; x += 1) roh[(y * 40 + x) * 3 + (x >= 20 ? 2 : 0)] = 255;
  return new Uint8Array(await sharp(roh, { raw: { width: 40, height: 20, channels: 3 } }).png().toBuffer());
}

/** Der Nachbau mit einer Ablage, die das Bild liefert und Abgelegtes merkt; `scheitert`: das Ablegen geht nicht. */
function mitAblage(db: Nachbau, bild: Uint8Array, abgelegt: string[], scheitert = false) {
  const angemeldet = db.als();
  const client = angemeldet.client as unknown as { storage: { from: () => Record<string, unknown> } };
  const ablage = client.storage.from();
  client.storage.from = () => ({
    ...ablage,
    download: async () => ({ data: new Blob([Buffer.from(bild)]), error: null }),
    upload: async (pfad: string) => {
      if (scheitert) return { data: null, error: { message: 'Ablage nicht erreichbar' } };
      abgelegt.push(pfad);
      return { data: { path: pfad }, error: null };
    },
  });
  return angemeldet;
}

describe('Nach dem Lesen (ADR 0490, Punkt 3)', () => {
  it('legt erst die gedrehte Fassung ab, dann die Drehung, und schreibt nichts fuer ein aufrechtes Blatt', async () => {
    const db = new Nachbau();
    lege(db, ID.q, 'png');
    lege(db, ID.a, 'png');
    const abgelegt: string[] = [];
    const angemeldet = mitAblage(db, await querbild(), abgelegt);

    expect(await richteAufNachDemLesen(angemeldet, ID.q, await querbild(), { pages: [QUER] }, false)).toEqual([270]);
    expect(abgelegt).toEqual([`${NUTZER}/anzeige/${ID.q}-1-d270.webp`]);
    expect(await richteAufNachDemLesen(angemeldet, ID.a, await querbild(), { pages: [AUFRECHT] }, false)).toBeNull();

    const zeile = (id: string) => db.tabellen.beleg.find((z) => z.id === id);
    expect(zeile(ID.q)?.inhaltsdrehung).toEqual([270]);
    expect(zeile(ID.a)?.inhaltsdrehung).toBeUndefined();
    // Noch einmal gelesen, dieselbe Drehung: nichts zu schreiben.
    const vorher = db.abfragen.filter((a) => a.art === 'update').length;
    expect(await richteAufNachDemLesen(angemeldet, ID.q, await querbild(), { pages: [QUER] }, false)).toBeNull();
    expect(db.abfragen.filter((a) => a.art === 'update').length).toBe(vorher);
  });

  it('dreht je Seite: in einem PDF nur die quer liegende', () => {
    expect(drehungenAus([AUFRECHT, AUFRECHT, QUER, AUFRECHT], 'u/eingang/p.pdf', 1)).toEqual([0, 0, 270, 0]);
  });

  it('laesst die Rahmen ungedreht, wenn es keine gedrehte Fassung gibt', async () => {
    const db = new Nachbau();
    lege(db, ID.q, 'png');
    const abgelegt: string[] = [];
    const angemeldet = mitAblage(db, await querbild(), abgelegt, true);
    expect(await richteAufNachDemLesen(angemeldet, ID.q, await querbild(), { pages: [QUER] }, false)).toBeNull();
    expect(db.tabellen.beleg.find((z) => z.id === ID.q)?.inhaltsdrehung).toBeUndefined();
  });

  it('ueberschreibt keine Drehung, die der Vermieter selbst gesetzt hat', async () => {
    const db = new Nachbau();
    lege(db, ID.h, 'png', { inhaltsdrehung: null, inhaltsdrehung_von_hand: true });
    const abgelegt: string[] = [];
    const angemeldet = mitAblage(db, await querbild(), abgelegt);
    expect(await richteAufNachDemLesen(angemeldet, ID.h, await querbild(), { pages: [QUER] }, false)).toBeNull();
    expect(db.tabellen.beleg.find((z) => z.id === ID.h)?.inhaltsdrehung).toBeNull();
    expect(abgelegt).toEqual([]);
  });

  it('dreht ein JPEG mit EXIF nicht zweimal', async () => {
    const db = new Nachbau();
    // Gespeichert quer mit EXIF 6, die Zeilen im gespeicherten Bild senkrecht:
    // angezeigt steht es aufrecht.
    lege(db, ID.j, 'jpg', { ausrichtung: 6 });
    const seite = {
      dimensions: { width: 4032, height: 3024 },
      blocks: Array.from({ length: 10 }, (_, i) => ({
        type: 'text', content: 'Rechnungsnummer 24-00042',
        topLeftX: 400 + i * 60, topLeftY: 300, bottomRightX: 450 + i * 60, bottomRightY: 2400,
      })),
    };
    expect(await richteAufNachDemLesen(db.als(), ID.j, new Uint8Array(), { pages: [seite] }, false)).toBeNull();
  });

  it('wirft nie, auch ohne Seiten oder ohne Blatt', async () => {
    const db = new Nachbau();
    expect(await richteAufNachDemLesen(db.als(), 'fehlt', new Uint8Array(), { pages: [QUER] })).toBeNull();
    expect(await richteAufNachDemLesen(db.als(), 'fehlt', new Uint8Array(), null)).toBeNull();
  });
});

describe('Die Rahmen drehen mit (ADR 0490, Punkt 4)', () => {
  it('gibt jeder Seite die eigene Drehung und die nach dem Inhalt', async () => {
    const db = new Nachbau();
    lege(db, 'q', 'heic', { inhaltsdrehung: [270] });
    db.tabellen.beleg_extraktion.push({ id: 'l1', beleg_id: 'q', rohantwort: { pages: [QUER] }, erstellt_am: db.jetzt() });
    const aufbau = await dokumentaufbau(db.als().client, 'q');
    // HEIC gilt als aufgerichtet (1), dazu 270: Ausrichtung 8.
    expect(aufbau?.seiten.map((s) => s.ausrichtung)).toEqual([8]);

    lege(db, 'j', 'jpg', { ausrichtung: 6, inhaltsdrehung: [90] });
    db.tabellen.beleg_extraktion.push({ id: 'l2', beleg_id: 'j', rohantwort: { pages: [QUER] }, erstellt_am: db.jetzt() });
    // JPEG: EXIF 6 (90) und 90 nach dem Inhalt: 180, Ausrichtung 3.
    expect((await dokumentaufbau(db.als().client, 'j'))?.seiten.map((s) => s.ausrichtung)).toEqual([3]);

    lege(db, 'x', 'heic');
    db.tabellen.beleg_extraktion.push({ id: 'l3', beleg_id: 'x', rohantwort: { pages: [AUFRECHT] }, erstellt_am: db.jetzt() });
    expect((await dokumentaufbau(db.als().client, 'x'))?.seiten.map((s) => s.ausrichtung)).toEqual([1]);
  });
});

describe('Die gedrehte Anzeigefassung (ADR 0490, Punkt 4)', () => {
  it('traegt die Drehung im Namen, damit keine alte ungedrehte gilt', () => {
    expect(anzeigepfad('u', 'b', 1)).toBe('u/anzeige/b-1.webp');
    expect(anzeigepfad('u', 'b', 3, 270)).toBe('u/anzeige/b-3-d270.webp');
  });

  it('bekommt ein JPEG nur gedreht, HEIC und PDF immer', () => {
    expect(bekommtAnzeige('image/jpeg')).toBe(false);
    expect(bekommtAnzeige('image/jpeg', [0])).toBe(false);
    expect(bekommtAnzeige('image/jpeg', [90])).toBe(true);
    expect(bekommtAnzeige('image/heic')).toBe(true);
    expect(bekommtAnzeige('application/xml', [90])).toBe(false);
  });

  it('dreht das Bild im Uhrzeigersinn: aus quer wird hochkant, der Kopf rechts kommt nach oben', async () => {
    // 40 x 20, rechts blau: der Kopf des Blattes.
    const roh = Buffer.alloc(40 * 20 * 3);
    for (let y = 0; y < 20; y += 1) for (let x = 0; x < 40; x += 1) roh[(y * 40 + x) * 3 + (x >= 20 ? 2 : 0)] = 255;
    const png = await sharp(roh, { raw: { width: 40, height: 20, channels: 3 } }).png().toBuffer();
    const [fassung] = (await anzeigefassung(new Uint8Array(png), 'image/png', [270])) ?? [];
    expect(fassung).toBeDefined();
    const { data, info } = await sharp(Buffer.from(fassung)).raw().toBuffer({ resolveWithObject: true });
    expect([info.width, info.height]).toEqual([20, 40]);
    const oben = data[(2 * info.width + 10) * info.channels + 2];
    const unten = data[(37 * info.width + 10) * info.channels + 2];
    expect(oben).toBeGreaterThan(200);
    expect(unten).toBeLessThan(60);
    // Ungedreht bekommt ein PNG keine Fassung.
    expect(await anzeigefassung(new Uint8Array(png), 'image/png')).toBeNull();
  });
});

describe('Der Notweg: die Drehung von Hand (ADR 0490, Punkt 5)', () => {
  it('setzt die Drehung, legt die Fassung vorher ab und merkt, dass sie von Hand ist', async () => {
    const db = new Nachbau();
    lege(db, ID.q, 'png');
    const abgelegt: string[] = [];
    const angemeldet = mitAblage(db, await querbild(), abgelegt);
    expect(await setzeDrehung(angemeldet, ID.q, { seite_in_datei: 1, grad: 90 }))
      .toEqual({ ok: true, beleg_id: ID.q, inhaltsdrehung: [90] });
    expect(abgelegt).toEqual([`${NUTZER}/anzeige/${ID.q}-1-d90.webp`]);
    expect(db.tabellen.beleg.find((z) => z.id === ID.q)).toMatchObject({ inhaltsdrehung: [90], inhaltsdrehung_von_hand: true });
    // Danach liest das Blatt neu: die Hand bleibt.
    expect(await richteAufNachDemLesen(angemeldet, ID.q, await querbild(), { pages: [QUER] }, false)).toBeNull();
    expect(db.tabellen.beleg.find((z) => z.id === ID.q)?.inhaltsdrehung).toEqual([90]);
    // Zurueck auf 0: die Spalte wird wieder leer, ein PNG braucht keine Fassung.
    await setzeDrehung(angemeldet, ID.q, { seite_in_datei: 1, grad: 0 });
    expect(db.tabellen.beleg.find((z) => z.id === ID.q)?.inhaltsdrehung).toBeNull();
  });

  it('setzt nichts, wenn die gedrehte Fassung nicht entsteht', async () => {
    const db = new Nachbau();
    lege(db, ID.q, 'png');
    const angemeldet = mitAblage(db, await querbild(), [], true);
    expect(await setzeDrehung(angemeldet, ID.q, { seite_in_datei: 1, grad: 90 })).toMatchObject({ ok: false, code: 'serverfehler' });
    expect(db.tabellen.beleg.find((z) => z.id === ID.q)?.inhaltsdrehung).toBeUndefined();
  });

  it('sagt ab ohne rechten Winkel, ohne Seite, ohne Bild, ohne Blatt und mit falscher Kennung', async () => {
    const db = new Nachbau();
    lege(db, ID.q, 'png');
    lege(db, ID.x, 'xml');
    lege(db, ID.o, 'pdf', { datei_pfad: null });
    const angemeldet = mitAblage(db, await querbild(), []);
    expect(await setzeDrehung(angemeldet, ID.q, { seite_in_datei: 1, grad: 45 }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'anfrage_ungeformt', feld: 'grad' });
    expect(await setzeDrehung(angemeldet, ID.q, { seite_in_datei: 0, grad: 90 }))
      .toMatchObject({ ok: false, feld: 'seite_in_datei' });
    // Ein Bild hat nur eine Seite.
    expect(await setzeDrehung(angemeldet, ID.q, { seite_in_datei: 2, grad: 90 }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'anfrage_ungeformt', feld: 'seite_in_datei' });
    expect(await setzeDrehung(angemeldet, ID.q, null)).toMatchObject({ ok: false, feld: 'seite_in_datei' });
    expect(await setzeDrehung(angemeldet, ID.x, { seite_in_datei: 1, grad: 90 }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig', kennung: 'anfrage_ungeformt', feld: 'id' });
    expect(await setzeDrehung(angemeldet, ID.o, { seite_in_datei: 1, grad: 90 }))
      .toMatchObject({ ok: false, code: 'nicht_lesbar', kennung: 'keine_datei' });
    expect(await setzeDrehung(angemeldet, '00000000-0000-4000-8000-0000000000ff', { seite_in_datei: 1, grad: 90 }))
      .toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    expect(await setzeDrehung(angemeldet, 'keine-kennung', { seite_in_datei: 1, grad: 90 }))
      .toMatchObject({ ok: false, code: 'beleg_nicht_gefunden', kennung: 'gibt_es_nicht_mehr' });
  });
});
