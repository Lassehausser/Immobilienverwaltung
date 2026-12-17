// Das Formular einer Rechnung, vorbelegt aus der Lesung. ADR 0261, Issue #584.
//
// Ohne Datenbank geprueft, an den Sollwerten des Testlaufs vom 2026-10-02
// (ohne Namen):
//
// 1. **Eine Zeile oder keine: der ganze Rechnungsbetrag.** Die Wasserrechnung
//    traegt eine Zeile ueber netto 58,93 Euro; vorbelegt werden die 63,06,
//    die bezahlt wurden. Der Grundsteuerbescheid ueber 118,51 Euro ebenso.
// 2. **Mehrere Zeilen: jede mit ihrem Betrag**, nichts angeglichen. Die
//    Hausgeldabrechnung der Wohnung mit ihren zehn Zeilen „Ihr Anteil“.
// 3. **Die Kostenart aus der Wortliste**, sonst leer mit dem Satz.
// 4. **Kein Schluessel**, der kommt bei der Abrechnung (ADR 0254).
// 5. **Was keine Kosten traegt, bekommt nichts.**
// 6. **Der Abgleich** haelt fest, was aus der Vorbelegung wurde (Punkt 8).

import { describe, expect, it } from 'vitest';
import { nettoAufRechnungsbetrag, vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import { deuteKostenart } from '@/lib/beleg/zuordnung';
import { vergleicheVorbelegung } from '@/lib/server/feldabgleich';
import type { GepruefterBeleg, GeprueftePosition } from '@/lib/beleg/pruefung';
import type { BestaetigungEingang } from '@/lib/vertrag';

const KOPF: Belegkopf = {
  objekt_id: 'b0000000-0000-4000-8000-000000000001',
  lieferant: 'Versorger',
  rechnungsnummer: 'R-1',
  rechnungsdatum: '2026-08-06',
  zahlungsdatum: null,
  bezahlt_im_jahr: null,
  bruttobetrag_cent: null,
  nettobetrag_cent: null,
  notiz: null,
};

function zeile(bezeichnung: string | null, betragCent: number | null, von = '2025-01-01', bis = '2025-12-31'): GeprueftePosition {
  return { bezeichnung, betragCent, von, bis, fundstelle: bezeichnung };
}

function lesung(teil: Partial<GepruefterBeleg>): GepruefterBeleg {
  return {
    form: 'rechnung',
    istRechnung: true,
    dokumentart: 'rechnung',
    bruttobetragCent: null,
    nettobetragCent: null,
    positionen: [],
    ...teil,
  } as GepruefterBeleg;
}

describe('Eine gelesene Zeile oder keine', () => {
  it('Wasser: der Rechnungsbetrag in voller Hoehe, nicht der Nettobetrag der Zeile', () => {
    const v = vorbelegungAus(lesung({
      bruttobetragCent: 6_306,
      nettobetragCent: 5_893,
      positionen: [zeile('Messpreis Wasserzähler', 5_893, '2025-07-07', '2026-06-30')],
    }), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({
      betrag_cent: 6_306,
      leistungszeitraum_von: '2025-07-07',
      leistungszeitraum_bis: '2026-06-30',
      umlageschluessel: null,
      einheit_id: null,
      betraege_je_einheit: [],
    });
    expect(v.zeilen[0]).toMatchObject({ wortlaut: 'Messpreis Wasserzähler', betrag_aus: 'rechnungsbetrag' });
  });

  it('Grundsteuer: eine Kostenart, 118,51 Euro, mit Zeitraum', () => {
    const v = vorbelegungAus(lesung({
      dokumentart: 'gebuehrenbescheid',
      bruttobetragCent: 11_851,
      positionen: [zeile('Grundsteuer B', 11_851)],
    }), KOPF)!;
    expect(v.entwurf.positionen).toEqual([{
      kostenart_code: deuteKostenart('Grundsteuer B').code,
      betrag_cent: 11_851,
      leistungszeitraum_von: '2025-01-01',
      leistungszeitraum_bis: '2025-12-31',
      umlageschluessel: null,
      einheit_id: null,
      betraege_je_einheit: [],
    }]);
    expect(v.entwurf.positionen[0].kostenart_code).not.toBeNull();
  });

  it('keine gelesene Zeile: eine Position ueber den Rechnungsbetrag, ohne Kostenart', () => {
    const v = vorbelegungAus(lesung({ bruttobetragCent: 12_000 }), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({
      kostenart_code: null, betrag_cent: 12_000, leistungszeitraum_von: null, leistungszeitraum_bis: null,
    });
    expect(v.zeilen[0]).toEqual({
      wortlaut: null, fundstelle: null, warum: null, kandidaten: [], betrag_aus: 'rechnungsbetrag',
    });
  });

  it('ohne gelesenen Rechnungsbetrag: der der Spalte, dann der der Zeile', () => {
    const ausSpalte = vorbelegungAus(lesung({ positionen: [zeile('Wartung', 5_000)] }), {
      ...KOPF, bruttobetrag_cent: 5_950,
    })!;
    expect(ausSpalte.entwurf.positionen[0].betrag_cent).toBe(5_950);
    const ausZeile = vorbelegungAus(lesung({ positionen: [zeile('Wartung', 5_000)] }), KOPF)!;
    expect(ausZeile.entwurf.positionen[0].betrag_cent).toBe(5_000);
    expect(ausZeile.zeilen[0].betrag_aus).toBe('zeile');
  });
});

describe('Mehrere gelesene Zeilen', () => {
  // Die Hausgeldabrechnung der Wohnung: sechs umlagefaehige Zeilen, zusammen
  // 613,33 Euro, und vier, die nicht umgelegt werden duerfen.
  const HAUSGELD: [string, number][] = [
    ['Außenanlagen', 4_626],
    ['Hausreinigung/Winterdienst', 34_038],
    ['Versicherung', 12_742],
    ['Müllabfuhr', 7_468],
    ['Niederschlagswasser', 1_493],
    ['Allgemeinstrom', 966],
    ['Zuführung Erhaltungsrücklage', 33_788],
    ['Verwaltervergütung', 34_629],
    ['Reparaturen', 29_560],
    ['Bankspesen', 1_437],
  ];
  const v = vorbelegungAus(lesung({
    dokumentart: 'hausgeldabrechnung',
    bruttobetragCent: 999_999,
    positionen: HAUSGELD.map(([t, c]) => zeile(t, c)),
  }), KOPF)!;

  it('jede Zeile mit ihrem Betrag, in der Reihenfolge des Blattes', () => {
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual(HAUSGELD.map(([, c]) => c));
    expect(v.zeilen.map((z) => z.wortlaut)).toEqual(HAUSGELD.map(([t]) => t));
    expect(v.zeilen.every((z) => z.betrag_aus === 'zeile')).toBe(true);
  });

  it('gleicht nichts an den Rechnungsbetrag an', () => {
    const summe = v.entwurf.positionen.reduce((n, p) => n + (p.betrag_cent ?? 0), 0);
    expect(summe).toBe(160_747);
    expect(summe).not.toBe(999_999);
  });

  it('die umlagefaehigen sechs ergeben 613,33 Euro', () => {
    const sechs = v.entwurf.positionen.slice(0, 6).reduce((n, p) => n + (p.betrag_cent ?? 0), 0);
    expect(sechs).toBe(61_333);
  });

  it('die Kostenart je Zeile ist die der Wortliste, mit Satz, wo keine', () => {
    v.entwurf.positionen.forEach((p, i) => {
      const d = deuteKostenart(HAUSGELD[i][0]);
      expect(p.kostenart_code).toBe(d.code);
      expect(v.zeilen[i].warum).toBe(d.warum);
      expect(v.zeilen[i].kandidaten).toEqual(d.mehrdeutig);
      // Seit #1192 nach Katalog U21: die Bezeichnung beim Namen, ohne „Bitte“.
      if (p.kostenart_code === null) expect(v.zeilen[i].warum).toMatch(/keiner Kostenart zuordnen\.$|Zu welcher gehört sie hier\?$|Wählen Sie die Kostenart, die der Leistung entspricht\.$/);
    });
  });

  it('keine Einheit, und einen Schluessel nur, wo der Katalog nie umlagefaehig sagt (ADR 0495, Punkt 1)', () => {
    // Erhaltungsruecklage, Verwalterverguetung und Reparaturen sind nie umlagefaehig;
    // die Bankspesen findet die Wortliste nicht, sie bleiben offen.
    expect(v.entwurf.positionen.map((p) => p.umlageschluessel)).toEqual([
      null, null, null, null, null, null, 'nicht_umlagefaehig', 'nicht_umlagefaehig', 'nicht_umlagefaehig', null,
    ]);
    expect(v.entwurf.positionen.every((p) => p.einheit_id === null)).toBe(true);
  });

  it('der Kopf ist der des Belegs', () => {
    expect({ ...v.entwurf, positionen: undefined }).toEqual({ ...KOPF, positionen: undefined });
  });
});

describe('Was keine Kosten traegt', () => {
  it('eine Lesung, die keine Rechnung ist, bekommt keine Vorbelegung', () => {
    expect(vorbelegungAus(lesung({ istRechnung: false, positionen: [zeile('Hinweis', 100)] }), KOPF)).toBeNull();
  });
});

describe('Der Abgleich der Positionen', () => {
  const g = lesung({
    dokumentart: 'hausgeldabrechnung',
    bruttobetragCent: 50_000,
    positionen: [zeile('Müllabfuhr', 7_468), zeile('Niederschlagswasser', 1_493)],
  });
  const vor = vorbelegungAus(g, KOPF)!;
  const eingang = (positionen: { kostenart_code: string; betrag_cent: number }[]): BestaetigungEingang =>
    ({ positionen }) as unknown as BestaetigungEingang;

  it('haelt je Position Kostenart und Betrag fest, gezaehlt ab 1', () => {
    const p = vor.entwurf.positionen;
    const zeilen = vergleicheVorbelegung(vor, g, eingang([
      { kostenart_code: p[0].kostenart_code ?? 'muellbeseitigung', betrag_cent: 7_468 },
      { kostenart_code: p[1].kostenart_code ?? 'niederschlagswasser', betrag_cent: 1_500 },
      { kostenart_code: 'allgemeinstrom', betrag_cent: 966 },
    ]));
    expect(zeilen.map((z) => z.feld)).toEqual([
      'position.1.kostenart_code', 'position.1.betrag_cent',
      'position.2.kostenart_code', 'position.2.betrag_cent',
      'position.3.kostenart_code', 'position.3.betrag_cent',
    ]);
    const nach = Object.fromEntries(zeilen.map((z) => [z.feld, z]));
    expect(nach['position.1.betrag_cent']).toMatchObject({ gelesen: '7468', vorgeschlagen: '7468', ausgang: 'bestaetigt' });
    expect(nach['position.2.betrag_cent']).toMatchObject({ vorgeschlagen: '1493', eingegeben: '1500', ausgang: 'korrigiert' });
    expect(nach['position.3.betrag_cent'].ausgang).toBe('ergaenzt');
    expect(nach['position.1.kostenart_code'].gelesen).toBe('Müllabfuhr');
  });

  it('eine entfernte Position ist geleert', () => {
    const zeilen = vergleicheVorbelegung(vor, g, eingang([{ kostenart_code: 'muellbeseitigung', betrag_cent: 7_468 }]));
    expect(zeilen.find((z) => z.feld === 'position.2.betrag_cent')?.ausgang).toBe('geleert');
  });

  it('ohne Vorbelegung gibt es nichts zu vergleichen', () => {
    expect(vergleicheVorbelegung(null, g, eingang([]))).toEqual([]);
  });
});

// ADR 0358, Punkte 6 und 7, Issue #1039. Der Fall des Laufs vom 2026-10-12
// (ohne Namen): eine Rechnung mit zwei Leistungen ohne Umsatzsteuer, 84,92 €
// und 32,94 €, zusammen 117,86 € netto; der Rechnungsbetrag ist 140,25 €.
// Sollwert C6: vorbelegt 101,05 € und 39,20 €, keine Summenmeldung.
describe('Netto-Zeilen tragen zusammen den Rechnungsbetrag', () => {
  // Seit ADR 0475 ist eine Rechnung mit einem Gewerk eine Position. Damit
  // hier weiter jede Zeile ihren Anteil zeigt, nennen die Zeilen zwei
  // Gewerke; Betraege und Sollwerte sind dieselben wie vorher.
  const netto = (teil: Partial<GepruefterBeleg> = {}) => lesung({
    bruttobetragCent: 14_025,
    nettobetragCent: 11_786,
    positionsbasis: 'netto',
    positionen: [zeile('Schornsteinfeger Kehren und Prüfen', 8_492, '2026-04-10', '2026-04-10'), zeile('Heizungswartung', 3_294, '2026-04-10', '2026-04-10')],
    ...teil,
  });

  it('C6: 84,92 und 32,94 netto werden 101,05 und 39,20, zusammen 140,25', () => {
    const v = vorbelegungAus(netto(), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([10_105, 3_920]);
    expect(v.zeilen.map((z) => z.betrag_aus)).toEqual(['netto_auf_rechnungsbetrag', 'netto_auf_rechnungsbetrag']);
  });

  it('keine Summenmeldung: der Pruefwert gegen den Rechnungsbetrag geht auf', () => {
    const v = vorbelegungAus(netto(), KOPF)!;
    expect(v.summen?.gesamt).toMatchObject({ summeCent: 14_025, sollCent: 14_025, differenzCent: 0 });
  });

  it('der gelesene Netto-Betrag bleibt in der Lesung', () => {
    const g = netto();
    vorbelegungAus(g, KOPF);
    expect(g.positionen.map((z) => z.betragCent)).toEqual([8_492, 3_294]);
  });

  it('der Abgleich haelt gelesen den Netto-Betrag fest, vorgeschlagen den gebrachten', () => {
    const g = netto();
    const vor = vorbelegungAus(g, KOPF)!;
    const zeilen = vergleicheVorbelegung(vor, g, {
      positionen: [{ kostenart_code: 'schornsteinfeger', betrag_cent: 10_105 }, { kostenart_code: 'schornsteinfeger', betrag_cent: 3_920 }],
    } as unknown as BestaetigungEingang);
    const nach = Object.fromEntries(zeilen.map((z) => [z.feld, z]));
    expect(nach['position.1.betrag_cent']).toMatchObject({ gelesen: '8492', vorgeschlagen: '10105', eingegeben: '10105', ausgang: 'bestaetigt' });
    expect(nach['position.2.betrag_cent']).toMatchObject({ gelesen: '3294', vorgeschlagen: '3920', eingegeben: '3920' });
  });

  it('ohne Rechnungsbetrag am Blatt der am Beleg', () => {
    const v = vorbelegungAus(netto({ bruttobetragCent: null }), { ...KOPF, bruttobetrag_cent: 14_025 })!;
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([10_105, 3_920]);
  });

  it('ohne jeden Rechnungsbetrag: jede Zeile mit ihrem Betrag', () => {
    const v = vorbelegungAus(netto({ bruttobetragCent: null }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([8_492, 3_294]);
    expect(v.zeilen.every((z) => z.betrag_aus === 'zeile')).toBe(true);
  });

  it('brutto oder unklar gelesene Zeilen bleiben, wie sie sind (ADR 0261, weiter gueltig)', () => {
    for (const positionsbasis of ['brutto', 'unklar'] as const) {
      const v = vorbelegungAus(netto({ positionsbasis }), KOPF)!;
      expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([8_492, 3_294]);
    }
  });

  it('eine Zeile ohne Betrag oder mit negativem: nichts gebracht', () => {
    expect(nettoAufRechnungsbetrag(netto({ positionen: [zeile('A', 8_492), zeile('B', null)] }), KOPF)).toBeNull();
    expect(nettoAufRechnungsbetrag(netto({ positionen: [zeile('A', 12_000), zeile('Gutschrift', -214)] }), KOPF)).toBeNull();
    expect(nettoAufRechnungsbetrag(netto({ positionen: [zeile('A', 0), zeile('B', 0)] }), KOPF)).toBeNull();
  });

  it('eine einzige Netto-Zeile: der ganze Rechnungsbetrag wie bisher (Punkt 5)', () => {
    const v = vorbelegungAus(netto({ positionen: [zeile('Kehren', 11_786)] }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([14_025]);
    expect(v.zeilen[0].betrag_aus).toBe('rechnungsbetrag');
  });

  it('drei Zeilen: der Rest geht an den groessten abgeschnittenen Bruchteil, nicht an die letzte', () => {
    // 119 auf 1 : 1 : 1 netto (Summe 3): je 39,66... -- 39, 39, 39 und zwei
    // Cent Rest, die an die ersten beiden gehen.
    const v = vorbelegungAus(netto({
      bruttobetragCent: 119, nettobetragCent: 3,
      positionen: [zeile('Schornsteinfeger', 1), zeile('Heizungswartung', 1), zeile('Müllabfuhr', 1)],
    }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.betrag_cent)).toEqual([40, 40, 39]);
  });
});
