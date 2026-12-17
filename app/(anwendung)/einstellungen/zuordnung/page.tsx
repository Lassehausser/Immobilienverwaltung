"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bereichsseite } from "@/components/einstellungen";
import { Karte, Hinweis } from "@/components/schale";
import { Schalter } from "@/components/schalter";
import { api, amServer, ApiFehler, type Einstellungen } from "@/app/anbindung";

/* Einstellungen > Zuordnung (ADR 0134), nach dem Spezimen: drei Schalter, die
   sofort speichern - ein Schalter ist seine eigene Bestaetigung. */
export default function ZuordnungSeite() {
  const [einstellungen, setEinstellungen] = useState<Einstellungen | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  /* Wie bei den Bankverbindungen: ohne Route am Server kaemen die Schalter
     aus dem Nachbau, und bei echter Anmeldung stand hier nur dessen Absage
     "Bitte zuerst ein Konto anlegen." (Gesamtpruefung 2026-10-19). Die Seite
     fragt deshalb nur, wenn der Server antwortet. */
  const router = useRouter();
  const gebaut = amServer("einstellungenLaden");

  /* Ohne Route am Server gibt es die Seite nicht (ADR 0453, #705): kein
     Verweis fuehrt mehr her, und wer die Adresse direkt aufruft, landet in
     den Einstellungen. Bis zum 2026-11-02 sagte sie hier, dass es sie noch
     nicht gibt. */
  useEffect(() => {
    if (!gebaut) router.replace("/einstellungen");
  }, [gebaut, router]);

  useEffect(() => {
    if (!gebaut) return;
    let aktiv = true;
    api()
      .einstellungenLaden()
      .then((e) => {
        if (aktiv) setEinstellungen(e);
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e.message : "Die Einstellungen konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [gebaut]);

  async function setze(aenderung: Partial<Einstellungen>) {
    setLaeuft(true);
    setFehler(null);
    try {
      setEinstellungen(await api().einstellungenSpeichern(aenderung));
    } catch (e: unknown) {
      setFehler(e instanceof ApiFehler ? e.message : "Die Einstellung konnte nicht gespeichert werden.");
    } finally {
      setLaeuft(false);
    }
  }

  if (!gebaut) return null;

  return (
    <Bereichsseite titel="Zuordnung">
      {fehler ? (
        /* Ohne Titel: der Satz sagt selbst, was los ist (ADR 0307). */
        <Hinweis art="fehler" className="mb-a4">
          {fehler}
        </Hinweis>
      ) : null}
      <Karte>
        {gebaut && einstellungen === null && !fehler ? (
          <p className="text-klein text-text/60">Einstellungen werden geladen …</p>
        ) : null}
        {einstellungen ? (
          <div className="flex flex-col">
            <Schalter
              beschriftung="Neue Buchungen automatisch zuordnen"
              an={einstellungen.automatisch_zuordnen}
              disabled={laeuft}
              onWechsel={(an) => setze({ automatisch_zuordnen: an })}
            />
            <Schalter
              beschriftung="Unsichere Zuordnungen zur Prüfung markieren"
              an={einstellungen.unsichere_markieren}
              disabled={laeuft}
              onWechsel={(an) => setze({ unsichere_markieren: an })}
            />
            <Schalter
              beschriftung="Wöchentliche Zusammenfassung per E-Mail"
              an={einstellungen.wochenbericht_email}
              disabled={laeuft}
              onWechsel={(an) => setze({ wochenbericht_email: an })}
            />
          </div>
        ) : null}
      </Karte>
    </Bereichsseite>
  );
}
