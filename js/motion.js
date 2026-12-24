/* Weight. Everything here sits on top of anim.js and style.js and makes a body feel like it has one:
   parts that arrive late and swing past, shoes that grip and skid, bumps that go through him, and more than one way to fall down. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, wrap, ease, bell, TAU } = BP.U, A = BP.POSE, hand = BP.hand, both = BP.both, P = BP.Actor.prototype, HL = 12, HR = 24, FL = 36, FR = 43, N = 50;

/* ---------- springs ----------
   Hips go first, then the back, then the head, and the hands come last and swing a little past. W: how fast each part is, D: how quickly it calms down */
const W = new Float32Array(N), D = new Float32Array(N);
const setW = (a, b, w, d) => { for (let i = a; i < b; i++) { W[i] = w; D[i] = d; } };
setW(0, 3, 2.1, .80); setW(3, 6, 1.95, .70); setW(6, 9, 1.75, .58); setW(9, 12, 1.6, .56);
for (const o of [HL, HR]) { setW(o, o + 3, 2.0, .64); setW(o + 3, o + 6, 1.7, .82); setW(o + 6, o + 9, 1.7, .72); setW(o + 9, o + 12, 1.55, .54); }
for (const o of [FL, FR]) { setW(o, o + 3, 2.15, 1); setW(o + 3, o + 4, 2, .9); setW(o + 4, o + 7, 1.7, 1); }
const EXACT = { fin: 1, shoot: 1, form: 1, jump: 1, up: 1 };                         // the ball is on its way somewhere: no wobble
P.settle = function (rate, frate, dt, k) {
  const T = this.T, X = this.P, V = this.V || (this.V = new Float32Array(N)), n = Math.max(1, Math.ceil(dt * 118)), h = dt / n, sharp = EXACT[k];
  for (let i = 0; i < N; i++) {
    const w = (i >= FL ? frate : rate) * W[i], d = sharp ? Math.max(.88, D[i]) : D[i], a = w * w * h, b = 1 / (1 + 2 * d * w * h); let x = X[i], v = V[i]; const t = T[i];
    for (let j = 0; j < n; j++) { v = (v + (t - x) * a) * b; x += v * h; }
    X[i] = x; V[i] = v;
  }
};
/* something ran into him. x, z: which way it pushed, on the court. k: 0 a brush, 1 a real bump, 2 a truck */
P.jolt = function (x, z, k = 1, hi = .5) {
  const V = this.V, f = this.of || 0; if (!V) return; const l = hyp(x, z) || 1, c = Math.cos(f), s = Math.sin(f), a = (x * s - z * c) / l, b = (x * c + z * s) / l;       // a: toward his left, b: forward
  V[0] -= 1.6 * k; V[1] += a * 1.5 * k; V[2] += b * 1.5 * k; V[3] += b * 5 * k; V[4] -= a * 5 * k; V[6] += b * lerp(4, 9, hi) * k; V[7] -= a * lerp(4, 9, hi) * k; V[8] += (Math.random() - .5) * 9 * k; V[9] -= b * 9 * k; V[11] += a * 8 * k;
  for (const [o, g] of [[HL, 1], [HR, -1]]) { V[o] += (g * 2.2 - a * 3.4) * k; V[o + 1] += 3.6 * k; V[o + 2] -= b * 3.8 * k; }
};

/* ---------- shoes that grip ----------
   Standing or turning on the spot, a foot stays where it is until the body has gone too far past it. Then he picks it up and steps */
const STAND = { free: 1, catch: 1, pass: 1, fake: 1, steal: 1, inb: 1, sad: 1, doze: 1, pow: 1, scr: 1 };
P.plant = function (o, s) {
  const X = this.P, L = this.lk || (this.lk = [{ on: 0 }, { on: 0 }]), v = hyp(this.vx, this.vz), w = 1 - clamp((v - .45) / .8);
  if (!STAND[o.st.k] || o.y > .03 || w <= 0 || this.acting && this.acting.t > 0 || this.hero || this.leg > .02 || this.size !== this.wasSize) { L[0].on = L[1].on = 0; this.wasSize = this.size; return null; }
  const c = Math.cos(o.f), n = Math.sin(o.f), keep = X.slice(FL, N), dt = this.dt;
  for (let i = 0; i < 2; i++) {
    const l = L[i], O = i ? FR : FL, x = X[O], z = X[O + 2], wx = o.x + (x * n + z * c) * s, wz = o.z + (z * n - x * c) * s, wy = o.f - X[O + 4];
    if (X[O + 1] > .055) { l.on = 0; continue; }                                      // he's picking that one up on purpose
    if (!l.on || hyp(l.x - wx, l.z - wz) > 1) { l.on = 1; l.x = wx; l.z = wz; l.f = wy; l.q = 1; continue; }
    const far = hyp(l.x - wx, l.z - wz) / s, tw = Math.abs(wrap(l.f - wy)), other = L[1 - i];
    if (l.q >= 1 && (far > .13 || tw > .5) && (other.q >= .7 || !other.on || far > .4)) { l.q = 0; l.x0 = l.x; l.z0 = l.z; l.f0 = l.f; l.h = clamp(.03 + far * .16, .03, .09); l.T = clamp(.20 - far * .12, .11, .2); }
    let y = 0; if (l.q < 1) { l.q = Math.min(1, l.q + dt / l.T); const u = ease(l.q); l.x = lerp(l.x0, wx, u); l.z = lerp(l.z0, wz, u); l.f = l.f0 + wrap(wy - l.f0) * u; y = Math.sin(l.q * Math.PI) * l.h; }
    const dx = (l.x - o.x) / s, dz = (l.z - o.z) / s; X[O] = lerp(x, dx * n - dz * c, w); X[O + 2] = lerp(z, dx * c + dz * n, w); X[O + 1] += y * w; X[O + 3] += y * 3.2 * w; X[O + 4] += wrap(o.f - l.f - X[O + 4]) * w;
  }
  return keep;
};
const solve0 = P.solve;
P.solve = function (o, s, ball) { this.of = o.f; const k = this.plant(o, s); solve0.call(this, o, s, ball); if (k) this.P.set(k, FL); };

/* ---------- stops, cuts and first steps ---------- */
P.feel = function (o, st, dt, v, lx, lz, go, run, def) {
  const T = this.T, k = st.k; if (o.y > .03 || k !== 'free' && k !== 'catch' && k !== 'pass') { this.skid = null; this.fast = 0; return; }
  const sp = v || 1, ax = this.ax, az = this.az, dec = -(ax * this.vx + az * this.vz) / sp, lat = (this.vx * az - this.vz * ax) / sp;             // slowing down, and turning
  this.fast = v > 5.1 ? .28 : Math.max(0, (this.fast || 0) - dt); if (v > 2.6) this.way = [this.vx / v, this.vz / v];
  if (!this.skid && dec > 12 && this.fast > 0 && v < 5.6 && this.way && (this.since = this.since || 0) <= 0) { this.skid = { t: 0, x: this.way[0], z: this.way[1], L: this.ph < .5 ? 1 : -1 }; this.sq = 1; this.since = .5; }
  this.since = Math.max(0, (this.since || 0) - dt);
  const S = this.skid;
  if (S) {                                                                           // he sits down into it, front foot out, and rocks back up
    S.t += dt; const out = clamp((S.t - .20) / .20), m = ease(clamp(S.t / .06)) * (1 - ease(out)); if (out >= 1 || v > 3.4 && dec < 2) this.skid = null;
    const c = Math.cos(o.f), s = Math.sin(o.f), dx = S.x * s - S.z * c, dz = S.x * c + S.z * s, L = S.L, f = L > 0 ? FL : FR, b = L > 0 ? FR : FL;
    T[0] = lerp(T[0], -.21, m); T[1] = lerp(T[1], -dx * .10, m); T[2] = lerp(T[2], -dz * .13, m); T[3] = lerp(T[3], -dz * .20, m); T[4] = lerp(T[4], dx * .22, m); T[6] = lerp(T[6], .24, m); T[7] = lerp(T[7], -dx * .10, m); T[9] = lerp(T[9], -.18, m);
    this.legTo(f, [dx * .46 + L * .12, 0, dz * .46, -.24 * Math.max(0, dz), L * .15, L * .2, 1], m); this.legTo(b, [-dx * .06 - L * .15, 0, -dz * .10, .22, -L * .2, -L * .3, 1], m);
    const arms = both(.46, .02, .34, [.5, -.9, -.3], [0, -.7, .7], [.5, .3, .8]); if (!o.holds) { this.armTo(HL, arms.L, m * .85); this.armTo(HR, arms.R, m * .85); }
    return;
  }
  /* cutting hard: the outside foot goes wide and he leans in over the inside one */
  const cut = clamp((Math.abs(lat) - 9) / 16) * clamp((v - 2) / 2.5);
  if (cut > .02) { const g = lat > 0 ? 1 : -1, O = g > 0 ? FL : FR; T[0] -= .09 * cut; T[4] += g * .16 * cut; T[7] += g * .10 * cut; T[11] -= g * .16 * cut; T[O] += g * .20 * cut; T[O + 5] += g * .3 * cut; this.cutting = cut; } else this.cutting = 0;
  /* first step: low, chest over the toes, big arms */
  const push = clamp((-dec - 9) / 14) * (1 - clamp((v - 4.5) / 2.5)); if (push > .02 && !def) { T[0] -= .07 * push; T[3] += .16 * push; T[6] += .08 * push; T[9] -= .20 * push; }
};

/* ---------- coming down ---------- */
P.landed = function (o, st) {
  const f = this.from0, big = f && f.slam && f.kind !== 'lay' && f.style !== 'stretch' && st.k === 'free' && (f.pts > 4 || f.kind === 'oop' || f.kind === 'put' || this.wk > 0 || o.show);
  this.thud = clamp((this.top || 0) * 1.4, .2, 1); if (big && !o.holds) { this.hero = { t: 0, d: .74, s: this.c.num % 2 ? 1 : -1 }; this.boom = 1; this.acting = null; }
};
const world = (o, x, y, z, s) => { const c = Math.cos(o.f), n = Math.sin(o.f); return [o.x + (x * n + z * c) * s, y, o.z + (z * n - x * c) * s]; };
P.late = function (o, st, dt, go) {
  const T = this.T, s = this.b.s * this.size;
  if (this.hero) {                                                                   // one knee, one fist on the ground, head down, then slowly up
    const h = this.hero; h.t += dt; const q = h.t / h.d, m = ease(clamp(h.t / .09)) * (1 - ease(clamp((q - .62) / .38))) * (1 - clamp((hyp(this.vx, this.vz) - 1.3) / 1.6)); if (q >= 1 || st.k !== 'free' || o.holds) this.hero = null;
    else {
      const g = h.s, up = ease(clamp((q - .34) / .22)), H = g > 0 ? HL : HR, B = g > 0 ? HR : HL; T[0] = lerp(T[0], -.50, m); T[1] = lerp(T[1], g * .04, m); T[2] = lerp(T[2], -.06, m); T[3] = lerp(T[3], .66, m); T[4] = lerp(T[4], 0, m); T[5] = lerp(T[5], -g * .25, m); T[6] = lerp(T[6], .34, m); T[8] = lerp(T[8], g * -.2, m); T[9] = lerp(T[9], lerp(.35, -.75, up), m); T[10] = lerp(T[10], 0, m);
      this.legTo(g > 0 ? FR : FL, [-g * .26, 0, .30, 0, -g * .3, -g * .5, 1], m); this.legTo(g > 0 ? FL : FR, [g * .20, .03, -.40, 1.15, g * .15, g * .5, 1], m); this.armTo(B, hand(-g * .66, .22, -.34, [-g * .4, -.6, -.7], [0, -1, .1], [-g, .3, -.6]), m);
      const w = world(o, g * .20, .10, .46, s); if (g > 0) { this.wantL = m; this.gL = w; } else { this.wantR = m; this.gR = w; } this.armTo(H, hand(g * .15, -.5, .4, [g, .1, -.4], [0, -1, 0], [0, -.9, .4]), m);
    }
  }
  const d = this.dap; if (d && !o.holds && (st.k === 'free' || st.k === 'cele')) {      // slapping hands on the way by
    const m = clamp(d.k), O = d.side > 0 ? HL : HR; this.armTo(O, hand(d.side * .16, .40, .42, [d.side, -.7, 0], [0, 0, 1], [0, 1, .1]), m); if (m > .15) { if (d.side > 0) { this.wantL = m; this.gL = d.at; } else { this.wantR = m; this.gR = d.at; } } T[8] += d.side * -.22 * m; T[6] -= .06 * m; T[9] -= .10 * m; if (d.eye) o.look = d.eye;
  }
};

/* ---------- going down ----------
   Seconds, then the pose. T: hips up, side, forward, pitch roll yaw, back x3, head x3. L and R: feet. The hands are pinned to the floor where it says so */
const h2 = (x, y, z, e, p, f) => both(x, y, z, e, p, f), OUT = h2(.56, .16, .10, [.3, -1, -.3], [0, 0, 1], [.8, .6, .1]), FLY = h2(.46, .50, .30, [.6, -.7, 0], [0, 0, 1], [.3, 1, .1]), BACK = h2(.34, -.46, -.30, [.4, 0, -1], [0, -1, 0], [.5, -.4, -.8]), FRONT = h2(.22, -.22, .52, [.8, -.2, -.3], [0, -1, .1], [0, -.1, 1]), HEAD = h2(.13, .40, .04, [1, .1, .3], [-1, -.2, 0], [-.4, .7, -.3]), UPK = h2(.17, -.46, .34, [.8, 0, -.4], [0, -1, 0], [-.1, -.6, .8]), LOOSE = h2(.27, -.36, .18, [.4, -.1, -.9], [-1, 0, .1], [0, -1, .3]);
const TUM = {
  /* feet go out from under him and he sits down hard */
  butt: { T: [[.13, [-.16, 0, .02, -.42, 0, 0, .30, 0, 0, .25, 0, 0]], [.33, [-.86, 0, -.18, -.58, .06, 0, .42, 0, 0, .30, 0, 0]], [.45, [-.80, 0, -.22, -.86, .08, 0, .30, 0, 0, .10, 0, 0]], [.62, [-.86, 0, -.22, -.66, .05, 0, .40, 0, 0, .34, 0, 0]], [.92, [-.85, .02, -.18, -.44, .06, .1, .40, .05, .1, -.05, .3, 0]], [1.14, [-.66, .04, -.02, .30, .10, .1, .42, 0, 0, -.25, 0, 0]], [1.34, [-.34, .01, 0, .62, .04, 0, .34, 0, 0, -.45, 0, 0]], [1.55, [-.07, 0, 0, .18, 0, 0, .14, 0, 0, -.16, 0, 0]]],
    L: [[.13, [.17, .16, .30, -.35, .1, .2, 1]], [.33, [.20, .20, .56, -.6, .2, .2, 1]], [.45, [.21, .44, .50, -.7, .2, .3, 1]], [.62, [.21, .04, .58, -.3, .2, .3, 1]], [.92, [.21, 0, .34, 0, .2, .4, 1]], [1.14, [.20, 0, .20, 0, .2, .4, 1]], [1.55, [.18, 0, .08, 0, .2, .3, 1]]],
    R: [[.13, [-.15, .34, .44, -.5, -.1, -.2, 1]], [.33, [-.18, .32, .66, -.8, -.2, -.2, 1]], [.45, [-.19, .60, .54, -.9, -.2, -.3, 1]], [.62, [-.19, .06, .66, -.4, -.2, -.3, 1]], [.92, [-.20, 0, .42, 0, -.2, -.4, 1]], [1.14, [-.20, .02, -.16, .9, -.2, -.3, 1]], [1.55, [-.17, 0, -.05, 0, -.2, -.3, 1]]],
    H: [[0, FLY], [.30, BACK], [.95, BACK], [1.16, UPK], [1.55, LOOSE]], pin: [.27, .95, .30, -.46] },
  /* laid out flat, heels over his head */
  flat: { T: [[.12, [.02, 0, -.10, -.80, 0, 0, .10, 0, 0, .40, 0, 0]], [.34, [-.78, 0, -.34, -1.42, 0, 0, .28, 0, 0, .50, 0, 0]], [.48, [-.68, 0, -.40, -1.72, 0, 0, .30, 0, 0, .55, 0, 0]], [.70, [-.85, 0, -.36, -1.50, 0, 0, .04, 0, 0, .10, 0, 0]], [.94, [-.85, 0, -.36, -1.46, 0, 0, .06, 0, 0, .15, .4, 0]], [1.16, [-.84, 0, -.24, -.50, 0, .1, .56, 0, 0, -.05, 0, 0]], [1.36, [-.44, 0, -.04, .56, .05, 0, .42, 0, 0, -.45, 0, 0]], [1.55, [-.08, 0, 0, .20, 0, 0, .14, 0, 0, -.18, 0, 0]]],
    L: [[.12, [.15, .40, .36, -.5, .1, .2, 1]], [.34, [.17, .82, .20, -1.2, .1, .3, 1]], [.48, [.18, 1.02, -.06, -1.7, .1, .3, 1]], [.70, [.22, .05, .48, -1.1, .3, .3, 1]], [.94, [.22, .03, .46, -.9, .3, .4, 1]], [1.16, [.20, 0, .26, 0, .2, .4, 1]], [1.55, [.18, 0, .07, 0, .2, .3, 1]]],
    R: [[.12, [-.15, .56, .42, -.6, -.1, -.2, 1]], [.34, [-.17, .96, .10, -1.4, -.1, -.3, 1]], [.48, [-.18, 1.10, -.16, -1.9, -.1, -.3, 1]], [.70, [-.22, .10, .40, -.9, -.3, -.3, 1]], [.94, [-.24, 0, .24, 0, -.2, -.5, 1]], [1.16, [-.20, 0, .34, 0, -.2, -.4, 1]], [1.36, [-.20, .02, -.10, .7, -.2, -.3, 1]], [1.55, [-.17, 0, -.05, 0, -.2, -.3, 1]]],
    H: [[0, FLY], [.32, h2(.66, .20, -.02, [.2, -.4, -1], [0, 0, 1], [1, .3, 0])], [.72, h2(.60, .02, -.02, [.2, -.2, -1], [0, 0, 1], [1, 0, 0])], [.96, HEAD], [1.16, BACK], [1.36, UPK], [1.55, LOOSE]] },
  /* pushed from behind: hands and knees */
  face: { T: [[.12, [-.08, 0, .14, .62, 0, 0, .06, 0, 0, -.45, 0, 0]], [.32, [-.58, 0, .16, 1.22, 0, 0, -.04, 0, 0, -.75, 0, 0]], [.45, [-.68, 0, .12, 1.44, 0, 0, -.12, 0, 0, -.55, 0, 0]], [.68, [-.60, 0, .06, 1.22, 0, 0, .06, 0, 0, -.10, 0, 0]], [.96, [-.58, 0, .02, 1.10, 0, 0, .10, 0, 0, .30, .3, 0]], [1.20, [-.44, 0, 0, .84, .05, 0, .26, 0, 0, -.45, 0, 0]], [1.55, [-.08, 0, 0, .20, 0, 0, .14, 0, 0, -.18, 0, 0]]],
    L: [[.12, [.13, 0, .06, .6, .1, .1, 1]], [.32, [.17, .06, -.52, 1.3, .1, .1, 1]], [.68, [.18, .05, -.54, 1.35, .1, .1, 1]], [.96, [.19, .03, -.30, 1.0, .1, .2, 1]], [1.20, [.20, 0, .16, 0, .1, .3, 1]], [1.55, [.18, 0, .08, 0, .2, .3, 1]]],
    R: [[.12, [-.12, .20, -.44, 1.1, -.1, -.1, 1]], [.32, [-.17, .14, -.60, 1.4, -.1, -.1, 1]], [.68, [-.18, .05, -.56, 1.35, -.1, -.1, 1]], [1.20, [-.20, .03, -.34, .95, -.1, -.2, 1]], [1.55, [-.17, 0, -.05, 0, -.2, -.3, 1]]],
    H: [[0, h2(.26, .30, .46, [.7, -.6, -.2], [0, -.5, .9], [0, .8, .6])], [.28, FRONT], [1.0, FRONT], [1.22, UPK], [1.55, LOOSE]], pin: [.24, 1.02, .27, .70] },
  /* his feet go two different ways */
  split: { T: [[.14, [-.24, 0, 0, .10, .10, .2, .22, -.1, 0, -.3, 0, 0]], [.40, [-.80, 0, .02, .14, 0, .1, .16, 0, 0, -.35, 0, 0]], [.52, [-.86, 0, .02, .34, 0, .1, .30, 0, 0, .20, 0, 0]], [.90, [-.85, 0, .02, .22, 0, .1, .24, 0, 0, .10, 0, .15]], [1.14, [-.62, 0, .02, .74, 0, 0, .34, 0, 0, -.1, 0, 0]], [1.36, [-.32, 0, 0, .56, 0, 0, .30, 0, 0, -.4, 0, 0]], [1.55, [-.07, 0, 0, .18, 0, 0, .14, 0, 0, -.16, 0, 0]]],
    L: [[.14, [.24, .02, .36, -.1, .1, .2, 1]], [.40, [.17, .02, .80, -.5, 0, .2, 1]], [.90, [.17, .02, .82, -.55, 0, .2, 1]], [1.14, [.20, 0, .30, 0, .1, .4, 1]], [1.55, [.18, 0, .08, 0, .2, .3, 1]]],
    R: [[.14, [-.22, .02, -.34, .5, -.3, -.4, 1]], [.40, [-.20, .05, -.80, 1.3, -.4, -.3, 1]], [.90, [-.20, .05, -.82, 1.3, -.4, -.3, 1]], [1.14, [-.20, .04, -.34, .9, -.2, -.3, 1]], [1.55, [-.17, 0, -.05, 0, -.2, -.3, 1]]],
    H: [[0, FLY], [.36, OUT], [.56, h2(.30, -.40, .36, [.6, 0, -.8], [0, -1, 0], [.2, -.2, 1])], [.74, HEAD], [1.0, HEAD], [1.18, UPK], [1.55, LOOSE]] },
  /* turned all the way round looking for the ball, tangled up, down on one knee */
  spun: { yaw: 1, T: [[.16, [-.16, 0, 0, .10, .16, .3, .16, .1, .4, -.2, .6, 0]], [.34, [-.34, .04, 0, .22, -.14, .2, .24, -.1, .3, -.2, .6, 0]], [.50, [-.56, .03, .02, .56, .10, 0, .34, .1, .2, -.1, .3, 0]], [.90, [-.54, .03, .02, .48, .08, 0, .30, .1, .1, .10, .5, 0]], [1.20, [-.40, .01, 0, .56, 0, 0, .30, 0, 0, -.4, 0, 0]], [1.55, [-.07, 0, 0, .18, 0, 0, .14, 0, 0, -.16, 0, 0]]],
    L: [[.16, [-.10, .06, .22, .1, .3, .2, 1]], [.34, [.24, .02, .10, 0, .2, .3, 1]], [.50, [.22, 0, .32, 0, .2, .4, 1]], [1.20, [.20, 0, .20, 0, .2, .4, 1]], [1.55, [.18, 0, .08, 0, .2, .3, 1]]],
    R: [[.16, [-.16, 0, -.06, .1, -.2, -.3, 1]], [.34, [.08, .08, -.24, .6, -.3, -.2, 1]], [.50, [-.18, .04, -.36, 1.1, -.2, -.3, 1]], [1.20, [-.19, .03, -.26, .8, -.2, -.3, 1]], [1.55, [-.17, 0, -.05, 0, -.2, -.3, 1]]],
    H: [[0, OUT], [.34, FLY], [.52, { L: hand(.18, -.38, .34, [.8, 0, -.5], [0, -1, 0], [-.1, -.5, .9]), R: FRONT.R }], [.95, { L: hand(.18, -.38, .34, [.8, 0, -.5], [0, -1, 0], [-.1, -.5, .9]), R: FRONT.R }], [1.2, UPK], [1.55, LOOSE]], pinR: [.42, .95, -.26, .48] }
};
const flatH = {}; for (const k in TUM) { const H = TUM[k].H; TUM[k].HL = H.map(([t, a]) => [t, a.L]); TUM[k].HR = H.map(([t, a]) => [t, a.R]); }
/* which way he goes depends on what hit him, and which way he was facing */
P.pickFall = function (o, st) {
  const a = st.a ?? o.f, r = Math.random(), back = Math.abs(wrap(a - o.f)) < 1.75, how = st.how; let k;
  if (how === 'ankle') k = r < .30 ? 'split' : r < .62 ? 'spun' : r < .86 ? 'butt' : 'face'; else if (how === 'tree') k = 'tree'; else if (how === 'hard') k = back ? r < .75 ? 'flat' : 'butt' : r < .6 ? 'face' : 'flat'; else if (how === 'drop') k = r < .5 ? 'split' : 'butt'; else k = back ? r < .3 ? 'flat' : 'butt' : 'face';
  if (k === 'tree') return { k, back, y: back ? wrap(o.f - a) : wrap(o.f - a - Math.PI) }; const fwd = k === 'face', turn = how === 'ankle' ? 0 : fwd ? wrap(o.f - a - Math.PI) : wrap(o.f - a); return { k, y: turn, s: r * 97 % 1 < .5 ? -1 : 1 };
};
P.tumble = function (o, st) {
  const T = this.T, u = st.t / (st.d || 1.55) * 1.55, s = this.b.s * this.size; if (this.tm !== st) { this.tm = st; this.tk = this.pickFall(o, st); this.acting = this.hero = this.skid = null; this.K1 = Float32Array.from(this.P); } const F = this.tk, up = ease(clamp((u - 1.0) / .5));
  if (F.k === 'tree') {                                                               // stiff as a board
    const d = F.back ? -1 : 1, q = clamp(u / .56), a = 1.50 * q ** 2.3 - (u > .56 ? .12 * Math.exp(-(u - .56) * 9) * Math.abs(Math.sin((u - .56) * 16)) : 0), H = .93; if (u < 1.0) {
      T[0] = H * (Math.cos(a) - 1) + .07 * Math.sin(a); T[1] = 0; T[2] = d * H * Math.sin(a) * .55; T[3] = d * a; T[4] = T[5] = T[7] = T[8] = 0; T[6] = 0; T[9] = d < 0 ? .10 : -.25; T[10] = T[11] = 0; this.arms(h2(.225, -.48, .0, [.5, 0, -1], [-1, 0, 0], [0, -1, 0])); const zf = -d * Math.sin(a) * .42, y = .05 * Math.sin(a); this.legs([.09, y, zf, d * a * .92, .05, .05, 1], [-.09, y, zf, d * a * .92, -.05, -.05, 1]); this.yaw = F.y * ease(clamp(u / .2)); if (u < .10) for (let i = 0; i < 12; i++) T[i] = lerp(this.K1[i], T[i], u / .1); return;
    }
    F.k = F.back ? 'flat' : 'face';
  }
  const K = TUM[F.k], C = BP.curve, get = (k, n, at) => { const v = C(k, u, n, this.K1, at); for (let i = 0; i < n; i++) T[at + i] = v[i]; };
  get(K.T, 12, 0); get(K.L, 7, FL); get(K.R, 7, FR); get(K.HL, 12, HL); get(K.HR, 12, HR); const wave = clamp(1 - u / .4); T[HL + 1] += Math.sin(u * 30) * .14 * wave; T[HR + 1] -= Math.sin(u * 30) * .14 * wave;
  this.yaw = K.yaw ? F.s * (u < .5 ? 2.5 * ease(clamp(u / .46)) : lerp(2.5, TAU, ease(clamp((u - .9) / .5)))) : F.y * ease(clamp(u / .22)) * (1 - up);
  const p = K.pin, pr = K.pinR, c = this.yaw, g = { x: o.x, z: o.z, f: o.f - c }; if (p && u > p[0] && u < p[1]) { const m = clamp((u - p[0]) / .06) * clamp((p[1] - u) / .1); this.wantL = this.wantR = m; this.gL = world(g, p[2], .07, p[3], s); this.gR = world(g, -p[2], .07, p[3], s); } if (pr && u > pr[0] && u < pr[1]) { this.wantR = clamp((u - pr[0]) / .06) * clamp((pr[1] - u) / .1); this.gR = world(g, pr[2], .07, pr[3], s); }
};
/* still on his feet, barely */
P.stagger = function (o, st) {
  const T = this.T, t = st.t, q = t / st.d; if (this.tm !== st) { this.tm = st; this.sv = st.daze ? 'daze' : hyp(o.vx, o.vz) > 1.5 && Math.cos(Math.atan2(o.vz, o.vx) - o.f) > .3 ? 'trip' : Math.random() < .62 ? 'mill' : 'cross'; this.sg = Math.random() < .5 ? 1 : -1; this.acting = this.hero = this.skid = null; }
  const g = this.sg, m = 1 - ease(clamp((q - .66) / .34)), k = this.sv, a = t * 15, z = Math.sin(a), y = Math.cos(a), step = (O, sd, p, bz) => { const u = Math.sin(a * .8 + p); this.legTo(O, [sd * (.24 + .05 * Math.abs(z)), Math.max(0, Math.cos(a * .8 + p)) * .13, bz + u * .24, u * .3, sd * .2, sd * .3, 1], .95); };
  if (k === 'mill') {                                                                // arms going like a windmill, heels backing up
    T[0] = lerp(-.05, -.15, m); T[2] = .10 * m; T[3] = (-.34 + .10 * z) * m; T[4] = g * .16 * y * m; T[6] = .10 + .20 * z * m; T[7] = -g * .20 * y * m; T[8] = .25 * z * m; T[9] = lerp(-.1, .30, m); for (const [O, s, p] of [[HL, 1, 0], [HR, -1, Math.PI]]) this.armTo(O, hand(s * .46, .12 + Math.sin(a + p) * .46, .04 + Math.cos(a + p) * .40, [s * .4, -.6, -.6], [0, 0, 1], [s * .4, Math.cos(a + p), -Math.sin(a + p)]), m); step(FL, 1, 0, -.12); step(FR, -1, Math.PI, -.12);
  } else if (k === 'trip') {                                                         // falling forward and catching himself with one hand
    const d = bell(clamp(q / .8)); T[0] = -.10 - .30 * d; T[2] = .05 * d; T[3] = .30 + .66 * d; T[6] = .22 * d; T[9] = -.3 - .4 * d; T[4] = g * .10 * d; const H = g > 0 ? HL : HR, B = g > 0 ? HR : HL; this.armTo(B, hand(-g * .60, .26, -.20, [-g * .3, -.6, -.7], [0, -1, .1], [-g, .3, -.5]), d); if (d > .55) { const w = world(o, g * .22, .07, .62, this.b.s * this.size), e = clamp((d - .55) / .2); if (g > 0) { this.wantL = e; this.gL = w; } else { this.wantR = e; this.gR = w; } } this.armTo(H, hand(g * .2, -.30, .50, [g, 0, -.3], [0, -1, 0], [0, -.4, 1]), d); step(FL, 1, 0, .02); step(FR, -1, Math.PI, -.10);
  } else if (k === 'cross') {                                                        // legs tangled, going sideways
    const d = Math.sin(clamp(q) * Math.PI * 2); T[0] = -.16 * m; T[1] = g * .10 * d; T[4] = g * .34 * d * m; T[7] = -g * .44 * d * m; T[8] = g * .4 * d; T[3] = .14; T[6] = .12; T[11] = g * .25 * d; this.arms(OUT); T[HL + 1] += .34 * d * g; T[HR + 1] -= .34 * d * g; const w = clamp(q * 2.4), F1 = g > 0 ? FR : FL, F2 = g > 0 ? FL : FR; this.legTo(F1, [lerp(-g * .2, g * .26, bell(w * .7)), .10 * bell(w), .16, 0, 0, 0, 1], m); this.legTo(F2, [g * .10, 0, -.10, .1, 0, g * .2, 1], m);
  } else {                                                                           // seeing stars
    const hit = Math.exp(-t * 7), r = t * 6.5; T[0] = -.10 + .02 * Math.sin(r * 2); T[1] = Math.cos(r) * .06 * m; T[3] = -.30 * hit + .06 * Math.sin(r) * m; T[4] = Math.cos(r) * .13 * m; T[6] = -.34 * hit + .05; T[7] = -Math.cos(r + .5) * .18 * m; T[9] = -.9 * hit + .22 * Math.sin(r) * m; T[10] = Math.cos(r) * .3 * m; T[11] = Math.cos(r + .7) * .34 * m; const w = ease(clamp((t - .12) / .16)) * m; this.arms(OUT); this.armTo(HR, hand(-.06, .33, .13, [-.8, -.9, 0], [.3, 0, -1], [.3, .9, 0]), w); this.armTo(HL, hand(.44, -.10 + .1 * Math.sin(r), .18, [.6, -.8, -.4], [0, -.6, .7], [.8, .2, .4]), w); step(FL, 1, 0, -.02); step(FR, -1, Math.PI, -.06);
  }
};

/* ---------- playing with it ----------
   Standing there with nobody on him, a ball handler works it side to side, low, in front */
const drib0 = P.dribble, SHOW = { yo: 1, tight: 1, slow: .8, pound: .8, point: .9 };
P.dribble = function (o, st, dt, v, H, bx, run) {
  const s = drib0.call(this, o, st, dt, v, H, bx, run), T = this.T; if (!s || !s.r) { this.xs = undefined; return s; }
  const on = this.own && o.live && SHOW[this.g.h] && st.k === 'free' && v < .5 && this.leg < .02 && (this.still || 0) > .75 && !(this.post > .05); if (!on && this.xs === undefined) return s;
  if (this.xs === undefined) { this.xs = s.r[0]; this.sd = bx; this.pd = this.dr; } const d = this.dr; if (d < this.pd) this.sd = -this.sd; this.pd = d;
  if (!on) { this.xs += (s.r[0] - this.xs) * (1 - Math.exp(-dt * 16)); if (Math.abs(this.xs - s.r[0]) < .03) { this.xs = undefined; return s; } s.r[0] = s.hr[0] = this.xs; return s; }
  const a = this.sd, k = clamp(d / .78), x = a * .34 * (1 - 2 * k), O = k < .46 ? a > 0 ? HL : HR : a > 0 ? HR : HL, lo = .80; this.xs = x; const y = s.r[1] > .14 ? .125 + (s.r[1] - .125) * lo : s.r[1], g = -Math.cos(k * Math.PI) * a;
  T[0] -= .07; T[3] += .07; T[6] += .06; T[1] += g * -.035; T[4] += g * .05; T[7] += g * .10; T[8] += g * .16; T[9] -= .06; this.arms(both(.30, -.34, .34, [.8, -.1, -.6], [0, -1, .1], [-.1, -.2, 1])); T[FL] += .05; T[FR] -= .05; T[FL + 2] += .05; T[FR + 2] -= .05;
  s.r = [x, y, .40]; s.hr = [O === HL ? Math.max(.16, x) : Math.min(-.16, x), Math.max(y + .135, .70), .38]; s.O = O; return s;
};

/* ---------- a few more things to do with a good moment ---------- */
Object.assign(BP.CELES, {
  hold(T, t) { this.armTo(HR, hand(-.11, .72, .24, [-.6, -.7, .2], [0, -.75, .6], [0, -.8, .7]), 1); this.armTo(HL, A.rest.L, .6); T[6] = -.06; T[9] = -.24; T[10] = 0; },                         // leaves his hand up there until it drops
  chest(T, t) { const z = Math.abs(Math.sin(t * 9)); this.arms(both(lerp(.10, .30, z), .02, lerp(.17, .30, z), [.8, -.5, -.2], [-.3, 0, -1], [-.8, .3, 0])); T[6] = -.20; T[9] = -.26; T[0] = -.03; },
  finger(T, t) { const z = Math.sin(t * 3.5) * .3; this.arms(A.rest); this.armTo(HR, hand(-.24 + z * .2, .22, .52, [-.7, -.9, 0], [.2, -.8, .2], [z, .1, 1]), 1); T[8] = -z * .6; T[10] = z * .8; T[9] = -.08; T[6] = -.05; },
  ice2(T, t) { const z = Math.sin(t * 16) * .02; this.arms(both(.18 + z, -.04, .10, [.9, -.5, 0], [-.6, 0, -.8], [-1, .1, 0])); T[0] = -.05; T[7] = z * 3; T[9] = .12; T[6] = .08; },
  stepov(T, t) { const q = bell(clamp(t / .7)); this.arms(A.rest); T[9] = .5; T[10] = .5; T[8] = .2; this.legTo(FR, [-.16, .46 * q, .10 + .34 * ease(clamp(t / .7)), .2, 0, -.2, 1], 1); T[6] = .10; }
});
})(window.BP);
