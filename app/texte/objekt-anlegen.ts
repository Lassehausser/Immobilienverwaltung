// Die Saetze von „Objekt anlegen“ (/objekte/neu), die keine Meldung des
// Servers sind. Issue #1610 und #1588, ADR 0478. Satzregeln aus ADR 0334:
// hoechstens zwei Saetze, kein „Bitte“, kein Beruhigungssatz.

/* Unter der Ablageflaeche: nur, was das System liest (#1588). Teilungserklärung
   und Energieausweis stehen nicht mehr da; aus ihnen wird nichts gelesen
   (Lasse, 2026-11-09). */
export const UNTER_DER_ABLAGE = "Mietverträge, Rechnungen und die letzte Betriebskostenabrechnung.";

/* Unter jeder anderen Ablageflaeche und in der leeren Dokumentliste, an einer
   Stelle statt von Hand an zweien. Was die Aufzaehlung nennt, prueft
   components/__tests__/einheit-ein-name.test.ts gegen das Feldverzeichnis. */
export const ABLAGE_SATZ = "Rechnungen, Mietverträge und alte Abrechnungen. Die Software liest sie und legt sie unter ihrer Art ab.";

/* Der eigene, ueberspringbare Schritt nach den Vertraegen (#1610, Frage 24). */
export const ABRECHNUNG_TITEL = "Letzte Betriebskostenabrechnung";
export const ABRECHNUNG_SATZ =
  "Aus der letzten Abrechnung liest das System, welche Kostenart nach welchem Schlüssel verteilt wurde. Ohne Abrechnung geht es auch.";
export const ABRECHNUNG_LESEN = "Abrechnung lesen lassen";
export const ABRECHNUNG_UEBERSPRINGEN = "Überspringen";

/* Der erste Knopf nach dem Anlegen, wenn eine eigene Abrechnung aus dem
   Stapel zu pruefen ist (#1652, Notiz 14). */
export const ABRECHNUNG_PRUEFEN = "Abrechnung prüfen";

/* Der Weg in die Sammelprüfung nach dem Zuordnen (#1610, Punkt 4). */
export const RECHNUNGEN_PRUEFEN = "Rechnungen prüfen";

/* Der Haken unter der Ablageflaeche (#1647, Punkt 10; Notiz 2). Ist er
   gesetzt und die letzte Datei oben, beginnt das Lesen ohne Klick. Der
   Erklaertext steht im Infoknopf, nicht als grauer Satz (ADR 0474). */
export const KEINE_MEHR = "Es kommen keine Dokumente mehr";
export const KEINE_MEHR_INFO = "Ist der Haken gesetzt, beginnt das Lesen nach der letzten Datei von selbst.";

/* Was der Server nicht lesen konnte, mit Namen (#1647, Punkt 11). */
export const NICHT_GELESEN_EINS = "1 Dokument nicht gelesen";
export const nichtGelesenViele = (n: string) => `${n} Dokumente nicht gelesen`;
export const NOCH_EINMAL_LESEN = "Noch einmal lesen";
export const ENTFERNEN = "Entfernen";

/* Die Karte in der Zentrale, solange unter „Objekt anlegen“ etwas offen ist
   (ADR 0504, Punkt 8; #1719). PLATZHALTER: den Wortlaut legt Lasse fest. */
export const ZENTRALE_OFFEN_TITEL = "„Objekt anlegen“ ist noch nicht fertig";
export const ZENTRALE_OFFEN_SATZ = "Ihre hochgeladenen Dokumente warten noch auf die Prüfung.";
export const ZENTRALE_OFFEN_KNOPF = "Weiter mit „Objekt anlegen“";
