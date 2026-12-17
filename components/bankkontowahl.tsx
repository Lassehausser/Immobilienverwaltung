"use client";

import { useEffect, useId, useState } from "react";
import { Hinweis } from "@/components/schale";
import { Knopf } from "@/components/knopf";
import { Feld } from "@/components/feld";
import { Radio } from "@/components/auswahl";
import { api, ApiFehler } from "@/app/anbindung";
import type { Zahlungskontovorschlag } from "@/lib/vertrag";
import { ibanInGruppen } from "@/lib/iban";

/* ===========================================================================
   Auf welches Bankkonto zahlen die Mieter? (Issue #1568, Folge an ADR 0369)

   Eine Auswahlliste mit einem Knopf statt mehrerer gleichrangiger Knoepfe
   nebeneinander (Nico, 2026-11-12):
     1. das Bankkonto aus der alten Abrechnung des Objekts, vorgewaehlt,
     2. das Bankkonto aus den Profildaten, nur wenn der Vorschlag an das
        Objekt geht (`ziel: 'objekt'`) und dort eines steht,
     3. ein anderes Bankkonto, mit den Feldern in der Zeile.
   Wohin gespeichert wird, sagt der Server mit `ziel`: an das Objekt oder in
   die Profildaten. Danach kommt die Frage nicht wieder; der Server schickt
   keinen Vorschlag mehr, sobald das Objekt ein eigenes Bankkonto hat.
   Die Pruefziffer prueft der Server und sagt am Feld, was nicht stimmt.
   =========================================================================== */

type Wahl = "abrechnung" | "profil" | "anders";
type Bankkonto = { iban: string; kontoinhaber: string | null };

export function Bankkontowahl({
  vorschlag,
  objektId,
  onGespeichert,
  className = "",
  ohneKasten = false,
}: {
  vorschlag: Zahlungskontovorschlag;
  objektId: string;
  onGespeichert: () => void | Promise<void>;
  className?: string;
  /* In einer Benachrichtigung, die schon einen Kasten hat: die Frage als
     Zeile, kein zweiter Kasten (Pruefen-Seite, `Versandangaben`). */
  ohneKasten?: boolean;
}) {
  const ansObjekt = vorschlag.ziel === "objekt";
  const name = useId();
  const [wahl, setWahl] = useState<Wahl>("abrechnung");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<{ feld: string | null; text: string } | null>(null);
  const [iban, setIban] = useState("");
  const [inhaber, setInhaber] = useState("");
  /* Nur fuer die mittlere Zeile; ohne Bankkonto in den Profildaten faellt
     sie weg. Der Absender steht dort, wo kein Kontoinhaber eingetragen ist. */
  const [profil, setProfil] = useState<{ konto: Bankkonto; absender: string } | null>(null);
  useEffect(() => {
    if (!ansObjekt) return;
    let aktiv = true;
    api().profilLaden()
      .then((p) => {
        if (aktiv && p?.zahlungskonto) setProfil({ konto: p.zahlungskonto, absender: p.anzeigename });
      })
      .catch(() => { /* Dann ohne die mittlere Zeile; die beiden anderen tragen. */ });
    return () => { aktiv = false; };
  }, [ansObjekt]);

  function gewaehlt(): Bankkonto | null {
    if (wahl === "abrechnung") return { iban: vorschlag.iban, kontoinhaber: vorschlag.kontoinhaber };
    if (wahl === "profil") return profil?.konto ?? null;
    return iban.trim() === "" ? null : { iban: iban.trim(), kontoinhaber: inhaber.trim() || null };
  }

  async function speichern() {
    const konto = gewaehlt();
    if (!konto) return;
    setLaeuft(true);
    setFehler(null);
    try {
      if (ansObjekt) await api().objektZahlungskontoSetzen(objektId, konto);
      else await api().profilZahlungskontoSetzen(konto);
      await onGespeichert();
    } catch (f) {
      setFehler(f instanceof ApiFehler
        ? { feld: f.feld ?? null, text: f.maengel?.length ? f.maengel.join(" ") : f.message }
        : { feld: null, text: "Das Bankkonto konnte nicht gespeichert werden." });
    } finally {
      setLaeuft(false);
    }
  }

  const waehle = (w: Wahl) => { setWahl(w); setFehler(null); };
  const inhalt = (
      <div className="flex w-full flex-col gap-a3">
        <div role="radiogroup" aria-label="Bankkonto" className="grid gap-a3">
          <Radio
            name={name}
            wert="abrechnung"
            gewaehlt={wahl}
            rahmen
            titel={`Aus der Abrechnung ${vorschlag.jahr_bezeichnung}`}
            hilfe={zeile(vorschlag.iban, vorschlag.kontoinhaber)}
            onWaehlen={waehle}
          />
          {ansObjekt && profil ? (
            <Radio
              name={name}
              wert="profil"
              gewaehlt={wahl}
              rahmen
              titel="Aus den Profildaten"
              hilfe={zeile(profil.konto.iban, profil.konto.kontoinhaber ?? profil.absender)}
              onWaehlen={waehle}
            />
          ) : null}
          <Radio
            name={name}
            wert="anders"
            gewaehlt={wahl}
            rahmen
            titel="Anderes Bankkonto"
            onWaehlen={waehle}
          />
        </div>
        {wahl === "anders" ? (
          <div className="flex flex-col gap-a3">
            <Feld
              beschriftung="IBAN"
              pflicht
              autoComplete="off"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              fehler={fehler?.feld === "iban" ? fehler.text : undefined}
            />
            <Feld
              beschriftung="Kontoinhaber"
              autoComplete="off"
              value={inhaber}
              onChange={(e) => setInhaber(e.target.value)}
              info="Nur, wenn das Bankkonto nicht auf Sie läuft, etwa auf eine Verwaltung. Leer heißt: Sie selbst."
            />
          </div>
        ) : null}
        {fehler && !(wahl === "anders" && fehler.feld === "iban") ? (
          <p role="alert" className="text-klein text-red">{fehler.text}</p>
        ) : null}
        <div>
          <Knopf art="primaer" groesse="klein" onClick={() => void speichern()} disabled={laeuft || gewaehlt() === null}>
            {laeuft ? "Wird gespeichert …" : ansObjekt ? "Für dieses Objekt speichern" : "Speichern"}
          </Knopf>
        </div>
      </div>
  );
  if (ohneKasten) {
    return (
      <div className={className}>
        <p className="mb-a2 font-medium">{FRAGE}</p>
        {inhalt}
      </div>
    );
  }
  return <Hinweis art="neutral" titel={FRAGE} className={className}>{inhalt}</Hinweis>;
}

const FRAGE = "Auf welches Bankkonto zahlen die Mieter?";

function zeile(iban: string, inhaber: string | null): string {
  return inhaber ? `${ibanInGruppen(iban)} · ${inhaber}` : ibanInGruppen(iban);
}
