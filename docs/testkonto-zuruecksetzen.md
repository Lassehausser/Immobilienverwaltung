# Testkonto zurücksetzen

Für einen Testlauf, der bei null beginnt, etwa die Einrichtung wie ein neuer
Kunde. Der alte Lauf geht dabei nicht verloren: Er wird vorher vollständig in
der Datenbank archiviert, damit sich später messen lässt, wie gut gelesen und
zugeordnet wurde. → ADR 0264, ADR 0265

## Kurzfassung

Im Repository, auf aktuellem `main`:

```bash
node scripts/konto-zuruecksetzen.mjs --email <deine-adresse>                  # Probe, ändert nichts
node scripts/konto-zuruecksetzen.mjs --email <deine-adresse> --wirklich \
  --notiz "2026-10-03, Einrichtung, zwei Häuser"                              # archivieren, dann leeren
node scripts/laeufe.mjs                                                       # alte Läufe ansehen
```

Danach im Browser abmelden oder ein privates Fenster nehmen (siehe unten,
„Was bleibt“).

## Einmal einrichten

1. **`.env` im Repository** mit mindestens:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

   Den Schlüssel gibt Lasse weiter oder er steht im Supabase-Dashboard unter
   Project Settings → API. Er gehört nie in einen Commit.
2. **Supabase-CLI verknüpfen**, einmal je Ordner:

   ```bash
   npx supabase link --project-ref <projektkennung>
   ```

   Die Projektkennung steht im Dashboard in der Adresse des Projekts. Die CLI
   fragt dabei nach dem Datenbankpasswort. Die Verknüpfung liegt danach in
   `supabase/.temp/` und ist nicht versioniert. Ein neuer Arbeitsbaum braucht
   sie deshalb neu, oder man kopiert die Dateien aus `supabase/.temp/` eines
   verknüpften Ordners hinüber.
3. **Aktueller Stand**:

   ```bash
   git switch main && git pull
   ```

   Ohne Migration 0083 in der Datenbank bricht der Befehl mit „Das Archiv fehlt
   in der Datenbank“ ab, und es geschieht nichts.

## Die Probe

```bash
node scripts/konto-zuruecksetzen.mjs --email <deine-adresse>
```

Läuft einmal durch alles, was das echte Zurücksetzen tut, und nimmt es am Ende
selbst zurück. Zeigt, was archiviert und geleert würde, Tabelle für Tabelle,
dazu die Zahl der Dateien. Nur die Kopien der Dateien prüft sie nicht, die
entstehen erst beim echten Lauf.

Die Probe darf auch ein Agent ausführen.

## Das echte Zurücksetzen

```bash
node scripts/konto-zuruecksetzen.mjs --email <deine-adresse> --wirklich --notiz "<was für ein Lauf>"
```

- Läuft **nur im eigenen Terminal**. Der Befehl fragt nach der Adresse und
  verweigert ohne Terminal. Ein Agent kann ihn deshalb nicht auslösen.
- Die **Notiz** steht später in der Liste der Läufe. Am nützlichsten sind
  Datum, Bereich und was getestet wurde.

Was geschieht, in dieser Reihenfolge:

1. Jede Datei des Kontos wird in den Eimer `laeufe` kopiert, aus `belege`
   wie aus `ausgang`.
2. In **einer** Transaktion:
   - jede Zeile des Kontos nach `laeufe.zeile`;
   - die Prüfung, dass jede Datei eine gleich große Kopie hat;
   - das Profil löschen, womit alles mitgeht, was am Konto hängt;
   - nachzählen, ob in jeder Tabelle genau das verschwunden ist, was
     archiviert ist.

   Scheitert irgendetwas davon, wird **nichts gelöscht**, und die Kopien
   werden wieder entfernt.
3. Erst danach werden die Originaldateien gelöscht.

Während der paar Sekunden der Transaktion müssen andere Schreibvorgänge kurz
warten, auch die des anderen Kontos.

## Was bleibt

- **Die Anmeldung** (E-Mail, Passwort). Sonst nichts, auch nicht der Name:
  Die Einrichtung beginnt bei Schritt 1 wie für einen neuen Kunden.
- **Im Browser** liegen noch Tour, Entwürfe und das Anmeldetoken des alten
  Laufs. Für einen Lauf wie ein neuer Kunde abmelden oder ein privates Fenster
  nehmen. Das soll die Oberfläche künftig selbst aufräumen (#617).

## Alte Läufe ansehen

```bash
node scripts/laeufe.mjs
node scripts/laeufe.mjs --email <adresse>          # nur die eines Kontos
```

Je Lauf zeigt die Liste:

- Datum, Konto, Notiz und Code-Stand;
- wie viele Belege und Dateien archiviert wurden;
- **Felder**: wie viele gelesene Werte stehen gelassen, berichtigt, ergänzt
  oder geleert wurden, aus `feldabgleich`. Das ist die Kennzahl für die
  Genauigkeit des Lesens;
- **Zuordnung**: ob vorgeschlagene Häuser, Wohnungen und Mietverhältnisse
  genommen wurden, aus `zuordnungsabgleich`;
- **Verlauf** und **Absagen**: wie viele frühere Stände festgehalten sind und
  wie oft eine Anfrage abgewiesen wurde oder scheiterte.

Einen Lauf auf die Platte holen, etwa zum Nachbauen im Testlauf-Skill:

```bash
node scripts/laeufe.mjs --holen <kennung oder ihr anfang> --ziel ~/Documents/hausverwaltung-testlaeufe/<ordner>
```

Das schreibt `daten/<tabelle>.json` je Tabelle und `original/<eimer>/<pfad>`
je Datei. Der Ordner enthält echte Daten und gehört nie ins Repository.

## Selbst abfragen

Das Archiv ist das Schema `laeufe`. Die Anwendung sieht es nicht, gelesen wird
es mit der CLI:

```bash
npx supabase db query --linked "select id, archiviert_am, email, notiz from laeufe.lauf order by archiviert_am"
npx supabase db query --linked "select zeile->>'feld' feld, zeile->>'ausgang' ausgang, count(*)
  from laeufe.zeile where tabelle = 'feldabgleich' group by 1, 2 order by 1, 2"
```

Jede archivierte Zeile steht unverändert als jsonb in `laeufe.zeile.zeile`, mit
dem Namen ihrer Tabelle in `tabelle`. Die Dateien stehen dort als
`storage.objects`. Ihre Kopien liegen im Eimer `laeufe` unter
`<lauf>/<eimer>/<alter pfad>`.

## Wenn etwas nicht geht

| Meldung | Bedeutung | Was tun |
|---|---|---|
| `Cannot find project ref` | Der Ordner ist nicht mit Supabase verknüpft | Schritt 2 unter „Einmal einrichten“ |
| `Das Archiv fehlt in der Datenbank` | Migration 0083 ist nicht eingespielt | `npx supabase db push` auf aktuellem `main` |
| `Das Konto ist schon leer` | Kein Profil da | Nichts, es ist schon zurückgesetzt |
| `--wirklich nur im eigenen Terminal` | Ohne Terminal aufgerufen, etwa aus einem Agenten | Selbst im Terminal ausführen |
| `Andere schreiben gerade` | Zwanzig Sekunden lang war eine Tabelle belegt | Kurz warten, noch einmal |
| `Dateien ohne gleich grosse Kopie` | Eine Kopie fehlt | Noch einmal versuchen. Gelöscht wurde nichts |
| `Archiv und Loeschung decken sich nicht` | Etwas wäre ohne Archiv verloren gegangen, etwa eine neue Tabelle, die der Archivweg nicht kennt | Lasse Bescheid geben. Gelöscht wurde nichts |
| `Originaldateien liegen noch im Ordner` | Der Lauf ist archiviert, nur alte Dateien blieben liegen | Im Dashboard unter Storage entfernen |

## Einen alten Lauf löschen

Es gibt dafür noch keinen Befehl (ADR 0264, Offene Punkte). Von Hand: die Zeile
in `laeufe.lauf` löschen, wodurch `laeufe.zeile` mitgeht, und im Dashboard den
Ordner `<lauf>/` im Eimer `laeufe`. Vorher fragen: Das Archiv ist die
Messgrundlage für beide.
