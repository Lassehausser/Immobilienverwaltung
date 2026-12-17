"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { abmelden, api } from "@/app/anbindung";
import { IconPfeilLinks } from "./icons";
import { Verweisknopf } from "./knopf";
import { Karte } from "./schale";
import { Wortmarke } from "./wortmarke";

/* ===========================================================================
   Am Handy nur schauen und einwerfen (#1519, entschieden von Lasse und Nico
   am 2026-11-02, Wortlaut Nico 2026-11-03).

   Am Handy gehen: Anmelden und Passwort, die Zentrale, Objekte ansehen,
   Dokumente ansehen, Dokumente hochladen (jede Art, #1578), Rechnungen
   pruefen und uebernehmen (Mietvertraege am Computer, #1578), und Abmelden im Account-Menue. Alles andere sagt, was es dort gibt, etwa
   „Abrechnungen erstellen Sie am Computer oder Tablet.“, mit einem Weg zur
   Zentrale (ADR 0468). Die Einstellungen ganz: „Passwort aendern“, das am Handy
   bleiben sollte, gibt es in der Anwendung nicht (Stand 2026-11-03); ein
   neues Passwort setzt man ueber den Verweis aus der E-Mail
   (app/passwort-setzen, ausserhalb dieser Sperre).

   **Handy heisst: Touch und die kuerzere Seite unter 600 px.** So greift die
   Sperre auch am Handy im Querformat, das breiter ist als 600 px. Das
   kleinste iPad hat als kuerzere Seite 744 px und bekommt das ganze Produkt.
   Ein schmales Fenster am Computer hat eine Maus und bleibt, wie es ist.
   Dieselbe Abfrage steht in app/globals.css an `.nicht-am-handy`.
   =========================================================================== */

export const HANDY = "(pointer: coarse) and (max-width: 599px), (pointer: coarse) and (max-height: 599px)";

function abonnieren(melden: () => void): () => void {
  const m = window.matchMedia(HANDY);
  m.addEventListener("change", melden);
  return () => m.removeEventListener("change", melden);
}

/* Am Server und beim ersten Zeichnen nein: die Seite steht dann kurz da,
   bevor die Sperre greift. Andersherum stuende am Computer kurz die Sperre. */
export function useHandy(): boolean {
  return useSyncExternalStore(abonnieren, () => window.matchMedia(HANDY).matches, () => false);
}

/* Die Seiten der Anwendung, die es am Handy gibt. Alles andere unter
   (anwendung) ist gesperrt; eine neue Seite ist es also von allein. */
const AM_HANDY: readonly RegExp[] = [
  /^\/start$/,
  /^\/objekte$/,
  /^\/objekte\/(?!neu$)[^/]+$/,
  /^\/dokumente$/,
  /* Mietvertraege prueft man am Computer oder Tablet (#1578, Nico
     2026-11-09): ihre Pruefseite fragt unsicher Gelesenes als Feld ab, und
     am Handy wird nichts von Hand eingetragen. */
  /^\/dokumente\/(?!vertraege$)[^/]+$/,
  /^\/belege$/,
  /^\/belege\/[^/]+$/,
];

export function amHandyErlaubt(pfad: string): boolean {
  const ohneSchraegstrich = pfad.length > 1 ? pfad.replace(/\/+$/, "") : pfad;
  return AM_HANDY.some((r) => r.test(ohneSchraegstrich));
}

/* Ein Verweis, der am Handy auf die Sperre fuehrte, faellt dort weg: die
   Zeile bleibt zu lesen, fuehrt aber nirgendwohin. Gibt das Ziel zurueck,
   oder undefined, wenn es am Handy gesperrt ist. */
export function useZielAmHandy(): (href: string | undefined) => string | undefined {
  const handy = useHandy();
  return (href) => (href && handy && !amHandyErlaubt(href.split(/[?#]/)[0]) ? undefined : href);
}

/* „Rechnung“ am Computer und Tablet, „Dokument“ am Handy: dort wird jedes
   Dokument hochgeladen und gelesen, und von Hand eingetragen wird nichts
   (#1578). Am Computer fuehrt derselbe Knopf weiter auch zur Eingabe von
   Hand (ADR 0454). Per CSS und nicht per `useHandy`, damit beim ersten
   Zeichnen nichts springt. Der ganze Satz in einem Teil, sonst setzt der
   Knopf seinen Abstand zwischen die Woerter. */
export function RechnungOderDokument() {
  return (
    <>
      <span className="handy:hidden">Rechnung hinzufügen</span>
      <span className="hidden handy:inline">Dokument hinzufügen</span>
    </>
  );
}

/* Dasselbe fuer Ueberschrift und Ablage der Hochladen-Seite (ADR 0472,
   offener Punkt 1): bis zum 2026-11-11 kam der Wortlaut dort aus
   `useHandy`, und am Handy stand beim ersten Zeichnen kurz „Rechnung
   erfassen“. */
export function AmHandyAnders({ sonst, amHandy }: { sonst: string; amHandy: string }) {
  return (
    <>
      <span className="handy:hidden">{sonst}</span>
      <span className="hidden handy:inline">{amHandy}</span>
    </>
  );
}

export const SATZ_GESPERRT = "Diese Seite gibt es am Computer oder Tablet.";
export const SATZ_EINRICHTUNG = "Ihr Account steht. Die Einrichtung geht am Computer oder Tablet weiter.";
export const SATZ_EINRICHTUNG_FERTIG = "Die Einrichtung ändern Sie am Computer oder Tablet.";
export const SATZ_OHNE_OBJEKT = "Legen Sie Ihr Objekt am Computer oder Tablet an. Danach lassen sich Dokumente hier zuordnen.";

/* Die Sperre nennt, was gesperrt ist (ADR 0468): wer von einem Verweis aus
   einer E-Mail kommt, soll wissen, wofuer er an den Computer muss. Bis zum
   2026-11-05 stand fuer alles derselbe Satz. Die erste passende Zeile gilt. */
const GESPERRT_WAS: readonly [RegExp, string][] = [
  [/^\/abrechnungen(\/|$)/, "Abrechnungen erstellen Sie am Computer oder Tablet."],
  [/^\/finanzen(\/|$)/, "Die Finanzen sehen Sie am Computer oder Tablet."],
  [/^\/einstellungen(\/|$)/, "Die Einstellungen ändern Sie am Computer oder Tablet."],
  [/^\/hilfe(\/|$)/, "Die Hilfe lesen Sie am Computer oder Tablet."],
  [/^\/objekte\/neu$/, "Objekte legen Sie am Computer oder Tablet an."],
  [/^\/objekte\/[^/]+\//, "Das Objekt ändern Sie am Computer oder Tablet."],
  [/^\/dokumente\/vertraege$/, "Das Prüfen der Dokumente findet am Computer oder Tablet statt."],
  [/^\/dokumente\/[^/]+\//, "Das Dokument ändern Sie am Computer oder Tablet."],
];

export function satzGesperrt(pfad: string): string {
  return GESPERRT_WAS.find(([r]) => r.test(pfad))?.[1] ?? SATZ_GESPERRT;
}

/* Satz und ein Weg zur Zentrale. Der Knopf ist ein Ausweg und kein Umweg
   mit Rueckziel (ADR 0373): von der Sperre gibt es nichts, wohin man
   zurueckkehren wollte (ADR 0468, Lasse 2026-11-05). */
function Sperrkarte({ satz, zurZentrale = true }: { satz: string; zurZentrale?: boolean }) {
  return (
    <Karte className="mt-a5">
      <p className="font-semibold text-balance">{satz}</p>
      {zurZentrale ? (
        <Verweisknopf href="/start" className="mt-a4">
          Zur Zentrale
        </Verweisknopf>
      ) : null}
    </Karte>
  );
}

/* Um jede Seite der Anwendung (app/(anwendung)/layout.tsx).

   Beim ersten Zeichnen weiss die Seite noch nicht, ob sie am Handy steht
   (`useHandy` sagt dort nein). Damit eine gesperrte Seite nicht kurz
   aufblitzt, steht die Sperre dann schon da, nur am Handy sichtbar, und
   versteckt per CSS alles, was nach ihr kommt (`.handysperre ~ *` in
   globals.css). Am Computer ist sie unsichtbar, und die Seite bleibt, wie
   sie ist. */
export function Handysperre({ children }: { children: React.ReactNode }) {
  const handy = useHandy();
  const pfad = usePathname();
  /* Eine neue Rechnung ohne Objekt liesse sich keinem Haus zuordnen, und
     ein Objekt legt man am Handy nicht an. */
  const neueRechnung = handy && pfad === "/belege/neu";
  const [ohneObjekt, setOhneObjekt] = useState(false);
  useEffect(() => {
    if (!neueRechnung) return;
    let aktiv = true;
    api()
      .objekteLaden()
      .then((os) => {
        if (aktiv) setOhneObjekt(os.length === 0);
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, [neueRechnung]);

  const gesperrt = !amHandyErlaubt(pfad);
  if (!handy) {
    if (!gesperrt) return <>{children}</>;
    return (
      <>
        <div className="handysperre hidden handy:block">
          <Sperrkarte satz={satzGesperrt(pfad)} />
        </div>
        {children}
      </>
    );
  }
  if (gesperrt) return <Sperrkarte satz={satzGesperrt(pfad)} />;
  if (neueRechnung && ohneObjekt) return <Sperrkarte satz={SATZ_OHNE_OBJEKT} zurZentrale={false} />;
  return <>{children}</>;
}

/* Um die Einrichtung (app/einrichtung/layout.tsx). Am Handy bleibt nur
   „Konto erstellen“; danach geht es am Computer oder Tablet weiter. */
export function Einrichtungssperre({ children }: { children: React.ReactNode }) {
  const handy = useHandy();
  const pfad = usePathname();
  const sperrt = handy && pfad !== "/einrichtung/konto";
  /* Wer schon eingerichtet ist und eine alte Adresse der Einrichtung
     oeffnet, liest nicht „Ihr Account steht“, sondern bekommt den Weg zur
     Zentrale (ADR 0468). Bis die Antwort da ist, gilt der Satz fuer neue
     Accounts: das ist der Fall der Einladung. */
  const [fertig, setFertig] = useState(false);
  useEffect(() => {
    if (!sperrt) return;
    let aktiv = true;
    api()
      .einrichtungsstandLaden()
      .then((stand) => {
        if (aktiv) setFertig(!stand.weiter);
      })
      .catch(() => undefined);
    return () => {
      aktiv = false;
    };
  }, [sperrt]);
  if (!sperrt) return <>{children}</>;
  return (
    <main className="mx-auto flex min-h-dvh max-w-[480px] flex-col items-start justify-center px-a4 py-a6">
      <Wortmarke />
      <p className="mt-a5 text-h3 font-semibold text-balance">{fertig ? SATZ_EINRICHTUNG_FERTIG : SATZ_EINRICHTUNG}</p>
      {fertig ? (
        <Verweisknopf href="/start" className="mt-a4">
          Zur Zentrale
        </Verweisknopf>
      ) : null}
      {/* Ohne Leiste gaebe es hier keinen Weg hinaus. Wie „Abmelden“ unten
          in der Leiste (hauptnavigation.tsx): Sitzung am Server beenden,
          dann die Anmeldung mit vollem Neuladen. */}
      <button
        type="button"
        onClick={async () => {
          await abmelden();
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/anmeldung");
        }}
        className={
          "mt-a5 -ml-a2 flex items-center gap-a2 min-h-[var(--groesse-klick)] rounded-full cursor-pointer px-a2 " +
          "text-klein text-text/60 uebergang-bedien " +
          "hover:bg-[var(--glas-navy-12)] hover:text-text active:bg-[var(--glas-navy-20)] " +
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
        }
      >
        <IconPfeilLinks className="shrink-0" groesse={20} />
        Abmelden
      </button>
    </main>
  );
}
