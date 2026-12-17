"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Karte } from "@/components/schale";
import { Feld, Pflichthinweis } from "@/components/feld";
import { Knopf, Textverweis } from "@/components/knopf";
import { IconDreieck } from "@/components/icons";
import { Dunkelgrund } from "@/components/dunkelgrund";
import { api, ApiFehler, angemeldeteEmail, nurImNachbau } from "@/app/anbindung";
import { PASSWORT_VERGESSEN } from "@/app/texte/passwort";

export default function Anmeldung() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [passwort, setPasswort] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Die Adresse der letzten Anmeldung in diesem Browser vorbelegt, der Fokus
     im Passwortfeld (Issue #1042, Ablauf E1). Erst nach dem Zeichnen: auf dem
     Server gibt es den Speicher des Browsers nicht. */
  const formular = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const bekannt = angemeldeteEmail();
    if (!bekannt) return;
    /* Einmal nach dem Zeichnen und mit Absicht: als Anfangswert stuende
       die Adresse schon im Server-Bild, und das Feld spraenge beim
       Hydrieren (wie components/tour/rundgang.tsx). */
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEmail(bekannt);
    formular.current?.querySelector<HTMLInputElement>('input[type="password"]')?.focus();
  }, []);

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    setFehler(null);
    setLaeuft(true);
    try {
      await api().anmelden(email.trim(), passwort);
      router.push("/");
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
      setLaeuft(false);
    }
  }

  return (
    <main className="min-h-dvh px-a4 py-a6 tablet:px-a6 tablet:py-a7">
      <Dunkelgrund />
      <div className="mx-auto w-full max-w-[680px] auftritt">
        <h1>Anmelden</h1>
        <Karte className="mt-a5">
          <form ref={formular} onSubmit={absenden} noValidate className="grid gap-a4">
            <Pflichthinweis />
            <Feld
              beschriftung="E-Mail-Adresse"
              pflicht
              type="email"
              autoComplete="email"
              placeholder="name@beispiel.de"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Feld
              beschriftung="Passwort"
              pflicht
              type="password"
              autoComplete="current-password"
              value={passwort}
              onChange={(e) => setPasswort(e.target.value)}
            />
            {fehler ? (
              <p role="alert" className="flex items-start gap-a2 text-klein text-red">
                <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
                <span>{fehler}</span>
              </p>
            ) : null}
            <Knopf art="primaer" type="submit" disabled={laeuft}>
              {laeuft ? "Wird angemeldet …" : "Anmelden"}
            </Knopf>
          </form>
          {/* Wer sein Passwort vergessen hat, bekommt einen neuen Link von
              Hand (#699, ADR 0452, Punkt 5); eine Seite dafuer gibt es nicht. */}
          <p className="mt-a4 text-klein text-text/70">{PASSWORT_VERGESSEN}</p>
          {/* Nur, wo sich ein Konto anlegen laesst (ADR 0453, #705). */}
          {nurImNachbau("kontoAnlegen") ? null : (
            <p className="mt-a2 text-klein text-text/70">
              Noch kein Konto?{" "}
              <Textverweis href="/einrichtung/konto" className="font-medium text-text">
                Konto erstellen
              </Textverweis>
            </p>
          )}
        </Karte>
      </div>
    </main>
  );
}
