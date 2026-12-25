# Block Party 21

A 3D streetball game for phones and computers. Markel's game, built by Claude. 1 on 1, 3 on 3 or 5 on 5, first to 21, and you need a Gamebreaker to win it.

## Run it
There is nothing to build or install. It is plain HTML, CSS and JavaScript (WebGL2), and `index.html` is the way in.

- **On a computer:** open `index.html` in a browser.
- **On a website or in an app wrapper (WKWebView, Capacitor and so on):** serve the whole folder as it is and open `index.html`. All paths are relative, so it also works from a subfolder. `test/` is not needed to play.
- **On an iPhone home screen:** open the site in Safari, Share, Add to Home Screen. It then runs full screen.

Good to know when you put it in an app:
- It is made for the phone held sideways. Upright works too.
- The only thing it loads from outside is three Google Fonts (Anton, Barlow Condensed, Sedgwick Ave Display). Without a connection it falls back to the phone's own fonts and still plays.
- Settings, the record and the season are kept in the browser's `localStorage` under the key `bp21`. There is no server and there are no accounts.
- Sound starts with the first tap, which is what phones ask for.

## What is in it
- 10 made-up teams and 50 players, each with his own height, weight, ratings, moves, celebrations and superpower
- Story mode: start with three, win ten cities, and unlock all 50. Two Tall is last and hardest
- 1 on 1: half court, first to 11 or 21, whoever gets scored on gets the ball, and you take it back past the arc
- A shot meter (green goes in), a dribble stick, turbo, screens, lobs, alley-oops, putbacks, blocks with one or two hands
- 22 dunks, from a plain slam to a double windmill, a 720, a 360 between the legs and a front flip. Hold Turbo with a clear lane for the big ones
- Shots from closer in than the arc are 1, the arc is 2, past half court is 3
- Three badges per player, one of them tied to his superpower. They level up from Chalk to Chrome, Neon and Mythic
- Four difficulty levels, a season, refs if you want them, and four outfits per player

## Where things are
| File | What it does |
|---|---|
| `js/util.js` | small helpers everything shares |
| `js/roster.js` | teams, players, ratings |
| `js/sim.js` | the rules and the ball: movement, passing, scoring, out of bounds |
| `js/rim.js`, `js/finish.js`, `js/moves.js`, `js/clutch.js` | rim and backboard bounces, layups and dunks, dribble moves, the Gamebreaker |
| `js/powers.js`, `js/powers2.js` | every player's superpower |
| `js/ai.js` | how the computer plays, and the difficulty levels |
| `js/gl.js`, `js/world.js`, `js/view.js` | drawing, the courts, the camera |
| `js/body.js`, `js/wardrobe.js` | the players' bodies and clothes |
| `js/anim.js`, `js/dunks.js`, `js/style.js` | animations: basics, dunks, each player's own style |
| `js/clips.js` | recordings of real people running, dribbling, cutting, sliding and shooting, as numbers. Made by `tools/mocap.py`, not by hand |
| `js/mocap.js` | plays those recordings back: strides matched to his speed, shoes that hold the floor, dribble moves, each player's own habits on top |
| `js/motion.js`, `js/juice.js` | weight: springs, gripping feet, stops, falls, landings, bumps, hand slaps |
| `js/badges.js`, `js/badgeui.js` | the 66 badges: what they do and when they go off, and how they look |
| `js/tale.js` | the story: what everybody says, who plays in each game, who joins when, and what the rest want to see first |
| `js/story.js` | how the story runs: the road, your crew, pickup games, unlocks. Saved in `bp21` under `story` |
| `js/audio.js`, `js/ui.js`, `js/main.js` | sound, menus and the scoreboard, and the loop that ties it together |

The scripts are loaded in the order they stand in `index.html`, and that order matters.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217. It is free to use, also in things you sell. To make `js/clips.js` again: get the BVH copies from github.com/una-dinosauria/cmu-mocap and run `python3 tools/mocap.py <its data folder> js/clips.js`.

## Checks
The checks need Node, Playwright and Chrome (each file has the paths to both in its first lines; change them for your machine). The most useful ones:

- `node test/bot.js 40` plays whole games without drawing and looks for things that should not happen
- `node test/watch.js 10` plays games with drawing and compares the scoreboard with the score on every frame
- `node test/play.js` taps through a game the way a person would
- `node test/story.js` goes through the whole story in the real page and makes sure everybody can be unlocked once
- `node test/bot.js 40 -1 1` mashes buttons in 1 on 1
- `node test/badges.js 40` lists who has which badges and how often each one goes off
- `node test/feet.js 3` measures whether shoes slide, whether anything jumps from one frame to the next, and what a body costs to move
- `node test/dunks.js out.jpg "flip,mill2,scorpion" 8` films dunks as a strip of pictures. Add `. game` to see them from the game's camera
- `node test/smooth.js` measures how even a dunk looks in slow motion and on 120 Hz screens
- `node test/level.js 30` measures how hard each difficulty level is

## Working on it
`main` is always the version that plays. Claude builds on `main`; pull before you start and push when you are done, so both sides stay the same.
