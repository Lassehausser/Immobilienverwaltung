"use client";

import { useState } from "react";
import { api, ApiFehler, type Beleg } from "@/app/anbindung";
import type { DieselbeDatei } from "@/lib/vertrag";
import { datum } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { Knopf, Textverweis } from "./knopf";
import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";
import { NEBENEINANDER, duplikatSeite } from "./duplikat-weg";

/* ===========================================================================
   Dieselbe Datei liegt schon im Konto. Issue #436, ADR 0130: ein Hinweis,
   keine Sperre.

   Der Server erkennt es am Fingerabdruck der Datei (`beleg.datei_sha256`,
   Migration 0065) und meldet es an Beleg, Vertrags- und Abrechnungsvorschlag
   (`dieselbe_datei`). Bis hierher las es keine Seite, und im Testlauf vom
   2026-10-04 lagen fuenf Dateien doppelt im Konto, ohne dass es jemand sah.

   Zwei Gruende (Lasse, 2026-09-30):
   - `hochgeladen`: im selben Objekt, oder eines der beiden hat noch keines.
     Dann der Weg zum anderen Exemplar und "Diese Kopie entfernen" - entfernt
     wird **dieses**, an dem der Hinweis steht.
   - `uebernommen`: in einem anderen Objekt schon uebernommen. Dann nur der
     Satz, solange dieses noch zu pruefen ist; Lasses Wortlaut, mit "Objekte"
     statt "Immobilien" nach der Wortliste (ADR 0145).

   Seit ADR 0365 (#1100) traegt jedes unbestaetigte Exemplar den Hinweis,
   auch das zuerst hochgeladene. Welches es ist, sagt der Server mit
   `erstes_exemplar`; die Oberflaeche vergleicht keine Zeitpunkte. Am ersten
   Exemplar zeigt `beleg_id` auf ein spaeteres, und Satz und Verweis lauten
   anders (ADR 0367, Punkt 3).

   Der Verweis auf die Duplikat-Seite (ADR 0367, Punkt 1) steht bei beiden
   Gruenden: neben "Diese Kopie entfernen", bei `uebernommen` allein unter
   dem Satz. Sein Wort ist `NEBENEINANDER` (components/duplikat-weg.ts).
   =========================================================================== */

/* Fuer das Fuerwort im Satz: Rechnung, Vertrag, Abrechnung oder sonst. */
type Art = "rechnung" | "mietvertrag" | "eigene_abrechnung" | "dokument";

export function artVon(b: Pick<Beleg, "kostenbeleg" | "dokumentart">): Art {
  if (b.dokumentart === "mietvertrag") return "mietvertrag";
  if (b.dokumentart === "eigene_abrechnung") return "eigene_abrechnung";
  return b.kostenbeleg ? "rechnung" : "dokument";
}

const FUERWOERTER: Record<Art, { das: string; es: string; gilt: string }> = {
  rechnung: { das: "Diese Rechnung", es: "sie", gilt: "sie" },
  mietvertrag: { das: "Dieser Vertrag", es: "ihn", gilt: "er" },
  eigene_abrechnung: { das: "Diese Abrechnung", es: "sie", gilt: "sie" },
  dokument: { das: "Dieses Dokument", es: "es", gilt: "es" },
};

/* Der Satz zum Hinweis. Exportiert fuer den Test. Name und Datum sind die
   des anderen Exemplars; am ersten ist es ein spaeteres. */
export function dieselbeDateiSatz(d: DieselbeDatei, art: Art): string {
  if (d.grund === "uebernommen") {
    const w = FUERWOERTER[art];
    return `${w.das} wurde schon bei ${d.objekt_name ?? "einem anderen Objekt"} übernommen. `
      + `Übernehmen Sie ${w.es} hier nur, wenn ${w.gilt} für beide Objekte gilt.`;
  }
  const welches = d.name ?? d.original_dateiname;
  const wie = d.erstes_exemplar === true ? "noch einmal" : "schon";
  /* Ohne „Konto“: das Wort meint nach ADR 0334 das Bankkonto (#1037). */
  return `Diese Datei liegt ${wie} vor${welches ? `: ${welches}` : ""}, hochgeladen am ${datum(d.hochgeladen_am.slice(0, 10))}.`;
}

/* Der Verweis auf das andere Exemplar. "Erstes Exemplar" am spaeter
   hochgeladenen (ADR 0367, Punkt 3, Nico am 2026-10-14; nicht "Original").
   Am ersten Exemplar "Nächstes Exemplar prüfen" (Nico am 2026-10-14,
   ADR 0367, Offene Punkte, beantwortet): dort zeigt `beleg_id` auf ein
   spaeter hochgeladenes. Meist ist das noch zu pruefen, aber nicht immer:
   ist das spaetere schon bestaetigt, steht der Hinweis trotzdem am ersten,
   und der Verweis fuehrt zu einem bestaetigten. Das sieht die Oberflaeche
   nicht (Issue #1109, Punkt 1). */
export function verweisAufAnderes(d: Pick<DieselbeDatei, "erstes_exemplar">): string {
  return d.erstes_exemplar === true ? "Nächstes Exemplar prüfen" : "Erstes Exemplar öffnen";
}

export function DieselbeDateiHinweis({
  d,
  belegId,
  art,
  name = "Kopie",
  onEntfernt,
  className = "",
}: {
  d: DieselbeDatei;
  /* Das Dokument, an dem der Hinweis steht. */
  belegId: string;
  art: Art;
  /* Fuer den Hinweis „‹Name› entfernt – Zurückholen“ (ADR 0330). */
  name?: string;
  /* Nach "Diese Kopie entfernen". */
  onEntfernt: () => void | Promise<void>;
  className?: string;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  async function entfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().belegEntfernen(belegId);
      entferntMelden(belegId);
      meldeEntfernt(name, r.wiederherstellen);
      await onEntfernt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Kopie konnte nicht entfernt werden.");
      setLaeuft(false);
    }
  }
  return (
    <Hinweis art="pruefen" titel={d.grund === "hochgeladen" ? "Duplikat" : "Schon in einem anderen Objekt übernommen"} className={className}>
      <p>{dieselbeDateiSatz(d, art)}</p>
      {d.grund === "hochgeladen" ? (
        <div className="mt-a3 flex flex-wrap items-center gap-a3">
          <Knopf art="sekundaer" groesse="klein" onClick={() => void entfernen()} disabled={laeuft}>
            {laeuft ? "Wird entfernt …" : "Diese Kopie entfernen"}
          </Knopf>
          <Textverweis href={`/dokumente/${encodeURIComponent(d.beleg_id)}`} className="text-klein">
            {verweisAufAnderes(d)}
          </Textverweis>
          <Textverweis href={duplikatSeite(belegId)} className="text-klein">
            {NEBENEINANDER}
          </Textverweis>
        </div>
      ) : (
        <p className="mt-a2">
          <Textverweis href={duplikatSeite(belegId)} className="text-klein">
            {NEBENEINANDER}
          </Textverweis>
        </p>
      )}
      {fehler ? <p role="alert" className="mt-a2 text-red">{fehler}</p> : null}
    </Hinweis>
  );
}
