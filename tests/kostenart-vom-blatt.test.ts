// Die Kostenart vom Blatt. ADR 0484 und 0486, Issues #1639, #1642, #1643
// (Teil D), #1644 und #1513.
//
// Die Faelle des Testlaufs „Objekt anlegen“ vom 2026-11-10, ohne Namen und mit
// erfundenen Betrieben: je Regel ein Fall, je Sollwert der Testfaelle einer,
// und die „Darf nicht“-Faelle. Betraege wie auf den Blaettern, in Cent.

import { describe, expect, it } from 'vitest';
import { kostenartAusUeberschriftOderBetreff, vorbelegungAus, zeilenJeSumme, type Belegkopf, type Rechnungsbestand } from '@/lib/belegvorbelegung';
import {
  deuteKostenart, istBekannterMessdienst, istGewerkwort, istNebenzeile, kostenartDesGewerks, vorbehaltDerKostenart, ZUORDNUNGSWORTE,
} from '@/lib/beleg/zuordnung';
import { wegfallendeZeilen } from '@/lib/beleg/zeilen';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';
import { mitGemessenerKopfstelle, unklaresDerRechnung } from '@/lib/lesezustand';
import type { Blatttext, GepruefterBeleg, GeprueftePosition, GepruefteZwischensumme } from '@/lib/beleg/pruefung';
import { WEGFALL_TEXT, type Fundstelle } from '@/lib/vertrag';

const KOPF: Belegkopf = {
  objekt_id: 'b0000000-0000-4000-8000-000000000001',
  lieferant: 'Beispiel Haustechnik',
  rechnungsnummer: 'R-1',
  rechnungsdatum: '2026-08-22',
  zahlungsdatum: null,
  bezahlt_im_jahr: null,
  bruttobetrag_cent: null,
  nettobetrag_cent: null,
  notiz: null,
};

function zeile(bezeichnung: string | null, betragCent: number | null, teil: Partial<GeprueftePosition> = {}): GeprueftePosition {
  return { bezeichnung, betragCent, von: '2026-08-20', bis: '2026-08-20', fundstelle: bezeichnung, ...teil };
}

const text = (wortlaut: string): Blatttext => ({ wortlaut, fundstelle: wortlaut });

function lesung(teil: Partial<GepruefterBeleg>): GepruefterBeleg {
  return {
    form: 'rechnung', istRechnung: true, dokumentart: 'rechnung', lieferant: 'Beispiel Haustechnik',
    bruttobetragCent: null, nettobetragCent: null, positionen: [], positionsbasis: 'unklar', befunde: [],
    ...teil,
  } as GepruefterBeleg;
}

function stelle(sicherheit: number): Fundstelle {
  return {
    seite: 1, beleg_id: 'b-1', kasten: { links: 10, oben: 20, breite: 30, hoehe: 4 },
    sicherheit, woerter: 3, text: 'eine Zeile', art: 'text',
  } as Fundstelle;
}

/** Jede Stelle klar gelesen: dann haengt „pruefen“ allein an der Herkunft der Kostenart. */
const ALLES_KLAR = new Proxy({}, { get: () => stelle(0.99) }) as Record<string, Fundstelle>;

/** Wie der Server misst: Kopfstelle, dann was an der Kostenart unklar ist. */
function kostenartUnklar(g: GepruefterBeleg, brutto: number): string[] {
  const v = mitGemessenerKopfstelle(vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: brutto })!, ALLES_KLAR);
  return unklaresDerRechnung(v, ALLES_KLAR).filter((u) => u.endsWith('.kostenart'));
}

// --- Die Woerter (ADR 0484, Punkt 8; ADR 0486, Punkt 3 und 7) ---------------

describe('Die Woerter vom Blatt', () => {
  it.each([
    // Versicherungen: jede Art findet ihre Sammelart (#1644).
    ['Haus/Grundbes.Haftpfl.V.', 'versicherung_umlegbar'],
    ['Haus- und Grundbesitzer-Haftpflichtvers.', 'versicherung_umlegbar'],
    ['Wohngebäude-Versicherung', 'versicherung_umlegbar'],
    ['Wohngebäudeversicherung Mehrfamilienhaus', 'versicherung_umlegbar'],
    ['Gewässerschadenhaftpflicht', 'versicherung_umlegbar'],
    ['Elementarschadenversicherung', 'versicherung_umlegbar'],
    ['Elektronikversicherung PV-Anlage', 'versicherung_nicht_umlegbar'],
    ['Vermieterrechtsschutz', 'versicherung_nicht_umlegbar'],
    ['Mietausfallversicherung', 'versicherung_nicht_umlegbar'],
    ['Privathaftpflichtversicherung', 'versicherung_nicht_umlegbar'],
    // E-Check als Wort der sonstigen Betriebskosten (ADR 0486, Punkt 7).
    ['e-CHECK RAUM ÜBERPRÜFUNG ELEKTROINSTALLATION, SICHTPRÜFUNG, eCHECK MIT HT-MESSGERÄT', 'sonstige_betriebskosten'],
    // Heizungswartung (Kundendienst am Geraet, Heizkessel, Brennwertgeraet).
    ['Kundendienstmonteur 20-08-2026', 'heizung_wartung'],
    ['Kundendienst am Gas-Brennwertgerät', 'heizung_wartung'],
    ['Pauschale für Wartung an Gasheizkessel samt Anfahrt', 'heizung_wartung'],
    ['Durchlauferhitzer gereinigt, gemessen und eingestellt.', 'heizung_wartung'],
    // Instandhaltung (Dichtung, erneuert, ausgetauscht, Kartusche).
    ['Dichtung für Holz-Fenster', 'instandhaltung'],
    ['Monteurstunden: Schmutzteilchen aus der Armatur entfernt. Kartusche erneuert.', 'instandhaltung'],
    ['Thermostatkopf ausgetauscht', 'instandhaltung'],
    // Hausgeldabrechnung.
    ['Strom allgemein', 'allgemeinstrom'],
    ['Erhaltung', 'instandhaltung'],
    ['Verwaltungsgebühr', 'verwalterverguetung'],
    // „Wasser“ an einer Zeile.
    ['Wasser', 'wasserversorgung'],
    // „-bescheid“ als Grundwort.
    ['Grundsteuerbescheid', 'grundsteuer'],
    ['Grundsteuerjahresbescheid', 'grundsteuer'],
    ['Grundsteuer(jahres)bescheid', 'grundsteuer'],
    ['ÄNDERUNGS - ABFALLGEBÜHRENBESCHEID 2025/26', 'muellbeseitigung'],
  ] as const)('%s wird zu %s', (wortlaut, code) => {
    expect(deuteKostenart(wortlaut).code).toBe(code);
  });

  // Alle zehn Zeilen der Dienstleistungsrechnung eines Messdienstes (#1642).
  it.each([
    ['Einzelabrechnung bei Funksystem', 'messdienst'],
    ['Liegenschaftsgebühr bei Kosten-/Nutzeraufstellung online', 'messdienst'],
    ['Bereitstellung unterjähriger Verbrauchswerte für eMonitoring je physikalische Nutzeinheit', 'messdienst'],
    ['Datensammlung Fernauslesung', 'messdienst'],
    ['Überwachung der technischen Funk-Komponenten bei Fernauslesung (HKVO konform)', 'messdienst'],
    ['Wärmedienst für Heizkostenverteiler', 'messdienst'],
    ['Aufteilung der Kohlendioxidkosten gemäß CO2KostAufG', 'messdienst'],
    ['Erweiterte Informationen in der Abrechnung gemäß § 6a (3) HKVO', 'messdienst'],
    ['Nutzerwechsel - Trennung der Kosten je Nutzer', 'nutzerwechselgebuehr'],
    ['Verarbeitung von vorhandenen Zwischenwerten', 'nutzerwechselgebuehr'],
  ] as const)('Messdienst: %s wird zu %s', (wortlaut, code) => {
    expect(deuteKostenart(wortlaut).code).toBe(code);
  });

  it.each([
    // Die zwei Vorsichten aus #1639.
    'Heizkostenverteiler',
    'Grundsteuermessbescheid',
    // Auf einer Heizkostenabrechnung sind das die Kosten selbst, nicht ihre Aufteilung.
    'Kohlendioxidkosten',
    // Ein Gewerk, kein Wort.
    'Sanitär',
  ])('%s ergibt keine Kostenart', (wortlaut) => {
    expect(deuteKostenart(wortlaut).code).toBeNull();
  });

  it('laesst die Abgasmessung mehrdeutig und Wasser und Abwasser getrennt', () => {
    expect(deuteKostenart('Abgasmessung').mehrdeutig).toEqual(['heizung', 'schornsteinfeger']);
    expect(deuteKostenart('Wasser und Abwasser').mehrdeutig).toEqual(['entwaesserung', 'wasserversorgung']);
    expect(deuteKostenart('Mietausfall').mehrdeutig).toEqual(['versicherung_nicht_umlegbar', 'versicherung_umlegbar']);
  });

  it('fuehrt mit keinem Wort zu einer Art, die nicht angeboten wird (ADR 0486, Punkt 2)', () => {
    const alt = ['versicherung_gebaeude', 'versicherung_feuer', 'versicherung_haftpflicht', 'versicherung_gesamt'];
    for (const code of alt) expect(Object.keys(ZUORDNUNGSWORTE.kostenart)).not.toContain(code);
    for (const h of Object.values(ZUORDNUNGSWORTE.kostenart_mehrdeutig)) for (const c of alt) expect(h.kandidaten).not.toContain(c);
  });

  it('sagt den Satz zu einer mehrdeutigen Kostenart ohne „Bitte“ (#1513)', () => {
    for (const h of Object.values(ZUORDNUNGSWORTE.kostenart_mehrdeutig)) {
      expect(h.warum).not.toMatch(/Bitte/);
      expect(h.warum.endsWith('Wählen Sie die Kostenart, die der Leistung entspricht.')).toBe(true);
    }
  });
});

describe('„Versicherung“ und „Haftpflicht“ ohne Art (ADR 0486, Punkt 4)', () => {
  it('ist auf der Hausgeldabrechnung umlegbar ohne Vorbehalt, sonst mit', () => {
    const d = deuteKostenart('Versicherung');
    expect(d.code).toBe('versicherung_umlegbar');
    expect(vorbehaltDerKostenart(d, 'hausgeldabrechnung')).toBeNull();
    expect(vorbehaltDerKostenart(d, 'rechnung')).toBe('kostenart_versicherung_ohne_art');
    expect(vorbehaltDerKostenart(deuteKostenart('Haftpflichtversicherung'), 'versicherungsbeitrag')).toBe('kostenart_haftpflicht_ohne_art');
    expect(vorbehaltDerKostenart(deuteKostenart('Haftpflichtversicherung'), 'hausgeldabrechnung')).toBeNull();
  });

  it('gilt nicht, wo ein genaueres Wort dasteht', () => {
    expect(vorbehaltDerKostenart(deuteKostenart('Wohngebäudeversicherung'), 'rechnung')).toBeNull();
    expect(vorbehaltDerKostenart(deuteKostenart('Gebäude Haftpflicht Versicherung'), 'rechnung')).toBeNull();
    expect(vorbehaltDerKostenart(deuteKostenart('Elektronikversicherung PV'), 'rechnung')).toBeNull();
  });

  it('macht die Elektronikversicherung ohne Solaranlage nicht umlegbar, aber mit Vorbehalt', () => {
    const d = deuteKostenart('Elektronikversicherung');
    expect(d.code).toBe('versicherung_nicht_umlegbar');
    expect(vorbehaltDerKostenart(d, 'versicherungsbeitrag')).toBe('kostenart_elektronikversicherung');
  });

  it('traegt an der Zeile den Satz und „pruefen“, auf der Hausgeldabrechnung nicht', () => {
    const anders = vorbelegungAus(lesung({ dokumentart: 'versicherungsbeitrag', bruttobetragCent: 14_768, positionen: [zeile('Versicherung', 14_768)] }), KOPF)!;
    expect(anders.entwurf.positionen[0].kostenart_code).toBe('versicherung_umlegbar');
    expect(anders.zeilen[0].warum).toMatch(/Rechtsschutzversicherung wird nicht umgelegt\.$/);
    const hausgeld = vorbelegungAus(lesung({ dokumentart: 'hausgeldabrechnung', bruttobetragCent: 14_768, positionen: [zeile('Versicherung', 14_768)] }), KOPF)!;
    expect(hausgeld.entwurf.positionen[0].kostenart_code).toBe('versicherung_umlegbar');
    expect(hausgeld.zeilen[0].warum).toBeNull();
  });

  it('Darf nicht: Kostenart leer, wenn „Haftpfl.“ auf dem Blatt steht', () => {
    const v = vorbelegungAus(lesung({ dokumentart: 'versicherungsbeitrag', bruttobetragCent: 14_768, positionen: [zeile('Haus/Grundbes.Haftpfl.V.', 12_410)] }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('versicherung_umlegbar');
    expect(v.zeilen[0].warum).toBeNull();
  });
});

// --- Die Listen fuer Kopf, Briefkopf und Absender (ADR 0484, Punkt 3 und 4) --

describe('Das Gewerk im Briefkopf ueber die kurze Liste (Sperre 2)', () => {
  it.each([
    ['Rohrreinigung', 'rohrreinigung'],
    ['Rohr- und Kanal-Inspektion, Rohr- und Kanal-Sanierung, Rohrreinigung', 'rohrreinigung'],
    ['Schornsteinfegermeister', 'schornsteinfeger'],
    ['Winterdienst', 'strassenreinigung'],
    ['Fernwärme', 'heizung'],
    ['Heizöl · Brennstoffe', 'heizung'],
    ['Gebäudereinigung', 'gebaeudereinigung'],
  ] as const)('%s ergibt %s', (gewerk, code) => {
    expect(kostenartDesGewerks(gewerk)).toBe(code);
  });

  it.each([
    'Sanitär | Heizung | Klima',
    'Heizung • sanitär',
    'Heizung - Lüftung - Sanitär',
    'Heizung',
    'Wärme Wasser Sonne',
    'Dachdeckerei · Spenglerei · Dachentwässerung',
    'Hausmeister Service',
    'Gebäudereinigung · Hausmeisterdienst · Winterdienst',
    'Messtechnik',
  ])('%s ergibt nichts', (gewerk) => {
    expect(kostenartDesGewerks(gewerk)).toBeNull();
  });
});

describe('Gewerkwort, Nebenzeile und Messdienst', () => {
  it('erkennt ein Gewerkwort in der Ueberschrift, nicht aber eine Leistung', () => {
    expect(istGewerkwort('Heizung', deuteKostenart('Heizung').wort)).toBe(true);
    expect(istGewerkwort('Leistungsumfang: Heizung', deuteKostenart('Leistungsumfang: Heizung').wort)).toBe(true);
    expect(istGewerkwort('Wartung der Heizungsanlage', deuteKostenart('Wartung der Heizungsanlage').wort)).toBe(false);
    expect(istGewerkwort('Schornsteinfegerarbeiten', deuteKostenart('Schornsteinfegerarbeiten').wort)).toBe(false);
  });

  it('kennt die Nebenzeilen', () => {
    for (const t of ['Anfahrtpauschale', 'Fahrtkosten 01', 'Kleinteile', 'Entsorgung Altholz', 'Säumniszuschlag', 'Mahngebühr']) expect(istNebenzeile(t), t).toBe(true);
    for (const t of ['Arbeitszeit Monteur', 'Grundgebühr', null]) expect(istNebenzeile(t)).toBe(false);
  });

  it('kennt einen Messdienst am Namen, nie am Gewerkwort', () => {
    expect(istBekannterMessdienst('Minol Beispiel GmbH & Co. KG')).toBe(true);
    expect(istBekannterMessdienst('ista Beispiel GmbH')).toBe(true);
    expect(istBekannterMessdienst('Beispiel Messtechnik GmbH')).toBe(false);
    expect(istBekannterMessdienst('Christa Beispiel')).toBe(false);
    expect(istBekannterMessdienst(null)).toBe(false);
  });
});

// --- Woher die Kostenart einer Zeile kommt (ADR 0484, Punkt 1 und 2) ---------

describe('Ueberschrift und Betreff', () => {
  it('gilt ohne „pruefen“, wenn sie eine Leistung nennt (Frage 2)', () => {
    const v = vorbelegungAus(lesung({ ueberschrift: text('Rechnung über Schornsteinfegerarbeiten 2026'), positionen: [zeile('Grundwert', 1_000)] }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('schornsteinfeger');
    expect(v.zeilen[0].warum).toBeNull();
    expect(v.zeilen[0].kostenart_aus).toEqual({ quelle: 'ueberschrift', wortlaut: 'Rechnung über Schornsteinfegerarbeiten 2026' });
  });

  it('nicht, wenn derselbe Text zugleich als Gewerk im Briefkopf steht', () => {
    const v = vorbelegungAus(lesung({
      ueberschrift: text('Rechnung für Schornsteinfegerarbeiten 2025'), gewerkBriefkopf: text('Schornsteinfegerarbeiten'),
      positionen: [zeile('Grundwert', 1_000)],
    }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('schornsteinfeger');
    expect(v.zeilen[0].warum).toMatch(/aus der Überschrift/);
  });

  it('nicht an einer Nebenzeile (Sperre 3)', () => {
    const v = vorbelegungAus(lesung({ ueberschrift: text('Grundsteuerbescheid 2026'), positionen: [zeile('Säumniszuschlag', 500)] }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('grundsteuer');
    expect(v.zeilen[0].warum).toMatch(/aus der Überschrift/);
  });

  it('nicht bei einer Kostenart mit Rueckfrage', () => {
    const v = vorbelegungAus(lesung({ betreff: text('Wartung der Heizungsanlage laut Wartungsvertrag'), positionen: [zeile('Arbeitszeit', 20_000)] }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe('heizung_wartung');
    expect(v.zeilen[0].warum).toMatch(/aus dem Betreff/);
  });

  it('Darf nicht: Heizkosten aus „Leistungsumfang: Heizung“ oder aus „Heizung“ allein (Sperre 1)', () => {
    for (const u of ['Leistungsumfang: Heizung', 'Heizung']) {
      const v = vorbelegungAus(lesung({ ueberschrift: text(u), positionen: [zeile('Einzelabrechnung Beispiel', 5_000), zeile('Gebühr Beispiel', 1_000)] }), KOPF)!;
      expect(v.entwurf.positionen.map((p) => p.kostenart_code), u).toEqual([null, null]);
    }
  });

  it('ein Gewerkwort in der Ueberschrift ergibt nichts, eine Leistung schon', () => {
    expect(kostenartAusUeberschriftOderBetreff({ dokumentart: 'rechnung', ueberschrift: text('Rechnung Heizung') }).art).toBeNull();
    expect(kostenartAusUeberschriftOderBetreff({ dokumentart: 'rechnung', ueberschrift: text('Rechnung Aufzug') }).art).toBeNull();
    const fernwaerme = kostenartAusUeberschriftOderBetreff({ dokumentart: 'rechnung', ueberschrift: text('Jahresrechnung Fernwärme') }).art;
    expect(fernwaerme?.code).toBe('heizung');
    expect(fernwaerme?.klar?.quelle).toBe('ueberschrift');
  });

  it('sind Ueberschrift und Betreff uneins, gibt es keinen Vorschlag, beide sind Kandidaten', () => {
    const v = vorbelegungAus(lesung({
      ueberschrift: text('Gartenpflege 2026'), betreff: text('Winterdienst 2026'),
      positionen: [zeile('Arbeitszeit', 10_000), zeile('Arbeitszeit', 5_000)],
    }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual([null, null]);
    expect(v.zeilen[0].kandidaten).toEqual(['gartenpflege', 'strassenreinigung']);
  });

  it('der Grundsteuermessbescheid ergibt keine Grundsteuer, der Grundsteuerbescheid schon', () => {
    const mess = vorbelegungAus(lesung({ dokumentart: 'gebuehrenbescheid', bruttobetragCent: 11_239, ueberschrift: text('Grundsteuermessbescheid') }), KOPF)!;
    expect(mess.entwurf.positionen[0].kostenart_code).toBeNull();
    const steuer = vorbelegungAus(lesung({ dokumentart: 'gebuehrenbescheid', bruttobetragCent: 44_816, ueberschrift: text('Grundsteuerjahresbescheid') }), KOPF)!;
    expect(steuer.entwurf.positionen[0].kostenart_code).toBe('grundsteuer');
    expect(steuer.zeilen[0].warum).toBeNull();
  });
});

describe('Die Stelle von Ueberschrift und Betreff (Punkt 2)', () => {
  const v = vorbelegungAus(lesung({
    bruttobetragCent: 44_816, dokumentart: 'gebuehrenbescheid', ueberschrift: { wortlaut: 'Grundsteuerbescheid', fundstelle: '# Grundsteuerbescheid' },
  }), { ...KOPF, bruttobetrag_cent: 44_816 })!;
  const stellen = (sicherheit: number): Record<string, Fundstelle> => ({
    lieferant: stelle(0.99), rechnungsdatum: stelle(0.99), bruttobetrag: stelle(0.99), ueberschrift: stelle(sicherheit),
  });

  it('klar gelesen: keine Pruefung an der Kostenart', () => {
    expect(mitGemessenerKopfstelle(v, stellen(0.99)).zeilen[0].warum).toBeNull();
    expect(unklaresDerRechnung(mitGemessenerKopfstelle(v, stellen(0.99)), stellen(0.99))).not.toContain('position.1.kostenart');
  });

  it('unsicher gelesen oder ohne Fundstelle: der Satz zur Herkunft und „pruefen“', () => {
    for (const fund of [stellen(0.5), {}]) {
      const gemessen = mitGemessenerKopfstelle(v, fund);
      expect(gemessen.zeilen[0].warum).toMatch(/aus der Überschrift „Grundsteuerbescheid“/);
      expect(unklaresDerRechnung(gemessen, fund)).toContain('position.1.kostenart');
      expect(unklaresDerRechnung(v, fund)).toContain('position.1.kostenart');
    }
  });
});

describe('Nachbarzeilen, Briefkopf und Absender', () => {
  it('eine Zeile ohne eigenes Wort bekommt die Kostenart der Nachbarzeilen, mit „pruefen“', () => {
    const g = lesung({ bruttobetragCent: 14_400, positionen: [zeile('Reparatur Eckventil', 9_500), zeile('Anfahrtpauschale', 3_900), zeile('Abdeckung Beispiel', 1_000)] });
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 14_400 })!;
    // Alle drei tragen Instandhaltung: eine Position (Punkt 6), und das
    // Zusammenfassen loescht das „pruefen“ der abgeleiteten Zeilen nicht.
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0].kostenart_code).toBe('instandhaltung');
    expect(v.zeilen[0].warum).toMatch(/übrigen Zeilen/);
    expect(kostenartUnklar(g, 14_400)).toEqual(['position.1.kostenart']);
  });

  // Die drei Faelle der Durchsicht vom 2026-11-11 (klar.mts), ueber den Weg des Servers.
  it('Durchsicht: eine Treppenhausreinigung mit Arbeitszeit ohne eigenes Wort bleibt „pruefen“', () => {
    expect(kostenartUnklar(lesung({ bruttobetragCent: 38_000, positionen: [zeile('Treppenhausreinigung Juli', 8_000), zeile('Arbeitszeit 6 Std.', 30_000)] }), 38_000))
      .toEqual(['position.1.kostenart']);
  });

  it('Durchsicht: Betreff klar, aber die Anfahrt ist eine Nebenzeile: zusammen „pruefen“', () => {
    expect(kostenartUnklar(lesung({
      bruttobetragCent: 11_500, betreff: text('Treppenhausreinigung laut Vertrag'), positionen: [zeile('Pauschale Juli', 9_500), zeile('Anfahrt', 2_000)],
    }), 11_500)).toEqual(['position.1.kostenart']);
  });

  it('Durchsicht: ein Kesseltausch ist keine Wartung der Heizungsanlage', () => {
    const g = lesung({ bruttobetragCent: 960_000, positionen: [zeile('Demontage Altkessel', 40_000), zeile('Lieferung Gas-Brennwertgerät', 800_000), zeile('Montage und Inbetriebnahme', 120_000)] });
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 960_000 })!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual([null, null, null]);
    expect(kostenartUnklar(g, 960_000)).toHaveLength(3);
  });

  it('nur zusammen klar, wenn jede Zeile fuer sich klar ist', () => {
    // Beide Zeilen nennen die Instandhaltung selbst.
    expect(kostenartUnklar(lesung({ bruttobetragCent: 12_000, positionen: [zeile('Reparatur Wasserhahn', 9_000), zeile('Ersatzteil Dichtung', 3_000)] }), 12_000)).toEqual([]);
    // Eine Grundgebuehr klar aus der Ueberschrift, eine Leerung mit eigenem Wort.
    expect(kostenartUnklar(lesung({
      bruttobetragCent: 9_000, ueberschrift: text('Abfallgebührenbescheid 2026'), positionen: [zeile('Grundgebühr', 3_000), zeile('Leerungsgebühr', 6_000)],
    }), 9_000)).toEqual([]);
  });

  it('ein Ersatzteil gibt seine Kostenart nicht weiter', () => {
    const v = vorbelegungAus(lesung({
      positionen: [zeile('Kundendienst am Gas-Brennwertgerät', 26_180), zeile('Gefäß-Füller Beispiel', 900, { material: true }), zeile('Anfahrt', 2_000)],
    }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['heizung_wartung', 'instandhaltung', 'heizung_wartung']);
    expect(v.zeilen[2].warum).toMatch(/übrigen Zeilen/);
  });

  it('widersprechen sich Ueberschrift und Nachbarzeilen, stehen beide als Kandidaten', () => {
    const v = vorbelegungAus(lesung({ ueberschrift: text('Gartenpflege 2026'), positionen: [zeile('Reparatur Zaun', 9_500), zeile('Arbeitszeit', 3_900)] }), KOPF)!;
    expect(v.entwurf.positionen[1].kostenart_code).toBeNull();
    expect(v.zeilen[1].kandidaten).toEqual(['gartenpflege', 'instandhaltung']);
  });

  it('das Gewerk im Briefkopf ergibt nie eine Kostenart ohne „pruefen“', () => {
    const v = vorbelegungAus(lesung({
      gewerkBriefkopf: text('Rohrreinigung'), bruttobetragCent: 24_217, nettobetragCent: 20_350,
      positionen: [zeile('Fahrtkosten 01 (im Umkreis 20km)', 3_800), zeile('Gerätefahrzeug', 11_750), zeile('Einsatz von zus. 1 Monteur', 4_800)],
    }), KOPF)!;
    // Testfall Rohrreinigung: eine Position, Rohrreinigung aus dem Briefkopf, mit „pruefen“, nicht umlegbar.
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({ kostenart_code: 'rohrreinigung', betrag_cent: 24_217, umlageschluessel: 'nicht_umlagefaehig' });
    expect(v.zeilen[0].warum).toMatch(/aus dem Briefkopf/);
  });

  it('Darf nicht: Heizkosten aus einem Handwerker-Gewerk', () => {
    for (const gewerk of ['Heizung • sanitär', 'Sanitär | Heizung | Klima', 'Heizung']) {
      const v = vorbelegungAus(lesung({ gewerkBriefkopf: text(gewerk), positionen: [zeile('Anfahrtpauschale', 3_900), zeile('Arbeitszeit', 8_725)] }), KOPF)!;
      expect(v.entwurf.positionen.map((p) => p.kostenart_code), gewerk).toEqual([null, null]);
    }
  });

  it('ein bekannter Messdienst als Absender schlaegt den Messdienst vor, mit „pruefen“, nur an einer Rechnung', () => {
    const rechnung = vorbelegungAus(lesung({ lieferant: 'Minol Beispiel GmbH', positionen: [zeile('Unbekannte Leistung Beispiel', 5_000)] }), KOPF)!;
    expect(rechnung.entwurf.positionen[0].kostenart_code).toBe('messdienst');
    expect(rechnung.zeilen[0].warum).toMatch(/vom Absender „Minol Beispiel GmbH“, einem Messdienst/);
    const bescheid = vorbelegungAus(lesung({ dokumentart: 'gebuehrenbescheid', lieferant: 'Minol Beispiel GmbH', positionen: [zeile('Unbekannte Leistung Beispiel', 5_000)] }), KOPF)!;
    expect(bescheid.entwurf.positionen[0].kostenart_code).toBeNull();
    const gewerkwort = vorbelegungAus(lesung({ lieferant: 'Beispiel Messtechnik GmbH', positionen: [zeile('Unbekannte Leistung Beispiel', 5_000)] }), KOPF)!;
    expect(gewerkwort.entwurf.positionen[0].kostenart_code).toBeNull();
  });

  it('zwischen eigenen Kandidaten entscheidet der Kopf nicht still (Sperre 4)', () => {
    const v = vorbelegungAus(lesung({
      ueberschrift: text('Rechnung über geleistete Schornsteinfegerarbeiten 2026'),
      positionen: [zeile('Abgaswegüberprüfung', 7_376, { wohnung: text('Untergeschoss') }), zeile('Abgaswegüberprüfung', 4_507, { wohnung: text('Erdgeschoss') })],
    }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['schornsteinfeger', 'schornsteinfeger']);
    expect(v.zeilen[0].warum).toMatch(/aus der Überschrift/);
    expect(v.zeilen[0].kandidaten).toEqual(['heizung', 'schornsteinfeger']);
  });
});

// --- Die Testfaelle des Laufs (ohne Namen) ----------------------------------

describe('Testfall Kundendienst am Durchlauferhitzer', () => {
  const g = lesung({
    gewerkBriefkopf: text('Sanitär | Heizung | Klima'), bruttobetragCent: 18_332, nettobetragCent: 15_405, positionsbasis: 'netto',
    positionen: [
      zeile('Das Brennermischrohr war verschmutzt Brenner hat jetzt 100 ppM', null, { wegfall: 'hinweis' }),
      zeile('Messung', 2_250), zeile('Auftragspauschale 70...', 2_550), zeile('Kundendienstmonteur 20-08-2026', 10_605),
    ],
  });

  it('eine Position 183,32 Euro, Wartung der Heizungsanlage mit Rueckfrage, nie Heizkosten', () => {
    const v = vorbelegungAus(g, KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({ kostenart_code: 'heizung_wartung', betrag_cent: 18_332 });
    expect(unklaresDerRechnung(v, {})).toContain('position.1.kostenart');
  });

  it('mit dem Betreff der neuen Lesung ebenso', () => {
    const v = vorbelegungAus({ ...g, betreff: text('Durchlauferhitzer gereinigt, gemessen und eingestellt.') }, KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['heizung_wartung']);
  });
});

describe('Testfall Duscharmatur', () => {
  it('eine Position Instandhaltung ueber 383,24 Euro, die vier Zeilen mit Betrag aufklappbar, keine Heizkosten', () => {
    const v = vorbelegungAus(lesung({
      gewerkBriefkopf: text('Heizung • sanitär'), bruttobetragCent: 38_324, nettobetragCent: 32_205,
      positionen: [
        zeile('Pauschale für Kundendiensteinsatz samt Anfahrt, Armatur defekt', 12_000),
        zeile('Monteurstunden: Schmutzteilchen aus der Armatur entfernt. Kartusche erneuert.', 8_725),
        zeile('Anfahrtpauschale', 3_900),
        zeile('Beispiel Kartusche', 7_580, { material: true }),
        zeile('KD-Einsatz auf Kulanz', 0),
        zeile('Arbeitsbericht des Monteurs', null, { wegfall: 'hinweis' }),
        zeile('Materialverbrauch: 1 Kartusche', null, { material: true }),
        zeile('Materialverbrauch: 1 Armaturfett', null, { material: true }),
      ],
    }), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({ kostenart_code: 'instandhaltung', betrag_cent: 38_324 });
    const einzeln = v.zeilen[0].einzelzeilen ?? [];
    expect(einzeln.filter((z) => z.wegfall === undefined).map((z) => z.betrag_cent)).toEqual([12_000, 8_725, 3_900, 7_580]);
    expect(einzeln.map((z) => z.wegfall ?? null)).toEqual([null, null, null, null, 'kulanz', 'hinweis', 'ohne_preis', 'ohne_preis']);
    expect(v.entwurf.positionen.some((p) => p.kostenart_code === 'heizung')).toBe(false);
    // Anfahrt aus den Nachbarzeilen, Kartusche als Ersatzteil: zusammen „pruefen“.
    expect(v.zeilen[0].warum).not.toBeNull();
  });
});

describe('Testfall Schornsteinfeger, zwei Zeilen', () => {
  it('beide Schornsteinfegerarbeiten ohne „pruefen“, getrennt nach Wohnung', () => {
    const bestand: Rechnungsbestand = {
      wohnungen: [{ id: 'e-1', bezeichnung: 'Erdgeschoss', etage: null }, { id: 'e-2', bezeichnung: '1. Obergeschoss', etage: null }],
      mietverhaeltnisse: [
        { id: 'm-1', einheit_id: 'e-1', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Erika', nachname: 'Beispielfrau' }] },
        { id: 'm-2', einheit_id: 'e-2', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Max', nachname: 'Beispielmann' }] },
      ],
    } as Rechnungsbestand;
    const v = vorbelegungAus(lesung({
      ueberschrift: text('Rechnung über geleistete Schornsteinfegerarbeiten 2026'), gewerkBriefkopf: text('Schornsteinfegermeister'),
      bruttobetragCent: 9_876, nettobetragCent: 8_299, positionsbasis: 'netto',
      positionen: [
        zeile('Kehr- und Überprüfungstätigkeiten', 4_507, { fundstelle: 'Beispielfrau (Erdgeschoss) | Kehr- und Überprüfungstätigkeiten | 45,07' }),
        zeile('Kehr- und Überprüfungstätigkeiten', 3_792, { fundstelle: 'Beispielmann (1. Obergeschoss) | Kehr- und Überprüfungstätigkeiten | 37,92' }),
      ],
    }), KOPF, bestand)!;
    expect(v.entwurf.positionen.map((p) => [p.kostenart_code, p.einheit_id])).toEqual([['schornsteinfeger', 'e-1'], ['schornsteinfeger', 'e-2']]);
    expect(v.zeilen.map((z) => z.warum)).toEqual([null, null]);
  });
});

describe('Testfall Dienstleistungsrechnung eines Messdienstes (#1642)', () => {
  const zeilen = [
    ['Einzelabrechnung bei Funksystem', 5_662], ['Liegenschaftsgebühr bei Kosten-/Nutzeraufstellung online', 7_220],
    ['Bereitstellung unterjähriger Verbrauchswerte für eMonitoring je physikalische Nutzeinheit', 3_250], ['Datensammlung Fernauslesung', 5_548],
    ['Überwachung der technischen Funk-Komponenten bei Fernauslesung (HKVO konform)', 3_705], ['Wärmedienst für Heizkostenverteiler', 17_784],
    ['Aufteilung der Kohlendioxidkosten gemäß CO2KostAufG', 2_190], ['Erweiterte Informationen in der Abrechnung gemäß § 6a (3) HKVO', 5_680],
    ['Nutzerwechsel - Trennung der Kosten je Nutzer', 18_000], ['Verarbeitung von vorhandenen Zwischenwerten', 900],
  ] as const;
  const summe = (bezeichnung: string, betragCent: number): GepruefteZwischensumme => ({ bezeichnung, betragCent, fundstelle: bezeichnung, abschnitt: null });
  const zwischensummen = [
    summe('Zwischensumme', 51_039), summe('Mehrwertsteuer 19 %', 9_698), summe('Summe (bei Heizung/Warmwasser umgelegt)', 60_737),
    summe('Mehrwertsteuer 19 %', 3_419), summe('Summe (beim jeweiligen Nutzer umgelegt)', 21_419),
    summe('Mehrwertsteuer 19 %', 171), summe('Summe (nach Nutzer umgelegt)', 1_071),
  ];
  const g = lesung({
    lieferant: 'Minol Beispiel GmbH', ueberschrift: text('Dienstleistungsrechnung'), bruttobetragCent: 83_227, positionsbasis: 'netto',
    positionen: zeilen.map(([b, c]) => zeile(b, c)), zwischensummen,
  });
  const bestand: Rechnungsbestand = {
    wohnungen: [{ id: 'e-1', bezeichnung: 'Erdgeschoss', etage: null }],
    mietverhaeltnisse: [{ id: 'm-1', einheit_id: 'e-1', beginn: '2020-01-01', ende: null, mieter: [{ vorname: 'Erika', nachname: 'Beispielfrau' }] }],
  } as Rechnungsbestand;
  const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 83_227 }, bestand)!;

  it('drei Positionen wie die Rechnung summiert', () => {
    expect(v.entwurf.positionen.map((p) => [p.kostenart_code, p.betrag_cent])).toEqual([
      ['messdienst', 60_737], ['nutzerwechselgebuehr', 21_419], ['nutzerwechselgebuehr', 1_071],
    ]);
    expect(v.zeilen.map((z) => z.einzelzeilen?.length)).toEqual([8, 1, 1]);
    expect(v.zeilen.map((z) => z.summe)).toEqual([3, 5, 7]);
    expect(v.summen?.gesamt?.differenzCent).toBe(0);
  });

  it('Darf nicht: die Nutzerwechselgebuehr auf alle Mieter oder eine Wohnung', () => {
    for (const p of v.entwurf.positionen.slice(1)) expect(p).toMatchObject({ umlageschluessel: 'nicht_umlagefaehig', einheit_id: null });
  });

  it('Darf nicht: eine einzige Position, eine Position ohne Kostenart', () => {
    expect(v.entwurf.positionen.length).toBeGreaterThan(1);
    expect(v.entwurf.positionen.every((p) => p.kostenart_code !== null)).toBe(true);
  });

  it('misst den Betrag einer Summe an ihrer Zwischensumme', () => {
    const fund: Record<string, Fundstelle> = { lieferant: stelle(0.99), rechnungsdatum: stelle(0.99), bruttobetrag: stelle(0.99) };
    expect(unklaresDerRechnung(v, fund)).toContain('position.1.betrag');
    expect(unklaresDerRechnung(v, { ...fund, 'zwischensumme.3': stelle(0.99) })).not.toContain('position.1.betrag');
  });

  it('teilt nur, wenn die Zeilen auf den Cent aufgehen', () => {
    expect(zeilenJeSumme(zeilen.map(([, c]) => c), zwischensummen, [2, 4, 6])).toEqual([[0, 1, 2, 3, 4, 5, 6, 7], [8], [9]]);
    expect(zeilenJeSumme([...zeilen.map(([, c]) => c).slice(0, 9), 901], zwischensummen, [2, 4, 6])).toBeNull();
  });
});

describe('Testfall Wasser und Abwasser', () => {
  it('bleiben getrennt; der ganze Betrag wird nicht Entwaesserung', () => {
    const v = vorbelegungAus(lesung({
      lieferant: 'Stadtwerke Beispiel', bruttobetragCent: 53_058, positionen: [zeile('Wasser', 36_648), zeile('Abwasser', 16_410)],
    }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => [p.kostenart_code, p.betrag_cent])).toEqual([['wasserversorgung', 36_648], ['entwaesserung', 16_410]]);
  });
});

describe('Testfall E-Check (#1643, Teil D)', () => {
  const g = lesung({
    bruttobetragCent: 41_412, nettobetragCent: 34_800, positionsbasis: 'unklar',
    positionen: [
      zeile('REPARATUR STECKDOSE BÜRO; AUSBAU, ANSCHLUSS PE, EINBAU', 34_800),
      zeile('e-CHECK RAUM ÜBERPRÜFUNG ELEKTROINSTALLATION, SICHTPRÜFUNG, eCHECK MIT HT-MESSGERÄT', 34_800),
    ],
  });

  it('eine Position E-Check ueber 414,12 Euro, die Zeile ohne Preis faellt sichtbar weg', () => {
    const v = vorbelegungAus(g, KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({ kostenart_code: 'sonstige_betriebskosten', betrag_cent: 41_412 });
    expect(v.weggefallen?.map((z) => [z.stelle, z.wegfall])).toEqual([[1, 'ohne_preis']]);
    expect(WEGFALL_TEXT.ohne_preis).toBe('ohne eigenen Preis');
  });

  it('auch an einer Lesung, die die Zeile als Steuerzeile gefuehrt hat', () => {
    const alt = { ...g, positionen: [{ ...g.positionen[0], wegfall: 'steuer' as const }, g.positionen[1]] };
    expect(vorbelegungAus(alt, KOPF)!.weggefallen?.map((z) => z.wegfall)).toEqual(['ohne_preis']);
  });
});

describe('Eine Zeile ohne eigenen Preis (ADR 0484, Punkt 7)', () => {
  const kopf = { dokumentart: 'rechnung', bruttobetragCent: 41_412, nettobetragCent: 34_800, steuer: [] };

  it('faellt nur weg, wenn die Zeilen ohne sie aufgehen', () => {
    const zwei = [{ bezeichnung: 'Reparatur', betragCent: 34_800, fundstelle: 'Reparatur' }, { bezeichnung: 'E-Check', betragCent: 34_800, fundstelle: 'E-Check Raum' }];
    expect(wegfallendeZeilen(zwei, kopf)).toEqual(['ohne_preis', null]);
    // Steht der Betrag im Ausschnitt der Folgezeile, bleibt es der Hinweis wie bisher (ADR 0475).
    expect(wegfallendeZeilen([zwei[0], { ...zwei[1], fundstelle: 'E-Check 58,00 348,00' }], kopf)).toEqual(['hinweis', null]);
    // Gehen die Zeilen mit ihr auf, ist es kein Doppel.
    expect(wegfallendeZeilen(zwei, { ...kopf, nettobetragCent: 69_600, bruttobetragCent: null })).toEqual([null, null]);
  });

  it('eine Zeile ohne Betrag faellt weg, wenn die uebrigen aufgehen, sonst bleibt sie', () => {
    const z = [{ bezeichnung: 'Arbeit', betragCent: 34_800, fundstelle: 'Arbeit' }, { bezeichnung: 'Material', betragCent: null, fundstelle: 'Material' }];
    expect(wegfallendeZeilen(z, kopf)).toEqual([null, 'ohne_preis']);
    expect(wegfallendeZeilen(z, { ...kopf, nettobetragCent: 40_000 })).toEqual([null, null]);
  });
});

// --- Zusammengefasst wird nur, was eine Kostenart traegt (Punkt 6) ----------

describe('Zusammenfassen', () => {
  it('Darf nicht: eine zusammengefasste Position ohne Kostenart', () => {
    const v = vorbelegungAus(lesung({ bruttobetragCent: 3_000, positionen: [zeile('Posten Beispiel', 2_000), zeile('Leistung Beispiel', 1_000)] }), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(2);
    expect(v.zeilen.some((z) => z.einzelzeilen !== undefined)).toBe(false);
  });

  it('eine Zeile ohne Kostenart nimmt keine an', () => {
    const v = vorbelegungAus(lesung({ positionen: [zeile('Wasser', 34_250), zeile('Abwasser', 16_410), zeile('Grundpreis', 1_000)] }), KOPF)!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['wasserversorgung', 'entwaesserung', null]);
  });

  it('Gegenprobe: eine Handwerkerrechnung mit einem Gewerk wird weiter eine Position', () => {
    const v = vorbelegungAus(lesung({ bruttobetragCent: 12_000, positionen: [zeile('Reparatur Wasserhahn', 9_000), zeile('Ersatzteil Dichtung', 3_000)] }), KOPF)!;
    expect(v.entwurf.positionen).toHaveLength(1);
    expect(v.entwurf.positionen[0]).toMatchObject({ kostenart_code: 'instandhaltung', betrag_cent: 12_000 });
    expect(v.zeilen[0].warum).toBeNull();
  });
});

// --- Korrekturen aus der Durchsicht vom 2026-11-11 ---------------------------

describe('Verzugskosten nie ohne „pruefen“', () => {
  // Die Faelle aus saeumnis.mts: ein Bescheid mit einer Zeile Verzugskosten.
  it.each([
    ['Grundsteuer B', 'Säumniszuschlag zum Grundsteuerbescheid', 'grundsteuer'],
    ['Grundsteuer B', 'Säumniszuschlag Grundsteuer', 'grundsteuer'],
    ['Abfallgebühren', 'Mahngebühr Abfallgebührenbescheid', 'muellbeseitigung'],
    ['Grundsteuer B', 'Säumniszuschlag', 'grundsteuer'],
  ] as const)('%s und „%s“: die Leistung klar, der Verzug „pruefen“', (leistung, verzug, code) => {
    const g = lesung({
      dokumentart: 'gebuehrenbescheid', bruttobetragCent: 30_500, ueberschrift: text('Grundsteuerbescheid 2026'),
      positionen: [zeile(leistung, 30_000), zeile(verzug, 500)],
    });
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 30_500 })!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe(code);
    expect(v.zeilen[1].warum).not.toBeNull();
    expect(kostenartUnklar(g, 30_500)).toEqual(['position.2.kostenart']);
  });

  it('erkennt Mahnkosten und Verzugszinsen', () => {
    for (const t of ['Mahnkosten', 'Verzugszinsen 5 %', 'Säumniszuschläge']) {
      const v = vorbelegungAus(lesung({ bruttobetragCent: 1_000, positionen: [zeile(`Wasserversorgung, ${t}`, 1_000)] }), KOPF)!;
      expect(v.zeilen[0].warum, t).toMatch(/Verzugskosten/);
    }
  });
});

describe('Mess- und Wertbescheide ergeben keine Grundsteuer', () => {
  it.each([
    'Grundsteuer-Messbescheid', 'Messbescheid Grundsteuer', 'Grundsteuer-Wertbescheid', 'Grundsteuer, Messbetrag 112,39 EUR',
    'Einheitswertbescheid Grundsteuer', 'Grundsteuermessbescheid', 'Bescheid über den Grundsteuerwert',
  ])('%s', (t) => {
    expect(deuteKostenart(t).code).toBeNull();
    const kopf = vorbelegungAus(lesung({ dokumentart: 'gebuehrenbescheid', bruttobetragCent: 11_239, ueberschrift: text(t) }), KOPF)!;
    expect(kopf.entwurf.positionen[0].kostenart_code).toBeNull();
  });

  it('die Grundsteuer selbst bleibt', () => {
    for (const t of ['Grundsteuer B', 'Grundsteuerbescheid', 'Grundsteuer (Art B)']) expect(deuteKostenart(t).code, t).toBe('grundsteuer');
  });
});

describe('Ein neues Geraet ist keine Wartung der Heizungsanlage', () => {
  it.each([
    ['Lieferung Gas-Brennwertgerät', null],
    ['Heizkessel', null],
    ['Brennwertgerät Beispiel 25 kW', null],
    ['Demontage Altkessel', null],
    ['Austausch Heizkessel, Reparatur', 'instandhaltung'],
    ['Kundendienst am Gas-Brennwertgerät', 'heizung_wartung'],
    ['Wartung Heizkessel', 'heizung_wartung'],
  ] as const)('%s wird zu %s', (t, code) => {
    expect(deuteKostenart(t).code).toBe(code);
  });
});

describe('Versicherungsarten mit Bindestrich', () => {
  it.each([
    ['Hausrat-Versicherung', 'versicherung_nicht_umlegbar'],
    ['Bauleistungs-Versicherung', 'versicherung_nicht_umlegbar'],
    ['PV-Anlagen-Versicherung', 'versicherung_nicht_umlegbar'],
    ['Elektronik-Versicherung', 'versicherung_nicht_umlegbar'],
    ['Privat-Haftpflicht', 'versicherung_nicht_umlegbar'],
    ['Wohngebäude-Versicherung', 'versicherung_umlegbar'],
  ] as const)('%s trifft %s und nicht „Versicherung“ allein', (t, code) => {
    const d = deuteKostenart(t);
    expect(d.code).toBe(code);
    expect(vorbehaltDerKostenart(d, 'versicherungsbeitrag')).not.toBe('kostenart_versicherung_ohne_art');
  });

  it('verbindet nur, was getrennt nichts Genaueres ergibt', () => {
    expect(deuteKostenart('Wasser-Abwasser').mehrdeutig).toEqual(['entwaesserung', 'wasserversorgung']);
    expect(vorbehaltDerKostenart(deuteKostenart('Elektronik-Versicherung'), 'versicherungsbeitrag')).toBe('kostenart_elektronikversicherung');
  });
});

describe('Die Nummer einer Summe ist die der gelesenen Liste', () => {
  const roh = (bezeichnung: string, betrag: string) => ({
    bezeichnung, betrag, ust_satz: null, leistungszeitraum_von: null, leistungszeitraum_bis: null, fundstelle: `${bezeichnung} ${betrag}`,
    gesamtbetrag: null, gesamtmenge: null, eigene_menge: null,
  });
  const summe = (bezeichnung: string, betrag: string | null) => ({ bezeichnung, betrag, fundstelle: bezeichnung, abschnitt: null });

  it('zaehlt eine Zwischensumme ohne lesbaren Betrag mit, wie die Fundstellen', () => {
    const g = pruefe({
      dokumentart: 'rechnung', lieferant: 'Minol Beispiel GmbH', rechnungsnummer: 'R-1', rechnungsdatum: '2026-05-15',
      bruttobetrag: '18,00', nettobetrag: null, ust_satz: null, anmerkung: null,
      positionen: [roh('Einzelabrechnung bei Funksystem', '10,00'), roh('Nutzerwechsel - Trennung der Kosten je Nutzer', '8,00')],
      zwischensummen: [
        summe('Übertrag', 'unleserlich'), summe('Summe (bei Heizung/Warmwasser umgelegt)', '10,00'), summe('Summe (beim jeweiligen Nutzer umgelegt)', '8,00'),
      ],
    } as unknown as RohBeleg);
    expect(g.zwischensummen?.map((z) => z.nummer)).toEqual([2, 3]);
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 1_800 })!;
    expect(v.entwurf.positionen.map((p) => p.kostenart_code)).toEqual(['messdienst', 'nutzerwechselgebuehr']);
    expect(v.zeilen.map((z) => z.summe)).toEqual([2, 3]);
  });
});

describe('Eine Miete im Kopf und ein Geraet an der Zeile (#1639)', () => {
  it.each([
    ['Mietrechnung', 'Beispiel Minometer elektronischer Heizkostenverteiler mit Funkmodul', 'messgeraetemiete_heizung'],
    ['Gerätemiete 2026', 'Warmwasserzähler Beispiel', 'messgeraetemiete_warmwasser'],
    ['Miete', 'Kaltwasserzähler Beispiel', 'messgeraetemiete_kaltwasser'],
    ['Mietrechnung', 'Wasserzähler Beispiel', 'messgeraetemiete_kaltwasser'],
    ['Mietrechnung', 'Rauchwarnmelder Beispiel', 'rauchwarnmelder_miete'],
  ] as const)('%s mit %s ergibt %s, mit „pruefen“, vor dem Messdienst als Absender', (kopf, zeilentext, code) => {
    const v = vorbelegungAus(lesung({ lieferant: 'Minol Beispiel GmbH', ueberschrift: text(kopf), bruttobetragCent: 30_083, positionen: [zeile(zeilentext, 25_280)] }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).toBe(code);
    expect(v.zeilen[0].warum).toMatch(/aus der Überschrift/);
  });

  it('ohne Miete im Kopf nicht, und der Waermedienst bleibt Messdienst', () => {
    const ohne = vorbelegungAus(lesung({ ueberschrift: text('Rechnung'), positionen: [zeile('Heizkostenverteiler Beispiel', 5_000)] }), KOPF)!;
    expect(ohne.entwurf.positionen[0].kostenart_code).toBeNull();
    const dienst = vorbelegungAus(lesung({ ueberschrift: text('Mietrechnung'), positionen: [zeile('Wärmedienst für Heizkostenverteiler', 5_000)] }), KOPF)!;
    expect(dienst.entwurf.positionen[0].kostenart_code).toBe('messdienst');
  });
});

// --- Korrekturen aus der Durchsicht 2 vom 2026-11-11 -------------------------

describe('Durchsicht 2: Wartung und zugleich Montage, Lieferung oder Austausch', () => {
  it.each([
    'Wartung Heizung Montage', 'Wartung Heizung und Lieferung', 'Wartung Heizung inkl. Montagematerial', 'Wartung Heizungsanlage und Austausch Filter',
  ])('%s ist Wartung oder Instandhaltung, nie Heizkosten und nie still', (t) => {
    const d = deuteKostenart(t);
    expect(d.code).toBeNull();
    expect(d.mehrdeutig).toEqual(['heizung_wartung', 'instandhaltung']);
    const v = vorbelegungAus(lesung({ bruttobetragCent: 9_500, positionen: [zeile(t, 9_500)] }), KOPF)!;
    expect(v.entwurf.positionen[0].kostenart_code).not.toBe('heizung');
    expect(v.zeilen[0].kandidaten).toEqual(['heizung_wartung', 'instandhaltung']);
  });

  it.each(['Kundendienst Heizkessel', 'Wartung an Beispiel Gasheizkessel 48 kW', 'Kundendienst Gastherme'])('%s ist Wartung der Heizungsanlage, mit Rueckfrage', (t) => {
    expect(deuteKostenart(t).code).toBe('heizung_wartung');
    expect(kostenartUnklar(lesung({ bruttobetragCent: 9_500, positionen: [zeile(t, 9_500)] }), 9_500)).toEqual(['position.1.kostenart']);
  });
});

describe('Durchsicht 2: Messbescheid als Teilwort, „Messeweg“ nicht', () => {
  it.each(['Steuermessbescheid Grundsteuer B', 'Grundsteuer-Steuermessbetrag', 'Bescheid über den Steuermessbetrag (Grundsteuer)'])('%s ergibt keine Kostenart', (t) => {
    expect(deuteKostenart(t).code).toBeNull();
  });

  it('„Grundsteuer B Messeweg 5“ bleibt Grundsteuer', () => {
    expect(deuteKostenart('Grundsteuer B Messeweg 5').code).toBe('grundsteuer');
  });
});

describe('Durchsicht 2: Bindestrich, auch wo getrennt mehrdeutig', () => {
  it('„Rechtsschutz-Versicherung“ ist nicht umlegbar', () => {
    expect(deuteKostenart('Rechtsschutz-Versicherung').code).toBe('versicherung_nicht_umlegbar');
  });

  it('„Gebäude-Versicherung Solaranlage“ bleibt umlegbar mit Vorbehalt', () => {
    const d = deuteKostenart('Gebäude-Versicherung Solaranlage');
    expect(d.code).toBe('versicherung_umlegbar');
    expect(vorbehaltDerKostenart(d, 'versicherungsbeitrag')).toBe('kostenart_versicherung_ohne_art');
  });
});

describe('Durchsicht 2: Verzugskosten', () => {
  it.each(['Rücklastschriftgebühr Wasser', 'Rücklastschrift', 'Inkassokosten Abfall', 'Zahlungserinnerung', 'Mahnbescheid', 'Verspätungszuschlag'])('%s ist Verzug', (t) => {
    expect(istNebenzeile(t)).toBe(true);
  });

  it('eine Verzugszeile wird nie mit der Leistung zusammengefasst', () => {
    const g = lesung({ bruttobetragCent: 30_500, positionen: [zeile('Grundsteuer B', 30_000), zeile('Säumniszuschlag Grundsteuer', 500)] });
    const v = vorbelegungAus(g, { ...KOPF, bruttobetrag_cent: 30_500 })!;
    expect(v.entwurf.positionen.map((p) => [p.kostenart_code, p.betrag_cent])).toEqual([['grundsteuer', 30_000], ['grundsteuer', 500]]);
    expect(kostenartUnklar(g, 30_500)).toEqual(['position.2.kostenart']);
  });

  it('auch mit eigenem Wort an der Verzugszeile „pruefen“', () => {
    const g = lesung({
      dokumentart: 'gebuehrenbescheid', bruttobetragCent: 10_500, ueberschrift: text('Wasserbescheid'),
      positionen: [zeile('Wasserversorgung', 10_000), zeile('Rücklastschriftgebühr Wasser', 500)],
    });
    expect(kostenartUnklar(g, 10_500)).toEqual(['position.2.kostenart']);
  });
});
