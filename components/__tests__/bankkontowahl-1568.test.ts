import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* ===========================================================================
   #1568: zweites Haus mit anderem Bankkonto. Der Server schlaegt das Konto
   aus der alten Abrechnung vor und sagt mit `ziel`, wohin es gehoert. Die
   Seite fragt mit einer Auswahl und einem Knopf (Nico, 2026-11-12):
   gelesenes Bankkonto, das aus den Profildaten (nur beim Objekt), anderes.
   =========================================================================== */

const lies = (pfad: string) => readFileSync(new URL(pfad, import.meta.url), "utf8");
const wahl = lies("../bankkontowahl.tsx");
const versand = lies("../versandangaben.tsx");
const pruefen = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx");
const abschluss = lies("../../app/(anwendung)/abrechnungen/[id]/(lauf)/abschluss/page.tsx");

describe("Bankkontowahl", () => {
  it("drei Zeilen, die erste vorgewaehlt, ein Knopf", () => {
    expect(wahl).toContain('useState<Wahl>("abrechnung")');
    expect(wahl).toContain("titel={`Aus der Abrechnung ${vorschlag.jahr_bezeichnung}`}");
    expect(wahl).toContain('titel="Aus den Profildaten"');
    expect(wahl).toContain('titel="Anderes Bankkonto"');
    expect(wahl.match(/<Knopf /g)).toHaveLength(1);
  });
  it("die mittlere Zeile nur beim Objekt und nur mit Bankkonto in den Profildaten", () => {
    expect(wahl).toContain("{ansObjekt && profil ? (");
    expect(wahl).toContain("if (aktiv && p?.zahlungskonto) setProfil(");
  });
  it("gespeichert wird dorthin, wohin der Server sagt", () => {
    expect(wahl).toContain('const ansObjekt = vorschlag.ziel === "objekt";');
    expect(wahl).toContain("if (ansObjekt) await api().objektZahlungskontoSetzen(objektId, konto);");
    expect(wahl).toContain("else await api().profilZahlungskontoSetzen(konto);");
    expect(wahl).toContain('"Für dieses Objekt speichern"');
  });
  it("Schritt Pruefen zeigt die Frage auch ohne Mangel, wenn der Vorschlag ans Objekt geht", () => {
    expect(pruefen).toContain('p.zahlungskonto_vorschlag?.ziel === "objekt"');
    expect(pruefen).toContain("objektId={objektId}");
    expect(versand).toContain('const fuerObjekt = vorschlag?.ziel === "objekt" ? vorschlag : null;');
  });
  it("der Abschluss fragt ueber der Liste und haelt die Zeilen an, bis gewaehlt ist", () => {
    expect(abschluss).toContain('<Bankkontowahl vorschlag={kontovorschlag} objektId={id.split(":")[0] ?? ""}');
    expect(abschluss).toContain("kontoOffen={kontovorschlag !== null}");
  });
});
