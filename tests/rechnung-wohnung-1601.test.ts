// Die Wohnung aus der Rechnung (#1601, ADR 0475, Punkt 4): der Name des
// Mieters reicht, gezaehlt werden nur Mietverhaeltnisse, die am Leistungstag
// (ohne ihn am Rechnungsdatum) laufen.
import { describe, expect, it } from 'vitest';
import { einheitAusDerRechnung, vorbelegungAus, type Belegkopf, type Rechnungsbestand } from '../lib/belegvorbelegung.ts';
import type { GepruefterBeleg, GeprueftePosition } from '../lib/beleg/pruefung.ts';

// Ein Paar, das im Haus umgezogen ist: das alte Mietverhaeltnis im DG ist
// beendet, das neue im 1. OG laeuft.
const BESTAND: Rechnungsbestand = {
  wohnungen: [{ id: 'eg', bezeichnung: 'Erdgeschoss' }, { id: 'og1', bezeichnung: '1. Geschoss mitte' }, { id: 'dg', bezeichnung: 'DG' }],
  mietverhaeltnisse: [
    { id: 'mv-eg', einheit_id: 'eg', beginn: '1990-01-01', ende: null, mieter: [{ vorname: 'Erika', nachname: 'Muster' }] },
    { id: 'mv-dg-alt', einheit_id: 'dg', beginn: '2023-05-15', ende: '2025-11-01', mieter: [{ vorname: 'Max', nachname: 'Beispiel' }] },
    { id: 'mv-og1', einheit_id: 'og1', beginn: '2025-11-01', ende: null, mieter: [{ vorname: 'Max', nachname: 'Beispiel' }] },
  ],
};

describe('Einheit aus der Rechnung (#1601)', () => {
  it('ein beendetes Mietverhaeltnis desselben Namens zaehlt nicht mit', () => {
    expect(einheitAusDerRechnung([{ text: 'Fam: Beispiel, Musterstr. 17', lage: true }], BESTAND, { von: '2026-08-20', bis: '2026-08-20' }))
      .toEqual({ einheit_id: 'og1', aus: 'name' });
  });

  it('im Zeitraum beider Mietverhaeltnisse ist es keine', () => {
    expect(einheitAusDerRechnung([{ text: 'Fam: Beispiel', lage: true }], BESTAND, { von: '2025-10-01', bis: '2025-11-30' })).toBeNull();
  });

  it('die Lage muss nicht passen, wenn der Name passt', () => {
    expect(einheitAusDerRechnung([{ text: 'Beispiel (2. Obergeschoss)', lage: true }], BESTAND, { von: '2026-08-20', bis: '2026-08-20' }))
      .toEqual({ einheit_id: 'og1', aus: 'name' });
  });

  it('ohne Leistungstag zaehlt das Rechnungsdatum', () => {
    // Seit ADR 0495 geht eine Reparatur nie direkt auf die Wohnung; der Fall
    // hier ist das Rechnungsdatum, also eine umlagefaehige Zeile.
    const zeile: GeprueftePosition = { bezeichnung: 'Wartung Rauchwarnmelder', betragCent: 10_000, von: null, bis: null, fundstelle: 'Wartung Rauchwarnmelder' };
    const g = {
      form: 'rechnung', istRechnung: true, dokumentart: 'rechnung', empfaenger: null, kategorie: 'traegt_kosten', ausgang: 'vollstaendig',
      vollstaendigkeit: {}, lieferant: 'Sanitär', rechnungsnummer: '1', rechnungsdatum: '2026-07-18',
      bruttobetragCent: 10_000, nettobetragCent: null, ustSatzHundertstel: null, positionen: [zeile], positionsbasis: 'brutto',
      bereitsGezahltCent: null, zahlbetragCent: 10_000, befunde: [], konfidenz: 1,
      wohnung: { wortlaut: 'Duscharmatur in Wohnung Frau Beispiel', fundstelle: null },
    } as unknown as GepruefterBeleg;
    const kopf = { objekt_id: 'o', lieferant: null, rechnungsnummer: null, rechnungsdatum: null, zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 10_000, nettobetrag_cent: null, notiz: null } as Belegkopf;
    const p = vorbelegungAus(g, kopf, BESTAND)!.entwurf.positionen[0];
    expect(p).toMatchObject({ umlageschluessel: 'direktzuordnung', einheit_id: 'og1' });
  });
});
