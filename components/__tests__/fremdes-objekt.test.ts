import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { anschriftKurz } from "../objekt-fall";

/* ===========================================================================
   Issue #794 (Lasse, 2026-10-07; Server #872): in der Sammelpruefung und der
   Dokumentenliste sofort sehen, zu welchem Objekt ein Dokument passt; bei
   "keines" die drei Wege; keine Vorwahl des einzigen Objekts mehr.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const fall = lies("../objekt-fall.tsx");

describe("Dokumente eines fremden Objekts", () => {
  it("die drei Wege nur bei keines, bei unbekannt nichts", () => {
    expect(fall).toContain('if (fall !== "keines") return null;');
    expect(fall).toContain("api().belegZuordnen(beleg.id, wahl, false)");
    expect(fall).toContain("api().belegEntfernen(beleg.id)");
    /* Seit #1041 mit Rueckweg auf das Dokument; die Anschrift geht weiter nicht in die Adresse. */
    expect(fall).toContain('router.push(mitRueckziel("/objekte/neu", hier))');
  });
  it("die Anschrift geht nicht in die Adresse", () => {
    expect(fall).not.toContain("/objekte/neu?");
    expect(fall).toContain("window.sessionStorage.setItem(OBJEKT_NEU_FUER, kurz)");
  });
  it("der kurze Name ist Strasse und Hausnummer", () => {
    expect(anschriftKurz("Musterweg 12, 34119 Musterstadt")).toBe("Musterweg 12");
    expect(anschriftKurz("Musterweg 12")).toBe("Musterweg 12");
  });
  it("die Maske waehlt das einzige Objekt nicht mehr vor und misst die Vorbelegung", () => {
    const m = lies("../rechnungsmaske.tsx");
    expect(m).not.toContain("b.objekt_id ?? (os.length === 1 ? os[0].id");
    expect(m).toContain("objekt_vorbelegt: objektId === vorbelegtesObjekt.current");
  });
  it("die Sammelpruefung zeigt den Fall und die fremden Dokumente aus dem Sperrfach", () => {
    const s = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
    expect(s).toContain("<ObjektFall beleg={b}");
    expect(s).toContain('!b.kostenbeleg && !b.objekt_id && !b.vom_nutzer_geprueft && b.objekt_fall === "keines"');
  });
  it("die Dokumentenliste nennt den Fall statt eines Strichs", () => {
    expect(lies("../../app/(anwendung)/dokumente/page.tsx")).toContain('case "keines": return <span className="text-taupe">passt zu keinem</span>;');
  });
});
