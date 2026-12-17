"use client";

import { UmlageVereinbarungFeld } from "./umlage-vereinbarung-feld";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useFeldFokus, useRueckweg } from "@/app/feld-fokus";
import { Karte, Abschnitt, Hinweis } from "./schale";
import { Fusszeile } from "./seitenrahmen";
import { Feld, Infozeile, Liste, Pflichthinweis } from "./feld";
import { Maengelliste } from "./maengelliste";
import { Statusmarke } from "./status";
import { Knopf, Verweisknopf, Textknopf, Textverweis } from "./knopf";
import { IconHaken, IconKreuz, IconPlus, IconPfeilRechts, IconPfeilLinks } from "./icons";
import { Uebersichtszeile, Stiftknopf } from "./uebersicht";
import { api, ApiFehler, type Betragsherkunft, type Feldabgleich, type Mieterrolle, type Mieterzeile, type Objekt, type Mietverhaeltniseingabe, type Mietverhaeltnisentfernung, type Vorauszahlungsvergleich } from "@/app/anbindung";
import { betrag, centAus, datum } from "@/app/anbindung/format";
import { grundmieteAmBeginn as grundmieteDesKerns, kautionsgrenzeCent, kautionUeberGrenze } from "@/lib/rechnen";
import { satzZu } from "@/lib/meldungen";
import { useSitzungSchweigt } from "./anmeldeweg";
import { abgleicheLaden } from "./upload";
import { herkunftFuer, unsichereAngaben } from "./leseguete";
import { mietsachenAuswahl, mietsachenName } from "@/app/texte/mietsachen";
import { OHNE_BETRAG_SATZ, VERMERK_INFO, Vermerkliste, ohneBetrag, type Vermerkzeile } from "./vermerke";
import { vermerkeOhneSachen } from "@/lib/vermerkverbrauch";
import { herkunftsmarke } from "./herkunftsmarke";
import { tagDanach } from "@/lib/betragsherkunft";
import { heuteOrtszeit } from "@/app/tagesgruss";
import { alsObjektaenderung, ausObjekt } from "./objektformular";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Erfassung der Mietverhaeltnisse - ein Baustein, weil sie an zwei Stellen
   steht: Schritt 5 der Einrichtung (alle Objekte) und die Stammdaten-Seite
   (ein Objekt). Nach Abschnitt 3 des Formulars im Backend und
   lib/modell.ts: Beginn und Ende, Vorauszahlungsstufen, Personenstufen.
   Seit dem 2026-09-07 dazu der Hauptmieter (Vor- und Nachname, wie die
   Tabelle `mieter` es fuehrt) und die Grundmiete. Seit dem 2026-09-19 auch
   die Kaution, freiwillig: der Vertrag fuehrte sie schon, das Formular
   schickte fest 0, und erfassen liess sie sich nur beim Uebernehmen eines
   gelesenen Vertrags (ADR 0132).

   Seit dem 2026-09-11 ist die Miete eine Reihe wie die beiden anderen. Vorher
   stand hier ein einzelnes Feld ohne Stichtag, und das war nicht nur
   unvollstaendig, sondern gefaehrlich: der Server macht aus einem undatierten
   Betrag eine Stufe ab Vertragsbeginn und ebnet damit eine vorhandene
   Mietgeschichte ein. Wer nur einen Tippfehler im Namen berichtigte, verlor
   sie. Siehe Issue #44 und #47, ADR 0075 und ADR 0077.
   =========================================================================== */

/* Drei Reihen, ein Formtyp. `a` und `b` sind absichtlich ohne Bedeutung: bei
   der Vorauszahlung sind es Betriebs- und Heizkosten, bei der Miete nur der
   Betrag, bei den Personen nur die Anzahl. `erfasst_am` kommt allein vom
   Server und ist nicht editierbar - es sagt, wann die Stufe eingetragen
   wurde, nicht ab wann sie gilt. */
type StufeForm = {
  schluessel: string; gueltig_ab: string; a: string; b: string; erfasst_am?: string;
  /* Woher die Stufe stammt und, bei unbekanntem Stichtag, der frueheste
     moegliche Tag (ADR 0236, Issue #523). Nur vom Server, nicht editierbar. */
  herkunft?: Betragsherkunft;
  fruehestens?: string | null;
  /* Nur bei Personen: aus welcher eigenen Abrechnung der Server die Stufe
     eingetragen hat, und mit welcher Zahl (ADR 0323, Issue #485). Aendert
     der Vermieter die Zahl, gilt die Herkunft nicht mehr, wie am Server. */
  ausAbrechnung?: { beleg_id: string; jahr: string | null; a: string };
};
type Stufenreihe = "kaltmieten" | "vorauszahlungen" | "personenzahlen";

/* Eine weitere Person im Vertrag: wer mit unterschrieben hat (Issue #95).
   Der erste Mieter steht als `vorname`/`nachname` am Mietverhaeltnis selbst -
   er war schon da, und ihn in die Liste zu ziehen haette jede Pflichtpruefung
   und jede Fundstelle mit umgebaut. Beim Absenden werden beide zu **einer**
   Liste `mieter`; wer nur `hauptmieter` zurueckschickt, loescht die weiteren
   still (ADR 0142, `ersetzeMietverhaeltnisse`). */
type PersonForm = {
  schluessel: string;
  vorname: string;
  nachname: string;
  rolle: Mieterrolle;
};

/* Eine mitvermietete Sache: Garage, Keller, Einbaukueche (ADR 0181, Issue
   #287). Die Betraege haengen an den Mietstufen, weil sie sich mit ihnen
   aendern - der Schluessel ist der der Stufe, nicht ihr Stichtag, damit ein
   geaenderter Stichtag den Betrag nicht verliert. Leer heisst: in dieser
   Stufe nichts. */
type SacheForm = {
  schluessel: string;
  art_code: string;
  bezeichnung: string;
  /* Die Nummer der Sache („4“), getrennt von der Bezeichnung (#927, #1150).
     Geht beim Speichern immer mit, leer als null. */
  nummer: string;
  betraege: Record<string, string>;
  /* Aus „+ Betrag“ an einem Vermerk entstanden (#1370). Bis zum Speichern
     steht der Vermerk dann nicht mehr daneben; ohne Betrag geht die Zeile
     gar nicht erst mit, sonst legte der Server den Vermerk ein zweites Mal
     an (ADR 0339). */
  ausVermerk?: true;
};

export type MvForm = {
  schluessel: string;
  /* Die Kennung am Server, wenn das Mietverhaeltnis schon gespeichert ist;
     bei einem neuen fehlt sie. `schluessel` taugt dafuer nicht: er ist bei
     einem neuen eine Zufallskennung der Seite (#631). */
  id?: string;
  /* Das Blatt, aus dem das Mietverhaeltnis uebernommen wurde, sonst null.
     Nicht erhoben und nicht veraenderlich - die Maske braucht es, um zu jeder
     Angabe zu sagen, woher sie kommt (ADR 0202, Issue #387). */
  beleg_id: string | null;
  /* Ob es das aktuelle Mietverhaeltnis seiner Wohnung ist, vom Server beim
     Lesen gebildet (ADR 0213, Punkt 3). Nur zur Anzeige; ein neues Formular
     hat es nicht. */
  aktuell?: boolean;
  /* Das Ende liegt vor heute (ADR 0223). Nur zur Anzeige. */
  beendet?: boolean;
  /* Das vorlaeufige Ende, wie der Server es schickt: der spaetestmoegliche
     Tag, nicht der Auszug (ADR 0336, Issue #913). Steht `ende` noch auf
     diesem Tag, ist es vorlaeufig; aendert der Vermieter es, gilt es als
     Auszugstag. Nur zur Anzeige. */
  endeVorlaeufig?: string;
  /* Die Vorauszahlung laut eigener Abrechnung neben der eingetragenen,
     wenn sie abweichen (ADR 0335, Punkt 3, Issue #919). Nur zur Anzeige. */
  vorauszahlungVergleich?: Vorauszahlungsvergleich | null;
  /* Die Antwort auf die Frage des Servers, ob eine verbundene Garage mit
     diesem Mietverhaeltnis endet (`garage_frage`, ADR 0346, Punkt 6). Nur
     gesetzt, nachdem der Server gefragt hat. */
  garageEndetMit?: boolean;
  vorname: string;
  nachname: string;
  /* Die Rolle des ersten Mieters. Zwei Eheleute, die beide unterschrieben
     haben, sind beide Hauptmieter - die Tabelle kann das seit Migration 0001.
     Mindestens einer muss Hauptmieter sein; das prueft der Server. */
  rolle: Mieterrolle;
  weitere: PersonForm[];
  /* Nicht erhoben, nur durchgereicht: IBAN, E-Mail und Telefon des
     Hauptmieters stehen seit ADR 0142 am Mieter und werden auf dem
     Pruefbildschirm uebernommen (Issue #163). `ersetzeMietverhaeltnisse`
     legt die Mietverhaeltnisse beim Speichern neu an - was diese Maske nicht
     zurueckschickt, ist danach weg. Ein Feld dafuer ist ein eigener Wunsch;
     sie stillschweigend zu loeschen waere ein Fehler. */
  iban: string | null;
  email: string | null;
  telefon: string | null;
  beginn: string;
  ende: string;
  /* Was neben der Kaltmiete mitvermietet ist, als Liste. Bis zum 2026-09-24
     stand hier ein einzelnes Feld "Sonstige Miete" mit einem Freitext, wofuer
     sie gezahlt wird (ADR 0126); seit ADR 0181 fuehrt der Server eine Liste,
     und eine Garage und ein Keller sind zwei Zeilen. Das Feld `b` der
     Mietreihe ist seitdem leer. Issue #287 */
  mietsachen: SacheForm[];
  /* Als Text wie die Betraege der Stufen; leer heisst keine Kaution. */
  kaution: string;
  kaltmieten: StufeForm[];
  vorauszahlungen: StufeForm[];
  personenzahlen: StufeForm[];
};

const kennung = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2);

const neueStufe = (): StufeForm => ({ schluessel: kennung(), gueltig_ab: "", a: "", b: "" });

/* Die Marke an einer fehlenden Vorauszahlung (ADR 0320, Issue #917): was die
   Abrechnung braucht und was leer und 0,00 heissen. */
/* Die Absage vor dem Speichern, wenn ein gespeichertes Mietverhältnis ohne
   bestätigtes Entfernen fehlt (Issue #933). Gespeichert wird dann nichts. */
export const FEHLT_OHNE_ENTFERNEN = "Ein gespeichertes Mietverhältnis fehlt hier, ohne dass Sie es entfernt haben. Gespeichert wurde nichts; bitte laden Sie die Seite neu.";

export const VORAUSZAHLUNG_FEHLT = "Die Abrechnung braucht sie. 0,00 heißt: nichts vorausgezahlt; leer lassen, wenn Sie es nicht wissen.";

/* Ein neues Mietverhaeltnis mit Vorlage ist ein Wechsel in derselben Einheit:
   die Vorlage ist der Vormieter. Es beginnt deshalb am Tag nach dessen Ende,
   nicht an dessen Beginn - bis zum 2026-10-05 stand hier der Beginn des
   Vormieters, und der vorbelegte Wechsel ueberschnitt sich garantiert mit ihm.
   Ohne Ende beim Vormieter bleibt der Beginn leer: raten waere schlimmer.

   Von den Stichtagen der Vorauszahlung bleiben die, die nach dem neuen Beginn
   liegen; sie stammen aus derselben Abrechnung des Hauses und aehneln sich
   tatsaechlich. Was davor liegt, gilt fuer den Vormieter.

   Namen, Betraege und die Personenzahl werden NICHT uebernommen: sie gehoeren
   zu einem Haushalt und einem Vertrag. Die Personenzahl stand bis zum
   2026-10-05 in der Liste des Uebernommenen; zugeklappt unter "Weitere
   Angaben" ging sie so still in den Personenschluessel des Nachmieters ein. */
export const neuesMv = (vorlage?: MvForm): MvForm => {
  const beginn = vorlage?.ende ? tagDanach(vorlage.ende) : "";
  return {
    /* Von Hand angelegt heisst: kein Blatt, und damit alles selbst eingetragen.
       Auch aus einer Vorlage - die Vorlage traegt Stichtage, keine Herkunft. */
    beleg_id: null,
    schluessel: kennung(),
    vorname: "",
    nachname: "",
    rolle: "hauptmieter",
    /* Wie die Namen: Personen gehoeren zu einem Vertrag und werden nicht
       uebernommen. */
    weitere: [],
    /* Wie die Namen: Kontaktdaten gehoeren zu einer Person und werden nicht
       vom vorigen Mietverhaeltnis uebernommen. */
    iban: null,
    email: null,
    telefon: null,
    beginn,
    ende: "",
    /* Wie die Namen: was mitvermietet ist, gehoert zu einem Vertrag. */
    mietsachen: [],
    kaution: "",
    /* Die Mietreihe wird NICHT aus der Vorlage uebernommen, auch nicht ihre
       Stichtage. Eine Mieterhoehung gehoert zu einem Vertrag und nicht zu einem
       Haus: sie folgt der ortsueblichen Vergleichsmiete und der Kappungsgrenze
       dieses einen Mietverhaeltnisses. Ein uebernommener Stichtag waere ein
       Vorschlag, der wie eine Auskunft aussieht - anders als bei der
       Vorauszahlung, deren Stichtage aus derselben Abrechnung des Hauses
       stammen und sich deshalb tatsaechlich aehneln. */
    kaltmieten: [neueStufe()],
    vorauszahlungen: [
      neueStufe(),
      ...(vorlage && beginn !== ""
        ? vorlage.vorauszahlungen
            .filter((s) => s.gueltig_ab > beginn)
            .map((s) => ({ ...s, schluessel: kennung(), a: "", b: "", erfasst_am: undefined }))
        : []),
    ],
    personenzahlen: [neueStufe()],
  };
};

/* Der Vormieter eines Wechsels: das Mietverhaeltnis mit dem spaetesten
   Beginn, nicht das letzte der Liste. Vom Server kommt die Liste das juengste
   zuerst (ADR 0213), das letzte waere dort das aelteste. */
export function vormieter(liste: MvForm[]): MvForm | undefined {
  return liste.reduce<MvForm | undefined>(
    (spaetester, m) => (!spaetester || m.beginn > spaetester.beginn ? m : spaetester),
    undefined,
  );
}

/* Die Eintraege, mit denen eine Einheit ihre bestaetigt entfernten
   Mietverhaeltnisse zum Entfernen nennt (ADR 0331, Issue #933). Seit dem
   2026-10-09 loescht der Server nur noch so; ein Mietverhaeltnis, das in der
   Liste einfach fehlt, bleibt stehen. Nur gespeicherte: ein neues Formular
   hat am Server nichts zu entfernen. */
export function entfernungenFuer(
  einheit: { mietverhaeltnisse: { id: string }[] } | undefined,
  bestaetigt: ReadonlySet<string>,
): Mietverhaeltnisentfernung[] {
  return (einheit?.mietverhaeltnisse ?? [])
    .filter((mv) => bestaetigt.has(mv.id))
    .map((mv) => ({ id: mv.id, entfernen: true }));
}

/* Gespeicherte Mietverhaeltnisse, die in der Liste fuer "Weiter" fehlen,
   ohne dass ihr Entfernen bestaetigt wurde (Issue #933). Bis zum 2026-10-09
   loeschte der Server, was in der Liste fehlte (ADR 0191); seit ADR 0331
   laesst er es stehen. Die Probe bleibt: eine fehlende Karte heisst, dass
   die Seite etwas verloren hat. Im Lauf vom 2026-10-08 verschwanden so fuenf
   Mietverhaeltnisse beim "Weiter", ohne dass "Entfernen" geklickt war; wie
   sie aus dem Formular kamen, ist nicht geklaert. Deshalb diese Probe vor
   jedem Speichern, gleich aus welchem Grund etwas fehlt. Geprueft werden nur
   Einheiten, die auch geschickt werden. */
export function fehlenOhneEntfernen(
  objekte: Objekt[],
  formulare: Record<string, { schluessel: string }[]>,
  bestaetigt: ReadonlySet<string>,
): string[] {
  const raus: string[] = [];
  for (const o of objekte) {
    for (const e of o.einheiten) {
      const liste = formulare[e.id];
      if (!liste) continue;
      const da = new Set(liste.map((m) => m.schluessel));
      for (const mv of e.mietverhaeltnisse) {
        if (!da.has(mv.id) && !bestaetigt.has(mv.id)) raus.push(mv.id);
      }
    }
  }
  return raus;
}

/* Vorhandene Mietverhaeltnisse (Zurueck aus dem Abschluss) als Formular. */
export function ausBestand(o: Objekt): Record<string, MvForm[]> {
  const r: Record<string, MvForm[]> = {};
  for (const e of o.einheiten) {
    r[e.id] = e.mietverhaeltnisse.map((mv) => ({
      schluessel: mv.id,
      id: mv.id,
      aktuell: mv.aktuell,
      beendet: mv.beendet,
      /* Die Liste hat Vorrang, wenn sie dasteht - der Server schickt beides
         (ADR 0142). Der erste Eintrag ist der erste Mieter, alle weiteren
         stehen darunter. Ohne Liste gilt `hauptmieter` wie bisher. */
      vorname: mv.mieter?.[0]?.vorname ?? mv.hauptmieter?.vorname ?? "",
      nachname: mv.mieter?.[0]?.nachname ?? mv.hauptmieter?.nachname ?? "",
      rolle: mv.mieter?.[0]?.rolle ?? "hauptmieter",
      weitere: (mv.mieter ?? []).slice(1).map((p) => ({
        schluessel: kennung(),
        vorname: p.vorname,
        nachname: p.nachname,
        rolle: p.rolle,
      })),
      iban: mv.mieter?.[0]?.iban ?? mv.hauptmieter?.iban ?? null,
      email: mv.mieter?.[0]?.email ?? mv.hauptmieter?.email ?? null,
      telefon: mv.mieter?.[0]?.telefon ?? mv.hauptmieter?.telefon ?? null,
      beleg_id: mv.beleg_id,
      beginn: mv.beginn,
      ende: mv.ende ?? "",
      ...(mv.ende_vorlaeufig && mv.ende ? { endeVorlaeufig: mv.ende } : {}),
      vorauszahlungVergleich: mv.vorauszahlung_vergleich ?? null,
      mietsachen: sachenAusBestand(mv),
      kaution: mv.kaution_cent ? betrag(mv.kaution_cent) : "",
      /* Der Rueckfall auf kaltmiete_cent ist ein Sicherheitsgurt und kein
         Normalfall: der Server schickt die Reihe immer. Antwortet eine Stelle
         doch einmal ohne sie, stuende hier sonst keine Miete mehr - und wer
         dann speichert, schriebe sie mit 0 zurueck. */
      kaltmieten: mv.kaltmieten?.length
        ? mv.kaltmieten.map((s) => ({
            schluessel: s.id,
            gueltig_ab: s.gueltig_ab,
            a: betrag(s.betrag_cent),
            /* Leer: was neben der Kaltmiete gezahlt wird, steht seit ADR 0181
               in `mietsachen` und nicht mehr an der Stufe. */
            b: "",
            erfasst_am: s.erfasst_am,
            herkunft: s.herkunft,
            fruehestens: s.gueltig_ab_fruehestens ?? null,
          }))
        : mv.kaltmiete_cent
          ? [{ schluessel: kennung(), gueltig_ab: mv.beginn, a: betrag(mv.kaltmiete_cent), b: "" }]
          : [neueStufe()],
      /* Ohne Stufe eine leere, wie bei der Kaltmiete: sonst stand kein
         Eingabefeld da, nur "+ Anpassung ab einem Stichtag", und der erste
         Betrag liess sich nur dahinter eintragen (Issue #917, Notiz 46). Eine
         leere Stufe geht beim Speichern nicht mit (`alsEingabe`). */
      vorauszahlungen: mv.vorauszahlungen.length
        ? mv.vorauszahlungen.map((s) => ({
            schluessel: s.id, gueltig_ab: s.gueltig_ab, a: betrag(s.betriebskosten_cent), b: betrag(s.heizkosten_cent),
            erfasst_am: s.erfasst_am,
            herkunft: s.herkunft,
            fruehestens: s.gueltig_ab_fruehestens ?? null,
          }))
        : [neueStufe()],
      /* Ohne Stufe eine leere, wie bei der Vorauszahlung: sonst stand kein
         Feld fuer die Personenzahl da, nur "+ Änderung ab einem Stichtag",
         und der Hinweis "Die Personenzahl fehlt" fuehrte in eine Sackgasse
         (ADR 0328, Punkt 4; #943, Notiz 24). Eine leere Stufe geht beim
         Speichern nicht mit (`alsEingabe`). */
      personenzahlen: mv.personenzahlen.length
        ? mv.personenzahlen.map((s) => {
            const a = String(s.personen_hundertstel / 100).replace(".", ",");
            return {
              schluessel: s.id, gueltig_ab: s.gueltig_ab, a, b: "",
              ...(s.aus_abrechnung ? { ausAbrechnung: { beleg_id: s.aus_abrechnung.beleg_id, jahr: s.aus_abrechnung.jahr, a } } : {}),
            };
          })
        : [neueStufe()],
    }));
    if (r[e.id].length === 0 && e.wird_vermietet) r[e.id] = [neuesMv()];
  }
  return r;
}

/* Die mitvermieteten Sachen eines Mietverhaeltnisses als Formular.

   Die Betraege nennen den Stichtag ihrer Mietstufe; hier werden sie der Stufe
   mit demselben Stichtag zugeordnet, deren Schluessel die Kennung ist - wie
   in `ausBestand`. Ein Betrag ohne passende Stufe faellt weg: der Server weist
   ihn ohnehin ab (ADR 0181).

   Schickt eine Stelle die Liste nicht, aber noch die alte sonstige Miete an
   den Stufen, entsteht daraus eine Sache "Sonstiges" mit der alten
   Bezeichnung - derselbe Rueckfall wie am Server, damit beim Speichern nichts
   verloren geht. */
/* Die Zeile, die „+ Betrag“ aus einem Vermerk macht (#1370): Art, Nummer und
   Bezeichnung wie am Vermerk, die Nummer wortgleich. */
export function sacheAusVermerk(v: Vermerkzeile): SacheForm {
  return { schluessel: kennung(), art_code: v.art_code, bezeichnung: v.bezeichnung ?? "", nummer: v.nummer ?? "", betraege: {}, ausVermerk: true };
}

/* Die Vermerke, wie sie nach dem Speichern dastehen: die offenen Zeilen aus
   „+ Betrag“ verbrauchen sie nach derselben Regel wie der Server
   (`vermerkeOhneSachen`), eine Anzahl ueber 1 sinkt um eins. Als Betrag zaehlt
   hier schon der Klick; ohne Betrag geht die Zeile gar nicht mit. */
export function vermerkeOhneOffeneSache(vermerke: readonly Vermerkzeile[], mvs: readonly { mietsachen: readonly SacheForm[] }[]): Vermerkzeile[] {
  const offen = mvs.flatMap((m) => m.mietsachen.filter((sa) => sa.ausVermerk))
    .map((sa) => ({ art_code: sa.art_code, bezeichnung: sa.bezeichnung, nummer: sa.nummer || null, betraege: [{ gueltig_ab: "", betrag_cent: 1 }] }));
  return offen.length > 0 ? vermerkeOhneSachen(vermerke, offen) : [...vermerke];
}

/* Ob „+ Betrag“ den Vermerk wirklich verbraucht: Der Server verbraucht nur,
   wenn die Sache am Mietverhaeltnis neu ist. Steht dort schon eine derselben
   Art mit derselben Nummer, oder fehlt die Nummer auf einer Seite (bei
   `sonstiges`: dieselbe Bezeichnung), gilt sie als dieselbe, und der Vermerk
   bliebe neben ihr stehen (`schreibeMietsachen`, Pruefung zu #1370). */
export function betragMoeglich(v: Vermerkzeile, sachen: readonly SacheForm[]): boolean {
  const gleich = (a: string | null | undefined, b: string | null | undefined) => (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
  return !sachen.some((sa) => !sa.ausVermerk && sa.art_code === v.art_code && (v.art_code === "sonstiges"
    ? gleich(sa.bezeichnung, v.bezeichnung)
    : gleich(sa.nummer, v.nummer) || !sa.nummer.trim() || !v.nummer?.trim()));
}

function sachenAusBestand(mv: Objekt["einheiten"][number]["mietverhaeltnisse"][number]): SacheForm[] {
  const stufen = mv.kaltmieten ?? [];
  const stufeAm = new Map(stufen.map((s) => [s.gueltig_ab, s.id]));
  if (mv.mietsachen) {
    return mv.mietsachen.map((sa) => ({
      schluessel: kennung(),
      art_code: sa.art_code,
      bezeichnung: sa.bezeichnung ?? "",
      nummer: sa.nummer ?? "",
      betraege: Object.fromEntries(
        sa.betraege
          .filter((b) => stufeAm.has(b.gueltig_ab))
          .map((b) => [stufeAm.get(b.gueltig_ab) as string, betrag(b.betrag_cent)]),
      ),
    }));
  }
  const mitBetrag = stufen.filter((s) => (s.sonstige_miete_cent ?? 0) > 0);
  if (mitBetrag.length === 0) return [];
  return [{
    schluessel: kennung(),
    art_code: "sonstiges",
    bezeichnung: mv.sonstige_miete_bezeichnung ?? "",
    nummer: "",
    betraege: Object.fromEntries(mitBetrag.map((s) => [s.id, betrag(s.sonstige_miete_cent ?? 0)])),
  }];
}

/* Die Betraege einer Sache je Mietstufe, wie sie an den Server gehen.

   Eine Stufe, in der das Feld leer bleibt, erbt den Betrag der Stufe davor -
   dieselbe Regel, die ADR 0181 fuer eine neue Stufe festlegt: "eine neue
   Stufe erbt jeden Betrag, den sie nicht selbst nennt". Der Server wendet sie
   nur an, wenn die Liste fehlt; schickt die Maske sie, schreibt er genau, was
   darin steht. Ohne diese Zeilen haette eine Garage nach einer Mieterhoehung
   still keinen Betrag mehr. Wer sie beenden will, traegt 0 ein. */
function betraegeJeStufe(m: MvForm, sa: SacheForm): { gueltig_ab: string; betrag_cent: number }[] {
  const stufen = m.kaltmieten
    .filter((s) => belegt("kaltmieten", s))
    .map((s) => ({ s, ab: s.gueltig_ab || m.beginn }))
    .sort((x, y) => (x.ab < y.ab ? -1 : x.ab > y.ab ? 1 : 0));
  const aus: { gueltig_ab: string; betrag_cent: number }[] = [];
  let davor: number | null = null;
  for (const { s, ab } of stufen) {
    const text = (sa.betraege[s.schluessel] ?? "").trim();
    const cent: number | null = text === "" ? davor : centAus(text);
    if (cent === null) continue;
    aus.push({ gueltig_ab: ab, betrag_cent: cent });
    davor = cent;
  }
  return aus;
}

function personenHundertstel(s: string): number | null {
  const n = Number(s.replace(",", ".").trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

const REIHEN = ["kaltmieten", "vorauszahlungen", "personenzahlen"] as const;

/* Die beiden Rollen, in der Reihenfolge, in der sie am Bildschirm stehen.
   Die Woerter kommen aus dem Enum `mieter_rolle` (Migration 0001); wie sie
   hier heissen, entscheidet die Oberflaeche. */
const ROLLEN: { wert: Mieterrolle; text: string }[] = [
  { wert: "hauptmieter", text: "Hauptmieter" },
  { wert: "mitmieter", text: "Mitmieter" },
];

/* Was hinter dem Infoknopf an der Rolle steht.

   **Keine Rechtsauskunft.** ADR 0142 haelt ausdruecklich fest, dass die
   Einordnung von Mitmietern als Gesamtschuldner nicht anwaltlich geprueft
   ist. Der Satz sagt deshalb nur, was die Software mit der Angabe tut. */
const ROLLE_INFO =
  "Wer den Vertrag mit unterschrieben hat, gehört hierher. Bei einem Ehepaar "
  + "sind das oft zwei Hauptmieter. Mindestens eine Person muss Hauptmieter "
  + "sein. Der erste Hauptmieter steht in den Übersichten und auf der "
  + "Abrechnung zuerst; an der Verteilung der Kosten ändert die Rolle nichts.";

/* Trägt die Person überhaupt etwas? Leere Zeilen entstehen beim Hinzufügen
   und fallen beim Absenden still weg. */
function personBelegt(p: PersonForm): boolean {
  return p.vorname.trim() !== "" || p.nachname.trim() !== "";
}

/* Drei Felder in diesem Formular heissen "Gilt ab", und keines erklaerte sich.
   Im Nutzertest am 2026-09-13 stand der Punkt zweimal auf der Liste: "gilt ab
   und Beginn erklaeren" und "gesamte Mieter Seite erklaeren".

   Der Text steht als Konstante und nicht dreimal ausgeschrieben: dieselbe
   Erklaerung dreimal getippt laeuft beim ersten Nachbessern auseinander.

   Warum das wichtig ist, steht im zweiten Satz: Wer den Betrag ueberschreibt
   statt eine Stufe anzulegen, macht ihn rueckwirkend fuer die ganze Laufzeit
   gueltig. Bei 620 auf 680 Euro zum 1. Juli sind das 360 Euro Unterschied im
   Jahr, und der Mieter stuende fuer die Monate davor im Rueckstand. */
const GILT_AB_BETRAG =
  "Ab welchem Tag dieser Betrag gilt. Bleibt das Feld leer, gilt er ab Vertragsbeginn. "
  + "Eine Erhöhung tragen Sie als weitere Stufe mit ihrem Stichtag ein. Der alte "
  + "Betrag bleibt dann für die Zeit davor stehen, und die Abrechnung rechnet beide "
  + "Zeiträume anteilig. Überschreiben Sie den alten Betrag nicht, sonst gilt der "
  + "neue rückwirkend für die ganze Laufzeit.";

const GILT_AB_PERSONEN =
  "Ab welchem Tag diese Personenzahl gilt. Bleibt das Feld leer, gilt sie ab Vertragsbeginn. "
  + "Zieht jemand ein oder aus, tragen Sie eine weitere Stufe mit dem Stichtag ein, "
  + "statt die Zahl zu überschreiben. Sonst gilt die neue Zahl rückwirkend für das ganze Jahr.";

/* Traegt die Stufe ueberhaupt etwas? Nur die Vorauszahlung hat zwei Betraege,
   und einer davon reicht. Leere Stufen fallen beim Absenden still weg - sie
   entstehen beim Hinzufuegen und sind kein Fehler, solange niemand sie
   ausfuellt - und werden deshalb auch nicht geprueft. */
function belegt(art: Stufenreihe, s: StufeForm): boolean {
  return art === "vorauszahlungen" ? s.a.trim() !== "" || s.b.trim() !== "" : s.a.trim() !== "";
}

/* Zwei Stufen derselben Reihe duerfen nicht am selben Tag beginnen: ihre
   Zeitraeume ueberlappen sich, und alle drei Reihen haben dagegen einen
   Ausschluss-Index in der Datenbank (Migrationen 0001, 0010 und 0028). Ohne
   diese Pruefung kaeme der Widerspruch erst beim Speichern zurueck, als
   Serverfehler ohne Bezug zu einem Feld.

   Geprueft wird gegen denselben Wert, der spaeter geschickt wird: ein leerer
   Stichtag ist der Vertragsbeginn. Zwei Stufen ohne Stichtag sind deshalb
   ebenfalls doppelt, auch wenn beide Felder leer aussehen. */
function doppelteStichtage(m: MvForm, art: Stufenreihe): Set<string> {
  const gesehen = new Set<string>();
  const doppelt = new Set<string>();
  for (const s of m[art]) {
    if (!belegt(art, s)) continue;
    const tag = s.gueltig_ab || m.beginn;
    if (gesehen.has(tag)) doppelt.add(s.schluessel);
    else gesehen.add(tag);
  }
  return doppelt;
}

/* Das Erfassungsdatum steht klein unter der Zeile und entscheidet nichts. Es
   beantwortet eine Frage, die selten gestellt wird: seit wann wusste ich von
   dieser Erhoehung? Neue Stufen tragen es nicht - sie sind noch nicht
   erfasst. */
/* Davor, seit Issue #523, woher die Stufe stammt: laut Vertrag, als
   Lesefehler korrigiert, laut Mieterhoehung vom ..., von Hand eingetragen
   am ... (ADR 0236). Und ist der Stichtag unbekannt, der frueheste moegliche
   Tag - gerechnet wird mit dem eingetragenen, dem spaetesten. */
export function herkunftText(h: Betragsherkunft | undefined): string | null {
  if (!h) return null;
  switch (h.art) {
    case "vertrag": return "laut Vertrag";
    case "lesefehler": return "als Lesefehler korrigiert";
    case "schreiben": return h.datum ? `laut Mieterhöhung vom ${datum(h.datum)}` : "laut Mieterhöhung";
    case "hand": return h.datum ? `von Hand eingetragen am ${datum(h.datum)}` : "von Hand eingetragen";
  }
}

/* "Aus Ihrer Abrechnung 2024" an einer Personenzahl, die der Server aus einer
   alten Abrechnung uebernommen hat (ADR 0323, Issue #485), mit dem Weg zum
   Dokument. Nur solange die Zahl dieselbe ist.
   In der Einrichtung geht das Dokument in einem neuen Tab auf (Issue #906,
   `Textverweis`). */
function AusAbrechnung({ s }: { s: StufeForm }) {
  const aus = s.ausAbrechnung;
  if (!aus || aus.a !== s.a) return null;
  return (
    <p className="mt-a2 text-klein text-text/60">
      {aus.jahr ? `Aus Ihrer Abrechnung ${aus.jahr}` : "Aus Ihrer Abrechnung"}{" · "}
      <Textverweis href={`/dokumente/${encodeURIComponent(aus.beleg_id)}`} className="text-klein">ansehen</Textverweis>
    </p>
  );
}

function Erfasst({ am, herkunft, fruehestens }: { am?: string; herkunft?: Betragsherkunft; fruehestens?: string | null }) {
  const woher = herkunftText(herkunft);
  if (!am && !woher) return null;
  const teile = [
    woher ? woher.charAt(0).toUpperCase() + woher.slice(1) : null,
    fruehestens ? `Stichtag nicht bekannt, frühestens ${datum(fruehestens)}` : null,
    am ? `erfasst am ${datum(am)}` : null,
  ].filter((x): x is string => x !== null);
  const text = teile.join(" · ");
  return <p className="mt-a2 text-klein text-text/60">{text.charAt(0).toUpperCase() + text.slice(1)}</p>;
}

/* Die Grundmiete, die am ersten Tag des Mietverhaeltnisses gilt: die
   frueheste Stufe mit einem Betrag. Ein leerer Stichtag ist der
   Vertragsbeginn, wie ueberall in dieser Maske. */
/* Die Grundmiete am Mietbeginn nach der Regel des Kerns (lib/kaution.ts,
   #1178 Punkt 2). Hier wird nur aus dem Formular gelesen. */
function grundmieteAmBeginn(m: Pick<MvForm, "kaltmieten" | "beginn">): number | null {
  return grundmieteDesKerns(m.kaltmieten.filter((s) => s.a.trim() !== "").map((s) => ({ ab: s.gueltig_ab || m.beginn, cent: centAus(s.a) })));
}

/* Der Satz zur Kautionsgrenze aus dem Katalog (`kaution_ueber_drei_kaltmieten`).
   Ob sie ueberschritten ist und wo sie liegt, sagt der Kern
   (`kautionUeberGrenze`, `kautionsgrenzeCent`); die Maske rechnet nicht
   (#1178, Punkt 2). Bis zum 2026-10-19 rechnete die Maske die Grenze selbst. */
export function kautionSatz(m: Pick<MvForm, "kaution" | "kaltmieten" | "beginn">): string | null {
  const kaution = centAus(m.kaution);
  const miete = grundmieteAmBeginn(m);
  const grenze = kautionsgrenzeCent(miete);
  if (!kautionUeberGrenze(kaution, miete) || kaution === null || grenze === null) return null;
  return satzZu("kaution_ueber_drei_kaltmieten", { kaution: `${betrag(kaution)} EUR`, grenze: `${betrag(grenze)} EUR` });
}

const REIHENNAME: Record<Stufenreihe, string> = {
  kaltmieten: "die Miete",
  vorauszahlungen: "die Vorauszahlung",
  personenzahlen: "die Personenzahl",
};

/* Was auffaellt, ohne falsch zu sein.

   Keine dieser Zeilen haelt jemanden auf: beide Faelle kommen wirklich vor,
   und ein Vermieter, der seinen Vertrag vor sich hat, weiss es besser als
   diese Maske. Sie stehen hier, weil sie sonst erst in einer Abrechnung
   auffallen, die schon beim Mieter liegt.

   `nutzungsart` entscheidet mit: die Grenze von drei Kaltmieten gilt der
   Wohnraummiete. Bei Gewerbe ist eine hoehere Sicherheit normal, und ein
   Hinweis waere dort schlicht falsch. */
function plausibilitaet(m: MvForm, nutzungsart: string, mitPersonen: boolean): string[] {
  const raus: string[] = [];

  if (nutzungsart === "wohnen") {
    /* Gegen die **Grundmiete**, nicht gegen Grund- plus sonstige Miete. Genau
       dafuer stehen die beiden seit ADR 0126 nebeneinander statt ineinander:
       an der Grundmiete haengen Kappungsgrenze und Kautionsgrenze. */
    const satz = kautionSatz(m);
    if (satz) raus.push(satz);
  }

  /* Keine einzige Personenstufe: die Personenzahl ist fuer keinen Tag
     bekannt, und alles, was nach Koepfen verteilt wird, hat keinen Nenner.
     Ein Hinweis und keine Pflicht: die Zahl bei Einzug sagt nichts darueber,
     wer heute dort wohnt (Durchsicht von #362), und der Abschluss verlangt
     sie seit ADR 0188 nicht mehr. Sie hier zu nennen ist trotzdem richtig -
     wer sie zur Hand hat, traegt sie jetzt ein statt in einem halben Jahr.
     Seit ADR 0338 nicht mehr in der Einrichtung (`mitPersonen`): dort wird
     nicht nach ihr gefragt, die Abrechnung fragt sie (Issue #915). */
  if (mitPersonen && personenzahlFehlt(m)) raus.push(PERSONENZAHL_FEHLT);

  if (m.beginn !== "") {
    for (const art of REIHEN) {
      const belegte = m[art].filter((s) => belegt(art, s));
      if (belegte.length === 0) continue;
      const frueheste = belegte
        .map((s) => s.gueltig_ab || m.beginn)
        .sort((a, b) => a.localeCompare(b))[0];
      if (frueheste > m.beginn) {
        raus.push(
          `${REIHENNAME[art].charAt(0).toUpperCase()}${REIHENNAME[art].slice(1)} gilt erst ab dem `
          + `${datum(frueheste)}, das Mietverhältnis läuft aber seit dem ${datum(m.beginn)}. `
          + "Für die Zeit davor bleibt der Betrag unbekannt — tragen Sie den Stichtag auf den "
          + "Vertragsbeginn zurück, wenn er von Anfang an galt.",
        );
      }
    }
  }

  return raus;
}

/* Pflicht sind der Name des Hauptmieters und der Beginn: unter dem Namen
   geht die Abrechnung hinaus, und ohne Beginn laesst sich der Zeitraum
   nicht bestimmen. Alles andere darf spaeter kommen - der Schritt "Pruefen"
   nennt dann, was fehlt.

   Dazu kommen seit dem 2026-09-11 die doppelten Stichtage. Sie sind kein
   fehlendes Feld, sondern ein Widerspruch, gehen aber denselben Weg: rot
   markieren und hinspringen. */
export function offeneFelder(m: MvForm): string[] {
  const offen: string[] = [];
  if (m.vorname.trim() === "") offen.push(`vorname-${m.schluessel}`);
  if (m.nachname.trim() === "") offen.push(`nachname-${m.schluessel}`);
  if (m.beginn === "") offen.push(`beginn-${m.schluessel}`);
  /* Ein Ende vor dem Beginn weist die Datenbank ab (`mv_ende_nach_beginn`),
     und die Absage kam bis zum 2026-10-04 als "Beim Server ist etwas
     schiefgegangen, nicht bei Ihren Angaben" an - erneut versuchen half
     nie. Jetzt haelt der Knopf vorher an und markiert das Feld. */
  if (endeVorBeginn(m)) offen.push(`ende-${m.schluessel}`);
  /* Eine halb ausgefuellte Person: ein Name allein reicht dem Server nicht,
     und still wegzulassen waere ein Verlust ohne Hinweis. */
  for (const p of m.weitere) {
    if (!personBelegt(p)) continue;
    if (p.vorname.trim() === "") offen.push(`weitere-vorname-${p.schluessel}`);
    if (p.nachname.trim() === "") offen.push(`weitere-nachname-${p.schluessel}`);
  }
  /* Mindestens ein Hauptmieter. Der Server weist es sonst ab, und die
     Absage kaeme erst nach dem Abschicken. */
  if (m.rolle !== "hauptmieter" && !m.weitere.some((p) => personBelegt(p) && p.rolle === "hauptmieter")) {
    offen.push(`rolle-${m.schluessel}`);
  }
  /* Die Vorauszahlung der Betriebskosten ist seit ADR 0320 keine Pflicht
     mehr, auch nicht in der Einrichtung: sie wird markiert
     (`vorauszahlungFehlt`). Verlangt wird sie erst vom Abrechnungslauf
     (`keine_vorauszahlung` in lib/server/abrechnung.ts). → ADR 0320 */

  /* Die Personenzahl ist hier keine Pflicht. Vom 2026-09-22 bis zum
     2026-09-23 war sie es (ADR 0170): mindestens eine Stufe mit einem Wert.
     Die Zahl beim Einzug sagt aber nichts darueber, wer im
     Abrechnungszeitraum dort wohnt, und der aktuelle Stand steht meist in
     der letzten Betriebskostenabrechnung. Verlangt wird sie, wenn nach
     Personen verteilt wird. Die Liste am Abschluss nennt sie weiter, ohne
     aufzuhalten. → ADR 0183, Durchsicht von #362 */

  /* Eine mitvermietete Sache braucht ihre Art, sobald etwas an ihr steht,
     und ein Betrag braucht die Kaltmiete seiner Stufe: ohne sie entsteht
     die Stufe nicht, und der Betrag haette keinen Zeitraum. (ADR 0181) */
  for (const sa of m.mietsachen) {
    const etwas = sa.bezeichnung.trim() !== "" || Object.values(sa.betraege).some((b) => b.trim() !== "");
    if (etwas && sa.art_code === "") offen.push(`mietsache-art-${sa.schluessel}`);
    for (const s of m.kaltmieten) {
      if ((sa.betraege[s.schluessel] ?? "").trim() !== "" && s.a.trim() === "") {
        offen.push(`mietsache-${sa.schluessel}-${s.schluessel}`);
      }
    }
  }
  for (const art of REIHEN) {
    for (const s of doppelteStichtage(m, art)) offen.push(`stichtag-${art}-${s}`);
  }
  return offen;
}

/* Das Ende ist vorlaeufig, solange es der Tag ist, den der Server so
   geschickt hat (ADR 0336, Issue #913). PLATZHALTER fuer die Saetze:
   Wortlaut offen, Meldungsdurchsicht. */
export const VORLAEUFIG = "vorläufig";
export const ENDE_VORLAEUFIG =
  "Vorläufig: spätestens an diesem Tag ist der Mieter ausgezogen. Kennen Sie den Auszugstag, tragen Sie ihn ein.";
export function endeIstVorlaeufig(m: Pick<MvForm, "ende" | "endeVorlaeufig">): boolean {
  return m.endeVorlaeufig !== undefined && m.ende === m.endeVorlaeufig;
}

/* Weicht die Vorauszahlung laut eigener Abrechnung von der eingetragenen ab,
   ein Satz mit beiden Summen ueber denselben Zeitraum und dem Weg zur
   Abrechnung (ADR 0335, Punkt 3, Issue #919). Summen, keine Monatsbetraege;
   beide rechnet der Server. Er sperrt nichts. PLATZHALTER: Wortlaut offen. */
export function Vorauszahlungshinweis({ v }: { v: Vorauszahlungsvergleich | null }) {
  if (!v) return null;
  return (
    <p className="mt-a2 text-klein text-taupe">
      Ihre Abrechnung für {datum(v.von)} bis {datum(v.bis)} nennt <span className="zahlen">{betrag(v.abrechnung_cent)} EUR</span> Vorauszahlungen,
      eingetragen sind für dieselbe Zeit <span className="zahlen">{betrag(v.eingetragen_cent)} EUR</span>.{" "}
      <Textverweis href={`/dokumente/${encodeURIComponent(v.beleg_id)}`} className="text-klein">Abrechnung ansehen</Textverweis>
    </p>
  );
}

/* Die Frage des Servers, ob eine verbundene Garage mit dem Mietverhaeltnis
   endet (`garage_frage`, ADR 0346, Punkt 6, #981). Der Satz kommt vom
   Server; Ja heisst, sie endet am selben Tag, Nein, sie laeuft weiter. */
export function Garagenfrage({ satz, onAntwort, onAbbrechen }: { satz: string; onAntwort: (ja: boolean) => void; onAbbrechen: () => void }) {
  return (
    <Hinweis art="pruefen" titel="Und die Garage?" className="mt-a4">
      <p>{satz}</p>
      <div className="mt-a3 flex flex-wrap gap-a3">
        <Knopf art="sekundaer" groesse="klein" onClick={() => onAntwort(true)}>Ja, endet mit</Knopf>
        <Knopf art="still" groesse="klein" onClick={() => onAntwort(false)}>Nein, läuft weiter</Knopf>
        <Textknopf className="text-klein" onClick={onAbbrechen}>Abbrechen</Textknopf>
      </div>
    </Hinweis>
  );
}

/* Die Verbindung zwischen Garage und Wohnung desselben Mieters, aus
   `verbunden_mit` am Mietverhaeltnis der Garage (ADR 0346, #981). An der
   Garage steht die Einheit der Wohnung, an der Wohnung die Garage. Null ohne
   Verbindung. PLATZHALTER fuer die Bezeichnungen. */
export function garagenverbindung(o: Objekt, e: Objekt["einheiten"][number], mvId: string): { bezeichnung: string; wert: string } | null {
  const mv = e.mietverhaeltnisse.find((x) => x.id === mvId);
  if (!mv) return null;
  if (mv.verbunden_mit) {
    const wohnung = o.einheiten.find((x) => x.mietverhaeltnisse.some((y) => y.id === mv.verbunden_mit));
    return wohnung ? { bezeichnung: "Gehört zu", wert: wohnung.bezeichnung || "einer Einheit" } : null;
  }
  const garagen = o.einheiten.filter((x) => x.mietverhaeltnisse.some((y) => y.verbunden_mit === mvId));
  return garagen.length > 0 ? { bezeichnung: "Garage", wert: garagen.map((g) => g.bezeichnung || "Garage").join(", ") } : null;
}

/* Der Hinweis an einem Mietverhaeltnis ohne Personenzahl. Er haelt nichts
   auf und keine Karte offen (ADR 0328, Punkt 4). */
export const PERSONENZAHL_FEHLT =
  "Die Personenzahl fehlt. Sie wird gebraucht, sobald nach Köpfen verteilt "
  + "wird — spätestens bei der ersten Abrechnung.";

export function personenzahlFehlt(m: MvForm): boolean {
  return !m.personenzahlen.some((s) => belegt("personenzahlen", s));
}

/* Aus einem uebernommenen Vertrag: das Mietverhaeltnis haengt an einem
   Dokument (`beleg_id`). Der Server setzt die Kennung nur beim Uebernehmen
   eines gelesenen Vertrags; von Hand angelegte tragen keine (`neuesMv`:
   "Von Hand angelegt heisst: kein Blatt"). → ADR 0328, Punkt 3 */
export function ausVertrag(m: MvForm): boolean {
  return m.beleg_id !== null;
}

/* Ob eine Karte im Schritt Mieter zugeklappt steht, mit Haken. → ADR 0328

   Zugeklappt steht jedes Mietverhaeltnis aus einem Vertrag, dem keine
   Pflichtangabe fehlt. Hinweise halten es nicht offen, auch nicht die
   fehlende Personenzahl (sie steht als Verweis im zugeklappten Eintrag) und
   nicht die fehlende Vorauszahlung (seit ADR 0320 keine Pflicht). Bis zum
   2026-10-09 stand fast jede Karte offen, und der Vermieter pruefte noch
   einmal, was er auf dem Pruefbildschirm schon erledigt hatte (#943).

   Offen bleiben: von Hand angelegte; solche mit einer nicht bestaetigten
   Pflichtangabe (`unsicher`, aus `unsichereAngaben` in leseguete.ts) - sie
   sind der Grund, aus dem der Schritt erscheint, und die Karte nennt ihn
   (ADR 0328, Punkt 6); was der Vermieter aufgeklappt oder in dieser Sitzung
   angefasst hat (Issue #917, Befund B13); und alles, wenn er aus der
   Lueckenliste des Abschlusses kommt - sonst laege das gesuchte Feld in einer
   zugeklappten Karte. */
export function stehtZu(
  m: MvForm,
  z: { aufgeklappt: ReadonlySet<string>; angefasst: ReadonlySet<string>; gesucht: boolean; unsicher?: readonly string[] },
): boolean {
  return ausVertrag(m)
    && offeneFelder(m).length === 0
    && (z.unsicher ?? []).length === 0
    && !z.aufgeklappt.has(m.schluessel)
    && !z.angefasst.has(m.schluessel)
    && !z.gesucht;
}

/* Der Verweis "Vorauszahlung eintragen" im zugeklappten Eintrag: die Karte
   auf und der Name des Feldes. Die Vorauszahlung
   steht vor "Weitere Angaben", das bleibt also, wie es ist. Fehlt die Stufe
   ganz, kommt eine leere dazu. → ADR 0328, Punkt 3 */
export function vorauszahlungOeffnen(
  m: MvForm,
  aufgeklappt: ReadonlySet<string>,
): { aufgeklappt: Set<string>; neueStufe: StufeForm | null; feld: string } {
  return {
    aufgeklappt: new Set(aufgeklappt).add(m.schluessel),
    neueStufe: m.vorauszahlungen.length === 0 ? neueStufe() : null,
    feld: `vorauszahlung-${m.schluessel}`,
  };
}

/* Der Satz, wenn die Lesedaten eines Vertrags nicht zu laden waren: die Karte
   steht offen (unbekannte Herkunft ist kein Freibrief, ADR 0202), aber der
   Grund ist der Abruf, nicht die Angaben. */
export const LESEDATEN_FEHLEN = "Die Lesedaten ließen sich nicht laden. Vergleichen Sie die Angaben mit dem Vertrag.";

/* Der Satz an einer Karte, die offen steht, weil Angaben nicht bestaetigt
   sind (ADR 0328, Punkte 6 und 7). Ohne „Bitte“ seit dem 2026-11-02 (ADR 0334,
   #1456). */
export function unsicherSatz(angaben: readonly string[]): string {
  return `Noch nicht bestätigt: ${angaben.join(", ")}. Vergleichen Sie ${angaben.length === 1 ? "die Angabe" : "die Angaben"} mit dem Vertrag.`;
}

/* --- Mitvermietetes, ADR 0181 ------------------------------------------------

   Eine Zeile je Sache, die neben der Kaltmiete vereinbart ist: ihre Art aus
   dem Katalog, freiwillig die Lage im Wortlaut vom Blatt, und ein Betrag je
   Mietstufe - er aendert sich mit der Miete. Bis zum 2026-09-24 stand hier
   ein einzelnes Feld "Sonstige Miete" je Stufe mit einem Freitext darunter,
   und eine Garage und ein Keller liessen sich nicht auseinanderhalten.
   Issue #287

   Keine Herkunftsmarke: der Fragebogen liest weiterhin hoechstens eine Sache
   (Issue #96), und eine Marke an einer Liste, deren Zeilen nicht alle
   gelesen sind, sagte mehr, als sie weiss. */
const MIETSACHEN_INFO =
  "Was der Mieter neben der Kaltmiete zahlt, jeweils mit eigenem Betrag: eine "
  + "Garage, einen Stellplatz, einen zusätzlich angemieteten Keller, eine "
  + "Einbauküche oder einen Möblierungszuschlag. Rechnen Sie den Betrag nicht in "
  + "die Kaltmiete ein: an ihr hängen die Kappungsgrenze bei einer Mieterhöhung "
  + "und die Obergrenze der Kaution. " + VERMERK_INFO;

function Mietsachenliste({
  mv,
  offen,
  onAendern,
}: {
  mv: MvForm;
  /* Die offenen Felder, sobald der Nutzer weiter wollte; sonst leer. */
  offen: string[];
  onAendern: (mietsachen: SacheForm[]) => void;
}) {
  const aendern = (schluessel: string, teil: Partial<SacheForm>) =>
    onAendern(mv.mietsachen.map((sa) => (sa.schluessel === schluessel ? { ...sa, ...teil } : sa)));
  const auswahl = mietsachenAuswahl();
  return (
    <>
      {/* "je Monat" steht in der Ueberschrift und nicht an jedem Feld, wie bei
          Miete und Vorauszahlung darueber (#403). */}
      <Infozeile className="mt-a5" titel="Mitvermietet, je Monat" info={MIETSACHEN_INFO} />
      {/* Je Sache eine Zeile: Art, Bezeichnung, Nummer, je Stufe ein Betrag
          und ein Kreuz (Nico, 2026-10-24: platzsparend). Die Beschriftungen
          stehen am Desktop einmal oben, an jedem Feld nur fuer Vorleser; am
          Handy an jedem Feld. Bis dahin zwei Reihen mit grossen Feldern und
          „Entfernen“ darunter. */}
      {mv.mietsachen.length > 0 ? (() => {
        const spalten = `9rem minmax(0,1fr) 4.5rem repeat(${Math.max(mv.kaltmieten.length, 1)}, 7.5rem) 2rem`;
        const ohneKopf = "desktop:[&_[data-feldkopf]]:sr-only";
        return (
          <div className="mt-a3">
            <div className="hidden desktop:grid gap-a2 text-klein font-medium text-text" style={{ gridTemplateColumns: spalten }} aria-hidden="true">
              <span>Art</span><span>Bezeichnung</span><span>Nr.</span>
              {mv.kaltmieten.map((s) => {
                const ab = s.gueltig_ab || mv.beginn;
                return <span key={s.schluessel}>{mv.kaltmieten.length > 1 && ab ? `ab ${datum(ab)}` : "Betrag"}</span>;
              })}
              <span />
            </div>
            {mv.mietsachen.map((sa) => {
              const leer = ohneBetrag(mv.kaltmieten.map((k) => sa.betraege[k.schluessel] ?? ""));
              return (
                <div key={sa.schluessel} className="mt-a2 border-b border-beige-32 pb-a2 desktop:border-b-0 desktop:pb-0">
                  <div className="grid grid-cols-2 gap-a2 desktop:[grid-template-columns:var(--spalten)] desktop:items-start" style={{ ["--spalten" as string]: spalten }}>
                    <Liste
                      className={ohneKopf}
                      beschriftung="Art"
                      name={`mietsache-art-${sa.schluessel}`}
                      moeglichkeiten={auswahl}
                      value={sa.art_code}
                      fehler={offen.includes(`mietsache-art-${sa.schluessel}`)
                        ? "Ohne Art lässt sich diese Zeile nicht speichern."
                        : undefined}
                      onChange={(ev) => aendern(sa.schluessel, { art_code: ev.target.value })}
                    />
                    <Feld
                      className={ohneKopf}
                      beschriftung="Bezeichnung"
                      maxLength={120}
                      autoComplete="off"
                      placeholder="z. B. Hof"
                      value={sa.bezeichnung}
                      onChange={(ev) => aendern(sa.schluessel, { bezeichnung: ev.target.value })}
                    />
                    <Feld
                      className={ohneKopf}
                      beschriftung="Nr."
                      maxLength={20}
                      autoComplete="off"
                      value={sa.nummer}
                      onChange={(ev) => aendern(sa.schluessel, { nummer: ev.target.value })}
                    />
                    {/* Ohne jeden Betrag ueber 0 wird die Zeile beim Speichern
                        ein Vermerk (ADR 0339, #909). */}
                    {mv.kaltmieten.map((s, i) => {
                      const ab = s.gueltig_ab || mv.beginn;
                      const name = `mietsache-${sa.schluessel}-${s.schluessel}`;
                      return (
                        <Feld
                          key={s.schluessel}
                          className={ohneKopf}
                          beschriftung={mv.kaltmieten.length > 1 && ab ? `Betrag ab ${datum(ab)}` : "Betrag"}
                          inputMode="decimal"
                          einheit="EUR"
                          /* Leer in einer spaeteren Stufe heisst: wie davor
                             (`betraegeJeStufe`). In der ersten kein „0,00“
                             (ADR 0339, ADR 0162). */
                          placeholder={i === 0 ? undefined : "wie davor"}
                          name={name}
                          value={sa.betraege[s.schluessel] ?? ""}
                          fehler={offen.includes(name)
                            ? "Ohne Kaltmiete in dieser Stufe lässt sich dieser Betrag nicht speichern."
                            : undefined}
                          onChange={(ev) => aendern(sa.schluessel, { betraege: { ...sa.betraege, [s.schluessel]: ev.target.value } })}
                        />
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => onAendern(mv.mietsachen.filter((x) => x.schluessel !== sa.schluessel))}
                      className="grid size-[var(--groesse-klick)] place-items-center self-end text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:text-red"
                      aria-label={`${sa.art_code ? mietsachenName(sa.art_code) : "Diese Zeile"} entfernen`}
                    >
                      <IconKreuz groesse={16} />
                    </button>
                  </div>
                  {leer ? <p className="mt-a1 text-klein text-text/60">{OHNE_BETRAG_SATZ}</p> : null}
                </div>
              );
            })}
          </div>
        );
      })() : null}
      <button
        type="button"
        onClick={() => onAendern([...mv.mietsachen, { schluessel: kennung(), art_code: "", bezeichnung: "", nummer: "", betraege: {} }])}
        className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
      >
        <IconPlus groesse={16} />
        Garage, Stellplatz oder Keller
      </button>
    </>
  );
}

/* Die zurueckgestellten Angaben eines Mietverhaeltnisses. → ADR 0200
 *
 * Kaution, Miete und Personenzahl braucht die erste Abrechnung nicht: die
 * Kaltmiete geht in keine Betriebskostenabrechnung ein (siehe
 * lib/abrechnung/abrechnung.ts), die Kaution in gar keine, und die
 * Personenzahl beim Einzug sagt nichts ueber den Abrechnungszeitraum
 * (ADR 0183). Sie bleiben trotzdem hier - die Miete traegt den Bereich
 * Finanzen und die Mietanpassung, die Kaution die Gegenprobe zu § 551 BGB.
 *
 * Kein `<details>`: der Auftritt der Einrichtung und die Fokusringe des
 * Designsystems haengen an eigenen Klassen, und ein Baustein, der sich als
 * Einziger anders verhaelt, faellt auf. Aufgeklappt wird nicht wieder
 * zugeklappt: wer hier etwas eintraegt, soll nicht zusehen, wie es
 * verschwindet.
 */
function Weitereangaben({
  offen,
  aufklappen,
  children,
}: {
  offen: boolean;
  aufklappen: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  if (offen) return <div id={id}>{children}</div>;
  return (
    <button
      type="button"
      onClick={aufklappen}
      aria-expanded={false}
      aria-controls={id}
      className="mt-a5 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4"
    >
      <IconPlus groesse={16} />
      Weitere Angaben aus dem Vertrag
    </button>
  );
}

/* --- Ein Mietverhältnis als Übersicht (ADR 0220) ---------------------------

   Zeilen und Stift aus components/uebersicht.tsx. Nichts ist bearbeitbar;
   der Stift oben rechts macht den ganzen Block zum Formular.

   Was fehlt, steht leise an seiner Zeile: „fehlt" in Taupe, dort, wo es
   fehlt, statt eines Kastens über dem Block. Rechnet nichts: die Werte stehen
   so da, wie das Formular sie führt. */

/* Die Stufe, die heute gilt: die späteste, die nicht nach heute beginnt,
   sonst die früheste. */
function heutigeStufe(stufen: StufeForm[], beginn: string, art: Stufenreihe): StufeForm | null {
  const heute = heuteOrtszeit();
  const belegte = stufen
    .filter((s) => belegt(art, s))
    .map((s) => ({ s, ab: s.gueltig_ab || beginn }))
    .sort((x, y) => x.ab.localeCompare(y.ab));
  const bisHeute = belegte.filter((x) => x.ab <= heute);
  return (bisHeute[bisHeute.length - 1] ?? belegte[0])?.s ?? null;
}

/* Die Zeile „Personen“ ohne Zahl: bei einer Garage ein Strich, sonst „fehlt“.
   Eine Garage hat keine Personenzahl, die man vermissen koennte (Nachpruefung
   2026-10-19, von Nico freigegeben). Erkannt an `nutzungsart` der Einheit, wie
   an den anderen Stellen. Hat sie doch eine Zahl, steht die da. */
export function personenOhneZahl(garage: boolean): { wert: string; fehlt: string | null } {
  return garage ? { wert: "—", fehlt: null } : { wert: "", fehlt: "fehlt" };
}

function MvUebersicht({
  m,
  nummer,
  aktuellMarke,
  wohnen,
  garage = false,
  verbindung = null,
  bearbeiten,
}: {
  m: MvForm;
  nummer: number;
  aktuellMarke: boolean;
  wohnen: boolean;
  garage?: boolean;
  /* Garage und Wohnung desselben Mieters (ADR 0346, #981): an der Garage
     die Wohnung, an der Wohnung die Garage. */
  verbindung?: { bezeichnung: string; wert: string } | null;
  bearbeiten: () => void;
}) {
  const name = [m.vorname.trim(), m.nachname.trim()].filter(Boolean).join(" ") || `Mietverhältnis ${nummer}`;
  const weitere = m.weitere.filter(personBelegt).map((p) => [p.vorname.trim(), p.nachname.trim()].filter(Boolean).join(" "));
  const km = heutigeStufe(m.kaltmieten, m.beginn, "kaltmieten");
  const vz = heutigeStufe(m.vorauszahlungen, m.beginn, "vorauszahlungen");
  const pz = heutigeStufe(m.personenzahlen, m.beginn, "personenzahlen");
  const stufen = (art: Stufenreihe) => {
    const n = m[art].filter((s) => belegt(art, s)).length;
    return n > 1 ? ` (${n} Stufen)` : "";
  };
  /* Dieselbe Grenze wie im Formular (`plausibilitaet`): bei Wohnraum
     höchstens drei Kaltmieten. */
  /* Aus dem Formular nach der Regel des Kerns: dieselbe Regel, nach der der
     Server `kaution_hinweis` stellt, und sie folgt jeder Aenderung
     (Pruefung zu #1178). */
  const kautionText = wohnen ? kautionSatz(m) : null;
  const vorauszahlung = vz
    ? (vz.b ?? "").trim() !== "" && centAus(vz.b) !== 0
      ? `${vz.a} EUR Betriebskosten, ${vz.b} EUR Heizkosten`
      : `${vz.a} EUR`
    : null;

  const ohneZahl = pz === null ? personenOhneZahl(garage) : null;
  return (
    <div className="mb-a4 border border-beige-32 rounded-[var(--radius-behaelter)] p-a4">
      <div className="flex items-center justify-between gap-a3">
        <span className="flex flex-wrap items-baseline gap-a2 min-w-0">
          <span className="font-medium">{name}</span>
          {aktuellMarke ? <Statusmarke art="erfolg">aktuell</Statusmarke> : null}
        </span>
        <Stiftknopf was={name} onClick={bearbeiten} />
      </div>
      <dl className="mt-a2">
        {weitere.length > 0 ? <Uebersichtszeile bezeichnung="Weitere Personen im Vertrag" wert={weitere.join(", ")} /> : null}
        <Uebersichtszeile bezeichnung="Mietzeit" wert={`${datum(m.beginn)} – ${m.ende ? `${datum(m.ende)}${endeIstVorlaeufig(m) ? ` (${VORLAEUFIG})` : ""}` : "laufend"}`} />
        {verbindung ? <Uebersichtszeile bezeichnung={verbindung.bezeichnung} wert={verbindung.wert} /> : null}
        <Uebersichtszeile bezeichnung="Kaltmiete je Monat" wert={km ? `${km.a} EUR${stufen("kaltmieten")}` : "—"} />
        {m.mietsachen.length > 0 ? (
          <Uebersichtszeile
            bezeichnung="Mitvermietet"
            wert={m.mietsachen.map((sa) => sa.bezeichnung.trim() || mietsachenName(sa.art_code)).join(", ")}
          />
        ) : null}
        <Uebersichtszeile
          bezeichnung="Kaution"
          wert={m.kaution.trim() ? `${m.kaution} EUR` : "—"}
          fehlt={kautionText}
        />
        <Uebersichtszeile
          bezeichnung="Vorauszahlung je Monat"
          wert={`${vorauszahlung ?? ""}${stufen("vorauszahlungen")}`}
          fehlt={vorauszahlung === null ? "fehlt" : null}
        />
        <Uebersichtszeile
          bezeichnung="Personen"
          /* Woher die heutige Zahl stammt, wenn aus einer alten Abrechnung
             (ADR 0323, Issue #485); der Weg zum Dokument steht beim Bearbeiten. */
          wert={ohneZahl ? ohneZahl.wert : `${pz?.a ?? ""}${pz?.ausAbrechnung && pz.ausAbrechnung.a === pz.a ? `, aus Ihrer Abrechnung${pz.ausAbrechnung.jahr ? ` ${pz.ausAbrechnung.jahr}` : ""}` : ""}${stufen("personenzahlen")}`}
          fehlt={ohneZahl ? ohneZahl.fehlt : null}
        />
      </dl>
      <Vorauszahlungshinweis v={m.vorauszahlungVergleich ?? null} />
    </div>
  );
}

export function MietverhaeltnisseErfassung({
  objektId,
  zurueckHref,
  weiterHref,
  weiterText,
  umfang = "voll",
  nurEinheit,
  sofortBearbeiten,
  onBlockGespeichert,
}: {
  objektId?: string;
  zurueckHref: string;
  weiterHref: string;
  weiterText: string;
  /* Wie viel die Maske zeigt. → ADR 0200
     "voll" ist der Ort zum Pflegen: alles offen, nichts Pflicht ausser dem,
     was der Server ohnehin verlangt. So steht sie in der Anwendung (ADR 0132).
     "einrichtung" zeigt, was die erste Abrechnung braucht - Mieter, Laufzeit,
     Vorauszahlung -, verlangt die Vorauszahlung und stellt Kaution, Miete und
     Personenzahl hinter einen Aufklapper. */
  umfang?: "voll" | "einrichtung";
  /* Zeigt nur diese Einheit - wer auf der Objektseite eine Wohnung antippt,
     sieht ihre Mietverhaeltnisse. Gespeichert wird wie immer alles: die
     uebrigen Einheiten stehen unveraendert im Zustand. */
  nurEinheit?: string;
  /* Die Kennung eines Mietverhaeltnisses, das gleich als Formular offen
     steht - wer von "Mieter bearbeiten" oder vom Korrekturhinweis in "Miete
     anpassen" kommt, will aendern und nicht erst den Stift suchen
     (Projektinhaber, 2026-09-30). Der Schluessel des Formulars ist die
     Kennung (ausBestand). */
  sofortBearbeiten?: string;
  /* Nach jedem am Server gespeicherten Block, nicht nach dem Entfernen. Die
     Seite fuehrt damit in den Ablauf zurueck, wenn man aus ihm kam
     (ADR 0473). */
  onBlockGespeichert?: () => void;
}) {
  const router = useRouter();
  const sitzungSchweigt = useSitzungSchweigt();
  /* Welche Mietverhaeltnisse ihre zurueckgestellten Angaben offen zeigen.
     Wie beim Zuklappen der ganzen Karte ein Satz von Schluesseln: aufgeklappt
     bleibt, was der Vermieter aufgeklappt hat. → ADR 0200 */
  const [weitereOffen, setWeitereOffen] = useState<Set<string>>(new Set());
  /* Die Vorauszahlung ist im Schritt Mieter keine Pflicht mehr, sie wird nur
     markiert (ADR 0320, Entscheidung 2; Issue #917). Fehlt sie, steht die
     Marke am Feld; "Weiter" laesst weitergehen. Offen haelt sie eine Karte
     seit ADR 0328 nicht mehr (`stehtZu`).
     `0,00` heisst "nichts vorausgezahlt", leer heisst "unbekannt". Bis zum
     2026-10-09 hielt sie den Schritt an, und im Lauf vom 2026-10-08 tippte
     der Tester 1,00 EUR ein, um weiterzukommen - ein Vertrag von 1982 ohne
     jede Vorauszahlung. */
  const vorauszahlungFehlt = (m: MvForm) => umfang === "einrichtung" && !m.vorauszahlungen.some((s) => s.a.trim() !== "");
  /* Karten, an denen der Vermieter in dieser Sitzung etwas geaendert hat.
     Sie klappen nicht von selbst zu: bis dahin wurde eine Karte "fertig",
     sobald das letzte offene Feld eine Ziffer hatte, und klappte mitten im
     Tippen zu (Issue #917, Befund B13). */
  const [angefasst, setAngefasst] = useState<Set<string>>(new Set());
  const merke = (mvSchluessel: string) => setAngefasst((b) => (b.has(mvSchluessel) ? b : new Set(b).add(mvSchluessel)));
  const [objekte, setObjekte] = useState<Objekt[] | null>(null);
  /* Je Blatt der Feldabgleich (ADR 0173): was gelesen wurde, was der Vermieter
     daraus gemacht hat, wie sicher es war. Daraus kommt die Marke an jedem
     Feld. Leer, solange nichts geladen ist - dann traegt kein Feld eine Marke,
     und das ist richtig: lieber keine Auskunft als eine falsche. → ADR 0202 */
  const [abgleiche, setAbgleiche] = useState<Map<string, Feldabgleich>>(new Map());
  /* Ob die Abgleiche da sind. In der Einrichtung stehen die Karten erst dann:
     ob eine zugeklappt steht, haengt seit ADR 0328 (Punkt 6) auch daran, wie
     sicher gelesen ist. Kaemen sie vorher, klappten Karten unter dem
     Mauszeiger auf, sobald die Abgleiche eintreffen. */
  const [abgleicheDa, setAbgleicheDa] = useState(false);
  /* Kommt der Nutzer aus der Lueckenliste des Abschlusses, springt der Fokus
     in das Feld, das dort genannt war. → ADR 0169 */
  const gesuchtesFeld = useFeldFokus(objekte !== null);
  /* Wie im Schritt "Objekt": zurueck, wo er hergekommen ist. */
  const rueckweg = useRueckweg();
  const [formulare, setFormulare] = useState<Record<string, MvForm[]>>({});
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<ApiFehler | string | null>(null);
  /* Die offene Frage des Servers zur Garage (ADR 0346, Punkt 6). */
  const [garagenfrage, setGaragenfrage] = useState<{ einheitId: string; schluessel: string; satz: string } | null>(null);
  /* Erst nach einem Druck auf Weiter wird rot markiert - Muster wie in
     Schritt 1 und im Schritt Objekt. */
  const [versucht, setVersucht] = useState(false);
  /* Welche fertigen Mietverhaeltnisse der Nutzer wieder aufgeklappt hat.
     Nur diese Richtung wird gemerkt: was noch etwas braucht, ist immer
     offen und laesst sich nicht zuklappen. */
  const [aufgeklappt, setAufgeklappt] = useState<Set<string>>(new Set());
  const springziel = useRef<string | null>(null);

  /* --- Die Übersicht der Anwendung (ADR 0220) ------------------------------
     In der Anwendung steht jedes bestehende Mietverhältnis als Übersicht, und
     ein Stift macht es zum Formular. Gespeichert wird je Mietverhältnis, nicht
     alles auf einmal über einen Knopf unten. In der Einrichtung bleibt alles,
     wie es war. */
  const uebersicht = umfang === "voll";
  /* Welche bestehenden Mietverhältnisse gerade als Formular offen sind. */
  const [bearbeitet, setBearbeitet] = useState<Set<string>>(() => new Set(sofortBearbeiten ? [sofortBearbeiten] : []));
  /* Welche nach „Entfernen" auf die Bestätigung warten. */
  const [zuEntfernen, setZuEntfernen] = useState<Set<string>>(new Set());
  /* In der Einrichtung: gespeicherte Mietverhältnisse, deren Entfernen der
     Vermieter bestätigt hat. Nur sie dürfen in der Liste für „Weiter“ fehlen
     (Issue #933, `fehlenOhneEntfernen`). */
  const [bestaetigtEntfernt, setBestaetigtEntfernt] = useState<ReadonlySet<string>>(new Set());
  /* Welches gerade gespeichert wird. */
  /* Einheiten, für die gerade im Hintergrund gespeichert wird. */
  const [unterwegs, setUnterwegs] = useState<Set<string>>(new Set());
  const kette = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const feld = springziel.current;
    if (!feld) return;
    springziel.current = null;
    const ziel = document.querySelector<HTMLElement>(`[name="${feld}"]`);
    if (!ziel) return;
    ziel.scrollIntoView({ block: "center", behavior: "smooth" });
    ziel.focus({ preventScroll: true });
  });

  /* Zaehlt die Ladeversuche: "Wiederholen" nach einem Ladefehler
     startet den Effekt neu. Vorher blieb "Weiter" grau (`objekte === null`),
     und nur Neuladen der Seite half (2026-10-04). */
  const [ladeversuch, setLadeversuch] = useState(0);

  useEffect(() => {
    let aktiv = true;
    api()
      .objekteLaden()
      .then((alle) => {
        if (!aktiv) return;
        const os = objektId ? alle.filter((o) => o.id === objektId) : alle;
        setObjekte(os);
        setFormulare(Object.assign({}, ...os.map(ausBestand)));
        /* Nebenher und ohne die Maske aufzuhalten: die Felder stehen sofort,
           die Marken kommen nach. Ein misslungener Abruf faellt heraus statt
           als leerer Abgleich hinein - sonst sagte jedes Feld "nachsehen",
           weil nichts dasteht. */
        /* In der Anwendung ohne: dort gibt es keine Lesemarken (ADR 0220). */
        if (umfang !== "voll") {
          void abgleicheLaden(os)
            .catch(() => new Map<string, Feldabgleich>())
            .then((k) => {
              if (!aktiv) return;
              setAbgleiche(k);
              setAbgleicheDa(true);
            });
        }
      })
      .catch((e: unknown) => {
        if (aktiv) setFehler(e instanceof ApiFehler ? e : "Die Objekte konnten nicht geladen werden.");
      });
    return () => {
      aktiv = false;
    };
  }, [objektId, umfang, ladeversuch]);

  /* Die Marke zu einem Feld, oder nichts.
   *
   * Nichts bei drei Gelegenheiten, und jede hat ihren Grund:
   * - der Wert ist leer. Eine Angabe, die es nicht gibt, hat keine Herkunft,
   *   und "nachsehen" an jedem freiwilligen Feld, das der Vertrag nicht
   *   hergibt, waere eine Mahnung ohne Anlass.
   * - der Vermieter hat selbst eingetragen. Dann weiss er, woher es kommt.
   * - der Abgleich ist noch nicht geladen. Lieber keine Auskunft als eine
   *   falsche - `herkunftFuer` liest einen fehlenden Abgleich als "unbekannt",
   *   und das ist fuer die Weiche richtig und fuer die Anzeige zu frueh.
   * → ADR 0202
   */
  function marke(m: MvForm, feld: string, wert: string) {
    /* Nur in der Einrichtung. Danach ist bestätigt - am Abschluss oder auf dem
       Prüfbildschirm -, und „Prüfen" wäre eine Aufforderung zu etwas, das
       schon geschehen ist. → ADR 0220 */
    if (uebersicht) return undefined;
    if (wert.trim() === "" || m.beleg_id === null) return undefined;
    const abgleich = abgleiche.get(m.beleg_id);
    if (abgleich === undefined) return undefined;
    return herkunftsmarke(herkunftFuer(m, abgleich, feld));
  }

  function aendere(einheitId: string, mvSchluessel: string, teil: Partial<MvForm>) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) => (m.schluessel === mvSchluessel ? { ...m, ...teil } : m)),
    }));
  }
  function aendereStufe(einheitId: string, mvSchluessel: string, art: Stufenreihe, stufe: string, teil: Partial<StufeForm>) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) =>
        m.schluessel !== mvSchluessel ? m : { ...m, [art]: m[art].map((s) => (s.schluessel === stufe ? { ...s, ...teil } : s)) },
      ),
    }));
  }
  function stufeHinzu(einheitId: string, mvSchluessel: string, art: Stufenreihe) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) => (m.schluessel !== mvSchluessel ? m : { ...m, [art]: [...m[art], neueStufe()] })),
    }));
  }
  function stufeWeg(einheitId: string, mvSchluessel: string, art: Stufenreihe, stufe: string) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) => (m.schluessel !== mvSchluessel ? m : { ...m, [art]: m[art].filter((s) => s.schluessel !== stufe) })),
    }));
  }

  /* --- Weitere Personen im Vertrag (Issue #95) ---------------------------- */
  function personHinzu(einheitId: string, mvSchluessel: string) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) => (m.schluessel !== mvSchluessel ? m : {
        ...m,
        /* Vorbelegt als Mitmieter, weil das der haeufigere Fall ist. Wer den
           Vertrag mit unterschrieben hat, stellt es auf Hauptmieter. */
        weitere: [...m.weitere, { schluessel: kennung(), vorname: "", nachname: "", rolle: "mitmieter" as Mieterrolle }],
      })),
    }));
  }
  function personAendern(einheitId: string, mvSchluessel: string, person: string, teil: Partial<PersonForm>) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) => (m.schluessel !== mvSchluessel ? m : {
        ...m,
        weitere: m.weitere.map((p) => (p.schluessel === person ? { ...p, ...teil } : p)),
      })),
    }));
  }
  function personWeg(einheitId: string, mvSchluessel: string, person: string) {
    merke(mvSchluessel);
    setFormulare((f) => ({
      ...f,
      [einheitId]: (f[einheitId] ?? []).map((m) => (m.schluessel !== mvSchluessel ? m : {
        ...m,
        weitere: m.weitere.filter((p) => p.schluessel !== person),
      })),
    }));
  }

  function stichtagFehler(m: MvForm, art: Stufenreihe, s: StufeForm): string | undefined {
    if (!versucht || !doppelteStichtage(m, art).has(s.schluessel)) return undefined;
    return "Zu diesem Stichtag steht schon eine Stufe.";
  }

  /* Eine Einheit ohne Mieter, die als vermietet gefuehrt wird: der Vermieter
     sagt hier, dass sie leer steht oder selbst genutzt wird. Seit dem
     2026-10-04. Vorher ging das nur auf der Objektseite, und der Abschluss
     verlangte fuer die Einheit einen Mieter, bis er es dort fand. */
  const [leerstandFehler, setLeerstandFehler] = useState<string | null>(null);
  async function alsLeerstand(objektId: string, einheitId: string) {
    setLeerstandFehler(null);
    try {
      const o = (await api().objekteLaden()).find((x) => x.id === objektId);
      if (!o) throw new Error("Das Objekt wurde nicht gefunden. Bitte laden Sie die Seite neu.");
      const { objekt, einheiten } = ausObjekt(o);
      const gesichert = await api().objektSpeichern(o.id, alsObjektaenderung(objekt, einheiten.map((e) => (e.id === einheitId ? { ...e, wird_vermietet: false } : e))));
      setObjekte((os) => (os ? os.map((x) => (x.id === gesichert.id ? gesichert : x)) : os));
      setFormulare((f) => ({ ...f, [einheitId]: [] }));
    } catch (f: unknown) {
      setLeerstandFehler(f instanceof ApiFehler || f instanceof Error ? f.message : "Die Angabe konnte nicht gespeichert werden.");
    }
  }

  async function weiter() {
    setVersucht(true);
    setFehler(null);

    /* Der Knopf ist nicht gesperrt: sonst gaebe es diesen Moment nie, und der
       Nutzer saehe nie, was fehlt. */
    const erstesOffen = Object.values(formulare)
      .flat()
      .flatMap(offeneFelder)[0];
    if (erstesOffen) {
      springziel.current = erstesOffen;
      /* Ein leeres Objekt setzen, damit React neu rendert und der Effekt
         oben laeuft - sonst bliebe der Sprung aus, wenn schon rot markiert
         war. */
      setFormulare((f) => ({ ...f }));
      return;
    }

    /* Nie ein gespeichertes Mietverhältnis still löschen (Issue #933). */
    if (fehlenOhneEntfernen(objekte ?? [], formulare, bestaetigtEntfernt).length > 0) {
      setFehler(FEHLT_OHNE_ENTFERNEN);
      return;
    }

    setLaeuft(true);
    let gerade: { einheitId: string; mvs: MvForm[] } | null = null;
    try {
      const einheiten = (objekte ?? []).flatMap((o) => o.einheiten);
      for (const [einheitId, mvs] of Object.entries(formulare)) {
        gerade = { einheitId, mvs };
        await api().mietverhaeltnisseSpeichern(einheitId, [
          ...mvs.map(alsEingabe),
          ...entfernungenFuer(einheiten.find((x) => x.id === einheitId), bestaetigtEntfernt),
        ]);
      }
      router.push(rueckweg ?? weiterHref);
    } catch (f) {
      /* Dieselbe Frage zur Garage, am Mietverhaeltnis, das das Feld nennt
         (`mietverhaeltnisse.N.garage_endet_mit`, ab 1 gezaehlt). */
      const n = f instanceof ApiFehler && f.code === "garage_frage" ? Number(/^mietverhaeltnisse\.(\d+)\./.exec(f.feld ?? "")?.[1]) : NaN;
      const betroffen = gerade && Number.isInteger(n) ? gerade.mvs[n - 1] : undefined;
      if (f instanceof ApiFehler && gerade && betroffen) {
        setGaragenfrage({ einheitId: gerade.einheitId, schluessel: betroffen.schluessel, satz: f.message });
      } else {
        setFehler(f instanceof ApiFehler ? f : "Unerwarteter Fehler.");
      }
      setLaeuft(false);
    }
  }

  /* Die Kennungen der Mietverhältnisse, die es im Bestand gibt. Was nicht
     darin steht, ist neu und steht als Formular da. */
  const bestehend = new Set((objekte ?? []).flatMap((o) => o.einheiten.flatMap((e) => e.mietverhaeltnisse.map((mv) => mv.id))));

  /* Ein Mietverhältnis speichern - oder, mit `entfernen`, ohne es.

     `mietverhaeltnisseSpeichern` speichert alle Mietverhältnisse einer
     Einheit und entfernt nur, was ausdrücklich genannt ist (ADR 0331).
     Geschickt wird deshalb der frisch geholte Bestand der Einheit, darin nur
     dieses eine ersetzt, hinzugefügt oder zum Entfernen genannt - nicht, was in den
     anderen offenen Formularen derselben Einheit gerade getippt steht. Nach dem
     Speichern legt der Server die Mietverhältnisse der Einheit neu an; ist dort
     noch ein zweites offen, steht es danach wieder als Übersicht. */
  /* **Gespeichert wird im Hintergrund** (2026-09-30, Wunsch des
     Projektinhabers). Der Block klappt sofort zu und zeigt die Eingabe als
     Übersicht; der Aufruf läuft danach in einer Kette. Solange für eine
     Einheit etwas unterwegs ist, öffnet sich dort kein weiterer Block: der
     Server legt beim Speichern alle Mietverhältnisse der Einheit neu an, mit
     neuen Kennungen, und ein Formular von vorher träfe danach nichts mehr.
     Scheitert der Aufruf, steht der Block mit der Eingabe und dem Grund
     wieder offen da. */
  function blockSpeichern(einheitId: string, schluessel: string, entfernen = false, dazu: Partial<MvForm> = {}) {
    const gefunden = (formulare[einheitId] ?? []).find((x) => x.schluessel === schluessel);
    if (!gefunden) return;
    /* `dazu`: etwa die Antwort auf `garage_frage` (ADR 0346), ohne auf den
       naechsten Zustand zu warten. */
    const m: MvForm = { ...gefunden, ...dazu };
    if (!entfernen) {
      setVersucht(true);
      const offen = offeneFelder(m);
      if (offen.length > 0) {
        springziel.current = offen[0];
        setFormulare((f) => ({ ...f }));
        return;
      }
    }
    setFehler(null);
    /* Sofort: zuklappen, beim Entfernen weg. */
    if (entfernen) setFormulare((f) => ({ ...f, [einheitId]: (f[einheitId] ?? []).filter((x) => x.schluessel !== schluessel) }));
    setBearbeitet((b) => { const n = new Set(b); n.delete(schluessel); return n; });
    setZuEntfernen((z) => { const n = new Set(z); n.delete(schluessel); return n; });
    setVersucht(false);
    setUnterwegs((u) => new Set(u).add(einheitId));

    kette.current = kette.current.then(async () => {
      try {
        const vorher = await api().objekteLaden();
        const o = vorher.find((x) => x.einheiten.some((e) => e.id === einheitId));
        const e = o?.einheiten.find((x) => x.id === einheitId);
        if (!o || !e) throw new Error("Die Einheit wurde nicht gefunden. Bitte laden Sie die Seite neu.");
        const ids = new Set(e.mietverhaeltnisse.map((mv) => mv.id));
        /* Nur die gespeicherten: `ausBestand` legt für eine vermietete Einheit
           ohne Mietverhältnis selbst ein leeres an, und das darf nicht mit. */
        const basis = (ausBestand(o)[einheitId] ?? []).filter((x) => ids.has(x.schluessel));
        const stelle = basis.findIndex((x) => x.schluessel === schluessel);
        const liste = basis.filter((x) => x.schluessel !== schluessel);
        if (!entfernen) liste.splice(stelle >= 0 ? stelle : liste.length, 0, m);
        /* Entfernt wird ausdruecklich (ADR 0331): Weglassen allein loescht
           am Server nichts mehr. */
        const weg: Mietverhaeltnisentfernung[] = entfernen && ids.has(schluessel) ? [{ id: schluessel, entfernen: true }] : [];
        await api().mietverhaeltnisseSpeichern(einheitId, [...liste.map(alsEingabe), ...weg]);

        const nachher = await api().objekteLaden();
        const os = objektId ? nachher.filter((x) => x.id === objektId) : nachher;
        const neuO = os.find((x) => x.einheiten.some((y) => y.id === einheitId));
        setObjekte(os);
        setFormulare((f) => ({ ...f, [einheitId]: neuO ? ausBestand(neuO)[einheitId] ?? [] : [] }));
        if (!entfernen) onBlockGespeichert?.();
      } catch (f) {
        /* Den Block mit der Eingabe wieder öffnen. */
        if (!entfernen) {
          setFormulare((alt) => {
            const liste = alt[einheitId] ?? [];
            return { ...alt, [einheitId]: liste.some((x) => x.schluessel === schluessel) ? liste.map((x) => (x.schluessel === schluessel ? m : x)) : [...liste, m] };
          });
          setBearbeitet((b) => new Set(b).add(schluessel));
        }
        /* Haengt eine Garage an diesem Mietverhaeltnis, fragt der Server, ob
           sie mitendet (ADR 0346, #981). Eine Frage, kein Fehler. */
        if (f instanceof ApiFehler && f.code === "garage_frage") {
          setGaragenfrage({ einheitId, schluessel, satz: f.message });
        } else {
          setFehler(f instanceof ApiFehler ? f : f instanceof Error ? f.message : "Unerwarteter Fehler.");
        }
      } finally {
        setUnterwegs((u) => { const n = new Set(u); n.delete(einheitId); return n; });
      }
    });
  }

  /* Abbrechen: zurück auf den Stand im Bestand, oder - bei einem neuen - weg. */
  function blockAbbrechen(einheitId: string, schluessel: string) {
    const o = (objekte ?? []).find((x) => x.einheiten.some((e) => e.id === einheitId));
    const alt = o ? (ausBestand(o)[einheitId] ?? []).find((x) => x.schluessel === schluessel) : undefined;
    setFormulare((f) => ({
      ...f,
      [einheitId]: alt
        ? (f[einheitId] ?? []).map((x) => (x.schluessel === schluessel ? alt : x))
        : (f[einheitId] ?? []).filter((x) => x.schluessel !== schluessel),
    }));
    setBearbeitet((b) => { const n = new Set(b); n.delete(schluessel); return n; });
    setZuEntfernen((z) => { const n = new Set(z); n.delete(schluessel); return n; });
    setVersucht(false);
  }



  /* „Vorauszahlung eintragen“: Karte auf, Fokus ins Feld. → ADR 0328 */
  function vorauszahlungEintragen(einheitId: string, m: MvForm) {
    const r = vorauszahlungOeffnen(m, aufgeklappt);
    if (r.neueStufe) {
      const stufe = r.neueStufe;
      setFormulare((f) => ({
        ...f,
        [einheitId]: (f[einheitId] ?? []).map((x) => (x.schluessel === m.schluessel ? { ...x, vorauszahlungen: [stufe] } : x)),
      }));
    }
    setAufgeklappt(r.aufgeklappt);
    springziel.current = r.feld;
  }

  /* In der Einrichtung erst mit den Abgleichen (`abgleicheDa`). */
  const bereit = objekte !== null && (uebersicht || abgleicheDa);

  return (
    <>
      {!bereit && !fehler ? <p className="text-klein text-text/60">Einheiten werden geladen …</p> : null}
      {bereit && objekte.some((o) => o.einheiten.length > 0) && !uebersicht ? <Pflichthinweis className="mb-a4" /> : null}

      {(bereit ? objekte : []).map((o, oi) => (
        <Karte key={o.id} className="mb-a4">
          <h3>{o.bezeichnung || `Objekt ${oi + 1}`}</h3>
          {o.einheiten.length === 0 ? (
            <p className="mt-a2 text-klein text-text/60">Dieses Objekt hat noch keine Einheit.</p>
          ) : null}

          {o.einheiten.map((e, ei) => {
            if (nurEinheit && e.id !== nurEinheit) return null;
            const name = einheitName(e.bezeichnung, ei + 1);
            const mvs = formulare[e.id] ?? [];
            return (
              <Abschnitt
                key={e.id}
                /* Die Wohnungsnummer des Vermieters, getrennt von der Lage
                   (ADR 0340, Issue #909). PLATZHALTER fuer die Schreibweise. */
                titel={e.wohnungsnummer ? `${name}, Nr. ${e.wohnungsnummer}` : name}
                info={e.wird_vermietet ? undefined : "Diese Einheit ist nicht vermietet. Ein Mietverhältnis ist dafür nicht nötig."}
                className="mt-a5"
              >
                {/* Was ohne eigenen Betrag zur Einheit gehoert (ADR 0339,
                    #909). Es steht an der Einheit und nicht am
                    Mietverhaeltnis; loeschen laesst es sich noch nicht. */}
                {/* „+ Betrag“ legt die Sache mit Art, Nummer und Bezeichnung
                    des Vermerks beim laufenden Mietverhaeltnis an, sonst beim
                    juengsten. Mit Betrag gespeichert, verbraucht der Server
                    den Vermerk (#1370, `planeVermerkverbrauch`); die Nummer
                    geht unveraendert mit, sonst bleibt er stehen. */}
                <Vermerkliste
                  vermerke={vermerkeOhneOffeneSache(e.vermerke ?? [], mvs)}
                  className="mb-a3"
                  onBetrag={mvs.length > 0 ? (v) => {
                    const ziel = mvs.find((m) => !m.ende) ?? mvs[mvs.length - 1];
                    if (!ziel || unterwegs.has(e.id)) return;
                    aendere(e.id, ziel.schluessel, {
                      mietsachen: [...ziel.mietsachen, sacheAusVermerk(v)],
                    });
                    /* In der Anwendung steht das Mietverhaeltnis als
                       Uebersicht: ohne Formular verschwand der Vermerk, und
                       es gab weder Betragsfeld noch „Speichern“ (Pruefung
                       am 2026-11-02 auf localhost:3000). */
                    if (uebersicht) setBearbeitet((b) => new Set(b).add(ziel.schluessel));
                  } : undefined}
                  betragMoeglich={(v) => {
                    const ziel = mvs.find((m) => !m.ende) ?? mvs[mvs.length - 1];
                    return !!ziel && betragMoeglich(v, ziel.mietsachen);
                  }}
                />
                {mvs.map((m, mi) => {
                  const auffaellig = plausibilitaet(m, e.nutzungsart, umfang !== "einrichtung" && e.nutzungsart !== "garage");
                  /* Aus einem Vertrag und keine Pflichtangabe offen: zu, mit
                     Haken. Nur in der Einrichtung. → ADR 0328, `stehtZu` */
                  /* Nicht bestaetigte Pflichtangaben halten die Karte offen
                     und stehen als Satz darin (ADR 0328, Punkt 6). */
                  /* Was der Vermieter hier selbst eingetragen oder geändert
                     hat (`angefasst`), gilt als erledigt; die Karte steht
                     dann ohnehin offen. Fehlt der Abgleich ganz, ließ er
                     sich nicht laden (`abgleicheLaden` lässt Fehlschläge
                     aus): dann ein neutraler Satz statt „Nicht bestätigt“
                     mit allen drei Angaben. Durchsicht vom 2026-10-10. */
                  const pruefbar = !uebersicht && m.beleg_id !== null && bestehend.has(m.schluessel) && !angefasst.has(m.schluessel);
                  const lesedatenFehlen = pruefbar && m.beleg_id !== null && !abgleiche.has(m.beleg_id);
                  const unsicher = pruefbar && m.beleg_id !== null
                    ? unsichereAngaben(m, abgleiche.get(m.beleg_id) ?? null)
                    : [];
                  const zu = !uebersicht && stehtZu(m, { aufgeklappt, angefasst, gesucht: gesuchtesFeld !== null, unsicher });
                  const miete = grundmieteAmBeginn(m);
                  /* Steht in einer der zurueckgestellten Gruppen schon etwas,
                     ist sie offen. Was aus dem Vertrag gelesen wurde, ist
                     vorgelegt und will geprueft werden (ADR 0021) - hinter
                     einer zugeklappten Flaeche waere es ein Wert, den niemand
                     bestaetigt hat. Und wer aus der Lueckenliste kommt, sieht
                     alles: das gesuchte Feld koennte darunter liegen.
                     → ADR 0200 */
                  const weitereAuf = m.kaution.trim() !== ""
                    || m.kaltmieten.some((s) => s.a.trim() !== "")
                    || m.mietsachen.length > 0
                    || weitereOffen.has(m.schluessel)
                    || gesuchtesFeld !== null;
                  /* Die Übersicht: bestehend, nicht geöffnet. → ADR 0220 */
                  if (uebersicht && bestehend.has(m.schluessel) && !bearbeitet.has(m.schluessel)) {
                    return (
                      <MvUebersicht
                        key={m.schluessel}
                        m={m}
                        nummer={mi + 1}
                        aktuellMarke={mvs.length > 1 && m.aktuell === true}
                        wohnen={e.nutzungsart === "wohnen"}
                        garage={e.nutzungsart === "garage"}
                        verbindung={garagenverbindung(o, e, m.schluessel)}
                        bearbeiten={() => { if (!unterwegs.has(e.id)) setBearbeitet((b) => new Set(b).add(m.schluessel)); }}
                      />
                    );
                  }
                  const entfernenWartet = zuEntfernen.has(m.schluessel);
                  return (
                  <div key={m.schluessel} className="mb-a4 border border-beige-32 rounded-[var(--radius-behaelter)] p-a4">
                    <div className="flex items-baseline justify-between gap-a3">
                      {/* Der Name des Hauptmieters, sonst die laufende Nummer.
                          Bis zum 2026-09-14 stand hier eine eigene
                          "Bezeichnung", die der Nutzer tippen musste - und die
                          der Server verwarf, weil es dafuer keine Spalte gibt.
                          Der Name steht ohnehin zwei Felder weiter oben. */}
                      <span className="flex flex-wrap items-baseline gap-a2">
                        {/* Der Haken sagt: aus dem Vertrag übernommen, hier
                            ist nichts zu tun (ADR 0328, Punkt 3). */}
                        {zu ? (
                          <span className="self-center inline-flex text-green">
                            <IconHaken groesse={16} className="shrink-0" />
                            <span className="sr-only">übernommen</span>
                          </span>
                        ) : null}
                        <span className="font-medium">
                          {[m.vorname.trim(), m.nachname.trim()].filter(Boolean).join(" ")
                            || `Mietverhältnis ${mi + 1}`}
                        </span>
                        {/* Mehrere Mieter einer Wohnung: das juengste steht
                            oben, und welches gilt, sagt die Marke - nicht die
                            Stelle in der Liste. Ein Vertrag mit Beginn in der
                            Zukunft steht oben, ist aber nicht aktuell.
                            → ADR 0213, Issue #432 */}
                        {mvs.length > 1 && m.aktuell ? <Statusmarke art="erfolg">aktuell</Statusmarke> : null}
                        {/* Ein Mietverhaeltnis, dessen Ende vor heute liegt -
                            etwa nach einem Auszug. Kann zugleich das juengste
                            sein (ADR 0223, #465). */}
                        {m.beendet ? <Statusmarke art="neutral">nicht mehr aktiv</Statusmarke> : null}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          /* Ein bestehendes wird erst nach einer Bestätigung
                             entfernt, in der Anwendung und seit Issue #933
                             auch in der Einrichtung; ein neues verschwindet
                             einfach. */
                          bestehend.has(m.schluessel)
                            ? setZuEntfernen((z) => new Set(z).add(m.schluessel))
                            : setFormulare((f) => ({ ...f, [e.id]: (f[e.id] ?? []).filter((x) => x.schluessel !== m.schluessel) }))
                        }
                        className="min-h-[var(--groesse-klick)] px-a2 text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:bg-beige-08 hover:text-red"
                      >
                        Entfernen
                      </button>
                    </div>

                    {/* Steht alles und faellt nichts auf, ist hier nichts mehr
                        zu tun: eine Zeile mit dem, was gilt, und ein Weg
                        zurueck ins Formular. */}
                    {zu ? (
                      <>
                        <p className="mt-a2 text-klein text-text/60">
                          {datum(m.beginn)}
                          {m.ende ? <> bis {datum(m.ende)}{endeIstVorlaeufig(m) ? ` (${VORLAEUFIG})` : null}</> : <> — läuft</>}
                          {miete !== null ? <>, Kaltmiete <span className="zahlen">{betrag(miete)} EUR</span></> : null}
                          {m.weitere.filter(personBelegt).length > 0
                            ? <>, {m.weitere.filter(personBelegt).length + 1} Personen im Vertrag</>
                            : null}
                        </p>
                        <div className="mt-a2 flex flex-wrap items-center gap-x-a4">
                          {/* Bis zum 2026-10-12 stand hier auch
                              „Personenzahl eintragen“ (ADR 0328, Punkt 4).
                              Seit ADR 0338 fragt die Einrichtung nicht nach
                              ihr (Issue #915). */}
                          {/* Ebenso die fehlende Vorauszahlung (ADR 0320:
                              markiert, nicht verlangt). → ADR 0328, Punkt 3 */}
                          {vorauszahlungFehlt(m) ? (
                            <Textknopf onClick={() => vorauszahlungEintragen(e.id, m)} className="text-klein">
                              Vorauszahlung eintragen
                            </Textknopf>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => setAufgeklappt((a) => new Set(a).add(m.schluessel))}
                            className="min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4"
                          >
                            Angaben ändern
                          </button>
                        </div>
                      </>
                    ) : (
                    <>

                    {unsicher.length > 0 ? (
                      /* Warum diese Karte offen steht. → ADR 0328, Punkt 6 */
                      <p className="mt-a3 text-klein text-taupe">{lesedatenFehlen ? LESEDATEN_FEHLEN : unsicherSatz(unsicher)}</p>
                    ) : null}

                    {auffaellig.length > 0 ? (
                      /* Zu pruefen, als Zeilen ohne Kasten (ADR 0307, Stufe 2). */
                      <div className="mt-a3 text-klein text-taupe">
                        {auffaellig.length === 1 ? <p>{auffaellig[0]}</p> : (
                          <ul className="list-disc pl-a4">
                            {auffaellig.map((t, i) => <li key={i}>{t}</li>)}
                          </ul>
                        )}
                      </div>
                    ) : null}

                    {/* Der Hauptmieter steht oben: unter seinem Namen geht die
                        Abrechnung hinaus. Vor- und Nachname getrennt, weil die
                        Tabelle `mieter` im Backend es so fuehrt. */}
                    {/* "Erika Mustermann" und "Max Mustermann": der klassische
                        deutsche Beispielname, zweimal mit demselben Nachnamen,
                        damit die zweite Person als Haushalt und nicht als
                        zweite Partei gelesen wird. Vorher stand hier
                        "Anna Berger" und "Bernd Berger" - dieselbe Idee, aber
                        mit einem beliebigen echten Namen, der wie ein schon
                        eingetragener Wert aussah. Nicht "Musterfrau": so heisst
                        der Vermieter im Formular davor, und Vermieter und
                        Mieter sollen nicht denselben Namen tragen.
                        Rueckmeldung des Projektinhabers vom 2026-09-22,
                        ADR 0162. */}
                    {/* Die Ueberschrift traegt, wem die Namen gehoeren, und die
                        Beschriftungen bleiben kurz. "Vorname des Hauptmieters"
                        brach im Zweispalter um, und ein umgebrochener Name
                        macht die Nachbarspalte ungleich hoch. Rueckmeldung des
                        Projektinhabers am Bildschirm vom 2026-09-24. */}
                    <Infozeile
                      className="mt-a4"
                      titel="Mieter"
                      info="Unter diesem Namen geht die Abrechnung hinaus. Wer mit unterschrieben hat, kommt darunter als weitere Person dazu."
                    />
                    <div className="mt-a3 grid gap-a4 tablet:grid-cols-2">
                      <Feld
                        beschriftung="Vorname"
                        marke={marke(m, "mieter_vorname", m.vorname)}
                        pflicht
                        name={`vorname-${m.schluessel}`}
                        autoComplete="off"
                        placeholder="Erika"
                        value={m.vorname}
                        fehler={versucht && m.vorname.trim() === "" ? "Der Vorname fehlt." : undefined}
                        onChange={(ev) => aendere(e.id, m.schluessel, { vorname: ev.target.value })}
                      />
                      <Feld
                        beschriftung="Nachname"
                        marke={marke(m, "mieter_nachname", m.nachname)}
                        pflicht
                        name={`nachname-${m.schluessel}`}
                        autoComplete="off"
                        placeholder="Mustermann"
                        value={m.nachname}
                        fehler={versucht && m.nachname.trim() === "" ? "Der Nachname fehlt." : undefined}
                        onChange={(ev) => aendere(e.id, m.schluessel, { nachname: ev.target.value })}
                      />
                    </div>

                    {/* --- Weitere Personen im Vertrag (Issue #95) ----------
                        Die Rolle der ersten Person steht nur da, sobald es
                        eine zweite gibt: bei einem einzelnen Mieter ist sie
                        keine Frage, und ein Feld, das nur eine Antwort hat,
                        ist eines zu viel. */}
                    {m.weitere.length > 0 ? (
                      <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
                        <Liste
                          beschriftung={`Rolle von ${m.vorname.trim() || "Person 1"}`}
                          info={ROLLE_INFO}
                          moeglichkeiten={ROLLEN}
                          name={`rolle-${m.schluessel}`}
                          value={m.rolle}
                          onChange={(ev) => aendere(e.id, m.schluessel, { rolle: ev.target.value as Mieterrolle })}
                        />
                      </div>
                    ) : null}
                    {/* `Liste` kennt kein Fehlerfeld - der Satz steht deshalb
                        darunter, in derselben Form wie ein Feldfehler. */}
                    {versucht && offeneFelder(m).includes(`rolle-${m.schluessel}`) ? (
                      <p className="mt-a2 flex items-start gap-a2 text-klein text-red">
                        <span>Mindestens eine Person muss Hauptmieter sein.</span>
                      </p>
                    ) : null}

                    {m.weitere.map((p, i) => (
                      <div key={p.schluessel} className="mt-a4">
                        <div className="grid gap-a4 tablet:grid-cols-3">
                          <Feld
                            beschriftung={`Vorname von Person ${i + 2}`}
                            name={`weitere-vorname-${p.schluessel}`}
                            autoComplete="off"
                            placeholder="Max"
                            value={p.vorname}
                            fehler={
                              versucht && offeneFelder(m).includes(`weitere-vorname-${p.schluessel}`)
                                ? "Der Vorname fehlt."
                                : undefined
                            }
                            onChange={(ev) => personAendern(e.id, m.schluessel, p.schluessel, { vorname: ev.target.value })}
                          />
                          <Feld
                            beschriftung={`Nachname von Person ${i + 2}`}
                            name={`weitere-nachname-${p.schluessel}`}
                            autoComplete="off"
                            placeholder="Mustermann"
                            value={p.nachname}
                            fehler={
                              versucht && offeneFelder(m).includes(`weitere-nachname-${p.schluessel}`)
                                ? "Der Nachname fehlt."
                                : undefined
                            }
                            onChange={(ev) => personAendern(e.id, m.schluessel, p.schluessel, { nachname: ev.target.value })}
                          />
                          <Liste
                            beschriftung="Rolle"
                            info={ROLLE_INFO}
                            moeglichkeiten={ROLLEN}
                            value={p.rolle}
                            onChange={(ev) => personAendern(e.id, m.schluessel, p.schluessel, { rolle: ev.target.value as Mieterrolle })}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => personWeg(e.id, m.schluessel, p.schluessel)}
                          className="mt-a2 min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                          aria-label={`Person ${i + 2} entfernen`}
                        >
                          Entfernen
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => personHinzu(e.id, m.schluessel)}
                      className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
                    >
                      <IconPlus groesse={16} />
                      Weitere Person im Vertrag
                    </button>

                    <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
                      <Feld
                        beschriftung="Beginn"
                        marke={marke(m, "beginn", m.beginn)}
                        pflicht
                        name={`beginn-${m.schluessel}`}
                        info="Der erste Tag des Mietverhältnisses, so wie er im Vertrag steht. Er entscheidet, ab wann dieser Mieter an den Kosten beteiligt wird."
                        type="date"
                        value={m.beginn}
                        fehler={versucht && m.beginn === "" ? "Der erste Tag aus dem Vertrag fehlt." : undefined}
                        onChange={(ev) => aendere(e.id, m.schluessel, { beginn: ev.target.value })}
                      />
                      <Feld
                        beschriftung="Ende"
                        name={`ende-${m.schluessel}`}
                        marke={marke(m, "ende", m.ende)}
                        info="Lassen Sie das Feld leer, solange das Mietverhältnis läuft."
                        hilfe={endeIstVorlaeufig(m) ? ENDE_VORLAEUFIG : undefined}
                        type="date"
                        value={m.ende}
                        fehler={versucht && endeVorBeginn(m) ? "Das Mietende liegt vor dem Mietbeginn." : undefined}
                        onChange={(ev) => aendere(e.id, m.schluessel, { ende: ev.target.value })}
                      />
                    </div>

                    {/* --- Was die erste Abrechnung braucht, und was nicht ------
                        In der Einrichtung steht die Vorauszahlung vorn und der
                        Rest hinter einem Aufklapper; in der Anwendung steht
                        alles offen und in der gewachsenen Reihenfolge — die
                        Miete zuerst, weil sie die Hauptsache des Vertrags ist.
                        → ADR 0200 */}
                    {umfang === "einrichtung" ? (
                      <>
                    {/* --- Vorauszahlungsstufen --------------------------------- */}
                    <Infozeile
                      className="mt-a5"
                      titel="Vorauszahlung je Monat"
                      info="Was der Mieter monatlich im Voraus zahlt. Am Jahresende wird es mit den tatsächlichen Kosten verrechnet."
                    />
                    <Vorauszahlungshinweis v={m.vorauszahlungVergleich ?? null} />
                    {m.vorauszahlungen.map((s, si) => (
                      <div key={s.schluessel} className="mt-a3">
                        <div className="grid gap-a3 tablet:grid-cols-3">
                        <Feld
                          beschriftung="Gilt ab"
                          info={GILT_AB_BETRAG}
                          type="date"
                          name={`stichtag-vorauszahlungen-${s.schluessel}`}
                          value={s.gueltig_ab}
                          placeholder={m.beginn}
                          fehler={stichtagFehler(m, "vorauszahlungen", s)}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "vorauszahlungen", s.schluessel, { gueltig_ab: ev.target.value })}
                        />
                        {/* Markiert, nicht verlangt, und nur an der ersten
                            Stufe: die Reihe ist erfuellt, sobald irgendeine
                            Stufe einen Betrag traegt. Die Marke steht von
                            Anfang an, nicht erst nach "Weiter", und nur in der
                            Einrichtung. Der Name traegt kein Stufen-Kuerzel,
                            weil die Lueckenliste des Abschlusses hierher
                            springt. → ADR 0320, Issue #917 */}
                        <Feld
                          beschriftung="Betriebskosten"
                          marke={si === 0 ? marke(m, "vorauszahlung_betriebskosten_cent", s.a) : undefined}
                          name={si === 0 ? `vorauszahlung-${m.schluessel}` : undefined}
                          inputMode="decimal"
                          einheit="EUR"
                          placeholder="z. B. 230,00"
                          value={s.a}
                          ton={si === 0 && vorauszahlungFehlt(m) ? "pruefen" : undefined}
                          hilfe={si === 0 && vorauszahlungFehlt(m) ? VORAUSZAHLUNG_FEHLT : undefined}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "vorauszahlungen", s.schluessel, { a: ev.target.value })}
                        />
                        <Feld
                          beschriftung="Heizkosten"
                          marke={si === 0 ? marke(m, "vorauszahlung_heizkosten_cent", s.b) : undefined}
                          inputMode="decimal"
                          einheit="EUR"
                          placeholder="0,00"
                          value={s.b}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "vorauszahlungen", s.schluessel, { b: ev.target.value })}
                        />
                        </div>
                        <Erfasst am={s.erfasst_am} herkunft={s.herkunft} fruehestens={s.fruehestens} />
                        {/* Entfernen steht UNTER der Zeile, nicht daneben: als
                            vierte Spalte nahm es den Feldern die Breite, und
                            "Betriebskosten je Monat" brach dann um. Eine
                            Feldbeschriftung soll immer einzeilig bleiben.

                            Seit dem 2026-09-24 traegt die Ueberschrift das
                            "je Monat", und die Felder heissen nur noch
                            "Betriebskosten" und "Heizkosten". Auch drei kurze
                            Spalten brachen auf schmalen Fenstern um, und eine
                            zweizeilige Beschriftung schiebt ihr Feld eine
                            Zeile tiefer als die Nachbarn - genau das hat der
                            Projektinhaber am Bildschirm beanstandet. */}
                        <button
                          type="button"
                          onClick={() => stufeWeg(e.id, m.schluessel, "vorauszahlungen", s.schluessel)}
                          className="mt-a2 min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                          aria-label="Diese Anpassung entfernen"
                        >
                          Entfernen
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => stufeHinzu(e.id, m.schluessel, "vorauszahlungen")}
                      className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
                    >
                      <IconPlus groesse={16} />
                      Anpassung ab einem Stichtag
                    </button>

                        <Weitereangaben
                          offen={weitereAuf}
                          aufklappen={() => setWeitereOffen((w) => new Set(w).add(m.schluessel))}
                        >
                    {/* Die Kaution ist freiwillig und geht in keine Abrechnung
                        ein; sie steht hier, weil das Mietverhaeltnis der Ort
                        ist, an dem man sie sucht (ADR 0132). Halbe Breite wie
                        ein Datum, damit die Zeile nicht nach einem Betrag
                        aussieht, der etwas verteilt. */}
                    <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
                      <Feld
                        beschriftung="Kaution"
                        marke={marke(m, "kaution_cent", m.kaution)}
                        inputMode="decimal"
                        einheit="EUR"
                        placeholder="0,00"
                        value={m.kaution}
                        info="Die Sicherheit, die der Mieter hinterlegt hat, so wie sie im Vertrag steht. Freiwillig; sie geht in keine Abrechnung ein."
                        onChange={(ev) => aendere(e.id, m.schluessel, { kaution: ev.target.value })}
                      />
                      {/* Was der Vertrag zur Umlage vereinbart (ADR 0433,
                          #1394). Nur an einem gespeicherten Mietverhaeltnis:
                          die Art hat eine eigene Route. */}
                      {m.id ? <UmlageVereinbarungFeld mietverhaeltnisId={m.id} /> : null}
                    </div>

                    {/* --- Mietstufen ------------------------------------------- */}
                    {/* Die Miete steht vor der Vorauszahlung: sie ist die
                        Hauptsache des Vertrags, und die Vorauszahlung haengt
                        an ihr. Zwei Spalten statt dreien, weil eine Mietstufe
                        nur einen Betrag hat. */}
                    {/* Die Erklaerungen der drei Gruppen stehen seit dem 2026-09-14
                        hinter Info-Knoepfen, nicht mehr als graue Absaetze: im
                        Einrichtungsflow ist jede Erklaerung ein Knopf. */}
                    <Infozeile
                      className="mt-a5"
                      titel="Miete je Monat"
                      info="Die Kaltmiete ohne Betriebskosten. Hier tragen Sie ein, was im Vertrag steht und wie sich die Miete bisher entwickelt hat, je Stufe mit Stichtag. Eine neue Anpassung mit Anlass, etwa eine Mieterhöhung, tragen Sie nach der Einrichtung auf der Seite des Objekts unter „Miete anpassen“ ein."
                    />
                    {m.kaltmieten.map((s) => (
                      <div key={s.schluessel} className="mt-a3">
                        {/* Zwei Spalten: was neben der Kaltmiete gezahlt
                            wird, steht seit ADR 0181 in der Liste darunter,
                            je Sache und Stufe. Nicht eingerechnet - an der
                            Grundmiete haengen Kappungsgrenze und
                            Kautionsgrenze (ADR 0126). Issue #287 */}
                        <div className="grid gap-a3 tablet:grid-cols-2">
                          <Feld
                            beschriftung="Gilt ab"
                            info={GILT_AB_BETRAG}
                            type="date"
                            name={`stichtag-kaltmieten-${s.schluessel}`}
                            value={s.gueltig_ab}
                            placeholder={m.beginn}
                            fehler={stichtagFehler(m, "kaltmieten", s)}
                            onChange={(ev) => aendereStufe(e.id, m.schluessel, "kaltmieten", s.schluessel, { gueltig_ab: ev.target.value })}
                          />
                          <Feld
                            beschriftung="Kaltmiete"
                            marke={s.schluessel === m.kaltmieten[0]?.schluessel ? marke(m, "kaltmiete_cent", s.a) : undefined}
                            inputMode="decimal"
                            einheit="EUR"
                            placeholder="z. B. 740,00"
                            value={s.a}
                            onChange={(ev) => aendereStufe(e.id, m.schluessel, "kaltmieten", s.schluessel, { a: ev.target.value })}
                          />
                        </div>
                        <Erfasst am={s.erfasst_am} herkunft={s.herkunft} fruehestens={s.fruehestens} />
                        <button
                          type="button"
                          onClick={() => stufeWeg(e.id, m.schluessel, "kaltmieten", s.schluessel)}
                          className="mt-a2 min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                          aria-label="Diese Mietstufe entfernen"
                        >
                          Entfernen
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => stufeHinzu(e.id, m.schluessel, "kaltmieten")}
                      className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
                    >
                      <IconPlus groesse={16} />
                      Erhöhung ab einem Stichtag
                    </button>

                    {/* Was neben der Kaltmiete mitvermietet ist: eine
                        Zeile je Sache, der Betrag je Mietstufe. → ADR 0181,
                        Issue #287 */}
                    <Mietsachenliste
                      mv={m}
                      offen={versucht ? offeneFelder(m) : []}
                      onAendern={(mietsachen) => aendere(e.id, m.schluessel, { mietsachen })}
                    />

                    {/* Die Personenstufen standen hier bis zum 2026-10-12.
                        Seit ADR 0338 fragt die Einrichtung nicht nach der
                        Personenzahl; die Abrechnung fragt sie fuer ihren
                        Zeitraum (Issue #915). Gespeichert wird weiter, was
                        schon eingetragen ist (`alsEingabe`), etwa aus einer
                        alten Abrechnung: das Speichern legt alles neu an
                        (ADR 0142). In der Anwendung bleiben sie. */}
                        </Weitereangaben>
                      </>
                    ) : (
                      <>
                    {/* Die Kaution ist freiwillig und geht in keine Abrechnung
                        ein; sie steht hier, weil das Mietverhaeltnis der Ort
                        ist, an dem man sie sucht (ADR 0132). Halbe Breite wie
                        ein Datum, damit die Zeile nicht nach einem Betrag
                        aussieht, der etwas verteilt. */}
                    <div className="mt-a4 grid gap-a4 tablet:grid-cols-2">
                      <Feld
                        beschriftung="Kaution"
                        marke={marke(m, "kaution_cent", m.kaution)}
                        inputMode="decimal"
                        einheit="EUR"
                        placeholder="0,00"
                        value={m.kaution}
                        info="Die Sicherheit, die der Mieter hinterlegt hat, so wie sie im Vertrag steht. Freiwillig; sie geht in keine Abrechnung ein."
                        onChange={(ev) => aendere(e.id, m.schluessel, { kaution: ev.target.value })}
                      />
                      {/* Was der Vertrag zur Umlage vereinbart (ADR 0433,
                          #1394). Nur an einem gespeicherten Mietverhaeltnis:
                          die Art hat eine eigene Route. */}
                      {m.id ? <UmlageVereinbarungFeld mietverhaeltnisId={m.id} /> : null}
                    </div>

                    {/* --- Mietstufen ------------------------------------------- */}
                    {/* Die Miete steht vor der Vorauszahlung: sie ist die
                        Hauptsache des Vertrags, und die Vorauszahlung haengt
                        an ihr. Zwei Spalten statt dreien, weil eine Mietstufe
                        nur einen Betrag hat. */}
                    {/* Die Erklaerungen der drei Gruppen stehen seit dem 2026-09-14
                        hinter Info-Knoepfen, nicht mehr als graue Absaetze: im
                        Einrichtungsflow ist jede Erklaerung ein Knopf. */}
                    <Infozeile
                      className="mt-a5"
                      titel="Miete je Monat"
                      info="Die Kaltmiete ohne Betriebskosten. Hier tragen Sie ein, was im Vertrag steht und wie sich die Miete bisher entwickelt hat, je Stufe mit Stichtag. Eine neue Anpassung mit Anlass, etwa eine Mieterhöhung, tragen Sie nach der Einrichtung auf der Seite des Objekts unter „Miete anpassen“ ein."
                    />
                    {m.kaltmieten.map((s) => (
                      <div key={s.schluessel} className="mt-a3">
                        {/* Zwei Spalten: was neben der Kaltmiete gezahlt
                            wird, steht seit ADR 0181 in der Liste darunter,
                            je Sache und Stufe. Nicht eingerechnet - an der
                            Grundmiete haengen Kappungsgrenze und
                            Kautionsgrenze (ADR 0126). Issue #287 */}
                        <div className="grid gap-a3 tablet:grid-cols-2">
                          <Feld
                            beschriftung="Gilt ab"
                            info={GILT_AB_BETRAG}
                            type="date"
                            name={`stichtag-kaltmieten-${s.schluessel}`}
                            value={s.gueltig_ab}
                            placeholder={m.beginn}
                            fehler={stichtagFehler(m, "kaltmieten", s)}
                            onChange={(ev) => aendereStufe(e.id, m.schluessel, "kaltmieten", s.schluessel, { gueltig_ab: ev.target.value })}
                          />
                          <Feld
                            beschriftung="Kaltmiete"
                            marke={s.schluessel === m.kaltmieten[0]?.schluessel ? marke(m, "kaltmiete_cent", s.a) : undefined}
                            inputMode="decimal"
                            einheit="EUR"
                            placeholder="z. B. 740,00"
                            value={s.a}
                            onChange={(ev) => aendereStufe(e.id, m.schluessel, "kaltmieten", s.schluessel, { a: ev.target.value })}
                          />
                        </div>
                        <Erfasst am={s.erfasst_am} herkunft={s.herkunft} fruehestens={s.fruehestens} />
                        <button
                          type="button"
                          onClick={() => stufeWeg(e.id, m.schluessel, "kaltmieten", s.schluessel)}
                          className="mt-a2 min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                          aria-label="Diese Mietstufe entfernen"
                        >
                          Entfernen
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => stufeHinzu(e.id, m.schluessel, "kaltmieten")}
                      className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
                    >
                      <IconPlus groesse={16} />
                      Erhöhung ab einem Stichtag
                    </button>

                    {/* Was neben der Kaltmiete mitvermietet ist: eine
                        Zeile je Sache, der Betrag je Mietstufe. → ADR 0181,
                        Issue #287 */}
                    <Mietsachenliste
                      mv={m}
                      offen={versucht ? offeneFelder(m) : []}
                      onAendern={(mietsachen) => aendere(e.id, m.schluessel, { mietsachen })}
                    />

                    {/* --- Vorauszahlungsstufen --------------------------------- */}
                    <Infozeile
                      className="mt-a5"
                      titel="Vorauszahlung je Monat"
                      info="Was der Mieter monatlich im Voraus zahlt. Am Jahresende wird es mit den tatsächlichen Kosten verrechnet."
                    />
                    <Vorauszahlungshinweis v={m.vorauszahlungVergleich ?? null} />
                    {m.vorauszahlungen.map((s, si) => (
                      <div key={s.schluessel} className="mt-a3">
                        <div className="grid gap-a3 tablet:grid-cols-3">
                        <Feld
                          beschriftung="Gilt ab"
                          info={GILT_AB_BETRAG}
                          type="date"
                          name={`stichtag-vorauszahlungen-${s.schluessel}`}
                          value={s.gueltig_ab}
                          placeholder={m.beginn}
                          fehler={stichtagFehler(m, "vorauszahlungen", s)}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "vorauszahlungen", s.schluessel, { gueltig_ab: ev.target.value })}
                        />
                        {/* Markiert, nicht verlangt, und nur an der ersten
                            Stufe: die Reihe ist erfuellt, sobald irgendeine
                            Stufe einen Betrag traegt. Die Marke steht von
                            Anfang an, nicht erst nach "Weiter", und nur in der
                            Einrichtung. Der Name traegt kein Stufen-Kuerzel,
                            weil die Lueckenliste des Abschlusses hierher
                            springt. → ADR 0320, Issue #917 */}
                        <Feld
                          beschriftung="Betriebskosten"
                          marke={si === 0 ? marke(m, "vorauszahlung_betriebskosten_cent", s.a) : undefined}
                          name={si === 0 ? `vorauszahlung-${m.schluessel}` : undefined}
                          inputMode="decimal"
                          einheit="EUR"
                          placeholder="z. B. 230,00"
                          value={s.a}
                          ton={si === 0 && vorauszahlungFehlt(m) ? "pruefen" : undefined}
                          hilfe={si === 0 && vorauszahlungFehlt(m) ? VORAUSZAHLUNG_FEHLT : undefined}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "vorauszahlungen", s.schluessel, { a: ev.target.value })}
                        />
                        <Feld
                          beschriftung="Heizkosten"
                          marke={si === 0 ? marke(m, "vorauszahlung_heizkosten_cent", s.b) : undefined}
                          inputMode="decimal"
                          einheit="EUR"
                          placeholder="0,00"
                          value={s.b}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "vorauszahlungen", s.schluessel, { b: ev.target.value })}
                        />
                        </div>
                        <Erfasst am={s.erfasst_am} herkunft={s.herkunft} fruehestens={s.fruehestens} />
                        {/* Entfernen steht UNTER der Zeile, nicht daneben: als
                            vierte Spalte nahm es den Feldern die Breite, und
                            "Betriebskosten je Monat" brach dann um. Eine
                            Feldbeschriftung soll immer einzeilig bleiben.

                            Seit dem 2026-09-24 traegt die Ueberschrift das
                            "je Monat", und die Felder heissen nur noch
                            "Betriebskosten" und "Heizkosten". Auch drei kurze
                            Spalten brachen auf schmalen Fenstern um, und eine
                            zweizeilige Beschriftung schiebt ihr Feld eine
                            Zeile tiefer als die Nachbarn - genau das hat der
                            Projektinhaber am Bildschirm beanstandet. */}
                        <button
                          type="button"
                          onClick={() => stufeWeg(e.id, m.schluessel, "vorauszahlungen", s.schluessel)}
                          className="mt-a2 min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                          aria-label="Diese Anpassung entfernen"
                        >
                          Entfernen
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => stufeHinzu(e.id, m.schluessel, "vorauszahlungen")}
                      className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
                    >
                      <IconPlus groesse={16} />
                      Anpassung ab einem Stichtag
                    </button>

                    {/* --- Personenstufen ---------------------------------------- */}
                    <Infozeile
                      className="mt-a5"
                      titel="Personen"
                      info="Hier tragen Sie ein, wie viele Menschen in der Einheit leben. Manche Kostenarten werden danach verteilt, etwa Müll und Wasser."
                    />
                    {m.personenzahlen.map((s) => (
                      <div key={s.schluessel} className="mt-a3">
                        <div className="grid gap-a3 tablet:grid-cols-2">
                        <Feld
                          beschriftung="Gilt ab"
                          info={GILT_AB_PERSONEN}
                          type="date"
                          name={`stichtag-personenzahlen-${s.schluessel}`}
                          value={s.gueltig_ab}
                          placeholder={m.beginn}
                          fehler={stichtagFehler(m, "personenzahlen", s)}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "personenzahlen", s.schluessel, { gueltig_ab: ev.target.value })}
                        />
                        <Feld
                          beschriftung="Anzahl Personen"
                          marke={s.schluessel === m.personenzahlen[0]?.schluessel ? marke(m, "personenzahl_bei_einzug", s.a) : undefined}
                          name={`personen-${s.schluessel}`}
                          inputMode="decimal"
                          placeholder="z. B. 2"
                          value={s.a}
                          onChange={(ev) => aendereStufe(e.id, m.schluessel, "personenzahlen", s.schluessel, { a: ev.target.value })}
                        />
                        </div>
                        <AusAbrechnung s={s} />
                        <button
                          type="button"
                          onClick={() => stufeWeg(e.id, m.schluessel, "personenzahlen", s.schluessel)}
                          className="mt-a2 min-h-[var(--groesse-klick)] text-klein text-text/60 cursor-pointer rounded-[var(--radius-bedien)] uebergang-bedien hover:underline underline-offset-4 hover:text-red"
                          aria-label="Diese Änderung entfernen"
                        >
                          Entfernen
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => stufeHinzu(e.id, m.schluessel, "personenzahlen")}
                      className="mt-a2 inline-flex items-center gap-a2 min-h-[var(--groesse-klick)] text-klein text-navy cursor-pointer hover:underline underline-offset-4"
                    >
                      <IconPlus groesse={16} />
                      Änderung ab einem Stichtag
                    </button>
                      </>
                    )}
                    </>
                    )}

                    {/* Die Bestätigung in der Einrichtung (Issue #933): bis zum
                        2026-10-09 nahm „Entfernen“ dort auch ein gespeichertes
                        Mietverhältnis sofort und ohne Rückfrage weg, und
                        gelöscht wurde es beim nächsten „Weiter“. */}
                    {!uebersicht && entfernenWartet ? (
                      <div className="mt-a4 pt-a4 border-t border-beige-32 flex flex-wrap items-center justify-end gap-a4">
                        <p className="mr-auto text-klein">Dieses Mietverhältnis wird entfernt, wenn Sie weitergehen.</p>
                        <Textknopf onClick={() => setZuEntfernen((z) => { const n = new Set(z); n.delete(m.schluessel); return n; })}
                          className="text-klein">
                          Abbrechen
                        </Textknopf>
                        <Knopf art="sekundaer" onClick={() => {
                          setBestaetigtEntfernt((b) => new Set(b).add(m.schluessel));
                          setZuEntfernen((z) => { const n = new Set(z); n.delete(m.schluessel); return n; });
                          setFormulare((f) => ({ ...f, [e.id]: (f[e.id] ?? []).filter((x) => x.schluessel !== m.schluessel) }));
                        }}>
                          Entfernen bestätigen
                        </Knopf>
                      </div>
                    ) : null}

                    {/* Speichern je Mietverhältnis, nur in der Anwendung. */}
                    {uebersicht ? (
                      entfernenWartet ? (
                        <div className="mt-a4 pt-a4 border-t border-beige-32 flex flex-wrap items-center justify-end gap-a4">
                          <p className="mr-auto text-klein">Dieses Mietverhältnis wird entfernt.</p>
                          <Textknopf onClick={() => setZuEntfernen((z) => { const n = new Set(z); n.delete(m.schluessel); return n; })}
                            className="text-klein">
                            Abbrechen
                          </Textknopf>
                          <Knopf art="sekundaer" onClick={() => blockSpeichern(e.id, m.schluessel, true)}>
                            Entfernen bestätigen
                          </Knopf>
                        </div>
                      ) : (
                        <div className="mt-a4 pt-a4 border-t border-beige-32 flex items-center justify-end gap-a4">
                          <Textknopf onClick={() => blockAbbrechen(e.id, m.schluessel)} className="text-klein">
                            Abbrechen
                          </Textknopf>
                          <Knopf art="primaer" onClick={() => blockSpeichern(e.id, m.schluessel)}>
                            Speichern
                          </Knopf>
                        </div>
                      )
                    ) : null}
                  </div>
                  );
                })}

                <button
                  type="button"
                  /* Nicht, solange für diese Einheit im Hintergrund gespeichert
                     wird: die Kennungen wechseln dabei. */
                  disabled={unterwegs.has(e.id)}
                  onClick={() =>
                    setFormulare((f) => {
                      const bisher = f[e.id] ?? [];
                      return { ...f, [e.id]: [...bisher, neuesMv(vormieter(bisher))] };
                    })
                  }
                  className={
                    "w-full min-h-[44px] flex items-center justify-center gap-a2 border border-dashed border-beige " +
                    "text-fliess cursor-pointer rounded-[var(--radius-behaelter)] py-a3 uebergang-bedien " +
                    "hover:bg-beige-08 hover:border-text/50 active:scale-[0.99]"
                  }
                >
                  <IconPlus groesse={20} />
                  {mvs.length === 0 ? "Mietverhältnis hinzufügen" : "Weiteres Mietverhältnis (Wechsel)"}
                </button>
                {mvs.length === 0 && e.wird_vermietet ? (
                  <p className="mt-a2 text-klein text-text/70">
                    Hat die Einheit keinen Mieter?{" "}
                    <Textknopf onClick={() => void alsLeerstand(o.id, e.id)} kompakt className="text-klein">
                      Sie steht leer oder wird selbst genutzt
                    </Textknopf>
                  </p>
                ) : null}
                {mvs.length === 0 && e.wird_vermietet && leerstandFehler ? (
                  <p role="alert" className="mt-a1 text-klein text-red">{leerstandFehler}</p>
                ) : null}
              </Abschnitt>
            );
          })}
        </Karte>
      ))}

      {/* Schweigt, wo der Anmeldeweg dasselbe schon mit Ausweg sagt - also
          in der Einrichtung. In der Anwendung steht dieser Baustein ohne ihn,
          und dort bleibt die Meldung die einzige. → ADR 0199 */}
      <Maengelliste fehler={sitzungSchweigt ? null : fehler} className="mt-a4" />
      {garagenfrage ? (
        <Garagenfrage
          satz={garagenfrage.satz}
          onAntwort={(ja) => {
            const { einheitId, schluessel } = garagenfrage;
            setGaragenfrage(null);
            setFormulare((f) => ({ ...f, [einheitId]: (f[einheitId] ?? []).map((x) => (x.schluessel === schluessel ? { ...x, garageEndetMit: ja } : x)) }));
            blockSpeichern(einheitId, schluessel, false, { garageEndetMit: ja });
          }}
          onAbbrechen={() => setGaragenfrage(null)}
        />
      ) : null}
      {objekte === null && fehler && !sitzungSchweigt ? (
        <div className="mt-a3">
          <Knopf art="sekundaer" groesse="klein" onClick={() => { setFehler(null); setLadeversuch((n) => n + 1); }}>
            Wiederholen
          </Knopf>
        </div>
      ) : null}

      {/* In der Anwendung speichert jedes Mietverhältnis für sich; ein Knopf
          für alles hätte nichts mehr zu tun. → ADR 0220 */}
      {uebersicht ? null : (
      <Fusszeile>
        <Verweisknopf href={zurueckHref} art="still">
          <IconPfeilLinks groesse={20} />
          Zurück
        </Verweisknopf>
        <Knopf art="primaer" onClick={weiter} disabled={laeuft || !bereit}>
          {laeuft ? "Wird gespeichert …" : rueckweg ? "Speichern und zurück zum Abschluss" : weiterText}
          <IconPfeilRechts groesse={20} />
        </Knopf>
      </Fusszeile>
      )}
    </>
  );
}

/* Ob das Ende vor dem Beginn liegt. ISO-Daten vergleichen sich als Text. */
export function endeVorBeginn(m: { beginn: string; ende: string }): boolean {
  return m.beginn !== "" && m.ende !== "" && m.ende < m.beginn;
}

/* Ein Formular als Eingabe fuer `mietverhaeltnisseSpeichern`.

   Seit dem 2026-09-24 ausserhalb der Maske und ausgefuehrt: die Karten auf
   dem Abschluss (ADR 0207) speichern ueber genau diesen Weg.
   `ersetzeMietverhaeltnisse` legt alle Mietverhaeltnisse einer Einheit neu
   an; wer eine eigene Umwandlung daneben schriebe, verloere beim ersten
   vergessenen Feld Mitmieter, Kontaktdaten oder die Mietreihe. Eine
   Umwandlung, zwei Aufrufer. */
export function alsEingabe(m: MvForm): Mietverhaeltniseingabe {
  return {
    /* Mit Kennung erkennt der Server ein gespeichertes Mietverhaeltnis
       wieder, auch wenn Beginn und Hauptmieter zugleich berichtigt sind.
       Bis zum 2026-10-05 ging sie nicht mit, und ein berichtigter Beginn
       machte ein neues Mietverhaeltnis daraus - Mieterhoehung und Vertrag
       fielen ab oder die Speicherung wurde abgewiesen (#631, ADR 0270). */
    ...(m.id ? { id: m.id } : {}),
    /* Leer, und das ist kein Versehen. Der Datenvertrag fuehrt das Feld noch,
       die Datenbank hat aber keine Spalte dafuer: `lib/server/stammdaten.ts`
       gibt beim Lesen fest `bezeichnung: ''` zurueck. Was der Nutzer hier
       tippte, wurde also geschickt und verworfen. Seit dem 2026-09-14 fragt
       die Maske nicht mehr danach; der Name steht im Hauptmieter. Faellt das
       Feld aus dem Vertrag, faellt diese Zeile mit. */
    bezeichnung: "",
    hauptmieter: {
      vorname: m.vorname.trim(),
      nachname: m.nachname.trim(),
      iban: m.iban,
      email: m.email,
      telefon: m.telefon,
    },
    /* Immer mitgeschickt, auch wenn nur eine Person dasteht. Die Liste hat
       beim Schreiben Vorrang, und `ersetzeMietverhaeltnisse` legt die
       Mietverhaeltnisse neu an: was hier fehlt, ist danach weg. Leere
       Zeilen fallen still heraus - sie entstehen beim Hinzufuegen und sind
       kein Fehler, solange niemand sie ausfuellt. (ADR 0142, Issue #95) */
    mieter: [
      {
        vorname: m.vorname.trim(),
        nachname: m.nachname.trim(),
        rolle: m.rolle,
        iban: m.iban,
        email: m.email,
        telefon: m.telefon,
      },
      ...m.weitere.filter(personBelegt).map((p): Mieterzeile => ({
        vorname: p.vorname.trim(),
        nachname: p.nachname.trim(),
        rolle: p.rolle,
      })),
    ],
    beginn: m.beginn,
    ende: m.ende || null,
    /* Leer bleibt null: der Betrag gilt auch ohne Bezeichnung, und eine
       leere Zeichenkette saehe von einer Angabe nicht zu unterscheiden aus.
       Auf 120 Zeichen gekuerzt wie die Spalte. */
    /* Die beiden alten Felder bleiben leer: die Liste darunter hat beim
       Server Vorrang, und eine leere Liste heisst "nichts vereinbart".
       (ADR 0181, Issue #287) */
    sonstige_miete_bezeichnung: null,
    /* Null und nicht die heute geltende Stufe: welche das ist, entscheidet
       der Server. Die Reihe daneben hat ohnehin Vorrang, und ist sie leer,
       ist keine Miete bekannt - dann soll auch keine Stufe entstehen. */
    kaltmiete_cent: 0,
    /* Eine Stufe ohne lesbaren Betrag geht nicht mit: die Kaltmiete fehlt
       dann, sie ist nicht 0 (ADR 0318, Punkt 6, #744). Bis zum 2026-10-08
       wurde daraus eine echte Stufe mit 0. Eine getippte 0 bleibt 0. */
    kaltmieten: m.kaltmieten
      .filter((s) => belegt("kaltmieten", s) && centAus(s.a) !== null)
      .map((s) => ({
        gueltig_ab: s.gueltig_ab || m.beginn,
        betrag_cent: centAus(s.a) as number,
        sonstige_miete_cent: 0,
      })),
    /* Immer mitgeschickt, auch leer: `ersetzeMietverhaeltnisse` legt die
       Mietverhaeltnisse beim Speichern neu an, und eine Liste, die hier fehlt,
       ist danach weg. Eine Sache ohne Art faellt still heraus - sie entsteht
       beim Hinzufuegen und haelt das Absenden vorher an, sobald etwas an ihr
       steht. Der Betrag nennt den Stichtag seiner Stufe, wie die Stufe selbst
       ihn schickt. */
    mietsachen: m.mietsachen
      .filter((sa) => sa.art_code !== "")
      .filter((sa) => !(sa.ausVermerk && ohneBetrag(Object.values(sa.betraege))))
      .map((sa) => ({
        art_code: sa.art_code,
        bezeichnung: sa.bezeichnung.trim().slice(0, 120) || null,
        /* Immer mit: fehlt sie, behielte der Server die alte; leer loescht. */
        nummer: sa.nummer.trim() || null,
        betraege: betraegeJeStufe(m, sa),
      })),
    /* Leer heisst 0 - der Vertrag kennt kein "unbekannt" fuer die Kaution. */
    kaution_cent: centAus(m.kaution) ?? 0,
    vorauszahlungen: m.vorauszahlungen
      .filter((s) => belegt("vorauszahlungen", s))
      .map((s) => ({
        gueltig_ab: s.gueltig_ab || m.beginn,
        betriebskosten_cent: centAus(s.a) ?? 0,
        heizkosten_cent: centAus(s.b) ?? 0,
      })),
    ...(m.garageEndetMit !== undefined ? { garage_endet_mit: m.garageEndetMit } : {}),
    personenzahlen: m.personenzahlen
      .filter((s) => belegt("personenzahlen", s))
      .map((s) => ({ gueltig_ab: s.gueltig_ab || m.beginn, personen_hundertstel: personenHundertstel(s.a) ?? 0 })),
  };
}
