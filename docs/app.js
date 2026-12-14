mapboxgl.accessToken = 'pk.eyJ1IjoiZ29kZnJleW1hIiwiYSI6ImNteGlrcGtkcTAwazAyenB6MXU4bmJ5aDUifQ.Qq7J5fZKPUwmEu89iRCYmQ';

// Your GitHub repo, used to show when the map's code last changed. Leave '' to hide that line.
const REPO = 'godfreyma/toronto-road-safety';

// ---------- colours and legend text ----------
const HEX = {
  category: [
    ['Intensifying', '#ff2d55', 'Hot most years, getting worse'],
    ['Persistent', '#ff5a1f', 'Hot most years, holding steady'],
    ['Consecutive', '#ff9500', 'Hot the last few years running'],
    ['New', '#ffcc00', 'Hot for the first time this year'],
    ['Sporadic', '#ffe58f', 'On and off, hot this year'],
    ['Diminishing', '#3fa9ff', 'Hot most years, improving'],
    ['Historical', '#8fd0ff', 'Was hot, not anymore']
  ],
  hotspot: [
    ['Hot spot 99%', '#ff2d55', 'Centre of a very strong crash cluster'],
    ['Hot spot 95%', '#ff7a00', 'Centre of a strong crash cluster'],
    ['Hot spot 90%', '#ffcc00', 'Centre of a moderate crash cluster']
  ]
};
HEX.ped_hotspot = HEX.hotspot;
const NOTES = {
  category: 'How each area changed',
  hotspot: 'All crashes',
  ped_hotspot: 'Crashes involving pedestrians'
};
const GROUPS = { hex: ['hex', 'hex-line'], heat: ['heat'], pts: ['pts', 'clusters', 'cluster-count'], rlc: ['rlc'], sat: ['satellite'] };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let mode = 'category';
const hidden = new Set();
let hexData = null;
let years = '';

const map = new mapboxgl.Map({
  container: 'map',
  style: 'mapbox://styles/godfreyma/cmxiirkt9004e01sah2uy13rh',
  center: [-79.38, 43.71],
  zoom: 10.3
});
map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');

// ---------- red light camera icon, drawn in code ----------
// badge: optional colour for a small result dot in the corner
function trafficLightIcon(size, badge) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const w = size * 0.42, h = size * 0.84, x = size * 0.18, y = (size - h) / 2;
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, w * 0.3); else g.rect(x, y, w, h);
  g.fillStyle = '#111316';
  g.fill();
  g.lineWidth = size * 0.06;
  g.strokeStyle = '#ffffff';
  g.stroke();
  [['#ff3b30', 1], ['#ffb020', 0.3], ['#34c759', 0.3]].forEach(([col, alpha], i) => {
    g.globalAlpha = alpha;
    g.beginPath();
    g.arc(x + w / 2, y + h * (0.2 + i * 0.3), w * 0.26, 0, Math.PI * 2);
    g.fillStyle = col;
    g.fill();
  });
  g.globalAlpha = 1;
  if (badge) {
    g.beginPath();
    g.arc(size * 0.74, size * 0.74, size * 0.17, 0, Math.PI * 2);
    g.fillStyle = badge;
    g.fill();
    g.lineWidth = size * 0.05;
    g.strokeStyle = '#0b0c0e';
    g.stroke();
  }
  return c;
}
const BADGES = { 'rlc-good': '#4cd17a', 'rlc-bad': '#ff5c5c', 'rlc-na': '#8d949c' };

function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === name)));
  document.querySelectorAll('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== name; });
  if ($('panel').classList.contains('collapsed')) $('collapse').click();
}

// ---------- hotspot helpers ----------
function hexColor() {
  const expr = ['match', ['get', mode]];
  for (const [k, col] of HEX[mode]) expr.push(k, col);
  expr.push('rgba(0,0,0,0)');
  return expr;
}

function hexFilter() {
  const keep = HEX[mode].map((r) => r[0]).filter((k) => !hidden.has(k));
  return ['in', ['get', mode], ['literal', keep]];
}

function drawLegend() {
  const n = {};
  for (const f of hexData.features) n[f.properties[mode]] = (n[f.properties[mode]] || 0) + 1;
  $('hotNote').textContent = `${NOTES[mode]}, ${years}`;
  $('legend').innerHTML = HEX[mode].map(([k, col, desc]) =>
    `<button type="button" class="lg${hidden.has(k) ? ' off' : ''}" data-k="${esc(k)}" aria-pressed="${!hidden.has(k)}">` +
    `<i class="hx" style="background:${col}"></i><span><b>${esc(k)}</b><small>${esc(desc)}</small></span>` +
    `<em>${(n[k] || 0).toLocaleString()}</em></button>`
  ).join('');
  if ($('showAll')) $('showAll').hidden = hidden.size === 0;
}

function applyHex() {
  map.setPaintProperty('hex', 'fill-color', hexColor());
  map.setPaintProperty('hex-line', 'line-color', hexColor());
  map.setFilter('hex', hexFilter());
  map.setFilter('hex-line', hexFilter());
  drawLegend();
}

function pointFilter() {
  const f = ['all', ['>=', ['get', 'year'], +$('year').value]];
  if ($('user').value !== 'all') f.push(['==', ['get', $('user').value], 1]);
  return f;
}

const ok = (v) => v != null && v !== 'null' && v !== '';
function involvedText(p) {
  const who = [p.ped == 1 && 'pedestrian', p.cyc == 1 && 'cyclist', p.moto == 1 && 'motorcyclist'].filter(Boolean);
  return who.length ? `Vehicle and ${who.join(' and ')}` : 'Vehicles only';
}
function crashType(p) {
  return ok(p.impact) ? String(p.impact).toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : null;
}

// Google Street View at a point (opens the newest imagery; older years are under "See more dates")
function streetView(lng, lat, year) {
  const url = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
  return `<br><a href="${url}" target="_blank" rel="noopener">Open Street View</a>` +
    (year ? `<br><span class="pop-muted">For ${esc(year)}, use "See more dates" in Street View</span>` : '');
}

function popup(e, html) {
  new mapboxgl.Popup({ maxWidth: '260px' }).setLngLat(e.lngLat).setHTML(html).addTo(map);
}

// ---------- dates for the Data tab ----------
function fmtDate(iso) {
  if (!iso) return '–';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
}

function nextRefresh() {
  const now = new Date();
  let d = new Date(now.getFullYear(), now.getMonth(), 3);
  if (now >= d) d = new Date(now.getFullYear(), now.getMonth() + 1, 3);
  return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
}

async function fillDataTab(meta) {
  $('uRefreshed').textContent = fmtDate(meta.updated);
  $('uNext').textContent = nextRefresh();

  const sources = await fetch('data/sources.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  $('srcRows').innerHTML = sources && sources.length
    ? sources.map((s) => `<tr><td>${esc(s.name)}</td><td>${fmtDate(s.source_updated)}</td><td>${fmtDate(s.pulled)}</td></tr>`).join('')
    : `<tr><td colspan="3">Dates appear after the next refresh.</td></tr>`;

  if (!REPO || REPO.startsWith('YOUR-')) {
    $('uCodeLabel').hidden = true;
    $('uCode').hidden = true;
    return;
  }
  const commits = await fetch(`https://api.github.com/repos/${REPO}/commits?path=docs/app.js&per_page=1`)
    .then((r) => (r.ok ? r.json() : null)).catch(() => null);
  $('uCode').textContent = commits && commits[0] ? fmtDate(commits[0].commit.committer.date) : '–';
}

// ---------- build the map ----------
map.on('load', async () => {
  const [meta, hexes, rlc, ksiPts] = await Promise.all([
    fetch('data/meta.json').then((r) => r.json()),
    fetch('data/hotspots.geojson').then((r) => r.json()),
    fetch('data/vz_sites.geojson').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('data/ksi_points.geojson').then((r) => r.json())
  ]);
  hexData = hexes;
  years = `${meta.first_year}–${meta.last_year}`;

  const hotCount = hexes.features.filter((f) => f.properties.hotspot !== 'Not significant').length;
  $('lede').innerHTML = `<b>${meta.ksi_collisions.toLocaleString()}</b> fatal or serious crashes, ${years}. ` +
    `<b>${hotCount.toLocaleString()}</b> hotspots.`;
  $('year').min = meta.first_year;
  $('year').max = meta.last_year;
  $('year').value = meta.first_year;
  $('yearLabel').textContent = meta.first_year;
  $('yMin').textContent = meta.first_year;
  $('yMax').textContent = meta.last_year;

  // hexagons and heatmap go under the basemap's labels so street names stay readable
  const firstLabel = (map.getStyle().layers.find((l) => l.type === 'symbol') || {}).id;

  // satellite imagery (off by default), under the data and the basemap labels
  map.addSource('satellite', { type: 'raster', url: 'mapbox://mapbox.satellite', tileSize: 256 });
  map.addLayer({ id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' },
    paint: { 'raster-brightness-max': 0.8, 'raster-saturation': -0.2 } }, firstLabel);

  map.addSource('hex', { type: 'geojson', data: hexes });
  map.addLayer({ id: 'hex', type: 'fill', source: 'hex',
    paint: { 'fill-color': hexColor(), 'fill-opacity': 0.45 }, filter: hexFilter() }, firstLabel);
  map.addLayer({ id: 'hex-line', type: 'line', source: 'hex',
    paint: { 'line-color': hexColor(), 'line-width': 0.8, 'line-opacity': 0.9 }, filter: hexFilter() }, firstLabel);

  // heatmap uses the raw points; the dots use a clustered copy
  map.addSource('ksi', { type: 'geojson', data: ksiPts });
  map.addLayer({ id: 'heat', type: 'heatmap', source: 'ksi', maxzoom: 14,
    paint: {
      'heatmap-radius': 12,
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'],
        0, 'rgba(0,0,0,0)', 0.2, 'rgba(255,120,0,0.35)', 0.5, '#ff7a00', 0.8, '#ff3d2e', 1, '#ffe2c4'],
      'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 14, 0]
    } }, firstLabel);
  // ---------- crash clusters: numbers when zoomed out, single dots when zoomed in ----------
  map.addSource('ksi-cl', {
    type: 'geojson', data: ksiPts, cluster: true, clusterRadius: 45, clusterMaxZoom: 22,
    clusterProperties: { fatal: ['+', ['get', 'fatal']] }   // number of fatal crashes in each cluster
  });
  map.addLayer({ id: 'clusters', type: 'circle', source: 'ksi-cl', minzoom: 11, filter: ['has', 'point_count'],
    paint: {
      'circle-color': ['interpolate', ['linear'], ['get', 'point_count'],
        2, '#6b3d22',    // few crashes: dim orange (heatmap's faint edge)
        8, '#b85a1a',
        20, '#ff7a00',   // heatmap's middle orange
        50, '#ff3d2e'    // heatmap's red: the biggest clusters only
      ],
      'circle-opacity': 0.95,
      'circle-radius': ['step', ['get', 'point_count'], 11, 5, 14, 20, 18, 50, 23],
      'circle-stroke-width': 2,
      'circle-stroke-color': ['case', ['>', ['get', 'fatal'], 0], '#ffffff', '#8f9aa8']
    } });
  map.addLayer({ id: 'cluster-count', type: 'symbol', source: 'ksi-cl', minzoom: 11, filter: ['has', 'point_count'],
    layout: {
      'text-field': ['get', 'point_count_abbreviated'],
      'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
      'text-size': 12, 'text-allow-overlap': true
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b0c0e', 'text-halo-width': 1.2 } });
  map.addLayer({ id: 'pts', type: 'circle', source: 'ksi-cl', minzoom: 11, filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 3, 16, 6],
      'circle-color': ['case', ['==', ['get', 'fatal'], 1], '#ffffff', '#8f9aa8'],
      'circle-stroke-width': 1.5, 'circle-stroke-color': '#0b0c0e'
    } });

  // click a cluster: zoom in, or list the crashes if they're all at the same spot
  map.on('click', 'clusters', (e) => {
    const f = e.features[0];
    const src = map.getSource('ksi-cl');
    const id = f.properties.cluster_id;
    src.getClusterExpansionZoom(id, (err, zoom) => {
      if (err) return;
      if (zoom < 20 && map.getZoom() < 17) {
        map.easeTo({ center: f.geometry.coordinates, zoom });
        return;
      }
      src.getClusterLeaves(id, 100, 0, (err2, leaves) => {
        if (err2) return;
        const rows = leaves.slice(0, 8).map((l) => {
          const p = l.properties;
          return `${esc(p.year)} · ${p.fatal == 1 ? 'Fatal' : 'Serious injury'} · ${esc(involvedText(p))}`;
        });
        const first = leaves[0] ? leaves[0].properties : {};
        const where = [first.street1, first.street2].filter(ok).map(esc).join(' &amp; ');
        popup(e, `<b>${leaves.length} crashes at this spot</b>` + (where ? `<br><span class="pop-muted">${where}</span>` : '') +
          `<br>${rows.join('<br>')}` + (leaves.length > 8 ? `<br><span class="pop-muted">and ${leaves.length - 8} more</span>` : '') +
          streetView(...f.geometry.coordinates));
      });
    });
  });

  if (rlc) {
    $('rlcIcon').src = trafficLightIcon(64).toDataURL();
    for (const [id, col] of Object.entries(BADGES)) {
      const icon = trafficLightIcon(64, col);
      map.addImage(id, icon.getContext('2d').getImageData(0, 0, 64, 64), { pixelRatio: 2 });
    }
    $('keyGood').src = trafficLightIcon(64, BADGES['rlc-good']).toDataURL();
    $('keyBad').src = trafficLightIcon(64, BADGES['rlc-bad']).toDataURL();
    $('keyNa').src = trafficLightIcon(64, BADGES['rlc-na']).toDataURL();

    const rels = rlc.features.map((f) => f.properties.relative_effect).filter((v) => typeof v === 'number');
    const better = rels.filter((v) => v < 1).length;
    $('rlcStats').innerHTML = `<b>${rlc.features.length}</b> cameras checked. ` +
      `<b>${better}</b> beat the city, <b>${rels.length - better}</b> didn't` +
      (rlc.features.length > rels.length ? `, ${rlc.features.length - rels.length} had too little data.` : '.');

    map.addSource('rlc', { type: 'geojson', data: rlc });
    map.addLayer({ id: 'rlc', type: 'symbol', source: 'rlc',
      layout: {
        'icon-image': ['case',
          ['!=', ['typeof', ['get', 'relative_effect']], 'number'], 'rlc-na',
          ['<', ['get', 'relative_effect'], 1], 'rlc-good',
          'rlc-bad'],
        'icon-allow-overlap': true, visibility: 'none',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 15, 1.1]
      } });
  } else {
    $('rlcRow').style.display = 'none';
    $('rlcTab').style.display = 'none';
  }

  drawLegend();
  fillDataTab(meta);

  // ---------- controls ----------
  const rlcBox = document.querySelector('[data-layer="rlc"]');
  document.querySelectorAll('[data-layer]').forEach((cb) => cb.addEventListener('change', () => {
    for (const id of GROUPS[cb.dataset.layer]) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', cb.checked ? 'visible' : 'none');
    }
    if (cb.dataset.layer === 'sat') {
      map.setPaintProperty('hex', 'fill-opacity', cb.checked ? 0.3 : 0.45);
    }
    if (cb === rlcBox) {
      $('rlcOn').hidden = cb.checked;
      if (cb.checked) showTab('rlc');
    }
  }));
  $('rlcOn').addEventListener('click', () => {
    rlcBox.checked = true;
    rlcBox.dispatchEvent(new Event('change'));
  });

  document.querySelectorAll('#mode input').forEach((r) => r.addEventListener('change', () => {
    mode = r.value;
    hidden.clear();
    applyHex();
  }));

  // click = show only this category; shift/ctrl/cmd + click = add or remove it
  $('legend').addEventListener('click', (e) => {
    const row = e.target.closest('.lg');
    if (!row) return;
    const k = row.dataset.k;
    const all = HEX[mode].map((r) => r[0]);
    const shown = all.filter((x) => !hidden.has(x));
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (hidden.has(k)) hidden.delete(k);
      else if (shown.length > 1) hidden.add(k);   // always keep at least one showing
    } else if (shown.length === 1 && shown[0] === k) {
      hidden.clear();                              // clicking the only one again shows everything
    } else {
      hidden.clear();
      all.forEach((x) => { if (x !== k) hidden.add(x); });
    }
    applyHex();
  });
  if ($('showAll')) $('showAll').addEventListener('click', () => { hidden.clear(); applyHex(); });

  const updatePoints = () => {
    const y0 = +$('year').value, u = $('user').value;
    $('yearLabel').textContent = y0;
    map.getSource('ksi-cl').setData({
      type: 'FeatureCollection',
      features: ksiPts.features.filter((f) => f.properties.year >= y0 && (u === 'all' || f.properties[u] == 1))
    });
    map.setFilter('heat', pointFilter());
  };
  $('user').addEventListener('change', updatePoints);
  $('year').addEventListener('input', updatePoints);

  // ---------- popups ----------
  map.on('click', 'hex', (e) => {
    const p = e.features[0].properties;
    const row = HEX.category.find((r) => r[0] === p.category);
    const none = Number(p.ksi) === 0
      ? '<br><span class="pop-muted">No serious crashes in this hexagon itself. It counts as a hotspot because the hexagons around it have many.</span>'
      : '';
    popup(e, `<b>${p.category === 'No pattern' ? 'No trend pattern' : esc(p.category)}</b><br>` +
      (row ? `<span class="pop-muted">${esc(row[2])}</span><br>` : '') +
      `${esc(p.ksi)} serious crashes here, ${years}<br>Hotspot in ${esc(p.years_hot)} of those years` + none);
  });
  map.on('click', 'pts', (e) => {
    const p = e.features[0].properties;
    const where = [p.street1, p.street2].filter(ok).map(esc).join(' &amp; ');
    const involved = involvedText(p);
    const type = crashType(p);
    popup(e, `<b>${where || 'Collision'}</b><br>${esc(p.year)} · ${p.fatal == 1 ? 'Fatal' : 'Serious injury'}<br>` +
      `Involved: ${esc(involved)}<br>` + (type ? `Crash type: ${esc(type)}<br>` : '') + (ok(p.people) ? `People involved: ${esc(p.people)}<br>` : '') + 
       (ok(p.road_class) ? `<span class="pop-muted">${esc(p.road_class)}</span>` : '') +
      streetView(...e.features[0].geometry.coordinates, p.year));
  });
  for (const id of ['hex', 'pts', 'rlc', 'clusters']) {
    map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
  }
});

// ---------- panel UI (works before the map finishes loading) ----------
document.querySelectorAll('.tabs button').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));

$('collapse').addEventListener('click', () => {
  const closed = $('panel').classList.toggle('collapsed');
  $('collapse').textContent = closed ? 'Show' : 'Hide';
  $('collapse').setAttribute('aria-expanded', String(!closed));
});

$('layersBtn').addEventListener('click', () => {
  const closed = $('layers').classList.toggle('closed');
  $('layersBtn').setAttribute('aria-expanded', String(!closed));
});
if (window.matchMedia('(max-width: 640px)').matches) {
  $('layers').classList.add('closed');
  $('layersBtn').setAttribute('aria-expanded', 'false');
}