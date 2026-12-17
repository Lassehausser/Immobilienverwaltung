"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { mitRueckziel } from "@/app/rueckziel";
import type { Finanzkennzahlen } from "@/app/anbindung";
import { betragEur } from "@/app/anbindung/format";

/* ===========================================================================
   Die Ausgaben eines Jahres: die Summe der Betriebskosten und wer sie trägt -
   die Mieter (umlagefähig) oder der Vermieter (nicht umlagefähig). Auf dem
   Start und in den Finanzen dieselbe Karte (2026-09-30). Seit ADR 0254 eine
   dritte Gruppe: noch nicht verteilt, solange eine Kostenzeile keinen
   Verteilerschluessel hat.

   Alle Beträge vom Server; die Breite des Balkens ist nur Zeichnung.
   Ohne Kosten keine Nullen, sondern der Weg zur ersten Rechnung.
   =========================================================================== */

export function AusgabenKarte({ k, className = "" }: { k: Finanzkennzahlen | null; className?: string }) {
  /* Rechnung hochladen oder pruefen ist ein Umweg vom Start oder aus den
     Finanzen: mit Rueckweg dorthin (ADR 0373, #1041). */
  const hier = usePathname();
  const g = k;
  return (
    <div className={`glas rounded-[var(--radius-behaelter)] p-a4 ${className}`}>
      {g && g.kostenGesamtCent === 0 ? (
        /* Ohne Kosten keine Nullen, sondern der Weg zur ersten Rechnung. */
        <>
          <p className="font-semibold">Noch keine Kosten erfasst</p>
          <p className="mt-a1 text-klein text-text/60">Hier steht, was das Jahr kostet, sobald Rechnungen geprüft sind.</p>
          <Link href={mitRueckziel("/belege/neu", hier)} className="mt-a3 inline-block text-klein font-semibold text-navy hover:underline underline-offset-4">
            Rechnung hinzufügen
          </Link>
        </>
      ) : g ? (
        <>
          <p className="zahlen text-h2 font-semibold leading-tight">{betragEur(g.kostenGesamtCent)}</p>
          <p className="mt-a1 text-klein text-text/60">Betriebskosten aus geprüften Rechnungen</p>
          {/* Drei Stuecke seit ADR 0254: umlagefaehig, noch nicht verteilt,
              und der Rest (nicht umlagefaehig) als Grund des Balkens. Die
              drei Summen ergeben zusammen die Gesamtsumme (#605, Punkt 4). */}
          <div aria-hidden="true" className="mt-a3 flex h-[8px] overflow-hidden rounded-full bg-beige">
            <span className="block h-full bg-navy" style={{ width: `${(g.kostenUmlagefaehigCent / g.kostenGesamtCent) * 100}%` }} />
            {g.kostenNochNichtVerteiltCent > 0 ? (
              <span className="block h-full bg-taupe" style={{ width: `${(g.kostenNochNichtVerteiltCent / g.kostenGesamtCent) * 100}%` }} />
            ) : null}
          </div>
          {/* Je Anteil eine eigene Zeile: Punkt und Name links, Betrag
              rechts in derselben Zeile. Nebeneinander gesetzt stand der
              Betrag der einen Zeile direkt vor dem Namen der anderen. */}
          <dl className="mt-a3 divide-y divide-beige-32">
            <div className="flex items-center gap-a2 py-a2">
              <span aria-hidden="true" className="size-[10px] shrink-0 rounded-full bg-navy" />
              <dt className="text-klein">Tragen die Mieter <span className="text-text/60">(umlagefähig)</span></dt>
              <dd className="ml-auto zahlen text-klein font-semibold">{betragEur(g.kostenUmlagefaehigCent)}</dd>
            </div>
            <div className="flex items-center gap-a2 py-a2">
              <span aria-hidden="true" className="size-[10px] shrink-0 rounded-full bg-beige" />
              {/* Nicht umlagefähig und nicht die Vermieterkosten: die
                  enthalten auch den Leerstandsanteil der umlagefähigen,
                  und die beiden Zeilen ergäben mehr als die Summe. */}
              <dt className="text-klein">Tragen Sie <span className="text-text/60">(nicht umlagefähig)</span></dt>
              <dd className="ml-auto zahlen text-klein font-semibold">{betragEur(g.kostenNichtUmlagefaehigCent)}</dd>
            </div>
            {/* Kosten ohne Verteilerschluessel (ADR 0254): weder Mieter noch
                Vermieter, bis die Abrechnung sie verteilt. Ohne diese Zeile
                ergaben die beiden darueber weniger als die Summe oben. */}
            {g.kostenNochNichtVerteiltCent > 0 ? (
              <div className="flex items-center gap-a2 py-a2">
                <span aria-hidden="true" className="size-[10px] shrink-0 rounded-full bg-taupe" />
                <dt className="text-klein">Noch nicht verteilt <span className="text-text/60">(ohne Verteilerschlüssel)</span></dt>
                <dd className="ml-auto zahlen text-klein font-semibold">{betragEur(g.kostenNochNichtVerteiltCent)}</dd>
              </div>
            ) : null}
          </dl>
          <Link href={mitRueckziel("/dokumente?art=rechnung", hier)} className="mt-a3 inline-block text-klein font-semibold text-navy hover:underline underline-offset-4">
            Alle Rechnungen ansehen
          </Link>
        </>
      ) : (
        <p className="text-klein text-text/60">Die Finanzen werden geladen …</p>
      )}
    </div>
  );
}
