"use client";

import { useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { Knopf, Textverweis } from "./knopf";

/* ===========================================================================
   Ob das Haus in einer Eigentuemergemeinschaft liegt, gefragt in der
   Abrechnung (ADR 0337, Punkt 4, Issue #914).

   Seit #984 ist ein Haus aus einem Vertrag „noch offen“, und die Abrechnung
   meldet es mit dem Hinweis `eigentuemergemeinschaft_offen`. Er haelt nichts
   an (ADR 0307, Stufe 3); hier steht die Antwort mit einem Klick. Liegt eine
   Hausgeldabrechnung des Hauses vor, ist sie der Vorschlag „ja“ und steht
   als Verweis daneben. Eingetragen wird erst mit dem Klick, nie von selbst.
   =========================================================================== */

/* Der Verweis auf die Hausgeldabrechnung, die der Vorschlag „ja“ ist. Einer
   fuer die Abrechnung und das Objektformular (Nico, Nachpruefung zu #914):
   derselbe Wortlaut, derselbe Weg. Nur ansehen (ADR 0373, Punkt 3); aus der
   Einrichtung in einem neuen Tab (`Textverweis`). */
export function HausgeldVerweis({ belegId }: { belegId: string }) {
  return <Textverweis href={`/dokumente/${encodeURIComponent(belegId)}`} className="text-klein">Hausgeldabrechnung ansehen</Textverweis>;
}

export function Eigentuemergemeinschaftsfrage({
  objektId,
  belegId,
  onErledigt,
  pille = false,
}: {
  objektId: string;
  /* Die Hausgeldabrechnung als Vorschlag „ja“, sonst null. */
  belegId: string | null;
  onErledigt: () => void | Promise<void>;
  /* In einer Benachrichtigung (ADR 0436): „Ja“ als Pille wie das Zeichen. */
  pille?: boolean;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function antworten(istWeg: boolean) {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().eigentuemergemeinschaftSetzen(objektId, { ist_weg: istWeg });
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className={pille ? "" : "mt-a1"}>
      <div className="flex flex-wrap items-center gap-a2">
        <Knopf art={pille ? "primaer" : "sekundaer"} groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void antworten(true)}>
          Ja
        </Knopf>
        <Knopf art="still" groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void antworten(false)}>
          Nein
        </Knopf>
        {belegId ? <HausgeldVerweis belegId={belegId} /> : null}
      </div>
      {fehler ? <p role="alert" className="mt-a1 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
