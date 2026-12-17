"use client";

import { entferntMelden } from "./lesevorgang";
import { meldeEntfernt } from "./entfernt-hinweise";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiFehler, type Beleg } from "@/app/anbindung";
import { Knopf, Textknopf } from "./knopf";
import { Hinweis } from "./schale";
import { IconMuelleimer } from "./icons";
import { fassungensaetze } from "@/app/texte/freigegebene-fassungen";
import { useHandy } from "./handy";

/* ===========================================================================
   Ein Dokument entfernen, auf der Dokumentseite und auf der Rechnungsseite
   gleich. Seit dem 2026-10-05; vorher stand derselbe Ablauf zweimal da, und
   auf der Rechnungsseite in einer kaputten Form: dort fehlte das
   Zuruecknehmen, eine bestaetigte Rechnung bekam vom Server immer
   "Nehmen Sie die Bestaetigung zurueck", und in der Uebersicht einer
   geprueften Rechnung gab es den Knopf gar nicht (Rueckmeldung von Nico:
   "Ich kann Dokumente jeglicher Art nicht loeschen").

   **Erst zuruecknehmen, dann entfernen.** Der Server entfernt nur
   Unbestaetigtes (`entferneBeleg`, lib/server/belege.ts). Ein bestaetigtes
   Dokument nimmt der Baustein deshalb zuerst zurueck. Lehnt der Server das
   ab, steht sein Satz direkt unter dem Knopf.

   **Steht es in einer freigegebenen Abrechnung, haelt der Baustein an**
   (ADR 0287, Issue #674). Seitdem sperrt der Server das Zuruecknehmen nicht
   mehr, sondern nennt die Fassungen in der Antwort. Entfernen und
   wegnavigieren in einem Zug verschluckte diesen Hinweis; deshalb steht er
   zwischen den beiden Schritten, und erst "Trotzdem entfernen" entfernt.

   **Auch ein uebernommener Mietvertrag.** Bis zum 2026-10-05 bot die
   Dokumentseite ihn nicht an. Das Mietverhaeltnis bleibt aber stehen:
   `mietverhaeltnis.beleg_id` ist `on delete set null` (Migration 0038), "wer
   den eingescannten Vertrag wegwirft, wirft nicht das Mietverhaeltnis weg".
   Der Satz in der Rueckfrage sagt das.

   **In zwei Schritten**, wie auf der Objektseite: Entfernen holt nichts
   zurueck.
   =========================================================================== */

/* Was beim Entfernen mit dem Uebernommenen geschieht, je Art. */
function folgensatz(beleg: Pick<Beleg, "vom_nutzer_geprueft" | "dokumentart" | "kostenbeleg">): string {
  if (!beleg.vom_nutzer_geprueft) return "Die Datei wird entfernt. Das lässt sich nicht rückgängig machen.";
  if (beleg.dokumentart === "mietvertrag") {
    return "Nur die Datei wird entfernt. Das Mietverhältnis, das daraus übernommen wurde, bleibt bestehen.";
  }
  if (beleg.dokumentart === "eigene_abrechnung") {
    return "Die Abrechnung und ihre übernommenen Werte werden entfernt. Die bestätigte Umlagepraxis Ihres Objekts bleibt, wie sie ist.";
  }
  if (beleg.kostenbeleg) {
    return "Die Rechnung und ihre Kostenpositionen werden entfernt. In Abrechnungen, die noch Entwurf sind, fehlen sie danach.";
  }
  return "Die Datei und was daraus übernommen wurde, werden entfernt. Das lässt sich nicht rückgängig machen.";
}

export function DokumentEntfernen({
  beleg,
  nach,
  was = "Dokument",
  onEntfernt,
}: {
  beleg: Pick<Beleg, "id" | "name" | "vom_nutzer_geprueft" | "dokumentart" | "kostenbeleg">;
  /** Wohin es nach dem Entfernen geht. */
  nach: string;
  /** "Dokument" oder "Rechnung", fuer Knopf und Frage. */
  was?: "Dokument" | "Rechnung";
  /** Statt wegzugehen: die Seite bleibt, etwa die Sammelpruefung (#793). */
  onEntfernt?: () => void;
}) {
  const router = useRouter();
  const [fragt, setFragt] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Die Saetze zu freigegebenen Fassungen nach dem Zuruecknehmen; solange
     sie stehen, ist die Bestaetigung schon zurueckgenommen (ADR 0287). */
  const [fassungen, setFassungen] = useState<string[] | null>(null);
  /* Am Handy wird nichts entfernt (#1519): Dokumente nur ansehen. */
  const handy = useHandy();
  const artikel = was === "Rechnung" ? "diese" : "dieses";

  async function entfernen(trotzdem = false) {
    setLaeuft(true);
    setFehler(null);
    try {
      if (beleg.vom_nutzer_geprueft && !trotzdem) {
        const getroffen = await api().belegBestaetigungZuruecknehmen(beleg.id);
        if (getroffen.length > 0) {
          setFassungen(fassungensaetze(getroffen, "entfernen"));
          setLaeuft(false);
          return;
        }
      }
      const r = await api().belegEntfernen(beleg.id);
      /* Nicht mehr lesen, falls es noch in der Schlange steht (#658, B3). */
      entferntMelden(beleg.id);
      /* „‹Name› entfernt – Zurückholen“ (ADR 0330, #921); der Hinweis steht
         im Layout und überlebt den Wechsel auf `nach`. */
      meldeEntfernt(beleg.name, r.wiederherstellen);
      if (onEntfernt) onEntfernt();
      else router.push(nach);
    } catch (f: unknown) {
      /* Bis ADR 0287 kam hier `bereits_freigegeben`, sobald es am Haus eine
         freigegebene Abrechnung gab. Das Zuruecknehmen sperrt seitdem nicht
         mehr (Issue #674); es bleibt der Satz des Servers. */
      setFehler(f instanceof ApiFehler ? f.message : `${artikel === "diese" ? "Die" : "Das"} ${was} konnte nicht entfernt werden.`);
      setLaeuft(false);
    }
  }

  /* Der Knopf bleibt stehen, wenn die Rueckfrage aufgeht, und die
     Rueckfrage steht darunter ueber die ganze Breite (`basis-full`). Vorher
     trat sie an seine Stelle, und die Zeile daneben sprang um (Rueckmeldung
     von Nico vom 2026-10-08: "zerspringt der Screen"). */
  const knopf = (
    <Textknopf
      onClick={() => {
        if (fassungen) return;
        /* Ein nicht bestaetigtes Dokument ohne Rueckfrage: an ihre Stelle
           tritt der Hinweis mit „Zurückholen“ (ADR 0330, Punkt 6). Ein
           bestaetigtes fragt weiter, weil vorher die Bestaetigung
           zurueckgenommen wird. */
        if (!beleg.vom_nutzer_geprueft) { void entfernen(); return; }
        setFragt(!fragt);
        setFehler(null);
      }}
      disabled={laeuft || fassungen !== null}
      aria-expanded={fragt}
      className="inline-flex items-center gap-a2 text-klein text-text/70"
    >
      <IconMuelleimer groesse={14} className="relative -top-[0.5px]" />
      {was} entfernen
    </Textknopf>
  );

  if (handy) return null;
  if (!fragt) {
    /* Ohne Rueckfrage steht ein Fehler direkt unter dem Knopf. */
    return fehler ? (
      <>
        {knopf}
        <p role="alert" className="mt-a2 w-full basis-full text-klein text-red">{fehler}</p>
      </>
    ) : knopf;
  }

  if (fassungen) {
    return (
      <>
        {knopf}
        <Hinweis art="pruefen" titel="Steht in einer freigegebenen Abrechnung" className="mt-a3 w-full basis-full">
          {fassungen.map((satz, i) => <p key={i} className={i > 0 ? "mt-a2" : undefined}>{satz}</p>)}
          <p className="mt-a2">
            Die Bestätigung ist zurückgenommen. Behalten Sie {artikel === "diese" ? "die" : "das"} {was}, bestätigen Sie {artikel === "diese" ? "sie" : "es"} wieder.
          </p>
          {fehler ? <p role="alert" className="mt-a2 text-red">{fehler}</p> : null}
          <div className="mt-a3 flex flex-wrap gap-a3">
            <Knopf art="sekundaer" groesse="klein" onClick={() => void entfernen(true)} disabled={laeuft}>
              {laeuft ? "Wird entfernt …" : "Trotzdem entfernen"}
            </Knopf>
            {/* Neu laden: die Seite zeigt das Dokument dann als nicht mehr
                bestaetigt, wie es ist. */}
            <Textknopf onClick={() => window.location.reload()} disabled={laeuft}>
              Doch nicht
            </Textknopf>
          </div>
        </Hinweis>
      </>
    );
  }

  return (
    <>
      {knopf}
      <Hinweis art="pruefen" titel={`${artikel === "diese" ? "Diese" : "Dieses"} ${was} entfernen?`} className="mt-a3 w-full basis-full">
        {folgensatz(beleg)}
        {fehler ? <p role="alert" className="mt-a2 text-red">{fehler}</p> : null}
        <div className="mt-a3 flex flex-wrap gap-a3">
          <Knopf art="sekundaer" groesse="klein" onClick={() => void entfernen()} disabled={laeuft}>
            {laeuft ? "Wird entfernt …" : "Wirklich entfernen"}
          </Knopf>
          <Textknopf onClick={() => { setFragt(false); setFehler(null); }} disabled={laeuft}>
            Doch nicht
          </Textknopf>
        </div>
      </Hinweis>
    </>
  );
}
