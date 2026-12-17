"use client";

import { useEffect, useId, useRef, useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { datum } from "@/app/anbindung/format";
import { feldStil } from "./feld";
import { IconLupe } from "./icons";
import { Textverweis } from "./knopf";
import { SUCHE_AB_ZEICHEN, type Suchtreffer } from "@/lib/vertrag";

/* ===========================================================================
   Die kleine Suche der Zentrale (#1610, Punkt 5; Testlauf 2026-11-09,
   Notizen 20 und 38): ein Familienname, eine Einheit oder ein Objekt, und
   der Treffer sagt, wo. Ein Mieter fuehrt zu den Mietverhaeltnissen seiner
   Einheit, eine Einheit ebenso, ein Objekt zur Objektseite.

   In der Zentrale unter dem Gruss und nicht in einer Kopfleiste: die
   Anwendung hat keine, nur die Seitenleiste, und die Frage („in welcher
   Einheit wohnt Familie …“) stellt sich dort, wo der Ueberblick steht.

   Gesucht wird am Server (`GET /api/suche`), nie im Browser; der Text der
   Dokumente gehoert nicht dazu (#1358).
   =========================================================================== */

const WARTEN_MS = 250;

/* Mieter und Einheit fuehren zu den Mietverhaeltnissen der Einheit, ein
   Objekt zur Objektseite. Der Rueckweg zur Zentrale haengt `Textverweis` an
   (ADR 0373). */
function ziel(t: Suchtreffer): string {
  const objekt = `/objekte/${encodeURIComponent(t.objekt_id)}`;
  return t.einheit_id ? `${objekt}/mietverhaeltnisse?einheit=${encodeURIComponent(t.einheit_id)}` : objekt;
}

function titel(t: Suchtreffer): string {
  if (t.art === "mieter") return t.mieter ?? "";
  if (t.art === "einheit") return t.einheit ?? "";
  return t.objekt;
}

function zusatz(t: Suchtreffer): string {
  if (t.art === "objekt") return t.anschrift;
  const ort = `${t.einheit ?? ""} · ${t.objekt}`;
  if (t.art === "einheit") return `${t.objekt} · ${t.anschrift}`;
  if (t.stand === "beendet") return `${ort} · ausgezogen zum ${datum(t.ende)}`;
  if (t.stand === "kuenftig") return `${ort} · ab ${datum(t.beginn)}`;
  return ort;
}

const ART_TEXT: Record<Suchtreffer["art"], string> = { mieter: "Mieter", einheit: "Einheit", objekt: "Objekt" };

export function SucheZentrale({ className = "" }: { className?: string }) {
  const id = useId();
  const [eingabe, setEingabe] = useState("");
  const [ergebnis, setErgebnis] = useState<{ fuer: string; treffer: Suchtreffer[]; mehr: boolean } | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [offen, setOffen] = useState(false);
  const huelle = useRef<HTMLDivElement>(null);

  const q = eingabe.trim();
  const lang = q.length >= SUCHE_AB_ZEICHEN;

  useEffect(() => {
    if (!lang) return;
    let aktiv = true;
    const zeit = setTimeout(() => {
      api()
        .sucheLesen(q)
        .then((r) => {
          if (!aktiv) return;
          setFehler(null);
          setErgebnis({ fuer: q, ...r });
        })
        .catch((e: unknown) => {
          if (!aktiv) return;
          setFehler(e instanceof ApiFehler ? e.message : "Die Suche hat nicht geantwortet.");
        });
    }, WARTEN_MS);
    return () => {
      aktiv = false;
      clearTimeout(zeit);
    };
  }, [q, lang]);

  /* Ein Klick neben die Suche schliesst die Liste; die Eingabe bleibt. */
  useEffect(() => {
    if (!offen) return;
    const weg = (e: PointerEvent) => {
      if (huelle.current && !huelle.current.contains(e.target as Node)) setOffen(false);
    };
    document.addEventListener("pointerdown", weg);
    return () => document.removeEventListener("pointerdown", weg);
  }, [offen]);

  const zeigen = offen && lang && (ergebnis !== null || fehler !== null);
  /* Waehrend getippt wird, bleibt die vorige Liste stehen, bis die neue da ist. */
  const aktuell = ergebnis;

  return (
    <div ref={huelle} role="search" className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">Mieter, Einheit oder Objekt suchen</label>
      <div className="relative flex items-center">
        <IconLupe groesse={18} className="pointer-events-none absolute left-a3 text-text/60" />
        <input
          id={id}
          type="search"
          autoComplete="off"
          placeholder="Mieter, Einheit oder Objekt"
          value={eingabe}
          aria-controls={`${id}-liste`}
          aria-expanded={zeigen}
          onChange={(e) => {
            setEingabe(e.target.value);
            setOffen(true);
          }}
          onFocus={() => setOffen(true)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOffen(false);
              if (!offen) setEingabe("");
            }
          }}
          className={`${feldStil} pl-[2.5rem]`}
        />
      </div>

      {zeigen ? (
        <div
          id={`${id}-liste`}
          className="glas glas-deckt glas-hebt absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-[60vh] overflow-y-auto rounded-[16px] p-a1"
        >
          {fehler ? (
            <p role="alert" className="px-a3 py-a2 text-klein text-red">{fehler}</p>
          ) : aktuell && aktuell.treffer.length === 0 ? (
            <p role="status" className="px-a3 py-a2 text-klein text-text/60">Kein Mieter, keine Einheit und kein Objekt zu „{aktuell.fuer}“.</p>
          ) : aktuell ? (
            <>
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-[2px]">
                {aktuell.treffer.map((t) => (
                  <li key={`${t.art}:${t.mietverhaeltnis_id ?? t.einheit_id ?? t.objekt_id}`}>
                    <Textverweis
                      href={ziel(t)}
                      rueckziel="/start"
                      onClick={() => setOffen(false)}
                      className="flex w-full items-baseline gap-a3 rounded-[12px] px-a3 py-a2 text-text! hover:no-underline! hover:bg-beige-08 active:bg-beige-16 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-navy"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{titel(t)}</span>
                        <span className="block truncate text-klein text-text/60">{zusatz(t)}</span>
                      </span>
                      <span className="shrink-0 text-klein text-text/60">{ART_TEXT[t.art]}</span>
                    </Textverweis>
                  </li>
                ))}
              </ul>
              {aktuell.mehr ? (
                <p className="px-a3 pt-a2 pb-a1 text-klein text-text/60">Es gibt weitere Treffer. Ein längerer Name grenzt die Liste ein.</p>
              ) : null}
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
