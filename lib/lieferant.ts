// Der Name eines Lieferanten, wie er vom Blatt kommt und wie er gedruckt wird.
//
// Steht seit ADR 0363 (Punkt 9) an einer Stelle: das Lesen entfernt einen
// Zusatz "(über …)", den das Blatt nicht traegt, und eine Web-Adresse aus dem
// Logo; das Abrechnungsdokument druckt den Zusatz ohnehin nicht (ADR 0347,
// lib/kostenzeilen.ts). Beide erkennen ihn mit derselben Funktion.
//
// Rein: keine Datenbank, kein Modell (Regel 3). Gerechnet wird nichts.

/**
 * Wo der Zusatz „(über …)“ steht: der letzte Klammerzusatz am Ende, nur wenn
 * er mit „über“ beginnt; eine Klammer darin zaehlt mit. Null, wenn keiner da
 * ist. `vorne` ist der Name davor.
 */
function ueberZusatz(name: string): { vorne: string } | null {
  const text = name.trimEnd();
  if (!text.endsWith(')')) return null;
  // Die oeffnende Klammer zur letzten schliessenden, ueber die Tiefe gezaehlt.
  let tiefe = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === ')') tiefe++;
    else if (text[i] === '(') tiefe--;
    if (tiefe === 0) {
      const innen = text.slice(i + 1, -1).trim();
      return /^(?:über|ueber)\s/i.test(innen) ? { vorne: text.slice(0, i).trimEnd() } : null;
    }
  }
  return null;
}

/**
 * Der Name ohne den Zusatz „(über …)“ am Ende, wie ADR 0261 ihn liest
 * („Stadt (über Stadtwerke)“). Ohne Zusatz unveraendert, bis auf Leerraum am
 * Ende.
 */
export function ohneUeberZusatz(name: string): string {
  return ueberZusatz(name)?.vorne ?? name.trimEnd();
}

/**
 * Ob die Fundstelle des Lieferanten den Zusatz „(über …)“ traegt. ADR 0363,
 * Punkt 9: nur, wenn ein anderes Unternehmen einen Bescheid im Auftrag einer
 * Gemeinde verschickt, und das steht auf dem Blatt als „im Auftrag“, „namens“
 * oder „für die Stadt“ (oder die Gemeinde). Eine Dienststelle derselben Stadt
 * und ein Vermittler („Es betreut Sie …“) tragen nichts davon.
 */
export function traegtUeberZusatz(fundstelle: string | null | undefined): boolean {
  const text = (fundstelle ?? '').replace(/\s+/g, ' ');
  return /\bim auftrag\b/i.test(text)
    || /\bnamens\b/i.test(text)
    || /(?:für|fuer) die (?:stadt|gemeinde)\b/i.test(text);
}

/**
 * Die Endungen, an denen eine Web-Adresse ohne „www.“ und ohne „http“ zu
 * erkennen ist („schornstein-beispiel.de“). Eine feste Liste und kein Muster
 * „Punkt und zwei Buchstaben“: sonst waere „Co.KG“ eine Adresse.
 */
const ENDUNGEN = [
  'de', 'com', 'net', 'org', 'eu', 'info', 'biz', 'at', 'ch', 'io', 'online', 'shop', 'gmbh',
  'nrw', 'berlin', 'hamburg', 'bayern', 'koeln', 'ruhr', 'saarland', 'sachsen',
];

const ADRESSE = new RegExp(
  `^(?:https?://\\S+|www\\.\\S+|[\\p{L}\\d-]+(?:\\.[\\p{L}\\d-]+)*\\.(?:${ENDUNGEN.join('|')})(?:[/:?#]\\S*)?)$`,
  'iu',
);

/** Satzzeichen, die eine Adresse im Namen umschliessen oder abtrennen. */
const RAND = /^[(\[{<„“"'|·•,;:–—-]+|[)\]}>“”"'|·•,;:–—-]+$/g;

/** Ob ein Wort ganz eine Web-Adresse ist, nach dem Abstreifen von Klammer und Strich. */
function istAdresse(wort: string): boolean {
  return ADRESSE.test(wort.replace(RAND, ''));
}

/**
 * Der Name ohne Web-Adresse. ADR 0363, Punkt 9: die Adresse aus dem Logo
 * gehoert nicht zum Namen. Entfernt wird jedes Wort, das ganz eine Adresse
 * ist („www.beispiel.de“, „https://beispiel.de“, „beispiel-dach.de“), samt
 * Klammer oder Strich darum. Eine E-Mail-Adresse bleibt, wie sie ist. Ohne
 * Adresse unveraendert.
 */
export function ohneWebadresse(name: string): string {
  const woerter = name.split(/\s+/).filter((w) => w !== '');
  if (!woerter.some(istAdresse)) return name;
  return woerter.filter((w) => !istAdresse(w)).join(' ').replace(RAND, '').trim();
}

/**
 * Der Lieferant, so eng am Blatt, wie es ihn traegt. ADR 0363, Punkt 9.
 *
 * - Der Zusatz „(über …)“ bleibt nur, wenn die Fundstelle „im Auftrag“,
 *   „namens“ oder „für die Stadt“ (oder die Gemeinde) enthaelt.
 * - Eine Web-Adresse im Namen wird entfernt; im Zusatz steht der Versorger,
 *   und der bleibt, wie er gelesen ist.
 *
 * Null, wenn kein Name bleibt: einer, der nur aus einer Adresse bestand, ist
 * kein gelesener Name. Sonst unveraendert, wo nichts zu entfernen war.
 */
export function lieferantVomBlatt(
  lieferant: string | null | undefined,
  fundstelle: string | null | undefined,
): string | null {
  if (lieferant === null || lieferant === undefined) return null;
  const zusatz = ueberZusatz(lieferant);
  if (zusatz === null) {
    const name = ohneWebadresse(lieferant);
    return name.trim() === '' ? null : name;
  }
  const vorne = ohneWebadresse(zusatz.vorne);
  if (vorne.trim() === '') return null;
  if (!traegtUeberZusatz(fundstelle)) return vorne;
  if (vorne === zusatz.vorne) return lieferant;
  return `${vorne} ${lieferant.trimEnd().slice(zusatz.vorne.length).trim()}`;
}
