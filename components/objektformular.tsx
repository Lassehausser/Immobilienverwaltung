"use client";

import { useRef, useState } from "react";
import { ortZuPostleitzahl, postleitzahlZuOrt } from "@/app/plz";
import { Abschnitt, Hinweis } from "./schale";
import { eigenerName } from "@/app/texte/objektwahl";
import { Feld, Liste, Kontrollkaestchen } from "./feld";
import { Radio, Radiogruppe } from "./auswahl";
import { IconAufwaerts, IconPlus } from "./icons";
import {
  INFO_HEIZUNGSART, INFO_VERBRAUCHSANTEIL_HEIZUNG, INFO_VERBRAUCHSANTEIL_WARMWASSER,
} from "@/app/texte/feldtexte";
import { Textknopf } from "./knopf";
import { HausgeldVerweis } from "./eigentuemergemeinschaft-frage";
import { flaecheText, flaechenabweichungSatz } from "@/app/texte/wohnflaeche";
import { PRINZIP_INFO } from "@/app/texte/abrechnungsprinzip";
import { ordneMaengel } from "./maengel-am-feld";
import { maengelMitFeld } from "@/app/anbindung/meldung";
import { datum, hundertstelAus } from "@/app/anbindung/format";
import type {
  Abrechnungsprinzip,
  Anteilsvorschlag,
  Flaechenabweichung,
  Heizungsart,
  Messdienstnummer,
  Nutzungsart,
  Objekt,
  Objektaenderung,
} from "@/app/anbindung";
/* Eigene Zeile, getrennt von der oberen aus derselben Datei (ADR 0356). */
import { flaechenherkunftText } from "@/app/texte/wohnflaeche";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Formular fuer ein Haus und seine Wohnungen - ein Baustein, weil es an
   zwei Stellen steht: in der Einrichtung (Schritt 4, mehrere Objekte,
   Upload) und auf der Stammdaten-Seite (ein Objekt, nachtraeglich).

   Felder und Wortwahl nach dem Bauplan des Backends: lib/modell.ts (Objekt,
   Einheit) und die Abschnitte 1 und 2 seines Erfassungsformulars. Der
   Zustand haelt Zeichenketten, wie eingetippt; umgewandelt wird erst beim
   Speichern (alsObjektaenderung). Die Mietverhaeltnisse haengen nicht hier:
   eine Wohnung ueberlebt ihre Mieter.
   =========================================================================== */

export type EinheitForm = {
  schluessel: string;
  id?: string;                       // gesetzt bei einer bestehenden Wohnung
  bezeichnung: string;
  etage: string;
  wohnflaeche: string;
  zimmer: string;
  nutzungsart: Nutzungsart;
  miteigentumsanteil: string;
  wird_vermietet: boolean;
  hat_feuerstaette: boolean;
  /* An der Zentralheizung und am zentralen Warmwasser (ADR 0487, #1651).
     Vorgabe ja, wie am Server; ein gespeichertes Nein kommt aus dem Objekt. */
  an_zentralheizung: boolean;
  warmwasser_zentral: boolean;
  /* Der Anteil aus einer eigenen Abrechnung, wenn keiner eingetragen ist
     (ADR 0300, Issue #735). Nur zum Anbieten; gespeichert wird das Feld. */
  miteigentumsanteil_vorschlag?: Anteilsvorschlag | null;
  /* Die Flaeche aus der eigenen Abrechnung, wenn sie abweicht (ADR 0342,
     Issue #938). Nur zum Anbieten. */
  wohnflaeche_abweichung?: Flaechenabweichung | null;
  /* Woher die Flaeche stammt, wenn aus einer eigenen Abrechnung (ADR 0356,
     Punkt 2): der Satz und die Flaeche, zu der er gehoert. Nur zum Zeigen;
     aendert der Vermieter die Zahl, faellt der Satz weg. */
  wohnflaeche_herkunft?: { text: string; wert: string } | null;
  /* Die Nummern beim Messdienst (ADR 0340, #927). Nur zum Zeigen. */
  messdienstnummern?: Messdienstnummer[];
};

export type ObjektForm = {
  /* Hat der Vermieter bestaetigt, dass diese Anschrift so gemeint ist,
     obwohl schon ein Haus darauf steht? Leer vorbelegt, und er sieht das Feld
     nur, wenn die Anschrift wirklich doppelt ist.

     Bleibt vorerst im Browser: die Spalte `anschrift_nr` und die Abweisung
     ohne Bestaetigung gehoeren dem Server und sind als Issue gestellt. Bis
     dahin ist die Sperre eine des Bildschirms und keine des Bestandes.
     → ADR 0147 */
  anschrift_bestaetigt: boolean;
  schluessel: string;
  id?: string;                       // gesetzt bei einem bestehenden Haus
  /* Der Name, den der Vermieter selbst vergibt, freiwillig. Leer heisst: das
     Objekt heisst nach Strasse und Hausnummer. Gespeichert wird er in
     `objekt.bezeichnung`, die sonst die Anschrift traegt. → ADR 0177 */
  bezeichnung: string;
  strasse: string;
  hausnummer: string;
  plz: string;
  ort: string;
  /* Leer heisst "noch nicht gewaehlt" und ausdruecklich nicht "keine".
     → ADR 0149 */
  heizungsart: Heizungsart | "";
  warmwasser_verbunden: boolean;
  verbrauchsanteil_heizung: string;
  verbrauchsanteil_warmwasser: string;
  ist_wohngebaeude: boolean;
  baujahr: string;
  /* Null heisst „noch offen“ (ADR 0337, Issue #914). */
  ist_weg: boolean | null;
  /* Die Hausgeldabrechnung als Vorschlag „ja“, solange offen (ADR 0337,
     Punkt 3). Nur angezeigt, nie vorgewaehlt. */
  ist_weg_vorschlag?: { beleg_id: string } | null;
  miteigentumsanteile_gesamt: string;
  /* Wie `miteigentumsanteil_vorschlag` an der Einheit, fuer das Haus. */
  miteigentumsanteile_gesamt_vorschlag?: Anteilsvorschlag | null;
  /* Leer heisst „noch nicht gewaehlt“ (#1044): ein neues Haus hat keine
     Vorwahl. Gewaehlt werden muss vor dem Speichern
     (`fehlendeEinrichtungspflicht`). Bei einem gespeicherten Haus heisst
     leer „noch offen“ (ADR 0353): so entsteht ein Haus aus einem Vertrag,
     und die erste Abrechnung fragt danach. */
  abrechnungsprinzip: Abrechnungsprinzip | "";
  wirtschaftsjahr_beginn_tag: string;
  wirtschaftsjahr_beginn_monat: string;
};

export const kennung = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

/* Vorgaben wie neuesObjekt() / neueEinheit() in lib/modell.ts des Backends. */
export const neueEinheitForm = (schluessel: string = kennung()): EinheitForm => ({
  schluessel, bezeichnung: "", etage: "", wohnflaeche: "", zimmer: "", nutzungsart: "wohnen",
  miteigentumsanteil: "", wird_vermietet: true, hat_feuerstaette: false,
  an_zentralheizung: true, warmwasser_zentral: true,
});

/* --- Zwei Gebaeude an einer Anschrift (ADR 0147) -------------------------

   Dieselbe Anschrift zweimal ist **erlaubt** - Vorderhaus und Hinterhaus,
   Haus 7 und Haus 7a. Sie ist nur fast immer ein Versehen, und bis zum
   2026-09-21 sagte nichts etwas dazu: nicht die Maske, nicht der Server, und
   die Datenbank fuehrt keine Eindeutigkeit auf Strasse, Hausnummer und
   Postleitzahl. Vier identische Haeuser in einer Testsitzung waren der
   Anlass.

   Also eine Warnung und ein leeres Haekchen, kein Verbot. Was diese Datei
   dabei tut, ist Nachsehen und kein Rechnen: sie vergleicht Zeichenketten. */

/** Der Vergleichsschluessel einer Anschrift: getrimmt, ohne Gross- und
    Kleinschreibung, Innenraeume zusammengezogen. */
function anschriftsschluessel(o: Pick<ObjektForm, "strasse" | "hausnummer" | "plz">): string | null {
  const teil = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  const strasse = teil(o.strasse);
  const hausnummer = teil(o.hausnummer);
  const plz = teil(o.plz);
  /* Erst wenn die Anschrift vollstaendig ist. Wer "Musterstrasse 12" tippt,
     hat auf halbem Weg "Musterstrasse 1" dastehen, und eine Warnung, die
     aufblitzt und wieder verschwindet, erzieht dazu, sie zu uebersehen.
     Der Ort zaehlt nicht mit: er folgt der Postleitzahl. → ADR 0147 */
  if (strasse === "" || hausnummer === "" || plz === "") return null;
  return `${strasse}|${hausnummer}|${plz}`;
}

/**
 * Steht an dieser Anschrift schon ein anderes Haus? Dann sein Name.
 *
 * `andere` sind die uebrigen Haeuser desselben Bildschirms **und** des
 * Bestandes; welche das sind, weiss die Seite. Verglichen wird ueber
 * `schluessel`, damit ein Haus sich nicht selbst findet.
 */
export function gleicheAnschrift(o: ObjektForm, andere: readonly ObjektForm[]): string | null {
  /* Nur ein **neues** Haus wird gefragt. Ein Haus aus dem Bestand traegt seine
     Anschrift schon, und es beim blossen Nachbearbeiten zu warnen waere Laerm:
     die Dublette entsteht drueben, und dort steht die Frage. Dass eine
     nachtraeglich geaenderte Anschrift damit nicht anschlaegt, ist der dritte
     offene Punkt von ADR 0147. */
  if (o.id !== undefined) return null;
  const meiner = anschriftsschluessel(o);
  if (meiner === null) return null;
  const treffer = andere.find(
    (x) => x.schluessel !== o.schluessel && anschriftsschluessel(x) === meiner,
  );
  return treffer ? objektName(treffer) : null;
}

/**
 * Haelt dieses Haus den Weiterknopf auf?
 *
 * Nur, solange der Vermieter die Dublette nicht ausdruecklich bestaetigt hat.
 * Das Haekchen ist leer vorbelegt (ADR 0021): eine Vorbelegung sieht aus wie
 * eine getroffene Entscheidung, und was getroffen aussieht, wird nicht mehr
 * geprueft.
 */
export function dubletteOffen(o: ObjektForm, andere: readonly ObjektForm[]): boolean {
  return !o.anschrift_bestaetigt && gleicheAnschrift(o, andere) !== null;
}

export const neuesObjektForm = (schluessel: string = kennung()): ObjektForm => ({
  schluessel, bezeichnung: "", strasse: "", hausnummer: "", plz: "", ort: "",
  /* Leer und nicht "zentral_gas". Wer die Maske durchklickte, hatte danach
     eine Gasheizung im Bestand, die er nie gewaehlt hat — dieselbe Ablehnung
     wie bei der 70 darunter. → ADR 0149 */
  heizungsart: "", warmwasser_verbunden: true,
  /* Leer und nicht "70". Die Zeile hat die 70 bis zum 2026-09-21 getragen,
     obwohl `neuesObjekt()` in lib/modell.ts:191 sie seit ADR 0128 nicht mehr
     setzt - der Kommentar darueber behauptete die Gleichheit, und niemand hat
     nachgesehen. `null` heisst "noch nicht gewaehlt" und ausdruecklich nicht
     0,70; eine Vorbelegung sieht aus wie eine getroffene Entscheidung. Auch
     keine 50: das waere derselbe Fehler am anderen Ende der Spanne. */
  verbrauchsanteil_heizung: "",
  verbrauchsanteil_warmwasser: "", ist_wohngebaeude: true, baujahr: "", ist_weg: null,
  anschrift_bestaetigt: false,
  miteigentumsanteile_gesamt: "", abrechnungsprinzip: "", wirtschaftsjahr_beginn_tag: "1",
  wirtschaftsjahr_beginn_monat: "1",
});

/* --- Die Adresse traegt den Namen ------------------------------------------

   Bis zum 2026-09-08 gab es ein eigenes Feld "Bezeichnung", und es war das
   einzige Pflichtfeld dieses Abschnitts — waehrend `strasse`, `hausnummer`,
   `plz` und `ort` in der Datenbank seit 0001 `not null` sind. Die Maske
   verlangte also das Falsche.

   Jetzt ist die Adresse Pflicht, und `objekt.bezeichnung` wird aus Strasse und
   Hausnummer gebildet. Die Spalte bleibt, sie ist `not null`; sie wird nur
   nicht mehr abgefragt. Zwei Namen fuer dasselbe Haus waren einer zu viel. */

export type Adressfeld = "strasse" | "hausnummer" | "plz" | "ort";

export const ADRESSFELDER: readonly Adressfeld[] = ["strasse", "hausnummer", "plz", "ort"];

/** Welche Adressfelder leer sind, in der Reihenfolge der Maske. */
export function fehlendeAdresse(o: ObjektForm): Adressfeld[] {
  return ADRESSFELDER.filter((f) => o[f].trim() === "");
}

const ADRESSFEHLER: Record<Adressfeld, string> = {
  strasse: "Ohne Straße lässt sich das Objekt nicht benennen.",
  hausnummer: "Ohne Hausnummer lässt sich das Objekt nicht benennen.",
  plz: "Die Adresse ist ohne Postleitzahl unvollständig.",
  ort: "Die Adresse ist ohne Ort unvollständig.",
};

/** Fehlertexte je leerem Feld. Leeres Objekt, wenn die Adresse steht. */
export function adressFehler(o: ObjektForm): Partial<Record<Adressfeld, string>> {
  return Object.fromEntries(fehlendeAdresse(o).map((f) => [f, ADRESSFEHLER[f]]));
}

/* --- Die Pflichtfelder des Hauses ------------------------------------------

   Bis zum 2026-09-14 pruefte die Maske nur die vier Adressfelder, obwohl der
   Server auch die Gesamtflaeche verlangt (`maengel()` in
   lib/server/stammdaten.ts: "Sie ist Pflicht und hat keinen Vorgabewert"). Das
   Feld trug keinen Stern, wurde nicht geprueft und nicht angesprungen — und die
   Absage des Servers war unsichtbar. In der Testsitzung vom 2026-09-13 war das
   eine der Stellen, an denen es nicht weiterging.

   Die Gesamtflaeche war bis zum 2026-09-19 das fuenfte Pflichtfeld. Sie ist
   mit ADR 0123 entfallen - der Server verlangt sie nicht mehr, weil er sie
   nie gerechnet hat. Pflicht ist damit genau die Anschrift. */

/* **Die Pflichtfelder der Maske sind die des Servers.** Genau die Anschrift,
   seit ADR 0123, und `tests/objektformular.test.ts` haelt das fest. */
export type Pflichtfeld = Adressfeld;

export const PFLICHTFELDER: readonly Pflichtfeld[] = ADRESSFELDER;

const PFLICHTFEHLER: Record<Pflichtfeld, string> = ADRESSFEHLER;

/* --- Was die Einrichtung zusaetzlich verlangt ------------------------------
   Seit ADR 0184: nichts. Bis zum 2026-09-23 verlangte sie hier die
   Heizungsart (ADR 0174). Die steht aber auf der Heizkostenabrechnung des
   Messdienstes, und von dort wird sie seit ADR 0179 vorgeschlagen - sie vom
   Vermieter vorab zu verlangen war ein Umweg um ein Blatt herum, das er
   ohnehin hochlaedt (Issue #353). Leer heisst wieder "noch nicht gewaehlt"
   (ADR 0149), und der Abschluss nennt sie als offenen Punkt, ohne
   aufzuhalten.

   Die Ebene bleibt als Name stehen, damit beide Einrichtungsseiten ihren
   Sprung ins erste offene Feld nicht umbauen muessen. Kommt je wieder eine
   Angabe dazu, die nur der gefuehrte Ablauf verlangt, gehoert sie hierher -
   mit einer Entscheidung.

   Seit dem 2026-10-13 das Abrechnungsprinzip (#1044, Lasse am 2026-10-13:
   keine Vorwahl, das Prinzip wird bewusst gewaehlt; Nico: beim Anlegen
   Pflicht). Bis dahin war „Wann bezahlt wurde“ vorgewaehlt, mit dem
   Untertitel „der häufigste Fall“, fuer den es keinen Beleg gab. Die
   Pflichtfelder des Servers bleiben die Anschrift (`PFLICHTFELDER`): er hat
   fuer das Prinzip einen Vorgabewert, und den soll die Maske nicht still
   nehmen. */
export type Einrichtungspflichtfeld = Pflichtfeld | "abrechnungsprinzip";

/* Die Erklaerung hinter dem Info-Knopf steht seit #1064 in
   `app/texte/abrechnungsprinzip.ts`, eine Quelle fuer alle Stellen der
   Frage. Hier nur weitergereicht, damit die vorhandenen Importe bleiben. */
export { PRINZIP_INFO };

export const PRINZIP_FEHLT = "Wählen Sie, was für das Abrechnungsjahr zählt.";

/* Unter der Auswahl, wenn ein gespeichertes Haus noch kein Prinzip hat
   (ADR 0353). PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */
export const PRINZIP_OFFEN = "Noch offen. Die erste Abrechnung fragt danach.";
/* Dieselbe Zeile fuer die Eigentuemergemeinschaft: „noch offen“, bis jemand
   antwortet, und die Abrechnung fragt in jeder Abrechnung des Objekts
   (ADR 0337, Punkt 4). */
export const WEG_OFFEN = "Noch offen. Die Abrechnung fragt danach.";

/* Pflicht ist die Wahl nur beim Anlegen von Hand (ADR 0348). Ein
   gespeichertes Haus ohne Prinzip ist „noch offen“ (ADR 0353, Punkt 2):
   so entsteht ein Haus aus einem Vertrag, und gefragt wird erst in der
   ersten Abrechnung, nicht beim naechsten Speichern einer anderen Angabe. */
export function prinzipFehlt(o: ObjektForm): boolean {
  return o.abrechnungsprinzip === "" && !o.id;
}

export function fehlendeEinrichtungspflicht(o: ObjektForm): Einrichtungspflichtfeld[] {
  return [...fehlendePflicht(o), ...(prinzipFehlt(o) ? ["abrechnungsprinzip" as const] : [])];
}

export function einrichtungspflichtFehler(o: ObjektForm): Partial<Record<Einrichtungspflichtfeld, string>> {
  return { ...pflichtFehler(o), ...(prinzipFehlt(o) ? { abrechnungsprinzip: PRINZIP_FEHLT } : {}) };
}

/** Welche Pflichtfelder leer sind, in der Reihenfolge der Maske. */
export function fehlendePflicht(o: ObjektForm): Pflichtfeld[] {
  return PFLICHTFELDER.filter((f) => o[f].trim() === "");
}

/** Fehlertexte je leerem Pflichtfeld. Leeres Objekt, wenn alles steht. */
export function pflichtFehler(o: ObjektForm): Partial<Record<Pflichtfeld, string>> {
  return Object.fromEntries(fehlendePflicht(o).map((f) => [f, PFLICHTFEHLER[f]]));
}

/* --- Pflicht an der Wohnung -------------------------------------------------

   Dasselbe noch einmal, eine Ebene tiefer. Getrennt und nicht in PFLICHTFELDER
   mit hinein, weil die Kennung eine andere ist: ein Objektfeld gehoert zum
   Haus, ein Einheitsfeld zu einer bestimmten Wohnung. Wer beides in eine Liste
   legt, braucht ueberall danach eine Fallunterscheidung.

   Die Bezeichnung ist die einzige: `einheitsmaengel()` in
   lib/server/stammdaten.ts verlangt sie, die Maske sagte es bis zum 2026-09-14
   nicht.

   Die Wohnflaeche steht NICHT hier - wieder nicht. Sie war vom 2026-09-22 bis
   zum 2026-09-23 Pflicht in der Einrichtung (ADR 0170) und haelt seither das
   Anlegen nicht mehr auf: sie steht in vielen Mietvertraegen nicht, und
   gebraucht wird sie erst, wenn eine Abrechnung nach ihr verteilt. Dort wird
   sie verlangt, wie ADR 0090 es fuer Datenmodell und Rechenkern immer schon
   gesagt hat (Issue #337, ADR 0183). */
export type Einheitspflichtfeld = "einheit-bezeichnung";

const EINHEITSPFLICHTFEHLER: Record<Einheitspflichtfeld, string> = {
  "einheit-bezeichnung": "Ohne Namen lässt sich die Einheit später nicht zuordnen.",
};

export function fehlendeEinheitspflicht(e: EinheitForm): Einheitspflichtfeld[] {
  const offen: Einheitspflichtfeld[] = [];
  if (e.bezeichnung.trim() === "") offen.push("einheit-bezeichnung");
  return offen;
}

export function einheitspflichtFehler(e: EinheitForm): Partial<Record<Einheitspflichtfeld, string>> {
  return Object.fromEntries(
    fehlendeEinheitspflicht(e).map((f) => [f, EINHEITSPFLICHTFEHLER[f]]),
  );
}

/** Die erste Wohnung eines Hauses, an der eine Pflichtangabe fehlt. */
export function ersteOffeneEinheit(einheiten: EinheitForm[]): EinheitForm | undefined {
  return einheiten.find((e) => fehlendeEinheitspflicht(e).length > 0);
}

/** Der Name des Hauses: Strasse und Hausnummer, sonst nichts. */
export function objektName(o: Pick<ObjektForm, "strasse" | "hausnummer">): string {
  return [o.strasse.trim(), o.hausnummer.trim()].filter(Boolean).join(" ");
}

const dezimal = (n: number | null): string => (n == null ? "" : String(n).replace(".", ","));

/* Ein gespeichertes Objekt als Formular, zum Nachbearbeiten. */
export function ausObjekt(o: Objekt): { objekt: ObjektForm; einheiten: EinheitForm[] } {
  return {
    objekt: {
      schluessel: o.id, id: o.id,
      /* Ein Haus aus dem Bestand traegt seine Anschrift schon; gefragt wird
         nur bei einem neuen (siehe `gleicheAnschrift`). Der Wert steht hier
         trotzdem, damit `dubletteOffen` ihn nie als offen liest. */
      anschrift_bestaetigt: true,
      /* Nur ein eigener Name steht im Feld. Traegt die Bezeichnung bloss die
         Anschrift, bleibt es leer - sonst stuende sie nach jeder Aenderung der
         Anschrift als alter Name weiter da. */
      bezeichnung: eigenerName(o) ?? "", strasse: o.strasse, hausnummer: o.hausnummer, plz: o.plz, ort: o.ort,
      heizungsart: o.heizungsart ?? "",
      warmwasser_verbunden: o.warmwasser_verbunden,
      verbrauchsanteil_heizung: String(Math.round(o.verbrauchsanteil_heizung * 100)),
      verbrauchsanteil_warmwasser: String(Math.round(o.verbrauchsanteil_warmwasser * 100)),
      ist_wohngebaeude: o.ist_wohngebaeude,
      baujahr: o.baujahr == null ? "" : String(o.baujahr),
      ist_weg: o.ist_weg,
      ist_weg_vorschlag: o.ist_weg_vorschlag ?? null,
      miteigentumsanteile_gesamt: dezimal(o.miteigentumsanteile_gesamt),
      miteigentumsanteile_gesamt_vorschlag: o.miteigentumsanteile_gesamt_vorschlag ?? null,
      /* Null heisst „noch offen“ (ADR 0353). */
      abrechnungsprinzip: o.abrechnungsprinzip ?? "",
      wirtschaftsjahr_beginn_tag: String(o.wirtschaftsjahr_beginn_tag),
      wirtschaftsjahr_beginn_monat: String(o.wirtschaftsjahr_beginn_monat),
    },
    einheiten: o.einheiten.map((e) => ({
      schluessel: e.id, id: e.id,
      bezeichnung: e.bezeichnung, etage: e.etage ?? "", wohnflaeche: dezimal(e.wohnflaeche_m2),
      zimmer: dezimal(e.zimmer), nutzungsart: e.nutzungsart, miteigentumsanteil: dezimal(e.miteigentumsanteil),
      wird_vermietet: e.wird_vermietet, hat_feuerstaette: e.hat_feuerstaette,
      an_zentralheizung: e.an_zentralheizung !== false, warmwasser_zentral: e.warmwasser_zentral !== false,
      miteigentumsanteil_vorschlag: e.miteigentumsanteil_vorschlag ?? null,
      wohnflaeche_abweichung: e.wohnflaeche_abweichung ?? null,
      wohnflaeche_herkunft: (() => {
        const text = flaechenherkunftText(e);
        return text ? { text, wert: dezimal(e.wohnflaeche_m2) } : null;
      })(),
      messdienstnummern: e.messdienstnummern ?? [],
    })),
  };
}

/* Ob an den Mietverhaeltnissen nichts mehr einzuholen ist.
   → ADR 0201

   Dieselbe Frage wie `haeuserVollstaendig` eine Ebene tiefer, und dieselbe
   Folge: der Mieterschritt wird uebersprungen und in der Leiste abgehakt. Wer
   einen Vertrag uebernommen hat, hat seine Angaben auf dem Pruefbildschirm
   schon einzeln bestaetigt (ADR 0094); ihn danach in eine Maske zu fuehren, in
   der nichts zu tun ist, ist ein Schritt ohne Inhalt.

   **Zwei Angaben: Name eines Hauptmieters und Mietbeginn.** Bis zum
   2026-10-10 war die Vorauszahlung die dritte, gebunden an die Lueckenliste
   des Abschlusses (`app/einrichtung/abschluss/vollstaendigkeit.ts`), damit
   niemand durchlief und am Ende vor ihr stand - die Sackgasse aus ADR 0188.
   Diese Sackgasse gibt es nicht mehr: der Abschluss sperrt nichts
   (ADR 0273) und zeigt keine offenen Punkte mehr (#916), und im
   Mieterschritt ist die Vorauszahlung seit ADR 0320 nur markiert. Ein
   Hinweis holt den Schritt nicht herbei; er erscheint nur, wenn eine Karte
   wirklich offen stuende (ADR 0328, Punkt 8). Die fehlende Vorauszahlung
   nennen die Startseite und der Abrechnungslauf.

   Kein Mietverhaeltnis heisst nicht vollstaendig: dann ist der Schritt der
   Ort, an dem eines entsteht.

   Gemessen wird am Bestand und nicht an der Herkunft. Der Projektinhaber hat
   nach "falls aus dem Mietvertrag alles ausgelesen wurde" gefragt; eine
   Uebernahme kann aber Felder offen lassen, die das Modell nicht gefunden hat.
   Am Bestand gemessen kommt dasselbe heraus, wo er es meint, und nichts wird
   durchgewunken, wo er es nicht meint. */
export function mietverhaeltnisseVollstaendig(objekte: Objekt[] | null): boolean {
  if (!objekte || objekte.length === 0) return false;
  const alle = objekte.flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse));
  if (alle.length === 0) return false;
  /* Eine vermietete Einheit ohne Mietverhaeltnis, seit dem 2026-09-24. Die
     Lueckenliste des Abschlusses zaehlt sie seither mit; stuende sie hier nicht,
     sprang der Ablauf am Mieterschritt vorbei und landete genau vor dieser
     Luecke - die Sackgasse aus ADR 0188. */
  if (objekte.some((o) => o.einheiten.some((e) => e.wird_vermietet && e.mietverhaeltnisse.length === 0))) return false;
  return alle.every((m) => {
    /* Der Hauptmieter steht je nach Alter der Zeile in `mieter` oder in
       `hauptmieter`; die Liste hat Vorrang, wenn sie dasteht (ADR 0142). */
    const haupt = m.mieter?.find((p) => p.rolle === "hauptmieter") ?? m.hauptmieter ?? null;
    const name = `${haupt?.vorname ?? ""}`.trim() !== "" && `${haupt?.nachname ?? ""}`.trim() !== "";
    /* Die Vorauszahlung zaehlt seit dem 2026-10-10 nicht mehr (ADR 0328,
       Punkt 8). */
    return name && `${m.beginn ?? ""}`.trim() !== "";
  });
}

/* Ob der Bestand so weit steht, dass die Objektmaske nichts mehr einzuholen
   haette.

   Vollstaendig heisst: jedes Haus traegt seine Pflichtfelder, hat mindestens
   eine Wohnung, und keine dieser Wohnungen laesst eine Pflichtangabe offen.
   Genau daran haengen zwei Spruenge im Ablauf - der Pruefschritt ueberspringt
   die Objektmaske, und die letzte Upload-Stufe ueberspringt den Hauptschritt
   "Objekt". Deshalb steht die Frage hier und nicht zweimal daneben: sonst
   hiesse "vollstaendig" an der einen Stelle etwas anderes als an der anderen.

   Bis zum 2026-09-24 stand dieselbe Funktion allein auf der Bestaetigen-Seite
   und entschied nur den zweiten der beiden Spruenge (dort seit dem
   2026-09-14). Die Seite gibt es seit ADR 0198 nicht mehr.

   Kein Haus heisst nicht vollstaendig: die Abrechnung danach wird je Haus
   abgelegt und kann ohne eines nicht beginnen.

   Die Flaechenabweichung zaehlt absichtlich nicht mit. `ausObjekt` setzt ihr
   Haekchen immer auf false - bestaetigt wird eine Eingabe, kein Zustand -,
   und ein gespeichertes Haus hat sie ohnehin hinter sich, sonst haette der
   Server es nicht angenommen. */
export function haeuserVollstaendig(objekte: Objekt[] | null): boolean {
  if (!objekte || objekte.length === 0) return false;
  return objekte.every((o) => {
    const f = ausObjekt(o);
    return (
      fehlendePflicht(f.objekt).length === 0
      && f.einheiten.length > 0
      && ersteOffeneEinheit(f.einheiten) === undefined
    );
  });
}

/* --- Eine eingetippte Zahl, deutsch geschrieben ----------------------------

   Bis zum 2026-09-14 stand hier `s.replace(",", ".")`. Das trifft nur das
   erste Komma und laesst den Punkt stehen: aus "1.240,00" wurde "1.240.00",
   daraus `NaN`, daraus `null`. Seit ADR 0090 darf `wohnflaeche_m2` fehlen —
   die Flaeche verschwand damit **stumm**, ohne Absage und ohne Mangel. Wer im
   Feld mit dem Platzhalter "72,50" eine vierstellige Flaeche so eintippt, wie
   sie auf jedem deutschen Mietvertrag steht, verlor sie.

   Die Regel jetzt, und sie ist absichtlich eng:

   - Steht ein Komma da, ist es das Dezimalzeichen und jeder Punkt ist
     Tausendertrennung. "1.240,50" -> 1240.5. Eindeutig, kein Ermessen.
   - Steht kein Komma da, ist ein Punkt zweideutig: "1.240" kann deutsche
     Tausendertrennung (1240) oder englische Dezimalschreibung (1.24) sein.
     Gefaltet wird nur das reine Tausendermuster, also Gruppen von genau drei
     Ziffern: "1.240" und "12.212" werden 1240 und 12212, "1.24" bleibt 1.24.
   - Alles andere bleibt, wie es war.

   Warum nicht mehr: eine Zahl umzudeuten, die der Nutzer anders gemeint haben
   koennte, ist schlimmer als sie abzulehnen. Die drei Faelle oben sind die,
   bei denen es nichts zu deuten gibt. */
const TAUSENDERMUSTER = /^-?\d{1,3}(\.\d{3})+$/;

export function zahl(s: string): number | null {
  const roh = s.trim();
  if (roh === "") return null;
  const bereinigt = roh.includes(",")
    ? roh.replace(/\./g, "").replace(",", ".")
    : TAUSENDERMUSTER.test(roh)
      ? roh.replace(/\./g, "")
      : roh;
  const n = Number(bereinigt);
  return Number.isFinite(n) ? n : null;
}

/* Prozent als Anteil: "70" -> 0.70. Ausserhalb 50 bis 70 bleibt die Vorgabe. */
/* Aus "70" wird 0,7. Ausgefuehrt seit dem 2026-09-12, weil die Uebernahme
   eines gelesenen Vertrags (pruefbildschirm.tsx) dieselben zwei Felder
   fuehrt und dieselbe Umrechnung braucht. */
export function anteil(s: string): number {
  const n = zahl(s);
  if (n === null || n < 50 || n > 70) return 0.7;
  return n / 100;
}

export function summeFlaeche(einheiten: EinheitForm[]): number {
  return einheiten.reduce((s, e) => s + (zahl(e.wohnflaeche) ?? 0), 0);
}

/* --- Flaechen: Hinweise, keine Sperren -------------------------------------

   Bis zum 2026-09-19 stand hier die Umlageflaeche (`gesamtflaeche_m2`) mit
   einer Rueckfrage, wenn die Wohnungen zusammen groesser waren als sie. Beides
   ist mit ADR 0123 weg: der Nenner der Umlage ist die Summe der Wohnflaechen,
   eine zweite, getippte Zahl hat nie gerechnet und konnte nur von der ersten
   abweichen. Die Rueckfrage verglich zwei Zahlen, von denen es nur noch eine
   gibt.

   Geblieben ist der eine Hinweis, der nichts sperrt und den Tippfehler faengt,
   den sonst niemand bemerkt: am 2026-09-13 hat eine Nutzerin 12212 m² fuer
   eine Dachgeschosswohnung eingetragen, und nichts hat widersprochen. Eine
   falsche Flaeche verschiebt still jeden Umlageanteil und faellt nie auf. */

/** Ab hier ist eine Wohnflaeche ungewoehnlich gross. Urteil, kein Rechtssatz. */
const FLAECHE_AUFFAELLIG = 300;

/**
 * Was an einer einzelnen Wohnflaeche auffaellt. Sperrt nichts. Bis ADR 0123
 * gab es einen zweiten Fall - eine Wohnung groesser als die Umlageflaeche des
 * Hauses -, der mit der Umlageflaeche entfallen ist.
 */
export function flaechenhinweis(e: EinheitForm): string | null {
  const f = zahl(e.wohnflaeche);
  if (f === null) return null;
  if (f > FLAECHE_AUFFAELLIG) {
    return `${f.toFixed(2).replace(".", ",")} m² ist ungewöhnlich groß für eine Einheit. Bitte prüfen Sie die Angabe.`;
  }
  return null;
}

/* Formular -> Aenderung (mit Kennungen bestehender Wohnungen, damit ihre
   Mietverhaeltnisse erhalten bleiben). Mietverhaeltnisse kommen von woanders. */
export function alsObjektaenderung(o: ObjektForm, einheiten: EinheitForm[]): Objektaenderung {
  return {
    /* Ein eigener Name geht vor, sonst heisst das Objekt nach seiner
       Anschrift. → ADR 0177, Issue #286 */
    bezeichnung: o.bezeichnung.trim().slice(0, 120) || objektName(o), strasse: o.strasse.trim(), hausnummer: o.hausnummer.trim(),
    plz: o.plz.trim(), ort: o.ort.trim(),
    /* Das Haekchen "zweites Gebaeude" geht mit. Bis zum 2026-09-22 blieb es
       im Formular: der Weiterknopf hielt zwar an (`dubletteOffen`), aber der
       Server bekam nie die Bestaetigung und wies das zweite Objekt trotzdem
       ab (ADR 0147, beim Bauen von Issue #291 gemessen). */
    anschrift_bestaetigt: o.anschrift_bestaetigt,
    /* Leer wird zu null: der Aufzaehlungstyp der Datenbank kennt keine leere
       Zeichenkette. → ADR 0149 */
    heizungsart: o.heizungsart || null,
    warmwasser_verbunden: o.warmwasser_verbunden,
    verbrauchsanteil_heizung: anteil(o.verbrauchsanteil_heizung),
    verbrauchsanteil_warmwasser: anteil(o.verbrauchsanteil_warmwasser),
    ist_wohngebaeude: o.ist_wohngebaeude,
    baujahr: zahl(o.baujahr),
    /* Offen heisst: das Feld fehlt, wie beim Prinzip darunter. Mit `null`
       setzte ein Formular, das in einem zweiten Fenster offen stand, eine
       inzwischen in der Abrechnung gegebene Antwort zurueck auf offen
       (Nachpruefung zu #914). */
    ...(o.ist_weg === null ? {} : { ist_weg: o.ist_weg }),
    /* Bei offener Gemeinschaft fehlen die Anteile, wie `ist_weg` (Nachpruefung
       zu #914): ein `null` loeschte, was die Abrechnung inzwischen eingetragen
       hat. Bei „nein“ gibt es keine Anteile, bei „ja“ die eingetragenen. */
    ...(o.ist_weg === null ? {} : { miteigentumsanteile_gesamt: o.ist_weg ? zahl(o.miteigentumsanteile_gesamt) : null }),
    /* Leer heisst: das Feld fehlt (ADR 0353). Der Server laesst das Prinzip
       dann, wie es ist, und macht es nie still zu `abfluss`; bis zum
       2026-10-13 machte diese Zeile aus jedem offenen Haus beim naechsten
       Speichern einer Einheit oder eines Mieters eines mit Abflussprinzip.
       Mit `null` statt Fehlen setzte ein veraltetes Formular in einem
       zweiten Fenster eine inzwischen gegebene Antwort zurueck auf offen.
       Ein neues Haus kommt hier ohne Wahl nicht an
       (`fehlendeEinrichtungspflicht`). */
    ...(o.abrechnungsprinzip ? { abrechnungsprinzip: o.abrechnungsprinzip } : {}),
    wirtschaftsjahr_beginn_tag: zahl(o.wirtschaftsjahr_beginn_tag) ?? 1,
    wirtschaftsjahr_beginn_monat: zahl(o.wirtschaftsjahr_beginn_monat) ?? 1,
    einheiten: einheiten.map((e) => ({
      ...(e.id ? { id: e.id } : {}),
      bezeichnung: e.bezeichnung.trim(), etage: e.etage.trim() || null,
      wohnflaeche_m2: zahl(e.wohnflaeche), zimmer: zahl(e.zimmer), nutzungsart: e.nutzungsart,
      ...(o.ist_weg === null ? {} : { miteigentumsanteil: o.ist_weg ? zahl(e.miteigentumsanteil) : null }),
      wird_vermietet: e.wird_vermietet, hat_feuerstaette: e.hat_feuerstaette,
      /* Wie geladen oder geaendert; nie ein stilles Ja ueber ein
         gespeichertes Nein, weil das Formular den Stand des Servers laedt. */
      an_zentralheizung: e.an_zentralheizung, warmwasser_zentral: e.warmwasser_zentral,
      mietverhaeltnisse: [],
    })),
  };
}

/* --- Warum es hier kein `alsObjekteingabe` mehr gibt -----------------------

   Bis zum 2026-09-14 stand hier eine zweite Umwandlung "fuer die Einrichtung:
   ohne Kennungen, alles neu". Sie nahm `alsObjektaenderung` und loeschte jede
   Wohnungskennung wieder heraus.

   Das war der Fehler. Die Einrichtung laedt vorhandene Haeuser in dieses
   Formular (damit nichts verloren geht) und schickte sie danach ohne Kennung
   zurueck — also als Anlage statt als Aenderung. Jeder Durchlauf verdoppelte
   den Bestand: aus einem Haus wurden zwei, dann vier, dann acht. Am 2026-09-13
   hat eine Testsitzung so vier gleiche Haeuser mit 16 statt 4 Wohnungen
   erzeugt, und die drei Mietverhaeltnisse blieben am ersten haengen.

   Es gibt jetzt **eine** Umwandlung, `alsObjektaenderung`. Ob angelegt oder
   geaendert wird, entscheidet allein `ObjektForm.id` an `objektSpeichern` —
   und das ist auch die einzige Stelle, an der es entschieden werden kann. */

/* Exportiert seit dem 2026-09-22: die Rueckfrage zur Heizungsart auf dem
   Messdienstpaket nennt dieselben Worte (Issue #267, ADR 0179). */
export const HEIZUNGSARTEN = [
  /* Oben "noch nicht gewaehlt", ganz unten "Keine gemeinsame Heizung" — zwei
     verschiedene Dinge, und nur das zweite ist eine Aussage. → ADR 0149

     Die obere Zeile hiess bis zum 2026-09-22 "Weiß ich noch nicht" und
     seither "Bitte wählen" (ADR 0174). Pflicht ist die Angabe seit ADR 0184
     nicht mehr; "Bitte wählen" bleibt trotzdem stehen, weil es den Zustand
     nennt, ohne etwas zu versprechen. */
  { wert: "", text: "Bitte wählen" },
  { wert: "zentral_gas", text: "Zentralheizung, Gas" }, { wert: "zentral_oel", text: "Zentralheizung, Öl" },
  { wert: "fernwaerme", text: "Fernwärme" }, { wert: "waermepumpe", text: "Wärmepumpe" },
  { wert: "pellets", text: "Pellets" }, { wert: "dezentral_etagenheizung", text: "Etagenheizung (dezentral)" },
  { wert: "keine", text: "Keine gemeinsame Heizung" },
];
const NUTZUNGSARTEN = [{ wert: "wohnen", text: "Wohnen" }, { wert: "gewerbe", text: "Gewerbe" }, { wert: "gemischt", text: "Gemischt" }, { wert: "garage", text: "Garage" }];
const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"]
  .map((text, i) => ({ wert: String(i + 1), text }));

const knopfWeg =
  "min-h-[var(--groesse-klick)] px-a2 shrink-0 text-klein text-text/60 cursor-pointer " +
  "rounded-[var(--radius-bedien)] uebergang-bedien hover:bg-beige-08 hover:text-red active:scale-[0.98]";
const knopfHinzu =
  "w-full min-h-[44px] flex items-center justify-center gap-a2 border border-dashed border-beige " +
  "text-fliess cursor-pointer rounded-[var(--radius-behaelter)] py-a3 uebergang-bedien " +
  "hover:bg-beige-08 hover:border-text/50 active:scale-[0.99]";

/* Der Verbrauchsanteil nach HeizkostenV § 7/8. Die Spalte im Backend laesst
   nur 0,50 bis 0,70 zu (Migration 0001) - ausserhalb wuerde die Datenbank die
   Zeile ablehnen, und zwar erst beim Speichern. Deshalb hier schon rot. */
export function anteilFehler(wert: string): string | undefined {
  if (wert.trim() === "") return undefined;
  const n = zahl(wert);
  if (n === null) return "Nur die Zahl, ohne Prozentzeichen.";
  if (n < 50 || n > 70) return "Erlaubt sind 50 bis 70.";
  return undefined;
}

/* Der Miteigentumsanteil, den eine eigene Abrechnung nennt (ADR 0300,
   Issue #735): als Knopf am leeren Feld, mit der Abrechnung, aus der er
   stammt. Nie eingetragen, bevor der Vermieter ihn uebernimmt; gespeichert
   wird mit dem Objekt. Nur bei einer Eigentuemergemeinschaft. */
function AnteilAusAbrechnung({ vorschlag, leer, onUebernehmen }: {
  vorschlag: Anteilsvorschlag | null;
  leer: boolean;
  onUebernehmen: (text: string) => void;
}) {
  if (!vorschlag || !leer) return null;
  const text = dezimal(vorschlag.anteil);
  return (
    <p className="mt-a2 text-klein text-text/70">
      Die Abrechnung {datum(vorschlag.zeitraum_von)} – {datum(vorschlag.zeitraum_bis)} nennt {text}.{" "}
      <Textknopf onClick={() => onUebernehmen(text)} className="text-klein">{text} übernehmen</Textknopf>
    </p>
  );
}

/* Die Nummern beim Messdienst als Satz: „Beim Messdienst: Techem Nr. 5,
   ista Nr. 04“. Platzhalter, Wortlaut Nico. Exportiert fuer den Test. */
export function messdienstnummernText(n: readonly Messdienstnummer[]): string {
  return `Beim Messdienst: ${n.map((m) => `${m.firma} Nr. ${m.nummer}`).join(", ")}`;
}

/* Die Flaeche aus der eigenen Abrechnung, wenn sie von der eingetragenen
   abweicht (ADR 0342, Punkt 3; Issue #938): der Satz und die Zahl zum
   Uebernehmen, wie beim Miteigentumsanteil. Steht dieselbe Zahl schon im
   Feld, ist nichts mehr zu sagen. Zu pruefen, am Feld (ADR 0307, Stufe 2). */
function FlaecheAusAbrechnung({ abweichung, eingetragen, onUebernehmen }: {
  abweichung: Flaechenabweichung | null;
  eingetragen: string;
  onUebernehmen: (text: string) => void;
}) {
  if (!abweichung) return null;
  const text = flaecheText(abweichung.abrechnung_hundertstel);
  /* Verglichen als Hundertstel, nicht als Text: „74“ ist dieselbe Zahl wie
     „74,00“. Nur Lesen der Eingabe, kein Rechnen. */
  if (hundertstelAus(eingetragen.replace(/\./g, "")) === abweichung.abrechnung_hundertstel) return null;
  return (
    <p className="mt-a2 text-klein text-taupe">
      {flaechenabweichungSatz(abweichung)}{" "}
      <Textknopf onClick={() => onUebernehmen(text)} className="text-klein">{text} m² übernehmen</Textknopf>
    </p>
  );
}

/* --- Maengel des Servers an ihrem Feld (ADR 0334, Punkt 5; #983) -----------

   Der Server nennt zu jedem Mangel das Feld der Anfrage (`Objektaenderung`),
   etwa `einheiten.2.wohnflaeche_m2`. Die Nummer zaehlt ab 1 und meint die
   Reihenfolge, in der die Einheiten geschickt wurden; `gesendet` sind ihre
   Schluessel in genau dieser Reihenfolge. Die Stelle ist `objekt.‹Feld›` fuer
   das Haus und `‹Schluessel der Einheit›.‹Feld›` fuer eine Einheit. */
const OBJEKTFELDER: ReadonlySet<string> = new Set([
  "bezeichnung", "verbrauchsanteil_heizung", "verbrauchsanteil_warmwasser",
  "wirtschaftsjahr_beginn_tag", "wirtschaftsjahr_beginn_monat",
]);
const EINHEITSFELDER: ReadonlySet<string> = new Set(["bezeichnung", "wohnflaeche_m2", "miteigentumsanteil"]);

/** Die Stelle im Formular zu einem Feld des Servers, oder null. */
export function objektstelle(teile: (string | number)[], gesendet: readonly string[]): string | null {
  const [erst, nr, feld] = teile;
  if (teile.length === 1 && typeof erst === "string") return OBJEKTFELDER.has(erst) ? `objekt.${erst}` : null;
  if (erst !== "einheiten" || typeof nr !== "number" || teile.length !== 3 || typeof feld !== "string") return null;
  const schluessel = gesendet[nr - 1];
  return schluessel && EINHEITSFELDER.has(feld) ? `${schluessel}.${feld}` : null;
}

/** Die Saetze des Servers je Stelle, aus `maengel_mit_kennung`. */
export function objektfehlerVomServer(fehler: unknown, gesendet: readonly string[]): Record<string, string> {
  const { amFeld } = ordneMaengel(maengelMitFeld(fehler), (t) => objektstelle(t, gesendet));
  return Object.fromEntries(Object.entries(amFeld).map(([k, saetze]) => [k, saetze.join(" ")]));
}

export function ObjektFormular({
  objekt: o,
  einheiten,
  offeneEinheiten,
  pflichtFehler,
  einheitFehler,
  onObjekt,
  onEinheit,
  onEinheitHinzu,
  onEinheitWeg,
  onEinheitUmschalten,
  dublette = null,
  teil = "alles",
  serverFehler,
}: {
  /* Die Saetze des Servers je Stelle (`objektfehlerVomServer`). Die eigene
     Pruefung geht vor; was sie nicht kennt, sagt der Server. */
  serverFehler?: Record<string, string>;
  /* Welcher Teil steht. "alles" in der Einrichtung und beim Anlegen. Die
     Übersicht der Anwendung öffnet je Block nur seinen Teil: das Objekt ohne
     seine Einheiten, oder eine Einheit - offen, ohne Überschrift und ohne den
     Knopf für eine weitere. → ADR 0220 */
  teil?: "alles" | "objekt" | "einheit";
  objekt: ObjektForm;
  einheiten: EinheitForm[];
  offeneEinheiten: Set<string>;
  /* Der Name des Hauses, das schon an dieser Anschrift steht - oder null.
     Die Seite rechnet ihn aus (`gleicheAnschrift`), weil nur sie weiss, was
     sonst noch auf dem Bildschirm und im Bestand steht. → ADR 0147 */
  dublette?: string | null;
  /* Gesetzt, wenn der Nutzer auf Weiter gedrueckt hat und ein Pflichtfeld
     fehlt. Erst dann wird das Feld rot - nicht schon beim Oeffnen. */
  pflichtFehler?: Partial<Record<Einrichtungspflichtfeld, string>>;
  /* Dasselbe je Wohnung, nach Schluessel. Getrennt vom Objekt, weil ein
     Haus mehrere Wohnungen hat und jede ihren eigenen Fehler tragen kann. */
  einheitFehler?: Record<string, Partial<Record<Einheitspflichtfeld, string>>>;
  onObjekt: (teil: Partial<ObjektForm>) => void;
  onEinheit: (schluessel: string, teil: Partial<EinheitForm>) => void;
  onEinheitHinzu: () => void;
  onEinheitWeg: (schluessel: string) => void;
  onEinheitUmschalten: (schluessel: string) => void;
}) {
  /* Leer verhaelt sich wie "keine", aus einem anderen Grund: dort ist die
     Folgefrage gegenstandslos, hier fehlt ihre Grundlage. Gleich in
     lib/modell.ts, `hatZentraleHeizung`. */
  const mitHeizung = o.heizungsart !== "" && o.heizungsart !== "keine"
    && o.heizungsart !== "dezentral_etagenheizung";

  /* Der Haken am Wirtschaftsjahr. Zwei Quellen, nicht eine: was der Nutzer
     angehakt hat, und was in den Daten steht. Ein reiner Zustand wuerde beim
     Anhaken sofort zurueckspringen (die Daten stehen ja noch auf 1.1.), ein
     rein abgeleiteter liesse sich nie anhaken. Deshalb beides, verodert - und
     beim Abhaken gehen die Daten auf den 1. Januar zurueck, womit auch der
     abgeleitete Teil wieder falsch ist. */
  const [jahrGewaehlt, setJahrGewaehlt] = useState(false);
  const abweichendesJahr = jahrGewaehlt
    || !(o.wirtschaftsjahr_beginn_tag === "1" && o.wirtschaftsjahr_beginn_monat === "1");

  /* Was diese Komponente zuletzt selbst in das Ortsfeld geschrieben hat.
     Ueberschrieben oder geleert wird nur, was leer ist oder von uns stammt -
     ein selbst getippter Ort bleibt stehen.

     Nach dem Zuklappen und erneuten Aufklappen ist die Erinnerung weg. Dann
     gilt der vorsichtigere Fall: ein gefuelltes Feld wird nicht mehr
     angefasst, ein leeres schon. Lieber einmal nicht fuellen als einmal
     ueberschreiben. */
  const ortVonUns = useRef<string | null>(null);
  /* Und umgekehrt, fuer die Postleitzahl aus dem Ort. */
  const plzVonUns = useRef<string | null>(null);

  async function postleitzahlGetippt(wert: string) {
    onObjekt({ plz: wert });

    const unser = o.ort.trim() === "" || o.ort === ortVonUns.current;
    if (!unser) return;
    /* Erst bei fuenf Ziffern etwas tun, sonst flackert es beim Tippen. */
    if (!/^\d{5}$/.test(wert.trim())) return;

    const gefunden = await ortZuPostleitzahl(wert);
    ortVonUns.current = gefunden ?? "";
    onObjekt({ ort: gefunden ?? "" });
  }

  /* Die Gegenrichtung (Wunsch des Projektinhabers vom 2026-09-20): der Ort
     bringt die Postleitzahl mit, wenn er genau eine hat - in ein leeres oder
     von uns gefuelltes Feld, nie ueber eine getippte Zahl. */
  async function ortGetippt(wert: string) {
    onObjekt({ ort: wert });
    const unser = o.plz.trim() === "" || o.plz === plzVonUns.current;
    if (!unser) return;
    /* Nichts gefunden heisst auch: eine Zahl von uns zu einem frueheren Ort
       gilt nicht mehr und wird geleert - wie der Ort in der Gegenrichtung. */
    const gefunden = (await postleitzahlZuOrt(wert)) ?? "";
    plzVonUns.current = gefunden;
    onObjekt({ plz: gefunden });
  }
  /* Die Karten der Einheiten, einmal gebaut: sie stehen im Ganzen unter
     der Überschrift "Einheiten", und allein, wenn eine Einheit bearbeitet wird. */
  const einheitenKarten = (
    <>
        {einheiten.map((e, ei) => {
          const offen = teil === "einheit" || offeneEinheiten.has(e.schluessel);
          const fl = zahl(e.wohnflaeche);
          return (
            <div key={e.schluessel} className="mb-a4 border border-beige-32 rounded-[var(--radius-behaelter)]">
              {/* Umbrechen statt die Karte zu verbreitern: bei 375 px trieb
                  „Wohnung 1 · 72,50 m² · Entfernen“ sie 20 px ueber ihre
                  Spalte (Nachpruefung zu #938, Runde 4). */}
              <div className="flex flex-wrap items-center gap-a2 pl-a4 pr-a2">
                <button type="button" onClick={() => onEinheitUmschalten(e.schluessel)} aria-expanded={offen}
                  className="min-w-0 flex-1 min-h-[var(--groesse-klick)] flex flex-wrap items-center justify-between gap-x-a3 gap-y-a1 py-a3 text-left cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:bg-beige-08">
                  <span className="flex items-center gap-a2 min-w-0">
                    <IconAufwaerts groesse={20} className={"shrink-0 text-text/60 uebergang-bedien " + (offen ? "" : "rotate-90")} />
                    <span className="truncate text-h3 font-[var(--font-ueberschrift)] font-medium tracking-[0.02em]">
                      {einheitName(e.bezeichnung, ei + 1)}
                    </span>
                  </span>
                  {fl !== null ? <span className="shrink-0 text-klein text-text/60 zahlen whitespace-nowrap">{fl.toFixed(2).replace(".", ",")} m²</span> : null}
                </button>
                <button type="button" onClick={() => onEinheitWeg(e.schluessel)} className={knopfWeg}>Entfernen</button>
              </div>
              {offen ? (
                <div className="px-a4 pb-a4">
                  {/* 200 statt 160 px: mit "m²" im Feld schnitt "z. B. 72,50" nach
                      "72,5" ab (Rueckmeldung von Nico am 2026-10-07). */}
                  <div className="grid gap-a4 tablet:grid-cols-[1fr_200px]">
                    <Feld beschriftung="Bezeichnung" pflicht name={`einheit-bezeichnung-${e.schluessel}`}
                      placeholder="EG links" value={e.bezeichnung}
                      info="So nennen Sie die Einheit. Die Bezeichnung steht auf der Abrechnung und in jeder Übersicht."
                      onChange={(ev) => onEinheit(e.schluessel, { bezeichnung: ev.target.value })}
                      fehler={einheitFehler?.[e.schluessel]?.["einheit-bezeichnung"] ?? serverFehler?.[`${e.schluessel}.bezeichnung`]} />
                    {/* Ohne Stern: die Wohnfläche darf seit ADR 0090 fehlen.
                        Verlangt wird sie erst beim Rechnen, und nur dort, wo
                        nach ihr verteilt wird. Vom 2026-09-22 bis 2026-09-23
                        trug sie trotzdem einen (ADR 0170, zurueckgenommen mit
                        ADR 0183). */}
                    <div className="min-w-0">
                      <Feld beschriftung="Wohnfläche" name={`wohnflaeche-${e.schluessel}`} inputMode="decimal" einheit="m²" placeholder="z. B. 72,50" value={e.wohnflaeche}
                        info="Nach ihr werden die meisten Kosten verteilt: Betriebskosten, Heizkosten, fast alles."
                        onChange={(ev) => onEinheit(e.schluessel, { wohnflaeche: ev.target.value })}
                        fehler={serverFehler?.[`${e.schluessel}.wohnflaeche_m2`]} />
                      {/* Die Herkunft, solange die Zahl die geladene ist (ADR 0356,
                          Punkt 2). Ohne Bestaetigung (ADR 0306). Unter dem Feld
                          und nicht unter der ganzen Zeile: dort stand sie bis zur
                          Nachpruefung zu #1029 unter „Bezeichnung“. */}
                      {e.wohnflaeche_herkunft && e.wohnflaeche === e.wohnflaeche_herkunft.wert ? (
                        <p className="mt-a1 text-klein text-text/60">Wohnfläche {e.wohnflaeche_herkunft.text}</p>
                      ) : null}
                    </div>
                  </div>
                  <FlaecheAusAbrechnung
                    abweichung={e.wohnflaeche_abweichung ?? null}
                    eingetragen={e.wohnflaeche}
                    onUebernehmen={(t) => onEinheit(e.schluessel, { wohnflaeche: t })}
                  />
                  {/* Unter welcher Nummer der Messdienst die Wohnung fuehrt
                      (ADR 0340, Punkt 2; #927), je Firma. Entsteht beim
                      Bestaetigen einer Messdienstabrechnung; hier nur gezeigt,
                      getrennt von der Wohnungsnummer des Vermieters. */}
                  {(e.messdienstnummern ?? []).length > 0 ? (
                    <p className="mt-a2 text-klein text-text/60">
                      {messdienstnummernText(e.messdienstnummern ?? [])}
                    </p>
                  ) : null}
                  {/* Sperrt nichts. Eine unsinnige Flaeche verschiebt still
                      jeden Umlageanteil und faellt sonst nie auf. */}
                  {/* Zu pruefen, am Feld und ohne Kasten (ADR 0307, Stufe 2). */}
                  {flaechenhinweis(e) ? (
                    <p className="mt-a2 text-klein text-taupe">{flaechenhinweis(e)}</p>
                  ) : null}
                  {/* Ohne Etage seit #911 (ADR 0390): sie ist nur Hilfsmittel zur
                      Lage, das Geschoss steht in der Bezeichnung. Eine schon
                      gespeicherte bleibt beim Speichern unveraendert. */}
                  <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
                    <Feld beschriftung="Zimmer" inputMode="decimal" placeholder="z. B. 3" value={e.zimmer} onChange={(ev) => onEinheit(e.schluessel, { zimmer: ev.target.value })} />
                    <Liste beschriftung="Nutzung" moeglichkeiten={NUTZUNGSARTEN} value={e.nutzungsart}
                      onChange={(ev) => onEinheit(e.schluessel, { nutzungsart: ev.target.value as Nutzungsart })} />
                  </div>
                  {o.ist_weg ? (
                    <Feld className="mt-a4 tablet:w-1/2" beschriftung="Miteigentumsanteil" inputMode="numeric" placeholder="z. B. 207" value={e.miteigentumsanteil}
                      onChange={(ev) => onEinheit(e.schluessel, { miteigentumsanteil: ev.target.value })}
                      fehler={serverFehler?.[`${e.schluessel}.miteigentumsanteil`]}
                      info="Das ist der Anteil dieser Einheit aus der Teilungserklärung. Dass er nicht zur Wohnfläche passt, ist normal." />
                  ) : null}
                  {o.ist_weg ? (
                    <AnteilAusAbrechnung
                      vorschlag={e.miteigentumsanteil_vorschlag ?? null}
                      leer={e.miteigentumsanteil.trim() === ""}
                      onUebernehmen={(t) => onEinheit(e.schluessel, { miteigentumsanteil: t })}
                    />
                  ) : null}
                  {/* Die Sorge dahinter kam im Nutzertest am 2026-09-13: ob eine
                      leere Wohnung in der Abrechnung untergeht. Sie tut es nicht,
                      und das steht seit ADR 0026 fest - aber gesagt hat es die
                      Oberflaeche nirgends. Seit dem 2026-09-14 steht der Satz
                      hinter dem Info-Knopf der Gruppe statt als Absatz darunter. */}
                  <Radiogruppe beschriftung="Status" nebeneinander className="mt-a4"
                    info="Eine nicht vermietete Einheit zählt bei der Verteilung mit, sonst würden die übrigen Mieter ihren Anteil mittragen. Eine Abrechnung bekommt sie nicht, ihr Anteil fällt Ihnen als Vermieter zu.">
                    <Radio name={`status-${e.schluessel}`} wert="vermietet" gewaehlt={e.wird_vermietet ? "vermietet" : "leerstand"}
                      onWaehlen={() => onEinheit(e.schluessel, { wird_vermietet: true })} titel="Vermietet" />
                    <Radio name={`status-${e.schluessel}`} wert="leerstand" gewaehlt={e.wird_vermietet ? "vermietet" : "leerstand"}
                      onWaehlen={() => onEinheit(e.schluessel, { wird_vermietet: false })} titel="Nicht vermietet" />
                  </Radiogruppe>
                  <Kontrollkaestchen className="mt-a2" beschriftung="In dieser Einheit gibt es einen Kamin oder Ofen" checked={e.hat_feuerstaette}
                    onChange={(ev) => onEinheit(e.schluessel, { hat_feuerstaette: ev.target.checked })} />
                  {/* Nur mit einer zentralen Heizung im Haus (ADR 0487, #1651):
                      ohne sie gibt es nichts, woran die Wohnung haengen koennte. */}
                  {mitHeizung ? (
                    <>
                      <Kontrollkaestchen className="mt-a2" beschriftung="Hängt an der Zentralheizung" checked={e.an_zentralheizung}
                        onChange={(ev) => onEinheit(e.schluessel, { an_zentralheizung: ev.target.checked })} />
                      <Kontrollkaestchen className="mt-a2" beschriftung="Warmwasser kommt aus der zentralen Anlage" checked={e.warmwasser_zentral}
                        onChange={(ev) => onEinheit(e.schluessel, { warmwasser_zentral: ev.target.checked })} />
                    </>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
    </>
  );

  return (
    <>
      {teil !== "einheit" ? (
      <>
      <Abschnitt titel="Adresse">
        <div className="grid gap-a4 tablet:grid-cols-[1fr_140px]">
          <Feld beschriftung="Straße" pflicht name={`strasse-${o.schluessel}`} placeholder="Musterstraße"
            value={o.strasse} onChange={(e) => onObjekt({ strasse: e.target.value })}
            fehler={pflichtFehler?.strasse}
            info="Straße und Hausnummer dienen zugleich als Name des Objekts, solange Sie unten keinen eigenen vergeben." />
          <Feld beschriftung="Hausnummer" pflicht name={`hausnummer-${o.schluessel}`} placeholder="z. B. 12"
            value={o.hausnummer} onChange={(e) => onObjekt({ hausnummer: e.target.value })}
            fehler={pflichtFehler?.hausnummer} />
        </div>
        <div className="mt-a4 grid gap-a4 tablet:grid-cols-[140px_1fr]">
          <Feld beschriftung="Postleitzahl" pflicht name={`plz-${o.schluessel}`} inputMode="numeric" placeholder="z. B. 10115"
            value={o.plz} onChange={(e) => postleitzahlGetippt(e.target.value)}
            fehler={pflichtFehler?.plz} />
          <Feld beschriftung="Ort" pflicht name={`ort-${o.schluessel}`} placeholder="Berlin"
            value={o.ort} onChange={(e) => ortGetippt(e.target.value)}
            fehler={pflichtFehler?.ort} />
        </div>

        {/* Ein eigener Name, freiwillig (Issue #286). Er steht in jeder Auswahl
            vor der Anschrift und ersetzt sie nicht: zwei Objekte, die beide
            "Hinterhaus" heissen, bleiben an der Anschrift unterscheidbar.
            → ADR 0177 */}
        <Feld beschriftung="Eigener Name" name={`name-${o.schluessel}`} className="mt-a4"
          placeholder="z. B. Hinterhaus" maxLength={120}
          value={o.bezeichnung} onChange={(e) => onObjekt({ bezeichnung: e.target.value })}
          fehler={serverFehler?.["objekt.bezeichnung"]}
          info="Freiwillig. In jeder Auswahl steht er vor der Anschrift, etwa „Hinterhaus, Musterstraße 12a“." />

        {/* Zwei Gebaeude an einer Anschrift sind erlaubt und fast immer ein
            Versehen. Deshalb eine Warnung und ein leeres Haekchen, kein
            Verbot - Vorderhaus und Hinterhaus gibt es wirklich.

            Sie steht hier und nicht am Weiterknopf: dort waere das Formular
            schon ausgefuellt, und wer an dieser Stelle erfaehrt, dass er das
            falsche Haus angelegt hat, wirft Arbeit weg. → ADR 0147 */}
        {dublette !== null ? (
          <Hinweis art="pruefen" titel="An dieser Anschrift steht bereits ein Objekt" className="mt-a4">
            <p>
              Es heißt „{dublette}“. Zwei Objekte an einer Anschrift gibt es —
              Vorderhaus und Hinterhaus. Ist dies das zweite, setzen Sie das
              Häkchen. Meinen Sie dasselbe Objekt, gehen Sie zurück und wählen
              Sie es aus.
            </p>
            <Kontrollkaestchen
              className="mt-a3"
              beschriftung="Das ist ein zweites Gebäude an derselben Anschrift"
              name={`zweites-gebaeude-${o.schluessel}`}
              checked={o.anschrift_bestaetigt}
              onChange={(e) => onObjekt({ anschrift_bestaetigt: e.target.checked })}
            />
          </Hinweis>
        ) : null}
      </Abschnitt>

      <Abschnitt titel="Objekt" className="mt-a5">
        {/* Baujahr und Heizungsart in einer Zeile, seit dem 2026-09-24.
            Vorher stand jedes in einem eigenen Raster mit zwei Spalten, und
            die rechte Spalte blieb beide Male leer - zwei halbe Zeilen
            untereinander, wo eine ganze Platz hat. Rueckmeldung des
            Projektinhabers. Auf dem Handy stehen sie weiter untereinander:
            dort hat das Raster nur eine Spalte. */}
        <div className="grid gap-a4 tablet:grid-cols-2">
          {/* Bis zum 2026-09-19 stand links die Gesamtflaeche, als Pflichtfeld.
              Mit ADR 0123 entfallen: die Umlage rechnet mit der Summe der
              Wohnflaechen, und die stehen unten je Wohnung. */}
          <Feld beschriftung="Baujahr" inputMode="numeric" placeholder="z. B. 1978" value={o.baujahr}
            onChange={(e) => onObjekt({ baujahr: e.target.value })} />
          {/* Ohne Stern seit ADR 0184: vorgeschlagen wird sie aus der
              Heizkostenabrechnung (ADR 0179), verlangt erst beim Rechnen. */}
          <Liste beschriftung="Heizungsart" name={`heizungsart-${o.schluessel}`} moeglichkeiten={HEIZUNGSARTEN} value={o.heizungsart}
            info={INFO_HEIZUNGSART}
            onChange={(e) => onObjekt({ heizungsart: e.target.value as Heizungsart | "" })} />
        </div>
        {mitHeizung ? (
          <>
            <Kontrollkaestchen className="mt-a2" beschriftung="Warmwasser kommt aus derselben Anlage"
              checked={o.warmwasser_verbunden} onChange={(e) => onObjekt({ warmwasser_verbunden: e.target.checked })} />
            <div className="mt-a2 grid gap-a4 tablet:grid-cols-2">
              {/* Die Zeile unter dem Feld sagt in einem Satz, was das Feld
                  ist; der Info-Knopf daneben sagt, wo die Zahl herkommt und
                  was erlaubt ist. Bis zum 2026-09-22 stand nur "Verbrauchs-
                  anteil Heizung" da, und wer das Wort nicht kennt, musste
                  erst den Knopf finden. Rueckmeldung des Projektinhabers. */}
              <Feld beschriftung="Verbrauchsanteil Heizung" inputMode="numeric" einheit="%" value={o.verbrauchsanteil_heizung}
                onChange={(e) => onObjekt({ verbrauchsanteil_heizung: e.target.value })}
                fehler={anteilFehler(o.verbrauchsanteil_heizung) ?? serverFehler?.["objekt.verbrauchsanteil_heizung"]}
                hilfe="Wie viel der Heizkosten nach Verbrauch verteilt wird. Üblich sind 70 %."
                info={INFO_VERBRAUCHSANTEIL_HEIZUNG} />
              {/* Nur bei verbundener Anlage. Ist das Warmwasser NICHT aus
                  derselben Quelle, wird nach dem Schema-Kommentar zu
                  warmwasser_verbunden nichts nach § 9 HeizkostenV
                  herausgerechnet - der Anteil waere ohne Wirkung. */}
              {o.warmwasser_verbunden ? (
                <Feld beschriftung="Verbrauchsanteil Warmwasser" inputMode="numeric" einheit="%" value={o.verbrauchsanteil_warmwasser}
                  onChange={(e) => onObjekt({ verbrauchsanteil_warmwasser: e.target.value })}
                  fehler={anteilFehler(o.verbrauchsanteil_warmwasser) ?? serverFehler?.["objekt.verbrauchsanteil_warmwasser"]}
                  hilfe="Wie viel der Warmwasserkosten nach Verbrauch verteilt wird. Üblich sind 70 %."
                  info={INFO_VERBRAUCHSANTEIL_WARMWASSER} />
              ) : null}
            </div>
          </>
        ) : null}
        <Kontrollkaestchen className="mt-a2" beschriftung="Wohngebäude" checked={o.ist_wohngebaeude}
          onChange={(e) => onObjekt({ ist_wohngebaeude: e.target.checked })} />
      </Abschnitt>

      <Abschnitt titel="Abrechnung" info="Hier legen Sie fest, was für das Abrechnungsjahr zählt und wann es beginnt." className="mt-a5">
        {/* Ohne Vorwahl und ohne Untertitel, die Erklaerung hinter dem
            Info-Knopf (#1044). „Der häufigste Fall“ stand hier seit dem
            2026-09-05 ohne Beleg. */}
        <Radiogruppe beschriftung="Was zählt für das Abrechnungsjahr?" nebeneinander pflicht={!o.id} info={PRINZIP_INFO}
          fehler={pflichtFehler?.abrechnungsprinzip}
          /* Ein gespeichertes Haus ohne Prinzip: „noch offen“, nie still
             „Wann bezahlt wurde“ (ADR 0353). Waehlen darf man trotzdem. */
          hilfe={o.id && o.abrechnungsprinzip === "" ? PRINZIP_OFFEN : undefined}>
          <Radio name={`abrechnungsprinzip-${o.schluessel}`} wert="abfluss" gewaehlt={o.abrechnungsprinzip}
            onWaehlen={() => onObjekt({ abrechnungsprinzip: "abfluss" })} titel="Wann bezahlt wurde" />
          <Radio name={`abrechnungsprinzip-${o.schluessel}`} wert="leistung" gewaehlt={o.abrechnungsprinzip}
            onWaehlen={() => onObjekt({ abrechnungsprinzip: "leistung" })} titel="Wann die Leistung erbracht wurde" />
        </Radiogruppe>
        {/* Das Abrechnungsjahr beginnt fast immer am 1. Januar. Zwei Felder
            dafuer standen hier bis zum 2026-09-22 offen und haben bei jedem
            Objekt beantwortet werden wollen, obwohl die Antwort feststand.
            Jetzt steht die Frage da, und die Felder erscheinen mit dem Haken.
            Traegt das Objekt schon ein abweichendes Datum, ist der Haken von
            selbst gesetzt - sonst waere die Angabe unsichtbar.
            Rueckmeldung des Projektinhabers. → ADR 0166 */}
        <Kontrollkaestchen className="mt-a4" beschriftung="Das Abrechnungsjahr weicht vom Kalenderjahr ab"
          checked={abweichendesJahr}
          onChange={(e) => {
            setJahrGewaehlt(e.target.checked);
            if (!e.target.checked) {
              onObjekt({ wirtschaftsjahr_beginn_tag: "1", wirtschaftsjahr_beginn_monat: "1" });
            }
          }} />
        {abweichendesJahr ? (
          /* Kein items-end: seit dem 2026-09-14 ist die Beschriftungszeile
             jedes Feldes gleich hoch, die Felder fluchten von selbst. */
          <div className="mt-a2 grid gap-a4 tablet:grid-cols-[140px_1fr]">
            <Feld beschriftung="Beginn am Tag" inputMode="numeric" value={o.wirtschaftsjahr_beginn_tag}
              onChange={(e) => onObjekt({ wirtschaftsjahr_beginn_tag: e.target.value })}
              fehler={serverFehler?.["objekt.wirtschaftsjahr_beginn_tag"]} />
            <Liste beschriftung="im Monat" moeglichkeiten={MONATE} value={o.wirtschaftsjahr_beginn_monat}
              onChange={(e) => onObjekt({ wirtschaftsjahr_beginn_monat: e.target.value })}
              fehler={serverFehler?.["objekt.wirtschaftsjahr_beginn_monat"]} />
          </div>
        ) : null}
      </Abschnitt>

      <Abschnitt titel="Eigentümergemeinschaft" className="mt-a5">
        {/* Seit ADR 0337 (Issue #914) hat die Angabe drei Zustaende. Ein neues
            Haus beginnt mit „noch offen“ und nicht mit „nein“: bis zum
            2026-10-12 legte dieses Formular jedes neue Haus mit `false` an
            und behauptete damit, was niemand gefragt hatte.

            Seit der Nachpruefung zu #914 zwei Antworten ohne Vorwahl, wie
            beim Abrechnungsprinzip (ADR 0353): ohne Wahl bleibt es offen, und
            die Abrechnung fragt. Bis dahin ein Haken, der nur „ja“ und
            „offen“ kannte; „nein“ liess sich nicht setzen, und ein
            gespeichertes „nein“ wurde nach Haken an und aus still zu offen.
            ADR 0337, Punkt 4: „Am Haus kann der Vermieter die Angabe
            jederzeit setzen.“ Die Frage im Wortlaut des Servers
            (lib/server/abrechnung.ts, dort Platzhalter). */}
        <Radiogruppe beschriftung="Gehört das Objekt zu einer Eigentümergemeinschaft?" nebeneinander
          hilfe={o.ist_weg === null ? WEG_OFFEN : undefined}>
          <Radio name={`ist-weg-${o.schluessel}`} wert="ja" gewaehlt={o.ist_weg === true ? "ja" : o.ist_weg === false ? "nein" : ""}
            onWaehlen={() => onObjekt({ ist_weg: true })} titel="Ja" />
          <Radio name={`ist-weg-${o.schluessel}`} wert="nein" gewaehlt={o.ist_weg === true ? "ja" : o.ist_weg === false ? "nein" : ""}
            onWaehlen={() => onObjekt({ ist_weg: false })} titel="Nein" />
        </Radiogruppe>
        {/* Der Vorschlag aus einer Hausgeldabrechnung, wie in der
            Abrechnung (components/eigentuemergemeinschaft-frage.tsx): derselbe
            Verweis, nichts vorgewaehlt. Entscheidung von Nico, Nachpruefung
            zu #914. */}
        {o.ist_weg === null && o.ist_weg_vorschlag ? (
          <p className="mt-a1 text-klein">
            <HausgeldVerweis belegId={o.ist_weg_vorschlag.beleg_id} />
          </p>
        ) : null}
        {o.ist_weg ? (
          <Feld className="mt-a2 tablet:w-1/2" beschriftung="Miteigentumsanteile insgesamt" inputMode="numeric" placeholder="z. B. 1000"
            value={o.miteigentumsanteile_gesamt} onChange={(e) => onObjekt({ miteigentumsanteile_gesamt: e.target.value })}
            info="Das ist die Gesamtzahl der Anteile aus Ihrer Teilungserklärung, meist 1000 oder 10000." />
        ) : null}
        {o.ist_weg ? (
          <AnteilAusAbrechnung
            vorschlag={o.miteigentumsanteile_gesamt_vorschlag ?? null}
            leer={o.miteigentumsanteile_gesamt.trim() === ""}
            onUebernehmen={(t) => onObjekt({ miteigentumsanteile_gesamt: t })}
          />
        ) : null}
      </Abschnitt>

      </>
      ) : null}

      {teil === "einheit" ? (
        <>
          {einheitenKarten}
        </>
      ) : teil === "alles" ? (
      <Abschnitt titel="Einheiten" className="mt-a5">
        {einheitenKarten}
        <button type="button" onClick={onEinheitHinzu} className={knopfHinzu}>
          <IconPlus groesse={20} />
          {einheiten.length === 0 ? "Einheit hinzufügen" : "Weitere Einheit hinzufügen"}
        </button>
      </Abschnitt>
      ) : null}
    </>
  );
}
