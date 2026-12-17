import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { escapeAmErklaertext } from "../feld";
import { imOberstenFenster, type Eintrag } from "../fenster";

/* ===========================================================================
   Erklaertext im Fenster (2026-10-14, offen geblieben aus „fenster-fokus“):
   ein Escape schloss den Erklaertext eines Infoknopfs UND das Fenster, in
   dem er stand. Erwartet: ein Escape schliesst nur den Text, das naechste
   das Fenster. Ausserhalb eines Fensters aendert sich nichts.

   Das Projekt hat keine Testumgebung mit DOM (siehe fenster-fokus.test.ts).
   Nachgebaut wird deshalb die Reihenfolge, in der der Browser eine Taste am
   document verteilt: erst die Capture-Hoerer, dann die Bubble-Hoerer, jeweils
   in der Reihenfolge der Anmeldung. Der Erklaertext ist die echte Funktion
   aus feld.tsx; Fenster und Rundgang sind nach ihrer Bedingung nachgebaut,
   und dass diese im Code so steht, pruefen die Bloecke weiter unten.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

type Taste = { key: string; defaultPrevented: boolean; preventDefault(): void };
type Hoerer = (e: Taste) => void;

function nachgebautesDocument() {
  const capture: Hoerer[] = [];
  const bubble: Hoerer[] = [];
  return {
    an(h: Hoerer, alsCapture = false) { (alsCapture ? capture : bubble).push(h); },
    ab(h: Hoerer) {
      for (const liste of [capture, bubble]) { const i = liste.indexOf(h); if (i >= 0) liste.splice(i, 1); }
    },
    druecke(key: string) {
      const e: Taste = { key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      for (const h of [...capture, ...bubble]) h(e);
    },
  };
}

/* Wie components/fenster.ts den Escape behandelt (dort im Hoerer `beiTaste` in useFenster). */
function fensterHoerer(oberstes: () => boolean, onEscape: () => void): Hoerer {
  return (e) => {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    if (!oberstes()) return;
    e.preventDefault();
    onEscape();
  };
}

/* Wie components/tour/rundgang.tsx den Escape behandelt (dort Z. 484-491). */
function rundgangHoerer(fensterOffen: () => boolean, beenden: () => void): Hoerer {
  return (e) => {
    if (e.key !== "Escape") return;
    if (e.defaultPrevented || fensterOffen()) return;
    e.preventDefault();
    beenden();
  };
}

describe("Ein Escape im Fenster schliesst nur den Erklaertext", () => {
  it("erstes Escape: Text zu, Fenster bleibt; zweites Escape: Fenster zu", () => {
    const doc = nachgebautesDocument();
    let fensterOffen = true;
    let textOffen = false;
    const huelleImFenster = { name: "huelle" };
    const stapel: Eintrag[] = [
      { marke: {}, rahmen: { contains: (x: unknown) => x === huelleImFenster }, vorher: null, ersatz: null },
    ];

    /* Erst geht das Fenster auf (meldet sich an), dann der Text darin. */
    const fenster = fensterHoerer(() => fensterOffen, () => { fensterOffen = false; stapel.pop(); doc.ab(fenster); });
    doc.an(fenster);
    textOffen = true;
    const text: Hoerer = (e) =>
      escapeAmErklaertext(e, () => { textOffen = false; doc.ab(text); }, imOberstenFenster(huelleImFenster, stapel));
    doc.an(text, true);

    doc.druecke("Escape");
    expect(textOffen).toBe(false);
    expect(fensterOffen).toBe(true);

    doc.druecke("Escape");
    expect(fensterOffen).toBe(false);
  });

  it("zum Vergleich: ohne Capture und preventDefault schloss ein Escape beide", () => {
    const doc = nachgebautesDocument();
    let fensterOffen = true;
    let textOffen = true;
    doc.an(fensterHoerer(() => fensterOffen, () => { fensterOffen = false; }));
    doc.an((e) => { if (e.key === "Escape") textOffen = false; });
    doc.druecke("Escape");
    expect(textOffen).toBe(false);
    expect(fensterOffen).toBe(false);
  });

  it("andere Tasten schliessen den Text nicht", () => {
    let zu = false;
    const e = { key: "Enter", defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    escapeAmErklaertext(e, () => { zu = true; }, true);
    expect(zu).toBe(false);
    expect(e.defaultPrevented).toBe(false);
  });
});

describe("Ausserhalb eines Fensters bleibt alles wie bisher", () => {
  it("schliesst den Text und laesst die Taste unbehandelt", () => {
    let zu = false;
    const e = { key: "Escape", defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    escapeAmErklaertext(e, () => { zu = true; }, false);
    expect(zu).toBe(true);
    expect(e.defaultPrevented).toBe(false);
  });

  it("der Rundgang sieht dasselbe Escape weiter und unterbricht wie bisher", () => {
    const doc = nachgebautesDocument();
    let textOffen = true;
    let rundgang = "laeuft";
    doc.an(rundgangHoerer(() => false, () => { rundgang = "unterbrochen"; }));
    doc.an((e) => escapeAmErklaertext(e, () => { textOffen = false; }, false), true);
    doc.druecke("Escape");
    expect(textOffen).toBe(false);
    expect(rundgang).toBe("unterbrochen");
  });
});

describe("Der Aufbau im Code", () => {
  const feld = lies("../feld.tsx");
  it("der Erklaertext hoert in der Capture-Phase und fragt, ob er im obersten Fenster liegt", () => {
    expect(feld).toContain('document.addEventListener("keydown", taste, true);');
    expect(feld).toContain('document.removeEventListener("keydown", taste, true);');
    expect(feld).toContain("escapeAmErklaertext(e, schliessen, imOberstenFenster(huelle.current))");
    expect(feld).toContain('import { imOberstenFenster } from "./fenster";');
  });
  it("das Fenster laesst eine behandelte Taste liegen", () => {
    expect(lies("../fenster.ts")).toContain('if (e.key !== "Escape" || e.defaultPrevented) return;');
  });
  it("der Rundgang hoert wie nachgebaut", () => {
    expect(lies("../tour/rundgang.tsx")).toContain("if (e.defaultPrevented || fensterOffen()) return;");
  });
});

/* ===========================================================================
   Pruefrunde 1 (2026-10-14): nur das OBERSTE Fenster zaehlt. Liegt der Text
   unter einem Fenster, darf er das Escape nicht unsichtbar verbrauchen.
   =========================================================================== */

const huelle = { name: "huelle" };
const rahmenMit = (drin: unknown[]) => ({ contains: (x: unknown) => drin.includes(x) });
const eintrag = (drin: unknown[]): Eintrag => ({ marke: {}, rahmen: rahmenMit(drin), vorher: null, ersatz: null });

describe("imOberstenFenster", () => {
  it("wahr, wenn das Element im obersten Fenster liegt", () => {
    expect(imOberstenFenster(huelle, [eintrag([huelle])])).toBe(true);
  });
  it("falsch, wenn das Element unter einem Fenster auf der Seite liegt", () => {
    expect(imOberstenFenster(huelle, [eintrag([])])).toBe(false);
  });
  it("falsch, wenn das Element in Fenster A liegt und B darueber", () => {
    expect(imOberstenFenster(huelle, [eintrag([huelle]), eintrag([])])).toBe(false);
  });
  it("falsch ohne Fenster, ohne Element und ohne Rahmen", () => {
    expect(imOberstenFenster(huelle, [])).toBe(false);
    expect(imOberstenFenster(null, [eintrag([huelle])])).toBe(false);
    expect(imOberstenFenster(huelle, [{ marke: {}, rahmen: null, vorher: null, ersatz: null }])).toBe(false);
  });
  it("liest den Rahmen frisch, falls ein kuenftiges Fenster sein aeusseres Element tauscht", () => {
    /* Kuenftiger Fall, heute tauscht keines der Fenster sein aeusseres
       Element. Wie der Eintrag in useFenster: ein Getter ueber `ref`. */
    const ref: { current: { contains(x: unknown): boolean } | null } = { current: rahmenMit([]) };
    const anfang = ref.current;
    const e: Eintrag = { marke: {}, get rahmen() { return ref.current ?? anfang; }, vorher: null, ersatz: null };
    expect(imOberstenFenster(huelle, [e])).toBe(false);
    ref.current = rahmenMit([huelle]);
    expect(imOberstenFenster(huelle, [e])).toBe(true);
  });
  it("useFenster legt den Rahmen als Getter ueber ref in den Stapel", () => {
    expect(lies("../fenster.ts")).toContain("get rahmen() { return ref.current ?? rahmen; },");
  });
});

describe("Die drei Faelle mit Stapel", () => {
  /* Ein Stapel aus Fenstern; jedes meldet sich am document an, der Text
     zuletzt in der Capture-Phase, wie in feld.tsx. */
  function aufbau(fenster: Array<{ drin: boolean }>) {
    const doc = nachgebautesDocument();
    const stapel: Eintrag[] = [];
    const offen = fenster.map(() => true);
    fenster.forEach((f, i) => {
      const e = eintrag(f.drin ? [huelle] : []);
      stapel.push(e);
      const h = fensterHoerer(
        () => stapel[stapel.length - 1] === e,
        () => { offen[i] = false; stapel.splice(stapel.indexOf(e), 1); doc.ab(h); },
      );
      doc.an(h);
    });
    const zustand = { text: true };
    const text: Hoerer = (ev) =>
      escapeAmErklaertext(ev, () => { zustand.text = false; doc.ab(text); }, imOberstenFenster(huelle, stapel));
    doc.an(text, true);
    return { doc, offen, zustand };
  }

  it("Text im obersten Fenster: erstes Escape nur der Text, zweites das Fenster", () => {
    const { doc, offen, zustand } = aufbau([{ drin: true }]);
    doc.druecke("Escape");
    expect(zustand.text).toBe(false);
    expect(offen).toEqual([true]);
    doc.druecke("Escape");
    expect(offen).toEqual([false]);
  });

  it("Text unter einem Fenster (etwa Rueckfrage oder Sitzungsdialog): ein Escape schliesst Text und Fenster", () => {
    const { doc, offen, zustand } = aufbau([{ drin: false }]);
    doc.druecke("Escape");
    expect(zustand.text).toBe(false);
    expect(offen).toEqual([false]);
  });

  it("Text in Fenster A, B darueber: ein Escape schliesst Text und B, A bleibt", () => {
    const { doc, offen, zustand } = aufbau([{ drin: true }, { drin: false }]);
    doc.druecke("Escape");
    expect(zustand.text).toBe(false);
    expect(offen).toEqual([true, false]);
    doc.druecke("Escape");
    expect(offen).toEqual([false, false]);
  });
});
