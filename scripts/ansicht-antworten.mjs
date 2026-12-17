#!/usr/bin/env node
// Erzeugt eine lokale Seite, auf der jede Aufnahme neben dem steht, was der
// Anbieter daraus gemacht hat.
//
// Warum es das gibt: die Antworten liegen als JSON vor und sind darin nicht zu
// lesen. Was man sehen will, ist beides nebeneinander, und zwar die Kaesten auf
// dem Bild. Jeder Block traegt topLeftX, topLeftY, bottomRightX, bottomRightY,
// dazu die Seitenmasse; damit laesst sich zeigen, WO auf dem Foto ein Text
// gelesen wurde und mit welcher Sicherheit.
//
// Die Kaesten werden dabei aufgerichtet. Ein iPhone speichert ein
// Hochformatfoto quer und legt die Drehung nur als EXIF-Angabe dazu; der Leser
// hat das Bild deshalb liegend gesehen und meldet seine Kaesten im
// gespeicherten Rahmen. Der Browser dreht das Bild beim Anzeigen. Ohne
// Umrechnung laegen die Kaesten um 90 Grad verdreht und zusammengedrueckt
// darueber. Bei 113 von 124 Aufnahmen ist das der Fall.
//
// Gerechnet wird gegen die Ausrichtung der Bilddatei, die tatsaechlich gelesen
// wurde. Eine spaeter aufgerichtete Aufnahme traegt Ausrichtung 1 und wird
// dann richtigerweise nicht mehr gedreht.
//
// Die Seite bleibt auf diesem Rechner. Sie zeigt Rechnungen, Mieternamen und
// Bankverbindungen; sie liegt deshalb unter testdaten/ und ist von .gitignore
// ausgeschlossen. Sie wird nicht veroeffentlicht.
//
// Aufruf:  node scripts/ansicht-antworten.mjs [ordner] [--nur unlesbar]

import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { liesAusrichtung, vertauschtSeiten, dreheKasten } from '../lib/beleg/ausrichtung.ts';
import { verankere } from '../lib/beleg/verankerung.ts';

const ORDNER = process.argv[2]?.startsWith('--') ? 'testdaten/belege' : (process.argv[2] ?? 'testdaten/belege');
const ROH = join(ORDNER, '_roh');
const nurArt = process.argv.includes('--nur') ? process.argv[process.argv.indexOf('--nur') + 1] : null;

if (!existsSync(ROH)) {
  console.error(`${ROH} fehlt. Erst einen Lauf mit --lies-alle machen.`);
  process.exit(1);
}

function bildDatei(name) {
  for (const kandidat of [`${name}.aufrecht.jpg`, `${name}.umgewandelt.jpg`, `${name}.jpg`, `${name}.jpeg`, `${name}.png`, `${name}.HEIC`]) {
    if (existsSync(join(ORDNER, kandidat))) return kandidat;
  }
  return null;
}

const eintraege = readdirSync(ROH)
  .filter((d) => d.endsWith('.json'))
  .sort()
  .map((d) => {
    const antwort = JSON.parse(readFileSync(join(ROH, d), 'utf8'));
    const gedeutet = typeof antwort.documentAnnotation === 'string'
      ? JSON.parse(antwort.documentAnnotation)
      : antwort.documentAnnotation;
    const name = basename(d, '.json');
    const bild = bildDatei(name);
    // Die Ausrichtung der Datei, die tatsaechlich gelesen wurde.
    const ausrichtung = bild ? liesAusrichtung(readFileSync(join(ORDNER, bild))) : 1;
    return { name, antwort, gedeutet: gedeutet ?? {}, bild, ausrichtung };
  })
  .filter((e) => !nurArt || e.gedeutet.dokumentart === nurArt);

if (eintraege.length === 0) {
  console.error(nurArt ? `Keine Antwort mit dokumentart = ${nurArt}.` : 'Keine Antworten gefunden.');
  process.exit(1);
}

const schuetze = (s) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Wie sicher ein Block gelesen wurde, als Mittel und als schwaechstes Wort.
 *
 * Bis zum 2026-09-02 stand der Wert am Block selbst. Seit ADR 0042 laeuft die
 * Extraktion mit Koernung `word`, und dabei traegt der Block **keine**
 * Konfidenz mehr — `confidenceScores` ist dort null. Diese Ansicht faerbte
 * daraufhin jeden Kasten gleich ein, weil ein fehlender Wert in die mittlere
 * Stufe fiel: die Seite war durchgehend orange und zeigte damit gar nichts.
 *
 * Hergeleitet wird er jetzt aus den Wortwerten. Der Block traegt seinen Text,
 * die Woerter tragen ihre Stelle im Seitentext; verankere() sucht den einen im
 * anderen und fasst zusammen, was dort steht. Derselbe Zeichenvergleich wie
 * bei den Feldern, dieselbe Datei.
 *
 * Das Minimum kommt neu dazu und ist der eigentliche Gewinn: ein Block aus
 * zwanzig klar gelesenen Woertern und einer verlesenen Ziffer hat ein gutes
 * Mittel und ein schlechtes Minimum. Genau der Fall ist der gefaehrliche.
 */
function blockSicherheit(b, seitentext, woerter) {
  const amBlock = b.confidenceScores?.averageContentConfidenceScore;
  if (typeof amBlock === 'number') {
    const min = b.confidenceScores?.minimumContentConfidenceScore;
    return { mittel: amBlock, minimum: typeof min === 'number' ? min : null, hergeleitet: false };
  }
  if (!woerter.length || !b.content) return { mittel: null, minimum: null, hergeleitet: false };
  const v = verankere(seitentext, woerter, b.content);
  if (!v.gefunden || v.mittel === null) return { mittel: null, minimum: null, hergeleitet: false };
  return { mittel: v.mittel, minimum: v.minimum, hergeleitet: true };
}

/** gut, mittel oder schwach. Gefaerbt wird nach dem Mittel wie bisher. */
function stufeAus(mittel) {
  if (mittel === null) return 'mittel';
  return mittel >= 0.95 ? 'gut' : mittel >= 0.8 ? 'mittel' : 'schwach';
}

function abschnitt(e) {
  const seite = e.antwort.pages?.[0] ?? {};
  const masse = seite.dimensions ?? {};
  const bloecke = seite.blocks ?? [];
  const seitentext = seite.markdown ?? '';
  const woerter = seite.confidenceScores?.wordConfidenceScores ?? [];
  const werte = bloecke.map((b) => blockSicherheit(b, seitentext, woerter));

  // Die Kaesten liegen in Bildpunkten des GESPEICHERTEN Bildes vor. Der Browser
  // zeigt es gedreht, also muessen sie mitgedreht werden. Prozentwerte machen
  // sie danach unabhaengig von der Darstellungsgroesse.
  const gedreht = vertauschtSeiten(e.ausrichtung);
  const anzeigeBreite = gedreht ? masse.height : masse.width;
  const anzeigeHoehe = gedreht ? masse.width : masse.height;

  const kaesten = bloecke
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => typeof b.topLeftX === 'number' && masse.width && masse.height)
    .map(({ b, i }) => {
      const k = dreheKasten(
        { x1: b.topLeftX, y1: b.topLeftY, x2: b.bottomRightX, y2: b.bottomRightY },
        masse.width, masse.height, e.ausrichtung,
      );
      const { mittel, minimum } = werte[i];
      const stufe = stufeAus(mittel);
      // Ein Block mit gutem Mittel und einem schwachen Wort darin bekommt eine
      // eigene Marke. Er faellt sonst durch jedes Raster.
      const schwachesWort = minimum !== null && minimum < 0.8 && stufe !== 'schwach' ? ' hat-schwaches-wort' : '';
      return `<div class="kasten k-${stufe}${schwachesWort}" data-block="${i}"
        style="left:${(k.x1 / anzeigeBreite) * 100}%;top:${(k.y1 / anzeigeHoehe) * 100}%;width:${((k.x2 - k.x1) / anzeigeBreite) * 100}%;height:${((k.y2 - k.y1) / anzeigeHoehe) * 100}%"
        ><span class="nr">${i + 1}</span></div>`;
    })
    .join('');

  // Die Liste neben dem Bild. Beide Richtungen sind verbunden: ein Klick auf
  // einen Kasten hebt die Zeile hervor und umgekehrt.
  const blockliste = bloecke
    .map((b, i) => {
      const { mittel, minimum } = werte[i];
      const stufe = stufeAus(mittel);
      const schwachesWort = minimum !== null && minimum < 0.8 && stufe !== 'schwach' ? ' hat-schwaches-wort' : '';
      return `<li class="block b-${stufe}${schwachesWort}" data-block="${i}">
        <span class="nr">${i + 1}</span>
        <span class="blockart">${schuetze(b.type ?? '—')}</span>
        <span class="blockwert">${mittel === null ? '' : mittel.toFixed(2)}${minimum === null ? '' : ` <em>min ${minimum.toFixed(2)}</em>`}</span>
        <span class="blocktext">${schuetze((b.content ?? '').replace(/\s+/g, ' ').slice(0, 220))}</span>
      </li>`;
    })
    .join('');

  const positionen = (e.gedeutet.positionen ?? [])
    .map(
      (p) => `<tr><td>${schuetze(p.bezeichnung)}</td><td class="zahl">${schuetze(p.betrag)}</td>
        <td>${schuetze(p.leistungszeitraum_von ?? '')}${p.leistungszeitraum_bis ? ' bis ' + schuetze(p.leistungszeitraum_bis) : ''}</td></tr>`,
    )
    .join('');

  const felder = [
    ['Dokumentart', e.gedeutet.dokumentart],
    ['Lieferant', e.gedeutet.lieferant],
    ['Nummer', e.gedeutet.rechnungsnummer],
    ['Datum', e.gedeutet.rechnungsdatum],
    ['Netto', e.gedeutet.nettobetrag],
    ['Brutto', e.gedeutet.bruttobetrag],
    ['USt-Satz', e.gedeutet.ust_satz],
  ]
    .map(([k, v]) => `<tr><th>${k}</th><td>${v == null ? '<span class="leer">nicht gelesen</span>' : schuetze(v)}</td></tr>`)
    .join('');

  const konf = werte.map((w) => w.mittel).filter((w) => typeof w === 'number');
  // Blockarten mitzaehlen, damit die Unterzeile sagt, woraus die Seite besteht.
  const artenHier = [...new Set(bloecke.map((b) => b.type).filter(Boolean))];

  return `<section id="${e.name}">
  <h2>${e.name} <span class="art art-${schuetze(e.gedeutet.dokumentart)}">${schuetze(e.gedeutet.dokumentart ?? '—')}</span></h2>
  <div class="paar">
    <div class="bildseite">
      ${e.bild ? `<div class="bildrahmen"><img src="${schuetze(e.bild)}" alt="${e.name}" loading="lazy">${kaesten}</div>` : '<p class="leer">Kein Bild gefunden.</p>'}
      <div class="schalter">
        <label><input type="checkbox" class="zeigeKaesten" checked> Kästen zeigen</label>
        <label><input type="checkbox" class="nurSchwach"> nur unsichere</label>
      </div>
      <p class="unterzeile">${bloecke.length} Blöcke${artenHier.length ? ` (${schuetze(artenHier.join(', '))})` : ''}${konf.length ? `, Sicherheit ${Math.min(...konf).toFixed(2)} bis ${Math.max(...konf).toFixed(2)}` : ''}${masse.width ? `, gelesen als ${masse.width}×${masse.height} bei ${masse.dpi} dpi` : ''}${gedreht ? ` <b>— quer gelesen, Kästen um 90° zurückgedreht</b>` : ''}
      <br>Fahre über einen Kasten oder eine Zeile: beide heben sich gegenseitig hervor. Klicken hält die Hervorhebung fest.</p>
    </div>
    <div class="datenseite">
      <h3>Was daraus wurde</h3>
      <table class="felder">${felder}</table>
      ${positionen ? `<h3>Positionen</h3><table class="positionen"><thead><tr><th>Bezeichnung</th><th>Betrag</th><th>Leistungszeitraum</th></tr></thead><tbody>${positionen}</tbody></table>` : ''}
      ${e.gedeutet.anmerkung ? `<h3>Anmerkung des Modells</h3><p class="anmerkung">${schuetze(e.gedeutet.anmerkung)}</p>` : ''}
      <h3>Rohtext, wie der Anbieter ihn liefert</h3>
      <pre class="rohtext">${schuetze((seite.markdown ?? '').slice(0, 6000)) || '<span class="leer">leer</span>'}</pre>
      <h3>Blöcke, wie der Anbieter sie abgegrenzt hat</h3>
      <ul class="blockliste">${blockliste}</ul>
      <details><summary>Vollständige Antwort als JSON</summary><pre class="json">${schuetze(JSON.stringify(e.antwort, null, 2).slice(0, 200000))}</pre></details>
    </div>
  </div>
</section>`;
}

const arten = [...new Set(eintraege.map((e) => e.gedeutet.dokumentart ?? '—'))].sort();

const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Belegantworten — ${eintraege.length} Aufnahmen</title>
<style>
  :root {
    --grund: #fbfaf8; --text: #1c1a17; --leise: #6b6560; --linie: #e0dbd4;
    --gut: #2f7d4f; --mittel: #c08a2e; --schwach: #b3402f; --karte: #fff;
  }
  @media (prefers-color-scheme: dark) {
    :root { --grund:#14130f; --text:#eae6df; --leise:#98918a; --linie:#2f2c27; --karte:#1c1a16; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--grund); color:var(--text);
    font:15px/1.55 ui-sans-serif,-apple-system,"Segoe UI",Roboto,sans-serif; }
  header { position:sticky; top:0; z-index:10; background:var(--grund);
    border-bottom:1px solid var(--linie); padding:14px 24px; }
  h1 { margin:0 0 8px; font-size:19px; font-weight:640; letter-spacing:-.01em; }
  .filter { display:flex; flex-wrap:wrap; gap:6px; }
  .filter button { font:inherit; font-size:13px; padding:4px 11px; border:1px solid var(--linie);
    background:var(--karte); color:var(--text); border-radius:999px; cursor:pointer; }
  .filter button[aria-pressed="true"] { background:var(--text); color:var(--grund); border-color:var(--text); }
  main { padding:24px; max-width:1500px; margin:0 auto; }
  section { background:var(--karte); border:1px solid var(--linie); border-radius:10px;
    padding:18px; margin-bottom:22px; }
  h2 { margin:0 0 14px; font-size:16px; display:flex; align-items:center; gap:10px; }
  .art { font-size:12px; font-weight:500; padding:2px 9px; border-radius:999px;
    background:var(--linie); color:var(--leise); }
  .art-rechnung { background:#2f7d4f22; color:var(--gut); }
  .art-unlesbar { background:#b3402f22; color:var(--schwach); }
  .paar { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:22px; }
  @media (max-width:1000px) { .paar { grid-template-columns:1fr; } }
  .bildrahmen { position:relative; display:inline-block; max-width:100%; line-height:0; }
  .bildrahmen img { max-width:100%; height:auto; border-radius:6px; }
  .kasten { position:absolute; border:1.5px solid; border-radius:2px; cursor:pointer;
    transition:background .12s; }
  .kasten .nr { position:absolute; top:-9px; left:-3px; font-size:10px; line-height:1;
    padding:2px 4px; border-radius:3px; color:#fff; opacity:0; transition:opacity .12s; }
  .kasten.k-gut { border-color:var(--gut); } .kasten.k-gut .nr { background:var(--gut); }
  .kasten.k-mittel { border-color:var(--mittel); } .kasten.k-mittel .nr { background:var(--mittel); }
  .kasten.k-schwach { border-color:var(--schwach); } .kasten.k-schwach .nr { background:var(--schwach); }
  /* Gutes Mittel, ein schwaches Wort darin: gestrichelt statt durchgezogen.
     Der Fall faellt sonst durch jedes Raster, und er ist der gefaehrliche. */
  .kasten.hat-schwaches-wort { border-style:dashed; border-color:var(--schwach); }
  .kasten.hat-schwaches-wort .nr { background:var(--schwach); }
  .kasten:hover, .kasten.aktiv { background:rgba(255,214,0,.34); border-width:2.5px; }
  .kasten:hover .nr, .kasten.aktiv .nr { opacity:1; }
  .bildrahmen.ohneKaesten .kasten { display:none; }
  .bildrahmen.nurSchwach .kasten.k-gut:not(.hat-schwaches-wort) { display:none; }
  .bildrahmen.nurSchwach .kasten.k-mittel:not(.hat-schwaches-wort) { display:none; }
  .schalter { display:flex; gap:16px; margin-top:9px; font-size:13px; color:var(--leise); }
  .schalter label { display:flex; align-items:center; gap:5px; cursor:pointer; }
  .blockliste { list-style:none; margin:0; padding:0; max-height:360px; overflow:auto;
    border:1px solid var(--linie); border-radius:6px; }
  .block { display:grid; grid-template-columns:26px 74px 88px minmax(0,1fr); gap:7px;
    align-items:baseline; padding:5px 9px; font-size:12.5px; cursor:pointer;
    border-bottom:1px solid var(--linie); }
  .block:last-child { border-bottom:0; }
  .block:hover, .block.aktiv { background:rgba(255,214,0,.22); }
  .block .nr { color:var(--leise); font-variant-numeric:tabular-nums; }
  .blockart { color:var(--leise); }
  .blockwert { font-variant-numeric:tabular-nums; text-align:right; }
  .b-gut .blockwert { color:var(--gut); }
  .b-mittel .blockwert { color:var(--mittel); }
  .b-schwach .blockwert { color:var(--schwach); font-weight:600; }
  .blockwert em { font-style:normal; opacity:.65; font-size:11px; }
  .hat-schwaches-wort .blockwert em { color:var(--schwach); opacity:1; font-weight:600; }
  .blocktext { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .block.aktiv .blocktext { white-space:normal; }
  .unterzeile { font-size:12.5px; color:var(--leise); margin:8px 0 0; line-height:1.5; }
  h3 { font-size:13px; text-transform:uppercase; letter-spacing:.05em; color:var(--leise);
    margin:18px 0 7px; font-weight:600; }
  h3:first-child { margin-top:0; }
  table { border-collapse:collapse; width:100%; font-size:14px; }
  .felder th { text-align:left; color:var(--leise); font-weight:500; width:110px; padding:3px 0; vertical-align:top; }
  .felder td { padding:3px 0; }
  .positionen th { text-align:left; font-size:12px; color:var(--leise); border-bottom:1px solid var(--linie); padding:5px 8px 5px 0; }
  .positionen td { padding:5px 8px 5px 0; border-bottom:1px solid var(--linie); vertical-align:top; }
  .zahl { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
  .leer { color:var(--leise); font-style:italic; }
  .anmerkung { margin:0; padding:9px 12px; background:var(--grund); border-left:3px solid var(--mittel); border-radius:0 5px 5px 0; }
  pre { margin:0; padding:11px; background:var(--grund); border:1px solid var(--linie);
    border-radius:6px; overflow:auto; font:12.5px/1.5 ui-monospace,Menlo,monospace; white-space:pre-wrap;
    word-break:break-word; max-height:340px; }
  details { margin-top:14px; } summary { cursor:pointer; font-size:13px; color:var(--leise); }
  details pre { max-height:460px; margin-top:8px; }
</style></head><body>
<header>
  <h1>${eintraege.length} Aufnahmen, gelesen von ${schuetze(eintraege[0].antwort.model ?? 'mistral')}</h1>
  <div class="filter">
    <button aria-pressed="true" data-art="">alle</button>
    ${arten.map((a) => `<button aria-pressed="false" data-art="${schuetze(a)}">${schuetze(a)}</button>`).join('')}
  </div>
</header>
<main>${eintraege.map(abschnitt).join('\n')}</main>
<script>
  // Kasten und Zeile sind zwei Ansichten desselben Blocks. Beruehrung hebt
  // beide hervor, ein Klick haelt die Hervorhebung fest, damit man den Text
  // lesen kann, ohne die Maus stillzuhalten.
  // Kasten und Zeile sind zwei Ansichten desselben Blocks. Beruehrung hebt
  // beide hervor, ein Klick haelt die Hervorhebung fest, damit man den Text
  // lesen kann, ohne die Maus stillzuhalten.
  //
  // Ohne Vorlagen-Zeichenketten geschrieben: dieses Skript steht selbst in
  // einer solchen, und ein Backtick hier wuerde sie beenden.
  document.querySelectorAll('main section').forEach(function (teil) {
    function paare(nr) {
      return [
        ...teil.querySelectorAll('.kasten[data-block="' + nr + '"]'),
        ...teil.querySelectorAll('.block[data-block="' + nr + '"]'),
      ];
    }
    var festgehalten = null;
    function setze(nr, an) {
      paare(nr).forEach(function (k) { k.classList.toggle('aktiv', an); });
    }

    teil.querySelectorAll('.kasten, .block').forEach(function (el) {
      var nr = el.dataset.block;
      el.addEventListener('mouseenter', function () { if (festgehalten === null) setze(nr, true); });
      el.addEventListener('mouseleave', function () { if (festgehalten === null) setze(nr, false); });
      el.addEventListener('click', function () {
        if (festgehalten !== null) setze(festgehalten, false);
        if (festgehalten === nr) { festgehalten = null; return; }
        festgehalten = nr;
        setze(nr, true);
        var zeile = teil.querySelector('.block[data-block="' + nr + '"]');
        if (zeile) zeile.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });

    var rahmen = teil.querySelector('.bildrahmen');
    var anKaesten = teil.querySelector('.zeigeKaesten');
    if (anKaesten) anKaesten.addEventListener('change', function (ev) {
      if (rahmen) rahmen.classList.toggle('ohneKaesten', !ev.target.checked);
    });
    var nurSchwach = teil.querySelector('.nurSchwach');
    if (nurSchwach) nurSchwach.addEventListener('change', function (ev) {
      if (rahmen) rahmen.classList.toggle('nurSchwach', ev.target.checked);
    });
  });

  const knoepfe = [...document.querySelectorAll('.filter button')];
  const arten = ${JSON.stringify(eintraege.map((e) => e.gedeutet.dokumentart ?? '—'))};
  const teile = [...document.querySelectorAll('main section')];
  knoepfe.forEach((k) => k.addEventListener('click', () => {
    knoepfe.forEach((x) => x.setAttribute('aria-pressed', String(x === k)));
    teile.forEach((s, i) => { s.hidden = k.dataset.art !== '' && arten[i] !== k.dataset.art; });
  }));
</script>
</body></html>`;

const ziel = join(ORDNER, nurArt ? `_ansicht-${nurArt}.html` : '_ansicht.html');
writeFileSync(ziel, html, 'utf8');
console.log(`${eintraege.length} Aufnahmen geschrieben nach ${ziel}`);
console.log(`Oeffnen mit:  open ${ziel}`);
