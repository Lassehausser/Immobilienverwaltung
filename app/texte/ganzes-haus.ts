/* ===========================================================================
   Das ganze Haus an einen Mieter vermietet (ADR 0507, #1717).

   Der Satz am Kaestchen ist Lasses Wortlaut (ADR 0507, Punkt 4). „Haus“
   steht auf der Wortliste (ADR 0145, dort „Objekt“); hier meint es den
   Mietgegenstand, wie der Mieter ihn kennt, nicht das Objekt im Bestand.
   Die Ausnahme dafuer steht in scripts/pruefe-woerter.mjs.
   =========================================================================== */

/** Das Kaestchen auf der Pruefseite des Mietvertrags. */
export const GANZES_HAUS_KAESTCHEN = "Das ganze Haus ist an einen Mieter vermietet";

/** Der Name der Einheit ohne Hauswort auf dem Blatt, wie `GANZES_HAUS` in
    lib/beleg/ganzes-haus.ts. Nur fuer den Nachbau; am Server setzt ihn der Kern. */
export const GANZES_HAUS_NAME = "Ganzes Haus";

/** Der Knopf an der Frage nach der Lage: die Antwort `ganzes_haus`. */
export const GANZES_HAUS_KNOPF = "Ganzes Haus vermietet";
