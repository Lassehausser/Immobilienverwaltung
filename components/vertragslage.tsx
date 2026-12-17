"use client";

import { useState } from "react";
import { ApiFehler } from "@/app/anbindung";
import { Hinweis } from "@/components/schale";
import { Knopf, Textverweis } from "@/components/knopf";
import { IconHaken } from "@/components/icons";
import type { Vertragsausgang, Vertragslage } from "@/lib/vertrag";

/* ===========================================================================
   Umlegbar laut Mietvertrag, an einer Position der Rechnung (ADR 0482,
   #1604). Satz, Vorschlag und beide Ausgaenge der Frage kommen vom Server;
   hier wird nichts bestimmt.

   - Gibt der Vertrag die Antwort, steht sie als Zeile mit Haken da, mit dem
     Wortlaut vom Blatt und dem Weg zum Mietvertrag (Regel 9). Die Position
     traegt sie schon.
   - Ist ein Vertrag unbekannt, steht die eine Frage mit „Umlegen“ und „Nicht
     umlegen“, wie am Hindernis der Abrechnung (#1597). Die Antwort geht seit
     #1645 in einem Aufruf an die Rechnung (`vertragsfrageBeantworten`,
     ADR 0495, Punkt 4); der Server rechnet nach, schreibt je Mietverhaeltnis
     und nennt den Ausgang, den die Position danach traegt. Den Aufruf stellt
     die Maske (`antworte`), weil nur sie Position und Objekt kennt.
   =========================================================================== */

export function Vertragslagehinweis({
  lage,
  antworte,
  onAusgang,
  className = "",
}: {
  lage: Vertragslage;
  antworte: (umlegen: boolean) => Promise<Vertragsausgang>;
  onAusgang: (ausgang: Vertragsausgang) => void;
  className?: string;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function antworten(umlegen: boolean) {
    if (!lage.frage) return;
    setLaeuft(true);
    setFehler(null);
    try {
      onAusgang(await antworte(umlegen));
    } catch (z: unknown) {
      setFehler(z instanceof ApiFehler ? z.message : "Die Antwort zum Mietvertrag ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  }

  if (lage.frage) {
    return (
      <Hinweis art="pruefen" titel="Mietvertrag" className={className}>
        <p>{lage.satz}</p>
        <div className="mt-a2 flex flex-wrap gap-a2">
          <Knopf art="sekundaer" groesse="klein" disabled={laeuft} onClick={() => antworten(false)}>
            Nicht umlegen
          </Knopf>
          <Knopf art="sekundaer" groesse="klein" disabled={laeuft} onClick={() => antworten(true)}>
            Umlegen
          </Knopf>
        </div>
        {fehler ? <p className="mt-a2 text-klein text-red">{fehler}</p> : null}
      </Hinweis>
    );
  }

  const mitVertrag = lage.mietvertraege.filter((m) => m.beleg_id !== null && (m.wortlaut !== null || m.stand === "nicht_vereinbart"));
  return (
    <div className={`flex items-start gap-a2 text-klein text-text/70 ${className}`}>
      <IconHaken groesse={16} className="mt-[1px] shrink-0" />
      <div className="flex min-w-0 flex-col gap-a1">
        <p>{lage.satz}</p>
        {mitVertrag.length > 0 ? (
          <ul className="flex flex-col gap-a1">
            {mitVertrag.map((m) => (
              <li key={m.mietverhaeltnis_id} className="flex flex-wrap items-baseline gap-x-a2">
                <span>{m.einheit}{m.wortlaut ? `: „${m.wortlaut}“` : ""}</span>
                <Textverweis href={`/dokumente/${encodeURIComponent(m.beleg_id!)}`}>Zum Mietvertrag</Textverweis>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
