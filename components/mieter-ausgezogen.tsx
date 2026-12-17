"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiFehler, type Abgelegt, type Ablageeingabe } from "@/app/anbindung";
import { datum as datumText } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { useFenster } from "./fenster";
import { Knopf } from "./knopf";
import { Feld } from "./feld";

/* ===========================================================================
   "Mieter ausgezogen" (ADR 0223, Issue #472 Teil 4b, aus #465).

   Ein Vertrag, dessen Mieter schon ausgezogen ist, hatte bis hierher nur zwei
   Wege: als laufend uebernehmen oder die Datei entfernen - beides falsch.
   Jetzt nennt der Vermieter den Tag des Auszugs, und der Server entscheidet,
   was daraus folgt:

   - liegt der Tag danach vor dem Stichtag, wird der Vertrag als frueherer
     abgelegt, ohne Frage;
   - sonst fragt er, ob fuer die Zeit bis zum Auszug noch etwas offen sein
     kann. Ja: das Mietverhaeltnis wird uebernommen, mit dem Auszug als Ende.
     Nein: abgelegt.

   Die Oberflaeche rechnet den Stichtag nicht nach und formuliert die Frage
   nicht selbst: beides kommt vom Server (`auszug_frage`). Gefragt wird ueber
   den Weg des Ablegens, weil der ohne Haus und Wohnung auskommt - wer den
   Vertrag ablegt, muss vorher nichts zuordnen.
   =========================================================================== */

export type Auszugsschritt =
  | { schritt: "datum"; datum: string }
  /* Der Server fragt; `satz` ist seine Frage. */
  | { schritt: "frage"; datum: string; satz: string }
  /* Der Server legt ab (bei der Uebernahme kam `frueherer_vertrag`); `satz`
     sagt warum. */
  | { schritt: "ablegen"; datum: string; satz: string };

export function MieterAusgezogen({
  belegId,
  anfang,
  ablage,
  onNochOffen,
  onUnbekannt,
  onAbgelegt,
  onSchliessen,
}: {
  belegId: string;
  anfang: Auszugsschritt;
  /* Was sonst zum Ablegen gehoert: Haus und Wohnung, soweit gewaehlt, und der
     Beginn. Alles freiwillig. */
  ablage: Omit<Ablageeingabe, "auszug" | "auszug_noch_offen">;
  /* Antwort Ja: der Vertrag wird mit dem Auszug als Ende uebernommen. */
  onNochOffen: (datum: string) => void;
  /* Den Tag weiss der Vermieter nicht (ADR 0336, Issue #913): uebernommen
     wird mit vorlaeufigem Ende, die Abrechnung fragt spaeter nach dem Tag.
     Bis zum 2026-10-12 war das Feld Pflicht, und wer den Tag nicht wusste,
     kam hier nicht weiter. */
  onUnbekannt?: () => void;
  onAbgelegt: (a: Abgelegt) => void;
  onSchliessen: () => void;
}) {
  const [stand, setStand] = useState<Auszugsschritt>(anfang);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ onEscape: laeuft ? null : onSchliessen });

  async function ablegen(nochOffen?: false) {
    if (laeuft) return;
    if (stand.datum.trim() === "") {
      setFehler("Bitte tragen Sie ein, wann der Mieter ausgezogen ist.");
      return;
    }
    setFehler(null);
    setLaeuft(true);
    try {
      const a = await api().vertragFrueherAblegen(belegId, {
        ...ablage,
        auszug: stand.datum,
        ...(nochOffen === false ? { auszug_noch_offen: false } : {}),
      });
      onAbgelegt(a);
    } catch (f) {
      if (f instanceof ApiFehler && f.code === "auszug_frage") {
        setStand({ schritt: "frage", datum: stand.datum, satz: f.message });
      } else if (f instanceof ApiFehler) {
        setFehler(f.maengel?.length ? f.maengel.join(" ") : f.message);
      } else {
        setFehler("Unerwarteter Fehler.");
      }
      setLaeuft(false);
    }
  }

  return createPortal(
    /* Ueber ein Portal am <body>, wie das Fenster in dokument-dateien.tsx: die
       Karte hat einen Weichzeichner und waere sonst der Rahmen fuer `fixed`. */
    <div
      ref={ref}
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        /* Ohne Feld mit autoFocus nimmt die Karte selbst den Fokus
           (components/fenster.ts); ohne Ring, sie ist kein Bedienelement. */
        tabIndex={-1}
        className="outline-none w-[560px] max-w-full max-h-full overflow-y-auto bg-[var(--glas-schwebend)] backdrop-blur-2xl backdrop-saturate-150 border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)]"
      >
        <h2 id={titelId} className="text-h3">Mieter ausgezogen</h2>

        {stand.schritt === "datum" ? (
          <>
            <p className="mt-a2 text-fliess text-text/70">
              Wann ist der Mieter ausgezogen? Liegt der Auszug so lange zurück, dass nichts mehr
              abzurechnen ist, wird der Vertrag als früherer Vertrag abgelegt. Sonst fragen wir nach.
            </p>
            {/* PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */}
            {onUnbekannt ? (
              <p className="mt-a2 text-klein text-text/60">
                Wissen Sie den Tag nicht, übernehmen wir den Vertrag mit vorläufigem Ende. Die Abrechnung fragt nach dem Tag, wenn sie ihn braucht.
              </p>
            ) : null}
            <Feld
              className="mt-a4"
              beschriftung="Ausgezogen am"
              type="date"
              pflicht={!onUnbekannt}
              value={stand.datum}
              onChange={(e) => setStand({ schritt: "datum", datum: e.target.value })}
            />
          </>
        ) : (
          <>
            <p className="mt-a2 text-klein text-text/60">
              Ausgezogen am <span className="zahlen">{datumText(stand.datum)}</span>
            </p>
            <p className="mt-a3 text-fliess">{stand.satz}</p>
          </>
        )}

        {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}

        <div className="mt-a5 flex flex-wrap justify-end gap-a3">
          <Knopf art="still" onClick={onSchliessen} disabled={laeuft}>Abbrechen</Knopf>
          {stand.schritt === "datum" ? (
            <>
              {onUnbekannt && stand.datum.trim() === "" ? (
                <Knopf art="sekundaer" onClick={onUnbekannt} disabled={laeuft}>Tag unbekannt</Knopf>
              ) : null}
              <Knopf art="primaer" onClick={() => ablegen()} disabled={laeuft}>
                {laeuft ? "Wird geprüft …" : "Weiter"}
              </Knopf>
            </>
          ) : stand.schritt === "frage" ? (
            <>
              <Knopf art="sekundaer" onClick={() => ablegen(false)} disabled={laeuft}>
                {laeuft ? "Wird abgelegt …" : "Nein, ablegen"}
              </Knopf>
              <Knopf art="primaer" onClick={() => onNochOffen(stand.datum)} disabled={laeuft}>
                Ja, übernehmen
              </Knopf>
            </>
          ) : (
            <Knopf art="primaer" onClick={() => ablegen()} disabled={laeuft}>
              {laeuft ? "Wird abgelegt …" : "Als früheren Vertrag ablegen"}
            </Knopf>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
