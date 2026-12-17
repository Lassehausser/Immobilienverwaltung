"use client";

import { useEffect, useState } from "react";
import { api, ApiFehler, type Nachtrag, type Nachtragsergaenzung } from "@/app/anbindung";
import { betragEur, datum } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { Statusmarke } from "./status";
import type { Rahmen } from "./blattpruefer";

/* ===========================================================================
   Der Nachtrag einer nachgereichten Seite an einem uebernommenen
   Mietvertrag (ADR 0435, #1379; Server mit #1414 und #1419).

   Was die Seite traegt und am Mietverhaeltnis fehlt, steht mit „prüfen“ da
   und wird mit „Übernehmen“ eingetragen, nicht mit einem eigenen Haekchen
   (Regel 9, Lasse an #1379). Wer eine Angabe nicht will, nimmt sie mit
   „Nicht eintragen“ heraus. Was anders ist als am Mietverhaeltnis, steht nur
   als Hinweis da; geaendert wird es ueber das Mietverhaeltnis.

   Wird nichts gewaehlt und trotzdem uebernommen, ist der Nachtrag erledigt
   und erscheint nicht wieder (Lasse an #1379, „Worauf achten“).
   =========================================================================== */

const NAME: Record<string, string> = {
  kaution_cent: "Kaution",
  vorauszahlung_betriebskosten_cent: "Vorauszahlung Betriebskosten",
  vorauszahlung_heizkosten_cent: "Vorauszahlung Heizkosten",
  kaltmiete_cent: "Kaltmiete je Monat",
  beginn: "Mietbeginn",
  ende: "Mietende",
};

/* Ein Wert so, wie er dasteht: Betraege in Euro, Daten als TT.MM.JJJJ. Nur
   Darstellung, kein Rechnen. Exportiert fuer den Test. */
export function nachtragswert(feld: string, wert: number | string | null): string {
  if (wert === null || wert === "") return "nichts";
  if (feld.endsWith("_cent")) return betragEur(Number(wert));
  return datum(String(wert));
}

/* Die Rahmen auf dem Blatt, je Angabe einer, mit dem Schluessel der Zeile. */
export function nachtragsrahmen(n: Nachtrag): Rahmen[] {
  return [
    ...n.ergaenzungen.map((e) => ({ schluessel: `nachtrag:${e.feld}`, beschriftung: NAME[e.feld] ?? e.feld, seite: e.fundstelle.seite, kasten: e.fundstelle.kasten, zustand: "schwach" as const })),
    ...n.abweichungen.map((a) => ({ schluessel: `abweichung:${a.feld}`, beschriftung: NAME[a.feld] ?? a.feld, seite: a.fundstelle.seite, kasten: a.fundstelle.kasten, zustand: "schwach" as const })),
  ];
}

export function NachtragKarte({
  belegId,
  aktiv,
  onAktiv,
  onRahmen,
  onErledigt,
  className = "",
}: {
  belegId: string;
  aktiv: string | null;
  onAktiv: (schluessel: string | null) => void;
  /* Die Rahmen fuer das Blatt der Seite; leer, solange nichts offen ist. */
  onRahmen: (rahmen: Rahmen[]) => void;
  /* Mit dem Satz, was eingetragen ist: die Seite zeigt ihn, denn sie laedt
     danach neu, und diese Karte faellt weg. */
  onErledigt: (satz: string) => void;
  className?: string;
}) {
  const [nachtrag, setNachtrag] = useState<Nachtrag | null>(null);
  const [aus, setAus] = useState<ReadonlySet<Nachtragsergaenzung>>(new Set());
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let lebt = true;
    api().belegNachtrag(belegId)
      .then((n) => {
        if (!lebt) return;
        setNachtrag(n);
        onRahmen(n.offen ? nachtragsrahmen(n) : []);
      })
      .catch(() => { if (lebt) onRahmen([]); });
    return () => { lebt = false; };
    // Einmal je Dokument; `onRahmen` ist je Zeichnen eine neue Funktion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [belegId]);

  if (!nachtrag?.offen) return null;

  const gewaehlt = nachtrag.ergaenzungen.map((e) => e.feld).filter((f) => !aus.has(f));

  async function uebernehmen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().belegNachtragEintragen(belegId, gewaehlt);
      const namen = r.eingetragen.map((f) => NAME[f] ?? f);
      onRahmen([]);
      onErledigt(namen.length === 0
        ? "Übernommen. Am Mietverhältnis ist nichts dazugekommen."
        : `Übernommen. Am Mietverhältnis eingetragen: ${namen.join(", ")}.`);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Der Nachtrag konnte nicht übernommen werden.");
    } finally {
      setLaeuft(false);
    }
  }

  const zeile = (schluessel: string) => ({
    onMouseEnter: () => onAktiv(schluessel),
    onFocus: () => onAktiv(schluessel),
    className: "flex flex-wrap items-center gap-a3 py-a2 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien "
      + (aktiv === schluessel ? "bg-navy-08" : "hover:bg-beige-08"),
  });

  return (
    <Hinweis art="pruefen" titel="Nachgereichte Seite" className={className}>
      <p>
        {nachtrag.ergaenzungen.length > 0
          ? "Auf der angehängten Seite steht, was am Mietverhältnis noch fehlt. Was übernommen ist, bleibt."
          : "Die angehängte Seite ergänzt nichts. Was übernommen ist, bleibt."}
      </p>
      {nachtrag.ergaenzungen.length > 0 ? (
        <ul className="mt-a3 border-t border-beige-32" onMouseLeave={() => onAktiv(null)}>
          {nachtrag.ergaenzungen.map((e) => {
            const schluessel = `nachtrag:${e.feld}`;
            const raus = aus.has(e.feld);
            return (
              <li key={e.feld} {...zeile(schluessel)}>
                <span className="min-w-0 flex-1">
                  <span className="block text-klein text-text/70">{NAME[e.feld] ?? e.feld}</span>
                  <span className={"block zahlen " + (raus ? "line-through text-text/40" : "")}>{nachtragswert(e.feld, e.wert)}</span>
                </span>
                {raus ? null : <Statusmarke art="pruefen">prüfen</Statusmarke>}
                <Textknopf
                  className="text-klein"
                  onClick={() => setAus((a) => {
                    const n = new Set(a);
                    if (n.has(e.feld)) n.delete(e.feld); else n.add(e.feld);
                    return n;
                  })}
                >
                  {raus ? "Doch eintragen" : "Nicht eintragen"}
                </Textknopf>
              </li>
            );
          })}
        </ul>
      ) : null}
      {nachtrag.abweichungen.length > 0 ? (
        <ul className="mt-a3 flex flex-col" onMouseLeave={() => onAktiv(null)}>
          {nachtrag.abweichungen.map((a) => {
            const schluessel = `abweichung:${a.feld}`;
            return (
              <li key={a.feld} {...zeile(schluessel)}>
                <span className="text-klein">
                  {NAME[a.feld] ?? a.feld}: auf der Seite {nachtragswert(a.feld, a.auf_der_seite)}, am Mietverhältnis{" "}
                  {nachtragswert(a.feld, a.am_mietverhaeltnis)}. Ändern Sie es am Mietverhältnis, wenn die Seite gilt.
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}
      <div className="mt-a4 flex justify-end">
        <Knopf art="primaer" onClick={uebernehmen} disabled={laeuft}>
          {laeuft ? "Wird übernommen …" : "Übernehmen"}
        </Knopf>
      </div>
    </Hinweis>
  );
}
