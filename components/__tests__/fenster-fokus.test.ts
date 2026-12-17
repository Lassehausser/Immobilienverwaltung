import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ersatzFuer, rueckziel, sperreUmgebung, type Knoten } from "../fenster";

/* ===========================================================================
   Die Fenster ueber der Seite (2026-10-14, gefunden bei einer Pruefung):
   Escape kam nach einem Klick auf den Hintergrund nicht mehr an, Umschalt+Tab
   lief auf die Knoepfe darunter, nach dem Schliessen stand der Fokus nicht
   wieder am Ausloeser, und zwei offene Fenster trugen dieselbe `id`.

   Das Projekt hat keine Testumgebung mit DOM (kein jsdom, kein happy-dom in
   vitest.config.ts). Geprueft wird deshalb das Sperren an einem
   nachgebauten Baum und der Rest am Aufbau.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

type Fake = Knoten & { name: string; inert: boolean; children: Fake[]; parentElement: Fake | null };
function knoten(name: string, kinder: Fake[] = [], inert = false): Fake {
  const k: Fake = { name, inert, children: kinder, parentElement: null };
  for (const c of kinder) c.parentElement = k;
  return k;
}

describe("Was neben einem Fenster gesperrt wird", () => {
  it("sperrt die Nachbarn auf jeder Ebene bis zum body, das Fenster nicht", () => {
    const fenster = knoten("fenster");
    const nebenan = knoten("nebenan");
    const rahmen = knoten("rahmen", [knoten("kopf"), fenster, nebenan]);
    const seite = knoten("seite");
    const body = knoten("body", [seite, rahmen]);
    knoten("html", [body, knoten("kopfbereich")]);

    const gesperrt = sperreUmgebung(fenster, body).map((k) => k.name);
    expect(gesperrt.sort()).toEqual(["kopf", "nebenan", "seite"]);
    expect(fenster.inert).toBe(false);
    expect(rahmen.inert).toBe(false);
  });

  it("laesst, was schon gesperrt war, beim zweiten Fenster aus", () => {
    /* Das untere Fenster hat die Seite gesperrt; das obere sperrt nur das
       untere. Beim Schliessen des oberen bleibt die Seite gesperrt. */
    const seite = knoten("seite", [], true);
    const unten = knoten("unten");
    const oben = knoten("oben");
    const body = knoten("body", [seite, unten, oben]);
    expect(sperreUmgebung(oben, body).map((k) => k.name)).toEqual(["unten"]);
  });

  it("ueberspringt Knoten ohne inert, etwa ein SVG", () => {
    const fenster = knoten("fenster");
    const svg = { parentElement: null, children: [] } as unknown as Fake;
    const body = knoten("body", [fenster, svg]);
    expect(sperreUmgebung(fenster, body)).toEqual([]);
  });
});

describe("Der gemeinsame Haken", () => {
  const q = lies("../fenster.ts");
  it("hoert auf Escape am document und nur fuer das oberste Fenster", () => {
    expect(q).toContain('document.addEventListener("keydown", beiTaste);');
    expect(q).toContain("if (stapel[stapel.length - 1]?.marke !== marke) return;");
  });
  it("merkt den Fokus im Rendern und gibt ihn beim Schliessen zurueck", () => {
    expect(q).toContain("document.activeElement");
    expect(q).toContain("rueckziel(vorher, ersatz)?.focus();");
  });
  it("springt nicht zurueck, solange das Fenster noch offen ist", () => {
    /* Im Entwicklungsmodus baut React den Effekt ab und gleich wieder auf. */
    expect(q).toContain("if (stapel.some((e) => e.marke === marke)) return;");
  });
  it("hebt die Sperre vor dem Ruecksprung auf", () => {
    expect(q.indexOf("el.inert = false")).toBeLessThan(q.indexOf("rueckziel(vorher, ersatz)?.focus()"));
  });
  it("nimmt die Titel-id aus useId", () => {
    expect(q).toContain("const titelId = useId();");
  });
});

const FENSTER = [
  "rueckfrage.tsx",
  "sitzungsdialog.tsx",
  "dokumente-verbinden.tsx",
  "dokument-dateien.tsx",
  "abgleich-absender.tsx",
  "abgleich-vermieter.tsx",
  "mieter-ausgezogen.tsx",
  "aenderungskarte.tsx",
  "lueckenkarten.tsx",
  "tagesgruss.tsx",
];

describe("Jedes Fenster nutzt den Haken", () => {
  for (const datei of FENSTER) {
    it(datei, () => {
      const q = lies(`../${datei}`);
      expect(q).toContain('from "./fenster"');
      expect(q).toContain("useFenster({");
      expect(q).toContain("ref={ref}");
      expect(q).toContain("aria-labelledby={titelId}");
      expect(q).toContain("id={titelId}");
      /* Kein Escape mehr am Hintergrund: dort kam es nach einem Klick nicht an. */
      expect(q).not.toMatch(/onKeyDown=\{[^}]*Escape/);
    });
  }
});

/* ===========================================================================
   Nachbesserung nach der Durchsicht (2026-10-14), je Befund ein Block.
   =========================================================================== */

describe("Befund 1: der Fokus kommt ins Fenster, auch ohne autoFocus", () => {
  const q = lies("../fenster.ts");
  it("fokussiert nach dem Sperren die Karte, wenn der Fokus nicht im Rahmen steht", () => {
    expect(q).toContain("if (rahmen && !rahmen.contains(document.activeElement)) {");
    expect(q).toContain('if (!karte.hasAttribute("tabindex")) karte.tabIndex = -1;');
    expect(q).toContain("karte.focus({ preventScroll: true });");
    /* Erst sperren, dann fokussieren: ein autoFocus hat dann schon gegriffen. */
    expect(q.indexOf("sperreUmgebung<HTMLElement>(rahmen")).toBeLessThan(q.indexOf("karte.focus("));
  });
  for (const datei of [
    "dokumente-verbinden.tsx",
    "dokument-dateien.tsx",
    "abgleich-absender.tsx",
    "abgleich-vermieter.tsx",
    "mieter-ausgezogen.tsx",
  ]) {
    it(`${datei}: die Karte nimmt den Fokus ohne Ring`, () => {
      expect(lies(`../${datei}`)).toMatch(/role="dialog"[\s\S]{0,400}tabIndex=\{-1\}\s*className="outline-none /);
    });
  }
});

describe("Befund 2: Ruecksprung, wenn ein Fenster in das naechste uebergeht", () => {
  const knopfAufSeite = { name: "knopf", isConnected: true };
  const knopfImFenster = { name: "im-fenster", isConnected: false };
  const rahmen = (drin: unknown[]) => ({ contains: (x: unknown) => drin.includes(x) });

  it("nimmt den Ausloeser des alten Fensters als Ersatz", () => {
    const offen = [{ marke: {}, rahmen: rahmen([knopfImFenster]), vorher: knopfAufSeite, ersatz: null }];
    expect(ersatzFuer(knopfImFenster, offen)).toBe(knopfAufSeite);
  });
  it("reicht einen Ersatz ueber mehrere Fenster weiter", () => {
    const zweiter = { name: "zweiter", isConnected: false };
    const offen = [
      { marke: {}, rahmen: rahmen([knopfImFenster]), vorher: knopfAufSeite, ersatz: null },
      { marke: {}, rahmen: rahmen([zweiter]), vorher: knopfImFenster, ersatz: knopfAufSeite },
    ];
    expect(ersatzFuer(zweiter, offen)).toBe(knopfAufSeite);
  });
  it("hat keinen Ersatz, wenn der Ausloeser auf der Seite steht", () => {
    const offen = [{ marke: {}, rahmen: rahmen([]), vorher: knopfAufSeite, ersatz: null }];
    expect(ersatzFuer(knopfAufSeite, offen)).toBeNull();
    expect(ersatzFuer(null, offen)).toBeNull();
  });
  it("springt zum eigenen Ausloeser, sonst zum Ersatz, nie ins Leere", () => {
    expect(rueckziel(knopfAufSeite, null)).toBe(knopfAufSeite);
    expect(rueckziel(knopfImFenster, knopfAufSeite)).toBe(knopfAufSeite);
    expect(rueckziel(knopfImFenster, null)).toBeNull();
  });
  it("bestimmt den Ersatz im Rendern, solange das alte Fenster noch im Stapel steht", () => {
    const q = lies("../fenster.ts");
    expect(q).toContain("const e = ersatzFuer(ausloeser, stapel);");
    expect(q).toContain("rueckziel(vorher, ersatz)?.focus();");
  });
});

describe("Befund 3: ein Escape schliesst nicht Tagesgruss und Rundgang zugleich", () => {
  it("der Tagesgruss bleibt zu, solange ein gespeicherter Rundgang laeuft", () => {
    const q = lies("../tagesgruss.tsx");
    /* Seit #1519 ueber rundgangMoeglich(): Mindestbreite und kein Handy. */
    expect(q).toContain('if (tour?.zustand === "laeuft" && rundgangMoeglich()) return;');
    /* Vor `oeffnen()`: sonst gaelte der Gruss als gezeigt. */
    expect(q.indexOf('tour?.zustand === "laeuft"')).toBeLessThan(q.indexOf("= oeffnen();"));
  });
  it("der Rundgang laesst Escape einem Fenster darueber", () => {
    expect(lies("../tour/rundgang.tsx")).toContain("if (e.defaultPrevented || fensterOffen()) return;");
  });
  it("der Haken meldet Escape als behandelt", () => {
    expect(lies("../fenster.ts")).toMatch(/if \(stapel\[stapel\.length - 1\]\?\.marke !== marke\) return;\s*e\.preventDefault\(\);/);
  });
});

describe("Rundgang laesst einem offenen Fenster auch Pfeile und Tab", () => {
  it("prueft fensterOffen vor den Pfeiltasten", () => {
    const q = readFileSync(new URL("../tour/rundgang.tsx", import.meta.url), "utf8");
    const i = q.indexOf("if (fensterOffen()) return;");
    expect(i).toBeGreaterThan(-1);
    expect(i).toBeLessThan(q.indexOf('e.key === "ArrowRight"'));
  });
});
