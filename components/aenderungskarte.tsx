"use client";

import { useRef, useState } from "react";
import { Feld } from "./feld";
import { Hinweis } from "./schale";
import { Knopf, Textknopf, Textverweis } from "./knopf";
import { Radio, Radiogruppe } from "./auswahl";
import { ausObjekt, alsObjektaenderung, PRINZIP_INFO, PRINZIP_OFFEN, zahl } from "./objektformular";
import { ausBestand, alsEingabe, type MvForm } from "./mietverhaeltnisse-erfassung";
import { api, ApiFehler, type Objekt, type Abrechnungsprinzip } from "@/app/anbindung";
import { useFenster } from "./fenster";
import { einheitName } from "@/app/texte/einheitwahl";
import { EINHEIT_BEISPIEL, EINHEIT_BESCHRIFTUNG } from "@/app/texte/einheit";

/* ===========================================================================
   Eine Angabe am Abschluss ändern, ohne die Seite zu verlassen.

   Der Abschluss ist seit dem 2026-09-29 eine Prüfseite (ADR 0217). Wer dort
   einen Fehler sieht, soll ihn an Ort und Stelle berichtigen - bis dahin
   führte „Ändern" zurück in den Schritt, in dem die Angabe entstanden war.

   **Eine Karte je Block, nicht je Zeile:** das Haus, eine Einheit, ein
   Mietverhältnis. Dieselbe Karte wie beim Ergänzen (lueckenkarten.tsx, ADR
   0207). Seit dem 2026-09-29 als Folge: ab dem angeklickten Block kommen
   alle weiteren der Reihe nach (`Aenderungskarten` unten).

   **Gespeichert wird über die Wege der bestehenden Seiten**, aus demselben
   Grund wie dort: `objektSpeichern` nimmt die Einheiten mit,
   `mietverhaeltnisseSpeichern` legt alle Mietverhältnisse einer Einheit neu
   an. Wer nur die geänderte Angabe schickte, löschte den Rest. Deshalb laufen
   beide durch `ausObjekt`/`alsObjektaenderung` und `ausBestand`/`alsEingabe`,
   auf dem frisch geholten Bestand.

   **Stufen werden hier nicht bearbeitet.** Hat ein Mietverhältnis mehr als
   eine Vorauszahlung oder Personenzahl, führt die Karte für diese Angabe in
   den Mieterschritt. Eine Reihe von Stufen in einer kleinen Karte wäre ein
   zweites Formular neben dem ersten.
   =========================================================================== */

export type Aenderungsziel =
  | { art: "objekt"; objektId: string }
  | { art: "einheit"; objektId: string; einheitId: string }
  /* `nummer` ist die Stelle in der Einheit. Der Server legt die
     Mietverhältnisse einer Einheit beim Speichern neu an; wer im Durchgang
     das erste speichert, findet das zweite danach nicht mehr unter seiner
     alten Kennung, aber an derselben Stelle. */
  | { art: "mietverhaeltnis"; objektId: string; einheitId: string; mietverhaeltnisId: string; nummer: number };

/* Das Formular zu einem Mietverhältnis: über die Kennung, sonst über die Stelle. */
function mvStelle(formen: MvForm[], z: Extract<Aenderungsziel, { art: "mietverhaeltnis" }>): number {
  const gefunden = formen.findIndex((m) => m.schluessel === z.mietverhaeltnisId);
  return gefunden >= 0 ? gefunden : z.nummer < formen.length ? z.nummer : -1;
}

type Werte = Record<string, string>;

type Feldbeschreibung = {
  schluessel: string;
  beschriftung: string;
  pflicht?: boolean;
  type?: string;
  inputMode?: "numeric" | "decimal";
  einheit?: string;
  autoComplete?: string;
  /* Beispiel im leeren Feld. */
  platzhalter?: string;
};

type Aufbau = {
  titel: string;
  wo: string;
  felder: Feldbeschreibung[];
  /* Nur am Haus: das Abrechnungsprinzip als Auswahl statt als Feld. */
  prinzip: boolean;
  /* Angaben mit mehreren Stufen, die hier nicht zu ändern sind. */
  stufenHinweis: string | null;
};

const objektName = (o: Objekt) => `${o.strasse} ${o.hausnummer}`.trim() || o.bezeichnung;

/** Was auf der Karte steht und was schon drinsteht. */
function aufbau(z: Aenderungsziel, objekte: Objekt[]): { aufbau: Aufbau; werte: Werte } | null {
  const o = objekte.find((x) => x.id === z.objektId);
  if (!o) return null;

  if (z.art === "objekt") {
    const f = ausObjekt(o).objekt;
    return {
      aufbau: {
        titel: "Objekt ändern",
        wo: objektName(o),
        prinzip: true,
        stufenHinweis: null,
        felder: [
          { schluessel: "strasse", beschriftung: "Straße", pflicht: true, autoComplete: "address-line1" },
          { schluessel: "hausnummer", beschriftung: "Hausnummer", pflicht: true },
          { schluessel: "plz", beschriftung: "Postleitzahl", pflicht: true, inputMode: "numeric", autoComplete: "postal-code" },
          { schluessel: "ort", beschriftung: "Ort", pflicht: true, autoComplete: "address-level2" },
          { schluessel: "tag", beschriftung: "Abrechnungsjahr beginnt, Tag", pflicht: true, inputMode: "numeric" },
          { schluessel: "monat", beschriftung: "Abrechnungsjahr beginnt, Monat", pflicht: true, inputMode: "numeric" },
        ],
      },
      werte: {
        strasse: f.strasse, hausnummer: f.hausnummer, plz: f.plz, ort: f.ort,
        tag: f.wirtschaftsjahr_beginn_tag, monat: f.wirtschaftsjahr_beginn_monat,
        prinzip: f.abrechnungsprinzip,
      },
    };
  }

  const ei = o.einheiten.findIndex((e) => e.id === z.einheitId);
  if (ei < 0) return null;
  const einheit = o.einheiten[ei];

  if (z.art === "einheit") {
    const f = ausObjekt(o).einheiten[ei];
    return {
      aufbau: {
        titel: "Einheit ändern",
        wo: `${objektName(o)}, ${einheitName(einheit.bezeichnung, ei + 1)}`,
        prinzip: false,
        stufenHinweis: null,
        /* Lage und Zimmer seit dem 2026-10-02: der Pruefbildschirm des
           Mietvertrags fuehrt nach der Uebernahme ueber diese Karte zum
           Berichtigen, und dort stehen beide. */
        felder: [
          { schluessel: "bezeichnung", beschriftung: EINHEIT_BESCHRIFTUNG, pflicht: true, platzhalter: EINHEIT_BEISPIEL },
          { schluessel: "zimmer", beschriftung: "Zimmer", inputMode: "numeric" },
          { schluessel: "wohnflaeche", beschriftung: "Wohnfläche", inputMode: "decimal", einheit: "m²" },
          ...(o.ist_weg ? [{ schluessel: "miteigentumsanteil", beschriftung: "Miteigentumsanteil", inputMode: "decimal" as const }] : []),
        ],
      },
      werte: { bezeichnung: f.bezeichnung, zimmer: f.zimmer, wohnflaeche: f.wohnflaeche, miteigentumsanteil: f.miteigentumsanteil },
    };
  }

  const alleFormen = ausBestand(o)[z.einheitId] ?? [];
  const form = alleFormen[mvStelle(alleFormen, z)];
  if (!form) return null;
  const vzEine = form.vorauszahlungen.length <= 1;
  const pzEine = form.personenzahlen.length <= 1;
  /* Die Kaltmiete wie die Vorauszahlung: nur mit einer Stufe hier, sonst im
     Schritt "Mieter". Wer bei mehreren Stufen einen Betrag schickt, ebnet die
     Mietgeschichte ein (Issue #44). Seit dem 2026-10-02. */
  const kmEine = form.kaltmieten.length <= 1;
  const mehrere = [!kmEine ? "Kaltmiete" : null, !vzEine ? "Vorauszahlung" : null, !pzEine ? "Personenzahl" : null].filter(Boolean);
  return {
    aufbau: {
      titel: "Mietverhältnis ändern",
      wo: `${objektName(o)}, ${einheitName(einheit.bezeichnung, ei + 1)}`,
      prinzip: false,
      stufenHinweis: mehrere.length
        ? `${mehrere.join(" und ")} ${mehrere.length === 1 ? "hat" : "haben"} mehrere Stufen und ${mehrere.length === 1 ? "wird" : "werden"} im Schritt „Mieter“ geändert.`
        : null,
      felder: [
        { schluessel: "vorname", beschriftung: "Vorname des Hauptmieters", pflicht: true },
        { schluessel: "nachname", beschriftung: "Nachname des Hauptmieters", pflicht: true },
        { schluessel: "beginn", beschriftung: "Mietbeginn", pflicht: true, type: "date" },
        { schluessel: "ende", beschriftung: "Mietende", type: "date" },
        ...(kmEine ? [{ schluessel: "kaltmiete", beschriftung: "Kaltmiete je Monat", pflicht: true, inputMode: "decimal" as const, einheit: "€" }] : []),
        { schluessel: "kaution", beschriftung: "Kaution", inputMode: "decimal" as const, einheit: "€" },
        ...(vzEine
          ? [
              { schluessel: "betriebskosten", beschriftung: "Vorauszahlung Betriebskosten", pflicht: true, inputMode: "decimal" as const, einheit: "€" },
              { schluessel: "heizkosten", beschriftung: "Vorauszahlung Heizkosten", inputMode: "decimal" as const, einheit: "€" },
            ]
          : []),
        ...(pzEine ? [{ schluessel: "personen", beschriftung: "Personen", inputMode: "decimal" as const }] : []),
      ],
    },
    werte: {
      vorname: form.vorname, nachname: form.nachname, beginn: form.beginn, ende: form.ende,
      kaltmiete: form.kaltmieten[0]?.a ?? "", kaution: form.kaution,
      betriebskosten: form.vorauszahlungen[0]?.a ?? "", heizkosten: form.vorauszahlungen[0]?.b ?? "",
      personen: form.personenzahlen[0]?.a ?? "",
    },
  };
}

/** Was nicht stimmt, als Satz. Null: alles in Ordnung. */
function pruefe(a: Aufbau, w: Werte): string | null {
  const offen = a.felder.filter((f) => f.pflicht && (w[f.schluessel] ?? "").trim() === "").map((f) => f.beschriftung);
  if (offen.length > 0) return offen.length === 1 ? `${offen[0]} fehlt noch.` : `Es fehlen noch: ${offen.join(", ")}.`;
  if (a.prinzip) {
    const tag = zahl(w.tag ?? "");
    const monat = zahl(w.monat ?? "");
    if (tag === null || tag < 1 || tag > 31) return "Der Tag liegt zwischen 1 und 31.";
    if (monat === null || monat < 1 || monat > 12) return "Der Monat liegt zwischen 1 und 12.";
  }
  if (w.ende && w.beginn && w.ende < w.beginn) return "Das Mietende liegt vor dem Mietbeginn.";
  return null;
}

/* Stufen, die am alten Mietbeginn begannen, ziehen mit ihm um. Sonst begänne
   eine Vorauszahlung vor dem Vertrag, oder nach dem vorverlegten Beginn gäbe
   es Wochen ohne. Stufen mit eigenem Stichtag bleiben, wo sie sind. */
function stufenMitBeginn<S extends { gueltig_ab: string }>(stufen: S[], alt: string, neu: string): S[] {
  if (alt === neu) return stufen;
  return stufen.map((s) => (s.gueltig_ab === alt ? { ...s, gueltig_ab: neu } : s));
}

async function speichere(z: Aenderungsziel, a: Aufbau, w: Werte): Promise<void> {
  const bestand = await api().objekteLaden();
  const o = bestand.find((x) => x.id === z.objektId);
  if (!o) throw new Error("Das Objekt wurde nicht gefunden. Bitte laden Sie die Seite neu.");

  if (z.art === "objekt" || z.art === "einheit") {
    const { objekt, einheiten } = ausObjekt(o);
    if (z.art === "objekt") {
      await api().objektSpeichern(o.id, alsObjektaenderung({
        ...objekt,
        strasse: (w.strasse ?? "").trim(), hausnummer: (w.hausnummer ?? "").trim(),
        plz: (w.plz ?? "").trim(), ort: (w.ort ?? "").trim(),
        wirtschaftsjahr_beginn_tag: (w.tag ?? "").trim(), wirtschaftsjahr_beginn_monat: (w.monat ?? "").trim(),
        abrechnungsprinzip: (w.prinzip as Abrechnungsprinzip) || objekt.abrechnungsprinzip,
      }, einheiten));
      return;
    }
    const neu = einheiten.map((e) =>
      e.id === z.einheitId
        ? {
            ...e,
            bezeichnung: (w.bezeichnung ?? e.bezeichnung).trim(),
            zimmer: (w.zimmer ?? e.zimmer).trim(),
            wohnflaeche: (w.wohnflaeche ?? "").trim(),
            miteigentumsanteil: (w.miteigentumsanteil ?? e.miteigentumsanteil).trim(),
          }
        : e,
    );
    await api().objektSpeichern(o.id, alsObjektaenderung(objekt, neu));
    return;
  }

  const formen = ausBestand(o)[z.einheitId] ?? [];
  const i = mvStelle(formen, z);
  if (i < 0) throw new Error("Das Mietverhältnis wurde nicht gefunden. Bitte laden Sie die Seite neu.");
  const alt = formen[i];
  const beginn = w.beginn ?? alt.beginn;
  const neu: MvForm = {
    ...alt,
    vorname: (w.vorname ?? "").trim(),
    nachname: (w.nachname ?? "").trim(),
    beginn,
    ende: w.ende ?? "",
    kaltmieten: stufenMitBeginn(alt.kaltmieten, alt.beginn, beginn),
    vorauszahlungen: stufenMitBeginn(alt.vorauszahlungen, alt.beginn, beginn),
    personenzahlen: stufenMitBeginn(alt.personenzahlen, alt.beginn, beginn),
  };
  if (a.felder.some((f) => f.schluessel === "kaution")) neu.kaution = (w.kaution ?? "").trim();
  if (a.felder.some((f) => f.schluessel === "kaltmiete")) {
    const erste = neu.kaltmieten[0];
    neu.kaltmieten = [{ ...(erste ?? { schluessel: "neu", gueltig_ab: beginn, b: "" }), a: (w.kaltmiete ?? "").trim() }];
  }
  if (a.felder.some((f) => f.schluessel === "betriebskosten")) {
    const erste = neu.vorauszahlungen[0];
    neu.vorauszahlungen = [{
      ...(erste ?? { schluessel: "neu", gueltig_ab: "" }),
      a: (w.betriebskosten ?? "").trim(),
      b: (w.heizkosten ?? "").trim(),
    }];
  }
  if (a.felder.some((f) => f.schluessel === "personen")) {
    const erste = neu.personenzahlen[0];
    const p = (w.personen ?? "").trim();
    neu.personenzahlen = p === "" ? [] : [{ ...(erste ?? { schluessel: "neu", gueltig_ab: "" }), a: p, b: "" }];
  }
  formen[i] = neu;
  await api().mietverhaeltnisseSpeichern(z.einheitId, formen.map(alsEingabe));
}

type Phase = "herein" | "steht" | "hinaus";

/**
 * Die Karten zum Ändern, eine nach der anderen.
 *
 * Wunsch des Projektinhabers vom 2026-09-29: wer einmal in „Ändern" ist, soll
 * nicht jeden Block einzeln öffnen und speichern müssen. Ab dem angeklickten
 * Block kommen alle folgenden der Reihe nach, wie die Lückenkarten (ADR 0207):
 * die Karte fliegt nach links hinaus, die nächste kommt von rechts.
 *
 * „Weiter" speichert nur, wenn sich etwas geändert hat. Wer nichts ändert,
 * blättert - ohne Aufruf an den Server und ohne Wartezeit. Jede Karte, die
 * so verlassen wurde, gilt als angesehen.
 */
export function Aenderungskarten({
  ziele,
  beginnBei,
  objekte,
  angesehen,
  neuLaden,
  schliessen,
}: {
  /** Alle Blöcke der Seite, in ihrer Reihenfolge. */
  ziele: Aenderungsziel[];
  beginnBei: number;
  /** Der jüngste Stand. Nach jedem Speichern kommt er frisch herein. */
  objekte: Objekt[];
  /** Eine Karte wurde verlassen - mit den Werten, die sie zuletzt trug. */
  angesehen: (ziel: Aenderungsziel, werte: Record<string, string>) => void;
  /** Holt den Stand neu, nachdem gespeichert wurde. */
  neuLaden: () => Promise<unknown>;
  schliessen: () => void;
}) {
  const [stelle, setStelle] = useState(Math.min(Math.max(beginnBei, 0), ziele.length - 1));
  /* Der Aufbau als eigene Kopie: nach dem Speichern kommt der Bestand frisch
     herein, und die Karte, die gerade hinausfliegt, soll dabei nicht ihren
     Inhalt wechseln. Die nächste baut sich erst beim Hereinkommen auf. */
  const [karte, setKarte] = useState(() => aufbau(ziele[stelle], objekte));
  const [werte, setWerte] = useState<Werte>(karte?.werte ?? {});
  const [phase, setPhase] = useState<Phase>("herein");
  const [fehler, setFehler] = useState<string | null>(null);
  /* Gespeichert wird im Hintergrund, nacheinander in einer Kette (wie bei den
     Lückenkarten, 2026-09-30): die nächste Karte kommt sofort. Was nicht
     angekommen ist, kommt beim Schließen mit seiner Eingabe zurück. */
  const kette = useRef<Promise<void>>(Promise.resolve());
  const gescheitert = useRef<{ stelle: number; werte: Werte; meldung: string }[]>([]);
  const [speichert, setSpeichert] = useState(false);
  /* Ein Zähler je Karte, damit React eine neue Karte als neues Element baut:
     so läuft ihr Auftritt, und der Zeiger springt ins erste Feld. */
  const [nummer, setNummer] = useState(0);
  /* Ob nach dem Hinausfliegen geschlossen wird statt weitergeblättert. */
  const [ende, setEnde] = useState(false);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ offen: karte !== null, onEscape: speichert ? null : () => void zumachen() });

  if (!karte) return null;
  if (speichert) {
    return (
      <div
        ref={ref}
        className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center p-a4 backdrop-blur-md"
        style={{ background: "var(--color-abdunklung)" }}
      >
        <p role="status" className="rounded-full bg-[var(--glas-schwebend)] px-a4 py-a2 text-klein shadow-[var(--shadow-schwebend)]">
          Wird gespeichert …
        </p>
      </div>
    );
  }
  const a = karte.aufbau;
  const letzte = stelle >= ziele.length - 1;
  const geaendert = JSON.stringify(werte) !== JSON.stringify(karte.werte);

  function weiter(e: React.FormEvent) {
    e.preventDefault();
    if (phase === "hinaus") return;
    if (geaendert) {
      const satz = pruefe(a, werte);
      if (satz) {
        setFehler(satz);
        return;
      }
      setFehler(null);
      const z = ziele[stelle];
      const w = werte;
      const hier = stelle;
      kette.current = kette.current
        .then(() => speichere(z, a, w))
        .catch((f: unknown) => {
          gescheitert.current.push({
            stelle: hier,
            werte: w,
            meldung: f instanceof ApiFehler || f instanceof Error ? f.message : "Die Angabe konnte nicht gespeichert werden.",
          });
        });
    }
    angesehen(ziele[stelle], werte);
    setEnde(letzte);
    setPhase("hinaus");
  }

  /* Schließen wartet, bis die Kette leer ist, und lädt einmal neu. Ist etwas
     gescheitert, kommt diese Karte mit ihrer Eingabe und dem Grund zurück. */
  async function zumachen() {
    setSpeichert(true);
    await kette.current;
    await neuLaden().catch(() => undefined);
    const erster = gescheitert.current.shift();
    setSpeichert(false);
    if (!erster) {
      schliessen();
      return;
    }
    const neu = aufbau(ziele[erster.stelle], objekte);
    if (!neu) {
      schliessen();
      return;
    }
    setStelle(erster.stelle);
    setKarte(neu);
    setWerte(erster.werte);
    setFehler(erster.meldung);
    setEnde(false);
    setNummer((x) => x + 1);
    setPhase("herein");
  }

  /* Die Karte ist draußen: die nächste herein, oder zu. Bei reduzierter
     Bewegung dauert die Animation 0,01 ms (globals.css) und endet trotzdem. */
  function angekommen() {
    if (phase === "herein") {
      setPhase("steht");
      return;
    }
    if (phase !== "hinaus") return;
    if (ende) {
      void zumachen();
      return;
    }
    /* Die nächste Karte baut sich aus dem Stand, der jetzt da ist - nach
       einem Speichern also schon aus dem frischen. Ist ein Block nicht mehr
       zu finden, wird er übersprungen. */
    let n = stelle + 1;
    let neu = n < ziele.length ? aufbau(ziele[n], objekte) : null;
    while (!neu && n < ziele.length - 1) {
      n += 1;
      neu = aufbau(ziele[n], objekte);
    }
    if (!neu) {
      void zumachen();
      return;
    }
    setStelle(n);
    setKarte(neu);
    setWerte(neu.werte);
    setFehler(null);
    setNummer((x) => x + 1);
    setPhase("herein");
  }

  return (
    <div
      ref={ref}
      /* Wie bei den Lückenkarten: der Abschluss bleibt als Ort sichtbar, aber
         nichts darauf ist in diesem Moment zu tun. */
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <form
        key={nummer}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        aria-describedby={`${titelId}-wo`}
        onSubmit={weiter}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) angekommen();
        }}
        className={
          "w-[560px] max-w-full max-h-full overflow-y-auto bg-[var(--glas-schwebend)] "
          + "relative border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 "
          + "shadow-[var(--shadow-schwebend)] "
          + (phase === "hinaus" ? "karte-hinaus" : phase === "herein" ? "karte-herein" : "")
        }
      >
        {ziele.length > 1 ? (
          <p className="text-klein text-text/60 zahlen" aria-live="polite">{`${stelle + 1} von ${ziele.length}`}</p>
        ) : null}
        <h2 id={titelId} className="mt-a1 text-h3">{a.titel}</h2>
        <p id={`${titelId}-wo`} className="mt-a2 text-fliess text-text/70">{a.wo}</p>

        {fehler ? <Hinweis art="fehler" className="mt-a4">{fehler}</Hinweis> : null}

        <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
          {a.felder.map((f, i) => (
            <Feld
              key={f.schluessel}
              autoFocus={i === 0}
              beschriftung={f.beschriftung}
              pflicht={f.pflicht}
              type={f.type}
              inputMode={f.inputMode}
              einheit={f.einheit}
              autoComplete={f.autoComplete}
              placeholder={f.platzhalter}
              value={werte[f.schluessel] ?? ""}
              onChange={(e) => setWerte((w) => ({ ...w, [f.schluessel]: e.target.value }))}
            />
          ))}
        </div>

        {a.prinzip ? (
          /* „Noch offen“ wie im Objektformular, aus derselben Quelle
             (`PRINZIP_OFFEN`, ADR 0353; Nachpruefung zu #1044). */
          <Radiogruppe beschriftung="Was zählt für das Abrechnungsjahr?" nebeneinander info={PRINZIP_INFO} className="mt-a4"
            hilfe={werte.prinzip ? undefined : PRINZIP_OFFEN}>
            <Radio name="aenderung-prinzip" wert="abfluss" gewaehlt={werte.prinzip as Abrechnungsprinzip}
              onWaehlen={() => setWerte((w) => ({ ...w, prinzip: "abfluss" }))} titel="Wann bezahlt wurde" />
            <Radio name="aenderung-prinzip" wert="leistung" gewaehlt={werte.prinzip as Abrechnungsprinzip}
              onWaehlen={() => setWerte((w) => ({ ...w, prinzip: "leistung" }))} titel="Wann die Leistung erbracht wurde" />
          </Radiogruppe>
        ) : null}

        {a.stufenHinweis ? (
          <p className="mt-a4 text-klein text-text/70">
            {a.stufenHinweis}{" "}
            <Textverweis href="/einrichtung/mietverhaeltnisse?zurueck=abschluss">Zum Schritt „Mieter“</Textverweis>
          </p>
        ) : null}

        <div className="mt-a5 flex items-center justify-end gap-a4">
          <Textknopf onClick={() => void zumachen()}>
            Schließen
          </Textknopf>
          {/* Ohne Änderung blättert der Knopf nur, mit Änderung speichert er
              zuerst. Beschriftet nach dem, was er tut. */}
          <Knopf art="primaer" type="submit" disabled={phase === "hinaus"}>
            {geaendert ? (letzte ? "Speichern" : "Speichern und weiter") : letzte ? "Fertig" : "Weiter"}
          </Knopf>
        </div>
      </form>
    </div>
  );
}
