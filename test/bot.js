/* Somebody mashing the buttons, for many games: looks for crashes, freezes and rules that break */
const BP = require('./load'), N = +process.argv[2] || 24, U = BP.U; let bad = 0; const seen = {}, note = (k, w) => { if (!seen[k]) { seen[k] = 1; bad++; console.log('PROBLEM', k, w); } else seen[k]++; };
const cnt = {}; let shots = 0, greens = 0, gmade = 0, fireShots = 0, fireMiss = 0;
for (let g = 0; g < N; g++) {
  const mode = g % 3 === 2 ? 5 : 3, a = BP.TEAMS[g % 6], b = BP.TEAMS[(g + 1 + (g / 6 | 0) % 5) % 6], ln = t => mode === 5 ? t.p : g % 2 ? t.trio.map(i => t.p[i]) : [0, 1, 2, 3, 4].filter(i => !t.trio.includes(i)).concat(t.trio[0]).map(i => t.p[i]), r = new U.Rng('bot' + g);
  const G = new BP.Sim({ mode, line: [ln(a), ln(b)], user: 0, seed: 'b' + g, ref: g % 2 ? BP.REFS[g % 8] : null, lv: { win: g % 4, sho: g % 4, def: g % 4, pow: g % 4 } }); let held = 0, still = 0, lastS = '', stuck = 0, flying = null;
  for (let i = 0; i < 60 * 60 * 30 && G.ph !== 'over'; i++) {
    const me = G.me();
    if (i % 11 === 0) { const q = r.f(); if (q < .6) { const h = G.hoop(0), x = h - me.x + r.r(-4, 4), z = -me.z + r.r(-4, 4), l = Math.hypot(x, z) || 1; G.inp = { x: x / l, z: z / l, m: r.f(), sprint: r.chance(.5) }; } else if (q < .75) G.inp = { x: 0, z: 0, m: 0 }; else { const t = r.r(0, 6.28); G.inp = { x: Math.cos(t), z: Math.sin(t), m: 1, sprint: r.chance(.5) }; } }
    if (held) { const s = me.st; if (s.k !== 'shoot' || s.rel) { held = 0; } else if (s.t >= s.T + s.err) { G.lift('shoot'); held = 0; } }
    else if (r.chance(.045)) { const k = r.pick(['shoot', 'shoot', 'pass', 'lob', 'move', 'move', 'screen', 'power']); G.press(k, k === 'move' ? r.pick(['left', 'right', 'up', 'down', 'tap', 'spinL', 'spinR']) : 0); if (k === 'shoot') { if (me.st.k === 'shoot') { held = 1; me.st.err = r.n(.05); } else G.lift('shoot'); } }
    if (G.ph === 'ft' && G.ft && G.ft.p === me && me.st.k === 'free' && G.pt > 1) { G.press('shoot'); if (me.st.k === 'shoot') { held = 1; me.st.err = r.n(.05); } }
    G.step();
    for (const e of G.drain()) { cnt[e.k] = (cnt[e.k] || 0) + 1; if (e.k === 'release') { shots++; if (e.grade === 'green') { greens++; flying = e.p; } else { flying = null; if (e.p.fire > 0) fireShots++; } } if (e.k === 'score' && flying === e.p) { gmade++; flying = null; } if (flying && ['rim', 'air', 'block', 'brick'].includes(e.k) && e.k !== 'block') note('GREEN MISSED', e.k + ' game ' + g + ' t ' + G.t.toFixed(1)); if (e.k === 'score' && !e.ft) { const v = e.val; if (![1, 2, 3].includes(v)) note('VALUE', v); } if (e.k === 'whistle' && G.ref.d.id === 'lou') note('SLEEPING REF CALLED', e.f.kind); }
    const s = G.ph + G.B.k + G.score + (G.B.p ? G.B.p.id : '') + G.since.toFixed(0); if (s === lastS) { if (++still > 60 * 12) { note('FROZEN', G.ph + ' ball ' + G.B.k + ' game ' + g + ' t ' + G.t.toFixed(0) + ' ' + JSON.stringify(G.P.map(p => p.st.k))); break; } } else { still = 0; lastS = s; }
    if (i % 30 === 0) for (const p of G.P) { if (![p.x, p.y, p.z, p.vx, p.vz, p.f, p.ch].every(Number.isFinite)) note('NUMBER', p.c.nick + ' ' + p.st.k); if (Math.abs(p.x) > 15 || Math.abs(p.z) > 8.2 || p.y > 4 || p.y < -.01) note('OUT OF PLACE ' + p.st.k, p.c.nick + [p.x, p.y, p.z].map(v => v.toFixed(1))); }
    if (G.B.k === 'held' && !G.P.includes(G.B.p)) note('BALL HOLDER', 'nobody');
  }
  if (G.ph !== 'over') note('NEVER ENDS', `game ${g} ${G.score} ${G.ph} t ${G.t | 0}`); else if (Math.max(...G.score) < 21) note('ENDED EARLY', G.score + '');
}
console.log(`${N} games, ${shots} jump shots, ${greens} green, ${gmade} of those counted (rest were still in the air or the game ended), problems ${bad}`); console.log(Object.entries(cnt).map(([k, v]) => k + ' ' + (v / N).toFixed(1)).join(', '));
