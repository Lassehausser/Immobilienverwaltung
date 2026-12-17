// Die Fragebogen an einer Stelle.
//
// Warum es das gibt. Bis zum 2026-09-09 importierte lib/server/modell.ts
// genau ein Schema, fest: rechnung-schema.json. Mit der Weiche aus ADR 0073
// entscheidet sich erst zur Laufzeit, welcher Fragebogen gelesen wird, und der
// Aufrufer muss ihn benennen koennen.
//
// Die Zuordnung Name auf Datei steht hier und nicht in modell.ts, weil sie
// fachlich ist und kein Geheimnis kennt. modell.ts liegt im Schluesselraum
// (ADR 0045, Pruefung 1) und soll so wenig wissen wie moeglich.
//
// Waechst eine Dokumentart zu einem eigenen Fragebogen heran, kommt sie an
// drei Stellen dazu: die Datei, dieser Eintrag, und `schemaFuer` in weiche.ts.
// Ein Test haelt fest, dass keine der drei vergessen wird.

import type { Lesebogen, Schemaname } from './weiche.ts';
import EINORDNUNG from './einordnung-schema.json' with { type: 'json' };
import RECHNUNG from './rechnung-schema.json' with { type: 'json' };
import MESSDIENST from './messdienst-schema.json' with { type: 'json' };
import MIETVERTRAG from './mietvertrag-schema.json' with { type: 'json' };
import MIETANPASSUNG from './mietanpassung-schema.json' with { type: 'json' };
import EIGENE_ABRECHNUNG from './eigene-abrechnung-schema.json' with { type: 'json' };
import SYNONYME from './synonyme.json' with { type: 'json' };

/** Ein Ausgabeschema in der Drahtform, die der Anbieter erwartet. */
export type Fragebogen = {
  name: string;
  strict: boolean;
  schema: Record<string, unknown>;
};

/**
 * Ein Eintrag aus synonyme.json: wie ein Feld auf dem Blatt sonst noch heisst.
 *
 * `auch` sind Woerter, die auf echten Blaettern an der Stelle dieses Feldes
 * standen. `hinweis` sagt, wo das Feld auf einem verbreiteten Formular steht.
 * `gesehen` nennt den Beleg, an dem der Eintrag entstanden ist — ein Eintrag
 * kommt aus einer Messung und nicht aus einer Vermutung. Siehe ADR 0084.
 */
export type Synonym = {
  auch: string[];
  hinweis?: string;
  gesehen?: string[];
};

export const SYNONYMLISTE = SYNONYME as unknown as
  Record<Lesebogen, Record<string, Synonym>> & { $comment?: string };

/**
 * Haengt die Synonyme an die Feldbeschreibungen eines Fragebogens.
 *
 * Warum hier und nicht in der Schemadatei: die Schemadatei beschreibt, **was**
 * ein Feld ist, die Synonymliste, **wie es auf Blaettern heisst**. Das zweite
 * waechst mit jedem gemessenen Fehlgriff und soll ohne Eingriff in das Schema
 * wachsen koennen. Beide gehen zusammen zum Modell — auch aus den
 * Messskripten, die dieselbe Funktion nehmen (ADR 0037).
 *
 * Die Schemadatei bleibt unveraendert; gearbeitet wird an einer Kopie.
 */
export function mitSynonymen(bogen: Lesebogen, fragebogen: Fragebogen): Fragebogen {
  const synonyme = SYNONYMLISTE[bogen] ?? {};
  if (Object.keys(synonyme).length === 0) return fragebogen;

  const kopie = JSON.parse(JSON.stringify(fragebogen)) as Fragebogen;
  const felder = (kopie.schema as { properties?: Record<string, { description?: string }> }).properties ?? {};

  for (const [feld, eintrag] of Object.entries(synonyme)) {
    const eigenschaft = felder[feld];
    if (!eigenschaft) {
      // Ein Feld, das es im Schema nicht gibt. Das faengt der Test in
      // __tests__/schemata.test.ts; hier wird nichts erfunden.
      continue;
    }
    const saetze: string[] = [];
    if (eintrag.auch.length > 0) {
      saetze.push(`Steht auf dem Blatt auch als: ${eintrag.auch.map((w) => `"${w}"`).join(', ')}.`);
    }
    if (eintrag.hinweis) saetze.push(eintrag.hinweis);
    if (saetze.length > 0) {
      eigenschaft.description = `${eigenschaft.description ?? ''} ${saetze.join(' ')}`.trim();
    }
  }
  return kopie;
}

export const SCHEMATA: Record<Schemaname, Fragebogen> = {
  einordnung: EINORDNUNG as Fragebogen,
  rechnung: mitSynonymen('rechnung', RECHNUNG as Fragebogen),
  messdienstabrechnung: mitSynonymen('messdienstabrechnung', MESSDIENST as Fragebogen),
  mietvertrag: mitSynonymen('mietvertrag', MIETVERTRAG as Fragebogen),
  mietanpassung: mitSynonymen('mietanpassung', MIETANPASSUNG as Fragebogen),
  eigene_abrechnung: mitSynonymen('eigene_abrechnung', EIGENE_ABRECHNUNG as Fragebogen),
};

/**
 * Die Rohfassung der Einordnung, wie sie einordnung-schema.json liefert.
 *
 * Drei Felder und kein einziger Wert. Das ist der Zweck: der erste Durchgang
 * sagt, was fuer ein Blatt vorliegt, und sonst nichts.
 */
export type RohEinordnung = {
  dokumentart: string | null;
  begruendung_fundstelle: string | null;
  anmerkung: string | null;
};
