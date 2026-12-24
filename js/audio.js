/* Every sound is made on the spot: ball, net, iron, sneakers, whistle, crowd, powers, and the beat. */
(function (BP) {
'use strict';
const S = BP.sound = { on: true, music: true, vol: .8 }; let A = null, out, fx, beat, noise, crowd, ok = false;
S.start = function () {
  if (A) { if (A.state !== 'running') A.resume().catch(() => {}); return; }
  try {
    A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); const c = A.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 5; c.release.value = .18; out.connect(c); c.connect(A.destination); out.gain.value = S.vol; fx = A.createGain(); fx.gain.value = S.on ? 1 : 0; fx.connect(out); beat = A.createGain(); beat.gain.value = S.music ? .34 : 0; beat.connect(out);
    const n = A.sampleRate * 2; noise = A.createBuffer(1, n, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    /* people talking behind the fence */
    const s = A.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = .6; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .7; const f2 = A.createBiquadFilter(); f2.type = 'peaking'; f2.frequency.value = 1150; f2.gain.value = 7; crowd = { g: A.createGain(), f }; crowd.g.gain.value = 0; s.connect(f); f.connect(f2); f2.connect(crowd.g); crowd.g.connect(fx); s.start();
    ok = true; A.resume && A.resume().catch(() => {}); loop();
  } catch (e) { A = null; }
};
S.set = function (k, v) { S[k] = v; if (!ok) return; const t = A.currentTime; if (k === 'on') fx.gain.setTargetAtTime(v ? 1 : 0, t, .04); if (k === 'music') beat.gain.setTargetAtTime(v ? .34 : 0, t, .15); };
S.hush = v => { if (A) v ? A.suspend().catch(() => {}) : A.resume().catch(() => {}); };
const env = (g, t, a, d, v) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(f0, f1, d, v, type = 'sine', t = A.currentTime, to = fx, a = .003) { const o = A.createOscillator(), g = A.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); env(g, t, a, d, v); o.connect(g); g.connect(to); o.start(t); o.stop(t + a + d + .03); return o; }
function hiss(f, q, d, v, type = 'bandpass', t = A.currentTime, to = fx, a = .003, f1) { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + a + d); b.Q.value = q; env(g, t, a, d, v); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * 1.5); s.stop(t + a + d + .03); }
const iron = (v, t = A.currentTime) => [[392, .5], [676, .38], [1041, .3], [1523, .2], [2230, .12]].forEach(([f, d], i) => tone(f * (1 + Math.random() * .01), f * .995, d, v * (.5 - i * .08), i ? 'sine' : 'triangle', t));
const cheer = (v, d = 1.6) => { hiss(700, .5, d, v, 'bandpass', A.currentTime, fx, .12, 950); hiss(1500, .8, d * .8, v * .6, 'bandpass', A.currentTime, fx, .16, 1900); };
const P = {
  bounce: o => { const v = .30 * (o.v || 1); tone(118, 58, .10, v * 1.5); hiss(640, .8, .05, v * .8); },
  floor: o => { tone(108, 56, .10, Math.min(.42, .05 * o.v)); hiss(560, .8, .05, .10); },
  net: () => { hiss(3300, .7, .20, .34, 'bandpass', A.currentTime, fx, .02, 5200); hiss(1500, .9, .12, .14); },
  rim: o => { const v = Math.min(1, .25 + (o.v || 4) * .11); iron(.24 * v); hiss(900, 1, .06, .18 * v); tone(190, 120, .07, .22 * v, 'triangle'); }, board: o => { const v = Math.min(1, .3 + (o.v || 4) * .1); tone(170, 92, .16, .5 * v, 'triangle'); hiss(420, .9, .09, .28 * v); },
  bonk: () => { const t = A.currentTime; tone(610, 190, .13, .6, 'triangle', t); tone(1220, 520, .07, .22, 'sine', t); hiss(900, 1.2, .05, .4, 'bandpass', t); }, sweep: () => { hiss(700, .7, .34, .26, 'bandpass', A.currentTime, fx, .10, 3400); tone(150, 90, .2, .18, 'triangle', A.currentTime + .16); }, out: () => { const t = A.currentTime; tone(330, 320, .16, .22, 'square', t); tone(247, 240, .34, .22, 'square', t + .15); },
  hey: () => { const t = A.currentTime; tone(520, 700, .09, .20, 'sawtooth', t); hiss(1100, 2.4, .16, .30, 'bandpass', t); tone(1175, 1175, .10, .12, 'triangle', t + .02); tone(1568, 1568, .18, .12, 'triangle', t + .10); },
  gb: () => { const t = A.currentTime; tone(70, 26, 1.3, 1, 'sine', t); hiss(240, .6, .9, .6, 'lowpass', t); tone(110, 440, .85, .16, 'sawtooth', t, fx, .3); for (let i = 0; i < 9; i++) tone(58, 40, .16, .7, 'sine', t + .9 + i * .42); },
  gbhit: o => { const t = A.currentTime, f = [0, 784, 988, 1319][o.n] || 784; tone(f, f, .3, .24, 'triangle', t); tone(f * 2, f * 2, .24, .10, 'sine', t); hiss(1800, .8, .06, .4); },
  gbok: () => { const t = A.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .8, .16, 'triangle', t + i * .045)); tone(60, 28, 1, .9, 'sine', t); cheer(.6, 2.6); }, gbfail: () => { const t = A.currentTime; tone(220, 62, .7, .4, 'sawtooth', t); tone(233, 66, .7, .3, 'square', t); hiss(500, .5, .5, .5, 'bandpass', t); P.ooh(); }, brick: () => { tone(150, 60, .18, .6, 'triangle'); hiss(380, .7, .16, .5); iron(.12); },
  dunk: o => { const t = A.currentTime; tone(92, 34, .42, .95, 'sine', t); iron(.40, t); iron(.18, t + .09); hiss(1100, .5, .28, .40, 'bandpass', t); hiss(3200, .7, .3, .24, 'bandpass', t + .03); cheer(.42, 2.2); if (o.big) tone(52, 26, .9, .8, 'sine', t + .02); },
  block: o => { if (o.two) { tone(150, 52, .18, .9, 'triangle'); hiss(700, .8, .10, .7); } else { hiss(1300, .7, .09, .85); tone(210, 70, .14, .7, 'triangle'); } cheer(.32); }, slap: () => { hiss(1900, .9, .06, .5); tone(260, 120, .07, .3, 'triangle'); },
  squeak: () => { const f = 1700 + Math.random() * 900; tone(f, f * 1.32, .055, .05, 'sawtooth'); }, step: () => hiss(300, .8, .04, .05),
  whistle: () => { const t = A.currentTime, g = A.createGain(), l = A.createOscillator(), lg = A.createGain(); l.frequency.value = 34; lg.gain.value = .5; l.connect(lg); lg.connect(g.gain); g.gain.setValueAtTime(.5, t); const e = A.createGain(); env(e, t, .015, .52, .26); g.connect(e); e.connect(fx); for (const f of [2320, 2455]) { const o = A.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + .6); } l.start(t); l.stop(t + .6); hiss(2400, 3, .5, .16, 'bandpass', t); },
  green: () => { const t = A.currentTime; tone(1318, 1318, .22, .16, 'sine', t); tone(1976, 1976, .34, .15, 'sine', t + .055); tone(2637, 2637, .4, .08, 'sine', t + .11); },
  power: () => { const t = A.currentTime; tone(90, 520, .40, .28, 'sawtooth', t, fx, .02); hiss(400, .8, .45, .3, 'bandpass', t, fx, .05, 4200); tone(64, 30, .9, .95, 'sine', t + .38); hiss(180, .6, .6, .5, 'lowpass', t + .38); },
  fire: () => { hiss(320, .5, .9, .6, 'bandpass', A.currentTime, fx, .08, 1800); tone(130, 60, .6, .5, 'triangle'); }, whoosh: () => hiss(500, .8, .26, .18, 'bandpass', A.currentTime, fx, .07, 1700), pass: () => hiss(900, .9, .08, .12),
  portal: () => { const t = A.currentTime; [880, 1175, 1568, 2093].forEach((f, i) => tone(f, f * 1.01, .16, .10, 'sine', t + i * .03)); hiss(3000, 2, .22, .10, 'bandpass', t, fx, .02, 6000); }, blink: () => { tone(1800, 240, .14, .20, 'sawtooth'); hiss(2600, 1, .14, .22, 'bandpass', A.currentTime, fx, .004, 500); },
  zap: () => { const t = A.currentTime; for (let i = 0; i < 7; i++) tone(1400 + Math.random() * 1800, 200, .05, .20, 'sawtooth', t + i * .028); hiss(300, .4, 1.1, .8, 'lowpass', t + .05); }, quake: () => { tone(58, 22, 1.5, 1, 'sine'); hiss(150, .5, 1.6, 1, 'lowpass'); hiss(700, .5, .5, .4); }, stone: () => { tone(120, 44, .2, .75, 'triangle'); hiss(520, .7, .16, .55); }, shield: () => { tone(620, 1240, .22, .22, 'triangle'); tone(930, 1860, .26, .14, 'sine'); }, twang: () => { tone(180, 420, .16, .3, 'triangle'); }, rubber: () => { const t = A.currentTime; tone(120, 560, .22, .34, 'triangle', t); tone(180, 840, .22, .12, 'sawtooth', t); hiss(700, 3, .2, .16, 'bandpass', t, fx, .02, 2400); }, snap: () => { const t = A.currentTime; tone(620, 130, .16, .32, 'triangle', t); hiss(2100, .9, .05, .5, 'bandpass', t + .15); tone(210, 90, .09, .4, 'triangle', t + .15); },
  ready: () => { const t = A.currentTime; tone(784, 784, .14, .11, 'triangle', t); tone(1175, 1175, .26, .11, 'triangle', t + .09); }, tap: () => hiss(2400, 2, .025, .16), buzz: () => tone(150, 140, .16, .16, 'square'), train: () => { hiss(110, .5, 7.5, .42, 'lowpass', A.currentTime, fx, 1.6); hiss(480, .6, 7, .07, 'bandpass', A.currentTime, fx, 1.6); },
  cheer: o => cheer(o.v || .3, o.d || 1.8), ooh: () => { hiss(430, 2.2, .8, .5, 'bandpass', A.currentTime, fx, .14, 330); hiss(800, 3, .7, .2, 'bandpass', A.currentTime, fx, .14, 620); }, laugh: () => { const t = A.currentTime; for (let i = 0; i < 5; i++) hiss(620 - i * 30, 3, .08, .24, 'bandpass', t + i * .12); }, over: () => { const t = A.currentTime; tone(220, 220, 1.1, .3, 'sawtooth', t); tone(277, 277, 1.1, .22, 'sawtooth', t); cheer(.6, 4); }
};
let lastAt = {}; S.play = function (k, o = {}) { if (!ok || !S.on || A.state !== 'running') return; const t = A.currentTime; if (t - (lastAt[k] || 0) < .045) return; lastAt[k] = t; try { P[k] && P[k](o); } catch (e) {} };
S.crowd = v => { if (ok) { const t = A.currentTime; crowd.g.gain.setTargetAtTime(.02 + v * .16, t, .25); crowd.f.frequency.setTargetAtTime(480 + v * 420, t, .3); } };

/* ---------- the beat: a lazy boom-bap loop with electric piano. Written for this game ---------- */
const N = n => 440 * 2 ** ((n - 69) / 12), CH = [[[57, 60, 64, 67, 71], 33], [[53, 57, 60, 64, 67], 29], [[50, 57, 60, 65, 64], 38], [[52, 56, 62, 65, 67], 28]], K1 = [1, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0], K2 = [1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0], SN = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], HAT = [.8, .25, .6, .3, .8, .25, .65, .4, .8, .25, .6, .3, .8, .35, .7, .5], BS = [[0, 0], [3, 12], [7, 0], [10, 7], [14, 10]], LEAD = [[2, 76], [5, 74], [8, 72], [11, 69], [18, 71], [21, 72], [24, 76], [34, 79], [37, 76], [40, 74], [44, 72], [50, 71], [53, 68], [56, 71]];
let step = 0, next = 0, timer = 0; S.bpm = 90; S.key = 0;
function loop() {
  clearTimeout(timer); timer = setTimeout(loop, 90); if (!S.music || !ok || A.state !== 'running') { next = 0; return; } if (!next || next < A.currentTime - .3) next = A.currentTime + .06; const sx = 60 / S.bpm / 4;
  while (next < A.currentTime + .24) {
    const i = step % 16, bar = Math.floor(step / 16), c = CH[bar % 4], t = next + (i % 2 ? sx * .26 : 0), k = (bar % 2 ? K2 : K1)[i], mel = Math.floor(bar / 8) % 2;
    if (k) { tone(128, 42, .20, .95, 'sine', t, beat); hiss(90, .7, .03, .4, 'lowpass', t, beat); } if (SN[i]) { hiss(1750, .55, .15, .60, 'bandpass', t, beat); tone(196, 148, .09, .40, 'triangle', t, beat); } if (HAT[i] > .3 || bar % 2) hiss(8200, .8, i === 14 && bar % 4 === 3 ? .16 : .035, HAT[i] * .14, 'highpass', t, beat);
    for (const [s, d] of BS) if (s === i && !(bar % 4 === 3 && s === 10)) { const f = N(c[1] + d + S.key); tone(f, f, .26, .50, 'triangle', t, beat, .008); tone(f, f, .30, .42, 'sine', t, beat, .008); }
    if (i === 0 || i === 7 && bar % 2) for (const n of c[0]) { const f = N(n + S.key), g = i ? .035 : .055; tone(f, f, i ? .5 : 1.5, g, 'sine', t + Math.random() * .012, beat, .01); tone(f * 2.004, f * 2, i ? .2 : .5, g * .4, 'sine', t, beat, .004); }
    if (mel) for (const [s, n] of LEAD) if (s === step % 64) { const f = N(n + S.key); tone(f, f, .34, .075, 'triangle', t, beat, .012); tone(f * 1.006, f * 1.004, .4, .04, 'sine', t, beat, .02); }
    if (Math.random() < .10) hiss(5200, 5, .008, .05, 'bandpass', t, beat); step++; next += sx;
  }
}
})(window.BP);
