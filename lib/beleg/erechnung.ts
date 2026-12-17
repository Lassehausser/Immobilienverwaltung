// Rechnungsdaten aus einer E-Rechnung lesen.
//
// Zwei Formate, dieselbe Aufgabe. CII (UN/CEFACT CrossIndustryInvoice) benutzen
// ZUGFeRD, Factur-X und die CII-Auspraegung der XRechnung; UBL (OASIS) ist die
// zweite zugelassene Auspraegung der XRechnung.
//
// Herauskommt dieselbe Form, die auch das Modell liefert (RohBeleg). Damit
// laeuft danach dieselbe Gegenrechnung, und der Belegweg hat einen Ausgang statt
// zwei. Der Unterschied steht in erfassungsquelle, nicht in der Datenform.
//
// Gelesen wird ueber den lokalen Namen der Elemente, ohne Praefix und ohne
// Namensraum. Praefixe sind frei waehlbar, und CII kennt mehrere
// Namensraumfassungen. Ein Leser, der auf "ram:" besteht, faellt bei der ersten
// Rechnung um, die "a:" schreibt.
//
// Gesucht wird ausserdem entlang eines Pfades und nie im ganzen Dokument: das
// Element ID kommt in CII an einem Dutzend Stellen vor, und die erste davon ist
// selten die gesuchte.

import { DOMParser } from '@xmldom/xmldom';
import type { Befund, Gewicht, RohBeleg, RohPosition } from './pruefung.ts';

export type ERechnung = {
  format: 'cii' | 'ubl';
  /** Die Profilkennung aus dem Dokument, nur zur Anzeige. */
  profil: string | null;
  /**
   * Ob das XML Rechnungszeilen enthaelt.
   *
   * Die Profile MINIMUM und BASIC WL tragen nur Kopfdaten und Summen. Eine
   * Abrechnung braucht die Zeilen, also muss sie in diesem Fall etwas anderes
   * liefern. Entschieden wird das hier ausdruecklich daran, ob Zeilen dastehen,
   * und nicht an der Profilkennung: die ist eine Behauptung des Erzeugers, die
   * Zeilen sind eine Tatsache.
   */
  zeilenImXml: boolean;
  /** Dieselbe Form wie die Modellausgabe, damit pruefe() unveraendert laeuft. */
  beleg: RohBeleg;
  /** Was im XML fehlte oder nicht zu lesen war. */
  befunde: Befund[];
};

// --- Betraege ----------------------------------------------------------------

/**
 * Ein Betrag aus XML in ganze Cent.
 *
 * Bewusst NICHT euroZuCent aus lib/geld-text.ts. Das ist keine zweite Fassung
 * derselben Regel, sondern eine andere Schreibweise: XML schreibt Dezimalzahlen
 * nach XML Schema, also mit Punkt als Dezimaltrennzeichen und ohne jedes
 * Tausendertrennzeichen. "1.234" heisst dort ein Euro dreiundzwanzig, in
 * deutscher Schreibweise heisst dasselbe eintausendzweihundertvierunddreissig
 * Euro. Dieselbe Funktion auf beide anzuwenden waere ein Fehler um den Faktor
 * tausend, und zwar ein stiller.
 *
 * Deshalb streng: nur Ziffern, hoechstens ein Punkt, hoechstens zwei
 * Nachkommastellen. Alles andere ergibt null und damit einen Befund. Betraege
 * nach EN 16931 haben zwei Nachkommastellen; mehr waere kein Betrag, sondern
 * ein Preis oder eine Menge.
 */
export function xmlBetragZuCent(text: string | null): number | null {
  if (text === null) return null;
  const roh = text.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(roh)) return null;
  const negativ = roh.startsWith('-');
  const [ganz, bruch = ''] = (negativ ? roh.slice(1) : roh).split('.');
  const cent = Number(ganz) * 100 + Number((bruch + '00').slice(0, 2));
  if (!Number.isSafeInteger(cent)) return null;
  return negativ ? -cent : cent;
}

/**
 * Ein Datum aus XML als JJJJ-MM-TT.
 *
 * CII schreibt es meist als JJJJMMTT mit dem Formatschluessel 102, UBL bereits
 * als JJJJ-MM-TT. Beides wird angenommen, alles andere ergibt null.
 */
export function xmlDatum(text: string | null): string | null {
  if (text === null) return null;
  const roh = text.trim();
  if (/^\d{8}$/.test(roh)) return `${roh.slice(0, 4)}-${roh.slice(4, 6)}-${roh.slice(6, 8)}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(roh)) return roh.slice(0, 10);
  return null;
}

/**
 * Ein Betrag aus XML in deutscher Schreibweise.
 *
 * Der Umweg ist notwendig und nicht Kosmetik. RohBeleg fuehrt Betraege als
 * Zeichenkette, und alles, was danach kommt, liest sie mit euroZuCent, also in
 * deutscher Schreibweise. Gaebe man den XML-Wert unveraendert weiter, wuerde
 * "1.234" dort als eintausendzweihundertvierunddreissig Euro gelesen, obwohl es
 * ein Euro dreiundzwanzig heisst. Ein stiller Fehler um den Faktor tausend.
 *
 * Deshalb wird hier streng nach XML-Regeln gelesen und in deutscher
 * Schreibweise wieder hingeschrieben. Was sich nicht streng lesen laesst, wird
 * null und bekommt einen Befund: lieber kein Betrag als ein falscher.
 */
function alsDeutscherBetrag(
  xmlWert: string | null,
  feld: string,
  gewicht: Gewicht,
  befunde: Befund[],
): string | null {
  if (xmlWert === null) return null;
  const cent = xmlBetragZuCent(xmlWert);
  if (cent === null) {
    befunde.push({
      feld,
      gewicht,
      text: `Der Wert "${xmlWert}" im XML ist keine Zahl in der Schreibweise, die der Standard vorschreibt.`,
    });
    return null;
  }
  return centAlsDeutscherText(cent);
}

/**
 * Ganze Cent in deutscher Schreibweise, ohne Umweg ueber eine Zeichenkette.
 *
 * Der Umweg stand hier zuerst: aus dem Cent-Betrag wurde eine XML-Zahl gebaut
 * und die wieder gelesen. Bei Betraegen unter einem Euro griff die Ersetzung
 * nicht, und aus minus zehn Cent wurden zehn Euro. Gefunden beim Lauf gegen die
 * offiziellen Musterdateien, an einem Rechnungsrabatt von -0,10.
 */
function centAlsDeutscherText(cent: number): string {
  const abs = Math.abs(cent);
  return `${cent < 0 ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

// --- Im Baum unterwegs -------------------------------------------------------
//
// Alles ueber den lokalen Namen. xmldom fuehrt ihn als localName, bei aelteren
// Knoten auch nur im nodeName mit Praefix davor.

type Knoten = {
  localName?: string | null;
  nodeName?: string;
  childNodes?: ArrayLike<unknown>;
  textContent?: string | null;
};

function name(k: Knoten): string {
  const roh = k.localName ?? k.nodeName ?? '';
  const doppelpunkt = roh.indexOf(':');
  return doppelpunkt === -1 ? roh : roh.slice(doppelpunkt + 1);
}

/** Alle unmittelbaren Kinder mit diesem lokalen Namen. */
function kinder(k: Knoten | null, gesucht: string): Knoten[] {
  if (!k?.childNodes) return [];
  const gefunden: Knoten[] = [];
  for (let i = 0; i < k.childNodes.length; i += 1) {
    const kind = k.childNodes[i] as Knoten;
    if (kind && typeof kind === 'object' && name(kind) === gesucht) gefunden.push(kind);
  }
  return gefunden;
}

/** Dem Pfad folgen und den ersten Treffer nehmen, oder null. */
function gehe(start: Knoten | null, ...pfad: string[]): Knoten | null {
  let hier = start;
  for (const schritt of pfad) {
    if (!hier) return null;
    hier = kinder(hier, schritt)[0] ?? null;
  }
  return hier;
}

/** Alle Treffer am Ende des Pfades. */
function geheAlle(start: Knoten | null, ...pfad: string[]): Knoten[] {
  const letzter = pfad[pfad.length - 1];
  const davor = pfad.slice(0, -1);
  const eltern = davor.reduce<Knoten | null>((k, s) => gehe(k, s), start);
  return kinder(eltern, letzter);
}

/** Der Text an einem Pfad, getrimmt, oder null. */
function text(start: Knoten | null, ...pfad: string[]): string | null {
  const k = gehe(start, ...pfad);
  const inhalt = k?.textContent?.trim();
  return inhalt ? inhalt : null;
}

// --- CII ---------------------------------------------------------------------

/**
 * Abschlaege und Zuschlaege auf Belegebene als eigene Zeilen.
 *
 * Eine Rechnung kann einen Nachlass auf das Ganze gewaehren oder eine Gebuehr
 * aufschlagen. Beides steht nicht in den Zeilen, sondern daneben, und die Kette
 * lautet: Zeilensumme minus Abschlaege plus Zuschlaege ergibt den Nettobetrag.
 *
 * Sie werden hier zu Zeilen gemacht statt herausgerechnet. Ein Nachlass ist
 * eine Kostenzeile mit negativem Betrag: er gehoert in die Abrechnung und muss
 * dort sichtbar und umlegbar sein, nicht in einer Summe verschwinden.
 *
 * Aufgefallen beim Lauf gegen die offiziellen Musterdateien: ohne sie gingen
 * 37 Rechnungen nicht auf, samt und sonders solche mit Rabatt, Korrektur oder
 * Teilzahlung.
 */
function alsZeilen(
  eintraege: Knoten[],
  betragPfad: string[],
  grundPfad: string[],
  zuschlagWahr: (k: Knoten) => boolean,
  kopfVon: string | null,
  kopfBis: string | null,
  befunde: Befund[],
): RohPosition[] {
  return eintraege.map((e, i) => {
    const zuschlag = zuschlagWahr(e);
    const roh = text(e, ...betragPfad);
    const cent = xmlBetragZuCent(roh);
    const grund = text(e, ...grundPfad);
    if (cent === null && roh !== null) {
      befunde.push({
        feld: `abschlag.${i + 1}`,
        gewicht: 'schwer',
        text: `Der Wert "${roh}" bei einem Nachlass oder Zuschlag ist keine Zahl in der Schreibweise, die der Standard vorschreibt.`,
      });
    }
    return {
      bezeichnung: `${zuschlag ? 'Zuschlag' : 'Nachlass'}${grund ? `: ${grund}` : ''}`,
      // Ein Abschlag mindert, ein Zuschlag erhoeht. Das Vorzeichen im Dokument
      // bleibt erhalten: bei einer Rechnungskorrektur sind die Betraege selbst
      // negativ, ein Abschlag darauf wirkt dann erhoehend.
      betrag: cent === null ? null : centAlsDeutscherText(zuschlag ? cent : -cent),
      leistungszeitraum_von: kopfVon,
      leistungszeitraum_bis: kopfBis,
      fundstelle: null,
    };
  });
}

function ausCii(wurzel: Knoten, befunde: Befund[]): ERechnung {
  const dokument = gehe(wurzel, 'ExchangedDocument');
  const vorgang = gehe(wurzel, 'SupplyChainTradeTransaction');
  const vereinbarung = gehe(vorgang, 'ApplicableHeaderTradeAgreement');
  const abrechnung = gehe(vorgang, 'ApplicableHeaderTradeSettlement');
  const summen = gehe(abrechnung, 'SpecifiedTradeSettlementHeaderMonetarySummation');

  const profil = text(
    wurzel,
    'ExchangedDocumentContext',
    'GuidelineSpecifiedDocumentContextParameter',
    'ID',
  );

  // Der Leistungszeitraum steht am Kopf und kann je Zeile ueberschrieben werden.
  const kopfVon = xmlDatum(text(abrechnung, 'BillingSpecifiedPeriod', 'StartDateTime', 'DateTimeString'));
  const kopfBis = xmlDatum(text(abrechnung, 'BillingSpecifiedPeriod', 'EndDateTime', 'DateTimeString'));

  const zeilen = geheAlle(vorgang, 'IncludedSupplyChainTradeLineItem');
  const positionen: RohPosition[] = zeilen.map((z, i) => {
    const zAbrechnung = gehe(z, 'SpecifiedLineTradeSettlement');
    const zeitraum = gehe(zAbrechnung, 'BillingSpecifiedPeriod');
    return {
      bezeichnung: text(z, 'SpecifiedTradeProduct', 'Name'),
      betrag: alsDeutscherBetrag(
        text(zAbrechnung, 'SpecifiedTradeSettlementLineMonetarySummation', 'LineTotalAmount'),
        `position.${i + 1}.betrag`,
        'schwer',
        befunde,
      ),
      leistungszeitraum_von:
        xmlDatum(text(zeitraum, 'StartDateTime', 'DateTimeString')) ?? kopfVon,
      leistungszeitraum_bis:
        xmlDatum(text(zeitraum, 'EndDateTime', 'DateTimeString')) ?? kopfBis,
      // Die Fundstelle einer E-Rechnung ist das Feld selbst, nicht ein
      // Textausschnitt: es gibt kein Bild, in dem man nachsehen koennte.
      fundstelle: null,
    };
  });

  // Abschlaege und Zuschlaege stehen als unmittelbare Kinder der
  // Abrechnungsangaben. Die gleichnamigen Elemente innerhalb einer Zeile sind
  // in deren LineTotalAmount bereits enthalten und duerfen nicht doppelt
  // zaehlen; der Pfad hier trifft sie nicht.
  positionen.push(
    ...alsZeilen(
      geheAlle(abrechnung, 'SpecifiedTradeAllowanceCharge'),
      ['ActualAmount'],
      ['Reason'],
      (k) => (text(k, 'ChargeIndicator', 'Indicator') ?? 'false').toLowerCase() === 'true',
      kopfVon, kopfBis, befunde,
    ),
  );

  // Bei mehreren Steuersaetzen auf einer Rechnung bleibt das Kopffeld leer.
  const saetze = geheAlle(abrechnung, 'ApplicableTradeTax')
    .map((t) => text(t, 'RateApplicablePercent'))
    .filter((s): s is string => s !== null);
  const einheitlicherSatz = new Set(saetze).size === 1 ? saetze[0] : null;

  const beleg: RohBeleg = {
    dokumentart: 'rechnung',
    lieferant: text(vereinbarung, 'SellerTradeParty', 'Name'),
    rechnungsnummer: text(dokument, 'ID'),
    rechnungsdatum: xmlDatum(text(dokument, 'IssueDateTime', 'DateTimeString')),
    bruttobetrag: alsDeutscherBetrag(text(summen, 'GrandTotalAmount'), 'bruttobetrag', 'schwer', befunde),
    nettobetrag: alsDeutscherBetrag(text(summen, 'TaxBasisTotalAmount'), 'nettobetrag', 'schwer', befunde),
    ust_satz: alsDeutscherBetrag(einheitlicherSatz, 'ust_satz', 'leicht', befunde),
    positionen,
    anmerkung: null,
  };

  pruefeKopf(beleg, befunde, profil);
  return { format: 'cii', profil, zeilenImXml: positionen.length > 0, beleg, befunde };
}

// --- UBL ---------------------------------------------------------------------

function ausUbl(wurzel: Knoten, befunde: Befund[]): ERechnung {
  const summen = gehe(wurzel, 'LegalMonetaryTotal');
  const profil = text(wurzel, 'CustomizationID');

  const kopfVon = xmlDatum(text(wurzel, 'InvoicePeriod', 'StartDate'));
  const kopfBis = xmlDatum(text(wurzel, 'InvoicePeriod', 'EndDate'));

  // Gutschriften heissen CreditNoteLine statt InvoiceLine.
  const zeilen = [...geheAlle(wurzel, 'InvoiceLine'), ...geheAlle(wurzel, 'CreditNoteLine')];
  const positionen: RohPosition[] = zeilen.map((z, i) => ({
    bezeichnung: text(z, 'Item', 'Name'),
    betrag: alsDeutscherBetrag(
      text(z, 'LineExtensionAmount'), `position.${i + 1}.betrag`, 'schwer', befunde),
    leistungszeitraum_von: xmlDatum(text(z, 'InvoicePeriod', 'StartDate')) ?? kopfVon,
    leistungszeitraum_bis: xmlDatum(text(z, 'InvoicePeriod', 'EndDate')) ?? kopfBis,
    fundstelle: null,
  }));

  positionen.push(
    ...alsZeilen(
      geheAlle(wurzel, 'AllowanceCharge'),
      ['Amount'],
      ['AllowanceChargeReason'],
      (k) => (text(k, 'ChargeIndicator') ?? 'false').toLowerCase() === 'true',
      kopfVon, kopfBis, befunde,
    ),
  );

  const saetze = geheAlle(wurzel, 'TaxTotal', 'TaxSubtotal')
    .map((t) => text(t, 'TaxCategory', 'Percent'))
    .filter((s): s is string => s !== null);
  const einheitlicherSatz = new Set(saetze).size === 1 ? saetze[0] : null;

  const lieferant = gehe(wurzel, 'AccountingSupplierParty', 'Party');

  const beleg: RohBeleg = {
    dokumentart: 'rechnung',
    // PartyName ist der gebraeuchliche Name, RegistrationName der eingetragene.
    // EN 16931 verlangt den eingetragenen; viele Rechnungen fuellen nur einen
    // von beiden, deshalb beide der Reihe nach.
    lieferant:
      text(lieferant, 'PartyName', 'Name') ?? text(lieferant, 'PartyLegalEntity', 'RegistrationName'),
    rechnungsnummer: text(wurzel, 'ID'),
    rechnungsdatum: xmlDatum(text(wurzel, 'IssueDate')),
    // TaxInclusiveAmount ist der Rechnungsbetrag mit Steuer. PayableAmount ist
    // der noch zu zahlende und kann davon abweichen, etwa nach einer
    // Anzahlung. Gesucht ist der Rechnungsbetrag.
    bruttobetrag: alsDeutscherBetrag(
      text(summen, 'TaxInclusiveAmount') ?? text(summen, 'PayableAmount'),
      'bruttobetrag', 'schwer', befunde),
    nettobetrag: alsDeutscherBetrag(text(summen, 'TaxExclusiveAmount'), 'nettobetrag', 'schwer', befunde),
    ust_satz: alsDeutscherBetrag(einheitlicherSatz, 'ust_satz', 'leicht', befunde),
    positionen,
    anmerkung: null,
  };

  pruefeKopf(beleg, befunde, profil);
  return { format: 'ubl', profil, zeilenImXml: positionen.length > 0, beleg, befunde };
}

// --- Gemeinsam ---------------------------------------------------------------

function pruefeKopf(beleg: RohBeleg, befunde: Befund[], profil: string | null): void {
  // Ob die Betraege lesbar waren, hat alsDeutscherBetrag bereits vermerkt. Hier
  // bleibt nur, was sich erst am ganzen Dokument zeigt. Die inhaltliche
  // Pruefung macht danach pruefe(), und zwar dieselbe wie beim Modellweg.
  if (beleg.positionen?.length === 0) {
    befunde.push({
      feld: 'positionen',
      gewicht: 'leicht',
      text:
        `Diese E-Rechnung${profil ? ` (Profil ${profil})` : ''} enthaelt keine Rechnungszeilen, ` +
        'nur Kopfdaten und Summen. Die Aufteilung muss aus dem Bild gelesen oder eingetragen werden.',
    });
  }
}

/**
 * Hoechstens so viele Zeichen liest `lieseERechnung`. Dieselbe Groesse wie ein
 * eingebetteter Datenstrom in einem ZUGFeRD (`HOECHSTENS_JE_STROM` in
 * sortierung.ts): eine E-Rechnung hat selten mehr als ein paar hundert KB.
 *
 * xmldom baut den ganzen Baum im Speicher. Bis zum 2026-10-22 galt fuer eine
 * hochgeladene XML nur die Grenze der Ablage, 25 MiB, und eine praeparierte
 * Datei von 13 MB mit zwei Millionen verschachtelten Elementen liess den
 * Prozess am Speicher abstuerzen, fuer alle Konten, die er gerade bediente;
 * schon 4 MB brauchten 0,9 GB und 2,8 s. Befund 1 der zweiten
 * Sicherheitspruefung.
 */
export const HOECHSTENS_XML_ZEICHEN = 2 * 1024 * 1024;

/**
 * Hoechstens so tief verschachtelt. Eine XRechnung oder ein ZUGFeRD kommt mit
 * rund einem Dutzend Ebenen aus; hundert sind reichlich Luft und halten die
 * Verschachtelung auf, mit der derselbe Angriff auch unter der Groesse oben
 * noch Zeit kostet.
 */
export const HOECHSTE_XML_TIEFE = 100;

/**
 * Ob das XML tiefer verschachtelt ist als `grenze`. Gezaehlt an den Marken,
 * vor dem Parser und ohne Baum: jedes `<name` oeffnet, `</` und `/>`
 * schliessen. Kommentare, CDATA, Anweisungen und Deklarationen zaehlen nicht.
 * Ungenau nur bei `/>` oder `<` in Attributwerten, und das verschiebt die
 * Zaehlung um eine Ebene, nicht um hundert.
 */
export function zuTiefVerschachtelt(xml: string, grenze = HOECHSTE_XML_TIEFE): boolean {
  let tiefe = 0;
  let i = xml.indexOf('<');
  while (i !== -1) {
    const nach = xml.charCodeAt(i + 1);
    if (nach === 47 /* / */) {
      tiefe -= 1;
    } else if (nach === 33 /* ! */ || nach === 63 /* ? */) {
      // Kommentar, CDATA, Deklaration oder Anweisung: bis zu ihrem Ende springen.
      const ende = xml.startsWith('<!--', i) ? xml.indexOf('-->', i + 4)
        : xml.startsWith('<![CDATA[', i) ? xml.indexOf(']]>', i + 9)
        : xml.indexOf('>', i + 2);
      if (ende === -1) return false;
      i = xml.indexOf('<', ende);
      continue;
    } else {
      const zu = xml.indexOf('>', i + 1);
      if (zu === -1) return false;
      if (xml.charCodeAt(zu - 1) !== 47 /* / */) {
        tiefe += 1;
        if (tiefe > grenze) return true;
      }
      i = xml.indexOf('<', zu);
      continue;
    }
    i = xml.indexOf('<', i + 1);
  }
  return false;
}

/**
 * Liest eine E-Rechnung.
 *
 * Wirft nie. Ist das XML nicht zu lesen, kommt null zurueck und der Aufrufer
 * geht den Modellweg. Ebenso, wenn es groesser ist als
 * `HOECHSTENS_XML_ZEICHEN` oder tiefer als `HOECHSTE_XML_TIEFE`: dann wird es
 * gar nicht erst geparst.
 */
export function lieseERechnung(xml: string): ERechnung | null {
  if (xml.length > HOECHSTENS_XML_ZEICHEN || zuTiefVerschachtelt(xml)) return null;
  const befunde: Befund[] = [];
  let baum: Knoten;
  try {
    // xmldom meldet Fehler ueber Rueckrufe und nicht als Ausnahme. Ohne diesen
    // Schalter schreibt es in die Konsole und macht mit einem halben Baum
    // weiter, was schlechter waere als aufzuhoeren.
    let kaputt = false;
    const parser = new DOMParser({
      onError: () => {
        kaputt = true;
      },
    });
    const dokument = parser.parseFromString(xml, 'text/xml') as unknown as {
      documentElement: Knoten | null;
    };
    if (kaputt || !dokument.documentElement) return null;
    baum = dokument.documentElement;
  } catch {
    return null;
  }

  const wurzel = name(baum);
  if (wurzel === 'CrossIndustryInvoice') return ausCii(baum, befunde);
  if (wurzel === 'Invoice' || wurzel === 'CreditNote') return ausUbl(baum, befunde);
  return null;
}

/**
 * Setzt die Kopfdaten aus dem XML mit den Zeilen aus dem Modell zusammen.
 *
 * Fuer die Profile MINIMUM und BASIC WL: sie tragen exakte Summen, aber keine
 * Zeilen. Beides zu verbinden ist besser als jedes fuer sich, und zwar nicht nur
 * bequemer. Der Gesamtbetrag ist danach sicher richtig, und die vom Modell
 * gelesenen Zeilen muessen sich genau darauf addieren: die Gegenrechnung aus
 * pruefe() bekommt damit einen festen Anker statt zweier gelesener Zahlen.
 *
 * Bei jedem Kopffeld gewinnt das XML, auch wenn das Modell etwas anderes
 * gelesen hat. Bei einer hybriden Rechnung ist der strukturierte Teil der
 * massgebliche; siehe ADR 0038.
 */
export function verschmelze(ausXml: RohBeleg, ausModell: RohBeleg): RohBeleg {
  return {
    dokumentart: 'rechnung',
    lieferant: ausXml.lieferant ?? ausModell.lieferant,
    rechnungsnummer: ausXml.rechnungsnummer ?? ausModell.rechnungsnummer,
    rechnungsdatum: ausXml.rechnungsdatum ?? ausModell.rechnungsdatum,
    bruttobetrag: ausXml.bruttobetrag ?? ausModell.bruttobetrag,
    nettobetrag: ausXml.nettobetrag ?? ausModell.nettobetrag,
    ust_satz: ausXml.ust_satz ?? ausModell.ust_satz,
    // Die Zeilen kommen aus dem Modell, weil das XML keine hat. Haette es
    // welche, waere diese Funktion nicht aufgerufen worden.
    positionen: ausModell.positionen,
    anmerkung: ausModell.anmerkung,
  };
}
