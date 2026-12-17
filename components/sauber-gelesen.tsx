"use client";

import { useState } from "react";
import { api, ApiFehler, type Belegeingabe, type BelegGespeichert } from "@/app/anbindung";
import type { Belegentwurf, Belegvorbelegung, DieselbeDatei } from "@/lib/vertrag";
import { kostenart } from "@/lib/katalog";
import { betragEur, datum } from "@/app/anbindung/format";
import { Knopf } from "./knopf";
import { Statusmarke } from "./status";
import { zeigtObjektZurueck } from "./objekt-zurueck";

/* ===========================================================================
   Eine sauber gelesene Rechnung mit einem Klick bestaetigen (Issue #793,
   Teil c; ADR 0306).

   "Sauber gelesen" sagt der Server, nicht die Seite: `vorbelegung.unklar`
   ist leer (#839, `unklaresDerRechnung` in lib/lesezustand.ts). Dann steht
   die Rechnung in der Sammelpruefung mit ihren Kostenarten da und einem
   Knopf, der sie so speichert, wie sie gelesen ist - ohne die Maske zu
   oeffnen. Lasse am 2026-10-06: "Sauber gelesene Rechnungen sollte ich nicht
   ueberpruefen muessen", und: ein Knopf je Dokument.

   Der Klick ist die Bestaetigung (harte Regel 8, ADR 0261 Punkt 8:
   "Vorbelegt heisst nicht geprueft"). Er geht ueber denselben Weg wie das
   Speichern in der Maske, `belegSpeichern` mit `vom_nutzer_geprueft`, und
   die Seite zeigt vorher, was gespeichert wird. Ein Sammelknopf fuer alle
   ist offen (Lasse) und hier nicht gebaut.
   =========================================================================== */

/** Ist die Vorbelegung sauber gelesen? Nur mit Aussage des Servers. */
export function sauberGelesen(v: Belegvorbelegung | null | undefined): v is Belegvorbelegung {
  return Array.isArray(v?.unklar) && v.unklar.length === 0;
}

type FuerEinenKlick = {
  dieselbe_datei?: (Partial<Pick<DieselbeDatei, "grund" | "erstes_exemplar" | "frei">> & Record<string, unknown>) | null; doppelverdacht?: unknown; uebernahme?: unknown;
  objekt_id?: string | null; objekt_umgehaengt_von?: string | null; vom_nutzer_geprueft?: boolean;
};

/**
 * Steht an dieser Rechnung der Ein-Klick-Knopf? Sauber gelesen, und weder
 * dieselbe Datei im Konto noch ein Doppelverdacht: deren Hinweis steht in der
 * Maske und soll nicht uebergangen werden (Issue #436, #795).
 *
 * Nur fuer offene Karten. Eine ohne Klick uebernommene Rechnung bekommt den
 * Knopf nicht (#793, 2026-10-14): er schickt die Lesung, nicht die seither
 * festgelegten Schluessel und Antworten, und der Server ersetzte damit die
 * Zeilen der Uebernahme.
 *
 * Auch nicht an einer Rechnung, die das Lesen an ein anderes Objekt gehaengt
 * hat (ADR 0352): der Hinweis mit „Zurück zu ‹Objekt›“ steht in der Karte,
 * und nach dem Bestaetigen gibt es keinen Weg zurueck mehr. Erst die Karte
 * oeffnen (Pruefung von objekt-zurueck, Runde 4).
 *
 * Ausnahme seit ADR 0367, Punkt 4: ein Exemplar derselben Datei behaelt den
 * Knopf, wenn es ohne Klick zaehlen darf (ADR 0365, Punkt 4). Seit #1109
 * sagt der Server das mit `dieselbe_datei.frei`: das zuerst hochgeladene,
 * und nur solange kein anderes bestaetigt oder uebernommen ist, auch in
 * keinem anderen Objekt. Bis zum 2026-10-22 stand der Knopf am ersten
 * Exemplar auch dann, wenn ein anderes schon bestaetigt war, und eine
 * Rechnung konnte doppelt zaehlen. Ohne `frei` (Nachbau) gilt die alte
 * Regel `erstes_exemplar`.
 */
export function einKlickMoeglich(b: FuerEinenKlick, v: Belegvorbelegung | null | undefined): v is Belegvorbelegung {
  return einKlickDenkbar(b) && sauberGelesen(v);
}

/**
 * Was davon die Belegliste schon sagt, ohne die Vorbelegung. Nur fuer diese
 * Rechnungen holt die Sammelpruefung den Entwurf (#1605, B-O3); bis zum
 * 2026-11-09 holte sie ihn fuer alle auf einmal, und die erste Karte wartete
 * dahinter.
 */
export function einKlickDenkbar(b: FuerEinenKlick): boolean {
  const umgehaengt = zeigtObjektZurueck({
    objekt_id: b.objekt_id ?? null,
    objekt_umgehaengt_von: b.objekt_umgehaengt_von ?? null,
    vom_nutzer_geprueft: b.vom_nutzer_geprueft ?? false,
  });
  const datei = b.dieselbe_datei;
  const ersteKopie = datei?.frei !== undefined
    ? datei.frei === true
    : datei?.grund === "hochgeladen" && datei.erstes_exemplar === true;
  return b.uebernahme !== "ungeprueft" && !umgehaengt && (!datei || ersteKopie) && !b.doppelverdacht;
}

/**
 * Die Vorbelegung in der Form, in der die Maske speichert. Reines Umfuellen,
 * kein Rechnen. Null, wenn eine Angabe fehlt, die die Maske verlangen
 * wuerde - dann bleibt es beim Oeffnen der Karte.
 */
export function eingabeAus(e: Belegentwurf): Belegeingabe | null {
  if (!e.objekt_id || !e.lieferant?.trim() || e.bruttobetrag_cent === null || e.positionen.length === 0) return null;
  const positionen: Belegeingabe["positionen"] = [];
  for (const p of e.positionen) {
    if (!p.kostenart_code || p.betrag_cent === null || !p.leistungszeitraum_von) return null;
    positionen.push({
      kostenart_code: p.kostenart_code,
      betrag_cent: p.betrag_cent,
      leistungszeitraum_von: p.leistungszeitraum_von,
      leistungszeitraum_bis: p.leistungszeitraum_bis ?? p.leistungszeitraum_von,
      umlageschluessel: p.umlageschluessel,
      einheit_id: p.umlageschluessel === "direktzuordnung" ? p.einheit_id : null,
      klaerung_antwort: "",
      betraege_je_einheit: {},
      betraege_je_zeitraum: [],
    });
  }
  return {
    objekt_id: e.objekt_id,
    lieferant: e.lieferant.trim(),
    rechnungsnummer: e.rechnungsnummer,
    rechnungsdatum: e.rechnungsdatum,
    zahlungsdatum: e.zahlungsdatum,
    bezahlt_im_jahr: e.bezahlt_im_jahr,
    /* Der Monat der Zahlung aus der Vorbelegung (ADR 0355; Pruefung,
       Befund 9). Die Vorbelegung traegt den gespeicherten Kopf des Belegs,
       einen Monat nur, wo einer gespeichert ist. Das Feld geht immer mit:
       ohne es leerte ein Jahr, das null ist oder nicht passt, beim Server
       auch den Monat (`neueZahlungsangabe` in lib/abfluss.ts). */
    bezahlt_im_monat: e.bezahlt_im_monat ?? null,
    bruttobetrag_cent: e.bruttobetrag_cent,
    notiz: e.notiz,
    vom_nutzer_geprueft: true,
    positionen,
  };
}

export function SauberGelesen({
  belegId,
  vorbelegung,
  onGespeichert,
}: {
  belegId: string;
  vorbelegung: Belegvorbelegung;
  onGespeichert: (g: BelegGespeichert) => void;
}) {
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const eingabe = eingabeAus(vorbelegung.entwurf);
  if (!eingabe) return null;

  async function bestaetigen() {
    setLaeuft(true);
    setFehler(null);
    try {
      onGespeichert(await api().belegSpeichern(belegId, eingabe!));
    } catch (f: unknown) {
      setFehler(f instanceof ApiFehler ? f.message : "Die Rechnung konnte nicht gespeichert werden. Öffnen Sie sie mit „Jetzt prüfen“.");
      setLaeuft(false);
    }
  }

  return (
    <div className="mt-a2">
      <ul className="text-klein text-text/70 zahlen">
        {eingabe.positionen.map((p, i) => (
          <li key={i}>
            {kostenart(p.kostenart_code)?.bezeichnung ?? "Kostenart"} · {betragEur(p.betrag_cent)} ·{" "}
            {p.leistungszeitraum_von === p.leistungszeitraum_bis
              ? datum(p.leistungszeitraum_von)
              : `${datum(p.leistungszeitraum_von)} – ${datum(p.leistungszeitraum_bis)}`}
          </li>
        ))}
      </ul>
      {/* Bis zum 2026-10-16 „Stimmt so, als geprüft speichern“ und daneben
          „Alles klar gelesen.“: eine Frage, wo Regel 9 eine Meldung verlangt,
          und ein „geprüft“, das es auf keinem Dokument mehr gibt (ADR 0306,
          Punkt 2 und 3; #1177, Punkt 4). Erst die Meldung, dann der Knopf. */}
      <Statusmarke art="erfolg" className="mt-a2">Alles Wichtige ist klar gelesen</Statusmarke>
      <div className="mt-a2">
        <Knopf art="sekundaer" groesse="klein" disabled={laeuft} onClick={() => void bestaetigen()}>
          {laeuft ? "Wird gespeichert …" : "Übernehmen"}
        </Knopf>
      </div>
      {fehler ? <p role="alert" className="mt-a1 text-klein text-red">{fehler}</p> : null}
    </div>
  );
}
