/* Badges. Everybody has three. The first is his alone: a piece of his superpower that never turns off. The other two fit how he plays.
   Each time one goes off it charges his power. While the power is running all three hit harder, and each one that goes off keeps it running longer.
   They start as Chalk and go up the more he uses them: Chalk, Chrome, Neon, Mythic. */
(function (BP) {
'use strict';
const { clamp, hyp } = BP.U, K = BP.K, S = BP.Sim.prototype;
BP.TIER = ['Chalk', 'Chrome', 'Neon', 'Mythic']; const NEED = BP.TNEED = [0, 6, 20, 50], PUNCH = [.5, .7, .9, 1.1], OVER = 1.6;
BP.tierOf = n => n >= NEED[3] ? 3 : n >= NEED[2] ? 2 : n >= NEED[1] ? 1 : 0;

/* w: when it helps. r: ratings it lifts. m: numbers it changes. ev and pop: what sets it off. fx: anything extra that happens then.
   c in w: has (he has the ball), off (his team does), foe and fd (closest defender and how far), d (to the rim he shoots at), home (to his own), v (speed) */
const rim = e => ['lay', 'dunk', 'oop', 'put', 'tip'].includes(e.how), mine = (p, e) => e.p === p && !e.ft, dish = (p, e) => e.by === p && !e.ft, close = (G, p, r = 2.2) => G.near(p.x, p.z, 1 - p.t).d < r, grn = (p, e) => e.p === p && e.grade === 'green', since = (G, t, s) => G.t - (t ?? -99) < s;
const B = BP.BADGES = {
  /* ---------- one for each power ---------- */
  fly:    { n: 'Runway', s: 'Needs less floor. Dunks from farther out when he\u2019s moving.', w: (G, p, c) => c.has && c.v > 4.2, m: { dnkR: .9 }, ev: 'dunk', pop: (G, p, e) => e.p === p && e.d > 2.7 },
  arms:   { n: 'Octopus', s: 'Hands everywhere. Better at stripping dribblers and picking off passes.', w: (G, p, c) => !c.off, r: { stl: .12 }, ev: 'steal', pop: (G, p, e) => e.p === p },
  glass:  { n: 'Gravity Well', s: 'Jumps higher and holds his spot when a miss is coming down.', w: G => G.B.k === 'loose' || G.B.k === 'shot', r: { ver: .1, str: .1 }, m: { jump: .08 }, ev: 'rebound', pop: (G, p, e) => e.p === p && e.reb },
  red:    { n: 'Nitrous', s: 'His first step past somebody comes with a kick.', w: (G, p, c) => c.has && (p.burst > 0 || c.fd < 2.1), m: { acc: .3, spd: .05 }, ev: 'score', pop: (G, p, e) => mine(p, e) && rim(e) },
  stilts: { n: 'Streetlight', s: 'Stands over his own rim. More shots die there.', w: (G, p, c) => !c.off && c.home < 4, r: { blk: .12 }, m: { blkR: .3 }, ev: 'block snatch', pop: (G, p, e) => e.p === p },
  portal: { n: 'Wormhole', s: 'His passes slip through traffic.', w: (G, p, c) => c.has, r: { pas: .15 }, ev: 'score', pop: (G, p, e) => dish(p, e) },
  slow:   { n: 'Cold Blooded', s: 'A hand in his face bothers him less.', w: (G, p, c) => c.has && c.fd < 2.2, m: { con: -.32 }, ev: 'release', pop: (G, p, e) => grn(p, e) && e.c > .22 },
  hook:   { n: 'Moonshot', s: 'Wider green on every hook.', w: (G, p) => p.st.k === 'shoot' && (p.st.hook || p.st.ty === 'hk'), m: { grn: .4 }, ev: 'score', pop: (G, p, e) => mine(p, e) && e.how === 'jump' && p.ls && (p.ls.hook || p.ls.ty === 'hk') },
  brk:    { n: 'Head Start', s: 'His whole team runs faster for a few seconds after they get the ball.', w: (G, p, c) => c.off && G.since < 4, all: { spd: .05 }, ev: 'score', pop: (G, p, e) => (mine(p, e) || dish(p, e)) && G.since < 7 },
  flop:   { n: 'Method Actor', s: 'Every bump he takes charges his power.', w: (G, p, c) => c.fd < 1.2, ev: 'body bump shove poster spun', pop: (G, p, e) => e.p === p || e.q === p, fx: (G, p, e, k) => G.charge(p, 5 * k) },
  stone:  { n: 'Concrete Crew', s: 'Screens set for him hit like a wall.', w: (G, p, c) => c.has, all: { r: { scr: .22 } }, ev: 'screen', pop: (G, p, e) => e.p.t === p.t && e.p !== p && G.poss === p.t && e.hit > .3 },
  pop:    { n: 'Hot Potato', s: 'Wider green when he shoots right off the catch.', w: (G, p) => since(G, p.caught, 1.5), m: { grn: .32 }, ev: 'release', pop: (G, p, e) => grn(p, e) && since(G, p.caught, 1.8) },
  tall:   { n: 'Rooftop', s: 'Shoots over shorter defenders like they sat down.', w: (G, p, c) => c.has && c.foe.ht < p.ht - .04 && c.fd < 2.4, m: { con: -.38 }, ev: 'release', pop: (G, p, e) => grn(p, e) && e.c > .10 },
  trash:  { n: 'Rent Free', s: 'Score, steal or block, and the closest opponent plays worse for 7 seconds.', w: (G, p, c) => since(G, c.foe.tilt - 7, 7), ev: 'score steal block', pop: (G, p, e) => mine(p, e), fx: (G, p, e, k) => { const q = G.near(p.x, p.z, 1 - p.t).p; q.tilt = G.t + 7; q.tiltK = .09 * k; } },
  cent:   { n: 'Hundred Club', s: 'Every bucket makes him a little better at everything, all game.', w: (G, p) => p.ss.fg > 0, m: { rate: p => .010 * Math.min(8, p.ss.fg) }, ev: 'score', pop: (G, p, e) => mine(p, e) },
  big:    { n: 'Bulldozer', s: 'Stronger in the paint with somebody on him.', w: (G, p, c) => c.has && c.d < 5 && c.fd < 1.9, r: { str: .2, dnk: .12 }, ev: 'score', pop: (G, p, e) => mine(p, e) && rim(e) && close(G, p, 2.4) },
  bolt:   { n: 'Static', s: 'Every dribble move in a row makes him faster.', w: (G, p, c) => c.has && p.combo > 0, m: { spd: p => .028 * Math.min(4, p.combo), acc: .15 }, ev: 'trick', pop: (G, p, e) => e.p === p && e.n >= 3 },
  cross:  { n: 'Banana Peel', s: 'His man loses his balance faster.', shake: .08, w: (G, p, c) => c.has && c.fd < 2.6, ev: 'ankle shook', pop: (G, p, e) => e.p === p },
  crown:  { n: 'Royal Court', s: 'Teammates close to him play better.', w: (G, p, c) => c.off, near: { r: 5, rate: .04 }, ev: 'score', pop: (G, p, e) => dish(p, e) },
  sand:   { n: 'Wet Cement', s: 'Slows down anybody who gets near him in his own paint.', w: (G, p, c) => !c.off && c.home < 4.4, foes: { r: 2.4, spd: -.13 }, ev: 'block snatch rebound', pop: (G, p, e) => e.p === p && !e.off },
  theft:  { n: 'Five Finger Discount', s: 'Much faster hands when he\u2019s right up on the ball.', w: (G, p, c) => !c.off && G.B.k === 'held' && hyp(G.B.p.x - p.x, G.B.p.z - p.z) < 2.1, r: { stl: .17 }, ev: 'steal', pop: (G, p, e) => e.p === p },
  quake:  { n: 'Aftershock', s: 'His dunks rattle anybody standing under the rim.', w: (G, p) => p.st.k === 'fin', ev: 'dunk', pop: (G, p, e) => e.p === p, fx: (G, p) => { const hx = G.hoop(p.t); for (const q of G.S[1 - p.t]) if (!G.down(q) && q.y < .1 && q.st.k !== 'fin' && !q.M.root && hyp(q.x - hx, q.z) < 2.7) { const l = hyp(q.x - hx, q.z) || 1; G.knock(q, (q.x - hx) / l, q.z / l, 1.8, 'stum'); } } },
  rain:   { n: 'Cloudburst', s: 'Every green in a row makes the next one wider.', w: (G, p) => p.gr > 0, m: { grn: p => .13 * Math.min(3, p.gr) }, ev: 'release', pop: (G, p, e) => grn(p, e) && p.gr > 1 },
  fog:    { n: 'Smoke Screen', s: 'Hard to find right after he catches it. Hands in his face count for less.', w: (G, p) => since(G, p.caught, 1.6), m: { con: -.42 }, ev: 'release', pop: (G, p, e) => grn(p, e) && since(G, p.caught, 2) },
  timber: { n: 'Lumberjack', s: 'Lays the wood on screens and box outs.', w: (G, p, c) => p.st.k === 'scr' || G.B.k === 'shot' || G.B.k === 'loose', r: { scr: .18, str: .12 }, ev: 'screen rebound', pop: (G, p, e) => e.p === p && (e.k !== 'screen' || e.hit > .4) },
  blink:  { n: 'Flicker', s: 'Gets a burst of speed out of every move.', w: (G, p, c) => c.has && p.burst > 0, m: { spd: .07, acc: .25 }, ev: 'ankle shook nutmeg dome', pop: (G, p, e) => e.p === p },
  twist:  { n: 'Dizzy Spell', s: 'His spins knock people further off balance.', spin: .2, w: (G, p, c) => c.has && c.fd < 2.6, ev: 'trick', pop: (G, p, e) => e.p === p && e.got > 0 && (e.m === 'spin' || e.m === 'dspin') },
  hood:   { n: 'Lights Low', s: 'Wider green on jumpers inside the arc.', w: (G, p, c) => c.has && c.d < K.ARC && c.d > 2, m: { mid: .24 }, ev: 'release', pop: (G, p, e) => grn(p, e) && e.val === 1 },
  guard:  { n: 'Muscle', s: 'It\u2019s hard to strip a teammate who\u2019s standing near him.', w: (G, p, c) => c.off && !c.has, holder: { r: 3.4, drb: .22, str: .15 }, ev: 'score', pop: (G, p, e) => !e.ft && e.p !== p && e.p.t === p.t && hyp(e.p.x - p.x, e.p.z - p.z) < 3.6 },
  call:   { n: 'Told You So', s: 'Scores once, and gets a wider green for the next 10 seconds.', w: (G, p) => since(G, p.madeT, 10), m: { grn: .28 }, ev: 'score', pop: (G, p, e) => mine(p, e) && since(G, p.made0, 14) },
  lock:   { n: 'Deadbolt', s: 'Jumps higher and blocks better near his own rim.', w: (G, p, c) => !c.off && c.home < 4.5, r: { blk: .10, ver: .08 }, ev: 'block snatch', pop: (G, p, e) => e.p === p },
  dazzle: { n: 'No Look', s: 'Whoever catches his pass gets a wider green for a moment.', gift: .26, w: (G, p, c) => c.has, ev: 'score', pop: (G, p, e) => dish(p, e) },
  late:   { n: 'Overtime', s: 'Plays better any time his team is behind.', w: (G, p) => G.score[p.t] < G.score[1 - p.t], m: { rate: .055, grn: .10 }, ev: 'score', pop: (G, p, e) => mine(p, e) && G.score[p.t] - e.val < G.score[1 - p.t] },
  trap:   { n: 'Loose Board', s: 'His pump fake freezes the closest defender.', w: (G, p, c) => c.has && c.fd < 2.4, ev: 'fake', pop: (G, p, e) => e.p === p && close(G, p, 2.4), fx: (G, p, e, k) => { const q = G.near(p.x, p.z, 1 - p.t).p; if (!q.M.root) q.stuck = Math.max(q.stuck, .35 + .4 * k); } },
  bank:   { n: 'Geometry', s: 'Knows the angles. Better at layups and close jumpers.', w: (G, p, c) => c.has && c.d < 5, r: { sho: .12 }, ev: 'score', pop: (G, p, e) => mine(p, e) && (e.how === 'lay' || e.how === 'jump' && p.ls && p.ls.d < 5) },
  sleep:  { n: 'Lullaby', s: 'His moves leave his man standing there a little longer.', w: (G, p, c) => c.has && c.fd < 2.7, ev: 'trick', pop: (G, p, e) => e.p === p && e.got > 0 && e.n > 1, fx: (G, p, e, k) => { const q = G.near(p.x, p.z, 1 - p.t).p; if (!q.M.root) q.stuck += .35 * k; } },
  flam:   { n: 'Flagpole', s: 'Wider green on fadeaways.', w: (G, p) => p.st.k === 'shoot' && p.st.fade, m: { grn: .4 }, ev: 'score', pop: (G, p, e) => mine(p, e) && e.how === 'jump' && p.ls && p.ls.fade },
  slip:   { n: 'Baby Oil', s: 'Slippery. Much harder to strip in traffic.', w: (G, p, c) => c.has && c.fd < 2, r: { drb: .2 }, ev: 'score', pop: (G, p, e) => mine(p, e) && rim(e) },
  tear:   { n: 'Raindrop', s: 'Wider green on floaters.', w: (G, p) => p.st.k === 'shoot' && p.st.ty === 'float', m: { grn: .4 }, ev: 'score', pop: (G, p, e) => mine(p, e) && e.how === 'jump' && p.ls && p.ls.ty === 'float' },
  glide:  { n: 'Layover', s: 'Hangs longer on the way to the rim.', w: (G, p, c) => c.has && (c.v > 4 || p.st.k === 'fin'), r: { ver: .1 }, m: { dnkR: .55, jump: .07 }, ev: 'score', pop: (G, p, e) => mine(p, e) && rim(e) },
  step:   { n: 'Stare Down', s: 'Drop somebody and his next shot gets a much wider green.', w: (G, p) => since(G, p.ankT, 4.5), m: { grn: .6 }, ev: 'score', pop: (G, p, e) => mine(p, e) && since(G, p.ankT, 6) },
  roll:   { n: 'Gutter Ball', s: 'At full speed he goes right through bumps.', w: (G, p, c) => c.v > 5, r: { str: .28 }, ev: 'bump poster shove', pop: (G, p, e) => e.p === p },
  nono:   { n: 'Finger Wag', s: 'One block makes the next one easier for 12 seconds.', w: (G, p) => since(G, p.blkT, 12), r: { blk: .16, ver: .1 }, ev: 'block snatch', pop: (G, p, e) => e.p === p },
  shrink: { n: 'Pocket Lint', s: 'Quicker hands and feet against anybody taller.', w: (G, p, c) => c.foe.ht > p.ht + .08 && c.fd < 2.6, r: { stl: .13 }, m: { acc: .16 }, ev: 'steal ankle shook', pop: (G, p, e) => e.p === p },
  six:    { n: 'Third Eye', s: 'Sees the cutter early. Better passes and better lobs.', w: (G, p, c) => c.has, r: { pas: .16 }, ev: 'score', pop: (G, p, e) => dish(p, e) },
  hill:   { n: 'Snowball', s: 'The longer he runs, the faster he gets.', w: (G, p) => (p.rn || 0) > .6, m: { spd: p => .11 * clamp((p.rn - .4) / 2) }, ev: 'score', pop: (G, p, e) => mine(p, e) && rim(e) },
  beat:   { n: 'Slow Cooker', s: 'Wider green right after a step back, a hesitation or a snatchback.', w: (G, p) => p.mv && since(G, p.mv.t, 1.9) && ['step', 'hesi', 'snatch'].includes(p.mv.m), m: { grn: .4 }, ev: 'release', pop: (G, p, e) => grn(p, e) && p.mv && since(G, p.mv.t, 2.2) && ['step', 'hesi', 'snatch'].includes(p.mv.m) },
  judges: { n: 'Photo Finish', s: 'His best dunks charge up the whole team.', w: (G, p) => p.st.k === 'fin', ev: 'dunk', pop: (G, p, e) => e.p === p && (e.pts > 0 || e.kind === 'oop'), fx: (G, p, e, k) => { for (const q of G.S[p.t]) G.charge(q, 7 * k); } },
  rage:   { n: 'Motor', s: 'Doesn\u2019t get tired. A board, a steal or a block makes him faster for 7 seconds.', rest: 1, w: (G, p) => since(G, p.husT, 7), m: { spd: .06, acc: .15 }, ev: 'rebound steal block snatch', pop: (G, p, e) => e.p === p },
  brick:  { n: 'Mason', s: 'Anybody shooting near him gets a smaller green.', w: (G, p, c) => !c.off && c.fd < 2.8, foes: { r: 2.8, grn: -.2 }, ev: 'miss block', pop: (G, p, e) => e.k === 'block' ? e.p === p : e.p.t !== p.t && hyp(e.p.x - p.x, e.p.z - p.z) < 3.4 },

  /* ---------- the rest. fit: how well it suits somebody, from his card ---------- */
  bag:    { n: 'Body Bag', c: '#ff4b3e', s: 'Dunks better with somebody in front of him.', fit: r => r.dnk - 85, w: (G, p, c) => c.has && c.d < 6 && c.fd < 1.9, r: { dnk: .12, str: .1 }, ev: 'poster dunk', pop: (G, p, e) => e.p === p && (e.k === 'poster' || close(G, p, 1.9)) },
  tax:    { n: 'Ankle Tax', c: '#ff5fa2', s: 'Collects a little more balance on every move.', fit: r => r.drb - 87, shake: .05, w: (G, p, c) => c.has && c.fd < 2.6, ev: 'ankle shook', pop: (G, p, e) => e.p === p },
  area:   { n: 'Area Code', c: '#7fb2ff', s: 'Wider green from way behind the arc.', fit: r => r.sho - 88, w: (G, p, c) => c.has && c.d > 8, m: { arc: .24 }, ev: 'release', pop: (G, p, e) => grn(p, e) && e.d > 8 },
  corner: { n: 'Corner Store', c: '#35d6d0', s: 'Open late. Wider green from both corners.', fit: r => (r.sho - 80) * .55, w: (G, p, c) => c.has && Math.abs(p.z) > 5.3 && c.d > 6.4, m: { arc: .34 }, ev: 'release', pop: (G, p, e) => grn(p, e) && Math.abs(p.z) > 5.2 && e.val > 1 },
  jan:    { n: 'Rim Janitor', c: '#35e07f', s: 'Cleans up every miss around the basket.', fit: (r, c) => (c.pos === 'C' || c.pos === 'PF' ? 3 : -20) + (r.str - 85) * .5, w: G => G.B.k === 'loose' || G.B.k === 'shot' && G.B.hit, r: { ver: .08, str: .12 }, ev: 'rebound putgot', pop: (G, p, e) => e.p === p && (e.reb || e.k === 'putgot') },
  vac:    { n: 'No Vacancy', c: '#ff6a4d', s: 'The rim is closed when he\u2019s home.', fit: r => r.blk - 86, w: (G, p, c) => !c.off && c.home < 4, r: { blk: .10 }, ev: 'block snatch', pop: (G, p, e) => e.p === p },
  cook:   { n: 'Cookie Jar', c: '#ffb84d', s: 'Always has a hand in it. Better steals.', fit: r => r.stl - 83, w: (G, p, c) => !c.off && c.fd < 3, r: { stl: .11 }, ev: 'steal', pop: (G, p, e) => e.p === p },
  dime:   { n: 'Dime Store', c: '#ffcf3f', s: 'Puts it right in the pocket. Whoever catches it gets a wider green.', fit: r => r.pas - 85, gift: .2, w: (G, p, c) => c.has, ev: 'score', pop: (G, p, e) => dish(p, e) },
  pent:   { n: 'Penthouse', c: '#c07bff', s: 'Goes up and gets any lob near the rim.', fit: r => (r.oop - 87) * .9, w: (G, p, c) => !!p.oop || p.st.k === 'fin' || p.st.k === 'up', r: { oop: .16, ver: .08 }, ev: 'score', pop: (G, p, e) => mine(p, e) && (e.how === 'oop' || e.how === 'put') },
  wall:   { n: 'Brick Wall', c: '#d0684a', s: 'Run into his screen and you\u2019ll feel it tomorrow.', fit: r => r.scr - 85, w: (G, p) => p.st.k === 'scr' || p.ai.task && p.ai.task.k === 'screen', r: { scr: .18 }, ev: 'screen', pop: (G, p, e) => e.p === p && e.hit > .35 },
  ice:    { n: 'Ice Water', c: '#8fd6ff', s: 'Gets better once either team is 5 points from winning.', fit: r => (r.oiq - 91) * 1.1, w: G => Math.max(G.score[0], G.score[1]) >= G.to - 5, m: { rate: .035, grn: .16 }, ev: 'score', pop: (G, p, e) => mine(p, e) && Math.max(G.score[0], G.score[1]) >= G.to - 5 },
  micro:  { n: 'Microwave', c: '#ff8a3d', s: 'Heats up fast. Catches fire sooner than anybody else.', fit: r => (r.sho - 85) * .7, w: (G, p) => p.heat > 25, ev: 'score', pop: (G, p, e) => mine(p, e) && e.how === 'jump', fx: (G, p, e, k) => G.heat(p, 13 * k) },
  track:  { n: 'Track Star', c: '#ffe14d', s: 'Faster with the ball in the open court.', fit: r => (r.spd - 90) * 1.5, w: (G, p, c) => c.has && c.d > 8.5, m: { spd: .07 }, ev: 'score', pop: (G, p, e) => mine(p, e) && G.since < 6 },
  trunk:  { n: 'Tree Trunk', c: '#9bd06a', s: 'You can\u2019t move him off his spot.', fit: r => (r.str - 91) * 1.5, w: (G, p, c) => c.fd < 1.6, r: { str: .16 }, ev: 'bump body', pop: (G, p, e) => (e.p === p || e.q === p) && G.r.chance(.35) },
  glue:   { n: 'Super Glue', c: '#b8a0ff', s: 'Stays right in front of the man he\u2019s guarding.', fit: r => (r.diq - 88) * .9, w: (G, p, c) => !c.off && G.B.k === 'held' && G.B.p.id === p.man && hyp(G.B.p.x - p.x, G.B.p.z - p.z) < 3.6, r: { diq: .12 }, m: { spd: .05, acc: .12 }, ev: 'miss', pop: (G, p, e) => e.p.id === p.man && hyp(e.p.x - p.x, e.p.z - p.z) < 4 },
  houd:   { n: 'Houdini', c: '#ff8af0', s: 'Finds a way around shot blockers on layups.', fit: r => (r.acc - 84) * .9 - Math.max(0, r.dnk - 80) * .4, w: (G, p) => p.st.k === 'fin' && p.st.kind === 'lay', r: { sho: .16, ver: .16 }, ev: 'score', pop: (G, p, e) => mine(p, e) && e.how === 'lay' }
};
const POOL = Object.keys(B).filter(k => B[k].fit), EV = {}; for (const k in B) { B[k].id = k; B[k].evs = B[k].ev.split(' '); for (const e of B[k].evs) EV[e] = 1; }
BP.badgeCol = (id, c) => B[id].c || BP.POWERS[id].col;
/* his own, then the two that suit him best. If it goes off for the same thing as one he has, he gets something else first */
const HAS = new Map(); BP.badgesOf = c => {
  if (!c.r) return []; if (HAS.has(c)) return HAS.get(c); const r = {}; BP.KEYS.forEach((k, i) => r[k] = c.r[i]); const L = [c.pw0 || c.pw], first = id => B[id].evs[0] + (/dish/.test(B[id].pop) ? 'd' : '');
  const S = POOL.map(k => [k, B[k].fit(r, c)]).sort((a, b) => b[1] - a[1]); for (let i = 0; i < 2; i++) { const s = S.filter(([k]) => !L.includes(k)).map(([k, v]) => [k, v - (L.some(x => first(x) === first(k)) ? 6 : 0)]).sort((a, b) => b[1] - a[1])[0]; L.push(s[0]); }
  HAS.set(c, L); return L;
};

/* ---------- in a game ---------- */
const mk0 = S.mk; S.mk = function (c, t, i) {
  const p = mk0.call(this, c, t, i), saved = this.o.bx && this.o.bx[c.nick]; p.bdg = this.o.nobadges ? [] : BP.badgesOf(c); const cpu = this.user >= 0 && t !== this.user;
  p.bn = p.bdg.map((_, j) => this.user < 0 ? NEED[1] : cpu ? NEED[Math.min(3, this.lv.pow)] : saved && saved[j] || 0); p.bt = p.bn.map(BP.tierOf); p.bp = [0, 0, 0]; p.bc = [-9, -9, -9]; p.ba = 0; p.bb = {}; return p;
};
const punch = BP.badgePunch = (p, i) => PUNCH[p.bt[i]] * (p.on ? OVER : 1);
const MUL = { spd: 1, acc: 1, grn: 1, con: 1, arc: 1, mid: 1, jump: 1 };
const give = (q, o, k, src) => { for (const f in o) { if (f === 'r') continue; let v = o[f]; if (typeof v === 'function') v = v(src); if (MUL[f]) q.M[f] *= Math.max(.2, 1 + v * k); else if (f in q.M) q.M[f] += v * k; else q.bb[f] = (q.bb[f] || 0) + v * k; } }, lift = (q, r, k) => { for (const f in r) q.bb[f] = (q.bb[f] || 0) + r[f] * k; };
const q0 = S.q; S.q = function (p, k) { const b = p.bb && p.bb[k]; return b && !(p.on && p.on.id === 'cent') ? clamp(p.n[k] + p.M.rate + b, 0, 1.06) : q0.call(this, p, k); };
const mods0 = BP.mods, C = {};
BP.mods = function (G) {
  mods0(G); if (G.o.nobadges) return; for (const p of G.P) { for (const k in p.bb) p.bb[k] = 0; p.ba = 0; }
  for (const p of G.P) {
    if (p.tilt > G.t) p.M.rate -= p.tiltK; if (p.gift > G.t) p.M.grn *= 1 + p.giftK;
    const n = G.near(p.x, p.z, 1 - p.t); C.foe = n.p; C.fd = n.d; C.has = G.holds(p); C.off = G.poss === p.t; C.d = G.hd(p); C.home = hyp(p.x + G.hoop(p.t), p.z); C.v = hyp(p.vx, p.vz); p.rn = C.v > 4 ? (p.rn || 0) + K.DT : Math.max(0, (p.rn || 0) - K.DT * 5);
    for (let i = 0; i < p.bdg.length; i++) {
      const b = B[p.bdg[i]]; if (b.rest) p.stam = Math.min(1, p.stam + K.DT * .07); if (G.down(p) || !b.w(G, p, C)) continue; p.ba |= 1 << i; const k = punch(p, i);
      if (b.r) lift(p, b.r, k); if (b.m) give(p, b.m, k, p);
      if (b.all) for (const q of G.S[p.t]) { if (b.all.r) { if (q !== p) lift(q, b.all.r, k); } else give(q, b.all, k, p); }
      if (b.near) for (const q of G.S[p.t]) if (q !== p && hyp(q.x - p.x, q.z - p.z) < b.near.r) q.M.rate += b.near.rate * k;
      if (b.foes) for (const q of G.S[1 - p.t]) if (hyp(q.x - p.x, q.z - p.z) < b.foes.r) { if (b.foes.spd) q.M.spd *= 1 + b.foes.spd * k; if (b.foes.grn) q.M.grn *= 1 + b.foes.grn * k; }
      if (b.holder && G.B.k === 'held' && G.B.p.t === p.t && G.B.p !== p && hyp(G.B.p.x - p.x, G.B.p.z - p.z) < b.holder.r) lift(G.B.p, { drb: b.holder.drb, str: b.holder.str }, k);
    }
  }
};
/* a bit more off balance */
const shake0 = S.shake; S.shake = function (p, q, d, name, v, dr) { for (let i = 0; i < p.bdg.length; i++) { const b = B[p.bdg[i]], x = (b.shake || 0) + (b.spin && (name === 'spin' || name === 'dspin') ? b.spin : 0); if (x) q.shk = Math.min(1, (q.shk || 0) + x * punch(p, i) * (this.cpu(p) ? [.4, .6, .85, 1][this.lv.def] : 1)); } return shake0.call(this, p, q, d, name, v, dr); };
/* things he did lately that his badges remember */
const note = (G, k, o) => {
  const p = o.p, t = G.t; if (!p || !p.bdg) return;
  if (k === 'shoot') p.ls = { ty: o.ty, hook: o.hook, fade: p.st.fade, d: G.hd(p), t }; else if (k === 'release') p.gr = o.grade === 'green' ? (p.gr || 0) + 1 : 0; else if (k === 'score' && !o.ft) { p.made0 = p.madeT; p.madeT = t; } else if (k === 'ankle' || k === 'dome' || k === 'nutmeg') p.ankT = t; else if (k === 'trick') p.mv = { m: o.m, t }; else if (k === 'catch' && p.from) { const f = p.from; for (let i = 0; i < f.bdg.length; i++) { const g = B[f.bdg[i]].gift; if (g) { p.gift = t + 1.5; p.giftK = g * punch(f, i); } } }
  if (k === 'block' || k === 'snatch') p.blkT = t; if (k === 'block' || k === 'snatch' || k === 'steal' || k === 'rebound') p.husT = t;
};
const e1 = S.e;
S.e = function (k, o) {
  e1.call(this, k, o); if (this.o.nobadges || !o || k === 'badge') return; const E = EV[k] ? Object.assign({ k }, o) : null; if (k === 'score' || k === 'block' || k === 'snatch') { if (E) this.popAll(E); return note(this, k, o); }
  note(this, k, o); if (E && this.ph !== 'over') this.popAll(E);
};
/* score sets the time after the badges have looked, so "again within ten seconds" means the one before */
S.popAll = function (E) {
  if (E.k === 'score' && E.p) E.p.made0 = E.p.madeT;
  for (const p of this.P) {                                                          // his own always gets its moment. The other two take turns
    if (p.bdg[0] && this.t - p.bc[0] > 4 && B[p.bdg[0]].evs.includes(E.k) && B[p.bdg[0]].pop(this, p, E)) { this.popBadge(p, 0, E); continue; }
    if (this.t - (p.bl ?? -9) < 2.4) continue; let pick = -1; for (let i = 1; i < p.bdg.length; i++) { const b = B[p.bdg[i]]; if (b.evs.includes(E.k) && this.t - p.bc[i] > 6 && (pick < 0 || p.bc[i] < p.bc[pick]) && b.pop(this, p, E)) pick = i; } if (pick > 0) this.popBadge(p, pick, E);
  }
};
S.popBadge = function (p, i, E) {
  const id = p.bdg[i], b = B[id], t0 = p.bt[i], over = !!p.on; p.bc[i] = p.bl = this.t; p.bp[i]++; p.bn[i]++; if (!this.cpu(p) && this.user >= 0) p.bt[i] = BP.tierOf(p.bn[i]);
  if (p.on) p.on.d += .5 + .15 * p.bt[i]; else this.charge(p, 3.5 + 1.5 * p.bt[i]); if (b.fx && this.ph !== 'over') b.fx(this, p, E, punch(p, i));
  e1.call(this, 'badge', { p, i, id, tier: p.bt[i], up: p.bt[i] > t0, over });
};
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
