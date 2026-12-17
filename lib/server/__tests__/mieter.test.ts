// Die reinen Helfer aus lib/server/mieter.ts.
//
// Sie brauchen keine Datenbank: sie formen, was gelesen wurde. Die Abfrage
// selbst steht in tests/stammdaten.test.ts und tests/isolation.test.ts gegen
// eine echte Postgres-Instanz. → ADR 0142

import { describe, expect, it } from 'vitest';
import { beschriftung, ersterHauptmieter, namen } from '../mieter.ts';
import type { Mieterzeile } from '../../vertrag.ts';

function m(vorname: string, nachname: string, rolle: Mieterzeile['rolle'] = 'hauptmieter'): Mieterzeile {
  return { vorname, nachname, rolle, iban: null, email: null, telefon: null };
}

describe('Der erste Hauptmieter', () => {
  it('nimmt den mit der Rolle, nicht den ersten der Liste', () => {
    // Die Reihenfolge der Liste ist nicht die Rangfolge. Stuende hier
    // `zeilen[0]`, haette ein vorangestellter Mitmieter den Hauptmieter
    // verdraengt -- und auf der Freigabekarte stuende der falsche Name.
    const gewaehlt = ersterHauptmieter([m('Bernd', 'Klein', 'mitmieter'), m('Anna', 'Schmidt')]);
    expect(gewaehlt.vorname).toBe('Anna');
    expect(gewaehlt.nachname).toBe('Schmidt');
  });

  it('nimmt den ersten ueberhaupt, wenn keiner Hauptmieter ist', () => {
    // Kann ueber den Schreibweg nicht entstehen -- mietverhaeltnismaengel()
    // verlangt mindestens einen Hauptmieter. Gelesen werden koennte es
    // trotzdem, etwa nach einer Aenderung von Hand an der Datenbank. Dann ist
    // ein Name besser als keiner.
    const gewaehlt = ersterHauptmieter([m('Bernd', 'Klein', 'mitmieter')]);
    expect(gewaehlt.nachname).toBe('Klein');
  });

  it('gibt leere Namen zurueck, wenn niemand da ist', () => {
    expect(ersterHauptmieter([])).toEqual({
      vorname: '', nachname: '', iban: null, email: null, telefon: null,
    });
    expect(ersterHauptmieter(undefined).vorname).toBe('');
  });

  it('nimmt die Kontaktdaten mit', () => {
    const zeile: Mieterzeile = {
      ...m('Anna', 'Schmidt'),
      iban: 'DE02120300000000202051', email: 'a@example.org', telefon: '030 1234',
    };
    expect(ersterHauptmieter([zeile]).iban).toBe('DE02120300000000202051');
    expect(ersterHauptmieter([zeile]).email).toBe('a@example.org');
  });

  it('traegt die Rolle nicht weiter', () => {
    // `Mieter` kennt keine Rolle. Stuende sie im Ergebnis, ginge sie ueber den
    // Vertrag hinaus und die Oberflaeche saehe ein Feld, das es nicht gibt.
    expect('rolle' in ersterHauptmieter([m('Anna', 'Schmidt')])).toBe(false);
  });
});

describe('Die Namen einer Zeile', () => {
  it('nennt einen', () => {
    expect(namen([m('Anna', 'Schmidt')])).toBe('Anna Schmidt');
  });

  it('verbindet zwei mit und', () => {
    // Rechtlich sind Mitmieter Gesamtschuldner, die Abrechnung geht an alle.
    // Ein Dokument, das nur einen von zweien nennt, ist angreifbar.
    expect(namen([m('Anna', 'Schmidt'), m('Bernd', 'Schmidt', 'mitmieter')]))
      .toBe('Anna Schmidt und Bernd Schmidt');
  });

  it('verbindet drei mit Komma und und', () => {
    expect(namen([m('A', 'Eins'), m('B', 'Zwei', 'mitmieter'), m('C', 'Drei', 'mitmieter')]))
      .toBe('A Eins, B Zwei und C Drei');
  });

  it('laesst leere Namen weg, statt Leerzeichen zu verbinden', () => {
    expect(namen([m('Anna', 'Schmidt'), m('', '', 'mitmieter')])).toBe('Anna Schmidt');
  });

  it('ist leer, wenn niemand da ist', () => {
    expect(namen([])).toBe('');
    expect(namen(undefined)).toBe('');
  });
});

describe('Die Beschriftung einer Zeile', () => {
  it('setzt erst die Namen, dann die Wohnung zusammen', () => {
    expect(beschriftung('EG links', [m('Anna', 'Schmidt')])).toBe('Anna Schmidt · EG links');
  });

  it('nennt die Wohnung allein, wenn kein Mieter hinterlegt ist', () => {
    expect(beschriftung('EG links', [])).toBe('EG links');
  });

  it('nennt den Namen allein, wenn die Wohnung keine Bezeichnung hat', () => {
    expect(beschriftung('   ', [m('Anna', 'Schmidt')])).toBe('Anna Schmidt');
  });

  it('faellt auf ein Wort zurueck, wenn beides fehlt', () => {
    // Eine leere Beschriftung sieht auf dem Bildschirm wie ein Fehler aus und
    // ist keiner. Und sie darf **nie** eine Kennung werden -- genau das war
    // Issue #102.
    expect(beschriftung('', [])).toBe('Mietverhältnis');
  });
});
