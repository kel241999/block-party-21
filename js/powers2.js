/* The powers that came with the four new teams. Same idea as powers.js: numbers that change while one is running,
   and one place that listens to what happens on the floor and lets them react to it. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp } = BP.U, S = BP.Sim.prototype;

const first = BP.mods;
BP.mods = function (G) {
  first(G);
  for (const p of G.P) {
    if (p.hot > G.t) { p.M.grn *= 2.3; p.M.con *= .25; }                               // caught one from Sixth Sense
    if (p.zz > 0) p.M.spd *= 1 - .5 * Math.min(1, p.zz);                               // getting sleepy
    if (!p.on) continue;
    const M = p.M, us = G.S[p.t], them = G.S[1 - p.t];
    switch (p.on.id) {
      case 'call': M.grn *= 1.35; M.con = .5; break;
      case 'lock': for (const q of us) { q.M.jump *= 1.13; q.M.blkR += .5; q.M.keep = 1; } M.jump *= 1.1; M.blkR += .7; M.spd *= 1.08; break;
      case 'dazzle': M.eyes = 1; M.acc *= 1.25; M.spd *= 1.08; break;
      case 'late': { const k = clamp((G.score[1 - p.t] - G.score[p.t]) / 8, 0, 1); p.late = k; M.rate += .07 + .22 * k; M.grn *= 1.2 + 1.1 * k; M.con = .75 - .6 * k; M.spd *= 1.05 + .12 * k; M.free = 1; break; }
      case 'trap': M.con = .45; M.dnkR += .4; M.shield = 1; break;
      case 'bank': M.mid = 2.9; M.spd *= 1.06; M.con = .2; M.bank = 1; break;
      case 'sleep': M.con = .45; M.grn *= 1.25; M.acc *= 1.15; break;
      case 'flam': M.fade = 1; M.nb = 1; M.con = .06; M.mid = 2.4; M.arc = 1.9; break;
      case 'slip': M.slip = 1; M.shield = 1; M.nb = 1; M.spd *= 1.18; M.acc *= 1.5; M.free = 1; break;
      case 'tear': M.tear = 1; M.nb = 1; M.con = .1; M.mid = 2.5; M.acc *= 1.25; M.spd *= 1.06; break;
      case 'glide': M.dnkR += 2.5; M.nb = 1; M.jump *= 1.3; M.spd *= 1.12; M.acc *= 1.15; break;
      case 'step': M.acc *= 1.25; if (p.over > G.t) { M.grn *= 3; M.con = .1; M.spd *= 1.12; } break;
      case 'roll': M.root = 1; M.mass = 6; M.spd *= 1.24; M.acc *= 1.3; M.free = 1; M.dnkR += .5; break;
      case 'nono': M.nono = 1; M.jump *= 1.22; M.blkR += 1.5; break;
      case 'shrink': for (const q of them) { q.M.size *= .68; q.M.jump *= .72; q.M.spd *= .86; q.M.blkR -= .5; q.M.rate -= .07; } M.spd *= 1.08; break;
      case 'six': M.eyes = 1; M.reach = Math.max(M.reach, .5); for (const q of us) q.M.spd *= 1.08; break;
      case 'hill': { const h = p.hill || 0; M.spd *= 1.08 + .72 * h; M.acc *= 1.35; M.dnkR += 1.9 * h; M.free = 1; if (h > .45) { M.root = 1; M.mass = 4; M.shield = 1; } break; }
      case 'beat': M.con = .6; if (p.space > G.t) M.grn *= 1.9; break;
      case 'judges': M.dnkR += 1.3; M.jump *= 1.2; M.spd *= 1.14; M.free = 1; break;
      case 'rage': { const n = Math.min(6, p.rage || 0); M.spd *= 1.12 + .055 * n; M.acc *= 1.2; M.rate += .05 * n; M.grn *= 1 + .16 * n; M.reach = Math.max(M.reach, .3); M.free = 1; break; }
    }
  }
};

/* a man asleep on his feet */
S.doze = function (q, by) { if (this.down(q) || q.M.root || q.st.k === 'fin' || q.y > .05) return; q.zz = 0; const had = this.holds(q); this.set(q, 'doze', 1.9); q.vx = q.vz = 0; if (had) this.drop(q, 0, 0); this.e('doze', { p: by, q }); this.charge(by, 8); };

const tick0 = S.tickMeters;
S.tickMeters = function (p, dt) {
  tick0.call(this, p, dt);
  const id = p.on && p.on.id;
  if (p.zz > 0) p.zz = Math.max(0, p.zz - dt * .35);
  if (!id || this.ph !== 'live') return;
  if (id === 'hill') { const v = hyp(p.vx, p.vz); p.hill = clamp((p.hill || 0) + (p.st.k === 'fin' ? 0 : v > 3.4 ? dt * .62 : -dt * 1.8), 0, 1); }
  else if (id === 'sleep') { for (const q of this.S[1 - p.t]) if (!this.down(q) && hyp(q.x - p.x, q.z - p.z) < 2.5) { q.zz = (q.zz || 0) + dt * (.35 + .42 + (hyp(p.vx, p.vz) > 3 ? .2 : 0)); if (q.zz > 1.7) this.doze(q, p); } }
  else if (id === 'nono' && p.st.k === 'free' && p.y <= 0) {                          // his arms go up before he's thought about it
    for (const q of this.S[1 - p.t]) { const d = hyp(q.x - p.x, q.z - p.z), s = q.st; if (d > this.swatR(p) + .3 || s.gb || s.auto === p.id) continue; if (s.k === 'shoot' && !s.rel && !s.ft && s.t > s.T - .30 || s.k === 'fin' && !s.done && s.t > s.D * .62 - .16) { s.auto = p.id; this.jump(p); break; } }
  }
};

const auras0 = S.auras;
S.auras = function (a, b, nx, nz, d) {
  auras0.call(this, a, b, nx, nz, d);
  for (const [p, q, x, z] of [[a, b, nx, nz], [b, a, -nx, -nz]]) {
    if (!p.on || this.down(q) || q.M.root || q.st.k === 'fin' && q.y > .6) continue; const v = hyp(p.vx, p.vz), id = p.on.id;
    if (id === 'roll' && v > 3 && d < 1.12 && this.once(p, q, 'roll', .9)) { this.knock(q, x, z, 7.4, 'shoved', 3.2); this.e('shove', { p, q, pin: 1 }); this.charge(p, 0); }
    else if (id === 'hill' && (p.hill || 0) > .45 && v > 5 && d < 1.05 && this.once(p, q, 'hl', .9)) { this.knock(q, x * .6 - z * .5, z * .6 + x * .5, 4.4, p.hill > .8 ? 'fall' : 'stum'); this.e('spun', { p, q }); }
  }
};

/* ---------- things happen, and some powers care ---------- */
const e0 = S.e, FEED = { score: 1, rebound: 1, steal: 1, block: 1, snatch: 1 };
S.e = function (k, o) {
  e0.call(this, k, o); const p = o && o.p, on = p && p.on && p.on.id;
  if (FEED[k]) { for (const q of k === 'score' ? [p, o.by] : [p]) if (q && q.on && q.on.id === 'rage') { q.rage = (q.rage || 0) + 1; q.on.d += 1.4; e0.call(this, 'rage', { p: q, n: q.rage }); } }
  if (!on) return;
  if (k === 'power') { p.hill = 0; p.rage = 0; p.over = -9; }
  else if (on === 'trap' && k === 'fake') { for (const q of this.S[1 - p.t]) { const d = hyp(q.x - p.x, q.z - p.z); if (d < 2.6 && !this.down(q) && !q.M.root && q.st.k !== 'fin' && q.y < .3) { this.knock(q, (q.x - p.x) / (d || 1), (q.z - p.z) / (d || 1), 1.2, 'fall', 1.6); p.ss.ank++; e0.call(this, 'trapped', { p, q }); this.charge(p, 0); p.burst = 1; } } }
  else if (on === 'sleep' && (k === 'fake' || k === 'trick')) { for (const q of this.S[1 - p.t]) if (hyp(q.x - p.x, q.z - p.z) < 2.9) { q.zz = (q.zz || 0) + .75; if (q.zz > 1.7) this.doze(q, p); } }
  else if (on === 'beat' && k === 'trick' && (o.m === 'step' || o.m === 'hesi' || o.m === 'snatch')) { const n = this.near(p.x, p.z, 1 - p.t); p.space = this.t + 1.4; if (n.d < 3.4 && !n.p.M.root && !this.down(n.p)) { n.p.stuck = Math.max(n.p.stuck, 1.15); e0.call(this, 'glued', { p, q: n.p }); } }
  else if (on === 'step' && k === 'ankle') { p.over = this.t + 4.5; e0.call(this, 'stepover', { p, q: o.q }); }
  else if (on === 'judges' && k === 'dunk') {
    const n = clamp(Math.round((7 + Math.min(1.6, (o.pts || 0) * .22) + (o.kind === 'oop' || o.kind === 'put' ? .8 : 0) + Math.min(.8, (o.d || 0) * .14) + this.r.r(0, .8)) * 5), 30, 50);           // out of fifty
    for (const q of this.S[p.t]) if (q !== p) this.charge(q, n * .8); if (n >= 48) this.heat(p, 100); e0.call(this, 'judged', { p, n });
  }
  else if (on === 'call' && k === 'miss') this.powerOff(p);
  else if (on === 'nono' && (k === 'block' || k === 'snatch') && o.q) { o.q.ch = 0; e0.call(this, 'denied', { p, q: o.q }); }
};
/* the pass got there: freeze the man guarding him, or hand him a wide open look */
const pass0 = S.passBall;
S.passBall = function (b) {
  const by = b.by, id = by.on && by.on.id, q = b.to; pass0.call(this, b); if (!this.holds(q) || this.B === b) return;
  if (id === 'dazzle') { const n = this.near(q.x, q.z, 1 - q.t); if (n.d < 3.6 && !n.p.M.root) { n.p.stuck = Math.max(n.p.stuck, 1); this.e('glued', { p: by, q: n.p }); } q.space = this.t + 1.3; }
  else if (id === 'six') { q.hot = this.t + 1.9; this.e('hot', { p: q, by }); }
};
/* the one he called is worth one more */
const scored0 = S.scored;
S.scored = function (p, val, how, foul, by, b) {
  const hit = this.has(p, 'call') && val > 0 && !(b && b.gb); if (hit) { this.bonus = val + 1 === 3 && val !== 3 ? 1 : 0; val++; this.powerOff(p); this.e('called', { p, val }); }
  scored0.call(this, p, val, how, foul, by, b); this.bonus = 0;
};
const over0 = S.shake;
S.shake = function (p, q, d, name, v, dr) { if (this.has(p, 'step')) q.shk = Math.min(1, (q.shk || 0) + .34); return over0.call(this, p, q, d, name, v, dr); };

/* ---------- when the computer turns them on, and what it does with them ---------- */
BP.WHEN = {
  call: (G, p, s) => s.has && s.front && s.d < 11, lock: (G, p, s) => !s.off && s.H && G.hd(s.H) < 11, dazzle: (G, p, s) => s.has && s.front, late: (G, p, s) => G.score[1 - p.t] - G.score[p.t] >= 3 || s.off && s.front && G.r.chance(.3), trap: (G, p, s) => s.has && s.d < 6 && s.foe.d < 2.6,
  bank: (G, p, s) => s.has && s.d < 8, sleep: (G, p, s) => s.foe.d < 2.6 && (s.has || !s.off && s.H && hyp(s.H.x - p.x, s.H.z - p.z) < 3), flam: (G, p, s) => s.has && s.front && s.d < 10, slip: (G, p, s) => s.has && G.B.k === 'held', tear: (G, p, s) => s.has && s.front && s.d < 9, glide: (G, p, s) => s.has && s.front && s.d < 10,
  step: (G, p, s) => s.has && s.front && s.foe.d < 3.5, roll: (G, p, s) => s.has || s.off && s.d < 7, nono: (G, p, s) => !s.off && s.H && G.hd(s.H) < 9, shrink: (G, p, s) => s.has || !s.off && s.H, six: (G, p, s) => s.has && s.front, hill: (G, p, s) => s.has && s.d > 6, beat: (G, p, s) => s.has && s.front && s.foe.d < 3.4, judges: (G, p, s) => s.has && s.front || s.off && s.d < 8, rage: () => true
};
BP.useIt = function (G, p, dt) {
  const id = p.on && p.on.id; if (!id || !G.holds(p) || p.st.k !== 'free' || G.ph !== 'live') return false; const n = G.near(p.x, p.z, 1 - p.t);
  if (id === 'trap' && n.d < 2.3 && G.hd(p) < 7 && !G.down(n.p) && G.r.chance(dt * 2.2)) { G.fake(p); return true; }
  if (id === 'beat' && n.d < 2.6 && G.hd(p) < 9 && !(p.space > G.t) && G.r.chance(dt * 1.6)) { G.trick(p, 0, 0, 1, 'step'); return true; }
  if ((id === 'sleep' || id === 'step') && n.d < 2.6 && G.r.chance(dt * 1.6)) { G.trick(p, p.wx || .3, p.wz || .3, 1); return true; }
  return false;
};
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
