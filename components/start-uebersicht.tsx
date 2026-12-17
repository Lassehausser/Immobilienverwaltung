"use client";

import { RechnungOderDokument, useZielAmHandy } from "./handy";
import { objektPunkteZahl, objektWarnungen } from "./objekt-punkte";
import { ANKER } from "@/components/tour/anker";
import { useRundgangLaeuft } from "@/components/tour/laeuft";
import Link from "next/link";
import { Verweisknopf } from "./knopf";
import { mitRueckziel } from "@/app/rueckziel";
import { aktuellesMv } from "./objekt-ansicht";
import { VORLAEUFIG } from "./mietverhaeltnisse-erfassung";
import { IconDreieck, IconHaken, IconPfeilRechts, IconPlus, VollBeleg, VollDreieck, VollKalender } from "./icons";
import { zeichenFlaeche } from "./umsatzliste";
import { termineDemnaechst } from "./termine";
import { SucheZentrale } from "./suche-zentrale";
import {
  belegOffen,
  type Abrechnung,
  type Beleg,
  type Finanzuebersicht,
  type Objekt,
  type OffeneZustimmung,
  type OffenePunkteJeObjekt,
  type OffeneRueckfragen,
  type Profil,
  type Schreibaufgabe,
  type Vorauszahlungsaenderung,
} from "@/app/anbindung";
import { aenderungAufgabe, mietverhaeltnisNamen } from "@/app/texte/vorauszahlungsaenderung";
import { abrechnungsjahr, anzahl, betragEur, datum } from "@/app/anbindung/format";
import { heuteOrtszeit } from "@/app/tagesgruss";
import { useLayoutEffect, useRef, useState } from "react";
import { summeCent } from "@/lib/rechnen";
import { einheitName } from "@/app/texte/einheitwahl";

/* ===========================================================================
   Die Startseite nach der Einrichtung. Seit dem 2026-11-03 (ADR 0454,
   Testlauf vom 2026-11-02, seit dem 2026-11-04 ADR 0457) zwei Bloecke unter
   den drei Knoepfen:

     Ueberblick (3/5)   monatliche Gesamtkaltmiete, vermietete Einheiten, der
                        Mieteingang (ADR 0458), die Kosten im laufenden
                        Abrechnungszeitraum (erst mit Kosten), die Objekte
                        mit Warndreieck - bleibt gleich gross
     To-dos (2/5)       was zu tun ist, je mit Weg, darunter „Demnächst“;
                        ohne To-do „Nichts zu tun“

   Die Seite rechnet kein Geld: Mieten und Summen je Abrechnung kommen vom
   Server (ADR 0109), die Summe ueber die Objekte addiert der Kern
   (`summeCent`), die Frist kommt aus der Prüfung der Abrechnung. Gezählt
   wird nur (Einheiten, Punkte), und Daten werden nur verglichen.
   =========================================================================== */

export type Aufgabe = {
  schluessel: string;
  titel: string;
  text?: string;
  aktion: string;
  href?: string;
  onClick?: () => void;
  /* Dringend (Dreieck) oder nur anstehend (Strich). */
  dringend: boolean;
  /* die Frist als eigene Marke neben dem Titel, statt
     im Satz darunter. */
  marke?: { text: string; titel?: string; ton: "neutral" | "pruefen" | "fehler" };
  /* die Haeuser als Liste, damit sie nach zwei Zeilen mit „und x
     weitere“ enden koennen (Ortsliste unten). */
  orte?: string[];
  /* Zu welchem Objekt der Punkt gehört, für die Zählung je Objekt. */
  objektId?: string;
};

export type Frist = { tage: number; ende: string };

/* Die dritte Kachel im Ueberblick (ADR 0457, Punkt 2). Der
   Mieteingang des letzten Monats, dessen Miete schon faellig war, vom Server.
   Zwei Wege, auch gemischt: das verbundene Bankkonto (#1509) und die
   Bestaetigung des Vermieters je Monat (ADR 0458). Die Kachel oeffnet das Fenster
   „Mieteingänge“ (components/mieteingaenge-karte.tsx). Seit #1539 vom Server
   (components/mieteingaenge.tsx); ohne Angabe steht keine Kachel da. */
export type Mieteingang = {
  /** Der Monat, JJJJ-MM. */
  monat: string;
  /** Mietverhältnisse, die für den Monat Miete schulden. */
  erwartet: number;
  /** Davon eingegangen, laut Bankkonto oder bestätigt; null: nichts bekannt. */
  eingegangen: number | null;
  /** Wann von Hand bestätigt. */
  bestaetigtAm?: string;
};

/* Die Beispielaufgabe fuer die Tour, wie die Beispielrechnung auf den
   Dokumenten (tour/laeuft.ts): ohne Aufgabe stand die Tour in Schritt 4 vor
   einer leeren Stelle und erklaerte etwas, das nicht da war ("ein
   verwirrender Screen", Projektinhaber, 2026-10-01). Sie traegt das Wort
   "Beispiel", fuehrt nirgendwohin und verschwindet mit der Tour. */
const BEISPIELAUFGABE: Aufgabe = {
  schluessel: "beispiel-tour",
  titel: "2 Rechnungen prüfen",
  text: "Beispiel, verschwindet nach der Tour",
  aktion: "Prüfen",
  dringend: false,
};

const heute = () => heuteOrtszeit();
/* In 90 Tagen, als JJJJ-MM-TT - die Grenze für „demnächst". Ein Datum,
   kein Geld. */
const in90Tagen = () => {
  const d = new Date();
  d.setDate(d.getDate() + 90);
  return heuteOrtszeit(d);
};

/* Namen im Satz: bis drei beim Namen, darüber die ersten zwei und die Zahl.
   So bleibt ein Satz bei 100 Objekten so kurz wie bei dreien. */
function nennen(namen: string[]): string {
  if (namen.length <= 1) return namen[0] ?? "";
  if (namen.length === 2) return `${namen[0]} und ${namen[1]}`;
  if (namen.length === 3) return `${namen[0]}, ${namen[1]} und ${namen[2]}`;
  return `${namen[0]}, ${namen[1]} und ${anzahl(namen.length - 2)} weitere`;
}

/* Ab wie vielen gleichen Punkten sie zu einem gebündelt werden. */
const BUENDELN_AB = 4;

/* Gelesene Mietverträge und Abrechnungen, die auf eine Antwort warten
   (ADR 0297, Entscheidung 3, Issue #744): mit kurzen Fragen, oder mit der
   Prüfseite. Der Weg führt auf die Prüfseite der Art, dort stehen die Fragen
   auf der Karte. Exportiert: die Zentrale zeigt denselben Punkt auch während
   der Einrichtung. Null, wenn keines wartet. */
export function rueckfrageAufgabe(rueckfragen: OffeneRueckfragen["dokumente"]): Aufgabe | null {
  const wartend = rueckfragen.filter((d) => d.stand.weg !== "ohne_pruefseite");
  if (wartend.length === 0) return null;
  const fragen = wartend.filter((d) => d.stand.weg === "fragen").length;
  return {
    schluessel: "rueckfragen",
    titel: wartend.length === 1 ? "Ein Dokument wartet auf Ihre Antwort" : `${anzahl(wartend.length)} Dokumente warten auf Ihre Antwort`,
    text: fragen === wartend.length
      /* Wie der Kasten ueber den Rueckfragen: sicher gelesen, ohne „kurze
         Frage“ (#922, Notizen 24 und 43), und ohne „Bitte“ (ADR 0334). */
      ? "Sicher gelesen, nur einzelne Angaben brauchen Ihre Antwort."
      : fragen === 0
        ? "Zu viele Angaben sind unsicher gelesen. Prüfen Sie sie."
        : `${anzahl(fragen)} mit Fragen, ${anzahl(wartend.length - fragen)} zum Prüfen.`,
    aktion: fragen > 0 ? "Beantworten" : "Prüfen",
    href: wartend[0].art === "mietvertrag" ? "/einrichtung/upload/mietvertraege/pruefen" : "/einrichtung/upload/abrechnung/pruefen",
    dringend: true,
  };
}

/** Alle Aufgaben aus dem, was die Seite geladen hat - dringende zuerst. */
export function aufgabenBilden({
  objekte,
  belege,
  abrechnungen,
  zustimmungen,
  rueckfragen = [],
  vorauszahlungsaenderungen = [],
  schreiben = [],
  fristen,
  lueckenZahl,
  onLuecken,
  onErstesMv,
}: {
  objekte: Objekt[];
  belege: Beleg[];
  abrechnungen: Abrechnung[];
  zustimmungen: OffeneZustimmung[];
  /** Gelesene Dokumente, die auf eine Antwort warten (ADR 0297). Ohne: keine. */
  rueckfragen?: OffeneRueckfragen["dokumente"];
  /** Offene Aenderungen der Vorauszahlung aus eigenen Abrechnungen (ADR 0325). Ohne: keine. */
  vorauszahlungsaenderungen?: Vorauszahlungsaenderung[];
  /** Mieterhoehungsschreiben, die eine Entscheidung brauchen (ADR 0227). Ohne: keine. */
  schreiben?: Schreibaufgabe[];
  fristen: Record<string, Frist>;
  lueckenZahl: number;
  onLuecken: () => void;
  /** Öffnet die Karte „Mietverhältnis anlegen" für Einheiten ohne jedes
      Mietverhältnis, statt auf die Mieterseite zu schicken (2026-09-30). */
  onErstesMv: (einheitIds: string[]) => void;
}): { aufgaben: Aufgabe[]; jeObjekt: Record<string, number> } {
  const liste: Aufgabe[] = [];
  const objektVon = (id: string | null) => objekte.find((o) => o.id === id);

  /* Rechnungen prüfen: die erste beim Namen, der Rest als Zahl. */
  const offen = belege.filter((b) => belegOffen(b).length > 0);
  if (offen.length > 0) {
    const b = offen[0];
    const wo = [b.lieferant.trim() || b.name, objektVon(b.objekt_id)?.bezeichnung].filter(Boolean).join(", ");
    liste.push({
      schluessel: "rechnungen",
      titel: `${anzahl(offen.length)} ${offen.length === 1 ? "Rechnung" : "Rechnungen"} prüfen`,
      text: offen.length === 1 ? `${wo}. Was nicht klar gelesen ist, geht erst geprüft in die Abrechnung.` : `${wo} und ${anzahl(offen.length - 1)} weitere.`,
      aktion: "Prüfen",
      /* Genau dorthin, wo etwas zu tun ist (Nico, 2026-10-30): eine Rechnung
         selbst, mehrere als Liste der offenen, und liegen alle an einem
         Objekt, nur dessen. */
      href: offen.length === 1 ? `/belege/${encodeURIComponent(b.id)}` : offeneRechnungenPfad(offen.map((x) => x.objekt_id)),
      dringend: true,
      objektId: b.objekt_id ?? undefined,
    });
  }

  /* Gelesene Dokumente, die auf eine Antwort warten (ADR 0297). */
  const wartet = rueckfrageAufgabe(rueckfragen);
  if (wartet) liste.push(wartet);

  /* Zustimmung zu einer Mieterhöhung (ADR 0119). */
  for (const z of zustimmungen) {
    for (const o of objekte) {
      o.einheiten.forEach((e, ei) => {
        const mv = e.mietverhaeltnisse.find((m) => m.id === z.mietverhaeltnis_id);
        if (!mv) return;
        const mieter = [mv.hauptmieter.vorname, mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ") || "Mieter";
        const betraege = z.kaltmiete_alt_cent !== null && z.kaltmiete_neu_cent !== null
          ? `: ${betragEur(z.kaltmiete_alt_cent)} auf ${betragEur(z.kaltmiete_neu_cent)} ab ${datum(z.gilt_ab)}`
          : ` ab ${datum(z.gilt_ab)}`;
        liste.push({
          schluessel: `zustimmung-${z.mietanpassung_id}`,
          titel: "Zustimmung zur Mieterhöhung offen",
          text: `${mieter}, ${einheitName(e.bezeichnung, ei + 1)}, ${o.bezeichnung}${betraege}.`,
          aktion: "Antwort eintragen",
          href: `/objekte/${encodeURIComponent(o.id)}`,
          dringend: true,
          objektId: o.id,
        });
      });
    }
  }

  /* Mieterhoehungsschreiben, die eine Entscheidung brauchen (ADR 0227,
     Issue #906). In der Einrichtung stehen sie nicht mehr, weil der Weg zur
     Dokumentseite dort aus der Einrichtung hinausfuehrte; danach hier, das
     erste mit seinem Satz vom Server, der Rest als Zahl. */
  if (schreiben.length > 0) {
    const s = schreiben[0];
    liste.push({
      schluessel: "schreiben",
      titel: schreiben.length === 1 ? "Ein Schreiben braucht Ihre Entscheidung" : `${anzahl(schreiben.length)} Schreiben brauchen Ihre Entscheidung`,
      text: schreiben.length === 1 ? s.satz : `${s.satz} Dazu ${anzahl(schreiben.length - 1)} weitere.`,
      aktion: "Ansehen",
      /* Mehrere: die Liste nach der Art gefiltert. „offen“ ginge nicht, ein
         Schreiben zaehlt dort nicht als offen (DOKUMENTGRUPPE `mietschreiben`). */
      href: schreiben.length === 1 ? `/dokumente/${encodeURIComponent(s.beleg_id)}` : "/dokumente?art=mietanpassung",
      dringend: false,
      objektId: s.objekt_id ?? undefined,
    });
  }

  /* Eine neue Vorauszahlung aus einer eigenen Abrechnung (ADR 0325, Punkt 8,
     #865): auch eine ohne Karte uebernommene verliert ihre Aenderung nicht.
     Die Liste bringt nur offene, Vorschlaege und Aufgaben. */
  if (vorauszahlungsaenderungen.length > 0) {
    const namen = mietverhaeltnisNamen(objekte);
    for (const v of vorauszahlungsaenderungen) {
      const { titel, text } = aenderungAufgabe(v, namen);
      liste.push({
        schluessel: `vorauszahlung-${v.beleg_id}`,
        titel,
        text,
        aktion: v.stand === "vorschlag" ? "Ansehen und eintragen" : "Zuordnen",
        href: `/dokumente/${encodeURIComponent(v.beleg_id)}`,
        dringend: false,
        objektId: v.objekt_id ?? undefined,
      });
    }
  }

  /* Fehlende Vorauszahlungen: die Karten zum Ergänzen. Die Personenzahl
     fragt die Abrechnung (ADR 0338, Nachpruefung #915). PLATZHALTER fuer den
     Satz: Wortlaut offen, Meldungsdurchsicht. */
  if (lueckenZahl > 0) {
    liste.push({
      schluessel: "luecken",
      titel: `${anzahl(lueckenZahl)} ${lueckenZahl === 1 ? "Angabe fehlt" : "Angaben fehlen"} bei Mietverhältnissen`,
      text: "Ohne Vorauszahlung lässt sich nicht abrechnen.",
      aktion: "Ergänzen",
      onClick: onLuecken,
      dringend: true,
    });
  }

  /* Abrechnung steht an: nicht abgeschlossen, und ihr Zeitraum ist vorbei.
     Je Jahr ein Punkt, mit der nächsten Frist und wer schon begonnen hat.
     Bis zum 2026-10-05 hiess "nicht abgeschlossen" hier `status === "entwurf"`,
     und der bleibt auch nach Freigabe und Versand stehen: die Startseite
     meldete erledigte Abrechnungen weiter (#643, ADR 0283). */
  const faellig = abrechnungen.filter((a) => !a.abgeschlossen && a.zeitraum_bis < heute());
  /* Je Name des Abrechnungsjahrs vom Server (ADR 0369, Punkt 5): ein Haus mit
     2024/2025 und eines mit 2025 sind zwei Aufgaben, nicht eine mit dem Namen
     des ersten (Pruefung zu #1040). */
  const jahre = [...new Set(faellig.map((a) => abrechnungsjahr(a)))].sort();
  for (const j of jahre) {
    const diese = faellig.filter((a) => abrechnungsjahr(a) === j);
    const begonnen = diese.filter((a) => a.lauf_schritt !== null);
    const offenListe = diese.filter((a) => a.lauf_schritt === null);
    const frist = diese.map((a) => fristen[a.id]).filter(Boolean).sort((x, y) => x.tage - y.tage)[0];
    /* nur die Haeuser; „Angefangen“ und „Noch nicht begonnen“
       sagten wenig (Lasse, 2026-11-02). */
    const orte = diese.map((a) => a.objekt_bezeichnung);
    const erste = begonnen[0] ?? offenListe[0];
    liste.push({
      schluessel: `abrechnung-${j}`,
      /* Der Name vom Server (ADR 0369, Punkt 5), etwa „2024/2025“. */
      /* ohne „steht an“, in einer To-do-Liste steht alles an
         (Lasse, 2026-11-02). */
      titel: `Betriebskostenabrechnung ${j}`,
      orte,
      marke: frist
        ? { text: frist.tage < 0 ? "Frist abgelaufen" : `noch ${anzahl(frist.tage)} Tage`, titel: `Frist bis ${datum(frist.ende)}`, ton: frist.tage < 0 ? "fehler" : frist.tage < 30 ? "pruefen" : "neutral" }
        : undefined,
      aktion: begonnen.length > 0 ? "Fortsetzen" : "Beginnen",
      href: erste.lauf_schritt
        ? `/abrechnungen/${encodeURIComponent(erste.id)}/${erste.lauf_schritt}`
        : `/abrechnungen/${encodeURIComponent(erste.id)}`,
      dringend: frist !== undefined && frist.tage < 30,
      objektId: diese.length === 1 ? erste.objekt_id : undefined,
    });
  }

  /* Leere Einheiten und endende Verträge. */
  for (const o of objekte) {
    o.einheiten.forEach((e, ei) => {
      const name = einheitName(e.bezeichnung, ei + 1);
      const zuDenMv = `/objekte/${encodeURIComponent(o.id)}/mietverhaeltnisse?einheit=${encodeURIComponent(e.id)}`;
      const mv = aktuellesMv(e);
      if (e.wird_vermietet && !mv) {
        const letztes = e.mietverhaeltnisse.filter((m) => !!m.ende).sort((x, y) => (x.ende! < y.ende! ? -1 : 1)).pop();
        const auszug = letztes?.ende ?? null;
        /* Ein vorlaeufiges Ende ist kein bekannter Auszugstag (ADR 0336,
           Nachpruefung #913): es traegt das Kennzeichen wie im Schritt
           Mieter. PLATZHALTER: Wortlaut offen, Meldungsdurchsicht. */
        const vorlaeufig = letztes?.ende_vorlaeufig ? ` (${VORLAEUFIG})` : "";
        liste.push({
          schluessel: `leer-${e.id}`,
          titel: `${name} steht leer`,
          text: auszug ? `${o.bezeichnung}, seit dem Auszug am ${datum(auszug)}${vorlaeufig}.` : `${o.bezeichnung}, ohne Mietverhältnis.`,
          aktion: "Mietverhältnis anlegen",
          /* Noch nie vermietet: das erste Mietverhältnis auf einer Karte.
             Nach einem Auszug gehört der neue Vertrag neben den alten. */
          ...(e.mietverhaeltnisse.length === 0 ? { onClick: () => onErstesMv([e.id]) } : { href: zuDenMv }),
          dringend: false,
          objektId: o.id,
        });
      }
      /* Nur was in den nächsten 90 Tagen endet - ein Vertrag, der in zwei
         Jahren ausläuft, braucht heute niemanden. */
      if (mv?.ende && mv.ende >= heute() && mv.ende <= in90Tagen()) {
        const mieter = [mv.hauptmieter.vorname, mv.hauptmieter.nachname].filter((x) => x.trim()).join(" ") || "Mieter";
        liste.push({
          schluessel: `endet-${mv.id}`,
          titel: "Mietverhältnis endet",
          text: `${mieter}, ${name}, ${o.bezeichnung}, zum ${datum(mv.ende)}.`,
          aktion: "Ansehen",
          href: zuDenMv,
          dringend: false,
          objektId: o.id,
        });
      }
    });
  }

  /* Freiwillig: noch keine Rechnung. */
  if (belege.length === 0) {
    liste.push({
      schluessel: "erste-rechnung",
      titel: "Noch keine Rechnung erfasst",
      text: "Rechnungen sind die Kosten, die die Abrechnung verteilt.",
      aktion: "Rechnung hinzufügen",
      href: "/belege/neu",
      dringend: false,
    });
  }

  /* Gleiche Punkte ab BUENDELN_AB zu einem: „12 Einheiten stehen leer"
     statt zwölf Zeilen. Die Zählung je Objekt nimmt die ungebündelte Liste. */
  const gebuendelt = buendeln(liste, "zustimmung-", (n, l) => ({
    titel: `${anzahl(n)} Zustimmungen zu Mieterhöhungen offen`,
    text: `${nennen(l.map((a) => a.text?.split(",")[0] ?? ""))}.`,
    aktion: "Ansehen",
    href: gemeinsamesZiel(l, "/objekte"),
  }));
  const zwei = buendeln(gebuendelt, "leer-", (n, l) => ({
    titel: `${anzahl(n)} Einheiten stehen leer`,
    text: `${nennen(l.map((a) => a.titel.replace(/ steht leer$/, "")))}.`,
    /* Sind alle noch nie vermietet, gehen die Karten der Reihe nach durch. */
    ...(l.every((a) => a.onClick)
      ? { aktion: "Mietverhältnisse anlegen", onClick: () => onErstesMv(l.map((a) => a.schluessel.slice("leer-".length))) }
      : { aktion: "Ansehen", href: gemeinsamesZiel(l, "/objekte") }),
  }));
  const drei = buendeln(zwei, "endet-", (n, l) => ({
    titel: `${anzahl(n)} Mietverhältnisse enden in den nächsten 90 Tagen`,
    text: `${nennen(l.map((a) => a.text?.split(",")[0] ?? ""))}.`,
    aktion: "Ansehen",
    href: gemeinsamesZiel(l, "/objekte"),
  }));
  /* Die offenen Punkte je Objekt, so wie die Objektseite sie zählt und
     auflistet (`objektPunkteZahl`). Bis zum 2026-10-09 zählte hier die Liste
     der Aufgaben, und dasselbe Objekt hatte auf beiden Seiten eine andere
     Zahl (Testlauf vom 2026-10-09). */
  const jeObjekt: Record<string, number> = Object.fromEntries(objekte.map((o) => [o.id, objektPunkteZahl(o, belege)]));
  return {
    aufgaben: [...drei.filter((a) => a.dringend), ...drei.filter((a) => !a.dringend)],
    jeObjekt,
  };
}

/* Ein Sammelpunkt fuehrt genau dorthin, wo seine Teile hinfuehren, wenn
   alle dasselbe Ziel haben (etwa die Mietverhaeltnisse eines Objekts); sonst
   zur Uebersicht (Nico, 2026-10-30: „immer genau da landen, wo man was
   machen muss“). */
export function gemeinsamesZiel(l: readonly Pick<Aufgabe, "href">[], sonst: string): string {
  const ziele = new Set(l.map((a) => a.href));
  const [einziges] = [...ziele];
  return ziele.size === 1 && einziges ? einziges : sonst;
}

/* Die Liste der offenen Rechnungen, vorgefiltert; liegen alle an einem
   Objekt, auch danach. */
export function offeneRechnungenPfad(objekte: readonly (string | null | undefined)[]): string {
  const ids = new Set(objekte);
  const [eines] = [...ids];
  return ids.size === 1 && eines ? `/dokumente?art=rechnung&stand=offen&objekt=${encodeURIComponent(eines)}` : "/dokumente?art=rechnung&stand=offen";
}

function buendeln(
  liste: Aufgabe[],
  praefix: string,
  zu: (n: number, l: Aufgabe[]) => Pick<Aufgabe, "titel" | "text" | "aktion" | "href" | "onClick">,
): Aufgabe[] {
  const gleiche = liste.filter((a) => a.schluessel.startsWith(praefix));
  if (gleiche.length < BUENDELN_AB) return liste;
  const erste = liste.findIndex((a) => a.schluessel.startsWith(praefix));
  const ohne = liste.filter((a) => !a.schluessel.startsWith(praefix));
  ohne.splice(erste, 0, { schluessel: `${praefix}alle`, dringend: gleiche[0].dringend, ...zu(gleiche.length, gleiche) });
  return ohne;
}

/* Ab wie vielen Einträgen eine Liste gekürzt wird, mit „Alle ansehen". */
const KURZ = 6;


export function StartUebersicht({
  profil,
  objekte,
  belege,
  abrechnungen,
  finanzen,
  zustimmungen,
  aufgaben,
  offene,
  mieteingang,
  onMieteingang,
}: {
  profil: Profil | null;
  objekte: Objekt[];
  belege: Beleg[];
  abrechnungen: Abrechnung[];
  finanzen: Finanzuebersicht | null;
  zustimmungen: OffeneZustimmung[];
  aufgaben: Aufgabe[];
  /* Was die Abrechnung je Objekt anhaelt, vom Server (ADR 0273). */
  offene?: OffenePunkteJeObjekt[] | null;
  /* Ohne Angabe keine dritte Kachel (ADR 0457). */
  mieteingang?: Mieteingang | null;
  /* Oeffnet das Fenster „Mieteingänge“ (ADR 0458). */
  onMieteingang?: () => void;
}) {
  const tourLaeuft = useRundgangLaeuft();
  const beispiel = tourLaeuft && aufgaben.length === 0;
  const liste = beispiel ? [BEISPIELAUFGABE] : aufgaben;
  const [alleAufgaben, setAlleAufgaben] = useState(false);
  /* Das angetippte Stueck des Kostenbalkens: am Touchgeraet gibt es kein
     Ueberfahren. Ein Tipp nennt Haus und Betrag unter dem Balken und hebt
     die Zeile des Hauses hervor, ein zweiter Tipp nimmt es zurueck (Lasse,
     2026-11-05). Kennung des Objekts oder "weitere". */
  const [balkenWahl, setBalkenWahl] = useState<string | null>(null);
  /* Am Handy fuehrt ein To-do nicht auf eine gesperrte Seite (#1519): es
     bleibt zu lesen, ohne Pfeil und ohne Klick. */
  const ziel = useZielAmHandy();
  const vermietbar = objekte.flatMap((o) => o.einheiten.filter((e) => e.wird_vermietet));
  const belegt = vermietbar.filter((e) => aktuellesMv(e) !== null);
  const g = finanzen?.gesamt;

  /* Demnächst: was in den nächsten 90 Tagen ein Datum hat, eine Art mit
     längerem Vorlauf so früh wie im Wochenrückblick (components/termine.ts,
     #1343; Stufen offen in #1346). */
  const termine = termineDemnaechst({ objekte, zustimmungen, abrechnungen, finanzen }, heute());

  const name = profil?.vorname?.trim() || profil?.anzeigename?.trim() || "";
  const tag = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const gezeigteAufgaben = alleAufgaben ? liste : liste.slice(0, KURZ);

  /* Im Dreieck nur, was die naechste Abrechnung des Objekts anhaelt
     (ADR 0454, Punkt 5); dieselbe Liste zeigt die Objektseite. */
  const warnungen = (o: Objekt): string[] => objektWarnungen(o, offene ?? [], belege).map((w) => w.text);

  /* Objekte: mit offenen Punkten zuerst, dann nach Namen. */
  const objekteSortiert = [...objekte].sort((x, y) => warnungen(y).length - warnungen(x).length || x.bezeichnung.localeCompare(y.bezeichnung, "de"));

  /* je Haus der laufende Abrechnungszeitraum, wie ihn der Server
     fuehrt (`zeitraum_beendet`). */
  const laufende = abrechnungen.filter((a) => a.zeitraum_beendet === false);
  const kostenLaufend = summeCent(laufende.map((a) => a.umlagefaehig_gesamt_cent));
  /* Die Kosten eines Hauses im laufenden Zeitraum, wie der Balken sie zeigt. */
  const kostenVon = (o: Objekt) => laufende.find((x) => x.objekt_id === o.id)?.umlagefaehig_gesamt_cent ?? 0;
  /* Die Liste zeigt KURZ Haeuser; die weiteren stehen im Balken als ein
     Stueck, damit kein Stueck ohne Legende bleibt (Nachtrag zu ADR 0454). */
  const weitere = objekteSortiert.slice(KURZ).filter((o) => kostenVon(o) > 0);
  const weitereCent = summeCent(weitere.map(kostenVon));

  /* Termine, die nicht schon als To-do dastehen (die Frist der
     Abrechnung und das Vertragsende sind dort). */
  const spaeter = termine.filter((t) => t.art !== "frist" && t.art !== "vertragsende");

  return (
    <>
      {/* Rechts neben dem Gruss die kleine Suche ueber Mieter, Einheiten und
          Objekte (#1610, Punkt 5); ist es zu schmal, steht sie darunter. Am
          Handy nicht: dort fuehrt kein Treffer auf eine offene Seite
          (ADR 0468). */}
      <header className="flex flex-wrap items-end justify-between gap-x-a5 gap-y-a3 pb-a2">
        <div>
          <h1>{name ? `Guten Tag, ${name}` : "Guten Tag"}</h1>
          <p className="mt-a2 text-klein text-text/60">{tag}</p>
        </div>
        <SucheZentrale className="nicht-am-handy w-full tablet:w-[22rem]" />
      </header>

      {/* --- Die drei Knoepfe: die erste Reihe unter dem Gruss (ADR 0454).
          Seit dem 2026-11-02 (#1448) nach Platz statt nach Fensterbreite:
          nebeneinander, solange jeder Knopf seinen Text in einer Zeile hat,
          sonst rutscht der letzte in eine eigene Zeile und füllt sie. Der
          Text bricht nie um. Die Auswahl „Zu einem Objekt“ ist weg, die
          Objekte stehen als Liste im Ueberblick (Testlauf 2026-11-02,
          Notiz 4).
          Seit dem 2026-11-04 (ADR 0457, Punkt 1): reicht der Platz nicht fuer alle drei,
          steht „Rechnung hinzufügen“ allein oben ueber die ganze Breite, die
          beiden anderen darunter. Die Grenze ist die Breite, die alle drei
          mit ihrem Text brauchen (gemessen 249 + 217 + 167 Pixel und zwei
          Abstaende, 665 Pixel), aufgerundet auf 42rem. */}
      {/* Am Handy steht dort nur ein Knopf, und eine Karte nur um ihn waere
          ein Kasten ohne Inhalt (Lasse, 2026-11-05, ADR 0468). */}
      <section aria-label="Neu erfassen" data-tour={ANKER.startNeu} className="mt-a5 glas flach-am-handy @container flex flex-wrap gap-a3 rounded-[var(--radius-behaelter)] p-a3">
        <Verweisknopf href="/belege/neu" art="primaer" className="grow shrink-0 basis-full @2xl:basis-auto whitespace-nowrap">
          <IconPlus />
          <RechnungOderDokument />
        </Verweisknopf>
        {/* Am Handy nur „Dokument hinzufügen“ (#1519, #1578). */}
        <Verweisknopf href="/abrechnungen" className="nicht-am-handy flex-[1_0_auto] whitespace-nowrap">Abrechnung erstellen</Verweisknopf>
        <Verweisknopf href="/objekte/neu" className="nicht-am-handy flex-[1_0_auto] whitespace-nowrap">Objekt anlegen</Verweisknopf>
      </section>

      {/* --- Ueberblick und To-dos (ADR 0454, Testlauf 2026-11-02). Der Ueberblick mit den
          Objekten links und gross, weil er immer gleich gross bleibt; die
          To-dos rechts, weil sie wechseln und leer sein koennen. 3/5 zu 2/5.
          Weggefallen: „Nächste Abrechnung“ und die Frist unter „Demnächst“
          (stehen in den To-dos), Cashflow und Ausgaben (Finanzen), „Zuletzt
          hinzugefügt“ (Dokumente). */}
      <div className="mt-a6 handy:mt-a4 grid gap-a5 desktop:grid-cols-5 desktop:items-start">
        <section aria-labelledby="ueberblick-titel" className="flex min-w-0 flex-col desktop:col-span-3" data-tour={ANKER.startBlick}>
          <h2 id="ueberblick-titel" className="mb-a2 px-a1 text-h3">Überblick</h2>
          <div className="glas @container rounded-[var(--radius-behaelter)]">
            {/* die beiden Zahlen als eigene Kacheln im Stil des
                Kostenblocks, damit sie sich von der Liste der Objekte abheben,
                auch wenn noch keine Kosten da sind (Lasse, 2026-11-02). */}
            {/* Mit dem Mieteingang drei Kacheln (ADR 0457). Jede liegt als
                Untergitter ueber drei Zeilen (Name, Zahl, Zusatz), damit die
                Zahlen auf einer Linie stehen, auch wenn ein Name umbricht.
                Nebeneinander erst, wenn der Ueberblick selbst breit genug
                ist, nicht nach der Fensterbreite: am Rand der Desktop-Breite
                waeren drei Kacheln je gut 110 Pixel schmal. Ist er schmaler,
                rutscht der Mieteingang in die zweite Zeile, und die Kosten
                stehen rechts daneben, so breit wie moeglich (Lasse,
                2026-11-03); sonst waeren es drei Zeilen. Breit loest sich die
                Huelle der zweiten Zeile auf (`contents`), der Mieteingang wird
                dritte Kachel und die Kosten eine Zeile darunter. */}
            {/* Am Handy ohne Abstand zwischen den Kacheln: beide gleich breit,
                die Linie dazwischen genau in der Mitte, und sie laeuft bis an
                die Linie ueber den Kosten (Lasse, 2026-11-05). */}
            <div className={"grid gap-a3 handy:gap-0 px-a2 pt-a2 pb-a3 handy:pt-0 " + (mieteingang ? "grid-cols-2 @xl:grid-cols-3" : "grid-cols-2")}>
              <dl className={KACHEL}>
                <dt className="text-klein text-text/60">Monatliche Gesamtkaltmiete</dt>
                <dd className="zahlen text-h3 font-semibold whitespace-nowrap">{g ? betragEur(g.monatsmieteAktuellCent) : "…"}</dd>
              </dl>
              {/* Am Handy durch eine Linie von der Gesamtkaltmiete getrennt,
                  und der Name in zwei Zeilen wie dort (Lasse, 2026-11-05). */}
              <dl className={KACHEL + " handy:border-l! handy:border-beige-32 handy:pl-a3"}>
                <dt className="text-klein text-text/60">Vermietete<br className="hidden handy:inline" /> Einheiten</dt>
                <dd className={"zahlen text-h3 font-semibold" + (belegt.length < vermietbar.length ? " text-taupe" : "")}>
                  {vermietbar.length === 0 ? "–" : `${anzahl(belegt.length)} von ${anzahl(vermietbar.length)}`}
                </dd>
              </dl>
              {mieteingang || kostenLaufend > 0 ? (
              <div className={"col-span-2 flex gap-a3 handy:border-t handy:border-beige-32" + (mieteingang ? " @xl:contents" : "")}>
              {mieteingang ? <MieteingangKachel m={mieteingang} allein={kostenLaufend === 0} onOeffnen={onMieteingang} /> : null}
            {/* die Rechnungen, die in die laufende Abrechnung jedes
                Hauses zaehlen, als ein Balken; die Liste darunter ist seine
                Legende. Je Haus die Summe vom Server (umlagefaehig, bestaetigt,
                ADR 0259), die Breiten setzt der Browser (flex-grow), gerechnet
                wird nichts. Ein Haus ohne Rechnung im laufenden Zeitraum hat
                keinen Eintrag und kein Stueck. */}
            {/* der ganze Block erst mit den ersten Kosten (Lasse,
                2026-11-02); vorher steht hier nichts. */}
            {kostenLaufend > 0 ? (
            <div className={"min-w-0 flex-[1_1_12rem] @xl:col-span-3 rounded-[16px] border border-beige-32 bg-beige-08 px-a3 pt-a2 pb-a3 " + FLACH_AM_HANDY}>
              {/* Einzahl, wenn alle laufenden Zeitraeume dieselben sind
                  (Lasse, 2026-11-02). Neben dem Mieteingang ist der Kasten
                  schmal: dann steht die Summe unter dem Namen. */}
              <div className="mb-a2 flex flex-wrap items-baseline justify-between gap-x-a3 gap-y-[2px]">
                <p className="min-w-0 text-klein text-text/60 hyphens-auto break-words">
                  {new Set(laufende.map((a) => `${a.zeitraum_von}–${a.zeitraum_bis}`)).size > 1 ? "Kosten in den laufenden Abrechnungszeiträumen" : "Kosten im laufenden Abrechnungszeitraum"}
                </p>
                {/* die Summe nur, wenn sie nicht 0 ist (Lasse,
                    2026-11-02); addiert im Kern, nicht hier. */}
                {kostenLaufend > 0 ? <span className="zahlen font-semibold whitespace-nowrap">{betragEur(kostenLaufend)}</span> : null}
              </div>
              {laufende.some((a) => a.umlagefaehig_gesamt_cent > 0) ? (
                <>
                {/* 15 statt 10 px hoch (Lasse, 2026-11-05). Jedes Stueck ist ein
                    Knopf: Ueberfahren zeigt den Hinweis wie bisher, Antippen
                    nennt Haus und Betrag darunter. */}
                <div className="flex h-[15px] gap-[2px]">
                  {objekteSortiert.slice(0, KURZ).map((o, i) => {
                    const a = laufende.find((x) => x.objekt_id === o.id);
                    return a && a.umlagefaehig_gesamt_cent > 0 ? (
                      <button
                        type="button"
                        key={o.id}
                        aria-pressed={balkenWahl === o.id}
                        aria-label={`${o.bezeichnung}: Kosten ${betragEur(a.umlagefaehig_gesamt_cent)}`}
                        onClick={() => setBalkenWahl((w) => (w === o.id ? null : o.id))}
                        className="group/teil relative block basis-0 cursor-pointer first:rounded-l-full last:rounded-r-full"
                        style={{ flexGrow: a.umlagefaehig_gesamt_cent }}
                      >
                        <span className={`block h-full rounded-[inherit] uebergang-bedien group-hover/teil:opacity-80 ${HAUSFARBE[i % HAUSFARBE.length]} ${balkenWahl !== null && balkenWahl !== o.id ? "opacity-40" : ""}`} />
                        <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-a2 hidden -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-knopf px-a2 py-a1 text-klein text-knopf-text [@media(hover:hover)]:group-hover/teil:block">
                          {o.bezeichnung} · {abrechnungsjahr(a)} · <span className="zahlen">{betragEur(a.umlagefaehig_gesamt_cent)}</span>
                        </span>
                      </button>
                    ) : null;
                  })}
                  {weitereCent > 0 ? (
                    <button
                      type="button"
                      aria-pressed={balkenWahl === "weitere"}
                      aria-label={`${anzahl(weitere.length)} ${weitere.length === 1 ? "weiteres Objekt" : "weitere Objekte"}: Kosten ${betragEur(weitereCent)}`}
                      onClick={() => setBalkenWahl((w) => (w === "weitere" ? null : "weitere"))}
                      className="group/teil relative block basis-0 cursor-pointer first:rounded-l-full last:rounded-r-full"
                      style={{ flexGrow: weitereCent }}
                    >
                      <span className={`block h-full rounded-[inherit] uebergang-bedien group-hover/teil:opacity-80 ${WEITERE_FARBE} ${balkenWahl !== null && balkenWahl !== "weitere" ? "opacity-40" : ""}`} />
                      <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-a2 hidden -translate-x-1/2 whitespace-nowrap rounded-[10px] bg-knopf px-a2 py-a1 text-klein text-knopf-text [@media(hover:hover)]:group-hover/teil:block">
                        {anzahl(weitere.length)} {weitere.length === 1 ? "weiteres Objekt" : "weitere Objekte"} · <span className="zahlen">{betragEur(weitereCent)}</span>
                      </span>
                    </button>
                  ) : null}
                </div>
                {(() => {
                  if (balkenWahl === null) return null;
                  if (balkenWahl === "weitere") {
                    return (
                      <p className="mt-a2 text-klein" aria-live="polite">
                        {anzahl(weitere.length)} {weitere.length === 1 ? "weiteres Objekt" : "weitere Objekte"}: <span className="zahlen font-semibold">{betragEur(weitereCent)}</span>
                      </p>
                    );
                  }
                  const o = objekteSortiert.find((x) => x.id === balkenWahl);
                  const a = laufende.find((x) => x.objekt_id === balkenWahl);
                  return o && a ? (
                    <p className="mt-a2 text-klein" aria-live="polite">
                      {o.bezeichnung}: <span className="zahlen font-semibold">{betragEur(a.umlagefaehig_gesamt_cent)}</span>
                    </p>
                  ) : null;
                })()}
                </>
              ) : null}
            </div>
            ) : null}
              </div>
              ) : null}
            </div>
            <div className="mx-a2 border-t border-beige-32" />
          <ul className="px-a2 pb-a2">
            {objekteSortiert.slice(0, KURZ).map((o, i) => {
              const leer = o.einheiten.filter((e) => e.wird_vermietet && !aktuellesMv(e)).length;
              const punkte = warnungen(o).length;
              const miete = finanzen?.objekte.find((f) => f.objekt_id === o.id)?.kennzahlen.monatsmieteAktuellCent;
              return (
                <li key={o.id} className="border-b border-beige-32 py-[4px] last:border-b-0">
                  {/* Hervorgehoben, solange sein Stueck im Balken angetippt ist. */}
                  <Link href={`/objekte/${encodeURIComponent(o.id)}`} className={"group flex items-center gap-a3 rounded-[16px] px-a2 py-a3 uebergang-bedien hover:bg-beige-08 active:bg-beige-16" + (balkenWahl === o.id ? " bg-beige-16" : "")}>
                    {/* Der Punkt ist die Legende des Kostenbalkens; ohne
                        Balken faellt er weg. */}
                    {kostenLaufend > 0 ? <span aria-hidden="true" className={`size-[10px] shrink-0 self-start mt-[7px] rounded-full ${HAUSFARBE[i % HAUSFARBE.length]}`} /> : null}
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold break-words">{o.bezeichnung}</span>
                      {/* die Miete in die Unterzeile, damit der Name
                          im Drittel nicht abgeschnitten wird. */}
                      <span className="block text-klein text-text/60">
                        {[`${anzahl(o.einheiten.length)} ${o.einheiten.length === 1 ? "Einheit" : "Einheiten"}`, leer > 0 ? `${anzahl(leer)} leer` : null].filter(Boolean).join(" · ")}
                        {/* Ohne Maus gibt es kein Ueberfahren des Balkens:
                            am Tablet steht der Betrag hier (Nachtrag zu
                            ADR 0454). */}
                        {kostenVon(o) > 0 ? <span className="hidden [@media(hover:none)]:inline"> · Kosten <span className="zahlen">{betragEur(kostenVon(o))}</span></span> : null}
                      </span>
                      {/* Unter Tablet-Breite steht die Kaltmiete unter dem
                          Namen statt rechts daneben: der Block rechts gab
                          keinen Platz ab, und der Name brach bei 360 px in
                          72 px mitten im Wort um (ADR 0468). Was sie ist,
                          sagt die Kachel darueber. */}
                      {miete !== undefined ? <span className="block zahlen font-semibold whitespace-nowrap tablet:hidden">{betragEur(miete)}</span> : null}
                    </span>
                    {punkte > 0 ? (
                      /* beim Ueberfahren des Dreiecks die offenen
                         Punkte des Hauses, dieselben, die die Objektseite
                         zaehlt (objekt-punkte.ts). */
                      <span className="group/warn relative grid size-[28px] shrink-0 place-items-center rounded-full bg-taupe-08 text-taupe">
                        <IconDreieck groesse={14} />
                        <span className="sr-only">{anzahl(punkte)} {punkte === 1 ? "Punkt" : "Punkte"} offen</span>
                        <span className="pointer-events-none absolute top-full right-0 z-20 mt-a2 hidden w-[280px] rounded-[12px] bg-knopf px-a3 py-a2 text-left text-klein text-knopf-text group-hover/warn:block">
                          <span className="block font-semibold">{anzahl(punkte)} {punkte === 1 ? "Punkt" : "Punkte"} offen</span>
                          {warnungen(o).map((w) => <span key={w} className="mt-a1 block">{w}</span>)}
                        </span>
                      </span>
                    ) : null}
                    {miete !== undefined ? (
                      <span className="hidden shrink-0 text-right tablet:block">
                        <span className="block zahlen font-semibold">{betragEur(miete)}</span>
                        <span className="block text-klein text-text/60">Monatliche Kaltmiete</span>
                      </span>
                    ) : null}
                    <IconPfeilRechts groesse={16} className="shrink-0 text-text/40 group-hover:text-text" />
                  </Link>
                </li>
              );
            })}
            {objekte.length > KURZ ? (
              <li>
                <Link href="/objekte" className="flex items-center gap-a3 rounded-[16px] px-a2 py-a3 text-klein font-semibold text-navy hover:bg-beige-08">
                  {/* Die Legende des grauen Stuecks im Balken. */}
                  {weitereCent > 0 ? <span aria-hidden="true" className={`size-[10px] shrink-0 rounded-full ${WEITERE_FARBE}`} /> : null}
                  <span>
                    Alle {anzahl(objekte.length)} Objekte ansehen
                    {weitereCent > 0 ? <span className="hidden font-normal text-text/60 [@media(hover:none)]:inline"> · weitere Kosten <span className="zahlen">{betragEur(weitereCent)}</span></span> : null}
                  </span>
                </Link>
              </li>
            ) : null}
          </ul>
          </div>
        </section>

        <section aria-labelledby="aufgaben-titel" className="flex min-w-0 flex-col desktop:col-span-2" data-tour={ANKER.startAufgaben} data-tour-leer={beispiel ? "" : undefined}>
          <h2 id="aufgaben-titel" className="mb-a2 px-a1 text-h3">
            To-dos
            {liste.length > 0 ? <Zahl n={liste.length} /> : null}
          </h2>
          <ul className="glas flex-1 rounded-[var(--radius-behaelter)] px-a2 py-a2">
            {/* ohne To-do ein ruhiger Satz statt einer leeren
                Flaeche; der Ueberblick daneben bleibt gleich gross. */}
            {liste.length === 0 ? (
              <li className="flex items-start gap-a3 px-a2 py-a3">
                <span aria-hidden="true" className="mt-[2px] grid size-[32px] shrink-0 place-items-center rounded-full bg-green text-white">
                  <IconHaken groesse={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">Nichts zu tun</span>
                  <span className="mt-[2px] block text-klein text-text/60">Neue To-dos erscheinen hier, sobald etwas ansteht.</span>
                </span>
              </li>
            ) : null}
            {gezeigteAufgaben.map((a) => {
              const inhalt = (
                <>
                  <span aria-hidden="true" className={"mt-[2px] grid size-[32px] shrink-0 place-items-center rounded-full " + (a.marke?.ton === "fehler" ? zeichenFlaeche.rot : a.dringend ? zeichenFlaeche.gelb : zeichenFlaeche.voll)}>
                    {a.dringend ? <VollDreieck groesse={16} /> : <VollBeleg groesse={16} />}
                  </span>
                  {/* Lange Woerter wie „Betriebskostenabrechnung“ trennen sich,
                      statt aus der Karte zu laufen (Lasse, 2026-11-04). */}
                  {/* zwei Zeilen wie die Haeuser im Ueberblick. Oben
                      der Titel, darunter Marke und Text nebeneinander, rechts
                      nur der Pfeil; das Wort des Knopfs beim Ueberfahren und
                      fuer Vorlesehilfen. */}
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold [text-wrap:balance] hyphens-auto break-words">{a.titel}</span>
                    {a.marke || a.text ? (
                      <span className="mt-a1 flex flex-col items-start gap-a1 text-klein text-text/60">
                        {a.marke ? (
                          <span title={a.marke.titel} className={"whitespace-nowrap rounded-full px-a2 py-[1px] font-medium zahlen " + (a.marke.ton === "fehler" ? "bg-red text-white" : a.marke.ton === "pruefen" ? "bg-taupe text-white" : "bg-beige-16 text-text/70")}>
                            {a.marke.text}
                          </span>
                        ) : null}
                        {/* Das Datum steht sonst nur beim Ueberfahren der
                            Marke; ohne Maus darunter (Nachtrag zu ADR 0454). */}
                        {a.marke?.titel ? <span className="hidden [@media(hover:none)]:block">{a.marke.titel}</span> : null}
                        {a.text ? <span className="min-w-0 whitespace-pre-line">{a.text}</span> : null}
                        {a.orte ? <Ortsliste namen={a.orte} /> : null}
                      </span>
                    ) : null}
                  </span>
                  {a.href && !ziel(a.href) ? null : (
                    <span title={a.aktion} className="shrink-0 self-center text-text/40 group-hover:text-navy">
                      <span className="sr-only">{a.aktion}</span>
                      <IconPfeilRechts groesse={16} />
                    </span>
                  )}
                </>
              );
              const klasse = "group flex w-full items-start gap-a3 rounded-[16px] px-a2 py-a3 text-left uebergang-bedien hover:bg-beige-08 active:bg-beige-16 cursor-pointer";
              return (
                /* Luft ueber und unter der Flaeche, damit sie beim
                   Ueberfahren nicht auf der Linie sitzt (Notiz 11). */
                <li key={a.schluessel} className="border-b border-beige-32 py-[4px] last:border-b-0">
                  {a.href && !ziel(a.href) ? <div className={RUHIG}>{inhalt}</div> : a.href ? <Link href={mitRueckziel(a.href, "/start")} className={klasse}>{inhalt}</Link> : <button type="button" onClick={a.onClick} className={klasse}>{inhalt}</button>}
                </li>
              );
            })}
            {aufgaben.length > KURZ ? (
              <li>
                <button type="button" onClick={() => setAlleAufgaben((x) => !x)} className="w-full rounded-[16px] px-a2 py-a3 text-left text-klein font-semibold text-navy hover:bg-beige-08 cursor-pointer">
                  {alleAufgaben ? "Weniger anzeigen" : `Alle ${anzahl(aufgaben.length)} anzeigen`}
                </button>
              </li>
            ) : null}
            {/* Termine im selben Aufbau wie die To-dos (Lasse,
                2026-11-02): Zeichen, Titel, darunter das Datum als Marke und
                der Ort, rechts der Pfeil. Titel und Ort trennt das erste Komma
                des Termintexts. */}
            {spaeter.length > 0 ? (
              <li className="mt-a2 border-t border-beige-32 px-a2 pt-a3 pb-a1 text-klein font-medium text-text/60">Demnächst</li>
            ) : null}
            {spaeter.slice(0, 3).map((t) => {
              const komma = t.text.indexOf(", ");
              const titel = komma < 0 ? t.text : t.text.slice(0, komma);
              const ort = komma < 0 ? null : t.text.slice(komma + 2);
              return (
                <li key={`${t.tag}-${t.text}`} className="border-b border-beige-32 py-[4px] last:border-b-0">
                  {ziel(t.href) ? (
                  <Link href={mitRueckziel(t.href, "/start")} className="group flex w-full items-start gap-a3 rounded-[16px] px-a2 py-a3 text-left uebergang-bedien hover:bg-beige-08 active:bg-beige-16">
                    <span aria-hidden="true" className={"mt-[2px] grid size-[32px] shrink-0 place-items-center rounded-full " + zeichenFlaeche.voll}>
                      <VollKalender groesse={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold [text-wrap:balance] hyphens-auto break-words">{titel}</span>
                      <span className="mt-a1 flex flex-col items-start gap-a1 text-klein text-text/60">
                        <span className="whitespace-nowrap rounded-full bg-beige-16 px-a2 py-[1px] font-medium zahlen text-text/70">{datum(t.tag)}</span>
                        {ort ? <span className="min-w-0">{ort}</span> : null}
                      </span>
                    </span>
                    <span className="shrink-0 self-center text-text/40 group-hover:text-navy">
                      <IconPfeilRechts groesse={16} />
                    </span>
                  </Link>
                  ) : (
                  <div className={RUHIG}>
                    <span aria-hidden="true" className={"mt-[2px] grid size-[32px] shrink-0 place-items-center rounded-full " + zeichenFlaeche.voll}>
                      <VollKalender groesse={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold [text-wrap:balance] hyphens-auto break-words">{titel}</span>
                      <span className="mt-a1 flex flex-col items-start gap-a1 text-klein text-text/60">
                        <span className="whitespace-nowrap rounded-full bg-beige-16 px-a2 py-[1px] font-medium zahlen text-text/70">{datum(t.tag)}</span>
                        {ort ? <span className="min-w-0">{ort}</span> : null}
                      </span>
                    </span>
                  </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}


/* die Haeuser eines To-dos auf hoechstens zwei
   Zeilen. Passt nicht alles, endet die zweite Zeile mit dem letzten Haus, das
   noch Platz hat, dessen Ende ausgeblasst, und „und x weitere“. Wie viele
   passen, misst der Browser an der echten Breite: die Liste nimmt so lange
   ein Haus weg, bis sie in zwei Zeilen steht. Gezaehlt, nicht gerechnet. */
function Ortsliste({ namen }: { namen: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [sichtbar, setSichtbar] = useState(namen.length);
  const [breite, setBreite] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const beobachter = new ResizeObserver(([e]) => setBreite(Math.round(e.contentRect.width)));
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);
  /* Neue Breite oder neue Liste: von vorn mit allen, waehrend des Renderns
     statt in einem Effekt. */
  const [gemessen, setGemessen] = useState({ breite, n: namen.length });
  if (gemessen.breite !== breite || gemessen.n !== namen.length) {
    setGemessen({ breite, n: namen.length });
    setSichtbar(namen.length);
  }
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const zeile = parseFloat(getComputedStyle(el).lineHeight);
    if (el.getBoundingClientRect().height > zeile * 2 + 1 && sichtbar > 1) setSichtbar((n) => n - 1);
  }, [sichtbar, breite]);

  const rest = namen.length - sichtbar;
  /* Alle Namen, nicht `nennen`: das kuerzt schon ab vier auf eine Zahl. */
  const alle = namen.length <= 1 ? (namen[0] ?? "") : `${namen.slice(0, -1).join(", ")} und ${namen[namen.length - 1]}`;
  if (rest === 0) return <span ref={ref} className="min-w-0 self-stretch">{alle}</span>;
  return (
    <span ref={ref} className="min-w-0 self-stretch">
      {namen.slice(0, sichtbar - 1).map((n) => `${n}, `).join("")}
      {/* Der letzte Name bricht nicht in sich um: sonst stand nur sein Rest
          („7“) blass am Anfang der zweiten Zeile, und „und x weitere“ rueckte
          ein (Lasse, 2026-11-04). Laenger als die Zeile, wird er abgeschnitten;
          sein Ende blasst ohnehin aus. */}
      <span className="inline-block max-w-full overflow-hidden whitespace-nowrap align-bottom [mask-image:linear-gradient(to_right,black_35%,transparent)]">{namen[sichtbar - 1]}</span>
      {" "}
      <span className="whitespace-nowrap font-medium text-text/80">und {anzahl(rest)} weitere</span>
    </span>
  );
}


/* Eine Kachel des Ueberblicks: Untergitter ueber Name, Zahl und Zusatz.
   Am Handy ohne eigene Flaeche: eine Kachel in der Karte nahm zweimal
   Innenabstand, und dem Text blieben 123 von 343 px (Lasse, 2026-11-05,
   ADR 0468). */
const FLACH_AM_HANDY = "handy:rounded-none handy:border-0 handy:bg-transparent handy:px-a2 handy:py-a3";
const KACHEL = "row-span-3 grid grid-rows-subgrid gap-y-[2px] rounded-[16px] border border-beige-32 bg-beige-08 px-a3 py-a2 " + FLACH_AM_HANDY;

const MONAT = new Intl.DateTimeFormat("de-DE", { month: "long" });

/* Die dritte Kachel, mit dem Bankkonto oder von Hand. Ocker, wenn
   eine Miete fehlt oder der Monat noch nicht bestaetigt ist, wie „Vermietete
   Einheiten“ bei Leerstand. Wer fehlt, sagt die Kachel nicht, „9 von 10“
   reicht (Lasse, 2026-11-03). Die ganze Kachel oeffnet das Fenster
   „Mieteingänge“; ein Knopf steht nicht darin. Neben den Kosten gibt sie
   nach, bis die Zahl gerade noch in einer Zeile steht (der Name darf
   umbrechen); allein ueber die ganze Breite. Gezaehlt und verglichen wird
   nur. */
function MieteingangKachel({ m, allein, onOeffnen }: { m: Mieteingang; allein: boolean; onOeffnen?: () => void }) {
  const monat = MONAT.format(new Date(`${m.monat}-15T12:00:00`));
  const offen = m.eingegangen === null;
  const auffaellig = offen || (m.eingegangen ?? 0) < m.erwartet;
  return (
    <dl className={KACHEL + " group relative content-start uebergang-bedien hover:bg-beige-16 has-[button:active]:bg-beige-32 " + (allein ? "flex-1" : "flex-[0_1_auto]")}>
      <dt className="text-klein text-text/60">
        {/* Der Knopf deckt mit `after` die ganze Kachel ab. */}
        <button type="button" onClick={onOeffnen} aria-haspopup="dialog" className="flex w-full items-start justify-between gap-a3 text-left cursor-pointer after:absolute after:inset-0 after:rounded-[16px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-navy">
          <span>Mieteingang {monat}</span>
          <IconPfeilRechts groesse={14} className="mt-[3px] shrink-0 text-text/40 group-hover:text-navy" />
        </button>
      </dt>
      <dd className={"zahlen text-h3 font-semibold whitespace-nowrap" + (auffaellig ? " text-taupe" : "")}>
        {offen ? "Nicht bestätigt" : `${anzahl(m.eingegangen ?? 0)} von ${anzahl(m.erwartet)}`}
      </dd>
      {!offen && m.bestaetigtAm ? (
        <dd className="text-klein text-text/60">bestätigt am {datum(m.bestaetigtAm)}</dd>
      ) : null}
    </dl>
  );
}

/* eine Farbe je Haus, Stufen derselben Farbe statt bunter Toene. */
const HAUSFARBE = ["bg-navy", "bg-navy/70", "bg-navy/45", "bg-navy/25"];
/* Eine To-do-Zeile ohne Ziel, am Handy (#1519): dieselbe Form, kein Klick. */
const RUHIG = "flex w-full items-start gap-a3 rounded-[16px] px-a2 py-a3 text-left";
/* Das Stueck fuer die Haeuser jenseits der Liste: grau, keine der Hausfarben. */
const WEITERE_FARBE = "bg-text/20";

/* Eine Zahl neben einer Überschrift, als kleine Pille statt „· 5". */
function Zahl({ n }: { n: number }) {
  return <span className="ml-a2 inline-block rounded-full bg-beige-16 px-a2 align-middle text-klein font-semibold zahlen">{anzahl(n)}</span>;
}
