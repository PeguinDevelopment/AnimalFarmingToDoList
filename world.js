/* Die Tierwiese: breite Landschaft zum Wischen, Gadgets auf festen Plätzen (Boden + Himmel),
   Landschaft zum Freischalten, Tag/Nacht, Jahreszeiten, Fundstücke. */
(function () {
  'use strict';

  const RW = 360, H = 262;               // Breite eines Gebiets, Höhe der Welt
  const OL = 'stroke="rgba(20,35,58,.25)" stroke-width="1.2"';
  const WOOD = '#a0784f', DWOOD = '#7a5236', STONE = '#9aa6b2', DSTONE = '#6f7c8a', WATER = '#4fc3f7', DWATER = '#1ea7e1';
  const COLS = ['#1e88e5', '#00a5a0', '#f2b01e', '#2e9e44', '#e8701a', '#1d3f9e'];

  /* Gebiete. WICHTIG für Erweiterungen:
     - Die id eines Gebiets NIE ändern (gespeicherte Plätze hängen daran).
     - Neue Gebiete einfach hinten anhängen – sie erscheinen dann als nächstes Gebiet zum Freischalten.
     - biome bestimmt das Aussehen (siehe BIOME weiter unten). */
  const REGIONS = [
    ['wald', 'Wald', 'wald'], ['berge', 'Berge', 'berge'], ['gletscher', 'Gletscher', 'gletscher'], ['see', 'See', 'see'],
    ['flusstal', 'Flusstal', 'fluss'], ['blumenwiese', 'Blumenwiese', 'blumen'], ['herbstdorf', 'Herbstdorf', 'dorf'], ['kueste', 'Küste', 'kueste'],
    ['birkenhain', 'Birkenhain', 'birken'], ['alm', 'Alm', 'alm'], ['schlucht', 'Wasserfallschlucht', 'schlucht'], ['fjord', 'Fjord', 'fjord'],
    ['moor', 'Moor', 'moor'], ['polarmeer', 'Polarmeer', 'polar', 8], ['vulkaninsel', 'Vulkaninsel', 'vulkan', 10], ['seenplatte', 'Seenplatte', 'see'],
    ['tannenschnee', 'Tannenschnee', 'schneewald'], ['hochplateau', 'Hochplateau', 'alm'], ['canyon', 'Canyon', 'canyon', 10], ['leuchtturmbucht', 'Leuchtturmbucht', 'kueste'],
    ['kastanienallee', 'Kastanienallee', 'dorf'], ['mondtal', 'Mondtal', 'fluss'], ['sternenberg', 'Sternenberg', 'berge', 12], ['apfelgarten', 'Apfelgarten', 'blumen'],
    ['buecherdorf', 'Bücherdorf', 'dorf'], ['schokoladental', 'Schokoladental', 'fluss', 12], ['wollhuegel', 'Wollhügel', 'alm'], ['otterbach', 'Otterbach', 'fluss'],
    ['kiesbank', 'Kiesbank', 'see'], ['edelweissgipfel', 'Edelweißgipfel', 'gletscher', 15], ['nebelwald', 'Nebelwald', 'moor'], ['inselkette', 'Inselkette', 'insel'],
    ['gezeitenkueste', 'Gezeitenküste', 'kueste'], ['polarlichtebene', 'Polarlichtebene', 'polar', 15], ['tundra', 'Tundra', 'schneewald'], ['wolkenberg', 'Wolkenberg', 'berge', 18],
    ['quelltal', 'Quelltal', 'schlucht'], ['silberfluss', 'Silberfluss', 'fluss'], ['gaemsenpass', 'Gämsenpass', 'gletscher', 20], ['gipfelderwelt', 'Gipfel der Welt', 'gletscher', 25],
  ].map(([id, name, biome, need], i) => ({ id, name, biome, i, need }));
  const regionById = Object.fromEntries(REGIONS.map(r => [r.id, r]));
  const START_REGIONS = REGIONS.slice(0, 4).map(r => r.id);
  const regionPrice = openCount => 10 + Math.max(0, openCount - START_REGIONS.length) * 3;
  /* Gebiete frei auswählen: Jedes Gebiet kann man sich aussuchen. Besondere Gebiete haben einen 4. Wert in der Liste
     (so viele Gebiete müssen schon offen sein) – bis dahin sind sie mit Schloss sichtbar, samt Vorschau.
     Die Karte zeigt Gebiete IMMER in der Reihenfolge dieser Liste – ihre Ränder passen in jeder Kombination aneinander. */
  const knownOpen = unlocked => (unlocked || []).filter(id => regionById[id]);
  const regionNeed = reg => Math.max(START_REGIONS.length, +reg.need || 0);
  const canUnlock = (unlocked, id) => {
    const reg = regionById[id], open = knownOpen(unlocked);
    return !!reg && !open.includes(id) && open.length >= regionNeed(reg);
  };
  // Was die Karte zeigt: offene Gebiete und die gesperrten direkten Nachbarn (dort kann man weiterbauen)
  const shownRegions = unlocked => {
    const open = knownOpen(unlocked).length ? knownOpen(unlocked) : START_REGIONS;
    return REGIONS.filter((r, i) => open.includes(r.id) || [REGIONS[i - 1], REGIONS[i + 1]].some(n => n && open.includes(n.id)));
  };
  const choosableRegions = unlocked => REGIONS.filter(r => canUnlock(unlocked, r.id));
  const lockedRegions = unlocked => REGIONS.filter(r => !knownOpen(unlocked).includes(r.id));
  const nextRegion = unlocked => choosableRegions(unlocked)[0] || null;

  // Plätze: pro Gebiet 4 hinten, 4 vorne, 3 am Himmel. IDs hängen am Gebiet (z. B. "wald:b0") – nie an der Reihenfolge.
  const SLOTS = [], slotById = {};
  function buildSlots() {
    SLOTS.length = 0; Object.keys(slotById).forEach(k => delete slotById[k]);
    REGIONS.forEach(reg => {
      const X = reg.i * RW;
      [45, 135, 225, 315].forEach((dx, i) => SLOTS.push({ id: `${reg.id}:b${i}`, x: X + dx, y: 206, s: .75, region: reg.id, sky: false }));
      [70, 160, 250, 340].forEach((dx, i) => SLOTS.push({ id: `${reg.id}:f${i}`, x: X + dx, y: 250, s: 1, region: reg.id, sky: false }));
      [[60, 36], [180, 70], [300, 44]].forEach(([dx, y], i) => SLOTS.push({ id: `${reg.id}:s${i}`, x: X + dx, y, s: 1, region: reg.id, sky: true }));
    });
    SLOTS.forEach(s => { slotById[s.id] = s; });
  }
  buildSlots();
  // Farben der Landschaft – eine Edition kann sie überschreiben (siehe Ende der Datei)
  const COL = {
    far: '#8fa6c6', farNight: '#3a5078', mount: '#5f7ba3', mountNight: '#2f4366', sun: '#ffd23f', moon: '#f3efd0',
    path: '#c9d3e0', pathWinter: '#dbe6ef', sprinkle: ['#fff', '#f2b01e'], night: '#0b1630', skyPreview: '#0f2350',
    lockFill: '#eef5fb', lockStroke: '#1e88e5', lockText: '#0b6fb8', currency: '🪨', spotIcon: '🐾',
  };
  let EW = null; // Welt-Erweiterung der aktiven Edition (Landschaftstypen mit eigenen Zeichen-Funktionen)

  // ---------- Helfer: Bäume mit Volumen ----------
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => Math.min(255, Math.round(v * f)).toString(16).padStart(2, '0')).join('');
  };
  const prng = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;
  // Krone aus vielen Blättergruppen: dunkle Schattenseite unten rechts, helle Lichtseite oben links
  function canopy(cx, cy, rx, ry, col, seed, n = 9) {
    const r = prng(seed);
    let base = '', hi = '', tex = '';
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = cx + Math.cos(a) * rx * .6 * d, y = cy + Math.sin(a) * ry * .6 * d;
      const rr = Math.min(rx, ry) * (.45 + r() * .25) + Math.abs(rx - ry) * .12;
      base += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(1)}"/>`;
      if (y < cy + ry * .15) hi += `<circle cx="${(x - rr * .2).toFixed(1)}" cy="${(y - rr * .22).toFixed(1)}" r="${(rr * .6).toFixed(1)}"/>`;
      tex += `<circle cx="${(x + rr * .3).toFixed(1)}" cy="${(y - rr * .1).toFixed(1)}" r="${(rr * .14).toFixed(1)}"/>`;
    }
    return `<g fill="${shade(col, .8)}">${base}</g><g fill="${col}">${hi}</g><g fill="${shade(col, 1.18)}" opacity=".7">${tex}</g>`;
  }
  // verjüngter Stamm mit Wurzelansatz
  const trunk = (h, w, col) => `<path d="M${-w * .75} 0 Q${-w * .45} ${-h * .12} ${-w * .4} ${-h * .3} Q${-w * .3} ${-h * .7} ${-w * .2} ${-h} L${w * .2} ${-h} Q${w * .3} ${-h * .7} ${w * .4} ${-h * .3} Q${w * .45} ${-h * .12} ${w * .75} 0 Z" fill="${col}"/>
    <path d="M${w * .1} ${-h * .1} Q${w * .2} ${-h * .5} ${w * .05} ${-h * .9}" stroke="${shade(col, .78)}" stroke-width="1" fill="none"/>`;
  // kahle Winterkrone mit Ästen, Zweigen und Schnee
  function bareCrown(x0, y0, size, col, seed) {
    const r = prng(seed);
    let s = '', snow = '';
    for (let i = 0; i < 6; i++) {
      const a = (-160 + i * 28 + (r() - .5) * 14) * Math.PI / 180, L = size * (.6 + r() * .4);
      const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
      s += `<path d="M${x0} ${y0} Q${((x0 + x1) / 2).toFixed(1)} ${(y0 + (y1 - y0) * .4).toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}" stroke="${col}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
      for (let k = 0; k < 2; k++) {
        const b = a + (k ? .5 : -.5), l = L * .38, xs = x0 + Math.cos(a) * L * (.55 + k * .2), ys = y0 + Math.sin(a) * L * (.55 + k * .2);
        s += `<path d="M${xs.toFixed(1)} ${ys.toFixed(1)} l${(Math.cos(b) * l).toFixed(1)} ${(Math.sin(b) * l).toFixed(1)}" stroke="${col}" stroke-width="1.1" stroke-linecap="round"/>`;
      }
      snow += `<ellipse cx="${x1.toFixed(1)}" cy="${(y1 - 1).toFixed(1)}" rx="2.6" ry="1.4" fill="#fff"/>`;
    }
    return s + snow;
  }
  const dots = (seed, n, col, rad, cx, cy, rx, ry) => {
    const r = prng(seed);
    let s = '';
    for (let i = 0; i < n; i++) s += `<circle cx="${(cx + (r() - .5) * 2 * rx).toFixed(1)}" cy="${(cy + (r() - .5) * 2 * ry).toFixed(1)}" r="${rad}" fill="${col}"/>`;
    return s;
  };
  // Laubbaum: Stamm + (Gabel-)Äste + Krone je Jahreszeit, im Winter kahl
  function decid(c, o) {
    const crownY = -(o.h + o.ry * .75);
    if (c.sea === 'winter') return trunk(o.h + o.ry * .3, o.tw, o.bark) + bareCrown(0, -(o.h + o.ry * .3), Math.max(o.rx, o.ry) * .9, o.bark, o.seed) + (o.extra && o.bark === '#f1f0ec' ? o.extra(c) : '');
    const col = c.sea === 'herbst' ? o.autumn : c.sea === 'fruehling' ? o.spring : o.col;
    let s = trunk(o.h + o.ry * .4, o.tw, o.bark);
    if (o.fork) s += `<path d="M0 ${-o.h} q-6 -8 -${o.rx * .5} -${o.ry * .5} M0 ${-o.h} q6 -8 ${o.rx * .5} -${o.ry * .5}" stroke="${o.bark}" stroke-width="${o.tw * .45}" fill="none" stroke-linecap="round"/>`;
    s += canopy(0, crownY, o.rx, o.ry, col, o.seed, o.n || 9);
    if (c.sea === 'herbst' && o.autumn2) s += dots(o.seed + 5, 8, o.autumn2, 3.2, 0, crownY, o.rx * .7, o.ry * .6);
    if (o.airy) s += dots(o.seed + 7, 6, shade(col, .7), 1.2, 0, crownY + o.ry * .6, o.rx * .8, 3);
    return s + (o.extra ? o.extra(c) : '');
  }
  function shrub(c, o) {
    const stems = [-7, -2, 3, 8].map(x => `<path d="M${x * .6} 0 Q${x} ${-o.h * .4} ${x * 1.4} ${-o.h * .8}" stroke="#6a5444" stroke-width="2" fill="none" stroke-linecap="round"/>`).join('');
    if (c.sea === 'winter') return stems + bareCrown(0, -o.h * .6, o.rx * .9, '#6a5444', o.seed) + (o.extra ? o.extra(c) : '');
    const col = c.sea === 'herbst' ? o.autumn : c.sea === 'fruehling' ? o.spring : o.col;
    return stems + canopy(0, -o.h - o.ry * .3, o.rx, o.ry, col, o.seed, 10) + (o.extra ? o.extra(c) : '');
  }
  // Nadelbaum: Etagen von unten nach oben, Licht von links, Schnee im Winter
  function conifer(c, o) {
    let s = o.noTrunk ? '' : trunk(o.trunkH + 6, 5, '#6a5242');
    const n = o.tiers, span = o.h - o.trunkH, step = span / n;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), y = -o.trunkH - i * step, w = o.w0 * (1 - t * .82) * (o.airy ? .9 : 1);
      const top = y - step * 1.7, drop = o.droop ? 5 : o.flat ? 1 : 3;
      s += `<path d="M${-w} ${y + drop} Q${-w * .45} ${y - 1} 0 ${top} Q${w * .45} ${y - 1} ${w} ${y + drop} Q${w * .3} ${y + 1} 0 ${y + 2.5} Q${-w * .3} ${y + 1} ${-w} ${y + drop} Z" fill="${shade(o.col, .85 + (i % 2) * .08)}"/>`;
      s += `<path d="M${-w * .9} ${y + drop - .5} Q${-w * .4} ${y - 1} 0 ${top + 1} L0 ${y + 1} Z" fill="${shade(o.col, 1.15)}" opacity=".55"/>`;
      if (c.sea === 'winter' && !o.noSnow) s += `<path d="M${-w * .8} ${y - .5} Q${-w * .35} ${y - 3} 0 ${top + 2} Q${w * .35} ${y - 3} ${w * .8} ${y - .5}" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    }
    if (o.cones) s += `<rect x="-5" y="${-o.h + 8}" width="2.4" height="5" rx="1.2" fill="#7a5236"/><rect x="2.6" y="${-o.h + 10}" width="2.4" height="5" rx="1.2" fill="#7a5236"/>`;
    return s;
  }

  // ---------- Helfer ----------
  const flower = (x, y, c, r = 2.2) => {
    let p = '';
    for (let i = 0; i < 6; i++) p += `<ellipse cx="${x}" cy="${y - r}" rx="${r * .55}" ry="${r}" fill="${c}" transform="rotate(${i * 60} ${x} ${y})"/>`;
    return p + `<circle cx="${x}" cy="${y}" r="${r * .6}" fill="#f2b01e"/>`;
  };
  const fir = (x, y, s = 1, snow = false) =>
    `<rect x="${x - 2.5 * s}" y="${y - 8 * s}" width="${5 * s}" height="${8 * s}" fill="${DWOOD}"/>` +
    `<path d="M${x} ${y - 50 * s} L${x - 12 * s} ${y - 30 * s} H${x + 12 * s} Z M${x} ${y - 38 * s} L${x - 16 * s} ${y - 8 * s} H${x + 16 * s} Z" fill="#1d6b35"/>` +
    (snow ? `<path d="M${x} ${y - 50 * s} L${x - 5 * s} ${y - 42 * s} H${x + 5 * s} Z M${x} ${y - 38 * s} L${x - 6 * s} ${y - 27 * s} H${x + 6 * s} Z" fill="#fff"/>` : '');
  const books = (x, y, n = 4) => {
    let p = '';
    for (let i = 0; i < n; i++) p += `<rect x="${x - 7 + (i % 2) * 1.5}" y="${y - 4 * (i + 1)}" width="${14 - (i % 2) * 2}" height="3.6" rx=".8" fill="${COLS[i % COLS.length]}"/>`;
    return p;
  };
  const shelfBooks = (x0, y0, w, h) => {
    let p = '', x = x0 + 1, i = 0;
    while (x < x0 + w - 3) {
      const bw = 2.6 + (i % 3) * .6, bh = h - 2 - (i % 2) * 2;
      p += `<rect x="${x}" y="${y0 + h - bh}" width="${bw}" height="${bh}" fill="${COLS[i % COLS.length]}"/>`;
      x += bw + .6; i++;
    }
    return p;
  };
  // Laubfarbe je Jahreszeit (Herbstfarbe pro Baumart)
  const leaf = (c, autumn) => c.sea === 'herbst' ? autumn : c.sea === 'fruehling' ? '#7ccf5a' : '#2e9e44';
  const bare = (h = 40) => `<rect x="-3" y="${-h}" width="6" height="${h}" fill="${DWOOD}"/>
    <path d="M0 ${-h * .6} l-12 -14 M0 ${-h * .75} l11 -15 M0 ${-h} l-3 -10 M-8 ${-h * .6 - 9} l-4 -3" stroke="${DWOOD}" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="-12" cy="${-h * .6 - 14}" r="2" fill="#fff"/><circle cx="11" cy="${-h * .75 - 15}" r="2" fill="#fff"/>`;
  const crown = (cx, cy, r, c) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${c}"/><circle cx="${cx - r * .7}" cy="${cy + r * .45}" r="${r * .62}" fill="${c}"/><circle cx="${cx + r * .7}" cy="${cy + r * .4}" r="${r * .62}" fill="${c}"/>`;

  // ---------- Sternbilder (Koordinaten um den Platz zentriert) ----------
  const CONST = {
    grosserwagen: { n: 'Großer Wagen', s: [[-30, -5], [-15, -8], [-3, -4], [8, 0], [10, 14], [28, 16], [30, 2]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]] },
    kleinerwagen: { n: 'Kleiner Wagen', s: [[-28, -14], [-16, -8], [-6, -6], [4, -2], [6, 8], [20, 10], [20, 0]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]], big: [0] },
    kassiopeia: { n: 'Kassiopeia', s: [[-28, -6], [-14, 8], [0, -2], [14, 10], [28, -8]], l: [[0, 1], [1, 2], [2, 3], [3, 4]] },
    orion: { n: 'Orion', s: [[-14, -20], [14, -18], [-5, 0], [0, -1], [5, -2], [-12, 20], [13, 22], [0, -28]], l: [[7, 0], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]], big: [0, 6] },
    schwan: { n: 'Schwan', s: [[0, -26], [0, -8], [0, 8], [0, 22], [-20, -4], [20, -12]], l: [[0, 1], [1, 2], [2, 3], [4, 1], [1, 5]], big: [0] },
    leier: { n: 'Leier', s: [[-6, -24], [0, -10], [9, -8], [11, 7], [2, 5]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]], big: [0] },
    loewe: { n: 'Löwe', s: [[-26, 12], [-22, -2], [-14, -14], [-4, -16], [-2, -4], [-10, 6], [18, -2], [28, 10]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [4, 6], [6, 7], [7, 0]], big: [0] },
    skorpion: { n: 'Skorpion', s: [[-28, -18], [-22, -12], [-18, -4], [-14, 4], [-6, 10], [4, 12], [14, 10], [22, 4], [24, -4], [19, -9]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]], big: [2] },
    zwillinge: { n: 'Zwillinge', s: [[-10, -24], [10, -22], [-12, 0], [8, 2], [-14, 20], [6, 22]], l: [[0, 2], [2, 4], [1, 3], [3, 5], [0, 1]], big: [0, 1] },
    pegasus: { n: 'Pegasus', s: [[-18, -12], [16, -14], [18, 14], [-16, 12], [-30, -22], [30, -24]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 5]] },
    drache: { n: 'Drache', s: [[-30, 10], [-20, 2], [-8, 6], [2, -4], [10, -14], [20, -10], [26, -18], [30, -10]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 5]] },
    kreuz: { n: 'Kreuz des Südens', s: [[0, -22], [0, 20], [-14, 0], [13, -3], [5, 8]], l: [[0, 1], [2, 3]], big: [1] },
  };
  const constellation = (k, night) => {
    const c = CONST[k];
    let s = c.l.map(([a, b]) => `<line x1="${c.s[a][0]}" y1="${c.s[a][1]}" x2="${c.s[b][0]}" y2="${c.s[b][1]}"/>`).join('');
    s = `<g stroke="#cfe3ff" stroke-width=".9" opacity="${night ? .55 : .7}">${s}</g>`;
    c.s.forEach(([x, y], i) => {
      const r = (c.big || []).includes(i) ? 2.7 : 1.9;
      if (night) s += `<circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="#fff" opacity=".18"/>`;
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${night ? '#fff' : '#eaf4ff'}"/>`;
    });
    if (night) s += `<text x="0" y="34" font-size="6.5" font-family="sans-serif" text-anchor="middle" fill="#cfe3ff" opacity=".75">${c.n}</text>`;
    return s;
  };

  // ---------- Premium-Sternbilder (nur aus der Schatztruhe; goldene Sterne) ----------
  const PREMIUM = {
    p_otter: { n: 'Otter', s: [[-30, -2], [-20, 4], [-8, 6], [6, 4], [18, 0], [28, -6], [-6, -8], [4, -8], [-1, -16]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [3, 7], [6, 8], [7, 8]], big: [8] },
    p_pinguin: { n: 'Pinguin', s: [[0, -26], [-9, -14], [9, -14], [-12, 4], [12, 4], [-7, 20], [7, 20], [4, -22]], l: [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [0, 7]], big: [0] },
    p_haekeln: { n: 'Häkelnadel & Knäuel', s: [[-14, 2], [-6, -8], [4, -4], [6, 8], [-4, 14], [-14, 10], [12, -14], [24, -26], [27, -23]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [2, 6], [6, 7], [7, 8]], big: [8] },
    p_edelweiss: { n: 'Edelweiß', s: [[0, 0], [0, -20], [17, -10], [17, 10], [0, 20], [-17, 10], [-17, -10]], l: [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]], big: [0] },
    p_kompass: { n: 'Kompass', s: [[0, -26], [24, 0], [0, 26], [-24, 0], [0, 0], [6, -6], [-6, 6]], l: [[0, 5], [5, 1], [1, 4], [4, 3], [3, 6], [6, 2], [0, 4], [4, 2]], big: [0, 4] },
    p_buch: { n: 'Offenes Buch', s: [[-26, -8], [0, -2], [26, -8], [26, 14], [0, 20], [-26, 14]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [1, 4]], big: [1] },
    p_gipfel: { n: 'Gipfelstern', s: [[-28, 18], [-14, -4], [-4, 8], [8, -18], [28, 18], [8, -30]], l: [[0, 1], [1, 2], [2, 3], [3, 4]], big: [5] },
    p_kakao: { n: 'Kakaotasse', s: [[-14, -6], [12, -6], [10, 16], [-12, 16], [12, 0], [20, 4], [12, 10], [-4, -16], [2, -22]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [7, 8]] },
  };
  const premiumConst = (k, night) => {
    const c = PREMIUM[k];
    let s = `<g stroke="#ffe9a8" stroke-width="1.1" opacity="${night ? .75 : .85}">${c.l.map(([a, b]) => `<line x1="${c.s[a][0]}" y1="${c.s[a][1]}" x2="${c.s[b][0]}" y2="${c.s[b][1]}"/>`).join('')}</g>`;
    c.s.forEach(([x, y], i) => {
      const r = (c.big || []).includes(i) ? 3 : 2.1;
      s += `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="#ffd86b" opacity="${night ? .28 : .18}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd86b"/>`;
    });
    if (night) s += `<text x="0" y="36" font-size="6.5" font-family="sans-serif" text-anchor="middle" fill="#ffe9a8" opacity=".85">✦ ${c.n}</text>`;
    return s;
  };

  // Schatztruhe (geschlossen / offen mit Leuchten)
  function chest(open) {
    return `<svg viewBox="-60 -70 120 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      ${open ? `<g class="chest-rays" opacity=".9">${[...Array(10)].map((_, i) => `<path d="M0 -12 L${(Math.cos(i * .63 - 1.57) * 60).toFixed(1)} ${(Math.sin(i * .63 - 1.57) * 60 - 12).toFixed(1)}" stroke="#ffd86b" stroke-width="4" stroke-linecap="round" opacity=".5"/>`).join('')}</g>
        <ellipse cx="0" cy="-14" rx="26" ry="10" fill="#fff3c4"/>` : ''}
      <ellipse cx="0" cy="26" rx="44" ry="5" fill="#14233a" opacity=".12"/>
      <rect x="-40" y="-12" width="80" height="36" rx="5" fill="#a0694a"/>
      <path d="M-40 -2 h80 M-40 10 h80" stroke="#7b4a32" stroke-width="1.4"/>
      <rect x="-40" y="-12" width="8" height="36" fill="#f2b01e"/><rect x="32" y="-12" width="8" height="36" fill="#f2b01e"/>
      ${open
        ? `<path d="M-40 -14 L-36 -46 Q0 -60 36 -46 L40 -14 Z" fill="#8a5236" transform="rotate(-8 -40 -14)"/>
           <path d="M-40 -14 L-36 -46 Q0 -60 36 -46 L40 -14" stroke="#f2b01e" stroke-width="5" fill="none" transform="rotate(-8 -40 -14)"/>
           <text x="0" y="-6" font-size="20" text-anchor="middle">✨</text>`
        : `<path d="M-42 -12 Q0 -44 42 -12 Z" fill="#8a5236"/><path d="M-42 -12 Q0 -44 42 -12" stroke="#f2b01e" stroke-width="5" fill="none"/>
           <rect x="-7" y="-18" width="14" height="16" rx="3" fill="#f2b01e"/><circle cx="0" cy="-11" r="2.6" fill="#7b4a32"/>`}
    </svg>`;
  }

  // ---------- Schweizer Hütten ----------
  // Fensterladen rot-weiß, Blumenkasten mit Geranien (im Winter ohne Blüten)
  const swissWin = (x, y, w, c) => `<rect x="${x - w / 2}" y="${y - w * .6}" width="${w}" height="${w * 1.1}" fill="#4a3a30"/>
    <rect x="${x - w / 2 - w * .45}" y="${y - w * .6}" width="${w * .42}" height="${w * 1.1}" fill="#c62828"/><path d="M${x - w / 2 - w * .45} ${y - w * .6} l${w * .42} ${w * 1.1} M${x - w / 2 - w * .03} ${y - w * .6} l${-w * .42} ${w * 1.1}" stroke="#fff" stroke-width="${w * .1}"/>
    <rect x="${x + w / 2 + w * .03}" y="${y - w * .6}" width="${w * .42}" height="${w * 1.1}" fill="#c62828"/><path d="M${x + w / 2 + w * .03} ${y - w * .6} l${w * .42} ${w * 1.1} M${x + w / 2 + w * .45} ${y - w * .6} l${-w * .42} ${w * 1.1}" stroke="#fff" stroke-width="${w * .1}"/>
    <rect x="${x - w * .75}" y="${y + w * .5}" width="${w * 1.5}" height="${w * .38}" rx="1" fill="#8a5a34"/>
    ${c.sea === 'winter' ? `<rect x="${x - w * .75}" y="${y + w * .42}" width="${w * 1.5}" height="${w * .16}" rx="1" fill="#fff"/>` : [-.5, -.17, .17, .5].map((k, i) => `<circle cx="${(x + k * w).toFixed(1)}" cy="${(y + w * .46).toFixed(1)}" r="${(w * .16).toFixed(1)}" fill="${i % 2 ? '#e53935' : '#ff6f61'}"/>`).join('') + `<path d="M${x - w * .7} ${y + w * .56} q${w * .2} ${-w * .12} ${w * .35} 0 M${x + w * .1} ${y + w * .56} q${w * .2} ${-w * .12} ${w * .35} 0" stroke="#2e9e44" stroke-width="${w * .1}" fill="none"/>`}`;
  function swissChalet(c) {
    const snow = c.sea === 'winter';
    let st = '';
    for (let i = 0; i < 6; i++) st += `<ellipse cx="${-22 + i * 9 + (i % 2) * 2}" cy="${-5 - (i % 2) * 3}" rx="3.4" ry="2.2" fill="#9aa3ad"/>`;
    return `<ellipse cx="0" cy="1" rx="36" ry="3" fill="#14233a" opacity=".1"/>
      <rect x="-28" y="-13" width="56" height="13" fill="#c3c9cf"/>${st}
      <rect x="-26" y="-40" width="52" height="28" fill="#b9773f"/><path d="M-26 -33 h52 M-26 -26 h52 M-26 -19 h52" stroke="#9a5f30" stroke-width=".8"/>
      <path d="M-26 -40 L0 -56 L26 -40 Z" fill="#c98a4f"/><path d="M-20 -41 L0 -53 L20 -41" stroke="#9a5f30" stroke-width=".8" fill="none"/>
      <path d="M-38 -37 L0 -62 L38 -37 L34 -35 L0 -57.5 L-34 -35 Z" fill="${snow ? '#f4f8fb' : '#5a3524'}"/><path d="M-38 -37 L0 -62 L38 -37" stroke="#3e2418" stroke-width="1.2" fill="none"/>
      ${[-24, -16, -8, 0, 8, 16, 24].map(x => `<path d="M${x - 3} -12.5 l3 3 l3 -3" stroke="#fff4dc" stroke-width=".9" fill="none"/>`).join('')}
      <rect x="-27" y="-25" width="54" height="2.2" fill="#7a4a28"/>${[-24, -18, -12, -6, 0, 6, 12, 18, 24].map(x => `<path d="M${x} -22.8 v-6.4" stroke="#7a4a28" stroke-width="1.6"/><circle cx="${x}" cy="-26" r=".9" fill="#b9773f"/>`).join('')}
      <rect x="-27" y="-30" width="54" height="1.6" fill="#7a4a28"/>
      ${swissWin(-14, -34, 8, c)}${swissWin(14, -34, 8, c)}
      <circle cx="0" cy="-46" r="4.2" fill="#4a3a30" stroke="#fff4dc" stroke-width="1"/>
      <path d="M-5 0 v-8 a5 5 0 0 1 10 0 v8 Z" fill="#6e3f22"/><circle cx="2.6" cy="-4" r=".8" fill="#f2b01e"/>
      <g transform="translate(-30 -4)"><rect x="-1.4" y="-26" width="1.2" height="26" fill="#8a8f96"/><rect x="-.2" y="-26" width="9" height="9" fill="#e53935"/><path d="M4.3 -24 v5 M1.8 -21.5 h5" stroke="#fff" stroke-width="1.6"/></g>`;
  }
  function alpHut(c) {
    const snow = c.sea === 'winter';
    let st = '';
    for (let i = 0; i < 10; i++) st += `<ellipse cx="${-24 + (i % 5) * 12 + (i > 4 ? 6 : 0)}" cy="${i > 4 ? -10 : -4}" rx="4.6" ry="2.8" fill="${i % 3 ? '#a3a9b0' : '#8e959d'}"/>`;
    return `<ellipse cx="0" cy="1" rx="34" ry="3" fill="#14233a" opacity=".1"/>
      <rect x="20" y="-46" width="7" height="16" fill="#8e959d"/><rect x="19" y="-48" width="9" height="3" fill="#6f757c"/>
      <rect x="-28" y="-26" width="56" height="26" fill="#b3b9bf"/>${st}
      <rect x="-28" y="-26" width="56" height="10" fill="#8a5a34"/><path d="M-28 -21 h56" stroke="#6e4426" stroke-width=".8"/>
      <path d="M-34 -24 L0 -42 L34 -24 Z" fill="${snow ? '#f4f8fb' : '#6f757c'}"/>${snow ? '' : [-20, -10, 0, 10, 20].map((x, i) => `<path d="M${x - 5} ${-26 - (14 - Math.abs(x) * .55)} h10" stroke="#5a6067" stroke-width="1.4"/>`).join('')}
      ${snow ? '' : [[-14, -31], [8, -34], [20, -28]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.8" fill="#9aa1a8"/>`).join('')}
      ${swissWin(-13, -18, 8, c)}${swissWin(13, -18, 8, c)}
      <path d="M-4 0 v-11 h8 v11 Z" fill="#6e3f22"/><path d="M-4 -8 h8 M-4 -4 h8" stroke="#5a3218" stroke-width=".6"/>
      <path d="M-6 -12 v4" stroke="#6f5a48" stroke-width=".8"/><path d="M-8 -8 h4 l-.6 3 h-2.8 Z" fill="#d4a017"/>
      <g transform="translate(30 0)"><rect x="-4" y="-7" width="8" height="7" fill="#a0784f"/>${[-2.4, 0, 2.4].map(x => `<circle cx="${x}" cy="-1.5" r="1.1" fill="#7a5236"/><circle cx="${x}" cy="-4.5" r="1.1" fill="#7a5236"/>`).join('')}</g>
      <rect x="-30" y="-4" width="12" height="1.6" fill="#8a5a34"/><path d="M-29 -2.4 v2.4 M-19 -2.4 v2.4" stroke="#6e4426" stroke-width="1"/>`;
  }

  // ---------- Gadgets ----------
  // group 'land' = Landschaft (erscheint automatisch), 'himmel' = Himmelsplätze, sonst Bodenplätze
  const G = [
    // --- Landschaft ---
    { id: 'waldbach', name: 'Waldbach', group: 'land', price: 12, info: 'Bäche in allen Waldgebieten' },
    { id: 'bergbach', name: 'Bergbach', group: 'land', price: 12, info: 'Bergbäche in Bergen, Almen & Gletschern' },
    { id: 'gletschersee', name: 'Gletschersee', group: 'land', price: 16, info: 'türkise Seen in allen Gletschergebieten' },
    { id: 'fluss', name: 'Großer Fluss', group: 'land', price: 20, info: 'breite Flüsse in allen Flusstälern' },
    { id: 'blumenmeer', name: 'Blumenmeer', group: 'land', price: 10, info: 'lässt alle Blumenwiesen blühen' },
    { id: 'nordlicht', name: 'Nordlicht', group: 'land', price: 25, info: 'tanzt nachts über den Himmel' },
    { id: 'milchstrasse', name: 'Milchstraße', group: 'land', price: 18, info: 'leuchtet nachts quer über die Karte' },
    // --- Himmel ---
    ...Object.keys(CONST).map((k, i) => ({ id: 'stern_' + k, name: 'Sternbild ' + CONST[k].n, group: 'himmel', price: 6 + (i % 4) * 2, sky: true, d: c => constellation(k, c.tod === 'nacht') })),
    // Premium: nicht käuflich, nur aus der Schatztruhe (price: null)
    ...Object.keys(PREMIUM).map(k => ({ id: k, name: 'Premium-Sternbild ' + PREMIUM[k].n, group: 'premium', price: null, premium: true, sky: true, d: c => premiumConst(k, c.tod === 'nacht') })),
    { id: 'sternschnuppe', name: 'Sternschnuppe', group: 'himmel', price: 5, sky: true, d: () => `
      <path d="M-28 -12 L10 6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".5"/><path d="M-14 -5 L10 6" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
      <path d="M12 0 L14 5 L19 6 L15 9 L16 14 L12 11 L8 14 L9 9 L5 6 L10 5 Z" fill="#ffe08a"/>` },
    { id: 'wolke', name: 'Schäfchenwolke', group: 'himmel', price: 3, sky: true, d: () => `
      <ellipse cx="0" cy="4" rx="24" ry="8" fill="#fff" opacity=".95"/><circle cx="-9" cy="-1" r="9" fill="#fff"/><circle cx="6" cy="-4" r="11" fill="#fff"/><circle cx="17" cy="2" r="7" fill="#fff"/>` },
    { id: 'ballon', name: 'Heißluftballon', group: 'himmel', price: 12, sky: true, d: () => `
      <path d="M-16 -8 C-16 -32 16 -32 16 -8 C16 4 6 10 4 14 H-4 C-6 10 -16 4 -16 -8 Z" fill="#1e88e5"/>
      <path d="M-6 -27 C-9 -14 -7 2 -3 14 H3 C7 2 9 -14 6 -27 C2 -29 -2 -29 -6 -27 Z" fill="#f2b01e"/>
      <path d="M-15 -14 C-8 -10 8 -10 15 -14" stroke="#00a5a0" stroke-width="3" fill="none"/>
      <path d="M-4 14 L-4 19 M4 14 L4 19" stroke="${DWOOD}"/><rect x="-5" y="19" width="10" height="7" rx="1" fill="${WOOD}"/>` },
    { id: 'drachen', name: 'Flugdrachen', group: 'himmel', price: 6, sky: true, d: () => `
      <path d="M0 -20 L12 -4 L0 14 L-12 -4 Z" fill="#00a5a0"/><path d="M0 -20 L0 14 M-12 -4 H12" stroke="#fff" stroke-width="1"/>
      <path d="M0 -20 L12 -4 L0 -4 Z" fill="#f2b01e"/>
      <path d="M0 14 q-6 8 0 14 q6 6 0 14" stroke="#14233a" stroke-width=".8" fill="none"/>
      <path d="M-3 22 l3 2 l3 -2 M-3 32 l3 2 l3 -2" stroke="#e8701a" stroke-width="2"/>` },
    { id: 'voegel', name: 'Vogelschwarm', group: 'himmel', price: 4, sky: true, d: () =>
      [[-18, -4], [-6, -10], [6, -2], [16, -12], [0, 8]].map(([x, y]) => `<path d="M${x - 5} ${y} q2.5 -3 5 0 q2.5 -3 5 0" stroke="#14233a" stroke-width="1.6" fill="none" stroke-linecap="round"/>`).join('') },
    { id: 'komet', name: 'Komet', group: 'himmel', price: 10, sky: true, d: () => `
      <path d="M-30 -14 Q-6 -4 6 2" stroke="#9fd6f7" stroke-width="7" stroke-linecap="round" opacity=".35"/>
      <path d="M-22 -10 Q-4 -2 6 2" stroke="#e3f2ff" stroke-width="3" stroke-linecap="round" opacity=".7"/><circle cx="7" cy="2.5" r="4" fill="#fff"/>` },
    // --- Bäume (botanisch erkennbare Wuchsformen; IDs der ersten 9 nie ändern) ---
    { id: 'tanne', name: 'Weißtanne', group: 'baeume', price: 4, d: c => conifer(c, { h: 78, w0: 22, col: '#2a6b45', trunkH: 10, tiers: 8, flat: true, cones: true, seed: 3 }) },
    { id: 'birke', name: 'Hängebirke', group: 'baeume', price: 5, d: c => decid(c, {
      h: 34, tw: 5, bark: '#f1f0ec', rx: 15, ry: 24, col: '#6fae45', autumn: '#e8c02a', spring: '#a5d86a', seed: 11, n: 7, airy: true,
      extra: () => `<path d="M-1.6 -6 h3 M0.5 -14 h2.2 M-2 -22 h2.6 M0 -30 h2" stroke="#2f3338" stroke-width="1.5"/>` }) },
    { id: 'eiche', name: 'Stieleiche', group: 'baeume', price: 7, d: c => decid(c, {
      h: 28, tw: 10, bark: '#5f4630', rx: 30, ry: 20, col: '#3d7a2e', autumn: '#a8742e', spring: '#86c24e', seed: 21, n: 12, fork: true }) },
    { id: 'ahorn', name: 'Bergahorn', group: 'baeume', price: 6, d: c => decid(c, {
      h: 30, tw: 8, bark: '#7d6a5a', rx: 24, ry: 22, col: '#3f8a35', autumn: '#e8901a', autumn2: '#d35400', spring: '#8fd05a', seed: 31, n: 10 }) },
    { id: 'apfelbaum', name: 'Apfelbaum', group: 'baeume', price: 7, d: c => decid(c, {
      h: 20, tw: 7, bark: '#6e5440', rx: 24, ry: 16, col: '#4c8f37', autumn: '#c9a03a', spring: '#8ccf5c', seed: 41, n: 9, fork: true,
      extra: c => c.sea === 'fruehling' ? dots(41, 9, '#fff', 2.2, 0, -36, 20, 12) : dots(42, 7, '#d9381e', 2.6, 0, -34, 18, 11) }) },
    { id: 'weide', name: 'Trauerweide', group: 'baeume', price: 8, d: c => {
      if (c.sea === 'winter') return trunk(34, 9, '#6e5a44') + bareCrown(0, -34, 26, '#6e5a44', 51);
      const col = c.sea === 'herbst' ? '#d9b43a' : c.sea === 'fruehling' ? '#a8d86a' : '#7fb24a';
      let d = trunk(36, 9, '#6e5a44') + canopy(0, -46, 22, 10, col, 51, 7);
      for (let i = -22; i <= 22; i += 3.2) d += `<path d="M${i.toFixed(1)} -44 q${(i / 6).toFixed(1)} 14 ${(i / 5).toFixed(1)} ${32 - Math.abs(i) * .35}" stroke="${shade(col, i % 2 ? .82 : 1)}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
      return d;
    } },
    { id: 'kiefer', name: 'Waldkiefer', group: 'baeume', price: 5, d: c => `
      <path d="M-3 0 Q-4 -30 -1 -58 L2 -58 Q1 -30 3 0 Z" fill="#6e5440"/><path d="M-1.6 -32 Q-1.2 -46 -1 -58 L2 -58 Q1.4 -46 1.6 -32 Z" fill="#c8693a"/>
      <path d="M0 -50 l-10 -6 M1 -56 l9 -5" stroke="#c8693a" stroke-width="1.8"/>
      ${canopy(-9, -60, 12, 6, '#3f6e3a', 61, 5)}${canopy(8, -64, 12, 6, '#3f6e3a', 62, 5)}${canopy(0, -70, 10, 5, '#3f6e3a', 63, 4)}
      ${c.sea === 'winter' ? '<path d="M-18 -63 h14 M-1 -67 h14 M-6 -74 h10" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' : ''}` },
    { id: 'laerche', name: 'Europäische Lärche', group: 'baeume', price: 5, d: c => c.sea === 'winter'
      ? trunk(70, 5, '#7a5a40') + [...Array(7)].map((_, i) => { const y = -14 - i * 8, w = 18 - i * 2.2; return `<path d="M0 ${y} l${-w} 6 M0 ${y} l${w} 6" stroke="#7a5a40" stroke-width="1.3"/>`; }).join('')
      : conifer(c, { h: 74, w0: 18, col: c.sea === 'herbst' ? '#e0a21b' : c.sea === 'fruehling' ? '#9ad45e' : '#6fae45', trunkH: 10, tiers: 7, airy: true, seed: 71, noSnow: true }) },
    { id: 'kastanienbaum', name: 'Rosskastanie', group: 'baeume', price: 7, d: c => decid(c, {
      h: 26, tw: 9, bark: '#5a4636', rx: 26, ry: 24, col: '#3a7a30', autumn: '#c8742e', autumn2: '#e0a040', spring: '#7cc24a', seed: 81, n: 11,
      extra: c => c.sea === 'fruehling' ? [...Array(7)].map((_, i) => { const r = prng(83 + i); const x = (r() - .5) * 36, y = -38 - r() * 30; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} l-2 4 h4 Z" fill="#fff"/>`; }).join('')
        : c.sea === 'herbst' ? dots(84, 5, '#7a3f1e', 2.4, 0, -6, 22, 3) : '' }) },
    // neue Arten
    { id: 'fichte', name: 'Fichte', group: 'baeume', price: 4, d: c => conifer(c, { h: 84, w0: 20, col: '#1f5e36', trunkH: 8, tiers: 9, droop: true, seed: 91 }) },
    { id: 'zirbe', name: 'Zirbelkiefer', group: 'baeume', price: 6, d: c => trunk(16, 6, '#6a5242') + canopy(0, -46, 15, 30, '#2f5d47', 101, 11) +
      (c.sea === 'winter' ? '<path d="M-12 -62 h9 M2 -70 h9 M-6 -52 h12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' : '') },
    { id: 'mammutbaum', name: 'Mammutbaum', group: 'weltbaeume', price: 12, d: c => trunk(46, 14, '#9b4a2c') +
      `<path d="M-4 -6 v-34 M2 -10 v-30" stroke="#7a3820" stroke-width="1.2"/>` + conifer(c, { h: 88, w0: 16, col: '#2f5d3a', trunkH: 38, tiers: 7, seed: 111, noTrunk: true }) },
    { id: 'zeder', name: 'Libanon-Zeder', group: 'weltbaeume', price: 9, d: c => trunk(50, 7, '#6a5242') +
      [[-22, 32, 5], [-36, 27, 5], [-50, 20, 4.5], [-62, 12, 4]].map(([y, w, hh], i) => canopy(i % 2 ? 4 : -4, y, w, hh, '#3d6b4f', 121 + i, 12)).join('') +
      (c.sea === 'winter' ? '<path d="M-20 -27 h18 M-12 -40 h22 M-10 -52 h16" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' : '') },
    { id: 'rotbuche', name: 'Rotbuche', group: 'baeume', price: 7, d: c => decid(c, {
      h: 30, tw: 8, bark: '#8a8f96', rx: 26, ry: 24, col: '#3f8a35', autumn: '#b5652a', autumn2: '#d08a3a', spring: '#9bd46a', seed: 131, n: 11 }) },
    { id: 'linde', name: 'Winterlinde', group: 'baeume', price: 6, d: c => decid(c, {
      h: 22, tw: 8, bark: '#6a5a4a', rx: 20, ry: 30, col: '#4a8f35', autumn: '#e6c229', spring: '#93d062', seed: 141, n: 11 }) },
    { id: 'pappel', name: 'Pyramidenpappel', group: 'baeume', price: 5, d: c => decid(c, {
      h: 10, tw: 5, bark: '#7a7468', rx: 8, ry: 38, col: '#3f8a35', autumn: '#e8c02a', spring: '#8fd05a', seed: 151, n: 8, narrow: true }) },
    { id: 'vogelbeere', name: 'Vogelbeere', group: 'baeume', price: 5, d: c => decid(c, {
      h: 26, tw: 5, bark: '#6a5a4a', rx: 16, ry: 15, col: '#4f9a3a', autumn: '#d9a03a', spring: '#93d062', seed: 161, n: 8, airy: true,
      extra: c => c.sea === 'sommer' || c.sea === 'herbst' ? dots(162, 6, '#e8501a', 3, 0, -42, 12, 8) + dots(163, 6, '#d9381e', 2.2, 2, -40, 12, 8) : '' }) },
    { id: 'ginkgo', name: 'Ginkgo', group: 'weltbaeume', price: 8, d: c => decid(c, {
      h: 26, tw: 6, bark: '#6e6458', rx: 14, ry: 26, col: '#5aa040', autumn: '#f5c518', spring: '#a8dc6a', seed: 171, n: 9, airy: true }) },
    { id: 'olivenbaum', name: 'Olivenbaum', group: 'weltbaeume', price: 8, d: c => `
      <path d="M-7 0 Q-2 -8 -6 -14 Q-9 -20 -2 -26 L3 -26 Q8 -18 4 -12 Q2 -6 7 0 Z" fill="#7d776c"/>
      <path d="M-3 -18 q-2 -4 1 -8 M3 -10 q3 -4 0 -8" stroke="#5f5a50" stroke-width="1.2" fill="none"/>
      ${canopy(-8, -34, 15, 10, '#8fa67a', 181, 7)}${canopy(9, -36, 13, 9, '#7d9668', 182, 6)}
      ${c.sea !== 'winter' ? dots(183, 6, '#3d3f2e', 1.6, 0, -34, 18, 8) : ''}` },
    { id: 'affenbrotbaum', name: 'Affenbrotbaum', group: 'weltbaeume', price: 12, d: c => `
      <path d="M-14 0 Q-17 -24 -8 -40 L8 -40 Q17 -24 14 0 Z" fill="#a08870"/><path d="M-6 -4 Q-8 -22 -4 -36 M5 -6 Q7 -22 3 -36" stroke="#8a7460" stroke-width="1.4" fill="none"/>
      <path d="M-6 -40 l-10 -10 l-5 2 M0 -40 v-12 M6 -40 l10 -9 l5 1 M-12 -48 l-4 -6 M12 -47 l3 -6" stroke="#8a7460" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${c.sea === 'sommer' || c.sea === 'fruehling' ? canopy(-16, -52, 7, 4, '#6b8f3a', 191, 3) + canopy(0, -56, 7, 4, '#6b8f3a', 192, 3) + canopy(17, -51, 7, 4, '#6b8f3a', 193, 3) : ''}` },
    { id: 'schirmakazie', name: 'Schirmakazie', group: 'weltbaeume', price: 10, d: c => `
      <path d="M-2 0 L-1 -28 L-14 -46 M0 -28 L12 -46 M-1 -34 L0 -48" stroke="#5f4630" stroke-width="3.4" fill="none" stroke-linecap="round"/>
      ${canopy(0, -52, 34, 6, '#6b8f3a', 201, 9)}` },
    { id: 'saguaro', name: 'Saguaro-Kaktus', group: 'weltbaeume', price: 8, d: () => `
      <path d="M-5 0 V-62 a5 5 0 0 1 10 0 V0 Z" fill="#4f8a4a"/>
      <path d="M-5 -26 h-8 a4 4 0 0 1 -4 -4 V-46 a4 4 0 0 1 8 0 V-34 h4 Z M5 -34 h7 a4 4 0 0 0 4 -4 V-52 a4 4 0 0 0 -8 0 V-42 h-3 Z" fill="#4f8a4a"/>
      <path d="M-2 -2 V-62 M2 -2 V-62 M-13 -30 V-46 M12 -38 V-52" stroke="#3d6f3a" stroke-width="1"/>
      <circle cx="0" cy="-67" r="2.4" fill="#fff"/><circle cx="12" cy="-56" r="2" fill="#fff"/>` },
    // --- Heimische Bäume (BW, Schwarzwald, Alb, Alpen) ---
    { id: 'traubeneiche', name: 'Traubeneiche', group: 'baeume', price: 7, d: c => decid(c, {
      h: 34, tw: 9, bark: '#5f4630', rx: 24, ry: 22, col: '#3f7a2e', autumn: '#9a6a2a', autumn2: '#b5803a', spring: '#86c24e', seed: 211, n: 11 }) },
    { id: 'hainbuche', name: 'Hainbuche', group: 'baeume', price: 5, d: c => decid(c, {
      h: 24, tw: 8, bark: '#8f949a', rx: 20, ry: 22, col: '#4a8f35', autumn: '#c9a23a', spring: '#9bd46a', seed: 221, n: 11,
      extra: () => '<path d="M-2 -4 q-1 -10 0 -20 M2 -4 q1 -10 0 -20" stroke="#757a80" stroke-width="1" fill="none"/>' }) },
    { id: 'esche', name: 'Gemeine Esche', group: 'baeume', price: 6, d: c => decid(c, {
      h: 32, tw: 7, bark: '#8a8578', rx: 22, ry: 20, col: '#5a9a3a', autumn: '#c8c040', spring: '#a5d86a', seed: 231, n: 8, airy: true, fork: true }) },
    { id: 'spitzahorn', name: 'Spitzahorn', group: 'baeume', price: 6, d: c => decid(c, {
      h: 26, tw: 8, bark: '#5f5448', rx: 23, ry: 21, col: '#3f8a35', autumn: '#f2b01e', autumn2: '#e8701a', spring: '#c8e05a', seed: 241, n: 10 }) },
    { id: 'feldahorn', name: 'Feldahorn', group: 'baeume', price: 4, d: c => decid(c, {
      h: 16, tw: 6, bark: '#6a5a48', rx: 17, ry: 14, col: '#4a8f35', autumn: '#e8c02a', spring: '#9bd46a', seed: 251, n: 8 }) },
    { id: 'sommerlinde', name: 'Sommerlinde', group: 'baeume', price: 6, d: c => decid(c, {
      h: 24, tw: 9, bark: '#6a5a4a', rx: 24, ry: 28, col: '#4a8f35', autumn: '#e8c840', spring: '#93d062', seed: 261, n: 12 }) },
    { id: 'bergulme', name: 'Bergulme', group: 'baeume', price: 6, d: c => decid(c, {
      h: 30, tw: 8, bark: '#5a4a3c', rx: 27, ry: 16, col: '#3f7a30', autumn: '#c9a03a', spring: '#8fcc5a', seed: 271, n: 11, fork: true }) },
    { id: 'schwarzerle', name: 'Schwarzerle', group: 'baeume', price: 5, d: c => decid(c, {
      h: 22, tw: 6, bark: '#3d3a36', rx: 13, ry: 27, col: '#2f6b2e', autumn: '#5a7a30', spring: '#6fae45', seed: 281, n: 10 }) },
    { id: 'walnuss', name: 'Walnussbaum', group: 'baeume', price: 8, d: c => decid(c, {
      h: 24, tw: 9, bark: '#8a8a84', rx: 30, ry: 20, col: '#4f8a3a', autumn: '#a8903a', spring: '#8fc85a', seed: 291, n: 12, fork: true,
      extra: c => c.sea === 'herbst' ? dots(292, 6, '#6a8a3a', 2.4, 0, -40, 22, 10) : '' }) },
    { id: 'edelkastanie', name: 'Edelkastanie', group: 'baeume', price: 8, d: c => decid(c, {
      h: 22, tw: 10, bark: '#5a4636', rx: 28, ry: 22, col: '#3f7a2e', autumn: '#c8a030', spring: '#7cc24a', seed: 301, n: 12,
      extra: c => c.sea === 'sommer' || c.sea === 'herbst' ? dots(302, 7, c.sea === 'herbst' ? '#8a6a2a' : '#9ab84a', 2.6, 0, -40, 22, 12) : '' }) },
    { id: 'kopfweide', name: 'Kopfweide', group: 'baeume', price: 6, d: c => {
      const col = c.sea === 'herbst' ? '#c8b45a' : c.sea === 'fruehling' ? '#b5d88a' : '#9fb88a';
      let s = `<path d="M-8 0 Q-9 -14 -7 -24 Q-10 -30 -4 -32 Q0 -28 4 -32 Q10 -30 7 -24 Q9 -14 8 0 Z" fill="#6a5a48"/><path d="M-3 -6 q-2 -8 0 -16 M3 -8 q2 -8 0 -14" stroke="#4f4234" stroke-width="1.2" fill="none"/>`;
      for (let i = -5; i <= 5; i++) s += `<path d="M${i * 1.2} -30 q${i * 1.6} -14 ${i * 3} -28" stroke="${c.sea === 'winter' ? '#8a6a3a' : '#7a8a4a'}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
      if (c.sea !== 'winter') s += canopy(0, -48, 18, 12, col, 311, 9);
      return s;
    } },
    { id: 'vogelkirsche', name: 'Vogelkirsche', group: 'baeume', price: 6, d: c => decid(c, {
      h: 28, tw: 6, bark: '#6e4a3e', rx: 18, ry: 22, col: '#4a9038', autumn: '#e8501a', autumn2: '#f2b01e', spring: '#eef2e6', seed: 321, n: 10,
      extra: c => (c.sea === 'fruehling' ? dots(322, 8, '#7cc24a', 2, 0, -46, 14, 14) : '') + '<path d="M-2 -10 h4 M-2 -18 h4" stroke="#8a6a5a" stroke-width="1"/>' }) },
    { id: 'suesskirsche', name: 'Kirschbaum', group: 'baeume', price: 7, d: c => decid(c, {
      h: 20, tw: 7, bark: '#6e4a3e', rx: 22, ry: 18, col: '#4a9038', autumn: '#e8601a', spring: '#f2f2ea', seed: 331, n: 10, fork: true,
      extra: c => c.sea === 'sommer' ? dots(332, 10, '#c8201e', 2.2, 0, -34, 18, 10) : c.sea === 'fruehling' ? dots(333, 6, '#8ccf5c', 2, 0, -34, 18, 10) : '' }) },
    { id: 'birnbaum', name: 'Birnbaum', group: 'baeume', price: 7, d: c => decid(c, {
      h: 20, tw: 7, bark: '#5a4a40', rx: 15, ry: 28, col: '#4a8a35', autumn: '#b5452a', autumn2: '#d08a3a', spring: '#f2f2ea', seed: 341, n: 10,
      extra: c => c.sea === 'sommer' || c.sea === 'herbst' ? [...Array(6)].map((_, i) => { const r = prng(342 + i); const x = (r() - .5) * 20, y = -38 - r() * 30; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q-2.4 3 0 5 q2.4 -2 0 -5 Z" fill="#c8c040"/>`; }).join('') : '' }) },
    { id: 'zwetschge', name: 'Zwetschgenbaum', group: 'baeume', price: 6, d: c => decid(c, {
      h: 18, tw: 6, bark: '#4f4038', rx: 20, ry: 17, col: '#4a8a35', autumn: '#d0a030', spring: '#f2f2ea', seed: 351, n: 9, fork: true,
      extra: c => c.sea === 'sommer' || c.sea === 'herbst' ? dots(352, 8, '#3a3f7a', 2.4, 0, -32, 16, 9) : '' }) },
    { id: 'mehlbeere', name: 'Echte Mehlbeere', group: 'baeume', price: 5, d: c => decid(c, {
      h: 20, tw: 6, bark: '#6a6a64', rx: 16, ry: 18, col: '#7a9a62', autumn: '#d9a03a', spring: '#a8c890', seed: 361, n: 9,
      extra: c => c.sea === 'herbst' ? dots(362, 8, '#e8501a', 2, 0, -36, 12, 10) : '' }) },
    { id: 'douglasie', name: 'Douglasie', group: 'baeume', price: 6, d: c => conifer(c, { h: 88, w0: 20, col: '#2c6a40', trunkH: 10, tiers: 9, droop: true, seed: 371 }) },
    { id: 'eibe', name: 'Eibe', group: 'baeume', price: 6, d: c => trunk(14, 9, '#8a4a32') + canopy(0, -32, 18, 20, '#24502f', 381, 11) +
      (c.sea === 'sommer' || c.sea === 'herbst' ? dots(382, 8, '#d9381e', 1.8, 0, -32, 13, 14) : '') +
      (c.sea === 'winter' ? '<path d="M-12 -48 h10 M2 -50 h10 M-8 -38 h16" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' : '') },
    // --- Sträucher & Hecken ---
    { id: 'wacholder', name: 'Wacholder (Alb)', group: 'straeucher', price: 3, d: c => trunk(6, 5, '#6a5242') + canopy(0, -30, 8, 26, '#4f7a62', 391, 9) +
      dots(392, 6, '#3a4f8a', 1.6, 0, -28, 6, 18) + (c.sea === 'winter' ? '<path d="M-4 -54 h7 M-6 -40 h10" stroke="#fff" stroke-width="2" stroke-linecap="round"/>' : '') },
    { id: 'latsche', name: 'Latsche (Bergkiefer)', group: 'straeucher', price: 3, d: c =>
      `<path d="M-18 0 q4 -10 -2 -16 M-4 0 q-2 -12 4 -20 M8 0 q6 -8 2 -18 M18 0 q-2 -8 6 -12" stroke="#5a4636" stroke-width="2.6" fill="none" stroke-linecap="round"/>` +
      canopy(-12, -18, 12, 7, '#2f5d3a', 401, 6) + canopy(6, -22, 14, 8, '#2f5d3a', 402, 6) + canopy(20, -14, 9, 6, '#2f5d3a', 403, 5) +
      (c.sea === 'winter' ? '<path d="M-22 -22 h18 M-4 -28 h20" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>' : '') },
    { id: 'holunder', name: 'Schwarzer Holunder', group: 'straeucher', price: 4, d: c => shrub(c, {
      h: 26, rx: 21, ry: 15, col: '#4f8a3a', autumn: '#9a8a3a', spring: '#8fcc5a', seed: 411,
      extra: c => c.sea === 'fruehling' || c.sea === 'sommer' ? [...Array(6)].map((_, i) => { const r = prng(412 + i); return `<ellipse cx="${((r() - .5) * 30).toFixed(1)}" cy="${(-30 - r() * 14).toFixed(1)}" rx="4" ry="1.8" fill="#f4f0dc"/>`; }).join('')
        : c.sea === 'herbst' ? dots(413, 10, '#2a2236', 1.6, 0, -36, 16, 8) : '' }) },
    { id: 'hasel', name: 'Haselstrauch', group: 'straeucher', price: 3, d: c => shrub(c, {
      h: 28, rx: 18, ry: 18, col: '#5a9a3a', autumn: '#d0b040', spring: '#9bd46a', seed: 421,
      extra: c => c.sea === 'winter' || c.sea === 'fruehling' ? [...Array(7)].map((_, i) => { const r = prng(422 + i); const x = (r() - .5) * 30, y = -26 - r() * 20; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} v5" stroke="#e8c840" stroke-width="1.8" stroke-linecap="round"/>`; }).join('')
        : c.sea === 'herbst' ? dots(423, 6, '#8a5a2a', 2, 0, -36, 14, 10) : '' }) },
    { id: 'weissdorn', name: 'Weißdorn', group: 'straeucher', price: 3, d: c => shrub(c, {
      h: 22, rx: 18, ry: 14, col: '#4a8a35', autumn: '#c8802a', spring: '#8fcc5a', seed: 431,
      extra: c => c.sea === 'fruehling' ? dots(432, 12, '#fff', 1.8, 0, -32, 15, 10) : c.sea === 'herbst' || c.sea === 'winter' ? dots(433, 10, '#c8301e', 1.8, 0, -32, 15, 10) : '' }) },
    // --- Brunnen ---
    { id: 'springbrunnen', name: 'Springbrunnen', group: 'brunnen', price: 15, d: () => `
      <ellipse cx="0" cy="-4" rx="26" ry="7" fill="#c9d3e0"/><ellipse cx="0" cy="-6" rx="22" ry="5" fill="${WATER}"/>
      <rect x="-3" y="-26" width="6" height="20" fill="#c9d3e0"/><ellipse cx="0" cy="-26" rx="11" ry="3.5" fill="#c9d3e0"/>
      <g class="splash"><path d="M0 -28 q-10 -14 -16 6 M0 -28 q10 -14 16 6 M0 -28 v-10" stroke="${WATER}" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>` },
    { id: 'fontaene', name: 'Großer Fontänenbrunnen', group: 'brunnen', price: 22, d: () => `
      <ellipse cx="0" cy="-4" rx="32" ry="8" fill="#c9d3e0"/><ellipse cx="0" cy="-6" rx="28" ry="5.5" fill="${WATER}"/>
      <rect x="-3" y="-24" width="6" height="18" fill="#c9d3e0"/><ellipse cx="0" cy="-24" rx="16" ry="4" fill="#c9d3e0"/><ellipse cx="0" cy="-25" rx="13" ry="2.6" fill="${WATER}"/>
      <rect x="-2" y="-38" width="4" height="13" fill="#c9d3e0"/><ellipse cx="0" cy="-38" rx="8" ry="2.6" fill="#c9d3e0"/>
      <g class="splash"><path d="M0 -40 v-10 M0 -42 q-8 -10 -12 12 M0 -42 q8 -10 12 12 M-14 -24 q-8 2 -10 16 M14 -24 q8 2 10 16" stroke="${WATER}" stroke-width="2" fill="none" stroke-linecap="round"/></g>` },
    { id: 'trinkbrunnen', name: 'Trinkbrunnen', group: 'brunnen', price: 6, d: () => `
      <rect x="-6" y="-30" width="12" height="30" rx="2" fill="${STONE}"/><path d="M6 -24 h6 v3" stroke="${DSTONE}" stroke-width="2.2" fill="none"/>
      <path d="M12 -20 v14" stroke="${WATER}" stroke-width="1.6" stroke-dasharray="2 2"/><ellipse cx="12" cy="-4" rx="6" ry="2" fill="${WATER}"/>` },
    { id: 'muschelbrunnen', name: 'Muschelbrunnen', group: 'brunnen', price: 12, d: () => `
      <rect x="-3" y="-16" width="6" height="16" fill="#c9d3e0"/>
      <path d="M-20 -16 Q0 -44 20 -16 Z" fill="#e3eef7" ${OL}/>
      <path d="M0 -16 L-14 -24 M0 -16 L-7 -32 M0 -16 L0 -35 M0 -16 L7 -32 M0 -16 L14 -24" stroke="#9fb6c9" stroke-width="1.2"/>
      <ellipse cx="0" cy="-16" rx="20" ry="4" fill="${WATER}"/>
      <g class="splash"><path d="M0 -36 v-8 M-3 -36 q-4 -6 -8 -2 M3 -36 q4 -6 8 -2" stroke="${WATER}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>` },
    { id: 'sprudelstein', name: 'Sprudelstein', group: 'brunnen', price: 8, d: () => `
      <ellipse cx="0" cy="-3" rx="22" ry="5" fill="#8b97a5"/>
      <path d="M-12 -2 Q-13 -22 0 -24 Q13 -22 12 -2 Z" fill="${DSTONE}"/>
      <path d="M-10 -20 Q0 -28 10 -20 Q0 -14 -10 -20 Z" fill="${WATER}" opacity=".85"/>
      <g class="splash"><circle cx="0" cy="-27" r="3" fill="${WATER}"/><circle cx="-4" cy="-31" r="1.8" fill="${WATER}"/><circle cx="4" cy="-32" r="1.5" fill="${WATER}"/></g>` },
    { id: 'vogeltraenke', name: 'Vogeltränke', group: 'brunnen', price: 5, d: () => `
      <rect x="-3" y="-22" width="6" height="22" fill="#c9d3e0"/><ellipse cx="0" cy="-23" rx="15" ry="4" fill="#c9d3e0"/><ellipse cx="0" cy="-24" rx="12" ry="2.6" fill="${WATER}"/>
      <ellipse cx="9" cy="-29" rx="4.4" ry="3.2" fill="#1e88e5"/><circle cx="12" cy="-32" r="2.4" fill="#1e88e5"/><path d="M14 -32 l2.4 .6 l-2.4 .8" fill="#f2b01e"/>` },
    { id: 'wasserspiel', name: 'Wasserspiel', group: 'brunnen', price: 10, d: () => `
      <rect x="-26" y="-3" width="52" height="3" rx="1.5" fill="#c9d3e0"/>
      <g class="splash"><path d="M-16 -3 q-2 -18 -6 -2 M0 -3 v-26 M0 -29 q-4 2 -6 8 M0 -29 q4 2 6 8 M16 -3 q2 -18 6 -2" stroke="${WATER}" stroke-width="2" fill="none" stroke-linecap="round"/></g>` },
    // --- Berge ---
    { id: 'gipfelkreuz', name: 'Gipfelkreuz', group: 'berge', price: 6, d: () => `
      <path d="M-18 0 Q-10 -12 0 -13 Q10 -12 18 0 Z" fill="${STONE}"/>
      <rect x="-1.8" y="-46" width="3.6" height="34" fill="${DWOOD}"/><rect x="-10" y="-38" width="20" height="3.4" fill="${DWOOD}"/>
      <circle cx="0" cy="-36.3" r="2.2" fill="#f2b01e"/>` },
    { id: 'steinmann', name: 'Steinmännchen', group: 'berge', price: 3, d: () => `
      <ellipse cx="0" cy="-4" rx="12" ry="5" fill="#8b97a5"/><ellipse cx="1" cy="-12" rx="9" ry="4.2" fill="#a7b2bf"/>
      <ellipse cx="-1" cy="-19" rx="7" ry="3.6" fill="#7d8996"/><ellipse cx="0" cy="-25" rx="5" ry="3" fill="#b8c2cc"/>
      <ellipse cx=".5" cy="-30" rx="3.2" ry="2.2" fill="#8b97a5"/>` },
    { id: 'berghuette', name: 'Berghütte', group: 'berge', price: 18, home: { ws: 8, win: [[-14.5, -17], [14.5, -17]], flag: [0, -46] }, d: () => `
      <rect x="12" y="-46" width="5" height="12" fill="${DSTONE}"/>
      <rect x="-24" y="-26" width="48" height="26" fill="${WOOD}"/><path d="M-24 -18 h48 M-24 -10 h48" stroke="${DWOOD}" stroke-width="1.2"/>
      <path d="M-30 -24 L0 -46 L30 -24 Z" fill="#6e3f2a"/><rect x="-5" y="-16" width="10" height="16" fill="#5a3a26"/>
      <rect x="-19" y="-21" width="9" height="8" fill="#ffe08a" stroke="#fff" stroke-width="1.2"/><rect x="10" y="-21" width="9" height="8" fill="#ffe08a" stroke="#fff" stroke-width="1.2"/>
      <rect x="-20" y="-13" width="11" height="3" fill="#2e9e44"/><rect x="9" y="-13" width="11" height="3" fill="#2e9e44"/>` },
    { id: 'wegweiser', name: 'Wanderwegweiser', group: 'berge', price: 5, d: () => `
      <rect x="-1.6" y="-40" width="3.2" height="40" fill="${DWOOD}"/>
      <path d="M-2 -38 h18 l4 3.5 l-4 3.5 h-18 Z" fill="#f2b01e"/><path d="M2 -28 h-18 l-4 3.5 l4 3.5 h18 Z" fill="#f2b01e"/>
      <path d="M-2 -18 h14 l3.5 3 l-3.5 3 h-14 Z" fill="#00a5a0"/>
      <path d="M1 -34.5 h11 M-15 -24.5 h11 M1 -15 h8" stroke="#fff" stroke-width="1" opacity=".8"/>` },
    { id: 'seilbahn', name: 'Seilbahn', group: 'berge', price: 20, d: () => `
      <path d="M-6 0 L-2 -50 L2 -50 L6 0 Z" fill="${DSTONE}"/><path d="M-36 -40 L36 -52" stroke="#3d4652" stroke-width="1.2"/>
      <rect x="-4" y="-53" width="8" height="4" fill="#3d4652"/><path d="M16 -48.6 v8" stroke="#3d4652" stroke-width="1.4"/>
      <rect x="8" y="-41" width="17" height="13" rx="3" fill="#1e88e5"/><rect x="10.5" y="-38.5" width="5" height="5" fill="#cfe9fb"/><rect x="17.5" y="-38.5" width="5" height="5" fill="#cfe9fb"/>` },
    { id: 'almbank', name: 'Alm-Bank', group: 'berge', price: 4, d: () => `
      <rect x="-16" y="-12" width="32" height="3.5" rx="1" fill="${WOOD}"/><rect x="-16" y="-20" width="32" height="3" rx="1" fill="${WOOD}"/>
      <rect x="-13" y="-20" width="2.6" height="20" fill="${DWOOD}"/><rect x="10.4" y="-20" width="2.6" height="20" fill="${DWOOD}"/>` },
    { id: 'edelweiss', name: 'Edelweiß', group: 'berge', price: 3, d: () => `
      <path d="M-8 0 v-8 M0 0 v-12 M8 0 v-7" stroke="#2e9e44" stroke-width="1.4"/>${flower(-8, -9, '#fff', 3)}${flower(0, -13, '#fff', 3.4)}${flower(8, -8, '#fff', 2.8)}` },
    { id: 'fernrohr', name: 'Aussichts-Fernrohr', group: 'berge', price: 7, d: () => `
      <rect x="-1.5" y="-22" width="3" height="22" fill="${DSTONE}"/><path d="M-8 0 L0 -6 L8 0" stroke="${DSTONE}" stroke-width="2" fill="none"/>
      <g transform="rotate(-18 0 -24)"><rect x="-12" y="-29" width="22" height="9" rx="3" fill="#1d3f9e"/><rect x="10" y="-30.5" width="4" height="12" rx="1.5" fill="#3d4652"/></g>` },
    // --- Wald ---
    { id: 'pilze', name: 'Pilzfamilie', group: 'wald', price: 3, d: () => `
      <rect x="-11" y="-8" width="5" height="8" fill="#f3ece2"/><path d="M-16 -7 Q-8.5 -20 -1 -7 Z" fill="#8a5a3c"/>
      <rect x="4" y="-6" width="4" height="6" fill="#f3ece2"/><path d="M0 -5 Q6 -15 12 -5 Z" fill="#b5653a"/>
      <rect x="-3" y="-4" width="3" height="4" fill="#f3ece2"/><path d="M-6 -3.5 Q-1.5 -10 3 -3.5 Z" fill="#a0694a"/>` },
    { id: 'baumhaus', name: 'Baumhaus', group: 'wald', price: 20, home: { ws: 8, win: [[0, -40]], flag: [0, -86] }, d: () => `
      <rect x="-5" y="-60" width="10" height="60" fill="${DWOOD}"/>${crown(0, -68, 20, '#2e9e44')}
      <rect x="-14" y="-48" width="28" height="18" fill="${WOOD}"/><path d="M-17 -47 L0 -60 L17 -47 Z" fill="#b23a12"/><rect x="-4" y="-44" width="8" height="8" fill="#ffe08a"/>
      <path d="M8 -30 L12 0 M14 -30 L18 0 M9 -24 h6 M10 -17 h6 M11 -10 h6 M12 -3 h6" stroke="#5a3a26" stroke-width="1.4"/>` },
    { id: 'hochsitz', name: 'Hochsitz', group: 'wald', price: 10, d: () => `
      <path d="M-14 0 L-10 -38 M14 0 L10 -38 M-12 -20 L12 -10 M12 -20 L-12 -10" stroke="${DWOOD}" stroke-width="2.4"/>
      <rect x="-13" y="-48" width="26" height="12" fill="${WOOD}"/><path d="M-16 -47 L0 -58 L16 -47 Z" fill="#4f7a34"/><rect x="-7" y="-46" width="14" height="5" fill="#3d2a1e"/>` },
    { id: 'haengematte', name: 'Hängematte', group: 'wald', price: 8, d: () => `
      <rect x="-26" y="-30" width="3.4" height="30" fill="${DWOOD}"/><rect x="22.6" y="-30" width="3.4" height="30" fill="${DWOOD}"/>
      <path d="M-23 -26 Q0 -6 23 -26 Q0 -14 -23 -26 Z" fill="#00a5a0"/>
      <path d="M-14 -17 l2 2 M-4 -13 l2 2 M6 -13 l2 2 M15 -17 l2 2" stroke="#fff" stroke-width="1" opacity=".7"/>` },
    { id: 'lagerfeuer', name: 'Lagerfeuer', group: 'wald', price: 6, d: () => `
      <ellipse cx="0" cy="-2" rx="16" ry="4" fill="#8b97a5"/><path d="M-12 -3 L10 -9 M-10 -9 L12 -3" stroke="${DWOOD}" stroke-width="4" stroke-linecap="round"/>
      <g class="flicker"><path d="M0 -28 C-8 -18 -9 -10 0 -6 C9 -10 8 -18 0 -28 Z" fill="#f2b01e"/><path d="M0 -20 C-4 -14 -4 -10 0 -8 C4 -10 4 -14 0 -20 Z" fill="#e8701a"/></g>` },
    { id: 'vogelhaus', name: 'Vogelhäuschen', group: 'wald', price: 5, d: () => `
      <rect x="-1.6" y="-34" width="3.2" height="34" fill="${DWOOD}"/><rect x="-9" y="-48" width="18" height="15" fill="${WOOD}"/>
      <path d="M-12 -46 L0 -56 L12 -46 Z" fill="#1d3f9e"/><circle cx="0" cy="-41" r="3" fill="#3d2a1e"/><rect x="-6" y="-35" width="12" height="2" fill="${DWOOD}"/>` },
    { id: 'holzstapel', name: 'Holzstapel', group: 'wald', price: 3, d: () =>
      [[-10, -5], [0, -5], [10, -5], [-5, -13.5], [5, -13.5], [0, -22]].map(([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="5" fill="${WOOD}" stroke="${DWOOD}" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="2" fill="none" stroke="${DWOOD}" stroke-width=".8"/>`).join('') },
    // --- Wasser ---
    { id: 'seerosen', name: 'Seerosenteich', group: 'wasser', price: 8, d: () => `
      <ellipse cx="0" cy="-5" rx="30" ry="8" fill="${DWATER}" stroke="#7d8996" stroke-width="2"/>
      <ellipse cx="-12" cy="-6" rx="5" ry="2" fill="#2e9e44"/><ellipse cx="8" cy="-4" rx="6" ry="2.2" fill="#2e9e44"/>
      <circle cx="9" cy="-5.5" r="1.8" fill="#fff"/><ellipse cx="18" cy="-7" rx="4" ry="1.6" fill="#2e9e44"/>` },
    { id: 'steg', name: 'Holzsteg', group: 'wasser', price: 6, d: () => `
      <ellipse cx="6" cy="-3" rx="30" ry="6" fill="${DWATER}"/><path d="M-30 -8 h40 v4 h-40 Z" fill="${WOOD}"/>
      <path d="M-22 -8 v4 M-14 -8 v4 M-6 -8 v4 M2 -8 v4" stroke="${DWOOD}"/>
      <rect x="6" y="-8" width="2.4" height="9" fill="${DWOOD}"/><rect x="-26" y="-8" width="2.4" height="8" fill="${DWOOD}"/>` },
    { id: 'ruderboot', name: 'Ruderboot', group: 'wasser', price: 10, d: () => `
      <ellipse cx="0" cy="-2" rx="28" ry="4" fill="${DWATER}"/>
      <path d="M-6 -12 L-26 -1 M6 -12 L26 -1" stroke="${DWOOD}" stroke-width="1.8"/>
      <path d="M-20 -10 h40 l-6 8 h-28 Z" fill="${WOOD}"/><path d="M-19 -10 h38" stroke="#fff" stroke-width="2"/>` },
    { id: 'segelboot', name: 'Segelboot', group: 'wasser', price: 12, d: () => `
      <ellipse cx="0" cy="-2" rx="28" ry="4" fill="${DWATER}"/><path d="M-18 -8 h36 l-6 7 h-24 Z" fill="#1d3f9e"/>
      <rect x="-1" y="-48" width="2" height="40" fill="${DWOOD}"/><path d="M2 -46 L20 -12 H2 Z" fill="#fff" ${OL}/><path d="M-2 -40 L-16 -12 H-2 Z" fill="#00a5a0"/>` },
    { id: 'bruecke', name: 'Brücke', group: 'wasser', price: 12, d: () => `
      <ellipse cx="0" cy="-1" rx="24" ry="3.5" fill="${DWATER}"/>
      <path d="M-34 0 Q0 -30 34 0 L34 -6 Q0 -36 -34 -6 Z" fill="${WOOD}"/>
      <path d="M-30 -14 Q0 -42 30 -14" stroke="${DWOOD}" stroke-width="2" fill="none"/>
      <path d="M-22 -16 v-8 M-11 -24 v-8 M0 -27 v-7 M11 -24 v-8 M22 -16 v-8" stroke="${DWOOD}" stroke-width="1.6"/>` },
    { id: 'wasserfall', name: 'Wasserfall-Felsen', group: 'wasser', price: 14, d: () => `
      <path d="M-22 0 L-18 -42 L-4 -50 L10 -46 L20 -30 L24 0 Z" fill="#7d8996"/>
      <path d="M-4 -48 h8 v48 h-8 Z" fill="${WATER}"/><path d="M-2 -40 v6 M2 -30 v6 M-1 -18 v6" stroke="#fff" stroke-width="1.4" opacity=".8"/>
      <ellipse cx="0" cy="-2" rx="16" ry="3.5" fill="${WATER}"/><circle cx="-8" cy="-4" r="2" fill="#fff" opacity=".8"/><circle cx="8" cy="-5" r="1.6" fill="#fff" opacity=".8"/>` },
    // --- Geographie ---
    { id: 'leuchtturm', name: 'Leuchtturm', group: 'geo', price: 18, home: { ws: 7, win: [[0, -27], [0, -54]], flag: [0, -66] }, d: () => `
      <path d="M-9 0 L-6 -50 L6 -50 L9 0 Z" fill="#fff" ${OL}/>
      <path d="M-8.4 -12 L8.4 -12 L7.8 -22 L-7.8 -22 Z M-7.2 -32 L7.2 -32 L6.6 -42 L-6.6 -42 Z" fill="#1e88e5"/>
      <rect x="-10" y="-51" width="20" height="2.4" fill="#3d4652"/><rect x="-7" y="-58" width="14" height="8" fill="#ffe08a"/>
      <path d="M-9 -58 L0 -66 L9 -58 Z" fill="#1d3f9e"/>` },
    { id: 'globus', name: 'Globus', group: 'geo', price: 9, d: () => `
      <path d="M-8 0 h16 l-3 -5 h-10 Z" fill="${DWOOD}"/><rect x="-1.2" y="-12" width="2.4" height="8" fill="${DWOOD}"/>
      <circle cx="0" cy="-26" r="14" fill="#1e88e5"/>
      <path d="M-8 -34 q4 -2 6 2 q-2 5 -6 4 Z M3 -30 q6 -3 8 3 q-3 6 -7 3 Z M-6 -22 q5 -1 6 4 q-4 2 -6 -1 Z" fill="#2e9e44"/>
      <path d="M-15 -26 a15 15 0 0 0 30 0" stroke="#b8860b" stroke-width="1.6" fill="none"/>` },
    { id: 'kompassrose', name: 'Kompassrose', group: 'geo', price: 5, d: () => `
      <ellipse cx="0" cy="-3" rx="22" ry="7" fill="#e3eef7" ${OL}/>
      <path d="M-20 -3 L0 -5 L20 -3 L0 -1 Z" fill="#1e88e5"/><path d="M0 -10 L3 -3 L0 4 L-3 -3 Z" fill="#1d3f9e"/><path d="M0 -10 L3 -3 L-3 -3 Z" fill="#e8701a"/>` },
    { id: 'wetterstation', name: 'Wetterstation', group: 'geo', price: 8, d: () => `
      <path d="M-8 0 L-6 -24 M8 0 L6 -24" stroke="${DWOOD}" stroke-width="2"/>
      <rect x="-10" y="-36" width="20" height="14" fill="#fff" stroke="${STONE}"/><path d="M-8 -32 h16 M-8 -28 h16" stroke="#c9d3e0"/>
      <rect x="-1" y="-50" width="2" height="14" fill="${DSTONE}"/><path d="M0 -50 l-9 -2 M0 -50 l9 -2 M0 -50 l0 -6" stroke="${DSTONE}" stroke-width="1.4"/>
      <circle cx="-9" cy="-52" r="2.2" fill="#1e88e5"/><circle cx="9" cy="-52" r="2.2" fill="#1e88e5"/><circle cx="0" cy="-56" r="2.2" fill="#1e88e5"/>` },
    { id: 'weltwegweiser', name: 'Wegweiser in die Welt', group: 'geo', price: 7, d: () => `
      <rect x="-1.6" y="-46" width="3.2" height="46" fill="${DWOOD}"/>
      <path d="M-1 -44 h24 l3 3 l-3 3 h-24 Z" fill="#1e88e5"/><path d="M1 -34 h-24 l-3 3 l3 3 h24 Z" fill="#2e9e44"/><path d="M-1 -24 h20 l3 3 l-3 3 h-20 Z" fill="#e8701a"/>
      <g font-size="4.2" font-family="sans-serif" font-weight="700" fill="#fff"><text x="1" y="-39.5">Tübingen</text><text x="-21" y="-29.5">Alpen</text><text x="1" y="-19.5">Meer</text></g>` },
    { id: 'zelt', name: 'Zelt', group: 'geo', price: 7, d: () => `
      <path d="M0 -32 v-6" stroke="${DWOOD}" stroke-width="1.6"/><path d="M0 -38 l7 2 l-7 2" fill="#f2b01e"/>
      <path d="M-24 0 L0 -32 L24 0 Z" fill="#00a5a0"/><path d="M0 -32 L-6 0 H6 Z" fill="#00857f"/>` },
    { id: 'teleskop', name: 'Sternwarte', group: 'geo', price: 16, home: { ws: 7, win: [[-10, -14], [10, -14]], flag: [0, -40] }, d: () => `
      <rect x="-16" y="-22" width="32" height="22" fill="#e3eef7" ${OL}/><path d="M-18 -22 A18 18 0 0 1 18 -22 Z" fill="#9aa6b2"/>
      <rect x="-3" y="-40" width="6" height="16" fill="#1d3f9e" transform="rotate(30 0 -26)"/><rect x="-4" y="-12" width="8" height="12" fill="${DWOOD}"/>` },
    // --- Bücher ---
    { id: 'buecherbank', name: 'Bücherbank', group: 'buch', price: 8, d: () => `
      <rect x="-22" y="-14" width="44" height="5" rx="2" fill="${WOOD}"/><rect x="-20" y="-9" width="3" height="9" fill="${DWOOD}"/><rect x="17" y="-9" width="3" height="9" fill="${DWOOD}"/>
      ${books(-8, -14, 3)}` },
    { id: 'buecherschrank', name: 'Offener Bücherschrank', group: 'buch', price: 14, d: () => `
      <path d="M-19 -44 L0 -52 L19 -44 Z" fill="#14306f"/><rect x="-16" y="-44" width="32" height="44" rx="2" fill="#1d3f9e"/>
      <rect x="-12" y="-40" width="24" height="36" fill="#e3eef7"/>
      ${shelfBooks(-12, -40, 24, 12)}${shelfBooks(-12, -28, 24, 12)}${shelfBooks(-12, -16, 24, 12)}
      <path d="M-12 -28 h24 M-12 -16 h24" stroke="#1d3f9e" stroke-width="1.6"/>` },
    { id: 'leseecke', name: 'Leseecke', group: 'buch', price: 10, d: () => `
      <rect x="19" y="-36" width="1.8" height="36" fill="#3d4652"/><path d="M14 -36 h12 l-3 -8 h-6 Z" fill="#f2b01e"/>
      <rect x="-18" y="-28" width="8" height="22" rx="4" fill="#00857f"/><rect x="-16" y="-18" width="26" height="12" rx="4" fill="#00a5a0"/>
      <rect x="8" y="-20" width="6" height="14" rx="3" fill="#00857f"/><rect x="-14" y="-6" width="3" height="6" fill="${DWOOD}"/><rect x="7" y="-6" width="3" height="6" fill="${DWOOD}"/>
      <rect x="-6" y="-21" width="9" height="3" rx="1" fill="#e8701a"/>` },
    { id: 'bibliothek', name: 'Bibliothekshäuschen', group: 'buch', price: 22, d: () => `
      <rect x="-26" y="-34" width="52" height="34" fill="#e3eef7" ${OL}/><path d="M-30 -32 L0 -50 L30 -32 Z" fill="#1d3f9e"/>
      <rect x="-6" y="-18" width="12" height="18" fill="${DWOOD}"/><rect x="-21" y="-26" width="10" height="10" fill="#ffe08a"/><rect x="11" y="-26" width="10" height="10" fill="#ffe08a"/>
      <rect x="-13" y="-32" width="26" height="5.4" rx="1" fill="#f2b01e"/>
      <text x="0" y="-27.8" font-size="4.4" font-family="sans-serif" font-weight="800" text-anchor="middle" fill="#14233a">BÜCHEREI</text>` },
    { id: 'buecherstapel', name: 'Bücherstapel', group: 'buch', price: 3, d: () => books(0, 0, 5) },
    // --- Schokolade ---
    { id: 'kakaostand', name: 'Kakaostand', group: 'schoko', price: 10, d: () => {
      let aw = '';
      for (let i = 0; i < 5; i++) aw += `<rect x="${-22 + i * 8.8}" y="-50" width="8.8" height="8" fill="${i % 2 ? '#fff' : '#00a5a0'}"/><circle cx="${-17.6 + i * 8.8}" cy="-42" r="4.4" fill="${i % 2 ? '#fff' : '#00a5a0'}"/>`;
      return `<rect x="-18" y="-44" width="2.4" height="24" fill="${DWOOD}"/><rect x="15.6" y="-44" width="2.4" height="24" fill="${DWOOD}"/>${aw}
        <rect x="-20" y="-20" width="40" height="20" fill="#a0694a"/><rect x="-20" y="-22" width="40" height="3" fill="#6e3f2a"/>
        <rect x="-10" y="-28" width="6" height="6" rx="1" fill="#fff"/><rect x="2" y="-28" width="6" height="6" rx="1" fill="#fff"/>
        <path d="M-7 -30 q-1.5 -2 0 -4 M5 -30 q-1.5 -2 0 -4" stroke="#c9d3e0" stroke-width="1" fill="none"/>`;
    } },
    { id: 'schokobrunnen', name: 'Schokobrunnen', group: 'schoko', price: 16, d: () => `
      <ellipse cx="0" cy="-4" rx="22" ry="6" fill="#c9d3e0"/><ellipse cx="0" cy="-5" rx="18" ry="4" fill="#6e3f2a"/>
      <rect x="-2.5" y="-36" width="5" height="31" fill="#c9d3e0"/>
      <ellipse cx="0" cy="-22" rx="12" ry="3" fill="#8a5236"/><ellipse cx="0" cy="-34" rx="7" ry="2.2" fill="#8a5236"/>
      <path d="M-12 -22 q-2 8 -3 16 M12 -22 q2 8 3 16 M-7 -34 q-1 5 -2 11 M7 -34 q1 5 2 11" stroke="#6e3f2a" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <circle cx="0" cy="-38" r="2.4" fill="#6e3f2a"/>` },
    { id: 'schokohaus', name: 'Schokohäuschen', group: 'schoko', price: 20, home: { ws: 7, win: [[-12.5, -16], [12.5, -16]], flag: [0, -46] }, d: () => `
      <rect x="-20" y="-28" width="40" height="28" fill="#a0694a"/><path d="M-24 -26 L0 -46 L24 -26 Z" fill="#6e3f2a"/>
      <path d="M-24 -26 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0 q3 4 6 0" stroke="#fff" stroke-width="2" fill="none"/>
      <rect x="-6" y="-18" width="12" height="18" fill="#7b4a32"/><path d="M0 -18 v18 M-6 -12 h12 M-6 -6 h12" stroke="#5c3424"/>
      <rect x="-16" y="-22" width="7" height="7" fill="#ffe08a"/><rect x="9" y="-22" width="7" height="7" fill="#ffe08a"/>` },
    { id: 'pralinen', name: 'Pralinenkiste', group: 'schoko', price: 4, d: () => `
      <rect x="-14" y="-10" width="28" height="10" rx="2" fill="#1d3f9e"/><rect x="-14" y="-12" width="28" height="3" rx="1" fill="#f2b01e"/>
      <circle cx="-8" cy="-14" r="3" fill="#6e3f2a"/><circle cx="0" cy="-14.5" r="3" fill="#a0694a"/><circle cx="8" cy="-14" r="3" fill="#5c3424"/>` },
    // --- Häkeln ---
    { id: 'wollkorb', name: 'Wollkorb', group: 'haekeln', price: 4, d: () => `
      <circle cx="-6" cy="-15" r="6" fill="#1e88e5"/><circle cx="5" cy="-16" r="6.5" fill="#f2b01e"/><circle cx="0" cy="-21" r="5" fill="#2e9e44"/>
      <path d="M-10 -15 q4 -4 8 0 M1 -16 q4 -4 8 0 M-3 -21 q3 -3 6 0" stroke="#fff" stroke-width=".9" fill="none" opacity=".7"/>
      <path d="M8 -26 L16 -12 M12 -27 L14 -12" stroke="#c9d3e0" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M-14 -12 h28 l-3 12 h-22 Z" fill="${WOOD}"/><path d="M-13 -8 h26 M-12 -4 h24" stroke="${DWOOD}"/>` },
    { id: 'wimpel', name: 'Gehäkelte Wimpelkette', group: 'haekeln', price: 6, d: () => {
      let fl = '';
      for (let i = 0; i < 6; i++) {
        const t = .1 + i * .16, x = -29 + 58 * t, y = -34 + 20 * t * (1 - t);
        fl += `<path d="M${(x - 3.5).toFixed(1)} ${y.toFixed(1)} L${(x + 3.5).toFixed(1)} ${y.toFixed(1)} L${x.toFixed(1)} ${(y + 8).toFixed(1)} Z" fill="${COLS[i % COLS.length]}"/>
          <path d="M${(x - 1.4).toFixed(1)} ${(y + 2).toFixed(1)} l1.4 1.8 l1.4 -1.8" stroke="#fff" stroke-width=".7" fill="none" opacity=".8"/>`;
      }
      return `<rect x="-30" y="-36" width="2.4" height="36" fill="${DWOOD}"/><rect x="27.6" y="-36" width="2.4" height="36" fill="${DWOOD}"/>
        <path d="M-29 -34 Q0 -24 29 -34" stroke="#3d4652" stroke-width=".9" fill="none"/>${fl}`;
    } },
    { id: 'picknick', name: 'Picknick auf Häkeldecke', group: 'haekeln', price: 8, d: () => {
      let q = '', k = 0;
      const P = (u, v) => [-30 + 50 * u + 10 * v, -2 - 12 * v];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const a = P(i / 3, j / 2), b = P((i + 1) / 3, j / 2), c = P((i + 1) / 3, (j + 1) / 2), d = P(i / 3, (j + 1) / 2);
        q += `<path d="M${a} L${b} L${c} L${d} Z" fill="${COLS[k++ % COLS.length]}" stroke="#fff" stroke-width=".8"/>`;
      }
      return q + `<rect x="8" y="-17" width="12" height="8" rx="1.5" fill="${WOOD}"/><path d="M9 -17 q5 -7 10 0" stroke="${DWOOD}" stroke-width="1.4" fill="none"/>`;
    } },
    { id: 'haekelbaum', name: 'Umhäkelter Baum', group: 'haekeln', price: 10, d: () => {
      let st = '';
      for (let i = 0; i < 7; i++) st += `<rect x="-5.5" y="${-44 + i * 5}" width="11" height="5" fill="${COLS[i % COLS.length]}"/><path d="M-3 ${-42 + i * 5} l1.2 1.5 l1.2 -1.5 M1.5 ${-42 + i * 5} l1.2 1.5 l1.2 -1.5" stroke="#fff" stroke-width=".6" fill="none" opacity=".8"/>`;
      return `<rect x="-5" y="-60" width="10" height="60" fill="${DWOOD}"/>${st}${crown(0, -68, 18, '#2e9e44')}`;
    } },
    // --- Schweizer Hütten (mit Fenstern zum Wohnen) ---
    { id: 'chalet', name: 'Schweizer Chalet', group: 'berge', price: 24, home: { ws: 8, win: [[-14, -34], [14, -34], [0, -46]], flag: [0, -62] }, d: c => swissChalet(c) },
    { id: 'alphuette', name: 'Alphütte', group: 'berge', price: 16, home: { ws: 8, win: [[-13, -18], [13, -18]], flag: [0, -42] }, d: c => alpHut(c) },
  ];
  const GROUPS = {
    land: '🏞️ Landschaft', himmel: '✨ Himmel & Sternbilder', premium: '🌟 Premium', baeume: '🌳 Heimische Bäume', straeucher: '🌿 Sträucher & Hecken', weltbaeume: '🌍 Bäume der Welt', brunnen: '⛲ Brunnen',
    berge: '⛰️ Berge', wald: '🌲 Wald', wasser: '💧 Wasser', geo: '🧭 Geographie', buch: '📚 Bücher', schoko: '🍫 Schokolade', haekeln: '🧶 Häkeln',
  };
  /* ---------- Vorschaubilder für Landschafts-Dinge im Laden ----------
     Kleines gemaltes Bild (80 × 60) statt eines Emojis. landCard(id, himmel, inhalt, o) malt Himmel, Hügel und Boden;
     o.sky = [oben, unten], o.hill, o.ground, o.back (zwischen Himmel und Hügel). Eine Edition gibt ihren Dingen eigene art-Funktionen. */
  function landCard(id, sky, body, o = {}) {
    const [a, b] = sky;
    return `<defs><linearGradient id="pv-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
      <clipPath id="pc-${id}"><rect width="80" height="60" rx="10"/></clipPath></defs>
      <g clip-path="url(#pc-${id})"><rect width="80" height="60" fill="url(#pv-${id})"/>${o.back || ''}
      <path d="M0 40 Q20 32 42 38 T80 35 V60 H0 Z" fill="${o.hill || '#4caf50'}"/><path d="M0 49 Q34 43 80 49 V60 H0 Z" fill="${o.ground || '#6cc24a'}"/>${body}</g>
      <rect x=".5" y=".5" width="79" height="59" rx="10" fill="none" stroke="rgba(20,35,58,.12)"/>`;
  }
  const DAY = ['#3f8fe0', '#bfe4fa'], NIGHT = ['#050d1f', '#1f3d74'];
  const MTN = (col = '#5f7ba3', snow = '#fff') => `<path d="M-4 40 L18 14 L30 26 L46 8 L66 30 L84 18 V40 Z" fill="${col}"/><path d="M18 14 L23 20 L19 22 L14 19 Z M46 8 L53 16 L47 18 L41 15 Z" fill="${snow}"/>`;
  const LAND_ART = {
    waldbach: () => landCard('waldbach', DAY, `${[8, 20, 62, 72].map(x => fir(x, 40, .42)).join('')}<path d="M40 36 Q28 44 42 50 T34 62" stroke="#2a9bd0" stroke-width="7.5" fill="none" stroke-linecap="round"/><path d="M40 36 Q28 44 42 50 T34 62" stroke="${WATER}" stroke-width="5.5" fill="none" stroke-linecap="round"/><path d="M40 36 Q28 44 42 50 T34 62" stroke="#fff" stroke-width="1.2" fill="none" stroke-dasharray="3 5"/><ellipse cx="26" cy="52" rx="3" ry="1.6" fill="${STONE}"/><ellipse cx="50" cy="56" rx="3.4" ry="1.8" fill="${STONE}"/>`, { back: MTN('#8fa6c6') }),
    bergbach: () => landCard('bergbach', DAY, `<path d="M46 10 Q40 22 46 30 T40 44 T46 62" stroke="#2a9bd0" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M46 10 Q40 22 46 30 T40 44 T46 62" stroke="${WATER}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M46 10 Q40 22 46 30 T40 44 T46 62" stroke="#fff" stroke-width="1" fill="none" stroke-dasharray="2 4"/>${fir(14, 46, .4)}${fir(70, 44, .45)}`, { back: MTN() }),
    gletschersee: () => landCard('gletschersee', DAY, `<ellipse cx="40" cy="45" rx="30" ry="6" fill="#1fb5b0"/><ellipse cx="40" cy="44" rx="27" ry="4.6" fill="#3fd8cf"/><ellipse cx="34" cy="43" rx="14" ry="1.4" fill="#fff" opacity=".35"/><path d="M52 43 l4 -2 l5 1 l1 2 Z" fill="#f4fbff"/>`, { back: MTN('#6f88ab') + '<path d="M38 12 Q46 24 40 38 H50 Q54 24 46 10 Z" fill="#e3f2fb"/>' }),
    fluss: () => landCard('fluss', DAY, `<path d="M52 34 Q74 42 46 48 T60 64" stroke="#2a9bd0" stroke-width="15" fill="none" stroke-linecap="round"/><path d="M52 34 Q74 42 46 48 T60 64" stroke="${WATER}" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M52 34 Q74 42 46 48 T60 64" stroke="#fff" stroke-width="1.6" fill="none" stroke-dasharray="4 6"/>${fir(14, 44, .42)}${fir(24, 46, .36)}`, { back: MTN('#8fa6c6') }),
    blumenmeer: () => landCard('blumenmeer', DAY, (() => { const q = prng(7); let s = ''; for (let i = 0; i < 34; i++) { const x = q() * 80, y = 40 + q() * 20; s += flower(+x.toFixed(1), +y.toFixed(1), ['#fff', '#1e88e5', '#f2b01e', '#e53935', '#f4a7c0', '#9b6fd0'][i % 6], 1.5 + (y - 40) / 18); } return s; })(), { back: MTN('#8fa6c6') }),
    nordlicht: () => landCard('nordlicht', NIGHT, ``,
      { hill: '#1d3a3a', ground: '#25484a', back: `<defs><linearGradient id="pva-nl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3cf0c8" stop-opacity="0"/><stop offset=".5" stop-color="#3cf0c8" stop-opacity=".8"/><stop offset="1" stop-color="#1e88e5" stop-opacity="0"/></linearGradient><linearGradient id="pvr-nl" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#3cf0c8"/><stop offset="1" stop-color="#1e88e5" stop-opacity="0"/></linearGradient></defs>${[0, 1, 2].map(k => `<path d="M-2 ${16 + k * 7} Q20 ${6 + k * 7} 40 ${16 + k * 7} T82 ${12 + k * 7}" stroke="url(#pva-nl)" stroke-width="${14 - k * 3}" fill="none" opacity="${.85 - k * .2}"/>`).join('')}${[...Array(14)].map((_, i) => `<rect x="${3 + i * 5.6}" y="${2 + (i % 3) * 3}" width="2.4" height="${14 + (i % 4) * 3}" fill="url(#pvr-nl)" opacity=".5"/>`).join('')}${MTN('#2f4366', '#c9d6e8')}` }),
    milchstrasse: () => landCard('milchstrasse', NIGHT, '', { hill: '#1a2c50', ground: '#22385e', back: (() => { const q = prng(11); let s = [26, 14, 5].map((w, i) => `<path d="M-4 40 Q30 6 84 12" stroke="#d8e6ff" stroke-width="${w}" fill="none" opacity="${.08 + i * .06}" stroke-linecap="round"/>`).join(''); for (let i = 0; i < 40; i++) { const t = q(), x = -4 + t * 88, y = 40 - 34 * t + 6 * t * t * 3 + (q() - .5) * 12; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(q() * .7 + .25).toFixed(2)}" fill="${['#fff', '#ffe8c0', '#cfe3ff'][i % 3]}"/>`; } return s; })() + MTN('#2f4366', '#c9d6e8') }),
  };
  G.forEach(g => { if (LAND_ART[g.id]) g.art = LAND_ART[g.id]; });

  const byId = Object.fromEntries(G.map(g => [g.id, g]));

  // ---------- Fundstücke ----------
  const FINDS = [
    { id: 'muschel', name: 'eine Muschel', d: '<path d="M-5 0 Q0 -9 5 0 Z" fill="#f6c99a"/><path d="M0 0 L-3 -5 M0 0 L0 -6.5 M0 0 L3 -5" stroke="#c98a5a" stroke-width=".8"/>' },
    { id: 'kristall', name: 'ein Bergkristall', d: '<path d="M-4 0 L-3 -6 L0 -10 L3 -6 L4 0 Z" fill="#9fd6f7" stroke="#5aa9d6" stroke-width=".7"/><path d="M0 -10 V0" stroke="#fff" stroke-width=".7"/>' },
    { id: 'zapfen', name: 'ein Tannenzapfen', d: '<ellipse cx="0" cy="-4" rx="3.2" ry="5" fill="#8a5a3c"/><path d="M-2.5 -6 h5 M-3 -3.5 h6 M-2.5 -1 h5" stroke="#5c3a24" stroke-width=".8"/>' },
    { id: 'feder', name: 'eine Feder', d: '<path d="M-5 0 Q-3 -9 5 -10 Q2 -3 -5 0 Z" fill="#1e88e5"/><path d="M-5 0 L4 -9" stroke="#fff" stroke-width=".6"/>' },
    { id: 'klee', name: 'ein vierblättriges Kleeblatt', d: '<circle cx="-2" cy="-6" r="2.2" fill="#2e9e44"/><circle cx="2" cy="-6" r="2.2" fill="#2e9e44"/><circle cx="-2" cy="-2.5" r="2.2" fill="#2e9e44"/><circle cx="2" cy="-2.5" r="2.2" fill="#2e9e44"/><path d="M0 -3 q1 3 3 3" stroke="#1d6b35" stroke-width=".8" fill="none"/>' },
    { id: 'herzstein', name: 'ein Herzstein', d: '<path d="M0 0 C-7 -4 -5 -10 0 -6.5 C5 -10 7 -4 0 0 Z" fill="#9aa6b2" stroke="#6f7c8a" stroke-width=".6"/>' },
    { id: 'eichel', name: 'eine Eichel', d: '<ellipse cx="0" cy="-3.5" rx="3" ry="4" fill="#c9893d"/><path d="M-3.6 -6 Q0 -10 3.6 -6 Z" fill="#7a5236"/>' },
    { id: 'schnecke', name: 'ein Schneckenhaus', d: '<circle cx="0" cy="-4" r="4" fill="#e8a05a"/><path d="M0 -4 m-2.5 0 a2.5 2.5 0 1 1 2.5 2.5 a1.4 1.4 0 1 1 -1.2 -1.6" stroke="#b5653a" stroke-width=".8" fill="none"/>' },
    { id: 'perle', name: 'eine Glasperle', d: '<circle cx="0" cy="-3.5" r="3.5" fill="#00a5a0"/><circle cx="-1.2" cy="-4.8" r="1" fill="#fff" opacity=".8"/>' },
    { id: 'stern', name: 'ein Sternstein', d: '<path d="M0 -9 L2 -4.5 L6.5 -4 L3 -1 L4 3.5 L0 1 L-4 3.5 L-3 -1 L-6.5 -4 L-2 -4.5 Z" transform="scale(.75)" fill="#f2b01e"/>' },
    { id: 'kastanie', name: 'eine Kastanie', d: '<circle cx="0" cy="-3.6" r="3.6" fill="#7a3f1e"/><path d="M-3 -2 q3 2 6 0" stroke="#d9b48a" stroke-width="1.2" fill="none"/><circle cx="-1" cy="-5" r=".8" fill="#fff" opacity=".6"/>' },
  ];
  const findById = Object.fromEntries(FINDS.map(f => [f.id, f]));
  // Fundstück liegt in einem offenen Gebiet; x ist relativ zum Gebiet (0–360)
  function randomFind(unlocked) {
    const f = FINDS[Math.floor(Math.random() * FINDS.length)];
    const ids = (unlocked || START_REGIONS).filter(id => regionById[id]);
    const region = ids[Math.floor(Math.random() * ids.length)] || START_REGIONS[0];
    return { type: f.id, name: f.name, region, x: Math.round(20 + Math.random() * (RW - 40)), y: Math.round(253 + Math.random() * 6) };
  }

  // ---------- Tageszeit & Jahreszeit ----------
  const timeOfDay = h => h >= 21 || h < 6 ? 'nacht' : h < 9 ? 'morgen' : h < 17 ? 'tag' : 'abend';
  const season = m => m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'fruehling' : m <= 7 ? 'sommer' : 'herbst';
  // Jahreszeit von Hand festlegen (Einstellen → Jahreszeit); null = folgt dem Datum
  const SEASONS = ['fruehling', 'sommer', 'herbst', 'winter'];
  let seasonOverride = null;
  const setSeason = s => { seasonOverride = SEASONS.includes(s) ? s : null; };
  const curSeason = (now = new Date()) => seasonOverride || season(now.getMonth());
  const SKY = {
    tag: ['#173a8f', '#3f8fe0', '#9fd6f7'], morgen: ['#3360b8', '#8fc4ee', '#ffe1ad'],
    abend: ['#1b2a66', '#e8784a', '#ffcf7a'], nacht: ['#050d1f', '#0f2350', '#1f3d74'],
  };
  const LAND = {
    // Frühling: frisches Hellgrün, blühende Bäume · Sommer: sattes Dunkelgrün · Herbst: warmes, leicht verblasstes Grün,
    // die BÄUME werden bunt (orange, rot, gelb) und Blätter liegen im Gras
    fruehling: { hill: '#6cc85e', ground: '#9be07a', leaf: ['#a6e07e', '#f7bfd2', '#8fd46a', '#fbd9e4'], dots: ['#fff', '#f7bfd2', '#fff3a0'], n: 28 },
    sommer: { hill: '#2c8c3a', ground: '#4caa38', leaf: ['#22803a', '#2e9a44', '#1f6e30'], dots: ['#f2b01e', '#e53935', '#fff'], n: 22 },
    herbst: { hill: '#5e8f3a', ground: '#86ad48', leaf: ['#e8701a', '#d35400', '#f2b01e', '#b23a12'] },
    winter: { hill: '#e6eef6', ground: '#f4f8fb', leaf: [] },
  };
  // Berghöhen je Gebietstyp (kleineres y = höher)
  const BIOME = {
    wald: [110, 150], schneewald: [70, 120], berge: [30, 90], gletscher: [15, 60], see: [90, 140], fluss: [100, 145],
    blumen: [120, 150], dorf: [100, 145], kueste: [130, 160], birken: [105, 145], alm: [80, 130], schlucht: [40, 80],
    fjord: [25, 70], moor: [120, 155], polar: [95, 140], vulkan: [125, 155], canyon: [125, 155], insel: [130, 160],
  };
  const rnd = seed => () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

  /* Bergkette: Grat mit Schultern & Sätteln, Schattenflanken rechts, Schnee folgt exakt dem Hang.
     Gibt (mit full=true) auch Punkte, Gipfel- und Sattel-Indizes zurück (für den Gletscher). */
  function mountainRange(X, pk, r, edgeY, col, snowLine, night, op = 1, full = false) {
    const pts = [[X, edgeY], ...pk, [X + RW, edgeY]];
    const P = [[X, edgeY]], peaks = [], saddles = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const seq = [[x1, y1]];
      if (i > 0 && i < pts.length - 2) seq.push([(x1 + x2) / 2 + (r() - .5) * 16, Math.min(165, Math.max(y1, y2) + 20 + r() * 26), 'saddle']);
      seq.push([x2, y2, i + 1 < pts.length - 1 ? 'peak' : 'edge']);
      for (let j = 0; j < seq.length - 1; j++) {
        const [ax, ay] = seq[j], [bx, by, kind] = seq[j + 1];
        [.3, .62].forEach(t => P.push([ax + (bx - ax) * t + (r() - .5) * 6, ay + (by - ay) * t + (r() - .5) * 8]));
        P.push([bx, by]);
        if (kind === 'peak') peaks.push(P.length - 1);
        if (kind === 'saddle') saddles.push(P.length - 1);
      }
    }
    const f = v => v.toFixed(1);
    let s = `<path d="M${P.map(p => f(p[0]) + ' ' + f(p[1])).join(' L')} V${H} H${X} Z" fill="${col}" opacity="${op}"/>`;
    // Schattenflanke rechts jedes Gipfels (bis zum nächsten Sattel)
    const dark = shade(col, .8);
    peaks.forEach(k => {
      const end = saddles.find(sd => sd > k) ?? P.length - 1;
      const face = P.slice(k, end + 1);
      // Flanke läuft schräg aus: vom Gipfel über einen Sporn nach unten, nicht senkrecht
      // Schattenflanke als Dreieck: Grat bis Sattel, dann zur Spornspitze unterhalb – keine senkrechten Streifen
      const [sx, sy] = face[face.length - 1];
      const tipY = Math.min(198, sy + 30), tipX = P[k][0] + (sx - P[k][0]) * .5;
      s += `<path d="M${face.map(p => f(p[0]) + ' ' + f(p[1])).join(' L')} L${f(tipX)} ${f(tipY)} Z" fill="${dark}" opacity="${op}"/>`;
    });
    // Schnee: entlang des Grats bis zur Tiefe d, unten unregelmäßige Schneegrenze mit Rinnen
    const walk = (k, dir, yT) => {
      for (let i = k; i + dir >= 0 && i + dir < P.length; i += dir) {
        const a = P[i], bb = P[i + dir];
        if (bb[1] >= yT) { const t = (yT - a[1]) / ((bb[1] - a[1]) || 1); return { idx: i, p: [a[0] + (bb[0] - a[0]) * t, yT] }; }
      }
      return { idx: dir < 0 ? 0 : P.length - 1, p: P[dir < 0 ? 0 : P.length - 1] };
    };
    peaks.forEach(k => {
      const [px, py] = P[k];
      if (py >= snowLine) return;
      const d = Math.min(snowLine - py, 34) + 4;
      const L = walk(k, -1, py + d), R = walk(k, 1, py + d);
      const ridge = P.slice(L.idx + 1, R.idx + 1);
      let jag = '';
      for (let i = 1; i <= 5; i++) {
        const t = i / 6, x = R.p[0] + (L.p[0] - R.p[0]) * t;
        jag += ` L${f(x)} ${f(py + d + (i % 2 ? 6 + r() * 6 : -2 + r() * 3))}`;
      }
      s += `<path d="M${f(L.p[0])} ${f(L.p[1])} L${ridge.map(p => f(p[0]) + ' ' + f(p[1])).join(' L')} L${f(R.p[0])} ${f(R.p[1])}${jag} Z" fill="${night ? '#c9d6e8' : '#fff'}" opacity="${op}"/>`;
      // Schattenseite des Schnees
      const rr = P.slice(k, R.idx + 1);
      s += `<path d="M${rr.map(p => f(p[0]) + ' ' + f(p[1])).join(' L')} L${f(R.p[0])} ${f(R.p[1])} L${f(px + 2)} ${f(py + d + 4)} Z" fill="${night ? '#9fb2cc' : '#d6e4f1'}" opacity="${op}"/>`;
    });
    return full ? { svg: s, P, peaks, saddles } : s;
  }

  // Talgletscher: Firnbecken im Sattel, Zunge mit Seiten- & Mittelmoräne, Spalten, Gletschertor
  function glacier(m, r, night) {
    const f = v => v.toFixed(1);
    const sd = m.saddles[1] ?? m.saddles[0];
    if (sd == null) return '';
    const [cx, y0] = m.P[sd], len = 174 - y0;
    if (len < 30) return '';
    // Firnmulde: unregelmäßiges Schneefeld im Sattel, aus dem der Gletscher fließt
    let s = `<g opacity="${night ? .85 : 1}">`
      + `<path d="M${f(cx - 40)} ${f(y0 + 7)} Q${f(cx - 34)} ${f(y0 - 5)} ${f(cx - 16)} ${f(y0 - 4)} Q${f(cx - 4)} ${f(y0 - 10)} ${f(cx + 12)} ${f(y0 - 5)} Q${f(cx + 32)} ${f(y0 - 7)} ${f(cx + 42)} ${f(y0 + 6)} Q${f(cx + 18)} ${f(y0 + 13)} ${f(cx)} ${f(y0 + 11)} Q${f(cx - 22)} ${f(y0 + 13)} ${f(cx - 40)} ${f(y0 + 7)} Z" fill="#eaf2f9"/>`
      + `<path d="M${f(cx - 30)} ${f(y0 + 8)} Q${f(cx)} ${f(y0 + 14)} ${f(cx + 32)} ${f(y0 + 7)}" stroke="#d3e5f2" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".7"/>`;
    s += tongue(cx, y0 + 4, cx + 4, 170, 34, 19, r, f);
    return s + '</g>';
  }
  // Gletscherzunge entlang einer S-förmigen Mittellinie; Breite nimmt zur Stirn hin ab.
  // Schichten: Schutt der Seitenmoränen, Eis mit bläulichen Rändern, Firn oben, Mittelmoräne, Spalten, Ogiven, runde Stirn mit Gletschertor.
  function tongue(x0, y0, x1, y1, w0, w1, r, f, small = false) {
    const bz = (t, a, b, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;
    const c1 = [x0 - (small ? 4 : 16), y0 + (y1 - y0) * .32], c2 = [x1 + (small ? 4 : 18), y0 + (y1 - y0) * .66];
    const N = 20, Mo = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, x = bz(t, x0, c1[0], c2[0], x1), y = bz(t, y0, c1[1], c2[1], y1);
      const t2 = Math.min(1, t + .02), dx = bz(t2, x0, c1[0], c2[0], x1) - x, dy = bz(t2, y0, c1[1], c2[1], y1) - y;
      const n = Math.hypot(dx, dy) || 1;
      // Rand leicht unregelmäßig, damit es nicht wie ein Band aussieht
      Mo.push([x, y, -dy / n, dx / n, (w0 + (w1 - w0) * t) * (1 + Math.sin(i * 1.3 + 1) * .035)]);
    }
    const P = (k, a = 0, b = N) => Mo.slice(a, b + 1).map(([x, y, nx, ny, w]) => [x + nx * w * k, y + ny * w * k]);
    const line = pts => pts.map(p => f(p[0]) + ' ' + f(p[1])).join(' L');
    const band = (k1, k2, a = 0, b = N) => `M${line(P(k1, a, b))} L${line(P(k2, a, b).reverse())} Z`;
    const [ex, ey, enx, eny, ew] = Mo[N], ux = eny, uy = -enx; // ux/uy: talwärts
    const ux0 = i => Mo[i][3], uy0 = i => -Mo[i][2];
    // runde Stirn: Bogen von rechts nach links um das Zungenende
    const lobe = `Q${f(ex + enx * ew * 1.05 + ux * ew * .55)} ${f(ey + eny * ew * 1.05 + uy * ew * .55)} ${f(ex + ux * ew * .62)} ${f(ey + uy * ew * .62)} Q${f(ex - enx * ew * 1.05 + ux * ew * .55)} ${f(ey - eny * ew * 1.05 + uy * ew * .55)} ${f(ex - enx * ew)} ${f(ey - eny * ew)}`;
    let s = '';
    // Seitenmoränen: Schuttbänder entlang der Ränder (unter dem Eis, etwas breiter)

    // Eiskörper
    s += `<path d="M${line(P(1))} ${lobe} L${line(P(-1).reverse())} Z" fill="url(#glacier)"/>`;
    // Seitenmoränen als lockerer Schutt entlang beider Ränder
    if (!small) [1.02, -1.02].forEach((k, j) => { s += `<path d="M${line(P(k, 3))}" stroke="#a69f97" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-dasharray="${j ? '5 2 2 3' : '4 3 6 2'}" opacity=".7"/>`
      + `<path d="M${line(P(k * 1.08, 5))}" stroke="#8d867f" stroke-width="1" fill="none" stroke-linecap="round" stroke-dasharray="1.5 4" opacity=".6"/>`; });
    // bläuliche Ränder, helle Mitte
    s += `<path d="${band(1, .7, 4)}" fill="#a8cde6" opacity=".3"/><path d="${band(-1, -.7, 4)}" fill="#a8cde6" opacity=".3"/>`;
    // Firnlinie: oben schneebedeckt (Verlauf im Eis), hier nur ein paar zarte Schneewellen
    const fl = Math.round(N * .36);
    for (let i = 2; i < fl; i += 3) { const [x, y, nx, ny, w] = Mo[i]; s += `<path d="M${f(x + nx * w * .7)} ${f(y + ny * w * .7)} Q${f(x + ux0(i) * 2)} ${f(y + uy0(i) * 2)} ${f(x - nx * w * .7)} ${f(y - ny * w * .7)}" stroke="#ffffff" stroke-width="2" fill="none" opacity=".55"/>`; }
    // Mittelmoräne: dunkler Schuttstreifen, beginnt unter der Firnlinie
    if (!small) s += `<path d="M${line(P(-.2, fl + 2, N - 1))}" stroke="#8a837c" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".45"/>`;
    // Spalten im steilen Mittelteil: kurze, talwärts gebogene Risse mit Schatten und Lichtkante
    const n = small ? 3 : 9;
    for (let k = 0; k < n; k++) {
      const i = fl + 1 + Math.floor(r() * (N * .42)), [x, y, nx, ny, w] = Mo[Math.min(N - 3, i)];
      const ka = -.75 + r() * 1.25, kb = Math.min(.8, ka + .14 + r() * .2);
      const ax = x + nx * w * ka, ay = y + ny * w * ka, bx = x + nx * w * kb, by = y + ny * w * kb, bend = 1.6 + r() * 1.4;
      const j = Math.min(N - 3, i), d = `M${f(ax)} ${f(ay)} Q${f((ax + bx) / 2 + ux0(j) * bend)} ${f((ay + by) / 2 + uy0(j) * bend)} ${f(bx)} ${f(by)}`;
      s += `<path d="${d}" stroke="#6f9fc6" stroke-width="${small ? .7 : .85}" fill="none" stroke-linecap="round" opacity=".75"/>`
        + `<path d="${d}" stroke="#ffffff" stroke-width=".5" fill="none" stroke-linecap="round" opacity=".7" transform="translate(${f(ux0(j) * .7)} ${f(uy0(j) * .7)})"/>`;
    }
    // Ogiven: zarte, talwärts gewölbte Bänder im unteren Teil
    if (!small) for (let i = N - 7; i <= N - 1; i += 2) {
      const [x, y, nx, ny, w] = Mo[i], ax = x + nx * w * .9, ay = y + ny * w * .9, bx = x - nx * w * .9, by = y - ny * w * .9;
      s += `<path d="M${f(ax)} ${f(ay)} Q${f(x + ux0(i) * w * .5)} ${f(y + uy0(i) * w * .5)} ${f(bx)} ${f(by)}" stroke="#9cc6e3" stroke-width="1.4" fill="none" opacity=".4"/>`;
    }
    // Gletscherstirn: blaue Eiswand mit Streifen, darunter das dunkle Gletschertor
    s += `<path d="M${f(ex + enx * ew)} ${f(ey + eny * ew)} ${lobe} Q${f(ex + ux * ew * .2)} ${f(ey + uy * ew * .2)} ${f(ex + enx * ew)} ${f(ey + eny * ew)} Z" fill="#7fbde3" opacity=".75"/>`;
    if (!small) {
      const gx = ex + ux * ew * .5, gy = ey + uy * ew * .5;
      s += `<path d="M${f(gx - 4)} ${f(gy + 2)} Q${f(gx - 4)} ${f(gy - 5)} ${f(gx)} ${f(gy - 5.5)} Q${f(gx + 4)} ${f(gy - 5)} ${f(gx + 4)} ${f(gy + 2)} Z" fill="#244d70"/>`;
      // Endmoräne: lose Steine rund um die Stirn
      for (let k = 0; k < 9; k++) {
        const a = (k / 8 - .5) * 2.6, rr = ew * (1.05 + r() * .25);
        const px = ex + enx * Math.sin(a) * rr + ux * Math.cos(a) * rr * .7, py = ey + eny * Math.sin(a) * rr + uy * Math.cos(a) * rr * .7;
        s += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(1.2 + r() * 1.2)}" ry="${f(.8 + r() * .6)}" fill="${r() < .5 ? '#8c8680' : '#a39d95'}"/>`;
      }
    }
    return s;
  }

  // Gemeinsame Bausteine für Wasser im Hintergrund (Küste, Polar, Insel, Vulkan)
  const seaBand = (X, winter) => `<path d="M${X} 166 H${X + RW} V216 H${X} Z" fill="${winter ? '#9fd0ee' : DWATER}"/>
    <path d="M${X + 20} 180 q12 -4 24 0 M${X + 120} 192 q12 -4 24 0 M${X + 220} 178 q12 -4 24 0 M${X + 300} 198 q12 -4 24 0" stroke="#fff" stroke-width="1.8" fill="none" opacity=".75"/>`;
  const creek = (d, w, winter) => `<path d="${d}" stroke="${winter ? '#b8d4e6' : '#2a9bd0'}" stroke-width="${w + 3}" fill="none" stroke-linecap="round" opacity=".55"/><path d="${d}" stroke="${winter ? '#d4e9f6' : WATER}" stroke-width="${w}" fill="none" stroke-linecap="round"/>
    <path d="${d}" stroke="#b8ecff" stroke-width="${Math.max(1.5, w * .35)}" fill="none" stroke-linecap="round" opacity=".55" transform="translate(-1 -1)"/>
    <path d="${d}" stroke="#fff" stroke-width="${w > 10 ? 2 : 1.4}" fill="none" stroke-dasharray="5 10" opacity=".85"/>`;

  /* ---------- Eigenheiten einzelner Gebiete ----------
     Gebiete mit demselben Landschaftstyp sollen trotzdem unverwechselbar sein. Pro Gebiets-ID (nie Positionen!):
       sky/back/mid/front/glow: wird zusätzlich gezeichnet (ctx wie bei den Editionen, dazu ctx.reg, ctx.lvl, ctx.rs = eigener Zufall)
       replace: { back/mid/… } ersetzt den Teil des Landschaftstyps einer Edition
       heights: [hoch, tief] der Berge · hill/ground: Farben · river(ctx, breite): eigener Fluss
       noGlacier, noLake, noHouses, noTrees, noFirs: Standard-Teile weglassen
     Je besonderer ein Gebiet (4. Wert in REGIONS), desto prächtiger: ctx.lvl 0 (normal) bis 3 (die teuersten). */
  const f1 = v => (+v).toFixed(1);
  const pline = pts => pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join(' L');
  // Riesengipfel mit Absätzen, Schattenflanke und Schneekappe
  function bigPeak(cx, top, half, base, col, night, snowD, rs) {
    const y = t => top + (base - top) * t;
    const Lp = [[cx - half, base], [cx - half * .72, y(.64)], [cx - half * .55, y(.56)], [cx - half * .32, y(.3)], [cx - half * .13, y(.13)], [cx, top]];
    const Rp = [[cx, top], [cx + half * .15, y(.14)], [cx + half * .27, y(.25)], [cx + half * .44, y(.37)], [cx + half * .7, y(.66)], [cx + half, base]];
    let s = `<path d="M${pline([...Lp, ...Rp.slice(1)])} Z" fill="${col}"/>`;
    s += `<path d="M${pline(Rp)} L${f1(cx + half * .08)} ${base} Z" fill="${shade(col, .78)}"/>`;
    if (snowD <= 0) return s;
    const sy = top + snowD;
    const cross = pts => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        if ((ay - sy) * (by - sy) <= 0 && ay !== by) return ax + (bx - ax) * (sy - ay) / (by - ay);
      }
      return cx;
    };
    const xl = cross(Lp), xr = cross(Rp);
    let jag = '';
    for (let i = 1; i < 9; i++) jag += ` L${f1(xr + (xl - xr) * i / 9)} ${f1(sy + (i % 2 ? 7 + rs() * 12 : -3))}`;
    s += `<path d="M${pline([[xl, sy], ...Lp.filter(p => p[1] < sy), ...Rp.slice(1).filter(p => p[1] < sy), [xr, sy]])}${jag} Z" fill="${night ? '#c9d6e8' : '#fff'}"/>`;
    s += `<path d="M${pline([[cx, top], ...Rp.slice(1).filter(p => p[1] < sy), [xr, sy]])} L${f1(cx + 5)} ${f1(sy + 8)} Z" fill="${night ? '#9fb2cc' : '#d6e4f1'}"/>`;
    return s;
  }
  const puff = (x, y, k = 1, op = .95, col = '#fff') => `<g opacity="${op}" fill="${col}"><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(30 * k)}" ry="${f1(8 * k)}"/><circle cx="${f1(x - 13 * k)}" cy="${f1(y - 4 * k)}" r="${f1(9 * k)}"/><circle cx="${f1(x + 4 * k)}" cy="${f1(y - 8 * k)}" r="${f1(12 * k)}"/><circle cx="${f1(x + 19 * k)}" cy="${f1(y - 2 * k)}" r="${f1(7.5 * k)}"/></g>`;
  // Wimpel-/Gebetsfahnenkette zwischen zwei Punkten
  function flagLine(x1, y1, x2, y2, n, cols, sag = 6) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + sag;
    let s = `<path d="M${f1(x1)} ${f1(y1)} Q${f1(mx)} ${f1(my)} ${f1(x2)} ${f1(y2)}" stroke="#6f5a48" stroke-width=".7" fill="none"/>`;
    for (let i = 1; i < n; i++) {
      const t = i / n, x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * mx + t * t * x2, y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * my + t * t * y2;
      s += `<path d="M${f1(x - 2)} ${f1(y)} h4 l-2 5 Z" fill="${cols[i % cols.length]}"/>`;
    }
    return s;
  }
  const PRAYER = ['#1e88e5', '#ffffff', '#e53935', '#2e9e44', '#f2b01e'];
  // Bach/Fluss in beliebiger Farbe, mit Uferkante und Glanzstrichen
  const stream = (d, w, col, hi = '#fff', dash = '5 10') => `<path d="${d}" stroke="${shade(col, .82)}" stroke-width="${w + 3}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round"/>
    <path d="${d}" stroke="${hi}" stroke-width="${w > 10 ? 2 : 1.4}" fill="none" stroke-dasharray="${dash}" opacity=".85"/>`;
  const RIVER = X => `M${X + 150} 172 Q${X + 290} 192 ${X + 210} 216 T${X + 330} ${H}`;
  const sparkle = (x, y, k = 1, col = '#fff', op = 1) => `<path d="M${f1(x)} ${f1(y - 4 * k)} L${f1(x + k)} ${f1(y - k)} L${f1(x + 4 * k)} ${f1(y)} L${f1(x + k)} ${f1(y + k)} L${f1(x)} ${f1(y + 4 * k)} L${f1(x - k)} ${f1(y + k)} L${f1(x - 4 * k)} ${f1(y)} L${f1(x - k)} ${f1(y - k)} Z" fill="${col}" opacity="${op}"/>`;
  const edelweiss = (x, y, k = 1) => {
    let p = '';
    for (let i = 0; i < 8; i++) p += `<ellipse cx="${f1(x)}" cy="${f1(y - 3.2 * k)}" rx="${f1(1.1 * k)}" ry="${f1(3.2 * k)}" fill="#f7f7f2" stroke="#d8dccf" stroke-width=".4" transform="rotate(${i * 45} ${f1(x)} ${f1(y)})"/>`;
    return p + `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(1.6 * k)}" fill="#e8d36a"/>`;
  };
  const tent = (x, y, k, col) => `<path d="M${f1(x - 10 * k)} ${f1(y)} L${f1(x)} ${f1(y - 11 * k)} L${f1(x + 10 * k)} ${f1(y)} Z" fill="${col}"/><path d="M${f1(x)} ${f1(y - 11 * k)} L${f1(x + 10 * k)} ${f1(y)} L${f1(x + 2 * k)} ${f1(y)} Z" fill="${shade(col, .8)}"/><path d="M${f1(x - 2 * k)} ${f1(y)} L${f1(x)} ${f1(y - 5 * k)} L${f1(x + 2 * k)} ${f1(y)} Z" fill="#3a2a20"/>`;
  const gams = (x, y, k = 1, flip = false) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${flip ? -k : k} ${k})"><ellipse cx="0" cy="-8" rx="7" ry="4" fill="#6b4a32"/><path d="M-5 -5 v6 M-2 -5 v6 M3 -5 v6 M5.5 -5 v6" stroke="#4a3222" stroke-width="1.4"/><path d="M5 -10 l4 -5 l3 1 l-1 3 l-4 2 Z" fill="#6b4a32"/><path d="M9 -15 q0 -4 -2 -5 M10.5 -14.5 q.5 -4 -1 -5.5" stroke="#1f1712" stroke-width=".9" fill="none"/><path d="M8 -13 l3 1" stroke="#f2efe6" stroke-width="1"/></g>`;
  const sheep = (x, y, k = 1, flip = false) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${flip ? -k : k} ${k})"><path d="M-4 -1 v4 M3 -1 v4" stroke="#3d3a38" stroke-width="1.5"/><circle cx="-5" cy="-5" r="4" fill="#f7f4ee"/><circle cx="0" cy="-7" r="4.6" fill="#fbf9f4"/><circle cx="4" cy="-5" r="4" fill="#f2eee6"/><circle cx="0" cy="-3" r="4" fill="#f4f0ea"/><ellipse cx="8" cy="-6" rx="2.6" ry="2" fill="#3d3a38"/></g>`;
  const peakOf = (ctx, k) => {
    const m = ctx.main;
    if (!m || !m.peaks.length) return [ctx.X + 180, 60];
    const ps = m.peaks.map(i => m.P[i]);
    return k === 'top' ? ps.reduce((a, b) => (b[1] < a[1] ? b : a)) : ps[Math.min(k, ps.length - 1)];
  };
  const starShape = (x, y, k, col) => { let p = ''; for (let i = 0; i < 5; i++) p += `<ellipse cx="0" cy="${f1(-3.4 * k)}" rx="${f1(1.6 * k)}" ry="${f1(3.6 * k)}" fill="${col}" transform="rotate(${i * 72})"/>`; return `<g transform="translate(${f1(x)} ${f1(y)})">${p}<circle r="${f1(1.6 * k)}" fill="${shade(col, 1.2)}"/></g>`; };

  const SIG = {
    // ★★★ Gipfel der Welt: ein einziger Riese über allem, Wolken unter dem Gipfel, Gebetsfahnen, Basislager
    gipfelderwelt: { noGlacier: true, heights: [95, 130],
      sky: ({ X, night }) => [70, 52, 36, 22].map((rr, i) => `<circle cx="${X + 182}" cy="34" r="${rr}" fill="${night ? '#fff6c8' : '#ffe9b8'}" opacity="${night ? .05 : .1 + i * .04}"/>`).join(''),
      back: ({ X, night, rs }) => bigPeak(X + 46, 104, 70, 178, night ? COL.farNight : '#86a0c4', night, 16, rs) + bigPeak(X + 326, 108, 64, 178, night ? COL.farNight : '#86a0c4', night, 14, rs)
        + bigPeak(X + 182, 30, 150, 178, night ? COL.mountNight : '#5a76a0', night, 54, rs)
        + `<path d="M${X + 182} 30 V16" stroke="#6f5a48" stroke-width="1.2"/>` + flagLine(X + 182, 17, X + 134, 50, 8, PRAYER, 3) + flagLine(X + 182, 17, X + 226, 46, 7, PRAYER, 3)
        + sparkle(X + 182, 12, 1.4, '#ffd23f')
        + puff(X + 52, 150, 1.1, night ? .45 : .9) + puff(X + 300, 146, 1.2, night ? .45 : .9) + puff(X + 120, 158, .8, night ? .4 : .85),
      mid: ({ X }) => tent(X + 70, 196, 1.3, '#e8701a') + tent(X + 98, 198, 1.1, '#f2b01e') + tent(X + 300, 197, 1.2, '#e53935')
        + flagLine(X + 58, 182, X + 116, 184, 7, PRAYER, 3) + `<path d="M${X + 58} 196 V182 M${X + 116} 198 V184" stroke="#6f5a48" stroke-width="1"/>`,
      glow: ({ X, night }) => night ? `<circle cx="${X + 78}" cy="192" r="10" fill="#ffd27a" opacity=".25"/><circle cx="${X + 306}" cy="192" r="9" fill="#ffd27a" opacity=".22"/>` : '' },

    // ★★★ Gämsenpass: zwei Gipfel, dazwischen die Passstraße in Kehren, Passhütte mit Fahne, Gämsen auf den Felsen
    gaemsenpass: { noGlacier: true, heights: [60, 100],
      back: ({ X, night, rs }) => bigPeak(X + 66, 30, 100, 178, night ? COL.mountNight : '#6f88ab', night, 34, rs) + bigPeak(X + 296, 22, 104, 178, night ? COL.mountNight : '#6a83a6', night, 38, rs)
        + `<path d="M${X + 140} 178 L${X + 166} 110 Q${X + 182} 98 ${X + 198} 110 L${X + 226} 178 Z" fill="${night ? '#405374' : '#8ea3be'}"/>`
        + `<path d="M${X + 152} 178 L${X + 212} 166 L${X + 158} 152 L${X + 204} 140 L${X + 168} 128 L${X + 194} 118 L${X + 182} 108" stroke="#e9dcc4" stroke-width="3" fill="none" stroke-linejoin="round"/>`
        + `<g transform="translate(${X + 182} 108)"><rect x="-9" y="-10" width="18" height="10" fill="#a0784f"/><path d="M-11 -10 L0 -18 L11 -10 Z" fill="#b23a12"/><rect x="-2" y="-6" width="4" height="6" fill="#5a3a22"/><path d="M13 0 V-22" stroke="#5a4a3a" stroke-width="1"/><path d="M13 -22 h9 v3 h-9 Z" fill="#e53935"/><path d="M13 -19 h9 v3 h-9 Z" fill="#fff"/></g>`,
      mid: ({ X }) => `<path d="M${X + 20} 196 q12 -22 30 -18 q10 -6 18 6 q4 8 -2 12 Z" fill="${DSTONE}"/><path d="M${X + 262} 194 q10 -26 34 -20 q14 0 16 18 Z" fill="#8a96a3"/>`
        + gams(X + 44, 182, 1.1) + gams(X + 290, 176, 1.2, true) + gams(X + 312, 180, .9),
      front: ({ X }) => `<g transform="translate(${X + 330} 232)"><path d="M0 0 V-18" stroke="#5a4a3a" stroke-width="2"/><rect x="-14" y="-27" width="28" height="11" rx="2" fill="#f2b01e"/><text x="0" y="-19.4" font-size="5.6" font-weight="800" font-family="sans-serif" text-anchor="middle" fill="#3a2a10">PASS 2463</text></g>` },

    // ★★ Edelweißgipfel: ein felsiger Einzelgipfel mit Gipfelkreuz, grüne Almhänge, überall Edelweiß
    edelweissgipfel: { noGlacier: true, heights: [80, 120], hill: '#5aa851',
      back: ({ X, night, rs }) => bigPeak(X + 200, 34, 124, 178, night ? '#3c4a5e' : '#8d8f94', night, 18, rs)
        + `<path d="M${X + 200} 34 V14 M${X + 193} 20 H${X + 207}" stroke="${night ? '#d8c8a8' : '#7a5236'}" stroke-width="2.2" stroke-linecap="round"/>`
        + `<path d="M${X + 60} 178 Q${X + 120} 150 ${X + 170} 146 Q${X + 220} 140 ${X + 260} 152 Q${X + 300} 160 ${X + 340} 178 Z" fill="${night ? '#2f4a36' : '#5f9e4c'}"/>`,
      mid: ({ X, winter }) => `<g transform="translate(${X + 96} 190)"><rect x="-13" y="-12" width="26" height="12" fill="#a0784f"/><path d="M-16 -12 L0 -22 L16 -12 Z" fill="${winter ? '#f4f8fb' : '#7a5236'}"/><rect x="-8" y="-9" width="5" height="5" fill="#ffe08a"/><path d="M6 -16 v-6" stroke="#6f6f6f" stroke-width="2"/></g>`,
      front: ({ X, winter, rs }) => { if (winter) return ''; let s = ''; for (let i = 0; i < 22; i++) s += edelweiss(X + 10 + rs() * 340, 214 + rs() * 44, .9 + rs() * .5); return s; } },

    // ★★ Sternenberg: Sternwarte mit Kuppel auf dem höchsten Gipfel, Sterne auch tagsüber zart sichtbar
    sternenberg: {
      sky: ({ X, night, rs }) => {
        let s = '';
        for (let i = 0; i < 9; i++) s += sparkle(X + 20 + rs() * 320, 10 + rs() * 70, .6 + rs() * .8, '#fff', night ? .95 : .55);
        return s + `<path d="M${X + 250} 20 L${X + 300} 44" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="${night ? .8 : .45}"/>`;
      },
      back: ctx => { const [px, py] = peakOf(ctx, 'top'); return `<g transform="translate(${f1(px)} ${f1(py + 4)})"><rect x="-11" y="-10" width="22" height="10" fill="#e9eef5"/><path d="M-12 -10 A12 12 0 0 1 12 -10 Z" fill="#f6f8fb" stroke="#b8c4d4" stroke-width=".8"/><path d="M-1 -21 l6 -1 l-2 11 h-4 Z" fill="#2a3550"/><path d="M2 -18 l10 -8" stroke="#5a6680" stroke-width="2.2" stroke-linecap="round"/><rect x="-4" y="-6" width="4" height="6" fill="#5a6680"/></g>`; },
      glow: ctx => { const [px, py] = peakOf(ctx, 'top'); return ctx.night ? `<circle cx="${f1(px)}" cy="${f1(py - 4)}" r="14" fill="#ffe8a8" opacity=".25"/>` : ''; } },

    // ★★ Wolkenberg: Gipfel ragen aus einem Wolkenmeer, eine Seilbahn schwebt darüber
    wolkenberg: { heights: [20, 70],
      back: ({ X, night, rs }) => {
        let s = '';
        const op = night ? .55 : .96;
        for (let x = X - 10; x < X + RW + 20; x += 34) s += puff(x, 130 + rs() * 12, 1.2 + rs() * .5, op);
        for (let x = X + 10; x < X + RW; x += 46) s += puff(x, 114 + rs() * 8, .9 + rs() * .4, op * .9);
        return s + `<path d="M${X + 20} 60 Q${X + 180} 92 ${X + 340} 46" stroke="#3d4652" stroke-width="1" fill="none"/>`
          + `<g transform="translate(${X + 196} 79)"><path d="M0 -6 V0" stroke="#3d4652" stroke-width="1"/><rect x="-8" y="0" width="16" height="12" rx="3" fill="#e53935"/><rect x="-6" y="2" width="5" height="5" rx="1" fill="#cfe8f8"/><rect x="1" y="2" width="5" height="5" rx="1" fill="#cfe8f8"/></g>`;
      } },

    // Seenplatte: viele kleine Seen mit Inselchen und Kanu
    seenplatte: { noLake: true,
      mid: ({ X, winter }) => {
        const w = winter ? '#d4e9f6' : DWATER;
        return [[74, 192, 64, 12], [206, 188, 52, 10], [306, 198, 54, 11]].map(([dx, y, rx, ry]) => `<ellipse cx="${X + dx}" cy="${y}" rx="${rx}" ry="${ry}" fill="${w}"/><path d="M${X + dx - 18} ${y} q8 -2 16 0" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>`).join('')
          + `<ellipse cx="${X + 210}" cy="188" rx="11" ry="3" fill="${winter ? '#f4f8fb' : '#5fae4f'}"/>${fir(X + 210, 188, .4, winter)}`
          + (winter ? '' : `<path d="M${X + 286} 198 q14 4 28 0 l-3 3 h-22 Z" fill="#c4632a"/><path d="M${X + 300} 198 v-5" stroke="#3a2a20" stroke-width="1"/>`);
      } },

    // Kiesbank: helle Kiesinsel im See, Ruderboot, viele runde Kiesel
    kiesbank: {
      shore: ({ X, rs }) => {
        let s = `<path d="M${X + 120} 192 Q${X + 180} 180 ${X + 250} 190 Q${X + 190} 199 ${X + 120} 192 Z" fill="#d8cdb6"/>`;
        for (let i = 0; i < 26; i++) s += `<ellipse cx="${f1(X + 132 + rs() * 112)}" cy="${f1(187 + rs() * 6)}" rx="${f1(1.4 + rs() * 1.6)}" ry="1.1" fill="${['#b8ad98', '#9aa6b2', '#c9bfa8'][i % 3]}"/>`;
        return s + `<path d="M${X + 60} 192 q16 5 32 0 l-4 4 h-24 Z" fill="#e53935"/><path d="M${X + 70} 190 l-10 -6 M${X + 82} 190 l10 -6" stroke="#a0784f" stroke-width="1"/>`;
      },
      front: ({ X, rs }) => { let s = ''; for (let i = 0; i < 20; i++) s += `<ellipse cx="${f1(X + rs() * 360)}" cy="${f1(218 + rs() * 40)}" rx="${f1(2 + rs() * 2.5)}" ry="${f1(1.3 + rs())}" fill="${['#b8ad98', '#9aa6b2', '#d0c6b0'][i % 3]}"/>`; return s; } },

    // Mondtal: großer Sichelmond (auch am Tag blass), silberblauer Fluss mit Mondglanz
    mondtal: {
      sky: ({ X, night }) => `${night ? `<circle cx="${X + 92}" cy="48" r="46" fill="#fff6d8" opacity=".08"/>` : ''}<path d="M${X + 104} 24 A26 26 0 1 0 ${X + 118} 66 A22 22 0 1 1 ${X + 104} 24 Z" fill="#fff6d8" opacity="${night ? 1 : .75}"/>`,
      river: ({ X, winter }, w) => stream(RIVER(X), w, winter ? '#d4e9f6' : '#8fb0de', '#fff8d8', '2 7'),
      glow: ({ X, night }) => night ? `<ellipse cx="${X + 250}" cy="206" rx="20" ry="3" fill="#fff6d8" opacity=".5"/>` : '' },

    // ★★ Schokoladental: Schokoladenfluss, kleine Schokoladenfabrik, Kakaobäume
    schokoladental: {
      river: ({ X }, w) => stream(RIVER(X), w + 2, '#6b3f26', '#e8cfa8', '8 9'),
      mid: ({ X, night }) => `<g transform="translate(${X + 84} 194)"><rect x="-26" y="-22" width="52" height="22" fill="#b5653a"/><path d="M-28 -22 L-14 -32 L0 -22 L14 -32 L28 -22 Z" fill="#7a3f22"/><rect x="16" y="-44" width="7" height="18" fill="#7a3f22"/>
          ${[-18, -6, 6].map(x => `<rect x="${x}" y="-16" width="8" height="7" rx="1" fill="${night ? '#ffd27a' : '#ffe8c0'}"/>`).join('')}<rect x="-24" y="-8" width="20" height="7" rx="1" fill="#4a2a18"/><path d="M-20 -8 v7 M-15 -8 v7 M-10 -8 v7 M-24 -4.5 h20" stroke="#6b3f26" stroke-width=".7"/></g>
          <g class="smoke"><circle cx="${X + 104}" cy="142" r="5" fill="#e3e8ef" opacity=".7"/><circle cx="${X + 110}" cy="132" r="7" fill="#e3e8ef" opacity=".5"/></g>`
        + [[30, 188], [146, 186], [196, 190]].map(([dx, y]) => `<g transform="translate(${X + dx} ${y})">${trunk(14, 4, '#6b4a32')}${crown(0, -20, 9, '#3f8a3a')}<ellipse cx="-4" cy="-13" rx="2" ry="3.4" fill="#d98a2b"/><ellipse cx="4" cy="-12" rx="2" ry="3.4" fill="#b5653a"/></g>`).join(''),
      front: ({ X }) => [[40, 236], [300, 250], [120, 256]].map(([dx, y]) => `<g transform="translate(${X + dx} ${y}) rotate(-12)"><rect x="-6" y="-4" width="12" height="7" rx="1" fill="#5a321e"/><path d="M-2 -4 v7 M2 -4 v7 M-6 -.5 h12" stroke="#7a4a2e" stroke-width=".7"/><path d="M2 -4 h4 v7 h-4 Z" fill="#c9d3e0"/></g>`).join('') },

    // Otterbach: schmaler Bach mit Trittsteinen, Biberdamm aus Stämmen, Schilf und Seerosen
    otterbach: {
      river: ({ X, winter }) => {
        const d = `M${X + 60} 172 Q${X + 30} 196 ${X + 120} 206 T${X + 200} 236 T${X + 300} ${H}`;
        return stream(d, 11, winter ? '#d4e9f6' : '#5cc3e6')
          + [[112, 205], [124, 209], [136, 213]].map(([dx, y]) => `<ellipse cx="${X + dx}" cy="${y}" rx="5" ry="2.6" fill="#9aa6b2"/>`).join('')
          + `<g transform="translate(${X + 196} 234) rotate(18)"><rect x="-16" y="-3" width="32" height="5" rx="2.5" fill="#8a5a3c"/><rect x="-12" y="-7" width="26" height="4.6" rx="2.3" fill="#a0784f"/><circle cx="16" cy="-.5" r="2.4" fill="#d8b892"/></g>`
          + (winter ? '' : `<ellipse cx="${X + 258}" cy="248" rx="5" ry="2" fill="#2e9e44"/><circle cx="${X + 260}" cy="247" r="1.8" fill="#fff"/>`);
      },
      front: ({ X }) => `<path d="M${X + 30} 222 v-16 M${X + 34} 222 v-20 M${X + 38} 222 v-14 M${X + 320} 244 v-18 M${X + 324} 244 v-22" stroke="#5a7a3a" stroke-width="1.6"/><ellipse cx="${X + 34}" cy="203" rx="1.6" ry="4" fill="#7a5236"/><ellipse cx="${X + 324}" cy="223" rx="1.6" ry="4" fill="#7a5236"/>` },

    // Silberfluss: breiter, silbern glitzernder Fluss, Birken am Ufer
    silberfluss: {
      river: ({ X, rs }, w) => {
        const d = `M${X + 120} 172 Q${X + 330} 196 ${X + 180} 220 T${X + 300} ${H}`;
        let s = stream(d, w + 6, '#c9d8e8', '#ffffff', '3 6');
        for (let i = 0; i < 8; i++) s += sparkle(X + 150 + rs() * 150, 190 + rs() * 60, .7);
        return s;
      },
      mid: ({ X, winter, c }) => [60, 92, 300].map((dx, i) => `<g transform="translate(${X + dx} ${186 + i})"><rect x="-2" y="-34" width="4" height="34" fill="#f4f4f2"/><path d="M-2 -26 h2 M0 -16 h2" stroke="#3d4652" stroke-width="1.4"/>${winter ? '' : `<ellipse cx="0" cy="-40" rx="10" ry="14" fill="${c.sea === 'herbst' ? '#f2b01e' : '#9fd07a'}"/>`}</g>`).join('') },

    // Apfelgarten: Reihen voller Apfelbäume, Leiter und Apfelkorb
    apfelgarten: { noTrees: true,
      mid: ({ X, winter, c }) => {
        const leafC = c.sea === 'herbst' ? '#c9a23a' : c.sea === 'fruehling' ? '#8fd06a' : '#4caf50', fruit = c.sea === 'fruehling' ? '#fbe0ea' : '#e53935';
        let s = '';
        for (let x = X + 20, i = 0; x < X + RW; x += 46, i++) s += `<g transform="translate(${x} 190) scale(.85)">${trunk(16, 6, DWOOD)}${winter ? '' : canopy(0, -26, 16, 12, leafC, 500 + i * 7, 8) + dots(600 + i * 7, 7, fruit, 1.8, 0, -26, 13, 9)}</g>`;
        return s;
      },
      front: ({ X }) => `<path d="M${X + 300} 252 L${X + 316} 206 M${X + 312} 252 L${X + 326} 208" stroke="#a0784f" stroke-width="2"/>${[216, 226, 236, 246].map(y => `<path d="M${f1(X + 302 + (252 - y) * .33)} ${y} h11" stroke="#a0784f" stroke-width="1.6"/>`).join('')}
        <g transform="translate(${X + 70} 252)"><path d="M-10 -8 h20 l-3 8 h-14 Z" fill="#c49a62"/><path d="M-10 -8 Q0 -18 10 -8" stroke="#a0784f" stroke-width="1.4" fill="none"/>${[-5, 0, 5, -2.5, 2.5].map((x, i) => `<circle cx="${x}" cy="${i < 3 ? -9 : -12}" r="2.6" fill="${i % 2 ? '#f2b01e' : '#e53935'}"/>`).join('')}</g>` },

    // Kastanienallee: Allee aus großen Kastanienbäumen, Bank, Kastanien am Boden
    kastanienallee: { noTrees: true, noHouses: true,
      mid: ({ X, winter, c }) => {
        const col = c.sea === 'herbst' ? '#d98a2b' : c.sea === 'fruehling' ? '#6cc24a' : '#3f8a3a';
        let s = '';
        [[30, 198, 1.1], [100, 192, .9], [160, 190, .78], [210, 190, .78], [270, 192, .9], [336, 198, 1.1]].forEach(([dx, y, k]) => {
          s += `<g transform="translate(${X + dx} ${y}) scale(${k})">${trunk(30, 8, '#6b4a32')}${winter ? '' : canopy(0, -44, 24, 20, col, dx + 7, 11) + (c.sea === 'fruehling' ? dots(dx + 3, 8, '#fff', 1.6, 0, -46, 18, 14) : '')}</g>`;
        });
        return s + `<g transform="translate(${X + 64} 206)"><rect x="-10" y="-6" width="20" height="2.6" fill="#a0784f"/><rect x="-10" y="-10" width="20" height="2" fill="#a0784f"/><path d="M-8 -3.4 v4 M8 -3.4 v4" stroke="#3d4652" stroke-width="1.4"/></g>`;
      },
      front: ({ X, winter, rs }) => {
        if (winter) return '';
        let s = '';
        for (let i = 0; i < 9; i++) { const x = X + rs() * 360, y = 222 + rs() * 34; s += `<circle cx="${f1(x)}" cy="${f1(y)}" r="2.4" fill="#7a3f22"/><circle cx="${f1(x - .8)}" cy="${f1(y - .8)}" r=".8" fill="#c98a5a"/>`; }
        return s;
      } },

    // Bücherdorf: Häuser wie aufgestellte Bücher, Bücherstapel, Lesebank
    buecherdorf: { noHouses: true,
      mid: ({ X, night }) => [[90, '#1d3f9e', 34], [118, '#b23a12', 40], [142, '#00897b', 30], [250, '#f2b01e', 38], [276, '#5e3a8a', 32]].map(([dx, col, h]) => `<g transform="translate(${X + dx} 196)"><rect x="-11" y="${-h}" width="22" height="${h}" rx="2" fill="${col}"/><path d="M-11 ${-h + 5} h22 M-11 -5 h22" stroke="#f2e2b0" stroke-width="1.6"/><rect x="-6" y="${-h + 10}" width="12" height="7" rx="1" fill="#f2e2b0"/><rect x="-3" y="-12" width="6" height="7" rx="3" fill="${night ? '#ffd27a' : '#fff4d0'}"/><path d="M-13 ${-h} L0 ${-h - 10} L13 ${-h} Z" fill="${shade(col, .75)}"/></g>`).join(''),
      front: ({ X }) => `<g transform="translate(${X + 40} 250)">${books(0, 0, 6)}</g><g transform="translate(${X + 330} 246)">${books(0, 0, 4)}</g><g transform="translate(${X + 200} 226)"><rect x="-12" y="-6" width="24" height="2.6" fill="#a0784f"/><path d="M-10 -3.4 v4 M10 -3.4 v4" stroke="#7a5236" stroke-width="1.4"/><path d="M-4 -6 l4 -3 l4 3" stroke="#e53935" stroke-width="2" fill="none"/></g>` },

    // Leuchtturmbucht: rot-weißer Leuchtturm auf Felsen, nachts mit Lichtkegel
    leuchtturmbucht: {
      shore: ({ X }) => `<path d="M${X + 250} 216 q4 -30 34 -36 q30 -2 40 20 q6 10 0 16 Z" fill="#7d8894"/><path d="M${X + 270} 196 q10 -12 26 -12" stroke="#9aa6b2" stroke-width="2" fill="none"/>
        <g transform="translate(${X + 292} 184)"><path d="M-9 0 L-6 -58 H6 L9 0 Z" fill="#fff"/>${[[-4, -14], [-24, -34], [-44, -54]].map(([y0, y1]) => { const w0 = 9 - (-y0) * 3 / 58, w1 = 9 - (-y1) * 3 / 58; return `<path d="M${f1(-w0)} ${y0} L${f1(-w1)} ${y1} H${f1(w1)} L${f1(w0)} ${y0} Z" fill="#e53935"/>`; }).join('')}
          <rect x="-8" y="-62" width="16" height="4" fill="#3d4652"/><rect x="-5" y="-72" width="10" height="10" fill="#ffe08a"/><path d="M-7 -72 L0 -80 L7 -72 Z" fill="#e53935"/><rect x="-2" y="-8" width="4" height="8" fill="#3d4652"/></g>`,
      glow: ({ X, night }) => night ? `<path d="M${X + 292} 117 L${X + 140} 94 L${X + 140} 134 Z" fill="#fff6c0" opacity=".22"/><circle cx="${X + 292}" cy="117" r="12" fill="#fff6c0" opacity=".45"/>` : '' },

    // Gezeitenküste: Watt mit Prielen und Rippeln, Seesterne und Muscheln
    gezeitenkueste: {
      shore: ({ X, winter }) => `<path d="M${X} 204 Q${X + 180} 196 ${X + RW} 204 V218 H${X} Z" fill="${winter ? '#e6eef4' : '#d9c9a3'}"/>
        <path d="M${X + 20} 210 q10 -2 20 0 M${X + 60} 212 q10 -2 20 0 M${X + 150} 208 q10 -2 20 0 M${X + 230} 211 q10 -2 20 0 M${X + 300} 209 q10 -2 20 0" stroke="#b8a37a" stroke-width="1" fill="none"/>
        <path d="M${X + 100} 206 Q${X + 140} 214 ${X + 190} 208 T${X + 270} 212" stroke="${winter ? '#c4dcec' : '#7fc6e4'}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
      front: ({ X }) => starShape(X + 60, 236, 1, '#e8701a') + starShape(X + 250, 250, 1.1, '#e53935') + starShape(X + 320, 228, .9, '#f2b01e')
        + `<g transform="translate(${X + 150} 248)"><path d="M-5 0 Q0 -9 5 0 Z" fill="#f6c99a"/><path d="M0 0 L-3 -5 M0 0 L0 -6.5 M0 0 L3 -5" stroke="#c98a5a" stroke-width=".8"/></g>` },

    // Hochplateau: Tafelberg mit flacher grüner Hochfläche und Steinmann
    hochplateau: { heights: [95, 130],
      back: ({ X, night, winter }) => `<path d="M${X + 60} 178 L${X + 92} 96 Q${X + 96} 90 ${X + 104} 90 H${X + 262} Q${X + 270} 90 ${X + 274} 96 L${X + 306} 178 Z" fill="${night ? '#4a5a72' : '#8a7a6a'}"/>
        <path d="M${X + 183} 90 H${X + 262} Q${X + 270} 90 ${X + 274} 96 L${X + 306} 178 H${X + 220} Z" fill="${night ? '#3a4a60' : '#6f6254'}"/>
        <path d="M${X + 90} 100 Q${X + 180} 86 ${X + 278} 100 L${X + 272} 91 Q${X + 180} 80 ${X + 96} 91 Z" fill="${winter ? '#f4f8fb' : night ? '#3f5a3a' : '#6fae4f'}"/>
        <path d="M${X + 76} 142 H${X + 290} M${X + 86} 118 H${X + 280}" stroke="${night ? '#3a4658' : '#7a6c5c'}" stroke-width="1.4" opacity=".7"/>
        <g transform="translate(${X + 230} 88)"><ellipse cx="0" cy="-2" rx="5" ry="2.6" fill="#9aa6b2"/><ellipse cx="0" cy="-6" rx="4" ry="2.2" fill="#b0bac4"/><ellipse cx="0" cy="-9.5" rx="2.8" ry="1.8" fill="#9aa6b2"/></g>` },

    // Wollhügel: Schafherde auf sanften Hügeln, ein dickes Wollknäuel
    wollhuegel: { heights: [105, 140],
      mid: ({ X }) => [[40, 192, 1.3], [74, 187, 1.1, 1], [124, 194, 1.4], [200, 185, 1], [250, 192, 1.3, 1], [304, 187, 1.1]].map(([dx, y, k, fl]) => sheep(X + dx, y, k, !!fl)).join(''),
      front: ({ X }) => `<g transform="translate(${X + 300} 246)"><circle r="9" fill="#e86a8a"/><path d="M-8 -3 Q0 -9 8 -2 M-8 2 Q0 -4 9 3 M-6 6 Q0 1 7 7 M-3 -8 Q2 0 -1 8" stroke="#c44a6a" stroke-width="1" fill="none"/><path d="M9 3 q10 6 20 0" stroke="#e86a8a" stroke-width="1.2" fill="none"/></g>` + sheep(X + 120, 250, 1.6, true) },

    // Quelltal: Quelle sprudelt aus dem Fels, Kaskaden über Steinstufen in kleine Becken, Farne
    quelltal: {
      mid: ({ X, winter }) => {
        const w = winter ? '#d4e9f6' : WATER;
        return `<path d="M${X + 244} 206 L${X + 246} 188 Q${X + 264} 176 ${X + 290} 184 L${X + 298} 206 Z" fill="${DSTONE}"/>
          <ellipse cx="${X + 262}" cy="204" rx="26" ry="5" fill="${w}"/><path d="M${X + 238} 204 v7" stroke="${w}" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="${X + 222}" cy="212" rx="22" ry="4.5" fill="${w}"/><path d="M${X + 202} 212 v6" stroke="${w}" stroke-width="5" stroke-linecap="round"/>
          <ellipse cx="${X + 188}" cy="219" rx="18" ry="4" fill="${w}"/>
          <path d="M${X + 268} 190 q-2 6 -6 12" stroke="${w}" stroke-width="3" fill="none"/><circle cx="${X + 268}" cy="188" r="2.4" fill="#fff" opacity=".9"/><circle cx="${X + 264}" cy="184" r="1.6" fill="#fff" opacity=".8"/>`;
      },
      front: ({ X }) => [[40, 232], [330, 244], [140, 254]].map(([dx, y]) => `<g transform="translate(${X + dx} ${y})">${[-40, -15, 15, 40].map(a => `<path d="M0 0 Q${f1(Math.sin(a * Math.PI / 180) * 10)} -10 ${f1(Math.sin(a * Math.PI / 180) * 16)} -16" stroke="#2e7d32" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('')}</g>`).join('') },

    // Nebelwald: dunkle Tannen in Schichten, Nebelbänke dazwischen
    nebelwald: {
      mid: ({ X, winter, night, rs }) => {
        let s = '';
        for (let x = X + 10; x < X + RW; x += 22 + rs() * 8) s += fir(x, 186 + rs() * 6, .7 + rs() * .5, winter);
        return s + `<ellipse cx="${X + 90}" cy="176" rx="130" ry="10" fill="#fff" opacity="${night ? .15 : .55}"/><ellipse cx="${X + 260}" cy="186" rx="120" ry="9" fill="#fff" opacity="${night ? .12 : .5}"/>`;
      },
      front: ({ X, night }) => `<ellipse cx="${X + 180}" cy="224" rx="190" ry="8" fill="#fff" opacity="${night ? .1 : .35}"/>` },

    // ★★ Polarlichtebene: zartes Polarlicht immer sichtbar, Iglu und Schlitten
    polarlichtebene: {
      sky: ({ X, night }) => {
        let s = '';
        for (let k = 0; k < 2; k++) {
          let d = `M${X} ${(46 + k * 18).toFixed(0)}`;
          for (let x = X + 20; x <= X + RW; x += 20) d += ` L${x} ${(46 + k * 18 + 10 * Math.sin(x / 60 + k)).toFixed(1)}`;
          s += `<path d="${d}" stroke="url(#aurora)" stroke-width="${30 - k * 8}" fill="none" opacity="${night ? .7 : .35}"/>`;
        }
        return s;
      },
      shore: ({ X }) => `<g transform="translate(${X + 110} 206)"><path d="M-18 0 A18 16 0 0 1 18 0 Z" fill="#f4f9fd"/><path d="M-18 0 A18 16 0 0 1 18 0" stroke="#9fbdd6" stroke-width="1.2" fill="none"/><path d="M-14 -6 H14 M-9 -12 H9 M-6 0 V-6 M6 0 V-6 M0 -6 V-12" stroke="#b4cde2" stroke-width=".9"/><path d="M12 0 v-7 a5 5 0 0 1 10 0 v7 Z" fill="#e6f0f8"/><path d="M14 0 v-5 a3 3 0 0 1 6 0 v5 Z" fill="#3a4a60"/></g>
        <g transform="translate(${X + 250} 212)"><rect x="-14" y="-6" width="28" height="4" rx="1" fill="#a0784f"/><path d="M-16 0 H14 Q20 0 18 -5" stroke="#5a4a3a" stroke-width="1.4" fill="none"/><path d="M-10 -6 v6 M10 -6 v6" stroke="#5a4a3a" stroke-width="1.2"/></g>` },

    // Tundra: weite, flache Ebene mit Zwergsträuchern, Flechtensteinen und einem Zelt
    tundra: { noFirs: true, heights: [110, 145],
      mid: ({ X, winter, rs }) => {
        let s = '';
        for (let i = 0; i < 10; i++) { const x = X + 10 + rs() * 340, y = 186 + rs() * 12; s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(6 + rs() * 6)}" ry="3" fill="${winter ? '#b8c8a8' : '#8a7a4a'}"/><circle cx="${f1(x - 2)}" cy="${f1(y - 2)}" r="2" fill="${winter ? '#fff' : '#c4632a'}"/>`; }
        return s + `<g transform="translate(${X + 270} 200)"><path d="M-14 0 L0 -26 L14 0 Z" fill="#c9b48a"/><path d="M0 -26 L14 0 H4 Z" fill="#a8946a"/><path d="M-3 -30 L0 -26 L3 -30" stroke="#5a4a3a" stroke-width="1.2" fill="none"/><path d="M-3 0 L0 -9 L3 0 Z" fill="#5a4a3a"/></g>`;
      },
      front: ({ X }) => [[70, 240], [220, 252]].map(([dx, y]) => `<path d="M${X + dx - 12} ${y} q2 -10 12 -11 q12 1 13 11 Z" fill="#9aa6b2"/><circle cx="${X + dx - 4}" cy="${y - 6}" r="2.6" fill="#c9d36a" opacity=".8"/><circle cx="${X + dx + 5}" cy="${y - 4}" r="2" fill="#e8a84a" opacity=".8"/>`).join('') },
  };

  /* Grundlandschaft für die Gebietsränder: Bergfuß, Hügel, Boden und Weg hängen nur von der absoluten x-Position
     und der Jahreszeit ab. Beide Nachbarn zeichnen an ihrer gemeinsamen Kante also genau dasselbe → kein Streifen, keine Kante,
     egal wie unterschiedlich die Gebiete sonst sind (Moor, Canyon, Meer, Schnee …). */
  const EDGE = 40;
  function edgeBase(x1, x2, c) {
    const land = LAND[c.sea], night = c.tod === 'nacht';
    const line = f => { let d = ''; for (let x = x1; x <= x2; x += 4) d += ` L${x} ${f(x).toFixed(1)}`; return d; };
    const band = (f, col) => `<path d="M${x1} ${H}${line(f)} L${x2} ${H} Z" fill="${col}"/>`;
    // Himmel und Gipfel bleiben unberührt (die Bergketten treffen sich an den Rändern ohnehin auf fester Höhe) –
    // überblendet wird nur vom Bergfuß abwärts, sonst würden Gipfel am Rand neblig wirken.
    return band(x => 134 + 3 * Math.sin(x / 29 + 2) + 2 * Math.sin(x / 11), night ? COL.mountNight : COL.mount) +
      band(x => 172 + 2 * Math.sin(x / 47), land.hill) +
      band(x => 214 + 2 * Math.sin(x / 41 + 1), land.ground) +
      `<path d="M${x1} 238 H${x2}" stroke="${c.sea === 'winter' ? COL.pathWinter : COL.path}" stroke-width="7" opacity=".8"/>`;
  }

  function region(reg, c, owned, locked) {
    const X = reg.i * RW, b = reg.biome, r = rnd(reg.i * 97 + 13);
    const has = id => owned.has(id);
    const snowy = b === 'polar' || b === 'schneewald';
    const sea = snowy ? 'winter' : c.sea, winter = sea === 'winter';
    const land = LAND[sea], night = c.tod === 'nacht';
    let s = `<rect x="${X}" y="0" width="${RW}" height="${H}" fill="url(#wsky-${c.tod})"/>`;
    // Himmel: Sterne, Milchstraße, Nordlicht, Sonne/Mond
    if (night) {
      for (let i = 0; i < 20; i++) s += `<circle cx="${(X + r() * RW).toFixed(0)}" cy="${(r() * 130).toFixed(0)}" r="${(r() * 1.1 + .35).toFixed(1)}" fill="#fff" opacity="${(r() * .6 + .3).toFixed(2)}"/>`;
      if (has('milchstrasse')) {
        // Milchstraße: weiches, mehrlagiges Leuchtband mit vielen, teils farbigen Sternen (eigener Zufall → Landschaft bleibt gleich)
        const yb = x => 75 + 35 * Math.sin(x / 700), q = prng(reg.i * 53 + 11);
        let d = `M${X} ${yb(X).toFixed(1)}`;
        for (let x = X + 30; x <= X + RW; x += 30) d += ` L${x} ${yb(x).toFixed(1)}`;
        s += [[72, .06], [44, .1], [20, .16], [7, .2]].map(([w, o]) => `<path d="${d}" stroke="${COL.milky || '#d8e6ff'}" stroke-width="${w}" fill="none" opacity="${o}" stroke-linecap="round"/>`).join('');
        for (let i = 0; i < 70; i++) {
          const x = X + q() * RW, y = yb(x) + (q() - .5) * (q() < .7 ? 26 : 50), big = q() < .08, col = ['#fff', '#fff', '#ffe8c0', '#cfe3ff'][i % 4];
          if (big) s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="4" fill="${col}" opacity=".18"/>`;
          s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(big ? 1.4 : q() * .8 + .3).toFixed(1)}" fill="${col}" opacity="${(q() * .5 + .45).toFixed(2)}"/>`;
        }
      }
      if (has('nordlicht')) for (let k = 0; k < 3; k++) {
        const ya = x => 38 + k * 14 + 12 * Math.sin(x / 180 + k) + 8 * Math.sin(x / 77 + k * 2);
        let d = `M${X} ${ya(X).toFixed(1)}`;
        for (let x = X + 20; x <= X + RW; x += 20) d += ` L${x} ${ya(x).toFixed(1)}`;
        s += `<path class="aurora" d="${d}" stroke="url(#aurora)" stroke-width="${44 - k * 10}" fill="none" opacity="${.8 - k * .2}"/>`;
        // senkrechte Lichtvorhänge über dem Band
        if (k === 0) { const q = prng(reg.i * 71 + 5); for (let x = X + 4; x < X + RW; x += 7) { const h = 28 + q() * 34; s += `<rect class="aurora" x="${x}" y="${(ya(x) - h).toFixed(1)}" width="4.4" height="${h.toFixed(1)}" fill="url(#aurora-ray)" opacity="${(.25 + q() * .35).toFixed(2)}"/>`; } }
      }
      if (reg.i === 1) s += `<circle cx="${X + 250}" cy="40" r="15" fill="${COL.moon}"/><circle cx="${X + 257}" cy="35" r="13" fill="${SKY.nacht[0]}"/>`;
    } else if (reg.i === 1) s += `<circle cx="${X + 250}" cy="${c.tod === 'tag' ? 40 : 70}" r="18" fill="${COL.sun}"/>`;
    const bio = EW && EW.biomes && EW.biomes[b];
    // Eigenheiten genau dieses Gebiets (siehe SIG); lvl 0–3 = wie besonders/teuer es ist
    const sig = SIG[reg.id] || {};
    const lvl = reg.need >= 20 ? 3 : reg.need >= 12 ? 2 : reg.need ? 1 : 0;
    const ctx = { X, r, c, sea: c.sea, winter: c.sea === 'winter', night, has, land: LAND[c.sea], RW, H, reg, lvl, tod: c.tod, rs: prng(reg.i * 131 + 7) };
    HOME_CTX[reg.id] = ctx;   // für Wohnungen, deren Lage von der Landschaft abhängt (z. B. Sternwarte auf dem Gipfel)
    const part = k => (sig.replace && sig.replace[k] ? sig.replace[k](ctx) : bio && bio[k] ? bio[k](ctx) : '') + (sig[k] ? sig[k](ctx) : '');
    s += part('sky');

    // Gebirge: hintere Dunstkette + vordere Kette mit Graten, Schattenflanken und hangtreuem Schnee.
    // Feste Randhöhen (118/128), damit die Gebiete nahtlos aneinanderpassen.
    const [hi, lo] = sig.heights || BIOME[b] || [100, 140];
    const snowLine = (snowy ? 200 : { gletscher: 125, berge: 100, fjord: 100, schlucht: 95, alm: 88, schneewald: 200 }[b] || 82) + (winter ? 35 : 0);
    const pkFar = [30, 120, 210, 290].map(dx => [X + dx + (r() - .5) * 30, Math.max(10, Math.round(hi - 14 + r() * (lo - hi)))]);
    s += mountainRange(X, pkFar, r, 118, night ? COL.farNight : b === 'canyon' ? '#cf8a5a' : COL.far, snowLine - 8, night, .85);
    const pk = [60, 140, 220, 300].map(dx => [X + dx, Math.round(hi + r() * (lo - hi))]);
    const mount = b === 'canyon' ? '#b5653a' : night ? COL.mountNight : COL.mount;
    const main = mountainRange(X, pk, r, 128, mount, snowLine, night, 1, true);
    s += main.svg;
    ctx.main = main;
    s += part('back');   // Edition/Gebiet: Dinge vor den Bergen, hinter dem Hügel
    if (b === 'gletscher' && !sig.noGlacier) s += glacier(main, r, night);
    const sdG = main.saddles[1] ?? main.saddles[0];
    const gx = b === 'gletscher' && !sig.noGlacier && sdG != null ? main.P[sdG][0] + 3 : null; // Gletschertor → Gletscherbach
    if (b === 'vulkan') s += `<path d="M${X + 110} 175 L${X + 165} 70 L${X + 195} 70 L${X + 250} 175 Z" fill="${night ? '#3a3f52' : '#5a5f72'}"/>
      <ellipse cx="${X + 180}" cy="71" rx="15" ry="4" fill="#e8701a"/><g class="smoke"><circle cx="${X + 184}" cy="56" r="8" fill="#e3e8ef" opacity=".8"/><circle cx="${X + 194}" cy="42" r="10" fill="#e3e8ef" opacity=".6"/><circle cx="${X + 208}" cy="28" r="12" fill="#e3e8ef" opacity=".45"/></g>`;
    if (b === 'canyon') s += `<path d="M${X + 20} 175 V120 H${X + 90} V175 Z M${X + 200} 175 V100 H${X + 250} V138 H${X + 290} V175 Z" fill="#c96a3a"/>
      <path d="M${X + 20} 132 H${X + 90} M${X + 200} 116 H${X + 250} M${X + 250} 150 H${X + 290}" stroke="#e8894a" stroke-width="3"/>`;
    if (b === 'schlucht') s += `<path d="M${X} 128 L${X + 120} 60 L${X + 150} 200 L${X} 210 Z M${X + RW} 128 L${X + 230} 50 L${X + 205} 200 L${X + RW} 210 Z" fill="${DSTONE}"/>
      ${creek(`M${X + 178} 70 V196`, 12, winter)}<ellipse cx="${X + 178}" cy="200" rx="34" ry="7" fill="${winter ? '#d4e9f6' : WATER}"/>`;
    if (b === 'berge' || b === 'alm' || b === 'gletscher') if (has('bergbach')) s += creek(`M${pk[1][0]} ${pk[1][1] + 14} Q${pk[1][0] - 12} ${pk[1][1] + 60} ${pk[1][0] + 10} 150 T${pk[1][0] + 30} 212`, 5, winter);

    // Hügel bzw. Wasser im Hintergrund
    const hy = 160 + r() * 16;
    const hillCol = b === 'canyon' ? '#d9894a' : b === 'moor' ? '#4f7a46' : land.hill;
    s += `<path d="M${X} 172 Q${X + 90} ${hy.toFixed(0)} ${X + 180} 172 T${X + RW} 172 V${H} H${X} Z" fill="${sig.hill || (bio && bio.hill) || hillCol}"/>`;
    s += part('mid');     // Edition: Dinge auf dem Hügel (Bäume, Häuser, Wasser …)
    if (b === 'kueste' || b === 'polar' || b === 'insel' || b === 'vulkan') s += seaBand(X, winter);
    if (b === 'fjord') s += `<path d="M${X + 120} 216 Q${X + 150} 180 ${X + 170} 150 L${X + 200} 150 Q${X + 220} 185 ${X + 260} 216 Z" fill="${DWATER}"/>`;
    if (b === 'polar') [[60, 196, 1.2], [180, 186, .8], [290, 200, 1]].forEach(([dx, y, k]) =>
      s += `<path d="M${X + dx - 22 * k} ${y} L${X + dx - 12 * k} ${y - 26 * k} L${X + dx} ${y - 18 * k} L${X + dx + 10 * k} ${y - 34 * k} L${X + dx + 24 * k} ${y} Z" fill="#f4f9fd"/><path d="M${X + dx - 2 * k} ${y - 18 * k} L${X + dx + 10 * k} ${y - 34 * k} L${X + dx + 8 * k} ${y} Z" fill="#cfe6f5"/>`);
    if (b === 'insel') [[90, 1], [260, .8]].forEach(([dx, k]) =>
      s += `<ellipse cx="${X + dx}" cy="192" rx="${40 * k}" ry="${9 * k}" fill="${land.hill}"/>${fir(X + dx - 10, 190, .5 * k, winter)}${fir(X + dx + 8, 190, .65 * k, winter)}`);
    if (b === 'see' && !sig.noLake) {
      s += `<ellipse cx="${X + 180}" cy="190" rx="150" ry="14" fill="${winter ? '#d4e9f6' : DWATER}"/>`;
      s += `<path d="M${X + 80} 190 q10 -3 20 0 M${X + 180} 194 q10 -3 20 0 M${X + 260} 187 q10 -3 20 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".7"/>`;
    }
    if (gx != null) {
      // Gletscherbach aus dem Gletschertor; mit „Gletschersee“ staut er sich zum türkisen Schmelzwassersee
      s += creek(`M${gx} 176 Q${gx - 8} 188 ${gx + 6} 198 T${gx - 4} 214`, 4, winter);
      if (has('gletschersee')) s += `<ellipse cx="${gx}" cy="190" rx="72" ry="10" fill="${winter ? '#c4dcec' : '#1fb5b0'}"/><ellipse cx="${gx}" cy="189" rx="66" ry="8" fill="${winter ? '#d4e9f6' : '#3fd8cf'}"/><ellipse cx="${gx - 10}" cy="188" rx="40" ry="3.4" fill="#fff" opacity=".22"/>
        <path d="M${gx - 40} 190 h22 M${gx + 6} 193 h26" stroke="#fff" stroke-width="1.6" opacity=".7"/><path d="M${gx + 30} 188 l6 -3 l7 1 l2 3 Z M${gx - 52} 191 l4 -2 l5 1 l1 2 Z" fill="#f4fbff"/>`;
    }
    if (b === 'moor') for (let i = 0; i < 5; i++) {
      const x = X + 30 + r() * 300, y = 186 + r() * 18;
      s += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(18 + r() * 16).toFixed(0)}" ry="4" fill="#2f5d5c"/><path d="M${(x - 8).toFixed(0)} ${y.toFixed(0)} v-12 M${(x - 4).toFixed(0)} ${y.toFixed(0)} v-16 M${(x + 2).toFixed(0)} ${y.toFixed(0)} v-10" stroke="#5a7a3a" stroke-width="1.4"/>`;
    }

    s += part('shore');   // Gebiet: Dinge vor dem Wasser im Hintergrund (Inseln, Ufer, Felsen)

    // Bäume & Häuser im Hintergrund
    if ((b === 'wald' || b === 'schneewald') && !sig.noFirs) for (let x = X + 12; x < X + RW - 8; x += 24 + r() * 10) s += fir(x, 182 + r() * 6, .7 + r() * .4, winter);
    if ((b === 'berge' || b === 'alm' || b === 'fluss' || b === 'see') && !sig.noFirs) [X + 14, X + 40, X + RW - 30].forEach(x => s += fir(x, 180, .8, winter));
    if (b === 'birken') for (let x = X + 16; x < X + RW - 8; x += 30 + r() * 10) {
      const y = 184;
      s += `<rect x="${x - 2}" y="${y - 34}" width="4" height="34" fill="#f4f4f2"/><path d="M${x - 2} ${y - 26} h2 M${x} ${y - 16} h2" stroke="#3d4652" stroke-width="1.4"/>`;
      if (!winter) s += `<ellipse cx="${x}" cy="${y - 40}" rx="10" ry="14" fill="${c.sea === 'herbst' ? '#f2b01e' : land.leaf[0]}"/>`;
    }
    if ((b === 'dorf' || b === 'blumen') && !sig.noTrees) for (let x = X + 20; x < X + RW - 10; x += 38 + r() * 18) {
      const y = 182 + r() * 4;
      s += `<rect x="${x - 2}" y="${y - 14}" width="4" height="14" fill="${DWOOD}"/>`;
      if (winter) s += `<path d="M${x} ${y - 14} l-7 -10 M${x} ${y - 16} l6 -11 M${x} ${y - 20} v-8" stroke="${DWOOD}" stroke-width="1.6"/><circle cx="${x}" cy="${y - 26}" r="2" fill="#fff"/>`;
      else {
        s += crown(x, y - 24, 12, land.leaf[Math.floor(r() * land.leaf.length)]);
        if (c.sea === 'fruehling' || b === 'blumen') s += `<circle cx="${x - 4}" cy="${y - 27}" r="1.6" fill="#fff"/><circle cx="${x + 5}" cy="${y - 22}" r="1.6" fill="#fff"/>`;
      }
    }
    if (b === 'dorf' && !sig.noHouses) [[110, '#1d3f9e'], [250, '#b23a12']].forEach(([dx, roof]) =>
      s += `<rect x="${X + dx - 14}" y="176" width="28" height="18" fill="#e3eef7"/><path d="M${X + dx - 17} 177 L${X + dx} 164 L${X + dx + 17} 177 Z" fill="${roof}"/><rect x="${X + dx - 3}" y="184" width="6" height="10" fill="${DWOOD}"/><rect x="${X + dx - 11}" y="180" width="5" height="5" fill="#ffe08a"/>`);
    if (b === 'alm') s += `<path d="M${X} 204 H${X + RW}" stroke="${WOOD}" stroke-width="1.6"/>` + [...Array(10)].map((_, i) => `<rect x="${X + 10 + i * 36}" y="196" width="2.4" height="10" fill="${DWOOD}"/>`).join('');

    // Vorderer Boden, Weg, Bäche
    const gy = 204 + r() * 10;
    const groundCol = b === 'canyon' ? '#e0a060' : b === 'moor' ? '#6f8f4a' : land.ground;
    s += `<path d="M${X} 214 Q${X + 90} ${gy.toFixed(0)} ${X + 180} 214 T${X + RW} 214 V${H} H${X} Z" fill="${sig.ground || (bio && bio.ground) || groundCol}"/>`;
    s += `<path d="M${X} 238 Q${X + 90} ${(230 + r() * 8).toFixed(0)} ${X + 180} 238 T${X + RW} 238" stroke="${winter ? COL.pathWinter : COL.path}" stroke-width="7" fill="none" opacity=".8"/>`;
    s += part('front'); // Edition/Gebiet: Dinge im Vordergrund
    if ((b === 'wald' || b === 'birken' || b === 'schneewald') && has('waldbach')) s += creek(`M${X + 110} 176 Q${X + 60} 200 ${X + 140} 222 T${X + 90} ${H}`, 9, winter);
    if (b === 'fluss') s += sig.river ? sig.river(ctx, has('fluss') ? 20 : 8) : creek(`M${X + 150} 172 Q${X + 290} 192 ${X + 210} 216 T${X + 330} ${H}`, has('fluss') ? 20 : 8, winter);
    if (b === 'kueste' || b === 'vulkan') s += `<path d="M${X + 8} 216 q8 -12 18 -6 q6 -8 14 0 v6 Z M${X + 160} 218 q10 -14 22 -6 q6 -6 12 2 v4 Z" fill="${DSTONE}"/>`;

    // Streudetails je Jahreszeit + Blumen
    for (let i = 0; i < (land.n || 16); i++) {
      const x = (X + r() * RW).toFixed(0), y = (218 + r() * 40).toFixed(0);
      if (sea === 'herbst') s += `<ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.4" fill="${land.leaf[i % land.leaf.length]}" transform="rotate(${(r() * 90).toFixed(0)} ${x} ${y})"/>`;
      else if (winter) s += `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff"/>`;
      else s += `<circle cx="${x}" cy="${y}" r="1.8" fill="${land.dots ? land.dots[i % land.dots.length] : COL.sprinkle[i % 3 ? 0 : 1]}"/>`;
    }
    if (b === 'blumen' && !winter) {
      const n = has('blumenmeer') ? 80 : 22;
      if (!has('blumenmeer')) for (let i = 0; i < n; i++) s += flower(Math.round(X + r() * RW), Math.round(216 + r() * 40), ['#fff', '#1e88e5', '#f2b01e', '#00a5a0'][i % 4], 2);
      else {
        // Blumenmeer: Margeriten, Tulpen und Mohn mit Stielen, hinten kleiner als vorne
        const q = prng(reg.i * 17 + 3), cols = ['#fff', '#1e88e5', '#f2b01e', '#e53935', '#f4a7c0', '#9b6fd0', '#00a5a0'];
        const fl = [...Array(95)].map(() => ({ x: X + q() * RW, y: 214 + q() * 44, k: q(), t: Math.floor(q() * 3), c: cols[Math.floor(q() * cols.length)] })).sort((a, b) => a.y - b.y);
        fl.forEach(({ x, y, k, t, c }) => {
          const z = .7 + (y - 214) / 44 * .6, xs = x.toFixed(1), ys = y.toFixed(1);
          s += `<path d="M${xs} ${ys} v${(6 * z).toFixed(1)}" stroke="#3f8a3a" stroke-width="${(.9 * z).toFixed(2)}"/>`;
          if (t === 0) s += flower(Math.round(x), Math.round(y), c, 2.6 * z);
          else if (t === 1) s += `<path d="M${(x - 2.6 * z).toFixed(1)} ${(y - 4 * z).toFixed(1)} q${(2.6 * z).toFixed(1)} ${(7 * z).toFixed(1)} ${(5.2 * z).toFixed(1)} 0 l${(-1.3 * z).toFixed(1)} ${(1.8 * z).toFixed(1)} l${(-1.3 * z).toFixed(1)} ${(-2 * z).toFixed(1)} l${(-1.3 * z).toFixed(1)} ${(2 * z).toFixed(1)} Z" fill="${c === '#fff' ? '#f4a7c0' : c}"/>`;
          else s += `<circle cx="${xs}" cy="${ys}" r="${(2.6 * z).toFixed(1)}" fill="${k < .5 ? '#e53935' : '#ff7043'}"/><circle cx="${xs}" cy="${ys}" r="${(.9 * z).toFixed(1)}" fill="#2a1a14"/>`;
        });
      }
    }
    // Saubere Übergänge: an beiden Rändern blendet jedes Gebiet weich in dieselbe durchgehende Grundlandschaft über
    s += `<g mask="url(#w-edge-l)" pointer-events="none">${edgeBase(X, X + EDGE, c)}</g><g mask="url(#w-edge-r)" pointer-events="none">${edgeBase(X + RW - EDGE, X + RW, c)}</g>`;
    if (night) s += `<rect x="${X}" y="140" width="${RW}" height="${H - 140}" fill="${COL.night}" opacity=".3"/>`;
    s += part('glow');   // Edition/Gebiet: Leuchtendes, das nachts nicht abgedunkelt wird

    // Schild mit Gebietsnamen
    const lw = reg.name.length * 5.6 + 16;
    s += `<g class="w-label" data-action="w-go" data-r="${reg.id}"><rect x="${X + 8}" y="${H - 22}" width="${lw}" height="15" rx="7" fill="rgba(20,35,58,.5)"/><text x="${X + 16}" y="${H - 11}" font-size="9.5" font-family="sans-serif" font-weight="700" fill="#fff">${reg.name}</text></g>`;

    if (locked) {
      s += `<rect x="${X}" y="0" width="${RW}" height="${H}" fill="${COL.lockFill}" opacity=".72"/>
        <g class="w-lock" data-action="w-unlock" data-r="${reg.id}">
          <rect x="${X + 70}" y="96" width="220" height="70" rx="16" fill="#fff" stroke="${COL.lockStroke}" stroke-width="2"/>
          <text x="${X + 180}" y="124" font-size="15" font-family="sans-serif" font-weight="800" text-anchor="middle" fill="#14233a">🔒 ${reg.name}</text>
          <text x="${X + 180}" y="148" font-size="12" font-family="sans-serif" font-weight="700" text-anchor="middle" fill="${COL.lockText}">${typeof locked === 'object' ? `Ab ${locked.need} offenen Gebieten` : `Für ${locked} ${COL.currency} freischalten`}</text>
        </g>`;
    }
    return s;
  }

  /* Tierplätze: pro Gebiet 18 feste Plätze, frei über die Fläche verstreut – keine Reihen, auch mal „zwischendrin“.
     - Die Fläche reicht von der Baumgrenze hinten (Stämme der Hintergrundbäume, y ≈ 188) bis ganz nach vorne. Wo hinten Wasser ist
       (Küste, See, Teich …), beginnt sie erst hinter dem Ufer (ANIMAL_AREA.biomeTop, eine Edition kann ergänzen).
     - Weiter hinten etwas kleiner (hinten ¾ der Größe vorne).
     - Wesen überlappen sich NIE: jeder Platz hält Abstand zu allen anderen und bleibt ganz in seinem Gebiet.
     - Alles ist fest aus der Gebiets-ID berechnet → bei jedem Öffnen gleich. Die Platz-IDs („wald:af3“) bleiben,
       damit gespeicherte Plätze erhalten bleiben (af = vordere, ab = hintere Hälfte).
     Gibt es mehr Tiere als Plätze, werden nur die neuesten gezeigt (der Rest „kuschelt im Tierhaus“). */
  /* Seit Feen v22 / Tiere v20 ist die Wiese luftiger: 8 statt 18 Plätze (6 statt 12, wo hinten Wasser ist).
     Die Plätze werden weiter genau wie früher aus 18 bzw. 12 berechnet; davon bleiben nur die in KEEP genannten stehen.
     So stehen alle übrigen Plätze genau dort, wo sie vorher waren, und ihre IDs bleiben gleich. */
  const SPOTS_PER_REGION = 8;    // so viele Plätze hat ein Gebiet höchstens
  const GEN_SPOTS = 18;          // so viele werden (wie früher) berechnet
  const KEEP = { 18: ['af0', 'af2', 'af4', 'af6', 'af8', 'ab1', 'ab4', 'ab7'], 12: ['af0', 'af2', 'af4', 'ab1', 'ab3', 'ab5'] };
  // few: Plätze in Gebieten mit wenig Wiese (z. B. Wasser hinten, Fläche niedriger als minFull) – so bleiben sie verstreut
  const ANIMAL_AREA = { top: 190, bottom: 261, small: 24, big: 32, gap: 3, minFull: 70, few: 12,
    biomeTop: { kueste: 216, polar: 216, insel: 216, vulkan: 216, see: 206, fjord: 214, schlucht: 210 } };
  const hashId = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const spotCache = {};
  function regionSpots(reg) {
    if (spotCache[reg.id]) return spotCache[reg.id];
    const A = ANIMAL_AREA, X = reg.i * RW, top = Math.max(A.top, A.biomeTop[reg.biome] || 0);
    const count = A.bottom - top >= A.minFull ? GEN_SPOTS : A.few, half = Math.ceil(count / 2);
    const sizeAt = y => Math.round(A.small + (A.big - A.small) * Math.min(1, Math.max(0, (y - A.top) / (A.bottom - A.top))));
    const free = (pl, b) => pl.every(q => b.x + b.size / 2 + A.gap <= q.x - q.size / 2 || q.x + q.size / 2 + A.gap <= b.x - b.size / 2
      || b.y + A.gap <= q.y - q.size || q.y + A.gap <= b.y - b.size);
    let placed = null;
    for (let attempt = 0; attempt < 40 && !placed; attempt++) {
      const r = prng(hashId(`${reg.id}#${attempt}`) % 233280 + 1), pl = [];
      for (let n = 0; n < count; n++) {
        let ok = false;
        for (let k = 0; k < 400 && !ok; k++) {
          const y = Math.round(top + r() * (A.bottom - top)), size = sizeAt(y);
          const x = Math.round(X + size / 2 + 2 + r() * (RW - size - 4));
          const b = { x, y, size };
          if (free(pl, b)) { pl.push(b); ok = true; }
        }
        if (!ok) break;
      }
      if (pl.length === count) placed = pl;
    }
    // Notlösung (sollte nie nötig sein): zwei Reihen, die sich sicher nicht überlappen
    if (!placed) placed = [...Array(count)].map((_, n) => n < half
      ? { x: X + 20 + n * 40, y: 255, size: 32 } : { x: X + 20 + (n - half) * 40 + (n % 2 ? 6 : -6), y: 221, size: 27 });
    placed.sort((a, b) => b.y - a.y || a.x - b.x);   // vordere Hälfte = af0…af8, hintere = ab0…ab8 (jeweils von links)
    const front = placed.slice(0, half).sort((a, b) => a.x - b.x), back = placed.slice(half).sort((a, b) => a.x - b.x);
    const all = [...front.map((b, k) => ({ ...b, id: `${reg.id}:af${k}`, reg: reg.id })), ...back.map((b, k) => ({ ...b, id: `${reg.id}:ab${k}`, reg: reg.id }))];
    const keep = KEEP[count];
    return (spotCache[reg.id] = keep ? all.filter(sp => keep.includes(sp.id.slice(reg.id.length + 1))) : all);
  }
  const spotList = openRegs => openRegs.flatMap(regionSpots);
  // 1. Tiere mit selbst gewähltem Platz stehen dort. 2. Der Rest bekommt automatisch einen freien Platz
  //    (die neuesten zuerst sichtbar). Nie zwei Tiere auf einem Platz.
  function animalSpots(openRegs, animals, assign = {}) {
    const spots = spotList(openRegs), idx = Object.fromEntries(spots.map((s, i) => [s.id, i]));
    const used = new Set(), out = [];
    animals.forEach((a, i) => {
      const si = idx[assign[a.id]];
      if (si != null && !used.has(si)) { used.add(si); out.push({ a, sp: spots[si], i }); }
    });
    const done = new Set(out.map(o => o.a.id));
    const rest = animals.filter(a => !done.has(a.id));
    const freeN = spots.length - used.size;   // Achtung: slice(-0) wäre die ganze Liste → bei voller Wiese gar nichts verteilen
    (freeN > 0 ? rest.slice(-freeN) : []).forEach(a => {
      // Gab es den gespeicherten Platz nicht mehr (z. B. weniger Plätze pro Gebiet), zuerst im selben Gebiet bleiben
      const reg = String(assign[a.id] || '').split(':')[0];
      const same = reg ? spots.map((sp, k) => k).filter(k => spots[k].reg === reg && !used.has(k)) : [];
      let h = same.length ? same[hashId(a.id) % same.length] : hashId(a.id) % spots.length;
      while (used.has(h)) h = (h + 1) % spots.length;
      used.add(h);
      out.push({ a, sp: spots[h], i: animals.indexOf(a) });
    });
    return out;
  }
  const openRegsOf = map => {
    const known = (map?.unlocked || []).filter(id => regionById[id]);
    const unlocked = known.length ? known : START_REGIONS;
    return REGIONS.filter(r => unlocked.includes(r.id));
  };
  // Für die App: wer steht wo? [{ id, spot, reg }]
  const placeAnimals = (map, animals) => animalSpots(openRegsOf(map), onMeadow(map, animals), map?.animalSpots || {}).map(o => ({ id: o.a.id, spot: o.sp.id, reg: o.sp.reg }));
  const freeAnimalSpot = (map, animals) => {
    const taken = new Set(placeAnimals(map, animals).map(p => p.spot));
    return spotList(openRegsOf(map)).find(s => !taken.has(s.id)) || null;
  };
  // freie Wiesenplätze in einem bestimmten Gebiet
  const freeSpotsIn = (map, animals, reg) => {
    const taken = new Set(placeAnimals(map, animals).map(p => p.spot));
    return spotList(openRegsOf(map)).filter(s => s.reg === reg && !taken.has(s.id));
  };
  // Plätze insgesamt: mit Liste der offenen Gebiete genau gezählt (Wassergebiete haben weniger), mit Zahl geschätzt
  const animalCapacity = open => Array.isArray(open) ? openRegsOf({ unlocked: open }).reduce((n, r) => n + regionSpots(r).length, 0) : open * SPOTS_PER_REGION;

  /* ---------- Wohnungen: Fenster in Schlössern, Türmen und Hütten ----------
     Wesen können in Gebäuden wohnen, statt auf der Wiese zu stehen. Dann schaut ihr Köpfchen aus einem Fenster,
     und oben am Gebäude weht eine Fahne.
     Gespeichert wird das in der Karte: map.homes = { Tier-ID: { w: Fenster-ID, at: Einzugszeit } },
     die Fahnenfarbe (falls selbst gewählt) in map.flags = { Gebäude-ID: Farbe }.
     Fenster-IDs:  "r:<Gebiet>:<n>"  = Gebäude, das fest zu einem Gebiet gehört (HOMES unten, Edition: EW.homes)
                   "s:<Deko-Platz>:<n>" = gekauftes Gebäude auf einem Deko-Platz (Gadget mit home: {...})
     Erweitern: einem Gadget `home: { win: [[x, y], …], ws: Fenstergröße, flag: [x, y] }` geben (Koordinaten wie in d()),
     oder in HOMES / EW.homes ein Gebiet eintragen (x relativ zum linken Rand des Gebiets, auch bei `at: ctx => …`). Neue Fenster nur HINTEN anhängen,
     damit die Nummern gleich bleiben. Unbekannte Fenster (z. B. aus einem neueren Backup) bleiben gespeichert,
     das Wesen steht dann einfach wieder auf der Wiese. */
  const HOME_CTX = {};
  const HOMES = {
    leuchtturmbucht: { name: 'Leuchtturm', ws: 7, win: [[292, 147], [292, 118]], flag: [292, 104] },
    gaemsenpass: { name: 'Passhütte', ws: 6, win: [[176, 101]], flag: [182, 90] },
    edelweissgipfel: { name: 'Almhütte', ws: 6, win: [[90, 183]], flag: [96, 168] },
    schokoladental: { name: 'Schokoladenfabrik', ws: 7, win: [[70, 181], [94, 181]], flag: [70, 162] },
    buecherdorf: { name: 'Bücherhäuser', ws: 6, win: [[90, 186], [118, 186], [250, 186]], flag: [118, 146] },
    polarlichtebene: { name: 'Iglu', ws: 6, win: [[127, 201]], flag: [110, 190] },
    sternenberg: { name: 'Sternwarte', ws: 5, at: ctx => { const [ax, py] = peakOf(ctx, 'top'), px = ax - ctx.X; return { win: [[px - 6, py - 1], [px + 6, py - 1]], flag: [px, py - 18] }; } },
  };
  // Dorfhäuser gibt es in jedem Dorf-Gebiet (außer es hat eigene Häuser, sig.noHouses)
  const BIOME_HOMES = { dorf: { name: 'Dorfhäuser', ws: 6, win: [[101, 183], [241, 183]], flag: [110, 164] } };
  const homeDef = reg => {
    const d = HOMES[reg.id] || (!(SIG[reg.id] || {}).noHouses && BIOME_HOMES[reg.biome]);
    if (!d) return null;
    if (!d.at) return d;
    if (!HOME_CTX[reg.id]) region(reg, { tod: 'tag', sea: 'sommer' }, new Set(), false);
    return { ...d, ...d.at(HOME_CTX[reg.id]) };
  };
  // Alle Fenster der Karte: [{ id, b (Gebäude-ID), name, reg, x, y, ws }]
  function homeWindows(map) {
    const out = [], placed = map?.slots || {};
    openRegsOf(map).forEach(reg => {
      const d = homeDef(reg), X = reg.i * RW;
      if (d) d.win.forEach(([x, y], n) => out.push({ id: `r:${reg.id}:${n}`, b: `r:${reg.id}`, name: d.name, reg: reg.id, x: X + +x, y: +y, ws: d.ws || 6, flag: [X + +d.flag[0], +d.flag[1]], fs: d.ws || 6 }));
      SLOTS.filter(sl => sl.region === reg.id && placed[sl.id]).forEach(sl => {
        const g = byId[placed[sl.id]], h = g && g.home;
        if (h) h.win.forEach(([x, y], n) => out.push({ id: `s:${sl.id}:${n}`, b: `s:${sl.id}`, name: g.name, reg: reg.id, x: sl.x + x * sl.s, y: sl.y + y * sl.s, ws: (h.ws || 7) * sl.s,
          flag: [sl.x + h.flag[0] * sl.s, sl.y + h.flag[1] * sl.s], fs: (h.ws || 7) * sl.s, sky: !!sl.sky, slot: sl.id }));
      });
    });
    return out;
  }
  // Plätze in Gebäuden: jedes Gebäude hat SEATS_PER_WIN Plätze pro Fenster. Platz-IDs: "<Gebäude-ID>:<n>",
  // die ersten n entsprechen den Fenster-IDs. Aus den Fenstern schauen nur ein paar Bewohner (täglich wechselnd).
  const SEATS_PER_WIN = 3;
  function homeBuildings(map) {
    const byB = {};
    homeWindows(map).forEach(w => { (byB[w.b] ||= { b: w.b, name: w.name, reg: w.reg, slot: w.slot, wins: [] }).wins.push(w); });
    return Object.values(byB).map(B => ({ ...B, cap: B.wins.length * SEATS_PER_WIN, x: B.wins[0].x, y: B.wins[0].y }));
  }
  function homeSeats(map) {
    const out = [];
    homeBuildings(map).forEach(B => { for (let n = 0; n < B.cap; n++) out.push({ id: `${B.b}:${n}`, b: B.b, name: B.name, reg: B.reg, slot: B.slot, cap: B.cap }); });
    return out;
  }
  // Wer wohnt wo? Nur gültige Plätze, jeder Platz nur einmal (wer zuerst eingezogen ist). [{ id, w, at, win (Platz) }]
  function housedAnimals(map, animals) {
    const seats = Object.fromEntries(homeSeats(map).map(w => [w.id, w])), used = new Set(), homes = map?.homes || {}, away = map?.away || {};
    return animals.map(a => ({ a, h: homes[a.id] })).filter(o => o.h && seats[o.h.w] && !away[o.a.id])
      .sort((p, q) => (p.h.at || 0) - (q.h.at || 0))
      .filter(o => !used.has(o.h.w) && used.add(o.h.w)).map(o => ({ id: o.a.id, w: o.h.w, at: o.h.at || 0, win: seats[o.h.w] }));
  }
  /* map.away = { Tier-ID: Zeit }: selbst ins Tierhaus/Feenhaus gesetzt → steht nicht auf der Wiese und wohnt in keinem Haus,
     bis es wieder umzieht. Ältere Versionen kennen das Feld nicht und stellen das Wesen einfach auf einen freien Platz. */
  const onMeadow = (map, animals) => { const h = new Set(housedAnimals(map, animals).map(o => o.id)), away = map?.away || {}; return animals.filter(a => !h.has(a.id) && !away[a.id]); };
  // freie Plätze in Gebäuden (Name aus der ersten Fassung beibehalten)
  const freeWindows = (map, animals) => { const used = new Set(housedAnimals(map, animals).map(o => o.w)); return homeSeats(map).filter(w => !used.has(w.id)); };
  // Gebäude mit Bewohnern (nach Einzug sortiert) und wer gerade aus welchem Fenster schaut (wechselt täglich)
  function buildingsWith(map, animals, day = Math.floor(Date.now() / 864e5)) {
    const housed = housedAnimals(map, animals);
    return homeBuildings(map).map(B => {
      const res = housed.filter(h => h.win.b === B.b);
      const start = res.length ? day % res.length : 0, k = Math.min(res.length, B.wins.length);
      const peek = Array.from({ length: k }, (_, i) => res[(start + i) % res.length]);
      return { ...B, residents: res, peek, free: B.cap - res.length };
    });
  }

  // Ein Fenster mit Bewohner: warm beleuchtetes Bogenfenster mit Vorhängen, das Köpfchen schaut heraus,
  // die Pfötchen liegen auf dem Fensterbrett
  const hexOk = c => /^#[0-9a-f]{6}$/i.test(c || '');
  let winN = 0;
  function windowSvg(w, a, night, b) {
    const s = w.ws, x = w.x, y = w.y, L = x - s * .75, R = x + s * .75, yb = y + s * .5, yt = y - s * .3, rr = s * .75;
    const hole = `M${f1(L)} ${f1(yb)} V${f1(yt)} A${f1(rr)} ${f1(rr)} 0 0 1 ${f1(R)} ${f1(yt)} V${f1(yb)} Z`;
    const hw = s * 1.85, hh = hw * .9, cid = `whc${++winN}`;
    const head = a.svg.replace('viewBox="0 0 100 100"', 'viewBox="10 0 80 72"').replace('<svg', `<svg x="${f1(x - hw / 2)}" y="${f1(yb + s * .12 - hh)}" width="${f1(hw)}" height="${f1(hh)}"`);
    const paw = hexOk(a.paw) ? a.paw : '#e9e2da', pawLine = shade(paw, .72);
    const curtain = dx => { const e = x + dx * s * .75, m = x + dx * s * .3; return `<path d="M${f1(e)} ${f1(yt - s * .55)} Q${f1(m)} ${f1(yt - s * .2)} ${f1(e + (m - e) * .25)} ${f1(yb - s * .3)} L${f1(e)} ${f1(yb - s * .3)} Z" fill="${night ? '#f7c6a3' : '#f6b9c6'}" opacity=".92"/>`; };
    const pawSvg = dx => `<ellipse cx="${f1(x + dx * s * .5)}" cy="${f1(yb - s * .02)}" rx="${f1(s * .24)}" ry="${f1(s * .16)}" fill="${paw}" stroke="${pawLine}" stroke-width="${f1(s * .045)}"/>`
      + `<path d="M${f1(x + dx * s * .5 - s * .07)} ${f1(yb - s * .11)} v${f1(s * .08)} M${f1(x + dx * s * .5 + s * .07)} ${f1(yb - s * .11)} v${f1(s * .08)}" stroke="${pawLine}" stroke-width="${f1(s * .035)}" stroke-linecap="round"/>`;
    return `<g class="w-anim w-home" data-action="w-house" data-b="${b || w.b}" data-id="${a.id}">
      ${night ? `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(s * 1.5)}" fill="#ffd36b" opacity=".28"/>` : ''}
      <path d="${hole}" fill="${night ? '#ffd56e' : '#f4dcae'}"/>
      <path d="M${f1(L)} ${f1(yt)} A${f1(rr)} ${f1(rr)} 0 0 1 ${f1(R)} ${f1(yt)} Z" fill="#7a4a2a" opacity="${night ? .08 : .14}"/>
      ${curtain(-1)}${curtain(1)}
      <clipPath id="${cid}"><path d="${hole}"/></clipPath><g clip-path="url(#${cid})">${head}</g>
      <path d="${hole}" fill="none" stroke="#fffaf2" stroke-width="${f1(s * .16)}" stroke-linejoin="round"/>
      <path d="${hole}" fill="none" stroke="#6b5444" stroke-opacity=".35" stroke-width="${f1(s * .05)}" transform="translate(0 ${f1(s * .02)})"/>
      <rect x="${f1(x - s * 1.02)}" y="${f1(yb - s * .02)}" width="${f1(s * 2.04)}" height="${f1(s * .34)}" rx="${f1(s * .1)}" fill="#b5835a" stroke="#7d5636" stroke-width="${f1(s * .045)}"/>
      <rect x="${f1(x - s * .94)}" y="${f1(yb + s * .03)}" width="${f1(s * 1.88)}" height="${f1(s * .07)}" rx="${f1(s * .035)}" fill="#dcb084"/>
      ${pawSvg(-1)}${pawSvg(1)}</g>`;
  }
  // Fahne oben am Gebäude: Mast mit goldener Kugel, wehendes Tuch mit Schwalbenschwanz, Glanzstreifen,
  // Faltenschatten und einem kleinen Zeichen (Tiere: Pfote, Feen: Funkelstern)
  let flagN = 0;
  function flagSvg(x, y, k, col) {
    const h = k * 2.3, fw = k * 1.8, fh = k * .95, px = x, top = y - h + k * .22, id = `wfl${++flagN}`;
    const lite = hexOk(col) ? shade(col, 1.28) : '#ffffff', dark = hexOk(col) ? shade(col, .7) : '#00000055';
    const wv = k * .2, ex = px + fw, nx = px + fw * .8;
    const cloth = `M${f1(px)} ${f1(top)} C${f1(px + fw * .33)} ${f1(top - wv)} ${f1(px + fw * .66)} ${f1(top + wv)} ${f1(ex)} ${f1(top)} L${f1(nx)} ${f1(top + fh / 2)} L${f1(ex)} ${f1(top + fh)} C${f1(px + fw * .66)} ${f1(top + fh + wv)} ${f1(px + fw * .33)} ${f1(top + fh - wv)} ${f1(px)} ${f1(top + fh)} Z`;
    const ex0 = px + fw * .4, ey = top + fh * .52, e = k * .2;
    const emblem = EW
      ? `<path d="M${f1(ex0)} ${f1(ey - e * 1.3)} Q${f1(ex0 + e * .22)} ${f1(ey - e * .22)} ${f1(ex0 + e * 1.3)} ${f1(ey)} Q${f1(ex0 + e * .22)} ${f1(ey + e * .22)} ${f1(ex0)} ${f1(ey + e * 1.3)} Q${f1(ex0 - e * .22)} ${f1(ey + e * .22)} ${f1(ex0 - e * 1.3)} ${f1(ey)} Q${f1(ex0 - e * .22)} ${f1(ey - e * .22)} ${f1(ex0)} ${f1(ey - e * 1.3)} Z" fill="#fff" opacity=".95"/>`
      : `<ellipse cx="${f1(ex0)}" cy="${f1(ey + e * .45)}" rx="${f1(e * .75)}" ry="${f1(e * .6)}" fill="#fff" opacity=".95"/>`
        + [[-.85, -.35], [-.3, -.85], [.3, -.85], [.85, -.35]].map(([dx, dy]) => `<circle cx="${f1(ex0 + dx * e)}" cy="${f1(ey + dy * e)}" r="${f1(e * .28)}" fill="#fff" opacity=".95"/>`).join('');
    return `<g class="w-flag" pointer-events="none">
      <path d="M${f1(px)} ${f1(y)} V${f1(y - h)}" stroke="#6a5444" stroke-width="${f1(Math.max(.7, k * .15))}" stroke-linecap="round"/>
      <g class="w-flag-cloth" style="transform-origin:${f1(px)}px ${f1(top)}px">
        <clipPath id="${id}"><path d="${cloth}"/></clipPath>
        <path d="${cloth}" fill="${col}"/>
        <g clip-path="url(#${id})">
          <rect x="${f1(px)}" y="${f1(top - k)}" width="${f1(fw)}" height="${f1(k + fh * .26)}" fill="${lite}" opacity=".55"/>
          <path d="M${f1(px + fw * .5)} ${f1(top - k)} C${f1(px + fw * .62)} ${f1(top + fh * .4)} ${f1(px + fw * .56)} ${f1(top + fh * .7)} ${f1(px + fw * .66)} ${f1(top + fh + k)} H${f1(ex + k)} V${f1(top - k)} Z" fill="#000" opacity=".1"/>
          ${emblem}
        </g>
        <path d="${cloth}" fill="none" stroke="${dark}" stroke-width="${f1(k * .06)}" stroke-linejoin="round"/>
      </g>
      <circle cx="${f1(px)}" cy="${f1(y - h)}" r="${f1(k * .19)}" fill="#f4c24f" stroke="#c48f22" stroke-width="${f1(k * .05)}"/></g>`;
  }
  // Fenster + Fahnen eines Gebiets bzw. eines Gebäudes zeichnen; im Umzieh-Modus auch freie Fenster als Ziel zeigen
  // Ein Gebäude zeichnen: Köpfchen in den Fenstern, Fahne; im Umzieh-Modus ein Ziel mit Zahl der freien Plätze
  function homesSvg(blds, animalsById, o, night) {
    let s = '';
    blds.forEach(B => {
      B.peek.forEach((h, i) => { const a = animalsById[h.id]; if (a) s += windowSvg(B.wins[i], a, night, B.b); });
      if (B.residents.length) {
        const w0 = B.wins[0], col = (o.flagOf && o.flagOf(B.b, B.residents[0].id)) || '#e53935';
        s += flagSvg(w0.flag[0], w0.flag[1], w0.fs * 1.5, col);
      }
      if (o.moving) {
        const w = B.wins[0], me = B.residents.some(h => h.id === o.moving), r = Math.max(6, w.ws * 1.1), full = B.free <= 0 && !me;
        s += `<g class="w-aspot w-hspot ${full ? 'full' : 'empty'} ${me ? 'me' : ''}" data-action="w-aspot" data-spot="${B.b}">
          <circle cx="${f1(w.x)}" cy="${f1(w.y)}" r="${f1(r)}" fill="rgba(255,255,255,${full ? .5 : .85})" stroke="${me ? '#f2b01e' : '#fff'}" stroke-width="${me ? 2.4 : 1.6}" stroke-dasharray="${me ? '0' : '3 2'}"/>
          <text x="${f1(w.x)}" y="${f1(w.y)}" font-size="${f1(r * .8)}" text-anchor="middle">🏠</text>
          <text x="${f1(w.x)}" y="${f1(w.y + r * .72)}" font-size="${f1(r * .48)}" font-weight="800" text-anchor="middle" fill="#3a2a4a">${me ? 'hier' : full ? 'voll' : B.free + ' frei'}</text></g>`;
      }
    });
    return s;
  }

  // Farbverläufe (Himmel, Gletscher, Nordlicht) – einmal pro Seite bzw. in jeder Vorschau
  const defsInner = () => `<defs>
    ${Object.entries(SKY).map(([k, v]) => `<linearGradient id="wsky-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${v[0]}"/><stop offset=".55" stop-color="${v[1]}"/><stop offset="1" stop-color="${v[2]}"/></linearGradient>`).join('')}
    <linearGradient id="w-fade-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity=".72"/><stop offset=".7" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="w-fade-r" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity=".72"/><stop offset=".7" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="w-edge-l" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#w-fade-l)"/></mask>
    <mask id="w-edge-r" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#w-fade-r)"/></mask>
    <linearGradient id="w-seam-l" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${COL.seam || '#ffffff'}" stop-opacity=".55"/><stop offset="1" stop-color="${COL.seam || '#ffffff'}" stop-opacity="0"/></linearGradient>
    <linearGradient id="w-seam-r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${COL.seam || '#ffffff'}" stop-opacity="0"/><stop offset="1" stop-color="${COL.seam || '#ffffff'}" stop-opacity=".55"/></linearGradient>
    <linearGradient id="glacier" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f9fd"/><stop offset=".45" stop-color="#dcedf8"/><stop offset=".8" stop-color="#bcdcf1"/><stop offset="1" stop-color="#9fcbea"/></linearGradient>
    <linearGradient id="aurora-ray" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${COL.aurora1 || '#3cf0c8'}" stop-opacity=".75"/><stop offset=".6" stop-color="${COL.aurora2 || '#1e88e5'}" stop-opacity=".25"/><stop offset="1" stop-color="${COL.aurora2 || '#1e88e5'}" stop-opacity="0"/></linearGradient>
    <linearGradient id="aurora" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COL.aurora1 || '#3cf0c8'}" stop-opacity="0"/><stop offset=".5" stop-color="${COL.aurora1 || '#3cf0c8'}" stop-opacity=".55"/><stop offset="1" stop-color="${COL.aurora2 || '#1e88e5'}" stop-opacity="0"/></linearGradient>
    ${(EW && EW.defs) || ''}
  </defs>`;

  // Vorschau eines Gebiets (für das Kauf-Fenster)
  function regionPreview(id, ownedIds, tod) {
    const reg = regionById[id];
    if (!reg) return '';
    const now = new Date();
    const c = { tod: tod || timeOfDay(now.getHours()), sea: curSeason(now) };
    return `<svg viewBox="${reg.i * RW} 0 ${RW} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${defsInner()}${region(reg, c, new Set(ownedIds || []), false)}</svg>`;
  }
  /* Vorschau für Landschafts-Dinge (z. B. Zauberlandschaft): sucht automatisch ein Gebiet und eine Tageszeit,
     in der man das Ding wirklich sieht – zuerst in den eigenen Gebieten, jetzt; sonst nachts oder in anderen Gebieten.
     Funktioniert für jedes neue Landschafts-Ding ohne weitere Angaben. Gibt { svg, region, tod } oder null zurück. */
  function landPreview(gid, unlocked, ownedIds) {
    if (!byId[gid]) return null;
    const now = new Date(), sea = curSeason(now);
    const base = new Set((ownedIds || []).filter(x => x !== gid)), withIt = new Set([...base, gid]);
    const mine = REGIONS.filter(r => knownOpen(unlocked).includes(r.id));
    const regs = [...mine, ...REGIONS.filter(r => !mine.includes(r))];
    for (const tod of [timeOfDay(now.getHours()), 'nacht', 'tag']) {
      const c = { tod, sea };
      for (const reg of regs) if (region(reg, c, withIt, false) !== region(reg, c, base, false)) return { svg: regionPreview(reg.id, [...withIt], tod), region: reg.id, tod };
    }
    return null;
  }

  function gadgetAt(slot, gid, c) {
    const g = byId[gid];
    if (!g || !g.d) return '';
    return `<g class="w-gadget ${g.sky ? 'w-sky' : ''}" data-action="w-gadget" data-slot="${slot.id}" transform="translate(${slot.x} ${slot.y}) scale(${slot.s})">${g.d(c)}</g>`;
  }

  /* o: { map:{unlocked:[regionIds], slots:{slotId:gadgetId}, finds:[{region,x,y,type,id}]},
          animals:[{id,svg}], owned:[landIds], edit, placing, now }
     Gibt HTML zurück: eine Kachel (eigenes SVG) pro Gebiet – so bleibt auch eine riesige Karte flüssig.
     Unbekannte IDs (z. B. aus neueren Backups) werden einfach übersprungen, nie gelöscht. */
  function world(o) {
    const now = o.now || new Date();
    const c = { tod: timeOfDay(now.getHours()), sea: curSeason(now) };
    const owned = new Set(o.owned || []);
    const map = o.map || {};
    const placed = map.slots || {};
    const known = (map.unlocked || []).filter(id => regionById[id]);
    const unlocked = known.length ? known : START_REGIONS;
    const openRegs = REGIONS.filter(r => unlocked.includes(r.id));
    // offene Gebiete + ihre direkten Nachbarn im Nebel – immer in der festen Reihenfolge
    const shown = shownRegions(unlocked);
    const placingSky = o.placing ? !!(byId[o.placing] || {}).sky : null;

    // Tiere auf feste, sich nie überschneidende Plätze setzen
    const animalsIn = {}, occupied = {};
    const blds = buildingsWith(map, o.animals || []), animalsById = Object.fromEntries((o.animals || []).map(a => [a.id, a]));
    animalSpots(openRegs, onMeadow(map, o.animals || []), map.animalSpots || {}).sort((p, q) => p.sp.y - q.sp.y).forEach(({ a, sp, i }) => {
      occupied[sp.id] = a.id;
      (animalsIn[sp.reg] ||= []).push({ y: sp.y, html: `<g class="w-anim" data-action="w-animal" data-id="${a.id}" style="animation-delay:${((i * 1.7) % 9).toFixed(1)}s"><rect x="${sp.x - sp.size / 2}" y="${sp.y - sp.size}" width="${sp.size}" height="${sp.size}" fill="transparent"/>${a.svg.replace('<svg', `<svg x="${sp.x - sp.size / 2}" y="${sp.y - sp.size}" width="${sp.size}" height="${sp.size}"`)}</g>` });
    });

    const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${defsInner()}</svg>`;

    const dispH = 300, dispW = Math.round(RW * dispH / H);
    let html = '';
    shown.forEach((reg, n) => {
      const locked = !unlocked.includes(reg.id);
      const sl = SLOTS.filter(x => x.region === reg.id);
      let s = region(reg, c, owned, false);
      if (!locked) {
        const night = c.tod === 'nacht', regB = blds.filter(B => B.reg === reg.id);
        // Gebäude des Gebiets: Bewohner in den Fenstern, Fahne
        s += homesSvg(regB.filter(B => !B.slot), animalsById, o, night);
        const withHomes = x => gadgetAt(x, placed[x.id], c) + homesSvg(regB.filter(B => B.slot === x.id), animalsById, o, night);
        sl.filter(x => x.sky).forEach(x => { if (placed[x.id]) s += withHomes(x); });
        // Erst die Boden-Deko (hinten zuerst), dann die Wesen – Wesen stehen immer VOR den Dingen
        // (sonst verschwindet z. B. ein Wesen hinter einer Picknickdecke, die etwas weiter vorne liegt)
        s += sl.filter(x => !x.sky && placed[x.id]).sort((p, q) => p.y - q.y).map(withHomes).join('');
        s += (animalsIn[reg.id] || []).sort((p, q) => p.y - q.y).map(o => o.html).join('');
        (map.finds || []).filter(f => f.region === reg.id).forEach(f => {
          const d = findById[f.type];
          if (d) s += `<g class="w-find" data-action="w-find" data-id="${f.id}" transform="translate(${reg.i * RW + f.x} ${f.y})">${d.d}</g>`;
        });
        // Tier versetzen: NUR die Pfoten-Plätze zeigen (keine Deko-Plätze)
        if (o.moving && !o.homesOnly) spotList([reg]).forEach(sp => {
          const occ = occupied[sp.id], me = occ === o.moving, cy = sp.y - sp.size / 2;
          s += `<g class="w-aspot ${occ ? 'full' : 'empty'} ${me ? 'me' : ''}" data-action="w-aspot" data-spot="${sp.id}">
            <circle cx="${sp.x}" cy="${cy}" r="${(sp.size * .6).toFixed(1)}" fill="rgba(255,255,255,${occ ? .15 : .6})" stroke="${me ? '#f2b01e' : '#fff'}" stroke-width="${me ? 3 : 2}" stroke-dasharray="${me ? '0' : '4 3'}"/>
            ${occ ? '' : `<text x="${sp.x}" y="${cy + 5}" font-size="${sp.size * .45}" text-anchor="middle">${COL.spotIcon}</text>`}</g>`;
        });
        if (o.edit && !o.moving) sl.forEach(x => {
          if (placingSky !== null && placingSky !== x.sky) return;
          const full = !!placed[x.id];
          const cy = x.sky ? x.y : x.y - 16 * x.s;
          s += `<g class="w-slot ${full ? 'full' : 'empty'} ${o.placing && !full ? 'pulse' : ''}" data-action="w-slot" data-slot="${x.id}">
            <circle cx="${x.x}" cy="${cy}" r="${15 * x.s}" fill="rgba(255,255,255,${full ? .2 : .55})" stroke="#fff" stroke-width="2" stroke-dasharray="4 3"/>
            ${full ? '' : x.sky ? `<text x="${x.x}" y="${cy + 5}" font-size="14" text-anchor="middle">✨</text>`
              : `<path d="M${x.x - 6 * x.s} ${cy} h${12 * x.s} M${x.x} ${cy - 6 * x.s} v${12 * x.s}" stroke="#14233a" stroke-width="2.4" stroke-linecap="round"/>`}</g>`;
        });
      } else {
        s = region(reg, c, owned, canUnlock(unlocked, reg.id) ? regionPrice(unlocked.length) : { need: regionNeed(reg) });
      }
      html += `<svg class="w-region" data-r="${reg.id}" viewBox="${reg.i * RW} 0 ${RW} ${H}" width="${dispW}" height="${dispH}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${reg.name}">${s}</svg>`;
    });
    return defs + `<div class="world-row">${html}</div>`;
  }

  function preview(gid) {
    const g = byId[gid];
    if (!g) return '';
    const c = { tod: 'nacht', sea: curSeason() };
    if (g.group === 'land') {
      if (g.art) return `<svg viewBox="0 0 80 60" aria-hidden="true">${g.art()}</svg>`;
      const ic = g.icon || { waldbach: '🏞️', bergbach: '🏔️', gletschersee: '🧊', fluss: '🌊', blumenmeer: '🌼', nordlicht: '🌌', milchstrasse: '🌠' }[g.id] || '🏞️';
      return `<svg viewBox="0 0 40 40" aria-hidden="true"><text x="20" y="28" font-size="22" text-anchor="middle">${ic}</text></svg>`;
    }
    if (g.sky) return `<svg viewBox="-40 -38 80 80" aria-hidden="true"><rect x="-40" y="-38" width="80" height="80" rx="10" fill="${COL.skyPreview}"/>${g.d(c)}</svg>`;
    return `<svg viewBox="-45 -90 90 95" aria-hidden="true">${g.d({ tod: 'tag', sea: c.sea })}</svg>`;
  }
  const previewFind = type => findById[type] ? `<svg viewBox="-8 -12 16 16" aria-hidden="true">${findById[type].d}</svg>` : '';

  // Allgemeiner Sternbild-Zeichner: fig = { n: Name, s: [[x,y]…], l: [[a,b]…], big: [i…] }; gold = Premium-Look
  function starfig(fig, night, gold) {
    const line = gold ? '#ffe9a8' : '#cfe3ff', star = gold ? '#ffd86b' : (night ? '#fff' : '#eaf4ff');
    let s = `<g stroke="${line}" stroke-width="${gold ? 1.1 : .9}" opacity="${night ? .6 : .75}">${fig.l.map(([a, b]) => `<line x1="${fig.s[a][0]}" y1="${fig.s[a][1]}" x2="${fig.s[b][0]}" y2="${fig.s[b][1]}"/>`).join('')}</g>`;
    fig.s.forEach(([x, y], i) => {
      const r = (fig.big || []).includes(i) ? (gold ? 3 : 2.7) : (gold ? 2.1 : 1.9);
      if (night || gold) s += `<circle cx="${x}" cy="${y}" r="${r * 2.5}" fill="${star}" opacity="${night ? .25 : .16}"/>`;
      s += `<circle cx="${x}" cy="${y}" r="${r}" fill="${star}"/>`;
    });
    if (night) s += `<text x="0" y="36" font-size="6.5" font-family="sans-serif" text-anchor="middle" fill="${line}" opacity=".8">${gold ? '✦ ' : ''}${fig.n}</text>`;
    return s;
  }

  /* ---------- Editionen ----------
     window.EDITION.world(H) kann Gebiete, Landschaftstypen, Farben, Laden, Gruppen und Fundstücke ersetzen.
     IDs der Tier-Edition bleiben davon unberührt; jede Edition hat ihre eigenen Daten. */
  const ED = window.EDITION;
  if (ED && ED.world) {
    const Hw = { RW, H, OL, WOOD, DWOOD, STONE, DSTONE, WATER, DWATER, COLS, flower, fir, books, shelfBooks, shade, prng, canopy, trunk, bareCrown,
      dots, decid, conifer, shrub, crown, creek, seaBand, starfig, CONST, leaf, bigPeak, puff, flagLine, stream, f1, peakOf, landCard };
    EW = ED.world(Hw);
    if (EW.regions) {
      Object.keys(SIG).forEach(k => delete SIG[k]);   // diese Eigenheiten gehören zu den Gebieten der Tier-Edition
      REGIONS.splice(0, REGIONS.length, ...EW.regions.map(([id, name, biome, need], i) => ({ id, name, biome, i, need })));
      Object.keys(regionById).forEach(k => delete regionById[k]);
      REGIONS.forEach(r => { regionById[r.id] = r; });
      START_REGIONS.splice(0, START_REGIONS.length, ...REGIONS.slice(0, 4).map(r => r.id));
      buildSlots();
    }
    if (EW.signatures) Object.assign(SIG, EW.signatures);
    if (EW.regions) Object.keys(HOMES).forEach(k => delete HOMES[k]);   // Gebäude der Tier-Gebiete gehören nicht zur Edition
    if (EW.homes) Object.assign(HOMES, EW.homes);
    if (EW.biomeHomes) { Object.keys(BIOME_HOMES).forEach(k => delete BIOME_HOMES[k]); Object.assign(BIOME_HOMES, EW.biomeHomes); }
    else if (EW.regions) Object.keys(BIOME_HOMES).forEach(k => delete BIOME_HOMES[k]);
    if (EW.biomeHeights) Object.assign(BIOME, EW.biomeHeights);
    if (EW.animalTop) Object.assign(ANIMAL_AREA.biomeTop, EW.animalTop);
    if (EW.sky) Object.assign(SKY, EW.sky);
    if (EW.land) Object.assign(LAND, EW.land);
    if (EW.colors) Object.assign(COL, EW.colors);
    if (EW.gadgets) {
      G.splice(0, G.length, ...EW.gadgets);
      Object.keys(byId).forEach(k => delete byId[k]);
      G.forEach(g => { byId[g.id] = g; });
    }
    if (EW.groups) { Object.keys(GROUPS).forEach(k => delete GROUPS[k]); Object.assign(GROUPS, EW.groups); }
    if (EW.finds) {
      FINDS.splice(0, FINDS.length, ...EW.finds);
      Object.keys(findById).forEach(k => delete findById[k]);
      FINDS.forEach(f => { findById[f.id] = f; });
    }
  }

  window.World = {
    RW, H, GADGETS: G, GROUPS, SLOTS, slotById, REGIONS, regionById, START_REGIONS, regionPrice, nextRegion, FINDS, byId, findById,
    canUnlock, choosableRegions, lockedRegions, regionNeed, landPreview, shownRegions,
    world, preview, previewFind, regionPreview, randomFind, timeOfDay, season, setSeason, curSeason, chest, animalCapacity, SPOTS_PER_REGION,
    placeAnimals, freeAnimalSpot, freeSpotsIn, homeWindows, homeBuildings, homeSeats, buildingsWith, housedAnimals, freeWindows, onMeadow, SEATS_PER_WIN,
  };
})();
