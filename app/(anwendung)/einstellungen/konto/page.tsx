"use client";

import { useEffect, useRef, useState } from "react";
import { Bereichsseite } from "@/components/einstellungen";
import { Karte, Hinweis, Ueberschrift } from "@/components/schale";
import { Pflichthinweis } from "@/components/feld";
import { Knopf, Textknopf } from "@/components/knopf";
import { Uebersichtszeile, Stiftknopf } from "@/components/uebersicht";
import { Maengelliste } from "@/components/maengelliste";
import {
  Profilformular,
  LEERES_PROFIL,
  ausProfil,
  alsProfilanfrage,
  profilMaengel,
  PROFILFELDER,
  GESELLSCHAFTSFORMEN,
  type Profilwerte,
  type Profilfeld,
  profilfehlerVomServer,
  profilstelle,
} from "@/components/profilformular";
import { useNachSpeichern } from "@/app/nach-speichern";
import { api, ApiFehler } from "@/app/anbindung";
import { DatenHerunterladen } from "@/components/daten-herunterladen";

/* ===========================================================================
   Einstellungen > Konto (ADR 0134): Name, Rechtsform und Anschrift - das
   Formular aus Schritt 2 der Einrichtung, ohne deren Rahmen (ADR 0132). Kein
   Entwurf im Browser, kein "Weiter", nur Speichern. Der Erfolgshinweis
   bleibt stehen, bis jemand wieder tippt.

   "Konto" und nicht "Persoenliche Daten", weil der Bereich wachsen wird:
   E-Mail, Passwort, spaeter Abmelden gehoeren hierher, sobald der Vertrag
   sie hergibt.

   Seit dem 2026-09-29 steht ein vorhandenes Profil als Übersicht; der Stift
   öffnet das Formular, „Speichern" und „Abbrechen" schließen es. Ohne Profil
   steht das Formular gleich offen - dort ist noch etwas anzulegen.
   → ADR 0221
   =========================================================================== */
export default function KontoSeite() {
  const nachSpeichern = useNachSpeichern();
  const [profil, setProfil] = useState<Profilwerte>(LEERES_PROFIL);
  /* Das Tor wie in der Einrichtung: bis die Antwort da ist, ueberschriebe
     sie sonst, was jemand schon getippt hat. */
  const [geladen, setGeladen] = useState(false);
  /* Scheitert das Laden, steht kein Formular da: ein leeres ueberschriebe
     beim Speichern das gespeicherte Profil (Gesamtpruefung vom
     2026-10-19). Kein Profil ist kein Fehler - dann kommt null. */
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  const [ladeversuch, setLadeversuch] = useState(0);
  const [fehler, setFehler] = useState<ApiFehler | null>(null);
  const [gespeichert, setGespeichert] = useState(false);
  /* Wie in der Einrichtung: ein Mangel wird sichtbar, wenn der Nutzer das Feld
     verlassen oder einmal gespeichert hat - nicht vorher. → ADR 0160 */
  const [beruehrt, setBeruehrt] = useState<Set<Profilfeld>>(new Set());
  const [versucht, setVersucht] = useState(false);
  /* Der gespeicherte Stand, zum Zeigen und für „Abbrechen". Null: es gibt
     noch kein Profil. */
  const [stand, setStand] = useState<Profilwerte | null>(null);
  const [bearbeiten, setBearbeiten] = useState(false);

  useEffect(() => {
    let aktiv = true;
    api()
      .profilLaden()
      .then((p) => {
        if (aktiv && p) {
          setProfil(ausProfil(p));
          setStand(ausProfil(p));
        }
        /* Ohne Profil bleiben die Felder leer, und Speichern legt es an. */
        if (aktiv) setGeladen(true);
      })
      .catch((e: unknown) => {
        if (aktiv) setLadefehler(e instanceof ApiFehler ? e.message : "Ihre Angaben konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [ladeversuch]);

  const maengel = profilMaengel(profil);
  const sichtbar: Partial<Record<Profilfeld, string>> = {};
  for (const f of PROFILFELDER) {
    if (maengel[f] && (versucht || beruehrt.has(f))) sichtbar[f] = maengel[f];
  }

  /* Gespeichert wird im Hintergrund (2026-09-30, Wunsch des Projektinhabers:
     keine Wartezeit durch Speichern). Die Übersicht zeigt sofort die neuen
     Angaben; scheitert der Aufruf, steht das Formular mit der Eingabe und dem
     Grund wieder offen. Mehrere Speichervorgänge laufen nacheinander. */
  const kette = useRef<Promise<void>>(Promise.resolve());

  function speichern() {
    setVersucht(true);
    setFehler(null);
    setGespeichert(false);
    if (!geladen) return;

    /* Erst pruefen, dann senden; der Fokus geht in das erste fehlende Feld.
       Bis zum 2026-09-22 war der Knopf stattdessen gesperrt - und sagte
       damit nicht, was fehlte. */
    const erstesOffen = PROFILFELDER.find((f) => maengel[f]);
    if (erstesOffen) {
      document.querySelector<HTMLElement>(`[name="${erstesOffen}"]`)?.focus();
      return;
    }

    const vorher = stand;
    const eingabe = profil;
    setStand(eingabe);
    setBearbeiten(false);
    setVersucht(false);
    setBeruehrt(new Set());
    kette.current = kette.current.then(async () => {
      try {
        await api().profilSpeichern(alsProfilanfrage(eingabe));
        setGespeichert(true);
        /* Zurueck in den Ablauf, wenn man aus ihm kam (ADR 0473). */
        nachSpeichern();
      } catch (f) {
        setStand(vorher);
        setProfil(eingabe);
        setBearbeiten(true);
        setFehler(f instanceof ApiFehler ? f : new ApiFehler("unbekannt", "Unerwarteter Fehler."));
        /* Der Cursor ins erste Feld, an dem der Server etwas bemaengelt
           (ADR 0334, #983), wie oben beim eigenen Befund. */
        const amServer = profilfehlerVomServer(f);
        const erstesRot = PROFILFELDER.find((x) => amServer[x]);
        if (erstesRot) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[name="${erstesRot}"]`)?.focus());
      }
    });
  }

  return (
    <Bereichsseite titel="Konto">
      <Ueberschrift
        titel="Ihre Angaben"
        rang={3}
        info={
          "Name und Anschrift stehen als Absender auf jeder Abrechnung, die an einen "
          + "Mieter geht. Bei einer Gesellschaft ist es deren Name und Anschrift."
        }
      />
      {ladefehler ? (
        <Hinweis
          art="fehler"
          titel="Ihre Angaben ließen sich nicht laden"
          className="mt-a3"
          aktion={
            <Knopf art="sekundaer" groesse="klein" onClick={() => { setLadefehler(null); setLadeversuch((n) => n + 1); }}>
              Wiederholen
            </Knopf>
          }
        >
          {ladefehler} Damit nichts überschrieben wird, steht das Formular erst da, wenn Ihre Angaben geladen sind.
        </Hinweis>
      ) : geladen && stand && !bearbeiten ? (
        <Karte className="mt-a3">
          <Kontouebersicht
            w={stand}
            bearbeiten={() => {
              setGespeichert(false);
              setBearbeiten(true);
            }}
          />
          {gespeichert ? (
            <Hinweis art="erfolg" titel="Gespeichert" className="mt-a4">
              Ihre Angaben sind übernommen.
            </Hinweis>
          ) : null}
        </Karte>
      ) : (
      <Karte className="mt-a3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            speichern();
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
              werte={profil}
              onAendern={(teil) => {
                setGespeichert(false);
                setProfil((w) => ({ ...w, ...teil }));
              }}
              fehler={fehler}
              feldfehler={sichtbar}
            />
          </div>

          {fehler && !fehler.feld ? (
            <Maengelliste fehler={fehler} titel="Nicht gespeichert" stelle={profilstelle} className="mt-a4" />
          ) : null}
          {gespeichert ? (
            <Hinweis art="erfolg" titel="Gespeichert" className="mt-a4">
              Ihre Angaben sind übernommen.
            </Hinweis>
          ) : null}

          <div className="mt-a4 flex items-center justify-end gap-a4">
            {stand ? (
              <Textknopf
                onClick={() => {
                  setProfil(stand);
                  setBearbeiten(false);
                  setVersucht(false);
                  setBeruehrt(new Set());
                  setFehler(null);
                }}
                className="text-klein"
              >
                Abbrechen
              </Textknopf>
            ) : null}
            <Knopf art="primaer" type="submit">
              {stand ? "Speichern" : "Angaben speichern"}
            </Knopf>
          </div>
        </form>
      </Karte>
      )}
      <DatenHerunterladen />
    </Bereichsseite>
  );
}

/* Das Profil als Übersicht (ADR 0221): ein Block, ein Stift. Leere freiwillige
   Angaben stehen nicht da; eine Zeile „—" für jede fehlende Telefonnummer
   wäre Rauschen. */
function Kontouebersicht({ w, bearbeiten }: { w: Profilwerte; bearbeiten: () => void }) {
  const name = [w.vorname, w.nachname].map((t) => t.trim()).filter(Boolean).join(" ");
  const gesellschaft = w.rechtsform === "gesellschaft";
  const form = GESELLSCHAFTSFORMEN.find((f) => f.wert === w.gesellschaftsform)?.text;
  const anschrift = [[w.strasse, w.hausnummer].map((t) => t.trim()).filter(Boolean).join(" "), [w.plz, w.ort].map((t) => t.trim()).filter(Boolean).join(" ")]
    .filter(Boolean).join(", ");
  return (
    <>
      <div className="flex items-center justify-between gap-a3">
        <span className="font-medium truncate">{gesellschaft && w.gesellschaftsname.trim() ? w.gesellschaftsname : name}</span>
        <Stiftknopf was="Ihre Angaben" onClick={bearbeiten} />
      </div>
      <dl className="mt-a2">
        <Uebersichtszeile bezeichnung="Name" wert={name} fehlt={name ? null : "fehlt"} />
        <Uebersichtszeile
          bezeichnung="Rechtsform"
          wert={gesellschaft ? `Gesellschaft${form ? `, ${form}` : ""}` : "Privatperson"}
          fehlt={w.rechtsform === "" ? "fehlt" : null}
        />
        {gesellschaft && w.registernummer.trim() ? <Uebersichtszeile bezeichnung="Registernummer" wert={w.registernummer} /> : null}
        {w.telefon.trim() ? <Uebersichtszeile bezeichnung="Telefonnummer" wert={w.telefon} /> : null}
        {w.emailWeitere.trim() ? <Uebersichtszeile bezeichnung="Weitere E-Mail-Adresse" wert={w.emailWeitere} /> : null}
        <Uebersichtszeile bezeichnung="Anschrift" wert={anschrift} fehlt={anschrift ? null : "fehlt"} />
      </dl>
    </>
  );
}
