// Woher die Vorauszahlung eines Mietverhaeltnisses stammt: Vertrag, eigene
// Abrechnung, Schreiben oder Eingabe des Vermieters. Issue #919, #1150.
//
// Anlass: die Oberflaeche schrieb „laut Vertrag“ an jede Vorauszahlung, auch
// an eine, die der Vermieter von Hand eingetragen hat oder die aus der
// angekuendigten Aenderung einer alten Abrechnung stammt (ADR 0325).
//
// Rein, ohne Datenbank. Welche Stufe aus einer eigenen Abrechnung stammt,
// sagt die Anpassung, ueber die sie entstanden ist (`trageAnpassungEin` legt
// sie mit dem Dokument der Abrechnung an); die Stufe selbst traegt dann
// `schreiben`. Keine Migration: die Herkunft steht schon in der Datenbank,
// nur nicht an einer Stelle.

import type {
  Betragsherkunft, Personenherkunft, Vorauszahlungsherkunft, Vorauszahlungsstufenherkunft,
} from './vertrag.ts';

/** Der Schluessel einer Stufe: Mietverhaeltnis und Stichtag, wie an der Anpassung. */
export function stufenschluessel(mietverhaeltnisId: string, giltAb: string): string {
  return `${mietverhaeltnisId}|${giltAb}`;
}

/** Eine geltende Anpassung mit Dokument, so viel wie die Herkunft braucht. */
export type Anpassungmitdokument = { mietverhaeltnis_id: string; gilt_ab: string; beleg_id: string | null };

/**
 * Je Stufe, die aus einer eigenen Abrechnung stammt, diese Abrechnung. Rein.
 * `abrechnungen` sind die Dokumente, die eigene Abrechnungen sind, je mit
 * ihrem Jahr (null, wenn sie nicht uebernommen ist).
 */
export function stufenAusAbrechnungen(
  anpassungen: readonly Anpassungmitdokument[],
  abrechnungen: ReadonlyMap<string, string | null>,
): Map<string, Personenherkunft> {
  const raus = new Map<string, Personenherkunft>();
  for (const a of anpassungen) {
    if (a.beleg_id === null || !abrechnungen.has(a.beleg_id)) continue;
    raus.set(stufenschluessel(a.mietverhaeltnis_id, a.gilt_ab), { beleg_id: a.beleg_id, jahr: abrechnungen.get(a.beleg_id) ?? null });
  }
  return raus;
}

/**
 * Die Herkunft einer Stufe fuer die Anzeige. Ein berichtigter Lesefehler ist
 * der Betrag des Vertrags (ADR 0275). Eine Stufe aus einem Schreiben, das eine
 * eigene Abrechnung ist, stammt aus der Abrechnung.
 */
export function herkunftDerVorauszahlung(
  herkunft: Betragsherkunft | undefined,
  ausAbrechnung: Personenherkunft | null,
): Vorauszahlungsherkunft | null {
  switch (herkunft?.art) {
    case 'vertrag': case 'lesefehler': return 'vertrag';
    case 'schreiben': return ausAbrechnung !== null ? 'abrechnung' : 'schreiben';
    case 'hand': return 'eingabe';
    default: return null;
  }
}

/**
 * Die Stufen, die die Mietzeit im Zeitraum beruehren, und ihre gemeinsame
 * Herkunft. Rein. Eine Stufe gilt bis zum Tag vor der naechsten, wie beim
 * Soll (`sollImZeitraum`). Verschiedene Herkunft heisst `gemischt`; eine
 * Stufe ohne Herkunft macht das Ganze unbekannt (null).
 */
export function herkunftImZeitraum(
  stufen: readonly Vorauszahlungsstufenherkunft[],
  mietzeit: { von: string; bis: string | null },
  zeitraum: { von: string; bis: string },
): { herkunft: Vorauszahlungsherkunft | 'gemischt' | null; stufen: Vorauszahlungsstufenherkunft[] } {
  const von = mietzeit.von > zeitraum.von ? mietzeit.von : zeitraum.von;
  const bis = mietzeit.bis !== null && mietzeit.bis < zeitraum.bis ? mietzeit.bis : zeitraum.bis;
  const sortiert = [...stufen].sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab));
  const darin = sortiert.filter((s, i) => {
    const naechste = sortiert[i + 1]?.gueltig_ab;
    return s.gueltig_ab <= bis && (naechste === undefined || naechste > von);
  });
  if (darin.length === 0 || von > bis) return { herkunft: null, stufen: [] };
  const arten = new Set(darin.map((s) => s.herkunft));
  if (arten.has(null)) return { herkunft: null, stufen: darin };
  return { herkunft: arten.size === 1 ? darin[0].herkunft : 'gemischt', stufen: darin };
}
