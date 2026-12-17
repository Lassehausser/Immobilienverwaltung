import type { Einheit, Objekt } from "@/app/anbindung";
import { HEIZUNGSARTEN, ausObjekt } from "./objektformular";
import { Uebersichtszeile, Stiftknopf } from "./uebersicht";
import { abrechnungsjahrHerkunft, abrechnungsjahrWiderspruch } from "@/app/texte/abrechnungsjahr";
import { flaechenherkunftText } from "@/app/texte/wohnflaeche";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Objekt und Einheiten als Übersicht. → ADR 0220

   Die Objektseite der Anwendung zeigt den Bestand, sie erfasst ihn nicht
   mehr. Je Block - das Objekt, jede Einheit - die Angaben als Zeilen und ein
   Stift, der genau diesen Block zum Formular macht. Das Formular selbst
   bleibt `ObjektFormular`; diese Datei zeigt nur.

   Rechnet nichts: die Werte stehen, wie der Server sie liefert, nur deutsch
   geschrieben.
   =========================================================================== */

const komma = (n: number, stellen = 2) => n.toFixed(stellen).replace(".", ",");
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const NUTZUNG: Record<Einheit["nutzungsart"], string> = { wohnen: "Wohnen", gewerbe: "Gewerbe", gemischt: "Gemischt", garage: "Garage" };

/* Nur die Zeilen. Ueberschrift und Stift stehen seit dem 2026-09-30 ueber
   der Karte (Objektseite), wie bei jedem anderen Abschnitt dort. */
export function ObjektBlock({ objekt: o }: { objekt: Objekt }) {
  const eigenerName = ausObjekt(o).objekt.bezeichnung;
  const anschrift = [[o.strasse, o.hausnummer].filter((t) => t.trim()).join(" "), [o.plz, o.ort].filter((t) => t.trim()).join(" ")]
    .filter(Boolean).join(", ");
  const heizung = HEIZUNGSARTEN.find((h) => h.wert === (o.heizungsart ?? ""))?.text;
  /* Warmwasser und Verteilung gibt es nur bei einer gemeinsamen Heizung -
     dieselbe Bedingung wie im Formular (`mitHeizung`). */
  const zentral = o.heizungsart !== null && o.heizungsart !== "keine" && o.heizungsart !== "dezentral_etagenheizung";
  const beginnt = o.wirtschaftsjahr_beginn_tag === 1 && o.wirtschaftsjahr_beginn_monat === 1
    ? "1. Januar (Kalenderjahr)"
    : `${o.wirtschaftsjahr_beginn_tag}. ${MONATE[o.wirtschaftsjahr_beginn_monat - 1] ?? ""}`;

  return (
    <>
      <dl>
        <Uebersichtszeile bezeichnung="Anschrift" wert={anschrift} fehlt={anschrift ? null : "fehlt"} />
        {eigenerName ? <Uebersichtszeile bezeichnung="Eigener Name" wert={eigenerName} /> : null}
        <Uebersichtszeile bezeichnung="Baujahr" wert={o.baujahr != null ? String(o.baujahr) : "—"} />
        <Uebersichtszeile bezeichnung="Wohngebäude" wert={o.ist_wohngebaeude ? "ja" : "nein"} />
        <Uebersichtszeile bezeichnung="Heizung" wert={heizung} fehlt={o.heizungsart ? null : "noch nicht angegeben"} />
        {zentral ? (
          <>
            <Uebersichtszeile
              bezeichnung="Heizkosten"
              wert={`${Math.round(o.verbrauchsanteil_heizung * 100)} % nach Verbrauch`}
            />
            <Uebersichtszeile
              bezeichnung="Warmwasser"
              wert={o.warmwasser_verbunden ? `aus derselben Anlage, ${Math.round(o.verbrauchsanteil_warmwasser * 100)} % nach Verbrauch` : "getrennt"}
            />
          </>
        ) : null}
        <Uebersichtszeile
          bezeichnung="Abrechnungsjahr beginnt am"
          wert={[beginnt, abrechnungsjahrHerkunft(o)].filter(Boolean).join(", ")}
          fehlt={abrechnungsjahrWiderspruch(o)}
        />
        <Uebersichtszeile
          bezeichnung="Abrechnungsprinzip"
          /* Null heisst „noch offen“ (ADR 0353); bis zum 2026-10-13 stand
             dort dann „wann die Leistung erbracht wurde“. */
          wert={o.abrechnungsprinzip === "abfluss" ? "wann bezahlt wurde" : o.abrechnungsprinzip === "leistung" ? "wann die Leistung erbracht wurde" : "noch offen"}
        />
        <Uebersichtszeile
          bezeichnung="Eigentümergemeinschaft"
          /* Null heisst „noch offen“ (ADR 0337, Issue #914); bis zum
             2026-10-12 stand dort „nein“. */
          wert={o.ist_weg ? `ja${o.miteigentumsanteile_gesamt != null ? `, ${String(o.miteigentumsanteile_gesamt).replace(".", ",")} Anteile insgesamt` : ""}` : o.ist_weg === false ? "nein" : "noch offen"}
        />
      </dl>
    </>
  );
}

export function EinheitBlock({
  einheit: e,
  nummer,
  istWeg,
  bearbeiten,
}: {
  einheit: Einheit;
  nummer: number;
  istWeg: boolean;
  bearbeiten: () => void;
}) {
  const name = einheitName(e.bezeichnung, nummer);
  return (
    <div className="mb-a4 last:mb-0 border border-beige-32 rounded-[var(--radius-behaelter)] p-a4">
      <div className="flex items-center justify-between gap-a3">
        <span className="font-medium truncate">{name}</span>
        <Stiftknopf was={name} onClick={bearbeiten} />
      </div>
      <dl className="mt-a2">
        <Uebersichtszeile
          bezeichnung="Wohnfläche"
          /* Mit der Herkunft, wenn sie aus einer eigenen Abrechnung stammt
             (ADR 0356, Punkt 2), wie beim Abrechnungsjahr. */
          wert={e.wohnflaeche_m2 != null ? [`${komma(e.wohnflaeche_m2)} m²`, flaechenherkunftText(e)].filter(Boolean).join(", ") : ""}
          fehlt={e.wohnflaeche_m2 == null ? "fehlt" : null}
        />
        {e.zimmer != null ? <Uebersichtszeile bezeichnung="Zimmer" wert={String(e.zimmer).replace(".", ",")} /> : null}
        <Uebersichtszeile bezeichnung="Nutzung" wert={NUTZUNG[e.nutzungsart]} />
        {istWeg ? (
          <Uebersichtszeile
            bezeichnung="Miteigentumsanteil"
            wert={e.miteigentumsanteil != null ? String(e.miteigentumsanteil).replace(".", ",") : ""}
            fehlt={e.miteigentumsanteil == null ? "fehlt" : null}
          />
        ) : null}
        <Uebersichtszeile bezeichnung="Status" wert={e.wird_vermietet ? "vermietet" : "nicht vermietet"} />
        {e.hat_feuerstaette ? <Uebersichtszeile bezeichnung="Feuerstätte" wert="Kamin oder Ofen vorhanden" /> : null}
      </dl>
    </div>
  );
}
