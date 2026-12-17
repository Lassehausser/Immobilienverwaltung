import { ANKER } from "./anker";

/* Die Schritte der Tour als Daten.
 *
 * Als Daten und nicht als Markup, damit alle Texte an einer Stelle gelesen und
 * abgenommen werden koennen - der Wortlaut ist hier die eigentliche Arbeit,
 * nicht die Mechanik.
 *
 * Je Schritt zwei Texte. Welcher gilt, entscheidet **nicht** der Anker,
 * sondern die Datenlage: Ein Bereich kann dastehen und leer sein. Wer beides
 * zusammenwirft, erklaert im haeufigsten Fall das Falsche. Die eine Ausnahme
 * ist `leerOhneZiel` - siehe dort.
 *
 * `leer` sagt dem Vermieter, was hier normalerweise steht und wofuer die
 * Software es braucht.
 *
 * **Seit dem 2026-10-01 zwoelf statt vierzehn Schritte, und sie beginnen auf der
 * Startseite.** Bis dahin sprang die Tour vom Start sofort zu den Objekten und
 * erklaerte gerade die Seite nicht, auf der der Vermieter jeden Tag anfaengt;
 * die Finanzen kamen gar nicht vor, und auf den Dokumenten standen sieben
 * Schritte, vier davon fuer einzelne Spalten einer Ansicht, die man ohne Tour
 * nicht zu sehen bekam. Entscheidung des Projektinhabers, ADR 0248.
 */

export type Datenlage = { objekte: number; belege: number; abrechnungen: number };

/* Der Bereich, zu dem ein Schritt gehoert. Steht klein ueber dem Titel, damit
   man weiss, wo man ist, ohne Schritte zu zaehlen (die Schrittzahl ist seit
   dem 2026-09-10 gestrichen: vierzehn angekuendigte Schritte erdrueckten). */
export type Bereich = "Zentrale" | "Seitenleiste" | "Objekte" | "Dokumente" | "Abrechnungen" | "Finanzen" | "Einstellungen" | "Hilfe";

export type Schritt = {
  schluessel: string;
  bereich: Bereich;
  /* Auf welcher Seite der Schritt steht. Die Tour wechselt selbst dorthin. */
  seite: string;
  /* Name der Marke im Markup, oder null fuer Schritte ohne Ziel. */
  anker: string | null;
  /* Fertiger Selektor statt Marke - fuer Ziele ausserhalb der Seiten, die
     Navigationsleiste. Schlaegt `anker`. */
  selektor?: string;
  titel: string;
  gefuellt: string;
  leer: string;
  /* Wann der Leer-Text gilt. Ohne Angabe gilt immer der gefuellte. */
  leerWenn?: (d: Datenlage) => boolean;
  /* Die Ausnahme von der Regel oben: Der Leer-Text gilt, wenn das Ziel sich
     als leer meldet (`data-tour-leer`) - die Aufgaben auf dem Start, die
     ohne Aufgabe waehrend der Tour ein Beispiel zeigen.
     Ihre Zahl aus der Datenlage zu holen hiesse, die Regeln der Startseite
     hier ein zweites Mal zu fuehren. */
  leerOhneZiel?: boolean;
  /* Die ganze Seite liegt im Licht, und das Ziel bekommt darin einen eigenen
     Rahmen - ausser das Ziel ist die Seite selbst (`ANKER.seite`). Gilt fuer
     jeden Schritt ausserhalb der Zentrale: man sieht, wo man ist, und worauf
     es ankommt (Projektinhaber, 2026-10-01: "bei allen Seiten immer den
     Rahmen um die gesamte Seite ... und einen extra Rahmen, falls du
     spezifische Sachen erklaerst"). */
  ganzeSeite?: boolean;
  /* Neben welcher Marke die Karte steht, wenn nicht neben dem Ziel. */
  platzAnker?: string;
};

export const SCHRITTE: Schritt[] = [
  {
    schluessel: "start.kopf",
    bereich: "Zentrale",
    seite: "/start",
    anker: ANKER.seite,
    /* Kein zweites Willkommen - das stand schon davor. Der erste Satz sagt,
       wo man ist, damit man nicht "reingeworfen" wird (Projektinhaber,
       2026-10-01: "das ist deine Zentrale"). */
    titel: "Das ist Ihre Zentrale",
    gefuellt:
      "Hier sehen Sie alles Wichtige zusammen. Die Zentrale zeigt Ihre To-dos und wie Ihre Objekte "
      + "stehen. Von hier erreichen Sie jeden Bereich.",
    leer:
      "Hier sehen Sie alles Wichtige zusammen. Die Zentrale zeigt Ihre To-dos und wie Ihre Objekte "
      + "stehen. Von hier erreichen Sie jeden Bereich.",
  },
  {
    schluessel: "start.neu",
    bereich: "Zentrale",
    seite: "/start",
    anker: ANKER.startNeu,
    titel: "Direkt loslegen",
    gefuellt:
      "Von hier legen Sie an, was neu dazukommt: Rechnungen und andere Dokumente, eine "
      + "Abrechnung oder ein Objekt. Rechnungen kommen über „Rechnung hinzufügen“ dazu. Die "
      + "Software erkennt selbst, ob es eine Rechnung ist oder ein anderes Dokument.",
    leer:
      "Von hier legen Sie an, was neu dazukommt: Rechnungen und andere Dokumente, eine "
      + "Abrechnung oder ein Objekt. Rechnungen kommen über „Rechnung hinzufügen“ dazu. Die "
      + "Software erkennt selbst, ob es eine Rechnung ist oder ein anderes Dokument.",
  },
  {
    schluessel: "start.aufgaben",
    bereich: "Zentrale",
    seite: "/start",
    anker: ANKER.startAufgaben,
    /* Seit dem 2026-11-03 „To-dos“ (ADR 0454). */
    titel: "To-dos",
    gefuellt:
      "Hier sammelt die Software, was auf Sie wartet: ungeprüfte Rechnungen, eine anstehende "
      + "Abrechnung, ein endendes Mietverhältnis. Die Marke zeigt, wie viele Tage bis zur Frist "
      + "bleiben, und ein Klick auf die Zeile führt direkt dorthin. Ist nichts offen, steht hier "
      + "„Nichts zu tun“.",
    /* Ohne Aufgabe steht waehrend der Tour eine Beispielaufgabe da
       (start-uebersicht.tsx). */
    leer:
      "Hier sammelt die Software, was auf Sie wartet: ungeprüfte Rechnungen, eine anstehende "
      + "Abrechnung, ein endendes Mietverhältnis. Gerade ist nichts offen. Die Zeile mit "
      + "„Beispiel“ zeigt, wie eine Aufgabe hier aussieht. Eine echte Zeile führt mit einem "
      + "Klick direkt dorthin.",
    leerOhneZiel: true,
  },
  {
    schluessel: "start.blick",
    bereich: "Zentrale",
    seite: "/start",
    anker: ANKER.startBlick,
    /* Seit dem 2026-11-03 „Überblick“ mit den Objekten (ADR 0454). */
    titel: "Überblick",
    gefuellt:
      "Hier stehen die monatliche Gesamtkaltmiete, die vermieteten Einheiten und Ihre Objekte. Ein "
      + "Dreieck am Objekt zeigt, was die Abrechnung noch anhält, und beim Überfahren steht, "
      + "was genau. Sobald Rechnungen da sind, zeigt ein Balken die Kosten im laufenden "
      + "Abrechnungszeitraum je Objekt.",
    leer:
      "Hier stehen bald die monatliche Gesamtkaltmiete, die vermieteten Einheiten und Ihre Objekte. "
      + "Sie füllen sich, sobald ein Objekt mit Mietverhältnissen angelegt ist.",
    leerWenn: (d) => d.objekte === 0,
  },
  {
    /* Nachgetragen am 2026-10-01 auf Rueckmeldung des Projektinhabers ("Die
       Seitenleiste wird nicht erklaert"). Gefunden ueber ihre Beschriftung
       und nicht ueber eine Marke: die Leiste traegt sie ohnehin, und
       hauptnavigation.tsx bleibt unangetastet. */
    schluessel: "seitenleiste",
    bereich: "Seitenleiste",
    seite: "/start",
    anker: null,
    selektor: 'nav[aria-label="Hauptnavigation"]',
    titel: "Die Seitenleiste",
    gefuellt:
      "Hier navigieren Sie zwischen den Bereichen: Zentrale, Objekte, Dokumente, Abrechnungen, "
      + "Finanzen, Einstellungen und Hilfe. Die Zahl neben „Dokumente“ nennt die Rechnungen, an "
      + "denen noch etwas offen ist. Mit dem Zeichen oben rechts klappen Sie die Leiste ein, "
      + "und am rechten Rand ziehen Sie sie breiter oder schmaler.",
    leer:
      "Hier navigieren Sie zwischen den Bereichen: Zentrale, Objekte, Dokumente, Abrechnungen, "
      + "Finanzen, Einstellungen und Hilfe. Die Zahl neben „Dokumente“ nennt die Rechnungen, an "
      + "denen noch etwas offen ist. Mit dem Zeichen oben rechts klappen Sie die Leiste ein, "
      + "und am rechten Rand ziehen Sie sie breiter oder schmaler.",
  },
  {
    schluessel: "objekte.erste-karte",
    bereich: "Objekte",
    seite: "/objekte",
    anker: ANKER.objekteErsteKarte,
    ganzeSeite: true,
    /* Benannt wird der Gegenstand und nicht der Behaelter: "Karte" hat im
       Nutzertest vom 2026-09-14 verwirrt, das Wort ist der Name unseres
       Bausteins, nicht das, was der Vermieter sieht. */
    titel: "Ihre Objekte",
    gefuellt:
      "Zu jedem Objekt stehen hier Ort, Kaltmiete je Monat, Einheiten, Fläche und die Zahl der "
      + "Belege. Die Marke oben sagt, ob ihm noch etwas fehlt: „Belege geprüft“ heißt, es ist "
      + "alles da, „2 Belege prüfen“, dass Rechnungen auf Ihre Bestätigung warten. Ein Klick "
      + "öffnet das Objekt mit seinen Einheiten und Mietverhältnissen.",
    leer:
      "Hier stünden Ihre Objekte. Noch ist keines angelegt, und ohne Objekt gibt es nichts "
      + "abzurechnen. Über „Objekt anlegen“ rechts oben tragen Sie das erste ein.",
    leerWenn: (d) => d.objekte === 0,
  },
  {
    schluessel: "dokumente.kopf",
    bereich: "Dokumente",
    seite: "/dokumente",
    anker: ANKER.belegeTabelle,
    ganzeSeite: true,
    platzAnker: ANKER.belegeKopf,
    titel: "Ihre Dokumente",
    gefuellt:
      "Hier liegt alles, was Sie hochladen: Rechnungen, Mietverträge und andere Unterlagen. "
      + "Oben filtern Sie nach Art und Objekt. Rechnungen sind die Grundlage jeder Abrechnung. "
      + "Es lohnt sich, sie laufend abzulegen.",
    /* Ohne Rechnung steht in der Tabelle eine Beispielzeile (tour/laeuft.ts),
       auch wenn schon andere Dokumente da sind. */
    leer:
      "Hier liegt alles, was Sie hochladen: Rechnungen, Mietverträge und andere Unterlagen. "
      + "Oben filtern Sie nach Art und Objekt. Die Zeile mit „Beispiel“ zeigt, wie eine "
      + "Rechnung hier aussieht. Sie verschwindet nach der Tour.",
    leerWenn: (d) => d.belege === 0,
  },
  {
    schluessel: "dokumente.stand",
    bereich: "Dokumente",
    seite: "/dokumente",
    anker: ANKER.belegeSpalteStand,
    ganzeSeite: true,
    titel: "Wie weit ein Dokument ist",
    gefuellt:
      "„geprüft“ heißt, Sie haben das Dokument bestätigt. „2 offen“ heißt, bei einer Rechnung "
      + "fehlen noch zwei Angaben. „zu erfassen“ heißt, die Datei liegt vor, aber Absender und "
      + "Objekt fehlen. In eine Abrechnung geht nur eine geprüfte Rechnung ein.",
    leer:
      "„geprüft“ heißt, Sie haben das Dokument bestätigt. „2 offen“ heißt, bei einer Rechnung "
      + "fehlen noch zwei Angaben. „zu erfassen“ heißt, die Datei liegt vor, aber Absender und "
      + "Objekt fehlen. In eine Abrechnung geht nur eine geprüfte Rechnung ein.",
  },
  {
    schluessel: "abrechnungen.erste-karte",
    bereich: "Abrechnungen",
    seite: "/abrechnungen",
    anker: ANKER.abrechnungenErsteKarte,
    ganzeSeite: true,
    titel: "Rechnen und freigeben",
    gefuellt:
      "Je Objekt und Wirtschaftsjahr entsteht hier ein Entwurf. Oben filtern Sie nach Objekt, "
      + "Mieter oder Einheit und Jahr. Ein Klick führt in vier Stufen "
      + "hindurch: Prüfen, Kosten, Bestätigen, Abschluss. Am Ende markieren Sie die Abrechnung "
      + "ausdrücklich als geprüft. Erst dann geht sie an die Mieter. Kein Dokument verlässt die "
      + "Software ohne diese Freigabe.",
    leer:
      "Hier entsteht je Objekt und Wirtschaftsjahr ein Entwurf, sobald ein Objekt angelegt ist. "
      + "Am Ende markieren Sie jede Abrechnung ausdrücklich als geprüft. Erst dann geht sie an "
      + "die Mieter.",
    leerWenn: (d) => d.abrechnungen === 0,
  },
  {
    /* Ein allgemeiner Schritt am Kopf und keiner an einzelnen Zahlen: der
       Bereich wird noch ausgebaut (Projektinhaber, 2026-10-01). */
    schluessel: "finanzen.kopf",
    bereich: "Finanzen",
    seite: "/finanzen",
    /* Ein allgemeiner Schritt: nur die ganze Seite, kein eigener Rahmen
       darin. Die Karte steht am Kopf. */
    anker: ANKER.seite,
    ganzeSeite: true,
    platzAnker: ANKER.finanzenKopf,
    titel: "Was Ihre Objekte einbringen",
    gefuellt:
      "Hier sehen Sie, was Ihre Objekte einbringen und was sie kosten: von der Kaltmiete über "
      + "Ihre Kosten und das Darlehen bis zum Cashflow. Oben wählen Sie das Wirtschaftsjahr, "
      + "weiter unten steht jedes Objekt einzeln. Ein Klick auf ein Objekt führt zu seiner "
      + "Finanzierung: Dort tragen Sie Kaufpreis und Darlehen ein. Danach stehen hier unter "
      + "„Ihre Darlehen“ alle Darlehen mit Zins, Rate und Restschuld, dazu die Rendite.",
    leer:
      "Sobald ein Objekt mit Mietverhältnissen angelegt ist, sehen Sie hier, was es einbringt "
      + "und was es kostet, bis zum Cashflow.",
    leerWenn: (d) => d.objekte === 0,
  },
  {
    schluessel: "einstellungen.kopf",
    bereich: "Einstellungen",
    seite: "/einstellungen",
    /* Ein allgemeiner Schritt: nur die ganze Seite, kein eigener Rahmen
       darin. Die Karte steht am Kopf. */
    anker: ANKER.seite,
    ganzeSeite: true,
    platzAnker: ANKER.einstellungenKopf,
    titel: "Was Sie einmal festlegen",
    gefuellt:
      "Hier steht, was für alle Objekte gilt: Ihr Konto, die Darstellung, Ihre "
      + "Bankverbindungen, ob die Software Kontobewegungen selbst zuordnet oder Sie das von Hand "
      + "tun, und wann Ihr Abrechnungszeitraum beginnt. Die Software liest Kontobewegungen über "
      + "einen lizenzierten Open-Banking-Anbieter. Zahlungen kann sie nicht auslösen.",
    leer:
      "Hier steht, was für alle Objekte gilt: Ihr Konto, die Darstellung, Ihre "
      + "Bankverbindungen, ob die Software Kontobewegungen selbst zuordnet oder Sie das von Hand "
      + "tun, und wann Ihr Abrechnungszeitraum beginnt. Die Software liest Kontobewegungen über "
      + "einen lizenzierten Open-Banking-Anbieter. Zahlungen kann sie nicht auslösen.",
  },
  {
    schluessel: "hilfe.kopf",
    bereich: "Hilfe",
    seite: "/hilfe",
    /* Ein allgemeiner Schritt: nur die ganze Seite, kein eigener Rahmen
       darin. Die Karte steht am Kopf. */
    anker: ANKER.seite,
    ganzeSeite: true,
    platzAnker: ANKER.hilfeKopf,
    titel: "Und hier finden Sie das wieder",
    gefuellt:
      "Unter „Hilfe“ starten Sie diese Tour jederzeit neu. Unterbrechen Sie sie, machen Sie hier "
      + "dort weiter, wo Sie aufgehört haben. Darunter stehen Antworten auf häufige Fragen. Das "
      + "war die Tour.",
    leer:
      "Unter „Hilfe“ starten Sie diese Tour jederzeit neu. Unterbrechen Sie sie, machen Sie hier "
      + "dort weiter, wo Sie aufgehört haben. Darunter stehen Antworten auf häufige Fragen. Das "
      + "war die Tour.",
  },
];
