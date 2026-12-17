"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/app/anbindung";
import { Karte } from "@/components/schale";
import { Knopf } from "@/components/knopf";
import { IconHaken } from "@/components/icons";
import { useLesevorgang } from "@/components/lesevorgang";
import { anzahl } from "@/app/anbindung/format";
import { EINRICHTUNG_ZULETZT, WIEDEREINSTIEG_MARKE } from "@/components/seitenrahmen";
import { spaeterSeite } from "@/app/spaeter-seite";

/* Die Seite hinter "Spaeter weitermachen" (ADR 0124).

   Sie sagt drei Dinge und sonst nichts: der Stand ist gespeichert, der Tab
   darf zu, die Anmeldung fuehrt zurueck. Kein Abmelden - der Vertrag fuehrt
   keins, und aufhoeren heisst nicht abmelden. Kein Dialog, sondern eine
   Seite: der Vermieter schliesst danach das Fenster, und eine Seite wartet
   auf nichts.

   "Weitermachen" fuehrt auf die Seite zurueck, von der "Spaeter weitermachen"
   gedrueckt wurde - der Rahmen merkt sie sich im sessionStorage, und seit
   #617 (#1150) der Server, falls der Tab sie nicht mehr kennt. Bis zum
   2026-09-19 ging es ueber die Startseite, und die kennt nur die Stationen
   (ADR 0112, #169): wer beim Pruefen aufhoerte, landete bei "Haeuser", und
   wer die Einrichtung schon abgeschlossen hatte, in der Anwendung.
   Rueckmeldung des Projektinhabers. Fehlt die Merkung - anderer Tab, kein
   Speicher -, bleibt die Startseite der Weg.

   Wie fertig/page.tsx haengt sie nicht am Seitenrahmen - der truege sonst
   den Verweis, der hierher fuehrt. */
export default function Spaeter() {
  const router = useRouter();
  /* Laeuft noch ein Lesen, stimmt "Sie koennen dieses Fenster jetzt
     schliessen" nicht: das Lesen steht im Browser und bricht mit dem Fenster
     ab (components/lesevorgang.tsx, Issue #311). Seit dem 2026-10-05. */
  const lesen = useLesevorgang();
  const offen = lesen.stufe !== null ? Math.max(lesen.von - lesen.fertig, 0) : 0;

  /* "Spaeter weitermachen" geklickt, mit der Seite, von der es kam (Issue
     #617): fuer Testlaeufe. Einmal, haelt nichts auf. */
  const vermerkt = useRef(false);
  useEffect(() => {
    if (vermerkt.current) return;
    vermerkt.current = true;
    let von: string | null = null;
    try { von = sessionStorage.getItem(EINRICHTUNG_ZULETZT); } catch { /* ohne Speicher keine Seite */ }
    if (von && von.startsWith("/einrichtung/") && von !== "/einrichtung/spaeter") {
      void api().einrichtungVermerken({ art: "spaeter_weitermachen", seite: von }).catch(() => {});
    }
  }, []);

  /* Weitermachen: zuerst die Seite aus diesem Tab, sonst die, die der
     Server gemerkt hat (#617, #1150; etwa nach einem neuen Tab), sonst die
     Startseite. */
  async function weitermachen() {
    let ziel: string | null = null;
    try {
      const zuletzt = sessionStorage.getItem(EINRICHTUNG_ZULETZT);
      if (zuletzt && zuletzt.startsWith("/einrichtung/") && zuletzt !== "/einrichtung/spaeter") ziel = zuletzt;
    } catch {
      /* ohne Speicher weiter unten */
    }
    if (ziel === null) ziel = await api().einrichtungsstandLaden().then(spaeterSeite).catch(() => null);
    if (ziel !== null) {
      /* Der Zielschritt sagt es einmal: "Weiter, wo Sie aufgehoert haben". */
      try { sessionStorage.setItem(WIEDEREINSTIEG_MARKE, "1"); } catch { /* dann ohne Hinweis */ }
    }
    router.push(ziel ?? "/");
  }

  return (
    <main className="min-h-dvh bg-beige-08 px-a4 py-a6 tablet:px-a6 tablet:py-a7">
      <div className="mx-auto w-full max-w-[680px] auftritt">
        <Karte>
          <p className="flex items-center gap-a2 text-klein text-green font-medium">
            <IconHaken groesse={20} className="shrink-0" />
            Ihr Stand ist gespeichert
          </p>
          <h1 className="mt-a3">Bis später</h1>
          {offen > 0 ? (
            <p className="mt-a3 text-fliess max-w-[46ch]">
              Gerade {offen === 1 ? "wird noch eine Unterlage" : `werden noch ${anzahl(offen)} Unterlagen`} gelesen.
              Lassen Sie dieses Fenster offen, bis das fertig ist: geschlossen bricht das Lesen
              ab. Was schon gelesen ist, bleibt, der Rest wird beim nächsten Weitermachen
              nachgeholt.
            </p>
          ) : (
            <p className="mt-a3 text-fliess max-w-[46ch]">
              Sie können dieses Fenster jetzt schließen. Wenn Sie sich das nächste
              Mal anmelden, geht es genau dort weiter, wo Sie aufgehört haben.
            </p>
          )}
          <div className="mt-a5">
            <Knopf art="primaer" onClick={() => void weitermachen()}>
              Weitermachen
            </Knopf>
          </div>
        </Karte>
      </div>
    </main>
  );
}
