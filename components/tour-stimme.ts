/* ===========================================================================
   Die Stimme der Tour (components/tour-film.tsx): je Satz eine Aufnahme
   unter public/tour/stimme/. Seit dem 2026-10-20 (Nico).

   **Die Aufnahme gehoert zum Wortlaut, nicht zur Nummer.** Die Tour sucht
   die Datei ueber den Satz. Aendert sich ein Satz, findet sie keine
   Aufnahme mehr und schweigt dort, statt etwas anderes zu sagen als der
   Text; der Test components/__tests__/tour-stimme.test.ts wird rot, bis der
   Satz neu aufgenommen und hier eingetragen ist.

   Aufgenommen mit ElevenLabs, Stimme "German Narration - Clear Professional
   Voice. Helmut Clark", Modell v4, Geschwindigkeit 1,00, Stabilitaet 50,
   Aehnlichkeit 75. Neue Saetze mit genau diesen Einstellungen, sonst hoert
   man den Wechsel. → ADR 0405
   =========================================================================== */

export const STIMME_ORDNER = "/tour/stimme/";

export const STIMME: readonly { datei: string; satz: string }[] = [
  { datei: "tour-01.mp3", satz: "Willkommen in Ihrer Zentrale. Hier sehen Sie die wichtigsten Dinge auf einen Blick." },
  { datei: "tour-02.mp3", satz: "Die drei häufigsten Handgriffe zuerst: eine Rechnung hinzufügen, eine Abrechnung erstellen oder ein Objekt anlegen." },
  { datei: "tour-03.mp3", satz: "Rechts stehen Ihre To-dos. Klicken Sie darauf, werden Sie direkt an den richtigen Ort geführt." },
  { datei: "tour-04.mp3", satz: "Im Überblick sehen Sie die Kaltmiete im Monat, die vermieteten Einheiten und Ihre Objekte." },
  { datei: "tour-05.mp3", satz: "Weiter zu Ihren Objekten: Klicken Sie links in der Leiste auf „Objekte“." },
  { datei: "tour-06.mp3", satz: "Unter Objekte finden Sie jedes Objekt mit seiner Kaltmiete. Die Angaben stammen aus Ihren Mietverträgen." },
  { datei: "tour-07.mp3", satz: "Klicken Sie auf das Objekt, um es zu öffnen." },
  { datei: "tour-08.mp3", satz: "Im Objekt stehen oben die Kaltmiete und wie viele Einheiten vermietet sind." },
  { datei: "tour-09.mp3", satz: "Jede Einheit steht hier mit Mieter, Fläche und Kaltmiete." },
  { datei: "tour-10.mp3", satz: "Jetzt zu den Rechnungen: Klicken Sie links auf „Dokumente“." },
  { datei: "tour-11.mp3", satz: "Hier liegen Ihre Rechnungen und Verträge, jedes mit seinem Stand." },
  { datei: "tour-12.mp3", satz: "Greifen Sie das Dokument mit Ihrer Maus und schieben Sie es auf die Liste. So laden Sie neue Dokumente hoch." },
  { datei: "tour-13.mp3", satz: "Die Software liest Datum, Absender, Kostenart und Betrag aus der Rechnung." },
  { datei: "tour-14.mp3", satz: "Danach prüfen Sie das Ergebnis. Was noch zu prüfen ist, zeigt die Zahl oben." },
  { datei: "tour-15.mp3", satz: "Aus den Rechnungen wird die Abrechnung: Klicken Sie links auf „Abrechnungen“." },
  { datei: "tour-16.mp3", satz: "Für die Abrechnung sammelt die Software die Kosten des Jahres, nach Kostenart." },
  { datei: "tour-17.mp3", satz: "Jede Kostenart wird nach ihrem Schlüssel verteilt, etwa nach Wohnfläche oder Personen. Klicken Sie auf den ersten Schlüssel." },
  { datei: "tour-18.mp3", satz: "Unten steht, was die Mieter insgesamt tragen." },
  { datei: "tour-19.mp3", satz: "Für jeden Mieter sehen Sie, ob er nachzahlt oder Geld zurückbekommt." },
  { datei: "tour-20.mp3", satz: "Sie sehen jede Abrechnung durch und geben sie frei. Drücken Sie bei jedem Mieter auf „Freigeben“." },
  { datei: "tour-21.mp3", satz: "Erst nach Ihrer Freigabe geht die Abrechnung an den Mieter." },
  { datei: "tour-22.mp3", satz: "Zum Schluss Ihre Zahlen: Klicken Sie links auf „Finanzen“." },
  { datei: "tour-23.mp3", satz: "Unter Finanzen sehen Sie, was Ihr Objekt im Jahr einbringt." },
  { datei: "tour-24.mp3", satz: "Von der Kaltmiete gehen Kosten, Zinsen und Tilgung ab. Was übrig bleibt, ist Ihr Cashflow." },
  { datei: "tour-25.mp3", satz: "Rechts sehen Sie, welche Betriebskosten die Mieter tragen und welche bei Ihnen bleiben." },
  /* Das Feedback vor dem Abschied (#1532). Die Nummern folgen der
     Aufnahme, nicht der Reihe im Film. */
  { datei: "tour-27.mp3", satz: "Fällt Ihnen etwas auf, klicken Sie unten rechts auf „Feedback“." },
  { datei: "tour-28.mp3", satz: "Mit „Etwas auf der Seite zeigen“ klicken Sie auf die Stelle, die Sie meinen. Der Klick löst dort nichts aus, Sie schreiben nur dazu." },
  { datei: "tour-26.mp3", satz: "Das war die Tour. Viel Spaß mit Tectum!" },
];

/* Die Aufnahme zu einem Satz, oder null, wenn es keine gibt. */
export function stimmeFuer(satz: string): string | null {
  const e = STIMME.find((x) => x.satz === satz);
  return e ? STIMME_ORDNER + e.datei : null;
}
