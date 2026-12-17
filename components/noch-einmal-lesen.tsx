"use client";

import { useState } from "react";
import { api, ApiFehler } from "@/app/anbindung";
import { uhrzeit } from "@/app/anbindung/format";
import { satzZu } from "@/lib/meldungen";
import { Knopf } from "./knopf";

/* Der Satz bei einem Ausfall des Lesedienstes (ADR 0420, #1321): der Server
   setzt ihn als `lesefehler`, wenn das letzte Lesen am Ausfall scheiterte. */
const AUSFALL_SATZ = satzZu("lesedienst_ausgefallen", {});

/* Was unter „konnte nicht gelesen werden“ steht. Bei einem Ausfall der Satz
   des Servers allein: der Rat „neu hochladen, entfernen, selbst eintragen“
   hilft dort nicht und entfaellt (#1321, Anzeige Punkt 5). Sonst der Rat der
   Seite. */
export function lesefehlerText(lesefehler: string | null, rat: string): string {
  return lesefehler === AUSFALL_SATZ ? AUSFALL_SATZ : rat;
}

/* Was „Wiederholen“ nach einer Absage sagt. Der Server antwortet sofort
   (ADR 0420): bei einem frischen Ausfall mit dessen Satz, waehrend einer
   laufenden Reihe mit dem naechsten Versuch. Ohne verwertbare Angabe ein
   eigener Satz. */
export function wiederholenAntwort(f: unknown): { satz: string; neuLaden: boolean } {
  if (!(f instanceof ApiFehler) || f.code === "serverfehler") return { satz: "Es ließ sich wieder nicht lesen.", neuLaden: false };
  const d = (f.daten ?? {}) as { kennung?: string; naechster_versuch?: string | null };
  if (d.kennung === "lesen_naechster_versuch" && d.naechster_versuch) {
    return { satz: `Das Dokument wird um ${uhrzeit(d.naechster_versuch)} Uhr noch einmal gelesen.`, neuLaden: true };
  }
  if (d.kennung === "lesen_laeuft") return { satz: f.message, neuLaden: true };
  return { satz: f.message, neuLaden: false };
}

/* "Wiederholen" (bis zum 2026-10-13 "Noch einmal lesen"; ADR 0334, Punkt 5,
   #1035) an einem Blatt, das auch nach den Wiederholungen nicht
   zu lesen war (ADR 0310, Punkt 5): ein neuer Anstoss beginnt eine neue Reihe
   von Versuchen. Steht in eigener Datei, damit Vertrag und Abrechnung denselben Knopf haben. */
export function NochEinmalLesen({ belegId, onGelesen }: { belegId: string; onGelesen: () => void | Promise<void> }) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  return (
    <div className="mt-a3">
      <Knopf
        art="sekundaer"
        groesse="klein"
        disabled={laeuft}
        onClick={async () => {
          setLaeuft(true);
          setFehler(null);
          try {
            await api().belegAuslesen(belegId);
            await onGelesen();
          } catch (f: unknown) {
            /* Nie laenger „Wird gelesen …“, als der Server arbeitet: er
               antwortet sofort, und der Satz sagt, wie es weitergeht. Liest
               er gerade oder gleich wieder, holt die Seite den Stand neu. */
            const a = wiederholenAntwort(f);
            setFehler(a.satz);
            if (a.neuLaden) await Promise.resolve(onGelesen()).catch(() => {});
          } finally {
            setLaeuft(false);
          }
        }}
      >
        {laeuft ? "Wird gelesen …" : "Wiederholen"}
      </Knopf>
      {fehler ? <p role="alert" className="mt-a2 text-klein">{fehler}</p> : null}
    </div>
  );
}

