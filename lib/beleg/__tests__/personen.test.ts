// Wer dieselbe Person ist, und wer der Vermieter ist. ADR 0223.
//
// Reiner Zeichenvergleich, keine Datenbank. Mieter und fruehere Eigentuemer
// sind erfunden (ADR 0018). Der Vermietername ist der eigene: die
// Schreibweisen einer Gesellschaft lassen sich nur an ihrem Namen pruefen, und
// ADR 0224 laesst genau diesen einen in Testdateien zu.

import { describe, expect, it } from 'vitest';
import {
  aehnlicherName, emailform, gleicheKontakte, gleichePerson, gleicherName, ibanform, telefonform,
  vergleicheVermieter, vollerName, waehlePerson, widersprechendeKontakte, type Person,
} from '../personen.ts';

describe('Zwei Namen sind nach der Umformung gleich', () => {
  it('ignoriert Gross und Klein, Umlaute, ß, Leerraum und Bindestrich', () => {
    expect(gleicherName('Müller', 'MUELLER')).toBe(true);
    expect(gleicherName('Anna Maria Weiß', 'anna-maria weiss')).toBe(true);
    expect(gleicherName('  Jörg  Kühn ', 'Joerg Kuehn')).toBe(true);
  });
  it('nimmt einen Umlaut ohne Punkte als denselben: so liest die Texterkennung', () => {
    expect(gleicherName('Anna Bär', 'Anna Bar')).toBe(true);
  });
  it('laesst keinen Lesefehler durch', () => {
    expect(gleicherName('Anna Meier', 'Anna Maier')).toBe(false);
    expect(gleicherName('Michael', 'Michal')).toBe(false);
    expect(gleicherName('', '')).toBe(false);
  });
  it('vergleicht den ganzen Namen: ein falsch zerlegter Doppelname bleibt derselbe', () => {
    const richtig = vollerName({ vorname: 'Anna Maria', nachname: 'Meier-Schulz' });
    const zerlegt = vollerName({ vorname: 'Anna Maria Meier', nachname: 'Schulz' });
    expect(gleicherName(richtig, zerlegt)).toBe(true);
  });
});

describe('Zwei Namen sind trotz Lesefehlern derselbe', () => {
  it('erlaubt die Staffel der Strasse: ab sieben Buchstaben zwei Fehler', () => {
    expect(aehnlicherName('Anna Meier', 'Anna Maier')).toEqual({ gleich: true, fehler: 1 });
    expect(aehnlicherName('Anna Meier', 'Anne Maier')).toEqual({ gleich: true, fehler: 2 });
    expect(aehnlicherName('Anna Meier', 'Anne Mayer').gleich).toBe(false);
  });
  it('rechnet einen verlorenen Umlaut in der guenstigeren Umformung', () => {
    // "Kö" als "Ho" gelesen: ausgeschrieben zwei Fehler, ohne Punkte einer.
    expect(aehnlicherName('Kölmel', 'Holmel')).toEqual({ gleich: true, fehler: 1 });
  });
  it('haelt kurze Namen streng', () => {
    expect(aehnlicherName('Ott', 'Otto').gleich).toBe(false);
    expect(aehnlicherName('Kuhn', 'Kühn').gleich).toBe(true);
  });
  it('sagt nichts, wo nichts steht', () => {
    expect(aehnlicherName('', 'Meier')).toEqual({ gleich: false, fehler: null });
  });
});

describe('Kontaktangaben werden vor dem Vergleich angeglichen', () => {
  it('liest dieselbe Telefonnummer mit Leerzeichen, Bindestrich und Laendervorwahl gleich', () => {
    for (const t of ['0711 123456', '0711-123456', '+49 711 123456', '+49 (0)711 123456', '0049 711/123456']) {
      expect(telefonform(t), t).toBe('0711123456');
    }
    expect(telefonform('12 34')).toBe('');
  });
  it('liest E-Mail und IBAN ohne Leerraum und ohne Gross und Klein', () => {
    expect(emailform(' Anna.Meier@Example.invalid ')).toBe('anna.meier@example.invalid');
    expect(emailform('keine Adresse')).toBe('');
    expect(ibanform('de89 3704 0044 0532 0130 00')).toBe('DE89370400440532013000');
    expect(ibanform('DE89')).toBe('');
  });
  it('nennt gleiche und widersprechende Angaben getrennt', () => {
    const a: Person = { email: 'a@example.invalid', telefon: '0711 1234567', iban: null };
    const b: Person = { email: 'A@example.invalid', telefon: '0711 7654321', iban: 'DE89370400440532013000' };
    expect(gleicheKontakte(a, b)).toEqual(['email']);
    expect(widersprechendeKontakte(a, b)).toEqual(['telefon']);
  });
});

describe('Der Personenabgleich (ADR 0223)', () => {
  // Der Fall vom 2026-09-29, nachgebaut: dieselbe Mieterin in zwei Vertraegen,
  // gleiche E-Mail, die Telefonnummer einmal mit Leerzeichen, einmal mit
  // Bindestrich, die IBAN nur im neueren Vertrag.
  const neuer: Person = {
    vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid',
    telefon: '0711 1234567', iban: 'DE89370400440532013000',
  };
  const alter: Person = {
    vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', telefon: '0711-1234567', iban: null,
  };

  it('erkennt dieselbe Person an Name und einer Kontaktangabe', () => {
    expect(gleichePerson(neuer, alter)).toBe(true);
  });
  it('verlangt beides: der Name allein reicht nicht, die Adresse allein auch nicht', () => {
    expect(gleichePerson(neuer, { vorname: 'Anna', nachname: 'Meier' })).toBe(false);
    expect(gleichePerson(neuer, { ...alter, vorname: 'Bernd' })).toBe(false);
    expect(gleichePerson({ vorname: 'Anna', nachname: 'Meier' }, { vorname: 'Anna', nachname: 'Meier' })).toBe(false);
  });
});

describe('Welche vorhandene Person eine Eingabe meint', () => {
  const bestand = [
    { id: 'p1', vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', telefon: null, iban: 'DE89370400440532013000' },
    { id: 'p2', vorname: 'Bernd', nachname: 'Kurz', email: null, telefon: null, iban: null },
  ];

  it('legt neu an, wenn niemand passt', () => {
    expect(waehlePerson({ vorname: 'Bernd', nachname: 'Kurz' }, bestand)).toEqual({ art: 'neu' });
  });
  it('nimmt die vorhandene und ergaenzt nur, was dort leer ist', () => {
    const wahl = waehlePerson(
      { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', telefon: '0711 1234567', iban: null },
      bestand,
    );
    expect(wahl).toEqual({ art: 'vorhanden', id: 'p1', setzen: { telefon: '0711 1234567' } });
  });
  it('ueberschreibt beim Anlegen nie: bei einem Widerspruch entsteht eine neue', () => {
    // Ein aelterer Vertrag mit einer anderen IBAN, nach dem neueren
    // uebernommen: die IBAN von heute bleibt, und niemand wird verschmolzen.
    const wahl = waehlePerson(
      { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', iban: 'DE02120300000000202051' },
      bestand,
    );
    expect(wahl).toEqual({ art: 'neu' });
  });
  it('laesst beim Aendern des eigenen Mietverhaeltnisses die Eingabe gelten, auch geleert', () => {
    const wahl = waehlePerson(
      { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', iban: null },
      bestand,
      { bisher: ['p1'], geteilt: [] },
    );
    expect(wahl).toEqual({ art: 'vorhanden', id: 'p1', setzen: { iban: null } });
  });
  it('schreibt beim Aendern auch eine berichtigte Schreibweise des Namens', () => {
    // Gespeichert "Muller", die Maske schickt "Müller": dieselbe Person, und
    // die Berichtigung gilt. Bis zur Durchsicht vom 2026-09-29 ging sie verloren.
    const muller = [{ ...bestand[0], nachname: 'Muller' }];
    const wahl = waehlePerson(
      { vorname: 'Anna', nachname: 'Müller', email: 'anna.meier@example.invalid', iban: 'DE89370400440532013000' },
      muller,
      { bisher: ['p1'], geteilt: [] },
    );
    expect(wahl).toEqual({ art: 'vorhanden', id: 'p1', setzen: { nachname: 'Müller' } });
  });
  it('ueberschreibt eine Person nicht, die auch an einem anderen Mietverhaeltnis haengt', () => {
    // Die Maske speichert jede Einheit mit dem Stand vom Laden. Eine
    // gemeinsame Person bekaeme sonst die Aenderung der einen Einheit von der
    // naechsten zurueckgeschrieben. Die Aenderung gilt dem bearbeiteten
    // Mietverhaeltnis, das eine eigene Person bekommt.
    const geteilt = { bisher: ['p1'], geteilt: ['p1'] };
    expect(waehlePerson(
      { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', iban: 'DE02120300000000202051' },
      bestand, geteilt,
    )).toEqual({ art: 'neu' });
    expect(waehlePerson(
      { vorname: 'Anna', nachname: 'MEIER', email: 'anna.meier@example.invalid' }, bestand, geteilt,
    )).toEqual({ art: 'neu' });
    // Was nur ergaenzt, bleibt bei der gemeinsamen Person.
    expect(waehlePerson(
      { vorname: 'Anna', nachname: 'Meier', email: 'anna.meier@example.invalid', telefon: '0711 1234567' }, bestand, geteilt,
    )).toEqual({ art: 'vorhanden', id: 'p1', setzen: { telefon: '0711 1234567' } });
  });
  it('schreibt nichts, wenn nichts zu schreiben ist', () => {
    const wahl = waehlePerson(
      { vorname: 'anna', nachname: 'MEIER', email: 'Anna.Meier@example.invalid' }, bestand,
    );
    expect(wahl).toEqual({ art: 'vorhanden', id: 'p1', setzen: null });
  });
});

describe('Die Gegenprobe Vermieter gegen Profil (ADR 0223)', () => {
  const profil = {
    anzeigename: 'Erika und Max Mustermann GbR',
    gesellschaft_name: 'Erika und Max Mustermann GbR',
    vorname: 'Max',
    nachname: 'Mustermann',
  };

  it('erkennt die Schreibweisen der Gesellschaft', () => {
    for (const gelesen of [
      'Erika und Max Mustermann GbR',
      'Max & Erika Mustermann',
      'Erika + Max Mustermann',
      'Mustermann GbR',
      'E. u. M. Mustermann',
      // Lesefehler: ein s zu wenig, und "GbR" als "96R".
      'Erika und Max Musterman',
      'Erika und Max Mustermann 96R',
    ]) {
      expect(vergleicheVermieter(gelesen, profil), gelesen).toEqual({ passt: true, fremd: [] });
    }
  });
  it('nennt einen fremden Vermieter mit den Woertern, die nicht passen', () => {
    expect(vergleicheVermieter('Erich Vormann', profil)).toEqual({ passt: false, fremd: ['erich', 'vormann'] });
  });
  it('nimmt einen Vertreter nicht als Vermieter', () => {
    expect(vergleicheVermieter('Erika und Max Mustermann GbR, vertreten durch Karla Verwalt', profil)?.passt).toBe(true);
  });
  it('sagt nichts, wo nichts zu vergleichen ist', () => {
    expect(vergleicheVermieter(null, profil)).toBeNull();
    expect(vergleicheVermieter('GbR', profil)).toBeNull();
    expect(vergleicheVermieter('Erich Vormann', null)).toBeNull();
    expect(vergleicheVermieter('Erich Vormann', { anzeigename: '', vorname: '', nachname: '' })).toBeNull();
  });
  it('haelt einen Privatvermieter gegen Vor- und Nachnamen', () => {
    const privat = { anzeigename: 'Anna Beispiel', vorname: 'Anna', nachname: 'Beispiel', gesellschaft_name: null };
    expect(vergleicheVermieter('Frau Anna Beispiel', privat)?.passt).toBe(true);
    // Das Ehepaar nennt die Person des Profils; der zweite Name macht den
    // Vertrag nicht fremd (Entscheidung von Lasse vom 2026-09-29). Er bleibt
    // unter `fremd` stehen.
    expect(vergleicheVermieter('Anna und Bernd Beispiel', privat)).toEqual({ passt: true, fremd: ['bernd'] });
  });
});

// --- Die Durchsicht vom 2026-09-29 und die Entscheidung von Lasse dazu --------
//
// Nur Beispielnamen. Eigentuemer, Profilinhaber und Unterzeichner koennen drei
// verschiedene sein: eine Gesellschaft der Grosseltern, das Konto beim Enkel.

describe('Eine bekannte Partei macht den Vertrag passend (ADR 0223, Punkt 8)', () => {
  const person = { anzeigename: 'Anna Beispiel', vorname: 'Anna', nachname: 'Beispiel', gesellschaft_name: null };
  const enkel = { anzeigename: 'Lasse Beispiel', vorname: 'Lasse', nachname: 'Beispiel', gesellschaft_name: null };
  const mitGesellschaft = {
    anzeigename: 'Erika und Max Beispiel GbR', gesellschaft_name: 'Erika und Max Beispiel GbR',
    vorname: 'Lasse', nachname: 'Beispiel',
  };

  it('nimmt die Person des Profils mit Vor- und Familienname, auch neben einem weiteren Namen', () => {
    expect(vergleicheVermieter('Anna und Bernd Beispiel', person)?.passt).toBe(true);
    expect(vergleicheVermieter('Bernd und Anna Beispiel', person)?.passt).toBe(true);
  });
  it('nennt einen anderen Familiennamen fremd, auch bei gleichem Vornamen', () => {
    expect(vergleicheVermieter('Anna Vormann', person)).toEqual({ passt: false, fremd: ['vormann'] });
  });
  it('erkennt eine geerbte Gesellschaft, die das Profil nicht kennt, als fremd', () => {
    // Derselbe Familienname, aber weder die Gesellschaft noch die Person des
    // Profils steht im Vertrag: ein Voreigentuemer, etwa geerbt.
    expect(vergleicheVermieter('Erika und Max Beispiel GbR', enkel))
      .toEqual({ passt: false, fremd: ['erika', 'max'] });

    // Eine Gesellschaft aus nur einem Namenswort ist nur der Familienname
    // (zweite Durchsicht vom 2026-09-29): ein klar gelesener Voreigentuemer
    // desselben Namens bleibt fremd, unsicher gelesen nicht.
    const lesung = (sicherheit: number) => ({ sicherheit, schwelle: 0.9 });
    for (const name of ['Beispiel GbR', 'Familie Beispiel GbR', 'Erbengemeinschaft Beispiel']) {
      const einWort = { anzeigename: name, gesellschaft_name: name, vorname: 'Lasse', nachname: 'Beispiel' };
      expect(vergleicheVermieter('Kurt Beispiel', einWort, lesung(0.99)), name).toEqual({ passt: false, fremd: ['kurt'] });
      expect(vergleicheVermieter('Kurt Beispiel', einWort, lesung(0.5))?.passt, name).toBe(true);
      expect(vergleicheVermieter('Familie Beispiel', einWort, lesung(0.99))?.passt, name).toBe(true);
    }
    const wohnen = {
      anzeigename: 'Gesellschaft für Wohnen GmbH', gesellschaft_name: 'Gesellschaft für Wohnen GmbH',
      vorname: null, nachname: null,
    };
    expect(vergleicheVermieter('Stadtbau Gesellschaft für Wohnen GmbH', wohnen)?.passt).toBe(false);
    expect(vergleicheVermieter('Gesellschaft für Wohnen GmbH', wohnen)?.passt).toBe(true);
  });
  it('nimmt die Gesellschaft des Profils in jeder Schreibweise, auch wenn der Profilinhaber nicht darin steht', () => {
    expect(vergleicheVermieter('Max + Erika Beispiel', mitGesellschaft)?.passt).toBe(true);
    expect(vergleicheVermieter('Beispiel GbR', mitGesellschaft)?.passt).toBe(true);
  });
  it('nennt einen Voreigentuemer mit anderem Namen bei jedem Profil fremd', () => {
    for (const profil of [person, enkel, mitGesellschaft]) {
      expect(vergleicheVermieter('Erich Vormann', profil)?.passt).toBe(false);
    }
  });
});

describe('Titel, Vertreter und Anschrift machen den Vermieter nicht fremd (ADR 0223, Punkt 8)', () => {
  const gesellschaft = {
    anzeigename: 'Anna und Bernd Beispiel GbR', gesellschaft_name: 'Anna und Bernd Beispiel GbR',
    vorname: 'Bernd', nachname: 'Beispiel',
  };
  const passt = (gelesen: string) => vergleicheVermieter(gelesen, gesellschaft)?.passt;

  it('ueberliest Titel und Zusaetze', () => {
    expect(passt('Dipl.-Ing. Bernd Beispiel')).toBe(true);
    expect(passt('Bernd Beispiel jun.')).toBe(true);
    expect(passt('Bernd Beispiel sen.')).toBe(true);
    expect(passt('Bernd Beispiel (Eigentümer)')).toBe(true);
    expect(passt('Anna Beispiel, Eigentümerin')).toBe(true);
  });
  it('nimmt bei "X fuer Y" den Y und bei "Y, i. A. X" den Y', () => {
    expect(passt('Hausverwaltung Kunz GmbH für Anna und Bernd Beispiel GbR')).toBe(true);
    expect(passt('Hausverwaltung Kunz im Auftrag von Anna und Bernd Beispiel GbR')).toBe(true);
    expect(passt('Beispiel GbR, i. A. Hausverwaltung Kunz')).toBe(true);
    expect(passt('Beispiel GbR i.A. Hausverwaltung Kunz')).toBe(true);
    expect(passt('Beispiel GbR, im Auftrag Hausverwaltung Kunz')).toBe(true);
    // Und umgekehrt: handelt die Hausverwaltung fuer einen anderen, ist er fremd.
    expect(passt('Hausverwaltung Beispiel für Erich Vormann')).toBe(false);
    expect(passt('Erich Vormann, i. A. Bernd Beispiel')).toBe(false);
  });
  it('laesst eine Anschrift im Feld keinen Hinweis ausloesen', () => {
    expect(passt('Beispiel GbR, Musterweg 3, 70000 Stadt')).toBe(true);
    expect(passt('Beispiel GbR Musterweg 3 70000 Stadt')).toBe(true);
    expect(passt('Beispiel GbR\nAm Markt 3\n70000 Stadt')).toBe(true);
    expect(passt('Beispiel GbR, Lange Straße 5')).toBe(true);
    // "96R" statt "GbR" schneidet nur sich selbst ab.
    expect(vergleicheVermieter('Anna und Bernd Beispiel 96R', gesellschaft)).toEqual({ passt: true, fremd: [] });
    // Ein fremder Vermieter mit Anschrift bleibt fremd.
    expect(passt('Erich Vormann, Musterweg 3, 70000 Stadt')).toBe(false);
  });
});

describe('Ein unsicher gelesenes Wort macht den Vermieter nicht fremd (ADR 0223, Punkt 8)', () => {
  // Nachgebaut ohne die echten Namen: am 2026-09-29 stand ein laufender
  // Vertrag des eigenen Vermieters als "A + B' X" da, der Vorname B' drei
  // Lesefehler vom richtigen entfernt, bei einer Wortsicherheit von 0,50.
  const gesellschaft = {
    anzeigename: 'Erika und Max Beispiel GbR', gesellschaft_name: 'Erika und Max Beispiel GbR',
    vorname: 'Lasse', nachname: 'Beispiel',
  };
  const gelesen = 'Erika + Mcrtu Beispiel';
  const lesung = (sicherheit: number | null) => ({ sicherheit, schwelle: 0.9 });

  it('nimmt die verlesene Schreibweise bei unsicherer Lesung als den eigenen Vermieter', () => {
    expect(vergleicheVermieter(gelesen, gesellschaft, lesung(0.5))).toEqual({ passt: true, fremd: ['mcrtu'] });
  });
  it('nennt dieselbe Schreibweise bei klarer Lesung oder ohne Aussage fremd', () => {
    expect(vergleicheVermieter(gelesen, gesellschaft, lesung(0.95))?.passt).toBe(false);
    expect(vergleicheVermieter(gelesen, gesellschaft, lesung(null))?.passt).toBe(false);
    expect(vergleicheVermieter(gelesen, gesellschaft)?.passt).toBe(false);
  });
  it('erkennt einen Voreigentuemer mit anderem Familiennamen auch bei unsicherer Lesung', () => {
    expect(vergleicheVermieter('Erich Vormann', gesellschaft, lesung(0.5))?.passt).toBe(false);
    expect(vergleicheVermieter('Erika + Max Vormann', gesellschaft, lesung(0.5))?.passt).toBe(false);
  });
});
