// Als Kaltmiete die Gesamtmiete gelesen, Issue #1239 (Notiz 7 vom 2026-10-16).
// Ist die gelesene Kaltmiete gleich der Gesamtmiete und eine Vorauszahlung
// gelesen, bleibt die Kaltmiete leer, der Server rechnet den Vorschlag
// Gesamtmiete minus Vorauszahlung (nie das Modell, Regel 3) und fragt nach.
// Der Fall ohne Personenbezug: „monatliche Zahlung € 470,00 (€ 410,00 Miete
// und € 60,00 Nebenkostenvorauszahlungen)“.

import { describe, expect, it } from 'vitest';
import { bereinigeMietbetraege, type Mietbetrag } from '@/lib/beleg/vertragsangaben';
import { summenprobe } from '@/lib/beleg/pruefung';
import type { Verankerung } from '@/lib/beleg/verankerung';
import { kaltmietefrage, rueckfragenZumVertrag, type Hausklaerung } from '@/lib/rueckfragen';
import { bestandsmaengel, type Uebernahmeeingabe } from '@/lib/server/uebernahme';
import { baueVorschlag, type Vertragsfeld } from '@/lib/server/vertragsvorschlag';
import type { GepruefterMietvertrag } from '@/lib/beleg/pruefung';

const SCHREIBEN = 'Wir bestätigen, dass Ihre monatliche Zahlung € 470,00 (€ 410,00 Miete und € 60,00 '
  + 'Nebenkostenvorauszahlungen) beträgt.';

const an = (wert: string): Verankerung => {
  const von = SCHREIBEN.indexOf(wert);
  return { gesucht: true, gefunden: true, treffer: 1, von, bis: von + wert.length, minimum: 0.99, mittel: 0.99, woerter: 1 };
};
const zeile = (feld: string, name: string, cent: number, wert: string): Mietbetrag => ({
  feld, name, fest: true, cent, wert, anker: an(wert),
});
const VZ = zeile('vorauszahlung_betriebskosten', 'Vorauszahlung Betriebskosten', 6_000, '60,00');

describe('Die Kaltmiete ist die Gesamtmiete', () => {
  it('leert die Kaltmiete, wenn sie die Gesamtmiete ist und eine Vorauszahlung dasteht', () => {
    const b = bereinigeMietbetraege(
      [zeile('kaltmiete', 'Kaltmiete', 47_000, '470,00'), VZ], { cent: 47_000, anker: an('470,00') }, [SCHREIBEN],
    );
    expect(b.leer.has('kaltmiete')).toBe(true);
    expect(b.kaltmieteWarGesamtmiete).toBe(true);
  });

  it('laesst eine richtig gelesene Kaltmiete stehen', () => {
    const b = bereinigeMietbetraege(
      [zeile('kaltmiete', 'Kaltmiete', 41_000, '410,00'), VZ], { cent: 47_000, anker: an('470,00') }, [SCHREIBEN],
    );
    expect(b.leer.has('kaltmiete')).toBe(false);
    expect(b.kaltmieteWarGesamtmiete).toBe(false);
  });

  it('laesst sie ohne Vorauszahlung stehen: dann kann die Miete eine Pauschale sein', () => {
    const b = bereinigeMietbetraege(
      [zeile('kaltmiete', 'Kaltmiete', 47_000, '470,00')], { cent: 47_000, anker: an('470,00') }, [SCHREIBEN],
    );
    expect(b.leer.has('kaltmiete')).toBe(false);
  });
});

describe('Der Vorschlag rechnet der Server', () => {
  it('Gesamtmiete minus Vorauszahlung, mit einem Satz in zwei Saetzen', () => {
    const p = summenprobe({
      kaltmieteCent: null, vorauszahlungBetriebskostenCent: 6_000, vorauszahlungHeizkostenCent: null,
      sachen: [], gesamtmieteCent: 47_000, kaltmieteWarGesamtmiete: true,
    });
    expect(p.kaltmieteRechnerischCent).toBe(41_000);
    expect(p.befunde[0]).toMatchObject({ feld: 'kaltmiete', art: 'vertrag_kaltmiete_gerechnet' });
    expect(p.befunde[0].text).toBe('Als Kaltmiete stand die Gesamtmiete von 470,00 Euro da. '
      + 'Abzüglich Vorauszahlung Betriebskosten (60,00 Euro) bleiben rechnerisch 410,00 Euro als Kaltmiete.');
  });
});

describe('Die Rueckfrage mit dem fertigen Vorschlag', () => {
  it('fragt nach 410 €, und „stimmt“ uebernimmt den Vorschlag', () => {
    const f = kaltmietefrage(41_000, 47_000, {});
    expect(f).toMatchObject({ art: 'rueckfrage_wert', feld: 'kaltmiete_cent', gelesen: '41000', form: 'cent' });
    expect(f.antworten).toEqual(['stimmt', 'anders']);
    expect(f.satz).toBe('Als Kaltmiete stand die Gesamtmiete von 470,00 € da. '
      + 'Beträgt die Kaltmiete 410,00 €, also die Gesamtmiete ohne die Vorauszahlung?');
  });

  const feld = (wert: string | number | null, mehr: Partial<Vertragsfeld> = {}): Vertragsfeld => ({
    wert, sicherheit: 0.97, verankert: true, fehlt: null, rechnerisch: null, aus_dm_pfennig: null, fundstelle: null, ...mehr,
  });
  const felder = {
    beginn: feld('2002-09-01'), mieter_vorname: feld('Erika'), mieter_nachname: feld('Beispiel'),
    objekt_strasse: feld('Musterweg'), objekt_hausnummer: feld('12'), objekt_plz: feld('10115'), objekt_ort: feld('Berlin'),
    einheit_bezeichnung: feld('EG links'),
    kaltmiete_cent: feld(null, { sicherheit: null, verankert: false, rechnerisch: 41_000, statt_gesamtmiete: 47_000 }),
  };
  const haus = { frage: null, folgefrage: null, objekt: 'haus-1', ist_weg: false, nicht_fragbar: null } as Hausklaerung;

  it('haelt den Weg ohne Pruefseite an, bis geantwortet ist', () => {
    const s = rueckfragenZumVertrag({ felder, haus, einheitNeu: false, nichtFragbar: [], antworten: {} });
    expect(s.weg).toBe('fragen');
    expect(s.rueckfragen.map((f) => f.feld)).toEqual(['kaltmiete_cent']);
  });

  it('fragt nicht, wo die Kaltmiete nicht die Gesamtmiete war', () => {
    const ohne = { ...felder, kaltmiete_cent: feld(41_000) };
    expect(rueckfragenZumVertrag({ felder: ohne, haus, einheitNeu: false, nichtFragbar: [], antworten: {} }).weg).toBe('ohne_pruefseite');
  });

  it('die Uebernahme traegt genau die beantwortete Kaltmiete', () => {
    const mit = (cent: number) => ({ mietverhaeltnis: { beginn: '2002-09-01', kaltmiete_cent: cent } }) as unknown as Uebernahmeeingabe;
    const werte = new Map([['kaltmiete_cent', '41000']]);
    expect(bestandsmaengel(mit(41_000), [], werte, felder)).toEqual([]);
    expect(bestandsmaengel(mit(47_000), [], werte, felder)).toHaveLength(1);
    // Ohne Antwort haelt sie an.
    expect(bestandsmaengel(mit(41_000), [], new Map(), felder)).toEqual(['kaltmiete_cent']);
  });
});

describe('Im ganzen Vorschlag', () => {
  it('leere Kaltmiete, Vorschlag 410 €, gelesen bleibt 470 € fuer den Abgleich, und die Frage', () => {
    const geprueft = {
      form: 'mietvertrag', istMietvertrag: true, ausgang: 'gesperrt', fehlend: [], mietbeginn: '2002-09-01',
      mietende: null, wohnflaecheHundertstel: null, kaltmieteCent: 47_000, kaltmieteRechnerischCent: null,
      vorauszahlungBetriebskostenCent: 6_000, vorauszahlungHeizkostenCent: null, kautionCent: null, mieter: 1,
      hatUmlagevereinbarung: true, konfidenz: 1, mietsachen: [], sonstigeMieteCent: null, sonstigeMieteBezeichnung: null,
      befunde: [{ feld: 'gesamtmiete', gewicht: 'schwer', art: 'vertrag_gesamtmiete', text: 'x' }],
    } as unknown as GepruefterMietvertrag;
    const roh = {
      dokumentart: 'mietvertrag', mietbeginn: '2002-09-01',
      kaltmiete: '470,00', kaltmiete_fundstelle: 'Zahlung € 470,00',
      gesamtmiete: '470,00', gesamtmiete_fundstelle: 'Zahlung € 470,00',
      vorauszahlung_betriebskosten: '60,00', vorauszahlung_betriebskosten_fundstelle: '€ 60,00 Nebenkostenvorauszahlungen',
      mieter: [{ vorname: 'Erika', nachname: 'Beispiel', fundstelle: 'Erika Beispiel' }],
    };
    const verankerung = { kaltmiete: an('470,00'), gesamtmiete: an('470,00'), vorauszahlung_betriebskosten: an('60,00') };
    const v = baueVorschlag(geprueft, roh, verankerung, {}, [{ nummer: 1, datei: 'v.pdf', text: SCHREIBEN }]);
    expect(v.felder.kaltmiete_cent).toMatchObject({
      wert: null, rechnerisch: 41_000, gelesen_vor_bereinigung: 47_000, statt_gesamtmiete: 47_000,
    });
    // Der alte Satz der Summenprobe ist ersetzt.
    expect(v.befunde.filter((b) => b.art === 'vertrag_gesamtmiete')).toEqual([]);
    expect(v.befunde.find((b) => b.art === 'vertrag_kaltmiete_gerechnet')?.text).toContain('410,00 Euro');
  });
});
