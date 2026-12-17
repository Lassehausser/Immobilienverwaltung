// Abschnitte und Zwischensummen vom Blatt, ADR 0319, Issue #789.
//
// Ohne Datenbank geprueft, am Blatt aus dem Testlauf vom 2026-10-06 (ohne
// Namen): eine Hausgeldabrechnung mit zwei Abschnitten,
//
//   1) „Betriebskosten (auf Mieter umlegbar nach II. BV)“, zwoelf Zeilen,
//      Zwischensumme 4.374,79
//   2) „Sonstige Kosten“, sechs Zeilen, Zwischensumme 1.069,31
//   Summe aller Ausgaben 5.444,10.
//
// Die Betraege sind die Spalte „Ihr Anteil“ vom Papier, die Bezeichnungen die
// gelesenen Wortlaute. Sollwerte:
//
// 1. Die zwoelf Zeilen aus Abschnitt 1 kommen wie bisher, ohne Schluessel.
// 2. Die sechs aus Abschnitt 2 kommen mit `nicht_umlagefaehig` und
//    eingeklappt, jede mit einer Kostenart aus der Wortliste.
// 3. Beide Pruefwerte gehen auf: 4.374,79 gegen 4.374,79 und 5.444,10 gegen
//    5.444,10. Keine falsche Luecke.
// 4. Entfernt der Vermieter die sechs Zeilen doch, stimmt die Zwischensumme
//    weiter, und die Luecke gegen den Rechnungsbetrag ist die echte: 1.069,31.
// 5. Zeilen ohne Kostenart zaehlen mit und werden genannt (Notiz 20: dort
//    standen 4.351,41, weil zwei Zeilen still wegfielen).

import { describe, expect, it } from 'vitest';
import { pruefe, type RohBeleg, type RohPosition } from '@/lib/beleg/pruefung';
import { vorbelegungAus, type Belegkopf } from '@/lib/belegvorbelegung';
import {
  abschnittsschluessel, abschnittsstaende, imUmlegbarenAbschnitt, lautBlattNichtUmlegbar, ordneNachBetrag,
  umlegbarLautWortlaut, zwischensummeDerUmlegbaren, type Abschnittsangabe,
} from '@/lib/abschnitte';
import { deuteKostenart } from '@/lib/beleg/zuordnung';
import { unklaresDerRechnung } from '@/lib/lesezustand';
import { summenpruefung, summenpruefungen } from '@/lib/zeilensumme';
import { vergleicheVorbelegung } from '@/lib/server/feldabgleich';
import type { BestaetigungEingang } from '@/lib/vertrag';

const UMLEGBAR = '1) Betriebskosten (auf Mieter umlegbar nach II. BV)';
const SONSTIGE = '2) Sonstige Kosten';

const ABSCHNITT_1: [string, string][] = [
  ['Hausmeisterkosten', '500,77'],
  ['Winterdienst', '167,96'],
  ['Gartenarbeiten umlagefähig', '363,34'],
  ['Heizung', '2.803,63'],
  ['Abrechnungsdienst', '202,13'],
  ['Allgemeinstrom', '38,49'],
  ['Müllbeseitigung gesamt', '110,91'],
  ['Niederschlagswasser', '40,42'],
  ['Rauchmelder Miete', '16,60'],
  ['Wartung Rauchmelder', '6,78'],
  ['Versicherung Gebäude', '119,50'],
  ['Versicherung Haftpflicht', '4,26'],
];
const ABSCHNITT_2: [string, string][] = [
  ['Verw.Vergüt.', '595,00'],
  ['Auslagenpauschale', '23,80'],
  ['Heizungs-Reparatur', '180,15'],
  ['Reparaturen', '100,05'],
  ['Nebenkosten d. Geldverkehrs', '23,64'],
  ['Direktkosten Eigentümer', '146,67'],
];

function roh(text: string, betrag: string, abschnitt: string | null, umlegbar: boolean | null): RohPosition {
  return {
    bezeichnung: text,
    betrag,
    ust_satz: null,
    leistungszeitraum_von: '2024-01-01',
    leistungszeitraum_bis: '2024-12-31',
    fundstelle: `${text} | ... | ${betrag}`,
    gesamtbetrag: null,
    gesamtmenge: null,
    eigene_menge: null,
    abschnitt,
    abschnitt_fundstelle: abschnitt,
    abschnitt_umlegbar: umlegbar,
  };
}

/** Das Blatt, wie das Modell es nach dem neuen Fragebogen liest. */
function blatt(teil: Partial<RohBeleg> = {}): RohBeleg {
  return {
    dokumentart: 'hausgeldabrechnung',
    lieferant: 'Hausverwaltung',
    rechnungsnummer: null,
    rechnungsdatum: '2025-05-20',
    bruttobetrag: '5.444,10',
    nettobetrag: null,
    ust_satz: null,
    anmerkung: null,
    positionen: [
      ...ABSCHNITT_1.map(([t, b]) => roh(t, b, UMLEGBAR, true)),
      ...ABSCHNITT_2.map(([t, b]) => roh(t, b, SONSTIGE, null)),
    ],
    zwischensummen: [
      { bezeichnung: 'Summe', betrag: '4.374,79', fundstelle: 'Summe 18.478,26 4.374,79', abschnitt: UMLEGBAR },
      { bezeichnung: 'Summe', betrag: '1.069,31', fundstelle: 'Summe 5.629,58 1.069,31', abschnitt: SONSTIGE },
      { bezeichnung: 'Summe einzelabrechnungsrelevanter Ausgaben', betrag: '5.444,10', fundstelle: null, abschnitt: null },
    ],
    ...teil,
  };
}

const KOPF: Belegkopf = {
  objekt_id: 'b0000000-0000-4000-8000-000000000001',
  lieferant: 'Hausverwaltung',
  rechnungsnummer: null,
  rechnungsdatum: '2025-05-20',
  zahlungsdatum: null,
  bezahlt_im_jahr: null,
  bruttobetrag_cent: 544_410,
  nettobetrag_cent: null,
  notiz: null,
};

describe('Die Hausgeldabrechnung aus dem Testlauf vom 2026-10-06', () => {
  const g = pruefe(blatt());
  const v = vorbelegungAus(g, KOPF)!;

  it('liest Abschnitt und Zwischensummen in Cent', () => {
    expect(g.positionen).toHaveLength(18);
    expect(g.positionen[0].abschnitt).toEqual({ wortlaut: UMLEGBAR, fundstelle: UMLEGBAR, umlegbar: true });
    expect(g.positionen[17].abschnitt).toEqual({ wortlaut: SONSTIGE, fundstelle: SONSTIGE, umlegbar: null });
    expect(g.zwischensummen?.map((z) => z.betragCent)).toEqual([437_479, 106_931, 544_410]);
    // Die Gegenrechnung des Blattes geht auf, wie vorher.
    expect(g.positionen.reduce((n, p) => n + (p.betragCent ?? 0), 0)).toBe(544_410);
  });

  it('laesst Abschnitt 1 ohne Schluessel und schlaegt Abschnitt 2 als nicht umlagefaehig vor', () => {
    expect(v.entwurf.positionen).toHaveLength(18);
    // Was der Katalog nie umlagefaehig fuehrt (hier die Miete der Rauchmelder),
    // steht seit ADR 0495, Punkt 1 auch im umlegbaren Abschnitt auf
    // `nicht_umlagefaehig`; alles andere bleibt ohne Schluessel.
    expect(v.entwurf.positionen.slice(0, 12).map((p) => p.umlageschluessel)).toEqual([
      null, null, null, null, null, null, null, null, 'nicht_umlagefaehig', null, null, null,
    ]);
    expect(v.entwurf.positionen[8].kostenart_code).toBe('rauchwarnmelder_miete');
    for (const p of v.entwurf.positionen.slice(12)) expect(p.umlageschluessel).toBe('nicht_umlagefaehig');
    expect(v.zeilen.slice(0, 12).every((z) => z.eingeklappt === false)).toBe(true);
    expect(v.zeilen.slice(12).every((z) => z.eingeklappt === true)).toBe(true);
    expect(v.zeilen[12].abschnitt?.wortlaut).toBe(SONSTIGE);
  });

  it('gibt jeder der sechs eine Kostenart aus der Wortliste, auch den beiden neuen', () => {
    expect(v.entwurf.positionen.slice(12).map((p) => p.kostenart_code)).toEqual([
      'verwalterverguetung',
      'auslagenpauschale',
      'instandhaltung',
      'instandhaltung',
      'bankgebuehren',
      'direktkosten_eigentuemer',
    ]);
    // Keine von ihnen hat eine Rueckfrage, also keine Antwort.
    for (const p of v.entwurf.positionen) expect(p.klaerung_antwort).toBeUndefined();
  });

  it('laesst beide Pruefwerte aufgehen: keine falsche Luecke', () => {
    expect(v.summen).toEqual({
      umlegbar: { summeCent: 437_479, sollCent: 437_479, differenzCent: 0, zeilen: 12, ohneKostenart: 0, ohneBetrag: 0 },
      gesamt: { summeCent: 544_410, sollCent: 544_410, differenzCent: 0, zeilen: 18, ohneKostenart: 0, ohneBetrag: 0 },
    });
    expect(v.zwischensummen).toEqual([
      { bezeichnung: 'Summe', betrag_cent: 437_479, fundstelle: 'Summe 18.478,26 4.374,79', abschnitt: UMLEGBAR },
      { bezeichnung: 'Summe', betrag_cent: 106_931, fundstelle: 'Summe 5.629,58 1.069,31', abschnitt: SONSTIGE },
      { bezeichnung: 'Summe einzelabrechnungsrelevanter Ausgaben', betrag_cent: 544_410, fundstelle: null, abschnitt: null },
    ]);
  });

  it('zeigt nach dem Entfernen der sechs Zeilen die echte Luecke, und nur die', () => {
    const zwoelf = v.entwurf.positionen.slice(0, 12).map((p) => ({
      betragCent: p.betrag_cent, kostenartCode: p.kostenart_code, imUmlegbarenAbschnitt: true,
    }));
    const soll = zwischensummeDerUmlegbaren(g.positionen.map((p) => p.abschnitt ?? null), g.zwischensummen ?? []);
    const s = summenpruefungen(zwoelf, soll, 544_410);
    expect(s.umlegbar?.differenzCent).toBe(0);
    expect(s.gesamt?.differenzCent).toBe(106_931);
  });

  it('zaehlt Zeilen ohne Kostenart mit und nennt sie (Notiz 20)', () => {
    // Zustand B aus dem Issue: die beiden Rauchmelderzeilen ohne Kostenart.
    const zeilen = v.entwurf.positionen.slice(0, 12).map((p, i) => ({
      betragCent: p.betrag_cent, kostenartCode: i === 8 || i === 9 ? null : p.kostenart_code, imUmlegbarenAbschnitt: true,
    }));
    const s = summenpruefung(zeilen, 437_479)!;
    expect(s.summeCent).toBe(437_479); // nicht 4.351,41
    expect(s.ohneKostenart).toBe(2);
    expect(s.differenzCent).toBe(0);
  });

  it('haelt den vorgeschlagenen Schluessel im Feldabgleich fest, nur an den eingeklappten Zeilen', () => {
    const eingang = {
      positionen: v.entwurf.positionen.map((p, i) => ({
        kostenart_code: p.kostenart_code!,
        betrag_cent: p.betrag_cent!,
        umlageschluessel: i === 13 ? 'miteigentumsanteile' : p.umlageschluessel,
      })),
    } as unknown as BestaetigungEingang;
    const felder = vergleicheVorbelegung(v, g, eingang);
    const schluessel = felder.filter((f) => f.feld.endsWith('.umlageschluessel'));
    expect(schluessel.map((f) => f.feld)).toEqual([13, 14, 15, 16, 17, 18].map((n) => `position.${n}.umlageschluessel`));
    expect(schluessel[0]).toMatchObject({ gelesen: SONSTIGE, vorgeschlagen: 'nicht_umlagefaehig', ausgang: 'bestaetigt' });
    expect(schluessel[1]).toMatchObject({ vorgeschlagen: 'nicht_umlagefaehig', eingegeben: 'miteigentumsanteile', ausgang: 'korrigiert' });
  });
});

describe('Was die Ueberschrift sagt', () => {
  it('liest umlegbar und nicht umlegbar am Wortlaut', () => {
    expect(umlegbarLautWortlaut(UMLEGBAR)).toBe('ja');
    expect(umlegbarLautWortlaut('Umlagefähige Kosten')).toBe('ja');
    expect(umlegbarLautWortlaut('Nicht umlagefähige Kosten')).toBe('nein');
    expect(umlegbarLautWortlaut('Kosten, nicht auf den Mieter umlegbar')).toBe('nein');
    expect(umlegbarLautWortlaut('nicht-umlagefähig')).toBe('nein');
    expect(umlegbarLautWortlaut('Keine umlagefähigen Kosten')).toBe('nein');
    expect(umlegbarLautWortlaut(SONSTIGE)).toBe('keine');
    expect(umlegbarLautWortlaut('Umlagefähige und nicht umlagefähige Kosten')).toBe('beides');
    expect(umlegbarLautWortlaut('Nicht umlegbare Kosten und umlegbare Kosten')).toBe('beides');
  });

  it('erkennt auch die Verneinungen aus der Durchsicht', () => {
    expect(umlegbarLautWortlaut('Nichtumlagefähige Kosten')).toBe('nein');
    expect(umlegbarLautWortlaut('Kosten, nicht nach BetrKV umlagefähig')).toBe('nein');
    expect(umlegbarLautWortlaut('nicht (voll) umlagefähig')).toBe('nein');
    expect(umlegbarLautWortlaut('nicht an Mieter umlegbar')).toBe('nein');
    expect(umlegbarLautWortlaut('umlegbar: nein')).toBe('nein');
    expect(umlegbarLautWortlaut('umlegbar: ja')).toBe('ja');
  });

  const a = (wortlaut: string, umlegbar: boolean | null): Abschnittsangabe => ({ wortlaut, fundstelle: null, umlegbar });

  it('macht einen Abschnitt unklar, wenn Modell und Wortlaut sich widersprechen', () => {
    // Das Modell hat bewertet statt gelesen: „Sonstige Kosten“ sagt nichts.
    const angaben = [a(UMLEGBAR, true), a(SONSTIGE, false)];
    expect(abschnittsstaende(angaben).get('#2')).toBe('unklar');
    expect(lautBlattNichtUmlegbar(angaben, [null, null])).toEqual([false, false]);
  });

  it('macht einen Abschnitt unklar, wenn seine Zeilen verschiedenes sagen', () => {
    const angaben = [a(UMLEGBAR, true), a(UMLEGBAR, null)];
    expect(abschnittsstaende(angaben).get('#1')).toBe('unklar');
  });

  it('schlaegt nichts vor, wenn das Blatt keinen Abschnitt umlegbar nennt', () => {
    expect(lautBlattNichtUmlegbar([a('Hausmeister', null), a(SONSTIGE, null)], [null, null])).toEqual([false, false]);
  });

  it('schlaegt ohne umlegbaren Abschnitt auch einen ausdruecklich nicht umlegbaren nicht vor', () => {
    // ADR 0319, Punkt 3, letzter Satz; ob das so bleibt, ist offen.
    expect(lautBlattNichtUmlegbar([a('Betriebskosten', null), a('Nicht umlagefähige Kosten', false)], [null, null]))
      .toEqual([false, false]);
    // Ein ausdruecklich verneinter Abschnitt schlaegt fuer alle Zeilen vor,
    // auch fuer eine mit umlagefaehiger Kostenart.
    expect(lautBlattNichtUmlegbar([a(UMLEGBAR, true), a('Nicht umlagefähige Kosten', false)], [null, 'heizung']))
      .toEqual([false, true]);
  });

  it('laesst eine Zeile ohne Ueberschrift ohne Vorschlag und dann keine Zwischensumme gelten', () => {
    const angaben = [a(UMLEGBAR, true), null, a(SONSTIGE, null)];
    expect(lautBlattNichtUmlegbar(angaben, [null, null, null])).toEqual([false, false, true]);
    expect(zwischensummeDerUmlegbaren(angaben, [{ betragCent: 100, abschnitt: UMLEGBAR }])).toBeNull();
  });

  it('nimmt die Zwischensumme nur, wenn jeder umlegbare Abschnitt genau eine hat', () => {
    const angaben = [a(UMLEGBAR, true), a(SONSTIGE, null)];
    expect(zwischensummeDerUmlegbaren(angaben, [{ betragCent: 437_479, abschnitt: ` ${UMLEGBAR.toUpperCase()} ` }])).toBe(437_479);
    expect(zwischensummeDerUmlegbaren(angaben, [{ betragCent: 544_410, abschnitt: null }])).toBeNull();
    expect(zwischensummeDerUmlegbaren(angaben, [
      { betragCent: 1, abschnitt: UMLEGBAR }, { betragCent: 2, abschnitt: UMLEGBAR },
    ])).toBeNull();
    // Zwei umlegbare Abschnitte: die Summe ihrer Zwischensummen.
    expect(zwischensummeDerUmlegbaren([a('A umlegbar', true), a('B umlegbar', true)], [
      { betragCent: 100, abschnitt: 'A umlegbar' }, { betragCent: 250, abschnitt: 'B umlegbar' },
    ])).toBe(350);
  });
});

describe('Die Vorbelegung ohne Abschnitte bleibt, wie sie war', () => {
  it('eine aeltere Lesung bekommt weder Abschnitt noch Kennzeichen noch Zwischensummenpruefung', () => {
    const alt = blatt({
      positionen: ABSCHNITT_1.slice(0, 2).map(([t, b]) => {
        const rest: RohPosition = roh(t, b, null, null);
        delete rest.abschnitt;
        delete rest.abschnitt_fundstelle;
        delete rest.abschnitt_umlegbar;
        return rest;
      }),
      zwischensummen: undefined,
      bruttobetrag: '668,73',
    });
    const v = vorbelegungAus(pruefe(alt), { ...KOPF, bruttobetrag_cent: 66_873 })!;
    expect(v.zeilen.every((z) => !('abschnitt' in z) && !('eingeklappt' in z))).toBe(true);
    expect(v.entwurf.positionen.every((p) => p.umlageschluessel === null)).toBe(true);
    expect(v.zwischensummen).toEqual([]);
    expect(v.summen).toEqual({
      umlegbar: null,
      gesamt: { summeCent: 66_873, sollCent: 66_873, differenzCent: 0, zeilen: 2, ohneKostenart: 0, ohneBetrag: 0 },
    });
  });
});

describe('Eine eingeklappte Zeile mit Rueckfrage', () => {
  it('bekommt auch die Antwort „nicht umlagefaehig“, damit niemand sie oeffnen muss', () => {
    const g = pruefe(blatt({
      positionen: [roh('Winterdienst', '100,00', UMLEGBAR, true), roh('Hausmeister Sonderleistung', '50,00', SONSTIGE, null)],
      zwischensummen: [{ bezeichnung: 'Summe', betrag: '100,00', fundstelle: null, abschnitt: UMLEGBAR }],
      bruttobetrag: '150,00',
    }));
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 15_000 })!;
    expect(v.entwurf.positionen[1]).toMatchObject({
      kostenart_code: 'hauswart', umlageschluessel: 'nicht_umlagefaehig', klaerung_antwort: 'nicht_umlagefaehig',
    });
    expect(v.entwurf.positionen[0].klaerung_antwort).toBeUndefined();
    expect(v.summen?.umlegbar?.differenzCent).toBe(0);
  });
});

describe('Ein Pruefwert nennt, was er nicht zaehlen kann', () => {
  it('zaehlt eine Zeile ohne Betrag nicht mit und nennt sie', () => {
    expect(summenpruefung([
      { betragCent: 100, kostenartCode: 'heizung', imUmlegbarenAbschnitt: true },
      { betragCent: null, kostenartCode: '', imUmlegbarenAbschnitt: true },
    ], 150)).toEqual({ summeCent: 100, sollCent: 150, differenzCent: 50, zeilen: 1, ohneKostenart: 0, ohneBetrag: 1 });
  });

  it('vergleicht nicht ohne Wert vom Blatt', () => {
    expect(summenpruefung([], null)).toBeNull();
    expect(summenpruefung([], 1.5)).toBeNull();
  });

  it('weist die Gegenrichtung als negative Differenz aus', () => {
    expect(summenpruefung([{ betragCent: 200, kostenartCode: 'x', imUmlegbarenAbschnitt: true }], 150)?.differenzCent).toBe(-50);
  });
});

describe('Derselbe Abschnitt, und nur Zeilen ohne umlagefaehige Kostenart (Durchsicht 2026-10-07)', () => {
  const a = (wortlaut: string, umlegbar: boolean | null): Abschnittsangabe => ({ wortlaut, fundstelle: null, umlegbar });

  it('fuehrt eine Fortsetzung als denselben Abschnitt', () => {
    const angaben = [a(UMLEGBAR, true), a('1) Betriebskosten (Fortsetzung)', null), a(SONSTIGE, null)];
    // Vorher [false, true, true]: die Fortsetzung galt als nicht umlegbar.
    expect(lautBlattNichtUmlegbar(angaben, ['hauswart', 'allgemeinstrom', 'verwalterverguetung'])).toEqual([false, false, true]);
    expect(imUmlegbarenAbschnitt(angaben)).toEqual([true, true, false]);
    expect(abschnittsschluessel('1) Betriebskosten (Fortsetzung)')).toBe(abschnittsschluessel(UMLEGBAR));
    expect(abschnittsschluessel('Betriebskosten (Übertrag)')).toBe(abschnittsschluessel('Betriebskosten (umlegbar)'));
    expect(abschnittsschluessel('Betriebskosten Forts.')).toBe('betriebskosten');
    expect(abschnittsschluessel('1.1 Heizung')).not.toBe(abschnittsschluessel('1) Betriebskosten'));
  });

  it('nimmt die Zwischensumme der Fortsetzung mit ihrem Anfang', () => {
    const angaben = [a(UMLEGBAR, true), a('1) Betriebskosten (Fortsetzung)', null), a(SONSTIGE, null)];
    expect(zwischensummeDerUmlegbaren(angaben, [{ betragCent: 300, abschnitt: '1) Betriebskosten' }])).toBe(300);
  });

  it('schlaegt in einem Abschnitt ohne Aussage nichts fuer eine umlagefaehige Kostenart vor', () => {
    const angaben = [a(UMLEGBAR, true), a('Heizkosten', null), a('Wasser', null), a(SONSTIGE, null), a(SONSTIGE, null)];
    expect(lautBlattNichtUmlegbar(angaben, ['hauswart', 'heizung', 'wasserversorgung', 'verwalterverguetung', null]))
      .toEqual([false, false, false, true, true]);
    // Eine Kostenart mit Rueckfrage ist nicht "ja" und bekommt den Vorschlag.
    expect(lautBlattNichtUmlegbar([a(UMLEGBAR, true), a(SONSTIGE, null)], ['hauswart', 'abrechnungsdienst']))
      .toEqual([false, true]);
  });

  it('am ganzen Blatt: Heizkosten als eigener Abschnitt bleibt ohne Schluessel', () => {
    const g = pruefe(blatt({
      positionen: [
        roh('Winterdienst', '100,00', UMLEGBAR, true),
        roh('Heizkosten', '200,00', 'Heizkosten', null),
        roh('Verw.Vergüt.', '50,00', SONSTIGE, null),
      ],
      zwischensummen: [{ bezeichnung: 'Summe', betrag: '100,00', fundstelle: null, abschnitt: UMLEGBAR }],
      bruttobetrag: '350,00',
    }));
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 35_000 })!;
    expect(v.entwurf.positionen.map((p) => p.umlageschluessel)).toEqual([null, null, 'nicht_umlagefaehig']);
    expect(v.zeilen.map((z) => z.eingeklappt)).toEqual([false, false, true]);
    expect(v.summen?.umlegbar?.differenzCent).toBe(0);
  });
});

describe('Die Zwischensumme haengt am Abschnitt, nicht am Schluessel (Durchsicht 2026-10-07)', () => {
  it('ordnet bestaetigte Zeilen ueber den Betrag den gelesenen zu, jeden Betrag einmal', () => {
    expect(ordneNachBetrag([100, 200, 100, 50], [200, 100, 100, 50])).toEqual([1, 2, 0, 3]);
    expect(ordneNachBetrag([100, 200], [100, 999])).toEqual([0, null]);
    expect(ordneNachBetrag([100], [100, 100])).toEqual([0, null]);
  });
});

describe('Nicht ohne Karte (Durchsicht 2026-10-07)', () => {
  const g = pruefe(blatt());
  const v = vorbelegungAus(g, KOPF)!;
  // Alle Fundstellen klar, damit nur die neuen Bedingungen zaehlen.
  const klar = new Proxy({}, { get: () => ({ sicherheit: 1, verankert: true, text: 'x' }) }) as Record<string, never>;

  it('fuehrt die eingeklappten Zeilen als nicht durchweg klar', () => {
    const unklar = unklaresDerRechnung(v, klar).filter((u) => u.endsWith('.umlageschluessel') || u.startsWith('summe.'));
    expect(unklar).toEqual([13, 14, 15, 16, 17, 18].map((n) => `position.${n}.umlageschluessel`));
  });

  it('fuehrt einen Pruefwert, der nicht aufgeht, als nicht durchweg klar', () => {
    const schief = { ...v, summen: { ...v.summen!, umlegbar: { ...v.summen!.umlegbar!, differenzCent: 1 } } };
    expect(unklaresDerRechnung(schief, klar)).toContain('summe.umlegbar');
    expect(unklaresDerRechnung(schief, klar)).not.toContain('summe.gesamt');
  });

  it('laesst eine Rechnung ohne Abschnitte, wie sie war', () => {
    const ohne = {
      ...v,
      zeilen: v.zeilen.map((z) => {
        const kopie = { ...z };
        delete kopie.abschnitt;
        delete kopie.eingeklappt;
        return kopie;
      }),
    };
    const summen = { ...v.summen!, gesamt: { ...v.summen!.gesamt!, differenzCent: 5 } };
    const unklar = unklaresDerRechnung({ ...ohne, summen }, klar);
    expect(unklar.some((u) => u.startsWith('summe.') || u.endsWith('.umlageschluessel'))).toBe(false);
  });
});

describe('Die Woerter der neuen Kostenarten gelten nur als ganze Zeile (Durchsicht 2026-10-07)', () => {
  it('ordnet die ganze Bezeichnung zu, auch mit Nummer und Betrag', () => {
    for (const text of ['Auslagenpauschale', 'Auslagen', 'Auslagenersatz', 'Porto und Kopien', '14. Auslagen 23,80']) {
      expect(deuteKostenart(text).code, text).toBe('auslagenpauschale');
    }
    for (const text of ['Direktkosten Eigentümer', 'Direktbelastung', 'Einzelbelastung', '18) Einzelbelastung']) {
      expect(deuteKostenart(text).code, text).toBe('direktkosten_eigentuemer');
    }
  });

  it('nimmt sie nicht als Teilwort neben einer anderen Sache', () => {
    for (const text of ['Auslagen Strom', 'Auslagen Wasser', 'Auslagen Reinigung', 'Auslagen Kabel', 'Barauslagen']) {
      expect(deuteKostenart(text).code, text).not.toBe('auslagenpauschale');
      expect(deuteKostenart(text).mehrdeutig, text).not.toContain('auslagenpauschale');
    }
    for (const text of ['Einzelbelastung Wasser', 'Direktbelastung Wasserzähler']) {
      expect(deuteKostenart(text).code, text).not.toBe('direktkosten_eigentuemer');
      expect(deuteKostenart(text).mehrdeutig, text).not.toContain('direktkosten_eigentuemer');
    }
  });
});
