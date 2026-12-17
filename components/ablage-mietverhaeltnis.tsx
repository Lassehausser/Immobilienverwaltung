"use client";

import { useState } from "react";
import { api, ApiFehler, type Beleg, type Objekt } from "@/app/anbindung";
import { Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { Liste } from "./feld";

/* ===========================================================================
   Ein abgelegtes Dokument beim Mietverhaeltnis ablegen (ADR 0480, Punkt 6,
   Issue #1609).

   Ein Mietantrag, eine Selbstauskunft: daraus wird nichts uebernommen, aber
   der Vermieter will sie bei seinem Mieter wiederfinden. Er waehlt das
   Mietverhaeltnis; der Server haengt das Dokument daran und an dessen
   Objekt. Einen Vorschlag, welches es ist, macht der Server noch nicht
   (ADR 0480, Offene Punkte).
   =========================================================================== */

type Wahl = { id: string; text: string };

/* Die Mietverhaeltnisse des Bestands als Zeilen der Liste: Mieter, Wohnung, Haus. */
function wahlen(objekte: readonly Objekt[]): Wahl[] {
  return objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse.map((m) => ({
    id: m.id,
    text: [
      [m.hauptmieter?.vorname, m.hauptmieter?.nachname].filter(Boolean).join(" ") || m.bezeichnung,
      e.bezeichnung,
      o.bezeichnung || `${o.strasse} ${o.hausnummer}`,
    ].filter(Boolean).join(", "),
  }))));
}

export function AblageBeimMietverhaeltnis({ beleg, objekte, onGeaendert, className = "" }: {
  beleg: Beleg;
  objekte: readonly Objekt[];
  onGeaendert: () => void | Promise<void>;
  className?: string;
}) {
  const [wahl, setWahl] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const liste = wahlen(objekte);
  const jetzt = beleg.mietverhaeltnis_id ? liste.find((w) => w.id === beleg.mietverhaeltnis_id) ?? null : null;

  async function setze(id: string | null) {
    setLaeuft(true);
    setFehler(null);
    try {
      await api().dokumentAblegen(beleg.id, id);
      setWahl("");
      await onGeaendert();
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Das Dokument konnte nicht abgelegt werden.");
    } finally {
      setLaeuft(false);
    }
  }

  if (liste.length === 0 && !jetzt) return null;
  return (
    <div className={className}>
      {jetzt ? (
        <p className="text-klein text-text/70">
          Abgelegt beim Mietverhältnis {jetzt.text}.{" "}
          <Textknopf onClick={() => setze(null)} disabled={laeuft} kompakt className="text-klein">
            {laeuft ? "Wird zurückgenommen …" : "Zurücknehmen"}
          </Textknopf>
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-a3">
          <Liste
            className="min-w-0 flex-1"
            beschriftung="Beim Mietverhältnis ablegen"
            moeglichkeiten={[{ wert: "", text: "Mietverhältnis wählen" }, ...liste.map((w) => ({ wert: w.id, text: w.text }))]}
            value={wahl}
            onChange={(e) => setWahl(e.target.value)}
            disabled={laeuft}
          />
          <Knopf art="still" groesse="klein" onClick={() => wahl && setze(wahl)} disabled={!wahl || laeuft}>
            {laeuft ? "Wird abgelegt …" : "Ablegen"}
          </Knopf>
        </div>
      )}
      {fehler ? <Hinweis art="fehler" className="mt-a1">{fehler}</Hinweis> : null}
    </div>
  );
}
