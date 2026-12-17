// Ein ganz vermietetes Haus (ADR 0507, Issue #1717).
//
// Der Sollfall aus dem Lauf vom 2026-11-15, ohne Personenbezug: „Vermietet
// wird das Reihen-Mittel-Haus …“ ergibt die Einheit „Reihen-Mittel-Haus“ und
// keine Frage nach der Lage. Mit dem Kaestchen und ohne Hauswort auf dem Blatt
// heisst sie „Ganzes Haus“. Ein gewoehnlicher Wohnungsvertrag fragt weiter wie
// bisher. Darf nicht: Einheit „1“, Einheit „1. OG links“.

import { describe, expect, it } from 'vitest';
import {
  ANTWORT_GANZES_HAUS, GANZES_HAUS, GANZES_HAUS_SCHLUESSEL, ganzesHausAngabe, ganzesHausGelesen, hauswort, nameDerEinheit,
} from '@/lib/beleg/ganzes-haus';
import { baueVorschlag, vertragsrueckfragen, type Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import { zuordnungAusBestand } from '@/lib/server/wiedererkennung';
import { angabeAusRumpf, spalteMitAngabe } from '@/lib/server/ganzes-haus';
import { unklarePflichtfelderVertrag, vertragsfeldZustand } from '@/lib/lesezustand';
import type { GepruefterMietvertrag } from '@/lib/beleg/pruefung';
import type { Hinweisantworten } from '@/lib/beleg/hinweisantworten';
import type { Objekt } from '@/lib/vertrag';

const TAG = '2026-11-16';

const GEPRUEFT = {
  form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [], mietbeginn: '2019-03-01', mietende: null,
  wohnflaecheHundertstel: 13_823, kaltmieteCent: 110_000, kaltmieteRechnerischCent: null,
  vorauszahlungBetriebskostenCent: null, vorauszahlungHeizkostenCent: null, kautionCent: null, kautionDmPfennig: null,
  kautionAusDmCent: null, mieter: 1, hatUmlagevereinbarung: true, befunde: [], konfidenz: 1,
} as unknown as GepruefterMietvertrag;

const SEITE = [
  '# Mietvertrag',
  '§ 1 Mietsache',
  'Vermietet wird das Reihen-Mittel-Haus Musterweg 3, 12345 Musterstadt, ca. 138 m² Hauptnutzfläche.',
  '§ 3 a Miete Wohnung/ Haus 1.100,00',
].join('\n');

function roh(aenderung: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    dokumentart: 'mietvertrag', vermieter: 'Muster GbR', mieter: [{ vorname: 'Erika', nachname: 'Muster', fundstelle: 'Erika Muster' }],
    objekt_strasse: 'Musterweg', objekt_hausnummer: '3', objekt_plz: '12345', objekt_ort: 'Musterstadt',
    einheit_lage: null, einheit_etage: null, nutzungsart: 'wohnen', ...aenderung,
  };
}
const HAUS = { mietgegenstand_haus: 'Reihen-Mittel-Haus', mietgegenstand_haus_fundstelle: 'Vermietet wird das Reihen-Mittel-Haus' };
const seiten = (text = SEITE) => [{ nummer: 1, datei: 'v.pdf', text }];
const ja: Hinweisantworten = { [GANZES_HAUS_SCHLUESSEL]: { antwort: 'ja', am: '2026-11-16T10:00:00Z' } };
const nein: Hinweisantworten = { [GANZES_HAUS_SCHLUESSEL]: { antwort: 'nein', am: '2026-11-16T10:00:00Z' } };

const klar = (wert: string): Vertragsfeld => ({
  wert, sicherheit: 0.99, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null,
});

/**
 * Die Rueckfragen zu einem neuen Objekt: kein Haus im Bestand, also eine neue
 * Einheit. Die uebrigen Pflichtfelder klar gelesen, damit allein die Lage zaehlt.
 */
function fragen(gebaut: Record<string, Vertragsfeld>, antworten: Hinweisantworten = {}) {
  const objekte: Objekt[] = [];
  const felder = {
    ...gebaut, beginn: klar('2019-03-01'), mieter_vorname: klar('Erika'), mieter_nachname: klar('Muster'),
    objekt_strasse: klar('Musterweg'), objekt_hausnummer: klar('3'), objekt_plz: klar('12345'), objekt_ort: klar('Musterstadt'),
  };
  return vertragsrueckfragen({
    felder, mieter: [], objekte, haeuser: [], zuordnung: zuordnungAusBestand(objekte, felder, TAG), tag: TAG, personen: [],
    kopfId: 'k', antworten, zurueckgeholt: false, mietanpassungen: 0, lesung: true,
  });
}
const lagefrage = (felder: Record<string, Vertragsfeld>, antworten: Hinweisantworten = {}) =>
  fragen(felder, antworten).stand.rueckfragen.find((f) => f.feld === 'einheit_bezeichnung')
  ?? (fragen(felder, antworten).stand.felder.includes('einheit_bezeichnung') ? 'pruefseite' : null);

describe('Das Hauswort (ADR 0507, Punkt 2)', () => {
  it('erkennt die Hauswoerter, mit und ohne Bindestrich, und nimmt das Wort, wie es dasteht', () => {
    expect(hauswort('Reihen-Mittel-Haus')).toBe('Reihen-Mittel-Haus');
    expect(hauswort('das Reihenmittelhaus')).toBe('Reihenmittelhaus');
    expect(hauswort('Einfamilienhaus mit Garage')).toBe('Einfamilienhaus');
    expect(hauswort('die Doppelhaushälfte')).toBe('Doppelhaushälfte');
    expect(hauswort('das ganze Haus')).toBe('Haus');
    expect(hauswort('Reihenendhaus')).toBe('Reihenendhaus');
  });

  it('eine Wohnung im Haus und Haeuser mit mehreren Wohnungen sind kein ganzes Haus', () => {
    expect(hauswort('Mehrfamilienhaus')).toBeNull();
    expect(hauswort('Zweifamilienhaus')).toBeNull();
    expect(hauswort('Vorderhaus')).toBeNull();
    expect(hauswort('Wohnhaus')).toBeNull();
    expect(hauswort('Haus, Wohnung im 1. OG links')).toBeNull();
    expect(hauswort('1. OG links')).toBeNull();
    expect(hauswort(null)).toBeNull();
  });

  it('gilt nur mit der Stelle: in der Fundstelle und auf dem Blatt', () => {
    expect(ganzesHausGelesen(HAUS, [SEITE])).toEqual({ bezeichnung: 'Reihen-Mittel-Haus', ausschnitt: HAUS.mietgegenstand_haus_fundstelle });
    // Ohne Text der Seiten genuegt die Fundstelle.
    expect(ganzesHausGelesen(HAUS, [])).not.toBeNull();
    expect(ganzesHausGelesen({ ...HAUS, mietgegenstand_haus_fundstelle: null }, [SEITE])).toBeNull();
    expect(ganzesHausGelesen({ ...HAUS, mietgegenstand_haus_fundstelle: 'Vermietet wird die Wohnung' }, [SEITE])).toBeNull();
    expect(ganzesHausGelesen(HAUS, ['Vermietet wird die Wohnung im 2. OG'])).toBeNull();
  });

  it('der Name: das Hauswort, sonst „Ganzes Haus“, auch fuer das blosse „Haus“', () => {
    expect(nameDerEinheit({ bezeichnung: 'Reihen-Mittel-Haus', ausschnitt: '' })).toBe('Reihen-Mittel-Haus');
    expect(nameDerEinheit({ bezeichnung: 'Haus', ausschnitt: '' })).toBe(GANZES_HAUS);
    expect(nameDerEinheit(null)).toBe('Ganzes Haus');
  });

  it('die Angabe des Vermieters', () => {
    expect(ganzesHausAngabe(ja)).toBe(true);
    expect(ganzesHausAngabe(nein)).toBe(false);
    expect(ganzesHausAngabe({})).toBeNull();
  });
});

describe('Der Sollfall: „Vermietet wird das Reihen-Mittel-Haus …“ (Issue #1717)', () => {
  const v = baueVorschlag(GEPRUEFT, roh(HAUS), {}, {}, seiten());

  it('die Einheit heisst „Reihen-Mittel-Haus“, klar gelesen', () => {
    expect(v.felder.einheit_bezeichnung.wert).toBe('Reihen-Mittel-Haus');
    expect(vertragsfeldZustand(v.felder.einheit_bezeichnung)).toBe('klar');
    expect(v.ganzesHaus).toMatchObject({ gilt: true, gelesen: true, angabe: null, bezeichnung: 'Reihen-Mittel-Haus' });
  });

  it('keine Frage nach der Lage, und die Lage sperrt die Uebernahme nicht', () => {
    expect(lagefrage(v.felder)).toBeNull();
    expect(unklarePflichtfelderVertrag(v.felder, { objektNeu: true, einheitNeu: true })).not.toContain('einheit_bezeichnung');
  });

  it('nie „1“ und nie „1. OG links“', () => {
    expect(v.felder.einheit_bezeichnung.wert).not.toBe('1');
    expect(v.felder.einheit_bezeichnung.wert).not.toBe('1. OG links');
  });

  it('auch eine gelesene Lage mit Seiten zur Wahl weicht dem Haus', () => {
    const w = baueVorschlag(GEPRUEFT, roh({ ...HAUS, einheit_lage: 'EG links – rechts' }), {}, {}, seiten());
    expect(w.felder.einheit_bezeichnung.wert).toBe('Reihen-Mittel-Haus');
    expect(w.felder.einheit_bezeichnung.seite_offen).toBeUndefined();
  });
});

describe('Das Kaestchen (ADR 0507, Punkt 4)', () => {
  it('gesetzt, ohne Hauswort auf dem Blatt: „Ganzes Haus“, keine Frage', () => {
    const v = baueVorschlag(GEPRUEFT, roh(), {}, {}, seiten('Mietvertrag ohne Mietgegenstand'), ja);
    expect(v.felder.einheit_bezeichnung.wert).toBe('Ganzes Haus');
    expect(v.felder.einheit_bezeichnung.aus_antwort).toEqual({ gelesen: null });
    expect(v.ganzesHaus).toMatchObject({ gilt: true, gelesen: false, angabe: true, bezeichnung: null });
    expect(lagefrage(v.felder, ja)).toBeNull();
  });

  it('gesetzt, mit Hauswort: der Name vom Blatt', () => {
    const v = baueVorschlag(GEPRUEFT, roh(HAUS), {}, {}, seiten(), ja);
    expect(v.felder.einheit_bezeichnung.wert).toBe('Reihen-Mittel-Haus');
  });

  it('abgewaehlt gegen die Lesung: die Frage nach der Lage kommt wieder', () => {
    const v = baueVorschlag(GEPRUEFT, roh(HAUS), {}, {}, seiten(), nein);
    expect(v.ganzesHaus).toMatchObject({ gilt: false, gelesen: true, angabe: false });
    expect(v.felder.einheit_bezeichnung.wert).toBeNull();
    const frage = lagefrage(v.felder, nein);
    expect(frage).not.toBeNull();
    expect(frage).not.toBe('pruefseite');
  });
});

describe('Ein gewoehnlicher Wohnungsvertrag fragt weiter wie bisher', () => {
  it('eine unsicher gelesene Lage wird gefragt, und die Frage nimmt dazu „ganzes Haus“ an', () => {
    const v = baueVorschlag(GEPRUEFT, roh({ einheit_lage: '2. OG links' }), {}, {}, seiten('Vermietet wird die Wohnung im 2. OG links'));
    expect(v.ganzesHaus).toMatchObject({ gilt: false, gelesen: false, angabe: null });
    expect(v.felder.einheit_bezeichnung.wert).toBe('2. OG links');
    const frage = lagefrage(v.felder);
    expect(frage).toMatchObject({ art: 'rueckfrage_wert', feld: 'einheit_bezeichnung' });
    expect((frage as { antworten: readonly string[] }).antworten).toEqual(['stimmt', 'anders', ANTWORT_GANZES_HAUS]);
  });

  it('ohne gelesene Lage: dieselbe Frage wie bisher', () => {
    const v = baueVorschlag(GEPRUEFT, roh(), {}, {}, seiten('Vermietet wird die Wohnung'));
    const frage = lagefrage(v.felder) as { satz: string; antworten: readonly string[] };
    expect(frage.satz).toBe('Bezeichnung der Einheit: nicht sicher gelesen. Wie heißt die Einheit im Vertrag, etwa „1. OG links“?');
    expect(frage.antworten).toEqual(['anders', ANTWORT_GANZES_HAUS]);
  });

  it('ein Mehrfamilienhaus im Mietgegenstand ist kein ganzes Haus', () => {
    const v = baueVorschlag(GEPRUEFT, roh({
      einheit_lage: '1. OG rechts', mietgegenstand_haus: 'Mehrfamilienhaus', mietgegenstand_haus_fundstelle: 'im Mehrfamilienhaus',
    }), {}, {}, seiten('Vermietet wird im Mehrfamilienhaus die Wohnung 1. OG rechts'));
    expect(v.ganzesHaus.gilt).toBe(false);
    expect(v.felder.einheit_bezeichnung.wert).toBe('1. OG rechts');
  });
});

describe('Die Angabe am Server (lib/server/ganzes-haus.ts)', () => {
  it('nimmt nur true, false und null an', () => {
    expect(angabeAusRumpf({ ganzes_haus: true })).toBe(true);
    expect(angabeAusRumpf({ ganzes_haus: false })).toBe(false);
    expect(angabeAusRumpf({ ganzes_haus: null })).toBeNull();
    expect(angabeAusRumpf({ ganzes_haus: 'ja' })).toBeUndefined();
    expect(angabeAusRumpf({})).toBeUndefined();
    expect(angabeAusRumpf(null)).toBeUndefined();
  });

  it('schreibt sie in die Spalte und laesst die anderen Antworten stehen', () => {
    const andere = { 'rueckfrage_wert|beginn|2019-03-01': { antwort: 'stimmt', am: 'x' } };
    expect(spalteMitAngabe(andere, true, 'am')).toEqual({ ...andere, [GANZES_HAUS_SCHLUESSEL]: { antwort: 'ja', am: 'am' } });
    expect(spalteMitAngabe(andere, false, 'am')[GANZES_HAUS_SCHLUESSEL]).toEqual({ antwort: 'nein', am: 'am' });
    expect(spalteMitAngabe({ ...andere, [GANZES_HAUS_SCHLUESSEL]: { antwort: 'ja', am: 'x' } }, null, 'am')).toEqual(andere);
  });
});
