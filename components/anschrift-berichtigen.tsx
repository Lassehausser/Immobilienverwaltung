"use client";

import { useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import type { Anschriftsmerkmal, Erkennung } from "@/lib/vertrag";
import { Knopf, Textknopf } from "./knopf";

/* ===========================================================================
   "Am Objekt berichtigen" an einem Dokument ohne Objekt (ADR 0294, Issue
   #729, #794).

   Die Erkennung sagt `berichtigen`, wenn Strasse und Hausnummer zu einem
   Objekt passen, Postleitzahl oder Ort aber abweichen und das Dokument
   vermutlich recht hat. Bei der Abrechnung steht das Angebot seit #746 im
   Kasten der Erkennung; an der Rechnung fehlte es bis zum 2026-10-07.

   Erst beide Werte zeigen, dann auf Zuruf absenden: das Angebot kommt auch bei
   einer ganz anderen Stadt. Nur ueber `objektAnschriftBerichtigen`, nie ueber
   `objektSpeichern`, das das ganze Objekt samt Einheiten ersetzt (Lasse,
   2026-10-06, an #746). Als Zeile und nicht als Kasten: es haelt nichts an
   (ADR 0307, Stufe 2).
   =========================================================================== */

export const ANSCHRIFTSMERKMAL_TEXT: Record<Anschriftsmerkmal, string> = {
  strasse: "Straße",
  hausnummer: "Hausnummer",
  plz: "Postleitzahl",
  ort: "Ort",
};

export function AnschriftBerichtigen({
  erkennung,
  belegId,
  objektName,
  dokument = "Rechnung",
  onBerichtigt,
}: {
  erkennung: Erkennung;
  belegId: string;
  objektName: string;
  /* Wie das Dokument im Satz heisst. */
  dokument?: string;
  /* Mit der neu gerechneten Erkennung, null wenn sie sich nicht rechnen liess. */
  onBerichtigt: (neu: Erkennung | null, satz: string) => void | Promise<void>;
}) {
  const [frage, setFrage] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const kandidat = erkennung.kandidat;
  if (!erkennung.berichtigen || !kandidat) return null;

  /* Berichtigt werden nur Postleitzahl und Ort, nie Strasse oder Hausnummer. */
  const aenderbar = erkennung.abweichungen.filter((a) => a.feld === "plz" || a.feld === "ort");
  if (aenderbar.length === 0) return null;

  async function berichtigen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().objektAnschriftBerichtigen(kandidat!, belegId);
      setFrage(false);
      await onBerichtigt(r.erkennung, `${r.berichtigt.map((f) => ANSCHRIFTSMERKMAL_TEXT[f]).join(" und ")} am Objekt berichtigt.`);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Anschrift am Objekt konnte nicht berichtigt werden.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a2 text-klein">
      {!frage ? (
        <p className="text-taupe">
          {aenderbar.map((a) => `${ANSCHRIFTSMERKMAL_TEXT[a.feld]} auf der ${dokument} „${a.gelesen}“, am Objekt „${a.bestand}“.`).join(" ")}{" "}
          <Textknopf onClick={() => setFrage(true)} className="text-klein">Am Objekt berichtigen</Textknopf>
        </p>
      ) : (
        <div>
          <p className="font-medium">Am Objekt „{objektName}“ wird geändert:</p>
          <ul className="mt-a1 list-disc pl-a4">
            {aenderbar.map((a) => (
              <li key={a.feld}>{ANSCHRIFTSMERKMAL_TEXT[a.feld]}: „{a.bestand}“ wird „{a.gelesen}“</li>
            ))}
          </ul>
          <div className="mt-a2 flex flex-wrap items-center gap-a3">
            <Knopf art="sekundaer" groesse="klein" disabled={laeuft} onClick={() => void berichtigen()}>
              {laeuft ? "Wird geändert …" : "Ja, am Objekt ändern"}
            </Knopf>
            <Textknopf onClick={() => { setFrage(false); setFehler(null); }} className="text-klein">Abbrechen</Textknopf>
          </div>
        </div>
      )}
      {fehler ? <p role="alert" className="mt-a1 text-red">{fehler}</p> : null}
    </div>
  );
}
