// The arcade's sounds, made with the same small synthesiser as the menu's.
import { SOUNDS, tone, whoosh, output } from './menu-sound.js';

const crowd = (t, length, gain) => { whoosh(t, length, 700, 1500, gain); whoosh(t + .05, length * .9, 1500, 900, gain * .7); };
const fanfare = (t, notes, gap = .1) => notes.forEach((f, i) => { const last = i === notes.length - 1; tone(f, t + i * gap, last ? .7 : .2, { type: 'triangle', gain: .12 }); tone(f / 2, t + i * gap, last ? .6 : .18, { gain: .07 }); });
const thud = (t, from, gain = .3, length = .16) => tone(from, t, length, { gain, attack: .002, to: from * .4 });

Object.assign(SOUNDS, {
  roll: t => { thud(t, 130, .3, .2); whoosh(t + .05, 1.2, 160, 320, .16); },
  pins: t => { for (let i = 0; i < 8; i++) { const at = t + i * .035 + Math.random() * .03; tone(700 + Math.random() * 900, at, .09, { type: 'triangle', gain: .09, attack: .001 }); } whoosh(t, .3, 2600, 700, .14); thud(t, 180, .2); },
  gutter: t => { thud(t, 110, .25, .3); whoosh(t, .5, 300, 140, .12); },
  racket: t => { thud(t, 620, .28, .09); whoosh(t, .1, 1800, 900, .1); },
  bounce: t => thud(t, 330, .13, .08),
  punch: t => { thud(t, 170, .42, .14); whoosh(t, .12, 1400, 300, .2); },
  blocked: t => { thud(t, 260, .25, .1); tone(1240, t, .12, { gain: .05 }); },
  swing: t => whoosh(t, .2, 500, 1700, .11),
  tee: t => { tone(1500, t, .05, { type: 'triangle', gain: .2, attack: .001 }); whoosh(t + .02, .5, 1200, 400, .08); },
  putt: t => tone(900, t, .06, { type: 'triangle', gain: .14, attack: .001 }),
  cup: t => { [0, .06, .11, .15].forEach((d, i) => tone(520 - i * 50, t + d, .06, { type: 'triangle', gain: .13, attack: .001 })); fanfare(t + .3, [784, 988, 1319], .08); },
  bat: t => { tone(980, t, .07, { type: 'square', gain: .1, attack: .001 }); thud(t, 420, .4, .09); },
  mitt: t => { thud(t, 240, .26, .09); whoosh(t, .07, 900, 400, .1); },
  good: t => { crowd(t, .8, .06); tone(784, t, .12, { gain: .09 }); tone(1047, t + .09, .22, { gain: .09 }); },
  great: t => { crowd(t, 1.7, .11); fanfare(t, [659, 784, 988, 1319]); },
  bad: t => { tone(330, t, .16, { type: 'triangle', gain: .09 }); tone(262, t + .14, .3, { type: 'triangle', gain: .09 }); },
  win: t => { crowd(t, 2.4, .11); fanfare(t, [523, 659, 784, 1047, 784, 1047, 1319], .12); },
  tick: t => tone(520, t, .14, { type: 'triangle', gain: .16 }),
  go: t => { tone(1047, t, .5, { type: 'triangle', gain: .18 }); tone(1568, t, .4, { gain: .08 }); },
  item: t => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, t + i * .045, .1, { gain: .08 })),
  boost: t => { whoosh(t, .7, 300, 2600, .16); tone(180, t, .5, { type: 'sawtooth', gain: .05, to: 620 }); },
  shield: t => { tone(600, t, .5, { gain: .1, to: 1200 }); tone(906, t, .5, { gain: .05, to: 1800 }); },
  zap: t => { tone(1900, t, .35, { type: 'square', gain: .06, to: 120 }); whoosh(t, .25, 3000, 500, .12); },
  lap: t => { tone(1047, t, .12, { gain: .1 }); tone(1397, t + .1, .25, { gain: .1 }); }
});

// One quiet motor for the whole race; its pitch follows the fastest player.
let motor = null;
/** speed from 0 to about 1.4, or null to switch the motor off. */
export function engine(speed) {
  const out = speed === null ? motor && output() : output();
  if (!out) return;
  const { ctx, master } = out;
  if (speed === null) {
    motor.amp.gain.setTargetAtTime(0, ctx.currentTime, .08);
    motor.osc.forEach(o => o.stop(ctx.currentTime + .5)); motor = null; return;
  }
  if (!motor) {
    const amp = ctx.createGain(), low = ctx.createBiquadFilter(); amp.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 420;
    const osc = ['sawtooth', 'triangle'].map(type => { const o = ctx.createOscillator(); o.type = type; o.connect(low); o.start(); return o; });
    low.connect(amp).connect(master); motor = { amp, osc };
  }
  motor.amp.gain.setTargetAtTime(.05 + speed * .03, ctx.currentTime, .1);
  motor.osc.forEach((o, i) => o.frequency.setTargetAtTime((52 + speed * 88) * (i ? 2.01 : 1), ctx.currentTime, .08));
}
