// Gezielte Rueckfragen statt der Pruefseite (ADR 0297, Issue #744).
//
// Rein und ohne Datenbank: die Regel in lib/rueckfragen.ts, und was die
// Uebernahmen ohne Blick aus den Antworten machen (`ohneBlickVertrag`,
// `eingabeMitAntworten`, `folgtDenAntworten`). Was die Routen damit tun,
// laeuft nur gegen eine echte Datenbank in der CI und ist hier nicht
// geprueft. Alle Anschriften und Namen sind erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import { erkenneHaus } from '../lib/server/wiedererkennung.ts';
import { sucheHaus, type GeleseneAnschrift, type Hauskandidat } from '../lib/anschrift.ts';
import {
  antwortmangel, beantworteteWerte, GRENZE, vertragswerteNachAntworten, hausklaerungAbrechnung, hausklaerungVertrag, nichtFragbarVertrag,
  offenePunkte, rueckfrageartAus, rueckfragenZumVertrag, rueckfragenZurAbrechnung, standAus, wertfrage, wertGueltig,
  DOPPEL_ABGELEHNT, doppelBejaht, erhoehungFragbar, type Erhoehungsschreiben,
} from '../lib/rueckfragen.ts';
import { liesAntworten, type Hinweisantworten } from '../lib/beleg/hinweisantworten.ts';
import { felderNachAntworten, vertragsrueckfragen, type Vertragsfeld } from '../lib/server/vertragsvorschlag.ts';
import { gleicheErhoehungen, namensmaengel, ohneBlickVertrag, type Uebernahmeeingabe } from '../lib/server/uebernahme.ts';
import { eingabeMitAntworten, eingabeOhneKarte, folgtDenAntworten, mitRueckfragen } from '../lib/server/eigene-abrechnung.ts';
import { antwortenNach, feldAusSchluessel } from '../lib/server/rueckfragen.ts';
import { readFileSync } from 'node:fs';
import { pruefeEigeneAbrechnung, type GepruefteEigeneAbrechnung, type RohEigeneAbrechnung } from '../lib/beleg/pruefung.ts';
import type { DieselbeDatei, Objekt, Objektwahl, Rueckfrage } from '../lib/vertrag.ts';

const BERLIN: Hauskandidat = { id: 'haus-1', strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' };
const HAMBURG: Hauskandidat = { id: 'haus-2', strasse: 'Beispielallee', hausnummer: '3', plz: '20095', ort: 'Hamburg' };
const HAEUSER: Objektwahl[] = [
  { objekt_id: 'haus-1', name: 'Musterweg 12' },
  { objekt_id: 'haus-2', name: 'Beispielallee 3' },
];

/** Der Fall aus #729: Strasse und Hausnummer gleich, Postleitzahl und Ort anders. */
const ANDERER_ORT = { strasse: 'Musterweg', hausnummer: '12', plz: '14467', ort: 'Potsdam' };
const PASST = { strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' };

/** Wie der Vertragsvorschlag erkennt: mit dem Zweck "anlegen" (ADR 0294). */
function vertragserkennung(a: GeleseneAnschrift, bestand: readonly Hauskandidat[]) {
  return sucheHaus(a, bestand, { wer: 'Der Vertrag', zweck: 'anlegen' }).erkennung;
}

function antwort(antwort: string, wert?: string): { antwort: string; am: string; wert?: string } {
  return wert === undefined ? { antwort, am: '2026-10-06T10:00:00Z' } : { antwort, am: '2026-10-06T10:00:00Z', wert };
}

function gelesen(wert: string | number | null, sicherheit = 0.97): Vertragsfeld {
  return { wert, sicherheit, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null };
}

/** Ein Vertrag zu Musterweg 12, jedes Pflichtfeld klar, wo nichts anderes steht. */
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
    ...aenderung,
  };
}

describe('Werte und Antworten', () => {
  it('prueft die Form eines Werts', () => {
    expect(wertGueltig('datum', '2019-03-01')).toBe(true);
    expect(wertGueltig('datum', '2019-02-30')).toBe(false);
    expect(wertGueltig('zeitraum', '2024-01-01/2024-12-31')).toBe(true);
    expect(wertGueltig('zeitraum', '2024-12-31/2024-01-01')).toBe(false);
    expect(wertGueltig('cent', '300000')).toBe(true);
    expect(wertGueltig('cent', '-140344')).toBe(false);
    expect(wertGueltig('cent', '-140344', true)).toBe(true);
    expect(wertGueltig('cent', '3.000,00')).toBe(false);
    expect(wertGueltig('text', '  ')).toBe(false);
  });

  it('erkennt den Schluessel einer Rueckfrage und keinen Hinweis', () => {
    expect(rueckfrageartAus('rueckfrage_wert|beginn|2019-03-01')).toBe('rueckfrage_wert');
    expect(rueckfrageartAus('vertrag_anderer_vermieter|x')).toBeNull();
    expect(rueckfrageartAus('rueckfrage_haus')).toBeNull();
  });

  it('fragt nach einem gelesenen Wert mit stimmt oder anders, nach einem leeren nur nach dem Wert', () => {
    const f = wertfrage('beginn', '2019-03-01', {});
    expect(f.satz).toBe('Wir haben als Mietbeginn den 01.03.2019 gelesen, aber nicht sicher. Stimmt das?');
    expect(f.antworten).toEqual(['stimmt', 'anders']);
    const leer = wertfrage('beginn', null, {});
    expect(leer.gelesen).toBeNull();
    expect(leer.antworten).toEqual(['anders']);
    expect(leer.satz).toBe('Mietbeginn: nicht sicher gelesen. Wann begann das Mietverhältnis?');
  });

  it('nennt ein Ergebnis als Nachzahlung oder Guthaben', () => {
    expect(wertfrage('saldo', 140_344, {}).satz).toContain('eine Nachzahlung von 1.403,44 €');
    expect(wertfrage('saldo', -2_500, {}).satz).toContain('ein Guthaben von 25,00 €');
  });

  it('weist eine Antwort ab, die nicht zur Frage passt', () => {
    const f = wertfrage('beginn', '2019-03-01', {});
    expect(antwortmangel(f, 'stimmt', null)).toBeNull();
    expect(antwortmangel(f, 'anders', '2019-04-01')).toBeNull();
    expect(antwortmangel(f, 'anders', '01.04.2019')).toMatch(/Tragen Sie ein Datum ein/);
    expect(antwortmangel(f, 'anders', null)).not.toBeNull();
    expect(antwortmangel(f, 'stimmt', '2019-04-01')).not.toBeNull();
    expect(antwortmangel(f, 'ja', null)).toBe('Diese Antwort passt nicht zu dieser Frage.');
    expect(antwortmangel(wertfrage('beginn', null, {}), 'stimmt', null)).not.toBeNull();
  });

  it('laesst eine Antwort fallen, wenn ein anderer Wert gelesen wird', () => {
    const antworten = { 'rueckfrage_wert|beginn|2019-03-01': antwort('stimmt') };
    expect(wertfrage('beginn', '2019-03-01', antworten).antwort?.antwort).toBe('stimmt');
    expect(wertfrage('beginn', '2019-03-02', antworten).antwort).toBeNull();
  });

  it('nimmt den Wert der Antwort, bei stimmt den gelesenen', () => {
    const fragen = [
      wertfrage('beginn', '2019-03-01', { 'rueckfrage_wert|beginn|2019-03-01': antwort('stimmt') }),
      wertfrage('mieter_nachname', 'Beispie1', { 'rueckfrage_wert|mieter_nachname|Beispie1': antwort('anders', 'Beispiel') }),
      wertfrage('mieter_vorname', 'Erika', {}),
    ];
    expect([...beantworteteWerte({ rueckfragen: fragen })]).toEqual([['beginn', '2019-03-01'], ['mieter_nachname', 'Beispiel']]);
  });

  /* Die Spalte gehoert beiden: Hinweise und Rueckfragen. Schreibt eine Antwort
     auf einen Hinweis die Spalte zurueck, darf der Wert einer Rueckfrage nicht
     verloren gehen. */
  it('behaelt beim Lesen der Spalte den Wert einer Antwort', () => {
    expect(liesAntworten({ a: { antwort: 'anders', am: 'x', wert: '2019-04-01' }, b: { antwort: 'ja', am: 'y' } }))
      .toEqual({ a: { antwort: 'anders', am: 'x', wert: '2019-04-01' }, b: { antwort: 'ja', am: 'y' } });
  });
});

describe('Das Objekt eines Mietvertrags', () => {
  const anderer = vertragserkennung(ANDERER_ORT, [BERLIN, HAMBURG]);

  it('fragt nicht, wenn das Objekt sicher erkannt ist', () => {
    const k = hausklaerungVertrag(vertragserkennung(PASST, [BERLIN, HAMBURG]), PASST, HAEUSER, {});
    expect(k).toMatchObject({ frage: null, objekt: 'haus-1', nicht_fragbar: null });
  });

  it('fragt beim anderen Ort kurz, ob es dasselbe Objekt ist (ADR 0390, Punkt 5)', () => {
    // Bis zum 2026-10-16 stand hier die Objektfrage mit allen Objekten zur
    // Wahl („Gehört der Vertrag zum Objekt …?“). Seit ADR 0390 die kurze
    // Frage nach dem einen Kandidaten: Ja, oder Nein, ein anderes Objekt.
    expect(anderer.antwort).toBe('nicht_sicher');
    const k = hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, {});
    expect(k.objekt).toBeUndefined();
    expect(k.frage?.kandidat).toEqual({ objekt_id: 'haus-1', name: 'Musterweg 12' });
    expect(k.frage?.auswahl.map((o) => o.objekt_id)).toEqual(['haus-1']);
    expect(k.frage?.antworten).toEqual(['dieses', 'neu']);
    expect(k.frage?.dasselbe_objekt).toBe(true);
    expect(k.frage?.gelesen).toBe('Musterweg 12, 14467 Potsdam');
    // Nur die Frage; warum gefragt wird, steht daneben (Issue #922, Notiz 44).
    expect(k.frage?.satz).toBe('Gelesen: „Musterweg 12, 14467 Potsdam“. Ist das dasselbe Objekt wie „Musterweg 12“?');
    expect(k.frage?.begruendung).toBe(anderer.satz);
    expect(k.frage?.abweichungen.map((a) => a.feld).sort()).toEqual(['ort', 'plz']);
  });

  // Issue #874: der Grund fuehrt zum Feld, ausser wenn der Bestand nicht zu lesen war.
  it('nennt fuer einen Grund zum Objekt das Feld, zu dem er fuehrt', () => {
    // Seit ADR 0390 gibt es fuer ein Objekt ohne Kandidaten keinen Grund mehr;
    // der Fall hier ist der Satz bei mehreren Objekten an einer Anschrift.
    const satz = 'An dieser Anschrift steht schon ein Objekt. Wählen Sie es aus, oder legen Sie ein weiteres an.';
    expect(standAus([], [satz], [], [], [{ grund: satz, feld: 'objekt' }]).sprungziele)
      .toEqual([{ grund: satz, feld: 'objekt' }]);
    // Ein Ziel ohne seinen Grund in `gruende` faellt weg, und ohne Pruefseite gibt es keines.
    expect(standAus([], ['Anderer Grund.'], [], [], [{ grund: satz, feld: 'objekt' }]).sprungziele).toEqual([]);
    expect(standAus([], [], [], [], [{ grund: satz, feld: 'objekt' }]).sprungziele).toEqual([]);
  });

  it('nimmt das gewaehlte Objekt, und keines, das nicht zur Wahl steht', () => {
    const schluessel = hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, {}).frage!.schluessel;
    // Zur Wahl steht seit ADR 0390 nur der Kandidat.
    expect(hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, { [schluessel]: antwort('dieses', 'haus-1') }).objekt)
      .toBe('haus-1');
    expect(hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, { [schluessel]: antwort('dieses', 'haus-2') }).objekt)
      .toBeUndefined();
    expect(hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, { [schluessel]: antwort('dieses', 'haus-9') }).objekt)
      .toBeUndefined();
  });

  it('fragt nach neu anlegen nicht mehr nach der Eigentuemergemeinschaft (ADR 0337)', () => {
    // Bis zum 2026-10-10 folgte hier die Folgefrage `rueckfrage_weg` (ADR 0297).
    // Seit ADR 0337 fragt die Abrechnung, und das neue Objekt entsteht offen.
    const schluessel = hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, {}).frage!.schluessel;
    const neu = hausklaerungVertrag(anderer, ANDERER_ORT, HAEUSER, { [schluessel]: antwort('neu') });
    expect(neu.objekt).toBeNull();
    expect(neu.folgefrage).toBeNull();
    expect(neu.ist_weg).toBeUndefined();
  });

  it('fragt bei mehreren ohne Kandidaten', () => {
    const zwei = [BERLIN, { ...BERLIN, id: 'haus-3', plz: '10117' }];
    const e = vertragserkennung({ strasse: 'Musterweg', hausnummer: '12', plz: null, ort: null }, zwei);
    expect(e.antwort).toBe('mehrere');
    const k = hausklaerungVertrag(e, null, [...HAEUSER, { objekt_id: 'haus-3', name: 'Musterweg 12 (2)' }], {});
    expect(k.frage?.kandidat).toBeNull();
    expect(k.frage?.auswahl.slice(0, 2).map((o) => o.objekt_id)).toEqual(['haus-1', 'haus-3']);
  });

  /* Ohne Kandidaten entsteht ein neues Objekt, seit ADR 0390 (Punkt 4) ohne
     Frage und ohne Pruefseite; bis zum 2026-10-16 ging es ueber die
     Pruefseite (ADR 0149). Ohne lesbaren Bestand weiter die Pruefseite. */
  it('legt ohne Kandidaten ohne Frage neu an, und braucht ohne lesbaren Bestand die Pruefseite', () => {
    const fremd = vertragserkennung({ strasse: 'Fernstrasse', hausnummer: '9', plz: '80331', ort: 'München' }, [BERLIN]);
    expect(hausklaerungVertrag(fremd, null, HAEUSER, {}))
      .toMatchObject({ frage: null, objekt: null, objekt_neu: true, nicht_fragbar: null });
    expect(hausklaerungVertrag(null, null, HAEUSER, {}).nicht_fragbar).not.toBeNull();
    expect(hausklaerungVertrag(anderer, ANDERER_ORT, null, {}).nicht_fragbar).not.toBeNull();
  });
});

describe('Die Rueckfragen zu einem Mietvertrag', () => {
  const sicher = hausklaerungVertrag(vertragserkennung(PASST, [BERLIN]), PASST, HAEUSER, {});

  it('uebernimmt ohne Frage, wenn alles klar ist', () => {
    expect(rueckfragenZumVertrag({ felder: vertragsfelder(), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {} }))
      .toMatchObject({ weg: 'ohne_pruefseite', rueckfragen: [], offen: 0 });
  });

  it('fragt einen unsicheren Mietbeginn einzeln', () => {
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, { beginn: gelesen('2019-03-01', 0.5) }), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {},
    });
    expect(s).toMatchObject({ weg: 'fragen', offen: 1 });
    expect(s.rueckfragen.map((f) => f.feld)).toEqual(['beginn']);
  });

  it('nimmt die Pruefseite bei mehr als drei Punkten, mit den Feldern, die eine Eingabe brauchen', () => {
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, {
        beginn: gelesen('2019-03-01', 0.5), mieter_vorname: gelesen(null), mieter_nachname: gelesen('B', 0.4),
        einheit_bezeichnung: gelesen(null), kaltmiete_cent: gelesen(65_000, 0.5),
      }),
      haus: sicher, einheitNeu: true, nichtFragbar: [], antworten: {},
    });
    expect(GRENZE).toBe(3);
    expect(s.weg).toBe('pruefseite');
    expect(s.felder).toEqual(['beginn', 'mieter_vorname', 'mieter_nachname', 'einheit_bezeichnung', 'kaltmiete_cent']);
    /* Eine Zaehlung, die der Zeilen der Maske, und ohne die Grenze (ADR 0417,
       Issue #1319). Bis zum 2026-10-26: „Es sind 4 Angaben offen, mehr als 3.“ */
    expect(s.gruende).toEqual(['Im Mietvertrag sind 4 Angaben zu prüfen.']);
    expect(s.offene_punkte).toEqual([
      { name: 'Lage der Einheit', felder: ['einheit_bezeichnung'], sperrt: true },
      { name: 'Mietbeginn', felder: ['beginn'], sperrt: true },
      { name: 'Kaltmiete je Monat', felder: ['kaltmiete_cent'], sperrt: false },
      { name: 'Hauptmieter', felder: ['mieter_vorname', 'mieter_nachname'], sperrt: true },
    ]);
    expect(s.gruende.join(' ')).not.toContain(String(GRENZE));
  });

  it('nimmt die Pruefseite, wenn etwas keine Frage ist, auch bei nur einem Punkt', () => {
    const gruende = nichtFragbarVertrag({
      zurueckgeholt: false, mietanpassungen: 1, inMark: false, zusammenlegung: null, personenOhneNamen: false, lesung: true,
    });
    const s = rueckfragenZumVertrag({ felder: vertragsfelder(), haus: sicher, einheitNeu: false, nichtFragbar: gruende, antworten: {} });
    expect(s).toMatchObject({ weg: 'pruefseite', gruende: ['Zum Vertrag gehören Mietanpassungen, die zu bestätigen sind.'] });
  });

  it('zaehlt nach neu anlegen die unsichere Anschrift dazu', () => {
    const e = vertragserkennung(ANDERER_ORT, [BERLIN]);
    const frage = hausklaerungVertrag(e, ANDERER_ORT, HAEUSER, {}).frage!;
    const antworten: Hinweisantworten = { [frage.schluessel]: antwort('neu') };
    const neu = hausklaerungVertrag(e, ANDERER_ORT, HAEUSER, antworten);
    const felder = vertragsfelder(ANDERER_ORT, {
      objekt_plz: gelesen('14467', 0.5), objekt_ort: gelesen('Potsdam', 0.5), objekt_strasse: gelesen('Musterweg', 0.5),
    });
    const s = rueckfragenZumVertrag({ felder, haus: neu, einheitNeu: true, nichtFragbar: [], antworten });
    // Objekt, Strasse, Postleitzahl, Ort: vier, die Folgefrage zaehlt nicht.
    expect(s.weg).toBe('pruefseite');
    const zwei = rueckfragenZumVertrag({
      felder: vertragsfelder(ANDERER_ORT, { objekt_plz: gelesen('14467', 0.5) }), haus: neu, einheitNeu: true, nichtFragbar: [], antworten,
    });
    // Ohne die Folgefrage zur Eigentuemergemeinschaft (ADR 0337) bleibt nur der Wert offen.
    expect(zwei).toMatchObject({ weg: 'fragen', offen: 1 });
    expect(zwei.rueckfragen.map((f) => f.art)).toEqual(['rueckfrage_haus', 'rueckfrage_wert']);
  });

  it('ist nach der letzten Antwort ohne Pruefseite', () => {
    const felder = vertragsfelder(PASST, { beginn: gelesen('2019-03-01', 0.5) });
    const s = rueckfragenZumVertrag({
      felder, haus: sicher, einheitNeu: false, nichtFragbar: [],
      antworten: { 'rueckfrage_wert|beginn|2019-03-01': antwort('anders', '2019-04-01') },
    });
    expect(s).toMatchObject({ weg: 'ohne_pruefseite', offen: 0 });
    expect(felderNachAntworten(felder, s).beginn).toMatchObject({ wert: '2019-04-01', verankert: true, sicherheit: null });
  });
});

describe('Die Uebernahme ohne Blick nach den Rueckfragen (ADR 0297)', () => {
  const objekt = (id: string, strasse: string, hausnummer: string, plz: string, ort: string): Objekt => ({
    id, bezeichnung: `${strasse} ${hausnummer}`, strasse, hausnummer, plz, ort, einheiten: [],
  } as unknown as Objekt);
  const OBJEKTE = [objekt('haus-1', 'Musterweg', '12', '10115', 'Berlin'), objekt('haus-2', 'Beispielallee', '3', '20095', 'Hamburg')];

  function rueckfragen(felder: Record<string, Vertragsfeld>, antworten: Hinweisantworten) {
    const e = vertragserkennung(
      { strasse: String(felder.objekt_strasse.wert), hausnummer: String(felder.objekt_hausnummer.wert),
        plz: String(felder.objekt_plz.wert), ort: String(felder.objekt_ort.wert) },
      [BERLIN, HAMBURG],
    );
    return vertragsrueckfragen({
      felder, mieter: [], objekte: OBJEKTE, haeuser: HAEUSER,
      zuordnung: { objekt: null, einheit: null, erkennung: e }, tag: '2026-10-06', personen: [], kopfId: 'k',
      antworten, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
  }

  function eingabe(objektId: string | null, beginn = '2019-03-01', nachname = 'Beispiel', istWeg = false): Uebernahmeeingabe {
    return {
      angesehen: false,
      objekt_id: objektId,
      objekt: objektId === null ? {
        bezeichnung: 'Musterweg 12', strasse: 'Musterweg', hausnummer: '12', plz: '14467', ort: 'Potsdam', ist_weg: istWeg,
      } as Uebernahmeeingabe['objekt'] : null,
      einheit_id: null,
      einheit: { bezeichnung: '1. OG links' } as Uebernahmeeingabe['einheit'],
      mietverhaeltnis: {
        bezeichnung: `Erika ${nachname}`, hauptmieter: { vorname: 'Erika', nachname }, beginn, ende: null,
        kaltmiete_cent: 0, kaution_cent: 0,
      } as unknown as Uebernahmeeingabe['mietverhaeltnis'],
    };
  }

  const felder = vertragsfelder(ANDERER_ORT);
  const vorlage = { felder, mieter: [] };
  const frage = (): Rueckfrage => rueckfragen(felder, {}).stand.rueckfragen[0];

  it('haelt an, solange die Frage zum Objekt offen ist, und nennt das Feld', () => {
    const r = rueckfragen(felder, {});
    expect(r.stand.weg).toBe('fragen');
    expect(ohneBlickVertrag(eingabe('haus-1'), vorlage, { objekt: null, einheit: null }, r))
      .toEqual(['objekt']);
  });

  it('nimmt nach "dieses" genau das beantwortete Objekt', () => {
    const r = rueckfragen(felder, { [frage().schluessel]: antwort('dieses', 'haus-1') });
    expect(r.stand.weg).toBe('ohne_pruefseite');
    const vorschlag = { objekt: null, einheit: null, erkennung: vertragserkennung(ANDERER_ORT, [BERLIN, HAMBURG]) };
    expect(ohneBlickVertrag(eingabe('haus-1'), vorlage, vorschlag, r)).toEqual([]);
    expect(ohneBlickVertrag(eingabe('haus-2'), vorlage, vorschlag, r))
      .toEqual(['Das Objekt ist anders, als Sie es auf die Rückfrage beantwortet haben.']);
    // Ohne die Antwort haelt die Grenze an wie bisher.
    expect(ohneBlickVertrag(eingabe('haus-1'), vorlage, vorschlag).length).toBeGreaterThan(0);
  });

  it('legt nach "neu" ohne Frage zur Eigentuemergemeinschaft neu an (ADR 0337)', () => {
    // Bis zum 2026-10-10 brauchte es dafuer die Antwort auf `rueckfrage_weg`,
    // und die Anfrage musste sie tragen. Seit ADR 0337 entsteht das Objekt
    // offen, gleich was die Anfrage dazu sagt.
    const schluessel = frage().schluessel;
    const r = rueckfragen(felder, { [schluessel]: antwort('neu') });
    expect(r.stand.weg).toBe('ohne_pruefseite');
    expect(r.stand.rueckfragen.some((f) => f.art === 'rueckfrage_weg')).toBe(false);
    const vorschlag = { objekt: null, einheit: null };
    expect(ohneBlickVertrag(eingabe(null, '2019-03-01', 'Beispiel', true), vorlage, vorschlag, r)).toEqual([]);
    expect(ohneBlickVertrag(eingabe(null, '2019-03-01', 'Beispiel', false), vorlage, vorschlag, r)).toEqual([]);
  });

  it('verlangt beim beantworteten Wert genau den Wert der Antwort', () => {
    const unsicher = vertragsfelder(PASST, { mieter_nachname: gelesen('Beispie1', 0.5) });
    const r = rueckfragen(unsicher, { 'rueckfrage_wert|mieter_nachname|Beispie1': antwort('anders', 'Beispiel') });
    expect(r.stand.weg).toBe('ohne_pruefseite');
    const vorschlag = { objekt: { objekt_id: 'haus-1' }, einheit: null };
    const v = { felder: unsicher, mieter: [] };
    expect(ohneBlickVertrag(eingabe('haus-1', '2019-03-01', 'Beispiel'), v, vorschlag, r)).toEqual([]);
    expect(ohneBlickVertrag(eingabe('haus-1', '2019-03-01', 'Beispie1'), v, vorschlag, r)).toContain('mieter_nachname');
  });
});

/** Eine gepruefte Abrechnung zu Musterweg 1, 10115 Berlin, wie in tests/eigene-abrechnung-nach-lesen.test.ts. */
function geprueft(ueber: Partial<RohEigeneAbrechnung> = {}): GepruefteEigeneAbrechnung {
  return pruefeEigeneAbrechnung({
    dokumentart: 'eigene_abrechnung', anmerkung: null, absender: 'Beispiel Verwaltung GmbH',
    objekt_strasse: 'Musterweg', objekt_hausnummer: '12', objekt_plz: '14467', objekt_ort: 'Potsdam',
    einheit_bezeichnung: 'DG rechts',
    abrechnungszeitraum_von: '2024-01-01', abrechnungszeitraum_bis: '2024-12-31',
    erstellt_am: '2025-11-18', gesamtflaeche: null, gesamt_personen: null, einheiten_gesamt: '1',
    bezugsgroesse_einheit: null,
    gesamtkosten: '4.403,44 €', vorauszahlung: '3.000,00 €', saldo: '1.403,44 €',
    kostenarten: [
      { kostenart_text: 'Grundsteuer', gesamtbetrag: '230,78', schluessel_text: 'Fläche', grundanteil_prozent: null,
        bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '230,78', fundstelle: null },
      { kostenart_text: 'Frisch- und Abwasser', gesamtbetrag: '4.172,66', schluessel_text: 'Fläche', grundanteil_prozent: null,
        bezugsgroesse_gesamt: null, bezugsgroesse_einheit: null, betrag_einheit: '4.172,66', fundstelle: null },
    ],
    ...ueber,
  });
}

describe('Die Rueckfragen zu einer eigenen Abrechnung', () => {
  const e = erkenneHaus(ANDERER_ORT, [BERLIN, HAMBURG], 'Die Abrechnung');
  const ECK = { zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', gesamtkosten: 440_344, vorauszahlung: 300_000, saldo: 140_344 };

  function stand(gruende: string[], antworten: Hinweisantworten = {}, gelesen = ECK, summe: number | null = 440_344) {
    return rueckfragenZurAbrechnung({
      gruende, haus: hausklaerungAbrechnung(gruende, null, e, ANDERER_ORT, HAEUSER, antworten),
      gelesen, summeZeilenCent: summe, antworten,
    });
  }

  it('fragt nach dem Objekt beim anderen Ort, ohne neu anlegen', () => {
    const s = stand(['objekt']);
    expect(s).toMatchObject({ weg: 'fragen', offen: 1 });
    expect(s.rueckfragen[0]).toMatchObject({ art: 'rueckfrage_haus', antworten: ['dieses', 'keines'] });
    expect(s.rueckfragen[0].satz).toMatch(/Gehört die Abrechnung zum Objekt Musterweg 12\?$/);
  });

  it('nennt beim abweichenden Objekt am Dokument beide vorn', () => {
    const sicher = erkenneHaus(PASST, [BERLIN, HAMBURG], 'Die Abrechnung');
    const k = hausklaerungAbrechnung(['objekt_weicht_ab'], 'haus-2', sicher, PASST, HAEUSER, {});
    expect(k.frage?.kandidat?.objekt_id).toBe('haus-1');
    expect(k.frage?.auswahl.map((o) => o.objekt_id)).toEqual(['haus-1', 'haus-2']);
    // Nur die Frage, die Begruendung daneben (Issue #922, Notiz 44).
    expect(k.frage?.satz).toBe('Zu welchem Objekt gehört die Abrechnung?');
    expect(k.frage?.begruendung).toMatch(/beim Objekt Beispielallee 3 abgelegt/);
  });

  it('braucht ohne eigene Objekte und ohne lesbaren Bestand die Pruefseite', () => {
    expect(hausklaerungAbrechnung(['objekt'], null, e, ANDERER_ORT, [], {}).nicht_fragbar).not.toBeNull();
    expect(hausklaerungAbrechnung(['objekt'], null, e, ANDERER_ORT, null, {}).nicht_fragbar).not.toBeNull();
  });

  /* Darf nicht (Durchsicht 1): ohne Kandidaten eine Wahl aus allen Objekten
     anbieten. Wer die Frage loswerden will, nimmt irgendeines. */
  it('fragt ohne Kandidaten nicht, sondern nimmt die Pruefseite', () => {
    const fremd = { strasse: 'Fernstrasse', hausnummer: '9', plz: '80331', ort: 'München' };
    const k = hausklaerungAbrechnung(['objekt'], null, erkenneHaus(fremd, [BERLIN, HAMBURG], 'Die Abrechnung'), fremd, HAEUSER, {});
    expect(k).toMatchObject({ frage: null, nicht_fragbar: 'Die Anschrift auf der Abrechnung passt zu keinem Ihrer Objekte.' });
    const ohne = hausklaerungAbrechnung(['objekt'], null, erkenneHaus(null, [BERLIN], 'Die Abrechnung'), null, HAEUSER, {});
    expect(ohne.nicht_fragbar).toBe('Auf der Abrechnung ist keine Anschrift gelesen.');
  });

  it('fuehrt mit "keines davon" auf die Pruefseite', () => {
    const schluessel = stand(['objekt']).rueckfragen[0].schluessel;
    expect(stand(['objekt'], { [schluessel]: antwort('keines') })).toMatchObject({
      weg: 'pruefseite', gruende: ['Die Abrechnung gehört nach Ihrer Antwort zu keinem Ihrer Objekte.'],
      // Der Satz fuehrt zum Feld (Issue #874).
      sprungziele: [{ grund: 'Die Abrechnung gehört nach Ihrer Antwort zu keinem Ihrer Objekte.', feld: 'objekt' }],
    });
    const f = stand(['objekt']).rueckfragen[0];
    expect(antwortmangel(f, 'neu', null)).not.toBeNull();
    expect(antwortmangel(f, 'keines', 'haus-1')).not.toBeNull();
    expect(antwortmangel(f, 'dieses', 'haus-9')).not.toBeNull();
  });

  it('fragt Zeitraum und Zahlen einzeln', () => {
    const s = stand(['abrechnungszeitraum', 'vorauszahlung']);
    expect(s.rueckfragen.map((f) => [f.feld, f.gelesen])).toEqual([
      ['abrechnungszeitraum', '2024-01-01/2024-12-31'], ['vorauszahlung', '300000'],
    ]);
  });

  /* Ein unsicher gelesenes Ergebnis laesst die Rechenprobe oft gerade deshalb
     scheitern. Sie entscheidet nach der Antwort. */
  it('laesst die Rechenprobe nach der Antwort entscheiden', () => {
    const verlesen = { ...ECK, saldo: 148_344 };
    const offen = stand(['saldo', 'rechenprobe', 'gesamtkosten_unstimmig'], {}, verlesen);
    expect(offen).toMatchObject({ weg: 'fragen', offen: 1 });
    const schluessel = offen.rueckfragen[0].schluessel;
    expect(stand(['saldo', 'rechenprobe', 'gesamtkosten_unstimmig'], { [schluessel]: antwort('anders', '140344') }, verlesen))
      .toMatchObject({ weg: 'ohne_pruefseite' });
    expect(stand(['saldo', 'rechenprobe', 'gesamtkosten_unstimmig'], { [schluessel]: antwort('stimmt') }, verlesen))
      .toMatchObject({ weg: 'pruefseite' });
  });

  it('nimmt die Pruefseite, wenn eine Gegenprobe an keinem gefragten Wert haengt', () => {
    expect(stand(['rechenprobe'])).toMatchObject({ weg: 'pruefseite' });
  });

  it('nimmt die Pruefseite, wenn eine Antwort eine Gegenprobe kippt, die vorher stimmte', () => {
    const offen = stand(['vorauszahlung']);
    const s = stand(['vorauszahlung'], { [offen.rueckfragen[0].schluessel]: antwort('anders', '250000') });
    expect(s).toMatchObject({ weg: 'pruefseite' });
  });

  it('nimmt die Pruefseite bei einem Doppel und bei jedem Grund, den sie nicht kennt', () => {
    expect(stand(['dieselbe_datei'])).toMatchObject({ weg: 'pruefseite', gruende: ['Dieselbe Datei ist schon als anderes Dokument hochgeladen.'] });
    expect(stand(['etwas_neues'])).toMatchObject({ weg: 'pruefseite' });
    expect(stand(['positionen', 'saldo'])).toMatchObject({ weg: 'pruefseite' });
  });

  it('uebernimmt nach den Antworten mit Objekt und Werten der Antworten', () => {
    const g = geprueft();
    const gruende = ['objekt', 'vorauszahlung'];
    const ohne = stand(gruende);
    const antworten = {
      [ohne.rueckfragen[0].schluessel]: antwort('dieses', 'haus-1'),
      [ohne.rueckfragen[1].schluessel]: antwort('stimmt'),
    };
    const s = stand(gruende, antworten);
    expect(s.weg).toBe('ohne_pruefseite');
    const e1 = eingabeMitAntworten(g, 'haus-1', s);
    expect(e1).toEqual(eingabeOhneKarte(g, 'haus-1'));
    expect(folgtDenAntworten(e1, g, null, s)).toBe(true);
    expect(folgtDenAntworten(eingabeOhneKarte(g, 'haus-2'), g, null, s)).toBe(false);

    const zeitraum = stand(['objekt', 'abrechnungszeitraum']);
    const z = stand(['objekt', 'abrechnungszeitraum'], {
      [zeitraum.rueckfragen[0].schluessel]: antwort('dieses', 'haus-1'),
      [zeitraum.rueckfragen[1].schluessel]: antwort('anders', '2024-01-01/2024-06-30'),
    });
    const e2 = eingabeMitAntworten(g, 'haus-1', z);
    expect([e2.zeitraum_von, e2.zeitraum_bis]).toEqual(['2024-01-01', '2024-06-30']);
    expect(folgtDenAntworten(eingabeOhneKarte(g, 'haus-1'), g, null, z)).toBe(false);
  });

  it('zaehlt die Grenze ueber alle Punkte', () => {
    expect(standAus([], []).weg).toBe('ohne_pruefseite');
    expect(stand(['objekt', 'abrechnungszeitraum', 'vorauszahlung', 'saldo']).weg).toBe('pruefseite');
  });
});

describe('Darf nicht, nach der ersten Durchsicht (ADR 0297)', () => {
  const objekt = (id: string, einheiten: unknown[] = []): Objekt => ({
    id, bezeichnung: id, strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin', einheiten,
  } as unknown as Objekt);

  it('nimmt einen alten Wert nicht in den Antwortwerten, wenn anders gelesen wird', () => {
    const felder = vertragsfelder(PASST, { beginn: gelesen('2021-03-01', 0.5) });
    expect([...vertragswerteNachAntworten(felder, { 'rueckfrage_wert|beginn|2021-03-01': antwort('anders', '2019-03-01') })])
      .toEqual([['beginn', '2019-03-01']]);
    expect(vertragswerteNachAntworten(felder, { 'rueckfrage_wert|beginn|2020-03-01': antwort('anders', '2019-03-01') }).size).toBe(0);
  });

  /* Probe 1 der Durchsicht: mit dem beantworteten Beginn haengt der Vertrag
     anders an den Vormieter an. Der Stand rechnet mit der Antwort. */
  it('rechnet Einheit und Zusammenlegung mit dem beantworteten Mietbeginn', () => {
    const einheit = {
      id: 'einheit-1', bezeichnung: '1. OG links', etage: null,
      mietverhaeltnisse: [{ id: 'mv-1', beginn: '2015-01-01', ende: null, beleg_id: null, hauptmieter: { vorname: 'Max', nachname: 'Vormieter' }, mieter: [] }],
    };
    const felder = vertragsfelder(PASST, { beginn: gelesen('2021-03-01', 0.5) });
    const zuordnung = { objekt: null, einheit: null, erkennung: vertragserkennung(PASST, [BERLIN]) };
    const r = (antworten: Hinweisantworten) => vertragsrueckfragen({
      felder, mieter: [], objekte: [objekt('haus-1', [einheit])], haeuser: [HAEUSER[0]],
      zuordnung, tag: '2026-10-06', personen: [], kopfId: 'k',
      antworten, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
    });
    const ohne = r({});
    const mit = r({ 'rueckfrage_wert|beginn|2021-03-01': antwort('anders', '2019-03-01') });
    expect(ohne.beantwortet).toBe(false);
    expect(mit.beantwortet).toBe(true);
    expect(mit.einheit?.einheit_id).toBe('einheit-1');
    expect(mit.einheit?.zusammenlegung).not.toEqual(ohne.einheit?.zusammenlegung);
  });

  it('haelt einen Vertrag in Mark oder mit namenloser Person auch ohne Rueckfrage an', () => {
    const vorschlag = { objekt: { objekt_id: 'haus-1' }, einheit: null };
    const eingang = {
      angesehen: false, objekt_id: 'haus-1', objekt: null, einheit_id: null,
      einheit: { bezeichnung: '1. OG links' },
      mietverhaeltnis: { bezeichnung: 'Erika Beispiel', hauptmieter: { vorname: 'Erika', nachname: 'Beispiel' }, beginn: '2019-03-01', ende: null, kaltmiete_cent: 0, kaution_cent: 0 },
    } as unknown as Uebernahmeeingabe;
    expect(ohneBlickVertrag(eingang, { felder: vertragsfelder(PASST, { waehrung: gelesen('DM') }), mieter: [] }, vorschlag))
      .toContain('Die Beträge stehen in D-Mark.');
    const mieter = [
      { rolle: 'hauptmieter', vorname: 'Erika', nachname: 'Beispiel', sicherheit: null, verankert: true, fundstelle: null },
      { rolle: 'mitmieter', vorname: null, nachname: 'Beispiel', sicherheit: null, verankert: true, fundstelle: null },
    ] as never;
    expect(ohneBlickVertrag(eingang, { felder: vertragsfelder(), mieter }, vorschlag))
      .toContain('Bei einer weiteren Person fehlt der Vor- oder Nachname.');
  });

  it('fragt beim Vertrag nicht, wenn dieselbe Datei schon im Konto liegt', () => {
    expect(nichtFragbarVertrag({
      zurueckgeholt: false, mietanpassungen: 0, inMark: false, zusammenlegung: null, personenOhneNamen: false, lesung: true,
      dieselbeDatei: true,
    })).toEqual(['Dieselbe Datei ist schon als anderes Dokument hochgeladen.']);
  });

  it('nennt auf der Pruefseite eine fehlende Kaltmiete', () => {
    const sicher = hausklaerungVertrag(vertragserkennung(PASST, [BERLIN]), PASST, HAEUSER, {});
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, { kaltmiete_cent: gelesen(null) }), haus: sicher, einheitNeu: false,
      nichtFragbar: ['Die Beträge stehen in D-Mark.'], antworten: {},
    });
    expect(s.felder).toContain('kaltmiete_cent');
  });

  it('nimmt nur Antworten in der Laenge, die die Anschrift erlaubt', () => {
    const plz = wertfrage('objekt_plz', null, {});
    expect(antwortmangel(plz, 'anders', '10115')).toBeNull();
    expect(antwortmangel(plz, 'anders', '1'.repeat(11))).not.toBeNull();
    expect(antwortmangel(wertfrage('objekt_hausnummer', null, {}), 'anders', '1'.repeat(21))).not.toBeNull();
    expect(wertGueltig('zeitraum', '1000-01-01/2999-12-31')).toBe(false);
  });

  it('schreibt ins Protokoll Art und Feld, nicht den gelesenen Namen', () => {
    expect(feldAusSchluessel('rueckfrage_wert|mieter_nachname|Beispiel')).toBe('mieter_nachname');
    expect(feldAusSchluessel('rueckfrage_haus|musterweg;12;14467;potsdam')).toBe('objekt');
    expect(feldAusSchluessel('rueckfrage_weg|musterweg;12;14467;potsdam')).toBe('ist_weg');
    const route = readFileSync(new URL('../app/api/belege/[id]/rueckfrage/route.ts', import.meta.url), 'utf8');
    expect(route).not.toMatch(/schluessel: ergebnis\.schluessel/);
    expect(route).toMatch(/feld: ergebnis\.feld/);
  });

  it('sagt nach Rueckfragen nicht "alle Angaben zuverlaessig gelesen"', () => {
    expect(mitRueckfragen({ hinweis_antworten: { 'rueckfrage_wert|saldo|140344': antwort('stimmt') } })).toBe(true);
    expect(mitRueckfragen({ hinweis_antworten: { 'abrechnung_anderer_absender|x': antwort('schreibt_fuer_mich') } })).toBe(false);
  });

  it('raeumt die Folgefrage ab, wenn sich die Antwort zum Objekt aendert, und nur dann', () => {
    const haus = 'rueckfrage_haus|musterweg;12;14467;potsdam';
    const weg = 'rueckfrage_weg|musterweg;12;14467;potsdam';
    const vorher = { [haus]: antwort('neu'), [weg]: antwort('ja') };
    const neu = (a: string, wert: string | null = null) => ({ antwort: a, wert, am: '2026-10-06T11:00:00Z' });
    expect(Object.keys(antwortenNach(vorher, haus, neu('dieses', 'haus-1')))).toEqual([haus]);
    expect(Object.keys(antwortenNach(vorher, haus, null))).toEqual([]);
    expect(antwortenNach(vorher, haus, neu('neu'))[weg]?.antwort).toBe('ja');
    expect(antwortenNach({}, 'rueckfrage_wert|beginn|2019-03-01', neu('anders', '2019-04-01')))
      .toEqual({ 'rueckfrage_wert|beginn|2019-03-01': { antwort: 'anders', am: '2026-10-06T11:00:00Z', wert: '2019-04-01' } });
  });

  it('nimmt ins Protokoll nur ein bekanntes Feld', () => {
    expect(feldAusSchluessel('rueckfrage_wert|irgendwas-langes|x')).toBe('unbekannt');
  });

  /* Durchsicht 2: zwei Objekte an derselben Anschrift. "Neu anlegen" haette
     ohne Blick nur zur Absage gefuehrt (`anschrift_bestaetigt`). */
  it('fuehrt nach "neu" bei mehreren Objekten auf die Pruefseite', () => {
    const zwei = [BERLIN, { ...BERLIN, id: 'haus-3', plz: '10117' }];
    const a = { strasse: 'Musterweg', hausnummer: '12', plz: null, ort: null };
    const e = vertragserkennung(a, zwei);
    const haeuser = [...HAEUSER, { objekt_id: 'haus-3', name: 'Musterweg 12 (2)' }];
    const schluessel = hausklaerungVertrag(e, a, haeuser, {}).frage!.schluessel;
    expect(hausklaerungVertrag(e, a, haeuser, { [schluessel]: antwort('neu') }).nicht_fragbar)
      .toBe('An dieser Anschrift steht schon ein Objekt. Wählen Sie es aus, oder legen Sie ein weiteres an.');
    expect(hausklaerungVertrag(e, a, haeuser, { [schluessel]: antwort('dieses', 'haus-3') }).objekt).toBe('haus-3');
  });

  it('nennt auf der Pruefseite kein Feld ohne Aussage zur Sicherheit', () => {
    const sicher = hausklaerungVertrag(vertragserkennung(PASST, [BERLIN]), PASST, HAEUSER, {});
    const ohne = { wert: 'EUR', sicherheit: null, verankert: false, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null };
    const s = rueckfragenZumVertrag({
      felder: vertragsfelder(PASST, { waehrung: ohne, kaltmiete_cent: gelesen(65_000, 0.5) }), haus: sicher,
      einheitNeu: false, nichtFragbar: ['Die Beträge stehen in D-Mark.'], antworten: {},
    });
    expect(s.felder).toContain('kaltmiete_cent');
    expect(s.felder).not.toContain('waehrung');
  });

  /* Befund 2: das Doppel wird an den Werten der Anfrage gesucht. */
  it('sucht ein Doppel an den Werten der Anfrage, nicht der Lesung', () => {
    const server = readFileSync(new URL('../lib/server/eigene-abrechnung.ts', import.meta.url), 'utf8');
    expect(server).toMatch(/gleicheAbrechnungDa\(angemeldet, kopfId, eingang\.objekt_id, \{\s*\.\.\.g,\s*von: eingang\.zeitraum_von, bis: eingang\.zeitraum_bis/);
  });
});

// --- Issue #752: drei Faelle, die bisher immer auf die Pruefseite fuehrten ------------

describe('Erhoehungsschreiben, dieselbe Datei und fehlende Namen als Fragen (#752)', () => {
  const OBJEKTE = [{
    id: 'haus-1', bezeichnung: 'Musterweg 12', strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin', einheiten: [],
  } as unknown as Objekt];

  const KEINE = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
  function schreiben(ueber: Partial<Erhoehungsschreiben> = {}): Erhoehungsschreiben {
    return {
      beleg_id: 'schreiben-1', schreiben_datum: '2023-01-15', gilt_ab: '2023-03-01', nur_bestaetigung: false,
      neu: { ...KEINE, kaltmiete_cent: 55_000 }, alt_laut_blatt: { ...KEINE, kaltmiete_cent: 50_000 },
      betrag_fehlt: false, angewendet: false, befunde: [],
      ...ueber,
    };
  }
  const DOPPEL: DieselbeDatei = {
    grund: 'hochgeladen', beleg_id: 'frueher-1', name: null, original_dateiname: 'vertrag-scan.pdf',
    hochgeladen_am: '2026-09-29T08:00:00Z', objekt_id: null, objekt_name: null,
  };
  type Person = { rolle: string; vorname: string | null; nachname: string; sicherheit: null; verankert: true; fundstelle: null };
  const person = (rolle: string, vorname: string | null, nachname: string): Person => (
    { rolle, vorname, nachname, sicherheit: null, verankert: true, fundstelle: null });
  const ERIKA = person('hauptmieter', 'Erika', 'Beispiel');

  function r(e: {
    felder?: Record<string, Vertragsfeld>;
    mieter?: Person[];
    anpassungen?: Erhoehungsschreiben[];
    doppel?: DieselbeDatei | null;
    antworten?: Hinweisantworten;
  } = {}) {
    const felder = e.felder ?? vertragsfelder();
    return vertragsrueckfragen({
      felder, mieter: (e.mieter ?? [ERIKA]) as never, objekte: OBJEKTE, haeuser: [HAEUSER[0]],
      zuordnung: { objekt: null, einheit: null, erkennung: vertragserkennung(PASST, [BERLIN]) },
      tag: '2026-10-07', personen: [], kopfId: 'k', antworten: e.antworten ?? {},
      zurueckgeholt: false, mietanpassungen: 0, lesung: true,
      anpassungen: e.anpassungen ?? [], doppel: e.doppel ?? null,
    });
  }

  const VORSCHLAG = { objekt: { objekt_id: 'haus-1' }, einheit: null };
  function eingabe(ueber: { mietanpassungen?: unknown[]; weitere?: { vorname: string; nachname: string }[] } = {}): Uebernahmeeingabe {
    return {
      angesehen: false, objekt_id: 'haus-1', objekt: null, einheit_id: null,
      einheit: { bezeichnung: '1. OG links' },
      mietverhaeltnis: {
        bezeichnung: 'Erika Beispiel', hauptmieter: { vorname: 'Erika', nachname: 'Beispiel' }, beginn: '2019-03-01', ende: null,
        kaltmiete_cent: 0, kaution_cent: 0,
        ...(ueber.weitere ? {
          mieter: [{ rolle: 'hauptmieter', vorname: 'Erika', nachname: 'Beispiel' }, ...ueber.weitere.map((w) => ({ rolle: 'mitmieter', ...w }))],
        } : {}),
      },
      ...(ueber.mietanpassungen ? { mietanpassungen: ueber.mietanpassungen } : {}),
    } as unknown as Uebernahmeeingabe;
  }

  it('ist ohne die drei Faelle ohne Pruefseite, wie bisher', () => {
    expect(r().stand).toMatchObject({ weg: 'ohne_pruefseite', rueckfragen: [] });
  });

  describe('Erhoehungsschreiben', () => {
    it('fragt je Schreiben, mit Datum und Betraegen', () => {
      const s = r({ anpassungen: [schreiben()] }).stand;
      expect(s).toMatchObject({ weg: 'fragen', offen: 1 });
      expect(s.rueckfragen[0]).toMatchObject({
        art: 'rueckfrage_erhoehung', feld: 'mietanpassungen', antworten: ['ja', 'nein'], dokument_id: 'schreiben-1', zaehlt: true,
      });
      expect(s.rueckfragen[0].satz).toBe(
        'Gehört die Mietanpassung aus dem Schreiben vom 15.01.2023 (ab dem 01.03.2023: Kaltmiete von 500,00 € auf 550,00 €) zu diesem Vertrag?',
      );
      expect(r({ anpassungen: [schreiben({ beleg_id: 'b' }), schreiben({ beleg_id: 'c', gilt_ab: '2024-03-01' })] }).stand.offen).toBe(2);
    });

    it('nimmt nach Ja genau dieses Schreiben ohne Blick mit, wie gelesen', () => {
      const offen = r({ anpassungen: [schreiben()] });
      const antworten = { [offen.stand.rueckfragen[0].schluessel]: antwort('ja') };
      const ja = r({ anpassungen: [schreiben()], antworten });
      expect(ja.stand).toMatchObject({ weg: 'ohne_pruefseite', offen: 0 });
      const soll = {
        beleg_id: 'schreiben-1', gilt_ab: '2023-03-01', kaltmiete_neu_cent: 55_000,
        vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null,
      };
      expect(ja.erhoehungen).toEqual([soll]);
      const vorlage = { felder: vertragsfelder(), mieter: [ERIKA] as never };
      const anders = 'Die Erhöhungen sind anders, als Sie sie auf die Rückfragen beantwortet haben.';
      const nurMitBlick = 'Erhöhungen bestätigt nur, wer den Vertrag gesehen hat.';
      const mit = ohneBlickVertrag(eingabe({ mietanpassungen: [soll] }), vorlage, VORSCHLAG, ja);
      expect(mit).not.toContain(anders);
      expect(mit).not.toContain(nurMitBlick);
      expect(ohneBlickVertrag(eingabe({ mietanpassungen: [{ ...soll, kaltmiete_neu_cent: 56_000 }] }), vorlage, VORSCHLAG, ja))
        .toContain(anders);
      expect(ohneBlickVertrag(eingabe(), vorlage, VORSCHLAG, ja)).toContain(anders);
      // Solange die Frage offen ist, haelt sie an.
      expect(ohneBlickVertrag(eingabe({ mietanpassungen: [soll] }), vorlage, VORSCHLAG, offen)).toEqual(['mietanpassungen']);
    });

    it('laesst das Schreiben nach Nein ohne Zuordnung', () => {
      const offen = r({ anpassungen: [schreiben()] });
      const nein = r({ anpassungen: [schreiben()], antworten: { [offen.stand.rueckfragen[0].schluessel]: antwort('nein') } });
      expect(nein.stand).toMatchObject({ weg: 'ohne_pruefseite', offen: 0 });
      expect(nein.erhoehungen).toEqual([]);
      const vorlage = { felder: vertragsfelder(), mieter: [ERIKA] as never };
      const soll = { beleg_id: 'schreiben-1', gilt_ab: '2023-03-01', kaltmiete_neu_cent: 55_000 };
      expect(ohneBlickVertrag(eingabe({ mietanpassungen: [soll] }), vorlage, VORSCHLAG, nein))
        .toContain('Erhöhungen bestätigt nur, wer den Vertrag gesehen hat.');
      expect(ohneBlickVertrag(eingabe(), vorlage, VORSCHLAG, nein)).not.toContain('Erhöhungen bestätigt nur, wer den Vertrag gesehen hat.');
    });

    it('fragt neu, wenn das Schreiben anders gelesen wird', () => {
      const offen = r({ anpassungen: [schreiben()] });
      const antworten = { [offen.stand.rueckfragen[0].schluessel]: antwort('ja') };
      const anders = r({ anpassungen: [schreiben({ neu: { ...KEINE, kaltmiete_cent: 57_000 } })], antworten });
      expect(anders.stand).toMatchObject({ weg: 'fragen', offen: 1 });
      expect(anders.erhoehungen).toEqual([]);
    });

    it('nimmt die Pruefseite fuer ein Schreiben, bei dem etwas einzutragen waere', () => {
      const vertrag = { beginn: '2019-03-01', ende: null };
      const fragbar = (s: Erhoehungsschreiben, alle = [s]) => erhoehungFragbar(s, alle, vertrag);
      expect(fragbar(schreiben())).toBe(true);
      expect(fragbar(schreiben({ gilt_ab: null }))).toBe(false);
      expect(fragbar(schreiben({ betrag_fehlt: true }))).toBe(false);
      expect(fragbar(schreiben({ befunde: [{ art: 'anpassung_zweites_schreiben' }] }))).toBe(false);
      expect(fragbar(schreiben({ gilt_ab: '2019-03-01' }))).toBe(false);
      expect(fragbar(schreiben({ neu: KEINE }))).toBe(false);
      const zwei = [schreiben(), schreiben({ beleg_id: 'zwei' })];
      expect(fragbar(zwei[0], zwei)).toBe(false);

      const s = r({ anpassungen: [schreiben({ gilt_ab: null })] }).stand;
      expect(s).toMatchObject({ weg: 'pruefseite', gruende: ['Zum Vertrag gehören Mietanpassungen, die zu bestätigen sind.'] });
    });

    it('nennt bei einer reinen Bestaetigung nur die Betraege', () => {
      const s = r({ anpassungen: [schreiben({ nur_bestaetigung: true, alt_laut_blatt: { ...KEINE, kaltmiete_cent: 55_000 } })] }).stand;
      expect(s.rueckfragen[0].satz).toBe(
        'Gehört das Schreiben vom 15.01.2023, das die Miete ab dem 01.03.2023 bestätigt (Kaltmiete 550,00 €), zu diesem Vertrag?',
      );
    });

    it('vergleicht die Erhoehungen der Anfrage genau', () => {
      const soll = [{ beleg_id: 'a', gilt_ab: '2023-03-01', kaltmiete_neu_cent: 1, vorauszahlung_betriebskosten_neu_cent: null, vorauszahlung_heizkosten_neu_cent: null }];
      expect(gleicheErhoehungen(soll, soll)).toBe(true);
      expect(gleicheErhoehungen([], soll)).toBe(false);
      expect(gleicheErhoehungen([...soll, { ...soll[0], beleg_id: 'b' }], soll)).toBe(false);
      expect(gleicheErhoehungen([{ ...soll[0], gilt_ab: '2023-04-01' }], soll)).toBe(false);
    });
  });

  describe('Dieselbe Datei', () => {
    it('fragt beim Vertrag zuerst, mit dem Namen der frueheren Datei', () => {
      const s = r({ doppel: DOPPEL, felder: vertragsfelder(PASST, { beginn: gelesen('2019-03-01', 0.5) }) }).stand;
      expect(s).toMatchObject({ weg: 'fragen', offen: 2 });
      expect(s.rueckfragen.map((f) => f.art)).toEqual(['rueckfrage_doppel', 'rueckfrage_wert']);
      expect(s.rueckfragen[0]).toMatchObject({ feld: 'dieselbe_datei', antworten: ['ja', 'nein'], dokument_id: 'frueher-1' });
      expect(s.rueckfragen[0].satz).toBe('Dieses Dokument ist schon hochgeladen als „vertrag-scan.pdf“, am 29.09.2026. Trotzdem übernehmen?');
      const uebernommen = r({ doppel: { ...DOPPEL, grund: 'uebernommen', objekt_name: 'Beispielallee 3' } }).stand;
      expect(uebernommen.rueckfragen[0].satz).toMatch(/bei Beispielallee 3 übernommen\. Trotzdem auch hier übernehmen\?$/);
      // Das erste Exemplar fragt nur, wenn ein spaeteres schon zaehlt
      // (ADR 0365): dann ist das andere die Kopie.
      const erstes = r({ doppel: { ...DOPPEL, erstes_exemplar: true } }).stand;
      expect(erstes.rueckfragen[0].satz)
        .toBe('Dieses Dokument liegt noch einmal vor als „vertrag-scan.pdf“, hochgeladen am 29.09.2026. Trotzdem übernehmen?');
    });

    it('uebernimmt nach Ja, und nach Nein nicht', () => {
      const schluessel = r({ doppel: DOPPEL }).stand.rueckfragen[0].schluessel;
      const ja = r({ doppel: DOPPEL, antworten: { [schluessel]: antwort('ja') } }).stand;
      expect(ja).toMatchObject({ weg: 'ohne_pruefseite' });
      expect(doppelBejaht(ja)).toBe(true);
      const nein = r({ doppel: DOPPEL, antworten: { [schluessel]: antwort('nein') } }).stand;
      expect(nein).toMatchObject({ weg: 'pruefseite', gruende: [DOPPEL_ABGELEHNT] });
      expect(nein.felder).toContain('dieselbe_datei');
      expect(nein.sperrend).not.toContain('dieselbe_datei');
      expect(doppelBejaht(nein)).toBe(false);
      // Ein anderes frueheres Dokument: die Antwort gilt nicht mehr.
      expect(r({ doppel: { ...DOPPEL, beleg_id: 'frueher-2' }, antworten: { [schluessel]: antwort('ja') } }).stand.weg).toBe('fragen');
    });

    it('fragt bei der eigenen Abrechnung dasselbe', () => {
      const ECK = { zeitraum_von: '2024-01-01', zeitraum_bis: '2024-12-31', gesamtkosten: 440_344, vorauszahlung: 300_000, saldo: 140_344 };
      const keine = { frage: null, folgefrage: null, objekt: undefined, ist_weg: undefined, nicht_fragbar: null };
      const stand = (antworten: Hinweisantworten, doppel: DieselbeDatei | null = DOPPEL) => rueckfragenZurAbrechnung({
        gruende: ['dieselbe_datei'], haus: keine, gelesen: ECK, summeZeilenCent: 440_344, antworten, dieselbeDatei: doppel,
      });
      const offen = stand({});
      expect(offen).toMatchObject({ weg: 'fragen', offen: 1 });
      expect(offen.rueckfragen[0].art).toBe('rueckfrage_doppel');
      expect(stand({ [offen.rueckfragen[0].schluessel]: antwort('ja') })).toMatchObject({ weg: 'ohne_pruefseite' });
      expect(stand({ [offen.rueckfragen[0].schluessel]: antwort('nein') })).toMatchObject({ weg: 'pruefseite', gruende: [DOPPEL_ABGELEHNT] });
      // Ohne das andere Dokument laesst sich nicht fragen: die Pruefseite wie bisher.
      expect(stand({}, null)).toMatchObject({ weg: 'pruefseite', gruende: ['Dieselbe Datei ist schon als anderes Dokument hochgeladen.'] });
    });

    it('nimmt zu Ja und Nein keinen Wert', () => {
      const f = r({ doppel: DOPPEL }).stand.rueckfragen[0];
      expect(antwortmangel(f, 'ja', null)).toBeNull();
      expect(antwortmangel(f, 'ja', 'x')).not.toBeNull();
      expect(antwortmangel(f, 'stimmt', null)).not.toBeNull();
      expect(rueckfrageartAus(f.schluessel)).toBe('rueckfrage_doppel');
      expect(feldAusSchluessel(f.schluessel)).toBe('dieselbe_datei');
      expect(feldAusSchluessel(r({ anpassungen: [schreiben()] }).stand.rueckfragen[0].schluessel)).toBe('mietanpassungen');
    });
  });

  describe('Fehlende Namen weiterer Personen', () => {
    const MIT_LUECKE = [ERIKA, person('mitmieter', null, 'Beispiel')];

    it('fragt den fehlenden Namen, nur als Wert', () => {
      const s = r({ mieter: MIT_LUECKE }).stand;
      expect(s).toMatchObject({ weg: 'fragen', offen: 1 });
      expect(s.rueckfragen[0]).toMatchObject({
        art: 'rueckfrage_wert', feld: 'mieter.2.vorname', form: 'text', gelesen: null, antworten: ['anders'],
      });
      expect(s.rueckfragen[0].satz).toBe('Wie lautet der Vorname der 2. Person im Vertrag („Beispiel“)?');
      expect(antwortmangel(s.rueckfragen[0], 'stimmt', null)).not.toBeNull();
      expect(antwortmangel(s.rueckfragen[0], 'anders', ' ')).not.toBeNull();
      expect(antwortmangel(s.rueckfragen[0], 'anders', 'Max')).toBeNull();
      expect(feldAusSchluessel(s.rueckfragen[0].schluessel)).toBe('mieter.2.vorname');
      const beide = r({ mieter: [ERIKA, person('mitmieter', null, '')] }).stand;
      expect(beide.rueckfragen.map((f) => f.feld)).toEqual(['mieter.2.vorname', 'mieter.2.nachname']);
    });

    it('traegt nach der Antwort den Namen ein, und die Anfrage muss ihn tragen', () => {
      const schluessel = r({ mieter: MIT_LUECKE }).stand.rueckfragen[0].schluessel;
      const ja = r({ mieter: MIT_LUECKE, antworten: { [schluessel]: antwort('anders', 'Max') } });
      expect(ja.stand).toMatchObject({ weg: 'ohne_pruefseite' });
      expect(beantworteteWerte(ja.stand).get('mieter.2.vorname')).toBe('Max');
      const vorlage = { felder: vertragsfelder(), mieter: MIT_LUECKE as never };
      const fehlt = 'Bei einer weiteren Person fehlt der Vor- oder Nachname.';
      const anders = 'Der Name einer weiteren Person ist anders, als Sie ihn auf die Rückfrage beantwortet haben.';
      const gut = ohneBlickVertrag(eingabe({ weitere: [{ vorname: 'Max', nachname: 'Beispiel' }] }), vorlage, VORSCHLAG, ja);
      expect(gut).not.toContain(fehlt);
      expect(gut).not.toContain(anders);
      expect(ohneBlickVertrag(eingabe({ weitere: [{ vorname: 'Moritz', nachname: 'Beispiel' }] }), vorlage, VORSCHLAG, ja)).toContain(anders);
      expect(ohneBlickVertrag(eingabe(), vorlage, VORSCHLAG, ja)).toContain(anders);
      // Ohne Antwort haelt es an wie bisher.
      expect(namensmaengel(eingabe({ weitere: [{ vorname: 'Max', nachname: 'Beispiel' }] }), MIT_LUECKE as never, new Map()))
        .toEqual([fehlt]);
    });

    it('fragt neu, wenn der andere Teil des Namens anders gelesen wird', () => {
      const schluessel = r({ mieter: MIT_LUECKE }).stand.rueckfragen[0].schluessel;
      const s = r({ mieter: [ERIKA, person('mitmieter', null, 'Muster')], antworten: { [schluessel]: antwort('anders', 'Max') } }).stand;
      expect(s).toMatchObject({ weg: 'fragen', offen: 1 });
    });
  });

  describe('Die Grenze und was Pruefseite bleibt', () => {
    const MIT_LUECKE = [ERIKA, person('mitmieter', null, 'Beispiel')];

    it('fragt drei gemischte Punkte einzeln', () => {
      const s = r({ doppel: DOPPEL, anpassungen: [schreiben()], mieter: MIT_LUECKE }).stand;
      expect(s).toMatchObject({ weg: 'fragen', offen: 3 });
      expect(s.rueckfragen.map((f) => f.art)).toEqual(['rueckfrage_doppel', 'rueckfrage_wert', 'rueckfrage_erhoehung']);
    });

    it('nimmt bei vier gemischten Punkten die Pruefseite, und keiner der neuen sperrt', () => {
      const s = r({
        doppel: DOPPEL, anpassungen: [schreiben()], mieter: MIT_LUECKE,
        felder: vertragsfelder(PASST, { beginn: gelesen('2019-03-01', 0.5) }),
      }).stand;
      expect(s.weg).toBe('pruefseite');
      expect(s.gruende).toEqual([`Im Mietvertrag sind ${s.offene_punkte!.length} Angaben zu prüfen.`]);
      expect(s.offene_punkte!.map((p) => p.name)).toEqual(expect.arrayContaining(['Dieselbe Datei', 'Mietbeginn', 'Person 2', 'Mietanpassungen']));
      expect(s.felder).toEqual(expect.arrayContaining(['dieselbe_datei', 'beginn', 'mieter.2.vorname', 'mietanpassungen']));
      expect(s.sperrend).toEqual(['beginn']);
    });

    it('laesst Mark und einen zurueckgeholten Vertrag auf der Pruefseite, die neuen Punkte als Felder dazu', () => {
      const mark = r({ anpassungen: [schreiben()], felder: vertragsfelder(PASST, { waehrung: gelesen('DM') }) }).stand;
      expect(mark).toMatchObject({ weg: 'pruefseite', gruende: ['Die Beträge stehen in D-Mark.'] });
      expect(mark.felder).toContain('mietanpassungen');
      expect(mark.sperrend).toEqual([]);
      const zurueck = vertragsrueckfragen({
        felder: vertragsfelder(), mieter: [ERIKA] as never, objekte: OBJEKTE, haeuser: [HAEUSER[0]],
        zuordnung: { objekt: null, einheit: null, erkennung: vertragserkennung(PASST, [BERLIN]) },
        tag: '2026-10-07', personen: [], kopfId: 'k', antworten: {},
        zurueckgeholt: true, mietanpassungen: 0, lesung: true, doppel: DOPPEL,
      }).stand;
      expect(zurueck).toMatchObject({ weg: 'pruefseite', gruende: ['Sie haben den Vertrag aus dem Archiv zurückgeholt.'] });
    });

    it('laesst auf der Pruefseite keine Antwort gelten, auch kein Ja zu einem Schreiben', () => {
      const offen = r({ anpassungen: [schreiben()], felder: vertragsfelder(PASST, { waehrung: gelesen('DM') }) });
      const s = r({
        anpassungen: [schreiben()], felder: vertragsfelder(PASST, { waehrung: gelesen('DM') }),
        antworten: { [r({ anpassungen: [schreiben()] }).stand.rueckfragen[0].schluessel]: antwort('ja') },
      });
      expect(offen.stand.weg).toBe('pruefseite');
      expect(s.erhoehungen).toEqual([]);
      const soll = { beleg_id: 'schreiben-1', gilt_ab: '2023-03-01', kaltmiete_neu_cent: 55_000 };
      expect(ohneBlickVertrag(eingabe({ mietanpassungen: [soll] }), { felder: vertragsfelder(), mieter: [ERIKA] as never }, VORSCHLAG, s))
        .toContain('Erhöhungen bestätigt nur, wer den Vertrag gesehen hat.');
    });
  });
});

/* **Eine Zaehlung fuer Offenes**, ADR 0417, Issue #1319 (Notizen 9, 10, 16 des
   Testlaufs vom 2026-10-22). Die Anschrift ist ein Punkt und nicht vier, die
   Grenze steht nie im Satz, und klar Gelesenes hat keinen offenen Punkt. */
describe('Die offenen Punkte', () => {
  it('fasst die Felder einer Zeile zu einem Punkt, in der Reihenfolge der Maske', () => {
    expect(offenePunkte(['einheit_bezeichnung', 'objekt_ort', 'objekt_strasse', 'objekt_plz', 'objekt_hausnummer'], ['objekt_strasse']))
      .toEqual([
        { name: 'Anschrift', felder: ['objekt_ort', 'objekt_strasse', 'objekt_plz', 'objekt_hausnummer'], sperrt: true },
        { name: 'Lage der Einheit', felder: ['einheit_bezeichnung'], sperrt: false },
      ]);
  });

  it('nennt weitere Personen wie die Rahmen der Maske und Unbekanntes mit dem Namen der Frage', () => {
    expect(offenePunkte(['mieter.3', 'mieter.2.nachname', 'gesamtkosten'], []).map((p) => p.name))
      .toEqual(['Person 2', 'Person 3', 'Gesamtkosten']);
  });

  it('zaehlt im Satz die Punkte, nicht die Felder, und nennt die Grenze nicht (Erdgeschoss links)', () => {
    // Im Lauf: Strasse, Nummer, Postleitzahl, Ort und Lage, alle mit 0,7225.
    // Fuenf Felder, also die Pruefseite; zwei Zeilen, also zwei Punkte.
    const fuenf = ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort', 'einheit_bezeichnung']
      .map((feld) => wertfrage(feld, 'x', {}));
    const s = standAus(fuenf, [], [], ['objekt_strasse']);
    expect(s.weg).toBe('pruefseite');
    expect(s.offene_punkte!.map((p) => p.name)).toEqual(['Anschrift', 'Lage der Einheit']);
    expect(s.gruende).toEqual(['Im Mietvertrag sind 2 Angaben zu prüfen.']);
  });

  it('nennt bei der Abrechnung die Abrechnung, und eine Angabe in der Einzahl', () => {
    const vier = ['abrechnungszeitraum', 'gesamtkosten', 'vorauszahlung', 'saldo'].map((feld) => wertfrage(feld, null, {}));
    expect(standAus(vier, [], [], [], [], 'abrechnung').gruende).toEqual(['In der Abrechnung sind 4 Angaben zu prüfen.']);
    const fuenfMalAnschrift = ['objekt_strasse', 'objekt_hausnummer', 'objekt_plz', 'objekt_ort'].map((feld) => wertfrage(feld, 'x', {}));
    expect(standAus(fuenfMalAnschrift, []).gruende).toEqual(['Im Mietvertrag ist eine Angabe zu prüfen.']);
  });

  it('nennt bei Fragen die unbeantworteten, und ohne Pruefseite keinen', () => {
    const beginn = wertfrage('beginn', '2019-03-01', {});
    expect(standAus([beginn], []).offene_punkte).toEqual([{ name: 'Mietbeginn', felder: ['beginn'], sperrt: false }]);
    const beantwortet = { ...beginn, antwort: { antwort: 'stimmt', wert: null, am: '2026-10-26T10:00:00Z' } };
    expect(standAus([beantwortet], [])).toMatchObject({ weg: 'ohne_pruefseite', offene_punkte: [] });
  });
});

/* #1322, Notiz 19: der Grund beim Garagenvertrag sagt, was zu tun ist, und
   kommt aus dem Katalog. Ein Garagenvertrag geht weiter nie ohne Blick durch
   (ADR 0346, Punkt 4); nur sein Satz ist neu. */
describe('Garagenvertrag: der Satz des Grundes (#1322)', () => {
  it('kommt aus lib/meldungen.ts und sagt, was zu tun ist', async () => {
    const { GARAGE_MIT_BLICK } = await import('../lib/rueckfragen.ts');
    const { satzZu } = await import('../lib/meldungen.ts');
    expect(GARAGE_MIT_BLICK).toBe(satzZu('garage_mit_blick', {}));
    expect(GARAGE_MIT_BLICK).toBe('Bei einer Garage legen Sie fest, zu welcher Einheit sie gehört.');
  });
});
