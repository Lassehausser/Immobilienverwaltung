-- =============================================================================
-- Auszugsdateien passen in den Bucket
--
-- Anlass: die Oberflaeche soll Kontoauszuege annehmen. Nach ADR 0061 ist der
-- Dateiweg kein Notbehelf, sondern der Weg, der ohne Aggregator und ohne dessen
-- Vertrag funktioniert — beim Verbinden liefert eine Bank ohne Anmeldung nur
-- neunzig Tage, eine Jahresabrechnung braucht zwoelf Monate, und diese Luecke
-- schliesst der Vermieter mit einer Datei aus seinem Online-Banking.
--
-- Diese Datei trug bis zum 2026-09-08 einen zweiten Nachtrag: eine Spalte
-- `beleg.art` mit dem Enum `belegart` und fuenf Werten. Er ist entfallen.
-- `0019_belegeingang.sql` legt `beleg.dokumentart` mit den sechzehn Werten aus
-- ADR 0040 an, und zwei Spalten fuer die Art eines Belegs waeren eine
-- Dauerfrage: welche gilt. Es gilt die Dokumentart. → ADR 0071
--
-- AGENTS.md Regel 4: Diese Datei aendert 0011 nicht, sie traegt nach.
-- Regel 6 ist nicht beruehrt: es entsteht keine Tabelle.
-- =============================================================================

-- `application/xml` und `text/xml` stehen seit 0011 in der Liste, dort fuer die
-- E-Rechnungen nach ADR 0039. Damit geht CAMT.053 heute schon durch: der
-- ISO-20022-Auszug ist XML. Neu ist allein `text/csv`.
--
-- Warum beides und nicht nur das genormte: CAMT.053 ist im Firmenkundenbereich
-- ueblich. Ein privater Vermieter, der im Online-Banking seiner Sparkasse auf
-- "Umsaetze exportieren" klickt, bekommt CSV vorgeschlagen. Das technisch
-- Saubere und das tatsaechlich Auffindbare sind hier nicht dasselbe.
--
-- Eine Warnung fuer den, der den Upload baut: der Browser raet den Medientyp
-- einer .csv unzuverlaessig und schickt je nach Betriebssystem auch
-- `application/vnd.ms-excel` oder `text/plain`. Der Bucket weist das dann ab,
-- und der Fehler sieht aus wie ein Problem der Datei. Die Oberflaeche setzt den
-- Typ deshalb ausdruecklich, statt ihn raten zu lassen. Weitere Typen
-- aufzunehmen ist der schlechtere Weg: `text/plain` oeffnet die Ablage fuer
-- alles, was sich als Text ausgibt.
--
-- Vollstaendige Liste statt Anhaengen: `array_append` haengt an, was gerade
-- dasteht, und wer die Datei liest, weiss danach nicht, was gilt. Hier steht
-- der Zielzustand.

update storage.buckets
   set allowed_mime_types = array[
     'image/jpeg',
     'image/png',
     'image/webp',
     'image/heic',
     'image/heif',
     'image/tiff',
     'application/pdf',
     'application/xml',
     'text/xml',
     'text/csv'
   ]
 where id = 'belege';
