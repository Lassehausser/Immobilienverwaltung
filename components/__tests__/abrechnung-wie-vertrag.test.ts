import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { eingabetext, eingabewert, kostendetails } from "../abrechnungspruefung";

/* ===========================================================================
   Die Abrechnungspruefung nach den Regeln des Mietvertrags (ADR 0251), seit
   dem 2026-10-03. Rueckmeldung des Projektinhabers: "Sachen sind nicht auf
   der gleichen Hoehe, zu viel Text, die beiden Pruefbildschirme sind nicht
   einheitlich."
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const q = lies("../abrechnungspruefung.tsx");

describe("Text im Feld und Wert daraus", () => {
  it("schreibt gelesene Werte so, wie man sie tippt", () => {
    expect(eingabetext("flaeche", 43500)).toBe("435");
    expect(eingabetext("flaeche", 7650)).toBe("76,5");
    expect(eingabetext("personen", 600)).toBe("6");
    expect(eingabetext("betrag", 276000)).toBe("2.760,00");
    expect(eingabetext("saldo", -18455)).toBe("-184,55");
    expect(eingabetext("datum", "2025-06-15")).toBe("2025-06-15");
    expect(eingabetext("zahl", null)).toBe("");
  });

  it("liest den Text zurueck, ohne zu rechnen", () => {
    expect(eingabewert("flaeche", "80,5")).toEqual({ wert: 8050, lesbar: true });
    expect(eingabewert("flaeche", "1.250 m²")).toEqual({ wert: 125000, lesbar: true });
    expect(eingabewert("personen", "6")).toEqual({ wert: 600, lesbar: true });
    expect(eingabewert("zahl", "12")).toEqual({ wert: 12, lesbar: true });
    expect(eingabewert("betrag", "1.560,00")).toEqual({ wert: 156000, lesbar: true });
    expect(eingabewert("saldo", "-22,81")).toEqual({ wert: -2281, lesbar: true });
    expect(eingabewert("saldo", "22,81")).toEqual({ wert: 2281, lesbar: true });
  });

  it("haelt Leeres fuer lesbar und Unsinn fuer unlesbar", () => {
    expect(eingabewert("betrag", "  ")).toEqual({ wert: null, lesbar: true });
    expect(eingabewert("zahl", "drei")).toEqual({ wert: null, lesbar: false });
    expect(eingabewert("zahl", "3,5")).toEqual({ wert: null, lesbar: false });
    expect(eingabewert("datum", "15.06.2025")).toEqual({ wert: null, lesbar: false });
  });

  it("geht im Text des Feldes und zurueck verlustfrei", () => {
    for (const [form, roh] of [["flaeche", 43550], ["personen", 250], ["betrag", 123456], ["saldo", -2281], ["zahl", 12]] as const) {
      expect(eingabewert(form, eingabetext(form, roh)).wert).toBe(roh);
    }
  });
});

describe("Kleingedrucktes hinter dem Info-Knopf", () => {
  const position = {
    kostenart_text: "Grundsteuer", schluessel_text: "nach Wohnfläche",
    bezugsgroesse_einheit_text: "76,00 m²", bezugsgroesse_gesamt_text: "435,00 m²",
    betrag_einheit_cent: 25833, gesamt_cent: 124000,
  } as never;

  it("fasst Schluessel, Bezug und beide Betraege in einen Satz", () => {
    expect(kostendetails(position)).toBe(
      "Laut Abrechnung: nach Wohnfläche (76,00 m² von 435,00 m²). Anteil der Einheit 258,33 EUR. Gesamt für das Objekt 1.240,00 EUR.",
    );
  });

  it("steht nicht mehr als Zeilen unter der Kostenart", () => {
    expect(q).not.toContain("<span>Laut Abrechnung: {p.schluessel_text}</span>");
    expect(q).not.toContain("Seite {fundstelle.seite}");
    expect(q).not.toContain("Nicht sicher gelesen.");
  });
});

describe("Dieselben Regeln wie beim Mietvertrag", () => {
  it("zeigt eine fertige Angabe als Zeile mit Haken und Stift", () => {
    expect(q).toContain("<Klarzeile");
    expect(q).toContain("onBearbeiten={stift(k)}");
    /* Seit dem 2026-10-06 traegt jede Angabe einen Stift; ohne Feld fuehrt er
       an die Stelle, an der sie entschieden wird. */
    expect(q).toContain("if (hatFeld(z)) return () => bearbeite(k.schluessel);");
    expect(q).toContain("return z.ziel ? () => springe(z.ziel!) : undefined;");
  });

  it("zeigt \"prüfen\" nur an einer Angabe mit Feld", () => {
    /* Absender, Anschrift und Einheit werden nicht uebernommen: Text ohne Marke. */
    expect(q).toContain("if (!hatFeld(z)) {");
    expect(q).toContain("<Lesezeile beschriftung={z.beschriftung} wert={k.wert}");
    /* Was "prüfen" zeigt, geht beim Uebernehmen mit. */
    expect(q).toContain("return abrechnungseingabe(mitKorrekturen(v), {");
  });

  /* Seit ADR 0477 (#1606) ohne die Rueckfrage aus ADR 0274. */
  it("bestaetigt beim Uebernehmen, nicht an jeder Zeile und ohne Rueckfrage (2026-11-09)", () => {
    expect(q).not.toContain("<Bestaetigenknopf");
    expect(q).not.toContain("zuPruefen() > 0) {");
    expect(q).toContain("async function uebernehmen(trotzAnschrift = false) {");
    /* Seit #656 mit dem Knopf "Gelesenes überprüfen" als Aktion. */
    expect(q).toContain('titel="Alles Wichtige ist klar gelesen"');
  });

  it("legt je zwei Angaben nebeneinander", () => {
    expect(q).toContain("{paare(kopfzeilen).map((reihe) => (");
    expect(q).toContain('className="grid items-stretch gap-x-a5 tablet:grid-cols-2"');
  });

  it("hat keine Sammelliste am Fuss und keinen Kasten zum Absender", () => {
    expect(q).not.toContain("<Befundliste");
    expect(q).not.toContain("Der Absender ist nicht Ihr Profilname");
    expect(q).toContain("<AbgleichAbsender");
  });

  it("fragt den Zeitraum nur einmal ab", () => {
    expect(q.match(/beschriftung="Abrechnungszeitraum von"/g)?.length).toBe(1);
  });
});

describe("Kostenart und Schluessel auf einer Hoehe", () => {
  it("zeigt die gewaehlten Kostenarten im Feld und nicht als Kaertchen", () => {
    const w = lies("../kostenartwahl.tsx");
    expect(w).not.toContain('aria-label={`${beschriftung}: gewählt`}');
    /* Seit #940 als Zeilen im Rahmen des Feldes, je Kostenart eine. */
    expect(w).toContain('<ul className="px-a3 divide-y divide-beige-32">');
    /* Entfernt wird seit der Nachpruefung von #940 am Kreuz der Zeile im
       Feld, nicht mehr mit einem Klick auf den Eintrag in der Liste. */
    expect(w).toContain("werte.includes(code) ? werte : [...werte, code]");
    expect(w).toContain('onClick={() => geh({ art: "entfernen", code: werte[k] })}');
  });
});

describe("Das Absender-Fenster fragt wie beim Vermieter nach Rollen", () => {
  const f = lies("../abgleich-absender.tsx");
  it("aendert die Profildaten nicht mehr (ADR 0389, #918)", () => {
    expect(f).not.toContain("<ProfilAusName");
    expect(f).not.toContain("profilSpeichern");
  });
  it("haelt den Messdienst als eigene Antwort", () => {
    expect(f).toContain('wert="messdienst"');
  });
});

/* Bis zum 2026-10-05 fragte nur die Umlagepraxis den Schluessel (ADR 0268).
   Seit ADR 0293 wird er am Blatt geprueft und mit dem Uebernehmen bestaetigt. */
describe("Den Verteilerschluessel fragt die Karte (ADR 0293)", () => {
  it("hat an der Kostenart ein Feld fuer den Schluessel", () => {
    expect(q).toContain('beschriftung="Verteilerschlüssel"');
    expect(q).toContain("aendere(i, { schluessel: e.target.value })");
  });
  it("legt den gelesenen Schluessel vor und schickt ihn mit", () => {
    expect(q).toContain('schluessel: p.schluessel ?? (p.schluessel_kennung ? "" : bekannterSchluessel(kostenartCodes, bekannt)?.schluessel ?? ""),');
    expect(q).toContain("schluessel: (formular[i]?.schluessel || null) as Positionsschluessel | null,");
  });
  it("die Umlagepraxis kann ihn weiter fragen, auf der Auffangseite und unter Objekt", () => {
    expect(lies("../umlagepraxis.tsx")).toMatch(/beschriftung="Verteilerschlüssel"\s+pflicht/);
  });
});

describe("Niemand bleibt haengen, nichts geht still verloren (2026-10-04)", () => {
  it("findet Zeilen ohne oder mit doppelter Bezeichnung", async () => {
    const { namensfrage } = await import("../abrechnungspruefung");
    expect([...namensfrage(["Grundsteuer", "Wasser", "Strom"])]).toEqual([]);
    expect([...namensfrage(["Sonstiges", "Wasser", "Sonstiges "])]).toEqual([0, 2]);
    expect([...namensfrage(["", "Wasser", "  "])]).toEqual([0, 2]);
  });

  it("gibt einer solchen Zeile ein Feld und schickt die eingetragene Bezeichnung", () => {
    expect(q).toContain('beschriftung="Bezeichnung"');
    expect(q).toContain("kostenart_text: (formular[i]?.text ?? p.kostenart_text).trim(),");
    expect(q).toContain("feld: `bezeichnung-${i}`,");
  });

  it("fragt bei Weiter nach, wenn eine Abrechnung offen liegt", () => {
    const seite = lies("../../app/einrichtung/upload/abrechnung/pruefen/page.tsx");
    /* Seit #656 auch, solange eine noch gelesen wird. */
    expect(seite).toContain("if (!trotzdem && (offen.length > 0 || wirdGelesen.length > 0) && !fragtWeiter) {");
    expect(seite).toContain("Trotzdem weiter");
    expect(seite).toContain('<Knopf art="primaer" onClick={() => void weiter()} disabled={geht}>');
  });
});
