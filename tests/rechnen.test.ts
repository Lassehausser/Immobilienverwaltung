// Das Bindeglied zwischen Erfassung und Rechenkern.
//
// Geprueft wird die Umwandlung und die Auswahl, nicht das Rechnen selbst: die
// Verteilung hat ihre eigenen Golden Tests unter lib/abrechnung/__tests__/.

import { describe, expect, it } from 'vitest';
import {
  abrechnungszeitraum, belegImZeitraum, hindernisse, rechne, wirksamerSchluessel,
} from '@/lib/rechnen';
import {
  neueEinheit, neuerBeleg, neuePersonenstufe, neuePosition,
  neuesMietverhaeltnis, neuesObjekt, neueVorauszahlung,
  type Bestand, type Objekt,
} from '@/lib/modell';

function objekt(): Objekt {
  return {
    ...neuesObjekt('o1'),
    bezeichnung: 'Übungshaus', strasse: 'Übungsweg', hausnummer: '3',
    plz: '34117', ort: 'Übungsstadt', gesamtflaeche_m2: '140',
    wirtschaftsjahr_beginn_monat: '8', wirtschaftsjahr_beginn_tag: '1',
    abrechnungsprinzip: 'abfluss',
  };
}

/** Ein Bestand, aus dem sich rechnen laesst. Basis fuer die Abweichungen. */
function bestand(): Bestand {
  const o = objekt();
  const eg = { ...neueEinheit('eg', 'o1'), bezeichnung: 'EG links', etage: 'EG', wohnflaeche_m2: '70', zimmer: '3' };
  const og = { ...neueEinheit('og', 'o1'), bezeichnung: 'OG rechts', etage: '1. OG', wohnflaeche_m2: '70', zimmer: '3' };

  const mvs = ['eg', 'og'].map((einheitId) => {
    const m = neuesMietverhaeltnis(`mv-${einheitId}`, 'o1', einheitId);
    m.bezeichnung = `Mietverhältnis ${einheitId}`;
    m.beginn = '2024-08-01';
    m.vorauszahlungen = [{ ...neueVorauszahlung(`v-${einheitId}`), gueltig_ab: '2024-08-01', betriebskosten_euro: '100,00' }];
    m.personenstufen = [{ ...neuePersonenstufe(`p-${einheitId}`), gueltig_ab: '2024-08-01', personen: '2' }];
    return m;
  });

  const beleg = {
    ...neuerBeleg('b1', 'o1'),
    lieferant: 'Stadt', rechnungsdatum: '2024-09-01', zahlungsdatum: '2024-09-15',
    bruttobetrag_euro: '600,00', vom_nutzer_geprueft: true,
    positionen: [{
      ...neuePosition('p1'),
      kostenart_code: 'muellbeseitigung', betrag_euro: '600,00',
      umlageschluessel: 'einheiten' as const,
    }],
  };

  return { objekte: [o], einheiten: [eg, og], mietverhaeltnisse: mvs, belege: [beleg] };
}

describe('Abrechnungszeitraum', () => {
  it('ein Wirtschaftsjahr ab 1. August laeuft bis zum 31. Juli', () => {
    expect(abrechnungszeitraum(objekt(), 2024)).toEqual({ von: '2024-08-01', bis: '2025-07-31' });
  });

  it('ein Kalenderjahr laeuft vom 1. Januar bis zum 31. Dezember', () => {
    const o = { ...objekt(), wirtschaftsjahr_beginn_monat: '1', wirtschaftsjahr_beginn_tag: '1' };
    expect(abrechnungszeitraum(o, 2024)).toEqual({ von: '2024-01-01', bis: '2024-12-31' });
  });

  it('ein Schaltjahr endet einen Tag spaeter im Zaehler, nicht im Datum', () => {
    const o = { ...objekt(), wirtschaftsjahr_beginn_monat: '3', wirtschaftsjahr_beginn_tag: '1' };
    expect(abrechnungszeitraum(o, 2023)).toEqual({ von: '2023-03-01', bis: '2024-02-29' });
  });
});

describe('Welche Rechnung in den Zeitraum faellt', () => {
  const z = { von: '2024-08-01', bis: '2025-07-31' };

  it('beim Abflussprinzip entscheidet das Zahlungsdatum, nicht das Rechnungsdatum', () => {
    const o = objekt();
    const b = { ...neuerBeleg('b', 'o1'), rechnungsdatum: '2024-07-01', zahlungsdatum: '2024-08-05' };
    expect(belegImZeitraum(b, o, z)).toBe(true);
    const b2 = { ...b, zahlungsdatum: '2024-07-31' };
    expect(belegImZeitraum(b2, o, z)).toBe(false);
  });

  // Bis zum 2026-10-02 fiel sie ohne Zahlungsdatum in kein Jahr, und
  // offenePunkte verlangte das Datum. Seit ADR 0253 gilt hier dieselbe Regel
  // wie am Server (lib/abfluss.ts): ersatzweise das Rechnungsdatum. Eine neue
  // Entscheidung, kein angepasster Wert -- das Datum ist keine Pflicht mehr.
  it('ohne Zahlungsdatum faellt sie beim Abflussprinzip in das Jahr ihres Rechnungsdatums', () => {
    const b = { ...neuerBeleg('b', 'o1'), rechnungsdatum: '2024-09-01', zahlungsdatum: '' };
    expect(belegImZeitraum(b, objekt(), z)).toBe(true);
    const davor = { ...b, rechnungsdatum: '2024-07-31' };
    expect(belegImZeitraum(davor, objekt(), z)).toBe(false);
  });

  it('ohne Zahlungs- und Rechnungsdatum faellt sie in kein Jahr', () => {
    const b = { ...neuerBeleg('b', 'o1'), rechnungsdatum: '', zahlungsdatum: '' };
    expect(belegImZeitraum(b, objekt(), z)).toBe(false);
  });

  it('beim Leistungsprinzip entscheidet der Leistungszeitraum', () => {
    const o = { ...objekt(), abrechnungsprinzip: 'leistung' as const };
    const b = {
      ...neuerBeleg('b', 'o1'), zahlungsdatum: '2026-01-01',
      positionen: [{ ...neuePosition('p'), leistungszeitraum_von: '2024-09-01', leistungszeitraum_bis: '2025-08-31' }],
    };
    expect(belegImZeitraum(b, o, z)).toBe(true);
  });
});

describe('Die Rueckfrage schlaegt den Schluessel', () => {
  it('"darf nicht umgelegt werden" macht die Zeile nicht umlagefaehig', () => {
    // Sonst waere die Antwort erfasst und beim Rechnen wirkungslos.
    // Offener Punkt aus ADR 0021.
    expect(wirksamerSchluessel('wohnflaeche', 'nicht_umlagefaehig')).toBe('nicht_umlagefaehig');
  });

  it('"darf umgelegt werden" laesst den gewaehlten Schluessel stehen', () => {
    expect(wirksamerSchluessel('wohnflaeche', 'umlagefaehig')).toBe('wohnflaeche');
  });
});

describe('Hindernisse', () => {
  const z = { von: '2024-08-01', bis: '2025-07-31' };

  it('ein vollstaendiger Bestand hat keine', () => {
    expect(hindernisse(bestand(), objekt(), z)).toEqual([]);
  });

  it('eine nicht als geprueft gespeicherte Rechnung blockiert', () => {
    // AGENTS.md Regel 8: nichts geht ohne Freigabe hinaus, und eine
    // ungeprueft eingegebene Zahl ist keine Grundlage fuer eine Abrechnung.
    const b = bestand();
    b.belege[0].vom_nutzer_geprueft = false;
    expect(hindernisse(b, objekt(), z).map((h) => h.art)).toContain('beleg_ungeprueft');
  });

  it('ein fehlender Verteilerschluessel blockiert', () => {
    const b = bestand();
    b.belege[0].positionen[0].umlageschluessel = '';
    expect(hindernisse(b, objekt(), z).map((h) => h.art)).toContain('kein_schluessel');
  });

  it('eine fehlende Vorauszahlung blockiert', () => {
    const b = bestand();
    b.mietverhaeltnisse[0].vorauszahlungen = [];
    expect(hindernisse(b, objekt(), z).map((h) => h.art)).toContain('keine_vorauszahlung');
  });

  // ADR 0183: die Personenzahl nur, wo nach Personen verteilt wird.
  it('eine fehlende Personenzahl blockiert, wo nach Personen verteilt wird', () => {
    const b = bestand();
    b.mietverhaeltnisse[0].personenstufen = [];
    b.belege[0].positionen[0].umlageschluessel = 'personen';
    expect(hindernisse(b, objekt(), z).map((h) => h.art)).toContain('keine_personenzahl');
  });

  it('eine fehlende Personenzahl blockiert nicht, wo nichts nach Personen geht', () => {
    const b = bestand();
    b.mietverhaeltnisse[0].personenstufen = [];
    expect(hindernisse(b, objekt(), z).map((h) => h.art)).not.toContain('keine_personenzahl');
  });

  it('ein Jahr ohne Rechnungen blockiert', () => {
    expect(hindernisse(bestand(), objekt(), { von: '2030-08-01', bis: '2031-07-31' })
      .map((h) => h.art)).toContain('keine_rechnung');
  });
});

describe('Der ganze Weg', () => {
  it('rechnet aus dem erfassten Bestand eine Abrechnung', () => {
    // 600,00 EUR Müll auf zwei Wohnungen zu gleichen Teilen = je 300,00.
    // Vorauszahlung je 12 * 100,00 = 1.200,00. Ergebnis je -900,00 EUR.
    const befund = rechne(bestand(), objekt(), 2024);
    expect(befund.ok).toBe(true);
    if (!befund.ok) return;
    expect(befund.abrechnung.jeMietverhaeltnis).toHaveLength(2);
    expect(befund.abrechnung.jeMietverhaeltnis[0].summeCent).toBe(30_000);
    expect(befund.abrechnung.jeMietverhaeltnis[0].vorauszahlungCent).toBe(120_000);
    expect(befund.abrechnung.jeMietverhaeltnis[0].ergebnisCent).toBe(-90_000);
    expect(befund.abrechnung.vermieterCent).toBe(0);
  });

  it('nennt die Kostenart mit dem Lieferanten, damit die Zeile auffindbar ist', () => {
    const befund = rechne(bestand(), objekt(), 2024);
    if (!befund.ok) return;
    expect(befund.abrechnung.jeMietverhaeltnis[0].zeilen[0].bezeichnung)
      .toBe('Müllbeseitigung (Stadt)');
  });

  it('gibt bei fehlenden Angaben kein Teilergebnis zurueck', () => {
    // Eine halbe Abrechnung waere schlimmer als keine: ihr ist nicht
    // anzusehen, was fehlt.
    const b = bestand();
    b.belege[0].vom_nutzer_geprueft = false;
    const befund = rechne(b, objekt(), 2024);
    expect(befund.ok).toBe(false);
  });

  it('eine Wohnfläche mit Komma wird in Zehntel umgerechnet', () => {
    // 65,5 und 74,5 statt zweimal 70: die Verteilung nach Wohnflaeche muss
    // die Nachkommastelle sehen.
    const b = bestand();
    b.einheiten[0].wohnflaeche_m2 = '65,5';
    b.einheiten[1].wohnflaeche_m2 = '74,5';
    b.belege[0].positionen[0].umlageschluessel = 'wohnflaeche';
    const befund = rechne(b, objekt(), 2024);
    if (!befund.ok) return;
    // 60.000 * 655 / 1400 = 28.071,43 -> 28.071
    // 60.000 * 745 / 1400 = 31.928,57 -> 31.928
    expect(befund.abrechnung.jeMietverhaeltnis[0].summeCent).toBe(28_071);
    expect(befund.abrechnung.jeMietverhaeltnis[1].summeCent).toBe(31_928);
    expect(befund.abrechnung.vermieterCent).toBe(1);
  });
});

// ADR 0357: eine Direktzuordnung an mehrere Einheiten traegt Anteile statt
// einer Einheit. Dann fehlt keine Wohnung, und gerechnet wird nach Anteilen.
describe('Direktzuordnung mit Anteilen im alten Rechenweg', () => {
  function mitAnteilen(anteile: Record<string, number>): Bestand {
    const b = bestand();
    b.belege[0].positionen[0] = {
      ...b.belege[0].positionen[0], umlageschluessel: 'direktzuordnung', einheit_id: '', anteile_je_einheit: anteile,
    };
    return b;
  }
  const z = { von: '2024-08-01', bis: '2025-07-31' };

  it('meldet keine fehlende Wohnung, wenn ein Anteil ueber 0 steht', () => {
    expect(hindernisse(mitAnteilen({ eg: 3, og: 2 }), objekt(), z).map((h) => h.art)).not.toContain('direktzuordnung_ohne_wohnung');
  });

  it('meldet sie, wenn alle Anteile 0 sind oder keine da sind', () => {
    expect(hindernisse(mitAnteilen({ eg: 0, og: 0 }), objekt(), z).map((h) => h.art)).toContain('direktzuordnung_ohne_wohnung');
    expect(hindernisse(mitAnteilen({}), objekt(), z).map((h) => h.art)).toContain('direktzuordnung_ohne_wohnung');
  });

  it('rechnet nach den Anteilen: 600,00 Euro zu 3 : 2', () => {
    const r = rechne(mitAnteilen({ eg: 3, og: 2 }), objekt(), 2024);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const je = r.abrechnung.jeMietverhaeltnis.map((m) => [m.mietverhaeltnisId, m.zeilen[0].anteilCent]);
    expect(Object.fromEntries(je)).toEqual({ 'mv-eg': 36_000, 'mv-og': 24_000 });
  });
});
