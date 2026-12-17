"use client";

import { useEffect, useState } from "react";
import { spaeterSeite } from "@/app/spaeter-seite";
import { useRouter } from "next/navigation";
import { api, ApiFehler, angemeldeteEmail, nurImNachbau, warAngemeldet } from "@/app/anbindung";
import { wiederholbar } from "@/app/anbindung/meldung";
import { Knopf } from "@/components/knopf";
import { WIEDEREINSTIEG_MARKE } from "@/components/seitenrahmen";

/* ===========================================================================
   Die Weiche.

   Drei Ausgaenge, seit dem 2026-09-18:

     keine Sitzung        -> /einrichtung/konto   (Schritt 1)
     angemeldet, offen    -> /einrichtung/<wo der Server sagt>
     abgeschlossen        -> /start

   Bis dahin waren es zwei, und der mittlere Fall fiel auf Schritt 1. Wer sich
   anmeldete, um die Einrichtung fortzusetzen, landete damit auf "Konto
   erstellen" — demselben Formular, das ein Unbekannter sieht, ohne ein Wort
   dazu, dass die Anmeldung geklappt hat. Es gab keinen sichtbaren Unterschied
   zwischen "hat geklappt" und "hat nicht geklappt", und die naheliegende
   Deutung war die falsche. → ADR 0112

   Welcher Schritt offen ist, entscheidet der Server (`ladeEinrichtungsstand`),
   nicht diese Seite: sie setzt nur um, was `weiter` sagt. Deshalb steht hier
   auch keine Liste der Schritte — die Namen sind die Ordner unter
   `app/einrichtung/`, und der Vertrag haelt sie zusammen.

   Bis zum 2026-09-10 fuehrte der erste Weg auf /objekte. Der Vermieter stand
   damit vor einer Liste seiner Haeuser, ohne dass ihm jemand gesagt haette,
   was noch fehlt und wo er weitermacht. → ADR 0082

   Warum im Browser und nicht auf dem Server: der Merker `abgeschlossen_am`
   liegt im Mock-Modus im localStorage (app/anbindung/mock.ts), und den sieht ein
   Server-Component nicht. Deshalb ein kurzer Moment mit der Wortmarke,
   dann `replace` - ohne Eintrag im Verlauf, damit "Zurueck" nicht wieder
   hier landet. Welcher Schritt offen ist, ist inzwischen eine Auskunft des
   Servers; hier bleibt nur das Umsetzen, und das muss im Browser stehen,
   solange der Mock-Bestand im localStorage liegt.
   =========================================================================== */
export default function Startseite() {
  const router = useRouter();
  /* Ein anderer Fehler als "nicht angemeldet": dann steht hier ein Satz und
     "Wiederholen" statt der Weiche. `versuch` zaehlt die Versuche und
     startet den Effekt neu. Der Knopf bleibt auch, wenn der Server sagt,
     dass ein neuer Versuch nicht hilft: die Seite hat sonst nichts zu
     druecken (ADR 0334, Punkt 5; #983). Dann faellt nur „gerade“ weg. */
  const [gescheitert, setGescheitert] = useState<false | { wiederholbar: boolean }>(false);
  const [versuch, setVersuch] = useState(0);

  useEffect(() => {
    let aktiv = true;

    api()
      .einrichtungsstandLaden()
      .then((stand) => {
        if (!aktiv) return;
        /* Zurueck in die Einrichtung: der Zielschritt sagt es einmal (ADR
           0124). Die Marke lebt im sessionStorage, der Rahmen loescht sie. */
        if (stand.weiter) {
          try { sessionStorage.setItem(WIEDEREINSTIEG_MARKE, "1"); } catch { /* dann ohne Hinweis */ }
        }
        /* Genau die Seite, auf der „Später weitermachen“ gedrueckt wurde,
           vom Server gemerkt (#617, #1150): auch in einem neuen Tab oder auf
           einem anderen Geraet. Bis zum 2026-10-27 kannte nur der Tab sie,
           und der Weg fuehrte sonst zum Schritt, nicht zur Seite. */
        const gemerkt = stand.weiter ? spaeterSeite(stand) : null;
        router.replace(gemerkt ?? (stand.weiter ? `/einrichtung/${stand.weiter}` : "/start"));
      })
      /* Nur "nicht angemeldet" fuehrt zu Schritt 1. Bis zum 2026-10-04 tat
         das jeder Fehler: hatte der Server einen Aussetzer, landete ein
         angemeldeter Vermieter auf "Konto erstellen", meldete sich an und
         landete wieder dort - eine Schleife, solange der Fehler anhielt. Jetzt
         sagt die Seite es und bietet einen neuen Versuch. */
      .catch((f: unknown) => {
        if (!aktiv) return;
        /* Wer in diesem Browser schon angemeldet war, kommt auf „Anmelden“
           und nicht auf „Konto erstellen“ (Issue #1042, Ablauf E1). Der
           Browser merkt sich die Adresse der letzten Anmeldung. Erneuert wird
           vorher schon: `ruf` versucht es bei 401, solange ein Token
           gespeichert ist, und Token und Erneuerungsschein gehen nur zusammen
           (app/anbindung/http.ts, `rufEinzeln`, `sitzungVergessen`). */
        /* Gibt es „Konto erstellen“ am Server nicht, immer „Anmelden“: Konten
           entstehen dann nur ueber den Link vom Betreiber (ADR 0453, #705). */
        if (f instanceof ApiFehler && f.code === "nicht_angemeldet") {
          router.replace(angemeldeteEmail() || warAngemeldet() || nurImNachbau("kontoAnlegen") ? "/anmeldung" : "/einrichtung/konto");
        }
        else setGescheitert({ wiederholbar: wiederholbar(f) });
      });

    return () => {
      aktiv = false;
    };
  }, [router, versuch]);

  if (gescheitert) {
    return (
      <main className="min-h-dvh grid place-items-center px-a4">
        <div className="max-w-[420px] text-center">
          <p className="text-fliess font-semibold">
            {gescheitert.wiederholbar
              ? "Der Stand Ihrer Einrichtung ließ sich gerade nicht laden."
              : "Der Stand Ihrer Einrichtung ließ sich nicht laden."}
          </p>
          {/* Ohne „Es ist nichts verloren gegangen. Bitte versuchen Sie es
              gleich noch einmal.“ seit dem 2026-10-13: kein Beruhigungssatz,
              kein „Bitte“ (ADR 0334, Punkt 4), und den neuen Versuch bietet
              der Knopf an. */}
          <Knopf
            art="primaer"
            className="mt-a4"
            onClick={() => {
              setGescheitert(false);
              setVersuch((n) => n + 1);
            }}
          >
            Wiederholen
          </Knopf>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh grid place-items-center px-a4">
      <span
        aria-hidden="true"
        className="text-fliess font-semibold tracking-[-0.02em]"
      >
        Nebenkostenabrechnung
      </span>
      <p role="status" className="sr-only">
        Wird geladen
      </p>
    </main>
  );
}
