/**
 * Zwei Betraege an einer Stelle (ADR 0427, Issues #1317 und #1239). Die
 * Wortlaute sind die der gesicherten Lesungen vom 2026-10-22, ohne
 * Personenbezug.
 */
import { describe, expect, it } from 'vitest';
import { betraegeAnDerStelle } from '@/lib/beleg/zwei-betraege';
import { betragsfrage, rueckfragenZumVertrag, type Hausklaerung } from '@/lib/rueckfragen';
import type { Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import { vertragsfeldZustand } from '@/lib/lesezustand';

describe('betraegeAnDerStelle', () => {
  it('findet die gestrichene und die neue Kaution im selben Ausschnitt', () => {
    expect(betraegeAnDerStelle('2000 € 1260,- € (entspricht zwei Monatsmieten)', [])).toEqual([200000, 126000]);
  });

  it('findet die handschriftliche Gesamtmiete in der Tabellenzeile darunter', () => {
    const seite = '|   | 410,00 | EURO  |\n| --- | --- | --- |\n|   |  | EURO  |\n|   | 60,00 | EURO  |\n'
      + '|  zusammen | 480,00 | EURO  |\n|   | 470.- |   |\n\n# 2. Betriebskosten\n';
    expect(betraegeAnDerStelle('zusammen 480,00 EURO', [seite])).toEqual([48000, 47000]);
  });

  it('leer bei einem Betrag mit Erlaeuterung', () => {
    expect(betraegeAnDerStelle('880.- € (entspricht zwei Monatsmieten)', [])).toEqual([]);
    expect(betraegeAnDerStelle('1.500 € = drei Monatsmieten zu 500 €', [])).toEqual([]);
  });

  it('leer bei Leerzeichen als Tausendertrenner', () => {
    expect(betraegeAnDerStelle('Kaution 1 260,00 €', [])).toEqual([]);
  });

  it('leer, wenn darunter eine beschriftete Zeile steht', () => {
    const seite = '|  a) Wohnung | 410,00 | EURO  |\n|  e) Betriebskosten | 60,00 | EURO  |\n';
    expect(betraegeAnDerStelle('a) Wohnung 410,00 EURO', [seite])).toEqual([]);
  });

  it('leer, wenn beide gleich sind', () => {
    expect(betraegeAnDerStelle('500 € 500,00 €', [])).toEqual([]);
  });
});

describe('Die Frage mit beiden Betraegen', () => {
  it('fragt ohne Vorbelegung und nennt beide', () => {
    const f = betragsfrage('kaution_cent', [200000, 126000], {});
    expect(f.gelesen).toBeNull();
    expect(f.antworten).toEqual(['anders']);
    expect(f.betraege).toEqual([200000, 126000]);
    expect(f.satz).toContain('2.000,00 € oder 1.260,00 €');
    expect(f.schluessel).toBe('rueckfrage_wert|kaution_cent|200000/126000');
  });

  it('nimmt eine Antwort mit einem Betrag an', () => {
    const f = betragsfrage('kaution_cent', [200000, 126000], {
      'rueckfrage_wert|kaution_cent|200000/126000': { antwort: 'anders', wert: '126000', am: '2026-10-28T10:00:00Z' },
    });
    expect(f.antwort?.wert).toBe('126000');
  });

  it('das Feld gilt als zu pruefen, nicht als fehlend', () => {
    expect(vertragsfeldZustand({ wert: null, sicherheit: 0.9, verankert: true, fundstelle: null, betraege_zur_wahl: [200000, 126000] }))
      .toBe('schwach');
  });

  const feld = (wert: string | number | null, mehr: Partial<Vertragsfeld> = {}): Vertragsfeld => ({
    wert, sicherheit: 0.97, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null, ...mehr,
  });
  const felder = {
    beginn: feld('2002-09-01'), mieter_vorname: feld('Erika'), mieter_nachname: feld('Beispiel'),
    objekt_strasse: feld('Musterweg'), objekt_hausnummer: feld('12'), objekt_plz: feld('10115'), objekt_ort: feld('Berlin'),
    einheit_bezeichnung: feld('EG links'), kaltmiete_cent: feld(63_000),
    kaution_cent: feld(null, { betraege_zur_wahl: [200_000, 126_000] }),
  };
  const haus = { frage: null, folgefrage: null, objekt: 'haus-1', ist_weg: false, nicht_fragbar: null } as Hausklaerung;

  it('haelt den Weg ohne Pruefseite an und fragt nach der Kaution', () => {
    const s = rueckfragenZumVertrag({ felder, haus, einheitNeu: false, nichtFragbar: [], antworten: {} });
    expect(s.weg).toBe('fragen');
    expect(s.rueckfragen.map((f) => f.feld)).toEqual(['kaution_cent']);
  });

  it('fragt nicht, wo nur ein Betrag steht', () => {
    const ohne = { ...felder, kaution_cent: feld(126_000) };
    expect(rueckfragenZumVertrag({ felder: ohne, haus, einheitNeu: false, nichtFragbar: [], antworten: {} }).weg).toBe('ohne_pruefseite');
  });
});
