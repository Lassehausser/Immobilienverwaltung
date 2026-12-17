-- Die sonstige Miete bekommt einen Platz.
--
-- Zu vielen Wohnungen gehoert eine Garage, ein Stellplatz oder ein zusaetzlich
-- angemieteter Kellerraum. Was der Mieter dafuer zahlt, steht auf demselben
-- Vertrag in einer eigenen Zeile und steckt in der Gesamtmiete.
--
-- Seit ADR 0125 wird diese Zeile **gelesen**: ohne sie schlug die Summenprobe
-- auf richtigen Vertraegen an, und die zurueckgerechnete Kaltmiete war zu hoch.
-- Gespeichert wurde der Betrag dort ausdruecklich nicht, weil offen war, wo er
-- hingehoert. Das ist jetzt entschieden. → ADR 0126, Issue #96
--
-- **Der Betrag, nicht die Sache.** Entschieden wurde die engere der beiden
-- Fragen aus Issue #96: was der Mieter zahlt, wird gefuehrt, damit der Abgleich
-- der Zahlungseingaenge stimmt. Ob eine Garage eine eigene Einheit im Haus ist
-- und welche Betriebskosten auf sie entfallen, bleibt offen -- der Rechenkern
-- erfaehrt von dieser Spalte nichts.
--
-- **Warum an der Mietstufe und nicht an mietverhaeltnis:** der Betrag aendert
-- sich mit der Zeit wie die Kaltmiete, und er aendert sich nicht unbedingt
-- gleichzeitig mit ihr. Dieselbe Form hat vorauszahlung_zeitraum schon: zwei
-- Betraege je Stufe, und eine Stufe traegt beide, auch wenn nur einer sich
-- geaendert hat.
--
-- **Warum die Bezeichnung dagegen am Mietverhaeltnis steht:** der Betrag ist
-- eine Zeitreihe, die Sache nicht. Eine Garage bleibt eine Garage, auch wenn
-- ihre Miete steigt. An jeder Stufe wiederholt, koennten die Bezeichnungen
-- auseinanderlaufen und niemand wuesste, welche gilt.

alter table kaltmiete_zeitraum
  add column sonstige_miete_cent bigint not null default 0;

alter table kaltmiete_zeitraum
  add constraint km_sonstige_nicht_negativ check (sonstige_miete_cent >= 0);

comment on column kaltmiete_zeitraum.sonstige_miete_cent is
  'Weiterer monatlicher Mietbestandteil neben der Kaltmiete, der keine '
  'Vorauszahlung ist -- Garage, Stellplatz, zusaetzlicher Keller, '
  'Moeblierungszuschlag. 0 heisst: es gibt keinen. Geht in den Abgleich der '
  'Zahlungseingaenge und in keine Betriebskostenabrechnung. Siehe ADR 0126.';

-- Der Wortlaut vom Blatt, kein Auswahlfeld.
--
-- Welche Arten vorkommen, ist ungemessen. Eine feste Liste jetzt zu erfinden
-- hiesse, sie zu raten; dieselbe Falle hat am 2026-09-19 schon bei den
-- Synonymen des Fragebogens zugeschnappt. Steht hier nach ein paar echten
-- Vertraegen dreimal dasselbe Wort, ist die Liste messbar statt geraten.
--
-- Null heisst: keine sonstige Miete, oder der Vertrag nennt sie nicht beim
-- Namen. Der Betrag gilt auch ohne Bezeichnung -- er ist die Aussage, sie ist
-- die Erlaeuterung.
alter table mietverhaeltnis
  add column sonstige_miete_bezeichnung text;

alter table mietverhaeltnis
  add constraint mv_sonstige_bezeichnung_kurz
  check (sonstige_miete_bezeichnung is null or length(sonstige_miete_bezeichnung) <= 120);

comment on column mietverhaeltnis.sonstige_miete_bezeichnung is
  'Wofuer die sonstige Miete gezahlt wird, im Wortlaut des Vertrags -- etwa '
  '"Garage", "Stellplatz Nr. 4", "Kellerraum". Freitext und kein Auswahlfeld: '
  'welche Arten vorkommen, ist ungemessen. Der Betrag steht je Stufe in '
  'kaltmiete_zeitraum.sonstige_miete_cent. Siehe ADR 0126.';

-- Keine neue Tabelle, also keine neue Zugriffsregel: beide Tabellen haben ihre
-- seit 0001 beziehungsweise 0028, und eine Spalte erbt sie.
