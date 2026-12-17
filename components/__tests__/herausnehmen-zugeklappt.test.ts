// Nacharbeit an ADR 0510 (#1763, Nico am 2026-11-17): „Einheiten
// herausnehmen“ steht zugeklappt, die Erklaerung im Infoknopf, ohne den
// Herkunftssatz „Wie bei der letzten Rechnung dieser Kostenart.“

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HERAUSNEHMEN_INFO } from "@/app/texte/einheiten-herausnehmen";

const maske = readFileSync(join(__dirname, "../rechnungsmaske.tsx"), "utf8");

describe("Einheiten herausnehmen", () => {
  it("steht zugeklappt und bleibt offen, solange eine Einheit herausgenommen ist", () => {
    expect(maske).toContain("<Herausnehmen mitAuswahl={(p.ohne ?? []).length > 0}>");
    expect(maske).toContain("const [aufgeklappt, setOffen] = useState(mitAuswahl);");
    expect(maske).toContain("if (mitAuswahl && !aufgeklappt) setOffen(true);");
    expect(maske).toContain("onClick={() => { if (!mitAuswahl) setOffen(!offen); }}");
    expect(maske).toContain("const offen = aufgeklappt || mitAuswahl;");
    expect(maske).toContain("aria-expanded={offen}");
  });

  it("erklaert im Infoknopf statt in Saetzen darunter", () => {
    expect(maske).toContain("<Info beschriftung={`Was „${HERAUSNEHMEN_UEBERSCHRIFT}“ bewirkt`} text={HERAUSNEHMEN_INFO} />");
    expect(HERAUSNEHMEN_INFO).toContain("auch nicht als Leerstand");
    expect(maske).not.toContain("Wie bei der letzten Rechnung dieser Kostenart.");
    expect(maske).not.toContain("ANZAHL_TEXT");
  });
});
