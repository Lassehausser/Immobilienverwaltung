"use client";

import { Hinweis } from "./schale";
import { Textknopf } from "./knopf";
import type { Positionsaenderung } from "./positionstabelle";
import type { Abrechnung, Abrechnungsposition } from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";
import { doppelbefundText, offeneDoppelbefunde } from "@/app/texte/doppelbefund";

/* ===========================================================================
   Die Doppelbefunde einer Abrechnung, ueber der Positionstabelle.

   Zwei Positionen aus verschiedenen Belegen, die dieselbe Rechnung sein
   koennten (ADR 0130). Ein Kasten je Befund, in der Sorte "pruefen": ein
   Verdacht, keine Feststellung, keine Sperre (ADR 0155, `nur_auffaellig`).
   Je Position der Weg, sie herauszunehmen - derselbe Zugang, den die Tabelle
   darunter fuer "nicht umlagefaehig" benutzt. Ist eine der beiden heraus,
   ist nichts mehr doppelt, und der Kasten geht von selbst.

   Ein Baustein, weil die Positionstabelle an zwei Stellen steht und der
   Befund zu ihr gehoert. → Issue #285, ADR 0178
   =========================================================================== */

export function Doppelbefunde({
  abrechnung,
  laeuft,
  onAendern,
  className = "",
}: {
  abrechnung: Abrechnung;
  laeuft: boolean;
  onAendern: (position: Abrechnungsposition, aenderung: Positionsaenderung) => void;
  className?: string;
}) {
  const offen = offeneDoppelbefunde(abrechnung);
  if (offen.length === 0) return null;
  return (
    <div className={className}>
      {offen.map(({ befund, positionen }) => {
        const { titel, satz } = doppelbefundText(befund, positionen);
        return (
          <Hinweis key={befund.positionen.join("|")} art="pruefen" titel={titel} className="mb-a3">
            <p>{satz}</p>
            <ul className="mt-a2 divide-y divide-beige-32 border-y border-beige-32">
              {positionen.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-a4 gap-y-a1 py-a2">
                  <span className="min-w-0">
                    <span className="font-medium">{p.lieferant || "ohne Absender"}</span>
                    <span className="ml-a2 text-klein text-text/60">
                      {datum(p.leistungszeitraum_von)} – {datum(p.leistungszeitraum_bis)}, {betragEur(p.betrag_cent)}
                    </span>
                  </span>
                  <Textknopf disabled={laeuft} onClick={() => onAendern(p, { umlagefaehig: false })} className="text-klein">
                    Diese Position nicht umlegen
                  </Textknopf>
                </li>
              ))}
            </ul>
          </Hinweis>
        );
      })}
    </div>
  );
}
