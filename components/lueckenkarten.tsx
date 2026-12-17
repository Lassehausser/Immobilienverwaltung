"use client";

import { useRef, useState } from "react";
import { Feld, Liste } from "./feld";
import { Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { ausObjekt, alsObjektaenderung, HEIZUNGSARTEN } from "./objektformular";
import { ausBestand, alsEingabe, type MvForm } from "./mietverhaeltnisse-erfassung";
import { api, ApiFehler, type Objekt } from "@/app/anbindung";
import type { Luecke, Lueckenziel } from "@/app/einrichtung/abschluss/vollstaendigkeit";
import { useFenster } from "./fenster";

/* ===========================================================================
   Was fehlt, wird auf dem Abschluss ergänzt, nicht auf einer anderen Seite.

   Bis zum 2026-09-24 schickte jede Lücke des Abschlusses mit „Angabe
   ergänzen" zurück in den Schritt, in dem sie entstanden war, und von dort
   wieder hierher. Für eine fehlende Postleitzahl hieß das: Seite wechseln,
   Feld suchen, zurück. Wunsch des Projektinhabers: die Lücke kommt zum
   Vermieter, nicht er zu ihr.

   Eine Karte je Lücke, groß in der Mitte, der Hintergrund verschwimmt.
   Bestätigen speichert, die Karte fliegt nach links hinaus, die nächste von
   rechts herein. → ADR 0207

   **Eine Karte je Lücke und nicht je Eingabefeld.** Straße, Hausnummer,
   Postleitzahl und Ort stehen auf einer Karte, Vor- und Nachname ebenso. Vier
   Flüge für eine Anschrift wären Bewegung um der Bewegung willen.

   **Gespeichert wird über die Wege der bestehenden Seiten**, nicht über
   eigene. Beide Aufrufe ersetzen statt zu ergänzen: `objektSpeichern` nimmt
   die Einheiten mit, `mietverhaeltnisseSpeichern` legt alle
   Mietverhältnisse einer Einheit neu an. Wer nur die fehlende Angabe
   schickte, löschte den Rest. Deshalb gehen beide durch `ausObjekt` und
   `alsObjektaenderung` bzw. `ausBestand` und `alsEingabe` — dieselben
   Umwandlungen, mit denen die Objekt- und die Mieterseite speichern.

   **Und über denselben Bestand.** Vor jedem Speichern holt die Karte die
   Objekte über `objekteLaden`, die Quelle der beiden Seiten, und nicht über
   die Übersicht, aus der der Abschluss seine Lücken rechnet. Beide führen
   den Typ `Objekt`; dass sie auch dieselben Felder füllen, ist nirgends
   festgehalten, und ein fehlendes Feld ginge hier beim Ersetzen verloren.
   =========================================================================== */

type Werte = Record<string, string>;

type Feldbeschreibung = {
  schluessel: string;
  beschriftung: string;
  pflicht: boolean;
  type?: string;
  inputMode?: "numeric" | "decimal";
  einheit?: string;
  hilfe?: string;
  autoComplete?: string;
  /** Eine Auswahl statt eines Textfelds. */
  moeglichkeiten?: { wert: string; text: string }[];
};

const NAME: Feldbeschreibung[] = [
  { schluessel: "vorname", beschriftung: "Vorname des Hauptmieters", pflicht: true },
  { schluessel: "nachname", beschriftung: "Nachname des Hauptmieters", pflicht: true },
];
const BEGINN: Feldbeschreibung = { schluessel: "beginn", beschriftung: "Mietbeginn", pflicht: true, type: "date" };
/* Leer ist keine Antwort, `0,00` schon: ohne Vorauszahlung startet der
   Abrechnungslauf nicht, und „unbekannt" ist nicht „null". → ADR 0200 */
const VORAUSZAHLUNG: Feldbeschreibung[] = [
  {
    schluessel: "betriebskosten", beschriftung: "Vorauszahlung Betriebskosten", pflicht: true,
    inputMode: "decimal", einheit: "€", hilfe: "Monatlich. Zahlt der Mieter nichts voraus, tragen Sie 0 ein.",
  },
  { schluessel: "heizkosten", beschriftung: "Vorauszahlung Heizkosten", pflicht: false, inputMode: "decimal", einheit: "€" },
];

/* Wie viele Menschen in der Wohnung leben; manche Kosten werden danach
   verteilt. Eine Stufe ab Vertragsbeginn, wie bei der Vorauszahlung. */
const PERSONEN: Feldbeschreibung = {
  schluessel: "personen", beschriftung: "Anzahl Personen", pflicht: true, inputMode: "decimal",
  hilfe: "Wie viele Menschen in der Einheit leben.",
};

/** Was auf der Karte steht, je Art der Lücke. */
function felderFuer(z: Lueckenziel): { titel: string; felder: Feldbeschreibung[] } {
  switch (z.art) {
    case "anschrift":
      return {
        titel: "Anschrift ergänzen",
        felder: [
          { schluessel: "strasse", beschriftung: "Straße", pflicht: true, autoComplete: "address-line1" },
          { schluessel: "hausnummer", beschriftung: "Hausnummer", pflicht: true },
          { schluessel: "plz", beschriftung: "Postleitzahl", pflicht: true, inputMode: "numeric", autoComplete: "postal-code" },
          { schluessel: "ort", beschriftung: "Ort", pflicht: true, autoComplete: "address-level2" },
        ],
      };
    case "name":
      return { titel: "Name des Hauptmieters", felder: NAME };
    case "beginn":
      return { titel: "Mietbeginn", felder: [BEGINN] };
    case "vorauszahlung":
      return { titel: "Vorauszahlung", felder: VORAUSZAHLUNG };
    /* Seit dem 2026-10-15 (#915, ADR 0338) meldet keine Seite mehr eine
       Luecke der Personenzahl: `stammdatenLuecken` nimmt sie nicht mehr auf,
       die Abrechnung fragt. Der Zweig bleibt, solange die Art im Typ steht
       (app/einrichtung/abschluss/vollstaendigkeit.ts); entfernt wird beides
       zusammen. */
    case "personenzahl":
      return { titel: "Personen", felder: [PERSONEN] };
    case "mietverhaeltnis":
      return { titel: "Mietverhältnis anlegen", felder: [...NAME, BEGINN, ...VORAUSZAHLUNG] };
    case "heizung":
      return {
        titel: "Heizung",
        felder: [{
          schluessel: "heizungsart", beschriftung: "Heizungsart", pflicht: true, moeglichkeiten: [...HEIZUNGSARTEN],
          hilfe: "Steht auf der Heizkostenabrechnung.",
        }],
      };
    case "flaeche":
      return {
        titel: "Wohnfläche",
        felder: [{ schluessel: "wohnflaeche", beschriftung: "Wohnfläche", pflicht: true, inputMode: "decimal", einheit: "m²" }],
      };
    case "einheitname":
      return {
        titel: "Name der Einheit",
        felder: [{
          schluessel: "bezeichnung", beschriftung: "Bezeichnung", pflicht: true,
          hilfe: "Zum Beispiel „Einheit 2“ oder „EG links“.",
        }],
      };
  }
}

/** Was schon dasteht, steht auch auf der Karte. */
function anfangswerte(z: Lueckenziel, objekte: Objekt[]): Werte {
  const o = objekte.find((x) => x.id === z.objektId);
  if (z.art === "anschrift") {
    return { strasse: o?.strasse ?? "", hausnummer: o?.hausnummer ?? "", plz: o?.plz ?? "", ort: o?.ort ?? "" };
  }
  if (z.art === "heizung") return { heizungsart: o?.heizungsart ?? "" };
  if (z.art === "einheitname") {
    return { bezeichnung: o?.einheiten.find((e) => e.id === z.einheitId)?.bezeichnung ?? "" };
  }
  if (z.art === "name") {
    const mv = o?.einheiten.find((e) => e.id === z.einheitId)?.mietverhaeltnisse.find((m) => m.id === z.mietverhaeltnisId);
    return {
      vorname: mv?.mieter?.[0]?.vorname ?? mv?.hauptmieter?.vorname ?? "",
      nachname: mv?.mieter?.[0]?.nachname ?? mv?.hauptmieter?.nachname ?? "",
    };
  }
  return {};
}

/** Ob alle Pflichtfelder der Karte etwas tragen. */
function fehlendePflicht(felder: Feldbeschreibung[], w: Werte): string[] {
  return felder.filter((f) => f.pflicht && (w[f.schluessel] ?? "").trim() === "").map((f) => f.beschriftung);
}

/**
 * Speichert eine Karte.
 *
 * Wirft mit einem Satz für den Vermieter, wenn das Ziel nicht mehr zu finden
 * ist. Eine Lücke, die inzwischen anderswo gefüllt wurde, ist kein Fehler:
 * dann gibt es nichts zu tun.
 */
async function speichere(z: Lueckenziel, w: Werte, platz = -1): Promise<void> {
  const bestand = await api().objekteLaden();
  const o = bestand.find((x) => x.id === z.objektId);
  if (!o) throw new Error("Das Objekt wurde nicht gefunden. Bitte laden Sie die Seite neu.");

  if (z.art === "anschrift") {
    const { objekt, einheiten } = ausObjekt(o);
    await api().objektSpeichern(o.id, alsObjektaenderung({
      ...objekt,
      strasse: (w.strasse ?? "").trim(),
      hausnummer: (w.hausnummer ?? "").trim(),
      plz: (w.plz ?? "").trim(),
      ort: (w.ort ?? "").trim(),
    }, einheiten));
    return;
  }

  if (z.art === "heizung") {
    const { objekt, einheiten } = ausObjekt(o);
    await api().objektSpeichern(o.id, alsObjektaenderung({
      ...objekt,
      heizungsart: (w.heizungsart ?? "") as typeof objekt.heizungsart,
    }, einheiten));
    return;
  }

  if (z.art === "flaeche" || z.art === "einheitname") {
    /* Dieselbe Umwandlung wie die Objektseite: die Einheiten gehen alle mit,
       nur die eine Angabe der einen Einheit ist neu. */
    const { objekt, einheiten } = ausObjekt(o);
    if (!einheiten.some((e) => e.id === z.einheitId)) {
      throw new Error("Die Einheit wurde nicht gefunden. Bitte laden Sie die Seite neu.");
    }
    await api().objektSpeichern(o.id, alsObjektaenderung(objekt, einheiten.map((e) => e.id !== z.einheitId ? e
      : z.art === "flaeche" ? { ...e, wohnflaeche: (w.wohnflaeche ?? "").trim() }
      : { ...e, bezeichnung: (w.bezeichnung ?? "").trim() })));
    return;
  }

  const einheit = o.einheiten.find((e) => e.id === z.einheitId);
  if (!einheit) throw new Error("Die Einheit wurde nicht gefunden. Bitte laden Sie die Seite neu.");
  const formen = ausBestand(o)[z.einheitId] ?? [];

  let ziel: MvForm | undefined;
  if (z.art === "mietverhaeltnis") {
    /* Hat die Einheit inzwischen ein Mietverhältnis, ist die Lücke schon
       geschlossen. Das erste Formular wäre dann ein bestehender Vertrag, und
       ihn mit den Werten dieser Karte zu überschreiben wäre ein Verlust. */
    if (einheit.mietverhaeltnisse.length > 0) return;
    /* `ausBestand` legt für eine vermietete Einheit ohne Mietverhältnis
       selbst ein leeres an - dasselbe, das die Mieterseite zeigt. */
    ziel = formen[0];
  } else {
    const mvId = "mietverhaeltnisId" in z ? z.mietverhaeltnisId : "";
    /* Die Kennung, sonst die Stelle in der Einheit: speichert eine frühere
       Karte derselben Einheit im Hintergrund, legt der Server deren
       Mietverhältnisse neu an, und die Kennung von beim Öffnen gibt es nicht
       mehr. Die Reihenfolge bleibt dabei dieselbe. */
    ziel = formen.find((f) => f.schluessel === mvId) ?? (platz >= 0 ? formen[platz] : undefined);
  }
  if (!ziel) throw new Error("Das Mietverhältnis wurde nicht gefunden. Bitte laden Sie die Seite neu.");

  if (z.art === "name" || z.art === "mietverhaeltnis") {
    ziel.vorname = (w.vorname ?? "").trim();
    ziel.nachname = (w.nachname ?? "").trim();
  }
  if (z.art === "beginn" || z.art === "mietverhaeltnis") {
    ziel.beginn = w.beginn ?? "";
    /* Vorher pruefen statt die Absage der Datenbank abzuwarten: die kaeme als
       Serverfehler an und saehe nicht nach der Eingabe aus (2026-10-04). */
    if (ziel.ende !== "" && ziel.beginn !== "" && ziel.ende < ziel.beginn) {
      throw new Error(`Der Beginn liegt nach dem Ende des Mietverhältnisses (${ziel.ende.split("-").reverse().join(".")}).`);
    }
  }
  if (z.art === "vorauszahlung" || z.art === "mietverhaeltnis") {
    /* Eine Stufe ab Vertragsbeginn: der leere Stichtag wird in `alsEingabe`
       zum Beginn. Die Lücke heißt, dass es noch gar keine Stufe gibt; eine
       vorhandene wird hier deshalb nie überschrieben. */
    const erste = ziel.vorauszahlungen[0];
    ziel.vorauszahlungen = [{
      schluessel: erste?.schluessel ?? "neu",
      gueltig_ab: "",
      a: (w.betriebskosten ?? "").trim(),
      b: (w.heizkosten ?? "").trim(),
    }];
  }

  /* Derzeit nicht erreicht, siehe `case "personenzahl"` oben (#915). */
  if (z.art === "personenzahl") {
    /* Wie bei der Vorauszahlung: die Lücke heißt, dass es noch keine Stufe
       gibt; der leere Stichtag wird in `alsEingabe` zum Vertragsbeginn. */
    const erste = ziel.personenzahlen[0];
    ziel.personenzahlen = [{
      schluessel: erste?.schluessel ?? "neu",
      gueltig_ab: "",
      a: (w.personen ?? "").trim(),
      b: "",
    }];
  }

  await api().mietverhaeltnisseSpeichern(z.einheitId, formen.map(alsEingabe));
}

/* Eine vermietete Einheit ohne Mietverhältnis, die in Wahrheit leer steht oder
 * selbst genutzt wird: dann ist nicht ein Mieter einzutragen, sondern der
 * Status der Einheit zu berichtigen. Seit dem 2026-10-04. Vorher verlangte die
 * Karte einen Mieter, und „Angaben bestätigen" öffnete sie immer wieder - den
 * Status gab es nur auf der Objektseite, zwei Schritte zurück. */
async function speichereLeerstand(z: Lueckenziel): Promise<void> {
  if (z.art !== "mietverhaeltnis") return;
  const bestand = await api().objekteLaden();
  const o = bestand.find((x) => x.id === z.objektId);
  if (!o) throw new Error("Das Objekt wurde nicht gefunden. Bitte laden Sie die Seite neu.");
  const { objekt, einheiten } = ausObjekt(o);
  if (!einheiten.some((e) => e.id === z.einheitId)) {
    throw new Error("Die Einheit wurde nicht gefunden. Bitte laden Sie die Seite neu.");
  }
  await api().objektSpeichern(o.id, alsObjektaenderung(objekt, einheiten.map((e) => (e.id === z.einheitId ? { ...e, wird_vermietet: false } : e))));
}

/* Ob zwei Lücken dieselbe Stelle meinen: dieselbe Art am selben Objekt oder an
   derselben Einheit.

   Nicht über den Satz und nicht über die Kennung des Mietverhältnisses. Den
   Satz tragen zwei Mietverhältnisse derselben Einheit wortgleich, wenn beiden
   der Name fehlt; die Kennung ändert sich bei jedem Speichern, weil der
   Server die Mietverhältnisse einer Einheit neu anlegt. Gezählt wird deshalb
   je Stelle: stehen nachher nicht weniger da als vorher, ist nichts
   angekommen. */
function gleicheStelle(a: Lueckenziel, b: Lueckenziel): boolean {
  if (a.art !== b.art || a.objektId !== b.objektId) return false;
  if (a.art === "anschrift" || b.art === "anschrift" || a.art === "heizung" || b.art === "heizung") return true;
  return a.einheitId === b.einheitId;
}

function zaehle(liste: Luecke[], z: Lueckenziel): number {
  return liste.filter((l) => gleicheStelle(l.ziel, z)).length;
}

type Phase = "herein" | "steht" | "hinaus";

export function Lueckenkarten({
  luecken,
  objekte,
  beginnBei,
  neuLaden,
  schliessen,
}: {
  /** Die Lücken aus dem jüngsten Stand. Nach jedem Speichern neu. */
  luecken: Luecke[];
  objekte: Objekt[];
  /** Mit welcher Lücke es anfängt: der ersten, oder der angeklickten. */
  beginnBei: number;
  /** Holt den Stand neu; danach kommen `luecken` und `objekte` frisch herein. */
  neuLaden: () => Promise<Luecke[]>;
  schliessen: () => void;
}) {
  /* **Gespeichert wird im Hintergrund**, seit dem 2026-09-30 (Wunsch des
     Projektinhabers: nach „Bestätigen" sofort die nächste Karte, keine
     Wartezeit). Die Karten laufen deshalb über eine eigene, beim Öffnen
     festgelegte Reihe und nicht über die Liste, die nach jedem Speichern
     frisch hereinkommt.

     **Die Speichervorgänge laufen nacheinander, nicht gleichzeitig.** Beide
     Wege ersetzen: `mietverhaeltnisseSpeichern` legt alle Mietverhältnisse
     einer Einheit neu an. Zwei Karten derselben Einheit gleichzeitig
     gespeichert, und die zweite schriebe den Stand von vor der ersten
     zurück. Die Kette hält sie in Reihe.

     **Geprüft wird am Ende.** Sind alle Karten durch, wartet die letzte auf
     die Kette, holt den Stand einmal neu und vergleicht wie bisher je
     Stelle: was nicht angekommen ist, kommt als Karte mit Hinweis wieder. */
  const [reihe, setReihe] = useState<Luecke[]>(() => {
    const b = Math.min(Math.max(beginnBei, 0), luecken.length - 1);
    return [...luecken.slice(b), ...luecken.slice(0, b)];
  });
  /* Der Vergleich am Ende braucht den Stand vom Öffnen. */
  const [vorher] = useState<Luecke[]>(luecken);
  const [stelle, setStelle] = useState(0);
  const karte = reihe[stelle];
  const [werte, setWerte] = useState<Werte>(() => anfangswerte(reihe[0].ziel, objekte));
  const [phase, setPhase] = useState<Phase | "speichert">("herein");
  const [fehler, setFehler] = useState<string | null>(null);
  /* Ein Zähler je Karte, damit React eine neue Karte als neues Element baut:
     so läuft ihr Auftritt, und der Zeiger springt ins erste Feld. */
  const [nummer, setNummer] = useState(0);
  /* Escape, Fokus und Titel-id ueber den gemeinsamen Haken (components/fenster.ts). */
  const { ref, titelId } = useFenster({ onEscape: phase === "speichert" ? null : () => void abschliessen() });

  const kette = useRef<Promise<void>>(Promise.resolve());
  /* Was abgeschickt wurde, mit den eingetippten Werten - für den Vergleich am
     Ende und damit eine Karte, die zurückkommt, ihre Eingabe noch trägt. */
  const gesendet = useRef<{ luecke: Luecke; werte: Werte; meldung: string | null }[]>([]);

  const { titel, felder } = felderFuer(karte.ziel);
  /* Der Zeiger springt in das erste leere Feld und nicht in das erste
     überhaupt: fehlt nur die Postleitzahl, stünde er sonst in der schon
     ausgefüllten Straße. Ist nichts leer, ins erste. */
  const ersteLeere = Math.max(0, felder.findIndex((f) => (werte[f.schluessel] ?? "").trim() === ""));

  function bestaetigen(e: React.FormEvent) {
    e.preventDefault();
    if (phase !== "steht" && phase !== "herein") return;
    const offen = fehlendePflicht(felder, werte);
    if (offen.length > 0) {
      setFehler(offen.length === 1 ? `${offen[0]} fehlt noch.` : `Es fehlen noch: ${offen.join(", ")}.`);
      return;
    }
    setFehler(null);
    const eintrag = { luecke: karte, werte, meldung: null as string | null };
    gesendet.current.push(eintrag);
    const z = karte.ziel;
    const platz = !("mietverhaeltnisId" in z)
      ? -1
      : (objekte.find((o) => o.id === z.objektId)?.einheiten
          .find((x) => x.id === z.einheitId)?.mietverhaeltnisse
          .findIndex((m) => m.id === z.mietverhaeltnisId) ?? -1);
    kette.current = kette.current
      .then(() => speichere(z, werte, platz))
      .catch((f: unknown) => {
        eintrag.meldung = f instanceof ApiFehler || f instanceof Error ? f.message : "Die Angabe konnte nicht gespeichert werden.";
      });
    setPhase("hinaus");
  }

  /* „Steht leer oder wird selbst genutzt": wie Bestätigen, nur ohne Felder.
     Geprueft wird am Ende wie bei jeder Karte - verschwindet die Luecke nicht,
     kommt die Karte mit einem Satz zurueck. */
  function leerstand() {
    if (phase !== "steht" && phase !== "herein") return;
    setFehler(null);
    const eintrag = { luecke: karte, werte, meldung: null as string | null };
    gesendet.current.push(eintrag);
    const z = karte.ziel;
    kette.current = kette.current
      .then(() => speichereLeerstand(z))
      .catch((f: unknown) => {
        eintrag.meldung = f instanceof ApiFehler || f instanceof Error ? f.message : "Die Angabe konnte nicht gespeichert werden.";
      });
    setPhase("hinaus");
  }

  /* Alle Karten sind durch, oder der Vermieter will später weiter: warten, bis
     die Kette leer ist, einmal neu laden, vergleichen. */
  async function abschliessen() {
    setPhase("speichert");
    await kette.current;
    let frisch: Luecke[];
    try {
      frisch = await neuLaden();
    } catch {
      frisch = vorher;
    }
    const zurueck = gesendet.current.filter(
      (g) => g.meldung !== null || zaehle(frisch, g.luecke.ziel) >= zaehle(vorher, g.luecke.ziel),
    );
    if (zurueck.length === 0) {
      schliessen();
      return;
    }
    /* Was nicht angekommen ist, kommt noch einmal - mit der Eingabe von eben
       und einem Satz, warum. */
    gesendet.current = [];
    /* Mit den Kennungen von jetzt, nicht von beim Öffnen. */
    const neu = zurueck.map((g) => ({ ...g, luecke: frisch.find((l) => gleicheStelle(l.ziel, g.luecke.ziel)) ?? g.luecke }));
    const erste = neu[0];
    setReihe(neu.map((g) => g.luecke));
    setStelle(0);
    setWerte(erste.werte);
    setFehler(erste.meldung ?? "Die Angabe wurde nicht übernommen. Bitte prüfen Sie die Eingabe.");
    setNummer((n) => n + 1);
    setPhase("herein");
  }

  /* Die Karte ist draußen: die nächste herein, oder zum Abschluss. Bei
     reduzierter Bewegung dauert die Animation 0,01 ms (globals.css) und
     endet trotzdem - dieser Weg gilt also für beide Fälle. */
  function angekommen() {
    if (phase === "herein") {
      setPhase("steht");
      return;
    }
    if (phase !== "hinaus") return;
    const weiter = stelle + 1;
    if (weiter >= reihe.length) {
      void abschliessen();
      return;
    }
    setStelle(weiter);
    setWerte(anfangswerte(reihe[weiter].ziel, objekte));
    setFehler(null);
    setNummer((n) => n + 1);
    setPhase("herein");
  }

  if (phase === "speichert") {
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

  return (
    <div
      ref={ref}
      /* Der Hintergrund verschwimmt: der Abschluss bleibt als Ort sichtbar,
         aber nichts darauf ist in diesem Moment zu tun. Weichzeichner als
         Utility am Baustein, nicht in globals.css - von Hand geschriebenes
         `backdrop-filter` überlebt Lightning CSS nicht (designsystem.md). */
      className="fixed inset-0 z-[var(--ebene-rundgang)] flex items-center justify-center overflow-hidden p-a4 backdrop-blur-md"
      style={{ background: "var(--color-abdunklung)" }}
    >
      <form
        key={nummer}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titelId}
        aria-describedby={`${titelId}-wo`}
        onSubmit={bestaetigen}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) angekommen();
        }}
        className={
          /* Kein `glas`: eine schwebende Ebene deckt (designsystem.md, Glas). */
          "w-[520px] max-w-full bg-[var(--glas-schwebend)] "
          + "relative border border-[var(--glas-kante)] rounded-[var(--radius-behaelter)] p-a5 "
          + "shadow-[var(--shadow-schwebend)] "
          + (phase === "hinaus" ? "karte-hinaus" : phase === "herein" ? "karte-herein" : "")
        }
      >
        <p className="text-klein text-text/60 zahlen" aria-live="polite">
          {reihe.length > 1 ? `Angabe ${stelle + 1} von ${reihe.length}` : "Eine Angabe fehlt"}
        </p>
        <h2 id={titelId} className="mt-a1 text-h3">{titel}</h2>
        <p id={`${titelId}-wo`} className="mt-a2 text-fliess text-text/70">{karte.text}</p>

        {fehler ? <Hinweis art="fehler" className="mt-a4">{fehler}</Hinweis> : null}

        <div className={"mt-a4 grid gap-a4 " + (felder.length > 1 ? "tablet:grid-cols-2" : "")}>
          {felder.map((f, i) => f.moeglichkeiten ? (
            <Liste
              key={f.schluessel}
              autoFocus={i === ersteLeere}
              beschriftung={f.beschriftung}
              pflicht={f.pflicht}
              hilfe={f.hilfe}
              moeglichkeiten={f.moeglichkeiten}
              value={werte[f.schluessel] ?? ""}
              onChange={(e) => setWerte((w) => ({ ...w, [f.schluessel]: e.target.value }))}
            />
          ) : (
            <Feld
              key={f.schluessel}
              /* Der Zeiger steht im ersten leeren Feld jeder neuen Karte.
                 Wer bestätigt, tippt sofort weiter - genau das ist der Sinn. */
              autoFocus={i === ersteLeere}
              beschriftung={f.beschriftung}
              pflicht={f.pflicht}
              type={f.type}
              inputMode={f.inputMode}
              einheit={f.einheit}
              hilfe={f.hilfe}
              autoComplete={f.autoComplete}
              value={werte[f.schluessel] ?? ""}
              onChange={(e) => setWerte((w) => ({ ...w, [f.schluessel]: e.target.value }))}
            />
          ))}
        </div>

        {karte.ziel.art === "mietverhaeltnis" ? (
          <p className="mt-a4 text-klein text-text/70">
            Hat die Einheit keinen Mieter?{" "}
            <Textknopf onClick={leerstand} kompakt className="text-klein" disabled={phase === "hinaus"}>
              Sie steht leer oder wird selbst genutzt
            </Textknopf>
          </p>
        ) : null}

        <div className="mt-a5 flex items-center justify-end gap-a4">
          {/* „Später" schließt erst, wenn das schon Bestätigte gespeichert ist. */}
          <Textknopf onClick={() => void abschliessen()}>
            Später
          </Textknopf>
          <Knopf art="primaer" type="submit" disabled={phase === "hinaus"}>
            Bestätigen
          </Knopf>
        </div>
      </form>
    </div>
  );
}
