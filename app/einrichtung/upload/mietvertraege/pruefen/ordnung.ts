import type { Beleg, OhneZuordnung, Vertragsordnung } from "@/app/anbindung";

/* ===========================================================================
   Die Karten der Pruefseite in der Ordnung des Servers (ADR 0235, Issue #522).

   Der Server gruppiert nach Haus und Wohnung und ordnet den neuesten Vertrag
   zuerst; hier wird nur in Abschnitte uebersetzt, was er sagt (Punkt 9: die
   Oberflaeche gruppiert und rechnet nicht). Selbst entschieden ist nur die
   Darstellung des Erledigten: ein Haus, dessen Dokumente alle erledigt sind,
   rueckt ans Ende, wie Punkt 9 es vorschlaegt.

   Ein Dokument der Station, das die Ordnung nicht nennt, steht am Ende in
   einem eigenen Abschnitt. Ohne Ordnung gibt es einen einzigen Abschnitt
   ohne Ueberschrift, in der bisherigen Reihenfolge.
   =========================================================================== */

export type Ordnungswohnungsgruppe = { schluessel: string; titel: string | null; belege: Beleg[] };
export type Ordnungsgruppe = {
  schluessel: string;
  titel: string | null;
  unterzeile: string | null;
  ohneZuordnung: boolean;
  wohnungen: Ordnungswohnungsgruppe[];
};

export const OHNE_ZUORDNUNG_GRUND: Record<OhneZuordnung["grund"], string> = {
  ohne_anschrift: "Straße oder Hausnummer ließen sich nicht lesen.",
  mehrere_haeuser: "Die Anschrift passt zu mehreren Objekten.",
  andere_art: "Weder ein Mietvertrag noch ein Mieterhöhungsschreiben.",
  /* Bleibt, solange der Server ihn schickt: fuer ein Dokument, das nach
     „Wiederholen“ gerade gelesen wird (`ordneVertraege` in
     lib/vertragsordnung.ts, Kommentar an `OhneZuordnung` in lib/vertrag.ts).
     Lasses Vermerk in #904, ihn mit der Warteseite zu entfernen, setzt voraus,
     dass er nicht mehr kommt. */
  nicht_gelesen: "Noch nicht gelesen.",
  /* Wortlaut seit dem 2026-10-13 (#904, Notiz 4; vorher Platzhalter „Ließ
     sich nicht lesen.“): benennt, wovon die Rede ist (ADR 0334, Punkt 4).
     Ohne Zahl der Versuche: nach `zustand_unmoeglich` oder `rumpf_ungueltig`
     gibt der Server schon nach dem ersten auf (`ENDGUELTIG` und
     `istAufgegeben` in lib/server/lesen.ts). */
  nicht_lesbar: "Dieses Dokument ließ sich nicht lesen.",
};

export function ordnungsgruppen(ordnung: Vertragsordnung | null, belege: readonly Beleg[]): Ordnungsgruppe[] {
  if (!ordnung) {
    return belege.length === 0 ? [] : [{
      schluessel: "alle", titel: null, unterzeile: null, ohneZuordnung: false,
      wohnungen: [{ schluessel: "alle", titel: null, belege: [...belege] }],
    }];
  }
  const nach = new Map(belege.map((b) => [b.id, b]));
  const genannt = new Set<string>();
  const nimm = (id: string): Beleg[] => {
    const b = nach.get(id);
    if (!b || genannt.has(id)) return [];
    genannt.add(id);
    return [b];
  };

  const haeuser = ordnung.haeuser.map((h, i) => {
    const anschrift = [h.strasse, h.hausnummer].filter(Boolean).join(" ");
    const ort = [h.plz, h.ort].filter(Boolean).join(" ");
    const wohnungen = h.wohnungen
      .map((w, j) => ({
        schluessel: `${i}-${j}`,
        titel: w.ohne_lage
          ? "Ohne erkannte Lage"
          : [w.bezeichnung, w.etage && w.etage !== w.bezeichnung ? `(${w.etage})` : null].filter(Boolean).join(" ") || null,
        belege: w.belege.flatMap((x) => nimm(x.beleg_id)),
      }))
      .filter((w) => w.belege.length > 0);
    return {
      gruppe: {
        schluessel: `haus-${i}`,
        titel: [anschrift, ort].filter(Boolean).join(", ") || "Anschrift nicht gelesen",
        /* "Alles übernommen." stand bis zum 2026-10-02 unter einem Haus,
           dessen Vertraege alle uebernommen sind. Die Karten darunter sagen es
           mit ihrer Marke "übernommen" schon. Rueckmeldung des
           Projektinhabers: kann raus. */
        unterzeile: h.objekt_id === null ? "Noch nicht als Objekt angelegt." : null,
        ohneZuordnung: false,
        wohnungen,
      } satisfies Ordnungsgruppe,
      erledigt: h.alle_erledigt,
    };
  }).filter((h) => h.gruppe.wohnungen.length > 0);

  const ohne: Ordnungsgruppe = {
    schluessel: "ohne", titel: "Ohne Zuordnung", unterzeile: null, ohneZuordnung: true,
    wohnungen: [{ schluessel: "ohne", titel: null, belege: ordnung.ohne_zuordnung.flatMap((o) => nimm(o.beleg_id)) }],
  };
  const rest: Ordnungsgruppe = {
    schluessel: "rest", titel: "Weitere Dokumente", unterzeile: null, ohneZuordnung: false,
    wohnungen: [{ schluessel: "rest", titel: null, belege: belege.filter((b) => !genannt.has(b.id)) }],
  };

  return [
    ...haeuser.filter((h) => !h.erledigt).map((h) => h.gruppe),
    ...(ohne.wohnungen[0].belege.length > 0 ? [ohne] : []),
    ...(rest.wohnungen[0].belege.length > 0 ? [rest] : []),
    ...haeuser.filter((h) => h.erledigt).map((h) => h.gruppe),
  ];
}
