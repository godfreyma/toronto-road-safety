mapboxgl.accessToken = 'pk.eyJ1IjoiZ29kZnJleW1hIiwiYSI6ImNteGlrcGtkcTAwazAyenB6MXU4bmJ5aDUifQ.Qq7J5fZKPUwmEu89iRCYmQ';

// Your GitHub repo, used to show when the map's code last changed. Leave '' to hide that line.
const REPO = 'godfreyma/toronto-road-safety';

// ---------- colours and legend text ----------
const HEX = {
  category: [
    ['Intensifying', '#ff2d55', 'Hot most years, getting worse'],
    ['Persistent', '#ff5a1f', 'Hot most years, holding steady'],
    ['Consecutive', '#ff9500', 'Hot the last few years running'],
    ['New', '#ffcc00', 'Hot for the first time in {last}'],
    ['Sporadic', '#ffe58f', 'On and off, hot in {last}'],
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
HEX.severity = [
  ['Much more severe', '#ff2d55', 'Crashes here are at least 5 times as likely to be serious'],
  ['More severe', '#ff7a00', 'Crashes here are more likely than usual to be serious'],
  ['Less severe', '#3fa9ff', 'Crashes here are less likely than usual to be serious']
];
const NOTES = {
  category: 'How each area changed',
  hotspot: 'All crashes',
  ped_hotspot: 'Crashes involving pedestrians',
  severity: 'How often a crash here is serious, compared with all of Toronto'
};
const GROUPS = { hex: ['hex', 'hex-line'], heat: ['heat'], pts: ['pts', 'clusters', 'cluster-count'], rlc: ['rlc'], sat: ['satellite'] };

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let mode = 'category';
const hidden = new Set();
let hexData = null;
let years = '';
let lastYear = '';
let cityShare = null;   // share of all reported crashes in Toronto that are serious
// legend text can say {last}, which becomes the newest year in the data
const fill = (s) => String(s).replace('{last}', lastYear || 'the latest year');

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
  const missing = mode === 'severity' && !hexData.features.some((f) => f.properties.severity);
  $('hotNote').textContent = missing
    ? 'This view fills in after the next data refresh.'
    : `${NOTES[mode]}, ${years}`;
  $('legend').innerHTML = HEX[mode].map(([k, col, desc]) =>
    `<button type="button" class="lg${hidden.has(k) ? ' off' : ''}" data-k="${esc(k)}" aria-pressed="${!hidden.has(k)}">` +
    `<i class="hx" style="background:${col}"></i><span><b>${esc(k)}</b><small>${esc(fill(desc))}</small></span>` +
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
  if (!ok(p.impact)) return null;
  // police codes like "SMV Other" mean single motor vehicle
  const t = String(p.impact).replace(/^SMV\s*/i, 'Single vehicle, ').toLowerCase();
  return t.replace(/^\w/, (c) => c.toUpperCase());
}

// percent change from a to b, e.g. "+9%" or "-12%"
function pctChange(a, b) {
  if (!a) return null;
  const v = Math.round((b / a - 1) * 100);
  return `${v > 0 ? '+' : ''}${v}%`;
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

// the GitHub Action runs at 10:00 UTC on the 3rd of each month
function nextRefresh() {
  const now = new Date();
  let d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 3, 10));
  if (now >= d) d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 3, 10));
  return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

async function fillDataTab(meta) {
  $('uRefreshed').textContent = fmtDate(meta.updated);
  $('uNext').textContent = nextRefresh();

  const sources = await fetch('data/sources.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
  $('srcRows').innerHTML = sources && sources.length
    ? sources.map((s) => `<tr><td>${esc(s.name)}</td><td>${fmtDate(s.source_updated)}</td>` +
        `<td>${s.pulled ? fmtDate(s.pulled) : 'By hand'}</td></tr>`).join('')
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
// no-cache: always check for newer data, so a refresh never shows last month's files
const getJson = (url) => fetch(url, { cache: 'no-cache' }).then((r) => {
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
});

map.on('load', async () => {
  let meta, hexes, rlc, ksiPts;
  try {
    [meta, hexes, rlc, ksiPts] = await Promise.all([
      getJson('data/meta.json'),
      getJson('data/hotspots.geojson'),
      getJson('data/vz_sites.geojson').catch(() => null),
      getJson('data/ksi_points.geojson')
    ]);
  } catch (err) {
    console.error(err);
    $('lede').textContent = 'The map data didn\'t load. Try refreshing the page.';
    return;
  }
  hexData = hexes;
  years = `${meta.first_year}–${meta.last_year}`;
  lastYear = String(meta.last_year);
  cityShare = typeof meta.ksi_share_city === 'number' ? meta.ksi_share_city : null;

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
  const clusterClick = (e, f) => {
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
          return `${esc(p.year)}: ${p.fatal == 1 ? 'fatal' : 'serious injury'}, ${esc(involvedText(p)).toLowerCase()}`;
        });
        const first = leaves[0] ? leaves[0].properties : {};
        const where = [first.street1, first.street2].filter(ok).map(esc).join(' &amp; ');
        popup(e, `<b>${leaves.length} crashes at this spot</b>` + (where ? `<br><span class="pop-muted">${where}</span>` : '') +
          `<br>${rows.join('<br>')}` + (leaves.length > 8 ? `<br><span class="pop-muted">and ${leaves.length - 8} more</span>` : '') +
          streetView(...f.geometry.coordinates));
      });
    });
  };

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
      `<b>${better}</b> did better than the rest of Toronto, <b>${rels.length - better}</b> didn't` +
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
  const hexPopup = (e, f) => {
    const p = f.properties;
    const none = Number(p.ksi) === 0
      ? '<br><span class="pop-muted">No serious crashes in this hexagon itself. It counts as a hotspot because the hexagons around it have many.</span>'
      : '';
    let head;
    if (mode === 'severity') {
      const row = HEX.severity.find((r) => r[0] === p.severity);
      const pct = (v) => `${(v * 100).toFixed(1)}%`;
      popup(e, `<b>${esc(p.severity || 'No rating')}</b><br>` +
        (row ? `<span class="pop-muted">${esc(row[2])}</span><br>` : '') +
        `${Number(p.ksi).toLocaleString()} of ${Number(p.all_crashes).toLocaleString()} reported crashes here ` +
        `killed or badly hurt someone (${pct(Number(p.ksi_share))}), ${years}.` +
        (cityShare !== null ? `<br>Across Toronto it's ${pct(cityShare)}.` : ''));
      return;
    }
    if (mode === 'category') {
      const row = HEX.category.find((r) => r[0] === p.category);
      head = `<b>${p.category === 'No pattern' ? 'No trend pattern' : esc(p.category)}</b><br>` +
        (row ? `<span class="pop-muted">${esc(fill(row[2]))}</span><br>` : '');
    } else {
      const row = HEX[mode].find((r) => r[0] === p[mode]);
      head = `<b>${esc(p[mode])}</b>` + (mode === 'ped_hotspot' ? ' <span class="pop-muted">pedestrians</span>' : '') + '<br>' +
        (row ? `<span class="pop-muted">${esc(row[2])}</span><br>` : '');
    }
    popup(e, head + `${esc(p.ksi)} serious crashes here (all types), ${years}<br>` +
      `Hotspot in ${esc(p.years_hot)} of those years` + none);
  };

  const crashPopup = (e, f) => {
    const p = f.properties;
    const where = [p.street1, p.street2].filter(ok).map(esc).join(' &amp; ');
    const type = crashType(p);
    popup(e, `<b>${where || 'Collision'}</b><br>${p.fatal == 1 ? 'Fatal crash' : 'Serious injury crash'} in ${esc(p.year)}<br>` +
      `Involved: ${esc(involvedText(p))}<br>` +
      (type ? `Crash type: ${esc(type)}<br>` : '') +
      (ok(p.people) ? `People involved: ${esc(p.people)}<br>` : '') +
      (ok(p.road_class) ? `<span class="pop-muted">${esc(p.road_class)}</span>` : '') +
      streetView(...f.geometry.coordinates, p.year));
  };

  // crash change in words, e.g. "down 25%"; coloured green for fewer crashes, red for more
  const changeTag = (a, b, colour = true) => {
    if (!a) return '';
    const v = Math.round((b / a - 1) * 100);
    if (v === 0) return '<span class="pop-muted">no change</span>';
    const cls = !colour ? 'pop-muted' : v < 0 ? 'pop-good' : 'pop-bad';
    return `<span class="${cls}">${v < 0 ? 'down' : 'up'} ${Math.abs(v)}%</span>`;
  };

  const cameraPopup = (e, f) => {
    const p = f.properties;
    const before = Number(p.before), after = Number(p.after);
    const cb = Number(p.city_before), ca = Number(p.city_after);
    const hasCity = ok(p.city_before) && ok(p.city_after) && cb > 0;
    const rel = typeof p.relative_effect === 'number' ? p.relative_effect : null;
    const title = ok(p.name) ? esc(p.name) : `Red light camera ${esc(p.site)}`;

    let verdict;
    if (rel === null) {
      verdict = '<b>Not enough crashes here to tell</b>';
    } else {
      const pct = Math.round(Math.abs(1 - rel) * 100);
      verdict = rel < 1
        ? `<span class="pop-good">${pct}% better</span> than the rest of Toronto`
        : rel > 1
          ? `<span class="pop-bad">${pct}% worse</span> than the rest of Toronto`
          : '<b>Same as the rest of Toronto</b>';
      verdict += '<br><span class="pop-muted">Crashes went up and down across the whole city in these years ' +
        '(COVID, for one), so this compares the change here with the change everywhere else.</span>';
    }

    popup(e, `<b>${title}</b><br>` +
      `<span class="pop-muted">Installed ${fmtDate(p.start)}</span>` +
      `<div class="pop-sub">Reported crashes at this intersection</div>` +
      `<div class="pop-grid">` +
        `<span>2 years before the camera</span><b>${before.toLocaleString()}</b><span></span>` +
        `<span>2 years after the camera</span><b>${after.toLocaleString()}</b>${changeTag(before, after)}` +
      `</div>` +
      `<span class="pop-muted">Every crash police recorded within 50 m (about half a block), minor ones included.</span><br>` +
      (hasCity ? `<span class="pop-muted">Rest of Toronto, same years: ${changeTag(cb, ca, false).replace(/<[^>]+>/g, '')}</span>` : '') +
      `<div class="pop-verdict">${verdict}</div>` +
      (before + after < 20
        ? '<span class="pop-muted">Few crashes here, so a handful either way swings this a lot.</span>'
        : '') +
      streetView(...f.geometry.coordinates));
  };

  // one click handler, so a click shows one popup: the top-most thing under the cursor
  map.on('click', (e) => {
    for (const [layer, show] of [['rlc', cameraPopup], ['clusters', clusterClick], ['pts', crashPopup], ['hex', hexPopup]]) {
      if (!map.getLayer(layer)) continue;
      const f = map.queryRenderedFeatures(e.point, { layers: [layer] })[0];
      if (f) { show(e, f); return; }
    }
  });
  for (const id of ['hex', 'pts', 'rlc', 'clusters']) {
    if (!map.getLayer(id)) continue;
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