"use client";

import { useEffect, useState } from "react";
import { Bereichsseite } from "@/components/einstellungen";
import { Karte } from "@/components/schale";
import { Uebersichtszeile } from "@/components/uebersicht";
import { api, type Objekt } from "@/app/anbindung";

/* ===========================================================================
   Einstellungen > Abrechnung (ADR 0134): zwei Werte nur lesend, mit ihrer
   Herkunft. Der Beginn des Abrechnungszeitraums gehoert an das Objekt
   (wirtschaftsjahr_beginn_*), nicht in globale Einstellungen; die Frist fuer
   den Versand ist im Schema eine generierte Spalte mit fest zwoelf Monaten
   und nicht einstellbar. Die Erklaerungen stehen hinter dem Info-Knopf.

   Zeilen und keine gesperrten Felder, seit dem 2026-09-29: ein graues Feld
   sieht aus wie etwas zum Ausfuellen und verweigert es dann. Der Beginn steht
   je Objekt, weil er je Objekt gilt. → ADR 0221
   =========================================================================== */
export default function AbrechnungSeite() {
  const [objekte, setObjekte] = useState<Objekt[]>([]);

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((o) => {
        if (aktiv) setObjekte(o);
      })
      /* Ohne Objekte steht der Beginn auf einem Strich; das ist die Auskunft. */
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, []);

  const beginn = (o: Objekt) =>
    `${String(o.wirtschaftsjahr_beginn_tag).padStart(2, "0")}.${String(o.wirtschaftsjahr_beginn_monat).padStart(2, "0")}.`;

  return (
    <Bereichsseite titel="Abrechnung">
      <Karte>
        <dl>
          {objekte.length === 0 ? (
            <Uebersichtszeile
              bezeichnung="Abrechnungszeitraum Beginn"
              wert="—"
              info="Der Beginn gehört zum Objekt und wird beim Anlegen festgelegt."
            />
          ) : (
            objekte.map((o) => (
              <Uebersichtszeile
                key={o.id}
                bezeichnung={objekte.length === 1 ? "Abrechnungszeitraum Beginn" : `Abrechnungszeitraum Beginn, ${o.bezeichnung}`}
                wert={beginn(o)}
                info="Der Beginn gehört zum Objekt und wird dort geändert."
              />
            ))
          )}
          <Uebersichtszeile
            bezeichnung="Frist für den Versand"
            wert="12 Monate"
            info="Gesetzliche Frist: zwölf Monate nach Ende des Abrechnungszeitraums. Nicht einstellbar."
          />
        </dl>
      </Karte>
    </Bereichsseite>
  );
}
