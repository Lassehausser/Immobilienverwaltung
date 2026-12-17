"use client";

import { useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import type { GebuendelterDoppelverdacht } from "@/lib/vertrag";
import { doppelverdachtText } from "@/app/texte/doppelverdacht";
import { betragEur, datum } from "@/app/anbindung/format";
import { Hinweis } from "./schale";
import { Knopf, Textverweis } from "./knopf";
import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";
import { NEBENEINANDER, duplikatSeite } from "./duplikat-weg";

/* ===========================================================================
   Der Doppelverdacht schon beim Oeffnen (Issue #795, ADR 0314).

   Bis zum 2026-10-07 kam er erst als Antwort auf das Bestaetigen: die
   Rechnung war dann schon gespeichert, und in der Sammelpruefung
   verschwand die Karte gleich danach. Seit #841 liefert die Liste ihn je
   Dokument (`Beleg.doppelverdacht`). Seit ADR 0365 (#1100) steht er an
   jedem unbestaetigten Exemplar, und `fruehere` nennt alle anderen, auch
   spaeter hochgeladene; der Feldname ist aelter.

   **Ein Kasten, nicht einer je frueherem Beleg** (Notiz 27: zwei fast
   gleiche Kaesten untereinander). Zur Kenntnis (ADR 0307, Stufe 3), keine
   Sperre (ADR 0130). Die Wege: den anderen ansehen, oder diese Rechnung
   gleich entfernen. "Beide behalten" hat am Server keinen Zustand (offener
   Punkt in ADR 0314) und steht deshalb nicht da: wer beide behaelt, prueft
   einfach weiter.

   Der Verweis auf die Duplikat-Seite (ADR 0367, Punkt 1) steht neben
   "Diese Rechnung entfernen", mit dem Wort `NEBENEINANDER`
   (components/duplikat-weg.ts). Ob "Den anderen ansehen" "Erstes Exemplar"
   heisst, ist offen (ADR 0367, Offene Punkte).
   =========================================================================== */

export function DoppelverdachtHinweis({
  verdacht,
  belegId,
  eigenerBetragCent = null,
  name = "Rechnung",
  onEntfernt,
  className = "",
}: {
  verdacht: GebuendelterDoppelverdacht;
  /* Der Betrag dieses Dokuments, wie der Server ihn liefert; fuer den Satz
     bei abweichendem Betrag (doppelverdachtText). */
  eigenerBetragCent?: number | null;
  /* Das Dokument, an dem der Hinweis steht. */
  belegId: string;
  /* Fuer den Hinweis „‹Name› entfernt – Zurückholen“ (ADR 0330). */
  name?: string;
  onEntfernt: () => void | Promise<void>;
  className?: string;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [erste] = verdacht.fruehere;
  if (!erste) return null;
  const einer = verdacht.fruehere.length === 1;

  async function entfernen() {
    setLaeuft(true);
    setFehler(null);
    try {
      const r = await api().belegEntfernen(belegId);
      entferntMelden(belegId);
      meldeEntfernt(name, r.wiederherstellen);
      await onEntfernt();
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Rechnung konnte nicht entfernt werden.");
      setLaeuft(false);
    }
  }

  return (
    <Hinweis
      art="neutral"
      titel={einer ? doppelverdachtText(erste, eigenerBetragCent).titel : `${verdacht.fruehere.length} ähnliche Dokumente zu diesem Objekt`}
      className={className}
    >
      {einer ? (
        <p>
          {doppelverdachtText(erste, eigenerBetragCent).satz}{" "}
          <Textverweis href={`/belege/${encodeURIComponent(erste.belegId)}`}>Den anderen ansehen</Textverweis>
        </p>
      ) : (
        <>
          <p>Zu diesem Objekt liegen weitere Dokumente vor, die wie diese Rechnung aussehen. Ist eines davon dieselbe Rechnung?</p>
          <ul className="mt-a2 flex flex-col gap-a1">
            {verdacht.fruehere.map((d) => (
              <li key={d.belegId} className="zahlen">
                {[d.lieferant, d.rechnungsdatum ? datum(d.rechnungsdatum) : null, betragEur(d.bruttobetragCent)].filter(Boolean).join(" · ")}{" "}
                <Textverweis href={`/belege/${encodeURIComponent(d.belegId)}`}>Ansehen</Textverweis>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="mt-a3 flex flex-wrap items-center gap-a3">
        <Knopf art="sekundaer" groesse="klein" onClick={() => void entfernen()} disabled={laeuft}>
          {laeuft ? "Wird entfernt …" : "Diese Rechnung entfernen"}
        </Knopf>
        <Textverweis href={duplikatSeite(belegId)} className="text-klein">
          {NEBENEINANDER}
        </Textverweis>
      </div>
      {fehler ? <p role="alert" className="mt-a2 text-red">{fehler}</p> : null}
    </Hinweis>
  );
}
