"use client";

import { useRef, useState } from "react";
import type { Mieter, Mieterrolle, Mieterzeile, Vorschlagsmieter } from "@/app/anbindung";
import { Feld, Liste, PilleImFeld } from "./feld";
import { IconPlus } from "./icons";
import { zustandAusMessung } from "./blattpruefer";
import { Klarzeile } from "./klarzeile";

/* ===========================================================================
   Die weiteren Personen im Vertrag (ADR 0223, Issue #472 Teil 4b, aus #467).

   Der Vorschlag nennt alle Mieter in der Reihenfolge des Vertrags. Der erste
   steht wie bisher in der Zeile "Hauptmieter" oben, mit IBAN und Kontakt;
   hier stehen die uebrigen, vorbelegt als Mitmieter, zu aendern, zu
   entfernen und zu ergaenzen. Bis zu ADR 0223 ging der zweite Mieter beim
   Lesen verloren und kam nur als Zahl mit.

   Gleiche Woerter wie in der Erfassung (`mietverhaeltnisse-erfassung.tsx`):
   "Person 2", "Rolle", "Weitere Person im Vertrag".
   =========================================================================== */

const ROLLEN: { wert: Mieterrolle; text: string }[] = [
  { wert: "hauptmieter", text: "Hauptmieter" },
  { wert: "mitmieter", text: "Mitmieter" },
];

export type Personform = {
  /* `mieter.N` fuer eine gelesene Person (N ist ihre Stelle im Vorschlag),
     sonst eine eigene Kennung. Dient auch als Schluessel des Rahmens. */
  schluessel: string;
  vorname: string;
  nachname: string;
  rolle: Mieterrolle;
};

/* Die weiteren Personen, wie sie im Formular anfangen: alle ausser der
   ersten, mit der Rolle aus dem Vorschlag. */
export function weiterePersonen(mieter: readonly Vorschlagsmieter[] | undefined): Personform[] {
  return (mieter ?? []).slice(1).map((m, i) => ({
    schluessel: `mieter.${i + 2}`,
    vorname: m.vorname ?? "",
    nachname: m.nachname,
    rolle: m.rolle,
  }));
}

/* Was fehlt, bevor uebernommen werden kann. Der Server verlangt fuer jede
   Person Vor- und Nachnamen (lib/server/stammdaten.ts, `mietverhaeltnismaengel`). */
export function personenmaengel(weitere: readonly Personform[]): string[] {
  return weitere
    .map((p, i) => (p.vorname.trim() === "" || p.nachname.trim() === ""
      ? `Vor- oder Nachname von Person ${i + 2} fehlt — bitte unter „Weitere Personen im Vertrag“ eintragen oder die Person entfernen.`
      : null))
    .filter((s): s is string => s !== null);
}

/* Die Liste fuer `mietverhaeltnis.mieter`. Ohne weitere Personen keine: dann
   gilt `hauptmieter` wie bisher. Die erste Person ist immer Hauptmieter - so
   heisst ihre Zeile oben. */
export function mieterliste(haupt: Mieter, weitere: readonly Personform[]): Mieterzeile[] | undefined {
  if (weitere.length === 0) return undefined;
  return [
    { ...haupt, rolle: "hauptmieter" },
    ...weitere.map((p) => ({ vorname: p.vorname.trim(), nachname: p.nachname.trim(), rolle: p.rolle })),
  ];
}

export function WeiterePersonen({
  weitere,
  gelesen,
  zeigeFehler,
  aktiv,
  onWaehle,
  onAendern,
}: {
  weitere: Personform[];
  /* Der Vorschlag, fuer die Lesemarke an gelesenen Personen. */
  gelesen: readonly Vorschlagsmieter[];
  zeigeFehler: boolean;
  aktiv: string | null;
  onWaehle: (schluessel: string | null) => void;
  onAendern: (weitere: Personform[]) => void;
}) {
  /* Eine eigene Kennung je hinzugefuegter Person, fuer React und den Rahmen. */
  const neue = useRef(0);
  /* Wie in der Hauptliste des Pruefbildschirms (2026-10-02): eine klar
     gelesene und unveraenderte Person steht als fertige Zeile mit Haken und
     Stift da, jede andere steht als Feld mit "prüfen". Bestaetigt wird seit
     ADR 0274 beim Uebernehmen, nicht hier. Der Stift macht sie wieder auf. Bis dahin waren die Felder hier immer gruen - die Ampel
     faerbt jedes gefuellte Feld, wenn kein Ton aus dem Lesen mitkommt -,
     auch unter der Marke "prüfen". Rueckmeldung des Projektinhabers. */
  const [bearbeitet, setBearbeitet] = useState<ReadonlySet<string>>(() => new Set());
  const aendern = (schluessel: string, teil: Partial<Personform>) =>
    onAendern(weitere.map((p) => (p.schluessel === schluessel ? { ...p, ...teil } : p)));
  const quelle = (schluessel: string) => {
    const n = /^mieter\.(\d+)$/.exec(schluessel);
    return n ? gelesen[Number(n[1]) - 1] ?? null : null;
  };

  return (
    <div className="py-a3 border-b border-beige-32">
      <p className="text-klein font-medium text-text">Weitere Personen im Vertrag</p>
      {weitere.length === 0 ? (
        <p className="mt-a1 text-klein text-text/60">Der Vertrag nennt nur den Hauptmieter.</p>
      ) : null}
      {weitere.map((p, i) => {
        const m = quelle(p.schluessel);
        const ist = aktiv === p.schluessel;
        const zustand = m ? zustandAusMessung(m.nachname, m.sicherheit, m.verankert, m.fundstelle) : null;
        const unveraendert = m !== null && p.vorname === (m.vorname ?? "") && p.nachname === m.nachname && p.rolle === m.rolle;
        /* Der Ton aus dem Lesen, solange die Person noch die gelesene ist.
           Danach entscheidet die Ampel wie bei jedem Feld. */
        const ton = !unveraendert ? undefined
          : zustand === "klar" ? "erfolg" as const
            : zustand === "schwach" || zustand === "ohne_aussage" ? "pruefen" as const : undefined;
        const hatNamen = p.vorname.trim() !== "" && p.nachname.trim() !== "";
        const fertig = hatNamen
          && (!bearbeitet.has(p.schluessel) && unveraendert && zustand === "klar");
        const rolle = ROLLEN.find((r) => r.wert === p.rolle)?.text ?? "";
        return (
          /* Zur Stelle auf dem Blatt beim Zeigen und beim Fokus, seit
             "Seite N" an der Lesemarke weggefallen ist (2026-10-02). */
          <div
            key={p.schluessel}
            className={"mt-a3 -mx-a2 px-a2 rounded-[var(--radius-bedien)] uebergang-bedien " + (ist ? "bg-navy-08" : "")}
            onMouseEnter={() => onWaehle(m?.fundstelle ? p.schluessel : null)}
            onFocus={() => onWaehle(m?.fundstelle ? p.schluessel : null)}
          >
            {fertig ? (
              <div className="py-a2">
                <Klarzeile
                  beschriftung={`Person ${i + 2}`}
                  wert={`${p.vorname.trim()} ${p.nachname.trim()}, ${rolle}`}
                  bestaetigt={false}
                  onBearbeiten={() => setBearbeitet((b) => new Set(b).add(p.schluessel))}
                />
              </div>
            ) : (
            <>
            {/* "Entfernen" oben rechts, in einer Kopfzeile mit der Person.
                Bis zum 2026-10-02 stand es unten zwischen Marke und
                "Bestätigen". Rueckmeldung des Projektinhabers. */}
            <div className="mb-a1 flex items-center justify-between gap-a3">
              <p className="text-klein font-medium text-text">Person {i + 2}</p>
              <button
                type="button"
                onClick={() => onAendern(weitere.filter((x) => x.schluessel !== p.schluessel))}
                className="min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                aria-label={`Person ${i + 2} entfernen`}
              >
                Entfernen
              </button>
            </div>
            {/* Zwei Spalten und nicht drei: die Liste steht in der halben Breite
                neben dem Blatt, und zu dritt schnitt die Rolle ab. */}
            {/* „prüfen“ als Pille im Feld wie auf dem ganzen Pruefbildschirm
                (#1375); die Marke darunter ist entfallen. */}
            <PilleImFeld.Provider value={true}>
              <div className="grid gap-a3 tablet:grid-cols-2">
                <Feld
                  beschriftung={`Vorname von Person ${i + 2}`}
                  autoComplete="off"
                  value={p.vorname}
                  ton={ton}
                  fehler={zeigeFehler && p.vorname.trim() === "" ? "Der Vorname fehlt." : undefined}
                  onChange={(e) => aendern(p.schluessel, { vorname: e.target.value })}
                />
                {/* Eine Lesung, eine Pille: nur am Vornamen (Pruefung zu
                    #1375); Nachname und Rolle tragen den Rahmen. */}
                <PilleImFeld.Provider value={false}>
                  <Feld
                    beschriftung={`Nachname von Person ${i + 2}`}
                    autoComplete="off"
                    value={p.nachname}
                    ton={ton}
                    fehler={zeigeFehler && p.nachname.trim() === "" ? "Der Nachname fehlt." : undefined}
                    onChange={(e) => aendern(p.schluessel, { nachname: e.target.value })}
                  />
                  <Liste
                    beschriftung="Rolle"
                    moeglichkeiten={ROLLEN}
                    value={p.rolle}
                    ton={ton}
                    onChange={(e) => aendern(p.schluessel, { rolle: e.target.value as Mieterrolle })}
                  />
                </PilleImFeld.Provider>
              </div>
            </PilleImFeld.Provider>
            </>
            )}
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => {
          neue.current += 1;
          onAendern([...weitere, { schluessel: `neu.${neue.current}`, vorname: "", nachname: "", rolle: "mitmieter" }]);
        }}
        className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
      >
        <IconPlus groesse={16} />
        Weitere Person im Vertrag
      </button>
    </div>
  );
}
