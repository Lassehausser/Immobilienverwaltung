"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Seitenrahmen } from "@/components/seitenrahmen";
import { Karte } from "@/components/schale";
import { Feld } from "@/components/feld";
import { Knopf, Textverweis } from "@/components/knopf";
import { IconDreieck } from "@/components/icons";
import { api, ApiFehler, nurImNachbau } from "@/app/anbindung";

/* ===========================================================================
   Schritt 1 der Einrichtung.

   Fehler erscheinen erst, wenn der Nutzer ein Feld verlassen hat oder den
   Knopf gedrueckt hat - nicht beim Laden. Ein Formular, das schon beim
   Oeffnen rot ist, liest sich wie eine Zurechtweisung, bevor jemand etwas
   getan hat. Die Sternchen an den Beschriftungen sagen, was Pflicht ist.

   **Die Passwortregel steht davor, nicht erst dahinter** (seit dem
   2026-09-22): "Mindestens 10 Zeichen." als Hilfetext unter dem Feld. Das ist
   keine Zurechtweisung, sondern eine Bedingung, die man vorher wissen will -
   wer sie kennt, tippt einmal statt zweimal. Rueckmeldung des
   Projektinhabers.

   **Der Knopf ist immer Navy** (seit dem 2026-09-22). Vom 2026-09-14 bis
   dahin war er sekundaer, solange etwas fehlte, damit die Farbe nicht mehr
   verspricht, als der Druck einloest. Der Projektinhaber hat das umgedreht:
   ein grauer Knopf sieht aus wie ein gesperrter, und wer ihn fuer gesperrt
   haelt, drueckt nicht und erfaehrt nie, was fehlt. Gesperrt war er ohnehin
   nie - wer drueckt, sieht, was fehlt, und der Fokus springt auf das erste
   offene Feld.

   **Die beiden Haekchen sind fort** (ADR 0160). Statt zweier
   Pflicht-Einwilligungen steht ein Satz unter dem Knopf: wer ihn drueckt,
   akzeptiert die AGB und bestaetigt, die Datenschutzhinweise gelesen zu
   haben. Zwei Klicks weniger, und die Frage "worin willige ich hier
   eigentlich ein?" stellt sich nicht mehr.
   =========================================================================== */

type Feldname = "email" | "passwort";

export default function KontoAnlegen() {
  const router = useRouter();
  /* Wer schon angemeldet ist, bekommt hier kein „Konto erstellen“, sondern
     geht dorthin, wo er in der Einrichtung steht, oder auf den Start (Issue
     #1042; Nachpruefung vom 2026-10-15). Bis dahin zeigte die Seite einer
     angemeldeten Person E-Mail und Passwort, und der Knopf tat so, als lege
     er ein Konto an. Ohne Sitzung oder bei einem Fehler bleibt die Seite. */
  useEffect(() => {
    let aktiv = true;
    api()
      .einrichtungsstandLaden()
      .then((stand) => {
        if (!aktiv) return;
        router.replace(stand.weiter ? `/einrichtung/${stand.weiter}` : "/start");
      })
      .catch(() => {
        /* Nicht angemeldet: die Seite bleibt - ausser es laesst sich am
           Server kein Konto anlegen, dann „Anmelden“ (ADR 0453, #705). */
        if (aktiv && nurImNachbau("kontoAnlegen")) router.replace("/anmeldung");
      });
    return () => { aktiv = false; };
  }, [router]);

  const [email, setEmail] = useState("");
  const [passwort, setPasswort] = useState("");
  /* Welche Felder der Nutzer schon verlassen hat, und ob er einmal abgesendet
     hat. Erst eines von beidem macht einen Fehler sichtbar. */
  const [beruehrt, setBeruehrt] = useState<Set<Feldname>>(new Set());
  const [versucht, setVersucht] = useState(false);

  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<ApiFehler | null>(null);

  const pruefung: Record<Feldname, string | null> = {
    email:
      email.trim() === ""
        ? "Die E-Mail-Adresse fehlt."
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
          ? "Eine E-Mail-Adresse hat die Form name@beispiel.de."
          : null,
    passwort:
      passwort === ""
        ? "Das Passwort fehlt."
        : passwort.length < 10
          ? "Mindestens 10 Zeichen."
          : null,
  };

  /* Der Fehler vom Server hat Vorrang: er weiss Dinge, die das Formular nicht
     wissen kann, etwa dass die Adresse schon vergeben ist. */
  function zeige(feld: Feldname): string | undefined {
    if (fehler?.feld === feld) return fehler.message;
    if (!versucht && !beruehrt.has(feld)) return undefined;
    return pruefung[feld] ?? undefined;
  }

  function verlassen(feld: Feldname) {
    setBeruehrt((menge) => new Set(menge).add(feld));
  }

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    setVersucht(true);
    setFehler(null);

    /* Erst pruefen, dann senden. Der Fokus geht auf das erste Feld, das
       fehlt - sonst muss der Nutzer die Fehler selbst suchen. */
    const erstesOffen = (["email", "passwort"] as Feldname[]).find(
      (f) => pruefung[f] !== null,
    );
    if (erstesOffen) {
      const ziel = document.querySelector<HTMLElement>(`[name="${erstesOffen}"]`);
      ziel?.focus();
      return;
    }

    setLaeuft(true);
    try {
      await api().kontoAnlegen({
        email: email.trim(),
        passwort,
        /* Beide true, beide durch denselben Druck: der Satz unter dem Knopf
           sagt, was er bedeutet. `datenschutz_akzeptiert` traegt seinen Namen
           seitdem nicht mehr genau - es ist eine Kenntnisnahme und keine
           Einwilligung. Das Feld heisst am Server so; es umzubenennen ist dort
           zu entscheiden (ADR 0160, Offene Punkte). */
        agb_akzeptiert: true,
        datenschutz_akzeptiert: true,
      });
      router.push("/einrichtung/profil");
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f : new ApiFehler("unbekannt", "Unerwarteter Fehler."));
      setLaeuft(false);
    }
  }

  /* Kein Formular, das nichts anlegen kann; der Effekt oben leitet weiter. */
  if (nurImNachbau("kontoAnlegen")) return null;

  return (
    <Seitenrahmen
      aktuell="konto"
      titel="Konto erstellen"
    >
      {/* Hier stand bis zum 2026-09-18 ein Aufklapper "Wofuer ist dieses
          Konto?". Er ist auf Ansage des Projektinhabers weg: eine Frage, die
          niemand gestellt hat, ist keine Erklaerung, sondern eine zusaetzliche
          Zeile. Der Anlass von damals bleibt gueltig - im Nutzertest war eine
          Vermieterin unsicher, ob es um ein Bankkonto geht -, aber die Antwort
          darauf gehoert an eine Stelle, an der die Frage wirklich aufkommt,
          und nicht vor das Formular. Siehe designsystem.md, "Kein erfundener
          Anlass". */}
      <Karte>
        <form onSubmit={absenden} noValidate>
          <div className="grid gap-a4">
            <Feld
              beschriftung="E-Mail-Adresse"
              pflicht
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="name@beispiel.de"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => verlassen("email")}
              fehler={zeige("email")}
              /* Gruen erst mit der ganzen Adresse, nicht beim ersten Buchstaben:
                 "nico@" ist eingetragen, aber keine Adresse. Dieselbe Pruefung,
                 die spaeter den Fehler setzt. → ADR 0208 */
              gueltig={pruefung.email === null}
            />

            <Feld
              beschriftung="Passwort"
              pflicht
              type="password"
              name="passwort"
              autoComplete="new-password"
              hilfe="Mindestens 10 Zeichen."
              /* Gruener Haken, sobald die zehn erreicht sind - waehrend des
                 Tippens und nicht erst beim Verlassen des Feldes. Die Regel
                 stand vorher als Bedingung da; jetzt sagt dieselbe Zeile auch,
                 dass sie erfuellt ist. Wunsch des Projektinhabers vom
                 2026-09-22. */
              erfuellt={passwort.length >= 10}
              value={passwort}
              onChange={(e) => setPasswort(e.target.value)}
              onBlur={() => verlassen("passwort")}
              fehler={zeige("passwort")}
              /* Der Rahmen wird mit dem Haken zusammen gruen, nicht vorher. */
              gueltig={pruefung.passwort === null}
            />
          </div>

          {fehler && !fehler.feld ? (
            <p
              role="alert"
              className="mt-a4 flex items-start gap-a2 text-klein text-red"
            >
              <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
              <span>{fehler.message}</span>
            </p>
          ) : null}

          {/* Immer Navy, immer zu druecken.

              Vom 2026-09-14 bis zum 2026-09-22 war er sekundaer, solange
              etwas fehlte: die Farbe sollte nicht mehr versprechen, als der
              Druck einloest. Der Projektinhaber hat das umgedreht - "der
              Knopf sieht deaktiviert aus". Ein grauer Knopf wird fuer
              gesperrt gehalten, und wer ihn fuer gesperrt haelt, drueckt
              nicht; dann bleibt auch ungesagt, was fehlt. Was fehlt, sagt der
              Druck (ADR 0160). */}
          <Knopf
            art="primaer"
            type="submit"
            disabled={laeuft}
            className="mt-a5 w-full"
          >
            {laeuft ? "Konto wird erstellt …" : "Konto erstellen und fortfahren"}
          </Knopf>

          {/* Was der Druck bedeutet, steht unter dem Knopf und nicht in zwei
              Haekchen darueber (ADR 0160). Die beiden Verweise stehen im Satz
              und nicht eigenstaendig daneben - dieselbe Ausnahme, die schon
              fuer den frueheren Einwilligungstext galt, aus demselben Grund:
              wer sie lesen will, will sie genau hier. */}
          <p className="mt-a3 text-klein text-text/70">
            Mit dem Klick akzeptieren Sie die{" "}
            <Textverweis href="/agb" className="underline">
              Allgemeinen Geschäftsbedingungen
            </Textverweis>{" "}
            und bestätigen, die{" "}
            <Textverweis href="/datenschutz" className="underline">
              Datenschutzhinweise
            </Textverweis>{" "}
            gelesen zu haben.
          </p>

          {/* Zweiter Weg, nicht zweiter Rang: wer schon ein Konto hat, soll
              ihn sehen, ohne zu suchen.

              Bis zum 2026-09-18 standen hier ein Satz links und ein Knopf
              rechts, auseinandergezogen ueber die ganze Breite. Das waren zwei
              Bedienelemente fuer einen Weg, und dazwischen lag Platz, den das
              Auge ueberspringen muss. Jetzt ein Satz mit einem Verweis darin:
              Frage und Antwort stehen nebeneinander, und die Seite traegt
              weiterhin genau einen Knopf. */}
          <p className="mt-a4 pt-a4 border-t border-beige-32 text-klein text-text/70">
            Bereits registriert?{" "}
            {/* Im selben Tab: wer sich anmeldet, verlaesst die Einrichtung
                mit Absicht (ADR 0327, Punkt 3). */}
            <Textverweis href="/anmeldung" weiterfuehrend>Anmelden</Textverweis>
          </p>
        </form>
      </Karte>
    </Seitenrahmen>
  );
}
