// Piksel art odayı SVG metni olarak çizer. Bağımlılığı yoktur.
export const W = 240, H = 120;

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const mul = (a, m) => hex(rgb(a).map((v, i) => v * m[i]));
const lerpA = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rnd = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const FONT = {
  0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71111', 8: '75757', 9: '75717',
  A: '25755', B: '65656', C: '34443', E: '74647', G: '34553', H: '55755', I: '72227', K: '55655', L: '44447',
  M: '57755', N: '75555', O: '25552', R: '65655', S: '34216', T: '72222', U: '55557', Y: '55222', Z: '71247',
};
const MONTHS = ['OCA', 'SUB', 'MAR', 'NIS', 'MAY', 'HAZ', 'TEM', 'AGU', 'EYL', 'EKI', 'KAS', 'ARA'];

export function sunInfo({ hour, month, day, lat, lon, tz }) {
  const R = Math.PI / 180;
  const n = Math.floor((month - 1) * 30.44 + day);
  const b = 2 * Math.PI * (n - 81) / 364;
  const eot = (9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)) / 60;
  const dec = 23.44 * R * Math.sin(2 * Math.PI * (284 + n) / 365);
  const noon = 12 + tz - lon / 15 - eot;
  const half = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat * R) * Math.tan(dec)))) / R / 15;
  let d = hour - noon; while (d > 12) d -= 24; while (d < -12) d += 24;
  const elev = Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(d * 15 * R)) / R;
  return { elev, d, half, sunrise: noon - half, sunset: noon + half };
}

export function seasonOf(month, lat = 41) {
  const s = ['winter', 'spring', 'summer', 'autumn'][Math.floor((month % 12) / 3)];
  return lat >= 0 ? s : { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' }[s];
}

export function renderRoom(o) {
  const { hour, month, day, lat = 41.01, weather = 'clear' } = o;
  const sun = sunInfo({ lon: 28.97, tz: 3, ...o, lat });
  const { elev, d, half } = sun;
  const season = seasonOf(month, lat);
  const wet = weather === 'rain' || weather === 'thunder';
  const overcast = { clear: 0, cloudy: .45, fog: .75, snow: .7, rain: .8, thunder: .95 }[weather] ?? 0;
  const dayT = Math.max(0, Math.min(1, (elev + 8) / 11));       // 0 gece, 1 gündüz
  const lampsOn = elev < 3 || (overcast >= .8 && elev < 14);

  // --- gökyüzü ---
  const keys = [[-14, '#0a0f2c', '#202858'], [-6, '#252c62', '#84507f'], [-1, '#4c4a8c', '#f2845c'], [3, '#6a7fc4', '#ffad6b'], [9, '#6fa6dc', '#ffd9a0'], [18, '#4c9ee2', '#bce4f6']];
  let i = 0; while (i < keys.length - 2 && elev > keys[i + 1][0]) i++;
  const kt = Math.max(0, Math.min(1, (elev - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
  const grey = mix('#181c2e', '#9aa8b5', dayT);
  const top = mix(mix(keys[i][1], keys[i + 1][1], kt), grey, overcast * .85);
  const bot = mix(mix(keys[i][2], keys[i + 1][2], kt), mix(grey, '#ffffff', .15 * dayT), overcast * .8);
  const outAmb = lerpA(season === 'winter' ? [.32, .36, .6] : [.2, .22, .42], lerpA([1, .82, .74], [1, 1, 1], Math.min(1, Math.max(0, elev / 15))), dayT).map(v => v * (1 - overcast * .25));

  // --- oda ışığı ---
  let amb = lerpA([.4, .38, .6], lerpA([1, .8, .7], [1, 1, 1], Math.min(1, Math.max(0, elev / 15))), dayT).map(v => v * (1 - overcast * .18));

  const out = [];
  const raw = (x, y, w, h, f, ex = '') => { out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"${ex}/>`); };
  const r = (x, y, w, h, f, ex) => raw(x, y, w, h, mul(f, amb), ex);
  const ext = (x, y, w, h, f, ex) => raw(x, y, w, h, mul(f, outAmb), ex);
  const disc = (fn, cx, cy, rad, f, ex) => { for (let y = -rad; y <= rad; y++) { const w = Math.round(Math.sqrt((rad + .4) ** 2 - y * y)); fn(cx - w, cy + y, w * 2 + 1, 1, f, ex); } };
  const text = (s, x, y, f, k = 1) => [...String(s)].forEach((c, n) => [...FONT[c]].forEach((row, yy) => { for (let b = 0; b < 3; b++) if (+row >> (2 - b) & 1) r(x + (n * 4 + b) * k, y + yy * k, k, k, f); }));
  const glow = (cx, cy, rad, f, op, cls = '') => {
    out.push(`<g class="${cls}" style="mix-blend-mode:screen" fill="${f}" fill-opacity="${op}">`);
    for (const k of [1, .9, .8, .7, .6, .5, .4, .3, .2]) { const R = Math.round(rad * k); let p = ''; for (let y = -R; y <= R; y += 2) { const w = Math.round(Math.sqrt(Math.max(0, R * R - y * y)) / 2) * 2; if (w) p += `M${cx - w} ${cy + y}h${2 * w}v2h${-2 * w}z`; } out.push(`<path d="${p}"/>`); }
    out.push('</g>');
  };

  // ================= duvar ve zemin =================
  r(0, 0, W, 94, '#5b7f86');
  for (let x = 4; x < W; x += 12) for (let y = 6 + (x / 12 | 0) % 2 * 6; y < 90; y += 12) r(x, y, 1, 1, '#6b9096');
  r(0, 0, W, 2, '#496a72');
  r(0, 94, W, 26, '#a4673f');
  [[94, 7], [101, 9], [110, 10]].forEach(([y, h], n) => { r(0, y + h - 1, W, 1, '#87502f'); for (let x = 14 + n * 17; x < W; x += 46) r(x, y, 1, h - 1, '#87502f'); });
  r(0, 91, W, 3, '#e8d9c0'); r(0, 94, W, 1, '#6f4028');

  // ================= pencere =================
  const X = 80, Y = 10, GW = 84, GH = 54;
  r(X - 4, Y - 3, GW + 8, GH + 7, '#c98d5a'); r(X - 4, Y - 3, GW + 8, 1, '#e3ad78'); r(X - 1, Y - 1, GW + 2, GH + 2, '#8d5735');
  out.push('<g clip-path="url(#oda-cam)">');
  for (let b = 0; b < 9; b++) raw(X, Y + b * 6, GW, 6, mix(top, bot, b / 8));

  const rs = rnd(77);
  if (elev < -3 && overcast < .7) for (let n = 0; n < 34; n++) {
    const x = X + Math.floor(rs() * GW), y = Y + Math.floor(rs() * 32);
    raw(x, y, 1, 1, n % 5 ? '#ffffff' : '#ffe9b0', ` opacity="${(Math.min(1, (-3 - elev) / 8) * (.5 + rs() * .5)).toFixed(2)}" class="${n % 3 ? '' : 'oda-tw'}" style="animation-delay:-${(rs() * 4).toFixed(1)}s"`);
  }
  if (overcast < .7) {
    if (elev > -4) {
      const sx = Math.round(X + GW * (.5 + d / (2.5 * half))), sy = Math.round(Y + 42 - Math.max(-4, elev) * .52), c = elev < 9 ? '#ffd08a' : '#fff3b8';
      disc(raw, sx, sy, 8, c, ' opacity=".25"'); disc(raw, sx, sy, 5, c);
    } else {
      const nd = d > 0 ? d - 12 : d + 12, mx = Math.round(X + GW * (.5 + nd / (2.6 * (12 - half)))), my = Math.round(Y + 10 + 12 * (nd / (12 - half)) ** 2);
      disc(raw, mx, my, 7, '#cfd8ff', ' opacity=".12"'); disc(raw, mx, my, 4, '#f4f1dc'); raw(mx - 2, my - 1, 2, 2, '#d5d0b8'); raw(mx + 1, my + 2, 1, 1, '#d5d0b8');
    }
  }
  // bulutlar
  const cc = mix(mix('#39406a', '#ffffff', dayT), grey, overcast * .7), cn = overcast > .5 ? 7 : overcast ? 5 : 2;
  for (let n = 0; n < cn; n++) {
    const y = Y + 3 + (n * 7) % 20, t = 70 + (n * 23) % 50, s = n % 2 ? 1 : 1.5;
    out.push(`<g class="oda-cl" opacity="${overcast ? .85 : .7}" style="animation-duration:${t}s;animation-delay:-${((n * .61 + .3) % 1 * t).toFixed(0)}s">`);
    raw(X - 34, y + 3, Math.round(22 * s), 3, cc); raw(X - 30, y + 1, Math.round(12 * s), 2, cc); raw(X - 27, y, Math.round(6 * s), 1, cc); out.push('</g>');
  }
  // tepeler
  const P = {
    winter: ['#a9bccb', '#dfe9ef', '#ffffff'], spring: ['#8fb59a', '#7cba6c', '#a4d67e'],
    summer: ['#7fae9a', '#55a058', '#7cc05c'], autumn: ['#b39a86', '#b98a4a', '#d2a652'],
  }[season];
  for (let x = 0; x < GW; x += 2) { const h = Math.round(19 + 4 * Math.sin(x / 9) + 3 * Math.sin(x / 17 + 2)); ext(X + x, Y + GH - h, 2, h, P[0]); }
  // evler
  [[3, 8, 14], [13, 7, 19], [21, 10, 12], [47, 9, 13], [73, 8, 15]].forEach(([x, w, h], n) => {
    const yy = Y + GH - 7 - h; ext(X + x, yy, w, h + 4, ['#c77f6a', '#d9b08c', '#9a8fb0', '#c9a27e', '#b57a7a'][n]);
    ext(X + x - 1, yy - 1, w + 2, 2, season === 'winter' ? '#f4f8fb' : '#7c4a44');
    for (let wy = yy + 3; wy < Y + GH - 9; wy += 4) for (let wx = x + 1; wx < x + w - 1; wx += 3) {
      const lit = lampsOn && rs() > (hour < 6 && hour > .5 ? .85 : .4);
      lit ? raw(X + wx, wy, 2, 2, '#ffd77a') : ext(X + wx, wy, 2, 2, '#4d5c78');
    }
  });
  for (let x = 0; x < GW; x += 2) { const h = Math.round(8 + 2 * Math.sin(x / 11 + 1)); ext(X + x, Y + GH - h, 2, h, P[1]); ext(X + x, Y + GH - h, 2, 1, P[2]); }
  // ağaç
  const tx = X + 65, ty = Y + 27;
  ext(tx, ty, 3, 24, '#6b4430'); ext(tx, ty, 1, 24, '#84573d');
  if (season === 'winter') {
    [[-1, 6, 1], [-2, 5, 1], [-3, 4, 1], [-4, 3, 1], [-5, 1, 3], [-7, 1, 1], [3, 9, 1], [4, 8, 1], [5, 7, 1], [6, 5, 2], [7, 3, 2], [1, -6, 6], [0, -7, 2], [2, -9, 4], [-1, 0, 1], [-2, -2, 2], [-3, -4, 2], [3, 0, 1], [4, -2, 2], [5, -4, 2]].forEach(([x, y, h]) => { ext(tx + x, ty + y, 1, h, '#6b4430'); ext(tx + x, ty + y - 1, 1, 1, '#ffffff'); });
  } else {
    const L = { spring: ['#d9799f', '#f3a6c0', '#ffd3df'], summer: ['#2f7a45', '#439a50', '#6fbd5c'], autumn: ['#b5482a', '#dc7431', '#f2a541'] }[season];
    [[-5, 0, 6], [7, 0, 6], [1, -6, 7], [1, 1, 6]].forEach(([x, y, q]) => disc(ext, tx + x, ty + y, q, L[0]));
    [[-6, -2, 4], [6, -2, 4], [0, -8, 5], [1, 0, 3]].forEach(([x, y, q]) => disc(ext, tx + x, ty + y, q, L[1]));
    for (let n = 0; n < 20; n++) ext(tx - 9 + Math.floor(rs() * 18), ty - 12 + Math.floor(rs() * 13), 2, 1, L[2]);
  }
  if (weather === 'fog') for (let n = 0; n < 5; n++) raw(X, Y + 16 + n * 8, GW, 8, mix('#2a3046', '#d5dde2', dayT), ` opacity="${.28 + n * .09}"`);
  // yağış ve mevsim parçacıkları
  const fall = (n, cls, w, h, cols, dur) => { for (let k = 0; k < n; k++) { const t = dur * (.8 + rs() * .5); raw(X + Math.floor(rs() * GW), Y - 4, w, h, cols[k % cols.length], ` class="${cls}" style="animation-duration:${t.toFixed(2)}s;animation-delay:-${(rs() * t).toFixed(2)}s"`); } };
  const lum = mix('#8b93bd', '#ffffff', dayT);
  if (wet) fall(46, 'oda-rain', 1, 4, [mix('#6f86b8', '#d5e8f5', dayT)], .7);
  else if (weather === 'snow') fall(48, 'oda-drift', 1, 1, [lum, lum, '#ffffff'], 6);
  else if (season === 'winter') fall(14, 'oda-drift', 1, 1, [lum], 9);
  else if (season === 'spring') fall(9, 'oda-drift', 2, 1, [mul('#ffc2d4', outAmb)], 10);
  else if (season === 'autumn') fall(10, 'oda-drift', 2, 1, [mul('#e08a35', outAmb), mul('#c4522c', outAmb)], 8);
  else if (elev < -2) for (let n = 0; n < 9; n++) raw(X + 5 + Math.floor(rs() * 74), Y + 34 + Math.floor(rs() * 16), 1, 1, '#eaff7a', ` class="oda-tw" style="animation-delay:-${(rs() * 4).toFixed(1)}s"`);
  if (weather === 'thunder') raw(X, Y, GW, GH, '#e8ecff', ' class="oda-flash"');
  if (season === 'winter' || weather === 'snow') { ext(X, Y + GH - 2, GW, 2, '#ffffff'); ext(X + 6, Y + GH - 3, 14, 1, '#ffffff'); ext(X + 60, Y + GH - 3, 18, 1, '#ffffff'); }
  // cam yansıması
  for (let n = 0; n < 12; n++) { raw(X + 24 - n, Y + 3 + n, 3, 1, '#ffffff', ' opacity=".13"'); raw(X + 68 - n, Y + 3 + n, 2, 1, '#ffffff', ' opacity=".1"'); }
  out.push('</g>');
  r(X + 41, Y, 2, GH, '#c98d5a'); r(X, Y + 16, GW, 2, '#c98d5a'); r(X, Y + 18, GW, 1, '#8d5735');
  r(X - 7, Y + GH + 3, GW + 14, 3, '#dba06b'); r(X - 7, Y + GH + 6, GW + 14, 1, '#87532f');
  // perdeler
  r(66, 5, 112, 2, '#7a4a35'); r(64, 4, 3, 4, '#d8a24a'); r(177, 4, 3, 4, '#d8a24a');
  [[68, 1], [164, -1]].forEach(([x, s]) => {
    for (let k = 0; k < 13; k++) { const c = ['#d9705f', '#c75e52', '#b04f49'][k % 3]; const col = s > 0 ? x + k : x + 12 - k;
      const cut = k > 8 ? (k - 8) * 6 : 0; r(col, 7, 1, 50 - cut, c); if (k < 9) r(col, 57 - cut, 1, 18, c); }
    r(s > 0 ? x : x + 4, 50, 9, 2, '#efc36a');
  });

  // ================= kitaplık =================
  r(8, 22, 46, 80, '#8a5535'); r(8, 22, 46, 2, '#b8774a'); r(11, 26, 40, 73, '#51301f');
  const bc = ['#d9705f', '#e9b44c', '#5aa39a', '#7a6fb0', '#e8d9c0', '#4f7fb5', '#9fbf6a'], rb = rnd(41);
  for (let s = 0; s < 4; s++) {
    const base = 42 + s * 18; r(11, base, 40, 2, '#a86a41');
    let x = 12; const stop = [50, 36, 50, 34][s];
    while (x < stop - 2) { const w = 2 + Math.floor(rb() * 3), h = 9 + Math.floor(rb() * 5), c = bc[Math.floor(rb() * 7)]; if (x + w > stop) break; if (rb() > .1) { r(x, base - h, w, h, c); r(x, base - h + 2, w, 1, mix(c, '#ffffff', .35)); r(x + w - 1, base - h, 1, h, mix(c, '#000000', .25)); } x += w; }
  }
  r(41, 56, 6, 4, '#e8d9c0'); r(42, 51, 1, 5, '#4d8f55'); r(44, 49, 1, 7, '#6db668'); r(46, 52, 1, 4, '#4d8f55'); r(40, 53, 2, 1, '#6db668');
  r(38, 85, 10, 11, '#d8a24a'); r(39, 86, 8, 9, '#87b5c9'); r(39, 92, 8, 3, '#5f9560'); r(44, 87, 2, 2, '#fff3b8');
  r(8, 102, 3, 3, '#6a3f28'); r(51, 102, 3, 3, '#6a3f28');
  // rafın üstü
  r(14, 17, 12, 5, '#c9905c'); r(14, 17, 12, 1, '#e3ad78'); r(18, 19, 4, 1, '#6a3f28');
  disc(r, 42, 14, 5, '#4f8fb5'); r(39, 11, 4, 3, '#7dba6c'); r(43, 15, 3, 2, '#7dba6c'); r(41, 20, 3, 1, '#d8a24a'); r(39, 21, 7, 1, '#d8a24a');

  // ================= sağ duvar =================
  disc(r, 193, 24, 8, '#7a4a35'); disc(r, 193, 24, 6, '#f6ecd6');
  [[0, -5], [5, 0], [0, 5], [-5, 0]].forEach(([x, y]) => r(193 + x, 24 + y, 1, 1, '#a08468'));
  const hand = (a, len, c) => { for (let q = 0; q <= len; q++) r(193 + Math.round(Math.sin(a) * q), 24 - Math.round(Math.cos(a) * q), 1, 1, c); };
  hand((hour % 12) / 12 * 2 * Math.PI, 3, '#3a2c3a'); hand((hour % 1) * 2 * Math.PI, 5, '#d9705f');
  r(211, 15, 19, 26, '#4b6a72'); r(210, 14, 19, 26, '#fbf4e4'); r(210, 14, 19, 9, '#d9584f');
  text(MONTHS[month - 1], 214, 16, '#ffffff');
  const ds = String(day); text(ds, ds.length === 1 ? 217 : 213, 26, '#3a2c3a', 2);
  // tablo: gün batımında Kız Kulesi
  r(188, 43, 38, 27, '#6a3f28');
  [['#6f6aa8', 4], ['#a878a8', 4], ['#e08a8a', 4], ['#f5ac78', 3], ['#ffcf8a', 2]].reduce((y, [c, h]) => { r(189, y, 36, h, c); return y + h; }, 44);
  disc(r, 195, 57, 3, '#fff0c2');
  // karşı kıyı: cami ve minareler
  [[189, 59, 36, 2], [214, 57, 7, 2], [215, 56, 5, 1], [217, 55, 1, 1], [212, 53, 1, 6], [222, 53, 1, 6], [190, 58, 3, 1], [201, 58, 3, 1]].forEach(q => r(...q, '#9a6488'));
  r(189, 61, 36, 8, '#4a6fa0'); r(189, 61, 36, 1, '#7f93bd');
  [[193, 62, 5], [194, 64, 4], [192, 66, 5], [195, 68, 2]].forEach(([x, y, w]) => r(x, y, w, 1, '#ffd9a0'));
  [[216, 63, 5], [220, 66, 4], [200, 67, 3], [213, 68, 4]].forEach(([x, y, w]) => r(x, y, w, 1, '#7f9fc8'));
  // adacık, alçak bina, kule
  r(198, 61, 19, 1, '#8a7a70'); r(199, 62, 17, 1, '#5a5058');
  r(200, 57, 15, 4, '#f3e6cc'); r(199, 56, 17, 1, '#a8483c'); [201, 203, 211, 213].forEach(x => r(x, 58, 1, 2, '#5a4a58'));
  r(205, 51, 5, 10, '#fff6e0'); r(209, 51, 1, 10, '#d8c4a4'); r(207, 53, 1, 2, '#5a4a58'); r(207, 58, 1, 3, '#5a4a58');
  r(204, 50, 7, 1, '#8a5a48'); r(206, 48, 3, 2, '#fff6e0'); r(207, 48, 1, 2, '#5a4a58');
  r(205, 47, 5, 1, '#4b5570'); r(206, 46, 3, 1, '#4b5570'); r(207, 44, 1, 2, '#4b5570'); r(208, 44, 2, 1, '#e0392f');
  [[205, 63, 5], [206, 65, 3], [205, 67, 4]].forEach(([x, y, w]) => r(x, y, w, 1, '#d8cfc4'));

  // ================= yatak =================
  r(236, 68, 4, 40, '#8a5535'); r(236, 68, 4, 2, '#b8774a'); r(190, 84, 4, 24, '#8a5535'); r(190, 84, 4, 2, '#b8774a');
  r(194, 98, 42, 6, '#a86a41'); r(194, 90, 42, 8, '#efe3cf');
  r(220, 83, 15, 8, '#fbf4e4'); r(219, 85, 1, 5, '#fbf4e4'); r(220, 90, 15, 1, '#cdbfa8');
  r(194, 86, 25, 13, '#5f7fb8'); r(194, 86, 25, 1, '#86a4d6'); r(215, 86, 4, 13, '#e8d9c0');
  for (let x = 196; x < 214; x += 5) for (let y = 89; y < 98; y += 4) r(x + (y % 8 ? 0 : 2), y, 1, 1, '#a9c0e6');

  // ================= halı, masa =================
  for (let y = 0; y < 9; y++) { const q = Math.abs(y - 4), w = 98 - q * 4; r(122 - w / 2, 109 + y, w, 1, y === 0 || y === 8 ? '#b04f49' : y === 1 || y === 7 ? '#efc36a' : '#d9705f'); }
  for (let x = 88; x < 156; x += 8) { r(x, 113, 3, 1, '#fbf4e4'); r(x + 1, 112, 1, 3, '#fbf4e4'); }
  r(66, 85, 112, 9, '#4f5f68', ' opacity=".35"');
  r(68, 84, 4, 25, '#8a5535'); r(68, 84, 1, 25, '#a86a41');
  r(150, 84, 28, 25, '#9a603c'); [86, 94, 102].forEach(y => { r(152, y, 24, 6, '#b8774a'); r(162, y + 2, 4, 1, '#f0cf8a'); });
  r(63, 80, 119, 4, '#c98d5a'); r(63, 80, 119, 1, '#e8b683'); r(63, 83, 119, 1, '#8d5735');
  // tabure
  r(107, 97, 30, 4, '#5aa39a'); r(107, 97, 30, 1, '#80c4b8'); r(110, 101, 3, 11, '#7a4a35'); r(131, 101, 3, 11, '#7a4a35'); r(113, 106, 18, 1, '#7a4a35');

  // kitap yığını, kupa, bitki
  r(86, 77, 15, 3, '#5aa39a'); r(88, 74, 12, 3, '#e9b44c'); r(87, 71, 11, 3, '#7a6fb0'); r(88, 78, 11, 1, '#80c4b8');
  r(146, 74, 6, 6, '#fbf4e4'); r(152, 75, 2, 1, '#fbf4e4'); r(153, 76, 1, 2, '#fbf4e4'); r(152, 78, 1, 1, '#fbf4e4'); r(147, 74, 4, 1, '#6b4030'); r(146, 77, 6, 1, '#d9705f');
  r(166, 72, 10, 8, '#4f7fb5'); r(165, 71, 12, 2, '#7fa9d8');
  [[170, 60, 2, 11, 0], [167, 63, 2, 8, 1], [174, 62, 2, 9, 1], [164, 65, 3, 3, 0], [175, 64, 3, 4, 0], [168, 58, 3, 5, 1], [172, 57, 3, 6, 0], [163, 67, 2, 2, 1], [177, 67, 2, 2, 1]].forEach(([x, y, w, h, c]) => r(x, y, w, h, c ? '#6db668' : '#3f8a52'));

  // laptop
  r(105, 57, 34, 22, '#24262d'); r(105, 57, 34, 1, '#4a4e5a'); r(106, 58, 32, 20, '#111217'); r(102, 78, 40, 2, '#24262d'); r(102, 78, 40, 1, '#4a4e5a'); r(118, 78, 8, 1, '#17181d'); r(102, 80, 40, 1, '#7c5236');
  raw(107, 59, 30, 17, '#1b2036'); raw(107, 59, 30, 2, '#313a5c');
  raw(108, 59, 1, 1, '#ff6b5e'); raw(110, 59, 1, 1, '#ffc44d'); raw(112, 59, 1, 1, '#5fd07a');
  const code = [[0, 5, 'b'], [6, 8, 'w'], [2, 4, 'p'], [7, 9, 'g'], [4, 7, 'y'], [12, 6, 'w'], [4, 5, 'p'], [10, 4, 'b'], [2, 10, 'g'], [0, 3, 'b']];
  const ln = [0, 0, 1, 1, 2, 2, 3, 3, 4, 5], col = { b: '#6fb7ff', w: '#dfe6f5', p: '#d79bff', g: '#8fe39a', y: '#ffd37a' };
  code.forEach(([x, w, c], n) => raw(109 + x, 62 + ln[n] * 2, w, 1, col[c], ` class="oda-type" style="animation-delay:${(n * .7).toFixed(1)}s"`));
  raw(113, 72, 1, 2, '#ffffff', ' class="oda-cur"');
  // buhar
  [[148, 0], [150, 1.4]].forEach(([x, t]) => raw(x, 71, 1, 2, '#ffffff', ` class="oda-steam" style="animation-delay:-${t}s"`));

  // masa lambası
  r(71, 78, 10, 2, '#d8a24a'); r(75, 66, 2, 12, '#b9833a'); r(76, 63, 2, 4, '#b9833a');
  const sh = lampsOn ? raw : r;
  sh(74, 57, 8, 2, lampsOn ? '#ffcf70' : '#efc36a'); sh(72, 59, 12, 2, lampsOn ? '#ffc25c' : '#e0ad50'); sh(70, 61, 16, 3, lampsOn ? '#ffb347' : '#d8a24a');
  if (lampsOn) raw(74, 64, 8, 1, '#fff6d0');

  // Clawd: gündüz masada, 23:00-07:00 arası yatakta uyur
  const asleep = hour >= 23 || hour < 7, cx = asleep ? 201 : 155, cy = asleep ? 80 : 73, co = asleep ? '#ffa27c' : '#d97757';
  out.push(`<g class="${asleep ? 'oda-nefes' : 'oda-hop'}">`);
  r(cx + 1, cy, 8, 5, co); r(cx, cy + 2, 10, 2, co);
  if (asleep) { r(cx + 2, cy + 2, 2, 1, '#2a1a1a'); r(cx + 6, cy + 2, 2, 1, '#2a1a1a'); r(cx + 1, cy + 5, 8, 1, co); }
  else {
    [1, 3, 6, 8].forEach(x => r(cx + x, cy + 5, 1, 2, co));
    r(cx + 3, cy + 1, 1, 2, '#2a1a1a'); r(cx + 6, cy + 1, 1, 2, '#2a1a1a');
    r(cx + 3, cy + 1, 4, 1, co, ' class="oda-kirp"');
  }
  out.push('</g>');
  if (asleep) [0, 1.5].forEach(t => out.push(`<path class="oda-zzz" style="animation-delay:-${t}s" fill="#dfe6f5" d="M211 77h3v1h-1v1h1v1h-3v-1h1v-1h-1z"/>`));

  // ışıklı tel
  const xmas = (month === 12 && day >= 15) || (month === 1 && day <= 7);
  const lc = xmas ? ['#ff6b5e', '#7fe08a', '#ffd166', '#6fb7ff'] : ['#ffdc8a'];
  for (let x = 0; x < W; x++) { const y = 3 + Math.round(5 * Math.sin((x % 48) / 48 * Math.PI)); r(x, y, 1, 1, '#33434c'); if (x % 12 === 6) { const c = lc[(x / 12 | 0) % lc.length]; lampsOn ? (raw(x - 2, y, 5, 5, c, ' opacity=".22"'), raw(x - 1, y + 1, 3, 3, c, ` class="oda-bulb" style="animation-delay:-${(x % 5) * .8}s"`)) : r(x - 1, y + 1, 2, 2, mix(c, '#e8e0d0', .45)); } }

  // ================= ışıklar =================
  if (lampsOn) {
    const k = 1 - dayT * .5;
    glow(78, 68, 46, '#ff9d45', (.05 * k).toFixed(3), 'oda-warm');
    glow(122, 72, 26, '#5a86ff', (.032 * k).toFixed(3));
  } else if (overcast < .5) {
    const sl = Math.round(-d * 3), op = (.1 * Math.min(1, elev / 15) * (1 - overcast)).toFixed(3);
    [[X, 40], [X + 44, 40]].forEach(([x, w]) => { let p = ''; for (let y = 94; y < 120; y += 2) { const s = -Math.round(sl * (y - 94) / 14); p += `M${x + s} ${y}h${w}v2h${-w}z`; } out.push(`<path d="${p}" fill="#fff0b8" fill-opacity="${op}"/>`); });
  }
  if (weather === 'thunder') raw(0, 0, W, H, '#dfe6ff', ' class="oda-flash2"');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="960" height="480" shape-rendering="crispEdges" role="img" aria-label="Piksel art oda">
<style>
.oda-tw{animation:oda-tw 4s steps(4) infinite}@keyframes oda-tw{50%{opacity:.1}}
.oda-cl{animation:oda-cl 90s linear infinite}@keyframes oda-cl{to{transform:translateX(124px)}}
.oda-rain{animation:oda-rain .7s linear infinite}@keyframes oda-rain{to{transform:translate(-6px,60px)}}
.oda-drift{animation:oda-drift 8s linear infinite}@keyframes oda-drift{25%{transform:translate(3px,15px)}50%{transform:translate(-1px,30px)}75%{transform:translate(3px,45px)}to{transform:translate(0,60px)}}
.oda-flash{opacity:0;animation:oda-fl 7s infinite}.oda-flash2{opacity:0;animation:oda-fl2 7s infinite}
@keyframes oda-fl{0%,91%,94%,100%{opacity:0}92%{opacity:.7}95%{opacity:.4}}@keyframes oda-fl2{0%,91%,94%,100%{opacity:0}92%{opacity:.12}95%{opacity:.07}}
.oda-type{animation:oda-type 14s step-end infinite backwards}@keyframes oda-type{0%{opacity:0}3%,100%{opacity:1}}
.oda-cur{animation:oda-cur 1.1s step-end infinite}@keyframes oda-cur{50%{opacity:0}}
.oda-steam{animation:oda-st 2.8s steps(7) infinite}@keyframes oda-st{0%{opacity:0}30%{opacity:.6}to{opacity:0;transform:translate(1px,-9px)}}
.oda-hop{animation:oda-hop 9s step-end infinite}@keyframes oda-hop{0%,90%,94%,98%{transform:none}92%,96%{transform:translateY(-2px)}}
.oda-nefes{animation:oda-nefes 4s step-end infinite}@keyframes oda-nefes{50%{transform:translateY(1px)}}
.oda-kirp{opacity:0;animation:oda-kirp 5s step-end infinite}@keyframes oda-kirp{0%,97%{opacity:0}94%{opacity:1}}
.oda-zzz{animation:oda-zzz 3s steps(8) infinite}@keyframes oda-zzz{0%{opacity:0}30%{opacity:.8}to{opacity:0;transform:translate(5px,-9px)}}
.oda-bulb{animation:oda-bulb 4s steps(3) infinite}@keyframes oda-bulb{50%{opacity:.6}}
.oda-warm{animation:oda-warm 6s steps(4) infinite}@keyframes oda-warm{50%{opacity:.88}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<clipPath id="oda-cam"><rect x="${X}" y="${Y}" width="${GW}" height="${GH}"/></clipPath>
${out.join('')}
</svg>`;
}
