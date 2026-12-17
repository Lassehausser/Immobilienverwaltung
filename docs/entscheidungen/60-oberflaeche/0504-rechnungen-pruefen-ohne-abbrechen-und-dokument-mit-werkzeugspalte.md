---
id: 0504
titel: In „Rechnungen prüfen“ verlässt kein Knopf die Reihe, ein Dokument mit offener Arbeit öffnet im selben Tab mit Werkzeugspalte, und die Zentrale führt zurück zu „Objekt anlegen“
status: entschieden
datum: 2026-11-16
bereich: oberflaeche
betrifft:
  - components/rechnungsmaske.tsx
  - app/(anwendung)/belege/pruefen/page.tsx
  - app/(anwendung)/dokumente/[id]/page.tsx
  - app/(anwendung)/start/page.tsx
  - app/rueckziel.ts
grundlage:
verwandt: [0221, 0373, 0477, 0473]
ersetzt:
geprueft: entfaellt
---

## Kontext

Im Lauf vom 2026-11-15 hat Lasse in „Rechnungen prüfen“ 16 Rechnungen
übernommen und an der siebzehnten „Abbrechen“ geklickt. Der Knopf war ein
fester Verweis auf die Dokumentenliste, auch mitten in der Reihe. Seine Wahl an
der Rechnung, die Liste „Erledigt“ und der Weg zurück zu „Objekt anlegen“
waren weg. Aus der Zentrale führte nichts dorthin zurück (#1719, Notiz 21).

Im selben Lauf öffnete er aus „Rechnungen prüfen“ ein Dokument ohne Objekt.
Es ging in einem neuen Tab auf, wie ADR 0373, Punkt 3, und ADR 0477, Punkt 6,
es für das Ansehen vorsehen. Dort war aber etwas zu tun: zuordnen,
zusammenfügen, entfernen. Die Handlungen standen hinter „Weitere“, eine
Objektwahl gab es auf der Seite nicht, und „Zurück“ führte zur ganzen
Dokumentenliste (#1721, Notizen 13 und 15).

Lasse hat am 2026-11-16 entschieden (#1719, Frage 25; #1721, Fragen 16 und
19): „Abbrechen“ heißt anders oder fällt weg, die Zentrale bekommt einen
deutlichen Knopf zurück, die Dokumentseite eine Werkzeugspalte, und ein
Dokument mit offener Arbeit öffnet im selben Tab. Nico hat am selben Tag
entschieden, dass „Abbrechen“ in der Reihe wegfällt, und die Entwürfe für
Werkzeugspalte, Kopf und Zentrale angenommen.

## Entscheidung

1. **In „Rechnungen prüfen“ verlässt kein Knopf in der Karte die Reihe.**
   „Abbrechen“ fällt in der Karte einer noch nicht geprüften Rechnung weg.
   Hinaus geht es über den Verweis oben, über die Seitenleiste oder, ohne die
   Reihe zu verlassen, über „Jetzt prüfen“ an einer anderen Rechnung. Bei
   einer schon geprüften Rechnung bleibt „Abbrechen“: es setzt die Felder
   zurück (ADR 0221) und verlässt nichts.
2. **Der Verweis oben ist ein Knopf.** Er ist der Ausgang der Seite und steht
   deshalb als kleiner Knopf da, nicht als Text in Kleinschrift.
3. **„Erledigt“ übersteht das Verlassen.** Die übernommenen Rechnungen der
   Reihe bleiben im Speicher des Browser-Tabs. Wer die Seite verlässt oder
   neu lädt, findet sie wieder oben.
4. **Ein Dokument, an dem etwas zu tun ist, öffnet im selben Tab.** Das gilt
   in „Rechnungen prüfen“ für die Dokumente ohne Objekt. Der Verweis trägt das
   Rückziel mit der ganzen Adresse, Abfrage eingeschlossen. Der Knopf zurück
   heißt „Zurück zu Rechnungen prüfen“. Das ersetzt für diesen Fall ADR 0373,
   Punkt 3, und ADR 0477, Punkt 6. Was nur angesehen wird, öffnet weiter
   einen neuen Tab.
5. **Die Dokumentseite hat eine Werkzeugspalte.** Steht das Blatt allein,
   also ohne Prüfkarte und ohne übernommene Angaben daneben, steht rechts
   davon eine Spalte mit allen Handlungen untereinander:
   - Objekt wählen, solange das Dokument keines hat und nicht geprüft ist,
   - beim Mietverhältnis ablegen und Art ändern, wo sie heute stehen,
   - zusammenfügen, Seite nachreichen und Dokument entfernen.

   „Weitere“ fällt dort weg. Wo eine Prüfkarte oder die übernommenen Angaben
   das Blatt tragen, bleibt es wie bisher.
6. **Der Kopf sagt „ohne Objekt“.** Hat ein Dokument kein Objekt, steht das in
   der Zeile unter dem Namen.
7. **Unten führt „Zurück“ zum Rückziel.** Kam der Vermieter mit Rückziel,
   führt der Knopf unten dorthin und heißt wie der Knopf oben. Ohne Rückziel
   bleibt „Zurück zu den Dokumenten“.
8. **Die Zentrale führt zurück zu „Objekt anlegen“.** Solange dort etwas
   offen ist, steht über der Hauptkarte eine Karte mit einem Knopf dorthin.
   Ob etwas offen ist, sagt der Server: noch gelesen wird, ein Vertrag ist
   offen, oder Dokumente des Stapels warten auf Zuordnung oder Prüfung. Ist
   nichts offen, steht die Karte nicht da. Der Wortlaut ist ein Platzhalter;
   den endgültigen legt Lasse fest.

## Begründung

Ein Knopf, der „Abbrechen“ heißt, wird als „diese Sache nicht“ gelesen, nicht
als „den ganzen Ablauf verlassen“. In einer Reihe gibt es zu einer einzelnen
Rechnung nichts abzubrechen: was nicht übernommen ist, bleibt offen. Einen
Namen, der den Ausgang ehrlich nennt, brauchte es dann nicht, denn der
Ausgang steht schon oben.

Was der Vermieter getan hat, darf ein Verlassen nicht löschen. Die Liste
„Erledigt“ ist die einzige Spur der Arbeit auf dieser Seite.

Die Regel „Ansehen im neuen Tab“ war für das reine Nachsehen gedacht. Bei
einem Dokument ohne Objekt ist der Verweis keine Ansicht, sondern der Weg zur
Arbeit daran, und die gehört in denselben Tab mit Weg zurück. Erst
zusammen mit der Werkzeugspalte findet der Vermieter dort, was er tun kann,
ohne „Weitere“ zu suchen.

## Verworfene Alternativen

- **„Abbrechen“ umbenennen in „Später“ oder „Überspringen“.** Von Lasse als
  Vorschlag abgelehnt; einen besseren Namen gab es nicht, und der Ausgang
  steht schon oben.
- **Die Eingabe an der offenen Rechnung beim Verlassen von selbst als Entwurf
  speichern.** Wäre ein Schreiben am Server beim Verlassen der Seite, ohne
  Handlung des Vermieters. Bleibt offen; bis dahin gibt es „Als Entwurf
  speichern“ in der Karte.
- **Alle Dokumente aus „Rechnungen prüfen“ im selben Tab öffnen.** Dann
  verlöre reines Nachsehen die Stelle in der Reihe, wie vor #1605.

## Folgen

- 2026-11-16: Gebaut in einer eigenen Einreichung, Teil von #1719 und #1721.

## Offene Punkte

- [ ] 2026-11-16: Reines Ansehen im neuen Tab: dort heißt der Knopf „Zurück zur Prüfung“
      und schließt den Tab (#1721, Frage 19). Nicht mit dieser Entscheidung
      gebaut.
- [ ] 2026-11-16: Der Wortlaut des Knopfes in der Zentrale (Lasse).
