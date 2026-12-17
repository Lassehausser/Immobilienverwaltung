import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { rechnungsstelle, uebernommenSatz } from "../rechnungsmaske";

/* #1724: die offene Frage im Haus mit einer Einheit traegt „prüfen“ und den
   roten Satz an sich (Notiz 16); nach „Übernehmen“ fliegt die Karte zur
   Mitteilung, die sofort dasteht (Notiz 17, ADR 0505). */
const lies = (p: string) => readFileSync(join(__dirname, p), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const auswahl = lies("../auswahl.tsx");
const mitteilung = lies("../mitteilung.tsx");
const flug = lies("../flug.ts");
const seite = lies("../../app/(anwendung)/belege/pruefen/page.tsx");
const css = lies("../../app/globals.css");

describe("#1724, Notiz 16: die offene Frage", () => {
  it("der Satz zur Rueckfrage steht im Haus mit einer Einheit an der Frage", () => {
    expect(rechnungsstelle(["position", 1, "klaerung"], ["a"], false, true)).toBe("a.verteilung");
    /* Mit mehreren Einheiten bleibt es, wie es war: an der Zeile. */
    expect(rechnungsstelle(["position", 1, "klaerung"], ["a"], false)).toBe("a");
  });
  it("die Frage ist offen wie am Server und traegt dann „prüfen“", () => {
    expect(maske).toContain('const offen = rueckfrage && p.klaerung_antwort === "" && p.umlageschluessel !== "nicht_umlagefaehig";');
    expect(maske).toContain("if (a.offen) return true;");
    expect(maske).toContain("<Radiogruppe beschriftung={UMLEGEN_FRAGE} nebeneinander ton={ton} fehler={fehler} pflicht={rueckfrage}");
  });
  it("die Gruppe kennt „prüfen“: Pille und Rahmen, rot mit Fehler", () => {
    expect(auswahl).toContain('{ton === "pruefen" ? <Pruefpille className="ml-auto" /> : null}');
    expect(auswahl).toContain("RAHMEN[rahmenton({ ampel: false, fehler: Boolean(fehler), ton, gueltig: false, nurLesen: false })]");
  });
});

describe("#1724, Notiz 17: nach „Übernehmen“ (ADR 0505)", () => {
  it("der Satz nennt Absender und Betrag", () => {
    expect(uebernommenSatz("Elektro Muster", 41412)).toBe("Rechnung von Elektro Muster übernommen, 414,12 EUR.");
    expect(uebernommenSatz(" ", null)).toBe("Rechnung übernommen.");
  });
  it("die Mitteilung steht beim Klick da und wird mit der Antwort gruen", () => {
    expect(maske).toContain("laufend = mitteilenLaufend(uebernommenSatz(lieferant, bruttoCent));");
    expect(maske).toContain("if (laufend !== null) mitteilungBestaetigt(laufend);");
    expect(maske).toContain("if (laufend !== null) laufendeMitteilungWeg(laufend);");
    expect(mitteilung).toContain('{e.art === "laeuft" ? "Tectum · wird gespeichert" : "Tectum · jetzt"}');
  });
  it("die Karte fliegt in 220 ms, bei reduzierter Bewegung gar nicht", () => {
    expect(seite).toContain("fliegeZurMitteilung(document.querySelector(`[data-flug=\"${CSS.escape(id)}\"]`));");
    expect(flug).toContain('if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;');
    expect(css).toContain("animation: zur-mitteilung 220ms var(--kurve-hinaus) forwards;");
  });
  it("auf dem Bildschirm steht kein Schalter „Bewegung aus“", () => {
    expect(seite).not.toContain("Bewegung aus");
  });
});

describe("Der Nachbau nennt die fehlende Antwort wie der Server (#1749)", () => {
  it("mit Kennung aus klaerungsmaengelMitKennung, unter position.N.klaerung", () => {
    const nachbau = readFileSync(join(__dirname, "../../app/anbindung/mock.ts"), "utf8");
    expect(nachbau).toContain("for (const m of klaerungsmaengelMitKennung(");
    expect(nachbau).toContain("mitFeld.push({ ...m, feld: `position.${position}.klaerung` });");
  });
});
