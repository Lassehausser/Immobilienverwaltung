"use client";

import { Fragment, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useNachSpeichern } from "@/app/nach-speichern";
import { NaechsteOffeneRechnung } from "./naechste-rechnung";
import { NochEinmalLesen } from "./noch-einmal-lesen";
import { MessdienstKnopf } from "./messdienst-hinweis";
import { ObjektZurueck, warnungZumZuruecklegen } from "./objekt-zurueck";
import { Aenderungszaehler } from "./aenderungszaehler";
import { kartenname, ohneKarte, mitKarte, nachEntfernen, nachZusammenfassen, zusammenfassbar, RUECKGAENGIG_MS, TRENNGRUND_SATZ, type Entfernte } from "./positionswerkzeuge";
import { einheitWahltext, mieterDerVertraege, mieterHeute, type Bewohner } from "@/app/texte/einheitwahl";
import { BETRAGSHERKUNFT_SATZ, NACHLASS_GERECHNET_SATZ } from "@/app/texte/betragsherkunft";
import { fasseZeilenZusammen, gleicheZeilen, KALENDERJAHR, zeitraeumeJeMieter } from "@/lib/rechnen";
import { LOHNART_TEXT, lohnlage, messdienstlohnAusBeleg, messdienstlohnKlar } from "./lohnkosten-der-rechnung";
import { WEGFALL_TEXT, type Einzelzeile, type LohnkostenDesMessdienstesEntwurf } from "@/lib/vertrag";
import { Seitenkopf } from "@/components/seitenkopf";
import { Karte, Hinweis } from "@/components/schale";
import { Feld, Info, Liste, Kontrollkaestchen, PilleImFeld, PillenArt } from "@/components/feld";
import { Kostenartwahl } from "@/components/kostenartwahl";
import { Radio, Radiogruppe } from "@/components/auswahl";
import { Knopf, Verweisknopf, Textverweis, Textknopf, Iconknopf } from "@/components/knopf";
import { AmHandyAnders, useHandy } from "@/components/handy";
import { IconPlus, IconPfeilLinks, IconDreieck, IconStift, IconRunter, IconDatei } from "@/components/icons";
import { FehlendeSeiteZeile, SeiteNachreichen } from "@/components/fehlende-seite";
import {
  api,
  ApiFehler,
  geltendeArt,
  kostenart,
  belegOffen,
  UMLAGESCHLUESSEL_TEXT,
  type Beleg,
  type Belegeingabe,
  type Belegentwurf,
  type BelegentwurfStand,
  type BelegGespeichert,
  type GeltendeZeile,
  type PositionEntwurf,
  type VorbelegteZeile,
  type Klaerungsantwort,
  type Doppelverdacht,
  type Fundstelle,
  type Objekt,
  type Positionsschluessel,
  type Praxisstand,
  type Rechnungsnachtrag,
} from "@/app/anbindung";
import { betrag, betragEur, centAusMitVorzeichen, centAus, datum, prozent, uhrzeit } from "@/app/anbindung/format";
import { doppelverdachtText, KASSENZEICHEN_INFO, kassenzeichenHilfe } from "@/app/texte/doppelverdacht";
import { zeilenlueckeText } from "@/app/texte/zeilenluecke";
import { zwischensummeText } from "@/app/texte/zwischensumme";
import { UMLEGEN_FRAGE } from "@/app/texte/umlagevereinbarung";
import {
  ANZAHL_BEZEICHNUNG, ANZAHL_BEZEICHNUNG_INFO, HERAUSNEHMEN_INFO, HERAUSNEHMEN_UEBERSCHRIFT, NACH_ANZAHL_WAHL,
} from "@/app/texte/einheiten-herausnehmen";
import { abgeschnittenSatz, abgeschnitteneSeiten, DREHEN_FEHLER, papierkanteSatz } from "@/app/texte/abgeschnitten";
import { DieselbeDateiHinweis, artVon } from "./dieselbe-datei";
import { DoppelverdachtHinweis } from "./doppelverdacht-hinweis";
import { AnschriftBerichtigen } from "./anschrift-berichtigen";
import { Teilraster } from "@/components/teilraster";
import { Ablageflaeche, schonErledigt } from "@/components/upload";
import { DokumentEntfernen } from "@/components/dokument-entfernen";
import { useArtAendern } from "@/components/artwahl";
import { OffeneRechnungen } from "@/components/offene-rechnungen";
import { useLesevorgang } from "@/components/lesevorgang";
import { Anpassungspruefung } from "@/components/anpassungspruefung";
import { Vertragslagehinweis } from "@/components/vertragslage";
import { objektWahltext } from "@/app/texte/objektwahl";
import { Blattansicht, Lesemarke, useBlatt, zustandAus, type Lesezustand, type Rahmen } from "@/components/blattpruefer";
import { laufendeMitteilungWeg, mitteilen, mitteilenGescheitert, mitteilenLaufend, mitteilungBestaetigt, mitteilungWeg } from "./mitteilung";
import { ausgeblieben, merkeOffen, offenesSpeichern, offenSatz, scheiterSatz, vergissOffen, type OffenesSpeichern } from "./hintergrund-speichern";
import { Klarzeile, Lesezeile } from "@/components/klarzeile";
import { rechnungsrahmen } from "@/app/texte/rechnungsstellen";
import { LOHNKOSTEN_UEBLICH, SCHLUESSEL_HILFE } from "@/lib/katalog";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import { laedtNeuNach, neuLadenSatz, neuUebernehmenFuer } from "./neu-laden";
import { fassungensaetze } from "@/app/texte/freigegebene-fassungen";
import { anPosition, ordneMaengel, type Maengelorte } from "./maengel-am-feld";
import { bezahltZeileSichtbar } from "./bezahlt-zeile";
import { mitAntwort } from "./mit-antwort";
import { beiKostenartwechsel } from "./kostenart-wechsel";
import { ANTEILE_TEXT, anteilsEinheiten, anteileAlsText, mitAnteilsvorlage as anteilsvorlageAllein, ohneVorbelegteAnteile, anteileAusVorlage, anteileFuerEingabe, anteileFuerEntwurf, anteilHerkunftSatz } from "./anteile";
import {
  ZAHLUNGSFRAGE_TEXT, anderesAbrechnungsjahr, anderesJahrSatz, bezahltText, gestelltVomServer, grenzmonatGewaehlt, tagesfeldSichtbar, jahrFuerEingabe, jahrFuerEntwurf, monatsauswahl, zahlungszeitraum, zeitraumSatz,
} from "./zahlungsfrage";
import { springe } from "./sprung";
import { satzZu } from "@/lib/meldungen";
import { markeFuer, schluesselauswahl, Schluesselmarke } from "@/components/schluesselmarke";

/* ===========================================================================
   Eine Rechnung erfassen oder aendern, nach Abschnitt 4 des Formulars im
   Backend und lib/modell.ts (Beleg, Kostenposition).

   Kopfdaten: Objekt, von wem, Nummer, Rechnungsdatum, "In welchem Monat
   bezahlt?" (ADR 0355, freiwillig; bis zum 2026-10-14 "bezahlt im
   Abrechnungsjahr ...", ADR 0253), Gesamtbetrag, Notiz. Dann je
   Kostenposition: Kostenart aus dem Katalog, Betrag, Leistungszeitraum, der
   Schluessel - freiwillig, die Abrechnung legt ihn gesammelt zur Durchsicht
   vor (ADR 0254) -, bei klaerung_erforderlich die Rueckfrage mit Antwort,
   bei Direktzuordnung die Wohnung, bei externer Abrechnung die Betraege je
   Wohnung.

   Seit dem 2026-10-04 (Lasses Serverrunde aus dem Lauf vom 2026-10-02):
   das Formular kommt aus dem Entwurf oder aus der Lesung vorbelegt
   (ADR 0255, ADR 0261), "ohne Haken speichern" legt einen Entwurf am Server
   ab, und eine Rechnung mit einer Kostenart steht ohne Unterkasten da
   (#584).

   Zum Schluss "gepruft": die Haftungsgrenze. Erst eine geprufte Rechnung
   geht in die Abrechnung (hindernisse() im Backend).
   =========================================================================== */

/* Woher ein Betrag je Einheit des Messdienstes stammt und wie er gelesen ist
   (#1177, Punkt 3; `Einheitsbetragslesung` im Vertrag). `text` ist der
   Betrag, wie er geladen wurde: nur unveraendert gilt der Lesezustand, und
   nur dann gehen die Quellen zurueck in den Entwurf. */
export type Einheitslesung = { quellen?: import("@/lib/vertrag").Quellen; lesezustand?: Lesezustand; text: string };

/* Die Lesung eines Betrags je Einheit aus dem Entwurf, wenn er eine hat. */
export function einheitslesung(x: { betrag_cent: number | null; quellen?: import("@/lib/vertrag").Quellen; lesezustand?: Lesezustand }): Einheitslesung | undefined {
  if (!x.quellen && !x.lesezustand) return undefined;
  return { ...(x.quellen ? { quellen: x.quellen } : {}), ...(x.lesezustand ? { lesezustand: x.lesezustand } : {}), text: x.betrag_cent == null ? "" : betrag(x.betrag_cent) };
}

/* Die Quellen eines Betrags, solange er unveraendert ist (#1177): sonst
   gingen sie beim ersten Speichern aus der Vorbelegung verloren. */
export function quellenWennGleich(l: Einheitslesung | undefined, text: string): { quellen?: import("@/lib/vertrag").Quellen } {
  return l?.quellen && l.text.trim() === text.trim() ? { quellen: l.quellen } : {};
}

type PositionForm = {
  schluessel: string;
  kostenart_code: string;
  betrag: string;
  von: string;
  bis: string;
  umlageschluessel: Positionsschluessel | "";
  einheit_id: string;
  klaerung_antwort: Klaerungsantwort;
  betraege_je_einheit: Record<string, string>;
  /* Je Einheit mit Mieterwechsel, wenn der Messdienst je Mieter ausweist
     (ADR 0291, Issue #668): je Mieter sein Zeitraum und der Betrag als Text.
     Eine Einheit hier hat keinen Betrag in `betraege_je_einheit`. */
  je_mieter?: Record<string, { von: string; bis: string; text: string; bezeichnung?: string | null; lesung?: Einheitslesung }[]>;
  /* Wie ein Betrag je Einheit ohne Zeitraum gelesen ist (#1177, Punkt 3),
     je Einheit. Nur aus Vorbelegung und Entwurf; je Mieter in `je_mieter`. */
  lesungen?: Record<string, Einheitslesung>;
  /* Die Bezeichnung der Zeile auf der Messdienstabrechnung je Einheit
     („5-DG rechts“), aus der Vorbelegung oder aus einer selbst zugeordneten
     offenen Zeile. Daraus macht der Server die Nummer des Messdienstes an der
     Wohnung (ADR 0340, Punkt 2; #927). Nur durchgereicht, nie gezeigt. */
  bezeichnungen?: Record<string, string>;
  /* Was die Lesung zu dieser Zeile sagt, wenn sie vorbelegt wurde (ADR 0261):
     warum keine Kostenart vorgeschlagen ist, und welche infrage kommen. */
  warum?: string | null;
  kandidaten?: string[];
  /* Die Kostenart kam klar von einer bestaetigten Rechnung desselben
     Lieferanten (ADR 0517, Punkt 5): fuer welche Kostenart, und der Satz
     dazu. Steht im Infoknopf, solange die Kostenart unveraendert ist. */
  gemerkt?: { code: string; satz: string } | null;
  vorjahr?: { code: string; satz: string } | null;
  /* Die Nummer der gelesenen Zeile, aus der die Position vorbelegt ist
     (ADR 0306): unter ihr stehen Betrag und Zeitraum in den Fundstellen. */
  lesung?: number;
  /* Die Position ist ein Abschnitt, den das Blatt mit einer eigenen Summe
     schliesst („Summe (… umgelegt)“), und traegt deren Betrag (ADR 0484,
     Punkt 5; #1642). Die Zahl ist die Nummer der Zwischensumme in der
     Lesung: gemessen wird an `zwischensumme.<n>`, nicht an der ersten Zeile
     des Abschnitts. */
  summe?: number;
  /* Beim Messdienst die Zeile der Gesamtkosten auf dem Blatt (ADR 0447,
     #1407), sonst leer. */
  fundstelle?: string;
  /* Der Abschnitt des Blattes, unter dem die Zeile steht, und ob das Blatt
     sie nicht als umlegbar fuehrt (ADR 0319, #789). Eingeklappt steht sie
     abgesetzt und ohne Pflichtklick; ihr Schluessel bleibt, wie vorgeschlagen. */
  abschnitt?: string | null;
  eingeklappt?: boolean;
  /* Der Text der gelesenen Zeile, fuer die eingeklappte Darstellung. */
  wortlaut?: string | null;
  /* Bei einer Messdienstabrechnung: Zeilen, die keiner Einheit sicher
     gehoeren, und Saetze zur Zuordnung (ADR 0301, #685). Nur zum Zeigen. */
  offen?: { bezeichnung: string; betrag_cent: number }[];
  hinweise?: string[];
  /* Der Betrag vom Blatt, wenn die Vorbelegung Netto-Zeilen auf den
     Rechnungsbetrag gebracht hat (ADR 0358, Punkt 6). Unveraendert
     mitgeschickt, auch wenn der Vermieter den Betrag aendert: der Server
     ordnet ueber ihn die Zeile der gelesenen zu (Pruefung gegen die
     Zwischensumme). Nie gezeigt, nie gerechnet. */
  betrag_gelesen_cent?: number | null;
  /* An einer Zeile Abrechnungsdienst einer Hausgeldabrechnung: der
     Vorschlag „nicht umlegen“, weil der Messdienst dieselben Kosten auf den
     Cent abrechnet (ADR 0360, #858). Er beantwortet die Rueckfrage nicht.
     Nur aus dem Laden; die Antwort auf das Speichern traegt ihn nie, deshalb
     wird er dort nicht neu gesetzt. */
  nichtUmlegen?: import("@/lib/vertrag").NichtUmlegenVorschlag | null;
  /* Bei einer Kostenart der sonstigen Betriebskosten: was die Mietvertraege
     dazu sagen, und bei unbekanntem Vertrag die eine Frage (ADR 0482,
     #1604). Nur aus der Vorbelegung; gilt nur, solange die Kostenart dieselbe
     ist. */
  vertragslage?: import("@/lib/vertrag").Vertragslage | null;
  /* Bei einer Direktzuordnung an mehrere Einheiten: der Anteil je Einheit als
     Text, eine ganze Zahl (ADR 0357, #864). Steht das Feld, gilt die Zeile
     als „mehrere Einheiten“, und `einheit_id` bleibt leer. Undefined: eine
     Einheit, wie bisher. */
  anteile?: Record<string, string>;
  /* Neben den Anteilen: was gezaehlt wird, etwa „Rauchwarnmelder“ (ADR 0510,
     #1763). Steht es, heisst die Verteilung „Nach Anzahl“. */
  anzahlBezeichnung?: string;
  /* Die Anteile sind eine Anzahl von Hand, gewaehlt unter „Nach Anzahl“
     (ADR 0510). Anteile aus der eigenen Abrechnung sind Betraege in Cent und
     stehen weiter unter „Direktzuordnung“ → „Mehrere Einheiten“ (Nico, #1768). */
  nachAnzahl?: boolean;
  /* Die Einheiten, die bei dieser Position nicht mitzaehlen (ADR 0510,
     #1763). Nur bei einem Schluessel nach einer Groesse; sonst bleibt die
     Wahl stehen und geht nicht mit. */
  ohne?: string[];
  /* Die Ausnahmen stammen aus der letzten Rechnung dieser Kostenart (ADR 0510, Punkt 4). */
  ohneVorjahr?: boolean;
  /* Woher die Anteile stammen, solange sie unveraendert vorbelegt sind; nach
     einer Aenderung null. Nur fuer den Satz. */
  anteileHerkunft?: import("@/lib/vertrag").Anteilsvorbelegung | null;
  /* Die Lohnkosten der Zeile als Text, gelesen oder eingetragen (ADR 0379).
     Leer: keine. */
  lohnkosten?: string;
  /* Rabatt oder Nachlass (ADR 0402, #1092): der Betrag steht mit Minus.
     `gerechnet`: aus dem Prozentsatz gerechnet, traegt „prüfen“;
     `aus_zeile`: weiterer Teil eines Rabatts, der auf dem Blatt an dieser
     Position (ab 1) steht. */
  nachlass?: { gerechnet: boolean; aus_zeile?: number } | null;
  /* Eine zusammengefasste Handwerkerrechnung (ADR 0475, #1600): die
     gelesenen Zeilen, aus denen die Position besteht, zum Aufklappen. Nur
     aus der Vorbelegung, nur zum Zeigen. */
  einzelzeilen?: Einzelzeile[];
  /* Woher der Betrag der Vorbelegung kommt, und welcher es war (#1602):
     der Satz zur Umrechnung und „prüfen“ am gezahlten Betrag gelten nur,
     solange der Betrag dieser ist. */
  betragAus?: VorbelegteZeile["betrag_aus"];
  betragVorbelegtCent?: number | null;
  /* Die Nummer der Position in der Vorbelegung, ab 1. Unter ihr nennt der
     Server `zweite_quelle` und `nicht_klar` (ADR 0492, Punkt 11, #1641); sie
     ist nicht `lesung`, wenn davor eine Zeile weggefallen ist. Nur aus der
     Vorbelegung, nie an einer zusammengefassten Position. */
  nummer?: number;
  /* Der Leistungszeitraum kommt aus dem Kopf des Dokuments (ADR 0492,
     Punkt 4, #1641) und steht unter `leistungszeitraum`. */
  zeitraumAusKopf?: boolean;
};

const kennung = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

const neuePosition = (): PositionForm => ({
  schluessel: kennung(),
  kostenart_code: "",
  betrag: "",
  von: "",
  bis: "",
  umlageschluessel: "",
  einheit_id: "",
  klaerung_antwort: "",
  betraege_je_einheit: {},
});

/* Die geltende Praxis fuer eine Kostenart - nur, wenn sie ein
   Bestaetigungsdatum traegt. Eine Zeile ohne Datum gibt es in Uebungsbestaenden
   von vor dem 2026-09-20; sie darf nicht vorbelegen, weil ADR 0097 die
   sichtbare Quelle zur Bedingung macht, nicht zur Ausschmueckung. */
function geltendAus(praxis: Praxisstand | null, kostenartCode: string): GeltendeZeile | null {
  if (!praxis || kostenartCode === "") return null;
  return praxis.zeilen.find((z) => z.kostenartCode === kostenartCode && z.bestaetigtAm !== "") ?? null;
}

/* Der Schluessel der Praxis in Worten. Der Kern kennt "nicht umlagefaehig" als
   Schluessel (lib/umlagepraxis.ts), die Wortliste der Oberflaeche nicht. */
function schluesselWort(s: GeltendeZeile["schluessel"]): string {
  return s === "nicht_umlagefaehig" ? "nicht umlagefähig" : UMLAGESCHLUESSEL_TEXT[s];
}

/* Was das Schluesselfeld vorbelegt, mit dem Satz dazu (ADR 0254, Issue #581).
   Die Rangfolge (bestaetigte Praxis vor alter Abrechnung, Messdienst) hat der
   Server schon angewendet; hier wird sie nur in Worte gefasst. Ohne Herkunft
   wird nie vorbelegt. Ohne `vorlagen` (Nachbau, aelterer Server) bleibt es bei
   der bestaetigten Praxis wie bisher. */
type Schluesselvorbelegung = { schluessel: Positionsschluessel; einheit_id: string; satz: string };

/* Ein Satz: Schluessel, Komma, woher er kommt (ADR 0506, Punkt 1). Kein
   Bestaetigungsdatum, kein „gilt seit“ und kein Satz, dass abgewichen werden darf
   (Punkt 3 und 4). */
const gross = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function praxisSatz(g: GeltendeZeile): string {
  const wort = gross(schluesselWort(g.schluessel));
  switch (g.herkunft) {
    case "eigene_abrechnung": return `${wort}, wie in Ihrer Abrechnung ${g.giltAbJahr}.`;
    case "vorjahr": return `${wort}, wie in der Abrechnung des Vorjahres.`;
    case "katalog": return `${wort}, aus dem Katalog übernommen.`;
    case "vermieter": return `${wort}, von Ihnen gewählt.`;
  }
}

/* Nur bei Abweichung (ADR 0506, Punkt 4; Wortlaut fuer die eigene
   Abrechnung von Lasse, 2026-11-16, die anderen sinngemaess). */
function abweichungsSatz(g: GeltendeZeile): string {
  const wort = schluesselWort(g.schluessel);
  switch (g.herkunft) {
    case "eigene_abrechnung": return `Der gewählte Verteilerschlüssel weicht von Ihrem Verteilerschlüssel in der Abrechnung ${g.giltAbJahr} ab (${wort}).`;
    case "vorjahr": return `Der gewählte Verteilerschlüssel weicht von Ihrem Verteilerschlüssel in der Abrechnung des Vorjahres ab (${wort}).`;
    case "katalog": return `Der gewählte Verteilerschlüssel weicht von dem aus dem Katalog übernommenen ab (${wort}).`;
    case "vermieter": return `Der gewählte Verteilerschlüssel weicht von dem bisher von Ihnen gewählten ab (${wort}).`;
  }
}

function vorbelegungFuer(praxis: Praxisstand | null, code: string): Schluesselvorbelegung | null {
  if (!praxis || code === "") return null;
  const v = praxis.vorlagen?.find((x) => x.kostenart_code === code)?.vorbelegung ?? null;
  const g = geltendAus(praxis, code);
  if (v) {
    const wort = gross(schluesselWort(v.schluessel));
    const satz =
      v.herkunft === "eigene_abrechnung"
        ? `${wort}, wie in Ihrer Abrechnung${v.jahr ? ` ${v.jahr}` : ""}${v.noch_nicht_geprueft ? ", noch nicht geprüft" : ""}.`
        : v.herkunft === "messdienst"
          ? `${wort}, vom Messdienst abgerechnet.`
          : g
            ? praxisSatz(g)
            : `${wort}, wie bisher bei diesem Objekt.`;
    return { schluessel: v.schluessel, einheit_id: v.einheit_id ?? "", satz };
  }
  if (praxis.vorlagen === undefined && g) {
    return { schluessel: g.schluessel, einheit_id: "", satz: praxisSatz(g) };
  }
  return null;
}

/* Was der Katalog anbietet: nie im Feld, nur auf dem Knopf (ADR 0254). Seit
   ADR 0368, Punkt 3 (#1039, Punkt 2) schickt der Server `katalog_vorschlag`
   nur, wo fuer die Kostenart kein Schluessel bekannt ist; die Maske zeigt den
   Knopf genau dann. Ohne `vorlagen` (Nachbau, aelterer Server) bleibt der
   Katalog der Anhalt, aber nur ohne Vorbelegung. */
/* Eine uuid fuer die Rechnung ohne Datei. `randomUUID` gibt es nur in
   sicherem Kontext (https, localhost); ueber eine Adresse im Heimnetz faellt
   sie weg, `getRandomValues` nicht (Pruefung zu #1153). */
export function kennungErzeugen(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function katalogVorschlag(praxis: Praxisstand | null, code: string): Positionsschluessel | null {
  if (code === "") return null;
  if (praxis?.vorlagen) return praxis.vorlagen.find((x) => x.kostenart_code === code)?.katalog_vorschlag ?? null;
  if (vorbelegungFuer(praxis, code)) return null;
  return kostenart(code)?.standardSchluessel ?? null;
}

/* Die Beschriftung des Knopfes (Lasse, #1039, Frage 18). Seit dem
   2026-11-12 kurz; „wenn nichts anderes vereinbart ist“ steht im
   Infoknopf der Frage (Nico, #1645). */
export function vorschlagsknopf(s: Positionsschluessel): string {
  return `Vorschlag: ${s === "nicht_umlagefaehig" ? "nicht umlagefähig" : `nach ${UMLAGESCHLUESSEL_TEXT[s]}`}`;
}

/* `mitAnteilsvorlage` (components/anteile.ts): die Anteile still vorbelegen
   (ADR 0357, Punkt 2). */

/* Der Wert der Einheitenwahl fuer „mehrere Einheiten“. Keine Kennung einer
   Einheit sieht so aus. */
/* Wer in der Auswahl vor der Lage steht (#1653, Punkt 4): alle Mieter der
   Mietverhaeltnisse am Leistungstag der Zeile, nicht der heutige
   Hauptmieter. Welche Mietverhaeltnisse das sind, sagt der Kern
   (`zeitraeumeJeMieter`), nach Beginn sortiert. Ohne Leistungszeitraum, wer
   heute dort wohnt. */
function werAmLeistungstag<M extends NonNullable<Parameters<typeof mieterHeute>[0]["mietverhaeltnisse"]>[number] & { id: string; beginn: string; ende: string | null }>(
  e: { mietverhaeltnisse: readonly M[] },
  p: { von: string; bis: string },
): Bewohner {
  if (!p.von) return mieterHeute({ bezeichnung: "", mietverhaeltnisse: e.mietverhaeltnisse });
  const mvs = zeitraeumeJeMieter(e.mietverhaeltnisse, { von: p.von, bis: p.bis });
  return mieterDerVertraege(mvs.flatMap((z) => e.mietverhaeltnisse.filter((m) => m.id === z.mietverhaeltnis_id)));
}

const MEHRERE_EINHEITEN = "__mehrere__";

/* „Nach Anzahl“ in „Wie wird verteilt?“ (ADR 0510, #1763): kein eigener
   Schluessel, sondern die Direktzuordnung mit Anteilen je Einheit (ADR 0357),
   gleich mit den Feldern dafuer, statt hinter „Welche Einheit“. */
const NACH_ANZAHL = "__anzahl__";

/* Die Schluessel, bei denen sich Einheiten herausnehmen lassen (ADR 0510). */
const MIT_AUSNAHME: ReadonlySet<string> = new Set(["wohnflaeche", "einheiten", "miteigentumsanteile", "verbrauch", "personen"]);

/* „Einheiten herausnehmen“ zugeklappt (Nico, 2026-11-17): offen, sobald
   eine Einheit herausgenommen ist, auch vorbelegt aus der letzten Rechnung;
   sonst nur der Knopf mit dem Infoknopf daneben. */
function Herausnehmen({ mitAuswahl, children }: { mitAuswahl: boolean; children: React.ReactNode }) {
  const [aufgeklappt, setOffen] = useState(mitAuswahl);
  /* Ist eine Einheit herausgenommen, auch vorbelegt, bleibt der Bereich
     offen: zugeklappt saehe niemand, dass sie fehlt. Wird der letzte Haken
     entfernt, bleibt er offen, bis der Vermieter ihn zuklappt. */
  if (mitAuswahl && !aufgeklappt) setOffen(true);
  const offen = aufgeklappt || mitAuswahl;
  const id = useId();
  return (
    <div className="mt-a3">
      <div className="flex items-center gap-a1">
        <button
          type="button"
          aria-expanded={offen}
          aria-controls={id}
          onClick={() => { if (!mitAuswahl) setOffen(!offen); }}
          className={
            "inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] " +
            "text-klein font-medium text-text cursor-pointer " +
            "rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 " +
            "focus:outline-none focus:ring-[3px] focus:ring-navy/32"
          }
        >
          {HERAUSNEHMEN_UEBERSCHRIFT}
          <IconRunter groesse={16} className={"shrink-0 text-text/40 uebergang-bedien " + (offen ? "rotate-180" : "")} />
        </button>
        <Info beschriftung={`Was „${HERAUSNEHMEN_UEBERSCHRIFT}“ bewirkt`} text={HERAUSNEHMEN_INFO} />
      </div>
      {offen ? <div id={id}>{children}</div> : null}
    </div>
  );
}

/* `mitAnteilsvorlage` aus anteile.ts und dazu, was die letzte Rechnung derselben Kostenart
   herausgenommen und gezaehlt hat (ADR 0510, Punkt 4): vorbelegt, sichtbar
   und aenderbar, nur wo noch nichts gewaehlt ist. */
function mitAnteilsvorlage(
  praxis: Praxisstand | null,
  p: PositionForm,
  teil: Partial<PositionForm>,
): Partial<PositionForm> {
  const mit = anteilsvorlageAllein(praxis, p, teil);
  const neu = { ...p, ...mit };
  const zuletzt = praxis?.vorlagen?.find((x) => x.kostenart_code === neu.kostenart_code)?.zuletzt ?? null;
  if (!zuletzt) return mit;
  const ohne = MIT_AUSNAHME.has(neu.umlageschluessel) && neu.ohne === undefined && zuletzt.ohne_einheiten.length > 0
    ? { ohne: [...zuletzt.ohne_einheiten], ohneVorjahr: true } : {};
  const zahl = nachAnzahl(neu) && !neu.anzahlBezeichnung && zuletzt.anteile_bezeichnung
    ? { anzahlBezeichnung: zuletzt.anteile_bezeichnung } : {};
  return { ...mit, ...ohne, ...zahl };
}

/* Ob die Position „Nach Anzahl“ verteilt: eine Direktzuordnung mit Anteilen je Einheit (ADR 0357, 0510). */
function nachAnzahl(p: Pick<PositionForm, "umlageschluessel" | "anteile" | "nachAnzahl">): boolean {
  return p.umlageschluessel === "direktzuordnung" && p.anteile !== undefined && p.nachAnzahl === true;
}

/* Die Auswahl mit „Nach Anzahl“ gleich hinter der Direktzuordnung, in deren Gruppe. */
function mitAnzahl(liste: { wert: string; text: string; gruppe?: string }[]): { wert: string; text: string; gruppe?: string }[] {
  const i = liste.findIndex((m) => m.wert === "direktzuordnung");
  if (i < 0) return liste;
  return [...liste.slice(0, i + 1), { wert: NACH_ANZAHL, text: NACH_ANZAHL_WAHL, gruppe: liste[i].gruppe }, ...liste.slice(i + 1)];
}

/* Welche Angabe der Maske ein Feld des Servers meint (ADR 0334, #983). Die
   Namen sind die von `BestaetigungEingang`; links die der Kopfangaben, rechts
   die einer Position. */
const KOPFSTELLE: Record<string, string> = {
  lieferant: "lieferant",
  rechnungsdatum: "rechnungsdatum",
  bruttobetrag_cent: "bruttobetrag",
  zahlungsdatum: "bezahlt",
  bezahlt_im_monat: "bezahlt",
  bezahlt_im_jahr: "bezahlt",
  /* Die Lohnkosten der ganzen Rechnung (#1193). */
  lohnkosten_rechnung_cent: "lohnkosten_rechnung",
};
const POSITIONSSTELLE: Record<string, string> = {
  kostenart_code: "kostenart",
  betrag_cent: "betrag",
  leistungszeitraum: "zeitraum",
  umlageschluessel: "verteilung",
  lohnkosten_cent: "lohnkosten",
};

/**
 * Die Stelle der Maske zu einem Feld des Servers: eine Kopfangabe, oder
 * `‹Schluessel der Zeile›.‹Teil›`, oder nur der Schluessel der Zeile, wenn der
 * Mangel kein eigenes Feld hat (Einheit, Betraege je Einheit). Null: keine.
 *
 * `gesendet` sind die Schluessel der Zeilen in der Reihenfolge, in der sie
 * geschickt wurden. Die Nummer des Servers ist nicht die der Maske: eine
 * Zeile ohne Kostenart geht nicht mit (`alsEingabe`), und dahinter verschiebt
 * sich alles um eins. Bei einer einzigen Kostenart ist ihr Betrag der
 * Gesamtbetrag (#584); dort steht der Mangel.
 */
export function rechnungsstelle(teile: (string | number)[], gesendet: readonly string[], einzeln: boolean, eineEinheit = false): string | null {
  const [erst, nr, teil] = teile;
  /* Die Lohnkosten des Messdienstes (#1172): `lohnkosten_messdienst.‹n›.‹feld›`,
     n ab 1, die Zeile der Liste; ohne Nummer der ganze Abschnitt. */
  if (erst === "lohnkosten_messdienst") return typeof nr === "number" ? `messdienstlohn.${nr}` : "messdienstlohn";
  if (typeof erst === "string" && teile.length === 1) return KOPFSTELLE[erst] ?? null;
  if (erst !== "position" || typeof nr !== "number") return null;
  const schluessel = gesendet[nr - 1];
  if (!schluessel) return null;
  if (typeof teil !== "string") return schluessel;
  if (teil === "betrag_cent" && einzeln) return "bruttobetrag";
  /* Im Haus mit einer Einheit ist die Rueckfrage die Frage „Auf den Mieter
     umlegen?“ an der Verteilung (ADR 0496); dort steht ihr Satz, und dorthin
     springt die Seite (#1724, Notiz 16). */
  if (teil === "klaerung" && eineEinheit) return `${schluessel}.verteilung`;
  const s = POSITIONSSTELLE[teil];
  return s ? `${schluessel}.${s}` : schluessel;
}

const KEINE_MAENGEL: Maengelorte = { amFeld: {}, uebrig: [] };

/* Die Eintraege mit Zeitraum, je Einheit gesammelt (ADR 0291). */
function jeMieterAus(eintraege: { einheit_id: string; von: string; bis: string; text: string; bezeichnung?: string | null; lesung?: Einheitslesung }[]): PositionForm["je_mieter"] {
  const raus: NonNullable<PositionForm["je_mieter"]> = {};
  for (const e of eintraege) (raus[e.einheit_id] ??= []).push({ von: e.von, bis: e.bis, text: e.text, ...(e.bezeichnung ? { bezeichnung: e.bezeichnung } : {}), ...(e.lesung ? { lesung: e.lesung } : {}) });
  return Object.keys(raus).length > 0 ? raus : undefined;
}

/* Die ausgefuellten Betraege je Mieter, in Cent mit Zeitraum. Ein leeres
   Feld geht nicht mit, eine 0,00 schon (wie bei den Einheiten, #434). */
function zeitraumbetraege(p: PositionForm): { einheit_id: string; betrag_cent: number; nutzung_von: string; nutzung_bis: string; bezeichnung?: string | null; quellen?: import("@/lib/vertrag").Quellen }[] {
  return Object.entries(p.je_mieter ?? {}).flatMap(([einheit_id, zeilen]) => zeilen
    .filter((z) => z.text.trim() !== "")
    .map((z) => ({ einheit_id, betrag_cent: centAus(z.text) ?? 0, nutzung_von: z.von, nutzung_bis: z.bis, ...(z.bezeichnung ? { bezeichnung: z.bezeichnung } : {}), ...quellenWennGleich(z.lesung, z.text) })));
}

/* Die Bezeichnungen der Einheiten, die ohne Zeitraum mitgehen (#927). */
function bezeichnungenGesendet(p: PositionForm): Record<string, string> | undefined {
  const raus = Object.fromEntries(Object.entries(p.bezeichnungen ?? {})
    .filter(([k]) => (p.betraege_je_einheit[k] ?? "").trim() !== "" && !p.je_mieter?.[k]));
  return Object.keys(raus).length > 0 ? raus : undefined;
}


/* Die Eingabe ohne die beiden Lohnangaben der Rechnung, die nicht am Beleg
   stehen (#1193, #1172): fuer die Vorschau dessen, was noch offen ist. */
function ohneLohnangaben(e: Belegeingabe): Omit<Belegeingabe, "lohnkosten_rechnung_cent" | "lohnkosten_messdienst"> {
  const rest = { ...e };
  delete rest.lohnkosten_rechnung_cent;
  delete rest.lohnkosten_messdienst;
  return rest;
}

/* Die Lohnkosten einer Zeile in Cent, oder null bei leerem Feld (ADR 0379).
   Was kein Betrag ist, geht als null; das Feld zeigt den Fehler selbst. */
function lohnkostenCent(p: PositionForm): number | null {
  const text = (p.lohnkosten ?? "").trim();
  return text === "" ? null : centAus(text);
}

/* „bis“ folgt „von“, solange der Vermieter „bis“ nicht selbst gesetzt hat:
   leer oder gleich dem alten „von“ (Lasse, #1039, Frage 21). */
export function bisNachVon(p: { von: string; bis: string }, von: string): { bis?: string } {
  return p.bis === "" || p.bis === p.von || (von !== "" && p.bis < von) ? { bis: von } : {};
}

/* Ob der Betrag einer Position noch der der Vorbelegung ist (#1602).
   Verglichen wird, gerechnet nichts. */
function betragUnveraendert(p: PositionForm): boolean {
  return p.betragVorbelegtCent != null && centAusMitVorzeichen(p.betrag) === p.betragVorbelegtCent;
}

/* Die Saetze unter einem Betrag der Vorbelegung (#1602): umgerechnet von
   netto, der gezahlte statt des Rechnungsbetrags, die Summe einer
   Messdienstabrechnung, ein aus dem Prozentsatz gerechneter Rabatt. Alle
   Zahlen vom Server, hier nur als Euro geschrieben. */
function betragssaetze(p: PositionForm, gezahlt: { betrag_cent: number; rechnungsbetrag_cent: number | null } | null, mitGezahlt: boolean): string[] {
  if (!betragUnveraendert(p) || p.betragVorbelegtCent == null) return [];
  const saetze: string[] = [];
  if (p.betrag_gelesen_cent != null && p.betragAus !== "gezahlt") {
    saetze.push(satzZu("betrag_netto_auf_brutto", { netto: betragEur(p.betrag_gelesen_cent), brutto: betragEur(p.betragVorbelegtCent) }));
  }
  if (mitGezahlt && p.betragAus === "gezahlt" && gezahlt && gezahlt.rechnungsbetrag_cent != null) {
    saetze.push(satzZu("betrag_gezahlt", { betrag: betragEur(gezahlt.betrag_cent), rechnungsbetrag: betragEur(gezahlt.rechnungsbetrag_cent) }));
  }
  /* Die uebrigen Herkuenfte und der gerechnete Rabatt, ohne Zahlen
     (app/texte/betragsherkunft.ts). */
  const herkunft = p.betragAus ? BETRAGSHERKUNFT_SATZ[p.betragAus] : null;
  if (herkunft) saetze.push(herkunft);
  if (p.nachlass?.gerechnet) saetze.push(NACHLASS_GERECHNET_SATZ);
  return saetze;
}

/* Die Nummer in der Vorbelegung an eine Position aus der Vorbelegung
   (#1641): unter ihr nennt der Server `zweite_quelle` und `nicht_klar`. */
function mitNummer(p: PositionForm, i: number): PositionForm {
  return { ...p, nummer: i + 1 };
}

/* Eine Position des Entwurfs oder der Vorbelegung als Zeile des Formulars. */
function positionAusEntwurf(
  p: PositionEntwurf,
  zeile?: VorbelegteZeile,
  lesung?: number,
  nichtUmlegen?: import("@/lib/vertrag").NichtUmlegenVorschlag | null,
): PositionForm {
  return {
    schluessel: kennung(),
    kostenart_code: p.kostenart_code ?? "",
    betrag: p.betrag_cent == null ? "" : betrag(p.betrag_cent),
    von: p.leistungszeitraum_von ?? "",
    bis: p.leistungszeitraum_bis ?? "",
    umlageschluessel: p.umlageschluessel ?? "",
    einheit_id: p.einheit_id ?? "",
    /* Seit ADR 0317 (#790) haelt der Entwurf die Antwort mit. */
    klaerung_antwort: p.klaerung_antwort ?? "",
    betraege_je_einheit: Object.fromEntries(p.betraege_je_einheit.filter((x) => !x.nutzung_von).map((x) => [x.einheit_id, x.betrag_cent == null ? "" : betrag(x.betrag_cent)])),
    lohnkosten: p.lohnkosten_cent == null ? "" : betrag(p.lohnkosten_cent),
    je_mieter: jeMieterAus(p.betraege_je_einheit.flatMap((x) => (x.nutzung_von && x.nutzung_bis
      ? [{ einheit_id: x.einheit_id, von: x.nutzung_von, bis: x.nutzung_bis, text: x.betrag_cent == null ? "" : betrag(x.betrag_cent), bezeichnung: x.bezeichnung, lesung: einheitslesung(x) }]
      : []))),
    /* Wie jeder Betrag je Einheit gelesen ist (#1177, Punkt 3). */
    lesungen: Object.fromEntries(p.betraege_je_einheit
      .filter((x) => !x.nutzung_von)
      .flatMap((x) => { const l = einheitslesung(x); return l ? [[x.einheit_id, l] as const] : []; })),
    /* Die Bezeichnung der Zeile je Einheit ohne Zeitraum (#927). */
    bezeichnungen: Object.fromEntries(p.betraege_je_einheit
      .filter((x) => !x.nutzung_von && x.bezeichnung)
      .map((x) => [x.einheit_id, x.bezeichnung as string])),
    warum: zeile?.warum ?? null,
    kandidaten: zeile?.kandidaten ?? [],
    /* Mit „pruefen“ steht der Satz schon ueber `warum` am Feld. */
    gemerkt: zeile?.kostenart_gemerkt?.klar && p.kostenart_code
      ? { code: p.kostenart_code, satz: zeile.kostenart_gemerkt.satz } : null,
    /* Klar durch die letzte Abrechnung des Hauses (ADR 0525, #1744). Bei
       `klar: false` steht derselbe Satz schon in `warum`. */
    vorjahr: zeile?.kostenart_vorjahr?.klar && p.kostenart_code
      ? { code: p.kostenart_code, satz: zeile.kostenart_vorjahr.satz } : null,
    lesung,
    ...(zeile?.fundstelle_schluessel ? { fundstelle: zeile.fundstelle_schluessel } : {}),
    /* Eine Summenposition zeigt auf ihre Summenzeile: Kostenart und Betrag
       leuchten dort auf, wie beim Messdienst die Gesamtkosten (#1642). */
    ...(zeile?.summe ? { summe: zeile.summe, fundstelle: zeile.fundstelle_schluessel ?? `zwischensumme.${zeile.summe}` } : {}),
    abschnitt: zeile?.abschnitt?.wortlaut ?? null,
    eingeklappt: zeile?.eingeklappt === true,
    wortlaut: zeile?.wortlaut ?? null,
    offen: (zeile?.offen ?? []).map((o) => ({ bezeichnung: o.bezeichnung, betrag_cent: o.betrag_cent })),
    hinweise: zeile?.hinweise ?? [],
    nachlass: zeile?.nachlass ?? null,
    betrag_gelesen_cent: p.betrag_gelesen_cent ?? null,
    /* Seit ADR 0475 (#1600, #1602), nur aus der Vorbelegung. */
    ...(zeile?.einzelzeilen && zeile.einzelzeilen.length > 0 ? { einzelzeilen: zeile.einzelzeilen } : {}),
    ...(zeile ? { betragAus: zeile.betrag_aus, betragVorbelegtCent: p.betrag_cent } : {}),
    /* Seit ADR 0492 (#1641), nur aus der Vorbelegung. */
    ...(zeile?.zeitraum_aus === "kopf" ? { zeitraumAusKopf: true } : {}),
    /* Aus der Vorbelegung an der Zeile, beim gespeicherten Entwurf daneben
       (`BelegentwurfStand.nicht_umlegen`, ADR 0360). */
    nichtUmlegen: zeile?.nicht_umlegen ?? nichtUmlegen ?? null,
    vertragslage: zeile?.vertragslage ?? null,
    /* Die Anteile des Entwurfs (ADR 0357); ein leerer Anteil bleibt leer. */
    ...(p.umlageschluessel === "direktzuordnung" && anteileAlsText(p.anteile_je_einheit) ? { anteile: anteileAlsText(p.anteile_je_einheit) } : {}),
    /* Herausgenommene Einheiten und was gezaehlt wird (ADR 0510). */
    ...((p.ohne_einheiten ?? []).length > 0 ? { ohne: [...p.ohne_einheiten!] } : {}),
    ...(p.anteile_bezeichnung ? { anzahlBezeichnung: p.anteile_bezeichnung, nachAnzahl: true } : {}),
  };
}

/* Die Auswahl nach Art gruppiert, der Schluessel der alten Abrechnung oder
   der bestaetigten Praxis zuerst, mit dem Jahr (ADR 0410, #1199). */
function schluesselFuer(praxis: Praxisstand | null, code: string) {
  const v = code ? praxis?.vorlagen?.find((x) => x.kostenart_code === code)?.vorbelegung ?? null : null;
  return schluesselauswahl({ vorjahr: v ? { schluessel: v.schluessel, jahr: v.jahr } : null });
}

/* Die Rechnungsmaske als Baustein (ADR 0292, Punkt 5, Issue #579). Sie
   traegt die Seite `/belege/[id]` und jede Karte im Sammel-Pruefbildschirm
   `/belege/pruefen`. Bis zum 2026-10-05 war sie die Seite selbst.

   `eingebettet`: in einer Karte des Sammel-Pruefbildschirms. Dann fehlt der
   Weg "Zu den Rechnungen" oben, und nach dem Speichern meldet sie es dem
   Sammel-Pruefbildschirm (`onGespeichert`), der zur naechsten geht, statt
   selbst auf die Liste zu verweisen. */
type Maskeneigenschaften = {
  id: string;
  eingebettet?: boolean;
  /* `imHintergrund`: die Antwort kam, nachdem die Maske schon weg war
     (#1195); dann nur die Liste nachfuehren, nicht weiterspringen. */
  /* `aufstellung`: das Blatt ist laut Lesung eine Aufstellung, das Datum
     also keine Pflicht (#1376). Der Beleg selbst kennt es nicht. */
  /* `antwort`: die ganze Antwort des Servers, fuer das, was die
     Sammelpruefung danach unter „Erledigt“ zur Kenntnis zeigt (#1605). */
  onGespeichert?: (beleg: Beleg, imHintergrund?: boolean, aufstellung?: boolean, antwort?: BelegGespeichert) => void;
  /* Eingebettet (#1605, ADR 0477, Punkt 4): „Übernehmen“ geht an den Server.
     Die Sammelpruefung geht damit sofort zur naechsten Karte, und diese
     Maske speichert im Hintergrund weiter (ADR 0404). Scheitert es dann,
     meldet `onGescheitert` es der Sammelpruefung. */
  onAbgeschickt?: () => void;
  onGescheitert?: () => void;
  /* Die Maske steht mit ihren Angaben da; die Sammelpruefung bereitet dann
     die naechste Karte vor (ADR 0477, Punkt 5). */
  onGeladen?: () => void;
  /* Was die Sammelpruefung schon geladen hat (#1605, B-O1): der Beleg aus
     ihrer Liste, die Objekte und der Entwurf. Bis zum 2026-11-09 lud jede
     Karte dafuer Objekte, die ganze Belegliste und den Entwurf noch einmal.
     Gilt nur beim ersten Oeffnen, nicht nach einem Neuladen. */
  vorrat?: { beleg: Beleg; objekte: Objekt[]; stand: () => Promise<BelegentwurfStand> };
  /* Eingebettet: nach "Rechnung entfernen" bleibt die Sammelpruefung stehen
     und oeffnet die naechste (Issue #793). */
  onEntfernt?: (id: string) => void;
  /* Nach „Zurück zu ‹Objekt›“ (ADR 0352): die Sammelpruefung laedt ihre
     Liste neu und behaelt Auswahl und „Erledigt“. Die Maske selbst laedt
     danach ohne Seitenwechsel neu. */
  onObjektZurueck?: (id: string) => Promise<void>;
};

/* Neu laden ohne Seitenwechsel: ein neuer Schluessel baut die Maske neu auf,
   und sie holt Beleg, Entwurf und Objekte frisch. Bis zum 2026-10-14 nur ueber
   `window.location.reload()`, das in der Sammelpruefung Auswahl und
   „Erledigt“ verlor (ADR 0352, Pruefung von objekt-zurueck). */
/* `satz`: was nach dem Neuladen am Knopf steht, etwa dass die Rechnung sich
   inzwischen geaendert hat (ADR 0359). Er ueberlebt den Neuaufbau, weil er
   hier liegt und nicht in der Maske. */
export function Rechnungsmaske(eigenschaften: Maskeneigenschaften) {
  const [runde, setRunde] = useState(0);
  const [nachNeuladen, setNachNeuladen] = useState<string | null>(null);
  /* „prüfen“ steht in dieser Maske als Pille rechts im Feld (Lasse, #1198,
     ADR 0409). Die übrigen Prüfbildschirme bleiben, wie sie sind. */
  return (
    <PilleImFeld.Provider value={true}>
      <RechnungsmaskeGeladen
        key={runde}
        {...eigenschaften}
        vorrat={runde === 0 ? eigenschaften.vorrat : undefined}
        nachNeuladen={nachNeuladen}
        neuLaden={(satz) => {
          setNachNeuladen(satz ?? null);
          setRunde((n) => n + 1);
        }}
      />
    </PilleImFeld.Provider>
  );
}

/* Der Satz nach dem Speichern, nach dem Weg, den der Server genommen hat
   (ADR 0359): nur Kopf, neu uebernommen, oder die erste Uebernahme.
   Platzhalter nach ADR 0334. */
export function gespeichertSatzNach(aenderung: "kopf" | "neu_uebernommen" | undefined, unveraendert?: true): string {
  /* Nichts geschrieben (#1195, `unveraendert` vom Server). PLATZHALTER. */
  if (aenderung === "kopf" && unveraendert) return "Nichts geändert. Die Rechnung war schon so gespeichert.";
  if (aenderung === "kopf") return "Gespeichert. Die Kostenzeilen sind unverändert.";
  if (aenderung === "neu_uebernommen") return "Gespeichert und neu übernommen. Die Rechnung geht mit dem neuen Stand in die Abrechnung ein.";
  return "Gespeichert und als geprüft markiert. Die Rechnung geht in die Abrechnung ein.";
}


/* Die Mitteilung nach „Übernehmen“ in der Sammelpruefung (ADR 0505,
   Punkt 3): ein Satz mit Absender und Betrag, damit zwei gleich aussehende
   Rechnungen zu unterscheiden sind. PLATZHALTER nach ADR 0334. */
export function uebernommenSatz(lieferant: string, cent: number | null): string {
  const von = lieferant.trim() ? ` von ${lieferant.trim()}` : "";
  return `Rechnung${von} übernommen${cent !== null && cent > 0 ? `, ${betragEur(cent)}` : ""}.`;
}

function RechnungsmaskeGeladen({
  id,
  eingebettet = false,
  onGespeichert,
  onEntfernt,
  onObjektZurueck,
  onAbgeschickt,
  onGescheitert,
  onGeladen,
  vorrat,
  neuLaden: maskeNeuLaden,
  nachNeuladen,
}: Maskeneigenschaften & { neuLaden: (satz?: string) => void; nachNeuladen: string | null }) {
  const neu = id === "neu";
  /* Die Kennung einer Rechnung ohne Datei, einmal beim Oeffnen erzeugt
     (ADR 0383, #1153): ein zweiter Klick auf „Übernehmen“ bucht nicht
     zweimal. */
  const [neueKennung, setNeueKennung] = useState(() => (neu ? kennungErzeugen() : ""));
  /* Gelesen wird im Lesevorgang des Layouts, nicht auf dieser Seite
     (ADR 0292, Issue #579). */
  const { lies } = useLesevorgang();
  const router = useRouter();
  const zurueckNachSpeichern = useNachSpeichern();

  const [objekte, setObjekte] = useState<Objekt[]>([]);
  /* Von der Objektseite: `?objekt=<id>` legt die Rechnung gleich an diesem
     Haus ab (#1036, Notiz 3, Ablauf E4; Lasse, Frage 31). Nur, wenn es das
     Haus im Bestand gibt. Ohne Speicher des Browsers auf dem Server: dort
     keines. */
  const objektAusAdresse = useSyncExternalStore(
    () => () => {},
    () => new URLSearchParams(window.location.search).get("objekt"),
    () => null,
  );
  const hochladenAn = objektAusAdresse && objekte.some((o) => o.id === objektAusAdresse) ? objektAusAdresse : undefined;
  const [beleg, setBeleg] = useState<Beleg | null>(null);
  /* Das Blatt neben den Werten, wenn es eines gibt (Issue #360). Pruefen
     heisst vergleichen, und bis zum 2026-09-23 lag das Blatt auf einer
     anderen Seite (`/dokumente/[id]`): wer nachsehen wollte, verliess die
     Maske und mit ihr, was er gerade eingetragen hatte. Eine von Hand
     erfasste Rechnung hat keine Datei; dann entfaellt die Spalte, statt als
     leerer Kasten zu stehen. */
  /* Bis zum 2026-10-06 stand ueber einer geprueften Rechnung der
     Feldabgleich (ADR 0173) mit eigenem Blatt und eigener Liste, und darunter
     die Uebersicht mit denselben Werten noch einmal. Seit ADR 0306 steht das
     Blatt immer hier links und die Angaben rechts, wie auf dem
     Pruefbildschirm; den Abgleich zeigt die Seite des Dokuments. */
  const mitDatei = Boolean(beleg?.original_dateiname);
  /* Gespeichert und als geprüft bestätigt: dann gibt es die Übersicht. */
  const uebersichtMoeglich = !neu && beleg?.vom_nutzer_geprueft === true;
  /* „Reparatur, trage ich selbst“ nur an einer gewoehnlichen Rechnung, die
     noch nicht uebernommen ist; sonst lehnt der Server ab
     (`selbst_tragen_nur_rechnung`, ADR 0495, Punkt 7). */
  const selbstTragenMoeglich = !neu && !uebersichtMoeglich && !!beleg && geltendeArt(beleg) === "rechnung";
  const { blatt, blattfehler, neuLaden } = useBlatt(id, mitDatei);
  /* „Drehen“ am Blatt (ADR 0490, Punkt 5; #1648): die gezeigte Seite um 90
     Grad weiter, danach Blatt und Fundstellen neu, denn der Server dreht Bild
     und Rahmen. Gerechnet wird nichts: der naechste Winkel ist ein Schritt in
     einer festen Liste. Scheitert es, bleibt alles, wie es war. */
  const [dreht, setDreht] = useState(false);
  const [drehrunde, setDrehrunde] = useState(0);
  const [drehfehler, setDrehfehler] = useState<string | null>(null);
  const NAECHSTE_DREHUNG = { 0: 90, 90: 180, 180: 270, 270: 0 } as const;
  const drehen = (s: { beleg_id: string; seite_in_datei: number; drehung?: 0 | 90 | 180 | 270 }) => {
    setDreht(true);
    setDrehfehler(null);
    api()
      .belegDrehen(s.beleg_id, s.seite_in_datei, NAECHSTE_DREHUNG[s.drehung ?? 0])
      .then(() => {
        setDrehrunde((r) => r + 1);
        neuLaden();
      })
      .catch((e: unknown) => setDrehfehler(e instanceof ApiFehler ? e.message : DREHEN_FEHLER))
      .finally(() => setDreht(false));
  };
  const [blattseite, setBlattseite] = useState(1);
  /* Die Rahmen auf dem Blatt: wo jedes gelesene Feld steht (Issue #360).
     Vom Server, wie beim Mietvertrag; eine Rechnung ohne Lesung hat keine.
     Fehlen sie, bleibt das Blatt ohne Rahmen stehen - es ist trotzdem der
     Vergleich. */
  const [rahmen, setRahmen] = useState<Rahmen[]>([]);
  /* Dieselben Stellen mit ihrer Sicherheit: daraus wird je Angabe, ob sie
     klar gelesen ist (ADR 0306). */
  const [fundstellen, setFundstellen] = useState<Record<string, Fundstelle>>({});
  const [aktiverRahmen, setAktiverRahmen] = useState<string | null>(null);
  /* Feld und Stelle zeigen aufeinander (ADR 0094, fuer die Rechnung gebaut
     mit ADR 0252): ueber ein Feld fahren oder hineinspringen hebt seine
     Stelle im Dokument hervor und zeigt sie in der Lupe; ein Klick auf die
     Stelle hebt das Feld hervor. Nur die Kopffelder: die Kaesten der
     Positionen tragen die Nummer der Lesung, nicht die der Zeile hier, und
     eine falsche Verbindung ist schlechter als keine.

     Ein Feld ohne Stelle leert die Markierung, wenn man darueber faehrt oder
     hineinspringt, statt die des vorigen Feldes stehen zu lassen (Nicos
     Regel vom 2026-10-27; Testlauf Abrechnung vom 2026-10-28, Notiz 8):
     keine Stelle nur, wenn nichts gelesen ist, nie die eines anderen Feldes.
     Das gilt auch fuer jede Zelle einer Position (`leert`). */
  const leert = {
    onMouseEnter: () => setAktiverRahmen(null),
    onFocus: () => setAktiverRahmen(null),
  };
  /* Eine Position zeigt nur beim Messdienst auf ihre Stelle: Kostenart und
     Betrag auf die Zeile der Gesamtkosten, die der Server ihr nennt (ADR 0447,
     #1407). Ohne diese Zeile oder ohne Rahmen dort bleibt es bei `leert`. */
  function positionsstelle(k: string) {
    const teil = /^position\.(\d+)\.(kostenart|betrag)$/.exec(k);
    const stelle = teil ? positionen[Number(teil[1]) - 1]?.fundstelle : undefined;
    return stelle ? verbunden(stelle) : leert;
  }
  function verbunden(schluessel: string) {
    if (!rahmen.some((r) => r.schluessel === schluessel)) return leert;
    const ist = aktiverRahmen === schluessel;
    return {
      onMouseEnter: () => setAktiverRahmen(schluessel),
      onMouseLeave: () => setAktiverRahmen(null),
      onFocus: () => setAktiverRahmen(schluessel),
      onBlur: () => setAktiverRahmen(null),
      /* Nur die Hervorhebung: Abstand und Rand traegt die Zelle (ADR 0306). */
      className: "uebergang-bedien " + (ist ? "bg-navy-08" : ""),
    };
  }
  useEffect(() => {
    if (!mitDatei) return;
    let lebt = true;
    api()
      .belegFundstellen(id)
      .then((a) => {
        if (!lebt) return;
        setRahmen(rechnungsrahmen(a.fundstellen));
        setFundstellen(a.fundstellen);
        setFundstellenDa(true);
      })
      .catch(() => {
        setFundstellenDa(true);
        /* Ohne Rahmen ist das Blatt weiter da; ein Fehler hier nimmt dem
           Vermieter nichts, was er zum Pruefen braucht. */
      });
    return () => {
      lebt = false;
    };
  }, [id, mitDatei, drehrunde]);
  const [objektId, setObjektId] = useState("");
  const [lieferant, setLieferant] = useState("");
  const [nummer, setNummer] = useState("");
  const [rechnungsdatum, setRechnungsdatum] = useState("");
  const [zahlungsdatum, setZahlungsdatum] = useState("");
  /* "In welchem Monat bezahlt?" (ADR 0355, #1034), als JJJJ-MM, "" ohne.
     Kein Monat wird vorbelegt. Bis zum 2026-10-14 ein Haken "Bezahlt im
     Abrechnungsjahr ..." mit dem vorbelegten Jahr (ADR 0253). */
  const [bezahltMonat, setBezahltMonat] = useState("");
  /* Ein frueher angegebenes Jahr der Zahlung (ADR 0253), das die Maske nicht
     mehr fragt, aber weitertraegt: vom Beleg, aus einem Entwurf aus dem
     Entwurf (Pruefung, Befund 8). */
  const [jahrImFormular, setJahrImFormular] = useState<number | null>(null);
  /* Was am Beleg gespeichert ist. Daran misst die Maske, ob der Zeitraum,
     den der Server zum gespeicherten Stand nennt, noch zum Formular passt
     (`zahlungszeitraum`). Das Jahr fragt sie nicht mehr; es geht nur in den
     Entwurf, damit dort nichts verloren geht. */
  /* Dazu Rechnungsdatum und Leistungszeitraum, nach denen der Server ohne
     Zahlungsangabe einordnet (Pruefung, Befund 4): `leistung` sind die
     Kostenzeilen des Belegs, sonst die Zeilen der Lesung, null unbekannt. */
  const [gespeicherteZahlung, setGespeicherteZahlung] = useState<{
    monat: string; zahlungsdatum: string; jahr: number | null; rechnungsdatum: string; leistung: { von: string; bis: string }[] | null;
  }>({ monat: "", zahlungsdatum: "", jahr: null, rechnungsdatum: "", leistung: null });
  const [brutto, setBrutto] = useState("");
  /* Das Feld „Lohnkosten der Rechnung“ (#1193); null, solange der Vermieter
     es nicht angefasst hat (`lohnlage`). */
  const [lohnRechnung, setLohnRechnung] = useState<string | null>(null);
  /* Die Lohnkosten des Messdienstes (#1172), wie gelesen oder gespeichert;
     null: keine bekannt, dann geht nichts mit. */
  const [messdienstlohn, setMessdienstlohn] = useState<LohnkostenDesMessdienstesEntwurf[] | null>(null);
  /* Der Hinweis des Servers nach dem Speichern: Lohn gleich Umsatzsteuer. */
  const [lohnHinweis, setLohnHinweis] = useState<string | null>(null);
  const [notiz, setNotiz] = useState("");
  /* Die Angaben, deren Stift der Vermieter geoeffnet hat, und die, in die er
     getippt hat (ADR 0306). Eine geoeffnete steht als Feld statt als fertige
     Zeile; eine angefasste traegt keine Marke "prüfen" mehr: der Vermieter
     hat sie selbst eingetragen. */
  const [geoeffnet, setGeoeffnet] = useState<ReadonlySet<string>>(new Set());
  const [angefasst, setAngefasst] = useState<ReadonlySet<string>>(new Set());
  const oeffne = (k: string) => setGeoeffnet((s) => new Set(s).add(k));
  /* Die Pruefkarten am Handy (ADR 0470, Lasse 2026-11-05): die unsicheren
     Angaben eine nach der anderen unter dem Blatt, jede mit „Stimmt“ oder
     „Überspringen“, danach die ganze Maske mit „Übernehmen“. `karten` sind
     die Schluessel, einmal festgehalten, sobald die Lesung und ihre
     Fundstellen da sind: sonst rutschte die Reihe weiter, sobald eine
     Angabe bestaetigt ist. Bestaetigt heisst nur hier im Browser: die Angabe
     steht danach als fertige Zeile da, gespeichert wird mit „Übernehmen“. */
  const handy = useHandy();
  const [karten, setKarten] = useState<string[] | null>(null);
  const [karte, setKarte] = useState(0);
  const [kartenRichtung, setKartenRichtung] = useState<"vor" | "zurueck">("vor");
  const [kartenFertig, setKartenFertig] = useState(false);
  const [amHandyBestaetigt, setAmHandyBestaetigt] = useState<ReadonlySet<string>>(new Set());
  const [fundstellenDa, setFundstellenDa] = useState(false);
  const blattRef = useRef<HTMLDivElement>(null);
  const karteRef = useRef<HTMLElement>(null);
  const [blattHoehe, setBlattHoehe] = useState<number | null>(null);
  /* Nach den Karten ist das Blatt eingeklappt; ein Tipp klappt es auf. */
  const [blattOffen, setBlattOffen] = useState(false);
  /* Ob seit dem Laden oder dem letzten Speichern irgendein Feld geaendert
     ist (Pruefung von objekt-zurueck, Runde 3). Getrennt von `angefasst`,
     das die Marke "prüfen" steuert und Zahlungsdatum, Notiz und den Haken
     "bezahlt" nicht kennt. Daran haengt, ob vor dem Zuruecklegen gesichert
     oder nachgefragt wird (ADR 0352). Jeder Weg, auf dem der Vermieter ein
     Feld aendert, ruft `geaendert()`; `fasse` tut es mit. */
  const [geaendertSeitLaden, setGeaendertSeitLaden] = useState(false);
  /* Zaehlt jede Aenderung, damit ein Speichern den Merker nur loescht, wenn
     seit dem Abschicken nichts dazukam (Runde 3, Befund 3). */
  const zaehler = useRef(new Aenderungszaehler());
  const geaendert = () => {
    zaehler.current.geaendert();
    setGeaendertSeitLaden(true);
  };
  const fasse = (k: string) => {
    geaendert();
    setAngefasst((s) => (s.has(k) ? s : new Set(s).add(k)));
  };
  /* Woher das Formular kommt, wenn nicht aus einer Bestaetigung: aus dem
     Entwurf (ADR 0255) oder aus der Lesung (ADR 0261). Der Satz steht ueber
     den Kostenarten, damit niemand ein vorbelegtes Feld fuer eine Angabe
     haelt, die schon jemand geprueft hat. */
  const [herkunft, setHerkunft] = useState<"entwurf" | "lesung" | null>(null);
  const [entwurfAm, setEntwurfAm] = useState<string | null>(null);
  /* Ein Entwurf, der nicht mehr zur heutigen Form passt (ADR 0255): er ist
     nicht verloren, aber auch nicht wiederherzustellen. */
  const [entwurfUnlesbar, setEntwurfUnlesbar] = useState<string | null>(null);
  /* Welche Objekte zur Anschrift der Rechnung passen, wenn sie noch keines
     hat (Issue #716, #794; Server #816, ADR 0294). Kommt nur beim Lesen des
     Entwurfs, nicht beim Speichern - deshalb einmal beim Laden gemerkt.
     Undefined: nicht gefragt; null: nichts zu erkennen. */
  const [erkennung, setErkennung] = useState<import("@/lib/vertrag").Erkennung | null | undefined>(undefined);
  /* Welches Objekt beim Oeffnen vorbelegt war, fuer `objekt_vorbelegt`. */
  const vorbelegtesObjekt = useRef<string | null>(null);
  /* Fuer welches Objekt die Vorbelegung zuletzt geholt ist (#685). */
  const vorbelegtFuer = useRef<string | null>(null);
  /* Die Bestaetigung nach "Am Objekt berichtigen" (#794; ADR 0307, Stufe 4). */
  const [berichtigtSatz, setBerichtigtSatz] = useState<string | null>(null);
  /* Die Saetze des Servers, wenn er die Angaben abweist (Issue #580). Seit
     dem 2026-10-12 rot an ihrem Feld (ADR 0334, #983), sonst an der Position,
     sonst gesammelt am Knopf. */
  const [maengel, setMaengel] = useState<Maengelorte>(KEINE_MAENGEL);
  /* Hat der Server Jahr oder Datum der Zahlung bemaengelt (#1034)? Haelt die
     Zeile "Bezahlt" auch beim Leistungsprinzip offen, bis als geprueft
     gespeichert ist. Eigener Zustand, weil `speichern()` die Maengel schon
     beim Klick leert: sonst verschwaende die Zeile waehrend des Speicherns
     und nach einem Netzabbruch ganz. */
  const [bezahltOffen, setBezahltOffen] = useState(false);
  const hatMaengel = maengel.uebrig.length > 0 || Object.keys(maengel.amFeld).length > 0;
  /* Zaehlt die Absagen mit Maengeln; jede rollt zum ersten roten Feld. */
  const [zumRoten, setZumRoten] = useState(0);
  useEffect(() => {
    if (zumRoten > 0) springe("[data-rot]");
  }, [zumRoten]);
  /* Die Rueckmeldung nach dem Speichern (Issue #580, Notiz 13). */
  const [gespeichertSatz, setGespeichertSatz] = useState<string | null>(null);
  /* Eine als geprüft gespeicherte Rechnung steht als Übersicht; der Stift
     öffnet das Formular. Eine neue oder ungeprüfte steht gleich als Formular,
     dort ist noch etwas zu tun. → ADR 0221 */
  const [bearbeiten, setBearbeiten] = useState(false);
  /* Eine nachgereichte Seite (ADR 0446, #1464): danach wird neu geladen
     (`ladeRunde`), und an der Stelle des Hinweises steht ihr Satz. */
  const [ladeRunde, setLadeRunde] = useState(0);
  const [nachgereicht, setNachgereicht] = useState<{ satz: string; hinweise: string[] } | null>(null);
  /* Was die Seite an einer uebernommenen Rechnung Neues liefert, und welche
     Angaben daraus im Formular mit „prüfen“ stehen. Eingetragen wird mit
     „Speichern“, wie an jeder uebernommenen Rechnung (ADR 0359). */
  const [rechnungsnachtrag, setRechnungsnachtrag] = useState<Rechnungsnachtrag | null>(null);
  const [nachtragNeu, setNachtragNeu] = useState<ReadonlySet<string>>(new Set());
  const [positionen, setPositionen] = useState<PositionForm[]>([neuePosition()]);
  /* Eine Kostenzeile oder Summe nur, wenn eine Position auf sie zeigt;
     sonst stuende ein Rahmen auf dem Blatt, zu dem kein Feld gehoert. */
  const gezeigteRahmen = rahmen.filter((r) => !/^(gesamtkosten|zwischensumme)\./.test(r.schluessel) || positionen.some((p) => p.fundstelle === r.schluessel));
  /* Welche Zeilen der Vermieter mit „Weitere Kostenart" angefuegt hat. Nur
     diese blenden ein; die geladenen stehen mit dem Auftritt der Seite schon
     da, und ein zweites Einblenden darin waere doppelte Bewegung. */
  const [angefuegt, setAngefuegt] = useState<ReadonlySet<string>>(new Set());
  /* Entfernte Karten, solange sie sich zurueckholen lassen (#1039, Punkt 1). */
  const [entfernte, setEntfernte] = useState<(Entfernte<PositionForm> & { bis: number })[]>([]);
  /* Die Liste vor „Zeilen zusammenfassen“, bis uebernommen wird, und was
     getrennt blieb (#1039, Punkt 7). */
  /* `nach` ist die Liste, die das Zusammenfassen gesetzt hat. „Rückgängig“
     gilt nur, solange genau sie noch steht: jede andere Aenderung (Entfernen,
     Tippen, neu Lesen, anderes Objekt) macht den Schnappschuss ungueltig, und
     nichts kommt doppelt oder veraltet zurueck (Pruefung zu #1039). */
  const [vorZusammenfassen, setVorZusammenfassen] = useState<{ vor: PositionForm[]; nach: PositionForm[] } | null>(null);
  const [getrenntSaetze, setGetrenntSaetze] = useState<string[]>([]);
  /* Nach der Wahl einer Kostenart: die anderen Positionen ohne Kostenart mit
     demselben Betrag, als Vorschlag (#1192, `gleicheZeilen` im Kern). Nie
     still uebernommen. */
  const [gleichVorschlag, setGleichVorschlag] = useState<{ stelle: string; code: string; aus: string[]; betrag_cent: number } | null>(null);
  useEffect(() => {
    if (entfernte.length === 0) return;
    const naechstes = Math.min(...entfernte.map((e) => e.bis));
    const uhr = setTimeout(() => setEntfernte((xs) => xs.filter((e) => e.bis > Date.now())), Math.max(0, naechstes - Date.now()) + 50);
    return () => clearTimeout(uhr);
  }, [entfernte]);
  const [geladen, setGeladen] = useState(neu);
  /* Der Vorrat gilt fuer das erste Laden (#1605); `ladeRunde` laedt frisch. */
  const vorratBeimOeffnen = useRef(vorrat);
  const meldeGeladen = useRef(onGeladen);
  useEffect(() => {
    if (geladen) meldeGeladen.current?.();
  }, [geladen]);
  /* Bei einer NEUEN Rechnung steht die Wahl vor dem Formular: hochladen oder
     selbst eintippen. Wer eine bestehende Rechnung oeffnet, hat die Wahl
     laengst getroffen und sieht sofort das Formular. Muster wie im Schritt
     "Upload" der Einrichtung. Entscheidung des Projektinhabers vom
     2026-09-07. */
  const [zeigeWahl, setZeigeWahl] = useState(neu);
  const [laeuft, setLaeuft] = useState(false);
  /* Ob die Maske noch steht. Nach „Übernehmen“ darf der Vermieter gehen
     (#1195, ADR 0404); was danach ankommt, meldet sich dann oben rechts. */
  const steht = useRef(true);
  useEffect(() => {
    steht.current = true;
    return () => { steht.current = false; };
  }, []);
  /* Was beim letzten Speichern offen blieb und beim Oeffnen wiederhergestellt
     ist (components/hintergrund-speichern.ts). */
  const [liegtNoch, setLiegtNoch] = useState<OffenesSpeichern | null>(null);
  /* Getrennt seit dem 2026-10-14 (ADR 0359): was beim Laden scheitert,
     steht oben, weil es kein Formular gibt; was beim Speichern scheitert,
     am Knopf, wo gespeichert wurde. Vorher stand beides oben ueber dem
     Blatt, wo niemand hinsah. */
  const [ladefehler, setLadefehler] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  /* Saetze zu freigegebenen Abrechnungen nach dem Speichern an einer
     uebernommenen Rechnung (ADR 0359, Punkt 3; ADR 0287). Ein Hinweis, keine
     Sperre: gespeichert ist schon. */
  const [fassungshinweis, setFassungshinweis] = useState<string[]>([]);
  /* Der Satz nach einem Neuladen (`nachNeuladen`), solange nicht wieder
     gespeichert wird. Jedes Speichern nimmt ihn weg: sonst stuende nach
     einem Erfolg „nicht gespeichert“ neben „Gespeichert“ (Pruefung,
     Befund 3). Die Maske wird beim Neuladen neu aufgebaut und uebernimmt
     den Satz dabei. */
  const [neuladenSatz, setNeuladenSatz] = useState<string | null>(nachNeuladen);
  /* Belege desselben Hauses, die wie dieselbe Rechnung aussehen (ADR 0130).
     Ein Hinweis, keine Sperre: die Rechnung IST gespeichert, wenn hier etwas
     steht. Deshalb wird er nach dem Speichern gezeigt und nicht davor, und
     er laesst sich nicht wegklicken - man geht ueber den Knopf weiter.
     Issue #191. */
  const [verdacht, setVerdacht] = useState<Doppelverdacht[]>([]);
  /* Die Luecke zwischen den Zeilen und dem Rechnungsbetrag nach dem
     Bestaetigen (Issue #789): ein Hinweis, keine Sperre. */
  const [luecke, setLuecke] = useState<import("@/app/anbindung").Zeilenluecke | null>(null);
  /* Die Zwischensummen vom Blatt (aus der Vorbelegung) und der zweite
     Pruefwert nach dem Speichern (ADR 0319, #789). Nur Werte vom Server. */
  /* Das Blatt ist eine Aufstellung mehrerer Rechnungen (ADR 0363, #1038). */
  const [aufstellung, setAufstellung] = useState(beleg?.aufstellung === true); // #1403: auch beim Wiederoeffnen, ohne Vorbelegung
  /* Die eine Einheit des Hauses, vom Server gezaehlt (ADR 0496, #1646).
     Steht eine da, fragt die Maske je Position nur „Auf den Mieter
     umlegen?“ statt nach einem Verteilerschluessel. `einzigeFuer`: das
     Objekt, zu dem die Antwort gehoert, damit ein Wechsel neu fragt. */
  const [einzigeEinheitStand, setEinzigeEinheit] = useState<string | null>(null);
  /* Ohne Objekt keine (abgeleitet statt im Effekt gesetzt, react-hooks). */
  const einzigeEinheit = objektId ? einzigeEinheitStand : null;
  /* Kostenarten, deren Rueckfrage an diesem Beleg entfaellt (ADR 0495,
     Punkt 3; heute hoechstens `heizung_wartung`, selbst gewaehlt). Der Server
     misst am Beleg, nicht an der Zeile (#1645). */
  const [rueckfrageErlassen, setRueckfrageErlassen] = useState<readonly string[]>([]);
  const einzigeFuer = useRef<string | null | undefined>(undefined);
  const [zwischensummen, setZwischensummen] = useState<NonNullable<import("@/app/anbindung").Belegvorbelegung["zwischensummen"]>>([]);
  const [zwischenpruefung, setZwischenpruefung] = useState<import("@/app/anbindung").Summenpruefung | null>(null);
  /* Eingeklappte Zeilen, die der Vermieter geoeffnet hat. */
  const [aufgeklappt, setAufgeklappt] = useState<ReadonlySet<string>>(new Set());
  /* Klar gelesene Positionen als Zeile (#1168, Variante B): welche der
     Vermieter mit dem Stift geoeffnet hat, und welche Gruppe gleicher
     Positionen aufgeklappt ist. */
  const [offenePositionen, setOffenePositionen] = useState<ReadonlySet<string>>(new Set());
  /* Positionen, an denen der Vermieter „Zeitraum angeben“ gewaehlt hat
     (#1607): dann zwei Felder, auch wenn „bis“ noch gleich „von“ ist. */
  const [zeitraumAuf, setZeitraumAuf] = useState<ReadonlySet<string>>(new Set());
  /* Aufgeklappte Einzelzeilen je Position, und der Block „Nicht
     übernommen“ (#1600). Zu Beginn zu. */
  const [einzelzeilenAuf, setEinzelzeilenAuf] = useState<ReadonlySet<string>>(new Set());
  const [weggefallenAuf, setWeggefallenAuf] = useState(false);
  /* Aus der Vorbelegung (ADR 0475): gelesene Zeilen, die keine Position
     geworden sind, und der Zahlvermerk. Nur zum Zeigen. */
  const [weggefallen, setWeggefallen] = useState<Einzelzeile[]>([]);
  const [gezahlt, setGezahlt] = useState<NonNullable<import("@/app/anbindung").Belegvorbelegung["gezahlt"]> | null>(null);
  /* Was der Server ueber die Fundstelle hinaus misst (ADR 0492, Punkt 11,
     #1641): klar aus einer zweiten Quelle, oder nicht klar trotz Fundstelle.
     Schluessel wie `unklar`, mit der Nummer der Position in der Vorbelegung. */
  const [zweiteQuelle, setZweiteQuelle] = useState<ReadonlySet<string>>(new Set());
  const [nichtKlar, setNichtKlar] = useState<ReadonlySet<string>>(new Set());
  /* Am Bildrand abgeschnittene Seiten (ADR 0492, Punkt 9; #1648). */
  const [abgeschnitten, setAbgeschnitten] = useState<readonly number[]>([]);
  /* Auf dem Papier abgeschnittene Seiten (ADR 0520, #1747): nur ein
     Hinweis, getrennt von `abgeschnitten`, das die Betraege auf „prüfen“
     setzt. */
  const [papierkante, setPapierkante] = useState<readonly number[]>([]);
  const [offeneGruppen, setOffeneGruppen] = useState<ReadonlySet<string>>(new Set());
  /* Die bestaetigte Umlagepraxis des gewaehlten Objekts (ADR 0097, 0146,
     0176): je Kostenart der Schluessel, der fuer dieses Objekt gilt, samt
     Herkunft, Bestaetigungsdatum, Begruendung und dem Beleg dahinter. Sie
     belegt das Schluesselfeld vor - aber nur sie, nie der Katalog (ADR 0021).
     Null, solange kein Objekt gewaehlt ist oder der Stand nicht zu holen war;
     dann wird nicht vorbelegt. */
  const [geladenePraxis, setGeladenePraxis] = useState<Praxisstand | null>(null);
  /* Gilt nur fuer das Objekt, fuer das sie geholt wurde: wechselt der
     Vermieter das Objekt, ist die alte Praxis bis zur Antwort keine. */
  const praxis = geladenePraxis && geladenePraxis.objekt_id === objektId ? geladenePraxis : null;

  /* **Die Vorbelegung zum gewaehlten Objekt** (ADR 0324, #685). Steht am Beleg
     kein Objekt, kennt die erste Vorbelegung die Wohnungen nicht, und eine
     Messdienstabrechnung bleibt ohne Betraege je Einheit. Sobald ein Objekt
     gewaehlt oder vorgewaehlt ist, holt die Seite sie fuer dieses Objekt neu
     und uebernimmt die Positionen, solange nichts von Hand eingetragen ist.
     Einmal je Objekt. */
  useEffect(() => {
    if (neu || !beleg || beleg.objekt_id || beleg.vom_nutzer_geprueft) return;
    /* Die Wahl des Objekts selbst zaehlt nicht als Eingriff: genau sie soll
       die Betraege fuer dieses Objekt holen. Jede andere Aenderung haelt. */
    if (!objektId || herkunft !== "lesung" || [...angefasst].some((k) => k !== "objekt")) return;
    if (vorbelegtFuer.current === objektId) return;
    vorbelegtFuer.current = objektId;
    let aktiv = true;
    api().belegEntwurfLesen(beleg.id, objektId)
      .then((stand) => {
        if (!aktiv) return;
        setRueckfrageErlassen(stand.rueckfrage_erlassen ?? []);
        if (stand.einzige_einheit !== undefined) {
          setEinzigeEinheit(stand.einzige_einheit);
          einzigeFuer.current = objektId;
        }
        if (!stand.vorbelegung) return;
        const v = stand.vorbelegung;
        if (v.entwurf.positionen.length > 0) {
          setPositionen(v.entwurf.positionen.map((pos, i) => positionAusEntwurf(pos, v.zeilen[i], v.zeilen[i]?.stelle ?? i + 1)).map(mitNummer));
          setWeggefallen(v.weggefallen ?? []);
          setGezahlt(v.gezahlt ?? null);
          setZweiteQuelle(new Set(v.zweite_quelle ?? []));
          setNichtKlar(new Set(v.nicht_klar ?? []));
          setAbgeschnitten(v.abgeschnitten?.seiten ?? []);
          setPapierkante(v.papierkante?.seiten ?? []);
        }
        setZwischensummen(v.zwischensummen ?? []);
        setAufstellung(v.aufstellung === true);
        /* Mit dem Objekt kennt der Server die Wohnungen (#1172). */
        if (v.entwurf.lohnkosten_messdienst !== undefined) setMessdienstlohn(v.entwurf.lohnkosten_messdienst);
      })
      .catch(() => { /* Dann bleibt die erste Vorbelegung stehen. */ });
    return () => { aktiv = false; };
  }, [neu, beleg, objektId, herkunft, angefasst]);

  /* **Die Monate fuer das gewaehlte Objekt** (#1191, B13-A). Steht am Beleg
     noch keines, kennt die Liste der Belege kein Abrechnungsjahr, und der
     Satz darunter fehlte. Der Entwurf rechnet die Frage fuer das Objekt im
     Formular (`zahlungsfrage` an `belegEntwurfLesen`). */
  const [frageFuerWahl, setFrageFuerWahl] = useState<Beleg["zahlungsfrage"] | null>(null);
  /* Einmal je Beleg und Objekt, nicht bei jedem neu geladenen Beleg
     (Pruefung zu #1191). */
  const belegId = beleg?.id ?? null;
  const frageOhneObjekt = beleg ? !beleg.objekt_id && !beleg.vom_nutzer_geprueft : false;
  useEffect(() => {
    if (neu || belegId === null || !frageOhneObjekt || !objektId) return;
    let aktiv = true;
    api().belegEntwurfLesen(belegId, objektId)
      .then((stand) => { if (aktiv) setFrageFuerWahl(stand.zahlungsfrage ?? null); })
      .catch(() => { /* Dann bleibt die Frage der Liste. */ });
    return () => { aktiv = false; };
  }, [neu, belegId, frageOhneObjekt, objektId]);

  /* Die eine Einheit fuer ein anderes Objekt als das des ersten Stands, und
     an einer bestaetigten Rechnung, die keinen Stand laedt (#1646). Einmal
     je Objekt; ohne Objekt keine. */
  useEffect(() => {
    if (neu || !geladen || belegId === null) return;
    if (!objektId) { einzigeFuer.current = null; return; }
    if (einzigeFuer.current === objektId) return;
    einzigeFuer.current = objektId;
    let aktiv = true;
    api().belegEntwurfLesen(belegId, objektId)
      .then((stand) => { if (aktiv) { setEinzigeEinheit(stand.einzige_einheit ?? null); setRueckfrageErlassen(stand.rueckfrage_erlassen ?? []); } })
      .catch(() => { /* Dann bleibt die Liste der Schluessel. */ });
    return () => { aktiv = false; };
  }, [neu, geladen, belegId, objektId]);

  /* Das Stichjahr der Praxis ist das Jahr der Leistung, nicht das heutige:
     eine Rechnung fuer 2025, im Januar 2026 erfasst, gehoert zur Praxis von
     2025. Genommen wird die erste Position mit Datum; ohne Datum das laufende
     Jahr, wie der Server es ohne Angabe nimmt. */
  const stichjahrText = positionen.map((p) => p.von).find((v) => v !== "")?.slice(0, 4) ?? "";
  /* Nur eine vollstaendige, plausible Jahreszahl fragt nach (B1 in #581):
     beim Tippen ins Datumsfeld steht kurz "0002" darin, und jede Ziffer war
     eine Anfrage, die seit ADR 0254 teurer ist. */
  const stichjahrRoh = /^\d{4}$/.test(stichjahrText) ? Number(stichjahrText) : undefined;
  const stichjahr = stichjahrRoh !== undefined && stichjahrRoh >= 1990 && stichjahrRoh <= new Date().getFullYear() + 1 ? stichjahrRoh : undefined;

  /* Erst, wenn die Angaben stehen (#1605, B-O2): vorher kannte die Maske das
     Jahr der Leistung noch nicht, fragte ohne Jahr und gleich danach mit. */
  useEffect(() => {
    if (!objektId || !geladen) return;
    let aktiv = true;
    api()
      .umlagepraxisStand(objektId, stichjahr, neu ? undefined : id)
      .then((p) => {
        if (!aktiv) return;
        setGeladenePraxis(p);
        /* Vorbelegen, was leer ist und eine Herkunft hat. Ein gesetzter
           Schluessel bleibt: er ist eine Entscheidung des Vermieters, und
           keine Vorlage ersetzt sie (ADR 0146, ADR 0254). */
        setPositionen((ps) => ps.map((pos) => {
          if (pos.kostenart_code === "") return pos;
          /* Eine Direktzuordnung ohne Einheit und ohne Anteile bekommt die
             Anteile des Objekts (ADR 0357). Bis zum 2026-10-14 stand sie
             ohne Einheit da, und das Speichern ergab „die Einheit fehlt“
             (Lasse in #864). */
          /* Vorbelegte Anteile eines anderen Objekts weichen denen dieses
             Objekts (Pruefung, Runde 7); von Hand eingetragene bleiben. */
          if (pos.umlageschluessel !== "") return { ...pos, ...mitAnteilsvorlage(p, pos, ohneVorbelegteAnteile(pos)) };
          const v = vorbelegungFuer(p, pos.kostenart_code);
          return v ? { ...pos, ...mitAnteilsvorlage(p, pos, { umlageschluessel: v.schluessel, einheit_id: v.einheit_id || pos.einheit_id }) } : pos;
        }));
      })
      .catch(() => {
        /* Ohne Stand wird nicht vorbelegt. Ein Fehler nimmt aber die schon
           geladene Praxis nicht weg (B1 in #581): sonst verschwaende der Satz
           am Feld, waehrend der Wert darin stehen bliebe. */
      });
    return () => {
      aktiv = false;
    };
  }, [objektId, stichjahr, id, neu, geladen]);

  useEffect(() => {
    let aktiv = true;
    const v = ladeRunde === 0 && vorratBeimOeffnen.current?.beleg.id === id ? vorratBeimOeffnen.current : undefined;
    Promise.all([
      v ? v.objekte : api().objekteLaden(),
      neu ? Promise.resolve(null) : v ? v.beleg : api().belegeAuflisten().then((bs) => bs.find((b) => b.id === id) ?? null),
    ])
      .then(async ([os, b]) => {
        if (!aktiv) return;
        setObjekte(os);
        if (!neu && !b) {
          setLadefehler(satzZu("gibt_es_nicht_mehr", { gegenstand: "dokument" }));
          return;
        }
        if (b) {
          setBeleg(b);
          felderAus(b);
          /* Vorrang (ADR 0261): bestaetigte Positionen, dann der Entwurf,
             dann die Vorbelegung aus der Lesung. Eine bestaetigte Rechnung
             hat keinen Entwurf - er verschwindet beim Bestaetigen. */
          if (!b.vom_nutzer_geprueft) {
            try {
              const stand = await (v ? v.stand() : api().belegEntwurfLesen(b.id));
              if (!aktiv) return;
              setRueckfrageErlassen(stand.rueckfrage_erlassen ?? []);
              if (stand.einzige_einheit !== undefined) {
                setEinzigeEinheit(stand.einzige_einheit);
                einzigeFuer.current = stand.entwurf?.objekt_id ?? b.objekt_id ?? stand.objekt_erkennung?.kandidat ?? null;
              }
              setEntwurfUnlesbar(stand.unlesbar && stand.geaendert_am ? stand.geaendert_am : null);
              if (!b.objekt_id && stand.objekt_erkennung !== undefined) {
                setErkennung(stand.objekt_erkennung);
                /* Ein sicherer Treffer ist vorbelegt (ADR 0294, Punkt 2). */
                if (stand.objekt_erkennung?.antwort === "sicher" && stand.objekt_erkennung.kandidat) {
                  setObjektId(stand.objekt_erkennung.kandidat);
                  vorbelegtesObjekt.current = stand.objekt_erkennung.kandidat;
                }
              }
              if (stand.entwurf) {
                formAusEntwurf(stand.entwurf, undefined, true, stand.nicht_umlegen, stand.vertragslage);
                setHerkunft("entwurf");
                setEntwurfAm(stand.geaendert_am);
              } else if (stand.vorbelegung) {
                formAusEntwurf(stand.vorbelegung.entwurf, stand.vorbelegung.zeilen, false);
                /* Ohne Kostenzeilen rechnet der Server mit dem Zeitraum der
                   Lesung, und den traegt die Vorbelegung. */
                if (b.positionen.length === 0) {
                  const zeilen = stand.vorbelegung.entwurf.positionen.map((p) => ({ von: p.leistungszeitraum_von ?? "", bis: p.leistungszeitraum_bis ?? "" }));
                  setGespeicherteZahlung((g) => ({ ...g, leistung: zeilen }));
                }
                setZwischensummen(stand.vorbelegung.zwischensummen ?? []);
                setAufstellung(stand.vorbelegung.aufstellung === true);
                /* Weggefallene Zeilen und der Zahlvermerk (ADR 0475). */
                setWeggefallen(stand.vorbelegung.weggefallen ?? []);
                setGezahlt(stand.vorbelegung.gezahlt ?? null);
                setZweiteQuelle(new Set(stand.vorbelegung.zweite_quelle ?? []));
                setNichtKlar(new Set(stand.vorbelegung.nicht_klar ?? []));
                setAbgeschnitten(stand.vorbelegung.abgeschnitten?.seiten ?? []);
                setPapierkante(stand.vorbelegung.papierkante?.seiten ?? []);
                setHerkunft("lesung");
              }
            } catch {
              /* Ohne Entwurf steht da, was am Beleg steht. Das Formular ist
                 trotzdem vollstaendig bedienbar. */
            }
          }
        } else {
          /* Von der Seite eines Objekts (`?objekt=`, #1774): auch „selbst
             eingeben“ legt die Rechnung an diesem Objekt an, nicht nur das
             Hochladen. Sonst wie bisher das einzige Objekt. */
          const ausAdresse = new URLSearchParams(window.location.search).get("objekt");
          if (ausAdresse && os.some((o) => o.id === ausAdresse)) setObjektId(ausAdresse);
          else if (os.length === 1) setObjektId(os[0].id);
        }
        /* Blieb beim letzten Speichern etwas offen (#1195, ADR 0404), stehen
           die Angaben von damals wieder da, bei einer Ablehnung mit ihren
           Maengeln. Eine uebernommene Rechnung oeffnet dafuer zum Bearbeiten. */
        const liegt = offenesSpeichern(neu ? "neu" : id);
        if (liegt) {
          const ps = formAusEntwurf(liegt.entwurf, undefined, true) ?? [];
          if (b?.vom_nutzer_geprueft) setBearbeiten(true);
          if (neu && liegt.kennung) setNeueKennung(liegt.kennung);
          setHerkunft(null);
          setLiegtNoch(liegt);
          /* Der Weg „Zur Rechnung“ ist gegangen: die Mitteilung dazu hat
             ihren Zweck erfuellt. */
          mitteilungWeg();
          if (liegt.art === "abgelehnt") {
            const brutto0 = liegt.entwurf.bruttobetrag_cent === 0;
            const gesendet0 = brutto0 ? [] : ps.filter(gehtMit).map((p) => p.schluessel);
            const einzeln0 = ps.length === 1 && ps[0].umlageschluessel !== "externe_abrechnung"
              && (ps[0].betrag.trim() === "" || centAus(ps[0].betrag) === liegt.entwurf.bruttobetrag_cent);
            const orte = liegt.maengel && liegt.maengel.length > 0
              ? ordneMaengel(liegt.maengel, (t) => rechnungsstelle(t, gesendet0, einzeln0))
              : anPosition(liegt.saetze ?? [], (nr) => gesendet0[nr - 1] ?? null);
            setMaengel(orte);
            setFehler(liegt.satz);
          }
        }
        setGeladen(true);
      })
      .catch((e: unknown) => {
        if (aktiv) setLadefehler(e instanceof ApiFehler ? e.message : "Der Beleg konnte nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [id, neu, ladeRunde]);

  /* Der Rechnungsnachtrag, nur an einer uebernommenen Rechnung. */
  useEffect(() => {
    if (!beleg?.vom_nutzer_geprueft) return;
    let lebt = true;
    api().belegRechnungsnachtrag(beleg.id)
      .then((n) => {
        if (!lebt) return;
        setRechnungsnachtrag(n.offen ? n : null);
        /* Nach dem Speichern ist nichts mehr neu. */
        if (!n.offen) setNachtragNeu(new Set());
      })
      .catch(() => { if (lebt) setRechnungsnachtrag(null); });
    return () => { lebt = false; };
    /* Neu nach jedem Speichern: `beleg` ist dann ein neues Objekt. */
  }, [beleg, ladeRunde]);

  /* Die neuen Werte ins Formular, mit „prüfen“, und das Formular auf. Eine
     neue Zeile der Seite kommt als Kostenart ohne Art dazu: die waehlt der
     Vermieter. Der Nettobetrag hat in der Maske kein Feld. */
  function nachtragAnsehen(n: Rechnungsnachtrag) {
    const neu = new Set<string>();
    for (const f of n.felder) {
      if (f.feld === "lieferant") { setLieferant(String(f.auf_der_seite)); neu.add("lieferant"); }
      if (f.feld === "rechnungsnummer") { setNummer(String(f.auf_der_seite)); neu.add("rechnungsnummer"); }
      if (f.feld === "rechnungsdatum") { setRechnungsdatum(String(f.auf_der_seite)); neu.add("rechnungsdatum"); }
      if (f.feld === "bruttobetrag_cent") { setBrutto(betrag(Number(f.auf_der_seite))); neu.add("bruttobetrag"); }
    }
    if (n.positionen.length > 0) {
      setPositionen((alt) => [
        ...alt,
        ...n.positionen.map((z) => ({ ...neuePosition(), betrag: betrag(z.betrag_cent), von: z.von ?? "", bis: z.bis ?? "" })),
      ]);
    }
    setNachtragNeu(neu);
    setBearbeiten(true);
  }

  async function nachtragLiegenLassen(n: Rechnungsnachtrag) {
    setRechnungsnachtrag(null);
    try {
      await api().belegRechnungsnachtragErledigen(n.kopf_id);
    } catch {
      /* Dann steht er beim naechsten Laden wieder da. */
    }
  }

  const wennNachgereicht = (satz: string, hinweise: string[]) => {
    setNachgereicht({ satz, hinweise });
    setNachtragNeu(new Set());
    setBearbeiten(false);
    setLadeRunde((x) => x + 1);
    neuLaden();
  };

  const objekt = objekte.find((o) => o.id === objektId) ?? null;
  const einheiten = objekt?.einheiten ?? [];
  /* Die Einheiten mit Anteilsfeld; nur ihre Anteile gehen mit (Pruefung,
     Runde 3, Befund 1). */
  const mitAnteil = anteilsEinheiten(einheiten);
  const abfluss = objekt?.abrechnungsprinzip === "abfluss";
  /* Beim Leistungsprinzip entfaellt "Bezahlt im Abrechnungsjahr" (#1034,
     Notiz 17): Abrechnung und Finanzen lesen die Zahlung dann nicht. Bei
     noch offenem Prinzip (ADR 0353) und ohne Objekt bleibt sie, weil die
     Finanzen dann nach der Zahlung zuordnen. Eine gespeicherte Angabe geht
     beim Speichern unveraendert mit. */
  const leistung = objekt?.abrechnungsprinzip === "leistung";

  function aenderePosition(schluessel: string, teil: Partial<PositionForm>) {
    geaendert();
    setPositionen((ps) => ps.map((p) => (p.schluessel === schluessel ? { ...p, ...teil } : p)));
  }

  /* `mitAntwort` (components/mit-antwort.ts): "nicht umlagefaehig"
     beantwortet die Rueckfrage mit (#790). */

  const bruttoCent = centAus(brutto);
  /* Eine Kostenart ohne Unterkasten (#584, Lasses Entscheidung 6): solange
     es genau eine Position gibt und ihr Betrag leer ist oder dem
     Gesamtbetrag gleicht, ist ihr Betrag der Gesamtbetrag, und es gibt kein
     eigenes Feld dafuer. Das ist eine Uebernahme, kein Rechnen. Erst
     "Weitere Kostenart" teilt auf. Eine geladene Position mit anderem
     Betrag bleibt im Kasten, sonst wuerde er still ueberschrieben. Bei der
     externen Abrechnung entsteht der Betrag aus den Betraegen je Einheit. */
  const einzeln =
    positionen.length === 1 &&
    positionen[0].umlageschluessel !== "externe_abrechnung" &&
    (positionen[0].betrag.trim() === "" || centAus(positionen[0].betrag) === bruttoCent);

  /* Die Lohnkosten der Rechnung (#1193): welche Form gilt, und was der Kern
     daraus je Position macht. Bei 0,00 € gibt es keine Positionen. */
  /* Wie in `alsEingabe` nur Zeilen mit Kostenart: eine leere neue Zeile
     macht aus einer Kostenart sonst „verschiedene“, und das Feld im Kopf
     verschwaende samt Eingabe (Pruefung, Befund 1). */
  const lage = bruttoCent === 0 ? { art: "keine" as const } : lohnlage(positionen.filter((p) => p.kostenart_code !== "").map((p) => ({
    schluessel: p.schluessel,
    kostenart_code: p.kostenart_code,
    betrag_cent: einzeln ? bruttoCent : centAusMitVorzeichen(p.betrag),
    lohnkosten: p.lohnkosten ?? "",
  })), lohnRechnung);
  /* Die Lohnkosten einer Position, wie sie geschickt werden: bei einer
     Kostenart, was der Kern aus dem Feld der Rechnung verteilt. */
  const lohnFuer = (p: PositionForm) =>
    lage.art === "rechnung" && lage.jePosition ? lage.jePosition[p.schluessel] ?? null : lohnkostenCent(p);
  const lohnangaben = {
    ...(lage.art === "rechnung" && lage.gesendet !== undefined ? { lohnkosten_rechnung_cent: lage.gesendet } : {}),
    /* Bei 0,00 € steht der Abschnitt nicht da; dann geht nichts mit, was
       der Vermieter nicht sieht (Pruefung, Befund 3). */
    ...(messdienstlohn && bruttoCent !== 0 ? { lohnkosten_messdienst: messdienstlohn } : {}),
  };

  function alsEingabe(alsGeprueft = true): Belegeingabe {
    const jahrGesendet = jahrFuerEingabe({
      bruttoCent, zahlungsdatum, gespeichertesDatum: gespeicherteZahlung.zahlungsdatum,
      geprueft: beleg?.vom_nutzer_geprueft === true, objektGleich: (objektId || null) === (beleg?.objekt_id ?? null),
      monat: bezahltMonat, jahr: jahrImFormular, gespeichertesJahr: gespeicherteZahlung.jahr,
    });
    return {
      objekt_id: objektId || null,
      /* Fuer die Messung (ADR 0265, #872): stand das Objekt beim Oeffnen
         schon im Feld und blieb so, oder hat der Vermieter es gewaehlt? Nur
         beim Bestaetigen einer Rechnung, die noch kein Objekt hatte. */
      ...(alsGeprueft && beleg && !beleg.objekt_id && objektId
        ? { objekt_vorbelegt: objektId === vorbelegtesObjekt.current }
        : {}),
      lieferant: lieferant.trim(),
      rechnungsnummer: nummer.trim() || null,
      rechnungsdatum: rechnungsdatum || null,
      zahlungsdatum: bruttoCent === 0 ? null : zahlungsdatum || null,
      /* Nur der Monat, nie das Jahr (ADR 0355, #1081): ein mitgeschicktes
         Jahr, das nicht zum Monat passt, leert beim Server den Monat. Ohne
         das Feld bleibt ein frueher gespeichertes Jahr stehen; ein neuer
         Monat ersetzt es. Mit einem Zahlungsdatum geht das Jahr als null
         mit, damit ein altes Jahr keinen Mangel ergibt (Pruefung, Befund 7;
         `jahrFuerEingabe`). */
      bezahlt_im_monat: bezahltMonatFuerEingabe(),
      ...(jahrGesendet !== undefined ? { bezahlt_im_jahr: jahrGesendet } : {}),
      bruttobetrag_cent: bruttoCent,
      notiz: notiz.trim() || null,
      vom_nutzer_geprueft: alsGeprueft,
      /* Eine Unterlage ueber 0,00 € bestaetigt ohne Positionen (ADR 0260). */
      positionen: bruttoCent === 0 ? [] : positionen
        .filter(gehtMit)
        .map((p) => ({
          kostenart_code: p.kostenart_code,
          /* Mit Minus fuer eine Rabattzeile (#1092): bis zum 2026-10-19 ging
             sie hier als 0 hinaus. */
          betrag_cent: (einzeln ? bruttoCent : centAusMitVorzeichen(p.betrag)) ?? 0,
          leistungszeitraum_von: p.von,
          leistungszeitraum_bis: p.bis || p.von,
          umlageschluessel: p.umlageschluessel === "" ? null : p.umlageschluessel,
          einheit_id: p.umlageschluessel === "direktzuordnung" && !p.anteile ? p.einheit_id || null : null,
          /* Mehrere Einheiten mit Anteilen (ADR 0357): die ausgefuellten, als
             ganze Zahl. Was keine ist, haelt `speichern` vorher an. */
          ...(p.umlageschluessel === "direktzuordnung" && p.anteile ? { anteile_je_einheit: anteileFuerEingabe(p.anteile, mitAnteil).anteile } : {}),
          /* Was gezaehlt wird, nur neben Anteilen; herausgenommene Einheiten
             nur bei einem Schluessel nach einer Groesse (ADR 0510). */
          ...(nachAnzahl(p) && (p.anzahlBezeichnung ?? "").trim() !== ""
            ? { anteile_bezeichnung: p.anzahlBezeichnung!.trim() } : {}),
          ...(MIT_AUSNAHME.has(p.umlageschluessel) && (p.ohne ?? []).length > 0 ? { ohne_einheiten: [...p.ohne!] } : {}),
          klaerung_antwort: p.klaerung_antwort,
          betraege_je_einheit:
            p.umlageschluessel === "externe_abrechnung"
              /* Erst leere Felder weglassen, dann umwandeln: eine
                 eingetragene 0,00 ist eine Angabe und geht mit. Bis zum
                 2026-09-28 fiel sie nach dem Umwandeln mit den leeren Feldern
                 heraus, und eine Messdienstabrechnung ueber 0 EUR liess sich
                 nicht speichern (Issue #434). */
              ? Object.fromEntries(Object.entries(p.betraege_je_einheit).filter(([k, v]) => v.trim() !== "" && !p.je_mieter?.[k]).map(([k, v]) => [k, centAus(v) ?? 0]))
              : {},
          betraege_je_zeitraum: p.umlageschluessel === "externe_abrechnung" ? zeitraumbetraege(p) : [],
          /* Die Zeilenbezeichnungen fuer die Nummer des Messdienstes (#927). */
          ...(p.umlageschluessel === "externe_abrechnung" && bezeichnungenGesendet(p) ? { bezeichnungen: bezeichnungenGesendet(p) } : {}),
          /* Durchgereicht, wie gelesen (ADR 0358). */
          ...(p.betrag_gelesen_cent != null ? { betrag_gelesen_cent: p.betrag_gelesen_cent } : {}),
          /* Die Lohnkosten (ADR 0379); leer geht als null. */
          lohnkosten_cent: lohnFuer(p),
        })),
      ...lohnangaben,
    };
  }

  /* Was noch offen ist - dieselben Regeln wie die Liste und der Lauf. */
  const vorschau: Beleg = {
    id: beleg?.id ?? "neu",
    erstellt_am: beleg?.erstellt_am ?? "",
    name: beleg?.name ?? "Rechnung",
    original_dateiname: beleg?.original_dateiname ?? null,
    groesse_bytes: beleg?.groesse_bytes ?? null,
    medientyp: beleg?.medientyp ?? null,
    status: beleg?.status ?? "abgelegt",
    ocr_konfidenz: beleg?.ocr_konfidenz ?? null,
    erklaerte_art: beleg?.erklaerte_art ?? null,
    /* Eine Rechnung, die hier erfasst wird, ist ein Kostenbeleg - die Seite
       gibt es fuer nichts anderes. */
    kostenbeleg: beleg?.kostenbeleg ?? true,
    dokumentart: beleg?.dokumentart ?? null,
    lesefehler: beleg?.lesefehler ?? null,
    paket: beleg?.paket ?? null,
    ...ohneLohnangaben(alsEingabe()),
    positionen: alsEingabe().positionen.map((p, i) => ({ ...p, id: String(i), beleg_id: beleg?.id ?? "neu" })),
  };
  const offen = belegOffen(vorschau, { aufstellung });

  /* Die Felder aus einer gespeicherten Rechnung. Beim Laden, und wieder bei
     „Abbrechen" in der Übersicht (ADR 0221): dann steht im Formular wieder,
     was gespeichert ist, und nicht, was zuletzt getippt wurde. */
  function felderAus(b: Beleg) {
      /* Ohne Objekt nichts vorwaehlen, auch nicht bei nur einem Objekt im
         Konto (Issue #794, #872): eine Rechnung eines fremden Hauses stand
         sonst mit dem eigenen Haus im Feld. Vorbelegt wird nur ein sicherer
         Treffer, beim Lesen des Entwurfs. */
      setObjektId(b.objekt_id ?? "");
      setLieferant(b.lieferant);
      setNummer(b.rechnungsnummer ?? "");
      setRechnungsdatum(b.rechnungsdatum ?? "");
      setZahlungsdatum(b.zahlungsdatum ?? "");
      setBezahltMonat(b.bezahlt_im_monat ?? "");
      setJahrImFormular(b.bezahlt_im_jahr ?? null);
      setGespeicherteZahlung({
        monat: b.bezahlt_im_monat ?? "", zahlungsdatum: b.zahlungsdatum ?? "", jahr: b.bezahlt_im_jahr ?? null,
        rechnungsdatum: b.rechnungsdatum ?? "",
        leistung: b.positionen.length > 0 ? b.positionen.map((p) => ({ von: p.leistungszeitraum_von, bis: p.leistungszeitraum_bis })) : null,
      });
      setBrutto(b.bruttobetrag_cent == null ? "" : betrag(b.bruttobetrag_cent));
      setLohnRechnung(null);
      setMessdienstlohn(b.lohnkosten_messdienst ? messdienstlohnAusBeleg(b.lohnkosten_messdienst) : null);
      setLohnHinweis(null);
      setNotiz(b.notiz ?? "");
      setPositionen(
        b.positionen.length === 0
          ? [neuePosition()]
          : b.positionen.map((p) => ({
              schluessel: p.id,
              kostenart_code: p.kostenart_code,
              betrag: betrag(p.betrag_cent),
              von: p.leistungszeitraum_von,
              bis: p.leistungszeitraum_bis,
              umlageschluessel: p.umlageschluessel ?? "",
              einheit_id: p.einheit_id ?? "",
              /* Gespeicherte Anteile einer Direktzuordnung an mehrere Einheiten (ADR 0357). */
              ...(p.umlageschluessel === "direktzuordnung" && anteileAlsText(p.anteile_je_einheit) ? { anteile: anteileAlsText(p.anteile_je_einheit) } : {}),
              /* Herausgenommene Einheiten und was gezaehlt wird (ADR 0510). */
              ...((p.ohne_einheiten ?? []).length > 0 ? { ohne: [...p.ohne_einheiten!] } : {}),
              ...(p.anteile_bezeichnung ? { anzahlBezeichnung: p.anteile_bezeichnung, nachAnzahl: true } : {}),
              klaerung_antwort: p.klaerung_antwort,
              betraege_je_einheit: Object.fromEntries(Object.entries(p.betraege_je_einheit).map(([k, v]) => [k, betrag(v)])),
              je_mieter: jeMieterAus((p.betraege_je_zeitraum ?? []).map((z) => ({ einheit_id: z.einheit_id, von: z.nutzung_von, bis: z.nutzung_bis, text: betrag(z.betrag_cent) }))),
              lohnkosten: p.lohnkosten_cent == null ? "" : betrag(p.lohnkosten_cent),
            })),
      );
  }

  /* Das Formular aus einem Entwurf oder aus der Vorbelegung (dieselbe Form,
     ADR 0261). Ein Entwurf gilt ganz, auch geleerte Felder - er ist, was der
     Vermieter gespeichert hat. Die Vorbelegung setzt nur, was sie weiss, und
     laesst stehen, was am Beleg schon steht. */
  function formAusEntwurf(
    e: Belegentwurf,
    zeilen: VorbelegteZeile[] | undefined,
    ganz: boolean,
    nichtUmlegen?: (import("@/lib/vertrag").NichtUmlegenVorschlag | null)[],
    vertragslagen?: (import("@/lib/vertrag").Vertragslage | null)[],
  ) {
    const setze = <T,>(wert: T | null, setzen: (w: T) => void, leer: T) => {
      if (wert !== null) setzen(wert);
      else if (ganz) setzen(leer);
    };
    setze(e.objekt_id, setObjektId, "");
    setze(e.lieferant, setLieferant, "");
    setze(e.rechnungsnummer, setNummer, "");
    setze(e.rechnungsdatum, setRechnungsdatum, "");
    setze(e.zahlungsdatum, setZahlungsdatum, "");
    setze(e.bruttobetrag_cent === null ? null : betrag(e.bruttobetrag_cent), setBrutto, "");
    setze(e.notiz, setNotiz, "");
    /* Ein Entwurf von vor ADR 0355 kennt den Monat nicht (`undefined`);
       dann bleibt, was am Beleg steht. */
    if (e.bezahlt_im_monat !== undefined) setze(e.bezahlt_im_monat, setBezahltMonat, "");
    /* Das Jahr kommt aus dem Entwurf, nicht vom Beleg (Pruefung, Befund 8):
       ein Entwurf von vor ADR 0355 traegt die Angabe des Vermieters nur dort.
       Ein Entwurf von danach traegt das Jahr nur ohne Monat und Datum
       (`jahrFuerEntwurf`); dann ist es ohnehin das des Belegs. Ein Entwurf
       ohne Jahr nimmt keines weg (Pruefung, Runde 2, Befund 2): es bleibt
       das des Belegs. */
    if (e.bezahlt_im_jahr !== null) setJahrImFormular(e.bezahlt_im_jahr);
    /* Die Lohnkosten der Rechnung und des Messdienstes (#1193, #1172). */
    if (e.lohnkosten_rechnung_cent != null) setLohnRechnung(betrag(e.lohnkosten_rechnung_cent));
    else if (ganz) setLohnRechnung(null);
    if (e.lohnkosten_messdienst !== undefined) setMessdienstlohn(e.lohnkosten_messdienst);
    else if (ganz) setMessdienstlohn(null);
    /* Die Positionen auch zurueck: wer danach Maengel zuordnet, braucht ihre
       Schluessel (Wiederherstellen nach #1195). */
    if (e.positionen.length > 0) {
      const gelesen = e.positionen.map((p, i) => positionAusEntwurf(p, zeilen?.[i], zeilen ? zeilen[i]?.stelle ?? i + 1 : undefined, nichtUmlegen?.[i]))
        /* Am gespeicherten Entwurf traegt der Stand die Vertragslage je
           Position (ADR 0495, Punkt 4; #1645). */
        .map((pos, i) => (vertragslagen?.[i] ? { ...pos, vertragslage: vertragslagen[i] } : pos));
      const ps = zeilen ? gelesen.map(mitNummer) : gelesen;
      setPositionen(ps);
      return ps;
    }
    if (ganz) {
      const ps = [neuePosition()];
      setPositionen(ps);
      return ps;
    }
    return null;
  }

  /* Die Felder des Formulars in der Form des Entwurfs (ADR 0255): auch halbe
     Zeilen gehen mit, leere Felder als null. Genau das soll "ohne Haken
     speichern" behalten. */
  function alsEntwurf(): Belegentwurf {
    const cent = (t: string) => (t.trim() === "" ? null : centAus(t));
    return {
      objekt_id: objektId || null,
      lieferant: lieferant.trim() || null,
      rechnungsnummer: nummer.trim() || null,
      rechnungsdatum: rechnungsdatum || null,
      zahlungsdatum: zahlungsdatum || null,
      /* Das Jahr fragt die Maske nicht mehr (ADR 0355); ein gespeichertes
         geht in den Entwurf mit, solange kein Monat gewaehlt ist. */
      bezahlt_im_jahr: jahrFuerEntwurf({ bruttoCent: centAus(brutto), monat: bezahltMonat, zahlungsdatum, jahr: jahrImFormular }),
      bezahlt_im_monat: bezahltMonatFuerEingabe(),
      bruttobetrag_cent: cent(brutto),
      nettobetrag_cent: null,
      notiz: notiz.trim() || null,
      positionen: bruttoCent === 0 ? [] : positionen.map((p) => ({
        kostenart_code: p.kostenart_code || null,
        betrag_cent: einzeln ? cent(brutto) : (p.betrag.trim() === "" ? null : centAusMitVorzeichen(p.betrag)),
        leistungszeitraum_von: p.von || null,
        leistungszeitraum_bis: p.bis || null,
        umlageschluessel: p.umlageschluessel || null,
        einheit_id: p.umlageschluessel === "direktzuordnung" && !p.anteile ? p.einheit_id || null : null,
        /* Die Anteile, auch halbe: ein leerer Anteil geht als null (ADR 0357). */
        ...(p.umlageschluessel === "direktzuordnung" && p.anteile ? { anteile_je_einheit: anteileFuerEntwurf(p.anteile, mitAnteil) } : {}),
        /* Wie beim Uebernehmen (ADR 0510). */
        ...(nachAnzahl(p) && (p.anzahlBezeichnung ?? "").trim() !== ""
          ? { anteile_bezeichnung: p.anzahlBezeichnung!.trim() } : {}),
        ...(MIT_AUSNAHME.has(p.umlageschluessel) && (p.ohne ?? []).length > 0 ? { ohne_einheiten: [...p.ohne!] } : {}),
        /* Sonst ging die Antwort beim Speichern ohne Haken verloren (#790). */
        klaerung_antwort: p.klaerung_antwort || null,
        betraege_je_einheit: p.umlageschluessel === "externe_abrechnung"
          ? [
            ...Object.entries(p.betraege_je_einheit).filter(([k, v]) => v.trim() !== "" && !p.je_mieter?.[k]).map(([einheit_id, v]) => ({
              einheit_id, betrag_cent: centAus(v), ...(p.bezeichnungen?.[einheit_id] ? { bezeichnung: p.bezeichnungen[einheit_id] } : {}),
              /* Die Quellen zurueck, solange der Betrag der gelesene ist (#1177). */
              ...quellenWennGleich(p.lesungen?.[einheit_id], v),
            })),
            ...zeitraumbetraege(p),
          ]
          : [],
        /* Wie beim Bestaetigen durchgereicht (ADR 0358): sonst kaeme er nach
           einem Entwurf nicht mehr mit. */
        ...(p.betrag_gelesen_cent != null ? { betrag_gelesen_cent: p.betrag_gelesen_cent } : {}),
        /* Die Lohnkosten wie beim Bestaetigen (ADR 0379). */
        lohnkosten_cent: lohnFuer(p),
      })),
      ...lohnangaben,
    };
  }

  /* Der Monat der Zahlung, oder null. Bei 0,00 € gibt es nichts zu
     bezahlen, die Frage entfaellt (Issue #582, ADR 0355, Punkt 9). */
  function bezahltMonatFuerEingabe(): string | null {
    if (centAus(brutto) === 0) return null;
    return bezahltMonat || null;
  }

  /* Speichern bleibt seit dem 2026-10-04 auf der Seite und sagt, was geschah
     (Issue #580, Notiz 13). Vorher sprang es zur Liste, und ob gespeichert
     war, sah niemand.

     Mit Haken: bestaetigen. Steht der Beleg schon bei einem anderen Objekt,
     wird er vorher umgehaengt - der Server weist ein anderes Objekt beim
     Bestaetigen ab, statt still umzuhaengen (#602, `zustand_unmoeglich`).
     Ohne Haken: ein Entwurf am Server (ADR 0255). Der Satz "Sie koennen
     trotzdem speichern" ist damit wahr. */
  /* `selbst`: „Reparatur, trage ich selbst“ (ADR 0495, Punkt 7, #1645).
     Derselbe Weg wie Uebernehmen; der Server legt eine Position
     Instandhaltung an, nicht umlagefaehig. */
  async function speichern(alsGeprueft: boolean, selbst = false) {
    /* Vor jedem Speichern, auch vor einer Absage der Maske selbst. */
    setNeuladenSatz(null);
    if (brutto.trim() !== "" && bruttoCent === null) {
      setFehler(`„${brutto}" ist kein Betrag. Beispiel: 1.240,00`);
      return;
    }
    /* Ein Anteil ist eine ganze Zahl ab 0 (ADR 0357). Beim Bestaetigen haelt
       eine andere Eingabe hier an; der Entwurf nimmt sie als leer. */
    const falscherAnteil = alsGeprueft
      ? positionen.flatMap((p) => (p.umlageschluessel === "direktzuordnung" && p.anteile ? anteileFuerEingabe(p.anteile, mitAnteil).falsch : []))[0]
      : undefined;
    if (falscherAnteil !== undefined) {
      setFehler(`„${falscherAnteil}" ist kein Anteil. Ein Anteil ist eine ganze Zahl, etwa 3.`);
      return;
    }
    /* Kein Betrag im Feld der Lohnkosten (#1193): sonst gingen still die
       alten Lohnkosten je Position mit, obwohl das Feld rot ist. */
    if (lage.art === "rechnung" && lage.fehler && lage.gesendet === undefined) {
      setFehler(`„${lage.text}" ist kein Betrag. Beispiel: 1.240,00`);
      return;
    }
    setFehler(null);
    setLohnHinweis(null);
    setMaengel(KEINE_MAENGEL);
    setGespeichertSatz(null);
    setFassungshinweis([]);
    setLaeuft(true);
    /* Welche Zeilen in welcher Reihenfolge gehen, wie in `alsEingabe`: daran
       haengt, welche Zeile „Position 2“ des Servers ist. */
    /* Beim Selbsttragen fasst der Server alles zu einer Position zusammen
       (ADR 0495, Punkt 7): ein Mangel an „Position 1“ ist dann keiner
       bestimmten Zeile hier zuzuordnen. */
    const gesendet = bruttoCent === 0 || selbst ? [] : positionen.filter(gehtMit).map((p) => p.schluessel);
    const einzelnGesendet = einzeln;
    const marke = zaehler.current.marke();
    /* Fuer den Fall, dass der Vermieter die Maske verlaesst, bevor die
       Antwort kommt (#1195, ADR 0404): was gesendet wurde, unter welchem
       Namen, und der Weg zurueck. */
    const offenId = neu ? "neu" : id;
    const gesendeterEntwurf = alsEntwurf();
    const name = lieferant.trim() || "Die Rechnung";
    const abgeschickt = new Date().toISOString();
    const zurRechnung = { text: "Zur Rechnung", href: neu ? "/belege/neu" : `/belege/${encodeURIComponent(id)}` };
    /* Die Mitteilung, die schon beim Klick dasteht (ADR 0505). */
    let laufend: number | null = null;
    try {
      if (!alsGeprueft && !neu) {
        const stand = await api().belegEntwurfSpeichern(id, alsEntwurf());
        /* Ein gelungener Entwurf ersetzt, was vom letzten Uebernehmen offen
           lag; sonst kaeme beim naechsten Oeffnen der aeltere Stand zurueck. */
        vergissOffen(offenId);
        setLiegtNoch(null);
        if (zaehler.current.unveraendertSeit(marke)) setGeaendertSeitLaden(false);
        setEntwurfAm(stand.geaendert_am);
        setHerkunft("entwurf");
        setEntwurfUnlesbar(null);
        /* War der Beleg bestaetigt, ist er es jetzt nicht mehr (Lasses
           Reihenfolge in #606). Die Liste sagt es. */
        const frisch = (await api().belegeAuflisten()).find((b) => b.id === id) ?? null;
        if (frisch) setBeleg(frisch);
        setGespeichertSatz("Als Entwurf gespeichert. In die Abrechnung geht die Rechnung erst, wenn sie als geprüft gespeichert ist.");
        mitteilen("Als Entwurf gespeichert. In die Abrechnung geht die Rechnung erst, wenn sie als geprüft gespeichert ist.");
        setLaeuft(false);
        return;
      }
      if (!neu && beleg?.objekt_id && objektId && objektId !== beleg.objekt_id) {
        /* Eine Absage hier steht mit dem Satz des Servers am Knopf, und die
           Eingaben bleiben (Pruefung, Runde 5): an einer als uebernommen
           geladenen Rechnung lehnt der Server das Zuordnen mit
           `bereits_bestaetigt` ohne Kennung ab, und ein Neuladen naehme die
           Eingaben mit dem falschen Satz „inzwischen als geprueft
           gespeichert“. Neu geladen wird nur, wo `laedtNeuNach` es sagt:
           eine ungeprueft geladene Rechnung, die inzwischen anderswo
           uebernommen ist, etwa in einem zweiten Tab (Runde 6, Befund 2). */
        try {
          await api().belegZuordnen(id, objektId);
        } catch (z: unknown) {
          setLaeuft(false);
          if (z instanceof ApiFehler && laedtNeuNach(z, !beleg?.vom_nutzer_geprueft)) {
            vergissOffen(id);
            maskeNeuLaden(neuLadenSatz(z));
            return;
          }
          setFehler(z instanceof ApiFehler ? z.message : "Die Rechnung ließ sich dem Objekt nicht zuordnen.");
          return;
        }
      }
      /* Neu uebernehmen nur, wenn die Rechnung hier als uebernommen geladen
         ist (ADR 0359, Lasse in #1039), oder ungeprueft mit Kostenzeilen: dann
         ersetzt der Server Reste eines abgebrochenen Speicherns, statt die
         neuen daneben zu legen (`neuUebernehmenFuer`). War sie hier nicht uebernommen, ist
         es am Server aber inzwischen, weist er ohne den Modus mit
         `bereits_bestaetigt` ab, ohne Kennung; die Maske laedt dann neu
         (`laedtNeuNach`), ebenso bei `stand_geaendert` und
         `schon_uebernommen`. */
      /* Fehlt sichtbar noch eine Pflichtangabe, lehnt der Server ab; dann
         bleibt die Karte stehen und zeigt das Rot am Feld (ADR 0477). */
      /* In der Sammelpruefung steht die Mitteilung sofort da, mit „wird
         gespeichert“, und die Karte fliegt zu ihr (ADR 0505, #1724). */
      if (belegOffen({ ...vorschau, vom_nutzer_geprueft: true }, { aufstellung }).length === 0 && onAbgeschickt) {
        laufend = mitteilenLaufend(uebernommenSatz(lieferant, bruttoCent));
        onAbgeschickt();
      }
      const gespeichert = selbst && !neu
        ? await api().belegSelbstTragen(id, alsEingabe(true))
        : await api().belegSpeichern(neu ? null : id, alsEingabe(true), { neuUebernehmen: neuUebernehmenFuer(beleg), ...(neu ? { neueKennung } : {}) });
      /* Gelungen: nichts mehr aufzuheben, und gemeldet wird oben rechts
         (ADR 0388), auch wenn die Maske schon weg ist. Der Kasten
         „Gespeichert“ auf der Seite ist damit entfallen (#1195). */
      vergissOffen(offenId);
      const satz = gespeichertSatzNach(gespeichert.aenderung, gespeichert.unveraendert);
      /* Kam der Vermieter aus einem Ablauf, fuehrt das Uebernehmen dorthin
         zurueck (ADR 0473). Nicht, wenn die Antwort etwas zeigt, das er
         sehen soll: Doppelverdacht, Luecke, Lohnhinweis, abweichende
         Zwischensummen. */
      const zeigtEtwas = gespeichert.doppelverdacht.length > 0 || !!gespeichert.zeilenluecke
        || !!gespeichert.lohnkosten_hinweis
        || (gespeichert.zwischensummenpruefung ? zwischensummeText(gespeichert.zwischensummenpruefung) !== null : false);
      if (!eingebettet && steht.current && !zeigtEtwas && zurueckNachSpeichern()) {
        if (zaehler.current.unveraendertSeit(marke)) setGeaendertSeitLaden(false);
        mitteilen(satz);
        setLaeuft(false);
        return;
      }
      if (laufend !== null) mitteilungBestaetigt(laufend);
      else mitteilen(steht.current ? satz : `„${name}“: ${satz}`, eingebettet ? undefined : { text: "Weitere offene Rechnungen", href: "/belege/neu" });
      if (!steht.current) {
        /* Die Sammelpruefung fuehrt ihre Liste trotzdem nach (Pruefung,
           Befund 1), springt aber nicht von der gerade gewaehlten Karte weg. */
        onGespeichert?.(gespeichert.beleg, true, aufstellung, gespeichert);
        return;
      }
      setLiegtNoch(null);
      if (zaehler.current.unveraendertSeit(marke)) setGeaendertSeitLaden(false);
      setBeleg(gespeichert.beleg);
      felderAus(gespeichert.beleg);
      /* Eine neue Rechnung ohne Datei hat jetzt ihre Adresse (#1153); ein
         Neuladen zeigt sie, statt eine leere Maske. */
      if (neu && !eingebettet) router.replace(`/belege/${encodeURIComponent(gespeichert.beleg.id)}`);
      /* Uebernommen: Zusammenfassen und Entfernen lassen sich nicht mehr
         lokal zuruecknehmen (#1039). */
      setVorZusammenfassen(null);
      setGetrenntSaetze([]);
      setEntfernte([]);
      setHerkunft(null);
      setEntwurfAm(null);
      setBearbeiten(false);
      setGeoeffnet(new Set());
      setAngefasst(new Set());
      /* Steht ein Verdacht an, steht er oben; der Weg weiter steht im
         Hinweis selbst. */
      if (gespeichert.doppelverdacht.length > 0) {
        setVerdacht(gespeichert.doppelverdacht);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      setLuecke(gespeichert.zeilenluecke ?? null);
      setLohnHinweis(gespeichert.lohnkosten_hinweis?.satz ?? null);
      setZwischenpruefung(gespeichert.zwischensummenpruefung ?? null);
      setGespeichertSatz(satz);
      setFassungshinweis(fassungensaetze(gespeichert.freigegebene_fassungen ?? [], "aendern"));
      setBezahltOffen(false);
      setLaeuft(false);
      onGespeichert?.(gespeichert.beleg, false, aufstellung, gespeichert);
    } catch (e: unknown) {
      /* Gescheitert beim Uebernehmen (ADR 0404): blieb die Antwort aus, oder
         ist die Maske schon weg, werden die Angaben im Tab aufgehoben. Ist
         sie weg, meldet sich das oben rechts, rot, mit „Zur Rechnung“; nach
         einer Ablehnung geht die Mitteilung von selbst, sonst bleibt sie. */
      if (alsGeprueft) {
        const art = ausgeblieben(e) ? "ausgeblieben" : "abgelehnt";
        if (art === "ausgeblieben" || !steht.current) {
          merkeOffen(offenId, {
            art, entwurf: gesendeterEntwurf, am: abgeschickt, ...(neu ? { kennung: neueKennung } : {}),
            satz: e instanceof ApiFehler ? e.message : "Die Rechnung konnte nicht gespeichert werden.",
            ...(art === "abgelehnt" && e instanceof ApiFehler ? { maengel: maengelMitFeld(e), saetze: e.maengel ?? [] } : {}),
          });
        }
        if (!steht.current) {
          onGescheitert?.();
          mitteilenGescheitert(scheiterSatz(name, art), zurRechnung, art === "ausgeblieben");
          return;
        }
        /* Abgelehnt bei stehender Maske: die Angaben stehen im Formular, und
           ein aelterer aufgehobener Stand darf sie beim naechsten Oeffnen
           nicht ueberschreiben (Pruefung, Befund 2). */
        if (art === "abgelehnt") vergissOffen(offenId);
      }
      /* Inzwischen geaendert, anderswo zuerst uebernommen oder inzwischen
         als geprueft gespeichert (ADR 0359): neu laden, mit einem Satz am
         Knopf. */
      if (e instanceof ApiFehler && laedtNeuNach(e, !beleg?.vom_nutzer_geprueft)) {
        setLaeuft(false);
        /* Der Server hat einen neueren Stand: nichts Aufgehobenes darueber legen. */
        vergissOffen(neu ? "neu" : id);
        maskeNeuLaden(neuLadenSatz(e));
        return;
      }
      if (e instanceof ApiFehler && e.maengel && e.maengel.length > 0) {
        const mitFeld = maengelMitFeld(e);
        const orte = mitFeld.length > 0
          ? ordneMaengel(mitFeld, (t) => rechnungsstelle(t, gesendet, einzelnGesendet, Boolean(einzigeEinheit)))
          : anPosition(e.maengel, (nr) => gesendet[nr - 1] ?? null);
        setMaengel(orte);
        if ((orte.amFeld["bezahlt"] ?? []).length > 0) setBezahltOffen(true);
        setFehler(e.message);
        /* Eine eingeklappte Zeile mit Mangel geht auf, sonst stuende das
           Rot in einer Zeile, die man nicht sieht. */
        const betroffen = Object.keys(orte.amFeld).map((s) => s.split(".")[0]);
        setAufgeklappt((a) => new Set([...a, ...betroffen]));
        setZumRoten((n) => n + 1);
      } else {
        setFehler(e instanceof ApiFehler ? e.message : "Die Rechnung konnte nicht gespeichert werden.");
      }
      setLaeuft(false);
    } finally {
      /* Weder bestaetigt noch durch eine rote ersetzt: nicht stehen lassen. */
      if (laufend !== null) laufendeMitteilungWeg(laufend);
    }
  }

  /* Der Satz an einer Angabe, oder keiner. Die Angaben einer Position heissen
     hier `position.‹Nummer der Maske›.‹Teil›`, die Maengel haengen am
     Schluessel der Zeile. */
  function satzAm(k: string): string | undefined {
    const pos = /^position\.(\d+)\.(\w+)$/.exec(k);
    const stelle = pos ? `${positionen[Number(pos[1]) - 1]?.schluessel}.${pos[2]}` : k;
    const saetze = maengel.amFeld[stelle];
    return saetze?.length ? saetze.join(" ") : undefined;
  }
  /* Was zu einer Position gehoert, aber an keinem ihrer Felder steht. */
  const maengelDerZeile = (schluessel: string) => maengel.amFeld[schluessel] ?? [];

  /* --- Klar gelesen ist fertig (ADR 0306) ---------------------------------
     Dieselben Regeln wie der Pruefbildschirm des Mietvertrags (ADR 0251,
     0267, 0274): klar gelesen steht als Zeile mit Haken und Stift, unsicher
     als Feld mit "prüfen", paarweise nebeneinander. Bis zum 2026-10-06 stand
     jede Angabe als Feld, die Erklaerungen als Saetze darunter, und am Ende
     das Haekchen "Geprüft, die Angaben stimmen mit der Rechnung überein" -
     auch an einer Rechnung, die durchweg klar gelesen war.

     Einen Lesezustand hat nur, was aus der Lesung vorbelegt ist. Eine von
     Hand erfasste Rechnung, ein Entwurf und eine gepruefte Rechnung haben
     keinen: dort hat ein Mensch eingetragen. Klar wird aus den Fundstellen
     gebildet, die der Server zur Rechnung schon liefert. Den
     Leistungszeitraum verankert er noch nicht; bis dahin bleibt er
     "prüfen" (ADR 0306, "Was der Server dafuer liefert"). */
  const gelesen = herkunft === "lesung";
  const LESBAR = /^(objekt|lieferant|rechnungsnummer|rechnungsdatum|bruttobetrag|position\.\d+\.(kostenart|betrag|zeitraum))$/;
  /* Der Schluessel, unter dem der Server eine Angabe der Maske nennt: die
     Kopfangaben gleich, eine Position mit ihrer Nummer in der Vorbelegung.
     Null fuer eine Position ohne diese Nummer (von Hand, zusammengefasst)
     und fuer einen geaenderten Betrag. */
  function serverschluessel(k: string): string | null {
    const teil = /^position\.(\d+)\.(\w+)$/.exec(k);
    if (!teil) return k;
    const p = positionen[Number(teil[1]) - 1];
    if (p?.nummer === undefined) return null;
    if (teil[2] === "betrag" && !betragUnveraendert(p)) return null;
    return `position.${p.nummer}.${teil[2]}`;
  }
  function zustandVon(k: string, wert: string): Lesezustand | null {
    /* Neu von der nachgereichten Seite: „prüfen“, bis der Vermieter das Feld
       anfasst (ADR 0446, Festlegung 5). */
    if (nachtragNeu.has(k) && !angefasst.has(k)) return "schwach";
    if (!gelesen || angefasst.has(k) || !LESBAR.test(k)) return null;
    if (k === "objekt") return beleg?.objekt_id && objektId === beleg.objekt_id ? "klar" : "nicht_gefunden";
    /* Das Urteil des Servers geht der Fundstelle vor (ADR 0492, Punkt 11,
       #1641): nicht klar heisst „prüfen“, eine zweite Quelle heisst klar.
       Eine Position nennt er unter ihrer Nummer in der Vorbelegung; ein
       Betrag nur, solange er der vorbelegte ist. */
    const amServer = serverschluessel(k);
    if (amServer !== null && nichtKlar.has(amServer)) return "schwach";
    if (amServer !== null && zweiteQuelle.has(amServer)) return "klar";
    const pos = /^position\.(\d+)\.kostenart$/.exec(k);
    if (pos) {
      /* Eindeutig gedeutet heisst: eine Kostenart steht, und die Lesung
         nennt keinen Grund, warum sie keine vorschlaegt (ADR 0261). */
      const p = positionen[Number(pos[1]) - 1];
      if (!p?.kostenart_code) return "nicht_gefunden";
      return p.warum ? "schwach" : "klar";
    }
    /* Betrag und Zeitraum einer Position tragen die Nummer der Lesung,
       nicht die der Zeile hier: nach "Entfernen" oder "Weitere Kostenart"
       waeren sie sonst verschoben. Eine Zeile ohne Lesung hat keine Aussage. */
    const teil = /^position\.(\d+)\.(betrag|zeitraum)$/.exec(k);
    if (teil) {
      const p = positionen[Number(teil[1]) - 1];
      /* Ein Rabatt aus dem Prozentsatz gerechnet: stand nicht auf dem Blatt,
         also „prüfen“ (ADR 0402, Punkt 4). Ein weiterer Teil misst an der
         Position, an der der Rabatt auf dem Blatt steht (`aus_zeile`). */
      if (teil[2] === "betrag" && p?.nachlass?.gerechnet) return "schwach";
      /* Der gezahlte Betrag laut Zahlvermerk ist ein Vorschlag (#1602):
         „prüfen“, solange er unveraendert dasteht. */
      if (teil[2] === "betrag" && p && betragUnveraendert(p) && p.betragAus === "gezahlt") return "schwach";
      /* Eine Summenposition misst ihren Betrag an der Summe vom Blatt (#1642). */
      if (teil[2] === "betrag" && p?.summe) return zustandAus(wert, fundstellen[`zwischensumme.${p.summe}`] ?? null);
      /* Der Zeitraum aus dem Kopf des Dokuments misst an dessen Fundstelle
         (ADR 0492, Punkt 4, #1641). */
      if (teil[2] === "zeitraum" && p?.zeitraumAusKopf) return zustandAus(wert, fundstellen.leistungszeitraum ?? null);
      const nr = teil[2] === "betrag" && p?.nachlass?.aus_zeile ? p.nachlass.aus_zeile : p?.lesung;
      return zustandAus(wert, nr ? fundstellen[`position.${nr}.${teil[2]}`] ?? null : null);
    }
    return zustandAus(wert, fundstellen[k] ?? null);
  }

  /* Ein Betrag je Einheit des Messdienstes nach Regel 9 (#1177, Punkt 3):
     klar gelesen und unveraendert als Zeile mit Haken und Stift, gelesen und
     unsicher als Feld mit „prüfen“. Ohne Lesezustand (von Hand, geaendert,
     neu gelesen) bleibt es beim Feld ohne Marke, wie bis zum 2026-10-23
     ueberall. Der Lesezustand kommt vom Server (`zustandDesEinheitsbetrags`). */
  function einheitsfeld(
    k: string,
    beschriftung: string,
    text: string,
    lesung: Einheitslesung | undefined,
    onText: (t: string) => void,
  ) {
    const gleich = lesung !== undefined && lesung.text.trim() === text.trim();
    const z = gleich ? lesung.lesezustand : undefined;
    /* Die Stelle auf dem Blatt: die eine gelesene Zeile, aus der der Betrag
       unveraendert stammt (`einheitsbetrag.3`). Aus mehreren Zeilen
       zusammengezaehlt oder geaendert hat er keine, wie am Server
       (`mitLesung` in lib/lesezustand.ts). */
    const quelle = gleich && lesung.quellen?.zeilen.length === 1 ? lesung.quellen.zeilen[0] : null;
    const { className: aktivKlasse = "", ...griffe } = (quelle ? verbunden(quelle) : leert) as { className?: string };
    if (z === "klar" && !geoeffnet.has(k) && text.trim() !== "") {
      const c = centAus(text);
      return (
        <div {...griffe} className={"px-a2 -mx-a2 " + aktivKlasse}>
          <Klarzeile beschriftung={beschriftung} wert={c == null ? text : betragEur(c)} bestaetigt={false} onBearbeiten={() => oeffne(k)} />
        </div>
      );
    }
    return (
      <div {...griffe} className={"px-a2 -mx-a2 " + aktivKlasse}>
        <PillenArt.Provider value={z === "nicht_gefunden" ? "nicht_gefunden" : "pruefen"}>
          <Feld
            beschriftung={beschriftung}
            inputMode="decimal"
            einheit="EUR"
            value={text}
            ton={z !== undefined && z !== "klar" ? "pruefen" : undefined}
            onChange={(ev) => onText(ev.target.value)}
          />
        </PillenArt.Provider>
      </div>
    );
  }

  type Angabe = {
    k: string;
    beschriftung: string;
    /* Der Wert als Text fuer die fertige Zeile; null: es gibt keinen. */
    anzeige: string | null;
    /* Der Wert im Feld, fuer den Lesezustand. */
    wert: string;
    pflicht?: boolean;
    breit?: boolean;
    info?: string;
    /* Fertig, ohne gelesen zu sein: ein vorbelegter Verteilerschluessel,
       solange niemand ihn angefasst hat. */
    vorbelegt?: boolean;
    /* `fehler`: der Satz des Servers zu dieser Angabe (ADR 0334, #983). Wer
       ihn selbst zeigt, setzt `fehlerImFeld`; sonst steht er rot darunter. */
    feld: (ton: "pruefen" | undefined, fehler?: string) => React.ReactNode;
    fehlerImFeld?: boolean;
    zusatz?: React.ReactNode;
    /* Eine Frage, die beantwortet werden muss und es noch nicht ist: sie
       traegt „prüfen“, auch ohne Lesung (ADR 0306 Punkt 2; #1724). */
    offen?: boolean;
  };
  /* Beim Messdienst liest der Server Rechnungsnummer und -datum heute nicht:
     die Feldtabelle `messdienstabrechnung` in lib/beleg/verankerung.ts kennt
     im Kopf nur den Lieferanten. „nicht gefunden“ hiesse dort, gesucht und
     nicht da; es ist aber gar nicht gesucht. Deshalb „nicht gelesen“, und der
     Vermieter traegt sie selbst ein (Entscheidung des Projektinhabers vom
     2026-10-28, Testlauf Abrechnung, Notiz 8). Nur solange das Feld leer und
     unberuehrt ist; eine Aufstellung behaelt ihren Strich.

     Seit dem 2026-10-30 nur noch am Datum (Nico): eine Abrechnung fuer
     Heizung und Wasser traegt meist keine Rechnungsnummer, und eine Marke
     fragte nach etwas, das es nicht gibt. Das Feld bleibt, ohne Marke wie
     jede freiwillige Angabe, die nicht da ist. */
  const istMessdienst = beleg ? geltendeArt(beleg) === "messdienstabrechnung" : false;
  function nichtGelesen(a: Angabe): boolean {
    if (!istMessdienst || !gelesen || angefasst.has(a.k) || aufstellung) return false;
    if (a.k !== "rechnungsdatum") return false;
    return zustandVon(a.k, a.wert) === "nicht_gefunden";
  }

  /* "prüfen" steht an einer gelesenen Angabe, die nicht klar ist. Eine
     freiwillige, die nicht gefunden wurde, ist kein Mangel. */
  function markiert(a: Angabe): boolean {
    if (amHandyBestaetigt.has(a.k)) return false;
    if (a.offen) return true;
    const z = zustandVon(a.k, a.wert);
    return z !== null && z !== "klar" && !(z === "nicht_gefunden" && !a.pflicht);
  }
  function fertig(a: Angabe): boolean {
    if (geoeffnet.has(a.k) || a.anzeige === null || satzAm(a.k)) return false;
    if (amHandyBestaetigt.has(a.k)) return true;
    if (a.vorbelegt) return !angefasst.has(a.k);
    return zustandVon(a.k, a.wert) === "klar";
  }

  function zelle(a: Angabe, allein: boolean) {
    /* Feld und Stelle zeigen bei den Kopfangaben aufeinander, bei einer
       Position nur, wenn der Server ihre Kostenzeile nennt (#1407). */
    const { className: aktivKlasse = "", ...griffe } = (a.k.startsWith("position.") ? positionsstelle(a.k) : verbunden(a.k)) as { className?: string };
    const z = zustandVon(a.k, a.wert);
    const satz = satzAm(a.k);
    const ungelesen = nichtGelesen(a);
    return (
      <div
        key={a.k}
        {...griffe}
        data-rot={satz ? "" : undefined}
        className={"flex flex-col py-a3 desktop:py-a2 px-a2 -mx-a2 border-b border-beige-32 " + (allein ? "@[26rem]:col-span-2 " : "") + aktivKlasse}
      >
        {fertig(a) ? (
          <Klarzeile beschriftung={a.beschriftung} wert={a.anzeige} bestaetigt={a.vorbelegt === true || amHandyBestaetigt.has(a.k)} onBearbeiten={() => oeffne(a.k)} info={a.info} />
        ) : (
          <>
            {/* „prüfen“ steht als Pille im Feld (ADR 0409), nicht mehr als
                Marke darunter. */}
            {/* Nicht gefunden ist eine eigene, graue Pille (Nico in #1302). */}
            {/* „nicht gelesen“ beim Messdienst (`nichtGelesen`): eine eigene
                graue Pille wie „nicht gefunden“, auch an der Nummer, die sonst
                keine traegt; das Feld bleibt eingebbar. */}
            <PillenArt.Provider value={ungelesen ? "nicht_gelesen" : z === "nicht_gefunden" ? "nicht_gefunden" : "pruefen"}>
              {a.feld(ungelesen || markiert(a) ? "pruefen" : undefined, satz)}
            </PillenArt.Provider>
            {satz && !a.fehlerImFeld ? <p className="mt-a1 text-klein text-red">{satz}</p> : null}
          </>
        )}
        {a.zusatz}
      </div>
    );
  }

  /* Je zwei Angaben nebeneinander, eine breite allein - wie `paare` in der
     Abrechnungspruefung. */
  function reihen(angaben: Angabe[]) {
    const aus: Angabe[][] = [];
    for (const a of angaben) {
      const letzte = aus[aus.length - 1];
      if (!a.breit && letzte && letzte.length === 1 && !letzte[0].breit) letzte.push(a);
      else aus.push([a]);
    }
    return aus.map((reihe) => (
      <div key={reihe[0].k} className="grid items-stretch gap-x-a5 desktop:gap-x-a4 @[26rem]:grid-cols-2">
        {reihe.map((a) => zelle(a, reihe.length === 1))}
      </div>
    ));
  }

  const ohneObjekt = Boolean(beleg && !beleg.objekt_id);
  /* Was zur Wahl des Objekts gesagt wird, nach der Erkennung des Servers
     (#716, #794). "Passte zu keinem Objekt" nur, wenn es so ist: bis zum
     2026-10-06 stand der Satz an jeder Rechnung ohne Objekt, auch wenn
     Strasse und Hausnummer stimmten. Null heisst "nichts zu erkennen", etwa
     ohne abgelegten Text, nicht "passt zu keinem". */
  const kandidatName = (id: string | null) => {
    const o = id ? objekte.find((x) => x.id === id) : undefined;
    return o ? objektWahltext(o, objekte) : null;
  };
  const objektsatz: string = !ohneObjekt
    ? "Für welches Objekt diese Rechnung gilt. Ohne Objekt lässt sich die Rechnung nicht übernehmen."
    : erkennung === undefined
      ? "Mit dem Übernehmen wird die Rechnung dem gewählten Objekt zugeordnet."
      : erkennung === null
        ? "Aus der Rechnung ließ sich keine Anschrift erkennen. Mit dem Übernehmen wird sie dem gewählten Objekt zugeordnet."
        : erkennung.antwort === "mehrere"
          ? "An dieser Anschrift stehen mehrere Objekte. Sie stehen oben in der Auswahl."
          : erkennung.antwort === "sicher"
            ? `${erkennung.satz} Vorgewählt ist ${kandidatName(erkennung.kandidat) ?? "das passende Objekt"}.`
            : erkennung.kandidat
              ? erkennung.satz
              : "Die Anschrift auf der Rechnung passt zu keinem Ihrer Objekte. Mit dem Übernehmen wird sie dem gewählten zugeordnet.";
  /* Die passenden Objekte zuerst, dann die uebrigen. */
  const zuerst = erkennung?.antwort === "mehrere" ? erkennung.kandidaten : erkennung?.kandidat ? [erkennung.kandidat] : [];
  const objektwahl = [
    ...zuerst.map((id) => objekte.find((o) => o.id === id)).filter((o): o is Objekt => o !== undefined),
    ...objekte.filter((o) => !zuerst.includes(o.id)),
  ];
  /* Was der Server zur Frage "bezahlt im ..." sagt, und ob es zum Objekt im
     Formular passt (ADR 0355). Rechnen tut hier nichts. */
  const zahlungsfrage = frageFuerWahl && frageFuerWahl.objekt_id === (objektId || null) && beleg?.zahlungsfrage
    ? { ...frageFuerWahl, gestellt: beleg.zahlungsfrage.gestellt }
    : beleg?.zahlungsfrage;
  /* Was der Server zur Frage sagt, soweit es zum Formular passt (Befund 2 der dritten Runde). */
  const gestellt = gestelltVomServer({ frage: zahlungsfrage, objektId, bruttoCent, gespeicherterBrutto: beleg?.bruttobetrag_cent ?? null });
  const zahlungsstand = {
    frage: zahlungsfrage,
    objektId,
    monat: bezahltMonat,
    zahlungsdatum,
    rechnungsdatum,
    leistung: positionen.map((p) => ({ von: p.von, bis: p.bis })),
    gespeichert: {
      monat: gespeicherteZahlung.monat, zahlungsdatum: gespeicherteZahlung.zahlungsdatum,
      rechnungsdatum: gespeicherteZahlung.rechnungsdatum, leistung: gespeicherteZahlung.leistung, jahr: gespeicherteZahlung.jahr,
    },
    jahr: jahrImFormular,
  };
  const zeitraumJetzt = zahlungszeitraum(zahlungsstand);
  const imGrenzmonat = grenzmonatGewaehlt(zahlungsstand);
  const anderesJahr = anderesAbrechnungsjahr(zahlungsstand);
  const kopfAngaben: Angabe[] = [
    {
      k: "objekt",
      /* Liegt die Rechnung im Eingang, weil die Anschrift kein Objekt
         hergab, fragt die Seite ausdruecklich danach (#578, ADR 0065). Beim
         Bestaetigen ordnet der Server sie dem gewaehlten Objekt zu (#602). */
      beschriftung: ohneObjekt ? "Zu welchem Objekt gehört diese Rechnung?" : "Objekt",
      anzeige: objekt ? objektWahltext(objekt, objekte) : null,
      wert: objektId,
      pflicht: true,
      info: objektsatz,
      feld: (ton) => (
        <div>
          <Liste
            beschriftung={ohneObjekt ? "Zu welchem Objekt gehört diese Rechnung?" : "Objekt"}
            moeglichkeiten={[{ wert: "", text: "Objekt wählen" }, ...objektwahl.map((o) => ({ wert: o.id, text: objektWahltext(o, objekte) }))]}
            value={objektId}
            ton={ton}
            onChange={(e) => {
              setObjektId(e.target.value);
              fasse("objekt");
            }}
            info={objektsatz}
          />
          {/* Ein naheliegender, nicht sicherer Treffer: der Satz sichtbar und
              ein Klick, der ihn waehlt (ADR 0294; ADR 0307, Stufe 2). */}
          {ohneObjekt && erkennung?.antwort === "nicht_sicher" && erkennung.kandidat && objektId === "" ? (
            <p className="mt-a2 text-klein text-taupe">
              {erkennung.satz}{" "}
              <Textknopf onClick={() => { setObjektId(erkennung.kandidat!); fasse("objekt"); }} className="text-klein">
                {kandidatName(erkennung.kandidat) ?? "Dieses Objekt"} wählen
              </Textknopf>
            </p>
          ) : null}
          {/* Postleitzahl oder Ort weichen ab, und das Objekt hat vermutlich
              den falschen Wert (#794, ADR 0294). Der Server entscheidet, ob
              es angeboten wird. */}
          {ohneObjekt && beleg && erkennung?.berichtigen && erkennung.kandidat && (objektId === "" || objektId === erkennung.kandidat) ? (
            <AnschriftBerichtigen
              erkennung={erkennung}
              belegId={beleg.id}
              objektName={kandidatName(erkennung.kandidat) ?? "Objekt"}
              onBerichtigt={async (neu, satz) => {
                setObjekte(await api().objekteLaden());
                setErkennung(neu);
                if (neu?.antwort === "sicher" && neu.kandidat) setObjektId(neu.kandidat);
                setBerichtigtSatz(satz);
              }}
            />
          ) : null}
          {berichtigtSatz ? <p className="mt-a2 text-klein text-green">{berichtigtSatz}</p> : null}
          {ohneObjekt && erkennung?.antwort === "mehrere" && objektId === "" ? (
            <p className="mt-a2 text-klein text-text/70">An dieser Anschrift stehen mehrere Objekte. Sie stehen oben in der Auswahl.</p>
          ) : null}
        </div>
      ),
    },
    {
      k: "lieferant",
      beschriftung: "Von wem die Rechnung stammt",
      anzeige: lieferant.trim() || null,
      wert: lieferant,
      pflicht: true,
      fehlerImFeld: true,
      feld: (ton, fehler) => (
        <Feld beschriftung="Von wem die Rechnung stammt" value={lieferant} ton={ton} fehler={fehler}
          onChange={(e) => { setLieferant(e.target.value); fasse("lieferant"); }} />
      ),
    },
    {
      k: "rechnungsnummer",
      beschriftung: "Rechnungsnummer",
      anzeige: nummer.trim() || null,
      wert: nummer,
      /* Eine Aufstellung traegt keine eine Nummer (ADR 0363, Punkt 1): ein
         Strich im Feld, darunter warum, und keine Marke (ADR 0409). */
      feld: (ton) => (
        <Feld beschriftung="Rechnungsnummer" value={nummer} ton={aufstellung && nummer.trim() === "" ? undefined : ton}
          placeholder={aufstellung && nummer.trim() === "" ? "—" : undefined}
          hilfe={aufstellung && nummer.trim() === "" ? "Das Dokument nennt mehrere." : beleg?.kassenzeichen ? kassenzeichenHilfe(beleg.kassenzeichen) : undefined}
          onChange={(e) => { setNummer(e.target.value); fasse("rechnungsnummer"); }} />
      ),
    },
    {
      k: "rechnungsdatum",
      beschriftung: "Rechnungsdatum",
      anzeige: rechnungsdatum ? datum(rechnungsdatum) : null,
      wert: rechnungsdatum,
      /* Bei einer Aufstellung keine Pflicht und keine Marke, wie die
         Rechnungsnummer (ADR 0429, #1376). Ein Datumsfeld zeigt keinen
         Platzhalter; der Strich steht deshalb im Satz darunter. */
      pflicht: !aufstellung,
      fehlerImFeld: true,
      feld: (ton, fehler) => (
        <Feld beschriftung="Rechnungsdatum" type="date" value={rechnungsdatum}
          ton={aufstellung && rechnungsdatum === "" ? undefined : ton} fehler={fehler}
          hilfe={aufstellung && rechnungsdatum === "" ? "— Das Dokument nennt mehrere." : undefined}
          onChange={(e) => { setRechnungsdatum(e.target.value); fasse("rechnungsdatum"); }} />
      ),
    },
    {
      k: "bruttobetrag",
      beschriftung: "Gesamtbetrag",
      anzeige: bruttoCent != null && brutto.trim() !== "" ? betragEur(bruttoCent) : null,
      wert: brutto,
      pflicht: true,
      fehlerImFeld: true,
      feld: (ton, fehler) => (
        <Feld beschriftung="Gesamtbetrag" inputMode="decimal" einheit="EUR" value={brutto} ton={ton} fehler={fehler}
          onChange={(e) => { setBrutto(e.target.value); fasse("bruttobetrag"); }} />
      ),
      /* Bei einer Kostenart ist ihr Betrag dieser: dann steht hier, wie er
         umgerechnet ist (#1602). */
      zusatz: einzeln && positionen[0] && betragssaetze(positionen[0], gezahlt, true).length > 0 ? (
        <div className="mt-a1 flex flex-col gap-a1 text-klein text-text/70">
          {betragssaetze(positionen[0], gezahlt, true).map((t) => <p key={t}>{t}</p>)}
        </div>
      ) : undefined,
    },
    /* Die Lohnkosten der ganzen Rechnung (#1193): bei einer Kostenart zum
       Eintragen, der Kern verteilt sie auf die Positionen; bei mehreren nur
       die Summe zum Lesen, eingetragen wird je Position. */
    ...(lage.art === "rechnung" ? [{
      k: "lohnkosten_rechnung",
      beschriftung: "Lohnkosten der Rechnung",
      anzeige: null,
      wert: lage.text,
      fehlerImFeld: true,
      feld: (ton: "pruefen" | undefined, fehler?: string) => (
        <Feld beschriftung="Lohnkosten der Rechnung" inputMode="decimal" einheit="EUR" value={lage.text} ton={ton}
          fehler={fehler ?? lage.fehler ?? undefined}
          info="Nur, was die Rechnung als Lohnkosten nennt. Bei mehreren Positionen verteilt die Software sie im Verhältnis der Beträge. Der Mieter bekommt seinen Anteil daran auf einer eigenen Seite der Abrechnung."
          onChange={(e) => { setLohnRechnung(e.target.value); fasse("lohnkosten_rechnung"); }} />
      ),
    }] : lage.art === "je_position" ? [{
      k: "lohnkosten_rechnung",
      beschriftung: "Lohnkosten der Rechnung",
      anzeige: null,
      wert: "",
      feld: () => (
        <div>
          <p className="mb-a2 text-klein min-h-[20px]">Lohnkosten der Rechnung</p>
          <p className="zahlen">{betragEur(lage.summeCent)}</p>
          <p className="mt-a1 text-klein text-text/60">{satzZu("lohnkosten_je_position", {})}</p>
        </div>
      ),
    }] : []),
    /* "In welchem Monat bezahlt?" (ADR 0355, #1034, Server #1081). Die
       Monate, ihr Abrechnungszeitraum und der Grenzmonat kommen vom Server
       (`zahlungsfrage`); darunter steht der Zeitraum ausgeschrieben, ohne
       Objekt keiner. Im Grenzmonat fragt die Maske nach dem Tag. Wann die
       Angabe dasteht, sagt `bezahltZeileSichtbar` (#1034, #1076): nicht bei
       0,00 €, nicht beim Leistungsprinzip und nicht, wo der Server nicht
       fragt, ausser er bemaengelt gerade Monat, Jahr oder Datum. */
    ...(!bezahltZeileSichtbar({ leistung, bruttoCent, fehlerAmFeld: bezahltOffen, gestellt }) ? [] : [{
      k: "bezahlt",
      beschriftung: "Bezahlt",
      anzeige: null,
      wert: "",
      feld: () => (
        <div>
          {/* Ohne Monate vom Server (Nachbau, aelterer Stand) bleibt nur das
              Datum: eine Auswahl ohne Monate waere keine. */}
          {zahlungsfrage && zahlungsfrage.monate.length > 0 ? (
            <Liste
              beschriftung={ZAHLUNGSFRAGE_TEXT.frage}
              moeglichkeiten={monatsauswahl(zahlungsfrage, bezahltMonat)}
              value={bezahltMonat}
              onChange={(e) => {
                geaendert();
                const neuerMonat = e.target.value;
                setBezahltMonat(neuerMonat);
                /* Ein anderer Monat ersetzt einen Tag in einem anderen Monat,
                   wie am Server (#1191). Sonst ginge der alte Tag mit und
                   wuerde als Widerspruch abgewiesen. */
                if (neuerMonat !== "" && zahlungsdatum !== "" && zahlungsdatum.slice(0, 7) !== neuerMonat) setZahlungsdatum("");
              }}
              /* Der Zeitraum hinter dem Info-Knopf, nicht als Satz darunter
                 (Testlauf 2026-11-02, Notiz 17). */
              info={zeitraumJetzt ? `${ZAHLUNGSFRAGE_TEXT.info}\n\n${zeitraumSatz(zeitraumJetzt)}` : ZAHLUNGSFRAGE_TEXT.info}
            />
          ) : null}
          {imGrenzmonat ? (
            <p className="mt-a2 flex items-start gap-a2 text-klein text-taupe">
              <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
              <span>{ZAHLUNGSFRAGE_TEXT.grenzmonat}</span>
            </p>
          ) : null}
          {/* Der Monat zaehlt zu einem anderen Abrechnungsjahr als die
              Leistung: gesagt, nicht gesperrt (#1191). */}
          {anderesJahr ? (
            <p className="mt-a2 flex items-start gap-a2 text-klein text-taupe">
              <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
              <span>{anderesJahrSatz(anderesJahr)}</span>
            </p>
          ) : null}
          {/* Der Tag nur, wo er gebraucht wird (#1191): im Grenzmonat oder
              wenn schon einer steht. Bis zum 2026-10-16 stand das Feld immer
              da und wirkte wie eine Pflicht. */}
          {tagesfeldSichtbar({
            mitMonaten: Boolean(zahlungsfrage && zahlungsfrage.monate.length > 0),
            imGrenzmonat, gespeicherterTag: gespeicherteZahlung.zahlungsdatum, tag: zahlungsdatum,
          }) ? (
            <Feld
              className="mt-a2"
              /* Ohne "Genaues" und ohne "Freiwillig." (Issue #799, Notiz 13):
                 dass es freiwillig ist, sagt die fehlende Pflichtmarke, und
                 warum, sagt der Info-Knopf. */
              beschriftung="Zahlungsdatum"
              type="date"
              value={zahlungsdatum}
              onChange={(e) => { geaendert(); setZahlungsdatum(e.target.value); }}
              /* Ohne Objekt oder bei noch offenem Prinzip (ADR 0353) nennt der
                 Text keines. */
              info={abfluss ? ZAHLUNGSFRAGE_TEXT.datumInfoAbfluss : ZAHLUNGSFRAGE_TEXT.datumInfo}
            />
          ) : null}
          {/* Ohne Monatsauswahl gibt es keinen Info-Knopf: dann als Satz. */}
          {zeitraumJetzt && !(zahlungsfrage && zahlungsfrage.monate.length > 0) ? <p className="mt-a2 text-klein text-text/70">{zeitraumSatz(zeitraumJetzt)}</p> : null}
        </div>
      ),
    } satisfies Angabe]),
    /* Die Notiz nimmt keinen Platz, solange keine da ist. */
    notiz.trim() !== "" || geoeffnet.has("notiz")
      ? {
          k: "notiz",
          beschriftung: "Notiz",
          anzeige: null,
          wert: notiz,
          breit: true,
          feld: () => <Feld beschriftung="Notiz" value={notiz} onChange={(e) => { geaendert(); setNotiz(e.target.value); }} />,
        }
      : {
          k: "notiz",
          beschriftung: "Notiz",
          anzeige: null,
          wert: "",
          breit: true,
          feld: () => (
            <Textknopf className="self-start text-klein" onClick={() => oeffne("notiz")}>
              Notiz hinzufügen
            </Textknopf>
          ),
        },
  ];

  /* Eine Kostenart an einer Position setzen, wie die Kostenartwahl: mit der
     Vorbelegung des Schluessels, wenn sie eine Herkunft hat (ADR 0254); ein
     gesetzter Schluessel bleibt. Antwort, Satz der Lesung, Vorschlag „nicht
     umlegen“ und vorbelegte Anteile gehoeren zur alten Kostenart (Pruefung,
     Runde 6 und 7). Auch fuer den Vorschlag gleicher Positionen (#1192). */
  function kostenartSetzen(p: PositionForm, code: string) {
    const neuV = vorbelegungFuer(praxis, code);
    aenderePosition(p.schluessel, mitAnteilsvorlage(praxis, p, {
      ...beiKostenartwechsel(code),
      ...ohneVorbelegteAnteile(p),
      /* Vorbelegte Ausnahmen gehoeren zur alten Kostenart (ADR 0510). */
      ...(p.ohneVorjahr ? { ohne: undefined, ohneVorjahr: false } : {}),
      ...(p.umlageschluessel === "" && neuV ? { umlageschluessel: neuV.schluessel, einheit_id: neuV.einheit_id || p.einheit_id } : {}),
    }));
  }

  /* Eine Kostenart gewaehlt, aus der Liste oder ueber „Infrage kommen“: setzen
     und fuer die gleichen Positionen ohne Kostenart fragen, nie still setzen
     (#1192; die Kandidatenknoepfe seit der Durchsicht vom 2026-10-19). */
  function kostenartGewaehlt(p: PositionForm, i: number, code: string) {
    fasse(`position.${i + 1}.kostenart`);
    kostenartSetzen(p, code);
    const zeilen = alsEntwurf().positionen.map((z, idx) => (idx === i ? { ...z, kostenart_code: code || null } : z));
    const g = code ? gleicheZeilen(zeilen, i) : null;
    setGleichVorschlag(g ? { stelle: p.schluessel, code, aus: g.aus.map((x) => positionen[x].schluessel), betrag_cent: g.betrag_cent } : null);
  }

  /* Die Angaben einer Kostenposition: Kostenart, Betrag (nur beim
     Aufteilen, #584), Leistungszeitraum und Verteilung. */
  function positionsAngaben(p: PositionForm, i: number): Angabe[] {
    const nr = i + 1;
    const k = kostenart(p.kostenart_code);
    const v = vorbelegungFuer(praxis, p.kostenart_code);
    const vorschlag = katalogVorschlag(praxis, p.kostenart_code);
    const zeitraumText = p.von ? `${datum(p.von)}${p.bis && p.bis !== p.von ? ` – ${datum(p.bis)}` : ""}` : null;
    const verteilungInfo = [
      v ? v.satz : "Freiwillig. Die Abrechnung legt die Verteilerschlüssel gesammelt zur Durchsicht vor.",
      vorschlag && p.kostenart_code && p.umlageschluessel !== vorschlag ? "Der Vorschlag gilt, wenn im Mietvertrag nichts anderes vereinbart ist." : null,
    ].filter(Boolean).join(" ");
    /* Bis zum 2026-10-19 stand hier „… steht schon in Position N“. Bei neun
       gleichen Einsaetzen las man es neunmal; an seine Stelle tritt der
       Vorschlag fuer gleiche Positionen (Lasse, #1192, Notiz 12). */
    const vorschlagHier = gleichVorschlag?.stelle === p.schluessel && gleichVorschlag.code === p.kostenart_code ? gleichVorschlag : null;
    /* Im Infoknopf der Kostenart: woher sie klar kam (ADR 0517, ADR 0525), dann die
       Grundlage. Kein Satz unter dem Feld (Nico, 2026-11-17). */
    const kostenartInfo = [
      p.gemerkt && p.gemerkt.code === p.kostenart_code ? p.gemerkt.satz : null,
      p.vorjahr && p.vorjahr.code === p.kostenart_code ? p.vorjahr.satz : null,
      k?.rechtsgrundlage ? `Grundlage: ${k.rechtsgrundlage}` : null,
    ].filter(Boolean).join(" ") || undefined;
    const angaben: Angabe[] = [
      {
        k: `position.${nr}.kostenart`,
        beschriftung: "Kostenart",
        anzeige: k?.bezeichnung ?? null,
        wert: p.kostenart_code,
        /* Was nicht umgelegt wird, braucht keine Kostenart (ADR 0495). */
        pflicht: p.umlageschluessel !== "nicht_umlagefaehig",
        info: kostenartInfo,
        feld: (ton) => (
          /* Tippen statt scrollen (Issue #448). */
          <Kostenartwahl
            beschriftung="Kostenart"
            werte={p.kostenart_code ? [p.kostenart_code] : []}
            ton={ton}
            onAendern={(codes) => {
              /* Mit der Kostenart kommt die Vorbelegung des Schluessels,
                 wenn sie eine Herkunft hat (ADR 0254). Ein gesetzter
                 Schluessel bleibt. */
              kostenartGewaehlt(p, i, codes[0] ?? "");
            }}
            info={kostenartInfo}
          />
        ),
        /* Warum die Lesung keine Kostenart vorschlaegt, und welche infrage
           kommen (ADR 0214, Punkt 5; ADR 0261). Die Kandidaten sind Knoepfe:
           ein Klick setzt die Kostenart, nichts geschieht von selbst. */
        zusatz: vorschlagHier ? (
          <div className="mt-a2 flex flex-wrap items-center gap-x-a3 gap-y-a1 text-klein">
            {/* PLATZHALTER: Wortlaut der Meldungsdurchsicht (ADR 0334). */}
            <span>
              {vorschlagHier.aus.length === 1 ? "Auch für die andere Position" : `Auch für die ${vorschlagHier.aus.length} anderen Positionen`} über {betragEur(vorschlagHier.betrag_cent)}?
            </span>
            <Textknopf
              className="text-klein font-medium"
              onClick={() => {
                /* Nur, was noch passt (Pruefung zu #1192): die gewaehlte
                   Position traegt die Kostenart noch, die anderen haben
                   keine und denselben Betrag wie im Vorschlag. */
                if (p.kostenart_code === vorschlagHier.code) {
                  for (const sch of vorschlagHier.aus) {
                    const j = positionen.findIndex((x) => x.schluessel === sch);
                    const q = positionen[j];
                    if (q && !q.kostenart_code && centAusMitVorzeichen(q.betrag) === vorschlagHier.betrag_cent) {
                      fasse(`position.${j + 1}.kostenart`);
                      kostenartSetzen(q, vorschlagHier.code);
                    }
                  }
                }
                setGleichVorschlag(null);
              }}
            >
              Ja
            </Textknopf>
            <Textknopf className="text-klein text-text/60" onClick={() => setGleichVorschlag(null)}>Nein</Textknopf>
          </div>
        ) : p.warum && p.kostenart_code && zustandVon(`position.${nr}.kostenart`, p.kostenart_code) === "schwach" ? (
          /* Woher die vorgeschlagene Kostenart kommt (ADR 0475, 0476):
             Ueberschrift, Briefkopf, Ersatzteil. Solange sie unveraendert ist. */
          <p className="mt-a2 text-klein text-text/70">{p.warum}</p>
        ) : p.warum && !p.kostenart_code ? (
          <div className="mt-a2 flex items-start gap-a2 text-klein text-taupe">
            <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
            <div>
              <p>{p.warum}</p>
              {(p.kandidaten ?? []).length > 0 ? (
                <p className="mt-a1 flex flex-wrap items-center gap-a2">
                  <span>Infrage kommen:</span>
                  {(p.kandidaten ?? []).map((c) => (
                    <Textknopf
                      key={c}
                      className="text-klein"
                      onClick={() => kostenartGewaehlt(p, i, c)}
                    >
                      {kostenart(c)?.bezeichnung ?? c}
                    </Textknopf>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        ) : undefined,
      },
    ];
    /* Bei einer Kostenart ist ihr Betrag der Gesamtbetrag oben; ein zweites
       Feld dafuer gibt es nicht (#584). */
    if (!einzeln) {
      const cent = centAusMitVorzeichen(p.betrag);
      /* Eine Rabattzeile heisst so (#1092); Wortlaut Platzhalter. */
      const rabatt = Boolean(p.nachlass) || (cent !== null && cent < 0);
      angaben.push({
        k: `position.${nr}.betrag`,
        beschriftung: rabatt ? "Rabatt" : "Betrag",
        anzeige: p.betrag.trim() !== "" && cent != null ? betragEur(cent) : null,
        wert: p.betrag,
        pflicht: true,
        fehlerImFeld: true,
        feld: (ton, fehler) => (
          <Feld
            beschriftung={rabatt ? "Rabatt" : "Betrag"}
            fehler={fehler}
            inputMode="decimal"
            mitVorzeichen
            einheit="EUR"
            value={p.betrag}
            ton={ton}
            onChange={(e) => { aenderePosition(p.schluessel, { betrag: e.target.value }); fasse(`position.${nr}.betrag`); }}
            disabled={p.umlageschluessel === "externe_abrechnung"}
            /* Der Grund sichtbar am Feld, nicht hinter dem Info-Knopf: ein
               graues Feld ohne Satz verstand im Lauf niemand (#799, Notiz 25). */
            hilfe={p.umlageschluessel === "externe_abrechnung" ? "Ergibt sich aus den Beträgen je Einheit." : undefined}
          />
        ),
        /* Umgerechnet oder gezahlt (#1602); der Satz zum Zahlvermerk einmal,
           an der ersten Position, die ihn traegt. */
        zusatz: (() => {
          const erste = positionen.findIndex((x) => x.betragAus === "gezahlt" && betragUnveraendert(x));
          const saetze = betragssaetze(p, gezahlt, erste === i);
          return saetze.length > 0 ? (
            <div className="mt-a1 flex flex-col gap-a1 text-klein text-text/70">
              {saetze.map((t) => <p key={t}>{t}</p>)}
            </div>
          ) : undefined;
        })(),
      });
    }
    if (einzigeEinheit) {
      /* Haus mit einer Einheit (ADR 0496, #1646): eine Frage statt der
         Liste. „Nein“ ist nicht umlagefaehig, „Ja“ geht direkt auf die eine
         Einheit; an einer Kostenart mit Rueckfrage ist das zugleich deren
         Antwort, ein zweiter Kasten steht nicht da. */
      const rueckfrage = hatRueckfrage(p);
      /* Offen wie am Server (`klaerungsmaengel`): keine Antwort, und der
         Schluessel ist nicht schon „nicht umlagefaehig“. Ein vorbelegter
         Schluessel ist dann keine Antwort; gewaehlt ist nichts (#1724). */
      const offen = rueckfrage && p.klaerung_antwort === "" && p.umlageschluessel !== "nicht_umlagefaehig";
      const umlegen = offen ? null : umlegenWort(p.umlageschluessel);
      angaben.push({
        k: `position.${nr}.verteilung`,
        beschriftung: UMLEGEN_FRAGE,
        anzeige: umlegen,
        wert: p.umlageschluessel,
        pflicht: rueckfrage,
        info: rueckfrage ? k?.klaerungshinweis ?? undefined : undefined,
        offen,
        fehlerImFeld: true,
        /* Gelb mit „prüfen“, solange offen; nach der Absage rot mit dem Satz
           an der Frage (#1724, Notiz 16). */
        feld: (ton, fehler) => (
          <Radiogruppe beschriftung={UMLEGEN_FRAGE} nebeneinander ton={ton} fehler={fehler} pflicht={rueckfrage}
            info={rueckfrage ? k?.klaerungshinweis ?? undefined : undefined}>
            <Radio
              name={`umlegen-${p.schluessel}`}
              wert="ja"
              gewaehlt={umlegen === "Ja" ? "ja" : umlegen === "Nein" ? "nein" : ""}
              onWaehlen={() => { aenderePosition(p.schluessel, { umlageschluessel: "direktzuordnung", einheit_id: einzigeEinheit, ...(rueckfrage ? { klaerung_antwort: "umlagefaehig" as const } : {}) }); fasse(`position.${nr}.verteilung`); }}
              titel="Ja"
            />
            <Radio
              name={`umlegen-${p.schluessel}`}
              wert="nein"
              gewaehlt={umlegen === "Ja" ? "ja" : umlegen === "Nein" ? "nein" : ""}
              onWaehlen={() => { aenderePosition(p.schluessel, { umlageschluessel: "nicht_umlagefaehig", ...(rueckfrage ? { klaerung_antwort: "nicht_umlagefaehig" as const } : {}) }); fasse(`position.${nr}.verteilung`); }}
              titel="Nein"
            />
          </Radiogruppe>
        ),
      });
    } else angaben.push({
      k: `position.${nr}.verteilung`,
      beschriftung: "Wie wird verteilt?",
      anzeige: p.umlageschluessel ? schluesselWort(p.umlageschluessel) : null,
      wert: p.umlageschluessel,
      /* Vorbelegt mit Herkunft (ADR 0254) steht der Schluessel fertig da;
         der Satz dazu hinter dem Info-Knopf. */
      vorbelegt: v !== null && p.umlageschluessel === v.schluessel,
      info: verteilungInfo,
      fehlerImFeld: true,
      feld: (_ton, fehler) => (
        <Liste
          beschriftung="Wie wird verteilt?"
          fehler={fehler}
          moeglichkeiten={mitAnzahl(schluesselFuer(praxis, p.kostenart_code))}
          value={nachAnzahl(p) ? NACH_ANZAHL : p.umlageschluessel}
          anzeige={markeFuer(nachAnzahl(p) ? null : p.umlageschluessel) ?? (nachAnzahl(p) ? <Schluesselmarke schluessel="direktzuordnung" text={NACH_ANZAHL_WAHL} imFeld /> : undefined)}
          onChange={(e) => {
            if (e.target.value === NACH_ANZAHL) {
              /* Die gemerkten Anteile der Kostenart, wenn sie von Hand stammen,
                 sonst leere Felder. Anteile aus der eigenen Abrechnung sind
                 Betraege in Cent und keine Anzahl (ADR 0357; Nico, #1768). */
              const vorlage = praxis?.vorlagen?.find((x) => x.kostenart_code === p.kostenart_code)?.anteile ?? null;
              const vonHand = vorlage?.herkunft === "hand" ? vorlage : null;
              const behalten = p.anteile !== undefined && p.anteileHerkunft?.herkunft !== "abrechnung";
              aenderePosition(p.schluessel, mitAnteilsvorlage(praxis, p, {
                ...mitAntwort(p, "direktzuordnung"), einheit_id: "", nachAnzahl: true,
                anteile: behalten ? p.anteile : vonHand ? anteileAusVorlage(vonHand) : {},
                anteileHerkunft: behalten ? p.anteileHerkunft ?? null : vonHand,
              }));
            } else {
              aenderePosition(p.schluessel, mitAnteilsvorlage(praxis, p, {
                ...mitAntwort(p, e.target.value as PositionForm["umlageschluessel"]),
                /* Aus „Nach Anzahl“ zur Direktzuordnung: wieder eine Einheit. */
                ...(nachAnzahl(p) ? { anteile: undefined, anteileHerkunft: null, nachAnzahl: false } : {}),
              }));
            }
            fasse(`position.${nr}.verteilung`);
          }}
          /* Seit ADR 0254 (Issue #581) freiwillig. Der Katalog fuellt nie
             aus; er steht auf dem Knopf darunter (Lasses Entscheidung 2). */
          info={verteilungInfo}
        />
      ),
      zusatz: vorschlag && p.kostenart_code && p.umlageschluessel !== vorschlag ? (
        <Textknopf
          className="mt-a1 self-start text-klein"
          onClick={() => { aenderePosition(p.schluessel, mitAnteilsvorlage(praxis, p, mitAntwort(p, vorschlag))); fasse(`position.${nr}.verteilung`); }}
        >
          {vorschlagsknopf(vorschlag)}
        </Textknopf>
      ) : undefined,
    });
    angaben.push({
      k: `position.${nr}.zeitraum`,
      beschriftung: "Leistungszeitraum",
      anzeige: zeitraumText,
      wert: p.von,
      pflicht: true,
      breit: !fertig({ k: `position.${nr}.zeitraum`, beschriftung: "", anzeige: zeitraumText, wert: p.von, feld: () => null }),
      info: "Der Zeitraum, für den der Betrag gilt, nicht der Tag, an dem die Rechnung kam. Er entscheidet mit, in welches Abrechnungsjahr die Zeile fällt.",
      /* Der Satz steht am ersten der beiden Felder; er nennt selbst, was
         nicht stimmt. */
      fehlerImFeld: true,
      feld: (ton, fehler) => (p.bis === "" || p.bis === p.von) && !zeitraumAuf.has(p.schluessel) ? (
        /* Ein Tag: ein Feld „Leistungstag“, und daneben der Weg zum
           Zeitraum (Lasse, #1607, Frage 15). Gespeichert wird wie bisher,
           „bis“ folgt „von“. */
        <div className="flex flex-wrap items-end gap-x-a4 gap-y-a1">
          <Feld className="min-w-[11.5rem] flex-1" beschriftung="Leistungstag" type="date" value={p.von} ton={ton} fehler={fehler}
            onChange={(e) => { aenderePosition(p.schluessel, { von: e.target.value, ...bisNachVon(p, e.target.value) }); fasse(`position.${nr}.zeitraum`); }}
            info="Der Tag, an dem die Leistung erbracht wurde, nicht der Tag, an dem die Rechnung kam. Er entscheidet mit, in welches Abrechnungsjahr die Zeile fällt." />
          <Textknopf className="mb-a2 text-klein" onClick={() => setZeitraumAuf((x) => new Set(x).add(p.schluessel))}>
            Zeitraum angeben
          </Textknopf>
        </div>
      ) : (
        /* Nebeneinander, solange jedes Feld ein ganzes Datum fasst; sonst
           untereinander (Issue #427). */
        <div className="grid gap-a4 grid-cols-[repeat(auto-fit,minmax(11.5rem,1fr))]">
          <Feld beschriftung="Leistung von" type="date" value={p.von} ton={ton} fehler={fehler}
            onChange={(e) => { aenderePosition(p.schluessel, { von: e.target.value, ...bisNachVon(p, e.target.value) }); fasse(`position.${nr}.zeitraum`); }}
            info="Der Zeitraum, für den der Betrag gilt, nicht der Tag, an dem die Rechnung kam. Er entscheidet mit, in welches Abrechnungsjahr die Zeile fällt." />
          {/* „leer lassen, wenn ein Tag“ sichtbar am Feld, und der Kalender
              öffnet ab „von“ (Lasse, #1039, Frage 21). */}
          <Feld beschriftung="bis" type="date" value={p.bis} ton={ton} min={p.von || undefined}
            onChange={(e) => { aenderePosition(p.schluessel, { bis: e.target.value }); fasse(`position.${nr}.zeitraum`); }} />
        </div>
      ),
    });
    /* Die Lohnkosten nach § 35a (ADR 0379): steht ein Betrag, oder ist die
       Kostenart eine, auf deren Rechnungen sie ueblich sind. Freiwillig. */
    const lohnText = (p.lohnkosten ?? "").trim();
    if (lage.art === "rechnung") {
      /* Eine Kostenart (#1193): eingetragen wird im Kopf, hier steht nur,
         was der Kern davon auf diese Position verteilt. */
      const anteil = lage.jePosition ? lage.jePosition[p.schluessel] ?? null : lohnkostenCent(p);
      /* Bei nur einer Position stuende hier dasselbe wie im Kopf. */
      if (positionen.length > 1 && anteil != null && anteil > 0) {
        angaben.push({
          k: `position.${nr}.lohnkosten`,
          beschriftung: "Lohnkosten",
          anzeige: null,
          wert: "",
          feld: () => <p className="text-klein text-text/60">davon Lohnkosten {betragEur(anteil)}</p>,
        });
      }
    } else if (lohnText !== "" || LOHNKOSTEN_UEBLICH.has(p.kostenart_code)) {
      const lohnCent = centAus(lohnText);
      angaben.push({
        k: `position.${nr}.lohnkosten`,
        beschriftung: "Lohnkosten",
        anzeige: lohnText !== "" && lohnCent != null ? betragEur(lohnCent) : null,
        wert: p.lohnkosten ?? "",
        info: "Nur, was die Rechnung als Lohnkosten nennt. Der Mieter bekommt seinen Anteil daran auf einer eigenen Seite der Abrechnung.",
        fehlerImFeld: true,
        feld: (ton, fehler) => (
          <Feld
            beschriftung="Lohnkosten"
            fehler={fehler ?? (lohnText !== "" && lohnCent == null ? "Kein Betrag in Euro." : undefined)}
            inputMode="decimal"
            einheit="EUR"
            value={p.lohnkosten ?? ""}
            ton={ton}
            onChange={(e) => { aenderePosition(p.schluessel, { lohnkosten: e.target.value }); fasse(`position.${nr}.lohnkosten`); }}
          />
        ),
      });
    }
    return angaben;
  }

  /* Die Lohnkosten nach § 35a, wie der Messdienst sie ausweist (#1172): je
     Wohnung und Kostenposition, einmal je Rechnung. Was nicht klar gelesen
     ist, traegt eine Wahl fuer Wohnung und Art; der Betrag steht, wie
     gelesen. Ein klarer Eintrag braucht keinen Klick (Regel 9). */
  function messdienstAbschnitt() {
    const liste = messdienstlohn;
    if (!liste || liste.length === 0) return null;
    const setze = (i: number, teil: Partial<LohnkostenDesMessdienstesEntwurf>) => {
      geaendert();
      setMessdienstlohn((ls) => (ls ? ls.map((x, j) => (j === i ? { ...x, ...teil } : x)) : ls));
    };
    const wohnungen = einheiten.map((e, ei) => ({ wert: e.id, text: einheitWahltext(e, ei + 1) }));
    const ganz = maengel.amFeld["messdienstlohn"] ?? [];
    return (
      <div className="@container mt-a5 border-t border-beige-32 pt-a3">
        <p className="text-fliess font-medium">Lohnkosten nach § 35a, wie der Messdienst sie ausweist</p>
        <ul className="mt-a2 flex flex-col">
          {liste.map((l, i) => {
            const klar = messdienstlohnKlar(l);
            const fehler = maengel.amFeld[`messdienstlohn.${i + 1}`] ?? [];
            const wohnung = wohnungen.find((w) => w.wert === l.einheit_id)?.text ?? l.einheit_bezeichnung ?? null;
            return (
              <li key={i} className="grid gap-a2 border-t border-beige-32 py-a2 first:border-t-0 @[34rem]:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_minmax(0,9rem)_6rem] @[34rem]:items-center">
                {klar ? (
                  <span className="min-w-0 [overflow-wrap:anywhere]">{wohnung}</span>
                ) : (
                  <div className="min-w-0">
                    <Liste
                      beschriftung="Einheit"
                      beschriftungVersteckt
                      ton={l.einheit_id ? undefined : "pruefen"}
                      moeglichkeiten={[{ wert: "", text: "Einheit wählen" }, ...wohnungen]}
                      value={l.einheit_id ?? ""}
                      onChange={(e) => setze(i, { einheit_id: e.target.value || null })}
                    />
                    {/* Wie die Abrechnung sie nennt, wenn sie keiner Einheit sicher zuzuordnen war. */}
                    {l.einheit_bezeichnung ? <span className="mt-a1 block text-klein text-text/60 [overflow-wrap:anywhere]">laut Abrechnung „{l.einheit_bezeichnung}“</span> : null}
                  </div>
                )}
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {l.bezeichnung ?? "—"}
                  {l.nutzung_von && l.nutzung_bis ? <span className="block text-klein text-text/60">{datum(l.nutzung_von)} – {datum(l.nutzung_bis)}</span> : null}
                </span>
                {klar && l.art ? (
                  <span>{LOHNART_TEXT[l.art]}</span>
                ) : (
                  <Liste
                    beschriftung="Art"
                    beschriftungVersteckt
                    ton={l.art ? undefined : "pruefen"}
                    moeglichkeiten={[{ wert: "", text: "Art wählen" }, { wert: "haushaltsnah", text: LOHNART_TEXT.haushaltsnah }, { wert: "handwerk", text: LOHNART_TEXT.handwerk }]}
                    value={l.art ?? ""}
                    onChange={(e) => setze(i, { art: e.target.value === "haushaltsnah" || e.target.value === "handwerk" ? e.target.value : null })}
                  />
                )}
                <span className="zahlen @[34rem]:text-right">{betragEur(l.anteil_cent)}</span>
                {fehler.length > 0 ? <p className="text-klein text-red @[34rem]:col-span-4">{fehler.join(" ")}</p> : null}
              </li>
            );
          })}
        </ul>
        {ganz.length > 0 ? <p className="mt-a2 text-klein text-red">{ganz.join(" ")}</p> : null}
      </div>
    );
  }

  /* Ob eine Position als eine Zeile stehen darf (#1168, Variante B): jede
     Angabe ist fertig, oder leer und freiwillig ohne Marke; kein Mangel an
     der Zeile, keine Rueckfrage zur Umlegbarkeit, keine Abweichung von der
     Praxis und keine Messdienstabrechnung mit Betraegen je Einheit. Sonst
     steht sie wie bisher als Karte da, mit allem, was zu pruefen ist. */
  function positionKlar(p: PositionForm, i: number): boolean {
    if (einzeln || positionen.length < 2 || offenePositionen.has(p.schluessel) || angefuegt.has(p.schluessel)) return false;
    /* Nicht als Zeile (Pruefung zu #1168): eine eingeklappte Zeile „nicht
       umlegbar laut Abrechnung“ hat ihre eigene Darstellung; eine
       Direktzuordnung traegt Einheit und Anteile unter der Karte; ein Rabatt
       braucht seine Beschriftung. */
    if (p.eingeklappt || p.nachlass) return false;
    /* Ein Erklaersatz zur Zeile (Rauchwarnmelder, #1603) und die
       Einzelzeilen einer Handwerkerrechnung (#1600) stehen an der Karte. */
    if ((p.hinweise ?? []).length > 0 || (p.einzelzeilen ?? []).length > 0) return false;
    /* Der Satz zum Mietvertrag steht an der Karte (ADR 0482). */
    if (p.vertragslage && p.vertragslage.kostenart_code === p.kostenart_code) return false;
    if (p.umlageschluessel === "externe_abrechnung" || p.umlageschluessel === "direktzuordnung") return false;
    if (maengelDerZeile(p.schluessel).length > 0) return false;
    const k = kostenart(p.kostenart_code);
    if (!k || k.umlagefaehigkeit === "klaerung_erforderlich") return false;
    const g = geltendAus(praxis, p.kostenart_code);
    if (g !== null && p.umlageschluessel !== "" && p.umlageschluessel !== g.schluessel) return false;
    return positionsAngaben(p, i).every((a) => fertig(a) || (a.anzeige === null && !a.pflicht && !markiert(a)));
  }
  /* Wodurch Positionen „gleich“ sind: Kostenart, Betrag und Verteilung, wie
     sie dastehen. Verglichen wird Text, gerechnet nichts. */
  const gleichSchluessel = (p: PositionForm) => `${p.kostenart_code}|${p.betrag.trim()}|${p.umlageschluessel}|${p.einheit_id}`;
  function angabeVon(p: PositionForm, i: number, endung: string): string | null {
    return positionsAngaben(p, i).find((a) => a.k.endsWith(`.${endung}`))?.anzeige ?? null;
  }
  /* Eine klar gelesene Position als Zeile: Kostenart, Zeitraum, Verteilung,
     Betrag und der Stift, der sie als Karte oeffnet (#1168). */
  function positionszeile(p: PositionForm, i: number, eingerueckt = false) {
    return (
      /* Zwei Zeilen statt fuenf Spalten: neben dem Blatt ist die Spalte
         schmal, und einzeilig wurde alles abgeschnitten (Nachbau,
         2026-10-29). Oben Kostenart und Betrag, darunter klein Zeitraum und
         Verteilung. */
      <div key={p.schluessel} className={`flex items-center gap-a3 border-t border-beige-16 py-a2 ${eingerueckt ? "pl-a4" : ""}`}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-klein">{angabeVon(p, i, "kostenart") ?? "—"}</p>
          <p className="truncate text-klein text-text/60 zahlen">{[angabeVon(p, i, "zeitraum"), angabeVon(p, i, "verteilung")].filter(Boolean).join(" · ") || "—"}</p>
        </div>
        <span className="shrink-0 text-klein zahlen">{angabeVon(p, i, "betrag") ?? "—"}</span>
        <Iconknopf beschriftung={`${kartenname(p, i + 1)} bearbeiten`} onClick={() => setOffenePositionen((s) => new Set(s).add(p.schluessel))}>
          <IconStift groesse={16} />
        </Iconknopf>
      </div>
    );
  }

  /* Einmal je Zeichnen, nicht je Position und Gruppe (Pruefung zu #1168). */
  const klarePositionen = positionen.map((p, i) => positionKlar(p, i));

  /* Was unter den Angaben einer Position steht, wenn es etwas zu sagen
     gibt: Rueckfrage, Einheit, Betraege je Einheit, Warnungen, Maengel. */
  function positionsZusatz(p: PositionForm) {
    const k = kostenart(p.kostenart_code);
    const g = geltendAus(praxis, p.kostenart_code);
    const weichtAb = g !== null && p.umlageschluessel !== "" && p.umlageschluessel !== g.schluessel;
    const eigeneMaengel = maengelDerZeile(p.schluessel);
    return (
      <>
        {/* Was der Messdienst keiner Einheit sicher zuordnen liess, und Saetze
            zur Zuordnung (ADR 0301, #685): die Betraege je Einheit gehen
            erst auf, wenn diese Zeilen zugeordnet sind. Zur Kenntnis. */}
        {p.umlageschluessel === "externe_abrechnung" && ((p.offen ?? []).length > 0 || (p.hinweise ?? []).length > 0) ? (
          <div className="mt-a3 flex flex-col gap-a1 text-klein">
            {(p.offen ?? []).length > 0 ? (
              <>
                {/* Seit dem 2026-10-13 je Zeile eine Auswahl (#927): wer die
                    Einheit waehlt, traegt den Betrag dort ein und gibt die
                    Bezeichnung der Zeile mit, aus der der Server die Nummer
                    des Messdienstes macht. Vorher tippte der Vermieter den
                    Betrag oben ab, und die Bezeichnung ging verloren. Zur
                    Wahl stehen nur Einheiten ohne Betrag: zusammengerechnet
                    wird hier nichts. */}
                <p className="text-taupe">Keiner Einheit sicher zugeordnet. Wählen Sie je Zeile die Einheit.</p>
                <ul className="flex flex-col gap-a2 text-text/70">
                  {(p.offen ?? []).map((o, j) => (
                    <li key={`${o.bezeichnung}-${j}`} className="flex flex-wrap items-end justify-between gap-a3">
                      <span className="flex min-w-0 flex-1 justify-between gap-a3">
                        <span>{o.bezeichnung}</span>
                        <span className="zahlen">{betragEur(o.betrag_cent)}</span>
                      </span>
                      <Liste
                        className="w-[14rem]"
                        beschriftung={`Einheit für ${o.bezeichnung}`}
                        value=""
                        moeglichkeiten={[
                          { wert: "", text: "Einheit wählen" },
                          ...einheiten
                            .map((e, ei) => ({ e, text: einheitWahltext(e, ei + 1, werAmLeistungstag(e, p)) }))
                            .filter(({ e }) => (p.betraege_je_einheit[e.id] ?? "").trim() === "" && !p.je_mieter?.[e.id])
                            .map(({ e, text }) => ({ wert: e.id, text })),
                        ]}
                        onChange={(ev) => {
                          const id = ev.target.value;
                          if (!id) return;
                          aenderePosition(p.schluessel, {
                            betraege_je_einheit: { ...p.betraege_je_einheit, [id]: betrag(o.betrag_cent) },
                            bezeichnungen: { ...(p.bezeichnungen ?? {}), [id]: o.bezeichnung },
                            offen: (p.offen ?? []).filter((_, x) => x !== j),
                          });
                        }}
                      />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {(p.hinweise ?? []).map((h, j) => <p key={j} className="text-text/70">{h}</p>)}
          </div>
        ) : null}
        {/* Saetze zur Zeile an einer Rechnung (#1603), etwa zum Ersatz
            eines Rauchwarnmelders. Zur Kenntnis, auch an einer klaren Karte. */}
        {p.umlageschluessel !== "externe_abrechnung" && (p.hinweise ?? []).length > 0 ? (
          <div className="mt-a3 flex items-start gap-a2 text-klein text-text/70">
            <IconDreieck groesse={16} className="mt-[1px] shrink-0 text-taupe" />
            <div className="flex flex-col gap-a1">
              {(p.hinweise ?? []).map((h, j) => <p key={j}>{h}</p>)}
            </div>
          </div>
        ) : null}
        {/* Eine Frage je Zeile (ADR 0495, Punkt 3; #1645): nicht bei „nicht
            umlagefaehig“ (der Server setzt die Antwort selbst) und nicht, wo
            der Server die Rueckfrage an diesem Beleg erlaesst. Der Erklaersatz
            steht im Infoknopf (ADR 0474). */}
        {k?.umlagefaehigkeit === "klaerung_erforderlich" && !einzigeEinheit
          && p.umlageschluessel !== "nicht_umlagefaehig" && !rueckfrageErlassen.includes(p.kostenart_code) ? (
          <Hinweis
            art={p.vertragslage?.vorschlag && p.vertragslage.kostenart_code === p.kostenart_code ? "neutral" : "pruefen"}
            titel={<span className="inline-flex items-center gap-a2">{satzZu("umlegbar_frage", {})}{k.klaerungshinweis ? <Info beschriftung="Warum diese Frage?" text={k.klaerungshinweis} /> : null}</span>}
            className="mt-a3"
          >
            {/* Der Vorschlag „nicht umlegen“ (ADR 0360, #858): Satz und Betraege
                vom Server. Der Knopf setzt in der Maske die Antwort und den
                Schluessel „nicht umlagefaehig“, wie `mitAntwort`: ein
                verteilender Schluessel neben dieser Antwort waere beim
                Bestaetigen ein Mangel (Pruefung, Befund 6). Bestaetigt wird
                weiter mit dem Uebernehmen (ADR 0317). Ist beides schon
                gesetzt, steht nur der Satz. */}
            {p.nichtUmlegen ? (
              <div className="mt-a2 flex flex-wrap items-center justify-between gap-a3">
                <p className="min-w-0 flex-1 text-klein">{p.nichtUmlegen.satz}</p>
                {/* Der Kasten steht nur ohne „nicht umlagefaehig“ (#1645); der
                    Knopf setzt es, und der Kasten geht. */}
                <Knopf art="sekundaer" groesse="klein" onClick={() => aenderePosition(p.schluessel, mitAntwort(p, "nicht_umlagefaehig"))}>
                  Nicht umlegen
                </Knopf>
              </div>
            ) : null}
            <Radiogruppe beschriftung="Ihre Antwort" nebeneinander className={p.nichtUmlegen ? "mt-a2" : ""}>
              <Radio
                name={`klaerung-${p.schluessel}`}
                wert="umlagefaehig"
                gewaehlt={p.klaerung_antwort}
                onWaehlen={() => aenderePosition(p.schluessel, { klaerung_antwort: "umlagefaehig" })}
                titel="Ja"
              />
              <Radio
                name={`klaerung-${p.schluessel}`}
                wert="nicht_umlagefaehig"
                gewaehlt={p.klaerung_antwort}
                onWaehlen={() => aenderePosition(p.schluessel, { klaerung_antwort: "nicht_umlagefaehig" })}
                titel="Nein"
              />
            </Radiogruppe>
          </Hinweis>
        ) : null}
        {/* Umlegbar laut Mietvertrag (ADR 0482, #1604): Satz und Ausgaenge vom
            Server. Die Antwort auf die Frage setzt Schluessel und Antwort der
            Rueckfrage, wie der Server sie mitgegeben hat. Seit #1645 steht der
            Kasten unter der Rueckfrage und erst nach ihrem „Ja“, nie bei
            „nicht umlagefaehig“ (ADR 0495, Punkt 3): nie zwei Fragen
            zugleich an einer Zeile. */}
        {p.vertragslage && p.vertragslage.kostenart_code === p.kostenart_code && vertragsfrageSichtbar(p, p.vertragslage) && belegId && !einzigeEinheit ? (
          <Vertragslagehinweis
            lage={p.vertragslage}
            className="mt-a3"
            antworte={async (umlegen) => (await api().vertragsfrageBeantworten(belegId, {
              position: {
                kostenart_code: p.kostenart_code,
                umlageschluessel: p.umlageschluessel || null,
                einheit_id: p.umlageschluessel === "direktzuordnung" ? p.einheit_id || null : null,
                leistungszeitraum_von: p.von || null,
                leistungszeitraum_bis: p.bis || null,
                klaerung_antwort: p.klaerung_antwort || null,
              },
              umlegen,
              ...(objektId ? { objekt_id: objektId } : {}),
            })).ausgang}
            onAusgang={(a) => aenderePosition(p.schluessel, {
              umlageschluessel: a.umlageschluessel ?? "",
              ...(a.klaerung_antwort ? { klaerung_antwort: a.klaerung_antwort } : {}),
              vertragslage: { ...p.vertragslage!, satz: a.satz, vorschlag: a, frage: undefined },
            })}
          />
        ) : null}

        {/* Bei Miteigentumsanteilen der Satz zur Spalte „Ihr Anteil“
            (ADR 0230, Issue #505): uebernommen wird der Anteil, nicht der
            Betrag fuer das ganze Haus. */}
        {p.umlageschluessel === "miteigentumsanteile" ? (
          <p className="mt-a2 flex items-start gap-a2 text-klein text-taupe">
            <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
            <span>{SCHLUESSEL_HILFE.miteigentumsanteile}</span>
          </p>
        ) : null}

        {/* Der Widerspruch aus ADR 0146, Offene Punkte: genannt, nicht
            gesperrt. */}
        {weichtAb && g ? (
          <p className="mt-a2 flex items-start gap-a2 text-klein text-taupe">
            <IconDreieck groesse={16} className="mt-[1px] shrink-0" />
            <span>{abweichungsSatz(g)}</span>
          </p>
        ) : null}
        {/* Der Verweis sagt, wohin er fuehrt (#1653, Punkt 2): in die
            Abrechnung, aus der die Praxis stammt. Aus dem Katalog oder von
            Hand gewaehlt gibt es kein Dokument dazu und keinen Verweis. */}
        {g?.quelleBelegId && (g.herkunft === "eigene_abrechnung" || g.herkunft === "vorjahr") ? (
          <Textverweis href={`/dokumente/${encodeURIComponent(g.quelleBelegId)}`} neuerTab className="mt-a1 inline-block text-klein">
            {g.herkunft === "vorjahr" ? "In der Abrechnung des Vorjahres nachsehen" : "In der Abrechnung nachsehen"}
          </Textverweis>
        ) : null}

        {/* Einheiten herausnehmen (ADR 0510, #1763), bei einem Schluessel nach
            einer Groesse und mehr als einer Einheit. Garagen zaehlen ohnehin
            nicht (ADR 0346). Gerechnet wird am Server. */}
        {MIT_AUSNAHME.has(p.umlageschluessel) && mitAnteil.size > 1 ? (
          <Herausnehmen mitAuswahl={(p.ohne ?? []).length > 0}>
            <div className="mt-a1 grid gap-x-a4 tablet:grid-cols-2">
              {einheiten.map((e, ei) => ({ e, name: einheitWahltext(e, ei + 1, werAmLeistungstag(e, p)) }))
                .filter(({ e }) => mitAnteil.has(e.id))
                .map(({ e, name }) => {
                  const raus = (p.ohne ?? []).includes(e.id);
                  /* Mindestens eine Einheit bleibt (wie der Server, `ohne_einheiten_alle`). */
                  const letzte = !raus && [...mitAnteil].filter((id) => !(p.ohne ?? []).includes(id)).length <= 1;
                  return (
                    <Kontrollkaestchen
                      key={e.id}
                      beschriftung={name}
                      checked={raus}
                      disabled={letzte}
                      onChange={(ev) => aenderePosition(p.schluessel, {
                        ohne: ev.target.checked
                          ? [...new Set([...(p.ohne ?? []), e.id])].sort()
                          : (p.ohne ?? []).filter((id) => id !== e.id),
                        ohneVorjahr: false,
                      })}
                    />
                  );
                })}
            </div>
          </Herausnehmen>
        ) : null}

        {/* Eine Einheit, oder mehrere mit ihren Anteilen (ADR 0357, #864). Die
            Anteile stehen still vorbelegt, mit ihrer Herkunft als Satz, und
            lassen sich aendern; einzeln bestaetigt wird nichts. Garagen
            tragen keinen Anteil. Gerechnet wird am Server. */}
        {p.umlageschluessel === "direktzuordnung" ? (() => {
          const vorlage = praxis?.vorlagen?.find((x) => x.kostenart_code === p.kostenart_code)?.anteile ?? null;
          return (
            <>
              {nachAnzahl(p) ? null : <Liste
                className="mt-a3"
                beschriftung="Welche Einheit"
                moeglichkeiten={[
                  { wert: "", text: "Einheit wählen" },
                  /* „Name (Lage)“ (#1601): der Mieter, den das Dokument nennt, und die Lage dazu. */
                  ...einheiten.map((e, ei) => ({ wert: e.id, text: einheitWahltext(e, ei + 1, werAmLeistungstag(e, p)) })),
                  { wert: MEHRERE_EINHEITEN, text: ANTEILE_TEXT.mehrere },
                ]}
                value={p.anteile ? MEHRERE_EINHEITEN : p.einheit_id}
                onChange={(e) => aenderePosition(p.schluessel, e.target.value === MEHRERE_EINHEITEN
                  ? {
                    einheit_id: "",
                    /* Aus der Vorlage, sonst die bisher gewaehlte Einheit mit 1. */
                    /* Die bisherige Einheit nur, wenn sie ein Feld hat: keine Garage. */
                    anteile: vorlage ? anteileAusVorlage(vorlage) : mitAnteil.has(p.einheit_id) ? { [p.einheit_id]: "1" } : {},
                    anteileHerkunft: vorlage,
                    nachAnzahl: false,
                  }
                  : { einheit_id: e.target.value, anteile: undefined, anteileHerkunft: null, nachAnzahl: false })}
              />}
              {p.anteile ? (
                <div className="mt-a3">
                  {/* Was gezaehlt wird (ADR 0510); freiwillig, das Dokument nennt es.
                      Nur „Nach Anzahl“, nicht bei Betraegen aus der Abrechnung. */}
                  {nachAnzahl(p) ? <Feld
                    className="mb-a3"
                    beschriftung={ANZAHL_BEZEICHNUNG}
                    info={ANZAHL_BEZEICHNUNG_INFO}
                    maxLength={60}
                    value={p.anzahlBezeichnung ?? ""}
                    onChange={(ev) => aenderePosition(p.schluessel, { anzahlBezeichnung: ev.target.value })}
                  /> : null}
                  <p className="text-klein font-medium">{ANTEILE_TEXT.ueberschrift}</p>
                  <p className="mt-a1 text-klein text-text/70">
                    {p.anteileHerkunft ? anteilHerkunftSatz(p.anteileHerkunft) : ANTEILE_TEXT.ohneVorlage}
                  </p>
                  <div className="mt-a2 grid gap-a3 tablet:grid-cols-2">
                    {einheiten.map((e, ei) => ({ e, name: einheitWahltext(e, ei + 1, werAmLeistungstag(e, p)) }))
                      .filter(({ e }) => mitAnteil.has(e.id))
                      .map(({ e, name }) => (
                        <Feld
                          key={e.id}
                          beschriftung={name}
                          inputMode="numeric"
                          value={p.anteile?.[e.id] ?? ""}
                          onChange={(ev) => aenderePosition(p.schluessel, {
                            anteile: { ...p.anteile, [e.id]: ev.target.value },
                            anteileHerkunft: null,
                          })}
                        />
                      ))}
                  </div>
                </div>
              ) : null}
            </>
          );
        })() : null}

        {p.umlageschluessel === "externe_abrechnung" ? (
          /* Eigene Ueberschrift und Spalten nach der Breite der Karte, nicht
             des Bildschirms: neben dem Blatt war die Spalte zu schmal, und
             die Betraege wurden abgeschnitten (#1039, Punkt 6). */
          <div className="@container mt-a4 border-t border-beige-32 pt-a3">
            <p className="text-fliess font-medium">Beträge je Einheit, wie der Messdienst sie ausweist</p>
            <div className="mt-a2 grid gap-a3 @[34rem]:grid-cols-2">
              {einheiten.map((e, ei) => {
                const name = einheitWahltext(e, ei + 1, werAmLeistungstag(e, p));
                /* Hat die Einheit im Leistungszeitraum mehr als ein
                   Mietverhaeltnis, laesst sich je Mieter eintragen (ADR 0291,
                   #668). Die Zeitraeume je Mieter, auf den der Zeile
                   beschnitten, kommen aus dem Kern, dieselbe Regel wie am
                   Server (#1178, Punkt 5); bis zum 2026-10-21 schnitt die
                   Maske selbst zu. */
                const mvs = zeitraeumeJeMieter(e.mietverhaeltnisse, { von: p.von, bis: p.bis });
                const getrennt = p.je_mieter?.[e.id];
                return (
                  <div key={e.id} className={"min-w-0" + (mvs.length >= 2 ? " @[34rem]:col-span-2" : "")}>
                    {getrennt ? (
                      <>
                        <p className="text-klein">{name}</p>
                        <div className="mt-a1 grid gap-a3 @[34rem]:grid-cols-2">
                          {getrennt.map((z, zi) => {
                            const zr = mvs.find((m) => m.von === z.von);
                            const mv = zr ? e.mietverhaeltnisse.find((m) => m.id === zr.mietverhaeltnis_id) : undefined;
                            const mieter = mv ? `${mv.hauptmieter.vorname} ${mv.hauptmieter.nachname}`.trim() : "";
                            return (
                              <Fragment key={`${z.von}-${z.bis}`}>
                                {einheitsfeld(
                                  `einheitsbetrag:${p.schluessel}:${e.id}:${z.von}`,
                                  `${mieter ? `${mieter}, ` : ""}${datum(z.von)} – ${datum(z.bis)}`,
                                  z.text,
                                  z.lesung,
                                  (t) => aenderePosition(p.schluessel, {
                                    je_mieter: { ...p.je_mieter, [e.id]: getrennt.map((y, yi) => (yi === zi ? { ...y, text: t } : y)) },
                                  }),
                                )}
                              </Fragment>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      einheitsfeld(
                        `einheitsbetrag:${p.schluessel}:${e.id}`,
                        name,
                        p.betraege_je_einheit[e.id] ?? "",
                        p.lesungen?.[e.id],
                        (t) => aenderePosition(p.schluessel, { betraege_je_einheit: { ...p.betraege_je_einheit, [e.id]: t } }),
                      )
                    )}
                    {mvs.length >= 2 ? (
                      <Kontrollkaestchen
                        className="mt-a1"
                        beschriftung="Der Messdienst weist je Mieter aus"
                        checked={Boolean(getrennt)}
                        onChange={(ev) => {
                          const neu = { ...(p.je_mieter ?? {}) };
                          if (ev.target.checked) {
                            neu[e.id] = mvs.map((m) => ({ von: m.von, bis: m.bis, text: "" }));
                          } else {
                            delete neu[e.id];
                          }
                          aenderePosition(p.schluessel, { je_mieter: Object.keys(neu).length > 0 ? neu : undefined });
                        }}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Was der Server an dieser Position bemaengelt (#580). */}
        {eigeneMaengel.length > 0 ? (
          <ul className="mt-a3 text-klein text-red">
            {eigeneMaengel.map((m) => <li key={m}>{m}</li>)}
          </ul>
        ) : null}
      </>
    );
  }

  const alleAngaben = [...kopfAngaben, ...(bruttoCent === 0 ? [] : positionen.flatMap((p, i) => positionsAngaben(p, i)))];
  /* Was noch „prüfen“ traegt: eine gelesene Angabe mit Wert, die nicht klar
     ist. Seit ADR 0477 fragt das Uebernehmen dazu nicht mehr nach. Leere Pflichtangaben stehen unter
     "Noch offen" und haelt der Server ohnehin auf. */
  const zuPruefen = alleAngaben.filter((a) => markiert(a) && a.wert.trim() !== "").length;
  const allesKlar = gelesen && offen.length === 0 && alleAngaben.every((a) => !markiert(a));

  /* --- Die Pruefkarten am Handy (ADR 0470) ------------------------------- */
  const unsichere = alleAngaben.filter((a) => !fertig(a) && (markiert(a) || nichtGelesen(a) || Boolean(satzAm(a.k))));
  /* Die Stelle auf dem Blatt zu einer Angabe, wie `verbunden` und
     `positionsstelle` sie finden; null, wo es keine gibt. */
  function stelleVon(k: string): string | null {
    const teil = /^position\.(\d+)\.(kostenart|betrag)$/.exec(k);
    const s = teil ? positionen[Number(teil[1]) - 1]?.fundstelle ?? null : k;
    return s && rahmen.some((r) => r.schluessel === s) ? s : null;
  }
  /* Einmal festhalten, im Zeichnen und nicht in einem Effekt: so steht die
     erste Karte schon beim ersten Bild nach der Lesung da. */
  if (karten === null && handy && gelesen && (fundstellenDa || !mitDatei) && !(uebersichtMoeglich && !bearbeiten)) {
    setKarten(unsichere.map((a) => a.k));
    setAktiverRahmen(unsichere[0] ? stelleVon(unsichere[0].k) : null);
  }
  const kartenAktiv = handy && !kartenFertig && karten !== null && karten.length > 0 && !(uebersichtMoeglich && !bearbeiten);
  /* Eine Karte ist offen, solange ihre Angabe nicht fertig ist: weder mit
     „Stimmt“ bestaetigt noch in der ganzen Liste bearbeitet. */
  const karteOffen = (k: string) => {
    const a = alleAngaben.find((x) => x.k === k);
    return a !== undefined && !fertig(a);
  };
  /* Das Blatt bekommt genau den Platz zwischen seinem Anfang und der Frage,
     hoechstens eine Seite; weitere Seiten liegen im Blatt darunter, man
     scrollt darin (Lasse, 2026-11-05). Gemessen, weil die Frage je nach
     Angabe verschieden hoch ist. 52 px fuer die Leiste des Blattes. */
  useEffect(() => {
    if (!kartenAktiv) return;
    const messen = () => {
      const b = blattRef.current;
      const k = karteRef.current;
      if (!b || !k) return;
      const oben = b.getBoundingClientRect().top + window.scrollY;
      const platz = k.getBoundingClientRect().top - oben - 52 - 12;
      const seite = b.clientWidth * 1.42;
      setBlattHoehe(Math.round(Math.max(160, Math.min(platz, seite))));
    };
    messen();
    const ro = new ResizeObserver(messen);
    if (karteRef.current) ro.observe(karteRef.current);
    window.addEventListener("resize", messen);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", messen);
    };
  }, [kartenAktiv, karte]);
  /* Vorwaerts geht es zur naechsten offenen Karte; eine schon bestaetigte
     kommt nicht noch einmal (nach „Einzeln prüfen“). Keine mehr: fertig. */
  function naechsteOffene(i: number) {
    const liste = karten ?? [];
    const j = liste.findIndex((k, n) => n > i && karteOffen(k));
    return j < 0 ? liste.length : j;
  }
  function zurKarte(i: number, richtung: "vor" | "zurueck") {
    const liste = karten ?? [];
    setKartenRichtung(richtung);
    if (i >= liste.length) {
      setKartenFertig(true);
      setAktiverRahmen(null);
      window.scrollTo({ top: 0 });
      return;
    }
    setKarte(i);
    setAktiverRahmen(stelleVon(liste[i]));
  }
  /* „Abbrechen“ und „Übernehmen“ am Handy fest ueber der Leiste unten, wie
     die Frage der Karten (Lasse, 2026-11-05). Dieselben Wege wie die Knoepfe
     am Ende der Maske, die am Handy dann ausgeblendet sind. */
  function uebernahmeleiste() {
    return createPortal(
      <div
        className={
          "pruefkarten-leiste fixed inset-x-0 bottom-[var(--handyleiste-hoehe)] z-[calc(var(--ebene-leiste)-2)] flex gap-a2 " +
          "border-t border-[var(--leiste-rand)] bg-[var(--glas-leiste)] px-a3 py-a2 backdrop-blur-2xl backdrop-saturate-150"
        }
      >
        {uebersichtMoeglich ? (
          <Knopf
            art="sekundaer"
            groesse="klein"
            className="flex-1 handy:min-h-[40px]"
            disabled={laeuft}
            onClick={() => {
              if (beleg) felderAus(beleg);
              setBearbeiten(false);
              setGeoeffnet(new Set());
              setAngefasst(new Set());
              setGeaendertSeitLaden(false);
              setFehler(null);
            }}
          >
            Abbrechen
          </Knopf>
        ) : eingebettet ? null : (
          /* ADR 0504, Punkt 1: nicht in der Reihe. */
          <Verweisknopf href="/dokumente?art=rechnung" art="sekundaer" groesse="klein" className="flex-1 handy:min-h-[40px]">Abbrechen</Verweisknopf>
        )}
        {selbstTragenMoeglich && bruttoCent !== 0 && positionen.some(gehtMit) ? (
          <Textknopf className="text-klein whitespace-nowrap" onClick={() => void speichern(true, true)} disabled={laeuft}>{SELBST_TRAGEN}</Textknopf>
        ) : null}
        <Knopf art="primaer" groesse="klein" className="flex-1 handy:min-h-[40px]" onClick={() => void speichern(true)} disabled={laeuft}>
          {laeuft ? "Wird gespeichert …" : uebersichtMoeglich ? "Speichern" : beleg?.original_dateiname ? "Übernehmen" : "Rechnung speichern"}
        </Knopf>
      </div>,
      document.body,
    );
  }

  function pruefkarten() {
    const liste = karten ?? [];
    const k = liste[Math.min(karte, liste.length - 1)];
    const a = alleAngaben.find((x) => x.k === k);
    const satz = a ? satzAm(a.k) : undefined;
    /* Fest ueber der Leiste unten, in jeder Scrollhoehe zu sehen, und flach:
       kein eigener Kasten, kleine Abstaende (Lasse, 2026-11-05). Direkt an
       <body> gehaengt: der Seitenrahmen bewegt seine Bloecke beim Oeffnen
       mit `transform` (`.auftritt`), und darin richtete sich `fixed` nach dem
       Rahmen statt nach dem Fenster. */
    return createPortal(
      <section
        ref={karteRef}
        aria-label="Angaben prüfen"
        className={
          "pruefkarten-leiste fixed inset-x-0 bottom-[var(--handyleiste-hoehe)] z-[calc(var(--ebene-leiste)-2)] " +
          "border-t border-[var(--leiste-rand)] bg-[var(--glas-leiste)] px-a3 pt-a1 pb-a2 backdrop-blur-2xl backdrop-saturate-150"
        }
      >
        <div className="flex items-center justify-between gap-a3">
          <p className="text-klein text-text/60" aria-live="polite">Angabe {karte + 1} von {liste.length}</p>
          <Textknopf kompakt className="min-h-[32px] text-klein" onClick={() => zurKarte(liste.length, "vor")}>Alle Angaben zeigen</Textknopf>
        </div>
        {/* Je Angabe neu gezeichnet: die Frage faehrt von rechts herein, beim
            Zurueck von links (globals.css, `.karte-von-rechts`). */}
        <div key={k} className={"pruefkarte " + (kartenRichtung === "vor" ? "karte-von-rechts" : "karte-von-links")}>
          {a ? (
            <>
              <PillenArt.Provider value={nichtGelesen(a) ? "nicht_gelesen" : zustandVon(a.k, a.wert) === "nicht_gefunden" ? "nicht_gefunden" : "pruefen"}>
                {a.feld(markiert(a) || nichtGelesen(a) ? "pruefen" : undefined, satz)}
              </PillenArt.Provider>
              {satz && !a.fehlerImFeld ? <p className="mt-a1 text-klein text-red">{satz}</p> : null}
              {a.zusatz}
            </>
          ) : (
            <p className="text-klein text-text/60">Diese Angabe gibt es nicht mehr.</p>
          )}
        </div>
        <div className="mt-a2 flex gap-a2">
          {karte > 0 ? (
            <Knopf art="still" groesse="klein" className="handy:min-h-[40px]" onClick={() => zurKarte(karte - 1, "zurueck")}>Zurück</Knopf>
          ) : null}
          <Knopf art="sekundaer" groesse="klein" className="flex-1 handy:min-h-[40px]" onClick={() => zurKarte(naechsteOffene(karte), "vor")}>Überspringen</Knopf>
          <Knopf
            art="primaer"
            groesse="klein"
            className="flex-1 handy:min-h-[40px]"
            onClick={() => {
              if (a) setAmHandyBestaetigt((x) => new Set(x).add(a.k));
              zurKarte(naechsteOffene(karte), "vor");
            }}
          >
            Stimmt
          </Knopf>
        </div>
      </section>,
      document.body,
    );
  }

  /* Blatt und Maske nebeneinander; sonst eine Mietanpassung oder die Wahl der Art. */
  const imRaster = geladen && !zeigeWahl && beleg?.dokumentart !== "mietanpassung";
  /* Eine fehlende Seite, eine ruhige Zeile, kein Kasten (Entwurf von Nico,
     2026-10-30). Danach an derselben Stelle der Satz. */
  const fehlendeSeite = (className: string) => !neu && beleg && !beleg.ohne_datei && !pruefAmHandy ? (
    <FehlendeSeiteZeile
      key={`${beleg.id}-${ladeRunde}`}
      belegId={beleg.id}
      satz={nachgereicht?.satz ?? null}
      hinweise={nachgereicht?.hinweise}
      onNachgereicht={wennNachgereicht}
      className={className}
    />
  ) : null;
  /* Eine abgeschnittene Seite, eine ruhige Zeile wie die fehlende Seite
     (#1648, Entwurf von Nico, 2026-11-12): abgeschnitten und ein neues Foto,
     sonst nichts. Die erste Seite im Satz springt dorthin. Nur an einer
     gelesenen Rechnung, die noch nicht geprueft ist. */
  const kantenzeile = (seiten: readonly number[], satz: (s: readonly number[]) => string, className: string) => herkunft === "lesung" && seiten.length > 0 ? (
    <p className={className + " flex items-start gap-a2 text-klein text-text/70"}>
      <IconDreieck groesse={16} className="mt-[1px] shrink-0 text-taupe" />
      <span>
        {(() => {
          const wort = abgeschnitteneSeiten(seiten);
          const [vor, nach] = satz(seiten).split(wort);
          return (
            <>
              {vor}
              <button type="button" onClick={() => setBlattseite(seiten[0])} className="text-navy underline underline-offset-4 cursor-pointer">
                {wort}
              </button>
              {nach}
            </>
          );
        })()}
      </span>
    </p>
  ) : null;
  /* Dazu, gleich gebaut, die auf dem Papier abgeschnittene Seite (ADR 0520,
     #1747; Entwurf von Nico, 2026-11-18): ein Hinweis, sonst nichts. */
  const abgeschnittenZeile = (className: string) => (
    <>
      {kantenzeile(abgeschnitten, abgeschnittenSatz, className)}
      {kantenzeile(papierkante, papierkanteSatz, className)}
    </>
  );
  /* Am Handy folgt die ganze Pruefung dem Muster der Karten (Lasse,
     2026-11-05): Kopf klein, kein „Seite nachreichen“. Nach den Karten (oder
     ohne unsichere Angabe) ist das Blatt eingeklappt, und „Abbrechen“ und
     „Übernehmen“ stehen fest ueber der Leiste unten. */
  const pruefAmHandy = handy && imRaster && !(uebersichtMoeglich && !bearbeiten);
  const abschlussAmHandy = pruefAmHandy && !kartenAktiv;
  /* Nach den Karten steht am Handy kein „Klar gelesen“ mehr (Lasse,
     2026-11-05): bestaetigt ist mit „Stimmt“, und klar gelesen war es nicht.
     Gab es keine Karte, bleibt die Meldung, sie ist dann das einzige Zeichen
     (Regel 9). */
  const klarMeldung = allesKlar && !(abschlussAmHandy && karten !== null && karten.length > 0);
  /* Entfernen in beiden Ansichten, nicht nur beim Bearbeiten: bis zum
     2026-10-05 stand der Knopf nur in der Maske, nahm die Bestaetigung nicht
     zurueck und scheiterte deshalb an jeder geprueften Rechnung. Seit dem
     2026-10-07 am Ende der Karte mit den Angaben, nicht mehr unter der ganzen
     Seite am Rand, wo er zu keiner Spalte gehoerte (Wunsch von Nico). Seit
     dem 2026-10-13 oben unter dem Kopf, in jeder Ansicht einmal (#1037,
     Notiz 26): wer beim Oeffnen sieht, dass es ein Doppel oder das falsche
     Dokument ist, will es gleich entfernen, ohne bis ans Ende zu rollen. */
  /* „Art ändern“ neben „Entfernen“ (ADR 0483): ein Lieferschein oder ein
     Angebot, als Rechnung gelesen, ist hier umzuordnen, nicht nur zu
     entfernen. Eine Mietanpassung traegt es in ihrem eigenen Bildschirm.
     Danach ist es meist keine Rechnung mehr: in der Sammelpruefung laedt die
     Liste neu, sonst geht es zur Seite des Dokuments, die jede Art zeigt. */
  const artAendern = useArtAendern(beleg, async () => {
    if (!beleg) return;
    if (eingebettet) { await onObjektZurueck?.(beleg.id); maskeNeuLaden(); }
    else router.push(`/dokumente/${encodeURIComponent(beleg.id)}`);
  }, { aktiv: !neu && beleg?.dokumentart !== "mietanpassung" });
  const entfernen = !neu && beleg ? (
    <DokumentEntfernen
      beleg={beleg}
      nach="/dokumente?art=rechnung"
      was="Rechnung"
      onEntfernt={eingebettet && onEntfernt ? () => onEntfernt(beleg.id) : undefined}
    />
  ) : null;

  /* Was nach dem Speichern am Knopf steht, ausser dem Erfolg: die
     freigegebenen Abrechnungen, die die Aenderung trifft (ADR 0359, Punkt 3),
     und nach einem Neuladen, warum neu geladen ist. */
  const nachSpeichern = (
    <>
      {fassungshinweis.length > 0 ? (
        /* Zur Kenntnis (ADR 0307, Stufe 3): gespeichert ist schon. */
        <Hinweis art="neutral" titel="Freigegebene Abrechnung betroffen" className="mt-a4">
          {fassungshinweis.map((s) => <p key={s}>{s}</p>)}
        </Hinweis>
      ) : null}
      {neuladenSatz ? (
        <Hinweis art="neutral" titel="Neu geladen" className="mt-a4">
          {neuladenSatz}
        </Hinweis>
      ) : null}
    </>
  );

  return (
    <>
      {eingebettet ? null : (
        /* Am Handy nicht (ADR 0472, offener Punkt 2): dort wird jedes
           Dokument hochgeladen, und „Dokumente“ steht in der Leiste unten
           einen Tipp entfernt. Ein zweiter Verweis nur fuer das Handy waere
           ein weiterer Umweg ohne Rueckziel (tests/rueckweg.test.ts). */
        <Textverweis href="/dokumente?art=rechnung" className="inline-flex items-center gap-a2 text-klein handy:hidden">
          <IconPfeilLinks groesse={16} />
          Zu den Rechnungen
        </Textverweis>
      )}
      <Seitenkopf
        /* Der Dateiname taugt nicht als Ueberschrift: die H1 steht in
           Versalien, und "STADTWERKE MAERZ.PDF" liest sich wie ein Fehler.
           Bis der Lieferant eingetragen ist, heisst die Seite nach dem, was
           man dort tut; der Dateiname steht in der Unterzeile. */
        /* Der Lieferant steht unten im Feld „Von wem die Rechnung stammt“
           ganz da (ADR 0468). */
        kurzAmHandy
        /* Waehrend der Pruefkarten klein und einzeilig (ADR 0470). */
        kleinAmHandy={pruefAmHandy}
        /* „Laden Sie die Rechnung hoch …“ wiederholt am Handy nur die
           Knoepfe darunter (Lasse, 2026-11-05); waehrend der Karten gehoert
           der Platz dem Blatt. */
        unterzeileNichtAmHandy={(zeigeWahl && !beleg?.original_dateiname) || pruefAmHandy}
        titel={beleg?.dokumentart === "mietanpassung" ? "Mietanpassung" : (lieferant.trim() || (neu ? <AmHandyAnders sonst="Rechnung erfassen" amHandy="Dokument hochladen" /> : beleg?.original_dateiname ? "Rechnung erfassen" : "Rechnung"))}
        unterzeile={
          /* Der gebildete Name (ADR 0113), nicht der rohe Dateiname. Ob eine
             Datei liegt, sagt weiterhin `original_dateiname`. */
          beleg?.original_dateiname
            ? `Dokument: ${beleg.name}`
            : zeigeWahl
              ? "Laden Sie die Rechnung hoch oder tragen Sie sie selbst ein."
              : neu
                ? "Ohne Datei. Die Angaben kommen von der Rechnung in Ihrer Hand."
                : undefined
        }
      />

      {/* Rechts unter dem Kopf; die Rueckfrage bricht darunter ueber die ganze
          Breite um (`basis-full` im Baustein). */}
      {/* Waehrend der Pruefkarten nicht: der Platz gehoert dem Blatt, und
          Nachreichen geht nach „Alle Angaben zeigen“ (Lasse, 2026-11-05). */}
      {entfernen && !pruefAmHandy ? (
        <div className="mt-a2 flex flex-wrap justify-end gap-x-a5">
          {/* Eine Seite nachreichen, immer da (ADR 0446, Festlegung 1). */}
          {artAendern.knopf}
          {beleg && !beleg.ohne_datei ? <SeiteNachreichen belegId={beleg.id} onNachgereicht={wennNachgereicht} /> : null}
          {entfernen}
        </div>
      ) : null}
      {!pruefAmHandy ? artAendern.wahl : null}

      {/* Eine fehlende Seite, eine ruhige Zeile, kein Kasten (Entwurf von
          Nico, 2026-10-30). Danach an derselben Stelle der Satz. */}
      {/* Im Raster steht sie rechts ueber den Angaben (#1607): dort wird
          geprueft. Ohne Raster an dieser Stelle. */}
      {!imRaster ? fehlendeSeite("mt-a4") : null}
      {!imRaster ? abgeschnittenZeile("mt-a3") : null}

      {/* Mit Maengeln steht der Fehler am Knopf, wo gespeichert wurde, und
          nicht hier oben, wo niemand hinsieht (Issue #580). */}
      {ladefehler ? (
        /* Ohne Titel "Rechnung": der Satz sagt selbst, was los ist (ADR 0307).
           Nur, was beim Laden scheitert; das Speichern meldet am Knopf. */
        <Hinweis art="fehler" className="mt-a5">
          {ladefehler}
        </Hinweis>
      ) : null}

      {/* Ein Entwurf vom ..., der nicht mehr zur heutigen Form passt. Er ist
          nicht weg; ersetzt wird er erst durch ein neues Speichern (ADR 0255). */}
      {entwurfUnlesbar ? (
        /* Zur Kenntnis, nichts zu tun (ADR 0307, Stufe 3). */
        <Hinweis art="neutral" titel="Entwurf nicht wiederhergestellt" className="mt-a5">
          Ihr Entwurf vom {datum(entwurfUnlesbar)} ließ sich nicht wiederherstellen. Das Formular zeigt, was an der Rechnung steht.
        </Hinweis>
      ) : null}

      {/* Vom Server ohne Klick uebernommen (ADR 0315, #845): zur Kenntnis.
          Bestaetigen geht weiter wie immer und ersetzt die Uebernahme. */}
      {geladen && beleg && !beleg.vom_nutzer_geprueft && beleg.uebernahme === "ungeprueft" ? (
        <Hinweis art="neutral" titel="Ohne Klick übernommen" className="mt-a5">
          {/* Seit #965 vermerkt schon das erste freigegebene Abrechnungs-PDF
              sie als geprueft (Lasse, 2026-10-10, #793). */}
          Diese Rechnung war klar gelesen und zählt schon in der Abrechnung. Mit der ersten Abrechnung, die Sie an einen Mieter freigeben, gilt sie als geprüft.
        </Hinweis>
      ) : null}

      {/* Nach dem Lesen an ein anderes Objekt gehaengt (ADR 0352, #1036): zur
          Kenntnis, mit dem Weg zurueck. Danach laedt die Maske ohne
          Seitenwechsel neu (eingebettet erst die Sammelpruefung): Objekt,
          Entwurf und Kostenzeilen kommen frisch. */}
      {geladen && beleg ? (
        <ObjektZurueck
          beleg={beleg}
          objekte={objekte}
          wort="Diese Rechnung"
          gegenstand="rechnung"
          /* Noch nicht gespeicherte Eingaben gingen beim Neuaufbau nach dem
             Zuruecklegen verloren. Gesichert wird nichts von selbst (Pruefung
             von objekt-zurueck, Runde 3): ein Entwurf aus dem Formular truege
             Wohnungen und Schluessel des anderen Objekts. Also fragt der
             Hinweis vorher nach, mit oder ohne Karte. Massgeblich ist
             `geaendertSeitLaden`, nicht `angefasst`: das kennt nicht jedes
             Feld. Eine ohne Karte uebernommene Rechnung verliert dabei ihre
             Kostenzeilen; das sagt die Frage dann mit. */
          warnung={warnungZumZuruecklegen({ ungespeichert: geaendertSeitLaden, uebernahme: beleg.uebernahme })}
          onZurueck={async () => {
            await onObjektZurueck?.(beleg.id);
            maskeNeuLaden();
          }}
          className="mt-a5"
        />
      ) : null}

      {/* Ein Doppelverdacht schon beim Oeffnen (Issue #795, ADR 0314),
          solange die Rechnung nicht geprueft ist. Nach dem Bestaetigen steht
          stattdessen der Verdacht aus der Antwort darunter. */}
      {geladen && beleg?.doppelverdacht && !beleg.vom_nutzer_geprueft ? (
        <DoppelverdachtHinweis
          verdacht={beleg.doppelverdacht}
          belegId={beleg.id}
          eigenerBetragCent={beleg.bruttobetrag_cent}
          name={beleg.name}
          onEntfernt={() => (eingebettet && onEntfernt ? onEntfernt(beleg.id) : router.push("/dokumente?art=rechnung"))}
          className="mt-a5"
        />
      ) : null}

      {/* Dieselbe Datei schon im Konto (Issue #436): solange noch zu pruefen.
          Nach "Diese Kopie entfernen" zurueck zu den Rechnungen; eingebettet
          laedt die Sammelpruefung neu. */}
      {geladen && beleg?.dieselbe_datei && !beleg.vom_nutzer_geprueft ? (
        <DieselbeDateiHinweis
          d={beleg.dieselbe_datei}
          belegId={beleg.id}
          name={beleg.name}
          art={artVon(beleg)}
          onEntfernt={() => (eingebettet && onEntfernt ? onEntfernt(beleg.id) : router.push("/dokumente?art=rechnung"))}
          className="mt-a5"
        />
      ) : null}

      {/* Lohn gleich Umsatzsteuer (#1193, Frage 5): gespeichert ist, aber
          es sieht nach der Steuer aus. */}
      {lohnHinweis ? (
        <Hinweis art="pruefen" titel="Lohnkosten" className="mt-a5">
          {lohnHinweis}
        </Hinweis>
      ) : null}

      {luecke ? (() => {
        const { titel, satz } = zeilenlueckeText(luecke);
        return (
          <Hinweis art="neutral" titel={titel} className="mt-a5">
            {satz}
          </Hinweis>
        );
      })() : null}

      {/* Nach dem Speichern: die Zwischensummen, wie das Blatt sie nennt, und
          ob die umlegbaren Zeilen sie ergeben (ADR 0319, #789). Zur Kenntnis,
          nichts gerechnet: jede Zahl kommt vom Server oder vom Blatt. */}
      {zwischenpruefung ? (() => {
        const abweichung = zwischensummeText(zwischenpruefung);
        return (
          <Hinweis art="neutral" titel={abweichung?.titel ?? "Summen laut Abrechnung"} className="mt-a5">
            {abweichung ? <p>{abweichung.satz}</p> : null}
            {zwischensummen.length > 0 ? (
              <ul className="mt-a2 flex flex-col gap-a1 text-klein">
                {zwischensummen.map((z, i) => (
                  <li key={`${z.bezeichnung}-${i}`} className="flex justify-between gap-a3">
                    <span>{z.bezeichnung ?? z.abschnitt ?? "Zwischensumme"}</span>
                    <span className="zahlen">{betragEur(z.betrag_cent)}</span>
                  </li>
                ))}
                {bruttoCent !== null ? (
                  <li className="flex justify-between gap-a3 border-t border-beige-32 pt-a1 font-medium">
                    <span>Gesamt</span>
                    <span className="zahlen">{betragEur(bruttoCent)}</span>
                  </li>
                ) : null}
              </ul>
            ) : null}
          </Hinweis>
        );
      })() : null}

      {/* Die Rechnung ist gespeichert. Was hier steht, ist eine Frage: sieht
          ein schon vorhandener Beleg wie derselbe aus? Mehrere Treffer werden
          alle genannt - wer dreimal dieselbe Rechnung erfasst hat, soll nicht
          zweimal nacheinander denselben Hinweis lesen. */}
      {verdacht.map((d) => {
        const { titel, satz } = doppelverdachtText(d, beleg?.bruttobetrag_cent ?? null);
        return (
          /* Ein Verdacht ist zur Kenntnis, keine Pruefmarke und kein Fehler:
             die Rechnung ist gespeichert (ADR 0307, Stufe 3). */
          <Hinweis
            key={d.belegId}
            art="neutral"
            titel={titel}
            className="mt-a5"
            aktion={<Verweisknopf href={`/belege/${d.belegId}`} neuerTab>Den anderen ansehen</Verweisknopf>}
          >
            {satz}
          </Hinweis>
        );
      })}

      {verdacht.length > 0 ? (
        <div className="mt-a4">
          <Knopf art="primaer" onClick={() => router.push("/dokumente?art=rechnung")}>
            Verstanden, zu den Rechnungen
          </Knopf>
        </div>
      ) : null}

      {!geladen && !ladefehler ? <p className="mt-a5 text-klein text-text/60">Rechnung wird geladen …</p> : null}

      {zeigeWahl ? (
        /* Mittig im Inhaltsbereich, wie die Karten der Einrichtung. Bis zum
           2026-10-02 stand sie linksbuendig und damit schief im Fenster
           (Issue #585, Notiz 1, ADR 0252). */
        <div className="mx-auto max-w-[760px]">
          <Karte className="mt-a5">
            {/* items-stretch statt place-items-center: sonst schrumpft die
                Ablageflaeche auf ihre Inhaltsbreite, statt die Karte zu
                fuellen. Zentriert wird ueber text-center und self-center. */}
            {/* Ohne zusaetzlichen Innenabstand, die Karte hat ihren eigenen:
                am Handy seit dem 2026-11-05 (drei Knoepfe brauchen keinen so
                grossen Kasten), auf allen Groessen seit dem 2026-11-06, mit
                der flachen Ablageflaeche (Lasse: „der Upload-Kasten ist zu
                gross“, und unter „Ich gebe die Rechnung selbst ein“ stand
                viel leerer Raum). */}
            <div className="flex flex-col items-stretch gap-a3 text-center">
              {/* Ohne `art`: diese Rechnung kommt ausserhalb des gefuehrten
                  Uploads und gehoert zu keiner Station. Mit Station wuerde der
                  Server sie erst lesen, wenn die Station "Rechnungen" der
                  Einrichtung abgeschickt ist (ADR 0080) - und die ist hier
                  nicht im Bild. Ohne Station ist sie sofort lesbar und
                  zaehlt als Kostenbeleg (ADR 0078). Gelesen wird gleich hier,
                  damit die Seite danach das Gelesene vorfindet; war das Blatt
                  nicht lesbar, steht die Seite trotzdem, und der Vermieter
                  erfasst von Hand. */}
              <Ablageflaeche
                /* Am Handy wird jedes Dokument gelesen, nicht nur Rechnungen (#1578). */
                beschriftung={<AmHandyAnders sonst="Rechnung fotografieren oder Datei auswählen" amHandy="Dokument fotografieren oder Datei auswählen" />}
                flach
                objektId={hochladenAn}
                dateien={[]}
                onGeaendert={() => {}}
                onHochgeladen={(angenommen, datei, schonDa) => {
                  /* Lag die Rechnung schon vor und ist geprueft, gibt es
                     nichts zu lesen (ADR 0425); die Ablageflaeche sagt es. */
                  if (schonDa && schonErledigt(schonDa.vorhanden)) return;
                  /* **Kein Sprung, und gelesen wird im Lesevorgang** (ADR
                     0292, Issue #579). Bis zum 2026-10-05 las die Seite
                     selbst, verschluckte einen Lesefehler und oeffnete die
                     erste Rechnung; die weiteren standen im Rechnungsstapel.
                     Jetzt bleibt die Seite stehen, die Leiste sagt, was
                     laeuft und was nicht lesbar war, und darunter fuellt sich
                     "Gelesen, zu prüfen". */
                  lies([angenommen.beleg_id], { pdf: datei.name.toLowerCase().endsWith(".pdf"), name: datei.name });
                }}
              />
              {/* Am Handy wird nichts von Hand erfasst (#1519); Vorschau Nico 2026-11-06. */}
              <Textknopf onClick={() => setZeigeWahl(false)} className="nicht-am-handy self-center text-text">
                Ich gebe die Rechnung selbst ein
              </Textknopf>
            </div>
          </Karte>
          <OffeneRechnungen />
        </div>
      ) : null}

      {/* Eine gelesene Mietanpassung ist keine Rechnung: sie hat keinen Lieferanten
          und keine Kostenarten, sondern ein Mietverhaeltnis und Stufen. Sie
          bekommt ihren eigenen Bildschirm (ADR 0119, Issue #155). */}
      {geladen && !zeigeWahl && beleg?.dokumentart === "mietanpassung" ? (
        <Anpassungspruefung
          beleg={beleg}
          objekte={objekte}
          onAngewendet={async () => {
            const bs = await api().belegeAuflisten();
            setBeleg(bs.find((x) => x.id === id) ?? beleg);
          }}
        />
      ) : null}

      {imRaster ? (
        /* Mit Datei: Blatt links, Maske rechts, ab Desktop-Breite
           nebeneinander - die Maske traegt Reihen mit drei Feldern und wird
           darunter zu schmal. Das Blatt bleibt beim Rollen stehen, wie auf
           dem Pruefbildschirm der Einrichtung (ADR 0117). Ohne Datei bleibt
           es bei der einen Spalte. Seit dem 2026-09-30 zieht der Vermieter
           die Grenze selbst (Teilraster). `pruefraster` bleibt als Name
           stehen: die Fokusansicht greift daran. `pruefbreit` gibt der Seite
           1440px statt 1120px, wie den Pruefseiten der Einrichtung
           (ADR 0117, ADR 0252); ohne Datei bleibt sie schmal. */
        <Teilraster
            name="rechnung"
            className={mitDatei ? "pruefraster pruefbreit mt-a5" + (kartenAktiv ? " handy:mt-a1" : "") : ""}
            links={mitDatei ? (
          <div ref={blattRef} className="desktop:sticky desktop:top-a4 self-start">
            {abschlussAmHandy ? (
              <button
                type="button"
                aria-expanded={blattOffen}
                onClick={() => setBlattOffen((o) => !o)}
                className="flex w-full min-h-[var(--groesse-klick)] cursor-pointer items-center gap-a2 rounded-[var(--radius-bedien)] border border-beige-32 px-a3 text-klein uebergang-bedien active:bg-beige-16"
              >
                <IconDatei groesse={18} className="shrink-0 text-text/60" />
                <span className="min-w-0 flex-1 text-left">{blattOffen ? "Dokument einklappen" : "Dokument zeigen"}</span>
                <IconRunter groesse={16} className={"shrink-0 text-text/60 uebergang-bedien " + (blattOffen ? "rotate-180" : "")} />
              </button>
            ) : null}
            <div className={abschlussAmHandy && !blattOffen ? "hidden" : abschlussAmHandy ? "mt-a2" : undefined}>
            {/* Mit Rahmen seit dem 2026-09-23: je gelesenem Feld die Stelle,
                benannt wie das Feld in der Maske daneben (Issue #360). */}
            <Karte className="flach-am-handy">
              <Blattansicht
                ansicht={blatt}
                fehler={blattfehler}
                rahmen={gezeigteRahmen}
                aktiv={aktiverRahmen}
                onAktiv={setAktiverRahmen}
                seite={blattseite}
                onSeite={setBlattseite}
                dokument="der Rechnung"
                /* Solange der Server die Rechnung noch liest, faehrt der
                   Balken ueber das Blatt (Nico 2026-10-16). */
                liest={beleg?.liest_gerade === true}
                hoehe={kartenAktiv ? "max-h-[40dvh]" : "max-h-[70dvh]"}
                maxHoehe={kartenAktiv ? blattHoehe ?? undefined : undefined}
                onDrehen={drehen}
                dreht={dreht}
                onNeuLaden={neuLaden}
                lupe
              />
              {drehfehler ? <p className="mt-a2 text-klein text-red">{drehfehler}</p> : null}
            </Karte>
            </div>
          </div>
            ) : null}
            rechts={
        /* `data-dicht`: ab 1024 px engere Felder (app/globals.css; Nico,
           2026-10-22, „viele Ecken, an denen man Platz sparen kann“). */
        <div data-dicht="an" className={mitDatei ? "" : "max-w-[760px]"}>
          {fehlendeSeite(mitDatei ? "mb-a4" : "mt-a5")}
          {abgeschnittenZeile(mitDatei ? "mb-a4" : "mt-a3")}
          {uebersichtMoeglich && !bearbeiten && beleg ? (
            <>
              {/* Bringt eine nachgereichte Seite Neues, eine Zeile ueber den
                  Angaben, wie der Hinweis auf die fehlende Seite. */}
              {rechnungsnachtrag && beleg.vom_nutzer_geprueft ? (
                <div className={(mitDatei ? "" : "mt-a5 ") + "mb-a4 flex flex-wrap items-center gap-a3 border-b border-beige-32 pb-a3"}>
                  <IconDreieck groesse={16} className="shrink-0 text-taupe" />
                  <span className="min-w-0 flex-1 text-fliess">Die nachgereichte Seite bringt neue Angaben.</span>
                  <Textknopf kompakt onClick={() => nachtragAnsehen(rechnungsnachtrag)}>Ansehen</Textknopf>
                  <Textknopf kompakt onClick={() => void nachtragLiegenLassen(rechnungsnachtrag)} className="text-text/60">Nicht übernehmen</Textknopf>
                </div>
              ) : null}
              <Karte className={(mitDatei ? "" : "mt-a5 ") + "desktop:p-a4"}>
                <Rechnungsuebersicht beleg={beleg} objekte={objekte} aufstellung={aufstellung || beleg.aufstellung === true} einzigeEinheit={!!einzigeEinheit} bearbeiten={() => setBearbeiten(true)} />
              </Karte>
              {/* Nach dem Bestaetigen steht die Uebersicht da, und die
                  Rueckmeldung gehoert unter sie (#580, Notiz 13). */}
              {/* Gemeldet wird oben rechts (#1195, ADR 0388); hier bleibt nur
                  der Weg zur naechsten Rechnung. */}
              {gespeichertSatz ? (
                <div className="mt-a4 flex justify-end">
                  <NaechsteOffeneRechnung gespeichert={beleg} />
                </div>
              ) : null}
              {nachSpeichern}
            </>
          ) : (
          <>
          {kartenAktiv ? pruefkarten() : null}
          {abschlussAmHandy ? uebernahmeleiste() : null}
          {/* Waehrend der Pruefkarten bleibt die Maske im Hintergrund stehen,
              versteckt statt entfernt: so behalten die Felder, was in einer
              Karte eingetragen wurde. */}
          <div className={kartenAktiv ? "hidden" : undefined}>
          {/* Zurueck zu den Karten, nach „Alle Angaben zeigen“ oder nach der
              letzten Karte (Lasse, 2026-11-05). Weiter bei der ersten, die
              noch offen ist. Ist keine mehr offen, gibt es nichts zu pruefen. */}
          {handy && kartenFertig && karten !== null && karten.some(karteOffen) && !(uebersichtMoeglich && !bearbeiten) ? (
            <div className={(mitDatei ? "" : "mt-a5 ") + "mb-a3 flex justify-end"}>
              <Textknopf
                kompakt
                className="min-h-[var(--groesse-klick)] text-klein"
                onClick={() => {
                  const i = Math.max(0, karten.findIndex(karteOffen));
                  setKartenRichtung("zurueck");
                  setKartenFertig(false);
                  setKarte(i);
                  setAktiverRahmen(stelleVon(karten[i]));
                  window.scrollTo({ top: 0 });
                }}
              >
                Einzeln prüfen
              </Textknopf>
            </div>
          ) : null}
          {/* Die Rechnung liess sich nicht lesen (#1035, Lasse, Frage 13):
              der Satz des Servers und „Wiederholen“. Bis zum 2026-10-13 stand
              hier nichts, und eine nicht gelesene Rechnung ging nur, indem
              man sie neu hochlud. Nach dem Lesen laedt die Seite neu, damit
              Vorbelegung und Blatt da sind. */}
          {beleg?.lesefehler ? (
            <Hinweis art="fehler" titel="Die Rechnung ließ sich nicht lesen" className="mb-a4">
              {beleg.lesefehler}
              <NochEinmalLesen belegId={beleg.id} onGelesen={() => window.location.reload()} />
            </Hinweis>
          ) : null}
          {/* Kostenzeilen, die schon in der Messdienstabrechnung stecken
              (ADR 0372, Punkt 6; ADR 0376; #1066): der Satz des Servers und
              die Antwort dazu. Gerechnet wird am Server. PLATZHALTER fuer den
              Titel. */}
          {beleg?.im_messdienst && beleg.im_messdienst.length > 0 ? (
            <Hinweis art="neutral" titel="Im Messdienst enthalten" className="mb-a4">
              <ul className="flex flex-col divide-y divide-beige-32">
                {beleg.im_messdienst.map((m) => (
                  <li key={`${m.position_id}-${m.jahr}`} className="py-a2 first:pt-0 last:pb-0">
                    {m.satz}{" "}
                    <MessdienstKnopf
                      positionId={m.position_id}
                      kennung={m.kennung}
                      gewaehlt={m.nicht_umlegen_am !== null}
                      onErledigt={async () => {
                        const bs = await api().belegeAuflisten();
                        setBeleg((alt) => bs.find((x) => x.id === m.beleg_id) ?? alt);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </Hinweis>
          ) : null}
          <Karte className={(mitDatei ? "" : "mt-a5 ") + "desktop:p-a4"}>
            {/* Ein Kasten ueber den Angaben (ADR 0306, Punkt 3 und 5): ist
                alles klar gelesen, die Erfolgsmeldung; sonst, was noch offen
                ist. Bis zum 2026-10-06 stand "Noch offen" unter der Karte und
                dazu ein Satz "Aus der Rechnung gelesen und vorbelegt" ueber
                den Kostenarten. */}
            {/* Ein Kasten ueber den Angaben, auch fuer „prüfen“ (ADR 0409, ersetzt
                in dieser Maske ADR 0307, Stufe 2): Lasse in #1198, die Zeile
                allein hatte keine Rangordnung neben dem gruenen Kasten. Bis zum
                2026-10-16 „Noch offen: 20 gelesene Angaben ansehen, …“, bis zum
                2026-10-21 „Alles Wichtige ist klar gelesen“ mit „Sie können
                direkt übernehmen.“ */}
            {klarMeldung ? (
              <Hinweis art="erfolg" titel="Klar gelesen" />
            ) : offen.length > 0 || zuPruefen > 0 ? (
              <Hinweis art="pruefen" titel="Prüfen Sie die markierten Angaben.">
                {aufstellung ? "Gelesen als Aufstellung mehrerer Rechnungen." : null}
              </Hinweis>
            ) : null}
            {herkunft === "entwurf" && entwurfAm ? (
              <p className="mt-a3 text-klein text-text/60">Ihr Entwurf vom {datum(entwurfAm)}, {uhrzeit(entwurfAm)} Uhr.</p>
            ) : null}
            {/* Wiederhergestellt nach einem gescheiterten Speichern (#1195):
                ein Satz, kein zweiter Kasten (ein Kasten ueber den Angaben). */}
            {liegtNoch ? (
              <p className="mt-a3 flex flex-wrap items-baseline gap-x-a3 text-klein font-medium text-text">
                <span>{offenSatz(liegtNoch.art, uhrzeit(liegtNoch.am))}</span>
                {/* Zurueck zum Stand am Server, etwa wenn er doch gespeichert hat. */}
                <Textknopf kompakt className="text-klein" onClick={() => { vergissOffen(neu ? "neu" : id); maskeNeuLaden(); }}>
                  Angaben verwerfen
                </Textknopf>
              </p>
            ) : null}

            {/* Paarweise, sobald die Spalte breit genug ist - neben dem Blatt
                ist sie schmal, und die Fensterbreite sagt darueber nichts. */}
            {/* Ohne Pflichtklick: der Hinweis reicht (ADR 0363, Punkt 1). Steht
                oben der Kasten „prüfen“, steht der Satz darin; sonst hier.
                Wortlaut seit dem 2026-10-21 (Lasse, #1198, ADR 0409). */}
            {aufstellung && !(offen.length > 0 || zuPruefen > 0) ? (
              <p className="mt-a3 text-klein text-text/70">Gelesen als Aufstellung mehrerer Rechnungen.</p>
            ) : null}
            <div className={"@container " + (klarMeldung || offen.length > 0 || zuPruefen > 0 ? "mt-a3" : "")}>
              {reihen(kopfAngaben)}
            </div>

            {/* Grund- und Verbrauchsanteil, wie die Abrechnung sie nennt
                (#586): eine Angabe vom Blatt, nichts gerechnet. */}
            {(beleg?.aufteilung_grund_verbrauch ?? []).length > 0 ? (
              <ul className="mt-a3 text-klein text-text/60">
                {(beleg?.aufteilung_grund_verbrauch ?? []).map((a) => (
                  <li key={`${a.art}-${a.wortlaut}`}>
                    {a.art === "heizung" ? "Heizkosten" : "Warmwasser"}: {prozent(a.grund_hundertstel)} Grundkosten, {prozent(a.verbrauch_hundertstel)} Verbrauch
                  </li>
                ))}
              </ul>
            ) : null}

            {/* Eine Unterlage ueber 0,00 € hat keine Kostenart, und es
                entsteht keine Kostenzeile (ADR 0260, #586). */}
            {bruttoCent === 0 ? (
              <p className="mt-a3 text-klein text-text/60">Eine Unterlage über 0,00 €: Es entsteht keine Kostenzeile, eine Kostenart ist nicht nötig.</p>
            ) : positionen.map((p, i) => klarePositionen[i] ? (() => {
              /* Klar gelesen: eine Zeile (#1168, Variante B). Gleiche klar
                 gelesene Positionen stehen als eine Gruppe „· N gleiche“,
                 an der Stelle der ersten; ein Klick klappt sie auf. */
              const gleiche = positionen.map((x, j) => ({ x, j })).filter(({ x, j }) => klarePositionen[j] && gleichSchluessel(x) === gleichSchluessel(p));
              if (gleiche.length < 2) return positionszeile(p, i);
              if (gleiche[0].x.schluessel !== p.schluessel) return null;
              const auf = offeneGruppen.has(gleichSchluessel(p));
              const zeitraeume = new Set(gleiche.map(({ x, j }) => angabeVon(x, j, "zeitraum") ?? ""));
              return (
                <div key={`gruppe-${p.schluessel}`}>
                  <div className="flex items-center gap-a3 border-t border-beige-16 py-a2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-klein"><span className="font-medium">{angabeVon(p, i, "kostenart") ?? "—"}</span><span className="text-text/60"> · {gleiche.length} gleiche</span></p>
                      <p className="truncate text-klein text-text/60 zahlen">{[zeitraeume.size === 1 ? angabeVon(p, i, "zeitraum") : "verschiedene Zeiträume", angabeVon(p, i, "verteilung")].filter(Boolean).join(" · ")}</p>
                    </div>
                    <span className="shrink-0 text-klein zahlen">je {angabeVon(p, i, "betrag") ?? "—"}</span>
                    <Iconknopf
                      beschriftung="Gleiche Positionen einzeln zeigen"
                      aria-expanded={auf}
                      onClick={() => setOffeneGruppen((s) => {
                        const n = new Set(s);
                        if (auf) n.delete(gleichSchluessel(p)); else n.add(gleichSchluessel(p));
                        return n;
                      })}
                    >
                      <IconRunter groesse={16} className={auf ? "rotate-180" : ""} />
                    </Iconknopf>
                  </div>
                  {auf ? gleiche.map(({ x, j }) => positionszeile(x, j, true)) : null}
                </div>
              );
            })() : p.eingeklappt && p.kostenart_code !== "" && !aufgeklappt.has(p.schluessel) ? (
              /* Laut Abrechnung nicht umlegbar (ADR 0319, #789): eingeklappt
                 und abgesetzt, ohne Pflichtklick. Sie geht mit, mit dem
                 vorgeschlagenen Schluessel; "Ansehen" oeffnet sie. */
              <div
                key={p.schluessel}
                className="mt-a4 flex flex-wrap items-baseline justify-between gap-x-a3 gap-y-a1 rounded-[var(--radius-behaelter)] bg-beige-08 px-a4 py-a2 text-klein text-text/70"
              >
                <span className="min-w-0">
                  <span className="font-medium text-text">{p.wortlaut || kostenart(p.kostenart_code)?.bezeichnung || `Position ${i + 1}`}</span>
                  {" · "}nicht umlegbar laut Abrechnung{p.abschnitt ? ` („${p.abschnitt}“)` : ""}
                </span>
                <span className="flex items-baseline gap-a3">
                  <span className="zahlen">{p.betrag ? `${p.betrag} €` : "—"}</span>
                  <Textknopf onClick={() => setAufgeklappt((x) => new Set(x).add(p.schluessel))} kompakt className="text-klein">
                    Ansehen
                  </Textknopf>
                </span>
              </div>
            ) : (
              <div
                key={p.schluessel}
                className={(einzeln ? "" : "mt-a4 desktop:mt-a3 border border-beige-32 rounded-[var(--radius-behaelter)] px-a4 desktop:px-a3 pb-a2 desktop:pb-a1 pt-a3 desktop:pt-a2") + (angefuegt.has(p.schluessel) ? " einblenden" : "")}
              >
                {/* Bei einer Kostenart kein Unterkasten, keine Nummer und
                    kein "Entfernen" (#584). */}
                {einzeln ? null : (
                  <div className="flex items-baseline justify-between gap-a3">
                    <span className="min-w-0 break-words font-medium">{kartenname(p, i + 1)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        geaendert();
                        const { liste, entfernt } = ohneKarte(positionen, p.schluessel, kartenname);
                        /* Datum und Lohnkosten gehen nicht verloren (#1602, Punkt 3). */
                        setPositionen(nachEntfernen(liste, entfernt?.karte ?? null));
                        if (entfernt) setEntfernte((xs) => [...xs, { ...entfernt, bis: Date.now() + RUECKGAENGIG_MS }]);
                      }}
                      className="min-h-[var(--groesse-klick)] px-a2 text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:bg-beige-08 hover:text-red"
                    >
                      Entfernen
                    </button>
                  </div>
                )}
                {/* Laut Abrechnung nicht umlegbar, aber ohne Kostenart: ohne
                    sie nimmt der Server die Rechnung nicht an, deshalb bleibt
                    die Zeile offen (#789). */}
                {p.eingeklappt && p.kostenart_code === "" ? (
                  <p className="mb-a2 text-klein text-taupe">
                    Steht in der Abrechnung unter „{p.abschnitt ?? "nicht umlegbar"}“ und wird nicht umgelegt. Wählen Sie noch die Kostenart.
                  </p>
                ) : null}
                <div className="@container">{reihen(positionsAngaben(p, i))}</div>
                {positionsZusatz(p)}
                {(p.einzelzeilen ?? []).length > 0 ? (
                  <Einzelzeilen
                    zeilen={p.einzelzeilen ?? []}
                    titel={`Einzelzeilen (${(p.einzelzeilen ?? []).length})`}
                    auf={einzelzeilenAuf.has(p.schluessel)}
                    umschalten={() => setEinzelzeilenAuf((s) => {
                      const n = new Set(s);
                      if (n.has(p.schluessel)) n.delete(p.schluessel); else n.add(p.schluessel);
                      return n;
                    })}
                  />
                ) : null}
              </div>
            ))}

            {/* Gelesene Zeilen, die keine Position geworden sind (ADR 0475):
                zur Kenntnis, zugeklappt. */}
            {weggefallen.length > 0 && bruttoCent !== 0 ? (
              <Einzelzeilen
                zeilen={weggefallen}
                titel={`Nicht übernommen (${weggefallen.length})`}
                auf={weggefallenAuf}
                umschalten={() => setWeggefallenAuf((x) => !x)}
                className="mt-a3"
              />
            ) : null}

            {bruttoCent === 0 ? null : messdienstAbschnitt()}

            {bruttoCent === 0 ? null : (
              <button
                type="button"
                onClick={() => {
                  const neu = neuePosition();
                  setAngefuegt((s) => new Set(s).add(neu.schluessel));
                  /* Aus einer werden zwei: die erste behaelt den
                     Gesamtbetrag als Ausgangswert, damit der Vermieter
                     von dort aus aufteilt (#584). Uebernommen, nicht
                     gerechnet. */
                  geaendert();
                  setPositionen((ps) => [
                    ...ps.map((x, j) => (einzeln && j === 0 && x.betrag.trim() === "" ? { ...x, betrag: brutto } : x)),
                    neu,
                  ]);
                }}
                className="mt-a4 w-full min-h-[44px] flex items-center justify-center gap-a2 border border-dashed border-beige text-fliess cursor-pointer rounded-[var(--radius-behaelter)] py-a3 uebergang-bedien hover:bg-beige-08 hover:border-text/50 active:scale-[0.99]"
              >
                <IconPlus groesse={20} />
                Weitere Kostenart
              </button>
            )}

            {/* „… entfernt – Rückgängig“, ein Hinweis je Karte (#1039,
                Punkt 1; wie #921). Rein lokal: die Positionen stehen erst
                mit der Übernahme am Server. */}
            {entfernte.length > 0 ? (
              <ul className="mt-a3 flex flex-col gap-a1" aria-live="polite">
                {entfernte.map((e) => (
                  <li key={e.karte.schluessel} className="flex flex-wrap items-baseline justify-between gap-x-a3 text-klein text-text/70">
                    <span className="min-w-0 [overflow-wrap:anywhere]">„{e.name}“ entfernt.</span>
                    <Textknopf
                      kompakt
                      className="text-klein"
                      onClick={() => {
                        geaendert();
                        setPositionen((ps) => mitKarte(ps, e));
                        setEntfernte((xs) => xs.filter((x) => x.karte.schluessel !== e.karte.schluessel));
                      }}
                    >
                      Rückgängig
                    </Textknopf>
                  </li>
                ))}
              </ul>
            ) : null}

            {/* „Zeilen zusammenfassen“ (#1039, Punkt 7; ADR 0375). Die Regel
                und die Summe stehen im Kern; die Maske waehlt nur aus. */}
            {/* „Rückgängig“ auch, wenn alles zu einer Position wurde: dann
                gilt die Maske als `einzeln`, und bis zum 2026-10-16 verschwand
                mit dem Block auch der Weg zurueck (Nachpruefung zu ADR 0388). */}
            {bruttoCent !== 0 && ((!einzeln && zusammenfassbar(positionen)) || vorZusammenfassen?.nach === positionen) ? (
              <div className="mt-a3 flex flex-col gap-a1">
                <div className="flex flex-wrap gap-x-a4 gap-y-a1">
                  {zusammenfassbar(positionen) ? (
                    <Textknopf
                      className="self-start text-klein"
                      onClick={() => {
                        const beginn = objekt ? { monat: objekt.wirtschaftsjahr_beginn_monat, tag: objekt.wirtschaftsjahr_beginn_tag } : KALENDERJAHR;
                        const ergebnis = fasseZeilenZusammen(alsEntwurf().positionen, beginn);
                        if (ergebnis.zusammengefasst.length === 0) {
                          setGetrenntSaetze(ergebnis.getrennt.map((g) => `${kartenname(positionen[g.aus], g.aus + 1)}: ${TRENNGRUND_SATZ[g.grund]}`));
                          return;
                        }
                        geaendert();
                        /* Die erste Zeile gibt mit, was nicht in den Entwurf
                           gehoert: der Vorschlag „Nicht umlegen“ und die
                           Nummer der Lesung. */
                        const neu = nachZusammenfassen(positionen, ergebnis, (z, bezeichnung, erste) => ({ ...positionAusEntwurf(z), wortlaut: bezeichnung, nichtUmlegen: erste.nichtUmlegen, lesung: erste.lesung }));
                        setVorZusammenfassen({ vor: positionen, nach: neu });
                        setEntfernte([]);
                        setPositionen(neu);
                        setGetrenntSaetze(ergebnis.getrennt.map((g) => `${kartenname(positionen[g.aus], g.aus + 1)}: ${TRENNGRUND_SATZ[g.grund]}`));
                        /* Die Rueckmeldung, sonst ist man ueberrascht (Lasse
                           in #1198, Notiz 3), als Mitteilung oben rechts
                           (ADR 0388). Ohne Zahl: gezaehlt wird hier nichts. */
                        mitteilen("Positionen zusammengefasst.");
                      }}
                    >
                      Positionen zusammenfassen
                    </Textknopf>
                  ) : null}
                  {vorZusammenfassen && vorZusammenfassen.nach === positionen ? (
                    <Textknopf
                      className="self-start text-klein"
                      onClick={() => { geaendert(); setPositionen(vorZusammenfassen.vor); setVorZusammenfassen(null); setGetrenntSaetze([]); setEntfernte([]); mitteilungWeg(); }}
                    >
                      Rückgängig
                    </Textknopf>
                  ) : null}
                </div>
                {getrenntSaetze.length > 0 ? (
                  <ul className="flex flex-col gap-a1 text-klein text-text/70">
                    {/* Zwei gleiche Positionen ergeben denselben Satz: der Schluessel
                        ist die Stelle, nicht der Text (Nachpruefung 2026-10-16). */}
                    {getrenntSaetze.map((t, i) => <li key={i} className="[overflow-wrap:anywhere]">{t}</li>)}
                  </ul>
                ) : null}
              </div>
            ) : null}

            {/* Bis zum 2026-10-15 stand hier beim Tippen „Die Positionen
                ergeben …, die Rechnung nennt …“, aus einer Summe, die die
                Maske selbst bildete (Regel 3). Entschieden von Nico am
                2026-10-15: erst nach dem Speichern, mit der Zahl des Servers.
                Ergeben die Zeilen weniger, steht die Luecke (`zeilenluecke`)
                unten; ergeben sie mehr, weist der Server mit
                `positionen_ueber_rechnungsbetrag` ab, und sein Satz steht am
                Rechnungsbetrag. */}
          </Karte>

          {/* Was der Server abgewiesen hat, am Knopf und nicht oben (#580).
              Saetze mit einem Feld stehen rot daran (ADR 0334, #983), Saetze
              zu einer Position unter ihr; hier nur, was bleibt. */}
          {hatMaengel ? (
            <Hinweis art="fehler" titel={fehler ?? "Die Angaben sind nicht vollständig."} className="mt-a4">
              {maengel.uebrig.length > 0 ? (
                <ul className="list-disc pl-a4">
                  {maengel.uebrig.map((m) => <li key={m}>{m}</li>)}
                </ul>
              ) : (
                <p>Die Mängel stehen rot an den Angaben darüber.</p>
              )}
            </Hinweis>
          ) : null}

          {/* Der Kasten „Gespeichert“ ist seit #1195 die Mitteilung oben
              rechts, mit „Weitere offene Rechnungen“ als Knopf (ADR 0388). */}
          {nachSpeichern}

          {/* Was beim Speichern scheitert und keine Maengel traegt, steht hier
              am Knopf (ADR 0359, Folgen; #1039). Mit Maengeln steht der Satz
              als Titel des Kastens darueber. */}
          {fehler && !hatMaengel ? (
            <Hinweis art="fehler" className="mt-a4">
              {fehler}
            </Hinweis>
          ) : null}

          {/* Kein Haekchen "Geprüft" mehr (ADR 0306, Punkt 2): bestaetigt wird
              mit dem Uebernehmen, ohne Rueckfrage (ADR 0477, bis zum
              2026-11-09 das Fenster aus ADR 0274). Ein Entwurf bleibt
              als Verweis daneben (ADR 0255). */}
          <div className="mt-a4 flex flex-wrap items-center justify-between gap-a3">
            {neu || uebersichtMoeglich ? <div /> : (
              <Textknopf onClick={() => void speichern(false)} disabled={laeuft}>
                Als Entwurf speichern
              </Textknopf>
            )}
            <div className={"flex items-center gap-a3" + (abschlussAmHandy ? " hidden" : "")}>
              {uebersichtMoeglich ? (
                <Textknopf
                  onClick={() => {
                    if (beleg) felderAus(beleg);
                    setBearbeiten(false);
                    setGeoeffnet(new Set());
                    setAngefasst(new Set());
                    setGeaendertSeitLaden(false);
                    setFehler(null);
                  }}
                  disabled={laeuft}
                >
                  Abbrechen
                </Textknopf>
              ) : eingebettet ? null : (
                /* In „Rechnungen prüfen“ verlaesst kein Knopf der Karte die
                   Reihe (ADR 0504, Punkt 1; #1719): hinaus geht es oben. */
                <Verweisknopf href="/dokumente?art=rechnung" art="sekundaer">Abbrechen</Verweisknopf>
              )}
              {selbstTragenMoeglich && bruttoCent !== 0 && positionen.some(gehtMit) ? (
                <Textknopf className="whitespace-nowrap" onClick={() => void speichern(true, true)} disabled={laeuft}>{SELBST_TRAGEN}</Textknopf>
              ) : null}
              <Knopf art="primaer" onClick={() => void speichern(true)} disabled={laeuft}>
                {laeuft ? "Wird gespeichert …" : uebersichtMoeglich ? "Speichern" : beleg?.original_dateiname ? "Übernehmen" : "Rechnung speichern"}
              </Knopf>
            </div>
          </div>
          {/* Platz fuer die feste Leiste mit „Übernehmen“. */}
          {abschlussAmHandy ? <div aria-hidden="true" className="h-[64px]" /> : null}
          </div>
          </>
          )}
        </div>
            }
          />
      ) : null}

      {/* Mehrere Rechnungen auf einmal hochgeladen: unten der Weg durch alle. */}
    </>
  );
}

/* Eine geprüfte Rechnung als Übersicht (ADR 0221), seit ADR 0306 wie der
   Pruefbildschirm: je Angabe eine fertige Zeile mit Haken und Stift,
   paarweise nebeneinander. Jeder Stift oeffnet das ganze Formular - die
   Angaben einer Rechnung haengen zusammen, und gespeichert wird sie als
   Ganzes. Bis zum 2026-10-06 eine Liste mit einem Stift am Kopf. */
/* Hat die Kostenart einer Zeile eine Rueckfrage zur Umlagefaehigkeit? */
function hatRueckfrage(p: { kostenart_code: string }): boolean {
  return kostenart(p.kostenart_code)?.umlagefaehigkeit === "klaerung_erforderlich";
}

/* Im Haus mit einer Einheit (ADR 0496, #1646): `nicht_umlagefaehig` ist
   „Nein“, jeder andere Schluessel „Ja“, keiner ist offen. */
function umlegenWort(s: string | null | undefined): "Ja" | "Nein" | null {
  return !s ? null : s === "nicht_umlagefaehig" ? "Nein" : "Ja";
}

/* Die Antwort in den Worten des Formulars; null, wenn sie fehlt. */
function antwortWort(a: string | null | undefined): string | null {
  return a === "umlagefaehig" ? "Darf umgelegt werden" : a === "nicht_umlagefaehig" ? "Darf nicht umgelegt werden" : null;
}

function Rechnungsuebersicht({ beleg: b, objekte, aufstellung = false, einzigeEinheit = false, bearbeiten }: { beleg: Beleg; objekte: Objekt[]; aufstellung?: boolean; einzigeEinheit?: boolean; bearbeiten: () => void }) {
  const o = objekte.find((x) => x.id === b.objekt_id);
  /* `pflicht`: fehlt der Wert, steht darunter "prüfen", wie im Formular.
     Dieselben Angaben, die `belegOffen()` verlangt. Seit dem 2026-10-07: eine
     geprueft gespeicherte Rechnung ohne Absender, Datum oder Betrag stand in
     der Sammelpruefung nur mit Gedankenstrichen da, und niemand sah, was zu
     tun ist (Rueckmeldung von Nico). */
  const kopf: { k: string; beschriftung: string; wert: string | null; breit?: boolean; pflicht?: boolean }[] = [
    { k: "objekt", beschriftung: "Objekt", wert: o ? objektWahltext(o, objekte) : null, pflicht: true },
    { k: "lieferant", beschriftung: "Von wem die Rechnung stammt", wert: b.lieferant.trim() || null, pflicht: true },
    { k: "rechnungsnummer", beschriftung: "Rechnungsnummer", wert: b.rechnungsnummer || null },
    /* Nur beim Gebuehrenbescheid, nur zum Ansehen (ADR 0314, #795). */
    ...(b.kassenzeichen ? [{ k: "kassenzeichen", beschriftung: "Kassenzeichen", wert: b.kassenzeichen }] : []),
    { k: "rechnungsdatum", beschriftung: "Rechnungsdatum", wert: b.rechnungsdatum ? datum(b.rechnungsdatum) : null, pflicht: !aufstellung },
    { k: "bruttobetrag", beschriftung: "Gesamtbetrag", wert: b.bruttobetrag_cent == null ? null : betragEur(b.bruttobetrag_cent), pflicht: true },
    /* ADR 0355: Datum, sonst Monat, sonst ein frueher gespeichertes Jahr,
       dahinter der Zeitraum vom Server, ohne Objekt keiner. Beim
       Leistungsprinzip keine Zeile, wie im Formular (#1034). */
    ...(b.bruttobetrag_cent === 0 || o?.abrechnungsprinzip === "leistung" ? [] : [{
      k: "bezahlt",
      beschriftung: "Bezahlt",
      wert: [
        bezahltText(b),
        b.zahlungsfrage?.zeitraum && b.zahlungsfrage.objekt_id === b.objekt_id
          ? zeitraumSatz({ ...b.zahlungsfrage.zeitraum, nach: b.zahlungsfrage.eingeordnet_nach })
          : null,
      ].filter(Boolean).join(". "),
      breit: true,
    }]),
    ...(b.notiz ? [{ k: "notiz", beschriftung: "Notiz", wert: b.notiz, breit: true }] : []),
  ];
  const positionen = b.positionen.flatMap((p) => [
    { k: `${p.id}-art`, beschriftung: "Kostenart", wert: kostenart(p.kostenart_code)?.bezeichnung ?? p.kostenart_code },
    /* Bei einer Kostenart ist ihr Betrag der Gesamtbetrag oben (#584). */
    ...(b.positionen.length === 1 ? [] : [{
      k: `${p.id}-betrag`,
      beschriftung: "Betrag",
      /* Der Betrag vom Server, auch bei einer Messdienstzeile: er ist dort
         beim Bestaetigen gleich der Summe je Einheit (`je_einheit_ungleich_
         position`, lib/server/bestaetigen.ts). Regel 3, Nachpruefung. */
      wert: betragEur(p.betrag_cent),
    }]),
    /* Im Haus mit einer Einheit dieselbe Frage wie in der Maske (ADR 0496, #1646). */
    einzigeEinheit
      ? { k: `${p.id}-verteilung`, beschriftung: UMLEGEN_FRAGE, wert: umlegenWort(p.umlageschluessel) }
      : { k: `${p.id}-verteilung`, beschriftung: "Wie wird verteilt?", wert: p.umlageschluessel ? schluesselWort(p.umlageschluessel) : null },
    /* Die gespeicherte Antwort auf die Rueckfrage (ADR 0317, #790). Fehlt
       sie, ist sie offen wie im Formular. */
    ...(hatRueckfrage(p) ? [{ k: `${p.id}-umlage`, beschriftung: "Umlegen?", wert: antwortWort(p.klaerung_antwort), pflicht: true }] : []),
    {
      k: `${p.id}-zeitraum`,
      beschriftung: "Leistungszeitraum",
      wert: `${datum(p.leistungszeitraum_von)}${p.leistungszeitraum_bis && p.leistungszeitraum_bis !== p.leistungszeitraum_von ? ` – ${datum(p.leistungszeitraum_bis)}` : ""}`,
    },
    /* Die Lohnkosten nach § 35a (ADR 0379): mit Betrag, oder leer mit Stift
       bei einer Kostenart, auf deren Rechnungen sie ueblich sind -- wie in
       der Bearbeitung. Sonst stuende das Feld nur dort, und wer eine
       gepruefte Rechnung oeffnet, faende es nicht (Testlauf 2026-10-15). */
    ...(p.lohnkosten_cent != null || LOHNKOSTEN_UEBLICH.has(p.kostenart_code)
      ? [{ k: `${p.id}-lohnkosten`, beschriftung: "Lohnkosten", wert: p.lohnkosten_cent != null ? betragEur(p.lohnkosten_cent) : null }]
      : []),
  ]);
  const reihen = (zeilen: typeof kopf) => {
    const aus: (typeof kopf)[] = [];
    for (const z of zeilen) {
      const letzte = aus[aus.length - 1];
      if (!z.breit && letzte && letzte.length === 1 && !letzte[0].breit) letzte.push(z);
      else aus.push([z]);
    }
    return aus.map((reihe) => (
      <div key={reihe[0].k} className="grid items-stretch gap-x-a5 desktop:gap-x-a4 @[26rem]:grid-cols-2">
        {reihe.map((z) => (
          <div key={z.k} className={"py-a3 border-b border-beige-32 " + (reihe.length === 1 ? "@[26rem]:col-span-2" : "")}>
            {/* Ein leerer Wert hat keinen Haken (2026-10-02); der Stift
                fuehrt trotzdem dorthin, wo er sich eintragen laesst. */}
            {z.k === "kassenzeichen" ? (
              <Lesezeile beschriftung={z.beschriftung} wert={z.wert} info={KASSENZEICHEN_INFO} />
            ) : z.wert === null && z.k !== "rechnungsnummer" ? (
              <>
                <Klarzeile beschriftung={z.beschriftung} wert={null} bestaetigt onBearbeiten={bearbeiten} />
                {z.pflicht ? (
                  <div className="pt-a2">
                    <Lesemarke zustand="schwach" fehlt={null} befunde={[]} im="in der Rechnung" />
                  </div>
                ) : null}
              </>
            ) : z.wert === null ? (
              <Lesezeile beschriftung={z.beschriftung} wert={null} />
            ) : (
              <Klarzeile beschriftung={z.beschriftung} wert={z.wert} bestaetigt onBearbeiten={bearbeiten} />
            )}
          </div>
        ))}
      </div>
    ));
  };
  /* Bei mehreren Kostenarten eine Liste mit Spalten statt je Position vier
     Zeilen untereinander (Issue #799, Notiz 21): bei einer Hausgeldabrechnung
     mit zwoelf Kostenarten stand derselbe Zeitraum zwoelfmal da. Der Zeitraum
     steht einmal, wenn er bei allen gleich ist. Eine Summe der Zeilen gibt es
     hier nicht: die Oberflaeche rechnet nicht, sie kaeme vom Server. */
  const zeitraumVon = (p: (typeof b.positionen)[number]) =>
    `${datum(p.leistungszeitraum_von)}${p.leistungszeitraum_bis && p.leistungszeitraum_bis !== p.leistungszeitraum_von ? ` – ${datum(p.leistungszeitraum_bis)}` : ""}`;
  const zeitraeume = new Set(b.positionen.map(zeitraumVon));
  const einZeitraum = zeitraeume.size === 1 ? [...zeitraeume][0] : null;
  /* Der Betrag vom Server, wie oben (Regel 3): bis zum 2026-10-15 zaehlte
     die Liste die Betraege je Einheit hier selbst zusammen. */
  const betragVon = (p: (typeof b.positionen)[number]) => betragEur(p.betrag_cent);
  /* Die Lohnkosten nach § 35a als eigene Spalte, wie die Zeile bei einer
     einzigen Kostenart (#1186): nur, wenn eine Zeile welche traegt oder ihre
     Kostenart sie ueblich hat. Der Betrag kommt vom Server. */
  const lohnSpalte = b.positionen.some((p) => p.lohnkosten_cent != null || LOHNKOSTEN_UEBLICH.has(p.kostenart_code));
  return (
    <div className="@container">
      {reihen(kopf)}
      {b.positionen.length > 1 ? (
        <>
          <div className="mt-a5 flex flex-wrap items-baseline justify-between gap-a3">
            <h3>Kostenarten</h3>
            {einZeitraum ? <span className="text-klein text-text/60">Leistungszeitraum {einZeitraum}</span> : null}
          </div>
          <table className="mt-a3 w-full text-left">
            <thead>
              <tr className="border-b border-beige-32 text-klein text-text/60">
                <th className="py-a2 pr-a3 font-medium">Kostenart</th>
                <th className="py-a2 pr-a3 font-medium">Verteilung</th>
                <th className="py-a2 text-right font-medium">Betrag</th>
                {lohnSpalte ? <th className="py-a2 pl-a3 text-right font-medium">davon Lohnkosten</th> : null}
              </tr>
            </thead>
            <tbody>
              {b.positionen.map((p) => (
                <tr key={p.id} className="border-b border-beige-32 align-top">
                  <td className="py-a2 pr-a3">
                    {kostenart(p.kostenart_code)?.bezeichnung ?? p.kostenart_code}
                    {einZeitraum ? null : <span className="block text-klein text-text/60">{zeitraumVon(p)}</span>}
                    {hatRueckfrage(p) ? (
                      <span className={"block text-klein " + (p.klaerung_antwort ? "text-text/60" : "text-taupe")}>
                        {antwortWort(p.klaerung_antwort) ?? "Rückfrage offen: darf sie umgelegt werden?"}
                      </span>
                    ) : null}
                  </td>
                  <td className="py-a2 pr-a3">{p.umlageschluessel ? schluesselWort(p.umlageschluessel) : "—"}</td>
                  <td className="py-a2 text-right zahlen">{betragVon(p)}</td>
                  {lohnSpalte ? (
                    <td className="py-a2 pl-a3 text-right zahlen">{p.lohnkosten_cent != null ? betragEur(p.lohnkosten_cent) : "—"}</td>
                  ) : null}
                </tr>
              ))}
            </tbody>
            {/* Summe und Rest kommen vom Server (Issue #799, #965); die
                Oberflaeche rechnet nicht. Ein Rest von null oder darunter
                steht nicht da: null ist nichts zu sagen, darunter ein alter
                Datenstand, den das Bestaetigen heute abweist. */}
            {b.summe_positionen_cent != null ? (
              <tfoot className="text-klein">
                <tr>
                  <td colSpan={2} className="pt-a2 pr-a3 font-medium">Summe der Kostenarten</td>
                  <td className="pt-a2 text-right zahlen font-medium">{betragEur(b.summe_positionen_cent)}</td>
                  {lohnSpalte ? <td /> : null}
                </tr>
                {b.nicht_uebernommen_cent != null && b.nicht_uebernommen_cent > 0 ? (
                  <tr>
                    <td colSpan={2} className="pt-a1 pr-a3 text-text/70">Nicht übernommen, vom Gesamtbetrag</td>
                    <td className="pt-a1 text-right zahlen text-text/70">{betragEur(b.nicht_uebernommen_cent)}</td>
                    {lohnSpalte ? <td /> : null}
                  </tr>
                ) : null}
              </tfoot>
            ) : null}
          </table>
          <div className="mt-a2 text-right">
            <Textknopf onClick={bearbeiten} className="text-klein">Kostenarten bearbeiten</Textknopf>
          </div>
        </>
      ) : reihen(positionen)}
    </div>
  );
}

/* Die gelesenen Zeilen einer zusammengefassten Handwerkerrechnung, oder die,
   die keine Position geworden sind (ADR 0475, #1600). Aufklappbar, zu
   Beginn zu. Alle Betraege vom Server; hier wird nichts gerechnet. Eine
   weggefallene Zeile steht grau, mit ihrem Grund. */
function Einzelzeilen({ zeilen, titel, auf, umschalten, className = "" }: {
  zeilen: readonly Einzelzeile[];
  titel: string;
  auf: boolean;
  umschalten: () => void;
  className?: string;
}) {
  return (
    <div className={"mt-a3 border-t border-beige-16 pt-a2 " + className}>
      <Textknopf kompakt className="inline-flex items-center gap-a1 text-klein" aria-expanded={auf} onClick={umschalten}>
        {titel}
        <IconRunter groesse={14} className={auf ? "rotate-180" : ""} />
      </Textknopf>
      {auf ? (
        <ul className="mt-a1 flex flex-col">
          {zeilen.map((z) => {
            const tag = z.leistungszeitraum_von
              ? `${datum(z.leistungszeitraum_von)}${z.leistungszeitraum_bis && z.leistungszeitraum_bis !== z.leistungszeitraum_von ? ` – ${datum(z.leistungszeitraum_bis)}` : ""}`
              : null;
            const haupt = z.betrag_brutto_cent != null ? z.betrag_brutto_cent : z.betrag_cent;
            return (
              <li key={z.stelle} className={"flex items-start gap-a3 border-t border-beige-16 py-a2 text-klein first:border-t-0 " + (z.wegfall ? "text-text/50" : "")}>
                <div className="min-w-0 flex-1">
                  <p className="[overflow-wrap:anywhere]">
                    {z.wortlaut?.trim() || "—"}
                    {z.ersatzteil ? <span className="ml-a2 rounded-[var(--radius-bedien)] bg-beige-16 px-a1 text-text/70">Ersatzteil</span> : null}
                  </p>
                  {[tag, z.lohnkosten_cent != null ? `Lohnkosten ${betragEur(z.lohnkosten_cent)}` : null, z.wegfall ? WEGFALL_TEXT[z.wegfall] : null].some(Boolean) ? (
                    <p className="text-text/60 zahlen">
                      {[tag, z.lohnkosten_cent != null ? `Lohnkosten ${betragEur(z.lohnkosten_cent)}` : null, z.wegfall ? WEGFALL_TEXT[z.wegfall] : null].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                </div>
                <div className="shrink-0 text-right zahlen">
                  <p>{haupt != null ? betragEur(haupt) : "—"}</p>
                  {z.betrag_brutto_cent != null && z.betrag_cent != null ? <p className="text-text/60">netto {betragEur(z.betrag_cent)}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/* Ob der Kasten zur Vertragsfrage an einer Position steht (ADR 0495,
   Punkt 3; #1645). Ohne Frage steht die Lage als Zeile mit Haken. Mit Frage
   nie bei „nicht umlagefaehig“, und bei einer Kostenart mit Rueckfrage erst
   nach deren „Ja“. Dieselbe Bedingung prueft der Server beim Annehmen
   (`vertragsfrageGestellt`, lib/vertragsklausel.ts). */
function vertragsfrageSichtbar(
  p: Pick<PositionForm, "umlageschluessel" | "klaerung_antwort">,
  lage: import("@/lib/vertrag").Vertragslage,
): boolean {
  if (!lage.frage) return true;
  if (p.umlageschluessel === "nicht_umlagefaehig") return false;
  return !lage.frage.nach_rueckfrage || p.klaerung_antwort === "umlagefaehig";
}

/* Welche Positionen an den Server gehen, und in dieser Reihenfolge: daran
   haengt, welche Zeile „Position 2“ des Servers ist. Ohne Kostenart nur,
   wenn sie nicht umgelegt wird; dort ist die Kostenart freiwillig
   (ADR 0495, #1645). */
function gehtMit(p: { kostenart_code: string; umlageschluessel: string }): boolean {
  return p.kostenart_code !== "" || p.umlageschluessel === "nicht_umlagefaehig";
}

const SELBST_TRAGEN = "Reparatur, trage ich selbst";
