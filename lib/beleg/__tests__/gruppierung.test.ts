// Tests zur Gruppierung.
//
// Der Anlass steht im Kopf von gruppierung.ts: 124 Aufnahmen sind 60
// Dokumente. Wer sie einzeln durch die Extraktion schickt, bekommt aus einer
// dreiseitigen Rechnung drei Rechnungen, von denen zwei keinen Gesamtbetrag
// haben.

import { describe, expect, it } from 'vitest';
import {
  gruppiere, seitenangabe, kennung, wohnungskennung, gehoertDazu, artenVertraeglich,
  grussAufLetzterSeite, SEITENWECHSEL, type Offenes,
} from '@/lib/beleg/gruppierung';

const blatt = (name: string, text: string | null, zeit?: string) => ({
  name, seitentext: text, aufnahmezeit: zeit ?? null,
});

describe('Die Seitenangabe', () => {
  it('liest die ueblichen Schreibweisen', () => {
    expect(seitenangabe('... Seite 2 von 3 ...')).toEqual({ seite: 2, von: 3 });
    expect(seitenangabe('Seite 1/4')).toEqual({ seite: 1, von: 4 });
    expect(seitenangabe('Blatt 2 von 2')).toEqual({ seite: 2, von: 2 });
    expect(seitenangabe('Page 3 of 5')).toEqual({ seite: 3, von: 5 });
  });

  it('liest nichts ohne das Wort davor', () => {
    // Gemessen: ein blosses n/m traf im eigenen Bestand Tabellennummern und
    // Betraege. Von 91 vermeintlichen Treffern waren zwei erfunden, darunter
    // "95456/10877". Ein erfundener Treffer klebt zwei fremde Dokumente
    // zusammen und ist teurer als ein verpasster.
    expect(seitenangabe('Position 12/27')).toBeNull();
    expect(seitenangabe('95456/10877')).toBeNull();
    expect(seitenangabe('Rechnung 2025/004711')).toBeNull();
  });

  it('weist unplausible Zahlen ab', () => {
    expect(seitenangabe('Seite 3 von 2')).toBeNull();
    expect(seitenangabe('Seite 0 von 4')).toBeNull();
    expect(seitenangabe('Seite 5 von 999')).toBeNull();
  });

  it('kommt mit fehlendem Text zurecht', () => {
    expect(seitenangabe(null)).toBeNull();
    expect(seitenangabe('')).toBeNull();
  });
});

describe('Die Kennung', () => {
  it('liest die Rechnungsnummer mit Wort davor', () => {
    expect(kennung('Rechnungsnummer: 2025-004711')).toBe('2025-004711');
    expect(kennung('Rechnungs-Nr. AB/123-9')).toBe('ab/123-9');
    expect(kennung('Belegnummer 7788990')).toBe('7788990');
  });

  it('liest nichts ohne das Wort davor', () => {
    expect(kennung('2025-004711 steht einfach so da')).toBeNull();
  });
});

describe('Ein mehrseitiger Beleg mit Seitenangaben', () => {
  const drei = [
    blatt('a.jpg', 'Stadtwerke ... Seite 1 von 3'),
    blatt('b.jpg', '... Seite 2 von 3'),
    blatt('c.jpg', '... Seite 3 von 3'),
  ];

  it('wird zu einer Gruppe in Leserichtung', () => {
    const g = gruppiere(drei);
    expect(g).toHaveLength(1);
    expect(g[0].dateien).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(g[0].grund).toBe('seitenangabe');
    expect(g[0].vollstaendig).toBe(true);
  });

  it('meldet, wenn eine Seite fehlt', () => {
    const g = gruppiere([drei[0], drei[1]]);
    expect(g[0].vollstaendig).toBe(false);
    expect(g[0].befund).toContain('3 Seiten an, erfasst sind 2');
  });

  it('meldet, wenn der Anfang fehlt', () => {
    const g = gruppiere([drei[2]]);
    expect(g[0].vollstaendig).toBe(false);
    expect(g[0].befund).toContain('Seiten davor');
  });

  it('trennt zwei Dokumente, die beide bei Seite 1 anfangen', () => {
    const g = gruppiere([...drei, blatt('d.jpg', '... Seite 1 von 2'), blatt('e.jpg', '... Seite 2 von 2')]);
    expect(g).toHaveLength(2);
    expect(g[1].dateien).toEqual(['d.jpg', 'e.jpg']);
  });
});

describe('Ein Blatt ohne Seitenangabe', () => {
  it('kommt zur offenen Gruppe, wenn dort noch Seiten erwartet werden', () => {
    const g = gruppiere([
      blatt('a.jpg', 'Seite 1 von 3'),
      blatt('b.jpg', 'kein Hinweis'),
      blatt('c.jpg', 'auch keiner'),
    ]);
    expect(g).toHaveLength(1);
    expect(g[0].dateien).toHaveLength(3);
  });

  it('bleibt sonst fuer sich', () => {
    const g = gruppiere([blatt('a.jpg', 'irgendwas'), blatt('b.jpg', 'etwas anderes')]);
    expect(g).toHaveLength(2);
    expect(g.every((x) => x.grund === 'einzeln')).toBe(true);
  });
});

describe('Die wiederholte Rechnungsnummer', () => {
  it('haelt zwei Blaetter zusammen, die keine Seitenangabe tragen', () => {
    const g = gruppiere([
      blatt('a.jpg', 'Elektro Meier\nRechnungsnummer: AB-4711\nPosten ...'),
      blatt('b.jpg', 'Fortsetzung\nRechnungsnummer: AB-4711\nSumme ...'),
    ]);
    expect(g).toHaveLength(1);
    expect(g[0].grund).toBe('kennung');
  });

  it('trennt bei einer anderen Nummer, auch mitten in einer offenen Gruppe', () => {
    const g = gruppiere([
      blatt('a.jpg', 'Rechnungsnummer: AB-4711\nSeite 1 von 3'),
      blatt('b.jpg', 'Rechnungsnummer: CD-9999\nganz anderer Beleg'),
    ]);
    expect(g).toHaveLength(2);
    expect(g[0].vollstaendig).toBe(false);
    expect(g[0].befund).toContain('3 Seiten an, erfasst sind 1');
  });
});

describe('Der Aufnahmeabstand', () => {
  // Gemessen am eigenen Bestand: Median 5 Sekunden, 90 Prozent unter 9.
  // Zwischen "naechste Seite" und "naechstes Dokument" liegt keine Luecke. Das
  // Merkmal ist deshalb standardmaessig aus.
  const zwei = [blatt('a.jpg', 'x', '2026-09-01T19:50:26'), blatt('b.jpg', 'y', '2026-09-01T19:50:31')];

  it('klebt standardmaessig nichts zusammen', () => {
    expect(gruppiere(zwei)).toHaveLength(2);
  });

  it('greift nur, wenn er ausdruecklich eingeschaltet wird', () => {
    expect(gruppiere(zwei, { abstandSekunden: 30 })).toHaveLength(1);
  });

  it('trennt auch eingeschaltet, wenn der Abstand zu gross ist', () => {
    expect(gruppiere(zwei, { abstandSekunden: 2 })).toHaveLength(2);
  });
});

describe('Randfaelle', () => {
  it('kommt mit einer leeren Liste zurecht', () => {
    expect(gruppiere([])).toEqual([]);
  });

  it('behaelt die Reihenfolge der Eingabe bei', () => {
    const g = gruppiere([blatt('z.jpg', null), blatt('a.jpg', null)]);
    expect(g.map((x) => x.dateien[0])).toEqual(['z.jpg', 'a.jpg']);
  });

  it('schliesst eine Gruppe ab, sobald die letzte angekuendigte Seite da ist', () => {
    const g = gruppiere([
      blatt('a.jpg', 'Seite 1 von 2'),
      blatt('b.jpg', 'Seite 2 von 2'),
      blatt('c.jpg', 'noch ein Blatt ohne alles'),
    ]);
    expect(g).toHaveLength(2);
    expect(g[0].dateien).toEqual(['a.jpg', 'b.jpg']);
  });
});

// --- Blatt fuer Blatt, im Serverweg -----------------------------------------
//
// `gehoertDazu()` entscheidet fuer ein einzelnes Blatt, ob es an das Dokument
// davor gehoert. Die Texte hier sind dem Mietvertrag und dem
// Erhoehungsschreiben vom 2026-09-11 nachgebildet, an denen die Merkmale
// gemessen wurden. Jede Probe steht mit ihrem Gegenfall.

const FUSS = 'Mietvertrag des Verlags fuer Hausbesitzer GmbH, Stuttgart. Version 07/2009';

function offen(seiten: string[], zusatz: Partial<Offenes> = {}): Offenes {
  return { seiten, seitenErwartet: null, kennung: null, wohnung: null, ...zusatz };
}

describe('Die Seitenangabe entscheidet allein', () => {
  it('schliesst an, wenn sie die naechste erwartete Seite nennt', () => {
    const a = gehoertDazu(offen(['Seite 1 von 11'], { seitenErwartet: 11 }), 'Seite 2 von 11');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('seitenangabe');
    expect(a.seite).toBe(2);
    expect(a.seitenErwartet).toBe(11);
  });

  it('trennt und sagt es, wenn Blaetter dazwischen fehlen', () => {
    const a = gehoertDazu(offen(['Seite 1 von 11'], { seitenErwartet: 11 }), 'Seite 5 von 11');
    expect(a.anschluss).toBe(false);
    expect(a.seite).toBe(5);
    expect(a.befund).toContain('Seite 5 von 11');
    expect(a.befund).toContain('erwartet war Seite 2');
  });

  it('trennt bei "Seite 1 von n", auch mitten in einem offenen Dokument', () => {
    // Zwei Vertraege hintereinander fotografiert. Der zweite faengt an, der
    // erste ist unvollstaendig — das ist eine Auskunft und kein Grund, sie
    // zusammenzukleben.
    const a = gehoertDazu(offen([`Seite 1 von 11\n${FUSS}`], { seitenErwartet: 11 }), `Seite 1 von 11\n${FUSS}`);
    expect(a.anschluss).toBe(false);
    expect(a.trenngrund).toBe('eigener_anfang');
    expect(a.seitenErwartet).toBe(11);
  });

  it('schlaegt die Fusszeile, wenn beide da sind und die Angabe nicht passt', () => {
    const a = gehoertDazu(offen([`Seite 1 von 11\n${FUSS}`], { seitenErwartet: 11 }), `Seite 7 von 11\n${FUSS}`);
    expect(a.anschluss).toBe(false);
  });
});

describe('Die wiederholte Fusszeile', () => {
  it('traegt ein Blatt ohne Seitenangabe', () => {
    const a = gehoertDazu(offen([`Erste Seite\n${FUSS}`]), `Zweite Seite\n${FUSS}`);
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('fusszeile');
    expect(a.seite).toBe(2);
  });

  it('uebergeht eine kurze Zeile, die nur eine Zahl ist', () => {
    // Ohne diese Schranke wuerde eine blosse Blattnummer unten rechts zwei
    // fremde Dokumente desselben Vordrucks zusammenkleben. Bewusst ohne das
    // Wort "Seite": sonst liest seitenangabe() daraus eine Angabe, und zwar
    // ueber den Zeilenumbruch hinweg.
    const a = gehoertDazu(offen(['Erste Zeile\n2 / 11']), 'Zweite Zeile\n3 / 11');
    expect(a.anschluss).toBe(false);
    expect(a.trenngrund).toBe('ohne_merkmal');
  });

  it('traegt nicht gegen eine andere Kennung', () => {
    // Zwei Rechnungen desselben Lieferanten sehen unten gleich aus.
    const eins = offen([`Rechnungsnummer 2024-118\n${FUSS}`], { kennung: '2024-118' });
    const a = gehoertDazu(eins, `Rechnungsnummer 2024-119\n${FUSS}`);
    expect(a.anschluss).toBe(false);
    expect(a.trenngrund).toBe('andere_kennung');
  });
});

describe('Die Gliederung laeuft ueber die Blattgrenze', () => {
  it('schliesst an, wenn die Paragraphenfolge weiterlaeuft', () => {
    const a = gehoertDazu(offen(['# § 2 Mietzeit\nDas Mietverhaeltnis beginnt am 1.6.2010.']), '# § 3 Miete\nDie Miete betraegt monatlich');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('gliederung');
  });

  it('laesst dasselbe Kapitel weiterlaufen', () => {
    const a = gehoertDazu(offen(['# § 3 Miete\nDie Miete betraegt']), '# § 3 Miete (Fortsetzung)\n2. Betriebskosten');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('gliederung');
  });

  it('trennt, wenn das Blatt bei Paragraph eins anfaengt', () => {
    const a = gehoertDazu(offen(['# § 24 Sonstige Vereinbarungen']), '# § 1 Mietsache\nVermietet werden');
    expect(a.anschluss).toBe(false);
    expect(a.trenngrund).toBe('ohne_merkmal');
  });

  it('zaehlt einen Gesetzesverweis im Fliesstext nicht mit', () => {
    // "§ 545 BGB" mitten im Satz ist kein Kapitel dieses Blattes. Ohne diese
    // Trennung waere jede Nummer zwischen 1 und 99 ein Merkmal.
    const a = gehoertDazu(offen(['# § 9 Benutzung\nDie Regelung des § 545 BGB wird ausgeschlossen.']), 'Auf die Vorschriften der §§ 540 u. 553 BGB wird hingewiesen.');
    expect(a.anschluss).toBe(false);
  });
});

describe('Der abgebrochene Satz', () => {
  it('schliesst ein Blatt an, das mitten im Wort weitergeht', () => {
    const a = gehoertDazu(offen(['§ 4 Aufrechnung, Minderung, Zu-']), 'rueckbehaltungsrecht an der Miete nur ausueben');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('satzabbruch');
  });

  it('schliesst an, wenn der Satz ohne Satzzeichen aufhoert', () => {
    const a = gehoertDazu(offen(['Der Mieter haftet fuer alle Schaeden, die im Zusammenhang mit']), 'diesen Anlagen entstehen, soweit er sie verschuldet hat.');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('satzabbruch');
  });

  it('trennt, wenn der Satz davor sauber endet und das Blatt gross anfaengt', () => {
    const a = gehoertDazu(offen(['Das ist das Ende des Dokuments.']), 'Ein neues Dokument beginnt hier.');
    expect(a.anschluss).toBe(false);
  });
});

describe('Der Briefschluss ohne eigene Anrede', () => {
  const seiteEins = 'Erika und Max Mustermann GbR\nMietzinserhoehung zum 01. Juli 2025\n'
    + 'Sehr geehrte Frau Frey, sehr geehrter Herr Fleischer\ndie Preise am Wohnungsmarkt haben sich entwickelt.';
  const seiteZwei = 'Die beiliegende Zweitschrift dieses Schreibens dient als Zustimmungserklaerung.\n'
    + 'Freundliche Gruesse\nLisa Mustermann\nEinverstanden\nDatum: 23.5.2025';

  it('haengt die Zustimmungsseite an das Schreiben davor', () => {
    // Ohne dieses Merkmal wird die Seite ein eigenes Informationsblatt, und das
    // Datum der Zustimmung geht verloren. Gemessen am 2026-09-11.
    const a = gehoertDazu(offen([seiteEins]), seiteZwei);
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('briefschluss');
    expect(a.seite).toBe(2);
  });

  it('trennt, wenn das Blatt seine eigene Anrede traegt', () => {
    const eigenerBrief = 'Sehr geehrte Frau Frey\nhiermit kuendigen wir.\nFreundliche Gruesse';
    expect(gehoertDazu(offen([seiteEins]), eigenerBrief).anschluss).toBe(false);
  });

  it('trennt, wenn davor gar kein Brief stand', () => {
    expect(gehoertDazu(offen(['Rechnung ueber 340,00 Euro']), seiteZwei).anschluss).toBe(false);
  });
});

describe('Die Kopie neben dem Original', () => {
  const rechnung = 'Konzmann Haustechnik GmbH Stuttgart Wartung der Heizungsanlage jaehrliche '
    + 'Ueberpruefung Brennerreinigung Abgasmessung Ersatzteile Dichtungen Arbeitszeit Anfahrt '
    + 'Nettobetrag Umsatzsteuer Bruttobetrag Zahlungsziel vierzehn Tage ohne Abzug Bankverbindung';

  it('wird nicht zur zweiten Seite', () => {
    // Der benannte offene Punkt aus ADR 0058: IMG_9496 traegt den Vermerk
    // "KOPIE" und ist dieselbe Rechnung wie IMG_9495, direkt daneben
    // fotografiert.
    const a = gehoertDazu(offen([rechnung]), `KOPIE ${rechnung}`);
    expect(a.anschluss).toBe(false);
    expect(a.trenngrund).toBe('duplikat');
    expect(a.befund).toContain('Kopie');
  });

  it('haelt zwei wirklich verschiedene Blaetter auseinander', () => {
    const andere = 'Stadtwerke Stuttgart Grundgebuehr Wasser Abwasser Niederschlagswasser '
      + 'Zaehlernummer Ablesung Verbrauch Kubikmeter Abschlag monatlich Jahresrechnung Guthaben';
    expect(gehoertDazu(offen([rechnung]), andere).trenngrund).not.toBe('duplikat');
  });
});

describe('Ohne Text und ohne Merkmal', () => {
  it('schliesst nichts an', () => {
    expect(gehoertDazu(offen(['Irgendein Blatt']), null).anschluss).toBe(false);
    expect(gehoertDazu(offen(['Irgendein Blatt']), '   ').trenngrund).toBe('ohne_merkmal');
  });

  it('schliesst das erste Blatt eines Stapels nicht an ein leeres Dokument an', () => {
    expect(gehoertDazu(offen([]), 'Das erste Blatt').anschluss).toBe(false);
  });
});

// --- Der Riegel gegen sechs zusammengeklebte Abrechnungen, ADR 0098 ---------
//
// Der Vermieter laedt je Wohnung eine Betriebskostenabrechnung hoch. Sechs
// Blaetter desselben Hauses tragen dieselbe Anschrift, dieselben Kostenarten
// und sehr wahrscheinlich dieselbe Fusszeile — sie unterscheiden sich in der
// Wohnungsspalte und sonst kaum.
//
// Ohne dieses Merkmal gibt es zwei Ausgaenge, und beide sind falsch: die
// Aehnlichkeitsprobe meldet fuenfmal eine Kopie, wo keine ist, oder die
// Fusszeile traegt und fuenf Wohnungen verschwinden still in einem
// zusammengefuehrten Dokument. Der zweite ist der gefaehrliche, weil das
// Ergebnis fuer sich plausibel bleibt.

const ABRECHNUNG = 'Betriebskostenabrechnung 2023 Teststrasse 12\n'
  + 'Muellbeseitigung 1.284,60 Grundsteuer 2.400,00 Wohnflaeche Gesamtflaeche 340,50\n';
const FUSSZEILE = 'Hausverwaltung Beispiel GbR, Teststrasse 1, Amtsgericht Teststadt HRB 12345';

/** Ein Blatt mit Kopf, Wohnungszeile und der gemeinsamen Fusszeile ganz unten. */
function abrechnungFuer(wohnung: string, kopf = ABRECHNUNG): string {
  return `${kopf}Wohnung Nr. ${wohnung}\n${FUSSZEILE}`;
}

describe('Eine andere Wohnung trennt', () => {
  it('liest die ueblichen Schreibweisen', () => {
    expect(wohnungskennung('Wohnung Nr. 3')).toBe('3');
    expect(wohnungskennung('Whg. 12')).toBe('12');
    expect(wohnungskennung('Whg 7a')).toBe('7a');
    expect(wohnungskennung('Nutzer 04')).toBe('04');
    expect(wohnungskennung('Mieteinheit: 118')).toBe('118');
  });

  it('liest nichts, wo nichts steht', () => {
    expect(wohnungskennung('Betriebskostenabrechnung 2023')).toBeNull();
    expect(wohnungskennung(null)).toBeNull();
  });

  it('die gemeinsame Fusszeile wuerde ohne den Riegel tragen', () => {
    // Die Gegenprobe, und sie ist der Grund fuer den ganzen Abschnitt. Ohne
    // die Wohnungszeile schliesst Blatt 2 an Blatt 1 an — und damit
    // verschwaenden fuenf Wohnungen in einem zusammengefuehrten Dokument.
    const ohneWohnung = `${ABRECHNUNG}${FUSSZEILE}`;
    const a = gehoertDazu(offen([ohneWohnung]), ohneWohnung.replace('2023', '2023 Blatt zwei'));
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('fusszeile');
  });

  it('schlaegt die Fusszeile', () => {
    const a = gehoertDazu(offen([abrechnungFuer('1')], { wohnung: '1' }), abrechnungFuer('2'));
    expect(a.anschluss).toBe(false);
    expect(a.trenngrund).toBe('andere_wohnung');
  });

  it('schlaegt auch die Aehnlichkeitsprobe', () => {
    // Zwei Abrechnungen desselben Hauses sind fast textgleich. Ohne den
    // Widerspruch meldete das Produkt "Kopie", und das waere eine
    // Falschaussage ueber korrekt hochgeladene Blaetter.
    expect(gehoertDazu(offen([abrechnungFuer('1')], { wohnung: '1' }), abrechnungFuer('2')).trenngrund)
      .not.toBe('duplikat');
  });

  it('trennt NICHT, wenn nur eines der beiden Blaetter eine Wohnung nennt', () => {
    // Die sichere Richtung, und sie ist Absicht. Seite 2 einer Abrechnung
    // wiederholt die Wohnung oft nicht. Ein zu viel getrenntes Dokument sieht
    // der Vermieter; ein zu viel zusammengeklebtes sieht niemand.
    const zweiteSeite = `Aufteilung der Heizkosten nach Verbrauch\n${FUSSZEILE}`;
    const a = gehoertDazu(offen([abrechnungFuer('1')], { wohnung: '1' }), zweiteSeite);
    expect(a.trenngrund).not.toBe('andere_wohnung');
    expect(a.anschluss).toBe(true);
  });

  it('trennt NICHT bei derselben Wohnung', () => {
    const weiter = `Heizkostenaufstellung Verbrauch kWh\nWohnung Nr. 1\n${FUSSZEILE}`;
    const a = gehoertDazu(offen([abrechnungFuer('1')], { wohnung: '1' }), weiter);
    expect(a.trenngrund).not.toBe('andere_wohnung');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('fusszeile');
  });
});

// --- Dokumentgrenzen, ADR 0218 ----------------------------------------------
//
// Nachgebaut aus der Einrichtung vom 2026-09-29 (Issue #460). Drei Dateien
// hingen dort an fremden Dateien, alle drei falsch. Die Texte folgen den echten
// Seitentexten in Aufbau, Randaufdruck, Grussformel und Schreibweise; Namen und
// Anschriften sind erfunden (ADR 0018). Jeder Fall hier schloss mit der Fassung
// vor ADR 0218 an.

/** Mehrere Seiten einer Datei, wie der Server sie zu einem Text setzt. */
const alsDatei = (seiten: string[]): string => seiten.join(`\n${SEITENWECHSEL}\n`);

/** Ein einseitiges Schreiben an das Nachlassgericht: Anrede, Gruss, Name, Anlage. */
const SCHREIBEN_AN_GERICHT = [
  'Az. 1 VI 100/25',
  'Erika Beispiel GbR • Musterweg 3 • 12345 Musterstadt',
  'Amtsgericht Musterstadt\nNachlassgericht',
  'Musterstadt, 12.05.2025',
  '# Mietverhältnis Beispielweg 21',
  'Sehr geehrte Damen und Herren,',
  'in der oben genannten Sache bitte ich um Hinweise zum weiteren Vorgehen.',
  'Freundliche Grüße',
  'Erika Beispiel',
  'Anlage: Kopie Mietvertrag Anna Meier, Beispielweg 21, 12345 Musterstadt',
].join('\n\n');

/**
 * Ein zehnseitiger Mietvertrag in einer Datei, alter Vordruck: keine Anrede,
 * keine Seitenangabe, nur Blattnummern — und auf Seite 6 das "einverstanden",
 * das bis zum 2026-09-29 als Gruss galt.
 */
const ZEHNSEITIGER_VERTRAG = alsDatei(Array.from({ length: 10 }, (_, i) => {
  const nr = i + 1;
  if (nr === 1) {
    return '# Mietvertrag\n\nZwischen Erika Beispiel als Vermieter\n\nund Anna Meier als Mieter\n\n'
      + 'wird folgender Mietvertrag geschlossen:\n\n# § 1 Mieträume\n\n'
      + 'Vermietet werden im Hause Beispielweg 21 die Räume im 2. OG.\n\nNachdruck verboten\n\n1';
  }
  if (nr === 6) {
    return '# § 12 Heizung\n\nMit der Verteilung der Heizkosten nach dem vereinbarten Schlüssel durch '
      + 'die vom Vermieter beauftragte Firma ist der Mieter ausdrücklich einverstanden.\n\n6';
  }
  if (nr === 10) {
    return '# Hausordnung\n\n1. Der Mieter hat seine Räume rein und in Ordnung zu halten.\n\n'
      + '16. Bei Vermietung von Geschäftsräumen gelten die Bestimmungen entsprechend.\n\n11';
  }
  return `# § ${nr * 2} Abschnitt\n\nDie Parteien vereinbaren für diesen Abschnitt das Folgende.\n\n${nr}`;
}));

/** Der Randaufdruck, mit dem die Texterkennung jede Seite des neuen Vordrucks beginnt. */
const RAND = 'www.hausbesitzerverlag.de - Seriennummer: 0000000000000—0000-000000';
const FUSS_VORDRUCK = 'Mietvertrag des Verlags für Hausbesitzer GmbH. Version 10/2021. Nachdruck verboten.';

/** Ein achtseitiger Mietvertrag des neuen Vordrucks, eine Datei: Randaufdruck oben, Seitenangabe unten. */
const VORDRUCK_VERTRAG = alsDatei(Array.from({ length: 8 }, (_, i) => {
  const nr = i + 1;
  const inhalt = nr === 1
    ? '# Wohnraummietvertrag\n\nZwischen\n\nErika Beispiel GbR\n\n(Vor- und Zuname)\n\nund\n\nAnna Meier\n\n'
      + 'wird folgender Mietvertrag geschlossen:\n\n## § 1 Mietsache\n\nVermietet wird die Einheit im Dachgeschoss.'
    : `## § ${nr + 1} Abschnitt\n\nDer Mieter verpflichtet sich zu den nachstehenden Bedingungen.`;
  return `${RAND}\n\n${inhalt}\n\n${FUSS_VORDRUCK}\n\nSeite ${nr} von 8`;
}));

/** Ein Mietvertrag mit "einverstanden" auf Seite 7 von 8, ohne Anrede. */
const VERTRAG_EINVERSTANDEN_S7 = alsDatei(Array.from({ length: 8 }, (_, i) => {
  const nr = i + 1;
  const inhalt = nr === 1
    ? '# Mietvertrag\n\nZwischen Erika Beispiel als Vermieter und Anna Meier als Mieter.'
    : nr === 7
      ? '## § 13 Heizung und Warmwasser\n\nMit dem Einbau von Geräten zur Verbrauchserfassung ist der Mieter '
        + 'ausdrücklich einverstanden.'
      : `## § ${nr + 1} Abschnitt\n\nDer Mieter verpflichtet sich zu den nachstehenden Bedingungen.`;
  return `${inhalt}\n\nSeite ${nr} von 8`;
}));

/** Eine einseitige Mieterhoehung: Briefkopf, Anrede, und am Ende Gruss und Name. */
const MIETERHOEHUNG = [
  'Erika Beispiel GbR',
  'Musterweg 3, 12345 Musterstadt',
  'Erika Beispiel GbR, Musterweg 3, 12345 Musterstadt',
  'Anna Meier\n\nBeispielweg 21\n\n12345 Musterstadt',
  'Musterstadt, 14.09.2009',
  '# Modernisierung',
  'Sehr geehrte Frau Meier!',
  'Die Arbeiten sind abgeschlossen.',
  'Die Mieterhöhung beträgt ab dem 1. Januar 2010 monatlich € 45,00, '
    + 'd.h. eine monatliche Miete von € 615,00 zuzüglich Betriebskosten.',
  'Ich bitte um Verständnis.',
  'Mit den besten Grüssen',
  'Erika Beispiel',
].join('\n\n');

/** Das offene Dokument aus einem einzigen Vertrag, wie `sucheAnschluss` es baut. */
function vertragOffen(text: string): Offenes {
  return {
    seiten: [text],
    seitenErwartet: seitenangabe(text)?.von ?? null,
    kennung: kennung(text),
    wohnung: wohnungskennung(text),
    art: 'mietvertrag',
    gedruckt: [seitenangabe(text)?.seite ?? null],
  };
}

describe('Die drei Faelle vom 2026-09-29 (Issue #460)', () => {
  it('(1) haengt einen zehnseitigen Vertrag nicht an das Schreiben davor', () => {
    // Vorher: `briefschluss`. Das "einverstanden" auf Seite 6 galt als Gruss,
    // der Vertrag hat keine Anrede, das Schreiben davor schon.
    const schreiben = offen([SCHREIBEN_AN_GERICHT], { art: 'sonstiges' });
    const nurText = gehoertDazu(schreiben, ZEHNSEITIGER_VERTRAG);
    expect(nurText.anschluss).toBe(false);
    expect(nurText.grund).toBeNull();

    // Und unabhaengig vom Text: ein erkannter Mietvertrag setzt kein Schreiben fort.
    const mitArt = gehoertDazu(schreiben, ZEHNSEITIGER_VERTRAG, 'mietvertrag');
    expect(mitArt.anschluss).toBe(false);
    expect(mitArt.trenngrund).toBe('andere_art');
  });

  it('(2) haengt eine unterschriebene Mieterhoehung nicht vor einen Vertrag mit Randaufdruck', () => {
    // Vorher: `satzabbruch`, rueckwaerts. Die Mieterhoehung endete auf den Namen
    // unter dem Gruss ("... Beispiel" endet klein), und der Vertrag begann mit
    // dem Randaufdruck "www.…" (beginnt klein). Auf dem Papier bricht kein Satz ab.
    const vertrag = vertragOffen(VORDRUCK_VERTRAG);
    const nurText = gehoertDazu(vertrag, MIETERHOEHUNG);
    expect(nurText.anschluss).toBe(false);
    expect(nurText.vorne).toBeUndefined();

    const mitArt = gehoertDazu(vertrag, MIETERHOEHUNG, 'mietanpassung');
    expect(mitArt.anschluss).toBe(false);
    expect(mitArt.trenngrund).toBe('andere_art');
  });

  it('(2) haengt auch umgekehrt den Vertrag nicht hinter die Mieterhoehung', () => {
    const a = gehoertDazu(offen([MIETERHOEHUNG], { art: 'mietanpassung' }), VORDRUCK_VERTRAG, 'mietvertrag');
    expect(a.anschluss).toBe(false);
  });

  it('(3) haengt dieselbe Mieterhoehung nicht vor einen Vertrag mit "einverstanden" auf Seite 7', () => {
    // Vorher: `briefschluss`, rueckwaerts. Die Mieterhoehung traegt eine
    // Anrede, der Vertrag keine, und "einverstanden" irgendwo im Vertrag galt
    // als dessen Gruss.
    const vertrag = vertragOffen(VERTRAG_EINVERSTANDEN_S7);
    expect(gehoertDazu(vertrag, MIETERHOEHUNG).anschluss).toBe(false);
    expect(gehoertDazu(vertrag, MIETERHOEHUNG, 'mietanpassung').trenngrund).toBe('andere_art');
  });
});

describe('Der Gruss zaehlt nur, wo ein Brief schliesst', () => {
  it('erkennt die Grussformeln, die auf echten Schreiben stehen', () => {
    expect(grussAufLetzterSeite('Mit freundlichem Gruß\n\nAnna Meier')).toBe(true);
    expect(grussAufLetzterSeite('Mit den besten Grüssen\n\nAnna Meier')).toBe(true);
    expect(grussAufLetzterSeite('Mit freundlichen Grüßen\n\nAnna Meier')).toBe(true);
    // Die Umschrift. Der fruehere Ausdruck endete mit \b hinter "gr" und traf
    // sie nicht (ADR 0115, Offene Punkte).
    expect(grussAufLetzterSeite('Freundliche Gruesse\n\nAnna Meier')).toBe(true);
    expect(grussAufLetzterSeite('Hochachtungsvoll\n\nAnna Meier')).toBe(true);
  });

  it('haelt "einverstanden" nicht fuer einen Gruss', () => {
    expect(grussAufLetzterSeite('Der Mieter ist damit ausdrücklich einverstanden.')).toBe(false);
    expect(grussAufLetzterSeite('Über Ihr Einverständnis würde ich mich freuen.')).toBe(false);
  });

  it('sucht ihn auf der letzten Seite einer Datei und nicht im ganzen Text', () => {
    const seiteSechs = 'Mit freundlichen Grüßen\n\nErika Beispiel';
    const zehn = alsDatei(['Seite eins', 'Seite zwei', seiteSechs, 'Anlage: Aufstellung der Kosten']);
    expect(grussAufLetzterSeite(zehn)).toBe(false);
    expect(grussAufLetzterSeite(alsDatei(['Seite eins', seiteSechs]))).toBe(true);
  });

  it('nimmt ihn auf der letzten Seite auch oben, mit einer Tabelle darunter', () => {
    // Nachgebaut aus dem Bestand (ADR 0218): die zweite Seite eines
    // Beitragsschreibens traegt den Gruss oben und darunter die Hinweise. Eine
    // Fassung, die den Gruss nur in den letzten Zeilen suchte, haette diese
    // echte Folgeseite abgerissen.
    const seiteEins = 'Beispiel Versicherung AG\n\nBeitragsrechnung 2024\n\nSehr geehrte Frau Beispiel,\n\n'
      + 'für Ihre Wohngebäudeversicherung berechnen wir den Jahresbeitrag wie folgt.\n\n'
      + 'Bitte überweisen Sie den Betrag bis zum 15.01.2024.';
    const seiteZwei = 'Mit freundlichen Grüßen\n\nBeispiel Versicherung AG\n\n| Nr. | Hinweis |\n| --- | --- |\n'
      + '| 1) | Versicherungsteuer 19 % |\n| 2) | Beiträge sind umsatzsteuerfrei |\n\nGedruckt auf Recyclingpapier';
    const a = gehoertDazu(offen([seiteEins], { art: 'versicherungsbeitrag' }), seiteZwei, 'versicherungsbeitrag');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('briefschluss');
  });

  it('haengt keinen Schluss an einen Brief, der schon geschlossen ist', () => {
    // Das Schreiben an das Gericht traegt seinen Gruss selbst. Was danach
    // kommt, kann nicht sein zweiter Schluss sein.
    const zweiterSchluss = 'Die beiliegende Zweitschrift dient als Bestätigung.\n\nFreundliche Grüße\n\nErika Beispiel';
    expect(gehoertDazu(offen([SCHREIBEN_AN_GERICHT]), zweiterSchluss).anschluss).toBe(false);
  });

  it('haengt die Zustimmungsseite weiter an, auch wenn sie als Informationsblatt eingeordnet ist', () => {
    // Der Fall, fuer den `briefschluss` gebaut wurde (ADR 0088, Kontext): die
    // zweite Seite eines Erhoehungsschreibens wurde als `informationsblatt`
    // eingeordnet. Das sagt ueber die Zugehoerigkeit nichts, und die Art des
    // Kopfes steht ihr deshalb nicht entgegen.
    const seiteEins = 'Mietzinserhöhung zum 01. Juli 2025\n\nSehr geehrte Frau Meier,\n\n'
      + 'die Preise am Wohnungsmarkt haben sich entwickelt.';
    const seiteZwei = 'Die beiliegende Zweitschrift dient als Zustimmungserklärung.\n\nFreundliche Grüße\n\n'
      + 'Erika Beispiel\n\nEinverstanden\n\nDatum: 23.5.2025';
    const a = gehoertDazu(offen([seiteEins], { art: 'mietanpassung' }), seiteZwei, 'informationsblatt');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('briefschluss');
  });
});

describe('Randaufdruck und Unterschrift sind keine Satzgrenzen', () => {
  it('liest nach dem Randaufdruck weiter und erkennt dort einen echten Satzabbruch', () => {
    // Die Seiten des neuen Vordrucks beginnen alle mit dem Randaufdruck. Eine
    // Folgeseite, deren Text mitten im Wort weitergeht, soll weiter anschliessen.
    const davor = `${RAND}\n\n## § 3 Betriebskosten\n\nDazu gehören die Kosten der Hebeanlagen, War-`;
    const blatt = `${RAND}\n\ntungs- und Prüfungskosten der Anlagen trägt der Mieter.`;
    const a = gehoertDazu(offen([davor], { art: 'mietvertrag' }), blatt, 'mietvertrag');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('satzabbruch');
  });

  it('haelt einen Vordruck, der nach dem Randaufdruck gross anfaengt, nicht fuer eine Fortsetzung', () => {
    const davor = 'Der Mieter haftet für alle Schäden, die im Zusammenhang mit';
    const blatt = `${RAND}\n\n# Wohnraummietvertrag\n\nZwischen den Parteien wird vereinbart:`;
    expect(gehoertDazu(offen([davor]), blatt).anschluss).toBe(false);
  });

  it('haelt eine Unterschrift unter dem Gruss nicht fuer einen abgebrochenen Satz', () => {
    // "Erika Beispiel" endet klein. Bis zum 2026-09-29 galt deshalb jedes
    // unterschriebene Schreiben als mitten im Satz abgebrochen.
    const blatt = 'und weitere Angaben zu den Nebenräumen folgen hier.';
    expect(gehoertDazu(offen([MIETERHOEHUNG]), blatt).anschluss).toBe(false);
  });
});

describe('Unvertraegliche Arten werden nie verbunden (ADR 0218)', () => {
  it('laesst ein Blatt ohne klare Art an jeden Kopf', () => {
    expect(artenVertraeglich('mietvertrag', 'sonstiges')).toBe(true);
    expect(artenVertraeglich('rechnung', 'unlesbar')).toBe(true);
    expect(artenVertraeglich('mietanpassung', 'informationsblatt')).toBe(true);
    expect(artenVertraeglich('mietvertrag', null)).toBe(true);
    // Wer die Art nicht uebergibt, bekommt das Urteil ohne diese Probe.
    expect(artenVertraeglich('mietvertrag', undefined)).toBe(true);
    // Was keine Dokumentart ist, sagt ebenso nichts.
    expect(artenVertraeglich('mietvertrag', 'erfunden')).toBe(true);
  });

  it('haengt ein erkanntes Blatt nie an einen Kopf ohne klare Art', () => {
    expect(artenVertraeglich('sonstiges', 'mietvertrag')).toBe(false);
    expect(artenVertraeglich('informationsblatt', 'mietanpassung')).toBe(false);
    expect(artenVertraeglich(null, 'rechnung')).toBe(false);
  });

  it('verbindet zwei erkannte Arten nur, wenn es dieselbe ist', () => {
    expect(artenVertraeglich('mietvertrag', 'mietvertrag')).toBe(true);
    expect(artenVertraeglich('mietvertrag', 'mietanpassung')).toBe(false);
    expect(artenVertraeglich('rechnung', 'lieferschein')).toBe(false);
  });

  it('laesst eine Folgeseite ohne klare Art weiter an ihren Vertrag', () => {
    const a = gehoertDazu(
      offen(['# § 2 Mietzeit\nDas Mietverhaeltnis beginnt am 1.6.2010.'], { art: 'mietvertrag' }),
      '# § 3 Miete\nDie Miete betraegt monatlich',
      'sonstiges',
    );
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('gliederung');
  });

  it('trennt einen Lieferschein von der Rechnung davor, auch wenn nur der Satzabbruch truege', () => {
    // Nachgebaut aus dem Bestand: eine Rechnung, die sich "Seite 1 von 1"
    // nennt und auf eine Randnotiz endet, dahinter ein Lieferschein, dessen
    // Kopf klein geschrieben ist. Zwei Dokumente — ADR 0040 fuehrt genau dieses
    // Paar als Grund fuer das eigene Fach an.
    const rechnung = 'Heizöl Beispiel GmbH\n\nRechnung über 5000 Liter Heizöl\n\nSeite 1 von 1\n\nVers. Bes';
    const lieferschein = 'heizöl-handel beispiel\n\nLieferschein Nr. 200312\n\n5000 Liter geliefert.';
    const offenes = offen([rechnung], { art: 'rechnung', seitenErwartet: 1, gedruckt: [1] });
    expect(gehoertDazu(offenes, lieferschein).grund).toBe('satzabbruch');
    const mitArt = gehoertDazu(offenes, lieferschein, 'lieferschein');
    expect(mitArt.anschluss).toBe(false);
    expect(mitArt.trenngrund).toBe('andere_art');
  });

  it('laesst die gedruckte Seitenangabe gegen die Einordnung eines einzelnen Blattes gelten', () => {
    // Gemessen am Bestand: die Unterschriftsseite eines zweiseitigen
    // Auftragsbelegs heisst fuer sich `leistungsnachweis`, die zweite Seite
    // einer Stromrechnung `abschlagsrechnung`. "Seite 2 von 2" ist die Aussage
    // des Dokuments selbst und schlaegt die Vermutung ueber einen Ausschnitt.
    const a = gehoertDazu(
      offen(['# Auftragsbeleg\n\nArbeiten an der Heizung\n\nSeite 1 von 2'], {
        art: 'rechnung', seitenErwartet: 2, gedruckt: [1],
      }),
      'Unterschrift Monteur\n\nUnterschrift Kunde\n\nSeite 2 von 2',
      'leistungsnachweis',
    );
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('seitenangabe');
  });

  it('laesst die Seitenangabe auch gegen einen Kopf ohne klare Art gelten', () => {
    const a = gehoertDazu(
      offen(['Vertragsbeginn und Parteien\n\nSeite 1 von 8'], {
        art: 'sonstiges', seitenErwartet: 8, gedruckt: [1],
      }),
      'Miete und Nebenkosten\n\nSeite 2 von 8',
      'mietvertrag',
    );
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('seitenangabe');
  });
});

describe('Kennung und verwandte Arten gehen der Artregel vor (ADR 0218)', () => {
  // Durchsicht, Punkt 8. Wie die gedruckte Seitenangabe ist dieselbe Rechnungs-
  // oder Kundennummer eine Aussage des Dokuments ueber sich selbst, und sie
  // schlaegt die Einordnung eines einzelnen Blattes.
  const FUSS_STADTWERKE = 'Stadtwerke Beispiel GmbH, Beispielstraße 1, 12345 Musterstadt, Amtsgericht Musterstadt HRB 0000';

  it('haelt eine Rechnung und ihre Anlage mit derselben Rechnungsnummer zusammen, gleich wie die Anlage eingeordnet ist', () => {
    const rechnung = 'Heizöl Beispiel GmbH\n\nRechnungsnummer: RE-2024-0815\n\nRechnung über 3000 Liter Heizöl, '
      + 'Lieferung laut Anlage.';
    const anlage = 'Lieferschein zur Rechnungsnummer: RE-2024-0815\n\n3000 Liter geliefert und abgefüllt.';
    const offenes = offen([rechnung], { art: 'rechnung', kennung: kennung(rechnung) });
    const a = gehoertDazu(offenes, anlage, 'lieferschein');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('kennung');
  });

  it('trennt weiter, wenn die Anlage keine Kennung traegt und eine andere Art ist', () => {
    const rechnung = 'Heizöl Beispiel GmbH\n\nRechnungsnummer: RE-2024-0815\n\nRechnung über 3000 Liter Heizöl, zahlbar';
    const lieferschein = 'innerhalb von vierzehn Tagen.\n\nLieferschein: 3000 Liter geliefert.';
    const offenes = offen([rechnung], { art: 'rechnung', kennung: kennung(rechnung) });
    expect(gehoertDazu(offenes, lieferschein).grund).toBe('satzabbruch');
    expect(gehoertDazu(offenes, lieferschein, 'lieferschein').trenngrund).toBe('andere_art');
  });

  it('laesst die Rechnungsfamilie untereinander zu', () => {
    expect(artenVertraeglich('rechnung', 'abschlagsrechnung')).toBe(true);
    expect(artenVertraeglich('abschlagsrechnung', 'rechnung')).toBe(true);
  });

  it('haengt die Abschlagsseite einer Stromrechnung ohne Seitenangabe und ohne Kundennummer an', () => {
    // Gemessen am Bestand: die zweite Seite nennt den neuen Abschlag und wird
    // fuer sich als `abschlagsrechnung` eingeordnet.
    const eins = `Jahresrechnung Strom 2024\n\nVerbrauch 2.340 kWh laut Ablesung.\n\n${FUSS_STADTWERKE}`;
    const zwei = `Ihr neuer Abschlag ab Februar 2025\n\nMonatlich 68,00 Euro.\n\n${FUSS_STADTWERKE}`;
    const a = gehoertDazu(offen([eins], { art: 'rechnung' }), zwei, 'abschlagsrechnung');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('fusszeile');
  });

  it('laesst ein Uebergabeprotokoll hinter einem Mietvertrag zu, aber nicht umgekehrt', () => {
    expect(artenVertraeglich('mietvertrag', 'leistungsnachweis')).toBe(true);
    expect(artenVertraeglich('leistungsnachweis', 'mietvertrag')).toBe(false);
    const vertrag = '# § 24 Übergabe\n\nDer Zustand der Wohnung bei Übergabe wird in einem Protokoll';
    const protokoll = 'festgehalten, das beide Parteien unterschreiben.\n\n# Übergabeprotokoll\n\nZählerstand Strom 12345';
    const a = gehoertDazu(offen([vertrag], { art: 'mietvertrag' }), protokoll, 'leistungsnachweis');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('satzabbruch');
  });

  it('verbindet Mietvertrag und Mietanpassung in keiner Richtung', () => {
    expect(artenVertraeglich('mietvertrag', 'mietanpassung')).toBe(false);
    expect(artenVertraeglich('mietanpassung', 'mietvertrag')).toBe(false);
    const vertrag = '# § 3 Miete\n\nDie Miete beträgt monatlich 575,00 Euro und';
    const anpassung = 'ab dem 1. Januar 2010 monatlich 615,00 Euro.\n\nMit freundlichen Grüßen';
    expect(gehoertDazu(offen([vertrag], { art: 'mietvertrag' }), anpassung, 'mietanpassung').trenngrund)
      .toBe('andere_art');
  });
});

describe('Die Zustimmungsseite ohne Gruss (ADR 0218)', () => {
  // Durchsicht, Punkt 10. Bis zum 2026-09-29 hing eine solche Seite nur ueber
  // das "einverstanden" im Gruss an ihrem Schreiben — dasselbe Wort, das einen
  // Vertrag an ein fremdes Schreiben gehaengt hat. Seither ist sie ein eigenes,
  // enges Merkmal: kurz, ohne eigene Anrede, mit Zustimmung und Datum oder
  // Unterschriftzeile, hinter einem Schreiben mit Anrede.
  const SCHREIBEN = 'Mietzinserhöhung zum 01. Juli 2025\n\nSehr geehrte Frau Meier,\n\n'
    + 'die ortsübliche Vergleichsmiete ist gestiegen. Wir bitten um Ihre Zustimmung bis zum 30.06.2025.';

  /** Der Fall aus ADR 0088, ohne die Grussformel. Namen erfunden. */
  const ZUSTIMMUNG_OHNE_GRUSS = 'Die beiliegende Zweitschrift dieses Schreibens dient als Zustimmungserklärung.\n\n'
    + 'Einverstanden\n\nDatum: 23.5.2025\n\n______________________\n\nUnterschrift Mieter';

  it('haengt "Einverstanden, Datum, Unterschrift" an das Schreiben davor', () => {
    const a = gehoertDazu(offen([SCHREIBEN], { art: 'mietanpassung' }), ZUSTIMMUNG_OHNE_GRUSS, 'informationsblatt');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('zustimmung');
    expect(a.seite).toBe(2);
  });

  it('erkennt "Ich stimme ... zu", auch hinter einem Schreiben, das schon mit Gruss schliesst', () => {
    const blatt = 'Ich stimme der Erhöhung der Nettokaltmiete auf 615,00 Euro zu.\n\n'
      + 'Musterstadt, den 12.06.2025\n\n______________________\n\nAnna Meier';
    const a = gehoertDazu(offen([MIETERHOEHUNG], { art: 'mietanpassung' }), blatt, 'mietanpassung');
    expect(a.anschluss).toBe(true);
    expect(a.grund).toBe('zustimmung');
  });

  it('nimmt "einverstanden" mitten im Satz nicht als Zustimmung', () => {
    const vertragsseite = '# § 12 Heizung\n\nMit der Verteilung der Heizkosten ist der Mieter ausdrücklich '
      + 'einverstanden.\n\nMusterstadt, 01.12.2009';
    expect(gehoertDazu(offen([SCHREIBEN]), vertragsseite).anschluss).toBe(false);
  });

  it('haengt keine Zustimmung ohne Datum und ohne Unterschriftzeile an', () => {
    expect(gehoertDazu(offen([SCHREIBEN]), 'Einverstanden.').anschluss).toBe(false);
  });

  it('haengt kein eigenes Schreiben mit Anrede an, auch wenn es zustimmt', () => {
    const antwort = 'Sehr geehrte Frau Beispiel,\n\nich stimme der Erhöhung zu.\n\nMusterstadt, 12.06.2025\n\nAnna Meier';
    expect(gehoertDazu(offen([SCHREIBEN]), antwort).anschluss).toBe(false);
  });

  it('haengt eine lange Seite nicht an, auch wenn eine Zeile mit "Einverstanden" beginnt', () => {
    const lang = [
      ...Array.from({ length: 16 }, (_, i) => `Absatz ${i + 1} mit Vertragstext.`),
      'Einverstanden', 'Datum: 01.12.2009',
    ].join('\n\n');
    expect(gehoertDazu(offen([SCHREIBEN]), lang).anschluss).toBe(false);
  });

  it('haengt eine Zustimmungsseite nicht hinter etwas, das kein Schreiben ist', () => {
    const vertrag = '# § 20 Schlussbestimmungen\n\nÄnderungen dieses Vertrages bedürfen der Schriftform.';
    expect(gehoertDazu(offen([vertrag], { art: 'mietvertrag' }), ZUSTIMMUNG_OHNE_GRUSS).anschluss).toBe(false);
  });

  it('laesst die drei Faelle aus Issue #460 weiter getrennt', () => {
    expect(gehoertDazu(offen([SCHREIBEN_AN_GERICHT], { art: 'sonstiges' }), ZEHNSEITIGER_VERTRAG).anschluss)
      .toBe(false);
    expect(gehoertDazu(vertragOffen(VORDRUCK_VERTRAG), MIETERHOEHUNG).anschluss).toBe(false);
    expect(gehoertDazu(vertragOffen(VERTRAG_EINVERSTANDEN_S7), MIETERHOEHUNG).anschluss).toBe(false);
  });
});
