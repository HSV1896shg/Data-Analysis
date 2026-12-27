// Nur Darstellung: Dashboard-Cockpit und Diagrammstil. Datenabruf und Berechnungen bleiben unverändert.
'use strict';
PAGES.start[0] = 'Dashboard';
PAGES.training[0] = 'Aktivitäten';
let gid = 0;
const COLORS = {sleep: '#9b7bff', hrv: '#00e5b0', rhr: '#ff5fb8', battery: '#00d5ff', stress: '#9b7bff', load: '#00d5ff'};
for (const [k, c] of Object.entries(COLORS)) DEMO.metrics[k].color = c;

const area = (pts, color, floor) => {
  const id = 'g' + (++gid);
  return `<defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${pts[0][0]},${floor} ${pts.join(' ')} ${pts.at(-1)[0]},${floor}" fill="url(#${id})"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
};
const grid = h => [.25, .5, .75].map(f => `<line class="gl" x1="0" x2="300" y1="${h * f}" y2="${h * f}"/>`).join('');

spark = m => {
  const v = m.values.slice(-14).filter(x => x != null);
  if (v.length < 2) return '';
  const min = Math.min(...v), span = Math.max(...v) - min || 1;
  return `<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">${area(v.map((x, i) => [i * 100 / (v.length - 1), 34 - (x - min) / span * 30]), m.color, 40)}</svg>`;
};
// Diagramm der Analyseseite: gleiche Werte, gleiche Klickflächen, neuer Stil
graph = (v, color) => {
  if (!known(v).length) return '<p class="card">Für diesen Zeitraum sind keine Daten vorhanden.</p>';
  const bars = aKey === 'training' || aKey === 'load', step = 300 / v.length;
  const min = bars ? 0 : Math.min(...known(v)), max = Math.max(...known(v), min + 1), pad = bars ? 0 : (max - min) * .15;
  const y = x => 140 - (x - min + pad) / (max - min + 2 * pad) * 130, x = i => i * step + step / 2;
  const shape = bars
    ? v.map((n, i) => `<rect x="${x(i) - step * .35}" y="${y(n)}" width="${step * .7}" height="${140 - y(n)}" rx="1" fill="${color}"/>`).join('')
    : area(v.map((n, i) => n == null ? null : [x(i), y(n)]).filter(Boolean), color, 140);
  const mark = aPoint === null || v[aPoint] == null ? '' : `<line x1="${x(aPoint)}" x2="${x(aPoint)}" y1="0" y2="140" stroke="#fff" stroke-dasharray="3"/><circle cx="${x(aPoint)}" cy="${y(v[aPoint])}" r="4" fill="${color}" stroke="#fff"/>`;
  const date = i => day(aShift + v.length - 1 - i);
  return `<div class="panel"><small>Höchstwert ${show(max)}</small><svg class="bars" viewBox="0 0 300 140">${grid(140)}${shape}${mark}` +
    v.map((n, i) => `<rect data-point="${i}" x="${i * step}" y="0" width="${step}" height="140" fill="transparent"><title>${full(aShift + v.length - 1 - i)}: ${show(n)}</title></rect>`).join('') +
    `</svg><div class="axis"><span>${date(0)}</span><span>${date(Math.floor(v.length / 2))}</span><span>${date(v.length - 1)}</span></div><small>Unterkante ${show(min - pad)}</small></div>`;
};

function trendCard(key, title, cls) {
  const m = DEMO.metrics[key], v = m.values.slice(-30), k = v.filter(x => x != null), step = 300 / v.length;
  let body = '<p class="mute">Keine Daten in den letzten 30 Tagen.</p>';
  if (k.length > 1) {
    const bars = key === 'load', min = bars ? 0 : Math.min(...k), span = Math.max(...k) - min || 1, y = x => 92 - (x - min) / span * 84;
    body = `<svg class="bars" preserveAspectRatio="none" viewBox="0 0 300 100">${grid(100)}` + (bars
      ? v.map((n, i) => n == null ? '' : `<rect x="${i * step + 1}" y="${y(n)}" width="${step - 2}" height="${100 - y(n)}" rx="2" fill="${m.color}"/>`).join('')
      : area(v.map((n, i) => n == null ? null : [i * step + step / 2, y(n)]).filter(Boolean), m.color, 100)) +
      `</svg><div class="axis"><span>${day(29)}</span><span>${day(15)}</span><span>${day(0)}</span></div>`;
  }
  return `<button class="card ${cls || ''}" data-metric="${key}"><small>${title}</small><strong class="now">${value(key, last(key))}</strong>${body}</button>`;
}
const meter = (name, part, text) => `<div class="meter"><span>${name}</span><span>${text}</span><progress max="1" value="${part}"></progress></div>`;

views.start = () => {
  const r = analyse(), row = k => r.rows.find(x => x.key === k);
  const kpi = (k, title) => `<button class="card kpi" data-metric="${k}"><small>${title || DEMO.metrics[k].name}${stamp(k)}</small><b>${value(k, last(k))}</b>
    <small>${row(k)?.state ? '7 Tage ' + row(k).a + ', davor ' + row(k).b : 'kein Vergleich möglich'}</small>${spark(DEMO.metrics[k])}</button>`;
  const status = ['Gewohnt', 'Beobachten', 'Erholen'][r.level] || 'Offen';
  const month = DEMO.activities.filter(a => a.day < 30), sports = [...new Set(month.map(a => a.sport))];
  const total = month.reduce((s, a) => s + a.min, 0);
  const weeks = Array.from({length: 8}, (_, i) => DEMO.activities.filter(a => a.day >= (7 - i) * 7 && a.day < (8 - i) * 7).reduce((s, a) => s + a.min, 0));
  const top = Math.max(1, ...weeks);
  return `<section class="kpis"><a class="card kpi hero lvl${r.level}" href="#coach"><small>Erholungsstatus</small><b>${status}</b><small>${r.known} von ${r.rows.length} Werten verfügbar</small></a>
      ${kpi('load', 'Trainingsbelastung')}${kpi('rhr')}${kpi('hrv')}${kpi('sleep')}${kpi('battery')}</section>
    <section class="cockpit">${trendCard('load', 'Trainingsbelastung, 30 Tage', 'wide')}${trendCard('rhr', 'Ruhepuls, 30 Tage')}
      <div class="card wide"><small>Trainingsminuten, letzte 8 Wochen (bis heute)</small><svg class="bars" preserveAspectRatio="none" viewBox="0 0 300 100">${grid(100)}` +
      weeks.map((m, i) => `<rect x="${i * 37.5 + 6}" y="${100 - m / top * 88}" width="26" height="${m / top * 88}" rx="4" fill="#00d5ff" opacity="${i === 7 ? 1 : .55}"><title>${Math.round(m)} min</title></rect>`).join('') +
      `</svg><div class="axis"><span>vor 7 Wochen</span><span>aktuell ${Math.round(weeks[7])} min</span></div></div>
      <div><h2>Letzte Aktivitäten</h2>${activities(DEMO.activities.slice(0, 4))}</div></section>
    <h2>Detailanalysen</h2>
    <details open><summary>Schlaf und HRV</summary><div class="cockpit">${trendCard('sleep', 'Schlafdauer')}${trendCard('hrv', 'HRV-Verlauf')}</div></details>
    <details><summary>Body Battery und Stress</summary><div class="cockpit">${trendCard('battery', 'Body Battery')}${trendCard('stress', 'Stress')}</div></details>
    <details><summary>Sportarten, 30 Tage</summary><div class="card">${sports.map(s => { const m = month.filter(a => a.sport === s).reduce((x, a) => x + a.min, 0);
      return meter(s, m / total, `${Math.round(m)} min`); }).join('') || '<p class="mute">Keine Einheiten.</p>'}</div></details>`;
};
route();
