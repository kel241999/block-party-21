/* Moving like a person. The poses in clips.js come from recordings of real people playing basketball; this file plays them back:
   strides picked and mixed by how fast and which way he's going, his own habits on top, shoes that hold the floor,
   and a dribble that keeps time with his feet. anim.js asks for a body with base(), everything else goes over it. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, wrap, ease, bell, TAU } = BP.U, A = BP.POSE, P = BP.Actor.prototype, HL = 12, HR = 24, FL = 36, FR = 43, N = 50, M = 52, UNIT = 1 / 8000;

/* ---------- the recordings ---------- */
const C = {};
for (const k in BP.CLIPS) {
  const c = BP.CLIPS[k], s = atob(c.d), b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); const q = new Int16Array(b.buffer), d = new Float32Array(q.length); for (let i = 0; i < d.length; i++) d[i] = q[i] * UNIT;
  const mean = new Float32Array(M); for (let i = 0; i < d.length; i++) mean[i % M] += d[i] / c.n; C[k] = { n: c.n, dur: c.dur, loop: c.loop, S: c.S, way: c.way, v: c.S / c.dur, turn: c.turn, d, mean };
}
BP.CLIPS = null; BP.MOCAP = C;
/* turned over: the left does what the right did */
const FROM = new Uint8Array(M), SIGN = new Float32Array(M).fill(1); for (let i = 0; i < M; i++) FROM[i] = i < 12 ? i : i < 24 ? i + 12 : i < 36 ? i - 12 : i < 43 ? i + 7 : i < 50 ? i - 7 : i === 50 ? 51 : 50;
for (const i of [1, 4, 5, 7, 8, 10, 11]) SIGN[i] = -1; for (const o of [HL, HR]) for (let i = 0; i < 12; i += 3) SIGN[o + i] = -1; for (const o of [FL, FR]) SIGN[o] = SIGN[o + 4] = SIGN[o + 5] = -1;
/* adds k times the pose at u (0 to 1) to out, on a smooth curve through the keys */
const add = (out, c, u, k, flip) => {
  const n = c.n, d = c.d; let a, b, e, g, f; if (c.loop) { u = (u - Math.floor(u)) * n; const i = Math.min(n - 1, u | 0); f = u - i; a = (i + n - 1) % n; b = i; e = (i + 1) % n; g = (i + 2) % n; } else { u = clamp(u) * (n - 1); const i = Math.min(n - 2, u | 0); f = u - i; a = Math.max(0, i - 1); b = i; e = i + 1; g = Math.min(n - 1, i + 2); }
  const f2 = f * f, f3 = f2 * f, w0 = (-f3 + 2 * f2 - f) * .5 * k, w1 = (3 * f3 - 5 * f2 + 2) * .5 * k, w2 = (-3 * f3 + 4 * f2 + f) * .5 * k, w3 = (f3 - f2) * .5 * k; a *= M; b *= M; e *= M; g *= M;
  if (!flip) for (let i = 0; i < M; i++) out[i] += d[a + i] * w0 + d[b + i] * w1 + d[e + i] * w2 + d[g + i] * w3; else for (let i = 0; i < M; i++) { const j = FROM[i]; out[i] += (d[a + j] * w0 + d[b + j] * w1 + d[e + j] * w2 + d[g + j] * w3) * SIGN[i]; }
};
const addMean = (out, c, k, flip) => { for (let i = 0; i < M; i++) out[i] += (flip ? c.mean[FROM[i]] * SIGN[i] : c.mean[i]) * k; };
/* turns his hips and feet under him */
const spin = (T, a) => { if (!a) return; const c = Math.cos(a), s = Math.sin(a); for (const [x, z] of [[1, 2], [FL, FL + 2], [FR, FR + 2], [FL + 5, FL + 6], [FR + 5, FR + 6]]) { const X = T[x], Z = T[z]; T[x] = X * c + Z * s; T[z] = Z * c - X * s; } T[5] += a; T[FL + 4] += a; T[FR + 4] += a; };
const near = (x, t, r, dt) => x + (t - x) * (1 - Math.exp(-r * dt));
P.mem = function () { return this.mo || (this.mo = { psi: 0, pv: 0, gv: 0, wx: 0, wz: 0, back: false, ball: 0, left: 0, def: 0, go: 0, run: 0, low: 0, grip: [1, 1], off: [0, 0], e: [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]], st: null, f0: 0, tail: null, idle: Math.random(), shift: 0, wait: 1, sx: 0, sz: 0, tx: 0, tz: 0, sf: 0, sync: 0, w: 1 }); };

/* ---------- strides: slow to fast, without the ball and with it ---------- */
const FREE = [C.walk, C.jog, C.run, C.fast], BALL = [C.dwalk, C.djog, C.dfast], X = new Float32Array(M), Y = new Float32Array(M), Z = new Float32Array(M);
const G0 = { S: 0, f: 0 };
/* one gear or two next to each other */
const gear = (L, v, u, k, flip) => { let i = 0; while (i < L.length - 2 && v > L[i + 1].v) i++; const a = L[i], b = L[i + 1], q = ease(clamp((v - a.v) / (b.v - a.v))); if (q < 1) { add(X, a, u, k * (1 - q), flip); addMean(Y, a, k * (1 - q), flip); } if (q > 0) { add(X, b, u, k * q, flip); addMean(Y, b, k * q, flip); } G0.S += k * lerp(a.S, b.S, q); G0.f += k * lerp(1 / a.dur, 1 / b.dur, q); };

/* a body doesn't turn like a compass needle: his shoulders get there a moment after the game says so */
P.swing = function (o, st, dt) {
  const m = this.mem(); if (m.fv === undefined || st.k === 'fin' || st.k === 'pose' || st.k === 'form' || dt < 2e-3 && Math.abs(wrap(o.f - m.fv)) < .01) { m.fv = o.f; m.fs = 0; return o.f; }
  const w = st.k === 'shoot' || st.k === 'pass' ? 34 : 19, n = Math.max(1, Math.ceil(dt * 118)), h = dt / n; for (let i = 0; i < n; i++) { m.fs = (m.fs + wrap(o.f - m.fv) * w * w * h) / (1 + 2 * w * h); m.fv += m.fs * h; } const e = wrap(o.f - m.fv); if (Math.abs(e) > 1) m.fv = o.f - Math.sign(e); this.yaw = wrap(o.f - m.fv); return m.fv;
};

P.base = function (o, st, dt, v, lx, lz, go, run, def, low, w) {
  const T = this.T, m = this.mem(), s = this.b.s * this.size, G = this.gait, has = !!o.holds, H = o.hand || 1; m.gv = v > m.gv ? near(m.gv, v, 24, dt) : Math.max(v, near(m.gv, v, 7.5, dt)); const vu = m.gv / s; run = clamp((m.gv - 1.6) / 4.6);      // the game stops him dead, a body doesn't: the stride dies down over a few frames
  m.ball = near(m.ball, has ? 1 : 0, 9, dt); m.left = near(m.left, H < 0 ? 1 : 0, 13, dt); m.def = near(m.def, def ? 1 : 0, 9, dt);
  /* ---- standing ---- */
  m.idle = (m.idle + dt / C.idle.dur) % 1; const live = o.live, D = m.def;
  if ((m.wait -= dt) < 0) { m.shift++; const r = Math.random(), q = Math.random(); m.wait = def ? .7 + r * 1.3 : 1.8 + r * 3.2; const big = live ? 1 : .5; m.tx = (q - .5) * .12 * big; m.tz = (r - .5) * (def ? .26 : .20) * big; }                        // never quite still: he shifts his weight and resets his feet
  m.sx = near(m.sx, m.tx, 3, dt); m.sz = near(m.sz, m.tz, 3, dt);
  Z.fill(0); add(Z, C.idle, m.idle, 1.25, 0); addMean(Z, C.idle, -1.25, 0); for (let i = 0; i < 12; i++) T[i] += Z[i] * (1 - D * .7); for (const O of [HL, HR]) for (let i = 0; i < 3; i++) T[O + i] += Z[O + i] * .8;
  T[1] += m.sx * .7; T[2] += m.sz * .15; T[4] -= m.sx * .5; T[7] += m.sx * .7; T[FL + 2] += m.sz; T[FR + 2] -= m.sz; T[FL] += Math.abs(m.tz) * .15; T[FR] -= Math.abs(m.tz) * .15;
  if (D > .01) { Z.fill(0); const u = (this.t * .85) % 1; add(Z, C.guard, u, 1, m.shift & 1); const y = Math.sin(this.t * 11) * .008; for (let i = 0; i < 12; i++) T[i] = lerp(T[i], i === 9 ? Z[i] * .6 : i === 10 || i === 11 ? Z[i] * .3 : i === 6 ? Z[i] * .8 : Z[i], D * .8); T[0] += y * D; for (const O of [HL, HR]) for (let i = 0; i < 3; i++) T[O + i] += (Z[O + i] - (m.shift & 1 ? C.guard.mean[FROM[O + i]] * SIGN[O + i] : C.guard.mean[O + i])) * .6 * D; for (const O of [FL, FR]) { T[O] = lerp(T[O], (O === FL ? .29 : -.29), D); T[O + 4] = lerp(T[O + 4], Z[O + 4], D * .6); } }
  if (m.ball > .01) {
    const h = this.own ? BP.HANDLES[this.g.h] : null, L = clamp((o.tight ? .6 : 0) + (h ? h.low * 5.5 : .2)); m.low = near(m.low, L, 6, dt); const u = this.dr + .13, k = m.ball * .85; Z.fill(0);
    for (const [q, flip] of [[1 - m.left, 0], [m.left, 1]]) if (q > .01) { add(Z, C.drib, u, q * (1 - m.low), flip); add(Z, C.low, u, q * m.low, flip); }
    for (let i = 0; i < 9; i++) T[i] = lerp(T[i], i === 6 ? Z[i] * .75 : i === 0 ? Z[i] * .8 : Z[i], k); const O = H > 0 ? HL : HR; for (let i = 0; i < 12; i++) T[O + i] = lerp(T[O + i], Z[O + i], k * .7); for (const [F, g] of [[FL, 1], [FR, -1]]) { T[F] = lerp(T[F], g * lerp(.165, .30, m.low), k); T[F + 2] = lerp(T[F + 2], (g * H > 0 ? .10 : -.08) + g * m.sz, k); }
  }
  /* ---- going somewhere ---- */
  m.grip[0] = m.grip[1] = 1; const mv = m.go = ease(clamp((m.gv - .15) / .95)); if (mv < .005) { m.up = 0; m.psi = near(m.psi, 0, 8, dt); m.pv = 0; m.sf = 0; m.wx = v > .02 ? this.vx / v : 0; m.wz = v > .02 ? this.vz / v : 0; return; }
  if (mv < .12 && m.up !== 1) { m.up = 1; const bk = O => (T[O] * Math.sin(m.fv) + T[O + 2] * Math.cos(m.fv)) * this.vx + (T[O + 2] * Math.sin(m.fv) - T[O] * Math.cos(m.fv)) * this.vz; this.ph = bk(FL) < bk(FR) ? .13 : .63; } else if (mv > .5) m.up = 0;           // he pushes off the foot that's behind him
  /* hips turn toward where he's going, the chest stays on his man */
  /* legs can't change direction in a frame: a turn goes through the middle, with his feet under him */
  const kd = 1 - Math.exp(-(st.k === 'move' ? 30 : 10.5) * dt), cf = Math.cos(m.fv), sf = Math.sin(m.fv); m.wx += (v > .3 ? this.vx / v - m.wx : 0) * kd; m.wz += (v > .3 ? this.vz / v - m.wz : 0) * kd; const full = Math.min(1, hyp(m.wx, m.wz) * 1.08);
  let a = Math.atan2(m.wx * sf - m.wz * cf, m.wx * cf + m.wz * sf); if (Math.abs(a) > 2.3 && Math.abs(m.psi) > .3 && a * m.psi < 0) a += TAU * Math.sign(m.psi);
  const amp = def ? ease(clamp((vu - 2.7) / 1.5)) : ease(clamp((vu - .4) / .8)), lim = lerp(def ? 1.0 : 1.2, 2.5, ease(clamp((vu - 3.2) / 1.5))), back = m.back = Math.abs(a) > (m.back ? 1.7 : 2.1) && lim < (m.back ? 2.3 : 1.9), want = (back ? clamp(a - Math.PI * Math.sign(a), -.5, .5) : clamp(a, -lim, lim)) * (st.k === 'move' && st.m !== 'wrap' ? 0 : amp); m.pv = near(m.pv, clamp((want - m.psi) * 13, -8, 8), 26, dt); m.psi += m.pv * dt;
  const d = wrap(a - m.psi), cd = Math.cos(d), sd = Math.sin(d), side = def ? C.slide : C.side, left = sd > 0, fast = clamp((vu - 5.6) / 3); X.fill(0); Y.fill(0); G0.S = G0.f = 0;
  const fS = cd < 0 ? C.back.S : lerp(1.6, 3.6, clamp((vu - 1.4) / 4.2)), wf0 = Math.abs(cd) / fS, ws0 = Math.abs(sd) / side.S, wf = wf0 / (wf0 + ws0), ws = 1 - wf, ph = this.ph;
  if (wf > .02) {
    if (cd < 0) { for (const [q, flip] of [[1 - m.left, 0], [m.left, 1]]) if (q > .01) { add(X, C.back, ph + (flip ? .5 : 0), wf * q, flip); addMean(Y, C.back, wf * q, flip); } G0.S += wf * C.back.S; G0.f += wf / C.back.dur; }
    else { if (m.ball < .99) gear(FREE, vu, ph, wf * (1 - m.ball), 0); if (m.ball > .01) { if (m.left < .99) gear(BALL, vu, ph, wf * m.ball * (1 - m.left), 0); if (m.left > .01) gear(BALL, vu, ph + .5, wf * m.ball * m.left, 1); } }
  }
  if (ws > .02) { add(X, side, ph + (left ? 0 : .5), ws, !left); addMean(Y, side, ws, !left); G0.S += ws * side.S; G0.f += ws / side.dur; }
  /* one stride covers what his feet say it does */
  const lg = this.leg ? 1 + this.leg * 1.05 : 1, q = vu / (G0.S * G0.f), long = (q < 1 ? q ** .55 : q ** .5) * lerp(1, G.str, .3 + .5 * run) * lg, S = G0.S * long * s * Math.max(.75, full); m.sf = Math.min(2.35, v / S); this.ph = (ph + m.sf * dt) % 1;
  const lift = clamp(long / lg, .45, 1.25) * lg * (1 + (G.lift - 1) * .55 * run), K = [0, 0]; for (const [O, g, i] of [[FL, 1, 0], [FR, -1, 1]]) {
    X[O] = Y[O] + (X[O] - Y[O]) * Math.min(long, 1.12) * full + g * ((G.feet || 1) - 1) * .06; X[O + 2] = Y[O + 2] + (X[O + 2] - Y[O + 2]) * long * full; if (X[O + 2] < -.56) X[O + 2] = -.56 + (X[O + 2] + .56) * .45; X[O + 1] = Math.max(0, X[O + 1]) * lift; X[O + 3] *= lerp(.55, 1, clamp(long * 1.1)); K[i] = X[50 + i];
  }
  /* his own way of doing it */
  const y = (i, k) => { X[i] = Y[i] + (X[i] - Y[i]) * k; }; y(0, lerp(1, G.bob, .8)); y(5, G.twist); y(8, G.twist); y(4, lerp(1, G.sway, .6)); y(7, lerp(1, G.sway, .6)); y(1, G.sway); X[0] -= (G.low || 0) + fast * .02; X[3] += G.lean * .45 * run; X[6] += G.lean * .5 * run + fast * .08; X[9] -= G.lean * .6 * run + fast * .06;
  for (const [O, g] of [[HL, 1], [HR, -1]]) { const k = lerp(1, G.arm, .55) * (1 + fast * .22); y(O, k); y(O + 1, k); y(O + 2, k); X[O] = g * Math.max(.17, g * X[O] * lerp(1, G.wide, .6)); X[O + 1] += G.hy * run * .7; if (G.floppy) { X[O + 9] = lerp(X[O + 9], g * .2, .5); X[O + 10] = lerp(X[O + 10], -.8, .5); } else if (G.blade) { X[O + 6] = lerp(X[O + 6], -g, .6 * run); X[O + 10] = lerp(X[O + 10], .4, .5 * run); X[O + 11] = lerp(X[O + 11], 1, .6 * run); } }
  if (D > .01) {                                                                       // sliding: low, chest up, hands out
    const k = D * (1 - ease(clamp((vu - 4.4) / 1.6))); X[0] = lerp(X[0], Math.min(X[0], -.17 + (X[0] - Y[0])), k); X[6] = lerp(X[6], Math.max(X[6], .5) * .85, k); X[9] = lerp(X[9], -.42, k); X[FL] += .05 * k; X[FR] -= .05 * k; X[11] *= 1 - k * .7;
    const g = o.near < 2.4 ? A.guard : A.ready; for (let i = 0; i < 12; i++) { X[HL + i] = lerp(X[HL + i], g.L[i], k * .55); X[HR + i] = lerp(X[HR + i], g.R[i], k * .55); }
  }
  spin(X, m.psi); X[8] -= m.psi * (def ? .62 : .40); X[10] *= .4; X[11] *= .5;
  for (let i = 0; i < N; i++) T[i] = lerp(T[i], X[i], mv); for (let i = 0; i < 2; i++) m.grip[i] = lerp(1, K[i], clamp(mv * 1.4));
};
/* the floor hits back in time with his feet: right hand, left foot */
P.beat = function (f, v, H, k) {
  const m = this.mem(), on = k === 'free' && m.sf > 0 && this.leg < .02 ? clamp((v - 1.7) / 1.2) : 0; m.sync = near(m.sync, on, 8, this.dt); if (m.sync < .01) return f;
  const want = this.ph + (H > 0 ? .29 : .79), e = wrap((want - this.dr) * TAU) / TAU; return lerp(f, clamp(m.sf + e * 3.2, .7, 3.2), m.sync);
};

/* ---------- breaking a man down ----------
   clip, where in it the move starts and ends, and how much of what comes next he keeps doing on the way out. All of them end with the ball in his right hand; turned over for the left */
const MOVE = {
  cross: { c: C.cross, a: .14, b: .46, e: .80, k: 1 }, btb: { c: C.dip, a: .12, b: .50, e: .80, k: 1 }, inout: { c: C.dip, a: .06, b: .46, e: .78, k: .9 }, tween: { c: C.legs, a: .26, b: .56, e: .80, k: 1, flip: 1 },
  spin: { c: C.spin, a: .04, b: .80, e: .95, k: 1, turn: 1 }, dspin: { c: C.spin, a: .04, b: .80, e: .95, k: 1, turn: 1 }, yoyo: { c: C.cross, a: .22, b: .52, e: .80, k: 1, from: .48 }, snatch: { c: C.dip, a: .10, b: .34, e: .50, k: .55 }, hesi: { c: C.drive, a: .0, b: .16, e: .62, k: 0, out: 1 }
};
/* where in a bounce the ball is when he's done, so the next one carries on from there, and which ones touch the floor on the way */
const END = { cross: .515, tween: .495, snatch: .51, yoyo: .54, btb: .61, inout: .57, wrap: .68, spin: .62, dspin: .62, step: .67, hesi: .80 }, LOW = { cross: 1, tween: 1, snatch: 1, yoyo: 1 };
const TAIL = .26, sample = (R, t, flip) => { Z.fill(0); add(Z, R.c, t / R.c.dur, 1, flip); return Z; };
/* returns true if a recording is carrying him through this one */
P.ride = function (o, st, H) {
  const R = MOVE[st.m], T = this.T, m = this.mem(), flip = (H < 0) !== !!(R && R.flip); if (m.st !== st) { m.st = st; m.f0 = m.fv; m.q = 0; } m.tail = null; const q = clamp(st.t / st.d), up = END[st.m]; if (up) { this.dr = up; if (o.holds && LOW[st.m] && m.q < .5 && q >= .5) this.hit = 1; } m.q = q; if (!R) return false; m.tail = { R, t: 0, flip, f0: m.fv, T: R.turn ? .2 : TAIL, st }; if (R.from && q < R.from || !R.k) return false;
  const u = R.from ? (q - R.from) / (1 - R.from) : q, z = sample(R, lerp(R.a, R.b, u), flip), k = R.k; spin(z, wrap(m.fv - m.f0));
  for (let i = 0; i < N; i++) if (i < 9 || i >= FL) T[i] = lerp(T[i], z[i], k); T[9] = lerp(T[9], -.30, k); T[10] = T[11] = 0; const O = H > 0 ? HL : HR; for (let i = 0; i < 12; i++) T[O + i] = lerp(T[O + i], z[O + i], .75 * k); m.grip[0] = z[50]; m.grip[1] = z[51];
  return true;
};
P.leave = function (o, st, dt) {                                                       // the end of the move runs on into his first steps
  const m = this.mem(), L = m.tail; if (!L || st.k === 'move') return; L.t += dt; if (L.t >= L.T || st.k !== 'free' || o.y > .03) { m.tail = null; return; }
  const u = L.t / L.T, k = (1 - ease(u)) * Math.max(L.R.k, L.R.out ? .9 : 0), z = sample(L.R, lerp(L.R.b, L.R.e, u), L.flip), T = this.T; spin(z, L.R.turn ? 0 : wrap(m.fv - L.f0)); for (let i = 0; i < N; i++) if (i < 9 || i >= FL) T[i] = lerp(T[i], z[i], k); m.grip[0] = lerp(m.grip[0], z[50], k); m.grip[1] = lerp(m.grip[1], z[51], k);
};
/* how far round he is, 0 to 1 */
P.around = q => { const t = C.spin.turn, e = t[t.length - 1], u = q * (t.length - 1), i = Math.min(t.length - 2, u | 0); return lerp(lerp(t[i], t[i + 1], u - i) / e, ease(q), .35); };

/* ---------- the jumper, from the waist down ----------
   Step in, sink, up, and land on both feet. k: 0 to 1 until his feet leave, 1 to 2 in the air, then the landing in seconds after 2 */
const OFF = .37, DOWN = .93;
P.spring = function (k, after, w = 1) {
  const t = k < 1 ? lerp(.02, OFF, clamp(k)) : k < 2 ? lerp(OFF, DOWN, k - 1) : DOWN + after, z = sample({ c: C.jumper }, t, 0), T = this.T, m = this.mem(); for (const i of [0, 1, 2, 4, 5, 7]) T[i] = lerp(T[i], z[i], w); T[3] = lerp(T[3], z[3], w * .6); T[6] = lerp(T[6], z[6], w * .5); T[8] = lerp(T[8], z[8], w * .6); for (let i = FL; i < N; i++) T[i] = lerp(T[i], z[i], w); m.grip[0] = z[50]; m.grip[1] = z[51];
};
/* a little life for somebody who's posing */
P.breathe = function (k = 1) { const m = this.mem(), T = this.T; Z.fill(0); add(Z, C.idle, m.idle, k, 0); addMean(Z, C.idle, -k, 0); for (let i = 0; i < 9; i++) T[i] += Z[i]; T[10] += Z[10] * .5; for (const O of [HL, HR]) for (let i = 0; i < 3; i++) T[O + i] += Z[O + i] * .6; };

/* ---------- shoes that hold the floor ----------
   While a shoe carries him it stays where it landed. e is how far that is from where the pose wants it, and it melts away once the foot lifts */
const PLANT = { free: 1, catch: 1, pass: 1, fake: 1, steal: 1, inb: 1, sad: 1, doze: 1, pow: 1, scr: 1, move: 2, shoot: 2, form: 2, cele: 1 };
P.plant = function (o, s) {
  const X = this.P, m = this.mem(), L = this.lk || (this.lk = [{ on: 0 }, { on: 0 }]), dt = this.dt, how = PLANT[o.st.k], a = this.yaw || 0, v = hyp(this.vx, this.vz), stand = how === 1 && v < .5 && m.go < .45;
  const up = !how || o.y > .03; if (this.hero || this.leg > .02 || this.size !== this.wasSize || (this.acting && this.acting.t > 0 && v < .5) || o.st.m === 'blink') { L[0].on = L[1].on = 0; m.e[0].fill(0); m.e[1].fill(0); this.wasSize = this.size; return null; }
  const f = o.f - a, c = Math.cos(f), n = Math.sin(f), keep = X.slice(FL, N);
  for (let i = 0; i < 2; i++) {
    const l = L[i], E = m.e[i], O = i ? FR : FL, x = X[O], z = X[O + 2], wx = o.x + (x * n + z * c) * s, wz = o.z + (z * n - x * c) * s, wy = f - X[O + 4]; let y = 0; if (l.on && hyp(l.x - wx, l.z - wz) > 1.2) { l.on = 0; E.fill(0); }
    m.off[i] = Math.max(0, m.off[i] - dt); const hold = !up && X[O + 1] < .075 && (stand || m.grip[i] > .5 && !m.off[i]);
    if (!hold) { l.on = 0; if (m.off[i] && !up) y = Math.min(.06, hyp(E[0], E[1]) * .25); const nh = Math.max(1, Math.ceil(dt * 118)), h = dt / nh, W = 17; for (let j = 0; j < nh; j++) for (let q = 0; q < 3; q++) { E[q + 3] = (E[q + 3] - W * W * E[q] * h) / (1 + 2 * W * h); E[q] += E[q + 3] * h; } }          // it leaves the floor as fast as it was falling behind
    else {
      if (!l.on) { l.on = 1; l.x = wx + E[0]; l.z = wz + E[1]; l.f = wy + E[2]; l.q = 1; }
      if (stand) {                                                                     // the body has gone too far past it: pick it up and step
        const far = hyp(l.x - wx, l.z - wz) / s, tw = Math.abs(wrap(l.f - wy)), other = L[1 - i]; if (l.q >= 1 && (far > .11 || tw > .5) && (other.q >= .7 || !other.on || far > .4)) { l.q = 0; l.x0 = l.x; l.z0 = l.z; l.f0 = l.f; l.h = clamp(.03 + far * .16, .03, .09); l.T = clamp(.22 - far * .12, .13, .22); }
        if (l.q < 1) { l.q = Math.min(1, l.q + dt / l.T); const u = ease(l.q); l.x = lerp(l.x0, wx, u); l.z = lerp(l.z0, wz, u); l.f = l.f0 + wrap(wy - l.f0) * u; y = Math.sin(l.q * Math.PI) * l.h; }
      } else { l.q = 1; const far = hyp(l.x - wx, l.z - wz) / s, mx = how === 2 ? .38 : .24; if (far > mx) { l.on = 0; m.off[i] = .13; } }                       // he can't reach it any more: it comes up and catches up
      const a0 = l.x - wx, a1 = l.z - wz, a2 = clamp(wrap(l.f - wy), -.7, .7); if (dt > 2e-3) { const b = y > 0 ? 0 : 1; E[3] = clamp((a0 - E[0]) / dt, -5, 5) * b; E[4] = clamp((a1 - E[1]) / dt, -5, 5) * b; E[5] = clamp((a2 - E[2]) / dt, -8, 8) * b; } E[0] = a0; E[1] = a1; E[2] = a2;
    }
    const dx = E[0] / s, dz = E[1] / s; X[O] = x + dx * n - dz * c; X[O + 2] = z + dx * c + dz * n; X[O + 1] += y; X[O + 3] += y * 3.2; X[O + 4] -= E[2];
  }
  return keep;
};
const solve0 = P.solve;
P.solve = function (o, s, ball) { this.of = o.f; const k = this.plant(o, s); solve0.call(this, o, s, ball); if (k) this.P.set(k, FL); };
})(window.BP);
