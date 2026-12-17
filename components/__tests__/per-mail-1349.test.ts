import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { mailBetreff, mailText, mailtoAdresse, zeitraumImBetreff } from "@/app/texte/abrechnung-per-mail";
import { Sendemenue } from "../sendemenue";

/* ===========================================================================
   #1349: die freigegebene Abrechnung per E-Mail, hinter einem Knopf „Senden“
   mit Menue (Fassung B, Nico am 2026-10-27). Mailprogramm mit Empfaenger,
   Betreff und neutralem Text; wo das Geraet teilen kann, mit dem PDF. Kein
   Abruflink, keine Bitte um Bestaetigung.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const JAHR = { von: "2025-01-01", bis: "2025-12-31" };

describe("Betreff und Text", () => {
  it("Kalenderjahr als Jahr, sonst beide Tage", () => {
    expect(zeitraumImBetreff(JAHR)).toBe("2025");
    expect(zeitraumImBetreff({ von: "2024-03-01", bis: "2025-02-28" })).toBe("01.03.2024 – 28.02.2025");
  });
  it("„Betriebskostenabrechnung“ mit Einheit im Betreff", () => {
    expect(mailBetreff(JAHR, "EG links")).toBe("Betriebskostenabrechnung 2025, EG links");
    expect(mailBetreff(JAHR, " ")).toBe("Betriebskostenabrechnung 2025");
  });
  it("Anrede mit Vor- und Nachname, neutral, ohne Link, mit Gruss", () => {
    const t = mailText({ mieter: "Maria Schulz", zeitraum: JAHR, absender: "Karl Vermieter" });
    expect(t).toBe([
      "Guten Tag Maria Schulz,", "",
      "anbei erhalten Sie die Betriebskostenabrechnung für den Zeitraum 01.01.2025 bis 31.12.2025.", "",
      "Bei Fragen melden Sie sich gern.", "",
      "Mit freundlichen Grüßen", "Karl Vermieter",
    ].join("\n"));
    expect(t).not.toMatch(/https?:|bestätigen/i);
    expect(mailText({ mieter: "", zeitraum: JAHR, absender: null }).startsWith("Guten Tag,")).toBe(true);
  });
  it("die Adresse fuer das Mailprogramm ist kodiert, Zeilen als CRLF", () => {
    expect(mailtoAdresse("a@b.de", "Betr ä", "Zeile 1\nZeile 2")).toBe("mailto:a%40b.de?subject=Betr%20%C3%A4&body=Zeile%201%0D%0AZeile%202");
  });
});

describe("Das Menue „Senden“", () => {
  it("zu: nur der Knopf, als Menueknopf ausgezeichnet", () => {
    const html = renderToStaticMarkup(createElement(Sendemenue, { eintraege: [{ text: "Per E-Mail", onWaehlen: () => {} }] }));
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Senden");
    expect(html).not.toContain('role="menu"');
  });
  it("Escape, Pfeile und Klick daneben schliessen bzw. wandern", () => {
    const q = lies("../sendemenue.tsx");
    expect(q).toContain('if (e.key === "Escape") {');
    expect(q).toContain('e.key === "ArrowDown" || e.key === "ArrowUp"');
    expect(q).toContain('document.addEventListener("mousedown", daneben);');
  });
});

describe("An der freigegebenen Abrechnung", () => {
  const a = lies("../abrechnung-an-mieter.tsx");
  it("„Ansehen“ als Knopf mit Wort, dahinter „Senden“ mit E-Mail, PDF und Versand", () => {
    /* Seit dem 2026-11-05 mit Wort statt nur Auge (Nico). */
    expect(a).not.toContain("<Iconknopf");
    expect(a).toContain('<Knopf art="sekundaer" groesse="klein" onClick={() => ansehen(geltend)}');
    expect(a).toContain("<Sendemenue");
    expect(a).toContain('text: "Per E-Mail"');
    expect(a).toContain('text: "Als PDF herunterladen"');
    expect(a).toContain('text: "Versand eintragen", getrennt: true');
  });
  it("„Per E-Mail“ ohne Adresse gesperrt, der Grund beim Drueberfahren (seit 2026-11-05)", () => {
    expect(a).toContain('gesperrt: !empfaenger?.email ? "Die E-Mail-Adresse des Mieters fehlt."');
    expect(a).not.toContain("Für „Per E-Mail“ fehlt die E-Mail-Adresse des Mieters.");
  });
  it("das PDF wird beim Oeffnen des Menues geholt, damit „Teilen“ direkt aus dem Klick laeuft", () => {
    expect(a).toContain("onOeffnen={() => { teilenPruefen(); mailPdfVorholen(geltend); }}");
    expect(a).toContain("const da = fuerMail.current?.fassungId === f.id ? fuerMail.current : null;");
    /* Waehrend das PDF laedt, bleibt der Knopf bedienbar und behaelt den Fokus. */
    expect(a).toContain("disabled={laeuft !== null && laeuft !== `laden:${geltend.id}`}");
  });
  it("teilen, wo es geht, sonst Mailprogramm und PDF herunterladen", () => {
    expect(a).toContain("navigator.canShare?.({ files: [datei] })");
    expect(a).toContain("a.href = mailtoAdresse(empfaenger.email, betreff, text);");
  });
  it("nur an einer freigegebenen Fassung, nie am Entwurf (Regel 8)", () => {
    const vorEntwurf = a.indexOf("{entwurf ? (");
    const geltend = a.indexOf(") : geltend ? (");
    expect(a.indexOf("<Sendemenue")).toBeGreaterThan(geltend);
    expect(vorEntwurf).toBeLessThan(geltend);
  });
});
