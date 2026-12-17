"use client";

import { useEffect, useState } from "react";
import { Bereichsseite } from "@/components/einstellungen";
import { Hinweis } from "@/components/schale";
import { Verweisknopf } from "@/components/knopf";
import { ZahlungskontoAbschnitt } from "@/components/zahlungskonto";
import { useNachSpeichern } from "@/app/nach-speichern";
import { api, ApiFehler, type Profil } from "@/app/anbindung";
import { satzZu } from "@/lib/meldungen";

/* ===========================================================================
   Einstellungen > Konto für Zahlungen (ADR 0243, Issue #549): das
   Standardkonto, auf das Mieter Nachzahlungen ueberweisen. Ein Objekt kann
   ein eigenes haben; das steht auf der Seite des Objekts.
   =========================================================================== */
export default function ZahlungskontoSeite() {
  const nachSpeichern = useNachSpeichern();
  const [profil, setProfil] = useState<Profil | null | undefined>(undefined);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    api()
      .profilLaden()
      .then((p) => { if (aktiv) setProfil(p); })
      .catch((f: unknown) => { if (aktiv) setFehler(f instanceof ApiFehler ? f.message : "Das Profil konnte nicht geladen werden."); });
    return () => {
      aktiv = false;
    };
  }, []);

  return (
    <Bereichsseite titel="Konto für Zahlungen" unterzeile="Steht auf jeder Abrechnung als Bankverbindung">
      {fehler ? <Hinweis art="fehler" className="mb-a4">{fehler}</Hinweis> : null}
      {profil === undefined ? (
        <p className="text-klein text-text/60">Wird geladen …</p>
      ) : profil === null ? (
        /* Nichts zu pruefen, nur ein Schritt davor - mit dem Weg dorthin
           (ADR 0307). */
        <Hinweis
          art="neutral"
          titel="Noch keine Angaben"
          aktion={<Verweisknopf href="/einstellungen/konto" art="sekundaer" groesse="klein">Zu Ihren Angaben</Verweisknopf>}
        >
          Legen Sie zuerst Ihre Angaben an. Danach tragen Sie hier das Konto ein.
        </Hinweis>
      ) : (
        <ZahlungskontoAbschnitt
          titel="Standardkonto"
          konto={profil.zahlungskonto ?? null}
          onSpeichern={async (k) => {
            const neu = await api().profilZahlungskontoSetzen(k);
            setProfil((p) => (p ? { ...p, zahlungskonto: neu } : p));
            /* Ob der Kontoinhaber jetzt vom Absender abweicht, sagt der
               Server mit dem Profil (#1196); neu laden statt selbst
               vergleichen. Scheitert es, bleibt der alte Stand. */
            api().profilLaden().then((p) => { if (p) setProfil(p); }).catch(() => {});
            /* Ein Konto gespeichert: zurueck in den Ablauf, wenn man aus ihm
               kam (ADR 0473). Entfernen fuehrt nicht zurueck. */
            if (k !== null) nachSpeichern();
            return neu;
          }}
        />
      )}
      {profil?.kontoinhaber_weicht_ab ? (
        /* Zur Kenntnis, nichts haelt an (ADR 0380, Punkt 2; ADR 0307). */
        <Hinweis art="neutral" className="mt-a4">{satzZu("kontoinhaber_weicht_ab", profil.kontoinhaber_weicht_ab)}</Hinweis>
      ) : null}
      <p className="mt-a4 text-klein text-text/60">
        Gilt für alle Objekte, die kein eigenes Konto haben. Ein abweichendes Konto tragen Sie auf der
        Seite des Objekts ein.
      </p>
    </Bereichsseite>
  );
}
