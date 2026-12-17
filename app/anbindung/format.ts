/* ===========================================================================
   Deutsches Zahlenformat, an einer Stelle.

   Regeln aus dem Designsystem: 1.240,00 · Flaechen als 72,50 m² · Waehrung
   als EUR nachgestellt · Datum als 04.03.2026. Wer formatiert, tut es hier,
   damit Tabellen und Karten dieselbe Schreibung haben.
   =========================================================================== */

const zahl = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });

/* Flaeche in Quadratmetern. Ohne Wert ein Gedankenstrich, kein "0 m²". */
export function flaeche(m2: number | null | undefined): string {
  return m2 == null ? "—" : `${zahl.format(m2)} m²`;
}

/* Ganze Anzahl, mit Tausenderpunkt ab 1.000. */
export function anzahl(n: number): string {
  return zahl.format(n);
}

/* Betrag aus Cent, ohne Waehrung: 4.812,40. Die Waehrung steht als "EUR"
   nachgestellt, wo sie gebraucht wird - in Tabellenspalten traegt sie der
   Spaltenkopf. Ohne Wert ein Gedankenstrich. */
const cent = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
export function betrag(centwert: number | null | undefined): string {
  return centwert == null ? "—" : cent.format(centwert / 100);
}

/* Betrag aus einer Eingabe im deutschen Format in Cent: "1.234,56", "1234,5",
   "1234" - auch mit "EUR" dahinter. Nicht lesbar oder negativ -> null. Kein
   Runden: mehr als zwei Nachkommastellen sind nicht lesbar. */
export function centAus(text: string): number | null {
  const t = text.replace(/\s|EUR/g, "");
  if (!t) return null;
  if (!/^(\d{1,3}(\.\d{3})*|\d+)(,\d{1,2})?$/.test(t)) return null;
  const [ganz, dez = ""] = t.replace(/\./g, "").split(",");
  const cent = Number(ganz) * 100 + Number((dez + "00").slice(0, 2));
  return Number.isSafeInteger(cent) ? cent : null;
}

/* Wie `centAus`, aber ein Minus davor ist erlaubt: fuer eine Rabatt- oder
   Nachlasszeile einer Rechnung (ADR 0402, #1092). Nur dort; jedes andere Feld
   nimmt weiter keinen negativen Betrag. „-15,00“ und „− 15,00“ -> -1500. */
export function centAusMitVorzeichen(text: string): number | null {
  const t = text.trim();
  const minus = /^[-−–]/.test(t);
  const ohneZeichen = centAus(minus ? t.slice(1) : t);
  return ohneZeichen === null ? null : minus ? -ohneZeichen : ohneZeichen;
}

/* Betrag mit nachgestellter Waehrung: 8.760,05 EUR. Fuer Summen und
   Einzelwerte ausserhalb von Tabellen. */
export function betragEur(centwert: number | null | undefined): string {
  return centwert == null ? "—" : `${betrag(centwert)} EUR`;
}

/* Datum als 04.03.2026. Ungueltig oder leer -> Gedankenstrich. */
const tag = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
export function datum(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : tag.format(d);
}

/* Uhrzeit als 07:12. */
const zeit = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" });
export function uhrzeit(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : zeit.format(d);
}

/* Liegt der Zeitpunkt am heutigen Kalendertag? */
export function istHeute(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  const h = new Date();
  return (
    d.getFullYear() === h.getFullYear() &&
    d.getMonth() === h.getMonth() &&
    d.getDate() === h.getDate()
  );
}

/* Tag und Monat ohne Jahr: "01.01." - fuer wiederkehrende Termine. */
export function tagMonat(iso: string | null | undefined): string {
  if (!iso || iso.length < 10) return "—";
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
}

/* Monat und Jahr ausgeschrieben: "März 2026". */
const monat = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" });
export function monatJahr(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : monat.format(d);
}

/* Prozent aus Hundertsteln, wie der Rechenkern sie liefert: 437 -> "4,37 %".
   Ohne Wert ein Gedankenstrich, kein "0,00 %" - unbekannt ist nicht null. */
export function prozent(hundertstel: number | null | undefined): string {
  return hundertstel == null ? "—" : `${cent.format(hundertstel / 100)} %`;
}

/* Hundertstel Prozent aus einer Eingabe: "3,25" -> 325, "3" -> 300. Nicht
   lesbar oder negativ -> null. Hoechstens zwei Nachkommastellen. */
export function hundertstelAus(text: string): number | null {
  const t = text.replace(/\s|%/g, "");
  if (!t) return null;
  if (!/^\d+(,\d{1,2})?$/.test(t)) return null;
  const [ganz, dez = ""] = t.split(",");
  return Number(ganz) * 100 + Number((dez + "00").slice(0, 2));
}

/* Ein Faktor aus Zehnteln: 224 -> "22,4". Ohne Wert ein Gedankenstrich. */
const zehntel = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
export function faktor(wert: number | null | undefined): string {
  return wert == null ? "—" : zehntel.format(wert / 10);
}

/* Monat aus "JJJJ-MM" kurz: "2025-03" -> "Mär". Fuer Achsen, wo das Jahr
   schon in der Ueberschrift steht. */
const MONATE_KURZ = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
export function monatKurz(jahrMonat: string): string {
  const m = Number(jahrMonat.slice(5, 7));
  return MONATE_KURZ[m - 1] ?? jahrMonat;
}

/* Jahr aus einem ISO-Datum ("2026-01-01" -> "2026"). Leer bleibt leer. */
export function jahr(isoDatum: string | null | undefined): string {
  return isoDatum && isoDatum.length >= 4 ? isoDatum.slice(0, 4) : "";
}

/* Der Name einer Abrechnung: „2025“ oder „2024/2025“, vom Server (ADR 0369,
   Punkt 5; #1040). Die Oberflaeche baut ihn nicht selbst; ohne Angabe - im
   Nachbau - das Jahr, in dem der Zeitraum beginnt. */
export function abrechnungsjahr(a: { jahr_bezeichnung?: string; zeitraum_von: string }): string {
  return a.jahr_bezeichnung?.trim() || jahr(a.zeitraum_von);
}
