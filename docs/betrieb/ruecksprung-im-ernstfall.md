# Rücksprung im Ernstfall

Was zu tun ist, wenn die Datenbank der Tester kaputt oder verloren ist und
eine Sicherung zurück muss. → ADR 0465, ADR 0450; Issue #1426

**Diese Anleitung ist ungeübt.** Geübt ist bisher nur der Rücksprung in eine
Wegwerfdatenbank im GitHub-Lauf (`docs/betrieb/online-stellen.md`, Schritt 6).
Der zeigt, dass die Sicherung vollständig ist. Ob die Schritte unten die
Tester wieder arbeiten lassen, zeigt erst ein Durchlauf. Wo ein Schritt auf
Vermutung beruht, steht das dabei.

Was du brauchst: den privaten Schlüssel der Sicherung (Passwortmanager oder
Ausdruck), den Zugang zum Eimer bei Tigris, Zugang zu Supabase, GitHub und
Fly, und am Mac `openssl`, `psql` und die Supabase-CLI.

---

## 1. Anhalten

Damit niemand in eine halbe Datenbank schreibt:

```bash
fly scale count 0 --app <name>
```

Den Testern Bescheid geben, dass die Anwendung bis auf Weiteres nicht geht.

## 2. Wohin zurückgespielt wird

**Immer in ein neues, leeres Projekt** (ADR 0465). Nie in die beschädigte
Datenbank: dort stehen Zeilen, die mit der Sicherung zusammenstoßen, und was
davon gilt, lässt sich nicht sauber sagen.

Der kostenlose Tarif erlaubt zwei Projekte je Organisation (ADR 0450). Für ein
drittes entweder das beschädigte Projekt löschen, sobald klar ist, dass nichts
daraus mehr gebraucht wird, oder die Organisation für diese Zeit auf Pro
stellen. Die Übungsdatenbank nicht dafür opfern.

Das neue Projekt einrichten wie in `online-stellen.md`, Schritt 1, Punkte 1
bis 8. Die Kennung **noch nicht** in `supabase/projekte.json` eintragen.

## 3. Sicherung holen und öffnen

In einem Ordner außerhalb des Repositorys. Welche Nacht: in der Regel die
letzte vor dem Schaden. Die Ordner im Eimer heißen nach dem Datum.

```bash
aws s3 cp s3://<eimer>/<JJJJ-MM-TT>/sicherung.tar.gz.enc . --endpoint-url https://fly.storage.tigris.dev
```

```bash
aws s3 cp s3://<eimer>/<JJJJ-MM-TT>/schluessel.txt.enc . --endpoint-url https://fly.storage.tigris.dev
```

Den privaten Schlüssel als Datei `privat.pem` in diesen Ordner legen, dann:

```bash
openssl pkeyutl -decrypt -inkey privat.pem -pkeyopt rsa_padding_mode:oaep -in schluessel.txt.enc -out schluessel.txt
```

```bash
openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 -in sicherung.tar.gz.enc -out sicherung.tar.gz -pass file:schluessel.txt
```

```bash
tar -xzf sicherung.tar.gz && rm privat.pem schluessel.txt
```

Danach liegen im Ordner `ablage/` die Datenbank, die Dateien und die Zählung,
**unverschlüsselt und mit echten Daten**. Der Ordner wird am Ende gelöscht
(Schritt 9).

Zuerst prüfen, dass die Dateien heil sind:

```bash
(cd ablage/dateien && shasum -a 256 -c ../dateien.sha256 --quiet)
```

## 4. Datenbank zurückspielen

Die Verbindung zum neuen Projekt (Project Settings → Database → Connection
string, Session pooler, mit Passwort) für diesen Aufruf verdeckt eingeben:

```bash
read -rs NEUE_DB
```

```bash
psql "$NEUE_DB" --single-transaction -v ON_ERROR_STOP=1 \
  -f ablage/datenbank/rollen.sql \
  -f ablage/datenbank/schema.sql \
  -c 'SET session_replication_role = replica' \
  -f ablage/datenbank/daten.sql
```

Derselbe Aufruf wie im geübten Rücksprung (`.github/workflows/ruecksprung.yml`).

## 5. Die Liste der Migrationen zurück

Ohne sie hält „Online stellen“ jede Migration für neu und spielt sie noch
einmal ein. Die Liste liegt erst in Sicherungen ab dem 2026-11-04 bei
(`ablage/datenbank/migrationen.csv`).

```bash
psql "$NEUE_DB" -v ON_ERROR_STOP=1 \
  -c 'create schema if not exists supabase_migrations' \
  -c 'create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)' \
  -c "\copy supabase_migrations.schema_migrations (version, name) from 'ablage/datenbank/migrationen.csv' with csv header"
```

**Vermutet:** dass die Tabelle so aussieht, wie die CLI sie anlegt. Danach
im Repository nachsehen, ob die CLI das genauso sieht. Beides ist lesend:

```bash
npx supabase link --project-ref <neue kennung>
```

```bash
npx supabase db push --dry-run
```

Steht dort „Remote database is up to date“ oder nur Migrationen, die nach der
Nacht der Sicherung entstanden sind, stimmt es. Steht dort jede Migration:
**nicht** `supabase migration repair` tippen (`ABLAUF.md`, „Bevor du an der
Datenbank etwas reparierst“), sondern anhalten und nachfragen.

## 6. Die Dateien zurück

Die Zeilen der Ablage (`storage.objects`) sind mit Schritt 4 schon zurück,
die Dateien selbst nicht. Jede Datei geht einzeln hoch, mit dem
Dienstschlüssel des neuen Projekts:

```bash
read -rs NEUER_SCHLUESSEL
```

```bash
cd ablage/dateien && find . -type f | while read -r datei; do
  pfad="${datei#./}"
  curl -fsS -X POST "https://<neue kennung>.supabase.co/storage/v1/object/$pfad" \
    -H "Authorization: Bearer $NEUER_SCHLUESSEL" -H "apikey: $NEUER_SCHLUESSEL" \
    -H "x-upsert: true" --data-binary @"$datei" > /dev/null || echo "FEHLT: $pfad"
done; cd ../..
```

Der erste Teil des Pfads ist der Eimer (`belege`, `ausgang`, `laeufe`). Jede
Zeile „FEHLT“ notieren. **Vermutet:** dass das Hochladen mit `x-upsert` neben
einer schon zurückgespielten Zeile in `storage.objects` gelingt. Der
Medientyp wird dabei aus dem Inhalt geraten; ob die Ablage den alten aus der
Zeile behält, ist nicht nachgesehen.

## 7. Vergleichen

Dieselbe Zählung wie jede Nacht, gegen das neue Projekt:

```bash
psql "$NEUE_DB" -v ON_ERROR_STOP=1 -At -F '|' -f <repository>/scripts/sicherung-zaehlung.sql > zurueck.txt
```

```bash
diff ablage/zaehlung.txt zurueck.txt && echo "gleich"
```

## 8. Umstellen auf das neue Projekt

In dieser Reihenfolge:

1. Die neue Kennung in `supabase/projekte.json` unter `tester` eintragen,
   einreichen und zusammenführen.
2. Bei GitHub (`online-stellen.md`, Schritt 4) `TESTER_PROJEKT`,
   `TESTER_SUPABASE_URL`, `TESTER_ANON_KEY`, `TESTER_DB_PASSWORT`,
   `TESTER_DB_URL` und `TESTER_SERVICE_ROLE_KEY` auf das neue Projekt.
3. Bei Fly `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (`online-stellen.md`, Schritt 3.3).
4. **Actions → Online stellen**, erst `probelauf: ja`, dann `nein`. Die Adresse
   steht im gebauten Abbild; ohne neuen Bau zeigt die Anwendung weiter auf das
   alte Projekt.
5. `fly scale count 1 --app <name>`.
6. Einmal selbst anmelden und ein Dokument öffnen. Die Tester melden sich mit
   ihrem alten Passwort an: es steht in `auth.users` und ist mit zurück.

## 9. Aufräumen

- Den Ordner mit `ablage/` löschen. Er trägt echte Daten unverschlüsselt.
- `unset NEUE_DB NEUER_SCHLUESSEL`.
- Unter Folgen in ADR 0465 eintragen: Datum, welche Nacht, was gefehlt hat,
  was an dieser Anleitung falsch war.
- Was nach der Nacht der Sicherung geschrieben wurde, ist verloren (bis zu
  einem Tag, ADR 0450). Den Testern sagen, ab wann sie nachtragen müssen.
