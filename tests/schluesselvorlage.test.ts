// Woher der Verteilerschluessel vorbelegt wird, ADR 0254, Issue #581.
//
// Die Faelle folgen den Festlegungen von Lasse am 2026-10-02: die alte
// Abrechnung belegt vor, mit Herkunft, auch ohne bestaetigten Umlage-Schritt;
// der Katalog belegt nie vor, er bietet an; im Zweifel nichts. Ohne
// Datenbank: die Regel ist rein, die Grundlage wird hier von Hand gebaut.

import { describe, expect, it } from 'vitest';
import {
  herkunftDesSchluessels, katalogVorschlag, messdienstMitBetraegen, nenntDirektzuordnung, offeneSchluessel,
  schluesselvorlage, schluesselvorlagen, type Altblatt, type Vorlagengrundlage,
} from '@/lib/schluesselvorlage';
import { alsVertragsvorlage, vorlagengrundlagenAus, type Vorlagenrohdaten } from '@/lib/server/schluesselvorlage';
import { durchsichtmaengel, maengel, positionsmaengel, type BestaetigungEingang } from '@/lib/server/bestaetigen';
import { belegImAbrechnungszeitraum } from '@/lib/server/abrechnung';
import { umlagefaehigkeitFuerFinanzen } from '@/lib/server/finanzen';
import { schluesselhindernisse } from '@/lib/server/schnappschuss';

const blatt = (jahr: number, zeilen: Altblatt['zeilen'], teil: Partial<Altblatt> = {}): Altblatt => ({
  belegId: `blatt-${jahr}`, jahr, geprueft: true, zeilen, ...teil,
});
const zeile = (codes: string[], schluessel: Altblatt['zeilen'][number]['schluessel'], text: string | null = null) => ({
  kostenartCodes: codes, schluessel, schluesselText: text,
});
const grundlage = (teil: Partial<Vorlagengrundlage>): Vorlagengrundlage => ({
  blaetter: [], praxis: [], vermieteteEinheiten: ['dg-rechts'], ...teil,
});

describe('Vorbelegung aus der alten Abrechnung', () => {
  it('belegt den Schluessel vor, mit Herkunft und Jahr, ohne bestaetigte Praxis', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [blatt(2025, [zeile(['grundsteuer'], 'einheiten', 'Nutzeinheiten')])],
    }), 2025);
    expect(v.vorbelegung).toEqual({
      schluessel: 'einheiten', einheitId: null, herkunft: 'eigene_abrechnung', jahr: 2025,
      quelleBelegIds: ['blatt-2025'], nochNichtGeprueft: false,
    });
    expect(v.ohneVorbelegung).toBeNull();
  });

  it('nimmt bei mehreren alten Abrechnungen die juengste', () => {
    const v = schluesselvorlage('muellbeseitigung', grundlage({
      blaetter: [
        blatt(2023, [zeile(['muellbeseitigung'], 'wohnflaeche')]),
        blatt(2025, [zeile(['muellbeseitigung'], 'personen')]),
        blatt(2024, [zeile(['muellbeseitigung'], 'einheiten')]),
      ],
    }), 2025);
    expect(v.vorbelegung?.schluessel).toBe('personen');
    expect(v.vorbelegung?.jahr).toBe(2025);
  });

  /* Bis zum 2026-10-05 zaehlte ein ungeprueftes Blatt nicht (ADR 0254,
     Grund `juengste_ungeprueft`). Seit ADR 0280 belegt auch eine uebernommene,
     noch nicht gepruefte Abrechnung vor, mit Kennzeichen. Issue #657. */
  it('belegt auch aus einem ungeprueften Blatt vor, mit Kennzeichen (ADR 0280)', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [blatt(2025, [zeile(['grundsteuer'], 'einheiten')], { geprueft: false })],
    }), 2025);
    expect(v.vorbelegung).toEqual({
      schluessel: 'einheiten', einheitId: null, herkunft: 'eigene_abrechnung', jahr: 2025,
      quelleBelegIds: ['blatt-2025'], nochNichtGeprueft: true,
    });
    expect(v.ohneVorbelegung).toBeNull();
  });

  /* Der Sollwert aus dem Testlauf vom 2026-10-04 (#657): Grundsteuer als
     "Direktzuord." auf der ohne Karte uebernommenen Abrechnung 2024, ein Haus
     mit einer vermieteten Wohnung. */
  it('Grundsteuer: Direktzuordnung an die eine Wohnung, aus 2024, noch nicht geprueft', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [blatt(2024, [zeile(['grundsteuer'], null, 'Direktzuord.')], { geprueft: false })],
    }), 2025);
    expect(v.vorbelegung).toEqual({
      schluessel: 'direktzuordnung', einheitId: 'dg-rechts', herkunft: 'eigene_abrechnung', jahr: 2024,
      quelleBelegIds: ['blatt-2024'], nochNichtGeprueft: true,
    });
  });

  it('kennzeichnet, sobald eines der Quellblaetter ungeprueft ist', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [
        blatt(2025, [zeile(['grundsteuer'], 'einheiten')], { belegId: 'a' }),
        blatt(2025, [zeile(['grundsteuer'], 'einheiten')], { belegId: 'b', geprueft: false }),
      ],
    }), 2025);
    expect(v.vorbelegung?.quelleBelegIds).toEqual(['a', 'b']);
    expect(v.vorbelegung?.nochNichtGeprueft).toBe(true);
  });

  /* Der offene Punkt "Ungepruefte Blaetter im juengsten Jahr" aus ADR 0254:
     seit ADR 0280 zaehlen beide, und sind sie uneins, gibt es nichts. */
  it('ein gepruefftes und ein ungeprueftes Blatt desselben Jahres, uneins: nichts', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [
        blatt(2025, [zeile(['grundsteuer'], 'einheiten')], { belegId: 'a' }),
        blatt(2025, [zeile(['grundsteuer'], 'wohnflaeche')], { belegId: 'b', geprueft: false }),
      ],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('zeilen_uneins');
  });

  /* Festlegung vom 2026-10-02 nach der Durchsicht (B3): nur die juengste alte
     Abrechnung des Objekts zaehlt. Nennt sie die Kostenart nicht, kann das
     Absicht sein -- dann keine Vorbelegung, auch wenn eine aeltere sie nennt. */
  it('nennt die juengste die Kostenart nicht, belegt auch eine aeltere nichts vor', () => {
    const v = schluesselvorlage('entwaesserung', grundlage({
      blaetter: [
        blatt(2024, [zeile(['entwaesserung'], 'verbrauch')]),
        blatt(2025, [zeile(['grundsteuer'], 'einheiten')]),
      ],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('nicht_in_alter_abrechnung');
  });

  /* Umgeschrieben mit ADR 0280: die ungepruefte juengste belegt jetzt selbst
     vor. Was bleibt, ist der Kern des Falls: es wird nicht auf die aeltere,
     gepruefte ausgewichen. */
  it('ist die juengste ungeprueft, weicht die Vorbelegung nicht auf eine aeltere aus', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [
        blatt(2024, [zeile(['grundsteuer'], 'wohnflaeche')]),
        blatt(2025, [zeile(['grundsteuer'], 'einheiten')], { geprueft: false }),
      ],
    }), 2025);
    expect(v.vorbelegung?.schluessel).toBe('einheiten');
    expect(v.vorbelegung?.jahr).toBe(2025);
    expect(v.vorbelegung?.nochNichtGeprueft).toBe(true);
  });

  it('belegt nichts vor, wenn die Kostenart in keiner alten Abrechnung steht', () => {
    const v = schluesselvorlage('entwaesserung', grundlage({
      blaetter: [blatt(2025, [zeile(['niederschlagswasser'], 'einheiten')])],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('nicht_in_alter_abrechnung');
    // Der Katalog schlaegt laut Messdienst vor (ADR 0289), und das nur auf
    // einer Messdienstabrechnung mit Betraegen je Einheit.
    expect(v.katalogVorschlag).toBeNull();
  });

  it('Wasser und Abwasser: laut Messdienst nur auf der Messdienstabrechnung, nie nach Verbrauch (ADR 0289)', () => {
    // Bis zum 2026-10-05 bot der Katalog hier "nach Verbrauch" an, und die
    // Abrechnung brach ab, weil sich keine Mengen eintragen liessen (#671).
    const leer = grundlage({ blaetter: [] });
    for (const code of ['wasserversorgung', 'entwaesserung']) {
      expect(katalogVorschlag(code)).toBe('externe_abrechnung');
      expect(schluesselvorlage(code, leer, 2025, { belegId: 'versorger', messdienstMitBetraegen: false }).katalogVorschlag)
        .toBeNull();
      expect(schluesselvorlage(code, leer, 2025, { belegId: 'minol', messdienstMitBetraegen: true }).katalogVorschlag)
        .toBe('externe_abrechnung');
    }
  });

  it('belegt nichts vor, wenn die Zeilen des juengsten Jahres sich nicht einig sind', () => {
    const v = schluesselvorlage('wasserversorgung', grundlage({
      blaetter: [
        blatt(2025, [zeile(['wasserversorgung'], 'personen')], { belegId: 'a' }),
        blatt(2025, [zeile(['wasserversorgung'], 'verbrauch')], { belegId: 'b' }),
      ],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('zeilen_uneins');
  });

  it('belegt nichts vor, wenn die alte Zeile keinen Schluessel traegt', () => {
    const v = schluesselvorlage('aufzug', grundlage({
      blaetter: [blatt(2025, [zeile(['aufzug'], null, 'nach Lage')])],
    }), 2025);
    expect(v.ohneVorbelegung).toBe('ohne_schluessel');
  });

  it('gilt fuer jede Kostenart einer Sammelzeile', () => {
    const g = grundlage({ blaetter: [blatt(2025, [zeile(['entwaesserung', 'wasserversorgung'], 'personen')])] });
    expect(schluesselvorlagen(['wasserversorgung', 'entwaesserung', 'wasserversorgung'], g, 2025)
      .map((v) => [v.kostenartCode, v.vorbelegung?.schluessel]))
      .toEqual([['wasserversorgung', 'personen'], ['entwaesserung', 'personen']]);
  });
});

describe('Die Direktzuordnung braucht genau eine vermietete Einheit', () => {
  // Bis zum 2026-10-05 am Kaltwasser gezeigt. Seit ADR 0280, Punkt 6 (Lasse,
  // 2026-10-05) heisst "Direktzuord." beim Kaltwasser "laut Messdienst"; die
  // Regel selbst gilt unveraendert, gezeigt an der Grundsteuer.
  it('liest "Direktzuord." bei leerem Schluessel und nimmt die eine Einheit', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [blatt(2025, [zeile(['grundsteuer'], null, 'Direktzuord.')])],
    }), 2025);
    expect(v.vorbelegung?.schluessel).toBe('direktzuordnung');
    expect(v.vorbelegung?.einheitId).toBe('dg-rechts');
  });

  it('belegt beim Kaltwasser aus "Direktzuord." nichts vor: laut Messdienst (ADR 0280, Punkt 6)', () => {
    const v = schluesselvorlage('wasserversorgung', grundlage({
      blaetter: [blatt(2025, [zeile(['wasserversorgung'], null, 'Direktzuord.')])],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('externe_ohne_messdienst');
  });

  it('belegt bei zwei vermieteten Einheiten nichts vor', () => {
    const v = schluesselvorlage('wasserversorgung', grundlage({
      vermieteteEinheiten: ['eg', 'og'],
      blaetter: [blatt(2025, [zeile(['wasserversorgung'], 'direktzuordnung')])],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.ohneVorbelegung).toBe('direktzuordnung_ohne_einheit');
  });

  it('erkennt nur die Direktzuordnung, nichts Aehnliches', () => {
    expect(nenntDirektzuordnung('Direktzuord.')).toBe(true);
    expect(nenntDirektzuordnung('direkt zugeordnet')).toBe(true);
    expect(nenntDirektzuordnung('Direktzuordnung')).toBe(true);
    expect(nenntDirektzuordnung('Direktkosten Aufzug')).toBe(false);
    expect(nenntDirektzuordnung('Nutzeinheiten')).toBe(false);
    expect(nenntDirektzuordnung(null)).toBe(false);
  });
});

/* Festlegung vom 2026-10-02 (ADR 0254, 2a): Heizung und Warmwasser bekommen
   aus der alten Abrechnung keine Direktzuordnung. Im Testlauf stand dort
   "Heizungskosten: Direktzuord." -- gemeint war: vom Messdienst abgerechnet. */
describe('Heizung und Warmwasser', () => {
  const alt = grundlage({
    blaetter: [blatt(2025, [
      zeile(['heizung'], null, 'Direktzuord.'),
      zeile(['warmwasser'], 'direktzuordnung'),
    ])],
  });

  it('bekommen aus der alten Abrechnung keine Vorbelegung', () => {
    for (const code of ['heizung', 'warmwasser', 'heizung_warmwasser_verbunden']) {
      const v = schluesselvorlage(code, alt, 2025);
      expect(v.vorbelegung).toBeNull();
      expect(v.ohneVorbelegung).toBe('heizkosten_ohne_messdienst');
      // B1: ohne Messdienst auch kein Angebot `externe_abrechnung`; es
      // verteilte ohne Betraege je Einheit nichts.
      expect(v.katalogVorschlag).toBeNull();
    }
  });

  it('auf einer Messdienstabrechnung mit Betraegen je Einheit: externe Abrechnung, vom Messdienst', () => {
    const v = schluesselvorlage('heizung', alt, 2025, { belegId: 'techem', messdienstMitBetraegen: true });
    expect(v.vorbelegung).toEqual({
      schluessel: 'externe_abrechnung', einheitId: null, herkunft: 'messdienst', jahr: null, quelleBelegIds: ['techem'],
      nochNichtGeprueft: false,
    });
    // Vom Messdienst abgerechnet ist der Schluessel bekannt: kein Angebot
    // daneben (ADR 0368, Punkt 3). Bis zum 2026-10-15 stand hier
    // 'externe_abrechnung' -- eine neue Entscheidung, keine Testanpassung.
    expect(v.katalogVorschlag).toBeNull();
    // Keine Durchsicht noetig: die Betraege bestaetigt der Vermieter am Blatt.
    expect(herkunftDesSchluessels({ schluessel: 'externe_abrechnung', einheitId: null }, v)).toBe('vermieter');
  });

  it('auf einem anderen Beleg: keine Vorbelegung; andere Kostenarten bleiben unberuehrt', () => {
    expect(schluesselvorlage('warmwasser', alt, 2025, { belegId: 'x', messdienstMitBetraegen: false }).vorbelegung).toBeNull();
    const g = grundlage({ blaetter: [blatt(2025, [zeile(['grundsteuer'], 'einheiten')])] });
    expect(schluesselvorlage('grundsteuer', g, 2025, { belegId: 'techem', messdienstMitBetraegen: true })
      .vorbelegung?.herkunft).toBe('eigene_abrechnung');
  });

  it('erkennt die Messdienstabrechnung mit Betraegen je Einheit an Art und Lesung', () => {
    expect(messdienstMitBetraegen('messdienstabrechnung', { form: 'messdienstabrechnung', einheiten: 1 })).toBe(true);
    expect(messdienstMitBetraegen('messdienstabrechnung', { form: 'messdienstabrechnung', einheiten: 0 })).toBe(false);
    expect(messdienstMitBetraegen('messdienstabrechnung', null)).toBe(false);
    expect(messdienstMitBetraegen('rechnung', { form: 'messdienstabrechnung', einheiten: 3 })).toBe(false);
  });
});

describe('Die bestaetigte Praxis geht vor', () => {
  it('belegt aus der Praxis vor, auch wenn die alte Abrechnung anders sagt', () => {
    const v = schluesselvorlage('muellbeseitigung', grundlage({
      blaetter: [blatt(2025, [zeile(['muellbeseitigung'], 'einheiten')])],
      praxis: [{ kostenartCode: 'muellbeseitigung', schluessel: 'personen', giltAbJahr: 2024, quelleBelegId: 'q' }],
    }), 2025);
    expect(v.vorbelegung).toMatchObject({ schluessel: 'personen', herkunft: 'praxis', jahr: 2024, quelleBelegIds: ['q'] });
  });

  it('nimmt die Praxis bis zum Stichjahr, nicht danach', () => {
    const v = schluesselvorlage('muellbeseitigung', grundlage({
      blaetter: [blatt(2025, [zeile(['muellbeseitigung'], 'einheiten')])],
      praxis: [{ kostenartCode: 'muellbeseitigung', schluessel: 'personen', giltAbJahr: 2026, quelleBelegId: null }],
    }), 2025);
    expect(v.vorbelegung?.herkunft).toBe('eigene_abrechnung');
  });
});

describe('Der Katalog belegt nie vor', () => {
  it('liefert nur das Angebot', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({}), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.katalogVorschlag).toBe('wohnflaeche');
    expect(katalogVorschlag('gibt-es-nicht')).toBeNull();
  });
});

/* ADR 0368, Punkt 3: der Katalog bietet nur an, wo fuer die Kostenart kein
   Schluessel bekannt ist, keine Rueckfrage steht und er nicht "nicht
   umlagefaehig" sagt. Im Lauf vom 2026-10-12 stand bei 11 von 18
   Kostenzeilen ein Angebot neben einer richtigen Vorbelegung. */
describe('Das Angebot des Katalogs nur ohne bekannten Schluessel (ADR 0368)', () => {
  it('neben einer Vorbelegung aus der alten Abrechnung kein Angebot', () => {
    const v = schluesselvorlage('muellbeseitigung', grundlage({
      blaetter: [blatt(2025, [zeile(['muellbeseitigung'], 'personen')])],
    }), 2025);
    expect(v.vorbelegung?.schluessel).toBe('personen');
    expect(v.katalogVorschlag).toBeNull();
  });

  it('neben einer Vorbelegung aus der Praxis kein Angebot', () => {
    const v = schluesselvorlage('muellbeseitigung', grundlage({
      praxis: [{ kostenartCode: 'muellbeseitigung', schluessel: 'einheiten', giltAbJahr: 2024, quelleBelegId: null }],
    }), 2025);
    expect(v.vorbelegung?.herkunft).toBe('praxis');
    expect(v.katalogVorschlag).toBeNull();
  });

  it('eine bestaetigte Praxis ohne eindeutige Wohnung belegt nichts vor und bietet trotzdem nichts an', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      vermieteteEinheiten: ['eg', 'og'],
      praxis: [{ kostenartCode: 'grundsteuer', schluessel: 'direktzuordnung', giltAbJahr: 2024, quelleBelegId: null }],
    }), 2025);
    expect(v.vorbelegung).toBeNull();
    expect(v.katalogVorschlag).toBeNull();
  });

  it('bei einer Kostenart mit Rueckfrage kein Angebot', () => {
    for (const code of ['heizung_wartung', 'abrechnungsdienst', 'gemeinschaftsantenne']) {
      expect(katalogVorschlag(code), code).not.toBeNull();
      expect(schluesselvorlage(code, grundlage({}), 2025).katalogVorschlag, code).toBeNull();
    }
  });

  it('bei "nicht umlagefaehig" im Katalog kein Angebot', () => {
    expect(katalogVorschlag('verwalterverguetung')).toBe('nicht_umlagefaehig');
    expect(schluesselvorlage('verwalterverguetung', grundlage({}), 2025).katalogVorschlag).toBeNull();
  });

  it('ohne bekannten Schluessel bleibt das Angebot, auch wenn die alte Abrechnung die Kostenart nicht nennt', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [blatt(2025, [zeile(['muellbeseitigung'], 'personen')])],
    }), 2025);
    expect(v.ohneVorbelegung).toBe('nicht_in_alter_abrechnung');
    expect(v.katalogVorschlag).toBe('wohnflaeche');
  });

  /* Lasse, 2026-10-15, Frage 35: nennt die juengste alte Abrechnung die
     Kostenart mit einem Schluessel, aber nicht eindeutig, hat das Haus eine
     Gewohnheit, nur keine eindeutige. "Nach Wohnflaeche" waere geraten. */
  it('Zeilen der alten Abrechnung uneins: kein Angebot', () => {
    const v = schluesselvorlage('muellbeseitigung', grundlage({
      blaetter: [
        blatt(2025, [zeile(['muellbeseitigung'], 'personen')], { belegId: 'a' }),
        blatt(2025, [zeile(['muellbeseitigung'], 'einheiten')], { belegId: 'b' }),
      ],
    }), 2025);
    expect(v.ohneVorbelegung).toBe('zeilen_uneins');
    expect(katalogVorschlag('muellbeseitigung')).toBe('wohnflaeche');
    expect(v.katalogVorschlag).toBeNull();
  });

  it('Direktzuordnung ohne eindeutige Wohnung: kein Angebot', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      vermieteteEinheiten: ['eg', 'og'],
      blaetter: [blatt(2025, [zeile(['grundsteuer'], 'direktzuordnung')])],
    }), 2025);
    expect(v.ohneVorbelegung).toBe('direktzuordnung_ohne_einheit');
    expect(v.katalogVorschlag).toBeNull();
  });

  it('"Direktzuord." heisst laut Messdienst: nur das wird angeboten, und nur auf dem Messdienst', () => {
    const g = grundlage({ blaetter: [blatt(2025, [zeile(['wasserversorgung'], null, 'Direktzuord.')])] });
    const ohne = schluesselvorlage('wasserversorgung', g, 2025, { belegId: 'versorger', messdienstMitBetraegen: false });
    expect(ohne.ohneVorbelegung).toBe('externe_ohne_messdienst');
    expect(ohne.katalogVorschlag).toBeNull();
    const mit = schluesselvorlage('wasserversorgung', g, 2025, { belegId: 'minol', messdienstMitBetraegen: true });
    expect(mit.ohneVorbelegung).toBe('externe_ohne_messdienst');
    expect(mit.katalogVorschlag).toBe('externe_abrechnung');
  });

  it('die Kostenart steht in der alten Abrechnung ohne jeden Schluessel: das Angebot bleibt', () => {
    const v = schluesselvorlage('grundsteuer', grundlage({
      blaetter: [blatt(2025, [zeile(['grundsteuer'], null, null)])],
    }), 2025);
    expect(v.ohneVorbelegung).toBe('ohne_schluessel');
    expect(v.katalogVorschlag).toBe('wohnflaeche');
  });

  it('die Vorlage im Vertrag traegt dasselbe: null neben einer Vorbelegung', () => {
    const v = alsVertragsvorlage(schluesselvorlage('muellbeseitigung', grundlage({
      blaetter: [blatt(2025, [zeile(['muellbeseitigung'], 'personen')])],
    }), 2025));
    expect(v.katalog_vorschlag).toBeNull();
    expect(v.vorbelegung?.schluessel).toBe('personen');
  });
});

describe('Welche Kostenart an einer alten Zeile zaehlt', () => {
  const roh = (teil: Partial<Vorlagenrohdaten>): Vorlagenrohdaten => ({
    abrechnungen: [{ id: 'k', beleg_id: 'b', objekt_id: 'o', zeitraum_bis: '2025-12-31' }],
    positionen: [],
    zuordnungen: [],
    belege: [{ id: 'b', vom_nutzer_geprueft: true }],
    praxis: [],
    einheiten: [{ id: 'e', objekt_id: 'o', wird_vermietet: true }, { id: 'f', objekt_id: 'o', wird_vermietet: false }],
    kostenarten: [{ id: 'id-grundsteuer', code: 'grundsteuer' }, { id: 'id-garten', code: 'gartenpflege' }],
    ...teil,
  });

  it('die Zuordnung je Zeile, ersatzweise kostenart_id', () => {
    const g = vorlagengrundlagenAus(roh({
      positionen: [
        { id: 'p1', eigene_abrechnung_id: 'k', kostenart_id: null, schluessel: 'einheiten', schluessel_text: null },
        { id: 'p2', eigene_abrechnung_id: 'k', kostenart_id: 'id-garten', schluessel: 'einheiten', schluessel_text: null },
      ],
      zuordnungen: [{ eigene_abrechnung_position_id: 'p1', kostenart_id: 'id-grundsteuer' }],
    }), ['o']).get('o')!;
    expect(g.blaetter[0].zeilen.map((z) => z.kostenartCodes)).toEqual([['grundsteuer'], ['gartenpflege']]);
    expect(g.vermieteteEinheiten).toEqual(['e']);
    expect(g.blaetter[0].jahr).toBe(2025);
  });

  /* Der Fall aus dem Testlauf: "Außenanlagen" traegt nur Kandidaten. Die
     Rohform kennt die Spalten gar nicht, und das ist die Regel: ein
     Vorschlag des Lesens ist keine bestaetigte Zuordnung. */
  it('nie der Vorschlag des Lesens: eine Zeile ohne Zuordnung belegt nichts vor', () => {
    const g = vorlagengrundlagenAus(roh({
      positionen: [{ id: 'p', eigene_abrechnung_id: 'k', kostenart_id: null, schluessel: 'einheiten', schluessel_text: 'Nutzeinheiten' }],
    }), ['o']).get('o')!;
    expect(g.blaetter[0].zeilen[0].kostenartCodes).toEqual([]);
    expect(schluesselvorlage('gartenpflege', g, 2025).vorbelegung).toBeNull();
  });

  it('ein Blatt ohne gelesenen Zustand gilt als ungeprueft', () => {
    const g = vorlagengrundlagenAus(roh({ belege: [] }), ['o']).get('o')!;
    expect(g.blaetter[0].geprueft).toBe(false);
  });
});

describe('Die Herkunft beim Bestaetigen', () => {
  const g = grundlage({
    blaetter: [blatt(2025, [
      zeile(['grundsteuer'], 'einheiten'),
      // Bis zum 2026-10-05 Kaltwasser; seit ADR 0280, Punkt 6 dort "laut
      // Messdienst". Die Regel der Herkunft, gezeigt an der Gebaeudereinigung.
      zeile(['gebaeudereinigung'], null, 'Direktzuord.'),
    ])],
    praxis: [{ kostenartCode: 'muellbeseitigung', schluessel: 'personen', giltAbJahr: 2024, quelleBelegId: null }],
  });

  it('derselbe Schluessel wie die alte Abrechnung: von dort, durchzusehen', () => {
    expect(herkunftDesSchluessels({ schluessel: 'einheiten', einheitId: null },
      schluesselvorlage('grundsteuer', g, 2025))).toBe('eigene_abrechnung');
  });
  it('ein anderer Schluessel: vom Vermieter', () => {
    expect(herkunftDesSchluessels({ schluessel: 'wohnflaeche', einheitId: null },
      schluesselvorlage('grundsteuer', g, 2025))).toBe('vermieter');
  });
  it('Direktzuordnung an eine andere Einheit: vom Vermieter', () => {
    const v = schluesselvorlage('gebaeudereinigung', g, 2025);
    expect(herkunftDesSchluessels({ schluessel: 'direktzuordnung', einheitId: 'dg-rechts' }, v)).toBe('eigene_abrechnung');
    expect(herkunftDesSchluessels({ schluessel: 'direktzuordnung', einheitId: 'andere' }, v)).toBe('vermieter');
  });
  it('aus der bestaetigten Praxis: vom Vermieter, ohne Durchsicht', () => {
    expect(herkunftDesSchluessels({ schluessel: 'personen', einheitId: null },
      schluesselvorlage('muellbeseitigung', g, 2025))).toBe('vermieter');
  });
  it('ohne Schluessel: keine Herkunft', () => {
    expect(herkunftDesSchluessels({ schluessel: null, einheitId: null },
      schluesselvorlage('grundsteuer', g, 2025))).toBeNull();
  });
});

describe('Was die Abrechnung an den Schluesseln anhaelt', () => {
  /* Bis zum 2026-10-15 hielt auch ein Schluessel aus der alten Abrechnung an,
     bis er durchgesehen war (ADR 0254, Punkt 4). Seit ADR 0368, Punkt 4,
     zaehlt eine Zeile mit Schluessel mit diesem Schluessel, gleich woher er
     stammt: eine neue Entscheidung, keine Testanpassung. */
  it('nur ohne Schluessel, auch ein Schluessel aus der alten Abrechnung ohne Durchsicht haelt nicht an', () => {
    const offen = offeneSchluessel([
      { id: 'ohne', schluessel: null },
      { id: 'alt', schluessel: 'einheiten' },
      { id: 'gewaehlt', schluessel: 'personen' },
    ]);
    expect(offen.ohneSchluessel.map((z) => z.id)).toEqual(['ohne']);
    expect(Object.keys(offen)).toEqual(['ohneSchluessel']);
  });
});

describe('Das Bestaetigen einer Rechnung verlangt keinen Schluessel mehr', () => {
  const eingang = (p: Partial<BestaetigungEingang['positionen'][number]>): BestaetigungEingang => ({
    lieferant: 'Stadt', rechnungsdatum: '2025-01-15', bruttobetrag_cent: 11_851,
    positionen: [{
      kostenart_code: 'grundsteuer', betrag_cent: 11_851,
      leistungszeitraum_von: '2025-01-01', leistungszeitraum_bis: '2025-12-31', ...p,
    }],
  });

  it('eine Position ohne Schluessel ist gueltig, fehlend wie null', () => {
    expect(maengel(eingang({}))).toEqual([]);
    expect(maengel(eingang({ umlageschluessel: null }))).toEqual([]);
  });
  it('ohne Schluessel keine Wohnung und keine Betraege je Wohnung', () => {
    expect(maengel(eingang({ umlageschluessel: null, einheit_id: 'e' })).join(' ')).toContain('nur bei einer Direktzuordnung');
    expect(maengel(eingang({ betraege_je_einheit: [{ einheit_id: 'e', betrag_cent: 11_851 }] })).join(' '))
      .toContain('nur bei externer Abrechnung');
  });
  it('ein leerer Schluessel ist keiner, kein Mangel (Durchsicht B5)', () => {
    expect(maengel(eingang({ umlageschluessel: '' as never }))).toEqual([]);
  });
  it('ein Wert, der kein Schluessel ist, bleibt ein Mangel', () => {
    expect(maengel(eingang({ umlageschluessel: 'nach_gefuehl' as never })).join(' ')).toContain('kein bekannter Verteilerschlüssel');
  });
});

describe('Die Durchsicht und die einzelne Zeile', () => {
  it('verlangt die Kennungen der gesehenen Zeilen', () => {
    expect(durchsichtmaengel({ position_ids: ['3f1c2b6e-0d4a-4c1e-9b7a-2e5f6a7b8c9d'] })).toEqual([]);
    // Keine Kennung: 422 statt eines Datenbankfehlers (Durchsicht B6).
    expect(durchsichtmaengel({ position_ids: ['a'] }).length).toBe(1);
    expect(durchsichtmaengel({ position_ids: [] }).length).toBe(1);
    expect(durchsichtmaengel({} as never).length).toBe(1);
    expect(durchsichtmaengel({ position_ids: [''] }).length).toBe(1);
  });
  it('eine Einheit nur bei einer Direktzuordnung', () => {
    expect(positionsmaengel({ umlageschluessel: 'direktzuordnung', einheit_id: 'e' })).toEqual([]);
    expect(positionsmaengel({ umlageschluessel: 'personen', einheit_id: 'e' }).join(' ')).toContain('nur bei einer Direktzuordnung');
    expect(positionsmaengel({ umlageschluessel: 'direktzuordnung', einheit_id: '' }).join(' ')).toContain('keine Kennung');
  });
});

/* Zweite Durchsicht, N1: der Riegel der Durchsicht ordnet nach derselben
   Regel zu wie die Abrechnung. Hier die Regel selbst, fuer beide Prinzipien. */
describe('Welche Zeile in welchen Abrechnungszeitraum gehoert', () => {
  const z2025 = { von: '2025-01-01', bis: '2025-12-31' };
  const ueberDenWechsel = [{ leistungszeitraum_von: '2025-11-01', leistungszeitraum_bis: '2026-02-28' }];
  const beleg = (teil: Partial<Parameters<typeof belegImAbrechnungszeitraum>[1]>) => ({
    zahlungsdatum: null, bezahlt_im_jahr: null, rechnungsdatum: '2025-12-15', geltende_art: 'rechnung', ...teil,
  });

  it('beim Abflussprinzip nach dem Jahr der Zahlung: 2026 bezahlt gehoert nicht nach 2025', () => {
    expect(belegImAbrechnungszeitraum('abfluss', beleg({ bezahlt_im_jahr: 2026 }), ueberDenWechsel, z2025)).toBe(false);
    expect(belegImAbrechnungszeitraum('abfluss', beleg({ zahlungsdatum: '2026-01-10' }), ueberDenWechsel, z2025)).toBe(false);
    expect(belegImAbrechnungszeitraum('abfluss', beleg({ zahlungsdatum: '2025-12-20' }), ueberDenWechsel, z2025)).toBe(true);
  });

  it('beim Abflussprinzip ohne jede Angabe: nicht zugeordnet (haelt seine Abrechnung ohnehin an)', () => {
    expect(belegImAbrechnungszeitraum('abfluss', beleg({ rechnungsdatum: null }), ueberDenWechsel, z2025)).toBe(false);
  });

  it('beim Leistungsprinzip nach dem Leistungszeitraum: beruehrt er das Jahr, gehoert er hinein', () => {
    expect(belegImAbrechnungszeitraum('leistung', beleg({ bezahlt_im_jahr: 2026 }), ueberDenWechsel, z2025)).toBe(true);
    expect(belegImAbrechnungszeitraum('leistung', beleg({}),
      [{ leistungszeitraum_von: '2026-01-01', leistungszeitraum_bis: '2026-03-31' }], z2025)).toBe(false);
  });
});

describe('Die Freigabe haelt an den Schluesselhindernissen an', () => {
  /* Die Durchsicht ist mit ADR 0368 entfallen: `schluessel_nicht_durchgesehen`
     entsteht nicht mehr und sperrt die Freigabe auch nicht, falls ein alter
     Befund es noch traegt. Bis zum 2026-10-15 waren es drei Arten. */
  it('filtert genau die beiden Arten heraus, andere bleiben aussen vor', () => {
    const gruende = [
      { art: 'kein_schluessel', position: 'p', beleg: 'b', lieferant: null, kostenart_code: 'grundsteuer' },
      { art: 'schluessel_nicht_durchgesehen', positionen: ['q'] },
      { art: 'externe_ohne_betraege', position: 'r', beleg: 'b', lieferant: null, kostenart_code: 'heizung' },
      { art: 'beleg_ungeprueft', beleg: 'x', lieferant: null },
    ] as const;
    const befund = { ok: false, code: 'nicht_rechenbar', meldung: '', gruende: [...gruende] } as never;
    expect(schluesselhindernisse(befund).map((g) => g.art))
      .toEqual(['kein_schluessel', 'externe_ohne_betraege']);
    expect(schluesselhindernisse({ ok: true } as never)).toEqual([]);
  });
});

describe('Die Finanzen lesen den Schluessel', () => {
  it('ohne Schluessel noch nicht verteilt, sonst nach dem Schluessel', () => {
    expect(umlagefaehigkeitFuerFinanzen(null)).toBeNull();
    expect(umlagefaehigkeitFuerFinanzen('nicht_umlagefaehig')).toBe(false);
    expect(umlagefaehigkeitFuerFinanzen('einheiten')).toBe(true);
  });
});
