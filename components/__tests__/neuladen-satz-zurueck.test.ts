import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Pruefung von rechnungsmaske-server, Befund 3: Der Satz nach einem
   Neuladen („Ihre Änderung ist nicht gespeichert …“) stand bis zum naechsten
   Neuladen. Nach einem erfolgreichen Speichern stand er neben „Gespeichert“.
   Jetzt nimmt jedes Speichern ihn weg, als erstes.
   =========================================================================== */

const maske = readFileSync(new URL("../rechnungsmaske.tsx", import.meta.url), "utf8");
const speichern = maske.slice(maske.indexOf("async function speichern("), maske.indexOf("/* Der Satz an einer Angabe"));

describe("der Satz nach dem Neuladen", () => {
  it("wird beim Neuaufbau aus der Huelle uebernommen", () => {
    expect(maske).toContain("const [neuladenSatz, setNeuladenSatz] = useState<string | null>(nachNeuladen);");
  });

  it("ist das Erste, was ein Speichern wegnimmt, vor jeder Pruefung der Maske", () => {
    const weg = speichern.indexOf("setNeuladenSatz(null);");
    expect(weg).toBeGreaterThan(-1);
    expect(weg).toBeLessThan(speichern.indexOf("ist kein Betrag"));
    expect(weg).toBeLessThan(speichern.indexOf("await api()"));
  });

  it("die Anzeige liest den Zustand, nicht die Eigenschaft", () => {
    expect(maske).toContain("{neuladenSatz ? (");
    expect(maske).not.toContain("{nachNeuladen ? (");
  });

  it("ein neues Neuladen bringt seinen Satz mit, das Zuruecklegen keinen", () => {
    expect(maske).toContain("maskeNeuLaden(neuLadenSatz(e));");
    expect(maske).toMatch(/await onObjektZurueck\?\.\(beleg\.id\);\s+maskeNeuLaden\(\);/);
    expect(maske).toMatch(/setNachNeuladen\(satz \?\? null\);/);
  });
});
