/* Who plays: thirty street legends on six teams, their ratings, their powers, and the refs.
   Everybody here is made up. Ratings run from 25 to 99. */
(function (BP) {
'use strict';
/* short name, long name */
const RATE = BP.RATE = [
  ['sho', 'Shooting'], ['dnk', 'Dunk'], ['stl', 'Steal'], ['blk', 'Block'], ['pas', 'Pass'], ['oop', 'Alley-oop catch'],
  ['spd', 'Speed'], ['acc', 'Acceleration'], ['drb', 'Dribbling'], ['str', 'Strength'], ['ver', 'Vertical'],
  ['scr', 'Set screen'], ['diq', 'Defensive IQ'], ['oiq', 'Offensive IQ']];

/* Powers. dur = seconds it lasts. when = how the computer uses it: ball (with the ball), off, def, any */
BP.POWERS = {
  fly:    { n: 'Take Flight', dur: 10, col: '#ff4b3e', when: 'any', s: 'Actually flies. Dunks from past the arc and swats shots from way across the floor.' },
  arms:   { n: 'Rubber Arms', dur: 12, col: '#ffb02e', when: 'any', s: 'Arms stretch all the way across the floor. Rips the ball from way off, pulls in every rebound, and dunks from outside without moving his feet. The farther out, the easier it is to miss.' },
  glass:  { n: 'Glass Magnet', dur: 12, gain: 1.25, col: '#35e07f', when: 'any', s: 'Every rebound and loose ball flies to his hands. He can pull the ball off a dribbler from a few steps away, and the rim yanks him in for dunks.' },
  red:    { n: 'Redline', dur: 8, col: '#ff2f2f', when: 'ball', s: 'Floors it. Never tires, and anyone who touches him spins out.' },
  stilts: { n: 'Giant Steps', dur: 10, gain: 1.5, col: '#7fe6ff', when: 'any', s: 'His legs shoot up and he crosses the whole court in a few strides, stepping right over people.' },
  portal: { n: 'Abracadabra', dur: 12, col: '#ffcf3f', when: 'ball', s: 'Passes teleport straight into a teammate\u2019s hands, lobs too. A gold shield means nobody can rip him.' },
  slow:   { n: 'Ice Veins', dur: 6, col: '#8fd6ff', when: 'ball', s: 'Everybody else slows to a crawl. A hand in his face means nothing.' },
  hook:   { n: 'Sky Hook', dur: 10, col: '#ffb84d', when: 'ball', s: 'Hooks from anywhere inside the arc, way up over everybody, with a huge green window.' },
  brk:    { n: 'Fast Break', dur: 8, col: '#ffe14d', when: 'off', s: 'His whole team runs in turbo and never gets tired.' },
  flop:   { n: 'Oscar Night', dur: 12, col: '#ffd76a', when: 'any', s: 'The next opponent to touch him feels so bad he freezes up and loses all his power.' },
  stone:  { n: 'Stone Wall', dur: 13, col: '#b9b4a8', when: 'ball', s: 'Call a screen and every teammate turns to solid stone. Defenders bounce right off.' },
  pop:    { n: 'Catch and Pop', dur: 11, col: '#ff8a3d', when: 'off', s: 'Shoots the second he catches it, with a green window you could drive through.' },
  tall:   { n: 'Over the Top', dur: 10, col: '#7fb2ff', when: 'ball', s: 'Stretches so tall that hardly anybody can bother his jumper, let alone block it.' },
  trash:  { n: 'Trash Talk', dur: 10, col: '#ff9ad1', when: 'any', s: 'Gets in their heads. Opponents bleed power and every rating they have drops.' },
  cent:   { n: 'Century', dur: 10, col: '#fff2a8', when: 'any', s: 'Every single rating goes to 100.' },
  big:    { n: 'Big Green', dur: 11, col: '#58d63a', when: 'any', s: 'Grows huge and turns green. Shoves everyone aside, and anyone who reaches in on him inside the arc bounces off.' },
  bolt:   { n: 'Lightning Strike', dur: 10, col: '#66e0ff', when: 'ball', s: 'Turns into a bolt of lightning and dunks from anywhere in the half court.' },
  cross:  { n: 'Killer Cross', dur: 9, col: '#ff5fa2', when: 'ball', s: 'Every dribble move puts a defender on the floor.' },
  crown:  { n: 'Heavy Crown', dur: 11, col: '#ffcb3d', when: 'any', s: 'Puts on the crown. He can\u2019t be moved, and his whole team plays 15 points better.' },
  sand:   { n: 'Quicksand', dur: 10, col: '#e0b46c', when: 'def', s: 'The paint he protects turns to quicksand. Nobody drives through it.' },
  theft:  { n: 'Grand Theft', dur: 10, col: '#4dffb0', when: 'def', s: 'Press steal from anywhere on the court. He is already there, and the ball is his.' },
  quake:  { n: 'Earthquake', dur: 13, col: '#ff7a2f', when: 'ball', s: 'His next dunk shakes the whole block. Every opponent goes down and loses their charge.' },
  rain:   { n: 'Make It Rain', dur: 11, col: '#5fb4ff', when: 'off', s: 'It pours. His whole team gets double green windows from behind the arc.' },
  fog:    { n: 'Fog Bank', dur: 9, col: '#cfd8dc', when: 'off', s: 'Fades into the fog. Defenders lose him completely.' },
  timber: { n: 'Timber', dur: 1, col: '#9bd06a', when: 'any', s: 'One stomp and every opponent near him drops like a tree. The ball pops loose too.' },
  blink:  { n: 'Blink', dur: 10, col: '#c07bff', when: 'ball', s: 'Every dribble move teleports him past his man.' },
  twist:  { n: 'Cyclone', dur: 8, col: '#a8e6ff', when: 'ball', s: 'Spins into a twister. Anyone who gets close is flung away.' },
  hood:   { n: 'Hood Up', dur: 11, col: '#ff944d', when: 'ball', s: 'The hood goes up. Pull-ups inside the arc turn into free throws, only quicker.' },
  guard:  { n: 'Bodyguard', dur: 10, col: '#d9d9e6', when: 'any', s: 'He can shove anybody straight to the ground, and nobody says a word about it.' },
  call:   { n: 'Called Shot', dur: 14, col: '#ffe08a', when: 'ball', s: 'Points at the rim and tells you it\u2019s going in. His next bucket counts for one extra. Miss and it\u2019s gone.' },
  lock:   { n: 'Lockdown', dur: 12, col: '#7dffb8', when: 'def', s: 'His whole team jumps higher and blocks more, and every block lands right in their hands.' },
  dazzle: { n: 'Razzle Dazzle', dur: 11, col: '#ff8af0', when: 'ball', s: 'Nobody can pick off his passes, and whoever is guarding the man he throws to freezes on the spot.' },
  late:   { n: 'Last Call', dur: 12, col: '#ffb04d', when: 'any', s: 'The further behind his team is, the better he gets. Down eight, he hardly misses.' },
  trap:   { n: 'Trapdoor', dur: 10, col: '#c9a06a', when: 'ball', s: 'Every pump fake drops the man guarding him straight to the floor. Tap Shoot to fake.' },
  bank:   { n: 'Off the Glass', dur: 11, col: '#9fe8ff', when: 'ball', s: 'Everything inside the arc goes off the backboard with a huge green window, hand in his face or not.' },
  sleep:  { n: 'Lights Out', dur: 11, col: '#9a8cff', when: 'any', s: 'Anybody near him gets drowsy. Hit them with a move or a fake and they fall asleep standing up.' },
  flam:   { n: 'One Leg', dur: 11, col: '#ff9ec4', when: 'ball', s: 'Every jumper is a fadeaway off one leg. It\u2019s close to impossible to block, and distance hardly matters.' },
  slip:   { n: 'Sidewinder', dur: 9, col: '#a6e34a', when: 'ball', s: 'Slides right through people like they aren\u2019t there. Nobody can strip him or bump him.' },
  tear:   { n: 'Teardrop', dur: 10, col: '#6fd0ff', when: 'ball', s: 'Floaters from anywhere inside the arc, way up over everybody, with a huge green window.' },
  glide:  { n: 'Hang Time', dur: 10, col: '#ffd0a0', when: 'ball', s: 'Takes off from way out and stays up there. Shot blockers come down first.' },
  step:   { n: 'Step Over', dur: 11, col: '#ff5f5f', when: 'ball', s: 'Drops people faster. Once he does, he steps right over them and shoots with a giant green window for a few seconds.' },
  roll:   { n: 'Wrecking Ball', dur: 9, col: '#ffa53d', when: 'any', s: 'Rolls through the whole court. Everybody he runs into goes flying like a bowling pin.' },
  nono:   { n: 'Not Today', dur: 11, col: '#ff6a4d', when: 'def', s: 'Goes up on his own for any shot near him. Get blocked and you get the finger wag, and you lose your power too.' },
  shrink: { n: 'Fun Size', dur: 11, col: '#ffe94d', when: 'any', s: 'Shrinks the whole other team down to his size. Short arms, short legs, short jumps.' },
  six:    { n: 'Sixth Sense', dur: 12, col: '#8fb8ff', when: 'ball', s: 'Sees it before it happens. His passes always get there, and whoever catches one gets a huge green window.' },
  hill:   { n: 'Downhill', dur: 10, col: '#4dc3ff', when: 'ball', s: 'Every step makes him faster, and it keeps going. At full speed he runs people over and dunks from the free throw line.' },
  beat:   { n: 'Off Beat', dur: 11, col: '#b8a0ff', when: 'ball', s: 'Step back or hesitate and his man is stuck to the floor. The shot after it gets a much bigger green.' },
  judges: { n: 'Judges\u2019 Table', dur: 12, col: '#ffd84d', when: 'off', s: 'Every dunk gets a score. A good one fills up power for the whole team, and a perfect one lights him on fire.' },
  rage:   { n: 'Full Throttle', dur: 11, col: '#ff7a3d', when: 'any', s: 'Every point, board, dime, steal and block makes him faster and stronger, and buys him more time.' },
  brick:  { n: 'Brick City', dur: 10, col: '#d0684a', when: 'def', s: 'Every shot they take turns into an actual brick, unless it\u2019s green.' }
};

BP.metres = ht => { const m = /(\d)'(\d+)/.exec(ht); return (+m[1] * 12 + +m[2]) * .0254; };
/* how thick he is built, 0 slim to 1 huge, worked out from the height and weight on his card so the body you see matches it */
const build = BP.build = (ht, lb) => { const m = BP.metres(ht); return Math.max(.1, Math.min(1.06, (lb * .4536 / (m * m) - 21.3) / 8.6)); };
/* full name, street name, position, height, pounds, number, ratings, power, line, looks */
const P = (n, nick, pos, ht, lb, num, r, pw, bio, look) => ({ n, nick, pos, ht, lb, num, r: r.split(' ').map(Number), pw, bio, look: Object.assign({ bulk: build(ht, lb) }, look) });
/*                     sho dnk stl blk pas oop spd acc drb str ver scr diq oiq */
BP.TEAMS = [
  { id: 'chi', old: ['#a8182c', '#f2e4c4', '#1d1613'], city: 'Windy City', name: 'Horns', a: '#c8142f', b: '#17120f', c: '#f5efe4', court: 'Under the tracks', trio: [0, 1, 4], p: [
    P('Cornell Ramsey', 'Sky', 'SG', '6\'6"', 212, 7,       '90 98 88 80 76 96 90 92 90 72 99 40 92 95', 'fly', 'Part man, part goat. Gravity lost the argument years ago.', { skin: '#6b4027', hair: 'bald', horns: 1, beard: 'goatee', shorts: 'long', sock: 'mid', shoe: '#c8142f', shoe2: '#17120f', wrist: 'L', wristC: '#17120f', face: 'grin' }),
    P('Lonnie Pipes', 'Long Arm', 'SF', '6\'8"', 214, 14,   '76 86 95 82 84 84 87 85 80 72 86 58 97 88', 'arms', 'Can tie his shoes standing up. Guards two people at once.', { fit: 'gear', skin: '#54331f', hair: 'fade', hairC: '#14100d', beard: 'mous', arms: 1.12, shorts: 'mid', sock: 'mid', shoe: '#f5efe4', shoe2: '#c8142f', band: '#c8142f', face: 'cool' }),
    P('Dexter Dyer', 'Magnet', 'PF', '6\'7"', 221, 88,      '38 84 80 82 58 88 86 88 58 90 95 90 95 74', 'glass', 'New hair every week. Same twenty rebounds.', { fit: 'warm', glass: 1, skin: '#7a4c2e', hair: 'buzz', hairC: '#2fe06b', beard: 'goatee', shorts: 'long', sock: 'low', shoe: '#17120f', shoe2: '#2fe06b', tat: 1, wrist: 'both', wristC: '#2fe06b', face: 'mean' }),
    P('Rico Rosado', 'Redline', 'PG', '6\'3"', 196, 5,      '78 90 68 42 84 80 97 99 93 66 93 30 66 82', 'red', 'Zero to the rim in two seconds. Brakes sold separately.', { fit: 'gear', skin: '#8a5a38', hair: 'curly', hairC: '#1a1310', beard: 'chin', shorts: 'long', sock: 'mid', shoe: '#c8142f', shoe2: '#f5efe4', sleeve: 'L', sleeveC: '#17120f', face: 'cool' }),
    P('Ezekiel Stiles', 'Two Tall', 'C', '8\'3"', 298, 0,  '28 84 34 99 48 94 40 34 28 84 34 86 94 60', 'stilts', 'Ducks under traffic lights. Never in a hurry, because he\u2019s already there.', { fit: 'retro', bulk: -.12, skin: '#3f2618', hair: 'flat', hairC: '#0f0b09', beard: 'chin', shorts: 'short', sock: 'high', shoe: '#f5efe4', shoe2: '#c8142f', knee: 'both', band: '#f5efe4', wrist: 'both', wristC: '#c8142f', face: 'cool' })
  ] },
  { id: 'la', old: ['#6d52b4', '#f5cf5a', '#f6ecd2'], city: 'Sunset', name: 'Showmen', a: '#5d2ba6', b: '#f7b519', c: '#fff6e0', court: 'Boardwalk at sunset', trio: [0, 1, 2], p: [
    P('Preston Vance', 'Presto', 'PG', '6\'9"', 224, 11,    '76 74 70 56 99 78 84 82 93 80 70 60 74 99', 'portal', 'Smiles, looks left, and the ball is already on the right.', { fit: 'retro', skin: '#7d4f31', hair: 'mini', hairC: '#17110d', beard: 'mous', shorts: 'short', sock: 'high', shoe: '#fff6e0', shoe2: '#f7b519', face: 'smile' }),
    P('Dante Cruz', 'Viper', 'SG', '6\'6"', 209, 4,         '94 88 82 58 70 84 86 89 93 72 88 40 93 92', 'slow', 'First one at the park, last one to leave. Never blinks.', { fit: 'gear', skin: '#7a4a2c', hair: 'fade', hairC: '#120e0b', beard: 'chin', shorts: 'mid', sock: 'mid', shoe: '#17120f', shoe2: '#f7b519', sleeve: 'R', sleeveC: '#17120f', face: 'mean' }),
    P('Kwame Boateng', 'Skyscraper', 'C', '7\'2"', 238, 60, '84 84 50 93 76 86 64 60 52 84 72 76 84 96', 'hook', 'Quiet. Tall. Reads books at halftime.', { fit: 'retro', skin: '#5a3823', hair: 'bald', beard: 'goatee', goggles: 1, shorts: 'short', sock: 'high', shoe: '#fff6e0', shoe2: '#5d2ba6', face: 'cool' }),
    P('Julian Banks', 'Fast Break', 'SF', '6\'9"', 221, 21, '78 93 72 60 72 93 95 94 80 74 89 50 76 86', 'brk', 'If you see his back, it\u2019s too late.', { skin: '#6a4129', hair: 'flat', hairC: '#120d0a', beard: 'none', goggles: 0, shorts: 'short', sock: 'high', shoe: '#f7b519', shoe2: '#fff6e0', wrist: 'both', wristC: '#f7b519', face: 'smile' }),
    P('Vlad Novak', 'Oscar', 'C', '7\'1"', 263, 12,         '72 66 60 74 90 72 58 56 60 82 56 86 78 93', 'flop', 'Forty years of basketball. Zero years of being touched without falling.', { fit: 'warm', skin: '#e2b48f', hair: 'long', hairC: '#4b3423', beard: 'full', belly: .4, shorts: 'mid', sock: 'mid', shoe: '#fff6e0', shoe2: '#5d2ba6', face: 'smile' })
  ] },
  { id: 'bay', tag: 'BRIDGE', old: ['#2f66b4', '#f7d055', '#f6efdc'], city: 'Bay Bridge', name: 'Tide', a: '#1456b0', b: '#ffc62e', c: '#ffffff', court: 'Pier in the fog', trio: [0, 3, 4], p: [
    P('Miles Avery', 'Zip Code', 'PG', '6\'3"', 184, 40,    '99 38 78 30 91 40 88 91 96 50 66 48 74 98', 'stone', 'Shoots from a different zip code. No range limit, ever.', { skin: '#c08a5c', hair: 'fade', hairC: '#1c1410', beard: 'chin', shorts: 'mid', sock: 'low', shoe: '#ffc62e', shoe2: '#1456b0', sleeve: 'R', sleeveC: '#ffffff', face: 'smile', range: 1 }),
    P('Theo Lang', 'Toaster', 'SG', '6\'6"', 217, 18,       '97 66 66 44 62 62 78 76 66 68 72 56 89 88', 'pop', 'Says nine words a day. Eight of them are "ball".', { fit: 'warm', skin: '#b98258', hair: 'curly', hairC: '#1c1511', beard: 'stub', shorts: 'mid', sock: 'mid', shoe: '#ffffff', shoe2: '#1456b0', band: '#ffffff', face: 'cool' }),
    P('Keenan Moss', 'Stretch', 'SF', '6\'11"', 218, 77,    '96 87 62 80 74 84 82 80 89 54 80 44 76 94', 'tall', 'Seven feet of jump shot. Nobody has bothered one yet.', { fit: 'gear', skin: '#5f3a23', hair: 'nappy', hairC: '#130f0c', beard: 'goatee', shorts: 'mid', sock: 'mid', shoe: '#17120f', shoe2: '#ffc62e', sleeve: 'L', sleeveC: '#ffc62e', face: 'cool' }),
    P('Dre Boone', 'Big Mouth', 'PF', '6\'6"', 236, 0,      '58 72 86 84 91 70 74 74 70 88 70 98 99 90', 'trash', 'Has never stopped talking. Not once. Ask anybody.', { fit: 'warm', skin: '#5b3722', hair: 'fade', hairC: '#120e0b', beard: 'full', shorts: 'long', sock: 'mid', shoe: '#1456b0', shoe2: '#ffffff', wrist: 'R', wristC: '#ffc62e', face: 'yell' }),
    P('Wendell Towers', 'Century', 'C', '7\'1"', 279, 100,  '56 95 50 96 64 92 80 76 48 98 91 84 82 78', 'cent', 'Tells people he scored a hundred once. He has the paper to prove it.', { fit: 'retro', skin: '#4f3120', hair: 'flat', hairC: '#120d0a', beard: 'goatee', shorts: 'short', sock: 'high', shoe: '#ffffff', shoe2: '#1456b0', band: '#ffc62e', wrist: 'both', wristC: '#ffc62e', face: 'mean' })
  ] },
  { id: 'mia', tag: 'BEACH', old: ['#d6436f', '#f7e6c4', '#201a26'], city: 'South Beach', name: 'Blaze', a: '#1b1620', b: '#ff3f82', c: '#3fe0d8', court: 'Ocean Drive at dusk', trio: [1, 3, 0], p: [
    P('Magnus Boulder', 'Tiny', 'C', '7\'1"', 338, 99,      '30 98 44 90 60 86 58 56 42 99 70 93 74 80', 'big', 'Broke two rims, one backboard and a parked van. All on the same play.', { skin: '#58341f', hair: 'bald', beard: 'goatee', belly: .5, shorts: 'long', sock: 'mid', shoe: '#ff3f82', shoe2: '#1b1620', band: '#ff3f82', tat: 1, face: 'grin' }),
    P('Marco Rivera', 'Bolt', 'SG', '6\'4"', 211, 13,       '78 93 86 78 76 88 95 97 92 72 91 36 85 88', 'bolt', 'Falls down seven times, gets up eight, dunks nine.', { fit: 'gear', skin: '#7b4b2f', hair: 'buzz', hairC: '#140f0c', beard: 'stub', shorts: 'mid', sock: 'mid', shoe: '#3fe0d8', shoe2: '#1b1620', band: '#1b1620', sleeve: 'R', sleeveC: '#1b1620', face: 'mean' }),
    P('Timo Vega', 'Two Step', 'PG', '6\'0"', 191, 10,      '84 46 76 24 88 44 90 94 99 56 68 30 68 88', 'cross', 'The left hand lies. The right hand lies too.', { skin: '#8d5b3a', hair: 'waves', hairC: '#17120e', beard: 'mous', shorts: 'long', sock: 'low', shoe: '#ffffff', shoe2: '#ff3f82', chain: 1, face: 'cool' }),
    P('Augustus Royce', 'Crown', 'SF', '6\'9"', 254, 1,     '82 97 78 86 94 90 93 88 87 95 93 70 85 99', 'crown', 'Built like a freight train, passes like a poet.', { fit: 'gear', skin: '#5d3822', hair: 'fade', hairC: '#120e0b', beard: 'full', shorts: 'long', sock: 'mid', shoe: '#ff3f82', shoe2: '#3fe0d8', band: '#ffffff', wrist: 'both', wristC: '#ffffff', face: 'mean' }),
    P('Duke Alvarez', 'Quicksand', 'PF', '6\'10"', 262, 31, '68 82 48 93 48 80 68 66 46 91 80 86 93 76', 'sand', 'Grew up on this beach. So did the sand.', { fit: 'warm', skin: '#6a4028', hair: 'braids', hairC: '#1a130f', beard: 'chin', shorts: 'long', sock: 'low', shoe: '#1b1620', shoe2: '#3fe0d8', sleeve: 'both', sleeveC: '#3fe0d8', face: 'mean' })
  ] },
  { id: 'sea', old: ['#2f8a58', '#f0d056', '#f4eed8'], city: 'Rain City', name: 'Boom', a: '#0d6f48', b: '#ffd23c', c: '#f3fff6', court: 'Rain or shine', trio: [0, 2, 1], p: [
    P('Quincy Marsh', 'Sticky', 'PG', '6\'4"', 190, 2,      '72 66 99 56 87 60 99 99 88 78 82 52 99 84', 'theft', 'Stays in front of everybody. Took his own coach\u2019s wallet to prove a point.', { fit: 'gear', skin: '#5a3621', hair: 'bald', beard: 'goatee', shorts: 'mid', sock: 'mid', shoe: '#ffd23c', shoe2: '#0d6f48', gloves: '#ffd23c', face: 'yell' }),
    P('Thaddeus Knox', 'Earthquake', 'PF', '6\'10"', 247, 41, '60 99 66 86 46 98 87 89 62 88 98 74 74 72', 'quake', 'The city sends him the repair bill.', { skin: '#5b3823', hair: 'flat', hairC: '#120d0a', beard: 'none', shorts: 'mid', sock: 'high', shoe: '#f3fff6', shoe2: '#0d6f48', wrist: 'both', wristC: '#ffd23c', face: 'yell' }),
    P('Wes Hollis', 'Downpour', 'SG', '6\'5"', 203, 34,     '98 81 66 34 72 76 85 84 80 58 82 40 74 92', 'rain', 'Same jumper every time. Same result, too.', { fit: 'warm', skin: '#6c4229', hair: 'buzz', hairC: '#130f0c', beard: 'none', shorts: 'mid', sock: 'mid', shoe: '#0d6f48', shoe2: '#ffd23c', band: '#0d6f48', face: 'cool' }),
    P('Nikolai Brandt', 'Fog', 'SF', '6\'10"', 232, 9,      '88 66 56 52 85 66 74 72 76 68 62 64 72 95', 'fog', 'You had him a second ago. You did not have him a second ago.', { fit: 'warm', skin: '#edc3a0', hair: 'flat', hairC: '#c79b52', beard: 'none', shorts: 'mid', sock: 'high', shoe: '#ffffff', shoe2: '#0d6f48', knee: 'R', face: 'cool' }),
    P('Bjorn Halvorsen', 'Timber', 'C', '6\'11"', 274, 43,  '76 70 42 80 70 68 58 56 46 94 60 97 86 88', 'timber', 'Cuts down trees on weekends. Point guards on weekdays.', { fit: 'retro', skin: '#e9b896', hair: 'long', hairC: '#b5562a', beard: 'big', belly: .3, shorts: 'short', sock: 'high', shoe: '#5a3b22', shoe2: '#ffd23c', band: '#ffd23c', face: 'grin' })
  ] },
  { id: 'ny', old: ['#e08a3c', '#f6ecd4', '#2b57a4'], city: 'Uptown', name: 'Empire', a: '#f26a1f', b: '#1b4ea5', c: '#fff4e6', court: 'Brownstone cage', trio: [0, 2, 4], p: [
    P('Rafi Santiago', 'Blink', 'PG', '6\'1"', 168, 3,      '74 40 74 22 99 42 93 96 99 44 66 26 62 95', 'blink', 'Half-court lobs are his layups. Then he disappears.', { fit: 'warm', skin: '#a06d47', hair: 'braids', hairC: '#17110d', beard: 'chin', shorts: 'long', sock: 'low', shoe: '#c07bff', shoe2: '#ffffff', band: '#1b4ea5', chain: 1, face: 'grin' }),
    P('Lamar Dixon', 'Cyclone', 'SG', '6\'3"', 188, 15,     '88 72 70 36 81 60 87 91 97 60 74 36 66 92', 'twist', 'Spins so much the wind started asking for tips.', { fit: 'retro', skin: '#67402a', hair: 'afro', hairC: '#1a120d', beard: 'mous', shorts: 'short', sock: 'high', shoe: '#fff4e6', shoe2: '#f26a1f', wrist: 'both', wristC: '#1b4ea5', face: 'smile' }),
    P('Carmine Brooks', 'Hoodie', 'SF', '6\'8"', 239, 22,   '95 84 56 44 66 72 77 78 85 85 74 52 58 90', 'hood', 'Better with the hood on. Science can\u2019t explain it.', { fit: 'warm', skin: '#87573a', hair: 'braids', hairC: '#15100c', beard: 'full', shorts: 'long', sock: 'mid', shoe: '#1b4ea5', shoe2: '#f26a1f', band: '#f26a1f', sleeve: 'R', sleeveC: '#fff4e6', face: 'smile' }),
    P('Moose Mahoney', 'Bodyguard', 'PF', '6\'9"', 276, 50, '52 70 62 74 50 62 64 62 44 98 60 98 87 72', 'guard', 'Nobody touches his guards. Nobody has tried twice.', { fit: 'gear', skin: '#d8a27c', hair: 'buzz', hairC: '#5b3a22', beard: 'full', belly: .35, shorts: 'mid', sock: 'mid', shoe: '#17120f', shoe2: '#f26a1f', knee: 'both', face: 'mean' }),
    P('Winston Kingsley', 'Brick City', 'C', '7\'0"', 265, 33, '76 89 56 96 44 84 66 64 50 92 75 82 89 80', 'brick', 'Your jumper had a family. He did not care.', { skin: '#43291a', hair: 'flat', hairC: '#0f0b09', beard: 'goatee', shorts: 'mid', sock: 'high', shoe: '#ffffff', shoe2: '#1b4ea5', knee: 'both', sleeve: 'both', sleeveC: '#fff4e6', face: 'mean' })
  ] },
  { id: 'bos', tag: 'HARBOR', old: ['#17633f', '#f4ead0', '#c9a24a'], city: 'Old Harbor', name: 'Clovers', a: '#0b5e3a', b: '#d1a84a', c: '#f6f1e2', court: 'Parquet by the harbor', trio: [0, 1, 3], p: [
    P('Dale Larkin', 'Called It', 'SF', '6\'9"', 220, 16,  '95 62 74 52 90 62 60 62 82 74 54 74 82 99', 'call', 'Walks in, asks who\u2019s playing for second, and then goes and wins.', { fit: 'retro', skin: '#e9bf9c', hair: 'waves', hairC: '#c79c56', beard: 'mous', shorts: 'short', sock: 'high', shoe: '#17161a', shoe2: '#f6f1e2', face: 'cool' }),
    P('Winfred Stone', 'Lockbox', 'C', '6\'10"', 218, 61,  '34 82 72 99 72 88 84 84 44 80 95 88 99 84', 'lock', 'More rings than fingers. Laughs like a goose when he blocks you.', { fit: 'reg', skin: '#5b3a24', hair: 'mini', hairC: '#16110e', beard: 'goatee', shorts: 'short', sock: 'mid', shoe: '#f6f1e2', shoe2: '#0b5e3a', knee: 'L', wrist: 'R', wristC: '#f6f1e2', face: 'smile' }),
    P('Bobby Reyes', 'Razzle', 'PG', '6\'1"', 178, 41, '78 24 82 26 98 32 89 93 97 46 64 34 72 97', 'dazzle', 'Has never thrown a normal pass. Won\u2019t start now.', { fit: 'warm', warm: 'top', skin: '#d7a57c', hair: 'slick', hairC: '#1a1410', beard: 'none', shorts: 'mid', sock: 'mid', shoe: '#d1a84a', shoe2: '#0b5e3a', face: 'grin' }),
    P('Omar Paxton', 'Last Call', 'SG', '6\'7"', 236, 43, '91 72 74 56 74 66 74 76 87 84 68 66 82 95', 'late', 'Shows up late, scores early, and stays until he\u2019s ahead.', { fit: 'gear', skin: '#6a4129', hair: 'braids', hairC: '#130e0b', beard: 'chin', shorts: 'long', sock: 'mid', shoe: '#0b5e3a', shoe2: '#f6f1e2', band: '#f6f1e2', face: 'cool' }),
    P('Kieran Doyle', 'Trapdoor', 'PF', '6\'11"', 230, 23, '74 80 52 86 58 78 60 62 58 82 62 82 84 97', 'trap', 'Shoulders like a coat hanger. Go for one fake and you\u2019re on the floor.', { fit: 'reg', skin: '#e6b894', hair: 'curly', hairC: '#2a1c14', beard: 'none', arms: 1.1, shorts: 'short', sock: 'mid', shoe: '#17161a', shoe2: '#0b5e3a', face: 'grin' })
  ] },
  { id: 'tex', tag: 'LONE STAR', old: ['#1f8088', '#f6e6c6', '#e08a34'], city: 'Lone Star', name: 'Rattlers', a: '#10808a', b: '#f2902c', c: '#fbf0dc', court: 'Desert sundown', trio: [0, 3, 4], p: [
    P('Desmond Tully', 'Textbook', 'PF', '6\'11"', 250, 12, '80 80 56 90 76 78 64 64 60 88 66 97 97 97', 'bank', 'Two hand signals, one facial expression, five championships.', { fit: 'reg', skin: '#5f3d27', hair: 'fade', hairC: '#15100d', beard: 'goatee', shorts: 'mid', sock: 'mid', shoe: '#fbf0dc', shoe2: '#10808a', knee: 'L', kneeC: '#19181b', face: 'cool' }),
    P('Ayo Oladele', 'Sandman', 'C', '7\'0"', 255, 44,   '76 90 82 97 62 84 80 82 80 86 84 74 94 95', 'sleep', 'Dances around you until you nod off. Then it\u2019s two points for him.', { fit: 'retro', skin: '#432818', hair: 'mini', hairC: '#100c0a', beard: 'goatee', shorts: 'short', sock: 'high', shoe: '#fbf0dc', shoe2: '#f2902c', goggles: 0, face: 'smile' }),
    P('Lukas Brandt', 'Flamingo', 'PF', '7\'0"', 245, 14,  '97 58 42 62 60 60 58 58 72 72 56 62 64 95', 'flam', 'Seven feet tall and shoots standing on one of them.', { fit: 'reg', skin: '#efc6a4', hair: 'waves', hairC: '#d0ab62', beard: 'stub', shorts: 'mid', sock: 'mid', shoe: '#10808a', shoe2: '#fbf0dc', band: '#fbf0dc', wrist: 'L', wristC: '#f2902c', face: 'cool' }),
    P('Mateo Quiroga', 'Sidewinder', 'SG', '6\'6"', 205, 20, '86 78 88 42 84 68 87 90 92 60 78 36 82 92', 'slip', 'You had him. You were sure you had him. He\u2019s at the rim.', { fit: 'warm', warm: 'leg', skin: '#d9a67e', hair: 'long', hairC: '#1d1410', beard: 'stub', shorts: 'long', sock: 'mid', shoe: '#f2902c', shoe2: '#10808a', sleeve: 'R', sleeveC: '#17151a', face: 'smile' }),
    P('Antoine Pascal', 'Teardrop', 'PG', '6\'2"', 185, 9, '80 32 68 26 85 34 99 97 94 48 72 34 70 95', 'tear', 'In the paint and out again before the big man has turned around.', { fit: 'gear', skin: '#7a4c2f', hair: 'buzz', hairC: '#17110d', beard: 'none', shorts: 'mid', sock: 'low', shoe: '#fbf0dc', shoe2: '#f2902c', face: 'smile' })
  ] },
  { id: 'phi', tag: 'BROAD ST', old: ['#26407f', '#f4ecd8', '#c8303c'], city: 'Broad Street', name: 'Bells', a: '#1b2f73', b: '#e0313f', c: '#f7f5ef', court: 'Snow day on Broad', trio: [0, 1, 2], p: [
    P('Jerome Whitlock', 'Hang Time', 'SF', '6\'7"', 210, 66, '72 97 80 74 74 97 92 90 84 70 98 46 76 90', 'glide', 'Leaves the ground on Tuesday. Comes down on Thursday.', { fit: 'retro', skin: '#6b432b', hair: 'afro', hairC: '#17100c', beard: 'goatee', shorts: 'short', sock: 'high', shoe: '#f7f5ef', shoe2: '#1b2f73', knee: 'R', face: 'cool' }),
    P('Terrell Ives', 'Step Over', 'PG', '6\'0"', 165, 1,   '84 62 94 24 74 54 97 99 98 46 90 24 64 82', 'step', 'Doesn\u2019t want to talk about practice. Does want to talk about your ankles.', { fit: 'gear', skin: '#6f4529', hair: 'braids', hairC: '#120d0a', beard: 'chin', shorts: 'long', sock: 'mid', shoe: '#e0313f', shoe2: '#f7f5ef', band: '#f7f5ef', tat: 1, sleeve: 'R', sleeveC: '#f4f1ea', face: 'mean' }),
    P('Chester Hogan', 'Wrecking Ball', 'PF', '6\'5"', 265, 35, '64 92 72 62 72 84 85 87 76 99 84 94 64 88', 'roll', 'Built like a refrigerator, runs like it\u2019s falling down the stairs.', { fit: 'reg', skin: '#7a4b2f', hair: 'bald', beard: 'none', belly: .35, shorts: 'mid', sock: 'low', shoe: '#17151a', shoe2: '#e0313f', wrist: 'both', wristC: '#f7f5ef', face: 'yell' }),
    P('Baraka Mutale', 'Not Today', 'C', '7\'2"', 252, 70, '26 74 42 99 42 82 56 56 32 90 74 90 97 68', 'nono', 'Says no to shots, no to layups and no to dinner plans.', { fit: 'warm', warm: 'pants', skin: '#3c2416', hair: 'buzz', hairC: '#0e0a08', beard: 'stub', shorts: 'mid', sock: 'mid', shoe: '#1b2f73', shoe2: '#f7f5ef', face: 'grin' }),
    P('Tyree Banks', 'Pocket Size', 'PG', '5\'3"', 136, 2, '72 25 97 25 95 25 97 99 99 25 60 25 88 95', 'shrink', 'Lives in your pocket. Leaves with your wallet and the ball.', { fit: 'gear', skin: '#6a4028', hair: 'dreads', hairC: '#1a120e', beard: 'none', shorts: 'long', sock: 'mid', shoe: '#e0313f', shoe2: '#1b2f73', face: 'smile' })
  ] },
  { id: 'den', tag: 'MILE HIGH', old: ['#7fc0e2', '#f4ecd8', '#16305e'], city: 'Mile High', name: 'Peaks', a: '#6db7e4', b: '#f5b52e', c: '#10244a', court: 'Top of the mountain', trio: [0, 1, 4], p: [
    P('Goran Petrov', 'Sleepwalker', 'C', '6\'11"', 284, 51, '88 48 66 60 99 54 48 50 82 94 36 90 78 99', 'six', 'Looks half asleep. Already knows where you\u2019ll be in two seconds.', { fit: 'warm', warm: 'full', skin: '#eec3a3', hair: 'buzz', hairC: '#7a5030', beard: 'stub', belly: .35, shorts: 'mid', sock: 'mid', shoe: '#f7f7f4', shoe2: '#10244a', face: 'sleep' }),
    P('Stavros Adeyemi', 'Downhill', 'PF', '6\'11"', 243, 27, '48 98 74 88 76 94 92 85 80 94 90 72 92 82', 'hill', 'Two dribbles from half court. You can count them.', { fit: 'gear', skin: '#5a3721', hair: 'fade', hairC: '#120d0a', beard: 'chin', arms: 1.08, shorts: 'mid', sock: 'mid', shoe: '#10244a', shoe2: '#f5b52e', face: 'yell' }),
    P('Matej Marin', 'Cruise Control', 'SG', '6\'7"', 230, 8, '90 50 62 46 96 50 60 62 95 80 46 54 54 98', 'beat', 'Never in a rush, usually complaining, always open.', { fit: 'reg', skin: '#ecc09d', hair: 'slick', hairC: '#5a3b24', beard: 'stub', belly: .15, shorts: 'mid', sock: 'mid', shoe: '#f5b52e', shoe2: '#10244a', sleeve: 'L', sleeveC: '#10244a', face: 'grin' }),
    P('Vernon Tate', 'Air Mail', 'SF', '6\'6"', 220, 25,  '86 99 72 60 64 99 90 90 84 70 99 36 66 82', 'judges', 'Delivered over anybody. No signature needed.', { fit: 'retro', skin: '#6f452c', hair: 'mini', hairC: '#17110d', beard: 'goatee', shorts: 'mid', sock: 'high', shoe: '#f7f7f4', shoe2: '#f5b52e', knee: 'L', face: 'cool' }),
    P('Rashad Cole', 'Full Throttle', 'PG', '6\'3"', 200, 4, '64 90 80 46 90 84 97 99 85 78 96 48 68 80', 'rage', 'Every play is the last play of his life.', { fit: 'gear', skin: '#5b3823', hair: 'mohawk', hairC: '#17110d', beard: 'chin', shorts: 'long', sock: 'mid', shoe: '#17151a', shoe2: '#f5b52e', tat: 1, face: 'mean' })
  ] }
];

/* Refs. see: how much contact they notice. strict: how much of it they call. right: how often they blame the right side.
   silly: made-up calls per minute. bias: who they lean toward. say: what comes out of their mouth. */
BP.REFS = [
  { id: 'tweet', n: 'Tweet Tootle', tag: 'Calls everything', s: 'Never met a whistle he didn\u2019t blow. Half of his fouls don\u2019t exist.', see: 1, strict: 1.25, right: .85, silly: 1.9, bias: '', meter: 5,
    look: { skin: '#e7b793', hair: 'bald', beard: 'mous', hairC: '#7a4a26', bulk: .35, belly: .5, ht: '5\'7"', face: 'yell' },
    say: ['Breathing too loud!', 'Sneakers too squeaky!', 'He looked at me funny!', 'Dribbling with attitude!', 'Illegal use of swagger!', 'Too much cologne!', 'Fadeaway without a permit!', 'That handshake was too long!', 'Unlicensed ankle bullying!', 'Shorts too swishy!', 'Smiling during a live ball!', 'Thinking about a foul!'] },
  { id: 'lou', n: 'Sleepy Lou', tag: 'Calls nothing', s: 'Asleep in a lawn chair since the tip. Bring a helmet.', see: 0, strict: 0, right: 1, silly: 0, bias: '', meter: 0,
    look: { skin: '#8a5b3c', hair: 'bald', beard: 'full', hairC: '#d9d6cf', bulk: .6, belly: .8, ht: '5\'9"', face: 'sleep' }, say: ['Zzz\u2026 huh? Play on.'] },
  { id: 'law', n: 'Brenda Law', tag: 'By the book', s: 'Sees every foul, calls it right, and has never once smiled.', see: .97, strict: 1, right: 1, silly: 0, bias: '', meter: 3,
    look: { skin: '#6f452c', hair: 'bun', hairC: '#1a1310', beard: 'none', bulk: .25, ht: '5\'8"', face: 'mean' }, say: ['Reach-in. Section four.', 'Contact on the shooter.', 'Illegal screen. I saw it.', 'That\u2019s a foul. Next.'] },
  { id: 'pearl', n: 'Grandma Pearl', tag: 'Hates showing off', s: 'Dunk on somebody\u2019s grandbaby and she will whistle you for manners.', see: .6, strict: .55, right: 1, silly: .15, show: .42, bias: '', meter: 3,
    look: { skin: '#7a4c31', hair: 'curly', hairC: '#dcdad4', beard: 'none', glasses: 1, bulk: .4, belly: .4, ht: '5\'2"', face: 'mean' },
    say: ['You help that boy up!', 'No hanging on my rim, baby.', 'Your mother know you act like this?', 'That was rude. Free throw.', 'Say sorry!', 'Humble yourself!'] },
  { id: 'dave', n: 'Dollar Dave', tag: 'For the underdog', s: 'Whoever is losing slipped him a twenty. Funny how that works.', see: .8, strict: .9, right: .9, silly: .7, bias: 'low', meter: 4,
    look: { skin: '#c98f68', hair: 'slick', hairC: '#1b1512', beard: 'chin', shades: 1, bulk: .4, ht: '5\'11"', face: 'smile' },
    say: ['I saw something. Trust me.', 'Foul. Because I said so.', 'That\u2019s going the other way.', 'My wallet says foul.', 'House rules!'] },
  { id: 'blinky', n: 'Blinky Barnes', tag: 'Blames the wrong guy', s: 'Sees the foul. Points at whoever is standing closest.', see: .9, strict: .95, right: .35, silly: .35, bias: '', meter: 4,
    look: { skin: '#f0c7a5', hair: 'mini', hairC: '#c46a2c', beard: 'none', glasses: 2, bulk: .1, ht: '5\'10"', face: 'yell' },
    say: ['It was him! No, him!', 'Foul on the tall blurry one!', 'Somebody did something!', 'I know what I heard!', 'Foul on number\u2026 is that a six?'] },
  { id: 'hank', n: 'Hothead Hank', tag: 'Gets angrier', s: 'Starts out calm. By fifteen points he\u2019s calling fouls on the crowd.', see: .85, strict: .5, right: .9, silly: .25, temper: 1, bias: '', meter: 3,
    look: { skin: '#e39d7a', hair: 'buzz', hairC: '#6b3b20', beard: 'mous', bulk: .85, belly: .5, ht: '6\'0"', face: 'mean' },
    say: ['ONE MORE WORD!', 'I\u2019M NOT YELLING!', 'WHO WANTS A FREE THROW?', 'THAT\u2019S IT! FOUL!', 'I SAW THAT WITH MY WHOLE FACE!', 'TRY ME!'] },
  { id: 'phil', n: 'Livestream Phil', tag: 'On his phone', s: 'Misses almost everything, then calls a foul from two plays ago.', see: .28, strict: .9, right: .8, silly: .1, late: 1, bias: '', meter: 1,
    look: { skin: '#b67f57', hair: 'curly', hairC: '#201713', beard: 'stub', phone: 1, bulk: .2, ht: '5\'10"', face: 'smile' },
    say: ['Wait, go back. That was a foul.', 'Chat says foul.', 'Foul! From earlier!', 'Hold on, buffering\u2026 foul.', 'Smash that like. Also, foul.'] }
];

/* Moves only some of them have. Everybody has the crossover, in and out, hesitation, step back, spin and between the legs */
BP.MOVES = {
  yoyo:   { n: 'Yo-yo', how: 'Flick up and to a side', s: 'Throws it way out front, then yanks it back across.' },
  snatch: { n: 'Snatchback', how: 'Flick down and to a side', s: 'Rips it back and away. The next shot gets a bigger green.' },
  wrap:   { n: 'Wraparound', how: 'Tap while you\u2019re running', s: 'All the way around his back without slowing down.' },
  dspin:  { n: 'Double spin', how: 'Circle, and keep circling', s: 'Spins twice. Nobody gets a hand on it.' },
  nutmeg: { n: 'Nutmeg', how: 'Tap when the bar over his man is half full', s: 'Through his legs and around him.' },
  dome:   { n: 'Off the dome', how: 'Tap when the bar over his man is nearly full', s: 'Bounces it off his forehead and catches it.' },
  euro:   { n: 'Euro step', how: 'Flick left or right as you get to the rim', s: 'One way, then the other, and lays it in around the big man.' }
};
const BAG = {
  Blink: 'yoyo snatch wrap nutmeg dome', 'Two Step': 'yoyo snatch dspin nutmeg', Cyclone: 'dspin wrap snatch nutmeg', 'Zip Code': 'yoyo snatch wrap nutmeg',
  Presto: 'yoyo wrap dome', Viper: 'snatch dspin euro', Redline: 'snatch dspin euro', Bolt: 'snatch dspin euro', Sky: 'snatch wrap euro', Sticky: 'yoyo wrap dome',
  Razzle: 'yoyo wrap nutmeg dome', 'Last Call': 'snatch', Sidewinder: 'yoyo wrap euro dspin', Teardrop: 'dspin wrap euro', 'Hang Time': 'wrap euro', 'Step Over': 'yoyo snatch wrap nutmeg', 'Wrecking Ball': 'wrap euro', 'Pocket Size': 'yoyo wrap dspin nutmeg',
  Downhill: 'euro dspin', 'Cruise Control': 'snatch yoyo', 'Air Mail': 'wrap euro', 'Full Throttle': 'snatch wrap euro', Sandman: 'dspin snatch', 'Called It': 'snatch',
  Stretch: 'yoyo snatch', Crown: 'dspin euro', Hoodie: 'snatch euro', Downpour: 'snatch', 'Long Arm': 'euro', 'Fast Break': 'euro', Fog: 'snatch wrap', 'Big Mouth': 'dome', Toaster: 'snatch'
};
/* the dunks each of them goes to first */
const DUNKS = {
  Sky: 'flip eastbay statue legs', 'Long Arm': 'one statue', Magnet: 'power clutch', Redline: 'kick tomahawk cradle', 'Two Tall': 'power', Viper: 'blind scorpion windmill', 'Fast Break': 'kick statue', Century: 'scorpion eagle power', Tiny: 'power eagle', Bolt: 'spin720 tomahawk cradle', Crown: 'mill2 tomahawk kick', Quicksand: 'power',
  Earthquake: 'scorpion eagle tomahawk', Timber: 'power', Cyclone: 'spin720 spin360 cradle', 'Brick City': 'power tomahawk', Stretch: 'one power', Bodyguard: 'power', Lockbox: 'one power', Sandman: 'one reverse', 'Hang Time': 'around mill2 kick statue', 'Wrecking Ball': 'power eagle', 'Not Today': 'power', Downhill: 'kick eagle scorpion', 'Air Mail': 'eastbay mill2 flip windmill legs',
  'Full Throttle': 'kick tomahawk clutch', Sidewinder: 'one tomahawk', Textbook: 'power', Trapdoor: 'power', 'Step Over': 'one', Fog: 'blind reverse', Sticky: 'one', 'Last Call': 'power one'
};
for (const t of BP.TEAMS) for (const p of t.p) p.dunks = (DUNKS[p.nick] || '').split(' ').filter(Boolean);
for (const t of BP.TEAMS) for (const p of t.p) p.bag = (BAG[p.nick] || '').split(' ').filter(Boolean);

BP.homeOf = c => BP.TEAMS.find(t => t.p.includes(c)) || BP.TEAMS[0]; BP.who = nick => { for (const t of BP.TEAMS) for (const p of t.p) if (p.nick === nick) return p; return null; };
BP.ORDER = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };
if (typeof module !== 'undefined') module.exports = BP;
})(typeof globalThis !== 'undefined' ? globalThis.BP : window.BP);
