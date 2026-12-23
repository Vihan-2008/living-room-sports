import { sports, evaluate, timingAt, incoming, golfNeeds, LANES, PINS, ballAt, pinsTaken, pinsReached, SHOWN } from './games.js';
import { createRace, raceInput, stepRace, standings } from './kart.js';
import { drawRace } from './race-view.js';
import { drawSport } from './sports-view.js';
import { play as sound, configure as configureSound, unlock } from './menu-sound.js';
import { engine } from './arcade-sound.js';
import { createSportsMatch, resolveShot, matchLabel, matchResult, sideName } from './sports-match.js';
const $ = id => document.getElementById(id);
let players = [], selected = 0, game = null, match = [], turn = 0, finished = false;
let aim = 0, power = .7, block = false, busy = false, charging = false, chargeStart = 0, advanceTimer;
let shot = null, lastPlay = 0, socket;
let race = null, sportMatch = null, lastFrame = null, lastHud = 0;
// What the picture shows until a shot's result is told, and what this turn is about.
let standing = [], shown = { health: [100, 100], bases: [] }, turnStart = 0, matchStart = 0, played = 0, rallies = 0, howKept = false, playing = '';
const aiming = { left: 0, right: 0 }, PACED = new Set(['tennis', 'boxing', 'baseball']);
const still = { aim: 0, power: .7, charging: false, block: false, shot: null };
const canvas = $('court'), ctx = canvas.getContext('2d');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/ws`);
  socket.onopen = () => { socket.send(JSON.stringify({ type: 'host' })); $('connection').textContent = 'Room online'; playing = ''; tellPhones(); };
  socket.onclose = () => {
    releaseSportsControls();
    if (race) for (const p of race.racers) if (!p.bot) raceInput(race, p.slot, { cancel: true });
    $('connection').textContent = 'Reconnecting…'; setTimeout(connect, 1500);
  };
  socket.onmessage = e => {
    const msg = JSON.parse(e.data);
    if (msg.type === 'roster') {
      const activeRemoteLost = sportMatch && players.some(p => p.slot === match[turn].slot && p.connected) && !msg.players.some(p => p.slot === match[turn].slot && p.connected);
      players = msg.players;
      if (race) for (const p of race.racers) if (!p.bot && p.slot > 0 && !players.some(q => q.slot === p.slot && q.connected)) raceInput(race, p.slot, { cancel: true });
      if (activeRemoteLost) releaseSportsControls();
      renderPlayers(); if (game) renderScores();
    }
    if (msg.type === 'error') $('connection').textContent = msg.message;
    if (msg.type === 'input') input(msg);
  };
}
function renderPlayers() {
  $('players').replaceChildren();
  for (const p of players) {
    const item = document.createElement('div'); item.className = `player ${p.connected ? '' : 'off'}`; item.style.setProperty('--p', p.color);
    const avatar = document.createElement('div'); avatar.className = 'avatar'; avatar.innerHTML = '<i></i>';
    const info = document.createElement('div'), name = document.createElement('strong'), status = document.createElement('small');
    name.textContent = p.connected ? p.name : `Player ${p.slot}`; status.textContent = p.connected ? `P${p.slot} · Connected` : 'Ready to join';
    info.append(name, status); item.append(avatar, info); $('players').append(item);
  }
  const joined = players.filter(p => p.connected).length;
  $('player-count').textContent = `${joined} ${joined === 1 ? 'remote' : 'remotes'} connected`;
}
// Phones show what is on the TV and whose turn it is.
const PHONE_HELP = {
  kart: 'Point to steer. Hold B to drift, A uses your item.', bowling: 'Aim, hold B, swing, let go.', tennis: 'Aim at the open side, then swing.',
  boxing: 'Aim at the pad and punch. Hold B to block.', golf: 'Aim, hold B, swing, let go.', baseball: 'Point at the pitch, then swing.'
};
function tellPhones() {
  const name = game ? game.name : 'Living Room Sports';
  const detail = !game ? 'Choose a sport with the arrows and A.' : race ? PHONE_HELP.kart : finished ? 'Press + for a new match.' : `${match[turn].name}’s turn. ${PHONE_HELP[game.id]}`;
  if (socket?.readyState !== WebSocket.OPEN || playing === name + detail) return;
  playing = name + detail; socket.send(JSON.stringify({ type: 'playing', name, detail }));
}
function select(index) { selected = (index + sports.length) % sports.length; document.querySelectorAll('.channel').forEach((el, i) => el.classList.toggle('selected', i === selected)); }
for (const [i, sport] of sports.entries()) {
  const button = document.createElement('button'); button.className = 'channel'; button.style.setProperty('--art', sport.color);
  const art = document.createElement('canvas'), title = document.createElement('div'); art.className = 'channel-art'; title.className = 'channel-title';
  title.innerHTML = `<strong>${sport.name}</strong><small>${sport.sport}</small>`;
  button.append(art, title); drawCard(art, sport.id);
  button.onfocus = button.onpointerenter = () => select(i); button.onclick = () => start(i); $('channels').append(button);
}
select(0);
function start(index) {
  clearTimeout(advanceTimer); select(index); game = sports[index];
  match = players.filter(p => p.connected).map(p => ({ ...p, score: 0 }));
  if (!match.length) match = [{ slot: 0, name: 'You', color: '#139ed3', score: 0 }];
  race = game.id === 'kart' ? createRace(match, Number($('course').value)) : null;
  sportMatch = race ? null : createSportsMatch(game.id, match);
  if (sportMatch) match = sportMatch.players;
  lastFrame = null; matchStart = turnStart = performance.now(); played = 0; rallies = 0; howKept = false; aiming.left = aiming.right = 0;
  turn = 0; finished = false; busy = false; shot = null; aim = 0; power = .7; charging = false; block = false;
  lastPlay = -Infinity;
  $('menu').hidden = true; $('game').hidden = false; $('game-title').textContent = game.name;
  $('game-help').textContent = sportMatch?.sides ? game.versusHelp : game.help;
  $('course-picker').hidden = !race; $('power-label').hidden = !!race;
  $('need').hidden = game.id !== 'golf'; $('game').classList.toggle('racing', !!race); $('how').hidden = $('restart').hidden = false;
  $('timing-label').hidden = !PACED.has(game.id); showNow();
  $('action').textContent = race ? 'Use item (A)' : 'Play / Swing (A)';
  $('controls-help').textContent = race ? 'Auto accelerate. Point or use left/right to steer. B drifts, Down brakes, A uses an item. Escape / Home returns to the menu.' : '← → aim · A or Space swings · hold B to charge or block · 1 recentres · − how to play · Esc back';
  $('result').textContent = ''; $('action').disabled = false; renderScores(); tellPhones(); unlock();
}
function home() { clearTimeout(advanceTimer); engine(null); game = null; race = null; shot = null; sportMatch = null; charging = false; block = false; $('menu').hidden = false; $('game').hidden = true; tellPhones(); }
// Home in a game returns to this channel list; Home on the list goes back to the Wii Menu,
// like the HOME button on a Wii.
function wiiMenu() { location.href = '/'; }
function renderScores() {
  if (race) {
    $('round').textContent = race.finished ? 'Race complete' : race.time < 0 ? 'Get ready…' : 'Three-lap race';
    $('turn').textContent = 'Everyone races together'; $('scores').replaceChildren();
    for (const [i, p] of standings(race).entries()) {
      const row = document.createElement('p'); row.style.color = p.color;
      row.textContent = `${i + 1}. ${p.name} · ${p.finishTime !== null ? p.finishTime.toFixed(1) + ' s' : race.finished ? 'Did not finish' : 'Lap ' + Math.min(3, Math.floor(p.distance / race.course.length) + 1) + '/3'} · ${p.item || 'No item'}`;
      $('scores').append(row);
    }
    const controlled = keyboardRacer();
    $('action').disabled = race.finished || !controlled?.item;
    return;
  }
  $('round').textContent = matchLabel(sportMatch);
  const current = match[turn];
  const offline = current.slot && !players.some(p => p.slot === current.slot && p.connected);
  $('turn').textContent = finished ? 'Good game, everyone!' : `${current.slot ? `${current.name}’s` : 'Your'} turn${offline ? ' (offline: use keyboard)' : ''}`;
  $('scores').replaceChildren();
  const label = p => { const name = document.createElement('span'); name.textContent = `${p.slot ? 'P' + p.slot + ' ' : ''}${p.name}`; name.style.color = p.color; return name; };
  // Head to head, each side gets one row: its players and the side's games or health.
  const rows = sportMatch.sides
    ? sportMatch.sides.map(side => ({ members: side.members.map(i => match[i]), score: game.id === 'tennis' ? `${side.games} ${side.games === 1 ? 'game' : 'games'}` : `${side.health} health` }))
    : match.map(p => ({ members: [p], score: `${p.score} ${p.score === 1 ? game.unit.replace(/s$/, '') : game.unit}` }));
  for (const { members, score } of rows) {
    const row = document.createElement('p'), names = document.createElement('span'), value = document.createElement('strong');
    members.forEach((p, i) => { if (i) names.append(' & '); names.append(label(p)); });
    value.textContent = score; row.append(names, value); $('scores').append(row);
  }
}
/** What the player on turn has to do right now: where to aim, how hard, and when. */
function situation(now) {
  const p = match[turn];
  if (game.id === 'golf') return golfNeeds(p.hole, p.strokes, p.distance);
  if (game.id === 'bowling') return { target: -LANES[(p.frames.length - 1) % LANES.length] };
  const coming = incoming(game.id, now - turnStart, played);
  return { coming, target: game.id === 'boxing' ? Math.sin(now * .001) * .45 : coming.target };
}
// The health bars and runners as they are now; during a shot the picture keeps the old ones until it lands.
function showNow() {
  if (!sportMatch) return;
  const p = match[turn];
  shown = { health: sportMatch.sides ? sportMatch.sides.map(s => s.health) : [...p.health], bases: [...p.bases] };
  if (p.pins === 10 || !standing.length) standing = PINS.map((_, i) => i);
}
function play(strength) {
  if (race) { const p = keyboardRacer(); if (p) raceInput(race, p.slot, { button: 'a', pressed: true }); return; }
  const now = performance.now();
  if (!game || busy || finished || now - lastPlay < 500) return;
  lastPlay = now; busy = true; charging = false; $('how').hidden = true;
  const id = game.id, p = match[turn], plan = situation(now), solo = !sportMatch.sides;
  // A guarded punch against the CPU is a lighter one, and a tapped swing still carries the ball.
  let force = strength ?? power;
  if (id === 'boxing' && solo && block) force = Math.min(force, .45);
  if (id === 'baseball') force = Math.max(.6, force);
  const result = { ...evaluate(id, { aim: id === 'golf' ? aim : aim - plan.target, power: force, timing: plan.coming?.timing, block, target: plan.target, need: plan.need, reach: plan.reach }) };
  shot = { aim, power: force, block, start: now, seed: ++played, coming: plan.coming, target: plan.target, need: plan.need, told: false, cues: [] };
  if (id === 'bowling') {
    const x = ballAt(aim, plan.target), fallen = p.pins === 10 ? pinsTaken(standing, x, result.score) : pinsReached(standing, x, force);
    result.score = fallen.length;
    Object.assign(shot, { x, pull: -plan.target, standing, fallen, swept: fallen.length > 0 && fallen.length === standing.length });
  }
  if (id === 'golf') Object.assign(shot, { hole: p.hole, stroke: p.strokes, distance: p.distance });
  // Alone on court, a decent hit keeps the rally going until somebody misses.
  let text = null;
  if (id === 'tennis' && solo && result.score >= 4 && result.score < 8) {
    if (++rallies > 1 && Math.random() < .3 + rallies * .06) { result.score = 7; result.text = 'The CPU can’t reach it!'; }
    else text = `${result.text} ${rallies > 1 ? `${rallies} in a row.` : 'Here it comes again.'}`;
  }
  const health = p.health[0], strokes = p.strokes, hole = p.hole;
  if (text === null) { text = resolveShot(sportMatch, result, { block }); rallies = 0; if (id === 'tennis') shot.point = result.score >= (solo ? 6 : 8) ? 'won' : result.score && !solo ? null : 'lost'; }
  if (id === 'golf') { shot.holed = p.hole !== hole && !/limit/.test(text) || p.done && !/limit/.test(text); shot.left = shot.holed ? 0 : p.hole !== hole ? 3 : p.distance; }
  if (id === 'boxing') {
    shot.counter = solo && p.health[0] < health;
    shot.knockout = solo ? p.health[1] === 0 : !!sportMatch.knockout;
  }
  Object.assign(shot, { score: result.score, text });
  shot.cues = cues(id, shot, strokes);
  $('result').textContent = ''; $('action').disabled = true;
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'rumble', slot: match[turn].slot, duration: result.score > 0 ? 100 : 40 }));
  advanceTimer = setTimeout(next, SHOWN[id][1]);
}
// Which sounds a shot makes, and when.
function cues(id, s, strokes) {
  if (id === 'bowling') { const at = 1350 - s.power * 350; return [[0, 'roll'], [at, s.fallen.length ? 'pins' : 'gutter']]; }
  if (id === 'tennis') return s.score ? [[0, 'racket'], [600, 'bounce'], ...(s.point === 'won' ? [] : [[760, 'racket']])] : [[0, 'swing']];
  if (id === 'boxing') return [[60, s.score ? 'punch' : 'swing'], ...(s.counter ? [[880, s.block ? 'blocked' : 'punch']] : [])];
  if (id === 'golf') return [[0, strokes ? 'putt' : 'tee'], ...(s.holed ? [[1850, 'cup']] : [[strokes ? 1800 : 1480, 'bounce']])];
  return s.score ? [[0, 'bat']] : [[0, 'swing'], [200, 'mitt']];
}
// The result is said once the ball has landed, not before.
function tell() {
  shot.told = true; $('result').textContent = shot.text;
  const id = game.id, great = shot.swept || shot.knockout || (id === 'tennis' && shot.point === 'won') || (id === 'baseball' && shot.score === 4);
  if (great) sound('great'); else if (id !== 'golf' || !shot.holed) sound(shot.score > 0 && shot.point !== 'lost' ? 'good' : 'bad');
  standing = standing.filter(i => !shot.fallen?.includes(i));
  // A punch shows on the bar at once; the one that comes back shows when the next turn starts.
  if (id === 'boxing') shown.health = sportMatch.sides ? sportMatch.sides.map(s => s.health) : [shot.counter ? shown.health[0] : match[0].health[0], match[0].health[1]];
  renderScores();
}
function next() {
  clearTimeout(advanceTimer);
  if (!shot.told) tell();
  turn = sportMatch.turn; finished = sportMatch.finished;
  busy = false; shot = null; power = .7; aim = 0; block = false; turnStart = performance.now(); showNow();
  if (finished) { $('result').textContent = matchResult(sportMatch, game.unit); sound('win'); }
  else { $('result').textContent = ''; $('action').disabled = false; }
  renderScores(); tellPhones();
}
function input(m) {
  // Cancellation must work even while a dialog or shot animation owns input.
  if (m.cancel === true) {
    if (race) {
      const p = m.slot === 0 ? keyboardRacer() : race.racers.find(p => p.slot === m.slot && !p.bot);
      if (p) raceInput(race, p.slot, m);
    } else if (game && (m.slot === match[turn].slot || m.slot === 0)) {
      releaseSportsControls();
    }
    return;
  }
  if ($('pair-dialog').open) { if (['home', 'b'].includes(m.button) && m.pressed) $('pair-dialog').close(); return; }
  if (!game) {
    if (!m.pressed) return;
    if (m.button === 'home') return wiiMenu();
    const before = selected;
    if (m.button === 'left' || m.button === 'minus') select(selected - 1);
    if (m.button === 'right' || m.button === 'plus') select(selected + 1);
    if (m.button === 'up' || m.button === 'down') {
      // The shelf wraps to as many columns as fit, so ask the page how many there are.
      const columns = getComputedStyle($('channels')).gridTemplateColumns.split(' ').length;
      const next = selected + (m.button === 'down' ? columns : -columns);
      if (next >= 0 && next < sports.length) select(next);
    }
    if (selected !== before) sound('hover');
    if (m.button === 'a' || m.button === 'two') start(selected);
    return;
  }
  if (race) {
    if (m.button === 'home' && m.pressed) return home();
    if (m.button === 'plus' && m.pressed && race.finished) return start(selected);
    const p = m.slot === 0 ? keyboardRacer() : race.racers.find(p => p.slot === m.slot && !p.bot);
    if (p) raceInput(race, p.slot, m);
    return;
  }
  if (m.slot !== match[turn].slot && m.slot !== 0) return;
  if (m.button === 'home' && m.pressed) return home();
  if (finished) { if (m.button === 'plus' && m.pressed) start(selected); return; }
  for (const way of ['left', 'right']) if (m.button === way) aiming[way] = m.pressed ? 1 : 0;
  if (m.button === 'minus' && m.pressed) { howKept = $('how').hidden; $('how').hidden = !howKept; }
  // A second press moves on once the result has been read out.
  if (busy) { if (shot?.told && ['a', 'two'].includes(m.button) && m.pressed && performance.now() - shot.start > SHOWN[game.id][0] + 350) next(); return; }
  if (m.pointing && Number.isFinite(m.x)) aim = m.x;
  if (m.shake || (m.button === 'one' && m.pressed)) aim = 0;
  if (m.button === 'left' && m.pressed) aim = clamp(aim - .03, -1, 1);
  if (m.button === 'right' && m.pressed) aim = clamp(aim + .03, -1, 1);
  if (m.button === 'b') {
    block = m.pressed;
    if (m.pressed) { charging = true; chargeStart = performance.now(); }
    else if (charging) { charging = false; if (game.id !== 'boxing') play(m.swing > .15 ? m.swing : power); }
  }
  if (((m.button === 'a' || m.button === 'two') && m.pressed) || (m.swing > .28 && (game.id !== 'golf' && game.id !== 'bowling' || !charging))) play(m.swing > .28 ? m.swing : undefined);
}
const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'a', ' ': 'a', Enter: 'a', b: 'b', Escape: 'home', Home: 'home', '1': 'one', '2': 'two', '+': 'plus', '-': 'minus' };
for (const type of ['keydown', 'keyup']) document.addEventListener(type, e => {
  if (e.target.matches('input, select, textarea') || $('pair-dialog').open) return;
  const button = keys[e.key]; if (!button || e.repeat) return;
  if (e.target.matches('button') && (e.key === 'Enter' || e.key === ' ')) return;
  // Arrows move the highlight, so Enter must start that sport and not press the button used before.
  if (type === 'keydown' && button !== 'a' && e.target.matches('button')) e.target.blur();
  e.preventDefault(); input({ slot: 0, button, pressed: type === 'keydown' });
});
$('action').onclick = () => play(); $('home').onclick = home; $('restart').onclick = () => start(selected);
$('wii-menu').onclick = wiiMenu;
$('course').onchange = () => { if (race) start(selected); };
function keyboardRacer() {
  const active = race?.racers.filter(p => !p.bot && p.finishTime === null) || [];
  return active.find(p => p.slot === 0) || active.find(p => !players.some(q => q.slot === p.slot && q.connected)) || active[0];
}
function releaseSportsControls() { charging = false; block = false; aiming.left = aiming.right = 0; }
window.addEventListener('blur', () => input({ slot: 0, cancel: true }));
document.addEventListener('visibilitychange', () => { if (document.hidden) input({ slot: 0, cancel: true }); });
for (const id of ['pair', 'pair-bottom']) $(id).onclick = () => {
  releaseSportsControls();
  if (race) for (const p of race.racers) if (!p.bot) raceInput(race, p.slot, { cancel: true });
  $('pair-dialog').showModal();
  loadJoinLinks();
};
$('close-pair').onclick = () => $('pair-dialog').close();
// Closing puts the focus back on the Pair button, where Enter would open it again: let it go.
$('pair-dialog').onclose = () => document.activeElement?.blur?.();
async function loadJoinLinks() {
  $('join-links').replaceChildren();
  $('join-links').textContent = 'Loading QR codes…';
  try {
    const response = await fetch('/config');
    if (!response.ok) throw new Error('Configuration unavailable');
    const config = await response.json();
    $('room-code').textContent = config.code;
    const current = new URL(location.href);
    const local = /^(localhost|.*\.localhost|127\.[\d.]+|0\.0\.0\.0|\[::1\]|\[::\])$/i.test(current.hostname);
    const links = [...new Set([...(local ? [] : [`${current.origin}/remote?code=${config.code}`]), ...config.addresses])];
    $('join-links').textContent = '';
    if (!links.length) $('join-links').textContent = 'No phone-accessible network address found. Connect this PC to Wi-Fi, then close and reopen this dialog. Localhost only opens on this PC.';
    for (const [i, url] of links.entries()) {
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener';
      if (i) { a.textContent = `If that does not open, try ${new URL(url).host}`; $('join-links').append(a); continue; }
      const image = document.createElement('img'); image.src = `/qr?url=${encodeURIComponent(url)}`;
      image.alt = 'Scan to join with a phone';
      image.width = 230; image.height = 230;
      const label = document.createElement('span'); label.textContent = 'Scan with the phone\'s camera, or open';
      const fallback = document.createElement('small'); fallback.textContent = `${new URL(url).host}/remote`;
      image.onerror = () => { image.hidden = true; label.textContent = 'QR unavailable. Open this phone link.'; };
      a.append(image, label, fallback); $('join-links').append(a);
    }
  } catch { $('join-links').textContent = 'Unable to load join links. Keep the app running, then close and reopen this dialog to retry.'; }
}
loadJoinLinks();
function clock() { const now = new Date(); $('clock').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); $('date').textContent = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' }); }
clock(); setInterval(clock, 1000); connect();

// The first screen's cards show each sport as it looks in play.
function drawCard(canvas, id) {
  canvas.width = 640; canvas.height = 360;
  const x = canvas.getContext('2d'), someone = [{ slot: 1, name: '', color: '#ef6a50' }], quiet = { ...still, now: 2600, calm: true, card: true };
  x.scale(.64, .64);
  if (id === 'kart') {
    const r = createRace(someone); r.time = 5;
    r.racers.forEach((p, i) => { p.box = 1; p.distance = 700 + [0, 62, 104, 150][i]; p.lane = [-.25, .55, -.5, .1][i]; p.speed = 100; });
    return drawRace(x, r, 2600, true, true);
  }
  const state = createSportsMatch(id, someone), p = state.players[0];
  p.bases = [true, false, true]; p.done = false;
  drawSport(x, { ...quiet, id, state, match: state.players, turn: 0, finished: true, standing: PINS.map((_, i) => i), coming: PACED.has(id) ? incoming(id, 1150, 0) : null, shown: { health: [100, 100], bases: p.bases } });
}
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// The picture is as sharp as the screen it is on, up to full HD.
function fitCanvas() {
  const width = Math.round(clamp((canvas.clientWidth || 1000) * (window.devicePixelRatio || 1), 640, 1920));
  if (canvas.width !== width) { canvas.width = width; canvas.height = Math.round(width * .562); }
  ctx.setTransform(width / 1000, 0, 0, width / 1000, 0, 0);
}
function draw(now) {
  requestAnimationFrame(draw); if (!game) return;
  // Pause the race under the pairing window; cap elapsed time after the window was hidden.
  const dt = lastFrame === null || $('pair-dialog').open ? 0 : (now - lastFrame) / 1000; lastFrame = now;
  fitCanvas();
  if (race) {
    const before = raceNoise();
    stepRace(race, dt); drawRace(ctx, race, now, calm()); hearRace(before);
    if (now - lastHud > 100) { renderScores(); lastHud = now; }
    if (race.time > 1.5 && race.time - dt <= 1.5) $('how').hidden = true;
    $('restart').hidden = $('course-picker').hidden = race.time > 0 && !race.finished;
    if (race.finished) { const winner = standings(race)[0]; $('result').textContent = `${winner.slot === 0 ? 'You win' : `${winner.name} wins`}! Press + to race again.`; }
    return;
  }
  if (now - matchStart > 9000 && !howKept) $('how').hidden = true;
  if (!busy && !finished) {
    aim = clamp(aim + (aiming.right - aiming.left) * Math.min(dt, .05) * .8, -1, 1);
    power = charging ? clamp((now-chargeStart)/1400, .05, 1) : .25 + .75 * timingAt(now * .65);
  }
  const plan = situation(now);
  $('power').value = shot ? shot.power : power; $('timing').style.left = `${clamp(shot ? shot.coming?.t ?? 0 : plan.coming?.t ?? 0, 0, 1) * 100}%`;
  if (plan.need) $('need').style.left = `${plan.need * 100}%`;
  if (shot) {
    while (shot.cues.length && now - shot.start >= shot.cues[0][0]) sound(shot.cues.shift()[1]);
    if (!shot.told && now - shot.start >= SHOWN[game.id][0]) tell();
  }
  drawSport(ctx, { id: game.id, now, state: sportMatch, match, turn, finished, aim, power, charging, block, shot, standing, shown, coming: plan.coming, calm: calm(), sideName: side => sideName(sportMatch, side) });
}
// The race's sounds come from what changed since the last frame.
const raceNoise = () => ({ time: race.time, finished: race.finished, racers: race.racers.map(p => ({ item: p.item, boost: p.boost, shield: p.shield, stun: p.stun, done: p.finishTime !== null, lap: Math.floor(p.distance / race.course.length) })) });
function hearRace(before) {
  if (race.time < 0 && Math.ceil(-race.time) !== Math.ceil(-before.time)) sound('tick');
  if (race.time >= 0 && before.time < 0) sound('go');
  race.racers.forEach((p, i) => {
    const was = before.racers[i];
    if (p.stun > 0 && !(was.stun > 0)) sound('zap');
    if (p.bot) return;
    if (p.item && !was.item) sound('item');
    if (p.boost > was.boost + .2) sound('boost');
    if (p.shield > was.shield + .2) sound('shield');
    if (p.finishTime !== null && !was.done) sound(p.place === 1 ? 'win' : 'good');
    else if (Math.floor(p.distance / race.course.length) > was.lap) sound('lap');
  });
  const driving = race.racers.filter(p => !p.bot && p.finishTime === null);
  engine(driving.length && !$('pair-dialog').open ? Math.max(...driving.map(p => p.speed)) / 110 : null);
}
// The menu's own sound setting and volume count here too.
fetch('/api/state').then(r => r.json()).then(({ settings }) => { if (settings?.display) configureSound({ enabled: settings.display.sounds, volume: settings.display.volume }); }).catch(() => {});
requestAnimationFrame(draw);
