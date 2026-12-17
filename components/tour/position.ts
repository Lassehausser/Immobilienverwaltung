/* Rechnen und Warten fuer den Rundgang - ohne React, damit beides fuer sich
   pruefbar bleibt und nicht in der Komponente versteckt liegt. */

export type Rechteck = { links: number; oben: number; breite: number; hoehe: number };
export type Seite = "rechts" | "links" | "unten" | "oben" | "mittig";
export type Platzierung = { links: number; oben: number; seite: Seite };

/* Abstand zwischen Ziel und Karte sowie zum Fensterrand: a3 aus dem Raster. */
const ABSTAND = 16;

/**
 * Wohin die Textkarte gehoert.
 *
 * Die Reihenfolge ist nicht beliebig: Rechts und links stehen vor unten und
 * oben, weil die Karte dort neben dem Ziel steht, statt es nach oben aus dem
 * Bild zu schieben. Passt nichts, gewinnt die Karte und das Ziel wird nur noch
 * umrandet - lieber ein lesbarer Text ohne Zeigefinger als ein Zeigefinger auf
 * etwas, dessen Erklaerung halb abgeschnitten ist.
 *
 * `navBreite` ist die feste Leiste links: die Karte darf nie darunter
 * rutschen, sonst steht die Erklaerung hinter der Navigation.
 */
export function platziere(
  ziel: Rechteck,
  karte: { breite: number; hoehe: number },
  fenster: { breite: number; hoehe: number },
  navBreite: number,
): Platzierung {
  const rechtsFrei = ziel.links + ziel.breite + ABSTAND + karte.breite <= fenster.breite - ABSTAND;
  const linksFrei = ziel.links - ABSTAND - karte.breite >= navBreite + ABSTAND;
  const untenFrei = ziel.oben + ziel.hoehe + ABSTAND + karte.hoehe <= fenster.hoehe - ABSTAND;
  const obenFrei = ziel.oben - ABSTAND - karte.hoehe >= ABSTAND;

  const klemmeWaagerecht = (x: number) =>
    Math.min(Math.max(x, navBreite + ABSTAND), Math.max(navBreite + ABSTAND, fenster.breite - karte.breite - ABSTAND));
  const klemmeSenkrecht = (y: number) =>
    Math.min(Math.max(y, ABSTAND), Math.max(ABSTAND, fenster.hoehe - karte.hoehe - ABSTAND));

  const nach = (seite: Seite): Platzierung => {
    if (seite === "rechts") {
      return {
        links: klemmeWaagerecht(ziel.links + ziel.breite + ABSTAND),
        oben: klemmeSenkrecht(ziel.oben),
        seite,
      };
    }
    if (seite === "links") {
      return {
        links: klemmeWaagerecht(ziel.links - ABSTAND - karte.breite),
        oben: klemmeSenkrecht(ziel.oben),
        seite,
      };
    }
    if (seite === "unten") {
      return {
        links: klemmeWaagerecht(ziel.links),
        oben: klemmeSenkrecht(ziel.oben + ziel.hoehe + ABSTAND),
        seite,
      };
    }
    return {
      links: klemmeWaagerecht(ziel.links),
      oben: klemmeSenkrecht(ziel.oben - ABSTAND - karte.hoehe),
      seite,
    };
  };

  if (rechtsFrei) return nach("rechts");
  if (linksFrei) return nach("links");
  if (untenFrei) return nach("unten");
  if (obenFrei) return nach("oben");

  /* Nichts passt sauber. Dann **nicht** mittig: die Mitte liegt fast immer
     ueber dem Hervorgehobenen, und eine Erklaerung, die ihren Gegenstand
     verdeckt, ist keine.

     Stattdessen die Seite mit dem meisten Platz, gemessen als Anteil des
     Gebrauchten. Sie ueberlappt allenfalls am Rand, statt mittig darauf zu
     liegen. */
  const platzAnteil: [Seite, number][] = [
    ["rechts", (fenster.breite - (ziel.links + ziel.breite) - ABSTAND * 2) / karte.breite],
    ["links", (ziel.links - navBreite - ABSTAND * 2) / karte.breite],
    ["unten", (fenster.hoehe - (ziel.oben + ziel.hoehe) - ABSTAND * 2) / karte.hoehe],
    ["oben", (ziel.oben - ABSTAND * 2) / karte.hoehe],
  ];
  const beste = platzAnteil.reduce((a, b) => (b[1] > a[1] ? b : a));
  return nach(beste[0]);
}

/**
 * Wartet, bis das Ziel im Dokument steht.
 *
 * Noetig, weil jede Seite ihre Daten selbst nachlaedt: nach einem
 * Seitenwechsel ist das Markup zwar da, die Karte mit den Objekten aber noch
 * nicht. Erst `querySelector`, sonst ein Beobachter auf dem Dokument, dazu
 * eine Frist. Laeuft sie ab, kommt `null` zurueck und der Schritt laeuft ohne
 * Zeigefinger weiter.
 */
export function warteAufZiel(selektor: string, frist = 4000): Promise<Element | null> {
  return new Promise((aufloesen) => {
    if (typeof document === "undefined") {
      aufloesen(null);
      return;
    }
    const sofort = document.querySelector(selektor);
    if (sofort) {
      aufloesen(sofort);
      return;
    }

    let fertig = false;
    const beenden = (treffer: Element | null) => {
      if (fertig) return;
      fertig = true;
      beobachter.disconnect();
      clearTimeout(zeitgeber);
      aufloesen(treffer);
    };

    const beobachter = new MutationObserver(() => {
      const treffer = document.querySelector(selektor);
      if (treffer) beenden(treffer);
    });
    beobachter.observe(document.body, { childList: true, subtree: true });
    const zeitgeber = setTimeout(() => beenden(null), frist);
  });
}
