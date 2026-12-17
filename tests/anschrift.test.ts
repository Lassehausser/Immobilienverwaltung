// Anschriften lesen und vergleichen, eine Regel fuer die ganze Anwendung
// (ADR 0228), und wann zwei Haeuser an derselben Anschrift stehen (ADR 0147,
// Issue #276).
//
// Rein und ohne Datenbank. Was der Server aus der Sperre macht -- Absage oder
// Nummernvergabe -- steht in lib/server/stammdaten.ts und wird in der CI
// gegen eine echte Datenbank geprueft.
//
// Die Faelle zu Strasse, Hausnummer und Ort folgen den Tabellen in
// docs/fachwissen/anschrift.md; bis zum 2026-09-30 standen sie in
// lib/beleg/__tests__/wiedererkennung.test.ts. Alle Anschriften sind
// erfunden (ADR 0018).

import { describe, expect, it } from 'vitest';
import {
  aehnlicheAnschriften,
  anschriftBelegt,
  anschriftsschluessel,
  brauchtKennung,
  findeHaus,
  gehoertZuKeinemHaus,
  genannteObjektanschrift,
  gleicheAnschrift,
  hausnamen,
  hausnummerform,
  berichtigungAus,
  dieselbeStadt,
  hausOhnePruefseite,
  sucheHaus,
  vergleicheAnschrift,
  vergleicheOrte,
  vergleicheStrassen,
  zerlegeStrasse,
  vereinheitlichteAnschrift,
  type Bestandshaus,
  type GeleseneAnschrift,
  type Hauskandidat,
} from '@/lib/anschrift';
import { abstand, erlaubteFehler } from '@/lib/lesefehler';
import {
  aehnlicheAnschriftenImBestand, ANSCHRIFT_HOECHSTLAENGE, pruefeAnschriftsfrage,
} from '@/lib/server/stammdaten';
import type { Angemeldet } from '@/lib/server/supabase';

/** Wie der Vertrag sein Haus sucht: der Satz nennt "Der Vertrag". */
const vertrag = (gelesen: GeleseneAnschrift, bestand: readonly Hauskandidat[]) =>
  findeHaus(gelesen, bestand, { wer: 'Der Vertrag' });

function haus(teil: Partial<Bestandshaus> = {}): Bestandshaus {
  return {
    bezeichnung: 'Grünleswiesen 21',
    strasse: 'Grünleswiesen',
    hausnummer: '21',
    plz: '76131',
    anschriftNr: 1,
    ...teil,
  };
}

describe('Zwei Anschriften sind dieselbe', () => {
  it('wenn sie sich nur in Leerzeichen unterscheiden', () => {
    expect(gleicheAnschrift(
      { strasse: '  Grünleswiesen ', hausnummer: ' 21', plz: '76131 ' },
      { strasse: 'Grünleswiesen', hausnummer: '21', plz: '76131' },
    )).toBe(true);
  });

  it('wenn sie sich nur in Gross- und Kleinschreibung unterscheiden', () => {
    expect(gleicheAnschrift(
      { strasse: 'GRÜNLESWIESEN', hausnummer: '21A', plz: '76131' },
      { strasse: 'grünleswiesen', hausnummer: '21a', plz: '76131' },
    )).toBe(true);
  });

  it('nicht bei verschiedener Hausnummer', () => {
    expect(gleicheAnschrift(
      { strasse: 'Grünleswiesen', hausnummer: '21', plz: '76131' },
      { strasse: 'Grünleswiesen', hausnummer: '23', plz: '76131' },
    )).toBe(false);
  });

  it('nicht bei verschiedener Postleitzahl', () => {
    expect(gleicheAnschrift(
      { strasse: 'Hauptstraße', hausnummer: '1', plz: '76131' },
      { strasse: 'Hauptstraße', hausnummer: '1', plz: '10115' },
    )).toBe(false);
  });

  /* **Der offene Punkt aus ADR 0147, als Zusage statt als Kommentar.**

     Die eine Regel fuer Anschriften (ADR 0228, `aehnlicheAnschriften` weiter
     unten) laesst diese beiden zusammenfallen. Die Sperre bewusst noch NICHT:
     die Oberflaeche warnt nach dem buchstabengleichen Schluessel, und ein
     Server, der mehr abweist, als der Browser warnt, schickt dem Vermieter
     eine Absage, zu der er nie eine Warnung und nie ein Haekchen gesehen hat.

     Wer das aendert, aendert es an beiden Orten zugleich -- sobald das
     Formular die Warnung vom Server holt -- und macht diesen Fall dabei rot.
     Das ist der Zweck. */
  it('faellt bei Musterstrasse und Musterstraße NICHT zusammen', () => {
    expect(gleicheAnschrift(
      { strasse: 'Musterstrasse', hausnummer: '1', plz: '76131' },
      { strasse: 'Musterstraße', hausnummer: '1', plz: '76131' },
    )).toBe(false);
  });

  it('trennt die drei Felder, damit nichts ueberlaeuft', () => {
    // Ohne Trenner waeren "Haupt 11" + "0" und "Haupt 1" + "10" dasselbe.
    expect(anschriftsschluessel({ strasse: 'Haupt', hausnummer: '11', plz: '0' }))
      .not.toBe(anschriftsschluessel({ strasse: 'Haupt', hausnummer: '1', plz: '10' }));
  });
});

/* **Die Faelle, die Migration 0145 gleich behandeln muss.** Der Index rechnet
   die Vereinheitlichung als Ausdruck nach (ADR 0005: keine Datenbankfunktion).
   Am 2026-10-26 sind genau diese Strassen und Nummern gegen PostgreSQL 16
   gehalten worden, mit demselben Ergebnis. Aendert sich hier ein erwarteter
   Wert, braucht der Index eine neue Migration. ADR 0416, Issue #1320. */
describe('Die vereinheitlichte Anschrift fuer die Eindeutigkeit', () => {
  const v = (strasse: string, hausnummer = '5', plz = '70619') => vereinheitlichteAnschrift({ strasse, hausnummer, plz });

  it.each([
    ['Musterstraße', 'musterstrasse'], ['Musterstr.', 'musterstrasse'], ['Musterstr', 'musterstrasse'],
    ['Muster-Straße', 'musterstrasse'], ['Muster Strasse', 'musterstrasse'], ['  MUSTERSTRASSE  ', 'musterstrasse'],
    ['Bahnhofstr.\t', 'bahnhofstrasse'],
    ['Löwenwiesen', 'lowenwiesen'], ['Loewenwiesen', 'lowenwiesen'], ['Lowenwiesen', 'lowenwiesen'],
    ['Straße des 17. Juni', 'strassedes17juni'], ['Str. des 17. Juni', 'strassedes17juni'],
    ['Pl. der Republik', 'platzderrepublik'], ['Kaiserpl.', 'kaiserplatz'], ['Uferprom.', 'uferpromenade'],
    ['Am Markt', 'ammarkt'], ['Café-Weg', 'cafeweg'], ['Feuerweg', 'feurweg'], ['Strandweg', 'strandweg'],
  ])('%j wird %s', (strasse, form) => {
    expect(v(strasse).split('|')[0]).toBe(form);
  });

  it.each([
    ['14', '14'], ['14 a', '14a'], ['14A', '14a'], ['14–16', '14-16'], ['14 - 16', '14-16'], ['12/14', '12/14'],
  ])('Hausnummer %j wird %s', (nummer, form) => {
    expect(v('Musterstraße', nummer).split('|')[1]).toBe(form);
  });

  it('haelt Hausnummer und Postleitzahl auseinander', () => {
    expect(v('Musterstraße', '5')).not.toBe(v('Musterstraße', '5a'));
    expect(v('Musterstraße', '5', '70619')).not.toBe(v('Musterstraße', '5', '70620'));
    expect(v('Musterstraße', '5', ' 70619 ')).toBe(v('Musterstr.', '5', '70619'));
  });
});

describe('Was an einer Anschrift schon steht', () => {
  it('findet nichts im leeren Bestand und vergibt die 1', () => {
    const { belegt, naechsteNr } = anschriftBelegt(
      { strasse: 'Grünleswiesen', hausnummer: '21', plz: '76131' }, [],
    );
    expect(belegt).toEqual([]);
    expect(naechsteNr).toBe(1);
  });

  it('findet das vorhandene Haus und vergibt die 2', () => {
    const { belegt, naechsteNr } = anschriftBelegt(
      { strasse: 'Grünleswiesen', hausnummer: '21', plz: '76131' },
      [haus(), haus({ bezeichnung: 'Woanders', strasse: 'Hauptstraße', anschriftNr: 1 })],
    );
    expect(belegt.map((h) => h.bezeichnung)).toEqual(['Grünleswiesen 21']);
    expect(naechsteNr).toBe(2);
  });

  /* **Die Nummer ist die Stelle, nicht die Anzahl.** Wuerde gezaehlt, bekaeme
     nach dem Entfernen des ersten Hauses das naechste die 2 -- und die traegt
     schon das zweite, das noch steht. → ADR 0147 */
  it('vergibt nach dem Entfernen des ersten Hauses die 3 und nicht die 2', () => {
    const { naechsteNr } = anschriftBelegt(
      { strasse: 'Grünleswiesen', hausnummer: '21', plz: '76131' },
      [haus({ bezeichnung: 'Hinterhaus', anschriftNr: 2 })],
    );
    expect(naechsteNr).toBe(3);
  });

  /* ADR 0416, Issue #1320: die Stelle zaehlt nach der vereinheitlichten
     Anschrift, die Sperre des Formulars bleibt buchstabengleich. Sonst bekaeme
     "Grünleswiesen 21" neben "Gruenleswiesen 21" die 1, und die Datenbank
     wiese das Haus ab (Migration 0145). */
  it('zaehlt die Stelle nach der vereinheitlichten Anschrift, die Sperre bleibt buchstabengleich', () => {
    const neu = { strasse: 'Gruenles-Wiesen', hausnummer: '21', plz: '76131' };
    const bestand = [haus({ anschriftNr: 1 })];
    expect(anschriftBelegt(neu, bestand)).toMatchObject({ belegt: [], naechsteNr: 2 });
    expect(anschriftBelegt(neu, bestand, 'vereinheitlicht').belegt.map((h) => h.bezeichnung)).toEqual(['Grünleswiesen 21']);
  });

  it('nennt alle Haeuser der Anschrift, nicht nur das erste', () => {
    const { belegt, naechsteNr } = anschriftBelegt(
      { strasse: 'Grünleswiesen', hausnummer: '21', plz: '76131' },
      [haus({ bezeichnung: 'Vorderhaus', anschriftNr: 1 }),
       haus({ bezeichnung: 'Hinterhaus', anschriftNr: 2 })],
    );
    expect(belegt.map((h) => h.bezeichnung)).toEqual(['Vorderhaus', 'Hinterhaus']);
    expect(naechsteNr).toBe(3);
  });
});

describe('Welche Haeuser eine Kennung brauchen', () => {
  /* Die Regel sagt `ob`, nicht `wie`. Geprueft wird deshalb, WELCHE Haeuser
     betroffen sind -- nicht, wie die Kennung aussieht. Das ist ein Wort im
     Produkt und gehoert der Oberflaeche. → ADR 0049 */
  const haus = (id: string, strasse: string, hausnummer: string, plz = '73760') =>
    ({ id, strasse, hausnummer, plz });

  it('gibt bei lauter verschiedenen Anschriften niemanden zurueck', () => {
    // Der Normalfall, und der wichtigste: eine Kennung, die nichts
    // unterscheidet, waere Rauschen an jedem Dokumentnamen.
    expect(brauchtKennung([
      haus('a', 'Gruenleswiesen', '21'),
      haus('b', 'Gruenleswiesen', '23'),
      haus('c', 'Finkelstrasse', '54', '70619'),
    ])).toEqual(new Set());
  });

  it('nennt beide Haeuser einer geteilten Anschrift', () => {
    expect(brauchtKennung([
      haus('a', 'Gruenleswiesen', '21'),
      haus('b', 'Gruenleswiesen', '21'),
      haus('c', 'Finkelstrasse', '54', '70619'),
    ])).toEqual(new Set(['a', 'b']));
  });

  it('nennt alle drei, wenn drei an einer Anschrift stehen', () => {
    expect(brauchtKennung([
      haus('a', 'Gruenleswiesen', '21'),
      haus('b', 'Gruenleswiesen', '21'),
      haus('c', 'Gruenleswiesen', '21'),
    ])).toEqual(new Set(['a', 'b', 'c']));
  });

  it('unterscheidet nach der Postleitzahl', () => {
    // Dieselbe Strasse und Hausnummer in zwei Orten ist keine geteilte
    // Anschrift. Ohne die PLZ im Schluessel bekaemen beide eine Kennung.
    expect(brauchtKennung([
      haus('a', 'Hauptstrasse', '1', '73760'),
      haus('b', 'Hauptstrasse', '1', '70619'),
    ])).toEqual(new Set());
  });

  it('sieht ueber Gross- und Kleinschreibung und Leerzeichen hinweg', () => {
    expect(brauchtKennung([
      haus('a', 'Gruenleswiesen', '21'),
      haus('b', '  gruenleswiesen ', ' 21'),
    ])).toEqual(new Set(['a', 'b']));
  });

  it('kommt mit einem leeren Bestand aus', () => {
    expect(brauchtKennung([])).toEqual(new Set());
  });
});

// --- Lesen: Strasse, Hausnummer, Ort (aus der Wiedererkennung, ADR 0213) ------

describe('Der Abstand zaehlt Lesefehler', () => {
  it('zaehlt eine Vertauschung als einen Fehler', () => {
    expect(abstand('brakoni', 'barkomi')).toBe(2);
    expect(abstand('ab', 'ba')).toBe(1);
  });
  it('zaehlt Einfuegen, Weglassen und Ersetzen je einmal', () => {
    expect(abstand('weg', 'steg')).toBe(2);
    expect(abstand('steg', 'stieg')).toBe(1);
    expect(abstand('ost', 'west')).toBe(2);
    expect(abstand('', 'abc')).toBe(3);
    expect(abstand('gleich', 'gleich')).toBe(0);
  });
  it('erlaubt je nach Laenge keinen, einen oder zwei Fehler (1.5)', () => {
    expect(erlaubteFehler(3)).toBe(0);
    expect(erlaubteFehler(4)).toBe(1);
    expect(erlaubteFehler(6)).toBe(1);
    expect(erlaubteFehler(7)).toBe(2);
  });
});

describe('Ein Strassenname wird in Namensteil und Endung zerlegt (1.1)', () => {
  it('liest alle Schreibweisen der Strasse als dieselbe', () => {
    for (const roh of ['Brakonistraße', 'Brakoni Straße', 'Brakoni-Straße', 'Brakonistr.', 'Brakonistr', 'BRAKONISTRASSE']) {
      expect(zerlegeStrasse(roh)).toMatchObject({ art: 'zerlegt', name: 'brakoni', endung: 'strasse' });
    }
  });
  it('nimmt die laengste Endung zuerst', () => {
    expect(zerlegeStrasse('Hühnerstiege')).toMatchObject({ name: 'huehner', endung: 'stiege' });
    expect(zerlegeStrasse('Hofweg')).toMatchObject({ name: 'hof', endung: 'weg' });
  });
  it('kuerzt Platz nur mit Punkt ab und liest St. nicht als Strasse', () => {
    expect(zerlegeStrasse('Marktpl.')).toMatchObject({ endung: 'platz' });
    expect(zerlegeStrasse('St.-Martin-Weg')).toMatchObject({ name: 'stmartin', endung: 'weg' });
  });
  it('zerlegt Formen mit Vorwort, Endung vorn oder Zahl nicht (1.4)', () => {
    expect(zerlegeStrasse('Am Markt')).toEqual({ art: 'ganz', ganz: 'ammarkt' });
    expect(zerlegeStrasse('Unter den Linden')).toMatchObject({ art: 'ganz' });
    expect(zerlegeStrasse('Straße des 17. Juni')).toMatchObject({ art: 'ganz' });
    expect(zerlegeStrasse('Platz der Republik')).toMatchObject({ art: 'ganz' });
    expect(zerlegeStrasse('P 7')).toMatchObject({ art: 'ganz' });
  });
  it('kennt Namen ohne Endung', () => {
    expect(zerlegeStrasse('Brühl')).toEqual({ art: 'ohne', ganz: 'bruehl' });
    expect(zerlegeStrasse('')).toBeNull();
  });
});

describe('Str. und Pl. werden auch vorn ausgeschrieben, wenn des oder der folgt', () => {
  it('liest "Str. des 17. Juni" wie "Straße des 17. Juni" und "Pl. der Republik" wie "Platz der Republik"', () => {
    expect(zerlegeStrasse('Str. des 17. Juni')).toEqual(zerlegeStrasse('Straße des 17. Juni'));
    expect(zerlegeStrasse('Str des 17. Juni')).toEqual(zerlegeStrasse('Straße des 17. Juni'));
    expect(vergleicheStrassen('Str. des 17. Juni', 'Straße des 17. Juni')).toMatchObject({ gleich: true, buchstabengleich: true });
    expect(zerlegeStrasse('Pl. der Republik')).toEqual(zerlegeStrasse('Platz der Republik'));
  });

  it('laesst "Str." vorn sonst stehen: ohne des oder der ist es ein Namensteil', () => {
    expect(zerlegeStrasse('Str. Peter')).toMatchObject({ ganz: 'strpeter' });
    expect(zerlegeStrasse('Strandweg')).toMatchObject({ name: 'strand', endung: 'weg' });
    expect(zerlegeStrasse('Pl. Nord')).toMatchObject({ ganz: 'plnord' });
  });
});

describe('Zwei Strassennamen meinen dasselbe (ADR 0213, Punkt 1)', () => {
  it('erkennt das Beispiel aus dem Wunsch: zwei Fehler in sieben Buchstaben', () => {
    const v = vergleicheStrassen('Barkomistrasse', 'Brakonistraße');
    expect(v).toMatchObject({ gleich: true, buchstabengleich: false, fehler: 2 });
  });
  it('haelt verschiedene bekannte Endungen auseinander (1.3)', () => {
    expect(vergleicheStrassen('Fährweg', 'Fährsteg').gleich).toBe(false);
    expect(vergleicheStrassen('Mühlsteg', 'Mühlstieg').gleich).toBe(false);
    expect(vergleicheStrassen('Burgring', 'Burggang').gleich).toBe(false);
  });
  it('fuehrt eine unbekannte Endung auf die haeufige zurueck', () => {
    const v = vergleicheStrassen('Brakonistrafse', 'Brakonistraße');
    expect(v).toMatchObject({ gleich: true, endung_gelesen: 'strafse', endung_gesetzt: 'strasse', fehler: 0 });
    expect(vergleicheStrassen('Lindenwcg', 'Lindenweg').gleich).toBe(true);
  });
  it('fuehrt nicht zurueck, wenn eine andere haeufige Endung genauso nah liegt', () => {
    // "stcg" liegt einen Fehler von "steg" und zwei von "steig"/"stieg" entfernt:
    // zurueckgefuehrt wird auf steg, aber nicht auf stieg.
    expect(vergleicheStrassen('Mühlstcg', 'Mühlsteg').gleich).toBe(true);
    expect(vergleicheStrassen('Mühlstcg', 'Mühlstieg').gleich).toBe(false);
  });
  it('haelt kurze Namen streng: Ost ist nicht West', () => {
    expect(vergleicheStrassen('Oststraße', 'Weststraße').gleich).toBe(false);
    expect(vergleicheStrassen('Poststraße', 'Oststraße').gleich).toBe(false);
  });
  it('laesst in vier bis sechs Buchstaben einen Fehler zu', () => {
    expect(vergleicheStrassen('Lindnstraße', 'Lindenstraße').gleich).toBe(true);
    expect(vergleicheStrassen('Lnidnstraße', 'Lindenstraße').gleich).toBe(false);
  });
  it('vergleicht Formen ohne Endung nur buchstabengleich', () => {
    expect(vergleicheStrassen('Am Markt', 'Am Markt').gleich).toBe(true);
    expect(vergleicheStrassen('Am Markl', 'Am Markt').gleich).toBe(false);
    expect(vergleicheStrassen('Brühl', 'Brühl').gleich).toBe(true);
    // Bis zum 2026-10-14 ungleich. Seit ADR 0364 gelten die fehlenden Punkte
    // eines Umlauts als buchstabengleich, auch ohne Endung.
    expect(vergleicheStrassen('Brühl', 'Bruhl').gleich).toBe(true);
    expect(vergleicheStrassen('Brühl', 'Brahl').gleich).toBe(false);
  });
  it('liest Musterstrasse und Musterstraße als buchstabengleich', () => {
    expect(vergleicheStrassen('Musterstrasse', 'Musterstraße')).toMatchObject({ gleich: true, buchstabengleich: true });
  });
});

describe('Fehlende Umlautpunkte zaehlen nicht (ADR 0364)', () => {
  // Erfundene Namen derselben Form wie im Testlauf vom 2026-10-12: ein Name
  // ohne bekannte Endung, und einer mit.
  const LOEWEN: Hauskandidat = { id: 'loewen', strasse: 'Löwenwiesen', hausnummer: '7', plz: '12345', ort: 'Löwenau' };
  const WOEHLER: Hauskandidat = { id: 'woehler', strasse: 'Kählerweg', hausnummer: '3', plz: '12345', ort: 'Löwenau' };

  it('liest Lowenwiesen, Löwenwiesen und Loewenwiesen als eine Strasse, ohne Endung und ohne Lesefehler', () => {
    expect(vergleicheStrassen('Lowenwiesen', 'Löwenwiesen'))
      .toMatchObject({ gleich: true, buchstabengleich: false, fehler: 0, umlautpunkte: true });
    expect(vergleicheStrassen('Lowenwiesen', 'Loewenwiesen'))
      .toMatchObject({ gleich: true, buchstabengleich: false, fehler: 0, umlautpunkte: true });
    // Die ausgeschriebene Form war schon vorher Zeichen fuer Zeichen gleich.
    expect(vergleicheStrassen('Loewenwiesen', 'Löwenwiesen')).toMatchObject({ gleich: true, buchstabengleich: true });
  });

  it('verbraucht bei einem Namen mit Endung keinen Lesefehler: Kahlerweg ist Kählerweg', () => {
    expect(vergleicheStrassen('Kahlerweg', 'Kählerweg'))
      .toMatchObject({ gleich: true, buchstabengleich: false, fehler: 0, umlautpunkte: true });
  });

  it('laesst neben dem fehlenden Punkt einen echten Lesefehler zu, wo die Staffel ihn erlaubt', () => {
    // "wohlar" gegen "wohler": ein Fehler in sechs Buchstaben. Bis zum
    // 2026-10-14 waren es zwei ("woehler"), und das waren zu viele.
    expect(vergleicheStrassen('Kahlarweg', 'Kählerweg')).toMatchObject({ gleich: true, fehler: 1, umlautpunkte: true });
    expect(vergleicheStrassen('Wahlarweg', 'Kählerweg').gleich).toBe(false);
    // Ohne Endung bleibt es buchstabengleich: ein echter Lesefehler geht dort
    // weiter nicht durch, auch nicht neben einem fehlenden Punkt.
    expect(vergleicheStrassen('Lowenwlesen', 'Löwenwiesen').gleich).toBe(false);
  });

  it('gilt auch fuer den Ort', () => {
    expect(vergleicheOrte('Lowenau', 'Löwenau')).toMatchObject({ gleich: true, buchstabengleich: false, fehler: 0, umlautpunkte: true });
    expect(dieselbeStadt('Lowenau', 'Löwenau-Nord')).toBe(true);
  });

  it('schlaegt das Haus vor, mit ungefaehr und dem Satz dazu', () => {
    const v = vertrag({ strasse: 'Lowenwiesen', hausnummer: '7', plz: '12345' }, [LOEWEN, WOEHLER]);
    expect(v).toMatchObject({ objekt_id: 'loewen', ungefaehr: true });
    expect(v!.satz).toBe('Straße bis auf die Punkte eines Umlauts gleich. Hausnummer und Postleitzahl stimmen überein.');
    expect(vertrag({ strasse: 'Kahlerweg', hausnummer: '3', plz: '12345' }, [LOEWEN, WOEHLER]))
      .toMatchObject({ objekt_id: 'woehler', ungefaehr: true });
  });

  it('nennt die Strasse als Abweichung, wie jede andere, die nicht Zeichen fuer Zeichen gleich ist (Punkt 4)', () => {
    const e = sucheHaus({ strasse: 'Lowenwiesen', hausnummer: '7', plz: '12345', ort: 'Lowenau' }, [LOEWEN]).erkennung;
    expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'loewen' });
    expect(e.abweichungen).toEqual([{ feld: 'strasse', gelesen: 'Lowenwiesen', bestand: 'Löwenwiesen' }]);
  });

  it('warnt beim Anlegen ungefaehr, und die Sperre bleibt beim buchstabengleichen Schluessel', () => {
    const bestand = [{ id: 'loewen', bezeichnung: 'Löwenwiesen 7', strasse: 'Löwenwiesen', hausnummer: '7', plz: '12345', ort: 'Löwenau' }];
    expect(aehnlicheAnschriften({ strasse: 'Lowenwiesen', hausnummer: '7', plz: '12345', ort: 'Löwenau' }, bestand))
      .toMatchObject([{ objekt_id: 'loewen', art: 'ungefaehr' }]);
    expect(anschriftBelegt({ strasse: 'Lowenwiesen', hausnummer: '7', plz: '12345' }, [{ ...bestand[0], anschriftNr: 1 }]).belegt)
      .toEqual([]);
  });
});

describe('Das Haus wird trotz Lesefehlern wiedererkannt', () => {
  const BRAKONI: Hauskandidat = { id: 'h1', strasse: 'Brakonistraße', hausnummer: '5', plz: '12345', ort: 'Stuttgart' };
  const LINDEN14: Hauskandidat = { id: 'h2', strasse: 'Lindenstraße', hausnummer: '14', plz: '40213', ort: 'Düsseldorf' };
  const LINDEN41: Hauskandidat = { id: 'h3', strasse: 'Lindenstraße', hausnummer: '41', plz: '40213', ort: 'Düsseldorf' };

  it('schlaegt das Haus vor und nennt den Grund', () => {
    const v = vertrag({ strasse: 'Barkomistrasse', hausnummer: '5', plz: '12345' }, [BRAKONI, LINDEN14]);
    expect(v).toMatchObject({ objekt_id: 'h1', ungefaehr: true });
    expect(v!.satz).toBe('Straße bis auf zwei Buchstaben gleich. Hausnummer und Postleitzahl stimmen überein.');
  });
  it('verlangt die Hausnummer genau; eine abweichende Postleitzahl nennt der Satz (ADR 0228)', () => {
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '41', plz: '40213' }, [LINDEN14])).toBeNull();
    // Bis zum 2026-09-30 kein Vorschlag. Seit ADR 0228, Festlegung 3:
    // Postleitzahl und Ort bestaetigen nur, eine Abweichung wird genannt --
    // in `plz_abweichend` und im Satz. `ungefaehr` meint nur die Strasse (ADR 0213,
    // Befund 4 der Durchsicht) und ist bei gleicher Strasse falsch.
    const v = vertrag({ strasse: 'Brakonistraße', hausnummer: '5', plz: '12346' }, [BRAKONI]);
    expect(v).toMatchObject({ objekt_id: 'h1', ungefaehr: false, plz_abweichend: { gelesen: '12346', bestand: '12345' } });
    expect(v!.satz).toBe('Straße und Hausnummer stimmen überein, ein Ort war nicht gelesen. '
      + 'Der Vertrag nennt die Postleitzahl „12346“, am Objekt steht „12345“.');
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '14 A', plz: '40213' }, [LINDEN14])).toBeNull();
  });
  it('gleicht Leerzeichen und Grossschreibung der Hausnummer an', () => {
    const mitA = { ...LINDEN14, id: 'h4', hausnummer: '14a' };
    expect(vertrag({ strasse: 'Lindenstr.', hausnummer: '14 A', plz: '40213' }, [mitA]))
      .toMatchObject({ objekt_id: 'h4', ungefaehr: false });
  });
  it('schlaegt nichts vor, wenn zwei Haeuser passen (ADR 0147)', () => {
    const vorder = { ...LINDEN14, id: 'v' };
    const hinter = { ...LINDEN14, id: 'h' };
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '14', plz: '40213' }, [vorder, hinter])).toBeNull();
  });
  it('nimmt bei zwei Treffern den buchstabengleichen', () => {
    const genau = { ...LINDEN14, id: 'genau', strasse: 'Lindenstraße' };
    const fast = { ...LINDEN14, id: 'fast', strasse: 'Lindnstraße' };
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '14', plz: '40213' }, [genau, fast]))
      .toMatchObject({ objekt_id: 'genau', ungefaehr: false });
  });
  it('nimmt ohne Postleitzahl den Ort, mit derselben Staffel wie die Strasse', () => {
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '14', plz: null, ort: 'Düsseldorf' }, [LINDEN14]))
      .toMatchObject({ objekt_id: 'h2', ungefaehr: false });
    const v = vertrag({ strasse: 'Barkomistrasse', hausnummer: '5', plz: '', ort: 'Stuttgrat' }, [BRAKONI]);
    expect(v).toMatchObject({ objekt_id: 'h1', ungefaehr: true, ort: { fehler: 1 } });
    expect(v!.satz).toBe('Straße bis auf zwei Buchstaben gleich. Hausnummer stimmt überein, der Ort ist '
      + 'bis auf einen Buchstaben gleich, eine Postleitzahl war nicht gelesen.');
    // Neun Buchstaben, drei Fehler: zu weit fuer die Staffel. Bis zum
    // 2026-09-30 hiess das kein Vorschlag; seit ADR 0228, Festlegung 3, ist
    // der Ort nur abweichend, und Strasse und Hausnummer entscheiden.
    expect(vertrag({ strasse: 'Brakonistraße', hausnummer: '5', plz: null, ort: 'Stuttgrrt' }, [BRAKONI])).not.toBeNull();
    expect(vertrag({ strasse: 'Brakonistraße', hausnummer: '5', plz: null, ort: 'Sutgtrrat' }, [BRAKONI]))
      .toMatchObject({ objekt_id: 'h1', ungefaehr: false, ort_abweichend: { gelesen: 'Sutgtrrat', bestand: 'Stuttgart' } });
    // Kurze Orte streng: Kiel ist nicht Köln.
    expect(vergleicheOrte('Kiel', 'Köln').gleich).toBe(false);
    expect(vergleicheOrte('Bad Homburg', 'Bad-Homburg').buchstabengleich).toBe(true);
  });
  it('schlaegt ohne Hausnummer nichts vor, ohne Postleitzahl und Ort schon (ADR 0228)', () => {
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: null, plz: '40213' }, [LINDEN14])).toBeNull();
    // Bis zum 2026-09-30 kein Vorschlag. Seit ADR 0228 entscheiden Strasse und
    // Hausnummer (Folge aus Festlegung 3, nicht von Lasse entschieden).
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '14', plz: '' }, [LINDEN14]))
      .toMatchObject({ objekt_id: 'h2', ungefaehr: false, satz: 'Straße und Hausnummer stimmen überein, Postleitzahl und Ort waren nicht gelesen.' });
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '14', plz: null, ort: null }, [LINDEN14]))
      .toMatchObject({ objekt_id: 'h2', ungefaehr: false });
    expect(vertrag({ strasse: 'Lindenstraße', hausnummer: '41', plz: '40213' }, [LINDEN14, LINDEN41]))
      .toMatchObject({ objekt_id: 'h3' });
  });
});


describe('Ein Ort mit Stadtteil laesst Strasse und Hausnummer entscheiden (ADR 0223)', () => {
  const HAUS: Hauskandidat = { id: 'h1', strasse: 'Grünleswiesenstr.', hausnummer: '21', plz: '70619', ort: 'Stuttgart' };
  const gelesen = { strasse: 'Grünleswiesenstrasse', hausnummer: '21', plz: null, ort: 'Stuttgart-Degerloch' };

  it('schlaegt das eine Haus vor, und der Stadtteil ist kein abweichender Ort (ADR 0390)', () => {
    // Bis zum 2026-09-29 lag der Ort zwoelf Fehler vom Ort am Haus entfernt,
    // und es gab keinen Vorschlag. `ungefaehr` ist seit Befund 4 der Durchsicht
    // (ADR 0228) falsch: die Strasse ist gleich, und die Oberflaeche sagt bei
    // `ungefaehr` "Die Straße ist nur fast gleich". Seit ADR 0390, Punkt 7,
    // ist dieselbe Stadt mit Stadtteil auch hier kein Hinweis mehr; bis zum
    // 2026-10-16 stand sie als `ort_abweichend` da.
    expect(vergleicheOrte('Stuttgart-Degerloch', 'Stuttgart').gleich).toBe(false);
    const v = vertrag(gelesen, [HAUS]);
    expect(v).toMatchObject({ objekt_id: 'h1', ungefaehr: false, ort_abweichend: null });
    expect(v!.satz).toBe('Straße und Hausnummer stimmen überein, eine Postleitzahl war nicht gelesen, '
      + 'der Ort ist dieselbe Stadt.');
  });

  it('nennt auch Lesefehler in der Strasse', () => {
    const v = vertrag({ ...gelesen, strasse: 'Grünleswiesnstrasse' }, [HAUS]);
    // ADR 0390, Punkt 7: der Stadtteil ist kein abweichender Ort mehr.
    expect(v!.satz).toBe('Straße bis auf einen Buchstaben gleich. Hausnummer stimmt überein, eine Postleitzahl '
      + 'war nicht gelesen, der Ort ist dieselbe Stadt.');
  });

  it('schlaegt nichts vor, wenn Strasse und Hausnummer bei zwei Haeusern passen', () => {
    const zweites = { ...HAUS, id: 'h2', plz: '73728', ort: 'Esslingen' };
    expect(vertrag(gelesen, [HAUS, zweites])).toBeNull();
  });

  it('nennt einen anderen Ort ohne Stadtteil ebenso; weichen Postleitzahl und Ort ab, kein Vorschlag (ADR 0228)', () => {
    expect(vertrag({ ...gelesen, plz: '70597' }, [HAUS])).toBeNull();
    // Bis zum 2026-09-30 kein Vorschlag: der Stadtteil war die einzige
    // Ausnahme. Seit ADR 0228, Festlegung 3, ist jeder abweichende Ort ohne
    // Postleitzahl nur abweichend.
    expect(vertrag({ ...gelesen, ort: 'Esslingen' }, [HAUS]))
      .toMatchObject({ objekt_id: 'h1', ungefaehr: false, ort_abweichend: { gelesen: 'Esslingen', bestand: 'Stuttgart' } });
  });

  it('nimmt den gewoehnlichen Weg, wenn der Ort ohnehin passt', () => {
    const mitStadtteil = { ...HAUS, ort: 'Stuttgart-Degerloch' };
    expect(vertrag(gelesen, [mitStadtteil])).toMatchObject({ ungefaehr: false, ort_abweichend: null });
  });
});

// --- Die eine Regel: passt, unklar, fremd (ADR 0228) ------------------------------

const MUSTER: Hauskandidat = { id: 'muster', strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' };

describe('Strasse und Hausnummer entscheiden (ADR 0228)', () => {
  it('liest Str., Strasse, Straße und den Strich als dieselbe Strasse', () => {
    for (const strasse of ['Musterstr. ', 'Musterstraße', 'Muster-Straße', 'Musterstrasse', 'MUSTERSTR']) {
      const v = vergleicheAnschrift({ strasse, hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, MUSTER);
      expect(v, strasse).toMatchObject({ stufe: 'passt', ungefaehr: false });
    }
  });

  it('erkennt eine Strasse mit Lesefehlern als ungefaehr, mit Satz', () => {
    const v = vergleicheAnschrift(
      { strasse: 'Brakonistraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' },
      { strasse: 'Barkomistraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' },
    );
    expect(v).toMatchObject({ stufe: 'passt', ungefaehr: true, strasse: { fehler: 2 } });
    expect(v.satz).toBe('Straße bis auf zwei Buchstaben gleich. Hausnummer und Postleitzahl stimmen überein.');
  });

  it('haelt 14, 14a und 41 auseinander: unklar, nie passt', () => {
    const haus = { ...MUSTER, hausnummer: '14' };
    for (const nummer of ['14a', '41', '14-16', '']) {
      expect(vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: nummer, plz: '76131' }, haus).stufe, nummer)
        .toBe('unklar');
    }
  });

  it('liest "14 a" als 14a und jeden Strich als Bindestrich', () => {
    expect(hausnummerform('14 a')).toBe('14a');
    expect(hausnummerform('14 – 16')).toBe('14-16');
    expect(vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: '14 a', plz: null }, { ...MUSTER, hausnummer: '14a' }).stufe)
      .toBe('passt');
  });
});

describe('Postleitzahl und Ort bestaetigen nur (ADR 0228, Festlegung 3)', () => {
  it('bestaetigt, wenn beide passen', () => {
    const v = vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, MUSTER);
    expect(v.plz_ort).toMatchObject({ stufe: 'bestaetigt', plz: 'passt', ort: 'passt' });
  });

  it('passt ungefaehr, wenn die Postleitzahl abweicht und der Ort gleich ist, und sagt es', () => {
    const v = vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: '12', plz: '76113', ort: 'Musterstadt' }, MUSTER);
    expect(v).toMatchObject({ stufe: 'passt', ungefaehr: true, plz_ort: { stufe: 'abweichend', plz: 'abweichend', ort: 'passt' } });
    expect(v.satz).toBe('Straße, Hausnummer und Ort stimmen überein. '
      + 'Das Dokument nennt die Postleitzahl „76113“, am Objekt steht „76131“.');
  });

  it('ist ein anderer Ort, wenn beide abweichen: unklar, und kein Objekt', () => {
    const gelesen = { strasse: 'Musterstraße', hausnummer: '12', plz: '99999', ort: 'Anderswo' };
    expect(vergleicheAnschrift(gelesen, MUSTER)).toMatchObject({ stufe: 'unklar', plz_ort: { stufe: 'anderer_ort' } });
    expect(findeHaus(gelesen, [MUSTER])).toBeNull();
  });

  it('laesst Strasse und Hausnummer entscheiden, wenn keines gelesen ist', () => {
    const v = vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: '12', plz: null, ort: null }, MUSTER);
    expect(v).toMatchObject({ stufe: 'passt', ungefaehr: false, plz_ort: { stufe: 'nicht_gelesen' } });
  });

  it('fuehrt den Ort mit Stadtteil als nicht abweichend, nicht als bestaetigt (ADR 0390, Punkt 7)', () => {
    // Bis zum 2026-10-16 war er nach ADR 0223 ein Fall von „abweichend“.
    const v = vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: '12', plz: null, ort: 'Musterstadt-Nord' }, MUSTER);
    expect(v).toMatchObject({ stufe: 'passt', ungefaehr: true, plz_ort: { stufe: 'nicht_gelesen', ort: 'fehlt', stadtteil: true } });
    expect(vergleicheOrte('Musterstadt-Nord', 'Musterstadt').gleich).toBe(false);
  });

  it('vergleicht nur, was beide Seiten tragen', () => {
    const ohneAmObjekt = { ...MUSTER, plz: '', ort: '' };
    const v = vergleicheAnschrift({ strasse: 'Musterstraße', hausnummer: '12', plz: '99999', ort: 'Anderswo' }, ohneAmObjekt);
    expect(v).toMatchObject({ stufe: 'passt', plz_ort: { stufe: 'nicht_gelesen' } });
    expect(v.satz).toBe('Straße und Hausnummer stimmen überein, am Objekt ist keine Postleitzahl eingetragen, '
      + 'am Objekt ist kein Ort eingetragen.');
  });
});

describe('Welches Objekt eine Anschrift meint (findeHaus)', () => {
  it('laesst bei zwei gleichnamigen Objekten die Postleitzahl entscheiden', () => {
    const hier = { ...MUSTER, id: 'hier' };
    const dort = { ...MUSTER, id: 'dort', plz: '70619', ort: 'Anderstadt' };
    expect(findeHaus({ strasse: 'Musterstr.', hausnummer: '12', plz: '70619', ort: null }, [hier, dort]))
      .toMatchObject({ objekt_id: 'dort', ungefaehr: false, plz_abweichend: null });
    // Ohne Postleitzahl und Ort ist es nicht zu sagen.
    expect(findeHaus({ strasse: 'Musterstr.', hausnummer: '12', plz: null, ort: null }, [hier, dort])).toBeNull();
  });

  it('schlaegt bei Vorderhaus und Hinterhaus an einer Anschrift nichts vor (ADR 0147)', () => {
    const vorder = { ...MUSTER, id: 'vorder' };
    const hinter = { ...MUSTER, id: 'hinter' };
    expect(findeHaus({ strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, [vorder, hinter])).toBeNull();
  });

  it('nimmt je Objekt die beste von mehreren Lesungen', () => {
    const lesungen = [
      { strasse: 'Parkallee', hausnummer: '12', plz: null, ort: null },
      { strasse: 'Musterstr.', hausnummer: '12', plz: '76131', ort: 'Musterstadt' },
    ];
    expect(findeHaus(lesungen, [MUSTER])).toMatchObject({ objekt_id: 'muster', plz_ort: { stufe: 'bestaetigt' } });
  });
});

// --- Postleitzahl und Ort trennen nur gleichnamige Haeuser (Befund 1 der Durchsicht) ---
//
// Im freien Text einer Rechnung stehen mehrere Anschriften: der Empfaengerblock
// mit der Postleitzahl, der Absender, die Objektzeile ("Kehrort: ...") oft ohne.
// "Bestaetigt" hiess dort nur, dass hinter irgendeiner eine passende
// Postleitzahl steht, und stach das Objekt der Objektzeile aus.

describe('Postleitzahl und Ort trennen nur Haeuser mit gleicher Strasse und Hausnummer (Festlegung 3)', () => {
  const WOHNHAUS = { id: 'wohnhaus', strasse: 'Gartenweg', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };
  const MARKT = { id: 'markt', strasse: 'Am Markt', hausnummer: '3', plz: '70000', ort: 'Musterstadt' };
  const empfaenger = { strasse: 'Gartenweg', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };

  it('gibt keinen Vorschlag, wenn ein Haus samt Postleitzahl und eines ohne dasteht', () => {
    // Der Vermieter wohnt im Wohnhaus (Empfaengerblock), gemeint ist der Markt.
    const objektzeile = { strasse: 'Am Markt', hausnummer: '3', plz: null, ort: null };
    expect(findeHaus([empfaenger, objektzeile], [WOHNHAUS, MARKT])).toBeNull();
  });

  it('gibt auch keinen, wenn beide Postleitzahl und Ort tragen', () => {
    const objektzeile = { strasse: 'Am Markt', hausnummer: '3', plz: '70000', ort: 'Musterstadt' };
    expect(findeHaus([empfaenger, objektzeile], [WOHNHAUS, MARKT])).toBeNull();
  });

  it('laesst die genaue Objektzeile den bestaetigten Lesefehler eines anderen Hauses stechen', () => {
    // Der Lieferant im Briefkopf: "Burgstraße 5" mit Postleitzahl, neben dem Objekt "Bergstraße 5".
    const BERG = { id: 'berg', strasse: 'Bergstraße', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };
    const lieferant = { strasse: 'Burgstraße', hausnummer: '5', plz: '70000', ort: 'Musterstadt' };
    const objektzeile = { strasse: 'Am Markt', hausnummer: '3', plz: null, ort: null };
    expect(findeHaus([lieferant, objektzeile], [BERG, MARKT])).toMatchObject({ objekt_id: 'markt', ungefaehr: false });
    // Ohne die Objektzeile bleibt der Lesefehler ein Vorschlag, als ungefaehr.
    expect(findeHaus([lieferant], [BERG, MARKT])).toMatchObject({ objekt_id: 'berg', ungefaehr: true });
  });

  it('trennt weiter zwei gleichnamige Haeuser in zwei Orten', () => {
    const hier = { ...WOHNHAUS, id: 'hier' };
    const dort = { ...WOHNHAUS, id: 'dort', plz: '99999', ort: 'Fernstadt' };
    expect(findeHaus({ ...empfaenger, plz: '99999', ort: null }, [hier, dort])).toMatchObject({ objekt_id: 'dort' });
    // Auch die Postleitzahl irgendwo im Text darf entscheiden, aber nur zwischen ihnen.
    expect(findeHaus({ ...empfaenger, plz: null, ort: null }, [hier, dort], { plzImText: (plz) => plz === '99999' }))
      .toMatchObject({ objekt_id: 'dort' });
  });

  it('laesst die Postleitzahl im Text nicht zwischen verschiedenen Strassen entscheiden', () => {
    // Der Empfaenger wohnt im Wohnhaus und steht mit der Postleitzahl des Ortes im Text; das Objekt liegt in einem anderen Ort.
    const FERN = { id: 'fern', strasse: 'Am Markt', hausnummer: '3', plz: '99999', ort: 'Fernstadt' };
    const lesungen = [
      { strasse: 'Gartenweg', hausnummer: '5', plz: null, ort: null },
      { strasse: 'Am Markt', hausnummer: '3', plz: null, ort: null },
    ];
    expect(findeHaus(lesungen, [WOHNHAUS, FERN], { plzImText: (plz) => plz === '70000' })).toBeNull();
  });

  it('vergleicht je zwei Treffer und nicht nur mit dem ersten: die Reihenfolge der Haeuser entscheidet nichts', () => {
    // Drei Namen, jeweils zwei Lesefehler auseinander: eins und zwei passen, zwei und drei
    // passen, eins und drei nicht. Es sind nicht dieselben Strassen.
    const haus = (id: string, strasse: string, plz: string) => ({ id, strasse, hausnummer: '5', plz, ort: 'Musterstadt' });
    const eins = haus('eins', 'Abcdefghistraße', '11111');
    const zwei = haus('zwei', 'Abcdefgxxstraße', '22222');
    const drei = haus('drei', 'Abcdexxxxstraße', '33333');
    const lesung = { strasse: 'Abcdefgxxstraße', hausnummer: '5', plz: '33333', ort: null };
    expect(findeHaus(lesung, [eins, zwei, drei])).toBeNull();
    expect(findeHaus(lesung, [zwei, eins, drei])).toBeNull();
    expect(findeHaus(lesung, [drei, zwei, eins])).toBeNull();
  });
});

describe('`ungefaehr` an der Oberflaeche meint nur die Strasse (Befund 4 der Durchsicht)', () => {
  const HAUS = { id: 'h1', strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' };

  it('bleibt bei gleicher Strasse falsch, auch wenn Postleitzahl oder Ort abweichen', () => {
    // Die Oberflaeche sagt bei `ungefaehr` "Die Straße ist nur fast gleich".
    const plz = findeHaus({ strasse: 'Musterstr.', hausnummer: '12', plz: '76113', ort: 'Musterstadt' }, [HAUS]);
    expect(plz).toMatchObject({ objekt_id: 'h1', ungefaehr: false, plz_abweichend: { gelesen: '76113', bestand: '76131' } });
    // Ein anderer Ort; der Stadtteil derselben Stadt ist seit ADR 0390 keiner.
    const ort = findeHaus({ strasse: 'Musterstr.', hausnummer: '12', plz: null, ort: 'Musterdorf' }, [HAUS]);
    expect(ort).toMatchObject({ objekt_id: 'h1', ungefaehr: false, ort_abweichend: { gelesen: 'Musterdorf', bestand: 'Musterstadt' } });
    // Ein Ort, der ohne Postleitzahl nur bis auf Lesefehler bestaetigt: das steht im Satz.
    const staffel = findeHaus({ strasse: 'Musterstr.', hausnummer: '12', plz: null, ort: 'Musterstdat' }, [HAUS]);
    expect(staffel).toMatchObject({ objekt_id: 'h1', ungefaehr: false, ort_abweichend: null });
    expect(staffel!.satz).toContain('Ort ist bis auf');
  });

  it('ist wahr, wenn die Strasse nur bis auf Lesefehler gleich ist', () => {
    expect(findeHaus({ strasse: 'Musterstrsse', hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, [HAUS]))
      .toMatchObject({ objekt_id: 'h1', ungefaehr: true });
  });

  it('laesst innen die Rangfolge bei der weiteren Bedeutung: die Anschrift ist ungefaehr, das Haus nicht', () => {
    const gelesen = { strasse: 'Musterstr.', hausnummer: '12', plz: '76113', ort: 'Musterstadt' };
    expect(vergleicheAnschrift(gelesen, HAUS).ungefaehr).toBe(true);
    expect(findeHaus(gelesen, [HAUS])!.ungefaehr).toBe(false);
  });
});

// --- Gehoert zu keinem Objekt: die Faelle aus der Durchsicht von Einreichung 5 -----
//
// Befund 1 vom 2026-09-30, anonymisiert: eine um ein Zeichen abweichende
// Anschrift haette eine Mieterhoehung, die die heutige Miete bestimmt, still
// ins Archiv gelegt. Keiner dieser Faelle ist fremd; sie werden eine Aufgabe.

describe('Fremd ist eine Anschrift nur bei klar anderer Strasse (ADR 0228, Festlegung 2)', () => {
  const LINDEN = { strasse: 'Lindenstraße', hausnummer: '21', plz: '70000', ort: 'Musterstadt' };
  const fremd = (strasse: string, hausnummer: string, bestand = LINDEN) =>
    vergleicheAnschrift({ strasse, hausnummer, plz: '70000', ort: 'Musterstadt' }, bestand).stufe === 'fremd';

  it('macht eine andere Hausnummer nicht fremd: um eins versetzt, mit Buchstaben, als Bereich', () => {
    for (const nummer of ['22', '12', '21a', '21-23', '27']) expect(fremd('Lindenstraße', nummer), nummer).toBe(false);
  });

  it('macht die Absenderanschrift eines anderen Objekts derselben Strasse nicht fremd', () => {
    expect(fremd('Lindenstraße', '3')).toBe(false);
  });

  it('macht Lesefehler in einer Strasse ohne bekannte Endung nicht fremd', () => {
    const wiesen = { ...LINDEN, strasse: 'Grünleswiesen' };
    expect(fremd('Grünlesweisen', '21', wiesen)).toBe(false);
    expect(fremd('Grunleswiesen', '21', wiesen)).toBe(false);
    expect(vergleicheAnschrift({ strasse: 'Grünlesweisen', hausnummer: '21' }, wiesen).stufe).toBe('unklar');
  });

  it('laesst die Endung nicht zaehlen: Lindenweg neben Lindenstraße', () => {
    expect(fremd('Lindenweg', '21')).toBe(false);
  });

  it('macht Brühi neben Brühl und Oststraße neben Weststraße nicht fremd', () => {
    expect(fremd('Brühi', '4', { ...LINDEN, strasse: 'Brühl', hausnummer: '4' })).toBe(false);
    // "ost" und "west" liegen zwei Lesefehler auseinander; die doppelte
    // Staffel ist deshalb mindestens zwei (ADR 0228, gesetzt, nicht entschieden).
    expect(abstand('ost', 'west')).toBe(2);
    expect(fremd('Oststraße', '5', { ...LINDEN, strasse: 'Weststraße', hausnummer: '5' })).toBe(false);
  });

  it('nennt eine klar andere Strasse fremd', () => {
    expect(fremd('Bahnhofstraße', '21')).toBe(true);
    expect(fremd('Parkallee', '3')).toBe(true);
    expect(fremd('Postfach', '21')).toBe(true);
    // Neben "An der Kirche" ist "Kirchstraße" eine andere Strasse.
    expect(fremd('Kirchstraße', '3', { ...LINDEN, strasse: 'An der Kirche', hausnummer: '3' })).toBe(true);
  });

  // Befund 3 der Durchsicht: ein verlesenes Zeichen oder ein Zusatz machte eine
  // Anschrift fremd, obwohl ein Haus gemeint war -- und ein falsches "fremd" legt
  // ein Schreiben still ab. Im Zweifel nicht fremd.
  it('macht eine Ziffer statt eines Buchstabens nicht fremd', () => {
    expect(fremd('L1ndenstraße', '21')).toBe(false);
    expect(fremd('5chulstraße', '21', { ...LINDEN, strasse: 'Schulstraße' })).toBe(false);
    expect(fremd('R0senweg', '21', { ...LINDEN, strasse: 'Rosenweg' })).toBe(false);
  });

  it('macht Zusaetze im Strassenfeld nicht fremd, gelesen wie am Objekt', () => {
    for (const strasse of ['Lindenstraße Hinterhaus', 'Lindenstraße (Hinterhof)', 'Lindenstraße, Musterstadt']) {
      expect(fremd(strasse, '21'), strasse).toBe(false);
    }
    for (const strasse of ['Lindenstraße (Vorderhaus)', 'Lindenstraße Hinterhaus', 'Lindenstraße/Gartenweg']) {
      expect(fremd('Lindenstraße', '21', { ...LINDEN, strasse }), strasse).toBe(false);
    }
    // Ein Eckhaus: eine dritte Strasse bleibt fremd. (Die zweite der beiden Strassen
    // ist es auch noch; offen, ADR 0228.)
    expect(fremd('Bahnhofstraße', '21', { ...LINDEN, strasse: 'Lindenstraße/Gartenweg' })).toBe(true);
  });

  it('liest die Hausnummer vor oder hinter der Strasse im Feld', () => {
    const feld = (strasse: string, bestand = LINDEN) =>
      vergleicheAnschrift({ strasse, hausnummer: null }, bestand).stufe === 'fremd';
    expect(feld('14 Lindenstraße')).toBe(false);
    expect(feld('Musterstraße 12', { ...LINDEN, strasse: 'Musterstraße', hausnummer: '12' })).toBe(false);
    expect(feld('12 Musterstraße', { ...LINDEN, strasse: 'Musterstraße', hausnummer: '12' })).toBe(false);
    expect(feld('14 Bahnhofstraße')).toBe(true);
  });

  it('haelt Bruchstuecke ohne Namensteil fuer unlesbar: dann ist nichts fremd', () => {
    for (const strasse of ['Str.', 'Straße', 'Weg', '14', '1.', 'L', 'Li']) {
      expect(fremd(strasse, '21'), strasse).toBe(false);
      expect(gehoertZuKeinemHaus({ strasse, hausnummer: '21' }, [LINDEN]), strasse).toBe(false);
    }
    // Ebenso am Objekt: ein Bruchstueck als Strasse macht nichts fremd.
    expect(fremd('Bahnhofstraße', '21', { ...LINDEN, strasse: 'Str.' })).toBe(false);
  });
});

describe('Gehoert zu keinem Objekt (gehoertZuKeinemHaus)', () => {
  const LINDEN = { strasse: 'Lindenstraße', hausnummer: '21', plz: '70000', ort: 'Musterstadt' };
  const BAHNHOF = { strasse: 'Bahnhofstraße', hausnummer: '21', plz: '70000', ort: 'Musterstadt' };

  it('ist wahr, wenn jedes Objekt fremd ist', () => {
    expect(gehoertZuKeinemHaus(BAHNHOF, [LINDEN, { ...LINDEN, strasse: 'Am Markt', hausnummer: '1' }])).toBe(true);
  });

  it('ist falsch, sobald ein Objekt nicht fremd ist', () => {
    expect(gehoertZuKeinemHaus({ ...BAHNHOF, strasse: 'Lindenstr.', hausnummer: '12' }, [LINDEN])).toBe(false);
    expect(gehoertZuKeinemHaus(BAHNHOF, [LINDEN, { ...LINDEN, strasse: 'Bahnhofstr.', hausnummer: '7' }])).toBe(false);
  });

  it('ist nie wahr ohne lesbare Strasse, ohne Objekte, oder wenn ein Objekt keine Strasse traegt', () => {
    expect(gehoertZuKeinemHaus({ strasse: null, hausnummer: '21' }, [LINDEN])).toBe(false);
    expect(gehoertZuKeinemHaus({ strasse: '  ', hausnummer: '21' }, [LINDEN])).toBe(false);
    expect(gehoertZuKeinemHaus(BAHNHOF, [])).toBe(false);
    expect(gehoertZuKeinemHaus(BAHNHOF, [LINDEN, { strasse: '', hausnummer: '', plz: '', ort: '' }])).toBe(false);
  });

  it('bleibt bei einem Objekt mit der Nummer im Strassenfeld oder ohne Nummer beim Nicht-Fremd', () => {
    expect(gehoertZuKeinemHaus(LINDEN, [{ ...LINDEN, strasse: 'Lindenstraße 21', hausnummer: '' }])).toBe(false);
    expect(gehoertZuKeinemHaus(LINDEN, [{ ...LINDEN, hausnummer: '' }])).toBe(false);
  });
});

// --- Die Warnung beim Anlegen -----------------------------------------------------

describe('Die Warnung beim Anlegen erkennt dieselbe Anschrift auch anders geschrieben', () => {
  const bestand = [
    { id: 'muster', bezeichnung: 'Musterstraße 12', strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' },
    { id: 'brakoni', bezeichnung: 'Hinterhaus', strasse: 'Brakonistraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' },
  ];

  it('nennt Musterstrasse neben Musterstraße gleich', () => {
    expect(aehnlicheAnschriften({ strasse: 'Musterstrasse', hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, bestand))
      .toEqual([{ objekt_id: 'muster', name: 'Musterstraße 12', art: 'gleich', satz: 'Straße, Hausnummer und Postleitzahl stimmen überein.' }]);
  });

  it('nennt Barkomistraße neben Brakonistraße ungefaehr', () => {
    expect(aehnlicheAnschriften({ strasse: 'Barkomistraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, bestand))
      .toMatchObject([{ objekt_id: 'brakoni', name: 'Hinterhaus', art: 'ungefaehr' }]);
  });

  it('warnt nicht bei einem anderen Ort', () => {
    expect(aehnlicheAnschriften({ strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Anderstadt' }, bestand)).toEqual([]);
  });

  it('findet das Objekt, das gerade bearbeitet wird, nie selbst', () => {
    expect(aehnlicheAnschriften({ strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' }, bestand, 'muster'))
      .toEqual([]);
  });

  it('laesst die Sperre beim buchstabengleichen Schluessel (bis das Formular hier fragt)', () => {
    const neu = { strasse: 'Musterstrasse', hausnummer: '12', plz: '76131' };
    expect(anschriftBelegt(neu, [{ ...bestand[0], anschriftNr: 1 }]).belegt).toEqual([]);
  });
});

// --- Die Route der Warnung begrenzt die Laenge je Feld (Befund 6 der Durchsicht) -------
//
// Ohne Datenbank: die Pruefung des Rumpfes ist rein, und die Serverfunktion
// prueft ihn, bevor sie den Client anruft. Mit einem Attrappen-Client sieht man
// dazu, dass sie den Bestand des angemeldeten Nutzers fragt und sonst nichts.

describe('Die Route der Warnung begrenzt die Laenge je Feld', () => {
  const grenzen = ANSCHRIFT_HOECHSTLAENGE;
  const laenge = (n: number) => 'a'.repeat(n);

  it('erlaubt Strasse und Ort 200 Zeichen, die Hausnummer 20 und die Postleitzahl 10', () => {
    expect(grenzen).toEqual({ strasse: 200, hausnummer: 20, plz: 10, ort: 200 });
    expect(pruefeAnschriftsfrage({ strasse: laenge(200), hausnummer: laenge(20), plz: laenge(10), ort: laenge(200) })).toBeNull();
    expect(pruefeAnschriftsfrage({})).toBeNull();
    expect(pruefeAnschriftsfrage({ strasse: null, hausnummer: null, plz: null, ort: null, objekt_id: null })).toBeNull();
  });

  it('antwortet auf ein Zeichen zu viel wie auf einen ungueltigen Rumpf, mit dem Feld', () => {
    for (const feld of ['strasse', 'hausnummer', 'plz', 'ort'] as const) {
      const antwort = pruefeAnschriftsfrage({ [feld]: laenge(grenzen[feld] + 1) });
      expect(antwort, feld).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld });
    }
  });

  it('antwortet auf etwas, das kein Text ist, ebenso', () => {
    const rumpf = { strasse: 12 } as unknown as Parameters<typeof pruefeAnschriftsfrage>[0];
    expect(pruefeAnschriftsfrage(rumpf)).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
    const objekt = { objekt_id: 7 } as unknown as Parameters<typeof pruefeAnschriftsfrage>[0];
    expect(pruefeAnschriftsfrage(objekt)).toMatchObject({ ok: false, code: 'rumpf_ungueltig' });
  });

  /** Ein Client, der aufschreibt, was gefragt wird. */
  function attrappe(zeilen: Record<string, unknown>[]) {
    const aufrufe: unknown[][] = [];
    const client = {
      from: (tabelle: string) => {
        aufrufe.push(['from', tabelle]);
        return {
          select: () => ({
            eq: async (spalte: string, wert: unknown) => {
              aufrufe.push(['eq', spalte, wert]);
              return { data: zeilen, error: null };
            },
          }),
        };
      },
    };
    return { angemeldet: { client, benutzerId: 'nutzer-1', email: 'nutzer@example.test' } as unknown as Angemeldet, aufrufe };
  }

  it('fragt bei einem zu langen Feld den Bestand gar nicht erst', async () => {
    const { angemeldet, aufrufe } = attrappe([]);
    const antwort = await aehnlicheAnschriftenImBestand(angemeldet, { strasse: laenge(4_000_000), hausnummer: '1' });
    expect(antwort).toMatchObject({ ok: false, code: 'rumpf_ungueltig', feld: 'strasse' });
    expect(aufrufe).toEqual([]);
  });

  it('nennt die aehnlichen Objekte des angemeldeten Nutzers und nie das bearbeitete', async () => {
    const zeilen = [
      { id: 'o1', bezeichnung: 'Musterstraße 12', strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' },
      { id: 'o2', bezeichnung: 'Am Markt 3', strasse: 'Am Markt', hausnummer: '3', plz: '76131', ort: 'Musterstadt' },
    ];
    const frage = { strasse: 'Musterstrasse', hausnummer: '12', plz: '76131', ort: 'Musterstadt' };
    const { angemeldet, aufrufe } = attrappe(zeilen);
    expect(await aehnlicheAnschriftenImBestand(angemeldet, frage)).toMatchObject({
      ok: true, anschriften: [{ objekt_id: 'o1', name: 'Musterstraße 12', art: 'gleich' }],
    });
    // Gefragt wird nur der eigene Bestand.
    expect(aufrufe).toEqual([['from', 'objekt'], ['eq', 'benutzer_id', 'nutzer-1']]);
    expect(await aehnlicheAnschriftenImBestand(attrappe(zeilen).angemeldet, { ...frage, objekt_id: 'o1' }))
      .toEqual({ ok: true, anschriften: [] });
  });
});

describe('Lesefehler und Zerlegung stehen jeweils an einer Stelle', () => {
  it('zaehlt mit lib/lesefehler.ts, und die Staffel ist dieselbe', () => {
    expect(erlaubteFehler(7)).toBe(2);
    expect(vergleicheStrassen('Barkomistrasse', 'Brakonistraße').fehler).toBe(abstand('barkomi', 'brakoni'));
    expect(zerlegeStrasse('Musterstr.')).toMatchObject({ name: 'muster', endung: 'strasse' });
  });
});

// --- Warum kein Objekt vorgeschlagen ist, Issue #86 Punkt 2 -------------------

describe('Die Suche sagt, zwischen welchen Objekten sie nicht entscheidet (sucheHaus)', () => {
  const vorder = { ...MUSTER, id: 'vorder' };
  const hinter = { ...MUSTER, id: 'hinter' };
  const gelesen = { strasse: 'Musterstraße', hausnummer: '12', plz: '76131', ort: 'Musterstadt' };

  it('nennt beide Objekte an derselben Anschrift und schlaegt weiter keines vor', () => {
    const suche = sucheHaus(gelesen, [vorder, hinter]);
    expect(suche.haus).toBeNull();
    expect(suche.mehrere).toEqual(['vorder', 'hinter']);
    // Dieselbe Regel: findeHaus sagt weiterhin nichts.
    expect(findeHaus(gelesen, [vorder, hinter])).toBeNull();
  });

  it('nennt keine, wenn eines vorgeschlagen ist oder keines passt', () => {
    expect(sucheHaus(gelesen, [vorder]).mehrere).toEqual([]);
    expect(sucheHaus({ ...gelesen, strasse: 'Parkallee' }, [vorder, hinter])).toMatchObject({ haus: null, mehrere: [] });
  });

  it('nennt nur, was nach Postleitzahl und Ort uebrig bleibt', () => {
    const fern = { ...MUSTER, id: 'fern', plz: '99999', ort: 'Fernstadt' };
    // Die Postleitzahl bestaetigt vorder und hinter, fern scheidet aus.
    expect(sucheHaus(gelesen, [vorder, hinter, fern]).mehrere).toEqual(['vorder', 'hinter']);
    // Ohne Postleitzahl und Ort bleiben alle drei.
    expect(sucheHaus({ ...gelesen, plz: null, ort: null }, [vorder, hinter, fern]).mehrere)
      .toEqual(['vorder', 'hinter', 'fern']);
  });

  it('nennt nur die genau passenden, wenn ein weiteres nur fast passt', () => {
    const fast = { ...MUSTER, id: 'fast', strasse: 'Mustrstraße' };
    expect(sucheHaus(gelesen, [vorder, hinter, fast]).mehrere).toEqual(['vorder', 'hinter']);
  });
});

// --- Die Antwort nach ADR 0294, Issue #729 -----------------------------------------
//
// Die Stufen aus ADR 0228 in sicher, nicht sicher und mehrere. Der Fall des
// Testlaufs vom 2026-10-05, erfunden nachgestellt: das Objekt traegt eine
// andere Postleitzahl und den Ort mit Stadtteil, die Abrechnung nennt die
// richtige Postleitzahl und den Ort ohne Stadtteil.

describe('Die Erkennung des Objekts antwortet sicher, nicht sicher oder mehrere (ADR 0294)', () => {
  const erkenne = (gelesen: GeleseneAnschrift, bestand: readonly Hauskandidat[]) =>
    sucheHaus(gelesen, bestand, { wer: 'Die Abrechnung' }).erkennung;
  const gelesen = { strasse: 'Musterstrasse', hausnummer: '12', plz: '76131', ort: 'Musterstadt' };

  it('Postleitzahl und Ort beide anders: nicht sicher, mit dem Objekt als Kandidat und beiden Werten', () => {
    const bestand = [{ ...MUSTER, plz: '76133', ort: 'Musterstadt-Nordviertel' }];
    const e = erkenne(gelesen, bestand);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'muster', kandidaten: [], berichtigen: true });
    expect(e.abweichungen).toEqual([
      { feld: 'plz', gelesen: '76131', bestand: '76133' },
      { feld: 'ort', gelesen: 'Musterstadt', bestand: 'Musterstadt-Nordviertel' },
    ]);
    expect(e.satz).toBe('Straße und Hausnummer stimmen überein, Postleitzahl und Ort nicht: Die Abrechnung nennt '
      + '„76131 Musterstadt“, das Objekt liegt in „76133 Musterstadt-Nordviertel“.');
    // Vorgeschlagen wird es weiter nicht: das Feld bleibt leer.
    expect(sucheHaus(gelesen, bestand).haus).toBeNull();
    expect(hausOhnePruefseite(e)).toEqual({ darf: false, satz: `Das Objekt ist nicht sicher erkannt. ${e.satz}` });
  });

  it('nur die Postleitzahl anders: sicher, mit der Abweichung, und ohne Pruefseite nicht', () => {
    const e = erkenne(gelesen, [{ ...MUSTER, plz: '76133' }]);
    expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'muster', berichtigen: true });
    expect(e.abweichungen).toEqual([{ feld: 'plz', gelesen: '76131', bestand: '76133' }]);
    expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
  });

  it('nur der Stadtteil anders: sicher ohne Abweichung, und ohne Pruefseite (ADR 0279, ADR 0390)', () => {
    // Bis zum 2026-10-16 stand der Stadtteil als Abweichung `ort` da, mit
    // Berichtigen; seit ADR 0390, Punkt 7, ist er nirgends ein Hinweis.
    const e = erkenne(gelesen, [{ ...MUSTER, ort: 'Musterstadt-Nordviertel' }]);
    expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'muster', berichtigen: false });
    expect(e.abweichungen).toEqual([]);
    expect(e.bestaetigt).not.toContain('ort');
    expect(hausOhnePruefseite(e)).toEqual({ darf: true, objekt_id: 'muster' });
  });

  it('die Strasse nur fast gleich: sicher, ohne Angebot zu berichtigen, und ohne Pruefseite nicht', () => {
    const e = erkenne({ ...gelesen, strasse: 'Mustrstraße' }, [MUSTER]);
    expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'muster', berichtigen: false });
    expect(e.abweichungen).toEqual([{ feld: 'strasse', gelesen: 'Mustrstraße', bestand: 'Musterstraße' }]);
    expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
  });

  it('alles gleich: sicher ohne Abweichung, auch ohne Pruefseite', () => {
    const e = erkenne(gelesen, [MUSTER]);
    expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'muster', abweichungen: [], berichtigen: false });
    expect(hausOhnePruefseite(e)).toEqual({ darf: true, objekt_id: 'muster' });
  });

  it('zwei Objekte an derselben Anschrift: mehrere, keines vorbelegt, und ohne Pruefseite nicht', () => {
    const e = erkenne(gelesen, [{ ...MUSTER, id: 'vorder' }, { ...MUSTER, id: 'hinter' }]);
    expect(e).toMatchObject({ antwort: 'mehrere', kandidat: null, kandidaten: ['vorder', 'hinter'], berichtigen: false });
    expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
  });

  it('eine fremde Strasse: nicht sicher ohne Kandidat, und neu anlegen darf', () => {
    const e = erkenne({ ...gelesen, strasse: 'Parkallee' }, [MUSTER]);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, abweichungen: [], berichtigen: false });
    expect(hausOhnePruefseite(e)).toEqual({ darf: true, objekt_id: null });
  });

  it('ohne Strasse oder ohne Objekt: nicht sicher ohne Kandidat, mit dem Grund', () => {
    expect(erkenne({ ...gelesen, strasse: null }, [MUSTER]))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: null, satz: 'Eine Straße war nicht gelesen.' });
    expect(erkenne({ ...gelesen, strasse: 'Str.' }, [MUSTER])).toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
    expect(erkenne(gelesen, [])).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, satz: 'Es ist noch kein Objekt angelegt.' });
  });

  it('eine andere Hausnummer derselben Strasse: nicht sicher, Kandidat, nichts zu berichtigen', () => {
    const e = erkenne({ ...gelesen, hausnummer: '14' }, [MUSTER]);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'muster', berichtigen: false });
    expect(e.abweichungen).toEqual([{ feld: 'hausnummer', gelesen: '14', bestand: '12' }]);
  });

  it('weder Strasse noch Hausnummer gleich: kein Kandidat, auch wenn die Strasse nicht fremd ist', () => {
    expect(erkenne({ ...gelesen, strasse: 'Musterweg', hausnummer: '3' }, [MUSTER]))
      .toMatchObject({ antwort: 'nicht_sicher', kandidat: null });
  });

  it('nimmt das naechste: gleiche Strasse und Hausnummer vor gleicher Strasse mit gleichem Ort', () => {
    const zwoelf = { ...MUSTER, id: 'zwoelf', plz: '76133', ort: 'Beispielstadt' };
    const vierzehn = { ...MUSTER, id: 'vierzehn', hausnummer: '14' };
    expect(erkenne(gelesen, [vierzehn, zwoelf])).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'zwoelf' });
  });

  /* Durchsicht: zwei gleich nahe sind eine Wahl. "Nicht sicher ohne
     Kandidat" hiesse, neu anlegen zu duerfen (ADR 0294: nie still neu). */
  it('zwei gleich nahe: mehrere mit beiden, und ohne Pruefseite nicht', () => {
    const berlin = { id: 'berlin', strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Berlin' };
    const hamburg = { id: 'hamburg', strasse: 'Musterstraße', hausnummer: '12', plz: '20095', ort: 'Hamburg' };
    const e = erkenne({ strasse: 'Musterstraße', hausnummer: '12', plz: '80331', ort: 'München' }, [berlin, hamburg]);
    expect(e).toMatchObject({ antwort: 'mehrere', kandidat: null, kandidaten: ['berlin', 'hamburg'], berichtigen: false });
    expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
    // Vorgeschlagen ist keines, und `mehrere` der alten Form bleibt leer: es passt keines.
    const suche = sucheHaus({ strasse: 'Musterstraße', hausnummer: '12', plz: '80331', ort: 'München' }, [berlin, hamburg]);
    expect(suche.haus).toBeNull();
    expect(suche.mehrere).toEqual([]);
  });

  /* Durchsicht: was im Strassenfeld mehr steht als die Strasse. Der freie
     Text fand es, die Felder muessen es auch. */
  const BERLIN = { id: 'b', strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Berlin' };
  const inBerlin = { plz: '10115', ort: 'Berlin' };

  it('findet die Hausnummer im Strassenfeld des Dokuments, mit leerem und mit gleichem Nummernfeld', () => {
    expect(erkenne({ strasse: 'Musterstraße 12', hausnummer: null, ...inBerlin }, [BERLIN]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'b', abweichungen: [] });
    expect(erkenne({ strasse: 'Musterstraße 12', hausnummer: '12', ...inBerlin }, [BERLIN]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'b', abweichungen: [] });
    expect(erkenne({ strasse: 'Musterstraße 12 a', hausnummer: null, ...inBerlin }, [{ ...BERLIN, hausnummer: '12a' }]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'b' });
    // Eine andere Nummer im Nummernfeld nimmt die aus dem Strassenfeld nicht.
    expect(erkenne({ strasse: 'Musterstraße 12', hausnummer: '14', ...inBerlin }, [BERLIN]).antwort).not.toBe('sicher');
  });

  it('findet die Hausnummer im Strassenfeld des Objekts, wenn dessen Nummernfeld leer ist', () => {
    expect(erkenne({ strasse: 'Musterstraße', hausnummer: '12', ...inBerlin }, [{ ...BERLIN, strasse: 'Musterstraße 12', hausnummer: '' }]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'b' });
  });

  it('liest an einem Zusatz im Strassenfeld vorbei: Klammer, Komma, Schraegstrich', () => {
    for (const strasse of ['Musterstraße (Vorderhaus)', 'Musterstraße, Berlin', 'Musterstraße/Beispielweg', 'Musterstraße 12, Berlin']) {
      expect(erkenne({ strasse, hausnummer: strasse.includes('12') ? null : '12', ...inBerlin }, [BERLIN]))
        .toMatchObject({ antwort: 'sicher', kandidat: 'b', abweichungen: [] });
    }
  });

  it('laesst einen Zusatz am Objekt stehen: er trennt zwei Objekte an derselben Anschrift (ADR 0147)', () => {
    const vorder = { ...BERLIN, id: 'vorder', strasse: 'Musterstraße (Vorderhaus)' };
    const hinter = { ...BERLIN, id: 'hinter', strasse: 'Musterstraße (Hinterhaus)' };
    expect(erkenne({ strasse: 'Musterstraße (Hinterhaus)', hausnummer: '12', ...inBerlin }, [vorder, hinter]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'hinter' });
    // Ohne Zusatz gelesen: beide gleich nah, keines vorbelegt.
    expect(erkenne({ strasse: 'Musterstraße', hausnummer: '12', ...inBerlin }, [vorder, hinter]))
      .toMatchObject({ antwort: 'mehrere', kandidaten: ['vorder', 'hinter'] });
  });

  it('spaltet keine Nummer ab, wo die Strasse selbst eine Zahl traegt oder zu kurz bleibt', () => {
    const juni = { id: 'juni', strasse: 'Straße des 17. Juni', hausnummer: '5', plz: '10115', ort: 'Berlin' };
    expect(erkenne({ strasse: 'Straße des 17. Juni 5', hausnummer: null, ...inBerlin }, [juni]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'juni' });
    const quadrat = { id: 'p7', strasse: 'P 7', hausnummer: '12', plz: '10115', ort: 'Berlin' };
    expect(erkenne({ strasse: 'P 7', hausnummer: '12', ...inBerlin }, [quadrat]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'p7' });
  });

  /* Lasse, 2026-10-06: der Zweck entscheidet ueber "Strasse gleich, andere
     Hausnummer" und ueber den zweiten Weg der Seite. */
  describe('nach dem Zweck: anlegen (Mietvertrag) oder zuordnen (Abrechnung, Rechnung)', () => {
    const vierzehn = { strasse: 'Musterstraße', hausnummer: '14', plz: '10115', ort: 'Berlin' };
    const zwoelf = { id: 'zwoelf', strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Berlin' };
    const mit = (zweck: 'anlegen' | 'zuordnen') => sucheHaus(vierzehn, [zwoelf], { wer: 'Das Dokument', zweck }).erkennung;

    it('anlegen: eine andere Hausnummer ist ein anderes Haus, kein Kandidat, neu anlegen', () => {
      const e = mit('anlegen');
      expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, sonst: 'neu_anlegen' });
      expect(hausOhnePruefseite(e)).toEqual({ darf: true, objekt_id: null });
    });

    it('zuordnen: eine andere Hausnummer ist ein Hinweis mit Frage, nicht vorbelegt', () => {
      const e = mit('zuordnen');
      expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'zwoelf', sonst: 'anderes_waehlen', berichtigen: false });
      expect(e.satz).toBe('Die Straße stimmt überein, die Hausnummer nicht: Das Dokument nennt „14“, am Objekt steht „12“. '
        + 'Meinten Sie „Musterstraße 12“?');
      expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
    });

    it('ohne Angabe ist der Zweck zuordnen', () => {
      expect(sucheHaus(vierzehn, [zwoelf]).erkennung).toMatchObject({ kandidat: 'zwoelf', sonst: 'anderes_waehlen' });
    });

    it('anlegen behaelt die Kandidaten bei gleicher Strasse und Hausnummer und bei fast gleicher Strasse', () => {
      const andererOrt = sucheHaus({ ...vierzehn, hausnummer: '12', plz: '20095', ort: 'Hamburg' }, [zwoelf], { zweck: 'anlegen' });
      expect(andererOrt.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'zwoelf', sonst: 'neu_anlegen' });
      const aehnlich = sucheHaus({ ...vierzehn, strasse: 'Musterallee', hausnummer: '12' }, [zwoelf], { zweck: 'anlegen' });
      expect(aehnlich.erkennung).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'zwoelf' });
      // Und sicher und mehrere tragen den Weg ebenso.
      expect(sucheHaus({ ...vierzehn, hausnummer: '12' }, [zwoelf], { zweck: 'anlegen' }).erkennung)
        .toMatchObject({ antwort: 'sicher', sonst: 'neu_anlegen' });
    });
  });

  /* Lasse, 2026-10-06, (b): ohne Pruefseite geht ein abweichender Ort nur
     durch, wenn es dieselbe Stadt ist, mit oder ohne Stadtteil, oder die
     Postleitzahl bestaetigt. Auf der Pruefseite bleibt er sicher mit Hinweis. */
  describe('ein abweichender Ort ohne Pruefseite: nur dieselbe Stadt', () => {
    const berlin = { id: 'b', strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Berlin' };
    const ohnePlz = (ort: string) => ({ strasse: 'Musterstraße', hausnummer: '12', plz: null, ort });

    it('dieselbe Stadt mit Stadtteil geht durch', () => {
      const e = erkenne(ohnePlz('Berlin-Mitte'), [berlin]);
      expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'b' });
      expect(hausOhnePruefseite(e)).toEqual({ darf: true, objekt_id: 'b' });
      expect(hausOhnePruefseite(erkenne(ohnePlz('Berlin'), [{ ...berlin, ort: 'Berlin-Pankow' }])))
        .toEqual({ darf: true, objekt_id: 'b' });
    });

    it('eine andere Stadt ohne Postleitzahl haelt an, bleibt auf der Pruefseite aber sicher', () => {
      const e = erkenne(ohnePlz('München'), [berlin]);
      expect(e).toMatchObject({ antwort: 'sicher', kandidat: 'b', abweichungen: [{ feld: 'ort', gelesen: 'München', bestand: 'Berlin' }] });
      expect(hausOhnePruefseite(e)).toMatchObject({ darf: false });
      expect((hausOhnePruefseite(e) as { satz: string }).satz).toMatch(/^Das Objekt ist erkannt, aber der Ort ist ein anderer\./);
    });

    it('mit gleicher Postleitzahl und anderem Ort wie bisher durch', () => {
      const e = erkenne({ ...ohnePlz('Hamburg'), plz: '10115' }, [berlin]);
      expect(e.bestaetigt).toContain('plz');
      expect(hausOhnePruefseite(e)).toEqual({ darf: true, objekt_id: 'b' });
    });

    it('vergleicht den Teil vor dem Strich Zeichen fuer Zeichen, im Zweifel nicht dieselbe', () => {
      expect(dieselbeStadt('Berlin-Mitte', 'berlin')).toBe(true);
      expect(dieselbeStadt('München', 'Muenchen-Schwabing')).toBe(true);
      expect(dieselbeStadt('Berlln', 'Berlin')).toBe(false);
      expect(dieselbeStadt('Frankfurt', 'Offenbach')).toBe(false);
      expect(dieselbeStadt('', 'Berlin')).toBe(false);
    });
  });

  /* Durchsicht 2: zwei Nummern im Strassenfeld sind kein Objekt mit der ersten. */
  it('nimmt "12/14" und "12, 14" im Strassenfeld nicht als Objekt 12', () => {
    const zwoelf = { id: 'zwoelf', strasse: 'Musterstraße', hausnummer: '12', plz: '10115', ort: 'Berlin' };
    const vierzehn = { ...zwoelf, id: 'vierzehn', hausnummer: '14' };
    for (const strasse of ['Musterstraße 12/14', 'Musterstraße 12, 14', 'Musterstraße 12 / 14']) {
      for (const zweck of ['anlegen', 'zuordnen'] as const) {
        const e = sucheHaus({ strasse, hausnummer: null, plz: '10115', ort: 'Berlin' }, [zwoelf, vierzehn], { zweck }).erkennung;
        expect(e.antwort).not.toBe('sicher');
      }
    }
    // Ein Zusatz hinter dem Komma bleibt abschneidbar.
    expect(erkenne({ strasse: 'Musterstraße 12, Hinterhaus', hausnummer: null, plz: '10115', ort: 'Berlin' }, [zwoelf]))
      .toMatchObject({ antwort: 'sicher', kandidat: 'zwoelf' });
  });

  /* Lasse, 2026-10-06: berichtigt wird nur, was die Erkennung fuer dieses
     Objekt anbietet, und nur Postleitzahl und Ort vom Dokument. */
  describe('was am Objekt zu berichtigen ist (berichtigungAus)', () => {
    const testlauf = [{ ...MUSTER, plz: '76133', ort: 'Musterstadt-Nordviertel' }];

    it('Postleitzahl und Ort vom Dokument, fuer genau dieses Objekt', () => {
      expect(berichtigungAus(erkenne(gelesen, testlauf), 'muster')).toEqual({ ok: true, plz: '76131', ort: 'Musterstadt' });
      expect(berichtigungAus(erkenne(gelesen, [{ ...MUSTER, plz: '76133' }]), 'muster')).toEqual({ ok: true, plz: '76131' });
    });

    it('sagt ab fuer ein anderes Objekt, ohne Angebot und ohne Erkennung', () => {
      expect(berichtigungAus(erkenne(gelesen, testlauf), 'anderes')).toMatchObject({ ok: false });
      // Strasse nur fast gleich: kein Angebot, also keine Berichtigung.
      expect(berichtigungAus(erkenne({ ...gelesen, strasse: 'Mustrstraße' }, [MUSTER]), 'muster')).toMatchObject({ ok: false });
      // Andere Hausnummer: nur ein Hinweis, nie die Hausnummer berichtigen.
      expect(berichtigungAus(erkenne({ ...gelesen, hausnummer: '14' }, [MUSTER]), 'muster')).toMatchObject({ ok: false });
      expect(berichtigungAus(erkenne(gelesen, [MUSTER]), 'muster')).toMatchObject({ ok: false });
      expect(berichtigungAus(null, 'muster')).toMatchObject({ ok: false });
    });

    it('danach ist die Erkennung sicher', () => {
      const b = berichtigungAus(erkenne(gelesen, testlauf), 'muster');
      if (!b.ok) throw new Error(b.satz);
      expect(erkenne(gelesen, [{ ...testlauf[0], plz: b.plz!, ort: b.ort! }]))
        .toMatchObject({ antwort: 'sicher', kandidat: 'muster', abweichungen: [] });
    });
  });

  it('sagt bei sicher dasselbe Objekt und denselben Satz wie der Vorschlag', () => {
    const suche = sucheHaus({ ...gelesen, plz: '76133' }, [MUSTER], { wer: 'Der Vertrag' });
    expect(suche.erkennung.kandidat).toBe(suche.haus?.objekt_id);
    expect(suche.erkennung.satz).toBe(suche.haus?.satz);
  });
});

describe('Der Name je Objekt, wie die Dokumentnamen ihn fuehren (hausnamen)', () => {
  it('haengt die Stelle nur an, wo zwei Objekte an derselben Anschrift stehen', () => {
    const namen = hausnamen([
      { id: 'a', strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', anschrift_nr: 1 },
      { id: 'b', strasse: 'Grünleswiesen', hausnummer: '21', plz: '70619', anschrift_nr: 2 },
      { id: 'c', strasse: 'Lindenstraße', hausnummer: '14', plz: '40213', anschrift_nr: 1 },
    ]);
    expect([...namen]).toEqual([
      ['a', 'Grünleswiesen 21 (1)'], ['b', 'Grünleswiesen 21 (2)'], ['c', 'Lindenstraße 14'],
    ]);
  });
});

// Die Anschrift, die ein Dokument fuer sein Objekt nennt, nur zum Zeigen
// (Issue #794): aus den Feldern der Lesung, sonst nur hinter einer
// Beschriftung. Eine Anschrift ohne Beschriftung kann der Absender sein.
describe('genannteObjektanschrift', () => {
  const absender = 'Stadtwerke Uebungsstadt GmbH\nHauptstraße 1, 34117 Uebungsstadt\n\n';

  it('liest die Anschrift hinter einer Beschriftung, nicht die des Absenders', () => {
    expect(genannteObjektanschrift(null, `${absender}Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt`))
      .toBe('Musterweg 12, 34119 Uebungsstadt');
  });

  it('liest keine Anschrift ohne Beschriftung', () => {
    expect(genannteObjektanschrift(null, `${absender}Rechnung Nr 12\nWasser 2025`)).toBeNull();
  });

  it('nimmt die Gemeinschaft vor der Strasse nicht mit: „WEG Musterweg 12“ ist der Musterweg', () => {
    expect(genannteObjektanschrift(null, 'Wirtschaftsplan 2027\nWEG Musterweg 12, 34117 Übungsstadt'))
      .toBe('Musterweg 12, 34117 Übungsstadt');
    expect(genannteObjektanschrift(null, 'Objekt: WEG Musterweg 12a\n12345 Bad Homburg\nTel. 0123'))
      .toBe('Musterweg 12a, 12345 Bad Homburg');
  });

  it('liest „Weg“ als Wort nicht als Beschriftung', () => {
    expect(genannteObjektanschrift(null, 'Der Weg 5 war gesperrt')).toBeNull();
  });

  // ADR 0322: der Fragebogen, dann das Textmodell, dann die Beschriftung.
  describe('mit der Anschrift des Textmodells', () => {
    const modell = { strasse: 'Birkenweg', hausnummer: '3', plz: '34121', ort: 'Uebungsstadt' };
    const beschriftet = `${absender}Verbrauchsstelle: Musterweg 12, 34119 Uebungsstadt`;

    it('nimmt sie, wo der Text keine Beschriftung hat', () => {
      expect(genannteObjektanschrift(null, `${absender}Rechnung Nr 12\nWasser 2025`, modell))
        .toBe('Birkenweg 3, 34121 Uebungsstadt');
    });

    it('laesst sie hinter einer Anschrift aus dem Fragebogen zurueckstehen', () => {
      expect(genannteObjektanschrift({ objekt_strasse: 'Musterweg', objekt_hausnummer: '12', objekt_plz: '34119', objekt_ort: 'Uebungsstadt' }, absender, modell))
        .toBe('Musterweg 12, 34119 Uebungsstadt');
      expect(genannteObjektanschrift({ liegenschaft: 'Musterweg 12, 34119 Uebungsstadt' }, absender, modell))
        .toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('geht der Beschriftung im Text vor', () => {
      expect(genannteObjektanschrift(null, beschriftet, modell)).toBe('Birkenweg 3, 34121 Uebungsstadt');
    });

    it('faellt auf die Beschriftung zurueck, wenn das Textmodell nichts hat oder keine Strasse', () => {
      expect(genannteObjektanschrift(null, beschriftet, null)).toBe('Musterweg 12, 34119 Uebungsstadt');
      expect(genannteObjektanschrift(null, beschriftet, { strasse: null, hausnummer: null, plz: '34121', ort: 'Uebungsstadt' }))
        .toBe('Musterweg 12, 34119 Uebungsstadt');
    });

    it('faellt auf die Beschriftung zurueck, wenn die Liegenschaft des Fragebogens keine Anschrift traegt', () => {
      expect(genannteObjektanschrift({ liegenschaft: 'Wohnanlage Sued' }, beschriftet, null))
        .toBe('Musterweg 12, 34119 Uebungsstadt');
      expect(genannteObjektanschrift({ liegenschaft: 'Wohnanlage Sued' }, beschriftet, modell))
        .toBe('Birkenweg 3, 34121 Uebungsstadt');
    });

    it('laesst Postleitzahl und Ort weg, wo das Blatt sie nicht nennt', () => {
      expect(genannteObjektanschrift(null, absender, { strasse: 'Birkenweg', hausnummer: '3', plz: null, ort: null }))
        .toBe('Birkenweg 3');
    });
  });

  it('nimmt Postleitzahl und Ort von der naechsten Zeile, auch aus einer Tabelle', () => {
    expect(genannteObjektanschrift(null, '| Verbrauchsstelle | Musterweg 12 |\n| 12345 Musterstadt |'))
      .toBe('Musterweg 12, 12345 Musterstadt');
    expect(genannteObjektanschrift(null, 'Liegenschaft\nUnter den Linden 7 – 9\n10117 Berlin-Mitte Telefon 030'))
      .toBe('Unter den Linden 7-9, 10117 Berlin-Mitte');
  });

  it('nimmt Strassen ohne bekannte Endung und mit Vorwort', () => {
    expect(genannteObjektanschrift(null, 'Lage des Grundstücks: Grünleswiesen 21')).toBe('Grünleswiesen 21');
    expect(genannteObjektanschrift(null, 'Leistungsort: Am Markt 3, 54321 Frankfurt am Main'))
      .toBe('Am Markt 3, 54321 Frankfurt am Main');
    expect(genannteObjektanschrift(null, 'Gebäude: Lindenstr. 14 a')).toBe('Lindenstr. 14a');
  });

  it('liest keine Nummer, die keine Hausnummer ist', () => {
    expect(genannteObjektanschrift(null, 'Grundstück: Flur 3, Flurstück 120/4')).toBeNull();
    expect(genannteObjektanschrift(null, 'Objekt-Nr. 4711\nBetreff: Rechnung vom 12.03.2026')).toBeNull();
    expect(genannteObjektanschrift(null, 'Objekt-Nr. 4711\nStadtwerke, Hauptstraße 1, 12345 Musterstadt')).toBeNull();
  });

  it('nimmt die naechste Zeile nur, wenn sie mit Strasse und Hausnummer beginnt', () => {
    expect(genannteObjektanschrift(null, 'Gebäude\nStadtwerke Hauptstrasse 1\n34117 Uebungsstadt')).toBeNull();
    expect(genannteObjektanschrift(null, 'Objekt:\nWEG Musterweg 12\n12345 Musterstadt')).toBe('Musterweg 12, 12345 Musterstadt');
    expect(genannteObjektanschrift(null, 'Verbrauchsstelle:\nWohnung 3, Musterweg 12')).toBeNull();
  });

  it('ueberspringt auf derselben Zeile, was keine Strasse ist', () => {
    expect(genannteObjektanschrift(null, 'Verbrauchsstelle: Wohnung 3, Musterweg 12')).toBe('Musterweg 12');
  });

  it('nimmt zuerst die Felder der Lesung', () => {
    expect(genannteObjektanschrift(
      { objekt_strasse: 'Musterweg', objekt_hausnummer: '12', objekt_plz: '12345', objekt_ort: 'Musterstadt' },
      'Verbrauchsstelle: Lindenallee 7',
    )).toBe('Musterweg 12, 12345 Musterstadt');
    expect(genannteObjektanschrift({ liegenschaft: 'Musterweg 12, 12345 Musterstadt' }, '')).toBe('Musterweg 12, 12345 Musterstadt');
    expect(genannteObjektanschrift({ liegenschaft: 'Wohnanlage Sonnenhof' }, 'Liegenschaft: Musterweg 12'))
      .toBe('Musterweg 12');
  });
});

describe('Ein Beispielsatz ist keine Anschrift (ADR 0512, Issue #1722)', () => {
  const RUECKSEITE = 'Kundeninformation\n11. Zustandszahl, Beispiel: Abnahmestelle in Musterstadt mit einer '
    + 'geographischen Höhe von 464 m und einer Temperatur von 15 °C.';
  it('„Höhe von 464 m“ hinter „Abnahmestelle“ ist keine Anschrift', () => {
    expect(genannteObjektanschrift(null, RUECKSEITE)).toBeNull();
  });
  it('eine Zahl mit Einheit ist keine Hausnummer, ein Name mit Vorwort am Ende keine Strasse', () => {
    expect(genannteObjektanschrift(null, 'Abnahmestelle: Musterweg 464 m, 70000 Musterstadt')).toBeNull();
    expect(genannteObjektanschrift(null, 'Abnahmestelle: Höhe von 12, 70000 Musterstadt')).toBeNull();
  });
  it('echte Anschriften bleiben: „Unter den Linden 5“, „Musterweg 12 a“', () => {
    expect(genannteObjektanschrift(null, 'Abnahmestelle: Unter den Linden 5, 10117 Berlin')).toBe('Unter den Linden 5, 10117 Berlin');
    expect(genannteObjektanschrift(null, 'Verbrauchsstelle: Musterweg 12 a, 70000 Musterstadt')).toBe('Musterweg 12a, 70000 Musterstadt');
  });
});
