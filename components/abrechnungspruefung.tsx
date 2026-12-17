"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { mitRueckziel } from "@/app/rueckziel";
import { ArtWahl, BestaetigteArt, useArtAendern } from "./artwahl";
import { Karte, Abschnitt, Hinweis } from "./schale";
import { Iconknopf, Knopf, Textknopf, Textverweis } from "./knopf";
import { DateienDesDokuments } from "./dokument-dateien";
import { Satzsprung, Sprungliste, type Sprungziel } from "./sprung";
import { Dateiname, Umbenennen } from "./dokumentname";
import { AbgleichAbsender, archiviertSatz } from "./abgleich-absender";
import { Grundsatz, Infohinweis, Klarhaken, Klarzeile, Lesezeile } from "./klarzeile";
import { Statusmarke } from "./status";
import { IconDreieck, IconStift } from "./icons";
import { Rueckfrage } from "./rueckfrage";
import { mitteilen } from "./mitteilung";
import { Rueckfragen } from "./rueckfragen";
import { VorauszahlungsaenderungAbschnitt } from "./vorauszahlungsaenderung";
import { DieselbeDateiHinweis } from "./dieselbe-datei";
import { NochEinmalLesen, lesefehlerText } from "./noch-einmal-lesen";
import { PersonenAusVertraegen } from "./personen-aus-vertraegen";
import { nenntBeide } from "./einheitshinweis";
import { Feld, Liste, PilleImFeld, PillenArt, RahmenRot } from "./feld";
import { Katalognamen, Kostenartwahl, gewaehlteNamen } from "./kostenartwahl";
import {
  Blattansicht,
  Befundzeile,
  useBlatt,
  zustandAus,
  formatiert,
  type Form,
  type Lesezustand,
  type Rahmen,
  type Wertezeile,
} from "./blattpruefer";
import {
  api,
  ApiFehler,
  DOKUMENTART_TEXT,
  UPLOADART_TEXT,
  geltendeArt,
  kostenart,
  type Abrechnungsvorschlag,
  type AbrechnungUebernahmeeingabe,
  type AbrechnungUebernommen,
  type Anschriftsmerkmal,
  type Beleg,
  type BelegUmbenannt,
  type Erkennung,
  type Objekt,
  type Positionsschluessel,
  type Rueckfragebeantwortet,
  type Rueckfragestand,
} from "@/app/anbindung";
import { anzahl, betrag, betragEur, centAus, datum, hundertstelAus } from "@/app/anbindung/format";
import { objektWahltext } from "@/app/texte/objektwahl";
import { einheitWahltext, mieterImZeitraum } from "@/app/texte/einheitwahl";
import { markeFuer, schluesselauswahl } from "./schluesselmarke";

/* ===========================================================================
   Der Pruefbildschirm fuer die eigene Betriebskostenabrechnung (ADR 0098).

   Dasselbe Muster wie beim Mietvertrag (components/pruefbildschirm.tsx): das
   Blatt links mit Rahmen, rechts was gelesen wurde, darunter das Uebernehmen.
   Die gemeinsamen Teile liegen in components/blattpruefer.tsx. Was hier
   anders ist:

   - Die Werte sind Kopfangaben plus eine Tabelle von Kostenarten, je Zeile
     mit einem gedeuteten Katalogeintrag und einem gedeuteten Schluessel. Beide
     sind vorbelegt und aenderbar. Seit ADR 0293 (2026-10-05) bestaetigt das
     Uebernehmen sie zugleich als Praxis des Hauses - die Bestaetigung ist die
     Handlung des Vermieters, die ADR 0097 verlangt, nur am Blatt statt auf
     einem eigenen Bildschirm. Wo die Deutung nicht eindeutig war (`*_mehrdeutig`), steht
     das Feld leer und die Zeile sagt es.
   - Die Felder tragen keine eigene Sicherheit, nur die des Blockes auf dem
     Blatt (`fundstellen`). Der Lesezustand kommt deshalb aus Wert und
     Fundstelle (`zustandAus`), nicht aus einem Feldobjekt.
   - Der Absender wird gezeigt und nicht gesperrt: bei den neun gemessenen
     Blaettern schreibt die Hausverwaltung fuer den Vermieter (ADR 0098,
     Offene Punkte). Weicht er vom Profil ab, sagt es ein Hinweis.
   - Die Wohnung ordnet der Vermieter selbst zu, ohne Vorschlag und ohne
     Vorauswahl (ADR 0092 sinngemaess; Issue #105 nennt es ausdruecklich eine
     Frage der Oberflaeche). "Noch nicht zuordnen" ist erlaubt. Der gelesene
     Text steht als Anhalt daneben.

   Aus einem uebernommenen Blatt entsteht nie eine Kostenzeile (ADR 0098) -
   dieselben Betraege liegen als Rechnung noch einmal vor.
   =========================================================================== */

/* Die Kopfangaben: welches Feld der Fundstellen, welche Beschriftung, wie
   formatiert, und welche Befunde daran haengen.

   Seit dem 2026-09-20 heissen Fundstelle und Befund ueberall gleich; die
   Zuordnung fuer den Abrechnungszeitraum (`abrechnungszeitraum_von` gegen
   `abrechnungszeitraum`) ist damit weggefallen. → Issue #116, ADR 0146

   **Was "prüfen" zeigt, laesst sich auch aendern** (ADR 0251, seit dem
   2026-10-03 auch hier). `eingabe` nennt die Form des Feldes, `feld` die
   Angabe des Vorschlags, die es beim Uebernehmen ersetzt. Bis dahin stand an
   "Fläche der Einheit" oder "Personen im Objekt" ein "prüfen", ohne dass
   sich dort etwas tun liess - Rueckmeldung des Projektinhabers. Ohne
   `eingabe` wird die Angabe nicht uebernommen (Absender, Anschrift, Einheit:
   Objekt und Einheit waehlt der Vermieter unter "Zuordnung") und zeigt
   deshalb keine Marke. Der Zeitraum hat zwei Felder und eine eigene Stelle
   (`kopffeld`).

   **Jede Angabe traegt einen Stift** (seit dem 2026-10-06, Rueckmeldung des
   Projektinhabers: "Alle Felder ... müssen mit einem Stift versehen und
   bearbeitbar sein"). Wo die Angabe nicht selbst uebernommen wird, fuehrt
   der Stift an die Stelle, an der sie entschieden wird (`ziel`): der
   Absender in die Frage nach dem Absender, Anschrift und Einheit in die
   Auswahl unter "Zuordnung". Die Miteigentumsanteile haben seitdem ein
   eigenes Feld. */
type Eingabeform = "datum" | "flaeche" | "personen" | "zahl" | "betrag" | "saldo" | "anteil";
type Kopfzeile = {
  schluessel: string;
  beschriftung: string;
  wert: (v: Abrechnungsvorschlag) => string | number | null;
  form: Form;
  befundfelder?: string[];
  fehltfelder?: string[];
  eingabe?: Eingabeform;
  feld?:
    | "erstellt_am" | "gesamtflaeche_hundertstel" | "bezugsgroesse_einheit_hundertstel" | "personen_gesamt_hundertstel" | "einheiten_gesamt"
    | "miteigentumsanteile_gesamt_zehntausendstel" | "miteigentumsanteil_einheit_zehntausendstel" | "vorauszahlung_cent" | "saldo_cent";
  /* Ohne `eingabe`: wohin der Stift fuehrt. */
  ziel?: "absender" | "objekt" | "einheit";
  info?: string;
  /* Allein auf der Breite beider Spalten. */
  breit?: boolean;
};

/* PLATZHALTER: Wortlaut offen, Meldungsdurchsicht (Lasse in #919). */
const PERSONEN_AUFS_JAHR =
  "Aufs Jahr gerechnet, wie in der Abrechnung: 3 Personen für 99 Tage stehen dort als 0,81.";

/* Die Reihenfolge ist die der Paare: je zwei stehen nebeneinander, wie auf
   dem Pruefbildschirm des Mietvertrags (`reihen`). */
const KOPFZEILEN: Kopfzeile[] = [
  { schluessel: "absender", beschriftung: "Absender", wert: (v) => v.absender, form: "text", befundfelder: ["absender"], fehltfelder: ["absender"], ziel: "absender" },
  {
    schluessel: "objekt_strasse",
    beschriftung: "Anschrift",
    wert: (v) => [`${v.objekt_strasse ?? ""} ${v.objekt_hausnummer ?? ""}`.trim(), `${v.objekt_plz ?? ""} ${v.objekt_ort ?? ""}`.trim()].filter(Boolean).join(", ") || null,
    form: "text",
    fehltfelder: ["objekt_strasse"],
    ziel: "objekt",
    info: "Zu welchem Objekt die Abrechnung gehört, wählen Sie unten unter „Zuordnung“.",
  },
  {
    schluessel: "einheit_bezeichnung", beschriftung: "Einheit laut Abrechnung", wert: (v) => v.einheit_bezeichnung, form: "text", ziel: "einheit",
    info: "Welche Einheit das ist, wählen Sie unten unter „Zuordnung“.",
  },
  { schluessel: "erstellt_am", beschriftung: "Erstellt am", wert: (v) => v.erstellt_am, form: "datum", eingabe: "datum", feld: "erstellt_am" },
  {
    schluessel: "abrechnungszeitraum",
    beschriftung: "Abrechnungszeitraum",
    wert: (v) => (v.zeitraum_von && v.zeitraum_bis ? `${datum(v.zeitraum_von)} – ${datum(v.zeitraum_bis)}` : v.zeitraum_von ?? v.zeitraum_bis),
    form: "text",
    befundfelder: ["abrechnungszeitraum"],
    breit: true,
  },
  /* Nur bei einem Mieterwechsel im Jahr, und nur sichtbar, wenn das Blatt
     einen nennt oder der Server ihn verlangt (`zeigeNutzung`). Leer heisst
     der ganze Abrechnungszeitraum. ADR 0272, Issue #632. */
  {
    schluessel: "nutzungszeitraum",
    beschriftung: "Nutzungszeitraum",
    wert: (v) => (v.nutzung_von && v.nutzung_bis ? `${datum(v.nutzung_von)} – ${datum(v.nutzung_bis)}` : v.nutzung_von ?? v.nutzung_bis ?? null),
    form: "text",
    befundfelder: ["nutzungszeitraum"],
    breit: true,
    info: "Nur bei einem Mieterwechsel im Abrechnungszeitraum: die Zeit, in der dieser Mieter die Einheit genutzt hat. Bleibt das Feld leer, gilt der ganze Abrechnungszeitraum.",
  },
  { schluessel: "gesamtflaeche", beschriftung: "Gesamtfläche des Objekts", wert: (v) => v.gesamtflaeche_hundertstel, form: "flaeche", befundfelder: ["gesamtflaeche"], eingabe: "flaeche", feld: "gesamtflaeche_hundertstel" },
  { schluessel: "bezugsgroesse_einheit", beschriftung: "Fläche der Einheit", wert: (v) => v.bezugsgroesse_einheit_hundertstel, form: "flaeche", befundfelder: ["bezugsgroesse_einheit"], eingabe: "flaeche", feld: "bezugsgroesse_einheit_hundertstel" },
  { schluessel: "personen_gesamt", beschriftung: "Personen im Objekt", wert: (v) => v.personen_gesamt_hundertstel, form: "personen", eingabe: "personen", feld: "personen_gesamt_hundertstel", info: PERSONEN_AUFS_JAHR },
  /* Die Personen der Einheit, wie die Zeilen nach Personen sie nennen,
     daneben (ADR 0335, Punkt 4, Issue #919): ohne sie sah die Summe des
     Hauses nach Koepfen aus. Beide sind aufs Jahr gerechnet. Nur zum Ansehen;
     die Personen der Einheit fragt die Abrechnung (ADR 0338). */
  { schluessel: "personen_einheit", beschriftung: "Personen der Einheit", wert: (v) => v.personen_einheit_hundertstel ?? null, form: "personen", info: PERSONEN_AUFS_JAHR },
  { schluessel: "einheiten_gesamt", beschriftung: "Einheiten im Objekt", wert: (v) => v.einheiten_gesamt, form: "zahl", eingabe: "zahl", feld: "einheiten_gesamt" },
  /* Die Miteigentumsanteile, nur wenn das Blatt welche nennt (ADR 0300,
     Issue #735). Am Objekt sind sie ein Vorschlag; seit dem 2026-10-06 lassen
     sie sich vor dem Uebernehmen berichtigen. */
  {
    schluessel: "miteigentumsanteile_gesamt", beschriftung: "Miteigentumsanteile im Objekt", wert: (v) => v.miteigentumsanteile_gesamt_zehntausendstel ?? null, form: "text",
    eingabe: "anteil", feld: "miteigentumsanteile_gesamt_zehntausendstel",
  },
  {
    schluessel: "miteigentumsanteil_einheit", beschriftung: "Miteigentumsanteil der Einheit", wert: (v) => v.miteigentumsanteil_einheit_zehntausendstel ?? null, form: "text",
    eingabe: "anteil", feld: "miteigentumsanteil_einheit_zehntausendstel",
  },
  { schluessel: "vorauszahlung", beschriftung: "Vorauszahlungen der Einheit", wert: (v) => v.vorauszahlung_cent, form: "betrag", befundfelder: ["vorauszahlung"], eingabe: "betrag", feld: "vorauszahlung_cent" },
  {
    schluessel: "saldo", beschriftung: "Nachzahlung oder Guthaben", wert: (v) => v.saldo_cent, form: "betrag", befundfelder: ["saldo"], eingabe: "saldo", feld: "saldo_cent",
    info: "Ein Guthaben des Mieters steht mit einem Minus davor.",
  },
];

/* Der Schluessel des Rahmens zu einem Feld einer Rueckfrage oder
   Pflichtangabe, oder null (#935). Die Rahmen heissen wie die Kopfzeilen;
   `objekt` ist die Anschrift (`objekt_strasse`), `einheit` die Einheit laut
   Abrechnung. `gesamtkosten` hat keine Kopfzeile, aber einen Rahmen, solange
   danach gefragt wird (`rahmen` in der Karte). */
export function stelleInAbrechnung(feld: string): string | null {
  if (feld === "objekt") return "objekt_strasse";
  if (feld === "einheit") return "einheit_bezeichnung";
  if (feld === "gesamtkosten") return "gesamtkosten";
  return KOPFZEILEN.some((z) => z.schluessel === feld) ? feld : null;
}

/* Ein Anteil in Zehntausendsteln, wie gelesen, als Text: 2.075.000 ist
   "207,5". Nur Schreibweise, kein Rechnen mit dem Wert. */
function anteilText(z: number | null | undefined): string | null {
  return z == null ? null : (z / 10000).toLocaleString("de-DE", { maximumFractionDigits: 4 });
}

/* Ein Kopfwert in Worten: wie `formatiert`, nur der Anteil hat eine eigene
   Schreibweise. */
function kopfwertText(z: { form: Form; eingabe?: Eingabeform }, roh: string | number): string {
  return z.eingabe === "anteil" ? anteilText(Number(roh)) ?? "" : formatiert(z.form, roh);
}

/* Je zwei Angaben nebeneinander, eine breite allein. Wie `reihen` im
   Pruefbildschirm des Mietvertrags. */
function paare<T extends { breit?: boolean }>(zeilen: T[]): T[][] {
  const aus: T[][] = [];
  for (const z of zeilen) {
    const letzte = aus[aus.length - 1];
    if (!z.breit && letzte && letzte.length === 1 && !letzte[0].breit) letzte.push(z);
    else aus.push([z]);
  }
  return aus;
}

const ZAHL = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });

/* Der Text im Feld fuer einen gelesenen Wert: "435", "2.760,00",
   "-184,55", ein Datum als ISO fuer das Datumsfeld. */
export function eingabetext(form: Eingabeform, roh: string | number | null): string {
  if (roh === null || roh === "") return "";
  switch (form) {
    case "datum": return String(roh);
    case "flaeche":
    case "personen": return ZAHL.format(Number(roh) / 100);
    case "zahl": return String(roh);
    case "betrag":
    case "saldo": return betrag(Number(roh));
    case "anteil": return anteilText(Number(roh)) ?? "";
  }
}

/* Der Wert aus dem Text im Feld, in der Einheit des Vorschlags: Hundertstel,
   Cent, ganze Zahl oder ISO-Datum. Leer ist null und lesbar; was sich nicht
   lesen laesst, ist `lesbar: false`. Nur Schreibweise, kein Rechnen - der
   Server prueft den Wert noch einmal. */
export function eingabewert(form: Eingabeform, text: string): { wert: string | number | null; lesbar: boolean } {
  const t = text.trim();
  if (!t) return { wert: null, lesbar: true };
  const unlesbar = { wert: null, lesbar: false };
  switch (form) {
    case "datum":
      return /^\d{4}-\d{2}-\d{2}$/.test(t) ? { wert: t, lesbar: true } : unlesbar;
    case "flaeche":
    case "personen": {
      const h = hundertstelAus(t.replace(/m²|m2/g, "").replace(/\./g, ""));
      return h === null ? unlesbar : { wert: h, lesbar: true };
    }
    case "zahl":
      return /^\d+$/.test(t) ? { wert: Number(t), lesbar: true } : unlesbar;
    case "betrag": {
      const c = centAus(t);
      return c === null ? unlesbar : { wert: c, lesbar: true };
    }
    case "saldo": {
      /* Ein Guthaben traegt ein Minus, wie in der Abrechnung. */
      const minus = /^[-−]/.test(t);
      const c = centAus(t.replace(/^[-−]\s*/, ""));
      return c === null ? unlesbar : { wert: minus ? -c : c, lesbar: true };
    }
    case "anteil": {
      /* Zehntausendstel: "207,5" ist 2.075.000. Punkte sind Tausender. */
      const a = t.replace(/\./g, "");
      if (!/^\d+(,\d{1,4})?$/.test(a)) return unlesbar;
      const [ganz, dez = ""] = a.split(",");
      return { wert: Number(ganz) * 10000 + Number((dez + "0000").slice(0, 4)), lesbar: true };
    }
  }
}

/* Was in der Abrechnung zu einer Kostenart steht, ausser Name und Betrag:
   der Schluessel, wie er dort heisst, die Bezugsgroessen und der Betrag fuer
   das Objekt. Seit dem 2026-10-03 hinter dem Info-Knopf statt in bis zu fuenf
   Zeilen Kleingedrucktem unter jeder Kostenart - Rueckmeldung des
   Projektinhabers, "zu viel Text". */
export function kostendetails(p: Abrechnungsvorschlag["positionen"][number]): string | null {
  const teile: string[] = [];
  if (p.schluessel_text) {
    const bezug = p.bezugsgroesse_einheit_text
      ? ` (${p.bezugsgroesse_einheit_text}${p.bezugsgroesse_gesamt_text ? ` von ${p.bezugsgroesse_gesamt_text}` : ""})`
      : "";
    teile.push(`Laut Abrechnung: ${p.schluessel_text}${bezug}.`);
  }
  if (p.betrag_einheit_cent !== null) teile.push(`Anteil der Einheit ${betragEur(p.betrag_einheit_cent)}.`);
  if (p.betrag_einheit_cent !== null && p.gesamt_cent !== null) teile.push(`Gesamt für das Objekt ${betragEur(p.gesamt_cent)}.`);
  return teile.length ? teile.join(" ") : null;
}

/* Die Schluessel zur Auswahl, mit "nicht umlagefaehig" als achtem Wert wie im
   Enum. Auch der Praxis-Bildschirm (umlagepraxis.tsx) nimmt diese Liste. */
/* Seit ADR 0410 nach Art gruppiert (#1199). */
export const SCHLUESSELAUSWAHL: { wert: string; text: string; gruppe?: string }[] = schluesselauswahl();

/* Der Zweifel an der Art, wenn die zweite Pruefung die Datei nicht fuer eine
   eigene Abrechnung haelt. */
const ZWEIFEL_AN_DER_ART =
  "Eine zweite Prüfung hält die Datei nicht für eine eigene Abrechnung. Die Angaben können trotzdem stimmen; bitte sehen Sie in der Abrechnung nach.";

/* Ein Schluessel in Worten, wie in der Auswahl. */
export function schluesselText(wert: string): string {
  return SCHLUESSELAUSWAHL.find((s) => s.wert === wert)?.text ?? wert;
}

/* Eine uebernommene Abrechnung wieder oeffnen (ADR 0309, Issue #732): die
   Berichtigung steht beim Objekt unter Umlagepraxis, mit Kostenart,
   Schluessel und nachgetragenen Zeilen. Ohne Objekt gibt es dort nichts. */
function BerichtigenVerweis({ beleg }: { beleg: Beleg }) {
  if (!beleg.objekt_id) return null;
  return (
    <Textverweis href={`/objekte/${encodeURIComponent(beleg.objekt_id)}/umlagepraxis`} className="text-klein">
      Berichtigen
    </Textverweis>
  );
}

/* Was der Kopf der Karte sagt, bevor es um einzelne Felder geht. */
function Einordnung({ beleg, fehler, abgeloest, onArtGeaendert, zusammenfassung = null, aufgeklappt = false, onAufklappen }: {
  beleg: Beleg; fehler: string | null; abgeloest: number | null; onArtGeaendert: () => void | Promise<void>;
  /* Was auf der Abrechnung steht, als Satz vom Server (ADR 0279, Issue #656). */
  zusammenfassung?: Abrechnungsvorschlag["zusammenfassung"];
  /* Ob die zugeklappte Karte offen ist, und der Knopf dazu (ADR 0313). */
  aufgeklappt?: boolean;
  onAufklappen?: () => void;
}) {
  /* Uebernommen und von einer neueren Abrechnung derselben Einheit
     abgeloest (ADR 0271, Issue #633): fuer die Umlagepraxis zaehlt die
     neuere, hier ist nichts mehr zu tun. Ein Kasten statt zweier, die sich
     widersprechen. */
  /* Seit dem 2026-10-12 steht eine abgeloeste Karte zugeklappt, ob
     uebernommen oder nicht, mit „Gelesenes überprüfen“ wie die ohne Klick
     uebernommene (Issue #918, Notiz 38; Lasse, Frage L). Bis dahin stand
     sie absichtlich offen, und der Kasten ueber den Angaben sagte, dass hier
     nichts zu pruefen ist. */
  if (abgeloest !== null) {
    const uebernommenSchon = beleg.uebernahme === "ungeprueft" || beleg.vom_nutzer_geprueft;
    return (
      <Hinweis
        art={uebernommenSchon ? "erfolg" : "neutral"}
        titel={`Grundlage ist die Abrechnung ${abgeloest}`}
        className="mt-a3"
        aktion={onAufklappen ? (
          <Textknopf onClick={onAufklappen} className="text-klein">
            {aufgeklappt ? "Zuklappen" : "Gelesenes überprüfen"}
          </Textknopf>
        ) : undefined}
      >
        {uebernommenSchon
          ? "Diese Abrechnung ist übernommen. Für die Umlagepraxis zählt die neuere, prüfen müssen Sie diese hier nicht mehr."
          : "Für die Umlagepraxis zählt die neuere Abrechnung. Diese hier müssen Sie nicht prüfen; übernehmen können Sie sie trotzdem."}
      </Hinweis>
    );
  }
  /* Ohne Karte uebernommen, weil alles klar gelesen war. Seit ADR 0313
     wieder vorgesehen: die Karte steht zugeklappt, und die Schluessel
     bestaetigt der Vermieter in der Durchsicht der Abrechnung, nicht bei der
     Umlagepraxis. Dazu der Satz des Servers, was auf ihr steht (ADR 0279,
     Issue #656), und "Gelesenes überprüfen", das die Karte aufklappt. */
  if (beleg.uebernahme === "ungeprueft") {
    /* Der Server beginnt den Satz in diesem Fall mit "Alle Angaben wurden
       zuverlässig gelesen." (lib/vertrag.ts, `ohne_karte`); das sagt hier
       schon die Ueberschrift. */
    const satz = zusammenfassung?.satz.replace(/^Alle Angaben wurden zuverlässig gelesen\.\s*/, "").trim() || null;
    return (
      /* Seit dem 2026-10-04 eine Erfolgsmeldung statt eines gelben Kastens:
         wenn alles klar gelesen ist, gibt es nichts zu bestaetigen.
         Rueckmeldung des Projektinhabers. */
      <Hinweis
        art="erfolg"
        titel="Alles Wichtige ist klar gelesen"
        className="mt-a3"
        aktion={
          <span className="flex flex-wrap items-center gap-a3">
            {onAufklappen ? (
              <Textknopf onClick={onAufklappen} className="text-klein">
                {aufgeklappt ? "Zuklappen" : "Gelesenes überprüfen"}
              </Textknopf>
            ) : null}
            <BerichtigenVerweis beleg={beleg} />
          </span>
        }
      >
        {/* Hoechstens zwei Saetze (ADR 0307); der Satz des Servers hat schon
            zwei, der Hinweis zu den Schluesseln steht deshalb hinter dem
            Info-Knopf (ADR 0313, Punkt 2). */}
        {satz ?? "Die Abrechnung ist übernommen."}{" "}
        <Infohinweis
          beschriftung="Und die Verteilerschlüssel?"
          text="Die Verteilerschlüssel aus dieser Abrechnung sind vorbelegt. Sie bestätigen sie später in der Abrechnung, zusammen mit den übrigen."
        />
      </Hinweis>
    );
  }
  if (beleg.vom_nutzer_geprueft) {
    return (
      <Hinweis art="erfolg" titel="Übernommen" className="mt-a3" aktion={<BerichtigenVerweis beleg={beleg} />}>
        Diese Abrechnung ist übernommen, und ihre Verteilerschlüssel gelten als
        Umlagepraxis Ihres Objekts.
      </Hinweis>
    );
  }
  if (beleg.status === "abgelegt") {
    return (
      <Hinweis art="neutral" titel="Noch nicht gelesen" className="mt-a3">
        Gelesen wird, sobald Sie den Schritt „Abrechnung“ abgeschickt haben.
      </Hinweis>
    );
  }
  if (beleg.lesefehler) {
    return (
      /* Statt des Satzes vom Server, der technisch sein kann (#782, ADR
         0307): was der Vermieter tun kann. */
      <Hinweis art="fehler" titel="Die Abrechnung konnte nicht gelesen werden" className="mt-a3">
        {/* Bei einem Ausfall der Satz des Servers ohne Rat (#1321). */}
        {lesefehlerText(beleg.lesefehler, "Beim Lesen ist etwas schiefgegangen. Lesen Sie es noch einmal oder laden Sie die Datei neu hoch; hilft das nicht, entfernen Sie sie oben und tragen die Angaben selbst ein.")}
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
  /* Auch bei "sonstiges": die Einordnung hat nichts gefunden, und das ist
     kein Grund, das Dokument fuer eine Abrechnung zu halten. Bis zum
     2026-09-23 war es von der Rueckfrage ausgenommen, und ein Anschreiben zur
     Abrechnung kam so ohne Warnung durch (Issue #358). Weg kommt es mit
     "Diese Datei entfernen" am Fuss der Karte (ADR 0185). */
  /* Die geltende Art: eine bestaetigte geht der gelesenen vor (ADR 0234).
     An beiden Kaesten darunter entscheidet der Vermieter seit Issue #431
     selbst - doch seine Abrechnung, oder ein anderes Dokument. */
  const art = geltendeArt(beleg);
  if (art === "sonstiges" || art === "informationsblatt") {
    return (
      <Hinweis art="pruefen" titel="Ist das wirklich Ihre Abrechnung?" className="mt-a3">
        Hochgeladen unter „{UPLOADART_TEXT.betriebskostenabrechnung}“,{" "}
        {art === "informationsblatt"
          ? "gelesen als Informationsblatt, etwa ein Anschreiben."
          : "aber nicht als Abrechnung erkannt."}{" "}
        Gemeint ist hier die Abrechnung, die Sie selbst an einen Mieter geschickt haben,
        nicht ein Schreiben dazu. Gehört dieses Dokument nicht hierher, entfernen Sie es oben.
        <ArtWahl beleg={beleg} erwartet="eigene_abrechnung" onGeaendert={onArtGeaendert} />
      </Hinweis>
    );
  }
  if (art && art !== "eigene_abrechnung") {
    /* Der gemessene Verwechslungsfall ist die Messdienstabrechnung: sie
       sieht aehnlich aus, ist aber ein eingehender Beleg mit Kosten und
       gehoert zu den Rechnungen (ADR 0098). */
    return (
      <Hinweis art="pruefen" titel="Ist das wirklich Ihre Abrechnung?" className="mt-a3">
        Hochgeladen unter „{UPLOADART_TEXT.betriebskostenabrechnung}“, {beleg.bestaetigte_art ? "von Ihnen bestätigt als" : "gelesen als"}{" "}
        {DOKUMENTART_TEXT[art]}. Gemeint ist hier die Abrechnung, die Sie selbst an einen Mieter
        geschickt haben.
        <ArtWahl beleg={beleg} erwartet="eigene_abrechnung" onGeaendert={onArtGeaendert} />
      </Hinweis>
    );
  }
  if (fehler) {
    return (
      <Hinweis art="fehler" titel="Vorschlag nicht abrufbar" className="mt-a3">
        {fehler}
      </Hinweis>
    );
  }
  return null;
}

/* Eine Kostenart im Formular: die Wahl des Vermieters, vorbelegt aus der
   Lesung. Leer heisst: noch nicht gewaehlt. */
/* Zwei Auswahlen gleich, ohne Ruecksicht auf die Reihenfolge. */
function gleich(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

/* Die Kostenarten einer Zeile als Liste: eine Sammelzeile wie "Frisch- und
   Abwasser" traegt zwei (ADR 0215, Issue #442). Der Schluessel ist einer je
   Zeile und gilt fuer alle. */
type Positionsform = {
  kostenartCodes: string[];
  schluessel: string;
  /* Die Bezeichnung, wenn der Vermieter sie eingetragen hat - an einer
     Zeile ohne oder mit doppelter Bezeichnung (`namensfrage`), oder nach dem
     Stift. */
  text?: string;
  /* Der Betrag, wenn der Vermieter ihn nach dem Stift eingetragen hat, als
     Text im Feld (seit dem 2026-10-06). Er ersetzt den Betrag, der gross an
     der Zeile steht: den Anteil der Einheit, sonst den fuer das Objekt. */
  betrag?: string;
};

/* Welcher Betrag einer Zeile gross steht und mit dem Stift geaendert wird:
   der Anteil der Einheit, und nur wenn die Abrechnung keinen nennt, der fuer
   das ganze Objekt (Issue #356). */
export function betragsfeld(p: { betrag_einheit_cent: number | null; gesamt_cent: number | null }): "betrag_einheit_cent" | "gesamt_cent" {
  return p.betrag_einheit_cent === null && p.gesamt_cent !== null ? "gesamt_cent" : "betrag_einheit_cent";
}

/* Welche Zeilen keine oder eine doppelte Bezeichnung tragen. Der Server
   nimmt eine solche Abrechnung nicht an (`abrechnungsmaengel`: "die
   Bezeichnung fehlt", "steht in dieser Abrechnung zweimal"), und bis zum
   2026-10-04 liess sich die Bezeichnung am Bildschirm nicht aendern - wer
   das traf, kam nicht durch. Seitdem traegt eine solche Zeile ein Feld. */
export function namensfrage(texte: string[]): Set<number> {
  const aus = new Set<number>();
  const getrimmt = texte.map((t) => t.trim());
  getrimmt.forEach((t, i) => {
    if (t === "" || getrimmt.some((u, j) => j !== i && u === t)) aus.add(i);
  });
  return aus;
}

/* Was die Uebernahme aus der Karte braucht, ohne React (ADR 0216). Die
   Karte fuellt es aus ihrem Zustand, die Uebernahme ohne sie aus dem
   Vorschlag (`abrechnungOhneBlick`). So gibt es die Nutzlast nur einmal. */
export type Abrechnungsstand = {
  objektId: string;
  einheitId: string;
  von: string;
  bis: string;
  /* Leer, wenn die Abrechnung fuer den ganzen Zeitraum gilt (ADR 0272). */
  nutzungVon?: string;
  nutzungBis?: string;
  formular: Positionsform[];
  angesehen: boolean;
};

/* Was die Karte nach dem Uebernehmen ueber die Praxis meldet (ADR 0293). */
export type Praxisbestaetigung = {
  objektId: string;
  jahr: number;
  /* Zeilen, die nicht in die Praxis gingen, je ein Satz. */
  ausgelassen: string[];
  /* Der Satz, wenn das Bestaetigen selbst scheiterte. */
  praxisFehler: string | null;
};

/* Was fuer ein Haus schon als Praxis bestaetigt ist, je Kostenart: der
   Schluessel und das Jahr, ab dem er gilt (ADR 0293). Die naechste Karte
   desselben Hauses legt damit vor, wo die Lesung keinen Schluessel kennt, und
   zeigt, wo sie einem bestaetigten widerspricht. */
export type BekannteSchluessel = Readonly<Record<string, { schluessel: string; jahr: number }>>;

/* Der bestaetigte Schluessel einer Zeile, wenn sie genau eine Kostenart traegt. */
function bekannterSchluessel(codes: readonly string[], bekannt: BekannteSchluessel | undefined) {
  return codes.length === 1 ? bekannt?.[codes[0]] ?? null : null;
}

/* Das Formular der Zeilen, wie die Karte es vorbelegt: ein mehrdeutiger
   Katalogeintrag bleibt leer. Ein ungedeuteter Schluessel auch - ausser das
   Haus hat fuer diese Kostenart schon einen bestaetigten (ADR 0293). */
export function anfangsformular(v: Abrechnungsvorschlag | null, bekannt?: BekannteSchluessel): Positionsform[] {
  return (v?.positionen ?? []).map((p) => {
    const kostenartCodes = p.kostenart_mehrdeutig.length > 0 || p.kostenart_code === null ? [] : [p.kostenart_code];
    return {
      kostenartCodes,
      /* Laesst sich der Schluessel der Abrechnung in der App nicht abbilden
         (`schluessel_kennung`), belegt auch die Praxis nichts vor: die Wahl
         bleibt beim Vermieter (#941, ADR 0400). */
      schluessel: p.schluessel ?? (p.schluessel_kennung ? "" : bekannterSchluessel(kostenartCodes, bekannt)?.schluessel ?? ""),
    };
  });
}

/* Die Begruendung der Praxiszeilen, die mit dem Uebernehmen bestaetigt werden
   (ADR 0293). Kein Text, den jemand tippt: der Vermerk der Handlung. ADR 0099
   verlangt nur, dass sie nie leer ist. */
/* Die Umlagepraxis aus einer uebernommenen Karte (ADR 0293) bestaetigt seit
   #1178, Punkt 4 der Server im selben Aufruf und meldet sie als `praxis`.
   Bis zum 2026-10-22 bildete die Maske die Zeilen hier selbst
   (`praxisAusAbrechnung`) und schickte sie ein zweites Mal. Hier nur noch die
   Worte fuer das, was nicht in die Praxis ging. */
/* Warum eine Zeile nicht in die Praxis ging, kurz (ADR 0293, ADR 0400). Bis
   zum 2026-10-22 hiess jeder Grund ausser „ohne Einheit“ „doppelt“, auch
   `schluessel_nicht_moeglich`. PLATZHALTER. */
export const AUSGELASSEN_GRUND_TEXT: Record<"ohne_wohnung" | "doppelt" | "schluessel_nicht_moeglich", string> = {
  ohne_wohnung: "ohne Einheit",
  doppelt: "doppelt mit anderem Schlüssel",
  schluessel_nicht_moeglich: "Schlüssel noch nicht abbildbar",
};

export function ausgelassenSaetze(praxis: AbrechnungUebernommen["praxis"]): string[] {
  return (praxis?.ausgelassen ?? []).map((a) => `${a.kostenart_text.trim() || (kostenart(a.kostenart_code)?.bezeichnung ?? a.kostenart_code)}: ${AUSGELASSEN_GRUND_TEXT[a.grund]}.`);
}

export function abrechnungseingabe(v: Abrechnungsvorschlag, s: Abrechnungsstand): AbrechnungUebernahmeeingabe {
  const { formular } = s;
  return {
    /* Die Karte schickt wahr, die Uebernahme ohne sie falsch (ADR 0206,
       #390). Ausdruecklich, damit sie nicht bricht, wenn der Server die
       Angabe zur Pflicht macht. */
    angesehen: s.angesehen,
    objekt_id: s.objektId,
    einheit_id: s.einheitId || null,
    zeitraum_von: s.von,
    zeitraum_bis: s.bis,
    /* Beide oder keiner: eines allein weist der Server ab (ADR 0272). */
    ...(s.nutzungVon && s.nutzungBis ? { nutzung_von: s.nutzungVon, nutzung_bis: s.nutzungBis } : {}),
    gesamtflaeche_hundertstel: v.gesamtflaeche_hundertstel,
    personen_gesamt_hundertstel: v.personen_gesamt_hundertstel,
    einheiten_gesamt: v.einheiten_gesamt,
    bezugsgroesse_einheit_hundertstel: v.bezugsgroesse_einheit_hundertstel,
    /* Die Miteigentumsanteile, wie gelesen (ADR 0300, Issue #735). Bis zum
       2026-10-06 gingen sie ueber die Karte nicht mit und fielen still weg;
       nur der Weg ohne Karte speicherte sie. */
    miteigentumsanteile_gesamt_zehntausendstel: v.miteigentumsanteile_gesamt_zehntausendstel ?? null,
    miteigentumsanteil_einheit_zehntausendstel: v.miteigentumsanteil_einheit_zehntausendstel ?? null,
    vorauszahlung_cent: v.vorauszahlung_cent,
    saldo_cent: v.saldo_cent,
    versandt_am: v.erstellt_am,
    positionen: v.positionen.map((p, i) => {
      /* Ein eingetragener Betrag ersetzt den gelesenen; was sich nicht lesen
         laesst, haelt schon der Knopf an (`fehltJeFeld`). */
      const eingetragen = formular[i]?.betrag !== undefined ? eingabewert("saldo", formular[i]!.betrag!) : null;
      const neuerBetrag = eingetragen?.lesbar ? { [betragsfeld(p)]: eingetragen.wert as number | null } : {};
      return {
      kostenart_text: (formular[i]?.text ?? p.kostenart_text).trim(),
      /* Die Liste, und der einzelne Code bewusst leer: beides mit Wert
         zugleich weist der Server ab (ADR 0215). Eine leere Liste heisst
         keine Kostenart. */
      kostenart_code: null,
      kostenart_codes: formular[i]?.kostenartCodes ?? [],
      schluessel_text: p.schluessel_text,
      schluessel: (formular[i]?.schluessel || null) as Positionsschluessel | null,
      grundanteil_hundertstel: p.grundanteil_hundertstel,
      gesamt_cent: p.gesamt_cent,
      betrag_einheit_cent: p.betrag_einheit_cent,
      /* Beide, und getrennt. Bis zum 2026-09-21 ging eine von beiden
         hinaus - die der Wohnung, ersatzweise die des Hauses -, weil der
         Eingang nur ein Feld fuehrte. Damit stand in
         `eigene_abrechnung_position` einmal ein Zaehler und einmal ein
         Nenner, ohne Unterschied.

         "76,00 m2 von 435,00 m2" ist EINE Aussage, und die Haelfte davon
         ist keine halbe Aussage, sondern eine andere (ADR 0146). Seit
         Migration 0046 hat das Haus seine eigene Spalte, seit #255 kennt
         die Oberflaeche das Feld. Issue #113. */
      bezugsgroesse_text: p.bezugsgroesse_einheit_text,
      bezugsgroesse_gesamt_text: p.bezugsgroesse_gesamt_text,
      ...neuerBetrag,
      };
    }),
  };
}

/* Die Merkmale einer Anschrift beim Namen, fuer Abweichungen (ADR 0294). */
const ANSCHRIFTSMERKMAL_TEXT: Record<Anschriftsmerkmal, string> = {
  strasse: "Straße",
  hausnummer: "Hausnummer",
  plz: "Postleitzahl",
  ort: "Ort",
};

/* Nach der Uebernahme: der Vorschlag mit den gespeicherten Werten statt der
   gelesenen (Issue #621). Hat der Vermieter beim Uebernehmen die Flaeche
   von 76 auf 80,5 m² berichtigt, steht danach 80,5 da - das, womit gerechnet
   wird. Die Werte kommen vom Server (`gespeichert`); hier werden sie nur
   uebereinandergelegt, nichts wird gerechnet. Die Zeilen nimmt die Karte
   ganz aus dem Gespeicherten, in dessen Reihenfolge; was nur die Lesung
   kennt (Mehrdeutigkeit, Begruendungen), faellt nach der Uebernahme weg.
   Exportiert fuer den Test. */
export function mitGespeichertem(v: Abrechnungsvorschlag): Abrechnungsvorschlag {
  const g = v.gespeichert;
  if (!g) return v;
  return {
    ...v,
    objekt_id: g.objekt_id,
    zeitraum_von: g.zeitraum_von,
    zeitraum_bis: g.zeitraum_bis,
    nutzung_von: g.nutzung_von,
    nutzung_bis: g.nutzung_bis,
    gesamtflaeche_hundertstel: g.gesamtflaeche_hundertstel,
    personen_gesamt_hundertstel: g.personen_gesamt_hundertstel,
    einheiten_gesamt: g.einheiten_gesamt,
    bezugsgroesse_einheit_hundertstel: g.bezugsgroesse_einheit_hundertstel,
    miteigentumsanteile_gesamt_zehntausendstel: g.miteigentumsanteile_gesamt_zehntausendstel ?? v.miteigentumsanteile_gesamt_zehntausendstel ?? null,
    miteigentumsanteil_einheit_zehntausendstel: g.miteigentumsanteil_einheit_zehntausendstel ?? v.miteigentumsanteil_einheit_zehntausendstel ?? null,
    vorauszahlung_cent: g.vorauszahlung_cent,
    saldo_cent: g.saldo_cent,
    positionen: g.positionen.map((p) => ({
      kostenart_text: p.kostenart_text,
      kostenart_code: p.kostenart_codes.length === 1 ? p.kostenart_codes[0] : null,
      kostenart_mehrdeutig: [],
      kostenart_codes: p.kostenart_codes,
      kostenart_warum: null,
      schluessel_text: p.schluessel_text,
      schluessel: p.schluessel,
      schluessel_mehrdeutig: [],
      schluessel_warum: null,
      grundanteil_hundertstel: p.grundanteil_hundertstel,
      gesamt_cent: p.gesamt_cent,
      betrag_einheit_cent: p.betrag_einheit_cent,
      bezugsgroesse_gesamt_text: p.bezugsgroesse_gesamt_text,
      bezugsgroesse_einheit_text: p.bezugsgroesse_text,
    })),
  };
}

/* „prüfen“ steht auf diesem Bildschirm als Pille im Feld, wie in der
   Rechnungsmaske (Lasse, #1375, ADR 0409; Wahl Nico am 2026-10-30). */
export function Abrechnungspruefung(eigenschaften: Parameters<typeof AbrechnungspruefungInnen>[0]) {
  return (
    <PilleImFeld.Provider value={true}>
      <AbrechnungspruefungInnen {...eigenschaften} />
    </PilleImFeld.Provider>
  );
}

function AbrechnungspruefungInnen({
  beleg,
  vorschlag: gelesenerVorschlag,
  fehler,
  objekte,
  onObjekteGeaendert,
  onUebernommen,
  onEntfernt,
  onArchiviert,
  onArtGeaendert,
  onAbsenderBeantwortet,
  bekannt,
  imSeitenkopf = false,
}: {
  beleg: Beleg;
  /* Null, solange er laedt oder es keinen gibt. */
  vorschlag: Abrechnungsvorschlag | null;
  fehler: string | null;
  /* Die Haeuser im Bestand, fuer Haus und Wohnung beim Uebernehmen. Null: laden noch. */
  objekte: Objekt[] | null;
  /* Nach "Am Objekt berichtigen" (#729): der neue Bestand. */
  onObjekteGeaendert?: (objekte: Objekt[]) => void;
  /* Nach der Uebernahme, mit dem, was zur Praxis des Hauses zu sagen ist
     (ADR 0293). */
  onUebernommen: (u: AbrechnungUebernommen, praxis: Praxisbestaetigung) => void;
  /* Nach dem Entfernen des Blatts (Issue #359): die Seite laedt neu. */
  onEntfernt: () => void | Promise<void>;
  /* Nach „Gehört zu keinem meiner Objekte“ (ADR 0391, #942): die Abrechnung
     liegt im Archiv. Ohne eigene Angabe wie nach dem Entfernen. */
  onArchiviert?: () => void | Promise<void>;
  /* Nach dem Bestaetigen oder Zuruecknehmen der Art (ADR 0234). */
  onArtGeaendert?: () => void | Promise<void>;
  /* Nach der Rolle des Absenders (ADR 0389, #918): sie gilt fuer alle
     Abrechnungen dieses Absenders. Ohne eigene Angabe wie nach der Art. */
  onAbsenderBeantwortet?: () => void | Promise<void>;
  /* Die schon bestaetigte Praxis dieses Hauses (ADR 0293). */
  bekannt?: BekannteSchluessel;
  /* Die Seite eines Dokuments zeigt Name, Stift und Dateinamen schon im
     eigenen Kopf: dann laesst die Karte sie weg, statt sie direkt darunter
     ein zweites Mal zu zeigen (2026-10-07). Entfernen und Aufteilen bleiben. */
  imSeitenkopf?: boolean;
}) {
  /* Der gebildete Name (ADR 0113): "Betriebskostenabrechnung – Anschrift – Jahr". */
  /* Nach dem Umbenennen gilt der neue Name sofort, ohne die Seite neu zu
     laden (ADR 0277, #651). */
  const [umbenannt, setUmbenannt] = useState<BelegUmbenannt | null>(null);
  const name = umbenannt?.name ?? beleg.name;
  const namensstand = umbenannt
    ? { id: beleg.id, name_von_hand: umbenannt.name_von_hand, name_nach_regel: umbenannt.name_nach_regel }
    : beleg;
  const [aktiv, setAktiv] = useState<string | null>(null);
  const [seite, setSeite] = useState(1);
  const { blatt, blattfehler, neuLaden } = useBlatt(beleg.id, gelesenerVorschlag !== null);
  /* Uebernommen, mit oder ohne Karte: dann ist nichts mehr zu pruefen, und
     keine Zeile traegt Marke oder "Bestätigen". Der Stift fuehrt seit dem
     2026-11-02 zur Umlagepraxis (`stift`). */
  const uebernommen = beleg.vom_nutzer_geprueft || beleg.uebernahme === "ungeprueft";
  /* „Art ändern“ in der Kopfzeile (ADR 0483), auch in der Einrichtung. Nur
     bei einer als eigene Abrechnung geltenden Art: sonst steht die Wahl
     schon im Kasten „Ist das wirklich Ihre Abrechnung?“. */
  const artAendern = useArtAendern(beleg, () => (onArtGeaendert ?? onEntfernt)(), {
    aktiv: !uebernommen && geltendeArt(beleg) === "eigene_abrechnung",
  });
  const router = useRouter();
  const pfad = usePathname();
  /* Uebernommen leben die Werte in der Umlagepraxis des Objekts: dorthin
     fuehrt der Stift, mit Rueckweg hierher (ADR 0373). Bis zum 2026-11-02
     trug die Karte nach der Uebernahme gar keinen Stift, und nach
     „Gelesenes überprüfen“ liess sich nichts aendern (Testlauf, Notiz 15:
     „Füge überall den Stift hinzu im Prüfbildschirm“). */
  const zurPraxis = beleg.objekt_id
    ? () => router.push(mitRueckziel(`/objekte/${encodeURIComponent(beleg.objekt_id!)}/umlagepraxis`, pfad))
    : undefined;
  /* Ohne Klick uebernommen (ADR 0313, Issue #656): die Karte steht
     zugeklappt, bis der Vermieter "Gelesenes überprüfen" drueckt. Eine
     abgeloeste sagt ihr eigener Kasten. */
  const ohneKlick = beleg.uebernahme === "ungeprueft" && !beleg.vom_nutzer_geprueft;
  /* Abgeloest (ADR 0271): ebenso zugeklappt, uebernommen oder nicht (Issue
     #918, Notiz 38). Bis zum 2026-10-12 war sie hier ausgenommen. */
  const zuklappbar = ohneKlick || Boolean(gelesenerVorschlag?.abgeloest_durch_jahr);
  const [aufgeklappt, setAufgeklappt] = useState(false);
  const zugeklappt = zuklappbar && !aufgeklappt;
  /* Nach der Uebernahme zeigt die Karte das Gespeicherte (Issue #621). */
  const vorschlag = gelesenerVorschlag && uebernommen ? mitGespeichertem(gelesenerVorschlag) : gelesenerVorschlag;

  /* Gezielte Rueckfragen (ADR 0297, Issue #744). Der Vorschlag der
     Abrechnung traegt sie nicht, deshalb ein eigener Abruf. Bei hoechstens
     drei offenen Punkten zeigt die Karte nur diese Fragen; nach der letzten
     Antwort uebernimmt der Server sie selbst, und die Seite laedt neu. Kommt
     der Abruf nicht, bleibt es bei der Karte wie bisher. */
  const [rueckfragen, setRueckfragen] = useState<Rueckfragestand | null>(null);
  const [allesPruefen, setAllesPruefen] = useState(false);
  const mitVorschlag = vorschlag !== null;
  useEffect(() => {
    if (uebernommen || !mitVorschlag) return;
    let aktiv = true;
    api().rueckfragen(beleg.id)
      .then((r) => { if (aktiv) setRueckfragen(r.stand); })
      .catch(() => { /* Dann die Karte wie bisher. */ });
    return () => { aktiv = false; };
  }, [beleg.id, uebernommen, mitVorschlag]);
  async function nachRueckfrage(r: Rueckfragebeantwortet) {
    if (r.eigene_abrechnung?.uebernahme === "ungeprueft" || r.rueckfragen === null) {
      await (onArtGeaendert ?? onEntfernt)();
      return;
    }
    setRueckfragen(r.rueckfragen);
  }
  const fragenZeigen = !uebernommen && rueckfragen?.weg === "fragen" && !allesPruefen;
  /* Die Aenderung der Vorauszahlung aus dieser Abrechnung (ADR 0325, #865). */
  const aenderung = gelesenerVorschlag?.vorauszahlungsaenderung ?? null;

  /* Die Kostenarten als Formular, einmal aus dem Vorschlag vorbelegt. Ein
     mehrdeutiger Katalogeintrag oder ein ungedeuteter Schluessel bleibt leer. */
  const [positionen, setPositionen] = useState<Positionsform[] | null>(null);
  const formular: Positionsform[] = positionen ?? anfangsformular(vorschlag, bekannt);
  function aendere(i: number, teil: Partial<Positionsform>) {
    setPositionen(formular.map((f, j) => (j === i ? { ...f, ...teil } : f)));
  }

  /* Was der Vermieter an einer Angabe getan hat, je Schluessel: den Stift
     gedrueckt (`bearbeitet`). Wie auf dem Pruefbildschirm des Mietvertrags;
     die Kostenarten fuehren ihn unter `kostenart.N`. Bis zum 2026-10-04 gab
     es daneben `geprueft` fuer "Bestätigen" an der Zeile; seit ADR 0274
     bestaetigt das Uebernehmen alles auf einmal, seit ADR 0477 ohne
     Rueckfrage. */
  const [bearbeitet, setBearbeitet] = useState<ReadonlySet<string>>(new Set());
  function bearbeite(schluessel: string) {
    setBearbeitet((s) => new Set(s).add(schluessel));
  }
  /* Der Text in den Feldern der Kopfangaben, solange jemand getippt hat. */
  const [kopftext, setKopftext] = useState<Record<string, string>>({});

  /* Steht eine gewaehlte Kostenart schon an einer anderen Zeile dieses
     Dokuments? Ein Hinweis, keine Sperre: "Muell" und "Muellabfuhr" koennen
     beide richtig sein, es kann aber auch eine doppelt erfasste Rechnung sein
     (Issue #448). Der Betrag ist der, der an der anderen Zeile gross steht. */
  function schonVergeben(i: number): string | null {
    const eigene = formular[i]?.kostenartCodes ?? [];
    for (const code of eigene) {
      const j = formular.findIndex((f, k) => k !== i && f.kostenartCodes.includes(code));
      if (j < 0) continue;
      const andere = vorschlag?.positionen[j];
      const betrag = andere ? (andere.betrag_einheit_cent ?? andere.gesamt_cent) : null;
      return `${kostenart(code)?.bezeichnung ?? code} steht schon in Zeile ${j + 1} (‚${andere?.kostenart_text ?? ""}‘${betrag !== null ? `, ${betragEur(betrag)}` : ""}).`;
    }
    return null;
  }

  /* Der Ton am Rahmen aus dem Lesezustand, wie auf dem Pruefbildschirm des
     Mietvertrags. → ADR 0208

     Nur, solange der Wert noch der vorbelegte ist: wer eine Auswahl aendert,
     hat entschieden, und dann gilt die Ampel wie bei jedem Feld. Taupe heisst
     hier auch "noch zu waehlen" - ein mehrdeutiger Katalogeintrag oder ein
     ungedeuteter Schluessel stehen leer und mit taupe Rahmen da, bis gewaehlt
     ist. */
  function tonAus(zustand: Lesezustand, offen: boolean): "erfolg" | "pruefen" | undefined {
    if (offen) return "pruefen";
    if (zustand === "klar") return "erfolg";
    if (zustand === "schwach" || zustand === "ohne_aussage") return "pruefen";
    return undefined;
  }

  /* Uebernehmen: Haus vorbelegt aus dem Blatt (die Abrechnung wurde je Haus
     abgelegt), Wohnung ohne Vorauswahl, Zeitraum aus der Lesung. */
  const [objektId, setObjektId] = useState<string | null>(null);
  /* Die gewaehlte Einheit; null heisst, der Vermieter hat nicht gewaehlt.
     Dann gilt eine sicher erkannte Einheit (#740, ADR 0294), sonst keine. */
  const [einheitGesetzt, setEinheitId] = useState<string | null>(null);
  const [zeitraum, setZeitraum] = useState<{ von: string; bis: string } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [fehlerUebernahme, setFehlerUebernahme] = useState<string | null>(null);
  const [maengel, setMaengel] = useState<string[]>([]);
  const [versucht, setVersucht] = useState(false);

  /* Die Erkennung des Objekts aus der gelesenen Anschrift (ADR 0294, #729).
     Null, wenn am Dokument ein Objekt steht. Nach "Am Objekt berichtigen"
     gilt die neue, die der Server mitschickt. */
  const [erkennungNeu, setErkennungNeu] = useState<Erkennung | null>(null);
  const erkennung = erkennungNeu ?? vorschlag?.objekt_erkennung ?? null;
  /* Vorbelegt wird nur bei "sicher" (ADR 0294, Punkt 2). Vorher endete die
     Kette in "": eine Abrechnung aus der Einrichtung hat kein Objekt am
     Dokument (ADR 0204), und die Liste zeigte trotzdem das erste Objekt,
     als waere es gewaehlt (Testlauf 2026-10-05, Notiz 4). */
  const vorbelegt = erkennung?.antwort === "sicher" ? erkennung.kandidat : null;
  const hausId = objektId ?? vorschlag?.objekt_id ?? beleg.objekt_id ?? vorbelegt ?? "";
  /* Der Vermieter hat zur Zuordnung etwas entschieden: eine Einheit gewaehlt
     oder das Objekt selbst ausgewaehlt. Dann ist der Hinweis zur Erkennung
     beantwortet und geht weg (Rueckmeldung Nico, 2026-10-07: „Straße bis auf
     einen Buchstaben gleich“ stand auch noch da, als Objekt und Einheit
     gewaehlt waren). Dasselbe Objekt noch einmal zu waehlen loest in einer
     Auswahlliste nichts aus - ohne die Einheit gaebe es keinen Weg, die
     Vorbelegung zu bestaetigen.

     Ausnahme: wird `Am Objekt berichtigen` angeboten (Postleitzahl oder Ort
     weichen ab), bleibt er stehen. Sonst verschwaende mit ihm der einzige
     Hinweis darauf, dass die Anschrift am Objekt falsch sein kann. */
  const zuordnungEntschieden = hausId !== "" && (objektId !== null || (einheitGesetzt ?? "") !== "")
    && !(erkennung?.berichtigen && erkennung.kandidat === hausId);
  const haus = (objekte ?? []).find((o) => o.id === hausId) ?? null;
  /* Die Erkennung der Einheit aus der gelesenen Bezeichnung (#740): sicher
     vorgewaehlt, vermutet mit einem Klick, mehrere oben in der Auswahl. Nur,
     solange die Einheit zum gewaehlten Objekt gehoert. */
  const einheitErkennung = vorschlag?.einheit_erkennung ?? null;
  const imHaus = (id: string | null) => id !== null && (haus?.einheiten ?? []).some((e) => e.id === id);
  const einheitSicher = einheitErkennung?.antwort === "sicher" && imHaus(einheitErkennung.kandidat) ? einheitErkennung.kandidat : null;
  const einheitVermutet = einheitErkennung?.antwort === "nicht_sicher" && imHaus(einheitErkennung.kandidat) ? einheitErkennung.kandidat : null;
  const einheitKandidaten = einheitErkennung?.antwort === "mehrere" ? einheitErkennung.kandidaten : einheitVermutet ? [einheitVermutet] : [];
  const einheitId = einheitGesetzt ?? einheitSicher ?? "";
  const objektName = (id: string) => {
    const o = (objekte ?? []).find((x) => x.id === id);
    return o ? objektWahltext(o, objekte ?? [], true) : "ein Objekt, das nicht mehr im Bestand ist";
  };

  /* "Am Objekt berichtigen": erst beide Werte zeigen, dann auf Zuruf
     absenden - das Angebot kommt auch bei einer ganz anderen Stadt. Nur ueber
     `objektAnschriftBerichtigen`, nie ueber `objektSpeichern`, das das ganze
     Objekt samt Einheiten ersetzt (Lasse, 2026-10-06, an #746). */
  const [berichtigenFrage, setBerichtigenFrage] = useState(false);
  const [berichtigenLaeuft, setBerichtigenLaeuft] = useState(false);
  const [berichtigenFehler, setBerichtigenFehler] = useState<string | null>(null);
  const [berichtigtSatz, setBerichtigtSatz] = useState<string | null>(null);
  async function amObjektBerichtigen(kandidat: string) {
    setBerichtigenLaeuft(true);
    setBerichtigenFehler(null);
    try {
      const r = await api().objektAnschriftBerichtigen(kandidat, beleg.id);
      onObjekteGeaendert?.(await api().objekteLaden());
      setErkennungNeu(r.erkennung);
      setObjektId(r.erkennung?.antwort === "sicher" ? null : kandidat);
      setEinheitId("");
      setBerichtigenFrage(false);
      setBerichtigtSatz(`${r.berichtigt.map((f) => ANSCHRIFTSMERKMAL_TEXT[f]).join(" und ")} am Objekt berichtigt.`);
    } catch (f) {
      setBerichtigenFehler(f instanceof ApiFehler ? f.message : "Die Anschrift am Objekt konnte nicht berichtigt werden.");
    } finally {
      setBerichtigenLaeuft(false);
    }
  }
  const von = zeitraum?.von ?? vorschlag?.zeitraum_von ?? "";
  const bis = zeitraum?.bis ?? vorschlag?.zeitraum_bis ?? "";

  /* Der Nutzungszeitraum (ADR 0272, Issue #632). Die Zeile steht da, wenn
     das Blatt einen nennt, wenn jemand einen eingetragen hat, oder nachdem
     der Server mit `ueberschneidung` geantwortet hat: dann liegt fuer diese
     Einheit schon eine Abrechnung vor, und die zweite gilt fuer einen
     anderen Mieter oder ist eine berichtigte Fassung. */
  const [nutzung, setNutzung] = useState<{ von: string; bis: string } | null>(null);
  const [nutzungGefragt, setNutzungGefragt] = useState(false);
  const nutzungVon = nutzung?.von ?? vorschlag?.nutzung_von ?? "";
  const nutzungBis = nutzung?.bis ?? vorschlag?.nutzung_bis ?? "";
  const zeigeNutzung = Boolean(vorschlag?.nutzung_von || vorschlag?.nutzung_bis) || nutzungGefragt || nutzung !== null;

  /* Der Absender ist nicht der Profilname (ADR 0098). Seit dem 2026-10-03
     fragt ein Fenster in der Mitte, statt dass ein Kasten ueber der Karte
     steht - wie beim Vermieter des Mietvertrags (ADR 0251). Es geht von
     selbst auf, einmal je Abrechnung und Sitzung; die Zeile "Absender"
     fuehrt mit "Klären" zurueck. Die Rolle des Absenders speichert der
     Server in der Liste bekannter Namen, fuer alle Abrechnungen dieses
     Absenders, und meldet sie als `absender_geklaert` zurueck (Issue #622,
     ADR 0389, #918). */
  const absenderFrage = vorschlag?.absender_wie_profil === false && !uebernommen && Boolean(vorschlag?.absender);
  const absenderSchluessel = `hausverwaltung.abgleich.absender.${beleg.id}`;
  const [absenderGesehen, setAbsenderGesehen] = useState(() => {
    try {
      return window.sessionStorage.getItem(absenderSchluessel) !== null;
    } catch {
      return false;
    }
  });
  const [absenderAuf, setAbsenderAuf] = useState(false);
  const absenderBefund = vorschlag?.befunde.find((b) => b.art === "abrechnung_anderer_absender") ?? null;
  const [absenderGeklaertHier, setAbsenderGeklaert] = useState(false);
  const absenderGeklaert = absenderGeklaertHier || vorschlag?.absender_geklaert === true;
  const absenderOffen = absenderAuf || (absenderFrage && !absenderGesehen && !absenderGeklaert);
  function absenderSchliessen() {
    try {
      window.sessionStorage.setItem(absenderSchluessel, "gesehen");
    } catch {
      /* Dann kommt es beim naechsten Laden wieder. */
    }
    setAbsenderGesehen(true);
    setAbsenderAuf(false);
  }

  /* "Personen im Objekt" nur, wenn danach verteilt wird (Lasse, 2026-10-05
     an #731; ADR 0305): eine Zeile mit dem Schluessel Personen, oder die
     Abrechnung nennt selbst eine Zahl, oder der Vermieter hat eine
     eingetragen. Vorher stand die Zeile immer da, auch bei einer Abrechnung
     ganz nach Miteigentumsanteilen wie im Testlauf vom 2026-10-05. */
  const zeigePersonen = formular.some((f) => f?.schluessel === "personen")
    || (vorschlag?.personen_gesamt_hundertstel ?? null) !== null
    || kopftext.personen_gesamt !== undefined;
  /* Der Vorschlag aus den Vertraegen gilt fuer das Objekt, fuer das der
     Server ihn gebildet hat. Waehlt der Vermieter ein anderes, passt er
     nicht mehr und steht nicht da. */
  const personenAusVertraegen = vorschlag?.personen_aus_vertraegen?.objekt_id === hausId
    ? vorschlag.personen_aus_vertraegen
    : null;

  /* Die Zeilen rechts: Kopfangaben, aus den Fundstellen mit Zustand. */
  const kopfzeilen: (Wertezeile & { z: Kopfzeile; breit?: boolean })[] = vorschlag
    ? KOPFZEILEN
      .filter((z) => z.schluessel !== "nutzungszeitraum" || zeigeNutzung)
      .filter((z) => z.schluessel !== "personen_gesamt" || zeigePersonen)
      .filter((z) => z.schluessel !== "personen_einheit" || z.wert(vorschlag) !== null)
      .filter((z) => !z.schluessel.startsWith("miteigentumsanteil") || z.wert(vorschlag) !== null)
      .map((z) => {
        const roh = z.wert(vorschlag);
        const fundstelle = vorschlag.fundstellen[z.schluessel] ?? null;
        const fehlt = vorschlag.fehlend.find((f) => (z.fehltfelder ?? [z.schluessel]).includes(f.feld))?.wozu ?? null;
        return {
          z,
          breit: z.breit,
          schluessel: z.schluessel,
          beschriftung: z.beschriftung,
          wert: roh === null || roh === "" ? null : kopfwertText(z, roh),
          zustand: zustandAus(roh, fundstelle),
          sicherheit: fundstelle?.sicherheit ?? null,
          fehlt,
          fundstelle,
          befunde: vorschlag.befunde.filter((b) => z.befundfelder?.includes(b.feld)),
        };
      })
    : [];

  /* Ein Hinweis ohne eigene Zeile - etwa zur Summe der Kostenarten - steht
     an dem Abschnitt, zu dem er gehoert, und nicht in einer Sammelliste am
     Fuss der Karte (ADR 0251). */
  const zugeordnet = (feld: string) =>
    KOPFZEILEN.some((z) => z.befundfelder?.includes(feld)) || /^kostenart\.\d+$/.test(feld);
  const kostenartenBefunde = (vorschlag?.befunde ?? []).filter((b) => b.feld === "kostenarten");
  const freieBefunde = (vorschlag?.befunde ?? []).filter((b) => b.feld !== "kostenarten" && !zugeordnet(b.feld));

  /* Die Rahmen: je Kopfzeile und je Kostenart eine Stelle auf dem Blatt. */
  const rahmen: Rahmen[] = vorschlag
    ? [
        ...kopfzeilen.filter((z) => z.fundstelle).map((z) => ({ schluessel: z.schluessel, beschriftung: z.beschriftung, seite: z.fundstelle!.seite, kasten: z.fundstelle!.kasten, zustand: z.zustand })),
        ...vorschlag.positionen.flatMap((p, i) => {
          const f = vorschlag.fundstellen[`kostenart.${i + 1}`];
          return f ? [{ schluessel: `kostenart.${i + 1}`, beschriftung: p.kostenart_text, seite: f.seite, kasten: f.kasten, zustand: zustandAus(p.kostenart_text, f) }] : [];
        }),
        /* Die Gesamtkosten der Einheit haben keine Kopfzeile. Ihr Rahmen
           steht nur, solange eine Rueckfrage nach ihnen dasteht (#935,
           Notiz 8a): sonst laege auf dem Blatt ein Rahmen ohne Zeile. */
        ...(fragenZeigen && vorschlag.fundstellen.gesamtkosten && rueckfragen?.rueckfragen.some((f) => f.feld === "gesamtkosten")
          ? [{
              schluessel: "gesamtkosten", beschriftung: "Gesamtkosten der Einheit",
              seite: vorschlag.fundstellen.gesamtkosten.seite, kasten: vorschlag.fundstellen.gesamtkosten.kasten,
              zustand: zustandAus(vorschlag.gesamtkosten_cent ?? null, vorschlag.fundstellen.gesamtkosten),
            }]
          : []),
        /* Die Aenderung der Vorauszahlung und der Tag, ab dem sie gilt
           (#1530), nur solange ihr Abschnitt dasteht. Ohne eigene Aussage:
           geprueft wird sie in ihrem Abschnitt, nicht als Zeile. */
        ...(!uebernommen && aenderung
          ? ([["vorauszahlungsaenderung", "Änderung der Vorauszahlung"], ["vorauszahlungsaenderung.gilt_ab", "Neue Vorauszahlung gilt ab"]] as const)
            .flatMap(([schluessel, beschriftung]) => {
              const f = vorschlag.fundstellen[schluessel];
              return f ? [{ schluessel, beschriftung, seite: f.seite, kasten: f.kasten, zustand: "ohne_aussage" as const }] : [];
            })
          : []),
      ]
    : [];

  function waehle(schluessel: string | null) {
    setAktiv(schluessel);
    const r = rahmen.find((x) => x.schluessel === schluessel);
    if (r && r.seite !== seite) setSeite(r.seite);
  }
  /* Der Rahmen zu einem Feld, nur wenn das Blatt ihn hat (#935). */
  const stelleDa = (feld: string) => {
    const s = stelleInAbrechnung(feld);
    return s !== null && rahmen.some((r) => r.schluessel === s) ? s : null;
  };

  /* --- Kopfangaben: Wert, Aenderung, fertig oder offen ------------------ */

  const istZeitraum = (z: Kopfzeile) => z.schluessel === "abrechnungszeitraum";
  const istNutzung = (z: Kopfzeile) => z.schluessel === "nutzungszeitraum";
  const hatFeld = (z: Kopfzeile) => Boolean(z.eingabe) || istZeitraum(z) || istNutzung(z);
  function textDer(z: Kopfzeile): string {
    return kopftext[z.schluessel] ?? eingabetext(z.eingabe!, vorschlag ? z.wert(vorschlag) : null);
  }
  function geaendert(z: Kopfzeile): boolean {
    if (istZeitraum(z)) return zeitraum !== null && (von !== (vorschlag?.zeitraum_von ?? "") || bis !== (vorschlag?.zeitraum_bis ?? ""));
    if (istNutzung(z)) return nutzung !== null && (nutzungVon !== (vorschlag?.nutzung_von ?? "") || nutzungBis !== (vorschlag?.nutzung_bis ?? ""));
    if (!z.eingabe || kopftext[z.schluessel] === undefined) return false;
    return kopftext[z.schluessel] !== eingabetext(z.eingabe, vorschlag ? z.wert(vorschlag) : null);
  }
  /* Was die Zeile gerade zeigt: der eingetragene Wert, sonst der gelesene. */
  function anzeige(k: (typeof kopfzeilen)[number]): string | null {
    const { z } = k;
    if (istZeitraum(z)) return von && bis ? `${datum(von)} – ${datum(bis)}` : von ? datum(von) : bis ? datum(bis) : null;
    if (istNutzung(z)) return nutzungVon && nutzungBis ? `${datum(nutzungVon)} – ${datum(nutzungBis)}` : nutzungVon ? datum(nutzungVon) : nutzungBis ? datum(nutzungBis) : null;
    if (!z.eingabe) return k.wert;
    const { wert, lesbar } = eingabewert(z.eingabe, textDer(z));
    if (!lesbar) return textDer(z);
    return wert === null ? null : kopfwertText(z, wert);
  }
  /* **Zwei Arten von Markierung auf der Pruefseite** (Issue #744), wie beim
     Mietvertrag: was der Server bei `weg: 'pruefseite'` in `felder` nennt,
     steht mit "prüfen" da; was nur unsicher gelesen ist, mit der grauen
     Marke "unsicher gelesen", als Hinweis, der nichts aufhaelt. Die Anschrift
     heisst am Server `objekt`. Ohne `felder` bleibt alles wie bisher. */
  const serverOffen = rueckfragen?.weg === "pruefseite" ? new Set(rueckfragen.felder) : null;
  function kopfVomServerOffen(k: (typeof kopfzeilen)[number]): boolean {
    return serverOffen !== null && (serverOffen.has(k.z.schluessel) || (k.z.schluessel === "objekt_strasse" && serverOffen.has("objekt")));
  }
  function kopfNurUnsicher(k: (typeof kopfzeilen)[number]): boolean {
    return serverOffen !== null && !uebernommen && !kopfVomServerOffen(k) && (k.zustand === "schwach" || k.zustand === "ohne_aussage")
      && k.wert !== null && k.befunde.length === 0 && !geaendert(k.z) && !bearbeitet.has(k.schluessel);
  }
  /* Eine Kostenzeile ist nur unsicher gelesen, wenn sonst alles stimmt:
     gedeutet, ohne Hinweis, Schluessel gewaehlt. Der Server nennt Zeilen nie
     in `felder`. */
  function zeileNurUnsicher(zustand: Lesezustand, sonstFertig: boolean): boolean {
    return serverOffen !== null && !uebernommen && (zustand === "schwach" || zustand === "ohne_aussage") && sonstFertig;
  }

  /* Fertig ist eine Angabe, wenn sie klar gelesen, unveraendert und ohne
     Hinweis ist - oder bestaetigt. Dieselbe Regel wie `istKlar` auf dem
     Pruefbildschirm des Mietvertrags (ADR 0251, Regel 1 und 3). */
  function kopfKlar(k: (typeof kopfzeilen)[number]): boolean {
    if (uebernommen) return true;
    if (kopfVomServerOffen(k)) return false;
    if (k.z.schluessel === "absender" && absenderFrage && !absenderGeklaert) return false;
    if (k.z.schluessel === "absender" && absenderGeklaert) return true;
    return k.zustand === "klar" && k.wert !== null && k.befunde.length === 0 && !bearbeitet.has(k.schluessel) && !geaendert(k.z);
  }
  function kopfTon(k: (typeof kopfzeilen)[number]): "erfolg" | "pruefen" | undefined {
    if (geaendert(k.z)) return undefined;
    if (kopfVomServerOffen(k)) return "pruefen";
    if (kopfNurUnsicher(k)) return undefined;
    /* Nicht gefunden und leer: die Pille „nicht gefunden“ im Feld (#1375),
       wie in der Rechnungsmaske; bis dahin sagte es die Marke darunter. */
    if (k.zustand === "nicht_gefunden" && k.wert === null && kopfMarke(k)) return "pruefen";
    return tonAus(k.zustand, k.befunde.length > 0);
  }
  /* Ob unter der Zeile eine Marke steht: ein Hinweis, oder nicht klar. */
  function kopfMarke(k: (typeof kopfzeilen)[number]): boolean {
    /* Ein leerer Nutzungszeitraum ist kein Mangel: leer heisst der ganze
       Abrechnungszeitraum. */
    if (kopfVomServerOffen(k)) return true;
    if (istNutzung(k.z) && k.wert === null) return k.befunde.length > 0;
    return k.befunde.length > 0 || k.zustand !== "klar";
  }

  /* Der Stift an einer Angabe, die nicht selbst uebernommen wird: er fuehrt
     dorthin, wo sie entschieden wird. Die Einheit laesst sich erst waehlen,
     wenn ein Objekt gewaehlt ist; bis dahin fuehrt er zum Objekt. */
  function springe(ziel: NonNullable<Kopfzeile["ziel"]>) {
    if (ziel === "absender") {
      setAbsenderAuf(true);
      return;
    }
    const name = ziel === "einheit" && haus ? `einheit-${beleg.id}` : `objekt-${beleg.id}`;
    const el = document.querySelector<HTMLSelectElement>(`select[name="${name}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  }
  /* Was der Stift einer Zeile tut, oder nichts: nach der Uebernahme ist
     nichts mehr zu aendern, und ohne Absender gibt es nichts zu klaeren. */
  function stift(k: (typeof kopfzeilen)[number]): (() => void) | undefined {
    const { z } = k;
    if (uebernommen) return zurPraxis;
    if (hatFeld(z)) return () => bearbeite(k.schluessel);
    if (z.ziel === "absender" && !vorschlag?.absender) return undefined;
    return z.ziel ? () => springe(z.ziel!) : undefined;
  }

  function kopffeld(k: (typeof kopfzeilen)[number]) {
    const { z } = k;
    if (istZeitraum(z)) {
      return (
        <div className="grid gap-a3 tablet:grid-cols-2">
          {/* Solange niemand getippt hat (`zeitraum` null), traegt der
              Rahmen den Lesezustand der Kopfzeile. → ADR 0208 */}
          <Feld beschriftung="Abrechnungszeitraum von" pflicht name={`zeitraum-von-${beleg.id}`} type="date" value={von}
            ton={kopfTon(k)}
            onChange={(e) => setZeitraum({ von: e.target.value, bis })} />
          {/* Eine Lesung, eine Pille: nur an „von“ (Pruefung zu #1375). */}
          <PilleImFeld.Provider value={false}>
            <Feld beschriftung="bis" pflicht name={`zeitraum-bis-${beleg.id}`} type="date" value={bis}
              ton={kopfTon(k)}
              onChange={(e) => setZeitraum({ von, bis: e.target.value })} />
          </PilleImFeld.Provider>
        </div>
      );
    }
    if (istNutzung(z)) {
      return (
        <div className="grid gap-a3 tablet:grid-cols-2">
          <Feld beschriftung="Nutzungszeitraum von" name={`nutzung-von-${beleg.id}`} type="date" value={nutzungVon}
            ton={kopfTon(k)} info={z.info}
            onChange={(e) => setNutzung({ von: e.target.value, bis: nutzungBis })} />
          <PilleImFeld.Provider value={false}>
            <Feld beschriftung="bis" name={`nutzung-bis-${beleg.id}`} type="date" value={nutzungBis}
              ton={kopfTon(k)}
              onChange={(e) => setNutzung({ von: nutzungVon, bis: e.target.value })} />
          </PilleImFeld.Provider>
        </div>
      );
    }
    const form = z.eingabe!;
    const text = textDer(z);
    const { lesbar } = eingabewert(form, text);
    return (
      <Feld
        beschriftung={z.beschriftung}
        name={`kopf-${z.schluessel}-${beleg.id}`}
        type={form === "datum" ? "date" : "text"}
        /* Beim Saldo bleibt das Minus erlaubt: ein Guthaben traegt es. */
        inputMode={form === "zahl" ? "numeric" : form === "datum" || form === "saldo" ? undefined : "decimal"}
        einheit={form === "flaeche" ? "m²" : form === "betrag" || form === "saldo" ? "EUR" : undefined}
        value={text}
        ton={kopfTon(k)}
        info={z.info}
        fehler={lesbar ? undefined : form === "datum" ? "Bitte ein Datum eintragen." : "Bitte als Zahl eintragen, etwa 435,00."}
        onChange={(e) => setKopftext((t) => ({ ...t, [z.schluessel]: e.target.value }))}
      />
    );
  }

  /* Der Inhalt einer Zelle der Kopfangaben, nach den Regeln des
     Mietvertrags (ADR 0251): fertig als `Klarzeile` mit Haken und Stift;
     ohne Feld als `Lesezeile` ohne Marke; sonst Feld, darunter links die
     Marke mit dem Hinweis hinter dem Info-Knopf, rechts "Bestätigen". */
  function kopfzelle(k: (typeof kopfzeilen)[number]) {
    const { z } = k;
    const hinweistext = k.befunde.map((b) => b.text).join(" ");
    const absenderzeile = z.schluessel === "absender" && absenderFrage && !absenderGeklaert ? (
      <p className="mt-a2 flex items-start gap-a2 text-klein">
        <IconDreieck groesse={16} className="mt-[1px] shrink-0 text-taupe" />
        <span>
          Weicht von Ihrem Profil ab.{" "}
          <button
            type="button"
            onClick={() => setAbsenderAuf(true)}
            className="text-klein text-navy underline-offset-4 hover:underline cursor-pointer"
          >
            Klären
          </button>
        </span>
      </p>
    ) : null;
    /* Kein Haken an einem Gedankenstrich: an einem leeren Wert ist nichts
       fertig, auch nach der Uebernahme nicht. */
    if (kopfKlar(k) && anzeige(k) === null) {
      return <Lesezeile beschriftung={z.beschriftung} wert={null} info={z.info} onBearbeiten={z.ziel ? stift(k) : undefined} />;
    }
    if (kopfKlar(k)) {
      return (
        <>
          <Klarzeile
            beschriftung={z.beschriftung}
            wert={anzeige(k)}
            bestaetigt={uebernommen || (z.schluessel === "absender" && absenderGeklaert)}
            onBearbeiten={stift(k)}
            info={z.info}
          />
        </>
      );
    }
    if (!hatFeld(z)) {
      return (
        <>
          <Lesezeile beschriftung={z.beschriftung} wert={k.wert} info={[z.info, hinweistext].filter(Boolean).join(" ") || undefined} onBearbeiten={stift(k)} />
          {absenderzeile}
        </>
      );
    }
    return (
      <>
        <PillenArt.Provider value={k.zustand === "nicht_gefunden" ? "nicht_gefunden" : "pruefen"}>
          <RahmenRot.Provider value={k.befunde.some((b) => b.gewicht === "schwer")}>
            {kopffeld(k)}
          </RahmenRot.Provider>
        </PillenArt.Provider>
        {/* Personen aus den Mietvertraegen, wenn die Abrechnung keine nennt
            (ADR 0305, Issue #731). */}
        {z.schluessel === "personen_gesamt" && !uebernommen && personenAusVertraegen ? (
          <PersonenAusVertraegen
            p={personenAusVertraegen}
            eingetragen={personenAusVertraegen.hundertstel !== null
              && textDer(z) === eingabetext("personen", personenAusVertraegen.hundertstel)}
            onUebernehmen={(h) => setKopftext((t) => ({ ...t, personen_gesamt: eingabetext("personen", h) }))}
          />
        ) : null}
        {/* `mt-auto`: die Zeile mit Marke und "Bestätigen" steht unten in
            der Zelle, damit zwei nebeneinander auf einer Linie liegen. */}
        {/* „prüfen“ steht als Pille im Feld, wie in der Rechnungsmaske
            (#1375); darunter nur noch der Grund als Satz. */}
        {kopfMarke(k) && !geaendert(z) && kopfNurUnsicher(k) ? (
          <p className="mt-a2"><Statusmarke art="neutral">unsicher gelesen</Statusmarke></p>
        ) : hinweistext ? (
          <Grundsatz text={hinweistext} schwer={k.befunde.some((b) => b.gewicht === "schwer")} />
        ) : kopfMarke(k) && !geaendert(z) && k.zustand === "nicht_gefunden" && k.fehlt ? (
          <p className="mt-a2 text-klein text-text/60">Benötigt für: {k.fehlt}.</p>
        ) : null}
      </>
    );
  }

  /* Die Angaben, die beim Uebernehmen den gelesenen Wert ersetzen. Was sich
     nicht lesen laesst, geht nicht hinaus - der Knopf haelt vorher an. */
  function mitKorrekturen(v: Abrechnungsvorschlag): Abrechnungsvorschlag {
    const neu: Abrechnungsvorschlag = { ...v };
    for (const z of KOPFZEILEN) {
      if (!z.eingabe || !z.feld || kopftext[z.schluessel] === undefined) continue;
      const { wert, lesbar } = eingabewert(z.eingabe, kopftext[z.schluessel]);
      if (lesbar) (neu as Record<string, unknown>)[z.feld] = wert;
    }
    return neu;
  }

  /* Was vor dem Abschicken sichtbar fehlt, je Feld. Der Server prueft dasselbe
     noch einmal und nennt alle Maengel auf einmal.

     Bis zum 2026-09-22 stand diese Liste dauerhaft in Taupe ueber dem Knopf,
     und der Knopf war gesperrt, solange sie nicht leer war. Beides ist seit
     ADR 0160 die falsche Reihenfolge: die Liste steht da, bevor jemand etwas
     versucht hat, und der gesperrte Knopf sagt nicht, was zu tun ist. Jetzt
     erscheint sie beim Druecken, der Fokus geht ins erste offene Feld. */
  const fehltJeFeld: { feld: string; satz: string; schluessel?: string }[] = [];
  if (!haus) fehltJeFeld.push({ feld: "objekt", satz: "Bitte das Objekt wählen, zu dem diese Abrechnung gehört." });
  if (!von || !bis) fehltJeFeld.push({ feld: "zeitraum-von", satz: "Der Abrechnungszeitraum fehlt.", schluessel: "abrechnungszeitraum" });
  else if (bis < von) fehltJeFeld.push({ feld: "zeitraum-bis", satz: "Das Ende des Abrechnungszeitraums liegt vor seinem Anfang.", schluessel: "abrechnungszeitraum" });
  /* Der Nutzungszeitraum: beide Daten oder keines, und im
     Abrechnungszeitraum. Dieselben Regeln prueft die Datenbank
     (`ea_nutzung_beide_oder_keiner`, `ea_nutzung_im_zeitraum`). */
  if (Boolean(nutzungVon) !== Boolean(nutzungBis)) {
    fehltJeFeld.push({ feld: nutzungVon ? "nutzung-bis" : "nutzung-von", satz: "Beim Nutzungszeitraum fehlt ein Datum. Bitte beide eintragen, oder beide leer lassen.", schluessel: "nutzungszeitraum" });
  } else if (nutzungVon && nutzungBis && nutzungBis < nutzungVon) {
    fehltJeFeld.push({ feld: "nutzung-bis", satz: "Das Ende des Nutzungszeitraums liegt vor seinem Anfang.", schluessel: "nutzungszeitraum" });
  } else if (nutzungVon && nutzungBis && von && bis && (nutzungVon < von || nutzungBis > bis)) {
    fehltJeFeld.push({ feld: "nutzung-von", satz: "Der Nutzungszeitraum muss im Abrechnungszeitraum liegen.", schluessel: "nutzungszeitraum" });
  }
  /* Eine Zeile ohne oder mit doppelter Bezeichnung: der Server nimmt sie
     nicht an, also haelt schon der Knopf an. */
  const textDerZeile = (i: number) => formular[i]?.text ?? vorschlag?.positionen[i]?.kostenart_text ?? "";
  const namenOffen = namensfrage((vorschlag?.positionen ?? []).map((_, i) => textDerZeile(i)));
  /* Ohne Schluessel keine Uebernahme (ADR 0293): er wird hier geprueft und
     mit dem Uebernehmen als Praxis bestaetigt. Eine Zeile ohne Kostenart
     braucht keinen - sie geht in keine Praxis ein. */
  (vorschlag?.positionen ?? []).forEach((_, i) => {
    if ((formular[i]?.kostenartCodes.length ?? 0) > 0 && !formular[i]?.schluessel) {
      fehltJeFeld.push({ feld: `schluessel-${i}`, satz: `${textDerZeile(i).trim() || `Zeile ${i + 1}`}: bitte den Schlüssel wählen.`, schluessel: `kostenart.${i + 1}` });
    }
  });
  formular.forEach((f, i) => {
    if (f.betrag !== undefined && !eingabewert("saldo", f.betrag).lesbar) {
      fehltJeFeld.push({ feld: `betrag-${i}`, satz: `${textDerZeile(i).trim() || `Zeile ${i + 1}`}: bitte den Betrag als Zahl eintragen.`, schluessel: `kostenart.${i + 1}` });
    }
  });
  for (const i of namenOffen) {
    fehltJeFeld.push({
      feld: `bezeichnung-${i}`,
      satz: textDerZeile(i).trim() === ""
        ? `Zeile ${i + 1}: die Bezeichnung fehlt.`
        : `Zeile ${i + 1}: „${textDerZeile(i).trim()}“ steht zweimal. Bitte unterscheiden Sie die Bezeichnungen.`,
    });
  }
  for (const z of KOPFZEILEN) {
    if (z.eingabe && kopftext[z.schluessel] !== undefined && !eingabewert(z.eingabe, kopftext[z.schluessel]).lesbar) {
      fehltJeFeld.push({ feld: `kopf-${z.schluessel}`, satz: `${z.beschriftung}: bitte als ${z.eingabe === "datum" ? "Datum" : "Zahl"} eintragen.`, schluessel: z.schluessel });
    }
  }

  function eingabe(v: Abrechnungsvorschlag): AbrechnungUebernahmeeingabe {
    return abrechnungseingabe(mitKorrekturen(v), {
      /* Die Karte ist das Ansehen (ADR 0206, #390). */
      angesehen: true,
      objektId: hausId, einheitId, von, bis, nutzungVon, nutzungBis, formular,
    });
  }

  /* Was noch nicht klar ist: eine Kopfangabe mit Feld oder eine Kostenart.
     Bis zum 2026-11-09 fragte das Uebernehmen dann nach (ADR 0274), seit
     ADR 0477 steht nur noch die Erfolgsmeldung, wenn nichts offen ist. Dieselbe Regel wie `kopfKlar`
     und `klar` in `kostenzeile`. */
  /* Der Schluessel einer Zeile ist fertig, wenn er gedeutet oder aus der
     Praxis des Hauses vorbelegt ist, unveraendert blieb und keinem
     bestaetigten widerspricht (ADR 0293). */
  function schluesselStand(i: number) {
    const p = vorschlag?.positionen[i];
    const codes = formular[i]?.kostenartCodes ?? [];
    const gewaehlt = formular[i]?.schluessel ?? "";
    const bestaetigt = bekannterSchluessel(codes, bekannt);
    const vorbelegt = p?.schluessel ?? bestaetigt?.schluessel ?? "";
    const widerspricht = Boolean(p?.schluessel && bestaetigt && bestaetigt.schluessel !== p.schluessel && gewaehlt === p.schluessel);
    return {
      gewaehlt,
      bestaetigt,
      ausPraxis: !p?.schluessel && bestaetigt !== null && gewaehlt === bestaetigt.schluessel,
      widerspricht,
      klar: gewaehlt !== "" && gewaehlt === vorbelegt && !widerspricht,
    };
  }
  const schluesselKlar = (i: number) => schluesselStand(i).klar;

  /* Die Anschrift passt nicht zum gewaehlten Haus (ADR 0391, #942): erst die
     ausdrueckliche Bestaetigung, dann `objekt_trotz_anschrift`. */
  const [anschriftFrage, setAnschriftFrage] = useState(false);
  const [archivFrage, setArchivFrage] = useState(false);
  /* Die Haeuser, zu denen die gelesene Anschrift passt; null: nicht fragen. */
  const passtZu = vorschlag?.anschrift_passt_zu ?? null;
  async function archivieren() {
    setArchivFrage(false);
    setFehlerUebernahme(null);
    setLaeuft(true);
    try {
      await api().abrechnungArchivieren(beleg.id);
      /* PLATZHALTER: Wortlaut der Meldungsdurchsicht. */
      mitteilen(`„${beleg.name}“ liegt im Archiv. Sie gehört zu keinem Ihrer Objekte.`);
      await (onArchiviert ?? onEntfernt)();
    } catch (f) {
      setFehlerUebernahme(f instanceof ApiFehler ? f.message : "Die Abrechnung ließ sich nicht ins Archiv legen.");
    } finally {
      setLaeuft(false);
    }
  }
  function zuPruefen(): number {
    if (!vorschlag) return 0;
    const kopf = kopfzeilen.filter((k) => hatFeld(k.z) && anzeige(k) !== null && !kopfKlar(k) && !kopfNurUnsicher(k)).length;
    const kosten = vorschlag.positionen.filter((p, i) => {
      const schluessel = `kostenart.${i + 1}`;
      const zustand = zustandAus(p.kostenart_text, vorschlag.fundstellen[schluessel] ?? null);
      const ohneVorschlag = p.kostenart_mehrdeutig.length > 0 || p.kostenart_code === null;
      const codes = formular[i]?.kostenartCodes ?? [];
      const wieGelesen = gleich(codes, ohneVorschlag ? [] : [p.kostenart_code as string]);
      const befunde = vorschlag.befunde.some((b) => b.feld === schluessel);
      const sonstFertig = !ohneVorschlag && !befunde && wieGelesen && schluesselKlar(i);
      return !(zustand === "klar" && sonstFertig) && !zeileNurUnsicher(zustand, sonstFertig) && codes.length > 0;
    }).length;
    return kopf + kosten;
  }

  async function uebernehmen(trotzAnschrift = false) {
    setVersucht(true);
    /* Erst pruefen, dann senden; der Fokus geht in das erste offene Feld.
       Steht das Feld noch als fertige Zeile da, geht es vorher auf. */
    const erstesOffen = fehltJeFeld[0];
    if (erstesOffen) {
      if (erstesOffen.schluessel) bearbeite(erstesOffen.schluessel);
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>(`[name="${erstesOffen.feld}-${beleg.id}"]`)?.focus(),
      );
      return;
    }
    if (!vorschlag) return;
    /* Ein Haus, zu dem die Anschrift nicht passt: erst fragen (ADR 0391). */
    if (!trotzAnschrift && passtZu !== null && hausId !== "" && !passtZu.includes(hausId)) {
      setAnschriftFrage(true);
      return;
    }
    setFehlerUebernahme(null);
    setMaengel([]);
    setLaeuft(true);
    try {
      const u = await api().abrechnungUebernehmen(beleg.id, { ...eingabe(vorschlag), ...(trotzAnschrift ? { objekt_trotz_anschrift: true } : {}) });
      /* Mit dem Uebernehmen gilt die Praxis des Hauses fuer das Jahr dieses
         Blattes (ADR 0293); der Server bestaetigt sie im selben Aufruf und
         sagt, was er bestaetigt und ausgelassen hat (#1178, Punkt 4).
         Scheitert das, ist die Abrechnung trotzdem uebernommen (`fehler`);
         die Einrichtung fuehrt dann auf die Auffangseite der Umlage. */
      onUebernommen(u, {
        objektId: u.praxis?.objekt_id ?? hausId,
        jahr: u.praxis?.jahr ?? Number(bis.slice(0, 4)),
        ausgelassen: ausgelassenSaetze(u.praxis),
        praxisFehler: u.praxis?.fehler ?? null,
      });
    } catch (f) {
      /* Kannte die Seite die passenden Haeuser nicht, fragt der Server: dann
         dasselbe Fenster (ADR 0391). */
      if (f instanceof ApiFehler && f.code === "anschrift_weicht_ab" && !trotzAnschrift) {
        setLaeuft(false);
        setAnschriftFrage(true);
        return;
      }
      if (f instanceof ApiFehler) {
        setFehlerUebernahme(f.message);
        setMaengel(f.maengel ?? []);
        /* Fuer diese Einheit liegt schon eine Abrechnung vor (ADR 0272):
           der Nutzungszeitraum geht auf, der Satz des Servers sagt, warum. */
        if (f.code === "ueberschneidung" || f.feld === "nutzung_von") {
          setNutzungGefragt(true);
          bearbeite("nutzungszeitraum");
          requestAnimationFrame(() =>
            document.querySelector<HTMLElement>(`[name="nutzung-von-${beleg.id}"]`)?.focus(),
          );
        }
      } else {
        setFehlerUebernahme("Unerwarteter Fehler.");
      }
      setLaeuft(false);
    }
  }

  /* --- Kostenarten --------------------------------------------------- */

  function kostenzeile(p: Abrechnungsvorschlag["positionen"][number], i: number) {
    const v = vorschlag!;
    const schluessel = `kostenart.${i + 1}`;
    const fundstelle = v.fundstellen[schluessel] ?? null;
    const befunde = v.befunde.filter((b) => b.feld === schluessel);
    const zustand = zustandAus(p.kostenart_text, fundstelle);
    const ist = aktiv === schluessel;
    const mehrdeutig = p.kostenart_mehrdeutig.length > 0;
    /* Jede Zeile ohne Vorschlag ist offen, nicht nur die mehrdeutige: eine
       unbekannte Bezeichnung sah bis zum 2026-09-28 aus wie jede andere
       Zeile, nur mit leerem Feld (Issue #445). Warum, sagt der Info-Knopf am
       Feld. */
    const ohneVorschlag = mehrdeutig || p.kostenart_code === null;
    /* **Kostenart und Verteilerschluessel**, seit dem 2026-10-05 wieder beide
       hier (ADR 0293, ersetzt ADR 0268): der Schluessel steht auf dem Blatt
       und wird am Blatt geprueft. Das Uebernehmen bestaetigt ihn als Praxis
       des Hauses; einen Umlage-Bildschirm danach gibt es nicht mehr. Kennt
       das Haus fuer die Kostenart schon einen bestaetigten Schluessel, legt
       er vor oder zeigt den Widerspruch (`schluesselStand`). */
    const codes = formular[i]?.kostenartCodes ?? [];
    const kostenartWieGelesen = gleich(codes, ohneVorschlag ? [] : [p.kostenart_code as string]);
    const vollstaendig = codes.length > 0;
    /* Fertig wie eine Kopfangabe: klar gelesen und gedeutet, unveraendert,
       ohne Hinweis - oder bestaetigt. */
    /* Fehlt die Bezeichnung oder steht sie doppelt, ist die Zeile offen und
       traegt ein Feld dafuer - auch wenn die Kostenart klar ist. */
    const namensFeld = !uebernommen && (namenOffen.has(i) || formular[i]?.text !== undefined || bearbeitet.has(schluessel));
    /* Der Betrag als Feld erst auf den Stift hin (2026-10-06). */
    const betragFeld = !uebernommen && bearbeitet.has(schluessel);
    const betragText = formular[i]?.betrag ?? eingabetext("saldo", p[betragsfeld(p)]);
    const betragLesbar = eingabewert("saldo", betragText).lesbar;
    const sk = schluesselStand(i);
    const klar =
      !namensFeld && (uebernommen
      || (!bearbeitet.has(schluessel) && zustand === "klar" && !ohneVorschlag
        && befunde.length === 0 && kostenartWieGelesen && sk.klar));
    const nurUnsicher = !bearbeitet.has(schluessel) && zeileNurUnsicher(zustand, !ohneVorschlag && befunde.length === 0 && kostenartWieGelesen && sk.klar);
    const hinweistext = befunde.map((b) => b.text).join(" ");
    const details = kostendetails(p);
    const nurObjekt = p.betrag_einheit_cent === null && p.gesamt_cent !== null;
    /* Je Kostenart ein Name, nicht mit Komma verbunden: Katalognamen tragen
       selbst Kommas, und zwei Kostenarten saehen aus wie drei (#940). */
    const katalognamen = codes.length > 0 ? gewaehlteNamen(codes) : ["ohne Katalogeintrag"];

    return (
      <li
        key={schluessel}
        className={`py-a3 px-a2 -mx-a2 uebergang-bedien ${ist ? "bg-navy-08" : fundstelle ? "hover:bg-beige-08" : ""}`}
        onMouseEnter={fundstelle ? () => waehle(schluessel) : undefined}
        onFocus={fundstelle ? () => waehle(schluessel) : undefined}
      >
        {/* Oben, was in der Abrechnung steht: Name und Betrag. Gross steht
            der Anteil der Einheit, die Zahl, die der Vermieter auf dem Blatt
            wiedererkennt (Issue #356); nennt die Abrechnung keinen, der
            Betrag fuer das Objekt mit einem Wort dazu. Alles Weitere steht
            hinter dem Info-Knopf. */}
        <div className="flex items-start justify-between gap-a3">
          <p className="mb-a2 flex min-w-0 items-center gap-a2 text-klein font-medium text-text">
            <span className="min-w-0 break-words">{textDerZeile(i).trim() || "Ohne Bezeichnung"}</span>
            {/* Kein Haken, wo nichts gewaehlt ist - auch nach der Uebernahme
                nicht: "ohne Katalogeintrag" ist nichts, was fertig ist. */}
            {klar && vollstaendig ? <Klarhaken bestaetigt={uebernommen} /> : null}
            {details ? <Infohinweis beschriftung={`Was steht zu ${p.kostenart_text} in der Abrechnung?`} text={details} /> : null}
          </p>
          <span className="flex shrink-0 items-start gap-a2">
            <span className="text-right text-fliess text-text zahlen">
              {p.betrag_einheit_cent !== null
                ? betragEur(p.betrag_einheit_cent)
                : p.gesamt_cent !== null ? betragEur(p.gesamt_cent) : "—"}
              {nurObjekt ? <span className="block text-klein text-text/60">für das ganze Objekt</span> : null}
            </span>
            {/* Der Stift an einer offenen Zeile: Kostenart und Schluessel sind
                schon Felder, er oeffnet Bezeichnung und Betrag dazu. An einer
                fertigen Zeile steht er unten bei der Kostenart. */}
            {!uebernommen && !klar && !bearbeitet.has(schluessel) ? (
              <span className="-my-a2">
                <Iconknopf beschriftung={`${textDerZeile(i).trim() || `Zeile ${i + 1}`} bearbeiten`} onClick={() => bearbeite(schluessel)}>
                  <IconStift groesse={18} />
                </Iconknopf>
              </span>
            ) : null}
          </span>
        </div>

        {namensFeld ? (
          <div className="mb-a3">
            <Feld
              beschriftung="Bezeichnung"
              pflicht
              name={`bezeichnung-${i}-${beleg.id}`}
              value={textDerZeile(i)}
              ton={namenOffen.has(i) ? "pruefen" : undefined}
              fehler={versucht && namenOffen.has(i)
                ? textDerZeile(i).trim() === "" ? "Bitte eine Bezeichnung eintragen." : "Diese Bezeichnung steht schon an einer anderen Zeile."
                : undefined}
              info="Der Name der Kostenart, wie er in der Abrechnung steht. Jede Zeile braucht einen eigenen, sonst lässt sich die Abrechnung nicht speichern."
              onChange={(e) => aendere(i, { text: e.target.value })}
            />
          </div>
        ) : null}
        {betragFeld ? (
          <div className="mb-a3">
            <Feld
              beschriftung={betragsfeld(p) === "gesamt_cent" ? "Betrag für das Objekt" : "Anteil der Einheit"}
              name={`betrag-${i}-${beleg.id}`}
              value={betragText}
              einheit="EUR"
              fehler={betragLesbar ? undefined : "Bitte als Betrag eintragen, etwa 412,50."}
              info="Der Betrag dieser Kostenart, wie er in der Abrechnung steht. Ändern Sie ihn nur, wenn er falsch gelesen wurde."
              onChange={(e) => aendere(i, { betrag: e.target.value })}
            />
          </div>
        ) : null}
        {klar ? (
          <div className="flex items-center justify-between gap-a3">
            <p className="min-w-0 text-fliess text-text break-words">
              {/* Mehrere Kostenarten wie im Feld getrennt, der Schluessel
                  dann in eigener Zeile darunter (#940, M1 und B3). */}
              <Katalognamen namen={katalognamen} schluessel={sk.gewaehlt ? schluesselText(sk.gewaehlt) : null} />
              {sk.ausPraxis && sk.bestaetigt ? (
                <span className="block text-klein text-text/60">Schlüssel wie seit {sk.bestaetigt.jahr} für das Objekt bestätigt</span>
              ) : null}
            </p>
            {!uebernommen || zurPraxis ? (
              <span className="-my-a2 shrink-0">
                <Iconknopf beschriftung={`${p.kostenart_text} bearbeiten`} onClick={uebernommen ? zurPraxis! : () => bearbeite(schluessel)}>
                  <IconStift groesse={18} />
                </Iconknopf>
              </span>
            ) : null}
          </div>
        ) : (
          <>
            <RahmenRot.Provider value={befunde.some((b) => b.gewicht === "schwer")}>
              <Kostenartwahl
                beschriftung="Kostenart im Katalog"
                mehrfach
                werte={codes}
                kandidaten={p.kostenart_mehrdeutig}
                /* Ein Hinweis an der Zeile heisst „prüfen“, auch klar gelesen;
                   ein schwerer macht den Rahmen rot (#1375). */
                ton={kostenartWieGelesen && !nurUnsicher ? tonAus(zustand, ohneVorschlag || befunde.length > 0) : undefined}
                onAendern={(neu) => aendere(i, { kostenartCodes: neu })}
                /* Der Satz des Servers, warum es keinen Vorschlag
                   gibt (ADR 0214, Issue #445). Fehlt er (Nachbau,
                   alter Stand), bleibt der bisherige Satz. */
                info={
                  p.kostenart_warum
                  ?? (mehrdeutig ? `Der Text passt auf mehrere Einträge: ${p.kostenart_mehrdeutig.map((c) => kostenart(c)?.bezeichnung ?? c).join(", ")}. Wählen Sie den richtigen aus.` : undefined)
                }
                hinweis={schonVergeben(i)}
              />
            </RahmenRot.Provider>
            {/* Der Schluessel am Blatt (ADR 0293). Ohne Kostenart gibt es keinen
                zu waehlen: die Zeile geht in keine Praxis ein. */}
            {codes.length > 0 ? (
              <Liste
                className="mt-a3"
                beschriftung="Verteilerschlüssel"
                pflicht
                name={`schluessel-${i}-${beleg.id}`}
                moeglichkeiten={SCHLUESSELAUSWAHL}
                value={formular[i]?.schluessel ?? ""}
                anzeige={markeFuer(formular[i]?.schluessel)}
                ton={!sk.gewaehlt || sk.widerspricht ? "pruefen" : undefined}
                fehler={versucht && !sk.gewaehlt ? "Bitte den Schlüssel wählen." : undefined}
                hilfe={
                  sk.widerspricht && sk.bestaetigt
                    ? `Für das Objekt ist seit ${sk.bestaetigt.jahr} „${schluesselText(sk.bestaetigt.schluessel)}“ bestätigt, diese Abrechnung nennt einen anderen. Wählen Sie, welcher gilt.`
                    /* Warum der Schluessel der Abrechnung hier nicht geht (#941). */
                    : p.schluessel_kennung && p.schluessel_warum ? p.schluessel_warum
                    : p.schluessel_text ? `Laut Abrechnung: ${p.schluessel_text}` : undefined
                }
                onChange={(e) => aendere(i, { schluessel: e.target.value })}
              />
            ) : null}
            {/* „prüfen“ als Pille im Feld (#1375); darunter nur der Grund. */}
            {nurUnsicher ? (
              <p className="mt-a2"><Statusmarke art="neutral">unsicher gelesen</Statusmarke></p>
            ) : hinweistext ? (
              <Grundsatz text={hinweistext} schwer={befunde.some((b) => b.gewicht === "schwer")} />
            ) : null}
          </>
        )}
      </li>
    );
  }

  /* Der Kasten oben, wie beim Mietvertrag: erst, ob etwas fehlt, ohne das
     nicht uebernommen werden kann, dann wie viel gelesen ist. */
  const pflichtFehlt = [!haus ? "Objekt" : null, !von || !bis ? "Abrechnungszeitraum" : null].filter((x): x is string => x !== null);
  /* Dieselben als Knoepfe, die zum Feld springen (components/sprung.tsx). */
  const pflichtSprung: Sprungziel[] = [
    /* Darueberfahren zeigt die Stelle in der Abrechnung (#935, Notiz 18):
       das Objekt an der Anschrift. */
    ...(!haus ? [{ kurz: "Objekt", ziel: `[name="objekt-${beleg.id}"]`, stelle: stelleInAbrechnung("objekt") }] : []),
    ...(!von || !bis ? [{ kurz: "Abrechnungszeitraum", ziel: `[name="zeitraum-${!von ? "von" : "bis"}-${beleg.id}"]`, stelle: stelleInAbrechnung("abrechnungszeitraum") }] : []),
  ];
  /* Was der Stand-Kasten unter seiner Ueberschrift aufzaehlt: der Zweifel an
     der Art und die Gruende, aus denen die Pruefseite kommt (ADR 0297). */
  const standgruende = [
    ...(vorschlag && !vorschlag.ist_eigene_abrechnung ? [ZWEIFEL_AN_DER_ART] : []),
    ...(rueckfragen?.weg === "pruefseite" ? rueckfragen.gruende : []),
  ];
  const gesamt = kopfzeilen.length + (vorschlag?.positionen.length ?? 0);
  const gefunden = kopfzeilen.filter((k) => k.wert !== null).length + (vorschlag?.positionen.length ?? 0);

  return (
    <Karte className="mb-a4">
      {/* Entfernen und Aufteilen rechts in der Kopfzeile, wie beim
          Mietvertrag. Bis zum 2026-10-03 stand hier rechts "1 Seite" und
          "Diese Datei entfernen" am Fuss der Karte. Nur vor der Uebernahme
          (ADR 0185). */}
      <div className="flex flex-wrap items-baseline justify-between gap-x-a3 gap-y-a1">
        {/* Die Ueberschrift nach der Regel, klein darunter der Dateiname, und
            immer umbenennbar (Lasse, 2026-10-04, #651). */}
        {imSeitenkopf ? <div className="min-w-0 flex-1" /> : (
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-a2">
              <h3 className="min-w-0 truncate">{name}</h3>
              <Umbenennen beleg={namensstand} name={name} onUmbenannt={setUmbenannt} />
            </div>
            <Dateiname beleg={beleg} name={name} />
          </div>
        )}
        {/* Auf der Dokumentseite unten in der Zeile mit "Zurueck", wie beim
            Mietvertrag (Rueckmeldung von Nico vom 2026-10-08). */}
        {artAendern.knopf || (!uebernommen && !imSeitenkopf) ? (
          <div className="flex flex-wrap items-center justify-end gap-x-a5">
            {artAendern.knopf}
            {!uebernommen && !imSeitenkopf ? <DateienDesDokuments beleg={beleg} onGeaendert={onEntfernt} /> : null}
          </div>
        ) : null}
      </div>
      {artAendern.wahl}

      <Einordnung
        beleg={beleg}
        fehler={fehler}
        abgeloest={vorschlag?.abgeloest_durch_jahr ?? null}
        onArtGeaendert={() => (onArtGeaendert ?? onEntfernt)()}
        zusammenfassung={gelesenerVorschlag?.zusammenfassung ?? null}
        aufgeklappt={aufgeklappt}
        onAufklappen={zuklappbar ? () => setAufgeklappt((x) => !x) : undefined}
      />
      {/* Nach der Uebernahme, auch ohne Klick und zugeklappt, steht die neue
          Vorauszahlung oben (ADR 0325, #865); vorher unter den Angaben, weil
          ueber ihnen nur der Stand-Kasten steht. */}
      {uebernommen && aenderung ? <VorauszahlungsaenderungAbschnitt aenderung={aenderung} objekte={objekte} className="mt-a4" /> : null}
      {zugeklappt ? null : (<>
      <BestaetigteArt beleg={beleg} onGeaendert={() => (onArtGeaendert ?? onEntfernt)()} />
      {/* Dieselbe Datei schon im Konto (Issue #436): solange noch zu pruefen. */}
      {vorschlag?.dieselbe_datei && !uebernommen ? (
        <DieselbeDateiHinweis d={vorschlag.dieselbe_datei} belegId={beleg.id} name={name} art="eigene_abrechnung" onEntfernt={onEntfernt} className="mt-a3" />
      ) : null}

      {/* Der Kasten zur abgeloesten Abrechnung steht seit dem 2026-10-12
          in `Einordnung`, auch fuer eine noch nicht uebernommene: die Karte
          steht zugeklappt, und der Kasten traegt den Knopf (#918). */}

      {vorschlag ? (
        <>
          {/* Der Zweifel an der Art steht als eigener Kasten nur noch bei den
              Rueckfragen; auf der Pruefseite geht er im Stand-Kasten auf
              (2026-10-06, `standgruende`). */}
          {!vorschlag.ist_eigene_abrechnung && fragenZeigen && rueckfragen ? (
            <Hinweis art="pruefen" titel="Mit Vorsicht" className="mt-a3">
              {ZWEIFEL_AN_DER_ART}
            </Hinweis>
          ) : null}

          {/* Das Blatt ist die breitere Spalte, und die Seite ist breit (ADR
              0117). */}
          <div className="pruefraster mt-a4 grid gap-a5 tablet:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]">
            <div className="tablet:sticky tablet:top-a4 self-start" onMouseLeave={() => setAktiv(null)}>
              <Blattansicht
                ansicht={blatt}
                fehler={blattfehler}
                rahmen={rahmen}
                aktiv={aktiv}
                onAktiv={setAktiv}
                seite={seite}
                onSeite={setSeite}
                dokument="der Abrechnung"
                /* Solange gelesen wird: der Balken ueber dem Blatt (Nico 2026-10-16). */
                liest={beleg.liest_gerade === true}
                onNeuLaden={neuLaden}
              />
            </div>

            <div>
              {fragenZeigen && rueckfragen ? (
                <Rueckfragen
                  belegId={beleg.id}
                  stand={rueckfragen}
                  name={beleg.name}
                  onBeantwortet={nachRueckfrage}
                  onBerichtigt={async () => {
                    if (onObjekteGeaendert) onObjekteGeaendert(await api().objekteLaden());
                    const r = await api().rueckfragen(beleg.id).catch(() => null);
                    if (r) setRueckfragen(r.stand);
                  }}
                  onAllesPruefen={() => setAllesPruefen(true)}
                  /* Ueber der Frage leuchtet ihre Stelle (#935, Notiz 8a). */
                  aktiv={aktiv}
                  stelle={stelleDa}
                  onWaehle={waehle}
                />
              ) : (
              <>
              {/* **Ein Kasten, nicht drei** (Rueckmeldung des Projektinhabers
                  vom 2026-10-06: "drei Fehlermeldungen auf einmal, das ist zu
                  viel"). Bis dahin standen ueber den Angaben "Mit Vorsicht"
                  (Zweifel an der Art), "Warum Sie hier alles sehen" (die
                  Gruende der Pruefseite, ADR 0297, Entscheidung 2) und der
                  Stand-Kasten. Jetzt sagt der Stand-Kasten in der Ueberschrift
                  das Wichtigste und darunter die Gruende als Liste. */}
              {!uebernommen ? (
                <Hinweis
                  art={pflichtFehlt.length > 0 || standgruende.length > 0 ? "pruefen" : "erfolg"}
                  titel={
                    pflichtFehlt.length === 0 && zuPruefen() === 0
                      ? "Alles Wichtige ist klar gelesen"
                      : pflichtFehlt.length === 0
                      ? "Alle Pflichtangaben sind da"
                      : pflichtFehlt.length === 1
                        ? <>Eine Pflichtangabe fehlt: <Sprungliste fehlt={pflichtSprung} onStelle={waehle} /></>
                        : <>Pflichtangaben fehlen: <Sprungliste fehlt={pflichtSprung} onStelle={waehle} /></>
                  }
                  className="mb-a4"
                >
                  {standgruende.length > 0 ? (
                    <ul className="mb-a2 list-disc pl-a4">
                      {standgruende.map((g, i) => {
                        /* Der Satz springt zur Wahl des Objekts, wenn der
                           Server dazu das Feld nennt (#874), am genauen
                           Wortlaut verglichen. */
                        const feld = rueckfragen?.weg === "pruefseite" ? rueckfragen.sprungziele?.find((s) => s.grund === g)?.feld : undefined;
                        return (
                          <li key={i}>
                            {feld === "objekt" ? <Satzsprung satz={g} ziel={`[name="objekt-${beleg.id}"]`} stelle={stelleInAbrechnung("objekt")} onStelle={waehle} /> : g}
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {pflichtFehlt.length === 0 && zuPruefen() === 0
                    ? "Sie können direkt übernehmen."
                    : pflichtFehlt.length === 0
                    ? `${anzahl(gefunden)} von ${anzahl(gesamt)} Angaben gefunden. Sie können übernehmen.`
                    : `Pflichtfelder tragen ein Sternchen. ${anzahl(gefunden)} von ${anzahl(gesamt)} Angaben gefunden.`}
                </Hinweis>
              ) : null}

              {/* Nach der Uebernahme das Gespeicherte, wie beim Mietvertrag (#621). */}
              <Abschnitt titel={uebernommen && gelesenerVorschlag?.gespeichert ? "Übernommene Angaben" : "Gelesene Angaben"}>
                {freieBefunde.length > 0 ? (
                  <div className="mb-a3 flex flex-col gap-a2">
                    {freieBefunde.map((b, i) => <Befundzeile key={i} b={b} />)}
                  </div>
                ) : null}
                {/* Je zwei Angaben nebeneinander, wie beim Mietvertrag. Die
                    Zellen einer Reihe sind gleich hoch, ihre Marken liegen auf
                    einer Linie. */}
                <ul className="border-t border-beige-32" onMouseLeave={() => waehle(null)}>
                  {paare(kopfzeilen).map((reihe) => (
                    <li key={reihe[0].schluessel} className="grid items-stretch gap-x-a5 tablet:grid-cols-2">
                      {reihe.map((k) => (
                        <div
                          key={k.schluessel}
                          className={
                            "flex flex-col py-a3 px-a2 -mx-a2 border-b border-beige-32 uebergang-bedien " +
                            (reihe.length === 1 ? "tablet:col-span-2 " : "") +
                            (aktiv === k.schluessel ? "bg-navy-08" : k.fundstelle ? "hover:bg-beige-08" : "")
                          }
                          onMouseEnter={k.fundstelle ? () => waehle(k.schluessel) : undefined}
                          onFocus={k.fundstelle ? () => waehle(k.schluessel) : undefined}
                        >
                          {kopfzelle(k)}
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              </Abschnitt>

              <Abschnitt
                titel="Kostenarten"
                info="Je Zeile, welchem Eintrag im Katalog die Kostenart zugeordnet wurde. Den können Sie hier berichtigen, ebenso den Verteilerschlüssel. Mit dem Übernehmen gilt er für das ganze Objekt."
                className="mt-a4"
              >
                {kostenartenBefunde.length > 0 ? (
                  <div className="mb-a3 flex flex-col gap-a2">
                    {kostenartenBefunde.map((b, i) => <Befundzeile key={i} b={b} />)}
                  </div>
                ) : null}
                <ul className="divide-y divide-beige-32 border-y border-beige-32" onMouseLeave={() => setAktiv(null)}>
                  {vorschlag.positionen.map((p, i) => kostenzeile(p, i))}
                </ul>
              </Abschnitt>

              {/* "Was Sie kurz prüfen sollten" stand hier bis zum 2026-10-03:
                  alle Hinweise noch einmal am Fuss der Karte. Wie beim
                  Mietvertrag steht ein Hinweis nur an seiner Zeile (ADR 0251). */}

              {/* Mit der Maus darauf zeigt das Blatt den Satz „von … auf …“
                  (#1530); den Tag, ab dem sie gilt, zeigt sein eigener Rahmen. */}
              {!uebernommen && aenderung ? (
                <div onMouseEnter={() => waehle(vorschlag?.fundstellen.vorauszahlungsaenderung ? "vorauszahlungsaenderung" : null)} onMouseLeave={() => waehle(null)}>
                  <VorauszahlungsaenderungAbschnitt aenderung={aenderung} objekte={objekte} className="mt-a4" />
                </div>
              ) : null}

              {!uebernommen ? (
                <Abschnitt titel="Zuordnung" className="mt-a4">
                  {/* Eine Stelle fuer beides: was das Formular selbst sieht und was
                      der Server zurueckmeldet. Zwei Kaesten uebereinander waeren
                      zwei Antworten auf dieselbe Frage. */}
                  {versucht && fehltJeFeld.length > 0 ? (
                    <Hinweis art="fehler" titel="Es fehlt noch etwas" className="mb-a4">
                      <ul className="list-disc pl-a4">
                        {fehltJeFeld.map((f, i) => <li key={i}>{f.satz}</li>)}
                      </ul>
                    </Hinweis>
                  ) : fehlerUebernahme ? (
                    <Hinweis art="fehler" titel={maengel.length ? "Es fehlt noch etwas" : "Nicht übernommen"} className="mb-a4">
                      {maengel.length ? (
                        <ul className="list-disc pl-a4">
                          {maengel.map((m, i) => <li key={i}>{m}</li>)}
                        </ul>
                      ) : fehlerUebernahme}
                    </Hinweis>
                  ) : null}

                  <div className="grid gap-a4 tablet:grid-cols-2">
                    <Liste
                      beschriftung="Objekt"
                      pflicht
                      name={`objekt-${beleg.id}`}
                      moeglichkeiten={[
                        /* Der leere Eintrag immer, auch wenn es Objekte gibt
                           (#729): ohne ihn zeigte die Liste bei leerer Wahl das
                           erste Objekt, als waere es gewaehlt, und dasselbe noch
                           einmal zu waehlen loeste nichts aus. */
                        { wert: "", text: objekte?.length ? "Objekt wählen" : "Kein Objekt im Bestand" },
                        /* Mit dem Text, der zwei Objekte an einer Anschrift
                           auseinanderhaelt (Issue #286, ADR 0177). */
                        ...(objekte ?? []).map((o) => ({ wert: o.id, text: objektWahltext(o, objekte ?? [], true) })),
                      ]}
                      value={hausId}
                      onChange={(e) => { setObjektId(e.target.value); setEinheitId(""); }}
                      /* Woran es erkannt ist, solange der vorbelegte Wert
                         steht: ohne Grund gilt eine Vorbelegung nicht (ADR
                         0065, 0294). Mit Abweichung steht der Satz im Hinweis
                         darunter, nicht zweimal. */
                      hilfe={objektId === null && vorbelegt !== null && hausId === vorbelegt && erkennung?.abweichungen.length === 0 ? erkennung.satz : undefined}
                    />
                    <Liste
                      beschriftung="Einheit"
                      moeglichkeiten={[
                        /* Ohne Objekt nicht "Dieses Objekt hat noch keine
                           Einheit": das stand im Testlauf da, obwohl die Einheit
                           angelegt war, nur das Objekt nicht gewaehlt (#729). */
                        { wert: "", text: !haus ? "Erst das Objekt wählen" : haus.einheiten.length ? "Noch nicht zuordnen" : "Dieses Objekt hat noch keine Einheit" },
                        /* Die Kandidaten der Erkennung zuerst (#740). */
                        ...[...(haus?.einheiten ?? [])]
                          .sort((a, b) => Number(einheitKandidaten.includes(b.id)) - Number(einheitKandidaten.includes(a.id)))
                          /* „Mieter (Lage)“ aus dem Zeitraum der Abrechnung (#918, Notiz 42). */
                          .map((e) => ({ wert: e.id, text: einheitWahltext(e, (haus?.einheiten ?? []).indexOf(e) + 1, mieterImZeitraum(e.id, vorschlag.einheiten_im_zeitraum)) })),
                      ]}
                      name={`einheit-${beleg.id}`}
                      value={einheitId}
                      onChange={(e) => setEinheitId(e.target.value)}
                      disabled={!haus}
                      /* Sicher erkannt: der Grund darunter (#740). */
                      hilfe={einheitGesetzt === null && einheitSicher !== null && einheitErkennung ? einheitErkennung.satz : undefined}
                      info={
                        vorschlag.einheit_bezeichnung
                          ? `In der Abrechnung steht „${vorschlag.einheit_bezeichnung}“. Ohne Zuordnung lässt sich die Abrechnung trotzdem übernehmen.`
                          : "Die Abrechnung nennt keine Einheit. Sie lässt sich auch ohne Zuordnung übernehmen."
                      }
                    />
                    {/* Vermutet (#740): beide Werte als Zeile und die
                        Einheit mit einem Klick (ADR 0307, Stufe 2). */}
                    {einheitVermutet && einheitId === "" && einheitErkennung ? (
                      <div className="flex flex-col gap-a1 text-klein text-taupe tablet:col-span-2">
                        <p>{einheitErkennung.satz}</p>
                        {einheitErkennung.abweichungen.length > 0 && !nenntBeide(einheitErkennung.satz, einheitErkennung.abweichungen[0]) ? (
                          <p>In der Abrechnung: „{einheitErkennung.abweichungen[0].gelesen}“, im Objekt: „{einheitErkennung.abweichungen[0].bestand}“.</p>
                        ) : null}
                        <Textknopf onClick={() => setEinheitId(einheitVermutet)} className="self-start text-klein">
                          „{haus?.einheiten.find((x) => x.id === einheitVermutet)?.bezeichnung ?? "Diese Einheit"}“ wählen
                        </Textknopf>
                      </div>
                    ) : null}
                  </div>

                  {berichtigtSatz ? (
                    <Hinweis art="erfolg" titel="Berichtigt" className="mt-a4">{berichtigtSatz}</Hinweis>
                  ) : null}

                  {/* Was die Erkennung sagt, wenn es mehr ist als ein glatter
                      Treffer (ADR 0294; "Für Nico" in #746): Abweichungen mit
                      beiden Werten, der Kandidat, die Auswahl, das Berichtigen,
                      und immer der zweite Weg nach `sonst`. Ein glatter Treffer
                      steht nur als Grund unter dem Feld. */}
                  {erkennung && !vorschlag.objekt_id && !beleg.objekt_id
                    && (hausId === "" || hausId === erkennung.kandidat)
                    && !zuordnungEntschieden
                    && !(erkennung.antwort === "sicher" && erkennung.abweichungen.length === 0) ? (
                    <Hinweis
                      art="pruefen"
                      titel={
                        erkennung.antwort === "mehrere" ? "Die Anschrift passt auf mehrere Objekte"
                          : erkennung.antwort === "sicher" ? "Vorbelegt, aber nicht alles stimmt überein"
                            : erkennung.kandidat ? `Passt vermutlich zu „${objektName(erkennung.kandidat)}“`
                              : "Kein Objekt erkannt"
                      }
                      className="mt-a4"
                    >
                      <p>{erkennung.satz}</p>
                      {erkennung.abweichungen.length > 0 ? (
                        <ul className="mt-a2 list-disc pl-a4">
                          {erkennung.abweichungen.map((a) => (
                            <li key={a.feld}>
                              {ANSCHRIFTSMERKMAL_TEXT[a.feld]}: auf der Abrechnung „{a.gelesen}“, am Objekt „{a.bestand}“
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {berichtigenFrage && erkennung.kandidat ? (
                        <div className="mt-a3">
                          <p className="font-medium">Am Objekt „{objektName(erkennung.kandidat)}“ wird geändert:</p>
                          <ul className="mt-a1 list-disc pl-a4">
                            {erkennung.abweichungen.filter((a) => a.feld === "plz" || a.feld === "ort").map((a) => (
                              <li key={a.feld}>{ANSCHRIFTSMERKMAL_TEXT[a.feld]}: „{a.bestand}“ wird „{a.gelesen}“</li>
                            ))}
                          </ul>
                          <div className="mt-a3 flex flex-wrap items-center gap-a3">
                            <Knopf art="sekundaer" groesse="klein" disabled={berichtigenLaeuft} onClick={() => void amObjektBerichtigen(erkennung.kandidat!)}>
                              {berichtigenLaeuft ? "Wird geändert …" : "Ja, am Objekt ändern"}
                            </Knopf>
                            <Textknopf onClick={() => { setBerichtigenFrage(false); setBerichtigenFehler(null); }}>Abbrechen</Textknopf>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-a3 flex flex-wrap items-center gap-a3">
                          {erkennung.antwort === "mehrere"
                            ? erkennung.kandidaten.map((k) => (
                                <Textknopf key={k} onClick={() => { setObjektId(k); setEinheitId(""); }}>„{objektName(k)}“ wählen</Textknopf>
                              ))
                            : null}
                          {erkennung.antwort === "nicht_sicher" && erkennung.kandidat && hausId === "" ? (
                            <Textknopf onClick={() => { setObjektId(erkennung.kandidat); setEinheitId(""); }}>Dieses Objekt wählen</Textknopf>
                          ) : null}
                          {erkennung.berichtigen && erkennung.kandidat ? (
                            <Knopf art="sekundaer" groesse="klein" onClick={() => setBerichtigenFrage(true)}>Am Objekt berichtigen</Knopf>
                          ) : null}
                          {/* Der zweite Weg entscheidet der Server (`sonst`); eine
                              Abrechnung legt nie ein Objekt an. */}
                          {erkennung.sonst === "anderes_waehlen" ? (
                            <Textknopf
                              onClick={() => {
                                setObjektId("");
                                setEinheitId("");
                                document.querySelector<HTMLSelectElement>(`select[name="objekt-${beleg.id}"]`)?.focus();
                              }}
                            >
                              Ein anderes meiner Objekte wählen
                            </Textknopf>
                          ) : null}
                        </div>
                      )}
                      {berichtigenFehler ? <p className="mt-a2 text-red">{berichtigenFehler}</p> : null}
                    </Hinweis>
                  ) : null}

                  <div className="mt-a4 flex items-center justify-end gap-a2">
                    {/* Was beim Uebernehmen geschieht, hinter dem Info-Knopf
                        statt als Absatz ueber den Feldern (2026-10-03). */}
                    <Infohinweis
                      beschriftung="Was geschieht beim Übernehmen?"
                      text="Die Abrechnung wird mit den Kostenarten von oben zu Ihrem Objekt gespeichert. Als Kosten gebucht werden die Beträge dabei nicht, dieselben Summen liegen ja schon als Rechnung vor. Die Verteilerschlüssel gelten danach als Umlagepraxis des Objekts; ändern können Sie sie unter Objekt → Umlagepraxis."
                    />
                    {/* Fuer eine fremde Abrechnung (ADR 0391, #942): ins Archiv
                        statt zu einem Haus. */}
                    <Textknopf className="mr-auto" onClick={() => setArchivFrage(true)} disabled={laeuft}>
                      Gehört zu keinem meiner Objekte
                    </Textknopf>
                    {anschriftFrage ? (() => {
                      const andere = (passtZu ?? []).map((id) => (objekte ?? []).find((o) => o.id === id)).filter((o): o is Objekt => o !== undefined);
                      const name = (o: Objekt) => objektWahltext(o, objekte ?? []);
                      return (
                        /* PLATZHALTER: Wortlaut der Meldungsdurchsicht. */
                        <Rueckfrage
                          titel="Gehört die Abrechnung zu diesem Objekt?"
                          satz={`Die Anschrift auf der Abrechnung passt nicht zu ${haus ? name(haus) : "dem gewählten Objekt"}.`
                            + (andere.length === 1 ? ` Sie passt zu ${name(andere[0])}.` : "")}
                          jaText="Trotzdem dieses Objekt"
                          zurueckText={andere.length === 1 ? `${name(andere[0])} wählen` : "Anderes Objekt wählen"}
                          fokusAufZurueck
                          onJa={() => { setAnschriftFrage(false); void uebernehmen(true); }}
                          onZurueck={() => {
                            setAnschriftFrage(false);
                            if (andere.length === 1) { setObjektId(andere[0].id); setEinheitId(""); }
                            requestAnimationFrame(() => document.querySelector<HTMLElement>(`[name="objekt-${beleg.id}"]`)?.focus());
                          }}
                        />
                      );
                    })() : null}
                    {archivFrage ? (
                      /* PLATZHALTER, wie oben. Was eine schon uebernommene
                         Abrechnung eingetragen hat, bleibt (Lasse, 39 a). */
                      <Rueckfrage
                        titel="Ins Archiv legen?"
                        satz={"Die Abrechnung gehört zu keinem Ihrer Objekte. Sie wird nicht übernommen und geht in keine Verteilerschlüssel ein. Im Archiv können Sie sie zurückholen."
                          + (beleg.vom_nutzer_geprueft ? " Was sie schon eingetragen hat, etwa Personenzahl oder Wohnfläche, bleibt stehen." : "")}
                        jaText="Ins Archiv"
                        fokusAufZurueck
                        onJa={() => void archivieren()}
                        onZurueck={() => setArchivFrage(false)}
                      />
                    ) : null}
                    <Knopf art="primaer" onClick={() => void uebernehmen()} disabled={laeuft}>
                      {laeuft ? "Wird übernommen …" : "Abrechnung übernehmen"}
                    </Knopf>
                  </div>
                </Abschnitt>
              ) : null}
              </>
              )}
            </div>
          </div>
        </>
      ) : !uebernommen ? (
        /* Ohne Vorschlag gibt es die Kopfzeile trotzdem: gerade das Blatt,
           das keine Abrechnung ist, soll weg koennen. Das leistet
           `DateienDesDokuments` oben. */
        null
      ) : null}

      {absenderOffen && vorschlag?.absender ? (
        <AbgleichAbsender
          belegId={beleg.id}
          absender={vorschlag.absender}
          abgleich={vorschlag.absender_abgleich ?? null}
          befundSchluessel={absenderBefund?.schluessel ?? null}
          onSchliessen={absenderSchliessen}
          /* Die Rolle gilt fuer alle Abrechnungen dieses Absenders (ADR
             0389, #918): die Seite holt alle Vorschlaege neu. Nach „Jemand
             anderes“ liegen sie im Archiv. */
          onBeantwortet={async (rolle, archiviert) => {
            setAbsenderGeklaert(true);
            setAbsenderAuf(false);
            if (rolle === "fremd") {
              mitteilen(archiviertSatz(archiviert));
              await (onArchiviert ?? onEntfernt)();
              return;
            }
            await (onAbsenderBeantwortet ?? onArtGeaendert ?? onEntfernt)();
          }}
          onArtGeaendert={() => (onArtGeaendert ?? onEntfernt)()}
        />
      ) : null}
      </>)}
    </Karte>
  );
}
