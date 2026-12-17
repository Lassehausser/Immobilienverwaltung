import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { feedbackHier } from "../feedback";

/* ===========================================================================
   #1429, ADR 0442: der Feedback-Knopf. Auf jeder Seite mit Anmeldung, zwei
   Wege, und der Klick beim Waehlen loest nichts aus.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const q = lies("../feedback.tsx");

describe("Feedback-Knopf (#1429)", () => {
  it("steht auf Seiten mit Anmeldung, nicht auf denen ohne", () => {
    for (const p of ["/start", "/objekte", "/dokumente/abc", "/einrichtung/objekt", "/einrichtung/upload/abrechnung/pruefen"]) expect(feedbackHier(p), p).toBe(true);
    for (const p of [null, "/", "/anmeldung", "/einrichtung/konto", "/agb", "/datenschutz", "/vorschau/x"]) expect(feedbackHier(p), String(p)).toBe(false);
  });

  it("der Knopf liegt auf einer deckenden Unterlage, damit beim Scrollen nichts durchscheint", () => {
    /* Am Handy ohne den schwebenden Knopf: dort ist Feedback ein Punkt der Leiste unten (ADR 0468). */
    expect(q).toContain('<div className="fixed bottom-a4 right-a4 z-[var(--ebene-schwebend)] handy:hidden rounded-full border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)]">');
  });

  it("hängt im Wurzel-Layout", () => {
    expect(lies("../../app/layout.tsx")).toContain("<Feedback />");
  });

  it("bietet beide Wege nach dem Knopf", () => {
    expect(q).toContain("Etwas auf der Seite zeigen");
    expect(q).toContain(">Allgemein<");
    expect(q).toContain("Esc bricht ab.");
  });

  it("das Fenster zum Schreiben schließt mit dem Kreuz oben rechts, ohne „Abbrechen“ (Lasse, 2026-11-04)", () => {
    const fenster = q.slice(q.indexOf('aria-label="Feedback schreiben"'), q.indexOf("Auf einer deckenden, schwebenden Unterlage"));
    expect(fenster).toContain('<Iconknopf beschriftung="Schließen" onClick={schliessen}');
    expect(fenster).not.toContain(">Abbrechen</Knopf>");
    expect(q).toContain('if (e.key === "Escape" && !laeuft) schliessen();');
  });

  it("fängt den Klick beim Wählen in der Einfangphase ab, bevor ein Knopf ihn sieht", () => {
    expect(q).toContain('document.addEventListener("click", klick, true);');
    expect(q).toContain('document.addEventListener("mousedown", anhalten, true);');
    expect(q).toContain('document.addEventListener("pointerdown", anhalten, true);');
    const klick = q.slice(q.indexOf("const klick = (e: MouseEvent) =>"), q.indexOf('document.addEventListener("pointermove"'));
    expect(klick).toContain("e.preventDefault();");
    expect(klick).toContain("e.stopImmediatePropagation();");
  });

  it("nimmt sich selbst von der Wahl aus und liest nie den Inhalt eines Feldes", () => {
    expect(q).toContain('ziel.closest("[data-feedback]")');
    const b = q.slice(q.indexOf("function beschriftungDes"), q.indexOf("const lageVon"));
    expect(b).not.toContain(".value");
  });

  it("schickt Text, Seite, Element, Fenster und Uhrzeit an den Server, nicht in den Mock", () => {
    expect(q).toContain("await api().feedbackSenden({");
    expect(q).toContain("seite: window.location.pathname,");
    expect(q).toContain("fenster: { breite: window.innerWidth, hoehe: window.innerHeight },");
    expect(lies("../../app/anbindung/index.ts")).toContain('"feedbackSenden",');
  });

  it("nennt das gewählte Element nicht im Fenster, schickt seine Beschriftung aber mit (Lasse, 2026-11-04)", () => {
    const fenster = q.slice(q.indexOf('aria-label="Feedback schreiben"'), q.indexOf("Auf einer deckenden, schwebenden Unterlage"));
    expect(fenster).not.toContain("element.beschriftung");
    expect(q).toContain("setElement({ beschriftung: beschriftungDes(el), art: artDes(el), lage });");
    const senden = q.slice(q.indexOf("await api().feedbackSenden({"), q.indexOf("geraet_zeit: Date.now(),"));
    expect(senden).toContain("element,");
  });

  it("dunkelt hinter jedem Fenster ab, und ein Tipp daneben schließt, auch ohne Escape (ADR 0469)", () => {
    expect(q).toContain('{modus === "wahl" || modus === "schreiben" ? (');
    expect(q).toContain('if (!laeuft && text.trim() === "") schliessen();');
    const wahl = q.slice(q.indexOf('aria-label="Feedback"'), q.indexOf('aria-label="Stelle bestätigen"'));
    expect(wahl).toContain('<Iconknopf beschriftung="Schließen" onClick={schliessen}');
  });

  it("die getippte Stelle wird erst bestätigt, dann geschrieben (ADR 0469)", () => {
    const klick = q.slice(q.indexOf("const klick = (e: MouseEvent) =>"), q.indexOf('document.addEventListener("pointermove"'));
    expect(klick).toContain('setModus("bestaetigen");');
    expect(klick).not.toContain('setModus("schreiben");');
    const fenster = q.slice(q.indexOf('aria-label="Stelle bestätigen"'), q.indexOf('aria-label="Feedback schreiben"'));
    expect(fenster).toContain("Meinen Sie diese Stelle?");
    expect(fenster).toContain('<Knopf art="primaer" onClick={() => setModus("schreiben")}>Ja</Knopf>');
    expect(fenster).toContain("Andere Stelle");
  });

  it("am Handy: Hinweis unten über der Leiste, Fenster oben und flacher (ADR 0469)", () => {
    expect(q).toContain("Tippen Sie auf das, was Sie meinen.");
    expect(q).toContain("if (window.matchMedia(HANDY).matches) return { left: 16, right: 16, top: 64 };");
    expect(q).toContain("handy:h-[76px]");
  });

  it("in der Rückfrage wählt ein Tipp auf eine andere Stelle diese (Lasse, 2026-11-05)", () => {
    expect(q).toContain('if (modus !== "zeigen" && modus !== "bestaetigen") return;');
  });
});
