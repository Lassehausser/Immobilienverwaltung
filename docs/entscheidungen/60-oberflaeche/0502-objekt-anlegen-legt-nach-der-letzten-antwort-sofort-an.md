---
id: 0502
titel: Unter „Objekt anlegen“ klappt die Vertragskarte nach der letzten Antwort zu und das Mietverhältnis wird sofort angelegt, wie in der Einrichtung
status: entschieden
datum: 2026-11-16
bereich: oberflaeche
betrifft:
  - components/objekt-aus-unterlagen.tsx
  - components/pruefbildschirm.tsx
grundlage:
verwandt: [0297, 0333, 0417, 0419]
ersetzt:
geprueft: entfaellt
---

## Kontext

Unter „Objekt anlegen“ prüft der Vermieter die gelesenen Mietverträge auf
derselben Vertragskarte wie in der Einrichtung. Stellt das Lesen eine Frage
(ADR 0297), beantwortet er sie auf der Karte. In der Einrichtung klappt die
Karte nach der letzten Antwort sofort zu, und die Seite übernimmt den Vertrag
(ADR 0333, Punkt 3). Unter „Objekt anlegen“ fehlte dieser Weg. Die Seite holte
nach einer Antwort den Vorschlag nicht neu und übernahm nichts. Die
beantwortete Frage stand unverändert da.

Im Lauf vom 2026-11-15 hat Lasse dreimal geantwortet, zuletzt mit dem Beispiel
aus dem Fragetext, und kam nicht weiter (#1716, Notiz 10). Er hat entschieden
(Frage 9, 2026-11-16): nach der letzten Antwort gleich anlegen, wie in der
Einrichtung.

## Entscheidung

1. **Nach jeder Antwort holt „Objekt anlegen“ den Vorschlag dieses Vertrags
   neu.** Die Karte zeigt den neuen Stand der Fragen sofort, wie in der
   Einrichtung. Es gilt die Antwort auf die zuletzt gestartete Anfrage.
2. **Nach der letzten Antwort gilt ADR 0333, Punkt 3, auch hier.** Die Karte
   klappt sofort zu. Sagt der neue Stand „ohne Prüfseite“, legt die Seite das
   Mietverhältnis selbst an, und die Karte zeigt „übernommen“. Führt die
   Antwort nicht dorthin, lehnt der Server ab oder lädt der Stand nicht, geht
   die Karte mit Grund wieder auf.
3. **Ohne Antwort bleibt ADR 0417, Punkt 1.** Ein Vertrag, den das Lesen
   klar gelesen hat, ohne eine Frage zu stellen, zeigt unter „Objekt anlegen“
   weiter die Zusammenfassung mit „Anlegen“. Von selbst angelegt wird nur
   nach einer eigenen Antwort des Vermieters.

## Begründung

Die Antwort ist eine Handlung des Vermieters. Danach noch einmal „Anlegen“ zu
verlangen, ist eine zweite Bestätigung derselben Sache, und ohne neu geholten
Stand sah es aus, als sei die Antwort nicht angekommen. Die Einrichtung zeigt
seit ADR 0333, dass der Weg trägt.

Ein Vertrag ohne Frage hat der Vermieter dagegen noch nicht angesehen. Dort
bleibt der eine Knopf „Anlegen“ die Freigabe.

## Verworfene Alternativen

- **Nach der letzten Antwort die Zusammenfassung mit „Anlegen“ zeigen**
  (Frage 9, Gegenvorschlag). Das wäre ein zweiter Schritt für dieselbe
  Entscheidung; Lasse wollte den Weg der Einrichtung.
- **Auch klar gelesene Verträge ohne Frage von selbst anlegen**, wie in der
  Einrichtung. Das gehört nicht zu #1716 und widerspräche ADR 0417, Punkt 1.

## Folgen

- Ob ein aus dem Fragetext abgeschriebenes Beispiel („1. OG links“) als
  Antwort durchgehen darf, regelt diese ADR nicht. Für ein ganz vermietetes
  Haus entfällt die Frage mit #1717.

## Offene Punkte
