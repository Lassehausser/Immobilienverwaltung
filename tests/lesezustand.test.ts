// Wann ein Feld klar gelesen ist, und wann ein ganzes Blatt es ist. ADR 0206,
// Punkt 4, mit ADR 0203 fuer den Vertrag und ADR 0216 fuer die eigene
// Abrechnung.
//
// Der erste Block haelt die Regel in lib/lesezustand.ts gegen die Fassung der
// Oberflaeche in components/blattpruefer.tsx. Solange beide stehen, muessen
// sie fuer jede Eingabe dasselbe sagen: sonst uebernaehme die Oberflaeche ohne
// Pruefbildschirm, was der Server ablehnt, oder zeigte die Karte fuer ein
// Blatt, das er angenommen haette.

import { describe, expect, it } from 'vitest';
import {
  pflichtfelderVertrag, uebernahmezustand, unklaresDerAbrechnung, unklaresDerArt, unklaresDerRechnung, unklarePflichtfelderVertrag,
  vertragsfeldZustand, zustandAusFundstelle, zustandAusMessung,
  type GemessenesFeld, type GeleseneAbrechnung, type GelesenePosition,
} from '@/lib/lesezustand';
import {
  zustandAus as zustandAusFundstelleDerOberflaeche, zustandAusMessung as zustandDerOberflaeche,
} from '@/components/blattpruefer';
import { vorbelegungAus } from '@/lib/belegvorbelegung';
import type { GepruefterBeleg } from '@/lib/beleg/pruefung';
import {
  SCHWELLE_KLAR, type Belegvorbelegung, type Fundstelle, type PositionEntwurf, type VorbelegteZeile,
} from '@/lib/vertrag';

function stelle(sicherheit: number): Fundstelle {
  return {
    seite: 1, beleg_id: 'b-1', kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 },
    sicherheit, woerter: 3, text: 'eine Zeile', art: 'text',
  } as Fundstelle;
}

describe('Die Regel steht zweimal und sagt dasselbe', () => {
  const werte: unknown[] = [null, undefined, '', 'Beate', 0, 90_000];
  const sicherheiten: (number | null)[] = [null, 0, SCHWELLE_KLAR - 0.01, SCHWELLE_KLAR, 0.99];
  const stellen: (Fundstelle | null)[] = [null, stelle(0.5), stelle(0.95)];

  it('fuer jede Verbindung aus Wert, Sicherheit, Verankerung und Fundstelle', () => {
    for (const wert of werte) {
      for (const sicherheit of sicherheiten) {
        for (const verankert of [true, false]) {
          for (const fundstelle of stellen) {
            expect(
              zustandAusMessung(wert, sicherheit, verankert, fundstelle),
              JSON.stringify({ wert, sicherheit, verankert, fundstelle: fundstelle?.sicherheit }),
            ).toBe(zustandDerOberflaeche(wert, sicherheit, verankert, fundstelle));
          }
        }
      }
    }
  });
});

describe('Die Regel ohne eigene Sicherheit steht zweimal und sagt dasselbe', () => {
  it('fuer jede Verbindung aus Wert und Fundstelle, wie die Rechnungsmaske misst', () => {
    const ohneZahl = { ...stelle(0.5), sicherheit: null } as Fundstelle;
    for (const wert of [null, undefined, '', 'Versorger', 0, 11_851]) {
      for (const fundstelle of [null, ohneZahl, stelle(0.5), stelle(SCHWELLE_KLAR - 0.01), stelle(SCHWELLE_KLAR), stelle(0.99)]) {
        expect(zustandAusFundstelle(wert, fundstelle), JSON.stringify({ wert, s: fundstelle?.sicherheit }))
          .toBe(zustandAusFundstelleDerOberflaeche(wert, fundstelle));
      }
    }
  });
});

describe('Ein Feld', () => {
  it('ist klar ab der Schwelle, und das Minimum aus Feld und Block zaehlt', () => {
    expect(zustandAusMessung('x', SCHWELLE_KLAR, true, null)).toBe('klar');
    expect(zustandAusMessung('x', 0.99, true, stelle(0.5))).toBe('schwach');
    expect(zustandAusMessung('x', 0.99, false, null)).toBe('schwach');
    expect(zustandAusMessung(null, 0.99, true, null)).toBe('nicht_gefunden');
    expect(zustandAusMessung('x', null, false, null)).toBe('ohne_aussage');
  });

  it('eine in Mark gefundene Kaution ist gefunden, aber nicht klar (Issue #315)', () => {
    const kaution: GemessenesFeld = { wert: null, sicherheit: 0.99, verankert: true, fundstelle: null, aus_dm_pfennig: 300_000 };
    expect(vertragsfeldZustand(kaution)).toBe('schwach');
  });
});

describe('Die Pflichtfelder eines Vertrags', () => {
  it('sind Beginn und Name immer, Anschrift und Wohnung nur, wenn sie neu entstehen', () => {
    expect(pflichtfelderVertrag({ objektNeu: false, einheitNeu: false }))
      .toEqual(['beginn', 'mieter_vorname', 'mieter_nachname']);
    expect(pflichtfelderVertrag({ objektNeu: true, einheitNeu: true })).toEqual([
      'beginn', 'mieter_vorname', 'mieter_nachname',
      'objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort', 'einheit_bezeichnung',
    ]);
  });

  const klar = (wert: string): GemessenesFeld => ({ wert, sicherheit: 0.97, verankert: true, fundstelle: null });

  it('nennt jedes, das nicht klar ist -- ein einziges genuegt', () => {
    const felder = {
      beginn: klar('2013-03-01'),
      mieter_vorname: klar('Clara'),
      mieter_nachname: { ...klar('Beispielfrau'), sicherheit: 0.6 },
      objekt_strasse: klar('Klarweg'),
    };
    expect(unklarePflichtfelderVertrag(felder, { objektNeu: false, einheitNeu: false })).toEqual(['mieter_nachname']);
    // Mit neuem Haus zaehlt die Anschrift, und drei ihrer Felder fehlen.
    expect(unklarePflichtfelderVertrag(felder, { objektNeu: true, einheitNeu: false }))
      .toEqual(['mieter_nachname', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort']);
  });

  it('ist durchweg klar, wenn jedes Pflichtfeld klar ist, gleich wie die uebrigen stehen', () => {
    const felder = {
      beginn: klar('2013-03-01'), mieter_vorname: klar('Clara'), mieter_nachname: klar('Beispielfrau'),
      kaution_cent: { wert: 90_000, sicherheit: 0.2, verankert: true, fundstelle: null },
    };
    expect(unklarePflichtfelderVertrag(felder, { objektNeu: false, einheitNeu: false })).toEqual([]);
  });
});

describe('Eine eigene Abrechnung', () => {
  const sicher = { sicherheit: 0.98, verankert: true };

  function position(teil: Partial<GelesenePosition> = {}): GelesenePosition {
    return {
      kostenart_text: 'Müllabfuhr', kostenart_code: 'muellbeseitigung', kostenart_mehrdeutig: [],
      schluessel: 'wohnflaeche', schluessel_mehrdeutig: [], gesamt_cent: 120_000, betrag_einheit_cent: 30_000,
      ...teil,
    };
  }

  function blatt(teil: Partial<GeleseneAbrechnung> = {}): GeleseneAbrechnung {
    return {
      objekt_id: 'haus-1',
      objekt_strasse: 'Praxisweg', objekt_hausnummer: '3', objekt_plz: '10115', objekt_ort: 'Berlin',
      zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
      positionen: [position(), position({ kostenart_text: 'Grundsteuer', kostenart_code: 'grundsteuer' })],
      sicherheiten: {
        objekt_strasse: sicher, objekt_hausnummer: sicher, objekt_plz: sicher, objekt_ort: sicher,
        abrechnungszeitraum: sicher, 'kostenart.1': sicher, 'kostenart.2': sicher,
      },
      fundstellen: {},
      ...teil,
    };
  }

  it('ist durchweg klar, wenn Haus, Anschrift, Zeitraum und jede Zeile klar sind', () => {
    expect(unklaresDerAbrechnung(blatt())).toEqual([]);
  });

  it('nennt einen schwachen Zeitraum und eine schwache Zeile', () => {
    const v = blatt();
    const unklar = unklaresDerAbrechnung({
      ...v,
      sicherheiten: { ...v.sicherheiten, abrechnungszeitraum: { sicherheit: 0.7, verankert: true }, 'kostenart.2': { sicherheit: 0.98, verankert: false } },
    });
    expect(unklar).toEqual(['abrechnungszeitraum', 'kostenart.2.betrag']);
  });

  it('nimmt die Blocksicherheit der Fundstelle, wenn sie niedriger ist', () => {
    expect(unklaresDerAbrechnung(blatt({ fundstellen: { 'kostenart.1': stelle(0.5) } }))).toEqual(['kostenart.1.betrag']);
  });

  it('haelt bei einer mehrdeutigen Kostenart und einem offenen Schluessel an (ADR 0216)', () => {
    const unklar = unklaresDerAbrechnung(blatt({
      positionen: [
        position({ kostenart_code: null, kostenart_mehrdeutig: ['wasserversorgung', 'entwaesserung'] }),
        position({ kostenart_text: 'Grundsteuer', kostenart_code: 'grundsteuer', schluessel: null }),
      ],
    }));
    expect(unklar).toEqual(['kostenart.1.kostenart', 'kostenart.2.schluessel']);
  });

  it('haelt ohne Haus, ohne Betrag, ohne Zeitraumende und ohne jede Zeile an', () => {
    expect(unklaresDerAbrechnung(blatt({ objekt_id: null }))).toEqual(['objekt']);
    expect(unklaresDerAbrechnung(blatt({ positionen: [position({ gesamt_cent: null, betrag_einheit_cent: null })] })))
      .toEqual(['kostenart.1.betrag']);
    expect(unklaresDerAbrechnung(blatt({ zeitraum_bis: null }))).toEqual(['abrechnungszeitraum']);
    expect(unklaresDerAbrechnung(blatt({ positionen: [] }))).toEqual(['positionen']);
  });

  it('nennt eine nicht gelesene Anschrift', () => {
    expect(unklaresDerAbrechnung(blatt({ objekt_plz: null }))).toEqual(['objekt_plz']);
  });
});

// --- Die Rechnung, ADR 0306, Issue #793 --------------------------------------
//
// Je Bedingung aus "Was bei einer Rechnung klar heisst" ein Fall dagegen; der
// Fall dafuer ist jedes Mal die durchweg klare Rechnung darunter, an der
// genau eine Angabe geaendert wird. Die Probe: ein Abfallbescheid mit zwei
// Zeilen, Muellabfuhr und Strassenreinigung, zusammen 412,80 Euro.

describe('Was an einer Rechnung nicht durchweg klar ist (ADR 0306)', () => {
  const KLAR = 0.95;

  function position(teil: Partial<PositionEntwurf> = {}): PositionEntwurf {
    return {
      kostenart_code: 'muellbeseitigung', betrag_cent: 30_000,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: null, einheit_id: null, betraege_je_einheit: [],
      ...teil,
    };
  }
  function herkunft(teil: Partial<VorbelegteZeile> = {}): VorbelegteZeile {
    return { wortlaut: 'Müllabfuhr', fundstelle: 'Müllabfuhr 300,00', warum: null, kandidaten: [], betrag_aus: 'zeile', ...teil };
  }
  function rechnung(
    teil: Partial<Belegvorbelegung['entwurf']> = {},
    positionen = [position(), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 })],
    zeilen = [herkunft(), herkunft({ wortlaut: 'Straßenreinigung', fundstelle: 'Straßenreinigung 112,80' })],
  ): Belegvorbelegung {
    return {
      entwurf: {
        objekt_id: 'b0000000-0000-4000-8000-000000000001', lieferant: 'Abfallbetrieb', rechnungsnummer: 'A-17',
        rechnungsdatum: '2025-02-10', zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 41_280,
        nettobetrag_cent: null, notiz: null, positionen, ...teil,
      },
      zeilen,
    };
  }
  /** Jede Stelle, die zu einer durchweg klaren Rechnung gehoert, klar gelesen. */
  function stellen(teil: Record<string, Fundstelle | undefined> = {}): Record<string, Fundstelle> {
    const alle: Record<string, Fundstelle | undefined> = {
      lieferant: stelle(KLAR), rechnungsnummer: stelle(KLAR), rechnungsdatum: stelle(KLAR), bruttobetrag: stelle(KLAR),
      'position.1.betrag': stelle(KLAR), 'position.1.zeitraum': stelle(KLAR),
      'position.2.betrag': stelle(KLAR), 'position.2.zeitraum': stelle(KLAR),
      ...teil,
    };
    return Object.fromEntries(Object.entries(alle).filter((e): e is [string, Fundstelle] => e[1] !== undefined));
  }

  it('ist leer, wenn alles klar gelesen ist', () => {
    expect(unklaresDerRechnung(rechnung(), stellen())).toEqual([]);
  });

  it('Objekt: ohne Zuordnung nicht klar', () => {
    expect(unklaresDerRechnung(rechnung({ objekt_id: null }), stellen())).toEqual(['objekt']);
  });

  it('beim Abflussprinzip haelt der Leistungszeitraum nichts auf (ADR 0363, Punkt 7)', () => {
    const ohneZeitraum = stellen({ 'position.1.zeitraum': undefined, 'position.2.zeitraum': stelle(SCHWELLE_KLAR - 0.2) });
    expect(unklaresDerRechnung(rechnung(), ohneZeitraum)).toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
    expect(unklaresDerRechnung(rechnung(), ohneZeitraum, { abfluss: true })).toEqual([]);
    expect(unklaresDerRechnung(rechnung(), ohneZeitraum, { abfluss: false })).toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
    // Alles andere bleibt, wie es ist.
    expect(unklaresDerRechnung(rechnung(), stellen({ rechnungsdatum: undefined }), { abfluss: true })).toEqual(['rechnungsdatum']);
  });

  describe('Lieferant, Rechnungsdatum und Gesamtbetrag', () => {
    it('sind klar ab der Schwelle, und genau an ihr', () => {
      expect(unklaresDerRechnung(rechnung(), stellen({
        lieferant: stelle(SCHWELLE_KLAR), rechnungsdatum: stelle(SCHWELLE_KLAR), bruttobetrag: stelle(SCHWELLE_KLAR),
      }))).toEqual([]);
    });

    it('sind nicht klar unter der Schwelle, je einzeln', () => {
      for (const feld of ['lieferant', 'rechnungsdatum', 'bruttobetrag']) {
        expect(unklaresDerRechnung(rechnung(), stellen({ [feld]: stelle(SCHWELLE_KLAR - 0.01) })), feld).toEqual([feld]);
      }
    });

    it('sind nicht klar ohne Fundstelle', () => {
      for (const feld of ['lieferant', 'rechnungsdatum', 'bruttobetrag']) {
        expect(unklaresDerRechnung(rechnung(), stellen({ [feld]: undefined })), feld).toEqual([feld]);
      }
    });

    it('sind nicht klar ohne Wert, auch mit klarer Fundstelle', () => {
      expect(unklaresDerRechnung(rechnung({ lieferant: null }), stellen())).toEqual(['lieferant']);
      expect(unklaresDerRechnung(rechnung({ rechnungsdatum: null }), stellen())).toEqual(['rechnungsdatum']);
      expect(unklaresDerRechnung(rechnung({ bruttobetrag_cent: null }), stellen())).toEqual(['bruttobetrag']);
    });

    it('eine Fundstelle ohne Sicherheitszahl ist verankert und gilt als klar, wie in der Maske', () => {
      const ohneZahl = { ...stelle(KLAR), sicherheit: null } as Fundstelle;
      expect(unklaresDerRechnung(rechnung(), stellen({ lieferant: ohneZahl }))).toEqual([]);
    });
  });

  describe('Die Kostenart je Position', () => {
    it('ist klar, wenn eine steht, kein Satz und keine Kandidaten dabei sind und der Katalog nicht nachfragt', () => {
      expect(unklaresDerRechnung(rechnung(), stellen())).not.toContain('position.1.kostenart');
    });

    it('ist nicht klar ohne Kostenart', () => {
      const v = rechnung({}, [position({ kostenart_code: null }), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.1.kostenart']);
    });

    it('ist nicht klar, wenn die Lesung einen Satz sagt, warum sie keine vorschlaegt', () => {
      const v = rechnung({}, undefined, [herkunft({ warum: 'Diese Bezeichnung kennt das System nicht.' }), herkunft()]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.1.kostenart']);
    });

    it('ist nicht klar, wenn mehrere Kostenarten infrage kommen', () => {
      const v = rechnung({}, undefined, [herkunft(), herkunft({ kandidaten: ['strassenreinigung', 'muellbeseitigung'] })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.2.kostenart']);
    });

    it('ist nicht klar, wenn der Katalog zur Umlagefaehigkeit nachfragt (Hauswart)', () => {
      const v = rechnung({}, [position(), position({ kostenart_code: 'hauswart', betrag_cent: 11_280 })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.2.kostenart']);
    });

    it('ist nicht klar mit einem Code, den der Katalog nicht kennt', () => {
      const v = rechnung({}, [position({ kostenart_code: 'gibt_es_nicht' }), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.1.kostenart']);
    });
  });

  describe('Der Betrag je Position', () => {
    it('ist nicht klar, wenn die Zeile unter der Schwelle gelesen ist', () => {
      // Ergeben die Zeilen den Rechnungsbetrag, sind sie seit ADR 0492, Punkt 3
      // klar; hier geht die Summe um einen Cent nicht auf.
      expect(unklaresDerRechnung(rechnung({ bruttobetrag_cent: 41_281 }), stellen({ 'position.2.betrag': stelle(0.6) }))).toEqual(['position.2.betrag']);
      expect(unklaresDerRechnung(rechnung(), stellen({ 'position.2.betrag': stelle(0.6) }))).toEqual([]);
    });

    it('ist nicht klar ohne Fundstelle oder ohne Betrag', () => {
      expect(unklaresDerRechnung(rechnung(), stellen({ 'position.1.betrag': undefined }))).toEqual(['position.1.betrag']);
      const v = rechnung({}, [position({ betrag_cent: null }), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.1.betrag']);
    });

    it('bei einer einzigen Position ist es der Gesamtbetrag, gemessen an dessen Fundstelle', () => {
      const eine = rechnung({}, [position({ betrag_cent: 41_280 })], [herkunft({ betrag_aus: 'rechnungsbetrag' })]);
      // Die Zeile selbst hat keine Fundstelle fuer den Betrag; das haelt nicht an.
      expect(unklaresDerRechnung(eine, stellen({ 'position.1.betrag': undefined }))).toEqual([]);
      expect(unklaresDerRechnung(eine, stellen({ bruttobetrag: stelle(0.6) }))).toEqual(['bruttobetrag', 'position.1.betrag']);
    });
  });

  describe('Der Leistungszeitraum je Position', () => {
    it('ist nicht klar ohne Fundstelle position.<n>.zeitraum, etwa wenn der Zeitraum nicht in der Zeile steht', () => {
      expect(unklaresDerRechnung(rechnung(), stellen({ 'position.1.zeitraum': undefined, 'position.2.zeitraum': undefined })))
        .toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
    });

    it('ist nicht klar unter der Schwelle', () => {
      expect(unklaresDerRechnung(rechnung(), stellen({ 'position.1.zeitraum': stelle(0.8) }))).toEqual(['position.1.zeitraum']);
    });

    it('ist nicht klar ohne Beginn, auch mit klarer Fundstelle', () => {
      const v = rechnung({}, [position(), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280, leistungszeitraum_von: null, leistungszeitraum_bis: null })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.2.zeitraum']);
    });

    it('ein einzelner Tag ist ein Zeitraum mit Anfang gleich Ende', () => {
      const v = rechnung({}, [
        position({ leistungszeitraum_von: '2025-05-06', leistungszeitraum_bis: '2025-05-06' }),
        position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 }),
      ]);
      expect(unklaresDerRechnung(v, stellen())).toEqual([]);
    });

    it('ist nicht klar mit nur einem Ende, auch mit klarer Fundstelle', () => {
      const v = rechnung({}, [position({ leistungszeitraum_bis: null }), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 })]);
      expect(unklaresDerRechnung(v, stellen())).toEqual(['position.1.zeitraum']);
    });
  });

  it('ohne jede Position nicht klar', () => {
    expect(unklaresDerRechnung(rechnung({}, [], []), stellen())).toEqual(['positionen']);
  });

  it('der Verteilerschluessel und die Rechnungsnummer zaehlen nicht', () => {
    expect(unklaresDerRechnung(rechnung(), stellen({ rechnungsnummer: stelle(0.2) }))).toEqual([]);
    expect(unklaresDerRechnung(rechnung({ rechnungsnummer: null }), stellen())).toEqual([]);
    // Ohne Schluessel ist die Probe ohnehin; mit einem aendert sich nichts.
    const v = rechnung({}, [position({ umlageschluessel: 'einheiten' }), position({ kostenart_code: 'strassenreinigung', betrag_cent: 11_280 })]);
    expect(unklaresDerRechnung(v, stellen())).toEqual([]);
  });

  it('ohne Mehrheitsrechnung: eine schwache Angabe unter allen klaren genuegt, und jede wird genannt', () => {
    expect(unklaresDerRechnung(rechnung(), stellen({ 'position.2.zeitraum': stelle(0.89) }))).toEqual(['position.2.zeitraum']);
    // Ein Cent neben der Summe, sonst machte sie den Betrag klar (ADR 0492, Punkt 3).
    expect(unklaresDerRechnung(rechnung({ objekt_id: null, bruttobetrag_cent: 41_281 }), stellen({ lieferant: stelle(0.1), 'position.1.betrag': stelle(0.1) })))
      .toEqual(['objekt', 'lieferant', 'position.1.betrag']);
  });

  it('an der Vorbelegung, wie lib/server/belegentwurf.ts sie bildet', () => {
    const v = vorbelegungAus({
      form: 'rechnung', istRechnung: true, dokumentart: 'gebuehrenbescheid',
      bruttobetragCent: 41_280, nettobetragCent: null,
      positionen: [
        { bezeichnung: 'Müllabfuhr', betragCent: 30_000, von: '2025-01-01', bis: '2025-12-31', fundstelle: 'Müllabfuhr 300,00' },
        { bezeichnung: 'Straßenreinigung', betragCent: 11_280, von: '2025-01-01', bis: '2025-12-31', fundstelle: 'Straßenreinigung 112,80' },
      ],
    } as unknown as GepruefterBeleg, {
      objekt_id: 'b0000000-0000-4000-8000-000000000001', lieferant: 'Abfallbetrieb', rechnungsnummer: 'A-17',
      rechnungsdatum: '2025-02-10', zahlungsdatum: null, bezahlt_im_jahr: null, bruttobetrag_cent: 41_280,
      nettobetrag_cent: null, notiz: null,
    })!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['muellbeseitigung', 'strassenreinigung']);
    expect(unklaresDerRechnung(v, stellen())).toEqual([]);
    // Steht der Zeitraum nicht in den Zeilen, gibt es nur die anderen Stellen.
    expect(unklaresDerRechnung(v, stellen({ 'position.1.zeitraum': undefined, 'position.2.zeitraum': undefined })))
      .toEqual(['position.1.zeitraum', 'position.2.zeitraum']);
  });
});

describe('Der Zustand einer Uebernahme', () => {
  it('kennt drei Zustaende, und der Haken geht vor', () => {
    expect(uebernahmezustand(false, null)).toBe('nicht_uebernommen');
    expect(uebernahmezustand(false, '2026-09-30T10:00:00Z')).toBe('ungeprueft');
    expect(uebernahmezustand(true, '2026-09-30T10:00:00Z')).toBe('geprueft');
    expect(uebernahmezustand(true, null)).toBe('geprueft');
  });
});

// ADR 0321, Gegenprobe der Kosten: liegen Textmodell und Fragebogen ueber
// Kreuz, ist die Rechnung nicht durchweg klar und geht nicht ohne Klick durch.
describe('Die Art einer Rechnung', () => {
  it('ist unklar bei schwerem Befund zur Art, sonst nicht', () => {
    expect(unklaresDerArt([{ art: 'fragebogen_art_weicht_ab', gewicht: 'schwer' }])).toEqual(['dokumentart']);
    expect(unklaresDerArt([{ art: 'fragebogen_art_weicht_ab', gewicht: 'leicht' }])).toEqual([]);
    expect(unklaresDerArt([{ art: 'rechnung_zeilensumme', gewicht: 'schwer' }])).toEqual([]);
    expect(unklaresDerArt(null)).toEqual([]);
  });
});
