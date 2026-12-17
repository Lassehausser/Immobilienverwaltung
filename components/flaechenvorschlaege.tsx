"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler, type Flaechenvorschlag } from "@/app/anbindung";
import { kennungVon } from "@/app/anbindung/meldung";
import { flaechenvorschlagText } from "@/app/texte/wohnflaeche";
import { Knopf, Textverweis } from "./knopf";
import { Statusmarke } from "./status";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die Wohnflaeche aus den eigenen Abrechnungen, am Hindernis
   `keine_wohnflaeche` (ADR 0356, Punkt 2, Issue #1029).

   Je Einheit ohne Flaeche, deren eigene Abrechnung eine nennt, eine Zeile:
   Name, Flaeche und die Abrechnung, aus der sie stammt, dazu „Übernehmen“.
   Was nicht still eingetragen ist, traegt „prüfen“ (Ablauf D11). Die Zahl
   nimmt der Server selbst, die Anfrage nennt nur die Abrechnung
   (`wohnflaecheUebernehmen`). Danach laedt die Seite die Pruefung neu.

   Der Name der Einheit steht nicht am Hindernis, nur ihre Kennung; er kommt
   aus dem Objekt. Faellt das Laden aus, steht nur „Einheit“.
   =========================================================================== */

/* Die Absagen, nach denen der Vorschlag ueberholt ist: die Einheit hat
   inzwischen eine Flaeche, oder die Abrechnung bringt keine mehr mit. Dann
   wird die Pruefung neu geladen, statt einen roten Satz zu zeigen. */
const UEBERHOLT: ReadonlySet<string> = new Set(["wohnflaeche_schon_eingetragen", "wohnflaeche_vorschlag_entfallen"]);
export function standUeberholt(f: unknown): boolean {
  const k = kennungVon(f);
  return k !== null && UEBERHOLT.has(k);
}

export function Flaechenvorschlaege({
  objektId,
  vorschlaege,
  onErledigt,
}: {
  objektId: string;
  vorschlaege: Flaechenvorschlag[];
  onErledigt: () => void | Promise<void>;
}) {
  const [namen, setNamen] = useState<Map<string, string>>(new Map());
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<{ einheit: string; satz: string } | null>(null);

  useEffect(() => {
    let aktiv = true;
    api().objekteLaden()
      .then((os) => {
        const o = os.find((x) => x.id === objektId);
        if (aktiv && o) setNamen(new Map(o.einheiten.map((e, i) => [e.id, einheitName(e.bezeichnung, i + 1)])));
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, [objektId]);

  async function uebernehmen(v: Flaechenvorschlag) {
    if (!v.beleg_id) return;
    setLaeuft(v.einheit_id);
    setFehler(null);
    try {
      await api().wohnflaecheUebernehmen(v.einheit_id, v.beleg_id);
      await onErledigt();
    } catch (f: unknown) {
      /* Ist der Vorschlag ueberholt, gibt es nichts mehr zu tun: die Pruefung
         neu laden statt rot zu melden (`standUeberholt`). */
      if (standUeberholt(f)) {
        /* Scheitert auch das Neuladen, steht ein Satz da, statt dass der
           Fehler unbehandelt aus dem Klick laeuft. */
        try {
          await onErledigt();
        } catch {
          setFehler({ einheit: v.einheit_id, satz: "Die Abrechnung ließ sich nicht neu laden." });
        }
      } else setFehler({ einheit: v.einheit_id, satz: f instanceof ApiFehler ? f.message : "Die Wohnfläche konnte nicht übernommen werden." });
    } finally {
      setLaeuft(null);
    }
  }

  if (vorschlaege.length === 0) return null;
  return (
    <ul className="mb-a2 flex flex-col gap-a2">
      {vorschlaege.map((v) => (
        <li key={`${v.einheit_id}:${v.beleg_id ?? ""}`} className="flex flex-wrap items-center gap-x-a3 gap-y-a1">
          <span className="text-klein zahlen">{flaechenvorschlagText(namen.get(v.einheit_id) ?? "Einheit", v)}</span>
          {v.still ? null : <Statusmarke art="pruefen">prüfen</Statusmarke>}
          {v.beleg_id ? (
            <>
              <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft !== null} onClick={() => void uebernehmen(v)}>
                {laeuft === v.einheit_id ? "Wird übernommen …" : "Übernehmen"}
              </Knopf>
              <Textverweis href={`/dokumente/${encodeURIComponent(v.beleg_id)}`} className="text-klein">Abrechnung ansehen</Textverweis>
            </>
          ) : null}
          {fehler?.einheit === v.einheit_id ? <p role="alert" className="basis-full text-klein text-red">{fehler.satz}</p> : null}
        </li>
      ))}
    </ul>
  );
}
