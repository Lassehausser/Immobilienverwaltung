import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ADR 0470: am Handy die unsicheren Angaben einer Rechnung als Karten unter
   dem Blatt, eine nach der anderen. Und der Kostenbalken der Zentrale zum
   Antippen (Lasse, 2026-11-05). */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const m = lies("../rechnungsmaske.tsx");

describe("Pruefkarten", () => {
  it("nur die unsicheren Angaben, einmal festgehalten (Regel 9: klar Gelesenes wird nicht einzeln bestaetigt)", () => {
    expect(m).toContain("const unsichere = alleAngaben.filter((a) => !fertig(a) && (markiert(a) || nichtGelesen(a) || Boolean(satzAm(a.k))));");
    expect(m).toContain("setKarten(unsichere.map((a) => a.k));");
  });
  it("nur am Handy, und die Maske bleibt versteckt stehen", () => {
    expect(m).toContain("const kartenAktiv = handy && !kartenFertig && karten !== null && karten.length > 0");
    expect(m).toContain('<div className={kartenAktiv ? "hidden" : undefined}>');
  });
  it("Stimmt, Ueberspringen, Zurueck und der Weg zu allen Angaben", () => {
    for (const w of [">Überspringen<", ">Zurück<", ">Alle Angaben zeigen<"]) expect(m).toContain(w);
    expect(m).toMatch(/>\s*Stimmt\s*<\/Knopf>/);
  });
  it("bestaetigt heisst fertig, ohne „prüfen“", () => {
    expect(m).toContain("if (amHandyBestaetigt.has(a.k)) return false;");
    expect(m).toContain("if (amHandyBestaetigt.has(a.k)) return true;");
  });
  it("das Blatt bleibt oben stehen, kuerzer, und zeigt die Stelle", () => {
    expect(m).toContain('hoehe={kartenAktiv ? "max-h-[40dvh]" : "max-h-[70dvh]"}');
    expect(m).toContain("setAktiverRahmen(stelleVon(liste[i]));");
  });
  it("die Karte faehrt herein, bei reduzierter Bewegung nur Ueberblenden", () => {
    const css = lies("../../app/globals.css");
    expect(css).toContain(".karte-von-rechts { animation: karte-von-rechts 240ms var(--kurve) both; }");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.karte-von-rechts,\s*\.karte-von-links \{ animation: karte-blendet/);
  });
});

describe("Pruefkarten: Platz (Lasse, 2026-11-05)", () => {
  it("die Frage steht fest ueber der Leiste, an <body> gehaengt", () => {
    expect(m).toContain("return createPortal(");
    expect(m).toContain('"pruefkarten-leiste fixed inset-x-0 bottom-[var(--handyleiste-hoehe)]');
  });
  it("das Blatt bekommt den Platz bis zur Frage, hoechstens eine Seite", () => {
    expect(m).toContain("setBlattHoehe(Math.round(Math.max(160, Math.min(platz, seite))));");
    expect(m).toContain("maxHoehe={kartenAktiv ? blattHoehe ?? undefined : undefined}");
  });
  it("Kopf klein, Nachreichen waehrend der Karten weg", () => {
    expect(m).toContain("kleinAmHandy={pruefAmHandy}");
  });
});

describe("Pruefkarten: zurueck aus der ganzen Maske (Lasse, 2026-11-05)", () => {
  it("„Einzeln prüfen“ fuehrt zur ersten Karte, die noch offen ist", () => {
    expect(m).toContain("Einzeln prüfen");
    expect(m).toContain("const i = Math.max(0, karten.findIndex(karteOffen));");
  });
  it("vorwaerts nur zu offenen Karten, eine bestaetigte kommt nicht noch einmal", () => {
    expect(m).toContain("const j = liste.findIndex((k, n) => n > i && karteOffen(k));");
    expect(m).toContain('zurKarte(naechsteOffene(karte), "vor");');
  });
  it("„Einzeln prüfen“ steht nur, solange eine Karte offen ist", () => {
    expect(m).toContain("{handy && kartenFertig && karten !== null && karten.some(karteOffen) &&");
  });
});

describe("Abschluss am Handy (Lasse, 2026-11-05)", () => {
  it("nach den Karten: Blatt eingeklappt, Abbrechen und Übernehmen fest ueber der Leiste", () => {
    expect(m).toContain("const abschlussAmHandy = pruefAmHandy && !kartenAktiv;");
    expect(m).toContain('{blattOffen ? "Dokument einklappen" : "Dokument zeigen"}');
    expect(m).toContain("{abschlussAmHandy ? uebernahmeleiste() : null}");
  });
  it("in der ganzen Pruefung am Handy Kopf klein und kein Nachreichen", () => {
    expect(m).toContain("kleinAmHandy={pruefAmHandy}");
    expect(m).toContain("{entfernen && !pruefAmHandy ? (");
  });
  it("nach den Karten kein „Klar gelesen“, ohne Karte bleibt es (Regel 9)", () => {
    expect(m).toContain("const klarMeldung = allesKlar && !(abschlussAmHandy && karten !== null && karten.length > 0);");
    expect(m).toContain('{klarMeldung ? (\n              <Hinweis art="erfolg" titel="Klar gelesen" />');
  });
});

describe("Kostenbalken", () => {
  const z = lies("../start-uebersicht.tsx");
  it("15 px hoch, jedes Stueck ein Knopf, Tippen nennt Haus und Betrag", () => {
    expect(z).toContain('<div className="flex h-[15px] gap-[2px]">');
    expect(z).toContain("onClick={() => setBalkenWahl((w) => (w === o.id ? null : o.id))}");
    expect(z).toContain('(balkenWahl === o.id ? " bg-beige-16" : "")');
  });
});
