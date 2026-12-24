/* Small maths shared by every file. Everything hangs off one global, BP. */
(function (root) {
'use strict';
const BP = root.BP = root.BP || {};
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const hyp = Math.hypot;
const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
const ease = t => t * t * (3 - 2 * t);
const span = (t, a, b) => clamp((t - a) / (b - a));          // how far t is between a and b
const bell = t => Math.sin(clamp(t) * Math.PI);              // up and back down

/* Seeded dice, so a game can be replayed exactly in tests */
class Rng {
  constructor(seed) {
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    this.s = h >>> 0;
  }
  f() {
    let t = this.s += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  r(a, b) { return a + (b - a) * this.f(); }
  i(a, b) { return Math.floor(this.r(a, b + 1)); }
  chance(p) { return this.f() < p; }
  pick(a) { return a[Math.floor(this.f() * a.length)]; }
  n(sd = 1) { return Math.sqrt(-2 * Math.log(1 - this.f())) * Math.cos(TAU * this.f()) * sd; }
  shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.i(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
BP.U = { TAU, clamp, lerp, hyp, wrap, ease, span, bell, Rng };
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis : window);
