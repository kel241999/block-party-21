/* How hard is each level? A stand-in for a person: the computer's decisions, a person's thumbs. node test/level.js [games] [thumb error] */
const BP = require('./load'), N = +process.argv[2] || 60, SD = +process.argv[3] || .042, AI = BP.AI;
for (const mode of [3, 5]) for (const diff of [0, 1, 2, 3]) {
  let w = 0, gt = 0, gm = 0, ft = 0, fm = 0, me = 0, them = 0, time = 0, gr = 0, sh = 0, cg = 0, cs = 0;
  for (let g = 0; g < N; g++) {
    const a = BP.TEAMS[g % 10], b = BP.TEAMS[(g + 1 + (g / 10 | 0) % 9) % 10], ln = t => mode === 5 ? t.p : t.trio.map(i => t.p[i]), G = new BP.Sim({ mode, line: [ln(a), ln(b)], user: 0, lv: { win: diff, sho: diff, def: diff, pow: diff }, seed: 'L' + g + diff, ref: null });
    G.drive = function (dt) { const p = this.me(); if (p) AI.think(this, p, dt); }; const s0 = G.startShot; G.startShot = function (p, o) { s0.call(this, p, o); if (p.id === this.ctrl) p.st.at = p.st.T + .008 + this.r.n(SD); };
    let gs = null, ge, gf; for (let i = 0; i < 1e5 && G.ph !== 'over'; i++) { if (G.ph === 'gb') { const g = G.gb; if (g !== gs) { gs = g; ge = [0, 1, 2].map(() => .008 + G.r.n(SD)); gf = g.at[G.r.i(0, 2)] + .01 + G.r.n(SD * 1.1); } if (g.mine ? g.c >= g.at[g.n] + ge[g.n] : g.swing === null && g.c >= gf) { G.press('shoot'); } } if (G.ph === 'dead' && G.io && G.io.me && G.io.at && G.why === 'score') G.press('pass'); G.step(); for (const e of G.drain()) if (e.k === 'gb') { if (e.foe) ft++; else gt++; } else if (e.k === 'gbok') { if (e.p.t) fm++; else gm++; } else if (e.k === 'release') { if (e.p.t === 0) { sh++; gr += e.grade === 'green'; } else { cs++; cg += e.grade === 'green'; } } }
    if (G.win === 0) w++; me += G.score[0]; them += G.score[1]; time += G.t;
  }
  console.log(`${mode}v${mode} ${['Rookie', 'Pro', 'All-Star', 'Legend'][diff]}: person wins ${Math.round(w / N * 100)}%, ${(me / N).toFixed(1)} to ${(them / N).toFixed(1)}, ${(time / N / 60).toFixed(1)} min, greens ${Math.round(gr / sh * 100)}% vs ${Math.round(cg / cs * 100)}%, gamebreakers ${gm}/${gt} vs ${fm}/${ft}`);
}
