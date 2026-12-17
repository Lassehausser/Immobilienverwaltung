import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { dokumentstand, vertragZuPruefen, zuPruefen } from "../dokumentstand";
import type { Beleg } from "@/app/anbindung";

/* Nachpruefung #1609, 2026-11-11: Nach „Art ändern“ zeigten die Liste der
   Dokumente und der Kopf der Dokumentseite weiter die gelesene Art
   („Mietvertrag“), auch nach dem Neuladen, und die Liste nannte den als
   „Sonstiges – nur ablegen“ abgelegten Mietantrag „zu prüfen“. Es gilt die
   Art, die der Vermieter gewaehlt hat (`geltende_art`), wie am Server. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
/* Ohne Lesefehler und gelesen: sonst stuende „nicht lesbar“ oder
   „abgelegt“ statt der Art. */
const beleg = (x: Partial<Beleg>) =>
  ({ kostenbeleg: false, vom_nutzer_geprueft: false, frueherer_vertrag: false, dokumentart: "mietvertrag", lesefehler: null, status: "gelesen", ...x }) as Beleg;

describe("die geltende Art, nicht die gelesene", () => {
  it("ein Mietvertrag, umgestellt auf „Sonstiges“, ist nicht mehr zu prüfen", () => {
    const umgestellt = beleg({ geltende_art: "sonstiges" });
    expect(vertragZuPruefen(umgestellt)).toBe(false);
    expect(zuPruefen(umgestellt)).toBe(false);
    expect(dokumentstand(umgestellt)).toEqual({ art: "neutral", text: "gelesen" });
    /* Gegenprobe: ohne Umstellung bleibt er zu pruefen. */
    expect(dokumentstand(beleg({}))).toEqual({ art: "pruefen", text: "zu prüfen" });
  });

  it("ein Blatt, umgestellt auf „Mietvertrag“, ist zu prüfen", () => {
    const umgestellt = beleg({ dokumentart: "sonstiges", geltende_art: "mietvertrag" });
    expect(vertragZuPruefen(umgestellt)).toBe(true);
    expect(dokumentstand(umgestellt).text).toBe("zu prüfen");
  });

  it("ohne geltende Art zählt die gelesene nicht, wie am Server", () => {
    /* `geltendeArt` faellt nur zurueck, wenn das Feld fehlt (Nachbau,
       aelterer Stand), nicht bei null. */
    const ohne = beleg({ geltende_art: null });
    expect(vertragZuPruefen(ohne)).toBe(false);
    expect(dokumentstand(ohne).text).not.toBe("zu prüfen");
    expect(vertragZuPruefen(beleg({ geltende_art: undefined }))).toBe(true);
  });

  it("„nicht lesbar“ bleibt am Lesen, auch nach „Art ändern“", () => {
    expect(dokumentstand(beleg({ dokumentart: "unlesbar", geltende_art: "sonstiges" })).text).toBe("nicht lesbar");
  });

  it("Liste und Dokumentseite zeigen die geltende Art", () => {
    const liste = lies("../../app/(anwendung)/dokumente/page.tsx");
    expect(liste).toContain('function artText(b: Beleg): string {\n  if (b.kostenbeleg) return "Rechnung";\n  const art = geltendeArt(b);\n  return art ? DOKUMENTART_TEXT[art] : "noch nicht gelesen";\n}');
    expect(liste).toContain('return geltendeArt(b) ?? "ohne";');
    const seite = lies("../../app/(anwendung)/dokumente/[id]/page.tsx");
    /* Kopf, Zeile „Art“ am Handy und der Abgleich: keine gelesene Art mehr. */
    expect(seite).not.toMatch(/DOKUMENTART_TEXT\[beleg\.dokumentart\]/);
    expect(seite).not.toMatch(/beleg\??\.dokumentart ===/);
    /* Im Stand nur noch „nicht lesbar“ an der gelesenen Art. */
    const stand = lies("../dokumentstand.ts");
    expect(stand).not.toMatch(/DOKUMENTGRUPPE\[b\.dokumentart\]|!b\.dokumentart\)|if \(b\.dokumentart\)/);
  });
});
