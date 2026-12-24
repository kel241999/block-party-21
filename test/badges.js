/* Who has which badges, and how often each one goes off: node test/badges.js [games] */
const BP = require('./load'), N = +process.argv[2] || 30, C = {}, has = {}, G_ = {}, L = []; for (const t of BP.TEAMS) for (const p of t.p) { const b = BP.badgesOf(p); L.push(p.nick + ': ' + b.map(k => BP.BADGES[k].n).join(', ')); for (const k of b) has[k] = (has[k] || 0) + 1; }
console.log(L.join('\n')); let pops = 0, time = 0;
for (let g = 0; g < N; g++) { const a = BP.TEAMS[g % 10], b = BP.TEAMS[(g + 1 + (g / 10 | 0) % 9) % 10], five = g % 2, ln = t => five ? t.p : t.trio.map(i => t.p[i]), G = new BP.Sim({ mode: five ? 5 : 3, line: [ln(a), ln(b)], user: -1, seed: 'bd' + g, ref: null }); for (const p of G.P) for (const k of p.bdg) G_[k] = (G_[k] || 0) + 1;
  for (let i = 0; i < 1e5 && G.ph !== 'over'; i++) { G.step(); for (const e of G.drain()) if (e.k === 'badge') { C[e.id] = (C[e.id] || 0) + 1; pops++; } } time += G.t; }
console.log('\n' + Object.keys(BP.BADGES).map(k => `${BP.BADGES[k].n}: ${has[k] || 0} players, ${((C[k] || 0) / (G_[k] || 1)).toFixed(1)} a game`).join('\n')); console.log(`\n${(pops / N).toFixed(1)} a game, one every ${(time / pops).toFixed(1)} s`);
