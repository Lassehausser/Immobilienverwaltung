// Woher der Bestand fuer den Doppelverdacht kommt, ADR 0130 und ADR 0314.
//
// Die Regel steht rein in lib/doppelerfassung.ts. Hier steht nur, welche
// Zeilen von `beleg` sie bekommt und wie aus einer Zeile ein Kennzeichen wird.
// Zwei Stellen nehmen das: das Bestaetigen (lib/server/bestaetigen.ts) und die
// Liste (lib/server/belege.ts). Seit ADR 0314 soll der Verdacht beim Laden
// derselbe sein wie beim Bestaetigen; deshalb steht die Auswahl einmal hier
// und nicht an beiden Stellen.
//
// **Welche Zeilen.** Nur Koepfe (`teil_von is null`, ADR 0088): eine
// Folgeseite ist ein Teil ihres Dokuments und kein eigener Beleg. Und nur
// solche, an denen ein Betrag steht: die zweite Regel verlangt, dass Lieferant,
// Betrag und Datum **dastehen**, und ein fehlender Betrag ist kein Betrag ueber
// null Euro. Bis zum 2026-10-07 zaehlten beim Bestaetigen auch Folgeseiten,
// und ein Dokument ohne Betrag galt als eines ueber null.

import type { Belegkennzeichen, Bestandsbeleg } from '../doppelerfassung.ts';

/**
 * Ob eine Zeile von `beleg` in den Bestand gehoert. Beide Stellen filtern
 * damit die geholten Zeilen, damit die Auswahl nur hier steht.
 */
export function zaehltFuerDasDoppel(z: Record<string, unknown>): boolean {
  return (z.teil_von ?? null) === null
    && z.bruttobetrag_cent !== null && z.bruttobetrag_cent !== undefined;
}

/** Aus einer Zeile von `beleg` das, womit die Regel vergleicht. */
export function alsBelegkennzeichen(z: Record<string, unknown>): Belegkennzeichen {
  return {
    id: String(z.id),
    lieferant: (z.lieferant as string | null) ?? null,
    rechnungsnummer: (z.rechnungsnummer as string | null) ?? null,
    rechnungsdatum: (z.rechnungsdatum as string | null) ?? null,
    bruttobetragCent: Number(z.bruttobetrag_cent ?? 0),
    // Die geltende Art: an einem Bescheid zaehlt keine Nummer (ADR 0314).
    dokumentart: (z.geltende_art as string | null) ?? null,
    ...(typeof z.erstellt_am === 'string' ? { erstelltAm: z.erstellt_am } : {}),
  };
}

/**
 * Aus einer Zeile von `beleg` ein Dokument des Bestands fuer die Liste.
 * `abdruecke` sind die Fingerabdruecke aller Dateien des Dokuments, damit
 * dieselbe Datei nicht noch einmal als Doppelverdacht erscheint.
 */
export function alsBestandsbeleg(
  z: Record<string, unknown>,
  abdruecke: readonly string[],
): Bestandsbeleg {
  return {
    ...alsBelegkennzeichen(z),
    objektId: (z.objekt_id as string | null) ?? null,
    erstelltAm: String(z.erstellt_am),
    abdruecke,
    // Ein bestaetigtes Dokument traegt keinen Verdacht mehr (ADR 0365).
    bestaetigt: z.vom_nutzer_geprueft === true,
  };
}
