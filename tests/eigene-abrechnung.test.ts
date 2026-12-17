// Was an einer bestaetigten Abrechnung und an einer bestaetigten Praxis fehlt,
// und was fuer ein Haus gilt.
//
// Der erste Teil prueft die beiden reinen Funktionen. Sie brauchen keinen
// Client und keine Datenbank — dasselbe Muster wie `maengel()` in
// bestaetigen.ts und `uebernahmemaengel()` in uebernahme.ts, und aus demselben
// Grund: was hier schiefgeht, geht an einer Pruefung schief und nicht an einer
// Abfrage.
//
// Alle Maengel auf einmal, nie der erste. Wer ein Formular ausfuellt, will
// nicht siebenmal hintereinander eine einzelne Absage bekommen.
//
// **Der zweite Teil laeuft gegen eine Datenbank, und das ist die Lehre vom
// 2026-09-20.** `praxisstand()` liest acht Spalten aus `umlagepraxis`, und ein
// Tippfehler in einem Spaltennamen faellt nirgends sonst auf:
// `scripts/typen-aktuell.mjs` vergleicht Tabellennamen, keine Spalten
// (Issue #53). Am selben Tag hat sich gezeigt, was das kostet — `uebernimmVertrag`
// war fachlich richtig und scheiterte an zwei Schemabedingungen, weil die
// Funktion nirgends gegen eine Datenbank lief.

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  abrechnungSchonDa,
  abrechnungsmaengel,
  archivMitAngaben,
  berichtigeAbrechnung,
  berichtigung,
  berichtigungsmaengel,
  eckdatenAus,
  abrechnungsvorschlag,
  gewaehlteCodes,
  nachDemLesen,
  nutzungsmaengel,
  ohneBlickAbrechnung,
  praxismaengel,
  praxisstand,
  praxisvorschlag,
  sicherheitenAus,
  stehenImWeg,
  uebernimmAbrechnung,
  uebernimmPraxis,
  type AbrechnungPositionEingang,
  type AbrechnungUebernahmeeingabe,
  type GespeichertesBlatt,
  type PraxisUebernahmeeingabe,
  type PraxiszeileEingang,
} from '../lib/server/eigene-abrechnung.ts';
import { beantworteHinweis } from '../lib/server/hinweisantworten.ts';
import { aendereBekanntenNamen, entferneBekanntenNamen, listeBekannteNamen } from '../lib/server/bekannte-namen.ts';
import { berichtigeAnschrift } from '../lib/server/anschrift-berichtigen.ts';
import {
  blattText, ladeWegfallhinweise, wegfallhinweise, type Wegfall, type Wegfallstand,
} from '../lib/server/pruefung.ts';
import type { Angemeldet } from '../lib/server/supabase.ts';
import { GET } from '@/app/api/objekte/[id]/umlagepraxis/route';
import { uebernimmVerbrauchsanteil, verbrauchsanteilVorschlag } from '../lib/server/verbrauchsanteil.ts';
import { deuteKostenart, deuteSchluessel } from '../lib/beleg/zuordnung.ts';
import type { GeleseneAbrechnung } from '../lib/lesezustand.ts';

function position(ueber: Partial<AbrechnungPositionEingang> = {}): AbrechnungPositionEingang {
  return {
    kostenart_text: 'Müllbeseitigung',
    kostenart_code: 'muellbeseitigung',
    schluessel_text: 'Fläche',
    schluessel: 'wohnflaeche',
    grundanteil_hundertstel: null,
    gesamt_cent: 128_460,
    betrag_einheit_cent: 27_355,
    bezugsgroesse_text: '76,00 m2',
    ...ueber,
  };
}

function blatt(ueber: Partial<AbrechnungUebernahmeeingabe> = {}): AbrechnungUebernahmeeingabe {
  return {
    // Seit dem 2026-10-10 Pflicht (ADR 0206, Punkt 3; Issue #617).
    angesehen: true,
    objekt_id: 'haus-1',
    einheit_id: 'wohnung-1',
    zeitraum_von: '2024-08-01',
    zeitraum_bis: '2025-07-31',
    gesamtflaeche_hundertstel: 36_100,
    personen_gesamt_hundertstel: 558,
    einheiten_gesamt: 3,
    bezugsgroesse_einheit_hundertstel: 7_600,
    vorauszahlung_cent: 60_000,
    saldo_cent: 18_455,
    versandt_am: null,
    positionen: [position()],
    ...ueber,
  };
}

function zeile(ueber: Partial<PraxiszeileEingang> = {}): PraxiszeileEingang {
  return {
    kostenart_code: 'muellbeseitigung',
    schluessel: 'wohnflaeche',
    grundanteil_hundertstel: null,
    herkunft: 'eigene_abrechnung',
    quelle_beleg_id: 'blatt-1',
    begruendung: 'Steht so auf allen drei Blättern.',
    ...ueber,
  };
}

function praxis(ueber: Partial<PraxisUebernahmeeingabe> = {}): PraxisUebernahmeeingabe {
  return { jahr: 2025, zeilen: [zeile()], ...ueber };
}

describe('Ein vollstaendiges Blatt', () => {
  it('hat keine Maengel', () => {
    expect(abrechnungsmaengel(blatt())).toEqual([]);
  });

  it('darf ohne zugeordnete Wohnung kommen', () => {
    // Die Zuordnung entsteht erst im Pruefschritt, und fuer sie gibt es nach
    // ADR 0092 keinen Vorschlag. Ein Blatt ohne Wohnung ist deshalb kein
    // Mangel; die Datenbank laesst beliebig viele davon zu.
    expect(abrechnungsmaengel(blatt({ einheit_id: null }))).toEqual([]);
  });

  it('darf ohne Betraege kommen', () => {
    // Ein angeschnittenes Blatt traegt weniger. Verworfen wird nichts, und
    // eine fehlende Zahl ist kein Grund, die Uebernahme zu verweigern.
    expect(abrechnungsmaengel(blatt({
      vorauszahlung_cent: null,
      saldo_cent: null,
      positionen: [position({ gesamt_cent: null, betrag_einheit_cent: null })],
    }))).toEqual([]);
  });

  /* Die Bezugsgroesse des Hauses ist seit Migration 0046 freiwillig
     mitzugeben. Freiwillig heisst: ihr Fehlen ist kein Mangel -- die Zeilen
     aus der Zeit davor haben sie nie gehabt, und die Oberflaeche zieht erst
     nach. → ADR 0144, Issue #113 */
  it('darf die Bezugsgroesse des Hauses mitbringen oder weglassen', () => {
    expect(abrechnungsmaengel(blatt({
      positionen: [position({ bezugsgroesse_gesamt_text: '435,00 m2' })],
    }))).toEqual([]);
    expect(abrechnungsmaengel(blatt({
      positionen: [position({ bezugsgroesse_gesamt_text: null })],
    }))).toEqual([]);
    expect(abrechnungsmaengel(blatt())).toEqual([]);
  });
});

describe('Was an einem Blatt beanstandet wird', () => {
  it('ein fehlendes Haus', () => {
    expect(abrechnungsmaengel(blatt({ objekt_id: '' }))[0]).toContain('Objekt');
  });

  it('ein Zeitraum in der falschen Form', () => {
    expect(abrechnungsmaengel(blatt({ zeitraum_von: '01.08.2024' }))[0]).toContain('kein Zeitraum');
  });

  it('ein verdrehter Zeitraum', () => {
    const m = abrechnungsmaengel(blatt({ zeitraum_von: '2025-07-31', zeitraum_bis: '2024-08-01' }));
    expect(m[0]).toContain('vor seinem Anfang');
  });

  it('dieselbe Kostenart zweimal', () => {
    // Die Datenbank haelt dieselbe Regel ueber eine unique-Bedingung. Hier
    // steht sie, damit die Absage einen Satz nennt statt einer
    // Bedingungsverletzung.
    const m = abrechnungsmaengel(blatt({ positionen: [position(), position()] }));
    expect(m.some((s) => s.includes('zweimal'))).toBe(true);
  });

  it('ein erfundener Umlageschluessel', () => {
    const m = abrechnungsmaengel(blatt({
      positionen: [position({ schluessel: 'nach_gefuehl' as never })],
    }));
    expect(m.some((s) => s.includes('nach_gefuehl'))).toBe(true);
  });

  it('ein gebrochener Centbetrag', () => {
    const m = abrechnungsmaengel(blatt({ positionen: [position({ gesamt_cent: 1.5 })] }));
    expect(m.some((s) => s.includes('kein Betrag in Euro'))).toBe(true);
  });

  /*
   * Die Saetze gehen ungefiltert an den Vermieter, und `Fehler.meldung`
   * verspricht "Deutsch, ohne Fachbegriffe der Datenbank". Bis zum 2026-09-20
   * stand dort woertlich "gesamt_cent ist keine ganze Zahl in Cent." — ein
   * Wort, das auf keinem seiner Bildschirme vorkommt.
   *
   * Geprueft wird deshalb nicht der neue Wortlaut, sondern die Abwesenheit der
   * alten: ein Test auf den Satz haelt nur diesen einen Satz fest, ein Test auf
   * die Spaltennamen haelt die Regel. → Issue #114, ADR 0146
   */
  it('nennt in keinem Satz einen Spaltennamen', () => {
    const m = abrechnungsmaengel(blatt({
      objekt_id: '',
      zeitraum_von: 'gestern',
      zeitraum_bis: 'heute',
      versandt_am: 'irgendwann',
      positionen: [
        position({ kostenart_text: '' }),
        position({ gesamt_cent: 1.5, betrag_einheit_cent: 0.25 }),
      ],
    }));
    expect(m.length).toBeGreaterThan(0);
    for (const satz of m) {
      for (const spalte of ['gesamt_cent', 'betrag_einheit_cent', 'kostenart_text']) {
        expect(satz).not.toContain(spalte);
      }
    }
  });

  it('und nennt sie alle auf einmal', () => {
    const m = abrechnungsmaengel(blatt({
      objekt_id: '',
      zeitraum_von: 'gestern',
      positionen: [position({ kostenart_text: '' })],
    }));
    expect(m.length).toBeGreaterThanOrEqual(3);
  });
});

// --- Mehrere Kostenarten je Zeile (ADR 0215) ---------------------------------

describe('Mehrere Kostenarten in einer Zeile', () => {
  const sammelzeile = (ueber: Partial<AbrechnungPositionEingang> = {}) => position({
    kostenart_text: 'Frisch- und Abwasser',
    kostenart_code: null,
    kostenart_codes: ['wasserversorgung', 'entwaesserung'],
    schluessel: 'personen',
    ...ueber,
  });

  it('sind ohne Mangel', () => {
    expect(abrechnungsmaengel(blatt({ positionen: [sammelzeile()] }))).toEqual([]);
  });

  it('die Liste gilt, und ohne Liste der eine Code', () => {
    expect(gewaehlteCodes(sammelzeile())).toEqual(['wasserversorgung', 'entwaesserung']);
    expect(gewaehlteCodes(position())).toEqual(['muellbeseitigung']);
    expect(gewaehlteCodes(position({ kostenart_code: null }))).toEqual([]);
    // Eine leere Liste ist eine Wahl: keine Kostenart. Sie faellt nicht auf
    // den einzelnen Code zurueck.
    expect(gewaehlteCodes(sammelzeile({ kostenart_codes: [] }))).toEqual([]);
  });

  it('weist den einen Code neben der Liste ab', () => {
    const m = abrechnungsmaengel(blatt({
      positionen: [sammelzeile({ kostenart_code: 'wasserversorgung' })],
    }));
    expect(m).toHaveLength(1);
    expect(m[0]).toContain('einzeln und als Liste');
  });

  it('weist dieselbe Kostenart zweimal in einer Zeile ab', () => {
    const m = abrechnungsmaengel(blatt({
      positionen: [sammelzeile({ kostenart_codes: ['entwaesserung', 'entwaesserung'] })],
    }));
    expect(m).toEqual(['Zeile 1: eine Kostenart ist zweimal gewählt.']);
  });

  it('weist eine Liste ab, die keine ist', () => {
    const m = abrechnungsmaengel(blatt({
      positionen: [sammelzeile({ kostenart_codes: 'entwaesserung' as never })],
    }));
    expect(m[0]).toContain('nicht die erwartete Form');
  });
});

describe('Eine vollstaendige Praxis', () => {
  it('hat keine Maengel', () => {
    expect(praxismaengel(praxis())).toEqual([]);
  });

  it('nimmt dieselbe Kostenart mit demselben Schluessel ohne Mangel', () => {
    // ADR 0215, Punkt 4: sie kam aus zwei Zeilen der alten Abrechnung, und es
    // ist nichts zu entscheiden. `uebernimmPraxis` schreibt sie einmal.
    expect(praxismaengel(praxis({ zeilen: [zeile(), zeile({ begruendung: 'Aus der Sammelzeile.' })] })))
      .toEqual([]);
  });

  it('nimmt auch "unveraendert uebernommen" als Begruendung', () => {
    // ADR 0097: auch das ist eine bewusste Handlung. Nur leer ist keine.
    expect(praxismaengel(praxis({
      zeilen: [zeile({ begruendung: 'unverändert übernommen' })],
    }))).toEqual([]);
  });
});

describe('Was an einer Praxis beanstandet wird', () => {
  it('eine leere Begruendung', () => {
    const m = praxismaengel(praxis({ zeilen: [zeile({ begruendung: '   ' })] }));
    expect(m[0]).toContain('Begründung');
    expect(m[0]).toContain('unverändert übernommen');
  });

  it('keine einzige Zeile', () => {
    expect(praxismaengel(praxis({ zeilen: [] }))[0]).toContain('keine einzige Kostenart');
  });

  it('dieselbe Kostenart zweimal, mit verschiedenem Schluessel', () => {
    // ADR 0215, Punkt 4: "Frisch- und Abwasser" nach Personen und "Abwasser"
    // nach Flaeche. Welcher gilt, ist offen, und raten darf der Server nicht.
    const m = praxismaengel(praxis({ zeilen: [zeile(), zeile({ schluessel: 'personen' })] }));
    expect(m).toEqual([
      'Die Kostenart „Müllbeseitigung“ steht zweimal, einmal nach Wohnfläche, einmal nach Anzahl der Personen. '
      + 'Eine Kostenart wird nach einem Schlüssel verteilt, gleichen Sie die Zeilen an.',
    ]);
  });

  it('Sammelzeile und Einzelzeile: Bezeichnung und beide Schluessel, keine Zeilennummer', () => {
    // Der Fall aus #454. "Frisch- und Abwasser" nach Wohnflaeche schickt zwei
    // Zeilen, "Wasser" nach Personen eine dritte. Die dritte geschickte Zeile
    // ist nicht die dritte am Bildschirm, eine Nummer zeigte ins Leere.
    const m = praxismaengel(praxis({ zeilen: [
      zeile({ kostenart_code: 'wasserversorgung', begruendung: 'Aus der Sammelzeile.' }),
      zeile({ kostenart_code: 'entwaesserung', begruendung: 'Aus der Sammelzeile.' }),
      zeile({ kostenart_code: 'wasserversorgung', schluessel: 'personen' }),
    ] }));
    expect(m).toHaveLength(1);
    expect(m[0]).toContain('Die Kostenart „Wasserversorgung“ steht zweimal, einmal nach Wohnfläche, einmal nach Anzahl der Personen.');
    expect(m[0]).not.toContain('wasserversorgung');
    expect(m[0]).not.toMatch(/Zeile \d/);
  });

  it('dieselbe Kostenart zweimal, mit anderem Grundanteil', () => {
    const m = praxismaengel(praxis({ zeilen: [
      zeile({ kostenart_code: 'heizung', schluessel: 'externe_abrechnung', grundanteil_hundertstel: 3_000 }),
      zeile({ kostenart_code: 'heizung', schluessel: 'externe_abrechnung', grundanteil_hundertstel: 5_050 }),
    ] }));
    expect(m).toEqual([
      'Die Kostenart „Heizkosten“ steht zweimal, einmal als „Kommt fertig verteilt vom Messdienst“ mit 30 % Grundanteil, '
      + 'einmal als „Kommt fertig verteilt vom Messdienst“ mit 50,5 % Grundanteil. '
      + 'Eine Kostenart wird nach einem Schlüssel verteilt, gleichen Sie die Zeilen an.',
    ]);
  });

  it('nennt den Grundanteil nicht, wenn er gleich ist', () => {
    const m = praxismaengel(praxis({ zeilen: [
      zeile({ kostenart_code: 'heizung', schluessel: 'externe_abrechnung', grundanteil_hundertstel: 3_000 }),
      zeile({ kostenart_code: 'heizung', schluessel: 'verbrauch', grundanteil_hundertstel: 3_000 }),
      zeile({ kostenart_code: 'heizung', schluessel: 'verbrauch', grundanteil_hundertstel: 3_000 }),
    ] }));
    expect(m).toEqual([
      'Die Kostenart „Heizkosten“ steht mehrmals, einmal als „Kommt fertig verteilt vom Messdienst“, einmal nach gemessenem Verbrauch. '
      + 'Eine Kostenart wird nach einem Schlüssel verteilt, gleichen Sie die Zeilen an.',
    ]);
  });

  it('eine fehlende Begruendung beim Namen der Kostenart, nicht bei einer Nummer', () => {
    const m = praxismaengel(praxis({ zeilen: [zeile(), zeile({ kostenart_code: 'wasserversorgung', begruendung: '' })] }));
    expect(m).toEqual(['Wasserversorgung: eine Begründung fehlt. Auch "unverändert übernommen" ist eine.']);
  });

  it('eine fehlende Kostenart, ohne Zeilennummer', () => {
    const m = praxismaengel(praxis({ zeilen: [zeile(), zeile({ kostenart_code: '' })] }));
    expect(m).toEqual(['Bei einer Zeile fehlt die Kostenart.']);
  });

  it('eine unbekannte Kostenart mit ihrem Code, weil es keinen Namen gibt', () => {
    const m = praxismaengel(praxis({ zeilen: [zeile({ kostenart_code: 'erfunden', begruendung: ' ' })] }));
    expect(m).toEqual(['"erfunden": eine Begründung fehlt. Auch "unverändert übernommen" ist eine.']);
  });

  it('eine erfundene Herkunft', () => {
    const m = praxismaengel(praxis({ zeilen: [zeile({ herkunft: 'geraten' as never })] }));
    expect(m).toEqual(['Müllbeseitigung: "geraten" ist keine bekannte Herkunft.']);
  });

  it('ein Jahr, das keines ist', () => {
    expect(praxismaengel(praxis({ jahr: 1500 }))[0]).toContain('Jahr');
    expect(praxismaengel(praxis({ jahr: 2025.5 }))[0]).toContain('Jahr');
  });
});

// --- Ohne Karte uebernommen, ADR 0206 und ADR 0216 ----------------------------

describe('Eine Uebernahme ohne Karte (ADR 0206, Punkt 4)', () => {
  const sicher = { sicherheit: 0.98, verankert: true };

  /** Das gelesene Blatt zu `blatt()`, durchweg klar. */
  function gelesen(ueber: Partial<GeleseneAbrechnung> = {}): GeleseneAbrechnung {
    return {
      objekt_id: 'haus-1',
      objekt_strasse: 'Praxisweg', objekt_hausnummer: '3', objekt_plz: '10115', objekt_ort: 'Berlin',
      zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31',
      positionen: [{
        kostenart_text: 'Müllbeseitigung', kostenart_code: 'muellbeseitigung', kostenart_mehrdeutig: [],
        schluessel: 'wohnflaeche', schluessel_mehrdeutig: [], gesamt_cent: 128_460, betrag_einheit_cent: 27_355,
      }],
      sicherheiten: {
        objekt_strasse: sicher, objekt_hausnummer: sicher, objekt_plz: sicher, objekt_ort: sicher,
        abrechnungszeitraum: sicher, 'kostenart.1': sicher,
      },
      fundstellen: {},
      ...ueber,
    };
  }

  it('geht durch, wenn alles klar ist und nichts abweicht', () => {
    expect(ohneBlickAbrechnung(gelesen(), blatt({ einheit_id: null }))).toEqual([]);
  });

  /* Die Wohnung ordnet nur zu, wer das Haus kennt; die Karte waehlt keine vor. */
  it('nimmt keine Wohnung und kein anderes Haus ohne Blick', () => {
    expect(ohneBlickAbrechnung(gelesen(), blatt())).toEqual(['einheit']);
    expect(ohneBlickAbrechnung(gelesen(), blatt({ einheit_id: null, objekt_id: 'haus-2' }))).toEqual(['objekt']);
  });

  it('nennt jede Abweichung von der Lesung', () => {
    const eingang = blatt({
      einheit_id: null,
      zeitraum_bis: '2025-07-30',
      positionen: [position({ schluessel: 'personen', gesamt_cent: 128_000 })],
    });
    expect(ohneBlickAbrechnung(gelesen(), eingang))
      .toEqual(['abrechnungszeitraum', 'kostenart.1.schluessel', 'kostenart.1.betrag']);
    expect(ohneBlickAbrechnung(gelesen(), blatt({ einheit_id: null, positionen: [] }))).toEqual(['positionen']);
  });

  it('haelt eine Sammelzeile mit zwei Kostenarten an: das ist eine Wahl', () => {
    const eingang = blatt({
      einheit_id: null,
      positionen: [position({ kostenart_code: null, kostenart_codes: ['muellbeseitigung', 'strassenreinigung'] })],
    });
    expect(ohneBlickAbrechnung(gelesen(), eingang)).toEqual(['kostenart.1.kostenart']);
  });

  it('reicht die Sicherheit je Schluessel weiter, ohne die Zeichenbereiche', () => {
    expect(sicherheitenAus({
      abrechnungszeitraum: { gesucht: true, gefunden: true, treffer: 1, von: 0, bis: 9, minimum: 0.93, mittel: 0.95, woerter: 3 },
      'kostenart.2': { gesucht: true, gefunden: false, treffer: 0, von: null, bis: null, minimum: null, mittel: null, woerter: 0 },
    })).toEqual({
      abrechnungszeitraum: { sicherheit: 0.93, verankert: true },
      'kostenart.2': { sicherheit: null, verankert: false },
    });
  });

  /* Die Deutung, auf die sich der Datenbankfall unten verlaesst: eindeutig. */
  it('deutet die Zeile des Datenbankfalls eindeutig', () => {
    expect(deuteKostenart('Entwässerung')).toMatchObject({ code: 'entwaesserung', mehrdeutig: [] });
    expect(deuteSchluessel('Fläche')).toMatchObject({ schluessel: 'wohnflaeche', mehrdeutig: [] });
  });
});

describe('Die gespeicherten Werte je Blatt (Issue #476)', () => {
  it('nennt Zeitraum, Zustand und jede Zeile mit ihren Kostenarten', () => {
    const eckdaten = eckdatenAus(
      [{ id: 'ea-1', beleg_id: 'b-1', einheit_id: null, zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', vorauszahlung_cent: 60_000, saldo_cent: '-1200' }],
      [
        { id: 'p-1', eigene_abrechnung_id: 'ea-1', kostenart_text: 'Frisch- und Abwasser', kostenart_id: null, schluessel_text: 'Personen', schluessel: 'personen', grundanteil_hundertstel: null, gesamt_cent: 90_000, betrag_einheit_cent: 30_000 },
        { id: 'p-2', eigene_abrechnung_id: 'ea-1', kostenart_text: 'Müllabfuhr', kostenart_id: 'k-muell', schluessel_text: null, schluessel: 'wohnflaeche', grundanteil_hundertstel: null, gesamt_cent: 20_000, betrag_einheit_cent: null },
        { id: 'p-3', eigene_abrechnung_id: 'ea-anders', kostenart_text: 'Fremd', kostenart_id: null, schluessel_text: null, schluessel: null, grundanteil_hundertstel: null, gesamt_cent: 1, betrag_einheit_cent: 1 },
      ],
      new Map([['p-1', ['wasserversorgung', 'entwaesserung']]]),
      new Map([['k-muell', 'muellbeseitigung']]),
      new Map([['b-1', 'ungeprueft' as const]]),
    );
    expect(eckdaten).toEqual([{
      beleg_id: 'b-1', eigene_abrechnung_id: 'ea-1', einheit_id: null,
      zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31',
      vorauszahlung_cent: 60_000, saldo_cent: -1200, uebernahme: 'ungeprueft',
      positionen: [
        {
          kostenart_text: 'Frisch- und Abwasser', kostenart_codes: ['entwaesserung', 'wasserversorgung'],
          schluessel_text: 'Personen', schluessel: 'personen', grundanteil_hundertstel: null,
          gesamt_cent: 90_000, betrag_einheit_cent: 30_000,
        },
        {
          kostenart_text: 'Müllabfuhr', kostenart_codes: ['muellbeseitigung'],
          schluessel_text: null, schluessel: 'wohnflaeche', grundanteil_hundertstel: null,
          gesamt_cent: 20_000, betrag_einheit_cent: null,
        },
      ],
    }]);
  });

  it('nennt ein Blatt ohne bekannten Zustand ungeprueft: lieber zu viel als zu wenig', () => {
    const [eins] = eckdatenAus(
      [{ id: 'ea-1', beleg_id: 'b-1', einheit_id: null, zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31' }],
      [], new Map(), new Map(), new Map(),
    );
    expect(eins.uebernahme).toBe('ungeprueft');
  });
});

// --- Mit Datenbank: was fuer ein Haus gilt ----------------------------------

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonSchluessel = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const dienstSchluessel = process.env.SUPABASE_SERVICE_ROLE_KEY;
const laufen = Boolean(url && anonSchluessel && dienstSchluessel && process.env.ISOLATIONSTEST === 'ja');

const dienst = laufen
  ? createClient(url!, dienstSchluessel!, { auth: { autoRefreshToken: false, persistSession: false } })
  : null;

const kennung = Math.random().toString(36).slice(2, 10);
const konten = {
  a: { id: '', email: `praxis-a-${kennung}@example.invalid`, passwort: `A!${kennung}xyz`, token: '' },
  b: { id: '', email: `praxis-b-${kennung}@example.invalid`, passwort: `B!${kennung}xyz`, token: '' },
};
let objektId = '';
let belegId = '';
let muellId = '';
const clients: Record<'a' | 'b', SupabaseClient | null> = { a: null, b: null };

beforeAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    const { data, error } = await dienst!.auth.admin.createUser({
      email: konten[s].email, password: konten[s].passwort, email_confirm: true,
    });
    if (error) throw new Error(`Nutzer ${s}: ${error.message}`);
    konten[s].id = data.user.id;
    // Die Profilzeile entsteht NICHT von selbst: es gibt keinen Trigger auf
    // auth.users, und `objekt.benutzer_id` zeigt auf `profil(id)`. Ohne sie
    // scheitert jedes Anlegen am Fremdschluessel. Wie in bestaetigen.test.ts.
    const { error: pf } = await dienst!.from('profil')
      .insert({ id: data.user.id, anzeigename: `Praxis ${s}` });
    if (pf) throw new Error(`Profil ${s}: ${pf.message}`);
    const client = createClient(url!, anonSchluessel!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const angemeldet = await client.auth.signInWithPassword({
      email: konten[s].email, password: konten[s].passwort,
    });
    if (angemeldet.error || !angemeldet.data.session) {
      throw new Error(`Anmeldung ${s}: ${angemeldet.error?.message}`);
    }
    konten[s].token = angemeldet.data.session.access_token;
    clients[s] = client;
  }

  const objekt = await dienst!.from('objekt').insert({
    benutzer_id: konten.a.id, bezeichnung: 'Praxishaus', strasse: 'Praxisweg',
    hausnummer: '3', plz: '10115', ort: 'Berlin', heizungsart: 'zentral_gas',
  }).select('id').single();
  if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  objektId = objekt.data.id;

  const beleg = await dienst!.from('beleg').insert({
    benutzer_id: konten.a.id, objekt_id: objektId,
  }).select('id').single();
  if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
  belegId = beleg.data.id;

  // Ausdruecklich die Katalogzeile und nicht irgendeine: `kostenart` traegt
  // neben dem Systemkatalog (`benutzer_id is null`) auch eigene Eintraege der
  // Nutzer, und `.single()` wuerde bei zweien werfen. Migration 0002 haelt den
  // Code nur innerhalb des Systemkatalogs eindeutig.
  const art = await dienst!.from('kostenart')
    .select('id').eq('code', 'muellbeseitigung').is('benutzer_id', null).single();
  if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
  muellId = art.data.id;
});

afterAll(async () => {
  if (!laufen) return;
  for (const s of ['a', 'b'] as const) {
    if (konten[s].id) await dienst!.auth.admin.deleteUser(konten[s].id);
  }
});

/** Nutzer A, in der Form, die die Serverfunktionen erwarten. */
function angemeldetA() {
  return {
    client: clients.a!, benutzerId: konten.a.id,
    email: konten.a.email, token: konten.a.token,
  };
}

/** Was `berichtigung` seit ADR 0309 an den Zeilen meldet, wenn sich dort nichts aendert. */
const NICHTS_AN_DEN_ZEILEN = { zuordnungen: [], schluessel: [], neu: [], entfernt: [], fuerPraxis: [], verloren: [] };

/** Eine bestaetigte Praxiszeile, wie `uebernimmPraxis` sie anlegt. */
async function praxiszeile(jahr: number, schluessel: string, begruendung: string) {
  const { error } = await dienst!.from('umlagepraxis').insert({
    benutzer_id: konten.a.id, objekt_id: objektId, kostenart_id: muellId,
    gilt_ab_jahr: jahr, schluessel, herkunft: 'eigene_abrechnung',
    quelle_beleg_id: belegId, begruendung,
  });
  if (error) throw new Error(`Praxiszeile ${jahr}: ${error.message}`);
}

function anfrage(id: string, jahr?: number, token?: string):
[Request, { params: Promise<{ id: string }> }] {
  const kopf: Record<string, string> = {};
  if (token) kopf.Authorization = `Bearer ${token}`;
  const abfrage = jahr === undefined ? '' : `?jahr=${jahr}`;
  return [
    new Request(`http://pruefung.invalid/api/objekte/${id}/umlagepraxis${abfrage}`, { headers: kopf }),
    { params: Promise.resolve({ id }) },
  ];
}

const HAUS_A = '00000000-0000-4000-8000-00000000000a';
const HAUS_B = '00000000-0000-4000-8000-00000000000b';

describe('Einzelne Werte eines uebernommenen Blattes berichtigen (ADR 0240)', () => {
  const gespeichert: GespeichertesBlatt = {
    objekt_id: HAUS_A,
    einheit_id: null,
    zeitraum_von: '2024-01-01',
    zeitraum_bis: '2024-12-31',
    vorauszahlung_cent: 64_000,
    saldo_cent: 10_530,
    positionen: [
      { kostenart_text: 'Grundsteuer', gesamt_cent: 47_990, betrag_einheit_cent: 4_301 },
      { kostenart_text: 'Müllbeseitigung', gesamt_cent: 56_940, betrag_einheit_cent: 2_058 },
    ],
  };
  const ohneLesung = new Map();

  it('nimmt eine vollstaendige, gueltige Berichtigung ohne Maengel an', () => {
    expect(berichtigungsmaengel(gespeichert, {
      zeitraum_bis: '2025-02-28', saldo_cent: -2_000,
      positionen: [{ kostenart_text: 'Grundsteuer', betrag_einheit_cent: 4_310 }],
    })).toEqual([]);
  });

  it('nennt alle Maengel auf einmal', () => {
    const maengel = berichtigungsmaengel(gespeichert, {
      zeitraum_von: '1.1.2024',
      vorauszahlung_cent: 12.5,
      positionen: [
        { kostenart_text: 'Hausmeister', gesamt_cent: 100 },
        { kostenart_text: 'Grundsteuer', gesamt_cent: 0.5 },
        { kostenart_text: 'Grundsteuer' },
      ],
    });
    expect(maengel).toEqual([
      'Der Abrechnungszeitraum ist kein Zeitraum.',
      'Die Vorauszahlung ist kein Betrag in Euro.',
      'Zeile 1: "Hausmeister" steht nicht auf dieser Abrechnung.',
      'Zeile 2: der Gesamtbetrag ist kein Betrag in Euro.',
      'Zeile 3: "Grundsteuer" ist zweimal genannt.',
    ]);
  });

  it('prueft den Zeitraum gegen das, was gespeichert bleibt', () => {
    expect(berichtigungsmaengel(gespeichert, { zeitraum_bis: '2023-12-31' }))
      .toEqual(['Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.']);
  });

  it('laesst den Zeitraum nicht leeren', () => {
    expect(berichtigungsmaengel(gespeichert, { zeitraum_von: null as unknown as string }))
      .toEqual(['Der Abrechnungszeitraum lässt sich nicht leeren, nur berichtigen.']);
  });

  it('schreibt nur, was sich aendert, und haelt jede Aenderung fest', () => {
    const was = berichtigung(gespeichert, {
      zeitraum_von: '2024-01-01',
      saldo_cent: null,
      positionen: [
        { kostenart_text: 'Grundsteuer', gesamt_cent: 47_990, betrag_einheit_cent: 4_310 },
      ],
    }, new Map([['position.Grundsteuer.betrag_einheit_cent', {
      gelesen: '4301', sicherheit: 0.62, verankert: true, fundstelle: null,
    }]]));

    expect(was.kopf).toEqual({ saldo_cent: null });
    expect(was.positionen).toEqual([{ kostenart_text: 'Grundsteuer', werte: { betrag_einheit_cent: 4_310 } }]);
    expect(was.zeilen).toEqual([
      {
        feld: 'saldo_cent', gelesen: null, vorgeschlagen: '10530', eingegeben: null,
        ausgang: 'geleert', sicherheit: null, verankert: false, fundstelle: null,
      },
      {
        feld: 'position.Grundsteuer.betrag_einheit_cent', gelesen: '4301', vorgeschlagen: '4301',
        eingegeben: '4310', ausgang: 'korrigiert', sicherheit: 0.62, verankert: true, fundstelle: null,
      },
    ]);
  });

  it('nennt die Anfrage nur gespeicherte Werte, aendert sich nichts', () => {
    const was = berichtigung(gespeichert, {
      zeitraum_bis: '2024-12-31', vorauszahlung_cent: 64_000,
      positionen: [{ kostenart_text: 'Müllbeseitigung', gesamt_cent: 56_940 }],
    }, ohneLesung);
    expect(was).toEqual({ kopf: {}, positionen: [], zeilen: [], ...NICHTS_AN_DEN_ZEILEN });
  });

  it('ergaenzt einen leeren Wert', () => {
    const leer = { ...gespeichert, vorauszahlung_cent: null };
    const was = berichtigung(leer, { vorauszahlung_cent: 64_000 }, ohneLesung);
    expect(was.zeilen.map((z) => [z.feld, z.ausgang])).toEqual([['vorauszahlung_cent', 'ergaenzt']]);
  });
});

// --- Haus und Wohnung berichtigen, ohne Datenbank (ADR 0263, Issue #570) ----

const WOHNUNG_A = '00000000-0000-4000-8000-0000000000a1';
const WOHNUNG_B = '00000000-0000-4000-8000-0000000000b1';

describe('Haus und Wohnung einer uebernommenen Abrechnung berichtigen (ADR 0263)', () => {
  const mitWohnung: GespeichertesBlatt = {
    objekt_id: HAUS_A, einheit_id: WOHNUNG_A,
    zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', vorauszahlung_cent: null, saldo_cent: null,
    positionen: [],
  };
  const ohneWohnung: GespeichertesBlatt = { ...mitWohnung, einheit_id: null };
  const wohnungen = new Map([[WOHNUNG_A, HAUS_A], [WOHNUNG_B, HAUS_B]]);

  it('nimmt ein neues Objekt mit einer Einheit dieses Objekts an', () => {
    expect(berichtigungsmaengel(mitWohnung, { objekt_id: HAUS_B, einheit_id: WOHNUNG_B }, wohnungen)).toEqual([]);
  });

  /* Punkt 2: eine Abrechnung, die einer Wohnung galt, gilt am neuen Haus
     wieder einer. Weder weglassen noch leeren. */
  it('verlangt die Einheit mit, wenn das Objekt wechselt und eine gewaehlt war', () => {
    const satz = 'Mit dem Objekt wechselt auch die Einheit: wählen Sie die Einheit im neuen Objekt.';
    expect(berichtigungsmaengel(mitWohnung, { objekt_id: HAUS_B }, wohnungen)).toEqual([satz]);
    expect(berichtigungsmaengel(mitWohnung, { objekt_id: HAUS_B, einheit_id: null }, wohnungen)).toEqual([satz]);
  });

  it('laesst die Einheit leer, wenn die Abrechnung keine hatte', () => {
    expect(berichtigungsmaengel(ohneWohnung, { objekt_id: HAUS_B }, wohnungen)).toEqual([]);
  });

  it('weist eine Einheit des alten Objekts am neuen ab', () => {
    expect(berichtigungsmaengel(mitWohnung, { objekt_id: HAUS_B, einheit_id: WOHNUNG_A }, wohnungen))
      .toEqual(['Die Einheit gehört nicht zu diesem Objekt.']);
  });

  it('prueft eine neue Einheit auch ohne Wechsel des Objekts gegen das gespeicherte', () => {
    expect(berichtigungsmaengel(mitWohnung, { einheit_id: WOHNUNG_B }, wohnungen))
      .toEqual(['Die Einheit gehört nicht zu diesem Objekt.']);
    expect(berichtigungsmaengel(ohneWohnung, { einheit_id: WOHNUNG_A }, wohnungen)).toEqual([]);
  });

  it('nennt eine Einheit, die es nicht gibt', () => {
    expect(berichtigungsmaengel(ohneWohnung, {
      einheit_id: '00000000-0000-4000-8000-0000000000ff',
    }, wohnungen)).toEqual(['Diese Einheit gibt es nicht.']);
  });

  /* ADR 0391 (#942), neue Entscheidung: ein geleertes Objekt legt die
     Abrechnung ins Archiv und wird nicht mehr abgewiesen. Bis zum 2026-10-16
     stand hier „Das Objekt lässt sich nicht leeren, nur ändern.“ Was daneben
     berichtigt werden sollte, ginge verloren, und das nicht still. */
  it('nimmt ein geleertes Objekt an; Angaben daneben erkennt archivMitAngaben (ADR 0391)', () => {
    expect(berichtigungsmaengel(ohneWohnung, { objekt_id: null }, wohnungen)).toEqual([]);
    expect(archivMitAngaben({ objekt_id: null })).toBe(false);
    expect(archivMitAngaben({ objekt_id: null, objekt_trotz_anschrift: true })).toBe(false);
    expect(archivMitAngaben({ objekt_id: null, einheit_id: '00000000-0000-4000-8000-0000000000ff' })).toBe(true);
    expect(archivMitAngaben({ objekt_id: HAUS_B, saldo_cent: 1 })).toBe(false);
  });

  /* Punkt 8: Haus und Wohnung im Feldabgleich wie jedes andere Feld, nur was
     sich aendert. */
  it('haelt Objekt und Einheit im Feldabgleich fest, wenn sie sich aendern', () => {
    const was = berichtigung(mitWohnung, { objekt_id: HAUS_B, einheit_id: WOHNUNG_B }, new Map());
    expect(was.kopf).toEqual({ objekt_id: HAUS_B, einheit_id: WOHNUNG_B });
    expect(was.zeilen).toEqual([
      {
        feld: 'objekt_id', gelesen: null, vorgeschlagen: HAUS_A, eingegeben: HAUS_B,
        ausgang: 'korrigiert', sicherheit: null, verankert: false, fundstelle: null,
      },
      {
        feld: 'einheit_id', gelesen: null, vorgeschlagen: WOHNUNG_A, eingegeben: WOHNUNG_B,
        ausgang: 'korrigiert', sicherheit: null, verankert: false, fundstelle: null,
      },
    ]);
  });

  it('schreibt nichts, wenn Objekt und Einheit genannt, aber gleich sind', () => {
    expect(berichtigung(mitWohnung, { objekt_id: HAUS_A, einheit_id: WOHNUNG_A }, new Map()))
      .toEqual({ kopf: {}, positionen: [], zeilen: [], ...NICHTS_AN_DEN_ZEILEN });
  });
});

// --- Der Weg am Server, gegen einen Nachbau des Clients (ADR 0263) ----------
//
// Die Datenbanktests unten laufen nur in der CI. Hier wird ohne Datenbank
// gemessen, was `berichtigeAbrechnung` in welcher Reihenfolge schreibt: die
// Dateien ziehen um, die Praxis faellt erst nach dem Festhalten weg, und der
// Kopf kommt zuletzt.

const KOPF = '00000000-0000-4000-8000-000000000c01';
const SEITE = '00000000-0000-4000-8000-000000000c02';
const PRAXIS = '00000000-0000-4000-8000-000000000d01';
const GRUNDSTEUER = '00000000-0000-4000-8000-000000000e01';

type Anfrage = { tabelle: string; art: string; filter: unknown[][]; daten?: unknown };

/** Ein Client, der je Anfrage eine Antwort aus `antwort` gibt und alles mitschreibt. */
function nachbau(antwort: (a: Anfrage) => unknown) {
  const protokoll: Anfrage[] = [];
  const verschoben: [string, string][] = [];
  const client = {
    from(tabelle: string) {
      const a: Anfrage = { tabelle, art: 'select', filter: [] };
      const kette: Record<string, unknown> = {};
      const fertig = () => { protokoll.push(a); return { data: antwort(a) ?? null, error: null }; };
      kette.select = () => kette;
      for (const art of ['insert', 'update', 'delete', 'upsert']) {
        kette[art] = (daten?: unknown) => { a.art = art; a.daten = daten; return kette; };
      }
      for (const name of ['eq', 'neq', 'is', 'in', 'order', 'limit', 'lte', 'gte']) {
        kette[name] = (...args: unknown[]) => { a.filter.push([name, ...args]); return kette; };
      }
      kette.maybeSingle = async () => fertig();
      kette.single = async () => fertig();
      kette.then = (weiter: (x: unknown) => unknown, abbruch?: (x: unknown) => unknown) =>
        Promise.resolve().then(fertig).then(weiter, abbruch);
      return kette;
    },
    storage: {
      from: () => ({
        move: async (von: string, nach: string) => { verschoben.push([von, nach]); return { error: null }; },
      }),
    },
  };
  const angemeldet = { client, benutzerId: 'nutzer-1', email: 'a@example.invalid', token: '' } as unknown as Angemeldet;
  const geschrieben = () => protokoll.filter((a) => a.art !== 'select');
  return { angemeldet, protokoll, verschoben, geschrieben };
}

const hat = (a: Anfrage, ...filter: unknown[]) =>
  a.filter.some((f) => JSON.stringify(f) === JSON.stringify(filter));

/** Ein uebernommenes Blatt an Haus A, Wohnung A, mit einer Seite und einer Praxiszeile aus ihm. */
function bestand(ueber: {
  einheit?: string | null; objektDa?: boolean; kollision?: boolean; kollisionNutzung?: [string, string];
} = {}) {
  return (a: Anfrage): unknown => {
    switch (a.tabelle) {
      case 'beleg':
        if (a.art !== 'select') return null;
        if (hat(a, 'eq', 'teil_von', KOPF)) return [{ id: SEITE, datei_pfad: `nutzer-1/${HAUS_A}/${SEITE}.jpg` }];
        return {
          id: KOPF, teil_von: null, vom_nutzer_geprueft: true, automatisch_uebernommen_am: null,
          datei_pfad: `nutzer-1/${HAUS_A}/${KOPF}.pdf`,
        };
      case 'eigene_abrechnung':
        if (a.art !== 'select') return null;
        if (hat(a, 'eq', 'beleg_id', KOPF)) {
          return {
            id: 'ea-1', objekt_id: HAUS_A, einheit_id: ueber.einheit === undefined ? WOHNUNG_A : ueber.einheit,
            zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', vorauszahlung_cent: null, saldo_cent: null,
          };
        }
        // Seit ADR 0272 vergleicht der Server auch die Nutzungszeitraeume; die
        // vorhandene Abrechnung traegt deshalb ihre Zeitraeume mit.
        return ueber.kollision
          ? [{
            id: 'ea-2', beleg_id: 'kopf-2', zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31',
            nutzung_von: ueber.kollisionNutzung?.[0] ?? null, nutzung_bis: ueber.kollisionNutzung?.[1] ?? null,
          }]
          : [];
      case 'einheit':
        if (hat(a, 'eq', 'id', WOHNUNG_A)) return { id: WOHNUNG_A, objekt_id: HAUS_A };
        if (hat(a, 'eq', 'id', WOHNUNG_B)) return { id: WOHNUNG_B, objekt_id: HAUS_B };
        // Die Einheiten eines Hauses sind eine Liste, nie null: nach dem
        // Berichtigen zieht der Server die Wohnflaechen nach
        // (`wohnflaechenStillNachziehen`, ADR 0356) und liest sie so. Bis zum
        // 2026-10-15 stand hier null, und der Nachzug schrieb einen TypeError
        // auf die Konsole, den er selbst abfing.
        if (a.filter.some((f) => f[0] === 'eq' && f[1] === 'objekt_id')) return [];
        return null;
      case 'objekt':
        return ueber.objektDa === false ? null : { id: HAUS_B };
      case 'umlagepraxis':
        return a.art === 'select'
          ? [{ id: PRAXIS, kostenart_id: GRUNDSTEUER, gilt_ab_jahr: 2024, schluessel: 'wohnflaeche', grundanteil_hundertstel: null }]
          : null;
      default:
        return a.art === 'select' ? [] : null;
    }
  };
}

describe('Das Objekt einer uebernommenen Abrechnung wechselt (ADR 0263, ohne Datenbank)', () => {
  it('zieht die Dateien um, haelt den Wegfall fest, entfernt die Praxis und schreibt den Kopf zuletzt', async () => {
    const n = nachbau(bestand());
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: HAUS_B, einheit_id: WOHNUNG_B });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.geaendert).toEqual(['objekt_id', 'einheit_id']);
    expect(antwort.praxis_weggefallen).toBe(1);
    // Bestaetigt wird nichts, es bleibt, wie es war (ADR 0240, Punkt 3).
    expect(antwort.uebernahme).toBe('geprueft');

    // Punkt 3: jede Datei, die Seite zuerst.
    expect(n.verschoben).toEqual([
      [`nutzer-1/${HAUS_A}/${SEITE}.jpg`, `nutzer-1/${HAUS_B}/${SEITE}.jpg`],
      [`nutzer-1/${HAUS_A}/${KOPF}.pdf`, `nutzer-1/${HAUS_B}/${KOPF}.pdf`],
    ]);

    const schritte = n.geschrieben().map((a) => `${a.art} ${a.tabelle}`);
    expect(schritte).toEqual([
      'update beleg', 'update beleg',
      'insert umlagepraxis_wegfall', 'delete umlagepraxis',
      'update eigene_abrechnung',
      'insert feldabgleich',
    ]);
    const [seite, kopf, wegfall, entfernt, abrechnung, abgleich] = n.geschrieben();
    expect(seite.daten).toEqual({ objekt_id: HAUS_B, datei_pfad: `nutzer-1/${HAUS_B}/${SEITE}.jpg` });
    expect(hat(seite, 'eq', 'id', SEITE)).toBe(true);
    expect(kopf.daten).toEqual({ objekt_id: HAUS_B, datei_pfad: `nutzer-1/${HAUS_B}/${KOPF}.pdf` });

    // Punkt 4: nur die Zeilen dieses Blattes beim alten Haus.
    const gelesen = n.protokoll.find((a) => a.tabelle === 'umlagepraxis' && a.art === 'select')!;
    expect(hat(gelesen, 'eq', 'objekt_id', HAUS_A) && hat(gelesen, 'eq', 'quelle_beleg_id', KOPF)).toBe(true);
    // Punkt 5: je Zeile, was sie sagte, mit Blatt und neuem Haus.
    expect(wegfall.daten).toEqual([{
      benutzer_id: 'nutzer-1', objekt_id: HAUS_A, kostenart_id: GRUNDSTEUER, gilt_ab_jahr: 2024,
      schluessel: 'wohnflaeche', grundanteil_hundertstel: null, beleg_id: KOPF, neues_objekt_id: HAUS_B,
    }]);
    expect(hat(entfernt, 'in', 'id', [PRAXIS])).toBe(true);

    expect(abrechnung.daten).toEqual({ objekt_id: HAUS_B, einheit_id: WOHNUNG_B });
    expect((abgleich.daten as { feld: string; angesehen: boolean }[]).map((z) => [z.feld, z.angesehen]))
      .toEqual([['objekt_id', true], ['einheit_id', true]]);
  });

  it('sieht die Ueberschneidung am neuen Objekt nach, bevor es etwas schreibt', async () => {
    const n = nachbau(bestand({ kollision: true }));
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: HAUS_B, einheit_id: WOHNUNG_B });
    expect('ok' in antwort && antwort.ok ? 'ok' : (antwort as { code: string }).code).toBe('ueberschneidung');
    const nachgesehen = n.protokoll.find((a) => a.tabelle === 'eigene_abrechnung' && hat(a, 'neq', 'id', 'ea-1'))!;
    expect(hat(nachgesehen, 'eq', 'objekt_id', HAUS_B) && hat(nachgesehen, 'eq', 'einheit_id', WOHNUNG_B)).toBe(true);
    expect(n.geschrieben()).toEqual([]);
    expect(n.verschoben).toEqual([]);
  });

  it('weist eine Einheit des alten Objekts ab und schreibt nichts', async () => {
    const n = nachbau(bestand());
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: HAUS_B, einheit_id: WOHNUNG_A });
    expect('ok' in antwort && antwort.ok ? 'ok' : (antwort as { code: string }).code).toBe('angaben_unvollstaendig');
    expect(n.geschrieben()).toEqual([]);
  });

  it('weist ein fremdes oder unbekanntes Objekt ab und schreibt nichts', async () => {
    const n = nachbau(bestand({ einheit: null, objektDa: false }));
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { objekt_id: HAUS_B });
    expect('ok' in antwort && antwort.ok ? 'ok' : (antwort as { code: string }).code).toBe('objekt_nicht_gefunden');
    expect(n.geschrieben()).toEqual([]);
    expect(n.verschoben).toEqual([]);
  });

  it('laesst Dateien und Praxis in Ruhe, wenn nur die Einheit wechselt', async () => {
    const n = nachbau(bestand({ einheit: null }));
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { einheit_id: WOHNUNG_A });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.geaendert).toEqual(['einheit_id']);
    expect(antwort.praxis_weggefallen).toBeUndefined();
    expect(n.verschoben).toEqual([]);
    expect(n.geschrieben().map((a) => `${a.art} ${a.tabelle}`))
      .toEqual(['update eigene_abrechnung', 'insert feldabgleich']);
  });
});

// --- Der Hinweis in der Pruefung des alten Objekts (ADR 0263, Punkt 5) -------

describe('Der Hinweis auf die zurueckgesetzte Verteilung (ADR 0263)', () => {
  const wegfall = (code: string, ueber: Partial<Wegfall> = {}): Wegfall => ({
    beleg_id: KOPF, neues_objekt_id: HAUS_B, kostenart_code: code, gilt_ab_jahr: 2024,
    weggefallen_am: '2026-10-02T10:00:00+00:00', ...ueber,
  });
  const stand = (ueber: Partial<Wegfallstand> = {}): Wegfallstand => ({
    praxisBis: new Map(),
    zuletztFestgehalten: null,
    blatt: new Map([[KOPF, 'vom 17.08.2026']]),
    objektName: new Map([[HAUS_B, 'Haus B']]),
    kostenartName: new Map([['grundsteuer', 'Grundsteuer'], ['muellbeseitigung', 'Müllbeseitigung']]),
    ...ueber,
  });

  it('nennt die Kostenarten beim Namen, das Datum der Abrechnung und das neue Objekt', () => {
    const hinweise = wegfallhinweise([wegfall('muellbeseitigung'), wegfall('grundsteuer')], stand());
    expect(hinweise).toEqual([{
      art: 'verteilung_zurueckgesetzt',
      meldung: 'Die Verteilung für Grundsteuer und Müllbeseitigung wurde zurückgesetzt, weil die Abrechnung '
        + 'vom 17.08.2026 jetzt zum Objekt „Haus B“ gehört. Legen Sie die Verteilerschlüssel neu fest.',
      beleg_id: KOPF,
      neues_objekt_id: HAUS_B,
      kostenart_codes: ['grundsteuer', 'muellbeseitigung'],
      weggefallen_am: '2026-10-02T10:00:00.000Z',
    }]);
  });

  it('nennt die Abrechnung ohne Versanddatum mit ihrem Zeitraum', () => {
    expect(blattText({ zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', versandt_am: null }))
      .toBe('für den Zeitraum 01.01.2025 bis 31.12.2025');
    expect(blattText({ zeitraum_von: '2025-01-01', zeitraum_bis: '2025-12-31', versandt_am: '2026-08-17' }))
      .toBe('vom 17.08.2026');
  });

  it('steht nicht mehr, sobald eine Abrechnung des Objekts danach ueber den Entwurf hinaus ist', () => {
    expect(wegfallhinweise([wegfall('grundsteuer')], stand({ zuletztFestgehalten: '2026-10-03T09:00:00+00:00' })))
      .toEqual([]);
    // Eine, die schon vorher festgehalten war, erledigt nichts.
    expect(wegfallhinweise([wegfall('grundsteuer')], stand({ zuletztFestgehalten: '2026-03-01T09:00:00+00:00' })))
      .toHaveLength(1);
  });

  it('nennt nur Kostenarten, die noch keine Praxis wieder haben, und steht nicht mehr, wenn alle eine haben', () => {
    const teils = wegfallhinweise(
      [wegfall('grundsteuer'), wegfall('muellbeseitigung')],
      stand({ praxisBis: new Map([['grundsteuer', 2024]]) }),
    );
    expect(teils.map((h) => h.art === 'verteilung_zurueckgesetzt' && h.kostenart_codes)).toEqual([['muellbeseitigung']]);

    expect(wegfallhinweise(
      [wegfall('grundsteuer'), wegfall('muellbeseitigung')],
      stand({ praxisBis: new Map([['grundsteuer', 2024], ['muellbeseitigung', 2025]]) }),
    )).toEqual([]);
  });

  /* Punkt 4: eine aeltere Zeile derselben Kostenart blieb stehen. Sie galt
     schon vorher und hat das Jahr der weggefallenen nicht entschieden. */
  it('zaehlt eine aeltere Zeile derselben Kostenart nicht als wieder bestehende Praxis', () => {
    expect(wegfallhinweise([wegfall('grundsteuer')], stand({ praxisBis: new Map([['grundsteuer', 2023]]) })))
      .toHaveLength(1);
  });

  it('fasst denselben Grund zu einem Hinweis zusammen und trennt verschiedene', () => {
    const hinweise = wegfallhinweise([
      wegfall('grundsteuer'),
      wegfall('grundsteuer', { weggefallen_am: '2026-10-02T10:00:01+00:00' }),
      wegfall('muellbeseitigung', { beleg_id: SEITE, neues_objekt_id: null, weggefallen_am: '2026-10-01T08:00:00+00:00' }),
    ], stand());
    expect(hinweise.map((h) => h.meldung)).toEqual([
      'Die Verteilung für Müllbeseitigung wurde zurückgesetzt, weil eine übernommene Abrechnung jetzt zu '
        + 'einem anderen Objekt gehört. Legen Sie die Verteilerschlüssel neu fest.',
      'Die Verteilung für Grundsteuer wurde zurückgesetzt, weil die Abrechnung vom 17.08.2026 jetzt zum '
        + 'Objekt „Haus B“ gehört. Legen Sie die Verteilerschlüssel neu fest.',
    ]);
  });
});

describe.runIf(laufen)('Die geltende Praxis eines Hauses', () => {
  beforeAll(async () => {
    await praxiszeile(2023, 'wohnflaeche', 'So stand es auf den Blättern.');
    await praxiszeile(2025, 'personen', 'Ab 2025 nach Personen, so beschlossen.');
  });

  /* Der eigentliche Zweck dieser Datei: acht Spaltennamen, und ein Tippfehler
     in einem davon faellt nur hier auf. */
  it('gibt jede Zeile mit Herkunft, Datum, Beleg und Begruendung heraus', async () => {
    const stand = await praxisstand(angemeldetA(), objektId, 2025);
    if (!('ok' in stand) || !stand.ok) throw new Error(`Absage: ${JSON.stringify(stand)}`);

    expect(stand.jahr).toBe(2025);
    expect(stand.zeilen).toHaveLength(1);
    const zeile = stand.zeilen[0];
    expect(zeile.kostenartCode).toBe('muellbeseitigung');
    expect(zeile.schluessel).toBe('personen');
    expect(zeile.giltAbJahr).toBe(2025);
    expect(zeile.herkunft).toBe('eigene_abrechnung');
    expect(zeile.quelleBelegId).toBe(belegId);
    expect(zeile.begruendung).toBe('Ab 2025 nach Personen, so beschlossen.');
    // Der Zeitstempel kommt aus `default now()`; geprueft wird, DASS er da ist.
    expect(zeile.bestaetigtAm).not.toBe('');
  });

  /* Die Auswahlregel aus lib/umlagepraxis.ts, einmal gegen echte Zeilen: fuer
     2024 gilt noch die von 2023, denn die von 2025 liegt darueber. */
  it('nimmt fuer ein frueheres Jahr die aeltere Zeile', async () => {
    const stand = await praxisstand(angemeldetA(), objektId, 2024);
    if (!('ok' in stand) || !stand.ok) throw new Error('Absage');
    expect(stand.zeilen[0].schluessel).toBe('wohnflaeche');
    expect(stand.zeilen[0].giltAbJahr).toBe(2023);
  });

  it('gibt vor der ersten Zeile nichts heraus', async () => {
    const stand = await praxisstand(angemeldetA(), objektId, 2020);
    if (!('ok' in stand) || !stand.ok) throw new Error('Absage');
    expect(stand.zeilen).toEqual([]);
  });
});

describe.runIf(laufen)('Was die Route tut und abweist', () => {
  it('ohne Jahr nimmt sie das laufende und sagt es', async () => {
    const antwort = await GET(...anfrage(objektId, undefined, konten.a.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).jahr).toBe(new Date().getFullYear());
  });

  it('ohne Token: 401', async () => {
    expect((await GET(...anfrage(objektId, 2025))).status).toBe(401);
  });

  it('ein Jahr, das keines ist: 422', async () => {
    const [, zusammenhang] = anfrage(objektId, undefined, konten.a.token);
    const kaputt = new Request(
      `http://pruefung.invalid/api/objekte/${objektId}/umlagepraxis?jahr=vorgestern`,
      { headers: { Authorization: `Bearer ${konten.a.token}` } },
    );
    expect((await GET(kaputt, zusammenhang)).status).toBe(422);
  });

  /* Ein fremdes Haus ist von einem leeren nicht zu unterscheiden: die Abfrage
     laeuft unter den Zugriffsregeln des Nutzers, und eine eigene Absage waere
     eine Auskunft darueber, dass es dieses Haus gibt. */
  it('einem Fremden gegenueber schweigt sie', async () => {
    const antwort = await GET(...anfrage(objektId, 2025, konten.b.token));
    expect(antwort.status).toBe(200);
    expect((await antwort.json()).zeilen).toEqual([]);
  });
});

// --- Mit Datenbank: der festgehaltene Vorschlag (ADR 0214, Migration 0061) ---

describe.runIf(laufen)('Der Vorschlag neben der Wahl', () => {
  let abrechnungId = '';

  beforeAll(async () => {
    const kopf = await clients.a!.from('eigene_abrechnung').insert({
      benutzer_id: konten.a.id, beleg_id: belegId, objekt_id: objektId,
      zeitraum_von: '2024-08-01', zeitraum_bis: '2025-07-31',
    }).select('id').single();
    if (kopf.error) throw new Error(`Abrechnung: ${kopf.error.message}`);
    abrechnungId = kopf.data.id;
  });

  function zeile(text: string, vorschlag: string | null, kandidaten: string[] | null) {
    return {
      benutzer_id: konten.a.id, eigene_abrechnung_id: abrechnungId,
      kostenart_text: text, kostenart_id: muellId,
      kostenart_vorschlag_id: vorschlag, kostenart_vorschlag_kandidaten: kandidaten,
    };
  }

  /* Die drei Formen, die `uebernimmAbrechnung` schreibt, und die eine, die es
     nicht gibt. Laeuft unter den Zugriffsregeln des Nutzers, nicht als Dienst:
     die neuen Spalten muessen auch dort durchgehen. */
  it('nimmt einen eindeutigen Vorschlag, keinen und eine Sammelzeile', async () => {
    const { error } = await clients.a!.from('eigene_abrechnung_position').insert([
      zeile('Müllabfuhr', muellId, []),
      zeile('Außenanlagen', null, []),
      zeile('Heizung, Warm/Kaltwasser', null, ['heizung', 'wasserversorgung']),
    ]);
    expect(error).toBeNull();

    const gelesen = await clients.a!.from('eigene_abrechnung_position')
      .select('kostenart_text, kostenart_vorschlag_id, kostenart_vorschlag_kandidaten')
      .eq('eigene_abrechnung_id', abrechnungId).order('kostenart_text');
    expect(gelesen.data).toEqual([
      { kostenart_text: 'Außenanlagen', kostenart_vorschlag_id: null, kostenart_vorschlag_kandidaten: [] },
      {
        kostenart_text: 'Heizung, Warm/Kaltwasser', kostenart_vorschlag_id: null,
        kostenart_vorschlag_kandidaten: ['heizung', 'wasserversorgung'],
      },
      { kostenart_text: 'Müllabfuhr', kostenart_vorschlag_id: muellId, kostenart_vorschlag_kandidaten: [] },
    ]);
  });

  it('weist einen Vorschlag mit Kandidaten zugleich ab', async () => {
    const { error } = await clients.a!.from('eigene_abrechnung_position')
      .insert(zeile('Grundsteuer', muellId, ['grundsteuer']));
    expect(error?.message).toContain('eap_vorschlag_eindeutig_oder_kandidaten');
  });
});

// --- Mit Datenbank: mehrere Kostenarten je Zeile (ADR 0215, Migration 0063) --

describe.runIf(laufen)('Mehrere Kostenarten je Zeile', () => {
  let wasserId = '';
  let abwasserId = '';

  /* Ein eigenes Jahr und ein eigenes Blatt: die Bloecke oben legen Zeilen
     fuer 2025 an, und je Beleg ist nur eine Abrechnung erlaubt
     (`ea_je_beleg_einmal`). */
  beforeAll(async () => {
    const arten = await dienst!.from('kostenart').select('id, code')
      .in('code', ['wasserversorgung', 'entwaesserung']).is('benutzer_id', null);
    if (arten.error) throw new Error(`Kostenarten: ${arten.error.message}`);
    const id = new Map((arten.data as { id: string; code: string }[]).map((a) => [a.code, a.id]));
    wasserId = id.get('wasserversorgung')!;
    abwasserId = id.get('entwaesserung')!;

    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId,
    }).select('id').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    const kopf = await clients.a!.from('eigene_abrechnung').insert({
      benutzer_id: konten.a.id, beleg_id: beleg.data.id, objekt_id: objektId,
      zeitraum_von: '2026-01-01', zeitraum_bis: '2026-12-31',
    }).select('id').single();
    if (kopf.error) throw new Error(`Abrechnung: ${kopf.error.message}`);

    // Die Sammelzeile auf dem neuen Weg, und eine Zeile auf dem alten, die
    // ihre Kostenart nur in `kostenart_id` traegt. Beide unter den
    // Zugriffsregeln des Nutzers.
    const zeilen = await clients.a!.from('eigene_abrechnung_position').insert([
      {
        benutzer_id: konten.a.id, eigene_abrechnung_id: kopf.data.id,
        kostenart_text: 'Frisch- und Abwasser', schluessel: 'personen',
      },
      {
        benutzer_id: konten.a.id, eigene_abrechnung_id: kopf.data.id,
        kostenart_text: 'Müllabfuhr', kostenart_id: muellId, schluessel: 'wohnflaeche',
      },
    ]).select('id, kostenart_text');
    if (zeilen.error) throw new Error(`Zeilen: ${zeilen.error.message}`);
    const sammel = (zeilen.data as { id: string; kostenart_text: string }[])
      .find((z) => z.kostenart_text === 'Frisch- und Abwasser')!.id;
    const zugeordnet = await clients.a!.from('eigene_abrechnung_position_kostenart').insert([
      { benutzer_id: konten.a.id, eigene_abrechnung_position_id: sammel, kostenart_id: wasserId },
      { benutzer_id: konten.a.id, eigene_abrechnung_position_id: sammel, kostenart_id: abwasserId },
    ]);
    if (zugeordnet.error) throw new Error(`Zuordnung: ${zugeordnet.error.message}`);
  });

  it('der Vorschlag nennt beide Kostenarten der Sammelzeile', async () => {
    const vorschlag = await praxisvorschlag(angemeldetA(), objektId, 2026);
    if (!('ok' in vorschlag) || !vorschlag.ok) throw new Error(`Absage: ${JSON.stringify(vorschlag)}`);
    const sammel = vorschlag.zeilen.find((z) => z.kostenartText === 'Frisch- und Abwasser')!;
    expect(sammel.kostenartCodes).toEqual(['entwaesserung', 'wasserversorgung']);
    expect(sammel.kostenartCode).toBeNull();
    expect(sammel.schluessel).toBe('personen');
  });

  it('eine Zeile vom alten Weg behaelt ihre Kostenart', async () => {
    const vorschlag = await praxisvorschlag(angemeldetA(), objektId, 2026);
    if (!('ok' in vorschlag) || !vorschlag.ok) throw new Error('Absage');
    const alt = vorschlag.zeilen.find((z) => z.kostenartText === 'Müllabfuhr')!;
    expect(alt.kostenartCodes).toEqual(['muellbeseitigung']);
    expect(alt.kostenartCode).toBe('muellbeseitigung');
  });

  it('die Uebernahme nimmt dieselbe Kostenart mit demselben Schluessel einmal', async () => {
    const zeile = (begruendung: string): PraxiszeileEingang => ({
      kostenart_code: 'wasserversorgung', schluessel: 'personen',
      herkunft: 'eigene_abrechnung', begruendung,
    });
    const antwort = await uebernimmPraxis(angemeldetA(), objektId, {
      jahr: 2026, zeilen: [zeile('Aus „Frisch- und Abwasser“.'), zeile('Aus „Wasser“.')],
    });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.zeilen).toBe(1);

    const gelesen = await clients.a!.from('umlagepraxis').select('begruendung')
      .eq('objekt_id', objektId).eq('kostenart_id', wasserId).eq('gilt_ab_jahr', 2026);
    expect(gelesen.data).toEqual([{ begruendung: 'Aus „Frisch- und Abwasser“.' }]);
  });
});


// --- Mit Datenbank: ohne Karte uebernommen, in der Umlage bestaetigt ----------
//
// ADR 0206 fuer die eigene Abrechnung (ADR 0216): das klar gelesene Blatt
// wird ohne Karte uebernommen und bleibt ungeprueft, die Umlage zeigt seine
// gespeicherten Werte (Issue #476), und ihre Bestaetigung prueft das Blatt mit.
// Ein eigenes Jahr, 2027: die Bloecke oben belegen 2024 bis 2026.

const KLAR = { gesucht: true, gefunden: true, treffer: 1, von: 0, bis: 8, minimum: 0.97, mittel: 0.98, woerter: 2 };

describe.runIf(laufen)('Ohne Karte uebernommen, in der Umlage bestaetigt (ADR 0206, ADR 0216)', () => {
  let blattId = '';

  beforeAll(async () => {
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
    }).select('id').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    blattId = beleg.data.id;

    const lesung = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konten.a.id, beleg_id: blattId, herkunft: 'modell', konfidenz: 1,
      vorschlag: {
        form: 'eigene_abrechnung', istEigeneAbrechnung: true, ausgang: 'vollstaendig', fehlend: [],
        absender: null, objektStrasse: 'Praxisweg', objektHausnummer: '3', objektPlz: '10115', objektOrt: 'Berlin',
        einheitBezeichnung: null, von: '2027-01-01', bis: '2027-12-31', erstelltAm: null,
        gesamtflaecheHundertstel: null, gesamtPersonenHundertstel: null, einheitenGesamt: null,
        bezugsgroesseEinheitHundertstel: null, vorauszahlungCent: null, saldoCent: null,
        kostenarten: [{
          text: 'Entwässerung', gesamtCent: 50_000, schluesselText: 'Fläche', grundanteilHundertstel: null,
          bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 12_000,
        }],
        saldoprobe: null, befunde: [], konfidenz: 1,
      },
      verankerung: {
        objekt_strasse: KLAR, objekt_hausnummer: KLAR, objekt_plz: KLAR, objekt_ort: KLAR,
        abrechnungszeitraum: KLAR, 'kostenart.1': KLAR,
      },
      gelesen: { dokumentart: 'eigene_abrechnung' },
    }).select('id').single();
    if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
  });

  const eingang: AbrechnungUebernahmeeingabe = {
    objekt_id: '', einheit_id: null, zeitraum_von: '2027-01-01', zeitraum_bis: '2027-12-31',
    positionen: [{
      kostenart_text: 'Entwässerung', kostenart_code: 'entwaesserung', schluessel_text: 'Fläche',
      schluessel: 'wohnflaeche', grundanteil_hundertstel: null, gesamt_cent: 50_000, betrag_einheit_cent: 12_000,
      bezugsgroesse_text: null,
    }],
    angesehen: false,
  };

  it('uebernimmt ohne Karte, vermerkt es und sperrt ein zweites Mal', async () => {
    const antwort = await uebernimmAbrechnung(angemeldetA(), blattId, { ...eingang, objekt_id: objektId });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.angesehen).toBe(false);

    const beleg = await clients.a!.from('beleg')
      .select('vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', blattId).single();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(false);
    expect(beleg.data!.automatisch_uebernommen_am).not.toBeNull();

    const abgleich = await clients.a!.from('feldabgleich').select('feld, angesehen').eq('beleg_id', blattId);
    expect(abgleich.data!.map((z) => [z.feld, z.angesehen]).sort())
      .toEqual([['zeitraum_bis', false], ['zeitraum_von', false]]);

    const nochmal = await uebernimmAbrechnung(angemeldetA(), blattId, { ...eingang, objekt_id: objektId, angesehen: true });
    expect('ok' in nochmal && nochmal.ok ? 'ok' : (nochmal as { code: string }).code).toBe('bereits_bestaetigt');
  });

  it('die Umlage zeigt die gespeicherten Werte und sagt, dass das Blatt ungeprueft ist', async () => {
    const vorschlag = await praxisvorschlag(angemeldetA(), objektId, 2027);
    if (!('ok' in vorschlag) || !vorschlag.ok) throw new Error(`Absage: ${JSON.stringify(vorschlag)}`);
    expect(vorschlag.eckdaten).toHaveLength(1);
    expect(vorschlag.eckdaten![0]).toMatchObject({
      beleg_id: blattId, zeitraum_von: '2027-01-01', zeitraum_bis: '2027-12-31', uebernahme: 'ungeprueft',
      positionen: [{
        kostenart_text: 'Entwässerung', kostenart_codes: ['entwaesserung'], schluessel: 'wohnflaeche',
        gesamt_cent: 50_000, betrag_einheit_cent: 12_000,
      }],
    });
  });

  it('ihre Bestaetigung prueft das Blatt mit und haelt fest, dass jetzt jemand hingesehen hat', async () => {
    const zeilen = [{
      kostenart_code: 'entwaesserung', schluessel: 'wohnflaeche' as const, herkunft: 'eigene_abrechnung' as const,
      quelle_beleg_id: blattId, begruendung: 'So steht es auf dem Blatt.',
    }];

    /* Durchsicht von #509: bestaetigt wird nur, was die Anfrage als gesehen
       nennt. Ohne Liste keines, und eine fremde Kennung wird uebergangen. */
    const ohneListe = await uebernimmPraxis(angemeldetA(), objektId, { jahr: 2027, zeilen });
    if (!('ok' in ohneListe) || !ohneListe.ok) throw new Error(`Absage: ${JSON.stringify(ohneListe)}`);
    expect(ohneListe.bestaetigte_blaetter).toEqual([]);
    const noch = await clients.a!.from('beleg').select('vom_nutzer_geprueft').eq('id', blattId).single();
    expect(noch.data!.vom_nutzer_geprueft).toBe(false);

    const antwort = await uebernimmPraxis(angemeldetA(), objektId, {
      jahr: 2027, zeilen, gesehene_blaetter: [blattId, '00000000-0000-4000-8000-000000000000'],
    });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.bestaetigte_blaetter).toEqual([blattId]);

    const beleg = await clients.a!.from('beleg').select('vom_nutzer_geprueft').eq('id', blattId).single();
    expect(beleg.data!.vom_nutzer_geprueft).toBe(true);
    const zweiter = await clients.a!.from('feldabgleich').select('feld, eingegeben, ausgang')
      .eq('beleg_id', blattId).eq('angesehen', true);
    expect(zweiter.data!.find((z) => z.feld === 'zeitraum_von'))
      .toMatchObject({ eingegeben: '2027-01-01', ausgang: 'bestaetigt' });

    const danach = await praxisvorschlag(angemeldetA(), objektId, 2027);
    if (!('ok' in danach) || !danach.ok) throw new Error('Absage');
    expect(danach.eckdaten![0].uebernahme).toBe('geprueft');
  });

  it('berichtigt nach der Bestaetigung einzelne Werte, ohne etwas zu bestaetigen (ADR 0240)', async () => {
    const antwort = await berichtigeAbrechnung(angemeldetA(), blattId, {
      saldo_cent: 3_100,
      positionen: [{ kostenart_text: 'Entwässerung', betrag_einheit_cent: 12_400 }],
    });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.geaendert).toEqual(['saldo_cent', 'position.Entwässerung.betrag_einheit_cent']);
    expect(antwort.uebernahme).toBe('geprueft');

    const vorschlag = await praxisvorschlag(angemeldetA(), objektId, 2027);
    if (!('ok' in vorschlag) || !vorschlag.ok) throw new Error('Absage');
    expect(vorschlag.eckdaten![0]).toMatchObject({
      saldo_cent: 3_100, positionen: [{ gesamt_cent: 50_000, betrag_einheit_cent: 12_400 }],
    });

    const abgleich = await clients.a!.from('feldabgleich')
      .select('feld, vorgeschlagen, eingegeben, ausgang, angesehen')
      .eq('beleg_id', blattId).eq('feld', 'position.Entwässerung.betrag_einheit_cent');
    expect(abgleich.data).toEqual([{
      feld: 'position.Entwässerung.betrag_einheit_cent', vorgeschlagen: '12000', eingegeben: '12400',
      ausgang: 'korrigiert', angesehen: true,
    }]);
  });

  it('weist eine Berichtigung ab, die nichts Uebernommenes trifft', async () => {
    const leer = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, dokumentart: 'eigene_abrechnung',
    }).select('id').single();
    if (leer.error) throw new Error(`Beleg: ${leer.error.message}`);
    const antwort = await berichtigeAbrechnung(angemeldetA(), leer.data.id, { saldo_cent: 1 });
    expect('ok' in antwort && antwort.ok ? 'ok' : (antwort as { code: string }).code).toBe('zustand_unmoeglich');
  });
});

describe.runIf(laufen)('Der Verbrauchsanteil aus der Messdienstabrechnung (ADR 0241)', () => {
  let paketId = '';

  beforeAll(async () => {
    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, dokumentart: 'messdienstabrechnung',
    }).select('id').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    paketId = beleg.data.id;
    const lesung = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konten.a.id, beleg_id: paketId, herkunft: 'modell', konfidenz: 1,
      gelesen: {
        dokumentart: 'messdienstabrechnung', abrechnungszeitraum_bis: '2026-02-28',
        verteilerschluessel: [{ kostenart_text: 'Heizung', schluessel_text: 'davon 50 % Grundkosten', grundanteil_prozent: '50' }],
      },
    });
    if (lesung.error) throw new Error(`Lesung: ${lesung.error.message}`);
    const objekt = await dienst!.from('objekt').update({ verbrauchsanteil_heizung: 0.7 }).eq('id', objektId);
    if (objekt.error) throw new Error(`Objekt: ${objekt.error.message}`);
  });

  it('schlaegt den Anteil vor und meldet die Abweichung, ohne etwas zu schreiben', async () => {
    const vorschlag = await verbrauchsanteilVorschlag(angemeldetA(), objektId);
    if (!vorschlag.ok) throw new Error(`Absage: ${JSON.stringify(vorschlag)}`);
    expect(vorschlag.heizung).toMatchObject({
      am_objekt_hundertstel: 7_000,
      vorschlag: { beleg_id: paketId, art: 'messdienstabrechnung', verbrauch_hundertstel: 5_000 },
    });
    expect(vorschlag.heizung.offener_punkt).toContain('am Objekt stehen 70 %');
    expect(vorschlag.warmwasser.vorschlag).toBeNull();
  });

  it('uebernimmt auf Handlung, mit der Zahl vom Server', async () => {
    const antwort = await uebernimmVerbrauchsanteil(angemeldetA(), objektId, { art: 'heizung', beleg_id: paketId });
    if (!antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.verbrauch_hundertstel).toBe(5_000);
    const objekt = await clients.a!.from('objekt').select('verbrauchsanteil_heizung').eq('id', objektId).single();
    expect(Number(objekt.data!.verbrauchsanteil_heizung)).toBe(0.5);

    const danach = await verbrauchsanteilVorschlag(angemeldetA(), objektId);
    if (!danach.ok) throw new Error('Absage');
    expect(danach.heizung.offener_punkt).toBeNull();

    const fremd = await uebernimmVerbrauchsanteil(angemeldetA(), objektId, { art: 'warmwasser', beleg_id: paketId });
    expect(fremd.ok ? 'ok' : fremd.code).toBe('falsche_art');
  });
});

// --- Mit Datenbank: das Objekt einer uebernommenen Abrechnung wechselt -------
//
// ADR 0263, Issue #570. Ein eigenes Jahr, 2028: die Bloecke oben belegen 2023
// bis 2027. Die Abrechnung ist ohne Datei angelegt; dass die Datei mitzieht,
// misst der Nachbau oben.

describe.runIf(laufen)('Das Objekt einer uebernommenen Abrechnung wechselt (ADR 0263)', () => {
  let hausB = '';
  let wohnungA = '';
  let wohnungB = '';
  let blattId = '';
  let seiteId = '';
  let grundsteuerId = '';

  beforeAll(async () => {
    const art = await dienst!.from('kostenart')
      .select('id').eq('code', 'grundsteuer').is('benutzer_id', null).single();
    if (art.error) throw new Error(`Kostenart: ${art.error.message}`);
    grundsteuerId = art.data.id;

    const haus = await dienst!.from('objekt').insert({
      benutzer_id: konten.a.id, bezeichnung: 'Haus B', strasse: 'Zielweg',
      hausnummer: '9', plz: '10115', ort: 'Berlin', heizungsart: 'zentral_gas',
    }).select('id').single();
    if (haus.error) throw new Error(`Objekt B: ${haus.error.message}`);
    hausB = haus.data.id;

    const wohnungen = await dienst!.from('einheit').insert([
      { benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'EG', wohnflaeche_m2: 70 },
      { benutzer_id: konten.a.id, objekt_id: hausB, bezeichnung: '1. OG', wohnflaeche_m2: 80 },
    ]).select('id, objekt_id');
    if (wohnungen.error) throw new Error(`Einheiten: ${wohnungen.error.message}`);
    wohnungA = wohnungen.data.find((w) => w.objekt_id === objektId)!.id;
    wohnungB = wohnungen.data.find((w) => w.objekt_id === hausB)!.id;

    const beleg = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: true,
    }).select('id').single();
    if (beleg.error) throw new Error(`Beleg: ${beleg.error.message}`);
    blattId = beleg.data.id;
    const seite = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, teil_von: blattId, seite: 2,
    }).select('id').single();
    if (seite.error) throw new Error(`Seite: ${seite.error.message}`);
    seiteId = seite.data.id;

    const kopf = await clients.a!.from('eigene_abrechnung').insert({
      benutzer_id: konten.a.id, beleg_id: blattId, objekt_id: objektId, einheit_id: wohnungA,
      zeitraum_von: '2028-01-01', zeitraum_bis: '2028-12-31', versandt_am: '2029-08-17',
    });
    if (kopf.error) throw new Error(`Abrechnung: ${kopf.error.message}`);

    // Eine Praxiszeile aus diesem Blatt, und eine derselben Kostenart aus
    // einem anderen Jahr ohne Quelle: die bleibt (Punkt 4).
    const praxis = await dienst!.from('umlagepraxis').insert([
      {
        benutzer_id: konten.a.id, objekt_id: objektId, kostenart_id: grundsteuerId, gilt_ab_jahr: 2028,
        schluessel: 'wohnflaeche', herkunft: 'eigene_abrechnung', quelle_beleg_id: blattId,
        begruendung: 'So stand es auf der Abrechnung.',
      },
      {
        benutzer_id: konten.a.id, objekt_id: objektId, kostenart_id: grundsteuerId, gilt_ab_jahr: 2027,
        schluessel: 'wohnflaeche', herkunft: 'vermieter', begruendung: 'Selbst festgelegt.',
      },
    ]);
    if (praxis.error) throw new Error(`Praxis: ${praxis.error.message}`);
  });

  it('weist eine Einheit des alten Objekts am neuen ab', async () => {
    const antwort = await berichtigeAbrechnung(angemeldetA(), blattId, { objekt_id: hausB, einheit_id: wohnungA });
    expect('ok' in antwort && antwort.ok ? 'ok' : (antwort as { code: string }).code).toBe('angaben_unvollstaendig');
  });

  it('zieht Abrechnung und Seiten um und laesst die Praxis aus diesem Blatt beim alten Objekt wegfallen', async () => {
    const antwort = await berichtigeAbrechnung(angemeldetA(), blattId, { objekt_id: hausB, einheit_id: wohnungB });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.geaendert).toEqual(['objekt_id', 'einheit_id']);
    expect(antwort.praxis_weggefallen).toBe(1);

    const ea = await clients.a!.from('eigene_abrechnung').select('objekt_id, einheit_id').eq('beleg_id', blattId).single();
    expect(ea.data).toEqual({ objekt_id: hausB, einheit_id: wohnungB });
    const belege = await clients.a!.from('beleg').select('id, objekt_id, vom_nutzer_geprueft').in('id', [blattId, seiteId]);
    expect(belege.data!.map((b) => b.objekt_id)).toEqual([hausB, hausB]);
    expect(belege.data!.find((b) => b.id === blattId)!.vom_nutzer_geprueft).toBe(true);

    const praxis = await clients.a!.from('umlagepraxis').select('gilt_ab_jahr, quelle_beleg_id')
      .eq('objekt_id', objektId).eq('kostenart_id', grundsteuerId);
    expect(praxis.data).toEqual([{ gilt_ab_jahr: 2027, quelle_beleg_id: null }]);
    // Beim neuen Objekt entsteht nichts (Punkt 6).
    const dort = await clients.a!.from('umlagepraxis').select('id').eq('objekt_id', hausB);
    expect(dort.data).toEqual([]);

    const wegfall = await clients.a!.from('umlagepraxis_wegfall')
      .select('objekt_id, kostenart_id, gilt_ab_jahr, schluessel, beleg_id, neues_objekt_id').eq('beleg_id', blattId);
    expect(wegfall.data).toEqual([{
      objekt_id: objektId, kostenart_id: grundsteuerId, gilt_ab_jahr: 2028, schluessel: 'wohnflaeche',
      beleg_id: blattId, neues_objekt_id: hausB,
    }]);

    const abgleich = await clients.a!.from('feldabgleich').select('feld, vorgeschlagen, eingegeben, angesehen')
      .eq('beleg_id', blattId).eq('feld', 'objekt_id');
    expect(abgleich.data).toEqual([{ feld: 'objekt_id', vorgeschlagen: objektId, eingegeben: hausB, angesehen: true }]);
  });

  it('die Pruefung des alten Objekts nennt den Wegfall, bis die Kostenart wieder eine Praxis hat', async () => {
    const hinweise = await ladeWegfallhinweise(angemeldetA(), objektId);
    if (!Array.isArray(hinweise)) throw new Error(`Absage: ${JSON.stringify(hinweise)}`);
    expect(hinweise.map((h) => h.meldung)).toEqual([
      'Die Verteilung für Grundsteuer wurde zurückgesetzt, weil die Abrechnung vom 17.08.2029 jetzt zum '
        + 'Objekt „Haus B“ gehört. Legen Sie die Verteilerschlüssel neu fest.',
    ]);
    expect(await ladeWegfallhinweise(angemeldetA(), hausB)).toEqual([]);

    const neu = await uebernimmPraxis(angemeldetA(), objektId, {
      jahr: 2028,
      zeilen: [{ kostenart_code: 'grundsteuer', schluessel: 'wohnflaeche', herkunft: 'vermieter', begruendung: 'Neu festgelegt.' }],
    });
    if (!('ok' in neu) || !neu.ok) throw new Error(`Absage: ${JSON.stringify(neu)}`);
    expect(await ladeWegfallhinweise(angemeldetA(), objektId)).toEqual([]);
  });
});

// ADR 0272, Issue #632: zwei Abrechnungen derselben Einheit im selben
// Abrechnungszeitraum, eine je Mieter.
describe('Abrechnung je Nutzungszeitraum (ADR 0272)', () => {
  const jahr = { zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31' };

  it('Vormieter und Nachmieter stehen einander nicht im Weg, zwei ganze Jahre schon', () => {
    const vor = { ...jahr, nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30' };
    const nach = { ...jahr, nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' };
    const ganz = { ...jahr, nutzung_von: null, nutzung_bis: null };
    expect(stehenImWeg(vor, nach)).toBe(false);
    expect(stehenImWeg(vor, ganz)).toBe(true);
    expect(stehenImWeg(ganz, ganz)).toBe(true);
    expect(stehenImWeg(vor, { ...vor, nutzung_von: '2024-06-30', nutzung_bis: '2024-12-31' })).toBe(true);
    // Ein anderer Abrechnungszeitraum steht nie im Weg, wie in Migration 0086.
    expect(stehenImWeg(ganz, { zeitraum_von: '2024-07-01', zeitraum_bis: '2025-06-30', nutzung_von: null, nutzung_bis: null }))
      .toBe(false);
  });

  it('prueft den Nutzungszeitraum: beide oder keiner, echt, im Abrechnungszeitraum', () => {
    expect(nutzungsmaengel(null, null, '2024-01-01', '2024-12-31')).toEqual([]);
    expect(nutzungsmaengel('2024-07-01', '2024-12-31', '2024-01-01', '2024-12-31')).toEqual([]);
    expect(nutzungsmaengel('2024-07-01', null, '2024-01-01', '2024-12-31'))
      .toEqual(['Der Nutzungszeitraum braucht Anfang und Ende, oder bleibt ganz leer.']);
    expect(nutzungsmaengel('2024-07-01', '2024-04-31', '2024-01-01', '2024-12-31'))
      .toEqual(['Der Nutzungszeitraum ist kein Zeitraum.']);
    expect(nutzungsmaengel('2024-09-01', '2024-07-01', '2024-01-01', '2024-12-31'))
      .toEqual(['Das Ende des Nutzungszeitraums liegt vor seinem Anfang.']);
    expect(nutzungsmaengel('2023-12-01', '2024-06-30', '2024-01-01', '2024-12-31'))
      .toEqual(['Der Nutzungszeitraum liegt nicht im Abrechnungszeitraum.']);
    expect(abrechnungsmaengel(blatt({ zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', nutzung_von: '2025-01-01', nutzung_bis: '2025-02-01' })))
      .toEqual(['Der Nutzungszeitraum liegt nicht im Abrechnungszeitraum.']);
  });

  it('nennt in der Absage die vorhandene Abrechnung und beide Wege', () => {
    const satz = abrechnungSchonDa({ ...jahr, nutzung_von: '2024-01-01', nutzung_bis: '2024-06-30', dateiname: 'BKA 2024 Meier.pdf' });
    expect(satz).toBe(
      'Für diese Einheit ist für den Nutzungszeitraum 01.01.2024 bis 30.06.2024 schon eine Abrechnung übernommen '
        + '(„BKA 2024 Meier.pdf“). Ist diese hier eine berichtigte Fassung, nehmen Sie die Übernahme der alten zurück. '
        + 'Gehört sie zu einem anderen Mieter, tragen Sie seinen Nutzungszeitraum ein.',
    );
    expect(abrechnungSchonDa({ ...jahr, nutzung_von: null, nutzung_bis: null, dateiname: null }))
      .toContain('für den Zeitraum 01.01.2024 bis 31.12.2024 schon eine Abrechnung übernommen.');
  });

  it('Berichtigung: ein Nutzungszeitraum neben dem des Vormieters geht durch', async () => {
    const n = nachbau(bestand({ kollision: true, kollisionNutzung: ['2024-01-01', '2024-06-30'] }));
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' });
    expect('ok' in antwort && antwort.ok).toBe(true);
    const geschrieben = n.geschrieben().find((a) => a.tabelle === 'eigene_abrechnung')!;
    expect(geschrieben.daten).toEqual({ nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' });
  });

  it('Berichtigung: ein ueberschneidender Nutzungszeitraum wird vorher abgewiesen, geschrieben wird nichts', async () => {
    const n = nachbau(bestand({ kollision: true, kollisionNutzung: ['2024-01-01', '2024-06-30'] }));
    const antwort = await berichtigeAbrechnung(n.angemeldet, KOPF, { nutzung_von: '2024-06-01', nutzung_bis: '2024-12-31' });
    expect('ok' in antwort && antwort.ok ? 'ok' : (antwort as { code: string }).code).toBe('ueberschneidung');
    expect((antwort as { meldung: string }).meldung).toContain('Nutzungszeitraum 01.01.2024 bis 30.06.2024');
    expect(n.geschrieben()).toEqual([]);
  });

  it('Berichtigung: nur ein Ende des Nutzungszeitraums ist ein Mangel', () => {
    const bisher = {
      objekt_id: HAUS_A, einheit_id: WOHNUNG_A, ...jahr, vorauszahlung_cent: null, saldo_cent: null, positionen: [],
    };
    expect(berichtigungsmaengel(bisher, { nutzung_von: '2024-07-01' }))
      .toEqual(['Der Nutzungszeitraum wird mit Anfang und Ende berichtigt.']);
    expect(berichtigungsmaengel({ ...bisher, nutzung_von: '2024-07-01', nutzung_bis: '2024-12-31' }, { zeitraum_bis: '2024-09-30' }))
      .toEqual(['Der Nutzungszeitraum liegt nicht im Abrechnungszeitraum.']);
  });
});


// --- Nach dem Lesen uebernommen, ADR 0279 (Issues #656, #621, #622, #657) -----
//
// Am Ende der Datei, mit Absicht: `nachDemLesen` versucht jede noch nicht
// uebernommene eigene Abrechnung derselben Station, und die Blaetter der
// Faelle oben sollen dann schon ihren Stand haben.

describe.runIf(laufen)('Nach dem Lesen uebernommen (ADR 0279)', () => {
  let mitHaus = '';
  let ohneHaus = '';
  let dgRechts = '';

  /** Eine Lesung wie im Testlauf vom 2026-10-04, mit erfundenem Absender. */
  function lesung(beleg: string, jahr: number) {
    return {
      benutzer_id: konten.a.id, beleg_id: beleg, herkunft: 'modell', konfidenz: 1,
      vorschlag: {
        form: 'eigene_abrechnung', istEigeneAbrechnung: true, ausgang: 'vollstaendig', fehlend: [],
        absender: 'Beispiel Verwaltung GmbH',
        objektStrasse: 'Praxisweg', objektHausnummer: '3', objektPlz: '10115', objektOrt: 'Berlin',
        einheitBezeichnung: 'DG rechts', von: `${jahr}-01-01`, bis: `${jahr}-12-31`, erstelltAm: null,
        gesamtflaecheHundertstel: null, gesamtPersonenHundertstel: null, einheitenGesamt: 1,
        bezugsgroesseEinheitHundertstel: null,
        gesamtkostenCent: 440_344, vorauszahlungCent: 300_000, saldoCent: 140_344,
        kostenarten: [
          { text: 'Grundsteuer', gesamtCent: 23_078, schluesselText: 'Direktzuord.', grundanteilHundertstel: null,
            bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 23_078 },
          { text: 'Frisch- und Abwasser', gesamtCent: 400_000, schluesselText: 'Fläche', grundanteilHundertstel: null,
            bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 400_470 },
          { text: 'Straßenreinigung', gesamtCent: 16_796, schluesselText: 'Fläche', grundanteilHundertstel: null,
            bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 16_796 },
          { text: 'Heizung', gesamtCent: 280_363, schluesselText: 'Direktzuord.', grundanteilHundertstel: null,
            bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 280_363 },
        ],
        saldoprobe: null, befunde: [], konfidenz: 1,
      },
      // Die Zeilen schwach wie die Tabelle im Testlauf; der Kopf klar.
      verankerung: {
        objekt_strasse: KLAR, objekt_hausnummer: KLAR, objekt_plz: KLAR, objekt_ort: KLAR,
        abrechnungszeitraum: KLAR, gesamtkosten: KLAR, vorauszahlung: KLAR, saldo: KLAR,
        'kostenart.1': { ...KLAR, minimum: 0.62 }, 'kostenart.2': { ...KLAR, minimum: 0.62 },
        'kostenart.3': { ...KLAR, minimum: 0.62 }, 'kostenart.4': { ...KLAR, minimum: 0.62 },
      },
      gelesen: { dokumentart: 'eigene_abrechnung' },
    };
  }

  beforeAll(async () => {
    // Die Wohnung des Blattes, ueber die gelesene Bezeichnung gefunden
    // (ADR 0280, Punkt 6). Das Haus hat schon eine aus dem Fall zu ADR 0263.
    const w = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, bezeichnung: 'DG rechts', wohnflaeche_m2: 80,
    }).select('id').single();
    if (w.error) throw new Error(`Einheit: ${w.error.message}`);
    dgRechts = w.data.id;

    // Ohne Station gelesen und schon zusammengefuegt (ADR 0362): erst dann
    // wird nach dem Lesen uebernommen.
    const a = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: objektId, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
      anschluss_grund: 'zusammengefuegt',
    }).select('id').single();
    if (a.error) throw new Error(`Beleg: ${a.error.message}`);
    mitHaus = a.data.id;
    // Wie in der Einrichtung: ohne Haus abgelegt, die Anschrift steht auf dem
    // Blatt (ADR 0204).
    const b = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: null, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
      anschluss_grund: 'zusammengefuegt',
    }).select('id').single();
    if (b.error) throw new Error(`Beleg: ${b.error.message}`);
    ohneHaus = b.data.id;
    for (const [id, jahr] of [[mitHaus, 2029], [ohneHaus, 2028]] as const) {
      const l = await dienst!.from('beleg_extraktion').insert(lesung(id, jahr)).select('id').single();
      if (l.error) throw new Error(`Lesung: ${l.error.message}`);
    }
  });

  it('uebernimmt nach dem Lesen ohne Karte, auch das Blatt ohne Haus, und sagt, was darauf steht', async () => {
    const { stand, alle, uebernommen } = await nachDemLesen(angemeldetA(), mitHaus);
    expect(stand).toMatchObject({ beleg_id: mitHaus, uebernahme: 'ungeprueft', karte_gruende: [] });
    // Je Blatt eine Zeile: die eben gelesene zuerst, dann die mit uebernommene.
    expect(alle.map((a) => a.beleg_id)).toEqual([mitHaus, ohneHaus]);
    expect(alle.every((a) => a.zusammenfassung?.ohne_karte === true)).toBe(true);
    expect(stand!.zusammenfassung).toMatchObject({
      jahr: '2029', haus: 'Praxisweg 3', gesamtkosten_cent: 440_344, vorauszahlung_cent: 300_000,
      saldo_cent: 140_344, ohne_karte: true,
    });
    expect(stand!.zusammenfassung!.satz).toMatch(/^Alle Angaben wurden zuverlässig gelesen\. Die Betriebskostenabrechnung 2029 für Praxisweg 3, /);
    expect(stand!.zusammenfassung!.satz).toContain('summierte sich auf 4.403,44 €. Nach 3.000 € Vorauszahlungen blieb eine Nachzahlung von 1.403,44 €.');
    // Die eben gelesene und, weil keines mehr ungelesen ist, die andere offene.
    expect(uebernommen.map((u) => u.beleg_id)).toEqual(expect.arrayContaining([mitHaus, ohneHaus]));
    expect(uebernommen.every((u) => u.angesehen === false)).toBe(true);

    const blatt = await clients.a!.from('beleg')
      .select('objekt_id, vom_nutzer_geprueft, automatisch_uebernommen_am').eq('id', ohneHaus).single();
    expect(blatt.data).toMatchObject({ objekt_id: objektId, vom_nutzer_geprueft: false });
    expect(blatt.data!.automatisch_uebernommen_am).not.toBeNull();
  });

  it('deutet "Direktzuord." schon bei der Uebernahme ohne Karte (#784)', async () => {
    const vorschlag = await abrechnungsvorschlag(angemeldetA(), mitHaus);
    if (!vorschlag.ok) throw new Error(`Absage: ${JSON.stringify(vorschlag)}`);
    expect(vorschlag.uebernahme).toBe('ungeprueft');
    expect(vorschlag.gespeichert?.positionen.map((p) => [p.kostenart_text, p.kostenart_codes, p.schluessel])).toEqual([
      // Bis zum 2026-10-07 beide null, "fuer die Umlage", die es seit
      // ADR 0293 nicht mehr gibt. Jetzt nach der Regel der Umlage (ADR 0280,
      // Punkt 6): die Wohnung, und die Heizung "laut Messdienst".
      ['Grundsteuer', ['grundsteuer'], 'direktzuordnung'],
      // ADR 0286: die erkannten Kostenarten der Sammelzeile vorangekreuzt.
      ['Frisch- und Abwasser', ['entwaesserung', 'wasserversorgung'], 'wohnflaeche'],
      ['Straßenreinigung', ['strassenreinigung'], 'wohnflaeche'],
      ['Heizung', ['heizung'], 'externe_abrechnung'],
    ]);
  });

  it('ein zweites Lesen uebernimmt nichts noch einmal', async () => {
    const { stand, uebernommen } = await nachDemLesen(angemeldetA(), mitHaus);
    expect(uebernommen).toEqual([]);
    expect(stand?.uebernahme).toBe('ungeprueft');
    const zeilen = await clients.a!.from('eigene_abrechnung').select('id').eq('beleg_id', mitHaus);
    expect(zeilen.data).toHaveLength(1);
  });

  /* Durchsicht 1 zu E2, Punkt 5: ohne Wohnung griff keine
     Ueberschneidungspruefung, und dieselbe Abrechnung als andere Datei wurde
     ein zweites Mal uebernommen. */
  it('uebernimmt dieselbe Abrechnung als andere Datei nicht ein zweites Mal', async () => {
    const d = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: null, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
      anschluss_grund: 'zusammengefuegt',
    }).select('id').single();
    if (d.error) throw new Error(`Beleg: ${d.error.message}`);
    const l = await dienst!.from('beleg_extraktion').insert(lesung(d.data.id, 2029)).select('id').single();
    if (l.error) throw new Error(`Lesung: ${l.error.message}`);

    const { stand, uebernommen } = await nachDemLesen(angemeldetA(), d.data.id);
    expect(uebernommen.map((u) => u.beleg_id)).not.toContain(d.data.id);
    expect(stand).toMatchObject({ uebernahme: 'nicht_uebernommen', karte_gruende: ['abrechnung_schon_da'] });
    expect(stand!.karte_hinweis).toMatch(/schon eine Abrechnung übernommen/);
    const zeilen = await clients.a!.from('eigene_abrechnung').select('id').eq('beleg_id', d.data.id);
    expect(zeilen.data).toHaveLength(0);
  });

  /* Issue #621: nach dem Uebernehmen zeigt der Vorschlag das Gespeicherte. */
  it('zeigt nach einer Berichtigung die gespeicherten Werte, nicht wieder die gelesenen', async () => {
    const b = await berichtigeAbrechnung(angemeldetA(), mitHaus, { saldo_cent: 140_000 });
    if (!('ok' in b) || !b.ok) throw new Error(`Absage: ${JSON.stringify(b)}`);
    const vorschlag = await abrechnungsvorschlag(angemeldetA(), mitHaus);
    if (!vorschlag.ok) throw new Error('Absage');
    expect(vorschlag.saldo_cent).toBe(140_344);
    expect(vorschlag.gespeichert?.saldo_cent).toBe(140_000);
    // Der Satz auch (Durchsicht 1, Punkt 6), und ohne "zuverlaessig gelesen".
    expect(vorschlag.zusammenfassung).toMatchObject({ saldo_cent: 140_000, ohne_karte: false });
    expect(vorschlag.zusammenfassung!.satz).not.toMatch(/zuverlässig/);
  });

  /* Issue #622, seit ADR 0389 (#918, Notiz 37): die Antwort zum Absender gilt
     je Name, in jeder Abrechnung dieses Absenders. */
  it('merkt „meine Hausverwaltung“ je Absender, fragt danach in keiner Abrechnung, und nach dem Entfernen wieder', async () => {
    const vorher = await abrechnungsvorschlag(angemeldetA(), mitHaus);
    if (!vorher.ok) throw new Error('Absage');
    expect(vorher.absender_wie_profil).toBe(false);
    expect(vorher.absender_geklaert).toBe(false);
    expect(vorher.absender_abgleich).toMatchObject({ ergebnis: 'unterschied', gelesen: 'Beispiel Verwaltung GmbH', rolle: null });
    const frage = vorher.befunde.find((b) => b.art === 'abrechnung_anderer_absender');
    expect(frage?.schluessel).toBe('abrechnung_anderer_absender|beispiel verwaltung gmbh');

    const antwort = await beantworteHinweis(angemeldetA(), mitHaus, { schluessel: frage!.schluessel, antwort: 'hausverwaltung' });
    if (!antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.name).toMatchObject({ name: 'Beispiel Verwaltung GmbH', rolle: 'hausverwaltung' });
    // Am Dokument liegt nichts: die Antwort gilt fuer den Namen.
    const spalte = await clients.a!.from('beleg').select('hinweis_antworten').eq('id', mitHaus).single();
    expect(Object.keys(spalte.data!.hinweis_antworten as object)).not.toContain(frage!.schluessel);

    for (const id of [mitHaus, ohneHaus]) {
      const nachher = await abrechnungsvorschlag(angemeldetA(), id);
      if (!nachher.ok) throw new Error('Absage');
      expect(nachher.absender_geklaert).toBe(true);
      expect(nachher.absender_abgleich).toMatchObject({ ergebnis: 'bekannt', rolle: 'hausverwaltung', name_id: antwort.name!.id });
      expect(nachher.befunde.find((b) => b.art === 'abrechnung_anderer_absender')?.antwort?.antwort).toBe('hausverwaltung');
    }

    const liste = await listeBekannteNamen(angemeldetA());
    if (!liste.ok) throw new Error('Absage');
    expect(liste.namen.map((n) => n.name)).toContain('Beispiel Verwaltung GmbH');
    const geaendert = await aendereBekanntenNamen(angemeldetA(), antwort.name!.id, { rolle: 'vertrete_ich' });
    expect(geaendert).toMatchObject({ ok: true, name: { rolle: 'vertrete_ich' } });
    expect(await aendereBekanntenNamen(angemeldetA(), antwort.name!.id, { rolle: 'mieter' }))
      .toMatchObject({ ok: false, code: 'rumpf_ungueltig' });

    expect(await entferneBekanntenNamen(angemeldetA(), antwort.name!.id)).toMatchObject({ ok: true });
    expect(await entferneBekanntenNamen(angemeldetA(), antwort.name!.id)).toMatchObject({ ok: false, code: 'name_nicht_gefunden' });
    const wieder = await abrechnungsvorschlag(angemeldetA(), ohneHaus);
    if (!wieder.ok) throw new Error('Absage');
    expect(wieder.absender_geklaert).toBe(false);
  });

  /* Issue #657, ADR 0280: die ungepruefte Abrechnung belegt vor, mit Kennzeichen. */
  it('belegt den Schluessel aus der ungeprueften Abrechnung vor, mit "noch nicht geprueft"', async () => {
    const stand = await praxisstand(angemeldetA(), objektId, 2030);
    if (!('ok' in stand) || !stand.ok) throw new Error(`Absage: ${JSON.stringify(stand)}`);
    const vorlage = stand.vorlagen?.find((v) => v.kostenart_code === 'strassenreinigung');
    expect(vorlage?.vorbelegung).toMatchObject({
      schluessel: 'wohnflaeche', herkunft: 'eigene_abrechnung', jahr: 2029, noch_nicht_geprueft: true,
    });
  });

  /* ADR 0280, Punkt 6, und Migration 0088: "Direktzuord." wird Gewohnheit. */
  it('schlaegt "Direktzuord." als Praxis vor: Heizung laut Messdienst, sonst an die Wohnung des Blattes', async () => {
    const vorschlag = await praxisvorschlag(angemeldetA(), objektId, 2029);
    if (!('ok' in vorschlag) || !vorschlag.ok) throw new Error(`Absage: ${JSON.stringify(vorschlag)}`);
    expect(vorschlag.zeilen.find((z) => z.kostenartText === 'Grundsteuer'))
      .toMatchObject({ schluessel: 'direktzuordnung', einheitId: dgRechts });
    expect(vorschlag.zeilen.find((z) => z.kostenartText === 'Heizung'))
      .toMatchObject({ schluessel: 'externe_abrechnung', einheitId: null });
  });

  it('speichert die Wohnung an der Praxis und belegt die Rechnung damit vor', async () => {
    const zeile = {
      kostenart_code: 'grundsteuer', schluessel: 'direktzuordnung' as const, herkunft: 'eigene_abrechnung' as const,
      quelle_beleg_id: mitHaus, begruendung: 'So steht es auf dem Blatt.',
    };
    const fremd = await uebernimmPraxis(angemeldetA(), objektId, {
      jahr: 2029, zeilen: [{ ...zeile, einheit_id: '00000000-0000-4000-8000-000000000000' }],
    });
    expect('ok' in fremd && fremd.ok ? 'ok' : (fremd as { code: string }).code).toBe('angaben_unvollstaendig');

    const antwort = await uebernimmPraxis(angemeldetA(), objektId, { jahr: 2029, zeilen: [{ ...zeile, einheit_id: dgRechts }] });
    if (!('ok' in antwort) || !antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    const gespeichert = await clients.a!.from('umlagepraxis').select('schluessel, einheit_id')
      .eq('objekt_id', objektId).eq('gilt_ab_jahr', 2029);
    expect(gespeichert.data).toEqual([{ schluessel: 'direktzuordnung', einheit_id: dgRechts }]);

    const stand = await praxisstand(angemeldetA(), objektId, 2030);
    if (!('ok' in stand) || !stand.ok) throw new Error('Absage');
    expect(stand.vorlagen?.find((v) => v.kostenart_code === 'grundsteuer')?.vorbelegung)
      .toMatchObject({ schluessel: 'direktzuordnung', einheit_id: dgRechts, herkunft: 'praxis' });
  });
});

// --- Am Objekt berichtigen, Lasse 2026-10-06 (ADR 0294, Issue #729) -----------
//
// Der ganze Weg gegen die Datenbank: ein Objekt mit anderer Postleitzahl und
// dem Ort mit Stadtteil, eine Abrechnung ohne Objekt, die die richtige
// Postleitzahl und den Ort ohne Stadtteil nennt. Erfundene Anschrift.

describe.runIf(laufen)('Am Objekt berichtigen nach einer Abrechnung', () => {
  let haus = '';
  let einheit = '';
  let blatt = '';

  beforeAll(async () => {
    const o = await dienst!.from('objekt').insert({
      benutzer_id: konten.a.id, bezeichnung: 'Berichtigungsweg 5', strasse: 'Berichtigungsweg',
      hausnummer: '5', plz: '10117', ort: 'Berlin-Mitte', heizungsart: 'zentral_gas',
    }).select('id').single();
    if (o.error) throw new Error(`Objekt: ${o.error.message}`);
    haus = o.data.id;
    const e = await dienst!.from('einheit').insert({
      benutzer_id: konten.a.id, objekt_id: haus, bezeichnung: 'EG', wohnflaeche_m2: 50,
    }).select('id').single();
    if (e.error) throw new Error(`Einheit: ${e.error.message}`);
    einheit = e.data.id;
    const b = await dienst!.from('beleg').insert({
      benutzer_id: konten.a.id, objekt_id: null, dokumentart: 'eigene_abrechnung', vom_nutzer_geprueft: false,
    }).select('id').single();
    if (b.error) throw new Error(`Beleg: ${b.error.message}`);
    blatt = b.data.id;
    const l = await dienst!.from('beleg_extraktion').insert({
      benutzer_id: konten.a.id, beleg_id: blatt, herkunft: 'modell', konfidenz: 1,
      vorschlag: {
        form: 'eigene_abrechnung', istEigeneAbrechnung: true, ausgang: 'vollstaendig', fehlend: [],
        absender: 'Beispiel Verwaltung GmbH',
        objektStrasse: 'Berichtigungsweg', objektHausnummer: '5', objektPlz: '10115', objektOrt: 'Berlin',
        einheitBezeichnung: 'EG', von: '2027-01-01', bis: '2027-12-31', erstelltAm: null,
        gesamtflaecheHundertstel: null, gesamtPersonenHundertstel: null, einheitenGesamt: 1,
        bezugsgroesseEinheitHundertstel: null,
        gesamtkostenCent: 23_078, vorauszahlungCent: 20_000, saldoCent: 3_078,
        kostenarten: [
          { text: 'Grundsteuer', gesamtCent: 23_078, schluesselText: 'Direktzuord.', grundanteilHundertstel: null,
            bezugsgroesseGesamtText: null, bezugsgroesseEinheitText: null, betragEinheitCent: 23_078 },
        ],
        saldoprobe: null, befunde: [], konfidenz: 1,
      },
      verankerung: {
        objekt_strasse: KLAR, objekt_hausnummer: KLAR, objekt_plz: KLAR, objekt_ort: KLAR,
        abrechnungszeitraum: KLAR, gesamtkosten: KLAR, vorauszahlung: KLAR, saldo: KLAR, 'kostenart.1': KLAR,
      },
      gelesen: { dokumentart: 'eigene_abrechnung' },
    }).select('id').single();
    if (l.error) throw new Error(`Lesung: ${l.error.message}`);
  });

  /* Durchsicht 2: ein anderes Konto sieht weder das Dokument noch das Objekt.
     Zuerst, damit das Objekt danach noch unberichtigt dasteht. */
  it('sagt Nutzer B ab, mit Dokument und Objekt von A, und schreibt nichts', async () => {
    const alsB = {
      client: clients.b!, benutzerId: konten.b.id, email: konten.b.email, token: konten.b.token,
    };
    expect(await berichtigeAnschrift(alsB, haus, { beleg_id: blatt }))
      .toMatchObject({ ok: false, code: 'beleg_nicht_gefunden' });
    const zeile = await clients.a!.from('objekt').select('plz, ort').eq('id', haus).single();
    expect(zeile.data).toEqual({ plz: '10117', ort: 'Berlin-Mitte' });
  });

  it('nennt das Objekt als Kandidaten mit Angebot, und berichtigt dann nur Postleitzahl und Ort', async () => {
    const vorher = await abrechnungsvorschlag(angemeldetA(), blatt);
    if (!vorher.ok) throw new Error(`Absage: ${JSON.stringify(vorher)}`);
    expect(vorher.objekt_erkennung).toMatchObject({
      antwort: 'nicht_sicher', kandidat: haus, berichtigen: true, sonst: 'anderes_waehlen',
    });

    // Ein anderes Objekt: Absage, nichts geschrieben.
    const fremd = await berichtigeAnschrift(angemeldetA(), objektId, { beleg_id: blatt });
    expect(fremd).toMatchObject({ ok: false, code: 'nicht_berichtigbar' });

    const antwort = await berichtigeAnschrift(angemeldetA(), haus, { beleg_id: blatt });
    if (!antwort.ok) throw new Error(`Absage: ${JSON.stringify(antwort)}`);
    expect(antwort.berichtigt).toEqual(['plz', 'ort']);
    expect(antwort.erkennung).toMatchObject({ antwort: 'sicher', kandidat: haus, abweichungen: [] });

    const zeile = await clients.a!.from('objekt').select('strasse, hausnummer, plz, ort, bezeichnung').eq('id', haus).single();
    expect(zeile.data).toEqual({
      strasse: 'Berichtigungsweg', hausnummer: '5', plz: '10115', ort: 'Berlin', bezeichnung: 'Berichtigungsweg 5',
    });
    // Die Einheit steht noch: nie das ganze Objekt.
    const e = await clients.a!.from('einheit').select('id').eq('id', einheit);
    expect(e.data).toEqual([{ id: einheit }]);

    // Ein zweites Mal ist nichts mehr zu berichtigen.
    expect(await berichtigeAnschrift(angemeldetA(), haus, { beleg_id: blatt }))
      .toMatchObject({ ok: false, code: 'nicht_berichtigbar' });
  });
});
