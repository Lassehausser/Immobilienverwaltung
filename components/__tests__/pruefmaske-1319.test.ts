import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { kartenansicht } from "../pruefbildschirm";

/* ===========================================================================
   #1319, ADR 0417: klar gelesen heisst Zusammenfassung mit „Anlegen“, auch
   beim ersten Vertrag eines neuen Objekts; eine Zaehlung vom Server.
   Nico am 2026-10-28: Zusammenfassung wie Entwurf 1, der Rest kurz.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const q = lies("../pruefbildschirm.tsx");
const grund = { nachAntwort: false, weg: "ohne_pruefseite" as const, ohneBlick: true, ohneBlickAbgelehnt: false, allesPruefen: false, fest: null };

describe("Zusammenfassung statt Prüfmaske (#1319)", () => {
  it("wann sie kommt: klar gelesen, aber nicht von selbst übernommen", () => {
    expect(kartenansicht(grund)).toBe("zu_still");
    expect(kartenansicht({ ...grund, ohneBlickUnmoeglich: true })).toBe("zusammenfassung");
    expect(kartenansicht({ ...grund, ohneBlick: false })).toBe("zusammenfassung");
    expect(kartenansicht({ ...grund, allesPruefen: true })).toBe("pruefseite");
    expect(kartenansicht({ ...grund, ohneBlickAbgelehnt: true })).toBe("pruefseite");
    expect(kartenansicht({ ...grund, weg: "pruefseite" })).toBe("pruefseite");
  });
  it("zeigt Objekt, Einheit, Hauptmieter, Mietbeginn, Kaltmiete, Vorauszahlung und Kaution, ohne Blatt", () => {
    for (const t of ['["Objekt",', '["Einheit",', '["Mieter",', '["Mietbeginn",', '["Kaltmiete",', '["Vorauszahlung",', '["Kaution",']) {
      expect(q).toContain(t);
    }
    expect(q).toContain('{ansicht === "zusammenfassung" && !zeigeDetails ? (');
  });
  it("„Anlegen“ geht denselben Weg wie die Maske, „Ändern“ öffnet sie", () => {
    expect(q).toContain("void uebernehmen();\n    };"); // seit ADR 0477 ohne Rueckfrage
    expect(q).toContain('{laeuft ? "Wird angelegt …" : "Anlegen"}');
    expect(q).toContain("uebernahmeFuer({ onAendern: () => setAllesPruefen(true) })");
  });
});

describe("Eine Zählung vom Server (#1319, ADR 0417 Punkt 3)", () => {
  it("die Zahl der offenen Punkte als Marke am Namen", () => {
    expect(q).toContain("<Statusmarke art=\"pruefen\" className=\"shrink-0\">{rueckfragen!.offene_punkte!.length} prüfen</Statusmarke>");
  });
  it("kein „x von 12“, kein „N Pflichtangaben fehlen“, der Satz des Servers nicht noch einmal", () => {
    expect(q).not.toContain("Angaben gefunden. Sie können übernehmen");
    expect(q).not.toContain("Pflichtangaben fehlen:");
    expect(q).toContain('...gruende.filter((g) => g !== zahlsatz && g !== "Die Beträge stehen in D-Mark."),');
  });
});

describe("Vermieter und Vertreter getrennt (#1323)", () => {
  it("die Zeile zeigt den Vermieter, „vertreten durch …“ klein darunter", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { Klarzeile } = await import("../klarzeile");
    const html = renderToStaticMarkup(createElement(Klarzeile, { beschriftung: "Vermieter", wert: "Hans Müller", bestaetigt: false, unterzeile: "vertreten durch Hausverwaltung Schmidt" }));
    expect(html).toContain(">Hans Müller</p>");
    expect(html).toContain("vertreten durch Hausverwaltung Schmidt");
    expect(q).toContain("wert={istVermieterzeile(g) && vermieterAbgleich?.gelesen ? vermieterAbgleich.gelesen : anzeigewert(g)}");
  });
});

describe("Garage (#1322)", () => {
  it("die erkannte Verbindung als Satz „Zu ‹Einheit›, ‹Mieter›“", async () => {
    const { verbindungssatz } = await import("../garage-angaben");
    const objekte = [{ id: "o1", einheiten: [{ id: "e1", bezeichnung: "EG links", mietverhaeltnisse: [{ id: "m1", hauptmieter: { vorname: "Beate", nachname: "Frey" } }] }] }] as never;
    expect(verbindungssatz(objekte, "m1")).toBe("Zu EG links, Beate Frey");
    expect(verbindungssatz(objekte, "m9")).toBeNull();
  });
  it("„Ändern“ öffnet die Liste; die Form folgt dem Vorschlag, bis gewählt ist", () => {
    expect(lies("../garage-angaben.tsx")).toContain("{satz} · <Textknopf className=\"text-klein\" onClick={() => setAendern(true)}>Ändern</Textknopf>");
    expect(q).toContain("const garagenform = garagenformGesetzt ?? garagenformAus(vorschlag.garage);");
  });
  it("„Und die Garage?“ mit einer Liste nur aus Garagen", () => {
    expect(q).toContain('beschriftung={garageGelesen ? "Und die Garage?" : "Und die Einheit?"}');
    expect(q).toContain('.filter((e) => !garageGelesen || e.nutzungsart === "garage")');
  });
});

describe("Kleine Punkte auf der Prüfseite (#1324)", () => {
  it("Notiz 13: zugeklappt eine Zeile mit „übernommen“, ein Klick öffnet", () => {
    expect(q).toContain('aria-label={`${name} ansehen`}');
    expect(q).toContain('<span className="font-medium">{mieter || name}</span>');
  });
  it("Notiz 18: das Blatt fährt nur, wenn eine Zeile die Stelle wählt, nicht beim Darüberfahren", () => {
    const b = lies("../blattpruefer.tsx");
    expect(b).toContain("if (aktiv !== null && rahmenIstNeu && !ausDemBlatt) {");
    expect(b).toContain("onMouseEnter={() => { vomBlatt.current = r.schluessel !== aktiv; onAktiv(r.schluessel); }}");
  });
});

describe("Leeres Kästchen (#1145)", () => {
  it("„… doch anlegen“ nimmt die Sache aus mietsachen_leer in die Liste", () => {
    expect(q).toContain("const leereSachen = (vorschlag.mietsachen_leer ?? []).map((m, i) => ({ m, i }))");
    expect(q).toContain('{`${mietsachenName(m.art_code)}${m.nummer ? ` Nr. ${m.nummer}` : ""} doch anlegen`}');
    expect(q).toContain("const neu = sachenAusVorschlag({ mietsachen: [m] })?.[0];");
  });
});
