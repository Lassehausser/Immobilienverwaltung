"use client";

import type { Garageneingabe, Garagenvorschlag, Objekt } from "@/app/anbindung";
import { betrag, centAus } from "@/app/anbindung/format";
import { useState } from "react";
import { Feld, Kontrollkaestchen, Liste } from "./feld";
import { Textknopf } from "./knopf";
import { Hinweis } from "./schale";

/* ===========================================================================
   Ein Vertrag ueber eine Garage (ADR 0346, Issues #981 und #937).

   Seit #999 und #1002 kennt der Server die Nutzung `garage`: sie zaehlt bei
   keiner Verteilung, und am Mietverhaeltnis steht, zu welcher Wohnung
   desselben Mieters sie gehoert. Der Vorschlag schlaegt die Verbindung vor;
   hier waehlt der Vermieter sie, oder „keine“ fuer eine Garage an jemanden
   ohne Wohnung im Haus. Dazu die Betriebskostenpauschale, aus dem Betrag,
   den der Vertrag als Betriebskosten nennt. Angelegt wird ohne
   Vorauszahlung.

   PLATZHALTER fuer die Saetze: Wortlaut offen, Meldungsdurchsicht.
   =========================================================================== */

export const KEINE_WOHNUNG = "__keine__";

export type Garagenform = { verbunden: string; mitPauschale: boolean; pauschale: string };

/* Die Anfangswerte aus dem Vorschlag: genau eine passende Wohnung ist
   vorgewaehlt, „keine“ ebenso; bei mehreren oder wartend ist nichts
   gewaehlt. */
export function garagenformAus(v: Garagenvorschlag | null | undefined): Garagenform {
  const vb = v?.verbindung;
  const verbunden = vb?.art === "verbunden" ? vb.mietverhaeltnis_id : vb?.art === "keine" ? KEINE_WOHNUNG : "";
  const cent = v?.betriebskostenpauschale_cent ?? null;
  return { verbunden, mitPauschale: cent !== null && cent > 0, pauschale: cent !== null && cent > 0 ? betrag(cent) : "" };
}

/* Was die Uebernahme schickt. Ohne Wahl fehlt `verbunden_mit`: dann gilt am
   Server der Vorschlag, bei mehreren kommt ein Mangel. Ohne Haken ist die
   Pauschale 0, also in der Miete enthalten. */
export function garageneingabe(f: Garagenform): Garageneingabe {
  return {
    ...(f.verbunden === "" ? {} : { verbunden_mit: f.verbunden === KEINE_WOHNUNG ? null : f.verbunden }),
    betriebskostenpauschale_cent: f.mitPauschale ? centAus(f.pauschale) : 0,
  };
}

/* Die erkannte Verbindung als Satz: „Zu EG links, Beate Frey“ (#1322,
   Nico am 2026-10-28). Null, wenn das Mietverhaeltnis nicht im Bestand ist. */
export function verbindungssatz(objekte: readonly Objekt[], id: string): string | null {
  for (const o of objekte) {
    for (const e of o.einheiten) {
      const mv = e.mietverhaeltnisse.find((m) => m.id === id);
      if (mv) {
        const mieter = `${mv.hauptmieter?.vorname ?? ""} ${mv.hauptmieter?.nachname ?? ""}`.trim();
        return `Zu ${[e.bezeichnung, mieter].filter(Boolean).join(", ")}`;
      }
    }
  }
  return null;
}

/* Wie ein Mietverhaeltnis in der Wahl heisst: Mieter, Einheit. */
function mvName(objekte: readonly Objekt[], id: string): string {
  for (const o of objekte) {
    for (const e of o.einheiten) {
      const mv = e.mietverhaeltnisse.find((m) => m.id === id);
      if (mv) {
        const mieter = `${mv.hauptmieter?.vorname ?? ""} ${mv.hauptmieter?.nachname ?? ""}`.trim();
        return [mieter, e.bezeichnung].filter(Boolean).join(", ") || "Ein Mietverhältnis";
      }
    }
  }
  return "Ein Mietverhältnis";
}

export function GarageAngaben({
  vorschlag,
  objekte,
  form,
  onAendern,
}: {
  vorschlag: Garagenvorschlag | null;
  objekte: readonly Objekt[];
  form: Garagenform;
  onAendern: (f: Garagenform) => void;
}) {
  const vb = vorschlag?.verbindung;
  const kandidaten = vb?.art === "verbunden" ? [vb.mietverhaeltnis_id] : vb?.art === "mehrere" ? vb.kandidaten.map((k) => k.mietverhaeltnis_id) : [];
  /* Erkannt und noch so gewaehlt: ein Satz mit „Ändern“ statt der Liste
     (#1322). Die Liste kommt nach „Ändern“, oder bei mehreren und keiner. */
  const [aendern, setAendern] = useState(false);
  const satz = vb?.art === "verbunden" && form.verbunden === vb.mietverhaeltnis_id ? verbindungssatz(objekte, vb.mietverhaeltnis_id) : null;
  return (
    <div className="mt-a4 grid gap-a3">
      {vb?.art === "wartet" ? (
        /* Der Server weist die Uebernahme ab, bis der Vertrag der Wohnung
           uebernommen ist (ADR 0346). */
        <Hinweis art="pruefen" titel="Zuerst der Vertrag der Einheit">
          Derselbe Mieter hat einen Vertrag über eine Einheit, der noch nicht übernommen ist. Übernehmen Sie ihn zuerst; dann gehört die Garage zu dieser Einheit.
        </Hinweis>
      ) : null}
      {satz && !aendern ? (
        <p className="text-fliess">
          {satz} · <Textknopf className="text-klein" onClick={() => setAendern(true)}>Ändern</Textknopf>
        </p>
      ) : (
      <Liste
        beschriftung="Gehört die Garage zu einer Einheit desselben Mieters?"
        moeglichkeiten={[
          ...(form.verbunden === "" ? [{ wert: "", text: "Antwort wählen" }] : []),
          ...kandidaten.map((id) => ({ wert: id, text: `Ja, zu ${mvName(objekte, id)}` })),
          { wert: KEINE_WOHNUNG, text: "Nein, der Mieter mietet hier sonst nichts" },
        ]}
        value={form.verbunden}
        onChange={(e) => onAendern({ ...form, verbunden: e.target.value })}
      />
      )}
      <Kontrollkaestchen
        beschriftung="Betriebskosten als Pauschale"
        checked={form.mitPauschale}
        onChange={(e) => onAendern({ ...form, mitPauschale: e.target.checked })}
      />
      {form.mitPauschale ? (
        <div className="tablet:w-1/2">
          <Feld
            beschriftung="Pauschale je Monat"
            inputMode="decimal"
            einheit="€"
            value={form.pauschale}
            gueltig={form.pauschale.trim() === "" || centAus(form.pauschale) !== null}
            onChange={(e) => onAendern({ ...form, pauschale: e.target.value })}
          />
        </div>
      ) : (
        <p className="text-klein text-text/60">Ohne Haken sind die Betriebskosten in der Miete enthalten.</p>
      )}
    </div>
  );
}
