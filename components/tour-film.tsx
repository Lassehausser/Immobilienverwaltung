"use client";

import "./tour-film.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Dunkelgrund } from "./dunkelgrund";
import { Wortmarke } from "./wortmarke";
import {
  IconDreieck,
  IconHaken,
  IconMinus,
  IconPfeilRechts,
  IconPlus,
  VollBeleg,
  VollDatei,
  VollDokument,
  VollFinanzen,
  VollFrage,
  VollHaken,
  VollHaus,
  VollPerson,
  VollTacho,
  VollZahnrad,
} from "./icons";
import { starteKlang, type Akkordname, type Klangbuehne, type Klangereignis } from "@/app/filmklang";
import { klangAn, speichereKlang } from "@/app/willkommensklang";
import { stimmeFuer } from "./tour-stimme";

/* ===========================================================================
   Der Film der Ankunft (Nico 2026-10-15/16, ADR 0382). Laeuft einmal auf
   /einrichtung/angekommen, zwischen "Angaben bestaetigen" und der Wahl
   zwischen Tour und Zentrale (components/willkommen.tsx).

   Vorbild ist das Intro des Dia-Browsers: es laeuft von selbst, nichts
   verschwindet einfach, und die Funktion wird vorgefuehrt statt beschrieben.

   **Die Szenen sind unsere echten Seiten**, vereinfacht (Nico 2026-10-16:
   "die einzelnen Screens sind nicht so, wie sie wirklich bei uns aussehen
   ... Finanzen ist das Schlimmste"), mittig und ohne die Leiste der
   Anwendung, mit einer Zeile darunter je Szene. Kein Teil aus der
   Einrichtung: der Vermieter kommt gerade aus ihr (Nico, selber Tag).
   Nachgebaut nach:

     Leseleiste    components/leseleiste.tsx
     Objekt        components/objekt-ansicht.tsx (Held, Einheiten)
     Dokumente     app/(anwendung)/dokumente/page.tsx (Schalter, Spalten
                   der Ansicht "Rechnungen"), components/datentabelle.tsx
     Abrechnung    app/(anwendung)/abrechnungen/[id]/(lauf)/ - Schrittleiste,
                   Kosten nach Art (positionstabelle.tsx), Je Mietverhaeltnis
                   mit dem Knopf "Freigeben" (bestaetigen/page.tsx)
     Finanzen      components/finanzen-ansicht.tsx (Held "Cashflow vor
                   Steuern", "Von der Miete zum Cashflow"), ausgaben-karte.tsx
     Zentrale      components/start-uebersicht.tsx

   **Lebhafter** (Nico, selber Tag): jede Seite kommt wie ein Schwenk von
   rechts und geht nach links ab (`seite`), die Kamera faehrt waehrend der
   Szene langsam heran (`.film-kamera`), Zeilen und Marken federn
   (`.film-pop`), und der Zeiger zieht die Rechnung herein, oeffnet einen
   Verteilerschluessel und drueckt "Freigeben", jeweils mit einer Welle.

   Das Ende fuehrt in die Anwendung: die letzte Szene ist die Zentrale, sie
   verblasst (`endet`), und darunter steht die echte Zentrale. Keine Wahl
   mehr; die Tour gibt es auf Wunsch unter Hilfe.

   **Beispieldaten, fest im Baustein, ohne Hinweis** (Entscheidung Nico
   2026-10-16). Echt ist nur der Vorname. Nichts kommt vom Server, nichts
   wird hier gerechnet: alle Betraege stehen fertig in den Konstanten und
   passen zueinander (2.340,00 EUR Kaltmiete im Monat = 28.080,00 im Jahr).
   =========================================================================== */

/* --- Tippen ---------------------------------------------------------------- */

/* Im Schnitt 40 ms je Zeichen, also etwa 25 Zeichen in der Sekunde, und
   unregelmaessig wie echtes Tippen. Bild und Ton (klangplan) lesen dieselben
   Zeiten - so faellt jeder Anschlag genau auf seinen Buchstaben. */
const TIPPTAKT = 40;
const TIPP_BEGINN = 300;
const TIPP_LUECKE = 140;

function streuung(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

type Getippt = { name: string; wert: string; anschlaege: number[] };

/* Die Felder nacheinander: je Zeichen die Zeit ab Beginn der Szene. */
function getippt(felder: { name: string; wert: string }[]): Getippt[] {
  let t = TIPP_BEGINN;
  return felder.map((f, fi) => {
    const anschlaege = [...f.wert].map((zeichen, i) => {
      const leer = zeichen === " " ? 1.4 : 1;
      t += TIPPTAKT * leer * (0.55 + 0.9 * streuung(fi * 31 + i));
      return Math.round(t);
    });
    t += TIPP_LUECKE;
    return { ...f, anschlaege };
  });
}

const fertigNach = (felder: Getippt[]) => felder[felder.length - 1].anschlaege.at(-1)! + 250;

/* --- Beispieldaten --------------------------------------------------------- */

const EINHEITEN = [
  { name: "Einheit 1", mieter: "Lea Beispiel", flaeche: "72,5 m²", miete: "780,00 EUR" },
  { name: "Einheit 2", mieter: "Jonas Muster", flaeche: "58 m²", miete: "640,00 EUR" },
  { name: "Einheit 3", mieter: "Familie Weber", flaeche: "96,5 m²", miete: "920,00 EUR" },
];

const RECHNUNG = getippt([
  { name: "Datum", wert: "04.03.2026" },
  { name: "Rechnung von", wert: "Stadtwerke Musterstadt" },
  { name: "Kostenarten", wert: "Wasser und Abwasser" },
  { name: "Betrag", wert: "1.240,00 EUR" },
]);

const RECHNUNGEN = [
  { datum: "12.02.2026", von: "Stadt Musterstadt", nr: "Nr. 2026-0412", kostenart: "Grundsteuer", betrag: "860,00 EUR" },
  { datum: "28.01.2026", von: "Versicherungskammer Beispiel", nr: "Nr. 88-1204", kostenart: "Versicherung", betrag: "1.120,00 EUR" },
  { datum: "15.01.2026", von: "Abfallwirtschaft Musterstadt", nr: "Nr. 2025-9931", kostenart: "Müllabfuhr", betrag: "540,00 EUR" },
  { datum: "09.01.2026", von: "Stadtwerke Musterstadt", nr: "Nr. 70-55120", kostenart: "Hausstrom", betrag: "310,00 EUR" },
];

const KOSTEN = [
  { art: "Wasser und Abwasser", von: "Stadtwerke Musterstadt", schluessel: "Personen", betrag: "1.240,00 EUR" },
  { art: "Versicherung", von: "Versicherungskammer Beispiel", schluessel: "Wohnfläche", betrag: "1.120,00 EUR" },
  { art: "Grundsteuer", von: "Stadt Musterstadt", schluessel: "Wohnfläche", betrag: "860,00 EUR" },
  { art: "Müllabfuhr", von: "Abfallwirtschaft Musterstadt", schluessel: "Personen", betrag: "540,00 EUR" },
  { art: "Hausstrom", von: "Stadtwerke Musterstadt", schluessel: "Einheiten", betrag: "310,00 EUR" },
];

const MIETVERHAELTNISSE = [
  { name: "Lea Beispiel", art: "Nachzahlung", betrag: "39,87 EUR" },
  { name: "Jonas Muster", art: "Guthaben", betrag: "40,09 EUR" },
  { name: "Familie Weber", art: "Nachzahlung", betrag: "50,22 EUR" },
];

/* --- Ablauf ---------------------------------------------------------------- */

type Szene =
  | "dunkel"
  | "zentrale"
  | "objekte"
  | "objekt"
  | "dokumente"
  | "rechnung-lesen"
  | "kosten"
  | "freigabe"
  | "finanzen"
  | "feedback"
  | "abschied";

/* Die Reihenfolge der Szenen: fuer den Schwenk der Seiten (welche ist vorbei). */
const REIHE: Szene[] = ["dunkel", "zentrale", "objekte", "objekt", "dokumente", "rechnung-lesen", "kosten", "freigabe", "finanzen", "feedback", "abschied"];
const ab = (szene: Szene, von: Szene) => REIHE.indexOf(szene) >= REIHE.indexOf(von);

/* Oben ueber jeder Seite das Kapitel. Nummer 0: ohne "n von 6". */
const KAPITEL: Partial<Record<Szene, { nr: number; titel: string }>> = {
  zentrale: { nr: 1, titel: "Ihre Zentrale" },
  objekte: { nr: 2, titel: "Ihre Objekte" },
  objekt: { nr: 2, titel: "Ihre Objekte" },
  dokumente: { nr: 3, titel: "Rechnungen ablegen" },
  "rechnung-lesen": { nr: 3, titel: "Rechnungen ablegen" },
  kosten: { nr: 4, titel: "Die Abrechnung" },
  freigabe: { nr: 5, titel: "Prüfen und freigeben" },
  finanzen: { nr: 6, titel: "Ihre Finanzen" },
};
const KAPITEL_ZAHL = 6;

/* Die Punkte der Leiste, in der Reihenfolge von components/hauptnavigation.tsx. */
const LEISTE_VON: Partial<Record<Szene, number>> = {
  zentrale: 0,
  objekte: 1,
  objekt: 1,
  dokumente: 2,
  "rechnung-lesen": 2,
  kosten: 3,
  freigabe: 3,
  finanzen: 4,
  feedback: 0,
  abschied: 0,
};

/* **Die Tour als Spiel** (Nico 2026-10-16: "wie ein Videospiel ... der User
   entscheidet, wie lange er welchen Text liest, und kann alles einmal
   klicken"). Jeder Schritt bleibt stehen, bis der Vermieter "Weiter" drueckt
   (oder die Pfeiltaste). Wo etwas zu tun ist (`aufgabe`), tut er es selbst:
   in der Leiste klicken, die Rechnung auf die Liste ziehen, einen
   Schluessel oeffnen, "Freigeben" druecken. Mit "Weiter" macht es statt
   seiner die vorgefuehrte Maus. "Automatisch weiter" laesst alles von
   selbst laufen, im Tempo des Films davor.

   Die Saetze sagen nur, was die Anwendung wirklich zeigt. Musik und
   Bewegungen sind die des Films davor (Nico: "die Musik und die
   Visualisierungen sollen gleich bleiben"). */
type Aufgabe = { art: "leiste"; nach: number } | { art: "objekt" } | { art: "ziehen" } | { art: "schluessel" } | { art: "freigeben" } | { art: "feedback" } | { art: "zeigen" };
type Schritt = { szene: Szene; satz: string; fokus: string | null; aufgabe?: Aufgabe };

const SCHRITTE: Schritt[] = [
  /* Der erste Schritt zeigt die ganze Zentrale, ohne Rahmen und ohne
     zurueckgenommene Teile (Nico 2026-10-19). */
  { szene: "zentrale", fokus: null, satz: "Willkommen in Ihrer Zentrale. Hier sehen Sie die wichtigsten Dinge auf einen Blick." },
  { szene: "zentrale", fokus: "aktionen", satz: "Die drei häufigsten Handgriffe zuerst: eine Rechnung hinzufügen, eine Abrechnung erstellen oder ein Objekt anlegen." },
  { szene: "zentrale", fokus: "aufmerksamkeit", satz: "Rechts stehen Ihre To-dos. Klicken Sie darauf, werden Sie direkt an den richtigen Ort geführt." },
  { szene: "zentrale", fokus: "blick", satz: "Im Überblick sehen Sie die Kaltmiete im Monat, die vermieteten Einheiten und Ihre Objekte." },
  { szene: "zentrale", fokus: null, aufgabe: { art: "leiste", nach: 1 }, satz: "Weiter zu Ihren Objekten: Klicken Sie links in der Leiste auf „Objekte“." },
  /* Erst die Liste wie unter /objekte, dann ein Klick ins Objekt (Nico
     2026-10-19: "erst die ganze Seite, dann auf ein Objekt klicken"). */
  { szene: "objekte", fokus: "karten", satz: "Unter Objekte finden Sie jedes Objekt mit seiner Kaltmiete. Die Angaben stammen aus Ihren Mietverträgen." },
  { szene: "objekte", fokus: null, aufgabe: { art: "objekt" }, satz: "Klicken Sie auf das Objekt, um es zu öffnen." },
  { szene: "objekt", fokus: "held", satz: "Im Objekt stehen oben die Kaltmiete und wie viele Einheiten vermietet sind." },
  { szene: "objekt", fokus: "einheiten", satz: "Jede Einheit steht hier mit Mieter, Fläche und Kaltmiete." },
  { szene: "objekt", fokus: null, aufgabe: { art: "leiste", nach: 2 }, satz: "Jetzt zu den Rechnungen: Klicken Sie links auf „Dokumente“." },
  { szene: "dokumente", fokus: "tabelle", satz: "Hier liegen Ihre Rechnungen und Verträge, jedes mit seinem Stand." },
  { szene: "dokumente", fokus: null, aufgabe: { art: "ziehen" }, satz: "Greifen Sie das Dokument mit Ihrer Maus und schieben Sie es auf die Liste. So laden Sie neue Dokumente hoch." },
  { szene: "rechnung-lesen", fokus: "neu", satz: "Die Software liest Datum, Absender, Kostenart und Betrag aus der Rechnung." },
  { szene: "rechnung-lesen", fokus: "zupruefen", satz: "Danach prüfen Sie das Ergebnis. Was noch zu prüfen ist, zeigt die Zahl oben." },
  { szene: "rechnung-lesen", fokus: null, aufgabe: { art: "leiste", nach: 3 }, satz: "Aus den Rechnungen wird die Abrechnung: Klicken Sie links auf „Abrechnungen“." },
  { szene: "kosten", fokus: "liste", satz: "Für die Abrechnung sammelt die Software die Kosten des Jahres, nach Kostenart." },
  { szene: "kosten", fokus: "schluessel", aufgabe: { art: "schluessel" }, satz: "Jede Kostenart wird nach ihrem Schlüssel verteilt, etwa nach Wohnfläche oder Personen. Klicken Sie auf den ersten Schlüssel." },
  { szene: "kosten", fokus: "summe", satz: "Unten steht, was die Mieter insgesamt tragen." },
  { szene: "freigabe", fokus: "betraege", satz: "Für jeden Mieter sehen Sie, ob er nachzahlt oder Geld zurückbekommt." },
  { szene: "freigabe", fokus: "freigeben", aufgabe: { art: "freigeben" }, satz: "Sie sehen jede Abrechnung durch und geben sie frei. Drücken Sie bei jedem Mieter auf „Freigeben“." },
  { szene: "freigabe", fokus: "fertig", satz: "Erst nach Ihrer Freigabe geht die Abrechnung an den Mieter." },
  { szene: "freigabe", fokus: null, aufgabe: { art: "leiste", nach: 4 }, satz: "Zum Schluss Ihre Zahlen: Klicken Sie links auf „Finanzen“." },
  { szene: "finanzen", fokus: "held", satz: "Unter Finanzen sehen Sie, was Ihr Objekt im Jahr einbringt." },
  { szene: "finanzen", fokus: "miete", satz: "Von der Kaltmiete gehen Kosten, Zinsen und Tilgung ab. Was übrig bleibt, ist Ihr Cashflow." },
  { szene: "finanzen", fokus: "ausgaben", satz: "Rechts sehen Sie, welche Betriebskosten die Mieter tragen und welche bei Ihnen bleiben." },
  /* Vor dem Abschied das Feedback (#1532, Lasse 2026-11-03): wo der Knopf
     ist und dass der Klick beim Zeigen nichts ausloest. Auf der Zentrale,
     vorgefuehrt wie „Freigeben“. Seit dem 2026-11-11 sprechen tour-02 bis
     tour-04 von der Zentrale nach ADR 0454. */
  { szene: "feedback", fokus: "knopf", aufgabe: { art: "feedback" }, satz: "Fällt Ihnen etwas auf, klicken Sie unten rechts auf „Feedback“." },
  { szene: "feedback", fokus: "zeigen", aufgabe: { art: "zeigen" }, satz: "Mit „Etwas auf der Seite zeigen“ klicken Sie auf die Stelle, die Sie meinen. Der Klick löst dort nichts aus, Sie schreiben nur dazu." },
  /* Kein Klick zurueck in die Zentrale mehr, sondern die Marke (Nico
     2026-10-19: "eine Animation mit unserem Logo ... viel Spass mit
     Tectum"). Die echte Zentrale kommt mit "In die Zentrale" darunter. */
  { szene: "abschied", fokus: null, satz: "Das war die Tour. Viel Spaß mit Tectum!" },
];

/* Ab welchem Schritt die Rechnung schon in der Liste liegt und die
   Abrechnungen schon freigegeben sind - fuer "Zurueck". */
const NACH_ZIEHEN = SCHRITTE.findIndex((s) => s.aufgabe?.art === "ziehen") + 1;
const NACH_FREIGEBEN = SCHRITTE.findIndex((s) => s.aufgabe?.art === "freigeben") + 1;
/* Bis einschliesslich zum Schritt mit dem Schluessel steht der erste wieder
   auf seinem Anfangswert. */
const BIS_SCHLUESSEL = SCHRITTE.findIndex((s) => s.aufgabe?.art === "schluessel");
/* Im Schritt „zeigen“ ist das Fenster des Feedbacks schon offen. */
const MIT_FEEDBACK_FENSTER = SCHRITTE.findIndex((s) => s.aufgabe?.art === "zeigen");

/* "Automatisch weiter": so lange steht ein Satz, so lange wartet eine
   Aufgabe, bevor die Maus sie vormacht. Rund 4,5 s je Satz wie im Film. */
const AUTO_SATZ_MS = 4800;
const AUTO_AUFGABE_MS = 2600;
/* Mit Stimme: so lange nach ihrem letzten Wort, bevor es weitergeht. */
const NACH_DER_STIMME_MS = 900;

/* Zeiten der vorgemachten Handgriffe. */
const WEG_ZIEL_MS = 750;
const WEG_ZU_MS = 520;
const FREIGABE_TAKT_MS = 800;
/* In den Kosten: Zeiger zum Schluessel, Auswahl auf, Auswahl zu. */
const AUSWAHL_AUF_MS = 900;
const AUSWAHL_ZU_MS = 2000;
const BLATT_FLUG_MS = 1000;
/* Nach dem Zeigen: so lange stehen Rahmen und Feld, bevor es weitergeht. */
const GEZEIGT_MS = 1500;

/* --- Ton ------------------------------------------------------------------- */

/* Je Bereich ein Akkord unter allem - der Teppich (app/filmklang.ts). Er
   haelt, solange der Vermieter im Bereich bleibt. */
const AKKORD: Record<Szene, Akkordname | null> = {
  dunkel: null,
  zentrale: "D",
  objekte: "G",
  objekt: "G",
  dokumente: "h",
  "rechnung-lesen": "h",
  kosten: "G",
  freigabe: "A",
  finanzen: "Asus",
  feedback: "D",
  abschied: "Dmaj9",
};

/* Was beim Betreten eines Bereichs klingt, wie im Film davor. */
function klangBeimBetreten(szene: Szene): Klangereignis[] {
  const plan: Klangereignis[] = [{ zeit: 0, art: "wusch", laut: szene === "freigabe" ? 0.6 : 1 }];
  if (szene === "zentrale") {
    plan.push({ zeit: 300, art: "glocke", stufe: 2, laut: 0.8 });
    [0, 1, 2, 3].forEach((i) => plan.push({ zeit: 600 + i * 150, art: "holz", stufe: 4 - i, laut: 0.7 }));
  }
  if (szene === "objekte") plan.push({ zeit: 500, art: "holz", stufe: 2, laut: 0.7 });
  if (szene === "objekt") EINHEITEN.forEach((_, i) => plan.push({ zeit: 900 + i * 180, art: "holz", stufe: i }));
  if (szene === "dokumente") RECHNUNGEN.forEach((_, i) => plan.push({ zeit: 300 + i * 110, art: "tropfen", stufe: i, laut: 0.6 }));
  if (szene === "rechnung-lesen") {
    plan.push({ zeit: 150, art: "abtasten", laut: 0.7 });
    for (const f of RECHNUNG) {
      f.anschlaege.forEach((zeit, i) => plan.push({ zeit, art: "tipp", taste: f.wert[i] === " " ? "leer" : "zeichen" }));
    }
    plan.push({ zeit: fertigNach(RECHNUNG), art: "tropfen", stufe: 1 });
  }
  if (szene === "kosten") KOSTEN.forEach((_, i) => plan.push({ zeit: 500 + i * 130, art: "tropfen", stufe: 4 - i, laut: 0.7 }));
  if (szene === "finanzen") [0, 1, 2, 3, 4].forEach((i) => plan.push({ zeit: 500 + i * 140, art: "holz", stufe: i, laut: 0.7 }));
  if (szene === "abschied") {
    plan.push({ zeit: 150, art: "glocke", stufe: 0, laut: 1.2 });
    plan.push({ zeit: 850, art: "glocke", stufe: 2 });
  }
  return plan;
}

const KLICK: Klangereignis[] = [{ zeit: 0, art: "tipp", laut: 3 }];

/* --- Der Film -------------------------------------------------------------- */

/* Die Buehne ist 1200 x 720 gross und wird ins Fenster eingepasst. */
const BUEHNE_B = 1200;
const BUEHNE_H = 720;

type Blattstand = "versteckt" | "wartet" | "zieht" | "fliegt" | "abgelegt";

/* Das Feedback auf der Zentrale (#1532): der Knopf unten rechts, das Fenster
   mit den zwei Wegen, das Zeigen, die gewaehlte Stelle mit dem Feld.
   `zeiger…`: die Maus faehrt gerade dorthin. */
/* `bestaetigen`: die Rueckfrage „Meinen Sie diese Stelle?“ wie in
   components/feedback.tsx; erst mit „Ja“ oeffnet sich das Feld. */
type Feedbackstand = "zu" | "zeigerKnopf" | "fenster" | "zeigerEintrag" | "zeigen" | "zeigerZeile" | "bestaetigen" | "zeigerJa" | "gewaehlt";

/**
 * Die Tour als Spiel: Schritt fuer Schritt, im Tempo des Vermieters. Am Ende
 * ruft sie `onEnde`; danach blendet der Aufrufer sie mit `endet` aus.
 * `name` ist der Vorname fuer die Zentrale, aus willkommen.tsx.
 */
export function TourFilm({
  name,
  endet = false,
  ohneVorhang = false,
  onEnde,
}: {
  name: string;
  endet?: boolean;
  /* Kommt der Film aus der Frage auf hellem Grund, beginnt er ohne Schwarz. */
  ohneVorhang?: boolean;
  onEnde: () => void;
}) {
  const [schritt, setSchritt] = useState(-1);
  const szene: Szene = schritt >= 0 ? SCHRITTE[schritt].szene : "dunkel";
  const aktuell = schritt >= 0 ? SCHRITTE[schritt] : null;
  const fokus = aktuell?.fokus ?? null;

  const [freigegeben, setFreigegeben] = useState(0);
  const [auswahl, setAuswahl] = useState<"zu" | "zeiger" | "auf">("zu");
  /* Was der Vermieter beim ersten Schluessel gewaehlt hat; bis zum
     2026-10-19 stand danach immer wieder "Personen" da (Nico). */
  const [ersterSchluessel, setErsterSchluessel] = useState(KOSTEN[0].schluessel);
  /* Die Karte des Objekts: ruht, die Maus faehrt hin, geklickt. */
  const [karte, setKarte] = useState<"zu" | "zeiger" | "geklickt">("zu");
  const [blatt, setBlatt] = useState<Blattstand>("versteckt");
  const [feedback, setFeedback] = useState<Feedbackstand>("zu");
  const [zug, setZug] = useState<{ x: number; y: number } | null>(null);
  const [ueberTabelle, setUeberTabelle] = useState(false);
  /* Die Leiste: offen, gewaehlter Punkt, Ziel des Zeigers, Zahl der Klicks,
     und der Punkt, auf den der Satz zeigt. */
  const [leiste, setLeiste] = useState<{ offen: boolean; aktiv: number; ziel: number | null; klick: number; hinweis: number | null }>({
    offen: false,
    aktiv: 0,
    ziel: null,
    klick: 0,
    hinweis: null,
  });
  const [auto, setAuto] = useState(false);
  /* Laeuft gerade ein Handgriff (vom Vermieter oder vorgemacht)? Dann
     nimmt "Weiter" keinen zweiten an. */
  const beschaeftigt = useRef(false);
  /* Ob die Maus gerade vormacht - fuer die Anzeige des Zeigers. */
  const [vormachend, setVormachend] = useState(false);
  const [massstab, setMassstab] = useState(1);
  const [ton, setTon] = useState<"an" | "aus" | "wartet">("an");
  const klang = useRef<Klangbuehne | null>(null);
  const natuerlich = useRef(false);
  const ende = useRef(onEnde);
  useEffect(() => {
    ende.current = onEnde;
  }, [onEnde]);
  const uhren = useRef<number[]>([]);
  /* Der erste Schritt nach dem Vorhang; als Ref, weil der Zeitgeber im
     ersten Effekt angelegt wird. */
  const startRef = useRef<() => void>(() => {});
  const spaeter = (ms: number, tun: () => void) => {
    uhren.current.push(window.setTimeout(tun, ms));
  };
  const klingt = (plan: Klangereignis[]) => klang.current?.spiele(plan);

  /* Der Ton: eine Buehne fuer die ganze Tour. Gibt der Browser ihn nicht
     frei, setzt er mit dem ersten Klick oder Tastendruck ein. */
  const szeneJetzt = useRef<Szene>("dunkel");
  useEffect(() => {
    szeneJetzt.current = szene;
  }, [szene]);
  useEffect(() => {
    let dran = true;
    let nachholen: ((e: Event) => void) | null = null;
    const weg = () => {
      if (!nachholen) return;
      window.removeEventListener("click", nachholen);
      window.removeEventListener("keydown", nachholen);
      nachholen = null;
    };
    const holen = async () => {
      const k = await starteKlang();
      if (!dran) {
        k?.stumm();
        return false;
      }
      klang.current = k;
      const a = AKKORD[szeneJetzt.current];
      if (k && a) k.akkord(a, szeneJetzt.current === "abschied" ? 1.4 : 1);
      return k !== null;
    };
    if (!klangAn()) {
      void Promise.resolve().then(() => dran && setTon("aus"));
    } else {
      void holen().then((ok) => {
        if (ok || !dran) return;
        setTon("wartet");
        nachholen = (e: Event) => {
          if ((e.target as Element | null)?.closest?.("[data-klangknopf]")) return;
          weg();
          void holen().then((gut) => dran && gut && setTon("an"));
        };
        window.addEventListener("click", nachholen);
        window.addEventListener("keydown", nachholen);
      });
    }
    /* Der erste Schritt nach dem Vorhang. */
    const start = window.setTimeout(() => startRef.current(), 600);
    const alle = uhren.current;
    return () => {
      dran = false;
      window.clearTimeout(start);
      alle.forEach((u) => window.clearTimeout(u));
      weg();
      if (natuerlich.current) klang.current?.ausklingen();
      else klang.current?.stumm();
      klang.current = null;
    };
  }, []);

  /* Neuer Bereich: Akkord und Klang des Betretens. */
  const vorige = useRef<Szene>("dunkel");
  useEffect(() => {
    if (szene === vorige.current) return;
    vorige.current = szene;
    if (szene === "dunkel") return;
    const a = AKKORD[szene];
    if (a) klang.current?.akkord(a, szene === "abschied" ? 1.4 : 1);
    klingt(klangBeimBetreten(szene));
  }, [szene]);

  /* Jeder Schritt stellt die Seiten so, wie sie an dieser Stelle stehen -
     auch wenn er mit "Zurueck" erreicht wird. */
  function zuSchritt(i: number) {
    const ziel = SCHRITTE[i];
    if (!ziel) return;
    beschaeftigt.current = false;
    setVormachend(false);
    uhren.current.forEach((u) => window.clearTimeout(u));
    uhren.current = [];
    setFreigegeben(i >= NACH_FREIGEBEN ? 3 : 0);
    setAuswahl("zu");
    if (i <= BIS_SCHLUESSEL) setErsterSchluessel(KOSTEN[0].schluessel);
    setKarte("zu");
    setZug(null);
    setUeberTabelle(false);
    setBlatt(i >= NACH_ZIEHEN ? "abgelegt" : ziel.aufgabe?.art === "ziehen" ? "wartet" : "versteckt");
    setFeedback(i === MIT_FEEDBACK_FENSTER ? "fenster" : "zu");
    const a = ziel.aufgabe;
    const hier = LEISTE_VON[ziel.szene] ?? 0;
    if (a?.art === "leiste") {
      setLeiste((l) => ({ ...l, offen: true, aktiv: hier, ziel: null, hinweis: a.nach }));
      klingt([{ zeit: 0, art: "wusch", laut: 0.45 }]);
    } else {
      setLeiste((l) => ({ ...l, offen: false, aktiv: hier, ziel: null, hinweis: null }));
    }
    setSchritt(i);
  }

  /* **Die Stimme** (2026-10-20, Nico): je Schritt spricht sie den Satz
     darunter (components/tour-stimme.ts). Ein neuer Schritt bricht den
     alten Satz ab. Solange sie spricht, treten Musik und Geraeusche zurueck
     (`ducken`). "Klang aus" schaltet Stimme und Ton zugleich ab.
     `gesprochen` haelt fest, in welchem Schritt sie fertig ist - gesetzt
     wird es nur im Ereignis, nicht im Effekt. */
  const stimmeDatei = aktuell && ton === "an" ? stimmeFuer(aktuell.satz) : null;
  const [gesprochen, setGesprochen] = useState(-1);
  useEffect(() => {
    if (!stimmeDatei) return;
    const a = new Audio(stimmeDatei);
    const hier = schritt;
    let aus = false;
    const fertig = () => {
      if (aus) return;
      aus = true;
      klang.current?.ducken(false);
      setGesprochen(hier);
    };
    a.addEventListener("ended", fertig);
    a.addEventListener("error", fertig);
    klang.current?.ducken(true);
    /* Gibt der Browser die Wiedergabe nicht frei, bleibt es beim Text. */
    a.play().catch(fertig);
    return () => {
      aus = true;
      a.pause();
      a.removeEventListener("ended", fertig);
      a.removeEventListener("error", fertig);
      klang.current?.ducken(false);
    };
  }, [stimmeDatei, schritt]);
  const sprichtNoch = stimmeDatei !== null && gesprochen !== schritt;

  /* "Automatisch weiter": je Schritt ein Zeitgeber, der weiterschaltet oder
     die Aufgabe vormacht. Er gilt nur fuer diesen Schritt. Spricht die
     Stimme, wartet er, bis sie fertig ist, und dann nur noch kurz. */
  const autoUhr = useRef<number | null>(null);
  const weiterRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (autoUhr.current) window.clearTimeout(autoUhr.current);
    autoUhr.current = null;
    if (!auto || !aktuell || schritt >= SCHRITTE.length - 1 || sprichtNoch) return;
    const lesen = aktuell.szene === "rechnung-lesen" && aktuell.fokus === "neu" ? fertigNach(RECHNUNG) + 1200 : 0;
    const warten = stimmeDatei ? NACH_DER_STIMME_MS : aktuell.aufgabe ? AUTO_AUFGABE_MS : Math.max(AUTO_SATZ_MS, lesen);
    autoUhr.current = window.setTimeout(() => weiterRef.current(), warten);
    return () => {
      if (autoUhr.current) window.clearTimeout(autoUhr.current);
    };
  }, [schritt, auto, aktuell, sprichtNoch, stimmeDatei]);

  function naechster() {
    beschaeftigt.current = false;
    setVormachend(false);
    if (schritt >= SCHRITTE.length - 1) {
      natuerlich.current = true;
      ende.current();
      return;
    }
    zuSchritt(schritt + 1);
  }

  function zurueckGehen() {
    if (schritt <= 0) return;
    zuSchritt(schritt - 1);
  }

  /* --- Die Handgriffe: selbst getan oder vorgemacht ------------------------ */

  function leisteKlick(nach: number) {
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: nach + 1, laut: 0.7 }]);
    setLeiste((l) => ({ ...l, aktiv: nach, klick: l.klick + 1, hinweis: null }));
    spaeter(WEG_ZU_MS, () => {
      setLeiste((l) => ({ ...l, offen: false, ziel: null }));
      naechster();
    });
  }

  /* Der Vermieter klickt selbst in der Leiste - nur der Punkt, auf den der
     Satz zeigt, fuehrt weiter. */
  function leisteGeklickt(i: number) {
    if (aufgabe?.art !== "leiste" || i !== aufgabe.nach || beschaeftigt.current) return;
    beschaeftigt.current = true;
    leisteKlick(i);
  }

  /* Der Klick auf die Karte des Objekts, selbst oder vorgemacht. */
  function objektKlick() {
    setKarte("geklickt");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 2, laut: 0.7 }]);
    spaeter(WEG_ZU_MS, () => naechster());
  }

  function objektGeklickt() {
    if (aufgabe?.art !== "objekt" || beschaeftigt.current) return;
    beschaeftigt.current = true;
    objektKlick();
  }

  function ablegen() {
    setBlatt("abgelegt");
    setUeberTabelle(false);
    klingt([{ zeit: 0, art: "aufprall" }]);
    spaeter(900, () => naechster());
  }

  function schluesselOeffnen() {
    if (auswahl === "auf") return;
    setAuswahl("auf");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 3, laut: 0.6 }]);
  }

  function schluesselSchliessen(gewaehlt?: string) {
    if (gewaehlt) setErsterSchluessel(gewaehlt);
    setAuswahl("zu");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 4, laut: 0.6 }]);
    spaeter(600, () => naechster());
  }

  function freigeben(i: number) {
    if (i !== freigegeben) return;
    const n = freigegeben + 1;
    setFreigegeben(n);
    klingt([...KLICK, { zeit: 40, art: "tropfen", stufe: n }]);
    if (n >= 3) {
      klingt([{ zeit: 400, art: "glocke", stufe: 3 }]);
      spaeter(1300, () => naechster());
    }
  }

  /* Das Feedback: Knopf, „Etwas auf der Seite zeigen“, die Stelle. Selbst
     getan oder vorgemacht; die Stelle loest nichts aus. */
  function feedbackOeffnen() {
    setFeedback("fenster");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 2, laut: 0.6 }]);
    spaeter(WEG_ZU_MS, () => naechster());
  }
  function zeigenWaehlen() {
    setFeedback("zeigen");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 3, laut: 0.6 }]);
  }
  function stelleWaehlen() {
    setFeedback("bestaetigen");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 4, laut: 0.6 }]);
  }
  function jaWaehlen() {
    setFeedback("gewaehlt");
    klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 5, laut: 0.6 }]);
    spaeter(GEZEIGT_MS, () => naechster());
  }
  function feedbackGeklickt() {
    if (aufgabe?.art !== "feedback" || feedback !== "zu" || beschaeftigt.current) return;
    beschaeftigt.current = true;
    feedbackOeffnen();
  }
  function eintragGeklickt() {
    if (aufgabe?.art !== "zeigen" || feedback !== "fenster" || beschaeftigt.current) return;
    zeigenWaehlen();
  }
  function stelleGeklickt() {
    if (aufgabe?.art !== "zeigen" || feedback !== "zeigen" || beschaeftigt.current) return;
    stelleWaehlen();
  }
  function jaGeklickt() {
    if (aufgabe?.art !== "zeigen" || feedback !== "bestaetigen" || beschaeftigt.current) return;
    beschaeftigt.current = true;
    jaWaehlen();
  }
  /* „Andere Stelle“: zurueck zum Zeigen, wie im echten Knopf. */
  function andereStelle() {
    if (aufgabe?.art !== "zeigen" || feedback !== "bestaetigen" || beschaeftigt.current) return;
    setFeedback("zeigen");
  }

  /* "Weiter" bei einer Aufgabe: die Maus macht sie vor. */
  function vormachen() {
    const a = aktuell?.aufgabe;
    if (!a || beschaeftigt.current) return;
    beschaeftigt.current = true;
    setVormachend(true);
    if (a.art === "leiste") {
      setLeiste((l) => ({ ...l, ziel: a.nach }));
      spaeter(WEG_ZIEL_MS, () => leisteKlick(a.nach));
    } else if (a.art === "objekt") {
      setKarte("zeiger");
      spaeter(WEG_ZIEL_MS, () => objektKlick());
    } else if (a.art === "ziehen") {
      setBlatt("fliegt");
      spaeter(BLATT_FLUG_MS * 0.55, () => setUeberTabelle(true));
      spaeter(BLATT_FLUG_MS + 500, () => ablegen());
    } else if (a.art === "schluessel") {
      setAuswahl("zeiger");
      spaeter(AUSWAHL_AUF_MS, () => {
        setAuswahl("auf");
        klingt([...KLICK, { zeit: 30, art: "tropfen", stufe: 3, laut: 0.6 }]);
      });
      spaeter(AUSWAHL_AUF_MS + AUSWAHL_ZU_MS, () => schluesselSchliessen());
    } else if (a.art === "freigeben") {
      let n = freigegeben;
      const klicke = () => {
        if (n >= 3) return;
        const i = n;
        n += 1;
        setFreigegeben(n);
        klingt([...KLICK, { zeit: 40, art: "tropfen", stufe: n }]);
        if (n >= 3) {
          klingt([{ zeit: 400, art: "glocke", stufe: 3 }]);
          spaeter(1300, () => naechster());
        } else spaeter(FREIGABE_TAKT_MS, klicke);
        return i;
      };
      spaeter(FREIGABE_TAKT_MS, klicke);
    } else if (a.art === "feedback") {
      setFeedback("zeigerKnopf");
      spaeter(WEG_ZIEL_MS, () => feedbackOeffnen());
    } else if (a.art === "zeigen") {
      /* Was der Vermieter schon selbst getan hat, macht die Maus nicht noch
         einmal: sie setzt beim Eintrag, bei der Stelle oder bei „Ja“ an. */
      let t = 0;
      if (feedback !== "zeigen" && feedback !== "bestaetigen") {
        setFeedback("zeigerEintrag");
        t = WEG_ZIEL_MS;
        spaeter(t, () => zeigenWaehlen());
      }
      if (feedback !== "bestaetigen") {
        spaeter(t + 350, () => setFeedback("zeigerZeile"));
        t += 350 + WEG_ZIEL_MS;
        spaeter(t, () => stelleWaehlen());
      }
      spaeter(t + 350, () => setFeedback("zeigerJa"));
      spaeter(t + 350 + WEG_ZIEL_MS, () => jaWaehlen());
    }
  }

  function weiter() {
    if (schritt < 0 || beschaeftigt.current) return;
    if (aktuell?.aufgabe) vormachen();
    else naechster();
  }

  /* Pfeiltasten: rechts weiter, links zurueck. */
  const tasten = useRef({ weiter, zurueckGehen });
  useEffect(() => {
    weiterRef.current = weiter;
    startRef.current = () => zuSchritt(0);
    tasten.current = { weiter, zurueckGehen };
  });
  useEffect(() => {
    const druck = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        tasten.current.weiter();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        tasten.current.zurueckGehen();
      }
    };
    window.addEventListener("keydown", druck);
    return () => window.removeEventListener("keydown", druck);
  }, []);

  /* Das Ziehen der Rechnung: mit der Maus oder dem Finger, frei ueber den
     Bildschirm; ueber der Tabelle wird sie zur Ablage. */
  function ziehenBeginnt(e: React.PointerEvent) {
    if (blatt !== "wartet" || beschaeftigt.current) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    beschaeftigt.current = true;
    setBlatt("zieht");
    setZug({ x: e.clientX, y: e.clientY });
  }
  function ueberDerTabelle(x: number, y: number) {
    const r = document.querySelector("[data-film-tabelle]")?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }
  function ziehenBewegt(e: React.PointerEvent) {
    if (blatt !== "zieht") return;
    setZug({ x: e.clientX, y: e.clientY });
    setUeberTabelle(ueberDerTabelle(e.clientX, e.clientY));
  }
  function ziehenEndet(e: React.PointerEvent) {
    if (blatt !== "zieht") return;
    setZug(null);
    if (ueberDerTabelle(e.clientX, e.clientY)) ablegen();
    else {
      setBlatt("wartet");
      setUeberTabelle(false);
      beschaeftigt.current = false;
    }
  }

  useEffect(() => {
    const passe = () =>
      setMassstab(Math.min(window.innerWidth / BUEHNE_B, window.innerHeight / BUEHNE_H) * 0.94);
    passe();
    window.addEventListener("resize", passe);
    return () => window.removeEventListener("resize", passe);
  }, []);

  function tonUmschalten() {
    if (ton === "an") {
      setTon("aus");
      speichereKlang(false);
      klang.current?.stumm();
      klang.current = null;
      return;
    }
    speichereKlang(true);
    setTon("an");
    klang.current?.stumm();
    klang.current = null;
    void starteKlang().then((k) => {
      klang.current = k;
      const a = AKKORD[szeneJetzt.current];
      if (k && a) k.akkord(a);
    });
  }

  function ueberspringen() {
    klang.current?.stumm();
    klang.current = null;
    ende.current();
  }

  const letzter = schritt === SCHRITTE.length - 1;
  const aufgabe = aktuell?.aufgabe;

  return (
    <div
      className="tour-film film-ende fixed inset-0 z-50 overflow-hidden bg-grund text-text"
      style={{ pointerEvents: endet ? "none" : "auto" }}
      onPointerMove={ziehenBewegt}
      onPointerUp={ziehenEndet}
    >
      <Dunkelgrund />
      <div
        aria-hidden="true"
        className="film-vorhang absolute inset-0 bg-black pointer-events-none"
        style={{ opacity: szene === "dunkel" && !ohneVorhang ? 1 : 0 }}
      />

      <div
        className="absolute left-1/2 top-1/2"
        style={{ width: BUEHNE_B, height: BUEHNE_H, transform: `translate(-50%, -50%) scale(${massstab})` }}
      >
        {/* Am Ende verblasst die Buehne; der Grund bleibt, denn darunter steht
            gleich die echte Zentrale auf demselben Grund. */}
        <div
          className="film-ausklang absolute inset-0"
          style={{ opacity: endet ? 0 : 1, filter: endet ? "blur(10px)" : "blur(0)", transform: endet ? "scale(1.03)" : "scale(1)" }}
        >
          <Kapitelkopf szene={szene} />
          {/* Die Seiten etwas kleiner: oben das Kapitel, unten das Textfeld.
              Geht die Leiste auf, ruecken sie zur Seite. */}
          <div
            className="film-seitenflaeche absolute inset-0"
            style={{
              transform: leiste.offen ? "translate(104px, 72px) scale(0.70)" : "translate(0, 72px) scale(0.76)",
              transformOrigin: "50% 0",
            }}
          >
            <ObjekteSeite szene={szene} fokus={fokus} karte={karte} klickbar={aufgabe?.art === "objekt" && karte === "zu"} onKarte={objektGeklickt} />
            <ObjektSeite szene={szene} fokus={fokus} />
            <DokumenteSeite szene={szene} fokus={fokus} ablage={ueberTabelle} zeileOffen={blatt === "abgelegt"} />
            <Blatt stand={blatt} onZiehen={ziehenBeginnt} />
            <Leseleiste aktiv={szene === "rechnung-lesen"} felder={RECHNUNG} />
            <AbrechnungSeite
              szene={szene}
              fokus={fokus}
              freigegeben={freigegeben}
              auswahl={auswahl}
              aufgabe={aufgabe?.art ?? null}
              onSchluessel={schluesselOeffnen}
              onSchluesselGewaehlt={schluesselSchliessen}
              ersterSchluessel={ersterSchluessel}
              onFreigeben={freigeben}
              vorgemacht={vormachend}
            />
            <FinanzenSeite szene={szene} fokus={fokus} />
            <ZentraleSeite
              szene={szene}
              name={name}
              fokus={fokus}
              feedback={feedback}
              vorgemacht={vormachend}
              onKnopf={feedbackGeklickt}
              onEintrag={eintragGeklickt}
              onStelle={stelleGeklickt}
              onJa={jaGeklickt}
              onAndere={andereStelle}
            />
            <Abschied aktiv={szene === "abschied"} />
          </div>

          <Leiste zustand={leiste} onPunkt={leisteGeklickt} />

          {/* Das Textfeld wie in einem Spiel: Satz, Zurueck, Fortschritt,
              Automatisch, Weiter. Es rueckt fuer die Leiste mit. */}
          <div
            className="film-satz absolute px-a4 py-a3"
            style={{ top: 612, left: 190, width: 820, translate: leiste.offen ? "56px 0" : "0 0", opacity: schritt < 0 ? 0 : 1 }}
          >
            <p key={schritt} className="film-unterzeile min-h-[52px] text-center text-[19px] font-medium leading-snug text-text/90">
              {aktuell?.satz ?? " "}
            </p>
            <div className="mt-a2 flex items-center gap-a3">
              <button
                type="button"
                onClick={zurueckGehen}
                disabled={schritt <= 0}
                className="text-klein text-text/60 transition-colors hover:text-text disabled:opacity-30"
              >
                ← Zurück
              </button>
              {/* Ein Strich statt Punkte: er fuellt sich je Schritt, und ein Licht
                  laeuft immer darueber, auch solange man liest. */}
              <div aria-hidden="true" className="film-strich flex-1">
                <span className="film-strich-fuellung" style={{ width: `${((schritt + 1) / SCHRITTE.length) * 100}%` }}>
                  <span className="film-strich-licht" />
                </span>
              </div>
              <button
                type="button"
                onClick={weiter}
                className="inline-flex h-[40px] items-center gap-a1 rounded-full bg-knopf px-a4 text-[15px] font-semibold text-white transition-colors hover:bg-knopf-hover"
              >
                {letzter ? "In die Zentrale" : aufgabe ? "Zeigen" : "Weiter"} →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Die gezogene Rechnung, frei ueber dem Bildschirm. */}
      {blatt === "zieht" && zug ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[60] h-[112px] w-[88px] -translate-x-1/2 -translate-y-1/2 rotate-[-4deg] rounded-[8px] bg-white p-a2 shadow-[0_18px_40px_rgba(0,0,0,0.28)]"
          style={{ left: zug.x, top: zug.y }}
        >
          <div className="h-[5px] w-[55%] rounded bg-[#20273b]/70" />
          {[90, 75, 85, 60, 80, 70].map((b, i) => (
            <div key={i} className="mt-[6px] h-[3px] rounded bg-black/12" style={{ width: `${b}%` }} />
          ))}
        </div>
      ) : null}

      {/* Oben rechts liegen die Einstellungen der Tour, unten nur das Weiterkommen. */}
      <div className="absolute top-a4 right-a5 z-10 flex items-center gap-a4 text-klein">
        <label className="flex cursor-pointer items-center gap-a1 text-text/60 transition-colors hover:text-text">
          <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-[var(--color-navy)]" />
          Automatisch weiter
        </label>
        <button
          type="button"
          onClick={tonUmschalten}
          data-klangknopf
          aria-pressed={ton !== "an"}
          className="text-text/60 hover:text-text transition-colors"
        >
          {ton === "an" ? "Klang aus" : "Klang an"}
        </button>
        <button type="button" onClick={ueberspringen} className="text-text/60 hover:text-text transition-colors">
          Überspringen
        </button>
      </div>
    </div>
  );
}

/* --- Bausteine ------------------------------------------------------------- */

/* Ein Teil tritt auf: aus leichter Unschaerfe, ein Stueck von unten, etwas
   kleiner - und federt dank der Kurve in .film-lage leicht ueber sein Ziel. */
function auftritt(sichtbar: boolean, verzug = 0, weg = 16): CSSProperties {
  return {
    opacity: sichtbar ? 1 : 0,
    filter: sichtbar ? "blur(0)" : "blur(8px)",
    transform: sichtbar ? "translateY(0) scale(1)" : `translateY(${weg}px) scale(0.96)`,
    transitionDelay: sichtbar ? `${verzug}ms` : "0ms",
    pointerEvents: "none",
  };
}

/* Eine ganze Seite: kommt wie ein Schwenk von rechts, geht nach links ab. */
function seite(sichtbar: boolean, vorbei: boolean): CSSProperties {
  return {
    left: INHALT_LINKS,
    top: 40,
    width: INHALT_BREITE,
    opacity: sichtbar ? 1 : 0,
    filter: sichtbar ? "blur(0)" : "blur(10px)",
    transform: sichtbar ? "translateX(0)" : `translateX(${vorbei ? -110 : 110}px)`,
    pointerEvents: "none",
  };
}

/* Eine Welle, wo der Zeiger drueckt. Laeuft einmal beim Erscheinen. */
function Welle({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={"film-welle pointer-events-none absolute rounded-full border-2 border-navy " + className} />;
}

/* Der vorgefuehrte Zeiger als Bild. */
function Zeigerbild({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={"size-[28px] drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] " + className} style={style}>
      <path d="M4 2 L4 20 L9 15.5 L12.5 22 L15.5 20.5 L12 14 L19 14 Z" fill="white" stroke="#191c1f" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}

/* Der Lichtrahmen um das, wovon der Satz spricht - derselbe Gedanke wie der
   Rahmen der Tour (ADR 0248). Als `outline`, damit er der Rundung folgt und
   den Glasrand nicht ersetzt. */
function fokusRahmen(an: boolean, abstand = 5): CSSProperties {
  /* Uebergaenge als Einzelangaben, nicht als `transition`: dieselben
     Elemente tragen oft auch `transitionDelay` aus `auftritt`, und beides
     gemischt meldet React als Fehler. Deckkraft, Schaerfe und Lage gehen
     mit, damit der Auftritt seine Bewegung behaelt. */
  /* Der Rahmen geht sofort und kommt weich. Bis zum 2026-10-19 lief beides
     gleich lang, und beim Wechsel standen zwei Rahmen zugleich da, der alte
     aufgeweitet und blasser (Nico: "nicht beide Kaestchen markiert"). */
  return {
    outline: `3px solid ${an ? "var(--color-navy)" : "transparent"}`,
    outlineOffset: an ? abstand : abstand + 9,
    transitionProperty: "outline-color, outline-offset, opacity, filter, transform",
    transitionDuration: an ? "600ms, 700ms, 600ms, 600ms, 760ms" : "0ms, 0ms, 600ms, 600ms, 760ms",
    transitionTimingFunction: "var(--kurve), var(--kurve), var(--kurve), var(--kurve), cubic-bezier(0.34, 1.56, 0.64, 1)",
  };
}

/* Was gerade nicht gemeint ist, tritt zurueck. */
function zurueck(an: boolean): CSSProperties {
  return { opacity: an ? 0.38 : 1, transitionProperty: "opacity", transitionDuration: "700ms", transitionTimingFunction: "var(--kurve)" };
}

/* Oben ueber jeder Seite: "2 von 6" und der Titel des Kapitels. */
function Kapitelkopf({ szene }: { szene: Szene }) {
  const k = KAPITEL[szene];
  return (
    <div className="absolute left-0 right-0 text-center" style={{ top: 14 }}>
      {k ? (
        <div key={k.nr} className="film-unterzeile">
          <p className="text-klein font-medium text-text/55">{k.nr > 0 ? `${k.nr} von ${KAPITEL_ZAHL}` : " "}</p>
          <p className="font-ueberschrift text-[30px] font-semibold leading-tight">{k.titel}</p>
        </div>
      ) : null}
    </div>
  );
}

/* Die Statusmarke (components/status.tsx): rund, klein, mit Zeichen. */
function Marke({ art, children }: { art: "erfolg" | "pruefen" | "neutral"; children: React.ReactNode }) {
  const farbe = art === "erfolg" ? "text-green bg-green-08" : art === "pruefen" ? "text-taupe bg-taupe-08" : "text-text/60 bg-beige-08";
  const Zeichen = art === "erfolg" ? IconHaken : art === "pruefen" ? IconDreieck : IconMinus;
  return (
    <span key={art} className={"film-pop inline-flex items-center gap-a1 rounded-full px-a2 py-a1 text-klein font-medium transition-colors duration-500 " + farbe}>
      <Zeichen groesse={16} />
      {children}
    </span>
  );
}

/* Der Kreis am Anfang einer Zeile (components/umsatzliste.tsx). */
function Kreis({ farbe = "navy", groesse = 40, children }: { farbe?: "navy" | "gruen" | "gelb"; groesse?: number; children: React.ReactNode }) {
  const flaeche = farbe === "gruen" ? "bg-green" : farbe === "gelb" ? "bg-taupe" : "bg-knopf";
  return (
    <span className={"grid shrink-0 place-items-center rounded-full text-white transition-colors duration-500 " + flaeche} style={{ width: groesse, height: groesse }}>
      {children}
    </span>
  );
}

/* Ein Wert, der Zeichen fuer Zeichen erscheint, solange `aktiv` ist. Mit
   `fertig` und ausserhalb der Szene steht er ganz da; sonst ist er leer. */
function Getippter({ feld, aktiv, fertig = false }: { feld: Getippt; aktiv: boolean; fertig?: boolean }) {
  const [zeichen, setZeichen] = useState(0);
  useEffect(() => {
    if (!aktiv) return;
    const uhren = feld.anschlaege.map((zeit, i) => window.setTimeout(() => setZeichen(i + 1), zeit));
    return () => uhren.forEach((u) => window.clearTimeout(u));
  }, [aktiv, feld]);
  const n = fertig && !aktiv ? feld.wert.length : zeichen;
  const tippt = aktiv && n > 0 && n < feld.wert.length;
  return (
    <>
      {feld.wert.slice(0, n)}
      {tippt ? <span className="film-cursor ml-[1px] inline-block w-[2px] h-[1em] bg-text align-middle" /> : null}
    </>
  );
}

/* Ein Zustand, der `nach` ms nach Beginn von `aktiv` umspringt. */
function useNach(aktiv: boolean, nach: number) {
  const [da, setDa] = useState(false);
  useEffect(() => {
    if (!aktiv) return;
    const u = window.setTimeout(() => setDa(true), nach);
    return () => window.clearTimeout(u);
  }, [aktiv, nach]);
  return da;
}

/* Die schwebende Leseleiste (components/leseleiste.tsx), unten mittig. Eine
   je Lesen - so beginnt jede wieder bei "Wird gelesen". */
function Leseleiste({ aktiv, felder }: { aktiv: boolean; felder: Getippt[] }) {
  const [gesucht, setGesucht] = useState(0);
  useEffect(() => {
    if (!aktiv) return;
    const uhren = felder.map((f, i) => window.setTimeout(() => setGesucht(i), Math.max(0, f.anschlaege[0] - 200)));
    return () => uhren.forEach((u) => window.clearTimeout(u));
  }, [aktiv, felder]);
  const fertig = useNach(aktiv, fertigNach(felder) - 100);
  return (
    <div
      className="film-lage glas absolute flex items-center gap-a3 rounded-[var(--radius-behaelter)] px-a4 py-a3"
      style={{ left: 340, top: 596, width: 520, ...auftritt(aktiv, 300) }}
    >
      {fertig ? (
        <span className="grid size-[20px] place-items-center rounded-full bg-green text-white">
          <IconHaken groesse={12} />
        </span>
      ) : (
        <span className="dreht size-[20px] rounded-full border-2 border-beige-32 border-t-navy" />
      )}
      <div>
        <p className="text-klein font-medium">{fertig ? "Fertig gelesen" : "Wird gelesen — 0 von 1"}</p>
        <p key={`${gesucht}-${fertig}`} className="film-einblenden text-klein text-text/60">
          {fertig ? "Alle Angaben gefunden" : `Gesucht wird: ${felder[gesucht].name}`}
        </p>
      </div>
    </div>
  );
}

/* --- Die Leiste der Anwendung (components/hauptnavigation.tsx) ---------- */

const PUNKTE = [
  { text: "Zentrale", Icon: VollTacho },
  { text: "Objekte", Icon: VollHaus },
  { text: "Dokumente", Icon: VollDatei },
  { text: "Abrechnungen", Icon: VollDokument },
  { text: "Finanzen", Icon: VollFinanzen },
  { text: "Einstellungen", Icon: VollZahnrad },
  { text: "Hilfe", Icon: VollFrage },
];
/* Lage der Punkte auf der Buehne: erster Punkt oben, je 48px tiefer. */
const PUNKT_OBEN = 116;
const PUNKT_ABSTAND = 48;

/* Sie gleitet nur fuer den Weg zur naechsten Seite herein: der Zeiger faehrt
   auf den Punkt, klickt, die helle Pille springt dorthin, die Leiste geht
   wieder. Die Seite rueckt solange zur Seite (`.film-seitenflaeche`). */
function Leiste({
  zustand,
  onPunkt,
}: {
  zustand: { offen: boolean; aktiv: number; ziel: number | null; klick: number; hinweis: number | null };
  onPunkt: (i: number) => void;
}) {
  const { offen, aktiv, ziel, klick, hinweis } = zustand;
  const zeigerTop = ziel === null ? 470 : PUNKT_OBEN + ziel * PUNKT_ABSTAND + 8;
  return (
    <>
      <nav
        aria-label="Leiste der Anwendung, Vorführung"
        className="film-leiste glas absolute rounded-[var(--radius-behaelter)] px-a3 py-a4"
        style={{
          left: 12,
          top: 12,
          width: 236,
          height: 696,
          backgroundColor: "var(--glas-leiste)",
          opacity: offen ? 1 : 0,
          transform: offen ? "translateX(0)" : "translateX(-270px)",
        }}
      >
        <div className="px-a2">
          <Wortmarke />
        </div>
        <div className="relative mt-a5">
          <span className="film-leiste-pille glas-aktiv absolute left-0 right-0 h-[44px] rounded-full" style={{ top: aktiv * PUNKT_ABSTAND }} />
          {PUNKTE.map((p, i) => (
            /* Der Punkt, auf den der Satz zeigt, pulsiert und laesst sich
               anklicken; die anderen stehen nur da. */
            <button
              key={p.text}
              type="button"
              tabIndex={offen && i === hinweis ? 0 : -1}
              onClick={() => onPunkt(i)}
              className={
                "relative mb-[4px] flex h-[44px] w-full items-center gap-a2 rounded-full px-a3 text-left text-[15px] transition-colors duration-300 " +
                (i === aktiv ? "font-semibold text-text" : i === ziel || i === hinweis ? "bg-text/[0.05] text-text" : "text-text/70") +
                (offen && i === hinweis ? " film-hinweis cursor-pointer" : " cursor-default")
              }
            >
              <p.Icon groesse={18} />
              {p.text}
              {i === aktiv && klick > 0 && offen ? <Welle key={klick} className="inset-[-3px]" /> : null}
            </button>
          ))}
        </div>
      </nav>
      {/* Der Zeiger kommt von rechts unten auf den Punkt und drueckt. */}
      <Zeigerbild
        className="film-leiste-zeiger absolute z-30"
        style={{
          left: ziel === null ? 420 : 150,
          top: zeigerTop,
          /* Nur wenn die Maus vormacht; klickt der Vermieter selbst, braucht
             es keinen zweiten Zeiger. */
          opacity: offen && ziel !== null ? 1 : 0,
        }}
      />
    </>
  );
}

/* Inhalt mittig auf der Buehne. */
const INHALT_LINKS = 170;
const INHALT_BREITE = 860;

/* Die Rechnung, die auf die Liste kommt. Sie wartet rechts unten und
   wippt leicht, bis der Vermieter sie greift (dann zieht er eine Kopie ueber
   den Bildschirm, siehe TourFilm) - oder die Maus sie vormacht und sie auf
   die Tabelle fliegt. */
function Blatt({ stand, onZiehen }: { stand: Blattstand; onZiehen: (e: React.PointerEvent) => void }) {
  const stil: CSSProperties =
    stand === "wartet"
      ? { left: 930, top: 440, opacity: 1, transform: "rotate(6deg) scale(1)" }
      : stand === "fliegt"
        ? { left: 545, top: 250, opacity: 1, transform: "rotate(-4deg) scale(0.9)" }
        : stand === "abgelegt"
          ? { left: 560, top: 280, opacity: 0, transform: "rotate(0deg) scale(0.3)" }
          : stand === "zieht"
            ? { left: 930, top: 440, opacity: 0, transform: "rotate(6deg) scale(1)" }
            : { left: 1080, top: 820, opacity: 0, transform: "rotate(18deg) scale(1)" };
  return (
    <div
      role={stand === "wartet" ? "button" : undefined}
      aria-label={stand === "wartet" ? "Rechnung zum Ziehen" : undefined}
      onPointerDown={onZiehen}
      className={
        "film-beleg absolute z-20 h-[140px] w-[110px] touch-none rounded-[10px] bg-white p-a3 shadow-[0_18px_40px_rgba(0,0,0,0.25)]" +
        (stand === "wartet" ? " film-wippen cursor-grab" : "")
      }
      style={{ ...stil, pointerEvents: stand === "wartet" ? "auto" : "none" }}
    >
      <div className="h-[6px] w-[55%] rounded bg-[#20273b]/70" />
      {[90, 75, 85, 60, 80, 70].map((b, i) => (
        <div key={i} className="mt-[8px] h-[4px] rounded bg-black/12" style={{ width: `${b}%` }} />
      ))}
      {/* Macht die Maus es vor, haelt sie das Blatt und laesst es los. */}
      <Zeigerbild
        className="film-zeiger-loslassen absolute -right-[10px] -bottom-[12px]"
        style={{ opacity: stand === "fliegt" ? 1 : 0 }}
      />
      {stand === "abgelegt" ? <Welle className="inset-[-10px]" /> : null}
    </div>
  );
}

/* Kopf einer Seite (components/seitenkopf.tsx): Titel, Unterzeile, ein Knopf. */
function Seitenkopf({ titel, unterzeile, knopf }: { titel: string; unterzeile: string; knopf?: string }) {
  return (
    <div className="flex items-end justify-between pb-a2">
      <div>
        <h1 className="font-ueberschrift text-[36px] font-semibold leading-tight">{titel}</h1>
        <p className="mt-a2 text-klein text-text/60">{unterzeile}</p>
      </div>
      {knopf ? (
        <span className="inline-flex h-[44px] items-center gap-a2 rounded-full bg-knopf px-a4 text-[15px] font-semibold text-white">
          <IconPlus groesse={16} />
          {knopf}
        </span>
      ) : null}
    </div>
  );
}

/* --- Objekte: die Liste (app/(anwendung)/objekte/page.tsx) ----------------- */

/* Eine Karte je Objekt wie auf der echten Seite: oben der Kopf mit Haus,
   Stand und Kaltmiete, darunter Name, Ort und drei Kennzahlen. Die Fläche
   ist die der drei Einheiten (72,5 + 58 + 96,5), fest eingetragen. */
function ObjekteSeite({
  szene,
  fokus,
  karte,
  klickbar,
  onKarte,
}: {
  szene: Szene;
  fokus: string | null;
  karte: "zu" | "zeiger" | "geklickt";
  klickbar: boolean;
  onKarte: () => void;
}) {
  const sichtbar = szene === "objekte";
  return (
    <div className={"film-seite absolute" + (sichtbar ? " film-kamera" : "")} style={seite(sichtbar, ab(szene, "objekt"))}>
      <Seitenkopf titel="Objekte" unterzeile="Abrechnungsjahr 2025, 1 Objekt" knopf="Objekt anlegen" />
      <div className="mt-a5 grid grid-cols-3 gap-a4">
        <div className="relative">
          <button
            type="button"
            tabIndex={klickbar ? 0 : -1}
            onClick={onKarte}
            className={
              "film-lage glas flex w-full flex-col overflow-hidden rounded-[var(--radius-behaelter)] text-left" +
              (klickbar ? " film-hinweis cursor-pointer" : " cursor-default")
            }
            style={{ ...auftritt(sichtbar, 300, 10), ...fokusRahmen(sichtbar && fokus === "karten"), pointerEvents: klickbar ? "auto" : "none" }}
          >
            <span className="glas-held-kopf flex h-[132px] flex-col justify-between px-a4 py-a3 text-white">
              <span className="flex items-start justify-between gap-a2">
                <span className="grid size-[40px] place-items-center rounded-full bg-white/15">
                  <VollHaus groesse={20} />
                </span>
                <span className="inline-flex items-center gap-a2 rounded-full bg-white/15 px-a3 py-[5px] text-klein font-medium">
                  <span className="size-[8px] rounded-full bg-[#4fd39a]" />
                  Belege geprüft
                </span>
              </span>
              <span>
                <span className="block text-klein text-white/75">Kaltmiete je Monat</span>
                <span className="zahlen block text-[22px] font-semibold leading-tight">2.340,00 EUR</span>
              </span>
            </span>
            <span className="flex flex-col px-a4 pb-a3 pt-a3">
              <span className="flex items-start justify-between gap-a2">
                <span>
                  <span className="block text-[17px] font-semibold">Musterstraße 12</span>
                  <span className="mt-[2px] block text-klein text-text/60">80331 Musterstadt</span>
                </span>
                <IconPfeilRechts groesse={20} className="mt-[2px] text-text/40" />
              </span>
              <span className="mt-a4 grid grid-cols-3 divide-x divide-beige-32 border-t border-beige-32 pt-a3">
                {[
                  ["Einheiten", "3"],
                  ["Fläche", "227 m²"],
                  ["Belege", "5"],
                ].map(([k, w], i) => (
                  <span key={k} className={i === 0 ? "pr-a2" : i === 1 ? "px-a2" : "pl-a2"}>
                    <span className="block text-klein text-text/60">{k}</span>
                    <span className="zahlen block whitespace-nowrap font-semibold">{w}</span>
                  </span>
                ))}
              </span>
            </span>
            {karte === "geklickt" ? <Welle className="inset-[-4px]" /> : null}
          </button>
          {/* Macht die Maus es vor, faehrt der Zeiger auf die Karte. */}
          <Zeigerbild
            className="film-zeiger pointer-events-none absolute z-30 left-[60%] top-[55%]"
            style={{
              opacity: sichtbar && karte !== "zu" ? 1 : 0,
              transform: karte !== "zu" ? "translate(0, 0)" : "translate(180px, 140px)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* --- Objekt ---------------------------------------------------------------- */

function ObjektSeite({ szene, fokus }: { szene: Szene; fokus: string | null }) {
  const sichtbar = szene === "objekt";
  return (
    <div className={"film-seite absolute" + (sichtbar ? " film-kamera" : "")} style={seite(sichtbar, ab(szene, "dokumente"))}>
      {/* Der Held der Objektseite (components/objekt-ansicht.tsx). */}
      <div className="glas-held rounded-[28px] px-a4 py-a5 text-white" style={{ ...fokusRahmen(sichtbar && fokus === "held"), ...zurueck(sichtbar && fokus === "einheiten") }}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-a3">
            <span className="grid size-[48px] place-items-center rounded-full bg-white/15">
              <VollHaus groesse={24} />
            </span>
            <div>
              <h1 className="font-ueberschrift text-[22px] font-semibold">Musterstraße 12</h1>
              <p className="text-klein text-white/75">80331 Musterstadt</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-a2 rounded-full bg-white/15 px-a3 py-a1 text-klein">
            <span className="size-[8px] rounded-full bg-[#4fd39a]" />
            vollständig
          </span>
        </div>
        <div className="mt-a4 grid grid-cols-2 gap-a3">
          <div className="rounded-[16px] bg-white/12 px-a3 py-a2">
            <p className="text-klein text-white/75">Kaltmiete je Monat</p>
            <p className="zahlen text-[22px] font-semibold">2.340,00 EUR</p>
          </div>
          <div className="rounded-[16px] bg-white/12 px-a3 py-a2">
            <p className="text-klein text-white/75">Vermietet</p>
            <p className="zahlen text-[22px] font-semibold">3 von 3</p>
          </div>
        </div>
      </div>

      <h2 className="mt-a5 mb-a2 px-a1 text-[17px] font-semibold">Einheiten</h2>
      <ul className="glas rounded-[var(--radius-behaelter)] px-a2 py-a2" style={{ ...fokusRahmen(sichtbar && fokus === "einheiten"), ...zurueck(sichtbar && fokus === "held") }}>
        {EINHEITEN.map((e, i) => (
          <li key={e.name} className="film-lage flex min-h-[60px] items-center gap-a3 rounded-[16px] px-a2 py-[10px]" style={auftritt(sichtbar, 800 + i * 180, 10)}>
            <Kreis>
              <VollPerson groesse={18} />
            </Kreis>
            <div className="flex-1">
              <p className="font-medium">{e.name}</p>
              <p className="text-klein text-text/55">{e.mieter}</p>
            </div>
            <span className="text-klein text-text/60">{e.flaeche}</span>
            <span className="zahlen w-[110px] text-right font-medium">{e.miete}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- Dokumente ------------------------------------------------------------- */

const SPALTEN = "92px 1.6fr 1fr 1.1fr 120px 116px";

function DokumenteSeite({
  szene,
  fokus: takt,
  ablage,
  zeileOffen,
}: {
  szene: Szene;
  fokus: string | null;
  /* Haengt die Rechnung ueber der Tabelle, ist sie die Ablage - wie auf der
     echten Seite (components/dokument-ablage.tsx). */
  ablage: boolean;
  /* Die neue Zeile oeffnet sich, sobald die Rechnung abgelegt ist. */
  zeileOffen: boolean;
}) {
  const sichtbar = szene === "dokumente" || szene === "rechnung-lesen";
  const lesen = szene === "rechnung-lesen";
  const fertig = useNach(lesen, fertigNach(RECHNUNG));
  const offen = zeileOffen;
  const fokus = lesen && (takt === "neu" || takt === "zupruefen");
  return (
    <div className={"film-seite absolute" + (sichtbar ? " film-kamera" : "")} style={seite(sichtbar, ab(szene, "kosten"))}>
      <Seitenkopf titel="Dokumente" unterzeile="8 Dokumente, davon 5 Rechnungen" knopf="Rechnung hinzufügen" />
      {/* Die Schalter oben (dokumente/page.tsx), "Rechnungen" gewaehlt. */}
      <div className="mt-a5 flex items-center gap-a2">
        {[
          ["Alle", "8"],
          ["Rechnungen", "5"],
          ["Mietvertrag", "3"],
        ].map(([t, n], i) => (
          <span
            key={t}
            className={"inline-flex min-h-[36px] items-center gap-a1 rounded-full px-a3 text-klein font-semibold " + (i === 1 ? "bg-knopf text-white" : "bg-nebenknopf")}
          >
            {t} <span className={i === 1 ? "text-white/70" : "text-text/60"}>{n}</span>
          </span>
        ))}
        <span
          className="film-lage inline-flex min-h-[36px] items-center rounded-full border border-taupe px-a3 text-klein font-semibold text-taupe"
          style={{ ...auftritt(fertig, 0, 0), ...fokusRahmen(takt === "zupruefen" && lesen) }}
        >
          1&nbsp;<span className="font-normal">zu prüfen</span>
        </span>
      </div>

      {/* Die Tabelle (components/datentabelle.tsx), Spalten der Rechnungen. */}
      {/* Rund wie die Tabelle: der Rahmen folgt der Rundung. */}
      <div className="relative mt-a4 rounded-[var(--radius-behaelter)]" style={fokusRahmen(sichtbar && takt === "tabelle")}>
      {/* Die Ablage ueber der Tabelle, solange das Blatt darueber haengt. */}
      <div
        aria-hidden="true"
        className="film-lage pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-[var(--radius-behaelter)] border-2 border-dashed border-navy bg-[var(--color-navy-08)] text-center backdrop-blur-sm"
        style={{ opacity: ablage ? 1 : 0, transform: ablage ? "scale(1)" : "scale(0.97)" }}
      >
        <div>
          <span className="mx-auto grid size-[56px] place-items-center rounded-full bg-navy text-grund">
            <VollDatei groesse={26} />
          </span>
          <p className="mt-a3 text-[20px] font-semibold">Dokumente hier ablegen</p>
        </div>
      </div>
      <div data-film-tabelle className="glas overflow-hidden rounded-[var(--radius-behaelter)]" style={{ filter: ablage ? "blur(4px)" : "none", transition: "filter 300ms" }}>
        <div className="glas-zart grid px-a2 py-a2 text-klein text-text/60" style={{ gridTemplateColumns: SPALTEN }}>
          {["Datum", "Rechnung von", "Objekt", "Kostenarten", "Status", "Betrag"].map((s, i) => (
            <span key={s} className={"px-a2 " + (i === 5 ? "text-right" : "")}>
              {s}
            </span>
          ))}
        </div>
        {/* Die neue Rechnung: oeffnet sich oben und fuellt sich Zelle fuer Zelle. */}
        <div className="film-neuezeile overflow-hidden" style={{ maxHeight: offen ? 64 : 0 }}>
          <Tabellenzeile
            fokus={fokus}
            strich={fertig ? "taupe" : "transparent"}
            zellen={[
              <Getippter key="d" feld={RECHNUNG[0]} aktiv={lesen} fertig={fertig} />,
              <Getippter key="v" feld={RECHNUNG[1]} aktiv={lesen} fertig={fertig} />,
              <span key="o" className="film-lage" style={{ opacity: lesen ? 1 : 0 }}>
                Musterstraße 12
              </span>,
              <Getippter key="k" feld={RECHNUNG[2]} aktiv={lesen} fertig={fertig} />,
              fertig ? (
                <Marke key="s" art="pruefen">
                  zu prüfen
                </Marke>
              ) : (
                <Marke key="s" art="neutral">
                  wird gelesen
                </Marke>
              ),
              <Getippter key="b" feld={RECHNUNG[3]} aktiv={lesen} fertig={fertig} />,
            ]}
          />
        </div>
        <div style={zurueck(fokus)}>
        {RECHNUNGEN.map((r, i) => (
          <div key={r.von + r.datum} className="film-lage" style={auftritt(sichtbar, 300 + i * 110, 8)}>
            <Tabellenzeile
              strich="green"
              zellen={[
                r.datum,
                <span key="v">
                  {r.von}
                  <span className="block text-klein text-text/55">{r.nr}</span>
                </span>,
                "Musterstraße 12",
                r.kostenart,
                <Marke key="s" art="erfolg">
                  geprüft
                </Marke>,
                r.betrag,
              ]}
            />
          </div>
        ))}
        </div>
      </div>
      </div>
    </div>
  );
}

function Tabellenzeile({
  zellen,
  strich,
  fokus = false,
}: {
  zellen: React.ReactNode[];
  strich: "green" | "taupe" | "transparent";
  fokus?: boolean;
}) {
  const farbe = strich === "green" ? "var(--color-green)" : strich === "taupe" ? "var(--color-taupe)" : "transparent";
  /* In der Tabelle als Schatten innen: ein Rahmen aussen wuerde vom Rand der
     Tabelle abgeschnitten. */
  const rahmen = fokus ? ", inset 0 0 0 3px var(--color-navy)" : ", inset 0 0 0 0 transparent";
  return (
    <div
      className="grid min-h-[64px] items-center border-b border-beige-32 px-a2 text-[14px]"
      style={{ gridTemplateColumns: SPALTEN, boxShadow: `inset 3px 0 0 ${farbe}${rahmen}`, transition: "box-shadow 600ms var(--kurve)" }}
    >
      {zellen.map((z, i) => (
        <span key={i} className={"px-a2 " + (i === 5 ? "zahlen text-right font-medium" : i === 0 ? "zahlen text-text/70" : "")}>
          {z}
        </span>
      ))}
    </div>
  );
}

/* --- Abrechnung: Kosten, dann Bestaetigen mit "Freigeben" ------------------ */

const LAUFSCHRITTE = ["Prüfen", "Kosten", "Bestätigen", "Abschluss"];

function AbrechnungSeite({
  szene,
  fokus,
  freigegeben,
  auswahl,
  aufgabe,
  onSchluessel,
  onSchluesselGewaehlt,
  ersterSchluessel,
  onFreigeben,
  vorgemacht,
}: {
  szene: Szene;
  fokus: string | null;
  freigegeben: number;
  /* Der erste Verteilerschluessel: zu, die Maus faehrt hin, oder offen. */
  auswahl: "zu" | "zeiger" | "auf";
  aufgabe: Aufgabe["art"] | null;
  onSchluessel: () => void;
  onSchluesselGewaehlt: (gewaehlt: string) => void;
  /* Was beim ersten Schluessel gewaehlt ist. */
  ersterSchluessel: string;
  onFreigeben: (i: number) => void;
  /* Macht die Maus gerade vor? Dann zeigt sich der Zeiger. */
  vorgemacht: boolean;
}) {
  const sichtbar = szene === "kosten" || szene === "freigabe";
  const kosten = szene === "kosten";
  const schritt = kosten ? 1 : 2;
  const schluesselFokus = kosten && fokus === "schluessel";
  /* Der Zeiger faehrt zum ersten Schluessel, oeffnet die Auswahl und
     schliesst sie wieder mit "Personen". */
  const zeigerKommt = kosten && (auswahl === "zeiger" || (auswahl === "auf" && vorgemacht));
  const auswahlOffen = kosten && auswahl === "auf";
  /* Den Schluessel darf der Vermieter selbst oeffnen, wenn der Satz ihn
     dazu auffordert. */
  const selbstOeffnen = kosten && aufgabe === "schluessel" && auswahl === "zu";
  return (
    <div className={"film-seite absolute" + (sichtbar ? " film-kamera" : "")} style={seite(sichtbar, ab(szene, "finanzen"))}>
      <p className="text-klein text-text/60">← Zur Abrechnung</p>
      <h1 className="mt-a2 font-ueberschrift text-[36px] font-semibold leading-tight">Abrechnung 2025</h1>
      <p className="mt-a1 text-klein text-text/60">Musterstraße 12 mit 3 Einheiten, Entwurf</p>
      {/* Die Schrittleiste des Ablaufs. */}
      <p className="mt-a4 text-klein text-text/60">Schritt {schritt + 1} von 4</p>
      <div className="mt-a1 grid grid-cols-4 gap-a2">
        {LAUFSCHRITTE.map((s, i) => (
          <div key={s}>
            <div className={"h-[4px] rounded-full transition-colors duration-700 " + (i < schritt ? "bg-green" : i === schritt ? "bg-knopf" : "bg-beige-32")} />
            <p className={"mt-a1 text-klein " + (i === schritt ? "font-semibold" : "text-text/60")}>{s}</p>
          </div>
        ))}
      </div>

      <div className="relative mt-a4">
        {/* Kosten nach Art (components/positionstabelle.tsx). */}
        <div className="film-lage absolute inset-x-0" style={auftritt(kosten, 300)}>
          <h2 className="mb-a2 px-a1 text-[17px] font-semibold">Kosten nach Art</h2>
          <ul className="glas rounded-[var(--radius-behaelter)] px-a2 py-a2" style={fokusRahmen(kosten && fokus === "liste")}>
            {KOSTEN.map((k, i) => (
              <li
                key={k.art}
                className="film-lage relative flex min-h-[56px] items-center gap-a3 rounded-[16px] px-a2 py-[8px]"
                /* Die erste Zeile liegt oben: ihre geoeffnete Auswahl reicht
                   ueber die Zeilen darunter. */
                style={{ ...auftritt(kosten, 500 + i * 130, 8), zIndex: i === 0 ? 5 : undefined }}
              >
                <Kreis groesse={36}>
                  <VollBeleg groesse={16} />
                </Kreis>
                <div className="flex-1">
                  <p className="font-medium">{k.art}</p>
                  <p className="text-klein text-text/55">{k.von}</p>
                </div>
                <span className="relative">
                  <button
                    type="button"
                    tabIndex={i === 0 && selbstOeffnen ? 0 : -1}
                    onClick={() => i === 0 && selbstOeffnen && onSchluessel()}
                    className={
                      "inline-flex h-[36px] items-center rounded-[var(--radius-bedien)] border border-beige-32 bg-white/50 px-a3 text-klein" +
                      (i === 0 && selbstOeffnen ? " film-hinweis cursor-pointer" : " cursor-default")
                    }
                    style={{ ...fokusRahmen(schluesselFokus && !zeigerKommt && !(i === 0 && selbstOeffnen)), pointerEvents: i === 0 ? "auto" : "none" }}
                  >
                    {i === 0 ? ersterSchluessel : k.schluessel} ▾
                  </button>
                  {i === 0 ? (
                    <>
                      {auswahlOffen ? (
                        <span className="film-pop glas glas-deckt absolute right-0 top-[42px] z-20 grid w-[170px] gap-[2px] rounded-[12px] p-a1 text-klein">
                          {["Wohnfläche", "Personen", "Einheiten", "Verbrauch"].map((o) => (
                            /* Jede Wahl schliesst die Auswahl und bleibt stehen. */
                            <button
                              key={o}
                              type="button"
                              onClick={() => onSchluesselGewaehlt(o)}
                              style={{ pointerEvents: vorgemacht ? "none" : "auto" }}
                              className={"flex items-center justify-between rounded-[8px] px-a2 py-[6px] text-left hover:bg-text/[0.05] " + (o === ersterSchluessel ? "bg-navy-08 font-semibold" : "")}
                            >
                              {o}
                              {o === ersterSchluessel ? <IconHaken groesse={14} /> : null}
                            </button>
                          ))}
                        </span>
                      ) : null}
                      {auswahlOffen ? <Welle key="auf" className="inset-[-4px]" /> : null}
                      <Zeigerbild
                        key={auswahlOffen ? "a" : "w"}
                        className={"film-zeiger pointer-events-none absolute z-30 right-[-6px] top-[18px]" + (auswahlOffen ? " film-druck" : "")}
                        style={{
                          opacity: zeigerKommt ? 1 : 0,
                          transform: zeigerKommt ? "translate(0, 0)" : "translate(160px, 120px)",
                        }}
                      />
                    </>
                  ) : null}
                </span>
                <span className="zahlen w-[120px] text-right font-medium">{k.betrag}</span>
              </li>
            ))}
            <li
              className="mt-a1 flex items-center justify-between rounded-[12px] border-t border-beige-32 px-a3 pt-a3 pb-a2"
              style={fokusRahmen(kosten && fokus === "summe")}
            >
              <span className="text-[17px] font-semibold">Umlagefähig gesamt</span>
              <span className="zahlen text-[17px] font-semibold">4.070,00 EUR</span>
            </li>
          </ul>
        </div>

        {/* Je Mietverhaeltnis, freigegeben wird mit dem Knopf (bestaetigen/page.tsx). */}
        <div className="film-lage absolute inset-x-0" style={auftritt(!kosten && sichtbar, 300)}>
          <h2 className="mb-a2 px-a1 text-[17px] font-semibold">Je Mietverhältnis</h2>
          <ul className="relative glas rounded-[var(--radius-behaelter)] px-a2 py-a2" style={fokusRahmen(szene === "freigabe" && fokus === "betraege")}>
            {/* Der Zeiger kommt erst, wenn der Satz vom Freigeben spricht. */}
            <Zeiger aktiv={szene === "freigabe" && aufgabe === "freigeben" && vorgemacht} freigegeben={freigegeben} />
            {MIETVERHAELTNISSE.map((m, i) => {
              const frei = freigegeben > i;
              return (
                <li key={m.name} className="flex min-h-[68px] items-center gap-a3 rounded-[16px] px-a2 py-[10px]">
                  <Kreis farbe={frei ? "gruen" : "navy"}>{frei ? <VollHaken groesse={18} /> : <VollPerson groesse={18} />}</Kreis>
                  <div className="flex-1">
                    <p className="font-medium">{m.name}</p>
                    <p className="text-klein text-text/55">5 Kostenarten, 365 Tage ›</p>
                  </div>
                  <div className="text-right">
                    <p className="text-klein text-text/60">{m.art}</p>
                    <p className="zahlen font-semibold">{m.betrag}</p>
                  </div>
                  {/* Der naechste offene Knopf laesst sich selbst druecken, wenn
                      der Satz dazu auffordert. */}
                  <button
                    type="button"
                    tabIndex={aufgabe === "freigeben" && i === freigegeben ? 0 : -1}
                    onClick={() => aufgabe === "freigeben" && !vorgemacht && onFreigeben(i)}
                    style={{ pointerEvents: aufgabe === "freigeben" && i === freigegeben && !vorgemacht ? "auto" : "none" }}
                    className={
                      "relative inline-flex h-[36px] w-[124px] items-center justify-center gap-a1 rounded-full text-klein font-semibold transition-colors duration-300 " +
                      (frei ? "bg-green-08 text-green" : "bg-nebenknopf hover:bg-nebenknopf-hover") +
                      (aufgabe === "freigeben" && i === freigegeben && !vorgemacht ? " film-hinweis cursor-pointer" : "")
                    }
                  >
                    {frei ? (
                      <>
                        <IconHaken groesse={14} /> Freigegeben
                      </>
                    ) : (
                      "Freigeben"
                    )}
                    {freigegeben === i + 1 ? <Welle className="inset-[-4px]" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-a3 flex justify-end">
            <span className="film-lage rounded-full" style={{ ...auftritt(freigegeben >= 3, 300, 6), ...fokusRahmen(szene === "freigabe" && fokus === "fertig") }}>
              <Marke art="erfolg">alle freigegeben, bereit für den Abschluss</Marke>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Der vorgefuehrte Zeiger: faehrt zum naechsten Knopf "Freigeben" und
   drueckt ihn. Nach dem letzten verschwindet er. */
function Zeiger({ aktiv, freigegeben }: { aktiv: boolean; freigegeben: number }) {
  const ziel = Math.min(freigegeben, 2);
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="film-zeiger absolute z-10 size-[28px] drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)]"
      style={{
        right: 50,
        top: 30 + ziel * 68,
        opacity: aktiv && freigegeben < 3 ? 1 : 0,
        transform: aktiv ? "translate(0, 0)" : "translate(80px, 200px)",
      }}
    >
      <path d="M4 2 L4 20 L9 15.5 L12.5 22 L15.5 20.5 L12 14 L19 14 Z" fill="white" stroke="#191c1f" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
}

/* --- Finanzen (components/finanzen-ansicht.tsx) ---------------------------- */

const VON_DER_MIETE = [
  { text: "Kaltmiete", betrag: "+28.080,00 EUR", plus: true },
  { text: "Vermieterkosten", betrag: "−1.950,00 EUR", plus: false },
  { text: "Zinsen", betrag: "−6.300,00 EUR", plus: false },
  { text: "Tilgung", betrag: "−8.100,00 EUR", plus: false },
];

function FinanzenSeite({ szene, fokus: takt }: { szene: Szene; fokus: string | null }) {
  const sichtbar = szene === "finanzen";
  const an = (n: string) => sichtbar && takt === n;
  const weg = (n: string) => sichtbar && takt !== null && takt !== n;
  return (
    <div className={"film-seite absolute" + (sichtbar ? " film-kamera" : "")} style={seite(sichtbar, ab(szene, "zentrale"))}>
      <Seitenkopf titel="Finanzen" unterzeile="Wirtschaftsjahr 2025" />
      {/* Der Held "Cashflow vor Steuern". */}
      <div className="glas-held mt-a3 rounded-[28px] px-a4 py-a4 text-white" style={{ ...fokusRahmen(an("held")), ...zurueck(weg("held")) }}>
        <p className="text-white/85">Cashflow vor Steuern</p>
        <p className="zahlen mt-a1 font-semibold leading-none">
          <span className="text-[56px]">11.730</span>
          <span className="text-[30px]">,00</span>
          <span className="ml-a2 text-[22px]">EUR</span>
        </p>
        <div className="mt-a3 grid grid-cols-3 gap-a3">
          {[
            ["Kaltmiete", "28.080,00 EUR"],
            ["Nettomietertrag", "26.130,00 EUR"],
            ["Leerstand", "0,00 EUR"],
          ].map(([k, w], i) => (
            <div key={k} className="film-lage rounded-[16px] bg-white/15 px-a3 py-a2" style={auftritt(sichtbar, 600 + i * 140, 8)}>
              <p className="text-klein text-white/75">{k}</p>
              <p className="zahlen font-semibold">{w}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-a4 grid grid-cols-2 gap-a4">
        <div>
          <h2 className="mb-a2 px-a1 text-[17px] font-semibold">Von der Miete zum Cashflow</h2>
          <ul className="glas rounded-[var(--radius-behaelter)] px-a2 py-a2" style={{ ...fokusRahmen(an("miete")), ...zurueck(weg("miete")) }}>
            {VON_DER_MIETE.map((z, i) => (
              <li key={z.text} className="film-lage flex min-h-[36px] items-center justify-between px-a2" style={auftritt(sichtbar, 900 + i * 140, 6)}>
                <span>{z.text}</span>
                <span className={"zahlen font-medium " + (z.plus ? "text-green" : "text-red")}>{z.betrag}</span>
              </li>
            ))}
            <li className="film-lage mt-a1 flex min-h-[38px] items-center justify-between border-t border-beige-32 px-a2 font-semibold" style={auftritt(sichtbar, 1500, 6)}>
              <span>Cashflow vor Steuern</span>
              <span className="zahlen">11.730,00 EUR</span>
            </li>
          </ul>
        </div>
        <div style={zurueck(weg("ausgaben"))}>
          <h2 className="mb-a2 px-a1 text-[17px] font-semibold">Ausgaben 2025</h2>
          {/* Die AusgabenKarte: Betrag, geteilter Balken, Legende. */}
          <div className="film-lage glas rounded-[var(--radius-behaelter)] p-a4" style={{ ...auftritt(sichtbar, 1000, 6), ...fokusRahmen(an("ausgaben")) }}>
            <p className="zahlen text-[22px] font-semibold">6.020,00 EUR</p>
            <p className="text-klein text-text/60">Betriebskosten aus geprüften Rechnungen</p>
            <div className="mt-a3 flex h-[8px] overflow-hidden rounded-full bg-beige-16">
              <span className="film-balken-teil h-full bg-knopf" style={{ width: sichtbar ? "68%" : "0%" }} />
              <span className="film-balken-teil h-full bg-taupe" style={{ width: sichtbar ? "32%" : "0%" }} />
            </div>
            <div className="mt-a3 grid gap-a1 text-klein">
              <span className="flex items-center justify-between">
                <span className="flex items-center gap-a2">
                  <span className="size-[8px] rounded-full bg-knopf" />
                  Tragen die Mieter
                </span>
                <span className="zahlen">4.070,00 EUR</span>
              </span>
              <span className="flex items-center justify-between">
                <span className="flex items-center gap-a2">
                  <span className="size-[8px] rounded-full bg-taupe" />
                  Tragen Sie
                </span>
                <span className="zahlen">1.950,00 EUR</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- Zentrale (components/start-uebersicht.tsx) ---------------------------- */

/* Die beiden Kacheln des Ueberblicks (ADR 0454, Punkt 2). */
const UEBERBLICK = [
  { name: "Monatliche Gesamtkaltmiete", wert: "2.340,00 EUR" },
  { name: "Vermietete Einheiten", wert: "3 von 3" },
];

function ZentraleSeite({
  szene,
  name,
  fokus: takt,
  feedback,
  vorgemacht,
  onKnopf,
  onEintrag,
  onStelle,
  onJa,
  onAndere,
}: {
  szene: Szene;
  name: string;
  fokus: string | null;
  feedback: Feedbackstand;
  vorgemacht: boolean;
  onKnopf: () => void;
  onEintrag: () => void;
  onStelle: () => void;
  onJa: () => void;
  onAndere: () => void;
}) {
  /* Das Feedback spielt auf der Zentrale (#1532): sie kommt dafuer zurueck. */
  const fb = szene === "feedback";
  const gewaehlteStelle = feedback === "bestaetigen" || feedback === "zeigerJa" || feedback === "gewaehlt";
  const sichtbar = szene === "zentrale" || fb;
  const hier = szene === "zentrale";
  const an = (n: string) => hier && takt === n;
  const weg = (n: string) => hier && takt !== null && takt !== n;
  const [heute] = useState(() =>
    new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()),
  );
  return (
    <div className={"film-seite absolute" + (sichtbar && !fb ? " film-kamera" : "")} style={seite(sichtbar, ab(szene, "objekte") && !fb)}>
      {/* Beim Zeigen oben die Zeile wie in components/feedback.tsx. */}
      <div
        className="film-lage absolute inset-x-0 -top-[52px] flex justify-center"
        style={auftritt(fb && (feedback === "zeigen" || feedback === "zeigerZeile"), 0, -8)}
      >
        <span className="rounded-full px-a4 py-a2 text-klein border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)] backdrop-blur-2xl">Klicken Sie auf das, was Sie meinen. Esc bricht ab.</span>
      </div>
      <div className="rounded-[16px]" style={{ ...fokusRahmen(an("gruss")), ...zurueck(weg("gruss")) }}>
        <h1 className="font-ueberschrift text-[36px] font-semibold leading-tight">{name ? `Guten Tag, ${name}` : "Guten Tag"}</h1>
        <p className="mt-a1 text-klein text-text/60">{heute}</p>
      </div>

      {/* Das Aktionsband. */}
      <div style={zurueck(weg("aktionen"))}>
      <div className="film-lage glas mt-a4 grid grid-cols-3 gap-a2 rounded-[var(--radius-behaelter)] p-a3" style={{ ...auftritt(sichtbar, 400, 8), ...fokusRahmen(an("aktionen")) }}>
        {["Rechnung hinzufügen", "Abrechnung erstellen", "Objekt anlegen"].map((t, i) => (
          <span
            key={t}
            className={"inline-flex h-[44px] items-center justify-center gap-a2 rounded-full text-[15px] font-semibold " + (i === 0 ? "bg-knopf text-white" : "bg-nebenknopf")}
          >
            {i === 0 ? <IconPlus groesse={16} /> : null}
            {t}
          </span>
        ))}
      </div>
      </div>

      {/* Ueberblick links (3/5), To-dos rechts (2/5), wie die Zentrale seit
          ADR 0454. Bis zum 2026-11-03 standen hier „Was Ihre Aufmerksamkeit
          braucht“ und „Auf einen Blick“. */}
      <div className="mt-a5 grid grid-cols-5 items-start gap-a4">
      {/* Weiter Abstand: bei 5px klebte der Rahmen an Ueberschrift und Kacheln. */}
      <div className="col-span-3 rounded-[20px]" style={{ ...fokusRahmen(an("blick"), 14), ...zurueck(weg("blick")) }}>
        <h2 className="mb-a2 px-a1 text-[17px] font-semibold">Überblick</h2>
        <div className="film-lage glas rounded-[var(--radius-behaelter)] p-a2" style={auftritt(sichtbar, 800, 8)}>
          <div className="grid grid-cols-2 gap-a2">
            {UEBERBLICK.map((k) => (
              <div key={k.name} className="rounded-[16px] border border-beige-32 bg-beige-08 px-a3 py-a2">
                <p className="text-klein text-text/60">{k.name}</p>
                <p className="zahlen mt-[2px] text-[20px] font-semibold">{k.wert}</p>
              </div>
            ))}
          </div>
          {/* Die Objektzeile: beim Feedback die Stelle, die gezeigt wird. */}
          <div className="relative mt-a2 border-t border-beige-32 pt-a1">
            <button
              type="button"
              tabIndex={fb && feedback === "zeigen" ? 0 : -1}
              onClick={onStelle}
              className={"flex w-full items-center gap-a3 rounded-[12px] px-a2 pt-a2 pb-a1 text-left" + (fb && feedback === "zeigen" ? " film-hinweis cursor-pointer" : " cursor-default")}
              style={{ ...fokusRahmen(fb && (feedback === "zeigen" || gewaehlteStelle), 3), pointerEvents: fb && feedback === "zeigen" ? "auto" : "none" }}
            >
              <span className="flex-1">
                <span className="block font-semibold">Musterstraße 12</span>
                <span className="block text-klein text-text/60">3 Einheiten</span>
              </span>
              <span className="text-right">
                <span className="zahlen block font-semibold">2.340,00 EUR</span>
                <span className="block text-klein text-text/60">Monatliche Kaltmiete</span>
              </span>
              <IconPfeilRechts groesse={16} className="text-text/40" />
              {fb && feedback === "bestaetigen" ? <Welle className="inset-[-4px]" /> : null}
            </button>
            <Zeigerbild
              className="film-zeiger pointer-events-none absolute z-30 left-[46%] top-[40%]"
              style={{
                opacity: fb && (feedback === "zeigerZeile" || (feedback === "bestaetigen" && vorgemacht)) ? 1 : 0,
                transform: fb && (feedback === "zeigerZeile" || feedback === "bestaetigen") ? "translate(0, 0)" : "translate(200px, 160px)",
              }}
            />
            {/* Die Rueckfrage unter der Stelle, wie in components/feedback.tsx:
                erst „Ja“ oeffnet das Feld, „Andere Stelle“ fuehrt zum Zeigen. */}
            <div
              className="film-lage absolute left-a2 top-[calc(100%+14px)] z-20 flex w-[360px] flex-col gap-a3 border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)] backdrop-blur-2xl rounded-[var(--radius-behaelter)] p-a4"
              style={auftritt(fb && (feedback === "bestaetigen" || feedback === "zeigerJa"), 150, 8)}
            >
              <p className="text-klein font-medium">Meinen Sie diese Stelle?</p>
              <div className="flex justify-end gap-a2">
                <button
                  type="button"
                  tabIndex={fb && feedback === "bestaetigen" ? 0 : -1}
                  onClick={onAndere}
                  className="inline-flex h-[40px] items-center rounded-full bg-nebenknopf px-a4 text-[15px] font-semibold"
                  style={{ pointerEvents: fb && feedback === "bestaetigen" ? "auto" : "none" }}
                >
                  Andere Stelle
                </button>
                <div className="relative">
                  <button
                    type="button"
                    tabIndex={fb && feedback === "bestaetigen" ? 0 : -1}
                    onClick={onJa}
                    className={"inline-flex h-[40px] items-center rounded-full bg-knopf px-a4 text-[15px] font-semibold text-white" + (fb && feedback === "bestaetigen" ? " film-hinweis cursor-pointer" : " cursor-default")}
                    style={{ pointerEvents: fb && feedback === "bestaetigen" ? "auto" : "none" }}
                  >
                    Ja
                  </button>
                  {fb && feedback === "gewaehlt" ? <Welle className="inset-[-4px]" /> : null}
                  <Zeigerbild
                    className="film-zeiger pointer-events-none absolute z-30 left-[50%] top-[45%]"
                    style={{
                      opacity: fb && (feedback === "zeigerJa" || (feedback === "gewaehlt" && vorgemacht)) ? 1 : 0,
                      transform: fb && (feedback === "zeigerJa" || feedback === "gewaehlt") ? "translate(0, 0)" : "translate(-120px, -40px)",
                    }}
                  />
                </div>
              </div>
            </div>
            {/* Das Feld oeffnet sich unter der Stelle, wie in components/feedback.tsx. */}
            <div
              className="film-lage absolute left-a2 top-[calc(100%+14px)] z-20 w-[360px] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)] backdrop-blur-2xl rounded-[var(--radius-behaelter)] p-a4"
              style={auftritt(fb && feedback === "gewaehlt", 250, 8)}
            >
              <p className="text-klein font-medium">Was ist Ihnen aufgefallen?</p>
              <div className="mt-a3 h-[72px] rounded-[12px] border border-beige-32 bg-beige-08" />
              <div className="mt-a3 flex justify-end">
                <span className="inline-flex h-[36px] items-center rounded-full bg-knopf px-a4 text-[14px] font-semibold text-white opacity-60">Senden</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="col-span-2">
      <h2 className="mb-a2 flex items-center gap-a2 px-a1 text-[17px] font-semibold">
        To-dos
        <span className="rounded-full bg-beige-16 px-a2 text-klein font-medium">1</span>
      </h2>
      <ul
        className="film-lage glas rounded-[var(--radius-behaelter)] px-a2 py-a2"
        style={{ ...auftritt(sichtbar, 600, 8), ...fokusRahmen(an("aufmerksamkeit")), opacity: !sichtbar ? 0 : weg("aufmerksamkeit") ? 0.38 : 1 }}
      >
        <li className="flex items-start gap-a3 rounded-[16px] px-a2 py-[10px]">
          <Kreis farbe="navy" groesse={32}>
            <VollBeleg groesse={16} />
          </Kreis>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">Betriebskostenabrechnung 2025</p>
            <div className="mt-a1 flex flex-col items-start gap-a1 text-klein text-text/60">
              <span className="zahlen rounded-full bg-beige-16 px-a2 py-[1px] font-medium text-text/70">noch 45 Tage</span>
              <span>Musterstraße 12</span>
            </div>
          </div>
          <IconPfeilRechts groesse={16} className="self-center text-text/40" />
        </li>
      </ul>
      </div>
      </div>

      {/* Der Knopf „Feedback“ unten rechts und sein Fenster mit den zwei
          Wegen (components/feedback.tsx). Nur in der Szene des Feedbacks. */}
      <div className="absolute right-0 top-[calc(100%+40px)] flex flex-col items-end gap-a2" style={{ opacity: fb ? 1 : 0, transitionProperty: "opacity", transitionDuration: "600ms" }}>
        <div
          className="film-lage absolute bottom-[calc(100%+10px)] right-0 flex w-[300px] border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)] backdrop-blur-2xl flex-col gap-a2 rounded-[var(--radius-behaelter)] p-a4"
          /* Offen nur bei der Wahl der zwei Wege; beim Zeigen ist es zu, wie in
             components/feedback.tsx (Modus „wahl“ gegen „zeigen“). */
          style={auftritt(fb && (feedback === "fenster" || feedback === "zeigerEintrag"), 0, 8)}
        >
          <p className="text-klein font-medium">Feedback</p>
          <div className="relative">
            <button
              type="button"
              tabIndex={fb && feedback === "fenster" ? 0 : -1}
              onClick={onEintrag}
              className={"inline-flex h-[40px] w-full items-center justify-center whitespace-nowrap rounded-full bg-nebenknopf px-a4 text-[15px] font-semibold" + (fb && feedback === "fenster" ? " film-hinweis cursor-pointer" : " cursor-default")}
              style={{ ...fokusRahmen(fb && takt === "zeigen" && feedback === "fenster", 3), pointerEvents: fb && feedback === "fenster" ? "auto" : "none" }}
            >
              Etwas auf der Seite zeigen
            </button>
            
            <Zeigerbild
              className="film-zeiger pointer-events-none absolute z-30 left-[58%] top-[45%]"
              style={{
                opacity: fb && feedback === "zeigerEintrag" ? 1 : 0,
                transform: fb && feedback === "zeigerEintrag" ? "translate(0, 0)" : "translate(160px, 120px)",
              }}
            />
          </div>
          <span className="inline-flex h-[40px] items-center justify-center rounded-full bg-nebenknopf px-a4 text-[15px] font-semibold">Allgemein</span>
        </div>
        <div className="relative">
          <button
            type="button"
            tabIndex={fb && feedback === "zu" ? 0 : -1}
            onClick={onKnopf}
            className={"inline-flex h-[40px] items-center gap-a2 rounded-full px-a4 text-[15px] font-semibold border border-[var(--glas-kante)] bg-[var(--glas-schwebend)] shadow-[var(--shadow-schwebend)] backdrop-blur-2xl" + (fb && feedback === "zu" ? " film-hinweis cursor-pointer" : " cursor-default")}
            style={{ ...fokusRahmen(fb && takt === "knopf", 3), pointerEvents: fb && feedback === "zu" ? "auto" : "none" }}
          >
            Feedback
          </button>
          {fb && feedback === "fenster" && takt === "knopf" ? <Welle className="inset-[-4px]" /> : null}
          <Zeigerbild
            className="film-zeiger pointer-events-none absolute z-30 left-[55%] top-[45%]"
            style={{
              opacity: fb && feedback === "zeigerKnopf" ? 1 : 0,
              transform: fb && feedback === "zeigerKnopf" ? "translate(0, 0)" : "translate(160px, 120px)",
            }}
          />
        </div>
      </div>
    </div>
  );
}

/* --- Abschied: die Marke --------------------------------------------------- */

/* Die Wortmarke (components/wortmarke.tsx) gross und mittig: erst waechst
   die Dachlinie vom First nach aussen, dann tritt das Wort aus der
   Unschaerfe und zieht seine Sperrung zusammen (tour-film.css,
   `.film-marke`). Seit dem 2026-10-19 statt der Zentrale als letzte Seite. */
function Abschied({ aktiv }: { aktiv: boolean }) {
  return (
    <div
      className="film-seite absolute grid place-items-center"
      style={{ left: INHALT_LINKS, top: 40, width: INHALT_BREITE, height: 520, opacity: aktiv ? 1 : 0, pointerEvents: "none" }}
    >
      {aktiv ? (
        <div className="film-marke" style={{ transform: "scale(3.4)" }}>
          <Wortmarke />
        </div>
      ) : null}
    </div>
  );
}
