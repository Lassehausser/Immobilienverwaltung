import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

/* #1774: auf der Seite eines Objekts immer ein Weg zur neuen Rechnung, mit
   dem Objekt vorbelegt, auch wenn das Objekt schon Rechnungen hat. */
const lies = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const seite = lies("../../app/(anwendung)/objekte/[id]/page.tsx");
const maske = lies("../rechnungsmaske.tsx");

describe("Rechnung am Objekt (#1774)", () => {
  it("„Hinzufügen“ neben „Alle“, sobald es Rechnungen gibt", () => {
    expect(seite).toContain('<Textverweis href={`/belege/neu?objekt=${encodeURIComponent(id)}`} rueckziel="hier" className="inline-flex items-center text-klein handy:min-h-[var(--groesse-klick)] handy:px-a2">Hinzufügen</Textverweis>');
  });
  it("ohne Rechnung bleibt die Zeile mit „Rechnung hochladen“", () => {
    expect(seite).toContain('titel="Noch keine Rechnung"');
    expect(seite).toContain(">Rechnung hochladen</Verweisknopf>");
  });
  it("auch „selbst eingeben“ nimmt das Objekt aus der Adresse", () => {
    expect(maske).toContain('if (ausAdresse && os.some((o) => o.id === ausAdresse)) setObjektId(ausAdresse);');
  });
});
