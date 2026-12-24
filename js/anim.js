/* Brings a player to life: legs that plant, arms that reach for the ball, dribbles, jumpers, dunks, falls.
   Poses are written as places for hands and feet; the elbows and knees work themselves out. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, wrap, ease, span, bell, TAU } = BP.U, K = BP.K;
/* ---------- rotations: columns are where X (left), Y (up) and Z (forward) point ---------- */
const mul = (a, b) => { const o = new Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; };
const rx = t => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, s, 0, -s, c]; }, ry = t => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, -s, 0, 1, 0, s, 0, c]; }, rz = t => { const c = Math.cos(t), s = Math.sin(t); return [c, s, 0, -s, c, 0, 0, 0, 1]; };
const face = f => { const c = Math.cos(f), s = Math.sin(f); return [s, 0, -c, 0, 1, 0, c, 0, s]; };
const ap = (m, x, y, z) => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/* ---------- a pose is 50 numbers ---------- */
/* hips: y hx hz | pitch roll yaw | back: pitch roll yaw | head: pitch yaw roll | hand: place, elbow, palm, fingers | foot: place, pitch, turn, knee */
const N = 50, HL = 12, HR = 24, FL = 36, FR = 43;
const hand = (x, y, z, e, p, f) => [x, y, z, ...e, ...p, ...f], both = (x, y, z, e, p, f) => ({ L: hand(x, y, z, e, p, f), R: hand(-x, y, z, [-e[0], e[1], e[2]], [-p[0], p[1], p[2]], [-f[0], f[1], f[2]]) });
const A = {
  rest: both(.245, -.44, .06, [.3, 0, -1], [-1, 0, .1], [0, -1, .12]),
  ready: both(.25, -.27, .26, [.5, -.4, -.8], [-.6, -.3, .4], [-.1, -.1, 1]),
  guard: both(.56, -.10, .30, [.3, -1, -.3], [0, .1, 1], [.55, .75, .2]),
  wide: both(.68, .02, .12, [.2, -1, -.4], [0, 0, 1], [.9, .4, .1]),
  up: both(.17, .62, .12, [1, -.1, .2], [0, 0, 1], [0, 1, .1]),
  cross: { L: hand(-.13, .0, .185, [1, -.25, .25], [-.2, -.1, -1], [-1, .2, -.1]), R: hand(.13, -.065, .215, [-1, -.25, .25], [.2, -.1, -1], [1, .3, -.1]) },
  flex: both(.36, .22, .10, [1, -.25, 0], [-.9, 0, -.3], [-.3, 1, 0]),
  hips: both(.205, -.30, .03, [1, 0, -.5], [-1, 0, 0], [-.2, -.6, -.8]),
  head: both(.12, .42, .0, [1, .2, .2], [-1, -.2, 0], [-.4, .7, -.4]),
  knees: both(.17, -.52, .30, [.8, .1, -.3], [0, -1, 0], [-.2, -.7, .6])
};
const BASE = new Float32Array(N); { const set = (o, a) => a.forEach((v, i) => BASE[o + i] = v); set(HL, A.rest.L); set(HR, A.rest.R); set(FL, [.12, 0, .01, 0, .14, .12, 1]); set(FR, [-.12, 0, .01, 0, -.14, -.12, 1]); }

class Actor {
  constructor(char, body) {
    this.c = char; this.b = body; this.P = Float32Array.from(BASE); this.T = new Float32Array(N); this.bones = new Float32Array(216); this.ph = Math.random(); this.dr = Math.random(); this.t = Math.random() * 9; this.ball = [0, 1, 0]; this.vx = this.vz = this.ax = this.az = 0; this.sw = [0, 0]; this.size = 1; this.wL = this.wR = 0; this.tL = [0, 0, 0]; this.tR = [0, 0, 0]; this.feet = [[0, 0, 0], [0, 0, 0]]; this.long = 1; this.leg = 0; this.hop = 0;
  }
  arms(p) { const T = this.T; for (let i = 0; i < 12; i++) { T[HL + i] = p.L[i]; T[HR + i] = p.R[i]; } }
  armTo(o, p, k) { const T = this.T; for (let i = 0; i < 12; i++) T[o + i] = lerp(T[o + i], p[i], k); }
  legs(l, r) { const T = this.T; for (let i = 0; i < 7; i++) { T[FL + i] = l[i]; T[FR + i] = r[i]; } }
  legTo(o, p, k) { const T = this.T; for (let i = 0; i < 7; i++) T[o + i] = lerp(T[o + i], p[i], k); }

  /* st: what the body is doing. o: {x, z, y, f, vx, vz, st, holds, hand, def, look:[x,y,z], rim:[x,y,z], tight, ...} */
  update(o, dt) {
    const T = this.T, s = this.b.s * this.size, st = o.st, k = st.k; T.set(BASE); this.t += dt; let rate = 15, frate = 34; this.wantL = 0; this.wantR = 0;
    /* smooth speed and lean */
    const kv = Math.min(1, dt * 14); const pvx = this.vx, pvz = this.vz; this.vx += (o.vx - this.vx) * kv; this.vz += (o.vz - this.vz) * kv; const ka = Math.min(1, dt * 7); this.ax += (((this.vx - pvx) / (dt || 1)) - this.ax) * ka; this.az += (((this.vz - pvz) / (dt || 1)) - this.az) * ka;
    const cf = Math.cos(o.f), sf = Math.sin(o.f), v = hyp(this.vx, this.vz), lz = this.vx * cf + this.vz * sf, lx = this.vx * sf - this.vz * cf, az = clamp((this.ax * cf + this.az * sf) / 30, -1, 1), ax = clamp((this.ax * sf - this.az * cf) / 30, -1, 1);
    const def = o.def && !o.holds, run = clamp((v - 1.6) / 4.6), go = clamp(v / 1.1);
    /* ---- standing ---- */
    const br = Math.sin(this.t * 1.9); let low = o.live ? (def ? .15 : o.holds ? .075 : .045) : .012, w = def ? .30 : o.holds ? .2 : o.live ? .17 : .115; if (o.holds && o.tight) { low += .05; w += .05; }
    if (def) this.arms(o.near < 2.4 ? A.guard : A.ready); else if (o.live) this.arms(A.ready); if (o.live && !def && !o.holds) { this.armTo(HL, A.rest.L, .35); this.armTo(HR, A.rest.R, .35); }
    T[0] = -low + br * .003; T[3] = def ? .30 : o.live ? .16 : .02; T[6] = (def ? .24 : o.live ? .2 : .03) + br * .008; T[9] = def ? -.36 : o.live ? -.2 : 0; T[2] = -low * .35;
    this.legs([w, 0, def ? .05 : .03, 0, .22, .3, 1], [-w, 0, def ? -.03 : -.04, 0, -.22, -.3, 1]);
    /* ---- moving: feet stay put while they carry weight ---- */
    const lg = this.leg ? 1 + this.leg * 1.05 : 1, stride = lerp(1.15, 3.35, clamp(v / 8)) * (.9 + .1 * s) * lg, duty = lerp(.62, .34, run); this.ph = (this.ph + v * dt / stride) % 1;
    if (go > .02) {
      const dx = lx / (v || 1), dz = lz / (v || 1), side = Math.abs(dx), Am = stride * duty * .5 / s, lift = lerp(.07, .30, run) * (1 - .55 * side) * lg, W = lerp(w, .085, run * (1 - side * .7));
      for (const [i, O, sg] of [[0, FL, 1], [1, FR, -1]]) {
        const u = (this.ph + i * .5) % 1; let a, y, pit;
        if (u < duty) { const q = u / duty; a = lerp(1, -1, q); y = 0; pit = q > .62 ? (q - .62) / .38 * lerp(.35, .75, run) : q < .15 ? -.22 * (1 - q / .15) * (dz > 0 ? 1 : 0) : 0; if (pit > 0) y = pit * .055; }
        else { const q = (u - duty) / (1 - duty); a = lerp(-1, 1, ease(q)); y = lift * Math.sin(Math.PI * q ** .85) + (1 - q) * .04; pit = lerp(lerp(.5, 1.05, run), -.28, clamp(q * 1.25)); }
        const kk = Am * (1 - side * .25), F = [sg * W + dx * kk * a, y, dz * kk * a + .02 - run * .04, pit * (dz > -.3 ? 1 : .3), sg * .1, sg * .12 + dx * .3, 1]; this.legTo(O, F, go);
      }
      const c = Math.cos(this.ph * TAU), b2 = Math.cos(this.ph * TAU * 2); T[0] = lerp(T[0], -lerp(.03, .085, run) - low * .4 + b2 * lerp(.012, .034, run), go); T[5] += c * .16 * go * dz; T[8] -= c * .26 * go * dz; T[4] += Math.sin(this.ph * TAU) * .045 * go; T[3] = lerp(T[3], lerp(.09, .20, run) * dz + (def ? .16 : 0), go * .8); T[6] = lerp(T[6], lerp(.08, .16, run) + (def ? .1 : 0), go * .7); T[9] = lerp(T[9], -.18, go); T[7] += -dx * .08 * run;
      if (!def || run > .5) { const q = c * dz, m = go * (def ? (run - .5) * 2 : lerp(.55, 1, run)), J = (g, sg) => hand(sg * lerp(.25, .20, run), lerp(-.38, -.15, run) + g * .11 * run, .06 + g * lerp(.14, .30, run), [sg * .35, -.25, -1], [-sg, 0, .15], [0, lerp(-1, .28, run), 1]); this.armTo(HL, J(-q, 1), m); this.armTo(HR, J(q, -1), m); }
    }
    T[3] += clamp(az, -.6, .8) * .22; T[4] += ax * -.13; T[7] += ax * -.10;                // lean into it
    /* ---- the ball in his hands ---- */
    const H = o.hand || 1, bx = -H; let ball = null;                                     // hand 1 = right = -x
    if (o.holds && (k === 'free' || k === 'catch' || k === 'pow' || k === 'move')) ball = this.dribble(o, st, dt, v, H, bx, run);
    switch (k) {
      case 'move': rate = 26; this.moveBody(o, st, H); break;
      case 'shoot': rate = 26; frate = 26; ball = this.shot(o, st); break;
      case 'fake': { rate = 24; const q = bell(st.t / st.d); this.arms(both(.1, lerp(-.2, .34, q), .26, [.8, -.6, 0], [-.8, .1, .2], [-.1, .8, .5])); T[0] = -.13 + q * .1; ball = this.mid([0, lerp(-.18, .38, q), .3]); break; }
      case 'fin': rate = 30; frate = 24; ball = this.finish(o, st); break;
      case 'jump': { rate = 22; const r = o.vy > 0 ? 1 : clamp(1 - (o.vy + 1) / -6); this.arms(A.up); if (st.swoop) { T[3] = .5; this.armTo(HL, A.wide.L, .8); } else this.armTo(HL, hand(.3, .34, .16, [1, -.4, 0], [0, 0, 1], [.3, .9, .2]), o.reb ? 0 : .7); T[0] = 0; T[3] = .02; T[6] = -.06; T[9] = -.4; const h = Math.min(1, o.y * 2.2); this.legTo(FL, [.12, .10, -.16, .7, .1, .1, 1], h); this.legTo(FR, [-.11, .04, .02, .85, -.1, -.1, 1], h); if (o.y < .03 && st.t < .1) T[0] = -.2; if (o.holds) ball = this.mid([0, .62, .14]); break; }
      case 'up': {                                                                       // calling for a lob, then up to get it
        rate = 20; const q = clamp(st.t / st.g), z = Math.sin(st.t * 15) * .04;
        if (st.t < st.g) { T[0] = -.27 * bell(q * .9 + .1); T[3] = .34 * q; T[6] = .10; T[9] = -.35; this.arms(A.ready); this.armTo(HR, hand(-.20 + z, .70, .10, [-1, 0, 0], [0, 0, 1], [0, 1, .1]), 1); this.armTo(HL, hand(.34, -.34, -.20, [.5, 0, -1], [-1, 0, .1], [.1, -1, -.2]), .8); }
        else { this.arms(both(.17, .66, .12, [1, -.1, .1], [-.35, 0, 1], [0, 1, .1])); T[HR] += z; T[0] = .02; T[3] = .04; T[6] = -.12; T[9] = -.40; const h = Math.min(1, o.y * 3); this.legTo(FL, [.13, .30, .10, .7, .1, .1, 1], h); this.legTo(FR, [-.12, .10, -.30, 1.0, -.1, -.1, 1], h); }
        break;
      }
      case 'pass': { rate = 28; const q = st.t / st.d, a = wrap(st.a - o.f), d = [-Math.sin(a), Math.cos(a)], out = q < .3 ? q / .3 : 1 - clamp((q - .6) / .4) * .6; T[8] += clamp(-a, -.9, .9) * .6;
        if (st.m === 'behind') { this.armTo(HR, hand(lerp(-.3, .22, out), -.34, -.22, [-1, 0, -.4], [.3, 0, 1], [1, -.2, 0]), 1); T[10] = clamp(a, -1, 1) * -.2; }
        else if (st.m === 'lob' || st.m === 'over') { const y = lerp(.30, .72, out), z = lerp(-.05, .32, out); this.arms(both(.11, y, z, [1, -.1, .1], [-.7, 0, .6], [0, 1, .2])); T[0] = -.02 + .05 * out; T[6] = lerp(-.18, .12, out); }
        else { const L = lerp(.18, .60, out); for (const [O, sg] of [[HL, 1], [HR, -1]]) this.armTo(O, hand(d[0] * L + sg * .09, lerp(-.06, .0, out), Math.max(.12, d[1] * L), [sg, -.3, -.1], [0, -.3, 1], [d[0] * .6, .3, d[1]]), 1); if (st.m === 'nolook') T[10] = a > 0 ? 1 : -1; } break; }
      case 'steal': { rate = 26; const q = bell(st.t / st.d), a = wrap((st.a ?? o.f) - o.f); T[0] = -.24; T[3] = .42; T[6] = .30; T[9] = -.5; const L = lerp(.3, st.shove ? .5 : .66, q); if (st.shove) for (const [O, sg] of [[HL, 1], [HR, -1]]) this.armTo(O, hand(sg * .14 - Math.sin(a) * L, .02, Math.cos(a) * L, [sg, -.4, 0], [0, 0, 1], [0, 1, .2]), 1); else { this.armTo(HR, hand(-.10 - Math.sin(a) * L, -.24, Math.cos(a) * L, [-1, -.4, -.2], [.2, -.4, 1], [.1, .1, 1]), 1); this.armTo(HL, A.wide.L, .8); if (o.reach) { this.wantR = q; this.gR = o.reach; } } this.legTo(FR, [-.18, 0, .34, 0, -.1, -.1, 1], q); this.legTo(FL, [.2, .02, -.32, .5, .3, .2, 1], q); break; }
      case 'stum': { rate = 14; const q = st.t / st.d, z = Math.sin(st.t * 17); T[0] = -.17; T[3] = -.12 + z * .14; T[4] = z * .2; T[7] = -z * .25; this.arms(A.wide); T[HL + 1] += z * .3; T[HR + 1] -= z * .3; this.legTo(FL, [.32, Math.max(0, z) * .14, .16, 0, .4, .3, 1], 1); this.legTo(FR, [-.3, Math.max(0, -z) * .14, -.22, .2, -.3, -.3, 1], 1); break; }
      case 'fall': case 'shoved': { rate = 13; frate = 13; const q = st.t / st.d, dn = ease(clamp(st.t / .30)), up = ease(clamp((q - .70) / .30)), m = dn * (1 - up); T[0] = -.86 * m - .06; T[3] = -1.02 * m + .1; T[6] = .34 * m; T[9] = -.1 + .5 * m; T[2] = -.32 * m; this.arms(A.wide); this.armTo(HL, hand(.36, -.44, -.30, [.4, 0, -1], [0, -1, 0], [.5, -.4, -.8]), m); this.armTo(HR, hand(-.36, -.44, -.30, [-.4, 0, -1], [0, -1, 0], [-.5, -.4, -.8]), m); this.legTo(FL, [.18, .02 + .16 * bell(q * 1.5), .46, -.5, .3, .25, 1], m); this.legTo(FR, [-.16, .02, .62, -.7, -.3, -.2, 1], m); if (st.t < .35) { T[FL + 1] += .3 * bell(st.t / .35); T[FR + 1] += .42 * bell(st.t / .35); } break; }
      case 'scr': case 'stone': rate = k === 'stone' ? 20 : 14; this.arms(A.cross); T[0] = -.10; T[3] = .04; T[6] = .02; T[9] = -.06; T[2] = 0; this.legs([.30, 0, .03, 0, .3, .4, 1], [-.30, 0, .03, 0, -.3, -.4, 1]); T[5] = T[8] = T[4] = T[7] = 0; break;
      case 'pow': { rate = 22; const q = st.t / st.d; if (q < .45) { T[0] = -.26; T[3] = .4; T[6] = .5; this.arms(both(.16, -.36, .3, [1, 0, -.4], [-1, 0, 0], [-.3, -.6, .8])); } else { T[0] = .0; T[3] = -.1; T[6] = -.28; T[9] = -.35; this.arms(both(.52, -.28, .10, [1, 0, -.5], [0, -.6, 1], [.4, -.8, .3])); this.legs([.32, 0, .05, 0, .4, .4, 1], [-.32, 0, -.05, 0, -.4, -.4, 1]); } if (o.holds) { this.armTo(HR, hand(-.3, -.32, .18, [-1, 0, -.4], [1, 0, 0], [0, -.4, 1]), 1); ball = this.mid([-.22, -.34, .22]); } break; }
      case 'cele': rate = 14; this.cheer(st, o); break;
      case 'sad': rate = 6; T[0] = -.03; T[3] = .05; T[6] = .22; T[9] = .5; this.arms(o.id % 3 === 0 ? A.head : o.id % 3 === 1 ? A.hips : A.knees); if (o.id % 3 === 2) { T[0] = -.16; T[3] = .55; T[6] = .5; T[9] = 0; } break;
      case 'blow': { rate = 14; const u = st.t; this.arms(A.rest); this.armTo(HL, hand(.03, .27, .16, [.8, -.8, .2], [0, 0, -1], [-.6, .5, -.2]), u < .7 ? 1 : 0); this.armTo(HR, u < 1 ? hand(-.22, .74, .02, [-1, 0, 0], [0, 0, 1], [0, 1, 0]) : hand(-.25, .10, .56, [-1, -.4, 0], [0, -1, 0], [0, 0, 1]), 1); T[6] = -.08; break; }
      case 'nap': { rate = 4; T[0] = -.60; T[2] = -.06; T[3] = -.30; T[6] = .05; T[9] = .34 + br * .03; T[11] = .30; this.arms({ L: hand(-.05, -.26, .22, [.9, -.2, 0], [-.2, -.2, -1], [-1, -.2, 0]), R: hand(.05, -.31, .23, [-.9, -.2, 0], [.2, -.2, -1], [1, -.2, 0]) }); this.legs([.14, 0, .52, 0, .25, .2, 1], [-.16, 0, .60, -.1, -.3, -.2, 1]); break; }
      case 'pose': rate = 9; this.pose(st.m, o); if (o.holds) ball = this.poseBall; break;
    }
    if (k === 'move' && st.bw && o.holds) ball = { w3: st.bw };                          // it's out of his hands for a moment
    if (o.fly && o.y > .25 && k !== 'fin') { T[3] = .7; this.legTo(FL, [.12, .3, -.6, 1.1, .1, 0, 1], 1); this.legTo(FR, [-.12, .2, -.7, 1.1, -.1, 0, 1], 1); }
    if (o.phone && k === 'idle') this.armTo(HR, hand(-.06, -.02, .30, [-.8, -.9, 0], [.3, .2, -1], [.2, .9, .3]), 1), T[9] = .35;
    /* settle toward the pose */
    const q = 1 - Math.exp(-rate * dt), qf = 1 - Math.exp(-frate * dt), P = this.P; for (let i = 0; i < N; i++) P[i] += (T[i] - P[i]) * (i >= FL ? qf : q); const qw = 1 - Math.exp(-26 * dt); this.wL += (this.wantL - this.wL) * qw; this.wR += (this.wantR - this.wR) * qw; if (this.wantL) this.tL = this.gL; if (this.wantR) this.tR = this.gR;
    this.solve(o, s, ball);
    /* cloth follows late */
    const kc = Math.min(1, dt * 9); const tx = clamp(-lx * .16 - ax * .8, -1.6, 1.6), tz = clamp(-lz * .16 - az * .8 - (o.vy || 0) * 0, -1.6, 1.6); this.sw[0] += (tx - this.sw[0]) * kc; this.sw[1] += (tz - this.sw[1]) * kc;
    return this;
  }
  mid(p) { return { c: p }; }                                                          // ball held at a spot in front of the chest

  /* hand and ball meet at the top; the floor sends it back */
  dribble(o, st, dt, v, H, bx, run) {
    const T = this.T, f = lerp(1.55, 2.05, clamp(v / 4)) - run * .25, pd = this.dr; this.dr = (this.dr + dt * f) % 1; if (pd < .4 && this.dr >= .4) this.hit = 1;
    const d = this.dr, tight = o.tight ? 1 : 0, hh = lerp(1.02, .80, tight) - run * .02 + this.leg / (this.b.s * this.size) * .92, R = .125; let y, near;
    if (d < .4) { const q = d / .4; y = hh - (hh - R) * q ** 1.55; near = 1 - q * 1.6; } else if (d < .78) { const q = (d - .4) / .38; y = R + (hh - R) * (1 - (1 - q) ** 1.6); near = q * 1.4 - .4; } else { const q = (d - .78) / .22; y = hh + Math.sin(q * Math.PI) * .05; near = 1; }
    const X = bx * lerp(.36, .34, run) * 1, Z = lerp(.30, .46, run) + run * .10; near = clamp(near); const hy = Math.max(y + .135, hh + .03 - (1 - near) * .02);
    const wantHand = [X, hy, Z - .02]; const S = { w: [X, y, Z], hand: wantHand };
    const O = bx > 0 ? HL : HR, Q = bx > 0 ? HR : HL; this.ballArm = O; const e = [bx * .9, .1, -.7]; T[O + 3] = e[0]; T[O + 4] = e[1]; T[O + 5] = e[2]; T[O + 6] = 0; T[O + 7] = -1; T[O + 8] = 0; T[O + 9] = bx * -.12; T[O + 10] = lerp(-.55, .05, near); T[O + 11] = 1;
    this.armTo(Q, hand(-bx * .34, -.18, .26, [-bx, -.5, -.2], [0, -.3, 1], [bx * .7, .3, .5]), lerp(.9, .35, run)); T[7] += bx * -.05; T[8] += bx * -.10;
    return { r: S.w, hr: S.hand, O };
  }
  moveBody(o, st, H) {
    const T = this.T, q = st.t / st.d, b = bell(q), m = st.m, n = -H;                    // n: the side the ball ends up on
    if (m === 'inout') { T[0] = -.20; T[3] += .10; T[7] += n * .34 * Math.sin(q * 6.283); T[4] += n * -.12 * b; T[8] += n * -.30 * b; T[10] = n * .4 * b; this.legTo(FL, [.30, .03 * b, .10, 0, .3, .3, 1], .8); this.legTo(FR, [-.30, .03 * b, -.06, 0, -.3, -.3, 1], .8); }
    else if (m === 'cross' || m === 'tween') { T[0] = -.25 + .07 * b; T[3] += .12; T[7] += n * -.40 * (q < .5 ? 1 : -.5); T[4] += n * -.17 * (q < .5 ? 1 : -.3); T[8] += n * .46 * b; T[10] = -n * .35 * b; this.armTo(n > 0 ? HR : HL, hand(-n * .52, -.02, .10, [-n * .3, -1, -.4], [0, 0, 1], [-n * .8, .4, .2]), b * .8); this.legTo(FL, [.36, .03 * b, m === 'tween' ? .26 : .06, 0, .3, .3, 1], .9); this.legTo(FR, [-.36, .03 * b, m === 'tween' ? -.26 : -.04, 0, -.3, -.3, 1], .9); }
    else if (m === 'btb') { T[0] = -.17; T[3] += .14; T[8] += n * .52 * b; T[7] += n * .20; T[10] = n * .5 * b; }
    else if (m === 'yoyo') { const r = bell(Math.min(1, q * 1.15)); T[0] = -.16 - .16 * r; T[3] += .44 * r; T[6] += .16 * r; T[7] += n * (q < .5 ? -.26 : .30); T[8] += n * (q < .5 ? .5 : -.4) * r; T[9] = -.5 * r; this.legTo(n > 0 ? FR : FL, [-n * .26, .02 * b, lerp(.10, .62, r), 0, -n * .2, -n * .2, 1], .95); this.legTo(n > 0 ? FL : FR, [n * .24, .0, lerp(-.10, -.44, r), .55 * r, n * .3, n * .3, 1], .95); this.armTo(n > 0 ? HL : HR, hand(n * .54, -.04, .02, [n * .3, -1, -.4], [0, 0, 1], [n * .8, .4, .2]), r); }
    else if (m === 'snatch') { T[0] = -.24 + .10 * b; T[3] = -.22; T[6] = .26; T[7] += n * .30 * (q < .5 ? -1 : .7); T[4] += n * .14; T[8] += n * .5 * b; T[10] = -n * .4 * b; this.legTo(FL, [.26, .12 * bell(q * 1.1), .30 - .2 * q, -.2, .2, .2, 1], .95); this.legTo(FR, [-.26, .10 * b, -.24, .5, -.2, -.2, 1], .95); }
    else if (m === 'wrap') { T[0] = -.12; T[3] += .10; T[8] += n * .55 * Math.sin(q * 6.283); T[10] = n * .5 * b; T[4] += n * .08 * b; }
    else if (m === 'nutmeg') { T[0] = -.17; T[3] += .24; T[9] = -.15 + .4 * b; const g = clamp((q - .55) / .3); this.arms(A.ready); this.armTo(n > 0 ? HR : HL, hand(-n * .14, lerp(-.40, -.1, clamp(q * 4)), .46, [-n * .8, -.4, -.4], [0, -1, .2], [0, -.4, 1]), 1 - clamp((q - .2) / .2)); this.armTo(n > 0 ? HL : HR, hand(n * .26, -.34, .44, [n * .8, -.2, -.5], [0, -.7, .7], [0, -.3, 1]), g); }
    else if (m === 'dome') { const g = clamp((q - .06) / .14), back = clamp((q - .38) / .2); T[0] = -.10 + .10 * g; T[3] = lerp(.06, .16, g); T[6] = lerp(.0, .10, g) - .16 * back; T[9] = -.25; this.arms(both(lerp(.10, .13, back), lerp(lerp(-.05, .20, g), .02, back), lerp(lerp(.26, .60, g), .42, back), [1, -.5, -.1], [lerp(0, -.5, back), lerp(-.2, .5, back), 1], [0, lerp(.6, .8, back), lerp(1, .5, back)])); this.legTo(FL, [.16, 0, .22, 0, .1, .1, 1], .9); this.legTo(FR, [-.16, 0, -.20, .3, -.1, -.1, 1], .9); }
    else if (m === 'spin' || m === 'dspin') { T[0] = -.20; T[3] += .14; T[7] += n * -.18; }
    else if (m === 'step') { T[0] = -.20 + .15 * b; T[3] = -.16; T[6] = .24; this.legTo(FL, [.20, .20 * b, .40 - .2 * q, -.25, .1, .1, 1], .95); this.legTo(FR, [-.22, .14 * bell(q * 1.15), -.20 + .1 * q, .45, -.1, -.1, 1], .95); }
    else if (m === 'hesi') { T[0] = .0 + .03 * b; T[3] = -.06; T[6] = -.12; T[9] = -.30; T[7] += Math.sin(q * 9) * .20; T[10] = .45 * b; this.armTo(n > 0 ? HL : HR, hand(n * .46, .10, .30, [n * .5, -1, -.2], [0, 0, 1], [n * .4, .8, .3]), .8); }
    else if (m === 'blink') { T[0] = -.24; T[3] = .5; }
  }
  /* where the ball travels during a dribble move, in the player's own space */
  movePath(st, H) {
    const q = clamp(st.t / st.d), n = -H, m = st.m, V = (a, b, z, lo = .125, hi = .66) => { const x = lerp(a, b, ease(q)), y = q < .5 ? lerp(hi, lo, (q / .5) ** 1.5) : lerp(lo, hi, 1 - (1 - (q - .5) / .5) ** 1.5); return [x, y, z]; };
    if (m === 'cross') return V(-n * .36, n * .38, .46); if (m === 'inout') { const y = q < .55 ? lerp(.72, .42, q / .55) : lerp(.42, .78, (q - .55) / .45); return [n * (.36 - .40 * bell(q * 1.05)), y, .46]; } if (m === 'tween') return V(-n * .32, n * .34, lerp(.26, .10, q), .125, .6);
    if (m === 'btb') { const a = lerp(0, Math.PI, ease(q)); return [-n * .34 * Math.cos(a), .84 - .12 * Math.sin(a), .16 - .46 * Math.sin(a)]; }
    if (m === 'yoyo') { if (q < .5) { const u = ease(q * 2); return [lerp(-n * .34, -n * .16, u), lerp(.62, .13, Math.min(1, u * 1.25) ** 1.4) + .16 * clamp((u - .8) * 5), lerp(.34, 1.16, u)]; } const u = ease(q * 2 - 1); return [lerp(-n * .16, n * .38, u), u < .4 ? lerp(.29, .13, u / .4) : lerp(.13, .70, 1 - (1 - (u - .4) / .6) ** 1.6), lerp(1.16, .34, u)]; }
    if (m === 'snatch') return V(-n * .34, n * .42, lerp(.46, .10, q), .15, .64);
    if (m === 'wrap') { const a = ease(q) * TAU; return [n * .35 * Math.cos(a), .93 - .10 * Math.sin(a), .12 - .42 * Math.sin(a)]; }
    if (m === 'spin' || m === 'dspin') return [n * .24, .86, .26]; if (m === 'step') return [n * .16, .92, .28]; if (m === 'hesi') return [n * .32, 1.04 + .07 * bell(q), .34];
    return null;
  }
  shot(o, st) {
    const T = this.T, Tm = st.T, k = st.t / Tm, rel = st.rel, since = rel ? st.t - rel : 0;
    if (st.hook) { const q = clamp(k); T[5] = 1.25; T[7] = -.18; T[0] = lerp(-.14, 0, q); T[9] = -.1; T[10] = -1; const a = lerp(-2.4, .75, ease(q)), r = .66; this.armTo(HR, hand(-.10 + Math.sin(a) * r * .5, .08 + Math.cos(a) * r, .02, [-1, 0, -.2], [Math.cos(a) * -.2, -.1, .2], [Math.sin(a), Math.cos(a), 0]), 1); this.armTo(HL, hand(.34, .10, .16, [1, -.6, 0], [0, 0, 1], [.2, .8, .2]), 1); this.legTo(FL, [.10, 0, .02, .5, .1, .1, 1], 1); this.legTo(FR, [-.14, .34, .16, .5, -.1, -.1, 1], q); return rel ? null : { h: 'R' }; }
    const g = ease(clamp(k / .42)), r = ease(clamp((k - .36) / .46)), x = ease(clamp((k - .80) / .22));
    T[0] = lerp(lerp(-.04, -.20, g), .015, r); T[3] = lerp(.18, .03, r); T[6] = lerp(.18, -.07, r); T[9] = lerp(-.05, -.30, r); T[2] = 0; T[8] = -.10; T[5] = -.12;
    const y = lerp(lerp(-.30, -.22, g), lerp(.35, .70, x), r), z = lerp(.28, lerp(.17, .22, x), r), X = lerp(-.02, -.075, r);
    this.armTo(HR, hand(X - .035, y - .075, z - .03, [-.55, -.85, .25], [.15, lerp(.1, .5, r), 1], [.12, lerp(.3, .85, r), lerp(1, -.45, r)]), 1); this.armTo(HL, hand(X + .13, y - .005, z + .015, [.9, -.7, .1], [-1, 0, 0], [-.1, .85, .4]), 1);
    const up = clamp(o.y * 4); this.legTo(FL, [.13, 0, .02, .75, .1, .1, 1], up); this.legTo(FR, [-.12, .0, .05, .75, -.1, -.1, 1], up);
    if (rel) { const f = clamp(since / .10), hold = 1 - clamp((since - .34) / .25); this.armTo(HR, hand(-.10, .70, .24, [-.6, -.7, .2], [0, -.75, .6], [0, -.75, .8]), f * hold); this.armTo(HL, hand(.20, .46, .20, [.9, -.7, .1], [-1, 0, 0], [0, .9, .3]), f * hold); if (st.fade) T[3] -= .12 * hold; return null; }
    if (st.fade) T[3] -= .12 * r;
    return this.mid([X, y, z]);
  }
  finish(o, st) {
    const T = this.T, sg = st.flip || 1, done = st.done || st.t >= st.D, land = done ? st.t - (st.land ?? st.D) : 0; let u = clamp(st.t / st.D), S = st.style; T[0] = 0; T[2] = 0; T[9] = -.35; T[3] = .10; T[6] = .02;
    if (S === 'euro') {                                                                  // a long step out to one side, then all the way back across
      if (u < .46 && !done) { const a = u < .23 ? 1 : -1, w = -st.euro * a, k = bell((u % .23) / .23), F = w > 0 ? FL : FR, B = w > 0 ? FR : FL; this.yaw = 0; T[0] = -.24 + .10 * k; T[3] = .20; T[4] = w * -.20; T[7] = w * .26; T[8] = w * .34; this.legTo(F, [w * .44, .10 * k, .30, 0, w * .3, w * .3, 1], 1); this.legTo(B, [-w * .16, .05 * k, -.34, .7, -w * .2, -w * .2, 1], 1); const x = w * .30, y = -.16 + .10 * k; this.arms({ L: hand(x + .10, y, .26, [1, -.4, 0], [-1, 0, .1], [-.1, .2, 1]), R: hand(x - .10, y, .26, [-1, -.4, 0], [1, 0, .1], [.1, .2, 1]) }); return o.holds ? this.mid([x, y + .01, .30]) : null; }
      S = 'lay'; u = clamp((u - .46) / .54);
    }
    const rim = o.rim, go = ease(clamp((u - .72) / .28)), two = S === 'power' || S === 'reverse' && o.id % 2; this.yaw = 0;
    const hang = S !== 'lay' && done && land < .34 && st.k === 'fin', drop = done && (S === 'lay' || land >= .34);
    /* legs: drive the knee, then trail */
    if (S === 'soar') { T[3] = lerp(.25, .62, bell(u * .9)); this.legs([.20, .26, .34, .4, .3, .5, 1], [-.20, .12, -.66, 1.1, -.2, -.2, 1]); }
    else { const c = clamp(u * 3); this.legTo(FL, [.13, lerp(.36, .24, u), lerp(.22, .02, u), .6, .1, .2, 1], c); this.legTo(FR, [-.13, lerp(.06, .30, u), lerp(-.24, -.36, u), 1.05, -.1, -.2, 1], c); if (S === 'windmill' || S === 'cradle') { this.legTo(FL, [.24, .34, -.18, 1, .3, .6, 1], c * .8); this.legTo(FR, [-.24, .30, -.26, 1, -.3, -.6, 1], c * .8); } }
    if (S === 'spin360') this.yaw = ease(clamp(u / .86)) * TAU; if (S === 'reverse') this.yaw = ease(clamp((u - .1) / .6)) * Math.PI;
    let c = null; const R = (x, y, z, e, p, f) => this.armTo(HR, hand(x, y, z, e, p, f), 1), Lf = p => this.armTo(HL, p, 1);
    if (S === 'lay') { const q = ease(clamp(u / .84)); R(lerp(-.12, -.10, q), lerp(-.2, .68, q), lerp(.3, .22, q), [-.8, -.5, .1], [0, 1, .1], [0, .3, 1]); Lf(hand(.3, lerp(-.2, .12, q), .26, [.9, -.6, 0], [0, 0, 1], [.1, .8, .4])); c = u < .84 && !done ? { h: 'R' } : null; }
    else if (u < .30) { const q = ease(u / .3); R(-.10, lerp(-.28, .05, q), .30, [-.9, -.4, 0], [.9, 0, .2], [.1, .3, 1]); Lf(hand(.08, lerp(-.26, .07, q), .30, [.9, -.4, 0], [-.9, 0, .2], [-.1, .3, 1])); c = this.mid([0, lerp(-.26, .08, q), .34]); }
    else {
      const q = clamp((u - .30) / .45);
      if (two) { R(-.11, lerp(.1, .56, q), lerp(.28, -.02, q), [-1, .1, .1], [.8, 0, .4], [.1, 1, -.1]); Lf(hand(.11, lerp(.1, .56, q), lerp(.28, -.02, q), [1, .1, .1], [-.8, 0, .4], [-.1, 1, -.1])); c = this.mid([0, lerp(.12, .60, q), lerp(.33, .02, q)]); }
      else if (S === 'windmill') { const a = lerp(-.4, 5.1, ease(q)); R(-.24, .10 + Math.cos(a) * -.52 * 1, .06 + Math.sin(a) * .50, [-1, 0, -.1], [.2, 0, 1], [0, -Math.cos(a), Math.sin(a)]); Lf(hand(.46, .02, .18, [.6, -.8, 0], [0, 0, 1], [.7, .5, .3])); c = { h: 'R' }; }
      else if (S === 'cradle') { const a = ease(q); R(lerp(-.05, -.22, a), lerp(-.30, .56, a), lerp(.36, .04, a), [-1, -.2, 0], [.5, .8, .1], [.6, .2, .6]); Lf(hand(.44, .10, .14, [.6, -.8, 0], [0, 0, 1], [.7, .5, .3])); c = { h: 'R' }; }
      else if (S === 'soar') { R(-.16, lerp(.2, .58, q), lerp(.36, .22, q), [-1, 0, 0], [.3, -.2, 1], [0, 1, .4]); Lf(hand(.52, -.10, -.06, [.4, -.6, -.6], [0, -1, 0], [.8, -.1, -.3])); c = { h: 'R' }; }
      else { R(-.20, lerp(.16, .52, q), lerp(.20, -.20, q), [-1, .3, .2], [.3, .2, 1], [0, .7, -.7]); Lf(hand(.40, .16, .24, [.7, -.8, 0], [0, 0, 1], [.5, .7, .3])); c = { h: 'R' }; }
    }
    if (S !== 'lay' && rim && !(st.blocked)) {                                             // reach for the iron itself
      if (go > 0 && !drop) { const t = [rim[0], rim[1] + lerp(.34, .07, ease(clamp((u - .86) / .14))), rim[2]]; this.wantR = go; this.gR = add(t, [0, 0, two ? .1 : 0]); if (two) { this.wantL = go; this.gL = add(t, [0, 0, -.1]); } T[HR + 6] = 0; T[HR + 7] = -.7; T[HR + 8] = .7; T[HR + 9] = 0; T[HR + 10] = -.2; T[HR + 11] = 1; if (go > .5) T[6] = .18; }
      if (hang) { const z = Math.sin(land * 9) * .4; T[3] = -.10 - z * .4; this.legTo(FL, [.13, .24, .20 + z * .5, .6, .1, .2, 1], 1); this.legTo(FR, [-.13, .34, .06 + z * .5, .8, -.1, -.2, 1], 1); }
    }
    if (drop) { this.arms(A.wide); T[0] = 0; T[3] = .1; this.legTo(FL, [.18, .0, .06, .6, .1, .2, 1], 1); this.legTo(FR, [-.18, .0, -.02, .6, -.1, -.2, 1], 1); if (o.y < .08) T[0] = -.22; }
    if ((st.kind === 'oop' || st.kind === 'put') && !o.holds && !done) { this.wantL = this.wantR = 0; if (u > .25 || st.y0 > .2) { R(-.14, .62, .10, [-1, 0, .1], [.4, 0, 1], [0, 1, 0]); Lf(hand(.14, .60, .12, [1, 0, .1], [-.4, 0, 1], [0, 1, 0])); } c = null; }
    return o.holds && !done ? c : null;
  }
  cheer(st, o) {
    const T = this.T, t = st.t, z = Math.sin(t * 9), m = st.m; T[9] = -.12;
    if (m === 0) { this.arms(A.flex); T[8] = z * .12; T[6] = -.05; } else if (m === 1) { this.arms(A.rest); this.armTo(HR, hand(-.22, .74, .1, [-1, 0, 0], [.4, 0, 1], [0, 1, 0]), 1); T[9] = -.55; T[0] = Math.abs(z) * .02; }
    else if (m === 2) { this.arms(A.rest); this.armTo(HR, hand(lerp(-.20, .06, clamp(z * .5 + .5)), -.02, .22, [-1, -.2, 0], [.1, 0, -1], [1, .2, 0]), 1); T[6] = -.12; } else if (m === 3) { this.arms(both(.74, .16, .0, [.2, -1, -.3], [0, -1, .2], [1, .1, 0])); T[4] = z * .10; T[7] = -z * .06; T[6] = -.14; }
    else if (m === 4) { this.arms(A.ready); T[7] = z * .16; T[8] = Math.cos(t * 9) * .24; T[0] = -.06; } else { this.arms(A.rest); this.armTo(HR, hand(-.145, .30, .03, [-1, -.1, 0], [.6, 0, .8], [.2, .8, -.3]), 1); this.armTo(HL, A.hips.L, 1); T[10] = .3; T[11] = .1; }
  }
  /* how they stand on the select screen */
  pose(m, o) {
    const T = this.T; this.arms(A.rest); this.poseBall = null; T[0] = -.012; T[4] = .035; T[7] = -.05; T[1] = .02; this.legs([.15, 0, .05, 0, .3, .2, 1], [-.14, 0, -.03, 0, -.25, -.2, 1]);
    if (m === 1) { this.arms(A.cross); T[6] = -.04; T[9] = -.05; } else if (m === 2) { this.arms(A.hips); T[8] = .1; } else if (m === 3) { this.armTo(HL, hand(.03, -.10, .25, [.9, -.3, 0], [0, .9, 0], [-.9, 0, .2]), 0); }
    else if (m === 4) { this.arms(A.rest); this.armTo(HR, hand(-.30, -.20, .10, [-.6, 0, -.8], [1, 0, .1], [0, -.6, .8]), 1); this.poseBall = this.mid([-.19, -.22, .14]); }
  }

  /* ---------- bones ---------- */
  limb(S, H, L1, L2, pole, knee) {
    let d = sub(H, S), l = Math.hypot(d[0], d[1], d[2]) || .001; const mx = (L1 + L2) * .9985; if (l > mx) { H = add(S, d, mx / l); d = sub(H, S); l = mx; } const n = [d[0] / l, d[1] / l, d[2] / l], a = (L1 * L1 - L2 * L2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, L1 * L1 - a * a)), q = dot(pole, n); let p = nrm([pole[0] - n[0] * q, pole[1] - n[1] * q, pole[2] - n[2] * q]); if (!Number.isFinite(p[0])) p = [1, 0, 0];
    const E = [S[0] + n[0] * a + p[0] * h, S[1] + n[1] * a + p[1] * h, S[2] + n[2] * a + p[2] * h], Y1 = nrm(sub(S, E)), Y2 = nrm(sub(E, H)), X = nrm(knee ? cross(Y1, p) : cross(p, Y1)); return { E, H, X, Y1, Y2 };
  }
  bone(i, X, Y, Z, t, o) { const B = this.bones, k = i * 12, z = this.size; X = [X[0] * z, X[1] * z, X[2] * z]; Y = [Y[0] * z, Y[1] * z, Y[2] * z]; Z = [Z[0] * z, Z[1] * z, Z[2] * z]; for (let r = 0; r < 3; r++) { B[k + r * 4] = X[r]; B[k + r * 4 + 1] = Y[r]; B[k + r * 4 + 2] = Z[r]; B[k + r * 4 + 3] = t[r] - (X[r] * o[0] + Y[r] * o[1] + Z[r] * o[2]); } }
  put(i, m, t, o) { this.bone(i, [m[0], m[1], m[2]], [m[3], m[4], m[5]], [m[6], m[7], m[8]], t, o); }
  solve(o, s, ball) {
    const P = this.P, J = this.b.J, z = this.size, sc = z, root = [o.x, o.y, o.z], F = face(o.f + 0), F2 = this.yaw || o.st.m === 'spin' || o.st.m === 'dspin' ? mul(F, ry((this.yaw || 0) + (o.st.m === 'spin' || o.st.m === 'dspin' ? clamp(o.st.t / o.st.d) * TAU * (o.st.s || 1) : 0))) : F; if (o.st.k !== 'fin') this.yaw = 0;
    const at = v => [v[0] * sc, v[1] * sc, v[2] * sc], rel = (a, b) => at(sub(J[a], J[b])), k = this.b.s * z;
    const hipT = add(root, ap(F2, P[1] * k, J.hips[1] * z + P[0] * k + this.leg, P[2] * k)), Rh = mul(mul(F2, ry(P[5])), mul(rx(P[3]), rz(P[4])));
    const Rs = mul(Rh, mul(ry(P[8] * .45), mul(rx(P[6] * .5), rz(P[7] * .5)))), Rc = mul(Rs, mul(ry(P[8] * .55), mul(rx(P[6] * .5), rz(P[7] * .5)))), spT = add(hipT, ap(Rh, ...rel('spine', 'hips'))), chT = add(spT, ap(Rs, ...rel('chest', 'spine'))), hdT = add(chT, ap(Rc, ...rel('head', 'chest')));
    /* eyes on the ball */
    let ny = P[10], np = P[9]; if (o.look && !['nap', 'fall', 'shoved', 'pose', 'sad'].includes(o.st.k)) { const d = sub(o.look, hdT), a = [dot(d, [Rc[0], Rc[1], Rc[2]]), dot(d, [Rc[3], Rc[4], Rc[5]]), dot(d, [Rc[6], Rc[7], Rc[8]])], m = hyp(a[0], a[2]); if (m > .3) { const w = Math.abs(ny) > .5 ? 0 : 1; const ty = clamp(Math.atan2(a[0], a[2]), -1.15, 1.15), tp = clamp(-Math.atan2(a[1] - .1, m), -.7, .6); this.ly = lerp(this.ly || 0, ty * w, .18); this.lp = lerp(this.lp || 0, tp * w, .18); ny += this.ly * .85; np = np * .25 + this.lp * .8; } }
    const Rd = mul(Rc, mul(ry(ny), mul(rx(np), rz(P[11])))); this.put(0, Rh, hipT, J.hips); this.put(1, Rs, spT, J.spine); this.put(2, Rc, chT, J.chest); this.put(3, Rd, hdT, J.head); this.head = add(hdT, ap(Rd, 0, .16 * k, .02 * k)); this.chest = chT;
    /* the ball first, then the hands that hold it */
    const own = v => add(root, ap(F2, v[0] * k, v[1] * k - (0), v[2] * k)), chest = v => add(chT, ap(Rc, v[0] * k, v[1] * k, v[2] * k)); this.hb = 0;
    let handB = null; if (ball) { if (ball.w3) this.ball = ball.w3.slice(); else if (ball.r) { const mp = o.st.k === 'move' ? this.movePath(o.st, o.hand || 1) : null, w = mp || ball.r; if (mp && this.leg) mp[1] += this.leg / k * .9 * clamp((mp[1] - .12) / .6); this.ball = own(w); this.ball[1] = Math.max(.12, this.ball[1]); handB = { O: ball.O, p: own(mp ? [mp[0], Math.max(mp[1] + .13, mp[2] > .7 ? .56 : .72), Math.min(mp[2], .86)] : ball.hr) }; } else if (ball.c) this.ball = chest(ball.c); }
    const palm = .088 * k, stretch = this.long;
    for (const [O, S, sg, b] of [[HL, 'L', 1, 4], [HR, 'R', -1, 7]]) {
      const lift = clamp((P[O + 1] - .1) / .5) * .045 * k, sh = add(chT, ap(Rc, J['ua' + S][0] * sc - J.chest[0] - sg * lift * .35, (J['ua' + S][1] - J.chest[1]) * sc + lift, (J['ua' + S][2] - J.chest[2]) * sc)); let t = chest([P[O], P[O + 1], P[O + 2]]), pole = ap(Rc, P[O + 3], P[O + 4], P[O + 5]), pn = ap(Rc, P[O + 6], P[O + 7], P[O + 8]), fd = nrm(ap(Rc, P[O + 9], P[O + 10], P[O + 11]));
      if (handB && handB.O === O) { t = handB.p; pole = ap(F2, sg * .9, .1, -.7); pn = [0, -1, 0]; fd = nrm(ap(F2, -sg * .15, P[O + 10], 1)); }
      const w = O === HL ? this.wL : this.wR; if (w > .01) t = mix(t, O === HL ? this.tL : this.tR, w);
      let wr = add(t, fd, -palm), L1 = this.b.UA * z, L2 = this.b.FA * z; const need = Math.hypot(...sub(wr, sh)) / (L1 + L2); if (stretch > 1 && need > 1) { const e = Math.min(stretch, need * 1.01); L1 *= e; L2 *= e; } else if (need > 1 && w > .5) { const e = Math.min(1.12, need); L1 *= e; L2 *= e; }
      const l = this.limb(sh, wr, L1, L2, pole, 0), e1 = L1 / (this.b.UA * z), e2 = L2 / (this.b.FA * z); let Yh = [-fd[0], -fd[1], -fd[2]]; const bend = dot(Yh, l.Y2); if (bend < .1) Yh = nrm(add(Yh, l.Y2, .35 - bend)); let Xh = [pn[0] * -sg, pn[1] * -sg, pn[2] * -sg]; const q = dot(Xh, Yh); Xh = nrm(sub(Xh, [Yh[0] * q, Yh[1] * q, Yh[2] * q])); const Zh = cross(Xh, Yh);
      let Xf = add(l.X, Xh, dot(l.X, Xh) > -.3 ? .8 : .25); const qf = dot(Xf, l.Y2); Xf = nrm(sub(Xf, [l.Y2[0] * qf, l.Y2[1] * qf, l.Y2[2] * qf]));
      const Y1 = [l.Y1[0] * e1, l.Y1[1] * e1, l.Y1[2] * e1], Y2 = [l.Y2[0] * e2, l.Y2[1] * e2, l.Y2[2] * e2]; this.bone(b, l.X, Y1, cross(l.X, l.Y1), sh, J['ua' + S]); this.bone(b + 1, Xf, Y2, cross(Xf, l.Y2), l.E, J['fa' + S]); this.bone(b + 2, Xh, Yh, Zh, l.H, J['ha' + S]);
      const pc = add(l.H, Yh, -palm); this['h' + S] = pc; if (ball && ball.h === S) this.ball = add(pc, nrm(pn), .118); if (o.holds && w > .6 && ball && !ball.r) this.ball = add(pc, nrm(pn), .118);
    }
    /* legs */
    const le = 1 + this.leg / ((J.thL[1] - J.ftL[1]) * z), TH = (J.thL[1] - J.shL[1]) * z * le, SH = (J.shL[1] - J.ftL[1]) * z * le, ank = J.ftL[1] * z, long = v => le === 1 ? v : [v[0] * le, v[1] * le, v[2] * le];
    for (const [O, S, b, i] of [[FL, 'L', 10, 0], [FR, 'R', 13, 1]]) {
      const hp = add(hipT, ap(Rh, ...rel('th' + S, 'hips'))), air = o.y > .05 ? 0 : 1, pit = P[O + 3]; let f = own([P[O], P[O + 1], P[O + 2]]); f[1] += ank * Math.cos(pit) + Math.max(0, Math.sin(pit)) * .10 * k; if (!air) f[1] = Math.max(f[1], ank * .9);
      const Fy = mul(F2, ry(P[O + 4])), kp = ap(F2, P[O + 5], 0, P[O + 6]), l = this.limb(hp, f, TH, SH, kp, 1); this.bone(b, l.X, long(l.Y1), cross(l.X, l.Y1), hp, J['th' + S]); this.bone(b + 1, l.X, long(l.Y2), cross(l.X, l.Y2), l.E, J['sh' + S]);
      const Rf = mul(Fy, rx(pit)); this.put(b + 2, Rf, l.H, J['ft' + S]); this.feet[i] = l.H;
    }
  }
}
BP.Actor = Actor; BP.POSE = A;
})(window.BP);
