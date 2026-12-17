// Eine XML-Rechnung wird nur bis zu einer Groesse und einer Tiefe geparst.
//
// Befund 1 der zweiten Sicherheitspruefung vom 2026-10-22: eine Datei von
// 13 MB mit zwei Millionen verschachtelten Elementen liess den Prozess am
// Speicher abstuerzen. Geprueft wird hier, dass so eine Datei gar nicht erst
// in den Parser kommt, und dass eine echte Rechnung weiter gelesen wird.

import { DOMParser } from '@xmldom/xmldom';
import { describe, expect, it } from 'vitest';
import {
  HOECHSTE_XML_TIEFE, HOECHSTENS_XML_ZEICHEN, lieseERechnung, zuTiefVerschachtelt,
} from '@/lib/beleg/erechnung';
import { satzZu } from '@/lib/meldungen';

/** Eine kleine XRechnung in UBL, wie sie im echten Leben aussieht. */
const UBL = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Kommentar mit <spitzen> Klammern -->
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
    xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
    xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>R-1</cbc:ID>
  <cbc:IssueDate>2026-01-15</cbc:IssueDate>
  <cbc:Note><![CDATA[a < b und </nichts>]]></cbc:Note>
  <cac:AccountingSupplierParty><cac:Party><cac:PartyName><cbc:Name>Muster GmbH</cbc:Name></cac:PartyName></cac:Party></cac:AccountingSupplierParty>
  <cac:LegalMonetaryTotal><cbc:PayableAmount currencyID="EUR">119.00</cbc:PayableAmount></cac:LegalMonetaryTotal>
  <cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:LineExtensionAmount currencyID="EUR">100.00</cbc:LineExtensionAmount><cac:Item><cbc:Name>Wartung</cbc:Name></cac:Item></cac:InvoiceLine>
  <cbc:Leer/>
</Invoice>`;

function verschachtelt(tiefe: number): string {
  return `<Invoice>${'<a>'.repeat(tiefe)}${'</a>'.repeat(tiefe)}</Invoice>`;
}

describe('Tiefe der Verschachtelung', () => {
  it('eine echte Rechnung ist nicht zu tief', () => {
    expect(zuTiefVerschachtelt(UBL)).toBe(false);
  });

  it('zaehlt leere Elemente, Kommentare und CDATA nicht als Ebene', () => {
    const flach = `<r>${'<x/>'.repeat(500)}<!--${'<a>'.repeat(500)}--><![CDATA[${'<a>'.repeat(500)}]]></r>`;
    expect(zuTiefVerschachtelt(flach)).toBe(false);
  });

  it('genau an der Grenze ist erlaubt, eine Ebene darueber nicht', () => {
    // Die Wurzel zaehlt mit.
    expect(zuTiefVerschachtelt(verschachtelt(HOECHSTE_XML_TIEFE - 1))).toBe(false);
    expect(zuTiefVerschachtelt(verschachtelt(HOECHSTE_XML_TIEFE))).toBe(true);
  });
});

describe('Was lieseERechnung gar nicht erst parst', () => {
  it('eine tief verschachtelte Datei: null, und schnell', () => {
    // Zwei Millionen Ebenen wie im Befund, etwa 14 MB. Vorher: Absturz.
    const angriff = verschachtelt(2_000_000);
    const start = performance.now();
    expect(lieseERechnung(angriff)).toBeNull();
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('eine Datei ueber der Groesse: null', () => {
    const gross = `<Invoice>${' '.repeat(HOECHSTENS_XML_ZEICHEN)}</Invoice>`;
    expect(lieseERechnung(gross)).toBeNull();
  });

  it('eine echte Rechnung wird weiter gelesen', () => {
    const gelesen = lieseERechnung(UBL);
    expect(gelesen).not.toBeNull();
    expect(gelesen?.format).toBe('ubl');
  });
});

describe('Entitaeten', () => {
  // Lasse an #1305: ein anderer Weg als die Verschachtelung ist eine Entitaet,
  // die sich beim Lesen vervielfacht ("Billion Laughs"), oder eine, die eine
  // Datei des Servers nachlaedt (XXE). Gemessen am 2026-10-22 mit
  // @xmldom/xmldom 0.9: beide werden nicht aufgeloest, der Text bleibt
  // woertlich stehen. Bricht eine neue Fassung das, wird dieser Fall rot.
  const entitaeten = (() => {
    let dtd = '<!ENTITY lol0 "lol">';
    for (let i = 1; i <= 9; i++) dtd += `<!ENTITY lol${i} "${`&lol${i - 1};`.repeat(10)}">`;
    return `<?xml version="1.0"?><!DOCTYPE Invoice [${dtd}<!ENTITY xxe SYSTEM "file:///etc/passwd">]>`
      + '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"><Note>&lol9;</Note><ID>&xxe;</ID></Invoice>';
  })();

  it('der Parser loest weder vervielfachende noch externe Entitaeten auf', () => {
    const start = performance.now();
    const baum = new DOMParser({ onError: () => {} }).parseFromString(entitaeten, 'text/xml');
    expect(performance.now() - start).toBeLessThan(500);
    expect(baum.documentElement?.textContent).toBe('&lol9;&xxe;');
  });

  it('lieseERechnung kommt damit schnell zurueck', () => {
    const start = performance.now();
    lieseERechnung(entitaeten);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('Der Satz zu einer zu grossen Datei', () => {
  // Lasse an #1305: gerundet hiessen 2,3 MiB „2 MiB“, neben „mehr als 2 MiB“.
  // Aufgerundet auf eine Stelle liegt die Zahl immer ueber der Grenze.
  it('rundet auf eine Stelle auf und nennt nie die Grenze selbst als Groesse', () => {
    const satz = satzZu('datei_zu_gross', { grenze_mib: 2, groesse_mib: 2.03, typ: 'xml', datei: 'r.xml' });
    expect(satz).toBe('„r.xml“ ist 2,1 MiB groß. Eine XML-Rechnung nimmt die Ablage nur bis 2 MiB an.');
  });

  it('eine ganze Zahl ohne Komma, ohne Groesse nur die Grenze', () => {
    expect(satzZu('datei_zu_gross', { grenze_mib: 25, groesse_mib: 1024 }))
      .toBe('Die Datei ist 1024 MiB groß. Mehr als 25 MiB nimmt die Ablage nicht an.');
    expect(satzZu('datei_zu_gross', { grenze_mib: 25, groesse_mib: null }))
      .toBe('Die Datei ist größer als 25 MiB. Mehr als 25 MiB nimmt die Ablage nicht an.');
  });
});
