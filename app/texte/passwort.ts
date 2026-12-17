/* ===========================================================================
   Saetze rund um das Passwort (#699, ADR 0452): die Seite „Passwort setzen“
   hinter dem Link aus `scripts/lege-person-an.mjs --link` und der Hinweis
   auf der Anmeldeseite.

   **Platzhalter:** an wen man sich fuer einen neuen Link wendet, bestimmt
   Lasse (#699, Punkt 5). Bis dahin steht „bei uns“; wer die Kontaktangabe
   einsetzt, aendert sie hier und nirgends sonst.
   =========================================================================== */

export const MINDESTLAENGE_PASSWORT = 10;

export const PASSWORT_SETZEN_EINLEITUNG = "Legen Sie Ihr Passwort fest. Danach sind Sie angemeldet.";

export const PASSWORT_HILFE = `Mindestens ${MINDESTLAENGE_PASSWORT} Zeichen.`;

/* Der Link ist abgelaufen, schon benutzt oder fehlt ganz. Gilt fuer den
   Fehler, den Supabase im Fragment schickt, und fuer die 401 vom Server. */
export const LINK_UNGUELTIG = "Dieser Link gilt nicht mehr.";
export const LINK_UNGUELTIG_RAT =
  "Er ist abgelaufen oder wurde schon benutzt. Einen neuen Link bekommen Sie bei uns.";

/* Auf der Anmeldeseite unter dem Formular. */
export const PASSWORT_VERGESSEN = "Passwort vergessen? Melden Sie sich bei uns, dann bekommen Sie einen neuen Link.";
