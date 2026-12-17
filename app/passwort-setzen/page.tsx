"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Karte } from "@/components/schale";
import { Feld } from "@/components/feld";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { IconDreieck } from "@/components/icons";
import { Dunkelgrund } from "@/components/dunkelgrund";
import { api, ApiFehler } from "@/app/anbindung";
import {
  LINK_UNGUELTIG,
  LINK_UNGUELTIG_RAT,
  MINDESTLAENGE_PASSWORT,
  PASSWORT_HILFE,
  PASSWORT_SETZEN_EINLEITUNG,
} from "@/app/texte/passwort";
import { tokenAusFragment } from "./fragment";

/* ===========================================================================
   Passwort setzen (#699, ADR 0452).

   Der Link aus `scripts/lege-person-an.mjs --link` fuehrt ueber Supabase
   hierher und traegt im Fragment `#access_token=…&type=recovery`. Ist er
   abgelaufen oder benutzt, steht dort `#error=…` - derselbe Fall, ohne
   Aufruf an den Server.

   Das Fragment wird beim ersten Zeichnen gelesen und **sofort aus der
   Adresszeile entfernt**: das Token soll nicht im Verlauf, nicht in einem
   Lesezeichen und nicht in einem Bildschirmfoto stehen. Es bleibt nur in
   einer Ref dieser Seite und wird nie als Sitzung abgelegt; abgelegt wird
   die Sitzung, die der Server nach dem Setzen zurueckgibt.

   Das Token gilt in der Datenbank der Tester zehn Minuten (ADR 0451). Wer
   spaeter abschickt, bekommt 401, und die Seite sagt dasselbe wie bei einem
   abgelaufenen Link.
   =========================================================================== */

type Stand = "lesen" | "eingabe" | "ungueltig";

export default function PasswortSetzen() {
  const router = useRouter();
  const token = useRef<string | null>(null);
  const [stand, setStand] = useState<Stand>("lesen");
  const [passwort, setPasswort] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    /* Nur beim ersten Lauf: laeuft der Effekt ein zweites Mal (React im
       Entwicklungsmodus), ist das Fragment schon weg, und das Token bliebe
       sonst leer. */
    token.current ??= tokenAusFragment(window.location.hash);
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    /* Einmal nach dem Zeichnen: auf dem Server gibt es kein Fragment. */
    setStand(token.current ? "eingabe" : "ungueltig");
  }, []);

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    if (!token.current) return;
    setFehler(null);
    setLaeuft(true);
    try {
      await api().passwortSetzen(token.current, passwort);
      token.current = null;
      router.push("/");
    } catch (f) {
      if (f instanceof ApiFehler && f.code === "nicht_angemeldet") {
        token.current = null;
        setStand("ungueltig");
      } else {
        setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
      }
      setLaeuft(false);
    }
  }

  return (
    <main className="min-h-dvh px-a4 py-a6 tablet:px-a6 tablet:py-a7">
      <Dunkelgrund />
      <div className="mx-auto w-full max-w-[680px] auftritt">
        <h1>Passwort setzen</h1>
        {stand === "ungueltig" ? (
          <Karte className="mt-a5">
            <p className="flex items-start gap-a2 text-fliess font-medium">
              <IconDreieck groesse={16} className="mt-[3px] shrink-0 text-taupe" />
              <span>{LINK_UNGUELTIG}</span>
            </p>
            <p className="mt-a2 text-klein text-text/70">{LINK_UNGUELTIG_RAT}</p>
            <div className="mt-a4">
              <Verweisknopf href="/anmeldung">Zur Anmeldung</Verweisknopf>
            </div>
          </Karte>
        ) : stand === "eingabe" ? (
          <Karte className="mt-a5">
            <p className="text-klein text-text/70">{PASSWORT_SETZEN_EINLEITUNG}</p>
            <form onSubmit={absenden} noValidate className="mt-a4 grid gap-a4">
              <Feld
                beschriftung="Neues Passwort"
                type="password"
                autoComplete="new-password"
                minLength={MINDESTLAENGE_PASSWORT}
                hilfe={PASSWORT_HILFE}
                erfuellt={passwort.length >= MINDESTLAENGE_PASSWORT}
                value={passwort}
                onChange={(e) => setPasswort(e.target.value)}
                autoFocus
              />
              {fehler ? (
                <p role="alert" className="flex items-start gap-a2 text-klein text-red">
                  <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
                  <span>{fehler}</span>
                </p>
              ) : null}
              <Knopf art="primaer" type="submit" disabled={laeuft || passwort.length < MINDESTLAENGE_PASSWORT}>
                {laeuft ? "Wird gesetzt …" : "Passwort setzen"}
              </Knopf>
            </form>
          </Karte>
        ) : null}
      </div>
    </main>
  );
}
