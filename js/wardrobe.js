/* What everybody wears. Four outfits anybody can put on: his regular uniform, warm-ups, full gear, or a throwback.
   Each one starts from the look on his card and changes only the clothes, so he's still himself in all of them. */
(function (BP) {
'use strict';
const FITS = BP.FITS = [['reg', 'Regular'], ['warm', 'Warmups'], ['gear', 'Full gear'], ['retro', 'Retro']];
/* the same name always gets the same choices */
const roll = (n, k) => { let h = 7 + k * 131; for (const c of n) h = (h * 31 + c.charCodeAt(0)) >>> 0; return ((h ^ h >>> 13) >>> 0) % 1000 / 1000; };
BP.fitOf = (c, own) => (own && own[c.nick]) || c.look.fit || 'reg';
BP.dress = (c, fit, team) => {
  const L = Object.assign({}, c.look), n = c.nick, f = fit || L.fit || 'reg', T = team || { a: '#c8142f', b: '#17120f', c: '#f5efe4' }, p = (k, a) => a[Math.floor(roll(n, k) * a.length)]; L.fit = f;
  if (f === 'warm') {
    const w = L.warm || p(1, ['full', 'full', 'top', 'pants', 'leg', 'full']); L.jacket = w === 'full' || w === 'top' ? 1 : 0; L.pantsOn = w === 'full' || w === 'pants' ? 1 : w === 'leg' ? 2 : 0; L.shorts = 'long'; L.sleeve = L.jacket ? 0 : L.sleeve || p(2, ['R', 'both', 0]); L.sleeveC = L.sleeveC || T.b; L.knee = 0; L.goggles = 0;
    if (!L.horns && !L.hat && (L.hair !== 'afro' && L.hair !== 'dreads' && L.hair !== 'mohawk')) { const h = p(3, ['beanie', 0, 0, 'rag']); if (h && !L.band) L.hat = h; } if (L.jacket) { L.wrist = 0; L.chain = 0; }
  } else if (f === 'gear') {
    const m = p(4, [0, 0, 'black', 'clear', 0]); L.sleeve = 'both'; L.sleeveC = L.sleeveC || p(5, ['#17120f', '#f4f1ea', T.b]); L.elbow = p(6, ['R', 'L', 'both']); L.knee = 'both'; L.tights = p(8, ['#17151a', '#17151a', '#e6e3dc']); L.kneeC = L.tights === '#17151a' ? p(7, ['#ece9e2', T.c, '#8f9196']) : '#19181b'; if (L.sock === 'high') L.sock = 'mid'; L.wrist = 'both'; L.wristC = L.wristC || T.c; if (!L.horns && !L.hat) L.band = L.band || p(9, [T.c, T.b, '#f5f3ee']); if (!L.goggles && !L.shades) L.mask = L.mask || m; L.tape = 1; if (L.shorts === 'short') L.shorts = 'mid';
  } else if (f === 'retro') {
    L.retro = 1; L.shorts = 'short'; L.sock = 'high'; L.stripes = 1; L.sockC = '#f3f0e8'; L.sleeve = 0; L.knee = p(10, [0, 0, 'L', 'both']); L.kneeC = '#f0ede4'; L.wrist = p(11, ['both', 'R', 'L']); L.wristC = '#f3f0e8'; if (!L.horns && !L.hat && L.hair !== 'long') L.band = p(12, ['#f3f0e8', T.a, 0, '#f3f0e8']) || L.band; L.shoe = '#f1ede2'; L.shoe2 = p(13, [T.a, T.b, '#f1ede2']); L.sole = '#d8b98a'; L.chain = 0; L.mask = 0;
  }
  return L;
};
/* do these two look too much alike? Then the visitors wear white */
BP.clash = (a, b) => { if (a === b) return true; const p = BP.rgb(a.a), q = BP.rgb(b.a), l = c => c[0] * .3 + c[1] * .59 + c[2] * .11, m = Math.max(...p) - Math.min(...p), n = Math.max(...q) - Math.min(...q), d = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return d < .42 || l(p) < .2 && l(q) < .2 && d < .5 && Math.min(m, n) < .3; };
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
