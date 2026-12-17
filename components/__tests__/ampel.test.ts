import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { rahmenton } from "../feld";

/* ===========================================================================
   Der Rahmen eines Feldes ist eine Ampel. → ADR 0208

   Rot passt nicht, taupe zu prüfen, grün passt — in der Einrichtung und im
   Abrechnungslauf. Außerhalb nur rot oder neutral.

   Zwei Fälle hier sind die, die leicht kippen, und haben deshalb eigene
   Namen: **grün erst, wenn es stimmt** (sonst grün beim Tippen und rot nach
   „Weiter"), und **nur lesen bleibt neutral**.
   =========================================================================== */

const grund = { ampel: true, fehler: false, gueltig: true, nurLesen: false } as const;

describe("rahmenton", () => {
  it("ist grün, wenn in der Ampel eine gültige Eingabe steht", () => {
    expect(rahmenton(grund)).toBe("gruen");
  });

  it("ist rot bei einem Fehler, gleich was sonst gilt", () => {
    expect(rahmenton({ ...grund, fehler: true })).toBe("rot");
    expect(rahmenton({ ...grund, fehler: true, ton: "erfolg" })).toBe("rot");
    expect(rahmenton({ ...grund, fehler: true, ton: "pruefen" })).toBe("rot");
  });

  it("ist taupe bei einem Ton zum Prüfen, auch wenn die Eingabe gültig ist", () => {
    /* Ein schwach gelesener Wert steht da und ist der Form nach gültig —
       und bleibt trotzdem zu prüfen. Taupe vor grün. */
    expect(rahmenton({ ...grund, ton: "pruefen" })).toBe("taupe");
  });

  it("bleibt neutral, solange die Eingabe nicht gültig ist", () => {
    /* **Grün erst, wenn es stimmt.** Nicht rot: rot wird es erst nach
       „Weiter", wie bisher. */
    expect(rahmenton({ ...grund, gueltig: false })).toBe("neutral");
  });

  it("bleibt neutral bei einem Feld nur zum Lesen", () => {
    /* Ein grüner Rahmen hieße „richtig eingetragen" über etwas, das niemand
       eingetragen hat. */
    expect(rahmenton({ ...grund, nurLesen: true })).toBe("neutral");
  });

  it("ist ohne Ampel nicht grün für eine bloße Eingabe", () => {
    /* Die Pflegeseiten der Anwendung bleiben bei rot oder neutral. */
    expect(rahmenton({ ...grund, ampel: false })).toBe("neutral");
  });

  it("zeigt den Ton eines gelesenen Wertes auch ohne Ampel", () => {
    /* ADR 0202 gilt, wo immer eine Marke gesetzt ist — das ist älter als die
       Ampel und hängt nicht an ihr. */
    expect(rahmenton({ ...grund, ampel: false, ton: "erfolg" })).toBe("gruen");
    expect(rahmenton({ ...grund, ampel: false, ton: "pruefen" })).toBe("taupe");
  });
});

describe("Wo die Ampel an ist", () => {
  const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

  it("in der Einrichtung", () => {
    expect(lies("../seitenrahmen.tsx")).toContain("<Ampel>");
  });

  it("im Abrechnungslauf", () => {
    expect(lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/layout.tsx")).toContain("<Ampel>");
  });

  it("nicht im Rahmen der übrigen Anwendung", () => {
    /* Der Schalter steht an den beiden Abläufen, nicht am Wurzelrahmen. Wer ihn
       dorthin legt, färbt jede Pflegeseite — das ist eine eigene Entscheidung. */
    expect(lies("../../app/layout.tsx")).not.toContain("<Ampel>");
  });
});

describe("Felder mit Formregel sagen, wann sie gültig sind", () => {
  const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

  it("die E-Mail-Adresse und das Passwort beim Konto", () => {
    const konto = lies("../../app/einrichtung/konto/page.tsx");
    expect(konto).toContain("gueltig={pruefung.email === null}");
    expect(konto).toContain("gueltig={pruefung.passwort === null}");
  });

  it("die Beträge im Abrechnungslauf", () => {
    const kosten = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx");
    expect(kosten).toContain("gueltig={centAus(z.betrag) !== null}");
    /* Seit dem 2026-09-30 ein schmales Feld in der Zeile statt `Feld`: der
       Rahmen wird gruen, sobald ein Betrag gespeichert ist - dieselbe Regel. */
    expect(kosten).toContain('(z.ist_cent != null ? "border-green" : "border-beige-32")');
  });
});
