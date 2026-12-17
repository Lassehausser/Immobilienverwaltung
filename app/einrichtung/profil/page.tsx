"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ladeEntwurf, speichereEntwurf, loescheEntwurf } from "@/app/entwurf";
import { Seitenrahmen, Fusszeile } from "@/components/seitenrahmen";
import { Karte, Hinweis } from "@/components/schale";
import { Pflichthinweis } from "@/components/feld";
import { Knopf, Verweisknopf } from "@/components/knopf";
import { Maengelliste } from "@/components/maengelliste";
import { IconPfeilRechts } from "@/components/icons";
import {
  Profilformular,
  LEERES_PROFIL,
  ausProfil,
  alsProfilanfrage,
  profilMaengel,
  PROFILFELDER,
  type Profilwerte,
  type Profilfeld,
  profilfehlerVomServer,
  profilstelle,
} from "@/components/profilformular";
import { api, ApiFehler } from "@/app/anbindung";

/* Die Felder stehen seit dem 2026-09-19 in components/profilformular.tsx,
   weil dasselbe Formular auch unter "Einstellungen" steht (ADR 0132). Hier
   bleibt, was den Schritt ausmacht: der Entwurf im Browser, das Laden des
   Gespeicherten, "Weiter zu den Unterlagen". */

/* Die Form des Entwurfs fuer diesen Schritt: die Werte des Formulars. Die
   Mechanik in app/entwurf.ts kennt components/ und app/anbindung/ bewusst
   nicht. Wer im Baustein ein Feld aendert, zieht FASSUNG in app/entwurf.ts
   hoch. */
type Profilentwurf = Profilwerte;

export default function PersoenlicheAngaben() {
  const router = useRouter();

  const [werte, setWerte] = useState<Profilwerte>(LEERES_PROFIL);

  /* Steht fest, was schon gespeichert ist? Bis dahin ist das Formular nicht
     bereit - und zwar als Tor, nicht als Nebenwirkung leerer Felder. Sonst
     gewinnt, wer schneller tippt als das Netz antwortet: die Antwort kaeme
     spaeter und ueberschriebe die frische Eingabe. */
  const [geladen, setGeladen] = useState(false);
  /* Scheitert das Laden, steht kein Formular da: ein leeres ueberschriebe
     beim "Weiter" das gespeicherte Profil (Gesamtpruefung vom 2026-10-19,
     wie unter Einstellungen › Konto). Kein Profil ist kein Fehler - dann
     kommt null. */
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  const [ladeversuch, setLadeversuch] = useState(0);

  /* Was schon gespeichert ist, wird geladen. Bis zum 2026-09-14 tat diese
     Seite das nicht: sie begann immer leer, obwohl `profilLaden` existierte
     und angebunden war. Wer zurueckging - ueber den Knopf oder ueber die
     Fortschrittsleiste - stand vor einem leeren Formular und ueberschrieb
     beim naechsten "Weiter" sein gespeichertes Profil mit dem, was er neu
     tippte. Muster wie in Schritt 4.

     Server und Entwurf werden zusammen geholt und der Zustand **einmal**
     gesetzt. Zwei getrennte Effekte wuerden flackern und sich gegenseitig
     ueberschreiben.

     Der Entwurf gewinnt, wo er dasteht. Er entsteht nur, wenn jemand getippt
     und nicht auf "Weiter" gedrueckt hat - der Serverwert ist dann
     zwangslaeufig der aeltere. Der einzige Fall, in dem es andersherum ist,
     sind zwei Reiter auf demselben Konto; das ist in einer Einrichtung selten
     und der Verlust dort kleiner als der, den wir beheben. */
  useEffect(() => {
    let aktiv = true;
    Promise.all([
      api().profilLaden(),
      ladeEntwurf<Profilentwurf>("profil"),
    ])
      .then(([p, entwurf]) => {
        if (!aktiv) return;
        if (p !== null) setWerte(ausProfil(p));
        /* Ein leerer Entwurf gewinnt nicht: er entsteht, wenn jemand die
           Seite nur angesehen hat, und traegt nichts, was verloren gehen
           koennte. Seit das Profil auch unter "Einstellungen" gespeichert
           wird (ADR 0132), verdeckte er sonst dort Eingetragenes. */
        if (entwurf && JSON.stringify(entwurf) !== JSON.stringify(LEERES_PROFIL)) setWerte(entwurf);
        setGeladen(true);
      })
      .catch((e: unknown) => {
        if (aktiv) setLadefehler(e instanceof ApiFehler ? e.message : "Ihre Angaben konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [ladeversuch]);

  /* Spiegelt das Formular in den Browserspeicher, damit ein "Zurueck" es nicht
     mehr verschluckt.

     `if (!geladen) return;` ist die wichtigste Zeile hier: ohne sie schriebe
     der erste Durchlauf das leere Anfangsformular ueber einen guten Entwurf,
     bevor Server und Entwurf ueberhaupt gelesen sind. */
  useEffect(() => {
    if (!geladen) return;
    void speichereEntwurf<Profilentwurf>("profil", werte);
  }, [geladen, werte]);

  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<ApiFehler | null>(null);

  /* Welche Felder der Nutzer schon verlassen hat, und ob er einmal abgesendet
     hat. Erst eines von beidem macht einen Mangel sichtbar - sonst steht das
     Formular rot da, bevor jemand getippt hat. Muster wie in
     app/einrichtung/konto/page.tsx (ADR 0160). */
  const [beruehrt, setBeruehrt] = useState<Set<Profilfeld>>(new Set());
  const [versucht, setVersucht] = useState(false);

  const maengel = profilMaengel(werte);

  /* Der Knopf ist nie gesperrt. Ein gesperrter Knopf sagt nicht, was fehlt:
     wer ihn nicht druecken kann, erfaehrt nie, warum. Seit ADR 0160 gilt das
     fuer die Einrichtung - hier stand bis zum 2026-09-22 noch `disabled`, und
     die vier Adressfelder trugen nicht einmal den Stern. */
  const sichtbar: Partial<Record<Profilfeld, string>> = {};
  for (const f of PROFILFELDER) {
    if (maengel[f] && (versucht || beruehrt.has(f))) sichtbar[f] = maengel[f];
  }

  async function weiter() {
    setVersucht(true);
    setFehler(null);

    /* Solange nicht feststeht, was gespeichert ist, wird nicht gespeichert:
       sonst gewinnt, wer schneller tippt als das Netz antwortet. */
    if (!geladen || laeuft) return;

    /* Erst pruefen, dann senden. Der Fokus geht in das erste Feld, das fehlt -
       sonst muss der Nutzer die Fehler selbst suchen. */
    const erstesOffen = PROFILFELDER.find((f) => maengel[f]);
    if (erstesOffen) {
      document.querySelector<HTMLElement>(`[name="${erstesOffen}"]`)?.focus();
      return;
    }

    setLaeuft(true);
    try {
      await api().profilSpeichern(alsProfilanfrage(werte));
      /* Gespeichert heisst: kein Entwurf mehr. Ihn stehen zu lassen hiesse,
         beim naechsten Zurueckgehen den frischen Stand mit einem ueberholten
         Formular zu ueberdecken. */
      await loescheEntwurf("profil");
      router.push("/einrichtung/upload");
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f : new ApiFehler("unbekannt", "Unerwarteter Fehler."));
      /* Der Cursor ins erste Feld, an dem der Server etwas bemaengelt
         (ADR 0334, #983), wie oben beim eigenen Befund. */
      const amServer = profilfehlerVomServer(f);
      const erstesRot = PROFILFELDER.find((x) => amServer[x]);
      if (erstesRot) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[name="${erstesRot}"]`)?.focus());
      setLaeuft(false);
    }
  }

  return (
    <Seitenrahmen
      aktuell="profil"
      titel="Persönliche Angaben"
    >
      <Karte>
        {ladefehler ? (
          <>
            <Hinweis
              art="fehler"
              titel="Ihre Angaben ließen sich nicht laden"
              aktion={
                <Knopf art="sekundaer" groesse="klein" onClick={() => { setLadefehler(null); setLadeversuch((n) => n + 1); }}>
                  Wiederholen
                </Knopf>
              }
            >
              {ladefehler} Damit nichts überschrieben wird, steht das Formular erst da, wenn Ihre Angaben geladen sind.
            </Hinweis>
            <Fusszeile>
              <Verweisknopf href="/einrichtung/konto" art="still">
                Zurück
              </Verweisknopf>
            </Fusszeile>
          </>
        ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            weiter();
          }}
          noValidate
        >
          <Pflichthinweis className="mb-a4" />

          <div
            onBlur={(e) => {
              const feld = (e.target as HTMLElement).getAttribute("name");
              if (feld && (PROFILFELDER as string[]).includes(feld)) {
                setBeruehrt((menge) => new Set(menge).add(feld as Profilfeld));
              }
            }}
          >
            <Profilformular
              knapp
              werte={werte}
              onAendern={(teil) => setWerte((w) => ({ ...w, ...teil }))}
              fehler={fehler}
              feldfehler={sichtbar}
            />
          </div>

          {/* Die Absage des Servers als Liste, nicht als Satz. Er schickt
              `maengel` mit; bis zum 2026-09-22 stand hier nur `fehler.message`,
              also "Die Angaben sind nicht vollstaendig." ohne zu sagen, welche.
              Genau der Fall, fuer den components/maengelliste.tsx gebaut
              worden ist. */}
          {fehler && !fehler.feld ? (
            <Maengelliste fehler={fehler} stelle={profilstelle} className="mt-a4" />
          ) : null}

          <Fusszeile>
            <Verweisknopf href="/einrichtung/konto" art="still">
              Zurück
            </Verweisknopf>
            <Knopf art="primaer" type="submit" disabled={laeuft}>
              {laeuft ? "Wird gespeichert …" : "Weiter zu den Mietverträgen"}
              <IconPfeilRechts groesse={20} />
            </Knopf>
          </Fusszeile>
        </form>
        )}
      </Karte>
    </Seitenrahmen>
  );
}
