// Aus mehreren gelesenen Seiten wird eine Lesung.
//
// Warum es das gibt. Das Modell nimmt ein Dokument je Aufruf, und ein Vermieter
// fotografiert jede Seite einzeln. Elf Aufnahmen eines Mietvertrags sind heute
// elf Lesungen, von denen zehn fast leer sind: auf Seite 4 steht kein Mieter,
// auf Seite 7 keine Miete. Gemessen am 2026-09-11 hiess das zehnmal "kein
// Mieter mit Nachnamen" als schwerer Befund und Konfidenz 0 — an Blaettern,
// mit denen alles in Ordnung war.
//
// Zusammengefuegt werden die **Lesungen**, nicht die Bilder. Ein PDF aus elf
// Fotos zu bauen braeuchte eine Bildbibliothek, und die kommt nach ADR 0005
// nicht dazu. Jede Seite wird einzeln gelesen, mit dem Fragebogen des Kopfes,
// und was dabei herauskommt, wird hier vereinigt.
//
// Rein und ohne Netz. Die Gegenrechnung laeuft danach ueber das Ergebnis, als
// waere es von einem Blatt gekommen — dort aendert sich keine Zeile.
//
// Siehe ADR 0088.

import { nurBeschriftung } from './feldverzeichnis.ts';
import { summeUndBausteine } from './summe-und-bausteine.ts';
import {
  antwortetAuf, beginntSchreiben, briefdatumAus, eintragAus, hatEigeneBetraege, istZustimmung, weitereSchreiben, WEITERE,
} from './briefe.ts';

/** Eine gelesene Seite: ihre Nummer im Dokument und was auf ihr stand. */
export type Seitenlesung = {
  /** Eins fuer den Kopf, dann fortlaufend. Die Reihenfolge der Blaetter. */
  seite: number;
  /** Die Rohfassung, wie der Fragebogen sie geliefert hat. */
  gelesen: Record<string, unknown>;
  /**
   * Der erkannte Text der Seite, wo er da ist. Daran erkennt die Vereinigung
   * einer Mietanpassung, ob die Seite ein eigenes Schreiben beginnt oder eine
   * Zustimmungsseite ist (ADR 0392). Ohne Text zaehlen Datum und Betraege.
   */
  text?: string;
};

/**
 * Zwei Seiten nennen dasselbe Feld verschieden.
 *
 * Das ist **kein Befund** der Gegenrechnung und wird auch keiner: die Konfidenz
 * entsteht nach ADR 0037 aus den eigenen Pruefungen und aus nichts sonst, und
 * eine nachtraeglich eingeschobene Zahl koennte niemand nachrechnen. Der
 * Widerspruch sagt etwas ueber die Blaetter, nicht ueber ihren Inhalt.
 *
 * Er ist trotzdem wichtig: er trifft genau den Fall, in dem zwei fremde
 * Dokumente zusammengeklebt wurden.
 */
export type Seitenwiderspruch = {
  feld: string;
  /** Was gilt — der Wert der frueheren Seite. */
  genommen: string;
  /** Was daneben stand, mit der Seite, auf der es stand. */
  verworfen: { seite: number; wert: string }[];
};

export type Verschmolzen = {
  /** Die vereinigte Rohfassung, in derselben Form wie die einer einzelnen Seite. */
  roh: Record<string, unknown>;
  widersprueche: Seitenwiderspruch[];
};

/**
 * Felder, bei denen die spaetere Seite den frueheren Wert nicht widerspricht,
 * sondern ergaenzt.
 *
 * `anmerkung` sammelt, was dem Modell aufgefallen ist; zwei Seiten haben zwei
 * Anmerkungen, und die zweite verwirft die erste nicht. `dokumentart` gehoert
 * dem Kopf: welche Art vorliegt, ist beim Anschluss entschieden worden und
 * nicht auf Seite 7, wo nur das Kleingedruckte steht.
 */
const ANMERKUNG = 'anmerkung';
const VOM_KOPF = 'dokumentart';

function leer(wert: unknown): boolean {
  if (wert === null || wert === undefined) return true;
  if (typeof wert === 'string') return wert.trim() === '' || nurBeschriftung(wert);
  return false;
}

/** Fuer den Vergleich zweier gelesener Werte: Leerraum und Schreibweise egal. */
function vergleichbar(wert: unknown): string {
  return String(wert).trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Der Fingerabdruck eines Listeneintrags, ohne seine Fundstelle.
 *
 * Zwei Blaetter desselben Briefes nennen dieselben Mieter, und ohne diesen
 * Vergleich stuenden sie danach doppelt da. Gemessen am 2026-09-11: das
 * Erhoehungsschreiben nennt zwei Mieter auf beiden Seiten, und die Vereinigung
 * zaehlte vier.
 *
 * Die **Fundstelle bleibt aussen vor**: sie ist der woertliche Ausschnitt von
 * genau diesem Blatt und deshalb auf jeder Seite eine andere, auch wo der Wert
 * derselbe ist.
 */
function fingerabdruck(eintrag: unknown): string {
  if (eintrag === null || typeof eintrag !== 'object') return vergleichbar(eintrag);
  const felder = Object.entries(eintrag as Record<string, unknown>)
    .filter(([feld]) => !feld.endsWith('fundstelle'))
    .map(([feld, wert]) => `${feld}=${wert === null || wert === undefined ? '' : vergleichbar(wert)}`)
    .sort();
  return felder.join('|');
}

/** Ob eine Seite mit dem Fragebogen der Mietanpassung gelesen ist. */
function istAnpassungslesung(gelesen: Record<string, unknown> | null | undefined): boolean {
  return gelesen !== null && gelesen !== undefined && 'schreiben_datum' in gelesen && 'kaltmiete_neu' in gelesen;
}

/**
 * Ob eine Seite ein eigenes Schreiben beginnt. ADR 0392, Durchsicht vom
 * 2026-10-16: dieselben Schutzregeln wie die harte Grenze beim
 * Zusammenfuegen (lib/beleg/zusammenfuegen.ts).
 *
 * Sie traegt ein gelesenes Briefdatum, ist keine Zustimmungsseite, antwortet
 * auf keine andere Seite mit deren Datum, und sie beginnt oben mit Anrede oder
 * Betreff oder nennt eigene neue Betraege. Ohne Text bleibt allein das
 * Briefdatum mit eigenen Betraegen.
 */
function beginntEigenesSchreiben(l: Seitenlesung, andere: readonly (string | null)[]): boolean {
  const datum = briefdatumAus(l.gelesen?.schreiben_datum);
  if (datum === null) return false;
  const betraege = hatEigeneBetraege(l.gelesen ?? {});
  if (l.text === undefined || l.text.trim() === '') return betraege;
  if (istZustimmung(l.text)) return false;
  if (andere.some((d) => d !== null && d !== datum && antwortetAuf(l.text as string, d))) return false;
  return beginntSchreiben(l.text) || betraege;
}

/**
 * Die Seiten einer Mietanpassung, je Schreiben. ADR 0392.
 *
 * Ein Schreiben beginnt an einer Seite, die ein eigenes Schreiben beginnt
 * (`beginntEigenesSchreiben`), und ist an deren Briefdatum zu erkennen. Jede
 * andere Seite gehoert zu einem dieser Schreiben, unabhaengig von der
 * Reihenfolge der Dateien:
 * - antwortet sie auf eines mit dessen Datum, zu diesem;
 * - traegt sie ein eigenes Datum -- die Zustimmungsseite mit dem Tag der
 *   Unterschrift --, zum juengsten Schreiben, das nicht nach ihr liegt, sonst
 *   zum aeltesten;
 * - ohne Datum zum Schreiben der naechsten Seite davor, die einem zugeteilt
 *   ist, und steht sie vorn, zu dem der naechsten danach.
 * Je Schreiben die Seiten in ihrer Reihenfolge, die Seite mit dem Briefkopf
 * zuerst; die Schreiben vom juengsten zum aeltesten. Weniger als zwei
 * Schreiben: leer.
 */
function seitenJeSchreiben(sortiert: readonly Seitenlesung[]): Seitenlesung[][] {
  const daten = sortiert.map((l) => briefdatumAus(l.gelesen?.schreiben_datum));
  const anfang = sortiert.map((l) => beginntEigenesSchreiben(l, daten));
  const briefe = [...new Set(daten.filter((d, i): d is string => d !== null && anfang[i]))].sort();
  if (briefe.length < 2) return [];
  const zuteilung: (string | null)[] = sortiert.map((l, i) => {
    if (anfang[i]) return daten[i];
    const antwort = l.text === undefined ? undefined : briefe.find((b) => antwortetAuf(l.text as string, b));
    if (antwort !== undefined) return antwort;
    const d = daten[i];
    if (d !== null) return [...briefe].reverse().find((b) => b <= d) ?? briefe[0];
    return null;
  });
  const fertig = zuteilung.map((z, i) => z
    ?? [...zuteilung.slice(0, i)].reverse().find((x) => x !== null)
    ?? zuteilung.slice(i + 1).find((x) => x !== null)
    ?? briefe[0]);
  const gruppen = new Map<string, Seitenlesung[]>();
  sortiert.forEach((l, i) => gruppen.set(fertig[i] as string, [...(gruppen.get(fertig[i] as string) ?? []), l]));
  // Innerhalb eines Schreibens die Seite mit dem Briefkopf zuerst: sie
  // gewinnt, gleich in welcher Reihenfolge die Dateien kamen.
  const kopf = new Set(sortiert.filter((_, i) => anfang[i]));
  const mitKopf = (l: Seitenlesung) => (kopf.has(l) ? 0 : 1);
  return [...gruppen.entries()].sort((a, b) => b[0].localeCompare(a[0]))
    .map(([, seiten]) => [...seiten].sort((a, b) => mitKopf(a) - mitKopf(b) || a.seite - b.seite));
}

/**
 * Vereinigt die Lesungen mehrerer Seiten zu einer.
 *
 * **Zwei Schreiben werden nie gemischt** (ADR 0392). Tragen die Seiten einer
 * Mietanpassung verschiedene Briefdaten, wird jedes Schreiben fuer sich
 * vereinigt; das juengste steht vorn, jedes weitere als Eintrag unter
 * `weitere_schreiben`. Welches Schreiben vorn steht und welche Werte zu ihm
 * gehoeren, haengt damit am Briefdatum und nie an der Reihenfolge, in der
 * die Dateien hochgeladen wurden. Bis zum 2026-10-16 gewann hier die fruehere
 * Seite auch gegen ein anderes Schreiben: am 2026-10-08 stand so der Stichtag
 * von 2009 neben der Miete von 2019 (Issue #905).
 *
 * **Die fruehere Seite gewinnt.** Ein Mietvertrag nennt die Anschrift auf Seite
 * 1 und wiederholt sie nirgends; steht auf Seite 9 noch eine, ist es die des
 * Buergen oder der Verwaltung. Dasselbe bei einer Rechnung: der Lieferant steht
 * im Briefkopf, und was auf Seite 3 im Fuss steht, ist die Bankverbindung.
 *
 * Listen werden **aneinandergehaengt**, in Seitenreihenfolge: die Positionen
 * einer dreiseitigen Rechnung sind die Positionen aller drei Blaetter, und die
 * Umlagevereinbarungen eines Vertrags stehen ueber mehrere Seiten verteilt.
 *
 * Ausnahme seit ADR 0516: nennt eine Seite den Rechnungsbetrag in einer
 * Zeile und eine spaetere dieselben Kosten aufgeschluesselt, haengen die
 * Zeilen der spaeteren an der einen Zeile (`summeUndBausteine`).
 *
 * Die Reihenfolge der Eingabe wird nicht veraendert; sortiert wird nach
 * `seite`, damit auch ein nachgereichtes Blatt an seiner Stelle einfliesst.
 */
export function verschmelzeSeiten(lesungen: Seitenlesung[]): Verschmolzen {
  const sortiert = [...lesungen].sort((a, b) => a.seite - b.seite);
  const anpassung = sortiert.some((l) => istAnpassungslesung(l.gelesen));
  const schreiben = anpassung ? seitenJeSchreiben(sortiert) : [];
  if (schreiben.length > 1) {
    const [juengstes, ...aeltere] = schreiben.map(verschmelzeEinSchreiben);
    const weitere = [
      ...(Array.isArray(juengstes.roh[WEITERE]) ? (juengstes.roh[WEITERE] as unknown[]) : []),
      ...aeltere.flatMap((a) => [
        eintragAus(a.roh),
        ...(Array.isArray(a.roh[WEITERE]) ? (a.roh[WEITERE] as unknown[]) : []),
      ]),
    ];
    const roh = { ...juengstes.roh, [WEITERE]: weitere };
    return { roh: { ...roh, [WEITERE]: weitereSchreiben(roh) }, widersprueche: juengstes.widersprueche };
  }
  // Ein Schreiben: die Seite, die es beginnt, zuerst -- sie gewinnt, gleich
  // in welcher Reihenfolge die Dateien kamen, und nicht die Zustimmungsseite
  // mit dem Datum der Unterschrift (ADR 0392, Durchsicht vom 2026-10-16).
  if (anpassung) {
    const daten = sortiert.map((l) => briefdatumAus(l.gelesen?.schreiben_datum));
    const kopf = (l: Seitenlesung) => (beginntEigenesSchreiben(l, daten) ? 0 : 1);
    return verschmelzeEinSchreiben([...sortiert].sort((a, b) => kopf(a) - kopf(b) || a.seite - b.seite));
  }
  // Summe vorn, Bausteine hinten: dieselben Kosten nicht zweimal (ADR 0516).
  return verschmelzeEinSchreiben(summeUndBausteine(sortiert));
}

/** Vereinigt die Seiten eines Dokuments, die fruehere gewinnt. Siehe `verschmelzeSeiten`. */
function verschmelzeEinSchreiben(sortiert: Seitenlesung[]): Verschmolzen {
  const roh: Record<string, unknown> = {};
  const widersprueche = new Map<string, Seitenwiderspruch>();
  const anmerkungen: string[] = [];

  for (const { seite, gelesen } of sortiert) {
    for (const [feld, wert] of Object.entries(gelesen ?? {})) {
      if (Array.isArray(wert)) {
        // Angehaengt, aber ohne Wiederholung: was auf zwei Blaettern
        // wortgleich steht, ist einmal da und nicht zweimal. Ein Brief nennt
        // seine Empfaenger auf jeder Seite, ein Vertrag seine Parteien im Kopf
        // und in der Unterschriftenzeile.
        const bisher = Array.isArray(roh[feld]) ? (roh[feld] as unknown[]) : [];
        const bekannt = new Set(bisher.map(fingerabdruck));
        for (const eintrag of wert) {
          const abdruck = fingerabdruck(eintrag);
          if (bekannt.has(abdruck)) continue;
          bekannt.add(abdruck);
          bisher.push(eintrag);
        }
        roh[feld] = bisher;
        continue;
      }

      if (feld === ANMERKUNG) {
        if (!leer(wert)) anmerkungen.push(`Seite ${seite}: ${String(wert).trim()}`);
        continue;
      }

      if (leer(wert)) {
        if (!(feld in roh)) roh[feld] = wert;
        continue;
      }

      if (leer(roh[feld])) {
        roh[feld] = wert;
        continue;
      }

      // Beide Seiten tragen etwas. Die fruehere gilt.
      if (feld === VOM_KOPF || vergleichbar(roh[feld]) === vergleichbar(wert)) continue;

      const vorhanden = widersprueche.get(feld);
      const verworfen = { seite, wert: String(wert) };
      if (vorhanden) vorhanden.verworfen.push(verworfen);
      else widersprueche.set(feld, { feld, genommen: String(roh[feld]), verworfen: [verworfen] });
    }
  }

  roh[ANMERKUNG] = anmerkungen.length > 0 ? anmerkungen.join(' | ') : null;
  // Die weiteren Schreiben, die einzelne Seiten gelesen haben: jedes einmal,
  // keines mit dem Datum des ersten, nach Datum (ADR 0392).
  if (Array.isArray(roh[WEITERE])) roh[WEITERE] = weitereSchreiben(roh);

  return { roh, widersprueche: [...widersprueche.values()] };
}

/**
 * Die Seitentexte eines Dokuments, aus den abgelegten Rohantworten.
 *
 * Jede Seite hat ihre eigene Antwort des Anbieters, und in ihr steht der
 * erkannte Text. `gehoertDazu()` braucht ihn, um das naechste Blatt zu
 * beurteilen, und `verankereGelesenes()` sucht ueber alle Seiten zugleich.
 */
export function seitentexteAus(rohantwort: unknown): string[] {
  const seiten = (rohantwort as { pages?: { markdown?: string }[] } | null)?.pages ?? [];
  return seiten.map((s) => s.markdown ?? '').filter((t) => t !== '');
}

/**
 * Was eine Seite gelesen hat, aus ihrer abgelegten Rohantwort.
 *
 * Es gibt dafuer **keine eigene Spalte**, und das ist Absicht: die Rohantwort
 * ist unveraendert das, was der Anbieter geliefert hat, und `documentAnnotation`
 * darin ist genau das Feld, aus dem `lib/server/modell.ts` sein `gelesen`
 * macht. Eine zweite Spalte daneben waere dieselbe Auskunft an einem zweiten
 * Ort, und zwei Orte fuer dieselbe Sache laufen auseinander.
 *
 * Der Anbieter liefert das Feld mal als Zeichenkette, mal als Objekt. Beides
 * kommt vor, beides wird hier genommen.
 */
export function gelesenAus(rohantwort: unknown): Record<string, unknown> | null {
  const roh = (rohantwort as { documentAnnotation?: unknown } | null)?.documentAnnotation;
  if (roh === null || roh === undefined) return null;
  if (typeof roh === 'object') return roh as Record<string, unknown>;
  if (typeof roh !== 'string') return null;
  try {
    const geparst: unknown = JSON.parse(roh);
    return geparst !== null && typeof geparst === 'object'
      ? (geparst as Record<string, unknown>)
      : null;
  } catch {
    // Eine Antwort, die kein JSON ist, gibt es nicht zu deuten. Null heisst
    // hier "nichts gelesen" und nicht "leer gelesen".
    return null;
  }
}
