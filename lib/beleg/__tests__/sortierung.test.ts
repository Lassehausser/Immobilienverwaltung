// Tests zum Sortieren.
//
// Die Belege werden hier gebaut und nicht mitgeliefert: ein echtes ZUGFeRD-PDF
// im Repository waere eine echte Rechnung mit echtem Lieferanten, und
// .gitignore schliesst *.pdf ohnehin aus. Gebaut wird nur so viel PDF, wie die
// Erkennung ansieht: ein Datenstrom mit gepacktem Inhalt zwischen "stream" und
// "endstream".

import { describe, expect, it } from 'vitest';
import { deflateSync, deflateRawSync } from 'node:zlib';
import {
  sortiere, medientyp, holeEingebettetesXml, sieht_nach_erechnung_aus, xmlIstRechnung, xmlTraegtSeite,
  HOECHSTENS_JE_STROM, SUCHFENSTER,
} from '@/lib/beleg/sortierung';

const CII = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100">
  <rsm:ExchangedDocument><ram:ID>2025-004711</ram:ID></rsm:ExchangedDocument>
</rsm:CrossIndustryInvoice>`;

const UBL = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2">
  <cbc:ID>2025-004711</cbc:ID>
</Invoice>`;

/** Ein PDF-Geruest mit einem gepackten Datenstrom darin. */
function pdfMitStrom(inhalt: Buffer, anhangsname = 'factur-x.xml'): Uint8Array {
  return Buffer.concat([
    Buffer.from(`%PDF-1.7\n1 0 obj\n<< /Type /Filespec /F (${anhangsname}) >>\nendobj\n2 0 obj\n<< /Length ${inhalt.length} /Filter /FlateDecode >>\nstream\n`),
    inhalt,
    Buffer.from('\nendstream\nendobj\n%%EOF\n'),
  ]);
}

function bytes(...werte: number[]): Uint8Array {
  return new Uint8Array([...werte, ...new Array(24).fill(0)]);
}

describe('medientyp erkennt an den ersten Bytes', () => {
  it('PDF', () => {
    expect(medientyp(Buffer.from('%PDF-1.7\n'))).toBe('application/pdf');
  });

  it('JPEG, PNG, TIFF in beiden Byte-Reihenfolgen', () => {
    expect(medientyp(bytes(0xff, 0xd8, 0xff))).toBe('image/jpeg');
    expect(medientyp(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png');
    expect(medientyp(bytes(0x49, 0x49, 0x2a, 0x00))).toBe('image/tiff');
    expect(medientyp(bytes(0x4d, 0x4d, 0x00, 0x2a))).toBe('image/tiff');
  });

  it('HEIC vom iPhone', () => {
    const heic = Buffer.concat([
      Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftyp'), Buffer.from('heic'),
      Buffer.alloc(16),
    ]);
    expect(medientyp(heic)).toBe('image/heic');
  });

  it('WEBP', () => {
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(8)]);
    expect(medientyp(webp)).toBe('image/webp');
  });

  it('XML, auch mit Byte-Reihenfolge-Marke davor', () => {
    expect(medientyp(Buffer.from('<?xml version="1.0"?><a/>'))).toBe('application/xml');
    expect(medientyp(Buffer.from('﻿<?xml version="1.0"?><a/>', 'utf8'))).toBe('application/xml');
  });

  it('gibt null bei etwas Unbekanntem', () => {
    expect(medientyp(bytes(0x00, 0x01, 0x02, 0x03))).toBeNull();
  });
});

describe('Die Endung entscheidet nicht', () => {
  it('ein Foto, das jemand in .pdf umbenannt hat, geht als Bild durch', () => {
    const ergebnis = sortiere(bytes(0xff, 0xd8, 0xff), 'rechnung.pdf');
    expect(ergebnis).toEqual({ weg: 'modell', art: 'bild', medientyp: 'image/jpeg' });
  });

  it('ein PDF, das jemand in .jpg umbenannt hat, geht als PDF durch', () => {
    const ergebnis = sortiere(Buffer.from('%PDF-1.7\n%%EOF\n'), 'foto.jpg');
    expect(ergebnis).toEqual({ weg: 'modell', art: 'pdf', medientyp: 'application/pdf' });
  });
});

describe('E-Rechnung im PDF', () => {
  it('findet gepacktes CII und nimmt den Modellweg gar nicht erst', () => {
    const ergebnis = sortiere(pdfMitStrom(deflateSync(Buffer.from(CII))), 'rechnung.pdf');
    expect(ergebnis.weg).toBe('e-rechnung');
    if (ergebnis.weg !== 'e-rechnung') throw new Error('unerreichbar');
    expect(ergebnis.format).toBe('zugferd');
    expect(ergebnis.xml).toContain('CrossIndustryInvoice');
    expect(ergebnis.xml).toContain('2025-004711');
  });

  it('findet auch roh gepacktes und ungepacktes XML', () => {
    for (const inhalt of [deflateRawSync(Buffer.from(CII)), Buffer.from(CII)]) {
      expect(sortiere(pdfMitStrom(inhalt)).weg).toBe('e-rechnung');
    }
  });

  it('findet UBL genauso', () => {
    expect(sortiere(pdfMitStrom(deflateSync(Buffer.from(UBL)))).weg).toBe('e-rechnung');
  });

  it('geht ueber Stroeme hinweg, die etwas anderes enthalten', () => {
    // Das erste Element eines PDF ist fast nie die Rechnung. Ein Zerleger, der
    // beim ersten Strom aufgibt, findet sie nie.
    const daten = Buffer.concat([
      pdfMitStrom(deflateSync(Buffer.from('BT /F1 12 Tf (Seiteninhalt) Tj ET')), 'seite'),
      pdfMitStrom(deflateSync(Buffer.from(CII))),
    ]);
    expect(sortiere(daten).weg).toBe('e-rechnung');
  });

  it('meldet ein gewoehnliches PDF ohne Anhang als Modellweg', () => {
    const daten = pdfMitStrom(deflateSync(Buffer.from('BT (nur Text) Tj ET')), 'seite');
    expect(sortiere(daten)).toEqual({ weg: 'modell', art: 'pdf', medientyp: 'application/pdf' });
  });
});

describe('Der lange Nutzungsrechte-Vorspann der Musterdateien', () => {
  // Die offiziellen Musterdateien des Standards beginnen mit einem
  // Nutzungsrechte-Hinweis von mehreren tausend Zeichen, deutsch und englisch.
  // Die erste Fassung sah nur die ersten 4000 Zeichen an und traf davon nur den
  // Kommentar: 26 von 27 CII-Rechnungen wurden abgelehnt, und jedes ZUGFeRD-PDF
  // galt als verschlossen, obwohl das XML herausgeloest war.
  const vorspann = `<?xml version='1.0' encoding='UTF-8' ?>\n<!-- ${'Nutzungsrechte. '.repeat(400)} -->\n`;

  it('findet das Wurzelelement hinter dem Kommentar', () => {
    expect(vorspann.length).toBeGreaterThan(4000);
    const ergebnis = sortiere(Buffer.from(vorspann + CII.split('?>')[1]));
    expect(ergebnis.weg).toBe('e-rechnung');
  });

  it('findet es auch im gepackten Anhang eines PDF', () => {
    const daten = pdfMitStrom(deflateSync(Buffer.from(vorspann + CII.split('?>')[1])));
    expect(sortiere(daten).weg).toBe('e-rechnung');
  });

  it('faellt nicht auf ein Wurzelelement herein, das nur im Kommentar steht', () => {
    const nurImKommentar = `<?xml version="1.0"?>\n<!-- <Invoice> steht hier nur als Beispiel -->\n<Bestellung><Nr>1</Nr></Bestellung>`;
    expect(sortiere(Buffer.from(nurImKommentar)).weg).toBe('abgelehnt');
  });
});

describe('E-Rechnung erkennbar, aber verschlossen', () => {
  // Der Fall, der stillschweigend danebengehen wuerde: der Anhangsname steht
  // im Klartext im PDF, der Inhalt ist aber nicht herauszuloesen. Dann liegen
  // exakte Zahlen vor und werden nicht benutzt. Das gehoert gesagt.
  const kaputt = Buffer.concat([
    Buffer.from('%PDF-1.7\n<< /Type /Filespec /F (factur-x.xml) >>\nstream\n'),
    Buffer.from([0x78, 0x9c, 0xff, 0xff, 0xff, 0xff]), // sieht nach zlib aus, ist keins
    Buffer.from('\nendstream\n%%EOF\n'),
  ]);

  it('faellt nicht stillschweigend auf das Bild zurueck', () => {
    const ergebnis = sortiere(kaputt, 'rechnung.pdf');
    expect(ergebnis.weg).toBe('e-rechnung-verschlossen');
  });

  it('sagt im Klartext, was verloren geht', () => {
    const ergebnis = sortiere(kaputt, 'rechnung.pdf');
    if (ergebnis.weg !== 'e-rechnung-verschlossen') throw new Error('unerreichbar');
    expect(ergebnis.grund).toContain('genau vorliegen');
  });

  it('erkennt alle vom Standard vorgeschriebenen Anhangsnamen', () => {
    for (const name of ['factur-x.xml', 'ZUGFeRD-invoice.xml', 'xrechnung.xml', 'order-x.xml']) {
      expect(sieht_nach_erechnung_aus(Buffer.from(`/F (${name})`))).toBe(true);
    }
    expect(sieht_nach_erechnung_aus(Buffer.from('/F (anhang.txt)'))).toBe(false);
  });
});

describe('XRechnung als reines XML', () => {
  it('nimmt CII an', () => {
    const ergebnis = sortiere(Buffer.from(CII), 'rechnung.xml');
    expect(ergebnis.weg).toBe('e-rechnung');
    if (ergebnis.weg !== 'e-rechnung') throw new Error('unerreichbar');
    expect(ergebnis.format).toBe('xrechnung');
  });

  it('nimmt UBL an', () => {
    expect(sortiere(Buffer.from(UBL)).weg).toBe('e-rechnung');
  });

  it('lehnt XML ab, das keine Rechnung ist', () => {
    const ergebnis = sortiere(Buffer.from('<?xml version="1.0"?><Bestellung><Nr>1</Nr></Bestellung>'));
    expect(ergebnis.weg).toBe('abgelehnt');
    if (ergebnis.weg !== 'abgelehnt') throw new Error('unerreichbar');
    expect(ergebnis.grund).toContain('CrossIndustryInvoice');
  });
});

describe('Was abgelehnt wird', () => {
  it('eine leere Datei', () => {
    const ergebnis = sortiere(new Uint8Array(0), 'leer.pdf');
    expect(ergebnis).toEqual({ weg: 'abgelehnt', grund: 'leer.pdf ist leer.' });
  });

  it('etwas, das kein Belegtyp ist', () => {
    const ergebnis = sortiere(bytes(0x50, 0x4b, 0x03, 0x04), 'belege.zip'); // ZIP
    expect(ergebnis.weg).toBe('abgelehnt');
    if (ergebnis.weg !== 'abgelehnt') throw new Error('unerreichbar');
    expect(ergebnis.grund).toContain('belege.zip');
  });
});

describe('holeEingebettetesXml einzeln', () => {
  it('gibt null, wenn gar kein Strom da ist', () => {
    expect(holeEingebettetesXml(Buffer.from('%PDF-1.7\n%%EOF'))).toBeNull();
  });

  it('bricht bei einem abgeschnittenen Strom nicht ab', () => {
    // Ein "stream" ohne "endstream". Frueher haette die Suche endlos gedreht.
    expect(holeEingebettetesXml(Buffer.from('%PDF-1.7\nstream\nirgendwas'))).toBeNull();
  });
});

// --- Praeparierte Dateien (Issue #1174, ADR 0395) ----------------------------
//
// Zwei Bauarten legten den Server lahm, bevor ihr Inhalt geprueft war: ein
// gepackter Strom, der sich auf ein Vielfaches entpackt, und XML, dessen
// Vorspann nie endet. Jeder Fall hier hat eine Zeitgrenze, weil genau die Zeit
// der Schaden war: der Server bedient alle Konten auf einem Faden. Die Grenzen
// sind grosszuegig gegen die gemessenen Millisekunden, weil die Pruefung unter
// Last neben allen anderen Tests laeuft, und eng gegen die alten Sekunden und
// Stunden.

/** Wie lange ein Aufruf dauert, in Millisekunden. */
function dauer<T>(aufruf: () => T): { ergebnis: T; ms: number } {
  const beginn = performance.now();
  const ergebnis = aufruf();
  return { ergebnis, ms: performance.now() - beginn };
}

/** Viele Stroeme hintereinander, ohne fuer jeden ein Objekt zu bauen. */
function pdfMitStroemen(inhalte: Buffer[], anhangsname = 'seite'): Uint8Array {
  const teile: Buffer[] = [Buffer.from(`%PDF-1.7\n1 0 obj\n<< /Type /Filespec /F (${anhangsname}) >>\nendobj\n`)];
  for (const inhalt of inhalte) teile.push(Buffer.from('<< /Filter /FlateDecode >>\nstream\n'), inhalt, Buffer.from('\nendstream\n'));
  teile.push(Buffer.from('%%EOF\n'));
  return Buffer.concat(teile);
}

describe('Ein gepackter Strom, der sich auf ein Vielfaches entpackt', () => {
  // 200 MB Nullen packen sich auf rund 199 KB. Frueher entpackte die Suche
  // jeden Strom ganz; an der Uploadgrenze von 25 MiB waeren das rund 25 GB.
  const bombe = deflateSync(Buffer.alloc(200 * 1024 * 1024));

  it('packt sich so klein, wie das Issue sagt', () => {
    expect(bombe.length).toBeLessThan(250 * 1024);
  });

  it('wird hoechstens bis zur Grenze je Strom entpackt und gilt nicht als XML', () => {
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(pdfMitStrom(bombe, 'seite')));
    expect(ergebnis).toBeNull();
    expect(ms).toBeLessThan(1000);
  });

  it('nimmt ohne Anhangsnamen den Modellweg, mit einem den verschlossenen', () => {
    expect(sortiere(pdfMitStrom(bombe, 'seite'))).toEqual({ weg: 'modell', art: 'pdf', medientyp: 'application/pdf' });
    expect(sortiere(pdfMitStrom(bombe)).weg).toBe('e-rechnung-verschlossen');
  });

  it('findet das XML hinter einer solchen Bombe trotzdem', () => {
    // Eine Bombe kostet zwei Megabyte von sechzehn; das echte XML danach
    // bleibt erreichbar.
    const daten = pdfMitStroemen([bombe, deflateSync(Buffer.from(CII))], 'factur-x.xml');
    expect(sortiere(daten).weg).toBe('e-rechnung');
  });
});

describe('Viele Stroeme in einer Datei', () => {
  // Knapp unter der Grenze je Strom, damit jeder einzelne durchgeht: erst die
  // Grenze ueber alle Stroeme haelt sie auf.
  const fast = deflateSync(Buffer.alloc(HOECHSTENS_JE_STROM - 1024));

  it('bricht nach sechzehn Megabyte ab, auch wenn danach eine Rechnung kaeme', () => {
    const daten = pdfMitStroemen([...new Array(10).fill(fast), deflateSync(Buffer.from(CII))]);
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(daten));
    expect(ergebnis).toBeNull();
    expect(ms).toBeLessThan(1000);
  });

  it('findet die Rechnung, solange die Grenze nicht erreicht ist', () => {
    const daten = pdfMitStroemen([...new Array(5).fill(fast), deflateSync(Buffer.from(CII))]);
    expect(holeEingebettetesXml(daten)).toContain('CrossIndustryInvoice');
  });

  it('zaehlt auch Stroeme, die erst nach zwei Megabyte an kaputten Daten scheitern', () => {
    // Ohne die Grundkosten liesse sich die Grenze so umgehen: der Strom tut
    // die Arbeit und liefert nichts. Hier fehlt die Pruefsumme am Ende. Rund
    // 20 MB Datei, knapp unter der Uploadgrenze; ohne die Grundkosten am
    // 2026-10-18 gemessen rund drei Sekunden, mit ihnen wenige Millisekunden.
    const abgeschnitten = fast.subarray(0, fast.length - 4);
    const daten = pdfMitStroemen(new Array(10_000).fill(abgeschnitten));
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(daten));
    expect(ergebnis).toBeNull();
    expect(ms).toBeLessThan(1000);
  });

  it('haelt bei hunderttausend winzigen Stroemen nicht auf', () => {
    // Jeder sieht nach zlib aus und scheitert gleich danach. Ohne die
    // Grundkosten am 2026-10-18 gemessen rund drei Sekunden: jeder Strom warf
    // zlib an. Mit ihnen ist nach 1024 gescheiterten Versuchen Schluss, gleich
    // wie viele Stroeme noch kommen.
    const daten = pdfMitStroemen(new Array(100_000).fill(Buffer.from([0x78, 0x9c, 0xff, 0xff])));
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(daten));
    expect(ergebnis).toBeNull();
    expect(ms).toBeLessThan(2000);
  });

  it('sieht Stroeme, die zu keinem Verfahren passen, gar nicht erst an', () => {
    // Ein Bild in JPEG beginnt mit FF D8 und hat weder einen zlib-Kopf noch
    // einen gueltigen ersten Block; es kostet nichts von der Grenze. Danach
    // ist die Rechnung noch zu finden.
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
    const daten = pdfMitStroemen([...new Array(10_000).fill(jpeg), deflateSync(Buffer.from(CII))]);
    expect(holeEingebettetesXml(daten)).toContain('CrossIndustryInvoice');
  });
});

describe('Bilder und Schriften vor dem Anhang (Durchsicht vom 2026-10-18)', () => {
  // Der Anhang steht bei den ueblichen Erzeugern ganz hinten. Ohne Reihenfolge
  // haetten acht grosse Stroeme davor die sechzehn Megabyte aufgebraucht, und
  // die exakten Daten waeren still verloren gegangen.
  const gross = deflateSync(Buffer.alloc(3 * 1024 * 1024));

  /** Ein PDF aus Objekten mit eigenem Woerterbuch je Strom. */
  function pdfAus(stroeme: [string, Buffer][]): Uint8Array {
    const teile: Buffer[] = [Buffer.from('%PDF-1.7\n')];
    stroeme.forEach(([woerterbuch, inhalt], i) => {
      teile.push(Buffer.from(`${i + 1} 0 obj\n${woerterbuch}\nstream\n`), inhalt, Buffer.from('\nendstream\nendobj\n'));
    });
    teile.push(Buffer.from('%%EOF\n'));
    return Buffer.concat(teile);
  }

  it('findet den Anhang hinter zehn grossen Stroemen, wenn er sich als eingebettete Datei ausweist', () => {
    const daten = pdfAus([
      ...new Array(10).fill(['<< /Length 1 /Filter /FlateDecode >>', gross]) as [string, Buffer][],
      ['<< /Type /EmbeddedFile /Subtype /text#2Fxml /Filter /FlateDecode >>', deflateSync(Buffer.from(CII))],
    ]);
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(daten));
    expect(ergebnis).toContain('CrossIndustryInvoice');
    expect(ms).toBeLessThan(1000);
  });

  it('uebergeht Bilder, auch wenn der Anhang sich nicht ausweist', () => {
    const daten = pdfAus([
      ...new Array(10).fill(['<< /Type /XObject /Subtype /Image /Width 2000 /Height 1500 /Filter /FlateDecode >>', gross]) as [string, Buffer][],
      ['<< /Filter /FlateDecode >>', deflateSync(Buffer.from(CII))],
    ]);
    expect(holeEingebettetesXml(daten)).toContain('CrossIndustryInvoice');
  });

  it('haelt nicht auf, wenn das Merkmal hunderttausendmal vor kaputten Stroemen steht', () => {
    const daten = pdfAus(new Array(100_000).fill(['<< /Type /EmbeddedFile >>', Buffer.from([0x78, 0x9c, 0xff, 0xff])]));
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(daten));
    expect(ergebnis).toBeNull();
    expect(ms).toBeLessThan(2000);
  });

  it('haelt nicht auf, wenn hunderttausend Stroeme sich als Bild ausgeben', () => {
    const daten = pdfAus(new Array(100_000).fill(['<< /Subtype /Image >>', Buffer.from([0x78, 0x9c, 0xff, 0xff])]));
    const { ergebnis, ms } = dauer(() => holeEingebettetesXml(daten));
    expect(ergebnis).toBeNull();
    expect(ms).toBeLessThan(2000);
  });
});

describe('Ein Vorspann, der nie endet', () => {
  // Gemessen am 2026-10-15 mit den alten Ausdruecken: 156 KB aus lauter `<?`
  // 2,0 Sekunden, 270 KB `<!DOCTYPE` 3,7 Sekunden. Quadratisch, also bei
  // 25 MiB Stunden.
  const faelle: [string, string][] = [
    ['<? ohne ?>', '<?'.repeat(200_000)],
    ['<!-- ohne -->', '<!--'.repeat(100_000)],
    ['<!DOCTYPE ohne >', '<!DOCTYPE'.repeat(30_000)],
  ];

  for (const [name, text] of faelle) {
    it(`${name} als XML-Datei, schnell abgewiesen`, () => {
      const { ergebnis, ms } = dauer(() => sortiere(Buffer.from(text), 'vorspann.xml'));
      expect(ergebnis.weg).toBe('abgelehnt');
      expect(ms).toBeLessThan(500);
    });

    it(`${name} als ungepackter Strom eines PDF, schnell uebergangen`, () => {
      const { ergebnis, ms } = dauer(() => holeEingebettetesXml(pdfMitStrom(Buffer.from(text))));
      expect(ergebnis).toBeNull();
      expect(ms).toBeLessThan(500);
    });
  }

  it('sucht nur im Suchfenster: ein Vorspann darueber hinaus laesst die Rechnung ungesehen', () => {
    // Die Grenze mit Absicht sichtbar. Die Musterdateien haben einige tausend
    // Zeichen Vorspann, das Fenster das Zehnfache.
    const lang = `<!-- ${'x'.repeat(SUCHFENSTER)} -->\n${CII.split('?>')[1]}`;
    expect(sortiere(Buffer.from(lang)).weg).toBe('abgelehnt');
    const kurz = `<!-- ${'x'.repeat(SUCHFENSTER - 2000)} -->\n${CII.split('?>')[1]}`;
    expect(sortiere(Buffer.from(kurz)).weg).toBe('e-rechnung');
  });

  it('ueberspringt Verarbeitungsanweisung, Kommentar und DOCTYPE in jeder Reihenfolge', () => {
    const text = `\uFEFF  <!DOCTYPE x>\n<!-- a -->\n<?xml-stylesheet href="b"?>\n<!-- c -->${CII.split('?>')[1]}`;
    expect(sortiere(Buffer.from(text, 'utf8')).weg).toBe('e-rechnung');
  });
});

describe('xmlIstRechnung fuer die Annahme', () => {
  it('erkennt CII und UBL', () => {
    expect(xmlIstRechnung(Buffer.from(CII))).toBe(true);
    expect(xmlIstRechnung(Buffer.from(UBL))).toBe(true);
  });

  it('weist SVG und XHTML ab, die mit "<" beginnen', () => {
    expect(xmlIstRechnung(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe(false);
    expect(xmlIstRechnung(Buffer.from('<!DOCTYPE html><html><body></body></html>'))).toBe(false);
  });
});

describe('xmlTraegtSeite fuer die Annahme (#1550)', () => {
  it('eine gewoehnliche Rechnung traegt keine Seite', () => {
    expect(xmlTraegtSeite(Buffer.from(CII))).toBe(false);
    expect(xmlTraegtSeite(Buffer.from(UBL))).toBe(false);
  });

  it('eine Rechnung mit Skript aus dem Namensraum von XHTML wird erkannt', () => {
    const mitSkript = UBL.replace('</Invoice>',
      '<x:script xmlns:x="http://www.w3.org/1999/xhtml">alert(1)</x:script></Invoice>');
    expect(xmlIstRechnung(Buffer.from(mitSkript))).toBe(true);
    expect(xmlTraegtSeite(Buffer.from(mitSkript))).toBe(true);
  });

  it('auch ein Skript ohne Namensraum und eine eingebettete Grafik', () => {
    expect(xmlTraegtSeite(Buffer.from(UBL.replace('</Invoice>', '<script>x</script></Invoice>')))).toBe(true);
    expect(xmlTraegtSeite(Buffer.from(UBL.replace('</Invoice>',
      '<g xmlns="http://www.w3.org/2000/svg"></g></Invoice>')))).toBe(true);
  });
});

