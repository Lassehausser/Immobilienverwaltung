"use client";

import { Abschnitt } from "./schale";
import { Klarzeile, Grundsatz } from "./klarzeile";
import { Pruefpille } from "./status";
import { kostenart, NICHT_ANGEBOTEN } from "@/lib/katalog";
import type { Vertragsvorschlag } from "@/app/anbindung";
import {
  UMLAGE_ARTEN,
  UMLAGE_ART,
  UMLAGE_FELD,
  UMLAGE_FELD_INFO,
  UMLAGE_VEREINBART,
  UMLAGE_NICHT_ZUGEORDNET,
  UMLAGE_NICHT_ZUGEORDNET_SATZ,
} from "@/app/texte/umlagevereinbarung";

/* ===========================================================================
   Was der Mietvertrag zur Umlage vereinbart, auf dem Pruefbildschirm des
   Vertrags (#1394, Punkt 4; ADR 0433). Nach Regel 9 (ADR 0306): die Art und
   die erkannten Kostenarten stehen als Zeile mit Haken, einzeln bestaetigt
   wird nichts. Nur ein Eintrag, der zu keiner Kostenart passt, traegt
   „prüfen“.

   Ohne Stift: vor der Uebernahme gibt es noch kein Mietverhaeltnis. Die Art
   aendert der Vermieter danach am Feld „Umlage laut Vertrag“ in der
   Erfassung (components/umlage-vereinbarung-feld.tsx).

   Nichts gelesen (`art` null) oder eine Garage (`umlage` null): kein
   Abschnitt, wie bei „Mitvermietet“. Die Abrechnung fragt dann nach
   (`umlagevereinbarung_unbekannt`).
   =========================================================================== */

/** Die Namen der vereinbarten Kostenarten, ohne die, die nicht mehr zur Wahl
 *  stehen (eine „Versicherung“ nennt alle Versicherungsarten), und jeden nur
 *  einmal. */
export function vereinbarteNamen(kostenarten: readonly { code: string }[]): string[] {
  const namen: string[] = [];
  for (const k of kostenarten) {
    if (NICHT_ANGEBOTEN.has(k.code)) continue;
    const name = kostenart(k.code)?.bezeichnung;
    if (name && !namen.includes(name)) namen.push(name);
  }
  return namen;
}

export function UmlageLautVertrag({ umlage, className = "" }: { umlage: Vertragsvorschlag["umlage"]; className?: string }) {
  if (!umlage || umlage.art === null) return null;
  const artText = UMLAGE_ARTEN.find((a) => a.wert === umlage.art)?.text ?? null;
  const einzeln = umlage.art === "einzeln";
  const namen = einzeln ? vereinbarteNamen(umlage.kostenarten) : [];
  const ohne = einzeln ? umlage.ohneKostenart : [];
  return (
    <Abschnitt titel={UMLAGE_FELD} info={UMLAGE_FELD_INFO} className={className}>
      <ul className="border-t border-beige-32">
        <li className="py-a3 border-b border-beige-32">
          <Klarzeile beschriftung={UMLAGE_ART} wert={artText} bestaetigt={false} />
        </li>
        {namen.length > 0 ? (
          <li className="py-a3 border-b border-beige-32">
            <Klarzeile beschriftung={UMLAGE_VEREINBART} wert={namen.join(" · ")} bestaetigt={false} />
          </li>
        ) : null}
        {ohne.map((eintrag, i) => (
          <li key={`ohne-${i}`} className="py-a3 border-b border-beige-32">
            <p className="mb-a2 flex items-center gap-a2 text-klein font-medium text-text">
              {UMLAGE_NICHT_ZUGEORDNET}
              <Pruefpille />
            </p>
            <p className="text-fliess text-text break-words hyphens-auto">{`„${eintrag}“`}</p>
            <Grundsatz text={UMLAGE_NICHT_ZUGEORDNET_SATZ} ganz />
          </li>
        ))}
      </ul>
    </Abschnitt>
  );
}
