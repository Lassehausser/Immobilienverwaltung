---
id: 0162
titel: Die persönlichen Angaben fragen nur, was die Abrechnung braucht
status: entschieden
datum: 2026-09-22
bereich: oberflaeche
betrifft:
  - components/profilformular.tsx
  - app/einrichtung/profil/page.tsx
  - docs/oberflaeche/onboarding-texte.md
grundlage: []
verwandt: [0132, 0140, 0145]
ersetzt:
geprueft: entfaellt
---

## Kontext

Schritt 2 der Einrichtung fragte sieben Dinge: Vor- und Nachname,
Telefonnummer, eine weitere E-Mail-Adresse, die Rechtsform, gegebenenfalls die
Angaben zur Gesellschaft — und eine Anschrift unter der Überschrift
„Rechnungsadresse". Telefon und zweite Adresse waren freiwillig.

Der Projektinhaber hat das am 2026-09-22 durchgesehen und vier Dinge
beanstandet:

1. **Telefon und weitere E-Mail** seien zwar freiwillig, „erzeugen aber
   trotzdem Aufwand. Raus damit."
2. **Die Rechnungsadresse** brauche man „erst beim Bezahlen, also dorthin
   verschieben" — Name und Anschrift des Vermieters dagegen brauche die
   Abrechnung selbst, die „bleiben drinnen".
3. **Die Platzhalter „Nico" und „Weber"** sähen aus wie bereits ausgefüllte
   Werte.
4. **Drei Namen für eine Sache:** der Knopf hieß „Weiter zu den Unterlagen",
   der Schritt in der Leiste „Objekt", der nächste Bildschirm „Mietverträge".

## Entscheidung

**Telefon und weitere E-Mail-Adresse entfallen in der Einrichtung.** Unter
„Einstellungen" bleiben sie. `Profilformular` bekommt dafür `knapp`; die
Einrichtung setzt es, die Einstellungsseite nicht.

**Die Anschrift bleibt, ihre Überschrift ändert sich.** Aus
„Rechnungsadresse" wird **„Ihre Anschrift"**, mit dem Info-Text „Sie steht im
Kopf jeder Abrechnung, die Sie versenden." Bei einer Gesellschaft heißt sie
weiter „Anschrift der Gesellschaft".

**Die Platzhalter der Namensfelder heißen „z. B. Maria" und
„z. B. Musterfrau".**

**Der Knopf heißt „Weiter zu den Mietverträgen"** — nach dem Bildschirm, der
folgt.

## Begründung

**Freiwillig ist nicht kostenlos.** Ein Feld, das niemand ausfüllen muss,
kostet trotzdem einen Blick und die Überlegung, ob es wichtig ist. In einer
Einrichtung, die jemand zum ersten Mal durchläuft, ist das der teuerste
Augenblick. Unter „Einstellungen" ist es umgekehrt: wer dort ist, sucht
gezielt und hat Zeit.

**Die Überschrift war schlicht falsch.** Die Felder darunter sind die
Anschrift, die im Kopf jeder Abrechnung steht — nachzulesen im Abschluss des
Abrechnungslaufs, der sie als „Vermieter: {Name}, {Anschrift}" setzt. Eine
Rechnungsadresse wäre die, an die **wir** dem Vermieter eine Rechnung
schicken. Die gibt es noch nicht, und wenn es sie gibt, gehört sie zur
Bezahlung. Der Projektinhaber hat beides in einem Atemzug gesagt — dass die
Rechnungsadresse zum Bezahlen gehört und dass Name und Anschrift bleiben. Das
ist kein Widerspruch: es sind zwei Dinge, die bisher einen Namen trugen.

**Ein Platzhalter, der wie ein Wert aussieht, ist einer.** „Nico" im Feld
Vorname liest sich als bereits eingetragen — zumal es der Vorname des
Projektinhabers ist. „z. B." macht die Absicht unmissverständlich, ohne das
Beispiel zu verlieren.

**Drei Namen für einen Weg sind zwei zu viel.** Der Knopf nennt jetzt das
Ziel, wie die übrigen Knöpfe der Einrichtung auch (ADR 0140: „Weiter zu den
Objekten", „Weiter zum Prüfen").

## Verworfene Alternativen

**Telefon und weitere E-Mail ganz streichen, auch aus den Einstellungen.**
Wörtlich „raus damit", aber die Felder stehen im Datenmodell und werden
gespeichert; ohne Formular käme niemand mehr an einen eingetragenen Wert
heran. Der Unterschied zwischen Einrichtung und Einstellungen ist billiger und
verliert nichts.

**Die Anschrift wirklich in die Bezahlung verschieben.** Dann fehlte sie der
Abrechnung, die sie in ihrem Kopf führt — der Vermieter müsste sie beim ersten
Versand nachtragen. Die Bezahlung gibt es zudem noch nicht.

**Den Schritt in der Leiste „Mietverträge" nennen.** Dann hätte die Leiste den
Namen des ersten Bildschirms statt den des Ergebnisses, und die vier weiteren
Bildschirme desselben Schritts hießen anders als er. Der Knopf nennt das
nächste Bild, die Leiste den Abschnitt — das ist der Unterschied, den ADR 0140
schon zieht.

**Die Platzhalter ganz weglassen.** Ein leeres Feld sagt nicht, ob „Weber" mit
oder ohne Titel gemeint ist. Das Beispiel hilft; nur darf es nicht wie eine
Eingabe aussehen.

## Folgen

- `components/profilformular.tsx`: neue Eigenschaft `knapp`; Telefon und
  weitere E-Mail stehen in einem Zweig, der in der Einrichtung nicht gezeichnet
  wird. Die Anschrift trägt die neue Überschrift und den Info-Text in **beiden**
  Fällen, nicht nur bei der Gesellschaft.
- `app/einrichtung/profil/page.tsx`: `knapp` gesetzt, Knopftext geändert.
- Die Einstellungsseite (`app/(anwendung)/einstellungen/konto/page.tsx`) ist
  nicht angefasst und zeigt weiter alles.
- **2026-09-22:** Die Platzhalter sind noch einmal geändert worden. „z. B. Maria"
  und „z. B. Musterfrau" standen untereinander und haben die Vorrede zweimal
  gezeigt; alle übrigen Felder der Anwendung tragen seit jeher den nackten
  Beispielwert („Lindenallee", „40474", „HRB 12345"). Jetzt: „Maria" und
  „Musterfrau", also der klassische Beispielname statt der Vorrede — er wird als
  Beispiel erkannt, ohne es anzusagen. Mitgezogen: der Gesellschaftsname von
  „Weber Immobilien GbR" auf „Musterfrau Immobilien GbR", weil „Weber" derselbe
  beliebige echte Name war. Die Regel steht jetzt in
  `docs/oberflaeche/ARBEITSWEISE.md`, Abschnitt „Sprache im Produkt".
- **2026-09-22:** Beim Nachsehen aufgefallen und mit behoben: die vier
  Adressfelder sind am Server Pflicht (`lib/server/profil.ts`, `maengel()`),
  trugen in der Oberfläche aber keinen Stern, und `profilBereit()` fragte sie
  nicht ab. Der Knopf ließ sich drücken, der Server sagte nein, und der Satz
  „Die Angaben sind nicht vollständig." nannte das Feld nicht. Jetzt: Stern an
  allen vieren, `profilMaengel()` als einzige Stelle, an der steht was fehlt,
  Knopf nie gesperrt, Fokus ins erste fehlende Feld, und die Absage des
  Servers als Liste über `components/maengelliste.tsx`. Dasselbe auf
  `app/(anwendung)/einstellungen/konto/page.tsx`, damit die strengere Prüfung
  dort nicht zu einem gesperrten Knopf ohne Begründung wird. Die Platzhalter
  der Anschrift heißen jetzt „Musterstraße", „12", „12345", „Musterstadt" —
  „Lindenallee 14a, 40474 Düsseldorf" war eine plausible echte Adresse.
  → Muster aus ADR 0160
- **2026-09-22:** Die Regel von oben hat eine Ausnahme bekommen, und zwar in
  derselben Sitzung, in der sie entstanden ist. „Musterstraße" und
  „Musterstadt" sagen selbst, dass sie Beispiele sind; „12" und „12345" können
  das nicht und sehen aus wie schon eingetragene Werte. Deshalb: nackte Zahlen
  tragen „z. B." davor, sprechende Wörter nicht. Durchgezogen über vierzehn
  Platzhalter in fünf Dateien — nicht nur auf dem Bildschirm, der den Anlass
  gab. Die sechs „0,00" bleiben ohne Vorrede: sie sind kein Beispiel, sondern
  der Nullwert eines Geldfeldes, das null sein darf.
- **2026-09-22:** Die Mieternamen nachgezogen, letzte Stelle mit beliebigen
  echten Namen: „Anna Berger" → „Erika Mustermann", „Bernd Berger" →
  „Max Mustermann" (`components/mietverhaeltnisse-erfassung.tsx`). Der
  gemeinsame Nachname bleibt mit Absicht: er zeigt, dass die zweite Person zum
  Haushalt gehört und nicht eine zweite Partei ist. „Musterfrau" wäre hier
  falsch gewesen — so heißt der Vermieter im Formular davor.

## Offene Punkte

- 2026-09-22: **Das Datenfeld heißt am Server weiter `rechnungsadresse`.**
  Die Oberfläche nennt es jetzt, was es ist; das Modell nicht. Ob es umbenannt
  wird — und ob daneben eine echte Rechnungsadresse für die Bezahlung
  entsteht —, gehört in den Kern und ist als Änderungswunsch zu stellen, sobald
  die Bezahlung ansteht.
- 2026-09-22: **Zwei Platzhalter tragen noch einen Namen ohne „z. B.":**
  „Weber Immobilien GbR" bei der Gesellschaft. Dort ist die Verwechslung
  unwahrscheinlicher, weil das Feld seltener leer bleibt — geprüft ist das
  nicht.
