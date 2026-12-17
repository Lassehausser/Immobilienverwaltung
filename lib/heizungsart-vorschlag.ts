// Aus dem Wortlaut einer Messdienstabrechnung wird ein Vorschlag fuer die
// Heizungsart -- und ausdruecklich kein Eintrag.
//
// Warum es diese Datei gibt. Die Heizungsart steht in keinem Mietvertrag, und
// viele Vermieter kennen sie nicht auswendig. Bis zum 2026-09-21 wurden sie
// trotzdem im Mietvertrags-Onboarding danach gefragt, also **bevor** irgendein
// Blatt hochgeladen war, aus dem die Antwort abzulesen waere. Die Reihenfolge
// war verkehrt. Hier wird sie umgedreht: das Messdienstblatt nennt seinen
// Brennstoff ohnehin, und daraus entsteht ein Vorschlag.
//
// **Vorschlag und nicht Eintrag.** Nach Regel 8 verlaesst nichts das System
// ohne Freigabe, und nach ADR 0089 wird aus einem gelesenen Beleg ein
// Vorschlag, den der Vermieter bestaetigt. Diese Datei entscheidet nichts;
// sie schlaegt vor, mit dem Wortlaut daneben, aus dem der Vorschlag stammt.
//
// Reine Funktion: kein Netz, keine Datenbank, keine Uhr. → ADR 0149

import { vergleichsform } from './beleg/zuordnung.ts';
import type { Heizungsart } from './vertrag.ts';

/** Ein Vorschlag mit der Stelle, an der er herkommt. */
export type Heizungsartvorschlag = {
  heizungsart: Heizungsart;
  /** Der Wortlaut vom Blatt, unveraendert. Er steht in der Rueckfrage. */
  fundstelle: string;
};

/**
 * Welches Wort auf welche Heizungsart deutet.
 *
 * Die Schluessel stehen in der Vergleichsform: kleingeschrieben, Umlaute auf
 * ae/oe/ue. Gesucht wird, ob der Schluessel im Text **enthalten** ist --
 * "Fluessiggas" traegt "gas", "Heizoel" traegt "oel".
 *
 * Was hier bewusst **fehlt**:
 *
 * - **"Strom".** Er kann eine Waermepumpe meinen oder eine Nachtspeicherung,
 *   und die beiden sind nicht dasselbe Haus. `waermepumpe` steht nur da, wenn
 *   das Blatt das Wort selbst nennt.
 * - **"Nahwaerme".** Naheliegend auf `fernwaerme` zu ziehen und ungemessen:
 *   ob Messdienste das Wort ueberhaupt in dieses Feld schreiben, weiss hier
 *   niemand. Ein geratener Vorschlag ist teurer als ein fehlender, weil er
 *   bestaetigt wird, ohne geprueft zu werden.
 */
const DEUTET_AUF: Record<string, Heizungsart> = {
  erdgas: 'zentral_gas',
  gas: 'zentral_gas',
  heizoel: 'zentral_oel',
  oel: 'zentral_oel',
  fernwaerme: 'fernwaerme',
  pellets: 'pellets',
  waermepumpe: 'waermepumpe',
};

/**
 * Der Vorschlag zu einem Brennstoff, oder `null`.
 *
 * `null` heisst **nicht** "keine gemeinsame Heizung". Es heisst, dass aus
 * diesem Wortlaut nichts folgt -- weil er fehlt, weil er unbekannt ist, oder
 * weil er auf zweierlei deutet. Der Unterschied ist derselbe wie bei der
 * Heizungsart selbst: `keine` ist eine Aussage, leer ist keine.
 *
 * **Das laengste passende Wort entscheidet.** "Fernwaerme aus Erdgas" traegt
 * `fernwaerme` (10 Zeichen) und `gas` (3) -- und ist Fernwaerme, denn womit
 * das Heizwerk seinerseits feuert, geht dieses Haus nichts an. Dieselbe Regel
 * wendet `lib/beleg/zuordnung.ts` auf die Kostenarten an, aus demselben Grund:
 * das genauere Wort weiss mehr.
 *
 * Passen zwei **verschiedene** Heizungsarten gleich lang, ist nichts
 * entschieden und es kommt kein Vorschlag. Geraten wird hier nicht.
 */
export function heizungsartAusBrennstoff(
  brennstoffArt: string | null | undefined,
): Heizungsartvorschlag | null {
  if (typeof brennstoffArt !== 'string') return null;
  const wortlaut = brennstoffArt.trim();
  if (wortlaut === '') return null;

  const text = vergleichsform(wortlaut);

  let beste: Heizungsart | null = null;
  let laenge = 0;
  let mehrdeutig = false;

  for (const [wort, art] of Object.entries(DEUTET_AUF)) {
    if (!text.includes(wort)) continue;
    if (wort.length > laenge) {
      beste = art;
      laenge = wort.length;
      mehrdeutig = false;
    } else if (wort.length === laenge && art !== beste) {
      mehrdeutig = true;
    }
  }

  if (beste === null || mehrdeutig) return null;
  return { heizungsart: beste, fundstelle: wortlaut };
}
