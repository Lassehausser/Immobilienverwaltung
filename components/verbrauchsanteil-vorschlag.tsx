"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler, type Objekt, type Verbrauchsanteilvorschlaege, type Verbrauchsart } from "@/app/anbindung";
import { Hinweis } from "./schale";
import { Knopf, Textverweis } from "./knopf";

/* ===========================================================================
   Der Verbrauchsanteil aus den Abrechnungen (ADR 0241, Issue #354).

   Steht auf einer Messdienstabrechnung oder einer uebernommenen eigenen
   Abrechnung ein anderer Anteil nach Verbrauch als am Objekt, nennt der
   Server das als offenen Punkt, mit fertigem Satz. Hier steht er am Objekt,
   mit dem Dokument daneben und "Übernehmen".

   Uebernommen wird das Dokument, nicht eine Zahl: die setzt der Server aus
   dem, was er selbst gelesen hat (ADR 0241, Punkt 5). Danach laedt die Seite
   das Objekt neu - ein altes Formular wuerde den Wert beim Speichern sonst
   wieder zuruecksetzen. Aendern von Hand bleibt im Objektformular.
   =========================================================================== */

const ART: Record<Verbrauchsart, string> = { heizung: "Heizkosten", warmwasser: "Warmwasser" };

export function VerbrauchsanteilVorschlag({ objekt, onUebernommen }: { objekt: Objekt; onUebernommen: () => void | Promise<void> }) {
  const [v, setV] = useState<Verbrauchsanteilvorschlaege | null>(null);
  const [laeuft, setLaeuft] = useState<Verbrauchsart | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    api().verbrauchsanteilVorschlag(objekt.id)
      .then((x) => { if (aktiv) setV(x); })
      /* Ohne Vorschlag gibt es nichts zu zeigen; das Objekt steht trotzdem. */
      .catch(() => { if (aktiv) setV(null); });
    return () => { aktiv = false; };
  }, [objekt]);

  async function uebernehmen(art: Verbrauchsart, belegId: string) {
    setLaeuft(art);
    setFehler(null);
    try {
      await api().verbrauchsanteilUebernehmen(objekt.id, art, belegId);
      await onUebernommen();
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Der Anteil konnte nicht übernommen werden.");
    } finally {
      setLaeuft(null);
    }
  }

  if (!v) return null;
  const offen = (["heizung", "warmwasser"] as const).filter((art) => v[art].offener_punkt);
  if (offen.length === 0) return null;

  return (
    <div className="mt-a4 flex flex-col gap-a3">
      {offen.map((art) => {
        const je = v[art];
        const quelle = je.vorschlag;
        return (
          <Hinweis key={art} art="pruefen" titel={`Verbrauchsanteil ${ART[art]}`}>
            <p>{je.offener_punkt}</p>
            {je.uneinig ? (
              <p className="mt-a1 text-klein text-text/70">Die Dokumente nennen verschiedene Anteile. Vorgeschlagen ist der aus dem jüngsten.</p>
            ) : null}
            <div className="mt-a3 flex flex-wrap items-center gap-x-a4 gap-y-a2">
              {quelle ? (
                <>
                  <Textverweis href={`/dokumente/${encodeURIComponent(quelle.beleg_id)}`} className="text-klein">
                    Dokument ansehen
                  </Textverweis>
                  <Knopf art="sekundaer" groesse="klein" disabled={laeuft !== null} onClick={() => void uebernehmen(art, quelle.beleg_id)}>
                    {laeuft === art ? "Wird übernommen …" : "Übernehmen"}
                  </Knopf>
                </>
              ) : null}
            </div>
          </Hinweis>
        );
      })}
      {fehler ? <Hinweis art="fehler" titel="Nicht übernommen">{fehler}</Hinweis> : null}
    </div>
  );
}
