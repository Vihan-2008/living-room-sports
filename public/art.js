// The arcade's drawing kit: rounded toy people, balls, trees, crowds and skies, all made of basic shapes.
// Everything works on a 1000 x 562 picture; the canvas behind it can be any size.
export const W = 1000, H = 562;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const easeOut = t => 1 - (1 - clamp(t, 0, 1)) ** 3;
// The same number for the same seed, so a crowd or a forest never changes between frames.
export const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const shades = new Map();
/** A colour (#rrggbb, or one this made) lighter (above 0) or darker (below 0). */
export function shade(color, amount) {
  const key = color + amount;
  let out = shades.get(key);
  if (!out) {
    const rgb = color[0] === '#' ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)) : color.match(/\d+/g).map(Number);
    out = `rgb(${rgb.map(c => Math.round(mix(c, amount > 0 ? 255 : 0, Math.abs(amount)))).join(',')})`;
    shades.set(key, out);
  }
  return out;
}

export function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
export function round(ctx, x, y, w, h, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
export function poly(ctx, points, color) {
  ctx.fillStyle = color; ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath(); ctx.fill();
}
export function oval(ctx, x, y, rx, ry, color, turn = 0) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, Math.PI * 2); ctx.fill(); }
export function line(ctx, x, y, x2, y2, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
}
export function shadow(ctx, x, y, rx, ry = rx * .3, strength = .24) { oval(ctx, x, y, rx, ry, `rgba(22,38,52,${strength})`); }
export function gradient(ctx, x, y, x2, y2, stops) {
  const g = ctx.createLinearGradient(x, y, x2, y2);
  stops.forEach((c, i) => g.addColorStop(Array.isArray(c) ? c[0] : i / (stops.length - 1), Array.isArray(c) ? c[1] : c));
  return g;
}

/** A round thing lit from the upper left. */
export function ball(ctx, x, y, r, color, shine = .55) {
  if (r <= 0) return;
  const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
  g.addColorStop(0, shade(color, .45)); g.addColorStop(.45, color); g.addColorStop(1, shade(color, -.32));
  oval(ctx, x, y, r, r, g);
  if (shine) oval(ctx, x - r * .36, y - r * .42, r * .22, r * .15, `rgba(255,255,255,${shine})`, -.6);
}

/** Text with a dark edge, so it reads over any scene from a sofa. */
export function words(ctx, text, x, y, size, color = '#ffffff', { align = 'center', edge = 'rgba(20,44,62,.85)', weight = 800 } = {}) {
  ctx.font = `${weight} ${size}px "Trebuchet MS","Segoe UI",sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.strokeStyle = edge; ctx.lineWidth = size < 1 ? size * .2 : Math.max(3, size * .2); // below 1 when the canvas itself is scaled up
  ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}

const HAIR = ['#4b3428', '#2b2a33', '#8a5a2f', '#c98d3e', '#6b3f4a'];
const SKIN = ['#f3c9a1', '#d99f73', '#a86f4b', '#f7d7b8', '#8a5a3c'];
/** How a player looks: the shirt is the player's colour, the rest follows from the number. */
export const looks = (color, n = 0) => ({ shirt: color, hair: HAIR[n % 5], skin: SKIN[(n * 3 + 1) % 5] });

/**
 * A toy person standing at (x, y), s pixels tall. armL and armR are where the hands are, from the
 * shoulders, in body heights; `back` shows them from behind.
 */
export function person(ctx, x, y, s, { shirt = '#139ed3', pants = '#33475a', skin = '#f3c9a1', hair = '#4b3428', back = false,
  armL = [-.1, .26], armR = [.1, .26], lean = 0, step = 0, squat = 0, look = 0, mood = 'happy', cap = null, glove = null, hold = null } = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const hip = -.36 + squat * .12, chest = hip - .27, neck = chest - .04, head = chest - .2;
  // legs and shoes
  for (const side of [-1, 1]) {
    const foot = side * (.085 + squat * .07) + step * side * .09;
    line(ctx, side * .055, hip, foot, -.05, pants, .1);
    round(ctx, foot - .06, -.055, .13, .06, .03, '#ffffff');
    rect(ctx, foot - .055, -.018, .12, .018, '#5d7282');
  }
  ctx.translate(lean * .12, 0); ctx.rotate(lean * .2);
  const arm = (side, [dx, dy]) => {
    const sx = side * .125, sy = chest + .05, hx = sx + dx, hy = sy + dy;
    const mx = (sx + hx) / 2 + side * .05, my = (sy + hy) / 2 + .03;
    ctx.strokeStyle = shade(shirt, -.14); ctx.lineWidth = .085; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.stroke();
    line(ctx, mx, my, hx, hy, skin, .062);
    if (hold && side === 1) hold(hx, hy);
    if (glove) ball(ctx, hx, hy, .095, glove, .4); else oval(ctx, hx, hy, .045, .045, skin);
  };
  if (back) { arm(-1, armL); arm(1, armR); }
  // body
  const g = ctx.createLinearGradient(-.15, 0, .16, 0);
  g.addColorStop(0, shade(shirt, .2)); g.addColorStop(.5, shirt); g.addColorStop(1, shade(shirt, -.24));
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(-.145, chest - .02, .29, .32, .11); ctx.fill();
  rect(ctx, -.03, neck - .04, .06, .06, shade(skin, -.14));
  // head
  ball(ctx, look * .02, head, .158, skin, 0);
  if (back) {
    oval(ctx, 0, head - .012, .163, .16, hair); oval(ctx, -.05, head - .08, .07, .04, 'rgba(255,255,255,.12)', -.4);
  } else {
    ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(look * .02, head - .02, .166, .158, 0, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(look * .05, head - .015, look * .02 - .165, head - .04); ctx.fill();
    const ex = look * .05;
    if (mood === 'dizzy') for (const sd of [-1, 1]) { line(ctx, ex + sd * .058 - .02, head - .01, ex + sd * .058 + .02, head + .03, '#2b3a45', .014); line(ctx, ex + sd * .058 + .02, head - .01, ex + sd * .058 - .02, head + .03, '#2b3a45', .014); }
    else for (const sd of [-1, 1]) { oval(ctx, ex + sd * .058, head + .012, .019, .027, '#2b3a45'); oval(ctx, ex + sd * .058 - .005, head + .003, .007, .008, '#ffffff'); }
    for (const sd of [-1, 1]) oval(ctx, ex + sd * .1, head + .055, .024, .015, 'rgba(236,108,92,.35)');
    ctx.strokeStyle = '#8a4637'; ctx.lineWidth = .014; ctx.beginPath();
    if (mood === 'happy') ctx.arc(ex, head + .05, .038, .25, Math.PI - .25); else ctx.arc(ex, head + .1, .034, Math.PI + .4, -.4);
    ctx.stroke();
  }
  if (cap) {
    ctx.fillStyle = cap; ctx.beginPath(); ctx.ellipse(look * .02, head - .045, .17, .135, 0, Math.PI, 0); ctx.fill();
    if (!back) round(ctx, look * .05 - .1, head - .07, .2, .04, .02, shade(cap, -.25));
  }
  if (!back) { arm(-1, armL); arm(1, armR); }
  ctx.restore();
}

export function cloud(ctx, x, y, s, alpha = .9) {
  ctx.globalAlpha = alpha;
  for (const [dx, dy, r] of [[-34, 4, 20], [-12, -9, 28], [18, -4, 24], [40, 6, 16]]) oval(ctx, x + dx * s, y + dy * s, r * s, r * s, '#ffffff');
  round(ctx, x - 52 * s, y + 4 * s, 106 * s, 19 * s, 10 * s, '#ffffff');
  ctx.globalAlpha = 1;
}
export function sky(ctx, now, top, bottom, horizon, { sun = [820, 76], clouds = 4 } = {}) {
  rect(ctx, 0, 0, W, horizon + 2, gradient(ctx, 0, 0, 0, horizon, [top, bottom]));
  if (sun) {
    const g = ctx.createRadialGradient(sun[0], sun[1], 8, sun[0], sun[1], 150);
    g.addColorStop(0, 'rgba(255,246,205,.95)'); g.addColorStop(.22, 'rgba(255,240,180,.55)'); g.addColorStop(1, 'rgba(255,240,180,0)');
    oval(ctx, sun[0], sun[1], 150, 150, g); oval(ctx, sun[0], sun[1], 30, 30, '#fffbe6');
  }
  for (let i = 0; i < clouds; i++) cloud(ctx, (rnd(i) * 1200 + now * (.004 + i * .0015)) % 1200 - 100, 34 + rnd(i + 9) * horizon * .42, .6 + rnd(i + 4) * .55, .82);
}
export function hills(ctx, y, height, color, seed, shift = 0) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, y);
  for (let x = 0; x <= W; x += 20) { const u = (x + shift) / 160 + seed * 9; ctx.lineTo(x, y - height * (.55 + .3 * Math.sin(u) + .15 * Math.sin(u * 2.3 + seed))); }
  ctx.lineTo(W, y); ctx.fill();
}
export function tree(ctx, x, y, s, color = '#3f9a63') {
  shadow(ctx, x + s * .1, y, s * .42, s * .1, .2);
  round(ctx, x - s * .05, y - s * .42, s * .1, s * .44, s * .03, '#8b6547');
  ball(ctx, x - s * .15, y - s * .55, s * .24, shade(color, -.1), 0); ball(ctx, x + s * .16, y - s * .58, s * .23, shade(color, -.04), 0); ball(ctx, x, y - s * .78, s * .28, color, 0);
}
const SHIRTS = ['#ef7a63', '#f3c04b', '#57b6dd', '#7bc47f', '#b48ad6', '#ffffff', '#f29bb7'];
/** Rows of people on stands between two heights. They bounce when `cheer` is above 0. */
export function crowd(ctx, y, rows, size, seed, now = 0, cheer = 0) {
  for (let r = 0; r < rows; r++) {
    const base = y + r * size * 1.15;
    for (let i = -1; i < W / (size * 1.35) + 1; i++) {
      const n = seed + r * 97 + i, x = (i + (r % 2) * .5) * size * 1.35, hop = cheer * Math.abs(Math.sin(now * .009 + rnd(n) * 6)) * size * .5;
      oval(ctx, x, base - hop + size * .55, size * .46, size * .5, SHIRTS[Math.floor(rnd(n) * 7)]);
      oval(ctx, x, base - hop, size * .3, size * .32, SKIN[Math.floor(rnd(n + .5) * 5)]);
    }
  }
}

// Pictures that never change are painted once at the screen's own size and copied each frame.
const stills = new Map();
export function still(ctx, key, w, h, paint) {
  const k = ctx.canvas?.width ? Math.max(1, Math.round(ctx.canvas.width / W * 2) / 2) : 1, id = `${key}@${k}`;
  let c = stills.get(id);
  if (!c) {
    c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    const x = c.getContext('2d'); x.scale(k, k); paint(x); stills.set(id, c);
  }
  return c;
}

const PAPER = ['#ffd24d', '#ef6f5e', '#5fc3ea', '#7fd08a', '#c99af0', '#ffffff'];
export function confetti(ctx, t, seed = 1, amount = 90) {
  if (t < 0 || t > 2.4) return;
  ctx.save(); ctx.globalAlpha = clamp((2.4 - t) * 1.6, 0, 1);
  for (let i = 0; i < amount; i++) {
    const n = seed * 31 + i, side = i % 2 ? 1 : -1, vx = side * (120 + rnd(n) * 420), vy = -(420 + rnd(n + .3) * 420);
    const x = 500 - side * 470 + vx * t * .9, y = 480 + vy * t + 420 * t * t;
    ctx.save(); ctx.translate(x, y); ctx.rotate(t * (4 + rnd(n + .7) * 8)); ctx.scale(1, Math.cos(t * 9 + i));
    rect(ctx, -6, -4, 12, 8, PAPER[i % 6]); ctx.restore();
  }
  ctx.restore();
}
/** A burst of short lines and sparks where something was hit. */
export function burst(ctx, x, y, r, t, color = '#fff2a8') {
  if (t < 0 || t > 1) return;
  ctx.save(); ctx.globalAlpha = 1 - t;
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2 + .2, a0 = r * (.3 + t * .9), a1 = r * (.55 + t * (1 + rnd(i) * .7));
    line(ctx, x + Math.cos(a) * a0, y + Math.sin(a) * a0, x + Math.cos(a) * a1, y + Math.sin(a) * a1, i % 2 ? '#ffffff' : color, Math.max(1, r * .09 * (1 - t)));
  }
  ctx.restore();
}
