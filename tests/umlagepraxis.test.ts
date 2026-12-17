// Was vorbelegt wird, und wo ein Haken faellig ist.
//
// Die Liste der Auffaelligkeiten ist die eigentliche Entscheidung aus ADR 0097:
// sie bestimmt, wie oft der Vermieter hinsieht. Deshalb pruefen diese Faelle
// beide Richtungen — dass eine Auffaelligkeit anschlaegt, und dass die uebrigen
// Lagen **keine** ausloesen.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KATALOG } from '../lib/katalog.ts';
import type { Praxiszeile } from '../lib/beleg/praxis.ts';
import {
  geltendeFuer,
  vorlagen,
  MIT_VERBRAUCHSANTEIL,
  type GeltendePraxis,
} from '../lib/umlagepraxis.ts';

function zeile(ueber: Partial<Praxiszeile> = {}): Praxiszeile {
  return {
    kostenartText: 'Müllbeseitigung',
    kostenartCode: 'muellbeseitigung',
    schluessel: 'wohnflaeche',
    grundanteilHundertstel: null,
    schluesselText: 'nach Wohnfläche',
    gesamtCent: 60_000,
    aufBlaettern: 6,
    vonBlaettern: 6,
    quelleBelegIds: ['blatt-1', 'blatt-2', 'blatt-3', 'blatt-4', 'blatt-5', 'blatt-6'],
    betraegeVollstaendig: true,
    einigkeit: { art: 'einig' },
    ...ueber,
  };
}

const bisherWohnflaeche: GeltendePraxis[] = [
  { kostenartCode: 'muellbeseitigung', schluessel: 'wohnflaeche', giltAbJahr: 2023 },
];

function eine(zeilen: Praxiszeile[], bisher = bisherWohnflaeche, beanstandet: {
  kostenartCode: string; regel: string;
}[] = []) {
  return vorlagen({ jahr: 2024, zeilen, bisher, beanstandet })[0];
}

const arten = (v: ReturnType<typeof eine>) => v.auffaelligkeiten.map((a) => a.art);

describe('Die unauffaellige Zeile', () => {
  const v = eine([zeile()]);

  it('wird vorbelegt', () => {
    expect(v.schluessel).toBe('wohnflaeche');
    expect(v.herkunft).toBe('eigene_abrechnung');
  });

  it('verlangt keinen Haken', () => {
    expect(v.auffaelligkeiten).toEqual([]);
    expect(v.hakenFaellig).toBe(false);
  });
});

describe('Die Abweichung vom Katalog', () => {
  // Gemessen: der Katalog stellt muellbeseitigung auf Wohnflaeche, obwohl die
  // Umlage nach Personen mindestens ebenso verbreitet ist. Loeste das einen
  // Haken aus, waere bei korrekter Praxis in etwa der Haelfte der Kostenarten
  // einer faellig — und ein Haken, der so oft faellig ist, wird geklickt und
  // nicht gelesen.
  const v = eine(
    [zeile({ schluessel: 'personen', schluesselText: 'nach Personen' })],
    [{ kostenartCode: 'muellbeseitigung', schluessel: 'personen', giltAbJahr: 2023 }],
  );

  it('loest keinen Haken aus', () => {
    expect(v.auffaelligkeiten).toEqual([]);
    expect(v.hakenFaellig).toBe(false);
  });

  it('zeigt den Katalogwert trotzdem als Hinweis', () => {
    expect(v.katalogHinweis).toBe('wohnflaeche');
    expect(v.schluessel).toBe('personen');
  });
});

describe('Der Schluesselwechsel', () => {
  const v = eine([zeile({ schluessel: 'personen', schluesselText: 'nach Personen' })]);

  it('faellt auf und nennt, was bisher galt', () => {
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'schluessel_gewechselt',
      bisher: 'wohnflaeche',
      bisherAbJahr: 2023,
      kostenartCode: 'muellbeseitigung',
    });
    expect(v.hakenFaellig).toBe(true);
  });

  it('belegt den neuen Wert trotzdem vor', () => {
    // Der Haken ist die Frage nach dem Warum, nicht eine Sperre.
    expect(v.schluessel).toBe('personen');
  });
});

describe('Die neue Kostenart', () => {
  const v = eine([zeile({ kostenartText: 'Gartenpflege', kostenartCode: 'gartenpflege' })]);

  it('verlangt einmal hinsehen', () => {
    expect(arten(v)).toEqual(['neue_kostenart']);
    expect(v.hakenFaellig).toBe(true);
  });

  it('verlangt es im Jahr darauf nicht mehr', () => {
    const danach = eine(
      [zeile({ kostenartText: 'Gartenpflege', kostenartCode: 'gartenpflege' })],
      [
        ...bisherWohnflaeche,
        { kostenartCode: 'gartenpflege', schluessel: 'wohnflaeche', giltAbJahr: 2024 },
      ],
    );
    expect(danach.auffaelligkeiten).toEqual([]);
    expect(danach.hakenFaellig).toBe(false);
  });

  it('meldet nicht zugleich einen Wechsel', () => {
    // Was es bisher nicht gab, kann nicht gewechselt haben.
    expect(arten(v)).not.toContain('schluessel_gewechselt');
  });
});

describe('Was die Vorbelegung sperrt', () => {
  it('kein Mehrheitswert', () => {
    const v = eine([zeile({
      einigkeit: { art: 'ohne_mehrheit', werte: ['nach Personen', 'nach Wohnfläche'] },
    })]);
    expect(v.schluessel).toBeNull();
    expect(v.herkunft).toBeNull();
    expect(arten(v)).toContain('ohne_mehrheit');
  });

  it('keine zugeordnete Kostenart', () => {
    const v = eine([zeile({ kostenartCode: null })]);
    expect(v.schluessel).toBeNull();
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'keine_zuordnung', kostenart: true, schluessel: false,
    });
  });

  it('kein gedeuteter Schluessel', () => {
    const v = eine([zeile({ schluessel: null })]);
    expect(v.schluessel).toBeNull();
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'keine_zuordnung', kostenart: false, schluessel: true,
    });
  });

  it('und wo nichts vorbelegt ist, ist auch kein Haken faellig', () => {
    // Der Vermieter muss dort ohnehin waehlen. Ein Haken daneben waere eine
    // zweite Handlung fuer dieselbe Entscheidung.
    const v = eine([zeile({ schluessel: null })]);
    expect(v.hakenFaellig).toBe(false);
  });
});

describe('Uneinige Blaetter', () => {
  const v = eine([zeile({
    einigkeit: { art: 'mehrheit', abweichendeBlaetter: ['blatt-4'] },
  })]);

  it('belegen den Mehrheitswert vor und verlangen einen Haken', () => {
    expect(v.schluessel).toBe('wohnflaeche');
    expect(v.hakenFaellig).toBe(true);
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'blaetter_uneins', abweichendeBlaetter: ['blatt-4'], von: 6,
    });
  });
});

describe('Der geteilte Schluessel', () => {
  it('ist bei Heizung unauffaellig, weil er dort ein Zuhause hat', () => {
    // objekt.verbrauchsanteil_heizung, mit Bedingung auf 0,50 bis 0,70.
    const v = eine(
      [zeile({
        kostenartText: 'Heizung', kostenartCode: 'heizung',
        schluessel: 'externe_abrechnung', grundanteilHundertstel: 3_000,
      })],
      [{ kostenartCode: 'heizung', schluessel: 'externe_abrechnung', giltAbJahr: 2023 }],
    );
    expect(arten(v)).not.toContain('geteilter_schluessel_ohne_darstellung');
    expect(v.hakenFaellig).toBe(false);
  });

  it('faellt bei jeder anderen Kostenart auf', () => {
    // Ihn auf einen einzelnen Enumwert abzuflachen waere ein stiller
    // Rechenfehler in Hoehe des Grundanteils. ADR 0101, offen.
    const v = eine(
      [zeile({
        kostenartText: 'Hausmeister', kostenartCode: 'hauswart',
        grundanteilHundertstel: 3_000,
      })],
      [{ kostenartCode: 'hauswart', schluessel: 'wohnflaeche', giltAbJahr: 2023 }],
    );
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'geteilter_schluessel_ohne_darstellung', grundanteilHundertstel: 3_000,
    });
    expect(v.hakenFaellig).toBe(true);
  });
});

describe('Externe Abrechnung ohne die Betraege', () => {
  // Die Frage des Nutzers am 2026-09-14: was, wenn der Messdienstleister nicht
  // schon vorverteilt hat?
  //
  // Der Schluessel `externe_abrechnung` heisst "der Messdienst hat bereits
  // verteilt, hier wird nichts nachgerechnet" (ADR 0020). Fehlen die Betraege
  // je Wohnung, weist `bestaetigen.ts` den Beleg ab, und `verteileNachSchluessel`
  // wirft. Es bricht also nichts still — aber wer den Schluessel trotzdem
  // vorbelegte, schuefe den Hinderungsgrund selbst.

  const extern = (ueber = {}) => zeile({
    kostenartText: 'Heizung', kostenartCode: 'heizung',
    schluessel: 'externe_abrechnung', schluesselText: 'externe Abrechnung',
    ...ueber,
  });
  const bisherExtern = [
    { kostenartCode: 'heizung', schluessel: 'externe_abrechnung' as const, giltAbJahr: 2023 },
  ];

  it('belegt nichts vor und sagt warum', () => {
    const v = eine([extern({ betraegeVollstaendig: false, aufBlaettern: 4 })], bisherExtern);
    expect(v.schluessel).toBeNull();
    expect(v.herkunft).toBeNull();
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'externe_abrechnung_ohne_betraege', aufBlaettern: 4, vonBlaettern: 6,
    });
  });

  it('belegt vor, sobald jede Wohnung ihren Betrag hat', () => {
    const v = eine([extern({ betraegeVollstaendig: true })], bisherExtern);
    expect(v.schluessel).toBe('externe_abrechnung');
    expect(arten(v)).not.toContain('externe_abrechnung_ohne_betraege');
  });

  it('trifft nur diesen einen Schluessel', () => {
    // Bei jedem anderen verteilt die Software selbst; dort fehlt nichts.
    const v = eine([zeile({ betraegeVollstaendig: false })]);
    expect(arten(v)).not.toContain('externe_abrechnung_ohne_betraege');
    expect(v.schluessel).toBe('wohnflaeche');
  });
});

describe('Die Beanstandung', () => {
  it('macht einen Haken faellig', () => {
    const v = eine([zeile()], bisherWohnflaeche, [
      { kostenartCode: 'muellbeseitigung', regel: 'nicht_umlagefaehig_verteilt' },
    ]);
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'beanstandet', regel: 'nicht_umlagefaehig_verteilt', kostenartCode: 'muellbeseitigung',
    });
    expect(v.hakenFaellig).toBe(true);
  });

  it('erreicht die Liste nur, wenn sie scharf ist', () => {
    // Eine Regel mit ungepruefter Grundlage kommt hier gar nicht erst an; das
    // entscheidet beanstande() in lib/umlagepruefung.ts (ADR 0100). Diese Datei
    // nimmt die Liste, wie sie ist.
    const v = eine([zeile()], bisherWohnflaeche, []);
    expect(arten(v)).not.toContain('beanstandet');
  });
});

describe('Welche Praxis gilt', () => {
  const alle: GeltendePraxis[] = [
    { kostenartCode: 'muellbeseitigung', schluessel: 'wohnflaeche', giltAbJahr: 2022 },
    { kostenartCode: 'muellbeseitigung', schluessel: 'personen', giltAbJahr: 2024 },
    { kostenartCode: 'gartenpflege', schluessel: 'wohnflaeche', giltAbJahr: 2023 },
  ];

  it('nimmt je Kostenart die juengste Zeile bis zum Stichjahr', () => {
    const gilt = geltendeFuer(2024, alle);
    expect(gilt.find((g) => g.kostenartCode === 'muellbeseitigung')!.schluessel)
      .toBe('personen');
  });

  it('uebergeht eine Zeile, die erst spaeter gilt', () => {
    // Das ist der Zweck von gilt_ab_jahr: die Vorjahreszeile bleibt stehen, und
    // damit bleibt der Wechsel feststellbar.
    const gilt = geltendeFuer(2023, alle);
    expect(gilt.find((g) => g.kostenartCode === 'muellbeseitigung')!.schluessel)
      .toBe('wohnflaeche');
  });

  it('gibt nichts zurueck, wo es nichts gab', () => {
    expect(geltendeFuer(2021, alle)).toEqual([]);
  });
});

describe('Die Listen stimmen mit ihren anderen Orten ueberein', () => {
  it('kennt nur Kostenarten, die es im Katalog gibt', () => {
    // Ein umbenannter Code faellt sonst stillschweigend durch, und der geteilte
    // Schluessel bei Heizung waere ploetzlich auffaellig.
    for (const code of MIT_VERBRAUCHSANTEIL) {
      expect(KATALOG.map((k) => k.code)).toContain(code);
    }
  });

  it('fuehrt dieselben Herkuenfte wie Migration 0039', () => {
    const sql = readFileSync('supabase/migrations/0039_umlagepraxis_und_eigene_abrechnung.sql', 'utf8');
    const treffer = sql.match(/herkunft in \(([^)]*)\)/);
    expect(treffer).not.toBeNull();
    const inDerDatenbank = [...treffer![1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    // Die vier Werte des Typs Herkunft, von Hand gespiegelt: ein Typ laesst sich
    // zur Laufzeit nicht auslesen.
    expect(inDerDatenbank).toEqual(
      ['eigene_abrechnung', 'katalog', 'vermieter', 'vorjahr'],
    );
  });
});

// --- Mehrere Kostenarten in einer Zeile (ADR 0215) ---------------------------

describe('Eine Zeile mit mehreren Kostenarten', () => {
  const sammel = (ueber: Partial<Praxiszeile> = {}) => zeile({
    kostenartText: 'Frisch- und Abwasser',
    kostenartCode: null,
    kostenartCodes: ['entwaesserung', 'wasserversorgung'],
    schluessel: 'personen',
    ...ueber,
  });

  it('nennt beide Kostenarten und belegt den Schluessel fuer beide vor', () => {
    const bisher: GeltendePraxis[] = [
      { kostenartCode: 'wasserversorgung', schluessel: 'personen', giltAbJahr: 2023 },
      { kostenartCode: 'entwaesserung', schluessel: 'personen', giltAbJahr: 2023 },
    ];
    const v = eine([sammel()], bisher);
    expect(v.kostenartCodes).toEqual(['entwaesserung', 'wasserversorgung']);
    expect(v.kostenartCode).toBeNull();
    expect(v.schluessel).toBe('personen');
    expect(v.auffaelligkeiten).toEqual([]);
  });

  it('meldet die neue Kostenart einzeln', () => {
    // Bisher galt nur die Wasserversorgung: das Abwasser ist neu.
    const bisher: GeltendePraxis[] = [
      { kostenartCode: 'wasserversorgung', schluessel: 'personen', giltAbJahr: 2023 },
    ];
    const v = eine([sammel()], bisher);
    expect(v.auffaelligkeiten).toEqual([{ art: 'neue_kostenart', kostenartCode: 'entwaesserung' }]);
    expect(v.schluessel).toBe('personen');
  });

  it('meldet den Wechsel je Kostenart', () => {
    const bisher: GeltendePraxis[] = [
      { kostenartCode: 'wasserversorgung', schluessel: 'wohnflaeche', giltAbJahr: 2023 },
      { kostenartCode: 'entwaesserung', schluessel: 'personen', giltAbJahr: 2023 },
    ];
    const v = eine([sammel()], bisher);
    expect(v.auffaelligkeiten).toEqual([{
      art: 'schluessel_gewechselt', bisher: 'wohnflaeche', bisherAbJahr: 2023,
      kostenartCode: 'wasserversorgung',
    }]);
  });

  it('belegt nichts vor, wenn dieselbe Kostenart anderswo anders verteilt ist', () => {
    // ADR 0215, Punkt 4: "Frisch- und Abwasser" nach Personen, "Abwasser"
    // nach Flaeche. Beide Zeilen bleiben leer, der Vermieter entscheidet.
    const [a, b] = vorlagen({
      jahr: 2024,
      zeilen: [
        sammel(),
        zeile({ kostenartText: 'Abwasser', kostenartCode: 'entwaesserung', schluessel: 'wohnflaeche' }),
      ],
      bisher: [],
      beanstandet: [],
    });
    expect(a.schluessel).toBeNull();
    expect(b.schluessel).toBeNull();
    expect(a.herkunft).toBeNull();
    expect(b.hakenFaellig).toBe(false);
  });

  it('belegt vor, wenn dieselbe Kostenart anderswo gleich verteilt ist', () => {
    const [a, b] = vorlagen({
      jahr: 2024,
      zeilen: [
        sammel(),
        zeile({ kostenartText: 'Abwasser', kostenartCode: 'entwaesserung', schluessel: 'personen' }),
      ],
      bisher: [],
      beanstandet: [],
    });
    expect(a.schluessel).toBe('personen');
    expect(b.schluessel).toBe('personen');
  });

  it('eine Zeile ohne Schluessel macht nichts strittig', () => {
    const [a] = vorlagen({
      jahr: 2024,
      zeilen: [
        sammel(),
        zeile({ kostenartText: 'Abwasser', kostenartCode: 'entwaesserung', schluessel: null }),
      ],
      bisher: [],
      beanstandet: [],
    });
    expect(a.schluessel).toBe('personen');
  });

  it('nennt den Katalogvorschlag nur, wenn er fuer alle gilt', () => {
    // Wasser und Abwasser schlaegt der Katalog beide laut Messdienst vor
    // (ADR 0289; bis dahin beide nach Verbrauch).
    expect(eine([sammel()], []).katalogHinweis).toBe('externe_abrechnung');
    // Muell nach Flaeche, die Zaehlermiete nach fremder Abrechnung: fuer eine
    // von beiden waere jeder Hinweis falsch.
    const gemischt = eine([sammel({ kostenartCodes: ['muellbeseitigung', 'messgeraetemiete_kaltwasser'] })], []);
    expect(gemischt.katalogHinweis).toBeNull();
  });

  it('einen geteilten Schluessel nur, wenn jede Kostenart einen Verbrauchsanteil kennt', () => {
    const verbunden = eine([sammel({
      kostenartText: 'Heiz- und Warmwasserkosten',
      kostenartCodes: ['heizung', 'warmwasser'],
      schluessel: 'externe_abrechnung', grundanteilHundertstel: 3_000,
    })], []);
    expect(arten(verbunden)).not.toContain('geteilter_schluessel_ohne_darstellung');

    const gemischt = eine([sammel({
      kostenartText: 'Heizung, Kaltwasser',
      kostenartCodes: ['heizung', 'wasserversorgung'],
      schluessel: 'externe_abrechnung', grundanteilHundertstel: 3_000,
    })], []);
    expect(arten(gemischt)).toContain('geteilter_schluessel_ohne_darstellung');
  });

  it('meldet eine Beanstandung an der Kostenart, auf der sie liegt', () => {
    const v = eine([sammel()], [], [
      { kostenartCode: 'entwaesserung', regel: 'nicht_umlagefaehig_verteilt' },
    ]);
    expect(v.auffaelligkeiten).toContainEqual({
      art: 'beanstandet', regel: 'nicht_umlagefaehig_verteilt', kostenartCode: 'entwaesserung',
    });
  });
});
