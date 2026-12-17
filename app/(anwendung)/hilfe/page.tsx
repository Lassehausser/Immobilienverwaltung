"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenkopf } from "@/components/seitenkopf";
import { Karte, Aufklapper } from "@/components/schale";
import { Knopf, Textknopf } from "@/components/knopf";
import { ANKER } from "@/components/tour/anker";
import { SCHRITTE } from "@/components/tour/schritte";
import { ladeTourstand, speichereTourstand, type Tourstand } from "@/app/tour";
import { MINDESTBREITE } from "@/components/tour/rundgang";

/* ===========================================================================
   Hilfe.

   Zwei Teile: der Wiedereinstieg in den gefuehrten Rundgang und die Antworten
   auf haeufige Fragen.

   Der Knopf oben ist der einzige Weg zurueck in eine unterbrochene Tour. Von
   allein meldet sie sich nicht wieder - wer sie weggeklickt hat, hat sie
   weggeklickt, und sich ungefragt zurueckzumelden ist genau das Verhalten, das
   Tutorials laestig macht.

   Die Fragen stehen als Daten und nicht als Markup, damit eine neue Frage eine
   Zeile ist und keine Umbauarbeit. Sie beantworten, was die Software heute
   wirklich tut; was noch nicht gebaut ist, steht hier nicht.
   =========================================================================== */

const FRAGEN: { frage: string; antwort: string }[] = [
  {
    frage: "Warum muss ich jede Rechnung selbst bestätigen?",
    antwort:
      "Die Software liest eine Rechnung aus, sie entscheidet aber nicht. Was in eine "
      + "Abrechnung eingeht, haben Sie gesehen und bestätigt. Damit steht Ihre Prüfung "
      + "hinter jeder Zahl und nicht ein Automatismus.",
  },
  {
    frage: "Kann die Software Zahlungen auslösen?",
    antwort:
      "Nein. Eine Verbindung zu Ihrem Bankkonto gibt es noch nicht. Geplant ist ein reiner "
      + "Lesezugriff über einen lizenzierten Open-Banking-Anbieter, über den sich keine "
      + "Zahlungen auslösen lassen.",
  },
  {
    frage: "Was passiert mit einer Abrechnung, nachdem ich sie freigegeben habe?",
    antwort:
      "Sie wird festgehalten und ändert sich nicht mehr. Eine Korrektur entsteht als "
      + "neue Fassung, damit nachvollziehbar bleibt, was der Mieter bekommen hat.",
  },
  {
    frage: "Warum fragt die Einrichtung nach der Wohnfläche jeder Einheit?",
    antwort:
      "Die meisten Kostenarten werden nach Fläche verteilt. Ohne die Fläche der "
      + "einzelnen Einheiten lässt sich nicht sagen, welcher Anteil auf wen entfällt.",
  },
  {
    frage: "Wonach richtet sich das Abrechnungsjahr?",
    antwort:
      "Nach dem Wirtschaftsjahr, das Sie beim Objekt festlegen. Es beginnt "
      + "nicht zwingend im Januar. Eine Rechnung fällt in das Jahr, in dem sie bezahlt "
      + "wurde, wenn Sie nach dem Abflussprinzip abrechnen.",
  },
];

export default function Hilfe() {
  const router = useRouter();
  const [stand, setStand] = useState<Tourstand | null>(null);
  /* Erst nach dem Aufbau gemessen, damit die Seite auf dem Server und im
     Browser dasselbe zeigt. Bis dahin gilt "breit genug" - sonst blitzt der
     Hinweis kurz auf, obwohl er nicht zutrifft. */
  const [zuSchmal, setZuSchmal] = useState(false);

  useEffect(() => {
    let aktiv = true;
    ladeTourstand().then((s) => {
      if (aktiv) setStand(s);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  /* Der Rundgang laeuft unterhalb von MINDESTBREITE nicht - und sagt das von
     sich aus nirgends: Er bietet sich schlicht nicht an. Wer ein schmales
     Fenster hat, sieht dann nichts und erfaehrt nicht warum. Diese Seite ist
     der einzige Ort, an dem sich das erklaeren laesst. */
  useEffect(() => {
    const messen = () => setZuSchmal(window.innerWidth < MINDESTBREITE);
    messen();
    window.addEventListener("resize", messen);
    return () => window.removeEventListener("resize", messen);
  }, []);

  /* Wo die Tour stehengeblieben ist. -1, wenn der gemerkte Schritt inzwischen
     nicht mehr existiert - dann faengt sie von vorn an, statt ins Leere zu
     zeigen. */
  const wo = stand ? SCHRITTE.findIndex((s) => s.schluessel === stand.schritt) : -1;
  /* Nur `unterbrochen`, und das ist richtig so.
     `laeuft` sieht aus wie ein zweiter fortsetzbarer Fall - wer den Reiter
     mitten in der Tour schliesst, hinterlaesst ihn. Am 2026-09-14 am Bildschirm
     nachgesehen: Diese Seite bekommt ihn nie zu Gesicht. Der Rundgang haengt im
     Anwendungsrahmen und nimmt bei `laeuft` die Tour sofort wieder auf, noch
     bevor die Hilfeseite zeichnet - er springt dann auf die Seite des gemerkten
     Schritts. Eine Abfrage darauf waere toter Code. */
  const fortsetzbar = stand?.zustand === "unterbrochen" && wo >= 0;

  async function starte(schluessel: string) {
    await speichereTourstand("laeuft", schluessel);
    router.push(SCHRITTE.find((s) => s.schluessel === schluessel)?.seite ?? SCHRITTE[0].seite);
  }

  return (
    <>
      <div data-tour={ANKER.hilfeKopf}>
        <Seitenkopf
          titel="Hilfe"
        />
      </div>

      {/* Die Abschnittsueberschrift steht ueber der Karte und nicht darin,
          damit sie mit der H1 fluchtet. Eine Ueberschrift in der Karte sitzt
          um deren Innenabstand weiter rechts als alles darueber, und die
          Seite verliert ihre linke Kante. → Designsystem, "Layout" */}
      <section className="mt-a6">
        <h2 className="mb-a2 px-a1 text-h3">Kurze Tour</h2>
        <Karte>
          {fortsetzbar ? (
            <>
              <p className="text-text/70 lesetext">
                Sie haben die Tour bei Schritt {wo + 1} von {SCHRITTE.length}
                {" "}unterbrochen bei „{SCHRITTE[wo].titel}“.
              </p>
              <div className="mt-a4 flex flex-wrap items-center gap-a3">
                <Knopf art="primaer" onClick={() => starte(stand!.schritt)} disabled={zuSchmal}>
                  Tour fortsetzen
                </Knopf>
                <Textknopf onClick={() => starte(SCHRITTE[0].schluessel)}>
                  Von vorn beginnen
                </Textknopf>
              </div>
            </>
          ) : (
            <>
              <p className="text-text/70 lesetext">
                In {SCHRITTE.length} Schritten durch die Anwendung: wo welche Angabe steht
                und wofür die Software sie braucht. Etwa zwei Minuten.
              </p>
              <div className="mt-a4">
                <Knopf art="primaer" onClick={() => starte(SCHRITTE[0].schluessel)} disabled={zuSchmal}>
                  Kurze Tour starten
                </Knopf>
              </div>
            </>
          )}
          {zuSchmal ? (
            <p className="mt-a3 text-klein text-text/60 lesetext">
              Die Tour braucht ein Fenster von mindestens {MINDESTBREITE} Pixeln
              Breite. Ihres ist schmaler, deshalb lässt sie sich gerade nicht starten —
              sie würde neben der Navigationsleiste keinen Platz finden. Machen Sie das
              Fenster breiter, dann geht es.
            </p>
          ) : null}
        </Karte>
      </section>

      <section className="mt-a6">
        <h2 className="mb-a2 px-a1 text-h3">Häufige Fragen</h2>
        <Karte>
          <div className="grid gap-a3">
            {FRAGEN.map((f) => (
              <Aufklapper key={f.frage} frage={f.frage}>
                <p className="lesetext">{f.antwort}</p>
              </Aufklapper>
            ))}
          </div>
        </Karte>
      </section>
    </>
  );
}
