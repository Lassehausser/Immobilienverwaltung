// Die Rueckfragen aus ADR 0345: ein unsicher gelesenes Ende und eine unsicher
// gelesene weitere Person werden gefragt, auch wenn sie keine Pflichtangaben
// sind. Anlass: im Lauf vom 2026-10-08 ging ein Ende 31.08.2023 (Zeile 0,591)
// ohne Blick durch, auf dem Papier ist das Mietverhaeltnis unbefristet.
// Namen und Anschrift sind erfunden.

import { describe, expect, it } from 'vitest';
import { sucheHaus, type GeleseneAnschrift, type Hauskandidat } from '../lib/anschrift.ts';
import {
  antwortmangel, beantworteteWerte, endefrage, hausklaerungVertrag, personenfrage, rueckfragenZumVertrag,
  vertragswerteNachAntworten,
} from '../lib/rueckfragen.ts';
import type { Hinweisantworten } from '../lib/beleg/hinweisantworten.ts';
import { felderNachAntworten, type Vertragsfeld } from '../lib/server/vertragsvorschlag.ts';
import { bestandsmaengel, type Uebernahmeeingabe } from '../lib/server/uebernahme.ts';

const BERLIN: Hauskandidat = { id: 'haus-1', strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' };
const PASST: GeleseneAnschrift = { strasse: 'Musterweg', hausnummer: '12', plz: '10115', ort: 'Berlin' };
const sicher = hausklaerungVertrag(
  sucheHaus(PASST, [BERLIN], { wer: 'Der Vertrag', zweck: 'anlegen' }).erkennung, PASST, [{ objekt_id: 'haus-1', name: 'Musterweg 12' }], {},
);

function gelesen(wert: string | number | null, sicherheit = 0.97): Vertragsfeld {
  return { wert, sicherheit, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null };
}

function felder(aenderung: Record<string, Vertragsfeld> = {}): Record<string, Vertragsfeld> {
  return {
    beginn: gelesen('2019-03-01'), mieter_vorname: gelesen('Erika'), mieter_nachname: gelesen('Beispiel'),
    objekt_strasse: gelesen('Musterweg'), objekt_hausnummer: gelesen('12'), objekt_plz: gelesen('10115'),
    objekt_ort: gelesen('Berlin'), einheit_bezeichnung: gelesen('1. OG links'), ...aenderung,
  };
}

const antwort = (a: string, wert?: string) => (wert === undefined ? { antwort: a, am: '2026-10-11T10:00:00Z' } : { antwort: a, am: '2026-10-11T10:00:00Z', wert });

describe('Ein unsicher gelesenes Ende (ADR 0345)', () => {
  it('wird gefragt, wenn es schwach gelesen ist', () => {
    const s = rueckfragenZumVertrag({
      felder: felder({ ende: gelesen('2023-08-31', 0.591) }), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {},
    });
    expect(s.weg).toBe('fragen');
    expect(s.rueckfragen.map((f) => [f.feld, f.antworten])).toEqual([['ende', ['stimmt', 'anders', 'keines']]]);
  });

  it('wird nicht gefragt, wenn es klar oder gar nicht gelesen ist', () => {
    for (const ende of [gelesen('2023-08-31'), gelesen(null)]) {
      const s = rueckfragenZumVertrag({ felder: felder({ ende }), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {} });
      expect(s.rueckfragen.map((f) => f.feld)).not.toContain('ende');
    }
  });

  it('„keines“ heißt kein Ende, für die Übernahme und für die Felder', () => {
    const frage = endefrage('2023-08-31', {});
    const antworten: Hinweisantworten = { [frage.schluessel]: antwort('keines') } as Hinweisantworten;
    const beantwortet = endefrage('2023-08-31', antworten);
    expect(beantwortet.antwort?.antwort).toBe('keines');
    const werte = beantworteteWerte({ rueckfragen: [beantwortet] });
    expect(werte.get('ende')).toBe('');
    expect(felderNachAntworten({ ende: gelesen('2023-08-31', 0.591) }, werte).ende.wert).toBeNull();
  });

  it('nimmt zu „keines“ keine Angabe an', () => {
    const frage = endefrage('2023-08-31', {});
    expect(antwortmangel(frage, 'keines', null)).toBeNull();
    expect(antwortmangel(frage, 'keines', '2024-01-01')).not.toBeNull();
    expect(antwortmangel(frage, 'anders', '2024-02-30')).not.toBeNull();
  });
});

describe('Eine unsicher gelesene weitere Person (ADR 0345)', () => {
  const zweite = { vorname: 'Max', nachname: 'Muster', sicherheit: 0.6, verankert: true };

  it('wird gefragt, wenn ihr Name schwach gelesen ist', () => {
    const s = rueckfragenZumVertrag({
      felder: felder(), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {}, weitere: [zweite],
    });
    expect(s.rueckfragen.map((f) => [f.feld, f.gelesen])).toEqual([['mieter.2', 'Max Muster']]);
  });

  it('wird nicht gefragt, wenn ihr Name klar gelesen ist, auch wenn sie gestrichen ist (#982)', () => {
    // Die gestrichene Mitmieterin aus dem Lauf war mit 0,953 klar gelesen.
    const s = rueckfragenZumVertrag({
      felder: felder(), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {},
      weitere: [{ ...zweite, sicherheit: 0.953 }],
    });
    expect(s.weg).toBe('ohne_pruefseite');
  });

  it('„keines“ nimmt die Person aus der Übernahme', () => {
    const frage = personenfrage(2, 'Max Muster', {});
    const werte = beantworteteWerte({
      rueckfragen: [personenfrage(2, 'Max Muster', { [frage.schluessel]: antwort('keines') } as Hinweisantworten)],
    });
    const mieter = [
      { rolle: 'hauptmieter', vorname: 'Erika', nachname: 'Beispiel', sicherheit: 1, verankert: true, fundstelle: null },
      { rolle: 'mitmieter', vorname: 'Max', nachname: 'Muster', sicherheit: 0.6, verankert: true, fundstelle: null },
    ] as const;
    const mit = { mietverhaeltnis: { mieter: [{ rolle: 'hauptmieter', vorname: 'Erika', nachname: 'Beispiel' }, { rolle: 'mitmieter', vorname: 'Max', nachname: 'Muster' }] } } as unknown as Uebernahmeeingabe;
    const ohne = { mietverhaeltnis: { mieter: [{ rolle: 'hauptmieter', vorname: 'Erika', nachname: 'Beispiel' }] } } as unknown as Uebernahmeeingabe;
    expect(bestandsmaengel(mit, mieter as never, werte)).toHaveLength(1);
    expect(bestandsmaengel(ohne, mieter as never, werte)).toEqual([]);
  });

  it('prüft das beantwortete Ende an der Anfrage', () => {
    const werte = new Map([['ende', '']]);
    expect(bestandsmaengel({ mietverhaeltnis: { ende: '2023-08-31' } } as unknown as Uebernahmeeingabe, [], werte)).toHaveLength(1);
    expect(bestandsmaengel({ mietverhaeltnis: { ende: null } } as unknown as Uebernahmeeingabe, [], werte)).toEqual([]);
  });
});

describe('Aus der Durchsicht vom 2026-10-11', () => {
  it('die Antwort zum Ende gilt auch für Erhöhungen und Zusammenlegung', () => {
    const f = felder({ ende: gelesen('2025-03-31', 0.5) });
    const frage = endefrage('2025-03-31', {});
    const werte = vertragswerteNachAntworten(f, { [frage.schluessel]: antwort('keines') } as Hinweisantworten);
    expect(werte.get('ende')).toBe('');
  });

  it('nimmt bei der Person das Zeilenminimum', () => {
    const s = rueckfragenZumVertrag({
      felder: felder(), haus: sicher, einheitNeu: false, nichtFragbar: [], antworten: {},
      weitere: [{ vorname: 'Max', nachname: 'Muster', sicherheit: 0.99, verankert: true, fundstelle: { sicherheit: 0.5 } as never }],
    });
    expect(s.rueckfragen.map((f) => f.feld)).toEqual(['mieter.2']);
  });

  it('hält ohne Antwort an, wenn statt der Fragen die Prüfseite kommt', () => {
    const f = { ende: gelesen('2023-08-31', 0.591) };
    expect(bestandsmaengel({ mietverhaeltnis: { ende: '2023-08-31' } } as unknown as Uebernahmeeingabe, [], new Map(), f)).toEqual(['ende']);
  });
});

