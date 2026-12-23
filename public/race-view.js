// Draws a race from behind each player's kart. One player gets the whole picture; two to four share it.
import { standings } from './kart.js';
import { W, H, clamp, mix, ease, rnd, shade, rect, round, poly, oval, line, gradient, ball, words, looks, tree, cloud, still, confetti } from './art.js';

const ROAD = 21, STEP = 11, AHEAD = 40, BEHIND = 34, HIGH = 19; // road half-width, segment length, how many, camera distance and height
const LOOKS = {
  'Seabreeze Circuit': { sky: ['#3aa9e8', '#c9f0fb'], grass: ['#8fd694', '#82cc89'], road: ['#69788a', '#637284'], kerb: ['#ffffff', '#ef6f5e'], far: '#4fb3d9', hill: '#63b98c', side: 'palm' },
  'Copper Canyon': { sky: ['#f0965e', '#ffe3ae'], grass: ['#e2ab72', '#d99f66'], road: ['#8d6f63', '#856759'], kerb: ['#ffffff', '#c8553d'], far: '#c9764f', hill: '#b7623f', side: 'cactus' },
  'Starlight Ring': { sky: ['#14143c', '#5b4a9c'], grass: ['#2d3a75', '#28346b'], road: ['#5a6199', '#535a90'], kerb: ['#8df0ff', '#c78cff'], far: '#3b3f86', hill: '#2a2c66', side: 'star' }
};
const bend = (race, d) => Math.sin(d / race.course.length * Math.PI * 4) * race.course.curve;
const rise = (race, d) => Math.sin(d / race.course.length * Math.PI * 6) * 26 + Math.sin(d / race.course.length * Math.PI * 14) * 7;
const ORDINAL = ['1st', '2nd', '3rd', '4th'];

export function drawRace(ctx, race, now = 0, calm = false, card = false) {
  const humans = race.racers.filter(p => !p.bot), n = humans.length, gap = 3;
  const boxes = n === 1 ? [[0, 0, W, H]] : n === 2 ? [[0, 0, W / 2 - gap, H], [W / 2 + gap, 0, W / 2 - gap, H]]
    : [[0, 0], [1, 0], [0, 1], [1, 1]].slice(0, n).map(([x, y]) => [x * (W / 2 + gap), y * (H / 2 + gap), W / 2 - gap, H / 2 - gap]);
  if (n > 1) rect(ctx, 0, 0, W, H, '#17324a');
  const order = standings(race);
  humans.forEach((p, i) => {
    const [x, y, w, h] = boxes[i];
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y);
    view(ctx, race, p, w, h, now, order, n, calm, card); ctx.restore();
  });
  if (n === 3) table(ctx, race, order, W / 2 + gap, H / 2 + gap, W / 2 - gap, H / 2 - gap);
  if (card) return;
  progress(ctx, race, order, n);
  if (race.time < 0) {
    const left = Math.ceil(-race.time), t = left + race.time; // 0 to 1 within each second
    for (let i = 0; i < 3; i++) ball(ctx, 430 + i * 70, 200, 25, i < 4 - left ? '#ff6a55' : '#46525e', .4);
    words(ctx, String(left), 500, 300, 120 + (calm ? 0 : t * 30), '#ffffff');
  } else if (race.time < .9) { for (let i = 0; i < 3; i++) ball(ctx, 430 + i * 70, 200, 25, '#5fdc83', .5); words(ctx, 'GO!', 500, 300, 130, '#ffe169'); }
}

function view(ctx, race, me, w, h, now, order, n, calm, card) {
  const L = LOOKS[race.course.name] || LOOKS['Seabreeze Circuit'], small = n > 2 ? .62 : n === 2 ? .8 : 1;
  const speed = me.speed / 110, boost = me.boost > 0 && me.finishTime === null, base = me.distance - BEHIND;
  const f = h * (n === 2 ? .62 : 1.02) * (boost && !calm ? .93 : 1), horizon = h * .4, centre = w / 2;
  const camX = me.lane * ROAD * .82, camY = rise(race, me.distance) + HIGH;
  const jolt = calm ? 0 : (me.stun > 0 ? Math.sin(now * .05) * 7 : Math.abs(me.lane) > race.course.width && me.speed > 10 ? Math.sin(now * .06) * 3 : 0);
  ctx.translate(jolt, jolt * .4);
  // sky and distant land, sliding as the road turns
  const turn = -Math.cos(me.distance / race.course.length * Math.PI * 4) * race.course.curve * 260;
  rect(ctx, -10, -10, w + 20, horizon + 60, gradient(ctx, 0, 0, 0, horizon + 20, L.sky));
  if (L.side === 'star') {
    for (let i = 0; i < 70; i++) { const x = ((rnd(i) * 1400 - turn * .5) % 1400 + 1400) % 1400 - 100; if (x < w + 5) oval(ctx, x, rnd(i + 80) * horizon * .95, 1 + rnd(i + 160) * 1.6, 1 + rnd(i + 160) * 1.6, `rgba(255,255,255,${.45 + .5 * Math.abs(Math.sin(now * .001 + i))})`); }
    ball(ctx, w * .76 - turn * .12, horizon * .34, 40 * small, '#ffe9b0', 0); ctx.strokeStyle = '#ffc9a0'; ctx.lineWidth = 6 * small; ctx.beginPath(); ctx.ellipse(w * .76 - turn * .12, horizon * .34, 66 * small, 15 * small, -.3, 0, Math.PI * 2); ctx.stroke();
  } else {
    oval(ctx, w * .74 - turn * .1, horizon * .32, 34 * small, 34 * small, '#fff8d8');
    for (let i = 0; i < 5; i++) { const x = ((rnd(i) * 1300 - turn * .4 + now * .005) % 1300 + 1300) % 1300 - 120; if (x < w + 80) cloud(ctx, x, horizon * (.12 + rnd(i + 5) * .42), (.55 + rnd(i + 3) * .5) * small, .8); }
  }
  ridge(ctx, w, horizon + 18, 54 * small, L.far, turn * .5, L.side === 'cactus'); ridge(ctx, w, horizon + 26, 34 * small, L.hill, turn, L.side === 'cactus');
  rect(ctx, -10, horizon + 16, w + 20, h, L.grass[0]);

  // walk along the road, near to far, then paint it far to near
  const first = Math.floor(base / STEP), rows = [];
  let x = 0, dx = 0;
  const offset = base / STEP - first;
  for (let i = 0; i <= AHEAD; i++) {
    const d = (first + i) * STEP, z = Math.max(3, d - base), k = f / z;
    rows.push({ d, z, k, sx: centre + (x - camX) * k, sy: horizon + (camY - rise(race, d)) * k, i: first + i });
    dx += bend(race, d) * .19 * (i ? 1 : 1 - offset); x += dx;
  }
  const at = (d, lane) => { // any point of the road in this view
    const q = (d - base) / STEP + offset, i = clamp(Math.floor(q), 0, AHEAD - 1), a = rows[i], b = rows[i + 1], z = Math.max(3, d - base), k = f / z;
    const t = clamp(q - i, 0, 1), wx = mix((a.sx - centre) / a.k, (b.sx - centre) / b.k, t);
    return [centre + (wx + lane * ROAD) * k, horizon + (camY - rise(race, d)) * k, k];
  };
  const half = ROAD * race.course.width;
  let clip = h + 20;
  const things = [];
  for (let i = 0; i < AHEAD; i++) {
    const a = rows[i], b = rows[i + 1];
    a.hidden = b.sy >= clip; if (b.sy < clip) { a.top = clip; clip = b.sy; }
  }
  for (let i = AHEAD - 1; i >= 0; i--) {
    const a = rows[i], b = rows[i + 1], odd = Math.floor(a.i / 2) % 2 === 0 ? 0 : 1;
    if (!a.hidden && a.sy > b.sy) {
      rect(ctx, -10, b.sy - .5, w + 20, a.sy - b.sy + 1.5, L.grass[odd]);
      const strip = (l, r, color) => poly(ctx, [[b.sx + l * b.k, b.sy - .5], [b.sx + r * b.k, b.sy - .5], [a.sx + r * a.k, a.sy + 1], [a.sx + l * a.k, a.sy + 1]], color);
      strip(-half - 2.6, half + 2.6, L.kerb[odd]); strip(-half, half, L.road[odd]);
      if (odd) { strip(-.35, .35, 'rgba(255,255,255,.7)'); }
      const start = ((a.i * STEP) % race.course.length + race.course.length) % race.course.length < STEP;
      if (start) for (let r = 0; r < 2; r++) for (let c = 0; c < 10; c++) {
        const y1 = r / 2, y2 = (r + 1) / 2, l = -half + c * half / 5, rr = l + half / 5, q = (e, u) => [mix(a.sx + e * a.k, b.sx + e * b.k, u), mix(a.sy, b.sy, u)];
        poly(ctx, [q(l, y2), q(rr, y2), q(rr, y1), q(l, y1)], (r + c) % 2 ? '#ffffff' : '#22323f');
      }
    }
  }
  // roadside things, item boxes, the arch and the karts, far to near
  const near = Math.ceil(base / 44), far = base + (AHEAD - 1) * STEP;
  for (let j = near; j * 44 < far; j++) for (const side of [-1, 1]) if (rnd(j * 2 + side) > .22) things.push({ d: j * 44, draw: () => { const q = at(j * 44, side * (race.course.width + .75 + rnd(j + side * 3) * 1.5)); if (visible(j * 44)) scenery(ctx, L.side, q, j + side * .5, now); } });
  const boxAt = (me.box + 1) * 450;
  if (boxAt < far && boxAt > base + 6) for (const lane of [-.6, 0, .6]) things.push({ d: boxAt, draw: () => { const [bx, by, k] = at(boxAt, lane * race.course.width), s = k * 6.4; itemBox(ctx, bx, by - s * .9 - Math.sin(now * .005 + lane) * s * .12, s, now); } });
  const lap = race.course.length, gate = Math.ceil((base + 4) / lap) * lap;
  if (gate < far) things.push({ d: gate + .5, draw: () => arch(ctx, at(gate, 0), half, gate >= lap * 3 ? 'FINISH' : 'START') });
  for (const p of race.racers) {
    let d = p.distance; if (p !== me) { let gapTo = (d - me.distance) % lap; if (gapTo > lap / 2) gapTo -= lap; if (gapTo < -lap / 2) gapTo += lap; d = me.distance + gapTo; }
    if (d - base < 8 || d > far || (p !== me && p.finishTime !== null)) continue;
    things.push({ d: d + (p === me ? -.2 : 0), draw: () => { const q = at(d, p.lane); ctx.globalAlpha = p !== me && d < me.distance ? .4 : 1; if (p === me || visible(d)) kart(ctx, q[0], q[1], q[2] * 11, p, now, p === me ? 0 : clamp((q[0] - centre) / w * 1.2, -.5, .5)); ctx.globalAlpha = 1; if (p !== me && d > me.distance && q[2] > .9) words(ctx, p.bot ? 'CPU' : p.name, q[0], q[1] - q[2] * 15, clamp(q[2] * 5, 13, 24), '#ffffff'); } });
  }
  function visible(d) { const i = clamp(Math.floor((d - base) / STEP + offset), 0, AHEAD - 1); return !rows[i].hidden; }
  things.sort((a, b) => b.d - a.d).forEach(t => t.draw());
  if (boost && !calm) for (let i = 0; i < 18; i++) { const a = rnd(i) * Math.PI * 2, r = (.35 + ((now * .0022 + rnd(i + 9)) % 1) * .6) * w * .62; line(ctx, centre + Math.cos(a) * r, h * .5 + Math.sin(a) * r * .62, centre + Math.cos(a) * r * 1.16, h * .5 + Math.sin(a) * r * .72, 'rgba(255,255,255,.5)', 3 * small); }
  ctx.translate(-jolt, -jolt * .4);
  if (card) return;
  // this player's own read-outs
  const place = order.indexOf(me) + 1, done = me.finishTime !== null, top = n === 2 ? 66 : 26, edge = n === 1 ? 26 : 16;
  words(ctx, ORDINAL[place - 1], w - edge, h - 44 * small - 8, 70 * small, ['#ffd84d', '#e9f1f6', '#f0a873', '#ffffff'][place - 1], { align: 'right' });
  words(ctx, `Lap ${Math.min(3, Math.floor(me.distance / lap) + 1)}/3`, w - edge, h - 96 * small - 10, 25 * small + 3, '#ffffff', { align: 'right' });
  if (n > 1) words(ctx, me.name, centre, top, 24 * small + 3, shade(me.color, .45));
  const size = 78 * small, ix = edge, iy = h - size - 16;
  round(ctx, ix, iy, size, size, 16 * small, 'rgba(16,40,60,.55)'); ctx.lineWidth = 4 * small; ctx.strokeStyle = me.item ? '#ffe169' : 'rgba(255,255,255,.7)'; ctx.beginPath(); ctx.roundRect(ix, iy, size, size, 16 * small); ctx.stroke();
  if (me.item) { item(ctx, me.item, ix + size / 2, iy + size / 2, size * .36, now); words(ctx, `A · ${me.item}`, ix + size + 12 * small, iy + size / 2, 22 * small + 3, '#ffffff', { align: 'left' }); }
  if (me.drift > .1 && !done) { const bw = 130 * small, bx = centre - bw / 2; round(ctx, bx, h - 26 * small, bw, 13 * small, 7 * small, 'rgba(16,40,60,.6)'); round(ctx, bx, h - 26 * small, bw * clamp(me.drift / 1.5, .08, 1), 13 * small, 7 * small, me.drift > .65 ? '#ffb52e' : '#8fd8ff'); if (me.drift > .65) words(ctx, 'Let go!', centre, h - 46 * small, 24 * small + 2, '#ffe169'); }
  if (done) { words(ctx, place === 1 ? 'You win!' : `${ORDINAL[place - 1]} place`, centre, h * .3, 74 * small, '#ffe169'); if (place === 1 && !calm) confetti(ctx, race.time - me.finishTime, 5, 60); }
  else if (Math.abs(me.lane) > race.course.width && race.time > 0) words(ctx, me.lane > 0 ? '← Steer back' : 'Steer back →', centre, h * .3, 34 * small, '#ffffff');
}

function ridge(ctx, w, y, height, color, shift, flat) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-10, y + 6);
  for (let x = -10; x <= w + 12; x += 12) { const u = (x + shift) / 95, v = .5 + .32 * Math.sin(u) + .18 * Math.sin(u * 2.7 + 1); ctx.lineTo(x, y - height * (flat ? Math.round(v * 3.2) / 3.2 + .05 * Math.sin(u * 9) : v)); }
  ctx.lineTo(w + 12, y + 6); ctx.fill();
}
// Trees and the like are painted once and copied.
function scenery(ctx, kind, [x, y, k], n, now) {
  const s = k * 30 * (.8 + rnd(n) * .5); if (s < 5 || x < -s || x > W + s) return;
  const pick = Math.abs(Math.floor(n * 2)) % 3;
  const c = still(ctx, `${kind}${pick}`, 140, 140, g => {
    if (kind === 'palm') {
      if (pick === 2) return tree(g, 70, 132, 120, '#4fb36f');
      g.strokeStyle = '#a5764c'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 132); g.quadraticCurveTo(62, 80, 78, 44); g.stroke();
      for (let i = 0; i < 7; i++) { const a = -2.9 + i * .47; g.strokeStyle = i % 2 ? '#3f9f62' : '#55b974'; g.lineWidth = 10; g.beginPath(); g.moveTo(78, 44); g.quadraticCurveTo(78 + Math.cos(a) * 34, 34 + Math.sin(a) * 26, 78 + Math.cos(a) * 58, 50 + Math.sin(a) * 26); g.stroke(); }
      ball(g, 74, 50, 7, '#8b5a34', 0); ball(g, 84, 51, 7, '#8b5a34', 0);
    } else if (kind === 'cactus') {
      if (pick === 2) { ball(g, 60, 112, 30, '#c9764f', 0); ball(g, 92, 118, 22, '#b7623f', 0); return; }
      round(g, 58, 34, 24, 100, 12, '#5a9a5c'); round(g, 30, 62, 16, 34, 8, '#5a9a5c'); round(g, 30, 84, 34, 15, 7, '#5a9a5c'); round(g, 94, 48, 16, 38, 8, '#4f8c52'); round(g, 76, 74, 34, 15, 7, '#4f8c52'); oval(g, 70, 34, 9, 7, '#f29bb7');
    } else {
      const color = ['#8df0ff', '#c78cff', '#ffe169'][pick]; round(g, 66, 60, 8, 76, 4, '#8f97cf'); oval(g, 70, 44, 40, 40, 'rgba(255,255,255,.12)');
      g.fillStyle = color; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 13 : 30; g.lineTo(70 + Math.cos(a) * r, 44 + Math.sin(a) * r); } g.fill();
    }
  });
  ctx.drawImage(c, x - s / 2, y - s * .95, s, s);
}
function itemBox(ctx, x, y, s, now) {
  if (s < 3) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now * .002) * .2); round(ctx, -s / 2, -s / 2, s, s, s * .2, 'rgba(255,196,46,.9)'); round(ctx, -s * .4, -s * .4, s * .8, s * .8, s * .14, 'rgba(255,240,180,.55)');
  words(ctx, '?', 0, s * .04, s * .72, '#ffffff', { edge: '#b9761a' }); ctx.restore();
}
function arch(ctx, [x, y, k], half, text) {
  const w = half * 1.25 * k, h = 34 * k; if (k < .35) return;
  for (const s of [-1, 1]) round(ctx, x + s * w - 2 * k, y - h, 4 * k, h, 2 * k, '#ffffff');
  round(ctx, x - w - 3 * k, y - h - 9 * k, (w + 3 * k) * 2, 11 * k, 3 * k, '#ef5f4c'); if (k > .8) words(ctx, text, x, y - h - 3.4 * k, 7.5 * k, '#ffffff', { edge: 'rgba(0,0,0,.25)' });
}
/** A kart from behind; s is its width. */
function kart(ctx, x, y, s, p, now, angle) {
  if (s < 5) return;
  const steer = clamp((p.controls.tilt || 0) + (p.controls.right ? 1 : 0) - (p.controls.left ? 1 : 0), -1, 1), drifting = p.drift > .1, spin = p.stun > 0 ? Math.sin(now * .02) * .5 : 0;
  const hop = p.speed > 5 ? Math.abs(Math.sin(now * .03 + (p.slot || 0))) * .012 : 0, twist = steer * (drifting ? .2 : .09) + angle * .25 + spin;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  oval(ctx, 0, -.02, .6, .1, 'rgba(15,25,40,.32)');
  if (p.drift > .1) for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const t = (now * .004 + i * .25 + sd * .1) % 1; oval(ctx, sd * (.42 + t * .2), -.05 - t * .2, .035 * (1 - t) + .012, .035 * (1 - t) + .012, p.drift > .65 ? '#ffb52e' : '#a8e4ff'); }
  ctx.translate(twist * .28, -hop); ctx.transform(1, 0, twist * .28, 1, 0, 0); ctx.rotate(-steer * .035);
  if (p.boost > 0) for (const sd of [-1, 1]) { const l = .22 + Math.sin(now * .05 + sd) * .05; oval(ctx, sd * .16, -.12 + l * .35, .075, l, 'rgba(255,146,40,.85)'); oval(ctx, sd * .16, -.12 + l * .2, .04, l * .6, '#fff0a8'); }
  for (const sd of [-1, 1]) { round(ctx, sd * .4 - .1, -.3, .2, .3, .06, '#27323c'); round(ctx, sd * .4 - .05, -.22, .1, .14, .04, '#8fa0ad'); }
  const c = p.stun > 0 && Math.floor(now / 90) % 2 ? '#ffffff' : p.color;
  ctx.fillStyle = gradient(ctx, 0, -.5, 0, -.08, [shade(c, .28), c, shade(c, -.3)]); ctx.beginPath(); ctx.roundRect(-.33, -.4, .66, .31, .12); ctx.fill();
  round(ctx, -.17, -.29, .34, .13, .05, '#ffffff'); if (s > 34) words(ctx, p.bot ? 'C' : `P${p.slot || 1}`, 0, -.222, .13, '#33475a', { edge: 'rgba(0,0,0,0)' });
  round(ctx, -.24, -.7, .48, .34, .12, shade(c, -.36));
  // the driver
  const l = looks(p.color, Math.abs(p.slot || 0)); round(ctx, -.16, -.76, .32, .3, .1, shade(p.color, .12)); ball(ctx, steer * .03, -.92, .185, l.skin, 0);
  ctx.fillStyle = gradient(ctx, -.2, 0, .2, 0, [shade(c, .35), c, shade(c, -.28)]); ctx.beginPath(); ctx.arc(steer * .03, -.945, .2, Math.PI * .92, Math.PI * 2.08); ctx.fill(); round(ctx, steer * .03 - .035, -1.145, .07, .19, .03, '#ffffff');
  round(ctx, -.4, -.55, .8, .06, .03, '#46525e');
  if (p.shield > 0) { oval(ctx, 0, -.55, .74, .72, `rgba(130,226,255,${.2 + .07 * Math.sin(now * .012)})`); ctx.strokeStyle = 'rgba(200,245,255,.9)'; ctx.lineWidth = .03; ctx.beginPath(); ctx.ellipse(0, -.55, .74, .72, 0, 0, Math.PI * 2); ctx.stroke(); }
  if (p.stun > 0) for (let i = 0; i < 3; i++) { const a = now * .009 + i * 2.09; words(ctx, '★', Math.cos(a) * .32, -1.2 + Math.sin(a) * .07, .19, '#ffe169'); }
  ctx.restore();
}
function item(ctx, name, x, y, r, now) {
  if (name === 'Boost') { oval(ctx, x, y + r * .75, r * .3, r * (.5 + Math.sin(now * .02) * .1), '#ff9228'); ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x + r * .6, y - r * .3, x + r * .4, y + r * .6); ctx.lineTo(x - r * .4, y + r * .6); ctx.quadraticCurveTo(x - r * .6, y - r * .3, x, y - r); ctx.fill(); oval(ctx, x, y - r * .15, r * .2, r * .2, '#4a9fdc'); }
  else if (name === 'Shield') { ball(ctx, x, y, r * .95, '#6fdcff', .8); }
  else poly(ctx, [[x + r * .2, y - r], [x - r * .6, y + r * .15], [x - r * .05, y + r * .15], [x - r * .25, y + r], [x + r * .6, y - r * .2], [x + r * .08, y - r * .2]], '#ffe13d');
}
// How far round everyone is, as dots on one line.
function progress(ctx, race, order, n) {
  const total = race.course.length * 3, x = n === 1 ? 250 : 200, w = W - x * 2, y = n > 2 ? H / 2 : 30;
  round(ctx, x - 14, y - 9, w + 28, 18, 9, 'rgba(16,40,60,.62)');
  for (let i = 0; i <= 3; i++) rect(ctx, x + w * i / 3 - 1.5, y - 7, 3, 14, 'rgba(255,255,255,.65)');
  for (const p of [...order].reverse()) { const px = x + w * clamp(p.distance / total, 0, 1); oval(ctx, px, y, 12, 12, '#ffffff'); oval(ctx, px, y, 9, 9, p.color); }
}
function table(ctx, race, order, x, y, w, h) {
  rect(ctx, x, y, w, h, '#1d3d58'); words(ctx, race.course.name, x + w / 2, y + 44, 30, '#ffe169');
  order.forEach((p, i) => { const yy = y + 92 + i * 42; oval(ctx, x + 74, yy, 12, 12, p.color); words(ctx, `${i + 1}`, x + 44, yy, 26); words(ctx, p.name, x + 100, yy, 25, '#ffffff', { align: 'left' }); });
}
