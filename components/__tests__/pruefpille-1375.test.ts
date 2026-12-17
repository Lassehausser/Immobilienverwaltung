import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rahmenton } from "../feld";
import { zeilenton } from "../pruefbildschirm";

/* #1375: „prüfen“ steht auf jedem Pruefbildschirm als Pille im Feld, wie in
   der Rechnungsmaske (ADR 0409; Wahl Nico am 2026-10-30). Ein schwerer
   Befund macht den Rahmen rot, die Pille bleibt; der Grund steht als Satz
   unter dem Feld. */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

describe("Pflichtfeld nicht gefunden", () => {
  const basis = {
    geaendert: false, leer: true, mussBestaetigt: false, befunde: 0,
    serverOffen: false, offenePflicht: false, nurUnsicher: false, zustand: "nicht_gefunden" as const,
  };
  it("traegt die Pille wie in der Rechnungsmaske", () => {
    expect(zeilenton({ ...basis, pflicht: true })).toBe("pruefen");
  });
  it("bleibt ohne Rahmen, wenn es keine Pflicht ist", () => {
    expect(zeilenton({ ...basis, pflicht: false })).toBeUndefined();
  });
});

describe("Roter Rahmen bei schwerem Befund", () => {
  it("rahmenton macht aus dem Fehler rot, vor „prüfen“", () => {
    expect(rahmenton({ ampel: false, fehler: true, ton: "pruefen", gueltig: true, nurLesen: false })).toBe("rot");
  });
  it("Feld, Liste und Kostenartwahl lesen den Kontext", () => {
    expect(lies("../feld.tsx")).toContain("export const RahmenRot = createContext(false);");
    expect(lies("../feld.tsx")).toContain('fehler: Boolean(fehler) || (rahmenRot && (marke?.art ?? ton) === "pruefen"),');
    expect(lies("../kostenartwahl.tsx")).toContain('const rahmenRot = useContext(RahmenRot) && ton === "pruefen";');
  });
});

describe("Jeder Pruefbildschirm", () => {
  for (const pfad of ["../pruefbildschirm.tsx", "../abrechnungspruefung.tsx", "../anpassungsangabe.tsx", "../vertragsmieter.tsx", "../umlagepraxis.tsx"]) {
    it(`${pfad}: Pille im Feld, keine Marke darunter`, () => {
      const q = lies(pfad);
      expect(q).toContain("<PilleImFeld.Provider value={true}>");
      expect(q).not.toContain("<Lesemarke");
    });
  }
  it("der Grund steht als Satz unter dem Feld, rot bei schwerem Befund", () => {
    const k = lies("../klarzeile.tsx");
    expect(k).toContain("export function Grundsatz(");
    /* Seit dem 2026-11-02 gelb nur das Zeichen, der Satz gedaempft
       (Testlauf, Notiz 5); schwer bleibt rot. */
    expect(k).toContain('${schwer ? "text-red" : "text-text/70"}');
    expect(k).toContain('${schwer ? "" : "text-taupe"}');
  });
  it("die Mietanpassung hat oben den Kasten wie die Rechnung", () => {
    const a = lies("../anpassungspruefung.tsx");
    expect(a).toContain('<Hinweis art="pruefen" titel="Prüfen Sie die markierten Angaben." className="mb-a3" />');
    expect(a).toContain('<Hinweis art="erfolg" titel="Klar gelesen" className="mb-a3" />');
  });
});
