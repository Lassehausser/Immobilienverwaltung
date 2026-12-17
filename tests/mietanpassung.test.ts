// Wann eine Mietanpassung die Zustimmung des Mieters braucht. → ADR 0119
//
// Die Regel ist rein und wird ohne Datenbank geprueft. Sie ist zugleich die
// Stelle, an der eine falsche Annahme am teuersten waere: wer glaubt, jede
// Erhoehung brauche ein Ja, haengt dem Vermieter fuenf Fragen an, die keine
// sind — und wer das Gegenteil glaubt, verschluckt die eine, die zaehlt.
//
// Rechtlich ungeprueft, wie das Modul selbst. Was hier steht, sind die
// recherchierten Faelle und nicht ein anwaltliches Urteil.

import { describe, expect, it } from 'vitest';
import {
  abweichungCent, brauchtZustimmung, gesamtCent, giltAm,
  istOffenerPunkt, mitEnde, reiheMitStufe, reiheOhneStufe,
  zahlungBestaetigt, zustimmungsstand, ZUSTIMMUNGSSTAENDE,
  ergaenzeAusGeltender, geerbteBetraege, gleicheReiheAb, sonstigeMieteJeStichtag,
  abweichendeBetraege, alleDrei, anschriftPasst, antwortMoeglich, datumPasst, empfaengerPasst, empfaengerVergleich,
  geltendAm, grundAus, istTreffer, naechstesMietverhaeltnis, namensvergleich, ordneSchreibenZu, personPasst, stichtagDes,
  stichtagImMietverhaeltnis, zeichensatz, zeichenZu, zustimmungMitVertrag,
  STICHTAG_AUS_SCHREIBEN,
  type Anpassungsziel, type Schreibenzeichen,
} from '@/lib/mietanpassung';
import { ANLAESSE } from '@/lib/beleg/pruefung';

describe('Nur die Erhoehung auf die Vergleichsmiete braucht ein Ja', () => {
  /* § 558 BGB gibt einen Anspruch **auf Zustimmung**, nicht das Recht zur
     Erhoehung. Ohne Ja bleibt nur die Klage. */
  it('verlangt sie bei der Mieterhoehung', () => {
    expect(brauchtZustimmung('mieterhoehung')).toBe(true);
  });

  /* § 560 Abs. 4 BGB: einseitige Erklaerung in Textform, nach einer
     Abrechnung. Beide Seiten duerfen sie abgeben. */
  it('verlangt sie bei der Vorauszahlungsanpassung nicht', () => {
    expect(brauchtZustimmung('vorauszahlungsanpassung')).toBe(false);
  });

  it('verlangt sie bei Modernisierung, Index und Staffel nicht', () => {
    expect(brauchtZustimmung('modernisierung')).toBe(false);
    expect(brauchtZustimmung('indexmiete')).toBe(false);
    expect(brauchtZustimmung('staffelmiete')).toBe(false);
  });

  /* Die Gegenprobe ueber alle sechs: genau einer, nicht zwei und nicht keiner.
     Kommt ein siebter Anlass dazu, faellt er hier auf und nicht beim
     Vermieter. */
  it('trifft genau einen der sechs Anlaesse', () => {
    const mitZustimmung = ANLAESSE.filter(brauchtZustimmung);
    expect(mitZustimmung).toEqual(['mieterhoehung']);
  });
});

/* ADR 0407 (Lasse, 2026-10-20): die Zustimmung gilt als erteilt, bei keinem
   Anlass steht eine Frage offen. Ein Nein laesst sich bei der Mieterhoehung
   weiter eintragen (`antwortMoeglich`, unten). Bis dahin stand die
   Mieterhoehung und ein unbekannter Anlass auf `offen`. */
describe('Der Stand, mit dem eine Anpassung beginnt', () => {
  it('fragt bei keinem Anlass, auch nicht bei der Mieterhoehung', () => {
    for (const a of ANLAESSE) expect(zustimmungsstand(a)).toBe('nicht_noetig');
  });

  it('fragt auch nicht, wenn das Blatt keinen Anlass hergab', () => {
    expect(zustimmungsstand(null)).toBe('nicht_noetig');
  });
});

/* ADR 0226, festgelegt von Lasse: eine Erhoehung, die der Vermieter beim
   Einrichten mit ihrem Vertrag bestaetigt und die vor heute gilt, fragt nicht
   nach der Zustimmung -- die Bestaetigung ist seine Angabe, dass die Miete so
   gilt, wie die Stufe von Hand in der Mietermaske (ADR 0209). Erst eine, die
   ab heute gilt, fragt wie bisher. */
describe('Eine Erhoehung, die mit dem Vertrag bestaetigt wird', () => {
  const heute = '2026-09-30';

  it('fragt nicht, wenn sie vor heute gilt', () => {
    expect(zustimmungMitVertrag('mieterhoehung', '2019-07-01', heute)).toBe('nicht_noetig');
    expect(zustimmungMitVertrag('mieterhoehung', '2026-09-29', heute)).toBe('nicht_noetig');
    // Auch ohne erkennbaren Anlass: die Bestaetigung sagt, dass es gilt.
    expect(zustimmungMitVertrag(null, '2019-07-01', heute)).toBe('nicht_noetig');
  });

  // Seit ADR 0407 auch ab heute und ohne "gilt ab" nicht mehr.
  it('fragt auch nicht, wenn sie ab heute oder spaeter gilt', () => {
    expect(zustimmungMitVertrag('mieterhoehung', heute, heute)).toBe('nicht_noetig');
    expect(zustimmungMitVertrag('mieterhoehung', '2027-01-01', heute)).toBe('nicht_noetig');
    expect(zustimmungMitVertrag(null, '2027-01-01', heute)).toBe('nicht_noetig');
    expect(zustimmungMitVertrag('modernisierung', '2027-01-01', heute)).toBe('nicht_noetig');
  });

  it('fragt auch ohne "gilt ab" nicht', () => {
    expect(zustimmungMitVertrag('mieterhoehung', null, heute)).toBe('nicht_noetig');
  });
});

/* Zweite Durchsicht vom 2026-09-30, Befund F: eine Mieterhoehung, die mit dem
   Vertrag bestaetigt ist und schon galt, fragt nicht -- aber eine Antwort des
   Mieters kann noch ausstehen, und sein Nein muss sich eintragen lassen, mit
   dem Zuruecknehmen der Kaltmiete (ADR 0119). Bei jedem anderen Anlass heisst
   `nicht_noetig`: es gibt nichts zu beantworten. */
describe('Wann sich eine Antwort des Mieters eintragen laesst', () => {
  it('bei einer offenen Frage, gleich welcher Anlass', () => {
    expect(antwortMoeglich('mieterhoehung', 'offen')).toBe(true);
    expect(antwortMoeglich('sonstiges', 'offen')).toBe(true);
    expect(antwortMoeglich(null, 'offen')).toBe(true);
  });

  it('bei einer Mieterhoehung, die mit dem Vertrag bestaetigt ist und nicht fragt', () => {
    expect(antwortMoeglich('mieterhoehung', zustimmungMitVertrag('mieterhoehung', '2026-09-10', '2026-09-30'))).toBe(true);
  });

  it('nicht bei einem Anlass, der keine Zustimmung braucht, und nicht zweimal', () => {
    for (const a of ANLAESSE.filter((x) => x !== 'mieterhoehung')) expect(antwortMoeglich(a, 'nicht_noetig')).toBe(false);
    expect(antwortMoeglich('mieterhoehung', 'erteilt')).toBe(false);
    expect(antwortMoeglich('mieterhoehung', 'verweigert')).toBe(false);
  });
});

describe('Was als offener Punkt erscheint', () => {
  it('ist allein der offene Stand', () => {
    const offen = ZUSTIMMUNGSSTAENDE.filter(istOffenerPunkt);
    expect(offen).toEqual(['offen']);
  });

  /* Eine beantwortete Frage verschwindet aus dem Dashboard — auch die
     verweigerte. Sie ist beantwortet; was aus ihr folgt, ist die Korrektur der
     Stufe und kein weiterer Punkt. */
  it('laesst eine beantwortete Frage verschwinden', () => {
    expect(istOffenerPunkt('erteilt')).toBe(false);
    expect(istOffenerPunkt('verweigert')).toBe(false);
    expect(istOffenerPunkt('nicht_noetig')).toBe(false);
  });
});


describe('Eine neue Stufe in eine bestehende Reihe', () => {
  const stufe = (ab: string, betrag: number) => ({
    gueltig_ab: ab, gueltig_bis: null as string | null, betrag_cent: betrag,
  });

  /* Der Normalfall: die Erhoehung liegt hinter allem, was schon dasteht. */
  it('schliesst die laufende Stufe am Tag davor', () => {
    const reihe = reiheMitStufe([stufe('2023-01-01', 90_000)], stufe('2025-07-01', 95_000));
    expect(reihe).toEqual([
      { gueltig_ab: '2023-01-01', gueltig_bis: '2025-06-30', betrag_cent: 90_000 },
      { gueltig_ab: '2025-07-01', gueltig_bis: null, betrag_cent: 95_000 },
    ]);
  });

  /* Ueber den Monatswechsel hinaus: der 1. Maerz schliesst den Februar, und
     2024 ist ein Schaltjahr. Das faengt kein Ueberschlag im Kopf. */
  it('rechnet den Tag davor ueber Monats- und Schaltjahresgrenzen', () => {
    const reihe = reiheMitStufe([stufe('2024-01-01', 80_000)], stufe('2024-03-01', 85_000));
    expect(reihe[0].gueltig_bis).toBe('2024-02-29');
  });

  it('ersetzt eine Stufe zum selben Stichtag, statt sie zu verdoppeln', () => {
    const reihe = reiheMitStufe([stufe('2025-07-01', 95_000)], stufe('2025-07-01', 96_000));
    expect(reihe).toHaveLength(1);
    expect(reihe[0].betrag_cent).toBe(96_000);
  });

  /* Ein nachgereichtes Schreiben von vorletztem Jahr. Die spaetere Erhoehung
     gilt weiter — wer sie loeschte, raeumte etwas weg, von dem dieses
     Schreiben gar nichts weiss. */
  it('laesst spaetere Stufen stehen und endet am Tag vor der naechsten', () => {
    const reihe = reiheMitStufe(
      [stufe('2023-01-01', 90_000), stufe('2026-01-01', 99_000)],
      stufe('2024-06-01', 93_000),
    );
    expect(reihe.map((s) => [s.gueltig_ab, s.gueltig_bis, s.betrag_cent])).toEqual([
      ['2023-01-01', '2024-05-31', 90_000],
      ['2024-06-01', '2025-12-31', 93_000],
      ['2026-01-01', null, 99_000],
    ]);
  });

  it('sortiert eine unsortiert uebergebene Reihe', () => {
    const reihe = mitEnde([stufe('2026-01-01', 99_000), stufe('2023-01-01', 90_000)]);
    expect(reihe.map((s) => s.gueltig_ab)).toEqual(['2023-01-01', '2026-01-01']);
    expect(reihe[1].gueltig_bis).toBeNull();
  });
});

describe('Die Gegenprobe gegen den bisherigen Betrag', () => {
  it('meldet keine Abweichung, wenn beide gleich sind', () => {
    expect(abweichungCent(90_000, 90_000)).toBe(0);
  });

  /* Das Blatt nennt 900, gespeichert sind 880 — zwanzig Euro Unterschied.
     Verlesen, veraltet oder das falsche Mietverhaeltnis; welches davon, sagt
     die Zahl nicht. */
  it('nennt die Differenz mit Vorzeichen', () => {
    expect(abweichungCent(90_000, 88_000)).toBe(2_000);
    expect(abweichungCent(88_000, 90_000)).toBe(-2_000);
  });

  it('schweigt, wenn eine der beiden Zahlen fehlt', () => {
    expect(abweichungCent(null, 90_000)).toBeNull();
    expect(abweichungCent(90_000, null)).toBeNull();
  });
});


// --- Die Zuordnung ueber drei Zeichen, ADR 0226 ------------------------------
//
// Bis zum 2026-09-29 verglich die Zuordnung den Nachnamen genau und die Lage
// "enthaltend" (ADR 0119). Am echten Bestand traf sie kaum. Seither zaehlen
// Anschrift, Empfaenger und Datum; vorbelegt wird nur, wenn alle drei bei
// genau einem Ziel passen. Die Namen hier sind erfunden (ADR 0018).

/** Ein Schreiben an Anna Beispiel, Gruenleswiesen 21, vom 26.03.2019, gilt ab 01.07.2019. */
function schreiben(aenderung: Partial<Schreibenzeichen> = {}): Schreibenzeichen {
  return {
    strasse: 'Grünleswiesen',
    hausnummer: '21',
    empfaenger: [{ vorname: 'Anna', nachname: 'Beispiel' }],
    datum: '2019-03-26',
    stichtag: '2019-07-01',
    ...aenderung,
  };
}

function ziel(id: string, aenderung: Partial<Anpassungsziel> = {}): Anpassungsziel {
  return {
    id,
    strasse: 'Gruenleswiesen',
    hausnummer: '21',
    mieter: [{ vorname: 'Anna', nachname: 'Beispiel' }, { vorname: 'Bernd', nachname: 'Muster' }],
    beginn: '2013-03-01',
    ende: null,
    ...aenderung,
  };
}

describe('Die Anschrift: Strasse und Hausnummer', () => {
  it('nimmt die Strasse bis auf die Schreibweise und Lesefehler', () => {
    expect(anschriftPasst({ strasse: 'Grünleswiesen', hausnummer: '21' }, { strasse: 'Gruenleswiesen', hausnummer: '21' })).toBe(true);
    expect(anschriftPasst({ strasse: 'Lindenstr.', hausnummer: '4' }, { strasse: 'Lindenstraße', hausnummer: '4' })).toBe(true);
    // Zwei benachbarte Buchstaben vertauscht, ein weiterer falsch: zwei Lesefehler.
    expect(anschriftPasst({ strasse: 'Beisipelweg', hausnummer: '4' }, { strasse: 'Beispielweg', hausnummer: '4' })).toBe(true);
  });

  it('verlangt die Hausnummer genau: 21 ist nicht 21a', () => {
    expect(anschriftPasst({ strasse: 'Grünleswiesen', hausnummer: '21a' }, { strasse: 'Grünleswiesen', hausnummer: '21' })).toBe(false);
    expect(anschriftPasst({ strasse: 'Grünleswiesen', hausnummer: '12' }, { strasse: 'Grünleswiesen', hausnummer: '21' })).toBe(false);
  });

  it('passt nicht ohne Hausnummer', () => {
    expect(anschriftPasst({ strasse: 'Grünleswiesen', hausnummer: null }, { strasse: 'Grünleswiesen', hausnummer: '21' })).toBe(false);
  });

  /* Postleitzahl und Ort sind kein Zeichen: am 2026-09-29 stand auf einem
     Schreiben die Postleitzahl mit zwei vertauschten Ziffern. Das Schreiben
     traegt sie deshalb gar nicht erst in die Zuordnung. */
  it('fragt nicht nach Postleitzahl und Ort', () => {
    const z = zeichenZu(schreiben(), ziel('a'));
    expect(z.anschrift).toBe(true);
  });
});

describe('Der Empfaenger ist ein Mieter dieses Vertrags', () => {
  it('erkennt den Namen genau trotz Umlaut und eines Lesefehlers in einem Namensteil', () => {
    // "Köhler" gegen "Hohler": ohne Punkte ein Lesefehler, der Vorname gleich.
    expect(namensvergleich({ vorname: 'Clara', nachname: 'Köhler' }, { vorname: 'Clara', nachname: 'Hohler' })).toBe('genau');
    expect(namensvergleich({ vorname: 'Anna', nachname: 'Müller' }, { vorname: 'Anna', nachname: 'Mueller' })).toBe('genau');
    expect(namensvergleich({ vorname: 'Klara', nachname: 'Beispiel' }, { vorname: 'Clara', nachname: 'Beispiel' })).toBe('genau');
    expect(personPasst({ vorname: 'Clara', nachname: 'Köhler' }, { vorname: 'Clara', nachname: 'Hohler' })).toBe(true);
  });

  /* "Herrn Beispiel" ohne Vornamen steht oft auf einem Anschreiben (ADR 0119).
     Ein fehlender Vorname verhindert den Treffer nicht -- vorbelegt wird
     damit aber nie: dafuer muessen Vor- und Familienname dastehen. Ein
     passender Anfangsbuchstabe zaehlt als Vorname, wenn der Familienname
     gleich ist (Lasse, 2026-09-30). */
  it('nimmt den Familiennamen ohne Vornamen ungefaehr, mit passendem Anfangsbuchstaben genau', () => {
    expect(namensvergleich({ vorname: null, nachname: 'Beispiel' }, { vorname: 'Anna', nachname: 'Beispiel' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Anna', nachname: 'Beispiel' }, { vorname: null, nachname: 'Beispiel' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'A.', nachname: 'Beispiel' }, { vorname: 'Anna', nachname: 'Beispiel' })).toBe('genau');
    expect(namensvergleich({ vorname: 'Anna', nachname: 'Beispiel' }, { vorname: 'A.', nachname: 'Beispiel' })).toBe('genau');
    // Ein anderer Anfangsbuchstabe ist ein anderer Mensch derselben Familie.
    expect(namensvergleich({ vorname: 'T.', nachname: 'Beispiel' }, { vorname: 'Anna', nachname: 'Beispiel' })).toBe('ungefaehr');
    // Anfangsbuchstabe und ein Lesefehler im Familiennamen: zwei Abweichungen.
    expect(namensvergleich({ vorname: 'P.', nachname: 'Maier' }, { vorname: 'Petra', nachname: 'Meier' })).toBe('ungefaehr');
  });

  /* Durchsicht vom 2026-09-30, Befund 2, festgelegt von Lasse: das Schreiben
     an die Ehefrau, wenn der Vertrag nur den Ehemann nennt. Derselbe
     Familienname ohne Lesefehler ist ein Empfaenger fuer einen moeglichen
     Treffer, nie fuer die Vorbelegung. */
  it('nimmt denselben Familiennamen bei anderem Vornamen ungefaehr', () => {
    expect(namensvergleich({ vorname: 'Erna', nachname: 'Beispiel' }, { vorname: 'Karl', nachname: 'Beispiel' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Bernd', nachname: 'Beispiel' }, { vorname: 'Anna', nachname: 'Beispiel' })).toBe('ungefaehr');
  });

  it('haelt einen nur aehnlichen Familiennamen mit anderem Vornamen auseinander', () => {
    expect(namensvergleich({ vorname: 'Paul', nachname: 'Meyer' }, { vorname: 'Petra', nachname: 'Meier' })).toBeNull();
    expect(personPasst({ vorname: 'Paul', nachname: 'Meyer' }, { vorname: 'Petra', nachname: 'Meier' })).toBe(false);
  });

  /* Durchsicht vom 2026-09-30, Befund 1: im selben Haus unterscheidet allein
     der Empfaenger die Wohnungen. Weicht mehr als ein Namensteil ab, oder
     fehlt der Vorname, ist es hoechstens ungefaehr -- sonst aenderte das
     Schreiben einer Vormieterin die Miete einer anderen Mieterin. Namen
     erfunden. */
  it('belegt keinen Namen vor, der in beiden Teilen abweicht oder keinen Vornamen hat', () => {
    expect(namensvergleich({ vorname: 'Hanna', nachname: 'Möller' }, { vorname: 'Anna', nachname: 'Müller' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Frau', nachname: 'Maier' }, { vorname: 'Petra', nachname: 'Meier' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: null, nachname: 'Maier' }, { vorname: 'Petra', nachname: 'Meier' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Karl', nachname: 'Schmitt' }, { vorname: 'Carl', nachname: 'Schmidt' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Lena', nachname: 'Hofmann' }, { vorname: 'Lina', nachname: 'Hoffmann' })).toBe('ungefaehr');
  });

  /* "u." war bis zur Durchsicht ein Anfangsbuchstabe und passte zu "Uwe". */
  it('zaehlt Anreden und Bindewoerter nie als Vornamen oder Anfangsbuchstaben', () => {
    expect(namensvergleich({ vorname: 'Hans u. Erna', nachname: 'Schulz' }, { vorname: 'Uwe', nachname: 'Schulze' })).toBeNull();
    expect(namensvergleich({ vorname: 'Hans und Erna', nachname: 'Schulz' }, { vorname: 'Uwe', nachname: 'Schulze' })).toBeNull();
    expect(namensvergleich({ vorname: 'Hans u.Erna', nachname: 'Schulz' }, { vorname: 'Erna', nachname: 'Schulz' })).toBe('genau');
    expect(namensvergleich({ vorname: 'Hans & Erna', nachname: 'Schulz' }, { vorname: 'Erna', nachname: 'Schulz' })).toBe('genau');
    expect(namensvergleich({ vorname: 'Familie', nachname: 'Beispiel' }, { vorname: 'Karl', nachname: 'Beispiel' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Eheleute', nachname: 'Beispiel' }, { vorname: 'Karl', nachname: 'Beispiel' })).toBe('ungefaehr');
    expect(namensvergleich({ vorname: 'Herrn Karl', nachname: 'Beispiel' }, { vorname: 'Karl', nachname: 'Beispiel' })).toBe('genau');
    expect(namensvergleich({ vorname: null, nachname: 'Familie Beispiel' }, { vorname: 'Karl', nachname: 'Beispiel' })).toBe('ungefaehr');
    // Wer wirklich Herr heisst, behaelt seinen Namen.
    expect(namensvergleich({ vorname: 'Tilda', nachname: 'Herr' }, { vorname: 'Tilda', nachname: 'Herr' })).toBe('genau');
  });

  /* Was der Name nicht trennen kann (ADR 0226, Offene Punkte): derselbe
     Vorname und ein Familienname um einen Lesefehler sind "genau" -- auch
     wenn es zwei Menschen sind. Die Sperre ist dann die Eindeutigkeit und die
     Pruefung durch den Vermieter. */
  it('haelt gleichen Vornamen und einen Familiennamen um einen Lesefehler fuer genau, auch bei zwei Menschen', () => {
    expect(namensvergleich({ vorname: 'Petra', nachname: 'Maier' }, { vorname: 'Petra', nachname: 'Meier' })).toBe('genau');
    expect(namensvergleich({ vorname: 'Anna', nachname: 'Möller' }, { vorname: 'Anna', nachname: 'Müller' })).toBe('genau');
  });

  it('erkennt einen Doppelnamen, den das Modell anders zerlegt hat', () => {
    expect(namensvergleich(
      { vorname: 'Anna Maria', nachname: 'Beispiel-Muster' },
      { vorname: 'Anna Maria Beispiel', nachname: 'Muster' },
    )).toBe('genau');
  });

  it('nimmt unter allen Empfaengern und Mietern den besten Vergleich', () => {
    expect(empfaengerVergleich(
      [{ vorname: 'Erna', nachname: 'Beispiel' }, { vorname: 'Karl', nachname: 'Beispiel' }],
      [{ vorname: 'Karl', nachname: 'Beispiel' }],
    )).toBe('genau');
    expect(empfaengerVergleich([{ vorname: 'Erna', nachname: 'Beispiel' }], [{ vorname: 'Karl', nachname: 'Beispiel' }])).toBe('ungefaehr');
    expect(empfaengerVergleich([{ vorname: 'Clara', nachname: 'Unbekannt' }], [{ vorname: 'Karl', nachname: 'Beispiel' }])).toBeNull();
  });

  it('sucht unter allen Empfaengern und allen Mietern', () => {
    expect(empfaengerPasst(
      [{ vorname: 'Clara', nachname: 'Unbekannt' }, { vorname: 'Bernd', nachname: 'Muster' }],
      [{ vorname: 'Anna', nachname: 'Beispiel' }, { vorname: 'Bernd', nachname: 'Muster' }],
    )).toBe(true);
    expect(empfaengerPasst([{ vorname: 'Clara', nachname: 'Unbekannt' }], [{ vorname: 'Anna', nachname: 'Beispiel' }])).toBe(false);
    expect(empfaengerPasst([], [{ vorname: 'Anna', nachname: 'Beispiel' }])).toBe(false);
  });
});

describe('Das Datum: das Schreiben liegt nach dem Einzug', () => {
  it('passt nach dem Beginn, nicht am Tag des Einzugs und nicht davor', () => {
    expect(datumPasst('2019-03-26', '2013-03-01')).toBe(true);
    expect(datumPasst('2013-03-01', '2013-03-01')).toBe(false);
    expect(datumPasst('2009-09-02', '2013-03-01')).toBe(false);
  });

  it('passt nicht, wo ein Datum fehlt', () => {
    expect(datumPasst(null, '2013-03-01')).toBe(false);
    expect(datumPasst('2019-03-26', null)).toBe(false);
  });
});

describe('Vorbelegt nur bei allen drei Zeichen und genau einem Ziel', () => {
  it('belegt das eine Ziel vor, auf das alle drei passen', () => {
    const z = ordneSchreibenZu(schreiben(), [ziel('ug'), ziel('eg', { mieter: [{ vorname: 'Clara', nachname: 'Muster' }] })]);
    expect(z.vorbelegt).toBe('ug');
    expect(z.treffer[0]).toEqual({
      id: 'ug', zeichen: { anschrift: true, empfaenger: true, empfaenger_genau: true, datum: true }, anzahl: 3,
    });
  });

  /* Durchsicht vom 2026-09-30, Befund 1, mit erfundenen Namen: das EG ist
     seit 2015 an Anna Mueller vermietet, die Vormieterin im 1. OG hiess Hanna
     Moeller, ihr Vertrag fehlt. Ihr Schreiben von 2019 passt im Haus auf
     Anschrift und Datum und im Namen nur ungefaehr -- es ist ein moeglicher
     Treffer beim EG, vorbelegt ist es nirgends. */
  it('belegt nicht vor, wenn der Empfaenger nur ungefaehr passt', () => {
    const eg = ziel('eg', { beginn: '2015-04-01', mieter: [{ vorname: 'Anna', nachname: 'Müller' }] });
    for (const an of [
      { vorname: 'Hanna', nachname: 'Möller' },
      { vorname: 'Frau', nachname: 'Müler' },
      { vorname: null, nachname: 'Müller' },
    ]) {
      const z = ordneSchreibenZu(schreiben({ empfaenger: [an] }), [eg]);
      expect(z.vorbelegt).toBeNull();
      expect(z.treffer).toEqual([{
        id: 'eg', zeichen: { anschrift: true, empfaenger: true, empfaenger_genau: false, datum: true }, anzahl: 3,
      }]);
    }
    const schulz = ordneSchreibenZu(
      schreiben({ empfaenger: [{ vorname: 'Hans u. Erna', nachname: 'Schulz' }] }),
      [ziel('ug', { mieter: [{ vorname: 'Uwe', nachname: 'Schulze' }] })],
    );
    expect(schulz).toEqual({ treffer: [], vorbelegt: null });
  });

  /* Ein ungefaehrer Empfaenger mit widersprechendem Vornamen belegt nicht vor
     und nimmt dem genauen die Vorbelegung nicht: Mutter und Sohn im selben
     Haus, je ein Vertrag. */
  it('belegt beim genauen Empfaenger vor, auch wenn derselbe Familienname mit anderem Vornamen im Haus wohnt', () => {
    const z = ordneSchreibenZu(schreiben(), [
      ziel('og', { mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }),
      ziel('ug'),
    ]);
    expect(z.vorbelegt).toBe('ug');
    expect(z.treffer.map((t) => [t.id, t.zeichen.empfaenger_genau])).toEqual([['ug', true], ['og', false]]);
  });

  /* Entschieden von Lasse am 2026-09-30, nach der zweiten Durchsicht:
     beim genauen Namen wird vorbelegt, auch wenn derselbe Mensch an einem
     zweiten Vertrag nur ungefaehr steht (ohne Vornamen). Zwei genaue Treffer
     -- auch mit passendem Anfangsbuchstaben -- belegen nicht vor. Namen
     erfunden. */
  it('belegt beim genauen Namen vor, auch wenn derselbe Mensch an der Garage nur ungefaehr steht', () => {
    const karl = schreiben({ empfaenger: [{ vorname: 'Karl', nachname: 'Beispiel' }] });
    const wohnung = ziel('wohnung', { beginn: '2012-01-01', mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] });
    for (const garage of [{ vorname: null, nachname: 'Beispiel' }, { vorname: 'Herrn', nachname: 'Beispiel' },
      { vorname: 'T.', nachname: 'Beispiel' }]) {
      const z = ordneSchreibenZu(karl, [wohnung, ziel('garage', { beginn: '2015-01-01', mieter: [garage] })]);
      expect(z.vorbelegt).toBe('wohnung');
      expect(z.treffer.map((t) => [t.id, t.zeichen.empfaenger_genau])).toEqual([['wohnung', true], ['garage', false]]);
    }
    // "K. Beispiel" ist genau: zwei genaue Treffer, keine Vorbelegung.
    const k = ordneSchreibenZu(karl, [wohnung, ziel('garage', { beginn: '2015-01-01', mieter: [{ vorname: 'K.', nachname: 'Beispiel' }] })]);
    expect(k.vorbelegt).toBeNull();
    expect(k.treffer.map((t) => t.zeichen.empfaenger_genau)).toEqual([true, true]);
  });

  /* Der Preis dieser Entscheidung, bewusst gewaehlt: stehen die Eltern ohne
     Vornamen im Vertrag und heisst der Sohn wie der Vater, ist das Schreiben
     an den Vater beim Sohn vorbelegt; der Vermieter sieht es und waehlt ab. */
  it('belegt beim Sohn vor, wenn die Eltern ohne Vornamen im Vertrag stehen', () => {
    const z = ordneSchreibenZu(schreiben({ empfaenger: [{ vorname: 'Karl', nachname: 'Beispiel' }] }), [
      ziel('eg-eltern', { beginn: '2010-01-01', mieter: [{ vorname: null, nachname: 'Beispiel' }] }),
      ziel('dg-sohn', { beginn: '2016-01-01', mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }),
    ]);
    expect(z.vorbelegt).toBe('dg-sohn');
  });

  it('belegt weiter vor, wo ein Vorname zwei Menschen derselben Familie trennt', () => {
    const eltern = ziel('eg', { beginn: '2010-01-01', mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }, { vorname: 'Erna', nachname: 'Beispiel' }] });
    const kind = ziel('og1', { beginn: '2016-01-01', mieter: [{ vorname: 'Tim', nachname: 'Beispiel' }] });
    expect(ordneSchreibenZu(schreiben({ empfaenger: [{ vorname: 'Tim', nachname: 'Beispiel' }] }), [eltern, kind]).vorbelegt).toBe('og1');
    expect(ordneSchreibenZu(schreiben({ empfaenger: [{ vorname: 'Herrn Karl', nachname: 'Beispiel' }] }), [eltern, kind]).vorbelegt).toBe('eg');
    const hans = ziel('eg', { mieter: [{ vorname: 'Hans', nachname: 'Müller' }] });
    const petra = ziel('og2', { mieter: [{ vorname: 'Petra', nachname: 'Müller' }] });
    expect(ordneSchreibenZu(schreiben({ empfaenger: [{ vorname: 'Hans', nachname: 'Müller' }] }), [hans, petra]).vorbelegt).toBe('eg');
  });

  /* Zwei Ziele mit allen drei Zeichen: dieselbe Person in zwei Vertraegen,
     oder zwei Menschen desselben Namens. Eine Regel, die hier eine Muenze
     wirft, waere schlimmer als eine, die fragt. */
  it('belegt nichts vor, wenn alle drei bei zweien passen', () => {
    const z = ordneSchreibenZu(schreiben(), [ziel('dg-alt', { beginn: '2010-05-15' }), ziel('og1', { beginn: '2015-11-01' })]);
    expect(z.vorbelegt).toBeNull();
    expect(z.treffer.map((t) => t.id).sort()).toEqual(['dg-alt', 'og1']);
  });

  it('nennt zwei Zeichen als moeglichen Treffer, ohne Vorbelegung', () => {
    // Anschrift und Empfaenger, aber das Schreiben liegt vor dem Einzug.
    const z = ordneSchreibenZu(schreiben(), [ziel('spaeter', { beginn: '2020-01-01' })]);
    expect(z.vorbelegt).toBeNull();
    expect(z.treffer).toEqual([{
      id: 'spaeter', zeichen: { anschrift: true, empfaenger: true, empfaenger_genau: true, datum: false }, anzahl: 2,
    }]);
  });

  it('nennt ein Ziel mit einem einzigen Zeichen gar nicht', () => {
    const z = ordneSchreibenZu(schreiben(), [ziel('fremd', { strasse: 'Lindenweg', mieter: [{ vorname: 'Clara', nachname: 'Muster' }] })]);
    expect(z.treffer).toEqual([]);
  });

  /* Entscheidung von Lasse vom 2026-09-29: Anschrift und Datum passen auf
     jedes Mietverhaeltnis im Haus, das vor dem Schreiben begann. Ohne den
     Empfaenger sind sie kein Treffer -- sonst stuende die Erhoehung eines
     Mieters als Kandidat am Vertrag eines anderen. */
  it('nimmt Anschrift und Datum ohne den Empfaenger nicht als Treffer', () => {
    const nachbar = ziel('nachbar', { mieter: [{ vorname: 'Clara', nachname: 'Muster' }] });
    expect(zeichenZu(schreiben(), nachbar)).toEqual({ anschrift: true, empfaenger: false, empfaenger_genau: false, datum: true });
    expect(ordneSchreibenZu(schreiben(), [nachbar]).treffer).toEqual([]);
    expect(istTreffer({ anschrift: true, empfaenger: false, empfaenger_genau: false, datum: true })).toBe(false);
  });

  it('nimmt den genauen Empfaenger mit Datum oder Anschrift als Treffer, den ungefaehren nur mit der Anschrift', () => {
    expect(istTreffer({ anschrift: false, empfaenger: true, empfaenger_genau: true, datum: true })).toBe(true);
    expect(istTreffer({ anschrift: true, empfaenger: true, empfaenger_genau: true, datum: false })).toBe(true);
    expect(istTreffer({ anschrift: true, empfaenger: true, empfaenger_genau: false, datum: false })).toBe(true);
    expect(istTreffer({ anschrift: true, empfaenger: true, empfaenger_genau: false, datum: true })).toBe(true);
    expect(istTreffer({ anschrift: false, empfaenger: true, empfaenger_genau: false, datum: true })).toBe(false);
    expect(istTreffer({ anschrift: false, empfaenger: true, empfaenger_genau: true, datum: false })).toBe(false);
    const anderswo = ordneSchreibenZu(schreiben({ strasse: 'Lindenweg' }), [ziel('ug')]);
    expect(anderswo.treffer).toEqual([{
      id: 'ug', zeichen: { anschrift: false, empfaenger: true, empfaenger_genau: true, datum: true }, anzahl: 2,
    }]);
    expect(anderswo.vorbelegt).toBeNull();
  });

  /* Durchsicht vom 2026-09-30, Befund 2: das Schreiben an die Ehefrau, wenn
     der Vertrag nur den Ehemann nennt, ist wieder ein Treffer -- auf main war
     es ueber den Nachnamen ein Kandidat. Vorbelegt ist es nicht. */
  it('nimmt das Schreiben an die Ehefrau als moeglichen Treffer beim Vertrag des Ehemanns', () => {
    const z = ordneSchreibenZu(
      schreiben({ empfaenger: [{ vorname: 'Erna', nachname: 'Beispiel' }] }),
      [ziel('haus', { mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] })],
    );
    expect(z.treffer.map((t) => [t.id, t.zeichen.empfaenger, t.zeichen.empfaenger_genau])).toEqual([['haus', true, false]]);
    expect(z.vorbelegt).toBeNull();
    expect(alleDrei(z.treffer[0].zeichen)).toBe(false);
  });

  /* Zweite Durchsicht vom 2026-09-30, Befund D, vom Auftraggeber festgelegt:
     derselbe Familienname und das Datum passen auch auf einen fremden Mieter
     in einem anderen Haus. Der ungefaehre Empfaenger zaehlt nur mit der
     Anschrift. */
  it('nennt einen Mieter gleichen Familiennamens in einem anderen Haus nicht', () => {
    const z = ordneSchreibenZu(schreiben({ empfaenger: [{ vorname: 'Erna', nachname: 'Beispiel' }] }), [
      ziel('gruenleswiesen', { mieter: [{ vorname: 'Karl', nachname: 'Beispiel' }] }),
      ziel('lindenweg', { strasse: 'Lindenweg', hausnummer: '4', mieter: [{ vorname: 'Egon', nachname: 'Beispiel' }] }),
    ]);
    expect(z.treffer.map((t) => t.id)).toEqual(['gruenleswiesen']);
    expect(z.vorbelegt).toBeNull();
    // Mit genauem Empfaenger bleibt das andere Haus ein moeglicher Treffer:
    // dieselbe Person mit einem Vertrag dort (Verworfene Alternativen).
    const derselbe = ordneSchreibenZu(schreiben({ strasse: 'Lindenweg', hausnummer: '4' }), [ziel('ug')]);
    expect(derselbe.treffer.map((t) => [t.id, t.zeichen.anschrift])).toEqual([['ug', false]]);
  });

  it('nennt ein Schreiben an jemanden ohne Vertrag bei keinem Ziel', () => {
    const vormieterin = schreiben({ empfaenger: [{ vorname: 'Hanna', nachname: 'Vorher' }] });
    const z = ordneSchreibenZu(vormieterin, [ziel('ug'), ziel('eg', { beginn: '1982-10-01' }), ziel('og2', { beginn: '1997-01-14' })]);
    expect(z.treffer).toEqual([]);
    expect(z.vorbelegt).toBeNull();
  });

  /* Wer das Schreiben unterschrieben hat, steht in keinem Zeichen: ein
     Verwalter mit anderem Familiennamen aendert nichts. Das Schreiben traegt
     ihn gar nicht erst in die Zuordnung. */
  it('kennt keinen Unterzeichner', () => {
    expect(Object.keys(schreiben()).sort()).toEqual(['datum', 'empfaenger', 'hausnummer', 'stichtag', 'strasse']);
  });

  it('laesst ein Mietverhaeltnis aus, das vor dem Stichtag geendet hat', () => {
    const z = ordneSchreibenZu(schreiben(), [ziel('ausgezogen', { ende: '2018-12-31' }), ziel('laufend', { beginn: '2016-01-01' })]);
    expect(z.treffer.map((t) => t.id)).toEqual(['laufend']);
    expect(z.vorbelegt).toBe('laufend');
  });

  it('belegt nicht vor, wenn der Stichtag nicht nach dem Beginn liegt', () => {
    const z = ordneSchreibenZu(schreiben({ datum: '2013-03-05', stichtag: '2013-03-01' }), [ziel('ug')]);
    expect(z.treffer).toHaveLength(1);
    expect(z.vorbelegt).toBeNull();
  });

  it('belegt nicht vor ohne Stichtag', () => {
    const z = ordneSchreibenZu(schreiben({ stichtag: null }), [ziel('ug')]);
    expect(z.vorbelegt).toBeNull();
  });

  it('prueft den Stichtag gegen Beginn und Ende', () => {
    expect(stichtagImMietverhaeltnis('2019-07-01', { beginn: '2013-03-01', ende: null })).toBe(true);
    expect(stichtagImMietverhaeltnis('2019-07-01', { beginn: '2019-07-01', ende: null })).toBe(false);
    expect(stichtagImMietverhaeltnis('2019-07-01', { beginn: '2013-03-01', ende: '2019-06-30' })).toBe(false);
    expect(stichtagImMietverhaeltnis(null, { beginn: '2013-03-01', ende: null })).toBe(false);
  });
});

describe('Die Zeichen in den Worten der Belegseite', () => {
  const genau = { empfaenger: true, empfaenger_genau: true };
  const ungefaehr = { empfaenger: true, empfaenger_genau: false };
  const keiner = { empfaenger: false, empfaenger_genau: false };

  it('bleibt bei den vier Gruenden von bisher', () => {
    expect(grundAus({ anschrift: true, ...genau, datum: true })).toBe('mieter_und_wohnung');
    expect(grundAus({ anschrift: true, ...genau, datum: false })).toBe('mieter');
    expect(grundAus({ anschrift: false, ...genau, datum: true })).toBe('mieter');
    expect(grundAus({ anschrift: true, ...keiner, datum: true })).toBe('wohnung');
    // Alle drei, aber der Empfaenger nur ungefaehr: kein "Mieter und Einheit".
    expect(grundAus({ anschrift: true, ...ungefaehr, datum: true })).toBe('mieter');
  });

  it('sagt, was passt und was nicht', () => {
    expect(zeichensatz({ anschrift: true, ...genau, datum: true })).toBe('Anschrift, Empfänger und Datum passen.');
    expect(zeichensatz({ anschrift: true, ...genau, datum: false }))
      .toBe('Anschrift und Empfänger passen; das Schreiben liegt nicht nach dem Einzug.');
    expect(zeichensatz({ anschrift: true, ...keiner, datum: true }))
      .toBe('Anschrift und Datum passen; der Empfänger ist kein Mieter dieses Vertrags.');
  });

  it('sagt, wenn der Name des Empfaengers nur teilweise stimmt', () => {
    expect(zeichensatz({ anschrift: true, ...ungefaehr, datum: true }))
      .toBe('Anschrift und Datum passen; der Name des Empfängers stimmt nur teilweise mit einem Mieter dieses Vertrags überein.');
    expect(zeichensatz({ anschrift: true, ...ungefaehr, datum: false }))
      .toBe('Anschrift passt; der Name des Empfängers stimmt nur teilweise mit einem Mieter dieses Vertrags überein, '
        + 'das Schreiben liegt nicht nach dem Einzug.');
  });
});

// --- Woran es scheitert, Issue #741 -------------------------------------------
//
// Passt ein Schreiben zu keinem Mietverhaeltnis, nennt der Server das
// naechstliegende und je Merkmal beide Werte, in der Form aus ADR 0294.
// Lasse, 2026-10-05: lieber nachfragen als still uebergehen.

describe('Woran ein Schreiben ohne Mietverhaeltnis scheitert', () => {
  it('nennt beim fremden Namen beide Namen, den vom Schreiben und den im Bestand', () => {
    const vormieterin = schreiben({ empfaenger: [{ vorname: 'Hanna', nachname: 'Vorher' }] });
    expect(ordneSchreibenZu(vormieterin, [ziel('ug')]).treffer).toEqual([]);
    const e = naechstesMietverhaeltnis(vormieterin, [ziel('ug')]);
    expect(e).toEqual({
      antwort: 'nicht_sicher', kandidat: 'ug', kandidaten: [],
      abweichungen: [{ feld: 'empfaenger', gelesen: 'Hanna Vorher', bestand: 'Anna Beispiel, Bernd Muster' }],
      bestaetigt: ['anschrift', 'datum'], berichtigen: false, sonst: 'anderes_waehlen',
      satz: 'Kein Mietverhältnis passt sicher. Am nächsten liegt das von Anna Beispiel, Bernd Muster: '
        + 'Anschrift und Datum passen; der Empfänger „Hanna Vorher“ ist dort nicht Mieter '
        + '(eingetragen: Anna Beispiel, Bernd Muster).',
    });
  });

  /* Der Familienname allein, ohne Vornamen, ist ein ungefaehrer Empfaenger,
     und der zaehlt nur zusammen mit der Anschrift (`istTreffer`). Hier steht
     eine andere da: das Schreiben passt nicht, und beide Anschriften stehen
     in der Antwort. */
  it('nennt bei der anderen Anschrift beide Anschriften', () => {
    const anderswo = schreiben({
      strasse: 'Lindenweg', hausnummer: '4', plz: '70619', ort: 'Stuttgart', empfaenger: [{ vorname: null, nachname: 'Beispiel' }],
    });
    expect(ordneSchreibenZu(anderswo, [ziel('ug', { plz: '70619', ort: 'Stuttgart' })]).treffer).toEqual([]);
    const e = naechstesMietverhaeltnis(anderswo, [ziel('ug', { plz: '70619', ort: 'Stuttgart' })]);
    expect(e.antwort).toBe('nicht_sicher');
    expect(e.kandidat).toBe('ug');
    expect(e.abweichungen).toEqual([
      { feld: 'anschrift', gelesen: 'Lindenweg 4, 70619 Stuttgart', bestand: 'Gruenleswiesen 21, 70619 Stuttgart' },
      { feld: 'empfaenger', gelesen: 'Beispiel', bestand: 'Anna Beispiel, Bernd Muster' },
    ]);
    expect(e.bestaetigt).toEqual(['datum']);
    expect(e.satz).toContain('die Anschrift auf dem Schreiben ist „Lindenweg 4, 70619 Stuttgart“, '
      + 'die des Mietverhältnisses „Gruenleswiesen 21, 70619 Stuttgart“');
    expect(e.satz).toContain('der Empfänger „Beispiel“ stimmt nur teilweise mit dem Mieter überein');
  });

  it('nennt beim Datum vor dem Einzug beide Tage', () => {
    const frueh = schreiben({ strasse: 'Lindenweg', hausnummer: '4', datum: '2012-11-02', stichtag: '2013-01-01' });
    expect(ordneSchreibenZu(frueh, [ziel('ug')]).treffer).toEqual([]);
    const e = naechstesMietverhaeltnis(frueh, [ziel('ug')]);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'ug', bestaetigt: ['empfaenger'] });
    expect(e.abweichungen).toEqual([
      { feld: 'anschrift', gelesen: 'Lindenweg 4', bestand: 'Gruenleswiesen 21' },
      { feld: 'datum', gelesen: '2012-11-02', bestand: '2013-03-01' },
    ]);
    expect(e.satz).toContain('das Schreiben ist vom 02.11.2012, das Mietverhältnis beginnt am 01.03.2013');
  });

  it('sagt ausdruecklich, wenn keines nah liegt, mit Empfaenger und Anschrift vom Schreiben', () => {
    const fremd = schreiben({
      strasse: 'Nirgendwoweg', hausnummer: '7', plz: '70619', ort: 'Stuttgart', empfaenger: [{ vorname: 'Otto', nachname: 'Fremdling' }],
    });
    const e = naechstesMietverhaeltnis(fremd, [ziel('ug'), ziel('eg', { mieter: [{ vorname: 'Clara', nachname: 'Muster' }] })]);
    expect(e).toEqual({
      antwort: 'nicht_sicher', kandidat: null, kandidaten: [], abweichungen: [], bestaetigt: [], berichtigen: false,
      sonst: 'anderes_waehlen',
      satz: 'Kein Mietverhältnis liegt nah. Der Empfänger „Otto Fremdling“ ist bei keinem Ihrer Mietverhältnisse Mieter, '
        + 'und die Anschrift „Nirgendwoweg 7, 70619 Stuttgart“ ist bei keinem die des Mietverhältnisses.',
    });
  });

  /* Das Datum passt auf jedes Mietverhaeltnis, das vor dem Schreiben begann.
     Allein macht es keinen Kandidaten, sonst stuende jedes da. */
  it('nimmt das Datum allein nicht als Grund, ein Mietverhaeltnis zu nennen', () => {
    const fremd = schreiben({ strasse: 'Nirgendwoweg', hausnummer: '7', empfaenger: [{ vorname: 'Otto', nachname: 'Fremdling' }] });
    expect(naechstesMietverhaeltnis(fremd, [ziel('ug')]).kandidat).toBeNull();
  });

  /* Durchsicht zu #741: das Schreiben an die Vormieterin Vera Vorher vom
     26.03.2019 gehoert zur Wohnung X, deren heutiger Mieter erst 2020 einzog.
     Anna Alt wohnt seit 2012 im selben Haus. Das Datum passt nur bei ihr --
     und haette sie bis dahin zum Kandidaten gemacht. Das Datum entscheidet
     den Rang nicht: ohne Namenstreffer bleibt es bei "mehrere". */
  it('waehlt ohne Namenstreffer nicht ueber das Datum ein Mietverhaeltnis der Anschrift', () => {
    const vera = schreiben({ empfaenger: [{ vorname: 'Vera', nachname: 'Vorher' }] });
    const e = naechstesMietverhaeltnis(vera, [
      ziel('anna', { beginn: '2012-01-01', mieter: [{ vorname: 'Anna', nachname: 'Alt' }] }),
      ziel('x', { beginn: '2020-01-01', mieter: [{ vorname: 'Xaver', nachname: 'Neu' }] }),
    ]);
    expect(e).toMatchObject({ antwort: 'mehrere', kandidat: null, kandidaten: ['anna', 'x'], abweichungen: [] });
    expect(e.satz).toBe('Kein Mietverhältnis passt sicher, und 2 liegen gleich nah: bei jedem passt Anschrift; '
      + 'der Empfänger „Vera Vorher“ ist bei keinem davon Mieter.');
    // Auch "laeuft am Stichtag" entscheidet ohne Namen nicht.
    const mitEnde = naechstesMietverhaeltnis(vera, [
      ziel('anna', { beginn: '2012-01-01', mieter: [{ vorname: 'Anna', nachname: 'Alt' }] }),
      ziel('frueher', { beginn: '2010-01-01', ende: '2018-12-31', mieter: [{ vorname: 'Fritz', nachname: 'Frueher' }] }),
    ]);
    expect(mitEnde).toMatchObject({ antwort: 'mehrere', kandidaten: ['anna', 'frueher'] });
  });

  /* Wie `datumPasst`: nach dem Beginn, nicht am selben Tag; ohne Beginn passt
     es nicht. Der Satz behauptet deshalb nicht "vor dem Einzug". */
  it('sagt beim Datum mehrerer gleich naher nur, was stimmt', () => {
    const amTag = schreiben({ empfaenger: [{ vorname: 'Vera', nachname: 'Vorher' }], datum: '2013-03-01', stichtag: '2013-04-01' });
    const e = naechstesMietverhaeltnis(amTag, [ziel('a'), ziel('b', { beginn: null, mieter: [{ vorname: 'Clara', nachname: 'Muster' }] })]);
    expect(e.antwort).toBe('mehrere');
    expect(e.satz).toBe('Kein Mietverhältnis passt sicher, und 2 liegen gleich nah: bei jedem passt Anschrift; '
      + 'der Empfänger „Vera Vorher“ ist bei keinem davon Mieter; '
      + 'bei keinem davon ist ein Beginn vor dem 01.03.2013, dem Datum des Schreibens, eingetragen.');
    expect(e.satz).not.toContain('vor dem Einzug');
  });

  it('sagt bei der Suche in einem Objekt nur, was dort gesucht wurde', () => {
    const fremd = schreiben({ strasse: 'Nirgendwoweg', hausnummer: '7', empfaenger: [{ vorname: 'Otto', nachname: 'Fremdling' }] });
    expect(naechstesMietverhaeltnis(fremd, [ziel('ug')], [], { imObjekt: true }).satz)
      .toContain('Der Empfänger „Otto Fremdling“ ist bei keinem Mietverhältnis in diesem Objekt Mieter');
    expect(naechstesMietverhaeltnis(fremd, [], [], { imObjekt: true }).satz)
      .toBe('In diesem Objekt ist noch kein Mietverhältnis angelegt.');
  });

  it('nennt mehrere gleich nahe zur Wahl, mit dem Wert vom Schreiben', () => {
    const vormieterin = schreiben({ empfaenger: [{ vorname: 'Hanna', nachname: 'Vorher' }] });
    const e = naechstesMietverhaeltnis(vormieterin, [ziel('ug'), ziel('eg', { mieter: [{ vorname: 'Clara', nachname: 'Muster' }] })]);
    expect(e).toMatchObject({ antwort: 'mehrere', kandidat: null, kandidaten: ['ug', 'eg'], abweichungen: [] });
    expect(e.satz).toBe('Kein Mietverhältnis passt sicher, und 2 liegen gleich nah: bei jedem passen Anschrift und Datum; '
      + 'der Empfänger „Hanna Vorher“ ist bei keinem davon Mieter.');
  });

  /* Alle drei passen, aber das Mietverhaeltnis endete vor dem Stichtag: es
     liegt naeher als das des Nachmieters, bei dem nur Anschrift und Datum
     passen, und die Abweichung ist das Ende. */
  it('nennt das beendete Mietverhaeltnis mit dem Ende als Abweichung', () => {
    const e = naechstesMietverhaeltnis(schreiben(), [
      ziel('nachmieter', { beginn: '2019-01-01', mieter: [{ vorname: 'Clara', nachname: 'Muster' }] }),
      ziel('ausgezogen', { ende: '2018-12-31' }),
    ]);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: 'ausgezogen', bestaetigt: ['anschrift', 'empfaenger', 'datum'] });
    expect(e.abweichungen).toEqual([{ feld: 'ende', gelesen: '2019-07-01', bestand: '2018-12-31' }]);
    expect(e.satz).toContain('Anschrift, Empfänger und Datum passen; das Schreiben gilt ab dem 01.07.2019, '
      + 'das Mietverhältnis endet am 31.12.2018');
  });

  it('verweist auf den Vertrag, der noch nicht uebernommen ist, statt ein Mietverhaeltnis zu nennen', () => {
    const e = naechstesMietverhaeltnis(schreiben(), [ziel('eg', { mieter: [{ vorname: 'Clara', nachname: 'Muster' }] })], [ziel('vertrag')]);
    expect(e).toMatchObject({ antwort: 'nicht_sicher', kandidat: null, abweichungen: [] });
    expect(e.satz).toContain('Mietvertrag, der noch nicht übernommen ist');
  });

  it('sagt es ohne Mietverhaeltnis im Bestand', () => {
    expect(naechstesMietverhaeltnis(schreiben(), [])).toMatchObject({
      antwort: 'nicht_sicher', kandidat: null, satz: 'Es ist noch kein Mietverhältnis angelegt.',
    });
  });
});

describe('Der Stichtag einer reinen Bestaetigung', () => {
  it('nimmt den Stichtag vom Blatt, wo einer dasteht', () => {
    expect(stichtagDes({ giltAb: '2019-07-01', schreibenDatum: '2019-03-26', nurBestaetigung: false }))
      .toEqual({ stichtag: '2019-07-01', aus_schreiben: false });
  });

  /* Festlegung von Lasse vom 2026-09-29: eine Bestaetigung belegt, was an
     ihrem Tag galt, nicht seit wann. Kein Betrag auf ein frueheres Datum, als
     ein Blatt belegt. */
  it('nimmt bei einer Bestaetigung ohne Stichtag das Datum des Schreibens', () => {
    expect(stichtagDes({ giltAb: null, schreibenDatum: '2025-10-28', nurBestaetigung: true }))
      .toEqual({ stichtag: '2025-10-28', aus_schreiben: true });
    expect(STICHTAG_AUS_SCHREIBEN).toBe('Seit wann genau, sagt das Schreiben nicht.');
  });

  it('nimmt das Datum des Schreibens nie fuer eine Erhoehung ohne Stichtag', () => {
    expect(stichtagDes({ giltAb: null, schreibenDatum: '2019-03-26', nurBestaetigung: false }))
      .toEqual({ stichtag: null, aus_schreiben: false });
  });
});

describe('Was eine Bestaetigung aendert', () => {
  const vertrag = { kaltmiete_cent: 30_000, vorauszahlung_betriebskosten_cent: 5_000, vorauszahlung_heizkosten_cent: null };
  const erhoehung = { stichtag: '2019-07-01', neu: { kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null } };

  it('rechnet den Stand am Tag aus dem Vertrag und den Erhoehungen davor', () => {
    expect(geltendAm(vertrag, [erhoehung], '2025-10-28')).toEqual({ ...vertrag, kaltmiete_cent: 34_000 });
    expect(geltendAm(vertrag, [erhoehung], '2019-06-30')).toEqual(vertrag);
  });

  it('nimmt nur, was abweicht', () => {
    const bestaetigt = { kaltmiete_cent: 34_000, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null };
    expect(abweichendeBetraege(bestaetigt, geltendAm(vertrag, [erhoehung], '2025-10-28')))
      .toEqual({ kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: 9_500, vorauszahlung_heizkosten_cent: null });
  });

  it('nimmt einen vorher unbekannten Betrag als abweichend', () => {
    const unbekannt = { kaltmiete_cent: null, vorauszahlung_betriebskosten_cent: null, vorauszahlung_heizkosten_cent: null };
    expect(abweichendeBetraege({ ...unbekannt, kaltmiete_cent: 62_000 }, unbekannt).kaltmiete_cent).toBe(62_000);
  });
});


describe('Welche Stufe an einem Tag gilt', () => {
  const reihe = [
    { gueltig_ab: '2023-01-01', gueltig_bis: '2025-06-30', betrag_cent: 90_000 },
    { gueltig_ab: '2025-07-01', gueltig_bis: null, betrag_cent: 95_000 },
  ];

  it('nimmt die Stufe, deren Zeitraum den Tag enthaelt', () => {
    expect(giltAm(reihe, '2024-03-15')?.betrag_cent).toBe(90_000);
    expect(giltAm(reihe, '2025-07-01')?.betrag_cent).toBe(95_000);
  });

  it('nimmt die offene Stufe fuer jeden spaeteren Tag', () => {
    expect(giltAm(reihe, '2030-12-31')?.betrag_cent).toBe(95_000);
  });

  it('gibt nichts zurueck fuer einen Tag vor der ersten Stufe', () => {
    expect(giltAm(reihe, '2022-12-31')).toBeNull();
  });

  /* Der Fall, auf den es ankommt: ein Schreiben fuer ein Mietverhaeltnis, das
     laengst beendet ist. Eine Stufe mit Ende gilt danach nicht mehr, und "es
     gilt nichts" ist die richtige Auskunft — nicht "es gilt die letzte". */
  it('gibt nichts zurueck, wenn die letzte Stufe vor dem Tag geendet hat', () => {
    const beendet = [{ gueltig_ab: '2023-01-01', gueltig_bis: '2024-12-31', betrag_cent: 90_000 }];
    expect(giltAm(beendet, '2025-07-01')).toBeNull();
  });
});

describe('Der Mieter stimmt nicht zu', () => {
  const reihe = [
    { gueltig_ab: '2023-01-01', gueltig_bis: '2025-06-30', betrag_cent: 90_000 },
    { gueltig_ab: '2025-07-01', gueltig_bis: null, betrag_cent: 95_000 },
  ];

  /* "Es bleibt beim alten Preis": die Stufe faellt weg, und die vorige laeuft
     wieder offen weiter. */
  it('nimmt die Stufe heraus und oeffnet die vorige wieder', () => {
    const ohne = reiheOhneStufe(reihe, '2025-07-01');
    expect(ohne).toEqual([
      { gueltig_ab: '2023-01-01', gueltig_bis: null, betrag_cent: 90_000 },
    ]);
  });

  it('laesst eine spaetere Stufe die vorige wieder begrenzen', () => {
    const mitSpaeterer = [...reihe, { gueltig_ab: '2026-01-01', gueltig_bis: null, betrag_cent: 99_000 }];
    const ohne = reiheOhneStufe(mitSpaeterer, '2025-07-01');
    expect(ohne.map((s) => [s.gueltig_ab, s.gueltig_bis])).toEqual([
      ['2023-01-01', '2025-12-31'],
      ['2026-01-01', null],
    ]);
  });
});

describe('Eine Zahlung als stille Zustimmung', () => {
  it('bestaetigt, wenn genau der neue Betrag ankommt', () => {
    expect(zahlungBestaetigt(115_000, 110_000, 115_000)).toBe(true);
  });

  it('bestaetigt nicht, wenn der alte Betrag ankommt', () => {
    expect(zahlungBestaetigt(115_000, 110_000, 110_000)).toBe(false);
  });

  it('bestaetigt nicht bei irgendeinem anderen Betrag', () => {
    expect(zahlungBestaetigt(115_000, 110_000, 112_500)).toBe(false);
  });

  /* Schichtet die Anpassung nur zwischen Kaltmiete und Vorauszahlung um,
     bleibt die Gesamtmiete gleich. Dann beweist die Zahlung nichts, und eine
     Zustimmung daraus abzuleiten waere geraten. */
  it('bestaetigt nicht, wenn alt und neu dieselbe Summe ergeben', () => {
    expect(zahlungBestaetigt(110_000, 110_000, 110_000)).toBe(false);
  });

  it('bestaetigt nicht, wenn es keinen neuen Gesamtbetrag gibt', () => {
    expect(zahlungBestaetigt(null, 110_000, 110_000)).toBe(false);
  });
});

describe('Die Gesamtmiete aus den drei Betraegen', () => {
  it('zaehlt alle drei zusammen', () => {
    expect(gesamtCent({
      kaltmiete_cent: 90_000,
      vorauszahlung_betriebskosten_cent: 15_000,
      vorauszahlung_heizkosten_cent: 10_000,
    })).toBe(115_000);
  });

  it('zaehlt eine fehlende Vorauszahlung als nicht vorhanden', () => {
    expect(gesamtCent({
      kaltmiete_cent: 90_000,
      vorauszahlung_betriebskosten_cent: 15_000,
      vorauszahlung_heizkosten_cent: null,
    })).toBe(105_000);
  });

  /* Ohne Kaltmiete gibt es keine Gesamtmiete. Die beiden Vorauszahlungen
     allein ergeben nicht, was der Mieter ueberweist — und eine Zahlung
     dagegen zu halten waere ein Vergleich mit dem Falschen. */
  it('gibt nichts zurueck, wenn die Kaltmiete fehlt', () => {
    expect(gesamtCent({
      kaltmiete_cent: null,
      vorauszahlung_betriebskosten_cent: 15_000,
      vorauszahlung_heizkosten_cent: 10_000,
    })).toBeNull();
  });
});

// Was das Schreiben nicht nennt, bleibt wie es war. Seit ADR 0126.
//
// Eine Mietstufe traegt zwei Betraege: die Grundmiete und die sonstige Miete
// fuer Garage, Stellplatz oder einen zusaetzlichen Keller. Ein
// Mieterhoehungsschreiben nach § 558 BGB nennt nur die Grundmiete. Ohne diese
// Regel bekaeme die Garagenmiete ab dem Stichtag den Vorgabewert der Spalte,
// also null -- und der Vermieter saehe im Abgleich der Zahlungseingaenge Monat
// fuer Monat eine Abweichung, die es nicht gibt.
describe('Eine Erhoehung nimmt die Garagenmiete mit', () => {
  /* Die Spalte ist hier **freiwillig**, und das ist der Punkt: eine neue Stufe
     nennt sie meist nicht, eine bestehende hat sie immer. Ein Cast waere hier
     eine Luege ueber genau das, was geprueft wird. */
  type Mietstufe = {
    gueltig_ab: string;
    gueltig_bis: string | null;
    betrag_cent: number;
    sonstige_miete_cent?: number;
  };

  const bestand: Mietstufe[] = [
    { gueltig_ab: '2022-01-01', gueltig_bis: '2023-12-31', betrag_cent: 60_000, sonstige_miete_cent: 5_000 },
    { gueltig_ab: '2024-01-01', gueltig_bis: null, betrag_cent: 62_000, sonstige_miete_cent: 5_000 },
  ];
  const spalten = ['betrag_cent', 'sonstige_miete_cent'];

  it('uebernimmt, was die neue Stufe nicht nennt', () => {
    const neu: Mietstufe = { gueltig_ab: '2024-07-01', gueltig_bis: null, betrag_cent: 68_000 };
    const voll = ergaenzeAusGeltender(bestand, neu, spalten);
    expect(voll.betrag_cent).toBe(68_000);
    expect(voll.sonstige_miete_cent).toBe(5_000);
  });

  it('laesst stehen, was die neue Stufe selbst sagt', () => {
    // Nennt das Schreiben beide Betraege, gewinnt das Schreiben. Sonst waere
    // eine Anpassung der Garagenmiete nicht zu schreiben.
    const neu = {
      gueltig_ab: '2024-07-01', gueltig_bis: null, betrag_cent: 68_000, sonstige_miete_cent: 6_000,
    };
    expect(ergaenzeAusGeltender(bestand, neu, spalten).sonstige_miete_cent).toBe(6_000);
  });

  it('uebernimmt auch die Null, wenn es keine Garage gibt', () => {
    // Null ist ein Wert und kein fehlender: sie muss genauso mitwandern, sonst
    // stuende sie bei der naechsten Stufe undefiniert da.
    const ohne: Mietstufe[] = [{ gueltig_ab: '2024-01-01', gueltig_bis: null, betrag_cent: 62_000, sonstige_miete_cent: 0 }];
    const neu: Mietstufe = { gueltig_ab: '2024-07-01', gueltig_bis: null, betrag_cent: 68_000 };
    expect(ergaenzeAusGeltender(ohne, neu, spalten).sonstige_miete_cent).toBe(0);
  });

  it('erbt aus der Stufe, die am Stichtag gilt — nicht aus der letzten', () => {
    // Ein nachgereichtes Schreiben von vorletztem Jahr. Es erbt von der Stufe
    // seiner Zeit und nicht von der heutigen.
    const alt: Mietstufe[] = [
      { gueltig_ab: '2022-01-01', gueltig_bis: '2023-12-31', betrag_cent: 60_000, sonstige_miete_cent: 4_000 },
      { gueltig_ab: '2024-01-01', gueltig_bis: null, betrag_cent: 62_000, sonstige_miete_cent: 5_000 },
    ];
    const neu: Mietstufe = { gueltig_ab: '2023-06-01', gueltig_bis: null, betrag_cent: 61_000 };
    expect(ergaenzeAusGeltender(alt, neu, spalten).sonstige_miete_cent).toBe(4_000);
  });

  it('erfindet nichts, wenn am Stichtag keine Stufe gilt', () => {
    // Das beendete Mietverhaeltnis. Zu erben gibt es nichts.
    const beendet: Mietstufe[] = [{ gueltig_ab: '2020-01-01', gueltig_bis: '2021-12-31', betrag_cent: 55_000, sonstige_miete_cent: 3_000 }];
    const neu: Mietstufe = { gueltig_ab: '2024-07-01', gueltig_bis: null, betrag_cent: 68_000 };
    const voll = ergaenzeAusGeltender(beendet, neu, spalten);
    expect(voll.sonstige_miete_cent).toBeUndefined();
  });
});

// Seit dem 2026-09-23 wird eine Reihe abgeglichen und nicht mehr geloescht und
// neu geschrieben. Der Grund steht an den Stufen: an ihnen haengen seit
// Migration 0056 die Betraege fuer Garage und Keller, und das Neuschreiben
// nahm sie still mit. → ADR 0191
describe('Eine Reihe wird abgeglichen, nicht ersetzt', () => {
  const gespeichert = (id: string, ab: string, bis: string | null, betrag: number) => ({
    id, gueltig_ab: ab, gueltig_bis: bis, betrag_cent: betrag,
  });
  const gewuenscht = (ab: string, bis: string | null, betrag: number) => ({
    gueltig_ab: ab, gueltig_bis: bis, betrag_cent: betrag,
  });
  const spalten = ['betrag_cent'];

  it('tut nichts, wenn sich nichts aendert', () => {
    const plan = gleicheReiheAb(
      [gespeichert('a', '2023-01-01', null, 90_000)],
      [gewuenscht('2023-01-01', null, 90_000)],
      spalten,
    );
    expect(plan).toEqual({ loeschen: [], aendern: [], anlegen: [] });
  });

  /* Der Normalfall der Mieterhoehung. Die laufende Stufe bleibt dieselbe
     Zeile und wird nur geschlossen; die neue kommt dazu. Geloescht wird
     nichts — und darum geht es. */
  it('schliesst die laufende Stufe und legt die neue an, ohne zu loeschen', () => {
    const plan = gleicheReiheAb(
      [gespeichert('a', '2023-01-01', null, 90_000)],
      reiheMitStufe([gewuenscht('2023-01-01', null, 90_000)], gewuenscht('2025-07-01', null, 95_000)),
      spalten,
    );
    expect(plan.loeschen).toEqual([]);
    expect(plan.aendern).toEqual([{ id: 'a', felder: { gueltig_bis: '2025-06-30' } }]);
    expect(plan.anlegen).toEqual([gewuenscht('2025-07-01', null, 95_000)]);
  });

  it('aendert eine Stufe zum selben Stichtag an Ort und Stelle', () => {
    const plan = gleicheReiheAb(
      [gespeichert('a', '2025-07-01', null, 95_000)],
      [gewuenscht('2025-07-01', null, 93_000)],
      spalten,
    );
    expect(plan).toEqual({
      loeschen: [], aendern: [{ id: 'a', felder: { betrag_cent: 93_000 } }], anlegen: [],
    });
  });

  /* Der Mieter stimmt nicht zu, es bleibt beim alten Preis: die Stufe faellt,
     die vorige laeuft wieder offen. */
  it('loescht nur die Stufe, deren Stichtag fehlt, und verlaengert die vorige', () => {
    const plan = gleicheReiheAb(
      [gespeichert('a', '2023-01-01', '2025-06-30', 90_000), gespeichert('b', '2025-07-01', null, 95_000)],
      reiheOhneStufe([gewuenscht('2023-01-01', '2025-06-30', 90_000), gewuenscht('2025-07-01', null, 95_000)], '2025-07-01'),
      spalten,
    );
    expect(plan.loeschen).toEqual(['b']);
    expect(plan.aendern).toEqual([{ id: 'a', felder: { gueltig_bis: null } }]);
    expect(plan.anlegen).toEqual([]);
  });

  /* Die Datenbank prueft nach jeder Anweisung, dass sich keine zwei Stufen
     ueberschneiden. Wer eine Stufe verlaengert, bevor die naechste verkuerzt
     ist, laeuft in diese Pruefung. */
  it('verkuerzt, bevor es verlaengert', () => {
    const plan = gleicheReiheAb(
      [
        gespeichert('a', '2020-01-01', '2021-12-31', 80_000),
        gespeichert('x', '2022-01-01', '2022-12-31', 85_000),
        gespeichert('b', '2023-01-01', null, 90_000),
      ],
      [
        gewuenscht('2020-01-01', '2022-12-31', 80_000),
        gewuenscht('2023-01-01', '2024-12-31', 90_000),
        gewuenscht('2025-01-01', null, 95_000),
      ],
      spalten,
    );
    expect(plan.loeschen).toEqual(['x']);
    expect(plan.aendern.map((a) => a.id)).toEqual(['b', 'a']);
    expect(plan.anlegen.map((s) => s.gueltig_ab)).toEqual(['2025-01-01']);
  });

  /* Wer eine Erhoehung zuruecknimmt und dabei nur die Grundmiete nennt, laesst
     die sonstige Miete stehen. Vorher fiel sie auf den Vorgabewert der Spalte. */
  it('schreibt nur Spalten, die die gewuenschte Stufe nennt', () => {
    const plan = gleicheReiheAb(
      [{ ...gespeichert('a', '2025-07-01', null, 95_000), sonstige_miete_cent: 5_000 }],
      [gewuenscht('2025-07-01', null, 93_000)],
      ['betrag_cent', 'sonstige_miete_cent'],
    );
    expect(plan.aendern).toEqual([{ id: 'a', felder: { betrag_cent: 93_000 } }]);
  });

  it('haelt eine Zahl als Text fuer dieselbe Zahl', () => {
    const plan = gleicheReiheAb(
      [{ id: 'a', gueltig_ab: '2023-01-01', gueltig_bis: null, betrag_cent: '90000' }],
      [gewuenscht('2023-01-01', null, 90_000)],
      spalten,
    );
    expect(plan.aendern).toEqual([]);
  });
});

describe('Eine neue Stufe erbt die Betraege fuer Garage und Keller', () => {
  const alt = [
    { id: 'a', gueltig_ab: '2022-01-01', gueltig_bis: '2023-12-31' },
    { id: 'b', gueltig_ab: '2024-01-01', gueltig_bis: null },
  ];
  const betraege = [
    { mietsache_id: 'garage', stufe_id: 'a', betrag_cent: 4_000 },
    { mietsache_id: 'garage', stufe_id: 'b', betrag_cent: 5_000 },
    { mietsache_id: 'keller', stufe_id: 'b', betrag_cent: 2_000 },
  ];

  it('von der Stufe, die am Stichtag galt, fuer jede Sache', () => {
    expect(geerbteBetraege(alt, [{ id: 'n', gueltig_ab: '2025-07-01' }], betraege)).toEqual([
      { mietsache_id: 'garage', stufe_id: 'n', betrag_cent: 5_000 },
      { mietsache_id: 'keller', stufe_id: 'n', betrag_cent: 2_000 },
    ]);
  });

  it('von der Stufe ihrer Zeit, nicht von der letzten', () => {
    expect(geerbteBetraege(alt, [{ id: 'n', gueltig_ab: '2023-06-01' }], betraege)).toEqual([
      { mietsache_id: 'garage', stufe_id: 'n', betrag_cent: 4_000 },
    ]);
  });

  it('nichts, wenn am Stichtag keine Stufe galt', () => {
    expect(geerbteBetraege(alt, [{ id: 'n', gueltig_ab: '2021-01-01' }], betraege)).toEqual([]);
  });
});

// Die Erfassungsmaske schickt die sonstige Miete je Stufe, nicht am
// Mietverhaeltnis. Bis zum 2026-09-23 sah der Notbehelf aus ADR 0181 nur das
// Feld am Mietverhaeltnis, und jedes Speichern der Maske liess die Sache weg.
describe('Die sonstige Miete aus den alten Feldern', () => {
  it('nimmt den Betrag je Stufe, wo die Stufe ihn nennt', () => {
    const je = sonstigeMieteJeStichtag({
      kaltmieten: [
        { gueltig_ab: '2023-01-01', sonstige_miete_cent: 5_000 },
        { gueltig_ab: '2025-01-01', sonstige_miete_cent: 6_000 },
      ],
    }, ['2023-01-01', '2025-01-01']);
    expect([...je!]).toEqual([['2023-01-01', 5_000], ['2025-01-01', 6_000]]);
  });

  it('nimmt den Betrag am Mietverhaeltnis fuer jede Stufe, die keinen nennt', () => {
    const je = sonstigeMieteJeStichtag({
      sonstige_miete_cent: 4_500,
      kaltmieten: [{ gueltig_ab: '2023-01-01' }, { gueltig_ab: '2025-01-01', sonstige_miete_cent: 6_000 }],
    }, ['2023-01-01', '2025-01-01']);
    expect([...je!]).toEqual([['2023-01-01', 4_500], ['2025-01-01', 6_000]]);
  });

  it('sagt nichts, wenn die Eingabe nichts sagt', () => {
    expect(sonstigeMieteJeStichtag({ kaltmieten: [{ gueltig_ab: '2023-01-01' }] }, ['2023-01-01'])).toBeNull();
  });

  it('haelt die Null fuer eine Aussage', () => {
    const je = sonstigeMieteJeStichtag({ sonstige_miete_cent: 0 }, ['2023-01-01']);
    expect([...je!]).toEqual([['2023-01-01', 0]]);
  });
});
