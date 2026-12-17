// ---------- report mode: a guided tour of the findings ----------
// Stops live in data/report.json. A new report = a new report.json; no code changes.
// Relies on app.js (loaded first): map, $, esc, showTab.

const story = { data: null, i: 0, on: false, saved: null };
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

async function loadReport() {
  try {
    const r = await fetch('data/report.json', { cache: 'no-cache' });
    if (!r.ok) return;
    story.data = await r.json();
  } catch (err) {
    console.warn('No report', err);
    return;
  }
  $('storyBtn').hidden = false;
  $('storyBtn').title = story.data.title || '';

}

function camera(s) {
  const c = s.camera || {};
  const opts = { center: c.center, zoom: c.zoom, pitch: c.pitch || 0, bearing: c.bearing || 0, essential: true };
  if (reduceMotion) map.jumpTo(opts);
  else map.flyTo({ ...opts, duration: 3500, curve: 1.5 });
}

// set a control and let app.js react as if the person had changed it
function setControl(el, value) {
  if (!el) return;
  const key = el.type === 'checkbox' || el.type === 'radio' ? 'checked' : 'value';
  if (el[key] === value) return;
  el[key] = value;
  el.dispatchEvent(new Event(el.type === 'range' ? 'input' : 'change'));
}

function applyView(v = {}) {
  if (v.mode) setControl(document.querySelector(`#mode input[value="${v.mode}"]`), true);
  if (v.user) setControl($('user'), v.user);
  setControl($('year'), $('year').min);
  for (const [k, on] of Object.entries(v.layers || {})) setControl(document.querySelector(`[data-layer="${k}"]`), on);
}

function saveState() {
  const layers = {};
  document.querySelectorAll('[data-layer]').forEach((cb) => { layers[cb.dataset.layer] = cb.checked; });
  return {
    view: { mode: document.querySelector('#mode input:checked').value, user: $('user').value, layers },
    year: $('year').value,
    camera: { center: map.getCenter().toArray(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() }
  };
}

function setPin(s) {
  const src = map.getSource('story-pin');
  if (!src) return;
  src.setData({ type: 'FeatureCollection', features: s && s.point ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: s.point }, properties: {} }] : [] });
}

function renderStop() {
  const stops = story.data.stops, s = stops[story.i], last = story.i === stops.length - 1;
  const parts = [];
  if (s.part) parts.push(`<p class="st-part">${esc(s.part)}</p>`);
  parts.push(`<h2 class="st-name">${esc(s.name)}</h2>`);
  if (s.stat) parts.push(`<p class="st-stat">${esc(s.stat)}</p>`);
  if (s.look) parts.push(`<p class="st-look">${esc(s.look)}</p>`);
  for (const t of s.text || []) parts.push(`<p>${esc(t)}</p>`);
  for (const [k, label] of [['why', 'Why'], ['fix', 'Fix']]) {
    if (s[k]) parts.push(`<h3>${label}</h3><p>${esc(s[k])}</p>`);
  }
  if (s.point) {
    const [lng, lat] = s.point;
    parts.push(`<p><a href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}" target="_blank" rel="noopener">Street View</a></p>`);
  }
  if (last && story.data.link) parts.push(`<p><a href="${esc(story.data.link)}" target="_blank" rel="noopener">Read the full report</a></p>`);

  $('stBody').innerHTML = parts.join('');
  $('stBody').scrollTop = 0;
  $('stCount').textContent = `${story.i + 1} of ${stops.length}`;
  $('stBar').style.width = `${((story.i + 1) / stops.length) * 100}%`;
  $('stBack').disabled = story.i === 0;
  $('stNext').textContent = last ? 'Finish' : story.i === 0 ? 'Start' : 'Next';
  history.replaceState(null, '', `#report-${story.i + 1}`);

  document.querySelectorAll('.mapboxgl-popup').forEach((p) => p.remove());
  applyView(s.view);
  setPin(s);
  camera(s);
}

function goTo(i) {
  const n = story.data.stops.length;
  story.i = Math.max(0, Math.min(n - 1, i));
  renderStop();
}

function enterStory(start = 0) {
  if (!story.data || story.on) return;
  story.on = true;
  story.saved = saveState();
  if ($('panel').classList.contains('collapsed')) $('collapse').click();
  $('stTitle').textContent = story.data.title || 'Report';
  $('panel').classList.add('story');
  $('story').hidden = false;
  if (map.getLayer('story-pin')) map.setLayoutProperty('story-pin', 'visibility', 'visible');
  goTo(start);
  $('stNext').focus();
}

function exitStory() {
  if (!story.on) return;
  story.on = false;
  $('panel').classList.remove('story');
  $('story').hidden = true;
  if (map.getLayer('story-pin')) map.setLayoutProperty('story-pin', 'visibility', 'none');
  setPin(null);
  const s = story.saved;
  applyView(s.view);
  setControl($('year'), s.year);
  map.flyTo({ ...s.camera, essential: true, duration: reduceMotion ? 0 : 2000 });
  history.replaceState(null, '', location.pathname + location.search);
  $('storyBtn').focus();
}

// the map's Reset view button returns to the current stop while the tour is on
resetHook = () => {
  if (!story.on) return false;
  camera(story.data.stops[story.i]);
  return true;
};

document.addEventListener('mapready', async () => {
  map.addSource('story-pin', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'story-pin', type: 'circle', source: 'story-pin',
    layout: { visibility: 'none' },
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 14, 17, 46],
      'circle-color': 'rgba(0,0,0,0)',
      'circle-stroke-color': '#ecebe8', 'circle-stroke-width': 2.5, 'circle-pitch-alignment': 'map'
    } });
  await loadReport();
  const m = location.hash.match(/^#report(?:-(\d+))?$/);
  if (m && story.data) enterStory(m[1] ? Number(m[1]) - 1 : 0);
});

$('storyBtn').addEventListener('click', () => enterStory(0));
$('stExit').addEventListener('click', exitStory);
$('stBack').addEventListener('click', () => goTo(story.i - 1));
$('stNext').addEventListener('click', () => {
  if (story.i === story.data.stops.length - 1) exitStory();
  else goTo(story.i + 1);
});
document.addEventListener('keydown', (e) => {
  if (!story.on || e.target.matches('input, select, textarea')) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); $('stNext').click(); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); if (story.i > 0) goTo(story.i - 1); }
  else if (e.key === 'Escape') exitStory();
});
