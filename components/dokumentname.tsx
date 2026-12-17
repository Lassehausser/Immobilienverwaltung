"use client";

import { useState } from "react";
import { Iconknopf, Knopf, Textknopf } from "./knopf";
import { Feld } from "./feld";
import { IconStift } from "./icons";
import { api, ApiFehler, type Beleg, type BelegUmbenannt } from "@/app/anbindung";

/* ===========================================================================
   Der Name eines Dokuments: anzeigen, und von Hand umbenennen (ADR 0277,
   Issue #651).

   Entscheidung Lasse, 2026-10-04:
   - Beim Hochladen gilt der Dateiname (`hochgeladenerName`).
   - Ab dem Pruefen steht die vorgeschlagene Ueberschrift da, klein darunter
     der Dateiname des Vermieters (`Dateiname`).
   - In der Dokumentenliste gilt die Namensregel (ADR 0113).
   - Immer von Hand umbenennbar (`Umbenennen`); ein Name von Hand gilt dann
     ueberall, auch in der Liste.

   Die Seite bildet keinen Namen selbst: `name`, `name_nach_regel` und
   `name_von_hand` kommen vom Server.
   =========================================================================== */

/* Was beim Hochladen und Lesen dasteht: der Dateiname, wie der Vermieter die
   Datei genannt hat. Ohne Datei (von Hand angelegt) der Name. */
export function hochgeladenerName(b: Pick<Beleg, "name" | "original_dateiname">): string {
  return b.original_dateiname?.trim() || b.name;
}

/* Klein unter der Ueberschrift: der Dateiname, wenn er etwas anderes sagt als
   die Ueberschrift. */
export function Dateiname({ beleg, name }: { beleg: Pick<Beleg, "original_dateiname">; name: string }) {
  const datei = beleg.original_dateiname?.trim();
  if (!datei || datei === name) return null;
  return <p className="mt-a1 min-w-0 truncate text-klein text-text/60">Datei: {datei}</p>;
}

/* Der Stift neben dem Namen, und darunter das Feld, solange umbenannt wird.
   `onUmbenannt` bekommt die Antwort des Servers mit allen drei Namen. */
export function Umbenennen({
  beleg,
  name,
  onUmbenannt,
}: {
  beleg: Pick<Beleg, "id" | "name_von_hand" | "name_nach_regel">;
  /* Der Name, der gerade gilt. */
  name: string;
  onUmbenannt: (r: BelegUmbenannt) => void;
}) {
  const [offen, setOffen] = useState(false);
  const [text, setText] = useState(name);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function speichern(neu: string | null) {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().belegUmbenennen(beleg.id, neu);
      onUmbenannt(r);
      setOffen(false);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Der Name konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  if (!offen) {
    return (
      <Iconknopf beschriftung="Dokument umbenennen" onClick={() => { setText(name); setFehler(null); setOffen(true); }}>
        <IconStift groesse={16} />
      </Iconknopf>
    );
  }

  return (
    <div className="mt-a2 w-full">
      <Feld
        beschriftung="Name des Dokuments"
        value={text}
        fehler={fehler ?? undefined}
        hilfe={beleg.name_nach_regel ? `Vorschlag nach der Regel: „${beleg.name_nach_regel}“` : undefined}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && text.trim()) void speichern(text);
          if (e.key === "Escape") setOffen(false);
        }}
        autoFocus
      />
      <div className="mt-a3 flex flex-wrap items-center gap-a3">
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft || !text.trim()} onClick={() => void speichern(text)}>
          {laeuft ? "Wird gespeichert …" : "Name speichern"}
        </Knopf>
        {/* Zuruecksetzen nur, wenn ein Name von Hand gilt: sonst gibt es
            nichts, wohin zurueck. */}
        {beleg.name_von_hand ? (
          <Textknopf disabled={laeuft} onClick={() => void speichern(null)}>Name nach der Regel wiederherstellen</Textknopf>
        ) : null}
        <Textknopf disabled={laeuft} onClick={() => setOffen(false)}>Abbrechen</Textknopf>
      </div>
    </div>
  );
}
