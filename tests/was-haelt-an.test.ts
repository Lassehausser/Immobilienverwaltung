// Was haelt an, und wann (ADR 0318, Issue #744 und #786).
//
// Rein und ohne Datenbank:
//   - welche Felder der Pruefseite sperren (`sperrend`), beim Mietvertrag und
//     bei der eigenen Abrechnung;
//   - dass die Uebernahme eines Vertrags weder an einer fehlenden
//     Vorauszahlung noch an einer fehlenden Kaltmiete anhaelt;
//   - dass eine fehlende Kaltmiete fehlt und nicht als 0 geschrieben wird
//     (`kaltmietenAus`), und welche Mietverhaeltnisse die Finanzen als
//     "ohne Kaltmiete" nennen (`fehlendeKaltmieten`).
// Alle Anschriften und Namen sind erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import { sucheHaus, type GeleseneAnschrift, type Hauskandidat } from '../lib/anschrift.ts';
import { erkenneHaus } from '../lib/server/wiedererkennung.ts';
import {
  hausklaerungAbrechnung, hausklaerungVertrag, nichtFragbarVertrag, rueckfragenZumVertrag, rueckfragenZurAbrechnung,
  SPEICHERPFLICHT_ABRECHNUNG, speicherpflichtVertrag, standAus,
} from '../lib/rueckfragen.ts';
import { pflichtfelderVertrag } from '../lib/lesezustand.ts';
import type { Vertragsfeld } from '../lib/server/vertragsvorschlag.ts';
import { ohneBlickVertrag, uebernahmemaengel, type Uebernahmeeingabe } from '../lib/server/uebernahme.ts';
import { kaltmietenAus } from '../lib/server/stammdaten.ts';
import { fehlendeKaltmieten, traegtKaltmiete } from '../lib/kaltmiete.ts';
import { kaltmieteFehltText } from '../app/texte/kaltmiete-fehlt.ts';
import type { Mietverhaeltnis, Objekt, Objektwahl, Rueckfragestand } from '../lib/vertrag.ts';

const BERLIN: Hauskandidat = { id: 'haus-1', strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' };
const HAMBURG: Hauskandidat = { id: 'haus-2', strasse: 'Beispielallee', hausnummer: '3', plz: '20095', ort: 'Hamburg' };
const HAEUSER: Objektwahl[] = [
  { objekt_id: 'haus-1', name: 'Musterweg 12' },
  { objekt_id: 'haus-2', name: 'Beispielallee 3' },
];
const PASST = { strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' };
const ANDERER_ORT = { strasse: 'Musterweg', hausnummer: '12', plz: '14467', ort: 'Potsdam' };

function vertragserkennung(a: GeleseneAnschrift, bestand: readonly Hauskandidat[]) {
  return sucheHaus(a, bestand, { wer: 'Der Vertrag', zweck: 'anlegen' }).erkennung;
}

function gelesen(wert: string | number | null, sicherheit = 0.97): Vertragsfeld {
  return { wert, sicherheit, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null };
}

function vertragsfelder(anschrift = PASST, aenderung: Record<string, Vertragsfeld> = {}): Record<string, Vertragsfeld> {
  return {
    beginn: gelesen('2019-03-01'),
    mieter_vorname: gelesen('Erika'),
    mieter_nachname: gelesen('Beispiel'),
    objekt_strasse: gelesen(anschrift.strasse),
    objekt_hausnummer: gelesen(anschrift.hausnummer),
    objekt_plz: gelesen(anschrift.plz),
    objekt_ort: gelesen(anschrift.ort),
    einheit_bezeichnung: gelesen('1. OG links'),
    kaltmiete_cent: gelesen(65_000),
    ...aenderung,
  };
}

/** `sperrend` ist immer eine Teilmenge von `felder`. */
function teilmenge(s: Rueckfragestand) {
  for (const f of s.sperrend ?? []) expect(s.felder).toContain(f);
}

describe('Was ein Dokument zum Speichern braucht (ADR 0318, Punkt 2)', () => {
  it('beim Mietvertrag Objekt, Einheit und die Pflichtfelder, keine Betraege', () => {
    expect(speicherpflichtVertrag({ objektNeu: false, einheitNeu: false }))
      .toEqual(['objekt', 'einheit', 'beginn', 'mieter_vorname', 'mieter_nachname']);
    const alle = speicherpflichtVertrag({ objektNeu: true, einheitNeu: true });
    expect(alle).toEqual(['objekt', 'einheit', ...pflichtfelderVertrag({ objektNeu: true, einheitNeu: true })]);
    for (const nicht of ['kaltmiete_cent', 'vorauszahlung_betriebskosten_cent', 'vorauszahlung_heizkosten_cent',
      'kaution_cent', 'wohnflaeche_hundertstel', 'personenzahl_bei_einzug']) {
      expect(alle).not.toContain(nicht);
    }
  });

  it('bei der eigenen Abrechnung Objekt und Zeitraum, nicht die Zahlen und nicht die Einheit', () => {
    expect(SPEICHERPFLICHT_ABRECHNUNG).toEqual(['objekt', 'abrechnungszeitraum']);
  });
});

describe('Was auf der Pruefseite des Mietvertrags sperrt', () => {
  const sicher = hausklaerungVertrag(vertragserkennung(PASST, [BERLIN]), PASST, [{ objekt_id: 'haus-1', name: 'Musterweg 12' }], {});

  it('sperren nur die Pflichtfelder, die fehlende Kaltmiete ist ein Hinweis', () => {
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, {
        beginn: gelesen('2019-03-01', 0.5), mieter_vorname: gelesen(null), mieter_nachname: gelesen('B', 0.4),
        einheit_bezeichnung: gelesen(null), kaltmiete_cent: gelesen(null),
      }),
      haus: sicher, einheitNeu: true, nichtFragbar: [], antworten: {},
    });
    expect(s.weg).toBe('pruefseite');
    expect(s.felder).toEqual(['beginn', 'mieter_vorname', 'mieter_nachname', 'einheit_bezeichnung', 'kaltmiete_cent']);
    expect(s.sperrend).toEqual(['beginn', 'mieter_vorname', 'mieter_nachname', 'einheit_bezeichnung']);
    teilmenge(s);
  });

  it('sperrt nichts, wenn nur Betraege offen sind', () => {
    const gruende = nichtFragbarVertrag({
      zurueckgeholt: false, mietanpassungen: 1, inMark: false, zusammenlegung: null, personenOhneNamen: false, lesung: true,
    });
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, {
        kaltmiete_cent: gelesen(null),
        vorauszahlung_betriebskosten_cent: gelesen(18_000, 0.4),
        kaution_cent: gelesen(195_000, 0.3),
      }),
      haus: sicher, einheitNeu: false, nichtFragbar: gruende, antworten: {},
    });
    expect(s.weg).toBe('pruefseite');
    expect(s.felder).toEqual(expect.arrayContaining(['kaltmiete_cent', 'vorauszahlung_betriebskosten_cent', 'kaution_cent']));
    expect(s.sperrend).toEqual([]);
  });

  it('sperrt das Objekt, wenn es offen ist', () => {
    const e = vertragserkennung(ANDERER_ORT, [BERLIN, HAMBURG]);
    const haus = hausklaerungVertrag(e, ANDERER_ORT, HAEUSER, {});
    expect(haus.frage).not.toBeNull();
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(ANDERER_ORT, {
        beginn: gelesen('2019-03-01', 0.5), mieter_vorname: gelesen('Erika', 0.5), mieter_nachname: gelesen('Beispiel', 0.5),
        objekt_plz: gelesen('14467', 0.5),
      }),
      haus, einheitNeu: false, nichtFragbar: [], antworten: {},
    });
    expect(s.weg).toBe('pruefseite');
    expect(s.sperrend).toEqual(['objekt', 'beginn', 'mieter_vorname', 'mieter_nachname']);
    // Bei einem vorhandenen Objekt ist die Anschrift keine Pflicht: unsicher
    // gelesen steht sie in `felder`, sperrt aber nicht.
    expect(s.felder).toContain('objekt_plz');
    expect(s.sperrend).not.toContain('objekt_plz');
    teilmenge(s);
  });

  /* Durchsicht 2026-10-07: solange das Objekt nicht feststeht, sperrt es,
     auch wenn es sich nicht per Frage klaeren laesst. */
  it('sperrt Objekt und Einheit, wenn der Bestand sich nicht lesen laesst', () => {
    const haus = hausklaerungVertrag(null, PASST, HAEUSER, {});
    expect(haus.objekt).toBeUndefined();
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, { einheit_bezeichnung: gelesen(null) }), haus, einheitNeu: null, nichtFragbar: [], antworten: {},
    });
    expect(s.weg).toBe('pruefseite');
    expect(s.sperrend).toEqual(['objekt', 'einheit', 'einheit_bezeichnung']);
    teilmenge(s);
  });

  it('fragt ohne jeden Kandidaten nur nach der nicht klar gelesenen Anschrift (ADR 0390, Punkt 4)', () => {
    // Bis zum 2026-10-16 ging ein Vertrag ohne jeden Kandidaten auf die
    // Pruefseite, und dort sperrten das Objekt und die unsichere Anschrift.
    // Seit ADR 0390 entsteht das Objekt ohne Frage; was an der Anschrift
    // fehlt, fragt die Kurzabfrage wie jedes Pflichtfeld.
    const fremd = { strasse: 'Fernstrasse', hausnummer: '9', plz: '80331', ort: 'München' };
    const haus = hausklaerungVertrag(vertragserkennung(fremd, [BERLIN]), fremd, HAEUSER, {});
    expect(haus).toMatchObject({ objekt: null, objekt_neu: true, frage: null });
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(fremd, { objekt_plz: gelesen(null), objekt_ort: gelesen('München', 0.5), einheit_bezeichnung: gelesen(null) }),
      haus, einheitNeu: true, nichtFragbar: [], antworten: {},
    });
    expect(s.weg).toBe('fragen');
    expect(s.objekt_neu).toBe(true);
    expect(s.rueckfragen.map((f) => f.feld).sort()).toEqual(['einheit_bezeichnung', 'objekt_ort', 'objekt_plz']);
  });

  it('sperrt nach "neu anlegen" die unsichere Anschrift, aber nicht mehr das Objekt', () => {
    const e = vertragserkennung(ANDERER_ORT, [BERLIN, HAMBURG]);
    const frage = hausklaerungVertrag(e, ANDERER_ORT, HAEUSER, {}).frage!;
    const antworten = { [frage.schluessel]: { antwort: 'neu', am: '2026-10-07T10:00:00Z' } };
    const haus = hausklaerungVertrag(e, ANDERER_ORT, HAEUSER, antworten);
    expect(haus.objekt).toBeNull();
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(ANDERER_ORT, {
        objekt_plz: gelesen('14467', 0.5), objekt_ort: gelesen('Potsdam', 0.5), objekt_strasse: gelesen('Musterweg', 0.5),
      }),
      haus, einheitNeu: true, nichtFragbar: [], antworten,
    });
    expect(s.weg).toBe('pruefseite');
    // Das Objekt steht fest (es wird neu angelegt); es zaehlt als Punkt und
    // steht in `felder`, sperrt aber nicht mehr.
    expect(s.felder).toContain('objekt');
    expect(s.sperrend).toEqual(['objekt_strasse', 'objekt_plz', 'objekt_ort']);
    teilmenge(s);
  });

  it('ist ausserhalb der Pruefseite leer, wie `felder`', () => {
    const ohne = rueckfragenZumVertrag({ felder: vertragsfelder(), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {} });
    expect(ohne).toMatchObject({ weg: 'ohne_pruefseite', felder: [], sperrend: [] });
    const fragen = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, { beginn: gelesen('2019-03-01', 0.5) }), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {},
    });
    expect(fragen).toMatchObject({ weg: 'fragen', felder: [], sperrend: [] });
    expect(standAus([], [])).toMatchObject({ weg: 'ohne_pruefseite', sperrend: [] });
  });
});

describe('Was auf der Pruefseite der eigenen Abrechnung sperrt', () => {
  const e = erkenneHaus(ANDERER_ORT, [BERLIN, HAMBURG], 'Die Abrechnung');
  const ECK = { zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', gesamtkosten: 440_344, vorauszahlung: 300_000, saldo: 140_344 };
  const stand = (gruende: string[]) => rueckfragenZurAbrechnung({
    gruende, haus: hausklaerungAbrechnung(gruende, null, e, ANDERER_ORT, HAEUSER, {}),
    gelesen: ECK, summeZeilenCent: 440_344, antworten: {},
  });

  it('sperren Objekt und Zeitraum, die drei Zahlen sind Hinweise', () => {
    const s = stand(['objekt', 'abrechnungszeitraum', 'gesamtkosten', 'vorauszahlung', 'saldo']);
    expect(s.weg).toBe('pruefseite');
    expect(s.felder).toEqual(['objekt', 'abrechnungszeitraum', 'gesamtkosten', 'vorauszahlung', 'saldo']);
    expect(s.sperrend).toEqual(['objekt', 'abrechnungszeitraum']);
    teilmenge(s);
  });

  /* Durchsicht 2026-10-07: das Objekt sperrt auch, wenn es keine Frage gibt. */
  it('sperrt das Objekt, wenn keine Anschrift gelesen ist', () => {
    const s = rueckfragenZurAbrechnung({
      gruende: ['objekt'], haus: hausklaerungAbrechnung(['objekt'], null, null, null, HAEUSER, {}),
      gelesen: ECK, summeZeilenCent: 440_344, antworten: {},
    });
    expect(s).toMatchObject({ weg: 'pruefseite', gruende: ['Auf der Abrechnung ist keine Anschrift gelesen.'] });
    expect(s.sperrend).toEqual(['objekt']);
    teilmenge(s);
  });

  it('sperrt das Objekt, wenn sich die Objekte nicht lesen lassen', () => {
    const s = rueckfragenZurAbrechnung({
      gruende: ['objekt', 'abrechnungszeitraum'], haus: hausklaerungAbrechnung(['objekt'], null, e, ANDERER_ORT, null, {}),
      gelesen: ECK, summeZeilenCent: 440_344, antworten: {},
    });
    expect(s.gruende).toContain('Ihre Objekte ließen sich gerade nicht lesen.');
    expect(s.sperrend).toEqual(['abrechnungszeitraum', 'objekt']);
    teilmenge(s);
  });

  it('sperrt das Objekt nach "keines davon"', () => {
    const offen = stand(['objekt']);
    const antworten = { [offen.rueckfragen[0].schluessel]: { antwort: 'keines', am: '2026-10-07T10:00:00Z' } };
    const s = rueckfragenZurAbrechnung({
      gruende: ['objekt'], haus: hausklaerungAbrechnung(['objekt'], null, e, ANDERER_ORT, HAEUSER, antworten),
      gelesen: ECK, summeZeilenCent: 440_344, antworten,
    });
    expect(s.weg).toBe('pruefseite');
    expect(s.sperrend).toEqual(['objekt']);
  });

  it('sperrt den Zeitraum, wenn er nicht klar gelesen ist und etwas anderes die Pruefseite braucht', () => {
    const s = stand(['positionen', 'abrechnungszeitraum']);
    expect(s.weg).toBe('pruefseite');
    expect(s.sperrend).toEqual(['abrechnungszeitraum']);
  });

  it('sperrt das Objekt nicht, wenn es am Dokument feststeht', () => {
    expect(stand(['positionen']).sperrend).toEqual([]);
  });

  it('sperrt nichts, wenn nur eine Zahl offen ist und etwas anderes die Pruefseite braucht', () => {
    const s = stand(['positionen', 'saldo']);
    expect(s.weg).toBe('pruefseite');
    expect(s.felder).toEqual(['saldo']);
    expect(s.sperrend).toEqual([]);
  });

  /* Gesetzt beim Bau (ADR 0318): den Weg ohne Blick halten die Zahlen weiter
     an. Gefragt wird also wie bisher, nur sperren sie auf der Pruefseite nicht. */
  it('fragt die Zahlen weiter, bevor sie ungesehen uebernommen wird', () => {
    const s = stand(['gesamtkosten']);
    expect(s).toMatchObject({ weg: 'fragen', offen: 1, sperrend: [] });
  });
});

describe('Die Uebernahme eines Vertrags haelt an keinem Betrag an', () => {
  const felder = vertragsfelder(PASST, {
    kaltmiete_cent: gelesen(null),
    vorauszahlung_betriebskosten_cent: gelesen(null),
    vorauszahlung_heizkosten_cent: gelesen(null),
  });
  const eingabe: Uebernahmeeingabe = {
    angesehen: false,
    objekt_id: 'haus-1',
    objekt: null,
    einheit_id: null,
    einheit: {
      bezeichnung: '1. OG links', etage: null, wohnflaeche_m2: null, miteigentumsanteil: null, zimmer: null,
      nutzungsart: 'wohnen', wird_vermietet: true, hat_feuerstaette: false,
    } as Uebernahmeeingabe['einheit'],
    mietverhaeltnis: {
      bezeichnung: 'Erika Beispiel', hauptmieter: { vorname: 'Erika', nachname: 'Beispiel' }, beginn: '2019-03-01', ende: null,
      kaltmiete_cent: 0, kaltmieten: [], kaution_cent: 0, vorauszahlungen: [], personenzahlen: [],
    } as unknown as Uebernahmeeingabe['mietverhaeltnis'],
  };

  it('ohne Blick: weder fehlende Kaltmiete noch fehlende Vorauszahlung', () => {
    expect(ohneBlickVertrag(eingabe, { felder, mieter: [] }, { objekt: { objekt_id: 'haus-1' }, einheit: null })).toEqual([]);
  });

  it('mit Blick: kein Mangel zu Kaltmiete oder Vorauszahlung', () => {
    const maengel = uebernahmemaengel(eingabe);
    expect(maengel.filter((m) => /Kaltmiete|Vorauszahlung/.test(m))).toEqual([]);
  });

  /* Durchsicht 2026-10-07: damit die Oberflaeche "fehlt" schicken kann statt
     0, nimmt der Server eine Stufe ohne Betrag an (`betrag_cent: null`). */
  it('nimmt eine Stufe ohne Betrag an, ohne Mangel', () => {
    const mit = {
      ...eingabe,
      mietverhaeltnis: { ...eingabe.mietverhaeltnis!, kaltmieten: [{ gueltig_ab: '2019-03-01', betrag_cent: null }] },
    } as Uebernahmeeingabe;
    expect(uebernahmemaengel(mit)).toEqual(uebernahmemaengel(eingabe));
    expect(kaltmietenAus(mit.mietverhaeltnis!)).toEqual([]);
  });
});

describe('Eine fehlende Kaltmiete fehlt und ist nicht 0 (ADR 0318, Punkt 6)', () => {
  const basis = { beginn: '2020-01-01', ende: null, kaltmiete_cent: 0, sonstige_miete_cent: 0 };

  it('schreibt eine Stufe ohne Betrag nicht, und die Stufe davor endet vor ihr', () => {
    const stufen = kaltmietenAus({
      ...basis,
      kaltmieten: [
        { gueltig_ab: '2020-01-01', betrag_cent: 50_000 },
        { gueltig_ab: '2022-01-01', betrag_cent: null },
      ],
    });
    expect(stufen).toEqual([{ gueltig_ab: '2020-01-01', gueltig_bis: '2021-12-31', betrag_cent: 50_000, sonstige_miete_cent: 0 }]);
  });

  it('schreibt eine angegebene 0 als Stufe', () => {
    expect(kaltmietenAus({ ...basis, kaltmieten: [{ gueltig_ab: '2020-01-01', betrag_cent: 0 }] }))
      .toEqual([{ gueltig_ab: '2020-01-01', gueltig_bis: null, betrag_cent: 0, sonstige_miete_cent: 0 }]);
  });

  it('schreibt ohne Reihe aus dem Einzelbetrag 0 keine Stufe, aus einem Betrag eine', () => {
    expect(kaltmietenAus({ ...basis, kaltmieten: [] })).toEqual([]);
    expect(kaltmietenAus({ ...basis })).toEqual([]);
    expect(kaltmietenAus({ ...basis, kaltmiete_cent: 70_000 }))
      .toEqual([{ gueltig_ab: '2020-01-01', gueltig_bis: null, betrag_cent: 70_000, sonstige_miete_cent: 0 }]);
  });
});

describe('Welche Mietverhaeltnisse die Finanzen ohne Kaltmiete nennen', () => {
  function mv(id: string, aenderung: Partial<Mietverhaeltnis> = {}): Mietverhaeltnis {
    return {
      id, einheit_id: 'e', beleg_id: null, bezeichnung: '', beginn: '2020-01-01', ende: null,
      hauptmieter: { vorname: 'Erika', nachname: 'Beispiel' }, kaltmiete_cent: 0, kaltmieten: [], kaution_cent: 0,
      vorauszahlungen: [], personenzahlen: [], ...aenderung,
    } as Mietverhaeltnis;
  }
  const objekt = (mvs: Mietverhaeltnis[]) => ({
    einheiten: [{ id: 'e', bezeichnung: 'EG links', mietverhaeltnisse: mvs }],
  }) as unknown as Pick<Objekt, 'einheiten'>;
  const JAHR = { von: '2025-01-01', bis: '2025-12-31' };

  it('nennt ein Mietverhaeltnis im Zeitraum ohne Stufe', () => {
    expect(fehlendeKaltmieten(objekt([mv('a')]), JAHR)).toEqual([{
      mietverhaeltnis_id: 'a', einheit_id: 'e', einheit: 'EG links', mieter: 'Erika Beispiel', beginn: '2020-01-01', ende: null,
    }]);
  });

  it('nennt keines mit Stufe, auch nicht mit einer Stufe von 0', () => {
    const stufe = (betrag: number) => [{
      id: 's', mietverhaeltnis_id: 'b', gueltig_ab: '2020-01-01', gueltig_bis: null, betrag_cent: betrag, erfasst_am: '2020-01-01',
    }] as unknown as Mietverhaeltnis['kaltmieten'];
    expect(fehlendeKaltmieten(objekt([mv('b', { kaltmieten: stufe(65_000) })]), JAHR)).toEqual([]);
    expect(fehlendeKaltmieten(objekt([mv('b', { kaltmieten: stufe(0) })]), JAHR)).toEqual([]);
    expect(traegtKaltmiete({ kaltmieten: stufe(0), kaltmiete_cent: 0 })).toBe(true);
  });

  it('nennt keines ausserhalb des Zeitraums, und keines mit altem Einzelbetrag', () => {
    expect(fehlendeKaltmieten(objekt([mv('c', { ende: '2024-12-31' })]), JAHR)).toEqual([]);
    expect(fehlendeKaltmieten(objekt([mv('d', { beginn: '2026-01-01' })]), JAHR)).toEqual([]);
    expect(fehlendeKaltmieten(objekt([mv('f', { kaltmieten: undefined, kaltmiete_cent: 60_000 })]), JAHR)).toEqual([]);
  });

  it('nennt den Mieter nicht, wenn kein Name dasteht', () => {
    expect(fehlendeKaltmieten(objekt([mv('g', { hauptmieter: { vorname: ' ', nachname: '' } as Mietverhaeltnis['hauptmieter'] })]), JAHR)[0].mieter)
      .toBeNull();
  });

  it('hat einen Satz, solange die Oberflaeche keinen eigenen hat', () => {
    expect(kaltmieteFehltText([])).toBeNull();
    const eins = fehlendeKaltmieten(objekt([mv('a')]), JAHR);
    expect(kaltmieteFehltText(eins)?.titel).toBe('Eine Kaltmiete fehlt');
    expect(kaltmieteFehltText([...eins, ...eins])?.titel).toBe('2 Kaltmieten fehlen');
  });
});
