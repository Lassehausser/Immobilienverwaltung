"use client";

import { useState } from "react";
import { api, ApiFehler, type Finanzuebersicht, type MieteNichtBestaetigt, type UnbestaetigterVertrag } from "@/app/anbindung";
import { centAus, datum } from "@/app/anbindung/format";
import { Feld } from "./feld";
import { Knopf, Textknopf, Textverweis } from "./knopf";

/* ===========================================================================
   Gezahlte Miete bestaetigen, ohne Bankanbindung (ADR 0399; #702).

   Je Haus eine dezente Zeile „Miete <Jahr> noch nicht bestätigt“, kein
   Fenster und keine Sperre. Aufgeklappt je Mietverhaeltnis „Vollständig
   gezahlt“ (im laufenden Jahr „Bis heute vollständig“) oder ein Betrag in
   Euro, gesendet in Cent. Nie beides zugleich. Die Antwort sind die Finanzen
   des Jahres; die Seite ersetzt damit ihren Stand. Gerechnet wird am Server.

   Dazu die Mietverhaeltnisse aus einem Vertrag, den noch kein Mensch
   bestaetigt hat (ADR 0398, Punkt 3), mit dem Weg zum Vertrag.

   PLATZHALTER fuer alle Saetze (ADR 0334).
   =========================================================================== */

export type Mietgruppe = {
  objektId: string;
  bezeichnung: string;
  jahrBezeichnung: string;
  /** Bis wohin „vollständig“ jetzt gilt (`miete_bestaetigung_bis`), und das Ende des Zeitraums. */
  bis: string | null;
  zeitraumBis: string;
  liste: readonly MieteNichtBestaetigt[];
};

const nameVon = (m: { einheit: string; mieter: string | null }) => [m.einheit, m.mieter].filter(Boolean).join(", ");

export function MieteBestaetigen({ gruppen, jahr, onAntwort }: { gruppen: readonly Mietgruppe[]; jahr: number; onAntwort: (d: Finanzuebersicht) => void }) {
  const mit = gruppen.filter((g) => g.liste.length > 0);
  if (mit.length === 0) return null;
  return (
    <ul className="mt-a4 flex flex-col gap-a2">
      {mit.map((g) => <Gruppe key={g.objektId} g={g} jahr={jahr} mehrere={mit.length > 1} onAntwort={onAntwort} />)}
    </ul>
  );
}

function Gruppe({ g, jahr, mehrere, onAntwort }: { g: Mietgruppe; jahr: number; mehrere: boolean; onAntwort: (d: Finanzuebersicht) => void }) {
  const [offen, setOffen] = useState(false);
  return (
    <li className="rounded-[16px] bg-beige-08 px-a3 py-a2 text-klein">
      <div className="flex flex-wrap items-center justify-between gap-a2">
        <span>
          Miete {g.jahrBezeichnung} noch nicht bestätigt{mehrere ? `, ${g.bezeichnung}` : ""}
          {g.liste.length > 1 ? ` (${g.liste.length} Mietverhältnisse)` : ""}
        </span>
        <Textknopf onClick={() => setOffen((x) => !x)} aria-expanded={offen} kompakt className="text-klein">
          {offen ? "Schließen" : "Bestätigen"}
        </Textknopf>
      </div>
      {offen ? (
        <ul className="mt-a2 flex flex-col divide-y divide-beige-32">
          {g.liste.map((m) => <Zeile key={m.mietverhaeltnis_id} m={m} g={g} jahr={jahr} onAntwort={onAntwort} />)}
        </ul>
      ) : null}
    </li>
  );
}

function Zeile({ m, g, jahr, onAntwort }: { m: MieteNichtBestaetigt; g: Mietgruppe; jahr: number; onAntwort: (d: Finanzuebersicht) => void }) {
  const [betrag, setBetrag] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Steht die Grenze vor dem Ende des Zeitraums, laeuft das Jahr noch. */
  const laufend = g.bis !== null && g.bis < g.zeitraumBis;

  async function schicke(eingabe: { vollstaendig: true } | { betrag_cent: number }) {
    setLaeuft(true);
    setFehler(null);
    try {
      onAntwort(await api().mieteBestaetigen(g.objektId, jahr, { mietverhaeltnis_id: m.mietverhaeltnis_id, ...eingabe }));
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Bestätigung wurde nicht gespeichert.");
    } finally {
      setLaeuft(false);
    }
  }

  const cent = centAus(betrag);
  return (
    <li className="flex flex-col gap-a2 py-a2 first:pt-0 last:pb-0">
      <span>
        {nameVon(m)}
        {m.bestaetigt_bis ? `, bestätigt bis ${datum(m.bestaetigt_bis)}` : ""}
      </span>
      <div className="flex flex-wrap items-end gap-a3">
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft || g.bis === null} onClick={() => void schicke({ vollstaendig: true })}>
          {laufend ? "Bis heute vollständig" : "Vollständig gezahlt"}
        </Knopf>
        <Feld beschriftung="Oder eingegangen" inputMode="decimal" einheit="€" value={betrag} onChange={(e) => setBetrag(e.target.value)} />
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft || cent === null} onClick={() => cent !== null && void schicke({ betrag_cent: cent })}>
          Betrag speichern
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="text-klein text-red">{fehler}</p> : null}
    </li>
  );
}

/** Mietverhaeltnisse aus einem ungeprueften Vertrag, mit dem Weg zum Vertrag. */
export function VertraegeUngeprueft({ liste }: { liste: readonly UnbestaetigterVertrag[] }) {
  if (liste.length === 0) return null;
  return (
    <div className="mt-a4 rounded-[16px] bg-beige-08 px-a3 py-a2 text-klein">
      <p>{liste.length === 1 ? "Ein Vertrag ist noch nicht geprüft; er zählt im Soll mit." : `${liste.length} Verträge sind noch nicht geprüft; sie zählen im Soll mit.`}</p>
      <ul className="mt-a1 flex flex-col gap-a1">
        {liste.map((v) => (
          <li key={v.mietverhaeltnis_id}>
            <Textverweis rueckziel="hier" href={`/dokumente/${encodeURIComponent(v.beleg_id)}`} className="text-klein">
              {nameVon(v)}
            </Textverweis>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Die Gruppe eines Hauses aus seinen Finanzen. */
export function mietgruppeVon(
  o: { objekt_id: string; bezeichnung: string; jahr_bezeichnung?: string; zeitraum_bis: string; miete_bestaetigung_bis?: string | null; miete_nicht_bestaetigt?: MieteNichtBestaetigt[] },
  jahr: number,
): Mietgruppe {
  return {
    objektId: o.objekt_id, bezeichnung: o.bezeichnung, jahrBezeichnung: o.jahr_bezeichnung ?? String(jahr),
    bis: o.miete_bestaetigung_bis ?? null, zeitraumBis: o.zeitraum_bis, liste: o.miete_nicht_bestaetigt ?? [],
  };
}
