// Tests zum Lesen einer E-Rechnung.
//
// Die Beispiele sind hier gebaut und nach dem Aufbau der Standards
// geschrieben: CII fuer ZUGFeRD und Factur-X, UBL fuer die zweite
// Auspraegung der XRechnung. Sie sind absichtlich mit ungewoehnlichen
// Praefixen versehen, weil Praefixe frei waehlbar sind und ein Leser, der auf
// "ram:" besteht, bei der ersten abweichenden Rechnung umfaellt.
//
// Der wichtigste Fall in dieser Datei ist "1.234": in XML ist das ein Euro
// dreiundzwanzig, in deutscher Schreibweise waeren es eintausendzweihundert-
// vierunddreissig Euro. Ein Leser, der beide Schreibweisen verwechselt, liegt
// um den Faktor tausend daneben, und zwar still.

import { describe, expect, it } from 'vitest';
import {
  lieseERechnung, verschmelze, xmlBetragZuCent, xmlDatum,
} from '@/lib/beleg/erechnung';
import { pruefe, type RohBeleg } from '@/lib/beleg/pruefung';

/** ZUGFeRD im Profil EN 16931: Kopfdaten und zwei Zeilen. */
const CII_MIT_ZEILEN = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice
    xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
    xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
    xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>2025-004711</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20250314</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:SpecifiedTradeProduct><ram:Name>Trinkwasser Grundpreis</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeSettlement>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>84.00</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:SpecifiedTradeProduct><ram:Name>Trinkwasser Verbrauch 412 m3</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeSettlement>
        <ram:SpecifiedTradeSettlementLineMonetarySummation>
          <ram:LineTotalAmount>812.40</ram:LineTotalAmount>
        </ram:SpecifiedTradeSettlementLineMonetarySummation>
        <ram:BillingSpecifiedPeriod>
          <ram:StartDateTime><udt:DateTimeString format="102">20240401</udt:DateTimeString></ram:StartDateTime>
          <ram:EndDateTime><udt:DateTimeString format="102">20240930</udt:DateTimeString></ram:EndDateTime>
        </ram:BillingSpecifiedPeriod>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:SellerTradeParty><ram:Name>Stadtwerke Musterstadt GmbH</ram:Name></ram:SellerTradeParty>
      <ram:BuyerTradeParty><ram:Name>Nicht der Lieferant</ram:Name></ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:ApplicableTradeTax><ram:RateApplicablePercent>7.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>
      <ram:BillingSpecifiedPeriod>
        <ram:StartDateTime><udt:DateTimeString format="102">20240101</udt:DateTimeString></ram:StartDateTime>
        <ram:EndDateTime><udt:DateTimeString format="102">20241231</udt:DateTimeString></ram:EndDateTime>
      </ram:BillingSpecifiedPeriod>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:TaxBasisTotalAmount>837.76</ram:TaxBasisTotalAmount>
        <ram:GrandTotalAmount>896.40</ram:GrandTotalAmount>
        <ram:DuePayableAmount>0.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

/** Profil MINIMUM: Summen ja, Zeilen nein. Absichtlich mit fremden Praefixen. */
const CII_MINIMUM = `<?xml version="1.0" encoding="UTF-8"?>
<a:CrossIndustryInvoice xmlns:a="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
    xmlns:b="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
    xmlns:c="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <a:ExchangedDocumentContext>
    <b:GuidelineSpecifiedDocumentContextParameter><b:ID>urn:factur-x.eu:1p0:minimum</b:ID></b:GuidelineSpecifiedDocumentContextParameter>
  </a:ExchangedDocumentContext>
  <a:ExchangedDocument>
    <b:ID>RE-2025-88</b:ID>
    <b:IssueDateTime><c:DateTimeString format="102">20250902</c:DateTimeString></b:IssueDateTime>
  </a:ExchangedDocument>
  <a:SupplyChainTradeTransaction>
    <b:ApplicableHeaderTradeAgreement>
      <b:SellerTradeParty><b:Name>Malerbetrieb Klein</b:Name></b:SellerTradeParty>
    </b:ApplicableHeaderTradeAgreement>
    <b:ApplicableHeaderTradeSettlement>
      <b:ApplicableTradeTax><b:RateApplicablePercent>19</b:RateApplicablePercent></b:ApplicableTradeTax>
      <b:SpecifiedTradeSettlementHeaderMonetarySummation>
        <b:TaxBasisTotalAmount>1000.00</b:TaxBasisTotalAmount>
        <b:GrandTotalAmount>1190.00</b:GrandTotalAmount>
      </b:SpecifiedTradeSettlementHeaderMonetarySummation>
    </b:ApplicableHeaderTradeSettlement>
  </a:SupplyChainTradeTransaction>
</a:CrossIndustryInvoice>`;

const UBL = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
    xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
    xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>XR-2025-1</cbc:ID>
  <cbc:IssueDate>2025-03-14</cbc:IssueDate>
  <cac:InvoicePeriod><cbc:StartDate>2024-01-01</cbc:StartDate><cbc:EndDate>2024-12-31</cbc:EndDate></cac:InvoicePeriod>
  <cac:AccountingSupplierParty><cac:Party>
    <cac:PartyLegalEntity><cbc:RegistrationName>Hausmeisterservice Gross e.K.</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:TaxTotal><cac:TaxSubtotal><cac:TaxCategory><cbc:Percent>19.00</cbc:Percent></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:TaxExclusiveAmount>200.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount>238.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount>138.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:LineExtensionAmount>238.00</cbc:LineExtensionAmount>
    <cac:Item><cbc:Name>Gartenpflege Jahrespauschale</cbc:Name></cac:Item>
  </cac:InvoiceLine>
</Invoice>`;

describe('xmlBetragZuCent liest die XML-Schreibweise, nicht die deutsche', () => {
  it('Punkt ist das Dezimaltrennzeichen', () => {
    expect(xmlBetragZuCent('896.40')).toBe(89_640);
    expect(xmlBetragZuCent('1234.00')).toBe(123_400);
    expect(xmlBetragZuCent('0.05')).toBe(5);
    expect(xmlBetragZuCent('19')).toBe(1_900);
    expect(xmlBetragZuCent('-50.00')).toBe(-5_000);
  });

  it('"1.234" sind ein Euro dreiundzwanzig und nicht 1234 Euro', () => {
    // Der Fall, um den es geht. euroZuCent aus lib/geld-text.ts liest dieselbe
    // Zeichenkette als 123400, weil sie dort deutsch gemeint ist. Beide haben
    // recht, deshalb darf nur eine von beiden auf XML angewendet werden.
    expect(xmlBetragZuCent('1.234')).toBeNull(); // drei Nachkommastellen: kein Betrag
    expect(xmlBetragZuCent('1.23')).toBe(123);
  });

  it('lehnt deutsche Schreibweise und Tausenderpunkte ab', () => {
    expect(xmlBetragZuCent('896,40')).toBeNull();
    expect(xmlBetragZuCent('1.234,56')).toBeNull();
    expect(xmlBetragZuCent('1 234.56')).toBeNull();
    expect(xmlBetragZuCent('896.40 EUR')).toBeNull();
    expect(xmlBetragZuCent('')).toBeNull();
  });
});

describe('xmlDatum', () => {
  it('nimmt das CII-Format 102 an', () => {
    expect(xmlDatum('20250314')).toBe('2025-03-14');
  });

  it('nimmt das UBL-Format an, auch mit Uhrzeit dahinter', () => {
    expect(xmlDatum('2025-03-14')).toBe('2025-03-14');
    expect(xmlDatum('2025-03-14T09:00:00')).toBe('2025-03-14');
  });

  it('lehnt anderes ab', () => {
    expect(xmlDatum('14.03.2025')).toBeNull();
    expect(xmlDatum('202503')).toBeNull();
    expect(xmlDatum(null)).toBeNull();
  });
});

describe('ZUGFeRD mit Zeilen', () => {
  const e = lieseERechnung(CII_MIT_ZEILEN)!;

  it('erkennt CII und das Profil', () => {
    expect(e.format).toBe('cii');
    expect(e.profil).toBe('urn:cen.eu:en16931:2017');
    expect(e.zeilenImXml).toBe(true);
  });

  it('liest die Kopfdaten', () => {
    expect(e.beleg.lieferant).toBe('Stadtwerke Musterstadt GmbH');
    expect(e.beleg.rechnungsnummer).toBe('2025-004711');
    expect(e.beleg.rechnungsdatum).toBe('2025-03-14');
  });

  it('nimmt den Verkaeufer und nicht den Kaeufer', () => {
    expect(e.beleg.lieferant).not.toContain('Nicht der Lieferant');
  });

  it('schreibt Betraege in deutscher Schreibweise um', () => {
    expect(e.beleg.bruttobetrag).toBe('896,40');
    expect(e.beleg.nettobetrag).toBe('837,76');
    expect(e.beleg.ust_satz).toBe('7,00');
  });

  it('liest beide Zeilen mit Bezeichnung und Betrag', () => {
    expect(e.beleg.positionen).toHaveLength(2);
    expect(e.beleg.positionen![0].bezeichnung).toBe('Trinkwasser Grundpreis');
    expect(e.beleg.positionen![0].betrag).toBe('84,00');
    expect(e.beleg.positionen![1].betrag).toBe('812,40');
  });

  it('erbt den Zeitraum vom Kopf, wo die Zeile keinen hat', () => {
    expect(e.beleg.positionen![0].leistungszeitraum_von).toBe('2024-01-01');
    expect(e.beleg.positionen![0].leistungszeitraum_bis).toBe('2024-12-31');
  });

  it('laesst den eigenen Zeitraum der Zeile vorgehen', () => {
    expect(e.beleg.positionen![1].leistungszeitraum_von).toBe('2024-04-01');
    expect(e.beleg.positionen![1].leistungszeitraum_bis).toBe('2024-09-30');
  });

  it('geht sauber durch die Gegenrechnung', () => {
    // Der eigentliche Beweis: eine E-Rechnung laeuft durch dieselbe Pruefung wie
    // eine gelesene, und dort geht alles auf. 84,00 + 812,40 = 896,40, und
    // 837,76 plus 7 Prozent sind ebenfalls 896,40.
    const g = pruefe(e.beleg);
    expect(g.befunde).toEqual([]);
    expect(g.konfidenz).toBe(1);
    expect(g.bruttobetragCent).toBe(89_640);
  });
});

describe('ZUGFeRD im Profil MINIMUM', () => {
  const e = lieseERechnung(CII_MINIMUM)!;

  it('kommt mit fremden Praefixen zurecht', () => {
    expect(e.beleg.lieferant).toBe('Malerbetrieb Klein');
    expect(e.beleg.rechnungsnummer).toBe('RE-2025-88');
  });

  it('meldet, dass keine Zeilen dabei sind', () => {
    expect(e.zeilenImXml).toBe(false);
    const b = e.befunde.find((x) => x.feld === 'positionen')!;
    expect(b.text).toContain('minimum');
    expect(b.text).toContain('keine Rechnungszeilen');
  });

  it('liefert die Summen trotzdem exakt', () => {
    expect(e.beleg.bruttobetrag).toBe('1190,00');
    expect(e.beleg.nettobetrag).toBe('1000,00');
    expect(e.beleg.ust_satz).toBe('19,00');
  });
});

describe('XRechnung als UBL', () => {
  const e = lieseERechnung(UBL)!;

  it('erkennt UBL', () => {
    expect(e.format).toBe('ubl');
    expect(e.profil).toContain('xrechnung_3.0');
  });

  it('nimmt den eingetragenen Namen, wenn kein anderer dasteht', () => {
    expect(e.beleg.lieferant).toBe('Hausmeisterservice Gross e.K.');
  });

  it('nimmt den Rechnungsbetrag und nicht den Restbetrag', () => {
    // PayableAmount waere 138,00, weil eine Anzahlung geleistet wurde. Die
    // Rechnung lautet trotzdem ueber 238,00, und darum geht es hier.
    expect(e.beleg.bruttobetrag).toBe('238,00');
  });

  it('erbt den Zeitraum vom Kopf', () => {
    expect(e.beleg.positionen![0].leistungszeitraum_von).toBe('2024-01-01');
    expect(e.beleg.positionen![0].leistungszeitraum_bis).toBe('2024-12-31');
  });

  it('geht durch die Gegenrechnung', () => {
    expect(pruefe(e.beleg).befunde).toEqual([]);
  });
});

describe('Was nicht gelesen wird', () => {
  it('gibt null bei kaputtem XML', () => {
    expect(lieseERechnung('<Invoice><nicht geschlossen')).toBeNull();
  });

  it('gibt null bei einem fremden Wurzelelement', () => {
    expect(lieseERechnung('<?xml version="1.0"?><Bestellung><Nr>1</Nr></Bestellung>')).toBeNull();
  });

  it('meldet einen Betrag in falscher Schreibweise, statt ihn zu raten', () => {
    const kaputt = CII_MINIMUM.replace('<b:GrandTotalAmount>1190.00<', '<b:GrandTotalAmount>1.190,00<');
    const e = lieseERechnung(kaputt)!;
    expect(e.beleg.bruttobetrag).toBeNull();
    const b = e.befunde.find((x) => x.feld === 'bruttobetrag')!;
    expect(b.gewicht).toBe('schwer');
    expect(b.text).toContain('1.190,00');
  });

  it('laesst den Steuersatz leer, wenn die Rechnung mehrere hat', () => {
    const zweiSaetze = CII_MIT_ZEILEN.replace(
      '<ram:ApplicableTradeTax><ram:RateApplicablePercent>7.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>',
      '<ram:ApplicableTradeTax><ram:RateApplicablePercent>7.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>' +
        '<ram:ApplicableTradeTax><ram:RateApplicablePercent>19.00</ram:RateApplicablePercent></ram:ApplicableTradeTax>',
    );
    // Ein einzelner Satz waere hier eine Behauptung ueber die ganze Rechnung,
    // die nicht stimmt. Die Steuerprobe entfaellt dann und erzeugt keinen
    // Scheinbefund.
    const e = lieseERechnung(zweiSaetze)!;
    expect(e.beleg.ust_satz).toBeNull();
    expect(pruefe(e.beleg).befunde.some((b) => b.feld === 'ust_satz')).toBe(false);
  });
});

describe('Abschlaege und Zuschlaege auf Belegebene', () => {
  // Eine Rechnung kann einen Nachlass auf das Ganze gewaehren. Die Kette lautet
  // Zeilensumme minus Abschlaege plus Zuschlaege ergibt den Nettobetrag. Ohne
  // sie gingen beim Lauf gegen die Musterdateien 37 Rechnungen nicht auf.
  // Die Zahlen stammen aus EN16931_Rabatte.cii.xml des ZUGFeRD-Korpus.
  function mitAbschlaegen(eintraege: string) {
    return CII_MIT_ZEILEN
      .replace('<ram:ApplicableTradeTax>', `${eintraege}<ram:ApplicableTradeTax>`)
      .replace('<ram:TaxBasisTotalAmount>837.76<', '<ram:TaxBasisTotalAmount>888.03<')
      .replace('<ram:GrandTotalAmount>896.40<', '<ram:GrandTotalAmount>950.19<');
  }

  it('macht aus einem Nachlass eine Zeile mit negativem Betrag', () => {
    const e = lieseERechnung(mitAbschlaegen(`
      <ram:SpecifiedTradeAllowanceCharge>
        <ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>
        <ram:ActualAmount>13.73</ram:ActualAmount>
        <ram:Reason>Rechnungsrabatt</ram:Reason>
      </ram:SpecifiedTradeAllowanceCharge>`))!;
    const nachlass = e.beleg.positionen!.find((p) => p.bezeichnung?.startsWith('Nachlass'))!;
    expect(nachlass.bezeichnung).toBe('Nachlass: Rechnungsrabatt');
    expect(nachlass.betrag).toBe('-13,73');
  });

  it('macht aus einem Zuschlag eine Zeile mit positivem Betrag', () => {
    const e = lieseERechnung(mitAbschlaegen(`
      <ram:SpecifiedTradeAllowanceCharge>
        <ram:ChargeIndicator><udt:Indicator>true</udt:Indicator></ram:ChargeIndicator>
        <ram:ActualAmount>5.80</ram:ActualAmount>
        <ram:Reason>Versand</ram:Reason>
      </ram:SpecifiedTradeAllowanceCharge>`))!;
    const zuschlag = e.beleg.positionen!.find((p) => p.bezeichnung?.startsWith('Zuschlag'))!;
    expect(zuschlag.betrag).toBe('5,80');
  });

  it('rechnet Betraege unter einem Euro richtig um', () => {
    // Der Fehler, der hier stand: der Cent-Betrag wurde ueber eine Zeichenkette
    // zurueckverwandelt, und die Ersetzung griff bei weniger als einem Euro
    // nicht. Aus minus zehn Cent wurden zehn Euro. Faktor hundert, in einem
    // Geldpfad, gefunden an einem Rechnungsrabatt von -0,10 in
    // EN16931_Rechnungskorrektur.cii.xml.
    const e = lieseERechnung(mitAbschlaegen(`
      <ram:SpecifiedTradeAllowanceCharge>
        <ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>
        <ram:ActualAmount>-0.10</ram:ActualAmount>
      </ram:SpecifiedTradeAllowanceCharge>`))!;
    const nachlass = e.beleg.positionen!.find((p) => p.bezeichnung?.startsWith('Nachlass'))!;
    expect(nachlass.betrag).toBe('0,10');
    expect(nachlass.betrag).not.toBe('10,00');
  });

  it('zaehlt Abschlaege innerhalb einer Zeile nicht doppelt', () => {
    // Sie stecken bereits im LineTotalAmount der Zeile. Der Pfad greift nur die
    // unmittelbaren Kinder der Abrechnungsangaben ab.
    const mitZeilenrabatt = CII_MIT_ZEILEN.replace(
      '<ram:SpecifiedTradeSettlementLineMonetarySummation>',
      `<ram:SpecifiedTradeAllowanceCharge>
         <ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator>
         <ram:ActualAmount>99.00</ram:ActualAmount>
       </ram:SpecifiedTradeAllowanceCharge>
       <ram:SpecifiedTradeSettlementLineMonetarySummation>`,
    );
    const e = lieseERechnung(mitZeilenrabatt)!;
    expect(e.beleg.positionen).toHaveLength(2);
    expect(pruefe(e.beleg).befunde).toEqual([]);
  });
});

describe('verschmelze: Kopf aus dem XML, Zeilen aus dem Modell', () => {
  const ausXml = lieseERechnung(CII_MINIMUM)!.beleg;
  const ausModell: RohBeleg = {
    dokumentart: 'rechnung',
    lieferant: 'Malerbetrib Klein',      // vom Modell falsch gelesen
    rechnungsnummer: 'RE-2025-B8',       // ebenfalls
    rechnungsdatum: '2025-09-02',
    bruttobetrag: '1190,00',
    nettobetrag: null,
    ust_satz: null,
    positionen: [
      { bezeichnung: 'Anstrich Treppenhaus', betrag: '890,00', leistungszeitraum_von: '2025-08-01', leistungszeitraum_bis: '2025-08-31', fundstelle: 'Anstrich Treppenhaus 890,00' },
      { bezeichnung: 'Material', betrag: '300,00', leistungszeitraum_von: '2025-08-01', leistungszeitraum_bis: '2025-08-31', fundstelle: 'Material 300,00' },
    ],
    anmerkung: null,
  };
  const zusammen = verschmelze(ausXml, ausModell);

  it('nimmt bei jedem Kopffeld das XML, auch gegen das Modell', () => {
    expect(zusammen.lieferant).toBe('Malerbetrieb Klein');
    expect(zusammen.rechnungsnummer).toBe('RE-2025-88');
    expect(zusammen.nettobetrag).toBe('1000,00');
    expect(zusammen.ust_satz).toBe('19,00');
  });

  it('nimmt die Zeilen vom Modell, weil das XML keine hat', () => {
    expect(zusammen.positionen).toHaveLength(2);
    expect(zusammen.positionen![0].fundstelle).toBe('Anstrich Treppenhaus 890,00');
  });

  it('macht die Gegenrechnung damit schaerfer als bei einem reinen Foto', () => {
    // Der Gesamtbetrag steht exakt fest. Die gelesenen Zeilen muessen sich genau
    // darauf addieren, sonst hat das Modell falsch gelesen. 890 + 300 = 1190.
    const g = pruefe(zusammen);
    expect(g.befunde).toEqual([]);
    expect(g.konfidenz).toBe(1);
  });

  it('deckt einen Lesefehler in einer Zeile gegen den festen Betrag auf', () => {
    const verlesen = verschmelze(ausXml, {
      ...ausModell,
      positionen: [{ ...ausModell.positionen![0], betrag: '390,00' }, ausModell.positionen![1]],
    });
    const g = pruefe(verlesen);
    const summe = g.befunde.find((b) => b.feld === 'positionen.summe')!;
    expect(summe.gewicht).toBe('schwer');
    expect(summe.text).toContain('1190,00 Euro');
  });
});
