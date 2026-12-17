import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { emailLesbar, EMAIL_NICHT_LESBAR } from "../pruefbildschirm";

/* Testlauf vom 2026-10-28, Prüfseite eines Mietvertrags beim Anlegen aus
   Unterlagen (Nico). */
const q = readFileSync(new URL("../pruefbildschirm.tsx", import.meta.url), "utf8");

describe("Prüfseite nach dem Testlauf vom 28.10.", () => {
  it("ist in der Anwendung so breit wie in der Einrichtung", () => {
    expect(q).toContain('className="pruefraster pruefbreit mt-a4 grid');
  });

  it("meldet eine E-Mail-Adresse mit Leerzeichen am Feld, statt sie still zu kürzen", () => {
    expect(emailLesbar("Ralf Beispiel @ example.de")).toBe(false);
    expect(emailLesbar("ralf.beispiel@example.de")).toBe(true);
    expect(emailLesbar(" ralf.beispiel@example.de ")).toBe(true);
    expect(emailLesbar("ralf.beispiel(at)example.de")).toBe(false);
    expect(emailLesbar("a@b@c.de")).toBe(false);
    /* Seit dem 2026-10-28 am Feld und ohne Sperre (Nico: „Die Mail ist
       nicht so wichtig“). Nicht uebernommen wird sie trotzdem. */
    expect(q).not.toContain('pflichtFehlt.push("E-Mail des Mieters (nicht lesbar)");');
    expect(q).toContain('email: emailLesbar(wert("mieter_email")) ? wert("mieter_email").trim() : null,');
    expect(q).toContain('<p className="mt-a1 text-klein text-taupe">{EMAIL_NICHT_LESBAR}</p>');
    expect(q).toContain('if (g.z.felder.includes("mieter_email") && wert("mieter_email").trim() !== "" && !emailLesbar(wert("mieter_email"))) return false;');
    expect(EMAIL_NICHT_LESBAR.split(". ").length).toBeLessThanOrEqual(2);
    expect(EMAIL_NICHT_LESBAR).not.toMatch(/Bitte/);
  });

  it("stellt die Frage nach dem vermuteten Objekt an der Anschrift", () => {
    expect(q).toContain('if (g.z.eingabe === "anschrift" && hausWahl === "vorhanden" && haus === null) return false;');
    const anschrift = q.slice(q.indexOf('case "anschrift":'), q.indexOf('case "anschrift":') + 2600);
    expect(anschrift).toContain("„{vermutetesObjekt.bezeichnung}“ wählen");
    /* Seit dem 2026-10-29 zwei gleich schwere Knoepfe, grauer Satz (Variante A). */
    expect(anschrift).toMatch(/<Knopf art="sekundaer" onClick=\{\(\) => objektWaehlen\(null\)\}>\s*Neues Objekt\s*<\/Knopf>/);
    expect(anschrift).not.toContain("text-taupe");
  });

  it("klappt die Möglichkeiten unter einem Betrag hinter „Anders?“", () => {
    const weitere = q.slice(q.indexOf("function weitereMoeglichkeiten"), q.indexOf("function betragGeaendert("));
    expect(weitere).toContain("Anders?");
    /* Seit dem 2026-11-02 nur noch die Aenderung seit Vertragsbeginn; das
       Haekchen „in einem Betrag“ steht immer da (Testlauf, Notiz 11). */
    expect(weitere).toContain("const offen = aufgeklappt.has(name) || geaendert;");
    expect(weitere).toContain("const zuklappbar = frage !== undefined;");
    expect(q).toContain("{weitereMoeglichkeiten(name, true)}");
    expect(q).toContain("{weitereMoeglichkeiten(name, false)}");
  });
});
