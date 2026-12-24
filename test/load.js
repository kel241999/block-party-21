/* Loads the game's rules without a browser */
for (const f of ['util', 'roster', 'sim', 'rim', 'finish', 'moves', 'clutch', 'powers', 'powers2', 'badges', 'ai']) require('../js/' + f);
module.exports = globalThis.BP;
