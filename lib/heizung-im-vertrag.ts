// Was der Mietvertrag ueber die Heizung der Einheit sagt: eine Textprobe ueber
// die Seitentexte, ohne Modell und ohne neue Frage im Fragebogen. ADR 0487,
// Punkt 2, Issue #1651. Rein.
//
// **Ein Vorschlag zum Pruefen, und nur aus starken Mustern.** Die Probe kennt
// nur ein Nein: eigene Heizung oder eigenes Warmwasser der Einheit. Gezaehlt
// werden zwei Muster:
// - im selben Satz Heizung, Gas oder Waerme und „direkt an (den) Versorger“
//   (oder „direkt mit dem Versorger“), nie in der Vordruckzeile „Soweit
//   moeglich, sind Betriebskosten … direkt mit den Versorgungsunternehmen
//   abzurechnen“;
// - ein **angekreuztes** Kaestchen vor Etagenheizung, Gastherme oder
//   Nachtspeicher, beim Warmwasser vor Durchlauferhitzer, Boiler oder
//   Kombitherme.
// Ein Wort ohne Kaestchen zaehlt nie: in den Vordrucken stehen „Etagenheizung“,
// „Einzeloefen“ und „Gasdurchlauferhitzer“ als Wahl, als Regel fuer den Fall,
// dass es sie gibt („Soweit der Mieter die Heizung allein betreibt“), als
// Wartungsklausel oder in der Aufzaehlung der BetrKV. Zeilen ueber Reinigung
// und Wartung oder mit der BetrKV zaehlen auch angekreuzt nicht.
//
// **Und sie schweigt ganz** bei einer gelesenen Vorauszahlung fuer Heizkosten
// ueber 0 € und bei einem angekreuzten Kaestchen vor „Zentralheizung“ oder
// „Sammelheizung“, auch in einer Zeile ueber Reparatur oder Wartung. Eine
// Zentral- oder Sammelheizung ohne Kaestchen bringt sie ebenfalls zum
// Schweigen, mit zwei Ausnahmen: die Kleinreparaturklausel („Zentralheizungs-
// und Warmwasserversorgungsanlagen“), die in jedem Vordruck steht, und eine
// Vordruckzeile, die nichts ueber die Einheit sagt („Sammelheizung mit
// Gas-Zentralheizung, Heizkoerpern …“), wenn das Dokument eine starke
// Versorgerklausel traegt. Eine Zeile, die es von der Einheit sagt („Die
// Wohnung hat eine Zentralheizung“), bringt sie immer zum Schweigen.
//
// Gemessen am 2026-11-11 an den dreizehn Mietvertraegen des Testlaufs „Objekt
// anlegen“, als ganze Vertraege mit allen Seiten: die erste Fassung schlug bei
// elf an, vier davon mit angekreuzter Zentralheizung; jetzt nur beim
// Reihenhaus, an der Versorgerklausel. Ein falscher Vorschlag kostet mehr als
// ein fehlender (ADR 0149).

/** Eine Seite, so viel wie die Probe braucht. */
export type Heizungstextseite = { nummer: number; datei: string; text: string };

/** Die Stelle, an der die Probe angeschlagen hat: Seite und Zeile, gekuerzt. */
export type Heizungstextstelle = { seite: number; beleg_id: string; zeile: string };

export type HeizungImVertrag = {
  /** Nein: der Vertrag nennt eine eigene Heizung der Einheit. Null: er sagt nichts. */
  an_zentralheizung: 'nein' | null;
  /** Nein: der Vertrag nennt eigenes Warmwasser der Einheit. Null: er sagt nichts. */
  warmwasser_zentral: 'nein' | null;
  /** Die erste Stelle je Angabe, fuer den Verweis am Pruefbildschirm. */
  stelle_heizung: Heizungstextstelle | null;
  stelle_warmwasser: Heizungstextstelle | null;
};

/** Kleingeschrieben, Umlaute als ae, oe, ue, ss; Trennstriche und Mehrfachleerzeichen weg. */
function vergleichsform(text: string): string {
  return text.toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .replace(/(\p{L})-\s*(\p{L})/gu, '$1$2')
    .replace(/[ \t]+/g, ' ');
}

const KAESTCHEN_GESETZT = /^(?:[☑☒■✓✔✗✘]|\[[xX✓✔]\])$/u;
const IRGENDEIN_KAESTCHEN = /[☐□☑☒■✓✔✗✘]|\[[\sxX✓✔]\]/gu;

/** Ob vor `index` auf den letzten 40 Zeichen ein Kaestchen steht, und welches. */
function kaestchenDavor(zeile: string, index: number): 'gesetzt' | 'leer' | null {
  const davor = zeile.slice(0, index);
  const alle = [...davor.matchAll(IRGENDEIN_KAESTCHEN)];
  const letztes = alle[alle.length - 1];
  if (!letztes || davor.length - (letztes.index ?? 0) > 40) return null;
  return KAESTCHEN_GESETZT.test(letztes[0]) ? 'gesetzt' : 'leer';
}

/** Eine zentrale Heizung: angekreuzt oder als Aussage ueber die Einheit genannt, schweigt die Probe. */
const ZENTRAL = /zentralheizung|sammelheizung/g;

/**
 * Die Kleinreparaturklausel, wie sie in jedem Vordruck steht: „Reparaturen an
 * … Zentralheizungs- und Warmwasserversorgungsanlagen“. Nur diese Formulierung
 * ist ausgenommen, nicht jede Zeile ueber Reparatur oder Wartung.
 */
const KLEINREPARATUR = /^zentralheizungs-? ?und warmwasserversorgungsanlage/;

/** Eine Zeile, die die zentrale Heizung von der Einheit sagt, und nicht nur als Wahl im Vordruck nennt. */
const AUSSAGE_ZUR_EINHEIT = /\b(wohnung|mietsache|mietraeume|raeume|einheit|haus)\b[^;\n]{0,60}?(zentralheizung|sammelheizung)|(zentralheizung|sammelheizung)[^;\n]{0,40}?(beheizt|versorgt|angeschlossen)/;

function zentralSchweigen(zeilen: readonly string[], versorgerklausel: boolean): boolean {
  return zeilen.some((z) => [...z.matchAll(ZENTRAL)].some((m) => {
    const kaestchen = kaestchenDavor(z, m.index ?? 0);
    if (kaestchen === 'gesetzt') return true;
    if (kaestchen === 'leer' || KLEINREPARATUR.test(z.slice(m.index ?? 0))) return false;
    return !versorgerklausel || AUSSAGE_ZUR_EINHEIT.test(z);
  }));
}

const VERSORGER = String.raw`(versorger|gasversorger|energieversorger|versorgungsunternehmen|stadtwerke|gaslieferanten?|energielieferanten?)`;
/** „direkt an den (jeweiligen …) Versorger“, „direkt mit dem Versorger“. */
const DIREKT = new RegExp(String.raw`direkt (an|mit) (den |dem |die |das )?[^;\n]{0,40}?${VERSORGER}`);
/** Die Vordruckzeile, die jedem Vertrag beiliegt, und Verneinungen. */
const NIE_DIREKT = /soweit moeglich|abzurechnen|nicht direkt|kein\w* direkt/;
/** Zeilen ueber Reinigung und Wartung und die Aufzaehlung der BetrKV zaehlen nie. */
const NIE = /wartung|reinigung|betrkv|betriebskostenverordnung|§ ?2 /;

const EIGENE_HEIZUNG_ANGEKREUZT = /etagenheizung|gastherme|kombitherme|nachtspeicher/g;
const EIGENES_WARMWASSER_ANGEKREUZT = /durchlauferhitzer|boiler|kombitherme/g;

const HEIZUNG = /heiz|gas|waerme/;

function trifftDirekt(zeile: string, wovon: RegExp): boolean {
  if (NIE.test(zeile) || NIE_DIREKT.test(zeile)) return false;
  return wovon.test(zeile) && DIREKT.test(zeile);
}

function trifftAngekreuzt(zeile: string, muster: RegExp): boolean {
  if (NIE.test(zeile)) return false;
  return [...zeile.matchAll(muster)].some((m) => kaestchenDavor(zeile, m.index ?? 0) === 'gesetzt');
}

function suche(
  seiten: readonly Heizungstextseite[], passt: (zeile: string) => boolean,
): Heizungstextstelle | null {
  for (const s of seiten) {
    for (const roh of s.text.split(/\r?\n/)) {
      if (passt(vergleichsform(roh))) return { seite: s.nummer, beleg_id: s.datei, zeile: roh.trim().slice(0, 160) };
    }
  }
  return null;
}

const NICHTS: HeizungImVertrag = { an_zentralheizung: null, warmwasser_zentral: null, stelle_heizung: null, stelle_warmwasser: null };

/**
 * Was der Vertrag ueber Heizung und Warmwasser der Einheit sagt. Rein.
 * `heizkostenVorauszahlungCent` ist die gelesene Vorauszahlung fuer
 * Heizkosten; ueber 0 € schweigt die Probe.
 */
export function heizungImVertrag(
  seiten: readonly Heizungstextseite[],
  gelesen: { heizkostenVorauszahlungCent?: number | null } = {},
): HeizungImVertrag {
  if ((gelesen.heizkostenVorauszahlungCent ?? 0) > 0) return NICHTS;
  const zeilen = seiten.flatMap((s) => s.text.split(/\r?\n/)).map(vergleichsform);
  const versorgerklausel = zeilen.some((z) => trifftDirekt(z, HEIZUNG));
  if (zentralSchweigen(zeilen, versorgerklausel)) return NICHTS;
  const heizung = suche(seiten, (z) => trifftDirekt(z, HEIZUNG) || trifftAngekreuzt(z, EIGENE_HEIZUNG_ANGEKREUZT));
  const warmwasser = suche(seiten, (z) => trifftDirekt(z, /warmwasser/) || trifftAngekreuzt(z, EIGENES_WARMWASSER_ANGEKREUZT));
  return {
    an_zentralheizung: heizung === null ? null : 'nein',
    warmwasser_zentral: warmwasser === null ? null : 'nein',
    stelle_heizung: heizung,
    stelle_warmwasser: warmwasser,
  };
}
