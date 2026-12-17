-- =============================================================================
-- Was aus einer Anpassung geworden ist -- eine eigene Achse neben der Zustimmung
--
-- ADR 0156 entscheidet: eine gescheiterte Mietanpassung wird **nicht
-- geloescht**, sondern wechselt ihren Zustand. Loeschen verliert die
-- Geschichte -- spaeter stuende nirgends mehr, dass der Vermieter es versucht
-- hat, wann, mit welchem Betrag und woran es lag.
--
-- ADR 0158 entscheidet, **wo** dieser Zustand steht: nicht in `zustimmung`.
-- Die Spalte ist ueber `ma_datum_nur_mit_antwort` an `zustimmung_am` gebunden,
-- und der Kommentar in 0042 sagt, was das Datum bedeutet: "Ein Datum gibt es
-- nur zu einer Antwort." `zustimmung_am` ist damit der Tag, an dem der
-- **Mieter** geantwortet hat.
--
-- Ein Rueckzug durch den Vermieter hat ebenfalls einen Tag, aber keinen, an
-- dem der Mieter etwas gesagt haette. Fuer `zurueckgenommen` blieben nur zwei
-- Zweige, und beide sind falsch: mit Datum behauptet die Spalte eine Antwort,
-- die es nie gab; ohne Datum verliert der Rueckzug seinen Tag -- also genau
-- die Geschichte, die 0156 behalten wollte.
--
-- Deshalb zwei Achsen:
--
--   zustimmung  -- was hat der MIETER gesagt?      (unveraendert, vier Werte)
--   ausgang     -- was ist aus der ANPASSUNG geworden?  (neu, drei Werte)
--
-- **Der eindeutige Index wird partiell.** `ma_je_stichtag_einmal` aus 0042
-- gilt unbedingt je Mietverhaeltnis und Stichtag. Genau der Fall, den 0156
-- vorsieht -- "wir haben uns auf einen anderen Betrag geeinigt" -- braucht
-- aber eine zweite Anpassung **zum selben Stichtag**: die erste geht auf
-- `ersetzt`, die zweite traegt den vereinbarten Betrag. Unbedingt eindeutig
-- waere dieser Weg gesperrt, und zwar mit einer Datenbankmeldung statt einer
-- Absage. Der Index gilt deshalb kuenftig nur fuer `ausgang = 'gilt'`: es
-- kann je Stichtag hoechstens eine **geltende** Anpassung geben, beliebig
-- viele zurueckgenommene oder ersetzte daneben.
--
-- Beim Bauen gefunden und nicht in ADR 0158 vorhergesehen; dort als
-- Folge vermerkt.
-- =============================================================================

alter table mietanpassung
  -- `gilt` als Vorbelegung, und damit tragen alle bestehenden Zeilen ihn: sie
  -- sind alle in Kraft. Nichts anderes waere richtig -- es gab bisher keinen
  -- Weg, eine Anpassung zurueckzunehmen.
  add column ausgang       text not null default 'gilt',
  add column ausgang_am    date,
  -- Zeigt auf die Nachfolgerin, nicht die Nachfolgerin auf die Vorgaengerin.
  -- Beide Richtungen waeren denkbar; diese ist gewaehlt, weil die Frage "was
  -- ist aus meiner Erhoehung geworden" von der alten Zeile aus gestellt wird.
  -- → ADR 0158, offener Punkt
  --
  -- `on delete restrict` und nicht `set null`: waere die Nachfolgerin
  -- loeschbar, stuende die Vorgaengerin auf `ersetzt` ohne Ersatz, und
  -- `ma_nachfolgerin_nur_bei_ersetzt` unten schlueg fehl. Ein Fehlschlag beim
  -- Loeschen ist ehrlicher als eine Zeile, die auf nichts zeigt.
  add column ersetzt_durch uuid references mietanpassung(id) on delete restrict;

alter table mietanpassung
  add constraint ma_ausgang_bekannt check (ausgang in (
    'gilt', 'zurueckgenommen', 'ersetzt'
  )),
  -- Dieselbe Linie wie `ma_datum_nur_mit_antwort`: ein Datum gibt es nur zu
  -- einem Ausgang. "Gilt seit dem 3. Maerz" ist keine Aussage ueber einen
  -- Ausgang, und "zurueckgenommen ohne Tag" waere ein Rueckzug ohne Zeitpunkt.
  add constraint ma_ausgang_datum check (
    (ausgang = 'gilt' and ausgang_am is null)
    or (ausgang in ('zurueckgenommen', 'ersetzt') and ausgang_am is not null)
  ),
  add constraint ma_nachfolgerin_nur_bei_ersetzt check (
    (ausgang = 'ersetzt' and ersetzt_durch is not null)
    or (ausgang <> 'ersetzt' and ersetzt_durch is null)
  ),
  -- Eine Anpassung kann nicht ihre eigene Nachfolgerin sein. Faengt den
  -- naheliegenden Tippfehler, nicht den Ringschluss ueber mehrere Zeilen --
  -- den verhindert die Datenbank nicht, und er ist auch nicht zu erwarten.
  add constraint ma_nicht_sich_selbst check (ersetzt_durch is distinct from id);

-- Der Index aus 0042 wird durch die partielle Fassung ersetzt. Beide Namen
-- stehen hier ausdruecklich nebeneinander, damit beim Lesen klar ist, dass es
-- derselbe Gedanke in enger gefasst ist und keine zweite Regel.
alter table mietanpassung drop constraint ma_je_stichtag_einmal;

create unique index ma_je_stichtag_eine_geltende
  on mietanpassung (mietverhaeltnis_id, gilt_ab)
  where ausgang = 'gilt';

comment on column mietanpassung.ausgang is
  'Was aus der Anpassung geworden ist: gilt, zurueckgenommen, ersetzt. '
  'Zweite Achse neben zustimmung, die sagt, was der Mieter geantwortet hat. '
  'Nur ausgang = gilt wirkt auf die Kaltmiete. ADR 0158';

comment on column mietanpassung.ausgang_am is
  'Der Tag des Ausgangs -- nicht der Tag einer Antwort des Mieters, dafuer '
  'steht zustimmung_am. Nur gesetzt, wenn ausgang nicht gilt ist. ADR 0158';

comment on column mietanpassung.ersetzt_durch is
  'Die Anpassung, die an ihre Stelle getreten ist. Nur bei ausgang = ersetzt. '
  'ADR 0158';
