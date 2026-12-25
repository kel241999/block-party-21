/* The Gamebreaker. A basket that would win the game has to be earned first: the world stops, a needle sweeps round a dial,
   and you tap in three green spots. Hit all three and it's good, nobody can stop it. Miss one and it costs five points.
   Same rule for both teams. When it's theirs, you get one tap at breaking it. */
(function (BP) {
'use strict';
const { clamp } = BP.U, K = BP.K, S = BP.Sim.prototype, COST = BP.COST = 5;

S.wins = function (t, val) { return this.score[t] + val >= this.to; };
/* true if everything stopped for a Gamebreaker. go = the play that's waiting on it */
S.breaker = function (p, val, go, o) {
  if (this.gb || this.ph !== 'live' || !this.wins(p.t, val)) return false;
  const u = this.user, mine = p.t === u, lv = this.lv, r = this.r, sk = go === 'shoot' ? this.skill(p, this.hd(p)) : go === 'lob' ? this.q(p, 'pas') : go === 'put' ? this.q(p, 'oop') : go === 'lay' ? .8 : this.q(p, 'dnk');
  const c = go === 'lob' || go === 'put' ? .15 : this.contest(p), T = mine ? [2.5, 2.25, 2, 1.8][lv.win] : 2.1, j = () => r.r(-.045, .045);
  const w = (mine ? [.12, .088, .066, .05][lv.win] : .075) * (.84 + .32 * sk) * (1 - .3 * c) * (p.fire > 0 ? 1.35 : 1);
  const g = this.gb = { p, val, go, o: o || {}, T, w, at: [(.27 + j()) * T, (.55 + j()) * T, (.83 + j()) * T], n: 0, hits: [], c: -.9, res: 0, end: 0, mine, foe: u >= 0 && !mine, swing: null, last: -9 };
  if (!mine) { const each = Math.cbrt(clamp((u < 0 ? .6 : [.20, .32, .46, .62][lv.sho]) * (.84 + .3 * sk) * (1 - .4 * c), .15, .95)); g.auto = [0, 1, 2].map(() => r.chance(each)); g.slip = r.chance(.5) ? -1 : 1; }                // when he misses, it's early as often as late
  if (g.foe) g.sw = [.105, .08, .058, .044][lv.win];
  this.ph = 'gb'; this.pt = 0; this.want = null; this.e('gb', { p, val, go, foe: g.foe }); return true;
};
S.gbStep = function (dt) {
  const g = this.gb; g.c += dt;
  if (g.res) { if (g.c > g.end) this.gbGo(); return; }
  const at = g.at[g.n];
  if (g.auto) { if (g.auto[g.n]) { if (g.c >= at) this.gbHit(); } else if (g.c >= at + g.w * (g.slip < 0 ? -1.25 : 1)) this.gbEnd(-1); } else if (g.c > at + g.w) this.gbEnd(-1);
};
S.gbHit = function () { const g = this.gb; g.hits.push(g.c); g.last = g.c; g.n++; this.e('gbhit', { p: g.p, n: g.n }); if (g.n === 3) this.gbEnd(1); };
/* any button counts */
S.gbTap = function () {
  const g = this.gb; if (!g || g.res || g.c < 0) return;
  if (g.foe) { if (g.swing !== null) return; g.swing = g.c; if (g.at.some(a => Math.abs(g.c - a) <= g.sw)) this.gbEnd(-1, this.me()); else this.e('gbwhiff', { p: this.me() }); return; }
  if (Math.abs(g.c - g.at[g.n]) <= g.w) this.gbHit(); else if (g.c - g.last > .13) this.gbEnd(-1);
};
S.gbEnd = function (res, by) {
  const g = this.gb, t = g.p.t; g.res = res; g.end = g.c + (res > 0 ? .5 : 1.05);
  if (res > 0) return this.e('gbok', { p: g.p });
  this.score[t] = Math.max(0, this.score[t] - this.cost); if (by) { by.ss.stl++; this.charge(by, 40); }
  this.heat(g.p, -60); this.e('gbfail', { p: g.p, by, t });
};
/* the clock starts again and the play that was waiting goes ahead */
S.gbGo = function () {
  const g = this.gb, p = g.p, ok = g.res > 0, o = Object.assign({}, g.o, ok ? { gb: 1 } : { dud: 1 }); this.gb = null; this.ph = 'live'; this.pt = 0; p.gold = ok ? 1 : 0; if (o.q) o.q.gold = p.gold;
  if (g.go === 'shoot') this.startShot(p, o); else if (g.go === 'lob') this.lob(p, o.q, o); else if (g.go === 'put') this.putback(p, o.L, o); else this.finish(p, g.go, o);
};
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
