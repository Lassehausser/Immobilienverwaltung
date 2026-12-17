// Das Dokument der Betriebskostenabrechnung, als Beschreibung fuer pdfmake.
// ADR 0243, ADR 0244.
//
// Geprueft wird am Objekt, nicht am PDF: was im Dokument steht, steht in der
// Beschreibung. Ein Fall erzeugt zusaetzlich ein echtes PDF, weil pdfmake
// ohne angemeldete Schrift still haengen bleiben kann (ADR 0244, Folgen).
//
// Namen und Anschriften sind erfunden (ADR 0018), die IBAN ist das bekannte
// Lehrbuchbeispiel.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  abrechnungsdokument, alsEntwurf, bankzeile, NICHT_UMGELEGT_VERMERK, BRIEFNAME, briefname, datumDe, euro, ergebnissatz, fuelleVorlage, gruppen, LETZTE_GRUPPE_GANZ, nichtDruckbar,
  nutzungshinweis, MESSDIENST_GRUPPENKOPF, STANDARDTEXT_OBEN, STANDARDTEXT_UNTEN, umbruchregel,
  type Abrechnungsdokumentdaten, type Abrechnungszeile, type Knoten,
} from '@/lib/ausgang/betriebskostenabrechnung';
import { erzeugePdf } from '@/lib/server/pdf';
import { KATALOG } from '@/lib/katalog';
import { PDFiumLibrary } from '@hyzyla/pdfium';

function beispiel(aenderung: Partial<Abrechnungsdokumentdaten> = {}): Abrechnungsdokumentdaten {
  return {
    absender: { name: 'Muster GbR', anschrift: ['Uebungsweg 7', '34117 Uebungsstadt'], kontakt: ['0561 000000'] },
    empfaenger: { namen: ['Anna Beispiel', 'Bernd Beispiel'], anschrift: ['Probestraße 12', '34117 Uebungsstadt'] },
    datum: '2026-10-01',
    objekt: { bezeichnung: 'Probestraße 12' },
    einheit: { bezeichnung: 'EG links' },
    abrechnungszeitraum: { von: '2025-01-01', bis: '2025-12-31' },
    nutzungszeitraum: { von: '2025-01-01', bis: '2025-12-31' },
    tage: { zeitraum: 365, genutzt: 365 },
    zeilen: [
      { bezeichnung: 'Grundsteuer', schluessel: 'wohnflaeche', gesamtCent: 120000, vorwegabzugCent: 0, umgelegtCent: 120000, bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: 30000 },
      { bezeichnung: 'Müllabfuhr', schluessel: 'personen', gesamtCent: 48000, vorwegabzugCent: 0, umgelegtCent: 48000, bezug: { gesamt: '6,0 Pers.', wohnung: '2,0 Pers.' }, anteilCent: 16000 },
      { bezeichnung: 'Heizung und Warmwasser', schluessel: 'externe_abrechnung', gesamtCent: 360000, vorwegabzugCent: 0, umgelegtCent: 360000, bezug: null, anteilCent: 91234 },
    ],
    summeCent: 137234,
    vorauszahlungBetriebskostenCent: 60000,
    vorauszahlungHeizkostenCent: 72000,
    vorauszahlungCent: 132000,
    ergebnisCent: 5234,
    zahlungskonto: { iban: 'DE89370400440532013000', inhaber: 'Muster GbR' },
    texte: { oben: STANDARDTEXT_OBEN, unten: STANDARDTEXT_UNTEN },
    ersetzt: null,
    zahlungszielTage: 30,
    ...aenderung,
  };
}

/** Alle Zeichenketten einer Beschreibung, in Reihenfolge. */
function texte(knoten: unknown): string[] {
  if (typeof knoten === 'string') return [knoten];
  if (Array.isArray(knoten)) return knoten.flatMap(texte);
  if (knoten && typeof knoten === 'object') return Object.values(knoten).flatMap(texte);
  return [];
}

/** Der sichtbare Text einer Zelle; Rechenzeichen im Kopf gehoeren dazu. */
function zelle(knoten: unknown): string {
  if (typeof knoten === 'string') return knoten;
  if (!knoten || typeof knoten !== 'object') return '';
  const k = knoten as { text?: unknown; stack?: unknown[] };
  if (Array.isArray(k.text)) return k.text.map(zelle).join('');
  if (typeof k.text === 'string') return k.text;
  if (k.stack) return k.stack.map(zelle).join(' | ');
  return '';
}

/** Die Aufteilung als Zeilen von Zellentexten, der Kopf zuerst. */
function aufteilung(d: Abrechnungsdokumentdaten): string[][] {
  const tabelle = abrechnungsdokument(d).content.find((k) =>
    typeof k === 'object' && 'table' in k && (k.table as { headerRows?: number }).headerRows === 1) as
    { table: { body: unknown[][] } };
  return tabelle.table.body.map((z) => z.map(zelle));
}

const inhalt = (d: Abrechnungsdokumentdaten) => texte(abrechnungsdokument(d).content).join('\n');
const fusszeile = (d: Abrechnungsdokumentdaten) => texte(abrechnungsdokument(d).footer(1, 2) as Knoten).join(' ');

describe('Formate', () => {
  it('schreibt Betraege und Daten deutsch', () => {
    expect(euro(123456)).toBe('1.234,56 €');
    expect(euro(5)).toBe('0,05 €');
    expect(datumDe('2025-12-31')).toBe('31.12.2025');
  });

  it('setzt die Platzhalter ein und laesst unbekannte stehen', () => {
    expect(fuelleVorlage('{einheit} in {objekt}, {von}–{bis}, {unbekannt}', beispiel()))
      .toBe('EG links in Probestraße 12, 01.01.2025–31.12.2025, {unbekannt}');
  });
});

describe('Was im Dokument steht', () => {
  it('nennt Titel, Empfaenger, Zeitraeume und den Text oben', () => {
    const text = inhalt(beispiel());
    expect(text).toContain('Betriebskostenabrechnung 01.01.2025 bis 31.12.2025');
    expect(text).toContain('Anna Beispiel');
    expect(text).toContain('Guten Tag Anna Beispiel und Bernd Beispiel,');
    expect(text).toContain('für Ihre Wohnung (EG links) im Haus Probestraße 12 für die Zeit vom 01.01.2025 bis 31.12.2025.');
    expect(text).toContain('01.10.2026');
  });

  it('sagt im Kopf jede Angabe einmal (ADR 0371, Punkt 7)', () => {
    /** Die Angaben rechts neben der Anschrift, als Paare aus Name und Wert. */
    const kopf = (d: Abrechnungsdokumentdaten) => {
      const block = abrechnungsdokument(d).content.find((k) =>
        typeof k === 'object' && 'table' in k && (k.layout as unknown) === 'noBorders') as { table: { body: unknown[][] } };
      return block.table.body.map((z) => z.map(zelle));
    };
    // Ganzes Jahr: die Wohnung nur mit ihrer Bezeichnung, das Objekt, keine eigene Nutzung.
    expect(kopf(beispiel())).toEqual([
      ['Datum', '01.10.2026'],
      ['Objekt', 'Probestraße 12'],
      ['Wohnung', 'EG links'],
      ['Zeitraum', '01.01.2025 bis 31.12.2025'],
    ]);
    // Einzug im Jahr: die Nutzung weicht ab und steht da.
    expect(kopf(beispiel({ nutzungszeitraum: { von: '2025-04-01', bis: '2025-12-31' }, tage: { zeitraum: 365, genutzt: 275 } })))
      .toContainEqual(['Ihre Nutzung', '01.04.2025 bis 31.12.2025']);
    // Auszug im Jahr ebenso.
    expect(kopf(beispiel({ nutzungszeitraum: { von: '2025-01-01', bis: '2025-06-30' }, tage: { zeitraum: 365, genutzt: 181 } })))
      .toContainEqual(['Ihre Nutzung', '01.01.2025 bis 30.06.2025']);
  });

  it('druckt die Summe des Rechenkerns und rechnet sie nicht nach', () => {
    // Absichtlich nicht die Summe der Zeilen: das Dokument setzt, es rechnet nicht.
    const text = inhalt(beispiel({ summeCent: 99999 }));
    expect(text).toContain('999,99 €');
    expect(text).not.toContain('1.372,34 €');
  });

  it('weist eine Nachzahlung mit Zahlungsziel und Konto im Brief aus', () => {
    const d = beispiel();
    expect(inhalt(d)).toContain('Ihre Nachzahlung');
    expect(ergebnissatz(d)).toBe('Bitte überweisen Sie die Nachzahlung von 52,34 € innerhalb von 30 Tagen nach Erhalt dieser Abrechnung auf dieses Konto:');
    expect(inhalt(d)).toContain('IBAN DE89 3704 0044 0532 0130 00');
  });

  it('weist ein Guthaben als positiven Betrag aus, ohne Konto im Brief', () => {
    const d = beispiel({ ergebnisCent: -4100 });
    expect(inhalt(d)).toContain('Ihr Guthaben');
    expect(inhalt(d)).toContain('41,00 €');
    expect(inhalt(d)).not.toContain('-41,00 €');
    expect(inhalt(d)).not.toContain('IBAN');
    expect(ergebnissatz(d)).toMatch(/^Das Guthaben von 41,00 € wird Ihnen innerhalb von 30 Tagen/);
  });

  it('sagt es, wenn die Vorauszahlungen genau reichen', () => {
    expect(ergebnissatz(beispiel({ ergebnisCent: 0 }))).toMatch(/weder eine Nachzahlung noch ein Guthaben/);
  });

  it('laesst die Heizkosten-Vorauszahlung weg, wenn es keine gab', () => {
    expect(inhalt(beispiel())).toContain('Ihre Vorauszahlungen für Heizkosten');
    expect(inhalt(beispiel({ vorauszahlungHeizkostenCent: 0 }))).not.toContain('Vorauszahlungen für Heizkosten');
  });

  it('erlaeutert die Schluessel nicht mehr und nennt keine Belegeinsicht (Lasse, 2026-10-01)', () => {
    const text = inhalt(beispiel());
    expect(text).not.toContain('So wurde verteilt');
    expect(text).toContain('Auf einen Blick');
    expect(text).not.toContain('Belege');
  });

  it('zeigt die Bankverbindung in der Fusszeile, in Vierergruppen', () => {
    expect(fusszeile(beispiel())).toContain('Muster GbR · IBAN DE89 3704 0044 0532 0130 00');
    expect(fusszeile(beispiel())).toContain('Seite 1 von 2');
  });
});

describe('Ein Name je Kostenart, ein Absender (ADR 0380)', () => {
  it('nennt eine Kostenart mit einem Namen, wo der Katalog zwei traegt', () => {
    const d = beispiel({
      zeilen: [
        { bezeichnung: 'Niederschlagswasser, Regenwasser', schluessel: 'wohnflaeche', gesamtCent: 16206, vorwegabzugCent: 0, umgelegtCent: 16206, bezug: { gesamt: '361,0 m²', wohnung: '104,0 m²' }, anteilCent: 4668 },
        { bezeichnung: 'Gebäudereinigung und Ungezieferbekämpfung', schluessel: 'einheiten', gesamtCent: 85680, vorwegabzugCent: 0, umgelegtCent: 85680, bezug: { gesamt: '3 Wohnungen', wohnung: '1' }, anteilCent: 28560 },
        { bezeichnung: 'Grundsteuer', schluessel: 'wohnflaeche', gesamtCent: 97581, vorwegabzugCent: 0, umgelegtCent: 97581, bezug: { gesamt: '361,0 m²', wohnung: '104,0 m²' }, anteilCent: 28111 },
      ],
    });
    const zeilen = aufteilung(d).map((z) => z[0]);
    expect(zeilen).toContain('Niederschlagswasser');
    expect(zeilen).toContain('Gebäudereinigung');
    expect(zeilen).toContain('Grundsteuer');
    expect(inhalt(d)).not.toContain('Regenwasser');
    expect(inhalt(d)).not.toContain('Ungeziefer');
  });

  it('laesst einen Namen, den es nicht kennt, wie er ist', () => {
    expect(briefname('Grundsteuer')).toBe('Grundsteuer');
    expect(briefname('Dachrinnenreinigung')).toBe('Dachrinnenreinigung');
  });

  it('kennt nur Namen des Katalogs, und kein Briefname ist doppelt oder ein anderer Katalogname', () => {
    const katalog = new Set(KATALOG.map((k) => k.bezeichnung));
    for (const name of Object.keys(BRIEFNAME)) expect(katalog, name).toContain(name);
    const briefnamen = Object.values(BRIEFNAME);
    expect(new Set(briefnamen).size).toBe(briefnamen.length);
    for (const name of briefnamen) expect(katalog.has(name), name).toBe(false);
  });

  it('nennt in der Fusszeile den Absender, wenn das Konto so heisst', () => {
    expect(bankzeile(beispiel())).toBe('Muster GbR · IBAN DE89 3704 0044 0532 0130 00');
    const d = beispiel({ zahlungskonto: { iban: 'DE89370400440532013000', inhaber: 'muster  GbR ' } });
    expect(bankzeile(d)).toBe('Muster GbR · IBAN DE89 3704 0044 0532 0130 00');
  });

  it('nennt einen abweichenden Kontoinhaber als solchen, nicht als zweiten Absender', () => {
    const d = beispiel({ zahlungskonto: { iban: 'DE89370400440532013000', inhaber: 'Anna Muster' } });
    expect(fusszeile(d)).toContain('Muster GbR · Kontoinhaber Anna Muster · IBAN DE89 3704 0044 0532 0130 00');
    expect(fusszeile(d).startsWith('Anna Muster')).toBe(false);
  });

  it('stuft die Ruecksendeangabe und haelt sie im Anschriftfeld (Testlauf 2026-10-15)', () => {
    const d = beispiel({ absender: { name: 'Muster und Beispiel Grundstücks eGbR', anschrift: ['Uebungsweg 7', '34117 Uebungsstadt'], kontakt: [] } });
    const knoten = abrechnungsdokument(d).content.find((k) =>
      typeof k === 'object' && 'table' in k && JSON.stringify(k).includes('ruecksendung')) as { table: { widths: number[]; body: unknown[][] } };
    expect(knoten.table.widths).toEqual([Math.round(85 * 72 / 25.4 * 100) / 100]);
    expect(texte(knoten.table.body)).toEqual(['Muster und Beispiel Grundstücks eGbR', 'Uebungsweg 7 · 34117 Uebungsstadt', 'ruecksendung']);
  });

  it('sagt beim Messdienst, wo die Aufteilung steht', () => {
    expect(inhalt(beispiel())).toContain(MESSDIENST_GRUPPENKOPF);
    // Ohne „seine“, das sich las, als sei die Wohnung gemeint (ADR 0508).
    expect(MESSDIENST_GRUPPENKOPF).toBe('Vom Messdienst abgerechnet, siehe die Abrechnung des Messdienstes für Ihre Wohnung');
  });
});

describe('Die Aufteilung nach Schluesseln', () => {
  it('nennt je Schluessel einmal, welcher Teil auf die Wohnung faellt', () => {
    const rows = aufteilung(beispiel());
    expect(rows[0]).toEqual(['Kostenart', 'Gesamtkosten', 'Ihr Anteil']);
    expect(rows[1][0]).toBe('Nach Wohnfläche: Ihre Wohnung 120,0 m² von 480,0 m²');
    expect(rows[2]).toEqual(['Grundsteuer', '1.200,00 €', '300,00 €']);
    expect(rows[3][0]).toBe('Nach Personen: Ihre Wohnung 2,0 Pers. von 6,0 Pers.');
    expect(rows[5][0]).toBe(MESSDIENST_GRUPPENKOPF);
    expect(rows[rows.length - 1]).toEqual(['Ihre Kosten', '', '1.372,34 €']);
  });

  it('ordnet die Gruppen fest nach Schluessel, nicht nach dem Auftreten (ADR 0347, Punkt 5)', () => {
    const [grundsteuer, muell, heizung] = beispiel().zeilen;
    const d = beispiel({ zeilen: [heizung, muell, grundsteuer] });
    expect(gruppen(d).map((g) => g.zeilen.map((z) => z.bezeichnung))).toEqual([
      ['Grundsteuer'], ['Müllabfuhr'], ['Heizung und Warmwasser'],
    ]);
    // Innerhalb einer Gruppe bleibt die Folge des Standes.
    const zwei = beispiel({ zeilen: [{ ...grundsteuer, bezeichnung: 'Versicherung' }, grundsteuer] });
    expect(gruppen(zwei)[0].zeilen.map((z) => z.bezeichnung)).toEqual(['Versicherung', 'Grundsteuer']);
  });

  it('fasst Zeilen mit demselben Schluessel und derselben Groesse zusammen', () => {
    const d = beispiel({
      zeilen: [
        ...beispiel().zeilen,
        { bezeichnung: 'Hauswart', schluessel: 'wohnflaeche', gesamtCent: 60000, vorwegabzugCent: 0, umgelegtCent: 60000, bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: 15000 },
        { bezeichnung: 'Hausreinigung', schluessel: 'nicht_umlagefaehig', gesamtCent: 9000, vorwegabzugCent: 0, umgelegtCent: 9000, bezug: null, anteilCent: 0 },
      ],
    });
    const g = gruppen(d);
    expect(g.map((x) => x.zeilen.map((z) => z.bezeichnung))).toEqual([
      ['Grundsteuer', 'Hauswart'], ['Müllabfuhr'], ['Heizung und Warmwasser'],
    ]);
  });

  it('laesst nicht umlagefaehige Kosten weg; sie traegt der Vermieter', () => {
    const d = beispiel({
      zeilen: [{ bezeichnung: 'Verwaltung', schluessel: 'nicht_umlagefaehig', gesamtCent: 9000, vorwegabzugCent: 0, umgelegtCent: 9000, bezug: null, anteilCent: 0 }],
    });
    expect(inhalt(d)).not.toContain('Verwaltung');
  });

  describe('Kostenarten, an denen der Mieter 0,00 € traegt (#433, #568)', () => {
    // Die drei Faelle aus der Entscheidung von Lasse am 2026-10-02, verteilt so,
    // dass zwei davon allein eine Gruppe bilden wuerden ("Nach Wohnungen",
    // "Nur Ihre Wohnung") und einer in einer Gruppe mit Betrag steht.
    const gesamtNull = { bezeichnung: 'Müllbeseitigung (Stadt)', schluessel: 'einheiten' as const, gesamtCent: 0, vorwegabzugCent: 0, umgelegtCent: 0, bezug: { gesamt: '4 Wohnungen', wohnung: '1 Wohnung' }, anteilCent: 0 };
    const andereWohnung = { bezeichnung: 'Reparatur Therme OG rechts', schluessel: 'direktzuordnung' as const, gesamtCent: 45000, vorwegabzugCent: 0, umgelegtCent: 45000, bezug: null, anteilCent: 0 };
    const ganzVorweg = { bezeichnung: 'Werbeanlage', schluessel: 'wohnflaeche' as const, gesamtCent: 30000, vorwegabzugCent: 30000, umgelegtCent: 0, bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: 0 };
    const mitNull = beispiel({ zeilen: [...beispiel().zeilen, gesamtNull, andereWohnung, ganzVorweg] });

    it('stehen nicht im Dokument, und eine Gruppe nur aus ihnen entsteht nicht', () => {
      expect(aufteilung(mitNull)).toEqual(aufteilung(beispiel()));
      expect(gruppen(mitNull).map((g) => g.zeilen.map((z) => z.bezeichnung))).toEqual([
        ['Grundsteuer'], ['Müllabfuhr'], ['Heizung und Warmwasser'],
      ]);
      const text = inhalt(mitNull);
      for (const weg of ['Müllbeseitigung', 'Therme', 'Werbeanlage', 'Nach Wohnungen', 'Nur Ihre Wohnung', 'Gewerbe', '450,00 €']) {
        expect(text).not.toContain(weg);
      }
    });

    it('jeder Fall fuer sich', () => {
      for (const z of [gesamtNull, andereWohnung, ganzVorweg]) {
        expect(gruppen(beispiel({ zeilen: [z] }))).toEqual([]);
      }
    });

    it('ohne Satz dazu, und die Summe bleibt die des Rechenkerns (Lasse, 2026-10-02)', () => {
      const text = inhalt(mitNull);
      expect(text).not.toMatch(/nicht aufgeführt|nicht aufgefuehrt|ausgelassen/i);
      expect(text).not.toMatch(/(^|[^\d.])0,00 €/m);
      expect(aufteilung(mitNull).at(-1)).toEqual(['Ihre Kosten', '', '1.372,34 €']);
      // Gesetzt wird summeCent, auch wenn sie nicht die Summe der Zeilen ist.
      expect(aufteilung(beispiel({ ...mitNull, summeCent: 99999 })).at(-1)).toEqual(['Ihre Kosten', '', '999,99 €']);
    });

    it('was der Mieter traegt, bleibt: die eigene Wohnung direkt, ein Teilabzug, eine Gutschrift', () => {
      const bleibt = beispiel({
        zeilen: [
          { ...andereWohnung, bezeichnung: 'Reparatur Therme EG links', anteilCent: 45000 },
          { ...ganzVorweg, vorwegabzugCent: 10000, umgelegtCent: 20000, anteilCent: 5000 },
          { bezeichnung: 'Erstattung Wasser', schluessel: 'wohnflaeche', gesamtCent: -4000, vorwegabzugCent: 0, umgelegtCent: -4000, bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: -1000 },
        ],
      });
      // In fester Folge der Schluessel, Wohnflaeche vor „Nur Ihre Wohnung“
      // (ADR 0347, Punkt 5); bis zum 2026-10-13 in der Folge des Auftretens.
      expect(gruppen(bleibt).flatMap((g) => g.zeilen.map((z) => z.bezeichnung)))
        .toEqual(['Werbeanlage', 'Erstattung Wasser', 'Reparatur Therme EG links']);
    });
  });

  describe('Kostenart, die der Mietvertrag nicht vereinbart (ADR 0433, Punkt 7; #1685)', () => {
    const nichtVereinbart: Abrechnungszeile = {
      bezeichnung: 'Gartenpflege', schluessel: 'wohnflaeche', gesamtCent: 80000, vorwegabzugCent: 0, umgelegtCent: 80000,
      bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: 0, nichtUmgelegt: true,
    };
    const d = beispiel({ zeilen: [...beispiel().zeilen, nichtVereinbart] });

    it('steht mit 0,00 € in ihrer Gruppe, mit dem Vermerk darunter', () => {
      expect(gruppen(d)[0].zeilen.map((z) => z.bezeichnung)).toEqual(['Grundsteuer', 'Gartenpflege']);
      const zeile = aufteilung(d).find((z) => z[0].startsWith('Gartenpflege'));
      expect(zeile?.[2]).toBe('0,00 €');
      expect(inhalt(d)).toContain(NICHT_UMGELEGT_VERMERK);
      expect(NICHT_UMGELEGT_VERMERK).toBe('Nicht umgelegt: im Mietvertrag nicht vereinbart.');
    });

    it('auch allein bildet sie eine Gruppe; die Summe bleibt die des Rechenkerns', () => {
      expect(gruppen(beispiel({ zeilen: [nichtVereinbart] })).map((g) => g.zeilen.length)).toEqual([1]);
      expect(aufteilung(d).at(-1)).toEqual(['Ihre Kosten', '', '1.372,34 €']);
    });

    it('der Server gibt die Angabe des Rechenkerns an den Brief weiter', () => {
      const server = readFileSync(join(process.cwd(), 'lib/server/ausgang.ts'), 'utf8');
      expect(server).toContain('...(z.nichtUmgelegtCent !== undefined ? { nichtUmgelegt: true } : {}),');
    });

    it('ohne den Vermerk bleibt eine 0,00-€-Zeile weg wie bisher', () => {
      const { nichtUmgelegt: _weg, ...ohne } = nichtVereinbart;
      void _weg;
      expect(gruppen(beispiel({ zeilen: [ohne] }))).toEqual([]);
      expect(inhalt(beispiel())).not.toContain(NICHT_UMGELEGT_VERMERK);
    });
  });

  it('nennt die Tage im Gruppenkopf, wenn nicht der ganze Zeitraum genutzt wurde', () => {
    expect(aufteilung(beispiel())[1][0]).not.toContain('Tagen');
    const teil = beispiel({ tage: { zeitraum: 365, genutzt: 184 } });
    expect(aufteilung(teil)[1][0]).toBe('Nach Wohnfläche: Ihre Wohnung 120,0 m² von 480,0 m², davon Ihre 184 von 365 Tagen');
    expect(aufteilung(teil)[5][0]).toBe(MESSDIENST_GRUPPENKOPF);
    expect(nutzungshinweis(teil)).toContain('an 184 von 365 Tagen');
  });

  it('druckt keine Formel und keinen Betrag je Einheit (Lasse, 2026-10-01)', () => {
    const text = inhalt(beispiel());
    expect(text).not.toMatch(/[÷×]/);
    expect(text).not.toMatch(/pro (m²|Einheit)/);
    // Ohne Ein- oder Auszug steht unter der Aufteilung kein Satz, auch keiner zum Runden (ADR 0508).
    expect(nutzungshinweis(beispiel())).toBeNull();
    expect(text).not.toContain('gerundet');
  });
});

describe('Vorwegabzug (ADR 0148)', () => {
  it('steht unter der Kostenart, und verteilt wird, was bleibt', () => {
    expect(inhalt(beispiel())).not.toContain('Gewerbe');
    const mit = beispiel({
      zeilen: [{ bezeichnung: 'Grundsteuer', schluessel: 'wohnflaeche', gesamtCent: 120000, vorwegabzugCent: 20000, umgelegtCent: 100000, bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: 25000 }],
    });
    expect(aufteilung(mit)[2]).toEqual(['Grundsteuer | 1.200,00 € abzüglich Gewerbe 200,00 €', '1.000,00 €', '250,00 €']);
  });

  /* Die Einheit, der der Abzug zugeordnet ist (ADR 0266): ihre Zeile steht
     unter eigenem Kopf, nennt die vollen Kosten und keinen Abzug darunter. */
  it('steht bei der Gewerbeeinheit als ihr zugeordneter Anteil', () => {
    const laden = beispiel({
      zeilen: [{ bezeichnung: 'Müllabfuhr', schluessel: 'wohnflaeche', gesamtCent: 120000, vorwegabzugCent: 60000, umgelegtCent: 60000, bezug: null, anteilCent: 60000, vorwegZugeordnet: true }],
    });
    expect(gruppen(laden).map((g) => g.kopf)).toEqual(['Ihnen vorweg zugeordnet']);
    expect(aufteilung(laden)[2]).toEqual(['Müllabfuhr', '1.200,00 €', '600,00 €']);
    expect(inhalt(laden)).not.toContain('abzüglich Gewerbe');
  });

  it('nennt bei einem Teil des Jahres die genutzten Tage', () => {
    const laden = beispiel({
      tage: { zeitraum: 365, genutzt: 184 },
      zeilen: [{ bezeichnung: 'Müllabfuhr', schluessel: 'wohnflaeche', gesamtCent: 120000, vorwegabzugCent: 60000, umgelegtCent: 60000, bezug: null, anteilCent: 30246, vorwegZugeordnet: true }],
    });
    expect(gruppen(laden)[0].kopf).toBe('Ihnen vorweg zugeordnet, davon Ihre 184 von 365 Tagen');
  });
});

describe('Die gezahlte Vorauszahlung (ADR 0303)', () => {
  // Vereinbart 600 + 720 = 1.320,00 €, gezahlt 1.000,00 €, Kosten 1.372,34 €.
  const weniger = () => beispiel({ vorauszahlungGeleistetCent: 100_000, vorauszahlungCent: 100_000, ergebnisCent: 37_234 });

  it('nennt bei Abweichung beide und zieht das Gezahlte ab', () => {
    const text = inhalt(weniger());
    expect(text).toContain('Vereinbarte Vorauszahlungen für Betriebskosten\n600,00 €');
    expect(text).toContain('Vereinbarte Vorauszahlungen für Heizkosten\n720,00 €');
    expect(text).toContain('Von Ihnen gezahlt\n− 1.000,00 €');
    expect(text).not.toContain('Ihre Vorauszahlungen für Betriebskosten');
    expect(text).toContain('Ihre Nachzahlung');
    expect(text).toContain('372,34 €');
  });

  it('bleibt beim gewohnten Bild, wenn vollständig gezahlt wurde', () => {
    const gleich = inhalt(beispiel({ vorauszahlungGeleistetCent: 132_000 }));
    expect(gleich).toBe(inhalt(beispiel()));
    expect(gleich).toContain('Ihre Vorauszahlungen für Betriebskosten\n− 600,00 €');
  });
});

describe('Korrektur (ADR 0243)', () => {
  it('traegt den Satz nur, wenn der Mieter schon eine Fassung bekommen hat', () => {
    expect(inhalt(beispiel())).not.toContain('ersetzt');
    expect(inhalt(beispiel({ ersetzt: '2026-10-05' }))).toContain('Diese Abrechnung ersetzt unsere Abrechnung vom 05.10.2026.');
  });

  it('nennt keine alten Betraege', () => {
    // "Unterschied" kommt im Rechenweg vor (Rundung) und ist hier nicht gemeint.
    const text = inhalt(beispiel({ ersetzt: '2026-10-05' }));
    expect(text).not.toMatch(/\b(bisher|bisherige|alte Abrechnung|Differenz)\b/i);
  });
});

describe('Form', () => {
  it('ist PDF/A-2b auf A4 mit der eingebetteten Schrift (ADR 0244)', () => {
    const doc = abrechnungsdokument(beispiel());
    expect(doc.subset).toBe('PDF/A-2b');
    expect(doc.pageSize).toBe('A4');
    expect(doc.defaultStyle.font).toBe('Commissioner');
  });

  it('wiederholt den Tabellenkopf auf jeder Seite', () => {
    // Eine Tabelle mit dem Kopf der Spalten als Kopfzeile: pdfmake wiederholt
    // sie auf jeder Seite. Dass er wirklich dasteht, prueft das echte PDF unten.
    const tabelle = abrechnungsdokument(beispiel()).content
      .find((k) => typeof k === 'object' && 'table' in k && (k.table as { headerRows?: number }).headerRows === 1);
    expect(tabelle).toBeDefined();
  });

  it('gibt pdfmake die Umbruchregel mit und jeder Zelle der Aufteilung ihre Kennung (ADR 0347, Punkt 6)', () => {
    const doc = abrechnungsdokument(beispiel());
    expect(doc.pageBreakBefore).toBe(umbruchregel);
    const kennungen = texte(JSON.parse(JSON.stringify(doc.content, (k, v) => (k === 'id' ? `KENNUNG ${v}` : v))))
      .filter((t) => t.startsWith('KENNUNG ')).map((t) => t.slice('KENNUNG '.length));
    // Drei Gruppen zu je einer Zeile: drei Koepfe, drei Zeilen zu je drei Zellen, Summe und Hinweis.
    expect(kennungen).toEqual([
      'aufteilung:kopf:0:2:1', 'aufteilung:zeile:0:0:2:1:a', 'aufteilung:zeile:0:0:2:1:b', 'aufteilung:zeile:0:0:2:1:c',
      'aufteilung:kopf:1:2:1', 'aufteilung:zeile:1:0:2:1:a', 'aufteilung:zeile:1:0:2:1:b', 'aufteilung:zeile:1:0:2:1:c',
      'aufteilung:kopf:2:2:1', 'aufteilung:zeile:2:0:2:1:a', 'aufteilung:zeile:2:0:2:1:b', 'aufteilung:zeile:2:0:2:1:c',
      'aufteilung:summe', 'aufteilung:fussnote',
    ]);
  });

  describe('Die Umbruchregel (ADR 0347, Punkt 6; Durchsicht vom 2026-10-13)', () => {
    /** Ein Knoten auf einer Seite, wie pdfmake ihn nennt. */
    const auf = (id: string, ...seiten: number[]) => ({ id, pageNumbers: seiten, startPosition: { pageNumber: seiten[0] } });
    const hilfe = (...danach: ReturnType<typeof auf>[]) => ({ getFollowingNodesOnPage: () => danach });

    it('beginnt vor einem Gruppenkopf eine neue Seite, wenn seine erste Zeile nicht mehr auf ihr steht', () => {
      const kopf = auf('aufteilung:kopf:0:2:3', 2);
      expect(umbruchregel(kopf, hilfe(auf('aufteilung:zeile:0:0:2:3:a', 2)))).toBe(false);
      expect(umbruchregel(kopf, hilfe())).toBe(true);
      // pdfmake fuehrt an einer verschobenen Zeile auch die Stelle ihres ersten Versuchs.
      expect(umbruchregel(kopf, hilfe(auf('aufteilung:zeile:0:0:2:3:a', 3, 2)))).toBe(true);
    });

    it('nimmt eine kurze letzte Gruppe ganz mit, wenn Summe und Hinweis nicht mehr auf die Seite passen', () => {
      const kurz = auf(`aufteilung:kopf:2:2:${LETZTE_GRUPPE_GANZ}`, 2);
      const erste = auf(`aufteilung:zeile:2:0:2:${LETZTE_GRUPPE_GANZ}:a`, 2);
      expect(umbruchregel(kurz, hilfe(erste, auf('aufteilung:summe', 2), auf('aufteilung:fussnote', 2)))).toBe(false);
      expect(umbruchregel(kurz, hilfe(erste, auf('aufteilung:summe', 2)))).toBe(true);
      expect(umbruchregel(kurz, hilfe(erste))).toBe(true);
      // Eine lange letzte Gruppe bleibt; dort haelt die letzte Zeile die Summe.
      const lang = auf(`aufteilung:kopf:2:2:${LETZTE_GRUPPE_GANZ + 1}`, 2);
      expect(umbruchregel(lang, hilfe(auf(`aufteilung:zeile:2:0:2:${LETZTE_GRUPPE_GANZ + 1}:a`, 2)))).toBe(false);
    });

    it('nimmt die letzte Zeile mit auf die neue Seite, wenn die Summe sonst allein dort stuende', () => {
      for (const zelle of ['a', 'b', 'c']) {
        const letzte = auf(`aufteilung:zeile:2:11:2:12:${zelle}`, 3);
        expect(umbruchregel(letzte, hilfe(auf('aufteilung:summe', 3), auf('aufteilung:fussnote', 3)))).toBe(false);
        expect(umbruchregel(letzte, hilfe(auf('aufteilung:fussnote', 4)))).toBe(true);
      }
      // Eine andere Zeile, oder die letzte einer anderen Gruppe, nie.
      expect(umbruchregel(auf('aufteilung:zeile:2:10:2:12:a', 3), hilfe())).toBe(false);
      expect(umbruchregel(auf('aufteilung:zeile:1:3:2:12:a', 3), hilfe())).toBe(false);
      expect(umbruchregel(auf('aufteilung:summe', 3), hilfe())).toBe(false);
      expect(umbruchregel({ id: 'anderes' }, hilfe())).toBe(false);
    });
  });

  it('steht ohne gedruckte Kostenart mit Kopf und Summe da', () => {
    const leer = beispiel({ zeilen: [], summeCent: 0 });
    expect(aufteilung(leer)).toEqual([['Kostenart', 'Gesamtkosten', 'Ihr Anteil'], ['Ihre Kosten', '', '0,00 €']]);
  });
});

describe('Zeichen (ADR 0244, Offene Punkte)', () => {
  it('nimmt Umlaute und erweitertes Latein', () => {
    expect(nichtDruckbar(beispiel({ empfaenger: { namen: ['Łucja Dvořák', 'Søren Ærø'], anschrift: ['Straße 1'] } }))).toEqual([]);
  });

  it('nennt ein Zeichen, das nicht gedruckt werden kann', () => {
    expect(nichtDruckbar(beispiel({ objekt: { bezeichnung: 'Haus ☃' } }))).toEqual(['☃']);
  });
});

const schriftDa = existsSync(join(process.cwd(), 'lib', 'server', 'schrift', 'Commissioner-Regular.ttf'));

describe.runIf(schriftDa)('Ein echtes PDF', () => {
  it('entsteht, als PDF/A-2b, mit eingebetteter Schrift', async () => {
    const bytes = await erzeugePdf(abrechnungsdokument(beispiel()));
    const roh = bytes.toString('latin1');
    expect(roh.startsWith('%PDF-1.7')).toBe(true);
    expect(roh).toContain('<pdfaid:part>2</pdfaid:part>');
    expect(roh).toContain('<pdfaid:conformance>B</pdfaid:conformance>');
    expect(roh).toMatch(/\/FontFile2/);
    expect(roh).not.toMatch(/\/BaseFont \/Helvetica/);
  }, 20000);

  // ADR 0508: ohne Ein- oder Auszug und ohne Messdienst steht unter der Summe
  // kein Satz mehr. Der Knoten darunter muss trotzdem auf der Seite stehen,
  // sonst schiebt die Umbruchregel die letzte Zeile samt Summe auf eine neue.
  it('laesst die Aufteilung ohne Satz darunter auf einer Seite', async () => {
    const pdfium = await PDFiumLibrary.init();
    const d = beispiel({ zeilen: beispiel().zeilen.filter((z) => z.schluessel !== 'externe_abrechnung') });
    const dokument = await pdfium.loadDocument(await erzeugePdf(abrechnungsdokument(d)));
    try {
      expect(dokument.getPageCount()).toBe(2);
      const zweite = dokument.getPage(1).getText();
      expect(zweite).toContain('Ihre Kosten');
      expect(zweite).not.toContain('gerundet');
    } finally {
      dokument.destroy();
      pdfium.destroy();
    }
  }, 20000);

  // ADR 0431: die Vorschau traegt ENTWURF auf jeder Seite, die Fassung aus
  // derselben Beschreibung nirgends, und sonst steht auf beiden dasselbe.
  it('setzt ENTWURF auf jede Seite der Vorschau und nicht in die Fassung', async () => {
    const pdfium = await PDFiumLibrary.init();
    const d = beispiel();
    const texte = async (bytes: Buffer) => {
      const dokument = await pdfium.loadDocument(bytes);
      try {
        return Array.from({ length: dokument.getPageCount() }, (_, s) => dokument.getPage(s).getText());
      } finally {
        dokument.destroy();
      }
    };
    try {
      const vorschau = await texte(await erzeugePdf(alsEntwurf(abrechnungsdokument(d))));
      const fassung = await texte(await erzeugePdf(abrechnungsdokument(d)));
      expect(vorschau.length).toBe(fassung.length);
      for (const seite of vorschau) expect(seite).toContain('ENTWURF');
      for (const seite of fassung) expect(seite).not.toContain('ENTWURF');
      expect(vorschau.map((s) => s.replace('ENTWURF', '').replace(/\s+/g, ' ').trim()))
        .toEqual(fassung.map((s) => s.replace(/\s+/g, ' ').trim()));
    } finally {
      pdfium.destroy();
    }
  }, 30000);

  // ADR 0347, Punkt 6. Im Testlauf vom 2026-10-12 stand der Kopf der
  // Messdienstgruppe allein als letzte Zeile der Seite; in der Durchsicht vom
  // 2026-10-13 die Summe allein oben auf einer Seite und eine Seite ohne Kopf
  // der Spalten. Gesetzt wird ueber jede Laenge der ersten Gruppe, die Kopf
  // oder Summe einmal an die Seitengrenze schiebt, mit kurzer und mit langer
  // letzter Gruppe. Auf jeder Seite der Aufteilung muss stehen: der Kopf der
  // Spalten; unter jedem Gruppenkopf eine Zeile; vor der Summe eine Zeile.
  it('setzt keinen Kopf und keine Summe allein und den Kopf der Spalten auf jede Seite', async () => {
    const pdfium = await PDFiumLibrary.init();
    const flaeche = (n: number): Abrechnungszeile => ({
      bezeichnung: `Flächenkosten ${n}`, schluessel: 'wohnflaeche', gesamtCent: 10_000, vorwegabzugCent: 0,
      umgelegtCent: 10_000, bezug: { gesamt: '480,0 m²', wohnung: '120,0 m²' }, anteilCent: 2_500,
    });
    const messdienst = (n: number): Abrechnungszeile => ({
      bezeichnung: `Messdienstkosten ${n}`, schluessel: 'externe_abrechnung', gesamtCent: 20_000, vorwegabzugCent: 0,
      umgelegtCent: 20_000, bezug: null, anteilCent: 5_000,
    });
    const BETRAEGE = /\d,\d\d € [\d.]+,\d\d €$/;
    try {
      let seitenGeprueft = 0;
      for (const [letzte, von, bis] of [[3, 22, 36], [LETZTE_GRUPPE_GANZ + 4, 10, 30]]) {
        for (let anzahl = von; anzahl <= bis; anzahl++) {
          const d = beispiel({
            zeilen: [...Array.from({ length: anzahl }, (_, i) => flaeche(i + 1)), ...Array.from({ length: letzte }, (_, i) => messdienst(i + 1))],
          });
          const dokument = await pdfium.loadDocument(await erzeugePdf(abrechnungsdokument(d)));
          try {
            for (let s = 1; s < dokument.getPageCount(); s++) {
              const zeilen = dokument.getPage(s).getText().split(/\r?\n/).map((z) => z.trim())
                .filter((z) => z !== '' && !/IBAN|Seite \d+ von/.test(z));
              const wo = `${anzahl} + ${letzte} Zeilen, Seite ${s + 1}`;
              seitenGeprueft++;
              expect(zeilen, wo).toContain('Kostenart Gesamtkosten Ihr Anteil');
              zeilen.forEach((z, i) => {
                if (/^(Nach |Vom Messdienst)/.test(z)) expect(zeilen[i + 1] ?? '', `${wo}: Kopf ${z}`).toMatch(/^(Flächen|Messdienst)kosten \d/);
                if (z.startsWith('Ihre Kosten')) expect(zeilen.slice(0, i).some((x) => BETRAEGE.test(x)), `${wo}: Summe`).toBe(true);
              });
              if (zeilen[1]?.startsWith('Jeder Betrag')) throw new Error(`${wo}: Hinweis allein`);
            }
          } finally {
            dokument.destroy();
          }
        }
      }
      expect(seitenGeprueft).toBeGreaterThanOrEqual(36);
    } finally {
      pdfium.destroy();
    }
  }, 120000);
});

// ADR 0357, Folgen vom 2026-10-14 (Lasse, Frage 32: „32 empfehkung
// umsetzen“): eine Direktzuordnung an mehrere Einheiten heisst nie mehr „Nur
// Ihre Wohnung“. Die Zahlen stammen aus dem Rechenkern; hier wird nur gesetzt.
describe('Geteilte Direktzuordnung im Dokument (ADR 0357)', async () => {
  const { bezugText } = await import('@/lib/ausgang/angaben');
  const bezug = (wohnung: number, gesamt: number, herkunft?: 'abrechnung' | 'hand', prozent?: number) => bezugText({
    schluessel: 'direktzuordnung', gesamt, wohnung, personenSkala: undefined, zeitraumTage: 365,
    ...(herkunft ? { anteileHerkunft: herkunft } : {}), ...(prozent !== undefined ? { anteilHundertstelProzent: prozent } : {}),
  });
  const rwm = (b: Abrechnungszeile['bezug'], anteilCent: number): Abrechnungszeile => ({
    bezeichnung: 'Wartung Rauchwarnmelder', schluessel: 'direktzuordnung', gesamtCent: 2374, vorwegabzugCent: 0,
    umgelegtCent: 2374, bezug: b, anteilCent,
  });
  const kopf = (z: Abrechnungszeile, aenderung: Partial<Abrechnungsdokumentdaten> = {}) =>
    gruppen(beispiel({ ...aenderung, zeilen: [z] }))[0].kopf;

  it('aus der alten Abrechnung: „Ihr Anteil 59,99 %“ und „40,00 %“', () => {
    expect(kopf(rwm(bezug(1390, 2317, 'abrechnung', 5999), 1424))).toBe('Ihr Anteil 59,99 %');
    expect(kopf(rwm(bezug(927, 2317, 'abrechnung', 4000), 949))).toBe('Ihr Anteil 40,00 %');
  });

  it('vom Vermieter: „Nach Anteilen: Ihre Wohnung 3 von 5“', () => {
    expect(kopf(rwm(bezug(3, 5, 'hand', 6000), 1424))).toBe('Nach Anteilen: Ihre Wohnung 3 von 5');
    expect(kopf(rwm(bezug(2, 5, 'hand', 4000), 949))).toBe('Nach Anteilen: Ihre Wohnung 2 von 5');
  });

  it('mit Tagen, wenn der Mieter nur einen Teil des Zeitraums da war', () => {
    expect(kopf(rwm(bezug(3, 5, 'hand'), 717), { tage: { zeitraum: 365, genutzt: 184 } }))
      .toBe('Nach Anteilen: Ihre Wohnung 3 von 5, davon Ihre 184 von 365 Tagen');
  });

  // ADR 0510, #1763 (Lasse, 2026-11-17: „Nach Anzahl der …“).
  it('nach Anzahl: „Nach Anzahl der Rauchwarnmelder: Ihre Wohnung 3 von 5“', () => {
    const mitBezeichnung = { ...bezug(3, 5, 'hand')!, anzahl: 'Rauchwarnmelder' };
    expect(kopf(rwm(mitBezeichnung, 1424))).toBe('Nach Anzahl der Rauchwarnmelder: Ihre Wohnung 3 von 5');
    expect(kopf(rwm(mitBezeichnung, 711), { tage: { zeitraum: 365, genutzt: 182 } }))
      .toBe('Nach Anzahl der Rauchwarnmelder: Ihre Wohnung 3 von 5, davon Ihre 182 von 365 Tagen');
  });

  it('an eine einzige Wohnung bleibt es „Nur Ihre Wohnung“', () => {
    expect(bezug(1, 1)).toBeNull();
    expect(kopf(rwm(null, 2374))).toBe('Nur Ihre Wohnung');
  });
});
