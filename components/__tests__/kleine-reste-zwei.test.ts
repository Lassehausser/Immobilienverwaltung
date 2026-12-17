import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { serverhindernisText } from "../../app/texte/serverhindernisse";

/* ===========================================================================
   Fuenf kleine Reste: #748 (Rechnung zu Abschlag oder Mahnung fehlt), #669
   (Vorwegabzug bei jedem tragenden Schluessel), #622 (Absender bleibt
   geklaert), #657 (Vorbelegung "noch nicht geprüft"), #617 Punkt 5 (Tour
   beim Abmelden vergessen).
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");

describe("#748: rechnung_fehlt", () => {
  it("ein Satz mit Lieferant und Ausweg, bei der Mahnung ohne Mahnkosten", () => {
    const abschlag = serverhindernisText({ art: "rechnung_fehlt", beleg: "b1", lieferant: "Stadtwerke", belegart: "abschlagsrechnung" });
    expect(abschlag).toContain("Stadtwerke: zu diesem Abschlag fehlt die Rechnung");
    expect(abschlag).not.toContain("Mahnkosten");
    const mahnung = serverhindernisText({ art: "rechnung_fehlt", beleg: "b2", lieferant: null, belegart: "mahnung" });
    expect(mahnung).toContain("Ein Lieferant: zu dieser Mahnung");
    expect(mahnung).toContain("Mahnkosten gehören nie in die Kosten.");
  });
  it("zwei Wege: hochladen und das Dokument oeffnen", () => {
    const wege = lies("../hinderniswege.tsx");
    expect(wege).toContain('case "rechnung_fehlt":');
    expect(wege).toContain('href="/belege/neu"');
    expect(wege).toContain('"Mahnung öffnen" : "Abschlag öffnen"');
  });
});

describe("#669: Vorwegabzug", () => {
  const seite = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx");
  it("bietet den Abzug bei jedem Schluessel ausser Messdienst, Direktzuordnung und nicht umlagefaehig", () => {
    expect(seite).toContain('["externe_abrechnung", "direktzuordnung", "nicht_umlagefaehig"]');
    expect(seite).not.toContain("FLAECHENSCHLUESSEL");
  });
  it("das Hindernis fuehrt in den Schritt Kosten", () => {
    expect(lies("../hinderniswege.tsx")).toContain('case "vorwegabzug_ohne_zeile":');
  });
});

describe("#622: Absender", () => {
  it("die Antwort geht an den Server", () => {
    const fenster = lies("../abgleich-absender.tsx");
    // Seit ADR 0389 (#918) die gewaehlte Rolle, fuer alle Abrechnungen
    // dieses Absenders.
    expect(fenster).toContain("await api().hinweisBeantworten(belegId, { schluessel: befundSchluessel, antwort });");
  });
  it("die Karte liest absender_geklaert und reicht den Schluessel durch", () => {
    const karte = lies("../abrechnungspruefung.tsx");
    expect(karte).toContain('vorschlag?.absender_geklaert === true');
    expect(karte).toContain("befundSchluessel={absenderBefund?.schluessel ?? null}");
  });
});

describe("#657: noch nicht geprueft", () => {
  it("steht an der Vorbelegung aus der alten Abrechnung", () => {
    expect(lies("../rechnungsmaske.tsx")).toContain('v.noch_nicht_geprueft ? ", noch nicht geprüft" : ""');
  });
});

describe("#617, Punkt 5: Tour beim Abmelden", () => {
  it("abmelden vergisst den Stand des Rundgangs", () => {
    const index = lies("../../app/anbindung/index.ts");
    const abmelden = index.slice(index.indexOf("export function abmelden")); // seit #699 ohne async
    expect(abmelden.slice(0, abmelden.indexOf("\n}"))).toContain("await vergissTourstand()");
  });
});
