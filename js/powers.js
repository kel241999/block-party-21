/* What each power does while it is running, how it starts and stops, and the refs who judge all of it. */
(function (BP) {
'use strict';
const { clamp, lerp, hyp } = BP.U, K = BP.K, M0 = { spd: 1, acc: 1, grn: 1, con: 1, nb: 0, shield: 0, reach: 0, blkR: 0, dnkR: 0, rate: 0, size: 1, mass: 1, fly: 0, free: 0, jump: 1, ghost: 0, brick: 0, leg: 0, over: 0, root: 0, arc: 1, mid: 1, tall: 0, blind: 0, long: 0, mag: 0, keep: 0, slip: 0, eyes: 0, fade: 0, bank: 0, tear: 0, nono: 0 };

BP.mods = function (G) {
  const P = G.P;
  for (const p of P) { Object.assign(p.M, M0); p.ts = 1; if (p.st.k === 'stone') { p.M.root = 1; p.M.mass = 60; } if (p.st.k === 'pow') p.M.shield = 1; }
  for (const p of P) if (p.gold) { p.M.root = 1; p.M.shield = 1; }                 // he hit the Gamebreaker: nobody moves him or strips him
  for (const p of P) {
    if (!p.on) continue;
    const M = p.M, us = G.S[p.t], them = G.S[1 - p.t];
    switch (p.on.id) {
      case 'fly': M.fly = 1; M.spd *= 1.12; M.jump = 1.5; M.blkR += 1.5; break;
      case 'arms': M.long = 1; M.reach = G.cpu(p) ? 2.6 : 5.6; M.blkR += G.cpu(p) ? 2 : 3.6; break;
      case 'glass': M.mag = 1; M.jump = 1.3; M.spd *= 1.15; M.reach = G.cpu(p) ? .8 : 1.8; break;
      case 'red': M.spd *= 1.42; M.acc *= 1.7; M.free = 1; break;
      case 'stilts': M.leg = .92 * Math.min(1, p.on.t * 3, (p.on.d - p.on.t) * 3); M.spd *= 2.1; M.acc *= 2.3; M.over = 1; M.free = 1; break;
      case 'portal': M.shield = 1; break;
      case 'slow': M.con = 0; M.grn *= 1.6; for (const q of P) if (q !== p) q.ts = Math.min(q.ts, .36); break;
      case 'hook': M.nb = 1; M.con = .1; break;
      case 'brk': for (const q of us) { q.M.spd *= 1.3; q.M.acc *= 1.35; q.M.free = 1; } break;
      case 'pop': if (G.t - p.caught < 1.3) M.grn *= 2.6; M.con = .35; break;
      case 'tall': M.nb = 1; M.con = .05; M.grn *= 1.45; M.tall = 1; M.dnkR += .6; break;
      case 'trash': for (const q of them) q.M.rate -= .2; break;
      case 'cent': M.free = 1; break;
      case 'big': M.size = 1.42; M.mass = 7; M.root = 1; M.nb = 1; M.dnkR += .7; M.spd *= 1.14; break;
      case 'bolt': M.spd *= 1.1; break;
      case 'cross': M.acc *= 1.2; break;
      case 'crown': for (const q of us) q.M.rate += .2; M.root = 1; M.mass = 3; M.free = 1; break;
      case 'sand': for (const q of them) if (G.hd(q) < 4.7) { q.M.spd *= .3; q.M.jump *= .5; q.sunk = G.t; } break;
      case 'theft': M.spd *= 1.14; M.acc *= 1.3; break;
      case 'quake': M.dnkR += 1.5; M.spd *= 1.1; break;
      case 'rain': for (const q of us) { q.M.arc = 2.1; q.M.con *= .5; } break;
      case 'fog': M.ghost = 1; M.con = .12; M.nb = 1; M.spd *= 1.08; break;
      case 'twist': M.spd *= 1.12; M.root = 1; break;
      case 'hood': M.mid = 2.8; M.con = .1; M.nb = 1; break;
      case 'guard': for (const q of us) q.M.blind = 1; break;
      case 'brick': for (const q of them) { q.M.brick = 1; q.M.grn *= .6; } break;
    }
  }
};

const S = BP.Sim.prototype;
S.power = function (p) {
  if (this.ph !== 'live' || p.ch < 100 || p.on || this.down(p) || p.st.k === 'fin' || p.st.k === 'stone' || p.st.k === 'shoot') return false;
  const id = p.c.pw, d = BP.POWERS[id];
  p.ch = 0; p.on = { id, t: 0, d: d.dur }; p.ready = 0;
  if (p.y <= 0) this.set(p, 'pow', .4);
  this.e('power', { p, id });
  if (id === 'timber') {
    for (const q of this.S[1 - p.t]) {
      const dx = q.x - p.x, dz = q.z - p.z, l = hyp(dx, dz) || 1;
      if (l < 4.8 && !q.M.root && q.st.k !== 'fin') this.knock(q, dx / l, dz / l, 2.4, 'fall', 2.6);
    }
  }
  if (id === 'cent') p.stam = 1;
  return true;
};
S.powerOff = function (p) { if (!p.on) return; const id = p.on.id; p.on = null; this.e('poweroff', { p, id }); };
/* he was barely touched. The other guy freezes, ashamed of himself, and loses everything he charged up */
S.flop = function (q, p, x, z) {
  this.powerOff(q); this.knock(q, x, z, 4.4, 'fall', 3.4); this.e('flop', { p: q, q: p });
  if (this.holds(p)) this.drop(p, -x * 2, -z * 2); p.ch = 0; this.douse(p); p.stuck = 3; if (p.st.k !== 'fin') this.set(p, 'sad', 2.4); this.charge(q, 20);
};
/* Rubber Arms: a rebound or a loose ball anywhere near him is his, he doesn't have to go get it */
S.rubber = function (b) {
  for (const p of this.P) {
    if (!p.M.long || this.down(p) || p.st.k === 'fin' || p.st.k === 'pow' || p.st.k === 'stone' || b.last === p && b.t < .7 || (b.k === 'loose' ? b.t < .2 : b.gb || b.made)) continue;
    const at = [b.x, b.y, b.z]; if (hyp(b.x - p.x, b.z - p.z, b.y - p.y - p.ht * .8) > (this.cpu(p) ? 3.2 : 6)) continue;
    if (b.k === 'shot') this.snatch(p, b); else { const reb = b.reb && b.last; if (reb) p.ss.reb++; this.gain(p, reb ? 'reb' : 'loose'); this.e('rebound', { p, reb, off: reb && b.last.t === p.t, up: 1 }); }
    this.reel(p, at); return true;
  }
  return false;
};
/* the hand comes back with the ball in it */
S.reel = function (p, at) { if (!this.holds(p)) return; if (p.st.k !== 'jump') this.set(p, 'catch', .32, { from: at }); this.e('yank', { p, at }); };
const drain = S.tickMeters;
S.tickMeters = function (p, dt) {
  drain.call(this, p, dt);
  if (p.ch >= 100) p.ready = (p.ready || 0) + dt;
  if (this.ph === 'live' && p.on && p.on.id === 'trash') for (const q of this.S[1 - p.t]) q.ch = Math.max(0, q.ch - 5 * dt);
};

/* ---------- the ref ---------- */
const WHAT = { reach: 'Reach-in', shot: 'Foul on the shot', charge: 'Charge', bump: 'Blocking foul', screen: 'Illegal screen', silly: 'Foul?', tech: 'Technical', flop: 'Flagrant', late: 'Late call' };
class Ref {
  constructor(G, d) { this.G = G; this.d = d; this.x = 0; this.z = K.W + 1.1; this.f = -Math.PI / 2; this.v = 0; this.last = G.t - 5; this.anger = 0; this.calls = 0; this.mem = []; this.st = { k: d.strict ? 'idle' : 'nap', t: 0 }; }
  /* "by" fouled "on", and it was this bad (0 to 1). Returns the foul if he calls it. Quiet = the shot decides what happens next */
  see(kind, by, on, sev, quiet) {
    const G = this.G, d = this.d;
    if (G.ph !== 'live' || !d.strict || by.M.blind || G.t - this.last < 5) return null;
    if (!G.r.chance(d.see)) { if (d.late && sev > .3 && this.mem.length < 2) this.mem.push({ kind, by, on, at: G.t + G.r.r(9, 20) }); return null; }
    const scale = { reach: .55, shot: .8, charge: .5, bump: .42, screen: .6 }[kind] || .5;
    let k = d.strict * (d.temper ? 1 + this.anger : 1) * scale;
    if (d.bias === 'low') { const lead = G.score[by.t] - G.score[1 - by.t]; k *= clamp(1 + lead * .16, .2, 2.2); }
    if (!G.r.chance(clamp(k * (sev * 1.25 - .04), 0, .95))) return null;
    const wrong = !G.r.chance(d.right), f = { kind, by, on, to: on.t, wrong };
    if (wrong) { f.by = G.r.pick(G.S[on.t]); f.on = by; f.to = by.t; }
    f.line = this.line(kind);
    if (quiet) return f;
    this.blow(f, () => G.checkBall(f.to));
    return f;
  }
  line(kind) {
    const s = this.d.say;
    if (this.d.id === 'law') return { reach: s[0], shot: s[1], screen: s[2] }[kind] || s[3];
    return this.G.r.pick(s);
  }
  blow(f, then) {
    const G = this.G;
    if (f.wrong && (f.kind === 'shot')) then = () => G.checkBall(f.to);
    this.last = G.t; this.calls++; this.anger = Math.min(1.6, this.anger + .16); this.st = { k: 'blow', t: 0 };
    if (this.d.strict === 0) this.st.k = 'wake';
    G.ph = 'call'; G.pt = 0; G.callT = 2.7; G.after = then;
    G.e('whistle', { f, what: WHAT[f.kind] || 'Foul', line: f.line, ref: this.d });
  }
  /* showing off in front of Grandma */
  show(p, how) {
    const G = this.G, d = this.d;
    if (!d.show || !['dunk', 'oop', 'poster'].includes(how) || G.t - this.last < 14 || p.M.blind || G.ph === 'over') return;
    if (how === 'poster') { this.rude = p; return; }
    if (!G.r.chance(this.rude === p ? .8 : d.show * .5)) return;
    this.rude = null; const to = 1 - p.t;
    this.blow({ kind: 'tech', by: p, on: null, to, line: this.line() }, () => G.startFT(this.shooter(to), 1, () => to));
  }
  shooter(t) { return this.G.S[t].slice().sort((a, b) => b.n.sho - a.n.sho)[0]; }
  step(dt) {
    const G = this.G, d = this.d, gap = G.t - this.last;
    if (this.mem.length && G.t > this.mem[0].at && gap > 8) { const m = this.mem.shift(); return this.blow({ kind: 'late', by: m.by, on: m.on, to: m.on.t, line: this.G.r.pick(d.say) }, () => G.checkBall(m.on.t)); }
    if (!d.silly || gap < 9 || G.B.k === 'shot' || G.B.k === 'lob' || !G.r.chance(d.silly / 60 * (d.temper ? 1 + 2.4 * this.anger : 1) * dt)) return;
    /* a foul that never happened */
    let t = G.r.i(0, 1);
    if (d.bias === 'low' && G.score[0] !== G.score[1] && G.r.chance(.88)) t = G.score[0] > G.score[1] ? 0 : 1;
    const h = G.B.p, by = h && h.t === t && G.r.chance(.6) ? h : G.r.pick(G.S[t]), to = 1 - t, had = G.poss, tech = G.r.chance(.55);
    if (by.M.blind) return;
    this.blow({ kind: 'silly', by, on: null, to, line: this.line(), tech }, tech ? () => G.startFT(this.shooter(to), 1, () => had) : () => G.checkBall(to));
  }
  walk(dt) {
    const s = this.st; s.t += dt;
    if (!this.d.strict) { if (s.k === 'wake' && s.t > 2.6) this.st = { k: 'nap', t: 0 }; this.x = -2.6; this.z = K.W + 1.5; this.v = 0; this.f = -Math.PI / 2; return; }
    if (s.k === 'blow') { this.v = 0; if (s.t > 2.2) this.st = { k: 'idle', t: 0 }; }
    else { const b = this.G.B, bx = b.p ? b.p.x : b.x, d = clamp(bx, -K.L + 1, K.L - 1) - this.x; const v = Math.abs(d) < .8 ? 0 : clamp(d * 1.6, -5.4, 5.4); this.v = lerp(this.v, v, Math.min(1, dt * 6)); this.x += this.v * dt; }
    const b = this.G.B; this.f = Math.atan2((b.p ? b.p.z : b.z) - this.z, (b.p ? b.p.x : b.x) - this.x);
  }
}
BP.Ref = Ref;
/* nobody with a whistle */
BP.noRef = G => ({ d: { id: 'off', n: 'No ref', strict: 0 }, off: 1, x: 0, z: 30, f: 0, v: 0, st: { k: 'idle', t: 0 }, see: () => null, show() {}, step() {}, walk() {}, blow(f, then) { then(); } });
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
