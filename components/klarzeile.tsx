"use client";

import { useId, useState } from "react";
import { IconDreieck, IconHaken, IconStift } from "./icons";
import { Iconknopf } from "./knopf";
import { Infoknopf } from "./feld";
import { ersterSatz } from "./blattpruefer";

/* ===========================================================================
   Die fertige Zeile und der Knopf, der dorthin fuehrt. Gemeinsam fuer die
   Angaben des Pruefbildschirms (components/pruefbildschirm.tsx) und die
   weiteren Personen im Vertrag (components/vertragsmieter.tsx), damit beide
   gleich aussehen. Seit dem 2026-10-02.
   =========================================================================== */

/* Der gruene Haken an einer fertigen Angabe, mit seinem Namen fuer
   Vorlesehilfen: „sicher gelesen“, oder „bestätigt“, wenn der Vermieter sie
   bestaetigt hat. Ein Baustein, damit das Wort ueberall dasselbe ist
   (Nico, Nachpruefung Runde 3): in der Klarzeile, in der Pruefung einer
   Abrechnung und an der Flaeche in der Einheitenliste. */
export function Klarhaken({ bestaetigt = false }: { bestaetigt?: boolean }) {
  return (
    <span className="text-green">
      <IconHaken groesse={16} />
      <span className="sr-only">{bestaetigt ? "bestätigt" : "sicher gelesen"}</span>
    </span>
  );
}

/* Eine Angabe, an der nichts zu tun ist: sicher gelesen, ohne Hinweis und
   unveraendert - oder vom Vermieter selbst bestaetigt. Seit dem 2026-10-02
   als Text mit gruenem Haken rechts, und ein Feld erst auf den Stift hin.
   Rueckmeldung des Projektinhabers: was klar ist, soll aussehen wie fertig
   und nicht wie eine Aufgabe. Vorher stand jede klare Angabe als Eingabefeld
   mit gruenem Rahmen da, und der Bildschirm sah aus wie ein Formular mit
   neunzehn Fragen.

   Der Haken traegt seinen Namen fuer Vorlesehilfen; sichtbar steht kein
   Wort daneben. Ohne `onBearbeiten` kein Stift: was nicht uebernommen wird
   (der Vermieter), laesst sich hier auch nicht aendern. */
export function Klarzeile({
  beschriftung,
  wert,
  bestaetigt,
  onBearbeiten,
  info,
  unterzeile,
}: {
  beschriftung: string;
  wert: string | null;
  /* Klein unter dem Wert, etwa „vertreten durch …“ am Vermieter (#1323). */
  unterzeile?: string | null;
  bestaetigt: boolean;
  onBearbeiten?: () => void;
  /* Erklaerung hinter einem Info-Knopf neben der Beschriftung. */
  info?: string;
}) {
  /* Der Haken neben der Beschriftung, der Stift allein rechts: der Zustand
     steht bei der Ueberschrift, das Werkzeug an der Seite. Bis zum
     2026-10-02 standen beide als Paar rechts nebeneinander, und das las sich
     wie zwei Knoepfe. Rueckmeldung des Projektinhabers. */
  return (
    <div>
      <p className="mb-a2 flex items-center gap-a2 text-klein font-medium text-text">
        {beschriftung}
        {/* Kein Haken an einem Gedankenstrich: an einem leeren Wert ist nichts
            bestaetigt (2026-10-02). */}
        {wert !== null ? <Klarhaken bestaetigt={bestaetigt} /> : null}
        {info ? <Infohinweis beschriftung={`Was ist ${beschriftung}?`} text={info} /> : null}
      </p>
      <div className="flex items-center justify-between gap-a3">
        {/* Getrennt wird an der Silbe, nicht mitten im Wort: neben dem Blatt
            ist die halbe Spalte schmal ("Wasserversorgun g", 2026-10-06). */}
        <div className="min-w-0">
          <p className="text-fliess text-text break-words hyphens-auto">{wert ?? "—"}</p>
          {unterzeile ? <p className="mt-a1 text-klein text-text/60 break-words">{unterzeile}</p> : null}
        </div>
        {onBearbeiten ? (
          <span className="-my-a2 shrink-0">
            <Iconknopf beschriftung={`${beschriftung} bearbeiten`} onClick={onBearbeiten}>
              <IconStift groesse={18} />
            </Iconknopf>
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* Der Info-Knopf aus dem Designsystem (components/feld.tsx, ADR 0135), mit
   seinem eigenen Offen-Zustand. Fuer Erklaerungen, die sonst als Satz unter
   einer Zeile stuenden: seit dem 2026-10-02 stehen die Hinweise zu einer
   Angabe hinter diesem Knopf neben ihrer Marke, und nicht mehr als Text
   darunter. Rueckmeldung des Projektinhabers: "der Erklaertext soll da weg". */
export function Infohinweis({ beschriftung, text }: { beschriftung: string; text: string }) {
  const id = useId();
  const [offen, setOffen] = useState(false);
  return (
    <Infoknopf
      offen={offen}
      onUmschalten={() => setOffen((o) => !o)}
      ziel={`${id}-info`}
      beschriftung={beschriftung}
      text={text}
    />
  );
}

/* Eine Angabe, die nur gezeigt und nicht uebernommen wird. Als Text und
   nicht als gesperrtes Feld: am 29.09. wollte Lasse den Vermieter aendern und
   konnte nicht, weil die Zeile aussah wie ein Eingabefeld (Issue #472,
   Punkt 7; #468).

   Ohne Marke und ohne "Bestätigen": zu pruefen gibt es nur, was sich aendern
   laesst (ADR 0251, 2026-10-02). Ein Hinweis steht hinter dem Info-Knopf.
   Seit dem 2026-10-03 hier und nicht mehr in components/pruefbildschirm.tsx,
   damit die Abrechnungspruefung dieselbe Zeile zeigt.

   Mit `onBearbeiten` traegt sie den Stift wie die `Klarzeile`, aber keinen
   Haken: er fuehrt an die Stelle, an der die Angabe entschieden wird, etwa
   die Auswahl unter "Zuordnung" (2026-10-06). */
export function Lesezeile({ beschriftung, wert, info, onBearbeiten }: { beschriftung: string; wert: string | null; info?: string; onBearbeiten?: () => void }) {
  return (
    <div>
      <p className="mb-a2 flex items-center gap-a2 text-klein font-medium text-text">
        {beschriftung}
        {info ? <Infohinweis beschriftung={`Was ist ${beschriftung}?`} text={info} /> : null}
      </p>
      <div className="flex items-center justify-between gap-a3">
        <p className="min-w-0 text-fliess text-text break-words">{wert ?? "—"}</p>
        {onBearbeiten ? (
          <span className="-my-a2 shrink-0">
            <Iconknopf beschriftung={`${beschriftung} bearbeiten`} onClick={onBearbeiten}>
              <IconStift groesse={18} />
            </Iconknopf>
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* Der Grund unter einem Feld mit der Pille „prüfen“, wie in der
   Rechnungsmaske: ein Satz mit Warnzeichen, bei einem schweren Befund rot
   (#1375, Wahl Nico am 2026-10-30). Bis dahin stand er hinter dem
   Info-Knopf neben der Marke.

   **Kurz, der Rest hinter „Mehr“**, bei jedem Grund (Testlauf 2026-11-02,
   Notizen 8 und 12: „Viel zu viel Roter und gelber text. Lieber alles mit
   mehr“). Gibt der Aufrufer keine Kurzfassung, steht der erste Satz da, wie
   in der Befundzeile (components/blattpruefer.tsx). **Gelb nur das Zeichen**,
   der Satz in gedaempfter Textfarbe wie dort (Notiz 5: „Viel zu viel gelber
   text“); ein schwerer Grund bleibt rot (#1375). */
export function Grundsatz({ text, mehr, schwer = false, verweise = [], ganz = false }: {
  text: string;
  mehr?: string;
  /* Der Satz steht ganz da, ohne „Mehr“ (#1650, Notizen 6, 6a und 7: „Mehr
     sollte es nicht geben“). Der Aufrufer gibt dafür schon die kurze
     Fassung. Bisher nur im Pruefbildschirm des Mietvertrags. */
  ganz?: boolean;
  schwer?: boolean;
  /* Woerter im Satz, die ihre Stelle auf dem Blatt zeigen (Testlauf
     2026-11-02, Notiz 9: „wo wir das ausgelesen haben“). Nur fuer Felder mit
     Fundstelle; ein Betrag, der nicht im Text steht, hat keine. */
  verweise?: { wort: string; zeigen: () => void }[];
}) {
  /* `mehr`: der ganze Satz, wenn `text` ihn kuerzt. „Mehr“ wie in der
     Befundzeile, nicht als Textknopf. */
  const [offen, setOffen] = useState(false);
  const [erster, rest] = ersterSatz(text);
  const kurz = mehr || ganz ? text : erster;
  const lang = ganz ? undefined : mehr ?? (rest ? text : undefined);
  const mitVerweisen = (satz: string) => {
    const da = verweise.filter((v) => satz.includes(v.wort));
    if (da.length === 0) return satz;
    const muster = new RegExp(`(${da.map((v) => v.wort.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
    return satz.split(muster).map((teil, i) => {
      const v = da.find((x) => x.wort === teil);
      return v ? (
        <button key={i} type="button" onClick={v.zeigen} className="text-navy underline underline-offset-4 cursor-pointer">
          {teil}
        </button>
      ) : teil;
    });
  };
  return (
    <p className={`mt-a2 flex items-start gap-a2 text-klein ${schwer ? "text-red" : "text-text/70"}`}>
      <IconDreieck groesse={16} className={`mt-[1px] shrink-0 ${schwer ? "" : "text-taupe"}`} />
      <span>
        {mitVerweisen(lang && offen ? lang : kurz)}
        {lang ? (
          <>
            {" "}
            <button
              type="button"
              onClick={() => setOffen(!offen)}
              aria-expanded={offen}
              className="text-klein text-navy underline-offset-4 hover:underline cursor-pointer"
            >
              {offen ? "Weniger" : "Mehr"}
            </button>
          </>
        ) : null}
      </span>
    </p>
  );
}
