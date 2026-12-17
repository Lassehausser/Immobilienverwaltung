// Tests zur Erkennung doppelt erfasster Rechnungen.
//
// Der gefährliche Fall ist nicht „derselbe Betrag zweimal" — der fiele beim
// Durchsehen vielleicht auf. Gefährlich ist die mehrseitige Rechnung, die beim
// Einlesen falsch getrennt wurde: Blatt 1 trägt eine Zwischensumme, Blatt 2 die
// Endsumme einschließlich dieser Zwischensumme. Die Beträge sind verschieden,
// der überlappende Teil zählt doppelt, und keine einzige Zahl sieht auffällig
// aus. Issue #137, ADR 0130.

import { describe, expect, it } from 'vitest';
import {
  doppelverdacht, kernDerNummer, kernDesNamens, NUMMER_MINDESTLAENGE,
  type Belegkennzeichen,  doppelteKostenpositionen,
  type Kostenpositionskennzeichen, fruehereDateien, type Dateikennzeichen,
} from '@/lib/doppelerfassung';
import { dieselbeDateiAus } from '@/lib/server/dieselbe-datei';

function beleg(aenderung: Partial<Belegkennzeichen> = {}): Belegkennzeichen {
  return {
    id: 'b-neu',
    lieferant: 'Stadtwerke Karlsruhe GmbH',
    rechnungsnummer: 'RE-2024/0815',
    rechnungsdatum: '2024-03-14',
    bruttobetragCent: 48_390,
    ...aenderung,
  };
}

describe('Der Kern einer Rechnungsnummer', () => {
  it('zieht dieselbe Nummer aus verschiedenen Schreibweisen', () => {
    // Genau diese Streuung erzeugt die Texterkennung.
    const erwartet = 'RE20240815';
    for (const schreibweise of ['RE-2024/0815', 'RE 2024 0815', 're2024-0815', ' RE/2024 0815 ']) {
      expect(kernDerNummer(schreibweise), schreibweise).toBe(erwartet);
    }
  });

  it('gibt null für eine zu kurze Nummer', () => {
    // Eine "7" kommt in einem Bestand mehrfach vor, ohne dass etwas doppelt
    // waere. Solche Belege fallen auf die zweite Regel zurueck.
    expect(NUMMER_MINDESTLAENGE).toBe(4);
    for (const kurz of ['7', '12', 'A-1', '  --  ']) {
      expect(kernDerNummer(kurz), kurz).toBeNull();
    }
    expect(kernDerNummer('1234')).toBe('1234');
  });

  it('gibt null für nichts', () => {
    expect(kernDerNummer(null)).toBeNull();
    expect(kernDerNummer(undefined)).toBeNull();
    expect(kernDerNummer('')).toBeNull();
  });
});

describe('Der Kern eines Lieferantennamens', () => {
  it('ist unempfindlich gegen Schreibweise und Abstand', () => {
    expect(kernDesNamens('Stadtwerke  Karlsruhe GmbH'))
      .toBe(kernDesNamens('stadtwerke karlsruhe gmbh'));
  });

  it('schneidet die Rechtsform nicht ab', () => {
    // "Meier GmbH" und "Meier KG" koennen zwei Firmen sein. Diese Datei raet
    // nicht.
    expect(kernDesNamens('Meier GmbH')).not.toBe(kernDesNamens('Meier KG'));
  });

  it('behält Umlaute', () => {
    expect(kernDesNamens('Müller & Söhne')).toBe('MÜLLERSÖHNE');
  });
});

describe('Dieselbe Rechnungsnummer', () => {
  it('genügt allein — auch bei verschiedenem Betrag', () => {
    // **Der Kern dieses Issues.** Die falsch getrennte mehrseitige Rechnung
    // hat auf beiden Blaettern dieselbe Nummer und verschiedene Betraege.
    // Wuerde die Regel zusaetzlich denselben Betrag verlangen, fienge sie
    // genau den gefaehrlichsten Fall nicht.
    const [t] = doppelverdacht(beleg({ bruttobetragCent: 48_390 }), [
      beleg({ id: 'b-alt', bruttobetragCent: 12_100 }),
    ]);
    expect(t.grund).toBe('rechnungsnummer');
    expect(t.belegId).toBe('b-alt');
  });

  it('findet sie auch anders geschrieben', () => {
    const [t] = doppelverdacht(beleg({ rechnungsnummer: 'RE-2024/0815' }), [
      beleg({ id: 'b-alt', rechnungsnummer: 're 2024 0815' }),
    ]);
    expect(t?.grund).toBe('rechnungsnummer');
  });

  it('schweigt bei verschiedenen Nummern', () => {
    // Zwei Rechnungen desselben Lieferanten am selben Tag ueber denselben
    // Betrag sind moeglich — Abschlag und Nachzahlung etwa. Stehen beide
    // Nummern da und sind verschieden, ist es nicht dieselbe Rechnung.
    expect(doppelverdacht(beleg({ rechnungsnummer: 'RE-2024/0815' }), [
      beleg({ id: 'b-alt', rechnungsnummer: 'RE-2024/0816' }),
    ])).toEqual([]);
  });

  it('nennt jeden Treffer, nicht nur den ersten', () => {
    // Wer dreimal dieselbe Rechnung erfasst hat, soll nicht zweimal
    // nacheinander denselben Hinweis wegklicken.
    const t = doppelverdacht(beleg(), [
      beleg({ id: 'b-1' }), beleg({ id: 'b-2' }),
    ]);
    expect(t.map((x) => x.belegId)).toEqual(['b-1', 'b-2']);
  });

  it('lässt den Beleg selbst aus', () => {
    expect(doppelverdacht(beleg({ id: 'b-7' }), [beleg({ id: 'b-7' })])).toEqual([]);
  });
});

describe('Ohne brauchbare Nummer', () => {
  const ohneNummer = { rechnungsnummer: null };

  it('greift, wenn Lieferant, Betrag und Datum alle drei stimmen', () => {
    const [t] = doppelverdacht(beleg(ohneNummer), [beleg({ id: 'b-alt', ...ohneNummer })]);
    expect(t.grund).toBe('lieferant_betrag_datum');
  });

  it('greift auch, wenn nur eine Seite eine Nummer hat', () => {
    // Der haeufige Fall: einmal gelesen, einmal von Hand ohne Nummer erfasst.
    const [t] = doppelverdacht(beleg(ohneNummer), [beleg({ id: 'b-alt' })]);
    expect(t?.grund).toBe('lieferant_betrag_datum');
  });

  it('verlangt alle drei', () => {
    for (const abweichung of [
      { lieferant: 'Andere Firma AG' },
      { bruttobetragCent: 48_391 },
      { rechnungsdatum: '2024-03-15' },
    ]) {
      expect(
        doppelverdacht(beleg(ohneNummer), [beleg({ id: 'b-alt', ...ohneNummer, ...abweichung })]),
        JSON.stringify(abweichung),
      ).toEqual([]);
    }
  });

  it('schweigt, wenn eine der drei Angaben fehlt', () => {
    // Zwei Belege ohne Lieferant und ohne Datum waeren sonst allein durch
    // denselben Betrag verdaechtig, und gleiche Betraege sind haeufig.
    for (const luecke of [{ lieferant: null }, { rechnungsdatum: null }]) {
      const neu = beleg({ ...ohneNummer, ...luecke });
      const alt = beleg({ id: 'b-alt', ...ohneNummer, ...luecke });
      expect(doppelverdacht(neu, [alt]), JSON.stringify(luecke)).toEqual([]);
    }
  });

  it('behandelt eine zu kurze Nummer wie keine', () => {
    // "keine Nummer" und "eine Nummer, die nichts sagt" sollen gleich
    // aussehen.
    const [t] = doppelverdacht(beleg({ rechnungsnummer: '7' }), [
      beleg({ id: 'b-alt', rechnungsnummer: '9' }),
    ]);
    expect(t?.grund).toBe('lieferant_betrag_datum');
  });
});

describe('Was der Verdacht mitgibt', () => {
  it('nennt die Angaben des anderen Belegs, nicht die eigenen', () => {
    // Der Hinweis soll sagen, **welcher** Beleg schon da ist. Stuenden dort
    // die eigenen Angaben, waere er wertlos.
    const [t] = doppelverdacht(beleg(), [beleg({
      id: 'b-alt',
      lieferant: 'Stadtwerke Karlsruhe GmbH',
      rechnungsdatum: '2024-03-01',
      bruttobetragCent: 12_100,
    })]);
    expect(t).toMatchObject({
      belegId: 'b-alt',
      rechnungsdatum: '2024-03-01',
      bruttobetragCent: 12_100,
    });
  });

  it('nennt, wann der andere Beleg hochgeladen wurde, wo der Bestand es weiss (#1109)', () => {
    const [mitZeit] = doppelverdacht(beleg(), [beleg({ id: 'b-alt', erstelltAm: '2026-10-12T18:51:05Z' })]);
    expect(mitZeit.hochgeladenAm).toBe('2026-10-12T18:51:05Z');
    const [ohneZeit] = doppelverdacht(beleg(), [beleg({ id: 'b-alt' })]);
    expect(ohneZeit.hochgeladenAm).toBeNull();
  });

  it('bleibt still, wenn nichts da ist', () => {
    expect(doppelverdacht(beleg(), [])).toEqual([]);
  });
});

describe('Die fertige Abrechnung, kurz vor der Freigabe', () => {
  /* Die zweite Stelle aus Issue #137. `doppelverdacht()` faengt zwei Belege,
     die sich aehnlich sehen. Zwei, die sich NICHT aehnlich sehen -- anderer
     Lieferantenname, keine Nummer, anderes Datum -- kommen durch, und ihre
     Kosten stehen danach zweimal in derselben Abrechnung. */
  function pos(teil: Partial<Kostenpositionskennzeichen> = {}): Kostenpositionskennzeichen {
    return {
      id: teil.id ?? 'p1',
      belegId: teil.belegId ?? 'b1',
      kostenartId: teil.kostenartId ?? 'heizung',
      betragCent: teil.betragCent ?? 120_000,
      vonDatum: teil.vonDatum ?? '2024-01-01',
      bisDatum: teil.bisDatum ?? '2024-12-31',
      ...teil,
    };
  }

  it('meldet zwei gleiche Positionen aus zwei Belegen', () => {
    const befunde = doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1' }),
      pos({ id: 'p2', belegId: 'b2' }),
    ]);
    expect(befunde).toHaveLength(1);
    expect(befunde[0].positionen).toEqual(['p1', 'p2']);
    expect(befunde[0].belege).toEqual(['b1', 'b2']);
    expect(befunde[0].betragCent).toBe(120_000);
  });

  /* Die wichtigste der vier Bedingungen. Zwei gleiche Zeilen auf demselben
     Beleg sind der Normalfall: zwei Zaehler, zwei Aufgaenge, zwei Wohnungen. */
  it('schweigt bei zwei gleichen Zeilen auf demselben Beleg', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1' }),
      pos({ id: 'p2', belegId: 'b1' }),
    ])).toEqual([]);
  });

  it('schweigt bei verschiedenen Betraegen', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1', betragCent: 120_000 }),
      pos({ id: 'p2', belegId: 'b2', betragCent: 120_001 }),
    ])).toEqual([]);
  });

  it('schweigt bei verschiedenen Kostenarten', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1', kostenartId: 'heizung' }),
      pos({ id: 'p2', belegId: 'b2', kostenartId: 'wasser' }),
    ])).toEqual([]);
  });

  it('schweigt bei Zeitraeumen, die sich nicht beruehren', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1', vonDatum: '2023-01-01', bisDatum: '2023-12-31' }),
      pos({ id: 'p2', belegId: 'b2', vonDatum: '2024-01-01', bisDatum: '2024-12-31' }),
    ])).toEqual([]);
  });

  it('meldet bei Zeitraeumen, die sich an einem Tag beruehren', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1', vonDatum: '2023-01-01', bisDatum: '2024-01-01' }),
      pos({ id: 'p2', belegId: 'b2', vonDatum: '2024-01-01', bisDatum: '2024-12-31' }),
    ])).toHaveLength(1);
  });

  /* Ein fehlendes Datum schliesst nichts aus. Die Gegenannahme liesse genau
     die Positionen durch, bei denen am wenigsten bekannt ist. */
  it('haelt ein fehlendes Datum fuer ueberlappend', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1', vonDatum: null, bisDatum: null }),
      pos({ id: 'p2', belegId: 'b2' }),
    ])).toHaveLength(1);
  });

  it('fasst drei Erfassungen zu einem Befund zusammen, nicht zu dreien', () => {
    const befunde = doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1' }),
      pos({ id: 'p2', belegId: 'b2' }),
      pos({ id: 'p3', belegId: 'b3' }),
    ]);
    expect(befunde).toHaveLength(1);
    expect(befunde[0].positionen).toEqual(['p1', 'p2', 'p3']);
  });

  /* Die Gegenprobe zur Filterung: eine Gruppe aus zwei Zeilen desselben Belegs
     und einer dritten mit fremdem Zeitraum darf nichts melden. */
  it('laesst eine Position mit fremdem Zeitraum aus der Gruppe fallen', () => {
    expect(doppelteKostenpositionen([
      pos({ id: 'p1', belegId: 'b1' }),
      pos({ id: 'p2', belegId: 'b1' }),
      pos({ id: 'p3', belegId: 'b2', vonDatum: '2020-01-01', bisDatum: '2020-12-31' }),
    ])).toEqual([]);
  });

  it('schweigt bei einer einzelnen Position', () => {
    expect(doppelteKostenpositionen([pos()])).toEqual([]);
  });
});

// --- Dieselbe Datei zweimal, Issue #436 ---------------------------------------
//
// Zwei Faelle, entschieden von Lasse am 2026-09-30: "hochgeladen" im selben
// Objekt oder ohne Objekt, "uebernommen" in einem anderen Objekt, das die
// Datei schon uebernommen hat. Zwischen zwei Objekten sonst nichts (ADR 0130,
// "Viertens").

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

function datei(
  id: string, sha256: string | null, erstelltAm: string,
  weiteres: Partial<Dateikennzeichen> = {},
): Dateikennzeichen {
  return { id, teilVon: null, sha256, erstelltAm, objektId: 'haus-1', uebernommen: false, ...weiteres };
}

describe('Dieselbe Datei im selben Objekt oder ohne Objekt', () => {
  it('nennt an beiden unbestaetigten Exemplaren das andere (ADR 0365, #1037)', () => {
    const befund = fruehereDateien([
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('kopie', A, '2026-09-30T11:00:00Z'),
    ]);
    expect([...befund.keys()].sort()).toEqual(['erste', 'kopie']);
    expect(befund.get('kopie')).toMatchObject({
      grund: 'hochgeladen', zeile: { id: 'erste' }, erstes: false, frei: false,
    });
    expect(befund.get('erste')).toMatchObject({
      grund: 'hochgeladen', zeile: { id: 'kopie' }, erstes: true, frei: true,
    });
  });

  it('nennt nichts am bestaetigten Exemplar, nur am anderen', () => {
    const aelterBestaetigt = fruehereDateien([
      datei('erste', A, '2026-09-30T10:00:00Z', { uebernommen: true, bestaetigt: true }),
      datei('kopie', A, '2026-09-30T11:00:00Z'),
    ]);
    expect([...aelterBestaetigt.keys()]).toEqual(['kopie']);
    const juengerBestaetigt = fruehereDateien([
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('kopie', A, '2026-09-30T11:00:00Z', { uebernommen: true, bestaetigt: true }),
    ]);
    expect([...juengerBestaetigt.keys()]).toEqual(['erste']);
    // Das erste Exemplar, neben einem bestaetigten: Hinweis ja, frei nein,
    // sonst zaehlte dieselbe Rechnung zweimal.
    expect(juengerBestaetigt.get('erste')).toMatchObject({ erstes: true, frei: false });
  });

  it('ein ohne Klick uebernommenes Exemplar gilt als unbestaetigt, macht das andere aber unfrei', () => {
    const befund = fruehereDateien([
      datei('erste', A, '2026-09-30T10:00:00Z', { uebernommen: true, bestaetigt: false }),
      datei('kopie', A, '2026-09-30T11:00:00Z'),
    ]);
    expect(befund.get('erste')).toMatchObject({ grund: 'hochgeladen', erstes: true, frei: true });
    expect(befund.get('kopie')).toMatchObject({ grund: 'hochgeladen', erstes: false, frei: false });
  });

  it('der Lauf vom 2026-10-12, Stand 21:44: alle vier Exemplare tragen den Hinweis, bis eines bestaetigt ist', () => {
    // Zwei Paare, je zweimal hochgeladen: die Rechnung des Messdienstes (R)
    // und die Heizkostenabrechnung (H). Vor dem Bestaetigen.
    const R = 'c'.repeat(64);
    const H = 'd'.repeat(64);
    const zeilen = [
      datei('r-1', R, '2026-10-12T18:51:05Z'),
      datei('h-1', H, '2026-10-12T18:51:23Z'),
      datei('r-2', R, '2026-10-12T19:09:32Z'),
      datei('h-2', H, '2026-10-12T19:09:59Z'),
    ];
    expect([...fruehereDateien(zeilen).keys()].sort()).toEqual(['h-1', 'h-2', 'r-1', 'r-2']);
    // Lasse bestaetigt r-1 und h-2: an ihnen verschwindet der Hinweis, an
    // r-2 und h-1 bleibt er. h-1 ist das aeltere und das, das weg sollte.
    const danach = fruehereDateien([
      datei('r-1', R, '2026-10-12T18:51:05Z', { uebernommen: true, bestaetigt: true }),
      datei('h-1', H, '2026-10-12T18:51:23Z'),
      datei('r-2', R, '2026-10-12T19:09:32Z'),
      datei('h-2', H, '2026-10-12T19:09:59Z', { uebernommen: true, bestaetigt: true }),
    ]);
    expect([...danach.keys()].sort()).toEqual(['h-1', 'r-2']);
    expect(danach.get('h-1')).toMatchObject({ zeile: { id: 'h-2' }, erstes: true, frei: false });
    // Entfernt er r-2 und h-1, steht kein Hinweis mehr da.
    expect(fruehereDateien([
      datei('r-1', R, '2026-10-12T18:51:05Z', { uebernommen: true, bestaetigt: true }),
      datei('h-2', H, '2026-10-12T19:09:59Z', { uebernommen: true, bestaetigt: true }),
    ]).size).toBe(0);
  });

  it('nennt es auch, wenn eines der beiden noch kein Objekt hat', () => {
    const imEingang = fruehereDateien([
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('kopie', A, '2026-09-30T11:00:00Z', { objektId: null }),
    ]);
    expect(imEingang.get('kopie')).toMatchObject({ grund: 'hochgeladen', zeile: { id: 'erste' } });
    const frueherImEingang = fruehereDateien([
      datei('erste', A, '2026-09-30T10:00:00Z', { objektId: null }),
      datei('kopie', A, '2026-09-30T11:00:00Z', { objektId: 'haus-2' }),
    ]);
    expect(frueherImEingang.get('kopie')?.grund).toBe('hochgeladen');
  });

  it('schweigt bei verschiedenen Dateien und bei Belegen ohne Fingerabdruck', () => {
    expect(fruehereDateien([
      datei('x', A, '2026-09-30T10:00:00Z'),
      datei('y', B, '2026-09-30T11:00:00Z'),
      datei('alt-1', null, '2026-09-01T10:00:00Z'),
      datei('alt-2', null, '2026-09-02T10:00:00Z'),
    ]).size).toBe(0);
  });

  it('nennt bei drei gleichen Dateien je das frueheste andere, und nur die erste ist frei', () => {
    const befund = fruehereDateien([
      datei('dritte', A, '2026-09-30T12:00:00Z'),
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('zweite', A, '2026-09-30T11:00:00Z'),
    ]);
    expect(befund.get('zweite')!.zeile.id).toBe('erste');
    expect(befund.get('dritte')!.zeile.id).toBe('erste');
    expect(befund.get('erste')!.zeile.id).toBe('zweite');
    expect(['erste', 'zweite', 'dritte'].map((k) => befund.get(k)!.frei)).toEqual([true, false, false]);
  });

  it('nennt bei drei gleichen Dateien alle anderen, in der Reihenfolge des Hochladens (#1109)', () => {
    const befund = fruehereDateien([
      datei('dritte', A, '2026-09-30T12:00:00Z'),
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('zweite', A, '2026-09-30T11:00:00Z'),
    ]);
    expect(befund.get('erste')!.andere.map((z) => z.id)).toEqual(['zweite', 'dritte']);
    expect(befund.get('zweite')!.andere.map((z) => z.id)).toEqual(['erste', 'dritte']);
    expect(befund.get('dritte')!.andere.map((z) => z.id)).toEqual(['erste', 'zweite']);
    // Das erste der Liste ist immer `zeile`.
    for (const b of befund.values()) expect(b.andere[0]).toBe(b.zeile);
  });

  it('nennt ein anderes Dokument einmal, auch wenn zwei seiner Seiten dieselbe Datei tragen', () => {
    const befund = fruehereDateien([
      datei('einzeln', A, '2026-09-30T12:00:00Z'),
      datei('stapel', A, '2026-09-30T10:00:00Z'),
      datei('stapel-s2', A, '2026-09-30T10:00:01Z', { teilVon: 'stapel' }),
    ]);
    expect(befund.get('einzeln')!.andere.map((z) => z.id)).toEqual(['stapel']);
  });

  it('haengt den Hinweis an den Kopf und liest Objekt und Haken dort', () => {
    // Die Folgeseite traegt selbst kein Objekt; ihr Kopf liegt in haus-1.
    const frueher = fruehereDateien([
      datei('rechnung', A, '2026-09-30T10:00:00Z'),
      datei('vertrag', B, '2026-09-30T11:00:00Z'),
      datei('vertrag-s2', A, '2026-09-30T11:00:01Z', { teilVon: 'vertrag', objektId: 'haus-9' }),
    ]);
    expect([...frueher.keys()].sort()).toEqual(['rechnung', 'vertrag']);
    expect(frueher.get('vertrag')).toMatchObject({ grund: 'hochgeladen', zeile: { id: 'rechnung' } });
    expect(frueher.get('rechnung')).toMatchObject({ grund: 'hochgeladen', zeile: { id: 'vertrag-s2' } });
  });

  it('nennt eine fruehere Folgeseite, und wer den Hinweis baut, nimmt deren Kopf', () => {
    const frueher = fruehereDateien([
      datei('vertrag', B, '2026-09-30T10:00:00Z'),
      datei('vertrag-s2', A, '2026-09-30T10:00:01Z', { teilVon: 'vertrag' }),
      datei('einzeln', A, '2026-09-30T12:00:00Z'),
    ]);
    expect(frueher.get('einzeln')!.zeile).toMatchObject({ id: 'vertrag-s2', teilVon: 'vertrag' });
    expect(frueher.get('vertrag')).toMatchObject({ zeile: { id: 'einzeln' }, erstes: true });
  });

  it('haelt zwei gleiche Seiten desselben Dokuments nicht fuer eine Kopie im Bestand', () => {
    // Das meldet das Zusammenfuegen mit dem Grund 'duplikat', nicht diese Probe.
    expect(fruehereDateien([
      datei('kopf', A, '2026-09-30T10:00:00Z'),
      datei('kopf-s2', A, '2026-09-30T10:00:01Z', { teilVon: 'kopf' }),
    ]).size).toBe(0);
  });

  it('entscheidet bei gleichem Zeitpunkt nach der Kennung, in jeder Reihenfolge gleich', () => {
    const zeilen = [datei('k-2', A, '2026-09-30T10:00:00Z'), datei('k-1', A, '2026-09-30T10:00:00Z')];
    expect(fruehereDateien(zeilen).get('k-2')).toMatchObject({ zeile: { id: 'k-1' }, erstes: false });
    expect(fruehereDateien([...zeilen].reverse()).get('k-2')!.zeile.id).toBe('k-1');
    expect(fruehereDateien(zeilen).get('k-1')).toMatchObject({ zeile: { id: 'k-2' }, erstes: true });
    expect(fruehereDateien([...zeilen].reverse()).get('k-1')!.erstes).toBe(true);
  });

  it('vergisst das fruehere, sobald es nicht mehr im Bestand steht', () => {
    expect(fruehereDateien([datei('kopie', A, '2026-09-30T11:00:00Z')]).size).toBe(0);
  });
});

describe('Was der Hinweis der Oberflaeche mitgibt (#1109)', () => {
  const zeilen = new Map<string, Record<string, unknown>>([
    ['erste', { id: 'erste', objekt_id: 'haus-1', original_dateiname: 'rechnung.pdf' }],
    ['zweite', { id: 'zweite', objekt_id: 'haus-1', original_dateiname: 'rechnung (1).pdf' }],
    ['dritte', { id: 'dritte', objekt_id: 'haus-1', original_dateiname: 'rechnung (2).pdf' }],
  ]);
  const hinweis = (kennzeichen: Dateikennzeichen[], fuer: string) =>
    dieselbeDateiAus(fruehereDateien(kennzeichen).get(fuer)!, zeilen, new Map(), new Map([['haus-1', 'Haus 1']]));

  it('sagt am ersten Exemplar, ob es noch ohne Klick zaehlen darf', () => {
    const frei = hinweis([
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('zweite', A, '2026-09-30T11:00:00Z'),
    ], 'erste');
    expect(frei).toMatchObject({ erstes_exemplar: true, frei: true });
    // Ist die spaetere Kopie bestaetigt, zaehlt sie schon: das erste Exemplar
    // traegt den Hinweis weiter, aber ohne Ein-Klick.
    const gesperrt = hinweis([
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('zweite', A, '2026-09-30T11:00:00Z', { uebernommen: true, bestaetigt: true }),
    ], 'erste');
    expect(gesperrt).toMatchObject({ erstes_exemplar: true, frei: false, beleg_id: 'zweite' });
  });

  it('nennt alle anderen Exemplare mit Namen, Zeit und Objekt', () => {
    const d = hinweis([
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('zweite', A, '2026-09-30T11:00:00Z'),
      datei('dritte', A, '2026-09-30T12:00:00Z'),
    ], 'zweite');
    expect(d.beleg_id).toBe('erste');
    expect(d.andere).toEqual([
      {
        beleg_id: 'erste', name: null, original_dateiname: 'rechnung.pdf',
        hochgeladen_am: '2026-09-30T10:00:00Z', objekt_id: 'haus-1', objekt_name: 'Haus 1',
      },
      {
        beleg_id: 'dritte', name: null, original_dateiname: 'rechnung (2).pdf',
        hochgeladen_am: '2026-09-30T12:00:00Z', objekt_id: 'haus-1', objekt_name: 'Haus 1',
      },
    ]);
  });
});

describe('Dieselbe Datei in einem anderen Objekt', () => {
  it('schweigt, solange keines der beiden uebernommen ist (Viertens)', () => {
    expect(fruehereDateien([
      datei('haus-1-rechnung', A, '2026-09-30T10:00:00Z'),
      datei('haus-2-rechnung', A, '2026-09-30T11:00:00Z', { objektId: 'haus-2' }),
    ]).size).toBe(0);
  });

  it('warnt am noch zu pruefenden, sobald das andere uebernommen ist, gleich welches zuerst da war', () => {
    const zeilen = [
      datei('haus-1-rechnung', A, '2026-09-30T10:00:00Z'),
      datei('haus-2-rechnung', A, '2026-09-30T11:00:00Z', { objektId: 'haus-2', uebernommen: true }),
    ];
    const befund = fruehereDateien(zeilen);
    expect([...befund.keys()]).toEqual(['haus-1-rechnung']);
    expect(befund.get('haus-1-rechnung')).toMatchObject({ grund: 'uebernommen', zeile: { id: 'haus-2-rechnung' } });
  });

  it('schweigt, wenn beide uebernommen sind: dann gilt sie fuer beide', () => {
    expect(fruehereDateien([
      datei('haus-1-rechnung', A, '2026-09-30T10:00:00Z', { uebernommen: true }),
      datei('haus-2-rechnung', A, '2026-09-30T11:00:00Z', { objektId: 'haus-2', uebernommen: true }),
    ]).size).toBe(0);
  });

  it('liest den Haken am Kopf, nicht an der Folgeseite', () => {
    const befund = fruehereDateien([
      datei('haus-2-kopf', B, '2026-09-30T09:00:00Z', { objektId: 'haus-2', uebernommen: true }),
      datei('haus-2-s2', A, '2026-09-30T09:00:01Z', { teilVon: 'haus-2-kopf', objektId: null, uebernommen: false }),
      datei('haus-1-rechnung', A, '2026-09-30T10:00:00Z'),
    ]);
    expect(befund.get('haus-1-rechnung')).toMatchObject({ grund: 'uebernommen', zeile: { id: 'haus-2-s2' } });
  });

  it('laesst die Kopie im selben Objekt vorgehen, wenn beides zutrifft', () => {
    const befund = fruehereDateien([
      datei('haus-2-rechnung', A, '2026-09-30T09:00:00Z', { objektId: 'haus-2', uebernommen: true }),
      datei('erste', A, '2026-09-30T10:00:00Z'),
      datei('kopie', A, '2026-09-30T11:00:00Z'),
    ]);
    expect(befund.get('kopie')).toMatchObject({ grund: 'hochgeladen', zeile: { id: 'erste' } });
    // Seit ADR 0365 traegt auch die erste den Hinweis auf die Kopie, und er
    // geht vor. Frei ist sie nicht: im anderen Objekt zaehlt dieselbe Datei.
    expect(befund.get('erste')).toMatchObject({ grund: 'hochgeladen', zeile: { id: 'kopie' }, frei: false });
  });
});
