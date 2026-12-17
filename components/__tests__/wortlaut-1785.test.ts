// #1785: die Ueberschrift der Mitteilung zum Versand nennt das Problem,
// der Knopf in der Blattansicht heisst „Originalgröße“, und „Objekt anlegen“
// steht in der Mitte des Inhaltsbereichs.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { versandUeberschrift, VERSAND_OHNE_MANGEL } from "@/app/texte/versand";
import { ORIGINALGROESSE } from "@/app/texte/abgeschnitten";
import { versandTitel } from "../versandangaben";

const lies = (pfad: string) => readFileSync(join(__dirname, pfad), "utf8");

describe("Ueberschrift der Mitteilung zum Versand", () => {
  it("nennt bei einer fehlenden Angabe genau diese", () => {
    expect(versandUeberschrift([{ art: "anschrift_nach_auszug" }])).toBe("Anschrift nach dem Auszug fehlt");
    expect(versandUeberschrift([{ art: "kein_zahlungskonto" }])).toBe("Bankkonto fehlt");
    expect(versandUeberschrift([{ art: "profil_fehlt" }])).toBe("Profildaten fehlen");
  });

  it("nennt bei derselben Art mehrfach die Mehrzahl", () => {
    expect(versandUeberschrift([{ art: "anschrift_nach_auszug" }, { art: "anschrift_nach_auszug" }]))
      .toBe("Anschriften nach dem Auszug fehlen");
  });

  it("nennt bei verschiedenen Arten die Zahl", () => {
    expect(versandUeberschrift([{ art: "profil_fehlt" }, { art: "anschrift_nach_auszug" }]))
      .toBe("Für den Versand fehlen 2 Angaben");
  });

  it("bleibt ohne Mangel beim Hinweis zum Bankkonto", () => {
    expect(versandUeberschrift([])).toBe(VERSAND_OHNE_MANGEL);
  });

  it("ist kein Satzanfang mehr, den der Satz darunter fortsetzt", () => {
    const titel = versandTitel([{ art: "anschrift_nach_auszug", satz: "", mietverhaeltnis: "m", mieter: [], ende: "2025-06-30" }]);
    expect(titel).not.toContain("fehlt noch");
  });
});

describe("Knopf in der Blattansicht", () => {
  it("heisst „Originalgröße“, nicht „Einpassen“", () => {
    expect(ORIGINALGROESSE).toBe("Originalgröße");
    const blatt = lies("../blattpruefer.tsx");
    expect(blatt).toContain("{ORIGINALGROESSE}</Textknopf>");
    expect(blatt).not.toContain(">Einpassen<");
  });
});

describe("Objekt anlegen", () => {
  it("steht in der Mitte des Inhaltsbereichs", () => {
    const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
    expect(seite).toContain('<div className={neu ? "mx-auto w-full max-w-[760px]" : undefined}>');
  });
});
