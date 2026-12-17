// Die Textprobe ueber den Mietvertrag: steht dort eine eigene Heizung oder
// eigenes Warmwasser der Einheit? (ADR 0487, Punkt 2, Issue #1651)
//
// Wie beim Vorschlag der Heizungsart (ADR 0149) wiegt das Zweite schwerer: ein
// Vertrag, der nichts dazu sagt, oder einer, bei dem es nicht eindeutig ist,
// bekommt **keinen** Vorschlag. Die Gegenbeispiele unten sind Zeilen aus den
// dreizehn Mietvertraegen des Testlaufs „Objekt anlegen“ vom 2026-11-10, ohne
// Namen und Anschriften; an elf davon schlug die erste Fassung der Probe
// falsch an (Durchsicht vom 2026-11-11).

import { describe, expect, it } from 'vitest';
import { heizungImVertrag } from '@/lib/heizung-im-vertrag';

function seiten(...texte: string[]) {
  return texte.map((text, i) => ({ nummer: i + 1, datei: 'beleg-beispiel', text }));
}

const NICHTS = { an_zentralheizung: null, warmwasser_zentral: null, stelle_heizung: null, stelle_warmwasser: null };

/** Die Kleinreparaturklausel, wie sie in jedem der Vordrucke steht. */
const KLEINREPARATUR = 'Die Kosten für auch ohne Verschulden des Mieters notwendige Reparaturen an solchen Gegenständen, welche dem häufigen '
  + 'und unmittelbaren Zugriff des Mieters ausgesetzt sind, nämlich Zentralheizungs- und Warmwasserversorgungsanlagen, an Öfen, Herden';
/** Die Vordruckzeile zur direkten Abrechnung, die fast jedem Vertrag beiliegt. */
const SOWEIT_MOEGLICH = 'e) Soweit möglich, sind Betriebskosten vom Mieter direkt mit den Versorgungsunternehmen bzw. Leistungserbringern '
  + 'abzurechnen, einschließlich der Kosten des Energieverbrauchs (z.B. Strom, Gas, Heizung)';

describe('Der Vertrag sagt es', () => {
  it('das Reihenhaus: an der Versorgerklausel, auch neben den Vordruckzeilen', () => {
    const r = heizungImVertrag(seiten(
      '§ 3 Miete\n|  d) | Heizkosten / Vorauszahlung | direkt an Versorger siehe § 24! | Euro  |',
      `${KLEINREPARATUR}\n${SOWEIT_MOEGLICH}\n5. Soweit der Mieter die Heizung allein betreibt (Etagenheizung), ist er verpflichtet, die Heizung im üblichen Umfang ständig in Betrieb zu halten.`,
      '§ 24 Sonstige Vereinbarungen\nDie Verbrauchskosten, § 3 Absatz 1 d.) Heizung/ Gas und Strom werden vom Mieter direkt an den jeweiligen Betreiber bzw. Versorger bezahlt.',
    ));
    expect(r.an_zentralheizung).toBe('nein');
    expect(r.stelle_heizung).toEqual({ seite: 1, beleg_id: 'beleg-beispiel', zeile: '|  d) | Heizkosten / Vorauszahlung | direkt an Versorger siehe § 24! | Euro  |' });
    // Zum Warmwasser sagt die Klausel nichts.
    expect(r.warmwasser_zentral).toBeNull();
  });

  it('liest die direkte Zahlung an den Versorger in anderen Worten', () => {
    for (const satz of [
      'Heizkosten 0,00 €, die Mieter rechnen die Heizung direkt mit dem Versorger ab.',
      'Die Heizkosten zahlt der Mieter direkt an die Stadtwerke.',
      'Das Gas für die Heizung zahlt der Mieter direkt an das Versorgungsunternehmen.',
    ]) {
      expect(heizungImVertrag(seiten(satz)).an_zentralheizung, satz).toBe('nein');
    }
    expect(heizungImVertrag(seiten('Warmwasser und Heizung zahlt der Mieter direkt an den Energieversorger.')).warmwasser_zentral).toBe('nein');
  });

  it('nimmt eine angekreuzte eigene Heizung oder ein angekreuztes eigenes Warmwasser', () => {
    expect(heizungImVertrag(seiten('Beheizung: ☐ Einzelofen ☒ Etagenheizung')).an_zentralheizung).toBe('nein');
    expect(heizungImVertrag(seiten('Heizung: [x] Gastherme in der Wohnung')).an_zentralheizung).toBe('nein');
    expect(heizungImVertrag(seiten('Warmwasser: ☑ Durchlauferhitzer')).warmwasser_zentral).toBe('nein');
  });
});

describe('Das Reihenhaus als ganzer Vertrag, alle Seiten (zweite Durchsicht vom 2026-11-11)', () => {
  it('schlaegt an der Versorgerklausel an, obwohl der Vordruck die Sammelheizung als Wahl nennt', () => {
    const r = heizungImVertrag(seiten(
      '§ 1 Mietsache\nVermietet wird das Haus Beispielweg 3.\nBeheizung mit _ Einzelöfen _ Etagenheizung\n'
        + 'Sammelheizung mit Gas-Zentralheizung, Heizkörpern und entspr. Wärmemessern;',
      '§ 3 Miete\n|  d) | Heizkosten / Vorauszahlung | direkt an Versorger siehe § 24! | Euro  |',
      `${KLEINREPARATUR}\n${SOWEIT_MOEGLICH}\n# § 13 Zentrale Heizungs- und Warmwasserversorgung\n`
        + '5. Soweit der Mieter die Heizung allein betreibt (Etagenheizung), ist er verpflichtet, die Heizung im üblichen Umfang ständig in Betrieb zu halten.',
      '§ 24 Sonstige Vereinbarungen\nDie Verbrauchskosten, § 3 Absatz 1 d.) Heizung/ Gas und Strom werden vom Mieter direkt an den jeweiligen Betreiber bzw. Versorger bezahlt.',
    ));
    expect(r.an_zentralheizung).toBe('nein');
    expect(r.stelle_heizung?.seite).toBe(2);
    expect(r.warmwasser_zentral).toBeNull();
  });
});

describe('Kein Vorschlag aus den Vordrucken der echten Vertraege', () => {
  it.each([
    ['die Regel fuer eine Etagenheizung, die es geben kann', '5. Soweit der Mieter die Heizung allein betreibt (Etagenheizung), ist er verpflichtet, die Heizung im üblichen Umfang ständig in Betrieb zu halten.'],
    ['die Wartungsklausel', '4. Die Kosten der jährlichen Reinigung und Wartung der Einzelöfen sowie der Gas- oder Elektroheizgeräte gehen voll zu Lasten des Mieters, jedoch nur bis zu einem Gesamtbetrag von 6% der Jahresnettomiete.'],
    ['ein leeres Kaestchen vor den Etagenheizungen', '☐ Kosten der Reinigung und Wartung von Warmwassergeräten und Etagenheizungen'],
    ['die Aufzaehlung ohne Kaestchen', 'mit Einzelofen Kachelofen Etagenheizung'],
    ['eine Tabelle ohne Kaestchen', '|  Beheizung mit | Einzelofen | Kachelofen  |'],
    ['ein Wort allein', 'Etagenheizung\nGasdurchlauferhitzer a)\nElektrodurchlauferhitzer b)'],
    ['die Vordruckzeile zur direkten Abrechnung', SOWEIT_MOEGLICH],
    ['die Heizperiode', '1. Die dem Tagesaufenthalt dienenden Räume werden während der Heizperiode (1. Oktober bis 30. April) mit mindestens 20 Grad C beheizt. Außerhalb der Heizperiode ist es Sache des Mieters, durch eigene Übergangsheizung zu sorgen.'],
    ['eine Vorauszahlung von 0 €', '§ 3 Miete\nKaltmiete 800,00 €\nVorauszahlung Heizkosten 0,00 €'],
    ['Betriebs- und Heizkosten zusammen', 'Vorauszahlung auf die Betriebs- und Heizkosten 250,00 €'],
  ])('%s', (_was, text) => {
    expect(heizungImVertrag(seiten(text))).toEqual(NICHTS);
  });
});

describe('Die Probe schweigt ganz', () => {
  it('wenn eine Zentralheizung angekreuzt ist, auch neben einer angekreuzten Etagenheizung', () => {
    expect(heizungImVertrag(seiten('☐ Einzelofen ☐ Etagenheizung ☑ Zentralheizung Gas', 'Die Heizkosten zahlt der Mieter direkt an die Stadtwerke.'))).toEqual(NICHTS);
    expect(heizungImVertrag(seiten('Beheizung: ☒ Zentralheizung ☒ Etagenheizung'))).toEqual(NICHTS);
  });

  it('wenn eine zentrale Heizung ohne Kaestchen genannt ist und keine Versorgerklausel dasteht', () => {
    expect(heizungImVertrag(seiten('2. Für Zentralheizung/zentrale Brennstoffversorgung ☐ ☐ DM', '☒ Etagenheizung'))).toEqual(NICHTS);
    expect(heizungImVertrag(seiten('Sammelheizung mit X Heizkörpern', '☒ Etagenheizung'))).toEqual(NICHTS);
  });

  it('wenn eine Zeile die Zentralheizung von der Einheit sagt, auch neben einer Versorgerklausel und mit „Wartung“', () => {
    expect(heizungImVertrag(seiten('Die Wohnung hat eine Zentralheizung; Wartung durch den Vermieter.\nHeizkosten zahlt der Mieter direkt an den Versorger.'))).toEqual(NICHTS);
  });

  it('wenn die Zentralheizung angekreuzt ist, auch in einer Zeile ueber Reparatur', () => {
    expect(heizungImVertrag(seiten('☒ Zentralheizung (Reparatur nach § 12)\n☒ Etagenheizung'))).toEqual(NICHTS);
  });

  it('aber nicht wegen der Kleinreparaturklausel oder einer leer angekreuzten Zentralheizung', () => {
    expect(heizungImVertrag(seiten(KLEINREPARATUR, 'Heizung direkt an den Versorger.')).an_zentralheizung).toBe('nein');
    expect(heizungImVertrag(seiten('☐ Zentralheizung ☒ Etagenheizung')).an_zentralheizung).toBe('nein');
  });

  it('wenn eine Vorauszahlung fuer Heizkosten ueber 0 € gelesen ist', () => {
    const text = seiten('Die Heizkosten zahlt der Mieter direkt an die Stadtwerke.');
    expect(heizungImVertrag(text, { heizkostenVorauszahlungCent: 3_000 })).toEqual(NICHTS);
    expect(heizungImVertrag(text, { heizkostenVorauszahlungCent: 0 }).an_zentralheizung).toBe('nein');
    expect(heizungImVertrag(text, { heizkostenVorauszahlungCent: null }).an_zentralheizung).toBe('nein');
  });

  it('bei einer Verneinung und ohne Text', () => {
    expect(heizungImVertrag(seiten('Die Heizkosten zahlt der Mieter nicht direkt an den Versorger.'))).toEqual(NICHTS);
    expect(heizungImVertrag([])).toEqual(NICHTS);
    expect(heizungImVertrag(seiten(''))).toEqual(NICHTS);
  });
});
