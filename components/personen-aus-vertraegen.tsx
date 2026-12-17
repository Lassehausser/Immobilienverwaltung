"use client";

import type { Abrechnungsvorschlag } from "@/app/anbindung";
import { Textknopf, Textverweis } from "./knopf";

/* ===========================================================================
   Personen im Objekt aus den Mietvertraegen, wenn die alte Abrechnung keine
   nennt. ADR 0305, Issue #731.

   Der Server zaehlt je Tag und schlaegt nur eine Summe vor, die das ganze
   Abrechnungsjahr gilt (`fest`). Wechselt sie oder fehlt eine Stufe, gibt es
   keinen Vorschlag, nur einen Satz. Noch nicht bestaetigte Vertraege zaehlen
   nicht; sie stehen mit ihrer Anschrift da, damit der Vermieter erkennt,
   welcher gemeint ist. Die Seite addiert nichts - Zahl und Art kommen vom
   Server, hier wird nur geschrieben, was dort steht.
   =========================================================================== */

type Personen = NonNullable<Abrechnungsvorschlag["personen_aus_vertraegen"]>;

/* Personen aus Hundertsteln, nur Schreibweise. */
function personen(hundertstel: number): string {
  const zahl = (hundertstel / 100).toLocaleString("de-DE", { maximumFractionDigits: 2 });
  return hundertstel === 100 ? "1 Person" : `${zahl} Personen`;
}

function anschrift(a: Personen["ungepruefte"][number]["anschrift"]): string {
  const strasse = [a.strasse, a.hausnummer].filter(Boolean).join(" ");
  const ort = [a.plz, a.ort].filter(Boolean).join(" ");
  return [strasse, ort].filter(Boolean).join(", ") || "ohne lesbare Anschrift";
}

/* Der Satz zum Stand. Exportiert fuer den Test. */
export function personenSatz(p: Personen): string {
  const erfasste = p.nur_erfasste ? " Gezählt sind nur die erfassten Einheiten." : "";
  switch (p.art) {
    case "fest":
      return `Ihre bestätigten Mietverträge nennen zusammen ${personen(p.hundertstel ?? 0)}, im ganzen Abrechnungszeitraum.${erfasste}`;
    case "wechselnd":
      return "Ihre Mietverträge nennen im Abrechnungszeitraum wechselnde Personenzahlen. Tragen Sie die Zahl aus der Abrechnung ein.";
    case "luecke":
      return "Bei einem Mietvertrag fehlt für einen Teil des Abrechnungszeitraums die Personenzahl. Tragen Sie die Zahl aus der Abrechnung ein.";
    case "keine":
      return "Personen nennen nur Mietverträge, die Sie noch nicht bestätigt haben. Sie werden nicht gezählt.";
  }
}

export function PersonenAusVertraegen({
  p,
  eingetragen = false,
  onUebernehmen,
}: {
  p: Personen;
  /* Die Summe steht schon im Feld: dann kein Knopf mehr. */
  eingetragen?: boolean;
  /* Traegt die Summe ins Feld ein; gespeichert wird mit der Abrechnung. */
  onUebernehmen: (hundertstel: number) => void;
}) {
  return (
    <div className="mt-a2 text-klein text-text/70">
      <p>{personenSatz(p)}</p>
      {p.art === "fest" && p.hundertstel !== null && !eingetragen ? (
        <Textknopf onClick={() => onUebernehmen(p.hundertstel!)} className="text-klein">
          {personen(p.hundertstel)} übernehmen
        </Textknopf>
      ) : null}
      {p.ungepruefte.length > 0 ? (
        <ul className="mt-a1">
          {p.ungepruefte.map((u) => (
            <li key={u.mietverhaeltnis_id}>
              Nicht gezählt, noch nicht bestätigt:{" "}
              <Textverweis href={`/dokumente/${encodeURIComponent(u.beleg_id)}`} className="text-klein">
                Mietvertrag {anschrift(u.anschrift)}
              </Textverweis>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
