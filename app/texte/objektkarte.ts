// Die kurzen Zeilen unter „Zu tun“ auf der Objektkarte (#1168): je Art eines
// offenen Punkts, wie ihn der Server schickt (`Serverhindernis`), ein paar
// Worte. Die ausfuehrlichen Saetze stehen auf der Startseite und in der
// Abrechnung; die Karte sagt nur, was anliegt.
//
// Vollstaendigkeit prueft der Typ: kommt am Server eine Art dazu, meldet tsc
// hier einen Fehler, wie in app/texte/hindernisse.ts.

import type { Serverhindernis } from "@/lib/vertrag";

export const ZU_TUN: { [K in Serverhindernis["art"]]: string } = {
  objekt_fehlt: "Objekt fehlt",
  keine_wohnung: "Einheit fehlt",
  kein_mietverhaeltnis: "Mietverhältnis fehlt",
  mietverhaeltnis_ungeprueft: "Mietverhältnis prüfen",
  auszug_vorlaeufig: "Auszug angeben",
  keine_vorauszahlung: "Vorauszahlung fehlt",
  vorauszahlung_geleistet_offen: "Gezahlte Vorauszahlung angeben",
  vorauszahlung_stichtag_offen: "Stichtag der Vorauszahlung angeben",
  // ADR 0519, Issue #1718. PLATZHALTER vom Server-Zweig, damit der Typ vollstaendig bleibt.
  bisheriger_betrag_offen: "Bisherige Vorauszahlung angeben",
  keine_personenzahl: "Personenzahl fehlt",
  personenzahl_bestaetigen: "Personenzahl bestätigen",
  keine_wohnflaeche: "Wohnfläche fehlt",
  keine_miteigentumsanteile: "Miteigentumsanteile fehlen",
  abrechnungsprinzip_offen: "Abrechnungsprinzip wählen",
  keine_rechnung: "Keine geprüfte Rechnung",
  beleg_ungeprueft: "Belege prüfen",
  rechnung_fehlt: "Rechnung fehlt",
  zahlungsangabe_fehlt: "Zahlungsmonat angeben",
  kein_schluessel: "Verteilung wählen",
  schluessel_nicht_durchgesehen: "Verteilung durchsehen",
  externe_ohne_betraege: "Messdienstbeträge fehlen",
  verbrauch_ohne_mengen: "Verbrauch fehlt",
  vorwegabzug_ohne_zeile: "Vorwegabzug zuordnen",
  nicht_umlagefaehig_verteilt: "Nicht umlegbare Kosten prüfen",
  /* ADR 0433, #1394. Durchgesehen mit #1599: bleibt so. */
  umlage_nicht_vereinbart: "Umlage klären",
  rechenkern: "Abrechnung prüfen",
};

export const ALLES_GEPRUEFT = "Alles geprüft";
export const NICHTS_OFFEN = "Nichts offen";
/* Nicht „kann erstellt werden“: ist sie fuer einen Teil der Mieter schon
   freigegeben, gilt das Jahr noch als faellig (Pruefung zu #1168). */
export const NICHTS_FEHLT = "Für die Abrechnung fehlt nichts mehr.";
export const weitere = (n: number) => (n === 1 ? "und 1 weiterer Punkt" : `und ${n} weitere Punkte`);
export const jahrLaeuft = (bis: string) => `Das Jahr läuft noch bis ${bis}.`;
