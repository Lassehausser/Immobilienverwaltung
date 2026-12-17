import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { einheitName, einheitWahltext, mieterImZeitraum } from "@/app/texte/einheitwahl";
import { ABLAGE_SATZ, UNTER_DER_ABLAGE } from "@/app/texte/objekt-anlegen";
import { VERZEICHNIS, istBestaetigbar, type Dokumentart } from "@/lib/beleg/feldverzeichnis";

/* ===========================================================================
   Ein Name je Sache (Nico, 2026-11-10).

   Eine Einheit hiess in jeder Auswahl anders: „Anna Muster (EG links)“ in der
   Rechnung, „Anna Muster – EG links“ in der eigenen Abrechnung, „EG links –
   Anna Muster“ im Mietvertrag, nur „EG links“ in der Umlagepraxis. Jetzt
   kommt sie ueberall aus `app/texte/einheitwahl.ts`, ebenso der Ersatzname
   „Einheit N“, der vorher an rund dreissig Stellen einzeln stand.

   Dazu die Saetze unter der Ablage: jede Dokumentart, die sie nennen, muss
   die App auch lesen koennen. Sonst verspricht der Satz mehr, als geschieht.
   =========================================================================== */

const WURZEL = join(__dirname, "..", "..");

function dateien(ordner: string): string[] {
  const raus: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    const rel = relative(WURZEL, pfad).split("\\").join("/");
    if (statSync(pfad).isDirectory()) {
      if (name === "__tests__" || name === "node_modules" || rel === "app/api" || rel === "app/anbindung") continue;
      raus.push(...dateien(pfad));
    } else if (/\.tsx?$/.test(name)) raus.push(rel);
  }
  return raus;
}

const QUELLEN = [...dateien(join(WURZEL, "components")), ...dateien(join(WURZEL, "app"))]
  .map((datei) => ({ datei, text: readFileSync(join(WURZEL, datei), "utf8") }));

/* Auswahllisten, die keine Einheit des Objekts zeigen und deshalb nicht
   durch `einheitWahltext` gehen. Mit Grund. */
const AUSNAHMEN: Record<string, string> = {
  "app/(anwendung)/abrechnungen/[id]/(lauf)/kosten/page.tsx":
    "die Gewerbeeinheiten eines Vorwegabzugs kommen vom Server nur mit Kennung und Bezeichnung, ohne Mieter und ohne Platz im Objekt",
};

describe("Einheit in der Auswahl: „Name (Lage)“", () => {
  const mv = (vorname: string, nachname: string, aktuell: boolean) => ({ aktuell, hauptmieter: { vorname, nachname } });
  const zeitraum = (teil: Record<string, unknown>) =>
    [{ einheit_id: "e1", objekt_id: "o1", lage: "EG links", mieter: [], stand: "vermietet", ...teil }] as never;

  it("alle Fälle in derselben Form", () => {
    expect(einheitWahltext({ bezeichnung: "EG links", mietverhaeltnisse: [mv("Anna", "Muster", true)] }, 1)).toBe("Anna Muster (EG links)");
    expect(einheitWahltext({ bezeichnung: "EG links" }, 1, mieterImZeitraum("e1", zeitraum({ mieter: ["Anna Muster", "Ben Muster"] })))).toBe("Anna Muster und Ben Muster (EG links)");
    expect(einheitWahltext({ bezeichnung: "EG links" }, 1, mieterImZeitraum("e1", zeitraum({ stand: "leerstand" })))).toBe("Leerstand (EG links)");
    expect(einheitWahltext({ bezeichnung: "EG links", mietverhaeltnisse: [] }, 1)).toBe("EG links");
    expect(einheitWahltext({ bezeichnung: "  ", mietverhaeltnisse: [] }, 3)).toBe("Einheit 3");
    expect(einheitName("", 3)).toBe("Einheit 3");
  });

  it("kein Ersatzname „Einheit N“ ausserhalb von app/texte/einheitwahl.ts", () => {
    const selbst = QUELLEN.filter((q) => q.datei !== "app/texte/einheitwahl.ts")
      .flatMap((q) => q.text.split("\n").map((z, i) => ({ z, wo: `${q.datei}:${i + 1}` })))
      .filter(({ z }) => /(\|\||\?\?) `Einheit \$\{/.test(z))
      .map(({ wo }) => wo);
    expect(selbst, "einheitName() aus app/texte/einheitwahl.ts nehmen").toEqual([]);
  });

  it("jede Auswahl einer Einheit nimmt ihren Text aus einheitWahltext", () => {
    const selbst = QUELLEN.filter((q) => !(q.datei in AUSNAHMEN))
      .flatMap((q) => q.text.split("\n").map((z, i) => ({ z, wo: `${q.datei}:${i + 1}` })))
      .filter(({ z }) => /einheiten/i.test(z) && /wert: \w+\.id, text: /.test(z) && !/text: einheitWahltext\(/.test(z))
      .map(({ wo }) => wo);
    expect(selbst, "einheitWahltext() aus app/texte/einheitwahl.ts nehmen").toEqual([]);
  });

  it("die Liste der Ausnahmen führt nichts, was es nicht mehr gibt", () => {
    for (const datei of Object.keys(AUSNAHMEN)) {
      const q = QUELLEN.find((x) => x.datei === datei);
      expect(q && /einheiten.*wert: \w+\.id, text: (?!einheitWahltext)/.test(q.text), datei).toBe(true);
    }
  });
});

/* Welches Wort im Satz welche Dokumentart meint. Ein neues Wort im Satz
   gehoert hierher, mit der Art, die es meint. */
const WORT: Record<string, string> = {
  Mietverträge: "mietvertrag",
  Rechnungen: "rechnung",
  Betriebskostenabrechnung: "eigene_abrechnung",
  Abrechnungen: "eigene_abrechnung",
};

function aufzaehlung(satz: string): string[] {
  const erster = satz.split(".")[0];
  return erster.split(/, | und /).map((teil) => teil.trim().split(/\s+/).pop() ?? "");
}

describe("Sätze unter der Ablage nennen nur, was die App liest", () => {
  const ablage = readFileSync(join(WURZEL, "components/dokument-ablage.tsx"), "utf8");
  const dokumente = readFileSync(join(WURZEL, "app/(anwendung)/dokumente/page.tsx"), "utf8");
  const saetze = [UNTER_DER_ABLAGE, ABLAGE_SATZ];

  it("die Sätze stehen dort, wo sie geprüft werden, und nirgends von Hand", () => {
    expect(ablage).toContain("{ABLAGE_SATZ}");
    expect(dokumente).toContain("{ABLAGE_SATZ}");
    for (const quelle of [ablage, dokumente]) expect(quelle).not.toContain(ABLAGE_SATZ.split(".")[0]);
  });

  it("jede genannte Art ist eine Dokumentart, die gelesen wird", () => {
    for (const satz of saetze) {
      for (const wort of aufzaehlung(satz)) {
        const art = WORT[wort];
        expect(art, `„${wort}“ aus „${satz}“ fehlt in WORT`).toBeDefined();
        expect(istBestaetigbar(art), `${wort} → ${art}`).toBe(true);
        /* Gelesen heisst: das Verzeichnis kennt Pflichtfelder, die das
           Lesen fuellt. Angebot oder Kontoauszug sind bestaetigbar, aus
           ihnen wird aber nichts gelesen. */
        expect(VERZEICHNIS[art as Dokumentart].muss.length, `${wort} → ${art} wird nicht gelesen`).toBeGreaterThan(0);
      }
    }
  });
});
