import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   Die Karten auf dem Abschluss ergänzen, ohne zu löschen. → ADR 0207

   Beide Speicheraufrufe, die sie benutzen, ersetzen statt zu ergänzen:
   `objektSpeichern` nimmt die Einheiten mit, `mietverhaeltnisseSpeichern` legt
   alle Mietverhältnisse einer Einheit neu an. Eine Karte, die nur die
   fehlende Angabe schickte, löschte Mitmieter, Mietreihe oder Einheiten still.

   Geprüft wird an der Quelldatei, weil sie „use client" trägt und React
   hereinzieht. Was hier steht, sind genau die Stellen, an denen ein späteres
   „Vereinfachen" den Bestand kosten würde.
   =========================================================================== */

const KARTEN = readFileSync(new URL("../lueckenkarten.tsx", import.meta.url), "utf8");
const ERFASSUNG = readFileSync(new URL("../mietverhaeltnisse-erfassung.tsx", import.meta.url), "utf8");
const SEITE = readFileSync(new URL("../../app/einrichtung/abschluss/page.tsx", import.meta.url), "utf8");
const START = readFileSync(new URL("../../app/(anwendung)/start/page.tsx", import.meta.url), "utf8");

describe("Die Lückenkarten", () => {
  it("speichern das Objekt über die Umwandlungen der Objektseite", () => {
    expect(KARTEN).toContain("const { objekt, einheiten } = ausObjekt(o);");
    expect(KARTEN).toContain("alsObjektaenderung({");
  });

  it("speichern Mietverhältnisse über die Umwandlungen der Mieterseite", () => {
    expect(KARTEN).toContain("const formen = ausBestand(o)[z.einheitId] ?? [];");
    expect(KARTEN).toContain("formen.map(alsEingabe)");
    /* Und die Mieterseite benutzt dieselbe Funktion, nicht eine Kopie. */
    expect(ERFASSUNG).toContain("export function alsEingabe(m: MvForm): Mietverhaeltniseingabe {");
    expect(ERFASSUNG).toContain("mvs.map(alsEingabe)");
  });

  it("holen den Bestand vor dem Speichern über die Quelle der Seiten", () => {
    /* Nicht über die Übersicht: dass sie dieselben Felder füllt, ist nirgends
       festgehalten, und ein fehlendes Feld ginge beim Ersetzen verloren. */
    expect(KARTEN).toContain("const bestand = await api().objekteLaden();");
  });

  it("überschreiben kein Mietverhältnis, das inzwischen entstanden ist", () => {
    expect(KARTEN).toContain("if (einheit.mietverhaeltnisse.length > 0) return;");
  });

  it("bringen eine Karte zurück, wenn ihre Lücke nicht wirklich zu ist", () => {
    /* Seit dem 2026-09-30 wird im Hintergrund gespeichert und am Ende einmal
       verglichen, statt vor jedem Weiterfliegen zu warten. Gezählt je Stelle,
       weil zwei Mietverhältnisse derselben Einheit den Satz wortgleich tragen
       können und die Kennungen beim Speichern wechseln. */
    expect(KARTEN).toContain("(g) => g.meldung !== null || zaehle(frisch, g.luecke.ziel) >= zaehle(vorher, g.luecke.ziel),");
  });

  it("speichern im Hintergrund nacheinander und nie gleichzeitig", () => {
    /* Beide Speicheraufrufe ersetzen. Zwei Karten derselben Einheit
       gleichzeitig, und die zweite schriebe den Stand von vor der ersten
       zurück. */
    expect(KARTEN).toContain("kette.current = kette.current");
    expect(KARTEN).toContain("await kette.current;");
  });

  it("sind ein Dialog, den man mit Esc verlässt", () => {
    expect(KARTEN).toContain('role="dialog"');
    expect(KARTEN).toContain('aria-modal="true"');
    /* Escape hoert seit dem 2026-10-14 am document, ueber den gemeinsamen
       Haken (components/fenster.ts, Test fenster-fokus.test.ts). */
    expect(KARTEN).toContain('useFenster({ onEscape: phase === "speichert" ? null : () => void abschliessen() })');
  });

  it("tauschen die Karte am Ende der Bewegung und nicht nach einer Uhr", () => {
    /* Bei reduzierter Bewegung dauert die Animation 0,01 ms und endet
       trotzdem; eine feste Wartezeit liefe daneben her. */
    expect(KARTEN).toContain("onAnimationEnd");
    expect(KARTEN).not.toContain("setTimeout");
  });

  it("werden auf der Startseite geöffnet statt auf eine andere Seite zu schicken", () => {
    expect(START).toContain("<Lueckenkarten");
    expect(START).not.toContain("<Textverweis href={l.href}");
  });

  /* Seit Issue #916 (Lasse, 2026-10-09) fragt der Abschluss nicht mehr,
     was erst die Abrechnung braucht; die Karten stehen nur noch auf der
     Startseite. */
  it("stehen nicht mehr auf dem Abschluss", () => {
    expect(SEITE).not.toContain("<Lueckenkarten");
    expect(SEITE).not.toContain('id="luecken-ergaenzen"');
  });
});
