import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { anstellen, abmelden, zuruecksetzen } from "../vermieter-warteschlange";
import { ROLLEN } from "../abgleich-vermieter";

/* ===========================================================================
   Issue #910 und #945, ADR 0389: das Vermieter-Fenster fragt nach einer von
   fuenf Rollen, die Antwort liegt je Name am Server, kein Fenster aendert die
   Profildaten, und ob gefragt wird, sagt `vermieter_abgleich.ergebnis`.
   Bis zum 2026-10-22 galt „Das bin ich“ im Browser fuer alle Vertraege der
   Sitzung, und das Fenster bot an, das Profil mit dem Namen vom Blatt zu
   ueberschreiben.
   =========================================================================== */

const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const fenster = lies("../abgleich-vermieter.tsx");
const pruef = lies("../pruefbildschirm.tsx");

describe("Fünf Rollen, am Server", () => {
  it("bietet die fünf Rollen des Servers an", () => {
    expect(ROLLEN.map((r) => r.wert)).toEqual(["bin_ich", "vertrete_ich", "hausverwaltung", "frueherer_eigentuemer", "fremd"]);
  });
  it("schickt die Rolle an den Server und lädt danach neu", () => {
    expect(fenster).toContain("await api().hinweisBeantworten(belegId, { schluessel, antwort: rolle });");
    expect(fenster).toContain("await onBeantwortet({ ausgezogen:");
  });
  it("ändert die Profildaten nicht, verweist nur auf sie", () => {
    const fensterTeil = fenster.slice(fenster.indexOf("export function AbgleichVermieter("), fenster.indexOf("export function ProfilAusName("));
    expect(fensterTeil).not.toContain("profilSpeichern");
    expect(fensterTeil).toContain('href="/einstellungen/konto"');
  });
  it("nennt Datei, Mieter, Anschrift, Lage und Vertreter vom Server", () => {
    expect(fenster).toContain("<Textverweis href={`/dokumente/${encodeURIComponent(belegId)}`}");
    expect(fenster).toContain("abgleich.vertreter ?");
    expect(fenster).toContain("const ort = [abgleich.anschrift, abgleich.lage]");
  });
  it("eine ähnliche bekannte Rolle ist vorbelegt", () => {
    expect(fenster).toContain('useState<Namensrolle | "">(abgleich.vorbelegung?.rolle ?? "")');
  });
});

describe("Ob gefragt wird, sagt der Server", () => {
  it("unterschied fragt, passt und bekannt nicht; kein Vergleich im Browser", () => {
    expect(pruef).toContain('const fragtNachVermieter = vermieterAbgleich?.ergebnis === "unterschied";');
    expect(pruef).toContain('(vermieterAbgleich?.ergebnis === "passt" || vermieterAbgleich?.ergebnis === "bekannt")');
    expect(pruef).not.toContain("profilnamen.includes(");
    expect(pruef).not.toContain("ichBinEsFuerAlle");
  });
  it("die Zeile zeigt den Namen ohne Vertreter", () => {
    expect(pruef).toContain("vermieterAbgleich?.gelesen?.trim() ||");
  });
});

describe("Ein Fenster zur Zeit", () => {
  beforeEach(() => zuruecksetzen());
  it("nur das Fenster der ersten Karte steht offen", () => {
    expect(pruef).toContain("{willFenster && warteschlange.erster === beleg.id && vermieterBefund?.schluessel && vermieterAbgleich ? (");
    anstellen("a");
    anstellen("b");
    abmelden("a");
    abmelden("b");
  });
});

describe("Früherer Eigentümer und ausgezogen (Nico, 2026-10-22)", () => {
  it("fragt, ob der Mieter noch dort wohnt, und führt zu „Mieter ausgezogen“", () => {
    expect(fenster).toContain('rolle === "frueherer_eigentuemer" ? (');
    expect(fenster).toContain('await onBeantwortet({ ausgezogen: rolle === "frueherer_eigentuemer" && wohnt === "nein" });');
    /* Seit dem 2026-10-30 als Block: das Fenster geht sonst erst nach dem
       Neuladen aller Vorschlaege zu (#910, A1). */
    expect(pruef).toMatch(/if \(ausgezogen\) \{\s*abgleichZu\(\);\s*setAuszugsfenster\(\{ schritt: "datum", datum: "" \}\);\s*return;/);
  });
});
