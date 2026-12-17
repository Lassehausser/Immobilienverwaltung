"use client";

import { useState } from "react";
import { api, ApiFehler, type Beleg, type Objekt } from "@/app/anbindung";
import { objektWahltext } from "@/app/texte/objektwahl";
import { Liste } from "./feld";
import { Knopf } from "./knopf";

/* ===========================================================================
   Ein Objekt fuer ein Dokument ohne Objekt waehlen, auf seiner eigenen Seite
   (ADR 0504, Punkt 5; #1721, Befund B-D7). Bis dahin ging das nur in der
   Sammelpruefung (`components/objekt-fall.tsx`) und in der Dokumentliste.
   Derselbe Aufruf wie dort (`belegZuordnen`); der Server nimmt jedes noch
   nicht gepruefte Dokument (lib/server/belege.ts, `ordneBelegZu`).
   =========================================================================== */

export function ObjektWaehlen({
  beleg,
  objekte,
  onZugeordnet,
}: {
  beleg: Beleg;
  objekte: Objekt[];
  onZugeordnet: (b: Beleg) => void;
}) {
  const [wahl, setWahl] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function zuordnen() {
    setLaeuft(true);
    setFehler(null);
    try {
      /* Eine Wahl hier ist keine Vorbelegung (Messung, #872): false. */
      onZugeordnet(await api().belegZuordnen(beleg.id, wahl, false));
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Das Dokument konnte nicht zugeordnet werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end gap-a2">
        <div className="min-w-[12rem] flex-1">
          <Liste
            beschriftung="Objekt wählen"
            moeglichkeiten={[{ wert: "", text: "Objekt wählen" }, ...objekte.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))]}
            value={wahl}
            onChange={(e) => setWahl(e.target.value)}
          />
        </div>
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft || wahl === ""} onClick={() => void zuordnen()}>
          Zuordnen
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="mt-a1 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
