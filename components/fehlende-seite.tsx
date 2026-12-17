"use client";

import { useEffect, useRef, useState } from "react";
import { ACCEPT_ATTRIBUT, api, ApiFehler, type FehlendeSeite, type SeiteNachgereicht } from "@/app/anbindung";
import { Textknopf } from "./knopf";
import { IconDreieck, IconHaken, IconKreuz, IconWolke } from "./icons";

/* ===========================================================================
   Eine fehlende Seite am Dokument nachreichen (ADR 0446, #1464; Server mit
   #1470).

   Zwei Teile, Entwurf von Nico am 2026-10-30:
   - `FehlendeSeiteZeile`: erkennt der Server eine Luecke, eine ruhige Zeile
     ueber den Angaben, kein Kasten: Zeichen, sein Satz, „Nachreichen“ und das
     Kreuz zum Wegklicken. Weggeklickt merkt es sich der Server. Danach steht
     an derselben Stelle nur „Seite 4 ist angehängt.“
   - `SeiteNachreichen`: der Knopf, der immer da ist, still neben „entfernen“
     (Lasse, Festlegung 1).

   Was die Seite Neues bringt, zeigt nicht diese Zeile, sondern die Stelle,
   an der es eingetragen wird: am uebernommenen Vertrag die Karte
   „Nachgereichte Seite“ (#1379), an der Rechnung die Maske mit „prüfen“.
   =========================================================================== */

/* Wie oft hoechstens nachgelesen wird, wie nach dem Zusammenfuegen. */
const NACHLESEN_HOECHSTENS = 6;

/* Der Satz nach dem Nachreichen. Die Nummer ist die Stelle des neuen
   Blattes in der Reihe, die der Server liefert; gerechnet wird nichts. */
export function angehaengtSatz(r: Pick<SeiteNachgereicht, "blaetter" | "beleg_id">): string {
  const stelle = r.blaetter.indexOf(r.beleg_id);
  return stelle >= 0 ? `Seite ${stelle + 1} ist angehängt.` : "Die Seite ist angehängt.";
}

/* Hochladen, anhaengen und, wenn der Server es sagt, am Kopf nachlesen.
   Liefert den Satz fuer die Zeile, oder wirft den Satz des Fehlers. */
async function reicheNach(belegId: string, datei: File): Promise<{ satz: string; hinweise: string[] }> {
  const r = await api().belegNachreichen(belegId, datei);
  if (r.nachzulesen) {
    for (let runde = 0; runde < NACHLESEN_HOECHSTENS; runde++) {
      try {
        const a = await api().belegAuslesen(r.kopf_id);
        if (!a.noch_nachzulesen) break;
      } catch {
        /* Scheitert das Lesen, steht das Dokument danach mit seinem Grund da. */
        break;
      }
    }
  }
  return { satz: angehaengtSatz(r), hinweise: r.hinweise.map((h) => h.text) };
}

/* Die Dateiwahl hinter einem Knopf. `onFertig` bekommt den Satz. */
function useNachreichen(belegId: string, onFertig: (satz: string, hinweise: string[]) => void) {
  const eingabe = useRef<HTMLInputElement>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function gewaehlt(datei: File | undefined) {
    if (!datei) return;
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await reicheNach(belegId, datei);
      onFertig(r.satz, r.hinweise);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Seite ließ sich nicht nachreichen.");
    } finally {
      setLaeuft(false);
      if (eingabe.current) eingabe.current.value = "";
    }
  }

  const feld = (
    <input
      ref={eingabe}
      type="file"
      accept={ACCEPT_ATTRIBUT}
      className="sr-only"
      tabIndex={-1}
      aria-hidden="true"
      onChange={(e) => void gewaehlt(e.target.files?.[0])}
    />
  );
  return { feld, laeuft, fehler, waehlen: () => eingabe.current?.click() };
}

/* Der stille Knopf, immer da (Festlegung 1). */
export function SeiteNachreichen({
  belegId,
  onNachgereicht,
  className = "",
}: {
  belegId: string;
  onNachgereicht: (satz: string, hinweise: string[]) => void;
  className?: string;
}) {
  const n = useNachreichen(belegId, onNachgereicht);
  return (
    <span className={"inline-flex flex-col " + className}>
      {n.feld}
      <Textknopf onClick={n.waehlen} disabled={n.laeuft} className="inline-flex items-center gap-a2 text-klein text-text/70">
        <IconWolke groesse={15} />
        {n.laeuft ? "Wird nachgereicht …" : "Seite nachreichen"}
      </Textknopf>
      {n.fehler ? <span className="text-klein text-red">{n.fehler}</span> : null}
    </span>
  );
}

/* Die Zeile ueber den Angaben: der Hinweis des Servers, oder nach dem
   Nachreichen der Satz `satz`. Ohne beides steht nichts da. */
export function FehlendeSeiteZeile({
  belegId,
  satz,
  hinweise = [],
  onNachgereicht,
  className = "",
}: {
  belegId: string;
  /* „Seite 4 ist angehängt.“ – von der Seite gehalten, weil sie danach neu laedt. */
  satz: string | null;
  /* Was gegen die Stelle spricht (`DokumenteVerbunden.hinweise`), je ein Satz. */
  hinweise?: string[];
  onNachgereicht: (satz: string, hinweise: string[]) => void;
  className?: string;
}) {
  const [hinweis, setHinweis] = useState<FehlendeSeite["hinweis"]>(null);
  /* Fehlt nur, was fuer die Abrechnung nicht noetig ist (ADR 0513, #1746):
     ein leiser Satz, ohne „pruefen“, ohne Nachreichen und Wegklicken. */
  const [entbehrlich, setEntbehrlich] = useState<FehlendeSeite["entbehrlich"]>(undefined);
  const [wegFehler, setWegFehler] = useState<string | null>(null);
  const n = useNachreichen(belegId, onNachgereicht);

  useEffect(() => {
    let lebt = true;
    api().belegFehlendeSeite(belegId)
      .then((r) => { if (lebt) { setHinweis(r.hinweis); setEntbehrlich(r.entbehrlich); } })
      .catch(() => { if (lebt) { setHinweis(null); setEntbehrlich(undefined); } });
    return () => { lebt = false; };
  }, [belegId, satz]);

  async function wegklicken() {
    if (!hinweis) return;
    const weg = hinweis;
    setHinweis(null);
    setWegFehler(null);
    try {
      await api().belegFehlendeSeiteWegklicken(belegId, weg.schluessel);
    } catch (f) {
      /* Schon erledigt: dann ist die Luecke nicht mehr dieselbe, und der
         Hinweis bleibt weg. */
      if (f instanceof ApiFehler && f.code === "frage_erledigt") return;
      setHinweis(weg);
      setWegFehler(f instanceof ApiFehler ? f.message : "Der Hinweis ließ sich nicht wegklicken.");
    }
  }

  if (satz) {
    return (
      <div className={"flex flex-col gap-a1 " + className}>
        <p className="flex items-center gap-a2 text-fliess">
          <IconHaken groesse={16} className="shrink-0 text-green" />
          {satz}
        </p>
        {hinweise.map((h) => <p key={h} className="text-klein text-text/70">{h}</p>)}
      </div>
    );
  }
  if (!hinweis) {
    return entbehrlich ? <p className={"text-klein text-text/70 " + className}>{entbehrlich.text}</p> : null;
  }

  return (
    <div className={"flex flex-col gap-a1 " + className}>
      {n.feld}
      <div className="flex items-center gap-a3 border-b border-beige-32 pb-a3">
        <IconDreieck groesse={16} className="shrink-0 text-taupe" />
        <span className="min-w-0 flex-1 text-fliess">{hinweis.text}</span>
        <Textknopf kompakt onClick={n.waehlen} disabled={n.laeuft}>
          {n.laeuft ? "Wird nachgereicht …" : "Nachreichen"}
        </Textknopf>
        <Textknopf kompakt onClick={() => void wegklicken()} aria-label="Hinweis wegklicken" className="text-text/50">
          <IconKreuz groesse={16} />
        </Textknopf>
      </div>
      {n.fehler ?? wegFehler ? <p className="text-klein text-red">{n.fehler ?? wegFehler}</p> : null}
    </div>
  );
}
