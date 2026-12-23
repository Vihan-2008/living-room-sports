// Draws bowling, tennis, boxing, golf and baseball. The rules live in sports-match.js; this only shows them.
// Every scene is seen through one simple camera: x across, y up, z away from the player, in metres or so.
import { W, H, clamp, mix, ease, easeOut, rnd, shade, rect, round, poly, oval, line, shadow, gradient, ball, words, looks, person, sky, hills, tree, crowd, still, confetti, burst } from './art.js';
import { PINS, ballAt, LANES, HOLES, golfNeeds } from './games.js';

const CPU = '#7d6bd6';
const camera = (height, focal, horizon, x = 0, z = 0) => (X, Y, Z) => {
  const k = focal / Math.max(.35, Z - z);
  return [500 + (X - x) * k, horizon + (height - Y) * k, k];
};
const quad = (ctx, P, x1, x2, z1, z2, color, y = 0) => poly(ctx, [P(x1, y, z2), P(x2, y, z2), P(x2, y, z1), P(x1, y, z1)], color);

/** v: everything about this moment (see `scene` in dashboard.js). */
export function drawSport(ctx, v) {
  ctx.save();
  const s = v.shot ? Math.max(0, v.now - v.shot.start) / 1000 : -1;
  SCENES[v.id](ctx, v, s);
  ctx.restore();
  const cheer = v.shot && CHEERS[v.id]?.(v.shot);
  if (cheer && s > cheer.at) {
    if (!v.calm) confetti(ctx, s - cheer.at, v.shot.seed);
    const k = v.calm ? 1 : 1 + .5 * (1 - easeOut((s - cheer.at) / .25));
    words(ctx, cheer.text, 500, 178, 76 * k, '#ffe169');
  }
}
const CHEERS = {
  bowling: s => s.swept && { at: 1.45, text: s.standing.length === 10 ? 'STRIKE!' : 'SPARE!' },
  tennis: s => s.point === 'won' && { at: .75, text: s.score >= 8 ? 'WINNER!' : 'POINT!' },
  boxing: s => s.knockout && { at: .4, text: 'KNOCKOUT!' },
  golf: s => s.holed && { at: 1.95, text: 'IN THE CUP!' },
  baseball: s => s.score === 4 && { at: 1.1, text: 'HOME RUN!' }
};

// The ring that closes on the ball: hit when it meets the inner one.
function closing(ctx, x, y, r, t) {
  if (t < 0 || t > 1) return;
  const near = Math.abs(t - .8) < .1, size = r * (1 + Math.max(0, .8 - t) * 3.4);
  ctx.globalAlpha = clamp(t * 4, 0, 1);
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = near ? 8 : 5; ctx.strokeStyle = near ? '#ffe169' : '#37b7f0'; ctx.beginPath(); ctx.arc(x, y, size, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
}
function aimMark(ctx, x, y, color, r = 17) {
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,44,62,.5)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  oval(ctx, x, y, 5, 5, color);
}
const me = v => v.match[v.turn];
const rival = v => v.state.sides ? v.match[v.state.sides[1 - me(v).side].members[0]] : { color: CPU, slot: 4 };

const SCENES = { bowling, tennis, boxing, golf, baseball };

/* ---- Bluebird Lanes ---- */
const LANE = 1, PIN_Z = 8.6;
function bowling(ctx, v, s) {
  const shot = v.shot, roll = shot ? 1.35 - shot.power * .35 : 1, p = shot ? clamp(s / roll, 0, 1) : 0;
  const lane = LANES[(me(v).frames.length - 1) % 10], pull = shot ? shot.pull : lane, aim = shot ? shot.aim : v.aim;
  const dolly = shot ? 3.6 * ease(s / (roll + .2)) : 0;
  const P = camera(1.5, 640, 178, 0, dolly);
  // the hall
  rect(ctx, 0, 0, W, 330, gradient(ctx, 0, 0, 0, 330, ['#17345c', '#2f6a9e', '#79c0dc']));
  for (let i = 0; i < 9; i++) { const [x, y, k] = P(-4 + i, 3.1, 8.6); oval(ctx, x, y, k * .13, k * .05, '#fff6d0'); oval(ctx, x, y + k * .3, k * .5, k * .4, 'rgba(255,246,208,.06)'); }
  const [wx, wy, wk] = P(0, 2.35, 10.4);
  round(ctx, wx - 6 * wk, wy - .1 * wk, 12 * wk, 1.18 * wk, 8, '#f8efdc');
  for (let i = 0; i < 9; i++) { // a frieze of birds in flight
    const x = wx + (i - 4) * 1.25 * wk, y = wy + (.45 + .12 * Math.sin(i * 1.7)) * wk, u = wk * .3;
    ctx.fillStyle = i % 2 ? '#3f9ccf' : '#ef7a63'; ctx.beginPath(); ctx.moveTo(x - u, y - u * .45); ctx.quadraticCurveTo(x - u * .2, y - u * .5, x, y); ctx.quadraticCurveTo(x + u * .2, y - u * .5, x + u, y - u * .45); ctx.quadraticCurveTo(x + u * .3, y + u * .1, x, y + u * .38); ctx.quadraticCurveTo(x - u * .3, y + u * .1, x - u, y - u * .45); ctx.fill();
  }
  const [px, py, pk] = P(0, 1.22, 9.8); rect(ctx, 0, py, W, 1.22 * pk + 4, '#10243b');
  // lanes either side, then ours
  for (const n of [-3, -2, -1, 0, 1, 2, 3]) {
    const c = n * 2.62;
    quad(ctx, P, c - 1.31, c + 1.31, 1.1, 9.8, n ? '#8b5f3b' : '#6f4a2e');
    quad(ctx, P, c - 1.22, c - 1.03, 1.1, 9.8, '#33414d'); quad(ctx, P, c + 1.03, c + 1.22, 1.1, 9.8, '#33414d');
    const a = P(c, 0, 9.8)[1];
    ctx.fillStyle = gradient(ctx, 0, a, 0, H, n ? ['#b98d5d', '#c99c69'] : ['#f0cd92', '#dfae6d', '#eabf80']);
    ctx.beginPath(); for (const [i, q] of [P(c - LANE, 0, 9.8), P(c + LANE, 0, 9.8), P(c + LANE, 0, 1.1), P(c - LANE, 0, 1.1)].entries()) i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); ctx.fill();
    if (n) for (let i = 0; i < 10; i++) pinAt(ctx, P, c + PINS[i][0] * 1.0, PIN_Z + PINS[i][1], 0, 0, .75);
  }
  for (let i = 1; i < 10; i++) { const x = -LANE + i * .2, a = P(x, 0, 9.8), b = P(x, 0, 1.1); line(ctx, a[0], a[1], b[0], b[1], 'rgba(120,76,34,.2)', 1.5); }
  const light = P(0, 0, 6); oval(ctx, light[0], light[1], light[2] * .55, light[2] * 1.1, 'rgba(255,250,225,.16)');
  // arrows on the boards, leaning the way this lane pulls
  for (let i = -2; i <= 2; i++) {
    const z = 4.7 - Math.abs(i) * .25, q = P(i * .32, 0, z + .32), l = P(i * .32 - .06, 0, z), r = P(i * .32 + .06, 0, z);
    poly(ctx, [[q[0] + pull * 40, q[1]], [r[0], r[1]], [l[0], l[1]]], pull ? '#c8553d' : '#8a5a34');
  }
  if (!shot && !v.finished) {
    if (pull) for (let i = 0; i < 1 + Math.round(Math.abs(pull) * 9); i++) {
      const d = Math.sign(pull), q = P(d * (.2 + ((i * .22 + v.now * .0004) % .8)) - d * .2, .01, 6.3), u = q[2] * .07;
      ctx.globalAlpha = .85; line(ctx, q[0] - d * u, q[1] - u * .5, q[0], q[1], '#c8553d', 5); line(ctx, q[0], q[1], q[0] - d * u, q[1] + u * .5, '#c8553d', 5); ctx.globalAlpha = 1;
    }
    for (let i = 1; i < 9; i++) { const u = i / 9, q = P(aim * .9 * u, .02, mix(2.4, PIN_Z - .3, u)); oval(ctx, q[0], q[1], Math.max(2, q[2] * .02), Math.max(1.4, q[2] * .012), 'rgba(255,255,255,.85)'); }
    const q = P(aim * .9, .02, PIN_Z - .3); aimMark(ctx, q[0], q[1], me(v).color, 13);
  }
  // pins, back row first
  const hit = shot ? s - roll : -1;
  const show = shot ? shot.standing : v.standing;
  const [gx, gy, gk] = P(0, 0, 9.5); rect(ctx, gx - gk * 1.05, gy - gk * 1.05, gk * 2.1, gk * 1.05, 'rgba(8,20,34,.55)');
  for (const i of [...show].reverse()) {
    const [X, Z] = PINS[i], falls = shot && shot.fallen.includes(i), t = falls ? hit - Z * .22 : -1;
    if (t <= 0) pinAt(ctx, P, X, PIN_Z + Z, 0, 0, 1);
    else {
      const dir = X >= shot.x ? 1 : -1, sp = .5 + rnd(i + shot.seed) * .9;
      if (t < 1.5) pinAt(ctx, P, X + dir * sp * t * .8, PIN_Z + Z + t * .5, dir * Math.min(1.55, t * (6 + sp * 4)), Math.max(0, Math.sin(Math.min(1, t * 1.7) * Math.PI) * .34 * sp), clamp((1.5 - t) * 3, 0, 1));
    }
  }
  if (hit > 0 && hit < .5 && shot.fallen.length) { const q = P(shot.x, .35, PIN_Z); burst(ctx, q[0], q[1], q[2] * .34, hit * 2); }
  // the ball and the player
  if (shot) {
    const far = mix(2.5, PIN_Z, p) + Math.max(0, hit) * 2.4;
    if (far < 9.7) {
      const u = clamp((far - 2.5) / (PIN_Z - 2.5), 0, 1.1), gutter = Math.abs(shot.x) > .92;
      let X = shot.aim * .9 * u + (shot.x - shot.aim * .9) * u * u; if (gutter) X = Math.sign(shot.x) * Math.min(1.12, Math.abs(X) * 1.15);
      const drop = gutter && Math.abs(X) > 1 ? -.06 : 0, q = P(X, .14 + drop, far), g = P(X, drop, far);
      shadow(ctx, g[0], g[1], q[2] * .15, q[2] * .05, .3); ball(ctx, q[0], q[1], q[2] * .145, me(v).color);
      const a = far * 5; for (const o of [0, .5, 1]) { const c = Math.cos(a + o); if (c > 0) oval(ctx, q[0] + Math.sin(o * 2) * q[2] * .04, q[1] - Math.sin(a + o) * q[2] * .09, q[2] * .016, q[2] * .016 * c, '#17263a'); }
    }
  }
  const go = shot ? clamp(s / .45, 0, 1) : 0, fade = shot ? clamp(1.1 - s * 1.6, 0, 1) : 1;
  if (fade > 0) {
    ctx.globalAlpha = fade;
    const sway = Math.sin(v.now * .003) * .02, back = v.charging ? .1 + v.power * .24 : 0;
    const x = 330 + go * 60;
    person(ctx, x, 575 + go * 60, 300, { ...looks(me(v).color, me(v).slot), back: true, squat: .3 + go * .9, lean: go * .4, step: go * .8,
      armL: [-.17, .16], armR: shot ? [mix(.02, .16, go), mix(.3, -.02, go)] : [.05 + back * .4, .29 - back * .5 + sway],
      hold: (hx, hy) => { if (!shot) ball(ctx, hx + .01, hy + .06, .085, me(v).color); } });
    ctx.globalAlpha = 1;
  }
}
function pinAt(ctx, P, X, Z, turn, lift, alpha) {
  const [x, y, k] = P(X, lift, Z), h = k * .56;
  if (h < 3 || alpha <= 0) return;
  ctx.globalAlpha = alpha;
  if (!turn) { ctx.save(); ctx.translate(x, y); ctx.scale(1, -.42); ctx.globalAlpha = alpha * .16; pinShape(ctx, h); ctx.restore(); ctx.globalAlpha = alpha; shadow(ctx, x, y, h * .17, h * .05, .22); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); pinShape(ctx, h); ctx.restore(); ctx.globalAlpha = 1;
}
function pinShape(ctx, h) {
  ctx.fillStyle = gradient(ctx, -h * .17, 0, h * .17, 0, ['#ffffff', '#fdfdfb', '#c9d3dc']);
  ctx.beginPath(); ctx.moveTo(-h * .09, 0); ctx.bezierCurveTo(-h * .2, -h * .2, -h * .18, -h * .42, -h * .075, -h * .66);
  ctx.bezierCurveTo(-h * .15, -h * .86, -h * .1, -h, 0, -h); ctx.bezierCurveTo(h * .1, -h, h * .15, -h * .86, h * .075, -h * .66);
  ctx.bezierCurveTo(h * .18, -h * .42, h * .2, -h * .2, h * .09, 0); ctx.closePath(); ctx.fill();
  rect(ctx, -h * .083, -h * .71, h * .166, h * .04, '#e2503f'); rect(ctx, -h * .083, -h * .64, h * .166, h * .035, '#e2503f');
}

/* ---- Sunbeam Rally ---- */
function tennis(ctx, v, s) {
  const P = camera(3.1, 640, 112), shot = v.shot, c = v.coming, other = rival(v);
  ctx.drawImage(still(ctx, 'tennis', W, H, x => {
    sky(x, 0, '#58b9ea', '#cdeefa', 130, { clouds: 3 }); rect(x, 0, 96, W, 90, '#3b7f98'); crowd(x, 104, 4, 19, 40);
    rect(x, 0, 184, W, 12, '#2d6a80'); round(x, 60, 166, 250, 26, 6, '#f3c04b'); words(x, 'SUNBEAM RALLY', 185, 180, 18, '#ffffff'); round(x, 690, 166, 250, 26, 6, '#ef7a63'); words(x, 'SUNBEAM RALLY', 815, 180, 18, '#ffffff');
    rect(x, 0, 194, W, H, gradient(x, 0, 194, 0, H, ['#2f8f7e', '#45ad93']));
    quad(x, P, -4.6, 4.6, 3.3, 15.5, '#37a08c');
    for (let i = 0; i < 6; i++) quad(x, P, -3, 3, 4.6 + i * 1.4, 4.6 + (i + 1) * 1.4, i % 2 ? '#4a7fd0' : '#4478c8');
    const L = (x1, z1, x2, z2, w = .035) => { const a = P(x1 - (z1 === z2 ? 0 : w), 0, z1 + (z1 === z2 ? w : 0)), b = P(x1 + (z1 === z2 ? 0 : w), 0, z1 - (z1 === z2 ? w : 0)), d = P(x2 + (z1 === z2 ? 0 : w), 0, z2 - (z1 === z2 ? w : 0)), e = P(x2 - (z1 === z2 ? 0 : w), 0, z2 + (z1 === z2 ? w : 0)); poly(x, [a, b, d, e], '#ffffff'); };
    L(-3, 4.6, -3, 13); L(3, 4.6, 3, 13); L(-3, 4.6, 3, 4.6); L(-3, 13, 3, 13); L(-3, 6.5, 3, 6.5); L(-3, 10.9, 3, 10.9); L(0, 6.5, 0, 10.9);
  }), 0, 0, W, H);
  if (shot?.point === 'won' && s > .7) crowd(ctx, 104, 4, 19, 40, v.now, 1);
  const come = shot ? shot.coming : c, t = shot ? shot.coming.t : c.t, mine = come.there * -1.1 + (rnd(come.n + 3) - .5) * 1.6;
  const there = come.there * 2.4, F = shot ? clamp(s / .75, 0, 1) : 0;
  // the far player
  const lunge = shot && s > .25 ? ease((s - .25) / .5) : 0, returns = shot && shot.score > 0 && shot.score < 8 && shot.point !== 'won';
  const goes = shot ? shot.aim * 2.7 : 0, fx = returns ? mix(there, goes, lunge) : there + Math.sign(goes - there || 1) * .7 * lunge;
  const f = P(fx, 0, 12.6), swing = !shot && c.wait > .55 && t < .15 ? 1 : returns && s > .7 ? 1 : 0;
  shadow(ctx, f[0], f[1], f[2] * .5, f[2] * .12);
  person(ctx, f[0], f[1], f[2] * 1.95, { ...looks(other.color, other.slot + 1), cap: '#ffffff', step: Math.sin(v.now * .012) * .35, squat: .25, lean: shot && !returns ? lunge * Math.sign(goes - there || 1) * .7 : 0,
    mood: shot && s > .75 && shot.point === 'won' ? 'sad' : 'happy', armR: swing ? [.2, -.08] : [.17, .13], hold: (x, y) => racket(ctx, x, y, .14, .6) });
  // where the ball is
  let B, bounce = null;
  if (!shot) {
    if (t < 0) B = c.wait < .55 ? [there + .45, .9 + Math.abs(Math.sin(c.wait * 9)) * .5, 12.4] : [there + .45, 1.1 + Math.sin((c.wait - .55) / .45 * Math.PI) * 1.2, 12.4];
    else B = path(there + .4, 12.4, mine, 4.75, t / .8, 1.6);
  } else if (shot.score > 0) {
    const from = path(there + .4, 12.4, mine, 4.75, t / .8, 1.6), u = s / .75;
    B = u <= 1.35 ? path(from[0], from[2], goes, 13.4, u, shot.score >= 8 ? 1.15 : 2) : null;
    if (returns && s > .78) B = path(goes, 12.4, 0, 6.6, (s - .78) / .9, 1.7);
    if (u > .6 && u < 1) bounce = P(goes * .82, 0, 11.4);
  } else B = path(there + .4, 12.4, mine, 4.75, t / .8 + s * .8, 1.6);
  const net = P(0, 0, 8.8), nk = net[2], ballFar = B && B[2] > 8.8;
  const drawBall = () => { if (!B || B[2] < 1.5) return; const q = P(...B), g = P(B[0], 0, B[2]); shadow(ctx, g[0], g[1], q[2] * .11, q[2] * .04, .3); ball(ctx, q[0], q[1], Math.max(4, q[2] * .095), '#d9f24a'); };
  if (bounce) oval(ctx, bounce[0], bounce[1], 14, 5, 'rgba(255,255,255,.35)');
  if (ballFar) drawBall();
  rect(ctx, net[0] - 3.4 * nk, net[1] - .95 * nk, 6.8 * nk, .95 * nk, 'rgba(20,44,62,.34)');
  ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i <= 44; i++) { const x = net[0] + (i / 44 - .5) * 6.8 * nk; ctx.moveTo(x, net[1] - .95 * nk); ctx.lineTo(x, net[1]); }
  for (let i = 1; i < 6; i++) { const y = net[1] - i * .16 * nk; ctx.moveTo(net[0] - 3.4 * nk, y); ctx.lineTo(net[0] + 3.4 * nk, y); } ctx.stroke();
  rect(ctx, net[0] - 3.4 * nk, net[1] - 1.02 * nk, 6.8 * nk, .1 * nk, '#ffffff');
  for (const x of [-3.45, 3.45]) round(ctx, net[0] + x * nk - 4, net[1] - 1.12 * nk, 9, 1.14 * nk, 4, '#24566b');
  if (!shot && !v.finished) {
    const spot = P(c.target * 2.7, .02, 11.6); oval(ctx, spot[0], spot[1], 42, 13, `rgba(255,225,105,${.3 + .12 * Math.sin(v.now * .006)})`);
    const q = P(v.aim * 2.7, .02, 11.6); aimMark(ctx, q[0], q[1], me(v).color, 14);
  }
  // our player, seen from behind
  const hand = P(mine, 0, 4.75), stand = clamp(hand[0] - 70, 120, 800), hx = shot ? stand : mix(500, stand, ease((t + .3) * 1.4));
  const stroke = shot ? easeOut(s / .22) : 0;
  shadow(ctx, hx, 556, 66, 14);
  if (!ballFar && (shot ? s > .1 : true)) drawBall();
  person(ctx, hx, 566, 262, { ...looks(me(v).color, me(v).slot), back: true, cap: shade(me(v).color, .5), squat: .35, step: .5 + (shot ? 0 : Math.sin(v.now * .012) * .2), lean: shot ? .25 - stroke * .4 : .1,
    armL: [-.12, .12], armR: shot ? [mix(.24, -.12, stroke), mix(.06, -.14, stroke)] : [.24, .08 + (v.charging ? .06 : 0)], hold: (x, y) => racket(ctx, x, y, .15, shot ? mix(1.2, -1, stroke) : .9) });
  if (!shot && t >= 0) { const q = P(...path(there + .4, 12.4, mine, 4.75, 1, 1.6)); closing(ctx, q[0], q[1], 30, t); }
  if (shot && shot.score > 0 && s < .3) { const q = P(mine, 1, 4.75); burst(ctx, q[0], q[1], 40, s / .3); }
}
function path(x1, z1, x2, z2, u, height) {
  // two hops: over the net, then up from the bounce to the racket
  const cut = .74, y = u < cut ? mix(1.1, 0, u / cut) + Math.sin(u / cut * Math.PI) * height * .8 : Math.sin(clamp((u - cut) / .5, 0, 1.4) * Math.PI) * 1.15;
  return [mix(x1, x2, u), Math.max(.07, y), mix(z1, z2, u)];
}
function racket(ctx, x, y, r, turn) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn);
  line(ctx, 0, .03, 0, -.12, '#27323c', .028);
  oval(ctx, 0, -.12 - r, r * .82, r, 'rgba(255,255,255,.35)');
  ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = .006; ctx.beginPath();
  for (let i = -2; i <= 2; i++) { ctx.moveTo(i * r * .3, -.12 - r * 1.8); ctx.lineTo(i * r * .3, -.12 - r * .2); ctx.moveTo(-r * .75, -.12 - r + i * r * .33); ctx.lineTo(r * .75, -.12 - r + i * r * .33); } ctx.stroke();
  ctx.strokeStyle = '#ef6a50'; ctx.lineWidth = .028; ctx.beginPath(); ctx.ellipse(0, -.12 - r, r * .82, r, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

/* ---- Cloud Nine Ring ---- */
function boxing(ctx, v, s) {
  const shot = v.shot, c = v.coming, other = rival(v), hurt = shot && shot.score > 0;
  const shake = hurt && !v.calm ? Math.max(0, .22 - s) * 60 * shot.score / 10 : 0;
  ctx.save(); ctx.translate(Math.sin(s * 90) * shake, Math.cos(s * 70) * shake * .6);
  ctx.drawImage(still(ctx, 'boxing', W, H, x => {
    rect(x, 0, 0, W, H, gradient(x, 0, 0, 0, 400, ['#1a1740', '#43306e', '#a3548a'])); crowd(x, 122, 6, 27, 300);
    rect(x, 0, 60, W, 250, 'rgba(26,23,64,.34)');
    for (const [a, b] of [[170, 380], [830, 620]]) { x.fillStyle = gradient(x, a, 0, b, 420, ['rgba(255,246,200,.5)', 'rgba(255,246,200,0)']); x.beginPath(); x.moveTo(a - 18, 0); x.lineTo(a + 18, 0); x.lineTo(b + 150, 440); x.lineTo(b - 150, 440); x.fill(); }
    poly(x, [[120, 330], [880, 330], [1080, 580], [-80, 580]], gradient(x, 0, 330, 0, H, ['#cfe4f4', '#f6fbff']));
    poly(x, [[400, 372], [600, 372], [650, 440], [350, 440]], 'rgba(86,160,214,.28)');
  }), -12, -8, W + 24, H + 16);
  if (hurt && shot.score >= 8 && s < 1) { ctx.globalAlpha = .9; crowd(ctx, 122, 2, 27, 300, v.now, 1); ctx.globalAlpha = 1; }
  for (const [i, color] of ['#ef6a50', '#ffffff', '#4a9fdc'].entries()) {
    const y = 214 + i * 40; ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-10, y + 90); ctx.quadraticCurveTo(60, y + 26, 128, y); ctx.quadraticCurveTo(500, y + 12, 872, y); ctx.quadraticCurveTo(940, y + 26, 1010, y + 90); ctx.stroke();
  }
  for (const x of [128, 872]) { round(ctx, x - 11, 186, 22, 156, 8, '#e9eef3'); round(ctx, x - 14, 200, 28, 98, 8, '#ef6a50'); }
  // the other boxer, holding the pads
  const target = shot ? shot.target : Math.sin(v.now * .001) * .45, tx = 500 + target * 330, bob = Math.sin(v.now * .006) * 5;
  const down = shot?.knockout ? ease((s - .25) / .5) : 0, rock = hurt ? Math.max(0, 1 - s * 2.2) * shot.score / 10 : 0;
  const strike = shot && shot.counter && s > .62 && s < 1.15 ? Math.sin((s - .62) / .53 * Math.PI) : 0;
  const bx = 500 + target * 110 + rock * (shot?.aim > target ? -26 : 26), by = 556 + bob + down * 150, size = 430;
  shadow(ctx, bx, 446, 120, 24);
  const side = target >= 0 ? 1 : -1, hands = { [side]: [(tx - bx) / size - side * .125, (300 - (by - size * .58)) / size], [-side]: [-side * .02, -.03] };
  person(ctx, bx, by, size, { ...looks(other.color, other.slot + 2), pants: shade(other.color, -.45), lean: rock * -.5 * side + down * .5, squat: .25 + rock * .5 + down, look: target * 2 + rock * -side * 3,
    mood: down || (hurt && s < .7 && shot.score >= 6) ? 'dizzy' : shot && !hurt ? 'happy' : 'sad', armL: hands[-1], armR: hands[1], glove: '#2f5f8f', step: Math.sin(v.now * .006) * .3 });
  if (down > .4) for (let i = 0; i < 5; i++) { const a = v.now * .005 + i * 1.257; words(ctx, '★', bx + Math.cos(a) * 92, by - size * .93 + Math.sin(a) * 20, 30, '#ffe169'); }
  // the pad to hit
  if (!down) {
    const push = hurt ? Math.max(0, .3 - s) * 50 : 0, r = 56 - push * .5;
    ball(ctx, tx, 300, r, '#2f5f8f', .3); oval(ctx, tx, 300, r * .62, r * .62, '#ffffff'); oval(ctx, tx, 300, r * .36, r * .36, '#ef6a50');
    if (!shot && !v.finished) closing(ctx, tx, 300, 62, c.t);
  }
  if (hurt && s < .4) { const x = 500 + shot.aim * 330; burst(ctx, mix(x, tx, .5), 300, 70, s / .4); words(ctx, shot.score >= 8 ? 'POW!' : 'HIT!', mix(x, tx, .5) + 90, 214 - s * 60, 44, '#ffe169'); }
  // our gloves
  const throwing = shot ? Math.sin(clamp(s / .36, 0, 1) * Math.PI) : 0, aim = shot ? shot.aim : v.aim, guard = shot ? shot.block : v.block;
  const gx = 500 + aim * 330, hand = aim >= 0 ? 1 : -1;
  if (!shot && !v.finished) aimMark(ctx, gx, 300, me(v).color, 20);
  for (const n of [-1, 1]) {
    const up = guard ? 1 : 0, x0 = 500 + n * mix(250, 105, up), y0 = mix(505, 420, up) + Math.sin(v.now * .006 + n) * 5, hit = n === hand ? throwing : 0;
    const x = mix(x0, gx, hit), y = mix(y0, 312, hit), r = mix(80, 52, hit);
    line(ctx, x0 + n * 60, 640, x, y + r * .6, shade(me(v).color, -.2), r * .8); round(ctx, x - r * .55, y + r * .55, r * 1.1, r * .5, r * .2, '#ffffff');
    ball(ctx, x, y, r, me(v).color, .4); ball(ctx, x - n * r * .72, y + r * .2, r * .36, me(v).color, .25);
  }
  ctx.restore();
  if (strike) {
    ball(ctx, mix(bx, 500, strike), mix(300, 330, strike), mix(40, guard ? 96 : 135, strike), '#2f5f8f', .3);
    if (guard) { ctx.strokeStyle = `rgba(150,235,255,${strike})`; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(500, 360, 170, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); words(ctx, 'BLOCKED!', 500, 210, 46, '#9aeaff'); }
    else if (!v.calm) rect(ctx, 0, 0, W, H, `rgba(239,90,70,${.3 * strike})`);
  }
  // health
  if (v.card) return;
  const health = v.shown.health, names = v.state.sides ? v.state.sides.map((_, i) => v.sideName(i)) : [me(v).name, 'CPU'];
  for (const i of [0, 1]) {
    const x = i ? 535 : 145, color = v.state.sides ? v.match[v.state.sides[i].members[0]].color : i ? CPU : me(v).color;
    round(ctx, x - 5, 87, 330, 30, 15, 'rgba(16,20,48,.75)'); const w = 320 * clamp(health[i], 0, 100) / 100;
    if (w > 4) round(ctx, i ? x + 320 - w : x, 92, w, 20, 10, health[i] < 30 ? '#ff6a55' : color);
    words(ctx, names[i], i ? x + 316 : x + 4, 136, 21, '#ffffff', { align: i ? 'right' : 'left' });
  }
}

/* ---- Clover Greens ---- */
const TEE = 4;
function golf(ctx, v, s) {
  const shot = v.shot, p = me(v), hole = shot ? shot.hole : p.hole, stroke = shot ? shot.stroke : p.strokes, distance = shot ? shot.distance : p.distance;
  const h = HOLES[(hole - 1) % 3], putt = stroke > 0, aim = shot ? shot.aim : v.aim, look = v.now * .001;
  const FLY = 1.7, u = shot ? clamp(s / (putt ? 1.8 : FLY), 0, 1) : 0;
  const green = 19 + h.length / 18, cup = putt ? 5.5 + Math.min(32, distance) * .12 : green;
  // where the ball ends, from what the shot was worth
  let ex = 0, ez = cup;
  if (shot && !shot.holed) {
    const off = shot.aim - shot.target, long = shot.power - shot.need, d = Math.max(.35, shot.left * (putt ? .13 : .1)), a = Math.atan2(long * 6 || .01, off || .01);
    ex = Math.cos(a) * d * 1.25; ez = cup + Math.sin(a) * d * (putt ? 1 : 1.6);
  }
  const bend = putt ? -golfNeeds(hole, stroke, distance).target : h.wind, k = putt ? 2.6 : 6, U = putt ? easeOut(u) : u;
  const bx = mix(0, ex, U) + Math.sin(U * Math.PI) * -bend * k * .55 * (shot ? 1 : 0), bz = mix(TEE, ez, U), by = putt ? 0 : Math.sin(clamp(U / .86, 0, 1) * Math.PI) * (2.6 + (shot?.power || 0) * 1.4) + (U > .86 ? Math.sin((U - .86) / .14 * Math.PI) * .5 : 0);
  const cz = shot ? (putt ? U * (cup - 5.4) * .75 : ease(u) * (green - 9.5)) : 0, up = putt ? 1.75 : 1.9 + (shot ? ease(u) * 1.5 : 0);
  const P = camera(up, 640, 205, putt ? 0 : (shot ? ease(u) * ex * .5 : 0), cz);
  sky(ctx, v.now, '#4fb4ec', '#d5f1fb', 210, { clouds: 5 });
  hills(ctx, 210, 74, '#9fd0c0', 1, cz * 2); hills(ctx, 212, 44, '#74bb95', 4, cz * 5);
  rect(ctx, 0, 205, W, H - 205, gradient(ctx, 0, 205, 0, H, ['#7cc47a', '#58ad62']));
  const spots = (x, z, rx, rz, color) => { ctx.fillStyle = color; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, wob = 1 + .06 * Math.sin(a * 3 + x), q = P(x + Math.cos(a) * rx * wob, 0, Math.max(cz + .8, z + Math.sin(a) * rz * wob)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.fill(); };
  const G = putt ? cup - 1 : green;
  if (!putt) {
    spots(0, green * .55, 3.4, green * .46, '#8bd07f');
    for (let i = 0; i < 7; i++) if (i % 2) spots(0, 5 + i * 2.6, 3 - i * .12, 1.1, '#97d98a');
    if (hole === 2) { spots(3.6, green - 5.5, 3.2, 2.2, '#cfe7c0'); spots(3.6, green - 5.5, 2.9, 1.9, '#4fa9d8'); spots(3.1, green - 5, 1.1, .3, 'rgba(255,255,255,.35)'); }
    spots(-3.7, green - 2, 1.5, 1, '#e8d6a0'); spots(-3.6, green - 1.8, 1.2, .7, '#f4e6b9'); if (hole === 3) { spots(3.9, green - 3, 1.7, 1, '#f4e6b9'); }
  }
  spots(0, G, putt ? 9 : 3.9, putt ? 8 : 3.1, '#9fe08d'); spots(0, G, putt ? 8.4 : 3.5, putt ? 7.4 : 2.75, '#aeea9b');
  if (putt) for (let i = 0; i < 5; i++) spots(0, cup - 4 + i * 2.1, 6, .55, 'rgba(255,255,255,.1)');
  for (let i = 15; i >= 0; i--) { const z = (putt ? cup + 6 : 8) + i * 2.6, sd = i % 2 ? 1 : -1, q = P(sd * (6.2 + rnd(i + hole * 7) * 6), 0, z); if (z - cz > 1.5 && q[2] > 4) tree(ctx, q[0], q[1], q[2] * (2.4 + rnd(i) * 1.3), i % 3 ? '#4aa56c' : '#6fbf5f'); }
  if (hole === 3 && !putt) windmill(ctx, P(-7.5, 0, green + 6), look);
  // cup and flag
  const q = P(0, 0, cup), flag = putt ? 2 : 3; oval(ctx, q[0], q[1], Math.max(5, q[2] * .13), Math.max(2, q[2] * .045), '#24493a');
  if (!(putt && u > .75)) {
    line(ctx, q[0], q[1], q[0], q[1] - flag * q[2], '#ffffff', Math.max(2.5, q[2] * .05));
    const d = (putt ? 0 : h.wind) >= 0 ? 1 : -1, fl = q[2] * .95, top = q[1] - flag * q[2], w = Math.sin(look * 6) * fl * .1;
    ctx.fillStyle = '#ef5f4c'; ctx.beginPath(); ctx.moveTo(q[0], top); ctx.quadraticCurveTo(q[0] + d * fl * .5, top + w, q[0] + d * fl, top + fl * .28 + w); ctx.lineTo(q[0], top + fl * .58); ctx.fill();
  }
  if (!shot && !v.finished) {
    for (let i = 1; i < 14; i++) { const t = i / 14, w = P((aim * t) * (putt ? 2.6 : 6), putt ? .01 : Math.sin(t * Math.PI) * 3.6, mix(TEE, cup, t)); oval(ctx, w[0], w[1], Math.max(2, 5 - t * 3), Math.max(2, 5 - t * 3), 'rgba(255,255,255,.8)'); }
    const w = P(aim * (putt ? 2.6 : 6), 0, cup); aimMark(ctx, w[0], w[1], p.color, 13);
  }
  // ball
  const sink = shot?.holed && u >= 1 ? clamp((s - (putt ? 1.8 : FLY)) * 5, 0, 1) : 0, b = P(bx, by + .06, bz), g = P(bx, 0, bz);
  if (sink < 1) { shadow(ctx, g[0], g[1], Math.max(3, g[2] * .07), Math.max(1.5, g[2] * .025), .3); if (shot && !putt) for (let i = 1; i < 6; i++) { const t = Math.max(0, U - i * .02), w = P(mix(0, ex, t) + Math.sin(t * Math.PI) * -bend * k * .55, Math.sin(clamp(t / .86, 0, 1) * Math.PI) * (2.6 + shot.power * 1.4), mix(TEE, ez, t)); oval(ctx, w[0], w[1], 4 - i * .5, 4 - i * .5, `rgba(255,255,255,${.4 - i * .06})`); } ball(ctx, b[0], b[1], Math.max(6, b[2] * .07) * (1 - sink), '#ffffff', 0); }
  if (shot && !putt && u > .86 && u < 1) burst(ctx, g[0], g[1], 18, (u - .86) / .14, '#aeea9b');
  // golfer
  const fade = shot ? clamp(1.25 - s * 1.5, 0, 1) : 1;
  if (fade > 0) {
    const f = P(-.62, 0, TEE), wind = shot ? 1 - easeOut(s / .2) : v.charging ? v.power : .12, turn = shot ? mix(-1.7, 1.9, easeOut(s / .28)) : -wind * (putt ? .8 : 2.1);
    ctx.globalAlpha = fade; shadow(ctx, f[0], f[1] + 4, 74, 15);
    person(ctx, f[0], f[1] + 8, 300, { ...looks(p.color, p.slot), back: true, cap: '#ffffff', lean: .16, squat: .15, armL: [.18, .2], armR: [.03, .24],
      hold: (x, y) => { ctx.save(); ctx.translate(x, y - .02); ctx.rotate(-.55 + -turn * (putt ? .35 : 1)); line(ctx, 0, 0, 0, .36, '#c9d3dc', .018); round(ctx, -.02, .33, .1, .045, .02, '#3a4754'); ctx.restore(); } });
    ctx.globalAlpha = 1;
  }
  // wind or slope
  if (!v.finished && !v.card) {
    round(ctx, 24, 92, 196, 62, 16, 'rgba(255,255,255,.88)');
    const d = Math.sign(bend), n = Math.round(Math.abs(bend) * 25);
    words(ctx, putt ? 'Slope' : 'Wind', 70, 123, 21, '#284c60', { edge: 'rgba(255,255,255,0)' });
    if (!n) words(ctx, putt ? 'Flat' : 'Calm', 160, 123, 21, '#2c8a5c', { edge: 'rgba(255,255,255,0)' });
    else { const x = 165 + Math.sin(look * 4) * 4 * d; line(ctx, x - d * 26, 123, x + d * 22, 123, '#e2503f', 7); line(ctx, x + d * 24, 123, x + d * 10, 110, '#e2503f', 7); line(ctx, x + d * 24, 123, x + d * 10, 136, '#e2503f', 7); words(ctx, String(n), 118, 123, 24, '#e2503f', { edge: 'rgba(255,255,255,0)' }); }
  }
}
function windmill(ctx, [x, y, k], look) {
  if (k < 4) return; const s = k * 4.2;
  poly(ctx, [[x - s * .17, y], [x + s * .17, y], [x + s * .11, y - s * .75], [x - s * .11, y - s * .75]], '#f7ecd8'); poly(ctx, [[x - s * .14, y - s * .74], [x + s * .14, y - s * .74], [x, y - s]], '#d5604c');
  ctx.save(); ctx.translate(x, y - s * .74); ctx.rotate(look * 1.6); for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); rect(ctx, -s * .02, 0, s * .1, s * .46, 'rgba(255,255,255,.92)'); } ctx.restore();
}

/* ---- Comet Ballpark ---- */
const BASES = [[4.6, 9.6], [0, 14.6], [-4.6, 9.6]];
function baseball(ctx, v, s) {
  const shot = v.shot, c = shot ? shot.coming : v.coming, t = c.t, P = camera(2.1, 640, 196);
  ctx.drawImage(still(ctx, 'baseball', W, H, x => {
    sky(x, 0, '#3f8fd8', '#ffe2b8', 150, { sun: [180, 92], clouds: 4 }); rect(x, 0, 126, W, 76, '#4a5f86'); crowd(x, 134, 4, 16, 700);
    const [, wall, wk] = P(0, 0, 27);
    rect(x, 0, wall - wk * 1.5, W, wk * 1.5, '#2c7a55'); rect(x, 0, wall - wk * 1.5, W, 5, '#ffd24d');
    for (const [i, a] of ['COMET', 'BALLPARK'].entries()) words(x, a, 110 + i * 780, wall - wk * .75, 24, '#ffffff', { edge: 'rgba(0,0,0,0)' });
    rect(x, 0, wall, W, H - wall, gradient(x, 0, wall, 0, H, ['#6cbb68', '#4fa257']));
    for (let i = 0; i < 9; i++) if (i % 2) quad(x, P, -40, 40, 3 + i * 2.7, 3 + (i + 1) * 2.7, 'rgba(255,255,255,.07)');
    poly(x, [P(0, 0, 2.6), P(6.7, 0, 9.6), P(0, 0, 17.4), P(-6.7, 0, 9.6)], '#cf9a63');
    poly(x, [P(0, 0, 5.6), P(3.9, 0, 9.6), P(0, 0, 13.9), P(-3.9, 0, 9.6)], '#62b362');
    oval(x, P(0, 0, 9.4)[0], P(0, 0, 9.4)[1], 62, 15, '#d8a672'); oval(x, 500, P(0, 0, 3.4)[1], 330, 74, '#cf9a63');
    for (const sd of [-1, 1]) { const a = P(sd * .3, 0, 3.7), b = P(sd * 21, 0, 25); poly(x, [a, [a[0] + 7, a[1]], [b[0] + 2, b[1]], b], '#ffffff'); }
    for (const [bx, bz] of BASES) { const b = P(bx, 0, bz), r = b[2] * .3; poly(x, [[b[0], b[1] - r * .4], [b[0] + r, b[1]], [b[0], b[1] + r * .4], [b[0] - r, b[1]]], '#ffffff'); }
    const h = P(0, 0, 3.7); poly(x, [[h[0] - 32, h[1] - 9], [h[0] + 32, h[1] - 9], [h[0] + 32, h[1] + 4], [h[0], h[1] + 16], [h[0] - 32, h[1] + 4]], '#ffffff');
  }), 0, 0, W, H);
  const fly = shot && shot.score > 0;
  if (fly && shot.score > 1 && s > .5) crowd(ctx, 134, 4, 16, 700, v.now, 1);
  // fielders, runners, pitcher
  const land = fly ? [shot.aim * 9 + (shot.score === 1 ? 2 : 0), [0, 12, 18, 23, 34][shot.score]] : null;
  for (const [i, [fx, fz]] of [[-9, 20], [0, 22], [9, 20], [3.2, 12.4], [-3.2, 12.4]].entries()) {
    const near = land && Math.abs(land[0] - fx) < 6, run = near ? ease(s / 1.6) * .75 : 0, q = P(mix(fx, land?.[0] ?? fx, run), 0, mix(fz, Math.min(24, land?.[1] ?? fz), run));
    shadow(ctx, q[0], q[1], q[2] * .4, q[2] * .1); person(ctx, q[0], q[1], q[2] * 1.7, { ...looks('#f4f7fa', i + 1), pants: '#cfd8e2', cap: '#e2503f', step: near ? Math.sin(v.now * .02) : 0, look: land ? Math.sign(land[0] - fx) : 0 });
  }
  const bases = v.shown.bases;
  bases.forEach((on, i) => { if (!on) return; const [x, z] = BASES[i], q = P(x + .35, 0, z); shadow(ctx, q[0], q[1], q[2] * .4, q[2] * .1); person(ctx, q[0], q[1], q[2] * 1.75, { ...looks(me(v).color, i + 2), cap: me(v).color, squat: .3, step: .3 }); });
  const wind = !shot && t < 0 ? c.wait : 0, q = P(0, .16, 9.4), after = t >= 0;
  shadow(ctx, q[0], q[1], q[2] * .4, q[2] * .1);
  person(ctx, q[0], q[1], q[2] * 1.85, { ...looks('#ffffff', 3), pants: '#dfe6ee', cap: '#e2503f', lean: after ? .35 : -wind * .35, step: after ? .8 : wind * .5, squat: after ? .3 : 0, armR: after ? [-.05, .2] : wind > .3 ? [.14, -.16 - wind * .06] : [.03, .16], armL: [-.03, .16] });
  // the ball
  const target = c.pitch.x, zone = P(target * .95, 1, 4), start = [.12, 1.75, 9.1];
  const fromPitch = u => [mix(start[0], target * .95, u) + Math.sin(u * Math.PI) * c.pitch.bend * -.9, mix(start[1], 1, u) + Math.sin(u * Math.PI) * (c.pitch.flight > 1500 ? .9 : .25), mix(9.1, 4, u)];
  if (!shot && !v.finished && t >= 0) { const w = 26; ctx.globalAlpha = clamp(t * 4, 0, 1) * .5; oval(ctx, zone[0], zone[1], w, w, '#ffffff'); ctx.globalAlpha = 1; }
  let B = null;
  if (!shot) { if (t >= 0) B = fromPitch(t / .8); }
  else if (fly) { const u = clamp(s / [1, 1, 1.2, 1.4, 1.7][shot.score], 0, 1), from = fromPitch(t / .8); B = [mix(from[0], land[0], u), Math.max(.1, mix(1, 0, u) + Math.sin(u * Math.PI) * [0, .9, 4, 6, 9][shot.score]), mix(from[2], land[1], u)]; if (u >= 1 && shot.score === 4) B = null; }
  else B = fromPitch(Math.min(1.35, t / .8 + s * 1.2));
  if (B && B[2] > 2.6) { const b = P(...B), g = P(B[0], 0, B[2]); shadow(ctx, g[0], g[1], Math.max(3, g[2] * .07), Math.max(1.5, g[2] * .03), .3); ball(ctx, b[0], b[1], Math.max(4, b[2] * .075), '#ffffff', 0); if (b[2] > 60) { ctx.strokeStyle = '#e2503f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b[0] - b[2] * .05, b[1], b[2] * .06, -.8, .8); ctx.stroke(); } }
  if (!shot && !v.finished) { if (t >= 0) closing(ctx, zone[0], zone[1], 28, t); const a = P(v.aim * .95, 1, 4); aimMark(ctx, a[0], a[1], me(v).color, 15); }
  // batter: stands so that the bat reaches the aim
  const aim = shot ? shot.aim : v.aim, x = 500 + aim * 152 - 178, sw = shot ? easeOut(s / .17) : 0;
  shadow(ctx, x, 552, 72, 15);
  person(ctx, x, 562, 292, { ...looks(me(v).color, me(v).slot), back: true, cap: me(v).color, pants: '#ffffff', squat: .3, step: .6, lean: sw * .3,
    armL: [mix(.2, .3, sw), mix(.02, .08, sw)], armR: [mix(.1, .15, sw), mix(.02, .1, sw)],
    hold: (hx, hy) => { ctx.save(); ctx.translate(hx, hy); ctx.rotate(mix(.35 - (v.charging ? v.power * .5 : 0), 1.62, sw) + (shot && s > .17 ? -Math.min(1.8, (s - .17) * 9) * .9 : 0)); line(ctx, 0, .03, 0, -.12, '#8a5a34', .026); line(ctx, 0, -.12, 0, -.34, '#d9a263', .052); ctx.restore(); } });
  if (fly && s < .35) burst(ctx, zone[0], zone[1], 46, s / .35);
  if (!shot && t > -.4 && t < .5 && !v.finished) words(ctx, c.pitch.name, 500, 98, 26, '#ffffff');
  if (shot && shot.score === 4 && s > 1.2 && !v.calm) for (let i = 0; i < 4; i++) burst(ctx, 180 + i * 210, 80 + (i % 2) * 40, 60, clamp((s - 1.2 - i * .22) / .7, 0, 1.01), ['#ffd24d', '#ef6f5e', '#5fc3ea', '#7fd08a'][i]);
  // who is on base
  if (v.card) return;
  round(ctx, 24, 92, 122, 96, 16, 'rgba(255,255,255,.88)');
  for (const [i, [bx, by]] of [[114, 142], [85, 114], [56, 142]].entries()) { ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.PI / 4); round(ctx, -12, -12, 24, 24, 4, bases[i] ? '#f3b52f' : '#d3e0e8'); ctx.restore(); }
  ctx.save(); ctx.translate(85, 168); ctx.rotate(Math.PI / 4); round(ctx, -7, -7, 14, 14, 3, '#8fa6b5'); ctx.restore();
}
