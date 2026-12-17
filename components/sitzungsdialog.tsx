"use client";

import { useEffect, useRef, useState } from "react";
import { api, ApiFehler, setzeAnmeldehilfe, angemeldeteEmail } from "@/app/anbindung";
import { Feld } from "./feld";
import { Knopf, Textknopf } from "./knopf";
import { Hinweis } from "./schale";
import { useFenster } from "./fenster";

/* Die Anmeldung an Ort und Stelle.
 *
 * Das Token gilt eine Stunde. Die Anbindung erneuert es still, solange sie
 * einen Erneuerungsschein hat (app/anbindung/http.ts). Geht auch das nicht -
 * der Schein ist verbraucht, der Browser lag ueber Nacht zu -, bleibt eine
 * Frage uebrig, die nur der Vermieter beantworten kann.
 *
 * **Sie wird hier gestellt und nicht auf der Anmeldeseite.** Bis zum
 * 2026-09-21 fuehrte ein abgelaufenes Token zu dem Satz "Diese Sitzung ist
 * abgelaufen oder es gibt keine. Melden Sie sich erneut an." - und wer ihm
 * folgte, verlor, was er gerade am Pruefbildschirm berichtigt hatte. Issue
 * #216, aufgefallen nach 44 Sekunden Lesezeit und einer Stunde Pruefen.
 *
 * Der Bildschirm dahinter bleibt stehen, die Eingaben bleiben in ihrem
 * Zustand, und ist die Anmeldung geglueckt, laeuft dieselbe Anfrage weiter.
 * Der Vermieter merkt vom Unterbruch nur das Passwortfeld.
 *
 * Der Dialog haengt im Wurzelrahmen (app/layout.tsx) und gilt damit fuer die
 * Einrichtung und fuer die Anwendung. Im Mock meldet sich nie jemand ab; dort
 * erscheint er nicht. */
export function Sitzungsdialog() {
  const [offen, setOffen] = useState(false);
  const [email, setEmail] = useState("");
  const [passwort, setPasswort] = useState("");
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  /* Die Zusage, auf die die unterbrochene Anfrage wartet. Sie wird genau
     einmal eingeloest - mit true nach geglueckter Anmeldung, mit false beim
     Abbrechen. Bleibt sie offen, haengt der Aufruf dahinter fuer immer. */
  const antwort = useRef<((geglueckt: boolean) => void) | null>(null);

  useEffect(() => setzeAnmeldehilfe(() => new Promise<boolean>((fertig) => {
    antwort.current = fertig;
    setEmail(angemeldeteEmail());
    setPasswort("");
    setFehler(null);
    setLaeuft(false);
    setOffen(true);
  })), []);

  function schliesse(geglueckt: boolean) {
    setOffen(false);
    setPasswort("");
    const fertig = antwort.current;
    antwort.current = null;
    fertig?.(geglueckt);
  }

  async function anmelden(e: React.FormEvent) {
    e.preventDefault();
    if (laeuft) return;
    setLaeuft(true);
    setFehler(null);
    try {
      await api().anmelden(email, passwort);
      schliesse(true);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Anmeldung hat nicht geklappt.");
      setLaeuft(false);
    }
  }

  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ offen, onEscape: laeuft ? null : () => schliesse(false) });

  if (!offen) return null;

  return (
    /* Ueber allem, auch ueber dem Rundgang: solange diese Frage offen ist,
       fuehrt kein anderer Weg weiter. Schatten ist hier erlaubt - das
       Designsystem laesst ihn fuer schwebende Ebenen zu. */
    <div
      ref={ref}
      className="fixed inset-0 z-[var(--ebene-sitzung)] flex items-center justify-center p-a4"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        onSubmit={anmelden}
        className={
          /* Kein `glas`: ein Dialog verdeckt, was hinter ihm liegt. Die
             Kartenstufe ist dafuer zu durchlaessig - hinter einem
             Anmeldedialog stuende sonst lesbar die halbe Anwendung. */
          "w-[420px] max-w-full bg-[var(--glas-schwebend)] "
          + "relative border border-[var(--glas-kante)] "
          + "rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)] einblenden"
        }
      >
        <h2 id={titelId} className="text-h3">Bitte melden Sie sich erneut an</h2>
        <p className="mt-a2 text-fliess text-text/70">
          Ihre Anmeldung ist abgelaufen. Ihre Eingaben stehen noch da und gehen
          nicht verloren. Sobald Sie angemeldet sind, geht es an derselben
          Stelle weiter.
        </p>

        {fehler ? <Hinweis art="fehler" className="mt-a4">{fehler}</Hinweis> : null}

        <div className="mt-a4">
          <Feld
            beschriftung="E-Mail"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="mt-a4">
          <Feld
            /* Der Zeiger steht im Passwortfeld: die Adresse ist vorbelegt,
               und wer mitten in der Arbeit gefragt wird, soll nur tippen
               muessen. `autoFocus` ist hier richtig und nicht laestig - der
               Dialog erscheint nur, wenn ohnehin nichts anderes weitergeht,
               und `Feld` reicht keine Referenz durch. */
            autoFocus
            beschriftung="Passwort"
            type="password"
            autoComplete="current-password"
            value={passwort}
            onChange={(e) => setPasswort(e.target.value)}
          />
        </div>

        <div className="mt-a5 flex items-center justify-end gap-a4">
          <Textknopf onClick={() => schliesse(false)} disabled={laeuft}>
            Abbrechen
          </Textknopf>
          <Knopf art="primaer" type="submit" disabled={laeuft || passwort === ""}>
            {laeuft ? "Wird angemeldet …" : "Anmelden"}
          </Knopf>
        </div>
      </form>
    </div>
  );
}
