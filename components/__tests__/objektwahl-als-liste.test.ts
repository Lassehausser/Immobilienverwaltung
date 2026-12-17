import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Issue #936, Punkt 6 (Notiz 7): die Objektwahl auf der Pruefseite ist eine
   Liste. Erkannt ist das Haus vorgewaehlt, „Neues Objekt“ ist der letzte
   Eintrag; ohne erkanntes Haus steht „Neues Objekt“ da. Die Knoepfe „Ein
   vorhandenes Objekt“ und „Ein neues Objekt“ gibt es nicht mehr.
   =========================================================================== */

const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Objektwahl als Liste", () => {
  it("keine Auswahlknoepfe fuer das Objekt mehr", () => {
    expect(q).not.toContain("name={`haus-${beleg.id}`}");
    expect(q).not.toContain('titel="Ein vorhandenes Objekt"');
    expect(q).not.toContain('titel="Ein neues Objekt"');
  });
  it("„Neues Objekt“ ist der letzte Eintrag der Liste", () => {
    expect(q).toContain('{ wert: NEUES_OBJEKT, text: "Neues Objekt, mit der Anschrift von oben" },\n            ]}');
  });
  it("die Liste zeigt die wirksame Wahl und setzt sie", () => {
    expect(q).toContain('value={hausWahl === "neu" ? NEUES_OBJEKT : objektId}');
    expect(q).toMatch(/if \(e\.target\.value === NEUES_OBJEKT\) \{\s*setHausWahl\("neu"\);\s*\} else \{\s*setHausWahl\("vorhanden"\);\s*setObjektId\(e\.target\.value\);/);
  });
  it("die Saetze verweisen auf die Liste, nicht auf Knoepfe", () => {
    expect(q).not.toContain("oben „Ein neues Objekt“");
    expect(q).not.toContain("Sonst wählen Sie oben „Ein vorhandenes Objekt“");
  });
  it("die Warnung zur belegten Anschrift bleibt", () => {
    expect(q).toContain('titel="An dieser Anschrift steht bereits ein Objekt"');
  });
});
