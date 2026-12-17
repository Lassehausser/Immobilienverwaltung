"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiFehler, geltendeArt, type Beleg, type DokumenteVerbunden } from "@/app/anbindung";
import { Hinweis } from "./schale";
import { Knopf, Textknopf, Verweisknopf } from "./knopf";
import { IconDreieck } from "./icons";
import { useFenster } from "./fenster";

/* ===========================================================================
   Zwei Dokumente von Hand verbinden (Issue #682, ADR 0302, Serverseite mit
   #763). Das Gegenstueck zum Aufteilen in `dokument-dateien.tsx`: hat das
   Lesen einen Vertrag in zwei Dokumente geschnitten, fuegt der Vermieter sie
   hier wieder zusammen.

   **Das Dokument, an dem er den Knopf drueckt, steht vorne.** Zur Auswahl
   stehen nur Dokumente aus demselben Schritt und zu demselben Objekt, die
   noch nicht geprueft sind; einen eigenen Endpunkt dafuer gibt es nicht, die
   Liste kommt aus `belegeAuflisten` (Vorgabe von Lasse in #682).

   Danach wird das Ganze neu gelesen, am Kopf, bis der Server nichts mehr
   nachzulesen meldet. Spricht etwas gegen die Verbindung, etwa eine andere
   Wohnung auf einem Blatt, ist trotzdem verbunden; die Saetze des Servers
   stehen danach unter dem Knopf (Stufe 2 nach ADR 0307).
   =========================================================================== */

/* Ob ein Dokument noch verbunden werden kann: aus einem Schritt des
   Hochladens, nicht geprueft und nicht uebernommen, auch nicht ohne Pruefen
   (ADR 0206). Sonst sagt der Server `bereits_bestaetigt`. */
export function nochVerbindbar(x: Beleg): boolean {
  return x.erklaerte_art !== null
    && !x.vom_nutzer_geprueft
    && x.uebernahme !== "geprueft"
    && x.uebernahme !== "ungeprueft"
    /* Wie der Server: uebernommen heisst auch ohne Klick (ADR 0435). */
    && !x.automatisch_uebernommen_am;
}

/* Ein uebernommener Mietvertrag, an den sich eine nachgereichte Seite
   haengen laesst (ADR 0435, #1379). Ob ein Mietverhaeltnis daran haengt,
   prueft der Server; fehlt es, sagt er `bereits_bestaetigt`. */
export function nachreichbar(x: Beleg): boolean {
  return x.erklaerte_art !== null
    && geltendeArt(x) === "mietvertrag"
    && !x.frueherer_vertrag
    && (x.vom_nutzer_geprueft || !!x.automatisch_uebernommen_am);
}

/* Gleich wie am Server (lib/server/zusammenfuegen.ts, verbindeVonHand):
   derselbe Schritt, dasselbe Objekt; an einen uebernommenen Vertrag darf
   die Seite auch aus dem Eingang kommen, ohne Objekt. */
function gleicherOrt(vertrag: Beleg, seite: Beleg): boolean {
  return vertrag.erklaerte_art === seite.erklaerte_art
    && ((vertrag.objekt_id ?? null) === (seite.objekt_id ?? null) || (seite.objekt_id ?? null) === null);
}

/* Welche Dokumente sich mit diesem verbinden lassen. Rein, damit es sich
   pruefen laesst. Die Liste fuehrt nur Koepfe (ADR 0218). Seit ADR 0435
   auch ein uebernommener Mietvertrag, nie zwei. */
export function verbindbar(beleg: Beleg, alle: Beleg[]): Beleg[] {
  if (nachreichbar(beleg)) {
    return alle.filter((x) => x.id !== beleg.id && nochVerbindbar(x) && gleicherOrt(beleg, x));
  }
  if (!nochVerbindbar(beleg)) return [];
  return alle.filter((x) =>
    x.id !== beleg.id
    && ((nochVerbindbar(x)
      && x.erklaerte_art === beleg.erklaerte_art
      && (x.objekt_id ?? null) === (beleg.objekt_id ?? null))
      || (nachreichbar(x) && gleicherOrt(x, beleg))));
}

/* Hoechstens so oft wird nach dem Verbinden nachgelesen. Der Server meldet
   nach drei gescheiterten Versuchen je Blatt von selbst, dass nichts mehr
   nachzulesen ist; die Grenze haelt nur eine Schleife an, die sonst nie
   endete. */
const NACHLESEN_HOECHSTENS = 30;

export function DokumenteVerbinden({
  beleg,
  onGeaendert,
  leise = false,
}: {
  beleg: Beleg;
  /* Im Kopf eines Pruefbildschirms: ein Textknopf „Zusammenfügen“, gleich
     gewichtet mit „Art ändern“ und „Dateien“, leiser als die Arbeit an den
     Feldern (#1650, Notiz 5; Entwurf mit Nico am 2026-11-11). Sonst der
     Knopf aus #920. */
  leise?: boolean;
  /* Nach dem Verbinden: die Seite laedt ihre Liste neu. */
  onGeaendert: () => void | Promise<void>;
}) {
  const [offen, setOffen] = useState(false);
  const [auswahl, setAuswahl] = useState<Beleg[] | null>(null);
  const [mit, setMit] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [liest, setLiest] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [hinweise, setHinweise] = useState<DokumenteVerbunden["hinweise"]>([]);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ offen, onEscape: laeuft ? null : () => setOffen(false) });
  const amVertrag = nachreichbar(beleg);
  /* An einen uebernommenen Vertrag angehaengt, von der Seite aus: der Weg
     dorthin, statt still die Seite zu wechseln. */
  const [zumVertrag, setZumVertrag] = useState<string | null>(null);

  if (!nochVerbindbar(beleg) && !amVertrag) return null;

  async function oeffnen() {
    setOffen(true);
    setMit(null);
    setFehler(null);
    setAuswahl(null);
    try {
      setAuswahl(verbindbar(beleg, await api().belegeAuflisten()));
    } catch (f) {
      setAuswahl([]);
      setFehler(f instanceof ApiFehler ? f.message : "Die Dokumente konnten nicht geladen werden.");
    }
  }

  async function verbinden() {
    if (!mit) return;
    setLaeuft(true);
    setFehler(null);
    let ergebnis: DokumenteVerbunden;
    try {
      ergebnis = await api().belegeVerbinden(beleg.id, mit);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Dokumente konnten nicht verbunden werden.");
      setLaeuft(false);
      return;
    }
    setOffen(false);
    setHinweise(ergebnis.hinweise);
    /* An einen uebernommenen Vertrag angehaengt (ADR 0435): er ist der Kopf,
       und sein Nachtrag steht auf seiner Seite. War dieses Dokument die
       nachgereichte Seite, gibt es es nicht mehr; dorthin wechseln. */
    if (ergebnis.nachgereicht && ergebnis.kopf_id !== beleg.id) {
      setLaeuft(false);
      if (ergebnis.nachzulesen) {
        setLiest(true);
        await nachlesen(ergebnis.kopf_id);
        setLiest(false);
      }
      setZumVertrag(ergebnis.kopf_id);
      return;
    }
    await onGeaendert();
    /* Die alte Lesung ist geloescht: ohne Nachlesen stuende ein Dokument
       ohne Lesung da (#682, Vorgabe von Lasse). */
    if (ergebnis.nachzulesen) {
      setLiest(true);
      for (let runde = 0; runde < NACHLESEN_HOECHSTENS; runde++) {
        try {
          const a = await api().belegAuslesen(ergebnis.kopf_id);
          if (!a.noch_nachzulesen) break;
        } catch {
          break;
        }
      }
      setLiest(false);
      await onGeaendert();
    }
    setLaeuft(false);
  }

  async function nachlesen(kopf: string) {
    for (let runde = 0; runde < NACHLESEN_HOECHSTENS; runde++) {
      try {
        const a = await api().belegAuslesen(kopf);
        if (!a.noch_nachzulesen) break;
      } catch {
        /* Scheitert das Lesen, steht das Dokument danach mit seinem Grund
           auf seiner Karte, wie nach dem Aufteilen. */
        break;
      }
    }
  }

  return (
    <>
      {/* Ein Knopf statt eines Textknopfs (#920, Notiz 18: „kein richtiger
          Knopf, den übersieht man“; Wahl Nico am 2026-10-12). */}
      {leise ? (
        <Textknopf onClick={oeffnen} disabled={laeuft} kompakt className="text-klein text-text/70">
          Zusammenfügen
        </Textknopf>
      ) : (
        <Knopf art="sekundaer" groesse="klein" onClick={oeffnen} disabled={laeuft}>
          Mit anderem Dokument zusammenfügen
        </Knopf>
      )}
      {zumVertrag ? (
        <div className="mt-a2 basis-full flex flex-wrap items-center gap-a3 text-klein" role="status">
          <span>Die Seite hängt jetzt am Vertrag. Dort steht, was sie ergänzt.</span>
          <Verweisknopf href={`/dokumente/${encodeURIComponent(zumVertrag)}`} rueckziel="/dokumente" art="primaer" groesse="klein">
            Zum Vertrag
          </Verweisknopf>
        </div>
      ) : null}
      {liest ? (
        <p className="mt-a1 basis-full text-klein text-text/60" aria-live="polite">
          Wird neu gelesen …
        </p>
      ) : null}
      {hinweise.length > 0 ? (
        <ul className="mt-a1 basis-full flex flex-col gap-a1 text-klein text-taupe">
          {hinweise.map((h) => (
            <li key={`${h.blatt}-${h.grenze}`} className="flex items-start gap-a2">
              <IconDreieck groesse={14} className="mt-[2px] shrink-0" />
              <span>{h.text}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {/* Ueber ein Portal am <body>, wie das Fenster zum Aufteilen: die Karte
          darunter hat einen Weichzeichner und waere sonst der Rahmen. */}
      {offen ? createPortal(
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
            className="outline-none w-[640px] max-w-full max-h-full overflow-y-auto bg-[var(--glas-schwebend)] border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)]"
          >
            <h2 id={titelId} className="text-h3">Mit anderem Dokument zusammenfügen</h2>
            <p className="mt-a2 text-fliess text-text/70">
              {/* Was danach passiert und wie es zurueckgeht (#920, Notiz 18). */}
              {amVertrag
                /* ADR 0435: gelesen wird nur die neue Seite, was uebernommen
                   ist, bleibt. Eine Ruecknahme gibt es hier nicht. */
                ? "Die Seite kommt zu diesem Vertrag. Gelesen wird nur sie, und was übernommen ist, bleibt."
                : "Beide werden ein Dokument, dieses steht vorne, und es wird neu gelesen. Zurücknehmen können Sie es unter „Dateien dieses Dokuments“."}
            </p>

            {auswahl === null ? (
              <p className="mt-a4 text-klein text-text/60">Dokumente werden geladen …</p>
            ) : auswahl.length === 0 && !fehler ? (
              <p className="mt-a4 text-fliess">
                Es gibt kein weiteres ungeprüftes Dokument aus diesem Schritt zu diesem Objekt.
              </p>
            ) : (
              <ul role="radiogroup" aria-label="Dokument zum Zusammenfügen" className="mt-a4 flex flex-col gap-a2">
                {auswahl.map((x) => {
                  const dateien = 1 + (x.seiten?.length ?? 0);
                  const gewaehlt = mit === x.id;
                  return (
                    <li key={x.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={gewaehlt}
                        onClick={() => setMit(x.id)}
                        className={
                          "w-full min-h-[var(--groesse-klick)] px-a3 py-a2 text-left rounded-[var(--radius-bedien)] border cursor-pointer uebergang-bedien " +
                          (gewaehlt ? "border-navy text-navy" : "border-beige-32 text-text hover:border-text")
                        }
                      >
                        <span className={gewaehlt ? "block font-medium" : "block"}>{x.name}</span>
                        <span className="block text-klein text-text/60">
                          {x.original_dateiname && x.original_dateiname !== x.name ? `${x.original_dateiname}, ` : ""}
                          {dateien === 1 ? "1 Datei" : `${dateien} Dateien`}
                          {nachreichbar(x) ? ", übernommener Vertrag" : ""}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}

            <div className="mt-a5 flex flex-wrap justify-end gap-a3">
              <Knopf art="still" onClick={() => setOffen(false)} disabled={laeuft}>Abbrechen</Knopf>
              <Knopf art="primaer" onClick={verbinden} disabled={laeuft || !mit}>
                {laeuft ? "Wird zusammengefügt …" : "Zusammenfügen"}
              </Knopf>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
