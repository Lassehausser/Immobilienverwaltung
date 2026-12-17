// markierteSachen aus lib/beleg/marke.ts, an den Formen der Vordrucke aus den
// Laeufen vom 2026-10-08 (ADR 0339). Der Aufbau der Zeilen ist der gemessene
// Text der Erkennung; Namen, Strassen und Nummern sind erfunden.

import { describe, expect, it } from 'vitest';
import { ausdruecklichLeereSachen, markierteSachen, nummerAusBezeichnung } from '@/lib/beleg/marke';

const arten = (seiten: string[]) => markierteSachen(seiten).map((s) => (s.art === 'sonstiges' ? s.wort : s.art)).sort();

describe('Mitvermietetes aus der Marke vor dem Wort', () => {
  it('nimmt nur, wovor ein Kreuz steht (Vordruck mit ☑ und Linien)', () => {
    const seite = [
      '## § 1 Mietsache',
      '3 Zimmer',
      '☑ Küche',
      '☑ Keller/Nr.',
      'Abstellraum/Nr.',
      '☑ Garten/Nr.',
      'Stellplatz/Nr.',
      'Garage/Nr.',
      '☑ Es handelt sich um eine Eigentumswohnung',
    ].join('\n');
    expect(arten([seite])).toEqual(['garten', 'keller']);
  });

  it('nimmt kein Kreuz aus der Zeile darunter (Vordruck der Bundesregierung)', () => {
    // Das Modell las hier "☐ Garage ☑ Die genaue Beschreibung ..." und schlug
    // eine Garage und einen Stellplatz vor. Im Text steht vor beiden ☐.
    const seite = [
      'Mitvermietet werden',
      '☐ Garage ☐ Stellplatz Nr. ☐ nach besonderem Garagen-/Stellplatz-Mietvertrag1)',
      '☑ Die genaue Beschreibung der überlassenen Mietsache ist in der Wohnungsbeschreibung enthalten.',
    ].join('\n');
    expect(markierteSachen([seite])).toEqual([]);
  });

  it('nimmt in einer Tabelle die Zelle vor der Sache, nicht die danach', () => {
    // "| Stellplatz Nr. | x | Garage |": das x ist die Marke der Garage.
    const seite = [
      '|  2 | Zimmer | x | Bad mit WC |  | Gäste-WC  |',
      '| --- | --- | --- | --- | --- | --- |',
      '|  x | Küche | x | Terrasse |  | Balkon  |',
      '|  x | Kellerraum Nr. 0 |  | Stellplatz Nr. | x | Garage  |',
    ].join('\n');
    const sachen = markierteSachen([seite]);
    expect(sachen.map((s) => s.art).sort()).toEqual(['garage', 'keller']);
    expect(sachen.find((s) => s.art === 'keller')?.nummer).toBe('0');
  });

  it('liest eine Zahl als Anzahl', () => {
    const seite = [
      '|  3 | Zimmer | 2 | Keller/Nr. | Sonstiges/Wohnungszubehör (z.B. Einbauküche)  |',
      '|   | separates WC | 1 | Stellplatz/Nr. |   |',
      '|  1 | Balkon/Terrasse |  | Garage/Nr. |   |',
    ].join('\n');
    const sachen = markierteSachen([seite]);
    expect(sachen.map((s) => [s.art, s.anzahl]).sort()).toEqual([['keller', 2], ['stellplatz', 1]]);
  });

  it('liest einen Strich auf der Linie als Marke des folgenden Worts', () => {
    // Die Linie steht vor dem Wort: "____ Garage(n) _/_ Einstellplatz ____ Garten".
    expect(arten(['### 4. Sonstiges', 'Garage(n) / Einstellplatz Garten', 'in der TG'])).toEqual(['Einstellplatz']);
    expect(arten(['☐ Garage(n) ☑ Einstellplatz ☐ Garten'])).toEqual(['Einstellplatz']);
  });

  it('macht aus einem Einstellplatz nie einen Stellplatz (ADR 0339, Punkt 6)', () => {
    const sachen = markierteSachen(['☑ Einstellplatz']);
    expect(sachen).toHaveLength(1);
    expect(sachen[0].art).toBe('sonstiges');
  });

  it('nimmt nichts aus der Schlüsselübergabe', () => {
    const seite = [
      '☑ Wohnungstürschlüssel',
      '☑ Kellerschlüssel',
      '☑ Garagenschlüssel',
      'Schließanlage Wohnung 2x Briefkasten 2x Garage Zugangskarte',
      'Haustür 2x Zimmer Keller 1x Handsender Garage',
    ].join('\n');
    expect(markierteSachen([seite])).toEqual([]);
  });

  it('nimmt nichts, was nur mitbenutzt wird, bis zum nächsten Abschnitt', () => {
    const seite = [
      '(3) Der Mieter ist berechtigt, folgende gemeinschaftliche Einrichtungen mitzubenutzen:',
      '☐ Waschküche ☐ Gemeinschaftsantenne Abstellraum/-fläche für',
      '☑ Garten/Hofplatz1) ☐ ____ ☐ Fahrräder/Mofas/Mopeds1)',
      '## § 2 Miete',
      '☑ Garage',
    ].join('\n');
    expect(arten([seite])).toEqual(['garage']);
    expect(markierteSachen(['Die Einrichtungen dürfen mitbenutzt werden: 1 Waschküche, 1 Trockenmöglichkeit, 1 Garage'])).toEqual([]);
  });

  it('nimmt nichts aus Mietzeilen, der Hausordnung oder Pachtflächen', () => {
    const seite = [
      'b) Garage/Stellplatz 0,00 €',
      '|  Nettomiete Garage | 60,00  |',
      'Miete Stellplatz 70.- € zzgl ges. MwSt.',
      'Leichtentzündliche Gegenstände dürfen nicht in den Keller- und Bodenräumen sowie in der Garage gelagert werden.',
      'Es ist nicht gestattet, Mopeds in der Wohnung oder im Keller abzustellen.',
      '1.2 Mitverpachtet sind folgende im Außenplan rot umrandete Außenflächen.',
    ].join('\n');
    expect(markierteSachen([seite])).toEqual([]);
  });

  it('nimmt einen Strich aus Bindestrichen nicht als Marke', () => {
    expect(markierteSachen(['--- Garage(n) --- Tiefgarage --- Stellplatz --- Carport'])).toEqual([]);
  });

  it('übersieht eine Streichung (Issue #982)', () => {
    // Auf dem Papier ist "Garage" gestrichen, daneben Kuerzel und Datum. Im
    // Text der Erkennung steht davon nichts; die Garage gilt als markiert.
    // Dieser Test haelt die Grenze fest, er beschreibt kein Ziel.
    const seite = '|  2 | Kellerraum Nr. 02 u. 03 |  | Stellplatz Nr. | x | Garage 0.23.08.13  |';
    expect(arten([seite])).toEqual(['garage', 'keller']);
  });

  it('nimmt je Art die erste Fundstelle', () => {
    const sachen = markierteSachen(['☑ Garage Nr. 4', '☑ Garage Nr. 7']);
    expect(sachen).toHaveLength(1);
    expect(sachen[0].nummer).toBe('4');
  });

  // Aus der Durchsicht vom 2026-10-11.
  it('nimmt einen Strich zwischen zwei Wörtern nicht als Marke, wo Kästchen stehen oder davor keine Sache', () => {
    expect(markierteSachen(['☐ Garage / Stellplatz'])).toEqual([]);
    expect(markierteSachen(['☐ Keller / Abstellraum'])).toEqual([]);
    expect(markierteSachen(['Heizung / Keller'])).toEqual([]);
    expect(markierteSachen(['nach besonderem Garagen- / Stellplatz-Mietvertrag'])).toEqual([]);
  });

  it('nimmt 0 nicht als Anzahl', () => {
    expect(markierteSachen(['| 0 | Garage |'])).toEqual([]);
    expect(markierteSachen(['0 Stellplätze'])).toEqual([]);
  });

  it('nimmt die Nummer der vorigen Sache nicht als Anzahl der nächsten', () => {
    expect(arten(['☑ Keller Nr. 3 Stellplatz Nr. 5'])).toEqual(['keller']);
    expect(markierteSachen(['Hauptstr. 12 Keller'])).toEqual([]);
    expect(markierteSachen(['Wohnung Nr. 09 Keller'])).toEqual([]);
  });

  it('lässt eine nummerierte Aufzählung unter der Mitbenutzung gesperrt, auch über die Seite hinaus', () => {
    expect(markierteSachen(['Gemeinschaftliche Einrichtungen:\n1. Waschküche\n2. ☑ Garten'])).toEqual([]);
    expect(markierteSachen(['3. Gemeinschaftlich\n☐ Waschküche', '☑ Garten\n4. Sonstiges\n☑ Garage'])
      .map((s) => s.art)).toEqual(['garage']);
    expect(markierteSachen(['☑ Garten / Hofplatz', '☑ Garten-/Hofplatz'])).toEqual([]);
  });

  it('liest Marken durch die Auszeichnung des Markdowns', () => {
    expect(arten(['☑ **Garage**'])).toEqual(['garage']);
    expect(arten(['✔️ Keller'])).toEqual(['keller']);
    expect(arten(['(x) Stellplatz'])).toEqual(['stellplatz']);
  });
});

// #927, #1150: „Nr. 4“ an einer Sache ist ihre Nummer, keine Bezeichnung.
describe('Die Nummer in der Bezeichnung einer Sache', () => {
  it('trennt die Nummer ab', () => {
    expect(nummerAusBezeichnung('Nr. 4')).toEqual({ bezeichnung: null, nummer: '4' });
    expect(nummerAusBezeichnung('Tiefgarage Nr. 12')).toEqual({ bezeichnung: 'Tiefgarage', nummer: '12' });
    expect(nummerAusBezeichnung('Garage, Nr: 3a')).toEqual({ bezeichnung: 'Garage', nummer: '3a' });
    expect(nummerAusBezeichnung('Kellerraum Nr.4')).toEqual({ bezeichnung: 'Kellerraum', nummer: '4' });
  });

  it('nimmt ein vorgedrucktes „Nr.“ ohne Ziffer weder als Nummer noch als Bezeichnung', () => {
    expect(nummerAusBezeichnung('Nr.')).toEqual({ bezeichnung: null, nummer: null });
    expect(nummerAusBezeichnung('Stellplatz Nr.')).toEqual({ bezeichnung: 'Stellplatz', nummer: null });
  });

  it('laesst alles andere stehen', () => {
    expect(nummerAusBezeichnung('Garage 0.23.08.13')).toEqual({ bezeichnung: 'Garage 0.23.08.13', nummer: null });
    expect(nummerAusBezeichnung('Nr. 4 und Nr. 5')).toEqual({ bezeichnung: 'Nr. 4 und Nr. 5', nummer: null });
    expect(nummerAusBezeichnung(null)).toEqual({ bezeichnung: null, nummer: null });
  });
});

/* ADR 0401, Issue #1145: ein leeres Kaestchen am Wort, auf keiner Seite eine
   Marke und nirgends sonst eine fuer dieselbe Art. Die Zeilen sind dem Text der
   Erkennung nachgebaut, ohne Namen. */
const leer = (seiten: string[]) => ausdruecklichLeereSachen(seiten).map((s) => (s.art === 'sonstiges' ? s.wort : s.art)).sort();

describe('Eine ausdruecklich leere Sache', () => {
  it('ist die Garage im Vordruck 10/97: Kaestchen hinter dem Wort, keine Marke', () => {
    const seite = ['# 3. Sonstiges', '', 'Garage(n) ☐ Einstellplatz Garten', '', 'Haus- und Grundbesitzerverein 10/97'].join('\n');
    // Das Kaestchen kann dem Einstellplatz gehoeren; die Garage traegt so oder
    // so keine Marke. Der Garten hat kein Kaestchen am Wort und ist nicht leer.
    expect(leer([seite])).toEqual(['Einstellplatz', 'garage']);
  });

  it('nimmt ein Kaestchen vor dem Wort', () => {
    expect(leer(['☐ Garage(n) ☑ Einstellplatz ☐ Garten'])).toEqual(['garten']);
  });

  // Steht hinter dem Wort eine Marke, gehoert sie vielleicht dem naechsten
  // Wort; leer ist es dann trotzdem nicht.
  it('ist nicht leer, wenn auf einer Seite eine Marke steht', () => {
    expect(leer(['☐ Garage ☑ Stellplatz'])).toEqual([]);
    expect(leer(['☑ Garage ☐ Stellplatz'])).toEqual(['stellplatz']);
  });

  it('nimmt die Tabelle: leeres Kaestchen in der Zelle davor, ein x in der Zelle davor nicht', () => {
    expect(leer(['| ☐ | Garage | ☐ | Keller |'])).toEqual(['garage', 'keller']);
    expect(leer(['| x | Garage | ☐ | Keller |'])).toEqual(['keller']);
  });

  it('ist nicht leer, wenn dieselbe Art anderswo markiert ist', () => {
    expect(leer(['Garage(n) ☐ Einstellplatz Garten', '☑ Garage Nr. 2'])).toEqual(['Einstellplatz']);
  });

  it('kennt ohne Kaestchen nichts als leer: ein Strich ist keines', () => {
    expect(leer(['Garage(n) / Einstellplatz Garten'])).toEqual([]);
    expect(leer(['Garage/Nr.', 'Stellplatz/Nr.'])).toEqual([]);
  });

  // Durchsicht vom 2026-10-18: das Kaestchen am Anfang der naechsten Zelle
  // gehoert dem Wort darin, und eine Ja-Nein-Frage sagt ueber das Kaestchen
  // allein nichts.
  it('nimmt kein Kaestchen, das am Anfang der naechsten Zelle steht, und keine Ja-Nein-Frage', () => {
    expect(leer(['| Garage | ☐ Keller |'])).toEqual(['keller']);
    expect(leer(['Garage ☐ nein ☑ ja'])).toEqual([]);
  });

  it('uebergeht Zeilen mit Geld und Schluesselzeilen', () => {
    expect(leer(['☐ Garage 50,00 EUR'])).toEqual([]);
    expect(leer(['☐ Garagenschlüssel'])).toEqual([]);
  });
});
