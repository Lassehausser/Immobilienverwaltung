"use client";

import { useId, useState } from "react";
import { api, ApiFehler, type Abrechnungsprinzip } from "@/app/anbindung";
import { Knopf } from "./knopf";
import { Infoknopf } from "./feld";
import { PRINZIP_INFO } from "./objektformular";

/* ===========================================================================
   Was fuer das Abrechnungsjahr zaehlt, gefragt in der Abrechnung (ADR 0353,
   Punkt 3, Issue #1044).

   Ein Haus aus einem Vertrag hat kein Prinzip, und die Abrechnung haelt mit
   dem Hindernis `abrechnungsprinzip_offen` an. Hier steht die Antwort: die
   beiden Prinzipien **ohne Vorwahl** und ohne Untertitel, die Erklaerung
   hinter dem Info-Knopf, wie im Objektformular (ADR 0348). Gespeichert wird
   ueber `abrechnungsprinzipSetzen` und nur diese Angabe; sie gilt fuer das
   ganze Haus. Danach laedt die Seite die Pruefung neu.

   Seit dem 2026-10-28 zwei Knoepfe statt zweier Radios und „Antwort
   speichern“ (Testlauf Abrechnung, Notiz 1: zu viele Knoepfe): die Frage
   ist eine Frage, ihre Antworten sind die Knoepfe (ADR 0334, Punkt 5).
   Derselbe Aufruf mit demselben Rumpf; vorgewaehlt ist weiter nichts.
   =========================================================================== */

export function Abrechnungsprinzipfrage({
  objektId,
  onErledigt,
}: {
  objektId: string;
  onErledigt: () => void | Promise<void>;
}) {
  const [laeuft, setLaeuft] = useState<Abrechnungsprinzip | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [infoOffen, setInfoOffen] = useState(false);
  const infoZiel = `${useId()}-info`;

  async function antworten(wahl: Abrechnungsprinzip) {
    setLaeuft(wahl);
    setFehler(null);
    try {
      await api().abrechnungsprinzipSetzen(objektId, { abrechnungsprinzip: wahl });
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(null);
    }
  }

  return (
    <div className="mt-a2" role="group" aria-label="Was zählt für das Abrechnungsjahr?">
      <p className="mb-a2 flex items-center gap-a2 min-h-[20px] text-klein font-medium text-text">
        Was zählt für das Abrechnungsjahr?
        <Infoknopf offen={infoOffen} onUmschalten={() => setInfoOffen((o) => !o)} ziel={infoZiel}
          beschriftung="Was zählt für das Abrechnungsjahr?" text={PRINZIP_INFO} />
      </p>
      <div className="flex flex-wrap items-center gap-a2">
        <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft !== null} onClick={() => void antworten("abfluss")}>
          {laeuft === "abfluss" ? "Wird gespeichert …" : "Wann bezahlt wurde"}
        </Knopf>
        <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft !== null} onClick={() => void antworten("leistung")}>
          {laeuft === "leistung" ? "Wird gespeichert …" : "Wann die Leistung erbracht wurde"}
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
