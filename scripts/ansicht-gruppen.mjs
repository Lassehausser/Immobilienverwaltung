#!/usr/bin/env node
// Erzeugt eine lokale Seite, auf der die vorgeschlagene Gruppierung samt ihrer
// Begruendung nachzusehen ist.
//
// Warum es das gibt. lib/beleg/gruppierung.ts schlaegt 81 Gruppen vor,
// docs/fachwissen/belegarten.md nennt 60 Dokumente. Beide Zahlen sind kein
// Sollwert: die 60 stammen aus einer Durchsicht derselben Modellantworten
// ("laut der Mehrseitigkeits-Durchsicht"), nicht aus einer Zaehlung am Papier,
// und sie stuetzen sich auf dieselben zwei Merkmale wie der Code. Zwei
// Schaetzungen aus derselben Quelle gegeneinander zu halten und die eine
// Wirklichkeit zu nennen, ist ein Fehler.
//
// Wer entscheiden kann, welche stimmt, ist der Vermieter, und dafuer muss er
// die Blaetter sehen. Diese Seite legt jede vorgeschlagene Gruppe mit ihren
// Aufnahmen und der Begruendung nebeneinander: Seitenangabe, Rechnungsnummer,
// Abstand zur vorigen Aufnahme, gelesene Dokumentart, Lieferant und Betrag.
//
// Die Seite bleibt auf diesem Rechner. Sie zeigt Rechnungen, Lieferantennamen,
// Betraege und die eigenen ausgehenden Abrechnungen; sie liegt deshalb unter
// testdaten/ und ist von .gitignore ausgeschlossen. Sie wird nicht
// veroeffentlicht.
//
// Aufruf:  node scripts/ansicht-gruppen.mjs [ordner]

import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { liesAufnahmezeit } from '../lib/beleg/ausrichtung.ts';
import { gruppiere, seitenangabe, kennung } from '../lib/beleg/gruppierung.ts';
import { pruefe } from '../lib/beleg/pruefung.ts';
import { verankereBeleg, zusammenfassung } from '../lib/beleg/verankerung.ts';

const ORDNER = process.argv[2] ?? 'testdaten/belege';
if (!existsSync(ORDNER)) {
  console.error(`${ORDNER} gibt es nicht.`);
  process.exit(1);
}

const schuetze = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// --- Einlesen -----------------------------------------------------------------

const dateien = readdirSync(ORDNER)
  .filter((d) => /\.(heic|heif|jpe?g|png)$/i.test(d))
  .filter((d) => !d.includes('.umgewandelt.') && !d.includes('.aufrecht.'))
  .sort();

if (dateien.length === 0) {
  console.error(`Keine Aufnahmen in ${ORDNER}.`);
  process.exit(1);
}

const aufnahmen = dateien.map((d) => {
  const kurz = basename(d, extname(d));
  const rohPfad = join(ORDNER, '_roh', `${kurz}.json`);
  let gelesen = null;
  let seiten = [];
  if (existsSync(rohPfad)) {
    const antwort = JSON.parse(readFileSync(rohPfad, 'utf8'));
    gelesen = typeof antwort.documentAnnotation === 'string'
      ? JSON.parse(antwort.documentAnnotation)
      : antwort.documentAnnotation;
    seiten = (antwort.pages ?? []).map((p) => ({
      markdown: p.markdown,
      confidenceScores: p.confidenceScores,
    }));
  }
  const seitentext = seiten.map((s) => s.markdown ?? '').join('\n');
  // Das aufgerichtete Bild, wenn es daneben liegt: die Seite zeigt sonst ein
  // liegendes Blatt, weil ein iPhone Hochformat quer speichert.
  const bild = ['.aufrecht.jpg', '.umgewandelt.jpg']
    .map((endung) => `${kurz}${endung}`)
    .find((n) => existsSync(join(ORDNER, n))) ?? d;

  return {
    name: kurz,
    bild,
    seitentext,
    aufnahmezeit: liesAufnahmezeit(readFileSync(join(ORDNER, d))),
    gelesen,
    seiten,
  };
});

const vorschlag = gruppiere(aufnahmen);

// --- Kennzahlen je Aufnahme ---------------------------------------------------

const nachName = new Map(aufnahmen.map((a) => [a.name, a]));

function beschreibe(name, vorige) {
  const a = nachName.get(name);
  const angabe = seitenangabe(a.seitentext);
  const kenn = kennung(a.seitentext);
  const g = a.gelesen ? pruefe(a.gelesen) : null;
  const z = a.gelesen && a.seiten.length ? zusammenfassung(verankereBeleg(a.gelesen, a.seiten)) : null;
  let abstand = null;
  if (vorige?.aufnahmezeit && a.aufnahmezeit) {
    abstand = Math.round((Date.parse(a.aufnahmezeit) - Date.parse(vorige.aufnahmezeit)) / 1000);
  }
  return { a, angabe, kenn, g, z, abstand };
}

// --- Seite --------------------------------------------------------------------

const blockHtml = (nr, gruppe, vorige) => {
  const karten = gruppe.dateien.map((name, i) => {
    const vor = i === 0 ? vorige : nachName.get(gruppe.dateien[i - 1]);
    const { a, angabe, kenn, g, z, abstand } = beschreibe(name, vor);
    const merkmale = [
      angabe ? `<b>Seite ${angabe.seite} von ${angabe.von}</b>` : null,
      kenn ? `Nr. ${schuetze(kenn)}` : null,
      abstand === null ? null : `${abstand} s nach der vorigen`,
    ].filter(Boolean).join(' &middot; ');

    const werte = g && g.istRechnung
      ? [
          g.lieferant ? schuetze(g.lieferant) : '(kein Lieferant)',
          g.bruttobetragCent !== null ? `${(g.bruttobetragCent / 100).toFixed(2).replace('.', ',')} €` : '(kein Betrag)',
          `${g.positionen.length} ${g.positionen.length === 1 ? 'Zeile' : 'Zeilen'}`,
        ].join(' &middot; ')
      : g ? schuetze(g.vollstaendigkeit.text) : '(nicht gelesen)';

    return `
      <figure class="karte">
        <a href="${schuetze(a.bild)}" target="_blank"><img src="${schuetze(a.bild)}" alt="${schuetze(a.name)}" loading="lazy"></a>
        <figcaption>
          <div class="name">${schuetze(a.name)}</div>
          <div class="art">${schuetze(g?.dokumentart ?? '?')}</div>
          <div class="merkmale">${merkmale || '<span class="fehlt">kein Merkmal</span>'}</div>
          <div class="werte">${werte}</div>
          <div class="zahlen">
            ${g ? `Gegenrechnung ${g.konfidenz.toFixed(2)}` : ''}
            ${z && z.gesucht ? ` &middot; verankert ${z.verankert}/${z.gesucht}` : ''}
          </div>
        </figcaption>
      </figure>`;
  }).join('');

  const marke = gruppe.dateien.length > 1 ? 'mehrseitig' : 'einzeln';
  return `
    <section class="gruppe ${marke} ${gruppe.vollstaendig ? '' : 'unvollstaendig'}" data-blaetter="${gruppe.dateien.length}">
      <header>
        <span class="nr">${nr}</span>
        <span class="grund grund-${gruppe.grund}">${gruppe.grund}</span>
        <span class="anzahl">${gruppe.dateien.length} ${gruppe.dateien.length === 1 ? 'Blatt' : 'Blätter'}</span>
        ${gruppe.seitenErwartet ? `<span class="erwartet">${gruppe.seitenErwartet} angekündigt</span>` : ''}
      </header>
      ${gruppe.befund ? `<p class="befund">${schuetze(gruppe.befund)}</p>` : ''}
      <div class="blaetter">${karten}</div>
    </section>`;
};

let vorige = null;
const gruppenHtml = vorschlag.map((g, i) => {
  const html = blockHtml(i + 1, g, vorige);
  vorige = nachName.get(g.dateien[g.dateien.length - 1]);
  return html;
}).join('');

const mehrseitig = vorschlag.filter((g) => g.dateien.length > 1).length;
const unvollstaendig = vorschlag.filter((g) => !g.vollstaendig).length;
const mitAngabe = aufnahmen.filter((a) => seitenangabe(a.seitentext)).length;
const mitKennung = aufnahmen.filter((a) => kennung(a.seitentext)).length;

const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<title>Gruppierungsvorschlag — ${schuetze(ORDNER)}</title>
<style>
  :root { color-scheme: light dark; }
  body { font: 15px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; padding: 24px; background: #f4f5f7; color: #16181d; }
  @media (prefers-color-scheme: dark) { body { background: #101318; color: #e3e7ee; } }
  h1 { font-size: 1.5rem; margin: 0 0 4px; }
  .warnung { border-left: 3px solid #a8620b; background: #fdf3e3; padding: 14px 18px; max-width: 70ch; border-radius: 0 5px 5px 0; margin: 18px 0; }
  @media (prefers-color-scheme: dark) { .warnung { background: #33260f; border-color: #d9962f; } }
  .zahlen-oben { display: flex; gap: 22px; flex-wrap: wrap; margin: 14px 0 6px; font-variant-numeric: tabular-nums; }
  .zahlen-oben div { display: flex; flex-direction: column; }
  .zahlen-oben b { font-size: 1.35rem; }
  .zahlen-oben span { font-size: 12px; opacity: .7; text-transform: uppercase; letter-spacing: .06em; }
  .schalter { display: flex; gap: 16px; flex-wrap: wrap; margin: 16px 0 24px; font-size: 14px; }
  .gruppe { background: #fff; border: 1px solid #dfe3e9; border-radius: 8px; margin-bottom: 14px; padding: 12px 14px; }
  @media (prefers-color-scheme: dark) { .gruppe { background: #181d25; border-color: #2a323d; } }
  .gruppe.unvollstaendig { border-color: #c8797f; }
  .gruppe header { display: flex; gap: 10px; align-items: center; font-size: 13px; margin-bottom: 8px; flex-wrap: wrap; }
  .nr { font-weight: 600; opacity: .5; min-width: 2.2em; }
  .grund { padding: 1px 8px; border-radius: 3px; font-size: 11.5px; letter-spacing: .04em; text-transform: uppercase; }
  .grund-seitenangabe { background: #dcecdd; color: #1d6f4e; }
  .grund-kennung { background: #dfeaf5; color: #1c5a8b; }
  .grund-einzeln { background: #e8eaee; color: #5a6472; }
  .grund-abstand { background: #f6e8d2; color: #9c5b08; }
  @media (prefers-color-scheme: dark) {
    .grund-seitenangabe { background: #143026; color: #63c79b; }
    .grund-kennung { background: #14283a; color: #6ab0e0; }
    .grund-einzeln { background: #232a33; color: #97a2b0; }
    .grund-abstand { background: #33260f; color: #dfa552; }
  }
  .anzahl, .erwartet { opacity: .65; }
  .befund { margin: 0 0 10px; padding: 8px 12px; background: #f7e3e4; border-radius: 4px; font-size: 13.5px; color: #8d2f36; max-width: 80ch; }
  @media (prefers-color-scheme: dark) { .befund { background: #37191c; color: #e9868d; } }
  .blaetter { display: flex; gap: 12px; flex-wrap: wrap; }
  .karte { margin: 0; width: 220px; }
  .karte img { width: 220px; height: 170px; object-fit: cover; object-position: top; border-radius: 5px; border: 1px solid #d6dae1; background: #fff; }
  figcaption { font-size: 12.5px; line-height: 1.4; padding-top: 5px; }
  .name { font-weight: 600; }
  .art { font-family: ui-monospace, Menlo, monospace; font-size: 11.5px; opacity: .8; }
  .merkmale { margin-top: 3px; }
  .fehlt { opacity: .45; font-style: italic; }
  .werte { margin-top: 3px; opacity: .8; }
  .zahlen { margin-top: 2px; font-variant-numeric: tabular-nums; opacity: .6; font-size: 11.5px; }
  body.nur-mehrseitig .gruppe.einzeln { display: none; }
  body.nur-befund .gruppe:not(.unvollstaendig) { display: none; }
</style></head><body>

<h1>Gruppierungsvorschlag</h1>
<p style="margin:0;opacity:.7">${schuetze(ORDNER)} &middot; erzeugt am ${new Date().toISOString().slice(0, 10)}</p>

<div class="warnung">
  <b>Keine dieser Zahlen ist ein Sollwert.</b> Der Code schlägt
  ${vorschlag.length} Gruppen vor. <code>belegarten.md</code> nennt 60 Dokumente —
  aber die stammen aus einer Durchsicht derselben Modellantworten, nicht aus
  einer Zählung am Papier, und sie stützen sich auf dieselben zwei Merkmale.
  Zwei Schätzungen aus derselben Quelle sagen nichts übereinander. Was hier
  fehlt, ist eine Zuordnung von Hand — und die kann nur machen, wer die
  Blätter kennt.
</div>

<div class="zahlen-oben">
  <div><b>${aufnahmen.length}</b><span>Aufnahmen</span></div>
  <div><b>${vorschlag.length}</b><span>vorgeschlagene Gruppen</span></div>
  <div><b>${mehrseitig}</b><span>mehrseitig</span></div>
  <div><b>${unvollstaendig}</b><span>mit Befund</span></div>
  <div><b>${mitAngabe}</b><span>mit Seitenangabe</span></div>
  <div><b>${mitKennung}</b><span>mit Rechnungsnummer</span></div>
</div>

<div class="schalter">
  <label><input type="checkbox" id="nurMehrseitig"> nur mehrseitige Gruppen</label>
  <label><input type="checkbox" id="nurBefund"> nur Gruppen mit Befund</label>
</div>

${gruppenHtml}

<script>
  document.getElementById('nurMehrseitig').addEventListener('change', function (e) {
    document.body.classList.toggle('nur-mehrseitig', e.target.checked);
  });
  document.getElementById('nurBefund').addEventListener('change', function (e) {
    document.body.classList.toggle('nur-befund', e.target.checked);
  });
</script>
</body></html>`;

const ziel = join(ORDNER, '_gruppen.html');
writeFileSync(ziel, html, 'utf8');

console.log(`${aufnahmen.length} Aufnahmen, ${vorschlag.length} vorgeschlagene Gruppen.`);
console.log(`  ${mehrseitig} mehrseitig, ${unvollstaendig} mit Befund.`);
console.log(`  ${mitAngabe} Aufnahmen tragen eine Seitenangabe, ${mitKennung} eine Rechnungsnummer.`);
console.log(`\nGeschrieben: ${ziel}`);
console.log('Die Seite bleibt auf diesem Rechner. Sie zeigt Lieferanten, Betraege und');
console.log('eigene ausgehende Abrechnungen und wird nicht veroeffentlicht.');
