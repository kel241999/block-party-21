/* The game itself: court, ball, players, rules. No drawing here, so it also runs in tests.
   Team 0 always attacks the +x hoop, team 1 the -x hoop. Metres and seconds. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp, wrap, span, Rng } = BP.U;
/* An NBA floor in metres: 94 by 50 feet, arc at 23'9" and 22' in the corners, rim centre 5'3" in from the baseline */
const K = BP.K = { L: 14.325, W: 7.62, HX: 12.725, HY: 3.05, RIM: .229, ARC: 7.24, COR: 6.706, KEY: 2.438, FT: 5.791, DT: 1 / 60, TO: 21, G: 14 };
const KEYS = BP.KEYS = BP.RATE.map(r => r[0]);
const dirOf = BP.dirOf = t => t ? -1 : 1;
/* 1 inside the arc, 2 behind it, 3 from past half court */
const valueAt = BP.valueAt = (t, x, z) => {
  const s = dirOf(t);
  if (x * s <= 0) return 3;
  return hyp(x - s * K.HX, z) > K.ARC || Math.abs(z) > K.COR ? 2 : 1;
};

class Sim {
  constructor(o) {
    this.o = o; this.mode = o.mode; this.to = o.to || K.TO; this.lv = Object.assign({ win: 1, sho: 1, def: 1, pow: 1 }, o.lv);
    this.r = new Rng(o.seed ?? 'run'); this.user = o.user ?? 0;            // -1: computers play both sides
    this.t = 0; this.ph = 'check'; this.pt = 0; this.score = [0, 0]; this.ev = []; this.P = [];
    this.poss = 0; this.since = 0; this.ctrl = -1; this.idle = 0; this.inp = { x: 0, z: 0, m: 0, sprint: false };
    this.B = { k: 'held', p: null, x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, t: 0 };
    this.cd = new Map(); this.grace = 0; this.lobAt = [0, 0];
    for (const t of [0, 1]) o.line[t].slice().sort((a, b) => BP.ORDER[a.pos] - BP.ORDER[b.pos]).forEach((c, i) => this.P.push(this.mk(c, t, i)));
    this.S = [this.P.filter(p => !p.t), this.P.filter(p => p.t)];
    for (const p of this.P) p.man = this.S[1 - p.t][p.i].id;
    this.ref = o.ref && o.ref.id !== 'off' ? new BP.Ref(this, o.ref) : BP.noRef(this);
    if (o.score) this.score = o.score.slice();
    if (this.user >= 0) this.ctrl = this.S[this.user][0].id;
    this.checkBall(o.first ?? this.r.i(0, 1));
  }
  mk(c, t, i) {
    const ht = BP.metres(c.ht), n = {};
    KEYS.forEach((k, j) => n[k] = clamp((c.r[j] - 25) / 74));
    return { id: this.P.length, t, i, c, n, ht, kg: c.lb * .4536, rad: .3 + .13 * (c.look.bulk ?? .4), x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, f: 0, hand: 1,
      st: { k: 'free', t: 0, d: 0 }, stam: 1, ch: this.o.charge || 0, on: null, heat: 0, fire: 0, M: {}, ts: 1, wx: 0, wz: 0, run: 0, man: 0,
      stuck: 0, sc: 0, combo: 0, comboT: 0, oop: null, from: null, fromT: -9, caught: -9, ai: { th: 0, hold: 0, task: null, plan: null, seen: 0 },
      ss: { pts: 0, fg: 0, fga: 0, ast: 0, reb: 0, stl: 0, blk: 0, oop: 0, grn: 0, ank: 0, dnk: 0 } };
  }
  /* ---------- small questions ---------- */
  cpu(p) { return this.user >= 0 && p.t !== this.user; }
  e(k, o) { this.ev.push(Object.assign({ k }, o)); }
  drain() { const e = this.ev; this.ev = []; return e; }
  q(p, k) { return p.on && p.on.id === 'cent' ? 1.04 : clamp(p.n[k] + p.M.rate, 0, 1.06); }
  hoop(t) { return dirOf(t) * K.HX; }
  hd(p, t = p.t) { return hyp(p.x - this.hoop(t), p.z); }                   // distance to the rim they shoot at
  has(p, id) { return p.on !== null && p.on.id === id; }
  holds(p) { return this.B.k === 'held' && this.B.p === p; }
  down(p) { const k = p.st.k; return k === 'fall' || k === 'shoved' || k === 'stum'; }
  near(x, z, t, skip) { let b = null, m = 1e9; for (const p of this.S[t]) { if (p === skip) continue; const d = hyp(p.x - x, p.z - z); if (d < m) { m = d; b = p; } } return { p: b, d: m }; }
  open(p) { const n = this.near(p.x, p.z, 1 - p.t); return clamp((n.d - .9) / 2.6); }
  top(p) { return (5.35 + 3.05 * this.q(p, 'spd')) * p.M.spd * (.8 + .2 * clamp(p.stam * 3)); }
  spot(t, d, w) { const s = dirOf(t); return { x: s * (K.HX - d), z: w * s }; }
  set(p, k, d, o) { p.st = Object.assign({ k, t: 0, d }, o); return p.st; }
  /* ---------- charging up ---------- */
  charge(p, a) {
    if (p.on) return;
    const was = p.ch, k = this.cpu(p) ? [.5, .78, .95, 1.15][this.lv.pow] : 1;
    p.ch = Math.min(100, p.ch + a * k);
    if (was < 100 && p.ch >= 100) this.e('ready', { p });
  }
  heat(p, a) {
    if (p.fire > 0) return;
    p.heat = clamp(p.heat + a, 0, 100);
    if (p.heat >= 100) { p.heat = 0; p.fire = 16; this.e('fire', { p }); }
  }
  douse(p) { if (p.fire > 0) { p.fire = 0; this.e('douse', { p }); } }

  /* ---------- starting and stopping ---------- */
  spots(t) {
    /* where the offense spreads out: [distance from the rim, side to side] */
    return this.mode === 3 ? { h: [9.7, 0], o: [[5.9, -5.5], [5, 5.9], [1.8, -2.8]] } : { h: [9.9, 0], o: [[6.6, -5.4], [6.6, 5.4], [.9, -7.1], [.9, 7.1], [2, 2.9]] };
  }
  setSpots(t, h) {
    const S = this.spots(t), side = this.r.chance(.5) ? 1 : -1, big = p => p.n.str + p.n.dnk * .6 - p.n.sho * 1.5;
    const list = this.S[t].filter(p => p !== h).sort((a, b) => big(a) - big(b));                // shooters outside, bigs inside
    const use = this.mode === 3 ? (big(list[1]) > .35 ? [0, 2] : [0, 1]) : big(list[3]) > .35 ? [0, 1, 2, 4] : [0, 1, 2, 3];
    list.forEach((p, i) => { const o = S.o[use[i]]; p.ai.spot = [o[0], o[1] * side]; p.ai.task = null; });
    h.ai.spot = S.h;
  }
  handler(t) { return this.S[t].slice().sort((a, b) => b.n.drb + b.n.pas - a.n.drb - a.n.pas)[0]; }
  checkBall(t, h) {
    h = h || this.handler(t);
    this.poss = t; this.since = 0; this.ph = 'check'; this.pt = 0; this.grace = 1;
    this.setSpots(t, h);
    for (const p of this.S[t]) { const s = this.spot(t, p.ai.spot[0], p.ai.spot[1]); this.put(p, s.x, s.z); p.f = t ? Math.PI : 0; }
    for (const p of this.S[1 - t]) {
      const m = this.P[p.man], hx = this.hoop(t), d = hyp(hx - m.x, m.z) || 1, g = Math.min(m === h ? 1.7 : 1.3, d * .6);
      this.put(p, m.x + (hx - m.x) / d * g, m.z - m.z / d * g); p.f = Math.atan2(m.z - p.z, m.x - p.x);
    }
    this.B = { k: 'held', p: h, x: h.x, y: 1, z: h.z, vx: 0, vy: 0, vz: 0, t: 0 };
    h.ai.hold = 0; this.pickCtrl(true); this.e('check', { t, p: h });
  }
  put(p, x, z) { p.x = x; p.z = z; p.y = 0; p.vx = p.vz = p.vy = 0; p.wx = p.wz = p.run = 0; p.oop = null; p.stuck = 0; this.set(p, 'free', 0); }

  /* ---------- who the person is playing as ---------- */
  pickCtrl(force) {
    if (this.user < 0) return;
    const b = this.B, u = this.user;
    if (b.k === 'held' && b.p && b.p.t === u) return this.setCtrl(b.p);
    if ((b.k === 'pass' || b.k === 'lob') && b.to.t === u) return this.setCtrl(b.to);
    if (force && b.k === 'held' && b.p) {                                      // on defense: whoever guards the ball
      const d = this.S[u].filter(p => !this.down(p)).sort((p, q) => this.guardCost(p, b.p) - this.guardCost(q, b.p))[0];
      if (d) this.setCtrl(d);
    }
  }
  guardCost(p, h) { return hyp(p.x - h.x, p.z - h.z) - (p.man === h.id ? 2 : 0); }
  setCtrl(p) { if (this.ctrl !== p.id) { this.ctrl = p.id; this.idle = 0; this.e('ctrl', { p }); } }
  me() { return this.ctrl < 0 ? null : this.P[this.ctrl]; }
  /* Everything the person can press */
  press(k, o) {
    const p = this.me(), b = this.B, I = this.inp;
    if (!p) return;
    if (k === 'power') return void this.power(p);
    if (this.ph === 'ft') { if (k === 'shoot' && this.ft && this.ft.p === p && p.st.k === 'free' && this.pt > .5) { this.startShot(p, { ft: 1 }); } return; }
    if (this.ph !== 'live') return;
    if (this.poss === p.t && b.k !== 'loose' && b.k !== 'shot') {
      if (b.k === 'lob' && b.to === p) { if (k === 'shoot' || k === 'lob') this.tap(b); return; }
      if (!this.holds(p) || p.st.k !== 'free' && !(p.st.k === 'catch' || p.st.k === 'move' && p.st.t > p.st.d * (k === 'move' ? .72 : .5))) { if (k === 'move' && this.holds(p) && p.st.k === 'move') p.next = o || 'tap'; return; }
      if (k === 'shoot') this.shootKey(p);
      else if (k === 'pass') { const q = this.passTarget(p, I.x, I.z, I.m); if (q) this.passTo(p, q); }
      else if (k === 'lob') { const q = this.lobTarget(p); if (q) this.lob(p, q); else this.e('nolob', { p }); }
      else if (k === 'move') this.flick(p, o || 'tap');
      else if (k === 'screen') this.callScreen(p);
    } else {
      if (k === 'shoot') this.jump(p);
      else if (k === 'move') this.steal(p);
      else if (k === 'pass') this.swap();
      else if (k === 'lob') this.swap();
    }
  }
  lift(k) { const p = this.me(); if (p && k === 'shoot' && p.st.k === 'shoot' && !p.st.rel) { if (p.st.t < .1 && !p.st.ft) this.fake(p); else this.release(p); } }
  swap() {
    const b = this.B, x = b.p ? b.p.x : b.x, z = b.p ? b.p.z : b.z, me = this.me();
    const L = this.S[this.user].filter(p => p !== me && !this.down(p)).sort((p, q) => hyp(p.x - x, p.z - z) - hyp(q.x - x, q.z - z));
    if (L[0]) this.setCtrl(L[0]);
  }
  drive(dt) {
    const p = this.me(); if (!p) return;
    const I = this.inp;
    this.idle = I.m > .08 ? 0 : this.idle + dt;
    if (this.poss !== p.t && this.idle > .3 && this.ph === 'live' || p.oop || this.ph === 'dead' || !this.holds(p) && this.B.k !== 'pass' && this.poss === p.t) {
      if (I.m > .08 && !p.oop) { this.steer(p); return; }
      BP.AI.think(this, p, dt, true); return;                                  // let go of the stick and your man still plays defense
    }
    this.steer(p);
    /* a little help staying in front of the ball */
    if (this.poss !== p.t && this.B.k === 'held' && I.m > .08) {
      const h = this.B.p, d = hyp(h.x - p.x, h.z - p.z);
      if (d < 2.6 && p.wx * h.vx + p.wz * h.vz > 0) { const k = .22 + .2 * this.q(p, 'diq'), v = hyp(h.vx, h.vz) || 1; p.wx = lerp(p.wx, h.vx / v, k); p.wz = lerp(p.wz, h.vz / v, k); }
    }
  }
  steer(p) { const I = this.inp; p.wx = I.x; p.wz = I.z; p.run = I.m < .08 ? 0 : I.sprint && p.stam > .03 ? 1.13 : lerp(.36, .87, clamp(I.m)); }

  /* ---------- one tick, a sixtieth of a second ---------- */
  step() {
    const dt = K.DT;
    this.t += dt; this.pt += dt; this.since += dt; this.grace = Math.max(0, this.grace - dt);
    BP.mods(this);
    for (const p of this.P) this.tickMeters(p, dt);
    if (this.ph === 'check' && this.pt > .7) { this.ph = 'live'; this.pt = 0; this.e('live', {}); }
    else if (this.ph === 'dead' && this.pt > .95) this.inbound();
    else if (this.ph === 'call' && this.pt > this.callT) { const f = this.after; this.after = null; f(); }
    else if (this.ph === 'ft') this.freeThrow(dt);
    const live = this.ph === 'live' || this.ph === 'dead';
    if (live) for (const p of this.P) if (p.id === this.ctrl) this.drive(dt); else BP.AI.think(this, p, dt);
    else for (const p of this.P) { p.wx = p.wz = p.run = 0; }
    for (const p of this.P) { this.tick(p, dt * p.ts); this.move(p, dt * p.ts); }
    this.collide(dt);
    this.ball(dt);
    if (this.ph === 'live') this.ref.step(dt);
    this.ref.walk(dt);
  }
  tickMeters(p, dt) {
    const s = hyp(p.vx, p.vz), M = p.M;
    if (this.ph === 'live') {
      this.charge(p, dt * .75);
      if (p.heat > 0) p.heat = Math.max(0, p.heat - dt * .7);
      if (p.fire > 0) { p.fire -= dt; if (p.fire <= 0) { p.fire = 0; this.e('douse', { p, end: 1 }); } }
      if (p.on) { p.on.t += dt; if (p.on.t >= p.on.d) this.powerOff(p); }
    }
    if (M.free) p.stam = Math.min(1, p.stam + dt * .4);
    else p.stam = clamp(p.stam + dt * (s > this.top(p) * .8 && p.run > .9 ? -(p.run > 1.05 ? .15 : .085) * clamp(p.kg / 100, .8, 1.35) : s < 1 ? .22 : .13));
    p.sc = Math.max(0, p.sc - dt); p.stuck = Math.max(0, p.stuck - dt * p.ts);
    p.comboT -= dt; if (p.comboT <= 0) p.combo = 0;
  }
  /* what each body is in the middle of doing */
  tick(p, dt) {
    const s = p.st; s.t += dt;
    switch (s.k) {
      case 'free': return;
      case 'move': if (s.t >= s.d) { this.set(p, 'free', 0); if (p.next) { const n = p.next; p.next = null; if (this.holds(p) && this.ph === 'live') this.flick(p, n); } } return;
      case 'shoot': return this.tickShot(p, dt);
      case 'fin': return this.tickFinish(p, dt);
      case 'jump': {
        p.vy -= K.G * dt; p.y += p.vy * dt;
        if (s.swoop && s.t < .7) { const k = Math.min(1, dt * 7), b = this.B; p.x += (clamp(s.swoop.x, -K.L, K.L) - p.x) * k; p.z += (s.swoop.z - p.z) * k; p.y = Math.max(p.y, Math.min(1.7, s.t * 6)); p.vy = Math.max(p.vy, 0); }
        if (p.y <= 0) { p.y = 0; p.vy = 0; p.vx *= .4; p.vz *= .4; this.set(p, 'free', 0); }
        return;
      }
      case 'fall': case 'shoved': case 'stum':
        if (p.y > 0) { p.vy -= K.G * dt; p.y = Math.max(0, p.y + p.vy * dt); }
        if (s.t >= s.d) { p.y = 0; this.set(p, 'free', 0); }
        return;
      case 'steal':
        if (!s.hit && s.t >= .1) { s.hit = 1; this.stealTry(p); }
        if (p.st === s && s.t >= s.d) this.set(p, 'free', 0);
        return;
      default: if (s.t >= s.d) this.set(p, 'free', 0);
    }
  }
  move(p, dt) {
    const s = p.st, M = p.M, b = this.B, has = this.holds(p);
    if (s.k === 'fin') return;
    let tx = 0, tz = 0, a = (15 + 19 * this.q(p, 'acc')) * M.acc;
    if (s.k === 'free' || s.k === 'catch' || s.k === 'pass' || s.k === 'fake') {
      if (p.burst > 0) p.burst -= dt; let v = this.top(p) * p.run * (has ? .87 + .1 * this.q(p, 'drb') + (p.burst > 0 ? .2 : 0) : 1); if (has && p.burst > 0) a *= 1.6;
      if (p.run > 1.05) a *= 1.3;                                               // turbo: quicker off the mark too
      if (s.k === 'pass' || s.k === 'catch') v *= .7; if (s.k === 'fake') v *= .25;
      if (p.stuck > 0) v *= .12;
      if (!has && this.poss !== p.t && b.k === 'held' && p.run > .9 && p.man === b.p?.id) v *= 1 + .05 * this.q(p, 'diq');   // locked in on his man
      tx = p.wx * v; tz = p.wz * v;
    } else if (s.k === 'move') {
      const u = 1 - .55 * s.t / s.d; p.vx = s.vx * u; p.vz = s.vz * u; a = 0;
    } else if (s.k === 'jump') a = s.swoop ? 0 : 3;
    else if (s.k === 'shoot') a = s.fade ? 3.5 : 12;
    else if (s.k === 'steal') a = 9;
    else if (s.k === 'fall' || s.k === 'shoved') a = 7;
    else a = 26;
    if (a) {
      const dx = tx - p.vx, dz = tz - p.vz, d = hyp(dx, dz), m = a * dt * (tx * p.vx + tz * p.vz < 0 ? 1.5 : 1);
      if (d <= m) { p.vx = tx; p.vz = tz; } else { p.vx += dx / d * m; p.vz += dz / d * m; }
    }
    p.x = clamp(p.x + p.vx * dt, -K.L - .35, K.L + .35); p.z = clamp(p.z + p.vz * dt, -K.W - .25, K.W + .25);
    /* which way he faces */
    let f = p.f; const v = hyp(p.vx, p.vz);
    if (s.k === 'shoot') f = Math.atan2(-p.z, this.hoop(p.t) - p.x);
    else if (s.k === 'free' || s.k === 'catch' || s.k === 'scr' || s.k === 'jump') {
      const d = this.poss !== p.t, bx = b.p ? b.p.x : b.x, bz = b.p ? b.p.z : b.z;
      if (has) f = v > 1.2 ? Math.atan2(p.vz, p.vx) : Math.atan2(-p.z, this.hoop(p.t) - p.x);
      else if (d && b.k === 'held' && v < 6.2) { const m = this.P[p.man], q = hyp(bx - p.x, bz - p.z) < 4 ? b.p : m; f = Math.atan2(q.z - p.z, q.x - p.x); }
      else if (v > 2.2) f = Math.atan2(p.vz, p.vx); else f = Math.atan2(bz - p.z, bx - p.x);
    } else return;
    p.f = wrap(p.f + clamp(wrap(f - p.f), -11 * dt, 11 * dt));
  }

  /* ---------- bodies ---------- */
  mass(p) { return p.kg * (.78 + .44 * this.q(p, 'str')) * p.M.mass; }
  /* how much a man out-muscles another: strength plus the pounds behind it. About -1 to 1 */
  push(a, b) { return .6 * (this.q(a, 'str') - this.q(b, 'str')) + clamp((a.kg - b.kg) / 130, -.4, .4); }
  collide(dt) {
    const P = this.P;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j], dx = b.x - a.x, dz = b.z - a.z, d = hyp(dx, dz) || .01;
      const R = a.rad * a.M.size + b.rad * b.M.size;
      if (d < R + .7 && a.t !== b.t) this.auras(a, b, dx / d, dz / d, d);
      if (d >= R || Math.abs(a.y - b.y) > 1.1 || a.st.k === 'fin' || b.st.k === 'fin' || a.st.k === 'fall' || b.st.k === 'fall' || a.M.ghost || b.M.ghost) continue;
      const nx = dx / d, nz = dz / d, wa = a.st.k === 'stone' || a.st.k === 'shoot' && a.y > .05 ? 1e5 : this.mass(a) * (a.st.k === 'scr' ? 3 : 1), wb = b.st.k === 'stone' || b.st.k === 'shoot' && b.y > .05 ? 1e5 : this.mass(b) * (b.st.k === 'scr' ? 3 : 1);
      const o = R - d, ka = wb / (wa + wb), rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      a.x -= nx * o * ka; a.z -= nz * o * ka; b.x += nx * o * (1 - ka); b.z += nz * o * (1 - ka);
      if (rel > 0) {
        a.vx -= nx * rel * ka * .85; a.vz -= nz * rel * ka * .85; b.vx += nx * rel * (1 - ka) * .85; b.vz += nz * rel * (1 - ka) * .85;
        if (a.t !== b.t) { this.contact(a, b, nx, nz, rel); this.contact(b, a, -nx, -nz, rel); }
      }
    }
  }
  /* a pair can only bump once every so often */
  once(a, b, k, s) { const id = a.id + k + b.id, t = this.cd.get(id) || 0; if (this.t < t) return false; this.cd.set(id, this.t + s); return true; }
  /* a runs into b */
  contact(a, b, nx, nz, rel) {
    if (this.ph !== 'live') return;
    const hb = this.holds(a);
    if (b.st.k === 'stone' && !this.down(a) && this.once(a, b, 'st', .5)) { this.knock(a, -nx, -nz, 5, rel > 3 ? 'fall' : 'stum'); this.e('stone', { p: b, q: a }); this.charge(b, 6); return; }
    if (b.st.k === 'scr' && this.poss === b.t && a.t !== b.t && this.once(a, b, 'sc', 1)) {
      const q = this.q(b, 'scr') - .45 * this.q(a, 'str') - .3 * this.q(a, 'diq');
      a.stuck = clamp(.35 + .65 * q, .12, 1); this.e('screen', { p: b, q: a, hit: a.stuck }); this.charge(b, 8);
      if (q > .55 && rel > 4) this.knock(a, -nx, -nz, 2.4, 'stum');
      this.ref.see('screen', b, a, clamp(.12 + .25 * (1 - this.q(b, 'scr')) + (hyp(b.vx, b.vz) > .8 ? .4 : 0)));
      return;
    }
    if (hb && rel > 3.6 && this.once(a, b, 'ch', 1.2)) {
      const set = hyp(b.vx, b.vz) < 1.1 && Math.cos(Math.atan2(-nz, -nx) - b.f) > .5, dm = this.push(a, b);
      if (set) this.ref.see('charge', a, b, clamp(.2 + (rel - 3.6) * .12 + dm * .3)); else this.ref.see('bump', b, a, clamp(.08 + (rel - 3.6) * .07 - dm * .1));
      if (dm > .28 && rel > 4.4 && !b.M.root) { this.knock(b, nx, nz, 2.6, 'stum'); this.e('bump', { p: a, q: b }); } else this.e('body', { p: a, q: b });
    }
  }
  /* powers that hurt to stand next to */
  auras(a, b, nx, nz, d) {
    for (const [p, q, x, z] of [[a, b, nx, nz], [b, a, -nx, -nz]]) {
      if (!p.on || this.down(q) || q.st.k === 'fin' && q.y > .6 || q.M.root && !this.has(p, 'big')) continue;
      const v = hyp(p.vx, p.vz), id = p.on.id;
      if (id === 'big' && (v > 1.5 && d < 1.25 || d < .95) && this.once(p, q, 'big', .9)) { this.knock(q, x, z, 7, 'fall'); this.e('shove', { p, q }); this.charge(p, 0); }
      else if (id === 'twist' && d < 1.5 && this.once(p, q, 'tw', .9)) { this.knock(q, x * .5 - z, z * .5 + x, 7.5, 'fall', 2.2); this.e('shove', { p, q, wind: 1 }); }
      else if (id === 'red' && v > 5 && d < 1.05 && this.once(p, q, 'rd', .9)) { this.knock(q, x, z, 3.5, 'stum'); this.e('spun', { p, q }); }
      if (q.on && q.on.id === 'flop' && d < 1 && (hyp(p.vx - q.vx, p.vz - q.vz) > 2.2 || p.st.k === 'steal') && this.ph === 'live') this.flop(q, p, x, z);
    }
  }
  knock(p, nx, nz, v, k = 'stum', up = 0) {
    if (p.M.root && k !== 'flop') return;
    const had = this.holds(p) && !p.M.shield; v *= clamp(Math.pow(100 / p.kg, .75), .7, 1.25);                    // heavy men don't fly as far
    p.vx = nx * v; p.vz = nz * v; p.oop = null;
    if (k !== 'stum') { p.vy = up || 2; p.y = Math.max(p.y, .02); }
    this.set(p, k, k === 'stum' ? .75 : 1.55, { a: Math.atan2(-nz, -nx) });
    if (had) this.drop(p, nx * 2.5, nz * 2.5);
  }
  drop(p, vx, vz) {
    this.B = { k: 'loose', p: null, x: p.x + vx * .15, y: 1.1 + p.y, z: p.z + vz * .15, vx, vy: 3, vz, t: 0, last: p };
    p.ai.hold = 0; this.e('loose', { p });
  }

  /* ---------- ball handling ---------- */
  gain(p, how) {
    const b = this.B, turn = this.poss !== p.t;
    this.B = { k: 'held', p, x: p.x, y: 1, z: p.z, vx: 0, vy: 0, vz: 0, t: 0, how };
    p.ai.hold = 0; p.ai.th = .12; p.caught = this.t; p.oop = null; p.combo = 0;
    if (turn) {
      this.poss = p.t; this.since = 0; this.setSpots(p.t, p); this.e('turn', { t: p.t });
      for (const q of this.P) { q.ai.task = null; if (q.st.k === 'scr') this.set(q, 'free', 0); }
      this.pickCtrl(true);
    } else this.pickCtrl(this.user !== p.t && this.user >= 0 && hyp(this.me().x - p.x, this.me().z - p.z) > 3.2);
  }
  /* the dribble stick. left and right cross over, up hesitates and goes, down steps back, a circle spins, a tap goes between the legs */
  flick(p, dir) {
    const s = dirOf(p.t), side = dir === 'left' || dir === 'spinL' ? -1 : 1;                       // right on the screen is +z going up the floor
    if (dir === 'up') return this.trick(p, s, 0, 1, 'hesi'); if (dir === 'down') return this.trick(p, -s, 0, 1, 'step'); if (dir === 'tap') return this.trick(p, 0, 0, 0, 'tween');
    return this.trick(p, 0, side * s, 1, dir.startsWith('spin') ? 'spin' : side === p.hand ? 'inout' : 'cross');
  }
  trick(p, x, z, m = 1, pick) {
    if (p.st.k !== 'free' && p.st.k !== 'catch' && p.st.k !== 'move') return;
    const hx = this.hoop(p.t) - p.x, hz = -p.z, hl = hyp(hx, hz) || 1, fx = hx / hl, fz = hz / hl;
    const go = x * fx + z * fz, side = x * -fz + z * fx;                      // toward the rim, and sideways
    const blink = this.has(p, 'blink'), dr = this.q(p, 'drb'), spd = this.top(p);
    let name, vx, vz, d;
    if (blink) {
      if (m < .2) { x = fx; z = fz; }
      const l = hyp(x, z) || 1, D = 3.3, x0 = p.x, z0 = p.z; x /= l; z /= l;
      p.x = clamp(p.x + x * D, -K.L, K.L); p.z = clamp(p.z + z * D, -K.W, K.W);
      p.vx = x * spd * .6; p.vz = z * spd * .6; p.f = Math.atan2(z, x);
      this.set(p, 'move', .16, { m: 'blink', vx: p.vx, vz: p.vz, s: 1 }); this.e('blink', { p, x0, z0 });
      for (const q of this.S[1 - p.t]) if (hyp(q.x - x0, q.z - z0) < 2.6) q.stuck = Math.max(q.stuck, .5);
      this.style(p, 6); return;
    }
    const v0 = hyp(p.vx, p.vz), I = p.id === this.ctrl ? this.inp : null, lx = I && I.m > .2 ? I.x : 0, lz = I && I.m > .2 ? I.z : 0;
    if (pick === 'tween' || !pick && m < .25) { name = 'tween'; vx = p.vx * .35 + lx * 1.4; vz = p.vz * .35 + lz * 1.4; d = .30; p.hand = -p.hand; }
    else if (pick === 'hesi') { name = 'hesi'; const gx = lx || fx, gz = lx || lz ? lz : fz, l = hyp(gx, gz) || 1; vx = gx / l * 2.2; vz = gz / l * 2.2; d = .26; p.burst = .75; }
    else if (pick === 'step') { name = 'step'; vx = -fx * 7.6 + lx * 1.2; vz = -fz * 7.6 + lz * 1.2; d = .34; }
    else if (pick === 'spin') { name = 'spin'; const w = side > 0 ? 1 : -1; vx = (fx * .62 - fz * w * .72) * spd * .95; vz = (fz * .62 + fx * w * .72) * spd * .95; d = .42; p.hand = w; }
    else if (pick) { name = pick; const w = side > 0 ? 1 : -1, go2 = clamp(.30 + (lx * fx + lz * fz) * .5, -.2, .8); vx = (-fz * w * .95 + fx * go2) * (6.2 + 2.2 * dr); vz = (fx * w * .95 + fz * go2) * (6.2 + 2.2 * dr); d = name === 'inout' ? .32 : .27; p.hand = w; }
    else if (!pick && go < -.55) { name = 'step'; vx = -fx * 7.4; vz = -fz * 7.4; d = .34; }
    else if (go > .72) { name = 'spin'; const w = p.hand; vx = (fx * .8 - fz * w * .6) * spd * .95; vz = (fz * .8 + fx * w * .6) * spd * .95; d = .44; p.hand = -p.hand; }
    else {
      const w = side > 0 ? 1 : -1; name = w === p.hand ? 'btb' : 'cross';
      vx = (-fz * w * .92 + fx * .38) * (6 + 2.4 * dr); vz = (fx * w * .92 + fz * .38) * (6 + 2.4 * dr); d = name === 'btb' ? .32 : .28;
      if (name === 'cross') p.hand = w;
    }
    p.combo++; p.comboT = 1.6; p.stam = Math.max(0, p.stam - .05);
    this.set(p, 'move', d, { m: name, vx, vz, s: name === 'spin' ? (side > 0 ? -1 : 1) : p.hand });
    this.style(p, 2.5 + Math.min(4, p.combo));
    /* does the defender bite? */
    const D = this.near(p.x, p.z, 1 - p.t), q = D.p;
    let got = 0;
    if (q && D.d < 2.4 && !this.down(q) && !q.M.root) {
      const off = .62 * dr + .2 * this.q(p, 'acc') + .18 * this.q(p, 'oiq'), def = .55 * this.q(q, 'diq') + .25 * this.q(q, 'acc') + .2 * this.q(q, 'stl');
      const v = off - .82 * def + this.r.r(-.42, .34) + Math.min(.15, p.combo * .035) + (q.st.k === 'steal' ? .45 : 0) + (D.d > 1.9 ? -.15 : 0) + (p.stam < .15 ? -.25 : 0);
      if (this.has(p, 'cross')) got = 3; else got = v > .62 ? 3 : v > .4 ? 2 : v > .1 ? 1 : 0;
      if (got) p.burst = Math.max(p.burst || 0, .5); if (got === 3) { this.knock(q, -Math.cos(p.f) * .3, -Math.sin(p.f) * .3, 1.4, 'fall'); p.ss.ank++; this.charge(p, 18); this.e('ankle', { p, q }); }
      else if (got === 2) { this.set(q, 'stum', .62, { a: q.f }); this.charge(p, 8); this.e('shook', { p, q }); }
      else if (got) q.stuck = Math.max(q.stuck, .34);
    }
    this.e('trick', { p, m: name, got, n: p.combo });
  }
  style(p, a) { this.charge(p, a); }
  fake(p) {
    this.set(p, 'fake', .34); this.e('fake', { p });
    for (const q of this.S[1 - p.t]) if (q.id !== this.ctrl && q.st.k === 'free' && hyp(q.x - p.x, q.z - p.z) < 2.3 && this.r.chance(.62 - .5 * this.q(q, 'diq'))) this.jump(q);
  }
  passTarget(p, x, z, m) {
    let best = null, bv = -9;
    for (const q of this.S[p.t]) {
      if (q === p || this.down(q)) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz) || 1;
      const v = m > .25 ? (dx * x + dz * z) / d / (hyp(x, z) || 1) * 2 - d * .02 : this.open(q) - this.hd(q) * .06 - Math.abs(d - 5) * .04;
      if (v > bv) { bv = v; best = q; }
    }
    return best;
  }
  passTo(p, q, free) {
    if (!this.holds(p) || q === p) return;
    const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz) || 1, pas = this.q(p, 'pas');
    if (this.has(p, 'portal') && !free) {
      this.set(p, 'pass', .24, { a: Math.atan2(dz, dx), m: 'nolook' }); this.e('portal', { p, q });
      q.from = p; q.fromT = this.t; this.gain(q, 'pass'); this.set(q, 'catch', .1); this.style(p, 3); return;
    }
    const T = d / (12.5 + 7.5 * pas) + .05;
    const m = free ? 'over' : Math.cos(Math.atan2(dz, dx) - p.f) < -.2 ? 'behind' : pas > .85 && this.r.chance(.4) ? 'nolook' : d > 8 ? 'over' : 'chest';
    this.set(p, 'pass', .26, { a: Math.atan2(dz, dx), m });
    const b = this.B = { k: 'pass', p: null, by: p, to: q, t: 0, T, x: p.x, y: 1.3, z: p.z, x0: p.x, y0: 1.35, z0: p.z, vx: 0, vy: 0, vz: 0, arc: d > 8 ? .9 : .12, free };
    if (!free) {
      for (const o of this.S[1 - p.t]) {
        if (this.down(o) || o.st.k === 'fin') continue;
        const u = clamp(((o.x - p.x) * dx + (o.z - p.z) * dz) / (d * d), .08, 1), tm = u * T;
        const gap = hyp(p.x + dx * u - o.x - o.vx * tm, p.z + dz * u - o.z - o.vz * tm), R = .42 + .5 * this.q(o, 'stl') + (o.ht - 1.98) * .5 + o.M.reach * .8;
        if (gap > R || u < .12) continue;
        const c = (.08 + .46 * this.q(o, 'stl') + .16 * this.q(o, 'diq')) * (1 - .62 * pas) * (1.15 - .6 * gap / R) * (o.st.k === 'steal' ? 1.8 : 1) + (o.M.reach ? .3 : 0);
        if (this.r.chance(c)) { b.cut = { o, u }; break; }
      }
    }
    q.ai.task = null; this.e('pass', { p, q, m }); this.pickCtrl();
  }

  /* ---------- alley-oops ---------- */
  lobPlan(p, q) {
    if (q === p || this.down(q) || q.st.k === 'stone' || q.st.k !== 'free' && q.st.k !== 'scr') return null;
    const d = this.hd(p), dq = this.hd(q), r0 = 1.35 + 1 * this.q(q, 'ver') + (q.M.fly ? 5 : 0), J = .46 + (q.M.fly ? .25 : 0);
    const run = Math.max(0, dq - r0) / (this.top(q) * 1.08) + (dq > r0 ? .16 : 0), T = .74 + .046 * d, need = run + J;
    if (need > T + .75 || dq > 12.2) return null;
    const pas = this.q(p, 'pas'), oop = this.q(q, 'oop'), rim = this.near(this.hoop(p.t), 0, 1 - p.t);
    const v = .32 + .33 * oop + .33 * pas - Math.max(0, d - 6) * .09 * (1.06 - pas) - (rim.d < 1.6 ? .2 * this.q(rim.p, 'blk') : 0) - Math.max(0, need - T) * .25;
    return { q, T: Math.max(T, need), J, r0, v: clamp(v, .05, .97), d };
  }
  lobTarget(p) { let b = null; for (const q of this.S[p.t]) { const l = this.lobPlan(p, q); if (l && (!b || l.v > b.v)) b = l; } return b ? b.q : null; }
  lob(p, q) {
    const L = this.lobPlan(p, q);
    if (!L || !this.holds(p)) return;
    const hx = this.hoop(p.t), a = Math.atan2(q.z, q.x - hx), half = this.hd(p) >= K.HX - .7;       // thrown from half court or deeper
    const por = this.has(p, 'portal');
    this.set(p, 'pass', .36, { a: Math.atan2(-p.z, hx - p.x), m: 'lob' });
    this.B = { k: 'lob', p: null, by: p, to: q, t: 0, T: por ? Math.min(L.T, L.T) : L.T, J: L.J, x: p.x, y: 2.2, z: p.z, x0: p.x, y0: 2.2, z0: p.z, x1: hx + Math.cos(a) * .5, z1: Math.sin(a) * .5, y1: 3.4, v: por ? .98 : L.v,
      val: half ? 2 : 1, half, por, tap: null, vx: 0, vy: 0, vz: 0, win: .06 + .035 * this.q(q, 'oop') };
    q.oop = { r0: L.r0, a }; q.ai.task = null; if (q.st.k === 'scr') this.set(q, 'free', 0);
    this.e('lob', { p, q, half, por }); this.pickCtrl();
  }
  tap(b) { if (b.tap === null) { b.tap = b.t - (b.T - .1); this.e('tap', { p: b.to, good: Math.abs(b.tap) <= b.win }); } }

  /* ---------- screens ---------- */
  callScreen(p) {
    if (this.has(p, 'stone')) {
      let n = 0;
      for (const q of this.S[p.t]) if (q !== p && !this.down(q) && q.st.k !== 'stone') { q.ai.task = { k: 'stone', t: 0 }; n++; }
      if (n) this.e('callscreen', { p, stone: 1 }); return;
    }
    if (this.S[p.t].some(q => q.ai.task && q.ai.task.k === 'screen')) return;
    const D = this.near(p.x, p.z, 1 - p.t).p; let b = null, m = 1e9;
    for (const q of this.S[p.t]) { if (q === p || this.down(q) || q.st.k !== 'free') continue; const c = hyp(q.x - D.x, q.z - D.z) - 5 * this.q(q, 'scr'); if (c < m) { m = c; b = q; } }
    if (b) { b.ai.task = { k: 'screen', t: 0, on: D.id }; this.e('callscreen', { p, q: b }); }
  }

  /* ---------- defense ---------- */
  jump(p) {
    if (p.st.k !== 'free' && p.st.k !== 'steal' || p.y > 0) return;
    const jh = (.4 + .52 * this.q(p, 'ver')) * p.M.jump, b = this.B, s = this.set(p, 'jump', 1.4);
    p.vy = Math.sqrt(2 * K.G * jh); p.vx *= .75; p.vz *= .75; p.stam = Math.max(0, p.stam - .035);
    if (p.M.fly) {
      const T = b.k === 'held' ? b.p : b.k === 'shot' || b.k === 'lob' ? { x: lerp(b.x, b.x1, .3), z: lerp(b.z, b.z1, .3) } : b;
      if (T && hyp(T.x - p.x, T.z - p.z) < 10) s.swoop = T;
    }
    if (hyp(p.wx, p.wz) > .3) { p.vx += p.wx * 1.2; p.vz += p.wz * 1.2; }
    this.e('jump', { p, swoop: !!s.swoop });
  }
  steal(p) {
    if (p.st.k !== 'free' || p.sc > 0) return;
    const b = this.B;
    if (this.has(p, 'guard')) {
      const n = this.near(p.x, p.z, 1 - p.t);
      if (n.d < 1.9 && !this.down(n.p)) { const x = (n.p.x - p.x) / n.d, z = (n.p.z - p.z) / n.d; this.knock(n.p, x, z, 6.5, 'fall'); this.set(p, 'steal', .4, { hit: 1, shove: 1, a: Math.atan2(z, x) }); p.sc = .5; this.e('shove', { p, q: n.p }); return; }
    }
    if (this.has(p, 'theft')) return this.theft(p);
    const T = b.p || b, a = Math.atan2(T.z - p.z, T.x - p.x);
    p.f = a; p.sc = .62; p.stam = Math.max(0, p.stam - .03);
    p.vx += Math.cos(a) * 2.4; p.vz += Math.sin(a) * 2.4;
    this.set(p, 'steal', .4, { a }); this.e('reach', { p });
  }
  stealTry(p) {
    const b = this.B, st = this.q(p, 'stl');
    if (b.k !== 'held' || b.p.t === p.t || this.grace > 0) {
      if ((b.k === 'pass' && !b.free || b.k === 'loose') && hyp(b.x - p.x, b.z - p.z) < 1.1 + .4 * st + p.M.reach && this.r.chance(.3 + .45 * st)) this.take(p, b.by || b.last);
      return;
    }
    const h = b.p, dx = h.x - p.x, dz = h.z - p.z, d = hyp(dx, dz), R = 1.12 + .3 * st + p.M.reach;
    if (d > R || h.y > .5) return;
    const x = dx / (d || 1), z = dz / (d || 1);
    if (h.M.shield) { this.e('shield', { p: h, q: p }); this.knock(p, -x, -z, 4, 'stum'); return; }
    if (h.on && h.on.id === 'big' && this.hd(h) < K.ARC) { this.knock(p, -x, -z, 9, 'fall', 3.4); this.e('bounce', { p: h, q: p }); return; }
    if (this.has(h, 'twist') || h.st.m === 'blink' || h.M.ghost) return;
    const m = h.st.k === 'move' ? h.st.m : '', ex = m === 'cross' ? .1 : m === 'spin' ? -.3 : m === 'btb' ? .02 : m ? .05 : h.st.k === 'shoot' && !h.st.ft ? .16 : hyp(h.vx, h.vz) > 5 ? .06 : 0;
    const back = Math.cos(Math.atan2(-dz, -dx) - h.f) < -.2;
    let c = .13 + .36 * st + .1 * this.q(p, 'diq') - .3 * this.q(h, 'drb') - .08 * this.q(h, 'str') + ex + clamp((h.ht - p.ht) * .16, -.03, .05) + (back ? .08 : 0) + (p.M.reach ? .3 : 0) + (h.stam < .2 ? .08 : 0);
    if (this.user >= 0) c *= this.cpu(p) ? [.45, .75, 1, 1.2][this.lv.def] : [1.45, 1.2, 1, .85][this.lv.def];
    if (this.r.chance(clamp(c, .03, .85))) return this.take(p, h);
    p.sc = .85; p.stuck = Math.max(p.stuck, .28);
    this.ref.see('reach', p, h, clamp(.16 + .32 * (1 - this.q(p, 'diq')) + (h.st.k === 'shoot' ? .3 : 0) + this.r.r(0, .3)));
  }
  take(p, h) {
    if (h) { h.ai.hold = 0; this.douse(h); this.heat(h, -25); if (h.st.k !== 'fin') h.stuck = Math.max(h.stuck, .3); if (h.st.k === 'shoot' || h.st.k === 'move') this.set(h, 'free', 0); }
    p.ss.stl++; this.charge(p, 18); this.heat(p, 12); this.e('steal', { p, q: h });
    this.gain(p, 'steal'); this.set(p, 'free', 0);
  }
  theft(p) {
    const b = this.B, h = b.k === 'held' ? b.p : b.by || b.last, T = b.p || b;
    if (this.ph !== 'live' || b.k === 'shot' || h && h.t === p.t && b.k !== 'loose' || this.grace > 0) return;
    if (b.k === 'held' && h.M.shield) { this.e('shield', { p: h, q: p }); p.sc = .8; return; }
    const x0 = p.x, z0 = p.z, a = Math.atan2(T.z - p.z, T.x - p.x);
    p.x = clamp(T.x - Math.cos(a) * .7, -K.L, K.L); p.z = clamp(T.z - Math.sin(a) * .7, -K.W, K.W); p.f = a;
    this.e('theft', { p, q: h, x0, z0 }); this.take(p, h); this.powerOff(p);
  }

  /* ---------- jump shots ---------- */
  skill(p, d) {
    const s = this.q(p, 'sho'), range = p.c.look.range ? 60 : 5.2 + 5 * s;
    return clamp(s * (d > range ? Math.max(.1, 1 - (d - range) * .16) : 1) + (d < 4 ? .1 : 0), .04, 1.05);
  }
  /* 0 = wide open, 1 = smothered */
  contest(p) {
    let c = 1; const hx = this.hoop(p.t) - p.x, hz = -p.z, hl = hyp(hx, hz) || 1;
    for (const q of this.S[1 - p.t]) {
      if (this.down(q)) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz) || .01, R = 2.5 + q.M.blkR * .5;
      if (d > R) continue;
      const front = (dx * hx + dz * hz) / d / hl, up = q.st.k === 'jump' ? 1 : .6;
      const k = clamp(1 - (d - .65) / (R - .65)) * (front > 0 ? 1 : .5) * up * (.5 + .5 * Math.max(this.q(q, 'blk'), this.q(q, 'diq'))) * clamp(1 + (q.ht - p.ht) * 1.15, .55, 1.4);
      c *= 1 - clamp(k, 0, .95);
    }
    return 1 - c;
  }
  shootKey(p) { const f = this.canFinish(p); if (this.has(p, 'bolt') && this.hd(p) < 13) return this.finish(p, 'bolt'); if (f) this.finish(p, f); else this.startShot(p); }
  startShot(p, o = {}) {
    const d = this.hd(p), val = o.ft ? 1 : valueAt(p.t, p.x, p.z), hook = this.has(p, 'hook') && val === 1 && !o.ft;
    let T = (.68 - .15 * this.q(p, 'sho') + (d > 9 ? .05 : 0)) * (hook ? .95 : 1);
    if (this.has(p, 'pop') && this.t - p.caught < 1.3) T = .32; if (this.has(p, 'hood') && val === 1) T = .40; if (o.ft) T = .85;
    const mv = hyp(p.vx, p.vz), away = (p.vx * (this.hoop(p.t) - p.x) - p.vz * p.z) < -1.5;
    const s = this.set(p, 'shoot', T + .62, { T, rel: 0, ft: o.ft, val, hook, d0: d, mv: p.st.k === 'move' && p.st.m === 'step' ? 1 : mv, fade: away || mv > 5 });
    if (p.id !== this.ctrl || o.auto) s.at = T + this.r.n(this.cpu(p) ? [.092, .072, .060, .048][this.lv.sho] : .061);
    p.stam = Math.max(0, p.stam - .02); this.e('shoot', { p, val, hook });
    /* defenders get a hand up */
    for (const q of this.S[1 - p.t]) if (!o.ft && q.id !== this.ctrl && q.st.k === 'free' && hyp(q.x - p.x, q.z - p.z) < 2.6) q.ai.up = { p, at: this.t + T - .24 + (1 - this.q(q, 'diq')) * this.r.r(0, .26) + this.r.r(-.04, .07) + (this.cpu(q) ? [.13, .05, 0, -.02][this.lv.def] : 0) };
  }
  /* half the width of the green window, in seconds */
  green(p) {
    const s = p.st, M = p.M;
    const ez = p.t === this.user ? [1.6, 1.25, 1.04, .86][this.lv.win] : 1; if (s.ft) return (.03 + .03 * this.q(p, 'sho')) * ez;
    let g = (.0145 + .0335 * this.skill(p, s.d0)) * ez * (1 - .64 * this.contest(p) * M.con) * M.grn * (s.val > 1 ? M.arc : M.mid);
    if (s.mv > 4) g *= .84; if (p.stam < .25) g *= .82; if (p.fire > 0) g *= 1.6; if (s.hook) g *= 2.4;
    return clamp(g, .008, .14);
  }
  tickShot(p, dt) {
    const s = p.st, T = s.T, up = s.ft ? .1 : (.26 + .24 * this.q(p, 'ver')) * p.M.jump + (p.M.fly ? .7 : 0);
    const a = T * .42, b = T + .34; p.y = s.t > a && s.t < b ? up * Math.sin(Math.PI * (s.t - a) / (b - a)) : 0;
    if (!s.rel) { if (s.at !== undefined ? s.t >= s.at : s.t >= T + .2) this.release(p); }
    if (s.t >= s.d) { p.y = 0; this.set(p, 'free', 0); }
  }
  release(p) {
    const s = p.st; if (s.rel || !this.holds(p)) return;
    s.rel = s.t;
    const e = s.t - s.T, g = this.green(p), ae = Math.abs(e), c = s.ft ? 0 : this.contest(p) * p.M.con, S = this.skill(p, s.d0), grn = ae <= g;
    let made, grade = grn ? 'green' : ae <= g + .04 ? (e < 0 ? 'early' : 'late') : e < 0 ? 'vearly' : 'vlate';
    if (!s.ft && !grn && !p.M.nb) { const q = this.swat(p); if (q) return this.blocked(q, p); }
    if (grn) made = true;
    else if (p.M.brick) made = false;
    else if (p.fire > 0) made = true;
    else made = this.r.chance(ae <= g + .04 ? .2 + .42 * S * (1 - .75 * c) + (s.ft ? .15 : 0) : .03 + .16 * S * (1 - c));
    if (!s.ft) { p.ss.fga++; if (grn) { p.ss.grn++; this.charge(p, 8); } }
    this.e('release', { p, grade, val: s.val, d: s.d0, c });
    let foul = null;
    if (!s.ft) for (const q of this.S[1 - p.t]) if (q.st.k === 'jump' && hyp(q.x - p.x, q.z - p.z) < .8 && this.once(q, p, 'sf', 2)) { foul = this.ref.see('shot', q, p, clamp(.22 + .4 * (1 - this.q(q, 'diq')) + this.r.r(0, .25)), true); if (foul) break; }
    this.launch(p, { made, grade, val: s.val, ft: s.ft, hook: s.hook, foul, brick: p.M.brick && !grn });
  }
  launch(p, o) {
    const hx = this.hoop(p.t), y0 = p.y + p.ht * 1.27 * p.M.size, d = hyp(hx - p.x, p.z), G = K.G;
    const ap = Math.max(y0 + .5, o.lay ? 3.55 : 3.5 + .24 * d + (p.M.tall ? .6 : 0)), T = Math.sqrt(2 * (ap - y0) / G) + Math.sqrt(2 * (ap - K.HY) / G);
    let x1 = hx, z1 = 0;
    if (!o.made) {                                                          // off the iron, or nothing at all
      const bad = o.grade === 'vearly' || o.grade === 'vlate', far = o.brick ? .5 : bad ? this.r.r(.24, .5) : this.r.r(.19, .27), a = this.r.r(0, 6.283);
      x1 += Math.cos(a) * far; z1 += Math.sin(a) * far; o.air = far > .44 && !o.brick;
    }
    const f = Math.atan2(-p.z, hx - p.x);
    this.B = Object.assign({ k: 'shot', p: null, by: p, t: 0, T, x0: p.x + Math.cos(f) * .25, y0, z0: p.z + Math.sin(f) * .25, x1, z1, vy0: Math.sqrt(2 * G * (ap - y0)), x: p.x, y: y0, z: p.z, vx: 0, vy: 0, vz: 0, fire: p.fire > 0 }, o);
  }
  swat(p, wide = 0) {
    for (const q of this.S[1 - p.t]) {
      const d = hyp(q.x - p.x, q.z - p.z), blk = this.q(q, 'blk');
      if (q.M.dome && this.hd(p) < 5.2 && !this.down(q)) return q;
      if (q.st.k !== 'jump' || q.y < .1) continue;
      const R = .9 + .5 * blk + q.M.blkR + wide; if (d > R) continue;
      const hi = q.y + q.ht * 1.33 - p.y - p.ht * 1.28;
      if (this.r.chance((.14 + .6 * blk + .08 * this.q(q, 'diq')) * (1 - .45 * d / R) * clamp(.62 + hi * .8, .12, 1.2) + (q.M.fly || q.M.blkR > 1 ? .3 : 0))) return q;
    }
    return null;
  }
  blocked(q, p) {
    q.ss.blk++; this.charge(q, 22); this.heat(q, 15); this.douse(p); this.heat(p, -30);
    const s = this.hoop(p.t) > 0 ? -1 : 1, hard = this.r.chance(.5);
    this.B = { k: 'loose', p: null, x: p.x, y: p.y + p.ht * 1.25, z: p.z, vx: s * this.r.r(2, hard ? 9 : 5), vy: this.r.r(1, 4), vz: this.r.r(-4, 4), t: 0, last: p };
    if (p.st.k === 'fin') { p.st.done = 1; p.vy = 0; }
    this.e('block', { p: q, q: p, hard, dome: !!q.M.dome && q.st.k !== 'jump' });
    if (q.M.dome && q.st.k === 'free') { this.set(q, 'jump', 1); p && (q.vy = 4); q.y = .02; }
    if (this.has(q, 'fly')) this.charge(q, 0);
  }

  /* ---------- layups and dunks ---------- */
  canFinish(p) {
    const d = this.hd(p), dk = this.q(p, 'dnk'), hx = this.hoop(p.t), to = ((hx - p.x) * p.vx - p.z * p.vz) / (d || 1), fly = p.M.fly;
    if (d < 13.2 && fly) return 'dunk';
    const R = dk < .16 && !p.M.tall ? 0 : 1.35 + 2 * dk + (to > 3 ? .35 + 1.15 * dk * this.q(p, 'ver') : 0) + p.M.dnkR;
    if (d <= R && (to > .8 || d < 1.7 || this.has(p, 'big'))) return 'dunk';
    if (d < 3.4 && to > .9 || d < 1.5) return 'lay';
    return null;
  }
  finish(p, kind, o = {}) {
    const hx = this.hoop(p.t), d = this.hd(p), a = Math.atan2(p.z, p.x - hx), fly = p.M.fly, s0 = p.M.size;
    let D = kind === 'oop' ? o.J : kind === 'bolt' ? .3 : clamp(.44 + .065 * d, .46, .8) + (fly ? .045 * d : 0);
    const reach = p.ht * 1.33 * s0, y1 = Math.max(.22, K.HY + (kind === 'lay' ? -.15 : .16) - reach), off = kind === 'lay' ? .62 : .44;
    const L = ['tomahawk', 'power', 'windmill', 'reverse', 'cradle', 'spin360'], dk = this.q(p, 'dnk');
    const style = kind === 'lay' ? 'lay' : fly ? 'soar' : kind === 'oop' ? this.r.pick(['tomahawk', 'power', 'reverse']) : this.has(p, 'big') ? 'power' : this.r.pick(L.slice(0, dk > .9 ? 6 : dk > .7 ? 4 : 2));
    this.set(p, 'fin', D + .62, { kind, D, x0: p.x, z0: p.z, x1: hx + Math.cos(a) * off, z1: Math.sin(a) * off, y1, A: (kind === 'lay' ? .14 : .24 + .26 * this.q(p, 'ver')) + (fly ? .5 : 0), style, d0: d, val: o.val || (kind === 'bolt' || fly ? 1 : 1), half: o.half, by: o.by });
    p.vx = p.vz = 0; p.f = Math.atan2(-p.z, hx - p.x); p.stam = Math.max(0, p.stam - .04);
    this.e(kind === 'bolt' ? 'bolt' : 'takeoff', { p, kind, style, d });
    if (kind === 'bolt') for (const q of this.S[1 - p.t]) {
      const u = clamp(((q.x - p.x) * (hx - p.x) - (q.z - p.z) * p.z) / (d * d || 1)), g = hyp(p.x + (hx - p.x) * u - q.x, p.z - p.z * u - q.z);
      if (g < 1.3 && !this.down(q)) this.knock(q, this.r.r(-1, 1), this.r.r(-1, 1), 3, 'fall');
    }
    for (const q of this.S[1 - p.t]) {
      if (q.id === this.ctrl || q.st.k !== 'free') continue;
      const m = hyp(q.x - hx, q.z), n = hyp(q.x - p.x, q.z - p.z);
      if (Math.min(m, n) < 1.9 + .5 * this.q(q, 'blk') + q.M.blkR && this.r.chance(.3 + .6 * this.q(q, 'diq'))) q.ai.up = { p, at: this.t + Math.max(0, D * .74 - .3) + this.r.r(-.03, .16) * (1.3 - this.q(q, 'diq')) };
    }
  }
  tickFinish(p, dt) {
    const s = p.st, u = s.t / s.D;
    if (u < 1 && !s.done) {
      p.x = lerp(s.x0, s.x1, u); p.z = lerp(s.z0, s.z1, u); p.y = Math.max(0, s.y1 * u + s.A * 4 * u * (1 - u));
      if (s.kind !== 'oop' && !s.con && u > .66) { s.con = 1; this.rimFight(p); }
      if (s.kind === 'lay' && u > .84 && !s.done) this.layupGo(p);
      return;
    }
    if (!s.done) { s.done = 1; s.land = s.t; if (s.kind === 'oop') { p.vy = 0; if (this.B.k === 'held' && this.B.p === p) this.slam(p); } else if (s.kind !== 'lay') this.slam(p); }
    /* hang on the rim for a moment, then come down */
    if (s.land === undefined) s.land = s.t;
    if (s.t - s.land > (s.hang || 0)) { p.vy -= K.G * dt; p.y += p.vy * dt; }
    if (p.y <= 0) { p.y = 0; p.vy = 0; this.set(p, 'free', 0); if (Math.abs(p.x) > K.HX - .2) p.x -= Math.sign(p.x) * .1; }
  }
  /* somebody meets him at the rim */
  rimFight(p) {
    const s = p.st, hx = this.hoop(p.t), dk = s.kind !== 'lay', safe = p.M.nb || s.kind === 'bolt' || this.has(p, 'big') || this.has(p, 'quake') && dk;
    const off = (dk ? .5 * this.q(p, 'dnk') : .3 * this.q(p, 'sho')) + .25 * this.q(p, 'str') + .25 * this.q(p, 'ver');
    s.c = 0;
    for (const q of this.S[1 - p.t]) {
      if (this.down(q)) continue;
      const d = Math.min(hyp(q.x - hx, q.z) * .8, hyp(q.x - p.x, q.z - p.z)), R = 1.2 + .45 * this.q(q, 'blk') + q.M.blkR, blk = this.q(q, 'blk');
      const up = q.st.k === 'jump' && q.y > .15;
      if (!safe && q.M.dome) return this.blocked(q, p);
      if (d > R) continue;
      const def = .55 * blk + .2 * this.q(q, 'ver') + .25 * this.q(q, 'str');
      if (up && !safe && this.r.chance(clamp((dk ? .24 : .4) + (def - off) * .95 + (q.M.fly ? .3 : 0) - (p.fire > 0 ? .08 : 0), .03, .85) * (1 - .35 * d / R))) return this.blocked(q, p);
      s.c = Math.max(s.c, (up ? .8 : .4) * (1 - d / R * .6));
      if (up && !s.foul && d < .9 && this.once(q, p, 'rf', 2)) s.foul = this.ref.see('shot', q, p, clamp(.24 + .35 * (1 - this.q(q, 'diq')) + this.r.r(0, .25)), true);
      if (dk && d < 1.15) s.post = q;
    }
  }
  layupGo(p) {
    const s = p.st; s.done = 1; s.land = s.t; p.vy = .6;
    if (!this.holds(p)) return;
    const v = .62 + .2 * this.q(p, 'sho') + .14 * this.q(p, 'oiq') - (s.c || 0) * .42;
    p.ss.fga++;
    this.launch(p, { made: p.M.brick ? false : p.fire > 0 || this.r.chance(clamp(v, .12, .97)), grade: 'lay', val: 1, lay: 1, foul: s.foul, brick: p.M.brick });
  }
  slam(p) {
    const s = p.st; if (!this.holds(p)) return;
    const v = 1 - Math.max(0, .24 - .24 * this.q(p, 'dnk')) - (s.c || 0) * .3 * (1.2 - this.q(p, 'str'));
    p.ss.fga++; s.hang = .3; p.vy = 0;
    if (p.M.brick && !p.M.nb || !(p.fire > 0 || p.M.fly || s.kind === 'bolt' || this.r.chance(v))) {
      this.B = { k: 'loose', p: null, x: this.hoop(p.t), y: K.HY + .2, z: 0, vx: -dirOf(p.t) * this.r.r(2, 6), vy: this.r.r(3, 6), vz: this.r.r(-3, 3), t: 0, last: p };
      this.e('clank', { p }); this.missed(p, s.foul); return;
    }
    p.ss.dnk++;
    this.e('dunk', { p, style: s.style, val: s.val, d: s.d0, kind: s.kind, half: s.half });
    if (s.post && !this.down(s.post) && this.r.chance(.65 + .5 * this.push(p, s.post))) { const q = s.post, a = Math.atan2(q.z - p.z, q.x - p.x); this.knock(q, Math.cos(a), Math.sin(a), 3, 'fall'); this.charge(p, 10); this.e('poster', { p, q }); this.ref.show(p, 'poster'); }
    if (this.has(p, 'quake')) { for (const q of this.S[1 - p.t]) { if (!q.M.root) this.knock(q, this.r.r(-1, 1), this.r.r(-1, 1), 1.6, 'fall', 3); q.ch = 0; this.douse(q); } this.e('quake', { p }); this.powerOff(p); }
    if (s.kind === 'bolt') this.powerOff(p);
    this.B = { k: 'net', p: null, by: p, t: 0, x: this.hoop(p.t), y: K.HY, z: 0, vx: 0, vy: -4, vz: 0 };
    this.scored(p, s.val, s.kind === 'oop' ? 'oop' : 'dunk', s.foul, s.by);
  }

  /* ---------- the ball ---------- */
  ball(dt) {
    const b = this.B; b.t += dt;
    if (b.k === 'held') { const p = b.p; b.x = p.x + Math.cos(p.f) * .3; b.z = p.z + Math.sin(p.f) * .3; b.y = p.y + 1; return; }
    if (b.k === 'pass') {
      const s = clamp(b.t / b.T), q = b.to; b.x = lerp(b.x0, q.x, s); b.z = lerp(b.z0, q.z, s); b.y = lerp(b.y0, 1.35, s) + b.arc * 4 * s * (1 - s);
      if (b.cut && s >= b.cut.u && !this.down(b.cut.o)) { this.e('picked', { p: b.cut.o }); return this.take(b.cut.o, b.by); }
      if (s >= 1) {
        if (this.down(q) || q.st.k === 'stone') { this.B = { k: 'loose', p: null, x: q.x, y: 1.2, z: q.z, vx: (q.x - b.x0) * .4, vy: 2, vz: (q.z - b.z0) * .4, t: 0, last: b.by }; return; }
        q.from = b.by; q.fromT = this.t; this.gain(q, 'pass'); this.set(q, 'catch', .13); this.e('catch', { p: q });
      }
      return;
    }
    if (b.k === 'lob') return this.lobBall(b);
    if (b.k === 'shot') {
      const s = b.t / b.T; b.x = lerp(b.x0, b.x1, s); b.z = lerp(b.z0, b.z1, s); b.y = b.y0 + b.vy0 * b.t - K.G / 2 * b.t * b.t;
      if (s >= 1) this.arrive(b);
      return;
    }
    if (b.k === 'net') {
      if (b.t < .22) { b.y -= dt * 4; return; }
      b.k = 'fall'; b.vy = -2; b.vx = dirOf(b.by.t) * -.4; b.vz = .2;
    }
    /* loose, or dead after a basket */
    const pull = b.k === 'loose' && this.ph === 'live' ? this.P.find(p => this.has(p, 'glass') && !this.down(p)) : null;
    b.vy -= K.G * dt;
    if (pull && b.t > .16) { const dx = pull.x - b.x, dz = pull.z - b.z, dy = pull.y + 1.6 - b.y, d = hyp(dx, dz, dy) || 1, v = 13; b.vx = lerp(b.vx, dx / d * v, .2); b.vz = lerp(b.vz, dz / d * v, .2); b.vy = lerp(b.vy, dy / d * v, .2); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (b.y < .12) { b.y = .12; if (b.vy < -1) { this.e('floor', { v: -b.vy, x: b.x, z: b.z }); b.vy *= -.68; b.vx *= .8; b.vz *= .8; } else { b.vy = 0; b.vx *= .985; b.vz *= .985; } }
    if (Math.abs(b.x) > K.L + 1 && b.x * b.vx > 0) { b.vx *= -.55; this.e('fence', { x: b.x, z: b.z }); }
    if (Math.abs(b.z) > K.W + .9 && b.z * b.vz > 0) { b.vz *= -.55; this.e('fence', { x: b.x, z: b.z }); }
    if (b.k !== 'loose' || this.ph !== 'live') return;
    let best = null, bv = 0;
    for (const p of this.P) {
      if (this.down(p) || p.st.k === 'stone' || p.st.k === 'fin' && !p.st.done || p === b.last && b.t < .4) continue;
      const d = hyp(p.x - b.x, p.z - b.z), hi = p.y + p.ht * 1.32; if (b.t < .1 || d > .72 + p.M.reach * .3 || b.y > hi) continue;
      const v = 1 - d + .3 * this.q(p, 'str') + .55 * this.q(p, 'ver') + (p.ht - 1.98) * 1.1 + (p.kg - 105) * .003 + this.r.r(0, .4); if (v > bv) { bv = v; best = p; }
    }
    if (best) {
      const reb = b.reb && b.last;
      if (reb) { best.ss.reb++; this.charge(best, best.t === b.last.t ? 12 : 8); }
      this.gain(best, reb ? 'reb' : 'loose'); this.e('rebound', { p: best, reb, off: reb && best.t === b.last.t });
      if (best.st.k === 'jump') { /* keeps the ball on the way down */ } else this.set(best, 'catch', .1);
    } else if (b.t > 7) { const n = this.near(b.x, b.z, this.r.i(0, 1)).p; this.gain(n, 'loose'); }
  }
  lobBall(b) {
    const s = clamp(b.t / b.T), q = b.to;
    if (b.por) { if (s < 1) { b.x = b.x0; b.z = b.z0; b.y = -9; } }
    else { b.x = lerp(b.x0, b.x1, s); b.z = lerp(b.z0, b.z1, s); b.y = lerp(b.y0, b.y1, s) + (1.1 + .11 * hyp(b.x1 - b.x0, b.z1 - b.z0)) * 4 * s * (1 - s); }
    if (b.t >= b.T - b.J && !b.jump) {
      b.jump = 1;
      const d = this.hd(q), r0 = q.oop ? q.oop.r0 : 2;
      if (!this.down(q) && q.st.k !== 'stone' && d < r0 + 1.3) this.finish(q, 'oop', { J: b.J, val: b.val, half: b.half, by: b.by }); else b.bad = 1;
      q.oop = null;
      for (const o of this.S[1 - q.t]) if (o.id !== this.ctrl && o.st.k === 'free' && hyp(o.x - b.x1, o.z - b.z1) < 1.8 + o.M.blkR && this.r.chance(.15 + .6 * this.q(o, 'diq'))) o.ai.up = { p: q, at: this.t + this.r.r(0, .2) };
    }
    if (s < 1) return;
    q.oop = null;
    if (!b.bad && q.st.k === 'fin' && q.st.kind === 'oop') {
      const perfect = b.tap !== null && Math.abs(b.tap) <= b.win;
      for (const o of this.S[1 - q.t]) {
        const d = hyp(o.x - b.x1, o.z - b.z1), R = 1.1 + .4 * this.q(o, 'blk') + o.M.blkR;
        if ((o.st.k === 'jump' && o.y > .2 && d < R || o.M.dome) && !q.M.nb && !this.has(q, 'big') && this.r.chance(o.M.dome ? .9 : clamp(.12 + .5 * this.q(o, 'blk') - .3 * this.q(q, 'oop') - (perfect ? .1 : 0), .03, .6))) { b.x = b.x1; b.z = b.z1; return this.blocked(o, q); }
      }
      let v = b.v; if (perfect || q.fire > 0 || q.M.fly) v = 1; else if (b.tap !== null) v -= .18; else if (q.t === this.user) v -= .08;
      if (this.r.chance(v)) {
        this.B = { k: 'held', p: q, x: q.x, y: 3, z: q.z, vx: 0, vy: 0, vz: 0, t: 0, how: 'oop' }; q.st.perfect = perfect;
        if (b.por) this.e('portal', { p: b.by, q, up: 1 });
        if (q.st.t >= q.st.D) { q.st.done = 0; }
        return;
      }
    }
    this.B = { k: 'loose', p: null, x: b.x1, y: 3.2, z: b.z1, vx: -dirOf(b.by.t) * this.r.r(1, 5), vy: this.r.r(1, 3.4), vz: this.r.r(-3, 3), t: 0, last: b.by, reb: 1 };
    this.heat(b.by, -15); this.e('badlob', { p: b.by, q });
  }
  arrive(b) {
    const p = b.by;
    if (b.made) {
      this.B = { k: 'net', p: null, by: p, t: 0, x: this.hoop(p.t), y: K.HY, z: 0, vx: 0, vy: 0, vz: 0 };
      if (b.ft) { this.score[p.t] += 1; p.ss.pts += 1; this.e('score', { p, val: 1, ft: 1, how: 'ft', green: b.grade === 'green' }); return this.ftDone(true); }
      return this.scored(p, b.val, b.lay ? 'lay' : 'jump', b.foul, null, b);
    }
    const a = Math.atan2(b.z1, b.x1 - this.hoop(p.t)), d = hyp(b.x1 - b.x0, b.z1 - b.z0), v = this.r.r(.8, 2.2) + d * .16;
    this.B = b.air ? { k: 'loose', p: null, x: b.x1, y: b.y, z: b.z1, vx: (b.x1 - b.x0) / b.T * .6, vy: -4, vz: (b.z1 - b.z0) / b.T * .6, t: 0, last: p, reb: 1 }
      : { k: 'loose', p: null, x: b.x1, y: K.HY + .12, z: b.z1, vx: Math.cos(a) * v, vy: this.r.r(2, 4.6), vz: Math.sin(a) * v, t: 0, last: p, reb: 1 };
    this.e(b.air ? 'air' : b.brick ? 'brick' : 'rim', { p });
    if (b.ft) return this.ftDone(false);
    this.missed(p, b.foul);
  }
  missed(p, foul) {
    this.heat(p, -34);
    if (foul) this.ref.blow(foul, () => this.startFT(p, 1, () => 'live'));
  }
  scored(p, val, how, foul, by, b) {
    const t = p.t, half = val === 3;
    this.score[t] += val; p.ss.pts += val; p.ss.fg++;
    const pas = by || (p.from && p.from.t === t && p.from !== p && this.t - p.fromT < 3.6 ? p.from : null), green = b && b.grade === 'green';
    this.charge(p, how === 'oop' ? 42 : how === 'dunk' ? 20 : half ? 34 : val === 2 ? 20 : 11);
    this.heat(p, (how === 'oop' ? 46 : how === 'dunk' ? 38 : how === 'lay' ? 26 : 34) + (green ? 8 : 0) + (half ? 20 : 0));
    if (pas) { pas.ss.ast++; this.charge(pas, how === 'oop' ? 42 : 13); if (how === 'oop') { pas.ss.oop++; p.ss.oop++; this.heat(pas, 30); } }
    if (how === 'oop') {                                                     // the whole team eats
      const deep = val === 2; if (deep) { this.charge(p, 22); this.charge(pas, 22); }
      for (const q of this.S[t]) if (q !== p && q !== pas) this.charge(q, deep ? 20 : 12);
    }
    this.e('score', { p, val, how, green, by: pas, half });
    if (this.score[t] >= this.to) return this.end(t);
    if (foul) { this.ref.blow(foul, () => this.startFT(p, 1, () => null), 'and1'); return; }
    this.ph = 'dead'; this.pt = 0; this.inb = 1 - t;
    if (p.st.k === 'free') this.set(p, 'cele', .9, { m: this.r.i(0, 5) });
    this.ref.show(p, how);
  }
  inbound() {
    const t = this.inb, hx = this.hoop(1 - t), g = this.handler(t), n = this.near(hx, 0, t).p;
    this.ph = 'live'; this.pt = 0; this.grace = 1.1; this.poss = t; this.since = 0;
    for (const p of this.S[t]) if (this.down(p) || p.st.k === 'cele') this.set(p, 'free', 0);
    n.x = lerp(n.x, clamp(this.B.x, -K.L, K.L), .5); this.gain(n, 'in'); this.setSpots(t, g);
    if (g !== n) this.passTo(n, g, true);
    this.e('turn', { t }); this.pickCtrl(true);
  }
  end(t) {
    this.ph = 'over'; this.pt = 0; this.win = t;
    for (const p of this.S[t]) if (p.st.k !== 'fin') this.set(p, 'cele', 99, { m: p.id % 6 });
    for (const p of this.S[1 - t]) if (p.st.k !== 'fin') this.set(p, 'sad', 99);
    this.e('over', { t });
  }

  /* ---------- free throws ---------- */
  startFT(p, n, then) {
    this.ph = 'ft'; this.pt = 0; this.ft = { p, then, n, shot: 0 };
    const t = p.t, s = dirOf(t), hx = this.hoop(t); this.poss = t;
    this.put(p, hx - s * 4.36, 0); p.f = t ? Math.PI : 0;
    const L = this.S[1 - t].concat(this.S[t].filter(q => q !== p)); let a = 0, c = 0;
    for (const q of L) {
      const d = q.t !== t; const i = d ? a++ : c++;
      if (this.mode === 5 && (d ? i > 2 : i > 1)) this.put(q, hx - s * (7.2 + (i % 2)), (i % 2 ? 1 : -1) * (d ? 2.4 : 3.6));
      else this.put(q, hx - s * (d ? .7 + (i >> 1) * 1.7 : 1.6 + (i >> 1) * 1.6), (i % 2 === (d ? 0 : 1) ? 1 : -1) * 2.78);
      q.f = q.z > 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    this.B = { k: 'held', p, x: p.x, y: 1, z: p.z, vx: 0, vy: 0, vz: 0, t: 0 };
    this.pickCtrl(true); if (this.user >= 0 && this.user === t) this.setCtrl(p);
    this.e('ft', { p });
  }
  freeThrow() {
    const f = this.ft; if (!f || f.shot) return;
    if (f.p.st.k === 'shoot' && f.p.st.rel) { f.shot = 1; return; }
    if (f.p.id !== this.ctrl && this.pt > 1.2 && f.p.st.k === 'free') this.startShot(f.p, { ft: 1, auto: 1 });
    if (f.p.id === this.ctrl && this.pt > 9 && f.p.st.k === 'free') this.startShot(f.p, { ft: 1, auto: 1 });
  }
  ftDone(ok) {
    const f = this.ft, to = f.then(); this.ft = null;
    if (this.score[f.p.t] >= this.to) return this.end(f.p.t);
    if (typeof to === 'number') { this.ph = 'call'; this.pt = 0; this.callT = .7; this.after = () => this.checkBall(to); return; }   // technical: play goes on where it was
    if (ok) { this.ph = 'dead'; this.pt = 0; this.inb = 1 - f.p.t; return; }
    this.ph = 'live'; this.pt = 0; this.grace = 0; this.poss = f.p.t;
  }
}
BP.Sim = Sim;
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
