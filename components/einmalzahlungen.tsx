"use client";

import { useState } from "react";
import { api, ApiFehler, type Vorschlagsbefund } from "@/app/anbindung";
import { Abschnitt } from "./schale";
import { Statusmarke } from "./status";
import { IconHaken } from "./icons";

/* ===========================================================================
   Die Frage, ob eine Zeile des Vertrags zur monatlichen Miete gehoert.
   ADR 0257, Issue #590.

   Zwei Hinweise des Kerns stellen sie:
   - `vertrag_einmalzahlung`: die Zeile traegt ein Wort wie "Abloese" und
     zaehlt deshalb nicht zur Miete. Der Vermieter kann widersprechen.
   - `vertrag_einmalzahlung_frage`: die Gesamtmiete geht genau ohne diese Zeile
     auf. Vorgeschlagen ist "einmalig".

   Beide haben dieselben zwei Antworten (`HINWEISANTWORTEN` in
   lib/beleg/hinweisantworten.ts): `einmalig` und `monatlich`. Die Antwort
   liegt am Server, am Hinweis (ADR 0256), und gilt in jedem Browser. Nur
   `monatlich` aendert etwas: die Zeile zaehlt dann wieder als Miete, und der
   Server rechnet die Summenprobe neu. Deshalb holt die Seite danach den
   Vorschlag neu (`onBeantwortet`).

   **Eigener Abschnitt, nicht an einer Zeile.** Eine Einmalzahlung steht nicht
   unter den mitvermieteten Sachen (ADR 0257): sie hat keine Zeile, an der der
   Hinweis stehen koennte. Ohne diesen Abschnitt erschien er gar nicht (ADR
   0251: ein Hinweis ohne Zeile erscheint nicht). Seit dem 2026-10-04.

   Wie jede Angabe des Pruefbildschirms (ADR 0251, 0267): offen mit
   "prüfen", beantwortet mit Haken. Die beiden Knoepfe ersetzen "Bestätigen" -
   "Bestätigen" allein saehe nicht, welche Antwort gemeint ist.
   =========================================================================== */

export type Einmalantwort = "einmalig" | "monatlich";

export const EINMALARTEN: ReadonlySet<string> = new Set(["vertrag_einmalzahlung", "vertrag_einmalzahlung_frage"]);

/* Der Text der Knoepfe. Kurz, weil die Frage im Satz darueber steht. */
const KNOPF: Record<Einmalantwort, string> = {
  einmalig: "Einmalig",
  monatlich: "Gehört zur Monatsmiete",
};

/* Was nach der Antwort an der Zeile steht. */
const ERGEBNIS: Record<Einmalantwort, string> = {
  einmalig: "einmalig, zählt nicht zur Miete",
  monatlich: "gehört zur Monatsmiete",
};

/* Die gespeicherte Antwort eines Hinweises, wenn sie eine der beiden ist. */
export function gespeicherteAntwort(b: Vorschlagsbefund): Einmalantwort | null {
  const a = b.antwort?.antwort;
  return a === "einmalig" || a === "monatlich" ? a : null;
}

export function Einmalzahlungen({
  belegId,
  befunde,
  onBeantwortet,
  nurLesen = false,
}: {
  belegId: string;
  /* Nur die beiden Arten oben; der Aufrufer filtert mit `EINMALARTEN`. */
  befunde: Vorschlagsbefund[];
  /* Nach einer gespeicherten Antwort: die Seite holt den Vorschlag neu. */
  onBeantwortet?: () => void | Promise<void>;
  /* Nach der Uebernahme: die Antwort steht da, aendern laesst sie sich nicht. */
  nurLesen?: boolean;
}) {
  /* Die Antwort bis zum naechsten Vorschlag, damit die Zeile sofort wechselt. */
  const [lokal, setLokal] = useState<Record<string, Einmalantwort>>({});
  const [laeuft, setLaeuft] = useState<string | null>(null);
  const [fehler, setFehler] = useState<Record<string, string>>({});

  if (befunde.length === 0) return null;

  async function antworte(b: Vorschlagsbefund, antwort: Einmalantwort) {
    if (!b.schluessel) return;
    const s = b.schluessel;
    setLaeuft(s);
    setFehler((f) => ({ ...f, [s]: "" }));
    try {
      await api().hinweisBeantworten(belegId, { schluessel: s, antwort });
      setLokal((l) => ({ ...l, [s]: antwort }));
      await onBeantwortet?.();
    } catch (f: unknown) {
      setFehler((x) => ({ ...x, [s]: f instanceof ApiFehler ? f.message : "Die Antwort konnte nicht gespeichert werden." }));
    } finally {
      setLaeuft(null);
    }
  }

  return (
    <Abschnitt
      titel="Einmalige Zahlungen"
      info="Eine einmalige Zahlung, etwa eine Ablöse oder eine Kaution, gehört nicht zur Monatsmiete. Gehört eine dieser Zeilen doch zur Miete, sagen Sie es hier."
      className="mt-a4"
    >
      <ul className="border-t border-beige-32">
        {befunde.map((b, i) => {
          const s = b.schluessel ?? `ohne-${i}`;
          const antwort = (b.schluessel ? lokal[b.schluessel] : undefined) ?? gespeicherteAntwort(b);
          const kannAntworten = !nurLesen && Boolean(b.schluessel) && (b.antworten?.length ?? 2) > 0;
          return (
            <li key={s} className="flex flex-col py-a3 border-b border-beige-32">
              <p className="text-fliess text-text">{b.text}</p>
              <div className="mt-a2 flex flex-wrap items-center justify-between gap-a2">
                {/* Beantwortet: kein zweiter Satz daneben - der gedrueckte Knopf
                    mit Haken sagt es. Nach der Uebernahme, ohne Knoepfe, steht
                    die Antwort als Text da. */}
                {antwort ? (
                  kannAntworten ? <span /> : (
                    <span className="inline-flex items-center gap-a1 text-klein text-text/70">
                      <span className="text-green">
                        <IconHaken groesse={16} />
                      </span>
                      {ERGEBNIS[antwort]}
                    </span>
                  )
                ) : (
                  <Statusmarke art="pruefen">prüfen</Statusmarke>
                )}
                {kannAntworten ? (
                  <span className="flex flex-wrap gap-a2">
                    {(["einmalig", "monatlich"] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        disabled={laeuft !== null}
                        aria-pressed={antwort === a}
                        onClick={() => void antworte(b, a)}
                        className={
                          "inline-flex items-center gap-a2 whitespace-nowrap rounded-full border px-a2 py-[3px] text-klein font-medium uebergang-bedien select-none "
                          + "disabled:cursor-not-allowed disabled:opacity-60 not-disabled:cursor-pointer active:scale-[0.98] "
                          + (antwort === a
                            ? "border-transparent bg-nebenknopf text-nebenknopf-text"
                            : "border-beige text-text hover:bg-beige-08")
                        }
                      >
                        {antwort === a ? <IconHaken groesse={16} className="shrink-0" /> : null}
                        {KNOPF[a]}
                      </button>
                    ))}
                  </span>
                ) : null}
              </div>
              {fehler[s] ? <p role="alert" className="mt-a1 text-klein text-red">{fehler[s]}</p> : null}
            </li>
          );
        })}
      </ul>
    </Abschnitt>
  );
}
