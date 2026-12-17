"use client";

import { useState } from "react";
import { Abschnitt, Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { Feld, Liste } from "./feld";
import { api, ApiFehler, type Objekt, type Vorauszahlungsaenderung, type VorauszahlungsaenderungEingabe } from "@/app/anbindung";
import { betrag, centAus, datum } from "@/app/anbindung/format";
import { AENDERUNG_INFO, mietverhaeltnisNamen, vorauszahlungText } from "@/app/texte/vorauszahlungsaenderung";

/* ===========================================================================
   Die Aenderung der Vorauszahlung, die eine eigene Abrechnung ausspricht
   (ADR 0325, Issue #865): "ab der Mietzahlung fuer August 2025 von 200 EUR
   auf 240 EUR".

   Der Server rechnet aus, was daraus wird, und sagt es in `stand` und `satz`.
   Die Seite zeigt es und schickt beim Eintragen, was der Vermieter
   bestaetigt; erst dann entsteht die neue Stufe am Mietverhaeltnis. Tag und
   Betraege lassen sich vorher aendern. Ist kein Mietverhaeltnis klar
   (`aufgabe`), waehlt er eines aus denen des Hauses (`waehlbar`).

   Einen Knopf "nicht eintragen" gibt es nicht: dafuer hat der Server keinen
   Zustand (ADR 0325, offener Punkt).
   =========================================================================== */

export function VorauszahlungsaenderungAbschnitt({
  aenderung: v,
  objekte,
  className = "",
}: {
  aenderung: Vorauszahlungsaenderung;
  objekte: Objekt[] | null;
  className?: string;
}) {
  const namen = mietverhaeltnisNamen(objekte ?? []);
  const [aendern, setAendern] = useState(v.gilt_ab === null);
  const [giltAb, setGiltAb] = useState(v.gilt_ab ?? "");
  const [bk, setBk] = useState(v.neu.betriebskosten_cent === null ? "" : betrag(v.neu.betriebskosten_cent));
  const [hk, setHk] = useState(v.neu.heizkosten_cent === null ? "" : betrag(v.neu.heizkosten_cent));
  const [wahl, setWahl] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [eingetragenAb, setEingetragenAb] = useState<string | null>(null);

  if (eingetragenAb !== null || v.stand === "eingetragen") {
    return (
      <Hinweis art="erfolg" className={className}>
        {eingetragenAb !== null
          ? `Die neue Vorauszahlung ist ab dem ${datum(eingetragenAb)} am Mietverhältnis eingetragen.`
          : v.satz}
      </Hinweis>
    );
  }
  if (v.stand === "schon_erfasst") {
    return <Hinweis art="neutral" className={className}>{v.satz}</Hinweis>;
  }

  const ziel = v.stand === "vorschlag" ? v.mietverhaeltnis_id : wahl || null;

  async function eintragen() {
    if (!ziel) return;
    const eingabe: VorauszahlungsaenderungEingabe = { mietverhaeltnis_id: ziel };
    if (v.stand === "aufgabe") eingabe.von_hand = true;
    if (aendern) {
      if (!giltAb) {
        setFehler("Bitte geben Sie an, ab wann die neue Vorauszahlung gilt.");
        return;
      }
      const neuBk = bk.trim() === "" ? null : centAus(bk);
      const neuHk = hk.trim() === "" ? null : centAus(hk);
      if ((bk.trim() !== "" && neuBk === null) || (hk.trim() !== "" && neuHk === null)) {
        setFehler("Ein Betrag ist keine Zahl.");
        return;
      }
      eingabe.gilt_ab = giltAb;
      if (v.neu.betriebskosten_cent !== null || neuBk !== null) eingabe.betriebskosten_neu_cent = neuBk;
      if (v.neu.heizkosten_cent !== null || neuHk !== null) eingabe.heizkosten_neu_cent = neuHk;
    }
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().vorauszahlungsaenderungBestaetigen(v.beleg_id, eingabe);
      setEingetragenAb(r.gilt_ab);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die neue Vorauszahlung ließ sich nicht eintragen.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <Abschnitt titel="Neue Vorauszahlung" info={AENDERUNG_INFO} className={className}>
      <p className="text-fliess">{v.satz}</p>
      {v.stand === "vorschlag" && v.mietverhaeltnis_id ? (
        <p className="mt-a2 text-klein text-text/60">
          Mietverhältnis: {namen.get(v.mietverhaeltnis_id) ?? "aus der Abrechnung"}
          {v.bisher ? <> · bisher {vorauszahlungText(v.bisher)}</> : null}
        </p>
      ) : null}
      {v.hinweise.length > 0 ? (
        <ul className="mt-a2 flex flex-col gap-a1 text-klein text-taupe">
          {v.hinweise.map((h, i) => <li key={i}>{h}</li>)}
        </ul>
      ) : null}

      {/* Ohne Objekt gibt es nichts zu waehlen: vor der Uebernahme ohne
          Objekt am Dokument (ADR 0325, Folgen 2026-10-07). */}
      {v.stand === "aufgabe" && v.waehlbar.length === 0 ? (
        <p className="mt-a2 text-klein text-text/60">Das geht, sobald die Abrechnung einem Objekt zugeordnet ist.</p>
      ) : null}
      {v.stand === "aufgabe" && v.waehlbar.length > 0 ? (
        <div className="mt-a3">
          <Liste
            beschriftung="Mietverhältnis"
            moeglichkeiten={[{ wert: "", text: "Mietverhältnis wählen" }, ...v.waehlbar.map((id) => ({ wert: id, text: namen.get(id) ?? "Mietverhältnis" }))]}
            value={wahl}
            onChange={(e) => setWahl(e.target.value)}
          />
        </div>
      ) : null}

      {aendern ? (
        <div className="mt-a3 grid gap-a3 tablet:grid-cols-3">
          <Feld beschriftung="Gilt ab" type="date" value={giltAb} onChange={(e) => setGiltAb(e.target.value)} pflicht />
          <Feld beschriftung="Betriebskosten im Monat" inputMode="decimal" einheit="€" value={bk} onChange={(e) => setBk(e.target.value)} />
          <Feld beschriftung="Heizkosten im Monat" inputMode="decimal" einheit="€" value={hk} onChange={(e) => setHk(e.target.value)} />
        </div>
      ) : null}

      {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}

      {ziel || v.waehlbar.length > 0 ? (
        <div className="mt-a3 flex flex-wrap items-center justify-end gap-a4">
          {!aendern ? (
            <Textknopf onClick={() => setAendern(true)} disabled={laeuft} className="font-medium">
              Tag oder Beträge ändern
            </Textknopf>
          ) : null}
          <Knopf art="primaer" onClick={() => void eintragen()} disabled={laeuft || !ziel}>
            {laeuft ? "Wird eingetragen …" : "Neue Vorauszahlung eintragen"}
          </Knopf>
        </div>
      ) : null}
    </Abschnitt>
  );
}
