export const sports = [
  { id: 'kart', name: 'Seabreeze Kart', sport: 'Kart racing', color: '#e5ad4e', unit: 'laps', help: 'Three laps, four racers. You drive forward by yourself: point or press left/right to steer. Hold B while steering to drift, then let go for a boost. A uses your item, Down brakes and 1 recentres.' },
  { id: 'bowling', name: 'Bluebird Lanes', sport: 'Bowling', color: '#4aaed3', unit: 'pins', help: 'Ten frames, with spare and strike bonuses. The arrows show which way the lane pulls the ball, so aim a little the other way. Hold B, swing forward, then release B. Or press A to roll.' },
  { id: 'tennis', name: 'Sunbeam Rally', sport: 'Tennis', color: '#78b961', unit: 'games', help: 'First to two games against the CPU. Aim at the open side of the court. Swing or press A when the ring closes on the ball. A good hit keeps the rally going; a great one wins the point.',
    versusHelp: 'Head to head, first to two games. Two players play singles; three or four play as two teams, taking turns to hit. Aim at the open side. Swing or press A when the ring closes on the ball. A strong shot wins the point, a weaker one goes back over, and a miss loses it.' },
  { id: 'boxing', name: 'Cloud Nine Ring', sport: 'Boxing', color: '#ed8e78', unit: 'damage', help: 'Three rounds of six punches against the CPU. Aim at the moving pad and punch with a swing or A when the ring closes on it. The CPU punches back: hold B to block.',
    versusHelp: 'Head to head over three rounds. Two players box each other; three or four box as tag teams. Take turns to punch the pad with a swing or A when the ring closes on it. Hold B to keep your guard up: easier timing, and the next punch against you lands at half strength, but so does yours. A knockout ends the bout; otherwise the healthier side wins.' },
  { id: 'golf', name: 'Clover Greens', sport: 'Golf', color: '#61b995', unit: 'strokes', help: 'Three par-3 holes; fewest strokes wins. Aim into the wind, or against the slope on the green. Stop the power at the little flag on the meter. Hold B and release with a swing, or press A.' },
  { id: 'baseball', name: 'Comet Ballpark', sport: 'Baseball', color: '#c6a164', unit: 'runs', help: 'Three innings. Three strikes make an out. Hits advance runners; each hit is followed by a CPU fielding out. Move the bat to where the pitch is coming. Swing or press A when the ring closes on the ball. Strong, well-timed hits travel farther.' }
];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export function timingAt(time) { return (Math.sin(time * 0.0025) + 1) / 2; }

// How long the ball or the opening takes to reach the player: a wind-up, the flight (the timing bar fills once)
// and a pause. Nobody is punished for letting one go by; the next one comes.
const PACE = { tennis: { lead: 550, flight: 1200, gap: 450 }, boxing: { lead: 250, flight: 1150, gap: 250 } };
export const PITCHES = [
  { name: 'Straight ball', flight: 1200, x: 0, bend: 0 }, { name: 'Slow ball', flight: 1650, x: .25, bend: 0 },
  { name: 'Fastball', flight: 900, x: -.15, bend: 0 }, { name: 'Curveball', flight: 1350, x: -.35, bend: .7 },
  { name: 'Straight ball', flight: 1150, x: .3, bend: 0 }, { name: 'Curveball', flight: 1300, x: .2, bend: -.8 }
];
// Where the far player stands. The open side is the other one.
const STANDS = [.5, -.45, .3, -.6, .6, -.25];
/** What is coming, `ms` after the turn began; `count` is how many have been played before it. */
export function incoming(id, ms, count = 0) {
  let left = Math.max(0, ms), n = count;
  for (;;) {
    const pitch = id === 'baseball' ? PITCHES[n % PITCHES.length] : null;
    const { lead, flight, gap } = pitch ? { lead: 900, gap: 500, flight: pitch.flight } : PACE[id];
    if (left < lead + flight + gap) {
      const t = (left - lead) / flight, there = STANDS[n % STANDS.length];
      return { t, timing: t >= 0 && t <= 1 ? t : 0, wait: clamp(left / lead, 0, 1), pitch, there, target: pitch ? pitch.x : -there * .9, n };
    }
    left -= lead + flight + gap; n++;
  }
}

// Each lane pulls the ball a little more than the last; the first runs straight.
export const LANES = [0, .14, -.18, .24, -.1, .28, -.3, .2, -.34, .34];
// Wind over the three holes (above 0 blows to the right), and how the greens slope.
export const HOLES = [{ length: 150, wind: 0, slope: 0 }, { length: 120, wind: .28, slope: -.14 }, { length: 175, wind: -.34, slope: .18 }];
/** The aim and power that put this golf shot in the right place. Short putts bend less and forgive more. */
export function golfNeeds(hole, stroke, distance) {
  const h = HOLES[(hole - 1) % HOLES.length];
  if (stroke === 0) return { target: -h.wind, need: .68 + (h.length - 150) / 210, reach: 1 };
  const reach = clamp(distance / 14, .3, 1);
  return { target: -h.slope * reach, need: .3 + Math.min(32, distance) / 32 * .45, reach };
}

// The ten pins, front first: [across, depth] in lane widths. The ball meets them at the same `across`.
export const PINS = [0, 1, 2, 3].flatMap(row => Array.from({ length: row + 1 }, (_, i) => [(i - row / 2) * .3, row * .26]));
export const ballAt = (aim, target) => (aim - target) * .9;
/** Which pins a first ball that scores `score` takes: the ones nearest its path. */
export function pinsTaken(standing, x, score) {
  return [...standing].sort((a, b) => Math.abs(PINS[a][0] - x) - Math.abs(PINS[b][0] - x) || PINS[a][1] - PINS[b][1]).slice(0, score);
}
/** A second ball has to reach the pins that are left; a falling pin can take the one behind it. */
export function pinsReached(standing, x, power) {
  const down = [];
  for (const pin of [...standing].sort((a, b) => a - b)) {
    const [px, pz] = PINS[pin];
    const pushed = power > .45 && down.some(d => pz > PINS[d][1] && pz - PINS[d][1] < .3 && Math.abs(px - PINS[d][0]) < .16);
    if (Math.abs(px - x) < .17 + power * .07 || pushed) down.push(pin);
  }
  return down;
}
// How long each shot is shown, in milliseconds, and when its result is said.
export const SHOWN = { bowling: [1500, 3100], tennis: [800, 1900], boxing: [260, 1650], golf: [2000, 3200], baseball: [900, 2600] };

export function evaluate(id, { aim = 0, power = 0.7, timing = 1, block = false, target = 0.15, need = 0.68, reach = 1 } = {}) {
  aim = clamp(aim, -1, 1); power = clamp(power, 0, 1); timing = clamp(timing, 0, 1);
  const accuracy = 1 - Math.abs(aim);
  const contact = clamp(1 - Math.abs(timing - 0.8) * (block && id === 'boxing' ? 1.6 : 3), 0, 1);
  if (id === 'bowling') { const score = clamp(Math.round(10 * accuracy * Math.min(1, power * 1.65)), 0, 10); return { score, text: score === 10 ? 'All ten! A clean sweep.' : `${score} pins down!` }; }
  if (id === 'golf') { const distance = Math.round((Math.abs(power - need) * 130 + Math.abs(aim - target) * 22) * reach); return { score: Math.max(0, 30 - distance), text: distance < 4 ? 'Right by the cup!' : `${distance} m from the flag` }; }
  if (id === 'tennis') { const score = Math.round(contact * (0.6 + 0.4 * accuracy) * 10); return { score, text: score >= 8 ? 'A beautiful winner!' : score ? 'Rally returned!' : 'Missed the ball!' }; }
  if (id === 'boxing') { const score = Math.round(contact * accuracy * (0.5 + power / 2) * 10); return { score, text: score >= 8 ? 'Perfect pad strike!' : score ? 'Punch connected!' : 'The pad slipped away!' }; }
  if (id === 'baseball') { const score = clamp(Math.floor(contact * power * accuracy * 5), 0, 4); return { score, text: ['Strike!', 'Single!', 'Double!', 'Triple!', 'Home run!'][score] }; }
  throw new Error('Unknown sport');
}
export function nextTurn(players, turn, round, rounds = 3) {
  const next = turn + 1;
  return next < players.length ? { turn: next, round, finished: false } : { turn: 0, round: round + 1, finished: round >= rounds };
}
