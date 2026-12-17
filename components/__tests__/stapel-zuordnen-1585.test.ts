import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { warteseiteFuer } from "../leseleiste";

/* ADR 0481, Issue #1585: die Seite „Objekt anlegen“ sagt dem Server nach
   jeder Entscheidung ueber einen Vertrag und einmal nach dem Lesen „jetzt“.
   Ohne diesen Aufruf bliebe die Regel am Server getestet und nie gerufen. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seite = lies("../objekt-aus-unterlagen.tsx");

describe("Rechnungen aus dem Stapel zuordnen", () => {
  it("ruft den Server mit den Kennungen des Stapels", () => {
    expect(seite).toContain("api().stapelZuordnen(stapel)");
  });
  it("nach Uebernahme, Ablage und Entfernen eines Vertrags", () => {
    expect(seite).toMatch(/function nachUebernahme[\s\S]{0,400}void nachEntscheidung\(\)/);
    expect(seite).toMatch(/function nachAblage[\s\S]{0,200}void nachEntscheidung\(\)/);
    expect(seite).toContain("onEntfernt={nachEntscheidung}");
    expect(seite).toMatch(/async function nachEntscheidung\(\)[\s\S]{0,120}await rechnungenZuordnen\(\)/);
  });
  it("und einmal nach dem Lesen, fuer einen Stapel ohne Vertrag", () => {
    expect(seite).toMatch(/setLesen\(false\);\s*\/\*[^*]*\*\/\s*void rechnungenZuordnen\(stapel\);/);
  });
});

describe("Die Ablageflaeche nennt Rechnungen", () => {
  it("unter „Objekt anlegen“", () => {
    // Seit #1588 steht der Satz in app/texte, ohne Teilungserklärung und Energieausweis.
    expect(lies("../../app/(anwendung)/objekte/[id]/page.tsx")).toContain("{UNTER_DER_ABLAGE}");
    expect(lies("../../app/texte/objekt-anlegen.ts")).toContain("Mietverträge, Rechnungen und die letzte Betriebskostenabrechnung.");
  });
});

/* Issue #1586: der Effekt lief im Entwicklungsmodus zweimal, und der zweite
   Durchlauf schickte die Station noch einmal ab. */
describe("Abschicken und Lesen nur einmal je Satz von Dateien (#1586)", () => {
  it("ein zweiter Durchlauf mit denselben Kennungen kehrt sofort um", () => {
    expect(seite).toMatch(/if \(lauf\.current\?\.schluessel === schluessel\) return;/);
  });
  it("der erste schreibt weiter in die Seite, solange sie steht", () => {
    expect(seite).toContain("const aktiv = () => sichtbar.current && lauf.current?.nummer === nummer;");
    expect(seite).not.toMatch(/let aktiv = true;\s*void \(async \(\) => \{\s*if \(ohneLesen\)/);
  });
});

/* ADR 0481, Folgen vom 2026-11-09: nach dem Neuladen weiter, wo der
   Vermieter aufgehoert hat (Lasse). */
describe("Nach dem Neuladen zurueck zum Stapel", () => {
  const anlegen = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
  it("die Seite fragt den Server nach dem offenen Stapel und zeigt ihn", () => {
    expect(anlegen).toContain("api().stapelOffen()");
    expect(anlegen).toContain("wiederaufnehmen={wiederaufnahme}");
    expect(anlegen).toContain("zeigeWahl && liest === null && stapelGefragt");
  });
  it("gegen den Server wird gewartet, nicht noch einmal gelesen", () => {
    expect(seite).toMatch(/if \(amServer\("stapelOffen"\)\) \{[\s\S]{0,200}api\(\)\.stapelOffen\(\)/);
  });
  it("„Wird gelesen“ fuehrt zur wartenden Seite, nicht wenn man schon dort ist", () => {
    expect(warteseiteFuer("stammdaten", "/dokumente")).toBe("/objekte/neu");
    expect(warteseiteFuer("stammdaten", "/objekte/neu")).toBeNull();
    expect(warteseiteFuer("rechnung", "/dokumente")).toBeNull();
    expect(warteseiteFuer(null, "/dokumente")).toBeNull();
  });
});

/* Lasse am 2026-11-09: aus der Vermieter-Frage dem Verweis auf den Vertrag
   gefolgt, danach war die Frage weg. Wie in der Einrichtung (#906) oeffnet
   ein Verweis aus „Objekt anlegen“ einen neuen Tab. */
describe("Verweise aus „Objekt anlegen“ lassen die Seite stehen", () => {
  it("zum Dokument, zu den Profildaten: neuer Tab", async () => {
    const { verlaesstEinrichtung } = await import("../knopf");
    expect(verlaesstEinrichtung("/objekte/neu", "/dokumente/a1")).toBe(true);
    expect(verlaesstEinrichtung("/objekte/neu", "/einstellungen/konto")).toBe(true);
    expect(verlaesstEinrichtung("/objekte/neu", "/objekte/neu")).toBe(false);
    expect(verlaesstEinrichtung("/objekte/o1", "/dokumente/a1")).toBe(false);
  });
});

describe("Beim Laden noch einmal zuordnen, wenn alles entschieden ist", () => {
  it("die Seite schickt `nachzuordnen` an den Server und nennt, wie viele es wurden", () => {
    const anlegen = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(anlegen).toContain("api().stapelZuordnen(st.nachzuordnen)");
    expect(anlegen).toContain("setNachgeordnet({ zugeordnet: r.zugeordnet.length, uebernommen: r.uebernommen.length })");
  });
});
