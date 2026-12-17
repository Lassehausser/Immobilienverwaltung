"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler, type FlaechenUndAnteile } from "@/app/anbindung";
import { Knopf } from "./knopf";
import { Feld } from "./feld";
import { zahl } from "./objektformular";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Fehlende Wohnflaechen und Miteigentumsanteile als Liste, im Schritt selbst
   (ADR 0374, Issue #976): je Einheit ein Feld, ein Speichern, ganz oder gar
   nicht (`POST /api/objekte/[id]/flaechen-und-anteile`). Bis zum 2026-10-23
   fuehrte nur ein Verweis zum Objekt, und der Vermieter trug jede Einheit
   dort einzeln ein.

   Eine Einheit, fuer die die eigene Abrechnung eine Flaeche nennt, steht hier
   nicht: sie behaelt ihr „Übernehmen“ (`Flaechenvorschlaege`), damit die
   Herkunft „aus Ihrer Abrechnung“ bleibt. Ueber diese Liste gilt eine Flaeche
   als von Hand eingetragen. So mit Nico am 2026-10-23 entschieden.

   Leere Felder bleiben, wie sie sind; wer nur eine Einheit kennt, speichert
   nur sie. Die Zahl wird gelesen wie im Objektformular (`zahl`), nicht
   gerechnet. Die Namen kommen aus dem Objekt, wie bei den Vorschlaegen.
   =========================================================================== */

export type Listenart = "wohnflaeche" | "miteigentumsanteil";

/* Die Anfrage aus den Feldern. Rein, fuer den Test. */
export function listenantworten(
  art: Listenart,
  einheiten: readonly string[],
  werte: readonly string[],
  name: (id: string, i: number) => string,
): { antworten: FlaechenUndAnteile["antworten"] } | { fehler: string } {
  const antworten: FlaechenUndAnteile["antworten"] = [];
  for (const [i, id] of einheiten.entries()) {
    const roh = (werte[i] ?? "").trim();
    if (roh === "") continue;
    const n = zahl(roh);
    if (n === null || n <= 0) {
      return { fehler: art === "wohnflaeche" ? `Bei ${name(id, i)} ist die Wohnfläche keine Zahl über null.` : `Bei ${name(id, i)} ist der Anteil keine Zahl über null.` };
    }
    antworten.push(art === "wohnflaeche" ? { einheit_id: id, wohnflaeche_m2: n } : { einheit_id: id, miteigentumsanteil: n });
  }
  if (antworten.length === 0) return { fehler: art === "wohnflaeche" ? "Tragen Sie mindestens eine Wohnfläche ein." : "Tragen Sie mindestens einen Anteil ein." };
  return { antworten };
}

export function FlaechenUndAnteileListe({
  art,
  objektId,
  einheiten,
  onErledigt,
}: {
  art: Listenart;
  objektId: string;
  /* Die Kennungen der Einheiten ohne Wert, ohne die mit einem Vorschlag. */
  einheiten: string[];
  onErledigt: () => void | Promise<void>;
}) {
  const [namen, setNamen] = useState<Map<string, string>>(new Map());
  const [werte, setWerte] = useState<string[]>(() => einheiten.map(() => ""));
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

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

  const name = (id: string, i: number) => namen.get(id) ?? einheitName("", i + 1);

  async function speichern() {
    const r = listenantworten(art, einheiten, werte, name);
    if ("fehler" in r) {
      setFehler(r.fehler);
      return;
    }
    setLaeuft(true);
    setFehler(null);
    try {
      await api().flaechenUndAnteileSetzen(objektId, { antworten: r.antworten });
      await onErledigt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Angaben konnten nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  if (einheiten.length === 0) return null;
  return (
    <div className="mb-a2">
      <ul className="flex flex-col divide-y divide-beige-32">
        {einheiten.map((id, i) => (
          <li key={id} className="flex flex-wrap items-center gap-x-a3 gap-y-a1 py-a1">
            <span className="min-w-[120px] font-medium">{name(id, i)}</span>
            <div className="w-[140px]">
              <Feld
                beschriftung={art === "wohnflaeche" ? `Wohnfläche ${name(id, i)}` : `Anteil ${name(id, i)}`}
                className="[&_[data-feldkopf]]:sr-only"
                einheit={art === "wohnflaeche" ? "m²" : undefined}
                inputMode="decimal"
                value={werte[i] ?? ""}
                disabled={laeuft}
                onChange={(e) => {
                  const v = e.target.value;
                  setWerte((alt) => alt.map((x, k) => (k === i ? v : x)));
                  setFehler(null);
                }}
                onKeyDown={(e) => { if (e.key === "Enter") void speichern(); }}
              />
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-a2">
        <Knopf art="sekundaer" groesse="klein" className="px-a3 text-klein" disabled={laeuft} onClick={() => void speichern()}>
          {laeuft ? "Wird gespeichert …" : "Speichern"}
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="mt-a2 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
