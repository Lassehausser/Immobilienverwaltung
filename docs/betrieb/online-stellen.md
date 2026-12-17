# Online stellen

Was einmal eingerichtet werden muss, damit die Tester die Anwendung im
Internet benutzen können, und was danach bei jedem neuen Stand zu tun ist.
→ ADR 0438, 0439, 0450, 0451, 0452, 0453; Issues #705, #1425, #1426, #1444, #699

Die Reihenfolge ist wichtig: erst die Datenbank, dann die Sicherung, dann Fly.
Kein Tester bekommt ein Konto, bevor der Rücksprung einmal geübt ist
(ADR 0438, Punkt 2).

Schlüssel und Passwörter gehören in deinen Passwortmanager und in die
Geheimnisse bei GitHub oder Fly, **nie** in eine Datei im Repository und nie in
dieselbe `.env` wie die der Übungsdatenbank (ADR 0017).

---

## Einmal einrichten

### 1. Die Datenbank der Tester (Supabase)

1. Im Dashboard ein **neues Projekt** in derselben Organisation anlegen:
   Region **Frankfurt (eu-central-1)**, Tarif kostenlos. Das Passwort der
   Datenbank in den Passwortmanager.
2. **Authentication → Sign In / Providers:** „Allow new users to sign up“ aus.
3. **Authentication → Policies (Passwort):** Mindestlänge **10**.
4. **Project Settings → JWT Keys:** auf **asymmetrische Schlüssel**
   umstellen (ECC oder RSA), und die **Laufzeit der Zeichen auf 600 Sekunden**
   (ADR 0451).
5. **Authentication → URL Configuration:** als Site URL und unter Redirect URLs
   die Adresse der Anwendung, `https://<name>.fly.dev/passwort-setzen`
   (ADR 0452). Den Namen vergibst du in Schritt 3.
6. **Authentication → Email:** „Email OTP Expiration“ auf **86400** (ein Tag):
   so lange gilt ein Link zum Passwort setzen. Auf derselben Seite
   **„Secure password change“ ein**: dann setzt ein gestohlenes Zeichen am
   Dienst kein neues Passwort (#699, Durchsicht vom 2026-11-04, Befund 1).
   Die Anwendung prüft dasselbe noch einmal selbst.
7. **Authentication → Rate Limits:** „Rate limit for sign ups and sign-ins“
   auf **300** je 5 Minuten. Alle Anmeldungen kommen von der einen Adresse
   des Servers bei Fly; bei der Vorgabe 30 sperren sechs fremde Absender
   jeden Vermieter aus (Befund 2). Die eigene Grenze der Anwendung bleibt
   die Bremse gegen Raten (ADR 0452). Der Name des Schalters ist aus dem
   Gedächtnis; heißt er im Dashboard anders, ist es der für Anmeldungen.
8. **Nachsehen:** `https://<kennung>.supabase.co/auth/v1/settings` im Browser
   öffnen. Dort muss `"disable_signup": true` stehen. Bisher ist das nur an
   der Übungsdatenbank nachgesehen (#1175); jedes Projekt hat seinen eigenen
   Schalter (Befund 3).
9. Die **Kennung** des Projekts (der Teil vor `.supabase.co`) in
   `supabase/projekte.json` unter `tester` eintragen und einreichen. Erst
   danach schreibt ein Skript mit `--testerdatenbank` dorthin (ADR 0450,
   Punkt 7).

### 2. Das Schlüsselpaar für die Sicherung (dein Mac)

Im Terminal, in einem Ordner außerhalb des Repositorys:

```bash
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:4096 -out sicherung-privat.pem
openssl pkey -in sicherung-privat.pem -pubout -out sicherung-oeffentlich.pem
```

- `sicherung-privat.pem`: Inhalt in den Passwortmanager **und** einmal
  ausdrucken. Danach die Datei löschen. Ohne sie gibt es keinen Rücksprung.
- `sicherung-oeffentlich.pem`: der Inhalt kommt in Schritt 4 zu GitHub. Er ist
  kein Geheimnis.

### 3. Fly

1. Konto bei Fly anlegen, Zahlungsmittel hinterlegen.
2. Die Anwendung anlegen, ohne sie zu starten:
   ```bash
   fly apps create <name>
   ```
   Den Namen in `fly.toml` unter `app` eintragen, falls er nicht
   `hausverwaltung-tester` ist.
3. Was der Server zur Laufzeit braucht:
   ```bash
   fly secrets set --app <name> --stage \
     NEXT_PUBLIC_SUPABASE_URL=https://<kennung>.supabase.co \
     NEXT_PUBLIC_SUPABASE_ANON_KEY=<öffentlicher Schlüssel des Projekts> \
     MISTRAL_API_KEY=<Schlüssel für das Lesen>
   ```
4. Den Eimer für die Sicherung, **nur in Frankfurt**:
   ```bash
   fly storage create --name <eimer> --region fra
   ```
   Die Ausgabe nennt einen Zugang (`AWS_ACCESS_KEY_ID`,
   `AWS_SECRET_ACCESS_KEY`). Beides kommt in Schritt 4 zu GitHub. Ob der Eimer
   wirklich nur in Frankfurt liegt, zeigt das Dashboard von Tigris unter dem
   Eimer („Locations“).
5. Ein Zugang für den Lauf „Online stellen“:
   ```bash
   fly tokens create deploy --app <name>
   ```

### 4. GitHub

Im Repository unter **Settings → Secrets and variables → Actions**.

**Variablen** (sichtbar, keine Geheimnisse):

| Name | Wert |
|---|---|
| `TESTER_PROJEKT` | Kennung der Datenbank der Tester |
| `TESTER_SUPABASE_URL` | `https://<kennung>.supabase.co` |
| `TESTER_ANON_KEY` | öffentlicher Schlüssel des Projekts |
| `SICHERUNG_EIMER` | Name des Eimers aus Schritt 3.4 |
| `SICHERUNG_OEFFENTLICH` | Inhalt von `sicherung-oeffentlich.pem` |

**Geheimnisse:**

| Name | Wert |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | Supabase, Account → Access Tokens |
| `TESTER_DB_PASSWORT` | Passwort der Datenbank aus Schritt 1.1 |
| `TESTER_DB_URL` | Project Settings → Database → Connection string, **Session pooler**, mit Passwort |
| `TESTER_SERVICE_ROLE_KEY` | Project Settings → API Keys, Dienstschlüssel |
| `SICHERUNG_ZUGANG_ID` | `AWS_ACCESS_KEY_ID` aus Schritt 3.4 |
| `SICHERUNG_ZUGANG_SCHLUESSEL` | `AWS_SECRET_ACCESS_KEY` aus Schritt 3.4 |
| `FLY_API_TOKEN` | aus Schritt 3.5 |

`SICHERUNG_PRIVAT` gehört **nicht** in diese Liste. Er steht nur für den
geübten Rücksprung kurz dort (Schritt 6).

### 5. Zum ersten Mal online

Unter **Actions → Online stellen → Run workflow**:

1. Einmal mit `probelauf: ja`. Die Zusammenfassung des Laufs nennt alle
   Migrationen, die eingespielt würden; beim ersten Mal sind es alle.
2. Dann mit `probelauf: nein`. Erst die Datenbank, dann die Anwendung.
3. `https://<name>.fly.dev/anmeldung` öffnen. Die Seite steht da.

### 6. Sicherung und Rücksprung üben

1. **Actions → Sicherung → Run workflow.** Danach läuft sie jede Nacht von
   selbst.
2. Den Inhalt von `sicherung-privat.pem` als Geheimnis `SICHERUNG_PRIVAT`
   eintragen.
3. **Actions → Ruecksprung ueben → Run workflow.** Am Ende steht in der
   Zusammenfassung „Rücksprung geübt am …“.
4. `SICHERUNG_PRIVAT` bei GitHub wieder **entfernen**.
5. Das Datum unter Folgen in ADR 0450 eintragen. Erst damit ist die Sicherung
   nach ADR 0016 erfüllt.

---

## Einen Tester anlegen

In der `.env` dieses Ordners steht die Übungsdatenbank. Für einen Tester die
Angaben der Datenbank der Tester nur für diesen Aufruf setzen und danach
schließen:

Der Dienstschlüssel wird verdeckt eingegeben und steht damit weder auf dem
Bildschirm noch in der Befehlsgeschichte des Terminals (#1425, Durchsicht
vom 2026-11-04, Befund 3). Erst die erste Zeile, dann den Schlüssel aus dem
Passwortmanager einfügen und Enter:

```bash
read -rs TESTER_SCHLUESSEL
```

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<kennung>.supabase.co \
SUPABASE_SERVICE_ROLE_KEY="$TESTER_SCHLUESSEL" \
APP_ADRESSE=https://<name>.fly.dev \
node scripts/lege-person-an.mjs <adresse> '<Name>' --link --testerdatenbank
```

```bash
unset TESTER_SCHLUESSEL
```

Ist die CLI in diesem Ordner mit der Übungsdatenbank verknüpft, bricht das
Skript ab, weil beide auf verschiedene Projekte zeigen. Dann vorher in einem
eigenen Ordner `npx supabase link --project-ref <kennung>`.

Das Skript gibt einen **Link** aus, der einmal und einen Tag lang gilt. Du
schickst ihn selbst, per E-Mail oder Nachricht. Wer ihn öffnet, setzt sein
Passwort und ist angemeldet.

**Passwort vergessen:** derselbe Aufruf noch einmal. Für ein vorhandenes Konto
gibt das Skript einen neuen Link aus.

---

## Jeder neue Stand

1. Auf `main` zusammenführen wie immer. Das stellt **nichts** online.
2. **Actions → Online stellen**, erst `probelauf: ja`, lesen, dann
   `probelauf: nein`.
3. Eine Migration muss so geschrieben sein, dass der alte Stand mit ihr
   weiterläuft: zwischen Schritt Datenbank und Schritt Anwendung liegen einige
   Minuten (ADR 0439, Punkt 3).

## Was es kostet

Eine Maschine bei Fly mit einem Gigabyte, ständig an, dazu der Eimer: nach den
Preisen von Fly etwa 5 bis 10 € im Monat. Nicht nachgesehen, nur geschätzt.
Die Datenbank ist kostenlos, bis die Ablage zu 70 % voll ist; dann meldet sich
die Sicherung (ADR 0450, Punkt 6).
