import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/* ===========================================================================
   Welche Seite beim Oeffnen etwas am Server aendert, steht hier mit Grund
   (Nico, 2026-11-10).

   Ein Effekt (`useEffect`) laeuft, sobald eine Seite steht, und im
   Entwicklungsmodus zweimal. Schickt er dabei etwas, das am Server schreibt,
   muss jemand bedacht haben, was ein zweiter Aufruf tut. Issue #1586: zwei
   Aufrufe im Abstand von 25 ms, der zweite stiess auf die Zeile des ersten,
   und die Seite meldete „Kein Mietvertrag“.

   Schreibend ist ein Aufruf, wenn `app/anbindung/http.ts` ihn mit POST, PUT,
   PATCH oder DELETE schickt. Gesucht wird in jedem Effekt unter components/
   und app/ (ohne app/api/ und app/anbindung/). Steht ein schreibender Aufruf
   in einem Effekt und nicht unten in der Liste, ist der Test rot: dann den
   Grund dazuschreiben, warum ein zweiter Aufruf nichts kaputt macht, oder
   den Effekt absichern wie in `components/objekt-aus-unterlagen.tsx`.
   =========================================================================== */

const ERLAUBT: Record<string, { aufrufe: string[]; grund: string }> = {
  "components/objekt-aus-unterlagen.tsx": {
    aufrufe: ["uploadStufeAbschliessen", "belegAuslesen", "vertragUebernehmen", "vertragFrueherAblegen"],
    grund: "abgesichert: je Satz von Dateien laeuft nur der erste Durchlauf (`lauf.current`, #1586); der Server nimmt eine schon vorhandene Station an. Das Anlegen nach der letzten Antwort (ADR 0502) merkt sich je Vertrag den Versuch (`versucht.current`) und laeuft nur einzeln (`laeuftAnlegen`), wie in der Einrichtung",
  },
  "app/(anwendung)/objekte/[id]/page.tsx": {
    aufrufe: ["stapelZuordnen"],
    grund: "der Server haelt zwei Aufrufe aus: was schon ein Objekt hat, wird nicht noch einmal zugeordnet, und eine gleichzeitige Uebernahme erkennt er (lib/server/rechnung-ohne-karte.ts)",
  },
  "app/(anwendung)/abrechnungen/[id]/(lauf)/pruefen/page.tsx": {
    aufrufe: ["wohnflaechenNachziehen"],
    grund: "der Server traegt eine Flaeche nur ein, solange sie leer ist, in einer Abfrage (lib/server/wohnung-der-abrechnung.ts, trageEin: Update mit Bedingung „leer“); ein zweiter Aufruf findet nichts Leeres und schreibt auch keinen zweiten Protokolleintrag",
  },
  "app/einrichtung/upload/mietvertraege/pruefen/page.tsx": {
    aufrufe: ["vertragUebernehmen", "vertragFrueherAblegen", "schreibenEinordnen"],
    grund: "die Uebernahme merkt sich je Vertrag den Versuch (`versucht.current`) und laeuft nur einzeln (`laeuftAutomatisch`); das Einordnen der Schreiben schreibt laut Kommentar nichts",
  },
  "components/kaufbewertung-formular.tsx": {
    aufrufe: ["kaufbewertungRechnen"],
    grund: "rechnet nur die Vorschau am Server; der Effekt raeumt den Zeitgeber ab, bevor er neu fragt",
  },
  "components/seitenrahmen.tsx": {
    aufrufe: ["einrichtungVermerken"],
    grund: "nur die Klickspur; im Entwicklungsmodus doppelt, in der fertigen Fassung einmal",
  },
  "components/pruefseite-verlassen.ts": {
    aufrufe: ["einrichtungVermerken"],
    grund: "nur die Klickspur",
  },
  "app/einrichtung/angekommen/page.tsx": {
    aufrufe: ["einrichtungVermerken"],
    grund: "nur die Klickspur",
  },
  "app/einrichtung/spaeter/page.tsx": {
    aufrufe: ["einrichtungVermerken"],
    grund: "nur die Klickspur",
  },
};

const WURZEL = join(__dirname, "..", "..");

/* Die schreibenden Aufrufe aus http.ts: je `async name(` bis zum naechsten. */
function schreibendeAufrufe(): Set<string> {
  const raus = new Set<string>();
  let aktuell: string | null = null;
  for (const zeile of readFileSync(join(WURZEL, "app/anbindung/http.ts"), "utf8").split("\n")) {
    const kopf = zeile.match(/^ {4}async (\w+)\(/);
    if (kopf) aktuell = kopf[1];
    if (aktuell && /methode: "(POST|PUT|PATCH|DELETE)"/.test(zeile)) raus.add(aktuell);
  }
  return raus;
}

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

/* Je Datei die schreibenden Aufrufe in Effekten. Ein Effekt reicht von
   `useEffect(() => {` bis zur Zeile `}, [...]);` oder `});` auf derselben
   Einrueckung. */
export function schreibendInEffekten(): Record<string, string[]> {
  const schreibend = schreibendeAufrufe();
  const raus: Record<string, string[]> = {};
  for (const datei of [...dateien(join(WURZEL, "components")), ...dateien(join(WURZEL, "app"))]) {
    const zeilen = readFileSync(join(WURZEL, datei), "utf8").split("\n");
    const gefunden = new Set<string>();
    zeilen.forEach((zeile, i) => {
      if (!/useEffect\(\(\) => \{/.test(zeile)) return;
      const einzug = zeile.search(/\S/);
      const block: string[] = [];
      for (let j = i + 1; j < zeilen.length; j++) {
        if (zeilen[j].search(/\S/) === einzug && /^\s*\}(, \[.*\])?\);/.test(zeilen[j])) break;
        block.push(zeilen[j]);
      }
      for (const m of block.join("\n").matchAll(/api\(\)\s*\.(\w+)\(/g)) if (schreibend.has(m[1])) gefunden.add(m[1]);
    });
    if (gefunden.size > 0) raus[datei] = [...gefunden].sort();
  }
  return raus;
}

describe("schreibende Effekte", () => {
  it("findet in http.ts die schreibenden Aufrufe", () => {
    const s = schreibendeAufrufe();
    expect(s.has("stapelZuordnen")).toBe(true);
    expect(s.has("belegeAuflisten")).toBe(false);
  });

  it("jeder schreibende Aufruf in einem Effekt steht mit Grund in der Liste", () => {
    const neu = Object.entries(schreibendInEffekten()).flatMap(([datei, aufrufe]) =>
      aufrufe.filter((a) => !(ERLAUBT[datei]?.aufrufe ?? []).includes(a)).map((a) => `${datei}: ${a}`));
    expect(neu, "Grund in ERLAUBT dazuschreiben oder den Effekt absichern").toEqual([]);
  });

  it("die Liste fuehrt nichts, was es nicht mehr gibt", () => {
    const da = schreibendInEffekten();
    const veraltet = Object.entries(ERLAUBT).flatMap(([datei, { aufrufe }]) =>
      aufrufe.filter((a) => !(da[datei] ?? []).includes(a)).map((a) => `${datei}: ${a}`));
    expect(veraltet, "aus ERLAUBT streichen").toEqual([]);
  });
});
