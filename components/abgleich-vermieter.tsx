"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { api, ApiFehler, REGISTER_JE_FORM, type Gesellschaftsform, type Profil } from "@/app/anbindung";
import type { Namensabgleich, Namensrolle } from "@/lib/vertrag";
import { Hinweis } from "./schale";
import { useFenster } from "./fenster";
import { Knopf, Textverweis } from "./knopf";
import { Feld, Liste } from "./feld";
import { Radio, Radiogruppe } from "./auswahl";
import {
  GESELLSCHAFTSFORMEN,
  alsProfilanfrage,
  ausProfil,
  profilMaengel,
  type Profilwerte,
} from "./profilformular";

/* ===========================================================================
   Der Vertrag nennt einen anderen Vermieter als das Profil.

   Seit dem 2026-10-02 ein Fenster in der Mitte und nicht mehr nur ein Satz
   unter der Zeile "Vermieter". Rueckmeldung des Projektinhabers: Widerspricht
   ein Dokument dem, was der Vermieter selbst angegeben hat, soll das System
   es nicht nebenbei vermerken, sondern fragen.

   **Drei Antworten und nicht eine.** Ein abweichender Name heisst nicht, dass
   das Profil falsch ist. Haeufig ist es ein frueherer Eigentuemer. Wer dann
   "uebernehmen" drueckt, stellt sein ganzes Konto auf den Namen des
   Verkaeufers - das Profil gilt fuer alle Objekte, und Abrechnungen gehen
   unter diesem Namen hinaus. Deshalb:

   1. **Das bin ich oder meine Gesellschaft.** Seit dem 2026-10-12 (Issue
      #910) bleibt das Profil dabei, wie es ist: die Felder stehen mit dem
      Profilnamen da, und der Name vom Blatt ist nur zur Wahl („… vom Vertrag
      übernehmen“), wie beim Absender (ADR 0312). Gespeichert wird nur, wenn
      der Vermieter etwas aendert. Bis dahin standen hier der Wortlaut des
      Vertrags, und im Lauf vom 2026-10-08 trug das Profil am Ende den Namen
      einer Verwaltung samt „vertreten durch“.
   2. **Ein frueherer Eigentuemer, der Mieter wohnt noch dort.** Es aendert
      sich nichts; weiter mit dem Pruefen. Was aus dem Vertrag nach einem
      Verkauf wird, behauptet das Fenster nicht - das ist eine Rechtsfrage und
      im Projekt ungeprueft (lib/server/vertragsvorschlag.ts).
   3. **Ein frueherer Eigentuemer, der Mieter ist ausgezogen.** Weiter zu
      "Mieter ausgezogen" (ADR 0223).

   Der Hinweis selbst kommt vom Server und wird bei jedem Laden des Vorschlags
   neu gegen das Profil gerechnet. Nach Antwort 1 laedt die Seite neu, und er
   ist weg.
   =========================================================================== */

/* Die fuenf Rollen eines Namens (ADR 0389, #910, #945). Die Antwort gilt je
   Name, ueber alle Vertraege und Abrechnungen, und liegt am Server.
   PLATZHALTER fuer Titel und Hilfe. */
export const ROLLEN: { wert: Namensrolle; titel: string; hilfe: string }[] = [
  { wert: "bin_ich", titel: "Das bin ich oder meine Gesellschaft", hilfe: "Ihre Profildaten bleiben, wie sie sind." },
  { wert: "vertrete_ich", titel: "Ich vertrete den Vermieter", hilfe: "Sie handeln für ihn, etwa als Bevollmächtigter." },
  { wert: "hausverwaltung", titel: "Meine Hausverwaltung", hilfe: "Sie verwaltet das Objekt für Sie." },
  { wert: "frueherer_eigentuemer", titel: "Ein früherer Eigentümer", hilfe: "Der Vertrag stammt aus der Zeit vor Ihnen." },
  { wert: "fremd", titel: "Jemand anderes, nicht mein Vertrag", hilfe: "Der Vertrag geht ins Archiv, und es entsteht kein Mietverhältnis." },
];

/* Wie der gelesene Name im Profil stuende: als Gesellschaft, wenn er wie eine
   klingt, sonst als Person. Ein Vorschlag, den der Vermieter im Fenster
   sieht und aendern kann - nichts davon wird ohne ihn gespeichert. */
const FORM_AM_NAMEN: [RegExp, Gesellschaftsform][] = [
  [/\bgmbh\s*&\s*co\.?\s*kg\b/i, "gmbh_co_kg"],
  [/\begbr\b/i, "egbr"],
  [/\bgbr\b/i, "gbr"],
  [/\bgmbh\b/i, "gmbh"],
  [/\bug\b/i, "ug"],
  [/\bag\b/i, "ag"],
  [/\bweg\b|eigentümergemeinschaft/i, "weg"],
  [/erbengemeinschaft/i, "erbengemeinschaft"],
];

export function vorschlagAusVermieter(gelesen: string, p: Profilwerte): Profilwerte {
  const name = gelesen.trim().replace(/\s+/g, " ");
  const form = FORM_AM_NAMEN.find(([muster]) => muster.test(name))?.[1] ?? null;
  if (form) {
    return {
      ...p,
      rechtsform: "gesellschaft",
      gesellschaftsname: name,
      gesellschaftsform: form,
      registernummer: form === p.gesellschaftsform ? p.registernummer : "",
    };
  }
  /* Eine Person: der letzte Teil als Nachname. Bei "Maria von der Linde"
     falsch geteilt - deshalb stehen beide Felder im Fenster und lassen sich
     berichtigen. */
  const teile = name.split(" ");
  const nachname = teile.length > 1 ? teile[teile.length - 1] : name;
  const vorname = teile.length > 1 ? teile.slice(0, -1).join(" ") : "";
  return { ...p, rechtsform: "privatperson", vorname, nachname, gesellschaftsname: "", gesellschaftsform: "" };
}

/* Hat der Vermieter im Fenster etwas am Profil geaendert? Verglichen wird,
   was gespeichert wuerde; ohne Aenderung kein `PUT /api/profil` (Issue #910,
   Sollwert A1). */
export function profilGeaendert(werte: Profilwerte, profil: Profil): boolean {
  return JSON.stringify(alsProfilanfrage(werte)) !== JSON.stringify(alsProfilanfrage(ausProfil(profil)));
}

/* Ob angepasst werden soll, ohne abzustuerzen: `alsProfilanfrage` wirft,
   solange Rechtsform oder Gesellschaftsform offen sind (profilformular.tsx).
   Wer ein Privatprofil hat und „Gesellschaft“ waehlt, sah deshalb beim
   naechsten Zeichnen nur noch „This page couldn't load“ (Nachpruefung,
   Runde 4). Mit Maengeln wird nicht verglichen; der Knopf heisst dann
   „Weiter prüfen“, und sein Druck zeigt die Maengel. */
export function profilAnzupassen(werte: Profilwerte, profil: Profil): boolean {
  return Object.keys(profilMaengel(werte)).length === 0 && profilGeaendert(werte, profil);
}

export function AbgleichVermieter({
  belegId,
  schluessel,
  abgleich,
  onSchliessen,
  onBeantwortet,
}: {
  belegId: string;
  /* Der Schluessel des Hinweises `vertrag_anderer_vermieter`, an dem die
     Antwort liegt. */
  schluessel: string;
  /* Was der Server verglichen hat: Name, Vertreter, Profilname, Datei,
     Mieter, Anschrift, Lage und eine Vorbelegung (ADR 0389). */
  abgleich: Namensabgleich;
  /* „Später“: das Fenster geht, sonst nichts. */
  onSchliessen: () => void;
  /* Nach der gespeicherten Antwort: sie gilt fuer alle Vertraege mit diesem
     Namen, die Seite holt deshalb alle Vorschlaege neu (#910). Bei einem
     frueheren Eigentuemer, dessen Mieter ausgezogen ist, geht es statt
     dessen weiter zu „Mieter ausgezogen“ (ADR 0223; Nico am 2026-10-22). */
  onBeantwortet: (weiter: { ausgezogen: boolean }) => void | Promise<void>;
}) {
  const [rolle, setRolle] = useState<Namensrolle | "">(abgleich.vorbelegung?.rolle ?? "");
  const [wohnt, setWohnt] = useState<"" | "ja" | "nein">("");
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ onEscape: laeuft ? null : onSchliessen });

  async function weiter() {
    if (rolle === "") return;
    setLaeuft(true);
    setFehler(null);
    try {
      /* Am Server, nicht im Browser: „Das bin ich“ galt bis zum 2026-10-22
         per sessionStorage fuer alle Vertraege der Sitzung, auch fuer
         welche mit wirklich anderem Vermieter (#910). */
      await api().hinweisBeantworten(belegId, { schluessel, antwort: rolle });
      await onBeantwortet({ ausgezogen: rolle === "frueherer_eigentuemer" && wohnt === "nein" });
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Antwort wurde nicht gespeichert.");
      setLaeuft(false);
    }
  }

  const ort = [abgleich.anschrift, abgleich.lage].filter(Boolean).join(", ");
  return createPortal(
    /* Ueber ein Portal am <body>, wie die Fenster in dokument-dateien.tsx und
       mieter-ausgezogen.tsx: die Karte hat einen Weichzeichner und waere sonst
       der Rahmen fuer `fixed`. */
    <div
      ref={ref}
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        tabIndex={-1}
        className="outline-none w-[560px] max-w-full max-h-full overflow-y-auto bg-[var(--glas-schwebend)] backdrop-blur-2xl backdrop-saturate-150 border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 shadow-[var(--shadow-schwebend)]"
      >
        <h2 id={titelId} className="text-h3">Uns ist etwas aufgefallen</h2>
        {/* Welcher Vertrag: Datei (Klick oeffnet sie), Mieter, Anschrift und
            Lage, alles vom Server (#910). */}
        {abgleich.datei || abgleich.mieter.length > 0 || ort ? (
          <p className="mt-a1 text-klein text-text/60">
            {abgleich.datei ? (
              <Textverweis href={`/dokumente/${encodeURIComponent(belegId)}`} className="text-klein">{abgleich.datei}</Textverweis>
            ) : null}
            {[abgleich.mieter.join(", "), ort].filter(Boolean).map((t) => <span key={t}>{" · "}{t}</span>)}
          </p>
        ) : null}
        <p className="mt-a2 text-fliess text-text/70">
          Dieser Vertrag nennt als Vermieter <strong className="text-text">{abgleich.gelesen}</strong>
          {abgleich.vertreter ? <>, vertreten durch <strong className="text-text">{abgleich.vertreter}</strong></> : null}
          {abgleich.profilname ? <>. In Ihren Profildaten steht <strong className="text-text">{abgleich.profilname}</strong></> : null}
          .
        </p>
        {abgleich.vorbelegung ? (
          <p className="mt-a2 text-klein text-text/60">
            Ähnlich wie „{abgleich.vorbelegung.name}“, den Sie schon kennen. Die Wahl dazu ist vorbelegt.
          </p>
        ) : null}

        <Radiogruppe beschriftung="Wer ist der Vermieter im Vertrag?" rahmen spalten={1} className="mt-a5">
          {ROLLEN.map((r) => (
            <Radio key={r.wert} name={titelId} wert={r.wert} gewaehlt={rolle} titel={r.titel} hilfe={r.hilfe} rahmen onWaehlen={setRolle} />
          ))}
        </Radiogruppe>

        {/* Beim frueheren Eigentuemer die Frage, ob der Mieter noch dort
            wohnt: ausgezogen fuehrt weiter zu „Mieter ausgezogen“.
            PLATZHALTER fuer den Wortlaut. */}
        {rolle === "frueherer_eigentuemer" ? (
          <Radiogruppe beschriftung="Wohnt der Mieter noch dort?" rahmen spalten={1} className="einblenden mt-a4">
            <Radio name={`${titelId}-wohnt`} wert="ja" gewaehlt={wohnt} titel="Ja, er wohnt noch dort" hilfe="Sie prüfen den Vertrag weiter." rahmen onWaehlen={setWohnt} />
            <Radio name={`${titelId}-wohnt`} wert="nein" gewaehlt={wohnt} titel="Nein, er ist ausgezogen" hilfe="Sie nennen den Tag des Auszugs." rahmen onWaehlen={setWohnt} />
          </Radiogruppe>
        ) : null}

        {/* Kein Fenster aendert die Profildaten (ADR 0389, Lasse, Frage 15). */}
        <p className="mt-a3 text-klein text-text/60">
          Stimmen Ihre Profildaten nicht?{" "}
          <Textverweis href="/einstellungen/konto" className="text-klein">Profildaten öffnen</Textverweis>
        </p>

        {fehler ? <Hinweis art="fehler" className="mt-a3">{fehler}</Hinweis> : null}

        <div className="mt-a5 flex flex-wrap justify-end gap-a3">
          <Knopf art="still" onClick={onSchliessen} disabled={laeuft}>Später</Knopf>
          <Knopf art="primaer" onClick={() => void weiter()} disabled={laeuft || rolle === "" || (rolle === "frueherer_eigentuemer" && wohnt === "")}>
            {laeuft ? "Wird gespeichert …" : rolle === "frueherer_eigentuemer" && wohnt === "nein" ? "Weiter zu „Mieter ausgezogen“" : "Weiter prüfen"}
          </Knopf>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* Das Profil aus dem gelesenen Namen, mit denselben Pflichtfeldern wie im
   Profil (`profilMaengel`). Seit dem 2026-10-03 ein eigener Baustein, weil
   ihn zwei Fenster zeigen: der Vermieter im Vertrag und der Absender der
   Abrechnung (components/abgleich-absender.tsx). */
export function ProfilAusName({
  name,
  werte,
  onAendern,
  versucht,
}: {
  /* Fuer die Namen der Radioknoepfe, je Fenster eindeutig. */
  name: string;
  werte: Profilwerte;
  onAendern: (w: Profilwerte) => void;
  versucht: boolean;
}) {
  const maengel = profilMaengel(werte);
  const register = werte.gesellschaftsform ? REGISTER_JE_FORM[werte.gesellschaftsform] : undefined;
  const setze = (feld: keyof Profilwerte) => (e: { target: { value: string } }) => onAendern({ ...werte, [feld]: e.target.value });
  return (
    <div className="einblenden mt-a5 grid gap-a4">
      {/* Dieselben Woerter wie im Profil (components/profilformular.tsx),
          ein Wort je Sache (ADR 0145). */}
      <Radiogruppe beschriftung="Rechtsform" pflicht rahmen fehler={versucht ? maengel.rechtsform : undefined}>
        <Radio
          name={`${name}-form`}
          wert="privatperson"
          gewaehlt={werte.rechtsform}
          titel="Privatperson"
          hilfe="Einzeleigentümer"
          rahmen
          onWaehlen={(r) => onAendern({ ...werte, rechtsform: r })}
        />
        <Radio
          name={`${name}-form`}
          wert="gesellschaft"
          gewaehlt={werte.rechtsform}
          titel="Gesellschaft"
          hilfe="GbR, GmbH, WEG"
          rahmen
          onWaehlen={(r) => onAendern({ ...werte, rechtsform: r })}
        />
      </Radiogruppe>
      {werte.rechtsform === "gesellschaft" ? (
        <>
          <Feld
            beschriftung="Name der Gesellschaft"
            pflicht
            value={werte.gesellschaftsname}
            onChange={setze("gesellschaftsname")}
            fehler={versucht ? maengel.gesellschaftsname : undefined}
          />
          <Liste
            beschriftung="Rechtsform der Gesellschaft"
            pflicht
            moeglichkeiten={[{ wert: "", text: "Rechtsform wählen" }, ...GESELLSCHAFTSFORMEN]}
            value={werte.gesellschaftsform}
            onChange={setze("gesellschaftsform")}
            fehler={versucht ? maengel.gesellschaftsform : undefined}
          />
          {register ? (
            <Feld
              beschriftung="Registernummer"
              info={`${register}. Die Nummer steht in Ihrem Registerauszug.`}
              value={werte.registernummer}
              onChange={setze("registernummer")}
            />
          ) : null}
        </>
      ) : (
        <div className="grid gap-a4 tablet:grid-cols-2">
          <Feld beschriftung="Vorname" pflicht value={werte.vorname} onChange={setze("vorname")} fehler={versucht ? maengel.vorname : undefined} />
          <Feld beschriftung="Nachname" pflicht value={werte.nachname} onChange={setze("nachname")} fehler={versucht ? maengel.nachname : undefined} />
        </div>
      )}
      {/* Die Anschrift wird hier nicht gefragt: sie steht im Profil
          schon, und das Fenster soll eine Frage stellen und nicht das
          Profil nachbauen. Gesagt wird es trotzdem, weil sie im Kopf
          jeder Abrechnung steht. */}
      <p className="text-klein text-text/60">
        Ihre Anschrift im Profil bleibt: {werte.strasse} {werte.hausnummer}, {werte.plz} {werte.ort}. Ändern können
        Sie sie in den Einstellungen.
      </p>
    </div>
  );
}
