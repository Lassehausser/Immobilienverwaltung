"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import {
  beiSitzungswechsel,
  sitzungGefallen,
  sitzungGefallenAufServer,
} from "@/app/anbindung";
import { Knopf, Verweisknopf } from "./knopf";
import { Hinweis } from "./schale";

/* Der Weg zurueck zur Anmeldung. → ADR 0199
 *
 * Der `Sitzungsdialog` im Wurzelrahmen ist der erste Weg und der bessere: er
 * fragt an Ort und Stelle nach dem Passwort, der Bildschirm bleibt stehen, die
 * unterbrochene Anfrage laeuft weiter (Issue #216). Er greift aber nur, wenn
 * ueberhaupt ein Token dasteht - wer nie angemeldet war, soll kein
 * Passwortfenster sehen -, und er laesst sich abbrechen.
 *
 * Faellt der Fehler danach durch, stand bis zum 2026-09-24 der Satz des
 * Servers am Bildschirm und sonst nichts: "Melden Sie sich erneut an", ohne
 * einen Verweis dorthin. In der ganzen Einrichtung gab es keinen.
 *
 * Dieser Baustein steht **einmal** im Rahmen der Einrichtung
 * (`seitenrahmen.tsx`) und nicht in jedem Fehlerkasten. Die Einrichtung hat
 * sechs Stellen, an denen ein Ladefehler erscheint, und morgen sieben - ein
 * Ausweg, der an jeder einzelnen haengt, ist an der siebten vergessen.
 */
/** Die Sitzung ist gefallen, und der Dialog hat sie nicht aufgefangen. */
export function useSitzungGefallen(): boolean {
  return useSyncExternalStore(beiSitzungswechsel, sitzungGefallen, sitzungGefallenAufServer);
}

/* Steht hier oben ein Weg zur Anmeldung?
 *
 * Gesetzt vom Rahmen der Einrichtung, sonst falsch. Der Unterschied zaehlt:
 * `MietverhaeltnisseErfassung` steht in der Einrichtung **und** in der
 * Anwendung, und dort gibt es keinen Anmeldeweg. Wer dort schwiege,
 * verschluckte die einzige Meldung, die der Vermieter bekommt.
 *
 * Ein Kontext und kein Modulspeicher: die Frage ist, wo im Baum etwas steht,
 * und genau dafuer ist er da. Dasselbe Muster wie `AusgangKontext` im
 * Seitenrahmen. → ADR 0199
 */
const AnmeldewegKontext = createContext(false);

export function AnmeldewegVorhanden({ children }: { children: React.ReactNode }) {
  return <AnmeldewegKontext.Provider value={true}>{children}</AnmeldewegKontext.Provider>;
}

/**
 * Ob eine Fehlermeldung ueber die gefallene Sitzung hier zu schweigen hat.
 *
 * Wahr nur, wenn beides zutrifft: die Sitzung ist gefallen **und** ueber
 * dieser Stelle steht der Anmeldeweg, der dasselbe schon sagt — mit Ausweg.
 *
 * **Nur unterhalb des Rahmens.** Eine Seite, die `<Seitenrahmen>` selbst
 * zurueckgibt, steht im Baum darueber: ihr eigener Rumpf laeuft, bevor der
 * Anbieter existiert, und bekommt hier immer `false`. Sie weiss ohnehin, dass
 * sie den Rahmen traegt, und nimmt `useSitzungGefallen()`. Am 2026-09-24
 * genau so aufgelaufen: die Abschluss-Seite zeigte beides, die Mieterseite
 * nur eines — die steht als Kind im Rahmen.
 */
export function useSitzungSchweigt(): boolean {
  /* Beide Haken unbedingt rufen und erst danach verbinden. `a() && b()`
     liesse den zweiten aus, und ein Haken, der mal laeuft und mal nicht, ist
     ein Fehler, den React zur Laufzeit meldet. */
  const wegDa = useContext(AnmeldewegKontext);
  const gefallen = useSitzungGefallen();
  return wegDa && gefallen;
}

export function Anmeldeweg() {
  if (!useSitzungGefallen()) return null;

  return (
    <Hinweis
      art="fehler"
      titel="Ihre Anmeldung ist abgelaufen"
      className="mt-a4"
      aktion={
        <Verweisknopf href="/anmeldung" art="still">
          Anmelden
        </Verweisknopf>
      }
    >
      {/* Was gilt, nicht was der Nutzer falsch gemacht hat. Und der Satz
          ueber den Entwurf ist keine Beschwichtigung, sondern nachpruefbar:
          er liegt im Browser (app/entwurf.ts) und haengt nicht an der
          Sitzung. */}
      Angaben lassen sich erst wieder speichern, wenn Sie angemeldet sind. Was
      Sie eingetippt haben, steht noch da.
    </Hinweis>
  );
}

/* Ein Ladefehler der Einrichtung, und was er im Sitzungsfall tut: schweigen.
 *
 * Die fuenf Kaesten in `app/einrichtung/upload/` trugen alle den Titel
 * "Unterlagen" und zeigten, was beim Laden schiefging. Bei einer gefallenen
 * Sitzung war das zweimal falsch: es lag nicht an den Unterlagen, und der Satz
 * "Melden Sie sich erneut an" stand ohne Weg daneben.
 *
 * Steht der Anmeldeweg oben, sagt er dasselbe mit Ausweg. Denselben Satz
 * zweimal zu zeigen, einmal mit und einmal ohne, ist schlechter als ihn
 * einmal zu zeigen. → ADR 0199
 */
export function Ladefehler({
  text,
  titel = "Unterlagen",
  onErneut,
}: {
  text: string | null;
  titel?: string;
  /* Seit dem 2026-10-04: "Wiederholen" am Kasten. Vorher blieb nach
     einem Ladefehler der Knopf "Weiter" grau, und nur Neuladen der Seite
     half - ohne dass es jemand gesagt haette. */
  onErneut?: () => void | Promise<void>;
}) {
  const schweigt = useSitzungSchweigt();
  if (text === null || schweigt) return null;
  return (
    <Hinweis art="fehler" titel={titel} className="mb-a4">
      {text}
      {onErneut ? (
        <div className="mt-a3">
          <Knopf art="sekundaer" groesse="klein" onClick={() => void onErneut()}>
            Wiederholen
          </Knopf>
        </div>
      ) : null}
    </Hinweis>
  );
}
