/* How much each player helps: his team's scoring margin in computer-only games when he plays with two average teammates.
   node test/who.js [games each] [only these nicknames, comma separated] */
const BP = require('./load'), N = +process.argv[2] || 40, only = process.argv[3] ? process.argv[3].split(',') : null, all = BP.TEAMS.flatMap(t => t.p), rows = [];
for (const c of all) { if (only && !only.includes(c.nick)) continue; const H = BP.TEAMS.find(t => t.p.includes(c)), mates = H.p.filter(p => p !== c); let win = 0, mar = 0, pts = 0, reb = 0, blk = 0, stl = 0;
  for (let g = 0; g < N; g++) { const opp = BP.TEAMS.filter(t => t !== H)[g % 9], tr = [c, mates[g % 4], mates[(g + 1 + (g >> 2) % 3) % 4]].filter((x, i, a) => a.indexOf(x) === i); if (tr.length < 3) tr.push(mates.find(m => !tr.includes(m)));
    const G = new BP.Sim({ mode: 3, line: [tr, opp.trio.map(i => opp.p[i])], user: -1, seed: c.nick + g, ref: null }); for (let i = 0; i < 1e5 && G.ph !== 'over'; i++) { G.step(); G.drain(); } win += G.win === 0; mar += G.score[0] - G.score[1]; const s = G.P.find(p => p.c === c).ss; pts += s.pts; reb += s.reb; blk += s.blk; stl += s.stl; }
  rows.push([c.nick, win / N * 100, mar / N, pts / N, reb / N, blk / N, stl / N]); }
rows.sort((a, b) => b[1] - a[1]); for (const r of rows) console.log(r[0].padEnd(12), `wins ${r[1].toFixed(0)}%`.padEnd(10), `margin ${r[2].toFixed(1)}`.padEnd(13), `pts ${r[3].toFixed(1)}, reb ${r[4].toFixed(1)}, blk ${r[5].toFixed(1)}, stl ${r[6].toFixed(1)}`);
