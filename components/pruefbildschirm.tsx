"use client";

import { useEffect, useRef, useState } from "react";
import { ortZuPostleitzahl, postleitzahlZuOrt } from "@/app/plz";
import { Karte, Abschnitt, Hinweis } from "./schale";
import { Knopf, Textknopf } from "./knopf";
import { Statusmarke } from "./status";
import { springe, type Sprungziel, Satzsprung } from "./sprung";
import { Feld, Liste, Kontrollkaestchen, PilleImFeld, PillenArt, RahmenRot } from "./feld";
import { GANZES_HAUS_KAESTCHEN } from "@/app/texte/ganzes-haus";
import { EINHEIT_BEISPIEL, EINHEIT_BESCHRIFTUNG } from "@/app/texte/einheit";
import { Radio, Radiogruppe } from "./auswahl";
import { anteil, zahl } from "./objektformular";
import {
  RANG,
  formatiert,
  ersterSatz,
  Blattansicht,
  Werteliste,
  useBlatt,
  useFokusVorgabe,
  zustandAusMessung,
  type Form,
  type Lesezustand,
  type Rahmen,
} from "./blattpruefer";
import {
  api,
  ApiFehler,
  DOKUMENTART_TEXT,
  UPLOADART_TEXT,
  geltendeArt,
  type Abgelegt,
  type Beleg,
  type BelegUmbenannt,
  type Einheitsvorschlag,
  type Wohnungserkennung,
  type Objekt,
  type Uebernahmeeingabe,
  type Uebernommen,
  type Vertragsfeld,
  type Anpassungsbestaetigung,
  type Strassenmehrheit,
  type Vertragsanpassung,
  type Vertragsvorschlag,
  type Vorschlagsmietsache,
  type Garageneingabe,
  type Nutzungsart,
  type Vorschlagsmieter,
  type Fundstelle,
  type Rueckfragestand,
  type Rueckfragebeantwortet,
  type Zusammenlegung,
} from "@/app/anbindung";
import { anzahl, betrag, betragEur, centAus, datum, flaeche, uhrzeit } from "@/app/anbindung/format";
import { Rueckfragen } from "./rueckfragen";
import { DieselbeDateiHinweis } from "./dieselbe-datei";
import { NochEinmalLesen, lesefehlerText } from "./noch-einmal-lesen";
import { Aenderungskarten, type Aenderungsziel } from "./aenderungskarte";
import { objekteAnAnschrift, objektWahltext } from "@/app/texte/objektwahl";
import { kurzsatz, mitSatz } from "@/app/texte/vertragsbefunde";
import { seitensatz } from "@/app/texte/seiteninhalt";
import { SeiteNachreichen } from "./fehlende-seite";
import { mietsachenName } from "@/app/texte/mietsachen";
import { OHNE_BETRAG_SATZ, VERMERK_INFO, Vermerkliste, VERMERKE_SATZ, ohneBetrag, vermerktext } from "./vermerke";
import { heuteOrtszeit } from "@/app/tagesgruss";
import { ArtWahl, BestaetigteArt, useArtAendern } from "./artwahl";
import { DateienDesDokuments } from "./dokument-dateien";
import { Dateiname, Umbenennen } from "./dokumentname";
import { anfangsform, anpassungsmaengel, bestaetigungen, briefVon, MieterhoehungenZumVertrag, schreibenName, type Anpassungsform } from "./vertragsanpassungen";
import { mieterliste, personenmaengel, weiterePersonen, WeiterePersonen, type Personform } from "./vertragsmieter";
import { MieterAusgezogen, type Auszugsschritt } from "./mieter-ausgezogen";
import { nenntBeide } from "./einheitshinweis";
import { GarageAngaben, garageneingabe, garagenformAus, type Garagenform } from "./garage-angaben";
import { abmelden, anstellen, useVermieterwarteschlange } from "./vermieter-warteschlange";
import { VORLAEUFIG } from "./mietverhaeltnisse-erfassung";
import { MarkUmrechnen, markvorschlag, vertragInMark, zeigtMarkhinweis, type Markort, type Markvorschlag } from "./mark-umrechnen";
import { AbgleichVermieter } from "./abgleich-vermieter";
import { IconDreieck, IconHaken } from "./icons";
import { Grundsatz, Infohinweis, Klarzeile, Lesezeile } from "./klarzeile";
import { UmlageLautVertrag } from "./umlage-laut-vertrag";
import { EINMALARTEN, Einmalzahlungen } from "./einmalzahlungen";
import { BetragGeaendert, betragsmaengel, ersetzteBetraege, mitzuschickendeAngaben, type Betragsaenderungen } from "./betragsaenderung";
import { unklarePflichtfelderVertrag } from "@/lib/lesezustand";
import { satzZu } from "@/lib/meldungen";
import { gemeinsamerBetrag } from "@/lib/vorauszahlung-gemeinsam";
import { befundeAmGetippten } from "./befunde-am-getippten";
import { einheitWahltext } from "@/app/texte/einheitwahl";

/* Der Vertrag ist der erste Pruefbildschirm; seit dem 2026-09-15 liegt, was
   jedes Dokument braucht, in components/blattpruefer.tsx (Blatt mit Rahmen,
   Werteliste, Befunde, Nachladen). Hier bleibt, was den Mietvertrag ausmacht:
   welche Zeilen, und was beim Uebernehmen entsteht. */
export { SCHWELLE_KLAR, type Lesezustand } from "./blattpruefer";

/* ===========================================================================
   Der Pruefbildschirm nach dem Hochladen eines Mietvertrags.

   Stufe 1 (ADR 0091): je Vertrag, was die Software daraus gelesen hat, und an
   jeder Angabe, wie klar sie auf dem Blatt zu lesen war.

   Stufe 2 (ADR 0094, seit dem 2026-09-12): das Blatt als Bild neben den
   Werten, mit einem Rahmen um die Stelle, aus der jede Angabe kommt - und
   darunter das Uebernehmen: aus dem geprueften Vorschlag werden Haus, Wohnung
   und Mietverhaeltnis, ohne dass der Vermieter einen Wert ein zweites Mal
   abtippt. Entscheidungen des Projektinhabers vom 2026-09-12: Uebernehmen
   direkt auf der Karte je Vertrag; Blatt links, Werte rechts.

   Die Werte kommen fertig vom Server (vertragsvorschlag, ADR 0089): Betraege
   in Cent, Flaechen in Hundertstel, Daten als JJJJ-MM-TT. Die Rahmen kommen in
   Prozent der Seite (ADR 0092): `left: 12%` ist eine Zuweisung, keine
   Rechnung. Hier wird formatiert, eingeordnet und kopiert, nie gerechnet.
   =========================================================================== */

/* Seit ADR 0092 zaehlt fuer "am Blatt nachsehen" die Sicherheit des ganzen
   Blockes, wenn es eine gibt: korrigiert wird je Block, und ein sauber
   gelesener Betrag in einer verlesenen Zeile wird mitgetippt. Ohne Block
   bleibt es bei der Sicherheit des Feldes. Das Minimum, nie der Durchschnitt. */
export function lesezustand(f: Vertragsfeld | undefined): Lesezustand {
  /* Eine Kaution in Mark ist gefunden, nur nicht in Euro (Issue #315). Das
     Feld bleibt leer, bis der Vermieter den umgerechneten Betrag uebernimmt,
     und "am Blatt nachsehen" sagt, was vorher zu tun ist. */
  if (f && (f.wert === null || f.wert === "") && f.aus_dm_pfennig != null) return "schwach";
  /* Zwei Betraege an einer Stelle (ADR 0427, #1239, #1317): gefunden, nur
     nicht entschieden. „prüfen“, nicht „nicht gefunden“ - wie am Server
     (`vertragsfeldZustand` in lib/lesezustand.ts). Gesehen am Nachbau am
     2026-10-29. */
  if (f && (f.wert === null || f.wert === "") && (f.betraege_zur_wahl?.length ?? 0) >= 2) return "schwach";
  /* Alles Weitere ist die allgemeine Regel und steht seit dem 2026-09-24 in
     blattpruefer.tsx: dieselbe Messung kommt am Bestand aus dem Feldabgleich.
     → ADR 0202 */
  return zustandAusMessung(f?.wert, f?.sicherheit ?? null, f?.verankert ?? false, f?.fundstelle ?? null);
}

/* Wie eine Zeile zu aendern ist. Seit ADR 0117 traegt jede gelesene Zeile, die
   uebernommen wird, ihr Feld selbst - vorher gab es eine Liste zum Ansehen und
   darunter ein Formular, in dem nur ein Teil der Werte vorkam. */
type Eingabeart = "text" | "zahl" | "betrag" | "flaeche" | "datum" | "nutzungsart" | "anschrift" | "name" | "janein";

/* Was gelesen wird und in der Uebernahme kein Ziel hat. Der Rumpf von
   `POST /api/belege/[id]/uebernahme` fuehrt weder den Vermieter noch die Zahl
   der Mieter (`Uebernahmeeingabe` in app/anbindung/typen.ts): der Vermieter
   ist das Profil selbst, die Anzahl hat keine Spalte. Beides sind
   Vergleichswerte zum Nachsehen. Ein Feld, dessen Inhalt beim Abschicken
   verfaellt, waere eine Luege - die Zeile zeigt den Wert und sagt es.

   IBAN, E-Mail und Telefon standen bis zum 2026-09-20 auch hier. Seit ADR
   0142 nimmt `Mieter` sie entgegen, und sie haben ein Feld (Issue #163).

   Seit dem 2026-10-02 ohne Marke, ohne "Bestätigen" und ohne Vermerk
   "noch nicht übernommen": zu pruefen gibt es nur, was sich aendern laesst
   (`zelle`). Rueckmeldung des Projektinhabers. */

/* Eine Zeile des Bildschirms. `felder` nennt ein oder mehrere Felder des
   Vorschlags; bei mehreren (Anschrift, Hauptmieter) wird der Wert
   zusammengesetzt und der schwaechste Zustand genommen. */
type Zeile = {
  beschriftung: string;
  /* Erklaerung hinter einem Info-Knopf neben der Beschriftung. */
  info?: string;
  felder: string[];
  form: Form;
  befundfelder?: string[];
  /* Fehlt sie, wird der Wert gelesen und nicht uebernommen. */
  eingabe?: Eingabeart;
  /* Ueber beide Spalten. Ohne Angabe steht die Zeile in einer halben Spalte,
     zwei nebeneinander. Breit sind die langen Werte und die zusammengesetzten
     Zeilen, die schon in sich zwei Felder tragen. */
  breit?: true;
  /* Nichts davon braucht die Nebenkostenabrechnung. Wurde der Wert gelesen,
     steht die Zeile unter "Weitere Angaben"; wurde er nicht gelesen, steht
     sie gar nicht. Ein leeres Feld, das niemand ausfuellen muss, kostet
     trotzdem einen Blick. Rueckmeldung des Projektinhabers vom 2026-09-22. */
  optional?: true;
};

/* Die Reihenfolge ist zugleich der Umbruch: zwei halbe Zeilen fuellen eine
   Doppelzeile, eine breite steht allein. Zwischen zwei breiten Zeilen sollte
   deshalb eine GERADE Zahl halber stehen. Dass keine Luecke bleibt, wenn es
   doch einmal anders kommt, besorgt `reihen` weiter unten: was ohne Partnerin
   dasteht, bekommt die volle Breite.

   Gepaart wird nach Laenge der Beschriftung, nicht nur nach Inhalt: stehen
   eine kurze und eine lange nebeneinander und bricht nur die lange um, sitzen
   die beiden Felder auf verschiedener Hoehe. Deshalb "Kaltmiete je Monat"
   neben "Kaution" und die beiden Vorauszahlungen nebeneinander, statt sie in
   der gelesenen Reihenfolge zu lassen.

   Zwei Zeilen sind gegenueber der Fassung bis zum 2026-09-19 gewandert:
   Wohnflaeche vor Nutzung, Kaution vor die Vorauszahlungen. */
const ZEILEN: Zeile[] = [
  /* Der Hinweis auf einen anderen Vermieter als im Profil haengt an
     `vermieter` (ADR 0223, #468). */
  { beschriftung: "Vermieter", felder: ["vermieter"], form: "text", befundfelder: ["vermieter"], breit: true },
  /* Hinweisfelder seit dem 2026-10-02: der Hinweis zur Postleitzahl
     (`objekt_plz`) stand bis dahin nur in der Sammelliste am Fuss, die es
     nicht mehr gibt. `objekt` (mehrere passende Objekte) steht weiter an der
     Zuordnung. */
  { beschriftung: "Anschrift", felder: ["objekt_strasse", "objekt_hausnummer", "objekt_plz", "objekt_ort"], form: "text", befundfelder: ["objekt_strasse", "objekt_hausnummer", "objekt_plz", "objekt_ort"], eingabe: "anschrift", breit: true },
  /* Ueber die ganze Breite, seit "Etage" daneben weggefallen ist: sonst
     stuende "Zimmer" neben der Lage und "Wohnflaeche" allein ueber beide
     Spalten. Zimmer und Wohnflaeche gehoeren zusammen. */
  /* `einheit_lage` ist das Feld, an dem der Kern die gestrichene Auswahl
     "links – rechts" meldet. Ohne es fiel die Meldung durch und stand nur in
     der Sammelliste am Fuss der Karte (Issue #350). */
  { beschriftung: EINHEIT_BESCHRIFTUNG, felder: ["einheit_bezeichnung"], form: "text", befundfelder: ["einheit_lage", "einheit"], eingabe: "text", breit: true },
  /* Die Wohnungsnummer des Vermieters, getrennt von der Lage (ADR 0340,
     Issue #909). Nur zum Ansehen: die Uebernahme schreibt sie selbst an die
     Einheit, wenn diese noch keine hat. */
  { beschriftung: "Wohnungsnummer", felder: ["wohnungsnummer"], form: "text", optional: true },
  /* "Etage" stand hier bis zum 2026-09-20 als eigene Zeile und sagte dasselbe
     wie die Lage: der Fragebogen laesst das Feld leer, sobald beides in einer
     Angabe steht, und "DG links" traegt das Geschoss schon. Ein Feld mehr zu
     pruefen, das nichts Neues sagt. Entschieden von Lasse in Issue #217; die
     Spalte bleibt und wird weiter gelesen, der gelesene Wert geht bei der
     Uebernahme mit - nur gefragt wird nicht mehr danach. Dabei bleibt es:
     Nico am 2026-10-14 zu #911 (siehe `uebernahmeeingabe`). */
  { beschriftung: "Zimmer", felder: ["zimmer"], form: "zahl", eingabe: "zahl" },
  /* Freiwillig seit dem 2026-09-30: die Wohnflaeche steht in den wenigsten
     Vertraegen - in keinem der vier aus Lasses Durchlauf -, sperrt nichts
     mehr und zaehlte trotzdem als "nicht gefunden" in "x von 15 Angaben".
     Gebraucht wird sie erst fuer die Abrechnung (Issue #472, Punkt 4; #337,
     #355). Gelesen, steht sie unter den weiteren Angaben. */
  { beschriftung: "Wohnfläche", felder: ["wohnflaeche_hundertstel"], form: "flaeche", befundfelder: ["wohnflaeche_m2"], eingabe: "flaeche", optional: true },
  /* Halbe Breite seit dem 2026-10-02, neben "Zimmer". Seit die Wohnflaeche
     freiwillig ist und unten steht, hatte "Zimmer" keinen Partner mehr und
     nahm eine ganze Reihe fuer eine Zahl ein. Rueckmeldung des
     Projektinhabers. Die Nutzung ist eine Auswahl aus zwei Woertern und
     passt in die halbe Spalte. */
  { beschriftung: "Nutzung", felder: ["nutzungsart"], form: "nutzungsart", eingabe: "nutzungsart" },
  { beschriftung: "Mietbeginn", felder: ["beginn"], form: "datum", befundfelder: ["mietbeginn"], eingabe: "datum" },
  { beschriftung: "Mietende", felder: ["ende"], form: "datum", befundfelder: ["mietende"], eingabe: "datum" },
  { beschriftung: "Kaltmiete je Monat", felder: ["kaltmiete_cent"], form: "betrag", befundfelder: ["kaltmiete", "gesamtmiete"], eingabe: "betrag" },
  { beschriftung: "Kaution", felder: ["kaution_cent"], form: "betrag", befundfelder: ["kaution"], eingabe: "betrag" },
  { beschriftung: "Vorauszahlung Betriebskosten", felder: ["vorauszahlung_betriebskosten_cent"], form: "betrag", befundfelder: ["vorauszahlung_betriebskosten"], eingabe: "betrag" },
  { beschriftung: "Vorauszahlung Heizkosten", felder: ["vorauszahlung_heizkosten_cent"], form: "betrag", befundfelder: ["vorauszahlung_heizkosten"], eingabe: "betrag" },
  { beschriftung: "Hauptmieter", felder: ["mieter_vorname", "mieter_nachname"], form: "text", befundfelder: ["mieter"], eingabe: "name", breit: true },
  /* "Personen bei Einzug" stand hier bis zum 2026-10-12, darunter der Satz
     "Der Vertrag nennt N Mieter" und der Knopf "N Personen uebernehmen".
     Seit ADR 0338 fragt die Einrichtung nicht nach der Personenzahl: der
     Server verwirft sie aus dem Vertrag, und die Abrechnung fragt sie fuer
     ihren Zeitraum (Issue #915). Gelesen wird sie weiter, sie steht nur
     nicht mehr hier. */
  /* Die sonstige Miete - Garage, Stellplatz, Kueche - nur zum Ansehen: als
     mitvermietete Sache (ADR 0181) uebernimmt sie der Server noch nicht
     (#484, bewusst nicht gebaut). Gelesen steht sie da, mit den Hinweisen zu
     doppelten Betraegen und zur Summenprobe. */
  { beschriftung: "Sonstige Miete", info: "Ein weiterer monatlicher Teil der Miete neben der Einheit, etwa für eine Garage oder einen Stellplatz. Er steckt in der Gesamtmiete. Übernommen wird er noch nicht.", felder: ["sonstige_miete_cent"], form: "betrag", befundfelder: ["sonstige_miete"], optional: true },
  /* Ob die Wohnung an der Zentralheizung und am zentralen Warmwasser haengt
     (ADR 0487, #1651). Der Server liest nur ein Nein, nie klar (Regel 9):
     es steht deshalb mit „prüfen“ unter den weiteren Angaben, und nur, wenn
     der Vertrag es sagt. Uebernommen wird es nur an eine neue Einheit. */
  { beschriftung: "Zentralheizung", felder: ["an_zentralheizung"], form: "janein", eingabe: "janein", optional: true },
  { beschriftung: "Warmwasser zentral", felder: ["warmwasser_zentral"], form: "janein", eingabe: "janein", optional: true },
  { beschriftung: "IBAN des Mieters", felder: ["mieter_iban"], form: "text", befundfelder: ["mieter_iban"], eingabe: "text", breit: true , optional: true },
  { beschriftung: "E-Mail des Mieters", felder: ["mieter_email"], form: "text", eingabe: "text" , optional: true },
  { beschriftung: "Telefon des Mieters", felder: ["mieter_telefon"], form: "text", eingabe: "text" , optional: true },
];

/* Der Schluessel des Rahmens zu einem Feld des Vorschlags, oder null (#935).
   Ein Rahmen heisst wie das erste Feld seiner Zeile (`zeilen` unten): die
   Anschrift `objekt_strasse`, der Hauptmieter `mieter_vorname`. Dazu, was
   Rueckfragen und Pflichtangaben sonst nennen: `objekt` ist die Anschrift,
   `einheit` die Lage, `mieter.2.nachname` die zweite Person (`mieter.2`,
   wie in den Rahmen der weiteren Personen). Was keine Stelle hat
   (`ist_weg`, `mietanpassungen`, `dieselbe_datei`), bleibt null. */
export function stelleImVertrag(feld: string): string | null {
  const person = /^mieter\.(\d+)\.(vorname|nachname)$/.exec(feld);
  if (person) return Number(person[1]) > 1 ? `mieter.${person[1]}` : "mieter_vorname";
  if (feld === "objekt") return "objekt_strasse";
  if (feld === "einheit") return "einheit_bezeichnung";
  return ZEILEN.find((z) => z.felder.includes(feld))?.felder[0] ?? null;
}

/* Ob eine E-Mail-Adresse so stehen kann: ein „@“, davor und danach etwas,
   hinten ein Punkt, nirgends Leerraum. Mehr prueft hier nichts; ob es die
   Adresse gibt, weiss nur der Versand. Exportiert fuer den Test. */
export function emailLesbar(roh: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(roh.trim());
}
/* Seit dem 2026-10-28 am Feld und ohne Sperre (Nico: „Ich will doch nicht
   so einen Kasten für die Mail haben, die Mail ist nicht so wichtig“). Eine
   solche Adresse wird nicht uebernommen (uebernahmeeingabe), und der Satz
   sagt das. Bis dahin stand sie im Kasten der Pflichtangaben. */
export const EMAIL_NICHT_LESBAR = "So wird die Adresse nicht übernommen, sie enthält ein Leerzeichen oder kein @. Korrigieren Sie sie, sonst bleibt das Feld leer.";

/* Der Satz an einem gelesenen Feld ohne Stelle im Dokument (ADR 0434). */
export const POSITION_FEHLT = "Position nicht erkannt";

/* Der Schluessel des Rahmens um die Gesamtmiete (ADR 0455, #1525). Keine
   Zeile traegt ihn; nur der Satz unter der Kaltmiete fuehrt hin. */
const GESAMTMIETE = "pruefwert.gesamtmiete";

/* Wert, Zustand, Begruendung und Fundstelle einer Zeile aus den Feldern des
   Vorschlags. Bei zusammengesetzten Zeilen teilen die Felder dieselbe
   Fundstelle (die Anschrift ist ein Block); genommen wird die erste. */
function zeileAus(z: Zeile, felder: Record<string, Vertragsfeld>) {
  const einzeln = z.felder.map((n) => felder[n]);
  const vorhanden = einzeln.filter((f): f is Vertragsfeld => !!f && f.wert !== null && f.wert !== "");
  /* Die Anschrift: "Musterstrasse 12a, 76133 Karlsruhe". Der Hauptmieter:
     "Maria Schulz". Sonst der eine Wert. */
  const wert =
    vorhanden.length === 0 ? null
    : z.felder[0] === "objekt_strasse"
      ? [`${felder.objekt_strasse?.wert ?? ""} ${felder.objekt_hausnummer?.wert ?? ""}`.trim(), `${felder.objekt_plz?.wert ?? ""} ${felder.objekt_ort?.wert ?? ""}`.trim()].filter(Boolean).join(", ")
      : vorhanden.map((f) => formatiert(z.form, f.wert as string | number)).join(" ");
  const zustaende = (vorhanden.length ? vorhanden : einzeln).map(lesezustand);
  const zustand = zustaende.reduce((a, b) => (RANG[b] < RANG[a] ? b : a), "klar" as Lesezustand);
  const sicherheit = Math.min(...vorhanden.map((f) => Math.min(f.sicherheit ?? 1, f.fundstelle?.sicherheit ?? 1)));
  const fehlt = einzeln.find((f) => f?.fehlt)?.fehlt ?? null;
  const fundstelle = vorhanden.find((f) => f.fundstelle)?.fundstelle ?? null;
  return { wert, zustand, sicherheit: Number.isFinite(sicherheit) ? sicherheit : null, fehlt, fundstelle };
}

/* Der Satz unter einer Zeile, deren Wert aus einer Antwort der Kurzabfrage
   kommt (ADR 0351, Issue #912): was gelesen war, damit die Antwort nicht wie
   ein Lesefehler aussieht. Belegt hat das Feld der Server
   (`felderNachAntworten`); hier wird nur gezeigt, was er mitschickt
   (`aus_antwort`). Bis zum 2026-10-23 stand an der Lage dazu die Etage;
   die geht seit #911 nicht mehr mit (ADR 0390). Null: kein Feld der Zeile kommt aus einer Antwort. Saetze Platzhalter
   (ADR 0334). Exportiert fuer den Test. */
export function antwortvermerk(z: Pick<Zeile, "felder" | "form">, felder: Record<string, Vertragsfeld>): string | null {
  const text = (g: string | number | null | undefined) => (g === null || g === undefined || g === "" ? null : formatiert(z.form, g));
  const ausAntwort = z.felder.map((n) => felder[n]).filter((f): f is Vertragsfeld => !!f?.aus_antwort);
  const gelesen = ausAntwort.map((f) => text(f.aus_antwort?.gelesen)).filter((t): t is string => t !== null).join(" ");
  const saetze: string[] = [];
  if (ausAntwort.length > 0) saetze.push(gelesen ? `Aus Ihrer Antwort, gelesen war „${gelesen}“.` : "Aus Ihrer Antwort.");
  return saetze.length > 0 ? saetze.join(" ") : null;
}

/* Was der Kopf der Karte sagt, bevor es um einzelne Felder geht. Der Fall
   "uebernommen" steht nicht mehr hier: die Karte faltet sich dann zu einer
   Zusammenfassung (siehe Vertragspruefung, ADR 0117 Folgen). */
/* Der Satz des Servers kann ein technischer sein ("fetch failed", #782);
   der Vermieter liest stattdessen, was er tun kann (ADR 0307). */
const LESEFEHLER_SATZ = "Beim Lesen ist etwas schiefgegangen. Lesen Sie es noch einmal oder laden Sie die Datei neu hoch; hilft das nicht, entfernen Sie sie oben und tragen die Angaben selbst ein.";

function Einordnung({ beleg, fehler, onArtGeaendert }: { beleg: Beleg; fehler: string | null; onArtGeaendert: () => void | Promise<void> }) {
  /* Der Server liest noch oder wartet auf den naechsten Versuch (Issue
     #944, Punkt 4). Bis zum 2026-10-12 stand hier „Gelesen wird, sobald Sie
     den Schritt ‚Mietverträge‘ abgeschickt haben“; auf der Pruefseite ist
     der Schritt aber schon abgeschickt, und das war falsch. PLATZHALTER:
     Wortlaut offen, Meldungsdurchsicht. */
  if (beleg.status === "abgelegt") {
    return (
      <Hinweis art="neutral" titel="Wird gelesen" className="mt-a3">
        {beleg.naechster_versuch
          ? `Der erste Versuch hat nicht geklappt. Der nächste folgt um ${uhrzeit(beleg.naechster_versuch)} Uhr.`
          : "Sobald das Lesen fertig ist, steht hier, was im Dokument steht."}
      </Hinweis>
    );
  }
  /* „Dokument“ und nicht „Mietvertrag“ (#922, Befund A-B1): ungelesen ist
     die Art nicht sicher, hochgeladen unter „Mietverträge“ wird auch ein
     Schreiben. Bis zum 2026-10-13 stand hier „Der Mietvertrag konnte nicht
     gelesen werden“, auch bei einer Mieterhöhung. */
  if (beleg.lesefehler) {
    return (
      <Hinweis art="fehler" titel="Das Dokument konnte nicht gelesen werden" className="mt-a3">
        {lesefehlerText(beleg.lesefehler, LESEFEHLER_SATZ)}
        <NochEinmalLesen belegId={beleg.id} onGelesen={onArtGeaendert} />
      </Hinweis>
    );
  }
  if (beleg.dokumentart === "unlesbar") {
    return (
      <Hinweis art="pruefen" titel="Nicht lesbar" className="mt-a3">
        Aus dieser Aufnahme war nichts zu lesen. Bitte fotografieren Sie die
        Seite noch einmal, möglichst gerade von oben und bei besserem Licht.
        Legen Sie die Datei danach erneut ab.
      </Hinweis>
    );
  }
  if (geltendeArt(beleg) === "mietanpassung") {
    return (
      /* Hier ist nichts zu tun: zur Kenntnis (ADR 0307, Stufe 3). */
      <Hinweis art="neutral" titel="Gelesen als Mietanpassung" className="mt-a3">
        {/* Seit ADR 0226 steht ein Schreiben, das zu einem Vertrag passt, bei
            diesem Vertrag und wird mit ihm bestaetigt. Der Weg ueber
            "Belege" gilt nur noch fuer eines ohne passenden Vertrag. */}
        {/* Zwei Saetze statt drei, und „Dokumente“ statt „Belege“ (#922,
            Notiz 17; ADR 0307 und 0334; Wortlaut Nico am 2026-10-12). */}
        Es ändert Miete oder Vorauszahlung ab einem Stichtag. Passt es zu einem
        Vertrag, wird es mit ihm übernommen, sonst finden Sie es später unter
        „Dokumente“.
      </Hinweis>
    );
  }
  const art = geltendeArt(beleg);
  if (art && art !== "mietvertrag" && art !== "sonstiges") {
    /* Der Widerspruch: hochgeladen unter Mietvertraege, gelesen als etwas
       anderes. Seit ADR 0234 entscheidet der Vermieter hier: doch ein
       Mietvertrag, oder ein anderes Dokument mit seiner Art (Issue #431).
       Bis zum 2026-10-01 stand hier nur der Satz, ohne Knopf. */
    return (
      <Hinweis art="pruefen" titel="Ist das wirklich ein Mietvertrag?" className="mt-a3">
        Hochgeladen unter „{UPLOADART_TEXT.mietvertrag}“, {beleg.bestaetigte_art ? "von Ihnen bestätigt als" : "gelesen als"}{" "}
        {DOKUMENTART_TEXT[art]}. Entweder liegt die Datei im falschen Schritt, oder die Einordnung
        stimmt nicht.
        <ArtWahl beleg={beleg} erwartet="mietvertrag" onGeaendert={onArtGeaendert} />
      </Hinweis>
    );
  }
  /* Gelesen, aber weder als Mietvertrag noch als etwas anderes erkannt.
     Bis zum 2026-09-24 stand die Karte dann leer da, nur mit „Diese Datei
     entfernen" - man sah nicht, warum sie ueberhaupt da ist. */
  /* Vom Vermieter „nur abgelegt“ (ADR 0480, Punkt 5): nichts zu tun. Das
     Zuruecknehmen steht darunter (`BestaetigteArt`). */
  if (art === "sonstiges" && beleg.bestaetigte_art === "sonstiges") {
    return <p className="mt-a3 text-klein text-text/70">Abgelegt zum Nachsehen. Aus diesem Dokument wird nichts übernommen.</p>;
  }
  if (art === "sonstiges" || art === null) {
    return (
      <Hinweis art="pruefen" titel="Kein Mietvertrag erkannt" className="mt-a3">
        In dieser Datei war kein Mietvertrag zu finden. Sehen Sie im Dokument
        nach; gehört es nicht hierher, entfernen Sie es oben.
        <ArtWahl beleg={beleg} erwartet="mietvertrag" onGeaendert={onArtGeaendert} />
      </Hinweis>
    );
  }
  if (fehler) {
    return (
      <Hinweis art="fehler" titel="Vorschlag nicht abrufbar" className="mt-a3">
        {fehler}
        {/* Ein Weg weiter (Issue #944, Punkt 3): bis zum 2026-10-12 stand
            hier nur der Satz. Holt Liste und Vorschlag neu. */}
        <div className="mt-a2">
          <Textknopf className="text-klein" onClick={() => void onArtGeaendert()}>Neu laden</Textknopf>
        </div>
      </Hinweis>
    );
  }
  return null;
}

/* ---------------------------------------------------------------------------
   Pruefen und Uebernehmen - ein Bildschirm (ADR 0117).

   Bis zum 2026-09-18 standen hier zwei Listen uebereinander: oben die
   gelesenen Werte zum Ansehen, unten ein Formular, in dem nur die Anschrift,
   die Bezeichnung der Wohnung und die Wohnflaeche ein Feld hatten. Mietbeginn,
   Kaltmiete, Kaution, beide Vorauszahlungen, Hauptmieter, Etage, Zimmer,
   Nutzungsart und die Personenzahl gingen unveraendert aus dem Gelesenen in die
   Uebernahme - sichtbar, aber unerreichbar. Wer sah, dass der Mietbeginn falsch
   gelesen war, konnte ihn nicht berichtigen.

   Jetzt traegt jede gelesene Zeile ihr Feld selbst, und was sie ueber das Lesen
   sagt (Marke, Wortsicherheit, Seite, Befunde) steht darunter wie zuvor. Was
   der Vertrag nicht nennt - Haus, Heizungsart, Wirtschaftsjahr,
   Verbrauchsanteil, die Wahl der Wohnung -, steht als eigener
   Abschnitt darunter: das sind keine gelesenen Werte, sie haben weder
   Fundstelle noch Lesezustand.

   Die Oberflaeche kopiert. Sie rechnet nichts: Cent werden zu Euro,
   Hundertstel zu Metern und "70" zu 0,7, das sind Schreibweisen und keine
   Rechnung (ADR 0045).
   --------------------------------------------------------------------------- */
const NUTZUNGSARTEN = [{ wert: "wohnen", text: "Wohnen" }, { wert: "gewerbe", text: "Gewerbe" }, { wert: "garage", text: "Garage" }];
/* Der Satz im Kasten, solange keine Nutzung gewaehlt ist (#937).
   PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */
export const NUTZUNG_FEHLT = "Wählen Sie, wie die Einheit genutzt wird.";

/* Ist die Nutzung Pflicht und leer, ist an der Zeile etwas zu tun - auch
   wenn das Gelesene klar war (#937). Das betrifft auch ein klar gelesenes
   „sonstiges“ (ADR 0354, entschieden am 2026-10-14). Eine Stelle fuer Rahmen,
   Marke und Zuklappen. */
export function nutzungOffen(e: { eingabe: Eingabeart | undefined; pflicht: boolean; wert: string }): boolean {
  return e.eingabe === "nutzungsart" && e.pflicht && e.wert.trim() === "";
}

/* Die Felder einer Lesung, die nur eine Pille tragen (`pilleAn`, #1375). */
const ANSCHRIFT = ["objekt_strasse", "objekt_hausnummer", "objekt_plz", "objekt_ort"] as const;
const NAME = ["mieter_vorname", "mieter_nachname"] as const;

/* Der Rahmen eines Feldes auf dem Pruefbildschirm, aus dem, was die Karte
   ueber die Zeile weiss. Rein, damit er sich ohne Bildschirm pruefen laesst
   (#937, Runde 3: ein klar gelesenes „sonstiges“ stand gruen da, obwohl das
   Feld leer war). */
export function zeilenton(e: {
  geaendert: boolean; leer: boolean; mussBestaetigt: boolean; befunde: number;
  serverOffen: boolean; offenePflicht: boolean; nurUnsicher: boolean; zustand: Lesezustand;
  pflicht?: boolean;
}): "erfolg" | "pruefen" | undefined {
  if (e.geaendert) return undefined;
  /* Pflicht, nicht gefunden und leer: Rahmen mit der Pille „nicht gefunden“,
     wie in der Rechnungsmaske (#1375). Bis dahin ohne Farbe, und die Marke
     darunter sagte es. */
  if (e.pflicht && e.leer && e.zustand === "nicht_gefunden") return "pruefen";
  if (e.mussBestaetigt && !e.leer) return "pruefen";
  /* Ein Hinweis an der Angabe geht der Lesesicherheit vor. Seit dem
     2026-10-02: eine scharf gelesene Kaltmiete stand gruen umrandet da,
     darunter die rote Marke (damals "bitte kurz prüfen", seit dem
     2026-10-15 "prüfen" in Rot), weil sie mit Nebenkosten und Abloese
     nicht die Gesamtmiete des Vertrags ergab. Gut lesbar heisst nicht
     stimmig. Rueckmeldung des Projektinhabers. Rot kennt das Feld nicht;
     die rote Marke darunter bleibt. */
  if (e.befunde > 0) return "pruefen";
  if (e.serverOffen) return "pruefen";
  /* Pflicht und leer: nie gruen, gleich wie sicher gelesen (#937). Nicht
     gefunden aber ohne Farbe wie jedes leere Pflichtfeld: die Marke sagt
     dann „nicht gefunden“, und gelb steht nie ohne „prüfen“ (ADR 0251,
     Regel 4). */
  if (e.offenePflicht && e.zustand !== "nicht_gefunden") return "pruefen";
  /* Nur unsicher gelesen: kein gelber Rahmen; das Feld zeigt einen
     gueltigen Wert gruen (feld.tsx, `rahmenton`), die graue Marke darunter
     sagt den Rest. So gewaehlt am 2026-10-07. */
  if (e.nurUnsicher) return undefined;
  if (e.zustand === "klar") return "erfolg";
  if (e.zustand === "schwach" || e.zustand === "ohne_aussage") return "pruefen";
  return undefined;
}

/* Die Nutzung einer vorhandenen Einheit, wie sie in der fertigen Zeile
   steht (#937). „gemischt“ bietet die Auswahl nicht an, es steht trotzdem
   da, was gilt. */
export function nutzungDerEinheit(n: string | null | undefined): string | null {
  if (!n) return null;
  return NUTZUNGSARTEN.find((x) => x.wert === n)?.text ?? (n === "gemischt" ? "Gemischt" : null);
}

/* Die Lesemarke: wo etwas offen ist, mindestens „prüfen“, auch wenn klar
   gelesen - gelb steht nie ohne Marke (ADR 0251, Regel 4). */
export function markenzustand(zustand: Lesezustand, offen: boolean): Lesezustand {
  return offen && zustand === "klar" ? "schwach" : zustand;
}
/* Der Eintrag „Neues Objekt“ in der Objektliste (Issue #936, Punkt 6). Keine
   Kennung kann so heissen. */
const NEUES_OBJEKT = "__neues_objekt__";

/* Ja oder Nein fuer Zentralheizung und Warmwasser (ADR 0487, #1651). */
const JA_NEIN = [{ wert: "nein", text: "Nein" }, { wert: "ja", text: "Ja" }];
function janein(w: string): boolean | null {
  return w === "ja" ? true : w === "nein" ? false : null;
}

/* Der gelesene Wert in der Schreibweise des Bildschirms. Der Server schickt
   Cent, Hundertstel und JJJJ-MM-TT; im Feld steht, was ein Mensch tippt. */
function bildschirmwert(art: Eingabeart, f: Vertragsfeld | undefined): string {
  const roh = f?.wert;
  /* Seit ADR 0346 auch die Garage (#981); bis zum 2026-10-13 wurde sie hier
     zu „wohnen“. */
  /* Leer oder anders gelesen bleibt leer und wird gewaehlt (#937, Nico am
     2026-10-13, wie das Abrechnungsprinzip nach ADR 0348). Bis dahin wurde
     daraus still „wohnen“.
     ADR 0354, entschieden am 2026-10-14: ein gelesenes „sonstiges“ bleibt
     leer und ist Pflicht, wie ein nicht gelesenes. */
  if (art === "nutzungsart") return typeof roh === "string" && NUTZUNGSARTEN.some((n) => n.wert === roh) ? roh : "";
  if (roh === null || roh === undefined || roh === "") return "";
  switch (art) {
    case "betrag":
    case "flaeche":
      return (Number(roh) / 100).toFixed(2).replace(".", ",");
    default:
      return String(roh);
  }
}

/* Euro mit Komma zurueck in Cent: seit dem 2026-10-16 der genaue Leser aus
   app/anbindung/format.ts (#1178, Punkt 6). Bis dahin stand hier ein eigener
   mit Gleitkomma, und ein getipptes „612,345“ wurde still zu 612,35 gerundet.
   Jetzt ist es nicht lesbar, und die Uebernahme sagt es (`unlesbar` unten). */

/* Der Anfangsstand aller Felder: einmal aus dem Vorschlag, danach gehoert er
   dem Bildschirm. Was abgeschickt wird, ist damit das, was dasteht - und nicht
   mehr das, was gelesen wurde (ADR 0117). */
function anfangswerte(felder: Record<string, Vertragsfeld>): Record<string, string> {
  const werte: Record<string, string> = {};
  for (const z of ZEILEN) {
    if (!z.eingabe) continue;
    for (const name of z.felder) werte[name] = bildschirmwert(z.eingabe, felder[name]);
  }
  return werte;
}

/* Eine Zeile, wie der Bildschirm sie kennt: was sie beschriftet (aus ZEILEN)
   und was der Vorschlag dazu hergibt. */
type Gelesen = ReturnType<typeof zeileAus> & { z: Zeile; schluessel: string };

/* Die Reihen: was nebeneinander steht, und was allein.

   Eine breite Zeile (`breit` in ZEILEN) steht fuer sich, zwei halbe stehen
   nebeneinander. Gebildet wird das hier, in Leserichtung, und nicht vom
   Raster - und das ist der Unterschied zur Fassung vom 2026-09-19.

   Damals lagen die neunzehn Zeilen flach in einem zweispaltigen Raster, und
   welche zwei zusammenkamen, ergab sich aus dem Zaehlen. Dazu bekam jede
   nicht gefundene Zeile die volle Breite, damit der Satz darunter
   ("Benoetigt fuer: ...") nicht dreimal umbricht. Beides zusammen ging nicht
   auf: ein unbefristeter Vertrag nennt kein Mietende, die Zeile wurde also
   breit, riss den Mietbeginn mit - und die beiden standen untereinander statt
   nebeneinander. Fuer den Vermieter sah es aus, als stimme die Liste nicht.
   Rueckmeldung des Projektinhabers vom 2026-09-20.

   Jetzt entscheidet allein ZEILEN, was ein Paar ist. Mietbeginn und Mietende,
   Kaltmiete und Kaution, die beiden Vorauszahlungen bleiben zusammen, gleich
   was der Vertrag hergibt. Der Preis dafuer ist, dass ein langer Satz in der
   halben Spalte wieder umbrechen kann; die Zellen einer Reihe sind aber gleich
   hoch, also steht nichts schief, und die Trennlinien liegen auf einer Linie.

   Eine halbe Zeile ohne Partnerin - sollte ZEILEN je eine ungerade Zahl
   fuehren - laeuft ueber beide Spalten. Eine halbe Zelle mit leerer Haelfte
   daneben hiesse eine Trennlinie, die auf halbem Weg aufhoert. */
/* Ein Eintrag der Hauptliste: eine Zeile aus ZEILEN oder eine mitvermietete
   Sache mit ihrer Stelle in `sachen` (#1650). */
type Listeneintrag<G> =
  | { art: "zeile"; schluessel: string; fundstelle: G extends { fundstelle: infer F } ? F : never; g: G }
  | { art: "sache"; schluessel: string; fundstelle: Fundstelle | null; x: Sachenform; i: number };

export function listeWieImVertrag<G extends { schluessel: string; fundstelle: { seite: number; kasten: { oben: number } } | null }>(
  zeilen: readonly G[],
  sachen: readonly Sachenform[],
): Listeneintrag<G>[] {
  const mitStelle: Listeneintrag<G>[] = [
    ...zeilen.map((g) => ({ art: "zeile" as const, schluessel: g.schluessel, fundstelle: g.fundstelle as never, g })),
    ...sachen.flatMap((x, i) => (x.fundstelle ? [{ art: "sache" as const, schluessel: `sache:${x.schluessel ?? i}`, fundstelle: x.fundstelle, x, i }] : [])),
  ];
  const sortiert = wieImVertrag(mitStelle as (Listeneintrag<G> & { fundstelle: { seite: number; kasten: { oben: number } } | null })[]);
  const ohne = sachen.flatMap((x, i) => (x.fundstelle ? [] : [{ art: "sache" as const, schluessel: `sache:${x.schluessel ?? i}`, fundstelle: null, x, i }]));
  if (ohne.length === 0) return sortiert;
  const nachKaltmiete = sortiert.findIndex((e) => e.schluessel === "kaltmiete_cent");
  return nachKaltmiete < 0 ? [...sortiert, ...ohne] : [...sortiert.slice(0, nachKaltmiete + 1), ...ohne, ...sortiert.slice(nachKaltmiete + 1)];
}

/* Aufeinanderfolgende Zeilen bilden ihre Reihen wie bisher (`reihen`), eine
   Sache steht als eigene Reihe dazwischen. */
function bloeckeDerListe<G extends Gelesen>(liste: readonly Listeneintrag<G>[], paare: ReadonlySet<string>):
  ({ art: "reihe"; reihe: G[] } | { art: "sache"; x: Sachenform; i: number })[] {
  const aus: ({ art: "reihe"; reihe: G[] } | { art: "sache"; x: Sachenform; i: number })[] = [];
  let puffer: G[] = [];
  const leeren = () => { for (const r of reihen(puffer, paare)) aus.push({ art: "reihe", reihe: r as G[] }); puffer = []; };
  for (const e of liste) {
    if (e.art === "zeile") puffer.push(e.g);
    else { leeren(); aus.push({ art: "sache", x: e.x, i: e.i }); }
  }
  leeren();
  return aus;
}

/* „A“, „A und B“, „A, B und C“; leere Namen fallen weg. */
export function personenText(namen: readonly string[]): string {
  const da = namen.filter(Boolean);
  return da.length <= 1 ? da.join("") : `${da.slice(0, -1).join(", ")} und ${da[da.length - 1]}`;
}

/* Die Zeilen in der Reihenfolge des Vertrags (#1650, Notiz 10; Entwurf mit
   Nico am 2026-11-11): Anschrift und Lage immer oben, die uebrigen nach
   ihrer Stelle auf dem Blatt, erst Seite, dann von oben nach unten. Was
   keine Stelle hat, behaelt seinen Platz aus ZEILEN und steht am Ende.
   Die Stelle kommt aus dem Vorschlag und aendert sich beim Tippen nicht,
   die Reihenfolge springt also nicht. Sortiert wird stabil; verglichen wird
   nur, nichts gerechnet. */
const IMMER_OBEN = ["objekt_strasse", "einheit_bezeichnung"];
export function wieImVertrag<T extends { schluessel: string; fundstelle: { seite: number; kasten: { oben: number } } | null }>(zeilen: readonly T[]): T[] {
  const oben = IMMER_OBEN.flatMap((k) => zeilen.filter((g) => g.schluessel === k));
  const rest = zeilen.filter((g) => !IMMER_OBEN.includes(g.schluessel));
  const mitStelle = rest.filter((g) => g.fundstelle).sort((a, b) => {
    const fa = a.fundstelle!, fb = b.fundstelle!;
    if (fa.seite !== fb.seite) return fa.seite < fb.seite ? -1 : 1;
    if (fa.kasten.oben !== fb.kasten.oben) return fa.kasten.oben < fb.kasten.oben ? -1 : 1;
    return 0;
  });
  return [...oben, ...mitStelle, ...rest.filter((g) => !g.fundstelle)];
}

function reihen(zeilen: Gelesen[], paare?: ReadonlySet<string>): Gelesen[][] {
  const aus: Gelesen[][] = [];
  for (const g of zeilen) {
    const letzte = aus[aus.length - 1];
    if (!g.z.breit && letzte && letzte.length === 1 && !letzte[0].z.breit
      && (!paare || paare.has(`${letzte[0].schluessel}|${g.schluessel}`))) letzte.push(g);
    else aus.push([g]);
  }
  return aus;
}

/* Seit der Reihenfolge des Vertrags (#1650) stehen nur noch die Paare aus
   ZEILEN nebeneinander, wenn sie auch auf dem Blatt aufeinander folgen:
   Mietbeginn und Mietende, nicht Zimmer und Mietbeginn. Eine halbe Zeile
   ohne ihre Partnerin laeuft ueber beide Spalten. */
function paareAus(zeilen: Gelesen[]): Set<string> {
  return new Set(reihen(zeilen).filter((r) => r.length === 2).map((r) => `${r[0].schluessel}|${r[1].schluessel}`));
}



/* Welche Wohnung gewaehlt ist und was mit ihren Mietverhaeltnissen geschieht
   (ADR 0213, Punkt 5). Ohne React, damit es sich direkt pruefen laesst.

   - Die Wohnung ist vorgewaehlt, wenn der Server sie im gewaehlten Haus
     wiedererkannt hat. Was der Vermieter selbst waehlt, gilt davor.
   - Was mit den Mietverhaeltnissen geschieht, kommt aus dem Vorschlag nur,
     solange Wohnung, Beginn und Ende die sind, fuer die er gerechnet wurde.
     Sonst entscheidet der Server bei der Uebernahme, und seine Rueckfrage
     gilt nur fuer die Auswahl, auf die sie kam. Die Oberflaeche rechnet die
     Enden nicht nach (Regel 3). */
export function wohnungsfrage(e: {
  hausWahl: "vorhanden" | "neu";
  objektId: string;
  vorgeschlagen: string | null;
  einheitVorschlag: Einheitsvorschlag | null;
  wohnungWahlGesetzt: "neu" | "vorhanden" | null;
  einheitIdGesetzt: string | null;
  beginn: string;
  ende: string;
  beginnGelesen: string;
  endeGelesen: string;
  serverZusammenlegung: { art: "bestaetigen" | "frueher"; satz: string; fuer: string } | null;
  /* Was der Server zur gelesenen Lage im Haus gefunden hat (ADR 0294,
     #740). Gilt nur fuer das vorgeschlagene Haus. */
  erkennung?: Wohnungserkennung | null;
}) {
  const imVorgeschlagenenHaus = e.einheitVorschlag !== null && e.objektId === e.vorgeschlagen;
  /* Ohne sicheren Vorschlag entscheidet die Erkennung, was vorgewaehlt ist:
     vermutet oder mehrere heisst "vorhanden" ohne Einheit (der Vermieter
     waehlt, die Vermutung steht mit einem Klick daneben); nicht sicher ohne
     Kandidat heisst "Neu anlegen" (Lasse, 2026-10-07). Bis dahin stand
     ohne Vorschlag immer "Neu anlegen" da. */
  const erkennung = e.erkennung && e.objektId === e.vorgeschlagen ? e.erkennung : null;
  const ohneSicherheit = erkennung !== null && !imVorgeschlagenenHaus
    && (erkennung.antwort === "mehrere" || (erkennung.antwort === "nicht_sicher" && erkennung.kandidat !== null));
  const wohnungWahl: "neu" | "vorhanden" =
    e.wohnungWahlGesetzt ?? (e.hausWahl === "vorhanden" && (imVorgeschlagenenHaus || ohneSicherheit) ? "vorhanden" : "neu");
  const einheitId = e.einheitIdGesetzt ?? (imVorgeschlagenenHaus && e.einheitVorschlag ? e.einheitVorschlag.einheit_id : "");
  const vorgeschlageneWohnung = e.hausWahl === "vorhanden" && wohnungWahl === "vorhanden"
    && imVorgeschlagenenHaus && einheitId === e.einheitVorschlag?.einheit_id;
  const wieGelesen = e.beginn === e.beginnGelesen && e.ende === e.endeGelesen;
  const zusammenlegung: Zusammenlegung | null = vorgeschlageneWohnung && wieGelesen ? e.einheitVorschlag?.zusammenlegung ?? null : null;
  const auswahlSchluessel = `${e.hausWahl}|${e.objektId}|${wohnungWahl}|${einheitId}|${e.beginn}|${e.ende}`;
  const vomServer = e.serverZusammenlegung?.fuer === auswahlSchluessel ? e.serverZusammenlegung : null;
  return {
    wohnungWahl,
    einheitId,
    vorgeschlageneWohnung,
    zusammenlegung,
    auswahlSchluessel,
    vomServer,
    brauchtBestaetigung: (zusammenlegung?.art === "anhaengen" && zusammenlegung.aendert) || vomServer?.art === "bestaetigen",
    alsFrueher: zusammenlegung?.art === "frueherer_vertrag" || vomServer?.art === "frueher",
    ueberschneidung: zusammenlegung?.art === "ueberschneidung",
  };
}

/* Was die Uebernahme aus dem Formular braucht, ohne React (ADR 0203). Der
   Pruefbildschirm fuellt es aus seinem Zustand; die Uebernahme ohne ihn aus
   dem Vorschlag, mit denselben Anfangswerten (`vertragOhneBlick`). So gibt
   es die Nutzlast nur einmal. */
export type Formularstand = {
  felder: Record<string, Vertragsfeld>;
  werte: Record<string, string>;
  gemeinsam: boolean;
  unbefristet: boolean;
  auszug: string | null;
  /* Ausgezogen, Tag unbekannt (ADR 0336, Issue #913). Freiwillig. */
  auszugUnbekannt?: boolean;
  /* Nur bei einem Vertrag ueber eine Garage (ADR 0346, #981): die Angaben
     dazu. Fehlt es, gilt am Server der Vorschlag. */
  garage?: Garageneingabe;
  hausWahl: "vorhanden" | "neu";
  objektId: string;
  wohnungWahl: "vorhanden" | "neu";
  einheitId: string;
  /* Nur noch aus einer frueheren Antwort „ja“ auf `rueckfrage_weg`; die
     Frage stellt der Server seit ADR 0337 nicht mehr. Sonst bleibt das Haus
     „noch offen“ (Issue #914). */
  istWeg?: boolean;
  anschriftBestaetigt: boolean;
  /* Schon mit der Frage verknuepft, ob es eine Bestaetigung braucht. */
  zusammenlegungBestaetigt: boolean;
  /* Null: keine Mieterhoehungen am Vertrag, dann faellt das Feld weg. */
  mietanpassungen: Anpassungsbestaetigung[] | null;
  weitere: Personform[];
  angesehen: boolean;
  /* Die mitvermieteten Sachen (Issue #96), wie sie im Formular stehen. Null:
     der Vorschlag kennt die Liste nicht, dann geht keine hinaus und der
     Server behaelt seinen Notbehelf. */
  sachen?: Sachenform[] | null;
};

/* Eine mitvermietete Sache im Formular: der Betrag als Text, bis er gelesen
   wird. Art und Lage kommen vom Blatt und werden hier nicht geaendert.

   `schluessel` und `fundstelle` (#935, Notiz 4): die Stelle, an der der
   Server die Sache gefunden hat - bei einer Sache mit Betrag die
   Betragszeile ("Nettomiete Garage 60,00"), nicht das Kreuz davor. Bis zum
   2026-10-10 fiel sie hier weg, und die Zeile unter "Mitvermietet" leuchtete
   nichts auf dem Blatt. Der Schluessel haengt an der Stelle der Sache im
   Vertrag (`schluesselDerSachen`), nicht an ihrem Platz in der Liste: er
   wandert weder beim Entfernen einer anderen Sache mit noch, wenn der
   Server nach einer Antwort eine Sache in die Liste zurueckholt. */
export type Sachenform = {
  art_code: string; bezeichnung: string | null; betrag: string; schluessel?: string; fundstelle?: Fundstelle | null;
  /* Die Nummer vom Blatt (#927, #1150): nur durchgereicht. */
  nummer?: string | null;
  /* In Mark: die Umrechnung des Servers als Vorschlag (ADR 0343, #907). */
  mark?: Markvorschlag | null;
};

/* Hinweise, die keine eigene Zeile haben: Zeichen und Name, der Satz hinter
   dem Info-Knopf, wie an jeder Zeile. "dokument": etwa ein zweites Schreiben
   in derselben Datei (`vertrag_zweites_schreiben`, Issue #472). "seiten":
   laut den Seitenzahlen fehlt eine Seite, ein Hinweis ohne Sperre (ADR 0278,
   Issue #652). `mietsache.N` steht seit dem 2026-10-27 im Abschnitt
   „Mitvermietet“. */
function Zeilenhinweise({ befunde, nachreichen = null, className = "" }: {
  befunde: readonly Vertragsvorschlag["befunde"][number][];
  /* Am Hinweis „Seiten“ der Knopf, der die fehlende Seite gleich hier
     nachreicht (ADR 0446, Festlegung 2, #1464). */
  nachreichen?: React.ReactNode;
  className?: string;
}) {
  if (befunde.length === 0) return null;
  return (
    <ul className={`flex flex-col gap-a2 ${className}`}>
      {befunde.map((b, i) => {
        const wo = b.feld === "sonstige_miete" ? "Sonstige Miete"
          : b.feld === "vorauszahlung_heizkosten" ? "Vorauszahlung Heizkosten"
          : b.feld === "dokument" ? "Diese Datei"
          : b.feld === "seiten" ? "Seiten"
          : "Mitvermietete Sache";
        return (
          <li key={`${b.feld}-${i}`} className="flex items-center gap-a2 text-klein">
            <IconDreieck groesse={16} className={`shrink-0 ${b.gewicht === "schwer" ? "text-red" : "text-taupe"}`} />
            <span>{wo}: bitte prüfen</span>
            <Infohinweis beschriftung={`Warum ${wo} prüfen?`} text={b.text} />
            {b.feld === "seiten" ? nachreichen : null}
          </li>
        );
      })}
    </ul>
  );
}

/* Die Schluessel der Sachen auf dem Blatt, aus ihrer Stelle im Vertrag:
   "sache@2:10:41:50:2@garage" fuer die Garage auf Seite 2 in diesem Kasten.
   Bis zum 2026-10-10 hiess die erste der Liste "sache.1". Das hing an der
   Reihenfolge, und die aendert sich, wenn der Server nach der Antwort
   "Gehoert zur Monatsmiete" eine einmalige Zahlung in die Liste zurueckholt
   (Durchsicht 2, N1). Die Stelle bleibt dabei dieselbe.

   Die Art gehoert mit in den Schluessel (Durchsicht 3, Probe F): stehen eine
   Abloese und ein Stellplatz an derselben Stelle und faellt die Abloese mit
   "Einmalig" weg, darf der Stellplatz nicht auf ihren Schluessel ruecken.
   Sonst blieb im Formular die Abloese als monatliche Sache stehen, und der
   Stellplatz verschwand samt Eingabe. Nur bei gleicher Stelle und gleicher
   Art bekommt die zweite "#2" dahinter (beide leuchten denselben Kasten).
   Eine Sache ohne Stelle hat keinen Rahmen. Ihr Schluessel nimmt
   Art und Betrag, damit er beim Zurueckholen einer anderen Sache nicht
   wandert. Absichtlich nicht der des Servers (`mietsache.N`): der haengt
   wieder an der Reihenfolge, und die Oberflaeche bekommt ihn nicht. */
export function schluesselDerSachen(mietsachen: readonly Pick<Vorschlagsmietsache, "art_code" | "betrag_cent" | "fundstelle">[]): string[] {
  const vergeben = new Map<string, number>();
  return mietsachen.map((m) => {
    const f = m.fundstelle;
    const ort = f
      ? `sache@${f.seite}:${f.kasten.links}:${f.kasten.oben}:${f.kasten.breite}:${f.kasten.hoehe}@${m.art_code}`
      : `sache-ohne-stelle@${m.art_code}:${m.betrag_cent ?? "-"}`;
    const n = (vergeben.get(ort) ?? 0) + 1;
    vergeben.set(ort, n);
    return n === 1 ? ort : `${ort}#${n}`;
  });
}

/* Zu welchen Befundfeldern eine Zeile die Hinweise zeigt. Steht ein Betrag
   fuer beides, gehoeren die Hinweise der Heizkosten an die Zeile „Betriebs-
   und Heizkosten“ und nicht ans Ende der Liste (Issue #908, Notiz 34): ihre
   eigene Zeile ist dann weg. Ohne React, damit es sich direkt pruefen laesst
   (Nachpruefung #908). */
export function befundfelderDerZeile(g: Pick<Gelesen, "schluessel"> & { z: Pick<Gelesen["z"], "befundfelder"> }, gemeinsam: boolean): string[] {
  return [
    ...(g.z.befundfelder ?? []),
    ...(gemeinsam && g.schluessel === "vorauszahlung_betriebskosten_cent" ? ["vorauszahlung_heizkosten"] : []),
  ];
}

/* Was an einer Sache gelesen ist, nicht was im Feld steht (Pruefrunde 2 und
   3): Vorschlag, Stelle und der Betrag aus dem Vorschlag, ueber denselben
   Schluessel. Ein getippter Betrag kommt hier nicht vor. Rein. */
export function markortAusVorschlag(
  x: Pick<Sachenform, "mark" | "fundstelle" | "schluessel">,
  mietsachen: readonly Pick<Vorschlagsmietsache, "art_code" | "betrag_cent" | "fundstelle">[],
): Extract<Markort, { art: "sache" }> {
  const schluessel = schluesselDerSachen(mietsachen);
  const i = x.schluessel ? schluessel.indexOf(x.schluessel) : -1;
  return { art: "sache", mark: x.mark, fundstelle: x.fundstelle ?? null, gelesen_cent: i >= 0 ? mietsachen[i].betrag_cent : null };
}

export function sachenAusVorschlag(v: Pick<Vertragsvorschlag, "mietsachen">): Sachenform[] | null {
  if (!v.mietsachen) return null;
  const schluessel = schluesselDerSachen(v.mietsachen);
  return v.mietsachen.map((m, i) => ({
    art_code: m.art_code,
    bezeichnung: m.bezeichnung,
    ...(m.nummer !== undefined ? { nummer: m.nummer } : {}),
    betrag: m.betrag_cent === null ? "" : betrag(m.betrag_cent),
    schluessel: schluessel[i],
    fundstelle: m.fundstelle ?? null,
    ...(markvorschlag(m) ? { mark: markvorschlag(m) } : {}),
  }));
}

/* Die Sachen im Formular, wenn ein neuer Vorschlag kommt, ohne dass das
   Formular neu anfaengt (Durchsicht 2, N1). Was der Vermieter eingetragen
   oder entfernt hat, bleibt. Eine Sache, die der Server neu in die Liste
   nimmt (Antwort "Gehoert zur Monatsmiete"), kommt dazu. Eine, die er
   herausnimmt (Antwort "Einmalig"), geht: sonst ginge sie als monatliche
   Sache mit hinaus. `vorher` ist die Liste des letzten Vorschlags. */
export function sachenNachVorschlag(
  form: Sachenform[] | null,
  vorher: Sachenform[] | null,
  neu: Sachenform[] | null,
): Sachenform[] | null {
  if (neu === null) return form;
  if (form === null) return neu;
  const warDa = new Set((vorher ?? []).map((x) => x.schluessel));
  const istDa = new Set(neu.map((x) => x.schluessel));
  const imFormular = new Set(form.map((x) => x.schluessel));
  return [
    ...form.filter((x) => !x.schluessel || istDa.has(x.schluessel) || !warDa.has(x.schluessel)),
    ...neu.filter((x) => !warDa.has(x.schluessel) && !imFormular.has(x.schluessel)),
  ];
}

/* Die Rahmen der mitvermieteten Sachen: je Sache mit Fundstelle einer, mit
   demselben Schluessel wie ihre Zeile (`sachenAusVorschlag`). */
export function rahmenDerSachen(mietsachen: readonly Vorschlagsmietsache[]): Rahmen[] {
  const schluessel = schluesselDerSachen(mietsachen);
  return mietsachen.flatMap((m, i) => (m.fundstelle ? [{
    schluessel: schluessel[i],
    beschriftung: sachenname(m),
    seite: m.fundstelle.seite,
    kasten: m.fundstelle.kasten,
    zustand: zustandAusMessung(m.betrag_cent ?? m.art_code, m.sicherheit, m.verankert, m.fundstelle),
  }] : []));
}

/* Der Name einer Sache: die Art, dahinter die Lage vom Blatt. */
export function sachenname(s: { art_code: string; bezeichnung: string | null; nummer?: string | null }): string {
  const art = mietsachenName(s.art_code);
  const lage = s.bezeichnung?.trim() ?? "";
  const name = lage && lage.toLowerCase() !== art.toLowerCase() ? `${art}, ${lage}` : art;
  /* Die Nummer kommt seit #927/#1150 getrennt von der Bezeichnung; ohne sie
     stand nur „Garage“ da (#1146). Steht sie schon in der Bezeichnung, nicht
     zweimal. */
  const nr = s.nummer?.trim() ?? "";
  if (!nr) return name;
  const schon = lage.toLowerCase().replace(/[\s.]/g, "").split(",").some((t) => t === `nr${nr.toLowerCase()}`);
  return schon ? name : `${name}, Nr. ${nr}`;
}

export function uebernahmeeingabe(s: Formularstand): Uebernahmeeingabe {
  const { gemeinsam, unbefristet, auszug, hausWahl, objektId, wohnungWahl, einheitId, istWeg, anschriftBestaetigt, weitere } = s;
  const wert = (name: string) => s.werte[name] ?? "";
  const vorname = wert("mieter_vorname").trim();
  const nachname = wert("mieter_nachname").trim();
  const beginn = wert("beginn").trim();
  const strasse = wert("objekt_strasse").trim();
  const hausnummer = wert("objekt_hausnummer").trim();
  const plz = wert("objekt_plz").trim();
  const ort = wert("objekt_ort").trim();
  const wohnflaeche = wert("wohnflaeche_hundertstel");
  const kaltmiete = centAus(wert("kaltmiete_cent"));
  const bk = centAus(wert("vorauszahlung_betriebskosten_cent"));
  /* Beide Felder, wie gelesen oder eingetragen, auch bei einem Betrag fuer
     beides: dann waehlt der Server mit `vorauszahlung_gemeinsam` (ADR 0344,
     Issue #908). Bis zum 2026-10-12 gingen die Heizkosten hier als null
     hinaus, und stand der Betrag nur bei ihnen, war er weg, bevor der Server
     waehlen konnte. */
  const hk = centAus(wert("vorauszahlung_heizkosten_cent"));
  /* Mit Auszug ist er das Ende; der Server setzt es ebenso (ADR 0223). */
  const ende = auszug ?? (unbefristet ? "" : wert("ende").trim());
  const flaecheM2 = zahl(wohnflaeche);
  const zimmer = zahl(wert("zimmer"));
  const hauptmieter = {
    vorname,
    nachname,
    /* Seit ADR 0142 (Issue #163). Leer bleibt leer: der Server macht
       daraus null. */
    iban: wert("mieter_iban").trim() || null,
    /* Eine Adresse, die so nicht stehen kann, geht nicht mit; das Feld
       sagt es (EMAIL_NICHT_LESBAR). */
    email: emailLesbar(wert("mieter_email")) ? wert("mieter_email").trim() : null,
    telefon: wert("mieter_telefon").trim() || null,
  };
  const mieter = mieterliste(hauptmieter, weitere);
  return {
    /* Der Pruefbildschirm schickt wahr, die Uebernahme ohne ihn falsch
       (ADR 0206, #390). Ausdruecklich in beiden Faellen, damit die
       Uebernahme nicht bricht, wenn der Server die Angabe zur Pflicht macht. */
    angesehen: s.angesehen,
    objekt_id: hausWahl === "vorhanden" ? objektId : null,
    objekt: hausWahl === "neu" ? {
      bezeichnung: `${strasse} ${hausnummer}`.trim(),
      strasse, hausnummer, plz, ort,
      /* Leer wird zu null: der Aufzaehlungstyp der Datenbank kennt keine
         leere Zeichenkette, und null heisst "noch nicht gewaehlt". */
      /* Nicht gefragt und deshalb nicht behauptet: die Heizungsart bleibt
         leer und wird spaeter am Objekt als offener Punkt gemeldet
         (ADR 0149). Die Verbrauchsanteile stehen auf dem gesetzlichen
         Regelfall nach HeizkostenV § 7 Abs. 1; im Schritt "Objekte" sind
         sie aenderbar. → ADR 0166 */
      heizungsart: null,
      warmwasser_verbunden: false,
      verbrauchsanteil_heizung: anteil("70"),
      verbrauchsanteil_warmwasser: anteil("70"),
      ist_wohngebaeude: true,
      baujahr: null,
      /* „Noch offen“, nie ein „nein“ ohne Frage (ADR 0337, Issue #914). */
      ist_weg: istWeg ? true : null,
      /* Die Anteile stehen in keinem Mietvertrag, sondern in der
         Teilungserklaerung oder der Abrechnung des Verwalters. Sie bleiben
         hier leer und werden dort gefragt, wo nach ihnen verteilt wird
         (Issue #349, ADR 0183). Ob das Objekt in einer Gemeinschaft liegt,
         fragt das Kaestchen unten weiter - das behauptet sonst niemand. */
      miteigentumsanteile_gesamt: null,
      /* „Noch offen“: die Pruefseite fragt nicht danach, und der Server
         legt ein Haus aus einem Vertrag ohnehin ohne Prinzip an
         (lib/server/uebernahme.ts, ADR 0353 Punkt 2). */
      abrechnungsprinzip: null,
      /* Kalenderjahr, der Regelfall. Abweichend ist im Schritt "Objekte"
         einzustellen. */
      wirtschaftsjahr_beginn_monat: 1,
      wirtschaftsjahr_beginn_tag: 1,
      /* Das Haekchen von unten. Ohne es weist der Server ein zweites Objekt
         an einer belegten Anschrift ab - bis zum 2026-09-22 ging es hier
         nicht mit, und das gesetzte Haekchen blieb wirkungslos (Issue #291,
         ADR 0147). */
      anschrift_bestaetigt: anschriftBestaetigt,
    } : null,
    einheit_id: wohnungWahl === "vorhanden" ? einheitId : null,
    /* Nur, wenn der Vermieter das Kaestchen gesetzt hat - nie von selbst
       (ADR 0213, Punkt 5). */
    ...(s.zusammenlegungBestaetigt ? { zusammenlegung_bestaetigt: true } : {}),
    /* Die angehakten Mieterhoehungen, wie sie im Formular stehen. Ohne
       diese Liste entsteht aus keinem Schreiben eine Stufe (ADR 0226). */
    ...(s.mietanpassungen ? { mietanpassungen: s.mietanpassungen } : {}),
    /* Der Auszug mit der Antwort aus dem Fenster (ADR 0223). */
    ...(auszug ? { auszug, auszug_noch_offen: true } : {}),
    ...(s.garage ? { garage: s.garage } : {}),
    /* Ohne Tag: der Server setzt ein vorlaeufiges Ende (ADR 0336). */
    ...(!auszug && s.auszugUnbekannt ? { auszug_unbekannt: true } : {}),
    ...(gemeinsam ? { vorauszahlung_gemeinsam: true } : {}),
    einheit: wohnungWahl === "neu" ? {
      bezeichnung: wert("einheit_bezeichnung").trim(),
      /* Keine Etage mehr (ADR 0390, #911): sie ist nur Hilfsmittel zur Lage,
         und der Server setzt sie beim Uebernehmen leer (Lasse: „Ob da jetzt 1
         oder EG steht ist egal.“). Nennt die Lage kein Geschoss, die Etage
         aber eines, macht der Server es zum Teil der Lage. Bis zum
         2026-10-23 ging die gelesene Etage hier unsichtbar mit. */
      etage: null,
      wohnflaeche_m2: flaecheM2,
      miteigentumsanteil: null,
      zimmer,
      /* Nur, was gewaehlt ist (#937): ohne Wahl laesst die Karte nicht
         uebernehmen, und `vertragOhneBlick` schickt nichts. Kein stilles
         „wohnen“ mehr. */
      nutzungsart: wert("nutzungsart") as Nutzungsart,
      wird_vermietet: true,
      hat_feuerstaette: false,
      /* Nur, was dasteht (ADR 0487, Punkt 3): ohne Lesung kein Feld, und der
         Server laesst die Vorgabe. */
      ...(janein(wert("an_zentralheizung")) !== null ? { an_zentralheizung: janein(wert("an_zentralheizung"))! } : {}),
      ...(janein(wert("warmwasser_zentral")) !== null ? { warmwasser_zentral: janein(wert("warmwasser_zentral"))! } : {}),
    } : null,
    mietverhaeltnis: {
      bezeichnung: `${vorname} ${nachname}`.trim(),
      hauptmieter,
      /* Alle Personen mit Rolle, sobald es mehr als eine gibt. Die Liste
         hat am Server Vorrang vor `hauptmieter` (ADR 0142, ADR 0223). */
      ...(mieter ? { mieter } : {}),
      beginn,
      ende: ende || null,
      kaltmiete_cent: kaltmiete ?? 0,
      /* Als Stufe ab Vertragsbeginn, nicht als nackter Betrag: so bleibt
         die Mietgeschichte erhalten (Issue #44, ADR 0077). */
      kaltmieten: kaltmiete !== null ? [{ gueltig_ab: beginn, betrag_cent: kaltmiete }] : [],
      kaution_cent: centAus(wert("kaution_cent")) ?? 0,
      vorauszahlungen: bk !== null || hk !== null ? [{ gueltig_ab: beginn, betriebskosten_cent: bk ?? 0, heizkosten_cent: hk ?? 0 }] : [],
      /* Keine Personenzahl aus dem Vertrag (ADR 0338, Issue #915): der
         Server verwirft sie ohnehin, die Abrechnung fragt sie. */
      personenzahlen: [],
      /* Die Sachen als Liste, je mit dem Betrag ab Beginn (Issue #96, ADR
         0181). Sie hat am Server Vorrang vor der sonstigen Miete; eine leere
         Liste heisst "nichts mitvermietet". Ohne lesbaren Betrag bleibt die
         Sache ohne Stufe stehen. */
      ...(s.sachen ? {
        mietsachen: s.sachen.map((x) => {
          const cent = centAus(x.betrag);
          return {
            art_code: x.art_code, bezeichnung: x.bezeichnung,
            /* Die Nummer geht mit, wo der Vertrag eine nennt (#927, #1150). */
            ...(x.nummer !== undefined ? { nummer: x.nummer } : {}),
            betraege: cent !== null && beginn ? [{ gueltig_ab: beginn, betrag_cent: cent }] : [],
          };
        }),
      } : {}),
    },
  };
}


/* Kann dieser Vertrag ohne Pruefbildschirm uebernommen werden (ADR 0203,
   #390)? Dann die Nutzlast dafuer, sonst null. Ohne React, damit es sich
   direkt pruefen laesst.

   Ja nur, wenn der Bildschirm nichts zu fragen haette:
   - jedes Pflichtfeld ist klar gelesen - dieselbe Regel wie am Server
     (`unklarePflichtfelderVertrag` aus lib/lesezustand.ts);
   - das Haus ist ein vorhandenes, das der Server vorschlaegt. Ein neues
     Objekt zeigt den Bildschirm: nur dort wird gefragt, ob es in einer
     Eigentuemergemeinschaft liegt, und ohne die Frage stuende es still als
     "keine" da (ADR 0149). Entscheidung des Projektinhabers vom 2026-09-30.
     Die Wohnung ist die vorgeschlagene oder neu;
   - beim Zusammenlegen aendert sich kein Ende, und es ist kein frueherer
     Vertrag und keine Ueberschneidung;
   - es haengen keine Mieterhoehungen daran, die Betraege stehen nicht in
     Mark, und jede weitere Person hat Vor- und Nachnamen.
   Was der Server darueber hinaus ablehnt, kommt als `nicht_klar_gelesen`
   zurueck; dann zeigt die Seite den Bildschirm wie bisher.

   **Seit ADR 0297 (Issue #744) entscheidet der Server**, wo er es sagt
   (`v.rueckfragen`): nur bei `ohne_pruefseite`, und dann mit den Antworten
   auf die Rueckfragen - das Objekt aus der Objektantwort (`dieses` mit der
   Kennung, `neu` mit der Antwort zur Eigentuemergemeinschaft), die Werte bei
   `stimmt` wie gelesen, bei `anders` wie geantwortet. Ohne `rueckfragen`
   (Nachbau, aelterer Server) gilt die Regel oben. */
export function vertragOhneBlick(v: Vertragsvorschlag, objekte: readonly Objekt[]): Uebernahmeeingabe | null {
  if ((v.uebernahme ?? "nicht_uebernommen") !== "nicht_uebernommen") return null;
  /* Aus dem Archiv zurueckgeholt: nur ueber den Pruefbildschirm (ADR 0227,
     Punkt 10, Issue #495). Der Server lehnt es sonst ab. */
  if (v.zurueckgeholt) return null;
  if (v.felder.waehrung?.wert === "DM") return null;
  const stand = v.rueckfragen ?? null;
  if (stand && stand.weg !== "ohne_pruefseite") return null;
  /* Erhoehungsschreiben (#752, ADR 0297): ohne Rueckfragen wie bisher nur
     ueber die Pruefseite. Mit ihnen geht jedes Schreiben, zu dem der
     Vermieter "ja" gesagt hat, unveraendert mit, wie im Vorschlag; ein "nein"
     laesst es ohne Zuordnung. Jede Abweichung lehnt der Server ab. */
  const anpassungen = v.mietanpassungen ?? [];
  if (anpassungen.length > 0 && !stand) return null;
  /* Je Brief (ADR 0392, #905): der Schluessel der Frage beginnt mit dem
     Brief (`erhoehungsbezug` in lib/rueckfragen.ts), `dokument_id` nennt nur
     die Datei. Bei zwei Briefen einer Datei saehe sonst ein „ja“ wie zwei aus,
     und ohne `schreiben_id` sagte der Server `brief_nicht_genannt`. */
  const jaZu = (stand?.rueckfragen ?? [])
    .filter((f) => f.art === "rueckfrage_erhoehung" && f.antwort?.antwort === "ja")
    .map((f) => f.schluessel);
  const mitgenommen = anpassungen.filter((a) => jaZu.some((s) => s.startsWith(`rueckfrage_erhoehung|${briefVon(a)}/`))).map((a) => ({
    beleg_id: a.beleg_id,
    ...(a.schreiben_id ? { schreiben_id: a.schreiben_id } : {}),
    gilt_ab: a.gilt_ab ?? "",
    kaltmiete_neu_cent: a.neu.kaltmiete_cent,
    vorauszahlung_betriebskosten_neu_cent: a.neu.vorauszahlung_betriebskosten_cent,
    vorauszahlung_heizkosten_neu_cent: a.neu.vorauszahlung_heizkosten_cent,
  }));
  if (mitgenommen.some((m) => m.gilt_ab === "")) return null;
  const antworten = stand ? nachRueckfragen(stand) : null;

  /* Die Namen weiterer Personen (`mieter.N.vorname`) gehoeren nicht in die
     Felder des Vertrags, sondern an die N-te Person (#752). */
  const namen = Object.entries(antworten?.werte ?? {}).filter(([k]) => /^mieter\.\d+\.(vorname|nachname)$/.test(k));
  const werte = {
    ...anfangswerte(v.felder),
    /* Ohne die Personen: `mieter.N.vorname` (#752) und `mieter.N` (ADR 0345)
       gehoeren an die N-te Person, nicht in die Felder. */
    ...Object.fromEntries(Object.entries(antworten?.werte ?? {}).filter(([k]) => !/^mieter\.\d+(\.|$)/.test(k))),
  };
  /* Das beantwortete Ende gilt (ADR 0345, #939): leer heisst unbefristet,
     ein Datum befristet, gleich was die Lesung zur Befristung sagt. Der
     Server verlangt genau dieses Ende. */
  const endeAntwort = antworten?.werte.ende;
  const vorgeschlagen = v.objekt_vorschlag?.objekt_id ?? null;
  /* Ein neues Objekt ohne Frage (ADR 0390, #936): der Server sagt es mit
     `objekt_neu`, und die Uebernahme legt es aus den Feldern an. Bis zum
     2026-10-23 stand hier ohne Antwort immer „vorhanden“ mit leerer Kennung,
     und der Vertrag ging trotzdem ueber die Pruefseite. */
  const hausWahl: "vorhanden" | "neu" = antworten?.haus === null || (stand?.objekt_neu === true && !antworten?.haus) ? "neu" : "vorhanden";
  const objektId = antworten?.haus ?? vorgeschlagen ?? "";
  if (hausWahl === "vorhanden" && !objekte.some((o) => o.id === objektId)) return null;

  const { wohnungWahl, einheitId, zusammenlegung } = wohnungsfrage({
    hausWahl, objektId, vorgeschlagen,
    einheitVorschlag: v.einheit_vorschlag ?? null,
    wohnungWahlGesetzt: null, einheitIdGesetzt: null,
    beginn: werte.beginn ?? "", ende: werte.ende ?? "",
    beginnGelesen: werte.beginn ?? "", endeGelesen: werte.ende ?? "",
    serverZusammenlegung: null,
    erkennung: v.einheit_erkennung ?? null,
  });
  /* Nur vermutet oder mehrere (#740): welche Einheit, sagt der Vermieter auf
     der Pruefseite. Vorher legte die Uebernahme ohne Blick hier still eine
     neue Einheit an; der Server lehnt das mit `nicht_klar_gelesen` ab. */
  if (wohnungWahl === "vorhanden" && einheitId === "") return null;
  /* Eine neue Einheit ohne gelesene Nutzung: gewaehlt wird auf der
     Pruefseite (#937). Bis zum 2026-10-13 ging sie hier still als „wohnen“. */
  if (wohnungWahl === "neu" && (werte.nutzungsart ?? "") === "") return null;
  /* Hat der Vermieter auf die Frage nach derselben Einheit Ja gesagt oder
     eine gewaehlt (ADR 0351, Frage 29), und sagt der Server trotzdem „ohne
     Pruefseite“, traegt die Antwort die Zusammenlegung: der bisherige Mieter
     bekommt nur ein vorlaeufiges Ende, oder der Vertrag wird als frueherer
     abgelegt (dann antwortet die Uebernahme mit `frueherer_vertrag`, und die
     Einrichtung legt ab). Welcher Fall es ist, entscheidet der Server, nicht
     diese Stelle. */
  const bejaht = stand !== null && wohnungsantwort(stand) !== null && wohnungsantwort(stand) !== "neu";
  if (zusammenlegung && !bejaht && (zusammenlegung.art !== "anhaengen" || zusammenlegung.aendert)) return null;

  /* Mit `rueckfragen` hat der Server die Pflichtfelder schon gezaehlt: was
     unsicher war, ist beantwortet. */
  if (!stand && unklarePflichtfelderVertrag(v.felder, { objektNeu: false, einheitNeu: wohnungWahl === "neu" }).length > 0) {
    return null;
  }
  const weitere = weiterePersonen(v.mieter).flatMap((p) => {
    /* Die Antwort zur ganzen Person (ADR 0345, #939): `keines` laesst sie
       weg, `anders` nennt den Namen; der Server vergleicht den ganzen Namen,
       aufgeteilt wird am letzten Leerzeichen. */
    const ganz = antworten?.werte[p.schluessel];
    if (ganz === "") return [];
    if (ganz !== undefined && ganz.trim() !== `${p.vorname} ${p.nachname}`.trim()) {
      const teile = ganz.trim().split(/\s+/);
      return [{ ...p, vorname: teile.slice(0, -1).join(" "), nachname: teile[teile.length - 1] ?? "" }];
    }
    const vorname = namen.find(([k]) => k === `${p.schluessel}.vorname`)?.[1];
    const nachname = namen.find(([k]) => k === `${p.schluessel}.nachname`)?.[1];
    return [{ ...p, ...(vorname !== undefined ? { vorname } : {}), ...(nachname !== undefined ? { nachname } : {}) }];
  });
  if (personenmaengel(weitere).length > 0) return null;

  return uebernahmeeingabe({
    felder: v.felder, werte,
    gemeinsam: v.felder.vorauszahlung_gemeinsam?.wert === "ja",
    unbefristet: endeAntwort !== undefined ? endeAntwort === "" : v.felder.befristung?.wert === "unbefristet",
    auszug: null,
    hausWahl, objektId, wohnungWahl, einheitId,
    istWeg: antworten?.istWeg === true, anschriftBestaetigt: false, zusammenlegungBestaetigt: false,
    mietanpassungen: mitgenommen.length > 0 ? mitgenommen : null, weitere,
    angesehen: false,
    sachen: sachenAusVorschlag(v),
  });
}

/* Die Antwort auf die Frage nach derselben Einheit (`rueckfrage_wohnung`,
   ADR 0351), oder null ohne Frage oder Antwort. Exportiert fuer den Test
   und fuer die Einrichtung, die nach einem Ja ablegt. */
export function wohnungsantwort(stand: Pick<Rueckfragestand, "rueckfragen">): "ja" | "andere" | "neu" | null {
  const a = stand.rueckfragen.find((f) => f.art === "rueckfrage_wohnung")?.antwort?.antwort;
  return a === "ja" || a === "andere" || a === "neu" ? a : null;
}

/* Was die Antworten auf die Rueckfragen festlegen (ADR 0297). `haus`: die
   Kennung des Objekts, null fuer "neu anlegen", undefined ohne Objektfrage.
   `werte`: je Feld der Wert, der nach der Antwort gilt - wie
   `beantworteteWerte` in lib/rueckfragen.ts, hier nur gelesen, nicht
   entschieden. Exportiert fuer den Test. */
export function nachRueckfragen(stand: Pick<Rueckfragestand, "rueckfragen">): {
  haus: string | null | undefined;
  istWeg: boolean;
  werte: Record<string, string>;
} {
  let haus: string | null | undefined;
  let istWeg = false;
  const werte: Record<string, string> = {};
  for (const f of stand.rueckfragen) {
    const a = f.antwort;
    if (!a) continue;
    if (f.art === "rueckfrage_haus") haus = a.antwort === "dieses" ? a.wert : a.antwort === "neu" ? null : undefined;
    else if (f.art === "rueckfrage_weg") istWeg = a.antwort === "ja";
    /* Ja/Nein zu einem Schreiben oder zur Datei ist kein Feldwert (#752). */
    /* Die Einheit aus der Frage nach derselben (ADR 0351) traegt der Server
       in `einheit_vorschlag`, sie ist kein Feldwert. */
    else if (f.art === "rueckfrage_erhoehung" || f.art === "rueckfrage_doppel" || f.art === "rueckfrage_wohnung") continue;
    else {
      /* `keines` (ADR 0345, #939) ist die leere Zeichenkette: kein Ende, die
         Person gehoert nicht dazu - wie `beantworteteWerte`. */
      const w = a.antwort === "stimmt" ? f.gelesen : a.antwort === "keines" ? "" : a.wert;
      if (w !== null) werte[f.feld] = w;
    }
  }
  return { haus, istWeg, werte };
}

/* ---------------------------------------------------------------------------
   Welche Ansicht die Vertragskarte zeigt. ADR 0333, Issue #934.

   Bis zum 2026-10-10 entschied allein der zuletzt geholte Vorschlag
   (`rueckfragen.weg`). Nach jeder Uebernahme holt die Einrichtung die
   Vorschlaege aller offenen Vertraege neu, und eine Karte sprang ohne
   Uebergang zwischen Frage und Pruefseite (Notiz 16); bei "ohne Pruefseite"
   stand bis zur Uebernahme die volle Pruefseite da (Notiz 8b). Nico am
   2026-10-09: "Wenn einfach nur eine Frage gestellt wird ... Dann soll die
   von Anfang an da sein und nicht wechseln".

   - `zu_nach_antwort`: die letzte Frage ist beantwortet. Die Karte ist sofort
     zu, Antwort und Uebernahme laufen im Hintergrund.
   - `zu_still`: der Server sagt "ohne Pruefseite", und die Seite uebernimmt
     selbst (`ohneBlick`). Nie die volle Pruefseite als Zwischenstand.
   - `fest`: die Ansicht, die der Vermieter gerade ansieht oder in der er
     etwas eingetragen hat. Sie bleibt, auch wenn der Vorschlag dahinter
     einen anderen Weg nennt.
   Exportiert fuer den Test.
   --------------------------------------------------------------------------- */
export type Kartenansicht = "zu_nach_antwort" | "zu_still" | "fragen" | "zusammenfassung" | "pruefseite";
export type FesteAnsicht = "fragen" | "pruefseite";

export function kartenansicht(e: {
  nachAntwort: boolean;
  weg: Rueckfragestand["weg"] | null;
  /* Die Seite uebernimmt "ohne Pruefseite" selbst (nur die Einrichtung). */
  ohneBlick: boolean;
  /* Die Uebernahme ohne Blick ging nicht: dann die Pruefseite. */
  ohneBlickAbgelehnt: boolean;
  /* Die Seite kann nicht ohne Blick uebernehmen: dann die Zusammenfassung. */
  ohneBlickUnmoeglich?: boolean;
  allesPruefen: boolean;
  fest: FesteAnsicht | null;
  /* Jede Frage ist beantwortet. Freiwillig. */
  alleBeantwortet?: boolean;
}): Kartenansicht {
  if (e.ohneBlick && e.nachAntwort) return "zu_nach_antwort";
  if (e.allesPruefen) return "pruefseite";
  if (e.fest) return e.fest;
  /* Auf der Seite eines Dokuments, alle Fragen beantwortet: die
     Zusammenfassung mit „Anlegen“ statt der beantworteten Fragen und „Alle
     Angaben prüfen“ (Testlauf 2026-11-02, Notiz 13). Von selbst uebernimmt
     nur die Einrichtung (`ohneBlick`, ADR 0333). */
  if (e.weg === "fragen" && e.alleBeantwortet && !e.ohneBlick) return "zusammenfassung";
  if (e.weg === "fragen") return "fragen";
  /* Der Server hat die Uebernahme ohne Blick abgelehnt: die Maske, mit Grund. */
  if (e.ohneBlickAbgelehnt) return "pruefseite";
  if (e.ohneBlick && e.weg === "ohne_pruefseite" && !e.ohneBlickUnmoeglich) return "zu_still";
  /* Klar gelesen, aber nicht von selbst uebernommen (ausserhalb der
     Einrichtung, oder die Seite kann es nicht): die Zusammenfassung mit
     „Anlegen“, keine Pruefmaske (ADR 0417, Punkt 1; #1319). */
  if (e.weg === "ohne_pruefseite") return "zusammenfassung";
  return "pruefseite";
}

/* Wann eine Ansicht festgehalten wird: sobald die Karte im Fenster steht
   oder der Vermieter darin etwas eingetragen hat. Einmal fest, bleibt sie,
   bis er selbst etwas tut (eine Antwort, "Alle Angaben prüfen").
   Zugeklappte Karten halten nichts fest. */
export function festhalten(e: {
  ansicht: Kartenansicht;
  fest: FesteAnsicht | null;
  sichtbar: boolean;
  bearbeitet: boolean;
}): FesteAnsicht | null {
  if (e.fest) return e.fest;
  if (e.ansicht !== "fragen" && e.ansicht !== "pruefseite") return null;
  return e.sichtbar || e.bearbeitet ? e.ansicht : null;
}

/* Ob die Vorauszahlung Betriebskosten "prüfen" traegt, auch klar gelesen
   (ADR 0267, Punkt 4). In der Einrichtung nicht mehr (ADR 0333, Punkt 5). */
export function vorauszahlungImmerPruefen(felder: readonly string[], einrichtung: boolean): boolean {
  return !einrichtung && felder.includes("vorauszahlung_betriebskosten_cent");
}

/* Die Saetze der zugeklappten Karte (#934, Testfaelle A2 und A3). Nach
   einer beantworteten Frage nie "klar gelesen" (ADR 0333, Punkt 4). */
export const SATZ_NACH_ANTWORT = "Übernommen – Ihre Antwort ist eingetragen.";
export const SATZ_SICHER_GELESEN = "Wir haben alles Notwendige sicher gelesen.";
export const SATZ_WIRD_UEBERNOMMEN = "Wird übernommen …";

/* Der Zweifel an der Art, wenn die zweite Pruefung die Datei nicht fuer einen
   Mietvertrag haelt. */
const ZWEIFEL_AM_VERTRAG =
  "Eine zweite Prüfung hält die Datei nicht für einen Mietvertrag. Die Angaben können trotzdem stimmen; bitte sehen Sie im Vertrag nach.";

function Uebernahme({
  beleg,
  vorschlag,
  mehrheit,
  objekte,
  bekannteObjekte,
  zeilen,
  aktiv,
  onWaehle,
  onUebernommen,
  onAbgelegt,
  onNeuLaden,
  onNamensrolle,
  onVorschlagNeu,
  gruende = [],
  sprungziele = [],
  einrichtung = false,
  schreibenGezeigt = null,
  onSchreibenAnsehen,
  zusammenfassung = null,
}: {
  /* Klar gelesen (Weg `ohne_pruefseite`), aber die Seite uebernimmt nicht
     von selbst: statt der Maske eine ruhige Zusammenfassung mit „Anlegen“
     (ADR 0417, Punkte 1 und 2; #1319). „Ändern“ oeffnet die Maske. */
  zusammenfassung?: { onAendern: () => void } | null;
  /* Das Mieterhoehungsschreiben, das links statt des Vertrags steht (#920). */
  schreibenGezeigt?: string | null;
  onSchreibenAnsehen?: (a: Vertragsanpassung | null) => void;
  beleg: Beleg;
  vorschlag: Vertragsvorschlag;
  mehrheit: Strassenmehrheit | null;
  /* Null, solange die Haeuser laden. */
  objekte: Objekt[] | null;
  /* Die Haeuser beim Laden der Seite, unveraendert fuer jede Uebernahme
     (#1395). Null: unbekannt, dann ohne Angabe. */
  bekannteObjekte?: string[] | null;
  zeilen: Gelesen[];
  aktiv: string | null;
  onWaehle: (schluessel: string | null) => void;
  onUebernommen: (u: Uebernommen) => void;
  onAbgelegt: (a: Abgelegt) => void;
  /* Nach einer Aenderung am Profil aus dem Fenster zum Vermieter: die Seite
     holt Liste und Vorschlag neu, und der Server rechnet den Hinweis neu. */
  onNeuLaden: () => void | Promise<void>;
  /* Nach einer Rolle im Vermieter-Fenster (#910): sie gilt fuer den Namen
     in allen Vertraegen, also alle offenen Vorschlaege neu. Ohne: wie
     `onNeuLaden`. */
  onNamensrolle?: () => void | Promise<void>;
  /* Nach einer Antwort auf die Einmalzahlungs-Frage: nur den Vorschlag neu,
     ohne die Karte neu aufzubauen - Eingaben bleiben stehen (2026-10-04). */
  onVorschlagNeu?: () => void | Promise<void>;
  /* Was der Stand-Kasten unter seiner Ueberschrift aufzaehlt (2026-10-06):
     Zweifel an der Art, die Gruende der Pruefseite (ADR 0297). Ein Kasten
     statt mehrerer uebereinander. */
  gruende?: string[];
  /* Zu welchen dieser Gruende der Server ein Feld nennt (Issue #874): der
     Satz springt dann dorthin. */
  sprungziele?: { grund: string; feld: string }[];
  /* In der Einrichtung (ADR 0333, Punkt 5): die Vorauszahlung Betriebskosten
     steht nicht von selbst auf "prüfen". */
  einrichtung?: boolean;
}) {
  const felder = vorschlag.felder;
  const vorgeschlagen = vorschlag.objekt_vorschlag?.objekt_id ?? null;
  /* Die vorhandene Wohnung, die die gelesene Lage meint (ADR 0213). Gilt nur
     im vorgeschlagenen Haus: wer ein anderes waehlt, bekommt fuer die
     Wohnung keinen Vorschlag. */
  const einheitVorschlag = vorgeschlagen ? vorschlag.einheit_vorschlag ?? null : null;

  /* Alle gelesenen Werte, die uebernommen werden. Einmal aus dem Vorschlag
     vorbelegt, danach gehoeren sie dem Bildschirm (ADR 0117). */
  const [werte, setWerte] = useState<Record<string, string>>(() => anfangswerte(felder));
  /* Das Kaestchen „ganzes Haus“ (ADR 0507, #1717) aendert am Server den
     Namen der Einheit. Kommt er neu, gilt er auch im Feld; sonst gehoeren
     die Werte weiter dem Bildschirm. */
  const einheitVomServer = String(felder.einheit_bezeichnung?.wert ?? "");
  const [einheitVorher, setEinheitVorher] = useState(einheitVomServer);
  if (einheitVorher !== einheitVomServer) {
    setEinheitVorher(einheitVomServer);
    setWerte((w) => ({ ...w, einheit_bezeichnung: einheitVomServer }));
  }
  const [hausLaeuft, setHausLaeuft] = useState(false);
  const [hausFehler, setHausFehler] = useState<string | null>(null);
  async function ganzesHausSetzen(an: boolean) {
    setHausLaeuft(true);
    setHausFehler(null);
    try {
      await api().ganzesHausSetzen(beleg.id, { ganzes_haus: an });
      await (onVorschlagNeu ?? onNeuLaden)();
    } catch (f) {
      setHausFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
    } finally {
      setHausLaeuft(false);
    }
  }
  const setzen = (name: string) => (e: { target: { value: string } }) => {
    const wert = e.target.value;
    setWerte((w) => ({ ...w, [name]: wert }));
  };
  const wert = (name: string) => werte[name] ?? "";
  /* Der Knopf „… DM → … € übernehmen“ an Kaltmiete und Vorauszahlungen
     (ADR 0343, Issue #907), nach dem Muster der Kaution. */
  /* Der Hinweis „Vertrag in DM“ steht dort, wo ein Betrag ist, auch ohne
     Vorschlag (`zeigtMarkhinweis`, Nico am 2026-10-15, #907); der Knopf nur
     mit Vorschlag. */
  const inMark = vertragInMark(felder);
  const markortDerSache = (x: Sachenform) => markortAusVorschlag(x, vorschlag.mietsachen ?? []);
  /* Zwei Betraege an einer Stelle (ADR 0427, #1239): unter dem leeren Feld
     beide zum Anklicken, ein Klick traegt den Betrag ein. Von selbst gilt
     keiner; ohne Wahl wird nichts gespeichert. Nico am 2026-10-28, Entwurf B. */
  const zurWahl = (name: string) => {
    const f = felder[name];
    const wahl = f?.betraege_zur_wahl ?? [];
    if (wahl.length < 2) return null;
    const texte = wahl.map((cent) => bildschirmwert("betrag", { ...f!, wert: cent }));
    if (texte.includes(wert(name))) return null;
    return (
      <p className="mt-a2 text-klein text-text/60">
        Im Dokument stehen zwei:{" "}
        {wahl.map((cent, i) => (
          <span key={cent}>
            {i > 0 ? " · " : null}
            <Textknopf className="text-klein" onClick={() => setzen(name)({ target: { value: texte[i]! } })}>{betragEur(cent)}</Textknopf>
          </span>
        ))}
      </p>
    );
  };

  const markKnopf = (name: string) => (
    <MarkUmrechnen
      vorschlag={markvorschlag(felder[name])}
      inMark={zeigtMarkhinweis(inMark, { art: "feld", name, feld: felder[name] })}
      eingetragen={wert(name)}
      onUebernehmen={(t) => setzen(name)({ target: { value: t } })}
    />
  );

  /* Der Ton am Rahmen aus dem Lesezustand der Zeile. → ADR 0208

     **Nur, solange der Wert noch der gelesene ist.** Ein schwach gelesener
     Wert ist taupe; hat der Vermieter ihn berichtigt, ist es seine Eingabe,
     und dann entscheidet die Ampel wie bei jedem anderen Feld - gruen, wenn
     etwas drinsteht. Sonst bliebe ein berichtigtes Feld taupe und saehe aus,
     als sei es noch zu pruefen.

     Verglichen wird mit dem Anfangswert und nicht mit `g.wert`: der ist fuer
     die Anzeige formatiert, der Anfangswert hat dieselbe Form wie das, was im
     Feld steht (`anfangswerte`).

     `ohne_aussage` ist taupe und nicht neutral: weder Sicherheitszahl noch
     Fundstelle, die schwaechste Beleglage von allen (ADR 0202). */
  const [anfang] = useState<Record<string, string>>(() => anfangswerte(felder));
  /* Die Einmalzahlungen stehen in ihrem eigenen Abschnitt (`Einmalzahlungen`),
     nicht noch einmal an "Sonstige Miete". */
  /* Am eingetippten Wert neu geprueft (#1649 Punkt 1): ein berichtigter
     Betrag nimmt die Hinweise zu Gesamtmiete und Kaution weg, wenn sie nicht
     mehr stimmen. Eine Funktion und kein Wert, weil Sachen und Haken weiter
     unten stehen; gerufen wird sie erst beim Zeichnen. */
  function befundeJetzt() {
    const gemeinsamGelesen = felder.vorauszahlung_gemeinsam?.wert === "ja";
    const sachenGelesen = sachenAusVorschlag(vorschlag) ?? [];
    const sachenJetzt = sachen ?? [];
    /* Verglichen wird der Betrag, nicht der Text: „500“ statt „500,00“ ist
       keine Aenderung. */
    const geaendert = (n: string) => centAus(wert(n)) !== centAus(anfang[n] ?? "");
    const sachenGeaendert = sachenJetzt.length !== sachenGelesen.length
      || sachenJetzt.some((x, i) => x.schluessel !== sachenGelesen[i].schluessel || centAus(x.betrag) !== centAus(sachenGelesen[i].betrag));
    return befundeAmGetippten(vorschlag.befunde, vorschlag.pruefwerte, {
      kaltmieteCent: centAus(wert("kaltmiete_cent")),
      vorauszahlungBetriebskostenCent: centAus(wert("vorauszahlung_betriebskosten_cent")),
      vorauszahlungHeizkostenCent: centAus(wert("vorauszahlung_heizkosten_cent")),
      gemeinsam,
      sachenCent: sachenJetzt.map((x) => centAus(x.betrag)),
      angelegteLeere: sachenJetzt.flatMap((x) => (/^leer-\d+$/.test(x.schluessel ?? "") ? [Number((x.schluessel as string).slice(5))] : [])),
      kautionCent: centAus(wert("kaution_cent")),
      geaendert: {
        betraege: geaendert("kaltmiete_cent") || geaendert("vorauszahlung_betriebskosten_cent")
          || geaendert("vorauszahlung_heizkosten_cent") || gemeinsam !== gemeinsamGelesen || sachenGeaendert,
        kaltmiete: geaendert("kaltmiete_cent"),
        kaution: geaendert("kaution_cent"),
      },
    });
  }
  const befundeDer = (g: Gelesen) => befundeJetzt().filter((b) => befundfelderDer(g).includes(b.feld) && !EINMALARTEN.has(b.art ?? ""));

  /* Welche klaren Angaben der Vermieter mit dem Stift aufgemacht hat. Einmal
     offen, bleiben sie ein Feld - auch wenn er den Wert zuruecksetzt. */
  const [bearbeitet, setBearbeitet] = useState<ReadonlySet<string>>(() => new Set());
  /* Bis zum 2026-10-04 stand hier daneben `geprueft`, gefuellt vom Knopf
     "Bestätigen" an der Zeile. Seit ADR 0274 bestaetigt das Uebernehmen alles
     auf einmal, nach einer Rueckfrage; die Menge ist mit dem Knopf
     weggefallen. */
  const bearbeiten = (schluessel: string) => {
    setBearbeitet((s) => new Set(s).add(schluessel));
  };
  const unveraendert = (g: Gelesen) => g.z.felder.every((n) => wert(n) === (anfang[n] ?? ""));

  /* Die Vorauszahlung der Betriebskosten wird nie von selbst fertig, auch
     klar gelesen nicht: ob Betriebs- und Heizkosten in einem Betrag stehen,
     sagt nur der Vermieter, und davon haengt ab, ob die beiden Felder
     zusammengelegt werden (Issue #215). Bis er bestaetigt, steht die Zeile
     mit "prüfen" da. Seit dem 2026-10-02, Rueckmeldung des Projektinhabers.

     **In der Einrichtung nicht mehr** (ADR 0333, Punkt 5; #939): dort wird
     sie nach ihrer Lesesicherheit markiert wie jede Angabe, und das Haekchen
     fuer den gemeinsamen Betrag steht auch unter der fertigen Zeile. Nico am
     2026-10-09: "das sollte nicht mehr im Onboarding flow geprüft werden". */
  const mussBestaetigtWerden = (g: Gelesen) => vorauszahlungImmerPruefen(g.z.felder, einrichtung);
  const GEMEINSAM_FRAGE =
    "Stehen Betriebs- und Heizkosten im Vertrag in einem Betrag? Dann setzen Sie das Häkchen, und die beiden Felder werden zusammengelegt.";

  /* **Zwei Arten von Markierung auf der Pruefseite** (Issue #744, Antwort
     von Lasse vom 2026-10-07). Kommt die Seite, weil der Server mehr als
     drei Punkte offen sieht (`weg: 'pruefseite'`), nennt er die Felder, die
     eine Eingabe brauchen (`felder`). Diese stehen mit "prüfen" da, auch wenn
     sie selbst klar gelesen aussehen. Ein Feld, das nur unsicher gelesen ist,
     aber nicht dabei, bekommt die graue Marke "unsicher gelesen": ein Hinweis
     zur Lesesicherheit, kein offener Punkt, er sperrt nie. Ohne `felder`
     (anderer Weg, Nachbau) bleibt alles wie bisher. */
  const serverOffen = vorschlag.rueckfragen?.weg === "pruefseite" ? new Set(vorschlag.rueckfragen.felder) : null;
  const vomServerOffen = (g: Gelesen) => serverOffen !== null && g.z.felder.some((f) => serverOffen.has(f));
  /* Erst beim Zeichnen gerufen: `istPflicht` steht weiter unten. */
  const offenePflichtNutzung = (g: Gelesen) => nutzungOffen({ eingabe: g.z.eingabe, pflicht: istPflicht("nutzungsart"), wert: wert("nutzungsart") });
  const nurUnsicher = (g: Gelesen) =>
    serverOffen !== null && !vomServerOffen(g) && !offenePflichtNutzung(g) && (g.zustand === "schwach" || g.zustand === "ohne_aussage")
    && g.wert !== null && befundeDer(g).length === 0 && !mussBestaetigtWerden(g);

  /* Die Regel steht in `zeilenton`; hier wird nur eingesammelt. */
  function tonFuer(g: Gelesen, name: string): "erfolg" | "pruefen" | undefined {
    return zeilenton({
      geaendert: wert(name) !== (anfang[name] ?? ""),
      leer: wert(name).trim() === "",
      mussBestaetigt: mussBestaetigtWerden(g),
      befunde: befundeDer(g).length,
      serverOffen: vomServerOffen(g),
      offenePflicht: offenePflichtNutzung(g),
      nurUnsicher: nurUnsicher(g),
      zustand: g.zustand,
      pflicht: istPflicht(name),
    });
  }

  /* Eine Lesung, die mehrere Felder fuellt, traegt die Pille nur am ersten
     Feld mit „prüfen“ (Pruefung zu #1375): vier Pillen fuer eine Anschrift
     waren zu viel, eine feste Stelle verlor sie, wenn gerade dieses Feld
     nichts zu pruefen hatte. */
  function pilleAn(g: Gelesen, gruppe: readonly string[], name: string): boolean {
    return gruppe.find((n) => tonFuer(g, n) === "pruefen") === name;
  }

  /* Postleitzahl und Ort ergaenzen einander, wie im Objektformular (ADR 0145
     nicht beruehrt, dieselbe Tabelle aus app/plz.ts). Hier kommt beides aber
     meist nicht vom Tippen, sondern aus dem Gelesenen - deshalb ergaenzt der
     Effekt weiter unten die Postleitzahl auch dann, wenn niemand etwas
     eingibt.

     Was wir selbst gesetzt haben, merken wir uns: ueber eine getippte Zahl
     schreibt die Ergaenzung nie. Rueckmeldung des Projektinhabers vom
     2026-09-20: der Vertrag nannte den Ortsteil, und die Postleitzahl blieb
     leer. */
  const plzVonUns = useRef("");
  const ortVonUns = useRef("");
  /* Zu welchem Ort schon nachgeschlagen wurde. Ohne das kaeme eine von Hand
     geleerte Postleitzahl sofort wieder - der Effekt saehe nur ein leeres
     Feld neben einem bekannten Ort. */
  const nachgeschlagen = useRef<string | null>(null);
  const [plzErgaenzt, setPlzErgaenzt] = useState(false);

  /* Betriebs- und Heizkosten in einem Betrag (Issue #215). Mancher Vertrag
     weist beides zusammen aus; der Fragebogen legt den Betrag dann zu den
     Betriebskosten und laesst die Heizkosten leer, und der Server meldet den
     Fall als `vorauszahlung_gemeinsam` - "ja" oder "nein", eine Zeichenkette
     ohne Fundstelle wie `mieter_anzahl`.

     Vorbelegt aus dem Gelesenen, danach ist es eine Angabe des Vermieters:
     eingeschaltet steht ein Feld statt zweier, und gespeichert wird wie
     bisher - der Betrag bei den Betriebskosten, die Heizkosten auf null. Bis
     zum 2026-09-20 sah der Vermieter ein leeres Heizkostenfeld und hielt es
     fuer nicht gelesen. */
  const [gemeinsam, setGemeinsam] = useState(felder.vorauszahlung_gemeinsam?.wert === "ja");
  /* Beim Setzen des Kaestchens dieselbe Wahl wie am Server (ADR 0344, Issue
     #908): steht der Betrag nur bei den Heizkosten, kommt er in das eine
     sichtbare Feld. Beim Zuruecknehmen geht er dorthin zurueck, woher er
     kam. Gewaehlt, nicht gerechnet: nichts wird addiert. */
  const verschoben = useRef(false);
  const gemeinsamSetzen = (an: boolean) => {
    setGemeinsam(an);
    const bkText = wert("vorauszahlung_betriebskosten_cent");
    const hkText = wert("vorauszahlung_heizkosten_cent");
    if (an) {
      const r = gemeinsamerBetrag(centAus(bkText), centAus(hkText));
      if (r.betriebskostenCent === null || r.betriebskostenCent === centAus(bkText)) return;
      verschoben.current = true;
      setWerte((w) => ({ ...w, vorauszahlung_betriebskosten_cent: hkText, vorauszahlung_heizkosten_cent: "" }));
      return;
    }
    if (!verschoben.current) return;
    verschoben.current = false;
    setWerte((w) => ({ ...w, vorauszahlung_betriebskosten_cent: "", vorauszahlung_heizkosten_cent: bkText }));
  };
  /* Steht ein Betrag fuer beides, gehoeren die Hinweise der Heizkosten an
     die Zeile „Betriebs- und Heizkosten“ und nicht ans Ende der Liste
     (Issue #908, Notiz 34): ihre eigene Zeile ist dann weg. */
  const befundfelderDer = (g: Gelesen): string[] => befundfelderDerZeile(g, gemeinsam);
  /* Was beim gemeinsamen Betrag wegfaellt, an der Zeile gesagt. PLATZHALTER:
     Wortlaut offen, Meldungsdurchsicht. */
  const wegfall = gemeinsam
    ? gemeinsamerBetrag(centAus(wert("vorauszahlung_betriebskosten_cent")), centAus(wert("vorauszahlung_heizkosten_cent"))).verfaellt
    : null;
  const wegfallSatz = wegfall ? (
    <p className="mt-a2 text-klein text-taupe">
      Die Heizkosten von {betragEur(wegfall.cent)} fallen weg: in einem Betrag gilt der bei den Betriebskosten.
    </p>
  ) : null;

  /* Befristet oder nicht, gelesen aus dem Kreuz im Vertrag (ADR 0219). Danach
     eine Angabe des Vermieters. */
  const befristungGelesen = felder.befristung?.wert ?? null;
  const [unbefristet, setUnbefristet] = useState(befristungGelesen === "unbefristet");

  /* Null, solange der Vermieter nicht selbst gewaehlt hat; die wirksame Wahl
     steht weiter unten, abgeleitet aus dem Vorschlag und dem Bestand. */
  const [hausWahlGesetzt, setHausWahl] = useState<"vorhanden" | "neu" | null>(null);
  /* Hat der Vermieter bestaetigt, dass hier ein zweites Gebaeude an einer
     schon belegten Anschrift entsteht? Leer vorbelegt (ADR 0021). Dies ist
     die zweite Stelle, an der ein Haus entsteht, und die wahrscheinlichere:
     die Anschrift steht schon getippt da, gelesen aus dem Vertrag. → ADR 0147 */
  const [anschriftBestaetigt, setAnschriftBestaetigt] = useState(false);
  /* Der Server kennt die Anschrift schon, obwohl dieser Bildschirm sie nicht
     wiedergefunden hat. Grosszuegiger vergleicht er dabei nicht, sondern
     genau wie hier (lib/anschrift.ts); die Absage kommt, wenn der Bestand hier
     noch nicht geladen war oder sich seither geaendert hat. Berichtigt am
     2026-09-30 (#466). Seine Absage `anschrift_belegt` ist eine Rueckfrage und
     kein Abbruch: sie oeffnet dieselbe Warnung mit demselben Haekchen, damit
     der Vermieter hier antworten kann und nicht ins Objektformular muss
     (Issue #291). Gemerkt wird der Name des vorhandenen Objekts, wenn der
     Server ihn nennt. */
  const [belegtLautServer, setBelegtLautServer] = useState<string | null>(null);
  /* Haus, Wohnungswahl und Wohnung: null, solange der Vermieter nicht selbst
     gewaehlt hat. Bis dahin gilt, was der Vorschlag sagt, und das bleibt
     beweglich: nach einer Uebernahme holt die Seite die Vorschlaege der
     uebrigen Vertraege neu, und ein Vertrag derselben Wohnung findet sie dann
     erst (ADR 0213). Was der Vermieter gewaehlt hat, bleibt. */
  const [objektIdGesetzt, setObjektId] = useState<string | null>(null);
  const [wohnungWahlGesetzt, setWohnungWahl] = useState<"neu" | "vorhanden" | null>(null);
  const [einheitIdGesetzt, setEinheitId] = useState<string | null>(null);
  const objektId = objektIdGesetzt ?? vorgeschlagen ?? "";
  /* Die Zusammenlegung ist bestaetigt (ADR 0213, Punkt 5). Leer vorbelegt:
     der Vermieter sieht, was mit dem Vormieter geschieht, und sagt ja. */
  const [zusammenlegungBestaetigt, setZusammenlegungBestaetigt] = useState(false);
  /* Was der Server bei der Uebernahme zur Wohnung gesagt hat, wenn der
     Vorschlag es nicht wusste - etwa weil der Vermieter eine andere Wohnung
     oder einen anderen Beginn gewaehlt hat. Eine Rueckfrage wie
     `anschrift_belegt`, kein Abbruch. */
  const [serverZusammenlegung, setServerZusammenlegung] = useState<{ art: "bestaetigen" | "frueher"; satz: string; fuer: string } | null>(null);
  /* Die Mieterhoehungen zu diesem Vertrag (ADR 0226). Gemerkt wird nur, was
     der Vermieter geaendert hat; alles andere kommt aus dem Vorschlag und
     folgt ihm, wenn er nach einer Uebernahme neu geholt wird. */
  const anpassungen = vorschlag.mietanpassungen ?? [];
  const [anpassungsaenderung, setAnpassungsaenderung] = useState<Record<string, Anpassungsform>>({});
  const anpassungsformen: Record<string, Anpassungsform> = Object.fromEntries(
    anpassungen.map((a) => [briefVon(a), anpassungsaenderung[briefVon(a)] ?? anfangsform(a)]),
  );
  const erhoehungenMit = anpassungen.filter((a) => anpassungsformen[briefVon(a)]?.an).length;

  /* Die weiteren Personen im Vertrag (ADR 0223): vorbelegt aus dem
     Vorschlag, danach gehoeren sie dem Bildschirm. */
  const [weitere, setWeitere] = useState<Personform[]>(() => weiterePersonen(vorschlag.mieter));
  /* Die mitvermieteten Sachen (Issue #96), vorbelegt aus dem Vorschlag.
     Kommt nach einer Antwort ein Vorschlag mit anderer Liste, gleicht
     `sachenNachVorschlag` nur die Sachen ab; alles andere bleibt stehen
     (Durchsicht 2, N1). Abgeglichen wird beim Zeichnen, nicht in einem
     Effekt, damit kein Bild mit der alten Liste dazwischen liegt. */
  const [sachen, setSachen] = useState<Sachenform[] | null>(() => sachenAusVorschlag(vorschlag));
  /* Ein Vertrag ueber eine Garage (ADR 0346, #981): Verbindung und
     Pauschale, aus dem Vorschlag vorbelegt. */
  /* Solange der Vermieter nichts gewaehlt hat, folgt sie dem Vorschlag:
     wird der Vertrag der Wohnung inzwischen uebernommen, wird aus „wartet“
     „verbunden“ (#1322). Abgeleitet beim Zeichnen, nicht in einem Effekt. */
  const [garagenformGesetzt, setGaragenform] = useState<Garagenform | null>(null);
  const garagenform = garagenformGesetzt ?? garagenformAus(vorschlag.garage);
  const [sachenVorher, setSachenVorher] = useState<Sachenform[] | null>(() => sachenAusVorschlag(vorschlag));
  const sachenJetzt = sachenAusVorschlag(vorschlag);
  if ((sachenJetzt?.map((x) => x.schluessel).join("|") ?? null) !== (sachenVorher?.map((x) => x.schluessel).join("|") ?? null)) {
    setSachenVorher(sachenJetzt);
    setSachen(sachenNachVorschlag(sachen, sachenVorher, sachenJetzt));
  }

  /* Der Mieter ist schon ausgezogen, und fuer die Zeit bis dahin kann noch
     etwas offen sein (die Antwort Ja im Fenster, ADR 0223). Dann wird mit dem
     Auszug als Ende uebernommen. Das Nein legt gleich im Fenster ab. */
  const [auszug, setAuszug] = useState<string | null>(null);
  const [auszugUnbekannt, setAuszugUnbekannt] = useState(false);
  const [auszugsfenster, setAuszugsfenster] = useState<Auszugsschritt | null>(null);

  /* Der Vertrag nennt einen anderen Vermieter als das Profil (ADR 0223).
     Seit dem 2026-10-02 fragt ein Fenster in der Mitte, statt dass ein Satz
     unter der Zeile steht (components/abgleich-vermieter.tsx). Es geht von
     selbst auf, einmal je Vertrag und Sitzung: wer "Später" sagt oder den
     frueheren Eigentuemer nennt, bekommt es beim naechsten Neuladen der
     Liste nicht gleich wieder. Die Zeile "Vermieter" fuehrt mit "Klären"
     jederzeit zurueck. */
  const vermieterBefund = vorschlag.befunde.find((b) => b.art === "vertrag_anderer_vermieter") ?? null;
  /* Ob gefragt wird, entscheidet der Server (`vermieter_abgleich`, ADR 0389,
     #910): `unterschied` fragt, `passt` und `bekannt` nicht. Bis zum
     2026-10-22 verglich die Seite selbst mit den Profilnamen und merkte sich
     „Das bin ich“ im Browser. Ohne Abgleich (der Nachbau liefert keinen)
     wird nicht gefragt; der Server schickt ihn immer. */
  const vermieterAbgleich = vorschlag.vermieter_abgleich ?? null;
  const gelesenerVermieter = vermieterAbgleich?.gelesen?.trim() || (typeof felder.vermieter?.wert === "string" ? felder.vermieter.wert.trim() : "");
  const abgleichSchluessel = `hausverwaltung.abgleich.vermieter.${beleg.id}`;
  const fragtNachVermieter = vermieterAbgleich?.ergebnis === "unterschied";
  const [abgleichOffen, setAbgleichOffen] = useState(() => {
    if (!vermieterBefund || gelesenerVermieter === "" || !fragtNachVermieter) return false;
    try {
      return window.sessionStorage.getItem(abgleichSchluessel) === null;
    } catch {
      return true;
    }
  });
  /* Ein Fenster zur Zeit (components/vermieter-warteschlange.ts). */
  const warteschlange = useVermieterwarteschlange();
  /* Bestaetigt nur, was der Server verglichen hat: `passt` oder `bekannt`.
     Bei `null` (keine Profildaten, nichts zu vergleichen) kein Haken
     (Pruefung zu #910). */
  const vermieterBestaetigt = gelesenerVermieter !== "" && (vermieterAbgleich?.ergebnis === "passt" || vermieterAbgleich?.ergebnis === "bekannt");
  const willFenster = abgleichOffen && fragtNachVermieter && !!vermieterBefund?.schluessel && !!vermieterAbgleich;
  useEffect(() => {
    if (willFenster) anstellen(beleg.id);
    else abmelden(beleg.id);
    return () => abmelden(beleg.id);
  }, [willFenster, beleg.id]);

  function abgleichZu() {
    try {
      window.sessionStorage.setItem(abgleichSchluessel, "beantwortet");
    } catch {
      /* Ohne Speicher kommt das Fenster beim naechsten Laden wieder - laestig,
         aber nicht falsch. */
    }
    setAbgleichOffen(false);
  }

  /* Hier stand bis zum 2026-10-12 der Zustand des Kaestchens zur
     Eigentuemergemeinschaft (ADR 0149). Seit ADR 0337 fragt die Pruefseite
     nicht mehr; ein neues Haus ist „noch offen“ (Issue #914). */

  /* Erst nach dem ersten Druck wird gesagt, was fehlt. Vorher stand die
     Liste dauerhaft da, neben einem gesperrten Knopf. → ADR 0160 */
  const [versucht, setVersucht] = useState(false);
  /* Diese Karte hat eben uebernommen. Bis die Seite sie als erledigt
     zusammenfaltet, darf sie nichts mehr als fehlend melden (#655, 1). */
  const [uebernommenHier, setUebernommenHier] = useState(false);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [maengel, setMaengel] = useState<string[]>([]);
  /* Je ersetztem Betrag das Haekchen "seit Vertragsbeginn geaendert" und
     der Tag (ADR 0275, #654). Bis zum 2026-10-05 stand hier die Rueckfrage
     des Servers, `betrag_frage` (ADR 0236). */
  const [betragsaenderungen, setBetragsaenderungen] = useState<Betragsaenderungen>({});
  /* Unter welchen Betraegen „Anders?“ aufgeklappt ist (weitereMoeglichkeiten). */
  const [aufgeklappt, setAufgeklappt] = useState<ReadonlySet<string>>(new Set());

  const haus = (objekte ?? []).find((o) => o.id === objektId) ?? null;
  /* Leer zaehlt wie "keine Folgefrage", aber aus einem anderen Grund: bei
     "keine" ist sie gegenstandslos, bei leer fehlt ihre Grundlage. Gleich in
     lib/modell.ts, `hatZentraleHeizung`. */

  const strasse = wert("objekt_strasse").trim();
  const hausnummer = wert("objekt_hausnummer").trim();
  const plz = wert("objekt_plz").trim();
  /* Alle Objekte des Bestandes an der Anschrift des Vertrags. Zwei oder mehr
     heisst: der Server hat mit Absicht keines vorgeschlagen (die Regel waehlt
     bei Zweifel nicht), und der Vermieter muss es tun. → Issue #286 */
  /* Seit Issue #86 nennt der Server die Kandidaten selbst, mit der Regel aus
     ADR 0228 (Strasse bis auf Lesefehler). Die eigene Suche bleibt fuer den
     Nachbau und fuer einen Vorschlag ohne die Liste. */
  const passende = vorschlag.passende_objekte ?? [];
  const mehrereAnAnschrift = passende.length >= 2
    ? passende.map((p) => (objekte ?? []).find((o) => o.id === p.objekt_id)).filter((o): o is Objekt => o !== undefined)
    : objekteAnAnschrift(objekte ?? [], { strasse, hausnummer, plz });
  /* Vorhanden, wenn der Server eines vorschlaegt ODER mehrere infrage kommen:
     dann steht die Frage "welches?" und nicht "neu?". Sonst neu. Was der
     Vermieter selbst waehlt, gilt vor beidem. */
  /* Seit dem 2026-10-07 auch, wenn der Server ein Haus nur vermutet
     (`objekt_erkennung` nicht sicher, mit Kandidat) oder mehrere nennt: dann
     ist die Frage ebenfalls "welches?", vorgewaehlt wird aber keines (ADR
     0294, Issue #729 Punkt 2). Bis dahin stand dort "Ein neues Objekt", und
     wer nicht hinsah, legte ein Haus doppelt an. */
  const erkennung = vorschlag.objekt_erkennung ?? null;
  const vermutet = !vorgeschlagen && erkennung?.antwort === "nicht_sicher" ? erkennung.kandidat : null;
  const hausWahl: "vorhanden" | "neu" =
    hausWahlGesetzt ?? (vorgeschlagen || mehrereAnAnschrift.length >= 2 || vermutet || erkennung?.antwort === "mehrere" ? "vorhanden" : "neu");
  const {
    wohnungWahl, einheitId, vorgeschlageneWohnung, zusammenlegung, auswahlSchluessel, vomServer,
    brauchtBestaetigung, alsFrueher, ueberschneidung,
  } = wohnungsfrage({
    hausWahl, objektId, vorgeschlagen, einheitVorschlag,
    wohnungWahlGesetzt, einheitIdGesetzt,
    beginn: wert("beginn"), ende: wert("ende"),
    beginnGelesen: anfang.beginn ?? "", endeGelesen: anfang.ende ?? "",
    serverZusammenlegung,
    erkennung: vorschlag.einheit_erkennung ?? null,
  });
  /* Ein Garagenvertrag: eine neue Einheit mit der Nutzung Garage, oder eine
     vorhandene Garage, oder der Vorschlag nennt ihn so (ADR 0346). Nur dann
     schickt die Uebernahme `garage`; sonst weist der Server es ab. */
  /* Der Vertrag ist als Garagenvertrag gelesen (der Server schickt dann
     `garage`), oder als Garage eingetragen (#1322). */
  const garageGelesen = Boolean(vorschlag.garage) || wert("nutzungsart") === "garage";
  const istGaragenvertrag = wohnungWahl === "neu"
    ? wert("nutzungsart") === "garage"
    : (haus?.einheiten.find((x) => x.id === einheitId)?.nutzungsart === "garage") || (einheitId === "" && Boolean(vorschlag.garage));
  /* Die vermutete Einheit (nicht sicher, mit Kandidat) und die Kandidaten
     bei mehreren, fuer die Auswahl unten (#740). */
  const einheitErkennung = vorschlag.einheit_erkennung && objektId === vorgeschlagen && !einheitVorschlag ? vorschlag.einheit_erkennung : null;
  const vermuteteEinheit = einheitErkennung?.antwort === "nicht_sicher" ? einheitErkennung.kandidat : null;
  const einheitKandidaten = einheitErkennung?.antwort === "mehrere" ? einheitErkennung.kandidaten : vermuteteEinheit ? [vermuteteEinheit] : [];
  const vorname = wert("mieter_vorname").trim();
  const nachname = wert("mieter_nachname").trim();
  const beginn = wert("beginn").trim();
  const kaltmiete = centAus(wert("kaltmiete_cent"));

  /* **Was die Uebernahme verlangt, steht an einer Stelle.** Aus dieser Liste
     kommen beide: der Satz, der nach dem ersten Druck sagt, was fehlt, und
     das Sternchen am Feld. Bis zum 2026-09-23 standen sie an zwei Stellen und
     liefen auseinander: Wohnflaeche und Personenzahl sperrten den Knopf, trugen
     aber kein Sternchen, und die Legende "* Pflichtfeld" stimmte nicht mehr
     (Issue #338).

     Verlangt wird, was ein Mietverhaeltnis und seine Einheit ausmacht. Die
     Verteilerschluessel gehoeren seit ADR 0183 nicht mehr dazu: die
     Wohnflaeche steht in vielen Vertraegen nicht (Issue #337), und die
     Personenzahl bei Einzug sagt nichts darueber, wer heute dort wohnt - wer
     2013 zu zweit eingezogen ist, kann heute allein dort leben (Durchsicht
     von #362). Beide werden gebraucht, wenn nach ihnen verteilt wird. */
  const leer = (feld: string) => wert(feld).trim() === "";
  const pflichtangaben: { felder: string[]; gilt: boolean; satz: string; kurz: string }[] = [
    { felder: ["beginn"], gilt: true, satz: "Der Mietbeginn fehlt. Ohne ihn entsteht kein Mietverhältnis — bitte oben eintragen.", kurz: "Mietbeginn" },
    { felder: ["mieter_vorname", "mieter_nachname"], gilt: true, satz: "Vor- oder Nachname des Hauptmieters fehlt — bitte oben eintragen.", kurz: "Name des Hauptmieters" },
    { felder: ["objekt_strasse", "objekt_hausnummer", "objekt_plz", "objekt_ort"], gilt: hausWahl === "neu", satz: "Die Anschrift des neuen Objekts ist unvollständig.", kurz: "Anschrift des Objekts" },
    { felder: ["einheit_bezeichnung"], gilt: wohnungWahl === "neu", satz: "Die Einheit braucht eine Bezeichnung.", kurz: "Bezeichnung der Einheit" },
    /* Seit dem 2026-10-13 (#937, Nico): ohne Vorwahl, gewaehlt wird vor
       der Uebernahme, wie beim Abrechnungsprinzip (ADR 0348). Nur bei einer
       neuen Einheit: eine vorhandene hat ihre Nutzung schon. */
    { felder: ["nutzungsart"], gilt: wohnungWahl === "neu", satz: NUTZUNG_FEHLT, kurz: "Nutzung" },
  ];
  const pflichtfelder = new Set(pflichtangaben.filter((p) => p.gilt).flatMap((p) => p.felder));
  const istPflicht = (feld: string) => pflichtfelder.has(feld);

  /* Was vor dem Abschicken sichtbar fehlt. Der Server prueft dasselbe noch
     einmal und nennt alle Maengel auf einmal; hier steht, was der Vermieter
     ohne Abschicken sehen kann. Seit ADR 0117 ist jede dieser Angaben auch
     hier zu beheben - vorher verwies der Satz zum Mietbeginn auf einen
     Schritt, der erst nach der Uebernahme kommt. */
  /* Die kurzen Namen dessen, was fehlt - fuer den Kasten oben. */
  const pflichtFehlt: string[] = pflichtangaben
    .filter((p) => p.gilt && p.felder.some(leer))
    .map((p) => p.kurz);
  if (hausWahl === "vorhanden" && !haus) pflichtFehlt.push("Objekt");
  /* Die Einheit gehoert zur Speicherpflicht, solange sie nicht feststeht
     (ADR 0318, Punkt 2). Bis zum 2026-10-08 stand "Alle Pflichtangaben sind
     da", obwohl "Eine vorhandene Einheit" ohne Wahl gewaehlt war (#740). */
  if (hausWahl === "vorhanden" && haus && wohnungWahl === "vorhanden" && !einheitId) pflichtFehlt.push("Einheit");
  /* Dieselben, mit dem Ort ihres Feldes auf dieser Karte: im Kasten oben ist
     jedes ein Knopf, der dorthin springt (components/sprung.tsx). */
  const sprungziel = (feld: string) => `[data-sprungziel~="${beleg.id}:${feld}"]`;
  const pflichtSprung: Sprungziel[] = [
    ...pflichtangaben
      .filter((p) => p.gilt && p.felder.some(leer))
      .map((p) => {
        const feld = p.felder.find(leer) ?? p.felder[0];
        return { kurz: p.kurz, ziel: sprungziel(feld), stelle: stelleImVertrag(feld) };
      }),
    /* Darueberfahren zeigt die Stelle im Vertrag (#935, Notiz 12): das
       Objekt an der Anschrift, die Einheit an der Lage. */
    ...(hausWahl === "vorhanden" && !haus ? [{ kurz: "Objekt", ziel: sprungziel("objekt"), stelle: stelleImVertrag("objekt") }] : []),
    ...(hausWahl === "vorhanden" && haus && wohnungWahl === "vorhanden" && !einheitId ? [{ kurz: "Einheit", ziel: sprungziel("einheit"), stelle: stelleImVertrag("einheit") }] : []),
  ];

  const fehltVorher: string[] = pflichtangaben
    .filter((p) => p.gilt && p.felder.some(leer))
    .map((p) => p.satz);
  /* Ein Betrag, der dasteht, aber nicht lesbar ist („612,345“, „12.5“),
     haelt die Uebernahme an, statt still als leer zu gelten (#1178, Punkt 6).
     PLATZHALTER fuer den Satz. */
  for (const [feld, name] of [
    ["kaltmiete_cent", "Kaltmiete"],
    ["vorauszahlung_betriebskosten_cent", "Vorauszahlung Betriebskosten"],
    ["vorauszahlung_heizkosten_cent", "Vorauszahlung Heizkosten"],
    ["kaution_cent", "Kaution"],
  ] as const) {
    if (leer(feld) || centAus(wert(feld)) !== null) continue;
    pflichtFehlt.push(`${name} (nicht lesbar)`);
    pflichtSprung.push({ kurz: `${name} (nicht lesbar)`, ziel: sprungziel(feld), stelle: stelleImVertrag(feld) });
    fehltVorher.push(`${name}: Der Betrag ist so nicht lesbar.`);
  }
  if (hausWahl === "vorhanden" && !haus) fehltVorher.push("Bitte ein Objekt wählen.");
  /* Steht an der getippten Anschrift schon ein Haus? Dann ist ein neues fast
     immer ein Versehen - und der Objektvorschlag hat es nicht gefunden, weil
     der Vertrag die Anschrift anders schreibt. Verglichen wird wie im
     Objektformular: getrimmt, ohne Gross- und Kleinschreibung. → ADR 0147 */
  /* Nach der eigenen Uebernahme nicht mehr: dann ist die Liste der Objekte
     neu geladen und enthaelt das Objekt, das diese Karte eben angelegt hat,
     und die Karte fand ihr eigenes Haus als "steht bereits" (#655, 1). */
  const schonDa = hausWahl !== "neu" || uebernommenHier ? null : (objekte ?? []).find((o) => {
    const teil = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
    return strasse.trim() !== "" && hausnummer.trim() !== "" && plz.trim() !== ""
      && teil(o.strasse) === teil(strasse)
      && teil(o.hausnummer) === teil(hausnummer)
      && teil(o.plz) === teil(plz);
  }) ?? null;
  /* Beide Quellen zaehlen: was dieser Bildschirm findet und was der Server
     zurueckgemeldet hat. Der Name kommt von dem, der ihn kennt. */
  const belegtVon = hausWahl !== "neu" || uebernommenHier ? null : (schonDa?.bezeichnung ?? belegtLautServer);
  if (belegtVon !== null && !anschriftBestaetigt) {
    fehltVorher.push(
      belegtVon
        ? `An dieser Anschrift steht bereits „${belegtVon}“. Bitte unten bestätigen oder das vorhandene Objekt wählen.`
        : "An dieser Anschrift steht bereits ein Objekt. Bitte unten bestätigen oder das vorhandene Objekt wählen.",
    );
  }
  if (wohnungWahl === "vorhanden" && !einheitId) fehltVorher.push("Bitte eine Einheit wählen.");
  if (brauchtBestaetigung && !zusammenlegungBestaetigt) {
    fehltVorher.push("Bitte bestätigen Sie unten die Zusammenlegung mit dem bisherigen Mietverhältnis, oder trennen Sie.");
  }
  fehltVorher.push(...anpassungsmaengel(anpassungen, anpassungsformen));
  const personFehlt = personenmaengel(weitere);
  fehltVorher.push(...personFehlt);
  if (personFehlt.length > 0) pflichtFehlt.push("Namen weiterer Personen");
  if (ueberschneidung) {
    fehltVorher.push("Der Vertrag überschneidet sich mit einem Mietverhältnis dieser Einheit. Bitte prüfen Sie den Mietbeginn, oder trennen Sie.");
  }
  for (const x of sachen ?? []) {
    if (x.betrag.trim() !== "" && centAus(x.betrag) === null) {
      fehltVorher.push(`${sachenname(x)}: „${x.betrag}“ ist kein Betrag. Beispiel: 80,00.`);
    }
  }
  /* Welche gelesenen Betraege der Vermieter ersetzt hat, nach der Regel des
     Servers. Die gelesenen sind die, mit denen das Formular begann. */
  const ersetzt = ersetzteBetraege(formulareingabe(), {
    kaltmiete_cent: centAus(anfang.kaltmiete_cent ?? ""),
    vorauszahlung_betriebskosten_cent: centAus(anfang.vorauszahlung_betriebskosten_cent ?? ""),
    vorauszahlung_heizkosten_cent: centAus(anfang.vorauszahlung_heizkosten_cent ?? ""),
  });
  fehltVorher.push(...betragsmaengel(ersetzt, betragsaenderungen));


  /* Ein leeres Postleitzahlfeld neben einem gelesenen Ort: nachschlagen. Nur
     wenn der Ort genau eine hat - sonst waere die Zahl geraten, und eine
     falsche Postleitzahl bemerkt niemand mehr (lib/beleg/vertragsangaben.ts
     raeumt aus demselben Grund eine Zahl weg, die nicht bei der Anschrift
     stand). Der Vermieter erfaehrt unter den Feldern, woher sie kommt. */
  useEffect(() => {
    let aktiv = true;
    const ort = werte.objekt_ort?.trim() ?? "";
    const plz = werte.objekt_plz?.trim() ?? "";
    if (ort === "" || nachgeschlagen.current === ort) return;
    if (plz !== "" && plz !== plzVonUns.current) return;
    nachgeschlagen.current = ort;
    postleitzahlZuOrt(ort).then((gefunden) => {
      if (!aktiv || !gefunden || gefunden === plz) return;
      plzVonUns.current = gefunden;
      setPlzErgaenzt(true);
      setWerte((w) => ({ ...w, objekt_plz: gefunden }));
    });
    return () => {
      aktiv = false;
    };
  }, [werte.objekt_ort, werte.objekt_plz]);

  /* Beim Tippen dasselbe in beide Richtungen, wie im Objektformular. */
  async function plzGetippt(e: { target: { value: string } }) {
    const neu = e.target.value;
    setWerte((w) => ({ ...w, objekt_plz: neu }));
    setPlzErgaenzt(false);
    plzVonUns.current = "";
    const ort = werte.objekt_ort?.trim() ?? "";
    if (ort !== "" && ort !== ortVonUns.current) return;
    if (!/^\d{5}$/.test(neu.trim())) return;
    const gefunden = (await ortZuPostleitzahl(neu)) ?? "";
    ortVonUns.current = gefunden;
    setWerte((w) => ({ ...w, objekt_ort: gefunden }));
  }

  function ortGetippt(e: { target: { value: string } }) {
    ortVonUns.current = "";
    setWerte((w) => ({ ...w, objekt_ort: e.target.value }));
  }

  function eingabe(): Uebernahmeeingabe {
    const ohneAngaben = formulareingabe();
    /* "Seit Vertragsbeginn geaendert", nur vollstaendig und nur zu Betraegen,
       die jetzt ersetzt sind (ADR 0275). Ohne Angabe ein Lesefehler. */
    const ueberschrieben = mitzuschickendeAngaben(ersetzt, betragsaenderungen);
    const mitAngaben = ueberschrieben ? { ...ohneAngaben, ueberschrieben } : ohneAngaben;
    /* Welche Haeuser die Seite beim Laden kannte (#1395, ADR 0416). */
    return bekannteObjekte ? { ...mitAngaben, bekannte_objekte: bekannteObjekte } : mitAngaben;
  }

  function formulareingabe(): Uebernahmeeingabe {
    return uebernahmeeingabe({
      felder, werte, gemeinsam, unbefristet, auszug, auszugUnbekannt, hausWahl, objektId, wohnungWahl, einheitId,
      anschriftBestaetigt, weitere,
      /* Nur, wenn der Vermieter das Kaestchen gesetzt hat - nie von selbst
         (ADR 0213, Punkt 5). */
      zusammenlegungBestaetigt: brauchtBestaetigung && zusammenlegungBestaetigt,
      sachen,
      ...(istGaragenvertrag ? { garage: garageneingabe(garagenform) } : {}),
      /* Die angehakten Mieterhoehungen, wie sie im Formular stehen. Ohne
         diese Liste entsteht aus keinem Schreiben eine Stufe (ADR 0226). */
      mietanpassungen: anpassungen.length > 0 ? bestaetigungen(anpassungen, anpassungsformen) : null,
      /* Dieser Bildschirm ist das Ansehen: wer hier uebernimmt, hat die Werte
         vor sich gehabt (ADR 0206, #390). */
      angesehen: true,
    });
  }

  /* Was noch nicht klar ist. Seit ADR 0477 fragt das Uebernehmen dazu
     nicht mehr nach (bis zum 2026-11-09 die Rueckfrage aus ADR 0274). Was nur unsicher gelesen ist, zaehlt nicht mit (#744). */
  const zuPruefen = () => sichtbareZeilen.filter((g) => g.z.eingabe && anzeigewert(g) !== null && !istKlar(g, befundeDer(g)) && !nurUnsicher(g)).length;

  async function uebernehmen() {
    setVersucht(true);
    if (laeuft) return;
    /* Erst pruefen, dann senden. Was fehlt, steht unten im Kasten. */
    if (fehltVorher.length > 0) {
      /* Zum ersten, was fehlt. Bis zum 2026-10-07 stand hier ein Sprung zu
         `[name="beginn"]`, das es auf der Karte nicht gibt. */
      if (pflichtSprung[0]) springe(pflichtSprung[0].ziel);
      return;
    }
    setFehler(null);
    setMaengel([]);
    setLaeuft(true);
    try {
      const u = await api().vertragUebernehmen(beleg.id, eingabe());
      setUebernommenHier(true);
      onUebernommen(u);
    } catch (f) {
      /* `betrag_frage` kommt seit ADR 0275 nicht mehr (#654). */
      if (auszug && f instanceof ApiFehler && (f.code === "auszug_frage" || f.code === "frueherer_vertrag")) {
        /* Mit Auszug fragt oder legt ab das Fenster, nicht der Kasten zur
           Wohnung: der Server hat den Auszug anders gewertet als beim Fragen,
           etwa weil inzwischen ein neuer Tag ist (ADR 0223). */
        setAuszugsfenster({ schritt: f.code === "auszug_frage" ? "frage" : "ablegen", datum: auszug, satz: f.message });
      } else if (f instanceof ApiFehler && (f.code === "zusammenlegung_unbestaetigt" || f.code === "frueherer_vertrag")) {
        /* Der Server hat eine Zusammenlegung gefunden, die der Vorschlag
           nicht kannte: eine andere Wohnung, ein berichtigter Beginn. Seine
           Rueckfrage steht dann im selben Kasten wie die aus dem Vorschlag,
           mit Kaestchen oder mit dem Weg zum Ablegen (ADR 0213). */
        setServerZusammenlegung({ art: f.code === "frueherer_vertrag" ? "frueher" : "bestaetigen", satz: f.message, fuer: auswahlSchluessel });
        setZusammenlegungBestaetigt(false);
      } else if (f instanceof ApiFehler && f.code === "anschrift_belegt") {
        /* Kein roter Satz mit Verweis auf einen anderen Bildschirm: die
           Warnung mit dem Haekchen erscheint hier, und der naechste Druck
           geht mit der Bestaetigung hinaus. Den Namen des vorhandenen
           Objekts nennt der Server nur im Satz, in Anfuehrungszeichen. */
        const name = /"([^"]+)"/.exec(f.message)?.[1] ?? /„([^“]+)“/.exec(f.message)?.[1] ?? "";
        setBelegtLautServer(name);
        setAnschriftBestaetigt(false);
      } else if (f instanceof ApiFehler && f.code === "zustand_unmoeglich" && (f.daten as { stehen_geblieben?: unknown } | undefined)?.stehen_geblieben) {
        /* Gescheitert, und der Rueckweg liess etwas stehen: ein neues Objekt
           oder Schreiben darunter (ADR 0226, Issue #472). Der Satz des
           Servers sagt, was und was zu tun ist. Die Seite laedt neu, damit
           das stehengebliebene Objekt in der Auswahl steht - "Uebernehmen
           Sie den Vertrag noch einmal in dieses Objekt". */
        setFehler(f.message);
        setMaengel([]);
        void onNeuLaden();
      } else if (f instanceof ApiFehler) {
        setFehler(f.message);
        setMaengel(f.maengel ?? []);
      } else {
        setFehler("Unerwarteter Fehler.");
      }
      setLaeuft(false);
    }
  }

  /* Ein aelterer Vertrag, dessen Nachfolger schon vor dem Stichtag einzog,
     wird abgelegt statt uebernommen: es entsteht kein Mietverhaeltnis, und
     der Vertrag bleibt als frueherer an der Wohnung (ADR 0213, Punkt 4). Ob
     das zutrifft, rechnet der Server selbst nach. */
  async function ablegen() {
    if (laeuft) return;
    /* Mit Auszug legt das Fenster ab: es nennt den Auszug, und der Server
       kann dort noch einmal fragen (ADR 0223). */
    if (auszug) {
      setAuszugsfenster({ schritt: "ablegen", datum: auszug, satz: vomServer?.satz ?? zusammenlegung?.satz ?? "" });
      return;
    }
    setFehler(null);
    setMaengel([]);
    setLaeuft(true);
    try {
      const a = await api().vertragFrueherAblegen(beleg.id, { objekt_id: objektId, einheit_id: einheitId, beginn });
      onAbgelegt(a);
    } catch (f) {
      setFehler(f instanceof ApiFehler ? f.message : "Unerwarteter Fehler.");
      setLaeuft(false);
    }
  }

  /* Was zum Ablegen mit Auszug mitgeht: Haus und Wohnung nur, wenn
     vorhandene gewaehlt sind - ein neues Haus entsteht beim Ablegen nicht.
     Ohne beides legt der Server trotzdem ab (ADR 0223). */
  const ablageBeimAuszug = {
    objekt_id: hausWahl === "vorhanden" && haus ? objektId : null,
    einheit_id: hausWahl === "vorhanden" && haus && wohnungWahl === "vorhanden" && einheitId ? einheitId : null,
    beginn: beginn || null,
  };

  /* Getrennt: der Vertrag bekommt eine eigene, neue Wohnung, und von der
     Zusammenlegung bleibt nichts. Das Haus waehlt der Vermieter oben. */
  function trennen() {
    setWohnungWahl("neu");
    setEinheitId(null);
    setZusammenlegungBestaetigt(false);
  }

  /* Das Feld einer gelesenen Zeile. Zusammengesetzte Zeilen - Anschrift und
     Hauptmieter - bekommen ihre Teilfelder nebeneinander; sie teilen eine
     Fundstelle, und die Marke darunter gilt fuer den ganzen Block (ADR 0092). */
  /* Unter einem ersetzten Betrag das Haekchen "seit Vertragsbeginn
     geaendert" (ADR 0275, #654). Nur, wenn die Regel des Servers ihn als
     ersetzt zaehlt. */
  /* Was unter einem Betrag sonst noch einstellbar ist, zugeklappt hinter
     „Anders?“ (Nico, 2026-10-28: „so viel Text und Möglichkeiten in diesem
     kleinen Feld“). Zugeklappt steht nur, was gelesen war. Offen von selbst,
     wenn eine der Moeglichkeiten schon gewaehlt ist. Fragt die Seite nach
     dem gemeinsamen Betrag (`mussBestaetigtWerden`), bleibt sein Haekchen
     stehen, denn es ist die Frage selbst; dann klappt nur die Aenderung
     seit Vertragsbeginn zu. */
  function weitereMoeglichkeiten(name: string, mitGemeinsam: boolean) {
    const frage = ersetzt.find((f) => f.feld === name);
    const geaendert = frage ? betragsaenderungen[frage.feld]?.geaendert === true : false;
    const gemeinsamHaken = mitGemeinsam ? (
      <Kontrollkaestchen
        className="mt-a2"
        beschriftung="Betriebs- und Heizkosten in einem Betrag"
        checked={gemeinsam}
        onChange={(e) => gemeinsamSetzen(e.target.checked)}
      />
    ) : null;
    /* Das Haekchen „in einem Betrag“ steht immer da, nicht hinter
       „Anders?“ (Testlauf 2026-11-02, Notiz 11: „warum kann ich hier nicht
       Betriebs & Heizkosten zusammenlegen. Das soll immer so sein.“).
       Zugeklappt bleibt nur die Aenderung seit Vertragsbeginn. */
    const offen = aufgeklappt.has(name) || geaendert;
    if (offen) return <>{gemeinsamHaken}{betragGeaendert(name)}</>;
    const zuklappbar = frage !== undefined;
    return (
      <>
        {gemeinsamHaken}
        {zuklappbar ? (
          <p className="mt-a2 text-klein text-text/60">
            {frage ? <>Gelesen war <span className="zahlen">{betragEur(frage.gelesen_cent)}</span>. </> : null}
            <Textknopf onClick={() => setAufgeklappt((a) => new Set(a).add(name))} kompakt className="text-klein">
              Anders?
            </Textknopf>
          </p>
        ) : null}
      </>
    );
  }

  function betragGeaendert(name: string) {
    const frage = ersetzt.find((f) => f.feld === name);
    if (!frage) return null;
    return (
      <BetragGeaendert
        frage={frage}
        wahl={betragsaenderungen[frage.feld]}
        versucht={versucht}
        onWahl={(w) => setBetragsaenderungen((alt) => ({ ...alt, [frage.feld]: w }))}
      />
    );
  }

  function feldFuer(g: Gelesen) {
    const z = g.z;
    const name = z.felder[0];
    switch (z.eingabe) {
      case "anschrift":
        /* Ist das Objekt gewaehlt, gilt seine Anschrift. Ist es nur
           vermutet, steht die Frage hier und nicht erst unter „Zuordnung“
           (Nico, 2026-10-28: „Erst ganz unten kann ich sagen, ob es das
           gleiche Objekt ist, das ist verwirrend“). Beide Male fuehrt
           „Neues Objekt“ zu den Feldern, an denen sich die Anschrift
           aendern laesst. */
        if (hausWahl === "vorhanden") {
          const vermutetesObjekt = !haus && vermutet ? (objekte ?? []).find((o) => o.id === vermutet) ?? null : null;
          const objektWaehlen = (id: string | null) => {
            if (id === null) setHausWahl("neu");
            else { setHausWahl("vorhanden"); setObjektId(id); }
            setEinheitId(null);
            setZusammenlegungBestaetigt(false);
          };
          return (
            <>
              <Lesezeile beschriftung={z.beschriftung} wert={g.wert} />
              {/* Grau statt orange und zwei gleich schwere Knoepfe (Nico,
                  2026-10-29, Variante A): die Marke „prüfen“ sagt schon, dass
                  hier etwas zu tun ist; ein oranger Satz, ein dunkler Knopf
                  und ein Textlink darunter sagten es dreimal. */}
              <p className="mt-a1 text-klein text-text/60">
                {haus
                  ? "Übernommen wird die Anschrift des gewählten Objekts."
                  : vermutetesObjekt
                    ? erkennung?.satz ?? "Die Anschrift ähnelt einem Ihrer Objekte."
                    : "Wählen Sie unter „Zuordnung“, welches Objekt gemeint ist."}
              </p>
              <div className="mt-a2 flex flex-wrap items-center gap-a3">
                {vermutetesObjekt ? (
                  <Knopf art="sekundaer" onClick={() => objektWaehlen(vermutetesObjekt.id)}>
                    „{vermutetesObjekt.bezeichnung}“ wählen
                  </Knopf>
                ) : null}
                <Knopf art="sekundaer" onClick={() => objektWaehlen(null)}>
                  Neues Objekt
                </Knopf>
              </div>
            </>
          );
        }
        return (
          <div className="flex flex-col gap-a3">
            {/* Eine Lesung, eine Pille: am ersten Feld, das „prüfen“ traegt
                (Pruefung zu #1375); die uebrigen tragen nur den Rahmen. */}
            <div className="grid gap-a3 tablet:grid-cols-[1fr_120px]">
              <PilleImFeld.Provider value={pilleAn(g, ANSCHRIFT, "objekt_strasse")}>
                <Feld beschriftung="Straße" pflicht={istPflicht("objekt_strasse")} value={wert("objekt_strasse")} ton={tonFuer(g, "objekt_strasse")} onChange={setzen("objekt_strasse")} />
              </PilleImFeld.Provider>
              <PilleImFeld.Provider value={pilleAn(g, ANSCHRIFT, "objekt_hausnummer")}>
                <Feld beschriftung="Hausnummer" pflicht={istPflicht("objekt_hausnummer")} value={wert("objekt_hausnummer")} ton={tonFuer(g, "objekt_hausnummer")} onChange={setzen("objekt_hausnummer")} />
              </PilleImFeld.Provider>
            </div>
            <div className="grid gap-a3 tablet:grid-cols-[120px_1fr]">
              <PilleImFeld.Provider value={pilleAn(g, ANSCHRIFT, "objekt_plz")}>
                <Feld beschriftung="Postleitzahl" pflicht={istPflicht("objekt_plz")} inputMode="numeric" value={wert("objekt_plz")} ton={tonFuer(g, "objekt_plz")} onChange={plzGetippt} />
              </PilleImFeld.Provider>
              <PilleImFeld.Provider value={pilleAn(g, ANSCHRIFT, "objekt_ort")}>
                <Feld beschriftung="Ort" pflicht={istPflicht("objekt_ort")} value={wert("objekt_ort")} ton={tonFuer(g, "objekt_ort")} onChange={ortGetippt} />
              </PilleImFeld.Provider>
            </div>
            {/* Die Postleitzahl eines anderen Vertrags derselben Anschrift
                (ADR 0390, #911): ein Knopf neben dem leeren Feld, nie still
                eingetragen. Knapp, mit Nico am 2026-10-23 abgestimmt. */}
            {felder.objekt_plz?.vorschlag_aus_dokument && wert("objekt_plz").trim() === "" ? (
              <div>
                <Knopf
                  art="sekundaer"
                  groesse="klein"
                  className="px-a3 text-klein"
                  title={felder.objekt_plz.vorschlag_aus_dokument.satz}
                  /* Derselbe Weg wie getippt: der Ort kommt mit, und ein
                     ergaenzter Satz faellt weg. */
                  onClick={() => void plzGetippt({ target: { value: felder.objekt_plz!.vorschlag_aus_dokument!.wert } })}
                >
                  {felder.objekt_plz.vorschlag_aus_dokument.wert} übernehmen
                </Knopf>
              </div>
            ) : null}
            {plzErgaenzt ? (
              <p className="text-klein text-text/60">
                Die Postleitzahl ist aus dem Ort ergänzt, nicht aus dem Vertrag
                gelesen. Bitte prüfen Sie sie.
              </p>
            ) : null}
            {/* Die Mehrheit der Dokumente desselben Hauses liest die Strasse
                anders (ADR 0235, Punkt 6). Angeboten, nie still eingetragen,
                und nur, solange im Feld noch steht, was gelesen wurde. */}
            {mehrheit && wert("objekt_strasse").trim() === mehrheit.gelesen.trim() ? (
              <p className="text-klein text-taupe">
                {mehrheit.satz}{" "}
                <Textknopf onClick={() => setzen("objekt_strasse")({ target: { value: mehrheit.vorschlag } })} kompakt className="text-klein">
                  „{mehrheit.vorschlag}“ übernehmen
                </Textknopf>
              </p>
            ) : null}
          </div>
        );
      case "name":
        /* Die Beschriftungen nennen den Hauptmieter und nicht nur "Vorname".

           Jede andere Zeile reicht `z.beschriftung` an ihr Feld weiter; dieser
           Zweig teilt eine Zeile auf zwei Felder auf und liess sie dabei
           fallen. Auf dem Bildschirm standen dann zwei Namensfelder ohne
           jeden Hinweis, wessen Name darin steht - zwischen der Anschrift des
           Objekts darueber und den Betraegen darunter. Rueckmeldung des
           Projektinhabers vom 2026-09-22, mit Bildschirmfoto.

           Der Wortlaut folgt dem Katalog oben ("Hauptmieter") und der
           Erfassungsmaske (`mietverhaeltnisse-erfassung.tsx`, "Vorname des
           Hauptmieters"). "Hauptmieter" und nicht "Mieter": die Zeile
           darunter zaehlt die Mieter laut Vertrag, und zwei Zeilen, die
           dasselbe Wort tragen, sagen nicht, welche welche ist.

           Die Beschriftung steht am Feld und nicht als Ueberschrift darueber:
           eine Vorlesehilfe liest das Feld mit seiner eigenen Beschriftung
           vor, eine Ueberschrift daneben nicht. */
        return (
          <div className="grid gap-a3 tablet:grid-cols-2">
            {/* Eine Lesung, eine Pille (Pruefung zu #1375). */}
            <PilleImFeld.Provider value={pilleAn(g, NAME, "mieter_vorname")}>
              <Feld beschriftung="Vorname des Hauptmieters" pflicht={istPflicht("mieter_vorname")} value={wert("mieter_vorname")} ton={tonFuer(g, "mieter_vorname")} onChange={setzen("mieter_vorname")} />
            </PilleImFeld.Provider>
            <PilleImFeld.Provider value={pilleAn(g, NAME, "mieter_nachname")}>
              <Feld beschriftung="Nachname des Hauptmieters" pflicht={istPflicht("mieter_nachname")} value={wert("mieter_nachname")} ton={tonFuer(g, "mieter_nachname")} onChange={setzen("mieter_nachname")} />
            </PilleImFeld.Provider>
          </div>
        );
      case "janein": {
        /* Ja oder Nein, und die Zeile des Vertrags, aus der das Nein
           stammt (ADR 0487, #1651). Einen Rahmen gibt es nicht: die Probe
           liest den Text, nicht die Bloecke. */
        const stelle = vorschlag.felder[name]?.textstelle;
        return (
          <>
            <Liste
              beschriftung={z.beschriftung}
              moeglichkeiten={JA_NEIN}
              value={wert(name)} ton={tonFuer(g, name)}
              onChange={setzen(name)}
            />
            {stelle ? (
              <p className="mt-a1 text-klein text-text/60">
                <span title={stelle.zeile}>Seite <span className="zahlen">{stelle.seite}</span></span>
              </p>
            ) : null}
          </>
        );
      }
      case "nutzungsart":
        /* Leer ohne Vorwahl (#937): „Nutzung wählen“ steht nur, solange nichts
           gewaehlt ist. Wie jedes Pflichtfeld hier: Stern am Feld, der Satz
           steht nach dem ersten Druck im Kasten, nicht noch einmal am Feld. */
        return (
          <Liste
            beschriftung={z.beschriftung}
            pflicht={istPflicht(name)}
            moeglichkeiten={[...(wert(name) === "" ? [{ wert: "", text: "Nutzung wählen" }] : []), ...NUTZUNGSARTEN]}
            value={wert(name)} ton={tonFuer(g, name)}
            onChange={setzen(name)}
          />
        );
      case "betrag":
        /* Die Vorauszahlung der Betriebskosten traegt den Schalter fuer den
           gemeinsamen Betrag: er gehoert an das Feld, in dem der Betrag dann
           steht, nicht an das, was verschwindet. */
        if (name === "vorauszahlung_betriebskosten_cent") {
          return (
            <>
              <Feld
                beschriftung={gemeinsam ? "Vorauszahlung Betriebs- und Heizkosten" : z.beschriftung}
                inputMode="decimal"
                einheit="€"
                value={wert(name)} ton={tonFuer(g, name)}
                onChange={setzen(name)}
              />
              {zurWahl(name)}
              {weitereMoeglichkeiten(name, true)}
              {wegfallSatz}
              {markKnopf(name)}
            </>
          );
        }
        /* Die Kaution in Mark (Issue #315). Der Server hat umgerechnet; hier
           steht beides nebeneinander, und das Feld bleibt leer, bis der
           Vermieter den Betrag uebernimmt. Automatisch eingetragen waere die
           Umrechnung eine stille Behauptung (ADR 0084). */
        if (name === "kaution_cent") {
          const k = felder.kaution_cent;
          const umgerechnet = k?.aus_dm_pfennig != null && k.rechnerisch != null ? k.rechnerisch : null;
          const alsEingabe = umgerechnet === null ? "" : bildschirmwert("betrag", { ...k, wert: umgerechnet });
          return (
            <>
              <Feld beschriftung={z.beschriftung} inputMode="decimal" einheit="€" value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />
              {zurWahl(name)}
              {umgerechnet !== null && k?.aus_dm_pfennig != null ? (
                <div className="mt-a2 flex flex-col gap-a2">
                  <p className="text-klein text-text/60">
                    Im Vertrag steht die Kaution in Mark: {betrag(k.aus_dm_pfennig)} DM. Zum amtlichen
                    Kurs von 1,95583 DM je Euro sind das {betragEur(umgerechnet)}.
                  </p>
                  {wert(name) !== alsEingabe ? (
                    <Textknopf onClick={() => setzen(name)({ target: { value: alsEingabe } })}>
                      {betragEur(umgerechnet)} übernehmen
                    </Textknopf>
                  ) : null}
                </div>
              ) : null}
            </>
          );
        }
        return (
          <>
            <Feld beschriftung={z.beschriftung} inputMode="decimal" einheit="€" value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />
            {zurWahl(name)}
            {markKnopf(name)}
            {weitereMoeglichkeiten(name, false)}
          </>
        );
      /* Das Sternchen kommt aus `pflichtangaben`, derselben Liste, die den
         Knopf sperrt (Issue #338). */
      case "flaeche":
        return <Feld beschriftung={z.beschriftung} pflicht={istPflicht(name)} inputMode="decimal" einheit="m²" value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />;
      case "zahl":
        return <Feld beschriftung={z.beschriftung} pflicht={istPflicht(name)} inputMode="numeric" value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />;
      case "datum":
        /* Beim Mietende das Kaestchen "Unbefristet" aus `befristung` (ADR
           0219, #465): gesetzt, gibt es kein Ende, und das Feld faellt weg.
           "unklar" laesst es leer und sagt es. */
        if (name === "ende") {
          /* Mit Auszug ist er das Ende, und das Feld faellt weg (ADR 0223). */
          if (auszug) {
            return (
              <>
                <p className="text-klein font-medium text-text">{z.beschriftung}</p>
                <p className="mt-a1 text-fliess">
                  Ausgezogen am <span className="zahlen">{datum(auszug)}</span>
                </p>
                <p className="mt-a1 text-klein text-text/60">
                  Für die Zeit bis zum Auszug kann noch etwas offen sein. Übernommen wird mit dem Auszug als Ende.
                </p>
                <div className="mt-a1 flex flex-wrap gap-x-a4">
                  <Textknopf onClick={() => setAuszugsfenster({ schritt: "datum", datum: auszug })} className="text-klein">Ändern</Textknopf>
                  <Textknopf onClick={() => setAuszug(null)} className="text-klein">Nicht ausgezogen</Textknopf>
                </div>
              </>
            );
          }
          /* Ausgezogen, Tag unbekannt (ADR 0336, Issue #913): das Ende
             setzt der Server vorlaeufig. PLATZHALTER fuer den Satz. */
          if (auszugUnbekannt) {
            return (
              <>
                <p className="text-klein font-medium text-text">{z.beschriftung}</p>
                <p className="mt-a1 text-fliess">Ausgezogen, Tag unbekannt</p>
                <p className="mt-a1 text-klein text-text/60">
                  Übernommen wird mit vorläufigem Ende. Die Abrechnung fragt nach dem Tag, wenn sie ihn braucht.
                </p>
                <div className="mt-a1 flex flex-wrap gap-x-a4">
                  <Textknopf onClick={() => setAuszugsfenster({ schritt: "datum", datum: "" })} className="text-klein">Tag eintragen</Textknopf>
                  <Textknopf onClick={() => setAuszugUnbekannt(false)} className="text-klein">Nicht ausgezogen</Textknopf>
                </div>
              </>
            );
          }
          return (
            <>
              {!unbefristet ? (
                <Feld beschriftung={z.beschriftung} type="date" pflicht={istPflicht(name)} value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />
              ) : (
                <p className="text-klein font-medium text-text">{z.beschriftung}</p>
              )}
              <Kontrollkaestchen
                className="mt-a2"
                beschriftung="Unbefristet"
                checked={unbefristet}
                onChange={(e) => setUnbefristet(e.target.checked)}
              />
              {befristungGelesen === "unklar" ? (
                <p className="mt-a1 text-klein text-text/60">Ob der Vertrag befristet ist, war nicht sicher zu erkennen.</p>
              ) : null}
            </>
          );
        }
        /* Der Browser zeigt sein eigenes Datumsfeld und haelt darin JJJJ-MM-TT
           - genau die Schreibweise, die der Server erwartet. */
        return <Feld beschriftung={z.beschriftung} type="date" pflicht={istPflicht(name)} value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />;
      default: {
        /* Die Seite, die der Vordruck offen laesst (ADR 0390, #911): je Seite
           ein kleiner Knopf neben der Lage, solange keine gewaehlt ist. */
        /* Nicht nach einer Antwort der Kurzabfrage: dort ist die Seite schon
           entschieden, und ein Klick haengte eine zweite an. */
        const seiten = name === "einheit_bezeichnung" && !felder.einheit_bezeichnung?.aus_antwort ? felder.einheit_bezeichnung?.seite_offen ?? [] : [];
        const ohneSeite = String(felder.einheit_bezeichnung?.wert ?? "").trim();
        if (seiten.length > 0 && wert(name).trim() === ohneSeite) {
          return (
            <div className="flex flex-wrap items-end gap-a2">
              <Feld className="min-w-[160px] flex-1" beschriftung={z.beschriftung} pflicht={istPflicht(name)} placeholder={EINHEIT_BEISPIEL} value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />
              {seiten.map((seite) => (
                <Knopf key={seite} art="sekundaer" groesse="klein" className="px-a3 text-klein" onClick={() => setWerte((w) => ({ ...w, [name]: `${ohneSeite} ${seite}`.trim() }))}>
                  {seite}
                </Knopf>
              ))}
            </div>
          );
        }
        if (name === "mieter_email" && wert(name).trim() !== "" && !emailLesbar(wert(name))) {
          return (
            <>
              <Feld beschriftung={z.beschriftung} value={wert(name)} ton="pruefen" onChange={setzen(name)} />
              <p className="mt-a1 text-klein text-taupe">{EMAIL_NICHT_LESBAR}</p>
            </>
          );
        }
        /* Das leere Feld der Einheit sagt mit einem Beispiel, was hineingehoert
           (Lasse an #1761): die Beschriftung „Einheit“ sagt es nicht mehr. */
        return <Feld beschriftung={z.beschriftung} pflicht={istPflicht(name)} placeholder={name === "einheit_bezeichnung" ? EINHEIT_BEISPIEL : undefined} value={wert(name)} ton={tonFuer(g, name)} onChange={setzen(name)} />;
      }
    }
  }

  /* Die Heizkostenzeile faellt weg, solange ein Betrag fuer beides gilt. Die
     Paarung der Reihen entsteht danach neu, die uebrigen Zeilen ruecken auf. */
  /* Kennt der Vorschlag die Sachen als Liste, steht sie im eigenen
     Abschnitt, und die Zeile "Sonstige Miete" faellt weg: sie waere dieselbe
     Angabe noch einmal, nur zusammengezaehlt (Issue #96). */
  const sichtbareZeilen = zeilen
    .filter((g) => !gemeinsam || g.schluessel !== "vorauszahlung_heizkosten_cent")
    /* An eine vorhandene Einheit geht die Angabe beim Uebernehmen nicht
       (eine Einheit oder eine neue, lib/server/uebernahme.ts); dort aendert
       man sie am Objekt. */
    .filter((g) => g.z.eingabe !== "janein" || wohnungWahl === "neu")
    .filter((g) => sachen === null || g.schluessel !== "sonstige_miete_cent");

  /* Die Hauptliste und die freiwilligen Angaben. Freiwillig heisst hier:
     ohne sie geht die Abrechnung genauso. Wurde nichts gelesen, faellt die
     Zeile ganz weg - sie hat dann nur Platz gekostet und den Bildschirm
     laenger gemacht, ohne etwas zu zeigen. */
  /* Klar heisst: an dieser Angabe ist nichts zu tun (Klarzeile). Sicher
     gelesen, kein Hinweis daran, nicht mit dem Stift geoeffnet und - wenn sie
     ein Feld hat - noch der gelesene Wert. Oder der Vermieter, wenn er im
     Fenster bestaetigt ist. */
  /* Was in der fertigen Zeile steht: der gelesene Wert, solange niemand ihn
     geaendert hat, sonst der eingegebene in derselben Schreibweise. Nur
     Darstellung, kein Rechnen: Betraege und Daten werden so geschrieben, wie
     sie auch gelesen dastehen. Leer heisst: es gibt nichts abzuschliessen. */
  function anzeigewert(g: Gelesen): string | null {
    /* Bei einem vorhandenen Objekt gilt dessen Anschrift, nicht die gelesene. */
    /* Bei einer vorhandenen Einheit gilt deren Nutzung (#937); ohne
       gewaehlte Einheit steht noch keine fest. */
    if (ohneFeld(g) && g.z.eingabe === "nutzungsart") {
      return nutzungDerEinheit(haus?.einheiten.find((x) => x.id === einheitId)?.nutzungsart);
    }
    if (ohneFeld(g) && haus) {
      return [`${haus.strasse} ${haus.hausnummer}`.trim(), `${haus.plz} ${haus.ort}`.trim()].filter(Boolean).join(", ");
    }
    if (!g.z.eingabe || unveraendert(g)) {
      if (g.z.felder.includes("ende") && unbefristet) return "Unbefristet";
      return g.wert;
    }
    const w = (n: string) => wert(n).trim();
    switch (g.z.eingabe) {
      case "anschrift": {
        const teile = [`${w("objekt_strasse")} ${w("objekt_hausnummer")}`.trim(), `${w("objekt_plz")} ${w("objekt_ort")}`.trim()];
        return teile.every((t) => t === "") ? null : teile.filter(Boolean).join(", ");
      }
      case "name":
        return `${w("mieter_vorname")} ${w("mieter_nachname")}`.trim() || null;
      case "betrag": {
        const cent = centAus(w(g.z.felder[0]));
        return cent === null ? null : betragEur(cent);
      }
      case "flaeche":
        return w(g.z.felder[0]) ? `${w(g.z.felder[0])} m²` : null;
      case "datum":
        if (g.z.felder.includes("ende") && unbefristet) return "Unbefristet";
        return w(g.z.felder[0]) ? datum(w(g.z.felder[0])) : null;
      case "nutzungsart":
        return NUTZUNGSARTEN.find((n) => n.wert === w(g.z.felder[0]))?.text ?? null;
      case "janein":
        return w(g.z.felder[0]) === "nein" ? "Nein" : w(g.z.felder[0]) === "ja" ? "Ja" : null;
      default:
        return w(g.z.felder[0]) || null;
    }
  }

  /* **"prüfen" steht nur, wo sich etwas aendern laesst.** Seit dem
     2026-10-02, Rueckmeldung des Projektinhabers: die Anschrift stand bei
     einem vorhandenen Objekt mit "prüfen" da, ohne Feld - uebernommen wird
     dann die Anschrift des Objekts, und der gelesene Wert spielt keine
     Rolle mehr. Eine Angabe mit `eingabe`, deren Feld gerade folgenlos waere,
     steht deshalb als fertige Zeile da, mit dem Wert, der wirklich gilt.
     `stiftFuer` und `istKlar` lesen beide diese eine Stelle, damit Stift und
     Marke nie auseinanderlaufen. Kommt ein weiterer solcher Fall hinzu,
     gehoert er hierher. */
  /* Seit dem 2026-10-13 auch die Nutzung bei einer vorhandenen Einheit
     (#937): die Uebernahme schickt dann `einheit: null`, eine Wahl bliebe
     folgenlos, und es gilt die Nutzung der Einheit. Fertige Zeile statt
     wegfallen, wie die Anschrift: der Vermieter sieht, was gilt. */
  /* Seit dem 2026-10-28 (Nico) nur noch, wenn das Objekt gewaehlt ist: bis
     dahin stand eine falsch gelesene Anschrift mit Haken da, solange ein
     Objekt nur vermutet war, und die Frage danach ganz unten. */
  function ohneFeld(g: Gelesen): boolean {
    return (g.z.eingabe === "anschrift" && hausWahl === "vorhanden" && haus !== null)
      || (g.z.eingabe === "nutzungsart" && wohnungWahl === "vorhanden");
  }

  function istKlar(g: Gelesen, befunde: readonly unknown[]): boolean {
    /* Eine E-Mail, die so nicht stehen kann, bleibt offen: ihr Satz steht am
       Feld (feldFuer), nicht im Kasten oben. */
    if (g.z.felder.includes("mieter_email") && wert("mieter_email").trim() !== "" && !emailLesbar(wert("mieter_email"))) return false;
    /* Vermutet oder mehrere, aber noch keines gewaehlt: die Anschrift ist
       offen, und an ihr steht die Frage nach dem Objekt (feldFuer). */
    if (g.z.eingabe === "anschrift" && hausWahl === "vorhanden" && haus === null) return false;
    /* Mit dem Stift geoeffnet, auch wo das Feld folgenlos waere: die
       Anschrift bekommt immer einen (Nico, 2026-10-28). */
    if (ohneFeld(g)) return !bearbeitet.has(g.schluessel);
    if (vermieterBestaetigt && g.z.felder.includes("vermieter")) return true;
    if (mussBestaetigtWerden(g)) return false;
    if (vomServerOffen(g)) return false;
    /* Gelesen, aber keine der drei Nutzungen (etwa „sonstiges“): das Feld
       ist leer und Pflicht, also offen und nicht zugeklappt (#937).
       ADR 0354, entschieden am 2026-10-14: ein gelesenes „sonstiges“ bleibt
       leer und ist Pflicht, wie ein nicht gelesenes. */
    if (offenePflichtNutzung(g)) return false;
    return (
      g.zustand === "klar" &&
      g.wert !== null &&
      befunde.length === 0 &&
      !bearbeitet.has(g.schluessel) &&
      (!g.z.eingabe || unveraendert(g))
    );
  }
  /* Den Stift gibt es nur, wo ein Feld darunter liegt, das etwas aendert.
     Bei einem vorhandenen Objekt uebernimmt die Anschrift dessen Anschrift,
     ein Feld waere folgenlos (siehe feldFuer). */
  function stiftFuer(g: Gelesen): (() => void) | undefined {
    if (!g.z.eingabe) return undefined;
    /* Die Anschrift immer (Nico, 2026-10-28): bei einem gewaehlten Objekt
       fuehrt der Stift zum Weg „Neues Objekt“, an dem sie sich aendern
       laesst (feldFuer). */
    if (ohneFeld(g) && g.z.eingabe !== "anschrift") return undefined;
    return () => bearbeiten(g.schluessel);
  }

  /* Der Inhalt einer Zeile, fuer jede Liste dieses Bildschirms derselbe
     (Hauptliste und "Weitere Angaben"). Seit dem 2026-10-02, Rueckmeldung des
     Projektinhabers: "alles einmal strikt regulieren, so dass es ueberall
     einheitlich ist". Die Regeln:

     1. Klar gelesen, unveraendert, ohne Hinweis: fertige Zeile, Haken und
        Stift (`Klarzeile`).
     2. Sonst Feld - oder Text, wo nichts uebernommen wird -, darunter links
        die Lesemarke ("prüfen", "nicht gefunden"; bei schwerem Befund
        "prüfen" in Rot),
        rechts "Bestätigen", sobald ein Wert dasteht.
     3. Nach "Bestätigen": fertige Zeile wie unter 1.
     4. Der Rahmen folgt der Marke (`tonFuer`): gelb nur mit "prüfen", gruen
        nie unter einer Marke.

     Ausgenommen von "Bestätigen" ist nur der Vermieter mit seinem Hinweis:
     den klaert das Fenster (components/abgleich-vermieter.tsx). */
  const istVorauszahlung = (g: Gelesen) => g.z.felder.includes("vorauszahlung_betriebskosten_cent");
  const istVermieterzeile = (g: Gelesen) => g.z.felder.includes("vermieter");
  function positionFehlt(g: Gelesen): boolean {
    return !g.fundstelle && g.z.felder.some((n) => felder[n]?.fundstelle_fehlt === "nicht_gefunden");
  }

  /* Die anderen Betraege im Satz zeigen ihre Stelle auf dem Blatt (Testlauf
     2026-11-02, Notiz 9). Die Gesamtmiete ist keine Zeile; ihre Stelle kommt
     aus `pruefwerte` (ADR 0455, #1525). */
  const VERWEISWOERTER: [string, string][] = [
    ["Kaltmiete", "kaltmiete_cent"],
    ["Betriebskosten", "vorauszahlung_betriebskosten_cent"],
    ["Heizkosten", "vorauszahlung_heizkosten_cent"],
  ];
  function verweiseImSatz(g: Gelesen) {
    return VERWEISWOERTER.flatMap(([wort, feld]) => {
      const ziel = zeilen.find((x) => x.z.felder.includes(feld));
      return ziel?.fundstelle && ziel.schluessel !== g.schluessel ? [{ wort, zeigen: () => onWaehle(ziel.schluessel) }] : [];
    }).concat(vorschlag.pruefwerte?.gesamtmiete.fundstelle ? [{ wort: "Gesamtmiete", zeigen: () => onWaehle(GESAMTMIETE) }] : []);
  }

  function zelle(g: Gelesen, befunde: ReturnType<typeof befundeDer>) {
    const fragtGemeinsam = mussBestaetigtWerden(g) && anzeigewert(g) !== null;
    const gezeigt = befunde.filter((b) => !(b === vermieterBefund && gelesenerVermieter !== ""));
    const hinweistext = [
      ...gezeigt.map((b) => b.text),
      ...(fragtGemeinsam ? [GEMEINSAM_FRAGE] : []),
    ].join(" ");
    /* Je Grund ein kurzer Satz, ohne „Mehr“ (#1650, Notizen 6, 6a und 7;
       Entwurf mit Nico am 2026-11-11). Bis dahin stand der erste Grund kurz
       da und der Rest hinter „Mehr“, bei der Lage nur, was die Knoepfe
       darunter ohnehin sagen, bei der Kaution gerade der Grund. */
    const kurztext = [
      ...gezeigt.map((b) => kurzsatz(b) ?? ersterSatz(b.text)[0]),
      ...(fragtGemeinsam ? [GEMEINSAM_FRAGE] : []),
    ].join(" ");
    return (
      <>
        {istKlar(g, befunde) ? (
          <>
            <Klarzeile
              beschriftung={istVorauszahlung(g) && gemeinsam ? "Vorauszahlung Betriebs- und Heizkosten" : g.z.beschriftung}
              /* Der Vermieter allein, „vertreten durch …“ klein darunter
                 (#1323; Lasse am 2026-10-22). Der Server trennt beides
                 (`vermieter_abgleich`); gespeichert wird der Vertreter nie. */
              wert={istVermieterzeile(g) && vermieterAbgleich?.gelesen ? vermieterAbgleich.gelesen : anzeigewert(g)}
              unterzeile={istVermieterzeile(g) && vermieterAbgleich?.vertreter ? `vertreten durch ${vermieterAbgleich.vertreter}` : null}
              bestaetigt={vermieterBestaetigt && g.z.felder.includes("vermieter")}
              onBearbeiten={stiftFuer(g)}
              info={g.z.info}
            />
            {/* Klar gelesen steht die Vorauszahlung in der Einrichtung als
                fertige Zeile da (ADR 0333); ob Betriebs- und Heizkosten in
                einem Betrag stehen, bleibt trotzdem einstellbar. */}
            {istVorauszahlung(g) ? weitereMoeglichkeiten(g.z.felder[0], true) : null}
            {istVorauszahlung(g) ? wegfallSatz : null}
          </>
        ) : !g.z.eingabe ? (
          /* Wird nicht uebernommen und hat kein Feld: keine Marke und kein
             "Bestätigen" - zu pruefen gibt es nur, was sich aendern laesst
             (2026-10-02). Ein Hinweis steht hinter dem Info-Knopf. */
          <Lesezeile
            beschriftung={g.z.beschriftung}
            wert={g.wert}
            info={[g.z.info, hinweistext].filter(Boolean).join(" ") || undefined}
          />
        ) : (
          <>
            {/* „prüfen“ als Pille im Feld, wie in der Rechnungsmaske (#1375,
                Wahl Nico am 2026-10-30): keine Marke mehr unter dem Feld.
                Ein schwerer Befund macht den Rahmen rot, die Pille bleibt
                „prüfen“; der Grund steht als Satz darunter statt hinter dem
                Info-Knopf. */}
            <PilleImFeld.Provider value={true}>
              <PillenArt.Provider value={g.zustand === "nicht_gefunden" ? "nicht_gefunden" : "pruefen"}>
                <RahmenRot.Provider value={befunde.some((b) => b.gewicht === "schwer")}>
                  {feldFuer(g)}
                </RahmenRot.Provider>
              </PillenArt.Provider>
            </PilleImFeld.Provider>
            {nurUnsicher(g) ? (
              /* Nur ein Hinweis zur Lesesicherheit (#744). */
              <p className="mt-a2"><Statusmarke art="neutral">unsicher gelesen</Statusmarke></p>
            ) : hinweistext ? (
              <Grundsatz
                text={kurztext}
                ganz
                schwer={befunde.some((b) => b.gewicht === "schwer")}
                verweise={verweiseImSatz(g)}
              />
            ) : g.zustand === "nicht_gefunden" && g.fehlt && befunde.length === 0 ? (
              <p className="mt-a2 text-klein text-text/60">Benötigt für: {g.fehlt}.</p>
            ) : null}
          </>
        )}

        {/* Die Antwort aus der Kurzabfrage steht schon im Feld (ADR 0351);
            daneben, was gelesen war. Nur, solange der Vermieter sie nicht
            geaendert hat: danach ist es seine Eingabe. */}
        {unveraendert(g) && antwortvermerk(g.z, felder) ? (
          <p className="mt-a1 text-klein text-text/60">{antwortvermerk(g.z, felder)}</p>
        ) : null}

        {/* Statt des langen Satzes eine Zeile, die zum Fenster fuehrt. */}
        {vermieterBefund && gelesenerVermieter !== "" && fragtNachVermieter && befunde.includes(vermieterBefund) ? (
          <p className="mt-a2 flex items-start gap-a2 text-klein">
            <IconDreieck groesse={16} className="mt-[1px] shrink-0 text-taupe" />
            <span>
              Weicht von Ihrem Profil ab.{" "}
              <button
                type="button"
                onClick={() => setAbgleichOffen(true)}
                className="text-klein text-navy underline-offset-4 hover:underline cursor-pointer"
              >
                Klären
              </button>
            </span>
          </p>
        ) : null}
        {/* Gelesen, aber ohne Stelle (ADR 0434, #1390; Lasse, 2026-10-28):
            dann fehlt der Rahmen links, und der Satz sagt warum. */}
        {positionFehlt(g) ? <p className="mt-a1 text-klein text-text/60">{POSITION_FEHLT}</p> : null}
      </>
    );
  }

  const hauptzeilenFest = sichtbareZeilen.filter((g) => !g.z.optional);
  const hauptzeilen = wieImVertrag(hauptzeilenFest);
  const hauptpaare = paareAus(hauptzeilenFest);
  /* Die Hauptliste mit den mitvermieteten Sachen an ihrer Stelle im Vertrag
     (#1650, Notiz 10; Nico am 2026-11-11: „baue um“): die Garage zwischen
     Kaltmiete und Vorauszahlung, wenn sie dort steht. Eine Sache ohne Stelle
     auf dem Blatt (etwa „doch anlegen“) folgt der Kaltmiete. Bis dahin
     standen die Sachen im eigenen Abschnitt „Mitvermietet“ unter der Liste. */
  const hauptliste = listeWieImVertrag(hauptzeilen, sachen ?? []);

  /* Eine Reihe aus ZEILEN: eine Zelle oder zwei nebeneinander. */
  function reiheZeile(reihe: Gelesen[]) {
    return (
      <li
        key={reihe[0].schluessel}
        className="grid items-stretch gap-x-a5 tablet:grid-cols-2"
      >
        {reihe.map((g) => {
          const ist = aktiv === g.schluessel;
          const befunde = befundeDer(g);
          return (
            <div
              key={g.schluessel}
              className={
                "flex flex-col py-a3 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien " +
                (reihe.length === 1 ? "tablet:col-span-2 " : "") +
                (ist ? "bg-navy-08" : g.fundstelle ? "hover:bg-beige-08" : "")
              }
              onMouseEnter={() => onWaehle(g.fundstelle ? g.schluessel : null)}
              onFocus={() => onWaehle(g.fundstelle ? g.schluessel : null)}
              data-sprungziel={g.z.felder.map((f) => `${beleg.id}:${f}`).join(" ")}
            >
              {zelle(g, befunde)}
              {g.schluessel === "einheit_bezeichnung" && vorschlag.ganzes_haus ? (
                <>
                  <Kontrollkaestchen
                    className="mt-a2"
                    beschriftung={GANZES_HAUS_KAESTCHEN}
                    checked={vorschlag.ganzes_haus.gilt}
                    disabled={hausLaeuft}
                    onChange={(e) => void ganzesHausSetzen(e.target.checked)}
                  />
                  {hausFehler ? <p role="alert" className="mt-a1 text-klein text-red">{hausFehler}</p> : null}
                </>
              ) : null}
            </div>
          );
        })}
      </li>
    );
  }

  /* Eine mitvermietete Sache als Zeile der Hauptliste (#1650), gebaut wie
     jede andere Zeile dort: dieselbe Zelle, dieselbe Linie, dieselbe Hoehe
     des Felds; der Name der Sache ist die Beschriftung. Darueberfahren
     leuchtet ihre Stelle auf dem Blatt (#935, Notiz 4). Ohne eigene Spalten
     bricht auch neben dem Blatt nichts mehr um (#1146). */
  function sacheZeile(x: Sachenform, i: number) {
    const aendern = (teil: Partial<Sachenform>) => setSachen((alt) => (alt ?? []).map((y, j) => (j === i ? { ...y, ...teil } : y)));
    return (
      <li key={`sache:${x.schluessel ?? i}`} className="grid items-stretch gap-x-a5 tablet:grid-cols-2">
        <div
          className={
            "relative flex flex-col py-a3 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien tablet:col-span-2 " +
            (x.fundstelle && aktiv === x.schluessel ? "bg-navy-08" : x.fundstelle ? "hover:bg-beige-08" : "")
          }
          onMouseEnter={() => onWaehle(x.fundstelle && x.schluessel ? x.schluessel : null)}
          onFocus={() => onWaehle(x.fundstelle && x.schluessel ? x.schluessel : null)}
        >
          {/* „Entfernen“ klein rechts auf der Hoehe der Beschriftung: das
              Feld bleibt so hoch und so breit wie das der Kaltmiete
              (Nico am 2026-11-11: „alles clean und auf einer Höhe“). */}
          <Textknopf kompakt className="absolute right-a2 top-a3 text-klein text-text/70" onClick={() => setSachen((alt) => (alt ?? []).filter((_, j) => j !== i))}>
            Entfernen
          </Textknopf>
          <Feld
            beschriftung={sachenname(x)}
            inputMode="decimal"
            einheit="€"
            value={x.betrag}
            /* Ohne Betrag ueber 0 wird die Sache ein Vermerk (ADR 0339,
               #909), dieselbe Regel wie im Schritt Mieter. */
            hilfe={ohneBetrag([x.betrag]) ? OHNE_BETRAG_SATZ : undefined}
            gueltig={x.betrag.trim() === "" || centAus(x.betrag) !== null}
            onChange={(e) => aendern({ betrag: e.target.value })}
          />
          {x.mark || zeigtMarkhinweis(inMark, markortDerSache(x)) ? (
            <MarkUmrechnen
              vorschlag={x.mark}
              inMark={zeigtMarkhinweis(inMark, markortDerSache(x))}
              eingetragen={x.betrag}
              onUebernehmen={(t) => aendern({ betrag: t })}
            />
          ) : null}
        </div>
      </li>
    );
  }
  const weitereZeilen = sichtbareZeilen.filter((g) => g.z.optional && g.wert !== null);
  /* Hinweise zu Betraegen, die keine Zeile auf diesem Bildschirm haben
     (Issue #653, ADR 0281), und seit dem 2026-10-07 fehlende Seiten
     (`seiten`, ADR 0278, Issue #652): an einer mitvermieteten Sache (`mietsache.N`),
     auch einer, die der Server aus der Liste genommen hat; an der sonstigen
     Miete, wenn ihre Zeile fehlt, weil nichts vorbelegt ist; an den
     Heizkosten, wenn ihre Zeile im gemeinsamen Betrag aufgeht. Bis zum
     2026-10-05 fielen sie still weg. */
  const gezeigt = new Set([...hauptzeilen, ...weitereZeilen].flatMap((g) => befundfelderDer(g)));
  const befundeOhneZeile = befundeJetzt().filter((b) =>
    !EINMALARTEN.has(b.art ?? "")
    && (/^mietsache\.\d+$/.test(b.feld) || b.feld === "sonstige_miete" || b.feld === "vorauszahlung_heizkosten" || b.feld === "dokument" || b.feld === "seiten")
    && !gezeigt.has(b.feld));
  /* Die Hinweise zu einer mitvermieteten Sache stehen im Abschnitt
     „Mitvermietet“, nicht oben bei Miete und Personen (Nico, 2026-10-27:
     „Das macht keinen Sinn, sowas darf nie passieren“). Oben bleibt, was
     keinen eigenen Abschnitt hat. */
  const befundeDerSachen = befundeOhneZeile.filter((b) => /^mietsache\.\d+$/.test(b.feld));
  /* Was leer angekreuzt war und noch nicht in der Liste steht (#1145). */
  const leereSachen = (vorschlag.mietsachen_leer ?? []).map((m, i) => ({ m, i })).filter(({ i }) => !(sachen ?? []).some((x) => x.schluessel === `leer-${i}`));
  const befundeOben = befundeOhneZeile.filter((b) => !/^mietsache\.\d+$/.test(b.feld));

  /* Der Fortschritt, und zwar der echte: gezaehlt wird, was aus dem Vertrag
     gelesen worden ist. Bis zum 2026-09-22 stand der Erfolg klein und
     eingeklappt, und die leeren Felder nahmen den Bildschirm ein - dabei ist
     das Gefundene die Leistung und das Fehlende der Rest. */
  const gefunden = hauptzeilen.filter((g) => g.wert !== null).length;
  /* Fehlt der Vertragsanfang, der Satz dazu (Issue #314), sonst null. */
  const anfangFehlt = seitensatz(vorschlag.seiten_inhalt, vorschlag.vertragskopf);
  const gesamt = hauptzeilen.length;

  const grund = vorschlag.objekt_vorschlag?.grund;
  const vorgeschlagenesHaus = (objekte ?? []).find((o) => o.id === vorgeschlagen) ?? null;
  /* Die Liste des Stand-Kastens: was die Karte mitgibt, und der fehlende
     Vertragsanfang, wenn sonst etwas gelesen ist. */
  /* Die Zahl der offenen Punkte steht als Marke am Namen (#1319, Nico am
     2026-10-28), nicht noch einmal als Satz im Kasten. */
  const zahlsatz = satzZu("angaben_zu_pruefen", { wo: "mietvertrag", anzahl: vorschlag.rueckfragen?.offene_punkte?.length ?? 0 });
  /* Ob der Kasten „prüfen“ sagt: nach derselben Zahl wie die Marke am Namen,
     den offenen Punkten vom Server, solange sie da sind. Sonst stuende „0
     prüfen“ neben „Prüfen Sie die markierten Angaben.“ (#1319, eine
     Zaehlung). Ohne die Liste (aelterer Stand, Nachbau) wie bisher. */
  const offenVomServer = vorschlag.rueckfragen?.offene_punkte;
  const alleGruende = [
    /* Ohne „Die Beträge stehen in D-Mark.“: das sagt jeder Betrag selbst
       („Vertrag in DM“), und ein Kasten steht dafuer nicht mehr da
       (Testlauf 2026-11-02, Notiz 10). Wortlaut wie lib/rueckfragen.ts. */
    ...gruende.filter((g) => g !== zahlsatz && g !== "Die Beträge stehen in D-Mark."),
    ...(gesamt > 0 && gefunden > 0 && anfangFehlt ? [`${anfangFehlt} Mieter, Anschrift und Miete stehen dort. Laden Sie die ersten Seiten nach.`] : []),
  ];
  const kastenOffen = pflichtFehlt.length > 0 || alleGruende.length > 0
    || (offenVomServer ? offenVomServer.length > 0 : zuPruefen() > 0);

  /* Verlangt der Server beim Anlegen mehr (Auszug, frueherer Vertrag,
     Zusammenlegung, belegte Anschrift) oder fragt das Fenster zum Vermieter,
     steht dieselbe Uebernahme als Maske da, mit ihrem Zustand: sonst schluege
     „Anlegen“ stumm fehl (Pruefung zu #1319, Befund 1). */
  if (zusammenfassung && !auszugsfenster && !serverZusammenlegung && belegtLautServer === null && !abgleichOffen) {
    /* Dieselbe Uebernahme wie der Knopf der Maske, mit denselben Werten.
       Fehlt doch etwas, oeffnet „Anlegen“ die Maske, statt still nichts zu
       tun; dort steht dann, was fehlt. */
    const anlegen = () => {
      if (fehltVorher.length > 0) {
        zusammenfassung.onAendern();
        return;
      }
      void uebernehmen();
    };
    const euro = (feld: string) => {
      const c = centAus(wert(feld));
      return c !== null && c > 0 ? betragEur(c) : null;
    };
    const ende = wert("ende").trim();
    const einheitName = wohnungWahl === "neu"
      ? wert("einheit_bezeichnung").trim()
      : haus?.einheiten.find((x) => x.id === einheitId)?.bezeichnung ?? "";
    const objektText = hausWahl === "neu" || !haus
      ? [`${strasse} ${hausnummer}`.trim(), `${plz} ${wert("objekt_ort").trim()}`.trim()].filter(Boolean).join(", ")
      : objektWahltext(haus, objekte ?? []);
    const vorauszahlung = [
      euro("vorauszahlung_betriebskosten_cent") ? `${euro("vorauszahlung_betriebskosten_cent")} Betriebskosten` : null,
      euro("vorauszahlung_heizkosten_cent") ? `${euro("vorauszahlung_heizkosten_cent")} Heizkosten` : null,
    ].filter(Boolean).join(", ");
    /* Woher die Angabe kommt (ADR 0417, Folgen vom 2026-11-09; #1609,
       Notiz 10): die Seite ihrer Fundstelle, ohne „prüfen“ und ohne Zahl.
       Ohne Fundstelle keine Seite. */
    const seiteVon = (feld: string): number | null => vorschlag.felder[feld]?.fundstelle?.seite ?? null;
    const seiten: Record<string, number | null> = {
      Objekt: seiteVon("objekt_strasse"),
      Einheit: seiteVon("einheit_bezeichnung"),
      Mieter: seiteVon("mieter_nachname"),
      Mietbeginn: seiteVon("beginn"),
      Kaltmiete: seiteVon("kaltmiete_cent"),
      Vorauszahlung: seiteVon("vorauszahlung_betriebskosten_cent") ?? seiteVon("vorauszahlung_heizkosten_cent"),
      Kaution: seiteVon("kaution_cent"),
    };
    const reihen: [string, React.ReactNode][] = [
      ["Objekt", <>{objektText}{hausWahl === "neu" ? <span className="text-text/50"> · neu</span> : null}</>],
      ["Einheit", <>{einheitName || "—"}{wohnungWahl === "neu" ? <span className="text-text/50"> · neu</span> : null}</>],
      /* Alle Personen des Vertrags, nicht nur der Hauptmieter (#1650,
         Notiz 12): „Anna Muster und Ben Muster“. Die weiteren aus der Maske
         (`weitere`), so wie sie uebernommen wuerden. */
      ["Mieter", personenText([`${vorname} ${nachname}`.trim(), ...weitere.map((p) => `${p.vorname} ${p.nachname}`.trim())]) || "—"],
      ["Mietbeginn", beginn ? (ende ? `${datum(beginn)} bis ${datum(ende)}` : datum(beginn)) : "—"],
      ["Kaltmiete", kaltmiete !== null ? betragEur(kaltmiete) : "—"],
      ...(vorauszahlung ? [["Vorauszahlung", vorauszahlung] as [string, React.ReactNode]] : []),
      ...(euro("kaution_cent") ? [["Kaution", euro("kaution_cent")] as [string, React.ReactNode]] : []),
    ];
    return (
      <div className="mt-a4">
        {/* Warum die Karte wieder aufging, etwa weil der neue Stand nicht
            zu laden war (Pruefung zu #1319, Befund 3). */}
        {alleGruende.length > 0 ? (
          <ul className="mb-a3 text-klein text-taupe">
            {alleGruende.map((g) => <li key={g}>{g}</li>)}
          </ul>
        ) : null}
        <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] text-fliess">
          {reihen.map(([titel, inhalt]) => (
            <div key={titel} className="contents">
              <dt className="border-t border-beige-16 py-a2 text-text/60">{titel}</dt>
              <dd className="border-t border-beige-16 py-a2 zahlen">
                {inhalt}
                {seiten[titel] ? <span className="ml-a2 text-klein text-text/50">Seite {seiten[titel]}</span> : null}
              </dd>
            </div>
          ))}
        </dl>
        {fehler ? <p role="alert" className="mt-a3 text-klein text-red">{fehler}</p> : null}
        {maengel.length > 0 ? (
          <ul role="alert" className="mt-a3 text-klein text-red">
            {maengel.map((m) => <li key={m}>{m}</li>)}
          </ul>
        ) : null}
        <div className="mt-a4 flex flex-wrap items-center gap-a4">
          <Knopf disabled={laeuft} onClick={anlegen}>{laeuft ? "Wird angelegt …" : "Anlegen"}</Knopf>
          {/* Ein sichtbarer Knopf, der sagt, was er tut (#1650, Notiz 12):
              die Maske mit allen Angaben, auch zum Nachsehen. Bis dahin ein
              Textknopf „Ändern“, der nach Bearbeiten klang. */}
          <Knopf art="sekundaer" onClick={zusammenfassung.onAendern}>Alle Angaben ansehen</Knopf>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Ohne Info-Knopf: die Ueberschrift sagt, was die Liste ist, und jede
          Zeile zeigt selbst, dass sie ein Feld ist. Ein Text, der den
          Bildschirm dem Bildschirm erklaert, passt nicht in diesen Kontext -
          Rueckmeldung des Projektinhabers vom 2026-09-18. */}
      {/* Erst das Ergebnis, dann die Arbeit. */}
      {/* Was vorliegt, statt zu vermuten (Issue #314): fehlt der
          Vertragskopf auf jeder Seite mit Text, sagt der Satz, welche
          Paragraphen dastehen. Auch wenn schon etwas gelesen ist - dann
          fehlen die Angaben, die nur vorne stehen. */}
      {/* "Der Vertragsanfang fehlt" stand bis zum 2026-10-06 als eigener
          Kasten ueber dem Stand-Kasten; jetzt ist er ein Punkt seiner Liste. */}
      {gesamt > 0 ? (
        gefunden === 0 ? (
          <Hinweis art="pruefen" titel="Aus diesem Vertrag ließ sich nichts lesen" className="mb-a4">
            {gruende.length > 0 ? (
              <ul className="mb-a2 list-disc pl-a4">
                {gruende.map((g, i) => <li key={i}>{g}</li>)}
              </ul>
            ) : null}
            {vorschlag.vertragskopf === true ? (
              /* Der Anfang liegt vor; an fehlenden Seiten liegt es dann nicht. */
              <p>
                Keine der {gesamt} Angaben war zu finden, obwohl der Vertragsanfang vorliegt. Meist ist
                die Aufnahme zu unscharf. Fotografieren Sie die ersten Seiten noch einmal, gerade und
                bei gutem Licht.
              </p>
            ) : (
              <>
                <p>
                  Keine der {gesamt} Angaben war zu finden.{" "}
                  {anfangFehlt ?? "Meist fehlen die ersten Seiten:"} Mieter, Anschrift und Miete stehen
                  vorne, die hinteren Seiten tragen die Hausordnung und die Schlussbestimmungen.
                </p>
                <p className="mt-a2">
                  Laden Sie die ersten Seiten nach — das ist schneller, als
                  {" "}{gesamt} Felder von Hand zu füllen.
                </p>
              </>
            )}
          </Hinweis>
        ) : (
          /* **Erst die Pflicht, dann der Rest.** Seit dem 2026-09-24 sagt der
             Kasten zuerst, ob etwas fehlt, ohne das nicht uebernommen werden
             kann - und was. Vorher nannte er nur, wie viele Angaben gefunden
             sind, und wer schnell durch wollte, musste die Sternchen selbst
             suchen. Rueckmeldung des Projektinhabers. Er folgt der Eingabe:
             wer den Mietbeginn eintraegt, sieht den Kasten gruen werden. */
          /* Offen steht kein Kasten mehr ueber den Angaben, nur die Marke
             „N prüfen“ am Namen und die markierten Felder (Testlauf
             2026-11-02, Notiz 10). Was zu keinem Feld gehoert, etwa der
             fehlende Vertragsanfang, bleibt als ruhige Liste. Klar gelesen
             bleibt der gruene Kasten (ADR 0306, Punkt 3). */
          kastenOffen ? (
            alleGruende.length > 0 ? (
              <div className="mb-a4 text-klein text-text/70">
                <ul className="list-disc pl-a4">
                  {alleGruende.map((g, k) => {
                    /* Verglichen am genauen Wortlaut, wie der Server ihn in
                       `gruende` und `sprungziele.grund` schickt (#874). */
                    const feld = sprungziele.find((s) => s.grund === g)?.feld;
                    return (
                      <li key={k}>
                        {feld ? <Satzsprung satz={g} ziel={sprungziel(feld)} stelle={stelleImVertrag(feld)} onStelle={onWaehle} /> : g}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null
          ) : (
          <Hinweis art="erfolg" titel="Klar gelesen" className="mb-a4" />
          )
        )
      ) : null}

      <Abschnitt titel="Aus dem Vertrag gelesen">
        {/* Zwei Spalten ab Tablet-Breite, am Handy eine.

            Bis zum 2026-09-19 stand jede der neunzehn Zeilen allein auf ihrer
            Breite - auch "Zimmer" und "Etage", in denen eine Zahl steht. Die
            Liste war dadurch 2527px hoch, und wer unten etwas suchte, rollte
            am Blatt vorbei, gegen das er prueft. Rueckmeldung des
            Projektinhabers.

            Ein Listeneintrag ist seit dem 2026-09-20 die REIHE und nicht die
            Zelle: das Raster steht innen, und was `reihen` zusammengelegt hat,
            kann gar nicht mehr auseinanderfallen. Vorher lagen alle Zellen
            flach in einem Raster, und ob zwei zusammenkamen, hing am Zaehlen.

            Jede Angabe bleibt eine eigene Zelle mit eigener Lesemarke und
            eigener Fundstelle - gepaart wird die Breite, nicht der Inhalt. Die
            Zellen einer Reihe sind gleich hoch, weil das Raster sie streckt;
            ihre Trennlinien liegen damit auf einer Linie und die Felder
            beginnen auf einer Hoehe. */}
        <ul className="border-t border-beige-32" onMouseLeave={() => onWaehle(null)}>
          {bloeckeDerListe(hauptliste, hauptpaare).map((block) => block.art === "sache" ? sacheZeile(block.x, block.i) : reiheZeile(block.reihe))}
        </ul>
        {/* Wie an jeder Zeile: Zeichen und Name, der Satz hinter dem
            Info-Knopf. */}
        <Zeilenhinweise
          befunde={befundeOben}
          /* Nachgereicht wird neu geladen: die Seite steht dann im Vorschlag. */
          nachreichen={<SeiteNachreichen belegId={beleg.id} onNachgereicht={() => void onNeuLaden()} className="ml-auto" />}
          className="mt-a3"
        />
        <WeiterePersonen
          weitere={weitere}
          gelesen={vorschlag.mieter ?? []}
          zeigeFehler={versucht}
          aktiv={aktiv}
          onWaehle={onWaehle}
          onAendern={setWeitere}
        />
      </Abschnitt>

      {/* Direkt unter Miete und Vorauszahlung (#905, Notiz 23): wer den
          Betrag aus dem Vertrag uebernimmt, sieht hier gleich, dass ein
          Schreiben ihn spaeter aendert. */}
      <MieterhoehungenZumVertrag
        anpassungen={anpassungen}
        formen={anpassungsformen}
        onAendern={(id, f) => setAnpassungsaenderung((x) => ({ ...x, [id]: f }))}
        /* „Betriebs- und Heizkosten zusammen“ gilt auch hier (#1649). */
        gemeinsam={gemeinsam}
        gezeigt={schreibenGezeigt}
        onAnsehen={onSchreibenAnsehen}
      />

      {/* Was neben der Wohnung mitvermietet ist (Issue #96, ADR 0181): je
          Sache Art und Lage vom Blatt und der Betrag je Monat, der ab
          Mietbeginn gilt. Nur, wenn der Vertrag welche nennt. */}
      {(vorschlag.vermerke?.length ?? 0) > 0 || befundeDerSachen.length > 0 || leereSachen.length > 0 ? (
        <Abschnitt
          titel="Mitvermietet"
          info={`Was der Vertrag neben der Einheit vermietet, etwa eine Garage oder einen Keller. Es wird mit dem Mietverhältnis übernommen. ${VERMERK_INFO} Eine Zeile, die nicht zum Vertrag gehört, entfernen Sie.`}
          className="mt-a4"
        >
          {/* Darueberfahren leuchtet die Stelle der Sache auf dem Blatt, wie
              an jeder Zeile oben (#935, Notiz 4). Die Spalten richten sich
              nach der Breite der Liste, nicht des Fensters (#1146): neben dem
              Blatt bei 1024 px blieb der Bezeichnung sonst die Breite 0, und
              sie lief senkrecht ueber „Betrag je Monat". */}
          {/* Was ohne eigenen Betrag zur Einheit gehoert (ADR 0339, #909):
              ohne Betragsfeld, die Uebernahme schreibt es selbst. */}
          <Vermerkliste vermerke={vorschlag.vermerke ?? []} className="mt-a3" />
          <Zeilenhinweise befunde={befundeDerSachen} className="mt-a3" />
          {/* Kaestchen leer, aber ein Betrag daneben (#1145, ADR 0401): nicht
              angelegt, der Satz steht oben; „Doch anlegen“ nimmt die Sache in
              die Liste. Ein Betrag in Mark nur ueber „umrechnen“ an der Zeile. */}
          {leereSachen.length > 0 ? (
            <p className="mt-a2 flex flex-wrap gap-x-a3 text-klein">
              {leereSachen.map(({ m, i }) => (
                <Textknopf key={`leer-${i}`} className="text-klein" onClick={() => {
                  /* Der Schluessel aus der Stelle in `mietsachen_leer`: fest,
                     auch bei zwei gleichen Sachen (Pruefung, Befund 5). */
                  const neu = sachenAusVorschlag({ mietsachen: [m] })?.[0];
                  if (neu) setSachen([...(sachen ?? []), { ...neu, schluessel: `leer-${i}` }]);
                }}>
                  {`${mietsachenName(m.art_code)}${m.nummer ? ` Nr. ${m.nummer}` : ""} doch anlegen`}
                </Textknopf>
              ))}
            </p>
          ) : null}
        </Abschnitt>
      ) : null}

      {/* Was der Vertrag zur Umlage vereinbart (#1394, Punkt 4; ADR 0433):
          Art und Kostenarten mit Haken, nur Unzugeordnetes traegt „prüfen“. */}
      <UmlageLautVertrag umlage={vorschlag.umlage} className="mt-a4" />

      {/* Was der Vertrag hergegeben hat, ohne dass die Abrechnung es braucht.
          Steht hinter der Hauptliste und nur, wenn etwas gelesen wurde -
          sonst gibt es den Abschnitt nicht. */}
      <Einmalzahlungen
        belegId={beleg.id}
        befunde={vorschlag.befunde.filter((b) => EINMALARTEN.has(b.art ?? ""))}
        onBeantwortet={onVorschlagNeu}
      />

      {weitereZeilen.length > 0 ? (
        <Abschnitt titel="Weitere Angaben (optional)" className="mt-a4">
          <ul className="border-t border-beige-32" onMouseLeave={() => onWaehle(null)}>
            {reihen(weitereZeilen).map((reihe) => (
              <li key={reihe[0].schluessel} className="grid items-stretch gap-x-a5 tablet:grid-cols-2">
                {reihe.map((g) => {
                  const ist = aktiv === g.schluessel;
                  return (
                    <div
                      key={g.schluessel}
                      className={
                        "flex flex-col py-a3 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien " +
                        (reihe.length === 1 ? "tablet:col-span-2 " : "") +
                        (ist ? "bg-navy-08" : g.fundstelle ? "hover:bg-beige-08" : "")
                      }
                      onMouseEnter={() => onWaehle(g.fundstelle ? g.schluessel : null)}
                      onFocus={() => onWaehle(g.fundstelle ? g.schluessel : null)}
                      data-sprungziel={g.z.felder.map((f) => `${beleg.id}:${f}`).join(" ")}
                    >
                      {zelle(g, befundeDer(g))}
                    </div>
                  );
                })}
              </li>
            ))}
          </ul>
        </Abschnitt>
      ) : null}

      {/* Bis zum 2026-09-30 "Was der Vertrag nicht nennt" - falsch, sobald
          das Objekt aus der Anschrift im Vertrag erkannt ist (Issue #472,
          Punkt 2). */}
      <Abschnitt titel="Zuordnung" className="mt-a4">
        {/* Eine Liste statt zweier Knoepfe (Issue #936, Punkt 6; Notiz 7):
            erkannt ist das Haus vorgewaehlt, und „Neues Objekt“ ist der
            letzte Eintrag. Ohne erkanntes Haus steht „Neues Objekt“ da, und
            die Frage faellt weg. Bis zum 2026-10-12 standen darueber „Ein
            vorhandenes Objekt“ und „Ein neues Objekt“ als Auswahl, und die
            Liste kam erst darunter. */}
        <div data-sprungziel={`${beleg.id}:objekt`}>
          {hausWahl === "vorhanden" ? (
            <>
              {/* Zwei Objekte an einer Anschrift: eine Rueckfrage, keine
                  Beanstandung - der Vermieter hat den Fall selbst angelegt
                  (ADR 0147). Die Regel waehlt bei Zweifel nicht; hier steht,
                  warum, und woran er die beiden auseinanderhaelt. → Issue #286 */}
              {mehrereAnAnschrift.length >= 2 ? (
                /* Zur Kenntnis, eine Zeile ueber der Wahl (ADR 0307, Stufe 3). */
                <p className="mb-a2 text-klein text-text/70">
                  An dieser Anschrift stehen mehrere Objekte. Die Auswahl nennt zu jedem, wie viele Einheiten es hat und wie
                  sie heißen.
                </p>
              ) : null}
              {/* Das vermutete Haus: der Satz des Servers, warum es nur
                  vermutet ist, an der Wahl selbst (ADR 0307, Stufe 2). */}
              {vermutet && objektId === "" ? (
                <p className="mb-a2 text-klein text-taupe">
                  {erkennung?.satz} Ist es dasselbe Objekt, wählen Sie es aus; sonst in der Liste „Neues Objekt“.
                </p>
              ) : null}
            </>
          ) : null}
          <Liste
            beschriftung="Zu welchem Objekt gehört die Einheit?"
            hilfe={
              vorgeschlagenesHaus
                /* Seit ADR 0213 sagt der Server selbst, woran er das Haus
                   erkannt hat; der eigene Satz bleibt fuer den Nachbau. */
                ? vorschlag.objekt_vorschlag?.satz
                  ? `Vorgeschlagen: ${vorschlag.objekt_vorschlag.satz}`
                  : `Vorgeschlagen, weil der Vertrag ${grund === "strasse_hausnummer_und_plz" ? "Straße, Hausnummer und Postleitzahl" : "Straße und Hausnummer"} dieses Objekts nennt.`
                : mehrereAnAnschrift.length >= 2
                  ? passende.length >= 2
                    ? `Die Anschrift aus dem Vertrag passt auf ${passende.map((p) => `„${p.name}“`).join(", ").replace(/, (?=[^,]*$)/, " und ")}. Deshalb wird keines vorgeschlagen — wählen Sie unten, welches gemeint ist.`
                    : `${anzahl(mehrereAnAnschrift.length)} Ihrer Objekte tragen die Anschrift aus dem Vertrag. Deshalb wird keines vorgeschlagen — wählen Sie unten, welches gemeint ist.`
                  /* Bis zum 2026-10-02 stand hier sonst "Keines Ihrer Objekte
                     traegt die Anschrift …" bzw. "Sie haben noch kein Objekt
                     angelegt …". Die Wahl darunter sagt dasselbe. Rueckmeldung
                     des Projektinhabers: die Texte koennen weg. */
                  : undefined
            }
            moeglichkeiten={[
              ...(hausWahl === "vorhanden" && objektId === "" ? [{ wert: "", text: "Objekt wählen" }] : []),
              /* Die Objekte an der Anschrift des Vertrags zuerst, dann die
                 uebrigen; jedes mit dem Text, der es von einem Nachbarn an
                 derselben Anschrift unterscheidet. */
              ...[
                /* Das vermutete Haus zuerst (#729). */
                ...(objekte ?? []).filter((o) => o.id === vermutet && !mehrereAnAnschrift.some((m) => m.id === o.id)),
                ...mehrereAnAnschrift,
                ...(objekte ?? []).filter((o) => o.id !== vermutet && !mehrereAnAnschrift.some((m) => m.id === o.id)),
              ]
                .map((o) => ({ wert: o.id, text: objektWahltext(o, objekte ?? [], true) })),
              { wert: NEUES_OBJEKT, text: "Neues Objekt, mit der Anschrift von oben" },
            ]}
            value={hausWahl === "neu" ? NEUES_OBJEKT : objektId}
            onChange={(e) => {
              if (e.target.value === NEUES_OBJEKT) {
                setHausWahl("neu");
              } else {
                setHausWahl("vorhanden");
                setObjektId(e.target.value);
              }
              setEinheitId(null);
              setZusammenlegungBestaetigt(false);
            }}
          />
        </div>

        {/* Die Strasse war nur bis auf Lesefehler gleich: "Brakonistrasse"
            und "Barkomistrasse" (Issue #432). Vorgeschlagen ist das Haus
            trotzdem, aber der Vermieter soll es ansehen. Trennen heisst hier:
            ein neues Objekt. → ADR 0213 */}
        {vorgeschlagenesHaus && vorschlag.objekt_vorschlag?.ungefaehr && hausWahl === "vorhanden" && objektId === vorgeschlagen ? (
          vorschlag.objekt_vorschlag.ort_abweichend ? (
            /* Nur der Ort weicht ab, etwa mit Stadtteil; die Strasse ist
               dieselbe (ADR 0223, #466). */
            /* Zu pruefen, an der Wahl selbst und ohne Kasten (ADR 0307,
               Stufe 2). */
            <p className="mt-a3 text-klein text-taupe">
              Im Vertrag steht „{vorschlag.objekt_vorschlag.ort_abweichend.gelesen}“, das Objekt liegt in
              „{vorschlag.objekt_vorschlag.ort_abweichend.bestand}“. Ist es dasselbe Objekt, bleibt es so. Sonst wählen Sie
              in der Liste „Neues Objekt“.
            </p>
          ) : (
            <p className="mt-a3 text-klein text-taupe">
              Die Straße ist nur fast gleich: im Vertrag steht „{strasse || "—"}“, das Objekt heißt „{vorgeschlagenesHaus.strasse} {vorgeschlagenesHaus.hausnummer}“.
              Ist es dasselbe Objekt, bleibt es so. Sonst wählen Sie in der Liste „Neues Objekt“.
            </p>
          )
        ) : null}

        {/* Eine Warnung und kein Verbot: Vorderhaus und Hinterhaus gibt es
            wirklich. Das Haekchen ist leer und bleibt es, bis der Vermieter
            es setzt. → ADR 0147 */}
        {belegtVon !== null ? (
          <Hinweis art="pruefen" titel="An dieser Anschrift steht bereits ein Objekt" className="mt-a4">
            <p>
              {belegtVon ? `Es heißt „${belegtVon}“. ` : ""}Zwei Gebäude an einer Anschrift
              gibt es — Vorderhaus und Hinterhaus. Ist dies das zweite, setzen
              Sie das Häkchen. Sonst wählen Sie oben das vorhandene Objekt.
            </p>
            <Kontrollkaestchen
              className="mt-a3"
              beschriftung="Das ist ein zweites Gebäude an derselben Anschrift"
              checked={anschriftBestaetigt}
              onChange={(e) => setAnschriftBestaetigt(e.target.checked)}
            />
          </Hinweis>
        ) : null}

        {/* Hier stand bis zum 2026-10-12 die Liste der vorhandenen Objekte,
            nur bei „Ein vorhandenes Objekt“; sie steht jetzt oben als
            einzige Wahl (Issue #936, Punkt 6). Heizungsart, Wirtschaftsjahr
            und Eigentuemergemeinschaft fragt die Pruefseite fuer ein neues
            Objekt nicht (ADR 0166, ADR 0337). */}

        {/* Ein Vertrag ueber eine Garage (ADR 0346, #981): zu welcher
            Wohnung sie gehoert, und die Pauschale. */}
        {istGaragenvertrag ? (
          <GarageAngaben vorschlag={vorschlag.garage ?? null} objekte={objekte ?? []} form={garagenform} onAendern={setGaragenform} />
        ) : null}

        {/* Beim Garagenvertrag heisst die Frage „Und die Garage?“, und die
            Liste nennt nur Garagen (#1322; Lasse am 2026-10-26). Bis dahin
            standen dort alle Einheiten, auch Wohnungen. */}
        <Radiogruppe beschriftung={garageGelesen ? "Und die Garage?" : "Und die Einheit?"} className="mt-a5" nebeneinander>
          <Radio name={`wohnung-${beleg.id}`} wert="neu" gewaehlt={wohnungWahl} onWaehlen={setWohnungWahl}
            /* Die Flaeche nur, wenn eine gelesen ist (ADR 0318, #786): fehlt
               sie, fragt erst die Abrechnung danach. */
            titel="Neu anlegen" hilfe={wert("wohnflaeche_hundertstel").trim() ? "Mit Lage und Fläche von oben" : "Mit der Lage von oben"} />
          <Radio name={`wohnung-${beleg.id}`} wert="vorhanden" gewaehlt={wohnungWahl} onWaehlen={setWohnungWahl}
            titel={garageGelesen ? "Eine vorhandene Garage" : "Eine vorhandene Einheit"} hilfe={hausWahl === "neu" ? "In einem neuen Objekt gibt es noch keine." : undefined} />
        </Radiogruppe>

        {wohnungWahl === "vorhanden" ? (
          <div className="mt-a4" data-sprungziel={`${beleg.id}:einheit`}>
            {/* Vermutet oder mehrere (#740, ADR 0294): der Satz des Servers
                an der Wahl, beide Werte als Zeile, und die Vermutung mit
                einem Klick (ADR 0307, Stufe 2). */}
            {einheitErkennung && einheitId === "" ? (
              <div className="mb-a2 flex flex-col gap-a1 text-klein text-taupe">
                <p>{einheitErkennung.satz}</p>
                {/* Nennt der Satz beide Werte schon, nicht noch einmal
                    (Issue #936, B2: zweimal fast dasselbe untereinander). */}
                {einheitErkennung.abweichungen.length > 0 && !nenntBeide(einheitErkennung.satz, einheitErkennung.abweichungen[0]) ? (
                  <p>Im Vertrag: „{einheitErkennung.abweichungen[0].gelesen}“, im Objekt: „{einheitErkennung.abweichungen[0].bestand}“.</p>
                ) : null}
                {vermuteteEinheit ? (
                  <Textknopf
                    onClick={() => { setEinheitId(vermuteteEinheit); setZusammenlegungBestaetigt(false); }}
                    className="self-start text-klein"
                  >
                    „{haus?.einheiten.find((x) => x.id === vermuteteEinheit)?.bezeichnung ?? "Diese Einheit"}“ wählen
                  </Textknopf>
                ) : null}
              </div>
            ) : null}
            <Liste
              beschriftung="Einheit"
              moeglichkeiten={[
                { wert: "", text: haus ? (haus.einheiten.length ? "Einheit wählen" : "Dieses Objekt hat noch keine Einheit") : "Zuerst ein vorhandenes Objekt wählen" },
                /* Mit dem aktuellen Mieter: zwei Wohnungen im Erdgeschoss
                   haelt man am Namen auseinander, nicht an der Lage. Der
                   Name aus dem Hauptmieter - `bezeichnung` kommt vom Server
                   leer (lib/server/stammdaten.ts). */
                /* Die Kandidaten der Erkennung zuerst (#740). */
                ...[...(haus?.einheiten ?? [])].filter((e) => !garageGelesen || e.nutzungsart === "garage").sort((a, b) => Number(einheitKandidaten.includes(b.id)) - Number(einheitKandidaten.includes(a.id))).map((e) => (
                  { wert: e.id, text: einheitWahltext(e, (haus?.einheiten ?? []).indexOf(e) + 1) }
                )),
              ]}
              value={einheitId}
              onChange={(e) => { setEinheitId(e.target.value); setZusammenlegungBestaetigt(false); }}
              disabled={hausWahl === "neu" || !haus}
            />
          </div>
        ) : null}

        {/* Die Zusammenlegung (ADR 0213, Punkt 5): der Vertrag kommt an eine
            Wohnung, die schon Mieter hat. Markiert und nie still - der
            Vermieter bestaetigt, trennt, oder legt einen aelteren Vertrag als
            frueheren ab. Der Satz kommt vom Server; die Oberflaeche rechnet
            die Enden nicht nach. */}
        {wohnungWahl === "vorhanden" && (vorgeschlageneWohnung || vomServer || zusammenlegung) ? (
          <Hinweis
            art="pruefen"
            titel={
              alsFrueher ? "Ein früherer Vertrag dieser Einheit"
              : ueberschneidung ? "Der Vertrag überschneidet sich"
              : zusammenlegung || vomServer ? "Zusammengelegt, bitte prüfen"
              : "Die Einheit ist wiedererkannt"
            }
            className="mt-a4"
          >
            {vorgeschlageneWohnung && einheitVorschlag ? <p>{einheitVorschlag.satz}</p> : null}
            {vomServer ? <p className="mt-a2">{vomServer.satz}</p>
              : zusammenlegung?.satz ? <p className="mt-a2">{zusammenlegung.satz}</p> : null}
            {brauchtBestaetigung ? (
              <Kontrollkaestchen
                className="mt-a3"
                beschriftung="Ja, das ist dieselbe Einheit. So zusammenlegen."
                checked={zusammenlegungBestaetigt}
                onChange={(e) => setZusammenlegungBestaetigt(e.target.checked)}
              />
            ) : null}
            {/* Unter dem Text und nicht als Aktion daneben: neben dem Satz
                blieb in der Spalte am Blatt kaum Breite fuer ihn. */}
            <Textknopf onClick={trennen} className="mt-a3">Trennen: als neue Einheit anlegen</Textknopf>
          </Hinweis>
        ) : null}
      </Abschnitt>

      {/* Die Mieterhoehungen standen hier, nach der Zuordnung, bis zum
          2026-10-13. Seit #905 (Notiz 23) direkt unter den Angaben aus dem
          Vertrag, bei Miete und Vorauszahlung. */}

      <div className="mt-a4 rounded-[var(--radius-behaelter)] bg-beige-08 p-a4 text-klein">
        {/* Beim frueheren Vertrag entsteht nichts im Bestand; der Satz sagt
            das, statt ein Mietverhaeltnis anzukuendigen (ADR 0213). */}
        {alsFrueher ? (
          <p>
            Angelegt wird nichts. Der Vertrag von <strong>{`${vorname} ${nachname}`.trim() || "—"}</strong>
            {beginn ? <> ab dem <span className="zahlen">{datum(beginn)}</span></> : null} bleibt als früherer
            Vertrag der Einheit bei den Dokumenten.
          </p>
        ) : (
          <p>
            Angelegt wird ein Mietverhältnis für <strong>{`${vorname} ${nachname}`.trim() || "—"}</strong>
            {beginn ? <> ab dem <span className="zahlen">{datum(beginn)}</span></> : null}
            {auszug ? <> bis zum Auszug am <span className="zahlen">{datum(auszug)}</span></> : null}
            {weitere.length > 0 ? <> mit {weitere.length === 1 ? "einer weiteren Person" : `${anzahl(weitere.length)} weiteren Personen`}</> : null}
            {kaltmiete !== null ? <>, Kaltmiete <span className="zahlen">{betragEur(kaltmiete)}</span> je Monat</> : null}
            {erhoehungenMit > 0 ? <>, dazu {erhoehungenMit === 1 ? "eine Mieterhöhung als Mietstufe" : `${erhoehungenMit} Mieterhöhungen als Mietstufen`}</> : null}.
          </p>
        )}
        {/* Bis zum 2026-09-19 stand hier noch der Satz "Weitere Mietstufen,
            Vorauszahlungen und Personenzahlen aendern Sie spaeter im Schritt
            Mieter". Er stammt aus der Zeit, in der hier nichts zu aendern war,
            und widerspricht dem Bildschirm, auf dem er steht. */}

      </div>


      {versucht && !uebernommenHier && fehltVorher.length > 0 ? (
        <Hinweis art="fehler" titel="Es fehlt noch etwas" className="mt-a4">
          <ul className="list-disc pl-a4">
            {fehltVorher.map((s, i) => <li key={i}>{s}</li>)}
          </ul>
        </Hinweis>
      ) : fehler ? (
        <Hinweis art="fehler" titel={maengel.length ? "Es fehlt noch etwas" : "Nicht übernommen"} className="mt-a4">
          {maengel.length ? (
            <ul className="list-disc pl-a4">
              {maengel.map((m, i) => <li key={i}>{m}</li>)}
            </ul>
          ) : fehler}
        </Hinweis>
      ) : null}

      <div className="mt-a4 flex flex-wrap justify-end gap-a3">
        {/* "Mieter ausgezogen" (ADR 0223, #465): ein Fenster fragt den Tag
            des Auszugs, der Server sagt, was folgt. Neben dem Hauptknopf,
            weil es die andere Antwort auf dieselbe Frage ist: was wird aus
            diesem Vertrag? */}
        {!auszug && !auszugUnbekannt ? (
          <Knopf art="still" onClick={() => setAuszugsfenster({ schritt: "datum", datum: "" })} disabled={laeuft}>
            Mieter ausgezogen
          </Knopf>
        ) : null}
        {/* Ein aelterer Vertrag wird nicht uebernommen, sondern abgelegt
            (ADR 0213, Punkt 4). Dann ist das der eine Hauptknopf; wer das
            nicht will, trennt im Kasten darueber. */}
        {alsFrueher ? (
          <Knopf art="primaer" onClick={ablegen} disabled={laeuft || (!auszug && (!objektId || !einheitId || !beginn))}>
            {laeuft ? "Wird abgelegt …" : "Als früheren Vertrag ablegen"}
          </Knopf>
        ) : (
          <>
            <Knopf art="primaer" onClick={() => void uebernehmen()} disabled={laeuft}>
              {laeuft ? "Wird angelegt …" : "Übernehmen und anlegen"}
            </Knopf>
          </>
        )}
      </div>

      {auszugsfenster ? (
        <MieterAusgezogen
          belegId={beleg.id}
          anfang={auszugsfenster}
          ablage={ablageBeimAuszug}
          onNochOffen={(d) => { setAuszug(d); setAuszugUnbekannt(false); setAuszugsfenster(null); }}
          onUnbekannt={() => { setAuszug(null); setAuszugUnbekannt(true); setAuszugsfenster(null); }}
          onAbgelegt={(a) => { setAuszugsfenster(null); onAbgelegt(a); }}
          onSchliessen={() => setAuszugsfenster(null)}
        />
      ) : null}
      {willFenster && warteschlange.erster === beleg.id && vermieterBefund?.schluessel && vermieterAbgleich ? (
        <AbgleichVermieter
          belegId={beleg.id}
          schluessel={vermieterBefund.schluessel}
          abgleich={vermieterAbgleich}
          onSchliessen={abgleichZu}
          /* Die Antwort gilt je Name fuer alle Vertraege (#910): alle
             Vorschlaege neu. */
          onBeantwortet={async ({ ausgezogen }) => {
            /* Ausgezogen: weiter zu „Mieter ausgezogen“ auf dieser Karte, ohne
               sie neu aufzubauen (ADR 0223). */
            if (ausgezogen) {
              abgleichZu();
              setAuszugsfenster({ schritt: "datum", datum: "" });
              return;
            }
            /* Sonst alle Vorschlaege neu, und erst danach zu: die anderen
               Vertraege desselben Namens kennen die Antwort dann schon, und
               das naechste Fenster geht nicht mehr auf (Nachpruefung von
               #910/#945, 2026-10-30). Vorher ging dieses Fenster zuerst zu,
               und das naechste stand mit dem alten Vorschlag sofort da. */
            await (onNamensrolle ?? onNeuLaden)();
            abgleichZu();
          }}
        />
      ) : null}
    </>
  );
}

/* Nach der Uebernahme: die gespeicherten Angaben, nicht die gelesenen.
   Seit dem 2026-10-02, Rueckmeldung des Projektinhabers: wer nach der
   Uebernahme einen Fehler bemerkt, muss ihn hier berichtigen koennen. Bis
   dahin stand hier die Leseansicht mit den Werten des Blattes - auch dort, wo
   der Vermieter beim Pruefen etwas geaendert hatte.

   Gefunden wird das Mietverhaeltnis ueber seine `beleg_id`. Jede Zeile traegt
   den Haken; der Stift oeffnet die Aenderungskarte (components/
   aenderungskarte.tsx) am Block, zu dem die Angabe gehoert - Objekt, Einheit
   oder Mietverhaeltnis -, und speichert dort ueber den frisch geholten
   Bestand. Ohne Stift bleibt, was die Karte nicht aendert (Nutzung, weitere
   Mieter): das geschieht im Schritt "Mieter" bzw. am Objekt.

   Gibt es kein Mietverhaeltnis zu diesem Blatt (frueherer Vertrag, Bestand
   laedt noch), gibt der Baustein null zurueck und die Leseansicht bleibt. */
/* Welche gelesene Sache zu welcher im Bestand gehoert (#935, Notiz 11): je
   Sache des Bestands der Schluessel ihres Rahmens (`schluesselDerSachen`), oder
   null. Zuerst nach Art und Lage gleich, dann nach der Art allein. Passt auf
   einer Seite mehr als eine, entscheidet der Betrag: die gelesene Sache, deren
   Betrag unter den Stufen der Sache im Bestand vorkommt, und das nur, wenn es
   auf beiden Seiten genau eine solche gibt (zwei Garagen, eine im Formular
   entfernt). Sonst keine Stelle: lieber nichts leuchten als die Stelle einer
   anderen Sache. Eine gelesene Sache ohne Fundstelle vergibt keinen
   Schluessel. */
export function stellenDerSachen(
  bestand: readonly { art_code: string; bezeichnung?: string | null; betraege?: readonly { betrag_cent: number }[] }[],
  gelesen: readonly Pick<Vorschlagsmietsache, "art_code" | "bezeichnung" | "fundstelle" | "betrag_cent">[],
): (string | null)[] {
  const lage = (b: string | null | undefined) => (b ?? "").trim().toLowerCase();
  const frei = new Set(gelesen.map((_, j) => j));
  const ergebnis: (number | null)[] = bestand.map(() => null);
  const betragPasst = (j: number, n: number) =>
    gelesen[j].betrag_cent !== null && (bestand[n].betraege ?? []).some((x) => x.betrag_cent === gelesen[j].betrag_cent);
  /* Je Durchgang: welche gelesenen Sachen zur Sache i passen, und welche
     noch offenen Sachen im Bestand zu denselben gelesenen passen. */
  const durchgang = (passt: (j: number, n: number) => boolean) => {
    bestand.forEach((_, i) => {
      if (ergebnis[i] !== null) return;
      const kandidaten = [...frei].filter((j) => passt(j, i));
      const gleiche = bestand.map((_, n) => n).filter((n) => ergebnis[n] === null && kandidaten.some((j) => passt(j, n)));
      let j: number | null = null;
      if (kandidaten.length === 1 && gleiche.length === 1) j = kandidaten[0];
      else {
        const nachBetrag = kandidaten.filter((k) => betragPasst(k, i));
        if (nachBetrag.length === 1 && gleiche.filter((n) => betragPasst(nachBetrag[0], n)).length === 1) j = nachBetrag[0];
      }
      if (j !== null) { ergebnis[i] = j; frei.delete(j); }
    });
  };
  durchgang((j, n) => gelesen[j].art_code === bestand[n].art_code && lage(gelesen[j].bezeichnung) === lage(bestand[n].bezeichnung));
  durchgang((j, n) => gelesen[j].art_code === bestand[n].art_code);
  const schluessel = schluesselDerSachen(gelesen);
  return ergebnis.map((j) => (j !== null && gelesen[j].fundstelle ? schluessel[j] : null));
}

/* Die Stelle der weiteren Person nach der Uebernahme (#935, Notiz 11): der
   Rahmen der gelesenen Person (`mieter.N`, N ab 2), deren Name dem im
   Bestand gleicht - ohne Leerzeichen am Rand, ohne Gross- und
   Kleinschreibung. Passt keine oder mehr als eine, keine Stelle. Bis zum
   2026-10-10 leuchtete hier fest `mieter.2`, auch wenn der Vermieter die
   zweite Person im Formular entfernt und die dritte behalten hatte. */
export function stelleDerWeiterenPerson(
  name: string,
  gelesen: readonly Pick<Vorschlagsmieter, "vorname" | "nachname">[],
): string | null {
  const glatt = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();
  const gesucht = glatt(name);
  if (!gesucht) return null;
  const treffer = gelesen.flatMap((m, i) => (i > 0 && glatt(`${m.vorname ?? ""} ${m.nachname}`) === gesucht ? [i] : []));
  return treffer.length === 1 ? `mieter.${treffer[0] + 1}` : null;
}

/* Der Schluessel der Lesung, an dem `<Uebernahme>` haengt (#935): der Beleg
   und die Fundstellen der gelesenen Personen. Das Formular baut die
   weiteren Personen nur beim ersten Zeichnen aus dem Vorschlag, ihre Rahmen
   (`mieter.N`) dagegen bei jedem. Kommt eine neue Lesung mit anderen
   Personen, faengt das Formular deshalb neu an.

   Die Sachen stehen absichtlich nicht darin. Bis zum 2026-10-10 standen sie
   darin, und die Antwort "Gehoert zur Monatsmiete" bei einer einmaligen
   Zahlung baute das ganze Formular neu auf: der Server nimmt die Zeile
   wieder unter die Sachen, die Liste aendert sich, und alle Eingaben waren
   weg (Durchsicht 2, N1). Seither haengt der Schluessel einer Sache an ihrer
   Stelle im Vertrag (`schluesselDerSachen`), und `sachenNachVorschlag`
   gleicht die Liste ab, ohne das Formular anzufassen. Eine Antwort auf eine
   Rueckfrage aendert keine Fundstelle einer Person: dann bleibt der
   Schluessel, und was der Vermieter eingetragen hat, bleibt stehen. */
export function lesungsSchluessel(v: Pick<Vertragsvorschlag, "beleg_id" | "mieter">): string {
  const ort = (f: Fundstelle | null | undefined) =>
    f ? `${f.seite}:${f.kasten.links}:${f.kasten.oben}:${f.kasten.breite}:${f.kasten.hoehe}` : "-";
  return [v.beleg_id, (v.mieter ?? []).map((m) => ort(m.fundstelle)).join(",")].join("|");
}

/* Der Betrag einer Sache, der heute gilt: die Stufe mit dem spaetesten
   Beginn, der nicht nach heute liegt, sonst die frueheste. Ausgewaehlt, nicht
   gerechnet. */
export function heutigerSachbetrag(betraege: readonly { gueltig_ab: string; betrag_cent: number }[], heute: string): number | null {
  const sortiert = [...betraege].sort((a, b) => a.gueltig_ab.localeCompare(b.gueltig_ab));
  return (sortiert.filter((x) => x.gueltig_ab <= heute).pop() ?? sortiert[0])?.betrag_cent ?? null;
}

function Uebernommeneangaben({
  belegId,
  objekte,
  onNeuLaden,
  gelesen = [],
  gelesenePersonen = [],
  aktiv = null,
  stelleDa = () => false,
  onWaehle,
}: {
  belegId: string;
  objekte: Objekt[] | null;
  onNeuLaden: () => void | Promise<void>;
  /* Die Stellen im Vertrag (#935, Notiz 11): die gelesenen Sachen fuer ihre
     Rahmen, ob das Blatt einen Rahmen hat, und welcher leuchtet. Die Zeile
     zeigt den gespeicherten Wert, der Rahmen die Stelle, an der gelesen
     wurde - auch wenn der Vermieter den Wert danach berichtigt hat. */
  gelesen?: readonly Vorschlagsmietsache[];
  /* Die gelesenen Personen, in der Reihenfolge des Vertrags: die weitere
     Person leuchtet nur, wenn ihr Name zu einer davon passt. */
  gelesenePersonen?: readonly Vorschlagsmieter[];
  aktiv?: string | null;
  stelleDa?: (schluessel: string) => boolean;
  onWaehle?: (schluessel: string | null) => void;
}) {
  const [offen, setOffen] = useState<number | null>(null);
  const treffer = (objekte ?? [])
    .flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse.map((mv, nummer) => ({ o, e, mv, nummer }))))
    .find((t) => t.mv.beleg_id === belegId);
  if (!treffer || !objekte) return null;
  const { o, e, mv, nummer } = treffer;
  const ziele: Aenderungsziel[] = [
    { art: "objekt", objektId: o.id },
    { art: "einheit", objektId: o.id, einheitId: e.id },
    { art: "mietverhaeltnis", objektId: o.id, einheitId: e.id, mietverhaeltnisId: mv.id, nummer },
  ];
  /* Die heute geltende Stufe: die ohne Ende. */
  const kaltmiete = mv.kaltmieten?.find((k) => !k.gueltig_bis)?.betrag_cent ?? mv.kaltmiete_cent;
  const vz = mv.vorauszahlungen.find((v) => !v.gueltig_bis) ?? mv.vorauszahlungen[0] ?? null;
  const weitere = (mv.mieter ?? []).slice(1).map((m) => `${m.vorname} ${m.nachname}`.trim()).filter(Boolean);
  /* Die mitvermieteten Sachen, wie sie im Bestand stehen (#935,
     B-fundstellen-3): bis zum 2026-10-10 fehlten sie hier, und die Garage
     verschwand nach dem Uebernehmen aus der Karte. */
  const sachen = mv.mietsachen ?? [];
  const sachstellen = stellenDerSachen(sachen, gelesen);
  const heute = heuteOrtszeit();
  /* `stelle`: der Schluessel des Rahmens, wie auf der Pruefseite
     (`stelleImVertrag`). Die weiteren Personen nur, wenn es eine ist: bei
     mehreren stuende eine Zeile fuer alle, und eine Stelle fuer eine. */
  const zeilen: { schluessel: string; beschriftung: string; wert: string | null; ziel: number | null; stelle: string | null }[] = [
    { schluessel: "anschrift", beschriftung: "Anschrift", wert: [`${o.strasse} ${o.hausnummer}`.trim(), `${o.plz} ${o.ort}`.trim()].filter(Boolean).join(", ") || null, ziel: 0, stelle: stelleImVertrag("objekt") },
    { schluessel: "lage", beschriftung: EINHEIT_BESCHRIFTUNG, wert: e.bezeichnung || null, ziel: 1, stelle: stelleImVertrag("einheit") },
    ...(e.wohnungsnummer ? [{ schluessel: "wohnungsnummer", beschriftung: "Wohnungsnummer", wert: e.wohnungsnummer, ziel: null, stelle: null }] : []),
    { schluessel: "zimmer", beschriftung: "Zimmer", wert: e.zimmer !== null ? String(e.zimmer) : null, ziel: 1, stelle: stelleImVertrag("zimmer") },
    { schluessel: "wohnflaeche", beschriftung: "Wohnfläche", wert: e.wohnflaeche_m2 !== null ? flaeche(e.wohnflaeche_m2) : null, ziel: 1, stelle: stelleImVertrag("wohnflaeche_hundertstel") },
    { schluessel: "nutzung", beschriftung: "Nutzung", wert: NUTZUNGSARTEN.find((n) => n.wert === e.nutzungsart)?.text ?? null, ziel: null, stelle: stelleImVertrag("nutzungsart") },
    { schluessel: "beginn", beschriftung: "Mietbeginn", wert: datum(mv.beginn), ziel: 2, stelle: stelleImVertrag("beginn") },
    /* Ein vorlaeufiges Ende traegt das Kennzeichen wie im Schritt Mieter
       (ADR 0336, Nachpruefung #913). */
    { schluessel: "ende", beschriftung: "Mietende", wert: mv.ende ? `${datum(mv.ende)}${mv.ende_vorlaeufig ? ` (${VORLAEUFIG})` : ""}` : "Unbefristet", ziel: 2, stelle: stelleImVertrag("ende") },
    { schluessel: "kaltmiete", beschriftung: "Kaltmiete je Monat", wert: betragEur(kaltmiete), ziel: 2, stelle: stelleImVertrag("kaltmiete_cent") },
    { schluessel: "kaution", beschriftung: "Kaution", wert: betragEur(mv.kaution_cent), ziel: 2, stelle: stelleImVertrag("kaution_cent") },
    { schluessel: "vz_bk", beschriftung: "Vorauszahlung Betriebskosten", wert: vz ? betragEur(vz.betriebskosten_cent) : null, ziel: 2, stelle: stelleImVertrag("vorauszahlung_betriebskosten_cent") },
    { schluessel: "vz_hk", beschriftung: "Vorauszahlung Heizkosten", wert: vz ? betragEur(vz.heizkosten_cent) : null, ziel: 2, stelle: stelleImVertrag("vorauszahlung_heizkosten_cent") },
    { schluessel: "hauptmieter", beschriftung: "Hauptmieter", wert: `${mv.hauptmieter.vorname} ${mv.hauptmieter.nachname}`.trim() || null, ziel: 2, stelle: stelleImVertrag("mieter_vorname") },
    ...(weitere.length ? [{ schluessel: "weitere", beschriftung: "Weitere Personen im Vertrag", wert: weitere.join(", "), ziel: null, stelle: weitere.length === 1 ? stelleDerWeiterenPerson(weitere[0], gelesenePersonen) : null }] : []),
    ...sachen.map((x, i) => {
      const cent = heutigerSachbetrag(x.betraege, heute);
      return { schluessel: `sache-${i}`, beschriftung: sachenname({ art_code: x.art_code, bezeichnung: x.bezeichnung ?? null, nummer: x.nummer }), wert: cent === null ? null : betragEur(cent), ziel: null, stelle: sachstellen[i] };
    }),
    /* Die Vermerke der Einheit, ohne Betrag (ADR 0339, #909). */
    ...(e.vermerke ?? []).map((v, i) => ({ schluessel: `vermerk-${i}`, beschriftung: vermerktext(v), wert: VERMERKE_SATZ, ziel: null, stelle: null })),
  ];
  return (
    <>
      <ul className="border-t border-beige-32" onMouseLeave={onWaehle ? () => onWaehle(null) : undefined}>
        {zeilen.map((z) => {
          /* Hover und Fokus wie vor der Uebernahme (#935, Notiz 11). */
          const stelle = z.stelle !== null && onWaehle && stelleDa(z.stelle) ? z.stelle : null;
          return (
          <li
            key={z.schluessel}
            className={
              "border-b border-beige-32 py-a3 px-a2 -mx-a2 uebergang-bedien " +
              (stelle === null ? "" : aktiv === stelle ? "bg-navy-08" : "hover:bg-beige-08")
            }
            onMouseEnter={onWaehle ? () => onWaehle(stelle) : undefined}
            onFocus={onWaehle ? () => onWaehle(stelle) : undefined}
          >
            <Klarzeile
              beschriftung={z.beschriftung}
              wert={z.wert}
              bestaetigt
              onBearbeiten={z.ziel === null ? undefined : () => setOffen(z.ziel)}
            />
          </li>
          );
        })}
      </ul>
      {offen !== null ? (
        <Aenderungskarten
          ziele={ziele}
          beginnBei={offen}
          objekte={objekte}
          angesehen={() => {}}
          neuLaden={async () => {
            await onNeuLaden();
          }}
          schliessen={() => setOffen(null)}
        />
      ) : null}
    </>
  );
}

/* ---------------------------------------------------------------------------
   Die Karte je Vertrag.
   --------------------------------------------------------------------------- */
/* Ein ohne Blick uebernommener Vertrag aus der Zeit vor ADR 0329, der noch
   auf die Bestaetigung wartet (ADR 0206). Zugeklappt und aufgeklappt
   derselbe Kasten. */
function NochNichtBestaetigt({ fehler, laeuft, onBestaetigen, className = "" }: {
  fehler: string | null;
  laeuft: boolean;
  onBestaetigen: () => void;
  className?: string;
}) {
  return (
    <Hinweis art="pruefen" titel="Noch nicht bestätigt" className={className}>
      <p>
        Ohne Prüfbildschirm übernommen und noch nicht von Ihnen bestätigt. Bis dahin hält die
        Abrechnung an diesem Vertrag an.
      </p>
      {fehler ? <p className="mt-a2 text-red">{fehler}</p> : null}
      <Knopf art="sekundaer" groesse="klein" onClick={onBestaetigen} disabled={laeuft} className="mt-a3">
        {laeuft ? "Wird bestätigt …" : "Angaben bestätigen"}
      </Knopf>
    </Hinweis>
  );
}

/* Der Erfolgsmoment einer zugeklappten Karte (ADR 0333, Punkt 3): die
   Marke "erledigt" aus dem Designsystem (Haken 14px in `--color-green` auf
   `--color-green-08`, 20px) und ein Satz. Mit `ploppt` erscheint der Haken
   kurz gross und setzt sich; bei reduzierter Bewegung steht er gleich da.
   `role="status"`, damit eine Vorlesehilfe den Satz meldet.

   `seit`: wann die Karte zuging. Nur wer innerhalb von `PLOPP_FENSTER_MS`
   danach erscheint, ploppt: baut die Seite die Karte spaeter neu auf (ein
   neues Objekt, eine neue Ordnung), steht der Haken still, statt ein zweites
   Mal aufzuspringen. Nach dem Ende faellt die Klasse weg, damit ein
   Umstellen im Baum die Animation nicht neu startet. */
export const PLOPP_FENSTER_MS = 2500;
export function ploppt(seit: number | null | undefined, jetzt: number): boolean {
  return seit != null && jetzt - seit >= 0 && jetzt - seit < PLOPP_FENSTER_MS;
}
function Erfolgszeile({ satz, seit = null }: { satz: string; seit?: number | null }) {
  const [laeuft, setLaeuft] = useState(() => ploppt(seit, Date.now()));
    return (
    <p className="mt-a2 flex items-center gap-a2 text-klein text-text" role="status">
      <span
        aria-hidden="true"
        className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-green-08 text-green ${laeuft ? "haken-ploppt" : ""}`}
        onAnimationEnd={() => setLaeuft(false)}
      >
        <IconHaken groesse={14} />
      </span>
      {satz}
    </p>
  );
}

export type Ohneblick = {
  /* Die letzte Frage ist beantwortet: die Karte ist zu (`zu_nach_antwort`). */
  nachAntwort: boolean;
  /* Die Uebernahme ohne Blick ging nicht: die Karte zeigt die Pruefseite. */
  abgelehnt: boolean;
  /* Die Seite kann ohne Blick nicht uebernehmen, obwohl der Server klar
     gelesen meldet (`vertragOhneBlick` ergibt nichts): dann die
     Zusammenfassung mit „Anlegen“ (ADR 0417, #1319). Freiwillig. */
  unmoeglich?: boolean;
  /* Warum die Karte nach dem Zuklappen wieder aufging; steht oben in der
     Karte, und die Seite rollt dorthin zurueck (ADR 0333, Punkt 3). */
  grund: string | null;
  /* Vor dem Abschicken der letzten Antwort: zuklappen, ohne zu warten. */
  onLetzteAntwort: () => void;
  /* Die Antwort fuehrte nicht zur Uebernahme: wieder auf, mit Grund. */
  onAntwortZurueck: (grund: string) => void;
  /* Die Karte haelt ihre Ansicht fest (angesehen oder bearbeitet): dann
     uebernimmt die Seite sie nicht von selbst. */
  onFestgehalten: (fest: boolean) => void;
};

type VertragspruefungProps = {
  beleg: Beleg;
  /* Null, solange er laedt oder es keinen gibt. */
  vorschlag: Vertragsvorschlag | null;
  fehler: string | null;
  /* Die Haeuser im Bestand, fuer die Wahl beim Uebernehmen. Null: laden noch. */
  objekte: Objekt[] | null;
  /* Die Kennungen der Haeuser beim ersten Laden der Seite, fuer jede
     Uebernahme unveraendert (#1395, ADR 0416, Punkt 5). Nicht nach einer
     Uebernahme neu setzen: sonst kennt die Liste das eben entstandene Haus,
     und der naechste Vertrag fragt wieder nach dem zweiten Gebaeude. */
  bekannteObjekte?: string[] | null;
  /* Die Antwort auf die Uebernahme, wenn sie in dieser Sitzung war: dann
     nennt die Zusammenfassung Haus und Wohnung, wie sie jetzt dastehen. */
  uebernommen?: Uebernommen | null;
  onUebernommen: (u: Uebernommen) => void;
  /* Nach dem Ablegen als frueherer Vertrag (ADR 0213): die Seite laedt neu. */
  onAbgelegt: (a: Abgelegt) => void;
  /* Nach dem Entfernen des Blatts (Issue #359): die Seite laedt neu. */
  onEntfernt: () => void | Promise<void>;
  /* Nach der Bestaetigung einer Uebernahme ohne Pruefbildschirm (ADR 0206):
     die Seite laedt neu. Ohne: die Seite laedt selbst nach dem Entfernen. */
  onBestaetigt?: () => void | Promise<void>;
  /* Der Vorschlag der Mehrheit fuer die Strasse (ADR 0235, Punkt 6). */
  mehrheit?: Strassenmehrheit | null;
  /* Nach dem Bestaetigen oder Zuruecknehmen der Art (ADR 0234): die Seite
     holt Liste und Vorschlag neu. Ohne: wie nach dem Entfernen. */
  onArtGeaendert?: () => void | Promise<void>;
  /* Nach dem Berichtigen eines uebernommenen Vertrags (2026-10-02): die Seite
     holt die Objekte neu, damit die Karte die gespeicherten Werte zeigt. Ohne:
     wie nach dem Bestaetigen der Art. */
  onBestandNeu?: () => void | Promise<void>;
  /* Holt nur den Vorschlag dieses Vertrags neu und behaelt die Karte
     (Einmalzahlungs-Frage, ADR 0257). Ohne: die Antwort steht, die
     Summenprobe zeigt den Stand von vorher bis zum naechsten Laden. */
  onVorschlagNeu?: (stand?: Rueckfragestand | null) => void | Promise<void>;
  /* Nach einer Rolle im Vermieter-Fenster (#910): alle offenen Vorschlaege
     der Seite neu, denn die Rolle gilt fuer den Namen in allen Vertraegen.
     Ohne: wie nach dem Bestaetigen der Art. */
  onNamensrolle?: () => void | Promise<void>;
  /* Die Seite eines Dokuments zeigt Name, Stift und Dateinamen schon im
     eigenen Kopf: dann laesst die Karte sie weg, statt sie direkt darunter
     ein zweites Mal zu zeigen (2026-10-07). Entfernen und Aufteilen bleiben. */
  imSeitenkopf?: boolean;
  /* Uebernimmt die Seite selbst, was ohne Pruefseite geht (die Einrichtung
     mit `vertragOhneBlick`), sagt sie hier, wie es um diesen Vertrag steht
     (ADR 0333). Ohne: wie auf der Seite eines Dokuments, wo nichts von selbst
     uebernommen wird und "ohne Pruefseite" die Pruefseite zeigt. */
  ohneBlick?: Ohneblick | null;
  /* Wann diese Karte in dieser Sitzung zuging (nach der letzten Antwort oder
     dem Uebernehmen): dann erscheint der Haken mit Erfolgsmoment. */
  zugegangenAm?: number | null;
  /* In der Einrichtung (ADR 0333, Punkt 5): die Vorauszahlung Betriebskosten
     steht nicht von selbst auf "prüfen". */
  einrichtung?: boolean;
};

/* Die Huelle merkt, ob die Karte im Fenster steht und ob darin etwas
   eingetragen wurde (ADR 0333, Punkt 1). Eine Huelle und nicht die Karte
   selbst, weil die Karte je nach Zustand verschiedene Wurzeln hat. */
export function Vertragspruefung(p: VertragspruefungProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [sichtbar, setSichtbar] = useState(false);
  const [bearbeitet, setBearbeitet] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const beobachter = new IntersectionObserver(([e]) => setSichtbar(e.isIntersecting), { threshold: 0.1 });
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);
  return (
    <div ref={ref} onInputCapture={() => setBearbeitet(true)} onChangeCapture={() => setBearbeitet(true)}>
      <Vertragskarte {...p} sichtbar={sichtbar} bearbeitet={bearbeitet} />
    </div>
  );
}

function Vertragskarte({
  beleg,
  vorschlag: gelesen,
  fehler,
  objekte,
  bekannteObjekte,
  uebernommen = null,
  onUebernommen,
  onAbgelegt,
  onEntfernt,
  onBestaetigt,
  onArtGeaendert,
  onBestandNeu,
  onVorschlagNeu,
  onNamensrolle,
  mehrheit = null,
  imSeitenkopf = false,
  ohneBlick = null,
  einrichtung = false,
  zugegangenAm = null,
  sichtbar,
  bearbeitet,
}: VertragspruefungProps & { sichtbar: boolean; bearbeitet: boolean }) {
  /* Die Befunde mit den Saetzen der Oberflaeche, wo es welche gibt (ADR 0049,
     Issue #350). Einmal hier, damit Feld, Leseansicht und Sammelliste
     denselben Satz zeigen. */
  /* Die Summenprobe (`vertrag_gesamtmiete`) stand vom 2026-10-02 bis zur
     Erledigung von Issue #590 hier ausgefiltert: sie rechnete eine einmalige
     Abloese als Monatsmiete mit. Seit ADR 0257 (#599) zaehlt eine
     Einmalzahlung nicht mehr als Miete, und die Probe zeigt sich wieder. */
  /* `{ ...b, ...mitSatz(b) }`: der Satz der Oberflaeche, ohne Schluessel und
     Antwort des Hinweises (ADR 0256) zu verlieren. */
  const vorschlag = gelesen ? { ...gelesen, befunde: gelesen.befunde.map((b) => ({ ...b, ...mitSatz(b) })) } : null;
  /* Gezielte Rueckfragen (ADR 0297, Issue #744): bei hoechstens drei offenen
     Punkten nur diese Fragen statt des ganzen Bildschirms. "Stattdessen alle
     Angaben prüfen" oeffnet ihn trotzdem. */
  const [allesPruefen, setAllesPruefen] = useState(false);
  const rueckfragen = vorschlag?.rueckfragen ?? null;
  /* In der Einrichtung faengt das Dokument vergroessert an (#920, Notiz 8;
     Wahl Nico am 2026-10-12). Eine eigene Wahl des Vermieters gilt vor. */
  useFokusVorgabe(einrichtung);
  /* Ein Mieterhoehungsschreiben links statt des Vertrags (#920, Notiz 15):
     „Schreiben ansehen“ an seiner Karte rechts, „Zurück zum Vertrag“ ueber
     dem Blatt. */
  const [schreibenLinks, setSchreibenLinks] = useState<Vertragsanpassung | null>(null);
  const [schreibenSeite, setSchreibenSeite] = useState(1);
  const schreibenBlatt = useBlatt(schreibenLinks?.beleg_id ?? "", schreibenLinks !== null);
  const linkeSpalte = useRef<HTMLDivElement | null>(null);
  function schreibenAnsehen(a: Vertragsanpassung | null) {
    setSchreibenLinks(a);
    setSchreibenSeite(1);
    /* Am Handy steht das Blatt ueber den Werten: dorthin rollen. */
    if (a) linkeSpalte.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  /* Der gebildete Name (ADR 0113): "Mietvertrag – Anschrift – Wohnung".
     Nach dem Umbenennen gilt der neue sofort (ADR 0277, #651). */
  const [umbenannt, setUmbenannt] = useState<BelegUmbenannt | null>(null);
  const name = umbenannt?.name ?? beleg.name;
  /* Die Ueberschrift nach der Regel, klein darunter der Dateiname, und immer
     umbenennbar (Lasse, 2026-10-04, #651). In jedem Zustand der Karte. */
  const ueberschrift = imSeitenkopf ? <div className="min-w-0 flex-1" /> : (
    <div className="min-w-0 flex-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-a2">
        <h3 className="min-w-0 truncate">{name}</h3>
        <Umbenennen
          beleg={umbenannt ? { id: beleg.id, name_von_hand: umbenannt.name_von_hand, name_nach_regel: umbenannt.name_nach_regel } : beleg}
          name={name}
          onUmbenannt={setUmbenannt}
        />
      </div>
      <Dateiname beleg={beleg} name={name} />
    </div>
  );
  /* Ohne Pruefbildschirm uebernommen und noch nicht bestaetigt (ADR 0206). */
  /* Nach "Angaben bestätigen" gilt die Bestaetigung sofort; der Vorschlag
     sagt bis zum naechsten Laden noch "ungeprueft" (#934, B-pruefablauf-2). */
  const [bestaetigtLokal, setBestaetigtLokal] = useState(false);
  const ungeprueft = !bestaetigtLokal && (beleg.uebernahme === "ungeprueft" || gelesen?.uebernahme === "ungeprueft");
  /* Gibt es zu diesem Blatt schon ein Mietverhaeltnis im Bestand? Dann zeigt
     die Karte nach der Uebernahme dessen Werte (`Uebernommeneangaben`). */
  const uebernommeneDa = (objekte ?? []).some((o) =>
    o.einheiten.some((e) => e.mietverhaeltnisse.some((mv) => mv.beleg_id === beleg.id)),
  );
  const [bestaetigt, setBestaetigt] = useState(false);
  const [bestaetigungsfehler, setBestaetigungsfehler] = useState<string | null>(null);
  async function bestaetigen() {
    setBestaetigt(true);
    setBestaetigungsfehler(null);
    try {
      await api().uebernahmeBestaetigen(beleg.id);
      setBestaetigtLokal(true);
      await (onBestaetigt ?? onEntfernt)();
    } catch (f) {
      setBestaetigungsfehler(f instanceof ApiFehler ? f.message : "Die Bestätigung konnte nicht gespeichert werden.");
    } finally {
      setBestaetigt(false);
    }
  }
  const [aktiv, setAktiv] = useState<string | null>(null);
  const [seite, setSeite] = useState(1);
  /* Nach der Uebernahme ist die Karte zu: nur die Zusammenfassung. Wer das
     Blatt noch einmal sehen will, klappt es auf. */
  const [zeigeDetails, setZeigeDetails] = useState(false);
  /* Das Blatt kommt, sobald es einen Vorschlag gibt, und laedt sich vor Ablauf
     der signierten URLs selbst nach (blattpruefer.tsx). */
  /* Ein Blatt, das kein Mietvertrag ist, laesst sich aufklappen (Issue
     #472, Punkt 8): am 29.09. stand hinter "Kein Mietvertrag erkannt" ein
     vollstaendiger Vertrag, und niemand konnte es sehen. Geladen wird es erst
     beim Aufklappen. */
  const [blattAuf, setBlattAuf] = useState(false);
  /* Das Blatt kommt schon, waehrend gelesen wird: es steht links, und der
     Balken faehrt darueber, bis die Felder da sind (Nico 2026-10-16). */
  const wirdGelesen = !vorschlag && beleg.status === "abgelegt";
  const { blatt, blattfehler, neuLaden } = useBlatt(beleg.id, vorschlag !== null || blattAuf || wirdGelesen);

  /* Welche Ansicht, und ob sie festgehalten ist (ADR 0333). Festgehalten
     wird mit dem Stand der Fragen, die gerade dastehen: ein neu geholter
     Vorschlag ersetzt sie dann nicht. */
  const [fest, setFest] = useState<{ ansicht: FesteAnsicht; stand: Rueckfragestand | null } | null>(null);
  const [antwortfehler, setAntwortfehler] = useState<string | null>(null);
  const ansicht = kartenansicht({
    nachAntwort: ohneBlick?.nachAntwort ?? false,
    weg: rueckfragen?.weg ?? null,
    ohneBlick: ohneBlick !== null,
    ohneBlickAbgelehnt: ohneBlick?.abgelehnt ?? false,
    ohneBlickUnmoeglich: ohneBlick?.unmoeglich ?? false,
    allesPruefen,
    fest: fest?.ansicht ?? null,
    alleBeantwortet: (rueckfragen?.rueckfragen.length ?? 0) > 0 && rueckfragen!.rueckfragen.every((f) => f.antwort !== null),
  });
  /* Festgehalten wird nur in der Einrichtung (`ohneBlick`), wie ADR 0333 es
     beschreibt; auf der Seite eines Dokuments folgt die Karte wie bisher dem
     Vorschlag. Nach einer eigenen Handlung haelt die Karte nichts fest, bis
     ein neuer Vorschlag da ist (`festSperre`): sonst hielte sie im Bild
     dazwischen die eben beantwortete Frage wieder fest (Durchsicht 1, H2). */
  const [festSperre, setFestSperre] = useState<Vertragsvorschlag | null>(null);
  const gelesenJetzt = useRef(gelesen);
  useEffect(() => {
    gelesenJetzt.current = gelesen;
  }, [gelesen]);
  const nochOffen = ohneBlick !== null && vorschlag !== null && !beleg.vom_nutzer_geprueft && !beleg.frueherer_vertrag && !ungeprueft;
  /* Festgehalten wird noch im Zeichnen, nicht in einem Effekt danach: sonst
     stuende fuer ein Bild schon die neue Ansicht da. */
  const neuFest = nochOffen && !fest && (gelesen === null || gelesen !== festSperre)
    ? festhalten({ ansicht, fest: null, sichtbar, bearbeitet })
    : null;
  if (neuFest) setFest({ ansicht: neuFest, stand: rueckfragen });
  /* Freigeben nach einer eigenen Handlung: mit dem neuen Fragenstand, wenn
     es einen gibt, sonst entscheidet der naechste Vorschlag. */
  function festFreigeben(neuerStand: Rueckfragestand | null) {
    setFest(ohneBlick !== null && neuerStand?.weg === "fragen" ? { ansicht: "fragen", stand: neuerStand } : null);
    /* Der Vorschlag, der jetzt gilt, nicht der beim Klick: wurde er waehrend
       der Antwort ersetzt, griffe die Sperre sonst nicht (Durchsicht 2, N3). */
    setFestSperre(gelesenJetzt.current);
  }
  /* Der Seite sagen, ob sie diese Karte von selbst uebernehmen darf. Nur
     bei einem Wechsel, nicht beim ersten Aufbau. */
  const istFest = fest !== null;
  const warFest = useRef(false);
  useEffect(() => {
    if (warFest.current === istFest) return;
    warFest.current = istFest;
    ohneBlick?.onFestgehalten(istFest);
    // `ohneBlick` ist je Zeichnen ein neues Objekt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [istFest]);
  /* Beim Abbau der Karte freigeben: entsteht sie neu (etwa nach einer Liste,
     die einmal nicht lud), bliebe der Vertrag sonst ohne Grund gesperrt
     (Durchsicht 2, N2). */
  const freigebenBeimAbbau = useRef(ohneBlick?.onFestgehalten);
  useEffect(() => {
    freigebenBeimAbbau.current = ohneBlick?.onFestgehalten;
  });
  useEffect(() => () => freigebenBeimAbbau.current?.(false), []);
  /* Die Fragen, die dastehen: die festgehaltenen, sonst die des Vorschlags. */
  const standDerFragen = fest?.ansicht === "fragen" && fest.stand ? fest.stand : rueckfragen;

  /* Nach jeder gespeicherten Antwort: der Vermieter hat selbst etwas getan,
     die Ansicht darf folgen. Fuehrt die Antwort nicht zur Uebernahme, geht
     eine zugeklappte Karte wieder auf. `onAntwortZurueck` laeuft auch, wenn
     die Karte gar nicht zu war: die Antwort kommt nach Sekunden, und was
     hier beim Abschicken galt, ist dann nicht mehr sicher. */
  async function nachAntwort(r: Rueckfragebeantwortet) {
    festFreigeben(r.rueckfragen);
    setAntwortfehler(null);
    /* Ja zum frueheren Vertrag (#913, #1150): der Server hat ihn abgelegt.
       Weiter wie nach jeder Ablage, und keine Uebernahme mehr anstossen,
       sonst kaeme die Absage `frueherer_vertrag`. */
    if (r.frueherer_vertrag) {
      onAbgelegt({
        beleg_id: r.beleg_id,
        objekt_id: r.frueherer_vertrag.objekt_id,
        einheit_id: r.frueherer_vertrag.einheit_id,
        nachfolger_id: r.frueherer_vertrag.nachfolger_id,
      });
      return;
    }
    /* Ohne Blick auf `ohneBlick.nachAntwort`: dieser Rueckruf stammt aus dem
       Bild vor dem Zuklappen. Ob die Karte zu ist, prueft die Seite. */
    if (r.rueckfragen && r.rueckfragen.weg !== "ohne_pruefseite" && ohneBlick) {
      ohneBlick.onAntwortZurueck(r.rueckfragen.weg === "fragen"
        ? "Nach Ihrer Antwort gibt es noch eine Frage."
        : "Nach Ihrer Antwort braucht dieser Vertrag doch noch Ihren Blick auf alle Angaben.");
    }
    await (onVorschlagNeu ? onVorschlagNeu(r.rueckfragen) : (onArtGeaendert ?? onEntfernt)());
  }

  const zeilen = vorschlag
    ? ZEILEN.map((z) => ({ z, schluessel: z.felder[0], ...zeileAus(z, vorschlag.felder) }))
    : [];
  const rahmen: Rahmen[] = zeilen
    .filter((r) => r.fundstelle)
    .map((r) => ({ schluessel: r.schluessel, beschriftung: r.z.beschriftung, seite: r.fundstelle!.seite, kasten: r.fundstelle!.kasten, zustand: r.zustand }))
    /* Die weiteren Personen im Vertrag, mit ihrem Schluessel aus
       `weiterePersonen` (ADR 0223). Die erste ist die Zeile "Hauptmieter". */
    .concat((vorschlag?.mieter ?? []).flatMap((m, i) => (i > 0 && m.fundstelle ? [{
      schluessel: `mieter.${i + 1}`, beschriftung: `Person ${i + 1}`, seite: m.fundstelle.seite, kasten: m.fundstelle.kasten,
      zustand: zustandAusMessung(m.nachname, m.sicherheit, m.verankert, m.fundstelle),
    }] : [])))
    /* Die mitvermieteten Sachen (#935, Notiz 4). */
    .concat(rahmenDerSachen(vorschlag?.mietsachen ?? []))
    /* Die Gesamtmiete, kein Feld, aber im Satz unter der Kaltmiete genannt
       (ADR 0455, #1525). Ohne eigene Aussage: an ihr ist nichts zu pruefen. */
    .concat(vorschlag?.pruefwerte?.gesamtmiete.fundstelle ? [{
      schluessel: GESAMTMIETE, beschriftung: "Gesamtmiete", seite: vorschlag.pruefwerte.gesamtmiete.fundstelle.seite,
      kasten: vorschlag.pruefwerte.gesamtmiete.fundstelle.kasten, zustand: "ohne_aussage" as const,
    }] : []);

  /* Zeile gewaehlt: auf ihre Seite blaettern. */
  function waehle(schluessel: string | null) {
    setAktiv(schluessel);
    const r = rahmen.find((x) => x.schluessel === schluessel);
    if (r && r.seite !== seite) setSeite(r.seite);
  }
  /* Der Rahmen zu einem Feld, nur wenn das Blatt ihn hat (#935). */
  const stelleDa = (feld: string) => {
    const s = stelleImVertrag(feld);
    return s !== null && rahmen.some((r) => r.schluessel === s) ? s : null;
  };

  /* Die Zusammenfassung nach der Uebernahme: was jetzt im Bestand steht.
     Aus der Antwort des Servers, wenn die Uebernahme in dieser Sitzung war;
     sonst aus den gelesenen Zeilen - die Anschrift des Hauses, die Wohnung,
     der Hauptmieter. */
  const wertVon = (schluessel: string) => zeilen.find((r) => r.schluessel === schluessel)?.wert ?? null;
  const mieter = wertVon("mieter_vorname");
  const beginn = zeilen.find((r) => r.schluessel === "beginn")?.wert ?? null;
  const einheit = uebernommen
    ? uebernommen.objekt.einheiten.find((e) => e.id === uebernommen.einheit_id)?.bezeichnung ?? null
    : wertVon("einheit_bezeichnung");
  const haus = uebernommen
    ? `${uebernommen.objekt.strasse} ${uebernommen.objekt.hausnummer}`.trim()
    : wertVon("objekt_strasse");

  /* Auch ein als Mietvertrag gelesenes Dokument laesst sich umeinordnen
     oder nur ablegen (ADR 0480, Punkte 4 und 5; #1609), seit ADR 0483 als
     „Art ändern“ rechts in der Kopfzeile. Bei einer anderen Art steht die
     Wahl schon im Kasten der Einordnung. Vor den gefalteten Ansichten,
     weil es ein Hook ist; dieselbe Bedingung wie `leseansicht` unten. */
  const artAendern = useArtAendern(beleg, () => (onArtGeaendert ?? onEntfernt)(), {
    aktiv: !(beleg.vom_nutzer_geprueft || beleg.frueherer_vertrag || ungeprueft || ansicht === "zu_still" || ansicht === "zu_nach_antwort")
      && !uebernommen && geltendeArt(beleg) === "mietvertrag",
  });

  /* Ein frueherer Vertrag (ADR 0213, Punkt 4): abgelegt, nicht uebernommen.
     Er bleibt ungeprueft und wirkt auf nichts, die Einrichtung wartet nicht
     auf ihn. Die Karte faltet sich wie nach einer Uebernahme. */
  if (beleg.frueherer_vertrag && !zeigeDetails) {
    return (
      <Karte className="mb-a4">
        <div className="flex items-baseline justify-between gap-a3">
          {ueberschrift}
          <Statusmarke art="neutral" className="shrink-0">früherer Vertrag</Statusmarke>
        </div>
        <p className="mt-a2 text-klein text-text/60">
          {/* Neutral seit ADR 0223: abgelegt wird auch, weil der Mieter
              ausgezogen ist, und dann womoeglich ohne Einheit. Warum, weiss
              die Karte nach dem Neuladen nicht mehr. */}
          Abgelegt als früherer Vertrag. Es ist kein Mietverhältnis daraus entstanden; der Vertrag bleibt
          bei den Dokumenten.
        </p>
        <Textknopf onClick={() => setZeigeDetails(true)} className="mt-a2 text-klein">
          Mietvertrag ansehen
        </Textknopf>
      </Karte>
    );
  }

  /* Der Vormieter, dessen Ende bei dieser Uebernahme gesetzt wurde. */
  const vorgaenger = uebernommen?.vorgaenger_beendet
    ? uebernommen.objekt.einheiten.flatMap((e) => e.mietverhaeltnisse)
      .find((m) => m.id === uebernommen.vorgaenger_beendet?.mietverhaeltnis_id) ?? null
    : null;

  /* Die Zusammenfassung in einer Zeile: Objekt, Einheit, Hauptmieter, Beginn. */
  const kurz = [haus, einheit, mieter, beginn ? `ab ${beginn}` : null].filter(Boolean).join(", ");

  /* **Nach der letzten Antwort sofort zu** (ADR 0333, Punkt 3; #934,
     Notizen 8b und 17). Der Haken erscheint kurz gross und setzt sich
     (`haken-ploppt`, app/globals.css), bei reduzierter Bewegung steht er
     still. Antwort und Uebernahme laufen im Hintergrund; geht etwas schief,
     nimmt die Seite `nachAntwort` zurueck, und die Karte ist wieder auf.
     Bleibt nach der Uebernahme stehen, damit sich der Satz nicht unter dem
     Blick aendert. */
  if (ansicht === "zu_nach_antwort" && !zeigeDetails) {
    /* Erst wenn der Server uebernommen hat, "Übernommen" und die Marke;
       bis dahin "Wird übernommen …" (Nico, 2026-10-10). */
    const istUebernommen = beleg.vom_nutzer_geprueft || uebernommen !== null;
    return (
      <Karte className="mb-a4">
        <div className="flex items-baseline justify-between gap-a3">
          {ueberschrift}
          {istUebernommen ? <Statusmarke art="erfolg" className="shrink-0">übernommen</Statusmarke> : null}
        </div>
        <Erfolgszeile satz={istUebernommen ? SATZ_NACH_ANTWORT : SATZ_WIRD_UEBERNOMMEN} seit={zugegangenAm} />
        {kurz ? <p className="mt-a2 text-klein text-text/60">{kurz}</p> : null}
        <Textknopf onClick={() => setZeigeDetails(true)} className="mt-a2 text-klein">
          Mietvertrag ansehen
        </Textknopf>
      </Karte>
    );
  }

  /* **Allein uebernommen** (ADR 0203, 0329; #934, Testfall A3): ohne Blick,
     weil alles Notwendige klar gelesen war. Steht sofort zu da, solange die
     Seite noch uebernimmt (`zu_still`), dann mit "Wird übernommen …" und
     ohne Marke; erst wenn der Server uebernommen hat, "Wir haben alles
     Notwendige sicher gelesen." mit Marke (Nico, 2026-10-10, wie nach einer
     Antwort). Seit ADR 0329 kommt ein so uebernommener Vertrag als geprueft
     und mit dem Vermerk `automatisch_uebernommen_am`. Der ungepruefte
     Bestand von davor steht weiter unten, mit "Noch nicht bestätigt".

     Bis zum 2026-10-10 stand hier "klar gelesen", auch nach einer
     beantworteten Frage zu einem unsicher gelesenen Wert (B-pruefablauf-4).
     Nach einer Antwort in dieser Sitzung zeigt die Karte oben den Satz zur
     Antwort; nach dem Neuladen sagt der Server nicht, ob gefragt wurde. */
  const alleinUebernommen = ansicht === "zu_still"
    || (beleg.vom_nutzer_geprueft && (beleg.automatisch_uebernommen_am ?? null) !== null);
  /* **Bestand von vor ADR 0329**: ohne Blick uebernommen und noch nicht
     bestaetigt. Ehrlich so benannt, mit dem Weg zur Bestaetigung, auch in
     der Einrichtung (Nico, 2026-10-10; Durchsicht 1, M2): die Abrechnung
     haelt sonst spaeter an einem Vertrag an, den die Karte erledigt nannte. */
  if (ungeprueft && !zeigeDetails) {
    return (
      <Karte className="mb-a4">
        <div className="flex items-baseline justify-between gap-a3">
          {ueberschrift}
          <Statusmarke art="pruefen" className="shrink-0">noch nicht bestätigt</Statusmarke>
        </div>
        {kurz ? <p className="mt-a2 text-klein text-text/60">{kurz}</p> : null}
        <NochNichtBestaetigt fehler={bestaetigungsfehler} laeuft={bestaetigt} onBestaetigen={bestaetigen} className="mt-a3" />
        <Textknopf onClick={() => setZeigeDetails(true)} className="mt-a2 text-klein">
          Mietvertrag ansehen
        </Textknopf>
      </Karte>
    );
  }

  if (alleinUebernommen && !zeigeDetails) {
    const stillUebernommen = beleg.vom_nutzer_geprueft || uebernommen !== null;
    return (
      <Karte className="mb-a4">
        <div className="flex items-baseline justify-between gap-a3">
          {ueberschrift}
          {stillUebernommen ? <Statusmarke art="erfolg" className="shrink-0">übernommen</Statusmarke> : null}
        </div>
        <Erfolgszeile satz={stillUebernommen ? SATZ_SICHER_GELESEN : SATZ_WIRD_UEBERNOMMEN} />
        {kurz ? <p className="mt-a2 text-klein text-text/60">{kurz}</p> : null}
        <Textknopf onClick={() => setZeigeDetails(true)} className="mt-a2 text-klein">
          Mietvertrag ansehen
        </Textknopf>
      </Karte>
    );
  }

  if (beleg.vom_nutzer_geprueft && !zeigeDetails) {
    /* Zu: eine Zeile, Mieter, Einheit und Beginn, rechts „übernommen“; ein
       Klick oeffnet die Karte (#1324, Notiz 13; Nico am 2026-10-28). Bis
       dahin standen Name des Dokuments, Dateiname, die Marke, „Übernommen.“,
       dieselbe Anschrift noch einmal und „Mietvertrag ansehen“ untereinander. */
    const teile = [
      [haus, einheit].filter(Boolean).join(", ") || null,
      beginn ? `ab ${beginn}` : null,
      uebernommen?.vorgaenger_beendet
        ? `${`${vorgaenger?.hauptmieter?.vorname ?? ""} ${vorgaenger?.hauptmieter?.nachname ?? ""}`.trim() || "Der Vormieter"} endet am ${datum(uebernommen.vorgaenger_beendet.ende)}`
        : null,
      uebernommen?.mietanpassungen?.length
        ? uebernommen.mietanpassungen.length === 1 ? "mit einer Mieterhöhung" : `mit ${uebernommen.mietanpassungen.length} Mieterhöhungen`
        : null,
    ].filter(Boolean);
    return (
      <Karte className="mb-a4">
        <button
          type="button"
          onClick={() => setZeigeDetails(true)}
          aria-label={`${name} ansehen`}
          className="flex w-full cursor-pointer items-baseline justify-between gap-a3 text-left uebergang-bedien hover:opacity-80"
        >
          <span className="min-w-0 truncate text-fliess">
            <span className="font-medium">{mieter || name}</span>
            {teile.length > 0 ? <span className="text-text/60"> · {teile.join(" · ")}</span> : null}
          </span>
          <Statusmarke art="erfolg" className="shrink-0">übernommen</Statusmarke>
        </button>
      </Karte>
    );
  }

  /* Die Uebernahme, als Maske oder als Zusammenfassung (#1319). */
  const uebernahmeFuer = (zf: { onAendern: () => void } | null) => vorschlag ? (
    <Uebernahme
      key={lesungsSchluessel(vorschlag)}
      gruende={[
        ...(!vorschlag.ist_mietvertrag ? [ZWEIFEL_AM_VERTRAG] : []),
        ...(rueckfragen?.weg === "pruefseite" ? rueckfragen.gruende : []),
        /* Warum die Karte nach dem Zuklappen wieder aufging
           (ADR 0333): ein Punkt im Stand-Kasten, kein eigener. */
        ...(ohneBlick?.grund ? [ohneBlick.grund] : []),
      ]}
      sprungziele={rueckfragen?.weg === "pruefseite" ? rueckfragen.sprungziele ?? [] : []}
      beleg={beleg}
      vorschlag={vorschlag}
      mehrheit={mehrheit}
      objekte={objekte}
      bekannteObjekte={bekannteObjekte}
      zeilen={zeilen}
      aktiv={aktiv}
      onWaehle={waehle}
      onUebernommen={onUebernommen}
      onAbgelegt={onAbgelegt}
      onNeuLaden={() => (onArtGeaendert ?? onEntfernt)()}
      onNamensrolle={onNamensrolle}
      onVorschlagNeu={onVorschlagNeu ? () => onVorschlagNeu() : undefined}
      einrichtung={einrichtung}
      schreibenGezeigt={schreibenLinks?.beleg_id ?? null}
      onSchreibenAnsehen={schreibenAnsehen}
      zusammenfassung={zf}
    />
  ) : null;

  /* Nichts mehr zu aendern: uebernommen, abgelegt, oder die Seite
     uebernimmt gerade ohne Blick (ADR 0333). */
  const leseansicht = beleg.vom_nutzer_geprueft || beleg.frueherer_vertrag || ungeprueft
    || ansicht === "zu_still" || ansicht === "zu_nach_antwort";

  return (
    <Karte className="mb-a4">
      {/* Bis zum 2026-10-02 stand rechts die Seitenzahl des Vorschlags
          ("1 Seite"). Am Bildschirm stand sie als "1 Seite" ueber dem Blatt
          mit acht Seiten - zwei Zahlen, die sich widersprachen. Woher der
          Unterschied kommt, ist nicht geklaert. Das Blatt zeigt die Seiten
          ohnehin.

          Entfernen und Aufteilen stehen seitdem an ihrer Stelle, rechts in
          der Kopfzeile. Bis zum 2026-09-30 stand "Diese Datei entfernen" am
          Fuss der Karte, und Lasse hat es gesucht (Issue #472, Punkt 3);
          danach als eigene Zeile unter dem Namen, wo es wie eine
          Unterzeile des Titels aussah. Rueckmeldung des Projektinhabers.
          Die Rueckfrage beim Entfernen bricht ueber die ganze Breite um.
          Nur vor der Uebernahme (ADR 0185). */}
      <div className="flex flex-wrap items-baseline gap-x-a3 gap-y-a1">
        {ueberschrift}
        {/* Die eine Zaehlung vom Server (ADR 0417, Punkt 3; #1319): wie viele
            Zeilen zu pruefen sind, als Marke am Namen statt als Satz (Nico am
            2026-10-28). Welche, zeigen die markierten Zeilen. */}
        {ansicht === "pruefseite" && (rueckfragen?.offene_punkte?.length ?? 0) > 0 ? (
          <Statusmarke art="pruefen" className="shrink-0">{rueckfragen!.offene_punkte!.length} prüfen</Statusmarke>
        ) : null}
        {/* Auf der Dokumentseite (`imSeitenkopf`) stehen Zusammenfuegen und
            Entfernen unten in der Zeile mit "Zurueck", wie bei jedem anderen
            Dokument (Rueckmeldung von Nico vom 2026-10-08). */}
        {/* Die Werkzeuge in einer leisen Zeile unter dem Namen, gleich
            gewichtet: Zusammenfügen, Dateien, Art ändern (#1650, Notiz 5;
            Entwurf mit Nico am 2026-11-11). Bis dahin standen sie rechts,
            und „Mit anderem Dokument zusammenfügen“ war der groesste Knopf
            der Flaeche, obwohl er der seltenste Schritt ist. */}
        {!leseansicht ? (
          <div className="flex basis-full flex-wrap items-baseline gap-x-a5 gap-y-a1">
            {imSeitenkopf ? null : <DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} leise />}
            {artAendern.knopf}
          </div>
        ) : (
          <Textknopf onClick={() => setZeigeDetails(false)} className="ml-auto shrink-0 text-klein">
            Zusammenfassung
          </Textknopf>
        )}
      </div>

      <Einordnung beleg={beleg} fehler={fehler} onArtGeaendert={() => (onArtGeaendert ?? onEntfernt)()} />
      <BestaetigteArt beleg={beleg} onGeaendert={() => (onArtGeaendert ?? onEntfernt)()} />
      {artAendern.wahl}
      {/* Dieselbe Datei schon im Konto (Issue #436): solange noch zu pruefen. */}
      {vorschlag?.dieselbe_datei && !beleg.vom_nutzer_geprueft && !uebernommen ? (
        <DieselbeDateiHinweis d={vorschlag.dieselbe_datei} belegId={beleg.id} art="mietvertrag" name={beleg.name} onEntfernt={onEntfernt} className="mt-a3" />
      ) : null}

      {/* Waehrend des Lesens: das Blatt mit dem Balken darueber. Laesst es
          sich nicht holen, bleibt es beim Hinweis "Wird gelesen" - eine
          Fehlermeldung zum Blatt waere hier nur Laerm. */}
      {wirdGelesen && !fehler && blatt && !blattfehler ? (
        <div className="mt-a3 max-w-[640px]">
          <Blattansicht
            ansicht={blatt}
            fehler={null}
            rahmen={[]}
            aktiv={null}
            onAktiv={() => {}}
            seite={seite}
            onSeite={setSeite}
            onNeuLaden={neuLaden}
            dokument="des Dokuments"
            liest
          />
        </div>
      ) : null}

      {!vorschlag && beleg.status !== "abgelegt" && !fehler ? (
        <div className="mt-a3">
          <Textknopf onClick={() => setBlattAuf((a) => !a)} className="text-klein">
            {blattAuf ? "Dokument zuklappen" : "Dokument ansehen"}
          </Textknopf>
          {blattAuf ? (
            <div className="mt-a3 max-w-[640px]">
              <Blattansicht
                ansicht={blatt}
                fehler={blattfehler}
                rahmen={[]}
                aktiv={null}
                onAktiv={() => {}}
                seite={seite}
                onSeite={setSeite}
                onNeuLaden={neuLaden}
                dokument="des Dokuments"
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {vorschlag ? (
        <>
          {/* Kein Kasten „Die Beträge stehen in Mark“ mehr (Testlauf
              2026-11-02, Notiz 10: „Lasse die zwei großen weg und behalte bei
              sowas immer nur die "N prüfen"“). Am Betrag steht „Vertrag in
              DM“ mit der Umrechnung (components/mark-umrechnen.tsx). */}

          {/* Der Zweifel an der Art steht als eigener Kasten nur noch bei den
              Rueckfragen; sonst geht er im Stand-Kasten auf (2026-10-06). */}
          {!vorschlag.ist_mietvertrag && ansicht === "fragen" ? (
            <Hinweis art="pruefen" titel="Mit Vorsicht" className="mt-a3">
              {ZWEIFEL_AM_VERTRAG}
            </Hinweis>
          ) : null}

          {ansicht === "zusammenfassung" && !zeigeDetails ? (
            /* Ruhig und klein, ohne Blatt (ADR 0417, Punkt 2; Nico am
               2026-10-28, Entwurf 1). „Ändern“ oeffnet die volle Pruefmaske. */
            <div className="max-w-[640px]">
              {uebernahmeFuer({ onAendern: () => setAllesPruefen(true) })}
              {/* Das Blatt zum Ansehen, ohne „Ändern“ (#1610, Punkt 3; Lasse:
                  „Ich kann aber auch nicht die Bilder zum Vertrag öffnen“). */}
              <div className="mt-a3">
                <Textknopf onClick={() => setBlattAuf((a) => !a)} className="text-klein">
                  {blattAuf ? "Dokument zuklappen" : "Dokument ansehen"}
                </Textknopf>
                {blattAuf ? (
                  <div className="mt-a3">
                    <Blattansicht
                      ansicht={blatt}
                      fehler={blattfehler}
                      rahmen={[]}
                      aktiv={null}
                      onAktiv={() => {}}
                      seite={seite}
                      onSeite={setSeite}
                      onNeuLaden={neuLaden}
                      dokument="des Dokuments"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          ) : (
          <>
          {/* Blatt links, Werte rechts - ab Tablet-Breite nebeneinander, am
              Handy untereinander. Das Blatt bleibt beim Rollen stehen, damit
              Zeile und Rahmen zugleich im Blick sind.

              Seit ADR 0117 ist das Blatt die breitere der beiden Spalten: es
              ist der Massstab, gegen den geprueft wird, und war vorher mit
              knapp 300px die schmalere. Die Seite selbst ist dafuer breit
              (`breit` am Seitenrahmen). Rechts steht nur noch eine Liste -
              Werte und Uebernahme sind ein Bildschirm.

              `pruefbreit` seit dem 2026-10-28: in der Anwendung (Objekt aus
              Unterlagen, Seite eines Dokuments) war der Inhalt auf 1120px
              begrenzt, in der Einrichtung 1440px. Nico: „Ich habe das Gefühl,
              es ist hier alles enger aneinander.“ Dieselbe Klasse wie an der
              Pruefmaske der Rechnung (app/globals.css). */}
          <div className="pruefraster pruefbreit mt-a4 grid gap-a5 tablet:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]">
            <div ref={linkeSpalte} className="tablet:sticky tablet:top-a4 self-start scroll-mt-a4" onMouseLeave={() => setAktiv(null)}>
              {schreibenLinks ? (
                /* Das Schreiben statt des Vertrags (#920, Notiz 15): eine
                   Leiste mit seinem Namen und dem Weg zurueck. */
                <>
                  <div className="mb-a2 flex flex-wrap items-center justify-between gap-a2 rounded-[var(--radius-bedien)] bg-beige-08 px-a3 py-a2 text-klein">
                    <span className="font-medium">{schreibenName(schreibenLinks)}</span>
                    <Textknopf onClick={() => schreibenAnsehen(null)} className="text-klein">Zurück zum Vertrag</Textknopf>
                  </div>
                  <Blattansicht
                    ansicht={schreibenBlatt.blatt}
                    fehler={schreibenBlatt.blattfehler}
                    rahmen={[]}
                    aktiv={null}
                    onAktiv={() => {}}
                    seite={schreibenSeite}
                    onSeite={setSchreibenSeite}
                    onNeuLaden={schreibenBlatt.neuLaden}
                    dokument="des Schreibens"
                  />
                </>
              ) : (
                <Blattansicht
                  ansicht={blatt}
                  fehler={blattfehler}
                  rahmen={rahmen}
                  aktiv={aktiv}
                  onAktiv={setAktiv}
                  seite={seite}
                  onSeite={setSeite}
                  /* Auch beim erneuten Lesen ("Noch einmal lesen"): der Balken
                     ueber dem Blatt, solange der Server liest (Nico 2026-10-16). */
                  liest={beleg.liest_gerade === true}
                  onNeuLaden={neuLaden}
                  /* Die Lupe wie an der Rechnung (#920, Notiz 27; ADR 0252). */
                  lupe
                />
              )}
            </div>

            <div>
              {leseansicht ? (
                /* Nach der Uebernahme gibt es nichts mehr zu aendern - sie
                   laesst sich nicht zuruecknehmen (ADR 0094). Dann die reine
                   Leseansicht. Ein ohne Pruefbildschirm uebernommener Vertrag
                   wird bestaetigt und nie neu uebernommen (ADR 0206);
                   berichtigt wird am Abschluss. */
                <Abschnitt titel={uebernommeneDa ? "Übernommene Angaben" : "Gelesene Angaben"}>
                  {/* Seit ADR 0329 nur noch der Bestand von davor. */}
                  {ungeprueft ? (
                    <NochNichtBestaetigt fehler={bestaetigungsfehler} laeuft={bestaetigt} onBestaetigen={bestaetigen} className="mb-a4" />
                  ) : null}
                  {uebernommeneDa ? (
                    <Uebernommeneangaben
                      belegId={beleg.id}
                      objekte={objekte}
                      onNeuLaden={() => (onBestandNeu ?? onArtGeaendert ?? onEntfernt)()}
                      gelesen={vorschlag.mietsachen ?? []}
                      gelesenePersonen={vorschlag.mieter ?? []}
                      aktiv={aktiv}
                      stelleDa={(s) => rahmen.some((r) => r.schluessel === s)}
                      onWaehle={waehle}
                    />
                  ) : (
                  <Werteliste
                    zeilen={zeilen.map(({ z, schluessel, wert, zustand, sicherheit, fehlt, fundstelle }) => ({
                      schluessel,
                      beschriftung: z.beschriftung,
                      wert,
                      zustand,
                      sicherheit,
                      fehlt,
                      fundstelle,
                      befunde: vorschlag.befunde.filter((b) => z.befundfelder?.includes(b.feld)),
                    }))}
                    aktiv={aktiv}
                    onWaehle={waehle}
                    im="im Mietvertrag"
                    /* Vom Vermieter uebernommen oder als frueherer Vertrag
                       abgelegt: nichts mehr zu pruefen. Ohne Pruefbildschirm
                       uebernommen (ADR 0206) behaelt die Marken, bis er die
                       Angaben bestaetigt. */
                    bestaetigt={!ungeprueft}
                  />
                  )}
                </Abschnitt>
              ) : ansicht === "fragen" && standDerFragen ? (
                <Rueckfragen
                  belegId={beleg.id}
                  stand={standDerFragen}
                  /* Danach den Vorschlag neu: steht er auf `ohne_pruefseite`,
                     uebernimmt die Seite von selbst (`vertragOhneBlick`). */
                  onBeantwortet={nachAntwort}
                  onBerichtigt={async () => {
                    /* Die Frage stellt sich danach nicht mehr: nicht stehen
                       lassen, der neue Vorschlag entscheidet (H2). */
                    festFreigeben(null);
                    await onBestandNeu?.();
                    await (onVorschlagNeu ? onVorschlagNeu() : (onArtGeaendert ?? onEntfernt)());
                  }}
                  onAllesPruefen={() => setAllesPruefen(true)}
                  /* Nur wo die Seite ohne Blick uebernimmt: sofort zu
                     (ADR 0333, Punkt 3). */
                  onLetzteAntwort={ohneBlick ? () => { setAntwortfehler(null); ohneBlick.onLetzteAntwort(); } : undefined}
                  onLetzteFehlgeschlagen={(meldung) => {
                    setAntwortfehler(meldung);
                    ohneBlick?.onAntwortZurueck("Ihre Antwort ließ sich nicht speichern.");
                  }}
                  /* Stellt sich die Frage am Server nicht mehr, ist der
                     festgehaltene Stand ueberholt: freigeben und neu holen. */
                  onAntwortFehler={(code: string) => {
                    if (code !== "zustand_unmoeglich") return;
                    festFreigeben(null);
                    void (onVorschlagNeu ? onVorschlagNeu() : (onArtGeaendert ?? onEntfernt)());
                  }}
                  /* Warum die Karte wieder aufging, sonst der Fehler der
                     letzten Antwort: ein Satz ueber den Fragen. */
                  meldung={antwortfehler ?? ohneBlick?.grund ?? null}
                  name={name}
                  /* Ueber der Frage leuchtet ihre Stelle (#935, Notiz 8a). */
                  aktiv={aktiv}
                  stelle={stelleDa}
                  onWaehle={waehle}
                  /* Nur speichern, den Stand einmal danach (ADR 0419, #1318). */
                  ohneStand
                />
              ) : (
                <>
                {/* Warum die Pruefseite kommt (ADR 0297, Entscheidung 2) und der
                    Zweifel an der Art stehen im Stand-Kasten der Uebernahme,
                    nicht mehr als eigene Kaesten (Rueckmeldung des
                    Projektinhabers vom 2026-10-06: "zu viel fuer einen User"). */}
                {uebernahmeFuer(null)}
                </>
              )}

              {/* "Was Sie kurz prüfen sollten" stand hier bis zum 2026-10-02:
                  alle Hinweise noch einmal am Fuss der Karte. Entfernt auf
                  Wunsch des Projektinhabers ("das sollte nie dort stehen"). Ein
                  Hinweis steht seitdem nur an seiner Zeile; wer keine Zeile
                  hat - die freie Anmerkung des Lesemodells -, erscheint nicht
                  mehr. Der zur Postleitzahl haengt dafuer jetzt an der
                  Anschrift. */}
            </div>
          </div>
          </>
          )}
        </>
      ) : null}

    </Karte>
  );
}
