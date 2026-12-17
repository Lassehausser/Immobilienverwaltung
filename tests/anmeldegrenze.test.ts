// Die Anmeldegrenze je Absender und je Adresse. ADR 0452, Punkte 1 bis 3;
// Issue #699. Ohne Datenbank und ohne Uhr: die Zeit kommt als Zahl herein.

import { describe, expect, it } from 'vitest';
import { absenderDer, FENSTER_MS, JE_ABSENDER, JE_ADRESSE, minutenBis, neueAnmeldegrenze } from '@/lib/server/anmeldegrenze';

const T0 = 1_800_000_000_000;

describe('Grenze je Absender', () => {
  it('fuenf falsche Anmeldungen sperren den Absender, die sechste geht nicht durch', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ABSENDER - 1; i++) g.vermerkeFehlschlag('1.2.3.4', `a${i}@x.de`, T0 + i);
    expect(g.gesperrtBis('1.2.3.4', 'neu@x.de', T0 + 10)).toBeNull();
    g.vermerkeFehlschlag('1.2.3.4', 'a9@x.de', T0 + 10);
    expect(g.gesperrtBis('1.2.3.4', 'neu@x.de', T0 + 11)).toBe(T0 + FENSTER_MS);
  });

  it('ein anderer Absender ist davon nicht betroffen', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ABSENDER; i++) g.vermerkeFehlschlag('1.2.3.4', `a${i}@x.de`, T0);
    expect(g.gesperrtBis('5.6.7.8', 'vermieter@x.de', T0 + 1)).toBeNull();
  });

  it('nach fuenfzehn Minuten faellt der aelteste Versuch heraus', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ABSENDER; i++) g.vermerkeFehlschlag('1.2.3.4', 'a@x.de', T0 + i * 1000);
    expect(g.gesperrtBis('1.2.3.4', 'a@x.de', T0 + FENSTER_MS - 1)).not.toBeNull();
    expect(g.gesperrtBis('1.2.3.4', 'a@x.de', T0 + FENSTER_MS)).toBeNull();
  });

  it('eine richtige Anmeldung loescht die Zaehlung des Absenders nicht', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ABSENDER; i++) g.vermerkeFehlschlag('1.2.3.4', `a${i}@x.de`, T0);
    g.vermerkeErfolg('eigenes@x.de');
    expect(g.gesperrtBis('1.2.3.4', 'eigenes@x.de', T0 + 1)).not.toBeNull();
  });
});

describe('Grenze je Adresse', () => {
  it('zehn falsche Anmeldungen fuer eine Adresse sperren sie von jedem Absender', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ADRESSE; i++) g.vermerkeFehlschlag(`10.0.0.${i}`, 'ziel@x.de', T0 + i);
    expect(g.gesperrtBis('99.9.9.9', 'ziel@x.de', T0 + 20)).not.toBeNull();
    expect(g.gesperrtBis('99.9.9.9', 'andere@x.de', T0 + 20)).toBeNull();
  });

  it('eine richtige Anmeldung setzt die Zaehlung der Adresse zurueck', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ADRESSE; i++) g.vermerkeFehlschlag(`10.0.0.${i}`, 'ziel@x.de', T0 + i);
    g.vermerkeErfolg('ziel@x.de');
    expect(g.gesperrtBis('99.9.9.9', 'ziel@x.de', T0 + 20)).toBeNull();
  });
});

describe('Volle Zaehlung', () => {
  it('viele wechselnde Absender heben die Sperre einer Adresse nicht auf (#699)', () => {
    const g = neueAnmeldegrenze();
    for (let i = 0; i < JE_ADRESSE; i++) g.vermerkeFehlschlag(`10.0.0.${i}`, 'ziel@x.de', T0 + i);
    for (let i = 0; i < 6000; i++) g.vermerkeFehlschlag(`2001:db8::${i.toString(16)}`, `fremd${i}@x.de`, T0 + 100);
    expect(g.gesperrtBis('99.9.9.9', 'ziel@x.de', T0 + 200)).not.toBeNull();
  });
});

describe('Absender und Wartezeit', () => {
  it('der Absender kommt aus Fly-Client-IP, sonst ist es der eigene Rechner', () => {
    expect(absenderDer(new Request('http://x/', { headers: { 'fly-client-ip': '203.0.113.7' } }))).toBe('203.0.113.7');
    expect(absenderDer(new Request('http://x/', { headers: { 'x-forwarded-for': '203.0.113.7' } }))).toBe('lokal');
  });

  it('die Wartezeit ist in vollen Minuten, mindestens eine', () => {
    expect(minutenBis(T0 + 1, T0)).toBe(1);
    expect(minutenBis(T0 + 14 * 60_000 + 1, T0)).toBe(15);
  });
});
