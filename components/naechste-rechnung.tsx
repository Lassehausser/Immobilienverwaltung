"use client";

import { useEffect, useState } from "react";
import { api, type Beleg } from "@/app/anbindung";
import { Verweisknopf } from "./knopf";
import { naechsteOffene } from "./rechnungsreihe";

/* ===========================================================================
   Nach dem Speichern auf der Einzelseite: weiter zur naechsten offenen
   Rechnung (#1036, Notiz 16, Ablauf C4; Lasse: „Ja“, aendert ADR 0292
   Punkt 5). Bis zum 2026-10-13 fuehrte von hier nur „Zu den Rechnungen“
   zurueck in die Liste. Welche die naechste ist, sagt dieselbe Reihe wie in
   der Sammelpruefung (components/rechnungsreihe.ts). Ist keine mehr offen,
   steht nur „Zu den Rechnungen“ da.
   =========================================================================== */

export function NaechsteOffeneRechnung({ gespeichert }: { gespeichert: Pick<Beleg, "id" | "objekt_id" | "objekt_fall" | "vorschlag_objekt"> }) {
  const [naechste, setNaechste] = useState<Beleg | null | undefined>(undefined);
  useEffect(() => {
    let aktiv = true;
    api().belegeAuflisten()
      .then((bs) => { if (aktiv) setNaechste(naechsteOffene(bs, gespeichert)); })
      .catch(() => { if (aktiv) setNaechste(null); });
    return () => { aktiv = false; };
  }, [gespeichert]);

  return (
    <span className="flex flex-wrap items-center gap-a2">
      {naechste ? (
        <Verweisknopf href={`/belege/${encodeURIComponent(naechste.id)}`} art="primaer" groesse="klein">
          Nächste offene Rechnung
        </Verweisknopf>
      ) : null}
      <Verweisknopf href="/dokumente?art=rechnung" art={naechste ? "sekundaer" : "primaer"} groesse="klein">Zu den Rechnungen</Verweisknopf>
    </span>
  );
}
