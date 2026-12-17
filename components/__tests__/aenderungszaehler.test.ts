import { describe, expect, it } from "vitest";
import { Aenderungszaehler } from "../aenderungszaehler";

/* ===========================================================================
   Pruefung von objekt-zurueck, Runde 3, Befund 3: ein Speichern loescht den
   Merker "ungespeichert geaendert" nur, wenn seit dem Abschicken nichts
   dazukam. Verhalten des Zaehlers, wie die Rechnungsmaske ihn benutzt.
   =========================================================================== */

describe("Aenderungszaehler", () => {
  it("ohne Aenderung waehrend des Speicherns: der Merker darf aus", () => {
    const z = new Aenderungszaehler();
    z.geaendert();
    const marke = z.marke();
    expect(z.unveraendertSeit(marke)).toBe(true);
  });
  it("mit einer Eingabe waehrend des Speicherns: der Merker bleibt an", () => {
    const z = new Aenderungszaehler();
    z.geaendert();
    const marke = z.marke();
    /* ... das Speichern laeuft, der Vermieter tippt weiter ... */
    z.geaendert();
    expect(z.unveraendertSeit(marke)).toBe(false);
  });
  it("jede Runde misst fuer sich", () => {
    const z = new Aenderungszaehler();
    const erste = z.marke();
    z.geaendert();
    const zweite = z.marke();
    expect(z.unveraendertSeit(erste)).toBe(false);
    expect(z.unveraendertSeit(zweite)).toBe(true);
  });
});
