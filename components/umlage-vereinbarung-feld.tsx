"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import type { Umlagestand } from "@/lib/vertrag";
import { Liste } from "./feld";
import { UMLAGE_ARTEN, UMLAGE_FELD, UMLAGE_FELD_INFO } from "@/app/texte/umlagevereinbarung";

/* ===========================================================================
   Was der Mietvertrag zur Umlage vereinbart, am Mietverhaeltnis (ADR 0433,
   #1394, Punkt 3). Die Uebernahme eines Mietvertrags setzt die Art aus der
   Lesung; hier sieht und aendert der Vermieter sie. „Keine“ setzt nur er.

   Gespeichert wird gleich bei der Wahl, nicht mit dem Formular: die Art hat
   eine eigene Route (`umlagevereinbarungSetzen`), und das Speichern des
   Mietverhaeltnisses kennt sie nicht. Aendert sich die Art, entfallen die
   Antworten auf „Umlegen“ und „Nicht umlegen“ (Server).
   =========================================================================== */

type Art = Umlagestand["umlagevereinbarung"];
const wertVon = (a: Art) => a ?? "";
const artVon = (w: string): Art => (w === "pauschal" || w === "einzeln" || w === "keine" ? w : null);

export function UmlageVereinbarungFeld({ mietverhaeltnisId }: { mietverhaeltnisId: string }) {
  const [art, setArt] = useState<Art | undefined>(undefined);
  const [laeuft, setLaeuft] = useState(false);
  const [gespeichert, setGespeichert] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    api().umlagevereinbarungLesen(mietverhaeltnisId)
      .then((s) => { if (aktiv) setArt(s.umlagevereinbarung); })
      .catch(() => { if (aktiv) setArt(undefined); });
    return () => { aktiv = false; };
  }, [mietverhaeltnisId]);

  async function waehle(w: string) {
    const neu = artVon(w);
    setLaeuft(true);
    setFehler(null);
    setGespeichert(false);
    try {
      const s = await api().umlagevereinbarungSetzen(mietverhaeltnisId, neu);
      setArt(s.umlagevereinbarung);
      setGespeichert(true);
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Umlage laut Vertrag ließ sich nicht speichern.");
    } finally {
      setLaeuft(false);
    }
  }

  /* Ohne Lesestand (Fehler, aelterer Server) kein Feld: lieber nichts als
     ein falsches „Nicht bekannt“. */
  if (art === undefined) return null;
  return (
    <Liste
      beschriftung={UMLAGE_FELD}
      info={UMLAGE_FELD_INFO}
      moeglichkeiten={UMLAGE_ARTEN.map((a) => ({ wert: wertVon(a.wert), text: a.text }))}
      value={wertVon(art)}
      disabled={laeuft}
      fehler={fehler ?? undefined}
      hilfe={gespeichert ? "Gespeichert." : undefined}
      onChange={(e) => waehle(e.target.value)}
    />
  );
}
