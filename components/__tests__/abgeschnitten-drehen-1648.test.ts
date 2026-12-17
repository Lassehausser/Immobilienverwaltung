import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { abgeschnittenSatz, abgeschnitteneSeiten, DREHEN } from "@/app/texte/abgeschnitten";
import { ANGEBUNDEN } from "@/app/anbindung";

/* ===========================================================================
   #1648 (ADR 0492, Punkt 9; ADR 0490, Punkt 5): Eine am Bildrand
   abgeschnittene Seite steht als ruhige Zeile an der Maske und in der
   Zusammenfassung, so kurz wie moeglich (Nico, 2026-11-12: „Abgeschnitten
   und neues Bild muss drinnen sein“). Dazu der Knopf „Drehen“ in der Leiste
   ueber dem Blatt, im Zeichen wie „Rechts drehen“ bei Apple.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const maske = lies("../rechnungsmaske.tsx");
const blatt = lies("../blattpruefer.tsx");
const nachbau = lies("../../app/anbindung/mock.ts");

describe("Abgeschnittene Seite", () => {
  it("kurz: abgeschnitten und ein neues Foto, ohne „prüfen“", () => {
    expect(abgeschnittenSatz([2])).toBe("Seite 2 ist abgeschnitten. Ein neues Foto wäre besser.");
    expect(abgeschnittenSatz([2, 3])).toBe("Die Seiten 2 und 3 sind abgeschnitten. Ein neues Foto wäre besser.");
    expect(abgeschnittenSatz([1, 2, 4])).toBe("Die Seiten 1, 2 und 4 sind abgeschnitten. Ein neues Foto wäre besser.");
    expect(abgeschnittenSatz([2])).not.toMatch(/prüfen|Bitte/);
  });

  it("die Seiten stehen als Wort im Satz, damit sie anklickbar sind", () => {
    for (const s of [[2], [2, 3], [1, 2, 4]]) expect(abgeschnittenSatz(s)).toContain(abgeschnitteneSeiten(s));
  });

  it("die Maske nimmt die Seiten aus jeder Vorbelegung", () => {
    expect(maske.match(/setAbgeschnitten\((v|stand\.vorbelegung)\.abgeschnitten\?\.seiten \?\? \[\]\)/g)?.length).toBe(2);
  });

  it("die Zeile steht gleich nach der fehlenden Seite, ueber Zusammenfassung und Feldern", () => {
    const rechts = maske.indexOf('{fehlendeSeite(mitDatei ? "mb-a4" : "mt-a5")}');
    expect(maske.indexOf('{abgeschnittenZeile(mitDatei ? "mb-a4" : "mt-a3")}')).toBeGreaterThan(rechts);
    expect(maske.indexOf('{abgeschnittenZeile(mitDatei ? "mb-a4" : "mt-a3")}')).toBeLessThan(maske.indexOf("{uebersichtMoeglich && !bearbeiten && beleg ? ("));
    expect(maske).toContain('{!imRaster ? abgeschnittenZeile("mt-a3") : null}');
  });

  it("die erste Seite im Satz springt zum Blatt", () => {
    // Seit #1747 baut eine Zeile beide Kanten, die Bildkante und das Papier.
    expect(maske).toContain("onClick={() => setBlattseite(seiten[0])}");
    expect(maske).toContain("kantenzeile(abgeschnitten, abgeschnittenSatz, className)");
  });
});

describe("Drehen", () => {
  it("ist angebunden", () => {
    expect(ANGEBUNDEN).toContain("belegDrehen");
  });

  it("ein Knopf in der Leiste, nur wenn der Aufrufer drehen kann", () => {
    expect(DREHEN).toBe("Drehen");
    expect(blatt).toContain("{onDrehen ? (");
    expect(blatt).toContain("<Iconknopf beschriftung={DREHEN} disabled={dreht} onClick={() => onDrehen(aktuelle)}>");
  });

  it("die Maske dreht um 90 Grad weiter und holt Blatt und Fundstellen neu", () => {
    expect(maske).toContain("const NAECHSTE_DREHUNG = { 0: 90, 90: 180, 180: 270, 270: 0 } as const;");
    expect(maske).toContain(".belegDrehen(s.beleg_id, s.seite_in_datei, NAECHSTE_DREHUNG[s.drehung ?? 0])");
    expect(maske).toContain("}, [id, mitDatei, drehrunde]);");
    expect(maske).toContain("onDrehen={drehen}");
  });

  it("der Nachbau merkt sich die Drehung und nennt sie am Blatt", () => {
    expect(nachbau).toContain("async belegDrehen(id: string, seiteInDatei: number, grad: 0 | 90 | 180 | 270)");
    expect(nachbau).toContain("drehung: gedreht[x.seite_in_datei - 1] ?? 0");
    expect(nachbau).toContain("abgeschnitten: { seiten: [1],");
  });
});
