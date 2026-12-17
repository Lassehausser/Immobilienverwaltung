import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Kein Knopf wartet auf das Lesen. → ADR 0168

   Die Regel ist leicht zurueckzudrehen, ohne dass es jemandem auffaellt: ein
   `await` vor der Leseschleife, ein Wartebildschirm vor der Station, und die
   Einrichtung steht wieder still. Was hier geprueft wird, sind die drei
   Stellen, an denen das passieren wuerde.

   Geprueft wird an den Quelldateien und nicht am gerenderten Bildschirm: alle
   drei tragen "use client" und ziehen React herein.
   =========================================================================== */

function lies(pfad: string): string {
  return readFileSync(new URL(pfad, import.meta.url), "utf8");
}

/* Die Stationen, die Dateien hochladen. Es waren drei; seit ADR 0198 gibt es
   den Schritt "Rechnungen" nicht mehr, und unter seinem Pfad steht nur noch
   eine Weiterleitung. */
const STATIONEN = [
  "../../app/einrichtung/upload/mietvertraege/page.tsx",
  "../../app/einrichtung/upload/abrechnung/page.tsx",
];

describe("Das Lesen haelt niemanden auf", () => {
  it("laesst den Lauf ueber den Seiten wohnen", () => {
    /* Ein Layout ueberlebt den Seitenwechsel, eine Seite nicht. Ohne diese
       Datei stuerbe der Lauf bei jedem "Weiter". */
    const layout = lies("../../app/einrichtung/layout.tsx");
    expect(layout).toContain("Leseprovider");
    expect(layout).toContain("Leseleiste");
  });

  it("stellt keiner Station mehr einen Wartebildschirm vor", () => {
    for (const pfad of STATIONEN) {
      expect(lies(pfad)).not.toContain("Lesebildschirm");
    }
  });

  it("kennt den Wartebildschirm auch nicht mehr als Baustein", () => {
    expect(lies("../upload.tsx")).not.toContain("export function Lesebildschirm");
  });

  it("gibt den Lauf weiter, ohne ihn abzuwarten", () => {
    /* `starte` kehrt zurueck, sobald abgeschickt ist - das Lesen laeuft
       danach. Stuende hier ein `await` um die Schleife, waere die Seite
       wieder festgehalten. */
    const lauf = lies("../lesevorgang.tsx");
    expect(lauf).toContain("void (async () => {");
    expect(lauf).toContain("return true;");
  });

  it("laesst die Seiten nach jedem Blatt nachladen", () => {
    /* Ohne den Takt zeigte die Pruefen-Seite den Stand vom Augenblick ihres
       Aufrufs: leere Karten fuer Blaetter, die inzwischen gelesen sind. */
    const upload = lies("../upload.tsx");
    expect(upload).toContain("const { takt } = useLesevorgang();");
    expect(upload).toContain("if (takt === 0) return;");
  });

  it("laesst die kurzen Schreibknoepfe in Ruhe", () => {
    /* ADR 0168 betrifft das Lesen und nicht das Speichern: "Konto wird
       erstellt" und Geschwister warten weiter, weil der naechste Bildschirm
       ihr Ergebnis braucht und ein zweiter Klick sonst doppelt anlegt. */
    expect(lies("../../app/einrichtung/konto/page.tsx")).toContain("Konto wird erstellt");
    expect(lies("../../app/einrichtung/profil/page.tsx")).toContain("Wird gespeichert");
  });
});

/* Die Mitte darf erklären, aber nicht festhalten. → ADR 0249

   Zurückgedreht wäre das mit einer Zeile: die Uhr weg, und die Leiste steht
   für die ganze Dauer des Lesens mitten über der Seite - ein Wartebildschirm
   unter anderem Namen. Ebenso ein Kreuz in der Mitte, das man erst
   wegklicken muss. */
describe("Die Leiste beginnt in der Mitte und zieht an den Rand", () => {
  const q = lies("../leseleiste.tsx");

  it("steht mindestens MITTE_STEHT_MS in der Mitte und bis das erste Dokument gelesen ist, und gar nicht mehr, wenn das Lesen endet (ADR 0258)", () => {
    expect(q).toContain("export const MITTE_STEHT_MS = 6000;");
    expect(q).toContain("const erstesGelesen = fertig >= 1;");
    expect(q).toContain("if (laeuft && !(mindestensUm && erstesGelesen)) return;");
  });

  it("faengt auch in der Mitte nur mit der Scheibe Klicks ab", () => {
    expect(q).toMatch(/mitte\s*\?\s*"pointer-events-none fixed inset-0/);
  });

  it("sagt in der Mitte, dass man weitermachen kann, und hat dort kein Kreuz", () => {
    expect(q).toContain("Sie können währenddessen");
    expect(q).toContain("{laeuft || mitte ? null : (");
  });

  it("zieht als dieselbe Scheibe, und springt bei reduzierter Bewegung", () => {
    expect(q).toContain('viewTransitionName: "leseleiste"');
    expect(q).toContain("(prefers-reduced-motion: reduce)");
  });
});
