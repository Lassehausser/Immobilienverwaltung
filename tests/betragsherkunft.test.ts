// Woher ein Betrag stammt, und der unbekannte Stichtag. ADR 0236, Issue #523;
// seit ADR 0275 (Issue #654) ohne Rueckfrage beim Uebernehmen.
//
// Ohne Datenbank: welche Betraege ersetzt sind, was die Angaben bedeuten, wann
// die Abrechnung fragt und was eine Antwort aus der Spanne macht. Die Faelle
// mit Datenbank stehen in tests/uebernahme.test.ts und laufen nur in der CI.

import { describe, expect, it } from 'vitest';
import {
  beantworteStichtagsfrage, betragsfragen, betragsspanne, eingegebeneBetraege, herkunftDerStufe,
  offeneStichtage, planeHerkunft, pruefeBetragsantworten, stichtagsfrage, tagDanach, tagDavor,
  type Vorauszahlungsstufe,
} from '@/lib/betragsherkunft';
import { gleicheReiheAb } from '@/lib/mietanpassung';
import { klaereBetraege, mitErsterHerkunft } from '@/lib/server/betragsherkunft';
import { ohneBlickVertrag } from '@/lib/server/uebernahme';
import type { Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import type { Mietverhaeltniseingabe, Serverhindernis } from '@/lib/vertrag';

const HEUTE = '2026-09-30';

function mv(aenderung: Partial<Mietverhaeltniseingabe> = {}): Mietverhaeltniseingabe {
  return {
    bezeichnung: 'Erika Beispiel',
    hauptmieter: { vorname: 'Erika', nachname: 'Beispiel' },
    beginn: '2013-03-01',
    ende: null,
    kaltmiete_cent: 62_000,
    kaltmieten: [{ gueltig_ab: '2013-03-01', betrag_cent: 62_000 }],
    kaution_cent: 0,
    vorauszahlungen: [{ gueltig_ab: '2013-03-01', betriebskosten_cent: 18_000, heizkosten_cent: 6_000 }],
    personenzahlen: [],
    ...aenderung,
  };
}

/** Wie der Vertrag gelesen wurde: 540 Euro Kaltmiete, 150 und 60 Euro Vorauszahlung. */
const GELESEN = {
  kaltmiete_cent: 54_000,
  vorauszahlung_betriebskosten_cent: 15_000,
  vorauszahlung_heizkosten_cent: 6_000,
};
const SPANNE = betragsspanne('2013-03-01', null, HEUTE);

describe('Tage', () => {
  it('rechnet ueber Monats- und Jahresgrenzen', () => {
    expect(tagDanach('2024-02-28')).toBe('2024-02-29');
    expect(tagDanach('2025-12-31')).toBe('2026-01-01');
    expect(tagDavor('2026-03-01')).toBe('2026-02-28');
  });

  it('die Spanne beginnt am Tag nach dem Beginn und endet heute oder am frueheren Ende', () => {
    expect(SPANNE).toEqual({ fruehestens: '2013-03-02', spaetestens: HEUTE });
    expect(betragsspanne('2013-03-01', '2024-06-30', HEUTE)).toEqual({ fruehestens: '2013-03-02', spaetestens: '2024-06-30' });
  });
});

describe('Wann die Uebernahme fragt (ADR 0236, Punkt 1)', () => {
  it('liest die erste Stufe am Beginn, aus der Liste oder aus dem Notbehelf', () => {
    expect(eingegebeneBetraege(mv())).toEqual({
      kaltmiete_cent: 62_000, vorauszahlung_betriebskosten_cent: 18_000, vorauszahlung_heizkosten_cent: 6_000,
    });
    expect(eingegebeneBetraege(mv({ kaltmieten: undefined, kaltmiete_cent: 55_000, vorauszahlungen: [] })))
      .toEqual({ kaltmiete_cent: 55_000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null });
    // Null Euro im Notbehelf ist kein Betrag: daraus entsteht keine Stufe.
    expect(eingegebeneBetraege(mv({ kaltmieten: [], kaltmiete_cent: 0 })).kaltmiete_cent).toBeNull();
    // Eine Liste ohne Stufe am Beginn hat keinen ersten Betrag.
    expect(eingegebeneBetraege(mv({ kaltmieten: [{ gueltig_ab: '2020-01-01', betrag_cent: 1 }] })).kaltmiete_cent).toBeNull();
  });

  it('fragt je ueberschriebenem Betrag, nicht nach dem bestaetigten', () => {
    const fragen = betragsfragen(GELESEN, eingegebeneBetraege(mv()), [], SPANNE);
    expect(fragen.map((f) => [f.feld, f.gelesen_cent, f.eingegeben_cent])).toEqual([
      ['kaltmiete_cent', 54_000, 62_000],
      ['vorauszahlung_betriebskosten_cent', 15_000, 18_000],
    ]);
    expect(fragen[0]).toMatchObject({ fruehestens: '2013-03-02', spaetestens: HEUTE });
  });

  it('fragt nicht, wo nichts gelesen ist oder der Vermieter das Feld geleert hat', () => {
    const leer = { ...GELESEN, kaltmiete_cent: null };
    expect(betragsfragen(leer, eingegebeneBetraege(mv({ vorauszahlungen: [] })), [], SPANNE)).toEqual([]);
  });

  it('fragt nicht nach einem Betrag, den ein mitbestaetigtes Schreiben aendert', () => {
    const fragen = betragsfragen(GELESEN, eingegebeneBetraege(mv()), [{ kaltmiete_neu_cent: 62_000 }], SPANNE);
    expect(fragen.map((f) => f.feld)).toEqual(['vorauszahlung_betriebskosten_cent']);
  });
});

describe('Was an den Angaben fehlt (ADR 0275)', () => {
  const fragen = betragsfragen(GELESEN, eingegebeneBetraege(mv()), [], SPANNE);

  // Bis ADR 0275 war ein ersetzter Betrag ohne Antwort eine offene Frage
  // (ADR 0236, Punkt 1). Seitdem ist er ein Lesefehler, ohne Rueckfrage.
  it('ohne Angabe ist jeder ersetzte Betrag ein Lesefehler, ohne Mangel', () => {
    expect(pruefeBetragsantworten(undefined, fragen)).toEqual({
      maengel: [],
      antworten: { kaltmiete_cent: { art: 'lesefehler' }, vorauszahlung_betriebskosten_cent: { art: 'lesefehler' } },
    });
    expect(pruefeBetragsantworten({ kaltmiete_cent: { art: 'lesefehler' } }, fragen).antworten)
      .toEqual({ kaltmiete_cent: { art: 'lesefehler' }, vorauszahlung_betriebskosten_cent: { art: 'lesefehler' } });
  });

  it('nimmt "geaendert ab" mit einem Tag und mit "weiss ich nicht"', () => {
    const p = pruefeBetragsantworten({
      kaltmiete_cent: { geaendert_ab: '2019-07-01' },
      vorauszahlung_betriebskosten_cent: { geaendert_ab: null },
    }, fragen);
    expect(p).toEqual({
      maengel: [],
      antworten: {
        kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2019-07-01' },
        vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: null },
      },
    });
  });

  it('die Antwortform aus ADR 0236 bleibt als Eingang erlaubt und bedeutet dasselbe', () => {
    const p = pruefeBetragsantworten({
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2019-07-01' },
      vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: null },
    }, fragen);
    expect(p.maengel).toEqual([]);
    expect(p.antworten).toEqual(pruefeBetragsantworten({
      kaltmiete_cent: { geaendert_ab: '2019-07-01' },
      vorauszahlung_betriebskosten_cent: { geaendert_ab: null },
    }, fragen).antworten);
  });

  it('eine Angabe zu einem Betrag, der nicht ersetzt ist, wirkt nicht (Punkt 3)', () => {
    const p = pruefeBetragsantworten({ vorauszahlung_heizkosten_cent: { geaendert_ab: '2019-07-01' } }, fragen);
    expect(p.maengel).toEqual([]);
    expect(p.antworten.vorauszahlung_heizkosten_cent).toBeUndefined();
  });

  it('weist ein falsches Datum und beide Formen zugleich ab', () => {
    const p = pruefeBetragsantworten({
      kaltmiete_cent: { geaendert_ab: '01.07.2019' },
      vorauszahlung_betriebskosten_cent: { geaendert_ab: null, art: 'lesefehler' },
    }, fragen);
    expect(p.maengel).toHaveLength(2);
    expect(p.maengel[0]).toContain('geaendert_ab ist kein Datum');
    expect(p.maengel[1]).toContain('nicht beides');
  });

  it('nennt jeden Mangel auf einmal', () => {
    const p = pruefeBetragsantworten({
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2013-03-01' },
      vorauszahlung_betriebskosten_cent: { art: 'erhoeht' },
      miete: { art: 'lesefehler' },
    }, fragen);
    expect(p.maengel).toHaveLength(3);
    expect(p.maengel.join(' ')).toContain('frühestens ab dem 02.03.2013');
    expect(p.maengel.join(' ')).toContain('gilt_ab');
    expect(p.maengel.join(' ')).toContain('miete');
  });

  it('weist einen Stichtag nach heute und einen Tag eines Schreibens ab', () => {
    const p = pruefeBetragsantworten({
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2027-01-01' },
      vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: '2019-07-01' },
    }, fragen, ['2019-07-01']);
    expect(p.maengel).toHaveLength(2);
    expect(p.maengel[1]).toContain('aus einem Schreiben');
  });

  it('seit einem Vertrag, der erst beginnt, kann nicht erhoeht worden sein', () => {
    const neu = betragsfragen(GELESEN, eingegebeneBetraege(mv({ beginn: HEUTE, kaltmieten: [{ gueltig_ab: HEUTE, betrag_cent: 62_000 }], vorauszahlungen: [] })), [],
      betragsspanne(HEUTE, null, HEUTE));
    const p = pruefeBetragsantworten({ kaltmiete_cent: { art: 'erhoeht', gilt_ab: null } }, neu);
    expect(p.maengel[0]).toContain('Lesefehler');
  });
});

describe('Was aus den Antworten wird (ADR 0236, Punkte 2 und 3)', () => {
  const fragen = betragsfragen(GELESEN, eingegebeneBetraege(mv()), [], SPANNE);

  it('Lesefehler: die Stufe am Beginn bleibt, wie sie kam, und heisst danach so', () => {
    const plan = planeHerkunft(mv(), fragen, {
      kaltmiete_cent: { art: 'lesefehler' }, vorauszahlung_betriebskosten_cent: { art: 'lesefehler' },
    }, HEUTE);
    expect(plan.mv).toEqual(mv());
    expect(plan.erste).toEqual({ kaltmiete: 'lesefehler', vorauszahlung: 'lesefehler' });
    expect(plan.erhoehungen).toEqual([]);
  });

  it('Erhoeht: ab Beginn der gelesene Betrag, der eingetragene ab seinem Stichtag', () => {
    const plan = planeHerkunft(mv(), fragen, {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2019-07-01' },
      vorauszahlung_betriebskosten_cent: { art: 'lesefehler' },
    }, HEUTE);
    expect(plan.mv.kaltmieten).toEqual([{ gueltig_ab: '2013-03-01', betrag_cent: 54_000 }]);
    // Die Vorauszahlung war ein Lesefehler und bleibt, wie eingetragen.
    expect(plan.mv.vorauszahlungen).toEqual(mv().vorauszahlungen);
    expect(plan.erste).toEqual({ kaltmiete: 'vertrag', vorauszahlung: 'lesefehler' });
    expect(plan.erhoehungen).toEqual([{
      gilt_ab: '2019-07-01',
      fruehestens: { kaltmiete: null, vorauszahlung: null },
      neu: { kaltmiete_cent: 62_000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null },
      felder: ['kaltmiete_cent'],
      anlass: 'mieterhoehung',
      // Vor heute und mit dem Vertrag: keine Frage nach der Zustimmung.
      zustimmung: 'nicht_noetig',
    }]);
  });

  // Seit ADR 0407 fragt auch eine Erhoehung ab heute nicht mehr.
  it('eine Erhoehung ab heute fragt nicht nach der Zustimmung, eine unbekannte nie', () => {
    const heute = planeHerkunft(mv(), fragen, {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: HEUTE },
      vorauszahlung_betriebskosten_cent: { art: 'lesefehler' },
    }, HEUTE);
    expect(heute.erhoehungen[0].zustimmung).toBe('nicht_noetig');
    const unbekannt = planeHerkunft(mv(), fragen, {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: null },
      vorauszahlung_betriebskosten_cent: { art: 'lesefehler' },
    }, HEUTE);
    expect(unbekannt.erhoehungen[0]).toMatchObject({
      gilt_ab: HEUTE, fruehestens: { kaltmiete: '2013-03-02', vorauszahlung: null }, zustimmung: 'nicht_noetig',
    });
  });

  it('zwei unbekannte stehen in einer Anpassung, jede Reihe mit ihrer Spanne', () => {
    const plan = planeHerkunft(mv(), fragen, {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: null },
      vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: null },
    }, HEUTE);
    expect(plan.erhoehungen).toHaveLength(1);
    expect(plan.erhoehungen[0]).toMatchObject({
      gilt_ab: HEUTE,
      fruehestens: { kaltmiete: '2013-03-02', vorauszahlung: '2013-03-02' },
      neu: { kaltmiete_cent: 62_000, vorauszahlung_betriebskosten_cent: 18_000, vorauszahlung_heizkosten_cent: null },
      anlass: 'mieterhoehung',
    });
    // Die Heizkosten sind nicht ueberschrieben und bleiben, wie sie kamen.
    expect(plan.mv.vorauszahlungen).toEqual([{ gueltig_ab: '2013-03-01', betriebskosten_cent: 15_000, heizkosten_cent: 6_000 }]);
    expect(plan.erste).toEqual({ kaltmiete: 'vertrag', vorauszahlung: 'vertrag' });
  });

  it('verschiedene Stichtage ergeben verschiedene Anpassungen, nach Stichtag geordnet', () => {
    const plan = planeHerkunft(mv(), fragen, {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2022-01-01' },
      vorauszahlung_betriebskosten_cent: { art: 'erhoeht', gilt_ab: '2020-01-01' },
    }, HEUTE);
    expect(plan.erhoehungen.map((e) => [e.gilt_ab, e.anlass])).toEqual([
      ['2020-01-01', 'vorauszahlungsanpassung'],
      ['2022-01-01', 'mieterhoehung'],
    ]);
  });

  it('der Notbehelf kaltmiete_cent bekommt den gelesenen Betrag, wenn keine Liste dasteht', () => {
    const ohneListe = mv({ kaltmieten: undefined, kaltmiete_cent: 62_000 });
    const f = betragsfragen(GELESEN, eingegebeneBetraege(ohneListe), [], SPANNE);
    const plan = planeHerkunft(ohneListe, f, {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: '2019-07-01' },
      vorauszahlung_betriebskosten_cent: { art: 'lesefehler' },
    }, HEUTE);
    expect(plan.mv.kaltmiete_cent).toBe(54_000);
  });
});

describe('Die Uebernahme legt ohne Rueckfrage an (klaereBetraege, ADR 0275)', () => {
  it('ohne Lesung ist nichts ersetzt', () => {
    const k = klaereBetraege(null, mv(), null, [], undefined, HEUTE);
    expect(k.ok).toBe(true);
  });

  // Bis ADR 0275 fragte die Uebernahme hier mit 409 `betrag_frage` und nannte
  // alle Betraege (ADR 0236, Punkt 1). Seitdem sind sie ohne Angabe
  // Lesefehler: der eingetragene Betrag gilt ab Beginn, ohne Erhoehung.
  it('ohne Angabe: kein betrag_frage, die eingetragenen Betraege gelten ab Beginn als Lesefehler', () => {
    const k = klaereBetraege(GELESEN, mv(), null, [], undefined, HEUTE);
    if (!k.ok) throw new Error(k.code);
    expect(k.plan.erste).toEqual({ kaltmiete: 'lesefehler', vorauszahlung: 'lesefehler' });
    expect(k.plan.erhoehungen).toEqual([]);
    expect(k.plan.mv.kaltmieten).toEqual([{ gueltig_ab: '2013-03-01', betrag_cent: 62_000 }]);
    expect(k.plan.mv.vorauszahlungen).toEqual([{ gueltig_ab: '2013-03-01', betriebskosten_cent: 18_000, heizkosten_cent: 6_000 }]);
  });

  it('mit "geaendert ab": ab Beginn der gelesene Betrag, der eingetragene ab dem Tag', () => {
    const k = klaereBetraege(GELESEN, mv(), null, [], { vorauszahlung_betriebskosten_cent: { geaendert_ab: '2024-01-01' } }, HEUTE);
    if (!k.ok) throw new Error(k.code);
    expect(k.plan.erste).toEqual({ kaltmiete: 'lesefehler', vorauszahlung: 'vertrag' });
    expect(k.plan.mv.vorauszahlungen?.[0].betriebskosten_cent).toBe(15_000);
    expect(k.plan.erhoehungen).toMatchObject([
      { gilt_ab: '2024-01-01', felder: ['vorauszahlung_betriebskosten_cent'], neu: { vorauszahlung_betriebskosten_cent: 18_000 } },
    ]);
  });

  it('Maengel an den Angaben weisen ab', () => {
    const k = klaereBetraege(GELESEN, mv(), null, [], { kaltmiete_cent: { art: 'vielleicht' } }, HEUTE);
    expect(k.ok ? 'ok' : k.code).toBe('angaben_unvollstaendig');
  });

  it('ein Ende vor heute begrenzt die Spanne', () => {
    const k = klaereBetraege(GELESEN, mv(), '2024-06-30', [], {
      kaltmiete_cent: { art: 'erhoeht', gilt_ab: null }, vorauszahlung_betriebskosten_cent: { art: 'lesefehler' },
    }, HEUTE);
    if (!k.ok) throw new Error(k.meldung);
    expect(k.plan.erhoehungen[0].gilt_ab).toBe('2024-06-30');
  });
});

describe('Ohne Pruefbildschirm wird nichts ueberschrieben (ADR 0206, 0236 und 0275)', () => {
  const feld = (wert: number | null): Vertragsfeld => ({
    wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null,
  });
  const felder: Record<string, Vertragsfeld> = {
    kaltmiete_cent: feld(62_000), vorauszahlung_betriebskosten_cent: feld(15_000), vorauszahlung_heizkosten_cent: feld(6_000),
  };

  it('ein anderer Betrag als gelesen ist ein Grund, auch ohne Pflichtfeld', () => {
    const gruende = ohneBlickVertrag({ mietverhaeltnis: mv(), angesehen: false }, { felder, mieter: [] }, { objekt: null, einheit: null });
    expect(gruende).toContain('vorauszahlung_betriebskosten_cent');
  });

  it('eine Angabe zu einem Betrag macht nur, wer den Vertrag gesehen hat', () => {
    const gruende = ohneBlickVertrag(
      { mietverhaeltnis: mv(), ueberschrieben: { kaltmiete_cent: { geaendert_ab: null } }, angesehen: false },
      { felder, mieter: [] }, { objekt: null, einheit: null },
    );
    expect(gruende.some((g) => g.includes('seit Vertragsbeginn geändert'))).toBe(true);
  });
});

describe('Wann die Abrechnung fragt (ADR 0236, zweite Festlegung)', () => {
  const vertrag: Vorauszahlungsstufe = {
    id: 'vz-1', gueltig_ab: '2013-03-01', gueltig_ab_fruehestens: null, betriebskosten_cent: 15_000, heizkosten_cent: 6_000,
  };
  const offen: Vorauszahlungsstufe = {
    id: 'vz-2', gueltig_ab: HEUTE, gueltig_ab_fruehestens: '2013-03-02', betriebskosten_cent: 18_000, heizkosten_cent: 6_000,
  };
  const reihe = [vertrag, offen];
  const mietverhaeltnis = { id: 'mv-1', beginn: '2013-03-01', ende: null };
  const jahr2025 = { von: '2025-01-01', bis: '2025-12-31' };

  it('fragt, wenn die Spanne in den Zeitraum faellt, und nennt, was moeglich ist', () => {
    expect(stichtagsfrage(offen, reihe, mietverhaeltnis, jahr2025)).toEqual({
      art: 'vorauszahlung_stichtag_offen',
      mietverhaeltnis: 'mv-1',
      stufe: 'vz-2',
      betriebskosten_cent: 18_000,
      heizkosten_cent: 6_000,
      frueher_betriebskosten_cent: 15_000,
      frueher_heizkosten_cent: 6_000,
      fruehestens: '2013-03-02',
      spaetestens: HEUTE,
      von: '2025-01-01',
      bis: '2025-12-31',
      antworten: ['ganzer_zeitraum', 'ab', 'frueher'],
      ab_von: '2025-01-02',
      ab_bis: '2025-12-31',
    });
  });

  it('fragt nicht nach einer Stufe mit bekanntem Stichtag', () => {
    expect(stichtagsfrage(vertrag, reihe, mietverhaeltnis, jahr2025)).toBeNull();
  });

  it('fragt nicht, wenn jeder moegliche Stichtag gleich rechnet', () => {
    // Die Spanne beginnt nach dem Zeitraum: es galt noch die fruehere.
    expect(stichtagsfrage({ ...offen, gueltig_ab_fruehestens: '2026-01-01' }, reihe, mietverhaeltnis, jahr2025)).toBeNull();
    // Die Spanne endet am Anfang: die neue galt die ganze Zeit.
    expect(stichtagsfrage({ ...offen, gueltig_ab: '2025-01-01' }, reihe, mietverhaeltnis, jahr2025)).toBeNull();
    // Das Mietverhaeltnis lief im Zeitraum nicht.
    expect(stichtagsfrage(offen, reihe, { ...mietverhaeltnis, ende: '2024-12-31' }, jahr2025)).toBeNull();
  });

  it('im laufenden Jahr gibt es kein "noch die fruehere", weil heute die neue gilt', () => {
    const frage = stichtagsfrage(offen, reihe, mietverhaeltnis, { von: '2026-01-01', bis: '2026-12-31' });
    expect(frage?.antworten).toEqual(['ganzer_zeitraum', 'ab']);
    expect(frage?.ab_bis).toBe(HEUTE);
  });

  it('beginnt das Mietverhaeltnis im Zeitraum, zaehlt die Zeit ab Beginn', () => {
    const spaet = { id: 'mv-2', beginn: '2025-04-01', ende: null };
    const vorn: Vorauszahlungsstufe = { ...vertrag, gueltig_ab: '2025-04-01' };
    const hinten: Vorauszahlungsstufe = { ...offen, gueltig_ab_fruehestens: '2025-04-02' };
    const frage = stichtagsfrage(hinten, [vorn, hinten], spaet, jahr2025);
    // Ab dem Beginn kann sie nicht gegolten haben: das waere der Vertrag.
    expect(frage?.antworten).toEqual(['ab', 'frueher']);
    expect([frage?.von, frage?.ab_von]).toEqual(['2025-04-01', '2025-04-02']);
  });

  it('eine Stufe dazwischen grenzt die Spanne ein', () => {
    const dazwischen: Vorauszahlungsstufe = { ...vertrag, id: 'vz-3', gueltig_ab: '2025-06-01' };
    const frage = stichtagsfrage(offen, [vertrag, dazwischen, offen], mietverhaeltnis, jahr2025);
    expect(frage?.fruehestens).toBe('2025-06-02');
    expect(frage?.antworten).toEqual(['ab', 'frueher']);
  });

  it('nennt jede Frage einmal, ueber alle Mietverhaeltnisse', () => {
    const zeilen = [vertrag, offen].map((s) => ({ ...s, mietverhaeltnis_id: 'mv-1' }));
    const gruende: Serverhindernis[] = offeneStichtage([mietverhaeltnis, { id: 'mv-9', beginn: '2020-01-01', ende: null }], zeilen, jahr2025);
    expect(gruende.map((g) => g.art === 'vorauszahlung_stichtag_offen' && g.stufe)).toEqual(['vz-2']);
  });
});

describe('Was eine Antwort aus der Spanne macht', () => {
  const frage = stichtagsfrage(
    { id: 'vz-2', gueltig_ab: HEUTE, gueltig_ab_fruehestens: '2013-03-02', betriebskosten_cent: 18_000, heizkosten_cent: 6_000 },
    [{ id: 'vz-1', gueltig_ab: '2013-03-01', gueltig_ab_fruehestens: null, betriebskosten_cent: 15_000, heizkosten_cent: 6_000 }],
    { id: 'mv-1', beginn: '2013-03-01', ende: null },
    { von: '2025-01-01', bis: '2025-12-31' },
  )!;

  it('"die ganze Zeit": die Stufe rueckt an den Anfang, der frueheste Tag bleibt', () => {
    expect(beantworteStichtagsfrage(frage, { stufe_id: 'vz-2', antwort: 'ganzer_zeitraum' }))
      .toEqual({ gueltig_ab: '2025-01-01', gueltig_ab_fruehestens: '2013-03-02' });
  });

  it('"ab": der Stichtag steht fest', () => {
    expect(beantworteStichtagsfrage(frage, { stufe_id: 'vz-2', antwort: 'ab', ab: '2025-07-01' }))
      .toEqual({ gueltig_ab: '2025-07-01', gueltig_ab_fruehestens: null });
  });

  it('"noch die fruehere": der frueheste Tag rueckt hinter den Zeitraum, die Stufe bleibt', () => {
    expect(beantworteStichtagsfrage(frage, { stufe_id: 'vz-2', antwort: 'frueher' }))
      .toEqual({ gueltig_ab: HEUTE, gueltig_ab_fruehestens: '2026-01-01' });
  });

  it('fallen beide Tage zusammen, steht der Stichtag fest', () => {
    const eng = { ...frage, fruehestens: '2025-01-01' };
    expect(beantworteStichtagsfrage(eng, { stufe_id: 'vz-2', antwort: 'ganzer_zeitraum' }))
      .toEqual({ gueltig_ab: '2025-01-01', gueltig_ab_fruehestens: null });
  });

  it('weist einen Tag ausserhalb und eine unmoegliche Antwort ab', () => {
    expect(beantworteStichtagsfrage(frage, { stufe_id: 'vz-2', antwort: 'ab', ab: '2024-12-31' })).toHaveProperty('mangel');
    expect(beantworteStichtagsfrage(frage, { stufe_id: 'vz-2', antwort: 'ab', ab: 'bald' })).toHaveProperty('mangel');
    expect(beantworteStichtagsfrage({ ...frage, antworten: ['ab'] }, { stufe_id: 'vz-2', antwort: 'frueher' })).toHaveProperty('mangel');
  });
});

describe('Was an jeder Stufe steht (ADR 0236, Punkt 4)', () => {
  it('nennt Art und Datum, und die Spanne', () => {
    expect(herkunftDerStufe({ herkunft: 'vertrag', herkunft_am: '2026-09-30', gueltig_ab_fruehestens: null }, null))
      .toEqual({ herkunft: { art: 'vertrag', datum: null }, gueltig_ab_fruehestens: null });
    expect(herkunftDerStufe({ herkunft: 'hand', herkunft_am: '2026-09-30', gueltig_ab_fruehestens: '2013-03-02' }, null))
      .toEqual({ herkunft: { art: 'hand', datum: '2026-09-30' }, gueltig_ab_fruehestens: '2013-03-02' });
    expect(herkunftDerStufe({ herkunft: 'schreiben', herkunft_am: '2026-09-30' }, '2019-03-26'))
      .toEqual({ herkunft: { art: 'schreiben', datum: '2019-03-26' }, gueltig_ab_fruehestens: null });
  });

  it('raet nichts, wo die Spalte fehlt', () => {
    expect(herkunftDerStufe({ betrag_cent: 1 }, null)).toEqual({});
  });

  it('wer in der Mietermaske einen Betrag aendert, hat ihn von Hand eingetragen', () => {
    const bestehend = [
      { id: 's1', gueltig_ab: '2013-03-01', gueltig_bis: null, betrag_cent: 54_000 },
    ];
    const markiere = { spalten: ['betrag_cent'], setze: { herkunft: 'hand', herkunft_am: HEUTE } };
    expect(gleicheReiheAb(bestehend, [{ gueltig_ab: '2013-03-01', gueltig_bis: null, betrag_cent: 62_000 }], ['betrag_cent'], markiere).aendern)
      .toEqual([{ id: 's1', felder: { betrag_cent: 62_000, herkunft: 'hand', herkunft_am: HEUTE } }]);
    // Unveraendert bleibt die Herkunft, auch wenn nur das Ende rueckt.
    expect(gleicheReiheAb(bestehend, [{ gueltig_ab: '2013-03-01', gueltig_bis: '2020-01-01', betrag_cent: 54_000 }], ['betrag_cent'], markiere).aendern)
      .toEqual([{ id: 's1', felder: { gueltig_bis: '2020-01-01' } }]);
  });
});

describe('Die Antwort der Uebernahme traegt die Herkunft der ersten Stufe', () => {
  it('setzt sie am Beginn und laesst jede andere Stufe', () => {
    const hand = { art: 'hand' as const, datum: HEUTE };
    const stufe = (gueltig_ab: string) => ({
      id: gueltig_ab, mietverhaeltnis_id: 'mv-1', gueltig_ab, gueltig_bis: null, erfasst_am: HEUTE, herkunft: hand,
    });
    const aus = mitErsterHerkunft({
      beginn: '2013-03-01',
      kaltmieten: [{ ...stufe('2013-03-01'), betrag_cent: 1 }, { ...stufe('2019-01-01'), betrag_cent: 2 }],
      vorauszahlungen: [{ ...stufe('2013-03-01'), betriebskosten_cent: 1, heizkosten_cent: 0 }],
    }, { kaltmiete: 'lesefehler', vorauszahlung: 'vertrag' });
    expect(aus.kaltmieten!.map((k) => k.herkunft)).toEqual([{ art: 'lesefehler', datum: null }, hand]);
    expect(aus.vorauszahlungen[0].herkunft).toEqual({ art: 'vertrag', datum: null });
  });
});
