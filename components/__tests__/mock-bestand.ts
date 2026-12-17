/* Ein Speicher des Browsers fuer den Nachbau (app/anbindung/mock.ts), ohne
   Browser: `window.localStorage` als Abbildung. Der Bestand liegt unter
   demselben Schluessel wie dort. Fuer Tests am Verhalten des Nachbaus.

   Das Ersetzen von `window` (vi.stubGlobal) steht in der Testdatei selbst:
   vitest.config.ts ordnet eine Datei nach ihrem eigenen Text der Gruppe
   `isoliert` zu, und ein ersetzter globaler Wert gehoert dorthin. */
export const MOCK_SCHLUESSEL = "hausverwaltung.einrichtung.v1";

export function mockFenster(bestand: Record<string, unknown>): { speicher: Map<string, string>; fenster: unknown } {
  const speicher = new Map<string, string>([[MOCK_SCHLUESSEL, JSON.stringify(bestand)]]);
  return {
    speicher,
    fenster: {
      localStorage: {
        getItem: (k: string) => speicher.get(k) ?? null,
        setItem: (k: string, v: string) => void speicher.set(k, v),
        removeItem: (k: string) => void speicher.delete(k),
      },
    },
  };
}

/** Der Bestand, wie der Nachbau ihn zuletzt gespeichert hat. */
export function bestandAus(speicher: Map<string, string>): { belege: Record<string, unknown>[] } {
  return JSON.parse(speicher.get(MOCK_SCHLUESSEL) ?? "{}");
}

export const SITZUNG = { benutzer_id: "u1", email: "test@beispiel.de", token: "t", gueltig_bis: "2099-01-01T00:00:00Z" };

export function mockObjekt(teil: Record<string, unknown> = {}) {
  const einheit = (id: string, art = "wohnen") => ({
    id, objekt_id: "haus", bezeichnung: id, etage: null, wohnflaeche_m2: 70, miteigentumsanteil: null, zimmer: 3,
    nutzungsart: art, wird_vermietet: true, hat_feuerstaette: false, mietverhaeltnisse: [],
  });
  return {
    id: "haus", bezeichnung: "Testhaus", strasse: "Musterstraße", hausnummer: "1", plz: "76133", ort: "Karlsruhe",
    heizungsart: null, warmwasser_verbunden: false, verbrauchsanteil_heizung: 0.7, verbrauchsanteil_warmwasser: 0.7,
    ist_wohngebaeude: true, baujahr: null, ist_weg: false, abrechnungsprinzip: "abfluss",
    wirtschaftsjahr_beginn_monat: 8, wirtschaftsjahr_beginn_tag: 1,
    einheiten: [einheit("eg"), einheit("dg")],
    ...teil,
  };
}

export function mockBeleg(teil: Record<string, unknown> = {}) {
  return {
    id: "r1", erstellt_am: "2026-10-14T10:00:00Z", name: "Rechnung", original_dateiname: null, groesse_bytes: null,
    medientyp: null, status: "abgelegt", ocr_konfidenz: null, erklaerte_art: null, kostenbeleg: true,
    dokumentart: "rechnung", lesefehler: null, paket: null, objekt_id: "haus", lieferant: "Schornsteinfeger",
    rechnungsnummer: "R-1", rechnungsdatum: "2026-04-16", zahlungsdatum: null, bezahlt_im_jahr: null,
    bruttobetrag_cent: 2374, nettobetrag_cent: null, notiz: null, vom_nutzer_geprueft: false, positionen: [],
    ...teil,
  };
}
