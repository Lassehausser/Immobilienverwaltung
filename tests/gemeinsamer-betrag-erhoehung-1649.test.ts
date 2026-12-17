// Betriebs- und Heizkosten in einem Betrag gelten auch fuer die Mieterhoehung
// zum Vertrag. Issue #1649 (Notiz 8), ADR 0344, Folgen vom 2026-11-11.
//
// Der Fall aus dem Lauf vom 2026-11-10, ohne Personenbezug nachgebaut
// (ADR 0018): der Vertrag einer Eigentumswohnung mit 190 € Vorauszahlung fuer
// Betriebs- und Heizkosten zusammen, dazu ein Schreiben, das ab dem 01.04.2025
// die Kaltmiete auf 1.035 € und die Vorauszahlung auf 235 € setzt. Der
// Vermieter hat oben „Betriebs- und Heizkosten in einem Betrag“ gesetzt.
//
// Geprueft wird ohne Datenbank: der Plan der Erhoehungen ist rein. Das Anlegen
// mit `vorauszahlung_gemeinsam` steht in tests/uebernahme.test.ts und laeuft in
// der CI.

import { describe, expect, it } from 'vitest';
import {
  bestaetigungsmaengel, neueBetraegeDerErhoehung, ordneSchreibenDemVertragZu, planeAnpassungen,
  type Anpassungsbestaetigung,
} from '@/lib/server/vertragsanpassungen';
import { schreibenAusLesung, vertragszielAusLesung, type GelesenesSchreiben } from '@/lib/server/mietanpassung';

const ANSCHRIFT = { objekt_strasse: 'Beispielweg', objekt_hausnummer: '3', objekt_plz: '70619', objekt_ort: 'Stuttgart' };
const HEUTE = '2026-11-11';
const BEGINN = '2021-08-01';

const VERTRAG = (() => {
  const ziel = vertragszielAusLesung(
    'etw', { form: 'mietvertrag', mietbeginn: BEGINN },
    { ...ANSCHRIFT, mieter: [{ vorname: 'Erika', nachname: 'Beispiel' }] },
  );
  if (!ziel) throw new Error('Vertrag');
  return ziel;
})();

function schreiben(id: string, roh: Record<string, unknown>): GelesenesSchreiben {
  const s = schreibenAusLesung(
    { id, objekt_id: null, vom_nutzer_geprueft: false },
    { form: 'mietanpassung' },
    {
      dokumentart: 'mietanpassung', anmerkung: null, anlass: 'mieterhoehung', vermieter: null, ...ANSCHRIFT,
      einheit_lage: null, kaltmiete_alt: null, kaltmiete_neu: null, vorauszahlung_betriebskosten_alt: null,
      vorauszahlung_betriebskosten_neu: null, vorauszahlung_heizkosten_alt: null, vorauszahlung_heizkosten_neu: null,
      gesamtmiete_alt: null, gesamtmiete_neu: null, zustimmung_erforderlich: null, zustimmung_datum: null,
      erhoehung_betrag: null, nur_bestaetigung: false,
      mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: null }],
      schreiben_datum: '2025-01-15', gilt_ab: '2025-04-01',
      ...roh,
    },
  );
  if (!s) throw new Error(id);
  return s;
}

/** Das Schreiben aus dem Lauf: nur die Vorauszahlung Betriebskosten, kein Heizkostenbetrag. */
const OHNE_HEIZKOSTEN = schreiben('ohne-hk', { kaltmiete_neu: '1.035,00', vorauszahlung_betriebskosten_neu: '235,00' });
/** Dasselbe, wenn das Schreiben beide Vorauszahlungen nennt. */
const MIT_BEIDEN = schreiben('mit-beiden', {
  kaltmiete_neu: '1.035,00', vorauszahlung_betriebskosten_neu: '235,00', vorauszahlung_heizkosten_neu: '40,00',
});

const ANFANG = { kaltmiete_cent: 90_000, vorauszahlung_betriebskosten_cent: 19_000, vorauszahlung_heizkosten_cent: null };

function zumVertrag(s: GelesenesSchreiben) {
  return ordneSchreibenDemVertragZu({ art: 'vertrag', ziel: VERTRAG }, [s], [VERTRAG], new Map(), ANFANG, new Map(), HEUTE);
}

/** Die Erhoehung, wie die Oberflaeche sie aus dem Vorschlag bestaetigt: mit den gelesenen Betraegen. */
function bestaetigt(s: GelesenesSchreiben): Anpassungsbestaetigung {
  const e = zumVertrag(s)[0];
  return {
    beleg_id: e.beleg_id, schreiben_id: e.schreiben_id, gilt_ab: e.gilt_ab!,
    kaltmiete_neu_cent: e.neu.kaltmiete_cent,
    vorauszahlung_betriebskosten_neu_cent: e.neu.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_neu_cent: e.neu.vorauszahlung_heizkosten_cent,
  };
}

function plan(s: GelesenesSchreiben, gemeinsam: boolean, b: Anpassungsbestaetigung = bestaetigt(s)) {
  const p = planeAnpassungen([b], zumVertrag(s), [s], new Map(), HEUTE, new Set(), gemeinsam);
  if (!p.ok) throw new Error(p.meldung);
  return p.plan;
}

describe('Die Erhoehung zum Vertrag mit einem gemeinsamen Betrag (Sollwert 2 aus #1649)', () => {
  it('steht unter dem Vertrag und ist vorbelegt, mit den gelesenen Betraegen', () => {
    expect(zumVertrag(MIT_BEIDEN)).toMatchObject([{
      beleg_id: 'mit-beiden', vorbelegt: true, gilt_ab: '2025-04-01',
      neu: { kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 4_000 },
    }]);
  });

  it('nennt das Schreiben beide Vorauszahlungen, traegt die Stufe den gemeinsamen Betrag und Heizkosten 0', () => {
    expect(plan(MIT_BEIDEN, true).map((p) => [p.gilt_ab, p.neu])).toEqual([['2025-04-01', {
      kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0,
    }]]);
  });

  it('ohne den Haken bleibt es bei zwei Betraegen, wie bisher', () => {
    expect(plan(MIT_BEIDEN, false)[0].neu).toEqual({
      kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 4_000,
    });
  });

  it('ein Schreiben ohne Heizkostenbetrag wird nicht abgewiesen und traegt Heizkosten 0', () => {
    const b = bestaetigt(OHNE_HEIZKOSTEN);
    expect(b.vorauszahlung_heizkosten_neu_cent).toBeNull();
    expect(bestaetigungsmaengel([b], BEGINN, null)).toEqual([]);
    expect(plan(OHNE_HEIZKOSTEN, true)[0].neu).toEqual({
      kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0,
    });
  });

  it('nur das Heizkostenfeld traegt einen Betrag: er gilt als gemeinsamer, wie am Vertrag', () => {
    const b = { ...bestaetigt(OHNE_HEIZKOSTEN), vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: 23_500 };
    expect(bestaetigungsmaengel([b], BEGINN, null)).toEqual([]);
    expect(plan(OHNE_HEIZKOSTEN, true, b)[0].neu).toEqual({
      kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0,
    });
  });
});

describe('neueBetraegeDerErhoehung', () => {
  const e = (kalt: number | null, bk: number | null, hk: number | null) => ({
    kaltmiete_neu_cent: kalt, vorauszahlung_betriebskosten_neu_cent: bk, vorauszahlung_heizkosten_neu_cent: hk,
  });

  it('ohne gemeinsamen Betrag unveraendert', () => {
    expect(neueBetraegeDerErhoehung(e(1, 2, 3), false)).toEqual({
      kaltmiete_cent: 1, vorauszahlung_betriebskosten_cent: 2, vorauszahlung_heizkosten_cent: 3,
    });
  });

  it('nennt die Erhoehung keine Vorauszahlung, bleibt sie, wie sie ist', () => {
    expect(neueBetraegeDerErhoehung(e(103_500, null, null), true)).toEqual({
      kaltmiete_cent: 103_500, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null,
    });
  });

  it('nichts wird zusammengezaehlt, das Betriebskostenfeld zuerst', () => {
    expect(neueBetraegeDerErhoehung(e(null, 23_500, 4_000), true)).toEqual({
      kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 23_500, vorauszahlung_heizkosten_cent: 0,
    });
  });

  it('eine Vorauszahlung von 0 bleibt 0, die Heizkosten auch', () => {
    expect(neueBetraegeDerErhoehung(e(null, 0, null), true)).toEqual({
      kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 0, vorauszahlung_heizkosten_cent: 0,
    });
    expect(neueBetraegeDerErhoehung(e(null, null, 0), true)).toEqual({
      kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: 0,
    });
  });
});
