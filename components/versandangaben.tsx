"use client";

import type { Ausgangsmangel, Kontoinhaberabweichung, Zahlungskontovorschlag } from "@/lib/vertrag";
import { satzZu } from "@/lib/meldungen";
import { versandUeberschrift } from "@/app/texte/versand";
import { Bankkontowahl } from "./bankkontowahl";
import { Hinweis } from "./schale";
import { Textverweis } from "./knopf";

/* ===========================================================================
   Was dem Versand an die Mieter fehlt, schon in Schritt 1 (ADR 0369,
   Punkte 3 und 4; #1040).

   Bis zum 2026-10-15 erfuhr der Vermieter davon erst beim Erzeugen der
   Abrechnungen im Abschluss. Jetzt steht es hier als Hinweis, der nichts
   anhaelt: gesperrt wird weiter erst beim Erzeugen. Die Saetze kommen vom
   Server.

   Fehlt das Konto und traegt die alte Abrechnung des Hauses eines, steht es
   darunter zum Uebernehmen. Gespeichert wird nur auf den Klick, nie still
   (Lasse, Frage 20). Seit #1568 als Auswahl (`components/bankkontowahl.tsx`),
   und auch ohne Mangel, wenn die Mieter laut alter Abrechnung auf ein
   anderes Bankkonto zahlen als das aus den Profildaten (`ziel: 'objekt'`).

   Laeuft das Konto auf einen anderen Namen als den Absender, steht das als
   Punkt dazu, mit dem Weg zum Konto (#1196). Es haelt nichts an: ein
   abweichender Kontoinhaber ist erlaubt (ADR 0380, Punkt 2).

   Seit dem 2026-10-28 steht es auf der Pruefen-Seite nicht mehr als Kasten
   ueber den Angaben, sondern als Benachrichtigung oben rechts
   (components/benachrichtigungen.tsx; Testlauf Abrechnung, Notizen 1 und 3).
   Dafuer gibt es die Ueberschrift (`versandTitel`) und die Liste ohne Kasten
   (`ohneKasten`).
   =========================================================================== */

/** Die Ueberschrift: was fehlt, oder nur der Hinweis zum Konto. */
export function versandTitel(maengel: readonly Ausgangsmangel[]): string {
  /* Das Problem steht in der Ueberschrift (#1785); Wortlaut in app/texte/versand.ts. */
  return versandUeberschrift(maengel);
}

export function Versandangaben({
  maengel,
  vorschlag,
  objektId,
  kontoAbweichung = null,
  onErledigt,
  ohneKasten = false,
}: {
  maengel: Ausgangsmangel[];
  vorschlag: Zahlungskontovorschlag | null;
  objektId: string;
  /* Absender und Kontoinhaber verschieden, vom Server (#1196). */
  kontoAbweichung?: Kontoinhaberabweichung | null;
  onErledigt: () => void | Promise<void>;
  /* Nur die Liste, fuer eine Benachrichtigung mit eigenem Satz (ADR 0436);
     der Knopf dann als Pille wie ihr Zeichen. */
  ohneKasten?: boolean;
}) {
  const fuerObjekt = vorschlag?.ziel === "objekt" ? vorschlag : null;
  if (maengel.length === 0 && !kontoAbweichung && !fuerObjekt) return null;

  const liste = (
    <ul className="flex flex-col divide-y divide-beige-32">
      {maengel.map((m, i) => (
        <li key={`${m.art}-${i}`} className="py-a2 first:pt-0 last:pb-0">
          {m.satz}
          {m.art === "kein_zahlungskonto" && vorschlag && !fuerObjekt ? (
            <Bankkontowahl ohneKasten vorschlag={vorschlag} objektId={objektId} onGespeichert={onErledigt} className="mt-a3" />
          ) : null}
        </li>
      ))}
      {fuerObjekt ? (
        <li className="py-a2 first:pt-0 last:pb-0">
          <Bankkontowahl ohneKasten vorschlag={fuerObjekt} objektId={objektId} onGespeichert={onErledigt} />
        </li>
      ) : null}
      {kontoAbweichung ? (
        <li className="py-a2 first:pt-0 last:pb-0">
          {satzZu("kontoinhaber_weicht_ab", kontoAbweichung)}{" "}
          <Textverweis href="/einstellungen/zahlungskonto" rueckziel="hier">Zum Bankkonto</Textverweis>
        </li>
      ) : null}
    </ul>
  );
  if (ohneKasten) return liste;
  return (
    <Hinweis art="neutral" titel={versandTitel(maengel)} className="mt-a4">
      {liste}
    </Hinweis>
  );
}
