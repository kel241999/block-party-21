/* Who moves how. Every player gets his own run, his own handle, his own jumper, his own way of celebrating and his own way of standing,
   picked to fit the job he does. Bigs hold the ball high and back people down, guards stay low, shooters stay ready, shot blockers wag a finger. */
(function (BP) {
'use strict';
const { clamp, lerp, ease, bell, wrap, TAU } = BP.U, A = BP.POSE, hand = BP.hand, both = BP.both, HL = 12, HR = 24, FL = 36, FR = 43, N = 50, P = BP.Actor.prototype;

/* ---------- how they run. str: length of a stride, lift: knees, arm: how hard the arms pump, hy: how high the hands ride, wide: elbows out, lean: how far forward, bob, sway: side to side, twist: shoulders, floppy: loose hands ---------- */
const RUN = BP.RUNS = {
  smooth:  { str: 1.06, lift: 1, arm: .95, hy: 0, wide: 1, lean: 0, bob: .85, sway: .8, twist: 1 },
  glide:   { str: 1.22, lift: 1.12, arm: .85, hy: -.03, wide: 1.1, lean: -.06, bob: .65, sway: .6, twist: 1.1 },
  sprint:  { str: 1.12, lift: 1.5, arm: 1.45, hy: .06, wide: .85, lean: .13, bob: 1, sway: .5, twist: 1.25, blade: 1 },
  power:   { str: 1.05, lift: 1.3, arm: 1.35, hy: .02, wide: 1.35, lean: .10, bob: 1.35, sway: 1.3, twist: 1.35 },
  lumber:  { str: 1.12, lift: .72, arm: .62, hy: -.16, wide: 1.75, lean: .03, bob: 1.5, sway: 2.6, twist: 1.1, feet: 1.5 },
  scurry:  { str: .80, lift: .92, arm: .8, hy: .04, wide: .8, lean: .10, bob: .7, sway: .6, twist: .8, low: .05 },
  lope:    { str: 1.34, lift: 1.25, arm: .9, hy: -.12, wide: 1.25, lean: -.05, bob: 1.5, sway: 1, twist: 1.2, floppy: 1 },
  strut:   { str: 1, lift: 1.05, arm: 1.1, hy: -.05, wide: 1.45, lean: -.08, bob: 1.25, sway: 2, twist: 1.7 },
  shuffle: { str: .92, lift: .55, arm: .5, hy: -.10, wide: 1.2, lean: .02, bob: .6, sway: 1.3, twist: .6, feet: 1.2 }
};
/* ---------- how they handle it. hi: how high it bounces, out: how wide, fwd, rate, low: how deep he sits, off: what the other arm does ---------- */
const HANDLE = BP.HANDLES = {
  yo:     { hi: .94, out: 1.22, fwd: 1.05, rate: 1.08, low: .10, w: .10, off: 'bar', sway: 1.7 },
  tight:  { hi: .74, out: 1, fwd: .86, rate: 1.24, low: .13, w: .10, off: 'bar', sway: .7 },
  wing:   { hi: .97, out: 1.08, fwd: 1, rate: 1, low: .05, w: .05, off: 'bar', sway: 1 },
  slow:   { hi: 1.06, out: 1.12, fwd: .95, rate: .80, low: .02, w: .03, off: 'low', sway: 1.4 },
  point:  { hi: 1.02, out: 1.05, fwd: 1.05, rate: .92, low: .02, w: .04, off: 'call', sway: .6 },
  pound:  { hi: 1.05, out: 1.14, fwd: 1.02, rate: 1.05, low: .06, w: .08, off: 'bar', sway: 1.1 },
  big:    { hi: 1.10, out: 1.22, fwd: .92, rate: .82, low: .03, w: .07, off: 'elbow', sway: .8, hold: 'chin' },
  tower:  { hi: 1.16, out: 1.18, fwd: .95, rate: .78, low: 0, w: .06, off: 'elbow', sway: .7, hold: 'high' },
  read:   { hi: 1.08, out: 1.1, fwd: .95, rate: .78, low: 0, w: .04, off: 'low', sway: .8, hold: 'over' }
};
/* ---------- their jumpers. dip: where it starts, set: where it stops, rel: where it leaves, elbow, air: what the legs do, back: lean, after: what he does with the hand ---------- */
const FORM = BP.FORMS = {
  classic: { dip: [-.03, -.24, .27], set: [-.075, .36, .16], rel: [-.08, .72, .20], el: [-.55, -.85, .25], back: .02, after: 'goose', hold: .5 },
  quick:   { dip: [-.03, -.10, .30], set: [-.05, .25, .22], rel: [-.06, .62, .30], el: [-.45, -.95, .3], back: 0, L: [.08, .02, .10, .85, 0, .1, 1], R: [-.07, 0, .12, .85, 0, -.1, 1], after: 'goose', hold: .38, tw: -.22 },
  high:    { dip: [-.03, -.06, .28], set: [-.07, .50, .08], rel: [-.07, .84, .13], el: [-.5, -.7, .6], back: -.02, L: [.12, 0, 0, .95, .1, .1, 1], R: [-.11, 0, -.02, .95, -.1, -.1, 1], after: 'goose', hold: .55 },
  set:     { dip: [-.02, .02, .27], set: [-.06, .46, -.06], rel: [-.08, .74, .20], el: [-.7, -.5, .6], back: -.04, L: [.14, 0, .02, .5, .2, .2, 1], R: [-.13, .02, .04, .6, -.2, -.2, 1], after: 'open', hold: .3 },
  sling:   { dip: [-.12, -.30, .20], set: [-.17, .28, .02], rel: [-.13, .68, .20], el: [-1, -.5, .2], back: -.03, L: [.12, .0, .06, .7, .1, .1, 1], R: [-.13, .05, -.08, .9, -.1, -.1, 1], after: 'finger', hold: .7 },
  push:    { dip: [0, -.10, .22], set: [0, .10, .22], rel: [0, .56, .38], el: [-1, -.45, .1], two: 1, back: 0, L: [.17, .02, .04, .4, .3, .4, 1], R: [-.17, .02, .04, .4, -.3, -.4, 1], after: 'both', hold: .35 },
  kick:    { dip: [-.04, -.26, .26], set: [-.08, .40, .12], rel: [-.09, .74, .18], el: [-.55, -.85, .3], back: -.05, L: [.16, .10, .30, .35, .1, .1, 1], R: [-.16, .16, -.28, 1.1, -.1, -.2, 1], after: 'goose', hold: .45 },
  lean:    { dip: [-.05, -.20, .27], set: [-.09, .40, .12], rel: [-.10, .72, .15], el: [-.6, -.8, .3], back: -.15, L: [.12, .10, .14, .5, .1, .1, 1], R: [-.13, .02, .02, .8, -.1, -.1, 1], after: 'goose', hold: .6 },
  one:     { dip: [-.03, -.12, .28], set: [-.08, .46, .08], rel: [-.09, .82, .12], el: [-.5, -.8, .45], back: -.17, L: [.12, 0, .06, .8, .1, .1, 1], R: [-.14, .42, .34, .35, 0, -.15, 1], after: 'goose', hold: .6 },
  flick:   { dip: [-.08, -.16, .30], set: [-.13, .30, .16], rel: [-.10, .64, .30], el: [-.8, -.85, .1], back: .02, L: [.12, .12, -.16, 1, .1, .1, 1], R: [-.12, .06, -.22, 1.1, -.1, -.1, 1], after: 'open', hold: .2 }
};

/* ---------- what they do after something good ---------- */
const Z = (t, r = 9) => Math.sin(t * r), sw = (t, d) => (t % d) / d;
const CELE = BP.CELES = {
  flex(T, t) { this.arms(A.flex); T[8] = Z(t) * .12; T[6] = -.05; },
  sky(T, t) { this.arms(A.rest); this.armTo(HR, hand(-.22, .74, .1, [-1, 0, 0], [.4, 0, 1], [0, 1, 0]), 1); T[9] = -.55; T[0] = Math.abs(Z(t)) * .02; },
  pound(T, t) { const z = Z(t); this.arms(A.rest); this.armTo(HR, hand(lerp(-.20, .06, clamp(z * .5 + .5)), -.02, .22, [-1, -.2, 0], [.1, 0, -1], [1, .2, 0]), 1); T[6] = -.12; },
  plane(T, t) { const z = Z(t, 5); this.arms(both(.74, .16, .0, [.2, -1, -.3], [0, -1, .2], [1, .1, 0])); T[4] = z * .10; T[7] = -z * .10; T[6] = -.10; },
  shimmy(T, t) { this.arms(both(.27, -.16, .26, [.6, -.6, -.6], [-.4, -.2, .8], [0, .5, 1])); T[7] = Z(t, 13) * .16; T[8] = Math.cos(t * 13) * .28; T[0] = -.06; T[6] = -.06; },
  ear(T, t) { this.arms(A.rest); this.armTo(HR, hand(-.145, .30, .03, [-1, -.1, 0], [.6, 0, .8], [.2, .8, -.3]), 1); this.armTo(HL, A.hips.L, 1); T[10] = .3; T[11] = .1; T[7] = .10; },
  wag(T, t) { const z = Z(t, 12); this.arms(A.rest); this.armTo(HR, hand(-.20 + z * .06, .18, .27, [-.6, -1, -.2], [0, 0, 1], [z * .45, 1, 0]), 1); this.armTo(HL, A.hips.L, 1); T[10] = z * .14; T[9] = -.10; T[6] = -.06; },
  ice(T, t) { const z = Math.abs(Z(t, 8)); this.arms(A.rest); this.armTo(HL, hand(-.02, -.10, .32, [.9, -.5, 0], [0, 1, 0], [-1, .15, .2]), 1); this.armTo(HR, hand(.06, .0 + z * .07, .28, [-1, -.1, 0], [0, -1, 0], [1, -.2, .2]), 1); T[9] = .12; T[4] = .05; },
  night(T, t) { this.arms({ L: hand(-.07, .21, .10, [.7, -.9, .1], [-.95, 0, -.1], [-.25, 1, .05]), R: hand(-.13, .20, .08, [-.7, -.9, 0], [.95, 0, .1], [.05, 1, .05]) }); T[11] = -.42; T[9] = .06; T[7] = -.05 + Z(t, 2.5) * .03; },
  crown(T, t) { const q = ease(clamp(t / .7)), o = ease(clamp((t - 1.0) / .3)); this.arms(both(.12, lerp(.68, .43, q), .03, [1, .1, .1], [-1, -.2, 0], [-.3, .9, 0])); if (o > 0) { const w = both(.62, .10, .10, [.3, -1, -.3], [0, .7, .7], [.8, .5, .2]); this.armTo(HL, w.L, o); this.armTo(HR, w.R, o); } T[6] = -.08 * o; T[9] = lerp(.1, -.25, o); },
  cook(T, t) { const a = t * 9; this.arms({ L: hand(.10, -.15, .30, [.9, -.5, 0], [-.2, 1, 0], [-.5, 0, .9]), R: hand(-.01 + Math.cos(a) * .07, .03, .30 + Math.sin(a) * .06, [-1, -.1, 0], [.1, -.4, -.3], [.1, -1, .2]) }); T[9] = .22; T[7] = Z(t, 4.5) * .05; T[0] = -.03; },
  bow(T, t) { const u = sw(t, 1.7), q = ease(clamp(u / .45)), l = u > .55 ? ease(clamp((u - .55) / .05)) : 0; T[5] = -.5; T[8] = -.45; T[10] = .75; this.arms(A.rest); this.armTo(HL, hand(.40, .10, .44, [.3, -1, 0], [-.2, 0, 1], [.35, .9, .3]), 1); this.armTo(HR, hand(lerp(lerp(.30, -.10, q), -.36, l), .12 + .06 * l, lerp(lerp(.40, .14, q), .06, l), [-1, .1, -.3], [.2, 0, -1], [.9, .3, .1]), 1); this.legs([.22, 0, .20, 0, .5, .4, 1], [-.20, 0, -.18, 0, -.2, -.2, 1]); T[0] = -.05; },
  guns(T, t) { const o = ease(clamp((t - 1.15) / .2)), a = Math.max(0, Z(t, 14)), b = Math.max(0, -Z(t, 14)); this.arms({ L: hand(.15, -.08 + b * .10, .42 - b * .06, [.8, -.6, -.4], [-1, 0, 0], [0, .1 + b * .6, 1]), R: hand(-.15, -.08 + a * .10, .42 - a * .06, [-.8, -.6, -.4], [1, 0, 0], [0, .1 + a * .6, 1]) }); if (o > 0) { const w = both(.235, -.36, .02, [.8, 0, -1], [-1, 0, 0], [0, -1, .15]); this.armTo(HL, w.L, o); this.armTo(HR, w.R, o); } T[0] = -.05 * (1 - o); T[10] = Z(t, 7) * .15 * (1 - o); },
  brush(T, t) { const z = Z(t, 11), s = sw(t, 1.8) < .5 ? 1 : -1; this.arms(A.rest); this.armTo(s > 0 ? HR : HL, hand(s * (.13 + .09 * z), .07, .13, [-s, -.5, .4], [0, -.9, -.4], [s, .1, .1]), 1); T[10] = s * .55; T[9] = .16; T[7] = -s * .06; },
  roof(T, t) { const z = Math.abs(Z(t, 6)); this.arms(both(.31, .36 + .17 * z, .10, [.6, -1, 0], [0, 1, .1], [.1, .2, -1])); T[0] = -.07 * (1 - z); T[9] = -.22; },
  chop(T, t) { const u = sw(t, .95), q = u < .55 ? ease(u / .55) : 1 - ease(clamp((u - .55) / .16)), x = lerp(.16, -.14, q), y = lerp(-.40, .46, q), z = lerp(.36, .04, q); this.arms({ L: hand(x + .05, y - .03, z + .03, [.8, -.5, 0], [-.4, 0, .9], [-.3, .9, .3]), R: hand(x - .04, y + .04, z, [-.8, -.4, 0], [.4, 0, .9], [.3, .9, .3]) }); T[6] = lerp(.38, -.14, q); T[8] = lerp(.35, -.35, q); T[0] = lerp(-.14, -.01, q); this.legs([.25, 0, .10, 0, .3, .3, 1], [-.25, 0, -.08, 0, -.3, -.3, 1]); },
  roar(T, t) { const z = Z(t, 26) * .012, k = ease(clamp(t / .25)); this.arms(both(.50, -.30 + z, .12, [.9, .1, -.5], [-.3, 0, 1], [.4, -.7, .5])); T[6] = lerp(.3, -.24, k); T[9] = lerp(.2, -.34, k); T[0] = -.06; this.legs([.30, 0, .05, 0, .4, .4, 1], [-.30, 0, -.04, 0, -.4, -.4, 1]); },
  small(T, t) { const z = Math.abs(Z(t, 7)); this.arms(A.rest); this.armTo(HR, hand(-.30, -.46 + z * .07, .34, [-.9, .1, -.5], [0, -1, 0], [.1, 0, 1]), 1); T[0] = -.12; T[3] = .26; T[6] = .22; T[9] = -.30; },
  yap(T, t) { const a = Z(t, 16), b = Z(t + .1, 16); this.arms({ L: hand(.24, .14, .30, [.6, -1, 0], [-.95, 0, .2], [0, .3 + b * .45, 1]), R: hand(-.24, .18, .30, [-.6, -1, 0], [.95, 0, .2], [0, .3 + a * .45, 1]) }); T[10] = Z(t, 5) * .22; T[9] = -.05 + a * .06; T[6] = .06; },
  salute(T) { this.arms(A.rest); this.armTo(HR, hand(-.125, .33, .10, [-1, .05, .1], [0, -.5, -.8], [.75, .65, .1]), 1); T[6] = -.05; T[9] = -.05; T[0] = .0; this.legs([.09, 0, .02, 0, .25, .2, 1], [-.09, 0, .02, 0, -.25, -.2, 1]); },
  shrug(T, t) { const z = ease(clamp(Math.sin(t * 3.6) * .5 + .7)); this.arms(both(.43, -.12 + .12 * z, .24, [.35, -1, -.4], [0, 1, .15], [.75, .1, .55])); T[11] = .14 * Math.sin(t * 1.8); T[9] = -.06; T[6] = -.05; },
  rock(T, t) { const z = Z(t, 4.4); this.arms({ L: hand(-.12, -.12, .25, [.9, -.5, 0], [.1, 1, -.2], [-1, 0, .1]), R: hand(.12, -.16, .28, [-.9, -.5, 0], [-.1, 1, -.2], [1, 0, .1]) }); T[7] = z * .16; T[8] = z * .22; T[9] = .28; T[1] = z * .03; },
  bell(T, t) { const u = sw(t, .85), q = u < .4 ? ease(u / .4) : 1 - ease((u - .4) / .6), y = lerp(.60, .02, q); this.arms({ L: hand(.02, y - .10, .22, [.9, -.4, 0], [-.9, 0, .2], [-.2, 1, 0]), R: hand(-.02, y, .22, [-.9, -.4, 0], [.9, 0, .2], [.2, 1, 0]) }); T[0] = -.17 * q; T[6] = .20 * q - .06; T[9] = lerp(-.45, .1, q); },
  dust(T, t) { const z = Z(t, 13); this.arms({ L: hand(.03, -.06 + z * .07, .30, [.9, -.5, 0], [-1, 0, .1], [-.1, .5, 1]), R: hand(-.03, -.06 - z * .07, .30, [-.9, -.5, 0], [1, 0, .1], [.1, .5, 1]) }); T[9] = -.04; T[10] = .25; },
  ring(T, t) { this.arms({ L: hand(.08, .14, .32, [.8, -.9, 0], [0, 0, -1], [-.1, 1, 0]), R: hand(-.07 + Math.abs(Z(t, 7)) * .03, .16, .32, [-1, -.5, 0], [.3, -.2, .9], [1, 0, 0]) }); T[9] = .05; T[6] = -.08; },
  rain(T, t) { const u = sw(t, .34), q = ease(u); this.arms({ L: hand(.05, -.05, .28, [.9, -.5, 0], [0, 1, -.1], [-.3, 0, 1]), R: hand(-.02, .02 + .05 * q, .26 + .20 * q, [-1, -.2, 0], [0, -1, .2], [.2, .2 * q, 1]) }); T[9] = -.24; T[6] = -.08; T[7] = Z(t, 3) * .08; },
  watch(T, t) { this.arms(A.rest); this.armTo(HL, hand(-.02, .08, .28, [.9, -.6, 0], [0, -.6, -.8], [-1, .1, 0]), 1); this.armTo(HR, hand(.05, .12 + Math.abs(Z(t, 9)) * .05, .32, [-1, -.3, 0], [0, -.7, -.7], [1, -.3, -.2]), 1); T[9] = .22; T[10] = .05; },
  hush(T, t) { this.arms(A.rest); this.armTo(HR, hand(-.012, .185, .185, [-.8, -1, 0], [.4, 0, -1], [0, 1, 0]), 1); T[9] = -.06; T[10] = Z(t, 2.6) * .4; T[6] = -.03; },
  box(T, t) { const a = Math.max(0, Z(t, 15)), b = Math.max(0, -Z(t, 15)); this.arms({ L: hand(.14 - a * .10, .10 + a * .05, .20 + a * .42, [.7, -.9, -.2], [-.5, -.5, .4], [-.1, .5 - a * .5, .8]), R: hand(-.14 + b * .10, .10 + b * .05, .20 + b * .42, [-.7, -.9, -.2], [.5, -.5, .4], [.1, .5 - b * .5, .8]) }); T[8] = (b - a) * .4; T[0] = -.08 + Math.abs(Z(t, 7.5)) * .03; T[6] = .12; this.legs([.17, 0, .18, 0, .2, .2, 1], [-.17, 0, -.18, .3, -.2, -.2, 1]); },
  high(T, t) { const u = t * 7, a = Math.max(0, Math.sin(u)), b = Math.max(0, -Math.sin(u)); this.arms({ L: hand(.26, -.16 + b * .25, .22 * (b - a) + .1, [.5, -.4, -.9], [-1, 0, .1], [0, .3, 1]), R: hand(-.26, -.16 + a * .25, .22 * (a - b) + .1, [-.5, -.4, -.9], [1, 0, .1], [0, .3, 1]) }); this.legs([.12, a * .46, .05 + a * .20, a * .35, .1, .1, 1], [-.12, b * .46, .05 + b * .20, b * .35, -.1, -.1, 1]); T[6] = -.10; T[9] = -.12; },
  dance(T, t) { const z = Z(t, 7), y = Math.cos(t * 14); this.arms({ L: hand(.28, -.06 + z * .10, .22, [.6, -.8, -.4], [-.6, 0, .6], [0, .8, .7]), R: hand(-.28, -.06 - z * .10, .22, [-.6, -.8, -.4], [.6, 0, .6], [0, .8, .7]) }); T[1] = z * .09; T[4] = z * .12; T[7] = -z * .20; T[8] = z * .2; T[0] = -.09 + y * .025; T[10] = z * .2; this.legs([.20, Math.max(0, -z) * .07, .04, 0, .3, .3, 1], [-.20, Math.max(0, z) * .07, .0, 0, -.3, -.3, 1]); },
  binoc(T, t) { this.arms(both(.062, .345, .15, [1, -.55, 0], [-1, 0, .2], [-.25, .7, -.5])); T[10] = Z(t, 2.4) * .45; T[9] = -.04; T[6] = .05; },
  curtsy(T, t) { const q = ease(clamp(t / .4)) * (1 - ease(clamp((t - 1.3) / .4))); this.arms(A.rest); this.armTo(HR, hand(lerp(-.25, .10, q), lerp(-.44, -.22, q), .22, [-1, -.3, 0], [.2, 0, -1], [1, 0, 0]), 1); this.armTo(HL, hand(lerp(.25, .62, q), lerp(-.44, .10, q), -.05, [.3, -1, -.3], [0, 1, 0], [1, .1, 0]), 1); T[3] = .62 * q; T[6] = .34 * q; T[9] = .2 * q; T[2] = -.10 * q; this.legs([.13, 0, .22, 0, .2, .1, 1], [-.12, 0, -.20, .1, -.3, -.1, 1]); },
  drop(T, t) { const o = ease(clamp((t - .7) / .25)); this.arms(A.rest); this.armTo(HR, hand(-.30, .06, .46, [-.7, -.8, -.2], [0, lerp(-.4, -1, o), .3], [0, lerp(-.3, .3, o), 1]), 1); T[10] = -.3 * o; T[9] = -.1; T[8] = -.12; },
  nod(T, t) { this.arms(A.cross); T[9] = .06 + Z(t, 5) * .14; T[6] = -.06; T[0] = 0; },
  bye(T, t) { const z = Z(t, 12); this.arms(A.rest); this.armTo(HR, hand(-.27 + z * .04, .40, .20, [-.9, -.8, 0], [0, 0, 1], [z * .55, 1, 0]), 1); this.armTo(HL, A.hips.L, .8); T[10] = -.2; T[11] = .08; },
  come(T, t) { const z = clamp(Z(t, 8) * .5 + .5); this.arms(both(lerp(.52, .36, z), -.02 + z * .06, lerp(.30, .16, z), [.6, -.9, -.2], [0, 1, -.2], [.4, .2 + z * .9, 1 - z])); T[6] = -.14; T[9] = -.14; T[0] = -.03; },
  wing(T, t) { const z = Z(t, 7); this.arms(both(.70, .16 + z * .16, -.02, [.2, -1, -.4], [0, -1, .1], [1, .2 - z * .5, 0])); T[6] = -.10; T[9] = -.22; T[0] = z * .03; },
  yawn(T, t) { const q = bell(clamp(t / 1.9)); this.arms(A.rest); this.armTo(HL, hand(lerp(.25, .34, q), lerp(-.44, .66, q), lerp(.06, -.10, q), [1, .2, 0], [0, 0, 1], [0, 1, 0]), 1); this.armTo(HR, hand(lerp(-.25, -.03, q), lerp(-.44, .22, q), lerp(.06, .17, q), [-1, -.5, 0], [0, 0, -1], [.7, .7, 0]), 1); T[6] = -.16 * q; T[9] = -.35 * q; T[11] = .15 * q; },
  score(T, t) { const z = Math.abs(Z(t, 5)); this.arms(both(.20, .52 + .08 * z, .16, [1, -.3, 0], [0, 0, 1], [0, 1, 0])); T[9] = -.24; T[0] = -.02 - .03 * z; },
  clap(T, t) { const z = Math.abs(Z(t, 11)); this.arms({ L: hand(.035 + z * .11, .02, .30, [.9, -.6, 0], [-1, .1, 0], [-.1, .8, .7]), R: hand(-.035 - z * .11, .0, .30, [-.9, -.6, 0], [1, .1, 0], [.1, .8, .7]) }); T[9] = -.05; T[6] = .04; },
  thanks(T, t) { this.arms(A.rest); this.armTo(HR, hand(-.20, .14, .56, [-.8, -.9, 0], [.2, -.9, .2], [.05, .1, 1]), 1); T[8] = .10; },
  ohno(T) { this.arms(A.head); T[9] = -.22; T[6] = -.04; },
  slump(T, t) { this.arms(A.rest); T[9] = .5; T[6] = .24; T[10] = Z(t, 5) * .22; T[0] = -.03; },
  why(T, t) { this.arms(both(.40, -.10, .26, [.4, -1, -.4], [0, 1, .1], [.7, 0, .6])); T[9] = -.38; T[10] = Z(t, 4) * .16; }
};
const LONGC = { bow: 2, crown: 2.3, chop: 1.95, curtsy: 1.9, guns: 1.9, yawn: 2, night: 2.2, drop: 1.7 };
BP.celeTime = k => LONGC[k] || 1.7;

/* ---------- standing around ---------- */
const IDLE = {
  cross(T) { this.arms(A.cross); T[6] = -.04; T[9] = -.05; }, hips(T) { this.arms(A.hips); T[8] = .1; }, loose() {},
  back(T) { this.arms({ L: hand(.10, -.42, -.20, [1, 0, -.4], [0, 0, -1], [-.9, -.4, 0]), R: hand(-.10, -.40, -.22, [-1, 0, -.4], [0, 0, -1], [.9, -.4, 0]) }); T[6] = -.05; T[9] = -.06; },
  chin(T) { this.armTo(HL, hand(.10, -.10, .22, [.9, -.4, 0], [-.3, 1, 0], [-1, 0, .2]), 1); this.armTo(HR, hand(-.045, .15, .175, [-.8, -1, 0], [.6, .2, -.8], [.3, 1, 0]), 1); T[9] = .05; T[10] = .16; },
  stretch(T, t) { this.armTo(HL, hand(-.30, .06, .22, [.6, -.2, 1], [0, 0, -1], [-1, 0, .1]), 1); this.armTo(HR, hand(-.02, .02, .30, [-1, -.7, 0], [.2, .1, -1], [.5, .9, 0]), 1); T[8] = -.12 + Z(t, 1.4) * .05; },
  bounce(T, t) { const z = Math.abs(Z(t, 5.4)); this.arms(A.ready); T[0] = -.05 + z * .035; T[7] = Z(t, 2.7) * .05; this.legs([.14, z * .03, .05, .15 * z, .2, .2, 1], [-.14, z * .03, -.03, .15 * z, -.2, -.2, 1]); },
  hood(T) { this.armTo(HL, hand(.14, -.33, .19, [1, 0, -.3], [-.3, 0, -1], [-.9, -.3, .1]), 1); this.armTo(HR, hand(-.14, -.33, .19, [-1, 0, -.3], [.3, 0, -1], [.9, -.3, .1]), 1); T[9] = .14; T[6] = .06; },
  wide(T) { this.arms(both(.32, -.42, .06, [.8, 0, -.8], [-.8, -.1, .4], [.15, -1, .15])); this.legs([.22, 0, .04, 0, .35, .3, 1], [-.22, 0, .0, 0, -.35, -.3, 1]); T[6] = -.05; T[9] = -.06; },
  sleepy(T, t) { T[9] = .30 + Z(t, 1.1) * .10; T[6] = .14; T[11] = .10; this.arms(both(.23, -.45, .10, [.3, 0, -1], [-1, 0, .1], [0, -1, .15])); T[7] = Z(t, .7) * .04; },
  lean(T) { T[1] = -.05; T[4] = .10; T[7] = -.16; this.armTo(HL, A.hips.L, 1); T[10] = -.12; this.legs([.20, 0, .10, 0, .4, .3, 1], [-.08, 0, -.02, 0, -.15, -.1, 1]); }
};

/* ---------- who does what: run, handle, jumper, stance, celebrations with his own first ---------- */
const S = {}; const w = (n, run, h, form, idle, cele, o) => S[n] = Object.assign({ run, h, form, idle, cele: cele.split(' ') }, o);
w('Sky', 'glide', 'wing', 'classic', 'cross', 'shrug wing sky'); w('Long Arm', 'lope', 'wing', 'classic', 'back', 'ice nod come', { d: 'long' }); w('Magnet', 'sprint', 'big', 'push', 'stretch', 'wing flex dance', { board: 1, d: 'tree' });
w('Redline', 'sprint', 'pound', 'flick', 'bounce', 'box roar pound'); w('Two Tall', 'lope', 'tower', 'push', 'wide', 'small wag curtsy', { d: 'tree', swat: 1 });
w('Presto', 'smooth', 'point', 'set', 'hips', 'curtsy clap thanks', { call: 1 }); w('Viper', 'glide', 'tight', 'lean', 'cross', 'nod ice pound'); w('Skyscraper', 'shuffle', 'tower', 'set', 'back', 'sky nod clap', { d: 'tree' });
w('Fast Break', 'sprint', 'wing', 'classic', 'hips', 'plane sky score'); w('Oscar', 'shuffle', 'big', 'set', 'loose', 'curtsy ohno why', { d: 'lazy' });
w('Zip Code', 'scurry', 'yo', 'quick', 'hood', 'night shimmy hush', { ready: 1 }); w('Toaster', 'smooth', 'wing', 'quick', 'loose', 'nod cook hush', { ready: 1 }); w('Stretch', 'lope', 'yo', 'high', 'loose', 'rock ice yawn', { ready: 1 });
w('Big Mouth', 'strut', 'pound', 'push', 'wide', 'yap ear flex', { d: 'pest', board: 1 }); w('Century', 'lumber', 'big', 'push', 'cross', 'score small flex', { d: 'tree', board: 1, swat: 1 });
w('Tiny', 'lumber', 'big', 'push', 'wide', 'roar dance small', { board: 1, d: 'tree' }); w('Bolt', 'sprint', 'pound', 'kick', 'bounce', 'come pound roar'); w('Two Step', 'scurry', 'yo', 'sling', 'lean', 'dance shimmy brush');
w('Crown', 'power', 'pound', 'lean', 'cross', 'crown flex pound', { d: 'long' }); w('Quicksand', 'power', 'big', 'set', 'wide', 'wag flex roar', { d: 'tree', swat: 1, board: 1 });
w('Sticky', 'scurry', 'tight', 'flick', 'hips', 'yap wag bye', { d: 'pest' }); w('Earthquake', 'power', 'big', 'kick', 'loose', 'roar bye flex', { board: 1 }); w('Downpour', 'smooth', 'wing', 'high', 'back', 'rain sky clap', { ready: 1 });
w('Fog', 'glide', 'slow', 'classic', 'hood', 'hush bye nod'); w('Timber', 'lumber', 'big', 'push', 'cross', 'chop roar flex', { d: 'tree', board: 1 });
w('Blink', 'scurry', 'yo', 'flick', 'bounce', 'hush shimmy ear', { d: 'pest' }); w('Cyclone', 'strut', 'yo', 'classic', 'lean', 'plane dance curtsy'); w('Hoodie', 'strut', 'slow', 'classic', 'hood', 'binoc cook nod', { ready: 1 });
w('Bodyguard', 'power', 'big', 'set', 'back', 'salute dust nod', { d: 'tree', board: 1 }); w('Brick City', 'lumber', 'big', 'high', 'wide', 'dust pound roar', { d: 'tree', swat: 1, board: 1 });
/* the new blood */
w('Called It', 'shuffle', 'slow', 'sling', 'hips', 'sky watch drop', { ready: 1, call: 1 }); w('Lockbox', 'glide', 'big', 'push', 'cross', 'ring nod clap', { d: 'tree', swat: 1, board: 1 }); w('Razzle', 'strut', 'point', 'flick', 'lean', 'curtsy guns shimmy', { call: 1 });
w('Last Call', 'shuffle', 'slow', 'lean', 'loose', 'watch pound brush'); w('Trapdoor', 'lope', 'big', 'set', 'wide', 'small shrug come', { board: 1 });
w('Textbook', 'smooth', 'big', 'set', 'back', 'nod clap thanks', { d: 'tree', board: 1 }); w('Sandman', 'glide', 'big', 'lean', 'cross', 'night yawn sky', { d: 'tree', swat: 1 }); w('Flamingo', 'lope', 'slow', 'one', 'lean', 'sky score rock', { ready: 1 });
w('Sidewinder', 'scurry', 'pound', 'flick', 'loose', 'come bye ohno'); w('Teardrop', 'scurry', 'tight', 'flick', 'chin', 'rain ear brush');
w('Hang Time', 'glide', 'wing', 'classic', 'chin', 'plane wing curtsy'); w('Step Over', 'scurry', 'yo', 'kick', 'hood', 'high ear shrug', { d: 'pest' }); w('Wrecking Ball', 'power', 'pound', 'push', 'wide', 'yap roar dance', { board: 1 });
w('Not Today', 'lope', 'tower', 'set', 'wide', 'wag small bell', { d: 'tree', swat: 1, board: 1 }); w('Pocket Size', 'scurry', 'tight', 'push', 'bounce', 'bell high flex', { d: 'pest' });
w('Sleepwalker', 'shuffle', 'read', 'set', 'sleepy', 'yawn thanks shrug', { d: 'lazy', board: 1 }); w('Downhill', 'power', 'pound', 'push', 'wide', 'flex roar come', { d: 'long' }); w('Cruise Control', 'shuffle', 'slow', 'lean', 'lean', 'bye shrug drop', { d: 'lazy' });
w('Air Mail', 'glide', 'wing', 'kick', 'hips', 'bow salute plane'); w('Full Throttle', 'sprint', 'pound', 'kick', 'bounce', 'box roar guns', { board: 1 });
/* the crowd and the refs */
const PLAIN = { run: 'smooth', h: 'wing', form: 'classic', idle: 'loose', cele: ['flex', 'sky', 'pound', 'plane', 'shimmy', 'ear'] };
BP.STYLES = S; BP.styleOf = c => S[c.nick] || PLAIN;

/* plays one of them over whatever the rest of him is doing, so he can celebrate on the way back */
P.act = function (k, d, late = 0) { if (CELE[k]) this.acting = { k, t: -late, d: d || BP.celeTime(k) }; };
const KEEP = new Float32Array(N);
P.perform = function (o, dt, go, busy) {
  const a = this.acting; if (!a) return; a.t += dt; if (a.t < 0) return; if (a.t > a.d || busy && a.t > .1) { this.acting = null; return; }
  const T = this.T, k = busy ? 0 : ease(clamp(a.t / .14)) * ease(clamp((a.d - a.t) / .22)); if (k <= 0) return; KEEP.set(T); CELE[a.k].call(this, T, a.t);
  for (let i = 0; i < N; i++) T[i] = lerp(KEEP[i], T[i], k * (i >= FL || i < 6 ? 1 - go : i < 9 ? 1 - go * .6 : 1));
};
P.cheer = function (st) { const g = this.g, L = g.cele, n = Math.floor(st.t / 2.4) + (st.m || 0); CELE[L[n % L.length]].call(this, this.T, st.t % 2.4); };

/* ---------- what the job looks like when he hasn't got the ball ---------- */
P.role = function (o, st, def, v, go, br) {
  const T = this.T, g = this.g, still = 1 - go, t = this.t;
  if (o.target) { const u = both(.13, .02, .34, [.9, -.7, 0], [-.55, 0, .85], [0, 1, .25]); this.armTo(HL, u.L, .95); this.armTo(HR, u.R, .95); return; }                          // hands ready, it's coming to him
  if (o.air && o.rimD < 4.6 && !o.fly) {                                               // a shot is up: find a body and hold him off
    const k = clamp((4.6 - o.rimD) / .8) * (g.board ? 1 : .7) * (1 - go * .6), u = both(.56, .04, -.06, [.5, -.8, -.7], [0, -.2, -1], [.5, .9, 0]); this.armTo(HL, u.L, k); this.armTo(HR, u.R, k); T[0] = lerp(T[0], -.22, k); T[3] = lerp(T[3], .20, k); T[6] = lerp(T[6], .10, k); T[2] = lerp(T[2], -.14, k); T[9] = lerp(T[9], -.45, k);
    if (go < .5) { this.legTo(FL, [.34, 0, .05, 0, .35, .5, 1], k); this.legTo(FR, [-.34, 0, -.02, 0, -.35, -.5, 1], k); } return;
  }
  if (def) {
    const d = g.d, near = o.near < 2.4;
    if (d === 'tree' && o.homeD < 3.4) { const k = near ? 1 : .55, z = Math.sin(t * 5) * .05, u = both(.30, .56, .14, [1, -.3, 0], [0, 0, 1], [.12, 1, .1]); this.armTo(HL, u.L, k); this.armTo(HR, u.R, k); T[HL] += z; T[HR] += z; T[0] = lerp(T[0], -.06, k); T[3] = lerp(T[3], .08, k); T[6] = lerp(T[6], .02, k); T[9] = lerp(T[9], -.12, k); }
    else if (d === 'pest') { const z = Math.sin(t * 13), y = Math.sin(t * 9 + 1); T[0] -= .06 * still + .02; if (near) { this.armTo(HL, hand(.26, .20 + z * .05, .46, [.7, -.8, -.2], [0, 0, 1], [.1, 1, .2]), .95); this.armTo(HR, hand(-.42 + y * .05, -.34, .40, [-.8, -.3, -.5], [.2, .9, .3], [-.2, .1, 1]), .95); } }
    else if (d === 'long') { const z = Math.sin(t * 4) * .04, u = both(.74, .06, .20, [.2, -1, -.2], [0, 0, 1], [1, .25, .1]), k = near ? 1 : .6; this.armTo(HL, u.L, k); this.armTo(HR, u.R, k); T[HL + 1] += z; T[HR + 1] -= z; }
    else if (d === 'lazy' && !near) { this.armTo(HL, A.hips.L, .8 * still); this.armTo(HR, A.rest.R, .8 * still); T[0] = lerp(T[0], -.05, still); T[3] = lerp(T[3], .08, still); T[6] = lerp(T[6], .08, still); }
    return;
  }
  if (!o.live || o.poss === false) return;
  if (o.rimD < 3.6 && g.h !== 'yo' && (g.board || HANDLE[g.h].hold) && go < .6) {      // sealing his man, asking for it
    const s = this.c.num % 2 ? 1 : -1, k = still, up = hand(s * .30, .48 + Math.sin(t * 7) * .03, .16, [s, -.5, 0], [0, 0, 1], [0, 1, .1]), bar = hand(-s * .52, -.10, -.10, [-s * .5, -.6, -.8], [0, 0, -1], [-s, .3, 0]); this.armTo(s > 0 ? HL : HR, up, k * .95); this.armTo(s > 0 ? HR : HL, bar, k * .95); T[0] = lerp(T[0], -.16, k); T[3] = lerp(T[3], .20, k); T[2] = lerp(T[2], -.08, k); this.legTo(FL, [.30, 0, .04, 0, .3, .45, 1], k); this.legTo(FR, [-.30, 0, -.03, 0, -.3, -.45, 1], k);
  } else if (g.ready && go < .7) { const z = Math.abs(Math.sin(t * 6)) * .02, u = both(.13, -.10, .30, [.9, -.6, -.1], [-.8, 0, .6], [0, .7, .8]), k = still * (o.open ? 1 : .5); this.armTo(HL, u.L, k); this.armTo(HR, u.R, k); T[0] = lerp(T[0], -.12 + z, k); if (o.open && o.wide) this.armTo(HL, hand(.24, .62, .06, [1, -.2, 0], [0, 0, 1], [0, 1, 0]), k * clamp(Math.sin(t * 1.3) * 3 - 1)); }
  else if (g.call && go < .7) { this.armTo(HR, hand(-.20, .20, .52, [-.7, -.9, 0], [.3, -.8, .3], [.1, .3, 1]), still * clamp(Math.sin(t * .9) * 3 - 1.2)); }
};

/* ---------- the ball in his hands, his way ---------- */
const drib = P.dribble;
P.dribble = function (o, st, dt, v, H, bx, run) {
  const T = this.T, h = HANDLE[this.g.h], go = clamp(v / 1.4), t = this.t; if (!o.live && !o.show || !this.own) { this.dk = null; return drib.call(this, o, st, dt, v, H, bx, run); }
  const post = this.post = lerp(this.post || 0, o.post ? 1 : 0, 1 - Math.exp(-dt * 9)), k = st.k;
  this.still = k === 'free' && v < .45 ? (this.still || 0) + dt : 0; const holds = (h.hold || post > .5) && (this.still > .22 || k === 'catch' && !st.from);
  if (holds || k === 'catch' && !st.from) {                                             // two hands on it: nobody's taking that from him
    const how = k === 'catch' ? 'catch' : post > .5 ? 'post' : h.hold, z = Math.sin(t * 2.1), y = Math.sin(t * 1.3); this.dr = 0;
    let p; if (how === 'high') { p = [-.02 + z * .05, .62, .10]; T[8] = y * .22; T[9] = -.05; } else if (how === 'over') { p = [z * .06, .46 + y * .03, .10]; T[8] = y * .30; T[10] = z * .4; T[9] = -.1; } else if (how === 'catch') p = [0, -.02, .33]; else if (how === 'post') { p = [bx * -.10 + z * .07, .02, .27]; T[8] = z * .34; T[7] = z * .07; } else { p = [bx * .05 + z * .08, .06 + y * .03, .25]; T[8] = z * .28; T[6] += .06; }
    this.arms({ L: hand(p[0] + .118, p[1] - .01, p[2], how === 'high' || how === 'over' ? [1, -.2, -.1] : [1, .15, -.5], [-.98, 0, .15], how === 'chin' || how === 'post' ? [-.05, .8, .55] : [-.05, .6, .8]), R: hand(p[0] - .118, p[1] - .01, p[2], how === 'high' || how === 'over' ? [-1, -.2, -.1] : [-1, .15, -.5], [.98, 0, .15], how === 'chin' || how === 'post' ? [.05, .8, .55] : [.05, .6, .8]) });
    if (post > .05) this.sit(post); else if (how !== 'catch') { T[0] -= .02; this.legTo(FL, [.24, 0, .06, 0, .3, .35, 1], 1 - go); this.legTo(FR, [-.22, 0, -.05, 0, -.3, -.35, 1], 1 - go); } return this.mid(p);
  }
  T[0] -= h.low * (1 - run * .7) * (o.tight ? 1.25 : 1); this.hh = lerp(h.hi, 1, run * .6); this.ho = lerp(h.out, 1, run * .5); this.hz = lerp(h.fwd, 1, run); this.hr = lerp(h.rate, 1, run); this.dk = 1;
  if (go < 1) { const W = h.w * (1 - go); T[FL] += W; T[FR] -= W; T[3] += h.low * .5 * (1 - go); T[6] += h.low * .4 * (1 - go); }
  const s = drib.call(this, o, st, dt, v, H, bx, run), Q = bx > 0 ? HR : HL, sway = Math.sin(this.dr * TAU) * h.sway * (1 - run * .7); T[7] += sway * .035; T[8] += sway * .05; T[1] += sway * .012;
  if (h.off === 'elbow') this.armTo(Q, hand(-bx * .40, -.08, .10, [-bx, -.1, -.5], [0, -.3, 1], [bx * .4, .7, .5]), .85 * (1 - run)); else if (h.off === 'low') this.armTo(Q, hand(-bx * .27, -.40, .12, [-bx * .4, 0, -1], [bx, 0, .1], [0, -1, .35]), .85 * (1 - run)); else if (h.off === 'call') this.armTo(Q, hand(-bx * .26, .30 + Math.sin(t * 3) * .04, .34, [-bx * .7, -.9, 0], [bx * .2, 0, 1], [0, 1, .3]), (1 - run) * clamp(Math.sin(t * .8) * 3 + .4)); else if (o.tight) this.armTo(Q, hand(-bx * .40, -.02, .34, [-bx * .9, -.4, -.2], [0, -.1, 1], [bx * .8, .5, .1]), .9 * (1 - run));
  if (post > .03) this.sit(post);
  return s;
};
/* backing somebody down: low, wide, and leaning on him */
P.sit = function (k) { const T = this.T, z = this.t * 5; T[0] = lerp(T[0], -.24 + Math.abs(Math.sin(z)) * .02, k); T[3] = lerp(T[3], .10, k); T[2] = lerp(T[2], -.12, k); T[6] = lerp(T[6], .14, k); T[4] = Math.sin(z) * .05 * k; const sp = 1 - clamp(Math.hypot(this.vx, this.vz) / 4); this.legTo(FL, [.34, T[FL + 1] * .4, T[FL + 2] * .55 + .04, 0, .35, .45, 1], k * .85 * (.4 + .6 * sp)); this.legTo(FR, [-.34, T[FR + 1] * .4, T[FR + 2] * .55 - .02, 0, -.35, -.45, 1], k * .85 * (.4 + .6 * sp)); };

/* ---------- the jumper ---------- */
const shot0 = P.shot;
P.shot = function (o, st) {
  if (st.hook || st.ty) return shot0.call(this, o, st);
  const T = this.T, F = FORM[this.g.form] || FORM.classic, k = st.t / st.T, rel = st.rel, since = rel ? st.t - rel : 0, g = ease(clamp(k / .42)), r = ease(clamp((k - .34) / .46)), x = ease(clamp((k - .80) / .22)), up = clamp(o.y * 4), tw = F.tw || -.12;
  T[0] = lerp(lerp(-.04, -.20, g), .015, r); T[3] = lerp(.18, .03, r) + F.back * .6 * r; T[6] = lerp(.18, -.05, r) + F.back * .7 * r; T[9] = lerp(-.05, -.30, r) - F.back * .6 * r; T[2] = 0; T[8] = -.10; T[5] = tw;
  const m = (i) => lerp(lerp(F.dip[i] - (i === 1 ? .06 * (1 - g) : 0), F.dip[i], g), lerp(F.set[i], F.rel[i], x), r), X = m(0), y = m(1), z = m(2), e = F.el;
  if (F.two) { this.armTo(HR, hand(X - .115, y - .02, z - .01, [-1, lerp(-.2, e[1], r), -.2], [.95, 0, lerp(.1, .5, x)], [.05, lerp(.4, .95, r), lerp(.9, .2, r)]), 1); this.armTo(HL, hand(X + .115, y - .02, z - .01, [1, lerp(-.2, e[1], r), -.2], [-.95, 0, lerp(.1, .5, x)], [-.05, lerp(.4, .95, r), lerp(.9, .2, r)]), 1); }
  else { this.armTo(HR, hand(X - .035, y - .075, z - .03, e, [.15, lerp(.1, .5, r), 1], [.12, lerp(.3, .85, r), lerp(1, -.45, r)]), 1); this.armTo(HL, hand(X + .13, y - .005, z + .015, [.9, -.7, .1], [-1, 0, 0], [-.1, .85, .4]), 1); }
  /* from the waist down it's a real one: step in, sink, go up, land on both feet. The arms and a little of the legs are his own */
  const off = st.T * .42, dn = st.T + .34, bk = T[3], b6 = T[6]; this.spring(st.t < off ? st.t / off : st.t < dn ? 1 + (st.t - off) / (dn - off) : 2, Math.max(0, st.t - dn) * .8, 1); if (st.t >= off) { T[3] = lerp(T[3], bk, .5); T[6] = lerp(T[6], b6, .5); } if (o.y > .02) { this.legTo(FL, F.L || [.13, 0, .02, .75, .1, .1, 1], up * .45); this.legTo(FR, F.R || [-.12, .0, .05, .75, -.1, -.1, 1], up * .45); }
  if (rel) {
    const f = clamp(since / .10), q = 1 - clamp((since - Math.max(F.hold, .36)) / .22), a = F.after;
    if (a === 'both') { const u = both(.17, .60, .36, [.8, -.7, .1], [.3, -.5, .8], [.2, .7, .7]); this.armTo(HL, u.L, f * q); this.armTo(HR, u.R, f * q); }
    else { this.armTo(HR, a === 'finger' ? hand(-.12, .74, .20, [-.7, -.6, .2], [.2, 0, 1], [0, 1, .15]) : a === 'open' ? hand(-.15, .62, .30, [-.7, -.7, .2], [-.3, -.5, .8], [-.1, .4, .9]) : hand(-.10, .70, .24, [-.6, -.7, .2], [0, -.75, .6], [0, -.75, .8]), f * q); this.armTo(HL, a === 'open' ? hand(.30, .24, .20, [.9, -.7, -.1], [-.5, 0, .8], [.2, .9, .3]) : hand(.20, .46, .20, [.9, -.7, .1], [-1, 0, 0], [0, .9, .3]), f * q); }
    return null;
  }
  return this.mid([X, y, z]);
};

/* ---------- turning it on: every power starts with something ---------- */
const POW = { fly: 'up', glide: 'up', rain: 'up', fog: 'calm', slow: 'calm', sleep: 'calm', six: 'calm', beat: 'calm', cent: 'up', hood: 'hood', crown: 'crown', timber: 'stomp', quake: 'stomp', sand: 'stomp', brick: 'stomp', stone: 'stomp', call: 'point', nono: 'wag', bank: 'point', portal: 'snap', dazzle: 'snap', blink: 'snap', theft: 'snap', shrink: 'snap', judges: 'up', lock: 'point' };
P.powUp = function (o, st) {
  const T = this.T, q = st.t / st.d, m = POW[this.c.pw] || 'roar', a = ease(clamp(q / .4)), b = ease(clamp((q - .4) / .25));
  if (m === 'roar') { if (q < .45) { T[0] = -.26; T[3] = .4; T[6] = .5; this.arms(both(.16, -.36, .3, [1, 0, -.4], [-1, 0, 0], [-.3, -.6, .8])); } else { T[0] = .0; T[3] = -.1; T[6] = -.28; T[9] = -.35; this.arms(both(.52, -.28, .10, [1, 0, -.5], [0, -.6, 1], [.4, -.8, .3])); this.legs([.32, 0, .05, 0, .4, .4, 1], [-.32, 0, -.05, 0, -.4, -.4, 1]); } }
  else if (m === 'up') { this.arms(both(lerp(.2, .36, b), lerp(-.35, .60, b), lerp(.25, .02, b), [1, -.3, 0], [0, .6, .8], [.2, 1, 0])); T[0] = lerp(-.24, .04, b); T[3] = lerp(.3, -.06, b); T[6] = lerp(.3, -.24, b); T[9] = lerp(.1, -.5, b); this.legs([.2, 0, .04, .5 * b, .3, .3, 1], [-.2, 0, -.04, .5 * b, -.3, -.3, 1]); }
  else if (m === 'calm') { const y = lerp(.12, -.18, b); this.arms(both(.26, y, .34, [.8, -.5, -.3], [0, -1, .1], [.05, .1, 1])); T[0] = -.03 - .05 * b; T[9] = -.05 + .1 * b; T[6] = -.04; }
  else if (m === 'hood') { this.arms(both(.12, lerp(.02, .42, b), lerp(-.10, .06, b), [1, .2, -.1], [-1, 0, .1], [-.2, .9, .2])); T[9] = lerp(-.1, .22, b); T[6] = .06; }
  else if (m === 'crown') { this.arms(both(.12, lerp(.68, .43, b), .03, [1, .1, .1], [-1, -.2, 0], [-.3, .9, 0])); T[9] = -.05; T[6] = -.1; }
  else if (m === 'stomp') { const l = bell(clamp(q / .55)); T[0] = lerp(0, -.28, b); T[3] = lerp(-.05, .46, b); T[6] = lerp(-.12, .36, b); T[9] = -.4; this.arms(both(lerp(.46, .20, b), lerp(.32, -.46, b), lerp(0, .30, b), [1, -.2, -.2], [-.3, -.7, .4], [.2, -.7, .5])); this.legs([.24, 0, .06, 0, .3, .3, 1], [-.26, .42 * l, .14, .2, -.3, -.3, 1]); }
  else if (m === 'point') { this.arms(A.hips); this.armTo(HR, hand(-.16, lerp(-.1, .40, b), lerp(.2, .52, b), [-.8, -.8, 0], [.2, -.9, .2], [.02, .5, 1]), 1); T[9] = -.22; T[8] = .16; T[6] = -.05; }
  else if (m === 'wag') { const z = Math.sin(st.t * 22); this.arms(A.hips); this.armTo(HR, hand(-.20 + z * .06, .22, .30, [-.6, -1, -.2], [0, 0, 1], [z * .45, 1, 0]), 1); T[10] = z * .1; T[6] = -.1; }
  else if (m === 'snap') { this.arms(A.rest); this.armTo(HR, hand(lerp(-.10, -.34, b), lerp(.10, .34, b), lerp(.32, .30, b), [-.7, -1, 0], [.4, .2, .9], [-.2, .9, .4]), 1); T[8] = lerp(.12, -.14, b); T[10] = .1; T[0] = -.04; }
  if (o.holds) { this.armTo(HR, hand(-.3, -.32, .18, [-1, 0, -.4], [1, 0, 0], [0, -.4, 1]), 1); return this.mid([-.22, -.34, .22]); }
  return null;
};
BP.IDLES = IDLE; BP.PLAIN = PLAIN;
})(window.BP);
